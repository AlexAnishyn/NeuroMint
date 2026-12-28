import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { I18N, monthHue, pickLang } from '../data/constants';
import type { LangCode, Transaction, UtilityRecord } from '../types';
import { pad2 } from '../utils/analyticsMath';
import {
  buildMonthGridCells,
  buildSelectableYears,
  getDatedRecordYearBoundsCached,
  getMonthDayStyle,
  getTransactionYearBoundsCached,
  getTxDayFlagsCached,
  type CalendarGridCell,
  type TxDayFlag,
} from '../utils/calendarCache';
import { formatIsoDateFriendly } from './UnifiedDatePickerModal';

export interface CalendarModalProps {
  open: boolean;
  lang: LangCode;
  activeYear: number;
  activeMonth: number;
  activeRangeStart: string | null;
  activeRangeEnd: string | null;
  isAllTime: boolean;
  transactions: Transaction[];
  utilities?: UtilityRecord[];
  onApplyMonth: (year: number, month: number) => void;
  onApplyRange: (startIso: string, endIso: string) => void;
  onApplyAllTime: () => void;
  onClose: () => void;
}

const SLIDE_DURATION_MS = 340;
const SNAP_BACK_MS = 260;

interface CalendarMonthPanelProps {
  panelKey: string;
  panelMonthLabel: string;
  panelIdx: number;
  cells: CalendarGridCell[];
  activeRangeStart: string | null;
  activeRangeEnd: string | null;
  todayIso: string;
  txDayFlags: Map<string, TxDayFlag>;
  onTapDay: (iso: string) => void;
}

const CalendarMonthPanel = React.memo(function CalendarMonthPanel({
  panelKey,
  panelMonthLabel,
  panelIdx,
  cells,
  activeRangeStart,
  activeRangeEnd,
  todayIso,
  txDayFlags,
  onTapDay,
}: CalendarMonthPanelProps) {
  const effEnd = activeRangeEnd || activeRangeStart;
  const handleGridClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-cal-day]');
      const iso = btn?.dataset.calDay;
      if (iso) onTapDay(iso);
    },
    [onTapDay]
  );

  return (
    <div
      data-testid={panelIdx === 1 ? 'cal-panel-current' : panelIdx === 0 ? 'cal-panel-prev' : 'cal-panel-next'}
      data-panel-month={panelMonthLabel}
      className="w-1/3 shrink-0 p-1 relative [contain:layout_style_paint]"
    >
      <div className="grid grid-cols-7 gap-1.5 w-full" onClick={handleGridClick}>
        {cells.map((cell) => {
          const isSelected = activeRangeStart === cell.iso || effEnd === cell.iso;
          const inRange = Boolean(
            activeRangeStart && effEnd && cell.iso > activeRangeStart && cell.iso < effEnd
          );
          const isToday = cell.iso === todayIso;
          const flags = txDayFlags.get(cell.iso);

          let cellClass = 'cal-day-btn w-full min-h-[2.35rem] relative pb-1';
          let cellStyle: React.CSSProperties | undefined;

          if (isSelected) {
            cellClass += ' cal-day-selected';
          } else if (inRange) {
            cellClass += ' cal-day-in-range';
          } else {
            if (!cell.inMonth) cellClass += ' cal-day-other';
            cellStyle = getMonthDayStyle(cell.monthIdx, cell.inMonth, isToday);
          }

          return (
            <button
              key={`${panelKey}-${cell.iso}`}
              type="button"
              data-cal-day={cell.iso}
              data-cal-iso={panelIdx === 1 ? cell.iso : undefined}
              style={cellStyle}
              className={cellClass}
            >
              <span className="leading-none">{cell.day}</span>
              {flags && (flags.inc || flags.exp) && (
                <span
                  className="absolute bottom-[3px] left-1/2 -translate-x-1/2 flex items-center gap-[3px] pointer-events-none"
                  aria-hidden="true"
                >
                  {flags.inc && (
                    <span
                      data-testid={panelIdx === 1 ? 'cal-dot-income' : undefined}
                      className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                    />
                  )}
                  {flags.exp && (
                    <span
                      data-testid={panelIdx === 1 ? 'cal-dot-expense' : undefined}
                      className="w-1.5 h-1.5 rounded-full bg-rose-500"
                    />
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});

export const CalendarModal = React.memo(function CalendarModal({
  open,
  lang,
  activeYear,
  activeMonth,
  activeRangeStart,
  activeRangeEnd,
  isAllTime,
  transactions,
  utilities,
  onApplyMonth,
  onApplyRange,
  onApplyAllTime,
  onClose,
}: CalendarModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const todayMeta = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const d = now.getDate();
    const prevMo = new Date(y, m - 1, 1);
    return {
      year: y,
      month: m,
      todayIso: `${y}-${pad2(m + 1)}-${pad2(d)}`,
      prevMonthYear: prevMo.getFullYear(),
      prevMonthIdx: prevMo.getMonth(),
    };
  }, []);
  const { todayIso } = todayMeta;

  const [viewYear, setViewYear] = useState(activeYear);
  const [viewMonth, setViewMonth] = useState(activeMonth);
  const [pickingBound, setPickingBound] = useState<'start' | 'end' | null>(null);
  const [rangePickStep, setRangePickStep] = useState<'first' | 'second'>('first');
  const [sidePanelsReady, setSidePanelsReady] = useState(false);

  const txYearBounds = useMemo(() => getTransactionYearBoundsCached(transactions), [transactions]);
  const utilYearBounds = useMemo(
    () => (utilities ? getDatedRecordYearBoundsCached(utilities) : { minYear: null, maxYear: null }),
    [utilities]
  );
  const years = useMemo(
    () =>
      buildSelectableYears(todayMeta.year, [
        viewYear,
        activeYear,
        txYearBounds.minYear,
        txYearBounds.maxYear,
        utilYearBounds.minYear,
        utilYearBounds.maxYear,
      ]),
    [
      todayMeta.year,
      viewYear,
      activeYear,
      txYearBounds.minYear,
      txYearBounds.maxYear,
      utilYearBounds.minYear,
      utilYearBounds.maxYear,
    ]
  );

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    lastDx: number;
    lockedAxis: 'x' | 'y' | null;
  } | null>(null);
  const didDragRef = useRef(false);
  const animTimerRef = useRef<number | null>(null);
  const pendingDeltaRef = useRef<number>(0);

  const cancelPendingRaf = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const clearAnimTimer = useCallback(() => {
    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
  }, []);

  const applyTrackTransformImmediate = useCallback((dxPx: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.style.transition = 'none';
    el.style.transform =
      dxPx === 0
        ? 'translate3d(-33.333333%, 0, 0)'
        : `translate3d(calc(-33.333333% + ${dxPx.toFixed(1)}px), 0, 0)`;
  }, []);

  useEffect(() => {
    return () => {
      cancelPendingRaf();
      clearAnimTimer();
    };
  }, [cancelPendingRaf, clearAnimTimer]);

  useEffect(() => {
    if (!open) {
      setSidePanelsReady(false);
      return;
    }
    cancelPendingRaf();
    clearAnimTimer();
    pendingDeltaRef.current = 0;
    setViewYear((y) => (y === activeYear ? y : activeYear));
    setViewMonth((m) => (m === activeMonth ? m : activeMonth));
    setPickingBound((b) => (b === null ? b : null));
    setRangePickStep((s) => (s === 'first' ? s : 'first'));
    const frameId = window.requestAnimationFrame(() => {
      setSidePanelsReady(true);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [open, activeYear, activeMonth, cancelPendingRaf, clearAnimTimer]);

  // Snap carousel track cleanly to center slot BEFORE browser paints new month cells
  useLayoutEffect(() => {
    if (!open) return;
    applyTrackTransformImmediate(0);
  }, [open, viewYear, viewMonth, applyTrackTransformImmediate]);

  // WeakMap-cached daily green/red dot lookup (O(1) when re-opening calendar; skipped while closed)
  const txDayFlags = useMemo(
    () => (open ? getTxDayFlagsCached(transactions) : new Map<string, TxDayFlag>()),
    [open, transactions]
  );

  // Render [prevMonth, currentMonth, nextMonth] side by side for continuous 60fps GPU slide
  const panelDates = useMemo(() => {
    const prev = new Date(viewYear, viewMonth - 1, 1);
    const curr = new Date(viewYear, viewMonth, 1);
    const next = new Date(viewYear, viewMonth + 1, 1);
    return [prev, curr, next].map((dt) => ({
      year: dt.getFullYear(),
      month: dt.getMonth(),
      key: `${dt.getFullYear()}-${dt.getMonth()}`,
      label: `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}`,
      cells: buildMonthGridCells(dt.getFullYear(), dt.getMonth()),
    }));
  }, [viewYear, viewMonth]);

  const handleDayTap = useCallback(
    (iso: string) => {
      if (didDragRef.current) {
        didDragRef.current = false;
        return;
      }
      if (pickingBound === 'start') {
        const nextEnd = activeRangeEnd && activeRangeEnd >= iso ? activeRangeEnd : iso;
        onApplyRange(iso, nextEnd);
        setPickingBound('end');
        setRangePickStep('first');
        return;
      }
      if (pickingBound === 'end') {
        const nextStart = activeRangeStart && activeRangeStart <= iso ? activeRangeStart : iso;
        onApplyRange(nextStart, iso);
        setPickingBound(null);
        setRangePickStep('first');
        return;
      }

      if (rangePickStep === 'first' || !activeRangeStart) {
        onApplyRange(iso, iso);
        setRangePickStep('second');
      } else {
        if (iso < activeRangeStart) {
          onApplyRange(iso, activeRangeStart);
        } else {
          onApplyRange(activeRangeStart, iso);
        }
        setRangePickStep('first');
      }
    },
    [pickingBound, activeRangeEnd, activeRangeStart, rangePickStep, onApplyRange]
  );

  if (!open) return null;

  const commitMonthDelta = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    onApplyMonth(dt.getFullYear(), dt.getMonth());
  };

  const animateShiftMonth = (delta: -1 | 1) => {
    cancelPendingRaf();
    if (pendingDeltaRef.current !== 0) {
      clearAnimTimer();
      const prevDelta = pendingDeltaRef.current;
      pendingDeltaRef.current = 0;
      applyTrackTransformImmediate(0);
      commitMonthDelta(prevDelta);
      return;
    }
    const el = trackRef.current;
    if (!el) {
      commitMonthDelta(delta);
      return;
    }
    pendingDeltaRef.current = delta;
    el.style.transition = `transform ${SLIDE_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
    el.style.transform = delta === 1 ? 'translate3d(-66.666667%, 0, 0)' : 'translate3d(0%, 0, 0)';
    clearAnimTimer();
    animTimerRef.current = window.setTimeout(() => {
      const d = pendingDeltaRef.current;
      pendingDeltaRef.current = 0;
      animTimerRef.current = null;
      if (d !== 0) commitMonthDelta(d);
    }, SLIDE_DURATION_MS + 16);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (pendingDeltaRef.current !== 0) return;
    didDragRef.current = false;
    cancelPendingRaf();
    if (trackRef.current) {
      trackRef.current.style.transition = 'none';
    }
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      lastDx: 0,
      lockedAxis: null,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.lockedAxis) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dx) >= Math.abs(dy)) {
        st.lockedAxis = 'x';
        didDragRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      } else {
        st.lockedAxis = 'y';
        return;
      }
    }
    if (st.lockedAxis === 'x') {
      const panelW = viewportRef.current?.clientWidth || 340;
      const clamped = Math.max(-panelW * 0.98, Math.min(panelW * 0.98, dx));
      st.lastDx = clamped;
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          if (dragRef.current) {
            applyTrackTransformImmediate(dragRef.current.lastDx);
          }
        });
      }
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    dragRef.current = null;
    cancelPendingRaf();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (st.lockedAxis !== 'x') return;

    const panelW = viewportRef.current?.clientWidth || 340;
    const elapsed = Math.max(16, performance.now() - st.startTime);
    const velocity = st.lastDx / elapsed;
    const threshold = Math.max(40, panelW * 0.16);

    if (st.lastDx <= -threshold || (velocity < -0.28 && st.lastDx < -20)) {
      animateShiftMonth(1);
    } else if (st.lastDx >= threshold || (velocity > 0.28 && st.lastDx > 20)) {
      animateShiftMonth(-1);
    } else {
      const el = trackRef.current;
      if (el) {
        el.style.transition = `transform ${SNAP_BACK_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
        el.style.transform = 'translate3d(-33.333333%, 0, 0)';
      }
      clearAnimTimer();
      animTimerRef.current = window.setTimeout(() => {
        animTimerRef.current = null;
        applyTrackTransformImmediate(0);
      }, SNAP_BACK_MS + 16);
    }
  };

  // Determine active preset highlight
  const activePreset = isAllTime
    ? 'allTime'
    : activeRangeStart === todayIso && activeRangeEnd === todayIso
      ? 'today'
      : activeRangeStart === `${todayMeta.year}-01-01` &&
          activeRangeEnd === `${todayMeta.year}-12-31`
        ? 'thisYear'
        : !activeRangeStart && activeYear === todayMeta.year && activeMonth === todayMeta.month
          ? 'thisMonth'
          : !activeRangeStart &&
              activeYear === todayMeta.prevMonthYear &&
              activeMonth === todayMeta.prevMonthIdx
            ? 'lastMonth'
            : null;

  const prevM = (viewMonth + 11) % 12;
  const nextM = (viewMonth + 1) % 12;

  return (
    <div
      id="calendar-modal"
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 bg-slate-950/72"
      role="dialog"
      aria-modal="true"
      aria-label={dict.calTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="themed-modal-card w-full max-w-md max-h-[92vh] overflow-y-auto overscroll-contain p-4 relative shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-black text-sm uppercase tracking-wider truncate">
            {dict.calTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
            className="w-8 h-8 rounded-full app-subsurface flex items-center justify-center text-muted hover:opacity-80 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Original 2-column Quick Presets with Emojis */}
        <div className="grid grid-cols-2 gap-1.5 mb-3">
          <button
            type="button"
            onClick={() => {
              setViewYear(todayMeta.year);
              setViewMonth(todayMeta.month);
              onApplyRange(todayIso, todayIso);
            }}
            className={`cal-preset-btn font-extrabold text-center transition-all ${
              activePreset === 'today' ? 'active' : 'hover:opacity-90'
            }`}
          >
            ☀️ {pickLang(lang, 'Today', 'Сегодня', 'Сьогодні')}
          </button>
          <button
            type="button"
            onClick={() => {
              setViewYear(todayMeta.year);
              setViewMonth(todayMeta.month);
              onApplyMonth(todayMeta.year, todayMeta.month);
            }}
            className={`cal-preset-btn font-extrabold text-center transition-all ${
              activePreset === 'thisMonth' ? 'active' : 'hover:opacity-90'
            }`}
          >
            🌿 {pickLang(lang, 'This month', 'Этот месяц', 'Цей місяць')}
          </button>
          <button
            type="button"
            onClick={() => {
              setViewYear(todayMeta.prevMonthYear);
              setViewMonth(todayMeta.prevMonthIdx);
              onApplyMonth(todayMeta.prevMonthYear, todayMeta.prevMonthIdx);
            }}
            className={`cal-preset-btn font-extrabold text-center transition-all ${
              activePreset === 'lastMonth' ? 'active' : 'hover:opacity-90'
            }`}
          >
            🍂 {pickLang(lang, 'Last month', 'Прошлый месяц', 'Минулий місяць')}
          </button>
          <button
            type="button"
            onClick={() => {
              setViewYear(todayMeta.year);
              setViewMonth(todayMeta.month);
              onApplyRange(`${todayMeta.year}-01-01`, `${todayMeta.year}-12-31`);
            }}
            className={`cal-preset-btn font-extrabold text-center transition-all ${
              activePreset === 'thisYear' ? 'active' : 'hover:opacity-90'
            }`}
          >
            💎 {pickLang(lang, 'This year', 'Этот год', 'Цей рік')}
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyAllTime();
            }}
            className={`cal-preset-btn font-extrabold text-center col-span-2 transition-all ${
              activePreset === 'allTime' ? 'active' : 'hover:opacity-90'
            }`}
          >
            🌌 {pickLang(lang, 'All time', 'Всё время', 'Весь час')}
          </button>
        </div>

        {/* Month & Year Selectors with Quick Shift Arrows */}
        <div className="flex items-center gap-1.5 mb-2.5">
          <button
            type="button"
            data-testid="cal-prev-month-btn"
            onClick={() => animateShiftMonth(-1)}
            aria-label={pickLang(lang, 'Previous month', 'Предыдущий месяц', 'Попередній місяць')}
            className="w-8 h-8 rounded-xl app-subsurface flex items-center justify-center shrink-0 hover:opacity-80"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="grid grid-cols-2 gap-1.5 flex-1 min-w-0">
            <select
              data-testid="cal-month-select"
              value={viewMonth}
              onChange={(e) => {
                const m = Number(e.target.value);
                setViewMonth(m);
                onApplyMonth(viewYear, m);
              }}
              aria-label={pickLang(lang, 'Month', 'Месяц', 'Місяць')}
              className="app-input w-full px-2.5 py-1.5 text-xs font-extrabold cursor-pointer"
            >
              {dict.months.map((mName, idx) => (
                <option key={mName} value={idx}>
                  {mName}
                </option>
              ))}
            </select>
            <select
              data-testid="cal-year-select"
              value={viewYear}
              onChange={(e) => {
                const y = Number(e.target.value);
                setViewYear(y);
                onApplyMonth(y, viewMonth);
              }}
              aria-label={pickLang(lang, 'Year', 'Год', 'Рік')}
              className="app-input w-full px-2.5 py-1.5 text-xs font-extrabold cursor-pointer"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            data-testid="cal-next-month-btn"
            onClick={() => animateShiftMonth(1)}
            aria-label={pickLang(lang, 'Next month', 'Следующий месяц', 'Наступний місяць')}
            className="w-8 h-8 rounded-xl app-subsurface flex items-center justify-center shrink-0 hover:opacity-80"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Styled From / To Range Buttons */}
        <div className="grid grid-cols-2 gap-2 mb-2.5">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wide text-muted mb-1 px-0.5">
              {dict.calFrom}
            </div>
            <button
              type="button"
              onClick={() => {
                setPickingBound(pickingBound === 'start' ? null : 'start');
                if (activeRangeStart) {
                  const [y, m] = activeRangeStart.split('-').map(Number);
                  setViewYear(y);
                  setViewMonth(m - 1);
                }
              }}
              className={`nm-date-trigger ${
                pickingBound === 'start' ? 'ring-2 ring-indigo-500 border-indigo-500' : ''
              }`}
            >
              <span className="truncate">
                {formatIsoDateFriendly(
                  activeRangeStart || '',
                  lang,
                  pickLang(lang, 'Start date', 'Начало', 'Початок')
                )}
              </span>
              <CalendarIcon className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
            </button>
          </div>
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wide text-muted mb-1 px-0.5">
              {dict.calTo}
            </div>
            <button
              type="button"
              onClick={() => {
                setPickingBound(pickingBound === 'end' ? null : 'end');
                if (activeRangeEnd) {
                  const [y, m] = activeRangeEnd.split('-').map(Number);
                  setViewYear(y);
                  setViewMonth(m - 1);
                }
              }}
              className={`nm-date-trigger ${
                pickingBound === 'end' ? 'ring-2 ring-indigo-500 border-indigo-500' : ''
              }`}
            >
              <span className="truncate">
                {formatIsoDateFriendly(
                  activeRangeEnd || activeRangeStart || '',
                  lang,
                  pickLang(lang, 'End date', 'Конец', 'Кінець')
                )}
              </span>
              <CalendarIcon className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
            </button>
          </div>
        </div>

        {/* Original 3-Month Color Hue Legend */}
        <div
          id="cal-hue-legend"
          data-testid="cal-hue-legend"
          className="cal-hue-legend flex items-center justify-center flex-wrap gap-3 text-[11px] font-extrabold mb-2"
        >
          {[prevM, viewMonth, nextM].map((mIdx) => {
            const cHue = monthHue(mIdx);
            return (
              <span key={mIdx} style={{ color: cHue }}>
                <i
                  style={{
                    background: cHue,
                    width: '9px',
                    height: '9px',
                    borderRadius: '999px',
                    display: 'inline-block',
                  }}
                />
                {dict.months[mIdx]}
              </span>
            );
          })}
        </div>

        {/* Weekday Header */}
        <div className="grid grid-cols-7 gap-1 mb-1 text-center">
          {dict.weekdaysShort.map((wd) => (
            <div key={wd} className="text-[10px] font-black uppercase tracking-wider text-muted py-0.5">
              {wd}
            </div>
          ))}
        </div>

        {/* GPU-composited 3-Panel Horizontal Sliding Month Carousel (Zero React Re-renders During Drag) */}
        <div
          ref={viewportRef}
          data-testid="cal-swipe-viewport"
          className="cal-swipe-zone w-full rounded-2xl overflow-hidden mb-3 touch-pan-y select-none cursor-grab active:cursor-grabbing [contain:layout_paint]"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
        >
          <div
            ref={trackRef}
            data-testid="cal-carousel-track"
            className="flex w-[300%] will-change-transform"
            style={{
              transform: 'translate3d(-33.333333%, 0, 0)',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
            }}
          >
            {panelDates.map((panel, panelIdx) =>
              panelIdx === 1 || sidePanelsReady ? (
                <CalendarMonthPanel
                  key={panel.key}
                  panelKey={panel.key}
                  panelMonthLabel={panel.label}
                  panelIdx={panelIdx}
                  cells={panel.cells}
                  activeRangeStart={activeRangeStart}
                  activeRangeEnd={activeRangeEnd}
                  todayIso={todayIso}
                  txDayFlags={txDayFlags}
                  onTapDay={handleDayTap}
                />
              ) : (
                <div key={panel.key} className="w-1/3 shrink-0 p-1" aria-hidden="true" />
              )
            )}
          </div>
        </div>

        {/* Single Full-Width "Готово" Button */}
        <button
          type="button"
          onClick={onClose}
          className="btn-action-voice w-full py-3 font-black text-sm shadow-lg transition-transform active:scale-[0.98]"
        >
          {pickLang(lang, 'Done', 'Готово', 'Готово')}
        </button>
      </div>
    </div>
  );
});
