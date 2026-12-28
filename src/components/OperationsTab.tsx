import React, { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { Calendar as CalendarIcon, Check, Mic, MicOff, Search, Trash2, X } from 'lucide-react';
import {
  extractCategoryEmojiAndText,
  getCategoryDisplayName,
  I18N,
  KNOWN_CURRENCIES,
  pickLang,
} from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, OperationsFilter, Transaction, TxType } from '../types';
import { formatDisplayNumber, formatMoney, formatOriginalTxAmount, getCurrencySymbol, txAmountInCurrency, txAmountUAH } from '../utils/currency';
import { getCategoriesForType, type CategoryCustomizationState, type CustomCategoryDef } from '../utils/customCategories';
import { filterTransactionsBySearch } from '../utils/operationsSearch';
import {
  DEFAULT_SEARCH_SORT,
  formatCompactSearchDate,
  getSearchSortOptions,
  isDateGroupedSort,
  sortSearchItems,
  type SearchSortMode,
} from '../utils/searchSort';
import { startSpeechRecognition, type SpeechSessionHandle } from '../utils/speechInput';
import { SearchSortMenu } from './SearchSortMenu';

type OpsVirtualRow =
  | { kind: 'flat-header'; key: string; label: string; count: number }
  | { kind: 'day-header'; key: string; dateIso: string; dayNetInCurr: number }
  | { kind: 'tx'; key: string; tx: Transaction; showInlineDate: boolean; isLastInGroup: boolean };

export interface BulkTransactionPatch {
  type?: TxType;
  category?: string;
  currency?: CurrencyCode;
  date?: string;
}

export interface OperationsTabProps {
  lang: LangCode;
  displayCurrency: CurrencyCode;
  defaultCurrency: CurrencyCode;
  availableCurrencies?: CurrencyCode[];
  customCategories?: CustomCategoryDef[];
  categoryPrefs?: CategoryCustomizationState;
  rates: ExchangeRates;
  transactions: Transaction[];
  filter: OperationsFilter;
  onChangeFilter: (f: OperationsFilter) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onDeleteTransactions: (ids: string[]) => void;
  onBulkUpdateTransactions?: (ids: string[], patch: BulkTransactionPatch) => void;
  onPickDate?: (currentIso: string, title: string, allowClear: boolean, cb: (iso: string) => void) => void;
  onToast?: (msg: string) => void;
  periodKey?: string;
  searchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  clearSelectionSignal?: number;
  onSelectionActiveChange?: (active: boolean) => void;
  isActive?: boolean;
}

const LONG_PRESS_MS = 400;
const MOVE_CANCEL_PX = 8;

export const OperationsTab = React.memo(function OperationsTab({
  lang,
  displayCurrency,
  defaultCurrency,
  availableCurrencies = KNOWN_CURRENCIES,
  customCategories = [],
  categoryPrefs,
  rates,
  transactions,
  filter,
  onChangeFilter,
  onEditTransaction,
  onDeleteTransaction,
  onDeleteTransactions,
  onBulkUpdateTransactions,
  onPickDate,
  onToast,
  periodKey,
  searchQuery: controlledSearchQuery,
  onSearchQueryChange,
  clearSelectionSignal,
  onSelectionActiveChange,
  isActive = true,
}: OperationsTabProps) {
  const dict = I18N[lang] || I18N.ru;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [internalSearchQuery, setInternalSearchQuery] = useState('');
  const searchQuery = controlledSearchQuery !== undefined ? controlledSearchQuery : internalSearchQuery;
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const setSearchQuery = (q: string) => {
    if (onSearchQueryChange) onSearchQueryChange(q);
    else setInternalSearchQuery(q);
  };
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [searchSort, setSearchSort] = useState<SearchSortMode>(DEFAULT_SEARCH_SORT);

  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const [listOffsetTop, setListOffsetTop] = useState(0);
  const pressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef<string | null>(null);
  const speechRecRef = useRef<SpeechSessionHandle | null>(null);

  const hasActiveSearch = searchQuery.trim().length > 0;
  const activeSortMode: SearchSortMode = searchSort;
  const useFlatSortedList = !isDateGroupedSort(activeSortMode);

  const visible = useMemo(() => {
    if (!isActive) return [];
    const byType = filter === 'all' ? transactions : transactions.filter((tx) => tx.type === filter);
    const filtered = deferredSearchQuery.trim()
      ? filterTransactionsBySearch(byType, deferredSearchQuery, lang, displayCurrency, rates)
      : byType;
    return sortSearchItems(filtered, searchSort, {
      getDate: (tx) => tx.date || '',
      getAmount: (tx) => txAmountInCurrency(tx, displayCurrency, rates),
      getTitle: (tx) => tx.title || extractCategoryEmojiAndText(tx.category, lang).label,
      getId: (tx) => tx.id,
    });
  }, [isActive, transactions, filter, deferredSearchQuery, searchSort, lang, displayCurrency, rates]);

  const visibleIds = useMemo(() => visible.map((tx) => tx.id), [visible]);
  const selectionMode = selectedIds.size > 0;
  const allSelected =
    selectionMode &&
    visibleIds.length > 0 &&
    selectedIds.size >= visibleIds.length &&
    visibleIds.every((id) => selectedIds.has(id));

  // Reset selection when filter, calendar period, search query, or sort mode changes
  useEffect(() => {
    setSelectedIds(new Set());
  }, [filter, periodKey, deferredSearchQuery, searchSort]);

  // Cancel multi-select when triggered externally (e.g. Android Back button)
  useEffect(() => {
    if (clearSelectionSignal && clearSelectionSignal > 0) {
      setSelectedIds(new Set());
    }
  }, [clearSelectionSignal]);

  useEffect(() => {
    onSelectionActiveChange?.(selectedIds.size > 0);
  }, [selectedIds.size, onSelectionActiveChange]);

  // Prune any selected IDs that are no longer visible
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const visibleSet = new Set(visibleIds);
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (visibleSet.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [visibleIds]);

  // Clean up any pending press timer & speech recognition on unmount
  useEffect(() => {
    return () => {
      if (pressTimerRef.current !== null) {
        window.clearTimeout(pressTimerRef.current);
      }
      if (speechRecRef.current) {
        speechRecRef.current.stop();
        speechRecRef.current = null;
      }
    };
  }, []);

  const handleToggleVoiceSearch = () => {
    if (isVoiceListening && speechRecRef.current) {
      speechRecRef.current.stop();
      speechRecRef.current = null;
      setIsVoiceListening(false);
      return;
    }

    setIsVoiceListening(true);
    const session = startSpeechRecognition({
      lang,
      continuous: false,
      prompt: pickLang(lang, 'Search transactions...', 'Поиск по операциям...', 'Пошук по операціях...'),
      onResult: (text) => {
        const cleaned = text.trim();
        if (cleaned) setSearchQuery(cleaned);
      },
      onError: (msg) => {
        if (msg) onToast?.(msg);
      },
      onEnd: () => {
        setIsVoiceListening(false);
        speechRecRef.current = null;
      },
    });
    if (session) {
      speechRecRef.current = session;
    } else {
      setIsVoiceListening(false);
    }
  };

  const clearLongPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressStartRef.current = null;
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleRowPointerDown = (txId: string, e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement | null)?.closest('[data-single-delete="1"]')) return;
    clearLongPressTimer();
    longPressTriggeredRef.current = null;
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      pressStartRef.current = null;
      longPressTriggeredRef.current = txId;
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.add(txId);
        return next;
      });
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(18);
        }
      } catch {
        // ignore
      }
    }, LONG_PRESS_MS);
  };

  const handleRowPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pressStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (dx * dx + dy * dy > MOVE_CANCEL_PX * MOVE_CANCEL_PX) {
      clearLongPressTimer();
    }
  };

  const handleRowAction = (tx: Transaction) => {
    if (longPressTriggeredRef.current === tx.id) {
      longPressTriggeredRef.current = null;
      return;
    }
    if (selectionMode) {
      toggleSelectId(tx.id);
      return;
    }
    onEditTransaction(tx);
  };

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleIds));
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.size === 0) return;
    onDeleteTransactions([...selectedIds]);
  };

  const virtualRows = useMemo<OpsVirtualRow[]>(() => {
    if (!isActive || visible.length === 0) return [];
    if (useFlatSortedList) {
      const activeSortLabel =
        getSearchSortOptions(lang).find((o) => o.id === activeSortMode)?.label || '';
      const rows: OpsVirtualRow[] = [
        { kind: 'flat-header', key: `flat-hdr-${activeSortMode}`, label: activeSortLabel, count: visible.length },
      ];
      for (let i = 0; i < visible.length; i += 1) {
        const tx = visible[i];
        rows.push({
          kind: 'tx',
          key: tx.id,
          tx,
          showInlineDate: true,
          isLastInGroup: i === visible.length - 1,
        });
      }
      return rows;
    }

    const map = new Map<string, Transaction[]>();
    for (let i = 0; i < visible.length; i += 1) {
      const tx = visible[i];
      const k = tx.date || 'unknown';
      const arr = map.get(k);
      if (arr) arr.push(tx);
      else map.set(k, [tx]);
    }

    const rows: OpsVirtualRow[] = [];
    map.forEach((items, dateIso) => {
      let dayNetInCurr = 0;
      for (let i = 0; i < items.length; i += 1) {
        const tx = items[i];
        dayNetInCurr +=
          tx.type === 'income'
            ? txAmountInCurrency(tx, displayCurrency, rates)
            : -txAmountInCurrency(tx, displayCurrency, rates);
      }
      rows.push({ kind: 'day-header', key: `day-${dateIso}`, dateIso, dayNetInCurr });
      for (let i = 0; i < items.length; i += 1) {
        rows.push({
          kind: 'tx',
          key: items[i].id,
          tx: items[i],
          showInlineDate: false,
          isLastInGroup: i === items.length - 1,
        });
      }
    });
    return rows;
  }, [isActive, visible, useFlatSortedList, lang, activeSortMode, displayCurrency, rates]);

  useLayoutEffect(() => {
    if (!isActive) return;
    let rafId = 0;
    const updateOffset = () => {
      const el = listContainerRef.current;
      if (!el || el.offsetParent === null) return;
      const top = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY));
      setListOffsetTop((prev) => (Math.abs(prev - top) > 2 ? top : prev));
    };
    updateOffset();
    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updateOffset();
      });
    };
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [isActive, visible.length, selectionMode, hasActiveSearch]);

  const estimateRowSize = useCallback(
    (index: number) => {
      const row = virtualRows[index];
      if (!row) return 68;
      if (row.kind === 'day-header' || row.kind === 'flat-header') return 44;
      const isLongTitle = (row.tx.title || '').length > 28;
      if (isLongTitle) return row.isLastInGroup ? 102 : 88;
      return row.isLastInGroup ? 82 : 66;
    },
    [virtualRows]
  );

  const rowVirtualizer = useWindowVirtualizer({
    count: isActive ? virtualRows.length : 0,
    enabled: isActive,
    getItemKey: (index) => virtualRows[index]?.key ?? index,
    estimateSize: estimateRowSize,
    measureElement: (el, _entry, instance) => {
      const idx = Number(el?.getAttribute('data-index'));
      if (!el || (el as HTMLElement).offsetParent === null) {
        return Number.isFinite(idx) ? estimateRowSize(idx) : 68;
      }
      const h = (el as HTMLElement).offsetHeight;
      if (h > 1) return h;
      const cached = Number.isFinite(idx) ? instance.measurementsCache[idx]?.size : undefined;
      return cached && cached > 1 ? cached : Number.isFinite(idx) ? estimateRowSize(idx) : 68;
    },
    overscan: 8,
    scrollMargin: listOffsetTop,
  });

  // Suppress micro-pixel scroll snaps while flick-scrolling downward; only adjust for real shifts above viewport
  rowVirtualizer.shouldAdjustScrollPositionOnItemSizeChange = (item, delta, instance) =>
    item.start < (instance.scrollOffset ?? 0) && Math.abs(delta) > 6;

  const measureRowRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!isActive || !node || node.offsetParent === null) return;
      if (node.offsetHeight <= 1) return;
      rowVirtualizer.measureElement(node);
    },
    [isActive, rowVirtualizer]
  );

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

  const expenseCats = useMemo(() => getCategoriesForType('expense', customCategories, categoryPrefs), [customCategories, categoryPrefs]);
  const incomeCats = useMemo(() => getCategoriesForType('income', customCategories, categoryPrefs), [customCategories, categoryPrefs]);

  const selectedTxList = useMemo(
    () => transactions.filter((t) => selectedIds.has(t.id)),
    [transactions, selectedIds]
  );

  const selectedCommonType: TxType | 'mixed' = useMemo(() => {
    if (selectedTxList.length === 0) return 'mixed';
    const first = selectedTxList[0].type;
    return selectedTxList.every((t) => t.type === first) ? first : 'mixed';
  }, [selectedTxList]);

  const applyBulkPatch = (patch: BulkTransactionPatch) => {
    if (!onBulkUpdateTransactions) return;
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    onBulkUpdateTransactions(ids, patch);
  };

  const handleBulkPickDate = () => {
    if (!onPickDate || !onBulkUpdateTransactions) return;
    const sampleDate = selectedTxList[0]?.date || new Date().toISOString().slice(0, 10);
    onPickDate(
      sampleDate,
      pickLang(lang, 'Date for selected', 'Дата для выбранных', 'Дата для обраних'),
      false,
      (iso) => {
        if (iso) applyBulkPatch({ date: iso });
      }
    );
  };

  return (
    <section id="view-operations" className="space-y-3">
      {selectionMode ? (
        <div className="fixed inset-x-0 top-[calc(3.95rem+env(safe-area-inset-top))] z-40 px-3 pointer-events-none">
          <div
            data-testid="ops-selection-bar"
            className="pointer-events-auto max-w-lg mx-auto app-surface px-2.5 py-2 space-y-2 border border-indigo-500/45 shadow-xl backdrop-blur-md"
          >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                data-testid="ops-selection-cancel"
                onClick={() => setSelectedIds(new Set())}
                aria-label={pickLang(lang, 'Cancel selection', 'Отменить выбор', 'Скасувати вибір')}
                className="w-8 h-8 rounded-full app-subsurface flex items-center justify-center text-muted hover:opacity-90 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <span
                data-testid="ops-selection-count"
                className="text-xs font-black tabular-nums px-2 py-1 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
              >
                {selectedIds.size}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              <button
                type="button"
                data-testid="ops-select-all-btn"
                onClick={handleToggleSelectAll}
                className="app-pill px-2.5 py-1.5 text-[11px] font-extrabold border hover:opacity-90 transition-colors cursor-pointer"
              >
                {allSelected
                  ? pickLang(lang, 'Clear all', 'Снять всё', 'Зняти все')
                  : pickLang(lang, 'Select all', 'Выбрать всё', 'Вибрати все')}
              </button>
              <button
                type="button"
                data-testid="ops-bulk-delete-btn"
                onClick={handleBulkDelete}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--radius-pill)] text-[11px] font-black bg-rose-600 text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>{pickLang(lang, 'Delete', 'Удалить', 'Видалити')}</span>
              </button>
            </div>
          </div>

          {onBulkUpdateTransactions && (
            <div
              data-testid="ops-bulk-edit-controls"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 border-t border-slate-400/20"
            >
              {/* Bulk Type */}
              <select
                data-testid="ops-bulk-type"
                aria-label={pickLang(lang, 'Change type', 'Изменить тип', 'Змінити тип')}
                value=""
                onChange={(e) => {
                  const val = e.target.value as TxType | '';
                  if (val === 'expense' || val === 'income') {
                    applyBulkPatch({ type: val });
                  }
                }}
                className="app-input w-full px-2 py-1.5 text-[11px] font-extrabold cursor-pointer truncate"
              >
                <option value="">
                  {pickLang(lang, '⇄ Type', '⇄ Тип', '⇄ Тип')}
                </option>
                <option value="expense">{dict.modalExpense}</option>
                <option value="income">{dict.modalIncome}</option>
              </select>

              {/* Bulk Category */}
              <select
                data-testid="ops-bulk-category"
                aria-label={pickLang(lang, 'Change category', 'Изменить категорию', 'Змінити категорію')}
                value=""
                onChange={(e) => {
                  const catId = e.target.value;
                  if (!catId) return;
                  const isInc = incomeCats.some((c) => c.id === catId);
                  applyBulkPatch({
                    category: catId,
                    type: isInc ? 'income' : 'expense',
                  });
                }}
                className="app-input w-full px-2 py-1.5 text-[11px] font-extrabold cursor-pointer truncate"
              >
                <option value="">
                  {pickLang(lang, '🏷 Category', '🏷 Категория', '🏷 Категорія')}
                </option>
                {selectedCommonType !== 'income' && (
                  <optgroup label={dict.filterExpense}>
                    {expenseCats.map((c) => (
                      <option key={`exp-${c.id}`} value={c.id}>
                        {getCategoryDisplayName(c.id, lang)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {selectedCommonType !== 'expense' && (
                  <optgroup label={dict.filterIncome}>
                    {incomeCats.map((c) => (
                      <option key={`inc-${c.id}`} value={c.id}>
                        {getCategoryDisplayName(c.id, lang)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {selectedCommonType === 'income' && (
                  <optgroup label={dict.filterExpense}>
                    {expenseCats.map((c) => (
                      <option key={`exp2-${c.id}`} value={c.id}>
                        {getCategoryDisplayName(c.id, lang)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {selectedCommonType === 'expense' && (
                  <optgroup label={dict.filterIncome}>
                    {incomeCats.map((c) => (
                      <option key={`inc2-${c.id}`} value={c.id}>
                        {getCategoryDisplayName(c.id, lang)}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              {/* Bulk Currency */}
              <select
                data-testid="ops-bulk-currency"
                aria-label={pickLang(lang, 'Change currency', 'Изменить валюту', 'Змінити валюту')}
                value=""
                onChange={(e) => {
                  const val = e.target.value as CurrencyCode | '';
                  if (val) applyBulkPatch({ currency: val });
                }}
                className="app-input w-full px-2 py-1.5 text-[11px] font-extrabold cursor-pointer truncate"
              >
                <option value="">
                  {pickLang(lang, '💱 Currency', '💱 Валюта', '💱 Валюта')}
                </option>
                {availableCurrencies.map((c) => (
                  <option key={c} value={c}>
                    {getCurrencySymbol(c)} {c}
                  </option>
                ))}
              </select>

              {/* Bulk Date */}
              <button
                type="button"
                data-testid="ops-bulk-date"
                onClick={handleBulkPickDate}
                disabled={!onPickDate}
                className="app-input w-full px-2 py-1.5 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer hover:border-indigo-500/60 transition-colors"
              >
                <CalendarIcon className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
                <span className="truncate">{pickLang(lang, 'Date', 'Дата', 'Дата')}</span>
              </button>
            </div>
          )}
          </div>
        </div>
      ) : (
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
                  className={`app-pill px-3 py-1.5 text-xs font-extrabold transition-colors border ${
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
          <div
            data-testid="ops-record-count"
            className="app-pill text-xs font-extrabold text-muted px-2.5 py-1 border shrink-0 tabular-nums"
          >
            {`${visible.length} ${dict.records}`}
          </div>
        </div>
      )}

      {/* Sleek Themed Operations Search Bar with Sort + Voice Input (scoped to active date range) */}
      <div
        data-testid="ops-search-bar"
        className="relative z-30 app-surface p-1.5 flex items-center gap-1.5"
      >
        <div className="app-input flex-1 flex items-center gap-2 px-2.5 py-1.5 min-w-0">
          <Search className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
          <input
            type="text"
            role="searchbox"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            data-testid="ops-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isVoiceListening
                ? pickLang(lang, 'Listening... describe it in your own words', 'Говорите своими словами...', 'Говоріть своїми словами...')
                : pickLang(
                    lang,
                    'Search or speak: "spent on car", "around 500"...',
                    'Поиск или голосом: «на машину», «около 2000»...',
                    'Пошук або голосом: «на авто», «близько 2000»...'
                  )
            }
            aria-label={pickLang(lang, 'Search transactions', 'Поиск по операциям', 'Пошук по операціях')}
            className="w-full min-w-0 bg-transparent border-0 outline-none text-xs font-bold placeholder:text-muted/75"
          />
          {hasActiveSearch && (
            <button
              type="button"
              data-testid="ops-search-clear-btn"
              onClick={() => setSearchQuery('')}
              aria-label={pickLang(lang, 'Clear search', 'Очистить поиск', 'Очистити пошук')}
              className="w-5 h-5 rounded-full app-subsurface flex items-center justify-center text-muted hover:opacity-85 shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          data-testid="ops-search-voice-btn"
          aria-pressed={isVoiceListening}
          onClick={handleToggleVoiceSearch}
          aria-label={
            isVoiceListening
              ? pickLang(lang, 'Stop voice search', 'Остановить голосовой поиск', 'Зупинити голосовий пошук')
              : pickLang(lang, 'Voice search', 'Голосовой поиск', 'Голосовий пошук')
          }
          className={`w-9 h-9 rounded-[var(--radius-input)] flex items-center justify-center shrink-0 transition-all active:scale-92 cursor-pointer border ${
            isVoiceListening
              ? 'bg-rose-600 text-white border-rose-500 shadow-md animate-pulse'
              : 'app-subsurface text-muted hover:text-indigo-500'
          }`}
        >
          {isVoiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        {visible.length > 0 && (
          <SearchSortMenu
            lang={lang}
            value={searchSort}
            onChange={setSearchSort}
            accent="indigo"
            buttonTestId="ops-search-sort-btn"
            menuTestId="ops-search-sort-menu"
          />
        )}
      </div>

      {virtualRows.length === 0 ? (
        <div className="app-surface p-8 text-center">
          <div className="text-3xl mb-2">{hasActiveSearch ? '🔎' : '🧾'}</div>
          <div className="font-black text-sm">
            {hasActiveSearch
              ? pickLang(
                  lang,
                  'No matching transactions in this period',
                  'В этом периоде ничего не найдено',
                  'У цьому періоді нічого не знайдено'
                )
              : pickLang(
                  lang,
                  'No transactions in this period',
                  'Нет операций за выбранный период',
                  'Немає операцій за обраний період'
                )}
          </div>
          <div className="text-xs text-muted mt-1 font-semibold">
            {hasActiveSearch
              ? pickLang(
                  lang,
                  `Nothing matched "${searchQuery.trim()}". Try another word or date range.`,
                  `По запросу «${searchQuery.trim()}» совпадений нет. Попробуйте другой запрос или период.`,
                  `За запитом «${searchQuery.trim()}» збігів немає. Спробуйте інший запит або період.`
                )
              : pickLang(
                  lang,
                  'Use the buttons below to add income, expenses, or voice entries.',
                  'Используйте кнопки внизу, чтобы добавить доход, расход или запись голосом.',
                  'Використовуйте кнопки внизу, щоб додати дохід, витрату або запис голосом.'
                )}
          </div>
          {hasActiveSearch && (
            <button
              type="button"
              data-testid="ops-search-reset-btn"
              onClick={() => setSearchQuery('')}
              className="mt-3 px-4 py-1.5 rounded-[var(--radius-pill)] text-xs font-black bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm cursor-pointer transition-colors"
            >
              {pickLang(lang, 'Reset search', 'Сбросить поиск', 'Скинути пошук')}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {(() => {
            const renderTxRow = (tx: Transaction, showInlineDate: boolean) => {
              const { emoji, label } = extractCategoryEmojiAndText(tx.category, lang);
              const isInc = tx.type === 'income';
              const txCurr = tx.currency || defaultCurrency;
              const sameCurr = txCurr === displayCurrency;
              const showNativePrimaryInDefaultMode =
                !sameCurr && displayCurrency === defaultCurrency;
              const isSelected = selectedIds.has(tx.id);

              const nativeSigned = `${isInc ? '+' : '−'}${formatOriginalTxAmount(tx, lang, defaultCurrency)}`;
              const convertedVal = txAmountInCurrency(tx, displayCurrency, rates);
              const convertedSigned = formatDisplayNumber(
                isInc ? convertedVal : -convertedVal,
                lang,
                displayCurrency,
                true
              );

              const primaryAmt = sameCurr || showNativePrimaryInDefaultMode
                ? nativeSigned
                : convertedSigned;
              const secondaryAmt = sameCurr
                ? null
                : showNativePrimaryInDefaultMode
                  ? `≈ ${formatDisplayNumber(convertedVal, lang, displayCurrency, false)}`
                  : formatOriginalTxAmount(tx, lang, defaultCurrency);

              const isLongTitle = (tx.title || label).length > 28;
              const compactDate = showInlineDate ? formatCompactSearchDate(tx.date, lang) : '';

              return (
                <div
                  key={tx.id}
                  data-testid="operation-row"
                  data-tx-id={tx.id}
                  data-tx-currency={txCurr}
                  data-selected={isSelected ? '1' : '0'}
                  onPointerDown={(e) => handleRowPointerDown(tx.id, e)}
                  onPointerMove={handleRowPointerMove}
                  onPointerUp={clearLongPressTimer}
                  onPointerCancel={clearLongPressTimer}
                  onPointerLeave={clearLongPressTimer}
                  onContextMenu={(e) => e.preventDefault()}
                  className={`app-subsurface px-2.5 py-2 select-none transition-colors ${
                    isLongTitle ? 'space-y-1.5' : 'flex items-start justify-between gap-2'
                  } ${isSelected ? 'ring-2 ring-indigo-500/80 !bg-indigo-500/10' : ''}`}
                >
                  {isLongTitle ? (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleRowAction(tx)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left"
                        >
                          {selectionMode && (
                            <span
                              aria-hidden="true"
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                                isSelected
                                  ? 'bg-indigo-600 border-indigo-500 text-white'
                                  : 'border-slate-400/60 bg-transparent'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                          )}
                          <span className="w-8 h-8 rounded-xl bg-indigo-500/10 flex items-center justify-center text-base shrink-0">
                            {emoji}
                          </span>
                          <span className="text-[11px] font-bold text-muted whitespace-normal break-words leading-snug">
                            {label}
                            {compactDate ? ` · ${compactDate}` : ''}
                          </span>
                        </button>

                        <div className="flex items-start gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleRowAction(tx)}
                            className="text-right"
                          >
                            <div
                              data-testid="operation-row-amount"
                              className={`font-black text-[0.82rem] sm:text-sm leading-tight tabular-nums whitespace-nowrap ${
                                isInc
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {primaryAmt}
                            </div>
                            {secondaryAmt && (
                              <div
                                data-testid="operation-row-subamount"
                                className="text-[0.58rem] sm:text-[0.62rem] font-medium text-muted opacity-70 leading-tight tabular-nums whitespace-nowrap mt-0.5"
                              >
                                {secondaryAmt}
                              </div>
                            )}
                          </button>
                          {!selectionMode && (
                            <button
                              type="button"
                              data-single-delete="1"
                              onClick={() => onDeleteTransaction(tx.id)}
                              aria-label={pickLang(lang, 'Delete transaction', 'Удалить операцию', 'Видалити операцію')}
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRowAction(tx)}
                        className="block w-full text-left"
                      >
                        <div
                          data-testid="operation-row-title"
                          className="font-extrabold text-xs sm:text-sm whitespace-normal break-words [overflow-wrap:anywhere] leading-snug"
                        >
                          {tx.title || label}
                        </div>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRowAction(tx)}
                        className="flex items-start gap-2.5 min-w-0 flex-1 text-left"
                      >
                        {selectionMode && (
                          <span
                            aria-hidden="true"
                            className={`mt-1 w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                              isSelected
                                ? 'bg-indigo-600 border-indigo-500 text-white'
                                : 'border-slate-400/60 bg-transparent'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                        )}
                        <span className="w-9 h-9 rounded-xl bg-indigo-500/10 flex items-center justify-center text-base shrink-0 mt-0.5">
                          {emoji}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div
                            data-testid="operation-row-title"
                            className="font-extrabold text-xs sm:text-sm whitespace-normal break-words [overflow-wrap:anywhere] leading-snug"
                          >
                            {tx.title || label}
                          </div>
                          <div className="text-[11px] font-semibold text-muted whitespace-normal break-words leading-snug mt-0.5">
                            {label}
                            {compactDate ? ` · ${compactDate}` : ''}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-start gap-1.5 shrink-0 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleRowAction(tx)}
                          className="text-right"
                        >
                          <div
                            data-testid="operation-row-amount"
                            className={`font-black text-[0.82rem] sm:text-sm leading-tight tabular-nums whitespace-nowrap ${
                              isInc
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {primaryAmt}
                          </div>
                          {secondaryAmt && (
                            <div
                              data-testid="operation-row-subamount"
                              className="text-[0.58rem] sm:text-[0.62rem] font-medium text-muted opacity-70 leading-tight tabular-nums whitespace-nowrap mt-0.5"
                            >
                              {secondaryAmt}
                            </div>
                          )}
                        </button>
                        {!selectionMode && (
                          <button
                            type="button"
                            data-single-delete="1"
                            onClick={() => onDeleteTransaction(tx.id)}
                            aria-label={pickLang(lang, 'Delete transaction', 'Удалить операцию', 'Видалити операцію')}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            };

            const virtualItems = rowVirtualizer.getVirtualItems();
            return (
              <div
                ref={listContainerRef}
                data-testid={useFlatSortedList ? 'ops-flat-sorted-list' : 'ops-virtual-list'}
                data-virtual-total={visible.length}
                className="relative w-full"
                style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
              >
                {virtualItems.map((vItem) => {
                  const row = virtualRows[vItem.index];
                  if (!row) return null;
                  const topPx = vItem.start - rowVirtualizer.options.scrollMargin;
                  return (
                    <div
                      key={row.key}
                      data-index={vItem.index}
                      ref={measureRowRef}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        transform: `translate3d(0, ${topPx}px, 0)`,
                        contain: 'layout style',
                      }}
                    >
                      {row.kind === 'flat-header' ? (
                        <div className="app-surface rounded-b-none border-b-0 px-3 pt-3 pb-1.5">
                          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-500/15">
                            <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-300 truncate">
                              {row.label}
                            </span>
                            <span className="text-[11px] font-bold text-muted tabular-nums shrink-0">
                              {row.count} {dict.records}
                            </span>
                          </div>
                        </div>
                      ) : row.kind === 'day-header' ? (
                        <div className="app-surface rounded-b-none border-b-0 px-3 pt-3 pb-1.5">
                          <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-500/15">
                            <span className="text-xs font-extrabold text-muted capitalize whitespace-normal break-words leading-snug min-w-0">
                              {formatDayHeader(row.dateIso)}
                            </span>
                            <span
                              className={`text-xs font-black tabular-nums shrink-0 ${
                                row.dayNetInCurr >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {formatDisplayNumber(row.dayNetInCurr, lang, displayCurrency, true)}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className={row.isLastInGroup ? 'pb-3' : ''}>
                          <div
                            className={`app-surface rounded-t-none border-t-0 px-3 ${
                              row.isLastInGroup
                                ? 'pt-0.5 pb-3'
                                : 'rounded-b-none border-b-0 py-0.5'
                            }`}
                          >
                            {renderTxRow(row.tx, row.showInlineDate)}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}
    </section>
  );
});
