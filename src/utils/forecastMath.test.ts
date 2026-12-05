import assert from 'node:assert/strict';
import test from 'node:test';
import type { SavingsGoal, Transaction } from '../types';
import {
  allTimeNetUAH,
  buildForecastVisualModel,
  computeAllocatedGoalsUAH,
  computeAvailableForGoalUAH,
  evaluateGoalStatus,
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
