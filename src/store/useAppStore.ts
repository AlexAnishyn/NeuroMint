import { create } from 'zustand';
import {
  INITIAL_TRANSACTIONS,
  STORAGE_KEY_LANG,
  STORAGE_KEY_PLAN,
  STORAGE_KEY_TX,
  setActiveCategoryOverrides,
} from '../data/constants';
import type {
  ActiveTab,
  CategoryLimit,
  LangCode,
  OperationsFilter,
  SavingsGoal,
  Transaction,
  UtilityPayerFilter,
  UtilityRecord,
  UtilityServiceDef,
} from '../types';
import {
  loadCategoryPrefs,
  loadCustomCategories,
  type CategoryCustomizationState,
  type CustomCategoryDef,
} from '../utils/customCategories';
import { stripLegacyDemoMonobankTransactions } from '../utils/monobankSync';
import { loadUtilities, loadUtilityServices } from '../utils/utilities';
import type { AppDbHydrationResult } from '../utils/appDb';

export type StateUpdater<T> = T | ((prev: T) => T);

function resolveUpdater<T>(updater: StateUpdater<T>, prev: T): T {
  return typeof updater === 'function' ? (updater as (p: T) => T)(prev) : updater;
}

function safeGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, val: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, val);
  } catch {
    // ignore quota errors
  }
}

export function loadInitialTransactionsSnapshot(): { items: Transaction[]; isDemoSeed: boolean } {
  try {
    const raw = safeGet(STORAGE_KEY_TX);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const sanitized = parsed
          .filter((item): item is Transaction => Boolean(item && typeof item === 'object'))
          .map((item, idx) =>
            typeof item.id === 'string' && item.id.trim()
              ? item
              : { ...item, id: `tx_legacy_${idx}_${String(item.date || '')}` }
          );
        const cleaned = stripLegacyDemoMonobankTransactions(sanitized);
        if (cleaned.length !== parsed.length) {
          safeSet(STORAGE_KEY_TX, JSON.stringify(cleaned));
        }
        return { items: cleaned, isDemoSeed: false };
      }
    }
  } catch {
    // fallback
  }
  return { items: INITIAL_TRANSACTIONS, isDemoSeed: true };
}

export function loadInitialPlanSnapshot(): { limits: CategoryLimit[]; goals: SavingsGoal[] } {
  try {
    const raw = safeGet(STORAGE_KEY_PLAN);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          limits: Array.isArray(parsed.limits) ? parsed.limits : [],
          goals: Array.isArray(parsed.goals) ? parsed.goals : [],
        };
      }
    }
  } catch {
    // ignore
  }
  return { limits: [], goals: [] };
}

export interface AppStoreState {
  // Core domain collections
  transactions: Transaction[];
  isDemoSeed: boolean;
  utilities: UtilityRecord[];
  limits: CategoryLimit[];
  goals: SavingsGoal[];
  customCategories: CustomCategoryDef[];
  categoryPrefs: CategoryCustomizationState;
  utilityServices: UtilityServiceDef[];
  dbHydrated: boolean;

  // Navigation, search & active period filters
  activeTab: ActiveTab;
  tabHistory: ActiveTab[];
  mountedTabs: Record<ActiveTab, boolean>;
  opsFilter: OperationsFilter;
  opsSearchQuery: string;
  utilSearchQuery: string;
  utilityPayerFilter: UtilityPayerFilter;
  utilityServiceKey: string | null;
  activeYear: number;
  activeMonth: number;
  activeRangeStart: string | null;
  activeRangeEnd: string | null;
  isAllTime: boolean;

  // Actions
  setTransactions: (updater: StateUpdater<Transaction[]>) => void;
  setUtilities: (updater: StateUpdater<UtilityRecord[]>) => void;
  setLimits: (updater: StateUpdater<CategoryLimit[]>) => void;
  setGoals: (updater: StateUpdater<SavingsGoal[]>) => void;
  setCustomCategories: (updater: StateUpdater<CustomCategoryDef[]>) => void;
  setCategoryPrefs: (updater: StateUpdater<CategoryCustomizationState>) => void;
  setUtilityServices: (updater: StateUpdater<UtilityServiceDef[]>) => void;

  setActiveTab: (updater: StateUpdater<ActiveTab>) => void;
  setTabHistory: (updater: StateUpdater<ActiveTab[]>) => void;
  setMountedTabs: (updater: StateUpdater<Record<ActiveTab, boolean>>) => void;
  setOpsFilter: (updater: StateUpdater<OperationsFilter>) => void;
  setOpsSearchQuery: (updater: StateUpdater<string>) => void;
  setUtilSearchQuery: (updater: StateUpdater<string>) => void;
  setUtilityPayerFilter: (updater: StateUpdater<UtilityPayerFilter>) => void;
  setUtilityServiceKey: (updater: StateUpdater<string | null>) => void;
  setActiveYear: (updater: StateUpdater<number>) => void;
  setActiveMonth: (updater: StateUpdater<number>) => void;
  setActiveRangeStart: (updater: StateUpdater<string | null>) => void;
  setActiveRangeEnd: (updater: StateUpdater<string | null>) => void;
  setIsAllTime: (updater: StateUpdater<boolean>) => void;

  applyDbHydration: (hydrated: AppDbHydrationResult) => void;
}

const initTx = loadInitialTransactionsSnapshot();
const initPlan = loadInitialPlanSnapshot();
const initCatPrefs = loadCategoryPrefs();
setActiveCategoryOverrides(initCatPrefs.overrides);
const initNow = new Date();

function detectInitLang(): LangCode {
  const stored = safeGet(STORAGE_KEY_LANG);
  if (stored === 'en' || stored === 'uk' || stored === 'ru') return stored;
  return 'ru';
}

export const useAppStore = create<AppStoreState>((set) => ({
  transactions: initTx.items,
  isDemoSeed: initTx.isDemoSeed,
  utilities: loadUtilities(),
  limits: initPlan.limits,
  goals: initPlan.goals,
  customCategories: loadCustomCategories(),
  categoryPrefs: initCatPrefs,
  utilityServices: loadUtilityServices(detectInitLang()),
  dbHydrated: false,

  activeTab: 'operations',
  tabHistory: [],
  mountedTabs: {
    operations: true,
    analytics: false,
    plan: false,
    pictures: false,
    utilities: false,
  },
  opsFilter: 'all',
  opsSearchQuery: '',
  utilSearchQuery: '',
  utilityPayerFilter: 'all',
  utilityServiceKey: null,
  activeYear: initTx.isDemoSeed ? 2026 : initNow.getFullYear(),
  activeMonth: initTx.isDemoSeed ? 10 : initNow.getMonth(),
  activeRangeStart: null,
  activeRangeEnd: null,
  isAllTime: false,

  setTransactions: (updater) =>
    set((s) => ({
      transactions: resolveUpdater(updater, s.transactions),
      isDemoSeed: false,
    })),
  setUtilities: (updater) =>
    set((s) => ({ utilities: resolveUpdater(updater, s.utilities) })),
  setLimits: (updater) =>
    set((s) => ({ limits: resolveUpdater(updater, s.limits) })),
  setGoals: (updater) =>
    set((s) => ({ goals: resolveUpdater(updater, s.goals) })),
  setCustomCategories: (updater) =>
    set((s) => ({ customCategories: resolveUpdater(updater, s.customCategories) })),
  setCategoryPrefs: (updater) =>
    set((s) => {
      const next = resolveUpdater(updater, s.categoryPrefs);
      setActiveCategoryOverrides(next.overrides);
      return { categoryPrefs: next };
    }),
  setUtilityServices: (updater) =>
    set((s) => ({ utilityServices: resolveUpdater(updater, s.utilityServices) })),

  setActiveTab: (updater) =>
    set((s) => ({ activeTab: resolveUpdater(updater, s.activeTab) })),
  setTabHistory: (updater) =>
    set((s) => ({ tabHistory: resolveUpdater(updater, s.tabHistory) })),
  setMountedTabs: (updater) =>
    set((s) => ({ mountedTabs: resolveUpdater(updater, s.mountedTabs) })),
  setOpsFilter: (updater) =>
    set((s) => ({ opsFilter: resolveUpdater(updater, s.opsFilter) })),
  setOpsSearchQuery: (updater) =>
    set((s) => ({ opsSearchQuery: resolveUpdater(updater, s.opsSearchQuery) })),
  setUtilSearchQuery: (updater) =>
    set((s) => ({ utilSearchQuery: resolveUpdater(updater, s.utilSearchQuery) })),
  setUtilityPayerFilter: (updater) =>
    set((s) => ({ utilityPayerFilter: resolveUpdater(updater, s.utilityPayerFilter) })),
  setUtilityServiceKey: (updater) =>
    set((s) => ({ utilityServiceKey: resolveUpdater(updater, s.utilityServiceKey) })),
  setActiveYear: (updater) =>
    set((s) => ({ activeYear: resolveUpdater(updater, s.activeYear) })),
  setActiveMonth: (updater) =>
    set((s) => ({ activeMonth: resolveUpdater(updater, s.activeMonth) })),
  setActiveRangeStart: (updater) =>
    set((s) => ({ activeRangeStart: resolveUpdater(updater, s.activeRangeStart) })),
  setActiveRangeEnd: (updater) =>
    set((s) => ({ activeRangeEnd: resolveUpdater(updater, s.activeRangeEnd) })),
  setIsAllTime: (updater) =>
    set((s) => ({ isAllTime: resolveUpdater(updater, s.isAllTime) })),

  applyDbHydration: (hydrated) =>
    set((s) => {
      if (hydrated.source !== 'indexeddb') {
        return { dbHydrated: true };
      }
      const patch: Partial<AppStoreState> = { dbHydrated: true };
      if (hydrated.transactions) {
        const hydratedIds = new Set(hydrated.transactions.map((t) => t.id));
        const startupMonoExtras = s.transactions.filter(
          (t) => typeof t.id === 'string' && t.id.startsWith('mono_') && !hydratedIds.has(t.id)
        );
        patch.transactions =
          startupMonoExtras.length > 0
            ? [...startupMonoExtras, ...hydrated.transactions].sort((a, b) =>
                (b.date || '').localeCompare(a.date || '')
              )
            : hydrated.transactions;
        patch.isDemoSeed = false;
        // If we were on the demo seed month (2026-11), jump to current calendar month for real restored DB data
        if (s.isDemoSeed) {
          const now = new Date();
          patch.activeYear = now.getFullYear();
          patch.activeMonth = now.getMonth();
        }
      }
      if (hydrated.utilities) {
        patch.utilities = hydrated.utilities;
      }
      if (hydrated.limits) {
        patch.limits = hydrated.limits;
      }
      if (hydrated.goals) {
        patch.goals = hydrated.goals;
      }
      if (hydrated.customCategories) {
        patch.customCategories = hydrated.customCategories;
      }
      if (hydrated.categoryPrefs) {
        setActiveCategoryOverrides(hydrated.categoryPrefs.overrides);
        patch.categoryPrefs = hydrated.categoryPrefs;
      }
      if (hydrated.utilityServices && hydrated.utilityServices.length > 0) {
        patch.utilityServices = hydrated.utilityServices;
      }
      return patch;
    }),
}));
