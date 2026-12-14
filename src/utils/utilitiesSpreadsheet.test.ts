import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as XLSX from 'xlsx';
import type { ExchangeRates, UtilityRecord } from '../types';
import {
  buildUtilitiesExportBuffer,
  buildUtilitiesExportJson,
  buildUtilitiesTemplateBuffer,
  mergeUtilityRecords,
  parseUtilitiesSpreadsheetBuffer,
} from './utilitiesSpreadsheet';

const RATES: ExchangeRates = { USD: 41.5, EUR: 45.2, RUB: 0.47 };

describe('utilitiesSpreadsheet template, export, and smart import', () => {
  it('generates a clean Utilities .xlsx template that round-trips cleanly through the parser', () => {
    const { buffer, fileName } = buildUtilitiesTemplateBuffer('ru', 'UAH', new Date(2026, 10, 10));
    assert.match(fileName, /\.xlsx$/);

    const parsed = parseUtilitiesSpreadsheetBuffer(buffer, fileName, {
      defaultCurrency: 'UAH',
      rates: RATES,
      now: new Date(2026, 10, 10),
    });

    // Row 2 hint is skipped; the 3 sample rows (Свет, Вода, Домофон) parse cleanly!
    assert.equal(parsed.detectedLayout, 'tabular');
    assert.equal(parsed.records.length, 3);
    assert.equal(parsed.records[0].title, 'Свет');
    assert.equal(parsed.records[0].amount, 650);
    assert.equal(parsed.records[0].date, '2026-11-05');
    assert.equal(parsed.records[1].title, 'Вода');
    assert.equal(parsed.records[2].title, 'Домофон');
    assert.equal(parsed.records[2].amount, 120);
  });

  it('exports real utility records to .xlsx and .json and re-imports them accurately', () => {
    const sample: UtilityRecord[] = [
      { id: 'u1', title: 'Свет', amount: 1450.5, currency: 'UAH', amountUAH: 1450.5, date: '2026-11-16' },
      { id: 'u2', title: 'Домофон', amount: 10, currency: 'USD', amountUAH: 415, date: '2026-11-03' },
    ];

    const xlsxArt = buildUtilitiesExportBuffer(sample, 'ru', 'UAH', new Date(2026, 10, 18));
    const reXlsx = parseUtilitiesSpreadsheetBuffer(xlsxArt.buffer, xlsxArt.fileName, {
      defaultCurrency: 'UAH',
      rates: RATES,
    });
    assert.equal(reXlsx.records.length, 2);
    assert.equal(reXlsx.records[0].title, 'Свет');
    assert.equal(reXlsx.records[0].amount, 1450.5);
    assert.equal(reXlsx.records[1].title, 'Домофон');
    assert.equal(reXlsx.records[1].currency, 'USD');
    assert.equal(reXlsx.records[1].amountUAH, 415);

    const jsonStr = buildUtilitiesExportJson(sample);
    const jsonBuf = new TextEncoder().encode(jsonStr).buffer;
    const reJson = parseUtilitiesSpreadsheetBuffer(jsonBuf, 'utilities.json', {
      defaultCurrency: 'UAH',
      rates: RATES,
    });
    assert.equal(reJson.detectedLayout, 'json');
    assert.equal(reJson.records.length, 2);
  });

  it('parses matrix-style Google Sheets utility tables (dates in col A, services across header row)', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['Дата', 'Свет', 'Вода', 'Газ', 'Итого'],
      ['2026-10-10', 980, 360, 500, 1840],
      ['2026-11-10', 1250, 420, '', 1670],
      ['Итого', 2230, 780, 500, 3510],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Коммуналка 2026');
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;

    const parsed = parseUtilitiesSpreadsheetBuffer(buf, 'bills.xlsx', {
      defaultCurrency: 'UAH',
      rates: RATES,
    });
    assert.equal(parsed.detectedLayout, 'matrix');
    assert.equal(parsed.records.length, 5);
    assert.equal(parsed.records[0].title, 'Свет');
    assert.equal(parsed.records[0].amount, 980);
    assert.equal(parsed.records[3].date, '2026-11-10');
    assert.equal(parsed.records[4].title, 'Вода');
  });

  it('deduplicates re-imported utility records cleanly via mergeUtilityRecords', () => {
    const existing: UtilityRecord[] = [
      { id: 'u1', title: 'Свет', amount: 1250, currency: 'UAH', amountUAH: 1250, date: '2026-11-05' },
    ];
    const incoming: UtilityRecord[] = [
      { id: 'u_dup', title: ' свет ', amount: 1250, currency: 'UAH', amountUAH: 1250, date: '2026-11-05' },
      { id: 'u_new', title: 'Вода', amount: 420, currency: 'UAH', amountUAH: 420, date: '2026-11-07' },
    ];
    const res = mergeUtilityRecords(existing, incoming);
    assert.equal(res.addedCount, 1);
    assert.equal(res.skippedDuplicates, 1);
    assert.equal(res.merged.length, 2);
  });
});
