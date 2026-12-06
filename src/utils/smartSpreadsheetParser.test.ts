import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import {
  parseSmartAmount,
  parseSmartDate,
  parseSpreadsheetBuffer,
  parseSpreadsheetText,
} from './smartSpreadsheetParser';

const OPTS = {
  defaultCurrency: 'UAH' as const,
  rates: { USD: 41.5, EUR: 45.2, RUB: 0.47 },
  now: new Date(2026, 11, 5, 12, 0, 0), // 2026-12-05
};

test('parses Russian transactional CSV with mixed currencies, signs, and summary row skipping', () => {
  const csv = [
    'Дата;Описание;Категория;Сумма',
    '01.12.2026;Зарплата за ноябрь;Зарплата;+85 000 ₴',
    '02.12.2026;Сильпо продукты;;-1 450,50 грн',
    '03.12.2026;Дивиденды ETF;Инвестиции;+120 $',
    '04.12.2026;Бензин ОККО;;-2400',
    'Итого;;;81 149,50',
  ].join('\n');

  const res = parseSpreadsheetText(csv, OPTS);
  assert.equal(res.transactions.length, 4);

  assert.equal(res.transactions[0].date, '2026-12-01');
  assert.equal(res.transactions[0].type, 'income');
  assert.equal(res.transactions[0].category, '💰 Зарплата');
  assert.equal(res.transactions[0].amount, 85000);

  assert.equal(res.transactions[1].date, '2026-12-02');
  assert.equal(res.transactions[1].type, 'expense');
  assert.equal(res.transactions[1].category, '🛒 Продукты');
  assert.equal(res.transactions[1].amount, 1450.5);

  assert.equal(res.transactions[2].date, '2026-12-03');
  assert.equal(res.transactions[2].type, 'income');
  assert.equal(res.transactions[2].category, '📈 Инвестиции');
  assert.equal(res.transactions[2].currency, 'USD');
  assert.equal(res.transactions[2].amount, 120);

  assert.equal(res.transactions[3].date, '2026-12-04');
  assert.equal(res.transactions[3].type, 'expense');
  assert.equal(res.transactions[3].category, '🚗 Транспорт');
  assert.equal(res.transactions[3].amount, 2400);
});

test('parses Excel workbook with separate Доход and Расход columns', () => {
  const wb = XLSX.utils.book_new();
  const sheetData = [
    ['Дата', 'Комментарий', 'Доход', 'Расход'],
    ['05.12.2026', 'Фриланс заказ', 15000, ''],
    ['05.12.2026', 'Кофе и круассан', '', 280],
    ['06.12.2026', 'Инвестиции купон', 3200, ''],
    ['Всего', '', 18200, 280],
  ];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'Декабрь 2026');
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

  const res = parseSpreadsheetBuffer(buf, 'budget.xlsx', OPTS);
  assert.equal(res.detectedLayout, 'split_columns');
  assert.equal(res.transactions.length, 3);

  assert.equal(res.transactions[0].type, 'income');
  assert.equal(res.transactions[0].category, '💻 Фриланс');
  assert.equal(res.transactions[0].amount, 15000);
  assert.equal(res.transactions[0].date, '2026-12-05');

  assert.equal(res.transactions[1].type, 'expense');
  assert.equal(res.transactions[1].category, '☕ Кафе');
  assert.equal(res.transactions[1].amount, 280);

  assert.equal(res.transactions[2].type, 'income');
  assert.equal(res.transactions[2].category, '📈 Инвестиции');
  assert.equal(res.transactions[2].amount, 3200);
  assert.equal(res.transactions[2].date, '2026-12-06');
});

test('parses Matrix / Calendar Excel table (rows = dates, cols = categories)', () => {
  const wb = XLSX.utils.book_new();
  const sheetData = [
    ['Дата', 'Продукты', 'Транспорт', 'Кафе', 'Зарплата'],
    ['01.12.2026', 1200, '', 250, 50000],
    ['02.12.2026', '', 850, '', ''],
    ['Итого', 1200, 850, 250, 50000],
  ];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'Декабрь 2026');
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

  const res = parseSpreadsheetBuffer(buf, 'calendar_expenses.xlsx', OPTS);
  assert.equal(res.detectedLayout, 'matrix_rows_dates');
  assert.equal(res.transactions.length, 4);

  const salary = res.transactions.find((t) => t.category === '💰 Зарплата');
  assert.ok(salary);
  assert.equal(salary.type, 'income');
  assert.equal(salary.amount, 50000);
  assert.equal(salary.date, '2026-12-01');

  const transport = res.transactions.find((t) => t.category === '🚗 Транспорт');
  assert.ok(transport);
  assert.equal(transport.type, 'expense');
  assert.equal(transport.amount, 850);
  assert.equal(transport.date, '2026-12-02');
});

test('parses Excel serial dates and accounting amounts accurately', () => {
  // Excel serial 46361 -> 2026-12-05
  const d = parseSmartDate(46361, 2026, 11);
  assert.equal(d, '2026-12-05');

  const amt = parseSmartAmount('(1 250,75 €)', 'UAH');
  assert.ok(amt);
  assert.equal(amt.amount, -1250.75);
  assert.equal(amt.currency, 'EUR');
  assert.equal(amt.explicitSign, '-');
});

test('recognizes Russian colloquial incomes (офицалка на карту, нал Вячеслав) with dates on the right and large 45000 salary numbers', () => {
  const wb = XLSX.utils.book_new();
  const sheetData = [
    ['офицалка на карту', 45000, '05.11.2026'],
    ['нал Вячеслав', 18500, '10.11.2026'],
    ['Сильпо продукты', 1240, '11.11.2026'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'Ноябрь 2026');
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

  const res = parseSpreadsheetBuffer(buf, 'income_right_dates.xlsx', OPTS);
  assert.equal(res.transactions.length, 3);

  assert.equal(res.transactions[0].type, 'income');
  assert.equal(res.transactions[0].amount, 45000);
  assert.equal(res.transactions[0].date, '2026-11-05');

  assert.equal(res.transactions[1].type, 'income');
  assert.equal(res.transactions[1].amount, 18500);
  assert.equal(res.transactions[1].date, '2026-11-10');

  assert.equal(res.transactions[2].type, 'expense');
  assert.equal(res.transactions[2].amount, 1240);
  assert.equal(res.transactions[2].date, '2026-11-11');
});

test('parses side-by-side Expenses (date above groups) and Incomes (date to the right of amounts) blocks', () => {
  const wb = XLSX.utils.book_new();
  const sheetData = [
    ['Расходы', '', '', 'Доходы', '', ''],
    ['03.11.2026', '', '', 'офицалка на карту', 42000, '05.11.2026'],
    ['Продукты', 950, '', 'нал Вячеслав', 15000, '12.11.2026'],
    ['Кофе', 160, '', '', '', ''],
    ['07.11.2026', '', '', '', '', ''],
    ['Бензин', 2100, '', '', '', ''],
  ];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'Ноябрь 2026');
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

  const res = parseSpreadsheetBuffer(buf, 'side_by_side.xlsx', OPTS);
  assert.equal(res.transactions.length, 5);

  const groceries = res.transactions.find((t) => t.title === 'Продукты');
  assert.ok(groceries);
  assert.equal(groceries.type, 'expense');
  assert.equal(groceries.date, '2026-11-03');

  const fuel = res.transactions.find((t) => t.title === 'Бензин');
  assert.ok(fuel);
  assert.equal(fuel.type, 'expense');
  assert.equal(fuel.date, '2026-11-07');

  const official = res.transactions.find((t) => t.title === 'офицалка на карту');
  assert.ok(official);
  assert.equal(official.type, 'income');
  assert.equal(official.amount, 42000);
  assert.equal(official.date, '2026-11-05');

  const cash = res.transactions.find((t) => t.title === 'нал Вячеслав');
  assert.ok(cash);
  assert.equal(cash.type, 'income');
  assert.equal(cash.amount, 15000);
  assert.equal(cash.date, '2026-11-12');
});

