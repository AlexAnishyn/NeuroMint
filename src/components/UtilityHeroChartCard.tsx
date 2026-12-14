import React, { useMemo } from 'react';
import { BarChart3, TrendingDown, TrendingUp } from 'lucide-react';
import { pickLang } from '../data/constants';
import type {
  CombinedUtilityEntry,
  CurrencyCode,
  ExchangeRates,
  LangCode,
  UiStyle,
  UtilityPayerFilter,
  UtilityServiceDef,
} from '../types';
import { formatMoney, getCurrencySymbol } from '../utils/currency';
import {
  buildUtilitySplitTotals,
  buildUtilityTrendSeries,
  filterCombinedUtilitiesByPayer,
  getUtilityServiceMeta,
  normalizeUtilityServiceKey,
  type UtilityPeriodScope,
} from '../utils/utilities';

export interface UtilityHeroChartCardProps {
  lang: LangCode;
  uiStyle: UiStyle;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  allEntries: CombinedUtilityEntry[];
  scopedEntries: CombinedUtilityEntry[];
  services: UtilityServiceDef[];
  periodLabel: string;
  scope: UtilityPeriodScope;
  payerFilter: UtilityPayerFilter;
  onChangePayerFilter: (filter: UtilityPayerFilter) => void;
  selectedServiceKey: string | null;
  onSelectServiceKey: (key: string | null) => void;
  onCycleCurrency: () => void;
  onOpenAnalytics: () => void;
}

export const UtilityHeroChartCard = React.memo(function UtilityHeroChartCard({
  lang,
  uiStyle,
  displayCurrency,
  rates,
  allEntries,
  scopedEntries,
  services,
  periodLabel,
  scope,
  payerFilter,
  onChangePayerFilter,
  selectedServiceKey,
  onSelectServiceKey,
  onCycleCurrency,
  onOpenAnalytics,
}: UtilityHeroChartCardProps) {
  const scopedForService = useMemo(
    () =>
      selectedServiceKey
        ? scopedEntries.filter((e) => normalizeUtilityServiceKey(e.title) === selectedServiceKey)
        : scopedEntries,
    [scopedEntries, selectedServiceKey]
  );

  const splitTotals = useMemo(
    () => buildUtilitySplitTotals(scopedForService, rates),
    [scopedForService, rates]
  );

  const payerAllEntries = useMemo(
    () => filterCombinedUtilitiesByPayer(allEntries, payerFilter),
    [allEntries, payerFilter]
  );
  const payerScopedEntries = useMemo(
    () => filterCombinedUtilitiesByPayer(scopedEntries, payerFilter),
    [scopedEntries, payerFilter]
  );

  const trend = useMemo(
    () =>
      buildUtilityTrendSeries(
        payerAllEntries,
        payerScopedEntries,
        scope,
        selectedServiceKey,
        lang,
        rates
      ),
    [payerAllEntries, payerScopedEntries, scope, selectedServiceKey, lang, rates]
  );

  const activeHeadlineTotalUAH =
    payerFilter === 'mine'
      ? splitTotals.mineUAH
      : payerFilter === 'relatives'
        ? splitTotals.relativesUAH
        : splitTotals.totalUAH;

  const activeHeadlineCount =
    payerFilter === 'mine'
      ? splitTotals.mineCount
      : payerFilter === 'relatives'
        ? splitTotals.relativesCount
        : splitTotals.totalCount;

  const selectedServiceMeta = useMemo(() => {
    if (!selectedServiceKey) return null;
    const match = scopedEntries.find((e) => normalizeUtilityServiceKey(e.title) === selectedServiceKey);
    const meta = getUtilityServiceMeta(match?.title || selectedServiceKey, services);
    return {
      icon: meta.icon,
      label: match?.title || meta.label,
    };
  }, [selectedServiceKey, scopedEntries, services]);

  const isGothic = uiStyle === 'gothic';

  return (
    <section
      id="utility-hero-card"
      data-testid="utility-hero-chart-card"
      aria-label={pickLang(lang, 'Utilities summary', 'Сводка по коммуналке', 'Зведення по комуналці')}
      className={`rounded-[var(--radius-card)] p-3.5 sm:p-4 mb-3 relative overflow-hidden border shadow-lg transition-colors space-y-2.5 ${
        isGothic
          ? 'bg-gradient-to-br from-[#0e1c2b] via-[#102235] to-[#122a38] text-slate-50 border-cyan-400/35'
          : 'bg-gradient-to-br from-sky-900 via-cyan-900 to-teal-900 text-white border-cyan-400/35'
      }`}
    >
      {/* Ambient decorative glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 w-32 h-32 rounded-full bg-cyan-400/20 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-14 -left-10 w-32 h-32 rounded-full bg-teal-300/15 blur-2xl"
      />

      {/* Top row: Label + Total + Delta on left; Analytics 1-tap button + Currency on right */}
      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-100/85 truncate">
              {pickLang(lang, 'Utilities', 'Коммуналка', 'Комуналка')}
            </span>
            {selectedServiceMeta && (
              <button
                type="button"
                onClick={() => onSelectServiceKey(null)}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-cyan-400/25 border border-cyan-200/40 text-[10px] font-black text-white cursor-pointer"
                title={pickLang(lang, 'Clear service filter', 'Сбросить фильтр по услуге', 'Скинути фільтр за послугою')}
              >
                <span>{selectedServiceMeta.icon}</span>
                <span className="truncate max-w-[90px]">{selectedServiceMeta.label}</span>
                <span aria-hidden="true">×</span>
              </button>
            )}
          </div>

          <div className="flex items-baseline gap-2 flex-wrap mt-0.5">
            <div
              data-testid="utility-hero-total"
              className="text-2xl sm:text-[1.75rem] font-black tracking-tight tabular-nums leading-tight"
            >
              {formatMoney(activeHeadlineTotalUAH, lang, displayCurrency, rates, false)}
            </div>

            {trend.deltaPct !== null && (
              <span
                data-testid="utility-hero-delta"
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums border ${
                  trend.deltaPct > 0
                    ? 'bg-amber-400/20 text-amber-200 border-amber-300/35'
                    : trend.deltaPct < 0
                      ? 'bg-emerald-400/20 text-emerald-200 border-emerald-300/35'
                      : 'bg-white/12 text-cyan-100 border-white/20'
                }`}
              >
                {trend.deltaPct > 0 ? (
                  <TrendingUp className="w-2.5 h-2.5" />
                ) : trend.deltaPct < 0 ? (
                  <TrendingDown className="w-2.5 h-2.5" />
                ) : null}
                <span>
                  {trend.deltaPct > 0 ? `+${trend.deltaPct}%` : `${trend.deltaPct}%`}
                </span>
              </span>
            )}
          </div>

          <div className="text-[10px] font-bold text-cyan-100/70 tabular-nums mt-0.5">
            {pickLang(
              lang,
              `Mine + Relatives · ${activeHeadlineCount} record(s)`,
              `Мои + Родственники · Записей: ${activeHeadlineCount}`,
              `Мої + Родичі · Записів: ${activeHeadlineCount}`
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="utility-open-analytics-btn"
            onClick={onOpenAnalytics}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-cyan-400/22 hover:bg-cyan-400/32 border border-cyan-200/35 text-[11px] font-black text-white transition-all active:scale-95 cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
            <span>{pickLang(lang, 'Charts', 'Графики', 'Графіки')} →</span>
          </button>

          <button
            type="button"
            data-testid="utility-currency-cycle-btn"
            onClick={onCycleCurrency}
            aria-label={pickLang(lang, 'Switch display currency', 'Сменить валюту отображения', 'Змінити валюту відображення')}
            className="w-8 h-8 rounded-full bg-white/14 hover:bg-white/22 border border-white/25 text-xs font-black text-white tabular-nums flex items-center justify-center transition-colors cursor-pointer"
          >
            {getCurrencySymbol(displayCurrency)}
          </button>
        </div>
      </div>

      {/* Interactive Payer Breakdown Strip (All / Mine / Relatives) */}
      <div
        data-testid="utility-payer-split"
        className="relative grid grid-cols-3 gap-1.5"
        role="group"
        aria-label={pickLang(lang, 'Filter by payer', 'Фильтр по плательщику', 'Фільтр за платником')}
      >
        <button
          type="button"
          data-testid="utility-payer-all"
          onClick={() => onChangePayerFilter('all')}
          className={`rounded-xl px-2 py-1.5 text-left border transition-all cursor-pointer ${
            payerFilter === 'all'
              ? 'bg-cyan-400 text-slate-950 border-cyan-200 shadow-sm'
              : 'bg-white/10 text-white border-white/15 hover:bg-white/16'
          }`}
        >
          <div className="text-[10px] font-extrabold opacity-80 truncate">
            {pickLang(lang, 'Total', 'Всего', 'Разом')}
          </div>
          <div className="text-xs font-black tabular-nums truncate">
            {formatMoney(splitTotals.totalUAH, lang, displayCurrency, rates, false)}
          </div>
        </button>

        <button
          type="button"
          data-testid="utility-payer-mine"
          onClick={() => onChangePayerFilter(payerFilter === 'mine' ? 'all' : 'mine')}
          className={`rounded-xl px-2 py-1.5 text-left border transition-all cursor-pointer ${
            payerFilter === 'mine'
              ? 'bg-emerald-400 text-slate-950 border-emerald-200 shadow-sm'
              : 'bg-white/10 text-white border-white/15 hover:bg-white/16'
          }`}
        >
          <div className="text-[10px] font-extrabold opacity-85 truncate">
            👤 {pickLang(lang, 'Mine', 'Мои', 'Мої')}{' '}
            {splitTotals.totalUAH > 0 ? `· ${splitTotals.minePct}%` : ''}
          </div>
          <div className="text-xs font-black tabular-nums truncate">
            {formatMoney(splitTotals.mineUAH, lang, displayCurrency, rates, false)}
          </div>
        </button>

        <button
          type="button"
          data-testid="utility-payer-relatives"
          onClick={() => onChangePayerFilter(payerFilter === 'relatives' ? 'all' : 'relatives')}
          className={`rounded-xl px-2 py-1.5 text-left border transition-all cursor-pointer ${
            payerFilter === 'relatives'
              ? 'bg-amber-300 text-slate-950 border-amber-100 shadow-sm'
              : 'bg-white/10 text-white border-white/15 hover:bg-white/16'
          }`}
        >
          <div className="text-[10px] font-extrabold opacity-85 truncate">
            👨‍👩‍👧 {pickLang(lang, 'Relatives', 'Родств.', 'Родичі')}{' '}
            {splitTotals.totalUAH > 0 ? `· ${splitTotals.relativesPct}%` : ''}
          </div>
          <div className="text-xs font-black tabular-nums truncate">
            {formatMoney(splitTotals.relativesUAH, lang, displayCurrency, rates, false)}
          </div>
        </button>
      </div>
    </section>
  );
});
