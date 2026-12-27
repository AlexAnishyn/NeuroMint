import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ExchangeRates, Transaction } from '../types';
import { buildAnalyticsSearchReport } from './analyticsSearch';

const RATES: ExchangeRates = { USD: 41.2, EUR: 44.5, RUB: 0.43 };

const ALL_TXS: Transaction[] = [
  {
    id: '1',
    title: 'Перевод Диме на карту',
    amount: 1500,
    currency: 'UAH',
    amountUAH: 1500,
    type: 'expense',
    category: '📦 Прочие расходы',
    date: '2026-01-10',
  },
  {
    id: '2',
    title: 'Расчет с Димой за ремонт',
    amount: 3000,
    currency: 'UAH',
    amountUAH: 3000,
    type: 'expense',
    category: '🏠 Жильё',
    date: '2026-03-14',
  },
  {
    id: '3',
    title: 'Перевод Диме на карту',
    amount: 1000,
    currency: 'UAH',
    amountUAH: 1000,
    type: 'expense',
    category: '📦 Прочие расходы',
    date: '2026-04-05',
  },
  {
    id: '4',
    title: 'Диме за кофе',
    amount: 500,
    currency: 'UAH',
    amountUAH: 500,
    type: 'expense',
    category: '☕ Кафе',
    date: '2026-04-18',
  },
  {
    id: '5',
    title: 'Возврат от Димы',
    amount: 2200,
    currency: 'UAH',
    amountUAH: 2200,
    type: 'income',
    category: '💰 Прочие доходы',
    date: '2026-04-20',
  },
  {
    id: '6',
    title: 'Сильпо продукты',
    amount: 2500,
    currency: 'UAH',
    amountUAH: 2500,
    type: 'expense',
    category: '🛒 Продукты',
    date: '2026-04-12',
  },
  {
    id: '7',
    title: 'Хлеб, сыр, молоко',
    amount: 450,
    currency: 'UAH',
    amountUAH: 450,
    type: 'expense',
    category: '📦 Прочие расходы',
    date: '2026-04-15',
  },
];

describe('buildAnalyticsSearchReport', () => {
  it('builds dynamic monthly timeline with zero-filled silent months for All Time query "Дима"', () => {
    const report = buildAnalyticsSearchReport({
      query: 'Дима',
      txType: 'expense',
      periodTransactions: ALL_TXS,
      allTransactions: ALL_TXS,
      periodTypeTotalUAH: 8950,
      lang: 'ru',
      displayCurrency: 'UAH',
      rates: RATES,
      grouping: 'auto',
      isAllTime: true,
      activeRangeStart: null,
      activeRangeEnd: null,
    });

    assert.equal(report.entryCount, 4);
    assert.equal(report.periodTotalUAH, 6000);
    assert.equal(report.averageUAH, 1500);
    assert.equal(report.maxTx?.id, '2');
    assert.equal(report.maxTxAmountUAH, 3000);
    assert.equal(report.minTx?.id, '4');
    assert.equal(report.minTxAmountUAH, 500);
    assert.equal(report.effectiveGrouping, 'month');
    // Jan, Feb (filled 0!), Mar, Apr
    assert.deepEqual(
      report.buckets.map((b) => [b.key, b.valueUAH]),
      [
        ['2026-01', 1500],
        ['2026-02', 0],
        ['2026-03', 3000],
        ['2026-04', 1500],
      ]
    );
    assert.equal(report.peakBucket?.key, '2026-03');
    assert.equal(report.oppositePeriodCount, 1);
    assert.equal(report.oppositePeriodTotalUAH, 2200);
    // Sub-series grouped by comment/indicator sorted by total descending
    assert.equal(report.subSeries.length, 3);
    assert.equal(report.subSeries[0].name, 'Расчет с Димой за ремонт');
    assert.equal(report.subSeries[0].totalUAH, 3000);
    assert.equal(report.subSeries[1].name, 'Перевод Диме на карту');
    assert.equal(report.subSeries[1].totalUAH, 2500);
    assert.equal(report.subSeries[1].count, 2);
  });

  it('scopes to active single month with daily dynamics while computing All-Time metrics', () => {
    const aprilTxs = ALL_TXS.filter((t) => t.date.startsWith('2026-04'));
    const report = buildAnalyticsSearchReport({
      query: 'Дима',
      txType: 'expense',
      periodTransactions: aprilTxs,
      allTransactions: ALL_TXS,
      periodTypeTotalUAH: 4450,
      lang: 'ru',
      displayCurrency: 'UAH',
      rates: RATES,
      grouping: 'auto',
      isAllTime: false,
      activeRangeStart: null,
      activeRangeEnd: null,
    });

    assert.equal(report.effectiveGrouping, 'day');
    assert.equal(report.entryCount, 2);
    assert.equal(report.periodTotalUAH, 1500);
    assert.equal(report.allTimeMatchedCount, 4);
    assert.equal(report.allTimeTotalUAH, 6000);
    assert.deepEqual(
      report.buckets.map((b) => [b.key, b.valueUAH]),
      [
        ['2026-04-05', 1000],
        ['2026-04-18', 500],
      ]
    );
  });

  it('applies full semantic search ("питание") to pull groceries, cafes, and individual food items', () => {
    const aprilTxs = ALL_TXS.filter((t) => t.date.startsWith('2026-04'));
    const report = buildAnalyticsSearchReport({
      query: 'питание',
      txType: 'expense',
      periodTransactions: aprilTxs,
      allTransactions: ALL_TXS,
      periodTypeTotalUAH: 4450,
      lang: 'ru',
      displayCurrency: 'UAH',
      rates: RATES,
      grouping: 'auto',
      isAllTime: false,
      activeRangeStart: null,
      activeRangeEnd: null,
    });

    // Pulls "Диме за кофе" (☕ Кафе), "Сильпо продукты" (🛒 Продукты), "Хлеб, сыр, молоко"
    assert.equal(report.entryCount, 3);
    assert.equal(report.periodTotalUAH, 3450);
  });

  it('provides All-Time and opposite-tab hints when current period has zero matches', () => {
    const febTxs: Transaction[] = [
      {
        id: 'inc_feb',
        title: 'Перевод от Димы',
        amount: 5000,
        currency: 'UAH',
        amountUAH: 5000,
        type: 'income',
        category: '💰 Прочие доходы',
        date: '2026-02-05',
      },
    ];
    const report = buildAnalyticsSearchReport({
      query: 'Дима',
      txType: 'expense',
      periodTransactions: febTxs,
      allTransactions: [...ALL_TXS, ...febTxs],
      periodTypeTotalUAH: 0,
      lang: 'ru',
      displayCurrency: 'UAH',
      rates: RATES,
      grouping: 'auto',
      isAllTime: false,
      activeRangeStart: null,
      activeRangeEnd: null,
    });

    assert.equal(report.entryCount, 0);
    assert.equal(report.allTimeMatchedCount, 4);
    assert.equal(report.allTimeTotalUAH, 6000);
    assert.equal(report.oppositePeriodCount, 1);
    assert.equal(report.oppositePeriodTotalUAH, 5000);
  });
});
