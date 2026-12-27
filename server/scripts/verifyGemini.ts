import { GoogleGenAI } from '@google/genai';
import { loadConfig } from '../config.js';
import { GeminiService } from '../services/geminiService.js';

async function main() {
  const config = loadConfig();

  if (!config.geminiApiKey) {
    console.error(
      '[Verifikasi Gemini] GEMINI_API_KEY belum diisi (atau masih placeholder) di file .env.',
    );
    console.error(
      'Ambil API Key dari Google AI Studio (https://aistudio.google.com/apikey), masukkan ke .env, lalu jalankan ulang perintah ini.',
    );
    process.exit(1);
  }

  console.log(`[Verifikasi Gemini] Kunci terdeteksi (tidak ditampilkan).`);
  console.log(`[Verifikasi Gemini] Menguji koneksi ke model: ${config.geminiModel} ...`);

  const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
  try {
    const modelsPager = await ai.models.list({ config: { pageSize: 50 } });
    const available: string[] = [];
    for await (const m of modelsPager) {
      if (m.name && m.supportedActions?.includes('generateContent')) {
        available.push(m.name.replace(/^models\//, ''));
      }
      if (available.length >= 20) break;
    }
    if (available.length > 0) {
      console.log(
        `[Verifikasi Gemini] Contoh model aktif (${available.length}): ${available.slice(0, 10).join(', ')}`,
      );
    }
  } catch {
    console.warn('[Verifikasi Gemini] Melewati daftar model; lanjut menguji generateContent langsung...');
  }

  const service = new GeminiService({ config, maxRetries: 1 });
  const result = await service.generate({
    systemInstruction: 'Jawab sangat singkat dalam bahasa Indonesia.',
    prompt: 'Balas tepat dengan: Koneksi Lentera Biru Press ke Gemini berhasil.',
    temperature: 0,
  });

  console.log(`[Verifikasi Gemini] SUKSES (${result.model}): ${result.text}`);
}

main().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : 'Gagal memverifikasi koneksi Gemini API.';
  console.error(`[Verifikasi Gemini] GAGAL: ${msg}`);
  process.exit(1);
});
