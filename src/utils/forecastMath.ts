import { I18N, pickLang } from '../data/constants';
import type { CategoryLimit, CurrencyCode, ExchangeRates, LangCode, SavingsGoal, Transaction } from '../types';
import { formatMoney, toUAH, txAmountUAH } from './currency';

export type MetricTone = 'good' | 'warn' | 'danger' | 'neutral';

export interface ForecastMetricCard {
  id: 'status' | 'reserve' | 'pace' | 'deviation';
  label: string;
  valueText: string;
  shortNote: string;
  tone: MetricTone;
  barPct: number; // 0..100
  helpTitle: string;
  helpBody: string;
}

export interface ForecastVisualModel {
  monthLabel: string;
  isCurrent: boolean;
  isFuture: boolean;
  elapsedDays: number;
  totalDays: number;
  daysLeft: number;
  incomeUAH: number;
  expenseUAH: number;
  projectedExpUAH: number;
  projectedNetUAH: number;
  safeDailyUAH: number;
  avgDailyExpUAH: number;
  cmpPct: number | null;
  metrics: ForecastMetricCard[];
}

export function monthDim(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate();
}

export function shiftMonth(year: number, month0: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month0 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function getPlanMonth(
  activeYear: number,
  activeMonth: number,
  activeRangeStart: string | null,
  activeRangeEnd: string | null,
  isAllTime: boolean,
  now = new Date()
): { year: number; month: number } {
  if (isAllTime) return { year: now.getFullYear(), month: now.getMonth() };
  if (activeRangeStart && activeRangeEnd) {
    if (activeRangeStart.slice(0, 7) !== activeRangeEnd.slice(0, 7)) {
      return { year: now.getFullYear(), month: now.getMonth() };
    }
    const [y, m] = activeRangeStart.split('-').map(Number);
    return { year: y, month: m - 1 };
  }
  return { year: activeYear, month: activeMonth };
}

export function planMonthStats(
  transactions: Transaction[],
  year: number,
  month0: number,
  rates: ExchangeRates
): { inc: number; exp: number; byCat: Record<string, number> } {
  let inc = 0;
  let exp = 0;
  const byCat: Record<string, number> = {};
  transactions.forEach((tx) => {
    if (!tx.date) return;
    const parts = tx.date.split('-').map(Number);
    if (parts[0] !== year || parts[1] - 1 !== month0) return;
    const u = txAmountUAH(tx, rates);
    if (tx.type === 'income') {
      inc += u;
    } else {
      exp += u;
      byCat[tx.category] = (byCat[tx.category] || 0) + u;
    }
  });
  return { inc, exp, byCat };
}

export function allTimeNetUAH(transactions: Transaction[], rates: ExchangeRates): number {
  let net = 0;
  transactions.forEach((tx) => {
    const u = txAmountUAH(tx, rates);
    net += tx.type === 'income' ? u : -u;
  });
  return net;
}

export function limitMeterColor(ratio: number): string {
  const r = Math.max(0, ratio);
  const hex = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const mix = (a: string, b: string, t: number) => {
    const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return '#' + pa.map((v, i) => hex(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  if (r <= 0.62) return mix('#22c55e', '#84cc16', r / 0.62);
  if (r <= 0.88) return mix('#84cc16', '#f59e0b', (r - 0.62) / 0.26);
  if (r <= 1) return mix('#f59e0b', '#ef4444', (r - 0.88) / 0.12);
  return '#e11d48';
}

export function limitsAreHealthy(
  categoryLimits: CategoryLimit[],
  transactions: Transaction[],
  year: number,
  month0: number,
  defaultCurrency: CurrencyCode,
  rates: ExchangeRates
): boolean {
  if (!categoryLimits.length) return false;
  const stats = planMonthStats(transactions, year, month0, rates);
  return categoryLimits.every((lim) => {
    const spent = stats.byCat[lim.category] || 0;
    const cap = toUAH(Number(lim.amount) || 0, lim.currency || defaultCurrency, rates);
    return cap > 0 && spent <= cap + 0.5;
  });
}

export function buildForecastVisualModel(
  transactions: Transaction[],
  year: number,
  month0: number,
  lang: LangCode,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates,
  now = new Date()
): ForecastVisualModel {
  const dict = I18N[lang] || I18N.ru;
  const monthLabel = `${dict.months[month0]} ${year}`;
  const totalDays = monthDim(year, month0);
  const isCurrent = year === now.getFullYear() && month0 === now.getMonth();
  const isFuture = year > now.getFullYear() || (year === now.getFullYear() && month0 > now.getMonth());

  const stats = planMonthStats(transactions, year, month0, rates);
  const prevM = shiftMonth(year, month0, -1);
  const prev = planMonthStats(transactions, prevM.year, prevM.month, rates);

  const today = now.getDate();
  const elapsedDays = isFuture ? 0 : isCurrent ? Math.min(totalDays, today) : totalDays;
  const futureDays = isCurrent ? Math.max(0, totalDays - elapsedDays) : 0;
  const daysLeft = isCurrent ? Math.max(1, totalDays - today + 1) : isFuture ? totalDays : 0;

  const netNow = stats.inc - stats.exp;
  const avgDailyExpUAH = elapsedDays > 0 ? stats.exp / elapsedDays : 0;
  const projectedExpUAH = isFuture ? 0 : isCurrent ? stats.exp + avgDailyExpUAH * futureDays : stats.exp;
  const projectedNetUAH = isFuture ? stats.inc : isCurrent ? stats.inc - projectedExpUAH : netNow;
  const safeDailyUAH = isCurrent && netNow > 0 ? netNow / daysLeft : 0;

  let cmpPct: number | null = null;
  const cmpBase = isCurrent ? projectedExpUAH : stats.exp;
  if (prev.exp > 0 && !isFuture) {
    cmpPct = ((cmpBase - prev.exp) / prev.exp) * 100;
  }

  // 1. STATUS (Projected end-of-month balance)
  const statusTone: MetricTone = isFuture
    ? 'neutral'
    : projectedNetUAH > stats.inc * 0.12
      ? 'good'
      : projectedNetUAH >= 0
        ? 'warn'
        : 'danger';
  const statusBar =
    stats.inc > 0
      ? Math.max(6, Math.min(100, Math.round((Math.max(0, projectedNetUAH) / stats.inc) * 100)))
      : projectedNetUAH >= 0
        ? 50
        : 12;

  // 2. RESERVE (Safe daily spending room)
  const reserveTone: MetricTone = !isCurrent
    ? 'neutral'
    : safeDailyUAH <= 0
      ? 'danger'
      : safeDailyUAH >= avgDailyExpUAH * 1.15
        ? 'good'
        : 'warn';
  const reserveBar = !isCurrent
    ? 0
    : safeDailyUAH <= 0
      ? 6
      : avgDailyExpUAH > 0
        ? Math.max(10, Math.min(100, Math.round((safeDailyUAH / (avgDailyExpUAH * 1.6)) * 100)))
        : 100;

  // 3. PACE (Average daily spending)
  const paceTone: MetricTone = isFuture || stats.exp <= 0
    ? 'neutral'
    : isCurrent
      ? safeDailyUAH <= 0
        ? 'danger'
        : avgDailyExpUAH <= safeDailyUAH * 0.85
          ? 'good'
          : avgDailyExpUAH <= safeDailyUAH * 1.1
            ? 'warn'
            : 'danger'
      : stats.inc > 0 && stats.exp <= stats.inc * 0.85
        ? 'good'
        : stats.exp <= stats.inc
          ? 'warn'
          : 'danger';
  const paceCap = isCurrent && safeDailyUAH > 0 ? safeDailyUAH : stats.inc > 0 ? stats.inc / totalDays : Math.max(avgDailyExpUAH, 1);
  const paceBar = avgDailyExpUAH <= 0 ? 0 : Math.max(8, Math.min(100, Math.round((avgDailyExpUAH / Math.max(paceCap, 1)) * 100)));

  // 4. DEVIATION (Comparison vs previous month)
  const devTone: MetricTone =
    cmpPct === null
      ? 'neutral'
      : cmpPct <= -5
        ? 'good'
        : cmpPct <= 10
          ? 'warn'
          : 'danger';
  const devBar =
    cmpPct === null
      ? 0
      : Math.max(10, Math.min(100, Math.round(50 + Math.max(-50, Math.min(50, cmpPct * 0.8)))));

  const fmt = (u: number, plus = false) => formatMoney(u, lang, displayCurrency, rates, plus);

  const metrics: ForecastMetricCard[] = [
    {
      id: 'status',
      label: pickLang(lang, 'Status', 'Статус', 'Статус'),
      valueText: isFuture ? '—' : fmt(projectedNetUAH, true),
      shortNote: isFuture
        ? pickLang(lang, 'Month not started', 'Месяц ещё не начался', 'Місяць ще не почався')
        : isCurrent
          ? pickLang(lang, `By day ${totalDays}`, `К ${totalDays} числу`, `До ${totalDays} числа`)
          : pickLang(lang, 'Month closed', 'Итог месяца', 'Підсумок місяця'),
      tone: statusTone,
      barPct: statusBar,
      helpTitle: pickLang(lang, 'What is Status?', 'Что такое «Статус»?', 'Що таке «Статус»?'),
      helpBody: pickLang(
        lang,
        'You will likely have this amount left by month-end at your current pace. Helps you see early if your budget holds or if you should slow down.',
        'Вероятно, у вас останется эта сумма к концу месяца при текущем ритме трат. Помогает заранее понять, хватит ли денег или пора притормозить.',
        'Імовірно, у вас залишиться ця сума до кінця місяця за поточного ритму витрат. Допомагає заздалегідь зрозуміти, чи вистачить коштів, чи варто пригальмувати.'
      ),
    },
    {
      id: 'reserve',
      label: pickLang(lang, 'Reserve', 'Запас', 'Запас'),
      valueText: isCurrent ? `${fmt(safeDailyUAH, false)}/${pickLang(lang, 'd', 'дн', 'дн')}` : '—',
      shortNote: isCurrent
        ? safeDailyUAH > 0
          ? pickLang(lang, `${daysLeft}d left`, `Ещё ${daysLeft} дн.`, `Ще ${daysLeft} дн.`)
          : pickLang(lang, 'No room left', 'Запас исчерпан', 'Запас вичерпано')
        : pickLang(lang, 'Current month only', 'Для текущего месяца', 'Для поточного місяця'),
      tone: reserveTone,
      barPct: reserveBar,
      helpTitle: pickLang(lang, 'What is Reserve?', 'Что такое «Запас»?', 'Що таке «Запас»?'),
      helpBody: pickLang(
        lang,
        'This is what you can safely spend each day for the rest of the month without going negative. A quick daily guide before making purchases.',
        'Столько можно спокойно тратить каждый день до конца месяца, чтобы не уйти в минус. Удобный дневной ориентир перед покупками.',
        'Стільки можна спокійно витрачати щодня до кінця місяця, щоб не піти в мінус. Зручний денний орієнтир перед покупками.'
      ),
    },
    {
      id: 'pace',
      label: pickLang(lang, 'Pace', 'Темп', 'Темп'),
      valueText: isFuture ? '—' : `${fmt(avgDailyExpUAH, false)}/${pickLang(lang, 'd', 'дн', 'дн')}`,
      shortNote: isFuture
        ? pickLang(lang, 'No spending yet', 'Трат пока нет', 'Витрат поки немає')
        : pickLang(lang, `Over ${elapsedDays}d`, `За ${elapsedDays} дн.`, `За ${elapsedDays} дн.`),
      tone: paceTone,
      barPct: paceBar,
      helpTitle: pickLang(lang, 'What is Pace?', 'Что такое «Темп»?', 'Що таке «Темп»?'),
      helpBody: pickLang(
        lang,
        'Your average spending per day this month. Compare it with Reserve — staying below means you are steadily saving.',
        'Ваши средние траты за один день в этом месяце. Сравнивайте с «Запасом» — если темп ниже, вы уверенно экономите.',
        'Ваші середні витрати за один день цього місяця. Порівнюйте із «Запасом» — якщо темп нижчий, ви впевнено заощаджуєте.'
      ),
    },
    {
      id: 'deviation',
      label: pickLang(lang, 'Deviation', 'Отклонение', 'Відхилення'),
      valueText:
        cmpPct === null
          ? '—'
          : `${cmpPct > 0 ? '+' : ''}${Math.round(cmpPct)}%`,
      shortNote:
        cmpPct === null
          ? pickLang(lang, 'No prior month', 'Нет базы сравнения', 'Немає бази порівняння')
          : Math.abs(Math.round(cmpPct)) < 1
            ? pickLang(lang, 'On par with last mo', 'На уровне прошлого', 'На рівні минулого')
            : cmpPct > 0
              ? pickLang(lang, 'Above last month', 'Выше прошлого мес.', 'Вище минулого міс.')
              : pickLang(lang, 'Below last month', 'Ниже прошлого мес.', 'Нижче минулого міс.'),
      tone: devTone,
      barPct: devBar,
      helpTitle: pickLang(lang, 'What is Deviation?', 'Что такое «Отклонение»?', 'Що таке «Відхилення»?'),
      helpBody: pickLang(
        lang,
        'Shows whether you are spending more or less than last month. A negative percentage means you are saving money.',
        'Показывает, тратите ли вы сейчас больше или меньше, чем в прошлом месяце. Отрицательный процент значит, что удаётся сэкономить.',
        'Показує, чи витрачаєте ви зараз більше чи менше, ніж минулого місяця. Від’ємний відсоток означає, що вдається заощадити.'
      ),
    },
  ];

  return {
    monthLabel,
    isCurrent,
    isFuture,
    elapsedDays,
    totalDays,
    daysLeft,
    incomeUAH: stats.inc,
    expenseUAH: stats.exp,
    projectedExpUAH,
    projectedNetUAH,
    safeDailyUAH,
    avgDailyExpUAH,
    cmpPct,
    metrics,
  };
}

export type GoalVisualState = 'collected' | 'overdue' | 'in_progress';

export interface GoalStatusResult {
  savedUAH: number;
  targetUAH: number;
  pct: number;
  state: GoalVisualState;
  daysRemaining: number | null;
}

export function computeAllocatedGoalsUAH(
  goals: SavingsGoal[],
  defaultCurrency: CurrencyCode,
  rates: ExchangeRates,
  excludeGoalId?: string
): number {
  let sum = 0;
  goals.forEach((g) => {
    if (excludeGoalId && g.id === excludeGoalId) return;
    const curr = g.currency || defaultCurrency;
    sum += Math.max(0, toUAH(Number(g.saved) || 0, curr, rates));
  });
  return sum;
}

export function computeAvailableForGoalUAH(
  transactions: Transaction[],
  goals: SavingsGoal[],
  defaultCurrency: CurrencyCode,
  rates: ExchangeRates,
  excludeGoalId?: string
): number {
  const net = allTimeNetUAH(transactions, rates);
  const otherAllocated = computeAllocatedGoalsUAH(goals, defaultCurrency, rates, excludeGoalId);
  return Math.max(0, net - otherAllocated);
}

export interface PlanBalanceSummary {
  /** Base period net balance identical to default Operations/Analytics card (income - expense) */
  basePeriodNetUAH: number;
  /** Total amount currently allocated across all goals */
  allocatedGoalsUAH: number;
  /** Total target amount across all goals */
  goalsTargetUAH: number;
  /** Remaining amount needed to reach all goal targets */
  goalsRemainingUAH: number;
  /** Plan balance = default period net adjusted by goal allocations */
  adjustedPlanBalanceUAH: number;
}

export function computePlanBalanceSummary(
  periodIncomeUAH: number,
  periodExpenseUAH: number,
  goals: SavingsGoal[],
  defaultCurrency: CurrencyCode,
  rates: ExchangeRates
): PlanBalanceSummary {
  const basePeriodNetUAH = periodIncomeUAH - periodExpenseUAH;
  let allocated = 0;
  let targetTotal = 0;
  let remainingTotal = 0;
  goals.forEach((g) => {
    const curr = g.currency || defaultCurrency;
    const savedU = Math.max(0, toUAH(Number(g.saved) || 0, curr, rates));
    const targetU = Math.max(0, toUAH(Number(g.target) || 0, curr, rates));
    allocated += savedU;
    targetTotal += targetU;
    remainingTotal += Math.max(0, targetU - savedU);
  });
  return {
    basePeriodNetUAH,
    allocatedGoalsUAH: allocated,
    goalsTargetUAH: targetTotal,
    goalsRemainingUAH: remainingTotal,
    adjustedPlanBalanceUAH: basePeriodNetUAH - allocated,
  };
}

export interface GoalValidationResult {
  ok: boolean;
  reason?: 'invalid_target' | 'exceeds_target' | 'exceeds_balance';
  remainingToTargetInCurr: number;
  availableBalanceUAH: number;
}

/**
 * Validates that a goal's saved amount never exceeds its target amount, and that any
 * increase above prevSavedUAH fits within available unallocated balance.
 */
export function validateGoalSavedAmount(
  targetInCurr: number,
  nextSavedInCurr: number,
  prevSavedInCurr: number,
  goalCurrency: CurrencyCode,
  availableForGoalUAH: number,
  rates: ExchangeRates
): GoalValidationResult {
  const safeTarget = Number(targetInCurr) || 0;
  const safeNext = Math.max(0, Number(nextSavedInCurr) || 0);
  const safePrev = Math.max(0, Number(prevSavedInCurr) || 0);
  const remainingToTargetInCurr = Math.max(0, Math.round((safeTarget - safePrev) * 100) / 100);

  if (safeTarget <= 0) {
    return {
      ok: false,
      reason: 'invalid_target',
      remainingToTargetInCurr: 0,
      availableBalanceUAH: Math.max(0, availableForGoalUAH),
    };
  }

  // Never allow saved amount to exceed the goal's target amount
  if (safeNext > safeTarget + 0.005) {
    return {
      ok: false,
      reason: 'exceeds_target',
      remainingToTargetInCurr,
      availableBalanceUAH: Math.max(0, availableForGoalUAH),
    };
  }

  // Allow decreases freely; cap increases to available unallocated net balance
  const prevUAH = toUAH(safePrev, goalCurrency, rates);
  const nextUAH = toUAH(safeNext, goalCurrency, rates);
  if (nextUAH > prevUAH + 0.5 && nextUAH > availableForGoalUAH + 0.5) {
    return {
      ok: false,
      reason: 'exceeds_balance',
      remainingToTargetInCurr,
      availableBalanceUAH: Math.max(0, availableForGoalUAH),
    };
  }

  return {
    ok: true,
    remainingToTargetInCurr,
    availableBalanceUAH: Math.max(0, availableForGoalUAH),
  };
}

export function evaluateGoalStatus(
  goal: SavingsGoal,
  transactions: Transaction[],
  defaultCurrency: CurrencyCode,
  rates: ExchangeRates,
  now = new Date(),
  allGoals?: SavingsGoal[]
): GoalStatusResult {
  const curr = goal.currency || defaultCurrency;
  const savedUAH = Math.max(0, toUAH(Number(goal.saved) || 0, curr, rates));
  const targetUAH = Math.max(0, toUAH(Number(goal.target) || 0, curr, rates));
  const net = allTimeNetUAH(transactions, rates);
  const totalAllocated = allGoals
    ? computeAllocatedGoalsUAH(allGoals, defaultCurrency, rates)
    : savedUAH;

  const reached = targetUAH > 0 && savedUAH + 0.5 >= targetUAH;
  const solvent = net >= -0.5;
  const covered = totalAllocated <= Math.max(0, net) + 0.5;
  const collected = reached && solvent && covered;

  const pct = targetUAH > 0 ? Math.min(100, (savedUAH / targetUAH) * 100) : 0;

  let daysRemaining: number | null = null;
  let overdue = false;
  if (goal.deadline && /^\d{4}-\d{2}-\d{2}$/.test(goal.deadline)) {
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const [dy, dm, dd] = goal.deadline.split('-').map(Number);
    const endStart = new Date(dy, dm - 1, dd, 0, 0, 0);
    daysRemaining = Math.round((endStart.getTime() - todayStart.getTime()) / 86400000);
    if (!collected && daysRemaining < 0) {
      overdue = true;
    }
  }

  return {
    savedUAH,
    targetUAH,
    pct,
    state: collected ? 'collected' : overdue ? 'overdue' : 'in_progress',
    daysRemaining,
  };
}
