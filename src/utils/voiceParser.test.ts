import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeCommentForTransaction, parseVoiceTransactions } from './voiceParser';

const BASE_OPTS = {
  defaultCurrency: 'UAH' as const,
  activeYear: 2026,
  activeMonth: 10, // November 2026
  rates: { USD: 41.5, EUR: 45.2, RUB: 0.47 },
  now: new Date(2026, 10, 15, 12, 0, 0),
};

test('parses single-digit kopecks accurately (.05 not .50)', () => {
  const res = parseVoiceTransactions('Кофе 120 гривен 5 копеек', BASE_OPTS);
  assert.equal(res.length, 1);
  assert.equal(res[0].amount, 120.05);
  assert.equal(res[0].currency, 'UAH');
});

test('parses two-digit kopecks and cents accurately', () => {
  const res1 = parseVoiceTransactions('Бензин 1500 гривен 50 копеек', BASE_OPTS);
  assert.equal(res1.length, 1);
  assert.equal(res1[0].amount, 1500.5);
  assert.equal(res1[0].currency, 'UAH');

  const res2 = parseVoiceTransactions('Coffee 12 dollars 5 cents', BASE_OPTS);
  assert.equal(res2.length, 1);
  assert.equal(res2[0].amount, 12.05);
  assert.equal(res2[0].currency, 'USD');
});

test('parses spoken full amounts with thousands and millions', () => {
  const res = parseVoiceTransactions('Зарплата восемьдесят пять тысяч пятьсот гривен', BASE_OPTS);
  assert.equal(res.length, 1);
  assert.equal(res[0].amount, 85500);
  assert.equal(res[0].type, 'income');
});

test('parses spoken dates with spoken years and does not confuse year with amount', () => {
  const res = parseVoiceTransactions(
    'Продукты 2350 гривен 75 копеек 15 августа две тысячи двадцать пятого года',
    BASE_OPTS
  );
  assert.equal(res.length, 1);
  assert.equal(res[0].amount, 2350.75);
  assert.equal(res[0].date, '2025-08-15');
});

test('parses numeric full date DD.MM.YYYY and relative dates', () => {
  const res1 = parseVoiceTransactions('Аренда 16600 грн 07.10.2025', BASE_OPTS);
  assert.equal(res1.length, 1);
  assert.equal(res1[0].amount, 16600);
  assert.equal(res1[0].date, '2025-10-07');

  const res2 = parseVoiceTransactions('Такси 320 грн вчера', BASE_OPTS);
  assert.equal(res2.length, 1);
  assert.equal(res2[0].amount, 320);
  assert.equal(res2[0].date, '2026-11-14');
});

test('parses multi-item voice utterance with mixed currencies and dates', () => {
  const res = parseVoiceTransactions(
    'Продукты 850 гривен 20 копеек 10 ноября 2026 и фриланс 250 долларов 12 ноября 2026',
    BASE_OPTS
  );
  assert.equal(res.length, 2);
  assert.equal(res[0].amount, 850.2);
  assert.equal(res[0].currency, 'UAH');
  assert.equal(res[0].date, '2026-11-10');
  assert.equal(res[1].amount, 250);
  assert.equal(res[1].currency, 'USD');
  assert.equal(res[1].type, 'income');
  assert.equal(res[1].date, '2026-11-12');
});

test('defaults voice date to actual today even when active calendar view is a different month', () => {
  const res = parseVoiceTransactions('Кофе 150 гривен', {
    defaultCurrency: 'UAH',
    activeYear: 2026,
    activeMonth: 8, // Viewing September 2026
    rates: BASE_OPTS.rates,
    now: new Date(2026, 11, 5, 10, 0, 0), // Actual today: December 5, 2026
  });
  assert.equal(res.length, 1);
  assert.equal(res[0].date, '2026-12-05');
});

test('auto-detects Инвестиции and other categories from spoken comments', () => {
  const inv = analyzeCommentForTransaction('Инвестиции', 'expense');
  assert.equal(inv.matched, true);
  assert.equal(inv.type, 'income');
  assert.equal(inv.category, '📈 Инвестиции');

  const invVoice = parseVoiceTransactions('Инвестиции 5000 гривен', BASE_OPTS);
  assert.equal(invVoice.length, 1);
  assert.equal(invVoice[0].type, 'income');
  assert.equal(invVoice[0].category, '📈 Инвестиции');

  const cafe = analyzeCommentForTransaction('Утренний кофе', 'expense');
  assert.equal(cafe.matched, true);
  assert.equal(cafe.category, '☕ Кафе');
});

test('preserves exact spoken wording including interior prepositions while auto-detecting category', () => {
  const gasDist = parseVoiceTransactions('распределение газа 300 гривен', BASE_OPTS);
  assert.equal(gasDist.length, 1);
  assert.equal(gasDist[0].title, 'Распределение газа');
  assert.equal(gasDist[0].category, '💡 Коммуналка');
  assert.equal(gasDist[0].amount, 300);

  const gasFee = parseVoiceTransactions('плата за газ 250 гривен', BASE_OPTS);
  assert.equal(gasFee.length, 1);
  assert.equal(gasFee[0].title, 'Плата за газ');
  assert.equal(gasFee[0].category, '💡 Коммуналка');
});
