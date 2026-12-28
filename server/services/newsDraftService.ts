import {
  newsOutputSchema,
  type NewsDraftInput,
} from '../schemas/aiSchemas.js';
import { EDITORIAL_SYSTEM_PROMPT } from './editorialPrompt.js';
import type { GeminiService } from './geminiService.js';

export interface WordCountRange {
  target: number;
  min: number;
  max: number;
  paragraphMin: number;
  paragraphMax: number;
}

export interface NewsDraftOutput {
  judul: string;
  isi: string;
}

export interface CalibratedNewsResult extends NewsDraftOutput {
  model: string;
  targetWords: number;
  actualWords: number;
}

const NEWS_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    judul: { type: 'STRING' },
    isi: { type: 'STRING' },
  },
  required: ['judul', 'isi'],
};

const CALIBRATION_TIME_BUDGET_MS = 28000;

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function parseTargetWordCount(wordLength: string, fallback = 500): number {
  const normalized = wordLength.replace(/[.,]/g, '');
  const match = normalized.match(/\d+/);
  if (!match) return fallback;
  const parsed = Number.parseInt(match[0], 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(2500, Math.max(100, parsed));
}

export function getWordCountRange(targetWords: number): WordCountRange {
  const clamped = Math.min(2500, Math.max(100, Math.round(targetWords)));
  const margin = Math.max(15, Math.round(clamped * 0.1));
  const min = Math.max(60, clamped - margin);
  const max = clamped + margin;
  const estimatedParagraphs = Math.max(3, Math.round(clamped / 55));

  return {
    target: clamped,
    min,
    max,
    paragraphMin: Math.max(3, estimatedParagraphs - 1),
    paragraphMax: estimatedParagraphs + 2,
  };
}

function isWithinRange(wordCount: number, range: WordCountRange): boolean {
  return wordCount >= range.min && wordCount <= range.max;
}

function formatInputDataBlock(data: NewsDraftInput): string {
  return `- Jenis: ${data.newsType} | Target: ${data.targetAudience} | Gaya: ${data.writingStyle} | Target Panjang: ${data.wordLength}
- Judul Sementara: ${data.tempTitle || '(buat judul baru)'}
- Topik: ${data.topic}
- Lokasi: ${data.location}
- Tanggal/Waktu: ${data.eventDate || '-'} / ${data.eventTime || '-'}
- Narasumber: ${data.sourcePerson || '-'}
- Kutipan: ${data.quote || '-'}
- Fakta Utama: ${data.mainFacts}
- Kronologi: ${data.chronology || '-'}
- Data/Statistik: ${data.dataStats || '-'}
- Sumber Tambahan: ${data.additionalSources || '-'}`;
}

export function buildNewsDraftPrompt(data: NewsDraftInput, range: WordCountRange): string {
  const midParagraphs = Math.max(3, Math.round((range.paragraphMin + range.paragraphMax) / 2));
  const avgParagraphWords = Math.max(30, Math.round(range.target / midParagraphs));

  return `Tulis naskah berita berdasarkan data berikut.

ATURAN KERAS ANTI-KARANGAN:
- JANGAN mengarang nama orang, tokoh, pengamat, pemerhati, pakar, warga, badan/dinas/instansi baru, angka, lokasi tambahan, tanggal/jam, jadwal, kutipan, sambutan/harapan narasumber, suasana lokasi, atau reaksi masyarakat yang TIDAK tertulis dalam data masukan di bawah.
- Jangan menulis penanda [PERLU VERIFIKASI] ganda berturut-turut dalam satu titik (cukup satu penanda per bagian yang belum terkonfirmasi).

DATA MASUKAN:
${formatInputDataBlock(data)}

KETENTUAN PANJANG NASKAH (WAJIB DIPATUHI):
- Panjang bagian "isi" harus mendekati ${range.target} kata (rentang pas: ${range.min}–${range.max} kata, dihitung per kata dipisah spasi).
- Susun sekitar ${range.paragraphMin}–${range.paragraphMax} paragraf yang utuh dan runtut, rata-rata sekitar ${avgParagraphWords} kata per paragraf, dipisah dua newline ("\\n\\n").
- Cara menyesuaikan panjang secara akurat:
  1. Jika data masukan ringkas sedangkan target panjang besar (${range.target} kata), jabarkan unsur 5W+1H yang benar-benar ada di data secara menyeluruh, bahas kronologi/data/kutipan yang tersedia, jelaskan fungsi umum layanan/topik secara netral tanpa klaim fakta baru, serta uraikan dalam kalimat berita lengkap hal-hal teknis/redaksional yang masih perlu dikonfirmasi wartawan di lapangan (misalnya jadwal operasional, mekanisme layanan, pihak pengelola, anggaran, maupun keterangan resmi narasumber) dengan menyematkan [PERLU VERIFIKASI] — tanpa menebak jawabannya.
  2. Jika target panjang pendek (${range.target} kata) sementara data masukan panjang, pilih fakta paling inti sesuai piramida terbalik dan padatkan kalimat agar total "isi" tetap di rentang ${range.min}–${range.max} kata.

Keluarkan JSON: {"judul": "...", "isi": "naskah dengan dateline kota dan paragraf dipisah dua newline"}.`;
}

export function buildLengthCalibrationPrompt(
  data: NewsDraftInput,
  draft: NewsDraftOutput,
  currentWords: number,
  range: WordCountRange,
): string {
  const isTooShort = currentWords < range.min;
  const deltaWords = Math.abs(range.target - currentWords);
  const deltaParagraphs = Math.max(1, Math.round(deltaWords / 55));

  const adjustmentRule = isTooShort
    ? `Draf saat ini baru berjumlah ${currentWords} kata, sehingga MASIH KURANG sekitar ${deltaWords} kata dari target ${range.target} kata (rentang wajib: ${range.min}–${range.max} kata).
TUGAS PENYESUAIAN:
- Pertahankan judul dan seluruh fakta akurat pada draf di bawah, lalu PERPANJANG dengan menambahkan sekitar ${deltaParagraphs} paragraf baru (~50–65 kata per paragraf) atau memperjelas uraian tanpa pengulangan kalimat.
- Fokuskan pengembangan pada konteks umum topik bagi pembaca ${data.targetAudience} tanpa klaim baru serta rincian hal yang masih memerlukan konfirmasi lapangan (jadwal, mekanisme akses, pengelola, sumber anggaran, atau keterangan resmi pihak terkait) dengan menyematkan penanda [PERLU VERIFIKASI] secara wajar (maksimal satu penanda per bagian, jangan ganda).
- DILARANG KERAS menambah nama dinas/lembaga baru, tokoh, pengamat, pemerhati, pakar, jadwal resmi fiktif, sambutan yang tidak ada di input, atau reaksi warga fiktif.
- Pastikan total panjang "isi" mencapai ${range.min}–${range.max} kata.`
    : `Draf saat ini berjumlah ${currentWords} kata, sehingga KELEBIHAN sekitar ${deltaWords} kata dari target ${range.target} kata (rentang wajib: ${range.min}–${range.max} kata).
TUGAS PENYESUAIAN:
- Ringkas dan padatkan naskah dengan memangkas pengulangan serta uraian sekunder sekitar ${deltaWords} kata.
- Tetap pertahankan judul, dateline kota, lead 5W+1H utama, seluruh fakta dan kutipan dari data masukan, serta penanda [PERLU VERIFIKASI] penting hingga panjang "isi" tepat di rentang ${range.min}–${range.max} kata.`;

  return `Sesuaikan panjang naskah berita berikut agar pas dengan target panjang redaksional, TANPA mengarang fakta baru di luar data masukan.

DATA MASUKAN ASLI:
${formatInputDataBlock(data)}

DRAF SAAT INI (${currentWords} kata):
Judul: ${draft.judul}
Isi:
${draft.isi}

${adjustmentRule}

Keluarkan JSON: {"judul": "...", "isi": "naskah hasil penyesuaian dengan paragraf dipisah dua newline"}.`;
}

export async function generateCalibratedNewsDraft(
  gemini: GeminiService,
  data: NewsDraftInput,
  maxCalibrationRounds = 2,
): Promise<CalibratedNewsResult> {
  const range = getWordCountRange(parseTargetWordCount(data.wordLength));
  const startedAt = Date.now();

  const initial = await gemini.generateJson(
    {
      systemInstruction: EDITORIAL_SYSTEM_PROMPT,
      prompt: buildNewsDraftPrompt(data, range),
      temperature: 0.35,
      responseSchema: NEWS_RESPONSE_SCHEMA,
    },
    (raw) => newsOutputSchema.parse(raw),
  );

  let bestOutput: NewsDraftOutput = initial.data;
  let bestModel = initial.model;
  let bestWords = countWords(bestOutput.isi);

  for (let round = 0; round < maxCalibrationRounds; round++) {
    if (isWithinRange(bestWords, range)) break;
    if (Date.now() - startedAt > CALIBRATION_TIME_BUDGET_MS) break;

    const previousWords = bestWords;
    try {
      const calibrated = await gemini.generateJson(
        {
          systemInstruction: EDITORIAL_SYSTEM_PROMPT,
          prompt: buildLengthCalibrationPrompt(data, bestOutput, bestWords, range),
          temperature: 0.3,
          responseSchema: NEWS_RESPONSE_SCHEMA,
          preferredModel: bestModel,
        },
        (raw) => newsOutputSchema.parse(raw),
      );

      const candidateWords = countWords(calibrated.data.isi);
      const candidateDiff = Math.abs(candidateWords - range.target);
      const bestDiff = Math.abs(bestWords - range.target);

      if (candidateDiff < bestDiff) {
        bestOutput = calibrated.data;
        bestModel = calibrated.model;
        bestWords = candidateWords;
      }

      if (candidateWords === previousWords) break;
    } catch {
      // Preserve already valid draft if optional calibration pass fails transiently
      break;
    }
  }

  return {
    judul: bestOutput.judul,
    isi: bestOutput.isi,
    model: bestModel,
    targetWords: range.target,
    actualWords: bestWords,
  };
}
