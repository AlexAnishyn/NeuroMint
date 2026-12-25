import { extractCategoryEmojiAndText, getCategoryDisplayName } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction } from '../types';
import { convertCurrency, getCurrencySymbol, txAmountUAH } from './currency';
import {
  buildCrossScriptIndex,
  buildQueryTokenVariants,
  toPhoneticKey,
  tokenMatchesCrossScriptIndex,
  type CrossScriptIndex,
  type QueryTokenVariants,
} from './crossScriptSearch';
import { queryMiniSearchCandidates } from './fastSearchIndex';

/**
 * Normalizes text for tolerant multilingual search (RU / UK / EN).
 */
export function normalizeSearchText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/ї/g, 'и')
    .replace(/і/g, 'и')
    .replace(/є/g, 'е')
    .replace(/[^\p{L}\p{N}.,><=+\-/\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Computes bounded Levenshtein distance; returns `maxDist + 1` early if exceeded.
 */
function boundedEditDistance(a: string, b: string, maxDist: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[b.length];
}

function tokenMatchesWord(token: string, word: string): boolean {
  if (!token || !word) return false;
  if (word.includes(token)) return true;

  // Tolerate Russian/Ukrainian inflection endings (e.g. "квартиру" <-> "квартира", "продуктов" <-> "продукты")
  if (token.length >= 5 && word.length >= 4) {
    const stemLen = token.length >= 7 ? token.length - 2 : token.length - 1;
    const stem = token.slice(0, stemLen);
    if (stem.length >= 4 && word.startsWith(stem)) return true;
  }

  // Tolerate 1-2 character typos for words >= 4 chars
  if (token.length >= 4 && word.length >= 4) {
    const maxDist = token.length >= 7 ? 2 : 1;
    if (boundedEditDistance(token, word, maxDist) <= maxDist) return true;
    if (word.length > token.length + 1) {
      const prefix = word.slice(0, token.length);
      if (boundedEditDistance(token, prefix, 1) <= 1) return true;
    }
  }

  return false;
}

/**
 * Semantic concept groups so vague spoken / descriptive queries
 * ("на машину", "поесть вкусного", "за квартиру", "лекарства", "на отдых", "получил за работу")
 * find relevant operations even when the exact word isn't written in the comment.
 */
interface ConceptGroup {
  id: string;
  triggers: string[];
  targetTerms: string[];
}

const SEMANTIC_CONCEPTS: ConceptGroup[] = [
  {
    id: 'cafe_dining',
    triggers: [
      'поесть', 'покушать', 'перекус', 'перекусить', 'обед', 'обедал', 'ужин', 'ужинал',
      'завтрак', 'завтракал', 'вкусн', 'вкусняшк', 'кофе', 'кофейн', 'капучин', 'латте',
      'эспрессо', 'чай', 'ресторан', 'бар', 'паб', 'пицц', 'суши', 'ролл', 'бургер',
      'шаурм', 'фастфуд', 'макдональд', 'кфс', 'десерт', 'торт', 'пирожн', 'булочк',
      'выпечк', 'круассан', 'столов', 'кафе', 'кафешк', 'попил', 'поели', 'еда',
      'поисти', 'ижа', 'вечеря', 'обид', 'сниданок', 'кава', 'кавярн', 'смачн',
      'eat', 'eating', 'food', 'dinner', 'lunch', 'breakfast', 'coffee', 'cafe', 'restaurant', 'snack', 'pizza', 'sushi',
    ],
    targetTerms: [
      'кафе', 'cafe', 'кофе', 'капучино', 'ужин', 'обед', 'завтрак', 'ресторан', 'пицца',
      'суши', 'бургер', 'еда', 'круассан', 'чай', 'бар', 'доставка', 'coffee', 'dinner', 'lunch',
    ],
  },
  {
    id: 'groceries',
    triggers: [
      'супермаркет', 'магазин', 'маркет', 'сильпо', 'атб', 'фора', 'ашан', 'новус',
      'метро', 'варус', 'таврия', 'пятерочк', 'магнит', 'перекресток', 'лента',
      'продукт', 'овощ', 'фрукт', 'молок', 'хлеб', 'мясо', 'сыр', 'рыб', 'бакале',
      'закупк', 'закупил', 'еда домой', 'домой ед', 'базар', 'рынок',
      'продукти', 'сильпо', 'супермаркет', 'grocery', 'groceries', 'supermarket', 'market',
    ],
    targetTerms: [
      'продукты', 'продукти', 'groceries', 'супермаркет', 'сильпо', 'атб', 'фора', 'ашан', 'магазин', 'маркет', 'хлеб', 'молоко', 'овощи', 'фрукты',
    ],
  },
  {
    id: 'transport_car',
    triggers: [
      'машин', 'авто', 'автомобил', 'тачк', 'бензин', 'топлив', 'заправк', 'заправил',
      'дизел', 'солярк', 'газ на авто', 'такси', 'убер', 'болт', 'уклон', 'метро',
      'автобус', 'маршрутк', 'трамвай', 'троллейбус', 'поезд', 'электричк', 'билет',
      'проезд', 'поездк', 'дорог', 'добирал', 'ездил', 'парковк', 'мойк', 'шиномонтаж',
      'сто', 'окко', 'вог', 'wog', 'socar', 'транспорт', 'перелет', 'самолет', 'авиа',
      'пальне', 'поиздк', 'дорога', 'car', 'auto', 'fuel', 'gas', 'petrol', 'taxi', 'uber', 'bolt', 'metro', 'bus', 'train', 'transport', 'commute', 'travel',
    ],
    targetTerms: [
      'транспорт', 'transport', 'бензин', 'окко', 'wog', 'заправка', 'такси', 'убер', 'болт', 'метро', 'авто', 'машина', 'проезд', 'билет', 'парковка', 'топливо', 'fuel',
    ],
  },
  {
    id: 'housing_home',
    triggers: [
      'квартир', 'дом', 'жиль', 'житл', 'аренд', 'оренд', 'съем', 'снимал', 'снимаю',
      'коммуналк', 'коммунальн', 'комуналк', 'свет', 'электричеств', 'вода', 'водоканал',
      'отоплен', 'жкх', 'осбб', 'ремонт', 'мебел', 'хозяйств', 'бытов', 'квартплат',
      'rent', 'apartment', 'flat', 'house', 'home', 'housing', 'utilities', 'bills', 'electricity', 'water',
    ],
    targetTerms: [
      'жилье', 'житло', 'housing', 'аренда', 'оренда', 'квартира', 'дом', 'коммуналка', 'коммунальные', 'свет', 'вода', 'ремонт', 'rent',
    ],
  },
  {
    id: 'health_med',
    triggers: [
      'аптек', 'лекарств', 'таблетк', 'врач', 'доктор', 'больниц', 'клиник', 'анализ',
      'стоматолог', 'зуб', 'витамин', 'здоров', 'лечен', 'медицин', 'лики', 'ликар',
      'pharmacy', 'medicine', 'pills', 'doctor', 'hospital', 'clinic', 'dentist', 'health', 'vitamins',
    ],
    targetTerms: [
      'здоровье', 'здоровя', 'health', 'аптека', 'лекарства', 'врач', 'клиника', 'витамины', 'стоматолог', 'pharmacy',
    ],
  },
  {
    id: 'entertainment',
    triggers: [
      'кино', 'фильм', 'театр', 'концерт', 'игр', 'подписк', 'нетфликс', 'netflix',
      'спотифай', 'spotify', 'ютуб', 'youtube', 'отдых', 'прогулк', 'клуб', 'развлеч',
      'розваг', 'музык', 'досуг', 'вечеринк', 'боулинг', 'бильярд', 'квест',
      'cinema', 'movie', 'concert', 'games', 'gaming', 'subscription', 'music', 'entertainment', 'fun', 'leisure',
    ],
    targetTerms: [
      'развлечения', 'розваги', 'entertainment', 'кино', 'концерт', 'подписка', 'spotify', 'netflix', 'игры', 'отдых',
    ],
  },
  {
    id: 'shopping_clothes',
    triggers: [
      'одежд', 'обув', 'куртк', 'кроссовк', 'джинс', 'футболк', 'плать', 'шопинг',
      'вещ', 'косметик', 'парфюм', 'одяг', 'взутт', 'покупк', 'техник', 'гаджет',
      'clothes', 'clothing', 'shoes', 'shopping', 'fashion', 'cosmetics', 'electronics',
    ],
    targetTerms: [
      'одежда', 'одяг', 'clothes', 'покупки', 'shopping', 'обувь', 'кроссовки', 'косметика', 'техника',
    ],
  },
  {
    id: 'income_work',
    triggers: [
      'работ', 'зарплат', 'зп', 'аванс', 'преми', 'бонус', 'фриланс', 'проект',
      'клиент', 'заказ', 'подработк', 'дивиденд', 'кэшбэк', 'кешбек', 'заработ',
      'пришл', 'поступлен', 'робот', 'заробиток', 'salary', 'paycheck', 'wage', 'bonus', 'freelance', 'income', 'earned',
    ],
    targetTerms: [
      'зарплата', 'salary', 'фриланс', 'freelance', 'бонус', 'премия', 'аванс', 'бизнес', 'доход', 'дохід', 'income', 'проект',
    ],
  },
  {
    id: 'telecom_internet',
    triggers: [
      'интернет', 'вайфай', 'wifi', 'связ', 'мобильн', 'телефон', 'тариф',
      'киевстар', 'водафон', 'лайф', 'звязок', 'internet', 'mobile', 'phone', 'telecom',
    ],
    targetTerms: [
      'связь', 'интернет', 'телефон', 'мобильный', 'тариф', 'internet', 'phone', 'mobile',
    ],
  },
  {
    id: 'gifts_family',
    triggers: [
      'подарк', 'подарок', 'цвет', 'букет', 'день рожден', 'праздник', 'семь', 'дет',
      'ребенк', 'маме', 'папе', 'жене', 'мужу', 'подарунок', 'квити', 'gift', 'flowers', 'family', 'kids',
    ],
    targetTerms: [
      'подарки', 'подарунки', 'gifts', 'цветы', 'семья', 'дети', 'праздник',
    ],
  },
];

// Precompute phonetic trigger lists once at module load for O(1) cross-script concept lookups
const SEMANTIC_CONCEPTS_INDEXED = SEMANTIC_CONCEPTS.map((group) => ({
  ...group,
  phoneticTriggers: Array.from(
    new Set(
      group.triggers
        .map((tr) => toPhoneticKey(tr))
        .filter((k) => k.length >= 3 && !k.includes(' '))
    )
  ),
}));

// Spoken filler / conversational noise words that should NOT block descriptive voice queries
const CONVERSATIONAL_STOP_WORDS = new Set([
  'найди', 'найти', 'покажи', 'показать', 'ищи', 'искать', 'поищи', 'глянь', 'посмотри',
  'где', 'когда', 'куда', 'откуда', 'сколько', 'скильки', 'что', 'чтото', 'что-то', 'какой', 'какая', 'какие',
  'какой-то', 'какая-то', 'какие-то', 'там', 'тут', 'здесь', 'это', 'этот', 'эта', 'эти', 'все', 'вси', 'весь', 'вся', 'всю',
  'было', 'был', 'была', 'были', 'есть', 'будет', 'уже', 'еще', 'ещё', 'ли', 'же', 'бы', 'вот', 'ну', 'типа', 'короче',
  'я', 'мне', 'меня', 'мой', 'моя', 'мое', 'мои', 'свой', 'свою', 'свои', 'мы', 'нам',
  'на', 'за', 'в', 'во', 'с', 'со', 'к', 'ко', 'у', 'о', 'об', 'про', 'для', 'из', 'по', 'при', 'через', 'и', 'или', 'но', 'а', 'не', 'как', 'так',
  'кажется', 'вроде', 'наверное', 'помоему', 'по-моему', 'помню', 'непомню', 'забыл', 'забыла',
  'точно', 'примерно', 'приблизительно', 'около', 'порядка', 'где-то', 'гдето', 'районе', 'райони',
  'тратил', 'тратила', 'потратил', 'потратила', 'купил', 'купила', 'покупал', 'покупала',
  'оплатил', 'оплатила', 'оплачивал', 'платил', 'платила', 'отдал', 'отдала', 'заплатил', 'заплатила',
  'получил', 'получила', 'пришли', 'пришло', 'ушли', 'ушло', 'деньги', 'денег', 'сумма', 'сумму', 'операция', 'операции', 'операцию', 'запись', 'записи',
  'грн', 'гривен', 'гривны', 'гривень', 'долларов', 'доллара', 'евро', 'рублей', 'рубля',
  'знайди', 'покажи', 'мени', 'витратив', 'витратила', 'купив', 'купила', 'здаеться', 'щось', 'приблизно', 'десь', 'близько', 'гроши', 'грошей',
  'find', 'show', 'search', 'how', 'much', 'many', 'all', 'me', 'my', 'the', 'a', 'an', 'in', 'on', 'at', 'for', 'to', 'of', 'with', 'about', 'around', 'approximately',
  'something', 'somewhere', 'some', 'i', 'spent', 'paid', 'bought', 'got', 'money', 'transaction', 'transactions', 'operation', 'operations',
]);

const SPOKEN_NUMBER_WORDS: Record<string, number> = {
  сто: 100,
  двести: 200,
  двисти: 200,
  триста: 300,
  четыреста: 400,
  чотириста: 400,
  пятьсот: 500,
  пятсот: 500,
  шестьсот: 600,
  семьсот: 700,
  восемьсот: 800,
  девятьсот: 900,
  тысяча: 1000,
  тысячи: 1000,
  тысяч: 1000,
  тысячу: 1000,
  тыс: 1000,
  тисяча: 1000,
  тисячи: 1000,
  тисяч: 1000,
  тисячу: 1000,
  полторы: 1500,
  полтора: 1500,
  пивтори: 1500,
  thousand: 1000,
  hundred: 100,
};

const SPOKEN_MULTIPLIERS: Record<string, number> = {
  один: 1, одна: 1, одну: 1, одного: 1, одной: 1, one: 1,
  два: 2, две: 2, дви: 2, двух: 2, двох: 2, two: 2,
  три: 3, трех: 3, трьох: 3, three: 3,
  четыре: 4, чотири: 4, четырех: 4, чотирьох: 4, four: 4,
  пять: 5, пят: 5, пяти: 5, five: 5,
  шесть: 6, шисть: 6, шести: 6, six: 6,
  семь: 7, сим: 7, семи: 7, seven: 7,
  восемь: 8, висим: 8, восьми: 8, eight: 8,
  девять: 9, девят: 9, девяти: 9, nine: 9,
  десять: 10, десят: 10, десяти: 10, ten: 10,
  одиннадцать: 11, twelve: 12, двенадцать: 12,
  тринадцать: 13, четырнадцать: 14, пятнадцать: 15, пятнадцять: 15, пятнадцати: 15,
  шестнадцать: 16, семнадцать: 17, восемнадцать: 18, девятнадцать: 19,
  двадцать: 20, двадцять: 20, двадцати: 20, twenty: 20,
  тридцать: 30, сорок: 40, пятьдесят: 50, шестьдесят: 60, семьдесят: 70, восемьдесят: 80, девяносто: 90,
};

/**
 * Converts spoken numbers in RU/UK/EN into digits:
 * "полторы тысячи" -> "1500", "двух тысяч" -> "2000", "пятнадцать тысяч" -> "15000", "3к" -> "3000".
 */
function expandSpokenNumbers(text: string): string {
  // Replace shorthand like "3к", "1.5k", "15к"
  let out = text.replace(/(?<![\p{L}\p{N}])(\d+(?:[.,]\d+)?)\s*[кk](?![\p{L}\p{N}])/giu, (_, num) => {
    const val = Number(String(num).replace(',', '.'));
    return Number.isFinite(val) ? String(Math.round(val * 1000)) : _;
  });

  // Replace "<digits> тысяч/тысячи/тыс/thousand"
  out = out.replace(
    /(?<![\p{L}\p{N}])(\d+(?:[.,]\d+)?)\s+(?:тысяч[аиу]?|тыс|тисяч[аиу]?|thousand)(?![\p{L}\p{N}])/giu,
    (_, num) => {
      const val = Number(String(num).replace(',', '.'));
      return Number.isFinite(val) ? String(Math.round(val * 1000)) : _;
    }
  );

  // Replace "полторы/полтора тысячи" -> "1500"
  out = out.replace(
    /(?<![\p{L}\p{N}])(?:полторы|полтора|пивтори)\s+(?:тысяч[аиу]?|тыс|тисяч[аиу]?)(?![\p{L}\p{N}])/giu,
    '1500'
  );

  // Replace "<word-number> тысяч/тысячи" (e.g. "двух тысяч" -> "2000", "пятнадцать тысяч" -> "15000")
  const tokens = out.split(/\s+/);
  const rebuilt: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    const next = tokens[i + 1] || '';
    const mult = SPOKEN_MULTIPLIERS[t];
    if (mult !== undefined && /^(?:тысяч[аиу]?|тыс|тисяч[аиу]?|thousand)$/iu.test(next)) {
      rebuilt.push(String(mult * 1000));
      i += 1;
      continue;
    }
    if (mult !== undefined && /^(?:сот|сотни|сотен|hundred)$/iu.test(next)) {
      rebuilt.push(String(mult * 100));
      i += 1;
      continue;
    }
    if (SPOKEN_NUMBER_WORDS[t] !== undefined) {
      rebuilt.push(String(SPOKEN_NUMBER_WORDS[t]));
      continue;
    }
    rebuilt.push(t);
  }

  return rebuilt.join(' ');
}

interface ParsedDescriptiveIntent {
  typeFilter: 'income' | 'expense' | null;
  sizeIntent: 'largest' | 'smallest' | null;
  minAmount: number | null;
  maxAmount: number | null;
  approxAmount: number | null;
  monthPart: 'start' | 'mid' | 'end' | null;
  weekdayFilter: number[] | null; // 0=Sun..6=Sat
  matchedConceptIds: string[];
  residualTokens: string[];
  rawTokens: string[];
}

const WEEKDAY_TRIGGERS: Array<{ regex: RegExp; days: number[] }> = [
  { regex: /(?<![\p{L}\p{N}])(?:выходн\p{L}*|уикенд\p{L}*|вихидн\p{L}*|weekend\p{L}*)(?![\p{L}\p{N}])/iu, days: [0, 6] },
  { regex: /(?<![\p{L}\p{N}])(?:будн\p{L}*|weekday\p{L}*)(?![\p{L}\p{N}])/iu, days: [1, 2, 3, 4, 5] },
  { regex: /(?<![\p{L}\p{N}])(?:понедельник\p{L}*|понедилок|monday)(?![\p{L}\p{N}])/iu, days: [1] },
  { regex: /(?<![\p{L}\p{N}])(?:вторник\p{L}*|вивторок|tuesday)(?![\p{L}\p{N}])/iu, days: [2] },
  { regex: /(?<![\p{L}\p{N}])(?:сред[ауеы]|серед[ауи]|wednesday)(?![\p{L}\p{N}])/iu, days: [3] },
  { regex: /(?<![\p{L}\p{N}])(?:четверг\p{L}*|четвер|thursday)(?![\p{L}\p{N}])/iu, days: [4] },
  { regex: /(?<![\p{L}\p{N}])(?:пятниц\p{L}*|friday)(?![\p{L}\p{N}])/iu, days: [5] },
  { regex: /(?<![\p{L}\p{N}])(?:суббот\p{L}*|субот\p{L}*|saturday)(?![\p{L}\p{N}])/iu, days: [6] },
  { regex: /(?<![\p{L}\p{N}])(?:воскресен\p{L}*|недил\p{L}*|sunday)(?![\p{L}\p{N}])/iu, days: [0] },
];

function parseNumericComparison(token: string): { op: '>' | '>=' | '<' | '<='; value: number } | null {
  const m = token.match(/^(>=|<=|>|<)(\d+(?:[.,]\d+)?)$/);
  if (!m) return null;
  const val = Number(m[2].replace(',', '.'));
  if (!Number.isFinite(val)) return null;
  return { op: m[1] as '>' | '>=' | '<' | '<=', value: val };
}

function parseDescriptiveQuery(rawQuery: string): ParsedDescriptiveIntent {
  const normalizedBase = normalizeSearchText(rawQuery);
  const collapsed = normalizedBase.replace(/(\d)\s+(?=\d{3}(?![\p{L}\p{N}]))/gu, '$1');
  const expanded = expandSpokenNumbers(collapsed);

  let working = expanded;
  let typeFilter: 'income' | 'expense' | null = null;
  let sizeIntent: 'largest' | 'smallest' | null = null;
  let minAmount: number | null = null;
  let maxAmount: number | null = null;
  let approxAmount: number | null = null;
  let monthPart: 'start' | 'mid' | 'end' | null = null;
  let weekdayFilter: number[] | null = null;

  // 1. Range phrases: "от 1000 до 5000", "между 500 и 2000", "between 100 and 500"
  const rangeMatch = working.match(
    /(?<![\p{L}\p{N}])(?:от|вид|from|между|миж|between)\s+(\d+(?:[.,]\d+)?)\s+(?:до|и|та|to|and|-)\s+(\d+(?:[.,]\d+)?)(?![\p{L}\p{N}])/iu
  );
  if (rangeMatch) {
    const a = Number(rangeMatch[1].replace(',', '.'));
    const b = Number(rangeMatch[2].replace(',', '.'));
    if (Number.isFinite(a) && Number.isFinite(b)) {
      minAmount = Math.min(a, b);
      maxAmount = Math.max(a, b);
      working = working.replace(rangeMatch[0], ' ');
    }
  }

  // 2. Approximate amount phrases: "около 2000", "примерно 500", "где-то 2000", "в районе 15000", "about 1000"
  const approxMatch = working.match(
    /(?<![\p{L}\p{N}])(?:около|примерно|приблизительно|где\s*то|где-то|порядка|в\s+районе|приблизно|близько|десь|about|around|roughly|approx)\s+(\d+(?:[.,]\d+)?)(?![\p{L}\p{N}])/iu
  );
  if (approxMatch) {
    const v = Number(approxMatch[1].replace(',', '.'));
    if (Number.isFinite(v) && v > 0) {
      approxAmount = v;
      working = working.replace(approxMatch[0], ' ');
    }
  }

  // 3. Spoken comparisons: "больше 5000", "дороже 2000", "меньше 1000", "дешевле 500", "до 1500", "от 3000"
  const gtMatch = working.match(
    /(?<![\p{L}\p{N}])(?:больше|свыше|дороже|крупнее|выше|бильше|дорожче|over|more\s+than|above|от)\s+(\d+(?:[.,]\d+)?)(?![\p{L}\p{N}])/iu
  );
  if (gtMatch && minAmount === null) {
    const v = Number(gtMatch[1].replace(',', '.'));
    if (Number.isFinite(v)) {
      minAmount = v;
      working = working.replace(gtMatch[0], ' ');
    }
  }

  const ltMatch = working.match(
    /(?<![\p{L}\p{N}])(?:меньше|дешевле|ниже|не\s+больше|не\s+дороже|менше|дешевше|under|less\s+than|below|до)\s+(\d+(?:[.,]\d+)?)(?![\p{L}\p{N}])/iu
  );
  if (ltMatch && maxAmount === null) {
    const v = Number(ltMatch[1].replace(',', '.'));
    if (Number.isFinite(v)) {
      maxAmount = v;
      working = working.replace(ltMatch[0], ' ');
    }
  }

  // 4. Relative size intent: largest / smallest
  if (
    /(?<![\p{L}\p{N}])(?:сам\p{L}*\s+больш\p{L}*|сам\p{L}*\s+крупн\p{L}*|сам\p{L}*\s+дорог\p{L}*|крупн\p{L}*|больш\p{L}*\s+(?:трат|расход|сумм|покуп|доход)|дорог\p{L}*|много\s+денег|найбильш\p{L}*|largest|biggest|highest|expensive|major)(?![\p{L}\p{N}])/iu.test(
      working
    )
  ) {
    sizeIntent = 'largest';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:сам\p{L}*|больш\p{L}*|крупн\p{L}*|дорог\p{L}*|много|найбильш\p{L}*|largest|biggest|highest|expensive|major)(?![\p{L}\p{N}])/giu,
      ' '
    );
  } else if (
    /(?<![\p{L}\p{N}])(?:сам\p{L}*\s+маленьк\p{L}*|сам\p{L}*\s+мелк\p{L}*|сам\p{L}*\s+дешев\p{L}*|мелк\p{L}*|дешев\p{L}*|недорог\p{L}*|копейк\p{L}*|найменш\p{L}*|smallest|cheapest|minor|tiny)(?![\p{L}\p{N}])/iu.test(
      working
    )
  ) {
    sizeIntent = 'smallest';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:сам\p{L}*|маленьк\p{L}*|мелк\p{L}*|дешев\p{L}*|недорог\p{L}*|копейк\p{L}*|найменш\p{L}*|smallest|cheapest|minor|tiny)(?![\p{L}\p{N}])/giu,
      ' '
    );
  }

  // 5. Income vs Expense intent
  const hasIncomeIntent = /(?<![\p{L}\p{N}])(?:доход\p{L}*|дохид\p{L}*|заработ\p{L}*|заробит\p{L}*|получил\p{L}*|пришл\p{L}*\s+деньг|поступлен\p{L}*|надходжен\p{L}*|income\p{L}*|earned|received|revenue)(?![\p{L}\p{N}])/iu.test(
    working
  );
  const hasExpenseIntent = /(?<![\p{L}\p{N}])(?:расход\p{L}*|витрат\p{L}*|трат\p{L}*|потратил\p{L}*|ушл\p{L}*\s+деньг|expense\p{L}*|spending|spent)(?![\p{L}\p{N}])/iu.test(
    working
  );
  if (hasIncomeIntent && !hasExpenseIntent) {
    typeFilter = 'income';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:доход\p{L}*|дохид\p{L}*|заработ\p{L}*|заробит\p{L}*|получил\p{L}*|поступлен\p{L}*|надходжен\p{L}*|income\p{L}*|earned|received|revenue)(?![\p{L}\p{N}])/giu,
      ' '
    );
  } else if (hasExpenseIntent && !hasIncomeIntent) {
    typeFilter = 'expense';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:расход\p{L}*|витрат\p{L}*|трат\p{L}*|потратил\p{L}*|expense\p{L}*|spending|spent)(?![\p{L}\p{N}])/giu,
      ' '
    );
  }

  // 6. Part of month intent
  if (
    /(?<![\p{L}\p{N}])(?:начал\p{L}*\s+месяц\p{L}*|початк\p{L}*\s+мисяц\p{L}*|перв\p{L}*\s+числ\p{L}*|early\s+month|start\s+of\s+month)(?![\p{L}\p{N}])/iu.test(
      working
    )
  ) {
    monthPart = 'start';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:начал\p{L}*|початк\p{L}*|месяц\p{L}*|мисяц\p{L}*|перв\p{L}*|числ\p{L}*|early|start|month)(?![\p{L}\p{N}])/giu,
      ' '
    );
  } else if (
    /(?<![\p{L}\p{N}])(?:середин\p{L}*\s+месяц\p{L}*|середин\p{L}*\s+мисяц\p{L}*|mid\s+month|middle\s+of\s+month)(?![\p{L}\p{N}])/iu.test(
      working
    )
  ) {
    monthPart = 'mid';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:середин\p{L}*|месяц\p{L}*|мисяц\p{L}*|mid|middle|month)(?![\p{L}\p{N}])/giu,
      ' '
    );
  } else if (
    /(?<![\p{L}\p{N}])(?:конц\p{L}*\s+месяц\p{L}*|конец\s+месяц\p{L}*|кинец\p{L}*\s+мисяц\p{L}*|последн\p{L}*\s+дн\p{L}*|end\s+of\s+month|late\s+month)(?![\p{L}\p{N}])/iu.test(
      working
    )
  ) {
    monthPart = 'end';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:конц\p{L}*|конец|кинец\p{L}*|месяц\p{L}*|мисяц\p{L}*|последн\p{L}*|дн\p{L}*|end|late|month)(?![\p{L}\p{N}])/giu,
      ' '
    );
  }

  // 7. Weekday / weekend intent
  for (const wd of WEEKDAY_TRIGGERS) {
    if (wd.regex.test(working)) {
      weekdayFilter = wd.days;
      working = working.replace(wd.regex, ' ');
      break;
    }
  }

  // 8. Tokenize remaining terms and detect semantic concepts
  const rawTokens = expanded.split(/\s+/).filter(Boolean);
  const workingTokens = working.split(/\s+/).filter(Boolean);

  const matchedConceptIds = new Set<string>();
  const residualTokens: string[] = [];

  for (const tok of workingTokens) {
    // Keep explicit operator tokens like ">10000"
    if (parseNumericComparison(tok)) {
      residualTokens.push(tok);
      continue;
    }
    if (CONVERSATIONAL_STOP_WORDS.has(tok)) continue;

    // Check semantic concept match (direct or cross-script phonetic, e.g. "kofe" -> cafe_dining)
    let matchedConcept = false;
    const tokPhonetic = toPhoneticKey(tok);
    for (const group of SEMANTIC_CONCEPTS_INDEXED) {
      const directHit = group.triggers.some(
        (tr) => tok === tr || (tr.length >= 4 && tok.startsWith(tr)) || (tok.length >= 4 && tr.startsWith(tok))
      );
      const phoneticHit =
        !directHit &&
        tokPhonetic.length >= 4 &&
        group.phoneticTriggers.some(
          (tr) => tokPhonetic === tr || (tr.length >= 4 && tokPhonetic.startsWith(tr))
        );
      if (directHit || phoneticHit) {
        matchedConceptIds.add(group.id);
        matchedConcept = true;
      }
    }

    // Keep numeric tokens or words that didn't purely resolve into a concept trigger
    if (/^\d+(?:[.,]\d+)?$/.test(tok) || !matchedConcept) {
      residualTokens.push(tok);
    }
  }

  return {
    typeFilter,
    sizeIntent,
    minAmount,
    maxAmount,
    approxAmount,
    monthPart,
    weekdayFilter,
    matchedConceptIds: Array.from(matchedConceptIds),
    residualTokens,
    rawTokens,
  };
}

interface SearchFields {
  fullText: string;
  words: string[];
  crossScript: CrossScriptIndex;
  origAmount: number;
  displayAmount: number;
  amountUAH: number;
  amountStrings: string[];
  dayOfMonth: number | null;
  dayOfWeek: number | null;
}

const txSearchFieldsCache = new WeakMap<Transaction, { sig: string; fields: SearchFields }>();

function getCachedSearchFields(
  tx: Transaction,
  lang: LangCode,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates,
  contextSig: string
): SearchFields {
  const hit = txSearchFieldsCache.get(tx);
  if (hit && hit.sig === contextSig) {
    return hit.fields;
  }

  const catRu = getCategoryDisplayName(tx.category, 'ru');
  const catUk = getCategoryDisplayName(tx.category, 'uk');
  const catEn = getCategoryDisplayName(tx.category, 'en');
  const { label: catActive } = extractCategoryEmojiAndText(tx.category, lang);

  const origAmount = Math.abs(Number(tx.amount) || 0);
  const amountUAH = txAmountUAH(tx, rates);
  const displayAmount = Math.abs(convertCurrency(amountUAH, 'UAH', displayCurrency, rates));

  const typeHints =
    tx.type === 'income'
      ? 'доход доходы дохід доходи поступление зарплата income plus +'
      : 'расход расходы витрата витрати трата траты покупка expense minus -';

  const currSymbol = getCurrencySymbol(tx.currency);
  const displaySymbol = getCurrencySymbol(displayCurrency);

  // Date variations: YYYY-MM-DD, DD.MM.YYYY, DD.MM
  const dateParts = (tx.date || '').split('-');
  let dayOfMonth: number | null = null;
  let dayOfWeek: number | null = null;
  if (dateParts.length === 3) {
    const y = Number(dateParts[0]);
    const m = Number(dateParts[1]);
    const d = Number(dateParts[2]);
    if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
      dayOfMonth = d;
      dayOfWeek = new Date(y, m - 1, d).getDay();
    }
  }

  const dateAliases =
    dateParts.length === 3
      ? `${tx.date} ${dateParts[2]}.${dateParts[1]}.${dateParts[0]} ${dateParts[2]}.${dateParts[1]}`
      : tx.date || '';

  const amountStrings = [
    String(Math.round(origAmount)),
    origAmount.toFixed(2).replace(/\.00$/, ''),
    String(Math.round(displayAmount)),
    displayAmount.toFixed(2).replace(/\.00$/, ''),
  ];

  const rawCombined = [
    tx.title || '',
    tx.utilityService || '',
    tx.category || '',
    catActive,
    catRu,
    catUk,
    catEn,
    tx.currency,
    currSymbol,
    displayCurrency,
    displaySymbol,
    typeHints,
    dateAliases,
    ...amountStrings,
  ].join(' ');

  const fullText = normalizeSearchText(rawCombined);
  const words = fullText
    .split(/[\s.,/+\-]+/)
    .map((w) => w.trim())
    .filter(Boolean);
  const crossScript = buildCrossScriptIndex(rawCombined);

  const fields: SearchFields = {
    fullText,
    words,
    crossScript,
    origAmount,
    displayAmount,
    amountUAH,
    amountStrings,
    dayOfMonth,
    dayOfWeek,
  };
  txSearchFieldsCache.set(tx, { sig: contextSig, fields });
  return fields;
}

function txMatchesConcept(
  tx: Transaction,
  fields: SearchFields,
  conceptId: string
): boolean {
  const group = SEMANTIC_CONCEPTS_INDEXED.find((g) => g.id === conceptId);
  if (!group) return false;
  if (conceptId === 'income_work' && tx.type === 'income') return true;
  return group.targetTerms.some(
    (term) =>
      fields.fullText.includes(term) ||
      fields.words.some((w) => tokenMatchesWord(term, w))
  );
}

function tokenMatchesFields(
  token: string,
  tokenVariants: QueryTokenVariants,
  fields: SearchFields
): boolean {
  const cmp = parseNumericComparison(token);
  if (cmp) {
    const check = (n: number) => {
      if (cmp.op === '>') return n > cmp.value;
      if (cmp.op === '>=') return n >= cmp.value;
      if (cmp.op === '<') return n < cmp.value;
      return n <= cmp.value;
    };
    return check(fields.origAmount) || check(fields.displayAmount);
  }

  const cleanNum = token.replace(',', '.');
  if (/^\d+(?:\.\d+)?$/.test(cleanNum)) {
    if (fields.amountStrings.some((s) => s.includes(cleanNum))) return true;
    if (fields.fullText.includes(cleanNum)) return true;
    return false;
  }

  if (fields.fullText.includes(token)) return true;
  if (fields.words.some((word) => tokenMatchesWord(token, word))) return true;
  return tokenMatchesCrossScriptIndex(tokenVariants, fields.crossScript);
}

// 1-slot query result cache so App.tsx (Hero totals) and OperationsTab.tsx (list view)
// never run the exact same search twice on the same keystroke.
let lastSearchCache: {
  transactions: Transaction[];
  rawQuery: string;
  lang: LangCode;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  result: Transaction[];
} | null = null;

/**
 * Filters transactions (already scoped to the active calendar period) using BOTH:
 * 1) Precise multi-token, cross-script (Cyrillic <-> Latin), phonetic, keyboard-layout, typo-tolerant & numeric search;
 * 2) Descriptive / conversational voice search ("что-то вкусное поесть", "на машину",
 *    "самый большой расход", "примерно две тысячи", "в начале месяца", "на выходных").
 */
export function filterTransactionsBySearch(
  transactions: Transaction[],
  rawQuery: string,
  lang: LangCode,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates
): Transaction[] {
  const normalized = normalizeSearchText(rawQuery);
  if (!normalized) return transactions;

  if (
    lastSearchCache &&
    lastSearchCache.transactions === transactions &&
    lastSearchCache.rawQuery === rawQuery &&
    lastSearchCache.lang === lang &&
    lastSearchCache.displayCurrency === displayCurrency &&
    lastSearchCache.rates === rates
  ) {
    return lastSearchCache.result;
  }

  const contextSig = `${lang}|${displayCurrency}|${rates.USD}|${rates.EUR}|${rates.RUB}`;
  const intent = parseDescriptiveQuery(rawQuery);
  const residualPairs = intent.residualTokens.map((tok) => ({
    tok,
    variants: buildQueryTokenVariants(tok),
  }));

  // Sub-millisecond MiniSearch inverted-index prefilter for standard keyword/cross-script queries on large datasets.
  // Skips prefiltering when semantic concepts or pure numeric/date/size intents require scanning the full period pool.
  let scanTransactions = transactions;
  if (
    transactions.length >= 40 &&
    intent.matchedConceptIds.length === 0 &&
    intent.residualTokens.length > 0 &&
    !intent.sizeIntent
  ) {
    const candidates = queryMiniSearchCandidates(
      transactions,
      contextSig,
      (tx) => getCachedSearchFields(tx, lang, displayCurrency, rates, contextSig).fullText,
      intent.residualTokens
    );
    if (candidates && candidates.length > 0) {
      scanTransactions = candidates;
    }
  }

  const prepared = scanTransactions.map((tx) => ({
    tx,
    fields: getCachedSearchFields(tx, lang, displayCurrency, rates, contextSig),
  }));

  // Step 1: Apply explicit structured intents (type, range, approx amount, monthPart, weekday)
  let pool = prepared.filter(({ tx, fields }) => {
    if (intent.typeFilter && tx.type !== intent.typeFilter) return false;

    if (intent.minAmount !== null) {
      const ok = fields.origAmount >= intent.minAmount || fields.displayAmount >= intent.minAmount;
      if (!ok) return false;
    }
    if (intent.maxAmount !== null) {
      const ok = fields.origAmount <= intent.maxAmount || fields.displayAmount <= intent.maxAmount;
      if (!ok) return false;
    }
    if (intent.approxAmount !== null) {
      const lo = intent.approxAmount * 0.65;
      const hi = intent.approxAmount * 1.35;
      const ok =
        (fields.origAmount >= lo && fields.origAmount <= hi) ||
        (fields.displayAmount >= lo && fields.displayAmount <= hi);
      if (!ok) return false;
    }
    if (intent.monthPart && fields.dayOfMonth !== null) {
      if (intent.monthPart === 'start' && fields.dayOfMonth > 10) return false;
      if (intent.monthPart === 'mid' && (fields.dayOfMonth < 11 || fields.dayOfMonth > 20)) return false;
      if (intent.monthPart === 'end' && fields.dayOfMonth < 21) return false;
    }
    if (intent.weekdayFilter && fields.dayOfWeek !== null) {
      if (!intent.weekdayFilter.includes(fields.dayOfWeek)) return false;
    }

    return true;
  });

  // Step 2: Apply semantic concepts + residual keyword tokens
  const hasConcepts = intent.matchedConceptIds.length > 0;
  const hasResiduals = intent.residualTokens.length > 0;

  // Step 1b: If the user typed specific store/brand/keyword terms (e.g. "silpo", "okko", "спотифай"),
  // prefer direct/cross-script matches over broad semantic concept expansion so "silpo" returns
  // ONLY Silpo records instead of every grocery receipt. Conversational queries with no direct
  // hit (e.g. "на машину", "поесть вкусного") seamlessly fall through to semantic concepts below.
  const meaningfulTokens = intent.rawTokens.filter(
    (t) =>
      !CONVERSATIONAL_STOP_WORDS.has(t) &&
      !/^\d+(?:[.,]\d+)?$/.test(t) &&
      !parseNumericComparison(t)
  );
  if (
    hasConcepts &&
    !hasResiduals &&
    meaningfulTokens.length > 0 &&
    intent.minAmount === null &&
    intent.maxAmount === null &&
    intent.approxAmount === null &&
    !intent.sizeIntent &&
    !intent.monthPart &&
    !intent.weekdayFilter
  ) {
    const directPairs = meaningfulTokens.map((tok) => ({
      tok,
      variants: buildQueryTokenVariants(tok),
    }));
    const directMatches = pool.filter(({ fields }) =>
      directPairs.every(({ tok, variants }) => tokenMatchesFields(tok, variants, fields))
    );
    if (directMatches.length > 0) {
      const result = directMatches.map((p) => p.tx);
      lastSearchCache = { transactions, rawQuery, lang, displayCurrency, rates, result };
      return result;
    }
  }

  if (hasConcepts || hasResiduals) {
    // First try strict match: matches at least one detected concept (if any) AND all residual tokens
    const strictMatches = pool.filter(({ tx, fields }) => {
      const conceptOk =
        !hasConcepts ||
        intent.matchedConceptIds.some((cid) => txMatchesConcept(tx, fields, cid));
      const residualsOk =
        !hasResiduals ||
        residualPairs.every(({ tok, variants }) => tokenMatchesFields(tok, variants, fields));
      return conceptOk && residualsOk;
    });

    if (strictMatches.length > 0) {
      pool = strictMatches;
    } else if (hasConcepts && hasResiduals) {
      // Soft descriptive fallback: in natural voice queries a user may add extra descriptive
      // words not present verbatim in the title — keep concept matches and rank by residual overlap
      const conceptOnly = pool
        .filter(({ tx, fields }) =>
          intent.matchedConceptIds.some((cid) => txMatchesConcept(tx, fields, cid))
        )
        .map((item) => {
          const residualHits = residualPairs.reduce(
            (acc, { tok, variants }) => acc + (tokenMatchesFields(tok, variants, item.fields) ? 1 : 0),
            0
          );
          return { item, score: 10 + residualHits };
        })
        .sort((a, b) => b.score - a.score);

      if (conceptOnly.length > 0) {
        pool = conceptOnly.map((x) => x.item);
      } else {
        pool = [];
      }
    } else if (residualPairs.length >= 2) {
      // Multi-word descriptive fallback without explicit concept: score partial word matches
      const scored = pool
        .map((item) => {
          const hits = residualPairs.reduce(
            (acc, { tok, variants }) => acc + (tokenMatchesFields(tok, variants, item.fields) ? 1 : 0),
            0
          );
          return { item, hits };
        })
        .filter((x) => x.hits > 0)
        .sort((a, b) => b.hits - a.hits);

      const minRequired = Math.ceil(residualPairs.length * 0.5);
      pool = scored.filter((x) => x.hits >= minRequired).map((x) => x.item);
    } else {
      pool = [];
    }
  }

  // Step 3: Apply relative size intent ("самый большой расход" / "мелкие траты")
  if (intent.sizeIntent && pool.length > 1) {
    const sorted = [...pool].sort((a, b) =>
      intent.sizeIntent === 'largest'
        ? b.fields.amountUAH - a.fields.amountUAH
        : a.fields.amountUAH - b.fields.amountUAH
    );
    const keepCount = Math.max(1, Math.min(2, Math.ceil(sorted.length * 0.35)));
    pool = sorted.slice(0, keepCount);
  }

  const result = pool.map((p) => p.tx);
  lastSearchCache = {
    transactions,
    rawQuery,
    lang,
    displayCurrency,
    rates,
    result,
  };
  return result;
}
