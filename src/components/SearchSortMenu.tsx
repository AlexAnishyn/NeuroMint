import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpDown, Check } from 'lucide-react';
import { pickLang } from '../data/constants';
import type { LangCode } from '../types';
import {
  DEFAULT_SEARCH_SORT,
  getSearchSortOptions,
  type SearchSortMode,
} from '../utils/searchSort';

export interface SearchSortMenuProps {
  lang: LangCode;
  value: SearchSortMode;
  onChange: (mode: SearchSortMode) => void;
  accent?: 'indigo' | 'cyan';
  buttonTestId: string;
  menuTestId: string;
}

export const SearchSortMenu = React.memo(function SearchSortMenu({
  lang,
  value,
  onChange,
  accent = 'indigo',
  buttonTestId,
  menuTestId,
}: SearchSortMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const options = getSearchSortOptions(lang);
  const isCustomSort = value !== DEFAULT_SEARCH_SORT;
  const activeOption = options.find((o) => o.id === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activeBtnClasses =
    accent === 'cyan'
      ? '!bg-cyan-600 !text-white !border-cyan-500 shadow-sm'
      : '!bg-indigo-600 !text-white !border-indigo-500 shadow-sm';

  const idleHoverClasses =
    accent === 'cyan'
      ? 'app-subsurface text-muted hover:text-cyan-500'
      : 'app-subsurface text-muted hover:text-indigo-500';

  const activeItemClasses =
    accent === 'cyan'
      ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
      : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300';

  const menuBorderClass =
    accent === 'cyan' ? 'border-cyan-500/35' : 'border-indigo-500/35';

  const baseLabel = pickLang(
    lang,
    'Sort search results',
    'Сортировка результатов поиска',
    'Сортування результатів пошуку'
  );

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        data-testid={buttonTestId}
        data-sort-mode={value}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={isCustomSort ? `${baseLabel}: ${activeOption.shortLabel}` : baseLabel}
        title={activeOption.label}
        onClick={() => setOpen((v) => !v)}
        className={`relative w-9 h-9 rounded-[var(--radius-input)] flex items-center justify-center shrink-0 transition-all active:scale-92 cursor-pointer border ${
          isCustomSort || open ? activeBtnClasses : idleHoverClasses
        }`}
      >
        <ArrowUpDown className="w-4 h-4" />
        {isCustomSort && (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-300"
          />
        )}
      </button>

      {open && (
        <div
          role="menu"
          data-testid={menuTestId}
          aria-label={baseLabel}
          className={`absolute right-0 top-[calc(100%+0.4rem)] z-50 min-w-[13.5rem] app-surface p-1.5 shadow-2xl border ${menuBorderClass}`}
        >
          <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-muted">
            {pickLang(lang, 'Sort results', 'Сортировка', 'Сортування')}
          </div>
          <div className="space-y-0.5">
            {options.map((opt) => {
              const selected = opt.id === value;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  data-testid={`${menuTestId}-opt-${opt.id}`}
                  onClick={() => {
                    onChange(opt.id);
                    setOpen(false);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg text-left text-xs font-extrabold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    selected
                      ? activeItemClasses
                      : 'hover:bg-slate-500/10'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected && <Check className="w-3.5 h-3.5 shrink-0 stroke-[3]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
