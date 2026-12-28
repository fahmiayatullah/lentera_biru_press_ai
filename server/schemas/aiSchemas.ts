import { z } from 'zod';

export const newsDraftRequestSchema = z.object({
  tempTitle: z.string().trim().max(240).optional().default(''),
  topic: z.string().trim().min(1, 'Topik berita wajib diisi.').max(300),
  location: z.string().trim().min(1, 'Lokasi kejadian wajib diisi.').max(200),
  eventDate: z.string().trim().max(120).optional().default(''),
  eventTime: z.string().trim().max(120).optional().default(''),
  sourcePerson: z.string().trim().max(400).optional().default(''),
  quote: z.string().trim().max(3000).optional().default(''),
  mainFacts: z.string().trim().min(1, 'Fakta utama (5W+1H) wajib diisi.').max(10000),
  chronology: z.string().trim().max(6000).optional().default(''),
  dataStats: z.string().trim().max(3000).optional().default(''),
  additionalSources: z.string().trim().max(3000).optional().default(''),
  newsType: z
    .enum(['Hard News', 'Liputan', 'Hot News', 'Feature', 'Interview', 'Analisis'])
    .default('Hard News'),
  targetAudience: z.enum(['Umum', 'Lokal', 'Akademik', 'Profesional']).default('Umum'),
  writingStyle: z
    .enum([
      'Straight News',
      'Media Lokal Profesional',
      'Nasional',
      'Investigatif',
      'Human Interest',
      'Feature',
      'Formal',
    ])
    .default('Straight News'),
  wordLength: z.string().trim().min(1).max(40).default('500 kata'),
});

export type NewsDraftInput = z.infer<typeof newsDraftRequestSchema>;

export const editorialCheckRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Naskah yang akan diperiksa wajib diisi.')
    .max(20000, 'Naskah melebihi batas 20.000 karakter.'),
});

export const headlineAngleRequestSchema = z.object({
  context: z
    .string()
    .trim()
    .min(1, 'Topik atau ringkasan naskah wajib diisi.')
    .max(12000, 'Ringkasan melebihi batas 12.000 karakter.'),
  style: z
    .enum([
      'Straight News / Informatif',
      'Digital / Klik-Layak Non-Clickbait',
      'Investigatif & Tajam',
      'Human Interest / Feature',
    ])
    .default('Straight News / Informatif'),
});

export const interviewGuideRequestSchema = z.object({
  topic: z.string().trim().min(1, 'Topik liputan wajib diisi.').max(300),
  source: z.string().trim().min(1, 'Profil narasumber wajib diisi.').max(400),
  goal: z.string().trim().max(600).optional().default(''),
  tone: z
    .enum([
      'Konfirmasi & Faktual',
      'Kritis & Mendalam (Investigatif)',
      'Empatik (Human Interest)',
      'Cepat / Doorstop',
    ])
    .default('Konfirmasi & Faktual'),
});

// Structured JSON output validation schemas
export const newsOutputSchema = z.object({
  judul: z.string().min(1),
  isi: z.string().min(1),
});

export const editorialCheckOutputSchema = z.object({
  catatan: z.array(z.string()).default([]),
  naskah_perbaikan: z.string().min(1),
});

export const headlineAngleOutputSchema = z.object({
  headlines: z.array(z.string()).min(1).max(10),
  angles: z
    .array(
      z.object({
        judul_angle: z.string().min(1),
        penjelasan: z.string().min(1),
      }),
    )
    .min(1)
    .max(6),
});

export const interviewGuideOutputSchema = z.object({
  bagian: z
    .array(
      z.object({
        kategori: z.string().min(1),
        pertanyaan: z.array(z.string().min(1)).min(1),
      }),
    )
    .min(1),
});
