import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { hexToRgba, I18N, monthHue, pickLang } from '../data/constants';
import type { LangCode, Transaction } from '../types';
import { pad2 } from '../utils/analyticsMath';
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
  onApplyMonth: (year: number, month: number) => void;
  onApplyRange: (startIso: string, endIso: string) => void;
  onApplyAllTime: () => void;
  onClose: () => void;
}

export function CalendarModal({
  open,
  lang,
  activeYear,
  activeMonth,
  activeRangeStart,
  activeRangeEnd,
  isAllTime,
  transactions,
  onApplyMonth,
  onApplyRange,
  onApplyAllTime,
  onClose,
}: CalendarModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  const [viewYear, setViewYear] = useState(activeYear);
  const [viewMonth, setViewMonth] = useState(activeMonth);
  const [pickingBound, setPickingBound] = useState<'start' | 'end' | null>(null);
  const [rangePickStep, setRangePickStep] = useState<'first' | 'second'>('first');
  const [dragDx, setDragDx] = useState(0);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    setViewYear(activeYear);
    setViewMonth(activeMonth);
    setPickingBound(null);
    setRangePickStep('first');
    setDragDx(0);
  }, [open, activeYear, activeMonth]);

  // Track green dot (income) & red dot (expense) per day
  const txDayFlags = useMemo(() => {
    const map = new Map<string, { inc: boolean; exp: boolean }>();
    transactions.forEach((tx) => {
      if (!tx.date) return;
      const cur = map.get(tx.date) || { inc: false, exp: false };
      if (tx.type === 'income') cur.inc = true;
      else cur.exp = true;
      map.set(tx.date, cur);
    });
    return map;
  }, [transactions]);

  if (!open) return null;

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    onApplyMonth(dt.getFullYear(), dt.getMonth());
  };

  const handleDayTap = (iso: string) => {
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
  };

  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

  const cells: Array<{ iso: string; day: number; inMonth: boolean; monthIdx: number }> = [];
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
    const dt = new Date(viewYear, viewMonth + mOff, dNum);
    const iso = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
    cells.push({ iso, day: dt.getDate(), inMonth, monthIdx: dt.getMonth() });
  }

  const years: number[] = [];
  const baseY = now.getFullYear();
  for (let y = baseY - 6; y <= baseY + 6; y++) years.push(y);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartRef.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
      setDragDx(Math.max(-90, Math.min(90, dx)));
    }
  };
  const onPointerUp = () => {
    if (dragDx <= -42) shiftMonth(1);
    else if (dragDx >= 42) shiftMonth(-1);
    dragStartRef.current = null;
    setDragDx(0);
  };

  // Determine active preset highlight
  const prevMoDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const activePreset = isAllTime
    ? 'allTime'
    : activeRangeStart === todayIso && activeRangeEnd === todayIso
      ? 'today'
      : activeRangeStart === `${now.getFullYear()}-01-01` &&
          activeRangeEnd === `${now.getFullYear()}-12-31`
        ? 'thisYear'
        : !activeRangeStart && activeYear === now.getFullYear() && activeMonth === now.getMonth()
          ? 'thisMonth'
          : !activeRangeStart &&
              activeYear === prevMoDate.getFullYear() &&
              activeMonth === prevMoDate.getMonth()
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
              setViewYear(now.getFullYear());
              setViewMonth(now.getMonth());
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
              setViewYear(now.getFullYear());
              setViewMonth(now.getMonth());
              onApplyMonth(now.getFullYear(), now.getMonth());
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
              setViewYear(prevMoDate.getFullYear());
              setViewMonth(prevMoDate.getMonth());
              onApplyMonth(prevMoDate.getFullYear(), prevMoDate.getMonth());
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
              setViewYear(now.getFullYear());
              setViewMonth(now.getMonth());
              onApplyRange(`${now.getFullYear()}-01-01`, `${now.getFullYear()}-12-31`);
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
            onClick={() => shiftMonth(-1)}
            aria-label={pickLang(lang, 'Previous month', 'Предыдущий месяц', 'Попередній місяць')}
            className="w-8 h-8 rounded-xl app-subsurface flex items-center justify-center shrink-0 hover:opacity-80"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="grid grid-cols-2 gap-1.5 flex-1 min-w-0">
            <select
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
            onClick={() => shiftMonth(1)}
            aria-label={pickLang(lang, 'Next month', 'Следующий месяц', 'Наступний місяць')}
            className="w-8 h-8 rounded-xl app-subsurface flex items-center justify-center shrink-0 hover:opacity-80"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Styled From / To Range Buttons (Zero native input[type="date"]) */}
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

        {/* Swipeable Colorful 42-Day Grid (Original MONTH_HUES + Green/Red Data Dots) */}
        <div
          className="cal-swipe-zone w-full rounded-2xl p-1 mb-3"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div
            className="grid grid-cols-7 gap-1.5 w-full transition-transform duration-150"
            style={{ transform: dragDx ? `translateX(${dragDx * 0.35}px)` : undefined }}
          >
            {cells.map((cell) => {
              const effEnd = activeRangeEnd || activeRangeStart;
              const isSelected = activeRangeStart === cell.iso || effEnd === cell.iso;
              const inRange = Boolean(
                activeRangeStart && effEnd && cell.iso > activeRangeStart && cell.iso < effEnd
              );
              const isToday = cell.iso === todayIso;
              const flags = txDayFlags.get(cell.iso);
              const cellHue = monthHue(cell.monthIdx);

              let cellClass = 'cal-day-btn w-full min-h-[2.35rem] relative pb-1';
              let cellStyle: React.CSSProperties | undefined;

              if (isSelected) {
                cellClass += ' cal-day-selected';
              } else if (inRange) {
                cellClass += ' cal-day-in-range';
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
                  key={cell.iso}
                  type="button"
                  data-cal-iso={cell.iso}
                  onClick={() => handleDayTap(cell.iso)}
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
                          data-testid="cal-dot-income"
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: '#10b981' }}
                        />
                      )}
                      {flags.exp && (
                        <span
                          data-testid="cal-dot-expense"
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: '#f43f5e' }}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Single Full-Width "Готово" Button (Original Layout) */}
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
}
