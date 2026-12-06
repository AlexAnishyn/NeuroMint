import * as XLSX from 'xlsx';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/constants';
import type { CurrencyCode, ExchangeRates, Transaction, TxType } from '../types';
import { toUAH } from './currency';
import { analyzeCommentForTransaction, resolveMonthIndex } from './voiceParser';

export interface SmartImportOptions {
  defaultCurrency: CurrencyCode;
  rates: ExchangeRates;
  now?: Date;
}

export interface SmartImportResult {
  transactions: Transaction[];
  sheetsProcessed: string[];
  detectedLayout: 'transactional' | 'split_columns' | 'matrix_rows_dates' | 'matrix_cols_dates' | 'mixed' | 'none';
  skippedRows: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIso(year: number, month0: number, day: number): string {
  const dim = new Date(year, month0 + 1, 0).getDate();
  const d = Math.max(1, Math.min(dim, Math.round(day)));
  const m = Math.max(0, Math.min(11, Math.round(month0)));
  return `${year}-${pad2(m + 1)}-${pad2(d)}`;
}

function todayIso(now: Date): string {
  return formatIso(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Infers a year and/or month from a sheet title such as "Ноябрь 2026", "2026-11", "Октябрь", "11.2025".
 */
export function inferPeriodFromSheetName(
  sheetName: string,
  fallbackNow: Date
): { year: number; month: number | null } {
  const s = String(sheetName || '').trim();
  const yearMatch = s.match(/\b(20\d{2})\b/);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : fallbackNow.getFullYear();

  // YYYY-MM or MM.YYYY
  const ymMatch = s.match(/\b(20\d{2})[-./](\d{1,2})\b/);
  if (ymMatch) {
    const m = parseInt(ymMatch[2], 10);
    if (m >= 1 && m <= 12) return { year: parseInt(ymMatch[1], 10), month: m - 1 };
  }
  const myMatch = s.match(/\b(\d{1,2})[-./](20\d{2})\b/);
  if (myMatch) {
    const m = parseInt(myMatch[1], 10);
    if (m >= 1 && m <= 12) return { year: parseInt(myMatch[2], 10), month: m - 1 };
  }

  const tokens = s.toLowerCase().split(/[\s\-_.,/()]+/).filter(Boolean);
  for (const tok of tokens) {
    const idx = resolveMonthIndex(tok);
    if (idx >= 0) return { year, month: idx };
  }

  return { year, month: null };
}

/**
 * Parses an Excel cell value into an ISO date string (YYYY-MM-DD) if it represents a date.
 */
export function parseSmartDate(
  val: unknown,
  hintYear: number,
  hintMonth: number | null,
  allowBareDay = false,
  allowSerialNumber = true
): string | null {
  if (val === null || val === undefined || val === '') return null;

  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    if (y >= 2000 && y <= 2100) {
      return formatIso(y, val.getMonth(), val.getDate());
    }
  }

  if (typeof val === 'number' && Number.isFinite(val)) {
    // Excel serial date range (2000-01-01 is 36526, 2060-01-01 is 58440) — only when allowed
    // so large salary amounts like 45000 UAH are never mistaken for serial dates!
    if (allowSerialNumber && val >= 36526 && val <= 60000) {
      const epochMs = Date.UTC(1899, 11, 30) + Math.floor(val) * 86400000;
      const dt = new Date(epochMs);
      const y = dt.getUTCFullYear();
      if (y >= 2000 && y <= 2099) {
        return formatIso(y, dt.getUTCMonth(), dt.getUTCDate());
      }
    }
    if (allowBareDay && Number.isInteger(val) && val >= 1 && val <= 31 && hintMonth !== null) {
      return formatIso(hintYear, hintMonth, val);
    }
    return null;
  }

  const str = String(val).trim();
  if (!str) return null;

  // Bare integer day (e.g. "1", "15") only when context specifies month
  if (allowBareDay && /^\d{1,2}$/.test(str) && hintMonth !== null) {
    const d = parseInt(str, 10);
    if (d >= 1 && d <= 31) return formatIso(hintYear, hintMonth, d);
  }

  // ISO YYYY-MM-DD (optionally with timestamp)
  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return formatIso(y, m - 1, d);
    }
  }

  // DD.MM.YYYY or DD/MM/YYYY or DD-MM-YYYY (with 2- or 4-digit year)
  const dmyMatch = str.match(/^(\d{1,2})[./\-](\d{1,2})[./\-](\d{2,4})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/);
  if (dmyMatch) {
    let p1 = parseInt(dmyMatch[1], 10);
    let p2 = parseInt(dmyMatch[2], 10);
    let y = parseInt(dmyMatch[3], 10);
    if (y < 100) y += 2000;
    if (y >= 2000 && y <= 2100) {
      // Handle MM/DD/YYYY if second part > 12
      if (p2 > 12 && p1 <= 12) {
        const tmp = p1;
        p1 = p2;
        p2 = tmp;
      }
      if (p2 >= 1 && p2 <= 12 && p1 >= 1 && p1 <= 31) {
        return formatIso(y, p2 - 1, p1);
      }
    }
  }

  // DD.MM or DD/MM without year
  const dmMatch = str.match(/^(\d{1,2})[./](\d{1,2})$/);
  if (dmMatch) {
    const d = parseInt(dmMatch[1], 10);
    const m = parseInt(dmMatch[2], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return formatIso(hintYear, m - 1, d);
    }
  }

  // Text date like "5 декабря 2026", "15 нояб", "Dec 5, 2026", "15 Dec 2026"
  const textDmMatch = str.match(/^(\d{1,2})\s+([а-яёіїєґa-z]+)\.?(?:[\s,]+(\d{2,4}))?/i);
  if (textDmMatch) {
    const d = parseInt(textDmMatch[1], 10);
    const mIdx = resolveMonthIndex(textDmMatch[2]);
    if (mIdx >= 0 && d >= 1 && d <= 31) {
      let y = hintYear;
      if (textDmMatch[3]) {
        const yNum = parseInt(textDmMatch[3], 10);
        y = yNum < 100 ? 2000 + yNum : yNum;
      }
      return formatIso(y, mIdx, d);
    }
  }

  const textMdMatch = str.match(/^([а-яёіїєґa-z]+)\.?\s+(\d{1,2})(?:[\s,]+(\d{2,4}))?/i);
  if (textMdMatch) {
    const mIdx = resolveMonthIndex(textMdMatch[1]);
    const d = parseInt(textMdMatch[2], 10);
    if (mIdx >= 0 && d >= 1 && d <= 31) {
      let y = hintYear;
      if (textMdMatch[3]) {
        const yNum = parseInt(textMdMatch[3], 10);
        y = yNum < 100 ? 2000 + yNum : yNum;
      }
      return formatIso(y, mIdx, d);
    }
  }

  return null;
}

/**
 * Extracts a date even when embedded inside a short group banner string like "Расходы 05.11.2026" or "За 12 ноября".
 */
function extractEmbeddedBannerDate(
  val: unknown,
  hintYear: number,
  hintMonth: number | null
): string | null {
  const direct = parseSmartDate(val, hintYear, hintMonth, false, false);
  if (direct) return direct;
  if (typeof val !== 'string') return null;
  const s = val.trim();
  if (!s || s.length > 64) return null;
  const mFull = s.match(/(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4}|\d{1,2}[./]\d{1,2})/);
  if (mFull) {
    const iso = parseSmartDate(mFull[1], hintYear, hintMonth, false, false);
    if (iso) return iso;
  }
  const mText = s.match(/(\d{1,2}\s+[а-яёіїєґa-z]+\.?(?:[\s,]+\d{2,4})?)/i);
  if (mText) {
    const iso = parseSmartDate(mText[1], hintYear, hintMonth, false, false);
    if (iso) return iso;
  }
  return null;
}

export function detectCurrencyFromText(text: string): CurrencyCode | null {
  const s = String(text || '').trim();
  if (!s) return null;
  if (/₴|(?:^|[^а-яёіїєґa-z])(?:uah|грн\.?|грив[а-яёіїєґ]*)(?=$|[^а-яёіїєґa-z])/i.test(s)) return 'UAH';
  if (/\$|(?:^|[^а-яёіїєґa-z])(?:usd|долл?\.?|долар[а-яёіїєґ]*|dollars?)(?=$|[^а-яёіїєґa-z])/i.test(s)) return 'USD';
  if (/€|(?:^|[^а-яёіїєґa-z])(?:eur|евро|євро|euros?)(?=$|[^а-яёіїєґa-z])/i.test(s)) return 'EUR';
  if (/₽|(?:^|[^а-яёіїєґa-z])(?:rub|rur|руб\.?|рубл[а-яё]*)(?=$|[^а-яёіїєґa-z])/i.test(s)) return 'RUB';
  return null;
}

/**
 * Parses numeric amount cells including currency signs, thousand spaces/commas, accounting parentheses, etc.
 */
export function parseSmartAmount(
  val: unknown,
  fallbackCurrency: CurrencyCode
): { amount: number; currency: CurrencyCode; explicitSign: '+' | '-' | null } | null {
  if (val === null || val === undefined || val === '') return null;

  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val === 0) return null;
    // Reject Excel serial dates masquerading as raw numbers when they are huge and integer? No, amounts can be 50000+!
    return {
      amount: Math.round(val * 100) / 100,
      currency: fallbackCurrency,
      explicitSign: val < 0 ? '-' : null,
    };
  }

  let s = String(val).trim();
  if (!s || /^[-–—]+$/.test(s)) return null;
  // Reject strings that look like dates (DD.MM.YYYY, YYYY-MM-DD, DD.MM)
  if (/^\d{1,2}[./\-]\d{1,2}(?:[./\-]\d{2,4})?$/.test(s) || /^\d{4}-\d{2}-\d{2}/.test(s)) {
    return null;
  }

  const detectedCurr = detectCurrencyFromText(s) || fallbackCurrency;
  let isNeg = false;
  let explicitSign: '+' | '-' | null = null;

  if (/^\(.*\)$/.test(s)) {
    isNeg = true;
    explicitSign = '-';
    s = s.slice(1, -1).trim();
  }
  if (/^[−–-]/.test(s)) {
    isNeg = true;
    explicitSign = '-';
    s = s.slice(1).trim();
  } else if (/^\+/.test(s)) {
    explicitSign = '+';
    s = s.slice(1).trim();
  }

  // Strip currency symbols/codes and spaces/NBSP (Cyrillic-safe boundaries)
  const cleaned = s
    .replace(/[₴$€₽]/g, '')
    .replace(/(?:^|[^а-яёіїєґa-z])(?:uah|usd|eur|rub|rur|грн\.?|грив[а-яёіїєґ]*|руб\.?|рубл[а-яё]*|долл?\.?|долар[а-яёіїєґ]*|евро|євро|dollars?|euros?)(?=$|[^а-яёіїєґa-z])/gi, ' ')
    .replace(/[\s\u00A0\u202F\u2009']/g, '')
    .trim();

  if (!cleaned || !/^\d[\d.,]*$/.test(cleaned)) return null;

  // Determine decimal separator vs thousand separators
  let numStr = cleaned;
  const lastComma = numStr.lastIndexOf(',');
  const lastDot = numStr.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      // 1.250,50 -> 1250.50
      numStr = numStr.replace(/\./g, '').replace(',', '.');
    } else {
      // 1,250.50 -> 1250.50
      numStr = numStr.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    const after = numStr.slice(lastComma + 1);
    if (after.length === 3 && numStr.indexOf(',') === lastComma && numStr.length > 4) {
      // e.g. 1,500 -> 1500
      numStr = numStr.replace(/,/g, '');
    } else if (numStr.split(',').length > 2) {
      numStr = numStr.replace(/,/g, '');
    } else {
      numStr = numStr.replace(',', '.');
    }
  } else if (lastDot > -1) {
    if (numStr.split('.').length > 2) {
      numStr = numStr.replace(/\./g, '');
    }
  }

  const parsed = parseFloat(numStr);
  if (!Number.isFinite(parsed) || parsed === 0) return null;
  const signed = isNeg ? -Math.abs(parsed) : parsed;
  return {
    amount: Math.round(signed * 100) / 100,
    currency: detectedCurr,
    explicitSign,
  };
}

function isSummaryRow(row: unknown[]): boolean {
  const joined = row
    .slice(0, 4)
    .map((c) => String(c ?? '').trim().toLowerCase())
    .filter(Boolean)
    .join(' ');
  if (!joined) return false;
  return /^(?:итого|всего|разом|всього|сумм?а|баланс|остаток|залишок|total|subtotal|grand\s+total|summary|balance|net)(?=$|[^а-яёіїєґa-z])/i.test(
    joined
  );
}

function isHeaderKeywordRow(row: unknown[]): boolean {
  let hits = 0;
  for (const cell of row) {
    const s = String(cell ?? '').trim().toLowerCase();
    if (!s) continue;
    if (
      /^(?:дата|date|день|day|число|время|период|сумм?а|amount|total|цена|стоимость|доход[ы]?|дохід|приход|надходження|income|credit|расход[ы]?|витрат[аи]?|уход|expense|debit|категор|category|тип|вид|type|описание|комментар|назначен|статья|название|детали|note|description|comment|title|merchant|валют|currency|сч[её]т|account)/.test(
        s
      )
    ) {
      hits += 1;
    }
  }
  return hits >= 2;
}

function inferTypeFromText(text: string): TxType | null {
  const s = String(text || '').trim().toLowerCase();
  if (!s) return null;
  if (
    /(доход|дохід|приход|надходж|поступл|зачисл|income|credit|inflow|salary|зарплат|офиц[иа]алк|офіціалк|аванс|прибыл|выплат|виплат|\+$)/i.test(
      s
    )
  ) {
    return 'income';
  }
  if (
    !/(снял|сняти|комисси|комісі|купил|покуп|оплат|трат|расход|витрат)/i.test(s) &&
    /(?:^|[^а-яёіїєґa-z])(?:нал(?:\.|ичк[ауие]?|ичными|ом)?|готівк[ауи]?|на\s+карту|на\s+картку)(?=$|[^а-яёіїєґa-z])/i.test(s)
  ) {
    return 'income';
  }
  if (/(расход|витрат|списан|уход|трат|оплат|покуп|expense|debit|outflow|spent|-$)/i.test(s)) {
    return 'expense';
  }
  return null;
}

function isPureSectionBanner(text: string): TxType | null {
  const s = String(text || '').trim().toLowerCase();
  if (!s || s.length > 42) return null;
  if (/^(?:доход[ыі]?|дохід|поступлени[яе]|приход[ы]?|надходження|incomes?|earnings?)(?:\s|$|:|-)/i.test(s)) {
    return 'income';
  }
  if (/^(?:расход[ы]?|витрат[иа]?|трат[ы]?|expenses?|spending)(?:\s|$|:|-)/i.test(s)) {
    return 'expense';
  }
  return null;
}

function resolveCategoryAndTypeForImport(
  rawCategory: string,
  rawTitle: string,
  explicitType: TxType | null
): { type: TxType; category: string } {
  const combined = `${rawCategory} ${rawTitle}`.trim();
  const analysis = analyzeCommentForTransaction(combined, explicitType || 'expense');

  const finalType: TxType = explicitType || (analysis.matched ? analysis.type : 'expense');
  const validList = finalType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  if (analysis.matched && validList.some((c) => c.id === analysis.category)) {
    return { type: finalType, category: analysis.category };
  }

  // Try matching rawCategory directly if combined leaned the other way
  if (rawCategory) {
    const catOnly = analyzeCommentForTransaction(rawCategory, finalType);
    if (catOnly.matched && validList.some((c) => c.id === catOnly.category)) {
      return { type: finalType, category: catOnly.category };
    }
  }

  return {
    type: finalType,
    category: finalType === 'income' ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[7].id,
  };
}

interface ColumnMap {
  dateCol: number;
  amountCol: number;
  incomeCol: number;
  expenseCol: number;
  typeCol: number;
  categoryCol: number;
  titleCol: number;
  currencyCol: number;
}

function mapColumnsFromHeader(headerRow: unknown[]): ColumnMap {
  const map: ColumnMap = {
    dateCol: -1,
    amountCol: -1,
    incomeCol: -1,
    expenseCol: -1,
    typeCol: -1,
    categoryCol: -1,
    titleCol: -1,
    currencyCol: -1,
  };

  headerRow.forEach((raw, idx) => {
    const h = String(raw ?? '').trim().toLowerCase();
    if (!h) return;

    if (map.dateCol < 0 && /(?:дата|date|число|день|day|время|time|when)/i.test(h)) {
      map.dateCol = idx;
      return;
    }
    if (map.currencyCol < 0 && /(?:валют|curr|ccy)/i.test(h)) {
      map.currencyCol = idx;
      return;
    }
    if (map.incomeCol < 0 && /(?:доход|дохід|приход|надходж|поступл|income|credit|inflow|plus)/i.test(h)) {
      map.incomeCol = idx;
      return;
    }
    if (map.expenseCol < 0 && /(?:расход|витрат|уход|списан|трат|expense|debit|outflow|minus)/i.test(h)) {
      map.expenseCol = idx;
      return;
    }
    if (map.amountCol < 0 && /(?:сумм?а|amount|value|price|цена|стоимость|итого|всего|sum)/i.test(h)) {
      map.amountCol = idx;
      return;
    }
    if (map.typeCol < 0 && /^(?:тип|вид|операц|направлен|type|kind|direction)/i.test(h)) {
      map.typeCol = idx;
      return;
    }
    if (map.categoryCol < 0 && /(?:категор|групп|раздел|статья|category|group|tag)/i.test(h)) {
      map.categoryCol = idx;
      return;
    }
    if (
      map.titleCol < 0 &&
      /(?:описан|коммент|назначен|назван|наименован|детал|примечан|место|контрагент|title|desc|note|comment|memo|item|merchant|name)/i.test(h)
    ) {
      map.titleCol = idx;
    }
  });

  return map;
}

/**
 * Detects whether a sheet is a Matrix / Calendar pivot table:
 * Case A: Column 0 is dates (or day numbers) and Header Row columns 1..N are categories/items (e.g. Продукты, Кафе, Такси, Зарплата).
 * Case B: Row 0 columns 1..N are dates (e.g. 01.11, 02.11, 03.11) and Column 0 rows 1..M are categories/items.
 */
function tryParseMatrixSheet(
  rows: unknown[][],
  sheetName: string,
  hintYear: number,
  hintMonth: number | null,
  options: SmartImportOptions,
  idPrefix: string
): { transactions: Transaction[]; layout: 'matrix_rows_dates' | 'matrix_cols_dates' } | null {
  if (rows.length < 2) return null;

  // Find first non-empty row as candidate header
  let headerIdx = -1;
  for (let i = 0; i < Math.min(6, rows.length); i++) {
    const nonEmpty = rows[i].filter((c) => c !== null && c !== undefined && String(c).trim() !== '').length;
    if (nonEmpty >= 3) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) return null;

  const header = rows[headerIdx];
  const dataRows = rows.slice(headerIdx + 1);

  // Case B: Header columns 1..N are dates (at least 3 date headers)
  const colDates: Array<{ col: number; iso: string }> = [];
  for (let c = 1; c < header.length; c++) {
    const iso = parseSmartDate(header[c], hintYear, hintMonth, hintMonth !== null);
    if (iso) colDates.push({ col: c, iso });
  }
  if (colDates.length >= 3) {
    const txs: Transaction[] = [];
    let currentSectionType: TxType | null = null;

    dataRows.forEach((row, rIdx) => {
      if (!row || row.length === 0) return;
      if (isSummaryRow(row)) return;
      const rowLabel = String(row[0] ?? '').trim();
      if (!rowLabel) return;

      // Check if this row is a section header ("Доходы", "Расходы") with no numbers
      const hasAnyNumber = colDates.some(({ col }) => parseSmartAmount(row[col], options.defaultCurrency) !== null);
      if (!hasAnyNumber) {
        const secType = inferTypeFromText(rowLabel);
        if (secType) currentSectionType = secType;
        return;
      }

      const resolved = resolveCategoryAndTypeForImport(rowLabel, rowLabel, currentSectionType);
      colDates.forEach(({ col, iso }) => {
        const amt = parseSmartAmount(row[col], options.defaultCurrency);
        if (!amt) return;
        const absAmt = Math.abs(amt.amount);
        const type: TxType =
          amt.explicitSign === '-'
            ? 'expense'
            : amt.explicitSign === '+'
              ? 'income'
              : resolved.type;
        const finalRes =
          type !== resolved.type
            ? resolveCategoryAndTypeForImport(rowLabel, rowLabel, type)
            : resolved;
        txs.push({
          id: `${idPrefix}_mc_${rIdx}_${col}`,
          title: rowLabel,
          amount: absAmt,
          currency: amt.currency,
          amountUAH: toUAH(absAmt, amt.currency, options.rates),
          type: finalRes.type,
          category: finalRes.category,
          date: iso,
        });
      });
    });

    if (txs.length > 0) return { transactions: txs, layout: 'matrix_cols_dates' };
  }

  // Case A: Column 0 rows are dates, Header columns 1..N are category/item names (NOT standard transaction headers like Сумма/Категория/Описание)
  const colMap = mapColumnsFromHeader(header);
  const looksLikeStandardTable =
    colMap.amountCol >= 0 || (colMap.incomeCol >= 0 && colMap.expenseCol >= 0 && header.filter((c) => String(c ?? '').trim()).length <= 6);

  if (!looksLikeStandardTable) {
    const candidateCols: Array<{ col: number; label: string }> = [];
    for (let c = 1; c < header.length; c++) {
      const label = String(header[c] ?? '').trim();
      if (!label) continue;
      if (/^(?:итого|всего|разом|баланс|остаток|total|balance|comment|комментарий|примечание)/i.test(label)) {
        continue;
      }
      candidateCols.push({ col: c, label });
    }

    if (candidateCols.length >= 2) {
      let validDateRows = 0;
      const txs: Transaction[] = [];
      const col0IsDateHeader = /(?:дата|date|день|day|число)/i.test(String(header[0] ?? ''));
      const allowBareDay = col0IsDateHeader && hintMonth !== null;

      dataRows.forEach((row, rIdx) => {
        if (!row || row.length === 0 || isSummaryRow(row)) return;
        const iso = parseSmartDate(row[0], hintYear, hintMonth, allowBareDay);
        if (!iso) return;
        validDateRows += 1;

        candidateCols.forEach(({ col, label }) => {
          const amt = parseSmartAmount(row[col], options.defaultCurrency);
          if (!amt) return;
          const absAmt = Math.abs(amt.amount);
          const explicitType =
            amt.explicitSign === '-'
              ? 'expense'
              : amt.explicitSign === '+'
                ? 'income'
                : inferTypeFromText(label);
          const resolved = resolveCategoryAndTypeForImport(label, label, explicitType);
          txs.push({
            id: `${idPrefix}_mr_${rIdx}_${col}`,
            title: label,
            amount: absAmt,
            currency: amt.currency,
            amountUAH: toUAH(absAmt, amt.currency, options.rates),
            type: resolved.type,
            category: resolved.category,
            date: iso,
          });
        });
      });

      if (validDateRows >= 1 && txs.length > 0) {
        return { transactions: txs, layout: 'matrix_rows_dates' };
      }
    }
  }

  void sheetName;
  return null;
}

/**
 * Detects side-by-side table blocks separated by one or more completely empty divider columns
 * (e.g. Expenses in cols A-C, blank col D, Incomes in cols E-G).
 */
function splitSideBySideBands(rows: unknown[][], defaultCurrency: CurrencyCode): Array<{ startCol: number; endCol: number }> | null {
  const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  if (maxCols < 5) return null;

  const colFilledCount = new Array<number>(maxCols).fill(0);
  const colHasAmt = new Array<boolean>(maxCols).fill(false);

  for (const row of rows) {
    for (let c = 0; c < maxCols; c++) {
      const cell = row[c];
      if (cell !== null && cell !== undefined && String(cell).trim() !== '') {
        colFilledCount[c] += 1;
        if (parseSmartAmount(cell, defaultCurrency)) colHasAmt[c] = true;
      }
    }
  }

  // Group contiguous populated column runs separated by empty columns
  const bands: Array<{ startCol: number; endCol: number }> = [];
  let start = -1;
  for (let c = 0; c < maxCols; c++) {
    const empty = colFilledCount[c] === 0;
    if (!empty && start < 0) {
      start = c;
    } else if (empty && start >= 0) {
      bands.push({ startCol: start, endCol: c - 1 });
      start = -1;
    }
  }
  if (start >= 0) {
    bands.push({ startCol: start, endCol: maxCols - 1 });
  }

  if (bands.length < 2) return null;
  // Every band that looks like a standalone table must have width >= 2 and at least one numeric amount
  const validBands = bands.filter((b) => {
    if (b.endCol - b.startCol + 1 < 2) return false;
    for (let c = b.startCol; c <= b.endCol; c++) {
      if (colHasAmt[c]) return true;
    }
    return false;
  });

  return validBands.length >= 2 ? validBands : null;
}

function parseSingleBandSheet(
  nonEmptyRows: unknown[][],
  hintYear: number,
  hintMonth: number | null,
  fallbackDate: string,
  options: SmartImportOptions,
  idPrefix: string
): {
  transactions: Transaction[];
  layout: SmartImportResult['detectedLayout'];
  skippedRows: number;
} {
  // Find header row (if present) within the first 8 rows
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(8, nonEmptyRows.length); i++) {
    if (isHeaderKeywordRow(nonEmptyRows[i])) {
      headerRowIdx = i;
      break;
    }
  }

  // Scan rows BEFORE headerRowIdx for initial section banner ("Доходы" / "Расходы") or banner date
  let currentSectionType: TxType | null = null;
  let lastValidDate = fallbackDate;
  if (headerRowIdx > 0) {
    for (let i = 0; i < headerRowIdx; i++) {
      for (const cell of nonEmptyRows[i]) {
        const sec = isPureSectionBanner(String(cell ?? ''));
        if (sec) currentSectionType = sec;
        const dt = extractEmbeddedBannerDate(cell, hintYear, hintMonth);
        if (dt) lastValidDate = dt;
      }
    }
  }

  const colMap: ColumnMap =
    headerRowIdx >= 0
      ? mapColumnsFromHeader(nonEmptyRows[headerRowIdx])
      : {
          dateCol: -1,
          amountCol: -1,
          incomeCol: -1,
          expenseCol: -1,
          typeCol: -1,
          categoryCol: -1,
          titleCol: -1,
          currencyCol: -1,
        };

  const explicitDateHeader = colMap.dateCol >= 0;
  const dataRows = headerRowIdx >= 0 ? nonEmptyRows.slice(headerRowIdx + 1) : nonEmptyRows;

  // Heuristic column discovery when header is absent or partial
  const maxCols = dataRows.reduce((m, r) => Math.max(m, r.length), 0);
  if (colMap.dateCol < 0 || (colMap.amountCol < 0 && colMap.incomeCol < 0 && colMap.expenseCol < 0)) {
    const colDateScore = new Array<number>(maxCols).fill(0);
    const colAmtScore = new Array<number>(maxCols).fill(0);
    const colTextScore = new Array<number>(maxCols).fill(0);
    const sample = dataRows.slice(0, 40);

    for (const row of sample) {
      if (isSummaryRow(row)) continue;
      // Ignore pure group-banner rows (e.g. standalone date row "03.11.2026" above items in Col 0)
      // so they do not misclassify the item-title column as a pure date column!
      const hasSampleAmt = row.some(
        (cell) =>
          cell !== null &&
          cell !== undefined &&
          String(cell).trim() !== '' &&
          !parseSmartDate(cell, hintYear, hintMonth, false, false) &&
          parseSmartAmount(cell, options.defaultCurrency) !== null
      );
      if (!hasSampleAmt) continue;
      for (let c = 0; c < maxCols; c++) {
        const cell = row[c];
        if (cell === null || cell === undefined || String(cell).trim() === '') continue;
        // Disable raw-number serial guessing here so 40000..55000 salaries never score as dates
        if (parseSmartDate(cell, hintYear, hintMonth, false, false)) {
          colDateScore[c] += 2;
        } else if (parseSmartAmount(cell, options.defaultCurrency)) {
          colAmtScore[c] += 2;
        } else if (String(cell).trim().length >= 2) {
          colTextScore[c] += 1;
        }
      }
    }

    if (colMap.dateCol < 0) {
      let bestC = -1;
      let bestS = 0;
      for (let c = 0; c < maxCols; c++) {
        if (colDateScore[c] > bestS && colDateScore[c] >= colAmtScore[c]) {
          bestS = colDateScore[c];
          bestC = c;
        }
      }
      if (bestS > 0) colMap.dateCol = bestC;
    }

    if (colMap.amountCol < 0 && colMap.incomeCol < 0 && colMap.expenseCol < 0) {
      let bestC = -1;
      let bestS = 0;
      for (let c = 0; c < maxCols; c++) {
        if (c === colMap.dateCol) continue;
        if (colAmtScore[c] > bestS) {
          bestS = colAmtScore[c];
          bestC = c;
        }
      }
      if (bestS > 0) colMap.amountCol = bestC;
    }

    if (colMap.titleCol < 0) {
      let bestC = -1;
      let bestS = 0;
      for (let c = 0; c < maxCols; c++) {
        if (
          c === colMap.dateCol ||
          c === colMap.amountCol ||
          c === colMap.incomeCol ||
          c === colMap.expenseCol ||
          c === colMap.typeCol ||
          c === colMap.currencyCol
        ) {
          continue;
        }
        if (colTextScore[c] > bestS) {
          bestS = colTextScore[c];
          bestC = c;
        }
      }
      if (bestS > 0) colMap.titleCol = bestC;
    }
  }

  const isSplitColumns = colMap.incomeCol >= 0 || colMap.expenseCol >= 0;
  const transactions: Transaction[] = [];
  let skippedRows = 0;

  dataRows.forEach((row, rIdx) => {
    if (!row || row.length === 0) {
      skippedRows += 1;
      return;
    }

    // Check if this row is a pure banner row (section title like "Доходы" / "Расходы" or a standalone date above a group)
    const rowHasAmount = row.some((cell, idx) => {
      if (idx === colMap.dateCol && explicitDateHeader) return false;
      if (parseSmartDate(cell, hintYear, hintMonth, false, false)) return false;
      return parseSmartAmount(cell, options.defaultCurrency) !== null;
    });

    if (!rowHasAmount) {
      let updatedMeta = false;
      for (const cell of row) {
        const txt = String(cell ?? '').trim();
        if (!txt) continue;
        const sec = isPureSectionBanner(txt);
        if (sec) {
          currentSectionType = sec;
          updatedMeta = true;
        }
        const bannerDate = extractEmbeddedBannerDate(cell, hintYear, hintMonth);
        if (bannerDate) {
          lastValidDate = bannerDate;
          updatedMeta = true;
        }
      }
      if (updatedMeta || isSummaryRow(row)) {
        skippedRows += 1;
        return;
      }
    }

    if (isSummaryRow(row)) {
      skippedRows += 1;
      return;
    }

    // Resolve currency column if present
    let rowCurrency = options.defaultCurrency;
    if (colMap.currencyCol >= 0) {
      const cFromCol = detectCurrencyFromText(String(row[colMap.currencyCol] ?? ''));
      if (cFromCol) rowCurrency = cFromCol;
    }

    // Resolve amount column index for single-amount rows first so date scanning can check to the right & left of it
    let usedAmtCol = colMap.amountCol;
    let amtParsed =
      !isSplitColumns && colMap.amountCol >= 0 ? parseSmartAmount(row[colMap.amountCol], rowCurrency) : null;
    if (!isSplitColumns && !amtParsed) {
      for (let c = 0; c < row.length; c++) {
        if (c === colMap.dateCol || c === colMap.typeCol || c === colMap.currencyCol) continue;
        if (parseSmartDate(row[c], hintYear, hintMonth, false, false)) continue;
        const cand = parseSmartAmount(row[c], rowCurrency);
        if (cand) {
          amtParsed = cand;
          usedAmtCol = c;
          break;
        }
      }
    }

    // Resolve date:
    // 1) primary date column (can be left OR right of amount),
    // 2) scan cells directly to the RIGHT of amount (e.g. [Описание | Сумма | Дата]),
    // 3) scan any other non-amount cell in the row,
    // 4) inherit nearest group banner date from above (`lastValidDate`).
    let dateIso: string | null = null;
    if (colMap.dateCol >= 0) {
      dateIso = parseSmartDate(
        row[colMap.dateCol],
        hintYear,
        hintMonth,
        hintMonth !== null && explicitDateHeader,
        explicitDateHeader
      );
    }
    if (!dateIso && usedAmtCol >= 0) {
      for (let c = usedAmtCol + 1; c < row.length; c++) {
        if (c === colMap.incomeCol || c === colMap.expenseCol) continue;
        const candidate = parseSmartDate(row[c], hintYear, hintMonth, false, false);
        if (candidate) {
          dateIso = candidate;
          break;
        }
      }
    }
    if (!dateIso) {
      for (let c = 0; c < row.length; c++) {
        if (c === usedAmtCol || c === colMap.amountCol || c === colMap.incomeCol || c === colMap.expenseCol) continue;
        const candidate = parseSmartDate(row[c], hintYear, hintMonth, false, false);
        if (candidate) {
          dateIso = candidate;
          break;
        }
      }
    }
    if (dateIso) {
      lastValidDate = dateIso;
    } else {
      dateIso = lastValidDate;
    }

    // Resolve category & title text
    const rawCat = colMap.categoryCol >= 0 ? String(row[colMap.categoryCol] ?? '').trim() : '';
    let rawTitle = colMap.titleCol >= 0 ? String(row[colMap.titleCol] ?? '').trim() : '';
    if (!rawTitle && rawCat) rawTitle = rawCat;
    if (!rawTitle) {
      for (let c = 0; c < row.length; c++) {
        if (
          c === usedAmtCol ||
          c === colMap.amountCol ||
          c === colMap.incomeCol ||
          c === colMap.expenseCol ||
          c === colMap.typeCol ||
          c === colMap.currencyCol
        ) {
          continue;
        }
        const txt = String(row[c] ?? '').trim();
        if (
          txt.length >= 2 &&
          !parseSmartDate(txt, hintYear, hintMonth, false, false) &&
          !parseSmartAmount(txt, rowCurrency)
        ) {
          rawTitle = txt;
          break;
        }
      }
    }

    // Case 1: Split Income / Expense columns
    if (isSplitColumns) {
      let emitted = false;
      if (colMap.incomeCol >= 0) {
        const incAmt = parseSmartAmount(row[colMap.incomeCol], rowCurrency);
        if (incAmt && Math.abs(incAmt.amount) > 0) {
          const absAmt = Math.abs(incAmt.amount);
          const resolved = resolveCategoryAndTypeForImport(rawCat, rawTitle, 'income');
          transactions.push({
            id: `${idPrefix}_inc_${rIdx}`,
            title: rawTitle || resolved.category.replace(/^[^\s]+\s/, ''),
            amount: absAmt,
            currency: incAmt.currency,
            amountUAH: toUAH(absAmt, incAmt.currency, options.rates),
            type: 'income',
            category: resolved.category,
            date: dateIso,
          });
          emitted = true;
        }
      }
      if (colMap.expenseCol >= 0) {
        const expAmt = parseSmartAmount(row[colMap.expenseCol], rowCurrency);
        if (expAmt && Math.abs(expAmt.amount) > 0) {
          const absAmt = Math.abs(expAmt.amount);
          const resolved = resolveCategoryAndTypeForImport(rawCat, rawTitle, 'expense');
          transactions.push({
            id: `${idPrefix}_exp_${rIdx}`,
            title: rawTitle || resolved.category.replace(/^[^\s]+\s/, ''),
            amount: absAmt,
            currency: expAmt.currency,
            amountUAH: toUAH(absAmt, expAmt.currency, options.rates),
            type: 'expense',
            category: resolved.category,
            date: dateIso,
          });
          emitted = true;
        }
      }
      if (!emitted) skippedRows += 1;
      return;
    }

    // Case 2: Single Amount column
    if (!amtParsed || Math.abs(amtParsed.amount) === 0) {
      skippedRows += 1;
      return;
    }

    const absAmt = Math.abs(amtParsed.amount);
    const typeColStr = colMap.typeCol >= 0 ? String(row[colMap.typeCol] ?? '') : '';
    let explicitType: TxType | null = inferTypeFromText(typeColStr);
    if (!explicitType) {
      if (amtParsed.explicitSign === '-') explicitType = 'expense';
      else if (amtParsed.explicitSign === '+') explicitType = 'income';
    }
    if (!explicitType && currentSectionType) {
      explicitType = currentSectionType;
    }
    if (!explicitType) {
      const catOrTitleType = inferTypeFromText(`${rawCat} ${rawTitle}`);
      if (catOrTitleType) explicitType = catOrTitleType;
    }

    const resolved = resolveCategoryAndTypeForImport(rawCat, rawTitle, explicitType);
    transactions.push({
      id: `${idPrefix}_r_${rIdx}`,
      title: rawTitle || resolved.category.replace(/^[^\s]+\s/, ''),
      amount: absAmt,
      currency: amtParsed.currency,
      amountUAH: toUAH(absAmt, amtParsed.currency, options.rates),
      type: resolved.type,
      category: resolved.category,
      date: dateIso,
    });
  });

  return {
    transactions,
    layout: transactions.length === 0 ? 'none' : isSplitColumns ? 'split_columns' : 'transactional',
    skippedRows,
  };
}

function parseRowsSheet(
  rows: unknown[][],
  sheetName: string,
  options: SmartImportOptions,
  sheetIdx: number
): {
  transactions: Transaction[];
  layout: SmartImportResult['detectedLayout'];
  skippedRows: number;
} {
  const now = options.now || new Date();
  const fallbackDate = todayIso(now);
  const { year: hintYear, month: hintMonth } = inferPeriodFromSheetName(sheetName, now);
  const idPrefix = `tx_xls_${Date.now()}_${sheetIdx}`;

  const nonEmptyRows = rows.filter(
    (r) => Array.isArray(r) && r.some((c) => c !== null && c !== undefined && String(c).trim() !== '')
  );
  if (nonEmptyRows.length === 0) {
    return { transactions: [], layout: 'none', skippedRows: 0 };
  }

  // 1. Check if this sheet is a Matrix/Calendar layout first
  const matrixRes = tryParseMatrixSheet(nonEmptyRows, sheetName, hintYear, hintMonth, options, idPrefix);
  if (matrixRes) {
    return { transactions: matrixRes.transactions, layout: matrixRes.layout, skippedRows: 0 };
  }

  // 2. Check if this sheet has side-by-side table blocks (e.g. Expenses on left, blank divider col, Incomes on right)
  const bands = splitSideBySideBands(nonEmptyRows, options.defaultCurrency);
  if (bands) {
    const combinedTx: Transaction[] = [];
    let totalSkipped = 0;
    bands.forEach((band, bIdx) => {
      const slicedRows = nonEmptyRows
        .map((r) => r.slice(band.startCol, band.endCol + 1))
        .filter((r) => r.some((c) => c !== null && c !== undefined && String(c).trim() !== ''));
      const res = parseSingleBandSheet(
        slicedRows,
        hintYear,
        hintMonth,
        fallbackDate,
        options,
        `${idPrefix}_b${bIdx}`
      );
      combinedTx.push(...res.transactions);
      totalSkipped += res.skippedRows;
    });
    if (combinedTx.length > 0) {
      return {
        transactions: combinedTx,
        layout: 'split_columns',
        skippedRows: totalSkipped,
      };
    }
  }

  // 3. Single-band parsing (supports dates above groups, dates right of amounts, section banners)
  return parseSingleBandSheet(nonEmptyRows, hintYear, hintMonth, fallbackDate, options, idPrefix);
}

/**
 * Parses a raw CSV / TSV / pasted spreadsheet text into NeuroMint transactions.
 */
export function parseSpreadsheetText(text: string, options: SmartImportOptions): SmartImportResult {
  const clean = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!clean) {
    return { transactions: [], sheetsProcessed: [], detectedLayout: 'none', skippedRows: 0 };
  }

  // Detect delimiter (tab, semicolon, or comma)
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const sample = lines.slice(0, 10).join('\n');
  const tabs = (sample.match(/\t/g) || []).length;
  const semis = (sample.match(/;/g) || []).length;
  const commas = (sample.match(/,/g) || []).length;
  const delim = tabs >= semis && tabs >= commas && tabs > 0 ? '\t' : semis >= commas && semis > 0 ? ';' : ',';

  const rows: string[][] = lines.map((line) => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delim && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  });

  const res = parseRowsSheet(rows, 'Sheet1', options, 0);
  return {
    transactions: res.transactions,
    sheetsProcessed: res.transactions.length > 0 ? ['CSV'] : [],
    detectedLayout: res.layout,
    skippedRows: res.skippedRows,
  };
}

/**
 * Parses an Excel (.xlsx, .xls, .ods) or CSV/TSV binary ArrayBuffer / Uint8Array using SheetJS.
 */
export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string,
  options: SmartImportOptions
): SmartImportResult {
  const lowerName = String(fileName || '').toLowerCase();
  if (lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt')) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    let text = new TextDecoder('utf-8').decode(bytes);
    // Fallback to Windows-1251 if UTF-8 produced replacement characters (common in Russian Excel CSV exports)
    if (text.includes('\uFFFD')) {
      try {
        text = new TextDecoder('windows-1251').decode(bytes);
      } catch {
        // keep utf-8
      }
    }
    return parseSpreadsheetText(text, options);
  }

  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const allTx: Transaction[] = [];
  const sheetsProcessed: string[] = [];
  const layouts = new Set<SmartImportResult['detectedLayout']>();
  let totalSkipped = 0;

  wb.SheetNames.forEach((name, idx) => {
    const sheet = wb.Sheets[name];
    if (!sheet) return;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' });
    const parsed = parseRowsSheet(rows, name, options, idx);
    if (parsed.transactions.length > 0) {
      allTx.push(...parsed.transactions);
      sheetsProcessed.push(name);
      layouts.add(parsed.layout);
      totalSkipped += parsed.skippedRows;
    }
  });

  const detectedLayout: SmartImportResult['detectedLayout'] =
    layouts.size === 0 ? 'none' : layouts.size === 1 ? [...layouts][0] : 'mixed';

  return {
    transactions: allTx,
    sheetsProcessed,
    detectedLayout,
    skippedRows: totalSkipped,
  };
}
