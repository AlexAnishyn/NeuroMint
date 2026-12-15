import { INCOME_CATEGORIES } from '../data/constants';
import type { CurrencyCode, ExchangeRates, TxType, VoiceDraftItem } from '../types';
import { toUAH } from './currency';

export interface VoiceParseOptions {
  defaultCurrency: CurrencyCode;
  activeYear: number;
  activeMonth: number; // 0..11
  rates: ExchangeRates;
  now?: Date;
}

const MONTH_STEMS_ALL: Array<[string, number]> = [
  ['январ', 0], ['січ', 0], ['january', 0], ['jan', 0],
  ['феврал', 1], ['лют', 1], ['february', 1], ['feb', 1],
  ['март', 2], ['берез', 2], ['march', 2], ['mar', 2],
  ['апрел', 3], ['квіт', 3], ['april', 3], ['apr', 3],
  ['май', 4], ['мая', 4], ['мае', 4], ['маю', 4], ['трав', 4], ['may', 4],
  ['июн', 5], ['черв', 5], ['june', 5], ['jun', 5],
  ['июл', 6], ['лип', 6], ['july', 6], ['jul', 6],
  ['август', 7], ['серп', 7], ['august', 7], ['aug', 7],
  ['сентябр', 8], ['верес', 8], ['september', 8], ['sept', 8], ['sep', 8],
  ['октябр', 9], ['жовт', 9], ['october', 9], ['oct', 9],
  ['ноябр', 10], ['листопад', 10], ['november', 10], ['nov', 10],
  ['декабр', 11], ['груд', 11], ['december', 11], ['dec', 11],
];

export function resolveMonthIndex(word: string): number {
  const lower = String(word || '').toLowerCase().trim();
  if (!lower) return -1;
  for (let i = 0; i < MONTH_STEMS_ALL.length; i++) {
    if (lower.startsWith(MONTH_STEMS_ALL[i][0])) return MONTH_STEMS_ALL[i][1];
  }
  return -1;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isoInMonth(year: number, month0: number, day: number): string {
  const dim = new Date(year, month0 + 1, 0).getDate();
  const d = Math.min(Math.max(1, day || 1), dim);
  return `${year}-${pad2(month0 + 1)}-${pad2(d)}`;
}

/**
 * Converts spoken years (Russian, Ukrainian, English) like:
 * "две тысячи двадцать пятого года", "дві тисячі двадцять шостого року",
 * "двадцать шестого года", "two thousand twenty five", "twenty twenty six"
 * into 4-digit year numbers so date extraction captures them reliably.
 */
function convertSpokenYears(rawText: string): string {
  let s = ' ' + (rawText || '') + ' ';

  const unitYearMap: Record<string, number> = {
    'первого': 1, 'первый': 1, 'первом': 1, 'першого': 1, 'перший': 1, 'один': 1, 'one': 1,
    'второго': 2, 'второй': 2, 'втором': 2, 'другого': 2, 'другий': 2, 'два': 2, 'two': 2,
    'третьего': 3, 'третий': 3, 'третьем': 3, 'третього': 3, 'третій': 3, 'три': 3, 'three': 3,
    'четвертого': 4, 'четвёртого': 4, 'четвертый': 4, 'четвертом': 4, 'четвертий': 4, 'четыре': 4, 'чотири': 4, 'four': 4,
    'пятого': 5, 'пятый': 5, 'пятом': 5, "п'ятого": 5, "п'ятий": 5, 'пять': 5, "п'ять": 5, 'five': 5,
    'шестого': 6, 'шестой': 6, 'шестом': 6, 'шостого': 6, 'шостий': 6, 'шесть': 6, 'шість': 6, 'six': 6,
    'седьмого': 7, 'седьмой': 7, 'седьмом': 7, 'сьомого': 7, 'сьомий': 7, 'семь': 7, 'сім': 7, 'seven': 7,
    'восьмого': 8, 'восьмой': 8, 'восьмом': 8, 'восьмий': 8, 'восемь': 8, 'вісім': 8, 'eight': 8,
    'девятого': 9, 'девятый': 9, 'девятом': 9, "дев'ятого": 9, "дев'ятий": 9, 'девять': 9, "дев'ять": 9, 'nine': 9,
  };

  const exactSub100YearMap: Record<string, number> = {
    'девятнадцатого': 19, 'девятнадцатый': 19, "дев'ятнадцятого": 19, 'nineteen': 19,
    'двадцатого': 20, 'двадцатый': 20, 'двадцатом': 20, 'двадцятого': 20, 'двадцятий': 20, 'twenty': 20,
    'тридцатого': 30, 'тридцатый': 30, 'тридцатом': 30, 'тридцятого': 30, 'тридцятий': 30, 'thirty': 30,
  };

  // "две тысячи двадцать пятого [года]" / "дві тисячі двадцять шостого [року]" / "2 тысячи 25 года"
  s = s.replace(
    /(^|[^а-яёіїєґa-z\d'])(?:(?:две|дві|2)\s+тысяч[иа]?|(?:две|дві|2)\s+тисяч[іа]?|two\s+thousand(?:\s+and)?)\s+(двадцать|двадцять|тридцать|тридцять|twenty|thirty)\s+([а-яёіїєґa-z']+)(?=\s*(?:года|год|году|року|році|р\.?|г\.?|$|[,.;]|\s))/gi,
    (match, p1, tensW, unitW) => {
      const tLow = tensW.toLowerCase();
      const tens = tLow.startsWith('тр') || tLow === 'thirty' ? 30 : 20;
      const uNorm = unitW.toLowerCase().replace('ё', 'е');
      if (unitYearMap[uNorm] !== undefined) {
        return `${p1}${2000 + tens + unitYearMap[uNorm]}`;
      }
      return match;
    }
  );

  // "две тысячи двадцатого [года]" / "две тысячи девятнадцатого [года]"
  s = s.replace(
    /(^|[^а-яёіїєґa-z\d'])(?:(?:две|дві|2)\s+тысяч[иа]?|(?:две|дві|2)\s+тисяч[іа]?|two\s+thousand(?:\s+and)?)\s+([а-яёіїєґa-z']+)(?=\s*(?:года|год|году|року|році|р\.?|г\.?|$|[,.;]|\s))/gi,
    (match, p1, w) => {
      const norm = w.toLowerCase().replace('ё', 'е');
      if (exactSub100YearMap[norm] !== undefined) {
        return `${p1}${2000 + exactSub100YearMap[norm]}`;
      }
      return match;
    }
  );

  // "две тысячи 25 [года]"
  s = s.replace(
    /(^|[^а-яёіїєґa-z\d'])(?:(?:две|дві|2)\s+(?:тысяч[иа]?|тисяч[іа]?)|two\s+thousand(?:\s+and)?)\s+(\d{2})(?=\s*(?:года|год|году|року|році|р\.?|г\.?|$|[,.;]|\s))/gi,
    (_, p1, yy) => `${p1}${2000 + parseInt(yy, 10)}`
  );

  // "twenty twenty five" / "twenty twenty-six"
  s = s.replace(
    /\btwenty[\s-]+(twenty|thirty)[\s-]+(one|two|three|four|five|six|seven|eight|nine)\b/gi,
    (_, tW, uW) => {
      const tens = tW.toLowerCase() === 'thirty' ? 30 : 20;
      const u = unitYearMap[uW.toLowerCase()] || 0;
      return String(2000 + tens + u);
    }
  );

  // Short spoken year followed explicitly by "года/году/року": "двадцать пятого года" -> "2025 года"
  s = s.replace(
    /(^|[^а-яёіїєґa-z\d'])(двадцать|двадцять|тридцать|тридцять)\s+([а-яёіїєґ']+)(?=\s+(?:года|год|году|року|році|р\.?|г\.?)(?=[^а-яёіїєґa-z]|$))/gi,
    (match, p1, tensW, unitW) => {
      const tens = tensW.toLowerCase().startsWith('тр') ? 30 : 20;
      const uNorm = unitW.toLowerCase().replace('ё', 'е');
      if (unitYearMap[uNorm] !== undefined) {
        return `${p1}${2000 + tens + unitYearMap[uNorm]}`;
      }
      return match;
    }
  );

  return s.replace(/\s{2,}/g, ' ').trim();
}

function convertOrdinalDaysForDates(rawText: string): string {
  let s = ' ' + convertSpokenYears(rawText) + ' ';
  const tensMap: Record<string, number> = {
    'двадцать': 20, 'двадцять': 20, 'twenty': 20,
    'тридцать': 30, 'тридцять': 30, 'thirty': 30,
  };
  const ordUnits: Record<string, number> = {
    'первого': 1, 'первое': 1, 'першого': 1, 'перше': 1, 'first': 1,
    'второго': 2, 'второе': 2, 'другого': 2, 'друге': 2, 'second': 2,
    'третьего': 3, 'третье': 3, 'третього': 3, 'третє': 3, 'third': 3,
    'четвертого': 4, 'четвертое': 4, 'четверте': 4, 'fourth': 4,
    'пятого': 5, 'пятое': 5, "п'ятого": 5, "п'яте": 5, 'fifth': 5,
    'шестого': 6, 'шестое': 6, 'шостого': 6, 'шосте': 6, 'sixth': 6,
    'седьмого': 7, 'седьмое': 7, 'сьомого': 7, 'сьоме': 7, 'seventh': 7,
    'восьмого': 8, 'восьмое': 8, 'восьме': 8, 'eighth': 8,
    'девятого': 9, 'девятое': 9, "дев'ятого": 9, "дев'яте": 9, 'ninth': 9,
  };

  s = s.replace(
    /(^|[^а-яёіїєґa-z'])(двадцать|двадцять|тридцать|тридцять|twenty|thirty)[\s-]+([а-яёіїєґa-z']+)(?=[^а-яёіїєґa-z']|$)/gi,
    (m, p1, tW, uW) => {
      const normU = uW.toLowerCase().replace('ё', 'е');
      if (ordUnits[normU] !== undefined) {
        return `${p1}${tensMap[tW.toLowerCase()] + ordUnits[normU]}`;
      }
      return m;
    }
  );

  const singleOrds: Array<[RegExp, string]> = [
    [/тридцат(?:ого|ое|ый|ая|ом)|тридцят(?:ого|е)|thirtieth/gi, '30'],
    [/двадцат(?:ого|ое|ый|ая|ом)|двадцят(?:ого|е)|twentieth/gi, '20'],
    [/девятнадцат(?:ого|ое)|дев'ятнадцят(?:ого|е)|nineteenth/gi, '19'],
    [/восемнадцат(?:ого|ое)|вісімнадцят(?:ого|е)|eighteenth/gi, '18'],
    [/семнадцат(?:ого|ое)|сімнадцят(?:ого|е)|seventeenth/gi, '17'],
    [/шестнадцат(?:ого|ое)|шістнадцят(?:ого|е)|sixteenth/gi, '16'],
    [/пятнадцат(?:ого|ое)|п'ятнадцят(?:ого|е)|fifteenth/gi, '15'],
    [/четырнадцат(?:ого|ое)|чотирнадцят(?:ого|е)|fourteenth/gi, '14'],
    [/тринадцат(?:ого|ое)|тринадцят(?:ого|е)|thirteenth/gi, '13'],
    [/двенадцат(?:ого|ое)|дванадцят(?:ого|е)|twelfth/gi, '12'],
    [/одиннадцат(?:ого|ое)|одинадцят(?:ого|е)|eleventh/gi, '11'],
    [/десят(?:ого|ое|е)|tenth/gi, '10'],
    [/девят(?:ого|ое)|дев'ят(?:ого|е)|ninth/gi, '9'],
    [/восьм(?:ого|ое|е)|eighth/gi, '8'],
    [/седьм(?:ого|ое)|сьом(?:ого|е)|seventh/gi, '7'],
    [/шест(?:ого|ое)|шост(?:ого|е)|sixth/gi, '6'],
    [/пят(?:ого|ое)|п'ят(?:ого|е)|fifth/gi, '5'],
    [/четв[её]рт(?:ого|ое|е)|fourth/gi, '4'],
    [/трет(?:ьего|ье|ього|є)|third/gi, '3'],
    [/втор(?:ого|ое)|друг(?:ого|е)|second/gi, '2'],
    [/перв(?:ого|ое)|перш(?:ого|е)|first/gi, '1'],
  ];

  singleOrds.forEach(([rgx, val]) => {
    s = s.replace(new RegExp(`(^|[^а-яёіїєґa-z'])(?:${rgx.source})(?=[^а-яёіїєґa-z']|$)`, 'gi'), `$1${val}`);
  });

  // Cardinal words directly before month names ("пять ноября", "тридцать один декабря")
  const cardDayBeforeMonth: Record<string, number> = {
    'один': 1, 'одно': 1, 'два': 2, 'три': 3, 'четыре': 4, 'чотири': 4, 'пять': 5, "п'ять": 5,
    'шесть': 6, 'шість': 6, 'семь': 7, 'сім': 7, 'восемь': 8, 'вісім': 8, 'девять': 9, "дев'ять": 9,
    'десять': 10, 'одиннадцать': 11, 'двенадцать': 12, 'тринадцать': 13, 'четырнадцать': 14,
    'пятнадцать': 15, 'шестнадцать': 16, 'семнадцать': 17, 'восемнадцать': 18, 'девятнадцать': 19,
    'двадцать': 20, 'двадцять': 20, 'тридцать': 30, 'тридцять': 30,
  };
  const monthLookahead = '(?=\\s+(?:числ|январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр|січн|лют|берез|квіт|трав|черв|лип|серп|верес|жовт|листопад|груд))';
  s = s.replace(new RegExp(`(^|[^а-яёіїєґa-z'])(двадцать|двадцять|тридцать|тридцять)\\s+([а-яёіїєґ']+)${monthLookahead}`, 'gi'), (m, p1, tW, uW) => {
    const tVal = cardDayBeforeMonth[tW.toLowerCase()];
    const uVal = cardDayBeforeMonth[uW.toLowerCase()];
    if (tVal && uVal && uVal < 10) return `${p1}${tVal + uVal}`;
    return m;
  });
  s = s.replace(new RegExp(`(^|[^а-яёіїєґa-z'])([а-яёіїєґ']+)${monthLookahead}`, 'gi'), (m, p1, w) => {
    const val = cardDayBeforeMonth[w.toLowerCase()];
    return val ? `${p1}${val}` : m;
  });

  s = s.replace(
    /(\d+)\s*[-–]?\s*(?:го|ое|ого|ому|е|й|я)(?=\s+(?:числ|январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр|січн|лют|берез|квіт|трав|черв|лип|серп|верес|жовт|листопад|груд))/gi,
    '$1'
  );
  s = s.replace(/(\d+)(?:st|nd|rd|th)\b/gi, '$1');
  return s.replace(/\s{2,}/g, ' ').trim();
}

function extractDatesToRegistry(
  text: string,
  dateRegistry: Array<{ code: string; iso: string }>,
  activeYear: number,
  activeMonth: number,
  now: Date
): string {
  let s = ' ' + convertOrdinalDaysForDates(text) + ' ';

  const putDate = (y: number | string, m0: number | string, d: number | string) => {
    let year = parseInt(String(y), 10);
    if (year < 100) year = 2000 + year;
    if (isNaN(year) || year < 2015 || year > 2045) year = activeYear;
    const month = Math.max(0, Math.min(11, parseInt(String(m0), 10)));
    const dim = new Date(year, month + 1, 0).getDate();
    const day = Math.max(1, Math.min(dim, parseInt(String(d), 10)));
    const iso = `${year}-${pad2(month + 1)}-${pad2(day)}`;
    const code = `@@DT${String.fromCharCode(65 + Math.floor(dateRegistry.length / 26))}${String.fromCharCode(65 + (dateRegistry.length % 26))}@@`;
    dateRegistry.push({ code, iso });
    return ` ${code} `;
  };

  // Relative dates: today, yesterday, day before yesterday, tomorrow, N days ago, a week ago
  s = s.replace(/(^|[^а-яёіїєґa-z])(сегодня|сьогодні|today)(?=[^а-яёіїєґa-z]|$)/gi, (_, p1) =>
    p1 + putDate(now.getFullYear(), now.getMonth(), now.getDate())
  );
  s = s.replace(/(^|[^а-яёіїєґa-z])(позавчера|позавчора)(?=[^а-яёіїєґa-z]|$)/gi, (_, p1) => {
    const d2 = new Date(now.getTime() - 2 * 86400000);
    return p1 + putDate(d2.getFullYear(), d2.getMonth(), d2.getDate());
  });
  s = s.replace(/(^|[^а-яёіїєґa-z])(вчера|вчора|yesterday)(?=[^а-яёіїєґa-z]|$)/gi, (_, p1) => {
    const yest = new Date(now.getTime() - 86400000);
    return p1 + putDate(yest.getFullYear(), yest.getMonth(), yest.getDate());
  });
  s = s.replace(/(^|[^а-яёіїєґa-z])(завтра|tomorrow)(?=[^а-яёіїєґa-z]|$)/gi, (_, p1) => {
    const tom = new Date(now.getTime() + 86400000);
    return p1 + putDate(tom.getFullYear(), tom.getMonth(), tom.getDate());
  });
  s = s.replace(/(^|[^а-яёіїєґa-z\d])(\d{1,2})\s+(?:дня|дней|дні|днів|days?)\s+(?:назад|тому|ago)(?=[^а-яёіїєґa-z]|$)/gi, (_, p1, nStr) => {
    const dt = new Date(now.getTime() - parseInt(nStr, 10) * 86400000);
    return p1 + putDate(dt.getFullYear(), dt.getMonth(), dt.getDate());
  });
  s = s.replace(/(^|[^а-яёіїєґa-z])(?:неделю\s+назад|тиждень\s+тому|a\s+week\s+ago)(?=[^а-яёіїєґa-z]|$)/gi, (_, p1) => {
    const dt = new Date(now.getTime() - 7 * 86400000);
    return p1 + putDate(dt.getFullYear(), dt.getMonth(), dt.getDate());
  });

  // ISO YYYY-MM-DD
  s = s.replace(/(^|[^\d])(\d{4})-(\d{1,2})-(\d{1,2})(?=[^\d]|$)/g, (_, p1, y, m, d) =>
    p1 + putDate(y, parseInt(m, 10) - 1, d)
  );

  // DD.MM.YYYY / DD/MM/YYYY / DD-MM-YYYY (with 2- or 4-digit year)
  s = s.replace(
    /(^|[^\d])(\d{1,2})[./\-](\d{1,2})[./\-](\d{2,4})(?:\s*(?:года|год|году|року|р\.?|г\.?))?(?=[^\d]|$)/gi,
    (_, p1, d, m, y) => p1 + putDate(y, parseInt(m, 10) - 1, d)
  );

  // D <month> [YYYY] (RU + UK)
  const slavicMonths =
    'январ[яеюь]|феврал[яеюь]|март[аеу]?|апрел[яеюь]|ма[яеюй]|июн[яеюь]|июл[яеюь]|август[аеу]?|сентябр[яеюь]|октябр[яеюь]|ноябр[яеюь]|декабр[яеюь]|січн[яі]|січень|лют(?:ого|ому|ий)|березн[яі]|березень|квітн[яі]|квітень|травн[яі]|травень|червн[яі]|червень|липн[яі]|липень|серпн[яі]|серпень|вересн[яі]|вересень|жовтн[яі]|жовтень|листопад[аі]?|грудн[яі]|грудень';

  s = s.replace(
    new RegExp(
      `(^|[^а-яёіїєґa-z\\d])(\\d{1,2})\\s+(?:числ[аоу]\\s+)?(${slavicMonths})(?:\\s*,?\\s*(?:в\\s+|у\\s+)?(\\d{4}|\\d{2})(?:\\s*(?:года|год|году|року|році|р\\.?|г\\.?))?)?(?=[^а-яёіїєґa-z\\d]|$)`,
      'gi'
    ),
    (match, p1, d, mWord, yOpt) => {
      const mIdx = resolveMonthIndex(mWord);
      if (mIdx < 0) return match;
      let yVal = activeYear;
      if (yOpt) {
        const parsedY = parseInt(yOpt, 10);
        // Only accept 2-digit year if it looks like 19..40 or explicitly had year suffix; otherwise 4-digit 2015..2045
        if (parsedY >= 2015 && parsedY <= 2045) yVal = parsedY;
        else if (parsedY >= 15 && parsedY <= 45) yVal = 2000 + parsedY;
        else return p1 + putDate(activeYear, mIdx, d) + ' ' + yOpt;
      }
      return p1 + putDate(yVal, mIdx, d);
    }
  );

  // EN months: "December 1, 2026" or "1st of December 2026"
  const enMonthsPattern =
    'january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec';
  s = s.replace(
    new RegExp(`\\b(${enMonthsPattern})\\s+(\\d{1,2})(?:\\s*,?\\s*(\\d{4}|\\d{2}))?\\b`, 'gi'),
    (_, mW, d, yOpt) => putDate(yOpt || activeYear, resolveMonthIndex(mW), d)
  );
  s = s.replace(
    new RegExp(`\\b(\\d{1,2})\\s+(?:of\\s+)?(${enMonthsPattern})(?:\\s*,?\\s*(\\d{4}|\\d{2}))?\\b`, 'gi'),
    (_, d, mW, yOpt) => putDate(yOpt || activeYear, resolveMonthIndex(mW), d)
  );

  // Month + explicit year without day: "в августе 2025 года" / "август 2025" / "за ноябрь 2026"
  s = s.replace(
    new RegExp(
      `(^|[^а-яёіїєґa-z\\d])(?:(?:в|во|у|за)\\s+)?(${slavicMonths})\\s+(\\d{4})(?:\\s*(?:года|год|году|року|році|р\\.?|г\\.?))?(?=[^а-яёіїєґa-z\\d]|$)`,
      'gi'
    ),
    (match, p1, mWord, yStr) => {
      const mIdx = resolveMonthIndex(mWord);
      const yNum = parseInt(yStr, 10);
      if (mIdx < 0 || yNum < 2015 || yNum > 2045) return match;
      return p1 + putDate(yNum, mIdx, 1);
    }
  );

  // "15 числа" / "за 15 число"
  s = s.replace(
    /(^|[^а-яёіїєґa-z\d])(?:(?:за|от|на)\s+)?(\d{1,2})\s+числ[аоу](?=[^а-яёіїєґa-z]|$)/gi,
    (match, p1, d) => {
      const dayNum = parseInt(d, 10);
      if (dayNum >= 1 && dayNum <= 31) return p1 + putDate(activeYear, activeMonth, dayNum);
      return match;
    }
  );

  return s.replace(/\s{2,}/g, ' ').trim();
}

function convertSpokenWordsToNumbers(rawText: string): string {
  let s = ' ' + (rawText || '') + ' ';

  // Fractional spoken idioms ("полторы тысячи", "две с половиной тысячи", "3,5 тысячи", "3 с половиной тысячи")
  s = s.replace(/(^|[^а-яёіїєґa-z])полтор[ыа]\s+(?:тысяч[иау]?|тисяч[іау]?|тыс\.?|тис\.?)(?=[^а-яёіїєґa-z]|$)/gi, '$11500');
  s = s.replace(/(^|[^а-яёіїєґa-z])полтор[аы](?=[^а-яёіїєґa-z]|$)/gi, '$11.5');
  s = s.replace(/(^|[^а-яёіїєґa-z])(две|два|дві|три|четыре|чотири|пять|п'ять|шесть|шість|семь|сім|восемь|вісім|девять|дев'ять|десять)\s+с\s+половин[оа]й\s+(?:тысяч[иау]?|тисяч[іау]?|тыс\.?|тис\.?)(?=[^а-яёіїєґa-z]|$)/gi, (_, p1, w) => {
    const map: Record<string, number> = {
      'два': 2, 'две': 2, 'дві': 2, 'три': 3, 'четыре': 4, 'чотири': 4,
      'пять': 5, "п'ять": 5, 'шесть': 6, 'шість': 6, 'семь': 7, 'сім': 7,
      'восемь': 8, 'вісім': 8, 'девять': 9, "дев'ять": 9, 'десять': 10,
    };
    return `${p1}${(map[w.toLowerCase()] || 1) * 1000 + 500}`;
  });
  s = s.replace(/(\d+)\s+с\s+половин[оа]й\s+(?:тысяч[иау]?|тисяч[іау]?|тыс\.?|тис\.?)(?=[^а-яёіїєґa-z]|$)/gi, (_, n) =>
    String(parseInt(n, 10) * 1000 + 500)
  );
  s = s.replace(/(\d+)\s+с\s+половин[оа]й(?=[^а-яёіїєґa-z]|$)/gi, '$1.5');
  // Decimal + thousands: "3,5 тысячи" / "2.5 тыс" -> "3500" / "2500"
  s = s.replace(/(\d+)[.,](\d{1,2})\s*(?:тысяч[иау]?|тисяч[іау]?|тыс\.?|тис\.?|thousand)(?=[^а-яёіїєґa-z]|$)/gi, (_, whole, frac) => {
    const val = parseFloat(`${whole}.${frac}`) * 1000;
    return String(Math.round(val));
  });
  // Decimal + millions: "1,5 миллиона" -> "1500000"
  s = s.replace(/(\d+)[.,](\d{1,2})\s*(?:миллион[а-яё]*|мільйон[а-яёіїєґ]*|млн\.?|million)(?=[^а-яёіїєґa-z]|$)/gi, (_, whole, frac) => {
    const val = parseFloat(`${whole}.${frac}`) * 1000000;
    return String(Math.round(val));
  });

  // "ноль пять" / "нуль п'ять" before kopecks/cents -> "05"
  s = s.replace(
    /(^|[^а-яёіїєґa-z])(?:ноль|нуль|zero)\s+(один|одна|одно|два|две|дві|три|четыре|чотири|пять|п'ять|шесть|шість|семь|сім|восемь|вісім|девять|дев'ять|\d)(?=\s*(?:коп|к\.|цент|cent|$|[,.;]))/gi,
    (_, p1, u) => {
      const m: Record<string, string> = {
        'один': '01', 'одна': '01', 'одно': '01', 'два': '02', 'две': '02', 'дві': '02',
        'три': '03', 'четыре': '04', 'чотири': '04', 'пять': '05', "п'ять": '05',
        'шесть': '06', 'шість': '06', 'семь': '07', 'сім': '07', 'восемь': '08', 'вісім': '08',
        'девять': '09', "дев'ять": '09',
      };
      const digit = /^\d$/.test(u) ? '0' + u : (m[u.toLowerCase()] || '00');
      return `${p1}${digit}`;
    }
  );

  const NUM_WORDS: Record<string, number> = {
    'ноль': 0, 'нуль': 0, 'zero': 0,
    'один': 1, 'одна': 1, 'одно': 1, 'одну': 1, 'one': 1,
    'два': 2, 'две': 2, 'дві': 2, 'two': 2,
    'три': 3, 'three': 3,
    'четыре': 4, 'чотири': 4, 'four': 4,
    'пять': 5, "п'ять": 5, 'five': 5,
    'шесть': 6, 'шість': 6, 'six': 6,
    'семь': 7, 'сім': 7, 'seven': 7,
    'восемь': 8, 'вісім': 8, 'eight': 8,
    'девять': 9, "дев'ять": 9, 'nine': 9,
    'десять': 10, 'ten': 10,
    'одиннадцать': 11, 'одинадцять': 11, 'eleven': 11,
    'двенадцать': 12, 'дванадцять': 12, 'twelve': 12,
    'тринадцать': 13, 'тринадцять': 13, 'thirteen': 13,
    'четырнадцать': 14, 'чотирнадцять': 14, 'fourteen': 14,
    'пятнадцать': 15, "п'ятнадцать": 15, 'fifteen': 15,
    'шестнадцать': 16, 'шістнадцять': 16, 'sixteen': 16,
    'семнадцать': 17, 'сімнадцять': 17, 'seventeen': 17,
    'восемнадцать': 18, 'вісімнадцять': 18, 'eighteen': 18,
    'девятнадцать': 19, "дев'ятнадцять": 19, 'nineteen': 19,
    'двадцать': 20, 'двадцять': 20, 'twenty': 20,
    'тридцать': 30, 'тридцять': 30, 'thirty': 30,
    'сорок': 40, 'forty': 40,
    'пятьдесят': 50, "п'ятдесят": 50, 'fifty': 50,
    'шестьдесят': 60, 'шістдесят': 60, 'sixty': 60,
    'семьдесят': 70, 'сімдесят': 70, 'seventy': 70,
    'восемьдесят': 80, 'вісімдесят': 80, 'eighty': 80,
    'девяносто': 90, "дев'яносто": 90, 'ninety': 90,
    'сто': 100, 'двести': 200, 'двісті': 200, 'триста': 300, 'четыреста': 400, 'чотириста': 400,
    'пятьсот': 500, "п'ятсот": 500, 'шестьсот': 600, 'шістсот': 600,
    'семьсот': 700, 'сімсот': 700, 'восемьсот': 800, 'вісімсот': 800,
    'девятьсот': 900, "дев'ятсот": 900,
  };

  const MULT_WORDS: Record<string, number> = {
    'тысяча': 1000, 'тысячи': 1000, 'тысяч': 1000, 'тысячу': 1000, 'тыс': 1000,
    'тисяча': 1000, 'тисячі': 1000, 'тисяч': 1000, 'тисячу': 1000, 'тис': 1000, 'thousand': 1000,
    'миллион': 1000000, 'миллиона': 1000000, 'миллионов': 1000000, 'млн': 1000000,
    'мільйон': 1000000, 'мільйона': 1000000, 'мільйонів': 1000000, 'million': 1000000,
    'hundred': 100,
  };

  const tokens = s.split(/(\s+|[,.;:!?()]+)/).filter((t) => t !== '');
  const out: string[] = [];
  let i = 0;

  while (i < tokens.length) {
    const raw = tokens[i];
    const low = raw.toLowerCase().replace('ё', 'е');
    const isNumWord = NUM_WORDS[low] !== undefined || MULT_WORDS[low] !== undefined;
    const isDigitInt = /^\d+$/.test(raw);
    const nextMult =
      isDigitInt &&
      i + 2 < tokens.length &&
      /^\s+$/.test(tokens[i + 1]) &&
      MULT_WORDS[tokens[i + 2].toLowerCase().replace('ё', 'е')] !== undefined;

    if (isNumWord || nextMult) {
      let total = 0;
      let current = 0;
      let consumedAny = false;
      let j = i;
      let lastMatchedIdx = i;

      while (j < tokens.length) {
        const tk = tokens[j];
        if (/^\s+$/.test(tk)) {
          j++;
          continue;
        }
        const ltk = tk.toLowerCase().replace('ё', 'е');
        if (NUM_WORDS[ltk] !== undefined) {
          current += NUM_WORDS[ltk];
          consumedAny = true;
          lastMatchedIdx = j;
          j++;
        } else if (MULT_WORDS[ltk] !== undefined) {
          const mult = MULT_WORDS[ltk];
          if (mult === 100) {
            current = (current === 0 ? 1 : current) * 100;
          } else {
            total += (current === 0 ? 1 : current) * mult;
            current = 0;
          }
          consumedAny = true;
          lastMatchedIdx = j;
          j++;
          if (j < tokens.length && tokens[j] === '.') {
            lastMatchedIdx = j;
            j++;
          }
        } else if (/^\d+$/.test(tk)) {
          const numVal = parseInt(tk, 10);
          const nextNonSpace =
            j + 2 < tokens.length && /^\s+$/.test(tokens[j + 1])
              ? tokens[j + 2].toLowerCase().replace('ё', 'е')
              : '';
          if (MULT_WORDS[nextNonSpace] !== undefined) {
            current += numVal;
            consumedAny = true;
            lastMatchedIdx = j;
            j++;
          } else if (total > 0 && current === 0 && numVal < 1000) {
            current += numVal;
            consumedAny = true;
            lastMatchedIdx = j;
            j++;
          } else {
            break;
          }
        } else {
          break;
        }
      }

      if (consumedAny) {
        out.push(String(total + current));
        i = lastMatchedIdx + 1;
        continue;
      }
    }

    out.push(raw);
    i++;
  }

  let joined = out.join('');

  // Join thousand separators ("3 000", "1 250 000", "3,000", "3.000")
  joined = joined.replace(
    /(^|[^\d])(\d{1,3})((?:[\s\u00A0\u202F\u2009]+\d{3})+)(?=(?:[.,]\d{1,2})?(?!\d))/g,
    (_, p1, head, rest) => p1 + head + rest.replace(/[\s\u00A0\u202F\u2009]+/g, '')
  );
  joined = joined.replace(
    /(^|[^\d])(\d{1,3})((?:,\s*\d{3})+)(?=(?:[.,]\d{1,2})?(?!\d))/g,
    (_, p1, head, rest) => p1 + head + rest.replace(/,\s*/g, '')
  );
  joined = joined.replace(
    /(^|[^\d])(\d{1,3})((?:\.\d{3})+)(?=(?:,\d{1,2})?(?!\d))/g,
    (_, p1, head, rest) => p1 + head + rest.replace(/\./g, '')
  );

  // Fractional words: "150 целых 5 сотых" -> "150.05", "150 целых 5 десятых" -> "150.50"
  joined = joined.replace(
    /(\d+)\s+(?:целых|цілих|и|і)?\s*(\d{1,2})\s+(?:сотых|сотих)(?=[^а-яёіїєґa-z]|$)/gi,
    (_, whole, frac) => `${whole}.${String(frac).padStart(2, '0')}`
  );
  joined = joined.replace(
    /(\d+)\s+(?:целых|цілих|и|і)?\s*(\d)\s+(?:десятых|десятих)(?=[^а-яёіїєґa-z]|$)/gi,
    (_, whole, frac) => `${whole}.${frac}0`
  );
  joined = joined.replace(
    /(\d+)\s+(?:целых|цілих|запятая|кома|точка|крапка|point|dot)\s+(\d{1,2})(?!\d)/gi,
    (_, whole, frac) => `${whole}.${frac}`
  );

  return joined.replace(/\s{2,}/g, ' ').trim();
}

function bindAmountsAndCurrencies(text: string, defaultCurrency: CurrencyCode): string {
  let s = ' ' + text + ' ';

  const padKopeck = (sub: string): string => {
    const digits = String(sub).replace(/\D/g, '');
    if (digits.length === 1) return '0' + digits; // 5 копеек => .05!
    return digits.slice(0, 2);
  };

  const normDec = (numStr: string): string => {
    const n = parseFloat(String(numStr).replace(/\s+/g, '').replace(',', '.'));
    if (isNaN(n)) return '0';
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
  };

  const UAH_W = '(?:₴|uah|грив(?:н[яиіею]|ень|ен|ны|ну|на|ней|ной)?|грн\\.?|грв\\.?|гр\\.?(?=[^а-яёіїєґa-z]|$)|hryvn[a-z]*)';
  const USD_W = '(?:[\\$＄]|usd|юсд|долл?\\.?|долл?[ао]р[а-яёіїєґ]*|долар[а-яёіїєґ]*|бакс[а-яёіїєґ]*|dollars?|bucks?)';
  const EUR_W = '(?:€|eur|евр[а-яёіїєґ]*|євр[а-яёіїєґ]*|euros?)';
  const RUB_W = '(?:₽|rub|руб(?:л(?:ей|я|и|ь|ями|ём|ем)?)?\\.?)';
  const KOP_W = '(?:коп(?:е[еёй][а-яё]*|і[йї][а-яёіїєґ]*|є[єй][а-яёіїєґ]*|\\.?)|к\\.?(?=[^а-яёіїєґa-z]|$)|kopecks?)';
  const CENT_W = '(?:цент[а-яёіїєґ]*|cents?)';
  const ECENT_W = '(?:евроцент[а-яё]*|євроцент[а-яёіїєґ]*|цент[а-яёіїєґ]*|cents?)';
  const BOUND = '(?=[^а-яёіїєґa-z\\d@]|$)';
  const SEP_FRAC = '[\\s,.;:–—\\-]*(?:(?:и|і|та|плюс|and)[\\s,.;:–—\\-]+)?';
  const INT_AMT = '(\\d+)(?:[.,]00|\\.)?';
  const FRAC_AMT = '(?:0[.,])?(\\d{1,2})';

  // 1a. Whole + currency + kopecks/cents (highest priority)
  s = s.replace(new RegExp(`${INT_AMT}[\\s,]*${USD_W}${SEP_FRAC}${FRAC_AMT}\\s*${CENT_W}${BOUND}`, 'gi'), (_, m, c) => `@@AMT${m}.${padKopeck(c)}USD@@ `);
  s = s.replace(new RegExp(`${INT_AMT}[\\s,]*${EUR_W}${SEP_FRAC}${FRAC_AMT}\\s*${ECENT_W}${BOUND}`, 'gi'), (_, m, c) => `@@AMT${m}.${padKopeck(c)}EUR@@ `);
  s = s.replace(new RegExp(`${INT_AMT}[\\s,]*${UAH_W}${SEP_FRAC}${FRAC_AMT}\\s*${KOP_W}${BOUND}`, 'gi'), (_, m, k) => `@@AMT${m}.${padKopeck(k)}UAH@@ `);
  s = s.replace(new RegExp(`${INT_AMT}[\\s,]*${RUB_W}${SEP_FRAC}${FRAC_AMT}\\s*${KOP_W}${BOUND}`, 'gi'), (_, m, k) => `@@AMT${m}.${padKopeck(k)}RUB@@ `);

  // 1b. Currency symbol BEFORE whole + kopecks/cents
  s = s.replace(new RegExp(`(^|[^\\dA-Z@])₴\\s*${INT_AMT}${SEP_FRAC}${FRAC_AMT}\\s*${KOP_W}${BOUND}`, 'gi'), (_, p1, m, k) => `${p1}@@AMT${m}.${padKopeck(k)}UAH@@ `);
  s = s.replace(new RegExp(`(^|[^\\dA-Z@])₽\\s*${INT_AMT}${SEP_FRAC}${FRAC_AMT}\\s*${KOP_W}${BOUND}`, 'gi'), (_, p1, m, k) => `${p1}@@AMT${m}.${padKopeck(k)}RUB@@ `);
  s = s.replace(new RegExp(`(^|[^\\dA-Z@])[\\$＄]\\s*${INT_AMT}${SEP_FRAC}${FRAC_AMT}\\s*${CENT_W}${BOUND}`, 'gi'), (_, p1, m, c) => `${p1}@@AMT${m}.${padKopeck(c)}USD@@ `);
  s = s.replace(new RegExp(`(^|[^\\dA-Z@])€\\s*${INT_AMT}${SEP_FRAC}${FRAC_AMT}\\s*${ECENT_W}${BOUND}`, 'gi'), (_, p1, m, c) => `${p1}@@AMT${m}.${padKopeck(c)}EUR@@ `);

  // 1c. Reversed order ("3000 гривен копеек 25")
  s = s.replace(new RegExp(`${INT_AMT}[\\s,]*${UAH_W}${SEP_FRAC}${KOP_W}\\s*${FRAC_AMT}${BOUND}`, 'gi'), (_, m, k) => `@@AMT${m}.${padKopeck(k)}UAH@@ `);
  s = s.replace(new RegExp(`${INT_AMT}[\\s,]*${RUB_W}${SEP_FRAC}${KOP_W}\\s*${FRAC_AMT}${BOUND}`, 'gi'), (_, m, k) => `@@AMT${m}.${padKopeck(k)}RUB@@ `);

  // 2. Whole + [and] + kopecks/cents without main currency word
  const kopDefCurr: CurrencyCode = defaultCurrency === 'RUB' ? 'RUB' : 'UAH';
  s = s.replace(new RegExp(`${INT_AMT}(?:[\\s,.;]+(?:и|і|та|плюс)?[\\s,.;]*|[\\s,.;]+)${FRAC_AMT}\\s*${KOP_W}${BOUND}`, 'gi'), (_, m, k) => `@@AMT${m}.${padKopeck(k)}${kopDefCurr}@@ `);
  s = s.replace(new RegExp(`${INT_AMT}(?:[\\s,.;]+(?:и|і|and|плюс)?[\\s,.;]*|[\\s,.;]+)${FRAC_AMT}\\s*(?:евроцент[а-яё]*|євроцент[а-яёіїєґ]*)${BOUND}`, 'gi'), (_, m, c) => `@@AMT${m}.${padKopeck(c)}EUR@@ `);
  s = s.replace(new RegExp(`${INT_AMT}(?:[\\s,.;]+(?:и|і|and|плюс)?[\\s,.;]*|[\\s,.;]+)${FRAC_AMT}\\s*${CENT_W}${BOUND}`, 'gi'), (_, m, c) => `@@AMT${m}.${padKopeck(c)}USD@@ `);

  // 3. Whole + explicit currency + bare 1-2 digit fraction ("3000 гривен 25" or "150 грн 05")
  const bareFracTail = '(?=\\s*(?:$|[,.;]|@@DT))';
  s = s.replace(new RegExp(`${INT_AMT}[\\s,]*${UAH_W}${SEP_FRAC}(\\d{1,2})${bareFracTail}`, 'gi'), (_, m, k) => `@@AMT${m}.${padKopeck(k)}UAH@@ `);
  s = s.replace(new RegExp(`${INT_AMT}[\\s,]*${RUB_W}${SEP_FRAC}(\\d{1,2})${bareFracTail}`, 'gi'), (_, m, k) => `@@AMT${m}.${padKopeck(k)}RUB@@ `);
  s = s.replace(new RegExp(`${INT_AMT}[\\s,]*${USD_W}${SEP_FRAC}(\\d{1,2})${bareFracTail}`, 'gi'), (_, m, c) => `@@AMT${m}.${padKopeck(c)}USD@@ `);
  s = s.replace(new RegExp(`${INT_AMT}[\\s,]*${EUR_W}${SEP_FRAC}(\\d{1,2})${bareFracTail}`, 'gi'), (_, m, c) => `@@AMT${m}.${padKopeck(c)}EUR@@ `);

  // 4. Standalone kopecks/cents marked as @@FRAC...@@
  s = s.replace(new RegExp(`(^|[^\\dA-Z@])${FRAC_AMT}\\s*${KOP_W}${BOUND}`, 'gi'), (_, p1, k) => `${p1}@@FRAC0.${padKopeck(k)}${kopDefCurr}@@ `);
  s = s.replace(new RegExp(`(^|[^\\dA-Z@])${FRAC_AMT}\\s*(?:евроцент[а-яё]*|євроцент[а-яёіїєґ]*)${BOUND}`, 'gi'), (_, p1, c) => `${p1}@@FRAC0.${padKopeck(c)}EUR@@ `);
  s = s.replace(new RegExp(`(^|[^\\dA-Z@])${FRAC_AMT}\\s*${CENT_W}${BOUND}`, 'gi'), (_, p1, c) => `${p1}@@FRAC0.${padKopeck(c)}USD@@ `);

  // 5. Currency symbol BEFORE number
  s = s.replace(/(^|[^\dA-Z@])[\$＄]\s*(\d+(?:[.,]\s*\d{1,2})?)(?![\dA-Z@])/g, (_, p1, num) => `${p1}@@AMT${normDec(num)}USD@@ `);
  s = s.replace(/(^|[^\dA-Z@])€\s*(\d+(?:[.,]\s*\d{1,2})?)(?![\dA-Z@])/g, (_, p1, num) => `${p1}@@AMT${normDec(num)}EUR@@ `);
  s = s.replace(/(^|[^\dA-Z@])₴\s*(\d+(?:[.,]\s*\d{1,2})?)(?![\dA-Z@])/g, (_, p1, num) => `${p1}@@AMT${normDec(num)}UAH@@ `);
  s = s.replace(/(^|[^\dA-Z@])₽\s*(\d+(?:[.,]\s*\d{1,2})?)(?![\dA-Z@])/g, (_, p1, num) => `${p1}@@AMT${normDec(num)}RUB@@ `);

  // 6. Number + currency AFTER
  s = s.replace(new RegExp(`(\\d+(?:[.,]\\s*\\d{1,2})?)\\s*,?\\s*${USD_W}${BOUND}`, 'gi'), (_, num) => `@@AMT${normDec(num)}USD@@ `);
  s = s.replace(new RegExp(`(\\d+(?:[.,]\\s*\\d{1,2})?)\\s*,?\\s*${EUR_W}${BOUND}`, 'gi'), (_, num) => `@@AMT${normDec(num)}EUR@@ `);
  s = s.replace(new RegExp(`(\\d+(?:[.,]\\s*\\d{1,2})?)\\s*,?\\s*${UAH_W}${BOUND}`, 'gi'), (_, num) => `@@AMT${normDec(num)}UAH@@ `);
  s = s.replace(new RegExp(`(\\d+(?:[.,]\\s*\\d{1,2})?)\\s*,?\\s*${RUB_W}${BOUND}`, 'gi'), (_, num) => `@@AMT${normDec(num)}RUB@@ `);

  // 7. Plain number without currency -> defaultCurrency
  s = s.replace(/(^|[^\dA-Z@])(\d+(?:[.,]\d{1,2})?)(?![\dA-Z@])/g, (_, p1, num) => `${p1}@@AMT${normDec(num)}${defaultCurrency}@@`);

  // 8. Merge adjacent whole + standalone fraction even across "и" or date token
  s = s.replace(
    /@@AMT(\d+)(UAH|USD|EUR|RUB)@@([\s,.;:–—\-]*(?:(?:и|і|та|плюс|and)[\s,.;:–—\-]+)?(?:@@DT[A-Z]{2}@@[\s,.;:–—\-]*)?)@@FRAC0\.(\d{2})(UAH|USD|EUR|RUB)@@/gi,
    (_, intPart, mainCurr, middle, fracPart) => {
      const dtMatch = middle.match(/@@DT[A-Z]{2}@@/i);
      return `@@AMT${intPart}.${fracPart}${mainCurr}@@${dtMatch ? ' ' + dtMatch[0] : ''} `;
    }
  );

  return s.replace(/\s{2,}/g, ' ').trim();
}

export function cleanSegmentComment(rawComment: string): string {
  let t = ' ' + (rawComment || '') + ' ';
  t = t.replace(/@@[A-Z0-9.]+@@/gi, ' ');
  const alwaysStripWords =
    /^(?:[\$＄€₴₽]|usd|eur|uah|rub|юсд|дол|долл|доллар[а-яёіїєґ]*|долар[а-яёіїєґ]*|бакс[а-яёіїєґ]*|евро|євро|грив[а-яёіїєґ]*|грн|грв|гр|рубл[а-яё]*|коп(?:е[еёй][а-яё]*|і[йї][а-яёіїєґ]*|є[єй][а-яёіїєґ]*)?|к|цент[а-яёіїєґ]*|евроцент[а-яё]*|євроцент[а-яёіїєґ]*|dollars?|bucks?|euros?|hryvn[a-z]*|cents?|kopecks?|январ[а-яё]*|феврал[а-яё]*|март[а-яё]*|апрел[а-яё]*|ма[йяею]|июн[а-яё]*|июл[а-яё]*|август[а-яё]*|сентябр[а-яё]*|октябр[а-яё]*|ноябр[а-яё]*|декабр[а-яё]*|січ[а-яёіїєґ]*|лют[а-яёіїєґ]*|берез[а-яёіїєґ]*|квіт[а-яёіїєґ]*|трав[а-яёіїєґ]*|черв[а-яёіїєґ]*|лип[а-яёіїєґ]*|серп[а-яёіїєґ]*|верес[а-яёіїєґ]*|жовт[а-яёіїєґ]*|листопад[а-яёіїєґ]*|груд[а-яёіїєґ]*|january|february|march|april|may|june|july|august|september|october|november|december|год|года|году|року|році|г|р|числа|число|сегодня|сьогодні|вчера|вчора|позавчера|позавчора|завтра|today|yesterday|tomorrow|потратил[аи]?|купил[аи]?|оплатил[аи]?|получил[аи]?|пришл[оаи]|spent|bought|paid|received|плюс|минус|мінус|расход|доход|витрата|дохід)$/i;
  const edgeConnectorWords = /^(?:и|і|та|а|на|за|в|во|у|по|для|от|від|for|to|of|in|on|and)$/i;
  const words = t
    .replace(/[,.;:!?()"'«»\-–—_]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .filter((w) => !alwaysStripWords.test(w));
  while (words.length > 0 && edgeConnectorWords.test(words[0])) {
    words.shift();
  }
  while (words.length > 0 && edgeConnectorWords.test(words[words.length - 1])) {
    words.pop();
  }
  const cleaned = words.join(' ').trim();
  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function analyzeCommentForTransaction(
  commentText: string,
  fallbackType: TxType = 'expense',
  customCategories: Array<{ id: string; name: string; type: TxType }> = []
): { matched: boolean; type: TxType; category: string } {
  const lower = (commentText || '').toLowerCase();
  if (!lower.trim()) {
    return {
      matched: false,
      type: fallbackType,
      category: fallbackType === 'income' ? '💰 Зарплата' : '📦 Прочие расходы',
    };
  }
  // Check user's custom categories first by name (exact token or word stem >= 3 chars)
  if (customCategories.length > 0) {
    for (const cc of customCategories) {
      const nm = (cc.name || '').trim().toLowerCase();
      if (nm.length >= 3 && lower.includes(nm)) {
        return { matched: true, type: cc.type, category: cc.id };
      }
    }
  }
  // Donations / charity / jars (Monobank Банка, ЗСУ, volunteer funds)
  if (/(донат|благотв|благодій|пожертв|зсу|всу|збір|сбор\s+на|на\s+банку|банка\s+збір|волонт[её]р|притул|повернись\s+живим|united24|donate|donation|charity|patreon|buy\s*me\s*a\s*coffee)/i.test(lower)) {
    return { matched: true, type: 'expense', category: '💛 Донат' };
  }
  // Borrowed money (income) vs Lent out money (expense)
  if (/(взял\w*\s+в\s+долг|взяв\w*\s+у?\s*борг|взял\w*\s+взаймы|позичив\s+у|занял\w*\s+у|borrowed|loan\s+received)/i.test(lower)) {
    return { matched: true, type: 'income', category: '💳 Взял в долг' };
  }
  if (/(одолжил|позичив|дал\w*\s+в\s+долг|дав\w*\s+у?\s*борг|взаймы|в\s+долг|у\s+борг|lent\s+out)/i.test(lower)) {
    if (fallbackType === 'income') {
      return { matched: true, type: 'income', category: '💳 Взял в долг' };
    }
    return { matched: true, type: 'expense', category: '🤝 Одолжил' };
  }
  if (/(зарплат|аванс|(?:^|[^а-яёіїєґa-z])з\/?п(?=$|[^а-яёіїєґa-z])|оклад|офиц[иа]алк|офіціалк|преми|премі|бонус|выплат|виплат|получк|salary|paycheck|wage|payroll)/i.test(lower)) {
    return { matched: true, type: 'income', category: '💰 Зарплата' };
  }
  if (/(фриланс|фріланс|заказ|замовлен|проект|клиент|клієнт|подработ|підробіт|гонорар|freelance|upwork|client)/i.test(lower)) {
    return { matched: true, type: 'income', category: '💻 Фриланс' };
  }
  if (/(инвестиц|інвестиц|инвест|інвест|дивиденд|дивіденд|акци|акці|облигац|облігац|крипт|биткоин|біткоїн|депозит|вклад|брокер|купон|процент|відсотк|etf|invest|dividend|crypto|stock|bond)/i.test(lower)) {
    return { matched: true, type: 'income', category: '📈 Инвестиции' };
  }
  if (/(бензин|дизел|топлив|палив|заправк|окко|wog|soc|такси|таксі|метро|проезд|проїзд|автобус|трамвай|троллейбус|поезд|поїзд|билет|квиток|авто|машин|шиномонтаж|мойк|мийк|парковк|транспорт|fuel|gas|uber|bolt|taxi|car|bus|metro|transport)/i.test(lower)) {
    return { matched: true, type: 'expense', category: '🚗 Транспорт' };
  }
  if (/(продукт|сильпо|сільпо|атб|ашан|новус|фора|метро|супермаркет|еда|їжа|хлеб|хліб|молок|молоко|мяс|м'яс|рыб|риб|сыр|сир|яйц|овощ|овоч|фрукт|рынок|ринок|магазин|бакале|grocer|supermarket|food|market)/i.test(lower)) {
    return { matched: true, type: 'expense', category: '🛒 Продукты' };
  }
  if (/(коммунал|комунал|жкх|свет|світло|электрич|електрик|отоплен|опален|газ|вода|интернет|інтернет|домофон|квартплат|осбб|мусор|смітт|дтек|yasno|нафтогаз|водоканал|utility|utilities|electric)/i.test(lower)) {
    return { matched: true, type: 'expense', category: '💡 Коммуналка' };
  }
  if (/(аренд|оренд|квартир|дом|дім|жиль|житл|ремонт|мебел|мебл|бытов|побут|rent|apartment|housing|home)/i.test(lower)) {
    return { matched: true, type: 'expense', category: '🏠 Жильё' };
  }
  if (/(кафе|кофе|кава|кав'ярн|кавярн|ресторан|ужин|вечеря|обед|обід|завтрак|сніданок|пицц|піц|суши|суші|бургер|макдональдс|бар|доставк|круассан|десерт|чай|coffee|cafe|dinner|lunch|restaurant|pizza|dining)/i.test(lower)) {
    return { matched: true, type: 'expense', category: '☕ Кафе' };
  }
  if (/(подарок|подарк|подарун|день рождения|день народж|др|цветы|квіти|букет|робот|игрушк|іграшк|праздник|свято|юбилей|сюрприз|gift|present|birthday|flowers|toy)/i.test(lower)) {
    return {
      matched: true,
      type: fallbackType === 'income' ? 'income' : 'expense',
      category: fallbackType === 'income' ? '🎁 Подарок' : '🎁 Подарки',
    };
  }
  if (/(аптек|врач|лікар|лекарств|ліки|стоматолог|клиник|клінік|больниц|лікарн|анализ|аналіз|таблетк|витамин|вітамін|здоров|спортзал|фитнес|фітнес|массаж|pharmacy|doctor|health|medicine|dental|clinic)/i.test(lower)) {
    return { matched: true, type: 'expense', category: '💊 Здоровье' };
  }
  if (/(кино|кіно|игр|ігр|подписк|підписк|нетфликс|спотифай|концерт|театр|отдых|відпочин|развлеч|розваг|боулинг|клуб|бильярд|книг|хобби|хобі|movie|cinema|game|netflix|spotify|fun|leisure)/i.test(lower)) {
    return { matched: true, type: 'expense', category: '🎮 Развлечения' };
  }
  if (/(копилк|скарбничк|цель|ціль|цели|цілі|накоплен|заощадж|savings|goal)/i.test(lower)) {
    return { matched: true, type: 'expense', category: '🎯 Цели' };
  }
  // Colloquial cash / card payout income phrasing (e.g. "нал Вячеслав", "наличка", "на карту", "прислал", "перевод от")
  // Checked AFTER explicit expense categories and excluded when paired with cash-withdrawal / spending verbs.
  if (
    !/(снял|сняти|комисси|комісі|купил|покуп|оплат|трат|расход|витрат|отдал|вернул\s+долг)/i.test(lower) &&
    /(?:^|[^а-яёіїєґa-z])(?:нал(?:\.|ичк[ауие]?|ичными|ом)?|готівк[ауи]?|на\s+карту|на\s+картку|перевод\s+от|переказ\s+від|прислал|скинул|поступлен|надходжен|приход|доход|дохід|зачислен|расч[её]т)(?=$|[^а-яёіїєґa-z])/i.test(lower)
  ) {
    return { matched: true, type: 'income', category: '💰 Зарплата' };
  }
  return {
    matched: false,
    type: fallbackType,
    category: fallbackType === 'income' ? '💰 Зарплата' : '📦 Прочие расходы',
  };
}

export function detectCategoryAndType(
  commentText: string,
  fallbackType: TxType = 'expense',
  customCategories: Array<{ id: string; name: string; type: TxType }> = []
): { type: TxType; category: string } {
  const { type, category } = analyzeCommentForTransaction(commentText, fallbackType, customCategories);
  return { type, category };
}

export function parseVoiceTransactions(rawText: string, options: VoiceParseOptions): VoiceDraftItem[] {
  if (!rawText || !rawText.trim()) return [];
  const { defaultCurrency, rates } = options;
  const now = options.now || new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();
  const dateRegistry: Array<{ code: string; iso: string }> = [];

  // 1. Extract dates first (anchoring partial dates to today's real year/month)
  const step1 = extractDatesToRegistry(rawText, dateRegistry, todayYear, todayMonth, now);
  // 2. Convert spoken numbers (compounds, thousands, millions, halves, decimals)
  let step2 = convertSpokenWordsToNumbers(step1);
  step2 = step2.replace(/[,;]+\s*(@@DT[A-Z]{2}@@)/gi, ' $1');
  // 3. Bind amounts, kopecks/cents, and currencies into atomic tokens
  const step3 = bindAmountsAndCurrencies(step2, defaultCurrency);

  const allAmtMatches = step3.match(/@@(?:AMT|FRAC)\d+(?:\.\d+)?(?:USD|EUR|UAH|RUB)@@/gi) || [];
  const rawSegments =
    allAmtMatches.length <= 1
      ? [step3]
      : step3
          .split(/(?:[,;]+|\s+(?:и|і|а\s+также|ещё|еще|ще|потом|потім|плюс|также|and|also|then)\s+)/i)
          .filter((s) => s && s.trim());

  const segments: string[] = [];
  rawSegments.forEach((seg) => {
    const amtMatches = [...seg.matchAll(/@@(?:AMT|FRAC)\d+(?:\.\d+)?(?:USD|EUR|UAH|RUB)@@/gi)];
    if (amtMatches.length <= 1) {
      segments.push(seg);
    } else {
      const parts = seg
        .split(/(@@(?:AMT|FRAC)\d+(?:\.\d+)?(?:USD|EUR|UAH|RUB)@@(?:\s*@@DT[A-Z]{2}@@)?)/gi)
        .filter((p) => p && p.trim());
      let buf = '';
      parts.forEach((p) => {
        if (/^@@(?:AMT|FRAC)/i.test(p.trim())) {
          buf = (buf + ' ' + p).trim();
          segments.push(buf);
          buf = '';
        } else {
          buf = (buf + ' ' + p).trim();
        }
      });
      if (buf.trim()) {
        if (segments.length > 0 && /^@@DT[A-Z]{2}@@$/i.test(buf.trim())) {
          segments[segments.length - 1] += ' ' + buf.trim();
        } else {
          segments.push(buf.trim());
        }
      }
    }
  });

  // Always default to TODAY's actual date when the user does not speak a date
  const defaultIso = isoInMonth(todayYear, todayMonth, now.getDate());
  const parsedItems: VoiceDraftItem[] = [];
  const globalDateIso = dateRegistry.length === 1 ? dateRegistry[0].iso : null;

  segments.forEach((seg) => {
    const amtTokensInSeg = [...seg.matchAll(/@@(AMT|FRAC)(\d+(?:\.\d+)?)(USD|EUR|UAH|RUB)@@/gi)];
    const dateToken = (seg.match(/@@DT[A-Z]{2}@@/i) || [])[0];
    let resolvedDate = defaultIso;
    let hasExplicitDate = false;
    if (dateToken) {
      const found = dateRegistry.find((d) => d.code.toUpperCase() === dateToken.toUpperCase());
      if (found) {
        resolvedDate = found.iso;
        hasExplicitDate = true;
      }
    } else if (globalDateIso && segments.length <= 1) {
      resolvedDate = globalDateIso;
    }

    const explicitIncome = /(^|\s)(доход|дохід|получил[аи]?|отримав|пришл[оаи]|заработал[аи]?|пополнени|плюс|income|earned|received)(?=$|\s|[,.;])/i.test(seg);
    const explicitExpense = /(^|\s)(расход|витрат|потратил[аи]?|витратив|купил[аи]?|оплатил[аи]?|минус|мінус|spent|bought|paid)(?=$|\s|[,.;])/i.test(seg);
    const fallbackType: TxType = explicitIncome && !explicitExpense ? 'income' : 'expense';

    if (amtTokensInSeg.length === 0) {
      const onlyTitle = cleanSegmentComment(seg);
      if (!onlyTitle && hasExplicitDate && parsedItems.length > 0) {
        parsedItems[parsedItems.length - 1].date = resolvedDate;
        return;
      }
      if (onlyTitle.length >= 2) {
        const detected = detectCategoryAndType(onlyTitle, fallbackType);
        parsedItems.push({
          title: onlyTitle,
          amount: 0,
          currency: defaultCurrency,
          amountUAH: 0,
          type: detected.type,
          category: detected.category,
          date: resolvedDate,
        });
      }
      return;
    }

    const firstAmt = amtTokensInSeg[0];
    const isFracToken = firstAmt[1].toUpperCase() === 'FRAC';
    const amountVal = Math.round((parseFloat(firstAmt[2]) || 0) * 100) / 100;
    const currencyVal = firstAmt[3].toUpperCase() as CurrencyCode;
    const cleanTitle = cleanSegmentComment(seg);

    // Attach stray fractional kopecks/cents to previous whole item if no title
    if (
      (!cleanTitle || isFracToken) &&
      amountVal > 0 &&
      amountVal < 1 &&
      parsedItems.length > 0 &&
      Number.isInteger(parsedItems[parsedItems.length - 1].amount) &&
      !cleanTitle
    ) {
      const prev = parsedItems[parsedItems.length - 1];
      prev.amount = Math.round((prev.amount + amountVal) * 100) / 100;
      prev.amountUAH = toUAH(prev.amount, prev.currency, rates);
      if (hasExplicitDate) prev.date = resolvedDate;
      return;
    }

    const detected = detectCategoryAndType(cleanTitle, fallbackType);
    const finalType: TxType = explicitIncome ? 'income' : explicitExpense ? 'expense' : detected.type;
    let finalCat = detected.category;
    if (finalType === 'income' && !INCOME_CATEGORIES.some((c) => c.id === finalCat)) {
      finalCat = INCOME_CATEGORIES[0].id;
    } else if (finalType === 'expense' && INCOME_CATEGORIES.some((c) => c.id === finalCat)) {
      finalCat = '📦 Прочие расходы';
    }

    parsedItems.push({
      title: cleanTitle || finalCat.replace(/^[^\s]+\s/, ''),
      amount: amountVal,
      currency: currencyVal,
      amountUAH: toUAH(amountVal, currencyVal, rates),
      type: finalType,
      category: finalCat,
      date: resolvedDate,
    });
  });

  return parsedItems;
}
