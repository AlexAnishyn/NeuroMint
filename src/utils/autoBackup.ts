import type { CategoryLimit, LangCode, SavingsGoal, Transaction } from '../types';
import type { CustomCategoryDef } from './customCategories';
import type { MonobankSavedConfig } from './monobankSync';

export const STORAGE_KEY_AUTOBACKUP_ENABLED = 'neuromint_autobackup_enabled_v1';
export const STORAGE_KEY_AUTOBACKUP_SNAPSHOT = 'neuromint_auto_backup_v1';
export const STORAGE_KEY_AUTOBACKUP_META = 'neuromint_autobackup_meta_v1';

export interface AutoBackupMeta {
  savedAt: string;
  txCount: number;
  folderPath: string;
  target: 'android' | 'web';
}

export interface NeuroMintBackupPayload {
  version: number;
  app: string;
  exportedAt: string;
  transactions: Transaction[];
  limits: CategoryLimit[];
  goals: SavingsGoal[];
  customCategories: CustomCategoryDef[];
}

interface NativeAutoBackupBridge {
  postMessage?: (msg: string) => void;
}

interface NativeMonobankBgBridge {
  postMessage?: (msg: string) => void;
}

declare global {
  interface Window {
    NeuroMintAutoBackup?: NativeAutoBackupBridge;
    NeuroMintMonobankBg?: NativeMonobankBgBridge;
    __nmAutoBackupResolve?: (reqId: string, res: { ok?: boolean; path?: string; content?: string }) => void;
  }
}

export function isNativeAutoBackupAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof window.NeuroMintAutoBackup?.postMessage === 'function';
}

export function isNativeMonobankBgAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof window.NeuroMintMonobankBg?.postMessage === 'function';
}

export function loadAutoBackupEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(STORAGE_KEY_AUTOBACKUP_ENABLED) === '1';
  } catch {
    return false;
  }
}

export function saveAutoBackupEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY_AUTOBACKUP_ENABLED, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function loadAutoBackupMeta(): AutoBackupMeta | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY_AUTOBACKUP_META);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AutoBackupMeta>;
    if (!parsed || typeof parsed.savedAt !== 'string') return null;
    return {
      savedAt: parsed.savedAt,
      txCount: Number(parsed.txCount) || 0,
      folderPath: typeof parsed.folderPath === 'string' ? parsed.folderPath : 'Neuromint/neuromint-auto-backup.json',
      target: parsed.target === 'android' ? 'android' : 'web',
    };
  } catch {
    return null;
  }
}

export function buildStandardBackupPayload(
  transactions: Transaction[],
  limits: CategoryLimit[],
  goals: SavingsGoal[],
  customCategories: CustomCategoryDef[]
): NeuroMintBackupPayload {
  return {
    version: 2,
    app: 'NeuroMint',
    exportedAt: new Date().toISOString(),
    transactions,
    limits,
    goals,
    customCategories,
  };
}

function invokeNativeAutoBackup(
  action: 'save' | 'read',
  content?: string
): Promise<{ ok: boolean; path?: string; content?: string }> {
  if (!isNativeAutoBackupAvailable()) {
    return Promise.resolve({ ok: false });
  }
  return new Promise((resolve) => {
    const reqId = `ab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let settled = false;
    const prev = window.__nmAutoBackupResolve;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({ ok: false });
      }
    }, 4000);

    window.__nmAutoBackupResolve = (id, res) => {
      if (id === reqId && !settled) {
        settled = true;
        window.clearTimeout(timer);
        window.__nmAutoBackupResolve = prev;
        resolve({
          ok: Boolean(res?.ok),
          path: typeof res?.path === 'string' ? res.path : undefined,
          content: typeof res?.content === 'string' ? res.content : undefined,
        });
      } else if (prev) {
        prev(id, res);
      }
    };

    try {
      window.NeuroMintAutoBackup?.postMessage?.(
        JSON.stringify({
          reqId,
          action,
          fileName: 'neuromint-auto-backup.json',
          content: content || '',
        })
      );
    } catch {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve({ ok: false });
      }
    }
  });
}

/**
 * Persists a standard importable NeuroMint JSON backup automatically:
 * - Always writes a protected local snapshot (`neuromint_auto_backup_v1`).
 * - Inside the Android APK, ALSO writes `Neuromint/neuromint-auto-backup.json` inside the protected
 *   app-scoped Neuromint folder via native `NeuroMintAutoBackup`.
 */
export async function writeAutoBackupSnapshot(
  transactions: Transaction[],
  limits: CategoryLimit[],
  goals: SavingsGoal[],
  customCategories: CustomCategoryDef[]
): Promise<AutoBackupMeta> {
  const payload = buildStandardBackupPayload(transactions, limits, goals, customCategories);
  const json = JSON.stringify(payload, null, 2);

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_AUTOBACKUP_SNAPSHOT, json);
    }
  } catch {
    // Storage quota exceeded — native file save below still runs
  }

  let target: 'android' | 'web' = 'web';
  let folderPath = 'Neuromint/neuromint-auto-backup.json';

  if (isNativeAutoBackupAvailable()) {
    const nativeRes = await invokeNativeAutoBackup('save', json);
    if (nativeRes.ok) {
      target = 'android';
      if (nativeRes.path) folderPath = nativeRes.path;
    }
  }

  const meta: AutoBackupMeta = {
    savedAt: payload.exportedAt,
    txCount: transactions.length,
    folderPath,
    target,
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_AUTOBACKUP_META, JSON.stringify(meta));
    }
  } catch {
    // ignore
  }
  return meta;
}

export async function readAutoBackupSnapshotJson(): Promise<string | null> {
  if (isNativeAutoBackupAvailable()) {
    const nativeRes = await invokeNativeAutoBackup('read');
    if (nativeRes.ok && nativeRes.content && nativeRes.content.trim().startsWith('{')) {
      return nativeRes.content;
    }
  }
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY_AUTOBACKUP_SNAPSHOT);
    return raw && raw.trim().startsWith('{') ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Synchronizes Monobank live auto-sync configuration to Android's native `MonobankBgJobService`
 * so the device checks for new card operations and posts system notifications even when the app is closed.
 */
export function syncNativeMonobankBackground(
  config: MonobankSavedConfig | null,
  lang: LangCode
): void {
  if (!isNativeMonobankBgAvailable()) return;
  try {
    const enabled = Boolean(
      config &&
        config.connected &&
        config.autoSync &&
        config.token &&
        config.selectedAccountIds.length > 0
    );
    window.NeuroMintMonobankBg?.postMessage?.(
      JSON.stringify({
        action: 'configure',
        enabled,
        token: enabled ? config?.token || '' : '',
        accountIds: enabled ? config?.selectedAccountIds || [] : [],
        sinceSec: enabled
          ? Math.max(
              config?.liveSinceSec || Math.floor(Date.now() / 1000),
              ...Object.values(config?.cardLastSynced || {}).map((ms) => Math.floor(Number(ms || 0) / 1000))
            )
          : Math.floor(Date.now() / 1000),
        lang,
      })
    );
  } catch {
    // non-fatal
  }
}

/**
 * Fires a system / browser notification when new Monobank operations arrive in real time.
 */
export function notifyNewMonobankTransactions(
  addedTxs: Transaction[],
  lang: LangCode
): void {
  if (!addedTxs.length) return;
  const first = addedTxs[0];
  const sign = first.type === 'income' ? '+' : '−';
  const title =
    lang === 'en'
      ? `NeuroMint · ${addedTxs.length} new Monobank ${addedTxs.length === 1 ? 'operation' : 'operations'}`
      : lang === 'uk'
        ? `NeuroMint · Нові операції Monobank (${addedTxs.length})`
        : `NeuroMint · Новые операции Monobank (${addedTxs.length})`;
  const body =
    addedTxs.length === 1
      ? `${first.title}: ${sign}${first.amount} ${first.currency} (${first.category})`
      : `${first.title}: ${sign}${first.amount} ${first.currency} (+${addedTxs.length - 1})`;

  if (isNativeMonobankBgAvailable()) {
    try {
      window.NeuroMintMonobankBg?.postMessage?.(
        JSON.stringify({
          action: 'notify',
          title,
          body,
        })
      );
      return;
    } catch {
      // fallback to Web Notification
    }
  }

  if (typeof window !== 'undefined' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/app-icon.png',
        tag: `neuromint-mono-${first.id}`,
      });
    } catch {
      // ignore notification errors in restricted iframes
    }
  }
}
