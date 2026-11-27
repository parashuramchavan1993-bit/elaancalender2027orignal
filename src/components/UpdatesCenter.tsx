import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  ExternalLink,
  Facebook,
  Globe,
  Instagram,
  Plus,
  RefreshCw,
  Youtube,
} from 'lucide-react';
import { isAndroidWebView, isValidExternalHttpUrl } from '../data/defaultSettings';
import type { SocialFeedItem, SocialPlatform } from '../types/elaan';

interface UpdatesCenterProps {
  feedItems: SocialFeedItem[];
  unreadIds: Set<string>;
  isRefreshing: boolean;
  lastCheckedAt: string | null;
  notificationPermission: NotificationPermission | 'unsupported';
  isAdminAuthenticated: boolean;
  onRequestNotificationPermission: () => void;
  onRefreshFeeds: () => void;
  onMarkAllRead: () => void;
  onMarkItemRead: (id: string) => void;
  onPublishCustomNotice: (platform: SocialPlatform, title: string, excerpt: string, url: string) => Promise<void>;
}

const ICONS: Record<SocialPlatform, React.ComponentType<{ className?: string }>> = {
  website: Globe,
  youtube: Youtube,
  facebook: Facebook,
  instagram: Instagram,
};

const PLATFORM_NAMES: Record<SocialPlatform, string> = {
  website: 'Elaan Website',
  youtube: 'YouTube',
  facebook: 'Facebook',
  instagram: 'Instagram',
};

export const UpdatesCenter: React.FC<UpdatesCenterProps> = ({
  feedItems,
  unreadIds,
  isRefreshing,
  lastCheckedAt,
  notificationPermission,
  isAdminAuthenticated,
  onRequestNotificationPermission,
  onRefreshFeeds,
  onMarkAllRead,
  onMarkItemRead,
  onPublishCustomNotice,
}) => {
  const [showComposer, setShowComposer] = useState(false);
  const [noticePlatform, setNoticePlatform] = useState<SocialPlatform>('instagram');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeExcerpt, setNoticeExcerpt] = useState('');
  const [noticeUrl, setNoticeUrl] = useState('https://www.instagram.com/elaannews/');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmitNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !isAdminAuthenticated || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onPublishCustomNotice(
        noticePlatform,
        noticeTitle.trim(),
        noticeExcerpt.trim() || 'New post added to Elaan official channel.',
        noticeUrl.trim() || 'https://elaannews.com'
      );
      setNoticeTitle('');
      setNoticeExcerpt('');
      setShowComposer(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh pb-24 lg:pb-10 bg-[#F8F9F7] dark:bg-[#0F1412]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Real-Time Social &amp; News Alerts
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-stone-900 dark:text-stone-100">
              Updates
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {unreadIds.size > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161D19] px-3.5 py-2 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <CheckCheck className="w-4 h-4 text-[#0F5132] dark:text-emerald-400" />
                <span>Mark All Read</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRefreshFeeds}
              disabled={isRefreshing}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F5132] dark:bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c4228] dark:hover:bg-emerald-500 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Checking...' : 'Check Now'}</span>
            </button>
          </div>
        </div>

        {/* Browser Push Alert Permission Prompt */}
        {notificationPermission === 'default' && (
          <div className="rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-[#B45309] dark:text-amber-400 flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Enable Instant New Post &amp; Video Alerts
                </h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-1">
                  Get notified right away when Elaan News publishes a new article on the website or uploads a YouTube video.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRequestNotificationPermission}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F5132] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#0c4228] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Allow Alerts
            </button>
          </div>
        )}

        {/* Sync Meta & Admin-Only Quick-Broadcast */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500 dark:text-stone-400">
          <span>
            {lastCheckedAt
              ? `Last checked at ${new Date(lastCheckedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : 'Ready to check live channels'}
          </span>
          {isAdminAuthenticated && (
            <button
              type="button"
              onClick={() => setShowComposer((s) => !s)}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0F5132] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Post Channel Alert</span>
            </button>
          )}
        </div>

        {isAdminAuthenticated && showComposer && (
          <form
            onSubmit={handleSubmitNotice}
            className="rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 p-4 sm:p-5 space-y-3.5"
          >
            <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              Publish Instant Social / Channel Update
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                  Platform
                </label>
                <select
                  value={noticePlatform}
                  onChange={(e) => setNoticePlatform(e.target.value as SocialPlatform)}
                  className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
                >
                  <option value="instagram">Instagram</option>
                  <option value="facebook">Facebook</option>
                  <option value="youtube">YouTube</option>
                  <option value="website">Elaan Website</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                  Post Link
                </label>
                <input
                  type="url"
                  value={noticeUrl}
                  onChange={(e) => setNoticeUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                Headline
              </label>
              <input
                type="text"
                required
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="e.g. New Elaan 2027 Ramadan Calendar Video Live"
                className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                Summary
              </label>
              <textarea
                rows={2}
                value={noticeExcerpt}
                onChange={(e) => setNoticeExcerpt(e.target.value)}
                placeholder="Short description shown inside notification..."
                className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 py-2 text-sm text-stone-900 dark:text-stone-100"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="min-h-[40px] px-4 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#0F5132] dark:bg-emerald-600 text-xs font-semibold text-white hover:bg-[#0c4228] cursor-pointer"
              >
                Broadcast Alert
              </button>
            </div>
          </form>
        )}

        {/* Feed Timeline */}
        <div className="rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 divide-y divide-stone-100 dark:divide-stone-800 overflow-hidden">
          {feedItems.length === 0 ? (
            <div className="p-10 text-center">
              <Bell className="w-8 h-8 text-stone-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                No notifications yet
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Tap &ldquo;Check Now&rdquo; to sync latest posts from Elaan News channels.
              </p>
            </div>
          ) : (
            feedItems.map((item) => {
              const Icon = ICONS[item.platform];
              const isUnread = unreadIds.has(item.id);
              const safeUrl = isValidExternalHttpUrl(item.url) ? item.url : 'https://elaannews.com';

              return (
                <div
                  key={item.id}
                  className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition-colors ${
                    isUnread ? 'bg-emerald-50/40 dark:bg-emerald-950/20' : ''
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-5 h-5 text-[#0F5132] dark:text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-stone-800 dark:text-stone-200">
                          {PLATFORM_NAMES[item.platform]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {new Date(item.publishedAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                        {isUnread && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[#B45309] dark:text-amber-400">
                              New
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 leading-snug">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs sm:text-sm text-stone-600 dark:text-stone-400 line-clamp-2">
                        {item.excerpt}
                      </p>
                    </div>
                  </div>

                  <a
                    href={safeUrl}
                    target={isAndroidWebView() ? '_self' : '_blank'}
                    rel="noopener noreferrer"
                    onClick={() => onMarkItemRead(item.id)}
                    aria-label={`Open ${item.title}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
