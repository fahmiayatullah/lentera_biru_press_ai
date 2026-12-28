import { useState, type FormEvent } from 'react';
import { Check, Copy, Loader2 } from 'lucide-react';
import { generateInterviewGuide } from '../services/api';
import { copyToClipboard } from '../utils/text';
import type { InterviewGuideResult, InterviewTone } from '../types';

interface InterviewGuideTabProps {
  topic: string;
  source: string;
  goal: string;
  tone: InterviewTone;
  onUpdateFields: (patch: {
    interviewTopic?: string;
    interviewSource?: string;
    interviewGoal?: string;
    interviewTone?: InterviewTone;
  }) => void;
  result: InterviewGuideResult | null;
  onSetResult: (res: InterviewGuideResult | null) => void;
  onNotify: (message: string, type?: 'info' | 'success' | 'error') => void;
}

export function InterviewGuideTab({
  topic,
  source,
  goal,
  tone,
  onUpdateFields,
  result,
  onSetResult,
  onNotify,
}: InterviewGuideTabProps) {
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const formatGuideText = (guide: InterviewGuideResult) =>
    guide.bagian
      .map(
        (sec) =>
          `${sec.kategori.toUpperCase()}\n${sec.pertanyaan.map((q, i) => `${i + 1}. ${q}`).join('\n')}`,
      )
      .join('\n\n');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!topic.trim() || !source.trim()) {
      onNotify('Harap isi Topik Liputan dan Profil Narasumber.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await generateInterviewGuide({ topic, source, goal, tone });
      onSetResult({ bagian: res.bagian, model: res.model });
      onNotify('Panduan wawancara berhasil disusun.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menyusun panduan wawancara.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2 pb-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-lentera-blue">
          Persiapan Liputan
        </p>
        <h2 className="font-sans text-2xl sm:text-[1.85rem] font-bold tracking-tight text-editorial-dark leading-snug">
          Panduan Wawancara
        </h2>
        <p className="text-sm sm:text-[0.94rem] text-editorial-gray max-w-2xl leading-relaxed">
          Susun daftar pertanyaan terstruktur dan terarah bagi narasumber sebelum turun ke lapangan.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="editorial-card p-6 sm:p-7 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="intTopic" className="field-label">
              Topik Liputan <span className="text-editorial-red">*</span>
            </label>
            <input
              type="text"
              id="intTopic"
              required
              value={topic}
              onChange={(e) => onUpdateFields({ interviewTopic: e.target.value })}
              className="field-control"
              placeholder="Contoh: Penanganan Banjir Tahunan"
            />
          </div>
          <div>
            <label htmlFor="intSource" className="field-label">
              Profil Narasumber <span className="text-editorial-red">*</span>
            </label>
            <input
              type="text"
              id="intSource"
              required
              value={source}
              onChange={(e) => onUpdateFields({ interviewSource: e.target.value })}
              className="field-control"
              placeholder="Contoh: Kepala BPBD / Warga Terdampak"
            />
          </div>
          <div>
            <label htmlFor="intGoal" className="field-label">
              Tujuan Wawancara
            </label>
            <input
              type="text"
              id="intGoal"
              value={goal}
              onChange={(e) => onUpdateFields({ interviewGoal: e.target.value })}
              className="field-control"
              placeholder="Contoh: Kendala anggaran & solusi konkret"
            />
          </div>
          <div>
            <label htmlFor="intTone" className="field-label">
              Pendekatan Wawancara
            </label>
            <select
              id="intTone"
              value={tone}
              onChange={(e) => onUpdateFields({ interviewTone: e.target.value as InterviewTone })}
              className="field-control font-medium"
            >
              <option value="Konfirmasi & Faktual">Konfirmasi &amp; Faktual</option>
              <option value="Kritis & Mendalam (Investigatif)">Kritis &amp; Mendalam (Investigatif)</option>
              <option value="Empatik (Human Interest)">Empatik (Human Interest)</option>
              <option value="Cepat / Doorstop">Cepat / Doorstop</option>
            </select>
          </div>
        </div>
        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-7 py-3 bg-lentera-blue hover:bg-lentera-blue-hover disabled:opacity-70 disabled:cursor-not-allowed text-white font-semibold text-sm rounded-xl shadow-[0_6px_18px_-6px_rgba(29,78,216,0.5)] transition inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{loading ? 'Menyusun Panduan...' : 'Susun Panduan Wawancara'}</span>
          </button>
        </div>
      </form>

      {result && (
        <div className="editorial-sheet p-7 sm:p-10 space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Daftar Pertanyaan Terstruktur
            </h3>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyToClipboard(formatGuideText(result));
                if (ok) {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                }
                onNotify(ok ? 'Panduan wawancara berhasil disalin.' : 'Gagal menyalin otomatis.', ok ? 'success' : 'error');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 px-3.5 py-2 rounded-xl transition cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              )}
              {copied ? 'Tersalin' : 'Copy Panduan'}
            </button>
          </div>

          <div className="space-y-6">
            {result.bagian.map((sec, idx) => (
              <div key={idx} className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-sans tabular-nums text-[11px] font-semibold text-lentera-blue bg-lentera-blue-light px-2 py-0.5 rounded-md">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h4 className="font-semibold text-sm text-editorial-dark tracking-tight">
                    {sec.kategori}
                  </h4>
                </div>
                <ol className="space-y-2.5 pl-1 border-l border-slate-200 ml-3">
                  {sec.pertanyaan.map((q, qIdx) => (
                    <li
                      key={qIdx}
                      className="pl-4 text-sm text-slate-700 leading-relaxed flex gap-2.5"
                    >
                      <span className="text-xs font-medium text-slate-400 mt-0.5 shrink-0">
                        {qIdx + 1}.
                      </span>
                      <span>{q}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
