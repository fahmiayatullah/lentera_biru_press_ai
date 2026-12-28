import { useState } from 'react';
import { Check, Copy, Loader2 } from 'lucide-react';
import { checkEditorialPuebi } from '../services/api';
import { copyToClipboard } from '../utils/text';
import { VerifyText } from '../components/VerifyText';
import type { EditorialCheckResult } from '../types';

interface EditorialCheckTabProps {
  inputText: string;
  onChangeInput: (text: string) => void;
  result: EditorialCheckResult | null;
  onSetResult: (res: EditorialCheckResult | null) => void;
  onNotify: (message: string, type?: 'info' | 'success' | 'error') => void;
}

export function EditorialCheckTab({
  inputText,
  onChangeInput,
  result,
  onSetResult,
  onNotify,
}: EditorialCheckTabProps) {
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCheck = async () => {
    if (!inputText.trim()) {
      onNotify('Masukkan naskah yang ingin diperiksa terlebih dahulu.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await checkEditorialPuebi({ text: inputText });
      onSetResult({
        catatan: res.catatan,
        naskah_perbaikan: res.naskah_perbaikan,
        model: res.model,
      });
      onNotify('Pemeriksaan Editorial & PUEBI selesai.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memeriksa naskah.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2 pb-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-lentera-blue">
          EYD &middot; Tata Bahasa &middot; Presisi
        </p>
        <h2 className="font-sans text-2xl sm:text-[1.85rem] font-bold tracking-tight text-editorial-dark leading-snug">
          Cek Editorial &amp; PUEBI
        </h2>
        <p className="text-sm sm:text-[0.94rem] text-editorial-gray max-w-2xl leading-relaxed">
          Periksa ejaan baku, tanda baca, dan keselarasan kaidah jurnalistik Indonesia tanpa mengubah fakta atau kutipan.
        </p>
      </div>

      <div className="editorial-card p-6 sm:p-7 space-y-5">
        <div>
          <label htmlFor="editorialInput" className="field-label">
            Naskah Berita yang Akan Diperiksa
          </label>
          <textarea
            id="editorialInput"
            rows={9}
            value={inputText}
            onChange={(e) => onChangeInput(e.target.value)}
            className="field-control font-sans text-[0.97rem] leading-[1.85] resize-y"
            placeholder="Tempel naskah berita di sini atau klik 'Cek PUEBI' dari halaman Draf Berita..."
          />
        </div>
        <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              onChangeInput('');
              onSetResult(null);
            }}
            className="text-xs font-medium text-slate-500 hover:text-editorial-red py-2 px-3 cursor-pointer"
          >
            Bersihkan
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleCheck}
            className="w-full sm:w-auto px-7 py-3 bg-lentera-blue hover:bg-lentera-blue-hover disabled:opacity-70 disabled:cursor-not-allowed text-white font-semibold text-sm rounded-xl shadow-[0_6px_18px_-6px_rgba(29,78,216,0.5)] transition inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{loading ? 'Memeriksa Naskah...' : 'Periksa Editorial & PUEBI'}</span>
          </button>
        </div>
      </div>

      {result && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/55 p-6 sm:p-7">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-900 mb-4">
              Catatan Koreksi Redaksional &amp; PUEBI
            </h3>
            {result.catatan.length === 0 ? (
              <p className="text-sm text-amber-900">Tidak ditemukan catatan koreksi mayor.</p>
            ) : (
              <ul className="space-y-2.5 text-sm text-amber-950/90 leading-relaxed">
                {result.catatan.map((note, idx) => (
                  <li key={idx} className="flex gap-3">
                    <span className="font-sans tabular-nums text-[11px] font-medium text-amber-700 mt-0.5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <article className="editorial-sheet p-7 sm:p-10">
            <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Naskah Hasil Perbaikan
              </h3>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyToClipboard(result.naskah_perbaikan);
                  if (ok) {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2000);
                  }
                  onNotify(ok ? 'Teks berhasil disalin.' : 'Gagal menyalin otomatis.', ok ? 'success' : 'error');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 px-3.5 py-2 rounded-xl transition cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                )}
                {copied ? 'Tersalin' : 'Copy Hasil'}
              </button>
            </div>
            <VerifyText
              text={result.naskah_perbaikan}
              className="font-sans text-slate-800 text-[1.02rem] leading-[1.9] max-w-[65ch]"
            />
          </article>
        </div>
      )}
    </div>
  );
}
