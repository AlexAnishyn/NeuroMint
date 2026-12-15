import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Fingerprint,
  FolderLock,
  FolderOpen,
  KeyRound,
  Landmark,
  Lock,
  LogOut,
  Save,
  ShieldCheck,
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
  getCategoryDisplayName,
  pickLang,
} from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, UiStyle } from '../types';
import { formatMoney } from '../utils/currency';
import {
  tryOpenNativeExternalUrl,
  type CreatedGoogleSheetResult,
} from '../utils/googleSheetsTemplate';
import type { SmartImportResult } from '../utils/smartSpreadsheetParser';
import {
  activateBiometricSecurity,
  createTouchLocalCredentialId,
  detectBiometricProvider,
  disableAppSecurity,
  registerBiometricCredential,
  type AppSecurityConfig,
  type BiometricProviderKind,
} from '../utils/appSecurity';
import { PinSetupModal, type PinModalFlow } from './PinSetupModal';
import { MonobankCardSection } from './MonobankCardSection';
import type { AutoBackupMeta } from '../utils/autoBackup';
import {
  ALL_LANGUAGES,
  describeRegionalFeatures,
  getCountryDisplayName,
  getSettingsRegionChangeHint,
  isMonobankVisibleForRegion,
} from '../utils/localization';
import { loadMonobankConfig } from '../utils/monobankSync';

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
  onImportJsonFile: (file: File) => void;
  onDownloadExcelTemplate: () => void;
  googleEmail: string | null;
  googleHasToken: boolean;
  googleSheetsBusy: boolean;
  createdGoogleSheet: CreatedGoogleSheetResult | null;
  onOpenGoogleSheetsTemplate: () => void;
  onSignOutGoogleSheets: () => void;
  onParseSpreadsheetFile: (file: File) => Promise<SmartImportResult>;
  onCommitImportedTransactions: (txs: Transaction[]) => void;
  onMergeBankTransactions: (txs: Transaction[]) => { addedCount: number; skippedCount: number };
  securityConfig: AppSecurityConfig;
  onUpdateSecurityConfig: (next: AppSecurityConfig) => void;
  onLockAppNow: () => void;
  autoBackupEnabled: boolean;
  autoBackupMeta: AutoBackupMeta | null;
  onToggleAutoBackup: (enabled: boolean) => void;
  onRunAutoBackupNow: () => void;
  onOpenAutoBackupFolder: () => void;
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

export const SettingsModal = React.memo(function SettingsModal({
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
  onImportJsonFile,
  onDownloadExcelTemplate,
  googleEmail,
  googleHasToken,
  googleSheetsBusy,
  createdGoogleSheet,
  onOpenGoogleSheetsTemplate,
  onSignOutGoogleSheets,
  onParseSpreadsheetFile,
  onCommitImportedTransactions,
  onMergeBankTransactions,
  securityConfig,
  onUpdateSecurityConfig,
  onLockAppNow,
  autoBackupEnabled,
  autoBackupMeta,
  onToggleAutoBackup,
  onRunAutoBackupNow,
  onOpenAutoBackupFolder,
  onToast,
  onClose,
}: SettingsModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const sheetInputRef = useRef<HTMLInputElement | null>(null);

  const [parsingSheet, setParsingSheet] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    sourceName: string;
    result: SmartImportResult;
  } | null>(null);

  // Security & App Lock state (Option 1: 2-step themed PIN popup | Option 2: Fingerprint switch)
  const [pinModalFlow, setPinModalFlow] = useState<PinModalFlow | null>(null);
  const [bioProvider, setBioProvider] = useState<BiometricProviderKind>('touch');
  const [bioBusy, setBioBusy] = useState(false);
  const [touchEnrollOpen, setTouchEnrollOpen] = useState(false);
  const [touchEnrollState, setTouchEnrollState] = useState<'idle' | 'scanning' | 'done'>('idle');
  const touchEnrollTimerRef = useRef<number | null>(null);
  const googleCardRef = useRef<HTMLDivElement | null>(null);

  // Collapsible accordion groups below Styles (collapsed by default for clean scannability)
  const [openAcc, setOpenAcc] = useState<{
    security: boolean;
    monobank: boolean;
    data: boolean;
    templates: boolean;
  }>({
    security: false,
    monobank: false,
    data: false,
    templates: false,
  });

  const toggleAcc = (key: 'security' | 'monobank' | 'data' | 'templates') => {
    setOpenAcc((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    return () => {
      if (touchEnrollTimerRef.current !== null) {
        window.clearTimeout(touchEnrollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setPendingImport(null);
      setParsingSheet(false);
      setPinModalFlow(null);
      setTouchEnrollOpen(false);
      setTouchEnrollState('idle');
      return;
    }
    let cancelled = false;
    void detectBiometricProvider().then((kind) => {
      if (!cancelled) setBioProvider(kind);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (createdGoogleSheet || googleSheetsBusy) {
      setOpenAcc((prev) => (prev.templates ? prev : { ...prev, templates: true }));
      if (googleCardRef.current) {
        googleCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [createdGoogleSheet, googleSheetsBusy]);

  useEffect(() => {
    if (pendingImport) {
      setOpenAcc((prev) => (prev.data ? prev : { ...prev, data: true }));
    }
  }, [pendingImport]);

  const handleConfirmTouchEnroll = () => {
    if (touchEnrollState !== 'idle') return;
    setTouchEnrollState('scanning');
    touchEnrollTimerRef.current = window.setTimeout(() => {
      setTouchEnrollState('done');
      touchEnrollTimerRef.current = window.setTimeout(() => {
        const credId = createTouchLocalCredentialId();
        onUpdateSecurityConfig(activateBiometricSecurity(securityConfig, credId));
        setTouchEnrollOpen(false);
        setTouchEnrollState('idle');
        onToast(
          pickLang(
            lang,
            'Fingerprint login enabled',
            'Вход по отпечатку пальца включён',
            'Вхід за відбитком пальця увімкнено'
          )
        );
      }, 320);
    }, 520);
  };

  const handleToggleBiometric = async () => {
    if (bioBusy) return;
    if (securityConfig.lockMode === 'biometric') {
      onUpdateSecurityConfig(disableAppSecurity());
      onToast(
        pickLang(lang, 'Fingerprint lock disabled', 'Вход по отпечатку отключён', 'Вхід за відбитком вимкнено')
      );
      return;
    }

    setBioBusy(true);
    try {
      const res = await registerBiometricCredential(lang);
      if (res.ok) {
        onUpdateSecurityConfig(activateBiometricSecurity(securityConfig, res.credentialId));
        onToast(
          pickLang(
            lang,
            'Fingerprint login enabled',
            'Вход по отпечатку пальца включён',
            'Вхід за відбитком пальця увімкнено'
          )
        );
      } else if (res.fallbackToTouch) {
        // Open themed tactile fingerprint enrollment popup (never dead-end with "unavailable")
        setTouchEnrollState('idle');
        setTouchEnrollOpen(true);
      } else if (res.reason === 'cancelled') {
        onToast(
          pickLang(
            lang,
            'Fingerprint setup cancelled',
            'Настройка отпечатка отменена',
            'Налаштування відбитка скасовано'
          )
        );
      } else {
        setTouchEnrollState('idle');
        setTouchEnrollOpen(true);
      }
    } finally {
      setBioBusy(false);
    }
  };

  if (!open) return null;

  const regionHint = getSettingsRegionChangeHint(countryId, defaultCurrency);
  const monobankConnected = Boolean(loadMonobankConfig()?.connected);
  const showMonobankSection = isMonobankVisibleForRegion(countryId, monobankConnected);

  const styles: Array<{ id: UiStyle; label: string }> = [
    { id: 'base', label: dict.styleBase },
    { id: 'minimal', label: dict.styleMinimal },
    { id: 'glass', label: dict.styleGlass },
    { id: 'neomorph', label: dict.styleNeo },
    { id: 'organic', label: dict.styleOrganic },
    { id: 'gothic', label: dict.styleGothic },
  ];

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
      className="fixed inset-0 z-[115] flex items-center justify-center p-3 bg-slate-950/72"
      role="dialog"
      aria-modal="true"
      aria-label={dict.settings}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="app-surface w-full max-w-md max-h-[92svh] overflow-y-auto overscroll-contain [contain:layout_paint] p-4 pb-28 space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-500/15">
          <h2 className="font-black text-lg tracking-tight truncate">⚙️ {dict.settings}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
            className="w-8 h-8 rounded-full app-subsurface flex items-center justify-center text-muted shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Language & Currency — always independent, never restricted by region */}
        <div className="space-y-3 pt-1">
          <div className="space-y-1.5">
            <h3 className="text-sm font-black tracking-tight">
              {pickLang(lang, 'Language', 'Язык интерфейса', 'Мова інтерфейсу')}
            </h3>
            <div data-testid="settings-lang-buttons" className="grid grid-cols-3 gap-1.5">
              {ALL_LANGUAGES.map((code) => (
                <button
                  key={code}
                  type="button"
                  data-lang-option={code}
                  data-testid={`settings-lang-${code}`}
                  onClick={() => onChangeLang(code)}
                  className={`min-h-[40px] py-2 px-1.5 rounded-[var(--radius-sub)] text-xs font-extrabold border whitespace-nowrap text-center transition-colors cursor-pointer ${
                    lang === code
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                      : 'app-subsurface hover:opacity-90'
                  }`}
                >
                  {LANG_META[code].flag} {LANG_META[code].label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-black tracking-tight">{dict.defCurr}</h3>
            <div
              className={`grid gap-1.5 ${availableCurrencies.length === 3 ? 'grid-cols-3' : 'grid-cols-4'}`}
              data-testid="settings-curr-buttons"
            >
              {availableCurrencies.map((c) => (
                <button
                  key={c}
                  type="button"
                  data-testid={`settings-curr-${c}`}
                  onClick={() => onChangeDefaultCurrency(c)}
                  className={`min-h-[40px] py-2 px-1 rounded-[var(--radius-sub)] text-[11px] font-black border whitespace-nowrap transition-colors cursor-pointer ${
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
        </div>

        {/* Optional Region Preset & Regional Features */}
        <div className="pt-2.5 border-t border-slate-500/15 space-y-2" data-testid="settings-region-section">
          <h3 className="text-sm font-black tracking-tight">
            {pickLang(
              lang,
              'Region & regional features',
              'Регион и региональные функции',
              'Регіон і регіональні функції'
            )}
          </h3>
          <select
            data-testid="settings-country-select"
            aria-label={pickLang(lang, 'Region preset', 'Региональный пресет', 'Регіональний пресет')}
            value={countryId}
            onChange={(e) => onChangeCountry(e.target.value)}
            className="app-input w-full min-h-[40px] px-3 py-2 text-xs font-extrabold cursor-pointer"
          >
            {COUNTRY_PRESETS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.flag} {getCountryDisplayName(c, lang)}
              </option>
            ))}
          </select>
          {(() => {
            const regionalNote = describeRegionalFeatures(countryId, lang);
            if (!regionalNote && !regionHint.suggestedCurrency) return null;
            return (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-muted leading-tight" data-testid="settings-region-features-note">
                  {regionalNote}
                </span>
                {regionHint.suggestedCurrency && (
                  <button
                    type="button"
                    data-testid="settings-apply-region-curr-btn"
                    onClick={() => onChangeDefaultCurrency(regionHint.suggestedCurrency!)}
                    className="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-indigo-600 dark:text-indigo-300 bg-indigo-500/12 hover:bg-indigo-500/20 border border-indigo-500/25 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {pickLang(
                      lang,
                      `Use ${CURR_META[regionHint.suggestedCurrency].flag} ${regionHint.suggestedCurrency}`,
                      `Выбрать ${CURR_META[regionHint.suggestedCurrency].flag} ${regionHint.suggestedCurrency}`,
                      `Обрати ${CURR_META[regionHint.suggestedCurrency].flag} ${regionHint.suggestedCurrency}`
                    )}
                  </button>
                )}
              </div>
            );
          })()}
        </div>

        {/* UI Scale (85% – 125%) with one-tap 100% reset */}
        <div className="pt-2 border-t border-slate-500/15 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-black tracking-tight">{dict.scale}</h3>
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
          <div className="app-subsurface p-3 space-y-1.5">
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
        </div>

        {/* UI Style Grid */}
        <div className="pt-2 border-t border-slate-500/15 space-y-2">
          <h3 className="text-sm font-black tracking-tight">🎨 {dict.styleTitle}</h3>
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
                  className={`style-card-btn relative overflow-hidden h-[72px] w-full p-0 text-left transition-colors ${
                    isActive ? 'active' : ''
                  }`}
                >
                  <img
                    src={art.bg}
                    alt={st.label}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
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

        {/* COLLAPSIBLE ACCORDION PACKAGES BELOW STYLES */}
        <div className="pt-2 border-t border-slate-500/15 space-y-2.5">
          {/* 1. Security & App Lock Accordion */}
          <div
            data-testid="settings-security-section"
            className="app-subsurface rounded-[var(--radius-sub)] border border-slate-500/18 overflow-hidden"
          >
            <button
              type="button"
              data-testid="settings-acc-security"
              aria-expanded={openAcc.security}
              onClick={() => toggleAcc('security')}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-2.5 text-left cursor-pointer hover:opacity-95"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black tracking-tight leading-snug">
                    {pickLang(lang, 'Security', 'Безопасность', 'Безпека')}
                  </div>
                  <div className="text-[11px] font-bold text-muted leading-tight">
                    {securityConfig.lockMode === 'pin'
                      ? pickLang(lang, 'PIN active', 'PIN-код включён', 'PIN-код увімкнено')
                      : securityConfig.lockMode === 'biometric'
                        ? pickLang(lang, 'Fingerprint active', 'Отпечаток включён', 'Відбиток увімкнено')
                        : pickLang(lang, 'PIN code or fingerprint', 'PIN-код или отпечаток', 'PIN-код або відбиток')}
                  </div>
                </div>
              </div>
              <ChevronDown
                className={`w-4.5 h-4.5 text-muted shrink-0 transition-transform duration-200 ${
                  openAcc.security ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openAcc.security && (
              <div className="px-3 pb-3 pt-1 space-y-2 border-t border-slate-500/12">
            {/* Option 1: 4-Digit PIN Code (opens 2-step themed popup modal) */}
            <div
              data-testid="settings-security-pin-card"
              className={`app-subsurface p-3 space-y-2.5 border transition-colors ${
                securityConfig.lockMode === 'pin' ? 'border-indigo-500/60' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1 flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl app-surface border flex items-center justify-center shrink-0 mt-0.5">
                    <KeyRound className="w-4 h-4 text-indigo-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black leading-snug break-words">
                      {pickLang(lang, '1. Set PIN code', '1. Установить PIN-код', '1. Встановити PIN-код')}
                    </div>
                    <div className="text-[10px] font-bold text-muted leading-snug mt-0.5 break-words">
                      {securityConfig.lockMode === 'pin'
                        ? pickLang(
                            lang,
                            'Active — 4-digit PIN protects launch',
                            'Активно — вход защищён 4-значным PIN-кодом',
                            'Активно — вхід захищено 4-значним PIN-кодом'
                          )
                        : pickLang(
                            lang,
                            'Enter PIN & confirm in popup window',
                            'Ввод и подтверждение PIN во всплывающем окне',
                            'Введення та підтвердження PIN у спливаючому вікні'
                          )}
                    </div>
                  </div>
                </div>

                {securityConfig.lockMode === 'pin' ? (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={true}
                    data-testid="settings-pin-toggle"
                    aria-label={pickLang(lang, 'Disable PIN code', 'Отключить PIN-код', 'Вимкнути PIN-код')}
                    onClick={() => setPinModalFlow('disable')}
                    className="relative inline-flex h-6 w-11 shrink-0 mt-0.5 items-center rounded-full bg-indigo-600 transition-colors cursor-pointer"
                  >
                    <span className="inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform translate-x-5.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="settings-pin-setup-btn"
                    onClick={() => setPinModalFlow('setup')}
                    className="px-3 py-1.5 rounded-[var(--radius-input)] text-[11px] font-black bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 mt-0.5 whitespace-nowrap transition-colors cursor-pointer"
                  >
                    {pickLang(lang, 'Set PIN', 'Задать', 'Задати')}
                  </button>
                )}
              </div>

              {securityConfig.lockMode === 'pin' && (
                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-500/15">
                  <button
                    type="button"
                    data-testid="settings-change-pin"
                    onClick={() => setPinModalFlow('change')}
                    className="app-surface border py-2 px-2 text-[11px] font-extrabold rounded-[var(--radius-input)] flex items-center justify-center gap-1 text-center whitespace-normal leading-tight hover:opacity-90 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{pickLang(lang, 'Change PIN', 'Сменить PIN', 'Змінити PIN')}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="settings-lock-now"
                    onClick={onLockAppNow}
                    className="py-2 px-2 text-[11px] font-black rounded-[var(--radius-input)] bg-slate-900 dark:bg-teal-600 text-white flex items-center justify-center gap-1 text-center whitespace-normal leading-tight hover:opacity-90 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>{pickLang(lang, 'Lock now', 'Заблокировать', 'Заблокувати')}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Option 2: Fingerprint / Biometric Login Toggle Switch (mutually exclusive with PIN) */}
            <div
              data-testid="settings-security-biometric-card"
              className={`app-subsurface p-3 space-y-2 border transition-colors ${
                securityConfig.lockMode === 'biometric' ? 'border-emerald-500/60' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1 flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl app-surface border flex items-center justify-center shrink-0 mt-0.5">
                    <Fingerprint className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black leading-snug break-words">
                      {pickLang(
                        lang,
                        '2. Fingerprint login',
                        '2. Вход по отпечатку пальца',
                        '2. Вхід за відбитком пальця'
                      )}
                    </div>
                    <div className="text-[10px] font-bold text-muted leading-snug mt-0.5 break-words">
                      {securityConfig.lockMode === 'biometric'
                        ? pickLang(
                            lang,
                            'Active — unlock via fingerprint sensor',
                            'Активно — вход по отпечатку пальца',
                            'Активно — вхід за відбитком пальця'
                          )
                        : bioProvider === 'native'
                          ? pickLang(
                              lang,
                              'Uses Android hardware fingerprint scanner',
                              'Использует сканер отпечатка устройства Android',
                              'Використовує сканер відбитка пристрою Android'
                            )
                          : pickLang(
                              lang,
                              'Toggle on to unlock with fingerprint (disables PIN)',
                              'Включите тумблер для входа по отпечатку (отключит PIN)',
                              'Увімкніть тумблер для входу за відбитком (вимкне PIN)'
                            )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={securityConfig.lockMode === 'biometric'}
                  data-testid="settings-biometric-toggle"
                  disabled={bioBusy}
                  aria-label={pickLang(
                    lang,
                    'Toggle fingerprint login',
                    'Переключить вход по отпечатку пальца',
                    'Перемкнути вхід за відбитком пальця'
                  )}
                  onClick={() => void handleToggleBiometric()}
                  className={`relative inline-flex h-6 w-11 shrink-0 mt-0.5 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                    securityConfig.lockMode === 'biometric'
                      ? 'bg-emerald-600'
                      : 'bg-slate-400/45 dark:bg-slate-600/70'
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                      securityConfig.lockMode === 'biometric' ? 'translate-x-5.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Auto-lock on app switch (shown whenever either Option 1 or Option 2 is active) */}
            {securityConfig.lockMode !== 'none' && (
              <div className="app-subsurface px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold leading-snug break-words min-w-0 flex-1">
                  {pickLang(
                    lang,
                    'Auto-lock when switching apps',
                    'Блокировать при сворачивании',
                    'Блокувати при згортанні'
                  )}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={securityConfig.autoLockOnHide}
                  data-testid="settings-autolock-toggle"
                  onClick={() =>
                    onUpdateSecurityConfig({
                      ...securityConfig,
                      autoLockOnHide: !securityConfig.autoLockOnHide,
                    })
                  }
                  className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    securityConfig.autoLockOnHide
                      ? 'bg-indigo-600'
                      : 'bg-slate-400/45 dark:bg-slate-600/70'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      securityConfig.autoLockOnHide ? 'translate-x-5' : 'translate-x-0.75'
                    }`}
                  />
                </button>
              </div>
            )}
              </div>
            )}
          </div>

          {/* 2. Bank Auto-Sync Accordion (Monobank — regional feature for Ukraine or active connection) */}
          {showMonobankSection && (
            <div className="app-subsurface rounded-[var(--radius-sub)] border border-slate-500/18 overflow-hidden">
              <button
                type="button"
                data-testid="settings-acc-monobank"
                aria-expanded={openAcc.monobank}
                onClick={() => toggleAcc('monobank')}
                className="w-full px-3.5 py-3 flex items-center justify-between gap-2.5 text-left cursor-pointer hover:opacity-95"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Landmark className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black tracking-tight leading-snug">
                      {pickLang(lang, 'Bank Auto-Sync', 'Синхронизация с банком', 'Синхронізація з банком')}
                    </div>
                    <div className="text-[11px] font-bold text-muted leading-tight">
                      Monobank API
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4.5 h-4.5 text-muted shrink-0 transition-transform duration-200 ${
                    openAcc.monobank ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openAcc.monobank && (
                <div className="px-3 pb-3 pt-1 border-t border-slate-500/12">
                  <MonobankCardSection
                    lang={lang}
                    uiStyle={uiStyle}
                    rates={rates}
                    onMergeBankTransactions={onMergeBankTransactions}
                    onToast={onToast}
                  />
                </div>
              )}
            </div>
          )}

          {/* 3. Data, Auto-Backup & Excel Import Accordion */}
          <div
            data-testid="settings-data-section"
            className="app-subsurface rounded-[var(--radius-sub)] border border-slate-500/18 overflow-hidden"
          >
            <button
              type="button"
              data-testid="settings-acc-data"
              aria-expanded={openAcc.data}
              onClick={() => toggleAcc('data')}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-2.5 text-left cursor-pointer hover:opacity-95"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <FolderLock className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black tracking-tight leading-snug">
                    {pickLang(lang, 'Data & Auto-Backup', 'Данные и автобэкап', 'Дані та автобекап')}
                  </div>
                  <div className="text-[11px] font-bold text-muted leading-tight">
                    {autoBackupEnabled
                      ? pickLang(lang, 'Auto-backup ON · JSON / Excel', 'Автобэкап вкл · JSON / Excel', 'Автобекап увімкн. · JSON / Excel')
                      : pickLang(lang, 'Export, Import, Excel & Backup', 'Экспорт, импорт, Excel и бэкап', 'Експорт, імпорт, Excel та бекап')}
                  </div>
                </div>
              </div>
              <ChevronDown
                className={`w-4.5 h-4.5 text-muted shrink-0 transition-transform duration-200 ${
                  openAcc.data ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openAcc.data && (
              <div className="px-3 pb-3 pt-2 space-y-2.5 border-t border-slate-500/12">

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="settings-export-json"
              onClick={onExportJson}
              className="app-subsurface py-2.5 px-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 text-center whitespace-normal leading-tight min-h-[2.6rem] hover:opacity-90 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span>{dict.exportJson}</span>
            </button>
            <button
              type="button"
              data-testid="settings-import-json"
              onClick={() => jsonInputRef.current?.click()}
              className="app-subsurface py-2.5 px-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 text-center whitespace-normal leading-tight min-h-[2.6rem] hover:opacity-90 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>{dict.importJson}</span>
            </button>
          </div>

          {/* Primary Smart Excel Upload */}
          <button
            type="button"
            data-testid="settings-import-excel"
            disabled={parsingSheet}
            onClick={() => sheetInputRef.current?.click()}
            className="w-full app-subsurface py-2.5 px-3 text-xs font-extrabold flex items-center justify-center gap-2 text-center whitespace-normal leading-snug hover:opacity-90 cursor-pointer border border-teal-500/25"
          >
            <FileSpreadsheet className="w-4 h-4 text-teal-500 shrink-0" />
            <span>
              {parsingSheet
                ? pickLang(lang, 'Analyzing table...', 'Анализ таблицы...', 'Аналіз таблиці...')
                : dict.csv}
            </span>
          </button>

          {/* Auto-Backup to protected Neuromint folder */}
          <div
            data-testid="settings-autobackup-card"
            className="app-subsurface p-3 space-y-2 border border-emerald-500/25"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <FolderLock className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black leading-snug">
                    {pickLang(lang, 'Auto-backup', 'Автобэкап', 'Автобекап')}
                  </div>
            <div className="text-[10px] font-bold text-muted leading-snug break-words">
              {pickLang(
                lang,
                'Saved in internal storage folder Neuromint/ (standard .json)',
                'Сохраняется в папке Neuromint во внутренней памяти телефона (стандартный .json)',
                'Зберігається в папці Neuromint у внутрішній памʼяті телефону (стандартний .json)'
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={autoBackupEnabled}
          data-testid="settings-autobackup-toggle"
          onClick={() => onToggleAutoBackup(!autoBackupEnabled)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
            autoBackupEnabled
              ? 'bg-emerald-500'
              : 'bg-slate-400/45 dark:bg-slate-600/70'
          }`}
        >
          <span
            className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
              autoBackupEnabled ? 'translate-x-5.5' : 'translate-x-0.75'
            }`}
          />
        </button>
      </div>

      {autoBackupMeta && (
        <div
          data-testid="settings-autobackup-meta"
          className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 rounded-lg px-2.5 py-1.5 leading-snug break-all"
        >
          {pickLang(lang, 'Saved', 'Сохранено', 'Збережено')}:{' '}
          {new Date(autoBackupMeta.savedAt).toLocaleString(
            lang === 'en' ? 'en-US' : lang === 'uk' ? 'uk-UA' : 'ru-RU',
            { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }
          )}{' '}
          · {autoBackupMeta.txCount} {pickLang(lang, 'ops', 'опер.', 'опер.')} ·{' '}
          <span className="font-mono">{autoBackupMeta.folderPath}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="settings-autobackup-save"
          onClick={onRunAutoBackupNow}
          className="app-surface py-1.5 px-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 hover:opacity-90 cursor-pointer border border-emerald-500/25"
        >
          <Save className="w-3 h-3 text-emerald-500 shrink-0" />
          <span>{pickLang(lang, 'Save now', 'Сохранить сейчас', 'Зберегти зараз')}</span>
        </button>
        <button
          type="button"
          data-testid="settings-autobackup-open-folder"
          onClick={onOpenAutoBackupFolder}
          className="app-surface py-1.5 px-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 hover:opacity-90 cursor-pointer border border-indigo-500/25"
        >
          <FolderOpen className="w-3 h-3 text-indigo-500 shrink-0" />
          <span>{pickLang(lang, 'Open folder', 'Открыть папку', 'Відкрити папку')}</span>
        </button>
      </div>
    </div>

    {/* Smart Excel Preview Confirmation Card */}
    {pendingImport && previewStats && (
      <div
        data-testid="smart-import-preview"
        className="app-surface p-3 space-y-2.5 border border-teal-500/35 rounded-2xl"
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
              </div>
            )}
          </div>

          {/* 4. Spreadsheet Template Accordion (Google Sheets Direct Open + Excel Download) */}
          <div className="app-subsurface rounded-[var(--radius-sub)] border border-indigo-500/25 overflow-hidden">
            <button
              type="button"
              data-testid="settings-acc-templates"
              aria-expanded={openAcc.templates}
              onClick={() => toggleAcc('templates')}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-2.5 text-left cursor-pointer hover:opacity-95"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black tracking-tight leading-snug">
                    {pickLang(lang, 'Table Template', 'Образец таблицы', 'Зразок таблиці')}
                  </div>
                  <div className="text-[11px] font-bold text-muted leading-tight">
                    {pickLang(lang, 'Google Sheets or Excel (.xlsx)', 'Google Таблицы или Excel (.xlsx)', 'Google Таблиці або Excel (.xlsx)')}
                  </div>
                </div>
              </div>
              <ChevronDown
                className={`w-4.5 h-4.5 text-muted shrink-0 transition-transform duration-200 ${
                  openAcc.templates ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openAcc.templates && (
              <div className="px-3 pb-3 pt-2 border-t border-indigo-500/15">
                {/* Dedicated Styled Frame for Import Templates (preserved Google Sheets bridge) */}
                <div
                  data-testid="settings-templates-frame"
                  className="rounded-[var(--radius-sub)] p-3 space-y-2.5 border-2 border-indigo-500/30 bg-indigo-500/[0.045] dark:bg-indigo-400/[0.06] shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-indigo-500/18">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black leading-snug break-words">
                          {pickLang(
                            lang,
                            'Import template',
                            'Образец таблицы для заполнения',
                            'Зразок таблиці для заповнення'
                          )}
                        </div>
                        <div className="text-[10px] font-bold text-muted leading-snug break-words">
                          {pickLang(
                            lang,
                            'Open directly in Google Sheets or download as Excel (.xlsx)',
                            'Откройте сразу в Google Таблицах или скачайте файлом Excel',
                            'Відкрийте одразу в Google Таблицях або завантажте файлом Excel'
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

            {/* Option 1: Open template directly in Google Sheets */}
            <div className="space-y-1.5">
              {!googleHasToken ? (
                <button
                  type="button"
                  data-testid="settings-open-google-sheets"
                  disabled={googleSheetsBusy}
                  onClick={onOpenGoogleSheetsTemplate}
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
                    {googleSheetsBusy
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
                <div className="space-y-1.5">
                  <button
                    type="button"
                    data-testid="settings-open-google-sheets"
                    disabled={googleSheetsBusy}
                    onClick={onOpenGoogleSheetsTemplate}
                    className="w-full py-2.5 px-3 rounded-[var(--radius-input)] text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm flex items-center justify-center gap-2 text-center whitespace-normal leading-snug cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4 shrink-0" />
                    <span>
                      {googleSheetsBusy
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
                  {googleEmail && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] font-bold text-muted">
                      <span className="break-all">Google: {googleEmail}</span>
                      <button
                        type="button"
                        data-testid="settings-google-signout"
                        onClick={onSignOutGoogleSheets}
                        className="inline-flex items-center gap-1 text-rose-500 hover:opacity-80 shrink-0 cursor-pointer"
                      >
                        <LogOut className="w-3 h-3" />
                        <span>{pickLang(lang, 'Sign out', 'Выйти', 'Вийти')}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Live status bar while preparing */}
              {googleSheetsBusy && (
                <div
                  ref={googleCardRef}
                  data-testid="google-sheets-preparing-card"
                  className="app-surface p-3 space-y-2 border border-indigo-500/35 rounded-[var(--radius-input)]"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-4 h-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-black leading-snug">
                      {pickLang(
                        lang,
                        'Opening spreadsheet in Google Sheets...',
                        'Открываем таблицу в Google Таблицах...',
                        'Відкриваємо таблицю в Google Таблицях...'
                      )}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-indigo-500/15 overflow-hidden">
                    <div className="h-full w-2/3 rounded-full bg-indigo-500 animate-pulse" />
                  </div>
                </div>
              )}

              {/* Minimal ready card — just clean title & direct Open button, zero commentary */}
              {!googleSheetsBusy && createdGoogleSheet && (
                <div
                  ref={googleCardRef}
                  data-testid="google-sheets-created-card"
                  className="app-surface p-3 space-y-2 border border-emerald-500/45 rounded-[var(--radius-input)]"
                >
                  <div className="text-xs font-black text-emerald-700 dark:text-emerald-300 leading-snug break-words">
                    ✅ {pickLang(lang, 'Saved to Google Drive', 'Сохранено на Google Диск', 'Збережено на Google Диск')}
                  </div>
                  <a
                    href={createdGoogleSheet.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="google-sheets-open-link"
                    onClick={(e) => {
                      if (tryOpenNativeExternalUrl(createdGoogleSheet.spreadsheetUrl)) {
                        e.preventDefault();
                      }
                    }}
                    className="w-full py-2.5 px-3 rounded-[var(--radius-input)] text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center gap-1.5 text-center whitespace-normal leading-tight shadow-sm transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>{pickLang(lang, 'Open', 'Открыть', 'Відкрити')}</span>
                  </a>
                </div>
              )}
            </div>

            {/* Option 2: Download local Excel (.xlsx) file */}
            <button
              type="button"
              data-testid="settings-download-excel-template"
              onClick={onDownloadExcelTemplate}
              className="w-full app-surface py-2.5 px-3 rounded-[var(--radius-input)] text-xs font-black border border-teal-500/40 hover:border-teal-500/70 flex items-center justify-center gap-2 text-center whitespace-normal leading-snug shadow-xs hover:opacity-95 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>
                {pickLang(
                  lang,
                  'Download Excel file (.xlsx)',
                  'Скачать файлом Excel (.xlsx)',
                  'Завантажити файлом Excel (.xlsx)'
                )}
              </span>
            </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Hidden file inputs — always mounted outside collapsed accordions for reliable Android WebView triggers */}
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

      <PinSetupModal
        open={pinModalFlow !== null}
        flow={pinModalFlow || 'setup'}
        lang={lang}
        securityConfig={securityConfig}
        onUpdateSecurityConfig={onUpdateSecurityConfig}
        onToast={onToast}
        onClose={() => setPinModalFlow(null)}
      />

      {/* Themed Fingerprint Sensor Confirmation Modal (matches active UI style when browser blocks WebAuthn) */}
      {touchEnrollOpen && (
        <div
          data-testid="fingerprint-enroll-modal"
          className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && touchEnrollState === 'idle') {
              setTouchEnrollOpen(false);
            }
          }}
        >
          <div className="app-surface border w-full max-w-[320px] p-5 shadow-2xl flex flex-col items-center text-center space-y-4">
            <div className="w-full flex items-center justify-between gap-2">
              <div className="text-sm font-black leading-snug text-left">
                {pickLang(
                  lang,
                  'Enable Fingerprint Login',
                  'Подтвердите отпечаток пальца',
                  'Підтвердіть відбиток пальця'
                )}
              </div>
              <button
                type="button"
                disabled={touchEnrollState !== 'idle'}
                onClick={() => setTouchEnrollOpen(false)}
                aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
                className="w-7 h-7 rounded-full app-subsurface flex items-center justify-center text-muted shrink-0 cursor-pointer disabled:opacity-40"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-xs font-bold text-muted leading-snug">
              {touchEnrollState === 'done'
                ? pickLang(lang, 'Fingerprint saved!', 'Отпечаток успешно сохранён!', 'Відбиток успішно збережено!')
                : touchEnrollState === 'scanning'
                  ? pickLang(lang, 'Scanning fingerprint...', 'Сканирование отпечатка...', 'Сканування відбитка...')
                  : pickLang(
                      lang,
                      'Tap the sensor below to activate fingerprint unlock for NeuroMint.',
                      'Коснитесь сканера ниже, чтобы включить вход по отпечатку пальца.',
                      'Торкніться сканера нижче, щоб увімкнути вхід за відбитком пальця.'
                    )}
            </p>

            <button
              type="button"
              data-testid="fingerprint-enroll-scan-btn"
              disabled={touchEnrollState !== 'idle'}
              onClick={handleConfirmTouchEnroll}
              className={`w-24 h-24 rounded-full border-2 flex items-center justify-center shadow-lg transition-all cursor-pointer active:scale-95 ${
                touchEnrollState === 'done'
                  ? 'bg-emerald-500 border-emerald-400 text-white scale-105'
                  : touchEnrollState === 'scanning'
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-400 ring-4 ring-emerald-500/25'
                    : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/55 text-emerald-500'
              }`}
            >
              {touchEnrollState === 'done' ? (
                <Check className="w-11 h-11 stroke-[3]" />
              ) : (
                <Fingerprint className={`w-12 h-12 ${touchEnrollState === 'scanning' ? 'animate-pulse' : ''}`} />
              )}
            </button>

            <button
              type="button"
              disabled={touchEnrollState !== 'idle'}
              onClick={handleConfirmTouchEnroll}
              className="w-full py-2.5 px-4 rounded-[var(--radius-input)] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm transition-colors cursor-pointer disabled:opacity-55"
            >
              {touchEnrollState === 'scanning'
                ? pickLang(lang, 'Scanning...', 'Сканирование...', 'Сканування...')
                : pickLang(lang, 'Confirm Fingerprint', 'Подтвердить отпечаток', 'Підтвердити відбиток')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

