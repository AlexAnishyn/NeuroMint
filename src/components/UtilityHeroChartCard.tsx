import React, { useMemo } from 'react';
import { BarChart3, RotateCcw, TrendingDown, TrendingUp } from 'lucide-react';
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
  type UtilityPeriodScope,
} from '../utils/utilities';

export interface UtilityHeroChartCardProps {
  lang: LangCode;
  uiStyle: UiStyle;
  uiScale?: number;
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
  uiScale = 100,
  displayCurrency,
  rates,
  allEntries,
  scopedEntries,
  services,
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
        ? scopedEntries.filter(
            (e) => getUtilityServiceMeta(e.title, services, 0, e.service).key === selectedServiceKey
          )
        : scopedEntries,
    [scopedEntries, selectedServiceKey, services]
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
        rates,
        services
      ),
    [payerAllEntries, payerScopedEntries, scope, selectedServiceKey, lang, rates, services]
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
    const match = scopedEntries.find(
      (e) => getUtilityServiceMeta(e.title, services, 0, e.service).key === selectedServiceKey
    );
    const meta = getUtilityServiceMeta(
      match?.title || selectedServiceKey,
      services,
      0,
      match?.service
    );
    return {
      icon: meta.icon,
      label: meta.label,
    };
  }, [selectedServiceKey, scopedEntries, services]);

  const headlineFormatted = useMemo(
    () => formatMoney(activeHeadlineTotalUAH, lang, displayCurrency, rates, false),
    [activeHeadlineTotalUAH, lang, displayCurrency, rates]
  );
  const mineFormatted = useMemo(
    () => formatMoney(splitTotals.mineUAH, lang, displayCurrency, rates, false),
    [splitTotals.mineUAH, lang, displayCurrency, rates]
  );
  const relFormatted = useMemo(
    () => formatMoney(splitTotals.relativesUAH, lang, displayCurrency, rates, false),
    [splitTotals.relativesUAH, lang, displayCurrency, rates]
  );

  // Scale-aware typography so 6- and 7-digit amounts & labels NEVER clip or wrap awkwardly at 115%/125%
  const isHighZoom = uiScale >= 115;
  const isVeryHighZoom = uiScale >= 120;
  const headlineDigits = headlineFormatted.replace(/\D/g, '').length;
  const tileMaxDigits = Math.max(
    mineFormatted.replace(/\D/g, '').length,
    relFormatted.replace(/\D/g, '').length
  );

  const headlineSizeClass =
    headlineDigits >= 7
      ? isVeryHighZoom
        ? 'text-[1.15rem]'
        : 'text-[1.35rem]'
      : headlineDigits >= 6
        ? isVeryHighZoom
          ? 'text-[1.3rem]'
          : isHighZoom
            ? 'text-[1.45rem]'
            : 'text-[1.6rem]'
        : isVeryHighZoom
          ? 'text-[1.4rem]'
          : 'text-2xl sm:text-[1.75rem]';

  const tileAmountSizeClass =
    tileMaxDigits >= 7
      ? isVeryHighZoom
        ? 'text-[0.7rem]'
        : 'text-[0.78rem]'
      : tileMaxDigits >= 6
        ? isVeryHighZoom
          ? 'text-[0.76rem]'
          : isHighZoom
            ? 'text-[0.82rem]'
            : 'text-[0.88rem]'
        : isVeryHighZoom
          ? 'text-[0.82rem]'
          : 'text-sm';

  const tileLabelSizeClass = isVeryHighZoom ? 'text-[0.58rem]' : 'text-[0.65rem]';

  const isGothic = uiStyle === 'gothic';

  const headlineContextLabel =
    payerFilter === 'mine'
      ? pickLang(lang, 'Utilities · Mine', 'Коммуналка · Мои', 'Комуналка · Мої')
      : payerFilter === 'relatives'
        ? pickLang(lang, 'Utilities · Relatives', 'Коммуналка · Родств.', 'Комуналка · Родичі')
        : pickLang(lang, 'Utilities', 'Коммуналка', 'Комуналка');

  return (
    <section
      id="utility-hero-card"
      data-testid="utility-hero-chart-card"
      data-ui-scale={uiScale}
      aria-label={pickLang(lang, 'Utilities summary', 'Сводка по коммуналке', 'Зведення по комуналці')}
      className={`rounded-[var(--radius-card)] ${isHighZoom ? 'p-3' : 'p-3.5 sm:p-4'} mb-3 relative overflow-hidden border shadow-lg transition-colors space-y-2 ${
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

      {/* Row 1: Compact label on left; 1-tap Charts button + Currency button on right */}
      <div className="relative flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`${isHighZoom ? 'text-[0.62rem]' : 'text-[0.68rem]'} font-extrabold uppercase tracking-wider text-cyan-100/85 truncate`}
          >
            {headlineContextLabel}
          </span>
          {payerFilter !== 'all' && (
            <button
              type="button"
              data-testid="utility-payer-all"
              onClick={() => onChangePayerFilter('all')}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-cyan-400/25 hover:bg-cyan-400/35 border border-cyan-200/40 text-[0.6rem] font-black text-white shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5 shrink-0" />
              <span>{pickLang(lang, 'All', 'Все', 'Усі')}</span>
            </button>
          )}
          {selectedServiceMeta && (
            <button
              type="button"
              onClick={() => onSelectServiceKey(null)}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[0.6rem] font-black text-white shrink-0 cursor-pointer"
              title={pickLang(lang, 'Clear service filter', 'Сбросить фильтр по услуге', 'Скинути фільтр за послугою')}
            >
              <span>{selectedServiceMeta.icon}</span>
              <span className="truncate max-w-[70px]">{selectedServiceMeta.label}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="utility-open-analytics-btn"
            onClick={onOpenAnalytics}
            className={`inline-flex items-center gap-1 ${
              isHighZoom ? 'px-2 py-1 text-[0.62rem]' : 'px-2.5 py-1 text-[0.68rem]'
            } rounded-full bg-cyan-400/22 hover:bg-cyan-400/32 border border-cyan-200/35 font-black text-white whitespace-nowrap transition-all active:scale-95 cursor-pointer`}
          >
            <BarChart3 className={`${isHighZoom ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-cyan-200 shrink-0`} />
            <span>{pickLang(lang, 'Charts', 'Графики', 'Графіки')} →</span>
          </button>

          <button
            type="button"
            data-testid="utility-currency-cycle-btn"
            onClick={onCycleCurrency}
            aria-label={pickLang(lang, 'Switch display currency', 'Сменить валюту отображения', 'Змінити валюту відображення')}
            className={`${
              isHighZoom ? 'w-7 h-7 text-[0.7rem]' : 'w-8 h-8 text-xs'
            } rounded-full bg-white/14 hover:bg-white/22 border border-white/25 font-black text-white tabular-nums flex items-center justify-center transition-colors cursor-pointer shrink-0`}
          >
            {getCurrencySymbol(displayCurrency)}
          </button>
        </div>
      </div>

      {/* Row 2: Full-width Hero Total + MoM Delta + Records Count (zero collision with buttons even for 6-7 digits at 125%) */}
      <div className="relative flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-1.5 min-w-0 flex-wrap">
          <div
            data-testid="utility-hero-total"
            onClick={() => payerFilter !== 'all' && onChangePayerFilter('all')}
            className={`${headlineSizeClass} font-black tracking-tight tabular-nums leading-none whitespace-nowrap ${
              payerFilter !== 'all' ? 'cursor-pointer' : ''
            }`}
          >
            {headlineFormatted}
          </div>

          {trend.deltaPct !== null && (
            <span
              data-testid="utility-hero-delta"
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[0.6rem] font-black tabular-nums border shrink-0 ${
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
              <span>{trend.deltaPct > 0 ? `+${trend.deltaPct}%` : `${trend.deltaPct}%`}</span>
            </span>
          )}
        </div>

        <span
          className={`${isHighZoom ? 'text-[0.58rem]' : 'text-[0.65rem]'} font-bold text-cyan-100/75 tabular-nums whitespace-nowrap shrink-0`}
        >
          {pickLang(
            lang,
            `${activeHeadlineCount} rec.`,
            `Записей: ${activeHeadlineCount}`,
            `Записів: ${activeHeadlineCount}`
          )}
        </span>
      </div>

      {/* Row 3: Two generous 50/50 interactive tiles (mirrors HeroBalanceCard Income/Expense symmetry — fits 6-7 digits cleanly even at 125%!) */}
      <div
        data-testid="utility-payer-split"
        className="relative grid grid-cols-2 gap-2 pt-0.5"
        role="group"
        aria-label={pickLang(lang, 'Filter by payer', 'Фильтр по плательщику', 'Фільтр за платником')}
      >
        <button
          type="button"
          data-testid="utility-payer-mine"
          aria-pressed={payerFilter === 'mine'}
          onClick={() => onChangePayerFilter(payerFilter === 'mine' ? 'all' : 'mine')}
          className={`rounded-xl ${isHighZoom ? 'px-2.5 py-1.5' : 'px-3 py-2'} text-left border transition-all cursor-pointer min-w-0 ${
            payerFilter === 'mine'
              ? 'bg-emerald-400/95 text-slate-950 border-emerald-200 shadow-sm'
              : 'bg-emerald-500/14 text-white border-emerald-300/25 hover:bg-emerald-500/22'
          }`}
        >
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className={`${tileLabelSizeClass} font-extrabold uppercase tracking-wide opacity-90 truncate`}>
              👤 {pickLang(lang, 'Mine', 'Мои', 'Мої')}
            </span>
            {splitTotals.totalUAH > 0 && (
              <span
                className={`${tileLabelSizeClass} font-black tabular-nums shrink-0 ${
                  payerFilter === 'mine' ? 'text-slate-900/80' : 'text-emerald-200'
                }`}
              >
                {splitTotals.minePct}%
              </span>
            )}
          </div>
          <div
            data-testid="utility-payer-mine-amount"
            className={`${tileAmountSizeClass} font-black tabular-nums whitespace-nowrap leading-tight mt-0.5 ${
              payerFilter === 'mine' ? 'text-slate-950' : 'text-emerald-200'
            }`}
          >
            {mineFormatted}
          </div>
        </button>

        <button
          type="button"
          data-testid="utility-payer-relatives"
          aria-pressed={payerFilter === 'relatives'}
          onClick={() => onChangePayerFilter(payerFilter === 'relatives' ? 'all' : 'relatives')}
          className={`rounded-xl ${isHighZoom ? 'px-2.5 py-1.5' : 'px-3 py-2'} text-left border transition-all cursor-pointer min-w-0 ${
            payerFilter === 'relatives'
              ? 'bg-amber-300 text-slate-950 border-amber-100 shadow-sm'
              : 'bg-amber-400/14 text-white border-amber-300/25 hover:bg-amber-400/22'
          }`}
        >
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className={`${tileLabelSizeClass} font-extrabold uppercase tracking-wide opacity-90 truncate`}>
              👨‍👩‍👧 {pickLang(lang, 'Relatives', 'Родств.', 'Родичі')}
            </span>
            {splitTotals.totalUAH > 0 && (
              <span
                className={`${tileLabelSizeClass} font-black tabular-nums shrink-0 ${
                  payerFilter === 'relatives' ? 'text-slate-900/80' : 'text-amber-200'
                }`}
              >
                {splitTotals.relativesPct}%
              </span>
            )}
          </div>
          <div
            data-testid="utility-payer-relatives-amount"
            className={`${tileAmountSizeClass} font-black tabular-nums whitespace-nowrap leading-tight mt-0.5 ${
              payerFilter === 'relatives' ? 'text-slate-950' : 'text-amber-200'
            }`}
          >
            {relFormatted}
          </div>
        </button>
      </div>
    </section>
  );
});
