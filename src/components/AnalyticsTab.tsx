import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Calendar as CalendarIcon, ChevronDown, Eye, EyeOff, Hash, Maximize2, RotateCcw } from 'lucide-react';
import {
  extractCategoryEmojiAndText,
  I18N,
  UTILITIES_CATEGORY_ID,
  pickLang,
} from '../data/constants';
import type {
  AnalyticsDrillState,
  AnalyticsMode,
  ChartStyle,
  CurrencyCode,
  ExchangeRates,
  FullscreenChartPayload,
  LangCode,
  PeriodGrouping,
  Transaction,
  TxType,
  UiStyle,
  UtilityPayerFilter,
  UtilityRecord,
} from '../types';
import {
  buildDrilldownData,
  buildSmoothLinePath,
  groupTransactionsByPeriod,
  MAX_VISIBLE_DRILL_SERIES,
} from '../utils/analyticsMath';
import {
  TOTAL_SERIES_ID,
  buildTotalSeries,
  computeActiveChartMax,
  computeChartScrollTarget,
  computeVisiblePeriodMax,
  reorderSeriesWithFocus,
  toggleExcludedSeriesId,
} from '../utils/chartFocus';
import { formatCompactChartNumber, formatMoney, fromUAH, txAmountUAH } from '../utils/currency';
import { getCategoryColor, type CategoryCustomizationState, type CustomCategoryDef } from '../utils/customCategories';
import {
  isUtilityCategory,
  toSyntheticUtilityTransactions,
  utilityAmountUAH,
} from '../utils/utilities';

export interface AnalyticsTabProps {
  lang: LangCode;
  uiStyle: UiStyle;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  allTransactions: Transaction[];
  periodTransactions: Transaction[];
  allUtilities?: UtilityRecord[];
  periodUtilities?: UtilityRecord[];
  periodLabel: string;
  activeYear: number;
  activeMonth: number;
  activeRangeStart: string | null;
  activeRangeEnd: string | null;
  isAllTime: boolean;
  customCategories?: CustomCategoryDef[];
  categoryPrefs?: CategoryCustomizationState;
  onOpenCalendar: () => void;
  onOpenFullscreen: (payload: FullscreenChartPayload) => void;
  showChartNumbers: boolean;
  onToggleChartNumbers: () => void;
  initialDrillRequest?: {
    category: string;
    type: TxType;
    payerFilter?: UtilityPayerFilter;
    nonce: number;
  } | null;
  onConsumeDrillRequest?: () => void;
  closeDrillSignal?: number;
  onDrillActiveChange?: (active: boolean) => void;
}

interface DrillVisualTheme {
  stageClass: string;
  gridColor: string;
  gridOpacity: number;
  areaTopOpacity: number;
  areaMidOpacity: number;
  strokeWidth: number;
  dotCore: string;
}

function getDrillVisualTheme(style: UiStyle): DrillVisualTheme {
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
      stageClass:
        'bg-slate-900/[0.04] dark:bg-slate-950/60 border border-indigo-400/30',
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
      stageClass:
        'bg-slate-900/[0.03] dark:bg-slate-950/45 border border-indigo-400/25',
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
      stageClass:
        'bg-slate-900/[0.025] dark:bg-slate-950/45 border border-blue-500/20',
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

export const AnalyticsTab = React.memo(function AnalyticsTab({
  lang,
  uiStyle,
  displayCurrency,
  rates,
  allTransactions,
  periodTransactions,
  allUtilities = [],
  periodUtilities = [],
  periodLabel,
  activeYear,
  activeMonth,
  activeRangeStart,
  activeRangeEnd,
  isAllTime,
  customCategories = [],
  categoryPrefs,
  onOpenCalendar,
  onOpenFullscreen,
  showChartNumbers,
  onToggleChartNumbers,
  initialDrillRequest = null,
  onConsumeDrillRequest,
  closeDrillSignal,
  onDrillActiveChange,
}: AnalyticsTabProps) {
  const dict = I18N[lang] || I18N.ru;
  const [txType, setTxType] = useState<TxType>('expense');
  const [mode, setMode] = useState<AnalyticsMode>('categories');
  const [grouping, setGrouping] = useState<PeriodGrouping>('day');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('bars');
  const [drill, setDrill] = useState<AnalyticsDrillState | null>(null);
  const [drillPayerFilter, setDrillPayerFilter] = useState<UtilityPayerFilter>('all');
  const pendingPayerFilterRef = useRef<UtilityPayerFilter | null>(null);
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [anim, setAnim] = useState<{ raw: number; ease: number }>({ raw: 1, ease: 1 });

  // Measure actual scroll container widths so charts fill 100% of available card width with zero letterboxing
  const drillScrollRef = useRef<HTMLDivElement | null>(null);
  const periodScrollRef = useRef<HTMLDivElement | null>(null);
  const savedDrillScrollRef = useRef<number | null>(null);
  const prevDrillFocusRef = useRef<string | null>(null);
  const [drillContainerW, setDrillContainerW] = useState<number>(332);
  const [periodContainerW, setPeriodContainerW] = useState<number>(332);

  useEffect(() => {
    if (closeDrillSignal && closeDrillSignal > 0) {
      setDrill(null);
    }
  }, [closeDrillSignal]);

  useEffect(() => {
    onDrillActiveChange?.(Boolean(drill));
  }, [drill, onDrillActiveChange]);

  useEffect(() => {
    const el = drill ? drillScrollRef.current : periodScrollRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 120) {
        if (drill) setDrillContainerW(w);
        else setPeriodContainerW(w);
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [drill, mode, chartStyle]);

  // Handle 1-tap jump from Utilities tab ("📊 Графики →") straight into 💡 Коммуналка drilldown
  useEffect(() => {
    if (!initialDrillRequest) return;
    setTxType(initialDrillRequest.type);
    setMode('categories');
    pendingPayerFilterRef.current = initialDrillRequest.payerFilter ?? 'all';
    setDrill({
      category: initialDrillRequest.category,
      type: initialDrillRequest.type,
      focus: null,
    });
    onConsumeDrillRequest?.();
  }, [initialDrillRequest?.nonce]);

  const hasAnyRelativesUtilities = allUtilities.length > 0;
  // Always include relatives' utilities in Expenses so totals match the full utilities breakdown shown inline
  const combineRelativesNow = txType === 'expense' && hasAnyRelativesUtilities;

  const syntheticAllUtilities = useMemo(
    () => (hasAnyRelativesUtilities ? toSyntheticUtilityTransactions(allUtilities, rates) : []),
    [hasAnyRelativesUtilities, allUtilities, rates]
  );
  const syntheticPeriodUtilities = useMemo(
    () => (periodUtilities.length > 0 ? toSyntheticUtilityTransactions(periodUtilities, rates) : []),
    [periodUtilities, rates]
  );

  // Split totals for 💡 Коммуналка in the active period (My part vs Relatives' part)
  const utilitiesPeriodSplit = useMemo(() => {
    let mineUAH = 0;
    for (let i = 0; i < periodTransactions.length; i += 1) {
      const tx = periodTransactions[i];
      if (tx.type === 'expense' && isUtilityCategory(tx.category)) {
        mineUAH += txAmountUAH(tx, rates);
      }
    }
    let relativesUAH = 0;
    for (let i = 0; i < periodUtilities.length; i += 1) {
      relativesUAH += utilityAmountUAH(periodUtilities[i], rates);
    }
    return {
      mineUAH,
      relativesUAH,
      totalUAH: mineUAH + relativesUAH,
    };
  }, [periodTransactions, periodUtilities, rates]);

  const effectiveAllTx = useMemo(
    () => (combineRelativesNow ? [...allTransactions, ...syntheticAllUtilities] : allTransactions),
    [combineRelativesNow, allTransactions, syntheticAllUtilities]
  );
  const effectivePeriodTx = useMemo(
    () =>
      combineRelativesNow
        ? [...periodTransactions, ...syntheticPeriodUtilities]
        : periodTransactions,
    [combineRelativesNow, periodTransactions, syntheticPeriodUtilities]
  );

  const typePeriodTx = useMemo(
    () => effectivePeriodTx.filter((tx) => tx.type === txType),
    [effectivePeriodTx, txType]
  );

  // Auto-switch grouping from "day" to "month" when All Time spans many days to prevent massive SVG lag
  useEffect(() => {
    if (!isAllTime || grouping !== 'day') return;
    if (typePeriodTx.length > 60) {
      setGrouping('month');
    }
  }, [isAllTime, grouping, typePeriodTx.length]);

  const isDrillOpen = Boolean(drill);

  // Reset drill-specific sub-controls whenever drill target changes or closes
  useEffect(() => {
    setMoreDropdownOpen(false);
    savedDrillScrollRef.current = null;
    prevDrillFocusRef.current = null;
    if (pendingPayerFilterRef.current) {
      setDrillPayerFilter(pendingPayerFilterRef.current);
      pendingPayerFilterRef.current = null;
    } else {
      setDrillPayerFilter('all');
    }
  }, [drill?.category, drill?.type, isDrillOpen, periodLabel]);

  // Ephemeral indicator exclusions always reset when exiting drilldown or changing slice/period
  useEffect(() => {
    setExcludedIds([]);
  }, [drill?.category, drill?.type, isDrillOpen, periodLabel, drillPayerFilter]);

  const totalTypeUAH = useMemo(
    () => typePeriodTx.reduce((acc, tx) => acc + txAmountUAH(tx, rates), 0),
    [typePeriodTx, rates]
  );

  // Category breakdown (O(N) single pass — merges My + Relatives into 💡 Коммуналка when Full Picture is on!)
  const categoryRows = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < typePeriodTx.length; i += 1) {
      const tx = typePeriodTx[i];
      const catKey =
        txType === 'expense' && isUtilityCategory(tx.category) ? UTILITIES_CATEGORY_ID : tx.category;
      map.set(catKey, (map.get(catKey) || 0) + txAmountUAH(tx, rates));
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([catId, amountUAH]) => {
        const { emoji, label } = extractCategoryEmojiAndText(catId, lang);
        return {
          catId,
          emoji,
          label,
          color: getCategoryColor(catId, txType, customCategories, categoryPrefs),
          amountUAH,
          pct: totalTypeUAH > 0 ? (amountUAH / totalTypeUAH) * 100 : 0,
          canDrill: amountUAH > 0,
          isUtilitiesCat: txType === 'expense' && isUtilityCategory(catId),
        };
      });
  }, [typePeriodTx, txType, rates, lang, totalTypeUAH, customCategories, categoryPrefs]);

  // All-incomes breakdown availability strictly for the selected calendar period
  const canDrillAllIncomes = useMemo(() => {
    if (txType !== 'income') return false;
    return typePeriodTx.length > 0;
  }, [txType, typePeriodTx]);

  // Period buckets (Stage 7: day / week / month / year)
  const periodBuckets = useMemo(
    () => groupTransactionsByPeriod(typePeriodTx, grouping, lang, rates),
    [typePeriodTx, grouping, lang, rates]
  );

  // Instant render on heavy datasets; smooth 420ms animation on compact views
  useEffect(() => {
    if (typePeriodTx.length > 300 || periodBuckets.length > 45 || isAllTime) {
      setAnim({ raw: 1, ease: 1 });
      return;
    }
    let rafId = 0;
    const duration = 420;
    const t0 = performance.now();
    let lastCommit = 0;
    setAnim({ raw: 0.16, ease: 0.36 });

    const tick = (now: number) => {
      const raw = Math.min(1, Math.max(0, (now - t0) / duration));
      if (raw >= 1 || now - lastCommit >= 32) {
        lastCommit = now;
        const ease = 1 - Math.pow(1 - raw, 3);
        setAnim({ raw, ease });
      }
      if (raw < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [txType, mode, grouping, chartStyle, drill?.category, drill?.type, drill?.focus, periodLabel, isAllTime, typePeriodTx.length, periodBuckets.length]);

  // Drilldown series (Stage 6 + hybrid Utilities All / Mine / Relatives switcher!)
  const isUtilitiesDrill = Boolean(
    drill && drill.type === 'expense' && drill.category && isUtilityCategory(drill.category)
  );

  const drillSourceAllTx = useMemo(() => {
    if (!isUtilitiesDrill) return effectiveAllTx;
    const normalizedMine = allTransactions.map((tx) =>
      tx.type === 'expense' && isUtilityCategory(tx.category)
        ? { ...tx, category: UTILITIES_CATEGORY_ID }
        : tx
    );
    if (drillPayerFilter === 'mine') return normalizedMine;
    if (drillPayerFilter === 'relatives') {
      return [
        ...normalizedMine.filter((tx) => !(tx.type === 'expense' && tx.category === UTILITIES_CATEGORY_ID)),
        ...syntheticAllUtilities,
      ];
    }
    return [...normalizedMine, ...syntheticAllUtilities];
  }, [isUtilitiesDrill, effectiveAllTx, allTransactions, syntheticAllUtilities, drillPayerFilter]);

  const drillSourcePeriodTx = useMemo(() => {
    if (!isUtilitiesDrill) return effectivePeriodTx;
    const normalizedMine = periodTransactions.map((tx) =>
      tx.type === 'expense' && isUtilityCategory(tx.category)
        ? { ...tx, category: UTILITIES_CATEGORY_ID }
        : tx
    );
    if (drillPayerFilter === 'mine') return normalizedMine;
    if (drillPayerFilter === 'relatives') {
      return [
        ...normalizedMine.filter((tx) => !(tx.type === 'expense' && tx.category === UTILITIES_CATEGORY_ID)),
        ...syntheticPeriodUtilities,
      ];
    }
    return [...normalizedMine, ...syntheticPeriodUtilities];
  }, [
    isUtilitiesDrill,
    effectivePeriodTx,
    periodTransactions,
    syntheticPeriodUtilities,
    drillPayerFilter,
  ]);

  const drillData = useMemo(() => {
    if (!drill) return null;
    return buildDrilldownData(
      drillSourceAllTx,
      drillSourcePeriodTx,
      drill.category,
      drill.type,
      drill.focus,
      lang,
      rates,
      activeYear,
      activeMonth,
      activeRangeStart,
      activeRangeEnd,
      isAllTime
    );
  }, [
    drill,
    drillSourceAllTx,
    drillSourcePeriodTx,
    lang,
    rates,
    activeYear,
    activeMonth,
    activeRangeStart,
    activeRangeEnd,
    isAllTime,
  ]);

  const accentColor = txType === 'income' ? '#10b981' : '#6366f1';

  // Auto-scroll drilldown chart horizontally if the focused line's active data is outside the visible screen,
  // and restore the exact previous scroll position as soon as focus is cleared.
  useEffect(() => {
    const scroller = drillScrollRef.current;
    const focusId = drill?.focus ?? null;
    const prevFocus = prevDrillFocusRef.current;
    prevDrillFocusRef.current = focusId;
    if (!scroller || !drillData) return;

    if (focusId) {
      if (prevFocus === null) {
        savedDrillScrollRef.current = scroller.scrollLeft;
      }
      const totalLabel = pickLang(lang, 'Total', 'Всего', 'Разом');
      const totalSeriesForScroll = buildTotalSeries(drillData.allSeries, totalLabel, excludedIds);
      const targetSeries =
        focusId === TOTAL_SERIES_ID
          ? totalSeriesForScroll
          : drillData.series.find((s) => s.id === focusId);
      if (!targetSeries) return;
      const mCount = drillData.monthLabels.length;
      const minColW = 58;
      const padL = 42;
      const padR = 32;
      const svgW = Math.max(drillContainerW, mCount * minColW + padL + padR);
      const plotW = Math.max(80, svgW - padL - padR);
      const pointXs = targetSeries.values.map((_, i) =>
        mCount <= 1 ? padL + plotW / 2 : padL + (i / (mCount - 1)) * plotW
      );
      const targetScroll = computeChartScrollTarget({
        pointXs,
        values: targetSeries.values,
        currentScrollLeft: scroller.scrollLeft,
        viewportWidth: scroller.clientWidth,
        contentWidth: svgW,
      });
      if (targetScroll !== null) {
        scroller.scrollTo({ left: targetScroll, behavior: 'smooth' });
      }
    } else if (prevFocus !== null && savedDrillScrollRef.current !== null) {
      const restoreLeft = savedDrillScrollRef.current;
      savedDrillScrollRef.current = null;
      scroller.scrollTo({ left: restoreLeft, behavior: 'smooth' });
    }
  }, [drill?.focus, drillData, drillContainerW, excludedIds, lang]);

  // Render Drilldown View (Stage 6 + 8 + 9)
  if (drill && drillData) {
    const drillTitle =
      drill.category === null
        ? pickLang(lang, 'All Incomes', 'Все доходы', 'Усі доходи')
        : extractCategoryEmojiAndText(drill.category, lang).label;
    const drillEmoji =
      drill.category === null ? '💰' : extractCategoryEmojiAndText(drill.category, lang).emoji;

    const months = drillData.monthLabels;
    const subSeries = drillData.series;
    const allSubSeries = drillData.allSeries || subSeries;
    const totalLabel = pickLang(lang, 'Total', 'Всего', 'Разом');
    const totalSeries = buildTotalSeries(allSubSeries, totalLabel, excludedIds);

    type DrillDisplaySeries = {
      id: string;
      name: string;
      color: string;
      values: number[];
      total: number;
      isTotal?: boolean;
    };

    const chartSeries: DrillDisplaySeries[] = totalSeries
      ? [totalSeries, ...subSeries]
      : subSeries;
    const excludedSet = new Set(excludedIds);
    const visibleChartSeries = chartSeries.filter((s) => !excludedSet.has(s.id));
    const activeFocusId =
      drill.focus && !excludedSet.has(drill.focus) ? drill.focus : null;

    const maxVal = computeActiveChartMax(chartSeries, activeFocusId, excludedIds);

    const minColW = 58;
    const padL = 44;
    const padR = 32;
    const svgW = Math.max(drillContainerW, months.length * minColW + padL + padR);
    const svgH = 216;
    const padT = showChartNumbers ? 26 : 16;
    const padB = 34;
    const plotW = Math.max(80, svgW - padL - padR);
    const plotH = svgH - padT - padB;
    const baseY = padT + plotH;

    const xFor = (i: number) =>
      months.length <= 1 ? padL + plotW / 2 : padL + (i / (months.length - 1)) * plotW;
    const yFor = (v: number) => baseY - (Math.max(0, v) / maxVal) * plotH;

    // Draw focused line LAST so it is never occluded behind dimmed lines
    const orderedSvgSeries =
      activeFocusId && visibleChartSeries.some((s) => s.id === activeFocusId)
        ? [
            ...visibleChartSeries.filter((s) => s.id !== activeFocusId),
            ...visibleChartSeries.filter((s) => s.id === activeFocusId),
          ]
        : visibleChartSeries;

    const handleToggleExclude = (id: string) => {
      setExcludedIds((prev) => toggleExcludedSeriesId(prev, id));
      if (drill.focus === id) {
        setDrill((prev) => (prev ? { ...prev, focus: null } : null));
      }
    };

    const openDrillFullscreen = () => {
      const fsSubSeries = allSubSeries.slice(0, 12);
      const focusedExtra =
        activeFocusId &&
        activeFocusId !== TOTAL_SERIES_ID &&
        !fsSubSeries.some((s) => s.id === activeFocusId)
          ? allSubSeries.find((s) => s.id === activeFocusId)
          : null;
      const finalSubSeries = focusedExtra ? [...fsSubSeries, focusedExtra] : fsSubSeries;
      const fsTotal = buildTotalSeries(finalSubSeries, totalLabel, excludedIds);
      const finalFsSeries: DrillDisplaySeries[] = fsTotal
        ? [fsTotal, ...finalSubSeries]
        : finalSubSeries;

      onOpenFullscreen({
        title: `${drillEmoji} ${drillTitle}`,
        subtitle: periodLabel,
        mode: 'multi-line',
        labels: months,
        series: finalFsSeries.map((s) => ({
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

    return (
      <section id="view-analytics" className="space-y-3">
        <div className="app-surface p-3.5 space-y-3">
          {/* Header: Back + Title + Numbers toggle (NO explanatory text, NO 6m / All time buttons!) */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setDrill(null)}
                aria-label={pickLang(lang, 'Back', 'Назад', 'Назад')}
                className="w-8 h-8 rounded-xl app-subsurface flex items-center justify-center shrink-0 hover:opacity-85"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="font-black text-sm sm:text-base whitespace-normal break-words leading-snug">
                {drillEmoji} {drillTitle}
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

          {/* Period-strict summary cards: interactive period selector + share/count for selected period */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenCalendar}
              className="app-subsurface p-2.5 text-left hover:border-indigo-400/60 transition-colors min-w-0"
            >
              <div className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-300 flex items-start gap-1">
                <CalendarIcon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span className="whitespace-normal break-words leading-snug">{periodLabel}</span>
              </div>
              <div
                data-testid="drill-period-total"
                className="font-black text-sm sm:text-base tabular-nums mt-1 break-words leading-tight"
              >
                {formatMoney(drillData.periodTotalUAH * anim.ease, lang, displayCurrency, rates, false)}
              </div>
            </button>

            <div className="app-subsurface p-2.5 min-w-0">
              <div className="text-[11px] font-extrabold text-muted whitespace-normal break-words leading-snug">
                {pickLang(lang, 'In selected period', 'За выбранный период', 'За обраний період')}
              </div>
              <div
                data-testid="drill-period-meta"
                className="font-black text-sm sm:text-base tabular-nums mt-1 break-words leading-tight"
              >
                {(() => {
                  const n = drillData.entryCount;
                  const mod10 = n % 10;
                  const mod100 = n % 100;
                  const unit =
                    lang === 'en'
                      ? n === 1
                        ? 'item'
                        : 'items'
                      : lang === 'uk'
                        ? mod10 === 1 && mod100 !== 11
                          ? 'запис'
                          : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
                            ? 'записи'
                            : 'записів'
                        : mod10 === 1 && mod100 !== 11
                          ? 'запись'
                          : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
                            ? 'записи'
                            : 'записей';
                  return `${n} ${unit} · ${Math.round(drillData.periodSharePct)}%`;
                })()}
              </div>
            </div>
          </div>

          {/* Utilities-specific Payer Breakdown & Switcher inside 💡 Коммуналка Drilldown */}
          {isUtilitiesDrill && hasAnyRelativesUtilities && (
            <div
              data-testid="analytics-drill-util-split"
              className="grid grid-cols-3 gap-1.5"
              role="group"
              aria-label={pickLang(lang, 'Utilities payer breakdown', 'Разбивка по плательщикам', 'Розбивка за платниками')}
            >
              <button
                type="button"
                data-testid="analytics-drill-payer-all"
                onClick={() => setDrillPayerFilter('all')}
                className={`rounded-xl px-2 py-1.5 text-left border transition-all cursor-pointer ${
                  drillPayerFilter === 'all'
                    ? 'bg-cyan-600 text-white border-cyan-500 shadow-xs'
                    : 'app-subsurface border-transparent hover:border-cyan-500/40'
                }`}
              >
                <div className="text-[10px] font-extrabold opacity-80 truncate">
                  {pickLang(lang, 'Total', 'Всего', 'Разом')}
                </div>
                <div className="text-xs font-black tabular-nums truncate">
                  {formatMoney(utilitiesPeriodSplit.totalUAH, lang, displayCurrency, rates, false)}
                </div>
              </button>
              <button
                type="button"
                data-testid="analytics-drill-payer-mine"
                onClick={() => setDrillPayerFilter(drillPayerFilter === 'mine' ? 'all' : 'mine')}
                className={`rounded-xl px-2 py-1.5 text-left border transition-all cursor-pointer ${
                  drillPayerFilter === 'mine'
                    ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                    : 'app-subsurface border-transparent hover:border-emerald-500/40'
                }`}
              >
                <div className="text-[10px] font-extrabold opacity-85 truncate">
                  👤 {pickLang(lang, 'Mine', 'Мои', 'Мої')}
                </div>
                <div className="text-xs font-black tabular-nums truncate">
                  {formatMoney(utilitiesPeriodSplit.mineUAH, lang, displayCurrency, rates, false)}
                </div>
              </button>
              <button
                type="button"
                data-testid="analytics-drill-payer-relatives"
                onClick={() =>
                  setDrillPayerFilter(drillPayerFilter === 'relatives' ? 'all' : 'relatives')
                }
                className={`rounded-xl px-2 py-1.5 text-left border transition-all cursor-pointer ${
                  drillPayerFilter === 'relatives'
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                    : 'app-subsurface border-transparent hover:border-amber-500/40'
                }`}
              >
                <div className="text-[10px] font-extrabold opacity-85 truncate">
                  👨‍👩‍👧 {pickLang(lang, 'Relatives', 'Родств.', 'Родичі')}
                </div>
                <div className="text-xs font-black tabular-nums truncate">
                  {formatMoney(utilitiesPeriodSplit.relativesUAH, lang, displayCurrency, rates, false)}
                </div>
              </button>
            </div>
          )}

          {/* Crisp Multi-Line SVG Chart (tap to open Fullscreen!) */}
          {(() => {
            const dTheme = getDrillVisualTheme(uiStyle);
            const showAreaFill = visibleChartSeries.length === 1 || Boolean(activeFocusId);
            return (
              <div
                role="button"
                tabIndex={0}
                data-testid="analytics-drill-chart"
                data-drill-style={uiStyle}
                data-max-val={Math.round(maxVal)}
                aria-label={pickLang(lang, 'Open fullscreen chart', 'Открыть график на весь экран', 'Відкрити графік на весь екран')}
                onClick={openDrillFullscreen}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openDrillFullscreen();
                  }
                }}
                className={`rounded-[var(--radius-sub)] p-2.5 relative cursor-pointer group overflow-hidden ${dTheme.stageClass}`}
              >
                <span className="absolute top-2 right-2 z-10 w-6 h-6 rounded-lg bg-slate-900/15 dark:bg-white/15 text-current flex items-center justify-center opacity-75 group-hover:opacity-100 pointer-events-none">
                  <Maximize2 className="w-3.5 h-3.5" />
                </span>

                <div ref={drillScrollRef} className="chart-scroll-area w-full">
                  <svg
                    width={svgW}
                    height={svgH}
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    shapeRendering="geometricPrecision"
                    className="block"
                  >
                    <defs>
                      <clipPath id="drill-plot-clip">
                        <rect x={padL - 6} y={0} width={plotW + 12} height={baseY + 8} />
                      </clipPath>
                      {chartSeries.map((s) => (
                        <linearGradient
                          key={s.id}
                          id={`dl-grad-${s.id.replace(/[^a-z0-9]/gi, '_')}`}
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

                    {/* Crisp vertical month guide lines */}
                    {months.map((lbl, idx) => (
                      <line
                        key={`v-${lbl}-${idx}`}
                        x1={xFor(idx)}
                        y1={padT}
                        x2={xFor(idx)}
                        y2={baseY}
                        stroke={dTheme.gridColor}
                        strokeOpacity={dTheme.gridOpacity * 0.45}
                        strokeWidth={1}
                      />
                    ))}

                    {[0, 0.33, 0.66, 1].map((frac) => {
                      const gy = baseY - frac * plotH;
                      const dispVal = fromUAH(maxVal * frac, displayCurrency, rates);
                      return (
                        <g key={frac}>
                          <line
                            x1={padL}
                            y1={gy}
                            x2={svgW - padR}
                            y2={gy}
                            stroke={dTheme.gridColor}
                            strokeOpacity={frac === 0 ? dTheme.gridOpacity * 1.5 : dTheme.gridOpacity}
                            strokeWidth={frac === 0 ? 1.25 : 1}
                            strokeDasharray={frac === 0 ? undefined : '4 4'}
                          />
                          <text
                            x={padL - 6}
                            y={gy + 3}
                            textAnchor="end"
                            fill="currentColor"
                            fillOpacity="0.82"
                            fontSize="9.5"
                            fontWeight="800"
                          >
                            {frac === 0 ? '0' : formatCompactChartNumber(dispVal, displayCurrency)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Nominative month labels */}
                    {months.map((lbl, idx) => (
                      <text
                        key={`${lbl}-${idx}`}
                        x={xFor(idx)}
                        y={baseY + 20}
                        textAnchor="middle"
                        fill="currentColor"
                        fillOpacity="0.86"
                        fontSize="10"
                        fontWeight="800"
                      >
                        {lbl}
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
                      <g clipPath="url(#drill-plot-clip)">
                        {orderedSvgSeries.map((s, sIdx) => {
                          const isFocused = activeFocusId === s.id;
                          const isDimmed = Boolean(activeFocusId && !isFocused);
                          const isTotalLine = Boolean(s.isTotal);
                          const singleBucketSpread =
                            months.length === 1 && visibleChartSeries.length > 1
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
                          const gradId = `dl-grad-${s.id.replace(/[^a-z0-9]/gi, '_')}`;
                          const peakVal = Math.max(...s.values);
                          const isAnimatingStroke = !isTotalLine && anim.ease < 0.99;

                          return (
                            <g
                              key={s.id}
                              data-series-line={s.id}
                              style={{
                                opacity: isDimmed ? 0.14 : isTotalLine ? anim.ease : 1,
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
                              {/* Crisp primary curve — zero blurred halo smear */}
                              {pts.length >= 2 && (
                                <path
                                  d={pathD}
                                  fill="none"
                                  stroke={s.color}
                                  strokeWidth={
                                    isFocused
                                      ? dTheme.strokeWidth + 0.8
                                      : isTotalLine
                                        ? dTheme.strokeWidth + 0.2
                                        : dTheme.strokeWidth
                                  }
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeDasharray={
                                    isTotalLine
                                      ? '7 4'
                                      : isAnimatingStroke
                                        ? 1000
                                        : undefined
                                  }
                                  pathLength={isAnimatingStroke ? 1000 : undefined}
                                  strokeDashoffset={
                                    isAnimatingStroke ? 1000 * (1 - anim.ease) : undefined
                                  }
                                />
                              )}
                              {pts.map((pt, pIdx) => {
                                const dispVal = fromUAH(pt.valUAH, displayCurrency, rates);
                                const dotOpacity =
                                  pts.length <= 1 || anim.raw >= (pIdx / pts.length) * 0.75 ? 1 : 0;
                                const isPeak = peakVal > 0 && pt.valUAH === peakVal;
                                const dotY =
                                  pts.length === 1 ? baseY - (baseY - pt.y) * anim.ease : pt.y;
                                return (
                                  <g
                                    key={pIdx}
                                    style={{ opacity: dotOpacity, transition: 'opacity 0.18s ease' }}
                                  >
                                    <circle
                                      cx={pt.x}
                                      cy={dotY}
                                      r={isFocused ? 4.6 : isPeak ? 4.1 : 3.4}
                                      fill={dTheme.dotCore}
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
                                        {formatCompactChartNumber(dispVal, displayCurrency)}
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
                  </svg>
                </div>
              </div>
            );
          })()}

          {/* Interactive Legend Chips: Total ("Всего") + wrapping labels (no truncation!) + ephemeral hide toggles */}
          {(() => {
            const topSubChips = allSubSeries.slice(0, MAX_VISIBLE_DRILL_SERIES);
            const baseTopList: DrillDisplaySeries[] = totalSeries
              ? [totalSeries, ...topSubChips]
              : topSubChips;
            const topChips = reorderSeriesWithFocus(baseTopList, activeFocusId);
            const overflowItems = allSubSeries.slice(MAX_VISIBLE_DRILL_SERIES);
            const focusedOverflow =
              overflowItems.find((item) => item.id === activeFocusId) || null;

            const renderLegendChip = (s: DrillDisplaySeries, isOverflowFocused = false) => {
              const isExcluded = excludedSet.has(s.id);
              const active = !isExcluded && activeFocusId === s.id;
              const dimmed = Boolean(activeFocusId && !active && !isExcluded);
              const isTotalItem = Boolean(s.isTotal);

              return (
                <div
                  key={s.id}
                  data-testid={isOverflowFocused ? 'drill-focused-overflow-chip' : `drill-chip-${s.id}`}
                  data-series-id={s.id}
                  data-excluded={isExcluded ? 'true' : 'false'}
                  className={`inline-flex items-stretch max-w-full rounded-2xl text-xs font-extrabold border transition-all ${
                    isExcluded
                      ? 'app-subsurface opacity-55 border-dashed border-slate-400/50 dark:border-slate-500/50'
                      : active
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                        : dimmed
                          ? 'app-subsurface opacity-50'
                          : isTotalItem
                            ? 'app-subsurface border-sky-500/45 hover:opacity-95'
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
                      setDrill((prev) =>
                        prev ? { ...prev, focus: prev.focus === s.id ? null : s.id } : null
                      );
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
                      {formatMoney(s.total * anim.ease, lang, displayCurrency, rates, false)}
                    </span>
                  </button>

                  {chartSeries.length > 1 && (
                    <button
                      type="button"
                      data-testid={`drill-exclude-${s.id}`}
                      aria-pressed={isExcluded}
                      aria-label={
                        isExcluded
                          ? pickLang(lang, `Show ${s.name}`, `Показать ${s.name}`, `Показати ${s.name}`)
                          : pickLang(lang, `Hide ${s.name}`, `Скрыть ${s.name}`, `Приховати ${s.name}`)
                      }
                      title={
                        isExcluded
                          ? pickLang(lang, 'Show on chart', 'Показать на графике', 'Показати на графіку')
                          : pickLang(lang, 'Temporarily hide from chart', 'Временно убрать с графика', 'Тимчасово прибрати з графіка')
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
                      {isExcluded ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              );
            };

            return (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5" data-testid="drill-top-chips">
                  {focusedOverflow && renderLegendChip(focusedOverflow, true)}

                  {topChips.map((s) => renderLegendChip(s))}

                  {excludedIds.length > 0 && (
                    <button
                      type="button"
                      data-testid="drill-restore-all-btn"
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
                      data-testid="drill-more-toggle"
                      aria-expanded={moreDropdownOpen}
                      onClick={() => setMoreDropdownOpen((v) => !v)}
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
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${moreDropdownOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                  )}
                </div>

                {overflowItems.length > 0 && moreDropdownOpen && (
                  <div
                    data-testid="drill-more-dropdown"
                    className="app-subsurface rounded-2xl p-2 border border-indigo-500/25 max-h-56 overflow-y-auto overscroll-contain space-y-1"
                  >
                    <div className="flex items-center justify-between px-1.5 pb-1 text-[10px] font-extrabold text-muted">
                      <span>
                        {pickLang(
                          lang,
                          'Remaining items — tap to focus',
                          'Остальные показатели — нажмите для фильтра',
                          'Інші показники — натисніть для фільтра'
                        )}
                      </span>
                      {activeFocusId && (
                        <button
                          type="button"
                          onClick={() => setDrill((prev) => (prev ? { ...prev, focus: null } : null))}
                          className="text-indigo-500 hover:underline cursor-pointer"
                        >
                          {pickLang(lang, 'Reset', 'Сбросить', 'Скинути')}
                        </button>
                      )}
                    </div>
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
                            data-testid={`drill-more-item-${s.id}`}
                            onClick={() => {
                              if (isExcluded) {
                                handleToggleExclude(s.id);
                                return;
                              }
                              setDrill((prev) =>
                                prev ? { ...prev, focus: prev.focus === s.id ? null : s.id } : null
                              );
                              setMoreDropdownOpen(false);
                            }}
                            className="flex-1 flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-extrabold text-left min-w-0 cursor-pointer"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: s.color }}
                              />
                              <span
                                className={`whitespace-normal break-words leading-tight ${
                                  isExcluded ? 'line-through' : ''
                                }`}
                              >
                                {s.name}
                              </span>
                            </span>
                            <span className="tabular-nums shrink-0 opacity-90">
                              {formatMoney(s.total, lang, displayCurrency, rates, false)}
                            </span>
                          </button>
                          <button
                            type="button"
                            data-testid={`drill-exclude-${s.id}`}
                            aria-pressed={isExcluded}
                            onClick={() => handleToggleExclude(s.id)}
                            className="p-1.5 mr-1 rounded-lg hover:bg-indigo-500/15 shrink-0 cursor-pointer"
                            aria-label={
                              isExcluded
                                ? pickLang(lang, `Show ${s.name}`, `Показать ${s.name}`, `Показати ${s.name}`)
                                : pickLang(lang, `Hide ${s.name}`, `Скрыть ${s.name}`, `Приховати ${s.name}`)
                            }
                          >
                            {isExcluded ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </section>
    );
  }

  // Main Analytics View (strictly scaled to visible period & slice max, filling full card width)
  const maxBucketUAH = computeVisiblePeriodMax(periodBuckets.map((b) => b.valueUAH));
  const minStep = grouping === 'week' ? 78 : grouping === 'month' ? 68 : 54;
  const pPadL = 44;
  const pPadR = 28;
  const periodSvgW = Math.max(periodContainerW, periodBuckets.length * minStep + pPadL + pPadR);
  const periodSvgH = 210;
  const pPadT = showChartNumbers ? 26 : 16;
  const pPadB = 34;
  const pPlotW = Math.max(80, periodSvgW - pPadL - pPadR);
  const pPlotH = periodSvgH - pPadT - pPadB;
  const pBaseY = pPadT + pPlotH;

  const pXFor = (idx: number) => {
    if (periodBuckets.length <= 1) return pPadL + pPlotW / 2;
    return pPadL + (idx / (periodBuckets.length - 1)) * pPlotW;
  };
  const pYFor = (v: number) => pBaseY - (Math.max(0, v) / maxBucketUAH) * pPlotH;
  const pBarStep = pPlotW / Math.max(1, periodBuckets.length);
  const pBarW = Math.min(36, Math.max(14, pBarStep * 0.56));

  const openPeriodFullscreen = () => {
    if (!periodBuckets.length) return;
    onOpenFullscreen({
      title: `${txType === 'income' ? dict.incomes : dict.expenses} · ${dict.periodMode}`,
      subtitle: periodLabel,
      mode: chartStyle === 'bars' ? 'bars' : 'single-line',
      labels: periodBuckets.map((b) => b.label),
      series: [
        {
          id: txType,
          name: txType === 'income' ? dict.incomes : dict.expenses,
          color: accentColor,
          values: periodBuckets.map((b) => b.valueUAH),
        },
      ],
      focusedId: null,
    });
  };

  return (
    <section id="view-analytics" className="space-y-3">
      {/* Top switchers: Expenses/Incomes & Categories/Период */}
      <div className="app-surface p-3 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="grid grid-cols-2 gap-1 p-1 app-subsurface rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setTxType('expense');
                setDrill(null);
              }}
              className={`py-1.5 px-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
                txType === 'expense'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-muted hover:opacity-90'
              }`}
            >
              {dict.expenses}
            </button>
            <button
              type="button"
              onClick={() => {
                setTxType('income');
                setDrill(null);
              }}
              className={`py-1.5 px-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
                txType === 'income'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-muted hover:opacity-90'
              }`}
            >
              {dict.incomes}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 app-subsurface rounded-2xl">
            <button
              type="button"
              onClick={() => setMode('categories')}
              className={`py-1.5 px-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
                mode === 'categories'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-muted hover:opacity-90'
              }`}
            >
              {dict.categories}
            </button>
            <button
              type="button"
              onClick={() => setMode('period')}
              className={`py-1.5 px-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
                mode === 'period'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-muted hover:opacity-90'
              }`}
            >
              {dict.periodMode}
            </button>
          </div>
        </div>

        {/* Period total summary + All-Incomes "Подробнее" trigger */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-muted truncate">{periodLabel}</div>
            <div data-testid="analytics-period-total" className="font-black text-lg tabular-nums leading-tight">
              {formatMoney(totalTypeUAH * anim.ease, lang, displayCurrency, rates, false)}
            </div>
          </div>

          {mode === 'categories' && canDrillAllIncomes && (
            <button
              type="button"
              data-testid="income-all-details-btn"
              onClick={() => setDrill({ category: null, type: 'income', focus: null })}
              className="px-3 py-1.5 rounded-full text-xs font-extrabold bg-emerald-600 text-white shadow-sm hover:opacity-95 shrink-0 transition-transform active:scale-95"
            >
              {dict.details} →
            </button>
          )}
        </div>
      </div>

      {/* MODE 1: CATEGORIES */}
      {mode === 'categories' && (
        <div className="app-surface p-3.5 space-y-2.5">
          {categoryRows.length === 0 ? (
            <div className="py-8 text-center">
              <div className="text-3xl mb-2">📊</div>
              <div className="text-sm font-black">
                {pickLang(lang, 'No data for this period', 'Нет данных за этот период', 'Немає даних за цей період')}
              </div>
            </div>
          ) : (
            categoryRows.map((row) => (
              <div key={row.catId} className="app-subsurface p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="text-base shrink-0 leading-snug">{row.emoji}</span>
                    <span className="font-extrabold text-xs sm:text-sm whitespace-normal break-words leading-snug">{row.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-extrabold text-muted tabular-nums">
                      {Math.round(row.pct * anim.ease)}%
                    </span>
                    <span className="font-black text-xs sm:text-sm tabular-nums">
                      {formatMoney(row.amountUAH * anim.ease, lang, displayCurrency, rates, false)}
                    </span>
                  </div>
                </div>

                <div className="plan-meter">
                  <span
                    style={{
                      width: `${Math.min(100, row.pct * anim.ease)}%`,
                      backgroundColor: row.color,
                      transition: 'none',
                    }}
                  />
                </div>

                {/* Inline Mine vs Relatives breakdown on 💡 Коммуналка when relatives' data exists */}
                {row.isUtilitiesCat &&
                  combineRelativesNow &&
                  (utilitiesPeriodSplit.mineUAH > 0 || utilitiesPeriodSplit.relativesUAH > 0) && (
                    <div
                      data-testid="analytics-cat-utilities-split"
                      className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5 text-[11px] font-extrabold tabular-nums"
                    >
                      <span className="text-emerald-600 dark:text-emerald-300">
                        👤 {pickLang(lang, 'Mine', 'Мои', 'Мої')}:{' '}
                        {formatMoney(utilitiesPeriodSplit.mineUAH, lang, displayCurrency, rates, false)}
                      </span>
                      <span className="text-amber-600 dark:text-amber-300">
                        👨‍👩‍👧 {pickLang(lang, 'Relatives', 'Родственники', 'Родичі')}:{' '}
                        {formatMoney(utilitiesPeriodSplit.relativesUAH, lang, displayCurrency, rates, false)}
                      </span>
                    </div>
                  )}

                {row.canDrill && (
                  <div className="flex justify-end pt-0.5">
                    <button
                      type="button"
                      data-testid={`cat-details-btn-${txType}`}
                      data-cat-color={row.color}
                      onClick={() => setDrill({ category: row.catId, type: txType, focus: null })}
                      style={{
                        backgroundColor: row.color,
                        color: '#ffffff',
                        borderColor: 'rgba(255, 255, 255, 0.22)',
                        boxShadow: `0 3px 10px -2px ${row.color}66`,
                        textShadow: '0 1px 2px rgba(15, 23, 42, 0.28)',
                      }}
                      className="px-3 py-1 rounded-full text-xs font-extrabold border inline-flex items-center gap-1 hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                    >
                      <span>{dict.details}</span>
                      <span>→</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* MODE 2: ПЕРИОД (Stage 7 + 8 + 9) */}
      {mode === 'period' && (
        <div className="app-surface p-3.5 space-y-3">
          {/* Grouping Switcher: По дням / По неделям / По месяцам / По годам */}
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={dict.periodMode}>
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
                onClick={() => setGrouping(gKey)}
                className={`period-group-chip ${grouping === gKey ? 'active' : ''}`}
              >
                {gLabel}
              </button>
            ))}
          </div>

          {/* Chart Style (Bars / Line) + Numbers toggle */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center gap-1 p-1 app-subsurface rounded-2xl">
              <button
                type="button"
                onClick={() => setChartStyle('bars')}
                className={`px-2.5 py-1 rounded-xl text-xs font-extrabold transition-all ${
                  chartStyle === 'bars'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-muted hover:opacity-90'
                }`}
              >
                {dict.bars}
              </button>
              <button
                type="button"
                onClick={() => setChartStyle('line')}
                className={`px-2.5 py-1 rounded-xl text-xs font-extrabold transition-all ${
                  chartStyle === 'line'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-muted hover:opacity-90'
                }`}
              >
                {dict.line}
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleChartNumbers}
              aria-pressed={showChartNumbers}
              className={`chart-num-toggle ${showChartNumbers ? 'active' : ''}`}
            >
              <Hash className="w-3 h-3" />
              <span>{dict.showValues}</span>
            </button>
          </div>

          {periodBuckets.length === 0 ? (
            <div className="py-8 text-center">
              <div className="text-3xl mb-2">📈</div>
              <div className="text-sm font-black">
                {pickLang(lang, 'No data for this period', 'Нет данных за этот период', 'Немає даних за цей період')}
              </div>
            </div>
          ) : (
            <>
              {/* Horizontally Scrollable Chart Container (tap to open Fullscreen!) */}
              <div
                role="button"
                tabIndex={0}
                data-testid="analytics-period-chart"
                aria-label={pickLang(lang, 'Open fullscreen chart', 'Открыть график на весь экран', 'Відкрити графік на весь екран')}
                onClick={openPeriodFullscreen}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openPeriodFullscreen();
                  }
                }}
                className="app-subsurface p-2 relative cursor-pointer group"
              >
                <span className="absolute top-2 right-2 z-10 w-6 h-6 rounded-lg bg-slate-900/10 dark:bg-white/10 text-muted flex items-center justify-center opacity-70 group-hover:opacity-100 pointer-events-none">
                  <Maximize2 className="w-3.5 h-3.5" />
                </span>

                <div ref={periodScrollRef} className="chart-scroll-area w-full">
                  <svg
                    width={periodSvgW}
                    height={periodSvgH}
                    viewBox={`0 0 ${periodSvgW} ${periodSvgH}`}
                    className="block"
                  >
                    <defs>
                      <linearGradient id="period-line-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={accentColor} stopOpacity="0.30" />
                        <stop offset="100%" stopColor={accentColor} stopOpacity="0.01" />
                      </linearGradient>
                    </defs>

                    {/* Subtle dashed horizontal gridlines */}
                    {[0, 0.33, 0.66, 1].map((frac) => {
                      const gy = pBaseY - frac * pPlotH;
                      const dispVal = fromUAH(maxBucketUAH * frac, displayCurrency, rates);
                      return (
                        <g key={frac}>
                          <line
                            x1={pPadL}
                            y1={gy}
                            x2={periodSvgW - pPadR}
                            y2={gy}
                            stroke="currentColor"
                            strokeOpacity={frac === 0 ? 0.16 : 0.09}
                            strokeWidth={1}
                            strokeDasharray={frac === 0 ? undefined : '3 4'}
                          />
                          <text
                            x={pPadL - 6}
                            y={gy + 3}
                            textAnchor="end"
                            fill="currentColor"
                            fillOpacity="0.55"
                            fontSize="9"
                            fontWeight="700"
                          >
                            {frac === 0 ? '0' : formatCompactChartNumber(dispVal, displayCurrency)}
                          </text>
                        </g>
                      );
                    })}

                    {chartStyle === 'bars' ? (
                      <g>
                        {periodBuckets.map((b, idx) => {
                          const cx = pPadL + pBarStep * idx + pBarStep / 2;
                          const targetH = (Math.max(0, b.valueUAH) / maxBucketUAH) * pPlotH;
                          const h = targetH * anim.ease;
                          const y = pBaseY - h;
                          const dispVal = fromUAH(b.valueUAH * anim.ease, displayCurrency, rates);
                          return (
                            <g key={b.key}>
                              <rect
                                x={cx - pBarW / 2}
                                y={y}
                                width={pBarW}
                                height={Math.max(0, h)}
                                rx={Math.min(8, pBarW / 3)}
                                fill={accentColor}
                              />
                              {showChartNumbers && b.valueUAH > 0 && (
                                <text
                                  x={cx}
                                  y={Math.max(12, y - 6)}
                                  textAnchor="middle"
                                  fill="currentColor"
                                  fillOpacity={Math.min(1, anim.raw * 1.6)}
                                  fontSize="9.5"
                                  fontWeight="800"
                                >
                                  {formatCompactChartNumber(dispVal, displayCurrency)}
                                </text>
                              )}
                              <text
                                x={cx}
                                y={pBaseY + 20}
                                textAnchor="middle"
                                fill="currentColor"
                                fillOpacity="0.72"
                                fontSize="9.5"
                                fontWeight="700"
                              >
                                {b.label}
                              </text>
                            </g>
                          );
                        })}
                      </g>
                    ) : (
                      (() => {
                        const pts = periodBuckets.map((b, idx) => ({
                          x: pXFor(idx),
                          y: pYFor(b.valueUAH),
                          bucket: b,
                        }));
                        const pathD = buildSmoothLinePath(pts, pBaseY);
                        const areaD =
                          pts.length >= 2
                            ? `${pathD} L ${pts[pts.length - 1].x.toFixed(1)} ${pBaseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${pBaseY.toFixed(1)} Z`
                            : '';
                        return (
                          <g>
                            {areaD && (
                              <path
                                d={areaD}
                                fill="url(#period-line-grad)"
                                style={{ opacity: anim.ease }}
                              />
                            )}
                            <path
                              d={pathD}
                              fill="none"
                              stroke={accentColor}
                              strokeWidth={2.8}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              pathLength={1000}
                              strokeDasharray={1000}
                              strokeDashoffset={1000 * (1 - anim.ease)}
                            />
                            {pts.map((pt, pIdx) => {
                              const dispVal = fromUAH(pt.bucket.valueUAH, displayCurrency, rates);
                              const dotVisible =
                                pts.length <= 1 || anim.raw >= (pIdx / pts.length) * 0.82;
                              return (
                                <g key={pt.bucket.key}>
                                  <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={3.6}
                                    fill="#ffffff"
                                    stroke={accentColor}
                                    strokeWidth={2.2}
                                    style={{ opacity: dotVisible ? 1 : 0, transition: 'opacity 0.18s ease' }}
                                  />
                                  {showChartNumbers && pt.bucket.valueUAH > 0 && dotVisible && (
                                    <text
                                      x={pt.x}
                                      y={Math.max(12, pt.y - 8)}
                                      textAnchor="middle"
                                      fill="currentColor"
                                      fontSize="9.5"
                                      fontWeight="800"
                                    >
                                      {formatCompactChartNumber(dispVal, displayCurrency)}
                                    </text>
                                  )}
                                  <text
                                    x={pt.x}
                                    y={pBaseY + 20}
                                    textAnchor="middle"
                                    fill="currentColor"
                                    fillOpacity="0.72"
                                    fontSize="9.5"
                                    fontWeight="700"
                                  >
                                    {pt.bucket.label}
                                  </text>
                                </g>
                              );
                            })}
                          </g>
                        );
                      })()
                    )}
                  </svg>
                </div>
              </div>

              {/* Period breakdown list with animated counters */}
              <div className="space-y-1.5">
                {periodBuckets.map((b) => (
                  <div
                    key={b.key}
                    className="app-subsurface px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-bold text-muted whitespace-normal break-words leading-snug">{b.fullLabel}</span>
                    <span className="font-black tabular-nums shrink-0">
                      {formatMoney(b.valueUAH * anim.ease, lang, displayCurrency, rates, false)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
});
