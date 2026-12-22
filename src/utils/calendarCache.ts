import type React from 'react';
import { hexToRgba, monthHue } from '../data/constants';
import type { Transaction } from '../types';
import { pad2 } from './analyticsMath';

export interface CalendarGridCell {
  iso: string;
  day: number;
  inMonth: boolean;
  monthIdx: number;
}

export interface TxDayFlag {
  inc: boolean;
  exp: boolean;
}

const MONTH_GRID_CACHE = new Map<string, CalendarGridCell[]>();
const MAX_CACHED_MONTHS = 240;

/**
 * Builds and caches the immutable 42-cell (6-week, Monday-first) grid for a given year & 0-indexed month.
 * Re-opening the calendar or revisiting adjacent months hits O(1) memory cache with zero Date allocations.
 */
export function buildMonthGridCells(year: number, month: number): CalendarGridCell[] {
  // Normalize overflow months (e.g. month = -1 or 12) so cache keys stay canonical
  const normalized = new Date(year, month, 1);
  const normYear = normalized.getFullYear();
  const normMonth = normalized.getMonth();
  const cacheKey = `${normYear}-${normMonth}`;

  const cached = MONTH_GRID_CACHE.get(cacheKey);
  if (cached) return cached;

  const startOffset = (normalized.getDay() + 6) % 7;
  const daysInMonth = new Date(normYear, normMonth + 1, 0).getDate();
  const prevMonthDays = new Date(normYear, normMonth, 0).getDate();

  const prevDt = new Date(normYear, normMonth - 1, 1);
  const prevYear = prevDt.getFullYear();
  const prevMonthIdx = prevDt.getMonth();
  const prevPrefix = `${prevYear}-${pad2(prevMonthIdx + 1)}-`;

  const currPrefix = `${normYear}-${pad2(normMonth + 1)}-`;

  const nextDt = new Date(normYear, normMonth + 1, 1);
  const nextYear = nextDt.getFullYear();
  const nextMonthIdx = nextDt.getMonth();
  const nextPrefix = `${nextYear}-${pad2(nextMonthIdx + 1)}-`;

  const cells: CalendarGridCell[] = new Array(42);
  for (let i = 0; i < 42; i++) {
    if (i < startOffset) {
      const day = prevMonthDays - startOffset + i + 1;
      cells[i] = {
        iso: `${prevPrefix}${pad2(day)}`,
        day,
        inMonth: false,
        monthIdx: prevMonthIdx,
      };
    } else if (i >= startOffset + daysInMonth) {
      const day = i - (startOffset + daysInMonth) + 1;
      cells[i] = {
        iso: `${nextPrefix}${pad2(day)}`,
        day,
        inMonth: false,
        monthIdx: nextMonthIdx,
      };
    } else {
      const day = i - startOffset + 1;
      cells[i] = {
        iso: `${currPrefix}${pad2(day)}`,
        day,
        inMonth: true,
        monthIdx: normMonth,
      };
    }
  }

  if (MONTH_GRID_CACHE.size >= MAX_CACHED_MONTHS) {
    const oldestKey = MONTH_GRID_CACHE.keys().next().value;
    if (oldestKey !== undefined) MONTH_GRID_CACHE.delete(oldestKey);
  }
  MONTH_GRID_CACHE.set(cacheKey, cells);
  return cells;
}

interface MonthStyleSet {
  inMonth: Readonly<React.CSSProperties>;
  inMonthToday: Readonly<React.CSSProperties>;
  otherMonth: Readonly<React.CSSProperties>;
}

const MONTH_STYLE_TABLE: MonthStyleSet[] = Array.from({ length: 12 }, (_, mIdx) => {
  const cellHue = monthHue(mIdx);
  const bgIn = hexToRgba(cellHue, 0.12);
  const borderIn = `1.5px solid ${hexToRgba(cellHue, 0.42)}`;
  return {
    inMonth: Object.freeze({
      color: cellHue,
      backgroundColor: bgIn,
      border: borderIn,
    }),
    inMonthToday: Object.freeze({
      color: cellHue,
      backgroundColor: bgIn,
      border: borderIn,
      boxShadow: `0 0 0 1.5px ${cellHue}`,
    }),
    otherMonth: Object.freeze({
      color: cellHue,
      backgroundColor: hexToRgba(cellHue, 0.24),
      border: `1.5px solid ${hexToRgba(cellHue, 0.9)}`,
    }),
  };
});

/**
 * Returns a pre-allocated, frozen style object for a calendar day cell.
 * Eliminates 250+ hexToRgba() calls and 126 inline object allocations per calendar render.
 */
export function getMonthDayStyle(
  monthIdx: number,
  inMonth: boolean,
  isToday: boolean
): React.CSSProperties {
  const entry = MONTH_STYLE_TABLE[((monthIdx % 12) + 12) % 12];
  if (!inMonth) return entry.otherMonth;
  return isToday ? entry.inMonthToday : entry.inMonth;
}

const TX_DAY_FLAGS_CACHE = new WeakMap<Transaction[], Map<string, TxDayFlag>>();

/**
 * WeakMap-cached daily income/expense dot lookup.
 * Opening the calendar repeatedly without modifying transactions is O(1).
 */
export function getTxDayFlagsCached(transactions: Transaction[]): Map<string, TxDayFlag> {
  const cached = TX_DAY_FLAGS_CACHE.get(transactions);
  if (cached) return cached;

  const map = new Map<string, TxDayFlag>();
  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    const d = tx.date;
    if (!d) continue;
    let cur = map.get(d);
    if (!cur) {
      cur = { inc: false, exp: false };
      map.set(d, cur);
    }
    if (tx.type === 'income') cur.inc = true;
    else cur.exp = true;
  }

  TX_DAY_FLAGS_CACHE.set(transactions, map);
  return map;
}

export interface YearBounds {
  minYear: number | null;
  maxYear: number | null;
}

const RECORD_YEAR_BOUNDS_CACHE = new WeakMap<readonly { date?: string }[], YearBounds>();

/**
 * WeakMap-cached min/max year across any dated records (transactions, utilities)
 * so the calendar dropdown automatically includes pre-2017 imported history in O(1) on repeat opens.
 */
export function getDatedRecordYearBoundsCached(
  records: readonly { date?: string }[]
): YearBounds {
  const cached = RECORD_YEAR_BOUNDS_CACHE.get(records);
  if (cached) return cached;

  let minYear: number | null = null;
  let maxYear: number | null = null;
  for (let i = 0; i < records.length; i++) {
    const d = records[i].date;
    if (!d || d.length < 4) continue;
    const yr = parseInt(d.slice(0, 4), 10);
    if (!Number.isFinite(yr) || yr < 1970 || yr > 2100) continue;
    if (minYear === null || yr < minYear) minYear = yr;
    if (maxYear === null || yr > maxYear) maxYear = yr;
  }

  const bounds: YearBounds = { minYear, maxYear };
  RECORD_YEAR_BOUNDS_CACHE.set(records, bounds);
  return bounds;
}

/**
 * WeakMap-cached min/max year across all transactions.
 */
export function getTransactionYearBoundsCached(transactions: Transaction[]): YearBounds {
  return getDatedRecordYearBoundsCached(transactions);
}

const DEFAULT_MIN_SELECTABLE_YEAR = 2017;
const DEFAULT_MAX_SELECTABLE_YEAR = 2040;

/**
 * Builds an ascending list of selectable calendar years starting from 2017 by default
 * up through at least 2040 (or currentYear + 6), expanding automatically earlier or later
 * whenever extraYears (e.g. loaded transactions/utilities or active viewYear) fall outside.
 */
export function buildSelectableYears(
  currentYear: number,
  extraYears: Array<number | null | undefined> = []
): number[] {
  let minY = Math.min(DEFAULT_MIN_SELECTABLE_YEAR, currentYear);
  let maxY = Math.max(DEFAULT_MAX_SELECTABLE_YEAR, currentYear + 6);

  for (let i = 0; i < extraYears.length; i++) {
    const yr = extraYears[i];
    if (typeof yr !== 'number' || !Number.isFinite(yr) || yr < 1970 || yr > 2100) continue;
    if (yr < minY) minY = yr;
    if (yr > maxY) maxY = yr;
  }

  const out: number[] = [];
  for (let y = minY; y <= maxY; y++) out.push(y);
  return out;
}
