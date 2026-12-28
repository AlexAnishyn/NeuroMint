import React, { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Hash,
  Maximize2,
  Mic,
  MicOff,
  RotateCcw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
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
  txSubInfo,
} from '../utils/analyticsMath';
import {
  FULLSCREEN_MAX_ZOOM,
  FULLSCREEN_MIN_ZOOM,
  TOTAL_SERIES_ID,
  buildTotalSeries,
  computeActiveChartMax,
  computeChartScrollTarget,
  computeFullscreenScrollZoom,
  computeVisiblePeriodMax,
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
import { getCategoryColor, type CategoryCustomizationState, type CustomCategoryDef } from '../utils/customCategories';
import { getTouchDistance, getTouchMidpoint } from '../utils/pinchZoom';
import {
  getUtilityIcon,
  isUtilityCategory,
  toSyntheticUtilityTransactions,
  utilityAmountUAH,
} from '../utils/utilities';

import { buildAnalyticsSearchReport } from '../utils/analyticsSearch';
import { startSpeechRecognition, type SpeechSessionHandle } from '../utils/speechInput';
import { AnalyticsSearchView } from './AnalyticsSearchView';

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
  onSelectAllTime?: () => void;
  onEditTransaction?: (tx: Transaction) => void;
  onToast?: (msg: string) => void;
  isActive?: boolean;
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
  onSelectAllTime,
  onEditTransaction,
  onToast,
  isActive = true,
}: AnalyticsTabProps) {
  const dict = I18N[lang] || I18N.ru;
  const [txType, setTxType] = useState<TxType>('expense');
  const [mode, setMode] = useState<AnalyticsMode>('categories');
  const [grouping, setGrouping] = useState<PeriodGrouping>('day');
  const [userForcedAllTimeDay, setUserForcedAllTimeDay] = useState(false);
  const [showAllPeriodRows, setShowAllPeriodRows] = useState(false);
  const [chartStyle, setChartStyle] = useState<ChartStyle>('bars');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [searchGrouping, setSearchGrouping] = useState<PeriodGrouping | 'auto'>('auto');
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const speechRecRef = useRef<SpeechSessionHandle | null>(null);
  const [drill, setDrill] = useState<AnalyticsDrillState | null>(null);
  const [drillPayerFilter, setDrillPayerFilter] = useState<UtilityPayerFilter>('all');
  const pendingPayerFilterRef = useRef<UtilityPayerFilter | null>(null);
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [drillZoom, setDrillZoom] = useState<number>(FULLSCREEN_MIN_ZOOM);
  const [anim, setAnim] = useState<{ raw: number; ease: number }>({ raw: 0, ease: 0 });
  const hasActiveSearch = searchQuery.trim().length > 0;

  // Measure actual scroll container widths so charts fill 100% of available card width with zero letterboxing
  const drillScrollRef = useRef<HTMLDivElement | null>(null);
  const drillYAxisScrollRef = useRef<HTMLDivElement | null>(null);
  const periodScrollRef = useRef<HTMLDivElement | null>(null);
  const savedDrillScrollRef = useRef<number | null>(null);
  const prevDrillFocusRef = useRef<string | null>(null);
  const drillZoomRef = useRef<number>(FULLSCREEN_MIN_ZOOM);
  drillZoomRef.current = drillZoom;
  const drillPinchRef = useRef<{
    startDistance: number;
    startZoom: number;
    startScrollLeft: number;
    startScrollTop: number;
    startMidX: number;
    startMidY: number;
  } | null>(null);
  const drillPendingScrollRef = useRef<{ left: number; top: number } | null>(null);
  const drillSuppressClickUntilRef = useRef<number>(0);
  const drillPanStartRef = useRef<{ x: number; y: number } | null>(null);
  const drillDimsRef = useRef({ baseSvgW: 280, baseSvgH: 216, viewportW: 280, viewportH: 216 });
  const [drillContainerW, setDrillContainerW] = useState<number>(280);
  const [periodContainerW, setPeriodContainerW] = useState<number>(332);

  useEffect(() => {
    if (closeDrillSignal && closeDrillSignal > 0) {
      if (drill) {
        setDrill((prev) =>
          prev?.subGroupId
            ? { ...prev, subGroupId: null, subGroupName: null, focus: null }
            : null
        );
      } else if (searchQuery.trim().length > 0) {
        setSearchQuery('');
      }
    }
  }, [closeDrillSignal]);

  useEffect(() => {
    onDrillActiveChange?.(Boolean(drill || hasActiveSearch));
  }, [drill, hasActiveSearch, onDrillActiveChange]);

  // Reset auto grouping for search chart and All-Time period row pagination whenever period changes
  useEffect(() => {
    setSearchGrouping('auto');
    setShowAllPeriodRows(false);
    if (!isAllTime) {
      setUserForcedAllTimeDay(false);
    }
  }, [isAllTime, activeYear, activeMonth, activeRangeStart, activeRangeEnd]);

  // Clean up voice search on unmount
  useEffect(() => {
    return () => {
      if (speechRecRef.current) {
        speechRecRef.current.stop();
        speechRecRef.current = null;
      }
    };
  }, []);

  const handleToggleVoiceSearch = () => {
    if (isVoiceListening && speechRecRef.current) {
      speechRecRef.current.stop();
      speechRecRef.current = null;
      setIsVoiceListening(false);
      return;
    }

    setIsVoiceListening(true);
    const session = startSpeechRecognition({
      lang,
      continuous: false,
      prompt: pickLang(
        lang,
        'Search analytics by comment or topic...',
        'Поиск в аналитике по комментарию или теме...',
        'Пошук в аналітиці за коментарем або темою...'
      ),
      onResult: (text) => {
        const cleaned = text.trim();
        if (cleaned) setSearchQuery(cleaned);
      },
      onError: (msg) => {
        if (msg) onToast?.(msg);
      },
      onEnd: () => {
        setIsVoiceListening(false);
        speechRecRef.current = null;
      },
    });
    if (session) {
      speechRecRef.current = session;
    } else {
      setIsVoiceListening(false);
    }
  };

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
  const isDrillOpen = Boolean(drill);
  const isUtilitiesDrill = Boolean(
    drill && drill.type === 'expense' && drill.category && isUtilityCategory(drill.category)
  );

  const syntheticAllUtilities = useMemo(
    () => (isActive && isUtilitiesDrill && hasAnyRelativesUtilities ? toSyntheticUtilityTransactions(allUtilities, rates) : []),
    [isActive, isUtilitiesDrill, hasAnyRelativesUtilities, allUtilities, rates]
  );
  const syntheticPeriodUtilities = useMemo(
    () => (isActive && isUtilitiesDrill && periodUtilities.length > 0 ? toSyntheticUtilityTransactions(periodUtilities, rates) : []),
    [isActive, isUtilitiesDrill, periodUtilities, rates]
  );

  // Split totals for 💡 Коммуналка in the active period (My part vs Relatives' part)
  const utilitiesPeriodSplit = useMemo(() => {
    if (!isActive) {
      return { mineUAH: 0, relativesUAH: 0, totalUAH: 0 };
    }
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
  }, [isActive, periodTransactions, periodUtilities, rates]);

  // Main Analytics overview (Expenses / Incomes total, categories & period chart) reflects ONLY MY transactions.
  // Relatives' utilities remain viewable inside 💡 Коммуналка → Подробнее.
  const typePeriodTx = useMemo(
    () => (isActive ? periodTransactions.filter((tx) => tx.type === txType) : []),
    [isActive, periodTransactions, txType]
  );

  // Synchronously default All Time with many records to 'month' on frame 1 (never build 1,500 daily bars first!)
  const effectivePeriodGrouping: PeriodGrouping =
    isAllTime && grouping === 'day' && !userForcedAllTimeDay && typePeriodTx.length > 60
      ? 'month'
      : grouping;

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

  // Ephemeral indicator exclusions, dropdown, scroll, and inline zoom reset when exiting/switching drill level or period
  useEffect(() => {
    setMoreDropdownOpen(false);
    savedDrillScrollRef.current = null;
    prevDrillFocusRef.current = null;
    setExcludedIds([]);
    setDrillZoom(FULLSCREEN_MIN_ZOOM);
    drillZoomRef.current = FULLSCREEN_MIN_ZOOM;
    drillPinchRef.current = null;
    drillPendingScrollRef.current = null;
    if (drillScrollRef.current) {
      drillScrollRef.current.scrollTo({ left: 0, top: 0 });
    }
    if (drillYAxisScrollRef.current) {
      drillYAxisScrollRef.current.scrollTop = 0;
    }
  }, [drill?.category, drill?.type, drill?.subGroupId, isDrillOpen, periodLabel, drillPayerFilter]);

  const totalTypeUAH = useMemo(() => {
    if (!isActive) return 0;
    let acc = 0;
    for (let i = 0; i < typePeriodTx.length; i += 1) {
      acc += txAmountUAH(typePeriodTx[i], rates);
    }
    return acc;
  }, [isActive, typePeriodTx, rates]);

  const searchReport = useMemo(() => {
    if (!isActive || isDrillOpen || !deferredSearchQuery.trim()) return null;
    return buildAnalyticsSearchReport({
      query: deferredSearchQuery,
      txType,
      periodTransactions,
      allTransactions,
      periodTypeTotalUAH: totalTypeUAH,
      lang,
      displayCurrency,
      rates,
      grouping: searchGrouping,
      isAllTime,
      activeRangeStart,
      activeRangeEnd,
      customCategories,
      categoryPrefs,
    });
  }, [
    isActive,
    isDrillOpen,
    deferredSearchQuery,
    txType,
    periodTransactions,
    allTransactions,
    totalTypeUAH,
    lang,
    displayCurrency,
    rates,
    searchGrouping,
    isAllTime,
    activeRangeStart,
    activeRangeEnd,
    customCategories,
    categoryPrefs,
  ]);

  // Category breakdown (only computed when Analytics tab is active and viewing Categories mode)
  const categoryRows = useMemo(() => {
    if (!isActive || isDrillOpen || hasActiveSearch || mode !== 'categories') return [];
    const map = new Map<string, number>();
    for (let i = 0; i < typePeriodTx.length; i += 1) {
      const tx = typePeriodTx[i];
      const catKey =
        txType === 'expense' && isUtilityCategory(tx.category) ? UTILITIES_CATEGORY_ID : tx.category;
      map.set(catKey, (map.get(catKey) || 0) + txAmountUAH(tx, rates));
    }
    if (txType === 'expense' && utilitiesPeriodSplit.relativesUAH > 0 && !map.has(UTILITIES_CATEGORY_ID)) {
      map.set(UTILITIES_CATEGORY_ID, 0);
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([catId, amountUAH]) => {
        const { emoji, label } = extractCategoryEmojiAndText(catId, lang);
        const isUtilitiesCat = txType === 'expense' && isUtilityCategory(catId);
        return {
          catId,
          emoji,
          label,
          color: getCategoryColor(catId, txType, customCategories, categoryPrefs),
          amountUAH,
          pct: totalTypeUAH > 0 ? (amountUAH / totalTypeUAH) * 100 : 0,
          canDrill: amountUAH > 0 || (isUtilitiesCat && utilitiesPeriodSplit.relativesUAH > 0),
          isUtilitiesCat,
        };
      });
  }, [
    isActive,
    isDrillOpen,
    hasActiveSearch,
    mode,
    typePeriodTx,
    txType,
    rates,
    lang,
    totalTypeUAH,
    customCategories,
    categoryPrefs,
    utilitiesPeriodSplit.relativesUAH,
  ]);

  // All-incomes breakdown availability strictly for the selected calendar period
  const canDrillAllIncomes = useMemo(() => {
    if (!isActive || txType !== 'income') return false;
    return typePeriodTx.length > 0;
  }, [isActive, txType, typePeriodTx]);

  // Period buckets (only computed when Analytics tab is active and viewing Period mode)
  const periodBuckets = useMemo(
    () =>
      isActive && !isDrillOpen && !hasActiveSearch && mode === 'period'
        ? groupTransactionsByPeriod(typePeriodTx, effectivePeriodGrouping, lang, rates)
        : [],
    [isActive, isDrillOpen, hasActiveSearch, mode, typePeriodTx, effectivePeriodGrouping, lang, rates]
  );

  // Silky 60fps 0→1 bar/line reveal animation — skipped while tab is hidden or on ultra-dense All-Time charts (>45 bars)
  const isDensePeriodChart = mode === 'period' && !isDrillOpen && periodBuckets.length > 45;
  useEffect(() => {
    if (!isActive) return;
    if (isDensePeriodChart) {
      setAnim({ raw: 1, ease: 1 });
      return;
    }
    let rafId = 0;
    const duration = 420;
    const t0 = performance.now();
    setAnim({ raw: 0, ease: 0 });

    const tick = (now: number) => {
      const raw = Math.min(1, Math.max(0, (now - t0) / duration));
      const ease = easeOutCubic(raw);
      setAnim({ raw, ease });
      if (raw < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isActive,
    isDensePeriodChart,
    txType,
    mode,
    effectivePeriodGrouping,
    chartStyle,
    drill?.category,
    drill?.type,
    drill?.subGroupId,
    isDrillOpen,
    drillPayerFilter,
    periodLabel,
  ]);

  // Drilldown series (Stage 6 + hybrid Utilities All / Mine / Relatives switcher inside Подробнее!)
  const drillSourceAllTx = useMemo(() => {
    if (!isActive || !isDrillOpen) return [];
    if (!isUtilitiesDrill) return allTransactions;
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
  }, [isActive, isDrillOpen, isUtilitiesDrill, allTransactions, syntheticAllUtilities, drillPayerFilter]);

  const drillSourcePeriodTx = useMemo(() => {
    if (!isActive || !isDrillOpen) return [];
    if (!isUtilitiesDrill) return periodTransactions;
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
    isActive,
    isDrillOpen,
    isUtilitiesDrill,
    periodTransactions,
    syntheticPeriodUtilities,
    drillPayerFilter,
  ]);

  const activeSubGroupId = drill?.subGroupId || null;

  // Service-scoped payer split when drilled into a specific utility sub-group (e.g., Gas or Water)
  const activeUtilitySplit = useMemo(() => {
    if (!isUtilitiesDrill || !activeSubGroupId) return utilitiesPeriodSplit;
    let mineUAH = 0;
    for (let i = 0; i < periodTransactions.length; i += 1) {
      const tx = periodTransactions[i];
      if (tx.type === 'expense' && isUtilityCategory(tx.category) && txSubInfo(tx, lang).id === activeSubGroupId) {
        mineUAH += txAmountUAH(tx, rates);
      }
    }
    let relativesUAH = 0;
    for (let i = 0; i < syntheticPeriodUtilities.length; i += 1) {
      const stx = syntheticPeriodUtilities[i];
      if (txSubInfo(stx, lang).id === activeSubGroupId) {
        relativesUAH += txAmountUAH(stx, rates);
      }
    }
    return {
      mineUAH,
      relativesUAH,
      totalUAH: mineUAH + relativesUAH,
    };
  }, [
    isUtilitiesDrill,
    activeSubGroupId,
    utilitiesPeriodSplit,
    periodTransactions,
    syntheticPeriodUtilities,
    lang,
    rates,
  ]);

  const drillData = useMemo(() => {
    if (!isActive || !drill) return null;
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
      isAllTime,
      drill.subGroupId || null
    );
  }, [
    isActive,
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
      const padL = 24;
      const padR = 28;
      const baseW = Math.max(drillContainerW, mCount * minColW + padL + padR);
      const svgW = Math.round(baseW * drillZoomRef.current);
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

  // Apply anchored scroll offset right after inline drilldown SVG dimensions scale
  useLayoutEffect(() => {
    const pending = drillPendingScrollRef.current;
    const scroller = drillScrollRef.current;
    if (!pending || !scroller) return;
    drillPendingScrollRef.current = null;
    scroller.scrollLeft = pending.left;
    scroller.scrollTop = pending.top;
    if (drillYAxisScrollRef.current) {
      drillYAxisScrollRef.current.scrollTop = pending.top;
    }
  }, [drillZoom, drillData, drillContainerW]);

  const applyDrillZoomAroundPoint = useCallback((targetZoomRaw: number, midX?: number, midY?: number) => {
    const scroller = drillScrollRef.current;
    const { baseSvgW: bW, baseSvgH: bH, viewportW, viewportH } = drillDimsRef.current;
    const vw = scroller?.clientWidth || viewportW;
    const vh = scroller?.clientHeight || viewportH;
    const cx = midX ?? vw / 2;
    const cy = midY ?? vh / 2;
    const res = computeFullscreenScrollZoom({
      startZoom: drillZoomRef.current,
      targetZoom: targetZoomRaw,
      startScrollLeft: scroller?.scrollLeft ?? 0,
      startScrollTop: scroller?.scrollTop ?? 0,
      startMidX: cx,
      startMidY: cy,
      currentMidX: cx,
      currentMidY: cy,
      baseContentWidth: bW,
      baseContentHeight: bH,
      viewportWidth: vw,
      viewportHeight: vh,
    });
    drillPendingScrollRef.current = { left: res.scrollLeft, top: res.scrollTop };
    drillZoomRef.current = res.zoom;
    setDrillZoom(res.zoom);
  }, []);

  // Two-finger pinch-to-zoom + Ctrl+wheel zoom inside inline drilldown chart frame
  useEffect(() => {
    if (!isDrillOpen) return;
    const scroller = drillScrollRef.current;
    if (!scroller) return;

    const getRelPoint = (clientX: number, clientY: number) => {
      const rect = scroller.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        drillSuppressClickUntilRef.current = Date.now() + 600;
        const t1 = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        const t2 = { x: e.touches[1].clientX, y: e.touches[1].clientY };
        const mid = getTouchMidpoint(t1, t2);
        const relMid = getRelPoint(mid.x, mid.y);
        drillPinchRef.current = {
          startDistance: Math.max(10, getTouchDistance(t1, t2)),
          startZoom: drillZoomRef.current,
          startScrollLeft: scroller.scrollLeft,
          startScrollTop: scroller.scrollTop,
          startMidX: relMid.x,
          startMidY: relMid.y,
        };
      } else if (e.touches.length === 1) {
        drillPanStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && drillPinchRef.current) {
        e.preventDefault();
        drillSuppressClickUntilRef.current = Date.now() + 600;
        const t1 = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        const t2 = { x: e.touches[1].clientX, y: e.touches[1].clientY };
        const curDist = Math.max(8, getTouchDistance(t1, t2));
        const curMid = getTouchMidpoint(t1, t2);
        const relMid = getRelPoint(curMid.x, curMid.y);
        const state = drillPinchRef.current;
        const { baseSvgW: bW, baseSvgH: bH } = drillDimsRef.current;
        const targetZoom = state.startZoom * (curDist / state.startDistance);

        const res = computeFullscreenScrollZoom({
          startZoom: state.startZoom,
          targetZoom,
          startScrollLeft: state.startScrollLeft,
          startScrollTop: state.startScrollTop,
          startMidX: state.startMidX,
          startMidY: state.startMidY,
          currentMidX: relMid.x,
          currentMidY: relMid.y,
          baseContentWidth: bW,
          baseContentHeight: bH,
          viewportWidth: scroller.clientWidth,
          viewportHeight: scroller.clientHeight,
        });
        drillPendingScrollRef.current = { left: res.scrollLeft, top: res.scrollTop };
        drillZoomRef.current = res.zoom;
        setDrillZoom(res.zoom);
      } else if (e.touches.length === 1 && drillPanStartRef.current) {
        const dx = Math.abs(e.touches[0].clientX - drillPanStartRef.current.x);
        const dy = Math.abs(e.touches[0].clientY - drillPanStartRef.current.y);
        if (dx > 8 || dy > 8) {
          drillSuppressClickUntilRef.current = Date.now() + 350;
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        if (drillPinchRef.current) {
          drillSuppressClickUntilRef.current = Date.now() + 450;
        }
        drillPinchRef.current = null;
      }
      if (e.touches.length === 0) {
        drillPanStartRef.current = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rel = getRelPoint(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      applyDrillZoomAroundPoint(drillZoomRef.current * factor, rel.x, rel.y);
    };

    scroller.addEventListener('touchstart', onTouchStart, { passive: true });
    scroller.addEventListener('touchmove', onTouchMove, { passive: false });
    scroller.addEventListener('touchend', onTouchEnd, { passive: true });
    scroller.addEventListener('touchcancel', onTouchEnd, { passive: true });
    scroller.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      scroller.removeEventListener('touchstart', onTouchStart);
      scroller.removeEventListener('touchmove', onTouchMove);
      scroller.removeEventListener('touchend', onTouchEnd);
      scroller.removeEventListener('touchcancel', onTouchEnd);
      scroller.removeEventListener('wheel', onWheel);
    };
  }, [isDrillOpen, applyDrillZoomAroundPoint]);

  // Render Drilldown View (Stage 6 + 8 + 9)
  if (drill && drillData) {
    const drillTitle =
      drill.category === null
        ? pickLang(lang, 'All Incomes', 'Все доходы', 'Усі доходи')
        : extractCategoryEmojiAndText(drill.category, lang).label;
    const drillEmoji =
      drill.category === null ? '💰' : extractCategoryEmojiAndText(drill.category, lang).emoji;

    const subGroupTitle = drill.subGroupName || drill.subGroupId || '';
    const subGroupIcon = drill.subGroupId ? getUtilityIcon(subGroupTitle) : '';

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
      subItemCount?: number;
    };

    const openSubDrill = (subId: string, subName: string) => {
      setMoreDropdownOpen(false);
      setDrill((prev) =>
        prev
          ? {
              ...prev,
              subGroupId: subId,
              subGroupName: subName,
              focus: null,
            }
          : null
      );
    };

    const stepDrillBack = () => {
      setDrill((prev) =>
        prev?.subGroupId
          ? { ...prev, subGroupId: null, subGroupName: null, focus: null }
          : null
      );
    };

    const chartSeries: DrillDisplaySeries[] = totalSeries
      ? [totalSeries, ...subSeries]
      : subSeries;
    const excludedSet = new Set(excludedIds);
    const visibleChartSeries = chartSeries.filter((s) => !excludedSet.has(s.id));
    const activeFocusId =
      drill.focus && !excludedSet.has(drill.focus) ? drill.focus : null;

    const maxVal = computeActiveChartMax(chartSeries, activeFocusId, excludedIds);

    const yAxisW = 50;
    const minColW = 58;
    const padL = 26;
    const padR = 28;
    const baseSvgW = Math.max(drillContainerW, months.length * minColW + padL + padR);
    const baseSvgH = 216;
    const svgW = Math.round(baseSvgW * drillZoom);
    const svgH = Math.round(baseSvgH * drillZoom);
    drillDimsRef.current = {
      baseSvgW,
      baseSvgH,
      viewportW: drillContainerW,
      viewportH: baseSvgH,
    };

    const padT = showChartNumbers ? 26 : 16;
    const padB = 34;
    const plotW = Math.max(80, svgW - padL - padR);
    const plotH = Math.max(96, svgH - padT - padB);
    const baseY = padT + plotH;

    const isDrillZoomed = drillZoom > FULLSCREEN_MIN_ZOOM + 0.02;
    const drillZoomPct = Math.round(drillZoom * 100);
    const drillGridSteps =
      drillZoom >= 1.8
        ? [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]
        : [0, 0.33, 0.66, 1];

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
        title: drill.subGroupId
          ? `${subGroupIcon} ${drillTitle} · ${subGroupTitle}`
          : `${drillEmoji} ${drillTitle}`,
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
          {/* Header: Back + Title / Breadcrumb + Numbers toggle */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                data-testid="drill-back-btn"
                onClick={stepDrillBack}
                aria-label={pickLang(lang, 'Back', 'Назад', 'Назад')}
                className="w-8 h-8 rounded-xl app-subsurface flex items-center justify-center shrink-0 hover:opacity-85 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              {drill.subGroupId ? (
                <div className="flex items-center flex-wrap gap-1 min-w-0">
                  <button
                    type="button"
                    data-testid="drill-breadcrumb-parent"
                    onClick={stepDrillBack}
                    className="text-xs sm:text-sm font-extrabold text-muted hover:text-current transition-colors cursor-pointer"
                  >
                    {drillEmoji} {drillTitle}
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />
                  <span
                    data-testid="drill-sub-title"
                    className="font-black text-sm sm:text-base whitespace-normal break-words leading-snug"
                  >
                    {subGroupIcon} {subGroupTitle}
                  </span>
                </div>
              ) : (
                <div className="font-black text-sm sm:text-base whitespace-normal break-words leading-snug">
                  {drillEmoji} {drillTitle}
                </div>
              )}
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
                {formatAnimatedMoney(drillData.periodTotalUAH, anim.ease, lang, displayCurrency, rates, false)}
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
                  {formatAnimatedMoney(activeUtilitySplit.totalUAH, anim.ease, lang, displayCurrency, rates, false)}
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
                  {formatAnimatedMoney(activeUtilitySplit.mineUAH, anim.ease, lang, displayCurrency, rates, false)}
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
                  {formatAnimatedMoney(activeUtilitySplit.relativesUAH, anim.ease, lang, displayCurrency, rates, false)}
                </div>
              </button>
            </div>
          )}

          {/* Crisp Pinch-Zoomable Multi-Line SVG Chart (pinch with 2 fingers inside frame, tap to open Fullscreen!) */}
          {(() => {
            const dTheme = getDrillVisualTheme(uiStyle);
            const showAreaFill = visibleChartSeries.length === 1 || Boolean(activeFocusId);
            const revealWidth = Math.max(0, (plotW + 24) * anim.ease);
            return (
              <div
                role="button"
                tabIndex={0}
                data-testid="analytics-drill-chart"
                data-drill-style={uiStyle}
                data-drill-zoom={drillZoom.toFixed(2)}
                data-max-val={Math.round(maxVal)}
                aria-label={pickLang(lang, 'Open fullscreen chart', 'Открыть график на весь экран', 'Відкрити графік на весь екран')}
                onClick={() => {
                  if (Date.now() < drillSuppressClickUntilRef.current) return;
                  openDrillFullscreen();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openDrillFullscreen();
                  }
                }}
                className={`rounded-[var(--radius-sub)] p-2 relative cursor-pointer group overflow-hidden ${dTheme.stageClass}`}
              >
                {/* Floating top-right inline zoom & fullscreen controls */}
                <div
                  className="absolute top-2 right-2 z-10 flex items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="inline-flex items-center rounded-lg bg-slate-900/15 dark:bg-slate-800/80 border border-slate-500/20 overflow-hidden">
                    <button
                      type="button"
                      data-testid="drill-zoom-out"
                      disabled={!isDrillZoomed}
                      onClick={() => applyDrillZoomAroundPoint(drillZoomRef.current / 1.35)}
                      aria-label={pickLang(lang, 'Zoom out', 'Уменьшить масштаб', 'Зменшити масштаб')}
                      className="w-6 h-6 flex items-center justify-center hover:bg-slate-900/10 dark:hover:bg-white/15 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                    >
                      <ZoomOut className="w-3 h-3" />
                    </button>
                    {isDrillZoomed && (
                      <button
                        type="button"
                        data-testid="drill-zoom-reset"
                        onClick={() => applyDrillZoomAroundPoint(FULLSCREEN_MIN_ZOOM)}
                        title={pickLang(lang, 'Reset zoom', 'Сбросить масштаб', 'Скинути масштаб')}
                        className="px-1.5 h-6 text-[10px] font-black tabular-nums text-sky-600 dark:text-sky-300 border-x border-slate-500/20 hover:bg-slate-900/10 dark:hover:bg-white/15 cursor-pointer"
                      >
                        {drillZoomPct}%
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="drill-zoom-in"
                      disabled={drillZoom >= FULLSCREEN_MAX_ZOOM - 0.05}
                      onClick={() => applyDrillZoomAroundPoint(drillZoomRef.current * 1.35)}
                      aria-label={pickLang(lang, 'Zoom in', 'Увеличить масштаб', 'Збільшити масштаб')}
                      className="w-6 h-6 flex items-center justify-center hover:bg-slate-900/10 dark:hover:bg-white/15 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                    >
                      <ZoomIn className="w-3 h-3" />
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="drill-open-fullscreen-btn"
                    onClick={openDrillFullscreen}
                    aria-label={pickLang(lang, 'Open fullscreen chart', 'Открыть график на весь экран', 'Відкрити графік на весь екран')}
                    className="w-6 h-6 rounded-lg bg-slate-900/15 dark:bg-white/15 text-current flex items-center justify-center opacity-80 hover:opacity-100 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-stretch h-[220px] w-full">
                  {/* Pinned vertically-synced left Y-axis column */}
                  <div
                    ref={drillYAxisScrollRef}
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
                      {drillGridSteps.map((frac) => {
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

                  <div
                    ref={drillScrollRef}
                    data-testid="drill-chart-scroll"
                    onScroll={(e) => {
                      if (drillYAxisScrollRef.current) {
                        drillYAxisScrollRef.current.scrollTop = e.currentTarget.scrollTop;
                      }
                    }}
                    className={`${isDrillZoomed ? 'chart-scroll-area-zoomed' : 'chart-scroll-area'} flex-1 min-w-0 h-full`}
                  >
                    <svg
                      data-testid="drill-chart-svg"
                      width={svgW}
                      height={svgH}
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      shapeRendering="geometricPrecision"
                      className="block select-none"
                    >
                      <defs>
                        <clipPath id="drill-plot-reveal">
                          <rect x={padL - 12} y={0} width={revealWidth} height={baseY + 12} />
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

                      {drillGridSteps.map((frac) => {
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
                        <g clipPath="url(#drill-plot-reveal)">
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

                            return (
                              <g
                                key={s.id}
                                data-series-line={s.id}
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
                                {/* Crisp primary curve smoothly revealed left-to-right via clipPath */}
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
                                    strokeDasharray={isTotalLine ? '7 4' : undefined}
                                  />
                                )}
                                {pts.map((pt, pIdx) => {
                                  const isPeak = peakVal > 0 && pt.valUAH === peakVal;
                                  const dotY =
                                    pts.length === 1 ? baseY - (baseY - pt.y) * anim.ease : pt.y;
                                  return (
                                    <g key={pIdx}>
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
                    </svg>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Interactive Legend Chips: Total ("Всего") + sub-category drill-in + wrapping labels + ephemeral hide toggles */}
          {(() => {
            const topSubChips = allSubSeries.slice(0, MAX_VISIBLE_DRILL_SERIES);
            const baseTopList: DrillDisplaySeries[] = totalSeries
              ? [totalSeries, ...topSubChips]
              : topSubChips;
            const topChips = reorderSeriesWithFocus(baseTopList, activeFocusId);
            const overflowItems = allSubSeries.slice(MAX_VISIBLE_DRILL_SERIES);
            const focusedOverflow =
              overflowItems.find((item) => item.id === activeFocusId) || null;
            const allowSubDrill = Boolean(isUtilitiesDrill && !drill.subGroupId);
            const focusedDrillableSub =
              allowSubDrill && activeFocusId
                ? allSubSeries.find(
                    (item) => item.id === activeFocusId && (item.subItemCount || 0) >= 2
                  ) || null
                : null;

            const renderLegendChip = (s: DrillDisplaySeries, isOverflowFocused = false) => {
              const isExcluded = excludedSet.has(s.id);
              const active = !isExcluded && activeFocusId === s.id;
              const dimmed = Boolean(activeFocusId && !active && !isExcluded);
              const isTotalItem = Boolean(s.isTotal);
              const canDrillSub = Boolean(allowSubDrill && !isTotalItem && (s.subItemCount || 0) >= 2);
              const hasEyeBtn = chartSeries.length > 1;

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
                      {formatAnimatedMoney(s.total, anim.ease, lang, displayCurrency, rates, false)}
                    </span>
                  </button>

                  {canDrillSub && (
                    <button
                      type="button"
                      data-testid={`drill-sub-open-${s.id}`}
                      aria-label={pickLang(
                        lang,
                        `Open ${s.name} subcategories (${s.subItemCount})`,
                        `Открыть подкатегории: ${s.name} (${s.subItemCount})`,
                        `Відкрити підкатегорії: ${s.name} (${s.subItemCount})`
                      )}
                      title={pickLang(
                        lang,
                        'Open subcategories breakdown',
                        'Открыть график по подкатегориям',
                        'Відкрити графік за підкатегоріями'
                      )}
                      onClick={(e) => {
                        e.stopPropagation();
                        openSubDrill(s.id, s.name);
                      }}
                      className={`px-2 py-1.5 inline-flex items-center gap-0.5 text-[11px] font-black shrink-0 border-l transition-colors cursor-pointer ${
                        hasEyeBtn ? '' : 'rounded-r-2xl'
                      } ${
                        active
                          ? 'border-white/25 bg-white/15 hover:bg-white/25 text-white'
                          : 'border-slate-400/20 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300'
                      }`}
                    >
                      <span className="tabular-nums">{s.subItemCount}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {hasEyeBtn && (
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
                {focusedDrillableSub && (
                  <button
                    type="button"
                    data-testid="drill-focused-sub-open"
                    onClick={() => openSubDrill(focusedDrillableSub.id, focusedDrillableSub.name)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-2xl text-xs font-black bg-indigo-600/12 dark:bg-indigo-500/20 border border-indigo-500/35 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-600/18 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="shrink-0">{getUtilityIcon(focusedDrillableSub.name)}</span>
                      <span className="whitespace-normal break-words text-left leading-snug">
                        {pickLang(
                          lang,
                          `Subcategories of ${focusedDrillableSub.name} (${focusedDrillableSub.subItemCount})`,
                          `Подробнее: ${focusedDrillableSub.name} (${focusedDrillableSub.subItemCount} подкат.)`,
                          `Детальніше: ${focusedDrillableSub.name} (${focusedDrillableSub.subItemCount} підкат.)`
                        )}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </button>
                )}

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
                      const canDrillSub = Boolean(allowSubDrill && (s.subItemCount || 0) >= 2);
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
                          {canDrillSub && (
                            <button
                              type="button"
                              data-testid={`drill-sub-open-${s.id}`}
                              aria-label={pickLang(
                                lang,
                                `Open ${s.name} subcategories (${s.subItemCount})`,
                                `Открыть подкатегории: ${s.name} (${s.subItemCount})`,
                                `Відкрити підкатегорії: ${s.name} (${s.subItemCount})`
                              )}
                              onClick={() => openSubDrill(s.id, s.name)}
                              className={`px-2 py-1 rounded-lg inline-flex items-center gap-0.5 text-[11px] font-black shrink-0 cursor-pointer ${
                                active
                                  ? 'bg-white/20 text-white hover:bg-white/30'
                                  : 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20'
                              }`}
                            >
                              <span className="tabular-nums">{s.subItemCount}</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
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
  const minStep = effectivePeriodGrouping === 'week' ? 78 : effectivePeriodGrouping === 'month' ? 68 : 54;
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
              onClick={() => {
                setMode('categories');
                if (hasActiveSearch) setSearchQuery('');
              }}
              className={`py-1.5 px-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
                !hasActiveSearch && mode === 'categories'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-muted hover:opacity-90'
              }`}
            >
              {dict.categories}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('period');
                if (hasActiveSearch) setSearchQuery('');
              }}
              className={`py-1.5 px-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
                !hasActiveSearch && mode === 'period'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-muted hover:opacity-90'
              }`}
            >
              {dict.periodMode}
            </button>
          </div>
        </div>

        {/* Semantic Comment & Topic Search Bar (builds dynamic linear chart + metrics for active tab & period) */}
        <div
          data-testid="analytics-search-bar"
          className="flex items-center gap-1.5"
        >
          <div className="app-input flex-1 flex items-center gap-2 px-2.5 py-1.5 min-w-0">
            <Search className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
            <input
              type="text"
              role="searchbox"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              data-testid="analytics-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && hasActiveSearch) {
                  setSearchQuery('');
                }
              }}
              placeholder={
                isVoiceListening
                  ? pickLang(
                      lang,
                      'Listening... say a name, comment, or topic',
                      'Говорите: имя, комментарий или тему...',
                      'Говоріть: імʼя, коментар або тему...'
                    )
                  : pickLang(
                      lang,
                      'Chart by comment or topic: "coffee", "food"...',
                      'График по комментарию или слову: «кофе», «питание»...',
                      'Графік за коментарем або словом: «кава», «харчування»...'
                    )
              }
              aria-label={pickLang(
                lang,
                'Build chart by comment or semantic search',
                'Построить график по комментарию или смыслу',
                'Побудувати графік за коментарем або змістом'
              )}
              className="w-full min-w-0 bg-transparent border-0 outline-none text-xs font-bold placeholder:text-muted/75"
            />
            {hasActiveSearch && (
              <button
                type="button"
                data-testid="analytics-search-clear-btn"
                onClick={() => setSearchQuery('')}
                aria-label={pickLang(lang, 'Clear search', 'Очистить поиск', 'Очистити пошук')}
                className="w-5 h-5 rounded-full app-subsurface flex items-center justify-center text-muted hover:opacity-85 shrink-0 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            data-testid="analytics-search-voice-btn"
            aria-pressed={isVoiceListening}
            onClick={handleToggleVoiceSearch}
            aria-label={
              isVoiceListening
                ? pickLang(lang, 'Stop voice search', 'Остановить голосовой поиск', 'Зупинити голосовий пошук')
                : pickLang(lang, 'Voice search', 'Голосовой поиск', 'Голосовий пошук')
            }
            className={`w-9 h-9 rounded-[var(--radius-input)] flex items-center justify-center shrink-0 transition-all active:scale-92 cursor-pointer border ${
              isVoiceListening
                ? 'bg-rose-600 text-white border-rose-500 shadow-md animate-pulse'
                : 'app-subsurface text-muted hover:text-indigo-500'
            }`}
          >
            {isVoiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        </div>

        {/* Period total summary + All-Incomes "Подробнее" trigger (hidden when active search view shows its own KPI grid) */}
        {!hasActiveSearch && (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-muted truncate">{periodLabel}</div>
              <div data-testid="analytics-period-total" className="font-black text-lg tabular-nums leading-tight">
                {formatAnimatedMoney(totalTypeUAH, anim.ease, lang, displayCurrency, rates, false)}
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
        )}
      </div>

      {/* MODE 0: SEMANTIC SEARCH DYNAMIC LINE CHART & METRICS */}
      {hasActiveSearch && searchReport && (
        <AnalyticsSearchView
          report={searchReport}
          lang={lang}
          uiStyle={uiStyle}
          displayCurrency={displayCurrency}
          rates={rates}
          periodLabel={periodLabel}
          isAllTime={isAllTime}
          grouping={searchGrouping}
          onChangeGrouping={(g) => setSearchGrouping(g)}
          showChartNumbers={showChartNumbers}
          onToggleChartNumbers={onToggleChartNumbers}
          onOpenCalendar={onOpenCalendar}
          onSelectAllTime={onSelectAllTime}
          onSwitchTxType={(nextType) => setTxType(nextType)}
          onOpenFullscreen={onOpenFullscreen}
          onEditTransaction={onEditTransaction}
          customCategories={customCategories}
          categoryPrefs={categoryPrefs}
        />
      )}

      {/* MODE 1: CATEGORIES */}
      {!hasActiveSearch && mode === 'categories' && (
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
                      {formatAnimatedMoney(row.amountUAH, anim.ease, lang, displayCurrency, rates, false)}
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

                {/* Subtle reference to Relatives' utilities (NOT included in personal Expenses total; viewable inside Подробнее) */}
                {row.isUtilitiesCat &&
                  txType === 'expense' &&
                  utilitiesPeriodSplit.relativesUAH > 0 && (
                    <div
                      data-testid="analytics-cat-utilities-relatives-hint"
                      className="flex items-center justify-between gap-1.5 pt-0.5 text-[11px] font-extrabold tabular-nums text-amber-600 dark:text-amber-300"
                    >
                      <span>
                        👨‍👩‍👧 {pickLang(lang, 'Relatives (inside Details)', 'Родственники (внутри «Подробнее»)', 'Родичі (всередині «Детальніше»)')}
                      </span>
                      <span>
                        {formatAnimatedMoney(utilitiesPeriodSplit.relativesUAH, anim.ease, lang, displayCurrency, rates, false)}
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
      {!hasActiveSearch && mode === 'period' && (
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
                onClick={() => {
                  setGrouping(gKey);
                  setShowAllPeriodRows(false);
                  if (isAllTime) {
                    setUserForcedAllTimeDay(gKey === 'day');
                  }
                }}
                className={`period-group-chip ${effectivePeriodGrouping === gKey ? 'active' : ''}`}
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
                      <clipPath id="period-line-reveal">
                        <rect
                          x={pPadL - 12}
                          y={0}
                          width={Math.max(0, (pPlotW + 24) * anim.ease)}
                          height={pBaseY + 12}
                        />
                      </clipPath>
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
                            fillOpacity="0.65"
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
                                  fillOpacity={Math.min(1, anim.raw * 1.8)}
                                  fontSize="9.5"
                                  fontWeight="800"
                                >
                                  {formatAnimatedCompactChartNumber(
                                    b.valueUAH,
                                    anim.ease,
                                    displayCurrency,
                                    rates
                                  )}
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
                            <g clipPath="url(#period-line-reveal)">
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
                              />
                              {pts.map((pt) => (
                                <g key={pt.bucket.key}>
                                  <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={3.6}
                                    fill="#ffffff"
                                    stroke={accentColor}
                                    strokeWidth={2.2}
                                  />
                                  {showChartNumbers && pt.bucket.valueUAH > 0 && (
                                    <text
                                      x={pt.x}
                                      y={Math.max(12, pt.y - 8)}
                                      textAnchor="middle"
                                      fill="currentColor"
                                      fontSize="9.5"
                                      fontWeight="800"
                                    >
                                      {formatAnimatedCompactChartNumber(
                                        pt.bucket.valueUAH,
                                        anim.ease,
                                        displayCurrency,
                                        rates
                                      )}
                                    </text>
                                  )}
                                </g>
                              ))}
                            </g>
                            {pts.map((pt) => (
                              <text
                                key={`lbl-${pt.bucket.key}`}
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
                            ))}
                          </g>
                        );
                      })()
                    )}
                  </svg>
                </div>
              </div>

              {/* Period breakdown list with pagination for large All-Time ranges */}
              <div className="space-y-1.5">
                {(showAllPeriodRows ? periodBuckets : periodBuckets.slice(0, 24)).map((b) => (
                  <div
                    key={b.key}
                    className="app-subsurface px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-bold text-muted whitespace-normal break-words leading-snug">{b.fullLabel}</span>
                    <span className="font-black tabular-nums shrink-0">
                      {formatAnimatedMoney(b.valueUAH, anim.ease, lang, displayCurrency, rates, false)}
                    </span>
                  </div>
                ))}
                {periodBuckets.length > 24 && (
                  <button
                    type="button"
                    onClick={() => setShowAllPeriodRows((prev) => !prev)}
                    className="w-full py-2 px-3 rounded-xl app-subsurface text-xs font-extrabold text-indigo-600 dark:text-indigo-400 hover:opacity-90 transition-opacity"
                  >
                    {showAllPeriodRows
                      ? pickLang(lang, 'Collapse list', 'Свернуть список', 'Згорнути список')
                      : pickLang(
                          lang,
                          `Show all (${periodBuckets.length})`,
                          `Показать все (${periodBuckets.length})`,
                          `Показати всі (${periodBuckets.length})`
                        )}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
});
