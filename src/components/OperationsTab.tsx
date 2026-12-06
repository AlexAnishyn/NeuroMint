import React, { useMemo } from 'react';
import { Trash2 } from 'lucide-react';
import { extractCategoryEmojiAndText, I18N, pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, OperationsFilter, Transaction } from '../types';
import { formatMoney, formatOriginalTxAmount, txAmountUAH } from '../utils/currency';

export interface OperationsTabProps {
  lang: LangCode;
  displayCurrency: CurrencyCode;
  defaultCurrency: CurrencyCode;
  rates: ExchangeRates;
  transactions: Transaction[];
  filter: OperationsFilter;
  onChangeFilter: (f: OperationsFilter) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

export const OperationsTab = React.memo(function OperationsTab({
  lang,
  displayCurrency,
  defaultCurrency,
  rates,
  transactions,
  filter,
  onChangeFilter,
  onEditTransaction,
  onDeleteTransaction,
}: OperationsTabProps) {
  const dict = I18N[lang] || I18N.ru;

  const visible = useMemo(() => {
    return transactions
      .filter((tx) => (filter === 'all' ? true : tx.type === filter))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id));
  }, [transactions, filter]);

  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    visible.forEach((tx) => {
      const k = tx.date || 'unknown';
      const arr = map.get(k);
      if (arr) arr.push(tx);
      else map.set(k, [tx]);
    });
    return [...map.entries()];
  }, [visible]);

  const formatDayHeader = (iso: string): string => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const wd = dict.weekdaysFull[dt.getDay()] || '';
    if (lang === 'en') {
      return `${dict.monthsGen[m - 1]} ${d}, ${y} · ${wd}`;
    }
    return `${d} ${dict.monthsGen[m - 1]} ${y} · ${wd}`;
  };

  return (
    <section id="view-operations" className="space-y-3">
      {/* Stage 1: No duplicate calendar button here! Clean filter row only */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['all', 'expense', 'income'] as OperationsFilter[]).map((key) => {
            const active = filter === key;
            const label =
              key === 'all'
                ? dict.all
                : key === 'expense'
                  ? dict.filterExpense
                  : dict.filterIncome;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChangeFilter(key)}
                className={`app-pill px-3 py-1.5 text-xs font-extrabold transition-all border ${
                  active
                    ? key === 'income'
                      ? '!bg-emerald-600 text-white !border-emerald-500 shadow-sm'
                      : key === 'expense'
                        ? '!bg-rose-600 text-white !border-rose-500 shadow-sm'
                        : '!bg-indigo-600 text-white !border-indigo-500 shadow-sm'
                    : 'text-muted hover:opacity-90'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <div className="app-pill text-xs font-extrabold text-muted px-2.5 py-1 border shrink-0">
          {visible.length} {dict.records}
        </div>
      </div>

      {grouped.length === 0 ? (
        <div className="app-surface p-8 text-center">
          <div className="text-3xl mb-2">🧾</div>
          <div className="font-black text-sm">
            {pickLang(lang, 'No transactions in this period', 'Нет операций за выбранный период', 'Немає операцій за обраний період')}
          </div>
          <div className="text-xs text-muted mt-1 font-semibold">
            {pickLang(
              lang,
              'Use the buttons below to add income, expenses, or voice entries.',
              'Используйте кнопки внизу, чтобы добавить доход, расход или запись голосом.',
              'Використовуйте кнопки внизу, щоб додати дохід, витрату або запис голосом.'
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {grouped.map(([dateIso, items]) => {
            const dayNetUAH = items.reduce(
              (acc, tx) => acc + (tx.type === 'income' ? txAmountUAH(tx, rates) : -txAmountUAH(tx, rates)),
              0
            );
            return (
              <div key={dateIso} className="app-surface p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-500/15">
                  <span className="text-xs font-extrabold text-muted capitalize truncate">
                    {formatDayHeader(dateIso)}
                  </span>
                  <span
                    className={`text-xs font-black tabular-nums shrink-0 ${
                      dayNetUAH >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatMoney(dayNetUAH, lang, displayCurrency, rates, true)}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {items.map((tx) => {
                    const { emoji, label } = extractCategoryEmojiAndText(tx.category, lang);
                    const isInc = tx.type === 'income';
                    const sameCurr = tx.currency === displayCurrency;
                    const primaryAmt = sameCurr
                      ? `${isInc ? '+' : '−'}${formatOriginalTxAmount(tx, lang, defaultCurrency)}`
                      : formatMoney(
                          isInc ? txAmountUAH(tx, rates) : -txAmountUAH(tx, rates),
                          lang,
                          displayCurrency,
                          rates,
                          true
                        );

                    return (
                      <div
                        key={tx.id}
                        className="app-subsurface px-2.5 py-2 flex items-center justify-between gap-2 transition-transform active:scale-[0.99]"
                      >
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          <span className="w-9 h-9 rounded-xl bg-indigo-500/10 flex items-center justify-center text-base shrink-0">
                            {emoji}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="font-extrabold text-xs sm:text-sm truncate">
                              {tx.title || label}
                            </div>
                            <div className="text-[11px] font-semibold text-muted truncate">
                              {label}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            className="text-right"
                          >
                            <div
                              className={`font-black text-xs sm:text-sm tabular-nums ${
                                isInc
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {primaryAmt}
                            </div>
                            {!sameCurr && (
                              <div className="text-[10px] font-bold text-muted tabular-nums">
                                {formatOriginalTxAmount(tx, lang, defaultCurrency)}
                              </div>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx.id)}
                            aria-label={pickLang(lang, 'Delete transaction', 'Удалить операцию', 'Видалити операцію')}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
});
