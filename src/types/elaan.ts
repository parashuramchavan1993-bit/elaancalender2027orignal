export type CalendarYear = 2026 | 2027;

export type CalendarLanguage = 'hi' | 'ur';

export type PageSide = 'front' | 'back';

export type SocialPlatform = 'website' | 'youtube' | 'facebook' | 'instagram';

export type AppTab = 'calendar' | 'home' | 'updates' | 'settings';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface CalendarObservance {
  day: number;
  titleHi: string;
  titleUr: string;
  titleEn: string;
  category: 'islamic' | 'national' | 'community';
}

export interface BackPageArticle {
  kickerHi: string;
  kickerUr: string;
  headlineHi: string;
  headlineUr: string;
  summaryHi: string;
  summaryUr: string;
  bodyHi: string[];
  bodyUr: string[];
  readMinutes: number;
  authorHi: string;
  authorUr: string;
}

export interface MonthlyEditionData {
  year: CalendarYear;
  monthIndex: number; // 0..11
  frontPageNumber: number; // 1, 3, 5 ... 23
  backPageNumber: number; // 2, 4, 6 ... 24
  monthNameHi: string;
  monthNameUr: string;
  monthNameEn: string;
  hijriSpanHi: string;
  hijriSpanUr: string;
  seasonNoteHi: string;
  seasonNoteUr: string;
  observances: CalendarObservance[];
  featuredArticle: BackPageArticle;
  secondaryNotesHi: Array<{ title: string; detail: string }>;
  secondaryNotesUr: Array<{ title: string; detail: string }>;
  almanacTimings: {
    fajr: string;
    sunrise: string;
    zuhr: string;
    asr: string;
    maghrib: string;
    isha: string;
  };
}

export interface SocialFeedItem {
  id: string;
  platform: SocialPlatform;
  title: string;
  excerpt: string;
  publishedAt: string;
  url: string;
  thumbnailUrl?: string;
  author?: string;
  liveSource: boolean;
}

export interface ChannelConfig {
  websiteUrl: string;
  youtubeUrl: string;
  youtubeChannelId: string;
  facebookUrl: string;
  instagramUrl: string;
}

export interface AppSettings {
  theme: ThemePreference;
  calendarLanguage: CalendarLanguage;
  startupView: 'calendar' | 'home';
  notificationsEnabled: boolean;
  platformAlerts: Record<SocialPlatform, boolean>;
  checkIntervalMinutes: number;
  prayerCity: string;
  channels: ChannelConfig;
}

export type PdfSlotKey = '2026-hi' | '2026-ur' | '2027-hi' | '2027-ur';

export interface PdfSlotMeta {
  slot: PdfSlotKey;
  fileName: string;
  pageCount: number;
  uploadedAt: string;
  isBundled?: boolean;
}

export type NoteTag = 'personal' | 'ibadat' | 'family' | 'work';

export interface CalendarUserNote {
  id: string;
  dateKey: string; // YYYY-MM-DD
  title: string;
  tag: NoteTag;
  createdAt: string;
}

export interface AdminStatus {
  requiresSetup: boolean;
  envConfigured: boolean;
  authenticated: boolean;
  expiresAt: number | null;
}

