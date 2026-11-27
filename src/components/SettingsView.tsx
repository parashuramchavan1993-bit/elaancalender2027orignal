import React, { useState } from 'react';
import {
  Bell,
  Bookmark,
  FileUp,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { clearPdfSlot, importPdfToSlot } from '../lib/pdfVault';
import { PWAInstallButton } from './PWAInstallButton';
import type {
  AdminStatus,
  AppSettings,
  ChannelConfig,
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
  userNotesCount: number;
  onClearUserNotes: () => void;
  adminStatus: AdminStatus;
  onAdminLogin: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onAdminSetup: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onAdminLogout: () => Promise<void>;
  onSaveAdminChannels: (channels: ChannelConfig) => Promise<{ ok: boolean; error?: string }>;
}

const PDF_SLOTS: Array<{ key: PdfSlotKey; label: string; subtitle: string }> = [
  { key: '2026-hi', label: '2026 Hindi (हिंदी)', subtitle: '12 or 24 pages · Front Calendar' },
  { key: '2026-ur', label: '2026 Urdu (اردو)', subtitle: '12 or 24 pages · Front Calendar' },
  { key: '2027-hi', label: '2027 Hindi (हिंदी)', subtitle: 'Built-in 2027 Front Sheets' },
  { key: '2027-ur', label: '2027 Urdu (اردو)', subtitle: 'Built-in 2027 Front Sheets' },
];

const POPULAR_CITIES = [
  'Latur, Maharashtra',
  'Mumbai, Maharashtra',
  'Pune, Maharashtra',
  'Aurangabad, Maharashtra',
  'Hyderabad, Telangana',
  'Delhi, NCR',
  'Lucknow, Uttar Pradesh',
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
  userNotesCount,
  onClearUserNotes,
  adminStatus,
  onAdminLogin,
  onAdminSetup,
  onAdminLogout,
  onSaveAdminChannels,
}) => {
  const [importingSlot, setImportingSlot] = useState<PdfSlotKey | null>(null);
  const [importProgress, setImportProgress] = useState<{ current: number; total: number } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const [draftChannels, setDraftChannels] = useState<ChannelConfig>(settings.channels);
  const [isSavingChannels, setIsSavingChannels] = useState(false);

  const handleOpenAuthModal = () => {
    setPasswordInput('');
    setConfirmPasswordInput('');
    setAuthError(null);
    setShowAuthModal(true);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (adminStatus.requiresSetup) {
      if (passwordInput.trim().length < 8) {
        setAuthError('Choose a password with at least 8 characters.');
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        setAuthError('Passwords do not match.');
        return;
      }
      setIsAuthenticating(true);
      const res = await onAdminSetup(passwordInput);
      setIsAuthenticating(false);
      if (res.ok) {
        setDraftChannels(settings.channels);
        setShowAuthModal(false);
        setStatusMessage('Admin password set and Admin Panel unlocked.');
      } else {
        setAuthError(res.error || 'Could not save admin password.');
      }
      return;
    }

    if (!passwordInput.trim()) {
      setAuthError('Enter your admin password.');
      return;
    }
    setIsAuthenticating(true);
    const res = await onAdminLogin(passwordInput);
    setIsAuthenticating(false);
    if (res.ok) {
      setDraftChannels(settings.channels);
      setShowAuthModal(false);
      setStatusMessage('Admin Panel unlocked for this session.');
    } else {
      setAuthError(res.error || 'Incorrect admin password.');
    }
  };

  const handleFileImport = async (slot: PdfSlotKey, file: File | undefined) => {
    if (!file || !adminStatus.authenticated) return;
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
    if (!adminStatus.authenticated) return;
    await clearPdfSlot(slot);
    await onReloadPdfMeta();
    setStatusMessage(
      slot === '2027-ur' || slot === '2027-hi'
        ? `Restored built-in original ${slot === '2027-hi' ? '2027 Hindi' : '2027 Urdu'} edition.`
        : `Cleared uploaded PDF for ${slot.toUpperCase()}. Reverted to digital edition.`
    );
  };

  const handleSaveChannelsClick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminStatus.authenticated) return;
    setIsSavingChannels(true);
    const res = await onSaveAdminChannels(draftChannels);
    setIsSavingChannels(false);
    if (res.ok) {
      setStatusMessage('Official channel links saved and live for all users.');
    } else {
      setStatusMessage(res.error || 'Failed to save channel links.');
    }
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Preferences, Language &amp; Notifications
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-stone-900 dark:text-stone-100">
              Settings
            </h1>
          </div>

          {adminStatus.authenticated && (
            <button
              type="button"
              onClick={async () => {
                await onAdminLogout();
                setStatusMessage('Admin Panel locked.');
              }}
              className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 px-3.5 text-xs font-semibold text-[#0F5132] dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock Admin Panel</span>
            </button>
          )}
        </div>

        {statusMessage && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs sm:text-sm font-medium text-emerald-900 dark:text-emerald-200">
            {statusMessage}
          </div>
        )}

        {/* PUBLIC USER SETTINGS */}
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
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                My Almanac City
              </label>
              <select
                value={POPULAR_CITIES.includes(settings.prayerCity) ? settings.prayerCity : 'custom'}
                onChange={(e) => {
                  if (e.target.value !== 'custom') {
                    onUpdateSettings({ ...settings, prayerCity: e.target.value });
                  }
                }}
                aria-label="Select city preset"
                className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
              >
                {POPULAR_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
                <option value="custom">Custom City...</option>
              </select>
              <input
                type="text"
                value={settings.prayerCity}
                onChange={(e) => onUpdateSettings({ ...settings, prayerCity: e.target.value })}
                placeholder="Enter your city"
                className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
              />
            </div>
          </section>

          {/* Right Column: User Notification Preferences & Saved Notes / App Info */}
          <div className="space-y-6">
            <section className="rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Update &amp; News Alerts
                </h2>
                <Bell className="w-4 h-4 text-[#B45309] dark:text-amber-400" />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Auto-Check Frequency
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
                  className="rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-2.5 py-1.5 text-xs text-stone-800 dark:text-stone-200"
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
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold capitalize flex items-center justify-between cursor-pointer ${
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

              <div className="pt-1 flex flex-wrap items-center gap-2">
                {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={onRequestNotificationPermission}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0F5132] dark:bg-emerald-600 text-xs font-semibold text-white hover:bg-[#0c4228] cursor-pointer"
                  >
                    Allow Alerts
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSendTestNotification}
                  className="min-h-[40px] px-3.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  Test Notification
                </button>
              </div>
            </section>

            <section className="rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    My Notes &amp; Offline App
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                    Personal reminders are stored privately on this device. Calendar editions are view-only.
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-[#0F5132] dark:text-emerald-400 shrink-0" />
              </div>

              <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Bookmark className="w-4 h-4 text-[#B45309] dark:text-amber-400 shrink-0" />
                  <span className="text-xs sm:text-sm font-semibold text-stone-800 dark:text-stone-200 truncate tabular-nums">
                    {userNotesCount} Saved Personal {userNotesCount === 1 ? 'Note' : 'Notes'}
                  </span>
                </div>
                {userNotesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearUserNotes();
                      setStatusMessage('Cleared your personal calendar notes on this device.');
                    }}
                    className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                  >
                    Clear All
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <PWAInstallButton variant="full" />
              </div>

              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onResetSettings}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-stone-600 dark:text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Preferences</span>
                </button>

                {!adminStatus.authenticated && (
                  <button
                    type="button"
                    onClick={handleOpenAuthModal}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-stone-600 dark:text-stone-400 hover:text-[#0F5132] dark:hover:text-emerald-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Admin Access</span>
                  </button>
                )}
              </div>
            </section>
          </div>
        </div>

        {/* PROTECTED ADMIN PANEL (Rendered ONLY after server-verified password auth) */}
        {adminStatus.authenticated && (
          <div className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0F5132] dark:text-emerald-400" />
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                Protected Admin Management
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Admin-Only Calendar PDF Vault */}
              <section className="rounded-2xl bg-white dark:bg-[#161D19] border border-emerald-200 dark:border-emerald-900/60 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                      Calendar PDF Vault (Admin)
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                      Load or replace 2026 &amp; 2027 Hindi and Urdu calendar PDFs.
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
                              ? `Built-in original active · ${meta.fileName}`
                              : meta
                              ? `${meta.pageCount} pages loaded · ${meta.fileName}`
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

              {/* Admin-Only Channel Links */}
              <form
                onSubmit={handleSaveChannelsClick}
                className="rounded-2xl bg-white dark:bg-[#161D19] border border-emerald-200 dark:border-emerald-900/60 p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                      Official Channel Links (Admin)
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                      Saved on the server for all public users.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                      Elaan Website URL
                    </label>
                    <input
                      type="url"
                      value={draftChannels.websiteUrl}
                      onChange={(e) =>
                        setDraftChannels({ ...draftChannels, websiteUrl: e.target.value })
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
                        value={draftChannels.youtubeUrl}
                        onChange={(e) =>
                          setDraftChannels({ ...draftChannels, youtubeUrl: e.target.value })
                        }
                        className="w-full min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                        YouTube Channel ID
                      </label>
                      <input
                        type="text"
                        value={draftChannels.youtubeChannelId}
                        onChange={(e) =>
                          setDraftChannels({ ...draftChannels, youtubeChannelId: e.target.value })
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
                        value={draftChannels.facebookUrl}
                        onChange={(e) =>
                          setDraftChannels({ ...draftChannels, facebookUrl: e.target.value })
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
                        value={draftChannels.instagramUrl}
                        onChange={(e) =>
                          setDraftChannels({ ...draftChannels, instagramUrl: e.target.value })
                        }
                        className="w-full min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSavingChannels}
                    className="min-h-[42px] px-4 rounded-xl bg-[#0F5132] dark:bg-emerald-600 text-xs sm:text-sm font-semibold text-white hover:bg-[#0c4228] cursor-pointer disabled:opacity-60"
                  >
                    {isSavingChannels ? 'Saving...' : 'Save Official Channels'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Admin Sign-In / First-Run Setup Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#18201C] border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden">
            <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5 text-[#0F5132] dark:text-emerald-400" />
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    {adminStatus.requiresSetup ? 'Set Up Admin Password' : 'Admin Sign In'}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {adminStatus.requiresSetup
                      ? 'Create the first password to protect Admin tools'
                      : 'Verify password to manage PDFs and channels'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                aria-label="Close admin sign in"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="p-5 space-y-4">
              {authError && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
                  {authError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  {adminStatus.requiresSetup ? 'New Admin Password (min 8 characters)' : 'Admin Password'}
                </label>
                <input
                  type="password"
                  autoFocus
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3.5 text-sm text-stone-900 dark:text-stone-100"
                />
              </div>

              {adminStatus.requiresSetup && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Confirm Admin Password
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3.5 text-sm text-stone-900 dark:text-stone-100"
                  />
                </div>
              )}

              <div className="pt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAuthModal(false)}
                  className="min-h-[42px] px-4 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="min-h-[42px] px-5 rounded-xl bg-[#0F5132] dark:bg-emerald-600 text-xs font-semibold text-white hover:bg-[#0c4228] cursor-pointer disabled:opacity-60"
                >
                  {isAuthenticating
                    ? 'Verifying...'
                    : adminStatus.requiresSetup
                    ? 'Claim Admin Access'
                    : 'Unlock Admin Panel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
