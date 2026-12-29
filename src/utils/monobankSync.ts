import { pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, TxType } from '../types';
import { pad2 } from './analyticsMath';
import { toUAH } from './currency';
import {
  translateUkrainianBatchToRussian,
  translateUkrainianToRussianLocal,
} from './ukToRuTranslator';
import { analyzeCommentForTransaction } from './voiceParser';

export const MONOBANK_API_BASE = 'https://api.monobank.ua';
export const MONOBANK_PORTAL_URL = 'https://api.monobank.ua/';
/** Monobank Personal API allows 1 statement request per 60s; use 62s buffer to avoid 429 */
export const MONOBANK_RATE_LIMIT_MS = 62_000;
/** Minimum interval before auto-sync re-polls the exact same card */
export const MONOBANK_AUTOSYNC_CARD_INTERVAL_MS = 65_000;
/** Safe lookback overlap (6h) so delayed Monobank authorizations/holds are never skipped; deduped by mono_<id> */
export const MONOBANK_AUTOSYNC_OVERLAP_SEC = 6 * 3600;
export const STORAGE_KEY_MONOBANK = 'my_budget_monobank_v1';
export const MONOBANK_CONFIG_EVENT = 'neuromint:monobank-config-changed';
export const MONOBANK_SYNCING_EVENT = 'neuromint:monobank-syncing-changed';

export interface MonobankAccount {
  id: string;
  currencyCode: number;
  cashbackType?: string;
  balance: number; // minor units (includes creditLimit in Monobank API)
  creditLimit: number; // minor units
  maskedPan: string[];
  type: string; // 'black' | 'white' | 'platinum' | 'iron' | 'fop' | 'yellow' | 'eAid'
  iban?: string;
}

export interface MonobankClientInfo {
  clientId?: string;
  name: string;
  webHookUrl?: string;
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

export type MonobankSyncStatus = 'loaded' | 'up_to_date' | 'empty' | 'error';

export interface MonobankSavedConfig {
  connected: boolean;
  clientName: string;
  accounts: MonobankAccount[];
  selectedAccountIds: string[];
  autoSync: boolean;
  syncDays: number;
  /** Unix timestamp (seconds) from which live auto-sync watches for new operations without pulling old history */
  liveSinceSec?: number;
  rememberToken: boolean;
  token?: string;
  lastSyncedAt?: string;
  lastSyncedAdded?: number;
  lastSyncedTotal?: number;
  lastSyncStatus?: MonobankSyncStatus;
  lastSyncedCardLabel?: string;
  lastSyncedPeriodDays?: number;
  lastSyncError?: string;
  lastApiCallAt?: number;
  cardLastSynced?: Record<string, number>;
  /** Optional HTTPS webhook URL registered via POST /personal/webhook for instant push relay */
  webHookUrl?: string;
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

/**
 * ISO 4217 numeric currency metadata for Monobank accounts.
 * Native NeuroMint currencies map directly; other European/world cards (PLN, GBP, CHF, CZK)
 * convert cleanly to EUR/USD/UAH so foreign card balances & spends are never misread as UAH.
 */
interface IsoCurrencyMeta {
  code: string;
  symbol: string;
  appCurrency: CurrencyCode | null;
  /** Approximate multiplier to EUR when account currency isn't one of UAH/USD/EUR/RUB */
  approxToEur?: number;
}

const ISO_CURRENCY_MAP: Record<number, IsoCurrencyMeta> = {
  980: { code: 'UAH', symbol: '₴', appCurrency: 'UAH' },
  840: { code: 'USD', symbol: '$', appCurrency: 'USD' },
  978: { code: 'EUR', symbol: '€', appCurrency: 'EUR' },
  643: { code: 'RUB', symbol: '₽', appCurrency: 'RUB' },
  985: { code: 'PLN', symbol: 'zł', appCurrency: null, approxToEur: 0.233 },
  826: { code: 'GBP', symbol: '£', appCurrency: null, approxToEur: 1.18 },
  756: { code: 'CHF', symbol: 'CHF', appCurrency: null, approxToEur: 1.06 },
  203: { code: 'CZK', symbol: 'Kč', appCurrency: null, approxToEur: 0.04 },
};

export function iso4217ToCurrency(code: number): CurrencyCode {
  return ISO_CURRENCY_MAP[code]?.appCurrency ?? 'UAH';
}

export function currencySymbolForCode(code: number): string {
  return ISO_CURRENCY_MAP[code]?.symbol ?? `ISO ${code}`;
}

export function currencyCodeLabelForIso(code: number): string {
  return ISO_CURRENCY_MAP[code]?.code ?? String(code);
}

/**
 * Monobank `balance` includes `creditLimit`. Own personal balance is `(balance - creditLimit) / 100`.
 */
export function computeMonobankOwnBalance(acc: Pick<MonobankAccount, 'balance' | 'creditLimit'>): number {
  const bal = Number(acc.balance) || 0;
  const limit = Number(acc.creditLimit) || 0;
  return Math.round(bal - limit) / 100;
}

export function formatMonobankOwnBalance(acc: Pick<MonobankAccount, 'balance' | 'creditLimit' | 'currencyCode'>): string {
  const own = computeMonobankOwnBalance(acc);
  const sym = currencySymbolForCode(acc.currencyCode);
  const formatted = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(own);
  return `${formatted} ${sym}`;
}

const ACCOUNT_TYPE_PRIORITY: Record<string, number> = {
  black: 1,
  white: 2,
  platinum: 3,
  iron: 4,
  fop: 5,
  yellow: 6,
  eAid: 7,
};

/**
 * Cleans and sorts real accounts returned by Monobank `/personal/client-info`:
 * drops empty technical accounts without maskedPan/IBAN/activity and puts main cards first.
 */
export function filterAndSortMonobankAccounts(rawAccounts: MonobankAccount[]): MonobankAccount[] {
  const real = rawAccounts.filter((acc) => {
    const hasPan = Array.isArray(acc.maskedPan) && acc.maskedPan.length > 0;
    const isFop = acc.type === 'fop' && Boolean(acc.iban);
    const hasMoney = Math.abs(Number(acc.balance) || 0) > 0 || (Number(acc.creditLimit) || 0) > 0;
    return hasPan || isFop || hasMoney;
  });

  const list = real.length > 0 ? real : rawAccounts;
  return [...list].sort((a, b) => {
    const pA = ACCOUNT_TYPE_PRIORITY[a.type] ?? 50;
    const pB = ACCOUNT_TYPE_PRIORITY[b.type] ?? 50;
    if (pA !== pB) return pA - pB;
    // Prefer UAH cards before foreign-currency cards within the same card tier
    const uahA = a.currencyCode === 980 ? 0 : 1;
    const uahB = b.currencyCode === 980 ? 0 : 1;
    if (uahA !== uahB) return uahA - uahB;
    return (b.balance || 0) - (a.balance || 0);
  });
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

export function pickDefaultSelectedAccountIds(accounts: MonobankAccount[]): string[] {
  if (!accounts.length) return [];
  const cardsWithPan = accounts.filter((a) => a.maskedPan && a.maskedPan.length > 0 && a.type !== 'eAid');
  if (cardsWithPan.length > 0) {
    // Select main cards (up to 3 by default; user can toggle any cards on/off)
    return cardsWithPan.slice(0, 3).map((a) => a.id);
  }
  return [pickDefaultMonobankAccountId(accounts)];
}

/**
 * Strips any legacy demo transactions (`mono_demo_*`) that may have been persisted by older versions.
 */
export function stripLegacyDemoMonobankTransactions(txs: Transaction[]): Transaction[] {
  return txs.filter((tx) => !(typeof tx.id === 'string' && tx.id.startsWith('mono_demo_')));
}

// ISO 18245 Merchant Category Codes (MCC) -> NeuroMint Expense Categories
const MCC_GROCERIES = new Set([5300, 5331, 5411, 5422, 5441, 5451, 5462, 5499, 5921]);
const MCC_CAFE = new Set([5811, 5812, 5813, 5814]);
const MCC_TRANSPORT = new Set([
  4111, 4112, 4121, 4131, 4511, 4784, 4789, 5511, 5521, 5531, 5532, 5533, 5541, 5542, 7512, 7523,
  7531, 7538, 7542, 7549,
]);
const MCC_HOUSING = new Set([4812, 4814, 4816, 4899, 4900, 5200, 5211, 5231, 5251, 5712, 5719, 5722, 6513]);
const MCC_HEALTH = new Set([
  5912, 5975, 5976, 8011, 8021, 8031, 8041, 8042, 8043, 8049, 8050, 8062, 8071, 8099,
]);
const MCC_FUN = new Set([
  5735, 5815, 5816, 5817, 5818, 5941, 5942, 5945, 7011, 7832, 7911, 7922, 7929, 7932, 7933, 7941,
  7991, 7992, 7993, 7994, 7996, 7997, 7998, 7999,
]);
const MCC_GIFTS = new Set([5944, 5947, 5992, 5995]);
const MCC_DONATION = new Set([8398, 8661]);

export function mapMonobankItemToCategory(
  item: Pick<MonobankStatementItem, 'mcc' | 'description' | 'comment'>,
  txType: TxType
): string {
  const combinedText = `${item.description || ''} ${item.comment || ''}`.trim();
  const lower = combinedText.toLowerCase();
  const mcc = Number(item.mcc) || 0;

  if (txType === 'income') {
    if (/(взяв\w*\s+у?\s*борг|взял\w*\s+в\s+долг|у\s*борг|в\s*долг|борг|долг|позик|позичив|взаймы|borrowed|loan)/iu.test(lower)) {
      return '💳 Взял в долг';
    }
    if (/(кешбек|кэшбэк|cashback|відсотк|процент|депозит|дивіденд|дивиденд|облігац|овдп|купон|брокер)/iu.test(lower)) {
      return '📈 Инвестиции';
    }
    if (/(подарунок|подарок|gift|день народж|день рожд|з днем народж)/iu.test(lower)) {
      return '🎁 Подарок';
    }
    if (/(фріланс|фриланс|freelance|upwork|fiverr|фоп|проект|проєкт|гонорар|замовлен|заказ|payoneer|wise)/iu.test(lower)) {
      return '💻 Фриланс';
    }
    if (/(зарплат|аванс|salary|payroll|виплата\s+зп|оклад|премія|премия)/iu.test(lower)) {
      return '💰 Зарплата';
    }
    const smart = analyzeCommentForTransaction(combinedText, 'income');
    return smart.category || '💰 Зарплата';
  }

  // 1. High-priority intent rules that override generic P2P/transfer MCCs (4829 / 6012 / 6536)
  if (
    MCC_DONATION.has(mcc) ||
    /(донат|благодій|благотвор|пожертв|на\s+банку|банка\s+збір|збір\s+на|сбор\s+на|зсу|всу|повернись\s+живим|притул|united24|волонт[её]р|фонд\s|donate|donation|charity|patreon)/iu.test(
      lower
    )
  ) {
    return '💛 Донат';
  }
  if (/(одолжил|позичив|в\s+долг|у\s+борг|взаймы|борг|долг|позик|lent\s+out)/iu.test(lower)) {
    return '🤝 Одолжил';
  }
  if (/(на\s+ціль|на\s+цель|скарбничк|копилк|накопич)/iu.test(lower)) {
    return '🎯 Цели';
  }

  // 2. High-precision Ukrainian / Russian / International brand recognition (catches mis-coded MCC terminals)
  if (
    /(сільпо|сильпо|silpo|атб|atb|фора|fora|novus|новус|varus|варус|ашан|auchan|metro\s*cash|рост|таврія|таврия|еко.?маркет|екомаркет|велмарт|велика\s+кишеня|рукавичка|близенько|thrash|траш|галя\s+балувана|рошен|roshen|молоко\s+від\s+фермера|м'ясторія|мястория|wine\s*time|goodwine|гудвайн|okwine|аврора\s+маркет)/iu.test(
      lower
    )
  ) {
    return '🛒 Продукты';
  }
  if (
    /(аптека|apteka|анц|anc|подорожник|доброго\s+дня|бажаємо\s+здоров|911|копійка\s+аптека|сінево|синево|synevo|діла|дила|dila|добробут|dobrobut|інвітро|инвитро|оксфорд\s+медікал|медиком|стоматолог|клініка|клиника|лікарня|больница|лабораторія|спортлайф|sport\s*life|apollo\s*next|фітнес|фитнес)/iu.test(
      lower
    )
  ) {
    return '💊 Здоровье';
  }
  if (
    /(окко|okko|wog|вог|upg|socar|сокар|брсм|brsm|укрнафта|ukrnafta|кlo|кло|amic|shell|шелл|uklon|уклон|bolt(?!\s*food)|uber(?!\s*eats)|укрзалізниц|укрзализниц|uz\.gov|київ\s+цифровий|kyiv\s+digital|метрополітен|метрополитен|автовокзал|автолюкс|flixbus|blablacar|ryanair|wizz\s*air|шиномонтаж|автомийка|автомойка|парковка|паркінг|azs|азс)/iu.test(
      lower
    )
  ) {
    return '🚗 Транспорт';
  }
  if (
    /(mcdonald|макдональд|kfc|кфс|пузата\s+хата|aroma\s*kava|арома\s*кава|lviv\s*croissant|львівські\s+круасани|glovo|глово|bolt\s*food|uber\s*eats|mafia|мафія|dominos|домінос|pizz|піц|пицц|sushi|суші|суши|starbucks|старбакс|кав'ярня|кавярня|кофейня|ресторан|бістро|бистро|пекарня|bakery|coffee|espresso|latte|шаурм|бургер|burger)/iu.test(
      lower
    )
  ) {
    return '☕ Кафе';
  }
  if (
    /(київстар|киевстар|kyivstar|vodafone|водафон|lifecell|лайфсел|дтек|dtek|yasno|ясно|нафтогаз|naftogaz|водоканал|теплоенерго|теплоэнерго|обленерго|облэнерго|укртелеком|тріолан|триолан|ланет|lanet|воля|volia|осмд|осбб|комунал|коммунал|жкх|епіцентр|эпицентр|epicentr|леруа|leroy|jysk|юск|ikea|ікеа|оренда|аренда|комунальн)/iu.test(
      lower
    )
  ) {
    return '🏠 Жильё';
  }
  if (
    /(netflix|нетфликс|spotify|спотифай|youtube|apple\.com\/bill|google\s*play|steam|steampowered|playstation|xbox|epic\s*games|multiplex|мультиплекс|планета\s+кіно|планета\s+кино|megogo|мегого|sweet\.tv|concert\.ua|kontramarka|боулінг|боулинг|більярд|бильярд|квест|кінотеатр|кинотеатр|театр|аквапарк|chatgpt|openai)/iu.test(
      lower
    )
  ) {
    return '🎮 Развлечения';
  }
  if (/(квіти|цветы|букет|flowers|flori|подарунок|подарок|ювелір|ювелир|золот|pandora|пандора|сюрприз)/iu.test(lower)) {
    return '🎁 Подарки';
  }

  // 3. Authoritative ISO 18245 MCC table
  if (MCC_GROCERIES.has(mcc)) return '🛒 Продукты';
  if (MCC_CAFE.has(mcc)) return '☕ Кафе';
  if (MCC_TRANSPORT.has(mcc)) return '🚗 Транспорт';
  if (MCC_HOUSING.has(mcc)) return '🏠 Жильё';
  if (MCC_HEALTH.has(mcc)) return '💊 Здоровье';
  if (MCC_FUN.has(mcc)) return '🎮 Развлечения';
  if (MCC_GIFTS.has(mcc)) return '🎁 Подарки';

  // 4. Smart keyword analyzer fallback (handles P2P comments and arbitrary descriptions)
  const smart = analyzeCommentForTransaction(combinedText, 'expense');
  if (smart.matched && smart.category) return smart.category;
  return '📦 Прочие расходы';
}

export function localizeMonobankTextForLang(
  text: string,
  lang?: LangCode,
  translationMap?: Map<string, string>
): string {
  const clean = String(text || '').trim();
  if (!clean || lang !== 'ru') return clean;
  if (translationMap && translationMap.has(clean)) {
    return translationMap.get(clean) || clean;
  }
  return translateUkrainianToRussianLocal(clean);
}

export function convertMonobankStatementToTransactions(
  items: MonobankStatementItem[],
  accountCurrencyCode: number,
  rates: ExchangeRates,
  lang?: LangCode,
  translationMap?: Map<string, string>
): Transaction[] {
  const isoMeta = ISO_CURRENCY_MAP[accountCurrencyCode];
  const results: Transaction[] = [];

  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !item.id.trim()) continue;
    const rawMinor = Number(item.amount);
    if (!Number.isFinite(rawMinor) || rawMinor === 0) continue;

    const txType: TxType = rawMinor > 0 ? 'income' : 'expense';
    const nativeAmount = Math.round(Math.abs(rawMinor)) / 100;
    if (nativeAmount <= 0) continue;

    const tsSec = Number(item.time);
    const dt = Number.isFinite(tsSec) && tsSec > 0 ? new Date(tsSec * 1000) : new Date();
    const dateIso = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;

    const rawDesc = String(item.description || '').trim();
    const rawNote = String(item.comment || '').trim();
    const desc = localizeMonobankTextForLang(rawDesc, lang, translationMap);
    const note = localizeMonobankTextForLang(rawNote, lang, translationMap);
    const titleBase = note && note.toLowerCase() !== desc.toLowerCase() ? `${desc} · ${note}` : desc;

    let currency: CurrencyCode;
    let amount: number;
    let amountUAH: number;
    let currencySuffix = '';

    if (isoMeta?.appCurrency) {
      currency = isoMeta.appCurrency;
      amount = nativeAmount;
      amountUAH = Math.round(toUAH(amount, currency, rates) * 100) / 100;
    } else if (isoMeta?.approxToEur) {
      // Foreign card (e.g. PLN, GBP, CHF, CZK): convert accurately via EUR rate so totals are accurate
      const eurAmount = Math.round(nativeAmount * isoMeta.approxToEur * 100) / 100;
      currency = 'EUR';
      amount = eurAmount;
      amountUAH = Math.round(toUAH(eurAmount, 'EUR', rates) * 100) / 100;
      currencySuffix = ` (${nativeAmount} ${isoMeta.code})`;
    } else {
      currency = 'UAH';
      amount = nativeAmount;
      amountUAH = Math.round(toUAH(nativeAmount, 'UAH', rates) * 100) / 100;
    }

    const safeTitle = `${titleBase || 'Monobank'}${currencySuffix}`.slice(0, 120);
    const category = mapMonobankItemToCategory(item, txType);

    results.push({
      id: `mono_${item.id.trim()}`,
      title: safeTitle,
      amount,
      currency,
      amountUAH,
      type: txType,
      category,
      date: dateIso,
    });
  }

  return results;
}

/**
 * Converts a Monobank statement into NeuroMint transactions and, when `lang === 'ru'`,
 * automatically translates Ukrainian operation descriptions and comments into Russian
 * (using local dictionary + best-effort cached online translation with graceful offline fallback).
 */
export async function convertMonobankStatementWithLocalization(
  items: MonobankStatementItem[],
  accountCurrencyCode: number,
  rates: ExchangeRates,
  lang: LangCode
): Promise<Transaction[]> {
  if (lang !== 'ru' || items.length === 0) {
    return convertMonobankStatementToTransactions(items, accountCurrencyCode, rates, lang);
  }
  const texts: string[] = [];
  for (const item of items) {
    if (item?.description) texts.push(String(item.description).trim());
    if (item?.comment) texts.push(String(item.comment).trim());
  }
  const translationMap = await translateUkrainianBatchToRussian(texts);
  return convertMonobankStatementToTransactions(
    items,
    accountCurrencyCode,
    rates,
    lang,
    translationMap
  );
}

/**
 * Deduplicates incoming Monobank transactions by deterministic `mono_<id>` key
 * so repeated syncs never create duplicates.
 */
export function mergeMonobankTransactions(
  existing: Transaction[],
  incoming: Transaction[]
): { merged: Transaction[]; addedCount: number; skippedCount: number } {
  const cleanedExisting = stripLegacyDemoMonobankTransactions(existing);
  const existingIds = new Set(cleanedExisting.map((tx) => tx.id));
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

  const merged = [...fresh, ...cleanedExisting].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return {
    merged,
    addedCount: fresh.length,
    skippedCount,
  };
}

/**
 * Pure scheduler for background & multi-card auto-sync.
 * Respects Monobank's 1-request-per-60s limit and picks the oldest-synced selected card.
 */
export function pickNextAccountForAutoSync(
  config: MonobankSavedConfig | null,
  nowMs: number,
  minCardAgeMs = MONOBANK_AUTOSYNC_CARD_INTERVAL_MS
): { account: MonobankAccount | null; waitMs: number } {
  if (!config || !config.connected || !config.autoSync) {
    return { account: null, waitMs: 0 };
  }
  const token = sanitizeMonobankToken(config.token || '');
  if (!isValidMonobankTokenFormat(token)) {
    return { account: null, waitMs: 0 };
  }
  const selectedIds = config.selectedAccountIds.filter((id) =>
    config.accounts.some((a) => a.id === id)
  );
  if (selectedIds.length === 0) {
    return { account: null, waitMs: 0 };
  }

  const lastCall = Number(config.lastApiCallAt) || 0;
  const elapsedSinceCall = nowMs - lastCall;
  if (lastCall > 0 && elapsedSinceCall < MONOBANK_RATE_LIMIT_MS) {
    return { account: null, waitMs: MONOBANK_RATE_LIMIT_MS - elapsedSinceCall };
  }

  const cardMap = config.cardLastSynced || {};
  let candidateId: string | null = null;
  let oldestDueTs = Infinity;
  let oldestAnyTs = Infinity;

  for (const id of selectedIds) {
    const syncedAt = Number(cardMap[id]) || 0;
    if (syncedAt < oldestAnyTs) {
      oldestAnyTs = syncedAt;
    }
    const isDue = syncedAt === 0 || nowMs - syncedAt >= minCardAgeMs;
    if (isDue && syncedAt < oldestDueTs) {
      oldestDueTs = syncedAt;
      candidateId = id;
    }
  }

  if (!candidateId) {
    const nextWait =
      Number.isFinite(oldestAnyTs) && minCardAgeMs > 0
        ? Math.max(0, minCardAgeMs - (nowMs - oldestAnyTs))
        : 0;
    return { account: null, waitMs: nextWait };
  }
  const account = config.accounts.find((a) => a.id === candidateId) || null;
  return { account, waitMs: 0 };
}

/**
 * Computes a safe `fromSec` timestamp for incremental live auto-sync.
 * Uses a generous 6-hour overlap behind `cardLastSyncedMs` so delayed Monobank
 * holds/settlements or minor clock skew are NEVER dropped; existing operations
 * are deduplicated cleanly by `mono_<id>`.
 */
export function computeAutoSyncFromSec(
  liveSinceSec: number | undefined,
  cardLastSyncedMs: number | undefined,
  nowSec = Math.floor(Date.now() / 1000)
): number {
  const maxLiveLookbackSec = nowSec - 7 * 86_400;
  const rawFloor =
    typeof liveSinceSec === 'number' && Number.isFinite(liveSinceSec) && liveSinceSec > 0
      ? Math.max(maxLiveLookbackSec, Math.floor(liveSinceSec) - 300)
      : nowSec - 3600;

  if (typeof cardLastSyncedMs === 'number' && cardLastSyncedMs > 0) {
    const overlapStart = Math.floor(cardLastSyncedMs / 1000) - MONOBANK_AUTOSYNC_OVERLAP_SEC;
    return Math.max(rawFloor, Math.min(nowSec - 60, overlapStart));
  }
  return Math.min(nowSec - 60, rawFloor);
}

export interface NativeMonobankPendingItem {
  id: string;
  time: number;
  description: string;
  comment?: string;
  mcc?: number;
  amount: number;
  operationAmount?: number;
  currencyCode?: number;
  accountCurrencyCode?: number;
  accountId?: string;
  /** True when the Android background worker already posted an OS notification while the app was closed. */
  notifiedInBg?: boolean;
}

function groupNativePendingByCurrency(
  items: NativeMonobankPendingItem[]
): Map<number, MonobankStatementItem[]> {
  const byCurrency = new Map<number, MonobankStatementItem[]>();
  if (!Array.isArray(items) || items.length === 0) return byCurrency;

  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !item.id.trim()) continue;
    const accCurr = Number(item.accountCurrencyCode) || Number(item.currencyCode) || 980;
    const list = byCurrency.get(accCurr) || [];
    list.push({
      id: item.id,
      time: Number(item.time) || Math.floor(Date.now() / 1000),
      description: String(item.description || 'Monobank'),
      comment: item.comment ? String(item.comment) : undefined,
      mcc: Number(item.mcc) || 0,
      amount: Number(item.amount) || 0,
      operationAmount: typeof item.operationAmount === 'number' ? item.operationAmount : undefined,
      currencyCode: Number(item.currencyCode) || accCurr,
    });
    byCurrency.set(accCurr, list);
  }
  return byCurrency;
}

/**
 * Synchronously converts raw Monobank items captured by the native Android background poller
 * using the local dictionary so operations appear immediately on app launch without waiting on network translation.
 */
export function convertNativePendingItemsToTransactionsSync(
  items: NativeMonobankPendingItem[],
  rates: ExchangeRates,
  lang: LangCode
): Transaction[] {
  const byCurrency = groupNativePendingByCurrency(items);
  const all: Transaction[] = [];
  for (const [accCurr, batch] of byCurrency.entries()) {
    const converted = convertMonobankStatementToTransactions(batch, accCurr, rates, lang);
    all.push(...converted);
  }
  return all;
}

/**
 * Converts raw Monobank items captured by the native Android background poller
 * into full NeuroMint Transaction objects (localized & categorized identically to live sync).
 */
export async function convertNativePendingItemsToTransactions(
  items: NativeMonobankPendingItem[],
  rates: ExchangeRates,
  lang: LangCode
): Promise<Transaction[]> {
  const byCurrency = groupNativePendingByCurrency(items);
  if (byCurrency.size === 0) return [];

  const all: Transaction[] = [];
  for (const [accCurr, batch] of byCurrency.entries()) {
    const converted = await convertMonobankStatementWithLocalization(batch, accCurr, rates, lang);
    all.push(...converted);
  }
  return all;
}

export interface MonobankNotificationPayload {
  title: string;
  body: string;
  subText: string;
  amountText: string;
  merchant: string;
  category: string;
  isIncome: boolean;
  count: number;
}

function notifCurrencySymbol(code: CurrencyCode): string {
  switch (code) {
    case 'UAH':
      return '₴';
    case 'USD':
      return '$';
    case 'EUR':
      return '€';
    case 'RUB':
      return '₽';
    default:
      return code;
  }
}

function formatAmountShort(amount: number): string {
  const absVal = Math.abs(Number(amount) || 0);
  const rounded = Math.round(absVal * 100) / 100;
  return Number.isInteger(rounded)
    ? rounded.toLocaleString('ru-RU')
    : rounded.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export type MonobankNotificationChannel = 'in_app' | 'system' | 'none';

/**
 * Decides which single notification channel should fire so the user gets:
 * - ONLY the in-app banner when the app is launching / open in foreground (never 2 notifications at once)
 * - ONLY the OS system notification when the app is closed / backgrounded
 * - NO duplicate alert when draining background items that were already notified while the app was closed
 */
export function resolveMonobankNotificationChannel(params: {
  source: 'foreground_poll' | 'background_drain';
  isAppVisible: boolean;
  alreadyNotifiedInBg?: boolean;
  systemNotificationsEnabled: boolean;
}): MonobankNotificationChannel {
  if (params.source === 'background_drain') {
    if (params.alreadyNotifiedInBg) {
      return 'none';
    }
    if (params.isAppVisible) {
      return 'in_app';
    }
    return params.systemNotificationsEnabled ? 'system' : 'none';
  }

  // foreground_poll
  if (params.isAppVisible) {
    return 'in_app';
  }
  return params.systemNotificationsEnabled ? 'system' : 'none';
}

/**
 * Filters out transactions that have already triggered a live alert in the current session
 * and marks newly accepted IDs in `alertedIds` so concurrent focus/resume ticks cannot double-alert.
 */
export function dedupeUnnotifiedTransactions(
  txs: Transaction[],
  alertedIds: Set<string>
): Transaction[] {
  const fresh: Transaction[] = [];
  for (const tx of txs) {
    if (!tx?.id || alertedIds.has(tx.id)) continue;
    alertedIds.add(tx.id);
    fresh.push(tx);
  }
  return fresh;
}

/**
 * Builds clean notification copy for single or batched Monobank operations
 * without redundant "added to NeuroMint" boilerplate.
 */
export function buildMonobankNotificationPayload(
  addedTxs: Transaction[],
  lang: LangCode
): MonobankNotificationPayload | null {
  if (!Array.isArray(addedTxs) || addedTxs.length === 0) return null;
  const first = addedTxs[0];
  const sym = notifCurrencySymbol(first.currency);
  const isIncome = first.type === 'income';
  const sign = isIncome ? '+' : '−';
  const leadEmoji = isIncome ? '💎' : '💸';
  const amountText = `${leadEmoji} ${sign}${formatAmountShort(first.amount)} ${sym}`;
  const merchant = (first.title || 'Monobank').trim();
  const category = (first.category || '').trim();
  const subText = 'Monobank';

  if (addedTxs.length === 1) {
    const title = `${amountText} · ${merchant}`;
    const bodyBase =
      category ||
      (isIncome
        ? pickLang(lang, '✨ Income', '✨ Доход', '✨ Дохід')
        : pickLang(lang, '💳 Expense', '💳 Расход', '💳 Витрата'));
    const body = `${bodyBase} 🌿`;
    return {
      title,
      body,
      subText,
      amountText,
      merchant,
      category,
      isIncome,
      count: 1,
    };
  }

  const title = pickLang(
    lang,
    `⚡ +${addedTxs.length} new operations`,
    `⚡ Новые операции: +${addedTxs.length}`,
    `⚡ Нові операції: +${addedTxs.length}`
  );
  const preview = addedTxs
    .slice(0, 3)
    .map((tx) => {
      const s = tx.type === 'income' ? '+' : '−';
      const c = notifCurrencySymbol(tx.currency);
      return `${s}${formatAmountShort(tx.amount)} ${c} ${tx.title}`;
    })
    .join(' · ');
  const tail = addedTxs.length > 3 ? ` (+${addedTxs.length - 3})` : '';
  return {
    title,
    body: `${preview}${tail} 🌿`,
    subText,
    amountText,
    merchant,
    category,
    isIncome: addedTxs.every((tx) => tx.type === 'income'),
    count: addedTxs.length,
  };
}

/**
 * Builds the one-time real-style confirmation notification shown immediately when the user
 * turns ON Monobank new-operation alerts (intentionally free of any "test" wording).
 */
export function buildMonobankAlertsEnabledNotificationPayload(
  lang: LangCode
): MonobankNotificationPayload {
  const title = pickLang(
    lang,
    '🔔 New operation alerts enabled',
    '🔔 Уведомления о новых операциях подключены',
    '🔔 Сповіщення про нові операції підключено'
  );
  const body = pickLang(
    lang,
    'New card operations will arrive here 🌿',
    'Новые операции по карте будут приходить сюда 🌿',
    'Нові операції за карткою приходитимуть сюди 🌿'
  );
  const amountText = pickLang(lang, '✨ Active', '✨ Активно', '✨ Активно');
  return {
    title,
    body,
    subText: 'Monobank',
    amountText,
    merchant: title,
    category: '',
    isIncome: true,
    count: 1,
  };
}

export function loadMonobankConfig(): MonobankSavedConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MONOBANK);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MonobankSavedConfig> & {
      isDemo?: boolean;
      selectedAccountId?: string;
    };
    if (!parsed || typeof parsed !== 'object' || !parsed.connected) return null;

    // Auto-purge any leftover legacy demo-mode config so fake cards never show up again
    const hasLegacyDemoAccounts =
      Array.isArray(parsed.accounts) &&
      parsed.accounts.some((a) => typeof a?.id === 'string' && a.id.startsWith('demo_'));
    if (parsed.isDemo || hasLegacyDemoAccounts) {
      localStorage.removeItem(STORAGE_KEY_MONOBANK);
      return null;
    }

    const accounts = Array.isArray(parsed.accounts) ? parsed.accounts : [];
    const validIds = new Set(accounts.map((a) => a.id));

    let selectedAccountIds: string[] = [];
    if (Array.isArray(parsed.selectedAccountIds)) {
      selectedAccountIds = parsed.selectedAccountIds.filter(
        (id): id is string => typeof id === 'string' && validIds.has(id)
      );
    } else if (typeof parsed.selectedAccountId === 'string' && validIds.has(parsed.selectedAccountId)) {
      selectedAccountIds = [parsed.selectedAccountId];
    }
    if (selectedAccountIds.length === 0 && accounts.length > 0) {
      selectedAccountIds = pickDefaultSelectedAccountIds(accounts);
    }

    const syncDays =
      typeof parsed.syncDays === 'number' && parsed.syncDays >= 1 && parsed.syncDays <= 30
        ? Math.round(parsed.syncDays)
        : 7;

    const validStatuses: MonobankSyncStatus[] = ['loaded', 'up_to_date', 'empty', 'error'];
    const lastSyncStatus =
      typeof parsed.lastSyncStatus === 'string' &&
      validStatuses.includes(parsed.lastSyncStatus as MonobankSyncStatus)
        ? (parsed.lastSyncStatus as MonobankSyncStatus)
        : undefined;

    return {
      connected: true,
      clientName: typeof parsed.clientName === 'string' ? parsed.clientName : 'Monobank',
      accounts,
      selectedAccountIds,
      autoSync: parsed.autoSync !== false,
      syncDays,
      liveSinceSec: typeof parsed.liveSinceSec === 'number' && parsed.liveSinceSec > 0 ? parsed.liveSinceSec : undefined,
      rememberToken: Boolean(parsed.rememberToken),
      token: parsed.rememberToken && typeof parsed.token === 'string' ? parsed.token : undefined,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : undefined,
      lastSyncedAdded:
        typeof parsed.lastSyncedAdded === 'number' ? parsed.lastSyncedAdded : undefined,
      lastSyncedTotal:
        typeof parsed.lastSyncedTotal === 'number' ? parsed.lastSyncedTotal : undefined,
      lastSyncStatus,
      lastSyncedCardLabel:
        typeof parsed.lastSyncedCardLabel === 'string' ? parsed.lastSyncedCardLabel : undefined,
      lastSyncedPeriodDays:
        typeof parsed.lastSyncedPeriodDays === 'number' ? parsed.lastSyncedPeriodDays : undefined,
      lastSyncError: typeof parsed.lastSyncError === 'string' ? parsed.lastSyncError : undefined,
      lastApiCallAt: typeof parsed.lastApiCallAt === 'number' ? parsed.lastApiCallAt : undefined,
      cardLastSynced:
        parsed.cardLastSynced && typeof parsed.cardLastSynced === 'object'
          ? parsed.cardLastSynced
          : {},
      webHookUrl: typeof parsed.webHookUrl === 'string' && parsed.webHookUrl.trim() ? parsed.webHookUrl.trim() : undefined,
    };
  } catch {
    return null;
  }
}

export function saveMonobankConfig(config: MonobankSavedConfig | null): void {
  try {
    if (!config) {
      localStorage.removeItem(STORAGE_KEY_MONOBANK);
    } else {
      const toStore: MonobankSavedConfig = {
        connected: config.connected,
        clientName: config.clientName,
        accounts: config.accounts,
        selectedAccountIds: config.selectedAccountIds,
        autoSync: config.autoSync,
        syncDays: config.syncDays,
        liveSinceSec: config.liveSinceSec,
        rememberToken: config.rememberToken,
        token: config.rememberToken ? config.token : undefined,
        lastSyncedAt: config.lastSyncedAt,
        lastSyncedAdded: config.lastSyncedAdded,
        lastSyncedTotal: config.lastSyncedTotal,
        lastSyncStatus: config.lastSyncStatus,
        lastSyncedCardLabel: config.lastSyncedCardLabel,
        lastSyncedPeriodDays: config.lastSyncedPeriodDays,
        lastSyncError: config.lastSyncError,
        lastApiCallAt: config.lastApiCallAt,
        cardLastSynced: config.cardLastSynced || {},
        webHookUrl: config.webHookUrl?.trim() || undefined,
      };
      localStorage.setItem(STORAGE_KEY_MONOBANK, JSON.stringify(toStore));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(MONOBANK_CONFIG_EVENT));
    }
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
    webHookUrl?: string;
    accounts?: Array<Partial<MonobankAccount>>;
  }>('/personal/client-info', token);

  const parsedAccounts: MonobankAccount[] = Array.isArray(raw.accounts)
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
    webHookUrl: typeof raw.webHookUrl === 'string' && raw.webHookUrl.trim() ? raw.webHookUrl.trim() : undefined,
    accounts: filterAndSortMonobankAccounts(parsedAccounts),
  };
}

/**
 * Validates a Monobank webhook URL (empty string clears the webhook; otherwise must be https://).
 */
export function isValidMonobankWebhookUrl(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.length >= 3;
  } catch {
    return false;
  }
}

/**
 * Registers or clears a real-time Monobank personal webhook via POST /personal/webhook.
 * Pass an empty string `""` to disable the webhook on Monobank's side.
 */
export async function registerMonobankWebhook(
  token: string,
  webHookUrl: string
): Promise<{ webHookUrl: string }> {
  const cleanToken = sanitizeMonobankToken(token);
  if (!isValidMonobankTokenFormat(cleanToken)) {
    throw new MonobankApiError('INVALID_TOKEN_FORMAT', 'Invalid Monobank token format');
  }
  const cleanUrl = String(webHookUrl || '').trim();
  if (!isValidMonobankWebhookUrl(cleanUrl)) {
    throw new MonobankApiError('API_ERROR', 'Webhook URL must start with https://');
  }

  let res: Response;
  try {
    res = await fetch(`${MONOBANK_API_BASE}/personal/webhook`, {
      method: 'POST',
      headers: {
        'X-Token': cleanToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ webHookUrl: cleanUrl }),
    });
  } catch {
    throw new MonobankApiError('NETWORK_ERROR', 'Network error reaching api.monobank.ua');
  }

  if (res.status === 401 || res.status === 403) {
    throw new MonobankApiError('UNAUTHORIZED', 'Monobank rejected API token', res.status);
  }
  if (res.status === 429) {
    throw new MonobankApiError('RATE_LIMITED', 'Monobank rate limit exceeded', 429);
  }
  if (!res.ok) {
    throw new MonobankApiError('API_ERROR', `Monobank webhook returned status ${res.status}`, res.status);
  }

  return { webHookUrl: cleanUrl };
}

/**
 * Computes the Unix start timestamp (seconds) for pulling the last `daysBack` full calendar days.
 * Anchors to local midnight `daysBack` days ago (minus a 3-hour UTC/timezone cushion) so selecting
 * "1 day" at any hour today ALWAYS includes the entirety of yesterday (00:00–23:59) plus today,
 * while clamping safely inside Monobank's strict 31-day API limit (2,682,000s).
 */
export function computeMonobankPeriodFromSec(daysBack: number, nowMs = Date.now()): number {
  const safeDays = Math.max(1, Math.min(30, Math.round(daysBack)));
  const now = new Date(nowMs);
  const startOfTargetDay = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - safeDays,
    0,
    0,
    0,
    0
  );
  const cushionSec = 3 * 3600;
  const rawFromSec = Math.floor(startOfTargetDay.getTime() / 1000) - cushionSec;
  const nowSec = Math.floor(nowMs / 1000);
  // Monobank max window is 31 days + 1 hour (2,682,000s); keep 2h safety margin
  const maxAllowedWindowSec = 31 * 86_400 - 7200;
  const minAllowedSec = nowSec - maxAllowedWindowSec;
  return Math.max(minAllowedSec, Math.min(nowSec - 60, rawFromSec));
}

export async function fetchMonobankStatement(
  token: string,
  accountId: string,
  daysBack: number,
  nowMs = Date.now()
): Promise<MonobankStatementItem[]> {
  const fromSec = computeMonobankPeriodFromSec(daysBack, nowMs);
  // Omit `toSec` so Monobank uses its authoritative server clock and never drops recent/pending holds
  return fetchMonobankStatementSince(token, accountId, fromSec);
}

/**
 * Fetches Monobank statement starting from `fromSec` (Unix seconds).
 * When `toSec` is omitted (default for live & current-period pulls), omits `/{to}` from the URL
 * per Monobank API docs so server current time is used with zero device clock-skew clipping.
 */
export async function fetchMonobankStatementSince(
  token: string,
  accountId: string,
  fromSec: number,
  toSec?: number
): Promise<MonobankStatementItem[]> {
  const nowSec = Math.floor(Date.now() / 1000);
  const maxWindowSec = 31 * 86_400 - 7200;
  const safeAccount = encodeURIComponent(accountId || '0');

  if (typeof toSec === 'number' && Number.isFinite(toSec) && toSec > 0 && toSec < nowSec - 120) {
    const safeTo = Math.max(1, Math.floor(toSec));
    const safeFrom = Math.max(safeTo - maxWindowSec, Math.min(safeTo - 1, Math.floor(fromSec)));
    const raw = await monobankFetchJson<MonobankStatementItem[]>(
      `/personal/statement/${safeAccount}/${safeFrom}/${safeTo}`,
      token
    );
    return Array.isArray(raw) ? raw : [];
  }

  const safeFrom = Math.max(nowSec - maxWindowSec, Math.min(nowSec - 1, Math.floor(fromSec)));
  const raw = await monobankFetchJson<MonobankStatementItem[]>(
    `/personal/statement/${safeAccount}/${safeFrom}`,
    token
  );
  return Array.isArray(raw) ? raw : [];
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

export interface MonobankSyncSummary {
  tone: 'success' | 'info' | 'warning' | 'error';
  headline: string;
  detail: string;
}

/**
 * Pure human-readable status summary for the Connected Monobank panel so users immediately know
 * whether operations were loaded on initial connect or subsequent refreshes.
 */
export function summarizeMonobankSyncResult(
  config: Pick<
    MonobankSavedConfig,
    | 'lastSyncStatus'
    | 'lastSyncedAdded'
    | 'lastSyncedTotal'
    | 'lastSyncedAt'
    | 'lastSyncedCardLabel'
    | 'lastSyncedPeriodDays'
    | 'lastSyncError'
    | 'syncDays'
  > & {
    selectedAccountIds?: string[];
  },
  lang: LangCode,
  options?: {
    isSyncing?: boolean;
    syncingCardLabel?: string;
  }
): MonobankSyncSummary {
  const selectedCount = Array.isArray(config.selectedAccountIds) ? config.selectedAccountIds.length : 0;
  const activePeriodDays = config.syncDays || config.lastSyncedPeriodDays || 14;

  if (options?.isSyncing) {
    const syncingCardPrefix = options.syncingCardLabel ? `${options.syncingCardLabel} · ` : '';
    return {
      tone: 'info',
      headline: pickLang(
        lang,
        'Loading operations from Monobank...',
        'Загрузка операций из Monobank...',
        'Завантаження операцій з Monobank...'
      ),
      detail: pickLang(
        lang,
        `${syncingCardPrefix}period: ${activePeriodDays}d — updating live`,
        `${syncingCardPrefix}период: ${activePeriodDays} дн. — обновляется в реальном времени`,
        `${syncingCardPrefix}період: ${activePeriodDays} дн. — оновлюється в реальному часі`
      ),
    };
  }

  const days = config.lastSyncedPeriodDays || config.syncDays || 14;
  const added = typeof config.lastSyncedAdded === 'number' ? config.lastSyncedAdded : 0;
  const total = typeof config.lastSyncedTotal === 'number' ? config.lastSyncedTotal : added;
  const card = config.lastSyncedCardLabel ? `${config.lastSyncedCardLabel} · ` : '';
  const timeStr = config.lastSyncedAt
    ? new Date(config.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';
  const timeSuffix = timeStr ? ` · ${timeStr}` : '';

  const effectiveStatus: MonobankSyncStatus | 'pending' =
    config.lastSyncStatus ||
    (config.lastSyncedAt ? (added > 0 ? 'loaded' : 'up_to_date') : 'pending');

  if (effectiveStatus === 'error') {
    return {
      tone: 'error',
      headline: pickLang(
        lang,
        'Cards connected, but operations did not load yet',
        'Карты подключены, но операции пока не загрузились',
        'Картки підключено, але операції ще не завантажились'
      ),
      detail:
        config.lastSyncError ||
        pickLang(
          lang,
          'Tap "Load operations" once the 60s limit clears to pull operations.',
          'Нажмите «Загрузить операции», чтобы повторить загрузку выписки.',
          'Натисніть «Завантажити операції», щоб повторити завантаження виписки.'
        ),
    };
  }

  if (effectiveStatus === 'loaded') {
    return {
      tone: 'success',
      headline: pickLang(
        lang,
        `Operations loaded: +${added} added to NeuroMint`,
        `Операции загружены: +${added} добавлено в бюджет`,
        `Операції завантажено: +${added} додано до бюджету`
      ),
      detail: pickLang(
        lang,
        `${card}last ${days} days${timeSuffix} · already visible in Operations & Analytics`,
        `${card}за ${days} дн.${timeSuffix} · уже отображаются в «Операциях» и аналитике`,
        `${card}за ${days} дн.${timeSuffix} · вже відображаються в «Операціях» та аналітиці`
      ),
    };
  }

  if (effectiveStatus === 'up_to_date') {
    return {
      tone: 'info',
      headline:
        total > 0
          ? pickLang(
              lang,
              `Up to date — all ${total} operations are already imported`,
              `Данные актуальны — все ${total} опер. уже загружены`,
              `Дані актуальні — усі ${total} опер. вже завантажено`
            )
          : pickLang(
              lang,
              'Synced — your operations are up to date',
              'Синхронизировано — данные актуальны',
              'Синхронізовано — дані актуальні'
            ),
      detail: pickLang(
        lang,
        `${card}last ${days} days${timeSuffix} · duplicates skipped automatically`,
        `${card}за ${days} дн.${timeSuffix} · дубликаты пропускаются автоматически`,
        `${card}за ${days} дн.${timeSuffix} · дублікати пропускаються автоматично`
      ),
    };
  }

  if (effectiveStatus === 'empty') {
    return {
      tone: 'warning',
      headline: pickLang(
        lang,
        `Connected — no operations found in the last ${days} days`,
        `Подключено — за последние ${days} дн. операций по этой карте нет`,
        `Підключено — за останні ${days} дн. операцій за цією карткою немає`
      ),
      detail: pickLang(
        lang,
        `${card}Try choosing 30 days or another card below${timeSuffix}`,
        `${card}Попробуйте выбрать 30 дн. или другую карту ниже${timeSuffix}`,
        `${card}Спробуйте обрати 30 дн. або іншу картку нижче${timeSuffix}`
      ),
    };
  }

  const selectionSummary =
    selectedCount > 0
      ? pickLang(
          lang,
          `Live auto-sync active for ${selectedCount} card(s) — new operations will appear automatically without loading old history.`,
          `Автосинхронизация активна (${selectedCount} карт.) — новые операции подгружаются автоматически, старые не загружаются.`,
          `Автосинхронізація активна (${selectedCount} карт.) — нові операції підтягуються автоматично, старі не завантажуються.`
        )
      : pickLang(
          lang,
          'Select at least 1 card below to receive new operations automatically.',
          'Выберите хотя бы 1 карту ниже, чтобы новые операции появлялись автоматически.',
          'Оберіть хоча б 1 картку нижче, щоб нові операції зʼявлялися автоматично.'
        );

  return {
    tone: selectedCount > 0 ? 'success' : 'info',
    headline: pickLang(
      lang,
      'Live auto-sync active — waiting for new operations',
      'Автосинхронизация активна — ждём новые операции',
      'Автосинхронізація активна — чекаємо нові операції'
    ),
    detail: selectionSummary,
  };
}
