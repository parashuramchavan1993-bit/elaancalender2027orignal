import React, { useState } from 'react';
import {
  Bell,
  FileUp,
  Lock,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import { clearPdfSlot, importPdfToSlot } from '../lib/pdfVault';
import { PWAInstallButton } from './PWAInstallButton';
import type {
  AppSettings,
  PdfSlotKey,
  PdfSlotMeta,
  SocialPlatform,
  ThemePreference,
} from '../types/elaan';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onResetSettings: () => void;
  pdfSlotMeta: Record<PdfSlotKey, PdfSlotMeta | null>;
  onReloadPdfMeta: () => Promise<void>;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotificationPermission: () => void;
  onSendTestNotification: () => void;
}

const PDF_SLOTS: Array<{ key: PdfSlotKey; label: string; subtitle: string }> = [
  { key: '2026-hi', label: '2026 Hindi (हिंदी)', subtitle: '24 pages · Front & Back' },
  { key: '2026-ur', label: '2026 Urdu (اردو)', subtitle: '24 pages · Front & Back' },
  { key: '2027-hi', label: '2027 Hindi (हिंदी)', subtitle: '24 pages · Front & Back' },
  { key: '2027-ur', label: '2027 Urdu (اردو)', subtitle: '24 pages · Front & Back' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetSettings,
  pdfSlotMeta,
  onReloadPdfMeta,
  notificationPermission,
  onRequestNotificationPermission,
  onSendTestNotification,
}) => {
  const [importingSlot, setImportingSlot] = useState<PdfSlotKey | null>(null);
  const [importProgress, setImportProgress] = useState<{ current: number; total: number } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleFileImport = async (slot: PdfSlotKey, file: File | undefined) => {
    if (!file) return;
    setImportingSlot(slot);
    setImportProgress({ current: 0, total: 24 });
    setStatusMessage(null);

    try {
      const meta = await importPdfToSlot(slot, file, (current, total) => {
        setImportProgress({ current, total });
      });
      await onReloadPdfMeta();
      setStatusMessage(
        `Loaded ${meta.pageCount} view-only pages for ${slot.toUpperCase()} (${meta.fileName}).`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to process PDF file.');
    } finally {
      setImportingSlot(null);
      setImportProgress(null);
    }
  };

  const handleClearSlot = async (slot: PdfSlotKey) => {
    await clearPdfSlot(slot);
    await onReloadPdfMeta();
    setStatusMessage(
      slot === '2027-ur' || slot === '2027-hi'
        ? `Restored built-in original ${slot === '2027-hi' ? '2027 Hindi' : '2027 Urdu'} 24-page PDF.`
        : `Cleared uploaded PDF for ${slot.toUpperCase()}. Reverted to built-in digital edition.`
    );
  };

  const togglePlatformAlert = (platform: SocialPlatform) => {
    onUpdateSettings({
      ...settings,
      platformAlerts: {
        ...settings.platformAlerts,
        [platform]: !settings.platformAlerts[platform],
      },
    });
  };

  return (
    <div className="min-h-dvh pb-24 lg:pb-10 bg-[#F8F9F7] dark:bg-[#0F1412]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        <div>
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Preferences, 24-Page Editions &amp; Alert Channels
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold font-display text-stone-900 dark:text-stone-100">
            Settings
          </h1>
        </div>

        {statusMessage && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs sm:text-sm font-medium text-emerald-900 dark:text-emerald-200">
            {statusMessage}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Appearance, Language & Startup */}
          <section className="rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 p-5 space-y-5">
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              Calendar Display &amp; Startup
            </h2>

            {/* Language Selection */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Calendar Edition Language
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, calendarLanguage: 'hi' })}
                  className={`min-h-[44px] rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    settings.calendarLanguage === 'hi'
                      ? 'border-[#0F5132] bg-[#0F5132] text-white dark:border-emerald-600 dark:bg-emerald-600'
                      : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                  }`}
                >
                  हिंदी (Hindi)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, calendarLanguage: 'ur' })}
                  className={`min-h-[44px] rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    settings.calendarLanguage === 'ur'
                      ? 'border-[#0F5132] bg-[#0F5132] text-white dark:border-emerald-600 dark:bg-emerald-600'
                      : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                  }`}
                >
                  اردو (Urdu)
                </button>
              </div>
            </div>

            {/* Theme Selection */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Theme Appearance
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['light', 'dark', 'system'] as ThemePreference[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, theme: mode })}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      settings.theme === mode
                        ? 'border-[#0F5132] bg-emerald-50 text-[#0F5132] dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {mode === 'light' && <Sun className="w-3.5 h-3.5" />}
                    {mode === 'dark' && <Moon className="w-3.5 h-3.5" />}
                    <span>{mode}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Startup Screen */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Startup Screen
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, startupView: 'calendar' })}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    settings.startupView === 'calendar'
                      ? 'border-[#0F5132] bg-emerald-50 text-[#0F5132] dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                  }`}
                >
                  Exact Current Month
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, startupView: 'home' })}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    settings.startupView === 'home'
                      ? 'border-[#0F5132] bg-emerald-50 text-[#0F5132] dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                  }`}
                >
                  Calendar Plus Home
                </button>
              </div>
            </div>

            {/* Prayer / Almanac City */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Regional Almanac City Label
              </label>
              <input
                type="text"
                value={settings.prayerCity}
                onChange={(e) => onUpdateSettings({ ...settings, prayerCity: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
              />
            </div>
          </section>

          {/* 24-Page View-Only PDF Vault */}
          <section className="rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  24-Page Calendar PDF Vault
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  Original 2027 Hindi &amp; Urdu 24-page PDFs (with all sponsor ads &amp; articles) are pre-loaded. Load your 2026 Hindi or 2026 Urdu 24-page PDFs below—view-only with no download option.
                </p>
              </div>
              <Lock className="w-5 h-5 text-[#0F5132] dark:text-emerald-400 shrink-0" />
            </div>

            <div className="space-y-3">
              {PDF_SLOTS.map((slot) => {
                const meta = pdfSlotMeta[slot.key];
                const isImporting = importingSlot === slot.key;

                return (
                  <div
                    key={slot.key}
                    className="rounded-xl border border-stone-200 dark:border-stone-800 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {slot.label}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5 tabular-nums">
                        {isImporting && importProgress
                          ? `Rendering page ${importProgress.current} of ${importProgress.total}...`
                          : meta?.isBundled
                          ? `Built-in original 24-page PDF active · ${meta.fileName}`
                          : meta
                          ? `${meta.pageCount} / 24 pages loaded · ${meta.fileName}`
                          : `${slot.subtitle} · Digital edition`}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <label className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 px-3 text-xs font-semibold text-stone-800 dark:text-stone-200 cursor-pointer whitespace-nowrap">
                        <FileUp className="w-3.5 h-3.5" />
                        <span>{meta ? 'Replace' : 'Load PDF'}</span>
                        <input
                          type="file"
                          accept="application/pdf"
                          disabled={!!importingSlot}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            handleFileImport(slot.key, file);
                          }}
                          className="sr-only"
                        />
                      </label>

                      {meta && !meta.isBundled && (
                        <button
                          type="button"
                          onClick={() => handleClearSlot(slot.key)}
                          aria-label={`Remove ${slot.label} PDF`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Social Links & Notification Engine */}
          <section className="rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Linked Channels &amp; Real-Time Alerts
              </h2>
              <Bell className="w-4 h-4 text-[#B45309] dark:text-amber-400" />
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                  Elaan Website URL
                </label>
                <input
                  type="url"
                  value={settings.channels.websiteUrl}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      channels: { ...settings.channels, websiteUrl: e.target.value },
                    })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    YouTube Channel URL
                  </label>
                  <input
                    type="url"
                    value={settings.channels.youtubeUrl}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        channels: { ...settings.channels, youtubeUrl: e.target.value },
                      })
                    }
                    className="w-full min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    YouTube Channel ID (for live RSS alerts)
                  </label>
                  <input
                    type="text"
                    value={settings.channels.youtubeChannelId}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        channels: { ...settings.channels, youtubeChannelId: e.target.value },
                      })
                    }
                    placeholder="UC..."
                    className="w-full min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    Facebook Page URL
                  </label>
                  <input
                    type="url"
                    value={settings.channels.facebookUrl}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        channels: { ...settings.channels, facebookUrl: e.target.value },
                      })
                    }
                    className="w-full min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    Instagram URL
                  </label>
                  <input
                    type="url"
                    value={settings.channels.instagramUrl}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        channels: { ...settings.channels, instagramUrl: e.target.value },
                      })
                    }
                    className="w-full min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>
            </div>

            {/* Per-platform notification toggles */}
            <div className="pt-2 border-t border-stone-100 dark:border-stone-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Notify When New Content Arrives
                </span>
                <select
                  value={settings.checkIntervalMinutes}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      checkIntervalMinutes: Number(e.target.value),
                    })
                  }
                  aria-label="Sync interval"
                  className="rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-2.5 py-1 text-xs text-stone-800 dark:text-stone-200"
                >
                  <option value={1}>Every 1 min</option>
                  <option value={5}>Every 5 min</option>
                  <option value={15}>Every 15 min</option>
                  <option value={30}>Every 30 min</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['website', 'youtube', 'facebook', 'instagram'] as SocialPlatform[]).map(
                  (platform) => (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => togglePlatformAlert(platform)}
                      className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold capitalize flex items-center justify-between cursor-pointer ${
                        settings.platformAlerts[platform]
                          ? 'border-[#0F5132] bg-emerald-50 text-[#0F5132] dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-stone-200 dark:border-stone-700 text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      <span>{platform}</span>
                      <span>{settings.platformAlerts[platform] ? 'On' : 'Off'}</span>
                    </button>
                  )
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-2">
                {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={onRequestNotificationPermission}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0F5132] dark:bg-emerald-600 text-xs font-semibold text-white hover:bg-[#0c4228] cursor-pointer"
                  >
                    Grant Browser Notification Permission
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSendTestNotification}
                  className="min-h-[40px] px-3.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  Send Test Notification
                </button>
              </div>
            </div>
          </section>

          {/* App Protection & Preferences */}
          <section className="rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  App &amp; View-Only Protection
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  All 24-page Hindi and Urdu calendar sheets stay view-only on your device for offline reading without file downloads.
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#0F5132] dark:text-emerald-400 shrink-0" />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <PWAInstallButton variant="full" />
            </div>

            <div className="pt-4 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-3">
              <span className="text-xs text-stone-500 dark:text-stone-400">
                View-only calendar protection active
              </span>
              <button
                type="button"
                onClick={onResetSettings}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-stone-600 dark:text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
