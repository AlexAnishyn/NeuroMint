import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import {
  buildExcelTemplateBuffer,
  buildExcelTemplateRows,
  buildTemplateClipboardTsv,
} from './excelTemplate';
import { parseSpreadsheetBuffer } from './smartSpreadsheetParser';

const RATES = { USD: 41.5, EUR: 45.2, RUB: 0.47 };

test('buildExcelTemplateBuffer generates a clean data-free fillable template (0 fake transactions when untouched)', () => {
  const now = new Date(2026, 11, 9, 12, 0, 0);
  const { buffer, fileName } = buildExcelTemplateBuffer('ru', 'UAH', now);

  assert.ok(buffer.byteLength > 1000, 'Expected valid non-empty xlsx buffer');
  assert.ok(fileName.endsWith('.xlsx'));

  const parsedUntouched = parseSpreadsheetBuffer(buffer, fileName, {
    defaultCurrency: 'UAH',
    rates: RATES,
    now,
  });

  assert.equal(
    parsedUntouched.transactions.length,
    0,
    'Untouched fillable template must contain zero fake financial transactions'
  );
});

test('filling user rows below the Row 2 format hint imports cleanly back into NeuroMint', () => {
  const now = new Date(2026, 11, 9, 12, 0, 0);
  const tpl = buildExcelTemplateRows('ru', 'UAH', now);

  const ws = XLSX.utils.aoa_to_sheet([
    tpl.headers,
    tpl.formatHintRow,
    ['2026-12-01', 'Доход', 'Зарплата', 52000, 'UAH', 'Основная зарплата'],
    ['2026-12-03', 'Расход', 'Продукты', 1640, 'UAH', 'Сильпо'],
    ['2026-12-05', 'Расход', 'Кафе', 320, 'UAH', 'Кофе утром'],
  ]);
  const guide = XLSX.utils.aoa_to_sheet(tpl.guideRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, tpl.mainSheetName);
  XLSX.utils.book_append_sheet(wb, guide, tpl.guideSheetName);

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const parsed = parseSpreadsheetBuffer(out, 'filled.xlsx', {
    defaultCurrency: 'UAH',
    rates: RATES,
    now,
  });

  assert.equal(parsed.transactions.length, 3, 'All 3 user rows should parse while Row 2 hint is skipped');
  assert.equal(parsed.transactions[0].type, 'income');
  assert.equal(parsed.transactions[0].amountUAH, 52000);
  assert.equal(parsed.transactions[0].category, '💰 Зарплата');

  const cats = new Set(parsed.transactions.map((t) => t.category));
  assert.ok(cats.has('🛒 Продукты'));
  assert.ok(cats.has('☕ Кафе'));

  // Clipboard TSV should also contain headers + format hint row and no fake amounts
  const tsv = buildTemplateClipboardTsv('ru', 'UAH', now);
  const lines = tsv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].includes('Дата\tТип\tКатегория\tСумма\tВалюта\tКомментарий'));
});
