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

/**
 * Pure, immutable sorter for active search results on Operations and Utilities tabs.
 */
export function sortSearchItems<T>(
  items: readonly T[],
  mode: SearchSortMode,
  accessors: SearchSortAccessors<T>
): T[] {
  if (items.length <= 1) return [...items];

  const { getDate, getAmount, getTitle, getId } = accessors;
  const list = [...items];

  list.sort((a, b) => {
    switch (mode) {
      case 'date_desc': {
        const cmp = (getDate(b) || '').localeCompare(getDate(a) || '');
        if (cmp !== 0) return cmp;
        return getId(b).localeCompare(getId(a));
      }
      case 'date_asc': {
        const cmp = (getDate(a) || '').localeCompare(getDate(b) || '');
        if (cmp !== 0) return cmp;
        return getId(a).localeCompare(getId(b));
      }
      case 'amount_desc': {
        const diff = getAmount(b) - getAmount(a);
        if (Math.abs(diff) > 1e-9) return diff;
        const cmp = (getDate(b) || '').localeCompare(getDate(a) || '');
        if (cmp !== 0) return cmp;
        return getId(b).localeCompare(getId(a));
      }
      case 'amount_asc': {
        const diff = getAmount(a) - getAmount(b);
        if (Math.abs(diff) > 1e-9) return diff;
        const cmp = (getDate(b) || '').localeCompare(getDate(a) || '');
        if (cmp !== 0) return cmp;
        return getId(b).localeCompare(getId(a));
      }
      case 'title_asc': {
        const tA = (getTitle(a) || '').trim();
        const tB = (getTitle(b) || '').trim();
        const cmp = tA.localeCompare(tB, undefined, { sensitivity: 'base', numeric: true });
        if (cmp !== 0) return cmp;
        const dCmp = (getDate(b) || '').localeCompare(getDate(a) || '');
        if (dCmp !== 0) return dCmp;
        return getId(b).localeCompare(getId(a));
      }
      default:
        return 0;
    }
  });

  return list;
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
