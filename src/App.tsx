import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Calendar, Home, Settings as SettingsIcon } from 'lucide-react';
import { CalendarPlusHome } from './components/CalendarPlusHome';
import { FullPageCalendar } from './components/FullPageCalendar';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SettingsView } from './components/SettingsView';
import { UpdatesCenter } from './components/UpdatesCenter';
import {
  CHANNEL_FALLBACK_ITEMS,
  DEFAULT_SETTINGS,
  SEEN_FEEDS_STORAGE_KEY,
  loadSettings,
  saveSettings,
} from './data/defaultSettings';
import { getAllPdfSlotMeta } from './lib/pdfVault';
import { loadUserNotes, saveUserNotes } from './lib/userNotes';
import type {
  AdminStatus,
  AppSettings,
  AppTab,
  CalendarLanguage,
  CalendarUserNote,
  ChannelConfig,
  PdfSlotKey,
  PdfSlotMeta,
  SocialFeedItem,
  SocialPlatform,
} from './types/elaan';

function loadSeenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_FEEDS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveSeenIds(ids: Set<string>): void {
  try {
    localStorage.setItem(SEEN_FEEDS_STORAGE_KEY, JSON.stringify(Array.from(ids).slice(-200)));
  } catch {
    // Ignore quota errors
  }
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    loadSettings().startupView === 'home' ? 'home' : 'calendar'
  );
  const [pdfSlotMeta, setPdfSlotMeta] = useState<Record<PdfSlotKey, PdfSlotMeta | null>>({
    '2026-hi': null,
    '2026-ur': null,
    '2027-hi': {
      slot: '2027-hi',
      fileName: 'Elaan-Hindi-2027-Original.pdf',
      pageCount: 24,
      uploadedAt: '2026-11-23T00:00:00Z',
      isBundled: true,
    },
    '2027-ur': {
      slot: '2027-ur',
      fileName: 'Elaan-Urdu-2027-Original.pdf',
      pageCount: 24,
      uploadedAt: '2026-11-23T00:00:00Z',
      isBundled: true,
    },
  });

  // Personal device notes (public user-level feature)
  const [userNotes, setUserNotes] = useState<CalendarUserNote[]>(() => loadUserNotes());

  // Server-verified Admin session token stored strictly in React memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>({
    requiresSetup: false,
    envConfigured: false,
    authenticated: false,
    expiresAt: null,
  });

  const [liveFeedItems, setLiveFeedItems] = useState<SocialFeedItem[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [seenIds, setSeenIds] = useState<Set<string>>(() => loadSeenIds());
  const [toastAlert, setToastAlert] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'));

  const firstSyncDone = useRef(false);
  const seenIdsRef = useRef(seenIds);
  const lastRefreshMsRef = useRef(0);

  useEffect(() => {
    seenIdsRef.current = seenIds;
  }, [seenIds]);

  // Sync Dark/Light theme on <html>
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldBeDark =
        settings.theme === 'dark' || (settings.theme === 'system' && media.matches);
      root.classList.toggle('dark', shouldBeDark);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  const updateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const handleLanguageChange = useCallback(
    (lang: CalendarLanguage) => {
      updateSettings({ ...settings, calendarLanguage: lang });
    },
    [settings, updateSettings]
  );

  // Sync Admin Status from server
  const refreshAdminStatus = useCallback(async (tokenOverride?: string | null) => {
    const activeTok = tokenOverride !== undefined ? tokenOverride : adminToken;
    try {
      const res = await fetch('/api/admin/status', {
        cache: 'no-store',
        headers: activeTok ? { Authorization: `Bearer ${activeTok}` } : undefined,
      });
      if (res.ok) {
        const data = (await res.json()) as AdminStatus;
        setAdminStatus(data);
        if (!data.authenticated && activeTok) {
          setAdminToken(null);
        }
      }
    } catch {
      // Offline or unreachable
    }
  }, [adminToken]);

  useEffect(() => {
    refreshAdminStatus();
  }, [refreshAdminStatus]);

  // Load PDF Vault metadata
  const reloadPdfMeta = useCallback(async () => {
    const meta = await getAllPdfSlotMeta();
    setPdfSlotMeta(meta);
  }, []);

  useEffect(() => {
    reloadPdfMeta();
  }, [reloadPdfMeta]);

  const combinedFeedItems = useMemo(() => {
    const merged = [...liveFeedItems];
    const hasPlatform = new Set(merged.map((i) => i.platform));
    for (const fallback of CHANNEL_FALLBACK_ITEMS) {
      if (!hasPlatform.has(fallback.platform)) {
        const dynamicUrl =
          fallback.platform === 'website'
            ? settings.channels.websiteUrl
            : fallback.platform === 'youtube'
            ? settings.channels.youtubeUrl
            : fallback.platform === 'facebook'
            ? settings.channels.facebookUrl
            : settings.channels.instagramUrl;
        merged.push({ ...fallback, url: dynamicUrl || fallback.url });
      }
    }
    return merged.sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }, [liveFeedItems, settings.channels]);

  const unreadIds = useMemo(() => {
    const unread = new Set<string>();
    for (const item of combinedFeedItems) {
      if (!seenIds.has(item.id) && settings.platformAlerts[item.platform]) {
        unread.add(item.id);
      }
    }
    return unread;
  }, [combinedFeedItems, seenIds, settings.platformAlerts]);

  const dispatchBrowserNotification = useCallback(
    (title: string, body: string) => {
      setToastAlert(`${title} — ${body}`);
      if (
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted' &&
        settings.notificationsEnabled
      ) {
        try {
          new Notification(title, {
            body,
            icon: '/pwa-192x192.png',
          });
        } catch {
          // Ignore browser restriction in embedded iframes
        }
      }
    },
    [settings.notificationsEnabled]
  );

  useEffect(() => {
    if (!toastAlert) return;
    const timer = setTimeout(() => setToastAlert(null), 4500);
    return () => clearTimeout(timer);
  }, [toastAlert]);

  const refreshFeeds = useCallback(async () => {
    setIsRefreshing(true);
    lastRefreshMsRef.current = Date.now();
    try {
      const params = new URLSearchParams();
      if (settings.channels.youtubeChannelId.trim()) {
        params.set('youtubeChannelId', settings.channels.youtubeChannelId.trim());
      }
      const res = await fetch(`/api/feeds?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Feed sync failed');
      const data = (await res.json()) as {
        checkedAt: string;
        channels?: ChannelConfig;
        items: SocialFeedItem[];
      };

      if (data.channels) {
        setSettings((prev) => {
          const updated = { ...prev, channels: data.channels! };
          saveSettings(updated);
          return updated;
        });
      }

      const incoming = Array.isArray(data.items) ? data.items : [];
      setLiveFeedItems(incoming);
      setLastCheckedAt(data.checkedAt || new Date().toISOString());

      if (firstSyncDone.current) {
        const currentSeen = seenIdsRef.current;
        const brandNew = incoming.filter(
          (item) => !currentSeen.has(item.id) && settings.platformAlerts[item.platform]
        );
        if (brandNew.length > 0) {
          const latest = brandNew[0];
          dispatchBrowserNotification(
            `New ${latest.platform.toUpperCase()} Update`,
            latest.title
          );
        }
      } else {
        firstSyncDone.current = true;
      }
    } catch {
      setLastCheckedAt(new Date().toISOString());
    } finally {
      setIsRefreshing(false);
    }
  }, [
    settings.channels.youtubeChannelId,
    settings.platformAlerts,
    dispatchBrowserNotification,
  ]);

  useEffect(() => {
    refreshFeeds();
    const intervalMs = Math.max(1, settings.checkIntervalMinutes) * 60 * 1000;
    const timer = setInterval(refreshFeeds, intervalMs);

    const handleResume = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastRefreshMsRef.current > 60_000) {
        refreshFeeds();
      }
    };
    const handleOnline = () => {
      refreshFeeds();
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);
    window.addEventListener('online', handleOnline);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('online', handleOnline);
    };
  }, [refreshFeeds, settings.checkIntervalMinutes]);

  const handleRequestNotificationPermission = async () => {
    if (typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      dispatchBrowserNotification(
        'Elaan Calendar Alerts Enabled',
        'You will be notified when new videos or posts arrive.'
      );
    }
  };

  const handleMarkAllRead = () => {
    const next = new Set(seenIds);
    for (const item of combinedFeedItems) {
      next.add(item.id);
    }
    setSeenIds(next);
    saveSeenIds(next);
  };

  const handleMarkItemRead = (id: string) => {
    if (seenIds.has(id)) return;
    const next = new Set(seenIds);
    next.add(id);
    setSeenIds(next);
    saveSeenIds(next);
  };

  // Admin authentication handlers
  const handleAdminSetup = async (password: string) => {
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { token?: string; expiresAt?: number; error?: string };
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error || 'Setup failed.' };
      }
      setAdminToken(data.token);
      setAdminStatus({
        requiresSetup: false,
        envConfigured: false,
        authenticated: true,
        expiresAt: data.expiresAt ?? null,
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while setting up admin password.' };
    }
  };

  const handleAdminLogin = async (password: string) => {
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { token?: string; expiresAt?: number; error?: string };
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error || 'Invalid password.' };
      }
      setAdminToken(data.token);
      setAdminStatus((prev) => ({
        ...prev,
        requiresSetup: false,
        authenticated: true,
        expiresAt: data.expiresAt ?? null,
      }));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error during login.' };
    }
  };

  const handleAdminLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch {
      // Ignore
    }
    setAdminToken(null);
    setAdminStatus((prev) => ({ ...prev, authenticated: false, expiresAt: null }));
  };

  const handleSaveAdminChannels = async (channels: ChannelConfig) => {
    if (!adminToken) return { ok: false, error: 'Admin sign-in required.' };
    try {
      const res = await fetch('/api/admin/channels', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(channels),
      });
      const data = (await res.json()) as { channels?: ChannelConfig; error?: string };
      if (!res.ok || !data.channels) {
        if (res.status === 401) await handleAdminLogout();
        return { ok: false, error: data.error || 'Failed to update channels.' };
      }
      updateSettings({ ...settings, channels: data.channels });
      await refreshFeeds();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while saving channels.' };
    }
  };

  const handlePublishCustomNotice = async (
    platform: SocialPlatform,
    title: string,
    excerpt: string,
    url: string
  ) => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/notices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ platform, title, excerpt, url }),
      });
      if (res.status === 401) {
        await handleAdminLogout();
        return;
      }
      if (res.ok) {
        await refreshFeeds();
        dispatchBrowserNotification(`Elaan ${platform.toUpperCase()}`, title);
      }
    } catch {
      // Ignore offline error
    }
  };

  // User-level note handlers
  const handleAddUserNote = (note: CalendarUserNote) => {
    const next = [note, ...userNotes];
    setUserNotes(next);
    saveUserNotes(next);
  };

  const handleDeleteUserNote = (id: string) => {
    const next = userNotes.filter((n) => n.id !== id);
    setUserNotes(next);
    saveUserNotes(next);
  };

  const handleClearUserNotes = () => {
    setUserNotes([]);
    saveUserNotes([]);
  };

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'home', label: 'Calendar Plus', icon: Home },
    { id: 'updates', label: 'Updates', icon: Bell, badge: unreadIds.size },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-[#F8F9F7] dark:bg-[#0F1412] text-stone-900 dark:text-stone-100">
      <OfflineIndicator />

      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:sticky lg:top-0 lg:h-dvh border-r border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141B17] px-4 py-6 justify-between shrink-0">
        <div className="space-y-8">
          <div className="px-2">
            <p className="text-xl font-bold font-display tracking-tight text-stone-900 dark:text-stone-100">
              Elaan Calendar
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              2026–2027 · हिंदी · اردو
            </p>
          </div>

          <nav className="space-y-1.5" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0F5132] text-white dark:bg-emerald-600'
                      : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/70'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`text-xs tabular-nums font-bold ${
                        isActive ? 'text-amber-200' : 'text-[#B45309] dark:text-amber-400'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 px-1">
          <PWAInstallButton variant="compact" />
          <p className="text-xs text-stone-400 dark:text-stone-500 px-1">
            Elaan News Official Edition
          </p>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0">
        {activeTab === 'calendar' && (
          <FullPageCalendar
            language={settings.calendarLanguage}
            onLanguageChange={handleLanguageChange}
            pdfSlotMeta={pdfSlotMeta}
            prayerCity={settings.prayerCity}
            userNotes={userNotes}
            onAddUserNote={handleAddUserNote}
            onDeleteUserNote={handleDeleteUserNote}
          />
        )}

        {activeTab === 'home' && (
          <CalendarPlusHome
            settings={settings}
            feedItems={combinedFeedItems}
            isRefreshing={isRefreshing}
            lastCheckedAt={lastCheckedAt}
            unreadCount={unreadIds.size}
            onRefreshFeeds={refreshFeeds}
            onOpenCalendar={() => setActiveTab('calendar')}
            onOpenUpdates={() => setActiveTab('updates')}
            onLanguageChange={handleLanguageChange}
          />
        )}

        {activeTab === 'updates' && (
          <UpdatesCenter
            feedItems={combinedFeedItems}
            unreadIds={unreadIds}
            isRefreshing={isRefreshing}
            lastCheckedAt={lastCheckedAt}
            notificationPermission={notificationPermission}
            isAdminAuthenticated={adminStatus.authenticated}
            onRequestNotificationPermission={handleRequestNotificationPermission}
            onRefreshFeeds={refreshFeeds}
            onMarkAllRead={handleMarkAllRead}
            onMarkItemRead={handleMarkItemRead}
            onPublishCustomNotice={handlePublishCustomNotice}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={updateSettings}
            onResetSettings={() => updateSettings({ ...DEFAULT_SETTINGS, channels: settings.channels })}
            pdfSlotMeta={pdfSlotMeta}
            onReloadPdfMeta={reloadPdfMeta}
            notificationPermission={notificationPermission}
            onRequestNotificationPermission={handleRequestNotificationPermission}
            onSendTestNotification={() =>
              dispatchBrowserNotification(
                'Elaan Calendar Test Alert',
                'Notifications are ready for new website, YouTube, Facebook, and Instagram posts.'
              )
            }
            userNotesCount={userNotes.length}
            onClearUserNotes={handleClearUserNotes}
            adminStatus={adminStatus}
            onAdminLogin={handleAdminLogin}
            onAdminSetup={handleAdminSetup}
            onAdminLogout={handleAdminLogout}
            onSaveAdminChannels={handleSaveAdminChannels}
          />
        )}
      </div>

      {/* In-App Real-Time Alert Toast */}
      {toastAlert && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-50 rounded-xl bg-[#0F5132] dark:bg-emerald-700 text-white px-4 py-3 text-xs sm:text-sm font-medium shadow-xl border border-emerald-700/40"
        >
          {toastAlert}
        </div>
      )}

      {/* Mobile Fixed Bottom Tab Bar (Thumb Zone, Compact Height) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#141B17]/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-[60px] items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#0F5132] dark:text-emerald-400'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B45309] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
