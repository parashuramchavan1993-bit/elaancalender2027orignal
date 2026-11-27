import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Grid3X3,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Sun,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  MONTH_NAMES,
  WEEKDAYS,
  detectInitialCalendarPosition,
  getHijriDate,
  getLanguageFontClass,
  getMonthEditionData,
  getMonthGridDays,
} from '../data/calendarData';
import { getPdfPageImage, makeSlotKey, prefetchPdfPage } from '../lib/pdfVault';
import { createUserNote, formatDateKey } from '../lib/userNotes';
import type {
  CalendarLanguage,
  CalendarUserNote,
  CalendarYear,
  NoteTag,
  PdfSlotKey,
  PdfSlotMeta,
} from '../types/elaan';

interface FullPageCalendarProps {
  language: CalendarLanguage;
  onLanguageChange: (lang: CalendarLanguage) => void;
  pdfSlotMeta: Record<PdfSlotKey, PdfSlotMeta | null>;
  prayerCity: string;
  userNotes: CalendarUserNote[];
  onAddUserNote: (note: CalendarUserNote) => void;
  onDeleteUserNote: (id: string) => void;
}

const NOTE_TAG_LABELS: Record<NoteTag, { en: string; hi: string; ur: string }> = {
  personal: { en: 'Personal', hi: 'निजी', ur: 'ذاتی' },
  ibadat: { en: 'Roza / Ibadat', hi: 'इबादत', ur: 'عبادت' },
  family: { en: 'Family', hi: 'परिवार', ur: 'خاندان' },
  work: { en: 'Work', hi: 'कार्य', ur: 'کام' },
};

function resolveMonthPdfPage(monthIdx: number, meta: PdfSlotMeta | null): number {
  if (meta && meta.pageCount <= 12) {
    return monthIdx + 1;
  }
  return monthIdx * 2 + 1;
}

export const FullPageCalendar: React.FC<FullPageCalendarProps> = ({
  language,
  onLanguageChange,
  pdfSlotMeta,
  prayerCity,
  userNotes,
  onAddUserNote,
  onDeleteUserNote,
}) => {
  const initialPos = useMemo(() => detectInitialCalendarPosition(new Date()), []);
  const [year, setYear] = useState<CalendarYear>(initialPos.year);
  const [monthIndex, setMonthIndex] = useState<number>(initialPos.monthIndex);
  const [selectedDay, setSelectedDay] = useState<number | null>(
    initialPos.isCurrentEditionMonth ? initialPos.todayDay : 1
  );
  const [showIndexDrawer, setShowIndexDrawer] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteTag, setNoteTag] = useState<NoteTag>('personal');
  const [noteDay, setNoteDay] = useState<number>(
    initialPos.isCurrentEditionMonth ? initialPos.todayDay : 1
  );
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const [pdfImageUrl, setPdfImageUrl] = useState<string | null>(null);
  const [isLoadingPdfPage, setIsLoadingPdfPage] = useState(false);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [preferDigitalView, setPreferDigitalView] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);

  const touchStartX = useRef<number | null>(null);
  const edition = useMemo(() => getMonthEditionData(year, monthIndex), [year, monthIndex]);
  const gridCells = useMemo(() => getMonthGridDays(year, monthIndex), [year, monthIndex]);

  const activeSlotKey = makeSlotKey(year, language);
  const activePdfMeta = pdfSlotMeta[activeSlotKey];
  const activePageNumber = resolveMonthPdfPage(monthIndex, activePdfMeta);
  const hasUploadedPdfPage = !!activePdfMeta && activePageNumber <= activePdfMeta.pageCount;

  const isTodayInCurrentView =
    year === initialPos.year &&
    monthIndex === initialPos.monthIndex &&
    initialPos.isCurrentEditionMonth;

  const monthNotesMap = useMemo(() => {
    const map = new Map<number, CalendarUserNote[]>();
    const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
    for (const n of userNotes) {
      if (n.dateKey.startsWith(prefix)) {
        const dayNum = Number(n.dateKey.slice(prefix.length));
        if (!Number.isNaN(dayNum)) {
          const existing = map.get(dayNum) ?? [];
          existing.push(n);
          map.set(dayNum, existing);
        }
      }
    }
    return map;
  }, [userNotes, year, monthIndex]);

  const todayNoteCount = useMemo(() => {
    const today = new Date();
    const key = formatDateKey(today.getFullYear(), today.getMonth(), today.getDate());
    return userNotes.filter((n) => n.dateKey === key).length;
  }, [userNotes]);

  useEffect(() => {
    let revokedUrl: string | null = null;
    let cancelled = false;

    async function loadFrontPage() {
      if (!hasUploadedPdfPage) {
        setPdfImageUrl(null);
        setIsLoadingPdfPage(false);
        setImageLoadError(false);
        return;
      }
      setImageLoadError(false);
      setIsLoadingPdfPage(true);
      const url = await getPdfPageImage(activeSlotKey, activePageNumber);
      if (cancelled) {
        if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
        return;
      }
      const finalUrl =
        url && retryTick > 0 && !url.startsWith('blob:')
          ? `${url}?r=${retryTick}`
          : url;
      revokedUrl = finalUrl;
      setPdfImageUrl(finalUrl);
      setIsLoadingPdfPage(false);

      // Prefetch adjacent months' front pages for instant January -> February -> March navigation
      if (monthIndex < 11) {
        prefetchPdfPage(activeSlotKey, resolveMonthPdfPage(monthIndex + 1, activePdfMeta));
      }
      if (monthIndex > 0) {
        prefetchPdfPage(activeSlotKey, resolveMonthPdfPage(monthIndex - 1, activePdfMeta));
      }
    }

    loadFrontPage();
    return () => {
      cancelled = true;
      if (revokedUrl && revokedUrl.startsWith('blob:')) {
        URL.revokeObjectURL(revokedUrl);
      }
    };
  }, [activeSlotKey, activePageNumber, hasUploadedPdfPage, activePdfMeta, monthIndex, retryTick]);

  useEffect(() => {
    setZoomScale(1);
    setNoteDay(selectedDay ?? 1);
  }, [year, monthIndex, language, selectedDay]);

  const handlePrevMonth = () => {
    if (monthIndex > 0) {
      setMonthIndex(monthIndex - 1);
      setSelectedDay(null);
    } else if (year === 2027) {
      setYear(2026);
      setMonthIndex(11);
      setSelectedDay(null);
    }
  };

  const handleNextMonth = () => {
    if (monthIndex < 11) {
      setMonthIndex(monthIndex + 1);
      setSelectedDay(null);
    } else if (year === 2026) {
      setYear(2027);
      setMonthIndex(0);
      setSelectedDay(null);
    }
  };

  const handleJumpToday = () => {
    const fresh = detectInitialCalendarPosition(new Date());
    setYear(fresh.year);
    setMonthIndex(fresh.monthIndex);
    setSelectedDay(fresh.isCurrentEditionMonth ? fresh.todayDay : 1);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (zoomScale > 1.05) return;
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || zoomScale > 1.05) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 56) {
      if (dx < 0) handleNextMonth();
      else handlePrevMonth();
    }
  };

  const handleShareDate = async () => {
    const targetDay =
      selectedDay ?? (isTodayInCurrentView ? initialPos.todayDay : 1);
    const dt = new Date(year, monthIndex, targetDay);
    const hijri = getHijriDate(dt);
    const dayObs = edition.observances.filter((o) => o.day === targetDay);
    const hijriText =
      language === 'ur'
        ? `${hijri.day} ${hijri.monthNameUr} ${hijri.year} ہجری`
        : `${hijri.day} ${hijri.monthNameHi} ${hijri.year} हिजरी`;
    const obsText =
      dayObs.length > 0
        ? ` · ${dayObs.map((o) => (language === 'ur' ? o.titleUr : o.titleHi)).join(', ')}`
        : '';
    const shareText = `Elaan Calendar — ${dt.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })} (${hijriText})${obsText}`;

    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Elaan Calendar', text: shareText });
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setShareFeedback('Date summary copied');
        setTimeout(() => setShareFeedback(null), 2200);
      }
    } catch {
      // User cancelled share dialog
    }
  };

  const handleAddNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    const maxDay = new Date(year, monthIndex + 1, 0).getDate();
    const clampedDay = Math.max(1, Math.min(maxDay, noteDay));
    const dateKey = formatDateKey(year, monthIndex, clampedDay);
    onAddUserNote(createUserNote(dateKey, noteTitle, noteTag));
    setNoteTitle('');
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const results: Array<{
      year: CalendarYear;
      monthIndex: number;
      day: number;
      titleHi: string;
      titleUr: string;
      titleEn: string;
      monthLabel: string;
    }> = [];

    for (const yr of [2026, 2027] as CalendarYear[]) {
      for (let m = 0; m < 12; m++) {
        const ed = getMonthEditionData(yr, m);
        const mLabel = `${ed.monthNameEn} ${yr}`;
        for (const obs of ed.observances) {
          const hay = `${obs.titleEn} ${obs.titleHi} ${obs.titleUr} ${ed.monthNameEn} ${ed.monthNameHi} ${ed.monthNameUr} ${ed.hijriSpanHi} ${yr}`.toLowerCase();
          if (!q || hay.includes(q)) {
            results.push({
              year: yr,
              monthIndex: m,
              day: obs.day,
              titleHi: obs.titleHi,
              titleUr: obs.titleUr,
              titleEn: obs.titleEn,
              monthLabel: mLabel,
            });
          }
        }
      }
    }
    return results.slice(0, 30);
  }, [searchQuery]);

  const fontClass = getLanguageFontClass(language);
  const isUrdu = language === 'ur';
  const selectedDateInfo = useMemo(() => {
    if (!selectedDay) return null;
    const dt = new Date(year, monthIndex, selectedDay);
    const hijri = getHijriDate(dt);
    const obs = edition.observances.filter((o) => o.day === selectedDay);
    const dayNotes = monthNotesMap.get(selectedDay) ?? [];
    return { dt, hijri, obs, dayNotes };
  }, [selectedDay, year, monthIndex, edition, monthNotesMap]);

  const showPdfSheet = hasUploadedPdfPage && !preferDigitalView;

  return (
    <div
      className="flex flex-col min-h-[calc(100dvh-64px)] lg:min-h-dvh bg-[#F8F9F7] dark:bg-[#0F1412]"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Compact Top Control Bar (View-only, zero download controls) */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#141B17]/95 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setShowIndexDrawer(true)}
            className="min-h-[40px] px-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/60 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2 text-stone-900 dark:text-stone-100 transition-colors cursor-pointer shrink-0"
            title="Jump to any Month"
          >
            <Grid3X3 className="w-4 h-4 text-[#0F5132] dark:text-emerald-400 shrink-0" />
            <span className="text-sm font-semibold whitespace-nowrap truncate max-w-[130px] sm:max-w-none">
              {isUrdu ? edition.monthNameUr : edition.monthNameHi} {year}
            </span>
          </button>

          <button
            type="button"
            onClick={handleJumpToday}
            className="min-h-[40px] px-2.5 rounded-xl text-xs font-semibold text-[#0F5132] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isUrdu ? 'آج' : 'आज'}
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Year Switcher */}
          <div className="flex items-center p-0.5 rounded-lg bg-stone-100 dark:bg-stone-800/80">
            {([2026, 2027] as CalendarYear[]).map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => {
                  setYear(yr);
                  setSelectedDay(null);
                }}
                className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                  year === yr
                    ? 'bg-white dark:bg-[#1E2823] text-stone-900 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          {/* Hindi / Urdu Edition Switcher */}
          <div className="flex items-center p-0.5 rounded-lg bg-stone-100 dark:bg-stone-800/80">
            <button
              type="button"
              onClick={() => onLanguageChange('hi')}
              className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                language === 'hi'
                  ? 'bg-[#0F5132] text-white dark:bg-emerald-600'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              हिंदी
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('ur')}
              className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                language === 'ur'
                  ? 'bg-[#0F5132] text-white dark:bg-emerald-600'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              اردو
            </button>
          </div>
        </div>
      </header>

      {/* Full-Page Front Calendar Sheet Canvas */}
      <main
        className="flex-1 flex flex-col justify-between p-2 sm:p-4 lg:p-6 pb-20 lg:pb-6 calendar-sheet-locked"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="w-full max-w-6xl mx-auto flex-1 flex flex-col">
          {/* Sub-bar: Month info + User-level Search, Notes, Share + Original/Digital Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
            <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
              <Lock className="w-3.5 h-3.5 text-[#0F5132] dark:text-emerald-400 shrink-0" />
              <span className="tabular-nums font-medium">
                {edition.monthNameEn} {year}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {monthIndex + 1} / 12
              </span>
              {todayNoteCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setShowNotesModal(true)}
                    className="font-semibold text-[#B45309] dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    {todayNoteCount} today
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setShowSearchModal(true)}
                className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161D19] px-2.5 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-[#0F5132] dark:text-emerald-400" />
                <span>Festivals</span>
              </button>

              <button
                type="button"
                onClick={() => setShowNotesModal(true)}
                className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161D19] px-2.5 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#B45309] dark:text-amber-400" />
                <span>Notes{userNotes.length > 0 ? ` (${userNotes.length})` : ''}</span>
              </button>

              <button
                type="button"
                onClick={handleShareDate}
                aria-label="Share date summary"
                className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161D19] px-2.5 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#0F5132] dark:text-emerald-400" />
                <span>{shareFeedback || 'Share Date'}</span>
              </button>

              {hasUploadedPdfPage && (
                <div className="flex items-center p-0.5 rounded-lg bg-stone-200/70 dark:bg-stone-800">
                  <button
                    type="button"
                    onClick={() => setPreferDigitalView(false)}
                    className={`min-h-[32px] px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      !preferDigitalView
                        ? 'bg-white dark:bg-[#1E2823] text-stone-900 dark:text-stone-100 shadow-xs'
                        : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    Original
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreferDigitalView(true)}
                    className={`min-h-[32px] px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      preferDigitalView
                        ? 'bg-white dark:bg-[#1E2823] text-stone-900 dark:text-stone-100 shadow-xs'
                        : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    Digital
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Main Full-Page Front Calendar Sheet */}
          {showPdfSheet ? (
            <div className="relative flex-1 rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 shadow-sm overflow-hidden flex flex-col">
              {/* Zoom Toolbar for view-only original page (zero download!) */}
              <div className="flex items-center justify-between px-4 py-2 border-b border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-900/50">
                <span className="text-xs font-medium text-stone-600 dark:text-stone-400 truncate">
                  {isUrdu ? edition.monthNameUr : edition.monthNameHi} {year} · View-only
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setZoomScale((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                    aria-label="Zoom out"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="text-xs tabular-nums font-medium text-stone-700 dark:text-stone-300 w-11 text-center">
                    {Math.round(zoomScale * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomScale((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                    aria-label="Zoom in"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  {zoomScale !== 1 && (
                    <button
                      type="button"
                      onClick={() => setZoomScale(1)}
                      aria-label="Reset zoom"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex-1 overflow-auto flex items-start justify-center p-2 sm:p-4 bg-stone-100 dark:bg-[#0B0F0D] min-h-[60dvh]">
                {isLoadingPdfPage ? (
                  <div className="my-auto py-16 text-center space-y-2">
                    <div className="w-8 h-8 border-2 border-[#0F5132] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs font-medium text-stone-600 dark:text-stone-400">
                      Loading {edition.monthNameEn} {year}...
                    </p>
                  </div>
                ) : !pdfImageUrl || imageLoadError ? (
                  <div className="my-auto py-16 text-center space-y-3">
                    <p className="text-xs font-medium text-stone-600 dark:text-stone-400">
                      Could not load {edition.monthNameEn} {year}. Check your connection and try again.
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setRetryTick((t) => t + 1)}
                        className="min-h-[40px] px-4 rounded-xl bg-[#0F5132] text-white text-xs font-semibold cursor-pointer"
                      >
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreferDigitalView(true)}
                        className="min-h-[40px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300 cursor-pointer"
                      >
                        Digital View
                      </button>
                    </div>
                  </div>
                ) : (
                  <img
                    src={pdfImageUrl}
                    alt={`Elaan Calendar ${year} ${language === 'ur' ? 'Urdu' : 'Hindi'} ${edition.monthNameEn}`}
                    draggable={false}
                    onError={() => setImageLoadError(true)}
                    style={{
                      transform: `scale(${zoomScale})`,
                      transformOrigin: 'top center',
                    }}
                    className="max-w-full h-auto rounded-lg shadow-md transition-transform duration-150 select-none"
                  />
                )}
              </div>
            </div>
          ) : (
            /* DIGITAL FRONT PAGE: Full-Page Monthly Calendar Sheet */
            <section
              dir={isUrdu ? 'rtl' : 'ltr'}
              className={`flex-1 rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 shadow-sm overflow-hidden flex flex-col ${fontClass}`}
            >
              {/* Calendar Masthead Banner */}
              <div className="bg-[#0F5132] dark:bg-[#0B3B24] text-white px-4 sm:px-7 py-4 sm:py-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-emerald-100/90 font-sans">
                    <span>{isUrdu ? 'اعلان کیلنڈر' : 'एलान कैलेंडर'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{edition.monthNameEn} {year}</span>
                  </div>
                  <h1 className="mt-1 text-2xl sm:text-4xl font-bold tracking-tight text-balance">
                    {isUrdu ? edition.monthNameUr : edition.monthNameHi}{' '}
                    <span className="tabular-nums font-display font-semibold text-amber-300">
                      {year}
                    </span>
                  </h1>
                </div>

                <div className={`${isUrdu ? 'sm:text-left' : 'sm:text-right'}`}>
                  <p className="text-sm sm:text-base font-semibold text-amber-200">
                    {isUrdu ? edition.hijriSpanUr : edition.hijriSpanHi}
                  </p>
                  <p className="text-xs text-emerald-100/80 font-sans mt-0.5">
                    {prayerCity}
                  </p>
                </div>
              </div>

              {/* 7-Column Weekday Header */}
              <div className="grid grid-cols-7 border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-[#1A231E]">
                {(isUrdu ? WEEKDAYS.ur : WEEKDAYS.hi).map((dayName, idx) => (
                  <div
                    key={dayName}
                    className={`py-2.5 sm:py-3 text-center text-xs sm:text-sm font-semibold ${
                      idx === 0
                        ? 'text-[#B45309] dark:text-amber-400'
                        : idx === 5
                        ? 'text-[#0F5132] dark:text-emerald-400'
                        : 'text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {dayName}
                  </div>
                ))}
              </div>

              {/* Calendar Date Matrix */}
              <div className="flex-1 grid grid-cols-7 auto-rows-fr divide-x divide-y divide-stone-100 dark:divide-stone-800/80">
                {gridCells.map((cell, index) => {
                  if (cell.day === null) {
                    return (
                      <div
                        key={`empty-${index}`}
                        className="bg-stone-50/40 dark:bg-[#121815]/50 min-h-[64px] sm:min-h-[86px]"
                      />
                    );
                  }

                  const isToday = isTodayInCurrentView && cell.day === initialPos.todayDay;
                  const isSelected = selectedDay === cell.day;
                  const hasObs = cell.observances.length > 0;
                  const dayNotes = monthNotesMap.get(cell.day) ?? [];

                  return (
                    <button
                      key={`day-${cell.day}`}
                      type="button"
                      onClick={() => setSelectedDay(cell.day)}
                      className={`relative min-h-[64px] sm:min-h-[88px] p-1.5 sm:p-2.5 flex flex-col justify-between text-start transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] ${
                        isToday
                          ? 'bg-emerald-50/90 dark:bg-emerald-950/50 ring-2 ring-inset ring-[#0F5132] dark:ring-emerald-400'
                          : isSelected
                          ? 'bg-amber-50/70 dark:bg-amber-950/30 ring-1 ring-inset ring-[#B45309] dark:ring-amber-400'
                          : 'hover:bg-stone-50 dark:hover:bg-stone-800/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1 w-full">
                        <span
                          className={`text-base sm:text-xl font-bold tabular-nums leading-none font-sans ${
                            isToday
                              ? 'text-[#0F5132] dark:text-emerald-300'
                              : cell.isSunday
                              ? 'text-[#B45309] dark:text-amber-400'
                              : cell.isFriday
                              ? 'text-[#0F5132] dark:text-emerald-400'
                              : 'text-stone-900 dark:text-stone-100'
                          }`}
                        >
                          {cell.day}
                        </span>
                        <span className="text-[10px] sm:text-xs tabular-nums text-stone-500 dark:text-stone-400 font-sans">
                          {cell.hijriDay}
                        </span>
                      </div>

                      <div className="w-full mt-1 space-y-0.5">
                        {isToday && (
                          <span className="block text-[10px] font-semibold text-[#0F5132] dark:text-emerald-300 truncate">
                            {isUrdu ? 'آج' : 'आज'}
                          </span>
                        )}
                        {hasObs && (
                          <span className="block text-[10px] sm:text-xs font-medium text-[#B45309] dark:text-amber-300 truncate leading-tight">
                            {isUrdu ? cell.observances[0].titleUr : cell.observances[0].titleHi}
                          </span>
                        )}
                        {dayNotes.length > 0 && (
                          <span className="block text-[10px] font-semibold text-[#0F5132] dark:text-emerald-400 truncate font-sans">
                            ★ {dayNotes[0].title}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Day Detail & Monthly Almanac Footer */}
              <div className="border-t border-stone-200 dark:border-stone-800 bg-stone-50/90 dark:bg-[#131A16] px-4 sm:px-6 py-3.5 space-y-3">
                {selectedDateInfo && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-stone-200/80 dark:border-stone-800">
                    <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      <span className="tabular-nums font-sans">
                        {selectedDay} {edition.monthNameEn} {year}
                      </span>
                      <span className="mx-2 text-stone-400" aria-hidden="true">·</span>
                      <span className="text-[#0F5132] dark:text-emerald-400">
                        {selectedDateInfo.hijri.day}{' '}
                        {isUrdu
                          ? selectedDateInfo.hijri.monthNameUr
                          : selectedDateInfo.hijri.monthNameHi}{' '}
                        {selectedDateInfo.hijri.year}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-stone-700 dark:text-stone-300">
                      <span>
                        {selectedDateInfo.obs.length > 0
                          ? selectedDateInfo.obs
                              .map((o) => (isUrdu ? o.titleUr : o.titleHi))
                              .join(' · ')
                          : isUrdu
                          ? 'معمول کا دن'
                          : 'सामान्य दिवस'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNoteDay(selectedDay ?? 1);
                          setShowNotesModal(true);
                        }}
                        className="font-sans text-xs font-semibold text-[#0F5132] dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        + Add Note
                      </button>
                    </div>
                  </div>
                )}

                {/* Regional Prayer & Daylight Reference Strip */}
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-stone-600 dark:text-stone-400 font-sans">
                  <div className="flex items-center gap-1.5 font-medium text-stone-800 dark:text-stone-200">
                    <Sun className="w-3.5 h-3.5 text-[#B45309] dark:text-amber-400" />
                    <span>{isUrdu ? 'اوقاتِ نماز (اوسط)' : 'दैनिक समय सारणी'}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                    <span>Fajr {edition.almanacTimings.fajr}</span>
                    <span>Sunrise {edition.almanacTimings.sunrise}</span>
                    <span>Zuhr {edition.almanacTimings.zuhr}</span>
                    <span>Asr {edition.almanacTimings.asr}</span>
                    <span>Maghrib {edition.almanacTimings.maghrib}</span>
                    <span>Isha {edition.almanacTimings.isha}</span>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Bottom Month Navigation Strip (January -> February -> ... -> December) */}
          <div className="mt-3 flex items-center justify-between gap-3 px-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              disabled={year === 2026 && monthIndex === 0}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161D19] px-3.5 py-2 text-xs sm:text-sm font-semibold text-stone-800 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Prev Month</span>
            </button>

            <button
              type="button"
              onClick={() => setShowIndexDrawer(true)}
              className="min-h-[44px] px-3 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 tabular-nums cursor-pointer"
            >
              {edition.monthNameEn} {year} · {monthIndex + 1} / 12
            </button>

            <button
              type="button"
              onClick={handleNextMonth}
              disabled={year === 2027 && monthIndex === 11}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161D19] px-3.5 py-2 text-xs sm:text-sm font-semibold text-stone-800 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next Month</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      {/* Month Jump Sheet (12 Front Calendar Months) */}
      {showIndexDrawer && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#18201C] border border-stone-200 dark:border-stone-800 shadow-2xl max-h-[85dvh] flex flex-col">
            <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 dark:border-stone-800">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Elaan Calendar {year} · All 12 Months
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Tap any month to open its full calendar sheet
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIndexDrawer(false)}
                aria-label="Close month index"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {MONTH_NAMES.map((m, idx) => {
                const isCurrent = idx === monthIndex;
                return (
                  <button
                    key={m.en}
                    type="button"
                    onClick={() => {
                      setMonthIndex(idx);
                      setSelectedDay(null);
                      setShowIndexDrawer(false);
                    }}
                    className={`rounded-xl border p-3 text-start transition-colors cursor-pointer min-h-[72px] flex flex-col justify-between ${
                      isCurrent
                        ? 'border-[#0F5132] dark:border-emerald-500 bg-[#0F5132] text-white dark:bg-emerald-600'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40 hover:border-[#0F5132]/50 text-stone-900 dark:text-stone-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs opacity-80">
                      <span className="tabular-nums font-medium">{idx + 1}</span>
                      <CalendarIcon className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <p className={`font-bold text-sm leading-tight ${fontClass}`}>
                        {isUrdu ? m.ur : m.hi}
                      </p>
                      <p className={`text-[11px] mt-0.5 ${isCurrent ? 'text-emerald-100' : 'text-stone-500 dark:text-stone-400'}`}>
                        {m.en}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* User-Level Festival & Date Search Modal */}
      {showSearchModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#18201C] border border-stone-200 dark:border-stone-800 shadow-2xl max-h-[85dvh] flex flex-col">
            <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 dark:border-stone-800">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Search Festivals &amp; Key Dates
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  2026 &amp; 2027 Islamic, national &amp; community observances
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSearchModal(false)}
                aria-label="Close search"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-stone-100 dark:border-stone-800">
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Eid, Ramadan, Diwali, January, ईद, رمضان..."
                className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3.5 text-sm text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="p-4 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800">
              {searchResults.length === 0 ? (
                <p className="py-8 text-center text-xs text-stone-500 dark:text-stone-400">
                  No matching dates or festivals found.
                </p>
              ) : (
                searchResults.map((res, idx) => (
                  <button
                    key={`${res.year}-${res.monthIndex}-${res.day}-${idx}`}
                    type="button"
                    onClick={() => {
                      setYear(res.year);
                      setMonthIndex(res.monthIndex);
                      setSelectedDay(res.day);
                      setShowSearchModal(false);
                    }}
                    className="w-full py-3 px-2 flex items-center justify-between gap-3 text-start hover:bg-stone-50 dark:hover:bg-stone-800/60 rounded-lg cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold text-stone-900 dark:text-stone-100 truncate ${fontClass}`}>
                        {isUrdu ? res.titleUr : res.titleHi}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        {res.titleEn}
                      </p>
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-[#0F5132] dark:text-emerald-400 whitespace-nowrap shrink-0">
                      {res.day} {res.monthLabel}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* User-Level Personal Notes & Reminders Drawer */}
      {showNotesModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#18201C] border border-stone-200 dark:border-stone-800 shadow-2xl max-h-[85dvh] flex flex-col">
            <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 dark:border-stone-800">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  My Notes &amp; Date Reminders
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Saved privately on this device for {edition.monthNameEn} {year}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                aria-label="Close notes"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleAddNoteSubmit}
              className="p-4 border-b border-stone-100 dark:border-stone-800 space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    Day ({edition.monthNameEn} {year})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={new Date(year, monthIndex + 1, 0).getDate()}
                    value={noteDay}
                    onChange={(e) => setNoteDay(Number(e.target.value) || 1)}
                    className="w-full min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm tabular-nums text-stone-900 dark:text-stone-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                    Category
                  </label>
                  <select
                    value={noteTag}
                    onChange={(e) => setNoteTag(e.target.value as NoteTag)}
                    className="w-full min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
                  >
                    {(Object.keys(NOTE_TAG_LABELS) as NoteTag[]).map((k) => (
                      <option key={k} value={k}>
                        {NOTE_TAG_LABELS[k].en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Write a personal reminder..."
                  className="flex-1 min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
                />
                <button
                  type="submit"
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F5132] dark:bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-[#0c4228] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Save</span>
                </button>
              </div>
            </form>

            <div className="p-4 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800">
              {userNotes.length === 0 ? (
                <p className="py-8 text-center text-xs text-stone-500 dark:text-stone-400">
                  No personal notes yet. Add a reminder for any date above.
                </p>
              ) : (
                userNotes.map((note) => {
                  const [yStr, mStr, dStr] = note.dateKey.split('-');
                  const yNum = Number(yStr);
                  const mIdx = Number(mStr) - 1;
                  const dNum = Number(dStr);
                  const monthEn = MONTH_NAMES[mIdx]?.en ?? mStr;

                  return (
                    <div
                      key={note.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (yNum === 2026 || yNum === 2027) {
                            setYear(yNum);
                            setMonthIndex(Math.max(0, Math.min(11, mIdx)));
                            setSelectedDay(dNum);
                            setShowNotesModal(false);
                          }
                        }}
                        className="text-start min-w-0 flex-1 cursor-pointer"
                      >
                        <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                          {note.title}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 tabular-nums">
                          {dNum} {monthEn} {yNum} · {NOTE_TAG_LABELS[note.tag]?.en ?? 'Personal'}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteUserNote(note.id)}
                        aria-label={`Delete note ${note.title}`}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
