import { I18N, pickLang } from '../data/constants';
import type { LangCode } from '../types';

export type SearchSortMode =
  | 'date_desc'
  | 'date_asc'
  | 'amount_desc'
  | 'amount_asc'
  | 'title_asc';

export const DEFAULT_SEARCH_SORT: SearchSortMode = 'date_desc';

export interface SearchSortOption {
  id: SearchSortMode;
  label: string;
  shortLabel: string;
}

export function isDateGroupedSort(mode: SearchSortMode): boolean {
  return mode === 'date_desc' || mode === 'date_asc';
}

export function getSearchSortOptions(lang: LangCode): SearchSortOption[] {
  return [
    {
      id: 'date_desc',
      label: pickLang(lang, 'Newest first', 'Сначала новые', 'Спочатку нові'),
      shortLabel: pickLang(lang, 'Date ↓', 'Дата ↓', 'Дата ↓'),
    },
    {
      id: 'date_asc',
      label: pickLang(lang, 'Oldest first', 'Сначала старые', 'Спочатку старі'),
      shortLabel: pickLang(lang, 'Date ↑', 'Дата ↑', 'Дата ↑'),
    },
    {
      id: 'amount_desc',
      label: pickLang(lang, 'Amount: high to low', 'Сумма: больше → меньше', 'Сума: більше → менше'),
      shortLabel: pickLang(lang, 'Sum ↓', 'Сумма ↓', 'Сума ↓'),
    },
    {
      id: 'amount_asc',
      label: pickLang(lang, 'Amount: low to high', 'Сумма: меньше → больше', 'Сума: менше → більше'),
      shortLabel: pickLang(lang, 'Sum ↑', 'Сумма ↑', 'Сума ↑'),
    },
    {
      id: 'title_asc',
      label: pickLang(lang, 'Name: A → Z', 'Название: А → Я', 'Назва: А → Я'),
      shortLabel: pickLang(lang, 'A–Z', 'А–Я', 'А–Я'),
    },
  ];
}

export interface SearchSortAccessors<T> {
  getDate: (item: T) => string;
  getAmount: (item: T) => number;
  getTitle: (item: T) => string;
  getId: (item: T) => string;
}

const TITLE_COLLATOR =
  typeof Intl !== 'undefined' && typeof Intl.Collator === 'function'
    ? new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
    : null;

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Pure, immutable sorter for active search results on Operations and Utilities tabs.
 * Optimized for large "All Time" datasets (5,000+ records):
 * - Avoids expensive ICU `localeCompare` on ISO `YYYY-MM-DD` dates and IDs.
 * - Uses an O(N) already-sorted fast path for default `date_desc` / `date_asc` order.
 * - Precomputes numeric amount / normalized title keys once in O(N) (Schwartzian transform).
 */
export function sortSearchItems<T>(
  items: readonly T[],
  mode: SearchSortMode,
  accessors: SearchSortAccessors<T>
): T[] {
  const len = items.length;
  if (len <= 1) return [...items];

  const { getDate, getAmount, getTitle, getId } = accessors;

  if (mode === 'date_desc' || mode === 'date_asc') {
    const desc = mode === 'date_desc';

    // Fast path: check in one O(N) scan if already in target (date, id) order
    let alreadySorted = true;
    let prevDate = getDate(items[0]) || '';
    let prevId = getId(items[0]) || '';
    for (let i = 1; i < len; i += 1) {
      const curDate = getDate(items[i]) || '';
      const curId = getId(items[i]) || '';
      const cmp =
        prevDate !== curDate
          ? desc
            ? compareAscii(curDate, prevDate)
            : compareAscii(prevDate, curDate)
          : desc
            ? compareAscii(curId, prevId)
            : compareAscii(prevId, curId);
      if (cmp > 0) {
        alreadySorted = false;
        break;
      }
      prevDate = curDate;
      prevId = curId;
    }
    if (alreadySorted) return [...items];

    const decorated = new Array<{ item: T; date: string; id: string }>(len);
    for (let i = 0; i < len; i += 1) {
      const item = items[i];
      decorated[i] = { item, date: getDate(item) || '', id: getId(item) || '' };
    }
    if (desc) {
      decorated.sort((a, b) => {
        if (a.date !== b.date) return b.date < a.date ? -1 : 1;
        return a.id === b.id ? 0 : b.id < a.id ? -1 : 1;
      });
    } else {
      decorated.sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        return a.id === b.id ? 0 : a.id < b.id ? -1 : 1;
      });
    }
    const out = new Array<T>(len);
    for (let i = 0; i < len; i += 1) out[i] = decorated[i].item;
    return out;
  }

  if (mode === 'amount_desc' || mode === 'amount_asc') {
    const desc = mode === 'amount_desc';
    const decorated = new Array<{ item: T; amt: number; date: string; id: string }>(len);
    for (let i = 0; i < len; i += 1) {
      const item = items[i];
      decorated[i] = {
        item,
        amt: getAmount(item),
        date: getDate(item) || '',
        id: getId(item) || '',
      };
    }
    decorated.sort((a, b) => {
      const diff = desc ? b.amt - a.amt : a.amt - b.amt;
      if (Math.abs(diff) > 1e-9) return diff;
      if (a.date !== b.date) return b.date < a.date ? -1 : 1;
      return a.id === b.id ? 0 : b.id < a.id ? -1 : 1;
    });
    const out = new Array<T>(len);
    for (let i = 0; i < len; i += 1) out[i] = decorated[i].item;
    return out;
  }

  if (mode === 'title_asc') {
    const decorated = new Array<{ item: T; title: string; date: string; id: string }>(len);
    for (let i = 0; i < len; i += 1) {
      const item = items[i];
      decorated[i] = {
        item,
        title: (getTitle(item) || '').trim(),
        date: getDate(item) || '',
        id: getId(item) || '',
      };
    }
    decorated.sort((a, b) => {
      const cmp = TITLE_COLLATOR
        ? TITLE_COLLATOR.compare(a.title, b.title)
        : a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true });
      if (cmp !== 0) return cmp;
      if (a.date !== b.date) return b.date < a.date ? -1 : 1;
      return a.id === b.id ? 0 : b.id < a.id ? -1 : 1;
    });
    const out = new Array<T>(len);
    for (let i = 0; i < len; i += 1) out[i] = decorated[i].item;
    return out;
  }

  return [...items];
}

/**
 * Formats an ISO YYYY-MM-DD date compactly for flat-sorted search rows (e.g. "14 дек 2026").
 */
export function formatCompactSearchDate(iso: string, lang: LangCode): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
  const [y, m, d] = iso.split('-').map(Number);
  const dict = I18N[lang] || I18N.ru;
  const monLabel = dict.monthsGen[m - 1] || dict.months[m - 1] || '';
  const currentYear = new Date().getFullYear();
  if (lang === 'en') {
    return y === currentYear ? `${monLabel} ${d}` : `${monLabel} ${d}, ${y}`;
  }
  return y === currentYear ? `${d} ${monLabel}` : `${d} ${monLabel} ${y}`;
}
