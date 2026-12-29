import type { CategoryLimit, LangCode, SavingsGoal, Transaction, UtilityRecord } from '../types';
import type { CategoryCustomizationState, CustomCategoryDef } from './customCategories';
import {
  buildMonobankAlertsEnabledNotificationPayload,
  buildMonobankNotificationPayload,
  formatMonobankAccountLabel,
  type MonobankNotificationPayload,
  type MonobankSavedConfig,
  type NativeMonobankPendingItem,
} from './monobankSync';

export const STORAGE_KEY_AUTOBACKUP_ENABLED = 'neuromint_autobackup_enabled_v1';
export const STORAGE_KEY_AUTOBACKUP_SNAPSHOT = 'neuromint_auto_backup_v1';
export const STORAGE_KEY_AUTOBACKUP_META = 'neuromint_autobackup_meta_v1';
export const STORAGE_KEY_MONO_NOTIF_ENABLED = 'neuromint_mono_notif_enabled_v1';
export const DEFAULT_AUTOBACKUP_PATH = 'Neuromint/neuromint-auto-backup.json';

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
  categoryPrefs?: CategoryCustomizationState;
  utilities?: UtilityRecord[];
}

interface NativeAutoBackupBridge {
  postMessage?: (msg: string) => void;
}

interface NativeMonobankBgBridge {
  postMessage?: (msg: string) => void;
}

export interface NativeMonobankDrainResponse {
  items: NativeMonobankPendingItem[];
  lastApiCallAt?: number;
}

export interface NativeMonobankBgStatus {
  notificationsGranted: boolean;
  batteryOptIgnored: boolean;
  exactAlarmsAllowed: boolean;
  enabled: boolean;
}

declare global {
  interface Window {
    NeuroMintAutoBackup?: NativeAutoBackupBridge;
    NeuroMintMonobankBg?: NativeMonobankBgBridge;
    __nmAutoBackupResolve?: (reqId: string, res: { ok?: boolean; path?: string; content?: string }) => void;
    __nmMonoPendingResolve?: (reqId: string, res: NativeMonobankDrainResponse | string) => void;
    __nmMonoBgStatusResolve?: (reqId: string, res: NativeMonobankBgStatus | string | null) => void;
    __nmOnAppResume?: () => void;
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

export function loadMonobankNotificationsEnabled(): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY_MONO_NOTIF_ENABLED);
      if (stored === '1') return true;
      if (stored === '0') return false;
    }
  } catch {
    // ignore
  }
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function saveMonobankNotificationsEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY_MONO_NOTIF_ENABLED, enabled ? '1' : '0');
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
      folderPath:
        typeof parsed.folderPath === 'string' && parsed.folderPath.trim()
          ? parsed.folderPath
          : DEFAULT_AUTOBACKUP_PATH,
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
  customCategories: CustomCategoryDef[],
  extras?: {
    categoryPrefs?: CategoryCustomizationState;
    utilities?: UtilityRecord[];
  }
): NeuroMintBackupPayload {
  return {
    version: 3,
    app: 'NeuroMint',
    exportedAt: new Date().toISOString(),
    transactions,
    limits,
    goals,
    customCategories,
    categoryPrefs: extras?.categoryPrefs,
    utilities: extras?.utilities,
  };
}

function invokeNativeAutoBackup(
  action: 'save' | 'read' | 'openFolder',
  content?: string,
  requestPermission: boolean = false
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
    }, 4500);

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
          requestPermission,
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
 * - Always writes a local snapshot (`neuromint_auto_backup_v1`).
 * - Inside the Android APK, writes directly to internal storage root `Neuromint/neuromint-auto-backup.json`
 *   (falling back safely to public Downloads/Documents only if root storage permission isn't granted yet).
 */
export async function writeAutoBackupSnapshot(
  transactions: Transaction[],
  limits: CategoryLimit[],
  goals: SavingsGoal[],
  customCategories: CustomCategoryDef[],
  extras?: {
    categoryPrefs?: CategoryCustomizationState;
    utilities?: UtilityRecord[];
    requestPermission?: boolean;
  }
): Promise<AutoBackupMeta> {
  const payload = buildStandardBackupPayload(transactions, limits, goals, customCategories, extras);
  const json = JSON.stringify(payload, null, 2);

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_AUTOBACKUP_SNAPSHOT, json);
    }
  } catch {
    // Storage quota exceeded — native file save below still runs
  }

  let target: 'android' | 'web' = 'web';
  let folderPath = DEFAULT_AUTOBACKUP_PATH;

  if (isNativeAutoBackupAvailable()) {
    const nativeRes = await invokeNativeAutoBackup('save', json, Boolean(extras?.requestPermission));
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

/**
 * Opens the `Neuromint` folder in internal storage on Android via native Files intent.
 * On desktop/mobile browsers (non-APK), triggers a direct download of `neuromint-auto-backup.json`.
 */
export async function openAutoBackupFolder(
  fallbackJson?: string
): Promise<{ opened: 'android_folder' | 'web_download' | 'failed'; path: string }> {
  if (isNativeAutoBackupAvailable()) {
    // Ensure the folder & backup file exist right now before opening the file manager
    if (fallbackJson && fallbackJson.trim().startsWith('{')) {
      await invokeNativeAutoBackup('save', fallbackJson, true);
    }
    const res = await invokeNativeAutoBackup('openFolder', undefined, true);
    if (res.ok) {
      return { opened: 'android_folder', path: res.path || DEFAULT_AUTOBACKUP_PATH };
    }
  }

  const content =
    fallbackJson ||
    (typeof localStorage !== 'undefined'
      ? localStorage.getItem(STORAGE_KEY_AUTOBACKUP_SNAPSHOT)
      : null);

  if (content && typeof document !== 'undefined') {
    try {
      const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'neuromint-auto-backup.json';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 1000);
      return { opened: 'web_download', path: DEFAULT_AUTOBACKUP_PATH };
    } catch {
      return { opened: 'failed', path: DEFAULT_AUTOBACKUP_PATH };
    }
  }

  return { opened: 'failed', path: DEFAULT_AUTOBACKUP_PATH };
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

const pendingMonoResolvers = new Map<string, (res: NativeMonobankDrainResponse) => void>();

function ensureNativeMonoResolver(): void {
  if (typeof window === 'undefined') return;
  if (!window.__nmMonoPendingResolve) {
    window.__nmMonoPendingResolve = (reqId: string, rawRes: NativeMonobankDrainResponse | string) => {
      const fn = pendingMonoResolvers.get(reqId);
      if (!fn) return;
      pendingMonoResolvers.delete(reqId);
      try {
        const parsed =
          typeof rawRes === 'string'
            ? (JSON.parse(rawRes) as Partial<NativeMonobankDrainResponse>)
            : rawRes;
        const items = Array.isArray(parsed?.items) ? parsed.items : [];
        const lastApiCallAt =
          typeof parsed?.lastApiCallAt === 'number' && Number.isFinite(parsed.lastApiCallAt)
            ? parsed.lastApiCallAt
            : undefined;
        fn({ items, lastApiCallAt });
      } catch {
        fn({ items: [] });
      }
    };
  }
}

/**
 * Synchronizes Monobank live auto-sync configuration to Android's native background poller
 * (`MonobankBgPoller` + `MonobankAlarmReceiver` + `MonobankBgJobService`) so the device
 * pulls new card operations, queues them for instant app ingestion, and posts NeuroMint-branded
 * notifications even while the app is closed.
 */
export function syncNativeMonobankBackground(
  config: MonobankSavedConfig | null,
  lang: LangCode,
  knownTransactionIds?: string[]
): void {
  if (!isNativeMonobankBgAvailable()) return;
  try {
    const notificationsEnabled = loadMonobankNotificationsEnabled();
    const enabled = Boolean(
      config &&
        config.connected &&
        (config.autoSync || notificationsEnabled) &&
        config.token &&
        config.selectedAccountIds.length > 0
    );
    // Preserve the true original liveSinceSec floor — NEVER overwrite it with max(cardLastSynced),
    // otherwise delayed holds or operations on other cards would be permanently skipped!
    const liveSinceSec =
      typeof config?.liveSinceSec === 'number' && config.liveSinceSec > 0
        ? Math.floor(config.liveSinceSec)
        : Math.floor(Date.now() / 1000) - 3600;

    const accountCurrencies: Record<string, number> = {};
    const accountLabels: Record<string, string> = {};
    if (enabled && config) {
      for (const acc of config.accounts) {
        if (config.selectedAccountIds.includes(acc.id)) {
          accountCurrencies[acc.id] = acc.currencyCode || 980;
          accountLabels[acc.id] = formatMonobankAccountLabel(acc, lang);
        }
      }
    }

    // Pass recent known raw Monobank statement IDs (without `mono_` prefix) so native poller
    // never double-notifies operations already pulled in the foreground.
    const knownIds = Array.isArray(knownTransactionIds)
      ? knownTransactionIds
          .filter((id) => typeof id === 'string' && id.startsWith('mono_'))
          .slice(0, 200)
          .map((id) => id.slice('mono_'.length))
      : [];

    window.NeuroMintMonobankBg?.postMessage?.(
      JSON.stringify({
        action: 'configure',
        enabled,
        notificationsEnabled,
        token: enabled ? config?.token || '' : '',
        accountIds: enabled ? config?.selectedAccountIds || [] : [],
        accountCurrencies,
        accountLabels,
        knownIds,
        liveSinceSec,
        sinceSec: liveSinceSec,
        lastApiCallAt: Number(config?.lastApiCallAt) || 0,
        lang,
      })
    );
  } catch {
    // non-fatal
  }
}

/**
 * Drains any Monobank operations captured by the native Android background poller while the app was closed.
 * Resolves immediately to `{ items: [] }` on web browsers where the native bridge is not present.
 */
export function drainNativeMonobankPending(): Promise<NativeMonobankDrainResponse> {
  if (!isNativeMonobankBgAvailable()) {
    return Promise.resolve({ items: [] });
  }
  ensureNativeMonoResolver();
  const reqId = `mp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      if (pendingMonoResolvers.has(reqId)) {
        pendingMonoResolvers.delete(reqId);
        resolve({ items: [] });
      }
    }, 2500);

    pendingMonoResolvers.set(reqId, (res) => {
      window.clearTimeout(timer);
      resolve(res);
    });

    try {
      window.NeuroMintMonobankBg?.postMessage?.(
        JSON.stringify({
          action: 'drainPending',
          reqId,
        })
      );
    } catch {
      window.clearTimeout(timer);
      pendingMonoResolvers.delete(reqId);
      resolve({ items: [] });
    }
  });
}

/**
 * Acknowledges raw Monobank item IDs that JS has successfully merged & persisted,
 * allowing Android native SharedPreferences to safely remove only those confirmed items.
 */
export function ackNativeMonobankPending(rawIds: string[]): void {
  if (!isNativeMonobankBgAvailable() || !Array.isArray(rawIds) || rawIds.length === 0) {
    return;
  }
  const cleanIds = rawIds
    .map((id) => (typeof id === 'string' ? id.trim() : ''))
    .filter((id) => id.length > 0);
  if (cleanIds.length === 0) return;
  try {
    window.NeuroMintMonobankBg?.postMessage?.(
      JSON.stringify({
        action: 'ackPending',
        ids: cleanIds,
      })
    );
  } catch {
    // non-fatal; duplicate drain is idempotent via mono_<id> dedupe
  }
}

const pendingBgStatusResolvers = new Map<string, (res: NativeMonobankBgStatus | null) => void>();

function ensureNativeBgStatusResolver(): void {
  if (typeof window === 'undefined') return;
  if (!window.__nmMonoBgStatusResolve) {
    window.__nmMonoBgStatusResolve = (
      reqId: string,
      rawRes: NativeMonobankBgStatus | string | null
    ) => {
      const fn = pendingBgStatusResolvers.get(reqId);
      if (!fn) return;
      pendingBgStatusResolvers.delete(reqId);
      if (!rawRes) {
        fn(null);
        return;
      }
      try {
        const parsed =
          typeof rawRes === 'string'
            ? (JSON.parse(rawRes) as Partial<NativeMonobankBgStatus>)
            : rawRes;
        if (!parsed || typeof parsed !== 'object') {
          fn(null);
          return;
        }
        fn({
          notificationsGranted: parsed.notificationsGranted !== false,
          batteryOptIgnored: parsed.batteryOptIgnored !== false,
          exactAlarmsAllowed: parsed.exactAlarmsAllowed !== false,
          enabled: parsed.enabled === true,
        });
      } catch {
        fn(null);
      }
    };
  }
}

/**
 * Queries Android native background permission health (OS notifications, battery optimization
 * exemption, exact alarms). Returns `null` on web browsers where the Android bridge is absent.
 */
export function getNativeMonobankBgStatus(): Promise<NativeMonobankBgStatus | null> {
  if (!isNativeMonobankBgAvailable()) {
    return Promise.resolve(null);
  }
  ensureNativeBgStatusResolver();
  const reqId = `bs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      if (pendingBgStatusResolvers.has(reqId)) {
        pendingBgStatusResolvers.delete(reqId);
        resolve(null);
      }
    }, 2000);

    pendingBgStatusResolvers.set(reqId, (res) => {
      window.clearTimeout(timer);
      resolve(res);
    });

    try {
      window.NeuroMintMonobankBg?.postMessage?.(
        JSON.stringify({
          action: 'getBgStatus',
          reqId,
        })
      );
    } catch {
      window.clearTimeout(timer);
      pendingBgStatusResolvers.delete(reqId);
      resolve(null);
    }
  });
}

/**
 * Opens Android's appropriate permission dialog (Notifications / Unrestricted Battery / Exact Alarms)
 * so closed-app Monobank notifications are never blocked by OEM power saving.
 */
export function openNativeMonobankBgSettings(): boolean {
  if (!isNativeMonobankBgAvailable()) return false;
  try {
    window.NeuroMintMonobankBg?.postMessage?.(
      JSON.stringify({
        action: 'openBgSettings',
      })
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Fires a system / browser notification when new Monobank operations arrive while backgrounded.
 */
export function notifyNewMonobankTransactions(
  addedTxs: Transaction[],
  lang: LangCode
): void {
  if (!addedTxs.length) return;
  if (!loadMonobankNotificationsEnabled()) return;
  const payload = buildMonobankNotificationPayload(addedTxs, lang);
  if (!payload) return;
  const dedupeKey = addedTxs.map((t) => t.id).sort().slice(0, 3).join('|');

  if (isNativeMonobankBgAvailable()) {
    try {
      window.NeuroMintMonobankBg?.postMessage?.(
        JSON.stringify({
          action: 'notify',
          title: payload.title,
          body: payload.body,
          subText: payload.subText,
          amountText: payload.amountText,
          merchant: payload.merchant,
          category: payload.category,
          isIncome: payload.isIncome,
          count: payload.count,
          dedupeKey,
        })
      );
      return;
    } catch {
      // fallback to Web Notification
    }
  }

  if (typeof window !== 'undefined' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(payload.title, {
        body: payload.body,
        icon: '/app-icon.png',
        badge: '/app-icon.png',
        tag: `neuromint-mono-${addedTxs[0].id}`,
      });
    } catch {
      // ignore notification errors in restricted iframes
    }
  }
}

/**
 * Sends a single preview notification so the user can verify phone alerts work.
 */
export function sendTestMonobankNotification(lang: LangCode): boolean {
  const sampleTx: Transaction = {
    id: `mono_preview_${Date.now()}`,
    title: lang === 'en' ? 'Aroma Kava' : lang === 'uk' ? 'Aroma Kava · Тест' : 'Aroma Kava · Тест',
    amount: 145,
    currency: 'UAH',
    amountUAH: 145,
    type: 'expense',
    category: '☕ Кафе',
    date: new Date().toISOString().slice(0, 10),
  };
  const payload = buildMonobankNotificationPayload([sampleTx], lang);
  if (!payload) return false;

  if (isNativeMonobankBgAvailable()) {
    try {
      window.NeuroMintMonobankBg?.postMessage?.(
        JSON.stringify({
          action: 'requestPermission',
        })
      );
      window.NeuroMintMonobankBg?.postMessage?.(
        JSON.stringify({
          action: 'notify',
          title: payload.title,
          body: payload.body,
          subText: payload.subText,
          amountText: payload.amountText,
          merchant: payload.merchant,
          category: payload.category,
          isIncome: payload.isIncome,
          count: 1,
          dedupeKey: 'mono_preview_test',
        })
      );
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window !== 'undefined' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(payload.title, {
        body: payload.body,
        icon: '/app-icon.png',
        badge: '/app-icon.png',
        tag: 'neuromint-mono-test',
      });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Fires a single authentic confirmation notification once when the user enables Monobank
 * new-operation alerts so they immediately see how real notifications look (without "test" wording).
 */
export function sendMonobankAlertsEnabledNotification(lang: LangCode): {
  payload: MonobankNotificationPayload;
  deliveredNatively: boolean;
} {
  const payload = buildMonobankAlertsEnabledNotificationPayload(lang);
  const dedupeKey = `mono_alerts_enabled_${Date.now()}`;

  if (isNativeMonobankBgAvailable()) {
    try {
      const sendNative = () => {
        try {
          window.NeuroMintMonobankBg?.postMessage?.(
            JSON.stringify({
              action: 'notify',
              title: payload.title,
              body: payload.body,
              subText: payload.subText,
              amountText: payload.amountText,
              merchant: payload.merchant,
              category: payload.category,
              isIncome: payload.isIncome,
              count: 1,
              dedupeKey,
            })
          );
        } catch {
          // ignore
        }
      };
      // Brief tick so Android ensureNotificationChannel() from requestPermission finishes first
      window.setTimeout(sendNative, 160);
      return { payload, deliveredNatively: true };
    } catch {
      return { payload, deliveredNatively: false };
    }
  }

  if (typeof window !== 'undefined' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(payload.title, {
        body: payload.body,
        icon: '/app-icon.png',
        badge: '/app-icon.png',
        tag: 'neuromint-mono-enabled',
      });
    } catch {
      // ignore notification errors in restricted iframes
    }
  }

  return { payload, deliveredNatively: false };
}
