import test from 'node:test';
import assert from 'node:assert/strict';
import type { Transaction } from '../types';
import {
  buildMonthGridCells,
  buildSelectableYears,
  getDatedRecordYearBoundsCached,
  getMonthDayStyle,
  getTransactionYearBoundsCached,
  getTxDayFlagsCached,
} from './calendarCache';
import {
  DEFAULT_SEARCH_SORT,
  getSearchSortOptions,
  isDateGroupedSort,
  sortSearchItems,
} from './searchSort';

interface DemoItem {
  id: string;
  date: string;
  amount: number;
  title: string;
}

const SAMPLE_ITEMS: DemoItem[] = [
  { id: 'tx-1', date: '2026-12-10', amount: 650, title: 'Арвут кофе' },
  { id: 'tx-2', date: '2026-12-18', amount: 120, title: 'Arvut вода' },
  { id: 'tx-3', date: '2026-12-03', amount: 2400, title: 'Арвут закупка' },
  { id: 'tx-4', date: '2026-12-15', amount: 950, title: 'Арвут доставка' },
];

const accessors = {
  getDate: (x: DemoItem) => x.date,
  getAmount: (x: DemoItem) => x.amount,
  getTitle: (x: DemoItem) => x.title,
  getId: (x: DemoItem) => x.id,
};

test('sortSearchItems sorts by date descending and ascending', () => {
  const newest = sortSearchItems(SAMPLE_ITEMS, 'date_desc', accessors);
  assert.deepEqual(
    newest.map((x) => x.id),
    ['tx-2', 'tx-4', 'tx-1', 'tx-3']
  );

  const oldest = sortSearchItems(SAMPLE_ITEMS, 'date_asc', accessors);
  assert.deepEqual(
    oldest.map((x) => x.id),
    ['tx-3', 'tx-1', 'tx-4', 'tx-2']
  );
});

test('sortSearchItems sorts by amount high-to-low and low-to-high without mutating input', () => {
  const originalOrder = SAMPLE_ITEMS.map((x) => x.id);

  const highToLow = sortSearchItems(SAMPLE_ITEMS, 'amount_desc', accessors);
  assert.deepEqual(
    highToLow.map((x) => x.amount),
    [2400, 950, 650, 120]
  );

  const lowToHigh = sortSearchItems(SAMPLE_ITEMS, 'amount_asc', accessors);
  assert.deepEqual(
    lowToHigh.map((x) => x.amount),
    [120, 650, 950, 2400]
  );

  assert.deepEqual(
    SAMPLE_ITEMS.map((x) => x.id),
    originalOrder
  );
});

test('sortSearchItems sorts alphabetically by title and breaks amount ties by date desc', () => {
  const byTitle = sortSearchItems(
    [
      { id: 'a', date: '2026-12-01', amount: 100, title: 'Свет' },
      { id: 'b', date: '2026-12-02', amount: 200, title: 'Вода' },
      { id: 'c', date: '2026-12-03', amount: 300, title: 'Газ' },
    ],
    'title_asc',
    accessors
  );
  assert.deepEqual(
    byTitle.map((x) => x.title),
    ['Вода', 'Газ', 'Свет']
  );

  const tied = sortSearchItems(
    [
      { id: 'old', date: '2026-11-01', amount: 500, title: 'A' },
      { id: 'new', date: '2026-12-01', amount: 500, title: 'B' },
    ],
    'amount_desc',
    accessors
  );
  assert.deepEqual(
    tied.map((x) => x.id),
    ['new', 'old']
  );
});

test('isDateGroupedSort and getSearchSortOptions cover all modes', () => {
  assert.equal(DEFAULT_SEARCH_SORT, 'date_desc');
  assert.equal(isDateGroupedSort('date_desc'), true);
  assert.equal(isDateGroupedSort('date_asc'), true);
  assert.equal(isDateGroupedSort('amount_desc'), false);
  assert.equal(isDateGroupedSort('amount_asc'), false);
  assert.equal(isDateGroupedSort('title_asc'), false);

  const optsRu = getSearchSortOptions('ru');
  assert.equal(optsRu.length, 5);
  assert.equal(getSearchSortOptions('en').length, 5);
  assert.equal(getSearchSortOptions('uk').length, 5);
});

test('buildMonthGridCells caches grids and aligns Monday-first 42-day grid', () => {
  const dec2026A = buildMonthGridCells(2026, 11);
  const dec2026B = buildMonthGridCells(2026, 11);
  assert.equal(dec2026A, dec2026B, 'same month should return cached array reference');
  assert.equal(dec2026A.length, 42);

  // Overflow normalization: month 12 of 2025 === Jan 2026
  const jan2026A = buildMonthGridCells(2025, 12);
  const jan2026B = buildMonthGridCells(2026, 0);
  assert.equal(jan2026A, jan2026B);

  // Dec 1, 2026 is Tuesday -> index 0 is Nov 30 (Monday), index 1 is Dec 1
  assert.equal(dec2026A[0].iso, '2026-11-30');
  assert.equal(dec2026A[0].inMonth, false);
  assert.equal(dec2026A[1].iso, '2026-12-01');
  assert.equal(dec2026A[1].inMonth, true);
});

test('getMonthDayStyle returns stable precomputed references', () => {
  const s1 = getMonthDayStyle(11, true, false);
  const s2 = getMonthDayStyle(11, true, false);
  const sToday = getMonthDayStyle(11, true, true);
  const sOther = getMonthDayStyle(11, false, false);
  assert.equal(s1, s2);
  assert.notEqual(s1, sToday);
  assert.notEqual(s1, sOther);
  assert.ok(sToday.boxShadow);
});

test('getTxDayFlagsCached uses WeakMap cache and computes income/expense flags', () => {
  const txs: Transaction[] = [
    { id: '1', type: 'income', amount: 1000, amountUAH: 1000, currency: 'UAH', category: 'salary', title: 'Salary', date: '2026-12-05' },
    { id: '2', type: 'expense', amount: 250, amountUAH: 250, currency: 'UAH', category: 'food', title: 'Food', date: '2026-12-05' },
    { id: '3', type: 'expense', amount: 100, amountUAH: 100, currency: 'UAH', category: 'food', title: 'Coffee', date: '2026-12-06' },
  ];

  const flagsA = getTxDayFlagsCached(txs);
  const flagsB = getTxDayFlagsCached(txs);
  assert.equal(flagsA, flagsB, 'unchanged array reference should hit WeakMap cache');
  assert.deepEqual(flagsA.get('2026-12-05'), { inc: true, exp: true });
  assert.deepEqual(flagsA.get('2026-12-06'), { inc: false, exp: true });
  assert.equal(flagsA.get('2026-12-07'), undefined);
});

test('buildSelectableYears defaults to 2017..2040 and auto-expands for earlier/later loaded data', () => {
  const defaultYears = buildSelectableYears(2026);
  assert.equal(defaultYears[0], 2017);
  assert.equal(defaultYears[defaultYears.length - 1], 2040);
  assert.equal(defaultYears.includes(2016), false, 'years before 2017 should not appear without earlier data');
  assert.ok(defaultYears.includes(2017), '2017 must be selectable by default');
  assert.ok(defaultYears.includes(2040), '2040 must be selectable by default');

  const withEarlierData = buildSelectableYears(2026, [2013]);
  assert.equal(withEarlierData[0], 2013);
  assert.equal(withEarlierData[withEarlierData.length - 1], 2040);

  const expandedBoth = buildSelectableYears(2026, [2011, 2045]);
  assert.equal(expandedBoth[0], 2011);
  assert.equal(expandedBoth[expandedBoth.length - 1], 2045);
});

test('getTransactionYearBoundsCached and getDatedRecordYearBoundsCached return cached min/max years', () => {
  const txs: Transaction[] = [
    { id: '1', type: 'expense', amount: 500, amountUAH: 500, currency: 'UAH', category: 'food', title: 'Old', date: '2014-03-14' },
    { id: '2', type: 'income', amount: 1000, amountUAH: 1000, currency: 'UAH', category: 'salary', title: 'New', date: '2026-12-01' },
  ];
  const b1 = getTransactionYearBoundsCached(txs);
  const b2 = getTransactionYearBoundsCached(txs);
  assert.equal(b1, b2);
  assert.deepEqual(b1, { minYear: 2014, maxYear: 2026 });

  const utils = [{ date: '2012-01-10' }, { date: '2025-05-02' }];
  const u1 = getDatedRecordYearBoundsCached(utils);
  const u2 = getDatedRecordYearBoundsCached(utils);
  assert.equal(u1, u2);
  assert.deepEqual(u1, { minYear: 2012, maxYear: 2025 });
});
