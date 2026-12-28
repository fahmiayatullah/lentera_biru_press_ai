import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { fetchHealth } from './services/api';
import { EMPTY_NEWS_DRAFT, loadDraftState, saveDraftState } from './utils/storage';
import { createId } from './utils/text';
import { ToastRegion, type ToastNotice } from './components/Toast';
import { NewsDraftTab } from './pages/NewsDraftTab';
import { EditorialCheckTab } from './pages/EditorialCheckTab';
import { HeadlineAngleTab } from './pages/HeadlineAngleTab';
import { InterviewGuideTab } from './pages/InterviewGuideTab';
import type {
  HealthResponse,
  JournalismStoreState,
  JournalismTabId,
  NewsDraftState,
} from './types';

const TABS: Array<{ id: JournalismTabId; index: string; label: string }> = [
  { id: 'news', index: '01', label: 'Draf Berita' },
  { id: 'editorial', index: '02', label: 'Cek PUEBI' },
  { id: 'headline', index: '03', label: 'Headline & Angle' },
  { id: 'interview', index: '04', label: 'Panduan Wawancara' },
];

export default function App() {
  const [store, setStore] = useState<JournalismStoreState>(() => loadDraftState());
  const [activeTab, setActiveTab] = useState<JournalismTabId>('news');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    saveDraftState(store);
  }, [store]);

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const idx = TABS.findIndex((t) => t.id === activeTab);
    const btn = tabRefs.current[idx];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [activeTab]);

  const notify = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    setToast({ id: createId('toast'), message, type });
  }, []);

  const updateNewsDraft = useCallback((patch: Partial<NewsDraftState>) => {
    setStore((prev) => ({
      ...prev,
      newsDraft: { ...prev.newsDraft, ...patch },
    }));
  }, []);

  const resetNewsDraft = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      newsDraft: EMPTY_NEWS_DRAFT,
    }));
  }, []);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const aiBadge =
    health === null
      ? { label: 'Meja Redaksi', dot: 'bg-lentera-blue', cls: 'text-slate-600 border-slate-200 bg-white' }
      : health.aiConfigured
        ? { label: 'Gemini Aktif', dot: 'bg-emerald-500', cls: 'text-emerald-800 border-emerald-200/80 bg-emerald-50/70' }
        : { label: 'API Belum Diisi', dot: 'bg-amber-500', cls: 'text-amber-800 border-amber-200/80 bg-amber-50/70' };

  return (
    <div className="min-h-screen flex flex-col justify-between text-editorial-dark">
      {/* Minimalist Sticky Editorial Header */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-4xl mx-auto px-5 sm:px-6 pt-5 pb-0">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full bg-lentera-blue shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h1 className="font-sans text-[1.05rem] sm:text-[1.35rem] font-bold tracking-tight text-editorial-dark leading-none whitespace-nowrap">
                  Lentera Biru <span className="text-editorial-red">Press</span>
                </h1>
                <p className="text-[11px] tracking-wide text-editorial-muted mt-1 hidden sm:block">
                  Asisten Penulisan Jurnalistik Presisi &amp; Faktual
                </p>
              </div>
            </div>

            <span
              className={`font-sans inline-flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-medium tracking-wide border px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full shrink-0 ${aiBadge.cls}`}
              title={health?.model ? `Model aktif: ${health.model}` : undefined}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${aiBadge.dot}`} aria-hidden="true" />
              <span className="sm:hidden">{health?.aiConfigured ? 'Aktif' : aiBadge.label}</span>
              <span className="hidden sm:inline">{aiBadge.label}</span>
            </span>
          </div>

          {/* Sleek Minimalist Underline Navigation */}
          <nav
            role="tablist"
            aria-label="Navigasi Halaman"
            className="flex overflow-x-auto gap-6 sm:gap-8 -mb-px no-scrollbar"
          >
            {TABS.map((tab, index) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className="nav-tab font-sans shrink-0 inline-flex items-baseline gap-2 pb-3.5 text-xs sm:text-[13px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  <span className="font-sans tabular-nums text-[10px] opacity-50">{tab.index}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-5 sm:px-6 py-9 sm:py-12 flex-grow w-full">
        <div role="tabpanel" aria-labelledby="tab-news" hidden={activeTab !== 'news'}>
          <NewsDraftTab
            draft={store.newsDraft}
            onUpdateDraft={updateNewsDraft}
            onResetDraft={resetNewsDraft}
            onSendToEditorial={(text) => {
              setStore((prev) => ({ ...prev, editorialInput: text }));
              setActiveTab('editorial');
              notify('Naskah dikirim ke Cek Editorial & PUEBI.', 'info');
            }}
            onSendToHeadline={(text) => {
              setStore((prev) => ({ ...prev, headlineContext: text.slice(0, 1500) }));
              setActiveTab('headline');
              notify('Ringkasan naskah dikirim ke Headline & Angle.', 'info');
            }}
            onNotify={notify}
          />
        </div>

        <div role="tabpanel" aria-labelledby="tab-editorial" hidden={activeTab !== 'editorial'}>
          <EditorialCheckTab
            inputText={store.editorialInput}
            onChangeInput={(text) => setStore((prev) => ({ ...prev, editorialInput: text }))}
            result={store.editorialResult}
            onSetResult={(res) => setStore((prev) => ({ ...prev, editorialResult: res }))}
            onNotify={notify}
          />
        </div>

        <div role="tabpanel" aria-labelledby="tab-headline" hidden={activeTab !== 'headline'}>
          <HeadlineAngleTab
            context={store.headlineContext}
            onChangeContext={(text) => setStore((prev) => ({ ...prev, headlineContext: text }))}
            style={store.headlineStyle}
            onChangeStyle={(style) => setStore((prev) => ({ ...prev, headlineStyle: style }))}
            result={store.headlineResult}
            onSetResult={(res) => setStore((prev) => ({ ...prev, headlineResult: res }))}
            onApplyHeadline={(title) => {
              updateNewsDraft({ resultHeadline: title });
              notify('Headline diterapkan ke halaman Draf Berita.', 'success');
            }}
            onNotify={notify}
          />
        </div>

        <div role="tabpanel" aria-labelledby="tab-interview" hidden={activeTab !== 'interview'}>
          <InterviewGuideTab
            topic={store.interviewTopic}
            source={store.interviewSource}
            goal={store.interviewGoal}
            tone={store.interviewTone}
            onUpdateFields={(patch) => setStore((prev) => ({ ...prev, ...patch }))}
            result={store.interviewResult}
            onSetResult={(res) => setStore((prev) => ({ ...prev, interviewResult: res }))}
            onNotify={notify}
          />
        </div>
      </main>

      {/* Understated Editorial Footer */}
      <footer className="border-t border-slate-200/70 py-7 px-5 text-center">
        <p className="text-[11px] tracking-wide text-slate-400">
          Lentera Biru Press AI &mdash; Platform Penulisan Jurnalistik Presisi &amp; Faktual
        </p>
      </footer>

      <ToastRegion toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
