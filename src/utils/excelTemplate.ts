import * as XLSX from 'xlsx';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  KNOWN_CURRENCIES,
  pickLang,
} from '../data/constants';
import type { CurrencyCode, LangCode } from '../types';
import { pad2 } from './analyticsMath';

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
  /** 3 clearly labeled example rows (Rows 3-5) demonstrating how to fill incomes and expenses */
  sampleRows: Array<Array<string | number>>;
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
 * Shared localized template with clear sample rows showing how to enter incomes & expenses
 * for both Google Sheets and local .xlsx download.
 * Row 1 = column headers, Row 2 = non-numeric format hint, Rows 3-5 = labeled examples, Rows 6+ = blank.
 */
export function buildExcelTemplateRows(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): ExcelTemplateData {
  const curr = defaultCurrency || 'UAH';
  const validationLists = getTemplateValidationLists(lang, curr);
  const ym = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;

  const incWord = pickLang(lang, 'Income', 'Доход', 'Дохід');
  const expWord = pickLang(lang, 'Expense', 'Расход', 'Витрата');
  const salaryCat = pickLang(lang, 'Salary', 'Зарплата', 'Зарплата');
  const groceriesCat = pickLang(lang, 'Groceries', 'Продукты', 'Продукти');
  const cafeCat = pickLang(lang, 'Cafe', 'Кафе', 'Кафе');

  const isLowDenomCurr = curr === 'USD' || curr === 'EUR';
  const salaryAmt = isLowDenomCurr ? 1500 : 35000;
  const groceriesAmt = isLowDenomCurr ? 45 : 1250;
  const cafeAmt = isLowDenomCurr ? 8 : 240;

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

  const sampleRows: Array<Array<string | number>> = [
    [
      `${ym}-01`,
      incWord,
      salaryCat,
      salaryAmt,
      curr,
      pickLang(
        lang,
        'Example income (replace with yours)',
        'Пример дохода (замените на свои данные)',
        'Приклад доходу (замініть на свої дані)'
      ),
    ],
    [
      `${ym}-03`,
      expWord,
      groceriesCat,
      groceriesAmt,
      curr,
      pickLang(
        lang,
        'Example expense — supermarket',
        'Пример расхода — супермаркет',
        'Приклад витрати — супермаркет'
      ),
    ],
    [
      `${ym}-05`,
      expWord,
      cafeCat,
      cafeAmt,
      curr,
      pickLang(
        lang,
        'Example expense — coffee',
        'Пример расхода — кофе',
        'Приклад витрати — кава'
      ),
    ],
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
        '1. Rows 3-5 show examples of how to enter Income and Expense rows. Replace them with your real entries or continue below.',
        '1. Строки 3–5 — это готовые примеры заполнения доходов и расходов. Замените их на свои реальные операции или продолжайте ниже.',
        '1. Рядки 3–5 — це готові приклади заповнення доходів і витрат. Замініть їх на свої реальні операції або продовжуйте нижче.'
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
    sampleRows,
    validationLists,
    guideRows,
  };
}

/**
 * Clean tab-separated template (Headers + Format Hint Row + 3 Example Rows)
 * for pasting directly into Google Sheets when needed.
 */
export function buildTemplateClipboardTsv(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): string {
  const tpl = buildExcelTemplateRows(lang, defaultCurrency, now);
  return [tpl.headers, tpl.formatHintRow, ...tpl.sampleRows]
    .map((row) => row.map((cell) => String(cell).replace(/\t|\r|\n/g, ' ')).join('\t'))
    .join('\n');
}

/**
 * Generates a populated, ready-to-fill .xlsx template workbook with headers, format hints,
 * 3 clear labeled example rows, blank rows below, and a Guide sheet.
 */
export function buildExcelTemplateBuffer(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): ExcelTemplateArtifact {
  const { mainSheetName, guideSheetName, headers, formatHintRow, sampleRows, guideRows } =
    buildExcelTemplateRows(lang, defaultCurrency, now);

  const blankRows: string[][] = Array.from({ length: 25 }, () => ['', '', '', '', '', '']);
  const ws = XLSX.utils.aoa_to_sheet([headers, formatHintRow, ...sampleRows, ...blankRows]);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 18 },
    { wch: 24 },
    { wch: 16 },
    { wch: 14 },
    { wch: 38 },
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
