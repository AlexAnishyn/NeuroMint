import assert from 'node:assert/strict';
import test from 'node:test';
import { buildExcelTemplateBuffer } from './excelTemplate';
import { parseSpreadsheetBuffer } from './smartSpreadsheetParser';

const RATES = { USD: 41.5, EUR: 45.2, RUB: 0.47 };

test('buildExcelTemplateBuffer generates a valid .xlsx workbook that imports cleanly back into NeuroMint', () => {
  const now = new Date(2026, 11, 6, 12, 0, 0);
  const { buffer, fileName } = buildExcelTemplateBuffer('ru', 'UAH', now);

  assert.ok(buffer.byteLength > 1000, 'Expected valid non-empty xlsx buffer');
  assert.ok(fileName.endsWith('.xlsx'));

  const parsed = parseSpreadsheetBuffer(buffer, fileName, {
    defaultCurrency: 'UAH',
    rates: RATES,
    now,
  });

  assert.equal(parsed.transactions.length, 6, 'All 6 sample rows should parse cleanly without duplicating guide text');

  const incomes = parsed.transactions.filter((t) => t.type === 'income');
  const expenses = parsed.transactions.filter((t) => t.type === 'expense');
  assert.equal(incomes.length, 2);
  assert.equal(expenses.length, 4);

  const totalInc = incomes.reduce((s, t) => s + t.amountUAH, 0);
  const totalExp = expenses.reduce((s, t) => s + t.amountUAH, 0);
  assert.equal(totalInc, 51500);
  assert.equal(totalExp, 17470);

  // Verify category auto-mapping worked cleanly
  const cats = new Set(parsed.transactions.map((t) => t.category));
  assert.ok(cats.has('💰 Зарплата'));
  assert.ok(cats.has('🏠 Жильё'));
  assert.ok(cats.has('🛒 Продукты'));
  assert.ok(cats.has('🚗 Транспорт'));
  assert.ok(cats.has('☕ Кафе'));
});
