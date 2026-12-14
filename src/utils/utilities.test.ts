import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ExchangeRates, Transaction, UtilityRecord } from '../types';
import { UTILITIES_CATEGORY_ID } from '../data/constants';
import {
  addUtilityService,
  buildCombinedUtilityEntries,
  buildUtilityServiceBreakdown,
  buildUtilitySplitTotals,
  buildUtilityTrendSeries,
  deleteUtilityService,
  extractUniqueUtilityServices,
  filterUtilitiesByPeriod,
  filterUtilitiesBySearch,
  getDefaultUtilityServices,
  getUtilityIcon,
  parseVoiceUtilityRecords,
  sanitizeUtilityRecord,
  toSyntheticUtilityTransactions,
  updateUtilityService,
} from './utilities';

const RATES: ExchangeRates = { USD: 41.5, EUR: 45.2, RUB: 0.47 };

const SAMPLE_UTILITIES: UtilityRecord[] = [
  { id: 'u1', title: 'Свет', amount: 1200, currency: 'UAH', amountUAH: 1200, date: '2026-10-12', note: '1420 кВт' },
  { id: 'u2', title: 'Вода', amount: 400, currency: 'UAH', amountUAH: 400, date: '2026-10-15' },
  { id: 'u3', title: 'Свет', amount: 1500, currency: 'UAH', amountUAH: 1500, date: '2026-11-10', note: '1580 кВт' },
  { id: 'u4', title: 'Газ', amount: 800, currency: 'UAH', amountUAH: 800, date: '2026-11-11' },
  { id: 'u5', title: 'Интернет', amount: 10, currency: 'USD', amountUAH: 415, date: '2026-11-18' },
];

describe('utilities autonomous tracker logic', () => {
  it('sanitizes utility records cleanly without any category or tx type', () => {
    const rec = sanitizeUtilityRecord(
      { title: '  Свет  ', amount: 950.5, currency: 'uah', date: '2026-11-05', note: '2100 кВт' },
      RATES,
      '2026-11-01',
      'UAH'
    );
    assert.ok(rec);
    assert.equal(rec.title, 'Свет');
    assert.equal(rec.amount, 950.5);
    assert.equal(rec.currency, 'UAH');
    assert.equal(rec.amountUAH, 950.5);
    assert.equal(rec.note, '2100 кВт');
    assert.equal('category' in rec, false);
    assert.equal('type' in rec, false);

    assert.equal(sanitizeUtilityRecord({ title: 'Zero', amount: 0 }, RATES, '2026-11-01'), null);
  });

  it('filters utilities strictly by calendar period (month, range, all-time)', () => {
    const nov = filterUtilitiesByPeriod(SAMPLE_UTILITIES, {
      isAllTime: false,
      activeYear: 2026,
      activeMonth: 10, // November (0-indexed)
      activeRangeStart: null,
      activeRangeEnd: null,
    });
    assert.equal(nov.length, 3);

    const range = filterUtilitiesByPeriod(SAMPLE_UTILITIES, {
      isAllTime: false,
      activeYear: 2026,
      activeMonth: 10,
      activeRangeStart: '2026-11-01',
      activeRangeEnd: '2026-11-12',
    });
    assert.equal(range.length, 2);

    const all = filterUtilitiesByPeriod(SAMPLE_UTILITIES, {
      isAllTime: true,
      activeYear: 2026,
      activeMonth: 10,
      activeRangeStart: null,
      activeRangeEnd: null,
    });
    assert.equal(all.length, 5);
  });

  it('builds a 6-month trend curve and computes accurate month-over-month delta %', () => {
    const scope = {
      isAllTime: false,
      activeYear: 2026,
      activeMonth: 10, // November
      activeRangeStart: null,
      activeRangeEnd: null,
    };
    const scoped = filterUtilitiesByPeriod(SAMPLE_UTILITIES, scope);
    const trendAll = buildUtilityTrendSeries(SAMPLE_UTILITIES, scoped, scope, null, 'ru', RATES);
    assert.equal(trendAll.mode, 'month');
    assert.equal(trendAll.points.length, 6);
    // Nov total = 1500 + 800 + 415 = 2715; Oct total = 1200 + 400 = 1600 -> +70%
    assert.equal(trendAll.currentTotalUAH, 2715);
    assert.equal(trendAll.prevTotalUAH, 1600);
    assert.equal(trendAll.deltaPct, 70);

    // Filtered to "Свет": Nov 1500 vs Oct 1200 -> +25%
    const trendLight = buildUtilityTrendSeries(SAMPLE_UTILITIES, scoped, scope, 'свет', 'ru', RATES);
    assert.equal(trendLight.currentTotalUAH, 1500);
    assert.equal(trendLight.prevTotalUAH, 1200);
    assert.equal(trendLight.deltaPct, 25);
  });

  it('extracts unique utility services, icons, and supports search', () => {
    const services = extractUniqueUtilityServices(SAMPLE_UTILITIES, RATES);
    assert.equal(services[0].label, 'Свет');
    assert.equal(services[0].count, 2);
    assert.equal(getUtilityIcon('Свет'), '⚡');
    assert.equal(getUtilityIcon('Вода холодная'), '💧');
    assert.equal(getUtilityIcon('Газ'), '🔥');

    const found = filterUtilitiesBySearch(SAMPLE_UTILITIES, '1580', 'UAH', RATES);
    assert.equal(found.length, 1);
    assert.equal(found[0].id, 'u3');
  });

  it('parses spoken multi-item utility phrases into category-free drafts', () => {
    const drafts = parseVoiceUtilityRecords('Свет 1250 гривен, вода 420 гривен', {
      defaultCurrency: 'UAH',
      activeYear: 2026,
      activeMonth: 10,
      rates: RATES,
      lang: 'ru',
    });
    assert.equal(drafts.length, 2);
    assert.equal(drafts[0].amount, 1250);
    assert.match(drafts[0].title.toLowerCase(), /свет/);
    assert.equal(drafts[1].amount, 420);
    assert.match(drafts[1].title.toLowerCase(), /вод/);
  });

  it('includes Домофон in default services and supports add/edit/delete of custom services', () => {
    const defaults = getDefaultUtilityServices('ru');
    assert.ok(defaults.some((s) => s.label === 'Домофон' && s.icon === '🔑'));

    const added = addUtilityService(defaults, { label: 'Парковка', icon: '🚗', color: '#10b981' });
    assert.equal(added.length, defaults.length + 1);
    const parking = added[added.length - 1];
    assert.equal(parking.label, 'Парковка');

    const edited = updateUtilityService(added, parking.id, { label: 'Гараж', icon: '🏠' });
    assert.equal(edited.oldLabel, 'Парковка');
    assert.equal(edited.newLabel, 'Гараж');
    assert.ok(edited.services.some((s) => s.id === parking.id && s.label === 'Гараж'));

    const removed = deleteUtilityService(edited.services, parking.id);
    assert.equal(removed.length, defaults.length);
  });

  it('merges personal 💡 Коммуналка operations with relatives utility records and splits per service accurately', () => {
    const myOps: Transaction[] = [
      { id: 'tx_u1', title: 'Свет', amount: 600, currency: 'UAH', amountUAH: 600, type: 'expense', category: UTILITIES_CATEGORY_ID, date: '2026-11-10' },
      { id: 'tx_u2', title: 'Домофон', amount: 60, currency: 'UAH', amountUAH: 60, type: 'expense', category: UTILITIES_CATEGORY_ID, date: '2026-11-11' },
      { id: 'tx_other', title: 'Кофе', amount: 150, currency: 'UAH', amountUAH: 150, type: 'expense', category: '☕ Кафе', date: '2026-11-12' },
    ];
    const relUtils: UtilityRecord[] = [
      { id: 'rel_1', title: 'Свет', amount: 600, currency: 'UAH', amountUAH: 600, date: '2026-11-10' },
      { id: 'rel_2', title: 'Вода', amount: 340, currency: 'UAH', amountUAH: 340, date: '2026-11-12' },
    ];

    const combined = buildCombinedUtilityEntries(myOps, relUtils, RATES);
    assert.equal(combined.length, 4); // Coffee excluded, 2 mine + 2 relatives merged!

    const totals = buildUtilitySplitTotals(combined, RATES);
    assert.equal(totals.totalUAH, 1600);
    assert.equal(totals.mineUAH, 660);
    assert.equal(totals.relativesUAH, 940);
    assert.equal(totals.mineCount, 2);
    assert.equal(totals.relativesCount, 2);

    const breakdown = buildUtilityServiceBreakdown(combined, getDefaultUtilityServices('ru'), RATES);
    assert.equal(breakdown[0].label, 'Свет');
    assert.equal(breakdown[0].totalUAH, 1200);
    assert.equal(breakdown[0].mineUAH, 600);
    assert.equal(breakdown[0].relativesUAH, 600);
    assert.equal(breakdown[0].pct, 75);

    const synthetic = toSyntheticUtilityTransactions(relUtils, RATES);
    assert.equal(synthetic.length, 2);
    assert.equal(synthetic[0].category, UTILITIES_CATEGORY_ID);
    assert.equal(synthetic[0].type, 'expense');
  });
});
