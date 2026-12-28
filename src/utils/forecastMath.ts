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

export interface ForecastPeriodContext {
  isAllTime?: boolean;
  rangeStart?: string | null;
  rangeEnd?: string | null;
  periodLabel?: string;
}

export interface ForecastVisualModel {
  monthLabel: string;
  isCurrent: boolean;
  isFuture: boolean;
  isAllTime: boolean;
  isCustomRange: boolean;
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

function parseIsoUtc(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y || 2026, (m || 1) - 1, d || 1);
}

function shiftIsoDays(iso: string, deltaDays: number): string {
  const dt = new Date(parseIsoUtc(iso) + deltaDays * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffIsoDaysInclusive(startIso: string, endIso: string): number {
  const diff = Math.round((parseIsoUtc(endIso) - parseIsoUtc(startIso)) / 86400000);
  return Math.max(1, diff + 1);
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
  const ymPrefix = `${year}-${String(month0 + 1).padStart(2, '0')}-`;
  for (let i = 0; i < transactions.length; i += 1) {
    const tx = transactions[i];
    if (!tx.date || !tx.date.startsWith(ymPrefix)) continue;
    const u = txAmountUAH(tx, rates);
    if (tx.type === 'income') {
      inc += u;
    } else {
      exp += u;
      byCat[tx.category] = (byCat[tx.category] || 0) + u;
    }
  }
  return { inc, exp, byCat };
}

function rangeStats(
  transactions: Transaction[],
  startIso: string,
  endIso: string,
  rates: ExchangeRates
): { inc: number; exp: number } {
  let inc = 0;
  let exp = 0;
  transactions.forEach((tx) => {
    if (!tx.date || tx.date < startIso || tx.date > endIso) return;
    const u = txAmountUAH(tx, rates);
    if (tx.type === 'income') inc += u;
    else exp += u;
  });
  return { inc, exp };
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
  now = new Date(),
  context?: ForecastPeriodContext
): ForecastVisualModel {
  const dict = I18N[lang] || I18N.ru;
  const isAllTime = Boolean(context?.isAllTime);
  const hasRange = Boolean(!isAllTime && context?.rangeStart && context?.rangeEnd);
  const fmt = (u: number, plus = false) => formatMoney(u, lang, displayCurrency, rates, plus);

  let monthLabel = `${dict.months[month0]} ${year}`;
  let totalDays = monthDim(year, month0);
  let isCurrent = year === now.getFullYear() && month0 === now.getMonth();
  let isFuture = year > now.getFullYear() || (year === now.getFullYear() && month0 > now.getMonth());
  let elapsedDays = 0;
  let daysLeft = 0;
  let incomeUAH = 0;
  let expenseUAH = 0;
  let projectedExpUAH = 0;
  let projectedNetUAH = 0;
  let safeDailyUAH = 0;
  let avgDailyExpUAH = 0;
  let cmpPct: number | null = null;
  let reserveActive = false;

  if (isAllTime) {
    monthLabel = context?.periodLabel || pickLang(lang, 'All time', 'Всё время', 'Весь час');
    isCurrent = false;
    isFuture = false;
    let minDate = '';
    let maxDate = '';
    const expByMonth = new Map<string, number>();

    transactions.forEach((tx) => {
      const u = txAmountUAH(tx, rates);
      if (tx.type === 'income') {
        incomeUAH += u;
      } else {
        expenseUAH += u;
        if (tx.date && /^\d{4}-\d{2}/.test(tx.date)) {
          const ym = tx.date.slice(0, 7);
          expByMonth.set(ym, (expByMonth.get(ym) || 0) + u);
        }
      }
      if (tx.date && /^\d{4}-\d{2}-\d{2}$/.test(tx.date)) {
        if (!minDate || tx.date < minDate) minDate = tx.date;
        if (!maxDate || tx.date > maxDate) maxDate = tx.date;
      }
    });

    totalDays = minDate && maxDate ? diffIsoDaysInclusive(minDate, maxDate) : 1;
    elapsedDays = totalDays;
    daysLeft = 30;
    const netNow = incomeUAH - expenseUAH;
    projectedExpUAH = expenseUAH;
    projectedNetUAH = netNow;
    avgDailyExpUAH = expenseUAH / totalDays;
    safeDailyUAH = netNow > 0 ? netNow / 30 : 0;
    reserveActive = true;

    const sortedMonths = Array.from(expByMonth.keys()).sort();
    if (sortedMonths.length >= 2) {
      const latestKey = sortedMonths[sortedMonths.length - 1];
      const latestExp = expByMonth.get(latestKey) || 0;
      const prevKeys = sortedMonths.slice(0, -1);
      const prevAvg =
        prevKeys.reduce((acc, k) => acc + (expByMonth.get(k) || 0), 0) / prevKeys.length;
      if (prevAvg > 0) {
        cmpPct = ((latestExp - prevAvg) / prevAvg) * 100;
      }
    }
  } else if (hasRange && context?.rangeStart && context?.rangeEnd) {
    const startIso = context.rangeStart;
    const endIso = context.rangeEnd;
    monthLabel =
      context.periodLabel || (startIso === endIso ? startIso : `${startIso} — ${endIso}`);
    isCurrent = false;
    isFuture = false;

    const stats = rangeStats(transactions, startIso, endIso, rates);
    incomeUAH = stats.inc;
    expenseUAH = stats.exp;
    totalDays = diffIsoDaysInclusive(startIso, endIso);
    elapsedDays = totalDays;
    daysLeft = 0;

    const netNow = incomeUAH - expenseUAH;
    projectedExpUAH = expenseUAH;
    projectedNetUAH = netNow;
    avgDailyExpUAH = expenseUAH / totalDays;
    safeDailyUAH = netNow > 0 ? netNow / totalDays : 0;
    reserveActive = true;

    const prevEnd = shiftIsoDays(startIso, -1);
    const prevStart = shiftIsoDays(startIso, -totalDays);
    const prevStats = rangeStats(transactions, prevStart, prevEnd, rates);
    if (prevStats.exp > 0) {
      cmpPct = ((expenseUAH - prevStats.exp) / prevStats.exp) * 100;
    }
  } else {
    const stats = planMonthStats(transactions, year, month0, rates);
    const prevM = shiftMonth(year, month0, -1);
    const prev = planMonthStats(transactions, prevM.year, prevM.month, rates);

    incomeUAH = stats.inc;
    expenseUAH = stats.exp;
    const today = now.getDate();
    elapsedDays = isFuture ? 0 : isCurrent ? Math.min(totalDays, today) : totalDays;
    const futureDays = isCurrent ? Math.max(0, totalDays - elapsedDays) : 0;
    daysLeft = isCurrent ? Math.max(1, totalDays - today + 1) : isFuture ? totalDays : 0;

    const netNow = stats.inc - stats.exp;
    avgDailyExpUAH = elapsedDays > 0 ? stats.exp / elapsedDays : 0;
    projectedExpUAH = isFuture ? 0 : isCurrent ? stats.exp + avgDailyExpUAH * futureDays : stats.exp;
    projectedNetUAH = isFuture ? stats.inc : isCurrent ? stats.inc - projectedExpUAH : netNow;
    safeDailyUAH = isCurrent && netNow > 0 ? netNow / daysLeft : 0;
    reserveActive = isCurrent;

    const cmpBase = isCurrent ? projectedExpUAH : stats.exp;
    if (prev.exp > 0 && !isFuture) {
      cmpPct = ((cmpBase - prev.exp) / prev.exp) * 100;
    }
  }

  // 1. STATUS
  const statusTone: MetricTone = isFuture
    ? 'neutral'
    : projectedNetUAH > incomeUAH * 0.12
      ? 'good'
      : projectedNetUAH >= 0
        ? 'warn'
        : 'danger';
  const statusBar =
    incomeUAH > 0
      ? Math.max(6, Math.min(100, Math.round((Math.max(0, projectedNetUAH) / incomeUAH) * 100)))
      : projectedNetUAH >= 0
        ? 50
        : 12;

  // 2. RESERVE
  const reserveTone: MetricTone = !reserveActive
    ? 'neutral'
    : safeDailyUAH <= 0
      ? 'danger'
      : safeDailyUAH >= avgDailyExpUAH * 1.15
        ? 'good'
        : 'warn';
  const reserveBar = !reserveActive
    ? 0
    : safeDailyUAH <= 0
      ? 6
      : avgDailyExpUAH > 0
        ? Math.max(10, Math.min(100, Math.round((safeDailyUAH / (avgDailyExpUAH * 1.6)) * 100)))
        : 100;

  // 3. PACE
  const paceTone: MetricTone = isFuture || expenseUAH <= 0
    ? 'neutral'
    : reserveActive
      ? safeDailyUAH <= 0
        ? 'danger'
        : avgDailyExpUAH <= safeDailyUAH * 0.85
          ? 'good'
          : avgDailyExpUAH <= safeDailyUAH * 1.1
            ? 'warn'
            : 'danger'
      : incomeUAH > 0 && expenseUAH <= incomeUAH * 0.85
        ? 'good'
        : expenseUAH <= incomeUAH
          ? 'warn'
          : 'danger';
  const paceCap =
    reserveActive && safeDailyUAH > 0
      ? safeDailyUAH
      : incomeUAH > 0
        ? incomeUAH / Math.max(1, totalDays)
        : Math.max(avgDailyExpUAH, 1);
  const paceBar =
    avgDailyExpUAH <= 0
      ? 0
      : Math.max(8, Math.min(100, Math.round((avgDailyExpUAH / Math.max(paceCap, 1)) * 100)));

  // 4. DEVIATION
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

  // Personalized 1-sentence statements using exact user metrics
  const statusHelpBody = isAllTime
    ? projectedNetUAH >= 0
      ? pickLang(
          lang,
          `Across all time, your net remaining balance is ${fmt(projectedNetUAH, false)}.`,
          `За всё время у вас накопился чистый остаток ${fmt(projectedNetUAH, false)}.`,
          `За весь час у вас накопичився чистий залишок ${fmt(projectedNetUAH, false)}.`
        )
      : pickLang(
          lang,
          `Across all time, your expenses exceed income by ${fmt(Math.abs(projectedNetUAH), false)}.`,
          `За всё время ваши расходы превысили доходы на ${fmt(Math.abs(projectedNetUAH), false)}.`,
          `За весь час ваші витрати перевищили доходи на ${fmt(Math.abs(projectedNetUAH), false)}.`
        )
    : hasRange
      ? projectedNetUAH >= 0
        ? pickLang(
            lang,
            `For the selected period, you have ${fmt(projectedNetUAH, false)} left over.`,
            `За выбранный период у вас осталось ${fmt(projectedNetUAH, false)}.`,
            `За обраний період у вас залишилося ${fmt(projectedNetUAH, false)}.`
          )
        : pickLang(
            lang,
            `For the selected period, your expenses exceeded income by ${fmt(Math.abs(projectedNetUAH), false)}.`,
            `За выбранный период ваши расходы превысили доходы на ${fmt(Math.abs(projectedNetUAH), false)}.`,
            `За обраний період ваші витрати перевищили доходи на ${fmt(Math.abs(projectedNetUAH), false)}.`
          )
      : isFuture
        ? pickLang(
            lang,
            'This month has not started yet — your forecast will appear as soon as you add transactions.',
            'Этот месяц ещё не начался — прогноз появится после первых операций.',
            'Цей місяць ще не почався — прогноз з’явиться після перших операцій.'
          )
        : isCurrent
          ? projectedNetUAH >= 0
            ? pickLang(
                lang,
                `You will likely have ${fmt(projectedNetUAH, false)} left by the end of the month at your current spending pace.`,
                `Вероятно, у вас останется ${fmt(projectedNetUAH, false)} к концу месяца при текущем ритме трат.`,
                `Ймовірно, у вас залишиться ${fmt(projectedNetUAH, false)} до кінця місяця за поточного ритму витрат.`
              )
            : pickLang(
                lang,
                `At your current spending pace, you may end the month ${fmt(Math.abs(projectedNetUAH), false)} in the red.`,
                `При текущем ритме трат к концу месяца возможен минус ${fmt(Math.abs(projectedNetUAH), false)}.`,
                `За поточного ритму витрат до кінця місяця можливий мінус ${fmt(Math.abs(projectedNetUAH), false)}.`
              )
          : projectedNetUAH >= 0
            ? pickLang(
                lang,
                `You finished this month with ${fmt(projectedNetUAH, false)} left over.`,
                `По итогам этого месяца у вас осталось ${fmt(projectedNetUAH, false)}.`,
                `За підсумками цього місяця у вас залишилося ${fmt(projectedNetUAH, false)}.`
              )
            : pickLang(
                lang,
                `In this month, your expenses exceeded income by ${fmt(Math.abs(projectedNetUAH), false)}.`,
                `В этом месяце ваши расходы превысили доходы на ${fmt(Math.abs(projectedNetUAH), false)}.`,
                `У цьому місяці ваші витрати перевищили доходи на ${fmt(Math.abs(projectedNetUAH), false)}.`
              );

  const reserveHelpBody = isAllTime
    ? safeDailyUAH > 0
      ? pickLang(
          lang,
          `${fmt(safeDailyUAH, false)} can be spent safely every day over a 30-day month from your all-time surplus without going negative.`,
          `${fmt(safeDailyUAH, false)} можно спокойно тратить каждый день в течение месяца из накопленного остатка, чтобы не уйти в минус.`,
          `${fmt(safeDailyUAH, false)} можна спокійно витрачати щодня протягом місяця з накопиченого залишку, щоб не піти в мінус.`
        )
      : pickLang(
          lang,
          'You currently have no daily reserve left across all time because expenses exceed income.',
          'Свободного дневного запаса за всё время сейчас нет — расходы уже перекрыли доходы.',
          'Вільного денного запасу за весь час зараз немає — витрати вже перекрили доходи.'
        )
    : hasRange
      ? safeDailyUAH > 0
        ? pickLang(
            lang,
            `${fmt(safeDailyUAH, false)} per day was your safe spending reserve across this period.`,
            `${fmt(safeDailyUAH, false)} в день — ваш свободный запас за выбранный период без ухода в минус.`,
            `${fmt(safeDailyUAH, false)} на день — ваш вільний запас за обраний період без виходу в мінус.`
          )
        : pickLang(
            lang,
            'No daily spending reserve remained in the selected period.',
            'За выбранный период свободного запаса не осталось — расходы превысили доходы.',
            'За обраний період вільного запасу не залишилося — витрати перевищили доходи.'
          )
      : isCurrent
        ? safeDailyUAH > 0
          ? pickLang(
              lang,
              `${fmt(safeDailyUAH, false)} can be spent safely every day until the end of the month without going negative.`,
              `${fmt(safeDailyUAH, false)} можно спокойно тратить каждый день до конца месяца, чтобы не уйти в минус.`,
              `${fmt(safeDailyUAH, false)} можна спокійно витрачати щодня до кінця місяця, щоб не піти в мінус.`
            )
          : pickLang(
              lang,
              'Your safe daily reserve for this month is already used up — any new spending will put the month in the red.',
              'Дневной запас на этот месяц уже исчерпан — новые траты уведут бюджет в минус.',
              'Денний запас на цей місяць уже вичерпано — нові витрати заведуть бюджет у мінус.'
            )
        : pickLang(
            lang,
            'Daily spending reserve is available only for the current month or an active period.',
            'Дневной запас рассчитывается для текущего месяца или активного периода.',
            'Денний запас розраховується для поточного місяця або активного періоду.'
          );

  const paceHelpBody =
    avgDailyExpUAH <= 0
      ? pickLang(
          lang,
          `You have spent ${fmt(0, false)} per day in this period so far.`,
          `За выбранный период расходов пока нет — ваш темп составляет ${fmt(0, false)} в день.`,
          `За обраний період витрат поки немає — ваш темп становить ${fmt(0, false)} на день.`
        )
      : isAllTime
        ? pickLang(
            lang,
            `Across all time, you spend an average of ${fmt(avgDailyExpUAH, false)} every day.`,
            `За всё время вы тратите в среднем ${fmt(avgDailyExpUAH, false)} каждый день.`,
            `За весь час ви витрачаєте в середньому ${fmt(avgDailyExpUAH, false)} щодня.`
          )
        : hasRange
          ? totalDays === 1
            ? pickLang(
                lang,
                `On this day, you spent ${fmt(avgDailyExpUAH, false)}.`,
                `За этот день вы потратили ${fmt(avgDailyExpUAH, false)}.`,
                `За цей день ви витратили ${fmt(avgDailyExpUAH, false)}.`
              )
            : pickLang(
                lang,
                `During the selected period, you spent an average of ${fmt(avgDailyExpUAH, false)} per day.`,
                `За выбранный период вы тратили в среднем ${fmt(avgDailyExpUAH, false)} в день.`,
                `За обраний період ви витрачали в середньому ${fmt(avgDailyExpUAH, false)} на день.`
              )
          : isCurrent
            ? pickLang(
                lang,
                `Right now you are spending an average of ${fmt(avgDailyExpUAH, false)} every day.`,
                `Сейчас вы тратите в среднем ${fmt(avgDailyExpUAH, false)} каждый день.`,
                `Зараз ви витрачаєте в середньому ${fmt(avgDailyExpUAH, false)} щодня.`
              )
            : pickLang(
                lang,
                `In this month, you spent an average of ${fmt(avgDailyExpUAH, false)} per day.`,
                `В этом месяце вы тратили в среднем ${fmt(avgDailyExpUAH, false)} в день.`,
                `У цьому місяці ви витрачали в середньому ${fmt(avgDailyExpUAH, false)} на день.`
              );

  const absCmp = cmpPct !== null ? Math.abs(Math.round(cmpPct)) : 0;
  const deviationHelpBody =
    cmpPct === null
      ? isAllTime
        ? pickLang(
            lang,
            'You need at least two months with expenses to compare your spending trend.',
            'Пока недостаточно месяцев с тратами, чтобы сравнить динамику ваших расходов.',
            'Поки недостатньо місяців із витратами, щоб порівняти динаміку ваших витрат.'
          )
        : pickLang(
            lang,
            'There are no expenses in the previous period to compare against yet.',
            'За прошлый период нет данных о тратах, поэтому сравнить расходы пока нельзя.',
            'За минулий період немає даних про витрати, тому порівняти витрати поки неможливо.'
          )
      : absCmp < 1
        ? isAllTime
          ? pickLang(
              lang,
              'Your latest month spending matches your all-time monthly average.',
              'В последнем месяце вы тратите примерно столько же, сколько в среднем за всё время.',
              'В останньому місяці ви витрачаєте приблизно стільки ж, скільки в середньому за весь час.'
            )
          : hasRange
            ? pickLang(
                lang,
                'Your spending for this period matches the previous period of the same length.',
                'За этот период вы тратите примерно столько же, сколько за предыдущий такой же отрезок.',
                'За цей період ви витрачаєте приблизно стільки ж, скільки за попередній такий самий відрізок.'
              )
            : pickLang(
                lang,
                'You are spending about the same amount as last month.',
                'Вы тратите примерно столько же, сколько и в прошлом месяце.',
                'Ви витрачаєте приблизно стільки ж, скільки й минулого місяця.'
              )
        : cmpPct > 0
          ? isAllTime
            ? pickLang(
                lang,
                `In the latest month, you spent ${absCmp}% more than your all-time monthly average.`,
                `В последнем месяце вы тратите на ${absCmp}% больше своего среднего уровня за всё время.`,
                `В останньому місяці ви витрачаєте на ${absCmp}% більше від свого середнього рівня за весь час.`
              )
            : hasRange
              ? pickLang(
                  lang,
                  `In this period, you spent ${absCmp}% more than in the previous period of the same length.`,
                  `За выбранный период вы тратите на ${absCmp}% больше, чем за предыдущий такой же отрезок.`,
                  `За обраний період ви витрачаєте на ${absCmp}% більше, ніж за попередній такий самий відрізок.`
                )
              : pickLang(
                  lang,
                  `You are spending ${absCmp}% more than last month.`,
                  `Вы тратите на ${absCmp}% больше, чем в прошлом месяце.`,
                  `Ви витрачаєте на ${absCmp}% більше, ніж минулого місяця.`
                )
          : isAllTime
            ? pickLang(
                lang,
                `In the latest month, you spent ${absCmp}% less than your all-time monthly average.`,
                `В последнем месяце вы тратите на ${absCmp}% меньше своего среднего уровня за всё время.`,
                `В останньому місяці ви витрачаєте на ${absCmp}% менше від свого середнього рівня за весь час.`
              )
            : hasRange
              ? pickLang(
                  lang,
                  `In this period, you spent ${absCmp}% less than in the previous period of the same length.`,
                  `За выбранный период вы тратите на ${absCmp}% меньше, чем за предыдущий такой же отрезок.`,
                  `За обраний період ви витрачаєте на ${absCmp}% менше, ніж за попередній такий самий відрізок.`
                )
              : pickLang(
                  lang,
                  `You are spending ${absCmp}% less than last month.`,
                  `Вы тратите на ${absCmp}% меньше, чем в прошлом месяце.`,
                  `Ви витрачаєте на ${absCmp}% менше, ніж минулого місяця.`
                );

  const metrics: ForecastMetricCard[] = [
    {
      id: 'status',
      label: pickLang(lang, 'Status', 'Статус', 'Статус'),
      valueText: isFuture ? '—' : fmt(projectedNetUAH, true),
      shortNote: isAllTime
        ? pickLang(lang, 'All-time net', 'Итог за всё время', 'Підсумок за весь час')
        : hasRange
          ? pickLang(lang, 'Period net', 'Итог периода', 'Підсумок періоду')
          : isFuture
            ? pickLang(lang, 'Month not started', 'Месяц ещё не начался', 'Місяць ще не почався')
            : isCurrent
              ? pickLang(lang, `By day ${totalDays}`, `К ${totalDays} числу`, `До ${totalDays} числа`)
              : pickLang(lang, 'Month closed', 'Итог месяца', 'Підсумок місяця'),
      tone: statusTone,
      barPct: statusBar,
      helpTitle: pickLang(lang, 'Status', 'Статус', 'Статус'),
      helpBody: statusHelpBody,
    },
    {
      id: 'reserve',
      label: pickLang(lang, 'Reserve', 'Запас', 'Запас'),
      valueText: reserveActive
        ? `${fmt(safeDailyUAH, false)}/${pickLang(lang, 'd', 'дн', 'дн')}`
        : '—',
      shortNote: isAllTime
        ? safeDailyUAH > 0
          ? pickLang(lang, '30-day cushion', 'На 30 дней вперёд', 'На 30 днів уперед')
          : pickLang(lang, 'No room left', 'Запас исчерпан', 'Запас вичерпано')
        : hasRange
          ? safeDailyUAH > 0
            ? pickLang(lang, `Across ${totalDays}d`, `За ${totalDays} дн.`, `За ${totalDays} дн.`)
            : pickLang(lang, 'No room left', 'Запас исчерпан', 'Запас вичерпано')
          : isCurrent
            ? safeDailyUAH > 0
              ? pickLang(lang, `${daysLeft}d left`, `Ещё ${daysLeft} дн.`, `Ще ${daysLeft} дн.`)
              : pickLang(lang, 'No room left', 'Запас исчерпан', 'Запас вичерпано')
            : pickLang(lang, 'Current month only', 'Для текущего месяца', 'Для поточного місяця'),
      tone: reserveTone,
      barPct: reserveBar,
      helpTitle: pickLang(lang, 'Reserve', 'Запас', 'Запас'),
      helpBody: reserveHelpBody,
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
      helpTitle: pickLang(lang, 'Pace', 'Темп', 'Темп'),
      helpBody: paceHelpBody,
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
          ? pickLang(lang, 'No baseline yet', 'Нет базы сравнения', 'Немає бази порівняння')
          : absCmp < 1
            ? isAllTime
              ? pickLang(lang, 'On par with avg', 'На уровне среднего', 'На рівні середнього')
              : pickLang(lang, 'On par with prior', 'На уровне прошлого', 'На рівні минулого')
            : cmpPct > 0
              ? isAllTime
                ? pickLang(lang, 'Above avg month', 'Выше среднего мес.', 'Вище середнього міс.')
                : pickLang(lang, 'Above prior period', 'Выше прошлого пер.', 'Вище минулого пер.')
              : isAllTime
                ? pickLang(lang, 'Below avg month', 'Ниже среднего мес.', 'Нижче середнього міс.')
                : pickLang(lang, 'Below prior period', 'Ниже прошлого пер.', 'Нижче минулого пер.'),
      tone: devTone,
      barPct: devBar,
      helpTitle: pickLang(lang, 'Deviation', 'Отклонение', 'Відхилення'),
      helpBody: deviationHelpBody,
    },
  ];

  return {
    monthLabel,
    isCurrent,
    isFuture,
    isAllTime,
    isCustomRange: hasRange,
    elapsedDays,
    totalDays,
    daysLeft,
    incomeUAH,
    expenseUAH,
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
