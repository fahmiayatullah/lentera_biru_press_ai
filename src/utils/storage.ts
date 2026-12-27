import type { JournalismStoreState, NewsDraftState } from '../types';

export const STORAGE_KEY = 'lentera-biru-press-drafts-v1';

export const EMPTY_NEWS_DRAFT: NewsDraftState = {
  tempTitle: '',
  topic: '',
  location: '',
  eventDate: '',
  eventTime: '',
  sourcePerson: '',
  quote: '',
  mainFacts: '',
  chronology: '',
  dataStats: '',
  additionalSources: '',
  newsType: 'Hard News',
  targetAudience: 'Umum',
  writingStyle: 'Straight News',
  wordLengthPreset: '500 kata',
  customWords: '',
  resultHeadline: '',
  resultBody: '',
};

export const INITIAL_STATE: JournalismStoreState = {
  newsDraft: EMPTY_NEWS_DRAFT,
  editorialInput: '',
  editorialResult: null,
  headlineContext: '',
  headlineStyle: 'Straight News / Informatif',
  headlineResult: null,
  interviewTopic: '',
  interviewSource: '',
  interviewGoal: '',
  interviewTone: 'Konfirmasi & Faktual',
  interviewResult: null,
};

export function loadDraftState(): JournalismStoreState {
  if (typeof window === 'undefined') return INITIAL_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<JournalismStoreState>;
    if (!parsed || typeof parsed !== 'object') return INITIAL_STATE;
    return {
      ...INITIAL_STATE,
      ...parsed,
      newsDraft: {
        ...EMPTY_NEWS_DRAFT,
        ...(parsed.newsDraft ?? {}),
      },
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function saveDraftState(state: JournalismStoreState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
