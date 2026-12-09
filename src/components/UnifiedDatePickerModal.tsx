import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { hexToRgba, I18N, monthHue, pickLang } from '../data/constants';
import type { LangCode } from '../types';
import { pad2 } from '../utils/analyticsMath';

export interface CalendarGridCell {
  iso: string;
  day: number;
  inMonth: boolean;
  monthIdx: number;
}

export function buildMonthGridCells(year: number, month: number): CalendarGridCell[] {
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const cells: CalendarGridCell[] = [];
  for (let i = 0; i < 42; i++) {
    let dNum = 0;
    let mOff = 0;
    let inMonth = true;
    if (i < startOffset) {
      dNum = prevMonthDays - startOffset + i + 1;
      mOff = -1;
      inMonth = false;
    } else if (i >= startOffset + daysInMonth) {
      dNum = i - (startOffset + daysInMonth) + 1;
      mOff = 1;
      inMonth = false;
    } else {
      dNum = i - startOffset + 1;
    }
    const dt = new Date(year, month + mOff, dNum);
    const iso = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
    cells.push({ iso, day: dt.getDate(), inMonth, monthIdx: dt.getMonth() });
  }
  return cells;
}

export interface UnifiedDatePickerModalProps {
  open: boolean;
  value: string; // YYYY-MM-DD or ''
  title?: string;
  allowClear?: boolean;
  lang: LangCode;
  onSelect: (iso: string) => void;
  onClose: () => void;
}

export function formatIsoDateFriendly(iso: string, lang: LangCode, emptyLabel?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return emptyLabel || pickLang(lang, 'Select date', 'Выбрать дату', 'Обрати дату');
  }
  const [y, m, d] = iso.split('-').map(Number);
  const dict = I18N[lang] || I18N.ru;
  const mon = dict.monthsGen[m - 1] || dict.months[m - 1] || '';
  if (lang === 'en') {
    return `${mon} ${d}, ${y}`;
  }
  return `${d} ${mon} ${y}`;
}

const SLIDE_DURATION_MS = 340;
const SNAP_BACK_MS = 260;

interface DatePickerMonthPanelProps {
  panelKey: string;
  panelMonthLabel: string;
  cells: CalendarGridCell[];
  selectedIso: string;
  todayIso: string;
  onTapDay: (iso: string) => void;
}

const DatePickerMonthPanel = React.memo(function DatePickerMonthPanel({
  panelKey,
  panelMonthLabel,
  cells,
  selectedIso,
  todayIso,
  onTapDay,
}: DatePickerMonthPanelProps) {
  return (
    <div
      data-panel-month={panelMonthLabel}
      className="w-1/3 shrink-0 p-1 [contain:layout_style_paint]"
      style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
    >
      <div className="grid grid-cols-7 gap-1.5 w-full">
        {cells.map((cell) => {
          const isSelected = selectedIso === cell.iso;
          const isToday = todayIso === cell.iso;
          const cellHue = monthHue(cell.monthIdx);

          let cellClass = 'cal-day-btn w-full min-h-[2.25rem]';
          let cellStyle: React.CSSProperties | undefined;

          if (isSelected) {
            cellClass += ' cal-day-selected';
          } else if (!cell.inMonth) {
            cellClass += ' cal-day-other';
            cellStyle = {
              color: cellHue,
              backgroundColor: hexToRgba(cellHue, 0.24),
              border: `1.5px solid ${hexToRgba(cellHue, 0.9)}`,
            };
          } else {
            cellStyle = {
              color: cellHue,
              backgroundColor: hexToRgba(cellHue, 0.12),
              border: `1.5px solid ${hexToRgba(cellHue, 0.42)}`,
              boxShadow: isToday ? `0 0 0 1.5px ${cellHue}` : undefined,
            };
          }

          return (
            <button
              key={`${panelKey}-${cell.iso}`}
              type="button"
              onClick={() => onTapDay(cell.iso)}
              style={cellStyle}
              className={cellClass}
            >
              {cell.day}
            </button>
          );
        })}
      </div>
    </div>
  );
});

export function UnifiedDatePickerModal({
  open,
  value,
  title,
  allowClear = false,
  lang,
  onSelect,
  onClose,
}: UnifiedDatePickerModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  const parseInitial = (iso: string) => {
    if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      const [y, m] = iso.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
    return { year: now.getFullYear(), month: now.getMonth() };
  };

  const [viewYear, setViewYear] = useState<number>(() => parseInitial(value).year);
  const [viewMonth, setViewMonth] = useState<number>(() => parseInitial(value).month);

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
    if (!open) return;
    cancelPendingRaf();
    clearAnimTimer();
    pendingDeltaRef.current = 0;
    const init = parseInitial(value);
    setViewYear(init.year);
    setViewMonth(init.month);
    applyTrackTransformImmediate(0);
  }, [open, value, cancelPendingRaf, clearAnimTimer, applyTrackTransformImmediate]);

  // Snap track back to center panel BEFORE paint whenever the committed month updates
  useLayoutEffect(() => {
    if (!open) return;
    applyTrackTransformImmediate(0);
  }, [open, viewYear, viewMonth, applyTrackTransformImmediate]);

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

  const handleTapDay = useCallback(
    (iso: string) => {
      if (didDragRef.current) {
        didDragRef.current = false;
        return;
      }
      onSelect(iso);
      onClose();
    },
    [onSelect, onClose]
  );

  if (!open) return null;

  const commitMonthDelta = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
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

  const years: number[] = [];
  const baseY = now.getFullYear();
  for (let y = baseY - 6; y <= baseY + 6; y++) years.push(y);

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
      const panelW = viewportRef.current?.clientWidth || 320;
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

    const panelW = viewportRef.current?.clientWidth || 320;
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

  const prevM = (viewMonth + 11) % 12;
  const nextM = (viewMonth + 1) % 12;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 bg-slate-950/72"
      role="dialog"
      aria-modal="true"
      aria-label={title || dict.date}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="themed-modal-card w-full max-w-sm p-4 relative overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-black text-sm uppercase tracking-wider truncate">
            📅 {title || dict.date}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
            className="w-8 h-8 rounded-full app-subsurface flex items-center justify-center text-muted hover:opacity-80 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Month & Year controls */}
        <div className="flex items-center justify-between gap-1.5 mb-2.5">
          <button
            type="button"
            onClick={() => animateShiftMonth(-1)}
            aria-label={pickLang(lang, 'Previous month', 'Предыдущий месяц', 'Попередній місяць')}
            className="w-8 h-8 rounded-xl app-subsurface flex items-center justify-center shrink-0 hover:opacity-80"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <select
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              aria-label={pickLang(lang, 'Month', 'Месяц', 'Місяць')}
              className="app-input flex-1 min-w-0 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer"
            >
              {dict.months.map((mName, idx) => (
                <option key={mName} value={idx}>
                  {mName}
                </option>
              ))}
            </select>
            <select
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              aria-label={pickLang(lang, 'Year', 'Год', 'Рік')}
              className="app-input w-20 shrink-0 px-2 py-1.5 text-xs font-extrabold cursor-pointer"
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
            onClick={() => animateShiftMonth(1)}
            aria-label={pickLang(lang, 'Next month', 'Следующий месяц', 'Наступний місяць')}
            className="w-8 h-8 rounded-xl app-subsurface flex items-center justify-center shrink-0 hover:opacity-80"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Month Hue Legend */}
        <div className="cal-hue-legend flex items-center justify-center flex-wrap gap-3 text-[11px] font-extrabold mb-2">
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

        {/* Weekday header */}
        <div className="grid grid-cols-7 gap-1 mb-1 text-center">
          {dict.weekdaysShort.map((wd) => (
            <div key={wd} className="text-[10px] font-black uppercase tracking-wider text-muted py-0.5">
              {wd}
            </div>
          ))}
        </div>

        {/* GPU-composited 3-panel horizontal sliding month carousel (zero React re-renders during drag) */}
        <div
          ref={viewportRef}
          data-testid="datepicker-swipe-viewport"
          className="cal-swipe-zone w-full rounded-2xl overflow-hidden touch-pan-y select-none cursor-grab active:cursor-grabbing [contain:layout_paint]"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
        >
          <div
            ref={trackRef}
            data-testid="datepicker-carousel-track"
            className="flex w-[300%] will-change-transform"
            style={{
              transform: 'translate3d(-33.333333%, 0, 0)',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
            }}
          >
            {panelDates.map((panel) => (
              <DatePickerMonthPanel
                key={panel.key}
                panelKey={panel.key}
                panelMonthLabel={panel.label}
                cells={panel.cells}
                selectedIso={value}
                todayIso={todayIso}
                onTapDay={handleTapDay}
              />
            ))}
          </div>
        </div>

        {/* Quick actions */}
        <div className="flex items-center justify-between gap-2 mt-3">
          <button
            type="button"
            onClick={() => {
              onSelect(todayIso);
              onClose();
            }}
            className="btn-action-voice flex-1 py-2.5 px-3 text-xs font-black shadow-sm transition-transform active:scale-95"
          >
            ☀️ {pickLang(lang, 'Today', 'Сегодня', 'Сьогодні')}
          </button>

          {allowClear && (
            <button
              type="button"
              onClick={() => {
                onSelect('');
                onClose();
              }}
              className="py-2.5 px-3 rounded-xl text-xs font-extrabold app-subsurface text-muted hover:opacity-80"
            >
              {pickLang(lang, 'Clear', 'Очистить', 'Очистити')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
