import assert from 'node:assert/strict';
import test from 'node:test';
import type { Transaction } from '../types';
import {
  buildDrilldownData,
  buildSmoothLinePath,
  groupTransactionsByPeriod,
  monthTickLabelNominative,
} from './analyticsMath';

const RATES = { USD: 41.5, EUR: 45.2, RUB: 0.47 };

const SAMPLE_TX: Transaction[] = [
  { id: '1', title: 'Зарплата', amount: 80000, currency: 'UAH', amountUAH: 80000, type: 'income', category: '💰 Зарплата', date: '2026-08-05' },
  { id: '2', title: 'Дизайн лендинга', amount: 15000, currency: 'UAH', amountUAH: 15000, type: 'income', category: '💻 Фриланс', date: '2026-08-18' },
  { id: '3', title: 'Зарплата', amount: 82000, currency: 'UAH', amountUAH: 82000, type: 'income', category: '💰 Зарплата', date: '2026-11-05' },
  { id: '4', title: 'Дивиденды', amount: 6500, currency: 'UAH', amountUAH: 6500, type: 'income', category: '📈 Инвестиции', date: '2026-11-14' },
  { id: '5', title: 'Бензин ОККО', amount: 3000, currency: 'UAH', amountUAH: 3000, type: 'expense', category: '🚗 Транспорт', date: '2026-11-10' },
  { id: '6', title: 'Такси', amount: 450, currency: 'UAH', amountUAH: 450, type: 'expense', category: '🚗 Транспорт', date: '2026-11-18' },
  { id: '7', title: 'Продукты', amount: 2500, currency: 'UAH', amountUAH: 2500, type: 'expense', category: '🛒 Продукты', date: '2026-11-11' },
  { id: '8', title: 'Шиномонтаж', amount: 2200, currency: 'UAH', amountUAH: 2200, type: 'expense', category: '🚗 Транспорт', date: '2026-08-09' },
];

test('monthTickLabelNominative uses nominative case ("август", never "августа")', () => {
  assert.equal(monthTickLabelNominative('2026-08', 'ru', false), 'август');
  assert.equal(monthTickLabelNominative('2026-11', 'ru', false), 'ноябрь');
  assert.equal(monthTickLabelNominative('2026-08', 'uk', false), 'серпень');
  assert.equal(monthTickLabelNominative('2026-08', 'ru', true), 'август 26');
});

test('groupTransactionsByPeriod supports day, week, month, and year groupings', () => {
  const incomes = SAMPLE_TX.filter((t) => t.type === 'income');

  const byDay = groupTransactionsByPeriod(incomes, 'day', 'ru', RATES);
  assert.equal(byDay.length, 4);
  assert.equal(byDay[0].label, '05.08');

  const byWeek = groupTransactionsByPeriod(incomes, 'week', 'ru', RATES);
  assert.equal(byWeek.length, 4);

  const byMonth = groupTransactionsByPeriod(incomes, 'month', 'ru', RATES);
  assert.equal(byMonth.length, 2);
  assert.equal(byMonth[0].label, 'август');
  assert.equal(byMonth[0].valueUAH, 95000);
  assert.equal(byMonth[1].label, 'ноябрь');
  assert.equal(byMonth[1].valueUAH, 88500);

  const byYear = groupTransactionsByPeriod(incomes, 'year', 'ru', RATES);
  assert.equal(byYear.length, 1);
  assert.equal(byYear[0].label, '2026');
  assert.equal(byYear[0].valueUAH, 183500);
});

test('buildDrilldownData strictly scopes single-day selection to that exact day and its subcategories', () => {
  const dayTx = SAMPLE_TX.filter((t) => t.date === '2026-11-10');
  const res = buildDrilldownData(
    SAMPLE_TX,
    dayTx,
    '🚗 Транспорт',
    'expense',
    null,
    'ru',
    RATES,
    2026,
    10,
    '2026-11-10',
    '2026-11-10',
    false
  );
  assert.equal(res.granularity, 'day');
  assert.deepEqual(res.months, ['2026-11-10']);
  assert.deepEqual(res.monthLabels, ['10.11']);
  // Only "Бензин ОККО" occurred on 2026-11-10 — NOT "Такси" or "Шиномонтаж"
  assert.equal(res.series.length, 1);
  assert.equal(res.series[0].name, 'Бензин ОККО');
  assert.equal(res.series[0].total, 3000);
  assert.equal(res.periodTotalUAH, 3000);
  assert.equal(res.entryCount, 1);
});

test('buildDrilldownData strictly scopes single-month selection to days and subcategories inside that month', () => {
  const novTx = SAMPLE_TX.filter((t) => t.date.startsWith('2026-11'));
  const res = buildDrilldownData(
    SAMPLE_TX,
    novTx,
    '🚗 Транспорт',
    'expense',
    null,
    'ru',
    RATES,
    2026,
    10,
    null,
    null,
    false
  );
  assert.equal(res.granularity, 'day');
  assert.deepEqual(res.monthLabels, ['10.11', '18.11']);
  // Must exclude August "Шиномонтаж"
  assert.equal(res.series.length, 2);
  assert.deepEqual(
    res.series.map((s) => s.name),
    ['Бензин ОККО', 'Такси']
  );
  assert.equal(res.periodTotalUAH, 3450);
});

test('buildDrilldownData uses nominative months across All Time selection', () => {
  const res = buildDrilldownData(
    SAMPLE_TX,
    SAMPLE_TX,
    null,
    'income',
    null,
    'ru',
    RATES,
    2026,
    10,
    null,
    null,
    true
  );
  assert.equal(res.granularity, 'month');
  assert.equal(res.series.length, 3);
  assert.ok(res.monthLabels.includes('август'));
  assert.ok(res.monthLabels.includes('ноябрь'));
  assert.ok(!res.monthLabels.includes('августа'));
  assert.equal(res.periodTotalUAH, 183500);
});

test('buildSmoothLinePath builds valid cubic Bezier SVG path', () => {
  const d = buildSmoothLinePath(
    [
      { x: 10, y: 100 },
      { x: 50, y: 40 },
      { x: 90, y: 80 },
    ],
    120
  );
  assert.ok(d.startsWith('M 10.0 100.0'));
  assert.ok(d.includes(' C '));
});
