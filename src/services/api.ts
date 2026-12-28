import type {
  EditorialCheckResult,
  HeadlineAngleResult,
  HealthResponse,
  InterviewGuideResult,
} from '../types';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const REQUEST_TIMEOUT_MS = 55000;

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => null)) as
      | { error?: { code?: string; message?: string } }
      | T
      | null;

    if (!res.ok) {
      const errObj = (data as { error?: { code?: string; message?: string } } | null)?.error;
      throw new ApiClientError(
        res.status,
        errObj?.code ?? 'REQUEST_FAILED',
        errObj?.message ?? 'Permintaan tidak dapat diproses saat ini. Silakan coba lagi.',
      );
    }

    if (!data) {
      throw new ApiClientError(502, 'EMPTY_RESPONSE', 'Server mengembalikan respons kosong.');
    }

    return data as T;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiClientError(
        504,
        'CLIENT_TIMEOUT',
        'Waktu tunggu permintaan habis. Silakan coba kembali.',
      );
    }
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Tidak dapat terhubung ke server API Lentera Biru Press. Pastikan server sedang berjalan.',
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health');
}

export function generateNewsDraft(payload: {
  tempTitle: string;
  topic: string;
  location: string;
  eventDate: string;
  eventTime: string;
  sourcePerson: string;
  quote: string;
  mainFacts: string;
  chronology: string;
  dataStats: string;
  additionalSources: string;
  newsType: string;
  targetAudience: string;
  writingStyle: string;
  wordLength: string;
}): Promise<{
  judul: string;
  isi: string;
  model: string;
  targetWords?: number;
  actualWords?: number;
}> {
  return requestJson('/api/ai/news', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function checkEditorialPuebi(payload: { text: string }): Promise<EditorialCheckResult> {
  return requestJson('/api/ai/puebi', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function generateHeadlinesAndAngles(payload: {
  context: string;
  style: string;
}): Promise<HeadlineAngleResult> {
  return requestJson('/api/ai/headline', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function generateInterviewGuide(payload: {
  topic: string;
  source: string;
  goal: string;
  tone: string;
}): Promise<InterviewGuideResult> {
  return requestJson('/api/ai/interview', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
