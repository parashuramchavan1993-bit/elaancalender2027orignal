import type { AppSettings, SocialFeedItem } from '../types/elaan';

export const SETTINGS_STORAGE_KEY = 'elaan_calendar_settings_v1';
export const SEEN_FEEDS_STORAGE_KEY = 'elaan_calendar_seen_feeds_v1';
export const CUSTOM_ALERTS_STORAGE_KEY = 'elaan_calendar_custom_alerts_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  calendarLanguage: 'hi',
  startupView: 'calendar',
  notificationsEnabled: true,
  platformAlerts: {
    website: true,
    youtube: true,
    facebook: true,
    instagram: true,
  },
  checkIntervalMinutes: 5,
  prayerCity: 'Latur, Maharashtra',
  channels: {
    websiteUrl: 'https://elaannews.com',
    youtubeUrl: 'https://www.youtube.com/@elaannewslatur',
    youtubeChannelId: 'UCVq9vFWbk1z10mL0oBnHI3g',
    facebookUrl: 'https://www.facebook.com/elaannews1/reels/',
    instagramUrl: 'https://www.instagram.com/elaannews/',
  },
};

export const CHANNEL_FALLBACK_ITEMS: SocialFeedItem[] = [
  {
    id: 'elaan-web-spotlight',
    platform: 'website',
    title: 'Elaan News Official Portal — Regional, National & Community Reports',
    excerpt: 'Read verified Hindi and Urdu news bulletins, civic stories, and calendar updates directly from elaannews.com.',
    publishedAt: new Date('2026-11-20T09:00:00Z').toISOString(),
    url: 'https://elaannews.com',
    author: 'Elaan News Desk',
    liveSource: false,
  },
  {
    id: 'elaan-yt-spotlight',
    platform: 'youtube',
    title: 'Elaan News Latur — Video Bulletins & Ground Reports on YouTube',
    excerpt: 'Watch daily video bulletins, interviews, and special ground reports on the official Elaan News Latur YouTube channel.',
    publishedAt: new Date('2026-11-19T14:30:00Z').toISOString(),
    url: 'https://www.youtube.com/@elaannewslatur',
    author: 'Elaan News Latur',
    liveSource: false,
  },
  {
    id: 'elaan-ig-spotlight',
    platform: 'instagram',
    title: '@elaannews — Daily Visual Headlines, Reels & Calendar Highlights',
    excerpt: 'Follow @elaannews on Instagram for short news reels, festival greetings, and front-page highlights.',
    publishedAt: new Date('2026-11-18T11:15:00Z').toISOString(),
    url: 'https://www.instagram.com/elaannews/',
    author: '@elaannews',
    liveSource: false,
  },
  {
    id: 'elaan-fb-spotlight',
    platform: 'facebook',
    title: 'Elaan News Facebook Reels & Community Broadcasts',
    excerpt: 'Watch reels, community discussions, and civic announcements on the official Elaan News Facebook page.',
    publishedAt: new Date('2026-11-17T16:45:00Z').toISOString(),
    url: 'https://www.facebook.com/elaannews1/reels/',
    author: 'Elaan News Facebook',
    liveSource: false,
  },
];

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const rawChannels = parsed.channels ?? ({} as Partial<AppSettings['channels']>);
    const migratedYoutubeUrl =
      !rawChannels.youtubeUrl || rawChannels.youtubeUrl === 'https://www.youtube.com/@elaannews'
        ? DEFAULT_SETTINGS.channels.youtubeUrl
        : rawChannels.youtubeUrl;
    const migratedYoutubeId = rawChannels.youtubeChannelId?.trim()
      ? rawChannels.youtubeChannelId.trim()
      : DEFAULT_SETTINGS.channels.youtubeChannelId;
    const migratedFacebookUrl =
      !rawChannels.facebookUrl || rawChannels.facebookUrl === 'https://www.facebook.com/elaannews'
        ? DEFAULT_SETTINGS.channels.facebookUrl
        : rawChannels.facebookUrl;

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      platformAlerts: {
        ...DEFAULT_SETTINGS.platformAlerts,
        ...(parsed.platformAlerts ?? {}),
      },
      channels: {
        ...DEFAULT_SETTINGS.channels,
        ...rawChannels,
        youtubeUrl: migratedYoutubeUrl,
        youtubeChannelId: migratedYoutubeId,
        facebookUrl: migratedFacebookUrl,
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function isValidExternalHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /;\s*wv\)/i.test(navigator.userAgent);
}
