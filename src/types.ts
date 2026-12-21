export type LangCode = 'ru' | 'en' | 'uk';
export type CurrencyCode = 'UAH' | 'USD' | 'EUR' | 'RUB';
export type UiStyle = 'base' | 'minimal' | 'glass' | 'neomorph' | 'organic' | 'gothic';
export type TxType = 'income' | 'expense';
export type ActiveTab = 'operations' | 'analytics' | 'plan' | 'pictures' | 'utilities';
export type OperationsFilter = 'all' | 'expense' | 'income';
export type AnalyticsMode = 'categories' | 'period';
export type PeriodGrouping = 'day' | 'week' | 'month' | 'year';
export type ChartStyle = 'bars' | 'line';

export interface Transaction {
  id: string;
  title: string;
  amount: number;
  currency: CurrencyCode;
  amountUAH: number;
  type: TxType;
  category: string;
  date: string; // YYYY-MM-DD
  goalId?: string;
  utilityService?: string;
}

export interface UtilityRecord {
  id: string;
  title: string; // Exact user comment/description, e.g. "Распределение газа" or "Свет"
  service?: string; // Matched utility service category label, e.g. "Газ", "Свет", "Вода"
  amount: number;
  currency: CurrencyCode;
  amountUAH: number;
  date: string; // YYYY-MM-DD
  note?: string; // legacy optional field preserved for backward compatibility
}

export interface UtilityServiceDef {
  id: string;
  label: string;
  icon: string;
  color: string;
}

export type UtilityPayerSource = 'mine' | 'relatives';
export type UtilityPayerFilter = 'all' | 'mine' | 'relatives';

export interface CombinedUtilityEntry {
  id: string;
  title: string;
  service?: string;
  amount: number;
  currency: CurrencyCode;
  amountUAH: number;
  date: string;
  source: UtilityPayerSource;
  linkedTxId?: string;
  utilityRecordId?: string;
}

export interface CategoryLimit {
  id: string;
  category: string;
  amount: number;
  currency: CurrencyCode;
  deadline?: string; // optional YYYY-MM-DD
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  saved: number;
  currency: CurrencyCode;
  deadline: string; // YYYY-MM-DD or ''
  booked: number;
}

export interface ExchangeRates {
  USD: number;
  EUR: number;
  RUB: number;
}

export interface CategoryDef {
  id: string;
  ru: string;
  en: string;
  uk: string;
  color: string;
}

export type RegionalFeatureId = 'monobank' | 'rub_currency';

export interface CountryPreset {
  id: string;
  flag: string;
  native: string;
  names?: Record<LangCode, string>;
  langs: LangCode[];
  currs: CurrencyCode[];
  defLang: LangCode;
  defCurr: CurrencyCode;
  regionalFeatures?: RegionalFeatureId[];
}

export interface AnalyticsDrillState {
  category: string | null; // null means all incomes breakdown
  type: TxType;
  focus: string | null;
  subGroupId?: string | null; // 2nd-level drilldown inside Utilities (e.g., 'gas', 'water')
  subGroupName?: string | null;
}

export interface VoiceDraftItem {
  title: string;
  amount: number;
  currency: CurrencyCode;
  amountUAH: number;
  type: TxType;
  category: string;
  date: string;
}

export interface FullscreenChartPayload {
  title: string;
  subtitle: string;
  mode: 'multi-line' | 'single-line' | 'bars';
  labels: string[];
  series: Array<{
    id: string;
    name: string;
    color: string;
    values: number[]; // in UAH
    isTotal?: boolean;
  }>;
  focusedId: string | null;
  initialExcludedIds?: string[];
}
