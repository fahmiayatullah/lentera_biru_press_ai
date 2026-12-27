import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { EDITORIAL_SYSTEM_PROMPT } from '../services/editorialPrompt.js';
import type { GeminiService } from '../services/geminiService.js';
import {
  editorialCheckOutputSchema,
  editorialCheckRequestSchema,
  headlineAngleOutputSchema,
  headlineAngleRequestSchema,
  interviewGuideOutputSchema,
  interviewGuideRequestSchema,
  newsDraftRequestSchema,
  newsOutputSchema,
} from '../schemas/aiSchemas.js';
import { AppError } from '../middleware/errorHandler.js';

function parseOrThrow<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      firstIssue?.message || 'Data masukan tidak valid.',
    );
  }
  return result.data;
}

export function createAiRouter(
  gemini: GeminiService,
  rateLimiter: (req: Request, res: Response, next: NextFunction) => void,
) {
  const router = Router();

  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'Lentera Biru Press AI',
      aiConfigured: gemini.isConfigured(),
      model: gemini.getModelName(),
      timestamp: new Date().toISOString(),
    });
  });

  // 1. Draf Berita (5W+1H & Piramida Terbalik)
  router.post('/ai/news', rateLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = parseOrThrow(newsDraftRequestSchema, req.body);
      const prompt = `Tulis naskah berita berdasarkan data berikut. JANGAN menambahkan fakta, detail suasana, petugas, fasilitas, atau reaksi di luar data ini:
- Jenis: ${data.newsType} | Target: ${data.targetAudience} | Gaya: ${data.writingStyle} | Target Panjang: ${data.wordLength}
- Judul Sementara: ${data.tempTitle || '(buat judul baru)'}
- Topik: ${data.topic}
- Lokasi: ${data.location}
- Tanggal/Waktu: ${data.eventDate || '-'} / ${data.eventTime || '-'}
- Narasumber: ${data.sourcePerson || '-'}
- Kutipan: ${data.quote || '-'}
- Fakta Utama: ${data.mainFacts}
- Kronologi: ${data.chronology || '-'}
- Data/Statistik: ${data.dataStats || '-'}
- Sumber Tambahan: ${data.additionalSources || '-'}

Keluarkan JSON: {"judul": "...", "isi": "naskah dengan dateline kota dan paragraf pendek dipisah dua newline"}.`;

      const { data: output, model } = await gemini.generateJson(
        {
          systemInstruction: EDITORIAL_SYSTEM_PROMPT,
          prompt,
          temperature: 0.35,
          responseSchema: {
            type: 'OBJECT',
            properties: {
              judul: { type: 'STRING' },
              isi: { type: 'STRING' },
            },
            required: ['judul', 'isi'],
          },
        },
        (raw) => newsOutputSchema.parse(raw),
      );

      res.json({
        judul: output.judul,
        isi: output.isi,
        model,
      });
    } catch (err) {
      next(err);
    }
  });

  // 2. Cek Editorial & PUEBI Otomatis
  router.post('/ai/puebi', rateLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = parseOrThrow(editorialCheckRequestSchema, req.body);
      const prompt = `Audit naskah berita berikut berdasarkan kaidah PUEBI/EYD, tanda baca, tata bahasa baku, kalimat efektif, dan prinsip jurnalistik Indonesia. JANGAN mengubah fakta, nama, angka, atau kutipan.

Naskah:
${data.text}

Keluarkan JSON: {"catatan": ["poin koreksi 1", ...], "naskah_perbaikan": "..."}`;

      const { data: output, model } = await gemini.generateJson(
        {
          systemInstruction: EDITORIAL_SYSTEM_PROMPT,
          prompt,
          temperature: 0.2,
          responseSchema: {
            type: 'OBJECT',
            properties: {
              catatan: { type: 'ARRAY', items: { type: 'STRING' } },
              naskah_perbaikan: { type: 'STRING' },
            },
            required: ['catatan', 'naskah_perbaikan'],
          },
        },
        (raw) => editorialCheckOutputSchema.parse(raw),
      );

      res.json({
        catatan: output.catatan,
        naskah_perbaikan: output.naskah_perbaikan,
        model,
      });
    } catch (err) {
      next(err);
    }
  });

  // 3. Smart Headline & Angle Generator
  router.post('/ai/headline', rateLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = parseOrThrow(headlineAngleRequestSchema, req.body);
      const prompt = `Berdasarkan bahan berikut:
${data.context}

Gaya Headline: ${data.style}
Buat 5 rekomendasi headline klik-layak tanpa clickbait dan 3 rekomendasi sudut pandang (angle) liputan yang tajam.
Keluarkan JSON: {"headlines": ["..."], "angles": [{"judul_angle": "...", "penjelasan": "..."}]}`;

      const { data: output, model } = await gemini.generateJson(
        {
          systemInstruction: EDITORIAL_SYSTEM_PROMPT,
          prompt,
          temperature: 0.5,
          responseSchema: {
            type: 'OBJECT',
            properties: {
              headlines: { type: 'ARRAY', items: { type: 'STRING' } },
              angles: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    judul_angle: { type: 'STRING' },
                    penjelasan: { type: 'STRING' },
                  },
                  required: ['judul_angle', 'penjelasan'],
                },
              },
            },
            required: ['headlines', 'angles'],
          },
        },
        (raw) => headlineAngleOutputSchema.parse(raw),
      );

      res.json({
        headlines: output.headlines,
        angles: output.angles,
        model,
      });
    } catch (err) {
      next(err);
    }
  });

  // 4. Form Wawancara & Narasumber Berbasis AI
  router.post('/ai/interview', rateLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = parseOrThrow(interviewGuideRequestSchema, req.body);
      const prompt = `Susun panduan wawancara jurnalistik terstruktur:
- Topik: ${data.topic}
- Narasumber: ${data.source}
- Tujuan: ${data.goal || 'Mendapatkan fakta utama dan konfirmasi'}
- Pendekatan: ${data.tone}

Kelompokkan pertanyaan menjadi: Pembuka, Inti (5W+1H), Pendalaman/Kritis, dan Penutup.
Keluarkan JSON: {"bagian": [{"kategori": "...", "pertanyaan": ["..."]}]}`;

      const { data: output, model } = await gemini.generateJson(
        {
          systemInstruction: EDITORIAL_SYSTEM_PROMPT,
          prompt,
          temperature: 0.4,
          responseSchema: {
            type: 'OBJECT',
            properties: {
              bagian: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    kategori: { type: 'STRING' },
                    pertanyaan: { type: 'ARRAY', items: { type: 'STRING' } },
                  },
                  required: ['kategori', 'pertanyaan'],
                },
              },
            },
            required: ['bagian'],
          },
        },
        (raw) => interviewGuideOutputSchema.parse(raw),
      );

      res.json({
        bagian: output.bagian,
        model,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
