import type { CategoryDef, CountryPreset, CurrencyCode, LangCode, Transaction } from '../types';

export const STORAGE_KEY_TX = 'my_budget_transactions_v6';
export const STORAGE_KEY_RATES = 'my_budget_rates_v6';
export const STORAGE_KEY_THEME = 'my_budget_dark_v6';
export const STORAGE_KEY_LANG = 'my_budget_lang_v6';
export const STORAGE_KEY_STYLE = 'my_budget_uistyle_v6';
export const STORAGE_KEY_SCALE = 'my_budget_uiscale_v6';
export const STORAGE_KEY_DEFCURR = 'my_budget_defcurr_v6';
export const STORAGE_KEY_ONBOARDED = 'my_budget_onboarded_v3';
export const STORAGE_KEY_COUNTRY = 'my_budget_country_v3';
export const STORAGE_KEY_PLAN = 'my_budget_plan_v1';

export const KNOWN_CURRENCIES: CurrencyCode[] = ['UAH', 'USD', 'EUR', 'RUB'];

export const MONTH_HUES = [
  '#38bdf8', '#818cf8', '#34d399', '#84cc16', '#eab308', '#f97316',
  '#f43f5e', '#d946ef', '#a78bfa', '#06b6d4', '#fb7185', '#14b8a6',
];

export const SUB_COLORS = [
  '#6366f1', '#14b8a6', '#f59e0b', '#f43f5e', '#8b5cf6', '#0ea5e9', '#84cc16', '#ec4899',
];

export const UTILITIES_CATEGORY_ID = '💡 Коммуналка';

export const EXPENSE_CATEGORIES: CategoryDef[] = [
  { id: '🛒 Продукты', ru: '🛒 Продукты', en: '🛒 Groceries', uk: '🛒 Продукти', color: '#10b981' },
  { id: '🚗 Транспорт', ru: '🚗 Транспорт', en: '🚗 Transport & Fuel', uk: '🚗 Транспорт', color: '#f59e0b' },
  { id: '🏠 Жильё', ru: '🏠 Жильё', en: '🏠 Housing & Rent', uk: '🏠 Житло', color: '#6366f1' },
  { id: UTILITIES_CATEGORY_ID, ru: '💡 Коммуналка', en: '💡 Utilities', uk: '💡 Комуналка', color: '#06b6d4' },
  { id: '☕ Кафе', ru: '☕ Кафе', en: '☕ Cafe & Dining', uk: '☕ Кавʼярня', color: '#ec4899' },
  { id: '🎁 Подарки', ru: '🎁 Подарки', en: '🎁 Gifts', uk: '🎁 Подарунки', color: '#f43f5e' },
  { id: '💊 Здоровье', ru: '💊 Здоровье', en: '💊 Health', uk: '💊 Здоровʼя', color: '#14b8a6' },
  { id: '🎮 Развлечения', ru: '🎮 Развлечения', en: '🎮 Fun & Leisure', uk: '🎮 Розваги', color: '#8b5cf6' },
  { id: '💛 Донат', ru: '💛 Донат', en: '💛 Donation', uk: '💛 Донат', color: '#eab308' },
  { id: '🤝 Одолжил', ru: '🤝 Одолжил', en: '🤝 Lent out', uk: '🤝 Позичив', color: '#f97316' },
  { id: '📦 Прочие расходы', ru: '📦 Прочие расходы', en: '📦 Other Expenses', uk: '📦 Інші витрати', color: '#64748b' },
  { id: '🎯 Цели', ru: '🎯 Цели', en: '🎯 Goals', uk: '🎯 Цілі', color: '#14b8a6' },
];

export const INCOME_CATEGORIES: CategoryDef[] = [
  { id: '💰 Зарплата', ru: '💰 Зарплата', en: '💰 Salary', uk: '💰 Зарплата', color: '#10b981' },
  { id: '💻 Фриланс', ru: '💻 Фриланс', en: '💻 Freelance', uk: '💻 Фріланс', color: '#06b6d4' },
  { id: '📈 Инвестиции', ru: '📈 Инвестиции', en: '📈 Investments', uk: '📈 Інвестиції', color: '#8b5cf6' },
  { id: '🎁 Подарок', ru: '🎁 Подарок', en: '🎁 Gift Income', uk: '🎁 Подарунок', color: '#f59e0b' },
  { id: '💳 Взял в долг', ru: '💳 Взял в долг', en: '💳 Borrowed', uk: '💳 Взяв у борг', color: '#38bdf8' },
];

export const INITIAL_TRANSACTIONS: Transaction[] = [
  { id: 'tx1', title: 'Зарплата', amount: 83000, currency: 'UAH', amountUAH: 83000, type: 'income', category: '💰 Зарплата', date: '2026-11-05' },
  { id: 'tx2', title: 'Аренда квартиры', amount: 16600, currency: 'UAH', amountUAH: 16600, type: 'expense', category: '🏠 Жильё', date: '2026-11-07' },
  { id: 'tx3', title: 'Бензин ОККО', amount: 3400, currency: 'UAH', amountUAH: 3400, type: 'expense', category: '🚗 Транспорт', date: '2026-11-10' },
  { id: 'tx4', title: 'Продукты Сильпо', amount: 2850, currency: 'UAH', amountUAH: 2850, type: 'expense', category: '🛒 Продукты', date: '2026-11-15' },
  { id: 'tx5', title: 'Ужин и кофе', amount: 1250, currency: 'UAH', amountUAH: 1250, type: 'expense', category: '☕ Кафе', date: '2026-11-18' },
];

export const LANG_META: Record<LangCode, { flag: string; label: string }> = {
  ru: { flag: '🇷🇺', label: 'Русский' },
  uk: { flag: '🇺🇦', label: 'Українська' },
  en: { flag: '🇬🇧', label: 'English' },
};

export const CURR_META: Record<CurrencyCode, { flag: string; label: string }> = {
  UAH: { flag: '₴', label: 'UAH' },
  USD: { flag: '$', label: 'USD' },
  EUR: { flag: '€', label: 'EUR' },
  RUB: { flag: '₽', label: 'RUB' },
};

export const COUNTRY_PRESETS: CountryPreset[] = [
  {
    id: 'UA',
    flag: '🇺🇦',
    native: 'Україна',
    names: { ru: 'Украина', uk: 'Україна', en: 'Ukraine' },
    langs: ['ru', 'uk', 'en'],
    currs: ['UAH', 'USD', 'EUR'],
    defLang: 'ru',
    defCurr: 'UAH',
    regionalFeatures: ['monobank'],
  },
  {
    id: 'EU',
    flag: '🇪🇺',
    native: 'Europe',
    names: { ru: 'Европа', uk: 'Європа', en: 'Europe' },
    langs: ['ru', 'uk', 'en'],
    currs: ['EUR', 'USD', 'UAH'],
    defLang: 'en',
    defCurr: 'EUR',
    regionalFeatures: [],
  },
  {
    id: 'PL',
    flag: '🇵🇱',
    native: 'Polska',
    names: { ru: 'Польша', uk: 'Польща', en: 'Poland' },
    langs: ['ru', 'uk', 'en'],
    currs: ['EUR', 'USD', 'UAH'],
    defLang: 'uk',
    defCurr: 'EUR',
    regionalFeatures: [],
  },
  {
    id: 'DE',
    flag: '🇩🇪',
    native: 'Deutschland',
    names: { ru: 'Германия', uk: 'Німеччина', en: 'Germany' },
    langs: ['ru', 'uk', 'en'],
    currs: ['EUR', 'USD', 'UAH'],
    defLang: 'en',
    defCurr: 'EUR',
    regionalFeatures: [],
  },
  {
    id: 'US',
    flag: '🇺🇸',
    native: 'United States',
    names: { ru: 'США', uk: 'США', en: 'United States' },
    langs: ['en', 'ru', 'uk'],
    currs: ['USD', 'EUR', 'UAH'],
    defLang: 'en',
    defCurr: 'USD',
    regionalFeatures: [],
  },
  {
    id: 'GB',
    flag: '🇬🇧',
    native: 'United Kingdom',
    names: { ru: 'Великобритания', uk: 'Велика Британія', en: 'United Kingdom' },
    langs: ['en', 'ru', 'uk'],
    currs: ['USD', 'EUR', 'UAH'],
    defLang: 'en',
    defCurr: 'USD',
    regionalFeatures: [],
  },
  {
    id: 'RU',
    flag: '🇷🇺',
    native: 'Россия',
    names: { ru: 'Россия', uk: 'Росія', en: 'Russia' },
    langs: ['ru', 'en', 'uk'],
    currs: ['RUB', 'USD', 'EUR', 'UAH'],
    defLang: 'ru',
    defCurr: 'RUB',
    regionalFeatures: ['rub_currency'],
  },
  {
    id: 'OTHER',
    flag: '🌐',
    native: 'Universal',
    names: {
      ru: 'Без привязки к региону',
      uk: 'Без привʼязки до регіону',
      en: 'No region (universal)',
    },
    langs: ['ru', 'uk', 'en'],
    currs: ['USD', 'EUR', 'UAH'],
    defLang: 'en',
    defCurr: 'USD',
    regionalFeatures: [],
  },
];

export interface I18nDict {
  opsTitle: string;
  analyticsTitle: string;
  postersTitle: string;
  picturesTitle: string;
  utilitiesTitle: string;
  netBalance: string;
  incomes: string;
  expenses: string;
  all: string;
  records: string;
  categories: string;
  periodMode: string;
  groupDay: string;
  groupWeek: string;
  groupMonth: string;
  groupYear: string;
  details: string;
  showValues: string;
  bars: string;
  line: string;
  btnIncome: string;
  btnVoice: string;
  btnExpense: string;
  months: string[];
  monthsNomLower: string[];
  monthsGen: string[];
  weekdaysShort: string[];
  weekdaysFull: string[];
  filterExpense: string;
  filterIncome: string;
  modalNew: string;
  modalEdit: string;
  modalExpense: string;
  modalIncome: string;
  amount: string;
  currency: string;
  comment: string;
  commentPh: string;
  date: string;
  category: string;
  save: string;
  voiceTitle: string;
  voicePh: string;
  voiceClear: string;
  voiceApply: string;
  voiceCommentPh: string;
  voiceIncome: string;
  voiceExpense: string;
  settings: string;
  defCurr: string;
  scale: string;
  styleTitle: string;
  exportJson: string;
  importJson: string;
  csv: string;
  styleBase: string;
  styleMinimal: string;
  styleGlass: string;
  styleNeo: string;
  styleOrganic: string;
  styleGothic: string;
  calTitle: string;
  calFrom: string;
  calTo: string;
}

export const I18N: Record<LangCode, I18nDict> = {
  ru: {
    opsTitle: 'Операции',
    analyticsTitle: 'Аналитика',
    postersTitle: 'План',
    picturesTitle: 'Картинки',
    utilitiesTitle: 'Коммуналка',
    netBalance: 'Чистый баланс',
    incomes: 'Доходы',
    expenses: 'Расходы',
    all: 'Все',
    records: 'записей',
    categories: 'Категории',
    periodMode: 'Период',
    groupDay: 'День',
    groupWeek: 'Неделя',
    groupMonth: 'Месяц',
    groupYear: 'Год',
    details: 'Подробнее',
    showValues: 'Цифры',
    bars: '📊 Столбцы',
    line: '📈 Линия',
    btnIncome: 'Доход',
    btnVoice: 'Голос',
    btnExpense: 'Расход',
    months: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
    monthsNomLower: ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'],
    monthsGen: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
    weekdaysShort: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    weekdaysFull: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'],
    filterExpense: 'Расходы',
    filterIncome: 'Доходы',
    modalNew: 'Новая операция',
    modalEdit: 'Редактировать операцию',
    modalExpense: '↓ Расход',
    modalIncome: '↑ Доход',
    amount: 'Сумма',
    currency: 'Валюта',
    comment: 'Комментарий (на что / откуда)',
    commentPh: 'Например: Бензин ОККО или Зарплата',
    date: 'Дата операции',
    category: 'Категория',
    save: 'Сохранить',
    voiceTitle: 'Голосовой ввод',
    voicePh: 'Бензин 1500 гривен 50 копеек 1 декабря 2026...',
    voiceClear: 'Очистить',
    voiceApply: 'Добавить операции',
    voiceCommentPh: 'Комментарий',
    voiceIncome: '↑ Доход',
    voiceExpense: '↓ Расход',
    settings: 'Настройки',
    defCurr: '💱 Валюта по умолчанию',
    scale: '🔍 Масштаб интерфейса',
    styleTitle: 'Стиль интерфейса',
    exportJson: 'Экспорт (.json)',
    importJson: 'Импорт (.json)',
    csv: 'Загрузить Excel / таблицу (.xlsx, .xls, .csv)',
    styleBase: 'Стандартный',
    styleMinimal: '1. Минимализм',
    styleGlass: '2. Liquid Glass',
    styleNeo: '3. Неоморфизм',
    styleOrganic: '4. Organic',
    styleGothic: '5. Gothic Dark',
    calTitle: 'Календарь и период',
    calFrom: 'С даты',
    calTo: 'По дату',
  },
  en: {
    opsTitle: 'Transactions',
    analyticsTitle: 'Analytics',
    postersTitle: 'Plan',
    picturesTitle: 'Art',
    utilitiesTitle: 'Utilities',
    netBalance: 'Net Balance',
    incomes: 'Income',
    expenses: 'Expenses',
    all: 'All',
    records: 'items',
    categories: 'Categories',
    periodMode: 'Period',
    groupDay: 'Day',
    groupWeek: 'Week',
    groupMonth: 'Month',
    groupYear: 'Year',
    details: 'Details',
    showValues: 'Numbers',
    bars: '📊 Bars',
    line: '📈 Line',
    btnIncome: 'Income',
    btnVoice: 'Voice',
    btnExpense: 'Expense',
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthsNomLower: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthsGen: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    weekdaysShort: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
    weekdaysFull: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    filterExpense: 'Expenses',
    filterIncome: 'Income',
    modalNew: 'New Transaction',
    modalEdit: 'Edit Transaction',
    modalExpense: '↓ Expense',
    modalIncome: '↑ Income',
    amount: 'Amount',
    currency: 'Currency',
    comment: 'Note (what / from where)',
    commentPh: 'e.g. OKKO fuel or Salary',
    date: 'Date',
    category: 'Category',
    save: 'Save',
    voiceTitle: 'Voice input',
    voicePh: 'Fuel 40 dollars 50 cents December 1, 2026...',
    voiceClear: 'Clear',
    voiceApply: 'Add transactions',
    voiceCommentPh: 'Note',
    voiceIncome: '↑ Income',
    voiceExpense: '↓ Expense',
    settings: 'Settings',
    defCurr: '💱 Default currency',
    scale: '🔍 Interface scale',
    styleTitle: 'Interface style',
    exportJson: 'Export (.json)',
    importJson: 'Import (.json)',
    csv: 'Import Excel / Sheets (.xlsx, .xls, .csv)',
    styleBase: 'Standard',
    styleMinimal: '1. Minimal',
    styleGlass: '2. Liquid Glass',
    styleNeo: '3. Neomorphism',
    styleOrganic: '4. Organic',
    styleGothic: '5. Gothic Dark',
    calTitle: 'Calendar & period',
    calFrom: 'From',
    calTo: 'To',
  },
  uk: {
    opsTitle: 'Операції',
    analyticsTitle: 'Аналітика',
    postersTitle: 'План',
    picturesTitle: 'Картинки',
    utilitiesTitle: 'Комуналка',
    netBalance: 'Чистий баланс',
    incomes: 'Доходи',
    expenses: 'Витрати',
    all: 'Усі',
    records: 'записів',
    categories: 'Категорії',
    periodMode: 'Період',
    groupDay: 'День',
    groupWeek: 'Тиждень',
    groupMonth: 'Місяць',
    groupYear: 'Рік',
    details: 'Детальніше',
    showValues: 'Цифри',
    bars: '📊 Стовпці',
    line: '📈 Лінія',
    btnIncome: 'Дохід',
    btnVoice: 'Голос',
    btnExpense: 'Витрата',
    months: ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'],
    monthsNomLower: ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'],
    monthsGen: ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'],
    weekdaysShort: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'],
    weekdaysFull: ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', "п'ятниця", 'субота'],
    filterExpense: 'Витрати',
    filterIncome: 'Доходи',
    modalNew: 'Нова операція',
    modalEdit: 'Редагувати операцію',
    modalExpense: '↓ Витрата',
    modalIncome: '↑ Дохід',
    amount: 'Сума',
    currency: 'Валюта',
    comment: 'Коментар (на що / звідки)',
    commentPh: 'Наприклад: Бензин ОККО або Зарплата',
    date: 'Дата операції',
    category: 'Категорія',
    save: 'Зберегти',
    voiceTitle: 'Голосове введення',
    voicePh: 'Бензин 1500 гривень 50 копійок 1 грудня 2026...',
    voiceClear: 'Очистити',
    voiceApply: 'Додати операції',
    voiceCommentPh: 'Коментар',
    voiceIncome: '↑ Дохід',
    voiceExpense: '↓ Витрата',
    settings: 'Налаштування',
    defCurr: '💱 Валюта за замовчуванням',
    scale: '🔍 Масштаб інтерфейсу',
    styleTitle: 'Стиль інтерфейсу',
    exportJson: 'Експорт (.json)',
    importJson: 'Імпорт (.json)',
    csv: 'Завантажити Excel / таблицю (.xlsx, .xls, .csv)',
    styleBase: 'Стандартний',
    styleMinimal: '1. Мінімалізм',
    styleGlass: '2. Liquid Glass',
    styleNeo: '3. Неоморфізм',
    styleOrganic: '4. Organic',
    styleGothic: '5. Gothic Dark',
    calTitle: 'Календар і період',
    calFrom: 'З дати',
    calTo: 'По дату',
  },
};

export function pickLang(lang: LangCode, en: string, ru: string, uk: string): string {
  if (lang === 'en') return en;
  if (lang === 'uk') return uk;
  return ru;
}

export function countryById(id: string): CountryPreset {
  return COUNTRY_PRESETS.find((c) => c.id === id) || COUNTRY_PRESETS[0];
}

let activeCategoryOverrideMap: Record<string, { emoji: string; name: string }> = {};

export function setActiveCategoryOverrides(
  overrides: Record<string, { emoji: string; name: string }>
): void {
  activeCategoryOverrideMap = overrides || {};
}

export function getCategoryDisplayName(catId: string, lang: LangCode): string {
  const ov = activeCategoryOverrideMap[catId];
  if (ov && ov.name) {
    return `${ov.emoji || '✨'} ${ov.name}`;
  }
  const all = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
  const found = all.find((c) => c.id === catId);
  if (!found) return catId || pickLang(lang, '📦 Other', '📦 Прочее', '📦 Інше');
  return found[lang] || found.ru;
}

export function extractCategoryEmojiAndText(catId: string, lang: LangCode): { emoji: string; label: string } {
  const full = getCategoryDisplayName(catId, lang);
  const parts = full.trim().split(/\s+/);
  if (parts.length > 1) return { emoji: parts[0], label: parts.slice(1).join(' ') };
  return { emoji: '📦', label: full };
}

export function monthHue(month: number): string {
  return MONTH_HUES[((month % 12) + 12) % 12];
}

export function hexToRgba(hex: string, a: number): string {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
