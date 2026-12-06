import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, Info, Pencil, Plus, X } from 'lucide-react';
import { extractCategoryEmojiAndText, pickLang } from '../data/constants';
import type {
  CategoryLimit,
  CurrencyCode,
  ExchangeRates,
  LangCode,
  SavingsGoal,
  Transaction,
} from '../types';
import { formatMoney, toUAH } from '../utils/currency';
import {
  buildForecastVisualModel,
  evaluateGoalStatus,
  getPlanMonth,
  limitMeterColor,
  planMonthStats,
  type ForecastMetricCard,
  type MetricTone,
} from '../utils/forecastMath';
import { formatIsoDateFriendly } from './UnifiedDatePickerModal';

export interface PlanTabProps {
  lang: LangCode;
  displayCurrency: CurrencyCode;
  defaultCurrency: CurrencyCode;
  rates: ExchangeRates;
  transactions: Transaction[];
  limits: CategoryLimit[];
  goals: SavingsGoal[];
  activeYear: number;
  activeMonth: number;
  activeRangeStart: string | null;
  activeRangeEnd: string | null;
  isAllTime: boolean;
  onAddLimit: () => void;
  onEditLimit: (lim: CategoryLimit) => void;
  onAddGoal: () => void;
  onEditGoal: (goal: SavingsGoal) => void;
  onTopUpGoal: (goalId: string, amountInDisplayCurr: number) => void;
}

function toneStyles(tone: MetricTone): {
  bar: string;
  text: string;
  border: string;
  bgTint: string;
  badgeBg: string;
  badgeRing: string;
  stroke: string;
  fillSoft: string;
} {
  if (tone === 'good') {
    return {
      bar: 'linear-gradient(90deg, #10b981, #34d399)',
      text: 'text-emerald-600 dark:text-emerald-400',
      border: 'border-emerald-500/35',
      bgTint: 'bg-emerald-500/8',
      badgeBg: 'bg-emerald-500/15 dark:bg-emerald-400/15',
      badgeRing: 'ring-1 ring-emerald-500/35',
      stroke: '#10b981',
      fillSoft: 'rgba(16, 185, 129, 0.24)',
    };
  }
  if (tone === 'warn') {
    return {
      bar: 'linear-gradient(90deg, #f59e0b, #fbbf24)',
      text: 'text-amber-600 dark:text-amber-400',
      border: 'border-amber-500/35',
      bgTint: 'bg-amber-500/8',
      badgeBg: 'bg-amber-500/15 dark:bg-amber-400/15',
      badgeRing: 'ring-1 ring-amber-500/35',
      stroke: '#f59e0b',
      fillSoft: 'rgba(245, 158, 11, 0.24)',
    };
  }
  if (tone === 'danger') {
    return {
      bar: 'linear-gradient(90deg, #e11d48, #fb7185)',
      text: 'text-rose-600 dark:text-rose-400',
      border: 'border-rose-500/40',
      bgTint: 'bg-rose-500/10',
      badgeBg: 'bg-rose-500/15 dark:bg-rose-400/15',
      badgeRing: 'ring-1 ring-rose-500/40',
      stroke: '#f43f5e',
      fillSoft: 'rgba(244, 63, 94, 0.24)',
    };
  }
  return {
    bar: 'linear-gradient(90deg, #64748b, #94a3b8)',
    text: 'text-slate-600 dark:text-slate-300',
    border: 'border-slate-400/25',
    bgTint: '',
    badgeBg: 'bg-slate-500/12 dark:bg-slate-400/15',
    badgeRing: 'ring-1 ring-slate-400/30',
    stroke: '#64748b',
    fillSoft: 'rgba(100, 116, 139, 0.22)',
  };
}

function ForecastMetricEmblem({
  id,
  tone,
}: {
  id: ForecastMetricCard['id'];
  tone: MetricTone;
}) {
  const st = toneStyles(tone);
  return (
    <span
      data-testid={`forecast-emblem-${id}`}
      className={`w-8 h-8 rounded-xl shrink-0 inline-flex items-center justify-center shadow-sm ${st.badgeBg} ${st.badgeRing}`}
      aria-hidden="true"
    >
      {id === 'status' && (
        /* Compass Horizon / Trajectory Beacon */
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
          <circle cx="12" cy="12" r="8.5" fill={st.fillSoft} stroke={st.stroke} strokeWidth="1.75" />
          <path
            d="M15.6 8.4L13.3 13.3L8.4 15.6L10.7 10.7L15.6 8.4Z"
            fill={st.stroke}
            stroke={st.stroke}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="1.25" fill="#ffffff" />
        </svg>
      )}
      {id === 'reserve' && (
        /* Layered Shield Vault / Safety Cushion */
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
          <path
            d="M12 3.2L18.8 6.1V11.6C18.8 15.9 15.9 19.4 12 20.8C8.1 19.4 5.2 15.9 5.2 11.6V6.1L12 3.2Z"
            fill={st.fillSoft}
            stroke={st.stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <ellipse cx="12" cy="10.2" rx="3.4" ry="1.5" stroke={st.stroke} strokeWidth="1.45" />
          <path d="M8.6 10.2V13.4C8.6 14.2 10.1 14.9 12 14.9C13.9 14.9 15.4 14.2 15.4 13.4V10.2" stroke={st.stroke} strokeWidth="1.45" />
        </svg>
      )}
      {id === 'pace' && (
        /* Precision Velocity Dial / Speedometer */
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
          <path
            d="M4.5 16.5A8.5 8.5 0 1 1 19.5 16.5"
            fill={st.fillSoft}
            stroke={st.stroke}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path d="M7.2 12H8.6M12 7.2V8.6M16.8 12H15.4" stroke={st.stroke} strokeWidth="1.45" strokeLinecap="round" />
          <path d="M12 15.2L15.8 10.6" stroke={st.stroke} strokeWidth="2.05" strokeLinecap="round" />
          <circle cx="12" cy="15.4" r="1.75" fill={st.stroke} />
        </svg>
      )}
      {id === 'deviation' && (
        /* Trend Delta Waveform / Variance Scale */
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
          <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" fill={st.fillSoft} stroke={st.stroke} strokeWidth="1.55" />
          <path d="M6.5 12H17.5" stroke={st.stroke} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="2 2" />
          <path
            d="M6.8 15.2L10.3 11.2L13.3 13.6L17.2 8.8"
            stroke={st.stroke}
            strokeWidth="1.95"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17.2" cy="8.8" r="1.55" fill={st.stroke} />
        </svg>
      )}
    </span>
  );
}

export const PlanTab = React.memo(function PlanTab({
  lang,
  displayCurrency,
  defaultCurrency,
  rates,
  transactions,
  limits,
  goals,
  activeYear,
  activeMonth,
  activeRangeStart,
  activeRangeEnd,
  isAllTime,
  onAddLimit,
  onEditLimit,
  onAddGoal,
  onEditGoal,
  onTopUpGoal,
}: PlanTabProps) {
  const [activeHelpId, setActiveHelpId] = useState<ForecastMetricCard['id'] | null>(null);
  const [topUpDrafts, setTopUpDrafts] = useState<Record<string, string>>({});

  const planMonth = useMemo(
    () => getPlanMonth(activeYear, activeMonth, activeRangeStart, activeRangeEnd, isAllTime),
    [activeYear, activeMonth, activeRangeStart, activeRangeEnd, isAllTime]
  );

  const forecast = useMemo(
    () =>
      buildForecastVisualModel(
        transactions,
        planMonth.year,
        planMonth.month,
        lang,
        displayCurrency,
        rates
      ),
    [transactions, planMonth.year, planMonth.month, lang, displayCurrency, rates]
  );

  const monthStats = useMemo(
    () => planMonthStats(transactions, planMonth.year, planMonth.month, rates),
    [transactions, planMonth.year, planMonth.month, rates]
  );

  const activeHelpMetric = forecast.metrics.find((m) => m.id === activeHelpId) || null;

  return (
    <section id="view-plan" className="space-y-3">
      {/* STAGE 4: OVERHAULED VISUAL FORECAST BLOCK */}
      <div className="app-surface p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black flex items-center gap-1.5 min-w-0">
            <span>🔮</span>
            <span className="truncate">{pickLang(lang, 'Forecast', 'Прогноз', 'Прогноз')}</span>
          </h2>
          <span className="text-[11px] font-extrabold text-muted app-subsurface px-2.5 py-1 shrink-0">
            {forecast.monthLabel}
          </span>
        </div>

        {/* 2x2 Visual Color-Coded Metrics Grid with Designer Emblems */}
        <div className="grid grid-cols-2 gap-2.5">
          {forecast.metrics.map((metric) => {
            const st = toneStyles(metric.tone);
            const isSelected = activeHelpId === metric.id;
            return (
              <div
                key={metric.id}
                className={`app-subsurface p-3 flex flex-col justify-between gap-2 min-w-0 transition-all ${st.border} ${st.bgTint} ${
                  isSelected ? 'ring-2 ring-indigo-500/70' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1 min-w-0">
                  <button
                    type="button"
                    data-testid={`forecast-metric-btn-${metric.id}`}
                    onClick={() => setActiveHelpId((prev) => (prev === metric.id ? null : metric.id))}
                    className="inline-flex items-center gap-1 text-left w-full min-w-0 group"
                  >
                    <ForecastMetricEmblem id={metric.id} tone={metric.tone} />
                    <span className="text-[11px] font-extrabold underline decoration-dotted underline-offset-2 truncate min-w-0 flex-1 group-hover:text-indigo-500">
                      {metric.label}
                    </span>
                    <Info className="w-3 h-3 shrink-0 text-muted group-hover:text-indigo-500" />
                  </button>
                </div>

                <div className={`plan-stat-value break-words ${st.text}`}>
                  {metric.valueText}
                </div>

                <div className="space-y-1">
                  <div className="plan-meter">
                    <span
                      style={{
                        width: `${metric.barPct}%`,
                        background: st.bar,
                      }}
                    />
                  </div>
                  <div className="text-[11px] font-bold text-muted leading-tight">
                    {metric.shortNote}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Interactive Plain-Language Explanation Card (Stage 4) */}
        {activeHelpMetric && (
          <div
            data-testid="forecast-help-card"
            className="app-subsurface p-3 border-indigo-500/40 bg-indigo-500/8 space-y-1.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="font-black text-xs text-indigo-600 dark:text-indigo-300">
                {activeHelpMetric.helpTitle}
              </div>
              <button
                type="button"
                onClick={() => setActiveHelpId(null)}
                aria-label={pickLang(lang, 'Close explanation', 'Закрыть подсказку', 'Закрити підказку')}
                className="w-6 h-6 rounded-full flex items-center justify-center text-muted hover:opacity-80 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs font-semibold leading-relaxed">
              {activeHelpMetric.helpBody}
            </p>
          </div>
        )}
      </div>

      {/* MONTHLY LIMITS */}
      <div className="app-surface p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black flex items-center gap-1.5 min-w-0">
            <span>🛡️</span>
            <span className="truncate">{pickLang(lang, 'Limits', 'Лимиты', 'Ліміти')}</span>
          </h2>
          <button
            type="button"
            onClick={onAddLimit}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-extrabold bg-indigo-600 text-white shadow-sm hover:opacity-95 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{pickLang(lang, 'Limit', 'Лимит', 'Ліміт')}</span>
          </button>
        </div>

        {limits.length === 0 ? (
          <div className="app-subsurface p-3 text-xs font-bold text-muted text-center">
            {pickLang(
              lang,
              'No monthly category limits yet.',
              'Лимиты по категориям пока не заданы.',
              'Ліміти за категоріями поки не задані.'
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {limits.map((lim) => {
              const { emoji, label } = extractCategoryEmojiAndText(lim.category, lang);
              const spentUAH = monthStats.byCat[lim.category] || 0;
              const capUAH = toUAH(lim.amount, lim.currency || defaultCurrency, rates);
              const ratio = capUAH > 0 ? spentUAH / capUAH : 0;
              const pct = Math.min(100, ratio * 100);
              const color = limitMeterColor(ratio);
              const over = capUAH > 0 && spentUAH > capUAH + 0.5;

              return (
                <div key={lim.id} className="app-subsurface p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-xs sm:text-sm flex items-center gap-1.5 flex-wrap">
                        <span>{emoji}</span>
                        <span className="break-words">{label}</span>
                      </div>
                      {lim.deadline && (
                        <div className="text-[11px] font-bold text-muted flex items-center gap-1 mt-0.5">
                          <CalendarIcon className="w-3 h-3 shrink-0" />
                          <span>{formatIsoDateFriendly(lim.deadline, lang)}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-xs font-black tabular-nums ${
                          over ? 'text-rose-600 dark:text-rose-400' : ''
                        }`}
                      >
                        {Math.round(ratio * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditLimit(lim)}
                        aria-label={pickLang(lang, 'Edit limit', 'Редактировать лимит', 'Редагувати ліміт')}
                        className="w-7 h-7 rounded-lg app-subsurface flex items-center justify-center text-muted hover:text-indigo-500"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="plan-meter">
                    <span style={{ width: `${Math.max(2, pct)}%`, backgroundColor: color }} />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-muted tabular-nums flex-wrap">
                    <span>
                      {formatMoney(spentUAH, lang, displayCurrency, rates, false)} /{' '}
                      {formatMoney(capUAH, lang, displayCurrency, rates, false)}
                    </span>
                    <span className={over ? 'text-rose-600 dark:text-rose-400 font-extrabold' : ''}>
                      {over
                        ? `${pickLang(lang, 'Over by', 'Превышен на', 'Перевищено на')} ${formatMoney(spentUAH - capUAH, lang, displayCurrency, rates, false)}`
                        : `${pickLang(lang, 'Left', 'Осталось', 'Залишилось')} ${formatMoney(Math.max(0, capUAH - spentUAH), lang, displayCurrency, rates, false)}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* STAGE 5: CLEAN GOALS BLOCK WITH SUCCESS & OVERDUE ANIMATIONS */}
      <div className="app-surface p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black flex items-center gap-1.5 min-w-0">
            <span>🎯</span>
            <span className="truncate">{pickLang(lang, 'Goals', 'Цели', 'Цілі')}</span>
          </h2>
          <button
            type="button"
            onClick={onAddGoal}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-extrabold bg-emerald-600 text-white shadow-sm hover:opacity-95 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{pickLang(lang, 'Goal', 'Цель', 'Ціль')}</span>
          </button>
        </div>

        {goals.length === 0 ? (
          <div className="app-subsurface p-3 text-xs font-bold text-muted text-center">
            {pickLang(lang, 'No savings goals yet.', 'Целей накопления пока нет.', 'Цілей накопичення поки немає.')}
          </div>
        ) : (
          <div className="space-y-2.5">
            {goals.map((goal) => {
              const status = evaluateGoalStatus(goal, transactions, defaultCurrency, rates, undefined, goals);
              const isSuccess = status.state === 'collected';
              const isOverdue = status.state === 'overdue';
              const draftVal = topUpDrafts[goal.id] || '';

              const submitTopUp = () => {
                const n = parseFloat(draftVal.replace(',', '.'));
                if (!n || n <= 0) return;
                onTopUpGoal(goal.id, n);
                setTopUpDrafts((prev) => ({ ...prev, [goal.id]: '' }));
              };

              return (
                <div
                  key={goal.id}
                  data-testid={`goal-card-${status.state}`}
                  className={`app-subsurface p-3 space-y-2.5 ${
                    isSuccess ? 'goal-card-success' : isOverdue ? 'goal-card-overdue' : ''
                  }`}
                >
                  {/* Floating celebratory sparkles on achieved goal */}
                  {isSuccess && (
                    <>
                      <span className="goal-sparkle-dot text-amber-400" style={{ left: '12%', bottom: '12%', animationDelay: '0s' }}>✦</span>
                      <span className="goal-sparkle-dot text-emerald-400" style={{ left: '46%', bottom: '10%', animationDelay: '0.7s' }}>★</span>
                      <span className="goal-sparkle-dot text-yellow-300" style={{ left: '78%', bottom: '14%', animationDelay: '1.3s' }}>✦</span>
                    </>
                  )}

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="font-black text-sm leading-snug break-words flex items-center gap-1.5 flex-wrap">
                        <span>{goal.name}</span>
                        {isSuccess && (
                          <span className="goal-trophy-badge px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
                            🏆 {pickLang(lang, 'Achieved!', 'Цель достигнута!', 'Ціль досягнута!')}
                          </span>
                        )}
                        {isOverdue && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/40">
                            <span className="goal-hourglass-icon">⏳</span>
                            <span>
                              {pickLang(
                                lang,
                                `Missed by ${Math.abs(status.daysRemaining || 0)}d`,
                                `Просрочено · ${Math.abs(status.daysRemaining || 0)} дн.`,
                                `Прострочено · ${Math.abs(status.daysRemaining || 0)} дн.`
                              )}
                            </span>
                          </span>
                        )}
                      </div>

                      {goal.deadline && (
                        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-muted">
                          <CalendarIcon className="w-3 h-3 shrink-0" />
                          <span>{formatIsoDateFriendly(goal.deadline, lang)}</span>
                          {!isSuccess && !isOverdue && status.daysRemaining !== null && (
                            <span className="opacity-80">
                              ·{' '}
                              {status.daysRemaining === 0
                                ? pickLang(lang, 'today', 'сегодня', 'сьогодні')
                                : pickLang(
                                    lang,
                                    `${status.daysRemaining}d left`,
                                    `осталось ${status.daysRemaining} дн.`,
                                    `залишилось ${status.daysRemaining} дн.`
                                  )}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onEditGoal(goal)}
                      aria-label={pickLang(lang, 'Edit goal', 'Редактировать цель', 'Редагувати ціль')}
                      className="w-7 h-7 rounded-lg app-subsurface flex items-center justify-center text-muted hover:text-indigo-500 shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Clean numeric progress & meter */}
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 flex-wrap">
                      <span className="plan-figure tabular-nums">
                        {formatMoney(status.savedUAH, lang, displayCurrency, rates, false)}
                        <span className="text-xs font-bold text-muted">
                          {' '}
                          / {formatMoney(status.targetUAH, lang, displayCurrency, rates, false)}
                        </span>
                      </span>
                      <span
                        className={`text-xs font-black tabular-nums ${
                          isSuccess
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isOverdue
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-indigo-600 dark:text-indigo-300'
                        }`}
                      >
                        {Math.round(status.pct)}%
                      </span>
                    </div>

                    <div className="plan-meter">
                      <span
                        className={isOverdue ? 'goal-overdue-bar' : ''}
                        style={{
                          width: `${Math.max(isOverdue ? 8 : 2, status.pct)}%`,
                          background: isSuccess
                            ? 'linear-gradient(90deg, #10b981 0%, #34d399 55%, #facc15 100%)'
                            : isOverdue
                              ? undefined
                              : 'linear-gradient(90deg, #4f46e5, #14b8a6)',
                        }}
                      />
                    </div>
                  </div>

                  {/* Compact quick top-up row (no clutter text!) */}
                  {!isSuccess && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={draftVal}
                        onChange={(e) =>
                          setTopUpDrafts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') submitTopUp();
                        }}
                        placeholder={`+ ${displayCurrency}`}
                        data-testid="goal-topup-input"
                        aria-label={pickLang(lang, 'Top up amount', 'Сумма пополнения', 'Сума поповнення')}
                        className="app-input flex-1 min-w-0 px-2.5 py-1.5 text-xs font-extrabold tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={submitTopUp}
                        className="px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-600 text-white shadow-sm hover:opacity-95 shrink-0 transition-transform active:scale-95"
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
});
