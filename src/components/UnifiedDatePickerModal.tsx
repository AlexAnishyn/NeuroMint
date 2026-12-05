import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { hexToRgba, I18N, monthHue, pickLang } from '../data/constants';
import type { LangCode } from '../types';
import { pad2 } from '../utils/analyticsMath';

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
  const [dragDx, setDragDx] = useState(0);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const init = parseInitial(value);
    setViewYear(init.year);
    setViewMonth(init.month);
    setDragDx(0);
  }, [open, value]);

  if (!open) return null;

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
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

  const prevM = (viewMonth + 11) % 12;
  const nextM = (viewMonth + 1) % 12;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-sm"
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
            onClick={() => shiftMonth(-1)}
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
            onClick={() => shiftMonth(1)}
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

        {/* Swipeable colorful day grid matching main Calendar */}
        <div
          className="cal-swipe-zone w-full rounded-2xl p-1"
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
              const isSelected = value === cell.iso;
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
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onSelect(cell.iso);
                    onClose();
                  }}
                  style={cellStyle}
                  className={cellClass}
                >
                  {cell.day}
                </button>
              );
            })}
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
