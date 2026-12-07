import * as XLSX from 'xlsx';
import { pickLang } from '../data/constants';
import type { CurrencyCode, LangCode } from '../types';

export interface ExcelTemplateArtifact {
  buffer: ArrayBuffer;
  fileName: string;
}

export interface ExcelTemplateData {
  mainSheetName: string;
  guideSheetName: string;
  headers: string[];
  sampleRows: Array<Array<string | number>>;
  guideRows: string[][];
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isoDate(y: number, m0: number, d: number): string {
  const maxDay = new Date(y, m0 + 1, 0).getDate();
  const safeDay = Math.max(1, Math.min(maxDay, d));
  return `${y}-${pad2(m0 + 1)}-${pad2(safeDay)}`;
}

/**
 * Shared localized rows for both Google Sheets template creation and local .xlsx download.
 */
export function buildExcelTemplateRows(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): ExcelTemplateData {
  const y = now.getFullYear();
  const m = now.getMonth();
  const curr = defaultCurrency || 'UAH';

  const incWord = pickLang(lang, 'Income', 'Доход', 'Дохід');
  const expWord = pickLang(lang, 'Expense', 'Расход', 'Витрата');

  const headers = [
    pickLang(lang, 'Date', 'Дата', 'Дата'),
    pickLang(lang, 'Type', 'Тип', 'Тип'),
    pickLang(lang, 'Category', 'Категория', 'Категорія'),
    pickLang(lang, 'Amount', 'Сумма', 'Сума'),
    pickLang(lang, 'Currency', 'Валюта', 'Валюта'),
    pickLang(lang, 'Note', 'Комментарий', 'Коментар'),
  ];

  const sampleRows: Array<Array<string | number>> = [
    [
      isoDate(y, m, 1),
      incWord,
      pickLang(lang, 'Salary', 'Зарплата', 'Зарплата'),
      45000,
      curr,
      pickLang(lang, 'Monthly salary', 'Основная зарплата', 'Основна зарплата'),
    ],
    [
      isoDate(y, m, 2),
      expWord,
      pickLang(lang, 'Housing', 'Жильё', 'Житло'),
      14000,
      curr,
      pickLang(lang, 'Apartment rent', 'Аренда квартиры', 'Оренда квартири'),
    ],
    [
      isoDate(y, m, 4),
      expWord,
      pickLang(lang, 'Groceries', 'Продукты', 'Продукти'),
      1850,
      curr,
      pickLang(lang, 'Supermarket', 'Супермаркет', 'Супермаркет'),
    ],
    [
      isoDate(y, m, 5),
      expWord,
      pickLang(lang, 'Transport', 'Транспорт', 'Транспорт'),
      1200,
      curr,
      pickLang(lang, 'Fuel refill', 'Бензин на заправке', 'Пальне на АЗС'),
    ],
    [
      isoDate(y, m, 6),
      expWord,
      pickLang(lang, 'Cafe', 'Кафе', 'Кафе'),
      420,
      curr,
      pickLang(lang, 'Coffee & lunch', 'Кофе и обед', 'Кава та обід'),
    ],
    [
      isoDate(y, m, 8),
      incWord,
      pickLang(lang, 'Side hustle', 'Подработка', 'Підробіток'),
      6500,
      curr,
      pickLang(lang, 'Freelance project', 'Проект на фрилансе', 'Проєкт на фрилансі'),
    ],
  ];

  const guideRows: string[][] = [
    [
      pickLang(
        lang,
        'How to fill this NeuroMint template',
        'Как заполнить шаблон NeuroMint',
        'Як заповнити шаблон NeuroMint'
      ),
    ],
    [
      pickLang(
        lang,
        '1. Replace the example rows on the first sheet with your own incomes and expenses.',
        '1. Замените примеры на первом листе своими доходами и расходами.',
        '1. Замініть приклади на першому аркуші своїми доходами та витратами.'
      ),
    ],
    [
      pickLang(
        lang,
        '2. Date format: YYYY-MM-DD (e.g. 2026-12-05) or any standard spreadsheet date.',
        '2. Формат даты: ГГГГ-ММ-ДД (например, 2026-12-05) или обычная дата таблицы.',
        '2. Формат дати: РРРР-ММ-ДД (наприклад, 2026-12-05) або звичайна дата таблиці.'
      ),
    ],
    [
      pickLang(
        lang,
        '3. Type: Income or Expense. Currency: UAH, USD, EUR, RUB.',
        '3. Тип: Доход или Расход. Валюта: UAH, USD, EUR, RUB.',
        '3. Тип: Дохід або Витрата. Валюта: UAH, USD, EUR, RUB.'
      ),
    ],
    [
      pickLang(
        lang,
        '4. In Google Sheets: File -> Download -> Microsoft Excel (.xlsx) or CSV, then import in NeuroMint Settings.',
        '4. В Google Таблицах: Файл -> Скачать -> Microsoft Excel (.xlsx) или CSV, затем загрузите в Настройках NeuroMint.',
        '4. У Google Таблицях: Файл -> Завантажити -> Microsoft Excel (.xlsx) або CSV, а потім імпортуйте в Налаштуваннях NeuroMint.'
      ),
    ],
  ];

  return {
    mainSheetName: pickLang(lang, 'Transactions', 'Операции', 'Операції'),
    guideSheetName: pickLang(lang, 'Guide', 'Подсказка', 'Підказка'),
    headers,
    sampleRows,
    guideRows,
  };
}

/**
 * Generates a clean, ready-to-fill .xlsx sample workbook that round-trips cleanly
 * through NeuroMint's smartSpreadsheetParser.
 */
export function buildExcelTemplateBuffer(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): ExcelTemplateArtifact {
  const { mainSheetName, guideSheetName, headers, sampleRows, guideRows } = buildExcelTemplateRows(
    lang,
    defaultCurrency,
    now
  );

  const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
  ws['!cols'] = [
    { wch: 13 },
    { wch: 12 },
    { wch: 18 },
    { wch: 12 },
    { wch: 10 },
    { wch: 28 },
  ];

  const guideSheet = XLSX.utils.aoa_to_sheet(guideRows);
  guideSheet['!cols'] = [{ wch: 80 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, mainSheetName);
  XLSX.utils.book_append_sheet(wb, guideSheet, guideSheetName);

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const fileName = pickLang(
    lang,
    'NeuroMint_Excel_Template.xlsx',
    'NeuroMint_Образец_Таблицы.xlsx',
    'NeuroMint_Зразок_Таблиці.xlsx'
  );

  return { buffer: out, fileName };
}
