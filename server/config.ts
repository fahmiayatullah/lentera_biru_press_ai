import 'dotenv/config';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const SAFE_MODEL_REGEX = /^[a-zA-Z0-9._-]+$/;

export interface ServerConfig {
  geminiApiKey: string;
  geminiModel: string;
  geminiFallbackModels?: string[];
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

function parseFallbackModels(raw: string | undefined, primaryModel: string): string[] {
  const source =
    raw === undefined
      ? DEFAULT_FALLBACK_MODELS
      : raw
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);

  const seen = new Set<string>([primaryModel]);
  const result: string[] = [];
  for (const candidate of source) {
    if (SAFE_MODEL_REGEX.test(candidate) && !seen.has(candidate)) {
      seen.add(candidate);
      result.push(candidate);
    }
  }
  return result;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const rawModel = (env.GEMINI_MODEL ?? '').trim();
  const safeModel = SAFE_MODEL_REGEX.test(rawModel) ? rawModel : DEFAULT_GEMINI_MODEL;

  return {
    geminiApiKey: normalizeApiKey(env.GEMINI_API_KEY),
    geminiModel: safeModel,
    geminiFallbackModels: parseFallbackModels(env.GEMINI_FALLBACK_MODELS, safeModel),
    port: parsePositiveInt(env.PORT, 3001, 1, 65535),
    aiTimeoutMs: parsePositiveInt(env.AI_TIMEOUT_MS, 45000, 5000, 120000),
    aiRateLimitMax: parsePositiveInt(env.AI_RATE_LIMIT_MAX, 30, 1, 300),
    aiRateLimitWindowMs: parsePositiveInt(env.AI_RATE_LIMIT_WINDOW_MS, 60000, 5000, 3600000),
    corsOrigin: (env.CORS_ORIGIN ?? 'http://localhost:5173').trim(),
    nodeEnv: (env.NODE_ENV ?? 'development').trim(),
  };
}
