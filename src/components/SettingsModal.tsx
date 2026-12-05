import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Download,
  FileSpreadsheet,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import styleBgStandard from '../assets/images/style_bg_standard_daylight_1796470249088.jpg';
import styleBgMinimal from '../assets/images/style_bg_minimal_1796468695944.jpg';
import styleBgGlass from '../assets/images/style_bg_glass_1796468698815.jpg';
import styleBgNeomorph from '../assets/images/style_bg_neomorph_clay_1796473185148.jpg';
import styleBgOrganic from '../assets/images/style_bg_organic_1796468699369.jpg';
import styleBgGothic from '../assets/images/style_bg_gothic_1796468699674.jpg';
import {
  COUNTRY_PRESETS,
  CURR_META,
  I18N,
  LANG_META,
  countryById,
  getCategoryDisplayName,
  pickLang,
} from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, UiStyle } from '../types';
import { formatMoney } from '../utils/currency';
import type { SmartImportResult } from '../utils/smartSpreadsheetParser';

export interface SettingsModalProps {
  open: boolean;
  lang: LangCode;
  countryId: string;
  defaultCurrency: CurrencyCode;
  availableCurrencies: CurrencyCode[];
  rates: ExchangeRates;
  uiScale: number;
  uiStyle: UiStyle;
  onChangeCountry: (countryId: string) => void;
  onChangeLang: (lang: LangCode) => void;
  onChangeDefaultCurrency: (curr: CurrencyCode) => void;
  onChangeUiScale: (scale: number) => void;
  onChangeUiStyle: (style: UiStyle) => void;
  onExportJson: () => void;
  onCopyJson: () => Promise<boolean>;
  onImportJsonFile: (file: File) => void;
  onImportJsonText: (raw: string) => boolean;
  onParseSpreadsheetFile: (file: File) => Promise<SmartImportResult>;
  onParseSpreadsheetText: (raw: string) => SmartImportResult;
  onCommitImportedTransactions: (txs: Transaction[]) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

const STYLE_ART: Record<UiStyle, { bg: string; fallback: string }> = {
  base: {
    bg: styleBgStandard,
    fallback: 'linear-gradient(135deg, #f8fafc 0%, #e0e7ff 55%, #4f46e5 100%)',
  },
  minimal: {
    bg: styleBgMinimal,
    fallback: 'linear-gradient(135deg, #1e293b 0%, #475569 55%, #2563eb 100%)',
  },
  glass: {
    bg: styleBgGlass,
    fallback: 'linear-gradient(135deg, #0ea5e9 0%, #6366f1 55%, #ec4899 100%)',
  },
  neomorph: {
    bg: styleBgNeomorph,
    fallback: 'linear-gradient(135deg, #d98a6c 0%, #e7a988 55%, #f5cfa8 100%)',
  },
  organic: {
    bg: styleBgOrganic,
    fallback: 'linear-gradient(135deg, #163826 0%, #2e6f40 55%, #a16207 100%)',
  },
  gothic: {
    bg: styleBgGothic,
    fallback: 'linear-gradient(135deg, #14070e 0%, #4c0519 60%, #713f12 100%)',
  },
};

function layoutLabel(layout: SmartImportResult['detectedLayout'], lang: LangCode): string {
  switch (layout) {
    case 'transactional':
      return pickLang(lang, 'Transaction table', 'Таблица операций', 'Таблиця операцій');
    case 'split_columns':
      return pickLang(lang, 'Split Income/Expense', 'Колонки Доход / Расход', 'Колонки Дохід / Витрата');
    case 'matrix_rows_dates':
    case 'matrix_cols_dates':
      return pickLang(lang, 'Calendar matrix', 'Календарная матрица', 'Календарна матриця');
    case 'mixed':
      return pickLang(lang, 'Multi-sheet workbook', 'Несколько листов', 'Кілька аркушів');
    default:
      return pickLang(lang, 'Table', 'Таблица', 'Таблиця');
  }
}

export function SettingsModal({
  open,
  lang,
  countryId,
  defaultCurrency,
  availableCurrencies,
  rates,
  uiScale,
  uiStyle,
  onChangeCountry,
  onChangeLang,
  onChangeDefaultCurrency,
  onChangeUiScale,
  onChangeUiStyle,
  onExportJson,
  onCopyJson,
  onImportJsonFile,
  onImportJsonText,
  onParseSpreadsheetFile,
  onParseSpreadsheetText,
  onCommitImportedTransactions,
  onToast,
  onClose,
}: SettingsModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const sheetInputRef = useRef<HTMLInputElement | null>(null);

  const [copiedJson, setCopiedJson] = useState(false);
  const [pasteMode, setPasteMode] = useState<'none' | 'table' | 'json'>('none');
  const [pasteValue, setPasteValue] = useState('');
  const [parsingSheet, setParsingSheet] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    sourceName: string;
    result: SmartImportResult;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setPasteMode('none');
      setPasteValue('');
      setPendingImport(null);
      setCopiedJson(false);
      setParsingSheet(false);
    }
  }, [open]);

  if (!open) return null;

  const countryPack = countryById(countryId);
  const allowedLangs = countryPack.langs;

  const styles: Array<{ id: UiStyle; label: string }> = [
    { id: 'base', label: dict.styleBase },
    { id: 'minimal', label: dict.styleMinimal },
    { id: 'glass', label: dict.styleGlass },
    { id: 'neomorph', label: dict.styleNeo },
    { id: 'organic', label: dict.styleOrganic },
    { id: 'gothic', label: dict.styleGothic },
  ];

  const handleCopyJsonClick = async () => {
    const ok = await onCopyJson();
    if (ok) {
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 2000);
    }
  };

  const handleSheetFileSelected = async (file: File) => {
    setParsingSheet(true);
    try {
      const result = await onParseSpreadsheetFile(file);
      if (result.transactions.length === 0) {
        onToast(
          pickLang(
            lang,
            'Could not find rows with amounts in this file',
            'Не удалось найти строки с суммами в файле',
            'Не вдалося знайти рядки із сумами у файлі'
          )
        );
      } else {
        setPendingImport({ sourceName: file.name, result });
        setPasteMode('none');
      }
    } catch {
      onToast(
        pickLang(
          lang,
          'Could not read spreadsheet file',
          'Ошибка чтения файла таблицы',
          'Помилка читання файлу таблиці'
        )
      );
    } finally {
      setParsingSheet(false);
    }
  };

  const handleAnalyzePasted = () => {
    const raw = pasteValue.trim();
    if (!raw) return;
    if (pasteMode === 'json') {
      const ok = onImportJsonText(raw);
      if (ok) {
        setPasteMode('none');
        setPasteValue('');
      }
      return;
    }
    const result = onParseSpreadsheetText(raw);
    if (result.transactions.length === 0) {
      onToast(
        pickLang(
          lang,
          'No amounts detected in pasted table',
          'В вставленном тексте не найдены суммы',
          'У вставленому тексті не знайдено сум'
        )
      );
      return;
    }
    setPendingImport({
      sourceName: pickLang(lang, 'Pasted table', 'Вставленная таблица', 'Вставлена таблиця'),
      result,
    });
    setPasteMode('none');
    setPasteValue('');
  };

  const handleConfirmSmartImport = () => {
    if (!pendingImport) return;
    onCommitImportedTransactions(pendingImport.result.transactions);
    setPendingImport(null);
  };

  // Summary metrics for smart import preview
  const previewStats = pendingImport
    ? (() => {
        const txs = pendingImport.result.transactions;
        let incUAH = 0;
        let expUAH = 0;
        let minDate = txs[0]?.date || '';
        let maxDate = txs[0]?.date || '';
        txs.forEach((t) => {
          if (t.type === 'income') incUAH += t.amountUAH;
          else expUAH += t.amountUAH;
          if (t.date && (!minDate || t.date < minDate)) minDate = t.date;
          if (t.date && (!maxDate || t.date > maxDate)) maxDate = t.date;
        });
        return { incUAH, expUAH, minDate, maxDate };
      })()
    : null;

  return (
    <div
      id="settings-modal"
      className="fixed inset-0 z-[115] flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={dict.settings}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="app-surface w-full max-w-md max-h-[92vh] overflow-y-auto p-4 space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black text-base truncate">⚙️ {dict.settings}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
            className="w-8 h-8 rounded-full app-subsurface flex items-center justify-center text-muted shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Country & Language */}
        <div className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-extrabold text-muted mb-1">
              🌍 {pickLang(lang, 'Country', 'Страна', 'Країна')}
            </label>
            <select
              data-testid="settings-country-select"
              value={countryId}
              onChange={(e) => onChangeCountry(e.target.value)}
              className="app-input w-full px-3 py-2 text-xs font-extrabold cursor-pointer"
            >
              {COUNTRY_PRESETS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.flag} {c.native}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-extrabold text-muted mb-1">
              🗣️ {pickLang(lang, 'Language', 'Язык', 'Мова')}
            </label>
            {allowedLangs.length === 1 ? (
              <div
                data-testid="settings-lang-single"
                className="app-input w-full px-3 py-2 text-xs font-extrabold flex items-center gap-1.5"
              >
                {LANG_META[allowedLangs[0]].flag} {LANG_META[allowedLangs[0]].label}
              </div>
            ) : allowedLangs.length === 2 ? (
              <div data-testid="settings-lang-buttons" className="grid grid-cols-2 gap-1.5">
                {allowedLangs.map((code) => (
                  <button
                    key={code}
                    type="button"
                    data-lang-option={code}
                    onClick={() => onChangeLang(code)}
                    className={`py-2 px-2 rounded-[var(--radius-sub)] text-xs font-extrabold border truncate transition-all ${
                      lang === code
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                        : 'app-subsurface hover:opacity-90'
                    }`}
                  >
                    {LANG_META[code].flag} {LANG_META[code].label}
                  </button>
                ))}
              </div>
            ) : (
              <select
                data-testid="settings-lang-select"
                value={allowedLangs.includes(lang) ? lang : countryPack.defLang}
                onChange={(e) => onChangeLang(e.target.value as LangCode)}
                className="app-input w-full px-3 py-2 text-xs font-extrabold cursor-pointer"
              >
                {allowedLangs.map((code) => (
                  <option key={code} value={code}>
                    {LANG_META[code].flag} {LANG_META[code].label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Default currency */}
        <div>
          <label className="block text-[11px] font-extrabold text-muted mb-1.5">{dict.defCurr}</label>
          <div className="grid grid-cols-4 gap-1.5">
            {availableCurrencies.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onChangeDefaultCurrency(c)}
                className={`py-2 rounded-[var(--radius-sub)] text-xs font-black border transition-all ${
                  defaultCurrency === c
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                    : 'app-subsurface hover:opacity-90'
                }`}
              >
                {CURR_META[c].flag} {c}
              </button>
            ))}
          </div>
        </div>

        {/* UI Scale (85% – 125%) with one-tap 100% reset */}
        <div className="app-subsurface p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span>{dict.scale}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="settings-scale-reset-100"
                onClick={() => onChangeUiScale(100)}
                className="px-2 py-0.5 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-600 dark:text-indigo-300 text-[10px] font-black transition-colors cursor-pointer"
              >
                100%
              </button>
              <span
                data-testid="settings-scale-value"
                className="tabular-nums text-indigo-600 dark:text-indigo-300 font-black min-w-[3ch] text-right"
              >
                {uiScale}%
              </span>
            </div>
          </div>
          <input
            type="range"
            min={85}
            max={125}
            step={5}
            value={uiScale}
            onChange={(e) => onChangeUiScale(Number(e.target.value))}
            aria-label={dict.scale}
            className="w-full accent-indigo-600 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] font-bold text-muted">
            <span>85%</span>
            <span>100%</span>
            <span>115%</span>
            <span>125%</span>
          </div>
        </div>

        {/* UI Style Grid */}
        <div>
          <div className="text-[11px] font-extrabold text-muted mb-1.5">🎨 {dict.styleTitle}</div>
          <div className="grid grid-cols-2 gap-2.5">
            {styles.map((st) => {
              const art = STYLE_ART[st.id];
              const isActive = uiStyle === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  data-testid={`style-card-${st.id}`}
                  onClick={() => onChangeUiStyle(st.id)}
                  style={{ background: art.fallback }}
                  className={`style-card-btn group relative overflow-hidden h-[72px] w-full p-0 text-left transition-all ${
                    isActive ? 'active' : ''
                  }`}
                >
                  <img
                    src={art.bg}
                    alt={st.label}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/28 to-slate-950/10"
                  />
                  <span
                    aria-hidden="true"
                    className="style-active-check absolute top-2 right-2 w-5 h-5 rounded-full bg-indigo-500 text-white shadow-md items-center justify-center ring-2 ring-white/85"
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span className="relative z-10 flex h-full w-full items-end px-2.5 pb-2">
                    <span className="text-xs font-black text-white leading-tight tracking-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] truncate">
                      {st.label}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Data Export / Import & Smart Excel Parser */}
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-extrabold text-muted">
            💾 {pickLang(lang, 'Data & Smart Import', 'Данные и умный импорт', 'Дані та розумний імпорт')}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="settings-export-json"
              onClick={onExportJson}
              className="app-subsurface py-2 px-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="truncate">{dict.exportJson}</span>
            </button>
            <button
              type="button"
              data-testid="settings-import-json"
              onClick={() => jsonInputRef.current?.click()}
              className="app-subsurface py-2 px-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">{dict.importJson}</span>
            </button>
          </div>

          {/* Primary Smart Excel Upload button */}
          <button
            type="button"
            data-testid="settings-import-excel"
            disabled={parsingSheet}
            onClick={() => sheetInputRef.current?.click()}
            className="w-full app-subsurface py-2.5 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer border border-teal-500/25"
          >
            <FileSpreadsheet className="w-4 h-4 text-teal-500 shrink-0" />
            <span className="truncate">
              {parsingSheet
                ? pickLang(lang, 'Analyzing table...', 'Анализ таблицы...', 'Аналіз таблиці...')
                : dict.csv}
            </span>
          </button>

          {/* Compact fallback actions for clipboard / WebView */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              data-testid="settings-copy-json"
              onClick={handleCopyJsonClick}
              className="app-subsurface py-1.5 px-2 text-[10px] font-extrabold flex items-center justify-center gap-1 text-muted hover:opacity-90 cursor-pointer"
            >
              {copiedJson ? <Check className="w-3 h-3 text-emerald-500 shrink-0" /> : <Copy className="w-3 h-3 shrink-0" />}
              <span className="truncate">
                {copiedJson
                  ? pickLang(lang, 'Copied', 'Скопировано', 'Скопійовано')
                  : pickLang(lang, 'Copy JSON', 'Копир. JSON', 'Копіюв. JSON')}
              </span>
            </button>
            <button
              type="button"
              data-testid="settings-paste-table-toggle"
              onClick={() => {
                setPasteMode((m) => (m === 'table' ? 'none' : 'table'));
                setPasteValue('');
              }}
              className={`app-subsurface py-1.5 px-2 text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
                pasteMode === 'table' ? 'ring-1 ring-teal-500 text-teal-600 dark:text-teal-300' : 'text-muted'
              }`}
            >
              <ClipboardPaste className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {pickLang(lang, 'Paste table', 'Вставить табл.', 'Вставити табл.')}
              </span>
            </button>
            <button
              type="button"
              data-testid="settings-paste-json-toggle"
              onClick={() => {
                setPasteMode((m) => (m === 'json' ? 'none' : 'json'));
                setPasteValue('');
              }}
              className={`app-subsurface py-1.5 px-2 text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
                pasteMode === 'json' ? 'ring-1 ring-indigo-500 text-indigo-600 dark:text-indigo-300' : 'text-muted'
              }`}
            >
              <ClipboardPaste className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {pickLang(lang, 'Paste JSON', 'Вставить JSON', 'Вставити JSON')}
              </span>
            </button>
          </div>

          {/* Paste fallback textarea */}
          {pasteMode !== 'none' && (
            <div className="app-subsurface p-2.5 space-y-2 border border-indigo-500/20">
              <textarea
                rows={4}
                data-testid="settings-paste-textarea"
                value={pasteValue}
                onChange={(e) => setPasteValue(e.target.value)}
                placeholder={
                  pasteMode === 'json'
                    ? pickLang(
                        lang,
                        'Paste NeuroMint JSON backup here...',
                        'Вставьте резервную копию JSON сюда...',
                        'Вставте резервну копію JSON сюди...'
                      )
                    : pickLang(
                        lang,
                        'Paste cells copied from Excel / Google Sheets (dates, comments, amounts)...',
                        'Вставьте ячейки из Excel / Google Таблиц (даты, статьи, суммы)...',
                        'Вставте клітинки з Excel / Google Таблиць (дати, статті, суми)...'
                      )
                }
                className="app-input w-full px-2.5 py-2 text-[11px] font-mono resize-y"
              />
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPasteMode('none');
                    setPasteValue('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-muted"
                >
                  {pickLang(lang, 'Cancel', 'Отмена', 'Скасувати')}
                </button>
                <button
                  type="button"
                  data-testid="settings-paste-apply"
                  onClick={handleAnalyzePasted}
                  disabled={!pasteValue.trim()}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-black bg-indigo-600 text-white disabled:opacity-40"
                >
                  {pasteMode === 'json'
                    ? pickLang(lang, 'Import JSON', 'Импортировать JSON', 'Імпортувати JSON')
                    : pickLang(lang, 'Parse table', 'Распознать таблицу', 'Розпізнати таблицю')}
                </button>
              </div>
            </div>
          )}

          {/* Smart Excel Preview Confirmation Card */}
          {pendingImport && previewStats && (
            <div
              data-testid="smart-import-preview"
              className="app-subsurface p-3 space-y-2.5 border border-teal-500/35"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-teal-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-black truncate">{pendingImport.sourceName}</div>
                    <div className="text-[10px] font-bold text-muted">
                      {layoutLabel(pendingImport.result.detectedLayout, lang)} ·{' '}
                      {pendingImport.result.transactions.length}{' '}
                      {pickLang(lang, 'rows', 'опер.', 'опер.')}
                      {previewStats.minDate
                        ? ` · ${previewStats.minDate.slice(8, 10)}.${previewStats.minDate.slice(5, 7)}–${previewStats.maxDate.slice(8, 10)}.${previewStats.maxDate.slice(5, 7)}`
                        : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-muted hover:opacity-80"
                  aria-label={pickLang(lang, 'Cancel', 'Отмена', 'Скасувати')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-extrabold tabular-nums">
                <div className="px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  ↑ +{formatMoney(previewStats.incUAH, lang, defaultCurrency, rates, false)}
                </div>
                <div className="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                  ↓ −{formatMoney(previewStats.expUAH, lang, defaultCurrency, rates, false)}
                </div>
              </div>

              <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                {pendingImport.result.transactions.slice(0, 5).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-2 text-[10px] py-1 border-b border-slate-500/10 last:border-b-0"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-mono text-muted mr-1.5">{tx.date}</span>
                      <span className="font-extrabold truncate">{tx.title}</span>
                      <span className="text-muted ml-1">({getCategoryDisplayName(tx.category, lang)})</span>
                    </div>
                    <span
                      className={`font-black tabular-nums shrink-0 ${
                        tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '−'}
                      {tx.amount} {tx.currency}
                    </span>
                  </div>
                ))}
                {pendingImport.result.transactions.length > 5 && (
                  <div className="text-[10px] font-bold text-muted text-center pt-0.5">
                    +{pendingImport.result.transactions.length - 5}{' '}
                    {pickLang(lang, 'more items', 'ещё записей', 'ще записів')}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="px-3 py-2 rounded-xl text-xs font-extrabold app-subsurface text-muted"
                >
                  {pickLang(lang, 'Cancel', 'Отмена', 'Скасувати')}
                </button>
                <button
                  type="button"
                  data-testid="smart-import-confirm"
                  onClick={handleConfirmSmartImport}
                  className="flex-1 py-2 px-3 rounded-xl text-xs font-black text-white bg-teal-600 hover:bg-teal-700 shadow-sm"
                >
                  {pickLang(
                    lang,
                    `Import ${pendingImport.result.transactions.length} items`,
                    `Импортировать (${pendingImport.result.transactions.length})`,
                    `Імпортувати (${pendingImport.result.transactions.length})`
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Hidden file inputs — off-screen opacity-0 rather than display:none for best Android WebView compatibility */}
          <input
            ref={jsonInputRef}
            data-testid="settings-json-file-input"
            type="file"
            accept=".json,application/json,text/plain"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportJsonFile(f);
              e.target.value = '';
            }}
          />
          <input
            ref={sheetInputRef}
            data-testid="settings-excel-file-input"
            type="file"
            accept=".xlsx,.xls,.ods,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/plain"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleSheetFileSelected(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </div>
  );
}
