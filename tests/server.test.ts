import { describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import { loadConfig } from '../server/config.js';
import { EDITORIAL_SYSTEM_PROMPT } from '../server/services/editorialPrompt.js';
import { GeminiService, extractJsonString } from '../server/services/geminiService.js';
import {
  generateCalibratedNewsDraft,
  getWordCountRange,
  parseTargetWordCount,
} from '../server/services/newsDraftService.js';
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

describe('News word-length calibration', () => {
  it('parses thousand-separated presets and computes word count ranges', () => {
    expect(parseTargetWordCount('1.000 kata')).toBe(1000);
    expect(parseTargetWordCount('500 kata')).toBe(500);
    expect(getWordCountRange(1000)).toMatchObject({ target: 1000, min: 900, max: 1100 });
    expect(getWordCountRange(300)).toMatchObject({ target: 300, min: 270, max: 330 });
  });

  it('skips extra calls when draft length is already within range', async () => {
    const words490 = Array.from({ length: 490 }, (_, i) => `kata${i}`).join(' ');
    const mockGenerate = vi.fn().mockResolvedValue({
      text: JSON.stringify({ judul: 'Pas', isi: words490 }),
    });
    const svc = new GeminiService({
      config: baseConfig(),
      clientFactory: () => ({ models: { generateContent: mockGenerate } }),
    });

    const input = newsDraftRequestSchema.parse({
      topic: 'Uji Panjang',
      location: 'Surabaya',
      mainFacts: 'Fakta awal.',
      wordLength: '500 kata',
    });
    const result = await generateCalibratedNewsDraft(svc, input);
    expect(mockGenerate).toHaveBeenCalledTimes(1);
    expect(result.actualWords).toBe(490);
    expect(result.targetWords).toBe(500);
  });

  it('calibrates overly short or long drafts and reuses working fallback model', async () => {
    const seenModels: string[] = [];
    const words120 = Array.from({ length: 120 }, (_, i) => `awal${i}`).join(' ');
    const words295 = Array.from({ length: 295 }, (_, i) => `tepat${i}`).join(' ');

    let calls = 0;
    const svc = new GeminiService({
      config: baseConfig({ geminiFallbackModels: ['gemini-3.5-flash-lite'] }),
      maxRetries: 0,
      clientFactory: () => ({
        models: {
          generateContent: vi.fn().mockImplementation(async ({ model }) => {
            seenModels.push(model);
            if (model === 'gemini-4-hydrogen') {
              const err = new Error('busy') as Error & { status?: number };
              err.status = 503;
              throw err;
            }
            calls += 1;
            if (calls === 1) {
              return { text: JSON.stringify({ judul: 'Pendek', isi: words120 }) };
            }
            return { text: JSON.stringify({ judul: 'Pas', isi: words295 }) };
          }),
        },
      }),
    });

    const input = newsDraftRequestSchema.parse({
      topic: 'Uji Kalibrasi',
      location: 'Surabaya',
      mainFacts: 'Fakta singkat.',
      wordLength: '300 kata',
    });
    const result = await generateCalibratedNewsDraft(svc, input);
    expect(result.actualWords).toBe(295);
    expect(result.targetWords).toBe(300);
    expect(result.model).toBe('gemini-3.5-flash-lite');
    // Second calibration round goes straight to working fallback model without re-hitting broken primary
    expect(seenModels).toEqual([
      'gemini-4-hydrogen',
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash-lite',
    ]);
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
