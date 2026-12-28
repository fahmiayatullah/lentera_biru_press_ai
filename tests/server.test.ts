import { describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import { loadConfig } from '../server/config.js';
import { EDITORIAL_SYSTEM_PROMPT } from '../server/services/editorialPrompt.js';
import { GeminiService, extractJsonString } from '../server/services/geminiService.js';
import { createApp } from '../server/index.js';
import {
  editorialCheckRequestSchema,
  headlineAngleRequestSchema,
  interviewGuideRequestSchema,
  newsDraftRequestSchema,
} from '../server/schemas/aiSchemas.js';

function baseConfig(overrides: Partial<ReturnType<typeof loadConfig>> = {}) {
  return {
    geminiApiKey: 'test-fake-key-never-real',
    geminiModel: 'gemini-4-hydrogen',
    geminiFallbackModels: [],
    port: 0,
    aiTimeoutMs: 5000,
    aiRateLimitMax: 20,
    aiRateLimitWindowMs: 60000,
    corsOrigin: 'http://localhost:5173',
    nodeEnv: 'test',
    ...overrides,
  };
}

async function withServer(
  app: ReturnType<typeof createApp>,
  run: (baseUrl: string) => Promise<void>,
) {
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    server.close();
    throw new Error('Could not determine test server address');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('Server config & schemas', () => {
  it('loads custom GEMINI_MODEL from environment', () => {
    const cfg = loadConfig({ GEMINI_MODEL: 'gemini-3.1-flash-lite', GEMINI_API_KEY: 'abc' });
    expect(cfg.geminiModel).toBe('gemini-3.1-flash-lite');
    expect(cfg.geminiApiKey).toBe('abc');
  });

  it('falls back to gemini-4-hydrogen when GEMINI_MODEL is invalid and parses fallback models', () => {
    expect(loadConfig({ GEMINI_MODEL: '../bad?x' }).geminiModel).toBe('gemini-4-hydrogen');
    expect(loadConfig({ GEMINI_MODEL: 'gemini-4-hydrogen' }).geminiFallbackModels).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
    ]);
    expect(
      loadConfig({ GEMINI_MODEL: 'gemini-4-hydrogen', GEMINI_FALLBACK_MODELS: 'gemini-3.5-flash-lite, ../bad' })
        .geminiFallbackModels,
    ).toEqual(['gemini-3.5-flash-lite']);
  });

  it('sends thinkingLevel LOW for gemini-4-* models and fails over to fallback on 503', async () => {
    const seenModels: string[] = [];
    let seenThinkingLevel: unknown;
    const svc = new GeminiService({
      config: baseConfig({ geminiFallbackModels: ['gemini-3.5-flash-lite'] }),
      maxRetries: 0,
      clientFactory: () => ({
        models: {
          generateContent: vi.fn().mockImplementation(async ({ model, config }) => {
            seenModels.push(model);
            if (model === 'gemini-4-hydrogen') {
              seenThinkingLevel = (config.thinkingConfig as { thinkingLevel?: string } | undefined)?.thinkingLevel;
              const err = new Error('high demand') as Error & { status?: number };
              err.status = 503;
              throw err;
            }
            return { text: 'OK fallback' };
          }),
        },
      }),
    });
    const res = await svc.generate({ prompt: 'uji', systemInstruction: 'sys' });
    expect(seenModels).toEqual(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
    expect(seenThinkingLevel).toBe('LOW');
    expect(res).toEqual({ text: 'OK fallback', model: 'gemini-3.5-flash-lite' });
  });

  it('treats placeholder GEMINI_API_KEY values as unconfigured', () => {
    expect(loadConfig({ GEMINI_API_KEY: 'your_api_key_here' }).geminiApiKey).toBe('');
    expect(loadConfig({ GEMINI_API_KEY: 'isi_api_key_gemini_anda_di_sini' }).geminiApiKey).toBe('');
  });

  it('validates all 4 journalism form schemas', () => {
    expect(newsDraftRequestSchema.safeParse({ topic: '', location: 'Sby', mainFacts: 'F' }).success).toBe(false);
    expect(newsDraftRequestSchema.safeParse({ topic: 'T', location: 'Sby', mainFacts: 'F' }).success).toBe(true);
    expect(editorialCheckRequestSchema.safeParse({ text: '' }).success).toBe(false);
    expect(headlineAngleRequestSchema.safeParse({ context: 'Ringkasan' }).success).toBe(true);
    expect(interviewGuideRequestSchema.safeParse({ topic: 'Banjir', source: 'BPBD' }).success).toBe(true);
  });

  it('includes strict anti-fabrication rule in editorial system prompt', () => {
    expect(EDITORIAL_SYSTEM_PROMPT).toContain('[PERLU VERIFIKASI]');
    expect(EDITORIAL_SYSTEM_PROMPT).toContain('Jangan menambahkan detail suasana');
  });
});

describe('GeminiService', () => {
  it('strips markdown JSON fences', () => {
    expect(extractJsonString('```json\n{"judul":"A"}\n```')).toBe('{"judul":"A"}');
  });

  it('throws 503 when GEMINI_API_KEY is missing', async () => {
    const svc = new GeminiService({ config: baseConfig({ geminiApiKey: '' }) });
    await expect(
      svc.generate({ prompt: 'uji', systemInstruction: EDITORIAL_SYSTEM_PROMPT }),
    ).rejects.toMatchObject({ statusCode: 503, code: 'AI_NOT_CONFIGURED' });
  });

  it('throws 504 on timeout', async () => {
    const svc = new GeminiService({
      config: baseConfig({ aiTimeoutMs: 40 }),
      maxRetries: 0,
      clientFactory: () => ({
        models: {
          generateContent: () => new Promise((r) => setTimeout(() => r({ text: 'late' }), 200)),
        },
      }),
    });
    await expect(
      svc.generate({ prompt: 'uji', systemInstruction: 'sys' }),
    ).rejects.toMatchObject({ statusCode: 504, code: 'AI_TIMEOUT' });
  });
});

describe('HTTP API routes', () => {
  it('serves health and all 4 journalism routes without exposing API key', async () => {
    const config = baseConfig({ geminiApiKey: 'secret-key-abc' });
    const app = createApp({
      config,
      geminiService: new GeminiService({
        config,
        clientFactory: () => ({
          models: {
            generateContent: vi.fn().mockImplementation(({ contents }: { contents: string }) => {
              if (contents.includes('Audit naskah')) {
                return Promise.resolve({
                  text: JSON.stringify({ catatan: ['OK'], naskah_perbaikan: 'Rapih.' }),
                });
              }
              if (contents.includes('Buat 5 rekomendasi headline')) {
                return Promise.resolve({
                  text: JSON.stringify({
                    headlines: ['J1', 'J2', 'J3', 'J4', 'J5'],
                    angles: [{ judul_angle: 'A1', penjelasan: 'P1' }],
                  }),
                });
              }
              if (contents.includes('panduan wawancara')) {
                return Promise.resolve({
                  text: JSON.stringify({
                    bagian: [{ kategori: 'Pembuka', pertanyaan: ['Apa?'] }],
                  }),
                });
              }
              return Promise.resolve({
                text: JSON.stringify({ judul: 'Judul Uji', isi: 'SURABAYA — Isi uji.' }),
              });
            }),
          },
        }),
      }),
    });

    await withServer(app, async (baseUrl) => {
      const h = await fetch(`${baseUrl}/api/health`);
      const hTxt = await h.text();
      expect(h.status).toBe(200);
      expect(hTxt).not.toContain('secret-key-abc');
      expect(h.headers.get('x-content-type-options')).toBe('nosniff');

      const n = await fetch(`${baseUrl}/api/ai/news`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: 'T', location: 'Surabaya', mainFacts: 'Fakta uji.' }),
      });
      expect(n.status).toBe(200);
      expect(((await n.json()) as { judul: string }).judul).toBe('Judul Uji');

      const p = await fetch(`${baseUrl}/api/ai/puebi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Teks uji.' }),
      });
      expect(p.status).toBe(200);

      const hl = await fetch(`${baseUrl}/api/ai/headline`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: 'Ringkasan uji.' }),
      });
      expect(hl.status).toBe(200);

      const iv = await fetch(`${baseUrl}/api/ai/interview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: 'Banjir', source: 'Kepala BPBD' }),
      });
      expect(iv.status).toBe(200);

      const bad = await fetch(`${baseUrl}/api/ai/news`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: '', location: '', mainFacts: '' }),
      });
      expect(bad.status).toBe(400);
    });
  });

  it('enforces rate limiting with HTTP 429', async () => {
    const config = baseConfig({ aiRateLimitMax: 1 });
    const app = createApp({
      config,
      geminiService: new GeminiService({
        config,
        clientFactory: () => ({
          models: {
            generateContent: vi.fn().mockResolvedValue({
              text: JSON.stringify({ catatan: [], naskah_perbaikan: 'OK' }),
            }),
          },
        }),
      }),
    });

    await withServer(app, async (baseUrl) => {
      const r1 = await fetch(`${baseUrl}/api/ai/puebi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Satu.' }),
      });
      const r2 = await fetch(`${baseUrl}/api/ai/puebi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Dua.' }),
      });
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(429);
    });
  });
});
