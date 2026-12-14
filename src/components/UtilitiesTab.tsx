import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Mic,
  MicOff,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { I18N, KNOWN_CURRENCIES, pickLang } from '../data/constants';
import type {
  CombinedUtilityEntry,
  CurrencyCode,
  ExchangeRates,
  LangCode,
  UtilityPayerFilter,
  UtilityRecord,
  UtilityServiceDef,
} from '../types';
import { formatDisplayNumber, getCurrencySymbol } from '../utils/currency';
import type { CreatedGoogleSheetResult } from '../utils/googleSheetsTemplate';
import { tryOpenNativeExternalUrl } from '../utils/googleSheetsTemplate';
import {
  UTILITY_SERVICE_COLORS,
  UTILITY_SERVICE_ICONS,
  combinedUtilityAmountInCurrency,
  filterCombinedUtilitiesByPayer,
  filterCombinedUtilitiesBySearch,
  getUtilityServiceMeta,
  normalizeUtilityServiceKey,
  utilityAmountInCurrency,
} from '../utils/utilities';
import type { UtilitiesImportResult } from '../utils/utilitiesSpreadsheet';

interface SpeechRecognitionAlt {
  transcript: string;
}
interface SpeechRecognitionRes {
  0: SpeechRecognitionAlt;
}
interface SpeechRecognitionEv {
  results: ArrayLike<SpeechRecognitionRes>;
}
interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEv) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

export interface BulkUtilityPatch {
  currency?: CurrencyCode;
  date?: string;
}

export interface UtilitiesTabProps {
  lang: LangCode;
  displayCurrency: CurrencyCode;
  defaultCurrency: CurrencyCode;
  availableCurrencies?: CurrencyCode[];
  rates: ExchangeRates;
  entries: CombinedUtilityEntry[];
  totalRelativesCount?: number;
  services: UtilityServiceDef[];
  payerFilter: UtilityPayerFilter;
  selectedServiceKey: string | null;
  onClearServiceFilter: () => void;
  onEditUtilityById: (utilityRecordId: string) => void;
  onDeleteUtility: (utilityRecordId: string) => void;
  onDeleteUtilities: (utilityRecordIds: string[]) => void;
  onBulkUpdateUtilities?: (utilityRecordIds: string[], patch: BulkUtilityPatch) => void;
  onEditLinkedTransaction?: (txId: string) => void;
  onDeleteLinkedTransaction?: (txId: string) => void;
  onAddService: (input: { label: string; icon: string; color: string }) => void;
  onUpdateService: (id: string, patch: { label: string; icon: string; color: string }) => void;
  onDeleteService: (id: string) => void;
  onPickDate?: (currentIso: string, title: string, allowClear: boolean, cb: (iso: string) => void) => void;
  onToast?: (msg: string) => void;
  periodKey?: string;
  onExportUtilitiesXlsx?: () => void;
  onExportUtilitiesJson?: () => void;
  onParseUtilitiesFile?: (file: File) => Promise<UtilitiesImportResult>;
  onCommitImportedUtilities?: (records: UtilityRecord[]) => void;
  onDownloadUtilitiesExcelTemplate?: () => void;
  onOpenUtilitiesGoogleSheetsTemplate?: () => void;
  utilitiesSheetsBusy?: boolean;
  createdUtilitiesSheet?: CreatedGoogleSheetResult | null;
  googleHasToken?: boolean;
}

const LONG_PRESS_MS = 400;
const MOVE_CANCEL_PX = 8;
const PAGE_SIZE = 25;

export const UtilitiesTab = React.memo(function UtilitiesTab({
  lang,
  displayCurrency,
  defaultCurrency,
  availableCurrencies = KNOWN_CURRENCIES,
  rates,
  entries,
  totalRelativesCount,
  services,
  payerFilter,
  selectedServiceKey,
  onClearServiceFilter,
  onEditUtilityById,
  onDeleteUtility,
  onDeleteUtilities,
  onBulkUpdateUtilities,
  onEditLinkedTransaction,
  onDeleteLinkedTransaction,
  onAddService,
  onUpdateService,
  onDeleteService,
  onPickDate,
  onToast,
  periodKey,
  onExportUtilitiesXlsx,
  onExportUtilitiesJson,
  onParseUtilitiesFile,
  onCommitImportedUtilities,
  onDownloadUtilitiesExcelTemplate,
  onOpenUtilitiesGoogleSheetsTemplate,
  utilitiesSheetsBusy = false,
  createdUtilitiesSheet = null,
  googleHasToken = false,
}: UtilitiesTabProps) {
  const dict = I18N[lang] || I18N.ru;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [searchQuery, setSearchQuery] = useState('');
  const [isVoiceListening, setIsVoiceListening] = useState(false);

  // Collapsible tools
  const [ioOpen, setIoOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [importingBusy, setImportingBusy] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    fileName: string;
    records: UtilityRecord[];
    sheetsProcessed: string[];
    detectedLayout: UtilitiesImportResult['detectedLayout'];
  } | null>(null);

  // Editable services form state
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [svcLabel, setSvcLabel] = useState('');
  const [svcIcon, setSvcIcon] = useState('💡');
  const [svcColor, setSvcColor] = useState(UTILITY_SERVICE_COLORS[0]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef<string | null>(null);
  const speechRecRef = useRef<SpeechRecognitionInstance | null>(null);

  const visible = useMemo(() => {
    const byPayer = filterCombinedUtilitiesByPayer(entries, payerFilter);
    const byService = selectedServiceKey
      ? byPayer.filter((u) => normalizeUtilityServiceKey(u.title) === selectedServiceKey)
      : byPayer;
    return filterCombinedUtilitiesBySearch(byService, searchQuery, displayCurrency, rates);
  }, [entries, payerFilter, selectedServiceKey, searchQuery, displayCurrency, rates]);

  const pagedVisible = useMemo(() => visible.slice(0, visibleCount), [visible, visibleCount]);
  const remainingCount = Math.max(0, visible.length - pagedVisible.length);

  // Only relatives' utility records participate in bulk utility actions
  const selectableIds = useMemo(
    () =>
      visible
        .filter((u) => u.source === 'relatives' && u.utilityRecordId)
        .map((u) => u.utilityRecordId!),
    [visible]
  );
  const selectionMode = selectedIds.size > 0;
  const allSelected =
    selectableIds.length > 0 && selectableIds.every((id) => selectedIds.has(id));
  const hasActiveSearch = searchQuery.trim().length > 0;

  useEffect(() => {
    setSelectedIds(new Set());
    setVisibleCount(PAGE_SIZE);
  }, [periodKey, selectedServiceKey, payerFilter, searchQuery]);

  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const valid = new Set(selectableIds);
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (valid.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [selectableIds]);

  useEffect(() => {
    return () => {
      if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
      if (speechRecRef.current) {
        try {
          speechRecRef.current.abort();
        } catch {
          // ignore
        }
        speechRecRef.current = null;
      }
    };
  }, []);

  const handleToggleVoiceSearch = () => {
    if (isVoiceListening && speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      setIsVoiceListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const RecCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!RecCtor) {
      onToast?.(
        pickLang(
          lang,
          'Voice search is not supported in this browser',
          'Голосовой поиск не поддерживается в этом браузере',
          'Голосовий пошук не підтримується у цьому браузері'
        )
      );
      return;
    }
    try {
      const rec = new RecCtor();
      rec.lang = lang === 'uk' ? 'uk-UA' : lang === 'en' ? 'en-US' : 'ru-RU';
      rec.continuous = false;
      rec.interimResults = true;
      rec.onresult = (ev) => {
        let combined = '';
        for (let i = 0; i < ev.results.length; i += 1) {
          combined += ev.results[i][0]?.transcript || '';
        }
        const cleaned = combined.trim();
        if (cleaned) setSearchQuery(cleaned);
      };
      rec.onerror = () => {
        setIsVoiceListening(false);
        speechRecRef.current = null;
      };
      rec.onend = () => {
        setIsVoiceListening(false);
        speechRecRef.current = null;
      };
      speechRecRef.current = rec;
      setIsVoiceListening(true);
      rec.start();
    } catch {
      setIsVoiceListening(false);
      speechRecRef.current = null;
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

  const handleRowPointerDown = (
    item: CombinedUtilityEntry,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (item.source !== 'relatives' || !item.utilityRecordId) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement | null)?.closest('[data-single-delete="1"]')) return;
    clearLongPressTimer();
    longPressTriggeredRef.current = null;
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    const utilId = item.utilityRecordId;
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      pressStartRef.current = null;
      longPressTriggeredRef.current = utilId;
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.add(utilId);
        return next;
      });
      try {
        navigator.vibrate?.(18);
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

  const handleRowAction = (item: CombinedUtilityEntry) => {
    if (item.utilityRecordId && longPressTriggeredRef.current === item.utilityRecordId) {
      longPressTriggeredRef.current = null;
      return;
    }
    if (selectionMode) {
      if (item.source === 'relatives' && item.utilityRecordId) {
        toggleSelectId(item.utilityRecordId);
      }
      return;
    }
    if (item.source === 'mine' && item.linkedTxId) {
      onEditLinkedTransaction?.(item.linkedTxId);
      return;
    }
    if (item.utilityRecordId) {
      onEditUtilityById(item.utilityRecordId);
    }
  };

  const applyBulkPatch = (patch: BulkUtilityPatch) => {
    if (!onBulkUpdateUtilities) return;
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    onBulkUpdateUtilities(ids, patch);
  };

  const handleBulkPickDate = () => {
    if (!onPickDate || !onBulkUpdateUtilities) return;
    const first = entries.find((u) => u.utilityRecordId && selectedIds.has(u.utilityRecordId));
    const sampleDate = first?.date || new Date().toISOString().slice(0, 10);
    onPickDate(
      sampleDate,
      pickLang(lang, 'Date for selected', 'Дата для выбранных', 'Дата для обраних'),
      false,
      (iso) => {
        if (iso) applyBulkPatch({ date: iso });
      }
    );
  };

  const resetServiceForm = () => {
    setEditingServiceId(null);
    setSvcLabel('');
    setSvcIcon('💡');
    setSvcColor(UTILITY_SERVICE_COLORS[services.length % UTILITY_SERVICE_COLORS.length]);
  };

  const handleStartEditService = (svc: UtilityServiceDef) => {
    setEditingServiceId(svc.id);
    setSvcLabel(svc.label);
    setSvcIcon(svc.icon);
    setSvcColor(svc.color);
  };

  const handleSaveServiceForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = svcLabel.trim();
    if (!cleaned) {
      onToast?.(
        pickLang(lang, 'Enter service name', 'Введите название услуги', 'Введіть назву послуги')
      );
      return;
    }
    if (editingServiceId) {
      onUpdateService(editingServiceId, { label: cleaned, icon: svcIcon, color: svcColor });
    } else {
      onAddService({ label: cleaned, icon: svcIcon, color: svcColor });
    }
    resetServiceForm();
  };

  const handleUtilitiesFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onParseUtilitiesFile) return;
    setImportingBusy(true);
    try {
      const parsed = await onParseUtilitiesFile(file);
      if (!parsed.records.length) {
        setImportPreview(null);
        onToast?.(
          pickLang(
            lang,
            'No utility records found in this file. Check the template format.',
            'В файле не найдено записей коммуналки. Проверьте формат образца.',
            'У файлі не знайдено записів комуналки. Перевірте формат зразка.'
          )
        );
        return;
      }
      setImportPreview({
        fileName: file.name,
        records: parsed.records,
        sheetsProcessed: parsed.sheetsProcessed,
        detectedLayout: parsed.detectedLayout,
      });
    } catch {
      onToast?.(
        pickLang(
          lang,
          'Could not read the spreadsheet file',
          'Не удалось прочитать файл таблицы',
          'Не вдалося прочитати файл таблиці'
        )
      );
    } finally {
      setImportingBusy(false);
    }
  };

  const importPreviewTotal = useMemo(() => {
    if (!importPreview) return 0;
    return importPreview.records.reduce(
      (sum, rec) => sum + utilityAmountInCurrency(rec, displayCurrency, rates),
      0
    );
  }, [importPreview, displayCurrency, rates]);

  // Clean 4-column format (pure sums — no meter readings)
  const templateColumnLabels = useMemo(
    () => [
      pickLang(lang, 'Date', 'Дата', 'Дата'),
      pickLang(lang, 'Service', 'Услуга', 'Послуга'),
      pickLang(lang, 'Amount', 'Сумма', 'Сума'),
      pickLang(lang, 'Currency', 'Валюта', 'Валюта'),
    ],
    [lang]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, CombinedUtilityEntry[]>();
    pagedVisible.forEach((item) => {
      const k = item.date || 'unknown';
      const arr = map.get(k);
      if (arr) arr.push(item);
      else map.set(k, [item]);
    });
    return [...map.entries()];
  }, [pagedVisible]);

  const formatDayHeader = (iso: string): string => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const wd = dict.weekdaysFull[dt.getDay()] || '';
    if (lang === 'en') return `${dict.monthsGen[m - 1]} ${d}, ${y} · ${wd}`;
    return `${d} ${dict.monthsGen[m - 1]} ${y} · ${wd}`;
  };

  return (
    <section id="view-utilities" data-testid="utilities-tab-view" className="space-y-3">
      {/* Pinned multi-select bulk action bar for relatives' records */}
      {selectionMode && (
        <div className="fixed inset-x-0 top-[calc(3.95rem+env(safe-area-inset-top))] z-40 px-3 pointer-events-none">
          <div
            data-testid="util-selection-bar"
            className="pointer-events-auto max-w-lg mx-auto app-surface px-2.5 py-2 space-y-2 border border-cyan-500/50 shadow-xl backdrop-blur-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  data-testid="util-selection-cancel"
                  onClick={() => setSelectedIds(new Set())}
                  aria-label={pickLang(lang, 'Cancel selection', 'Отменить выбор', 'Скасувати вибір')}
                  className="w-8 h-8 rounded-full app-subsurface flex items-center justify-center text-muted hover:opacity-90 shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <span className="text-xs font-black tabular-nums px-2 py-1 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-300">
                  {selectedIds.size}
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(allSelected ? new Set() : new Set(selectableIds))
                  }
                  className="app-pill px-2.5 py-1.5 text-[11px] font-extrabold border hover:opacity-90 cursor-pointer"
                >
                  {allSelected
                    ? pickLang(lang, 'Clear all', 'Снять всё', 'Зняти все')
                    : pickLang(lang, 'Select all', 'Выбрать всё', 'Вибрати все')}
                </button>
                <button
                  type="button"
                  data-testid="util-bulk-delete-btn"
                  onClick={() => {
                    const ids = Array.from(selectedIds);
                    setSelectedIds(new Set());
                    onDeleteUtilities(ids);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--radius-pill)] text-[11px] font-black bg-rose-600 text-white shadow-sm hover:opacity-95 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{pickLang(lang, 'Delete', 'Удалить', 'Видалити')}</span>
                </button>
              </div>
            </div>

            {onBulkUpdateUtilities && (
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-400/20">
                <select
                  data-testid="util-bulk-currency"
                  aria-label={pickLang(lang, 'Change currency', 'Изменить валюту', 'Змінити валюту')}
                  value=""
                  onChange={(e) => {
                    const val = e.target.value as CurrencyCode | '';
                    if (val) applyBulkPatch({ currency: val });
                  }}
                  className="app-input w-full px-2 py-1.5 text-[11px] font-extrabold cursor-pointer truncate"
                >
                  <option value="">{pickLang(lang, '💱 Currency', '💱 Валюта', '💱 Валюта')}</option>
                  {availableCurrencies.map((c) => (
                    <option key={c} value={c}>
                      {getCurrencySymbol(c)} {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid="util-bulk-date"
                  onClick={handleBulkPickDate}
                  disabled={!onPickDate}
                  className="app-input w-full px-2 py-1.5 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer hover:border-cyan-500/60"
                >
                  <CalendarIcon className="w-3.5 h-3.5 shrink-0 text-cyan-500" />
                  <span className="truncate">{pickLang(lang, 'Date', 'Дата', 'Дата')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Search + Voice Search bar */}
      <div data-testid="util-search-bar" className="app-surface p-1.5 flex items-center gap-1.5">
        <div className="app-input flex-1 flex items-center gap-2 px-2.5 py-1.5 min-w-0">
          <Search className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
          <input
            type="text"
            role="searchbox"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            data-testid="util-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isVoiceListening
                ? pickLang(lang, 'Listening...', 'Говорите...', 'Говоріть...')
                : pickLang(
                    lang,
                    'Search: electricity, water, intercom...',
                    'Поиск: свет, вода, домофон, родств...',
                    'Пошук: світло, вода, домофон, родичі...'
                  )
            }
            aria-label={pickLang(lang, 'Search utilities', 'Поиск по коммуналке', 'Пошук по комуналці')}
            className="w-full min-w-0 bg-transparent border-0 outline-none text-xs font-bold placeholder:text-muted/75"
          />
          {hasActiveSearch && (
            <button
              type="button"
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
          data-testid="util-search-voice-btn"
          aria-pressed={isVoiceListening}
          onClick={handleToggleVoiceSearch}
          aria-label={pickLang(lang, 'Voice search', 'Голосовой поиск', 'Голосовий пошук')}
          className={`w-9 h-9 rounded-[var(--radius-input)] flex items-center justify-center shrink-0 transition-all active:scale-92 cursor-pointer border ${
            isVoiceListening
              ? 'bg-rose-600 text-white border-rose-500 shadow-md animate-pulse'
              : 'app-subsurface text-muted hover:text-cyan-500'
          }`}
        >
          {isVoiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
      </div>

      {/* Hidden file input kept mounted outside collapsible panel for reliable Android WebView file pickers */}
      <input
        ref={fileInputRef}
        type="file"
        data-testid="util-import-file-input"
        accept=".xlsx,.xls,.ods,.csv,.tsv,.txt,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,application/json"
        className="hidden"
        onChange={(e) => void handleUtilitiesFileChange(e)}
      />

      {/* Compact 2-button toolbar: Таблица · Экспорт/Импорт + Услуги (Add / Edit services) */}
      <div className="grid grid-cols-2 gap-2">
        {(onExportUtilitiesXlsx || onParseUtilitiesFile || onOpenUtilitiesGoogleSheetsTemplate) && (
          <button
            type="button"
            data-testid="util-io-toggle"
            aria-expanded={ioOpen}
            onClick={() => {
              setIoOpen((v) => !v);
              if (!ioOpen) setServicesOpen(false);
            }}
            className={`app-surface px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer border transition-colors ${
              ioOpen
                ? 'border-cyan-500/60 bg-cyan-500/[0.06]'
                : 'border-cyan-500/20 hover:border-cyan-500/45'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-cyan-500/12 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-black leading-tight truncate">
                  {pickLang(lang, 'Table · I/O', 'Таблица', 'Таблиця')}
                </div>
                <div className="text-[10px] font-bold text-muted leading-tight truncate">
                  {pickLang(lang, 'Sheets / Excel', 'Google / Excel', 'Google / Excel')}
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform duration-200 ${
                ioOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        )}

        <button
          type="button"
          data-testid="util-services-toggle"
          aria-expanded={servicesOpen}
          onClick={() => {
            setServicesOpen((v) => !v);
            if (!servicesOpen) setIoOpen(false);
          }}
          className={`app-surface px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer border transition-colors ${
            servicesOpen
              ? 'border-cyan-500/60 bg-cyan-500/[0.06]'
              : 'border-cyan-500/20 hover:border-cyan-500/45'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-black leading-tight truncate">
                {pickLang(lang, 'Services', 'Услуги', 'Послуги')}
              </div>
              <div className="text-[10px] font-bold text-muted leading-tight truncate">
                {pickLang(
                  lang,
                  `${services.length} editable`,
                  `${services.length} · ред.`,
                  `${services.length} · ред.`
                )}
              </div>
            </div>
          </div>
          <ChevronDown
            className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform duration-200 ${
              servicesOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {/* Expandable Editable Services Manager */}
      {servicesOpen && (
        <div
          data-testid="util-services-panel"
          className="app-surface p-3 space-y-3 border border-violet-500/30"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-black">
              {pickLang(
                lang,
                'Manage utility services',
                'Список услуг коммуналки',
                'Список послуг комуналки'
              )}
            </div>
            {editingServiceId && (
              <button
                type="button"
                onClick={resetServiceForm}
                className="text-[11px] font-extrabold text-cyan-600 dark:text-cyan-300 hover:underline cursor-pointer"
              >
                {pickLang(lang, 'Cancel edit', 'Отменить ред.', 'Скасувати ред.')}
              </button>
            )}
          </div>

          {/* Add / Edit Service form */}
          <form onSubmit={handleSaveServiceForm} className="app-subsurface p-2.5 space-y-2 border border-slate-500/15">
            <div className="flex items-center gap-1.5">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 border"
                style={{ backgroundColor: `${svcColor}22`, borderColor: `${svcColor}66` }}
              >
                {svcIcon}
              </span>
              <input
                type="text"
                data-testid="util-service-name-input"
                value={svcLabel}
                onChange={(e) => setSvcLabel(e.target.value)}
                placeholder={pickLang(
                  lang,
                  'Service name (e.g. Intercom, Parking)',
                  'Название услуги (напр. Домофон, Парковка)',
                  'Назва послуги (напр. Домофон, Парковка)'
                )}
                className="app-input flex-1 min-w-0 px-2.5 py-2 text-xs font-bold"
              />
              <button
                type="submit"
                data-testid="util-service-save-btn"
                className="px-3 py-2 rounded-xl text-xs font-black text-white bg-cyan-600 hover:bg-cyan-700 shrink-0 inline-flex items-center gap-1 cursor-pointer"
              >
                {editingServiceId ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>
                  {editingServiceId
                    ? pickLang(lang, 'Save', 'Сохр.', 'Збер.')
                    : pickLang(lang, 'Add', 'Добавить', 'Додати')}
                </span>
              </button>
            </div>

            {/* Emoji picker */}
            <div className="flex flex-wrap gap-1">
              {UTILITY_SERVICE_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setSvcIcon(ic)}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm transition-transform cursor-pointer border ${
                    svcIcon === ic
                      ? 'bg-cyan-500/20 border-cyan-500 scale-105'
                      : 'border-transparent hover:bg-slate-500/10'
                  }`}
                >
                  {ic}
                </button>
              ))}
            </div>

            {/* Color dots */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {UTILITY_SERVICE_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  aria-label={col}
                  onClick={() => setSvcColor(col)}
                  className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                    svcColor === col ? 'ring-2 ring-offset-2 ring-cyan-500 scale-110' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </form>

          {/* Existing services list */}
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
            {services.map((svc) => {
              const isEditing = editingServiceId === svc.id;
              return (
                <div
                  key={svc.id}
                  data-testid={`util-service-item-${svc.id}`}
                  className={`app-subsurface px-2.5 py-2 flex items-center justify-between gap-2 border ${
                    isEditing ? 'border-cyan-500 bg-cyan-500/10' : 'border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-sm shrink-0"
                      style={{ backgroundColor: `${svc.color}22` }}
                    >
                      {svc.icon}
                    </span>
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: svc.color }} />
                    <span className="text-xs font-extrabold truncate">{svc.label}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-testid={`util-service-edit-${svc.id}`}
                      onClick={() => handleStartEditService(svc)}
                      aria-label={pickLang(lang, 'Edit service', 'Редактировать услугу', 'Редагувати послугу')}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-muted hover:text-cyan-600 hover:bg-cyan-500/10 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {services.length > 1 && (
                      <button
                        type="button"
                        data-testid={`util-service-delete-${svc.id}`}
                        onClick={() => {
                          if (editingServiceId === svc.id) resetServiceForm();
                          onDeleteService(svc.id);
                        }}
                        aria-label={pickLang(lang, 'Delete service', 'Удалить услугу', 'Видалити послугу')}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-muted hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Expandable Export / Import / Google Sheets Template panel */}
      {ioOpen && (
        <div
          data-testid="util-io-panel"
          className="app-surface p-3 space-y-2.5 border border-cyan-500/30"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-black">
              {pickLang(
                lang,
                'Spreadsheet · Export & Import',
                'Таблица · Экспорт и Импорт',
                'Таблиця · Експорт та Імпорт'
              )}
            </div>
            {typeof totalRelativesCount === 'number' && totalRelativesCount > 0 && (
              <span className="text-[10px] font-black tabular-nums px-1.5 py-0.5 rounded-md bg-cyan-500/12 text-cyan-700 dark:text-cyan-300">
                {totalRelativesCount}
              </span>
            )}
          </div>

          {/* Export buttons */}
          {(onExportUtilitiesXlsx || onExportUtilitiesJson) && (
            <div className="grid grid-cols-2 gap-2">
              {onExportUtilitiesXlsx && (
                <button
                  type="button"
                  data-testid="util-export-xlsx-btn"
                  onClick={onExportUtilitiesXlsx}
                  className="app-subsurface px-2.5 py-2.5 text-[11px] font-extrabold flex items-center justify-center gap-1.5 text-center leading-snug border border-cyan-500/25 hover:border-cyan-500/60 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-300 shrink-0" />
                  <span>{pickLang(lang, 'Export Excel', 'Экспорт Excel', 'Експорт Excel')}</span>
                </button>
              )}
              {onExportUtilitiesJson && (
                <button
                  type="button"
                  data-testid="util-export-json-btn"
                  onClick={onExportUtilitiesJson}
                  className="app-subsurface px-2.5 py-2.5 text-[11px] font-extrabold flex items-center justify-center gap-1.5 text-center leading-snug border border-slate-500/20 hover:border-cyan-500/50 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-muted shrink-0" />
                  <span>{pickLang(lang, 'Export JSON', 'Экспорт JSON', 'Експорт JSON')}</span>
                </button>
              )}
            </div>
          )}

          {/* Import spreadsheet / Google Sheets export */}
          {onParseUtilitiesFile && (
            <button
              type="button"
              data-testid="util-import-btn"
              disabled={importingBusy}
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 px-3 rounded-[var(--radius-input)] text-xs font-black text-white bg-cyan-600 hover:bg-cyan-700 shadow-sm flex items-center justify-center gap-2 text-center whitespace-normal leading-snug cursor-pointer disabled:opacity-60 transition-colors"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>
                {importingBusy
                  ? pickLang(lang, 'Reading file...', 'Читаем файл...', 'Читаємо файл...')
                  : pickLang(
                      lang,
                      'Upload relatives’ Excel / Google Sheet',
                      'Загрузить Excel / Google Таблицу (родственники)',
                      'Завантажити Excel / Google Таблицю (родичі)'
                    )}
              </span>
            </button>
          )}

          {/* Dedicated Defined Template Frame (4 clean columns, pure sums) */}
          {(onOpenUtilitiesGoogleSheetsTemplate || onDownloadUtilitiesExcelTemplate) && (
            <div
              data-testid="util-templates-frame"
              className="rounded-[var(--radius-sub)] p-3 space-y-2.5 border-2 border-cyan-500/30 bg-cyan-500/[0.045] dark:bg-cyan-400/[0.06] shadow-sm"
            >
              <div className="space-y-1.5 pb-1.5 border-b border-cyan-500/18">
                <div className="text-xs font-black leading-snug break-words">
                  {pickLang(
                    lang,
                    'Utilities template (pure amounts)',
                    'Образец формы для коммуналки (только суммы)',
                    'Зразок форми для комуналки (лише суми)'
                  )}
                </div>
                <div className="text-[10px] font-bold text-muted leading-snug break-words">
                  {pickLang(
                    lang,
                    'Fill relatives’ payments in Google Sheets or Excel, then upload above — they combine with your Operations automatically:',
                    'Заполните суммы родственников в Google Таблицах или Excel и загрузите выше — они автоматически сложатся с вашими оплатами в Аналитике:',
                    'Заповніть суми родичів у Google Таблицях або Excel і завантажте вище — вони автоматично обʼєднаються з вашими оплатами в Аналітиці:'
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  {templateColumnLabels.map((col, idx) => (
                    <span
                      key={col}
                      className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-cyan-500/12 text-cyan-800 dark:text-cyan-200 border border-cyan-500/20"
                    >
                      {idx + 1}. {col}
                    </span>
                  ))}
                </div>
              </div>

              {onOpenUtilitiesGoogleSheetsTemplate && (
                <div className="space-y-1.5">
                  {!googleHasToken ? (
                    <button
                      type="button"
                      data-testid="util-open-google-sheets"
                      disabled={utilitiesSheetsBusy}
                      onClick={onOpenUtilitiesGoogleSheetsTemplate}
                      className="gsi-material-button w-full"
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 48 48"
                        aria-hidden="true"
                        className="shrink-0"
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                      </svg>
                      <span className="whitespace-normal text-center leading-snug">
                        {utilitiesSheetsBusy
                          ? pickLang(
                              lang,
                              'Opening in Google Sheets...',
                              'Открываем в Google Таблицах...',
                              'Відкриваємо в Google Таблицях...'
                            )
                          : pickLang(
                              lang,
                              'Open template in Google Sheets',
                              'Открыть образец в Google Таблицах',
                              'Відкрити зразок у Google Таблицях'
                            )}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="util-open-google-sheets"
                      disabled={utilitiesSheetsBusy}
                      onClick={onOpenUtilitiesGoogleSheetsTemplate}
                      className="w-full py-2.5 px-3 rounded-[var(--radius-input)] text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm flex items-center justify-center gap-2 text-center whitespace-normal leading-snug cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      <FileSpreadsheet className="w-4 h-4 shrink-0" />
                      <span>
                        {utilitiesSheetsBusy
                          ? pickLang(
                              lang,
                              'Opening in Google Sheets...',
                              'Открываем в Google Таблицах...',
                              'Відкриваємо в Google Таблицях...'
                            )
                          : pickLang(
                              lang,
                              'Open template in Google Sheets',
                              'Открыть образец в Google Таблицах',
                              'Відкрити зразок у Google Таблицях'
                            )}
                      </span>
                    </button>
                  )}

                  {createdUtilitiesSheet && (
                    <a
                      href={createdUtilitiesSheet.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="util-open-created-sheet-link"
                      onClick={(e) => {
                        if (tryOpenNativeExternalUrl(createdUtilitiesSheet.spreadsheetUrl)) {
                          e.preventDefault();
                        }
                      }}
                      className="w-full py-2 px-2.5 rounded-[var(--radius-input)] text-[11px] font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center gap-1.5 hover:bg-emerald-500/18 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{createdUtilitiesSheet.title}</span>
                    </a>
                  )}
                </div>
              )}

              {onDownloadUtilitiesExcelTemplate && (
                <button
                  type="button"
                  data-testid="util-download-excel-template"
                  onClick={onDownloadUtilitiesExcelTemplate}
                  className="w-full app-subsurface py-2 px-3 text-[11px] font-extrabold flex items-center justify-center gap-1.5 text-center leading-snug border border-cyan-500/25 hover:border-cyan-500/60 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-300 shrink-0" />
                  <span>
                    {pickLang(
                      lang,
                      'Download Excel template (.xlsx)',
                      'Скачать образец Excel (.xlsx)',
                      'Завантажити зразок Excel (.xlsx)'
                    )}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Live Import Preview Card (pure sums — no meter readings) */}
      {importPreview && onCommitImportedUtilities && (
        <div
          data-testid="util-import-preview"
          className="app-surface p-3 space-y-2.5 border-2 border-cyan-500/50 shadow-md"
        >
          <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-500/15">
            <div className="min-w-0">
              <div className="text-xs font-black text-cyan-700 dark:text-cyan-300 leading-snug break-words">
                {pickLang(
                  lang,
                  `Ready to import: ${importPreview.records.length} bills`,
                  `Готово к импорту: ${importPreview.records.length} записей`,
                  `Готово до імпорту: ${importPreview.records.length} записів`
                )}
              </div>
              <div className="text-[10px] font-bold text-muted truncate mt-0.5">
                {importPreview.fileName}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-black tabular-nums text-cyan-700 dark:text-cyan-300">
                {formatDisplayNumber(importPreviewTotal, lang, displayCurrency, false)}
              </div>
              <div className="text-[10px] font-bold text-amber-600 dark:text-amber-300">
                👨‍👩‍👧 {pickLang(lang, 'Relatives share', 'Часть родственников', 'Частка родичів')}
              </div>
            </div>
          </div>

          <div className="space-y-1 max-h-48 overflow-y-auto">
            {importPreview.records.slice(0, 6).map((rec) => {
              const meta = getUtilityServiceMeta(rec.title, services);
              return (
                <div
                  key={rec.id}
                  className="app-subsurface px-2 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="shrink-0">{meta.icon}</span>
                    <div className="min-w-0">
                      <div className="font-extrabold truncate">{rec.title}</div>
                      <div className="text-[10px] font-semibold text-muted truncate">{rec.date}</div>
                    </div>
                  </div>
                  <span className="font-black tabular-nums whitespace-nowrap shrink-0 text-cyan-700 dark:text-cyan-300">
                    {formatDisplayNumber(rec.amount, lang, rec.currency || defaultCurrency, false)}
                  </span>
                </div>
              );
            })}
            {importPreview.records.length > 6 && (
              <div className="text-[10px] font-bold text-muted text-center pt-0.5">
                {pickLang(
                  lang,
                  `+ ${importPreview.records.length - 6} more records`,
                  `и ещё ${importPreview.records.length - 6} записей`,
                  `і ще ${importPreview.records.length - 6} записів`
                )}
              </div>
            )}
          </div>

          <div className="text-[10px] font-semibold text-muted leading-snug">
            {pickLang(
              lang,
              'Duplicates are skipped. Personal balance stays untouched, and Analytics merges both shares.',
              'Дубликаты пропускаются. Личный баланс не меняется, а в Аналитике суммы объединяются с вашими.',
              'Дублікати пропускаються. Особистий баланс не змінюється, а в Аналітиці суми обʼєднуються з вашими.'
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              data-testid="util-import-cancel-btn"
              onClick={() => setImportPreview(null)}
              className="app-subsurface py-2 px-3 text-xs font-extrabold border border-slate-500/20 cursor-pointer"
            >
              {pickLang(lang, 'Cancel', 'Отмена', 'Скасувати')}
            </button>
            <button
              type="button"
              data-testid="util-import-confirm-btn"
              onClick={() => {
                const toCommit = importPreview.records;
                setImportPreview(null);
                setIoOpen(false);
                onCommitImportedUtilities(toCommit);
              }}
              className="py-2 px-3 rounded-[var(--radius-input)] text-xs font-black text-white bg-cyan-600 hover:bg-cyan-700 shadow-sm cursor-pointer"
            >
              {pickLang(
                lang,
                `Import (${importPreview.records.length})`,
                `Импортировать (${importPreview.records.length})`,
                `Імпортувати (${importPreview.records.length})`
              )}
            </button>
          </div>
        </div>
      )}

      {/* Active service filter hint */}
      {selectedServiceKey && (
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-bold text-muted">
            {pickLang(lang, 'Filtered by service', 'Фильтр по услуге', 'Фільтр за послугою')}
          </span>
          <button
            type="button"
            onClick={onClearServiceFilter}
            className="text-[11px] font-extrabold text-cyan-600 dark:text-cyan-300 hover:underline cursor-pointer"
          >
            {pickLang(lang, 'Show all', 'Показать все', 'Показати всі')}
          </button>
        </div>
      )}

      {/* Combined List (Mine from Operations + Relatives from Utilities) */}
      {grouped.length === 0 ? (
        <div className="app-surface p-7 text-center border border-cyan-500/20">
          <div className="text-3xl mb-2">{hasActiveSearch ? '🔎' : '💡'}</div>
          <div className="font-black text-sm">
            {hasActiveSearch
              ? pickLang(
                  lang,
                  'No matching utility records',
                  'Записи по запросу не найдены',
                  'Записи за запитом не знайдено'
                )
              : pickLang(
                  lang,
                  'No utility records in this period',
                  'Нет записей коммуналки за этот период',
                  'Немає записів комуналки за цей період'
                )}
          </div>
          <div className="text-xs text-muted mt-1 font-semibold leading-relaxed">
            {pickLang(
              lang,
              'Your "Utilities" expenses from Operations appear here automatically. Add or upload relatives’ utility payments here to see the complete picture.',
              'Ваши оплаты с категорией «Коммуналка» из Операций подтягиваются сюда автоматически. Добавляйте или загружайте сюда часть, которую оплатили родственники — без влияния на ваш баланс.',
              'Ваші оплати з категорією «Комуналка» з Операцій підтягуються сюди автоматично. Додавайте або завантажуйте сюди частину, яку сплатили родичі — без впливу на ваш баланс.'
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {grouped.map(([dateIso, items]) => {
            const daySumCurr = items.reduce(
              (acc, item) => acc + combinedUtilityAmountInCurrency(item, displayCurrency, rates),
              0
            );
            return (
              <div key={dateIso} className="app-surface p-3 space-y-2 border border-cyan-500/15">
                <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-500/15">
                  <span className="text-xs font-extrabold text-muted capitalize whitespace-normal break-words leading-snug min-w-0">
                    {formatDayHeader(dateIso)}
                  </span>
                  <span className="text-xs font-black tabular-nums shrink-0 text-cyan-600 dark:text-cyan-300">
                    {formatDisplayNumber(daySumCurr, lang, displayCurrency, false)}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {items.map((item) => {
                    const meta = getUtilityServiceMeta(item.title, services);
                    const itemCurr = item.currency || defaultCurrency;
                    const sameCurr = itemCurr === displayCurrency;
                    const showNativePrimary = !sameCurr && displayCurrency === defaultCurrency;
                    const nativeFormatted = formatDisplayNumber(item.amount, lang, itemCurr, false);
                    const convertedVal = combinedUtilityAmountInCurrency(
                      item,
                      displayCurrency,
                      rates
                    );
                    const convertedFormatted = formatDisplayNumber(
                      convertedVal,
                      lang,
                      displayCurrency,
                      false
                    );

                    const primaryAmt =
                      sameCurr || showNativePrimary ? nativeFormatted : convertedFormatted;
                    const secondaryAmt = sameCurr
                      ? null
                      : showNativePrimary
                        ? `≈ ${convertedFormatted}`
                        : nativeFormatted;

                    const isMine = item.source === 'mine';
                    const isSelected = Boolean(
                      !isMine && item.utilityRecordId && selectedIds.has(item.utilityRecordId)
                    );

                    return (
                      <div
                        key={item.id}
                        data-testid="utility-row"
                        data-util-source={item.source}
                        data-selected={isSelected ? '1' : '0'}
                        onPointerDown={(e) => handleRowPointerDown(item, e)}
                        onPointerMove={handleRowPointerMove}
                        onPointerUp={clearLongPressTimer}
                        onPointerCancel={clearLongPressTimer}
                        onPointerLeave={clearLongPressTimer}
                        onContextMenu={(e) => e.preventDefault()}
                        className={`app-subsurface px-2.5 py-2 flex items-center justify-between gap-2 select-none transition-colors ${
                          isSelected ? 'ring-2 ring-cyan-500/80 !bg-cyan-500/10' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleRowAction(item)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          {selectionMode && !isMine && (
                            <span
                              aria-hidden="true"
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                                isSelected
                                  ? 'bg-cyan-600 border-cyan-500 text-white'
                                  : 'border-slate-400/60 bg-transparent'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                          )}
                          <span
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0"
                            style={{ backgroundColor: `${meta.color}20` }}
                          >
                            {meta.icon}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              data-testid="utility-row-title"
                              className="font-extrabold text-xs sm:text-sm whitespace-normal break-words [overflow-wrap:anywhere] leading-snug"
                            >
                              {item.title}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              {isMine ? (
                                <span
                                  data-testid="utility-source-badge-mine"
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-500/14 text-emerald-700 dark:text-emerald-300"
                                >
                                  👤 {pickLang(lang, 'Mine · Operations', 'Мои · из Операций', 'Мої · з Операцій')}
                                </span>
                              ) : (
                                <span
                                  data-testid="utility-source-badge-relatives"
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-500/14 text-amber-700 dark:text-amber-300"
                                >
                                  👨‍👩‍👧 {pickLang(lang, 'Relatives', 'Родственники', 'Родичі')}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleRowAction(item)}
                            className="text-right cursor-pointer"
                          >
                            <div
                              data-testid="utility-row-amount"
                              className="font-black text-[0.82rem] sm:text-sm leading-tight tabular-nums whitespace-nowrap text-cyan-700 dark:text-cyan-300"
                            >
                              {primaryAmt}
                            </div>
                            {secondaryAmt && (
                              <div className="text-[0.58rem] sm:text-[0.62rem] font-medium text-muted opacity-70 leading-tight tabular-nums whitespace-nowrap mt-0.5">
                                {secondaryAmt}
                              </div>
                            )}
                          </button>
                          {!selectionMode && (
                            <button
                              type="button"
                              data-single-delete="1"
                              onClick={() => {
                                if (isMine && item.linkedTxId) {
                                  onDeleteLinkedTransaction?.(item.linkedTxId);
                                } else if (item.utilityRecordId) {
                                  onDeleteUtility(item.utilityRecordId);
                                }
                              }}
                              aria-label={pickLang(lang, 'Delete record', 'Удалить запись', 'Видалити запис')}
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {remainingCount > 0 && (
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              className="w-full app-surface py-3 px-4 text-xs font-black text-cyan-600 dark:text-cyan-300 border border-cyan-500/30 cursor-pointer"
            >
              {pickLang(
                lang,
                `Show more (${remainingCount} left)`,
                `Показать ещё (осталось ${remainingCount})`,
                `Показати ще (залишилось ${remainingCount})`
              )}
            </button>
          )}
        </div>
      )}
    </section>
  );
});
