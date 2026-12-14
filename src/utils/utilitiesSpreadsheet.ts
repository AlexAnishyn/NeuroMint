import * as XLSX from 'xlsx';
import { KNOWN_CURRENCIES, pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, UtilityRecord } from '../types';
import { pad2 } from './analyticsMath';
import { toUAH } from './currency';
import { inferPeriodFromSheetName, parseSmartDate } from './smartSpreadsheetParser';
import { normalizeUtilityServiceKey, sanitizeUtilityRecord } from './utilities';

export interface UtilitiesTemplateData {
  mainSheetName: string;
  guideSheetName: string;
  headers: string[];
  formatHintRow: string[];
  sampleRows: Array<Array<string | number>>;
  currencies: CurrencyCode[];
  guideRows: string[][];
}

export interface UtilitiesSpreadsheetArtifact {
  buffer: ArrayBuffer;
  fileName: string;
}

export interface UtilitiesImportResult {
  records: UtilityRecord[];
  sheetsProcessed: string[];
  detectedLayout: 'tabular' | 'matrix' | 'json' | 'none';
  skippedRows: number;
}

/**
 * Defined localized Utilities spreadsheet format (5 clear columns, zero categories):
 * Date | Service | Amount | Currency | Meter / Note
 */
export function buildUtilitiesTemplateRows(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): UtilitiesTemplateData {
  const curr: CurrencyCode = defaultCurrency || 'UAH';
  const currencies: CurrencyCode[] = [
    curr,
    ...KNOWN_CURRENCIES.filter((c) => c !== curr),
  ];
  const ym = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
  const isLowDenom = curr === 'USD' || curr === 'EUR';

  const headers = [
    pickLang(lang, 'Date', 'Дата', 'Дата'),
    pickLang(lang, 'Service', 'Услуга', 'Послуга'),
    pickLang(lang, 'Amount', 'Сумма', 'Сума'),
    pickLang(lang, 'Currency', 'Валюта', 'Валюта'),
  ];

  // Zero digits in Row 2 so parser safely skips it even if kept in the uploaded sheet
  const formatHintRow = [
    pickLang(lang, 'YYYY-MM-DD', 'ГГГГ-ММ-ДД', 'РРРР-ММ-ДД'),
    pickLang(lang, 'Electricity, Water, Gas, Intercom...', 'Свет, Вода, Газ, Домофон...', 'Світло, Вода, Газ, Домофон...'),
    pickLang(lang, 'Number only', 'Только число', 'Тільки число'),
    currencies.slice(0, 3).join(' / '),
  ];

  const sampleRows: Array<Array<string | number>> = [
    [
      `${ym}-05`,
      pickLang(lang, 'Electricity', 'Свет', 'Світло'),
      isLowDenom ? 35 : 650,
      curr,
    ],
    [
      `${ym}-07`,
      pickLang(lang, 'Water', 'Вода', 'Вода'),
      isLowDenom ? 12 : 240,
      curr,
    ],
    [
      `${ym}-10`,
      pickLang(lang, 'Intercom', 'Домофон', 'Домофон'),
      isLowDenom ? 5 : 120,
      curr,
    ],
  ];

  const guideRows: string[][] = [
    [
      pickLang(
        lang,
        'How to fill the NeuroMint Utilities template',
        'Как заполнять таблицу коммуналки NeuroMint',
        'Як заповнювати таблицю комуналки NeuroMint'
      ),
    ],
    [
      pickLang(
        lang,
        '1. Fill one utility payment per row (amounts only): Date, Service (Electricity, Water, Gas, Intercom, Internet...), Amount, Currency.',
        '1. Заполняйте по одной строке на платёж (чисто суммы): Дата, Услуга (Свет, Вода, Газ, Домофон, Интернет...), Сумма, Валюта.',
        '1. Заповнюйте по одному рядку на платіж (лише суми): Дата, Послуга (Світло, Вода, Газ, Домофон, Інтернет...), Сума, Валюта.'
      ),
    ],
    [
      pickLang(
        lang,
        '2. Rows 3–5 are ready examples. Replace them with relatives’ utility payments or continue below.',
        '2. Строки 3–5 — это готовые примеры. Замените их на суммы родственников или продолжайте ниже.',
        '2. Рядки 3–5 — це готові приклади. Замініть їх на суми родичів або продовжуйте нижче.'
      ),
    ],
    [
      pickLang(
        lang,
        '3. Uploaded bills do NOT change your personal balance — they automatically combine with your "Utilities" expenses in Analytics.',
        '3. Загруженные суммы НЕ вычитаются из вашего личного баланса, но автоматически складываются с вашими расходами «Коммуналка» в Аналитике.',
        '3. Завантажені суми НЕ віднімаються з вашого особистого балансу, але автоматично складаються з вашими витратами «Комуналка» в Аналітиці.'
      ),
    ],
    [
      pickLang(
        lang,
        '4. To upload into NeuroMint: in Google Sheets click File -> Download -> Microsoft Excel (.xlsx) or CSV, then open Utilities -> Table -> Upload.',
        '4. Чтобы загрузить в NeuroMint: в Google Таблицах нажмите Файл -> Скачать -> Microsoft Excel (.xlsx) или CSV, затем во вкладке «Коммуналка» нажмите «Таблица» -> «Загрузить».',
        '4. Щоб завантажити в NeuroMint: у Google Таблицях натисніть Файл -> Завантажити -> Microsoft Excel (.xlsx) або CSV, потім у вкладці «Комуналка» натисніть «Таблиця» -> «Завантажити».'
      ),
    ],
  ];

  return {
    mainSheetName: pickLang(lang, 'Utilities', 'Коммуналка', 'Комуналка'),
    guideSheetName: pickLang(lang, 'Guide', 'Подсказка', 'Підказка'),
    headers,
    formatHintRow,
    sampleRows,
    currencies,
    guideRows,
  };
}

/**
 * Builds a ready-to-fill .xlsx template workbook specifically for the Utilities tab.
 */
export function buildUtilitiesTemplateBuffer(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): UtilitiesSpreadsheetArtifact {
  const tpl = buildUtilitiesTemplateRows(lang, defaultCurrency, now);
  const blankRows: string[][] = Array.from({ length: 25 }, () => ['', '', '', '']);
  const ws = XLSX.utils.aoa_to_sheet([
    tpl.headers,
    tpl.formatHintRow,
    ...tpl.sampleRows,
    ...blankRows,
  ]);
  ws['!cols'] = [
    { wch: 15 },
    { wch: 24 },
    { wch: 15 },
    { wch: 13 },
  ];

  const guideWs = XLSX.utils.aoa_to_sheet(tpl.guideRows);
  guideWs['!cols'] = [{ wch: 92 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, tpl.mainSheetName);
  XLSX.utils.book_append_sheet(wb, guideWs, tpl.guideSheetName);

  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const fileName = pickLang(
    lang,
    'NeuroMint_Utilities_Template.xlsx',
    'NeuroMint_Шаблон_Коммуналка.xlsx',
    'NeuroMint_Шаблон_Комуналка.xlsx'
  );
  return { buffer, fileName };
}

/**
 * Exports Utilities records into a clean, re-importable 4-column Excel (.xlsx) file.
 */
export function buildUtilitiesExportBuffer(
  utilities: UtilityRecord[],
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): UtilitiesSpreadsheetArtifact {
  const tpl = buildUtilitiesTemplateRows(lang, defaultCurrency, now);
  const sorted = [...utilities].sort(
    (a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id)
  );
  const rows: Array<Array<string | number>> = sorted.map((u) => [
    u.date,
    u.title,
    u.amount,
    u.currency || defaultCurrency,
  ]);

  const ws = XLSX.utils.aoa_to_sheet([tpl.headers, ...rows]);
  ws['!cols'] = [
    { wch: 15 },
    { wch: 24 },
    { wch: 15 },
    { wch: 13 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, tpl.mainSheetName);

  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const stamp = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const fileName = pickLang(
    lang,
    `NeuroMint_Utilities_${stamp}.xlsx`,
    `NeuroMint_Коммуналка_${stamp}.xlsx`,
    `NeuroMint_Комуналка_${stamp}.xlsx`
  );
  return { buffer, fileName };
}

export function buildUtilitiesExportJson(utilities: UtilityRecord[]): string {
  return JSON.stringify(
    {
      version: 'neuromint-utilities-v1',
      app: 'NeuroMint',
      exportedAt: new Date().toISOString(),
      utilities,
    },
    null,
    2
  );
}

function parseNumericAmount(
  val: unknown,
  defaultCurrency: CurrencyCode
): { amount: number; currency: CurrencyCode | null } | null {
  if (typeof val === 'number' && Number.isFinite(val)) {
    const abs = Math.abs(val);
    return abs > 0 ? { amount: Math.round(abs * 100) / 100, currency: null } : null;
  }
  const str = String(val ?? '').trim();
  if (!str) return null;

  let currency: CurrencyCode | null = null;
  if (/\$|usd|дол/i.test(str)) currency = 'USD';
  else if (/€|eur|евро|євро/i.test(str)) currency = 'EUR';
  else if (/₽|rub|руб/i.test(str)) currency = 'RUB';
  else if (/₴|uah|грн/i.test(str)) currency = 'UAH';

  // Reject date-like strings such as 2026-11-05 or 05.11.2026
  if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(str) || /^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(str)) {
    return null;
  }

  let cleaned = str
    .replace(/[\s\u00A0\u202F]/g, '')
    .replace(/(uah|usd|eur|rub|грн|руб|дол|евро|євро|₴|\$|€|₽)/gi, '')
    .replace(/[^\d.,\-+]/g, '');
  if (!cleaned) return null;

  // Handle thousand separators vs decimal commas
  if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (cleaned.includes(',')) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      cleaned = `${parts[0]}.${parts[1]}`;
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num) || Math.abs(num) <= 0) return null;
  return {
    amount: Math.round(Math.abs(num) * 100) / 100,
    currency: currency || (defaultCurrency ? null : null),
  };
}

function parseCurrencyCode(val: unknown): CurrencyCode | null {
  const s = String(val ?? '').trim().toUpperCase();
  if (!s) return null;
  if (s === 'UAH' || s === '₴' || s.startsWith('ГРН')) return 'UAH';
  if (s === 'USD' || s === '$' || s.startsWith('ДОЛ')) return 'USD';
  if (s === 'EUR' || s === '€' || s.startsWith('ЕВР') || s.startsWith('ЄВР')) return 'EUR';
  if (s === 'RUB' || s === '₽' || s.startsWith('РУБ')) return 'RUB';
  return null;
}

const SUMMARY_ROW_RE =
  /^(итого|всего|разом|всього|сума|сумма|total|subtotal|sum|balance|баланс)(?=$|[\s:.,;(\-])/i;

function isGuideSheetName(name: string): boolean {
  return /^(подсказка|підказка|guide|help|инструкция|інструкція|readme)$/i.test(name.trim());
}

/**
 * Parses Utilities data from Excel (.xlsx/.xls/.ods), CSV/TSV, or JSON files.
 * Supports both:
 * 1) Standard Utilities table (Date | Service | Amount | Currency | Meter / Note)
 * 2) Matrix layout (rows = dates/months, columns = utility service names like Свет, Газ, Вода)
 */
export function parseUtilitiesSpreadsheetBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  opts: {
    defaultCurrency: CurrencyCode;
    rates: ExchangeRates;
    now?: Date;
  }
): UtilitiesImportResult {
  const now = opts.now || new Date();
  const fallbackDate = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  // 0. Check if JSON file
  const lowerName = (fileName || '').toLowerCase();
  if (lowerName.endsWith('.json')) {
    try {
      const text = new TextDecoder('utf-8').decode(new Uint8Array(buffer)).replace(/^\uFEFF/, '').trim();
      const parsed = JSON.parse(text);
      const rawArr: unknown[] = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { utilities?: unknown[] }).utilities)
          ? (parsed as { utilities: unknown[] }).utilities
          : [];
      const records: UtilityRecord[] = [];
      let skippedRows = 0;
      for (let i = 0; i < rawArr.length; i += 1) {
        const rec = sanitizeUtilityRecord(rawArr[i], opts.rates, fallbackDate, opts.defaultCurrency, i);
        if (rec) records.push(rec);
        else skippedRows += 1;
      }
      return {
        records,
        sheetsProcessed: [fileName || 'JSON'],
        detectedLayout: records.length ? 'json' : 'none',
        skippedRows,
      };
    } catch {
      return { records: [], sheetsProcessed: [], detectedLayout: 'none', skippedRows: 0 };
    }
  }

  let wb: XLSX.WorkBook;
  try {
    const bytes = new Uint8Array(buffer);
    const isTextLike = /\.(csv|tsv|txt)$/i.test(lowerName);
    if (isTextLike) {
      const text = new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
      wb = XLSX.read(text, { type: 'string', cellDates: false });
    } else {
      wb = XLSX.read(bytes, { type: 'array', cellDates: false });
    }
  } catch {
    return { records: [], sheetsProcessed: [], detectedLayout: 'none', skippedRows: 0 };
  }

  const allRecords: UtilityRecord[] = [];
  const sheetsProcessed: string[] = [];
  let skippedRows = 0;
  let layout: UtilitiesImportResult['detectedLayout'] = 'none';

  const fileHint = inferPeriodFromSheetName(fileName, now);

  for (const sheetName of wb.SheetNames) {
    if (isGuideSheetName(sheetName)) continue;
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      raw: true,
      defval: '',
    });
    if (!matrix || matrix.length === 0) continue;

    const sheetHint = inferPeriodFromSheetName(sheetName, now);
    const hintYear = sheetHint.explicitYear ? sheetHint.year : fileHint.year;
    const hintMonth = sheetHint.month !== null ? sheetHint.month : fileHint.month;

    // Detect header row within first 10 rows
    let headerRowIdx = -1;
    let dateCol = -1;
    let serviceCol = -1;
    let amountCol = -1;
    let currencyCol = -1;
    let noteCol = -1;

    for (let r = 0; r < Math.min(10, matrix.length); r += 1) {
      const row = matrix[r];
      if (!Array.isArray(row)) continue;
      let dCol = -1;
      let sCol = -1;
      let aCol = -1;
      let cCol = -1;
      let nCol = -1;
      for (let c = 0; c < row.length; c += 1) {
        const cell = String(row[c] ?? '').trim().toLowerCase();
        if (!cell) continue;
        if (dCol < 0 && /^(дата|date|день|месяц|місяць|period|период|період)/.test(cell)) dCol = c;
        else if (
          sCol < 0 &&
          /^(услуга|послуга|service|назван|назва|статья|стаття|коммунал|комунал|описан|опис|назначен|вид|type|utility|bill|item)/.test(
            cell
          )
        ) {
          sCol = c;
        } else if (
          aCol < 0 &&
          /^(сумма|сума|amount|оплата|к оплате|до сплати|цена|ціна|тариф|стоимость|вартість|cost|total|price|sum)/.test(
            cell
          )
        ) {
          aCol = c;
        } else if (cCol < 0 && /^(валюта|currency|curr)/.test(cell)) {
          cCol = c;
        } else if (
          nCol < 0 &&
          /^(показан|показн|счётчик|счетчик|лічильник|meter|заметк|нотатк|коммент|комент|примеч|приміт|note|comment|details)/.test(
            cell
          )
        ) {
          nCol = c;
        }
      }
      if (aCol >= 0 && (sCol >= 0 || dCol >= 0)) {
        headerRowIdx = r;
        dateCol = dCol;
        serviceCol = sCol;
        amountCol = aCol;
        currencyCol = cCol;
        noteCol = nCol;
        break;
      }
    }

    if (headerRowIdx >= 0 && amountCol >= 0) {
      // Standard tabular format!
      sheetsProcessed.push(sheetName);
      if (layout === 'none') layout = 'tabular';
      let lastSeenDate = fallbackDate;

      for (let r = headerRowIdx + 1; r < matrix.length; r += 1) {
        const row = matrix[r];
        if (!Array.isArray(row)) continue;
        const nonEmpty = row.some((v) => String(v ?? '').trim() !== '');
        if (!nonEmpty) continue;

        const rawTitle = serviceCol >= 0 ? String(row[serviceCol] ?? '').trim() : '';
        const rawFirst = String(row[0] ?? '').trim();
        if (SUMMARY_ROW_RE.test(rawTitle) || SUMMARY_ROW_RE.test(rawFirst)) {
          skippedRows += 1;
          continue;
        }

        const parsedAmt = parseNumericAmount(row[amountCol], opts.defaultCurrency);
        if (!parsedAmt || !(parsedAmt.amount > 0)) {
          skippedRows += 1;
          continue;
        }

        const rawDateCell = dateCol >= 0 ? row[dateCol] : null;
        const parsedDate = parseSmartDate(rawDateCell, hintYear, hintMonth, false, true);
        if (parsedDate) lastSeenDate = parsedDate;
        const date = parsedDate || lastSeenDate;

        const currFromCol = currencyCol >= 0 ? parseCurrencyCode(row[currencyCol]) : null;
        const currency: CurrencyCode = currFromCol || parsedAmt.currency || opts.defaultCurrency;

        const note = noteCol >= 0 ? String(row[noteCol] ?? '').trim() : '';
        const title = rawTitle || note || 'Коммуналка';

        allRecords.push({
          id: `util_imp_${Date.now()}_${allRecords.length}_${Math.random().toString(36).slice(2, 5)}`,
          title: title.slice(0, 80),
          amount: parsedAmt.amount,
          currency,
          amountUAH: toUAH(parsedAmt.amount, currency, opts.rates),
          date,
          note: note && note !== title ? note.slice(0, 140) : undefined,
        });
      }
      continue;
    }

    // Fallback: Matrix layout (e.g., Col 0 = Date/Month, Col 1..N = Свет | Газ | Вода | Интернет)
    let matrixHeaderRow = -1;
    let matrixDateCol = 0;
    for (let r = 0; r < Math.min(6, matrix.length); r += 1) {
      const row = matrix[r];
      if (!Array.isArray(row) || row.length < 2) continue;
      let textHeaders = 0;
      for (let c = 1; c < row.length; c += 1) {
        const s = String(row[c] ?? '').trim();
        if (s && isNaN(Number(s)) && !SUMMARY_ROW_RE.test(s)) textHeaders += 1;
      }
      if (textHeaders >= 2) {
        // Verify at least one following row has a date in col 0 and numbers in cols 1..N
        let validDataRows = 0;
        for (let dr = r + 1; dr < Math.min(r + 8, matrix.length); dr += 1) {
          const dRow = matrix[dr];
          if (!Array.isArray(dRow)) continue;
          const dt = parseSmartDate(dRow[0], hintYear, hintMonth, false, true);
          if (dt) validDataRows += 1;
        }
        if (validDataRows >= 1) {
          matrixHeaderRow = r;
          matrixDateCol = 0;
          break;
        }
      }
    }

    if (matrixHeaderRow >= 0) {
      sheetsProcessed.push(sheetName);
      if (layout === 'none') layout = 'matrix';
      const headerRow = matrix[matrixHeaderRow] as unknown[];
      for (let r = matrixHeaderRow + 1; r < matrix.length; r += 1) {
        const row = matrix[r];
        if (!Array.isArray(row)) continue;
        const firstText = String(row[matrixDateCol] ?? '').trim();
        if (!firstText || SUMMARY_ROW_RE.test(firstText)) continue;
        const dt = parseSmartDate(row[matrixDateCol], hintYear, hintMonth, false, true);
        if (!dt) {
          skippedRows += 1;
          continue;
        }
        for (let c = 1; c < headerRow.length; c += 1) {
          const svc = String(headerRow[c] ?? '').trim();
          if (!svc || SUMMARY_ROW_RE.test(svc)) continue;
          const parsedAmt = parseNumericAmount(row[c], opts.defaultCurrency);
          if (!parsedAmt || !(parsedAmt.amount > 0)) continue;
          const currency = parsedAmt.currency || opts.defaultCurrency;
          allRecords.push({
            id: `util_imp_${Date.now()}_${allRecords.length}_${Math.random().toString(36).slice(2, 5)}`,
            title: svc.slice(0, 80),
            amount: parsedAmt.amount,
            currency,
            amountUAH: toUAH(parsedAmt.amount, currency, opts.rates),
            date: dt,
          });
        }
      }
    }
  }

  return {
    records: allRecords,
    sheetsProcessed,
    detectedLayout: allRecords.length > 0 ? layout : 'none',
    skippedRows,
  };
}

/**
 * Merges imported utility records into existing ones, skipping exact duplicates
 * (same date, normalized service title, amount, and currency).
 */
export function mergeUtilityRecords(
  existing: UtilityRecord[],
  incoming: UtilityRecord[]
): { merged: UtilityRecord[]; addedCount: number; skippedDuplicates: number } {
  const seen = new Set<string>();
  const keyOf = (u: UtilityRecord) =>
    `${u.date}|${normalizeUtilityServiceKey(u.title)}|${Math.round(u.amount * 100)}|${u.currency}`;

  for (let i = 0; i < existing.length; i += 1) {
    seen.add(keyOf(existing[i]));
  }

  const toAdd: UtilityRecord[] = [];
  let skippedDuplicates = 0;
  for (let i = 0; i < incoming.length; i += 1) {
    const item = incoming[i];
    const k = keyOf(item);
    if (seen.has(k)) {
      skippedDuplicates += 1;
      continue;
    }
    seen.add(k);
    toAdd.push(item);
  }

  return {
    merged: [...toAdd, ...existing],
    addedCount: toAdd.length,
    skippedDuplicates,
  };
}
