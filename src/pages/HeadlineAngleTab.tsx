import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { generateHeadlinesAndAngles } from '../services/api';
import type { HeadlineAngleResult, HeadlineStyle } from '../types';

interface HeadlineAngleTabProps {
  context: string;
  onChangeContext: (text: string) => void;
  style: HeadlineStyle;
  onChangeStyle: (style: HeadlineStyle) => void;
  result: HeadlineAngleResult | null;
  onSetResult: (res: HeadlineAngleResult | null) => void;
  onApplyHeadline: (title: string) => void;
  onNotify: (message: string, type?: 'info' | 'success' | 'error') => void;
}

export function HeadlineAngleTab({
  context,
  onChangeContext,
  style,
  onChangeStyle,
  result,
  onSetResult,
  onApplyHeadline,
  onNotify,
}: HeadlineAngleTabProps) {
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    if (!context.trim()) {
      onNotify('Masukkan topik atau ringkasan naskah.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await generateHeadlinesAndAngles({ context, style });
      onSetResult({
        headlines: res.headlines,
        angles: res.angles,
        model: res.model,
      });
      onNotify('Rekomendasi Headline & Angle berhasil dibuat.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal membuat headline & angle.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2 pb-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-editorial-red">
          Kurasi Judul &middot; Non-Clickbait
        </p>
        <h2 className="font-sans text-2xl sm:text-[1.85rem] font-bold tracking-tight text-editorial-dark leading-snug">
          Headline &amp; Angle
        </h2>
        <p className="text-sm sm:text-[0.94rem] text-editorial-gray max-w-2xl leading-relaxed">
          Hasilkan rekomendasi judul yang kuat tanpa clickbait beserta sudut pandang (<em>angle</em>) liputan yang tajam.
        </p>
      </div>

      <div className="editorial-card p-6 sm:p-7 space-y-5">
        <div>
          <label htmlFor="headlineContext" className="field-label">
            Topik atau Ringkasan Naskah
          </label>
          <textarea
            id="headlineContext"
            rows={5}
            value={context}
            onChange={(e) => onChangeContext(e.target.value)}
            className="field-control leading-relaxed resize-y"
            placeholder="Masukkan ringkasan fakta berita atau isi naskah..."
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-end">
          <div>
            <label htmlFor="headlineStyle" className="field-label">
              Gaya Headline
            </label>
            <select
              id="headlineStyle"
              value={style}
              onChange={(e) => onChangeStyle(e.target.value as HeadlineStyle)}
              className="field-control font-medium"
            >
              <option value="Straight News / Informatif">Straight News / Informatif</option>
              <option value="Digital / Klik-Layak Non-Clickbait">Digital / Klik-Layak Non-Clickbait</option>
              <option value="Investigatif & Tajam">Investigatif &amp; Tajam</option>
              <option value="Human Interest / Feature">Human Interest / Feature</option>
            </select>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="w-full px-6 py-3 bg-editorial-red hover:bg-editorial-red-hover disabled:opacity-70 disabled:cursor-not-allowed text-white font-semibold text-sm rounded-xl shadow-[0_6px_18px_-6px_rgba(185,28,28,0.55)] transition inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{loading ? 'Menyusun Rekomendasi...' : 'Buat Headline & Angle'}</span>
          </button>
        </div>
      </div>

      {result && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="editorial-sheet p-6 sm:p-7">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 mb-4 pb-3 border-b border-slate-100">
              Rekomendasi Judul
            </h3>
            <ul className="divide-y divide-slate-100">
              {result.headlines.map((title, idx) => (
                <li key={idx} className="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-3">
                  <div className="flex gap-3 min-w-0">
                    <span className="font-sans tabular-nums text-[11px] text-slate-400 mt-0.5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-sm font-semibold text-editorial-dark leading-snug">
                      {title}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyHeadline(title)}
                    className="text-[11px] font-semibold text-slate-600 border border-slate-200 hover:border-editorial-red hover:text-editorial-red px-2.5 py-1 rounded-full shrink-0 transition cursor-pointer"
                  >
                    Pakai
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="editorial-sheet p-6 sm:p-7">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 mb-4 pb-3 border-b border-slate-100">
              Sudut Pandang Liputan
            </h3>
            <ul className="space-y-4">
              {result.angles.map((angle, idx) => (
                <li
                  key={idx}
                  className="border-l-2 border-lentera-blue/70 pl-4 py-0.5 space-y-1"
                >
                  <div className="font-sans text-[0.95rem] font-bold text-editorial-dark leading-snug">
                    {angle.judul_angle}
                  </div>
                  <p className="text-xs text-editorial-gray leading-relaxed">
                    {angle.penjelasan}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
