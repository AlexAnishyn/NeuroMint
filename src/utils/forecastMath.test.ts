import assert from 'node:assert/strict';
import test from 'node:test';
import type { SavingsGoal, Transaction } from '../types';
import {
  allTimeNetUAH,
  buildForecastVisualModel,
  computeAllocatedGoalsUAH,
  computeAvailableForGoalUAH,
  computePlanBalanceSummary,
  evaluateGoalStatus,
  validateGoalSavedAmount,
} from './forecastMath';

const RATES = { USD: 41.5, EUR: 45.2, RUB: 0.47 };

const TX: Transaction[] = [
  { id: '1', title: 'Зарплата', amount: 80000, currency: 'UAH', amountUAH: 80000, type: 'income', category: '💰 Зарплата', date: '2026-11-05' },
  { id: '2', title: 'Аренда', amount: 15000, currency: 'UAH', amountUAH: 15000, type: 'expense', category: '🏠 Жильё', date: '2026-11-07' },
  { id: '3', title: 'Продукты', amount: 10000, currency: 'UAH', amountUAH: 10000, type: 'expense', category: '🛒 Продукты', date: '2026-10-12' },
];

test('buildForecastVisualModel outputs personalized 1-sentence messages with actual user figures', () => {
  const model = buildForecastVisualModel(
    TX,
    2026,
    10,
    'ru',
    'UAH',
    RATES,
    new Date(2026, 10, 15, 12, 0, 0)
  );
  assert.equal(model.metrics.length, 4);
  const ids = model.metrics.map((m) => m.id);
  assert.deepEqual(ids, ['status', 'reserve', 'pace', 'deviation']);

  const [status, reserve, pace, deviation] = model.metrics;
  // Personalized messages include actual formatted amounts/percentages and no textbook definitions
  assert.match(status.helpBody, /Вероятно, у вас останется .*50.*000.*₴ к концу месяца при текущем ритме трат\./);
  assert.match(reserve.helpBody, /можно спокойно тратить каждый день до конца месяца, чтобы не уйти в минус\./);
  assert.match(pace.helpBody, /Сейчас вы тратите в среднем .*1.*000.*₴ каждый день\./);
  assert.match(deviation.helpBody, /Вы тратите на 200% больше, чем в прошлом месяце\./);

  model.metrics.forEach((m) => {
    assert.equal(m.helpBody.includes('Что такое'), false);
    assert.equal(m.helpBody.includes('Расчёт:'), false);
    const sentenceCount = m.helpBody.split('.').filter((s) => s.trim().length > 0).length;
    assert.equal(sentenceCount, 1, `Expected 1 concise sentence for ${m.id}, got: ${m.helpBody}`);
  });
  assert.equal(status.tone, 'good');
});

test('buildForecastVisualModel syncs with All Time calendar mode and aggregates all transactions', () => {
  const model = buildForecastVisualModel(
    TX,
    2026,
    11,
    'ru',
    'UAH',
    RATES,
    new Date(2026, 11, 6, 12, 0, 0),
    { isAllTime: true, periodLabel: 'Всё время' }
  );
  assert.equal(model.isAllTime, true);
  assert.equal(model.monthLabel, 'Всё время');
  assert.equal(model.incomeUAH, 80000);
  assert.equal(model.expenseUAH, 25000);
  assert.equal(model.projectedNetUAH, 55000);
  // Latest month (Nov: 15000) vs prior avg (Oct: 10000) -> +50%
  assert.equal(Math.round(model.cmpPct || 0), 50);
  assert.match(model.metrics[0].helpBody, /За всё время у вас накопился чистый остаток .*55.*000.*₴\./);
  assert.match(model.metrics[3].helpBody, /на 50% больше/);
});

test('buildForecastVisualModel syncs with custom date ranges', () => {
  const model = buildForecastVisualModel(
    TX,
    2026,
    10,
    'ru',
    'UAH',
    RATES,
    new Date(2026, 11, 6, 12, 0, 0),
    { rangeStart: '2026-11-01', rangeEnd: '2026-11-10', periodLabel: '1–10 нояб.' }
  );
  assert.equal(model.isCustomRange, true);
  assert.equal(model.monthLabel, '1–10 нояб.');
  assert.equal(model.incomeUAH, 80000);
  assert.equal(model.expenseUAH, 15000);
  assert.equal(model.totalDays, 10);
  assert.equal(model.avgDailyExpUAH, 1500);
});

test('internal goal counter caps allocations to net balance without mutating transactions', () => {
  assert.equal(allTimeNetUAH(TX, RATES), 55000);

  const goals: SavingsGoal[] = [
    { id: 'g1', name: 'Ноутбук', target: 30000, saved: 30000, currency: 'UAH', deadline: '2026-12-31', booked: 0 },
    { id: 'g2', name: 'Отпуск', target: 40000, saved: 15000, currency: 'UAH', deadline: '2026-12-31', booked: 0 },
  ];

  assert.equal(computeAllocatedGoalsUAH(goals, 'UAH', RATES), 45000);
  assert.equal(computeAvailableForGoalUAH(TX, goals, 'UAH', RATES), 10000);
  assert.equal(computeAvailableForGoalUAH(TX, goals, 'UAH', RATES, 'g2'), 25000);
  assert.equal(allTimeNetUAH(TX, RATES), 55000);
});

test('evaluateGoalStatus detects collected, overdue, and in_progress using internal allocation coverage', () => {
  const now = new Date(2026, 10, 15, 12, 0, 0);

  const collectedGoal: SavingsGoal = {
    id: 'g1',
    name: 'Ноутбук',
    target: 30000,
    saved: 30000,
    currency: 'UAH',
    deadline: '2026-12-31',
    booked: 0,
  };
  assert.equal(evaluateGoalStatus(collectedGoal, TX, 'UAH', RATES, now, [collectedGoal]).state, 'collected');

  const overdueGoal: SavingsGoal = {
    id: 'g2',
    name: 'Отпуск',
    target: 50000,
    saved: 12000,
    currency: 'UAH',
    deadline: '2026-11-01',
    booked: 0,
  };
  const overdueRes = evaluateGoalStatus(overdueGoal, TX, 'UAH', RATES, now, [overdueGoal]);
  assert.equal(overdueRes.state, 'overdue');
  assert.equal(overdueRes.daysRemaining, -14);

  const activeGoal: SavingsGoal = {
    id: 'g3',
    name: 'Подушка',
    target: 100000,
    saved: 20000,
    currency: 'UAH',
    deadline: '2026-12-20',
    booked: 0,
  };
  assert.equal(evaluateGoalStatus(activeGoal, TX, 'UAH', RATES, now, [activeGoal]).state, 'in_progress');
});

test('computePlanBalanceSummary mirrors default period balance, adjusts by goals, and leaves Forecast strictly tied to default balance', () => {
  const periodInc = 80000;
  const periodExp = 15000;
  const now = new Date(2026, 10, 15, 12, 0, 0);

  const forecastBefore = buildForecastVisualModel(TX, 2026, 10, 'ru', 'UAH', RATES, now);

  const empty = computePlanBalanceSummary(periodInc, periodExp, [], 'UAH', RATES);
  assert.equal(empty.basePeriodNetUAH, 65000);
  assert.equal(empty.adjustedPlanBalanceUAH, 65000);
  assert.equal(empty.allocatedGoalsUAH, 0);

  const afterExpense = computePlanBalanceSummary(periodInc, periodExp + 5000, [], 'UAH', RATES);
  assert.equal(afterExpense.basePeriodNetUAH, 60000);
  assert.equal(afterExpense.adjustedPlanBalanceUAH, 60000);

  const fundedGoals: SavingsGoal[] = [
    { id: 'g1', name: 'Авто', target: 40000, saved: 15000, currency: 'UAH', deadline: '2026-12-31', booked: 0 },
  ];
  const afterFund = computePlanBalanceSummary(periodInc, periodExp, fundedGoals, 'UAH', RATES);
  assert.equal(afterFund.basePeriodNetUAH, 65000);
  assert.equal(afterFund.adjustedPlanBalanceUAH, 50000);
  assert.equal(afterFund.allocatedGoalsUAH, 15000);
  assert.equal(afterFund.goalsRemainingUAH, 25000);

  const moreFunded: SavingsGoal[] = [{ ...fundedGoals[0], saved: 25000 }];
  const afterMore = computePlanBalanceSummary(periodInc, periodExp, moreFunded, 'UAH', RATES);
  assert.equal(afterMore.adjustedPlanBalanceUAH, 40000);

  const forecastAfter = buildForecastVisualModel(TX, 2026, 10, 'ru', 'UAH', RATES, now);
  assert.deepEqual(forecastAfter, forecastBefore);
});

test('validateGoalSavedAmount rejects amounts above goal target and above available balance', () => {
  const overTarget = validateGoalSavedAmount(10000, 12000, 5000, 'UAH', 50000, RATES);
  assert.equal(overTarget.ok, false);
  assert.equal(overTarget.reason, 'exceeds_target');
  assert.equal(overTarget.remainingToTargetInCurr, 5000);

  const exactTarget = validateGoalSavedAmount(10000, 10000, 5000, 'UAH', 50000, RATES);
  assert.equal(exactTarget.ok, true);

  const overBalance = validateGoalSavedAmount(30000, 25000, 0, 'UAH', 15000, RATES);
  assert.equal(overBalance.ok, false);
  assert.equal(overBalance.reason, 'exceeds_balance');

  const decrease = validateGoalSavedAmount(30000, 10000, 20000, 'UAH', 5000, RATES);
  assert.equal(decrease.ok, true);
});
