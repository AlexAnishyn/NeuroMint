import React, { Suspense, lazy, startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, FileSpreadsheet, Mic, Moon, Sun, X } from 'lucide-react';
import { HeroBalanceCard } from './components/HeroBalanceCard';
import { NeuroMintLogo } from './components/NeuroMintLogo';
import { OperationsTab, type BulkTransactionPatch } from './components/OperationsTab';
import type { PlanEditorTarget } from './components/PlanEditorModal';
import { SplashLoader } from './components/SplashLoader';
import type { BulkUtilityPatch } from './components/UtilitiesTab';

const AnalyticsTab = lazy(() =>
  import('./components/AnalyticsTab').then((m) => ({ default: m.AnalyticsTab }))
);
const AppLockScreen = lazy(() =>
  import('./components/AppLockScreen').then((m) => ({ default: m.AppLockScreen }))
);
const CalendarModal = lazy(() =>
  import('./components/CalendarModal').then((m) => ({ default: m.CalendarModal }))
);
const ConfirmDeleteModal = lazy(() =>
  import('./components/ConfirmDeleteModal').then((m) => ({ default: m.ConfirmDeleteModal }))
);
const FullscreenChartModal = lazy(() =>
  import('./components/FullscreenChartModal').then((m) => ({ default: m.FullscreenChartModal }))
);
const PicturesTab = lazy(() =>
  import('./components/PicturesTab').then((m) => ({ default: m.PicturesTab }))
);
const PlanEditorModal = lazy(() =>
  import('./components/PlanEditorModal').then((m) => ({ default: m.PlanEditorModal }))
);
const PlanTab = lazy(() =>
  import('./components/PlanTab').then((m) => ({ default: m.PlanTab }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const TransactionModal = lazy(() =>
  import('./components/TransactionModal').then((m) => ({ default: m.TransactionModal }))
);
const UnifiedDatePickerModal = lazy(() =>
  import('./components/UnifiedDatePickerModal').then((m) => ({ default: m.UnifiedDatePickerModal }))
);
const UtilitiesTab = lazy(() =>
  import('./components/UtilitiesTab').then((m) => ({ default: m.UtilitiesTab }))
);
const UtilityHeroChartCard = lazy(() =>
  import('./components/UtilityHeroChartCard').then((m) => ({ default: m.UtilityHeroChartCard }))
);
const UtilityModal = lazy(() =>
  import('./components/UtilityModal').then((m) => ({ default: m.UtilityModal }))
);
const VoiceModal = lazy(() =>
  import('./components/VoiceModal').then((m) => ({ default: m.VoiceModal }))
);
import {
  EXPENSE_CATEGORIES,
  I18N,
  INCOME_CATEGORIES,
  INITIAL_TRANSACTIONS,
  STORAGE_KEY_COUNTRY,
  STORAGE_KEY_DEFCURR,
  STORAGE_KEY_LANG,
  STORAGE_KEY_ONBOARDED,
  STORAGE_KEY_PLAN,
  STORAGE_KEY_RATES,
  STORAGE_KEY_SCALE,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_THEME,
  STORAGE_KEY_TX,
  UTILITIES_CATEGORY_ID,
  pickLang,
  setActiveCategoryOverrides,
} from './data/constants';
import type {
  ActiveTab,
  CategoryLimit,
  CurrencyCode,
  ExchangeRates,
  FullscreenChartPayload,
  LangCode,
  OperationsFilter,
  SavingsGoal,
  Transaction,
  TxType,
  UiStyle,
  UtilityPayerFilter,
  UtilityRecord,
  UtilityServiceDef,
} from './types';
import { pad2 } from './utils/analyticsMath';
import { availableCurrenciesForCountry, convertCurrency, formatMoney, toUAH, txAmountUAH } from './utils/currency';
import { detectBrowserLocalization, getDefaultCurrencyForCountry } from './utils/localization';
import {
  computeAvailableForGoalUAH,
  computePlanBalanceSummary,
  getPlanMonth,
  limitsAreHealthy,
  validateGoalSavedAmount,
} from './utils/forecastMath';
import type { CreatedGoogleSheetResult } from './utils/googleSheetsTemplate';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const GOOGLE_DRIVE_PENDING_REDIRECT_KEY = 'neuromint_google_drive_redirect_pending';
type GoogleSheetsModule = typeof import('./utils/googleSheetsTemplate');
let cachedGoogleSheetsMod: GoogleSheetsModule | null = null;
function loadGoogleSheetsModule(): Promise<GoogleSheetsModule> {
  if (cachedGoogleSheetsMod) return Promise.resolve(cachedGoogleSheetsMod);
  return import('./utils/googleSheetsTemplate').then((mod) => {
    cachedGoogleSheetsMod = mod;
    return mod;
  });
}
import {
  MONOBANK_CONFIG_EVENT,
  MONOBANK_RATE_LIMIT_MS,
  MONOBANK_SYNCING_EVENT,
  MonobankApiError,
  buildMonobankNotificationPayload,
  computeAutoSyncFromSec,
  convertMonobankStatementWithLocalization,
  convertNativePendingItemsToTransactions,
  convertNativePendingItemsToTransactionsSync,
  dedupeUnnotifiedTransactions,
  fetchMonobankStatementSince,
  formatMonobankAccountLabel,
  loadMonobankConfig,
  mergeMonobankTransactions,
  pickNextAccountForAutoSync,
  resolveMonobankNotificationChannel,
  saveMonobankConfig,
  stripLegacyDemoMonobankTransactions,
  type MonobankNotificationPayload,
} from './utils/monobankSync';
import type { SmartImportResult } from './utils/smartSpreadsheetParser';
import type { UtilitiesImportResult } from './utils/utilitiesSpreadsheet';
import {
  loadSecurityConfig,
  saveSecurityConfig,
  shouldLockOnStartup,
  type AppSecurityConfig,
} from './utils/appSecurity';
import { isSpeechAutoLockSuppressed } from './utils/speechInput';
import {
  createCustomCategory,
  deleteAnyCategory,
  editAnyCategory,
  getCategoriesForType,
  loadCategoryPrefs,
  loadCustomCategories,
  mergeCategoryPrefs,
  mergeCustomCategories,
  restoreHiddenBuiltInCategories,
  saveCategoryPrefs,
  saveCustomCategories,
  type CategoryCustomizationState,
  type CustomCategoryDef,
} from './utils/customCategories';
import {
  ackNativeMonobankPending,
  drainNativeMonobankPending,
  loadAutoBackupEnabled,
  loadAutoBackupMeta,
  loadMonobankNotificationsEnabled,
  notifyNewMonobankTransactions,
  openAutoBackupFolder,
  saveAutoBackupEnabled,
  syncNativeMonobankBackground,
  writeAutoBackupSnapshot,
  type AutoBackupMeta,
} from './utils/autoBackup';
import {
  addUtilityService,
  buildCombinedUtilityEntries,
  deleteUtilityService,
  filterCombinedUtilitiesByPeriod,
  filterCombinedUtilitiesBySearch,
  filterUtilitiesByPeriod,
  isUtilityCategory,
  loadUtilities,
  loadUtilityServices,
  normalizeUtilityServiceKey,
  sanitizeUtilityRecord,
  saveUtilities,
  saveUtilityServices,
  updateUtilityService,
} from './utils/utilities';
import { filterTransactionsBySearch } from './utils/operationsSearch';
import {
  evaluateDoubleBackExit,
  popTabHistory,
  pushTabHistory,
  resolveBackAction,
} from './utils/backNavigation';
import { hasActiveVoiceDraft } from './utils/voiceDraftStorage';
import { getDatedRecordYearBoundsCached } from './utils/calendarCache';
import { useAppStore } from './store/useAppStore';
import {
  flushPendingDbWrites,
  hydrateAppDataFromDb,
  scheduleDbPersistKv,
  scheduleDbPersistTransactions,
  scheduleDbPersistUtilities,
} from './utils/appDb';
import {
  buildExcelTemplateOffThread,
  buildUtilitiesExportOffThread,
  buildUtilitiesTemplateOffThread,
  parseTransactionsSpreadsheetOffThread,
  parseUtilitiesSpreadsheetOffThread,
} from './utils/spreadsheetWorkerClient';

function safeStorageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, val: string): void {
  try {
    localStorage.setItem(key, val);
  } catch {
    // ignore quota errors
  }
}

interface UnifiedDateRequest {
  value: string;
  title: string;
  allowClear: boolean;
  onSelect: (iso: string) => void;
}

export default function App() {
  const now = useMemo(() => new Date(), []);

  const { autostart, forceSplash, gdriveTemplate, urlLang, urlCurrency } = useMemo(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const rawLang = sp.get('lang');
      const rawCurr = sp.get('currency');
      const urlLang: LangCode | null =
        rawLang === 'en' || rawLang === 'uk' || rawLang === 'ru' ? rawLang : null;
      const urlCurrency: CurrencyCode | null =
        rawCurr === 'UAH' || rawCurr === 'USD' || rawCurr === 'EUR' || rawCurr === 'RUB'
          ? rawCurr
          : null;
      return {
        autostart: sp.get('autostart') === '1',
        forceSplash: sp.get('splash') === '1',
        gdriveTemplate: sp.get('gdrive_template') === '1',
        urlLang,
        urlCurrency,
      };
    } catch {
      return {
        autostart: false,
        forceSplash: false,
        gdriveTemplate: false,
        urlLang: null as LangCode | null,
        urlCurrency: null as CurrencyCode | null,
      };
    }
  }, []);

  const detectedInitLocale = useMemo(() => detectBrowserLocalization(), []);

  // Settings & preferences
  const [onboarded, setOnboarded] = useState<boolean>(() => {
    if (autostart || forceSplash || gdriveTemplate) return true;
    return safeStorageGet(STORAGE_KEY_ONBOARDED) === '1';
  });
  const [countryId, setCountryId] = useState<string>(
    () => safeStorageGet(STORAGE_KEY_COUNTRY) || detectedInitLocale.countryId
  );
  const [lang, setLang] = useState<LangCode>(() => {
    if (urlLang) return urlLang;
    const stored = safeStorageGet(STORAGE_KEY_LANG);
    return stored === 'en' || stored === 'uk' || stored === 'ru'
      ? stored
      : detectedInitLocale.lang;
  });
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(() => {
    if (urlCurrency) return urlCurrency;
    const stored = safeStorageGet(STORAGE_KEY_DEFCURR);
    if (stored === 'UAH' || stored === 'USD' || stored === 'EUR' || stored === 'RUB') return stored;
    return detectedInitLocale.currency;
  });
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(() => {
    if (urlCurrency) return urlCurrency;
    const stored = safeStorageGet(STORAGE_KEY_DEFCURR);
    if (stored === 'UAH' || stored === 'USD' || stored === 'EUR' || stored === 'RUB') return stored;
    return detectedInitLocale.currency;
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => safeStorageGet(STORAGE_KEY_THEME) === '1');
  const [uiStyle, setUiStyle] = useState<UiStyle>(() => {
    const stored = safeStorageGet(STORAGE_KEY_STYLE);
    if (
      stored === 'base' ||
      stored === 'minimal' ||
      stored === 'glass' ||
      stored === 'neomorph' ||
      stored === 'organic' ||
      stored === 'gothic'
    ) {
      return stored;
    }
    return 'base';
  });
  const [uiScale, setUiScale] = useState<number>(() => {
    const n = Number(safeStorageGet(STORAGE_KEY_SCALE));
    if (n >= 85 && n <= 125) return n;
    return 100;
  });

  // Exchange rates
  const [rates, setRates] = useState<ExchangeRates>(() => {
    try {
      const raw = safeStorageGet(STORAGE_KEY_RATES);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.USD && p.EUR && p.RUB) return p;
      }
    } catch {
      // ignore
    }
    return { USD: 41.5, EUR: 45.2, RUB: 0.47 };
  });

  // Core data & period/navigation slices managed via Zustand store (prevents unnecessary root re-renders & decouples state)
  const transactions = useAppStore((s) => s.transactions);
  const setTransactions = useAppStore((s) => s.setTransactions);
  const isDemoSeed = useAppStore((s) => s.isDemoSeed);
  const limits = useAppStore((s) => s.limits);
  const setLimits = useAppStore((s) => s.setLimits);
  const goals = useAppStore((s) => s.goals);
  const setGoals = useAppStore((s) => s.setGoals);
  const customCategories = useAppStore((s) => s.customCategories);
  const setCustomCategories = useAppStore((s) => s.setCustomCategories);
  const categoryPrefs = useAppStore((s) => s.categoryPrefs);
  const setCategoryPrefs = useAppStore((s) => s.setCategoryPrefs);

  // Hybrid Utilities log: relatives' payments stored here (never change personal balance),
  // automatically combined with personal 💡 Коммуналка expenses from Operations in Utilities & Analytics!
  const utilities = useAppStore((s) => s.utilities);
  const setUtilities = useAppStore((s) => s.setUtilities);
  const utilityServices = useAppStore((s) => s.utilityServices);
  const setUtilityServices = useAppStore((s) => s.setUtilityServices);
  const utilityServiceKey = useAppStore((s) => s.utilityServiceKey);
  const setUtilityServiceKey = useAppStore((s) => s.setUtilityServiceKey);
  const utilityPayerFilter = useAppStore((s) => s.utilityPayerFilter);
  const setUtilityPayerFilter = useAppStore((s) => s.setUtilityPayerFilter);
  const applyDbHydration = useAppStore((s) => s.applyDbHydration);

  const [analyticsDrillRequest, setAnalyticsDrillRequest] = useState<{
    category: string;
    type: TxType;
    payerFilter?: UtilityPayerFilter;
    nonce: number;
  } | null>(null);

  // Sync category display overrides immediately on render so getCategoryDisplayName stays reactive everywhere
  setActiveCategoryOverrides(categoryPrefs.overrides);

  // Auto-backup state
  const [autoBackupEnabled, setAutoBackupEnabled] = useState<boolean>(() =>
    loadAutoBackupEnabled()
  );
  const [autoBackupMeta, setAutoBackupMeta] = useState<AutoBackupMeta | null>(() =>
    loadAutoBackupMeta()
  );

  // Dexie IndexedDB startup hydration & automatic one-time migration from localStorage
  const skipHydratedTxSaveRef = useRef(false);
  const skipHydratedUtilSaveRef = useRef(false);
  useEffect(() => {
    let cancelled = false;
    const snap = useAppStore.getState();
    void hydrateAppDataFromDb({
      transactions: snap.transactions,
      isDemoSeed: snap.isDemoSeed,
      utilities: snap.utilities,
      limits: snap.limits,
      goals: snap.goals,
      customCategories: snap.customCategories,
      categoryPrefs: snap.categoryPrefs,
      utilityServices: snap.utilityServices,
    }).then((hydrated) => {
      if (cancelled) return;
      const preHydrationTxs = useAppStore.getState().transactions;
      const hasStartupMonoExtras =
        hydrated.source === 'indexeddb' &&
        Boolean(hydrated.transactions) &&
        (() => {
          const hydratedIds = new Set((hydrated.transactions || []).map((t) => t.id));
          return preHydrationTxs.some(
            (t) => typeof t.id === 'string' && t.id.startsWith('mono_') && !hydratedIds.has(t.id)
          );
        })();
      if (hydrated.source === 'indexeddb') {
        if (hydrated.transactions && !hasStartupMonoExtras) skipHydratedTxSaveRef.current = true;
        if (hydrated.utilities) skipHydratedUtilSaveRef.current = true;
      }
      applyDbHydration(hydrated);
      const mergedTxs = useAppStore.getState().transactions;
      syncNativeMonobankBackground(
        loadMonobankConfig(),
        langRef.current,
        mergedTxs.map((t) => t.id)
      );
    });

    const onFlush = () => {
      void flushPendingDbWrites();
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingDbWrites();
      }
    };
    window.addEventListener('pagehide', onFlush);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', onFlush);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [applyDbHydration]);

  const customCatMountedRef = useRef(false);
  useEffect(() => {
    if (!customCatMountedRef.current) {
      customCatMountedRef.current = true;
      return;
    }
    saveCustomCategories(customCategories);
    scheduleDbPersistKv('customCategories', customCategories);
  }, [customCategories]);

  const catPrefsMountedRef = useRef(false);
  useEffect(() => {
    setActiveCategoryOverrides(categoryPrefs.overrides);
    if (!catPrefsMountedRef.current) {
      catPrefsMountedRef.current = true;
      return;
    }
    saveCategoryPrefs(categoryPrefs);
    scheduleDbPersistKv('categoryPrefs', categoryPrefs);
  }, [categoryPrefs]);

  const utilitiesMountedRef = useRef(false);
  useEffect(() => {
    if (!utilitiesMountedRef.current) {
      utilitiesMountedRef.current = true;
      return;
    }
    if (skipHydratedUtilSaveRef.current) {
      skipHydratedUtilSaveRef.current = false;
      return;
    }
    scheduleDbPersistUtilities(utilities);
  }, [utilities]);

  const utilServicesMountedRef = useRef(false);
  useEffect(() => {
    if (!utilServicesMountedRef.current) {
      utilServicesMountedRef.current = true;
      return;
    }
    saveUtilityServices(utilityServices);
    scheduleDbPersistKv('utilityServices', utilityServices);
  }, [utilityServices]);

  // Navigation & period state (Zustand keep-alive memory preserves search, filters, drilldowns & scroll across tabs)
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const tabHistory = useAppStore((s) => s.tabHistory);
  const setTabHistory = useAppStore((s) => s.setTabHistory);
  const opsSearchQuery = useAppStore((s) => s.opsSearchQuery);
  const setOpsSearchQuery = useAppStore((s) => s.setOpsSearchQuery);
  const utilSearchQuery = useAppStore((s) => s.utilSearchQuery);
  const setUtilSearchQuery = useAppStore((s) => s.setUtilSearchQuery);
  const [opsSelectionActive, setOpsSelectionActive] = useState<boolean>(false);
  const [utilSelectionActive, setUtilSelectionActive] = useState<boolean>(false);
  const [analyticsDrillActive, setAnalyticsDrillActive] = useState<boolean>(false);
  const [pictureFullscreenOpen, setPictureFullscreenOpen] = useState<boolean>(false);
  const [opsClearSelSig, setOpsClearSelSig] = useState<number>(0);
  const [utilClearSelSig, setUtilClearSelSig] = useState<number>(0);
  const [analyticsCloseDrillSig, setAnalyticsCloseDrillSig] = useState<number>(0);
  const [pictureCloseFullscreenSig, setPictureCloseFullscreenSig] = useState<number>(0);
  const lastBackPressRef = useRef<number | null>(null);
  const mountedTabs = useAppStore((s) => s.mountedTabs);
  const setMountedTabs = useAppStore((s) => s.setMountedTabs);
  const tabScrollRef = useRef<Partial<Record<ActiveTab, number>>>({});
  const [picturesVisitCount, setPicturesVisitCount] = useState<number>(0);
  const handleSelectTab = useCallback(
    (nextTab: ActiveTab, opts?: { skipHistory?: boolean }) => {
      if (nextTab === activeTab) return;
      tabScrollRef.current[activeTab] = window.scrollY;
      if (!opts?.skipHistory) {
        setTabHistory((prev) => pushTabHistory(prev, activeTab, nextTab));
      }
      setMountedTabs((prev) => (prev[nextTab] ? prev : { ...prev, [nextTab]: true }));
      if (nextTab === 'pictures' && !mountedTabs.pictures) {
        setPicturesVisitCount((c) => c + 1);
      }
      setActiveTab(nextTab);
      window.requestAnimationFrame(() => {
        const savedY = tabScrollRef.current[nextTab] ?? 0;
        window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
      });
    },
    [activeTab, mountedTabs.pictures, setActiveTab, setMountedTabs, setTabHistory]
  );
  const opsFilter = useAppStore((s) => s.opsFilter);
  const setOpsFilter = useAppStore((s) => s.setOpsFilter);
  const activeYear = useAppStore((s) => s.activeYear);
  const setActiveYear = useAppStore((s) => s.setActiveYear);
  const activeMonth = useAppStore((s) => s.activeMonth);
  const setActiveMonth = useAppStore((s) => s.setActiveMonth);
  const activeRangeStart = useAppStore((s) => s.activeRangeStart);
  const setActiveRangeStart = useAppStore((s) => s.setActiveRangeStart);
  const activeRangeEnd = useAppStore((s) => s.activeRangeEnd);
  const setActiveRangeEnd = useAppStore((s) => s.setActiveRangeEnd);
  const isAllTime = useAppStore((s) => s.isAllTime);
  const setIsAllTime = useAppStore((s) => s.setIsAllTime);

  // Analytics visual state
  const [showChartNumbers, setShowChartNumbers] = useState<boolean>(false);
  const [fullscreenChart, setFullscreenChart] = useState<FullscreenChartPayload | null>(null);

  // Modals
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [txModalState, setTxModalState] = useState<{
    open: boolean;
    editing: Transaction | null;
    initialType: TxType;
  }>({ open: false, editing: null, initialType: 'expense' });
  const [utilityModalState, setUtilityModalState] = useState<{
    open: boolean;
    editing: UtilityRecord | null;
  }>({ open: false, editing: null });
  const [planEditorTarget, setPlanEditorTarget] = useState<PlanEditorTarget>(null);
  const [datePickerReq, setDatePickerReq] = useState<UnifiedDateRequest | null>(null);
  const [voiceDraftTick, setVoiceDraftTick] = useState(0);
  const handleVoiceDraftPresenceChange = useCallback(() => {
    setVoiceDraftTick((t) => t + 1);
  }, []);
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'tx' | 'tx-bulk' | 'utility' | 'utility-bulk' | 'utility-mixed-bulk';
    ids: string[];
    txIds?: string[];
    title?: string;
    message?: string;
    itemLabel?: string;
    itemDetail?: string;
  } | null>(null);

  const activeVoiceMode = activeTab === 'utilities' ? 'utilities' : 'budget';
  const hasWaitingVoiceDraft = useMemo(() => {
    void voiceDraftTick;
    return hasActiveVoiceDraft(activeVoiceMode);
  }, [activeVoiceMode, voiceDraftTick, voiceOpen]);

  // App Security (PIN & Biometric lock)
  const [securityConfig, setSecurityConfig] = useState<AppSecurityConfig>(() => loadSecurityConfig());
  const [isAppLocked, setIsAppLocked] = useState<boolean>(() => shouldLockOnStartup(loadSecurityConfig()));

  const handleUpdateSecurityConfig = useCallback((next: AppSecurityConfig) => {
    setSecurityConfig(next);
    saveSecurityConfig(next);
    if (!next.enabled) {
      setIsAppLocked(false);
    }
  }, []);

  useEffect(() => {
    if (!securityConfig.enabled || !securityConfig.autoLockOnHide) return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && !isSpeechAutoLockSuppressed()) {
        setIsAppLocked(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [securityConfig.enabled, securityConfig.autoLockOnHide]);

  // Google Sheets OAuth state (in-memory token only; Firebase Auth lazily loaded when Settings opens)
  const [googleAuth, setGoogleAuth] = useState<{
    signedIn: boolean;
    email: string | null;
    hasToken: boolean;
  }>({ signedIn: false, email: null, hasToken: false });
  const [googleSheetsBusy, setGoogleSheetsBusy] = useState(false);
  const [createdGoogleSheet, setCreatedGoogleSheet] = useState<CreatedGoogleSheetResult | null>(
    null
  );
  const [utilitiesSheetsBusy, setUtilitiesSheetsBusy] = useState(false);
  const [createdUtilitiesSheet, setCreatedUtilitiesSheet] =
    useState<CreatedGoogleSheetResult | null>(null);
  const [gdriveHandoffOpen, setGdriveHandoffOpen] = useState<boolean>(gdriveTemplate);

  useEffect(() => {
    if (!settingsOpen && !gdriveHandoffOpen && activeTab !== 'utilities') return;
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    void loadGoogleSheetsModule().then((mod) => {
      if (cancelled) return;
      unsubscribe = mod.initGoogleSheetsAuth((state) => {
        setGoogleAuth(state);
      });
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [settingsOpen, gdriveHandoffOpen, activeTab]);

  // Brief launch splash for returning users (tap anywhere to skip)
  const [launchSplashVisible, setLaunchSplashVisible] = useState<boolean>(() =>
    forceSplash ? true : !autostart && !gdriveTemplate && onboarded
  );
  const [launchSplashFading, setLaunchSplashFading] = useState<boolean>(false);

  useEffect(() => {
    if (!launchSplashVisible) return;
    const fadeDelay = forceSplash ? 4600 : 1650;
    const hideDelay = forceSplash ? 5000 : 2020;
    const fadeTimer = window.setTimeout(() => setLaunchSplashFading(true), fadeDelay);
    const hideTimer = window.setTimeout(() => setLaunchSplashVisible(false), hideDelay);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [launchSplashVisible, forceSplash]);

  // Signal native Android wrapper once React has mounted so the native splash fades cleanly with zero white flash
  useEffect(() => {
    try {
      const w = window as unknown as {
        NeuroMintReady?: { postMessage?: (msg: string) => void };
      };
      w.NeuroMintReady?.postMessage?.('ready');
    } catch {
      // ignore in browser
    }
  }, []);

  // Dynamic header title fit check (NM logo stays ALWAYS visible & scaled; only text title hides when tight or high zoom)
  const headerRowRef = useRef<HTMLDivElement | null>(null);
  const headerBrandRef = useRef<HTMLDivElement | null>(null);
  const headerControlsRef = useRef<HTMLDivElement | null>(null);
  const titleNaturalWidthRef = useRef<number>(96);
  const [hideHeaderTitle, setHideHeaderTitle] = useState<boolean>(false);

  // Dynamic #main-tabs overflow detection: reflow into 2x2 grid whenever enlarged labels won't fit in 4 columns
  const mainTabsRef = useRef<HTMLElement | null>(null);
  const [tabsWrapped2x2, setTabsWrapped2x2] = useState<boolean>(false);

  // Toast
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 2800);
  }, []);

  // Complete Google Account Picker redirect sign-in (only loads Firebase/Sheets bundle if returning from redirect)
  const redirectCheckedRef = useRef(false);
  useEffect(() => {
    if (redirectCheckedRef.current) return;
    redirectCheckedRef.current = true;
    let hasPendingRedirect = gdriveTemplate;
    if (!hasPendingRedirect) {
      try {
        hasPendingRedirect = Boolean(
          localStorage.getItem(GOOGLE_DRIVE_PENDING_REDIRECT_KEY) ||
            sessionStorage.getItem(GOOGLE_DRIVE_PENDING_REDIRECT_KEY)
        );
      } catch {
        hasPendingRedirect = false;
      }
    }
    if (!hasPendingRedirect) return;
    void (async () => {
      const sheetsMod = await loadGoogleSheetsModule();
      const redirectRes = await sheetsMod.completeGoogleSheetsRedirectSignIn();
      if (!redirectRes) return;
      setGoogleAuth({ signedIn: true, email: redirectRes.email, hasToken: true });
      if (redirectRes.shouldAutoCreateTemplate) {
        if (!gdriveTemplate) {
          setSettingsOpen(true);
        } else {
          setGdriveHandoffOpen(true);
        }
        setGoogleSheetsBusy(true);
        try {
          const created = await sheetsMod.createGoogleSheetsTemplate(lang, defaultCurrency, new Date());
          setCreatedGoogleSheet(created);
          showToast(
            pickLang(
              lang,
              'Ready on Google Drive — tap Open',
              'Готовый шаблон с примерами создан на Google Диске — нажмите «Открыть»',
              'Готовий шаблон із прикладами створено на Google Диску — натисніть «Відкрити»'
            )
          );
        } catch {
          showToast(
            pickLang(
              lang,
              'Google connected — tap "Save template to Google Drive" again',
              'Аккаунт Google подключён — нажмите «Сохранить образец на Google Диск» ещё раз',
              'Акаунт Google підключено — натисніть «Зберегти зразок на Google Диск» ще раз'
            )
          );
        } finally {
          setGoogleSheetsBusy(false);
        }
      }
    })();
  }, [defaultCurrency, lang, showToast]);

  // Sync theme, style, and scale to <html>
  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('dark-mode', darkMode);
    html.setAttribute('data-ui-style', uiStyle);
    html.style.fontSize = `${(uiScale / 100) * 16}px`;
    html.style.setProperty('--ui-scale', String(uiScale / 100));
    html.classList.toggle('high-zoom-layout', uiScale >= 115);
  }, [darkMode, uiStyle, uiScale]);

  // Persist core collections asynchronously to Dexie IndexedDB (with bounded localStorage mirror)
  const skipInitialTxSaveRef = useRef(!isDemoSeed);
  useEffect(() => {
    if (skipInitialTxSaveRef.current) {
      skipInitialTxSaveRef.current = false;
      return;
    }
    if (skipHydratedTxSaveRef.current) {
      skipHydratedTxSaveRef.current = false;
      return;
    }
    if (isDemoSeed) return;
    scheduleDbPersistTransactions(transactions);
  }, [transactions, isDemoSeed]);

  const planMountedRef = useRef(false);
  useEffect(() => {
    if (!planMountedRef.current) {
      planMountedRef.current = true;
      return;
    }
    scheduleDbPersistKv('plan', { limits, goals });
  }, [limits, goals]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_THEME, darkMode ? '1' : '0');
  }, [darkMode]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_STYLE, uiStyle);
  }, [uiStyle]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_SCALE, String(uiScale));
  }, [uiScale]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_LANG, lang);
  }, [lang]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_COUNTRY, countryId);
  }, [countryId]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_DEFCURR, defaultCurrency);
  }, [defaultCurrency]);

  // Live currency rate refresh (silent best-effort)
  useEffect(() => {
    let cancelled = false;
    fetch('https://open.er-api.com/v6/latest/UAH')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.rates) return;
        const next: ExchangeRates = {
          USD: data.rates.USD ? Number((1 / data.rates.USD).toFixed(2)) : 41.5,
          EUR: data.rates.EUR ? Number((1 / data.rates.EUR).toFixed(2)) : 45.2,
          RUB: data.rates.RUB ? Number((1 / data.rates.RUB).toFixed(3)) : 0.47,
        };
        setRates(next);
        safeStorageSet(STORAGE_KEY_RATES, JSON.stringify(next));
      })
      .catch(() => {
        // Keep cached fallback rates offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const dict = I18N[lang] || I18N.ru;
  const availableCurrencies = useMemo(
    () => availableCurrenciesForCountry(countryId, defaultCurrency),
    [countryId, defaultCurrency]
  );

  useEffect(() => {
    if (!availableCurrencies.includes(defaultCurrency)) {
      const nextCurr = availableCurrencies[0] || 'USD';
      setDefaultCurrency(nextCurr);
      setDisplayCurrency(nextCurr);
    } else if (!availableCurrencies.includes(displayCurrency)) {
      setDisplayCurrency(defaultCurrency);
    }
  }, [availableCurrencies, defaultCurrency, displayCurrency]);

  const periodLabel = useMemo(() => {
    if (isAllTime) return pickLang(lang, 'All time', 'Всё время', 'Весь час');
    if (activeRangeStart && activeRangeEnd) {
      if (activeRangeStart === activeRangeEnd) {
        const [y, m, d] = activeRangeStart.split('-').map(Number);
        return `${pad2(d)}.${pad2(m)}.${y}`;
      }
      const [sy, sm, sd] = activeRangeStart.split('-').map(Number);
      const [ey, em, ed] = activeRangeEnd.split('-').map(Number);
      if (sy === ey) {
        return `${pad2(sd)}.${pad2(sm)} – ${pad2(ed)}.${pad2(em)}.${ey}`;
      }
      return `${pad2(sd)}.${pad2(sm)}.${String(sy).slice(2)} – ${pad2(ed)}.${pad2(em)}.${String(ey).slice(2)}`;
    }
    return `${dict.months[activeMonth]} ${activeYear}`;
  }, [isAllTime, activeRangeStart, activeRangeEnd, activeMonth, activeYear, dict.months, lang]);

  // Measure header fit so logo + title fit comfortably at 100%, while at high zoom (115%+) only the title hides and the scaled logo stays visible alongside the full calendar period
  useEffect(() => {
    const measureHeaderFit = () => {
      if (uiScale >= 115) {
        setHideHeaderTitle(true);
        return;
      }
      const row = headerRowRef.current;
      const controls = headerControlsRef.current;
      const brand = headerBrandRef.current;
      if (!row || !controls) return;

      const titleEl = brand?.querySelector('#header-app-title') as HTMLElement | null;
      const logoEl = brand?.querySelector('.header-brand-logo') as HTMLElement | null;
      const logoW = logoEl ? logoEl.offsetWidth : Math.round(34 * (uiScale / 100));
      if (titleEl && titleEl.offsetWidth > 0) {
        titleNaturalWidthRef.current = titleEl.scrollWidth;
      } else {
        titleNaturalWidthRef.current = Math.round(108 * (uiScale / 100));
      }

      const cs = window.getComputedStyle(row);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const availableW = row.clientWidth - padX;
      const neededW = logoW + 4 + titleNaturalWidthRef.current + controls.scrollWidth + 4;
      setHideHeaderTitle(neededW > availableW + 2);
    };

    const rafId = window.requestAnimationFrame(measureHeaderFit);
    window.addEventListener('resize', measureHeaderFit);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measureHeaderFit).catch(() => {});
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measureHeaderFit);
    };
  }, [uiScale, uiStyle, periodLabel, lang]);

  // Measure #main-tabs label widths against 5-column slot width so tabs smoothly switch to balanced 3+2 wrapped grid before clipping
  useEffect(() => {
    const measureTabsFit = () => {
      if (uiScale >= 115) {
        setTabsWrapped2x2(true);
        return;
      }
      const nav = mainTabsRef.current;
      if (!nav) return;
      const cs = window.getComputedStyle(nav);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const colWidth5 = (nav.clientWidth - padX - 16) / 5;
      const labels = Array.from(nav.querySelectorAll<HTMLElement>('.tab-label-text'));
      const maxLabelW = labels.reduce((max, el) => Math.max(max, el.scrollWidth), 0);
      setTabsWrapped2x2(maxLabelW + 10 > colWidth5);
    };

    const rafId = window.requestAnimationFrame(measureTabsFit);
    window.addEventListener('resize', measureTabsFit);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && mainTabsRef.current) {
      ro = new ResizeObserver(measureTabsFit);
      ro.observe(mainTabsRef.current);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measureTabsFit).catch(() => {});
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measureTabsFit);
      ro?.disconnect();
    };
  }, [uiScale, uiStyle, lang]);

  const periodTransactions = useMemo(() => {
    if (isAllTime) return transactions;
    if (activeRangeStart && activeRangeEnd) {
      return transactions.filter((tx) => tx.date >= activeRangeStart && tx.date <= activeRangeEnd);
    }
    const ym = `${activeYear}-${pad2(activeMonth + 1)}`;
    return transactions.filter((tx) => tx.date && tx.date.startsWith(ym));
  }, [transactions, isAllTime, activeRangeStart, activeRangeEnd, activeYear, activeMonth]);

  const periodScope = useMemo(
    () => ({
      isAllTime,
      activeYear,
      activeMonth,
      activeRangeStart,
      activeRangeEnd,
    }),
    [isAllTime, activeYear, activeMonth, activeRangeStart, activeRangeEnd]
  );

  const periodUtilities = useMemo(
    () => filterUtilitiesByPeriod(utilities, periodScope),
    [utilities, periodScope]
  );

  // Unified combined utilities stream: computed only while Utilities tab is active
  const isUtilitiesTabActive = activeTab === 'utilities';
  const combinedAllUtilities = useMemo(
    () => (isUtilitiesTabActive ? buildCombinedUtilityEntries(transactions, utilities, rates) : []),
    [isUtilitiesTabActive, transactions, utilities, rates]
  );
  const combinedPeriodUtilities = useMemo(
    () => (isUtilitiesTabActive ? filterCombinedUtilitiesByPeriod(combinedAllUtilities, periodScope) : []),
    [isUtilitiesTabActive, combinedAllUtilities, periodScope]
  );

  const { totalIncomeUAH, totalExpenseUAH } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (let i = 0; i < periodTransactions.length; i += 1) {
      const tx = periodTransactions[i];
      const u = txAmountUAH(tx, rates);
      if (tx.type === 'income') inc += u;
      else exp += u;
    }
    return { totalIncomeUAH: inc, totalExpenseUAH: exp };
  }, [periodTransactions, rates]);

  // Deferred search queries keep text input responsive while filtering Hero totals
  const deferredOpsSearchQuery = useDeferredValue(opsSearchQuery);
  const deferredUtilSearchQuery = useDeferredValue(utilSearchQuery);

  // Dynamic Hero totals during Operations search (live reflection of currently shown rows)
  const { heroIncomeUAH, heroExpenseUAH } = useMemo(() => {
    if (activeTab !== 'operations' || !deferredOpsSearchQuery.trim()) {
      return { heroIncomeUAH: totalIncomeUAH, heroExpenseUAH: totalExpenseUAH };
    }
    // Preserve exact array reference when opsFilter === 'all' so MiniSearch WeakMap cache hits O(1)
    const byType =
      opsFilter === 'all'
        ? periodTransactions
        : periodTransactions.filter((tx) => tx.type === opsFilter);
    const matched = filterTransactionsBySearch(
      byType,
      deferredOpsSearchQuery,
      lang,
      displayCurrency,
      rates
    );
    let inc = 0;
    let exp = 0;
    for (let i = 0; i < matched.length; i += 1) {
      const u = txAmountUAH(matched[i], rates);
      if (matched[i].type === 'income') inc += u;
      else exp += u;
    }
    return { heroIncomeUAH: inc, heroExpenseUAH: exp };
  }, [
    activeTab,
    deferredOpsSearchQuery,
    totalIncomeUAH,
    totalExpenseUAH,
    periodTransactions,
    opsFilter,
    lang,
    displayCurrency,
    rates,
  ]);

  // Dynamic Utilities Hero entries during Utilities search
  const heroUtilitiesAll = useMemo(
    () =>
      !isUtilitiesTabActive
        ? combinedAllUtilities
        : deferredUtilSearchQuery.trim()
          ? filterCombinedUtilitiesBySearch(
              combinedAllUtilities,
              deferredUtilSearchQuery,
              displayCurrency,
              rates
            )
          : combinedAllUtilities,
    [isUtilitiesTabActive, combinedAllUtilities, deferredUtilSearchQuery, displayCurrency, rates]
  );
  const heroUtilitiesScoped = useMemo(
    () =>
      !isUtilitiesTabActive
        ? combinedPeriodUtilities
        : deferredUtilSearchQuery.trim()
          ? filterCombinedUtilitiesBySearch(
              combinedPeriodUtilities,
              deferredUtilSearchQuery,
              displayCurrency,
              rates
            )
          : combinedPeriodUtilities,
    [isUtilitiesTabActive, combinedPeriodUtilities, deferredUtilSearchQuery, displayCurrency, rates]
  );

  // Stable refs & memoized callbacks for keep-alive tabs so React.memo prevents hidden tabs from re-rendering
  const tabTransactionsRef = useRef(transactions);
  tabTransactionsRef.current = transactions;
  const tabUtilitiesRef = useRef(utilities);
  tabUtilitiesRef.current = utilities;

  const periodKey = useMemo(
    () =>
      isAllTime
        ? 'all'
        : activeRangeStart && activeRangeEnd
          ? `${activeRangeStart}_${activeRangeEnd}`
          : `${activeYear}-${activeMonth}`,
    [isAllTime, activeRangeStart, activeRangeEnd, activeYear, activeMonth]
  );

  const handleEditTransactionFromTab = useCallback((tx: Transaction) => {
    setTxModalState({ open: true, editing: tx, initialType: tx.type });
  }, []);
  const handleOpenCalendar = useCallback(() => setCalendarOpen(true), []);
  const handleCloseCalendar = useCallback(() => setCalendarOpen(false), []);
  const handleApplyCalendarMonth = useCallback((y: number, m: number) => {
    startTransition(() => {
      setActiveYear(y);
      setActiveMonth(m);
      setActiveRangeStart(null);
      setActiveRangeEnd(null);
      setIsAllTime(false);
    });
  }, []);
  const handleApplyCalendarRange = useCallback((s: string, e: string) => {
    startTransition(() => {
      setActiveRangeStart(s);
      setActiveRangeEnd(e);
      setIsAllTime(false);
      const [sy, sm] = s.split('-').map(Number);
      if (sy && sm) {
        setActiveYear(sy);
        setActiveMonth(sm - 1);
      }
    });
  }, []);
  const handleApplyCalendarAllTime = useCallback(() => {
    startTransition(() => {
      setIsAllTime(true);
      setActiveRangeStart(null);
      setActiveRangeEnd(null);
    });
  }, []);

  // Quietly warm CalendarModal & date picker chunks on idle so opening the calendar has 0ms load delay
  useEffect(() => {
    let cancelled = false;
    const warm = () => {
      if (cancelled) return;
      void import('./components/CalendarModal');
      void import('./components/UnifiedDatePickerModal');
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(warm, { timeout: 1400 });
      return () => {
        cancelled = true;
        w.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(warm, 700);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);
  const handleOpenFullscreen = useCallback((payload: FullscreenChartPayload) => {
    setFullscreenChart(payload);
  }, []);
  const handleToggleChartNumbers = useCallback(() => {
    setShowChartNumbers((v) => !v);
  }, []);
  const handleConsumeDrillRequest = useCallback(() => {
    setAnalyticsDrillRequest(null);
  }, []);
  const handleAddLimit = useCallback(() => setPlanEditorTarget({ kind: 'limit' }), []);
  const handleEditLimit = useCallback((lim: CategoryLimit) => {
    setPlanEditorTarget({ kind: 'limit', existing: lim });
  }, []);
  const handleAddGoal = useCallback(() => setPlanEditorTarget({ kind: 'goal' }), []);
  const handleEditGoal = useCallback((goal: SavingsGoal) => {
    setPlanEditorTarget({ kind: 'goal', existing: goal });
  }, []);
  const handleClearUtilityServiceFilter = useCallback(() => setUtilityServiceKey(null), []);
  const handleEditUtilityById = useCallback((utilId: string) => {
    const found = tabUtilitiesRef.current.find((u) => u.id === utilId);
    if (found) setUtilityModalState({ open: true, editing: found });
  }, []);
  const handleEditLinkedTransaction = useCallback((txId: string) => {
    const found = tabTransactionsRef.current.find((t) => t.id === txId);
    if (found) setTxModalState({ open: true, editing: found, initialType: found.type });
  }, []);
  const handleOpenAnalyticsFromUtilities = useCallback(() => {
    setAnalyticsDrillRequest({
      category: UTILITIES_CATEGORY_ID,
      type: 'expense',
      payerFilter: utilityPayerFilter,
      nonce: Date.now(),
    });
    handleSelectTab('analytics');
  }, [utilityPayerFilter, handleSelectTab]);

  const planMonth = useMemo(
    () => getPlanMonth(activeYear, activeMonth, activeRangeStart, activeRangeEnd, isAllTime),
    [activeYear, activeMonth, activeRangeStart, activeRangeEnd, isAllTime]
  );

  const healthyLimits = useMemo(
    () =>
      limitsAreHealthy(
        limits,
        transactions,
        planMonth.year,
        planMonth.month,
        defaultCurrency,
        rates
      ),
    [limits, transactions, planMonth.year, planMonth.month, defaultCurrency, rates]
  );

  const planBalanceSummary = useMemo(
    () => computePlanBalanceSummary(totalIncomeUAH, totalExpenseUAH, goals, defaultCurrency, rates),
    [totalIncomeUAH, totalExpenseUAH, goals, defaultCurrency, rates]
  );

  // Always default new transactions to actual today's date
  const defaultTxDateIso = useMemo(() => {
    const today = new Date();
    return `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;
  }, []);

  const openUnifiedDatePicker = useCallback(
    (currentIso: string, title: string, allowClear: boolean, onSelect: (iso: string) => void) => {
      setDatePickerReq({ value: currentIso, title, allowClear, onSelect });
    },
    []
  );

  const handleCycleCurrency = useCallback(() => {
    setDisplayCurrency((prev) => {
      const idx = availableCurrencies.indexOf(prev);
      return availableCurrencies[(idx + 1) % availableCurrencies.length] || defaultCurrency;
    });
  }, [availableCurrencies, defaultCurrency]);

  const handleSaveTransaction = (tx: Transaction, isEdit: boolean) => {
    setTransactions((prev) =>
      isEdit ? prev.map((item) => (item.id === tx.id ? tx : item)) : [tx, ...prev]
    );
    showToast(
      isEdit
        ? pickLang(lang, 'Transaction updated', 'Операция обновлена', 'Операцію оновлено')
        : pickLang(lang, 'Transaction added', 'Операция добавлена', 'Операцію додано')
    );
  };

  const handleDeleteTransaction = useCallback(
    (id: string) => {
      setTransactions((prev) => prev.filter((tx) => tx.id !== id));
      setTxModalState((prev) =>
        prev.open && prev.editing?.id === id ? { ...prev, open: false, editing: null } : prev
      );
      showToast(pickLang(lang, 'Transaction deleted', 'Операция удалена', 'Операцію видалено'));
    },
    [lang, showToast]
  );

  const handleDeleteTransactions = useCallback(
    (ids: string[]) => {
      if (!ids.length) return;
      const idSet = new Set(ids);
      setTransactions((prev) => prev.filter((tx) => !idSet.has(tx.id)));
      setTxModalState((prev) =>
        prev.open && prev.editing && idSet.has(prev.editing.id)
          ? { ...prev, open: false, editing: null }
          : prev
      );
      showToast(
        pickLang(
          lang,
          `Deleted ${ids.length} transaction(s)`,
          `Удалено операций: ${ids.length}`,
          `Видалено операцій: ${ids.length}`
        )
      );
    },
    [lang, showToast]
  );

  const requestDeleteTransaction = useCallback(
    (id: string) => {
      const tx = transactions.find((t) => t.id === id);
      const amtStr = tx
        ? formatMoney(txAmountUAH(tx, rates), lang, displayCurrency, rates, false)
        : '';
      setPendingDelete({
        kind: 'tx',
        ids: [id],
        title: pickLang(lang, 'Delete this operation?', 'Удалить эту операцию?', 'Видалити цю операцію?'),
        itemLabel: tx?.title || undefined,
        itemDetail: tx ? `${tx.type === 'income' ? '+' : '−'}${amtStr} · ${tx.date}` : undefined,
      });
    },
    [transactions, rates, lang, displayCurrency]
  );

  const requestDeleteTransactions = useCallback(
    (ids: string[]) => {
      if (!ids.length) return;
      if (ids.length === 1) {
        requestDeleteTransaction(ids[0]);
        return;
      }
      setPendingDelete({
        kind: 'tx-bulk',
        ids,
        title: pickLang(
          lang,
          `Delete ${ids.length} operations?`,
          `Удалить выбранные операции (${ids.length})?`,
          `Видалити обрані операції (${ids.length})?`
        ),
      });
    },
    [lang, requestDeleteTransaction]
  );

  const handleBulkUpdateTransactions = useCallback(
    (ids: string[], patch: BulkTransactionPatch) => {
      if (!ids.length) return;
      const idSet = new Set(ids);
      setTransactions((prev) =>
        prev.map((tx) => {
          if (!idSet.has(tx.id)) return tx;
          const nextType = patch.type ?? tx.type;
          let nextCategory = patch.category ?? tx.category;
          if (patch.type && !patch.category) {
            const validForType = getCategoriesForType(nextType, customCategories, categoryPrefs);
            if (!validForType.some((c) => c.id === nextCategory)) {
              nextCategory =
                validForType[0]?.id ||
                (nextType === 'income' ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[0].id);
            }
          }
          const nextCurrency = patch.currency ?? tx.currency;
          const nextAmountUAH =
            patch.currency && patch.currency !== tx.currency
              ? toUAH(tx.amount, nextCurrency, rates)
              : tx.amountUAH;
          const nextDate = patch.date ?? tx.date;
          return {
            ...tx,
            type: nextType,
            category: nextCategory,
            currency: nextCurrency,
            amountUAH: nextAmountUAH,
            date: nextDate,
          };
        })
      );
      showToast(
        pickLang(
          lang,
          `Updated ${ids.length} operation(s)`,
          `Обновлено операций: ${ids.length}`,
          `Оновлено операцій: ${ids.length}`
        )
      );
    },
    [customCategories, categoryPrefs, lang, rates, showToast]
  );

  const handleAddCustomCategory = useCallback(
    (name: string, emoji: string, type: TxType): CustomCategoryDef | null => {
      const res = createCustomCategory(name, emoji, type, customCategories);
      if (!res) return null;
      if (!res.duplicate) {
        setCustomCategories(res.list);
        showToast(
          pickLang(
            lang,
            `Category added: ${res.category.id}`,
            `Категория добавлена: ${res.category.id}`,
            `Категорію додано: ${res.category.id}`
          )
        );
      }
      return res.category;
    },
    [customCategories, lang, showToast]
  );

  const handleEditCategory = useCallback(
    (
      oldId: string,
      type: TxType,
      patch: { name: string; emoji: string; color?: string }
    ): string | null => {
      const res = editAnyCategory(oldId, type, patch, customCategories, categoryPrefs);
      if (!res) return null;
      setCustomCategories(res.customCategories);
      setCategoryPrefs(res.prefs);
      setActiveCategoryOverrides(res.prefs.overrides);
      if (res.renamedFromId && res.renamedFromId !== res.nextId) {
        const fromId = res.renamedFromId;
        const toId = res.nextId;
        setTransactions((prev) =>
          prev.map((tx) => (tx.category === fromId ? { ...tx, category: toId } : tx))
        );
        setLimits((prev) =>
          prev.map((lim) => (lim.category === fromId ? { ...lim, category: toId } : lim))
        );
      }
      showToast(pickLang(lang, 'Category updated', 'Категория обновлена', 'Категорію оновлено'));
      return res.nextId;
    },
    [customCategories, categoryPrefs, lang, showToast]
  );

  const handleDeleteCategory = useCallback(
    (id: string, type: TxType): string | null => {
      const res = deleteAnyCategory(id, type, customCategories, categoryPrefs);
      if (!res.deleted) {
        showToast(
          pickLang(
            lang,
            'Keep at least one category',
            'Должна остаться хотя бы одна категория',
            'Має залишитися хоча б одна категорія'
          )
        );
        return null;
      }
      setCustomCategories(res.customCategories);
      setCategoryPrefs(res.prefs);
      setActiveCategoryOverrides(res.prefs.overrides);
      showToast(pickLang(lang, 'Category removed', 'Категория удалена', 'Категорію видалено'));
      return res.fallbackId;
    },
    [customCategories, categoryPrefs, lang, showToast]
  );

  const handleRestoreHiddenCategories = useCallback(
    (type: TxType) => {
      const nextPrefs = restoreHiddenBuiltInCategories(type, categoryPrefs);
      setCategoryPrefs(nextPrefs);
      setActiveCategoryOverrides(nextPrefs.overrides);
      showToast(
        pickLang(
          lang,
          'Standard categories restored',
          'Стандартные категории восстановлены',
          'Стандартні категорії відновлено'
        )
      );
    },
    [categoryPrefs, lang, showToast]
  );

  // Autonomous Utilities CRUD (strictly separate from transactions / balance)
  const handleSaveUtility = useCallback(
    (record: UtilityRecord, isEdit: boolean) => {
      setUtilities((prev) =>
        isEdit ? prev.map((item) => (item.id === record.id ? record : item)) : [record, ...prev]
      );
      if (!isEdit) {
        setUtilityPayerFilter((prev) => (prev === 'mine' ? 'all' : prev));
      }
      showToast(
        isEdit
          ? pickLang(lang, 'Utility record updated', 'Запись коммуналки обновлена', 'Запис комуналки оновлено')
          : pickLang(lang, 'Utility record added', 'Запись коммуналки добавлена', 'Запис комуналки додано')
      );
    },
    [lang, showToast]
  );

  const handleDeleteUtility = useCallback(
    (id: string) => {
      setUtilities((prev) => prev.filter((item) => item.id !== id));
      setUtilityModalState((prev) =>
        prev.open && prev.editing?.id === id ? { ...prev, open: false, editing: null } : prev
      );
      showToast(pickLang(lang, 'Utility record deleted', 'Запись удалена', 'Запис видалено'));
    },
    [lang, showToast]
  );

  const handleDeleteUtilities = useCallback(
    (ids: string[]) => {
      if (!ids.length) return;
      const set = new Set(ids);
      setUtilities((prev) => prev.filter((item) => !set.has(item.id)));
      setUtilityModalState((prev) =>
        prev.open && prev.editing && set.has(prev.editing.id)
          ? { ...prev, open: false, editing: null }
          : prev
      );
      showToast(
        pickLang(
          lang,
          `Deleted ${ids.length} utility record(s)`,
          `Удалено записей: ${ids.length}`,
          `Видалено записів: ${ids.length}`
        )
      );
    },
    [lang, showToast]
  );

  const requestDeleteUtility = useCallback(
    (id: string) => {
      const rec = utilities.find((u) => u.id === id);
      const amtStr = rec
        ? formatMoney(toUAH(rec.amount, rec.currency, rates), lang, displayCurrency, rates, false)
        : '';
      setPendingDelete({
        kind: 'utility',
        ids: [id],
        title: pickLang(lang, 'Delete utility record?', 'Удалить запись коммуналки?', 'Видалити запис комуналки?'),
        itemLabel: rec?.title || undefined,
        itemDetail: rec ? `${amtStr} · ${rec.date}` : undefined,
      });
    },
    [utilities, rates, lang, displayCurrency]
  );

  const requestDeleteUtilities = useCallback(
    (ids: string[]) => {
      if (!ids.length) return;
      if (ids.length === 1) {
        requestDeleteUtility(ids[0]);
        return;
      }
      setPendingDelete({
        kind: 'utility-bulk',
        ids,
        title: pickLang(
          lang,
          `Delete ${ids.length} utility records?`,
          `Удалить выбранные записи (${ids.length})?`,
          `Видалити обрані записи (${ids.length})?`
        ),
      });
    },
    [lang, requestDeleteUtility]
  );

  const requestDeleteMixedUtilities = useCallback(
    ({ utilityIds, txIds }: { utilityIds: string[]; txIds: string[] }) => {
      const total = utilityIds.length + txIds.length;
      if (total === 0) return;
      if (utilityIds.length === 1 && txIds.length === 0) {
        requestDeleteUtility(utilityIds[0]);
        return;
      }
      if (txIds.length === 1 && utilityIds.length === 0) {
        requestDeleteTransaction(txIds[0]);
        return;
      }
      setPendingDelete({
        kind: 'utility-mixed-bulk',
        ids: utilityIds,
        txIds,
        title: pickLang(
          lang,
          `Delete ${total} selected records?`,
          `Удалить выбранные записи (${total})?`,
          `Видалити обрані записи (${total})?`
        ),
      });
    },
    [lang, requestDeleteUtility, requestDeleteTransaction]
  );

  const handleConfirmPendingDelete = useCallback(() => {
    if (!pendingDelete) return;
    const req = pendingDelete;
    setPendingDelete(null);
    if (req.kind === 'tx' && req.ids[0]) {
      handleDeleteTransaction(req.ids[0]);
    } else if (req.kind === 'tx-bulk') {
      handleDeleteTransactions(req.ids);
    } else if (req.kind === 'utility' && req.ids[0]) {
      handleDeleteUtility(req.ids[0]);
    } else if (req.kind === 'utility-bulk') {
      handleDeleteUtilities(req.ids);
    } else if (req.kind === 'utility-mixed-bulk') {
      const utilIds = req.ids || [];
      const linkedTxIds = req.txIds || [];
      const total = utilIds.length + linkedTxIds.length;
      if (utilIds.length > 0) {
        const uSet = new Set(utilIds);
        setUtilities((prev) => prev.filter((item) => !uSet.has(item.id)));
        setUtilityModalState((prev) =>
          prev.open && prev.editing && uSet.has(prev.editing.id)
            ? { ...prev, open: false, editing: null }
            : prev
        );
      }
      if (linkedTxIds.length > 0) {
        const tSet = new Set(linkedTxIds);
        setTransactions((prev) => prev.filter((tx) => !tSet.has(tx.id)));
        setTxModalState((prev) =>
          prev.open && prev.editing && tSet.has(prev.editing.id)
            ? { ...prev, open: false, editing: null }
            : prev
        );
      }
      if (total > 0) {
        showToast(
          pickLang(
            lang,
            `Deleted ${total} record(s)`,
            `Удалено записей: ${total}`,
            `Видалено записів: ${total}`
          )
        );
      }
    }
  }, [
    pendingDelete,
    handleDeleteTransaction,
    handleDeleteTransactions,
    handleDeleteUtility,
    handleDeleteUtilities,
    lang,
    showToast,
  ]);

  const handleBulkUpdateUtilities = useCallback(
    (ids: string[], patch: BulkUtilityPatch) => {
      if (!ids.length) return;
      const set = new Set(ids);
      setUtilities((prev) =>
        prev.map((item) => {
          if (!set.has(item.id)) return item;
          const nextCurr = patch.currency ?? item.currency;
          const nextAmountUAH =
            patch.currency && patch.currency !== item.currency
              ? toUAH(item.amount, nextCurr, rates)
              : item.amountUAH;
          return {
            ...item,
            ...(patch.service !== undefined ? { service: patch.service } : {}),
            currency: nextCurr,
            amountUAH: nextAmountUAH,
            date: patch.date ?? item.date,
          };
        })
      );
      showToast(
        pickLang(
          lang,
          `Updated ${ids.length} record(s)`,
          `Обновлено записей: ${ids.length}`,
          `Оновлено записів: ${ids.length}`
        )
      );
    },
    [lang, rates, showToast]
  );

  const handleBulkUpdateMixedUtilities = useCallback(
    ({ utilityIds, txIds }: { utilityIds: string[]; txIds: string[] }, patch: BulkUtilityPatch) => {
      const total = utilityIds.length + txIds.length;
      if (total === 0) return;
      if (utilityIds.length > 0) {
        const uSet = new Set(utilityIds);
        setUtilities((prev) =>
          prev.map((item) => {
            if (!uSet.has(item.id)) return item;
            const nextCurr = patch.currency ?? item.currency;
            const nextAmountUAH =
              patch.currency && patch.currency !== item.currency
                ? toUAH(item.amount, nextCurr, rates)
                : item.amountUAH;
            return {
              ...item,
              ...(patch.service !== undefined ? { service: patch.service } : {}),
              currency: nextCurr,
              amountUAH: nextAmountUAH,
              date: patch.date ?? item.date,
            };
          })
        );
      }
      if (txIds.length > 0) {
        const tSet = new Set(txIds);
        setTransactions((prev) =>
          prev.map((tx) => {
            if (!tSet.has(tx.id)) return tx;
            const nextCurr = patch.currency ?? tx.currency;
            const nextAmountUAH =
              patch.currency && patch.currency !== tx.currency
                ? toUAH(tx.amount, nextCurr, rates)
                : tx.amountUAH;
            return {
              ...tx,
              ...(patch.service !== undefined ? { utilityService: patch.service } : {}),
              currency: nextCurr,
              amountUAH: nextAmountUAH,
              date: patch.date ?? tx.date,
            };
          })
        );
      }
      showToast(
        pickLang(
          lang,
          `Updated ${total} record(s)`,
          `Обновлено записей: ${total}`,
          `Оновлено записів: ${total}`
        )
      );
    },
    [lang, rates, showToast]
  );

  const handleApplyVoiceUtilities = useCallback(
    (items: UtilityRecord[]) => {
      if (!items.length) return;
      setUtilities((prev) => [...items, ...prev]);
      setUtilityPayerFilter((prev) => (prev === 'mine' ? 'all' : prev));
      showToast(
        pickLang(
          lang,
          `Added ${items.length} utility record(s)`,
          `Добавлено записей коммуналки: ${items.length}`,
          `Додано записів комуналки: ${items.length}`
        )
      );
    },
    [lang, showToast]
  );

  // Editable Utility Services CRUD (renaming updates matching utility & linked operation titles!)
  const handleAddUtilityService = useCallback(
    (input: { label: string; icon: string; color: string }) => {
      setUtilityServices((prev) => addUtilityService(prev, input));
      showToast(
        pickLang(
          lang,
          `Service "${input.label}" added`,
          `Услуга «${input.label}» добавлена`,
          `Послугу «${input.label}» додано`
        )
      );
    },
    [lang, showToast]
  );

  const handleUpdateUtilityService = useCallback(
    (id: string, patch: { label: string; icon: string; color: string }) => {
      const res = updateUtilityService(utilityServices, id, patch);
      setUtilityServices(res.services);
      if (
        res.oldLabel &&
        res.newLabel &&
        normalizeUtilityServiceKey(res.oldLabel) !== normalizeUtilityServiceKey(res.newLabel)
      ) {
        const oldKey = normalizeUtilityServiceKey(res.oldLabel);
        const nextTitle = res.newLabel;
        setUtilities((prev) =>
          prev.map((u) => {
            const svcMatches = Boolean(
              u.service && normalizeUtilityServiceKey(u.service) === oldKey
            );
            const titleLiterallyOld = normalizeUtilityServiceKey(u.title) === oldKey;
            if (!svcMatches && !titleLiterallyOld) return u;
            return {
              ...u,
              ...(svcMatches ? { service: nextTitle } : {}),
              title: titleLiterallyOld ? nextTitle : u.title,
            };
          })
        );
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.type === 'expense' &&
            isUtilityCategory(tx.category) &&
            normalizeUtilityServiceKey(tx.title) === oldKey
              ? { ...tx, title: nextTitle }
              : tx
          )
        );
      }
      showToast(
        pickLang(lang, 'Service updated', 'Услуга обновлена', 'Послугу оновлено')
      );
    },
    [utilityServices, lang, showToast]
  );

  const handleDeleteUtilityService = useCallback(
    (id: string) => {
      setUtilityServices((prev) => deleteUtilityService(prev, id));
      showToast(pickLang(lang, 'Service removed', 'Услуга удалена', 'Послугу видалено'));
    },
    [lang, showToast]
  );

  const handleApplyVoiceTransactions = (txs: Transaction[]) => {
    setTransactions((prev) => [...txs, ...prev]);
    showToast(
      pickLang(
        lang,
        `Added ${txs.length} transaction(s)`,
        `Добавлено операций: ${txs.length}`,
        `Додано операцій: ${txs.length}`
      )
    );
  };

  const handleSaveLimit = (lim: CategoryLimit) => {
    setLimits((prev) => {
      const exists = prev.some((x) => x.id === lim.id);
      return exists ? prev.map((x) => (x.id === lim.id ? lim : x)) : [...prev, lim];
    });
    showToast(pickLang(lang, 'Limit saved', 'Лимит сохранён', 'Ліміт збережено'));
  };

  const handleDeleteLimit = (id: string) => {
    setLimits((prev) => prev.filter((x) => x.id !== id));
    showToast(pickLang(lang, 'Limit removed', 'Лимит удалён', 'Ліміт видалено'));
  };

  const shiftActivePeriod = (delta: number) => {
    if (activeRangeStart && activeRangeEnd) {
      const [sy, sm, sd] = activeRangeStart.split('-').map(Number);
      const [ey, em, ed] = activeRangeEnd.split('-').map(Number);
      const sDt = new Date(sy, sm - 1, sd);
      const eDt = new Date(ey, em - 1, ed);
      const spanDays = Math.max(1, Math.round((eDt.getTime() - sDt.getTime()) / 86400000) + 1);
      sDt.setDate(sDt.getDate() + delta * spanDays);
      eDt.setDate(eDt.getDate() + delta * spanDays);
      const nextStart = `${sDt.getFullYear()}-${pad2(sDt.getMonth() + 1)}-${pad2(sDt.getDate())}`;
      const nextEnd = `${eDt.getFullYear()}-${pad2(eDt.getMonth() + 1)}-${pad2(eDt.getDate())}`;
      setActiveRangeStart(nextStart);
      setActiveRangeEnd(nextEnd);
      setActiveYear(sDt.getFullYear());
      setActiveMonth(sDt.getMonth());
      setIsAllTime(false);
      return;
    }
    const nextDt = new Date(activeYear, activeMonth + delta, 1);
    setActiveYear(nextDt.getFullYear());
    setActiveMonth(nextDt.getMonth());
    setIsAllTime(false);
    setActiveRangeStart(null);
    setActiveRangeEnd(null);
  };

  const handleSaveGoal = useCallback(
    (goal: SavingsGoal): boolean => {
      const existing = goals.find((x) => x.id === goal.id);
      const curr = goal.currency || defaultCurrency;
      const prevSavedInGoalCurr = existing
        ? convertCurrency(
            Math.max(0, Number(existing.saved) || 0),
            existing.currency || defaultCurrency,
            curr,
            rates
          )
        : 0;
      const maxForGoalUAH = computeAvailableForGoalUAH(
        transactions,
        goals,
        defaultCurrency,
        rates,
        goal.id
      );

      const check = validateGoalSavedAmount(
        Number(goal.target) || 0,
        Number(goal.saved) || 0,
        prevSavedInGoalCurr,
        curr,
        maxForGoalUAH,
        rates
      );

      if (!check.ok) {
        if (check.reason === 'exceeds_target') {
          showToast(
            pickLang(
              lang,
              'Saved amount cannot exceed the goal target',
              'Сумма накопления не может превышать целевую сумму',
              'Сума накопичення не може перевищувати цільову суму'
            )
          );
          return false;
        }
        if (check.reason === 'exceeds_balance') {
          showToast(
            pickLang(
              lang,
              `Not enough balance for goal (available: ${formatMoney(check.availableBalanceUAH, lang, displayCurrency, rates, false)})`,
              `Недостаточно средств на балансе для цели (доступно: ${formatMoney(check.availableBalanceUAH, lang, displayCurrency, rates, false)})`,
              `Недостатньо коштів на балансі для цілі (доступно: ${formatMoney(check.availableBalanceUAH, lang, displayCurrency, rates, false)})`
            )
          );
          return false;
        }
        return false;
      }

      setGoals((prev) => {
        const exists = prev.some((x) => x.id === goal.id);
        return exists ? prev.map((x) => (x.id === goal.id ? goal : x)) : [...prev, goal];
      });
      showToast(pickLang(lang, 'Goal saved', 'Цель сохранена', 'Ціль збережено'));
      return true;
    },
    [goals, defaultCurrency, rates, transactions, lang, displayCurrency, showToast]
  );

  const handleDeleteGoal = useCallback(
    (id: string) => {
      setGoals((prev) => prev.filter((x) => x.id !== id));
      showToast(pickLang(lang, 'Goal removed', 'Цель удалена', 'Ціль видалено'));
    },
    [lang, showToast]
  );

  const handleTopUpGoal = useCallback(
    (goalId: string, amountInDisplayCurr: number): boolean => {
      const goal = goals.find((g) => g.id === goalId);
      if (!goal || amountInDisplayCurr <= 0) return false;
      const goalCurr = goal.currency || defaultCurrency;
      const addedInGoalCurr =
        Math.round(convertCurrency(amountInDisplayCurr, displayCurrency, goalCurr, rates) * 100) / 100;
      const prevSavedInGoalCurr = Math.max(0, Number(goal.saved) || 0);
      const nextSavedInGoalCurr = Math.round((prevSavedInGoalCurr + addedInGoalCurr) * 100) / 100;
      const maxForGoalUAH = computeAvailableForGoalUAH(
        transactions,
        goals,
        defaultCurrency,
        rates,
        goal.id
      );

      const check = validateGoalSavedAmount(
        Number(goal.target) || 0,
        nextSavedInGoalCurr,
        prevSavedInGoalCurr,
        goalCurr,
        maxForGoalUAH,
        rates
      );

      if (!check.ok) {
        if (check.reason === 'exceeds_target') {
          const remUAH = toUAH(check.remainingToTargetInCurr, goalCurr, rates);
          showToast(
            pickLang(
              lang,
              `Cannot exceed goal target (left: ${formatMoney(remUAH, lang, displayCurrency, rates, false)})`,
              `Нельзя добавить больше целевой суммы (осталось: ${formatMoney(remUAH, lang, displayCurrency, rates, false)})`,
              `Не можна додати більше цільової суми (залишилось: ${formatMoney(remUAH, lang, displayCurrency, rates, false)})`
            )
          );
          return false;
        }
        if (check.reason === 'exceeds_balance') {
          const curSavedUAH = toUAH(prevSavedInGoalCurr, goalCurr, rates);
          const remainingRoomUAH = Math.max(0, maxForGoalUAH - curSavedUAH);
          showToast(
            pickLang(
              lang,
              `Not enough free balance (available: ${formatMoney(remainingRoomUAH, lang, displayCurrency, rates, false)})`,
              `Недостаточно средств на балансе (доступно: ${formatMoney(remainingRoomUAH, lang, displayCurrency, rates, false)})`,
              `Недостатньо коштів на балансі (доступно: ${formatMoney(remainingRoomUAH, lang, displayCurrency, rates, false)})`
            )
          );
          return false;
        }
        return false;
      }

      setGoals((prev) =>
        prev.map((g) => (g.id === goalId ? { ...g, saved: nextSavedInGoalCurr } : g))
      );
      showToast(pickLang(lang, 'Goal topped up', 'Цель пополнена', 'Ціль поповнено'));
      return true;
    },
    [goals, defaultCurrency, displayCurrency, rates, transactions, lang, showToast]
  );

  const getExportJsonString = useCallback(() => {
    const payload = {
      version: 'neuromint-v9',
      exportedAt: new Date().toISOString(),
      transactions,
      limits,
      goals,
      customCategories,
      categoryPrefs,
      utilities,
    };
    return JSON.stringify(payload, null, 2);
  }, [transactions, limits, goals, customCategories, categoryPrefs, utilities]);

  // Automatic debounced backup to public Documents/Neuromint folder whenever data changes
  useEffect(() => {
    if (!autoBackupEnabled) return;
    const timer = window.setTimeout(() => {
      void writeAutoBackupSnapshot(transactions, limits, goals, customCategories, {
        categoryPrefs,
        utilities,
      }).then((meta) => {
        if (meta) setAutoBackupMeta(meta);
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [autoBackupEnabled, transactions, limits, goals, customCategories, categoryPrefs, utilities]);

  const handleToggleAutoBackup = useCallback(
    (enabled: boolean) => {
      setAutoBackupEnabled(enabled);
      saveAutoBackupEnabled(enabled);
      if (enabled) {
        void writeAutoBackupSnapshot(transactions, limits, goals, customCategories, {
          categoryPrefs,
          utilities,
          requestPermission: true,
        }).then((meta) => {
          if (meta) setAutoBackupMeta(meta);
          showToast(
            pickLang(
              lang,
              'Auto-backup enabled (Neuromint)',
              'Автобэкап включён (папка Neuromint)',
              'Автобекап увімкнено (папка Neuromint)'
            )
          );
        });
      } else {
        showToast(
          pickLang(lang, 'Auto-backup disabled', 'Автобэкап выключен', 'Автобекап вимкнено')
        );
      }
    },
    [transactions, limits, goals, customCategories, categoryPrefs, utilities, lang, showToast]
  );

  const handleRunAutoBackupNow = useCallback(() => {
    void writeAutoBackupSnapshot(transactions, limits, goals, customCategories, {
      categoryPrefs,
      utilities,
      requestPermission: true,
    }).then((meta) => {
      if (meta) {
        setAutoBackupMeta(meta);
        showToast(
          pickLang(
            lang,
            `Backup updated (${meta.txCount} ops)`,
            `Бэкап обновлён (${meta.txCount} опер.)`,
            `Бекап оновлено (${meta.txCount} опер.)`
          )
        );
      } else {
        showToast(pickLang(lang, 'Auto-backup failed', 'Ошибка автобэкапа', 'Помилка автобекапу'));
      }
    });
  }, [transactions, limits, goals, customCategories, categoryPrefs, utilities, lang, showToast]);

  const handleExportJson = () => {
    try {
      const jsonStr = getExportJsonString();
      const today = new Date();
      const fileName = `neuromint-backup-${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}.json`;

      const win = window as unknown as {
        NeuroMintExport?: { postMessage?: (msg: string) => void };
        __nmExportDone?: (saved: boolean) => void;
      };

      // Android APK native save via Flutter FilePicker.saveFile bridge
      if (win.NeuroMintExport && typeof win.NeuroMintExport.postMessage === 'function') {
        win.__nmExportDone = (saved: boolean) => {
          if (saved) {
            showToast(
              pickLang(
                lang,
                'Backup saved (.json)',
                'Резервная копия сохранена (.json)',
                'Резервну копію збережено (.json)'
              )
            );
          } else {
            showToast(
              pickLang(
                lang,
                'Export canceled',
                'Сохранение отменено',
                'Збереження скасовано'
              )
            );
          }
        };
        win.NeuroMintExport.postMessage(JSON.stringify({ fileName, content: jsonStr }));
        return;
      }

      // Standard web browser download
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 1000);
      showToast(
        pickLang(
          lang,
          'Backup downloaded (.json)',
          'Резервная копия сохранена (.json)',
          'Резервну копію збережено (.json)'
        )
      );
    } catch {
      showToast(pickLang(lang, 'Export failed', 'Ошибка экспорта', 'Помилка експорту'));
    }
  };

  const handleImportJsonText = (raw: string): boolean => {
    try {
      const cleaned = raw.replace(/^\uFEFF/, '').trim();
      const parsed = JSON.parse(cleaned);
      const normalizeTxList = (list: unknown[]): Transaction[] =>
        list
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item, idx) => {
            const amt = Math.abs(Number(item.amount) || 0);
            const currRaw = String(item.currency || defaultCurrency).toUpperCase();
            const curr: CurrencyCode =
              currRaw === 'USD' || currRaw === 'EUR' || currRaw === 'RUB' || currRaw === 'UAH'
                ? currRaw
                : defaultCurrency;
            const txType: TxType = item.type === 'income' ? 'income' : 'expense';
            const cat =
              typeof item.category === 'string' && item.category.trim()
                ? item.category.trim()
                : txType === 'income'
                  ? INCOME_CATEGORIES[0].id
                  : EXPENSE_CATEGORIES[7].id;
            const dt =
              typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
                ? item.date
                : defaultTxDateIso;
            return {
              id: typeof item.id === 'string' && item.id ? item.id : `tx_imp_${Date.now()}_${idx}`,
              title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : cat.replace(/^[^\s]+\s/, ''),
              amount: amt,
              currency: curr,
              amountUAH: Number(item.amountUAH) > 0 ? Number(item.amountUAH) : toUAH(amt, curr, rates),
              type: txType,
              category: cat,
              date: dt,
              goalId: typeof item.goalId === 'string' ? item.goalId : undefined,
              ...(typeof item.utilityService === 'string' && item.utilityService.trim()
                ? { utilityService: item.utilityService.trim().slice(0, 48) }
                : {}),
            };
          })
          .filter((tx) => tx.amount > 0);

      let importedCount = 0;
      if (Array.isArray(parsed)) {
        const nextTxs = normalizeTxList(parsed);
        if (!nextTxs.length) throw new Error('empty');
        setTransactions(nextTxs);
        importedCount = nextTxs.length;
      } else if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.transactions)) {
          const nextTxs = normalizeTxList(parsed.transactions);
          setTransactions(nextTxs);
          importedCount = nextTxs.length;
        }
        if (Array.isArray(parsed.limits)) setLimits(parsed.limits);
        if (Array.isArray(parsed.goals)) setGoals(parsed.goals);
        if (Array.isArray(parsed.customCategories)) {
          setCustomCategories((prev) => mergeCustomCategories(prev, parsed.customCategories));
        }
        if (parsed.categoryPrefs && typeof parsed.categoryPrefs === 'object') {
          setCategoryPrefs((prev) => {
            const merged = mergeCategoryPrefs(prev, parsed.categoryPrefs);
            setActiveCategoryOverrides(merged.overrides);
            return merged;
          });
        }
        if (Array.isArray(parsed.utilities)) {
          const nextUtils: UtilityRecord[] = [];
          for (let i = 0; i < parsed.utilities.length; i += 1) {
            const u = sanitizeUtilityRecord(
              parsed.utilities[i],
              rates,
              defaultTxDateIso,
              defaultCurrency,
              i
            );
            if (u) nextUtils.push(u);
          }
          setUtilities(nextUtils);
        }
      } else {
        throw new Error('invalid');
      }
      showToast(
        pickLang(
          lang,
          `Backup restored (${importedCount} items)`,
          `Данные восстановлены (${importedCount} опер.)`,
          `Дані відновлено (${importedCount} опер.)`
        )
      );
      return true;
    } catch {
      showToast(pickLang(lang, 'Invalid JSON format', 'Некорректный формат JSON', 'Некоректний формат JSON'));
      return false;
    }
  };

  const handleOpenAutoBackupFolder = () => {
    void openAutoBackupFolder(getExportJsonString()).then((res) => {
      if (res.opened === 'android_folder') {
        showToast(
          pickLang(
            lang,
            'Opened folder Neuromint',
            'Открыта папка Neuromint',
            'Відкрито папку Neuromint'
          )
        );
      } else if (res.opened === 'web_download') {
        showToast(
          pickLang(
            lang,
            'Backup file downloaded (neuromint-auto-backup.json)',
            'Файл бэкапа скачан (neuromint-auto-backup.json)',
            'Файл бекапу завантажено (neuromint-auto-backup.json)'
          )
        );
      } else {
        showToast(
          pickLang(
            lang,
            'Folder: Internal storage / Neuromint',
            'Папка файла: Внутренняя память / Neuromint',
            'Папка файлу: Внутрішня памʼять / Neuromint'
          )
        );
      }
    });
  };

  const handleImportJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      handleImportJsonText(String(reader.result || ''));
    };
    reader.onerror = () => {
      showToast(pickLang(lang, 'Could not read JSON file', 'Не удалось прочитать JSON файл', 'Не вдалося прочитати JSON файл'));
    };
    reader.readAsText(file);
  };

  const handleDownloadBinary = useCallback(
    (
      bytes: Uint8Array,
      fileName: string,
      mimeType: string,
      successToast: string,
      onNativeComplete?: (saved: boolean) => void
    ) => {
      try {
        const w = window as unknown as {
          NeuroMintExport?: { postMessage: (msg: string) => void };
          __nmExportDone?: (ok: boolean) => void;
        };
        if (w.NeuroMintExport && typeof w.NeuroMintExport.postMessage === 'function') {
          let bin = '';
          const chunk = 0x8000;
          for (let i = 0; i < bytes.length; i += chunk) {
            bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
          }
          const base64 = btoa(bin);
          w.__nmExportDone = (saved: boolean) => {
            if (saved) {
              showToast(successToast);
            }
            if (onNativeComplete) onNativeComplete(saved);
            delete w.__nmExportDone;
          };
          w.NeuroMintExport.postMessage(
            JSON.stringify({
              fileName,
              filename: fileName,
              mimeType,
              content: base64,
              isBase64: true,
            })
          );
          return;
        }

        const blob = new Blob(
          [bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer],
          {
            type: mimeType,
          }
        );
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1500);
        showToast(successToast);
      } catch {
        showToast(pickLang(lang, 'Export failed', 'Ошибка экспорта', 'Помилка експорту'));
      }
    },
    [lang, showToast]
  );

  const handleDownloadExcelTemplate = async () => {
    try {
      const { buffer, fileName } = await buildExcelTemplateOffThread(lang, defaultCurrency, new Date());
      handleDownloadBinary(
        new Uint8Array(buffer),
        fileName,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        pickLang(
          lang,
          'Excel template downloaded (.xlsx)',
          'Образец Excel скачан (.xlsx)',
          'Зразок Excel завантажено (.xlsx)'
        )
      );
    } catch {
      showToast(
        pickLang(
          lang,
          'Could not generate Excel template',
          'Не удалось создать образец Excel',
          'Не вдалося створити зразок Excel'
        )
      );
    }
  };

  const handleOpenGoogleSheetsTemplate = async () => {
    if (googleSheetsBusy) return;
    setCreatedGoogleSheet(null);
    setGoogleSheetsBusy(true);
    try {
      const sheetsMod = await loadGoogleSheetsModule();
      // On Android APK: build the styled .xlsx template and open it directly inside
      // Google Sheets (Google Таблицы) via native Android FileProvider Intent —
      // zero browser launch, zero localhost/run.app URLs, zero generic Share sheet.
      if (sheetsMod.isNativeGoogleSheetsOpenAvailable()) {
        const { buffer, fileName } = await buildExcelTemplateOffThread(lang, defaultCurrency, new Date());
        const outcome = await sheetsMod.tryOpenNativeGoogleSheets(buffer, fileName);
        if (outcome === 'sheets') {
          showToast(
            pickLang(
              lang,
              'Template opened in Google Sheets',
              'Образец открыт в Google Таблицах',
              'Зразок відкрито в Google Таблицях'
            )
          );
          return;
        }
        if (outcome === 'drive') {
          showToast(
            pickLang(
              lang,
              'Template opened in Google Drive',
              'Образец открыт в Google Диске',
              'Зразок відкрито в Google Диску'
            )
          );
          return;
        }
        if (outcome === 'viewer') {
          showToast(
            pickLang(
              lang,
              'Spreadsheet template opened',
              'Таблица открыта',
              'Таблицю відкрито'
            )
          );
          return;
        }
        handleDownloadBinary(
          new Uint8Array(buffer),
          fileName,
          XLSX_MIME,
          pickLang(
            lang,
            'Install Google Sheets — template saved (.xlsx)',
            'Установите Google Таблицы — файл сохранён (.xlsx)',
            'Встановіть Google Таблиці — файл збережено (.xlsx)'
          )
        );
        return;
      }

      // On Web browsers: sign in with Google, create the spreadsheet on Google Drive, and open it in Google Sheets
      let email = googleAuth.email;
      if (!sheetsMod.getCachedSheetsToken()) {
        const signed = await sheetsMod.signInForGoogleSheets();
        if (signed.redirected) {
          return;
        }
        email = signed.email;
        setGoogleAuth({ signedIn: true, email, hasToken: true });
      }
      const created = await sheetsMod.createGoogleSheetsTemplate(lang, defaultCurrency, new Date());
      setCreatedGoogleSheet(created);
      sheetsMod.openExternalUrlInNewTab(created.spreadsheetUrl);
      showToast(
        pickLang(
          lang,
          'Opened in Google Sheets',
          'Открыто в Google Таблицах',
          'Відкрито в Google Таблицях'
        )
      );
    } catch (err) {
      const code = (err as { code?: string; message?: string })?.code || '';
      const msg = (err as { message?: string })?.message || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast(
          pickLang(
            lang,
            'Google sign-in canceled',
            'Вход через Google отменён',
            'Вхід через Google скасовано'
          )
        );
      } else if (msg === 'AUTH_EXPIRED') {
        setGoogleAuth((prev) => ({ ...prev, hasToken: false }));
        showToast(
          pickLang(
            lang,
            'Google session expired — tap again to reconnect',
            'Сессия Google истекла — нажмите ещё раз для входа',
            'Сесія Google закінчилася — натисніть ще раз для входу'
          )
        );
      } else if (msg.startsWith('API_FORBIDDEN')) {
        setGoogleAuth((prev) => ({ ...prev, hasToken: false }));
        showToast(
          pickLang(
            lang,
            'Google Drive access was denied — confirm Drive permission when signing in',
            'Нет доступа к Google Диску — подтвердите доступ к Диску при выборе аккаунта',
            'Немає доступу до Google Диску — підтвердіть доступ до Диску при виборі акаунта'
          )
        );
      } else if (msg.startsWith('DRIVE_API_ERROR')) {
        showToast(
          pickLang(
            lang,
            'Google Drive upload failed — check internet connection and retry',
            'Не удалось загрузить файл на Google Диск — проверьте интернет и повторите',
            'Не вдалося завантажити файл на Google Диск — перевірте інтернет і повторіть'
          )
        );
      } else {
        showToast(
          pickLang(
            lang,
            'Could not connect Google Drive — allow popups and try again',
            'Не удалось открыть вход в Google Диск — разрешите всплывающие окна и повторите',
            'Не вдалося відкрити вхід у Google Диск — дозвольте спливаючі вікна і повторіть'
          )
        );
      }
    } finally {
      setGoogleSheetsBusy(false);
    }
  };

  const handleSignOutGoogleSheets = async () => {
    try {
      const sheetsMod = await loadGoogleSheetsModule();
      await sheetsMod.signOutGoogleSheets();
    } catch {
      // ignore
    }
    setGoogleAuth({ signedIn: false, email: null, hasToken: false });
    setCreatedGoogleSheet(null);
    setCreatedUtilitiesSheet(null);
    showToast(
      pickLang(
        lang,
        'Signed out of Google',
        'Вы вышли из аккаунта Google',
        'Ви вийшли з облікового запису Google'
      )
    );
  };

  // --- Utilities Tab: Export, Import & Google Sheets / Excel Template ---
  const handleExportUtilitiesXlsx = async () => {
    if (utilities.length === 0) {
      showToast(
        pickLang(
          lang,
          'No utility records to export yet',
          'Пока нет записей коммуналки для экспорта',
          'Поки немає записів комуналки для експорту'
        )
      );
      return;
    }
    try {
      const { buffer, fileName } = await buildUtilitiesExportOffThread(
        utilities,
        lang,
        defaultCurrency,
        new Date()
      );
      handleDownloadBinary(
        new Uint8Array(buffer),
        fileName,
        XLSX_MIME,
        pickLang(
          lang,
          `Exported ${utilities.length} utility bills (.xlsx)`,
          `Экспортировано записей коммуналки: ${utilities.length} (.xlsx)`,
          `Експортовано записів комуналки: ${utilities.length} (.xlsx)`
        )
      );
    } catch {
      showToast(
        pickLang(
          lang,
          'Could not export utilities Excel file',
          'Не удалось экспортировать Excel коммуналки',
          'Не вдалося експортувати Excel комуналки'
        )
      );
    }
  };

  const handleExportUtilitiesJson = async () => {
    if (utilities.length === 0) {
      showToast(
        pickLang(
          lang,
          'No utility records to export yet',
          'Пока нет записей коммуналки для экспорта',
          'Поки немає записів комуналки для експорту'
        )
      );
      return;
    }
    try {
      const { buildUtilitiesExportJson } = await import('./utils/utilitiesSpreadsheet');
      const jsonText = buildUtilitiesExportJson(utilities);
      const stamp = new Date().toISOString().slice(0, 10);
      const fileName = `NeuroMint_Utilities_${stamp}.json`;
      const bytes = new TextEncoder().encode(jsonText);
      handleDownloadBinary(
        bytes,
        fileName,
        'application/json',
        pickLang(
          lang,
          `Exported ${utilities.length} utility bills (.json)`,
          `Экспортировано записей коммуналки: ${utilities.length} (.json)`,
          `Експортовано записів комуналки: ${utilities.length} (.json)`
        )
      );
    } catch {
      showToast(
        pickLang(
          lang,
          'Could not export utilities JSON',
          'Не удалось экспортировать JSON коммуналки',
          'Не вдалося експортувати JSON комуналки'
        )
      );
    }
  };

  const handleParseUtilitiesFile = async (file: File): Promise<UtilitiesImportResult> => {
    const buffer = await file.arrayBuffer();
    return parseUtilitiesSpreadsheetOffThread(buffer, file.name, {
      defaultCurrency,
      rates,
      now: new Date(),
    });
  };

  const handleCommitImportedUtilities = async (records: UtilityRecord[]) => {
    if (!records.length) return;
    const { mergeUtilityRecords } = await import('./utils/utilitiesSpreadsheet');
    const preview = mergeUtilityRecords(utilities, records);
    const { addedCount, skippedDuplicates: skippedCount } = preview;
    setUtilities((prev) => mergeUtilityRecords(prev, records).merged);

    setUtilityServiceKey(null);
    const months = new Set(
      records
        .map((r) => (typeof r.date === 'string' && r.date.length >= 7 ? r.date.slice(0, 7) : ''))
        .filter(Boolean)
    );
    if (months.size === 1) {
      const [ym] = [...months];
      const [yStr, mStr] = ym.split('-');
      const y = Number(yStr);
      const m = Number(mStr) - 1;
      if (Number.isFinite(y) && Number.isFinite(m) && m >= 0 && m <= 11) {
        setIsAllTime(false);
        setActiveRangeStart(null);
        setActiveRangeEnd(null);
        setActiveYear(y);
        setActiveMonth(m);
      }
    } else if (months.size > 1) {
      setIsAllTime(true);
      setActiveRangeStart(null);
      setActiveRangeEnd(null);
    }

    if (addedCount === 0 && skippedCount > 0) {
      showToast(
        pickLang(
          lang,
          `All ${skippedCount} bills already exist (duplicates skipped)`,
          `Все ${skippedCount} записей уже есть (дубликаты пропущены)`,
          `Усі ${skippedCount} записів уже є (дублікати пропущено)`
        )
      );
    } else if (skippedCount > 0) {
      showToast(
        pickLang(
          lang,
          `Imported ${addedCount} utility bills (${skippedCount} duplicates skipped)`,
          `Импортировано записей: ${addedCount} (пропущено дублей: ${skippedCount})`,
          `Імпортовано записів: ${addedCount} (пропущено дублів: ${skippedCount})`
        )
      );
    } else {
      showToast(
        pickLang(
          lang,
          `Imported ${addedCount} utility bills`,
          `Импортировано записей коммуналки: ${addedCount}`,
          `Імпортовано записів комуналки: ${addedCount}`
        )
      );
    }
  };

  const handleDownloadUtilitiesExcelTemplate = async () => {
    try {
      const { buffer, fileName } = await buildUtilitiesTemplateOffThread(
        lang,
        defaultCurrency,
        new Date()
      );
      handleDownloadBinary(
        new Uint8Array(buffer),
        fileName,
        XLSX_MIME,
        pickLang(
          lang,
          'Utilities Excel template downloaded (.xlsx)',
          'Образец коммуналки Excel скачан (.xlsx)',
          'Зразок комуналки Excel завантажено (.xlsx)'
        )
      );
    } catch {
      showToast(
        pickLang(
          lang,
          'Could not generate utilities Excel template',
          'Не удалось создать образец коммуналки Excel',
          'Не вдалося створити зразок комуналки Excel'
        )
      );
    }
  };

  const handleOpenUtilitiesGoogleSheetsTemplate = async () => {
    if (utilitiesSheetsBusy) return;
    setCreatedUtilitiesSheet(null);
    setUtilitiesSheetsBusy(true);
    try {
      const sheetsMod = await loadGoogleSheetsModule();
      if (sheetsMod.isNativeGoogleSheetsOpenAvailable()) {
        const { buffer, fileName } = await buildUtilitiesTemplateOffThread(
          lang,
          defaultCurrency,
          new Date()
        );
        const outcome = await sheetsMod.tryOpenNativeGoogleSheets(buffer, fileName);
        if (outcome === 'sheets') {
          showToast(
            pickLang(
              lang,
              'Utilities template opened in Google Sheets',
              'Образец коммуналки открыт в Google Таблицах',
              'Зразок комуналки відкрито в Google Таблицях'
            )
          );
          return;
        }
        if (outcome === 'drive') {
          showToast(
            pickLang(
              lang,
              'Utilities template opened in Google Drive',
              'Образец коммуналки открыт в Google Диске',
              'Зразок комуналки відкрито в Google Диску'
            )
          );
          return;
        }
        if (outcome === 'viewer') {
          showToast(
            pickLang(
              lang,
              'Utilities template opened',
              'Таблица коммуналки открыта',
              'Таблицю комуналки відкрито'
            )
          );
          return;
        }
        handleDownloadBinary(
          new Uint8Array(buffer),
          fileName,
          XLSX_MIME,
          pickLang(
            lang,
            'Install Google Sheets — template saved (.xlsx)',
            'Установите Google Таблицы — файл сохранён (.xlsx)',
            'Встановіть Google Таблиці — файл збережено (.xlsx)'
          )
        );
        return;
      }

      let email = googleAuth.email;
      if (!sheetsMod.getCachedSheetsToken()) {
        const signed = await sheetsMod.signInForGoogleSheets();
        if (signed.redirected) {
          return;
        }
        email = signed.email;
        setGoogleAuth({ signedIn: true, email, hasToken: true });
      }
      const created = await sheetsMod.createUtilitiesGoogleSheetsTemplate(lang, defaultCurrency, new Date());
      setCreatedUtilitiesSheet(created);
      sheetsMod.openExternalUrlInNewTab(created.spreadsheetUrl);
      showToast(
        pickLang(
          lang,
          'Utilities template opened in Google Sheets',
          'Образец коммуналки открыт в Google Таблицах',
          'Зразок комуналки відкрито в Google Таблицях'
        )
      );
    } catch (err) {
      const code = (err as { code?: string; message?: string })?.code || '';
      const msg = (err as { message?: string })?.message || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast(
          pickLang(
            lang,
            'Google sign-in canceled',
            'Вход через Google отменён',
            'Вхід через Google скасовано'
          )
        );
      } else if (msg === 'AUTH_EXPIRED') {
        setGoogleAuth((prev) => ({ ...prev, hasToken: false }));
        showToast(
          pickLang(
            lang,
            'Google session expired — tap again to reconnect',
            'Сессия Google истекла — нажмите ещё раз для входа',
            'Сесія Google закінчилася — натисніть ще раз для входу'
          )
        );
      } else if (msg.startsWith('API_FORBIDDEN')) {
        setGoogleAuth((prev) => ({ ...prev, hasToken: false }));
        showToast(
          pickLang(
            lang,
            'Google Drive access was denied — confirm Drive permission when signing in',
            'Нет доступа к Google Диску — подтвердите доступ к Диску при выборе аккаунта',
            'Немає доступу до Google Диску — підтвердіть доступ до Диску при виборі акаунта'
          )
        );
      } else {
        showToast(
          pickLang(
            lang,
            'Could not open Google Sheets — allow popups or download Excel template',
            'Не удалось открыть Google Таблицы — разрешите всплывающие окна или скачайте образец Excel',
            'Не вдалося відкрити Google Таблиці — дозвольте спливаючі вікна або завантажте зразок Excel'
          )
        );
      }
    } finally {
      setUtilitiesSheetsBusy(false);
    }
  };

  const handleParseSpreadsheetFile = async (file: File): Promise<SmartImportResult> => {
    const buffer = await file.arrayBuffer();
    return parseTransactionsSpreadsheetOffThread(buffer, file.name, {
      defaultCurrency,
      rates,
      now: new Date(),
    });
  };

  const handleCommitImportedTransactions = (imported: Transaction[]) => {
    if (!imported.length) return;
    setTransactions((prev) => [...imported, ...prev]);

    // Automatically jump to the imported month (or All Time if spanning multiple months) so the user sees the new data right away
    const months = new Set(imported.map((t) => (t.date ? t.date.slice(0, 7) : '')).filter(Boolean));
    if (months.size === 1) {
      const [ym] = [...months];
      const [y, m] = ym.split('-').map(Number);
      if (y && m) {
        setActiveYear(y);
        setActiveMonth(m - 1);
        setActiveRangeStart(null);
        setActiveRangeEnd(null);
        setIsAllTime(false);
      }
    } else if (months.size > 1) {
      setIsAllTime(true);
      setActiveRangeStart(null);
      setActiveRangeEnd(null);
    }

    showToast(
      pickLang(
        lang,
        `Imported ${imported.length} items from table`,
        `Импортировано операций из таблицы: ${imported.length}`,
        `Імпортовано операцій з таблиці: ${imported.length}`
      )
    );
  };

  const transactionsRef = useRef(transactions);
  transactionsRef.current = transactions;
  const ratesRef = useRef(rates);
  ratesRef.current = rates;
  const langRef = useRef(lang);
  langRef.current = lang;
  const monoAutoSyncBusyRef = useRef(false);
  const monoDrainBusyRef = useRef(false);
  const monoAlertedIdsRef = useRef<Set<string>>(new Set());

  const handleMergeBankTransactions = useCallback((incoming: Transaction[]) => {
    const { merged, addedCount, skippedCount } = mergeMonobankTransactions(
      transactionsRef.current,
      incoming
    );
    if (addedCount > 0) {
      transactionsRef.current = merged;
      setTransactions(merged);
      const newestDate = incoming
        .map((t) => t.date)
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort()
        .pop();
      if (newestDate) {
        const [y, m] = newestDate.split('-').map(Number);
        if (y && m) {
          setActiveYear(y);
          setActiveMonth(m - 1);
          setActiveRangeStart(null);
          setActiveRangeEnd(null);
          setIsAllTime(false);
        }
      }
    }
    return { addedCount, skippedCount };
  }, []);

  const [monoLiveAlert, setMonoLiveAlert] = useState<MonobankNotificationPayload | null>(null);
  const monoAlertTimerRef = useRef<number | null>(null);

  const showMonoLiveAlertPayload = useCallback((payload: MonobankNotificationPayload) => {
    setMonoLiveAlert(payload);
    if (monoAlertTimerRef.current) {
      window.clearTimeout(monoAlertTimerRef.current);
    }
    monoAlertTimerRef.current = window.setTimeout(() => {
      setMonoLiveAlert(null);
      monoAlertTimerRef.current = null;
    }, 6500);
  }, []);

  const triggerMonoLiveAlert = useCallback(
    (addedTxs: Transaction[], currentLang: LangCode) => {
      const payload = buildMonobankNotificationPayload(addedTxs, currentLang);
      if (!payload) return;
      showMonoLiveAlertPayload(payload);
    },
    [showMonoLiveAlertPayload]
  );

  // Keep native Android background Monobank poller synced with active config, language & known tx IDs
  useEffect(() => {
    syncNativeMonobankBackground(
      loadMonobankConfig(),
      lang,
      transactionsRef.current.map((t) => t.id)
    );
  }, [lang]);

  // Real-time Monobank auto-sync:
  // 1) Immediately drains any operations captured by Android's native background poller while app was closed.
  // 2) Immediately polls Monobank on cold start, app resume (__nmOnAppResume), visibilitychange, focus, and online.
  // 3) Uses a 6h safe overlap window + exact cooldown scheduling so operations NEVER stall waiting for Settings.
  useEffect(() => {
    let disposed = false;
    let nextTickTimer: number | null = null;

    const clearScheduledTick = () => {
      if (nextTickTimer !== null) {
        window.clearTimeout(nextTickTimer);
        nextTickTimer = null;
      }
    };

    const scheduleNextTick = (delayMs: number, forceImmediate = false) => {
      if (disposed) return;
      clearScheduledTick();
      const safeDelay = Math.max(400, Math.min(delayMs, 90_000));
      nextTickTimer = window.setTimeout(() => {
        nextTickTimer = null;
        void runAutoSyncTick({ forceImmediate });
      }, safeDelay);
    };

    const drainBackgroundPending = async () => {
      if (disposed || monoDrainBusyRef.current) return;
      monoDrainBusyRef.current = true;
      try {
        const { items, lastApiCallAt } = await drainNativeMonobankPending();
        if (disposed) return;

        // Sync native background poller's lastApiCallAt so foreground avoids immediate 429
        if (typeof lastApiCallAt === 'number' && lastApiCallAt > 0) {
          const curCfg = loadMonobankConfig();
          if (curCfg && lastApiCallAt > (curCfg.lastApiCallAt || 0)) {
            saveMonobankConfig({
              ...curCfg,
              lastApiCallAt,
            });
          }
        }

        if (!items || items.length === 0) return;
        const rawIds = items
          .map((it) => (typeof it?.id === 'string' ? it.id.trim() : ''))
          .filter((id) => id.length > 0);
        const alreadyNotifiedIds = new Set(
          items
            .filter((it) => Boolean(it?.notifiedInBg) && typeof it?.id === 'string')
            .map((it) => `mono_${it.id.trim()}`)
        );
        // Convert & display immediately using local dictionary (0ms, zero network blocking)
        const converted = convertNativePendingItemsToTransactionsSync(
          items,
          ratesRef.current,
          langRef.current
        );
        if (disposed || converted.length === 0) return;

        const existingIds = new Set(transactionsRef.current.map((t) => t.id));
        const { addedCount } = handleMergeBankTransactions(converted);

        // Acknowledge native queue ONLY AFTER items have been safely merged into app state
        if (addedCount > 0) {
          scheduleDbPersistTransactions(transactionsRef.current);
          void flushPendingDbWrites();
        }
        if (rawIds.length > 0) {
          ackNativeMonobankPending(rawIds);
        }

        if (addedCount > 0) {
          const nowMs = Date.now();
          const addedTxs = converted.filter((t) => !existingIds.has(t.id));
          const latestCfg = loadMonobankConfig();
          if (latestCfg) {
            const updatedCardMap = { ...(latestCfg.cardLastSynced || {}) };
            for (const rawItem of items) {
              if (rawItem.accountId) {
                updatedCardMap[rawItem.accountId] = Math.max(updatedCardMap[rawItem.accountId] || 0, nowMs);
              }
            }
            const nextCfg = {
              ...latestCfg,
              lastSyncedAt: new Date(nowMs).toISOString(),
              lastSyncedAdded: addedCount,
              lastSyncedTotal: converted.length,
              lastSyncStatus: 'loaded' as const,
              lastSyncError: undefined,
              cardLastSynced: updatedCardMap,
            };
            saveMonobankConfig(nextCfg);
            syncNativeMonobankBackground(
              nextCfg,
              langRef.current,
              transactionsRef.current.map((t) => t.id)
            );
          }

          // Items that already fired an OS system notification while the app was closed
          // are imported silently so launching the app never pops a second duplicate alert.
          for (const tx of addedTxs) {
            if (alreadyNotifiedIds.has(tx.id)) {
              monoAlertedIdsRef.current.add(tx.id);
            }
          }
          const unnotifiedTxs = dedupeUnnotifiedTransactions(addedTxs, monoAlertedIdsRef.current);
          const isAppVisible =
            typeof document === 'undefined' || document.visibilityState !== 'hidden';
          const channel = resolveMonobankNotificationChannel({
            source: 'background_drain',
            isAppVisible,
            alreadyNotifiedInBg: unnotifiedTxs.length === 0,
            systemNotificationsEnabled: loadMonobankNotificationsEnabled(),
          });
          if (channel === 'in_app' && unnotifiedTxs.length > 0) {
            triggerMonoLiveAlert(unnotifiedTxs, langRef.current);
          } else if (channel === 'system' && unnotifiedTxs.length > 0) {
            notifyNewMonobankTransactions(unnotifiedTxs, langRef.current);
          }

          // Best-effort background RU localization refinement (never blocks instant display)
          if (langRef.current === 'ru') {
            const addedIdSet = new Set(addedTxs.map((t) => t.id));
            void convertNativePendingItemsToTransactions(
              items,
              ratesRef.current,
              'ru'
            )
              .then((refined) => {
                if (disposed || refined.length === 0) return;
                const titleUpdates = new Map<string, string>();
                for (const tx of refined) {
                  if (addedIdSet.has(tx.id) && tx.title) {
                    titleUpdates.set(tx.id, tx.title);
                  }
                }
                if (titleUpdates.size === 0) return;
                setTransactions((prev) => {
                  let changed = false;
                  const next = prev.map((tx) => {
                    const updatedTitle = titleUpdates.get(tx.id);
                    if (updatedTitle && updatedTitle !== tx.title) {
                      changed = true;
                      return { ...tx, title: updatedTitle };
                    }
                    return tx;
                  });
                  if (changed) {
                    transactionsRef.current = next;
                  }
                  return changed ? next : prev;
                });
              })
              .catch(() => {
                // non-fatal; synchronous dictionary title is already visible
              });
          }
        }
      } catch {
        // non-fatal
      } finally {
        monoDrainBusyRef.current = false;
      }
    };

    const runAutoSyncTick = async (options?: { forceImmediate?: boolean }) => {
      if (disposed || monoAutoSyncBusyRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

      const cfg = loadMonobankConfig();
      if (!cfg || !cfg.connected || !cfg.autoSync || !cfg.token) return;

      const minCardAgeMs = options?.forceImmediate ? 0 : undefined;
      const { account, waitMs } = pickNextAccountForAutoSync(cfg, Date.now(), minCardAgeMs);
      if (!account) {
        if (waitMs > 0) {
          scheduleNextTick(waitMs + 450, Boolean(options?.forceImmediate));
        }
        return;
      }

      monoAutoSyncBusyRef.current = true;
      const cardLabel = formatMonobankAccountLabel(account, langRef.current);
      window.dispatchEvent(
        new CustomEvent(MONOBANK_SYNCING_EVENT, {
          detail: { syncing: true, cardLabel },
        })
      );
      try {
        const nowSec = Math.floor(Date.now() / 1000);
        const cardLastMs = cfg.cardLastSynced?.[account.id] || 0;
        const fromSec = computeAutoSyncFromSec(cfg.liveSinceSec, cardLastMs, nowSec);

        const items = await fetchMonobankStatementSince(cfg.token, account.id, fromSec);
        if (disposed) return;
        const nowMs = Date.now();
        const txs = await convertMonobankStatementWithLocalization(
          items,
          account.currencyCode,
          ratesRef.current,
          langRef.current
        );
        if (disposed) return;

        const existingIds = new Set(transactionsRef.current.map((t) => t.id));
        const { addedCount } = handleMergeBankTransactions(txs);
        const syncStatus =
          addedCount > 0 ? 'loaded' : txs.length > 0 ? 'up_to_date' : 'empty';

        const latestCfg = loadMonobankConfig();
        if (latestCfg) {
          const updatedCfg = {
            ...latestCfg,
            lastSyncedAt: new Date(nowMs).toISOString(),
            lastSyncedAdded: addedCount,
            lastSyncedTotal: txs.length,
            lastSyncStatus: syncStatus as 'loaded' | 'up_to_date' | 'empty',
            lastSyncedCardLabel: cardLabel,
            lastSyncError: undefined,
            lastApiCallAt: nowMs,
            cardLastSynced: {
              ...(latestCfg.cardLastSynced || {}),
              [account.id]: nowMs,
            },
          };
          saveMonobankConfig(updatedCfg);
          syncNativeMonobankBackground(
            updatedCfg,
            langRef.current,
            transactionsRef.current.map((t) => t.id)
          );
        }

        if (addedCount > 0) {
          const addedTxs = txs.filter((t) => !existingIds.has(t.id));
          const freshToAlert = dedupeUnnotifiedTransactions(addedTxs, monoAlertedIdsRef.current);
          if (freshToAlert.length > 0) {
            const isAppVisible =
              typeof document === 'undefined' || document.visibilityState !== 'hidden';
            const channel = resolveMonobankNotificationChannel({
              source: 'foreground_poll',
              isAppVisible,
              systemNotificationsEnabled: loadMonobankNotificationsEnabled(),
            });
            if (channel === 'in_app') {
              triggerMonoLiveAlert(freshToAlert, langRef.current);
            } else if (channel === 'system') {
              notifyNewMonobankTransactions(freshToAlert, langRef.current);
            }
          }
        }

        // Schedule exact next check right after Monobank's 62s cooldown expires
        scheduleNextTick(MONOBANK_RATE_LIMIT_MS + 1000, false);
      } catch (err) {
        if (err instanceof MonobankApiError && err.code === 'RATE_LIMITED') {
          const latestCfg = loadMonobankConfig();
          if (latestCfg) {
            saveMonobankConfig({
              ...latestCfg,
              lastApiCallAt: Date.now(),
            });
          }
          scheduleNextTick(MONOBANK_RATE_LIMIT_MS + 1500, Boolean(options?.forceImmediate));
        } else {
          // Transient offline/network hiccup -> retry cleanly in 20s
          scheduleNextTick(20_000, Boolean(options?.forceImmediate));
        }
      } finally {
        monoAutoSyncBusyRef.current = false;
        window.dispatchEvent(
          new CustomEvent(MONOBANK_SYNCING_EVENT, {
            detail: { syncing: false },
          })
        );
      }
    };

    const handleWakeAndSync = async (delayMs = 0) => {
      if (disposed) return;
      await drainBackgroundPending();
      if (disposed) return;
      if (delayMs > 0) {
        scheduleNextTick(delayMs, true);
      } else {
        void runAutoSyncTick({ forceImmediate: true });
      }
    };

    // Cold launch: immediately drain native background queue and start live sync within 600ms
    void handleWakeAndSync(600);

    // Safety-net periodic heartbeat in case any timer was throttled while backgrounded
    const intervalId = window.setInterval(() => {
      void runAutoSyncTick({ forceImmediate: false });
    }, 65_000);

    const onVisChange = () => {
      if (document.visibilityState === 'visible') {
        void handleWakeAndSync(0);
      } else if (document.visibilityState === 'hidden') {
        syncNativeMonobankBackground(
          loadMonobankConfig(),
          langRef.current,
          transactionsRef.current.map((t) => t.id)
        );
      }
    };
    const onPageHide = () => {
      syncNativeMonobankBackground(
        loadMonobankConfig(),
        langRef.current,
        transactionsRef.current.map((t) => t.id)
      );
    };
    const onWindowFocus = () => {
      void handleWakeAndSync(0);
    };
    const onOnline = () => {
      void handleWakeAndSync(300);
    };
    const onConfigChanged = () => {
      syncNativeMonobankBackground(
        loadMonobankConfig(),
        langRef.current,
        transactionsRef.current.map((t) => t.id)
      );
      scheduleNextTick(800, true);
    };

    // Called directly by Flutter Android WebView on AppLifecycleState.resumed
    window.__nmOnAppResume = () => {
      void handleWakeAndSync(0);
    };

    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('online', onOnline);
    window.addEventListener(MONOBANK_CONFIG_EVENT, onConfigChanged);
    return () => {
      disposed = true;
      clearScheduledTick();
      window.clearInterval(intervalId);
      if (monoAlertTimerRef.current) {
        window.clearTimeout(monoAlertTimerRef.current);
      }
      window.removeEventListener('pagehide', onPageHide);
      if (window.__nmOnAppResume) {
        delete window.__nmOnAppResume;
      }
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('online', onOnline);
      window.removeEventListener(MONOBANK_CONFIG_EVENT, onConfigChanged);
    };
  }, [handleMergeBankTransactions, triggerMonoLiveAlert]);

  // Android Back Button bridge: step back through modals -> selection -> analytics drill -> search -> tab history,
  // and only minimize the app on double-press at root within 2s.
  const backStateRef = useRef({
    isLocked: false,
    hasPendingDelete: false,
    hasDatePicker: false,
    hasFullscreenChart: false,
    hasFullscreenPicture: false,
    calendarOpen: false,
    settingsOpen: false,
    voiceOpen: false,
    txModalOpen: false,
    utilityModalOpen: false,
    hasPlanEditor: false,
    gdriveHandoffOpen: false,
    activeTab: 'operations' as ActiveTab,
    opsSelectionActive: false,
    utilSelectionActive: false,
    analyticsDrillActive: false,
    opsSearchQuery: '',
    utilSearchQuery: '',
    tabHistory: [] as ActiveTab[],
    lang: 'ru' as LangCode,
  });
  backStateRef.current = {
    isLocked: Boolean(onboarded && isAppLocked && shouldLockOnStartup(securityConfig)),
    hasPendingDelete: Boolean(pendingDelete),
    hasDatePicker: Boolean(datePickerReq),
    hasFullscreenChart: Boolean(fullscreenChart),
    hasFullscreenPicture: activeTab === 'pictures' && pictureFullscreenOpen,
    calendarOpen,
    settingsOpen,
    voiceOpen,
    txModalOpen: txModalState.open,
    utilityModalOpen: utilityModalState.open,
    hasPlanEditor: Boolean(planEditorTarget),
    gdriveHandoffOpen,
    activeTab,
    opsSelectionActive,
    utilSelectionActive,
    analyticsDrillActive,
    opsSearchQuery,
    utilSearchQuery,
    tabHistory,
    lang,
  };

  const handleSelectTabRef = useRef(handleSelectTab);
  handleSelectTabRef.current = handleSelectTab;

  useEffect(() => {
    const win = window as unknown as {
      __nmHandleBackPress?: () => boolean;
    };
    win.__nmHandleBackPress = (): boolean => {
      const s = backStateRef.current;
      if (s.isLocked) {
        const res = evaluateDoubleBackExit(lastBackPressRef.current, Date.now());
        lastBackPressRef.current = res.nextLastPressMs;
        if (res.shouldExit) return false;
        showToast(
          pickLang(
            s.lang,
            'Press Back again to minimize',
            'Нажмите «Назад» ещё раз, чтобы свернуть',
            'Натисніть «Назад» ще раз, щоб згорнути'
          )
        );
        return true;
      }

      const hasOpenModal =
        s.gdriveHandoffOpen ||
        s.voiceOpen ||
        s.txModalOpen ||
        s.utilityModalOpen ||
        s.hasPlanEditor ||
        s.calendarOpen ||
        s.settingsOpen;

      const action = resolveBackAction({
        hasPendingDelete: s.hasPendingDelete,
        hasDatePicker: s.hasDatePicker,
        hasFullscreenChart: s.hasFullscreenChart,
        hasFullscreenPicture: s.hasFullscreenPicture,
        hasOpenModal,
        hasActiveSelection:
          (s.activeTab === 'operations' && s.opsSelectionActive) ||
          (s.activeTab === 'utilities' && s.utilSelectionActive),
        hasAnalyticsDrill: s.activeTab === 'analytics' && s.analyticsDrillActive,
        hasActiveSearch:
          (s.activeTab === 'operations' && s.opsSearchQuery.trim().length > 0) ||
          (s.activeTab === 'utilities' && s.utilSearchQuery.trim().length > 0),
        tabHistoryLength: s.tabHistory.length,
      });

      if (action !== 'root_exit_check') {
        lastBackPressRef.current = null;
      }

      switch (action) {
        case 'close_confirm_delete':
          setPendingDelete(null);
          return true;
        case 'close_date_picker':
          setDatePickerReq(null);
          return true;
        case 'close_fullscreen_chart':
          setFullscreenChart(null);
          return true;
        case 'close_fullscreen_picture':
          setPictureCloseFullscreenSig((n) => n + 1);
          return true;
        case 'close_modal':
          if (s.gdriveHandoffOpen) setGdriveHandoffOpen(false);
          else if (s.voiceOpen) {
            setVoiceOpen(false);
            setVoiceDraftTick((t) => t + 1);
          } else if (s.txModalOpen) setTxModalState((prev) => ({ ...prev, open: false }));
          else if (s.utilityModalOpen) setUtilityModalState((prev) => ({ ...prev, open: false }));
          else if (s.hasPlanEditor) setPlanEditorTarget(null);
          else if (s.calendarOpen) setCalendarOpen(false);
          else if (s.settingsOpen) setSettingsOpen(false);
          return true;
        case 'cancel_selection':
          if (s.activeTab === 'operations') setOpsClearSelSig((n) => n + 1);
          else if (s.activeTab === 'utilities') setUtilClearSelSig((n) => n + 1);
          return true;
        case 'exit_analytics_drill':
          setAnalyticsCloseDrillSig((n) => n + 1);
          return true;
        case 'clear_search':
          if (s.activeTab === 'operations') setOpsSearchQuery('');
          else if (s.activeTab === 'utilities') setUtilSearchQuery('');
          return true;
        case 'pop_tab': {
          const { prevTab, nextHistory } = popTabHistory(s.tabHistory);
          setTabHistory(nextHistory);
          if (prevTab) {
            handleSelectTabRef.current(prevTab, { skipHistory: true });
          }
          return true;
        }
        case 'root_exit_check': {
          const res = evaluateDoubleBackExit(lastBackPressRef.current, Date.now());
          lastBackPressRef.current = res.nextLastPressMs;
          if (res.shouldExit) {
            return false;
          }
          showToast(
            pickLang(
              s.lang,
              'Press Back again to minimize',
              'Нажмите «Назад» ещё раз, чтобы свернуть',
              'Натисніть «Назад» ще раз, щоб згорнути'
            )
          );
          return true;
        }
      }
    };
    return () => {
      delete win.__nmHandleBackPress;
    };
  }, [showToast]);

  if (onboarded && isAppLocked && shouldLockOnStartup(securityConfig)) {
    return (
      <Suspense fallback={<div className="min-h-screen" />}>
        <AppLockScreen
          lang={lang}
          config={securityConfig}
          onUpdateConfig={handleUpdateSecurityConfig}
          onUnlock={() => setIsAppLocked(false)}
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen pb-28">
      {!onboarded && (
        <SplashLoader
          mode="onboarding"
          initialCountryId={countryId}
          initialLang={lang}
          initialCurrency={defaultCurrency}
          onComplete={(cId, lCode, curr) => {
            setCountryId(cId);
            setLang(lCode);
            setDefaultCurrency(curr);
            setDisplayCurrency(curr);
            setOnboarded(true);
            safeStorageSet(STORAGE_KEY_ONBOARDED, '1');
          }}
        />
      )}

      {onboarded && launchSplashVisible && (
        <SplashLoader
          mode="launch"
          fadingOut={launchSplashFading}
          initialCountryId={countryId}
          initialLang={lang}
          initialCurrency={defaultCurrency}
          onComplete={() => setLaunchSplashVisible(false)}
          onSkipLaunch={() => setLaunchSplashVisible(false)}
        />
      )}

      {/* FIXED TOP HEADER BAR (pinned to top like original) */}
      <header
        id="app-header"
        data-testid="fixed-app-header"
        className={`app-header-bar fixed top-0 inset-x-0 z-40 transition-colors ${
          hideHeaderTitle ? 'hide-header-title' : ''
        }`}
      >
        <div
          ref={headerRowRef}
          className="max-w-lg mx-auto px-2 flex items-center justify-between gap-1"
        >
          <div
            ref={headerBrandRef}
            data-testid="header-brand-wrap"
            className="flex items-center gap-1 shrink-0"
          >
            <NeuroMintLogo className="header-brand-logo" />
            <h1 id="header-app-title" className="tracking-wide whitespace-nowrap">
              NeuroMint
            </h1>
          </div>

          <div
            ref={headerControlsRef}
            className="flex items-center gap-1 shrink-0 min-w-0"
          >
            <div className="header-cal-pill flex items-center shrink-0 min-w-0">
              <button
                type="button"
                onClick={() => shiftActivePeriod(-1)}
                aria-label={pickLang(lang, 'Previous period', 'Предыдущий период', 'Попередній період')}
                className="flex items-center justify-center font-black opacity-75 hover:opacity-100 rounded-l-full shrink-0"
              >
                ‹
              </button>
              <button
                type="button"
                id="header-calendar-btn"
                data-testid="header-calendar-btn"
                onClick={() => setCalendarOpen(true)}
                className="flex items-center font-extrabold hover:opacity-85 min-w-0"
              >
                <span aria-hidden="true" className="shrink-0">📅</span>
                <span
                  id="top-period-label"
                  data-range={activeRangeStart && activeRangeEnd && activeRangeStart !== activeRangeEnd ? '1' : undefined}
                  className="whitespace-nowrap"
                >
                  {periodLabel}
                </span>
              </button>
              <button
                type="button"
                onClick={() => shiftActivePeriod(1)}
                aria-label={pickLang(lang, 'Next period', 'Следующий период', 'Наступний період')}
                className="flex items-center justify-center font-black opacity-75 hover:opacity-100 rounded-r-full shrink-0"
              >
                ›
              </button>
            </div>

            <button
              type="button"
              id="header-settings-btn"
              data-testid="header-settings-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label={dict.settings}
              className="header-settings-btn flex items-center justify-center shrink-0 transition-transform active:scale-95"
            >
              ⚙️
            </button>

            <button
              type="button"
              id="header-theme-btn"
              data-testid="header-theme-toggle"
              onClick={() => setDarkMode((v) => !v)}
              aria-label={
                darkMode
                  ? pickLang(lang, 'Switch to light theme', 'Переключить на светлую тему', 'Перемкнути на світлу тему')
                  : pickLang(lang, 'Switch to dark theme', 'Переключить на тёмную тему', 'Перемкнути на темну тему')
              }
              title={
                darkMode
                  ? pickLang(lang, 'Dark theme', 'Тёмная тема', 'Темна тема')
                  : pickLang(lang, 'Light theme', 'Светлая тема', 'Світла тема')
              }
              className="header-settings-btn flex items-center justify-center shrink-0 transition-transform active:scale-95"
            >
              {darkMode ? (
                <Moon className="w-4 h-4 text-indigo-400" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Shell */}
      <div className="max-w-lg mx-auto px-3 pt-1">
        {/* HERO CARD: Utility dynamic chart on Utilities tab; Balance / Plan card everywhere else */}
        {activeTab === 'utilities' ? (
          <Suspense
            fallback={
              <div className="app-surface p-4 mb-3 min-h-[11rem] animate-pulse" aria-hidden="true" />
            }
          >
            <UtilityHeroChartCard
              lang={lang}
              uiStyle={uiStyle}
              uiScale={uiScale}
              displayCurrency={displayCurrency}
              rates={rates}
              allEntries={heroUtilitiesAll}
              scopedEntries={heroUtilitiesScoped}
              services={utilityServices}
              periodLabel={periodLabel}
              scope={periodScope}
              payerFilter={utilityPayerFilter}
              onChangePayerFilter={setUtilityPayerFilter}
              selectedServiceKey={utilityServiceKey}
              onSelectServiceKey={setUtilityServiceKey}
              onCycleCurrency={handleCycleCurrency}
              onOpenAnalytics={handleOpenAnalyticsFromUtilities}
            />
          </Suspense>
        ) : (
          <HeroBalanceCard
            lang={lang}
            uiStyle={uiStyle}
            displayCurrency={displayCurrency}
            defaultCurrency={defaultCurrency}
            rates={rates}
            totalIncomeUAH={heroIncomeUAH}
            totalExpenseUAH={heroExpenseUAH}
            healthyLimits={healthyLimits}
            onCycleCurrency={handleCycleCurrency}
            mode={activeTab === 'plan' ? 'plan' : 'balance'}
            planSummary={planBalanceSummary}
          />
        )}

        {/* MAIN 5-TAB NAVIGATION (auto-reflows to balanced 3+2 grid on phones/zoom so labels never clip) */}
        <nav
          ref={mainTabsRef}
          id="main-tabs"
          data-layout={tabsWrapped2x2 ? '3+2' : '1x5'}
          aria-label="Main navigation"
          className={`app-surface p-1.5 grid gap-1 mb-3 ${
            tabsWrapped2x2 ? 'grid-cols-6 tabs-grid-wrapped' : 'grid-cols-5'
          }`}
        >
          {(
            [
              ['operations', dict.opsTitle, 'tab-active-operations'],
              ['analytics', dict.analyticsTitle, 'tab-active-analytics'],
              ['plan', dict.postersTitle, 'tab-active-plan'],
              ['pictures', dict.picturesTitle, 'tab-active-pictures'],
              ['utilities', dict.utilitiesTitle, 'tab-active-utilities'],
            ] as Array<[ActiveTab, string, string]>
          ).map(([tabId, label, activeCls], idx) => {
            const isActive = activeTab === tabId;
            const spanCls = tabsWrapped2x2 ? (idx < 3 ? 'col-span-2' : 'col-span-3') : '';
            return (
              <button
                key={tabId}
                type="button"
                data-testid={`nav-tab-${tabId}`}
                onClick={() => handleSelectTab(tabId)}
                className={`py-2 px-1 rounded-2xl text-xs font-black transition-all truncate ${spanCls} ${
                  isActive
                    ? `tab-btn-active ${activeCls} bg-indigo-600 text-white shadow-sm`
                    : 'text-muted hover:opacity-85'
                }`}
              >
                <span className="tab-label-text inline-block">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* KEEP-ALIVE TAB VIEWS (lazy-loaded & lazy-mounted on first visit so searches, filters, drilldowns & state never reset) */}
        <main>
          {mountedTabs.operations && (
            <div className={activeTab === 'operations' ? '' : 'hidden'} aria-hidden={activeTab !== 'operations'}>
              <OperationsTab
                lang={lang}
                displayCurrency={displayCurrency}
                defaultCurrency={defaultCurrency}
                availableCurrencies={availableCurrencies}
                rates={rates}
                transactions={periodTransactions}
                customCategories={customCategories}
                categoryPrefs={categoryPrefs}
                periodKey={periodKey}
                filter={opsFilter}
                onChangeFilter={setOpsFilter}
                searchQuery={opsSearchQuery}
                onSearchQueryChange={setOpsSearchQuery}
                clearSelectionSignal={opsClearSelSig}
                onSelectionActiveChange={setOpsSelectionActive}
                onEditTransaction={handleEditTransactionFromTab}
                onDeleteTransaction={requestDeleteTransaction}
                onDeleteTransactions={requestDeleteTransactions}
                onBulkUpdateTransactions={handleBulkUpdateTransactions}
                onPickDate={openUnifiedDatePicker}
                onToast={showToast}
                isActive={activeTab === 'operations'}
              />
            </div>
          )}

          {mountedTabs.analytics && (
            <div className={activeTab === 'analytics' ? '' : 'hidden'} aria-hidden={activeTab !== 'analytics'}>
              <Suspense
                fallback={
                  <div className="app-surface p-6 min-h-[16rem] animate-pulse" aria-hidden="true" />
                }
              >
                <AnalyticsTab
                  lang={lang}
                  uiStyle={uiStyle}
                  displayCurrency={displayCurrency}
                  rates={rates}
                  allTransactions={transactions}
                  periodTransactions={periodTransactions}
                  allUtilities={utilities}
                  periodUtilities={periodUtilities}
                  customCategories={customCategories}
                  categoryPrefs={categoryPrefs}
                  periodLabel={periodLabel}
                  activeYear={activeYear}
                  activeMonth={activeMonth}
                  activeRangeStart={activeRangeStart}
                  activeRangeEnd={activeRangeEnd}
                  isAllTime={isAllTime}
                  onOpenCalendar={handleOpenCalendar}
                  onOpenFullscreen={handleOpenFullscreen}
                  showChartNumbers={showChartNumbers}
                  onToggleChartNumbers={handleToggleChartNumbers}
                  initialDrillRequest={analyticsDrillRequest}
                  onConsumeDrillRequest={handleConsumeDrillRequest}
                  closeDrillSignal={analyticsCloseDrillSig}
                  onDrillActiveChange={setAnalyticsDrillActive}
                  onSelectAllTime={handleApplyCalendarAllTime}
                  onEditTransaction={handleEditTransactionFromTab}
                  onToast={showToast}
                  isActive={activeTab === 'analytics'}
                />
              </Suspense>
            </div>
          )}

          {mountedTabs.plan && (
            <div className={activeTab === 'plan' ? '' : 'hidden'} aria-hidden={activeTab !== 'plan'}>
              <Suspense
                fallback={
                  <div className="app-surface p-6 min-h-[14rem] animate-pulse" aria-hidden="true" />
                }
              >
                <PlanTab
                  lang={lang}
                  displayCurrency={displayCurrency}
                  defaultCurrency={defaultCurrency}
                  rates={rates}
                  transactions={transactions}
                  limits={limits}
                  goals={goals}
                  activeYear={activeYear}
                  activeMonth={activeMonth}
                  activeRangeStart={activeRangeStart}
                  activeRangeEnd={activeRangeEnd}
                  isAllTime={isAllTime}
                  periodLabel={periodLabel}
                  onAddLimit={handleAddLimit}
                  onEditLimit={handleEditLimit}
                  onAddGoal={handleAddGoal}
                  onEditGoal={handleEditGoal}
                  onTopUpGoal={handleTopUpGoal}
                  isActive={activeTab === 'plan'}
                />
              </Suspense>
            </div>
          )}

          {mountedTabs.pictures && (
            <div className={activeTab === 'pictures' ? '' : 'hidden'} aria-hidden={activeTab !== 'pictures'}>
              <Suspense
                fallback={
                  <div className="app-surface p-6 min-h-[18rem] animate-pulse" aria-hidden="true" />
                }
              >
                <PicturesTab
                  lang={lang}
                  uiStyle={uiStyle}
                  tabVisitCount={picturesVisitCount}
                  displayCurrency={displayCurrency}
                  rates={rates}
                  periodTransactions={periodTransactions}
                  customCategories={customCategories}
                  periodLabel={periodLabel}
                  onDownloadBinary={handleDownloadBinary}
                  onToast={showToast}
                  onFullscreenChange={setPictureFullscreenOpen}
                  closeFullscreenSignal={pictureCloseFullscreenSig}
                  isActive={activeTab === 'pictures'}
                />
              </Suspense>
            </div>
          )}

          {mountedTabs.utilities && (
            <div className={activeTab === 'utilities' ? '' : 'hidden'} aria-hidden={activeTab !== 'utilities'}>
              <Suspense
                fallback={
                  <div className="app-surface p-6 min-h-[14rem] animate-pulse" aria-hidden="true" />
                }
              >
                <UtilitiesTab
                  lang={lang}
                  darkMode={darkMode}
                  displayCurrency={displayCurrency}
                  defaultCurrency={defaultCurrency}
                  availableCurrencies={availableCurrencies}
                  rates={rates}
                  entries={combinedPeriodUtilities}
                  totalRelativesCount={utilities.length}
                  services={utilityServices}
                  payerFilter={utilityPayerFilter}
                  selectedServiceKey={utilityServiceKey}
                  onClearServiceFilter={handleClearUtilityServiceFilter}
                  onEditUtilityById={handleEditUtilityById}
                  onDeleteUtility={requestDeleteUtility}
                  onDeleteUtilities={requestDeleteUtilities}
                  onDeleteMixedUtilities={requestDeleteMixedUtilities}
                  onBulkUpdateUtilities={handleBulkUpdateUtilities}
                  onBulkUpdateMixedUtilities={handleBulkUpdateMixedUtilities}
                  searchQuery={utilSearchQuery}
                  onSearchQueryChange={setUtilSearchQuery}
                  clearSelectionSignal={utilClearSelSig}
                  onSelectionActiveChange={setUtilSelectionActive}
                  onEditLinkedTransaction={handleEditLinkedTransaction}
                  onDeleteLinkedTransaction={requestDeleteTransaction}
                  onPickDate={openUnifiedDatePicker}
                  onToast={showToast}
                  onExportUtilitiesXlsx={handleExportUtilitiesXlsx}
                  onExportUtilitiesJson={handleExportUtilitiesJson}
                  onParseUtilitiesFile={handleParseUtilitiesFile}
                  onCommitImportedUtilities={handleCommitImportedUtilities}
                  onDownloadUtilitiesExcelTemplate={handleDownloadUtilitiesExcelTemplate}
                  onOpenUtilitiesGoogleSheetsTemplate={handleOpenUtilitiesGoogleSheetsTemplate}
                  utilitiesSheetsBusy={utilitiesSheetsBusy}
                  createdUtilitiesSheet={createdUtilitiesSheet}
                  googleHasToken={googleAuth.hasToken}
                  periodKey={periodKey}
                  isActive={activeTab === 'utilities'}
                />
              </Suspense>
            </div>
          )}
        </main>
      </div>

      {/* FIXED BOTTOM ACTION BAR: autonomous 2-button bar on Utilities, 3-button bar on Budget tabs */}
      <div className="fixed bottom-0 inset-x-0 z-40 bottom-bar-glass px-3">
        {activeTab === 'utilities' ? (
          <div className="max-w-lg mx-auto bottom-bar-grid-utilities">
            <button
              type="button"
              data-testid="bottom-btn-add-utility"
              onClick={() => setUtilityModalState({ open: true, editing: null })}
              className="btn-action-utility min-w-0 font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
            >
              <span className="shrink-0">+</span>
              <span className="truncate whitespace-nowrap">
                {pickLang(lang, 'Add', 'Добавить', 'Додати')}
              </span>
            </button>

            <button
              type="button"
              data-testid="bottom-btn-voice"
              onClick={() => setVoiceOpen(true)}
              className="btn-action-voice relative font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span className="truncate">{dict.btnVoice}</span>
              {hasWaitingVoiceDraft && (
                <span
                  data-testid="voice-draft-dot"
                  aria-label={pickLang(lang, 'Unsaved voice draft', 'Есть несохранённый черновик', 'Є незбережена чернетка')}
                  className="absolute top-1.5 right-2 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-slate-950/50 animate-pulse"
                />
              )}
            </button>
          </div>
        ) : (
          <div className="max-w-lg mx-auto bottom-bar-grid">
            <button
              type="button"
              data-testid="bottom-btn-income"
              onClick={() => setTxModalState({ open: true, editing: null, initialType: 'income' })}
              className="btn-action-income font-black flex items-center justify-center gap-1 transition-transform active:scale-95"
            >
              <span>+</span>
              <span className="truncate">{dict.btnIncome}</span>
            </button>

            <button
              type="button"
              data-testid="bottom-btn-voice"
              onClick={() => setVoiceOpen(true)}
              className="btn-action-voice relative font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span className="truncate">{dict.btnVoice}</span>
              {hasWaitingVoiceDraft && (
                <span
                  data-testid="voice-draft-dot"
                  aria-label={pickLang(lang, 'Unsaved voice draft', 'Есть несохранённый черновик', 'Є незбережена чернетка')}
                  className="absolute top-1.5 right-2 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-slate-950/50 animate-pulse"
                />
              )}
            </button>

            <button
              type="button"
              data-testid="bottom-btn-expense"
              onClick={() => setTxModalState({ open: true, editing: null, initialType: 'expense' })}
              className="btn-action-expense font-black flex items-center justify-center gap-1 transition-transform active:scale-95"
            >
              <span>−</span>
              <span className="truncate">{dict.btnExpense}</span>
            </button>
          </div>
        )}
      </div>

      {/* MODALS (code-split & mounted strictly when open to keep idle memory and re-render cost minimal) */}
      <Suspense fallback={null}>
        {calendarOpen && (
          <CalendarModal
            open={calendarOpen}
            lang={lang}
            activeYear={activeYear}
            activeMonth={activeMonth}
            activeRangeStart={activeRangeStart}
            activeRangeEnd={activeRangeEnd}
            isAllTime={isAllTime}
            transactions={transactions}
            utilities={utilities}
            onApplyMonth={handleApplyCalendarMonth}
            onApplyRange={handleApplyCalendarRange}
            onApplyAllTime={handleApplyCalendarAllTime}
            onClose={handleCloseCalendar}
          />
        )}

        {txModalState.open && (
          <TransactionModal
            open={txModalState.open}
            editingTx={txModalState.editing}
            initialType={txModalState.initialType}
            lang={lang}
            defaultCurrency={defaultCurrency}
            availableCurrencies={availableCurrencies}
            rates={rates}
            defaultDateIso={defaultTxDateIso}
            customCategories={customCategories}
            categoryPrefs={categoryPrefs}
            onAddCustomCategory={handleAddCustomCategory}
            onEditCategory={handleEditCategory}
            onDeleteCategory={handleDeleteCategory}
            onRestoreHiddenCategories={handleRestoreHiddenCategories}
            onPickDate={openUnifiedDatePicker}
            onSave={handleSaveTransaction}
            onDelete={requestDeleteTransaction}
            onClose={() => setTxModalState((prev) => ({ ...prev, open: false }))}
            onToast={showToast}
          />
        )}

        {utilityModalState.open && (
          <UtilityModal
            open={utilityModalState.open}
            editingRecord={utilityModalState.editing}
            lang={lang}
            defaultCurrency={defaultCurrency}
            availableCurrencies={availableCurrencies}
            rates={rates}
            services={utilityServices}
            defaultDateIso={defaultTxDateIso}
            onAddService={handleAddUtilityService}
            onUpdateService={handleUpdateUtilityService}
            onDeleteService={handleDeleteUtilityService}
            onPickDate={openUnifiedDatePicker}
            onSave={handleSaveUtility}
            onDelete={requestDeleteUtility}
            onClose={() => setUtilityModalState((prev) => ({ ...prev, open: false }))}
            onToast={showToast}
          />
        )}

        {voiceOpen && (
          <VoiceModal
            open={voiceOpen}
            lang={lang}
            defaultCurrency={defaultCurrency}
            availableCurrencies={availableCurrencies}
            rates={rates}
            activeYear={activeYear}
            activeMonth={activeMonth}
            mode={activeVoiceMode}
            customCategories={customCategories}
            categoryPrefs={categoryPrefs}
            utilityServices={utilityServices}
            onAddUtilityService={handleAddUtilityService}
            onUpdateUtilityService={handleUpdateUtilityService}
            onDeleteUtilityService={handleDeleteUtilityService}
            onDraftPresenceChange={handleVoiceDraftPresenceChange}
            onPickDate={openUnifiedDatePicker}
            onApplyTransactions={handleApplyVoiceTransactions}
            onApplyUtilities={handleApplyVoiceUtilities}
            onClose={() => {
              setVoiceOpen(false);
              setVoiceDraftTick((t) => t + 1);
            }}
            onToast={showToast}
          />
        )}

        {Boolean(planEditorTarget) && (
          <PlanEditorModal
            target={planEditorTarget}
            lang={lang}
            defaultCurrency={defaultCurrency}
            availableCurrencies={availableCurrencies}
            customCategories={customCategories}
            categoryPrefs={categoryPrefs}
            onPickDate={openUnifiedDatePicker}
            onSaveLimit={handleSaveLimit}
            onDeleteLimit={handleDeleteLimit}
            onSaveGoal={handleSaveGoal}
            onDeleteGoal={handleDeleteGoal}
            onClose={() => setPlanEditorTarget(null)}
          />
        )}

        {settingsOpen && (
          <SettingsModal
            open={settingsOpen}
            lang={lang}
            countryId={countryId}
            defaultCurrency={defaultCurrency}
            availableCurrencies={availableCurrencies}
            rates={rates}
            uiScale={uiScale}
            uiStyle={uiStyle}
            onChangeCountry={(cId) => {
              setCountryId(cId);
              const nextCurr = getDefaultCurrencyForCountry(cId);
              setDefaultCurrency(nextCurr);
              setDisplayCurrency(nextCurr);
            }}
            onChangeLang={setLang}
            onChangeDefaultCurrency={(curr) => {
              setDefaultCurrency(curr);
              setDisplayCurrency(curr);
            }}
            onChangeUiScale={setUiScale}
            onChangeUiStyle={setUiStyle}
            onExportJson={handleExportJson}
            onImportJsonFile={handleImportJsonFile}
            onDownloadExcelTemplate={handleDownloadExcelTemplate}
            googleEmail={googleAuth.email}
            googleHasToken={googleAuth.hasToken}
            googleSheetsBusy={googleSheetsBusy}
            createdGoogleSheet={createdGoogleSheet}
            onOpenGoogleSheetsTemplate={() => void handleOpenGoogleSheetsTemplate()}
            onSignOutGoogleSheets={() => void handleSignOutGoogleSheets()}
            onParseSpreadsheetFile={handleParseSpreadsheetFile}
            onCommitImportedTransactions={handleCommitImportedTransactions}
            onMergeBankTransactions={handleMergeBankTransactions}
            securityConfig={securityConfig}
            onUpdateSecurityConfig={handleUpdateSecurityConfig}
            onLockAppNow={() => {
              setSettingsOpen(false);
              setIsAppLocked(true);
            }}
            autoBackupEnabled={autoBackupEnabled}
            autoBackupMeta={autoBackupMeta}
            onToggleAutoBackup={handleToggleAutoBackup}
            onRunAutoBackupNow={handleRunAutoBackupNow}
            onOpenAutoBackupFolder={handleOpenAutoBackupFolder}
            onPreviewMonobankNotification={showMonoLiveAlertPayload}
            onToast={showToast}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {Boolean(fullscreenChart) && (
          <FullscreenChartModal
            payload={fullscreenChart}
            lang={lang}
            displayCurrency={displayCurrency}
            rates={rates}
            showNumbers={showChartNumbers}
            onToggleNumbers={handleToggleChartNumbers}
            onClose={() => setFullscreenChart(null)}
          />
        )}

        {Boolean(datePickerReq) && (
          <UnifiedDatePickerModal
            open={Boolean(datePickerReq)}
            value={datePickerReq?.value || ''}
            title={datePickerReq?.title}
            allowClear={datePickerReq?.allowClear}
            lang={lang}
            extraYears={[
              getDatedRecordYearBoundsCached(transactions).minYear,
              getDatedRecordYearBoundsCached(transactions).maxYear,
              getDatedRecordYearBoundsCached(utilities).minYear,
              getDatedRecordYearBoundsCached(utilities).maxYear,
            ]}
            onSelect={(iso) => {
              datePickerReq?.onSelect(iso);
            }}
            onClose={() => setDatePickerReq(null)}
          />
        )}

        {Boolean(pendingDelete) && (
          <ConfirmDeleteModal
            open={Boolean(pendingDelete)}
            lang={lang}
            title={pendingDelete?.title}
            message={pendingDelete?.message}
            itemLabel={pendingDelete?.itemLabel}
            itemDetail={pendingDelete?.itemDetail}
            onConfirm={handleConfirmPendingDelete}
            onCancel={() => setPendingDelete(null)}
          />
        )}
      </Suspense>

      {/* Focused Google Drive Template Handoff Modal (opened via ?gdrive_template=1 from Android APK into Chrome) */}
      {gdriveHandoffOpen && (
        <div
          data-testid="gdrive-handoff-modal"
          role="dialog"
          aria-modal="true"
          aria-label={pickLang(
            lang,
            'Save template to Google Drive',
            'Сохранить образец на Google Диск',
            'Зберегти зразок на Google Диск'
          )}
          onClick={(e) => {
            if (e.target === e.currentTarget) setGdriveHandoffOpen(false);
          }}
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-950/76 backdrop-blur-sm"
        >
          <div className="app-surface w-full max-w-sm p-4 space-y-3.5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-black leading-snug">
                    {pickLang(
                      lang,
                      'Google Drive Template',
                      'Образец на Google Диск',
                      'Зразок на Google Диск'
                    )}
                  </h2>
                  <p className="text-[11px] font-bold text-muted leading-snug">
                    {pickLang(
                      lang,
                      'Choose your Google account to save the NeuroMint template',
                      'Выберите Google-аккаунт для сохранения таблицы NeuroMint',
                      'Оберіть Google-акаунт для збереження таблиці NeuroMint'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="gdrive-handoff-close"
                onClick={() => setGdriveHandoffOpen(false)}
                aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
                className="w-8 h-8 rounded-full app-subsurface flex items-center justify-center text-muted shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!googleSheetsBusy && !createdGoogleSheet && (
              <button
                type="button"
                data-testid="gdrive-handoff-save-btn"
                onClick={() => void handleOpenGoogleSheetsTemplate()}
                className="gsi-material-button w-full"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span className="whitespace-normal text-center leading-snug">
                  {pickLang(
                    lang,
                    'Sign in with Google & Save to Drive',
                    'Войти в Google и сохранить на Диск',
                    'Увійти в Google і зберегти на Диск'
                  )}
                </span>
              </button>
            )}

            {googleSheetsBusy && (
              <div
                data-testid="gdrive-handoff-preparing"
                className="app-subsurface p-3 space-y-2 border border-indigo-500/35"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-4 h-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-black leading-snug">
                    {pickLang(
                      lang,
                      'Preparing spreadsheet on Google Drive...',
                      'Подготовка Google Таблицы на вашем Диске...',
                      'Підготовка Google Таблиці на вашому Диску...'
                    )}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-indigo-500/15 overflow-hidden">
                  <div className="h-full w-2/3 rounded-full bg-indigo-500 animate-pulse" />
                </div>
              </div>
            )}

            {!googleSheetsBusy && createdGoogleSheet && (
              <div
                data-testid="gdrive-handoff-ready"
                className="app-subsurface p-3 space-y-2.5 border border-emerald-500/45"
              >
                <div className="text-xs font-black text-emerald-700 dark:text-emerald-300 leading-snug">
                  ✅ {pickLang(lang, 'Saved to Google Drive', 'Сохранено на Google Диск', 'Збережено на Google Диск')}
                </div>
                <a
                  href={createdGoogleSheet.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="gdrive-handoff-open-link"
                  onClick={(e) => {
                    if (cachedGoogleSheetsMod?.tryOpenNativeExternalUrl(createdGoogleSheet.spreadsheetUrl)) {
                      e.preventDefault();
                    }
                  }}
                  className="w-full py-2.5 px-3 rounded-[var(--radius-input)] text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center gap-1.5 text-center shadow-sm transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span>{pickLang(lang, 'Open', 'Открыть', 'Відкрити')}</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* NeuroMint-branded Live Bank Notification Banner */}
      {monoLiveAlert && (
        <div
          role="status"
          data-testid="monobank-live-alert"
          onClick={() => {
            setMonoLiveAlert(null);
            handleSelectTab('operations');
          }}
          className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[150] w-[min(calc(100vw-1.5rem),25rem)] cursor-pointer rounded-2xl bg-slate-950/94 backdrop-blur-xl text-white shadow-2xl border border-teal-400/35 px-3.5 py-2.5 flex items-center gap-3 transition-all"
        >
          <div className="relative shrink-0">
            <img
              src="/app-icon.png"
              alt="NeuroMint"
              className="w-10 h-10 rounded-xl object-contain bg-teal-500/15 p-1 border border-teal-400/30"
            />
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-slate-950 ${
                monoLiveAlert.isIncome ? 'bg-emerald-400' : 'bg-teal-400'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[0.68rem] font-extrabold uppercase tracking-wider text-teal-300">
                {monoLiveAlert.subText}
              </span>
              <span
                className={`text-xs font-black tabular-nums shrink-0 ${
                  monoLiveAlert.isIncome ? 'text-emerald-300' : 'text-amber-200'
                }`}
              >
                {monoLiveAlert.count === 1 ? monoLiveAlert.amountText : `+${monoLiveAlert.count}`}
              </span>
            </div>
            <div className="text-xs font-extrabold text-white line-clamp-2 leading-snug mt-0.5">
              {monoLiveAlert.count === 1 ? monoLiveAlert.merchant : monoLiveAlert.title}
            </div>
            <div className="text-[0.7rem] text-slate-300/90 line-clamp-2 leading-snug mt-0.5">
              {monoLiveAlert.body}
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={(e) => {
              e.stopPropagation();
              setMonoLiveAlert(null);
            }}
            className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Toast Notification — responsive wrapping so warnings never overflow screen width at 125% scale */}
      {toastMsg && (
        <div
          role="status"
          data-testid="app-toast"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[140] w-max max-w-[calc(100vw-1.5rem)] px-4 py-2.5 rounded-2xl bg-slate-900/94 text-white text-xs font-extrabold shadow-xl border border-white/15 text-center break-words leading-snug"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
