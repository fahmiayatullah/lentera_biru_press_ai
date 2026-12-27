import 'dotenv/config';

export interface ServerConfig {
  geminiApiKey: string;
  geminiModel: string;
  port: number;
  aiTimeoutMs: number;
  aiRateLimitMax: number;
  aiRateLimitWindowMs: number;
  corsOrigin: string;
  nodeEnv: string;
}

function parsePositiveInt(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return fallback;
  }
  return parsed;
}

const PLACEHOLDER_KEYS = new Set([
  'your_api_key',
  'your_api_key_here',
  'isi_api_key_gemini_anda_di_sini',
  'replace_me',
]);

function normalizeApiKey(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || PLACEHOLDER_KEYS.has(trimmed.toLowerCase())) {
    return '';
  }
  return trimmed;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const rawModel = (env.GEMINI_MODEL ?? '').trim();
  const safeModel = /^[a-zA-Z0-9._-]+$/.test(rawModel) ? rawModel : 'gemini-3.5-flash-lite';

  return {
    geminiApiKey: normalizeApiKey(env.GEMINI_API_KEY),
    geminiModel: safeModel,
    port: parsePositiveInt(env.PORT, 3001, 1, 65535),
    aiTimeoutMs: parsePositiveInt(env.AI_TIMEOUT_MS, 45000, 5000, 120000),
    aiRateLimitMax: parsePositiveInt(env.AI_RATE_LIMIT_MAX, 30, 1, 300),
    aiRateLimitWindowMs: parsePositiveInt(env.AI_RATE_LIMIT_WINDOW_MS, 60000, 5000, 3600000),
    corsOrigin: (env.CORS_ORIGIN ?? 'http://localhost:5173').trim(),
    nodeEnv: (env.NODE_ENV ?? 'development').trim(),
  };
}
