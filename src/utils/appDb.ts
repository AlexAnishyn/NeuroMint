import Dexie, { type Table } from 'dexie';
import {
  STORAGE_KEY_PLAN,
  STORAGE_KEY_TX,
} from '../data/constants';
import type {
  CategoryLimit,
  SavingsGoal,
  Transaction,
  UtilityRecord,
  UtilityServiceDef,
} from '../types';
import type { CategoryCustomizationState, CustomCategoryDef } from './customCategories';
import { stripLegacyDemoMonobankTransactions } from './monobankSync';
import { STORAGE_KEY_UTILITIES } from './utilities';

export interface AppDbKvEntry {
  key: string;
  value: unknown;
  updatedAt: number;
}

export class NeuroMintDatabase extends Dexie {
  transactions!: Table<Transaction, string>;
  utilities!: Table<UtilityRecord, string>;
  kv!: Table<AppDbKvEntry, string>;

  constructor(name = 'NeuroMintDB') {
    super(name);
    this.version(1).stores({
      transactions: 'id, date, type, category, currency',
      utilities: 'id, date, service, currency',
      kv: 'key',
    });
  }
}

export interface CollectionDiff<T extends { id: string }> {
  toPut: T[];
  toDeleteIds: string[];
  nextHashes: Map<string, string>;
}

/**
 * Computes minimal incremental writes & deletes between the previously synced
 * snapshot hash map and the next array so Dexie never rewrites thousands of
 * untouched rows on a single edit.
 */
export function computeCollectionDiff<T extends { id: string }>(
  prevHashes: Map<string, string> | null,
  nextItems: T[]
): CollectionDiff<T> {
  const nextHashes = new Map<string, string>();
  const toPut: T[] = [];

  for (let i = 0; i < nextItems.length; i += 1) {
    const item = nextItems[i];
    if (!item || typeof item.id !== 'string' || !item.id) continue;
    const serialized = JSON.stringify(item);
    nextHashes.set(item.id, serialized);
    if (!prevHashes || prevHashes.get(item.id) !== serialized) {
      toPut.push(item);
    }
  }

  const toDeleteIds: string[] = [];
  if (prevHashes) {
    for (const prevId of prevHashes.keys()) {
      if (!nextHashes.has(prevId)) {
        toDeleteIds.push(prevId);
      }
    }
  }

  return { toPut, toDeleteIds, nextHashes };
}

/**
 * Maximum JSON length mirrored into synchronous localStorage.
 * Above ~3.2 MB (thousands of multi-year records), IndexedDB (Dexie) is the sole
 * store so localStorage quota limits and synchronous main-thread dumps never freeze the UI.
 */
export const MAX_LOCALSTORAGE_MIRROR_BYTES = 3_200_000;

export function safeMirrorToLocalStorage(key: string, data: unknown): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const json = JSON.stringify(data);
    if (json.length > MAX_LOCALSTORAGE_MIRROR_BYTES) {
      return false;
    }
    localStorage.setItem(key, json);
    return true;
  } catch {
    return false;
  }
}

export function isIndexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

let dbInstance: NeuroMintDatabase | null = null;

export function getAppDb(): NeuroMintDatabase | null {
  if (!isIndexedDbAvailable()) return null;
  if (!dbInstance) {
    dbInstance = new NeuroMintDatabase('NeuroMintDB');
  }
  return dbInstance;
}

export interface AppDbFallbackSnapshot {
  transactions: Transaction[];
  isDemoSeed: boolean;
  utilities: UtilityRecord[];
  limits: CategoryLimit[];
  goals: SavingsGoal[];
  customCategories: CustomCategoryDef[];
  categoryPrefs: CategoryCustomizationState;
  utilityServices: UtilityServiceDef[];
}

export interface AppDbHydrationResult {
  source: 'indexeddb' | 'migrated_local' | 'fallback';
  transactions?: Transaction[];
  utilities?: UtilityRecord[];
  limits?: CategoryLimit[];
  goals?: SavingsGoal[];
  customCategories?: CustomCategoryDef[];
  categoryPrefs?: CategoryCustomizationState;
  utilityServices?: UtilityServiceDef[];
}

// Track synced hashes per collection for incremental Dexie updates
let syncedTxHashes: Map<string, string> | null = null;
let syncedUtilHashes: Map<string, string> | null = null;

// Pending debounced tasks
let txTimer: ReturnType<typeof setTimeout> | null = null;
let pendingTxList: Transaction[] | null = null;

let utilTimer: ReturnType<typeof setTimeout> | null = null;
let pendingUtilList: UtilityRecord[] | null = null;

const pendingKvMap = new Map<string, unknown>();
let kvTimer: ReturnType<typeof setTimeout> | null = null;

function buildHashMap<T extends { id: string }>(items: T[]): Map<string, string> {
  const map = new Map<string, string>();
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item && typeof item.id === 'string' && item.id) {
      map.set(item.id, JSON.stringify(item));
    }
  }
  return map;
}

/**
 * Hydrates core collections from Dexie IndexedDB on startup.
 * - If IndexedDB already holds migrated user data, returns it immediately (restoring full
 *   multi-year history even if localStorage was cleared or exceeded 5 MB).
 * - Otherwise seeds IndexedDB cleanly from the current localStorage snapshot in the background.
 */
export async function hydrateAppDataFromDb(
  fallback: AppDbFallbackSnapshot
): Promise<AppDbHydrationResult> {
  const db = getAppDb();
  if (!db) {
    return { source: 'fallback' };
  }

  try {
    const [migratedEntry, dbTxRaw, dbUtilities, planEntry, customCatsEntry, catPrefsEntry, utilServicesEntry] =
      await Promise.all([
        db.kv.get('migrated_v1'),
        db.transactions.toArray(),
        db.utilities.toArray(),
        db.kv.get('plan'),
        db.kv.get('customCategories'),
        db.kv.get('categoryPrefs'),
        db.kv.get('utilityServices'),
      ]);

    const hasDbData =
      Boolean(migratedEntry?.value) || dbTxRaw.length > 0 || dbUtilities.length > 0;

    if (hasDbData) {
      const cleanedTx = stripLegacyDemoMonobankTransactions(dbTxRaw).sort(
        (a, b) =>
          String(b?.date || '').localeCompare(String(a?.date || '')) ||
          String(b?.id || '').localeCompare(String(a?.id || ''))
      );
      const sortedUtils = [...dbUtilities].sort(
        (a, b) =>
          String(b?.date || '').localeCompare(String(a?.date || '')) ||
          String(b?.id || '').localeCompare(String(a?.id || ''))
      );

      // If localStorage has user-edited transactions that are newer/present while IndexedDB is empty,
      // prefer whichever has non-demo data so external localStorage restores/imports are never overwritten.
      const useDbTx =
        cleanedTx.length > 0 ||
        (Boolean(migratedEntry?.value) && (fallback.isDemoSeed || fallback.transactions.length === 0));

      const finalTx = useDbTx ? cleanedTx : fallback.transactions;
      const finalUtils =
        sortedUtils.length > 0 || fallback.utilities.length === 0 ? sortedUtils : fallback.utilities;

      syncedTxHashes = buildHashMap(finalTx);
      syncedUtilHashes = buildHashMap(finalUtils);

      const planVal = planEntry?.value as
        | { limits?: CategoryLimit[]; goals?: SavingsGoal[] }
        | undefined;

      return {
        source: 'indexeddb',
        transactions: useDbTx ? cleanedTx : undefined,
        utilities: sortedUtils.length > 0 ? sortedUtils : undefined,
        limits: Array.isArray(planVal?.limits) ? planVal.limits : undefined,
        goals: Array.isArray(planVal?.goals) ? planVal.goals : undefined,
        customCategories: Array.isArray(customCatsEntry?.value)
          ? (customCatsEntry.value as CustomCategoryDef[])
          : undefined,
        categoryPrefs:
          catPrefsEntry?.value && typeof catPrefsEntry.value === 'object'
            ? (catPrefsEntry.value as CategoryCustomizationState)
            : undefined,
        utilityServices:
          Array.isArray(utilServicesEntry?.value) && utilServicesEntry.value.length > 0
            ? (utilServicesEntry.value as UtilityServiceDef[])
            : undefined,
      };
    }

    // First-time migration from localStorage -> Dexie IndexedDB
    if (!fallback.isDemoSeed || fallback.utilities.length > 0) {
      const now = Date.now();
      await db.transaction('rw', db.transactions, db.utilities, db.kv, async () => {
        const validTx = !fallback.isDemoSeed
          ? fallback.transactions.filter((t) => t && typeof t.id === 'string' && t.id.length > 0)
          : [];
        if (validTx.length > 0) {
          await db.transactions.bulkPut(validTx);
        }
        const validUtils = fallback.utilities.filter(
          (u) => u && typeof u.id === 'string' && u.id.length > 0
        );
        if (validUtils.length > 0) {
          await db.utilities.bulkPut(validUtils);
        }
        await db.kv.bulkPut([
          { key: 'plan', value: { limits: fallback.limits, goals: fallback.goals }, updatedAt: now },
          { key: 'customCategories', value: fallback.customCategories, updatedAt: now },
          { key: 'categoryPrefs', value: fallback.categoryPrefs, updatedAt: now },
          { key: 'utilityServices', value: fallback.utilityServices, updatedAt: now },
          { key: 'migrated_v1', value: true, updatedAt: now },
        ]);
      });
      syncedTxHashes = buildHashMap(fallback.isDemoSeed ? [] : fallback.transactions);
      syncedUtilHashes = buildHashMap(fallback.utilities);
      return { source: 'migrated_local' };
    }

    syncedTxHashes = new Map();
    syncedUtilHashes = new Map();
    return { source: 'fallback' };
  } catch {
    return { source: 'fallback' };
  }
}

async function persistTransactionsNow(items: Transaction[]): Promise<void> {
  const db = getAppDb();
  if (!db) return;
  try {
    const diff = computeCollectionDiff(syncedTxHashes, items);
    const prevWasNull = syncedTxHashes === null;
    await db.transaction('rw', db.transactions, db.kv, async () => {
      const validItems = items.filter((t) => t && typeof t.id === 'string' && t.id.length > 0);
      if (prevWasNull) {
        await db.transactions.clear();
        if (validItems.length > 0) {
          await db.transactions.bulkPut(validItems);
        }
      } else {
        if (diff.toDeleteIds.length > 0) {
          await db.transactions.bulkDelete(diff.toDeleteIds);
        }
        if (diff.toPut.length > 0) {
          await db.transactions.bulkPut(diff.toPut);
        }
      }
      await db.kv.put({ key: 'migrated_v1', value: true, updatedAt: Date.now() });
    });
    syncedTxHashes = diff.nextHashes;
  } catch {
    // Non-fatal: fallback mirror still handled separately
  }
}

async function persistUtilitiesNow(items: UtilityRecord[]): Promise<void> {
  const db = getAppDb();
  if (!db) return;
  try {
    const diff = computeCollectionDiff(syncedUtilHashes, items);
    const prevWasNull = syncedUtilHashes === null;
    await db.transaction('rw', db.utilities, db.kv, async () => {
      const validItems = items.filter((u) => u && typeof u.id === 'string' && u.id.length > 0);
      if (prevWasNull) {
        await db.utilities.clear();
        if (validItems.length > 0) {
          await db.utilities.bulkPut(validItems);
        }
      } else {
        if (diff.toDeleteIds.length > 0) {
          await db.utilities.bulkDelete(diff.toDeleteIds);
        }
        if (diff.toPut.length > 0) {
          await db.utilities.bulkPut(diff.toPut);
        }
      }
      await db.kv.put({ key: 'migrated_v1', value: true, updatedAt: Date.now() });
    });
    syncedUtilHashes = diff.nextHashes;
  } catch {
    // Non-fatal
  }
}

async function persistKvNow(): Promise<void> {
  const db = getAppDb();
  if (!db || pendingKvMap.size === 0) return;
  const entries: AppDbKvEntry[] = [];
  const now = Date.now();
  pendingKvMap.forEach((value, key) => {
    entries.push({ key, value, updatedAt: now });
  });
  pendingKvMap.clear();
  try {
    await db.kv.bulkPut(entries);
  } catch {
    // Non-fatal
  }
}

/**
 * Schedules an async, incremental Dexie IndexedDB write for transactions
 * plus a size-bounded localStorage mirror (skipped if payload > 3.2 MB).
 */
export function scheduleDbPersistTransactions(items: Transaction[], debounceMs = 180): void {
  pendingTxList = items;
  if (txTimer !== null) clearTimeout(txTimer);
  txTimer = setTimeout(() => {
    txTimer = null;
    const batch = pendingTxList;
    pendingTxList = null;
    if (!batch) return;
    safeMirrorToLocalStorage(STORAGE_KEY_TX, batch);
    void persistTransactionsNow(batch);
  }, debounceMs);
}

/**
 * Schedules an async, incremental Dexie IndexedDB write for utilities
 * plus a size-bounded localStorage mirror.
 */
export function scheduleDbPersistUtilities(items: UtilityRecord[], debounceMs = 180): void {
  pendingUtilList = items;
  if (utilTimer !== null) clearTimeout(utilTimer);
  utilTimer = setTimeout(() => {
    utilTimer = null;
    const batch = pendingUtilList;
    pendingUtilList = null;
    if (!batch) return;
    safeMirrorToLocalStorage(STORAGE_KEY_UTILITIES, batch);
    void persistUtilitiesNow(batch);
  }, debounceMs);
}

/**
 * Schedules a debounced KV write into Dexie IndexedDB.
 */
export function scheduleDbPersistKv(key: string, value: unknown, debounceMs = 150): void {
  pendingKvMap.set(key, value);
  if (kvTimer !== null) clearTimeout(kvTimer);
  kvTimer = setTimeout(() => {
    kvTimer = null;
    if (key === 'plan') {
      safeMirrorToLocalStorage(STORAGE_KEY_PLAN, value);
    }
    void persistKvNow();
  }, debounceMs);
}

/**
 * Immediately flushes all pending debounced IndexedDB writes (call on pagehide / visibilitychange).
 */
export async function flushPendingDbWrites(): Promise<void> {
  const tasks: Promise<void>[] = [];
  if (txTimer !== null) {
    clearTimeout(txTimer);
    txTimer = null;
  }
  if (pendingTxList) {
    const batch = pendingTxList;
    pendingTxList = null;
    safeMirrorToLocalStorage(STORAGE_KEY_TX, batch);
    tasks.push(persistTransactionsNow(batch));
  }
  if (utilTimer !== null) {
    clearTimeout(utilTimer);
    utilTimer = null;
  }
  if (pendingUtilList) {
    const batch = pendingUtilList;
    pendingUtilList = null;
    safeMirrorToLocalStorage(STORAGE_KEY_UTILITIES, batch);
    tasks.push(persistUtilitiesNow(batch));
  }
  if (kvTimer !== null) {
    clearTimeout(kvTimer);
    kvTimer = null;
  }
  if (pendingKvMap.size > 0) {
    tasks.push(persistKvNow());
  }
  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}
