import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { ServerConfig } from '../config.js';
import { AppError } from '../middleware/errorHandler.js';

export interface GenerateOptions {
  prompt: string;
  systemInstruction: string;
  responseSchema?: Record<string, unknown>;
  expectJson?: boolean;
  temperature?: number;
  preferredModel?: string;
}

export interface GeminiClientLike {
  models: {
    generateContent: (params: {
      model: string;
      contents: string;
      config: Record<string, unknown>;
    }) => Promise<{ text?: string | undefined }>;
  };
}

export interface GeminiServiceOptions {
  config: ServerConfig;
  clientFactory?: (apiKey: string) => GeminiClientLike;
  maxRetries?: number;
}

export interface GeminiResult {
  text: string;
  model: string;
}

function isRetryableStatus(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const status = (err as { status?: number; statusCode?: number }).status ??
    (err as { statusCode?: number }).statusCode;
  if (typeof status === 'number') {
    return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
  }
  if (err instanceof Error && err.name === 'AbortError') {
    return true;
  }
  const message = err instanceof Error ? err.message.toLowerCase() : '';
  return (
    message.includes('timeout') ||
    message.includes('temporarily unavailable') ||
    message.includes('econnreset') ||
    message.includes('fetch failed')
  );
}

function isFallbackEligible(err: unknown): boolean {
  if (isRetryableStatus(err)) return true;
  if (typeof err === 'object' && err !== null) {
    const status =
      (err as { status?: number; statusCode?: number }).status ??
      (err as { statusCode?: number }).statusCode;
    return status === 404;
  }
  return false;
}

function mapGeminiError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  const status =
    typeof err === 'object' && err !== null
      ? (err as { status?: number; statusCode?: number }).status ??
        (err as { statusCode?: number }).statusCode
      : undefined;

  if (err instanceof Error && err.name === 'AbortError') {
    return new AppError(
      504,
      'AI_TIMEOUT',
      'Waktu tunggu ke layanan AI habis. Silakan perpendek teks atau coba kembali.',
    );
  }

  if (status === 400) {
    return new AppError(
      400,
      'AI_BAD_REQUEST',
      'Permintaan ditolak oleh layanan AI. Periksa kembali teks input atau konfigurasi GEMINI_MODEL.',
    );
  }
  if (status === 401 || status === 403) {
    return new AppError(
      502,
      'AI_AUTH_ERROR',
      'Autentikasi layanan AI gagal. Pastikan GEMINI_API_KEY di server valid dan memiliki izin.',
    );
  }
  if (status === 404) {
    return new AppError(
      502,
      'AI_MODEL_NOT_FOUND',
      'Model Gemini yang dikonfigurasi tidak ditemukan. Periksa variabel GEMINI_MODEL di server.',
    );
  }
  if (status === 429) {
    return new AppError(
      429,
      'AI_QUOTA_EXCEEDED',
      'Kuota atau batas kecepatan layanan Gemini sedang penuh. Silakan coba lagi beberapa saat.',
    );
  }

  return new AppError(
    502,
    'AI_UPSTREAM_ERROR',
    'Layanan AI sedang tidak dapat dijangkau. Silakan coba kembali beberapa saat lagi.',
  );
}

export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    if (match?.[1]) return match[1].trim();
  }
  return trimmed;
}

export class GeminiService {
  private readonly config: ServerConfig;
  private readonly clientFactory: (apiKey: string) => GeminiClientLike;
  private readonly maxRetries: number;
  private client: GeminiClientLike | null = null;

  constructor(options: GeminiServiceOptions) {
    this.config = options.config;
    this.clientFactory =
      options.clientFactory ??
      ((apiKey: string) => new GoogleGenAI({ apiKey }) as unknown as GeminiClientLike);
    this.maxRetries = options.maxRetries ?? 2;
  }

  public isConfigured(): boolean {
    return this.config.geminiApiKey.length > 0;
  }

  public getModelName(): string {
    return this.config.geminiModel;
  }

  private getClient(): GeminiClientLike {
    if (!this.isConfigured()) {
      throw new AppError(
        503,
        'AI_NOT_CONFIGURED',
        process.env.VERCEL
          ? 'Integrasi Gemini API belum dikonfigurasi di server Vercel. Isi GEMINI_API_KEY pada Environment Variables lalu Redeploy.'
          : 'Integrasi Gemini API belum dikonfigurasi di server. Isi GEMINI_API_KEY pada file .env lalu restart server.',
      );
    }
    if (!this.client) {
      this.client = this.clientFactory(this.config.geminiApiKey);
    }
    return this.client;
  }

  private buildRequestConfig(model: string, options: GenerateOptions): Record<string, unknown> {
    const generationConfig: Record<string, unknown> = {
      systemInstruction: options.systemInstruction,
      temperature: options.temperature ?? 0.4,
    };

    if (options.expectJson) {
      generationConfig.responseMimeType = 'application/json';
      if (options.responseSchema) {
        generationConfig.responseSchema = options.responseSchema;
      }
    }

    if (model.startsWith('gemini-4-')) {
      generationConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }

    return generationConfig;
  }

  private getModelCandidates(preferredModel?: string): string[] {
    const ordered = preferredModel
      ? [preferredModel, this.config.geminiModel, ...(this.config.geminiFallbackModels ?? [])]
      : [this.config.geminiModel, ...(this.config.geminiFallbackModels ?? [])];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const candidate of ordered) {
      if (candidate && !seen.has(candidate)) {
        seen.add(candidate);
        list.push(candidate);
      }
    }
    return list;
  }

  private async generateWithModel(
    client: GeminiClientLike,
    model: string,
    generationConfig: Record<string, unknown>,
    prompt: string,
    timeoutMs: number,
  ): Promise<GeminiResult> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await Promise.race([
        client.models.generateContent({
          model,
          contents: prompt,
          config: {
            ...generationConfig,
            abortSignal: controller.signal,
          },
        }),
        new Promise<never>((_resolve, reject) => {
          controller.signal.addEventListener(
            'abort',
            () => {
              const abortErr = new Error('Request timed out');
              abortErr.name = 'AbortError';
              reject(abortErr);
            },
            { once: true },
          );
        }),
      ]);

      const text = (response?.text ?? '').trim();
      if (!text) {
        throw new AppError(
          502,
          'AI_EMPTY_RESPONSE',
          'Layanan AI tidak mengembalikan teks. Silakan perjelas instruksi lalu coba lagi.',
        );
      }

      return { text, model };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  public async generate(options: GenerateOptions): Promise<GeminiResult> {
    const client = this.getClient();
    const models = this.getModelCandidates(options.preferredModel);
    let lastError: unknown;

    for (let modelIdx = 0; modelIdx < models.length; modelIdx++) {
      const model = models[modelIdx];
      const hasFallback = modelIdx < models.length - 1;
      const generationConfig = this.buildRequestConfig(model, options);
      const attemptTimeoutMs = hasFallback
        ? Math.min(this.config.aiTimeoutMs, 20000)
        : this.config.aiTimeoutMs;
      const attempts = hasFallback ? 1 : this.maxRetries + 1;

      for (let attempt = 0; attempt < attempts; attempt++) {
        try {
          return await this.generateWithModel(
            client,
            model,
            generationConfig,
            options.prompt,
            attemptTimeoutMs,
          );
        } catch (err) {
          lastError = err;
          if (hasFallback && isFallbackEligible(err)) {
            console.warn(`[GeminiService] Model ${model} unavailable, switching to fallback.`);
            break;
          }
          if (attempt + 1 < attempts && isRetryableStatus(err) && !(err instanceof Error && err.name === 'AbortError')) {
            const delayMs = 600 * 2 ** attempt;
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            continue;
          }
          throw mapGeminiError(err);
        }
      }
    }

    throw mapGeminiError(lastError);
  }

  public async generateJson<T>(
    options: Omit<GenerateOptions, 'expectJson'>,
    parse: (data: unknown) => T,
  ): Promise<{ data: T; model: string }> {
    const result = await this.generate({ ...options, expectJson: true });
    let rawParsed: unknown;
    try {
      rawParsed = JSON.parse(extractJsonString(result.text));
    } catch {
      throw new AppError(
        502,
        'AI_INVALID_JSON',
        'Format respons AI tidak sesuai standar. Silakan coba jalankan ulang permintaan.',
      );
    }

    try {
      return {
        data: parse(rawParsed),
        model: result.model,
      };
    } catch {
      throw new AppError(
        502,
        'AI_SCHEMA_MISMATCH',
        'Struktur respons AI tidak lengkap. Silakan coba ulangi permintaan Anda.',
      );
    }
  }
}
