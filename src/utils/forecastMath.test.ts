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

test('buildForecastVisualModel outputs 4 color-coded metrics with concise practical 1-2 sentence tooltips', () => {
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
  model.metrics.forEach((m) => {
    assert.ok(m.helpTitle.length > 4);
    assert.ok(m.helpBody.length > 10);
    // Must be concise 1-2 practical sentences (no formula breakdown)
    assert.equal(m.helpBody.includes('Расчёт:'), false);
    const sentenceCount = m.helpBody.split('.').filter((s) => s.trim().length > 0).length;
    assert.ok(sentenceCount >= 1 && sentenceCount <= 2, `Expected 1-2 sentences, got ${sentenceCount}`);
  });
  // Status should be healthy green (80k income vs ~30k projected spend)
  assert.equal(model.metrics[0].tone, 'good');
});

test('internal goal counter caps allocations to net balance without mutating transactions', () => {
  // Net balance of TX is 80000 - 15000 - 10000 = 55000 UAH
  assert.equal(allTimeNetUAH(TX, RATES), 55000);

  const goals: SavingsGoal[] = [
    { id: 'g1', name: 'Ноутбук', target: 30000, saved: 30000, currency: 'UAH', deadline: '2026-12-31', booked: 0 },
    { id: 'g2', name: 'Отпуск', target: 40000, saved: 15000, currency: 'UAH', deadline: '2026-12-31', booked: 0 },
  ];

  // Total allocated across goals = 45000; remaining unallocated = 10000
  assert.equal(computeAllocatedGoalsUAH(goals, 'UAH', RATES), 45000);
  assert.equal(computeAvailableForGoalUAH(TX, goals, 'UAH', RATES), 10000);
  // Available specifically for g2 (excluding g2's own 15000) = 55000 - 30000 = 25000
  assert.equal(computeAvailableForGoalUAH(TX, goals, 'UAH', RATES, 'g2'), 25000);

  // Visible balance in TX never changed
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
  // November 2026 period: income 80000, expense 15000 -> default net = 65000
  const periodInc = 80000;
  const periodExp = 15000;
  const now = new Date(2026, 10, 15, 12, 0, 0);

  const forecastBefore = buildForecastVisualModel(TX, 2026, 10, 'ru', 'UAH', RATES, now);

  // With no goals, Plan balance is identical to default Operations/Analytics balance
  const empty = computePlanBalanceSummary(periodInc, periodExp, [], 'UAH', RATES);
  assert.equal(empty.basePeriodNetUAH, 65000);
  assert.equal(empty.adjustedPlanBalanceUAH, 65000);
  assert.equal(empty.allocatedGoalsUAH, 0);

  // When period transactions change (e.g. +5000 expense), Plan balance updates identically to default card
  const afterExpense = computePlanBalanceSummary(periodInc, periodExp + 5000, [], 'UAH', RATES);
  assert.equal(afterExpense.basePeriodNetUAH, 60000);
  assert.equal(afterExpense.adjustedPlanBalanceUAH, 60000);

  // When user allocates 15000 to a goal, Plan balance decreases by 15000 while basePeriodNetUAH stays intact
  const fundedGoals: SavingsGoal[] = [
    { id: 'g1', name: 'Авто', target: 40000, saved: 15000, currency: 'UAH', deadline: '2026-12-31', booked: 0 },
  ];
  const afterFund = computePlanBalanceSummary(periodInc, periodExp, fundedGoals, 'UAH', RATES);
  assert.equal(afterFund.basePeriodNetUAH, 65000);
  assert.equal(afterFund.adjustedPlanBalanceUAH, 50000);
  assert.equal(afterFund.allocatedGoalsUAH, 15000);
  assert.equal(afterFund.goalsRemainingUAH, 25000);

  // Increasing/decreasing goal allocations updates adjustedPlanBalanceUAH live
  const moreFunded: SavingsGoal[] = [{ ...fundedGoals[0], saved: 25000 }];
  const afterMore = computePlanBalanceSummary(periodInc, periodExp, moreFunded, 'UAH', RATES);
  assert.equal(afterMore.adjustedPlanBalanceUAH, 40000);

  // Forecast depends strictly on default transactions and never changes due to goals
  const forecastAfter = buildForecastVisualModel(TX, 2026, 10, 'ru', 'UAH', RATES, now);
  assert.deepEqual(forecastAfter, forecastBefore);
});

test('validateGoalSavedAmount rejects amounts above goal target and above available balance', () => {
  // Exceeds target (target 10000, trying to set 12000 even when 50000 balance is available)
  const overTarget = validateGoalSavedAmount(10000, 12000, 5000, 'UAH', 50000, RATES);
  assert.equal(overTarget.ok, false);
  assert.equal(overTarget.reason, 'exceeds_target');
  assert.equal(overTarget.remainingToTargetInCurr, 5000);

  // Exact target is allowed
  const exactTarget = validateGoalSavedAmount(10000, 10000, 5000, 'UAH', 50000, RATES);
  assert.equal(exactTarget.ok, true);

  // Within target but exceeds available balance
  const overBalance = validateGoalSavedAmount(30000, 25000, 0, 'UAH', 15000, RATES);
  assert.equal(overBalance.ok, false);
  assert.equal(overBalance.reason, 'exceeds_balance');

  // Decreasing saved amount is always allowed as long as <= target
  const decrease = validateGoalSavedAmount(30000, 10000, 20000, 'UAH', 5000, RATES);
  assert.equal(decrease.ok, true);
});
