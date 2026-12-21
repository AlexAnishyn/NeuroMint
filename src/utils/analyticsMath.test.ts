import assert from 'node:assert/strict';
import test from 'node:test';
import type { Transaction } from '../types';
import {
  buildDrilldownData,
  buildSmoothLinePath,
  groupTransactionsByPeriod,
  monthTickLabelNominative,
  txDetailItemInfo,
  txSubInfo,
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

test('txDetailItemInfo normalizes case, numbers, and currencies for 2nd-level utility items', () => {
  const tx1: Transaction = {
    id: 'u1',
    title: 'доставка газа 350 грн',
    utilityService: 'Газ',
    amount: 350,
    currency: 'UAH',
    amountUAH: 350,
    type: 'expense',
    category: '💡 Коммуналка',
    date: '2026-11-10',
  };
  const tx2: Transaction = {
    ...tx1,
    id: 'u2',
    title: 'Доставка газа',
  };
  const i1 = txDetailItemInfo(tx1, 'ru');
  const i2 = txDetailItemInfo(tx2, 'ru');
  assert.equal(i1.id, i2.id);
  assert.equal(i1.name, 'Доставка газа');
});

test('buildDrilldownData tracks subItemCount at Level 1 and drills into sub-categories at Level 2', () => {
  const utilTxs: Transaction[] = [
    { id: 'g1', title: 'За сам газ', utilityService: 'Газ', amount: 1500, currency: 'UAH', amountUAH: 1500, type: 'expense', category: '💡 Коммуналка', date: '2026-10-10' },
    { id: 'g2', title: 'Доставка газа', utilityService: 'Газ', amount: 500, currency: 'UAH', amountUAH: 500, type: 'expense', category: '💡 Коммуналка', date: '2026-10-10' },
    { id: 'g3', title: 'За сам газ', utilityService: 'Газ', amount: 1800, currency: 'UAH', amountUAH: 1800, type: 'expense', category: '💡 Коммуналка', date: '2026-11-10' },
    { id: 'g4', title: 'Доставка газа', utilityService: 'Газ', amount: 500, currency: 'UAH', amountUAH: 500, type: 'expense', category: '💡 Коммуналка', date: '2026-11-10' },
    { id: 'w1', title: 'Холодная вода', utilityService: 'Вода', amount: 400, currency: 'UAH', amountUAH: 400, type: 'expense', category: '💡 Коммуналка', date: '2026-10-10' },
    { id: 'w2', title: 'Горячая вода', utilityService: 'Вода', amount: 600, currency: 'UAH', amountUAH: 600, type: 'expense', category: '💡 Коммуналка', date: '2026-10-10' },
    { id: 'w3', title: 'Доставка воды', utilityService: 'Вода', amount: 200, currency: 'UAH', amountUAH: 200, type: 'expense', category: '💡 Коммуналка', date: '2026-11-10' },
    { id: 'i1', title: 'Домофон', utilityService: 'Домофон', amount: 90, currency: 'UAH', amountUAH: 90, type: 'expense', category: '💡 Коммуналка', date: '2026-10-10' },
    { id: 'i2', title: 'Домофон', utilityService: 'Домофон', amount: 90, currency: 'UAH', amountUAH: 90, type: 'expense', category: '💡 Коммуналка', date: '2026-11-10' },
  ];

  // Level 1: Utilities overview
  const level1 = buildDrilldownData(
    utilTxs, utilTxs, '💡 Коммуналка', 'expense', null, 'ru', RATES, 2026, 10, null, null, true
  );
  const gasRow = level1.allSeries.find((s) => s.id === 'gas');
  const waterRow = level1.allSeries.find((s) => s.id === 'water');
  const intercomRow = level1.allSeries.find((s) => s.id === 'intercom');
  assert.equal(gasRow?.subItemCount, 2);
  assert.equal(waterRow?.subItemCount, 3);
  assert.equal(intercomRow?.subItemCount, 1);

  // Level 2: Drill inside "gas"
  const gasLevel2 = buildDrilldownData(
    utilTxs, utilTxs, '💡 Коммуналка', 'expense', null, 'ru', RATES, 2026, 10, null, null, true, 'gas'
  );
  assert.equal(gasLevel2.allSeries.length, 2);
  assert.deepEqual(
    gasLevel2.allSeries.map((s) => s.name),
    ['За сам газ', 'Доставка газа']
  );
  assert.equal(gasLevel2.periodTotalUAH, 4300);
  assert.equal(gasLevel2.entryCount, 4);
  assert.deepEqual(gasLevel2.allSeries[0].values, [1500, 1800]);
  assert.deepEqual(gasLevel2.allSeries[1].values, [500, 500]);

  // Level 2 focused on "Доставка газа": share % is relative to Gas total (1000 / 4300)
  const deliveryId = gasLevel2.allSeries[1].id;
  const gasFocused = buildDrilldownData(
    utilTxs, utilTxs, '💡 Коммуналка', 'expense', deliveryId, 'ru', RATES, 2026, 10, null, null, true, 'gas'
  );
  assert.equal(gasFocused.periodTotalUAH, 1000);
  assert.equal(Math.round(gasFocused.periodSharePct), 23);
});

test('txSubInfo and buildDrilldownData group "прочее (тепловая энергия)" under Heating, never Electricity', () => {
  const base = {
    amount: 1500,
    currency: 'UAH' as const,
    amountUAH: 1500,
    type: 'expense' as const,
    category: '💡 Коммуналка',
    date: '2026-11-15',
  };

  assert.deepEqual(
    txSubInfo({ ...base, id: 'h1', title: 'прочее (тепловая энергия)' }, 'ru'),
    { id: 'heat', name: 'Отопление' }
  );
  assert.deepEqual(
    txSubInfo({ ...base, id: 'h2', title: 'Прочее (тепловая энергия)', utilityService: 'Прочее' }, 'ru'),
    { id: 'heat', name: 'Отопление' }
  );
  assert.deepEqual(
    txSubInfo({ ...base, id: 'h3', title: 'теплоэнерго' }, 'ru'),
    { id: 'heat', name: 'Отопление' }
  );
  assert.deepEqual(
    txSubInfo({ ...base, id: 'h4', title: 'теплоенергія' }, 'uk'),
    { id: 'heat', name: 'Опалення' }
  );
  assert.deepEqual(
    txSubInfo({ ...base, id: 'p1', title: 'Электроэнергия' }, 'ru'),
    { id: 'power', name: 'Свет' }
  );
  assert.deepEqual(
    txSubInfo({ ...base, id: 'p2', title: 'Облэнерго' }, 'ru'),
    { id: 'power', name: 'Свет' }
  );

  const txs: Transaction[] = [
    { ...base, id: 't1', title: 'прочее (тепловая энергия)', amount: 1850, amountUAH: 1850 },
    { ...base, id: 't2', title: 'Отопление', amount: 1200, amountUAH: 1200 },
    { ...base, id: 't3', title: 'Свет электроэнергия', amount: 920, amountUAH: 920 },
  ];

  const drill = buildDrilldownData(
    txs,
    txs,
    '💡 Коммуналка',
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
  const heatSeries = drill.allSeries.find((s) => s.id === 'heat');
  const powerSeries = drill.allSeries.find((s) => s.id === 'power');
  assert.ok(heatSeries, 'Expected Heating series');
  assert.ok(powerSeries, 'Expected Electricity series');
  assert.equal(heatSeries.total, 3050, 'Thermal energy must be summed inside Heating');
  assert.equal(heatSeries.subItemCount, 2, 'Heating should show 2 distinct items for 2nd-level drilldown');
  assert.equal(powerSeries.total, 920, 'Electricity must NOT include thermal energy');
});


