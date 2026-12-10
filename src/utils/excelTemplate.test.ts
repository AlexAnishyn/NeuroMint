import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExcelTemplateBuffer,
  buildExcelTemplateRows,
  buildTemplateClipboardTsv,
} from './excelTemplate';
import { parseSpreadsheetBuffer } from './smartSpreadsheetParser';

const RATES = { USD: 41.5, EUR: 45.2, RUB: 0.47 };

test('buildExcelTemplateBuffer generates a populated template with headers, format hints, and 3 clear sample rows that round-trip cleanly', () => {
  const now = new Date(2026, 11, 9, 12, 0, 0);
  const { buffer, fileName } = buildExcelTemplateBuffer('ru', 'UAH', now);

  assert.ok(buffer.byteLength > 1000, 'Expected valid non-empty xlsx buffer');
  assert.ok(fileName.endsWith('.xlsx'));

  const parsed = parseSpreadsheetBuffer(buffer, fileName, {
    defaultCurrency: 'UAH',
    rates: RATES,
    now,
  });

  assert.equal(
    parsed.transactions.length,
    3,
    'Populated template must contain 3 clear example rows while Row 2 format hint is skipped'
  );
  assert.equal(parsed.transactions[0].type, 'income');
  assert.equal(parsed.transactions[0].category, '💰 Зарплата');
  assert.equal(parsed.transactions[0].amountUAH, 35000);

  const cats = new Set(parsed.transactions.map((t) => t.category));
  assert.ok(cats.has('🛒 Продукты'));
  assert.ok(cats.has('☕ Кафе'));
});

test('buildExcelTemplateRows & TSV include headers, format hints, and 3 localized sample rows', () => {
  const now = new Date(2026, 11, 9, 12, 0, 0);
  const tpl = buildExcelTemplateRows('en', 'USD', now);
  assert.equal(tpl.sampleRows.length, 3);
  assert.equal(tpl.sampleRows[0][4], 'USD');
  assert.equal(tpl.sampleRows[0][3], 1500);

  const tsv = buildTemplateClipboardTsv('ru', 'UAH', now);
  const lines = tsv.split('\n');
  assert.equal(lines.length, 5, 'Expected header + format hint + 3 sample rows');
  assert.ok(lines[0].includes('Дата\tТип\tКатегория\tСумма\tВалюта\tКомментарий'));
  assert.ok(lines[2].includes('35000'));
});
