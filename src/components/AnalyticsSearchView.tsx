import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronDown,
  Eye,
  EyeOff,
  Hash,
  Maximize2,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  I18N,
  getCategoryDisplayName,
  pickLang,
} from '../data/constants';
import type {
  CurrencyCode,
  ExchangeRates,
  FullscreenChartPayload,
  LangCode,
  PeriodGrouping,
  Transaction,
  TxType,
  UiStyle,
} from '../types';
import { buildSmoothLinePath, MAX_VISIBLE_DRILL_SERIES } from '../utils/analyticsMath';
import type { AnalyticsSearchReport } from '../utils/analyticsSearch';
import {
  TOTAL_SERIES_ID,
  buildTotalSeries,
  computeActiveChartMax,
  easeOutCubic,
  reorderSeriesWithFocus,
  toggleExcludedSeriesId,
} from '../utils/chartFocus';
import {
  formatAnimatedCompactChartNumber,
  formatAnimatedMoney,
  formatCompactChartNumber,
  formatMoney,
  fromUAH,
  txAmountUAH,
} from '../utils/currency';
import type { CategoryCustomizationState, CustomCategoryDef } from '../utils/customCategories';

export interface AnalyticsSearchViewProps {
  report: AnalyticsSearchReport;
  lang: LangCode;
  uiStyle: UiStyle;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  periodLabel: string;
  isAllTime: boolean;
  grouping: PeriodGrouping | 'auto';
  onChangeGrouping: (g: PeriodGrouping) => void;
  showChartNumbers: boolean;
  onToggleChartNumbers: () => void;
  onOpenCalendar: () => void;
  onSelectAllTime?: () => void;
  onSwitchTxType: (type: TxType) => void;
  onOpenFullscreen: (payload: FullscreenChartPayload) => void;
  onEditTransaction?: (tx: Transaction) => void;
  customCategories?: CustomCategoryDef[];
  categoryPrefs?: CategoryCustomizationState;
}

interface SearchChartVisualTheme {
  stageClass: string;
  gridColor: string;
  gridOpacity: number;
  areaTopOpacity: number;
  areaMidOpacity: number;
  strokeWidth: number;
  dotCore: string;
}

function getSearchChartTheme(style: UiStyle): SearchChartVisualTheme {
  if (style === 'gothic') {
    return {
      stageClass:
        'bg-[#190a15] border border-amber-400/35 shadow-[inset_0_1px_0_rgba(250,204,21,0.14)]',
      gridColor: '#d4af37',
      gridOpacity: 0.2,
      areaTopOpacity: 0.24,
      areaMidOpacity: 0.07,
      strokeWidth: 2.8,
      dotCore: '#170914',
    };
  }
  if (style === 'glass') {
    return {
      stageClass: 'bg-slate-900/[0.04] dark:bg-slate-950/60 border border-indigo-400/30',
      gridColor: '#6366f1',
      gridOpacity: 0.16,
      areaTopOpacity: 0.22,
      areaMidOpacity: 0.06,
      strokeWidth: 2.8,
      dotCore: '#ffffff',
    };
  }
  if (style === 'organic') {
    return {
      stageClass:
        'bg-emerald-950/[0.03] dark:bg-emerald-950/35 border border-emerald-700/25 dark:border-emerald-400/25',
      gridColor: '#2e6f40',
      gridOpacity: 0.17,
      areaTopOpacity: 0.22,
      areaMidOpacity: 0.06,
      strokeWidth: 2.8,
      dotCore: '#fcfaf4',
    };
  }
  if (style === 'neomorph') {
    return {
      stageClass: 'bg-slate-900/[0.03] dark:bg-slate-950/45 border border-indigo-400/25',
      gridColor: '#6366f1',
      gridOpacity: 0.15,
      areaTopOpacity: 0.22,
      areaMidOpacity: 0.06,
      strokeWidth: 2.8,
      dotCore: '#ffffff',
    };
  }
  if (style === 'minimal') {
    return {
      stageClass: 'bg-slate-900/[0.025] dark:bg-slate-950/45 border border-blue-500/20',
      gridColor: '#2563eb',
      gridOpacity: 0.15,
      areaTopOpacity: 0.2,
      areaMidOpacity: 0.05,
      strokeWidth: 2.6,
      dotCore: '#ffffff',
    };
  }
  return {
    stageClass:
      'bg-slate-900/[0.035] dark:bg-slate-950/50 border border-indigo-500/20 dark:border-indigo-400/25',
    gridColor: '#6366f1',
    gridOpacity: 0.16,
    areaTopOpacity: 0.22,
    areaMidOpacity: 0.06,
    strokeWidth: 2.8,
    dotCore: '#ffffff',
  };
}

function pluralizeRecords(n: number, lang: LangCode): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (lang === 'en') return n === 1 ? 'record' : 'records';
  if (lang === 'uk') {
    if (mod10 === 1 && mod100 !== 11) return 'запис';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'записи';
    return 'записів';
  }
  if (mod10 === 1 && mod100 !== 11) return 'запись';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'записи';
  return 'записей';
}

function formatShortDate(iso: string): string {
  if (!iso || iso.length < 10) return iso;
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}.${m}.${y.slice(2)}`;
}

function splitCategoryDisplay(full: string): { emoji: string; label: string } {
  const trimmed = String(full || '').trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length > 1) {
    return { emoji: parts[0], label: parts.slice(1).join(' ') };
  }
  return { emoji: '💳', label: trimmed };
}

interface SearchDisplaySeries {
  id: string;
  name: string;
  color: string;
  values: number[];
  total: number;
  count?: number;
  sharePct?: number;
  isTotal?: boolean;
}

const INITIAL_TX_LIMIT = 20;

export const AnalyticsSearchView = React.memo(function AnalyticsSearchView({
  report,
  lang,
  uiStyle,
  displayCurrency,
  rates,
  periodLabel,
  isAllTime,
  onChangeGrouping,
  showChartNumbers,
  onToggleChartNumbers,
  onOpenCalendar,
  onSelectAllTime,
  onSwitchTxType,
  onOpenFullscreen,
  onEditTransaction,
  customCategories = [],
  categoryPrefs,
}: AnalyticsSearchViewProps) {
  const dict = I18N[lang] || I18N.ru;
  const [focusedSeriesId, setFocusedSeriesId] = useState<string | null>(null);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [selectedBucketIdx, setSelectedBucketIdx] = useState<number | null>(null);
  const [showAllTxs, setShowAllTxs] = useState(false);
  const [containerW, setContainerW] = useState<number>(280);
  const [anim, setAnim] = useState<{ raw: number; ease: number }>({ raw: 0, ease: 0 });
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const yAxisScrollRef = useRef<HTMLDivElement | null>(null);

  // Reset transient focus/exclusions/selection when query, type, or grouping changes
  useEffect(() => {
    setFocusedSeriesId(null);
    setExcludedIds([]);
    setMoreOpen(false);
    setSelectedBucketIdx(null);
    setShowAllTxs(false);
  }, [report.trimmedQuery, report.txType, report.effectiveGrouping, periodLabel]);

  // Smooth chart reveal animation (skipped on ultra-dense All-Time charts for instant zero-jank paint)
  const isDenseSearchChart = report.buckets.length > 45;
  useEffect(() => {
    if (isDenseSearchChart) {
      setAnim({ raw: 1, ease: 1 });
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const duration = 420;
    const tick = (now: number) => {
      const raw = Math.min(1, (now - start) / duration);
      setAnim({ raw, ease: easeOutCubic(raw) });
      if (raw < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    setAnim({ raw: 0, ease: 0 });
    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isDenseSearchChart, report.trimmedQuery, report.txType, report.effectiveGrouping, report.entryCount, periodLabel]);

  // Measure horizontal scroll container so SVG fills card width cleanly
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 120) setContainerW(w);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [report.entryCount, report.effectiveGrouping]);

  const accentColor = report.txType === 'income' ? '#059669' : '#e11d48';
  const totalLabel = pickLang(lang, 'Total', 'Всего', 'Разом');
  const oppositeType: TxType = report.txType === 'expense' ? 'income' : 'expense';

  const excludedSet = useMemo(() => new Set(excludedIds), [excludedIds]);

  const allSubDisplay = useMemo<SearchDisplaySeries[]>(
    () =>
      report.subSeries.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        values: s.values,
        total: s.totalUAH,
        count: s.count,
        sharePct: s.sharePct,
      })),
    [report.subSeries]
  );

  const hasMultipleSubs = allSubDisplay.length >= 2;

  const totalSeries = useMemo<SearchDisplaySeries | null>(() => {
    if (report.buckets.length === 0) return null;
    if (hasMultipleSubs) {
      const built = buildTotalSeries(allSubDisplay, totalLabel, excludedIds);
      if (!built) return null;
      return {
        ...built,
        color: accentColor,
      };
    }
    return {
      id: TOTAL_SERIES_ID,
      name: totalLabel,
      color: accentColor,
      values: report.buckets.map((b) => b.valueUAH),
      total: report.periodTotalUAH,
      isTotal: true,
    };
  }, [hasMultipleSubs, allSubDisplay, totalLabel, excludedIds, accentColor, report.buckets, report.periodTotalUAH]);

  // Chart series: when 1 sub-indicator, show clean single Total line; when 2+, show Total + top visible sub-indicators
  const chartSeries = useMemo<SearchDisplaySeries[]>(() => {
    if (!totalSeries) return [];
    if (!hasMultipleSubs) return [totalSeries];
    const baseSubs = allSubDisplay.slice(0, MAX_VISIBLE_DRILL_SERIES);
    const focusedExtra =
      focusedSeriesId &&
      focusedSeriesId !== TOTAL_SERIES_ID &&
      !baseSubs.some((s) => s.id === focusedSeriesId)
        ? allSubDisplay.find((s) => s.id === focusedSeriesId)
        : null;
    const subs = focusedExtra ? [...baseSubs, focusedExtra] : baseSubs;
    return [totalSeries, ...subs];
  }, [totalSeries, hasMultipleSubs, allSubDisplay, focusedSeriesId]);

  const visibleChartSeries = useMemo(
    () => chartSeries.filter((s) => !excludedSet.has(s.id)),
    [chartSeries, excludedSet]
  );

  const activeFocusId =
    focusedSeriesId && !excludedSet.has(focusedSeriesId) ? focusedSeriesId : null;

  // Dynamic totals reflecting any user-excluded indicators
  const activeDisplayTotalUAH = useMemo(() => {
    if (activeFocusId && activeFocusId !== TOTAL_SERIES_ID) {
      const found = allSubDisplay.find((s) => s.id === activeFocusId);
      if (found) return found.total;
    }
    if (excludedIds.length > 0 && totalSeries) {
      return totalSeries.total;
    }
    return report.periodTotalUAH;
  }, [activeFocusId, allSubDisplay, excludedIds.length, totalSeries, report.periodTotalUAH]);

  // Filter matched transactions list if user clicked a specific bucket or focused a specific indicator
  const filteredTransactions = useMemo(() => {
    let list = report.matchedTransactions;
    if (selectedBucketIdx !== null && report.buckets[selectedBucketIdx]) {
      const idSet = new Set(report.buckets[selectedBucketIdx].txIds);
      list = list.filter((tx) => idSet.has(tx.id));
    }
    if (activeFocusId && activeFocusId !== TOTAL_SERIES_ID) {
      const focused = allSubDisplay.find((s) => s.id === activeFocusId);
      if (focused) {
        const needle = focused.name.toLowerCase();
        list = list.filter((tx) => {
          const title = String(tx.title || '').trim().replace(/\s+/g, ' ').toLowerCase();
          if (title) return title === needle;
          const catFull = getCategoryDisplayName(tx.category, lang);
          const { label } = splitCategoryDisplay(catFull);
          return label.toLowerCase() === needle;
        });
      }
    }
    return list;
  }, [
    report.matchedTransactions,
    report.buckets,
    selectedBucketIdx,
    activeFocusId,
    allSubDisplay,
    lang,
    customCategories,
    categoryPrefs,
  ]);

  const handleToggleExclude = (id: string) => {
    setExcludedIds((prev) => toggleExcludedSeriesId(prev, id));
    if (focusedSeriesId === id) {
      setFocusedSeriesId(null);
    }
  };

  // Empty state when nothing matches in active period + txType
  if (report.entryCount === 0) {
    return (
      <div
        data-testid="analytics-search-empty"
        className="app-surface p-5 text-center space-y-3"
      >
        <div className="text-3xl leading-none">🔎</div>
        <div className="space-y-1">
          <div className="text-sm font-black">
            {pickLang(
              lang,
              `No ${report.txType === 'income' ? 'income' : 'expenses'} found for "${report.trimmedQuery}"`,
              `По запросу «${report.trimmedQuery}» ничего не найдено`,
              `За запитом «${report.trimmedQuery}» нічого не знайдено`
            )}
          </div>
          <div className="text-xs font-semibold text-muted">
            {periodLabel} · {report.txType === 'income' ? dict.incomes : dict.expenses}
          </div>
        </div>

        {(report.allTimeMatchedCount > 0 && !isAllTime) || report.oppositePeriodCount > 0 ? (
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
            {report.allTimeMatchedCount > 0 && !isAllTime && (
              <button
                type="button"
                data-testid="analytics-search-switch-alltime"
                onClick={() => (onSelectAllTime ? onSelectAllTime() : onOpenCalendar())}
                className="w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-extrabold bg-indigo-600 text-white shadow-sm hover:opacity-95 active:scale-98 transition-all cursor-pointer tabular-nums"
              >
                {pickLang(
                  lang,
                  `Show All Time (${report.allTimeMatchedCount} · ${formatMoney(report.allTimeTotalUAH, lang, displayCurrency, rates, false)})`,
                  `Показать за всё время (${report.allTimeMatchedCount} · ${formatMoney(report.allTimeTotalUAH, lang, displayCurrency, rates, false)})`,
                  `Показати за весь час (${report.allTimeMatchedCount} · ${formatMoney(report.allTimeTotalUAH, lang, displayCurrency, rates, false)})`
                )}
              </button>
            )}

            {report.oppositePeriodCount > 0 && (
              <button
                type="button"
                data-testid="analytics-search-switch-type"
                onClick={() => onSwitchTxType(oppositeType)}
                className="w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-extrabold app-subsurface border border-indigo-500/35 hover:opacity-90 active:scale-98 transition-all cursor-pointer tabular-nums"
              >
                {pickLang(
                  lang,
                  `Found ${report.oppositePeriodCount} in ${oppositeType === 'income' ? 'Income' : 'Expenses'} →`,
                  `Найдено ${report.oppositePeriodCount} в «${oppositeType === 'income' ? 'Доходах' : 'Расходах'}» →`,
                  `Знайдено ${report.oppositePeriodCount} у «${oppositeType === 'income' ? 'Доходах' : 'Витратах'}» →`
                )}
              </button>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  const buckets = report.buckets;
  const labels = buckets.map((b) => b.label);
  const dTheme = getSearchChartTheme(uiStyle);
  const maxVal = computeActiveChartMax(visibleChartSeries, activeFocusId);

  const yAxisW = 46;
  const padL = 32;
  const padR = 34;
  const minColW =
    report.effectiveGrouping === 'week'
      ? 76
      : report.effectiveGrouping === 'month'
        ? 68
        : 54;
  const svgW = Math.max(containerW, buckets.length * minColW + padL + padR);
  const svgH = 220;
  const padT = showChartNumbers ? 28 : 22;
  const padB = 34;
  const plotW = Math.max(80, svgW - padL - padR);
  const plotH = Math.max(96, svgH - padT - padB);
  const baseY = padT + plotH;

  const gridSteps = [0, 0.33, 0.66, 1];
  const xFor = (i: number) =>
    buckets.length <= 1 ? padL + plotW / 2 : padL + (i / (buckets.length - 1)) * plotW;
  const yFor = (v: number) => baseY - (Math.max(0, v) / maxVal) * plotH;

  const showAreaFill = visibleChartSeries.length === 1 || Boolean(activeFocusId);
  const revealWidth = Math.max(0, (plotW + 24) * anim.ease);

  const orderedSvgSeries =
    activeFocusId && visibleChartSeries.some((s) => s.id === activeFocusId)
      ? [
          ...visibleChartSeries.filter((s) => s.id !== activeFocusId),
          ...visibleChartSeries.filter((s) => s.id === activeFocusId),
        ]
      : visibleChartSeries;

  const handleOpenFullscreen = () => {
    if (!buckets.length || !totalSeries) return;
    if (!hasMultipleSubs) {
      onOpenFullscreen({
        title: `«${report.trimmedQuery}» · ${report.txType === 'income' ? dict.incomes : dict.expenses}`,
        subtitle: periodLabel,
        mode: 'single-line',
        labels,
        series: [
          {
            id: TOTAL_SERIES_ID,
            name: totalSeries.name,
            color: accentColor,
            values: totalSeries.values,
          },
        ],
        focusedId: null,
      });
      return;
    }
    const fsSubs = allSubDisplay.slice(0, 12);
    const fsTotal = buildTotalSeries(fsSubs, totalLabel, excludedIds);
    const fsSeries: SearchDisplaySeries[] = fsTotal
      ? [{ ...fsTotal, color: accentColor }, ...fsSubs]
      : fsSubs;
    onOpenFullscreen({
      title: `«${report.trimmedQuery}» · ${report.txType === 'income' ? dict.incomes : dict.expenses}`,
      subtitle: periodLabel,
      mode: 'multi-line',
      labels,
      series: fsSeries.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        values: s.values,
        isTotal: s.isTotal,
      })),
      focusedId: activeFocusId,
      initialExcludedIds: excludedIds,
    });
  };

  const selectedBucket =
    selectedBucketIdx !== null && buckets[selectedBucketIdx] ? buckets[selectedBucketIdx] : null;

  const topSubChips = allSubDisplay.slice(0, MAX_VISIBLE_DRILL_SERIES);
  const baseChipList: SearchDisplaySeries[] = totalSeries
    ? [totalSeries, ...topSubChips]
    : topSubChips;
  const topChips = reorderSeriesWithFocus(baseChipList, activeFocusId);
  const overflowItems = allSubDisplay.slice(MAX_VISIBLE_DRILL_SERIES);
  const focusedOverflow =
    overflowItems.find((item) => item.id === activeFocusId) || null;

  const visibleTxs = showAllTxs
    ? filteredTransactions
    : filteredTransactions.slice(0, INITIAL_TX_LIMIT);

  return (
    <div data-testid="analytics-search-view" className="space-y-3">
      <div className="app-surface p-3.5 space-y-3">
        {/* Header: Query title + period context + 123 toggle */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div
              data-testid="analytics-search-title"
              className="font-black text-sm sm:text-base leading-snug break-words"
            >
              «{report.trimmedQuery}»
            </div>
            <div className="text-[11px] font-bold text-muted mt-0.5 leading-snug">
              {report.txType === 'income' ? dict.incomes : dict.expenses} · {periodLabel}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleChartNumbers}
            aria-pressed={showChartNumbers}
            className={`chart-num-toggle shrink-0 ${showChartNumbers ? 'active' : ''}`}
          >
            <Hash className="w-3 h-3" />
            <span>{dict.showValues}</span>
          </button>
        </div>

        {/* Metrics Summary Grid (tabular-nums, 2x2 mobile / 4-col desktop) */}
        <div
          data-testid="analytics-search-metrics"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
        >
          {/* Metric 1: Period Total & Share */}
          <button
            type="button"
            onClick={onOpenCalendar}
            className="app-subsurface p-2.5 text-left hover:border-indigo-400/50 transition-colors min-w-0 cursor-pointer"
          >
            <div className="text-[10px] font-extrabold text-muted flex items-center gap-1 truncate">
              <CalendarIcon className="w-3 h-3 shrink-0 text-indigo-500" />
              <span className="truncate">
                {pickLang(lang, 'Period total', 'За период', 'За період')}
              </span>
            </div>
            <div
              data-testid="analytics-search-total"
              className={`font-black text-sm sm:text-base tabular-nums mt-1 leading-tight break-words ${
                report.txType === 'income'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatAnimatedMoney(activeDisplayTotalUAH, anim.ease, lang, displayCurrency, rates, false)}
            </div>
            <div
              data-testid="analytics-search-share"
              className="text-[10px] font-bold text-muted tabular-nums mt-0.5 truncate"
            >
              {Math.round(report.periodSharePct)}%{' '}
              {pickLang(
                lang,
                report.txType === 'income' ? 'of income' : 'of expenses',
                report.txType === 'income' ? 'от доходов' : 'от расходов',
                report.txType === 'income' ? 'від доходів' : 'від витрат'
              )}
            </div>
          </button>

          {/* Metric 2: Count & Average */}
          <div className="app-subsurface p-2.5 min-w-0">
            <div className="text-[10px] font-extrabold text-muted truncate">
              {pickLang(lang, 'Average · Count', 'Среднее · Кол-во', 'Середнє · К-сть')}
            </div>
            <div
              data-testid="analytics-search-avg"
              className="font-black text-sm sm:text-base tabular-nums mt-1 leading-tight break-words"
            >
              {formatAnimatedMoney(report.averageUAH, anim.ease, lang, displayCurrency, rates, false)}
            </div>
            <div
              data-testid="analytics-search-count"
              className="text-[10px] font-bold text-muted tabular-nums mt-0.5 truncate"
            >
              {report.entryCount} {pluralizeRecords(report.entryCount, lang)}
            </div>
          </div>

          {/* Metric 3: Largest Single Operation */}
          <div className="app-subsurface p-2.5 min-w-0">
            <div className="text-[10px] font-extrabold text-muted truncate">
              {pickLang(lang, 'Max record', 'Максимум', 'Максимум')}
            </div>
            <div
              data-testid="analytics-search-max"
              className="font-black text-sm sm:text-base tabular-nums mt-1 leading-tight break-words"
            >
              {formatAnimatedMoney(report.maxTxAmountUAH, anim.ease, lang, displayCurrency, rates, false)}
            </div>
            <div className="text-[10px] font-bold text-muted tabular-nums mt-0.5 truncate">
              {report.maxTx ? formatShortDate(report.maxTx.date) : '—'}
            </div>
          </div>

          {/* Metric 4: All-Time Total for Same Query */}
          {!isAllTime && onSelectAllTime && report.allTimeMatchedCount > report.entryCount ? (
            <button
              type="button"
              data-testid="analytics-search-alltime-card"
              onClick={onSelectAllTime}
              className="app-subsurface p-2.5 text-left hover:border-indigo-400/50 transition-colors min-w-0 cursor-pointer"
            >
              <div className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-300 truncate">
                {pickLang(lang, 'All time →', 'За всё время →', 'За весь час →')}
              </div>
              <div
                data-testid="analytics-search-alltime"
                className="font-black text-sm sm:text-base tabular-nums mt-1 leading-tight break-words"
              >
                {formatAnimatedMoney(report.allTimeTotalUAH, anim.ease, lang, displayCurrency, rates, false)}
              </div>
              <div className="text-[10px] font-bold text-muted tabular-nums mt-0.5 truncate">
                {report.allTimeMatchedCount} {pluralizeRecords(report.allTimeMatchedCount, lang)}
              </div>
            </button>
          ) : (
            <div data-testid="analytics-search-alltime-card" className="app-subsurface p-2.5 min-w-0">
              <div className="text-[10px] font-extrabold text-muted truncate">
                {pickLang(lang, 'All time', 'За всё время', 'За весь час')}
              </div>
              <div
                data-testid="analytics-search-alltime"
                className="font-black text-sm sm:text-base tabular-nums mt-1 leading-tight break-words"
              >
                {formatAnimatedMoney(report.allTimeTotalUAH, anim.ease, lang, displayCurrency, rates, false)}
              </div>
              <div className="text-[10px] font-bold text-muted tabular-nums mt-0.5 truncate">
                {report.allTimeMatchedCount} {pluralizeRecords(report.allTimeMatchedCount, lang)}
              </div>
            </div>
          )}
        </div>

        {/* Grouping Switcher: По дням / По неделям / По месяцам / По годам */}
        <div
          className="grid grid-cols-4 gap-1.5"
          role="group"
          aria-label={dict.periodMode}
          data-testid="analytics-search-grouping"
        >
          {(
            [
              ['day', dict.groupDay],
              ['week', dict.groupWeek],
              ['month', dict.groupMonth],
              ['year', dict.groupYear],
            ] as Array<[PeriodGrouping, string]>
          ).map(([gKey, gLabel]) => (
            <button
              key={gKey}
              type="button"
              data-testid={`analytics-search-group-${gKey}`}
              onClick={() => onChangeGrouping(gKey)}
              className={`period-group-chip ${report.effectiveGrouping === gKey ? 'active' : ''}`}
            >
              {gLabel}
            </button>
          ))}
        </div>

        {/* Selected point callout (when user taps any point on the chart) */}
        {selectedBucket && (
          <div
            data-testid="analytics-search-point-callout"
            className="app-subsurface px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
          >
            <div className="min-w-0 truncate">
              <span className="font-black">{selectedBucket.fullLabel}</span>
              <span className="text-muted font-bold">
                {' '}· {selectedBucket.count} {pluralizeRecords(selectedBucket.count, lang)} ·{' '}
              </span>
              <span className="font-black tabular-nums">
                {formatMoney(selectedBucket.valueUAH, lang, displayCurrency, rates, false)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedBucketIdx(null)}
              aria-label={pickLang(lang, 'Reset point selection', 'Сбросить выбор точки', 'Скинути вибір точки')}
              className="w-5 h-5 rounded-full flex items-center justify-center text-muted hover:opacity-80 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Dynamic Smooth Linear SVG Chart */}
        <div
          data-testid="analytics-search-chart"
          data-grouping={report.effectiveGrouping}
          className={`rounded-[var(--radius-sub)] p-2 relative overflow-hidden ${dTheme.stageClass}`}
        >
          {/* Floating Fullscreen button */}
          <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
            <button
              type="button"
              data-testid="analytics-search-fullscreen-btn"
              onClick={handleOpenFullscreen}
              aria-label={pickLang(
                lang,
                'Open fullscreen chart',
                'Открыть график на весь экран',
                'Відкрити графік на весь екран'
              )}
              className="w-6 h-6 rounded-lg bg-slate-900/15 dark:bg-white/15 text-current flex items-center justify-center opacity-80 hover:opacity-100 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-stretch h-[220px] w-full">
            {/* Pinned left Y-axis */}
            <div
              ref={yAxisScrollRef}
              className="shrink-0 overflow-hidden select-none"
              style={{ width: yAxisW }}
              aria-hidden="true"
            >
              <svg
                width={yAxisW}
                height={svgH}
                viewBox={`0 0 ${yAxisW} ${svgH}`}
                shapeRendering="geometricPrecision"
                className="block"
              >
                {gridSteps.map((frac) => {
                  const gy = baseY - frac * plotH;
                  const rawDispVal = fromUAH(maxVal * frac, displayCurrency, rates);
                  const tickVal = rawDispVal >= 10 ? Math.round(rawDispVal) : rawDispVal;
                  return (
                    <g key={frac}>
                      <line
                        x1={yAxisW - 4}
                        y1={gy}
                        x2={yAxisW}
                        y2={gy}
                        stroke={dTheme.gridColor}
                        strokeOpacity={frac === 0 ? dTheme.gridOpacity * 1.6 : dTheme.gridOpacity * 1.2}
                        strokeWidth={frac === 0 ? 1.25 : 1}
                      />
                      <text
                        x={yAxisW - 6}
                        y={gy + 3}
                        textAnchor="end"
                        fill="currentColor"
                        fillOpacity="0.82"
                        fontSize="9.5"
                        fontWeight="800"
                      >
                        {frac === 0 ? '0' : formatCompactChartNumber(tickVal, displayCurrency)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Horizontally scrollable linear plot */}
            <div
              ref={scrollRef}
              data-testid="analytics-search-chart-scroll"
              onScroll={(e) => {
                if (yAxisScrollRef.current) {
                  yAxisScrollRef.current.scrollTop = e.currentTarget.scrollTop;
                }
              }}
              className="chart-scroll-area flex-1 min-w-0 h-full"
            >
              <svg
                data-testid="analytics-search-chart-svg"
                width={svgW}
                height={svgH}
                viewBox={`0 0 ${svgW} ${svgH}`}
                shapeRendering="geometricPrecision"
                className="block select-none"
              >
                <defs>
                  <clipPath id="search-plot-reveal">
                    <rect x={padL - 12} y={0} width={revealWidth} height={baseY + 12} />
                  </clipPath>
                  {chartSeries.map((s) => (
                    <linearGradient
                      key={s.id}
                      id={`srch-grad-${s.id.replace(/[^a-z0-9]/gi, '_')}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor={s.color} stopOpacity={dTheme.areaTopOpacity} />
                      <stop offset="58%" stopColor={s.color} stopOpacity={dTheme.areaMidOpacity} />
                      <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                    </linearGradient>
                  ))}
                </defs>

                {/* Vertical guide lines */}
                {buckets.map((b, idx) => (
                  <line
                    key={`sv-${b.key}`}
                    x1={xFor(idx)}
                    y1={padT}
                    x2={xFor(idx)}
                    y2={baseY}
                    stroke={selectedBucketIdx === idx ? accentColor : dTheme.gridColor}
                    strokeOpacity={selectedBucketIdx === idx ? 0.5 : dTheme.gridOpacity * 0.45}
                    strokeWidth={selectedBucketIdx === idx ? 1.5 : 1}
                    strokeDasharray={selectedBucketIdx === idx ? '3 3' : undefined}
                  />
                ))}

                {/* Horizontal dashed gridlines */}
                {gridSteps.map((frac) => {
                  const gy = baseY - frac * plotH;
                  return (
                    <line
                      key={frac}
                      x1={0}
                      y1={gy}
                      x2={svgW - 6}
                      y2={gy}
                      stroke={dTheme.gridColor}
                      strokeOpacity={frac === 0 ? dTheme.gridOpacity * 1.5 : dTheme.gridOpacity}
                      strokeWidth={frac === 0 ? 1.25 : 1}
                      strokeDasharray={frac === 0 ? undefined : '4 4'}
                    />
                  );
                })}

                {/* X-axis tick labels */}
                {buckets.map((b, idx) => (
                  <text
                    key={`sl-${b.key}`}
                    x={xFor(idx)}
                    y={baseY + 20}
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity={selectedBucketIdx === idx ? 1 : 0.84}
                    fontSize="9.5"
                    fontWeight={selectedBucketIdx === idx ? '900' : '800'}
                  >
                    {b.label}
                  </text>
                ))}

                {visibleChartSeries.length === 0 ? (
                  <text
                    x={padL + plotW / 2}
                    y={padT + plotH / 2}
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity="0.6"
                    fontSize="12"
                    fontWeight="700"
                  >
                    {pickLang(
                      lang,
                      'All indicators are hidden',
                      'Все показатели скрыты',
                      'Усі показники приховані'
                    )}
                  </text>
                ) : (
                  <g clipPath="url(#search-plot-reveal)">
                    {orderedSvgSeries.map((s, sIdx) => {
                      const isFocused = activeFocusId === s.id;
                      const isDimmed = Boolean(activeFocusId && !isFocused);
                      const isTotalLine = Boolean(s.isTotal && hasMultipleSubs);
                      const singleBucketSpread =
                        buckets.length === 1 && visibleChartSeries.length > 1
                          ? (sIdx - (visibleChartSeries.length - 1) / 2) *
                            Math.min(34, plotW / Math.max(2, visibleChartSeries.length + 1))
                          : 0;
                      const pts = s.values.map((v, i) => ({
                        x: xFor(i) + singleBucketSpread,
                        y: yFor(v),
                        valUAH: v,
                      }));
                      const pathD = buildSmoothLinePath(pts, baseY);
                      const areaD =
                        pts.length >= 2
                          ? `${pathD} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
                          : '';
                      const gradId = `srch-grad-${s.id.replace(/[^a-z0-9]/gi, '_')}`;
                      const peakVal = Math.max(...s.values);

                      return (
                        <g
                          key={s.id}
                          data-search-series-line={s.id}
                          style={{
                            opacity: isDimmed ? 0.14 : 1,
                            transition: 'opacity 0.22s ease',
                          }}
                        >
                          {pts.length === 1 && pts[0].valUAH > 0 && (
                            <line
                              x1={pts[0].x}
                              y1={baseY}
                              x2={pts[0].x}
                              y2={baseY - (baseY - pts[0].y) * anim.ease}
                              stroke={s.color}
                              strokeWidth={isFocused ? 5 : 4}
                              strokeDasharray={isTotalLine ? '6 4' : undefined}
                              strokeLinecap="round"
                            />
                          )}
                          {areaD && showAreaFill && (!activeFocusId || isFocused) && (
                            <path
                              d={areaD}
                              fill={`url(#${gradId})`}
                              style={{ opacity: anim.ease * 0.9 }}
                            />
                          )}
                          {pts.length >= 2 && (
                            <path
                              d={pathD}
                              fill="none"
                              stroke={s.color}
                              strokeWidth={
                                isFocused
                                  ? dTheme.strokeWidth + 0.8
                                  : isTotalLine
                                    ? dTheme.strokeWidth + 0.3
                                    : dTheme.strokeWidth
                              }
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeDasharray={isTotalLine ? '7 4' : undefined}
                            />
                          )}
                          {pts.map((pt, pIdx) => {
                            const isPeak = peakVal > 0 && pt.valUAH === peakVal;
                            const isSelectedPt = selectedBucketIdx === pIdx;
                            const dotY =
                              pts.length === 1 ? baseY - (baseY - pt.y) * anim.ease : pt.y;
                            return (
                              <g key={pIdx}>
                                <circle
                                  cx={pt.x}
                                  cy={dotY}
                                  r={isSelectedPt ? 5.2 : isFocused ? 4.6 : isPeak ? 4.1 : 3.4}
                                  fill={isSelectedPt ? s.color : dTheme.dotCore}
                                  stroke={s.color}
                                  strokeWidth={2.3}
                                />
                                {showChartNumbers && pt.valUAH > 0 && !isDimmed && (
                                  <text
                                    x={pt.x}
                                    y={Math.max(12, dotY - 9)}
                                    textAnchor="middle"
                                    fill="currentColor"
                                    fontSize="9.5"
                                    fontWeight="800"
                                  >
                                    {formatAnimatedCompactChartNumber(
                                      pt.valUAH,
                                      anim.ease,
                                      displayCurrency,
                                      rates
                                    )}
                                  </text>
                                )}
                              </g>
                            );
                          })}
                        </g>
                      );
                    })}
                  </g>
                )}

                {/* Interactive transparent hit columns for tapping any date/month point */}
                {buckets.map((b, idx) => {
                  const colW = buckets.length <= 1 ? plotW : plotW / Math.max(1, buckets.length - 1);
                  const rx = Math.max(0, xFor(idx) - colW / 2);
                  return (
                    <rect
                      key={`hit-${b.key}`}
                      x={rx}
                      y={padT}
                      width={Math.min(colW, svgW - rx)}
                      height={plotH + padB}
                      fill="transparent"
                      className="cursor-pointer"
                      onClick={() =>
                        setSelectedBucketIdx((prev) => (prev === idx ? null : idx))
                      }
                    />
                  );
                })}
              </svg>
            </div>
          </div>
        </div>

        {/* Interactive Matched Indicators (shown when 2+ distinct indicators/comments matched) */}
        {hasMultipleSubs && (
          <div className="space-y-2" data-testid="analytics-search-indicators">
            <div className="flex flex-wrap items-center gap-1.5">
              {focusedOverflow && (
                <div
                  key={focusedOverflow.id}
                  className="inline-flex items-stretch max-w-full rounded-2xl text-xs font-extrabold border bg-indigo-600 text-white border-indigo-500 shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => setFocusedSeriesId(null)}
                    className="flex items-center gap-1.5 pl-2.5 pr-2 py-1.5 min-w-0 text-left cursor-pointer"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: focusedOverflow.color }}
                    />
                    <span className="whitespace-normal break-words leading-tight">
                      {focusedOverflow.name}
                    </span>
                    <span className="tabular-nums opacity-90 shrink-0">
                      {formatAnimatedMoney(focusedOverflow.total, anim.ease, lang, displayCurrency, rates, false)}
                    </span>
                  </button>
                </div>
              )}

              {topChips.map((s) => {
                const isExcluded = excludedSet.has(s.id);
                const active = !isExcluded && activeFocusId === s.id;
                const dimmed = Boolean(activeFocusId && !active && !isExcluded);
                const isTotalItem = Boolean(s.isTotal);

                return (
                  <div
                    key={s.id}
                    data-testid={`analytics-search-chip-${s.id}`}
                    className={`inline-flex items-stretch max-w-full rounded-2xl text-xs font-extrabold border transition-all ${
                      isExcluded
                        ? 'app-subsurface opacity-55 border-dashed border-slate-400/50 dark:border-slate-500/50'
                        : active
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                          : dimmed
                            ? 'app-subsurface opacity-50'
                            : isTotalItem
                              ? 'app-subsurface border-indigo-500/40 hover:opacity-95'
                              : 'app-subsurface hover:opacity-90'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isExcluded) {
                          handleToggleExclude(s.id);
                          return;
                        }
                        setFocusedSeriesId((prev) => (prev === s.id ? null : s.id));
                      }}
                      className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 min-w-0 text-left cursor-pointer"
                    >
                      {isTotalItem ? (
                        <span
                          className="w-3.5 h-0 border-t-2 border-dashed shrink-0"
                          style={{ borderColor: active ? '#ffffff' : s.color }}
                        />
                      ) : (
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: s.color }}
                        />
                      )}
                      <span
                        className={`whitespace-normal break-words leading-tight ${
                          isExcluded ? 'line-through' : ''
                        }`}
                      >
                        {s.name}
                      </span>
                      <span className="tabular-nums opacity-85 shrink-0">
                        {formatAnimatedMoney(s.total, anim.ease, lang, displayCurrency, rates, false)}
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={isExcluded}
                      aria-label={
                        isExcluded
                          ? pickLang(lang, `Show ${s.name}`, `Показать ${s.name}`, `Показати ${s.name}`)
                          : pickLang(lang, `Hide ${s.name}`, `Скрыть ${s.name}`, `Приховати ${s.name}`)
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleExclude(s.id);
                      }}
                      className={`px-2 py-1.5 flex items-center justify-center shrink-0 border-l transition-colors cursor-pointer rounded-r-2xl ${
                        active
                          ? 'border-white/25 hover:bg-white/15 text-white'
                          : 'border-slate-400/20 hover:bg-indigo-500/10 text-muted hover:text-current'
                      }`}
                    >
                      {isExcluded ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                );
              })}

              {excludedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setExcludedIds([])}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-2xl text-xs font-black border border-sky-500/40 bg-sky-500/12 text-sky-600 dark:text-sky-300 hover:bg-sky-500/20 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{pickLang(lang, 'Show all', 'Показать все', 'Показати всі')}</span>
                </button>
              )}

              {overflowItems.length > 0 && (
                <button
                  type="button"
                  aria-expanded={moreOpen}
                  onClick={() => setMoreOpen((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-2xl text-xs font-black border border-indigo-500/35 app-subsurface text-indigo-600 dark:text-indigo-300 hover:opacity-90 cursor-pointer"
                >
                  <span>
                    {pickLang(
                      lang,
                      `More (${overflowItems.length})`,
                      `Ещё (${overflowItems.length})`,
                      `Ще (${overflowItems.length})`
                    )}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
                </button>
              )}
            </div>

            {overflowItems.length > 0 && moreOpen && (
              <div className="app-subsurface rounded-2xl p-2 border border-indigo-500/25 max-h-52 overflow-y-auto overscroll-contain space-y-1">
                {overflowItems.map((s) => {
                  const isExcluded = excludedSet.has(s.id);
                  const active = !isExcluded && activeFocusId === s.id;
                  return (
                    <div
                      key={s.id}
                      className={`w-full flex items-center justify-between gap-1.5 rounded-xl transition-colors ${
                        isExcluded
                          ? 'opacity-55'
                          : active
                            ? 'bg-indigo-600 text-white'
                            : 'hover:bg-indigo-500/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (isExcluded) {
                            handleToggleExclude(s.id);
                            return;
                          }
                          setFocusedSeriesId((prev) => (prev === s.id ? null : s.id));
                          setMoreOpen(false);
                        }}
                        className="flex-1 flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-extrabold text-left min-w-0 cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className={`whitespace-normal break-words leading-tight ${isExcluded ? 'line-through' : ''}`}>
                            {s.name}
                          </span>
                        </span>
                        <span className="tabular-nums shrink-0 opacity-90">
                          {formatMoney(s.total, lang, displayCurrency, rates, false)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleExclude(s.id)}
                        className="p-1.5 mr-1 rounded-lg hover:bg-indigo-500/15 shrink-0 cursor-pointer"
                        aria-label={
                          isExcluded
                            ? pickLang(lang, `Show ${s.name}`, `Показать ${s.name}`, `Показати ${s.name}`)
                            : pickLang(lang, `Hide ${s.name}`, `Скрыть ${s.name}`, `Приховати ${s.name}`)
                        }
                      >
                        {isExcluded ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Matched Operations List (all pulled records contributing to the chart) */}
      <div className="app-surface p-3.5 space-y-2" data-testid="analytics-search-tx-list">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-black">
            {pickLang(lang, 'Matched operations', 'Найденные операции', 'Знайдені операції')}
          </div>
          <div className="text-[11px] font-bold text-muted tabular-nums">
            {filteredTransactions.length} {pluralizeRecords(filteredTransactions.length, lang)}
          </div>
        </div>

        <div className="space-y-1.5">
          {visibleTxs.map((tx) => {
            const catFull = getCategoryDisplayName(tx.category, lang);
            const { emoji, label: catLabel } = splitCategoryDisplay(catFull);
            const primaryTitle = String(tx.title || '').trim() || catLabel;
            const amountUAH = txAmountUAH(tx, rates);

            return (
              <button
                key={tx.id}
                type="button"
                data-testid={`analytics-search-tx-row-${tx.id}`}
                onClick={() => onEditTransaction?.(tx)}
                disabled={!onEditTransaction}
                className="w-full app-subsurface px-3 py-2 flex items-center justify-between gap-2.5 text-left hover:border-indigo-400/45 transition-colors cursor-pointer disabled:cursor-default"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-base shrink-0 leading-none">{emoji}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold leading-snug break-words">
                      {primaryTitle}
                    </div>
                    <div className="text-[10px] font-bold text-muted truncate mt-0.5 tabular-nums">
                      {formatShortDate(tx.date)} · {catLabel}
                    </div>
                  </div>
                </div>
                <div
                  className={`text-xs font-black tabular-nums shrink-0 ${
                    tx.type === 'income'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {tx.type === 'income' ? '+' : '−'}
                  {formatMoney(amountUAH, lang, displayCurrency, rates, false)}
                </div>
              </button>
            );
          })}
        </div>

        {filteredTransactions.length > INITIAL_TX_LIMIT && (
          <button
            type="button"
            onClick={() => setShowAllTxs((v) => !v)}
            className="w-full py-2 rounded-xl text-xs font-extrabold app-subsurface text-indigo-600 dark:text-indigo-300 hover:opacity-90 cursor-pointer"
          >
            {showAllTxs
              ? pickLang(lang, 'Show less', 'Свернуть список', 'Згорнути список')
              : pickLang(
                  lang,
                  `Show all (${filteredTransactions.length})`,
                  `Показать все (${filteredTransactions.length})`,
                  `Показати всі (${filteredTransactions.length})`
                )}
          </button>
        )}
      </div>
    </div>
  );
});
