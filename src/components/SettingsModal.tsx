import React, { useRef } from 'react';
import { Check, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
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
  pickLang,
} from '../data/constants';
import type { CurrencyCode, LangCode, UiStyle } from '../types';

export interface SettingsModalProps {
  open: boolean;
  lang: LangCode;
  countryId: string;
  defaultCurrency: CurrencyCode;
  availableCurrencies: CurrencyCode[];
  uiScale: number;
  uiStyle: UiStyle;
  onChangeCountry: (countryId: string) => void;
  onChangeLang: (lang: LangCode) => void;
  onChangeDefaultCurrency: (curr: CurrencyCode) => void;
  onChangeUiScale: (scale: number) => void;
  onChangeUiStyle: (style: UiStyle) => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onImportCsvFile: (file: File) => void;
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

export function SettingsModal({
  open,
  lang,
  countryId,
  defaultCurrency,
  availableCurrencies,
  uiScale,
  uiStyle,
  onChangeCountry,
  onChangeLang,
  onChangeDefaultCurrency,
  onChangeUiScale,
  onChangeUiStyle,
  onExportJson,
  onImportJsonFile,
  onImportCsvFile,
  onClose,
}: SettingsModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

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

        {/* Country (full-width so long names like United States / United Kingdom always fit cleanly) & Language */}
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

        {/* UI Style Grid with Full-Bleed Thematic Designer Backgrounds */}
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

        {/* Data Export / Import */}
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="app-subsurface py-2 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-90"
            >
              <Download className="w-3.5 h-3.5 text-indigo-500" />
              <span className="truncate">{dict.exportJson}</span>
            </button>
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="app-subsurface py-2 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-90"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-500" />
              <span className="truncate">{dict.importJson}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="w-full app-subsurface py-2 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-90"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-teal-500 shrink-0" />
            <span className="truncate">{dict.csv}</span>
          </button>

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportJsonFile(f);
              e.target.value = '';
            }}
          />
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportCsvFile(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </div>
  );
}
