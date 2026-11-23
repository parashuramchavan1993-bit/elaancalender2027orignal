import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  FlipHorizontal2,
  Grid3X3,
  Lock,
  Sparkles,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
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
import type {
  CalendarLanguage,
  CalendarYear,
  PageSide,
  PdfSlotKey,
  PdfSlotMeta,
} from '../types/elaan';

interface FullPageCalendarProps {
  language: CalendarLanguage;
  onLanguageChange: (lang: CalendarLanguage) => void;
  pdfSlotMeta: Record<PdfSlotKey, PdfSlotMeta | null>;
  prayerCity: string;
  onOpenCalendarPlus: () => void;
}

export const FullPageCalendar: React.FC<FullPageCalendarProps> = ({
  language,
  onLanguageChange,
  pdfSlotMeta,
  prayerCity,
  onOpenCalendarPlus,
}) => {
  const initialPos = useMemo(() => detectInitialCalendarPosition(new Date()), []);
  const [year, setYear] = useState<CalendarYear>(initialPos.year);
  const [monthIndex, setMonthIndex] = useState<number>(initialPos.monthIndex);
  const [pageSide, setPageSide] = useState<PageSide>('front');
  const [selectedDay, setSelectedDay] = useState<number | null>(
    initialPos.isCurrentEditionMonth ? initialPos.todayDay : 1
  );
  const [showIndexDrawer, setShowIndexDrawer] = useState(false);
  const [pdfImageUrl, setPdfImageUrl] = useState<string | null>(null);
  const [isLoadingPdfPage, setIsLoadingPdfPage] = useState(false);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [preferDigitalView, setPreferDigitalView] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);

  const touchStartX = useRef<number | null>(null);
  const edition = useMemo(() => getMonthEditionData(year, monthIndex), [year, monthIndex]);
  const gridCells = useMemo(() => getMonthGridDays(year, monthIndex), [year, monthIndex]);

  const activePageNumber = pageSide === 'front' ? edition.frontPageNumber : edition.backPageNumber;
  const activeSlotKey = makeSlotKey(year, language);
  const activePdfMeta = pdfSlotMeta[activeSlotKey];
  const hasUploadedPdfPage = !!activePdfMeta && activePageNumber <= activePdfMeta.pageCount;

  const isTodayInCurrentView =
    year === initialPos.year &&
    monthIndex === initialPos.monthIndex &&
    initialPos.isCurrentEditionMonth;

  useEffect(() => {
    let revokedUrl: string | null = null;
    let cancelled = false;

    async function loadPdfPage() {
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

      const companionPage =
        activePageNumber % 2 === 1 ? activePageNumber + 1 : activePageNumber - 1;
      if (companionPage >= 1 && companionPage <= (activePdfMeta?.pageCount ?? 24)) {
        prefetchPdfPage(activeSlotKey, companionPage);
      }
    }

    loadPdfPage();
    return () => {
      cancelled = true;
      if (revokedUrl && revokedUrl.startsWith('blob:')) {
        URL.revokeObjectURL(revokedUrl);
      }
    };
  }, [activeSlotKey, activePageNumber, hasUploadedPdfPage, activePdfMeta?.pageCount, retryTick]);

  useEffect(() => {
    setZoomScale(1);
  }, [year, monthIndex, pageSide, language]);

  const goToPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(24, targetPage));
    const mIdx = Math.floor((clamped - 1) / 2);
    const side: PageSide = clamped % 2 === 1 ? 'front' : 'back';
    setMonthIndex(mIdx);
    setPageSide(side);
    setSelectedDay(null);
  };

  const handlePrevPage = () => {
    if (activePageNumber > 1) {
      goToPage(activePageNumber - 1);
    } else if (year === 2027) {
      setYear(2026);
      setMonthIndex(11);
      setPageSide('back');
      setSelectedDay(null);
    }
  };

  const handleNextPage = () => {
    if (activePageNumber < 24) {
      goToPage(activePageNumber + 1);
    } else if (year === 2026) {
      setYear(2027);
      setMonthIndex(0);
      setPageSide('front');
      setSelectedDay(null);
    }
  };

  const handleJumpToday = () => {
    const fresh = detectInitialCalendarPosition(new Date());
    setYear(fresh.year);
    setMonthIndex(fresh.monthIndex);
    setPageSide('front');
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
      if (dx < 0) handleNextPage();
      else handlePrevPage();
    }
  };

  const fontClass = getLanguageFontClass(language);
  const isUrdu = language === 'ur';
  const selectedDateInfo = useMemo(() => {
    if (!selectedDay) return null;
    const dt = new Date(year, monthIndex, selectedDay);
    const hijri = getHijriDate(dt);
    const obs = edition.observances.filter((o) => o.day === selectedDay);
    return { dt, hijri, obs };
  }, [selectedDay, year, monthIndex, edition]);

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
            title="Select Month & Page (1–24)"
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

      {/* Full-Page Calendar Sheet Canvas */}
      <main
        className="flex-1 flex flex-col justify-between p-2 sm:p-4 lg:p-6 pb-20 lg:pb-6 calendar-sheet-locked"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="w-full max-w-6xl mx-auto flex-1 flex flex-col">
          {/* Sub-bar: Page 1..24 + Front/Back Flip + Original PDF / Digital View toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
            <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
              <Lock className="w-3.5 h-3.5 text-[#0F5132] dark:text-emerald-400 shrink-0" />
              <span className="tabular-nums font-medium">
                Page {activePageNumber} of 24
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {pageSide === 'front'
                  ? isUrdu
                    ? 'سامنے کا صفحہ (کیلنڈر)'
                    : 'मुख्य पृष्ठ (कैलेंडर)'
                  : isUrdu
                  ? 'پچھلا صفحہ (مضامین)'
                  : 'पिछला पृष्ठ (लेख एवं जानकारी)'}
              </span>
            </div>

            <div className="flex items-center gap-2">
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
                    Original PDF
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
                    Digital View
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setPageSide((s) => (s === 'front' ? 'back' : 'front'))}
                className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-[#0F5132] dark:bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c4228] dark:hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <FlipHorizontal2 className="w-4 h-4" />
                <span>
                  {pageSide === 'front'
                    ? isUrdu
                      ? 'پچھلا صفحہ (مضامین)'
                      : 'पिछला पृष्ठ (लेख)'
                    : isUrdu
                    ? 'سامنے کا صفحہ (کیلنڈر)'
                    : 'मुख्य पृष्ठ (कैलेंडर)'}
                </span>
              </button>
            </div>
          </div>

          {/* Main Full-Page Sheet Container */}
          {showPdfSheet ? (
            <div className="relative flex-1 rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 shadow-sm overflow-hidden flex flex-col">
              {/* Zoom Toolbar for locked PDF page (zero download!) */}
              <div className="flex items-center justify-between px-4 py-2 border-b border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-900/50">
                <span className="text-xs font-medium text-stone-600 dark:text-stone-400 truncate">
                  {activePdfMeta?.fileName} · View-only mode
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
                      Loading Page {activePageNumber} of 24...
                    </p>
                  </div>
                ) : !pdfImageUrl || imageLoadError ? (
                  <div className="my-auto py-16 text-center space-y-3">
                    <p className="text-xs font-medium text-stone-600 dark:text-stone-400">
                      Could not load Page {activePageNumber}. Check your connection and try again.
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setRetryTick((t) => t + 1)}
                        className="min-h-[40px] px-4 rounded-xl bg-[#0F5132] text-white text-xs font-semibold cursor-pointer"
                      >
                        Retry Page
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
                    alt={`Elaan Calendar ${year} ${language === 'ur' ? 'Urdu' : 'Hindi'} Page ${activePageNumber}`}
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
          ) : pageSide === 'front' ? (
            /* FRONT PAGE (Page 1, 3, 5 ... 23): Full-Page Monthly Calendar Sheet */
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
                    <span className="tabular-nums">
                      {isUrdu ? `صفحہ ${edition.frontPageNumber} / ٢٤` : `पृष्ठ ${edition.frontPageNumber} / 24`}
                    </span>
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

                      <div className="w-full mt-1">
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
                    <div className="text-xs sm:text-sm text-stone-700 dark:text-stone-300">
                      {selectedDateInfo.obs.length > 0
                        ? selectedDateInfo.obs
                            .map((o) => (isUrdu ? o.titleUr : o.titleHi))
                            .join(' · ')
                        : isUrdu
                        ? 'معمول کا دن · کوئی خصوصی تہوار درج نہیں'
                        : 'सामान्य दिवस · कोई विशेष पर्व दर्ज नहीं'}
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
          ) : (
            /* BACK PAGE (Page 2, 4, 6 ... 24): Editorial Articles & Monthly Almanac Notes */
            <article
              dir={isUrdu ? 'rtl' : 'ltr'}
              className={`flex-1 rounded-2xl bg-white dark:bg-[#161D19] border border-stone-200 dark:border-stone-800 shadow-sm overflow-hidden flex flex-col ${fontClass}`}
            >
              {/* Back Page Editorial Header */}
              <div className="border-b border-stone-200 dark:border-stone-800 px-5 sm:px-8 py-5 bg-stone-50/70 dark:bg-[#1A231E] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#B45309] dark:text-amber-400">
                    {isUrdu ? edition.featuredArticle.kickerUr : edition.featuredArticle.kickerHi}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 font-sans mt-0.5 tabular-nums">
                    {isUrdu ? edition.monthNameUr : edition.monthNameHi} {year} · Page{' '}
                    {edition.backPageNumber} of 24
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
                  <BookOpen className="w-4 h-4 text-[#0F5132] dark:text-emerald-400" />
                  <span>
                    {isUrdu ? edition.featuredArticle.authorUr : edition.featuredArticle.authorHi}
                  </span>
                </div>
              </div>

              {/* Two-column Editorial Layout on Desktop, Stacked on Mobile */}
              <div className="flex-1 p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7 space-y-5">
                  <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100 leading-snug text-balance">
                    {isUrdu ? edition.featuredArticle.headlineUr : edition.featuredArticle.headlineHi}
                  </h2>
                  <p className="text-base sm:text-lg text-stone-700 dark:text-stone-300 leading-relaxed font-medium">
                    {isUrdu ? edition.featuredArticle.summaryUr : edition.featuredArticle.summaryHi}
                  </p>

                  <div className="pt-3 border-t border-stone-100 dark:border-stone-800 space-y-4 text-sm sm:text-base text-stone-700 dark:text-stone-300 leading-relaxed">
                    {(isUrdu ? edition.featuredArticle.bodyUr : edition.featuredArticle.bodyHi).map(
                      (para, i) => (
                        <p key={i}>{para}</p>
                      )
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-6">
                  <div className="rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
                    <img
                      src="/src/assets/images/elaan_editorial_article_1795254040168.jpg"
                      alt="Elaan Calendar Back Page Editorial Desk"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[4/3] object-cover"
                    />
                  </div>

                  {/* Secondary Back-Page Notes */}
                  <div className="space-y-4 pt-2">
                    {(isUrdu ? edition.secondaryNotesUr : edition.secondaryNotesHi).map((note, idx) => (
                      <div
                        key={idx}
                        className="pb-4 border-b border-stone-100 dark:border-stone-800 last:border-b-0"
                      >
                        <h3 className="text-sm font-bold text-[#0F5132] dark:text-emerald-400">
                          {note.title}
                        </h3>
                        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                          {note.detail}
                        </p>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={onOpenCalendarPlus}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#0F5132]/30 dark:border-emerald-700/60 bg-emerald-50/60 dark:bg-emerald-950/30 px-4 py-2.5 text-sm font-semibold text-[#0F5132] dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span className="font-sans">
                      {isUrdu ? 'Calendar Plus پر تازہ خبریں اور ویڈیوز دیکھیں' : 'Calendar Plus पर ताज़ा समाचार और वीडियो देखें'}
                    </span>
                  </button>
                </div>
              </div>
            </article>
          )}

          {/* Bottom Page Navigation Strip (Pages 1–24) */}
          <div className="mt-3 flex items-center justify-between gap-3 px-1">
            <button
              type="button"
              onClick={handlePrevPage}
              disabled={year === 2026 && activePageNumber === 1}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161D19] px-3.5 py-2 text-xs sm:text-sm font-semibold text-stone-800 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Prev Page</span>
            </button>

            <button
              type="button"
              onClick={() => setShowIndexDrawer(true)}
              className="min-h-[44px] px-3 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 tabular-nums cursor-pointer"
            >
              Page {activePageNumber} / 24 · {year}
            </button>

            <button
              type="button"
              onClick={handleNextPage}
              disabled={year === 2027 && activePageNumber === 24}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161D19] px-3.5 py-2 text-xs sm:text-sm font-semibold text-stone-800 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next Page</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      {/* Month & 24-Page Index Jump Sheet */}
      {showIndexDrawer && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#18201C] border border-stone-200 dark:border-stone-800 shadow-2xl max-h-[85dvh] flex flex-col">
            <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 dark:border-stone-800">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Elaan Calendar {year} · 24-Page Index
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Jump directly to any Month Front Page or Back Article Page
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

            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MONTH_NAMES.map((m, idx) => {
                const frontPage = idx * 2 + 1;
                const backPage = idx * 2 + 2;
                const isCurrent = idx === monthIndex;
                return (
                  <div
                    key={m.en}
                    className={`rounded-xl border p-3 transition-colors ${
                      isCurrent
                        ? 'border-[#0F5132] dark:border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                        : 'border-stone-200 dark:border-stone-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className={`font-semibold text-sm text-stone-900 dark:text-stone-100 ${fontClass}`}>
                        {isUrdu ? m.ur : m.hi}
                      </span>
                      <span className="text-xs text-stone-500 dark:text-stone-400">
                        {m.en}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMonthIndex(idx);
                          setPageSide('front');
                          setShowIndexDrawer(false);
                        }}
                        className="min-h-[38px] rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-[#0F5132] hover:text-white dark:hover:bg-emerald-600 text-xs font-medium text-stone-800 dark:text-stone-200 transition-colors tabular-nums cursor-pointer"
                      >
                        <CalendarIcon className="w-3.5 h-3.5 inline mr-1" />
                        Front · P.{frontPage}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMonthIndex(idx);
                          setPageSide('back');
                          setShowIndexDrawer(false);
                        }}
                        className="min-h-[38px] rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-[#B45309] hover:text-white dark:hover:bg-amber-600 text-xs font-medium text-stone-800 dark:text-stone-200 transition-colors tabular-nums cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5 inline mr-1" />
                        Back · P.{backPage}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
