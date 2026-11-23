import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  Facebook,
  Globe,
  Instagram,
  Play,
  RefreshCw,
  X,
  Youtube,
} from 'lucide-react';
import {
  MONTH_NAMES,
  detectInitialCalendarPosition,
  getHijriDate,
  getLanguageFontClass,
} from '../data/calendarData';
import { isAndroidWebView, isValidExternalHttpUrl } from '../data/defaultSettings';
import type {
  AppSettings,
  CalendarLanguage,
  SocialFeedItem,
  SocialPlatform,
} from '../types/elaan';

interface CalendarPlusHomeProps {
  settings: AppSettings;
  feedItems: SocialFeedItem[];
  isRefreshing: boolean;
  lastCheckedAt: string | null;
  unreadCount: number;
  onRefreshFeeds: () => void;
  onOpenCalendar: () => void;
  onOpenUpdates: () => void;
  onLanguageChange: (lang: CalendarLanguage) => void;
}

const PLATFORM_META: Record<
  SocialPlatform,
  { label: string; icon: React.ComponentType<{ className?: string }>; accentText: string }
> = {
  website: {
    label: 'Elaan Website',
    icon: Globe,
    accentText: 'text-[#0F5132] dark:text-emerald-400',
  },
  youtube: {
    label: 'YouTube',
    icon: Youtube,
    accentText: 'text-red-700 dark:text-red-400',
  },
  facebook: {
    label: 'Facebook',
    icon: Facebook,
    accentText: 'text-blue-700 dark:text-blue-400',
  },
  instagram: {
    label: 'Instagram',
    icon: Instagram,
    accentText: 'text-rose-700 dark:text-rose-400',
  },
};

export const CalendarPlusHome: React.FC<CalendarPlusHomeProps> = ({
  settings,
  feedItems,
  isRefreshing,
  lastCheckedAt,
  unreadCount,
  onRefreshFeeds,
  onOpenCalendar,
  onOpenUpdates,
  onLanguageChange,
}) => {
  const [filter, setFilter] = useState<'all' | SocialPlatform>('all');
  const [selectedItem, setSelectedItem] = useState<SocialFeedItem | null>(null);

  const today = useMemo(() => new Date(), []);
  const pos = useMemo(() => detectInitialCalendarPosition(today), [today]);
  const hijri = useMemo(() => getHijriDate(today), [today]);
  const isUrdu = settings.calendarLanguage === 'ur';
  const fontClass = getLanguageFontClass(settings.calendarLanguage);
  const monthNames = MONTH_NAMES[pos.monthIndex];

  const filteredItems = useMemo(() => {
    if (filter === 'all') return feedItems;
    return feedItems.filter((item) => item.platform === filter);
  }, [feedItems, filter]);

  const channels: Array<{
    platform: SocialPlatform;
    name: string;
    subtitle: string;
    url: string;
  }> = [
    {
      platform: 'website',
      name: 'Elaan Website',
      subtitle: 'elaannews.com · News & Articles',
      url: settings.channels.websiteUrl,
    },
    {
      platform: 'youtube',
      name: 'YouTube Channel',
      subtitle: '@elaannewslatur · Video bulletins',
      url: settings.channels.youtubeUrl,
    },
    {
      platform: 'facebook',
      name: 'Facebook Reels',
      subtitle: 'elaannews1 · Reels & community',
      url: settings.channels.facebookUrl,
    },
    {
      platform: 'instagram',
      name: 'Instagram',
      subtitle: '@elaannews · Daily reels & cards',
      url: settings.channels.instagramUrl,
    },
  ];

  return (
    <div className="min-h-dvh pb-24 lg:pb-10 bg-[#F8F9F7] dark:bg-[#0F1412]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-8">
        {/* Top Greeting & Language Switch */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Elaan News · Home Hub
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-stone-900 dark:text-stone-100 tracking-tight">
              Calendar Plus
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-0.5 rounded-lg bg-stone-200/70 dark:bg-stone-800">
              <button
                type="button"
                onClick={() => onLanguageChange('hi')}
                className={`min-h-[36px] px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  settings.calendarLanguage === 'hi'
                    ? 'bg-[#0F5132] text-white dark:bg-emerald-600'
                    : 'text-stone-700 dark:text-stone-300'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('ur')}
                className={`min-h-[36px] px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  settings.calendarLanguage === 'ur'
                    ? 'bg-[#0F5132] text-white dark:bg-emerald-600'
                    : 'text-stone-700 dark:text-stone-300'
                }`}
              >
                اردو
              </button>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onOpenUpdates}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                {unreadCount} New {unreadCount === 1 ? 'Update' : 'Updates'}
              </button>
            )}
          </div>
        </div>

        {/* Hero Card: Today's Date + Direct Current-Month Launch */}
        <section className="relative rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 shadow-sm min-h-[240px] sm:min-h-[280px] flex items-end">
          <img
            src="/src/assets/images/elaan_calendar_hero_1795254038285.jpg"
            alt="Elaan Calendar architectural courtyard"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />

          <div className="relative z-10 w-full p-5 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className={`space-y-2 text-white ${fontClass}`} dir={isUrdu ? 'rtl' : 'ltr'}>
              <p className="text-xs sm:text-sm font-sans text-emerald-200 font-medium">
                {today.toLocaleDateString('en-IN', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold text-balance">
                {isUrdu
                  ? `${hijri.day} ${hijri.monthNameUr} ${hijri.year} ہجری`
                  : `${hijri.day} ${hijri.monthNameHi} ${hijri.year} हिजरी`}
              </h2>
              <p className="text-sm text-stone-200 font-sans">
                {isUrdu ? monthNames.ur : monthNames.hi} {pos.year} ·{' '}
                {isUrdu ? '۲۴ صفحات کا ہندی و اردو کیلنڈر' : '24 पृष्ठों का हिंदी एवं उर्दू कैलेंडर'}
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenCalendar}
              className="min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-white text-stone-950 px-5 py-3 text-sm font-semibold hover:bg-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-md"
            >
              <Calendar className="w-4 h-4 text-[#0F5132]" />
              <span>Open Current Month</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Linked Official Elaan Channels */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              Official Channels
            </h2>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Connected to Elaan News
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {channels.map((ch) => {
              const meta = PLATFORM_META[ch.platform];
              const Icon = meta.icon;
              const validHref = isValidExternalHttpUrl(ch.url) ? ch.url : 'https://elaannews.com';

              return (
                <a
                  key={ch.platform}
                  href={validHref}
                  target={isAndroidWebView() ? '_self' : '_blank'}
                  rel="noopener noreferrer"
                  className="group rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 p-4 flex items-center justify-between gap-3 hover:border-[#0F5132]/50 dark:hover:border-emerald-600/60 transition-colors min-h-[72px]"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800/90 flex items-center justify-center shrink-0">
                      <Icon className={`w-5 h-5 ${meta.accentText}`} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {ch.name}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
                        {ch.subtitle}
                      </p>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-stone-400 group-hover:text-stone-700 dark:group-hover:text-stone-200 shrink-0" />
                </a>
              );
            })}
          </div>
        </section>

        {/* Real-Time Content Stream */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                Latest News, Videos &amp; Posts
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                {lastCheckedAt
                  ? `Last synced ${new Date(lastCheckedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : 'Syncing live feeds...'}
              </p>
            </div>

            <button
              type="button"
              onClick={onRefreshFeeds}
              disabled={isRefreshing}
              className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161D19] px-3.5 py-2 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Syncing...' : 'Refresh Feed'}</span>
            </button>
          </div>

          {/* Interactive Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['all', 'website', 'youtube', 'facebook', 'instagram'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab
                    ? 'bg-[#0F5132] text-white dark:bg-emerald-600'
                    : 'bg-stone-200/70 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
              >
                {tab === 'all' ? 'All Platforms' : PLATFORM_META[tab].label}
              </button>
            ))}
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 p-8 text-center">
              <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                No recent items matched this filter yet.
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Configure your YouTube Channel ID or refresh to pull the latest posts.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredItems.map((item) => {
                const meta = PLATFORM_META[item.platform];
                const fallbackImage =
                  item.platform === 'youtube'
                    ? '/src/assets/images/elaan_bulletin_studio_1795254039477.jpg'
                    : '/src/assets/images/elaan_editorial_article_1795254040168.jpg';

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className="text-start rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 overflow-hidden hover:border-[#0F5132]/50 dark:hover:border-emerald-600/60 transition-colors flex flex-col cursor-pointer"
                  >
                    <div className="relative w-full aspect-[16/9] bg-stone-100 dark:bg-stone-900 overflow-hidden">
                      <img
                        src={item.thumbnailUrl || fallbackImage}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = fallbackImage;
                        }}
                        className="w-full h-full object-cover"
                      />
                      {item.platform === 'youtube' && (
                        <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                          <div className="w-11 h-11 rounded-full bg-white/95 text-stone-900 flex items-center justify-center shadow-md">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                          <span className={`font-semibold ${meta.accentText}`}>
                            {meta.label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {new Date(item.publishedAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                          {item.liveSource && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Live Feed</span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-stone-900 dark:text-stone-100 line-clamp-2 leading-snug">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                          {item.excerpt}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-xs font-semibold text-[#0F5132] dark:text-emerald-400">
                        <span>Read &amp; Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* In-App Preview Modal for Selected Article / Video */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#18201C] border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden">
            <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  <span className={`font-semibold ${PLATFORM_META[selectedItem.platform].accentText}`}>
                    {PLATFORM_META[selectedItem.platform].label}
                  </span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>
                    {new Date(selectedItem.publishedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  aria-label="Close preview"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100 leading-snug">
                {selectedItem.title}
              </h3>

              <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                {selectedItem.excerpt}
              </p>

              <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                <a
                  href={isValidExternalHttpUrl(selectedItem.url) ? selectedItem.url : 'https://elaannews.com'}
                  target={isAndroidWebView() ? '_self' : '_blank'}
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F5132] dark:bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0c4228] dark:hover:bg-emerald-500 transition-colors"
                >
                  <span>Open on {PLATFORM_META[selectedItem.platform].label}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
