export type JournalismTabId = 'news' | 'editorial' | 'headline' | 'interview';

export type NewsType =
  | 'Hard News'
  | 'Liputan'
  | 'Hot News'
  | 'Feature'
  | 'Interview'
  | 'Analisis';

export type TargetAudience = 'Umum' | 'Lokal' | 'Akademik' | 'Profesional';

export type WritingStyle =
  | 'Straight News'
  | 'Media Lokal Profesional'
  | 'Nasional'
  | 'Investigatif'
  | 'Human Interest'
  | 'Feature'
  | 'Formal';

export type WordLengthPreset = '300 kata' | '500 kata' | '700 kata' | '1.000 kata' | 'Custom';

export type HeadlineStyle =
  | 'Straight News / Informatif'
  | 'Digital / Klik-Layak Non-Clickbait'
  | 'Investigatif & Tajam'
  | 'Human Interest / Feature';

export type InterviewTone =
  | 'Konfirmasi & Faktual'
  | 'Kritis & Mendalam (Investigatif)'
  | 'Empatik (Human Interest)'
  | 'Cepat / Doorstop';

export interface NewsDraftState {
  tempTitle: string;
  topic: string;
  location: string;
  eventDate: string;
  eventTime: string;
  sourcePerson: string;
  quote: string;
  mainFacts: string;
  chronology: string;
  dataStats: string;
  additionalSources: string;
  newsType: NewsType;
  targetAudience: TargetAudience;
  writingStyle: WritingStyle;
  wordLengthPreset: WordLengthPreset;
  customWords: string;
  resultHeadline: string;
  resultBody: string;
}

export interface EditorialCheckResult {
  catatan: string[];
  naskah_perbaikan: string;
  model?: string;
}

export interface HeadlineAngleResult {
  headlines: string[];
  angles: Array<{ judul_angle: string; penjelasan: string }>;
  model?: string;
}

export interface InterviewGuideResult {
  bagian: Array<{ kategori: string; pertanyaan: string[] }>;
  model?: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  aiConfigured: boolean;
  model: string;
  timestamp: string;
}

export interface JournalismStoreState {
  newsDraft: NewsDraftState;
  editorialInput: string;
  editorialResult: EditorialCheckResult | null;
  headlineContext: string;
  headlineStyle: HeadlineStyle;
  headlineResult: HeadlineAngleResult | null;
  interviewTopic: string;
  interviewSource: string;
  interviewGoal: string;
  interviewTone: InterviewTone;
  interviewResult: InterviewGuideResult | null;
}
