import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Check, Copy, Loader2, PencilLine, RefreshCw, RotateCcw } from 'lucide-react';
import { generateNewsDraft } from '../services/api';
import {
  copyToClipboard,
  countWords,
  isWithinWordTarget,
  parseTargetWordCount,
} from '../utils/text';
import { VerifyText } from '../components/VerifyText';
import { ConfirmModal } from '../components/ConfirmModal';
import type { NewsDraftState } from '../types';

interface NewsDraftTabProps {
  draft: NewsDraftState;
  onUpdateDraft: (patch: Partial<NewsDraftState>) => void;
  onResetDraft: () => void;
  onSendToEditorial: (text: string) => void;
  onSendToHeadline: (text: string) => void;
  onNotify: (message: string, type?: 'info' | 'success' | 'error') => void;
}

export function NewsDraftTab({
  draft,
  onUpdateDraft,
  onResetDraft,
  onSendToEditorial,
  onSendToHeadline,
  onNotify,
}: NewsDraftTabProps) {
  const [loading, setLoading] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [customWordsError, setCustomWordsError] = useState('');
  const resultRef = useRef<HTMLDivElement>(null);
  const customInputRef = useRef<HTMLInputElement>(null);

  const hasResult = Boolean(draft.resultHeadline || draft.resultBody);
  const wordCount = countWords(draft.resultBody);

  useEffect(() => {
    if (draft.wordLengthPreset === 'Custom') {
      customInputRef.current?.focus();
    } else {
      setCustomWordsError('');
    }
  }, [draft.wordLengthPreset]);

  const validateCustomWords = (raw: string): number | null => {
    const parsed = Number.parseInt(raw.trim(), 10);
    if (Number.isNaN(parsed) || parsed < 100 || parsed > 2500) {
      return null;
    }
    return parsed;
  };

  const resolveWordLength = () => {
    if (draft.wordLengthPreset === 'Custom') {
      const safe = validateCustomWords(draft.customWords) ?? 450;
      return `${safe} kata`;
    }
    return draft.wordLengthPreset;
  };

  const targetWordCount = parseTargetWordCount(resolveWordLength());
  const lengthAligned = isWithinWordTarget(wordCount, targetWordCount);

  const handleGenerate = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!draft.topic.trim() || !draft.location.trim() || !draft.mainFacts.trim()) {
      onNotify('Harap lengkapi Topik, Lokasi, dan Fakta Utama.', 'error');
      return;
    }

    if (draft.wordLengthPreset === 'Custom' && validateCustomWords(draft.customWords) === null) {
      const msg = 'Jumlah kata kustom harus di antara 100 sampai 2.500 kata.';
      setCustomWordsError(msg);
      onNotify(msg, 'error');
      customInputRef.current?.focus();
      return;
    }

    setCustomWordsError('');
    const requestedWordLength = resolveWordLength();
    setLoading(true);
    try {
      const res = await generateNewsDraft({
        tempTitle: draft.tempTitle,
        topic: draft.topic,
        location: draft.location,
        eventDate: draft.eventDate,
        eventTime: draft.eventTime,
        sourcePerson: draft.sourcePerson,
        quote: draft.quote,
        mainFacts: draft.mainFacts,
        chronology: draft.chronology,
        dataStats: draft.dataStats,
        additionalSources: draft.additionalSources,
        newsType: draft.newsType,
        targetAudience: draft.targetAudience,
        writingStyle: draft.writingStyle,
        wordLength: requestedWordLength,
      });

      const generatedBody = res.isi || '';
      const generatedWords = countWords(generatedBody);

      onUpdateDraft({
        resultHeadline: res.judul || 'Naskah Berita',
        resultBody: generatedBody,
      });
      setEditMode(false);
      onNotify(
        `Draf berita berhasil disusun (${generatedWords.toLocaleString('id-ID')} kata, target ~${parseTargetWordCount(requestedWordLength).toLocaleString('id-ID')} kata).`,
        'success',
      );
      window.setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menyusun berita.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    const full = `${draft.resultHeadline.trim()}\n\n${draft.resultBody.trim()}`;
    const ok = await copyToClipboard(full);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
    onNotify(ok ? 'Naskah berita berhasil disalin.' : 'Gagal menyalin otomatis.', ok ? 'success' : 'error');
  };

  return (
    <div className="space-y-8">
      {/* Page Intro */}
      <div className="space-y-2 pb-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-editorial-red">
          5W+1H &middot; Piramida Terbalik
        </p>
        <h2 className="font-sans text-2xl sm:text-[1.85rem] font-bold tracking-tight text-editorial-dark leading-snug">
          Susun Draf Berita
        </h2>
        <p className="text-sm sm:text-[0.94rem] text-editorial-gray max-w-2xl leading-relaxed">
          Masukkan fakta lapangan secara ringkas untuk menghasilkan tulisan akhir yang lugas, berimbang, dan bebas karangan.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="space-y-5">
        {/* Bagian 1 */}
        <fieldset className="editorial-card p-6 sm:p-7">
          <legend className="float-left w-full flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
            <span className="font-sans tabular-nums text-[11px] font-semibold text-editorial-red bg-red-50 px-2 py-0.5 rounded-md">
              01
            </span>
            <span className="text-sm font-semibold tracking-tight text-editorial-dark">
              Identitas Liputan &amp; Lokasi
            </span>
          </legend>
          <div className="clear-both grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2">
              <label htmlFor="tempTitle" className="field-label">
                Judul Sementara <span className="font-normal normal-case tracking-normal text-slate-400">(opsional)</span>
              </label>
              <input
                type="text"
                id="tempTitle"
                value={draft.tempTitle}
                onChange={(e) => onUpdateDraft({ tempTitle: e.target.value })}
                className="field-control"
                placeholder="Contoh: Pemkot Surabaya Resmikan Jalur Sepeda Baru"
              />
            </div>
            <div>
              <label htmlFor="topic" className="field-label">
                Topik Berita <span className="text-editorial-red">*</span>
              </label>
              <input
                type="text"
                id="topic"
                required
                value={draft.topic}
                onChange={(e) => onUpdateDraft({ topic: e.target.value })}
                className="field-control"
                placeholder="Contoh: Transportasi Publik"
              />
            </div>
            <div>
              <label htmlFor="location" className="field-label">
                Lokasi Kejadian <span className="text-editorial-red">*</span>
              </label>
              <input
                type="text"
                id="location"
                required
                value={draft.location}
                onChange={(e) => onUpdateDraft({ location: e.target.value })}
                className="field-control"
                placeholder="Contoh: Surabaya"
              />
            </div>
            <div>
              <label htmlFor="eventDate" className="field-label">
                Tanggal Kejadian
              </label>
              <input
                type="text"
                id="eventDate"
                value={draft.eventDate}
                onChange={(e) => onUpdateDraft({ eventDate: e.target.value })}
                className="field-control"
                placeholder="Contoh: Senin, 28 Desember 2026"
              />
            </div>
            <div>
              <label htmlFor="eventTime" className="field-label">
                Waktu Kejadian
              </label>
              <input
                type="text"
                id="eventTime"
                value={draft.eventTime}
                onChange={(e) => onUpdateDraft({ eventTime: e.target.value })}
                className="field-control"
                placeholder="Contoh: Pukul 09.00 WIB"
              />
            </div>
          </div>
        </fieldset>

        {/* Bagian 2 */}
        <fieldset className="editorial-card p-6 sm:p-7">
          <legend className="float-left w-full flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
            <span className="font-sans tabular-nums text-[11px] font-semibold text-editorial-red bg-red-50 px-2 py-0.5 rounded-md">
              02
            </span>
            <span className="text-sm font-semibold tracking-tight text-editorial-dark">
              Narasumber &amp; Kutipan
            </span>
          </legend>
          <div className="clear-both space-y-5">
            <div>
              <label htmlFor="sourcePerson" className="field-label">
                Narasumber (Nama &amp; Jabatan)
              </label>
              <input
                type="text"
                id="sourcePerson"
                value={draft.sourcePerson}
                onChange={(e) => onUpdateDraft({ sourcePerson: e.target.value })}
                className="field-control"
                placeholder="Contoh: Budi Santoso (Kepala Dinas Perhubungan)"
              />
            </div>
            <div>
              <label htmlFor="quote" className="field-label">
                Kutipan Langsung / Tidak Langsung
              </label>
              <textarea
                id="quote"
                rows={2}
                value={draft.quote}
                onChange={(e) => onUpdateDraft({ quote: e.target.value })}
                className="field-control leading-relaxed resize-y"
                placeholder="Masukkan kutipan narasumber tanpa mengubah maknanya..."
              />
            </div>
          </div>
        </fieldset>

        {/* Bagian 3 */}
        <fieldset className="editorial-card p-6 sm:p-7">
          <legend className="float-left w-full flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
            <span className="font-sans tabular-nums text-[11px] font-semibold text-editorial-red bg-red-50 px-2 py-0.5 rounded-md">
              03
            </span>
            <span className="text-sm font-semibold tracking-tight text-editorial-dark">
              Fakta Utama, Data &amp; Kronologi
            </span>
          </legend>
          <div className="clear-both space-y-5">
            <div>
              <label htmlFor="mainFacts" className="field-label">
                Fakta Utama (5W+1H) <span className="text-editorial-red">*</span>
              </label>
              <textarea
                id="mainFacts"
                rows={4}
                required
                value={draft.mainFacts}
                onChange={(e) => onUpdateDraft({ mainFacts: e.target.value })}
                className="field-control leading-relaxed resize-y"
                placeholder="Apa yang terjadi, siapa yang terlibat, mengapa terjadi, dan dampaknya..."
              />
            </div>
            <div>
              <label htmlFor="chronology" className="field-label">
                Kronologi Kejadian
              </label>
              <textarea
                id="chronology"
                rows={3}
                value={draft.chronology}
                onChange={(e) => onUpdateDraft({ chronology: e.target.value })}
                className="field-control leading-relaxed resize-y"
                placeholder="Urutan peristiwa dari awal hingga situasi terkini..."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="dataStats" className="field-label">
                  Data / Statistik
                </label>
                <textarea
                  id="dataStats"
                  rows={2}
                  value={draft.dataStats}
                  onChange={(e) => onUpdateDraft({ dataStats: e.target.value })}
                  className="field-control resize-y"
                  placeholder="Angka, persentase, anggaran, jumlah terdampak..."
                />
              </div>
              <div>
                <label htmlFor="additionalSources" className="field-label">
                  Sumber Tambahan
                </label>
                <textarea
                  id="additionalSources"
                  rows={2}
                  value={draft.additionalSources}
                  onChange={(e) => onUpdateDraft({ additionalSources: e.target.value })}
                  className="field-control resize-y"
                  placeholder="Laporan saksi, rilis resmi, data instansi..."
                />
              </div>
            </div>
          </div>
        </fieldset>

        {/* Bagian 4 */}
        <fieldset className="editorial-card p-6 sm:p-7">
          <legend className="float-left w-full flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
            <span className="font-sans tabular-nums text-[11px] font-semibold text-editorial-red bg-red-50 px-2 py-0.5 rounded-md">
              04
            </span>
            <span className="text-sm font-semibold tracking-tight text-editorial-dark">
              Pengaturan Format &amp; Redaksional
            </span>
          </legend>
          <div className="clear-both grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div>
              <label htmlFor="newsType" className="field-label">
                Jenis Tulisan
              </label>
              <select
                id="newsType"
                value={draft.newsType}
                onChange={(e) => onUpdateDraft({ newsType: e.target.value as NewsDraftState['newsType'] })}
                className="field-control font-medium"
              >
                <option value="Hard News">Hard News</option>
                <option value="Liputan">Liputan</option>
                <option value="Hot News">Hot News</option>
                <option value="Feature">Feature</option>
                <option value="Interview">Interview</option>
                <option value="Analisis">Analisis</option>
              </select>
            </div>
            <div>
              <label htmlFor="targetAudience" className="field-label">
                Target Pembaca
              </label>
              <select
                id="targetAudience"
                value={draft.targetAudience}
                onChange={(e) => onUpdateDraft({ targetAudience: e.target.value as NewsDraftState['targetAudience'] })}
                className="field-control font-medium"
              >
                <option value="Umum">Umum</option>
                <option value="Lokal">Lokal</option>
                <option value="Akademik">Akademik</option>
                <option value="Profesional">Profesional</option>
              </select>
            </div>
            <div>
              <label htmlFor="writingStyle" className="field-label">
                Gaya Bahasa
              </label>
              <select
                id="writingStyle"
                value={draft.writingStyle}
                onChange={(e) => onUpdateDraft({ writingStyle: e.target.value as NewsDraftState['writingStyle'] })}
                className="field-control font-medium"
              >
                <option value="Straight News">Straight News</option>
                <option value="Media Lokal Profesional">Media Lokal Profesional</option>
                <option value="Nasional">Nasional</option>
                <option value="Investigatif">Investigatif</option>
                <option value="Human Interest">Human Interest</option>
                <option value="Feature">Feature</option>
                <option value="Formal">Formal</option>
              </select>
            </div>
            <div>
              <label htmlFor="wordLength" className="field-label">
                Panjang Tulisan
              </label>
              <select
                id="wordLength"
                name="wordLength"
                aria-describedby="wordLength-help"
                value={draft.wordLengthPreset}
                onChange={(e) => {
                  const next = e.target.value as NewsDraftState['wordLengthPreset'];
                  onUpdateDraft({
                    wordLengthPreset: next,
                    ...(next === 'Custom' && !draft.customWords.trim() ? { customWords: '450' } : {}),
                  });
                }}
                className="field-control font-medium"
              >
                <option value="300 kata">300 kata</option>
                <option value="500 kata">500 kata</option>
                <option value="700 kata">700 kata</option>
                <option value="1.000 kata">1.000 kata</option>
                <option value="Custom">Custom...</option>
              </select>
              <p id="wordLength-help" className="mt-1.5 text-[11px] text-editorial-muted leading-snug">
                Isi berita dikalibrasi mendekati target (±10%).
              </p>
            </div>
          </div>

          {draft.wordLengthPreset === 'Custom' && (
            <div className="mt-5 pt-5 border-t border-slate-100 max-w-sm">
              <label htmlFor="customWords" className="field-label">
                Jumlah Kata Kustom (100–2.500)
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  ref={customInputRef}
                  type="number"
                  inputMode="numeric"
                  id="customWords"
                  name="customWords"
                  min={100}
                  max={2500}
                  step={50}
                  value={draft.customWords}
                  aria-invalid={customWordsError ? 'true' : undefined}
                  aria-describedby={customWordsError ? 'customWords-help customWords-error' : 'customWords-help'}
                  onChange={(e) => {
                    onUpdateDraft({ customWords: e.target.value });
                    if (customWordsError) setCustomWordsError('');
                  }}
                  onBlur={() => {
                    if (validateCustomWords(draft.customWords) === null) {
                      setCustomWordsError('Masukkan angka antara 100 hingga 2.500 kata.');
                    }
                  }}
                  placeholder="450"
                  className="field-control w-32"
                />
                <span className="text-xs text-editorial-muted font-medium">kata</span>
              </div>
              <p id="customWords-help" className="mt-1.5 text-[11px] text-editorial-muted">
                Rentang yang didukung: 100–2.500 kata.
              </p>
              {customWordsError && (
                <p id="customWords-error" role="status" aria-live="polite" className="mt-1 text-xs font-medium text-editorial-red">
                  {customWordsError}
                </p>
              )}
            </div>
          )}
        </fieldset>

        {/* Action Row */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-4 pt-2">
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-editorial-red py-2 px-3 rounded-lg transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Formulir
          </button>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-8 py-3.5 bg-editorial-red hover:bg-editorial-red-hover disabled:opacity-70 disabled:cursor-not-allowed text-white font-semibold text-sm tracking-wide rounded-xl shadow-[0_6px_18px_-6px_rgba(185,28,28,0.55)] transition inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{loading ? 'Menyusun Berita...' : 'Generate Berita'}</span>
          </button>
        </div>
      </form>

      {/* Hasil Berita — Editorial Reading Sheet */}
      {hasResult && (
        <section ref={resultRef} className="pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-editorial-red">
                Hasil Berita
              </span>
              <span className="h-3 w-px bg-slate-300" aria-hidden="true" />
              <span className="text-xs font-semibold text-editorial-dark">
                {wordCount.toLocaleString('id-ID')} kata
              </span>
              <span className="text-xs text-editorial-muted">
                (Target ~{targetWordCount.toLocaleString('id-ID')} kata)
              </span>
              {lengthAligned && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 border border-emerald-200/80">
                  <Check className="w-3 h-3" aria-hidden="true" />
                  Sesuai target
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSendToEditorial(`${draft.resultHeadline.trim()}\n\n${draft.resultBody.trim()}`)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-lentera-blue bg-lentera-blue-light hover:bg-blue-100/80 px-3.5 py-2 rounded-full transition cursor-pointer"
              >
                Cek PUEBI
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onSendToHeadline(`${draft.resultHeadline.trim()}\n\n${draft.resultBody.trim()}`)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 px-3.5 py-2 rounded-full transition cursor-pointer"
              >
                Headline &amp; Angle
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <article className="editorial-sheet p-7 sm:p-11">
            <div className="mb-7 pb-6 border-b border-slate-100">
              <div className="text-[10px] text-slate-400 mb-2 uppercase font-semibold tracking-[0.14em]">
                Judul Berita
              </div>
              {editMode ? (
                <input
                  type="text"
                  aria-label="Edit judul berita"
                  value={draft.resultHeadline}
                  onChange={(e) => onUpdateDraft({ resultHeadline: e.target.value })}
                  className="field-control font-sans text-xl sm:text-2xl font-bold leading-snug"
                />
              ) : (
                <h3 className="font-sans text-2xl sm:text-[1.75rem] font-bold text-editorial-dark leading-[1.3] tracking-tight">
                  {draft.resultHeadline || 'Naskah Berita'}
                </h3>
              )}
            </div>

            <div>
              <div className="text-[10px] text-slate-400 mb-3 uppercase font-semibold tracking-[0.14em]">
                Isi Berita
              </div>
              {editMode ? (
                <textarea
                  rows={12}
                  aria-label="Edit isi berita"
                  value={draft.resultBody}
                  onChange={(e) => onUpdateDraft({ resultBody: e.target.value })}
                  className="field-control font-sans text-[1.02rem] leading-[1.9] resize-y"
                />
              ) : (
                <VerifyText
                  text={draft.resultBody}
                  className="font-sans text-slate-800 text-[1.02rem] sm:text-[1.06rem] leading-[1.9] max-w-[65ch]"
                />
              )}
            </div>
          </article>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-50 text-editorial-dark text-xs font-semibold border border-slate-200 rounded-xl transition cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                )}
                {copied ? 'Tersalin' : 'Copy Naskah'}
              </button>
              <button
                type="button"
                onClick={() => setEditMode((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl border transition cursor-pointer ${
                  editMode
                    ? 'bg-editorial-dark text-white border-editorial-dark'
                    : 'bg-white hover:bg-slate-50 text-editorial-dark border-slate-200'
                }`}
              >
                <PencilLine className="w-3.5 h-3.5" aria-hidden="true" />
                {editMode ? 'Selesai Edit' : 'Edit'}
              </button>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleGenerate()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-editorial-red hover:bg-editorial-red-hover disabled:opacity-70 text-white text-xs font-semibold rounded-xl transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Generate Ulang
            </button>
          </div>
        </section>
      )}

      <ConfirmModal
        open={confirmResetOpen}
        title="Reset formulir berita?"
        description="Seluruh isian formulir dan hasil berita di halaman ini akan dibersihkan."
        confirmLabel="Reset Formulir"
        destructive
        onConfirm={() => {
          setConfirmResetOpen(false);
          setCustomWordsError('');
          onResetDraft();
          setEditMode(false);
          onNotify('Formulir telah direset.', 'info');
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
