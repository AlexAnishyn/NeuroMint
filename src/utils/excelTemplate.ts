import * as XLSX from 'xlsx';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  KNOWN_CURRENCIES,
  pickLang,
} from '../data/constants';
import type { CurrencyCode, LangCode } from '../types';

export interface ExcelTemplateArtifact {
  buffer: ArrayBuffer;
  fileName: string;
}

export interface ExcelTemplateData {
  mainSheetName: string;
  guideSheetName: string;
  headers: string[];
  /** Inline format hint row (Row 2) with ZERO numeric amounts so it is safely ignored on import */
  formatHintRow: string[];
  /** Dropdown reference values for Google Sheets data validation */
  validationLists: {
    types: string[];
    categories: string[];
    currencies: string[];
  };
  guideRows: string[][];
}

function stripEmojiPrefix(label: string): string {
  return label.replace(/^[^\p{L}\p{N}]+/u, '').trim();
}

export function getTemplateValidationLists(
  lang: LangCode,
  defaultCurrency: CurrencyCode
): ExcelTemplateData['validationLists'] {
  const incWord = pickLang(lang, 'Income', 'Доход', 'Дохід');
  const expWord = pickLang(lang, 'Expense', 'Расход', 'Витрата');
  const orderedCurrencies = [
    defaultCurrency || 'UAH',
    ...KNOWN_CURRENCIES.filter((c) => c !== (defaultCurrency || 'UAH')),
  ];

  const categories = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]
    .filter((c) => c.id !== '🎯 Цели')
    .map((c) => stripEmojiPrefix(c[lang] || c.ru));

  return {
    types: [expWord, incWord],
    categories: Array.from(new Set(categories)),
    currencies: orderedCurrencies,
  };
}

/**
 * Shared localized fillable template (WITHOUT fake financial rows) for both
 * Google Sheets creation and local .xlsx download.
 * Row 1 = column headers, Row 2 = non-numeric format hint, Rows 3+ = ready for user entries.
 */
export function buildExcelTemplateRows(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  _now = new Date()
): ExcelTemplateData {
  const curr = defaultCurrency || 'UAH';
  const validationLists = getTemplateValidationLists(lang, curr);

  const headers = [
    pickLang(lang, 'Date', 'Дата', 'Дата'),
    pickLang(lang, 'Type', 'Тип', 'Тип'),
    pickLang(lang, 'Category', 'Категория', 'Категорія'),
    pickLang(lang, 'Amount', 'Сумма', 'Сума'),
    pickLang(lang, 'Currency', 'Валюта', 'Валюта'),
    pickLang(lang, 'Note', 'Комментарий', 'Коментар'),
  ];

  // Deliberately contains ZERO digits so smartSpreadsheetParser automatically ignores Row 2 if kept
  const formatHintRow = [
    pickLang(lang, 'YYYY-MM-DD', 'ГГГГ-ММ-ДД', 'РРРР-ММ-ДД'),
    pickLang(lang, 'Income / Expense', 'Доход / Расход', 'Дохід / Витрата'),
    pickLang(
      lang,
      'Groceries, Cafe, Salary...',
      'Продукты, Кафе, Зарплата...',
      'Продукти, Кавʼярня, Зарплата...'
    ),
    pickLang(lang, 'Number only', 'Только число', 'Тільки число'),
    validationLists.currencies.slice(0, 3).join(' / '),
    pickLang(lang, 'Optional description', 'Описание (необязательно)', 'Опис (необовʼязково)'),
  ];

  const expCatNames = EXPENSE_CATEGORIES.filter((c) => c.id !== '🎯 Цели')
    .map((c) => stripEmojiPrefix(c[lang] || c.ru))
    .join(', ');
  const incCatNames = INCOME_CATEGORIES.map((c) => stripEmojiPrefix(c[lang] || c.ru)).join(', ');

  const guideRows: string[][] = [
    [
      pickLang(
        lang,
        'How to fill this NeuroMint template',
        'Как заполнять шаблон NeuroMint',
        'Як заповнювати шаблон NeuroMint'
      ),
    ],
    [
      pickLang(
        lang,
        '1. Start entering your transactions from Row 3 on the first sheet (Row 2 is just a format hint and is ignored automatically).',
        '1. Начинайте вписывать операции с 3-й строки на первом листе (2-я строка — это подсказка формата, при импорте она автоматически пропускается).',
        '1. Починайте вписувати операції з 3-го рядка на першому аркуші (2-й рядок — це підказка формату, під час імпорту він автоматично пропускається).'
      ),
    ],
    [
      pickLang(
        lang,
        '2. Date column: enter as YYYY-MM-DD or pick a standard calendar date.',
        '2. Столбец «Дата»: пишите в формате ГГГГ-ММ-ДД или обычной датой таблицы.',
        '2. Стовпець «Дата»: пишіть у форматі РРРР-ММ-ДД або звичайною датою таблиці.'
      ),
    ],
    [
      pickLang(
        lang,
        `3. Type column: choose "${validationLists.types[0]}" or "${validationLists.types[1]}".`,
        `3. Столбец «Тип»: выберите «${validationLists.types[0]}» или «${validationLists.types[1]}».`,
        `3. Стовпець «Тип»: оберіть «${validationLists.types[0]}» або «${validationLists.types[1]}».`
      ),
    ],
    [
      pickLang(
        lang,
        '4. Amount column: enter a positive number only (no currency symbol).',
        '4. Столбец «Сумма»: введите только число без знака валюты.',
        '4. Стовпець «Сума»: введіть тільки число без знаку валюти.'
      ),
    ],
    [
      pickLang(
        lang,
        `5. Currency column: ${validationLists.currencies.join(', ')} (if left blank, ${curr} is used).`,
        `5. Столбец «Валюта»: ${validationLists.currencies.join(', ')} (если оставить пустым, подставится ${curr}).`,
        `5. Стовпець «Валюта»: ${validationLists.currencies.join(', ')} (якщо залишити порожнім, підставиться ${curr}).`
      ),
    ],
    [
      pickLang(
        lang,
        `6. Expense categories: ${expCatNames}.`,
        `6. Категории расходов: ${expCatNames}.`,
        `6. Категорії витрат: ${expCatNames}.`
      ),
    ],
    [
      pickLang(
        lang,
        `7. Income categories: ${incCatNames}.`,
        `7. Категории доходов: ${incCatNames}.`,
        `7. Категорії доходів: ${incCatNames}.`
      ),
    ],
    [
      pickLang(
        lang,
        '8. To import into NeuroMint: in Google Sheets click File -> Download -> Microsoft Excel (.xlsx) or CSV, then upload in Settings.',
        '8. Чтобы загрузить обратно в NeuroMint: в Google Таблицах нажмите Файл -> Скачать -> Microsoft Excel (.xlsx) или CSV, затем выберите файл в «Настройках».',
        '8. Щоб завантажити назад у NeuroMint: у Google Таблицях натисніть Файл -> Завантажити -> Microsoft Excel (.xlsx) або CSV, потім оберіть файл у «Налаштуваннях».'
      ),
    ],
  ];

  return {
    mainSheetName: pickLang(lang, 'Transactions', 'Операции', 'Операції'),
    guideSheetName: pickLang(lang, 'Guide', 'Подсказка', 'Підказка'),
    headers,
    formatHintRow,
    validationLists,
    guideRows,
  };
}

/**
 * Clean tab-separated template (Headers + Format Hint Row, ZERO fake transactions)
 * for pasting directly into Google Sheets when OAuth is blocked by an embedded WebView.
 */
export function buildTemplateClipboardTsv(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): string {
  const tpl = buildExcelTemplateRows(lang, defaultCurrency, now);
  return [tpl.headers, tpl.formatHintRow]
    .map((row) => row.map((cell) => String(cell).replace(/\t|\r|\n/g, ' ')).join('\t'))
    .join('\n');
}

/**
 * Generates a clean, ready-to-fill .xlsx template workbook (without fake transactions)
 * that opens cleanly in Excel / Google Sheets and imports back accurately once filled.
 */
export function buildExcelTemplateBuffer(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): ExcelTemplateArtifact {
  const { mainSheetName, guideSheetName, headers, formatHintRow, guideRows } =
    buildExcelTemplateRows(lang, defaultCurrency, now);

  // Headers + non-numeric format hint row + 25 clean blank rows ready to fill
  const blankRows: string[][] = Array.from({ length: 25 }, () => ['', '', '', '', '', '']);
  const ws = XLSX.utils.aoa_to_sheet([headers, formatHintRow, ...blankRows]);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 18 },
    { wch: 30 },
    { wch: 20 },
    { wch: 18 },
    { wch: 30 },
  ];

  const guideSheet = XLSX.utils.aoa_to_sheet(guideRows);
  guideSheet['!cols'] = [{ wch: 92 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, mainSheetName);
  XLSX.utils.book_append_sheet(wb, guideSheet, guideSheetName);

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const fileName = pickLang(
    lang,
    'NeuroMint_Template.xlsx',
    'NeuroMint_Шаблон_Таблицы.xlsx',
    'NeuroMint_Шаблон_Таблиці.xlsx'
  );

  return { buffer: out, fileName };
}
