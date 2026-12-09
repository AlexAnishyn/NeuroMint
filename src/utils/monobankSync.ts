import { pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, TxType } from '../types';
import { pad2 } from './analyticsMath';
import { toUAH } from './currency';
import { analyzeCommentForTransaction } from './voiceParser';

export const MONOBANK_API_BASE = 'https://api.monobank.ua';
export const MONOBANK_PORTAL_URL = 'https://api.monobank.ua/';
export const MONOBANK_RATE_LIMIT_MS = 60_000;
export const STORAGE_KEY_MONOBANK = 'my_budget_monobank_v1';

export interface MonobankAccount {
  id: string;
  currencyCode: number;
  cashbackType?: string;
  balance: number; // minor units (kopiyky / cents)
  creditLimit: number;
  maskedPan: string[];
  type: string; // 'black' | 'white' | 'platinum' | 'iron' | 'fop' | 'yellow' | 'eAid'
  iban?: string;
}

export interface MonobankClientInfo {
  clientId?: string;
  name: string;
  accounts: MonobankAccount[];
}

export interface MonobankStatementItem {
  id: string;
  time: number; // unix seconds
  description: string;
  mcc: number;
  originalMcc?: number;
  hold?: boolean;
  amount: number; // minor units in account currency; negative = expense, positive = income
  operationAmount?: number;
  currencyCode: number;
  commissionRate?: number;
  cashbackAmount?: number;
  balance?: number;
  comment?: string;
}

export interface MonobankSavedConfig {
  connected: boolean;
  isDemo: boolean;
  clientName: string;
  accounts: MonobankAccount[];
  selectedAccountId: string;
  rememberToken: boolean;
  token?: string;
  lastSyncedAt?: string;
  lastSyncedAdded?: number;
}

export type MonobankErrorCode =
  | 'INVALID_TOKEN_FORMAT'
  | 'UNAUTHORIZED'
  | 'RATE_LIMITED'
  | 'NETWORK_ERROR'
  | 'API_ERROR';

export class MonobankApiError extends Error {
  code: MonobankErrorCode;
  status?: number;
  constructor(code: MonobankErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'MonobankApiError';
    this.code = code;
    this.status = status;
  }
}

export function sanitizeMonobankToken(raw: string): string {
  return String(raw || '').trim();
}

export function isValidMonobankTokenFormat(raw: string): boolean {
  const token = sanitizeMonobankToken(raw);
  return token.length >= 20 && token.length <= 160 && /^[\x21-\x7E]+$/.test(token);
}

export function maskMonobankToken(token: string): string {
  const clean = sanitizeMonobankToken(token);
  if (clean.length <= 10) return '••••••••';
  return `${clean.slice(0, 4)}••••••${clean.slice(-4)}`;
}

export function iso4217ToCurrency(code: number): CurrencyCode {
  switch (code) {
    case 840:
      return 'USD';
    case 978:
      return 'EUR';
    case 643:
      return 'RUB';
    case 980:
    default:
      return 'UAH';
  }
}

export function currencySymbolForCode(code: number): string {
  switch (code) {
    case 840:
      return '$';
    case 978:
      return '€';
    case 643:
      return '₽';
    case 980:
    default:
      return '₴';
  }
}

export function formatMonobankAccountLabel(acc: MonobankAccount, lang: LangCode): string {
  const typeMap: Record<string, { en: string; ru: string; uk: string }> = {
    black: { en: 'Black card', ru: 'Чёрная карта', uk: 'Чорна картка' },
    white: { en: 'White card', ru: 'Белая карта', uk: 'Біла картка' },
    platinum: { en: 'Platinum card', ru: 'Platinum карта', uk: 'Platinum картка' },
    iron: { en: 'Iron card', ru: 'Iron карта', uk: 'Iron картка' },
    fop: { en: 'FOP account', ru: 'Счёт ФОП', uk: 'Рахунок ФОП' },
    yellow: { en: 'Kids card', ru: 'Детская карта', uk: 'Дитяча картка' },
    eAid: { en: 'eSupport card', ru: 'Карта єПідтримка', uk: 'Картка єПідтримка' },
  };
  const meta = typeMap[acc.type] || {
    en: 'Monobank card',
    ru: 'Карта Monobank',
    uk: 'Картка Monobank',
  };
  const name = pickLang(lang, meta.en, meta.ru, meta.uk);
  const sym = currencySymbolForCode(acc.currencyCode);
  const last4 = acc.maskedPan?.[0] ? acc.maskedPan[0].slice(-4) : '';
  return last4 ? `${name} ${sym} •••• ${last4}` : `${name} ${sym}`;
}

export function pickDefaultMonobankAccountId(accounts: MonobankAccount[]): string {
  if (!accounts.length) return '0';
  const blackUah = accounts.find((a) => a.type === 'black' && a.currencyCode === 980);
  if (blackUah) return blackUah.id;
  const anyUah = accounts.find((a) => a.currencyCode === 980);
  if (anyUah) return anyUah.id;
  return accounts[0].id;
}

// ISO 18245 Merchant Category Codes (MCC) -> NeuroMint Expense Categories
const MCC_GROCERIES = new Set([5300, 5331, 5411, 5422, 5441, 5451, 5462, 5499, 5921]);
const MCC_CAFE = new Set([5811, 5812, 5813, 5814]);
const MCC_TRANSPORT = new Set([
  4111, 4112, 4121, 4131, 4511, 4784, 4789, 5511, 5521, 5531, 5532, 5533, 5541, 5542, 7512, 7523,
  7531, 7538, 7542,
]);
const MCC_HOUSING = new Set([4812, 4814, 4816, 4899, 4900, 5200, 5211, 5251, 5712, 5719, 6513]);
const MCC_HEALTH = new Set([
  5912, 5975, 5976, 8011, 8021, 8031, 8041, 8042, 8043, 8049, 8050, 8062, 8071, 8099,
]);
const MCC_FUN = new Set([
  5735, 5815, 5816, 5817, 5818, 5941, 5942, 5945, 7011, 7832, 7911, 7922, 7929, 7932, 7933, 7941,
  7991, 7992, 7993, 7994, 7996, 7997, 7998, 7999,
]);
const MCC_GIFTS = new Set([5944, 5947, 5992, 5995]);

export function mapMonobankItemToCategory(
  item: Pick<MonobankStatementItem, 'mcc' | 'description' | 'comment'>,
  txType: TxType
): string {
  const combinedText = `${item.description || ''} ${item.comment || ''}`.trim();
  const lower = combinedText.toLowerCase();

  if (txType === 'income') {
    if (/(кешбек|кэшбэк|cashback|відсотк|процент|депозит|дивіденд|дивиденд|облігац)/iu.test(lower)) {
      return '📈 Инвестиции';
    }
    if (/(подарунок|подарок|gift|день народж|день рожд)/iu.test(lower)) {
      return '🎁 Подарок';
    }
    if (/(фріланс|фриланс|freelance|upwork|fiverr|фоп|проект|проєкт)/iu.test(lower)) {
      return '💻 Фриланс';
    }
    if (/(зарплат|аванс|salary|payroll)/iu.test(lower)) {
      return '💰 Зарплата';
    }
    const smart = analyzeCommentForTransaction(combinedText, 'income');
    return smart.category || '💰 Зарплата';
  }

  const mcc = Number(item.mcc) || 0;
  if (MCC_GROCERIES.has(mcc)) return '🛒 Продукты';
  if (MCC_CAFE.has(mcc)) return '☕ Кафе';
  if (MCC_TRANSPORT.has(mcc)) return '🚗 Транспорт';
  if (MCC_HOUSING.has(mcc)) return '🏠 Жильё';
  if (MCC_HEALTH.has(mcc)) return '💊 Здоровье';
  if (MCC_FUN.has(mcc)) return '🎮 Развлечения';
  if (MCC_GIFTS.has(mcc)) return '🎁 Подарки';

  // Fallback to smart text recognition for generic MCCs (e.g. 4829 P2P transfers)
  const smart = analyzeCommentForTransaction(combinedText, 'expense');
  if (smart.category) return smart.category;
  return '📦 Прочие расходы';
}

export function convertMonobankStatementToTransactions(
  items: MonobankStatementItem[],
  accountCurrencyCode: number,
  rates: ExchangeRates
): Transaction[] {
  const accountCurr = iso4217ToCurrency(accountCurrencyCode);
  const results: Transaction[] = [];

  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !item.id.trim()) continue;
    const rawMinor = Number(item.amount);
    if (!Number.isFinite(rawMinor) || rawMinor === 0) continue;

    const txType: TxType = rawMinor > 0 ? 'income' : 'expense';
    const amount = Math.round(Math.abs(rawMinor)) / 100;
    if (amount <= 0) continue;

    const tsSec = Number(item.time);
    const dt = Number.isFinite(tsSec) && tsSec > 0 ? new Date(tsSec * 1000) : new Date();
    const dateIso = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;

    const desc = String(item.description || '').trim();
    const note = String(item.comment || '').trim();
    const titleBase = note && note.toLowerCase() !== desc.toLowerCase() ? `${desc} · ${note}` : desc;
    const safeTitle = (titleBase || 'Monobank').slice(0, 120);

    const category = mapMonobankItemToCategory(item, txType);
    const amountUAH = Math.round(toUAH(amount, accountCurr, rates) * 100) / 100;

    results.push({
      id: `mono_${item.id.trim()}`,
      title: safeTitle,
      amount,
      currency: accountCurr,
      amountUAH,
      type: txType,
      category,
      date: dateIso,
    });
  }

  return results;
}

/**
 * Deduplicates incoming Monobank transactions by deterministic `mono_<id>` key
 * so repeated syncs never create duplicates.
 */
export function mergeMonobankTransactions(
  existing: Transaction[],
  incoming: Transaction[]
): { merged: Transaction[]; addedCount: number; skippedCount: number } {
  const existingIds = new Set(existing.map((tx) => tx.id));
  const fresh: Transaction[] = [];
  let skippedCount = 0;

  for (const tx of incoming) {
    if (existingIds.has(tx.id)) {
      skippedCount += 1;
    } else {
      existingIds.add(tx.id);
      fresh.push(tx);
    }
  }

  const merged = [...fresh, ...existing].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return {
    merged,
    addedCount: fresh.length,
    skippedCount,
  };
}

export function loadMonobankConfig(): MonobankSavedConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MONOBANK);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MonobankSavedConfig>;
    if (!parsed || typeof parsed !== 'object' || !parsed.connected) return null;
    return {
      connected: true,
      isDemo: Boolean(parsed.isDemo),
      clientName: typeof parsed.clientName === 'string' ? parsed.clientName : 'Monobank',
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      selectedAccountId:
        typeof parsed.selectedAccountId === 'string' && parsed.selectedAccountId
          ? parsed.selectedAccountId
          : '0',
      rememberToken: Boolean(parsed.rememberToken),
      token: parsed.rememberToken && typeof parsed.token === 'string' ? parsed.token : undefined,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : undefined,
      lastSyncedAdded:
        typeof parsed.lastSyncedAdded === 'number' ? parsed.lastSyncedAdded : undefined,
    };
  } catch {
    return null;
  }
}

export function saveMonobankConfig(config: MonobankSavedConfig | null): void {
  try {
    if (!config) {
      localStorage.removeItem(STORAGE_KEY_MONOBANK);
      return;
    }
    const toStore: MonobankSavedConfig = {
      connected: config.connected,
      isDemo: config.isDemo,
      clientName: config.clientName,
      accounts: config.accounts,
      selectedAccountId: config.selectedAccountId,
      rememberToken: config.rememberToken,
      token: config.rememberToken ? config.token : undefined,
      lastSyncedAt: config.lastSyncedAt,
      lastSyncedAdded: config.lastSyncedAdded,
    };
    localStorage.setItem(STORAGE_KEY_MONOBANK, JSON.stringify(toStore));
  } catch {
    // ignore storage quota errors
  }
}

async function monobankFetchJson<T>(path: string, token: string): Promise<T> {
  const cleanToken = sanitizeMonobankToken(token);
  if (!isValidMonobankTokenFormat(cleanToken)) {
    throw new MonobankApiError('INVALID_TOKEN_FORMAT', 'Invalid Monobank token format');
  }
  if (!path.startsWith('/personal/')) {
    throw new MonobankApiError('API_ERROR', 'Unsupported Monobank endpoint');
  }

  let res: Response;
  try {
    res = await fetch(`${MONOBANK_API_BASE}${path}`, {
      method: 'GET',
      headers: {
        'X-Token': cleanToken,
      },
    });
  } catch {
    throw new MonobankApiError('NETWORK_ERROR', 'Network error reaching api.monobank.ua');
  }

  if (res.status === 401 || res.status === 403) {
    throw new MonobankApiError('UNAUTHORIZED', 'Monobank rejected API token', res.status);
  }
  if (res.status === 429) {
    throw new MonobankApiError('RATE_LIMITED', 'Monobank 60s rate limit exceeded', 429);
  }
  if (!res.ok) {
    throw new MonobankApiError('API_ERROR', `Monobank returned status ${res.status}`, res.status);
  }

  return (await res.json()) as T;
}

export async function fetchMonobankClientInfo(token: string): Promise<MonobankClientInfo> {
  const raw = await monobankFetchJson<{
    clientId?: string;
    name?: string;
    accounts?: Array<Partial<MonobankAccount>>;
  }>('/personal/client-info', token);

  const accounts: MonobankAccount[] = Array.isArray(raw.accounts)
    ? raw.accounts
        .filter((a): a is Partial<MonobankAccount> & { id: string } => typeof a?.id === 'string' && a.id.length > 0)
        .map((a) => ({
          id: a.id,
          currencyCode: Number(a.currencyCode) || 980,
          cashbackType: typeof a.cashbackType === 'string' ? a.cashbackType : undefined,
          balance: Number(a.balance) || 0,
          creditLimit: Number(a.creditLimit) || 0,
          maskedPan: Array.isArray(a.maskedPan)
            ? a.maskedPan.filter((p): p is string => typeof p === 'string')
            : [],
          type: typeof a.type === 'string' ? a.type : 'black',
          iban: typeof a.iban === 'string' ? a.iban : undefined,
        }))
    : [];

  return {
    clientId: typeof raw.clientId === 'string' ? raw.clientId : undefined,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Monobank',
    accounts,
  };
}

export async function fetchMonobankStatement(
  token: string,
  accountId: string,
  daysBack: number,
  nowMs = Date.now()
): Promise<MonobankStatementItem[]> {
  const safeDays = Math.max(1, Math.min(30, Math.round(daysBack)));
  const toSec = Math.floor(nowMs / 1000);
  const fromSec = toSec - safeDays * 86_400;
  const safeAccount = encodeURIComponent(accountId || '0');

  const raw = await monobankFetchJson<MonobankStatementItem[]>(
    `/personal/statement/${safeAccount}/${fromSec}/${toSec}`,
    token
  );
  return Array.isArray(raw) ? raw : [];
}

/**
 * Deterministic realistic Monobank test-mode sample (for trying the sync UI before entering a live token).
 */
export function buildDemoMonobankClientInfo(lang: LangCode): MonobankClientInfo {
  return {
    clientId: 'demo-mono-client',
    name: pickLang(lang, 'Demo Monobank Account', 'Тестовый аккаунт Monobank', 'Тестовий акаунт Monobank'),
    accounts: [
      {
        id: 'demo_black_uah',
        currencyCode: 980,
        cashbackType: 'UAH',
        balance: 2485000,
        creditLimit: 0,
        maskedPan: ['537541******4821'],
        type: 'black',
      },
      {
        id: 'demo_white_uah',
        currencyCode: 980,
        cashbackType: 'UAH',
        balance: 640000,
        creditLimit: 0,
        maskedPan: ['444111******9034'],
        type: 'white',
      },
    ],
  };
}

export function buildDemoMonobankStatement(nowMs = Date.now()): MonobankStatementItem[] {
  const day = 86_400;
  const nowSec = Math.floor(nowMs / 1000);
  return [
    {
      id: 'demo_tx_silpo_1',
      time: nowSec - day * 1,
      description: 'Сільпо',
      mcc: 5411,
      amount: -84500,
      currencyCode: 980,
      cashbackAmount: 1690,
    },
    {
      id: 'demo_tx_aroma_2',
      time: nowSec - day * 2,
      description: 'Aroma Kava',
      mcc: 5814,
      amount: -18500,
      currencyCode: 980,
      cashbackAmount: 370,
    },
    {
      id: 'demo_tx_wog_3',
      time: nowSec - day * 3,
      description: 'АЗК WOG',
      mcc: 5541,
      amount: -165000,
      currencyCode: 980,
      cashbackAmount: 4950,
    },
    {
      id: 'demo_tx_pharmacy_4',
      time: nowSec - day * 4,
      description: 'Аптека Доброго Дня',
      mcc: 5912,
      amount: -42000,
      currencyCode: 980,
    },
    {
      id: 'demo_tx_cashback_5',
      time: nowSec - day * 5,
      description: 'Виведення кешбеку Monobank',
      mcc: 4829,
      amount: 31200,
      currencyCode: 980,
    },
  ];
}

export function formatMonobankError(err: unknown, lang: LangCode): string {
  if (err instanceof MonobankApiError) {
    switch (err.code) {
      case 'INVALID_TOKEN_FORMAT':
        return pickLang(
          lang,
          'Check the API token format (copy the full key from api.monobank.ua)',
          'Проверьте формат ключа — скопируйте токен полностью с api.monobank.ua',
          'Перевірте формат ключа — скопіюйте токен повністю з api.monobank.ua'
        );
      case 'UNAUTHORIZED':
        return pickLang(
          lang,
          'Monobank rejected this token. Generate a fresh key on api.monobank.ua',
          'Monobank отклонил ключ. Создайте новый токен на api.monobank.ua',
          'Monobank відхилив ключ. Створіть новий токен на api.monobank.ua'
        );
      case 'RATE_LIMITED':
        return pickLang(
          lang,
          'Monobank allows 1 refresh every 60 seconds. Please wait a moment',
          'Monobank разрешает обновлять данные раз в 60 секунд. Подождите немного',
          'Monobank дозволяє оновлювати дані раз на 60 секунд. Зачекайте трохи'
        );
      case 'NETWORK_ERROR':
        return pickLang(
          lang,
          'Could not connect to api.monobank.ua — check your internet connection',
          'Не удалось связаться с api.monobank.ua — проверьте интернет',
          'Не вдалося зʼєднатися з api.monobank.ua — перевірте інтернет'
        );
      default:
        break;
    }
  }
  return pickLang(
    lang,
    'Monobank sync failed — please try again in a minute',
    'Ошибка синхронизации Monobank — попробуйте через минуту',
    'Помилка синхронізації Monobank — спробуйте за хвилину'
  );
}
