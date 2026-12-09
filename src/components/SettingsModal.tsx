import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Fingerprint,
  KeyRound,
  Lock,
  LogOut,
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
  countryById,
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
  generateSalt,
  hashPin,
  isBiometricPlatformAvailable,
  isValidPinFormat,
  registerBiometricCredential,
  verifyPin,
  type AppSecurityConfig,
} from '../utils/appSecurity';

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
  securityConfig: AppSecurityConfig;
  onUpdateSecurityConfig: (next: AppSecurityConfig) => void;
  onLockAppNow: () => void;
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
  securityConfig,
  onUpdateSecurityConfig,
  onLockAppNow,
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

  // Security & App Lock inline state
  type SecurityFlowMode = 'idle' | 'setup' | 'change' | 'disable';
  const [secFlow, setSecFlow] = useState<SecurityFlowMode>('idle');
  const [secCurrentPin, setSecCurrentPin] = useState('');
  const [secNewPin, setSecNewPin] = useState('');
  const [secConfirmPin, setSecConfirmPin] = useState('');
  const [secError, setSecError] = useState<string | null>(null);
  const [secBusy, setSecBusy] = useState(false);
  const [bioAvailable, setBioAvailable] = useState<boolean | null>(null);
  const [bioBusy, setBioBusy] = useState(false);

  const resetSecurityFlow = () => {
    setSecFlow('idle');
    setSecCurrentPin('');
    setSecNewPin('');
    setSecConfirmPin('');
    setSecError(null);
    setSecBusy(false);
  };

  useEffect(() => {
    if (!open) {
      setPendingImport(null);
      setParsingSheet(false);
      resetSecurityFlow();
      return;
    }
    let cancelled = false;
    void isBiometricPlatformAvailable().then((avail) => {
      if (!cancelled) setBioAvailable(avail);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleSaveSecurityPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (secBusy) return;
    setSecError(null);
    setSecBusy(true);
    try {
      if (secFlow === 'disable' || secFlow === 'change') {
        if (!isValidPinFormat(secCurrentPin)) {
          setSecError(
            pickLang(lang, 'Enter your current 4-digit PIN', 'Введите текущий PIN из 4 цифр', 'Введіть поточний PIN з 4 цифр')
          );
          return;
        }
        const ok = await verifyPin(secCurrentPin, securityConfig);
        if (!ok) {
          setSecError(
            pickLang(lang, 'Current PIN is incorrect', 'Неверный текущий PIN-код', 'Невірний поточний PIN-код')
          );
          return;
        }
      }

      if (secFlow === 'disable') {
        onUpdateSecurityConfig({
          ...securityConfig,
          enabled: false,
          pinHash: '',
          pinSalt: '',
          biometricEnabled: false,
          biometricCredentialId: null,
          failedAttempts: 0,
          lockoutUntil: 0,
        });
        resetSecurityFlow();
        onToast(
          pickLang(lang, 'App lock disabled', 'Защита входа отключена', 'Захист входу вимкнено')
        );
        return;
      }

      // setup or change
      if (!isValidPinFormat(secNewPin)) {
        setSecError(
          pickLang(lang, 'PIN must be exactly 4 digits', 'PIN-код должен состоять из 4 цифр', 'PIN-код має складатися з 4 цифр')
        );
        return;
      }
      if (secNewPin !== secConfirmPin) {
        setSecError(
          pickLang(lang, 'PIN codes do not match', 'PIN-коды не совпадают', 'PIN-коди не збігаються')
        );
        return;
      }

      const salt = generateSalt();
      const hash = await hashPin(secNewPin, salt);
      onUpdateSecurityConfig({
        ...securityConfig,
        enabled: true,
        pinSalt: salt,
        pinHash: hash,
        failedAttempts: 0,
        lockoutUntil: 0,
      });
      resetSecurityFlow();
      onToast(
        secFlow === 'change'
          ? pickLang(lang, 'PIN code updated', 'PIN-код обновлён', 'PIN-код оновлено')
          : pickLang(lang, 'PIN protection enabled', 'Вход по PIN-коду включён', 'Вхід за PIN-кодом увімкнено')
      );
    } finally {
      setSecBusy(false);
    }
  };

  const handleToggleBiometric = async () => {
    if (!securityConfig.enabled || bioBusy) return;
    if (securityConfig.biometricEnabled) {
      onUpdateSecurityConfig({
        ...securityConfig,
        biometricEnabled: false,
        biometricCredentialId: null,
      });
      onToast(
        pickLang(lang, 'Fingerprint unlock disabled', 'Вход по отпечатку отключён', 'Вхід за відбитком вимкнено')
      );
      return;
    }

    setBioBusy(true);
    try {
      const res = await registerBiometricCredential(lang);
      if (res.ok) {
        onUpdateSecurityConfig({
          ...securityConfig,
          biometricEnabled: true,
          biometricCredentialId: res.credentialId,
        });
        onToast(
          pickLang(
            lang,
            'Fingerprint / biometric unlock enabled',
            'Вход по отпечатку пальца включён',
            'Вхід за відбитком пальця увімкнено'
          )
        );
      } else {
        onToast(res.reason);
      }
    } finally {
      setBioBusy(false);
    }
  };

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
      <div className="app-surface w-full max-w-md max-h-[92vh] overflow-y-auto overscroll-contain [contain:layout_paint] p-4 space-y-3.5">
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
                    className={`py-2 px-2 rounded-[var(--radius-sub)] text-xs font-extrabold border truncate transition-colors ${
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
                className={`py-2 rounded-[var(--radius-sub)] text-xs font-black border transition-colors ${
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

        {/* Security & App Lock (PIN & Fingerprint) */}
        <div className="space-y-2 pt-1" data-testid="settings-security-section">
          <div className="text-[11px] font-extrabold text-muted flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-500 shrink-0" />
            <span>{pickLang(lang, 'Security', 'Безопасность', 'Безпека')}</span>
          </div>

          <div className="app-subsurface p-3 space-y-2.5">
            {/* Master enable/disable row */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-black flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span className="truncate">
                    {pickLang(lang, 'App Lock (PIN / Fingerprint)', 'Защита входа (PIN / отпечаток)', 'Захист входу (PIN / відбиток)')}
                  </span>
                </div>
                <div className="text-[10px] font-bold text-muted">
                  {securityConfig.enabled
                    ? pickLang(
                        lang,
                        securityConfig.biometricEnabled
                          ? 'Active: PIN code + Fingerprint'
                          : 'Active: 4-digit PIN code',
                        securityConfig.biometricEnabled
                          ? 'Активно: PIN-код и отпечаток пальца'
                          : 'Активно: PIN-код из 4 цифр',
                        securityConfig.biometricEnabled
                          ? 'Активно: PIN-код та відбиток пальця'
                          : 'Активно: PIN-код з 4 цифр'
                      )
                    : pickLang(
                        lang,
                        'Protect your finances on app launch',
                        'Защитите финансы при входе в приложение',
                        'Захистіть фінанси при вході в додаток'
                      )}
                </div>
              </div>

              <button
                type="button"
                data-testid="settings-security-toggle"
                onClick={() => {
                  setSecError(null);
                  if (secFlow !== 'idle') {
                    resetSecurityFlow();
                    return;
                  }
                  setSecFlow(securityConfig.enabled ? 'disable' : 'setup');
                }}
                className={`px-3 py-1.5 rounded-[var(--radius-input)] text-[11px] font-black shrink-0 transition-colors cursor-pointer ${
                  securityConfig.enabled
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
              >
                {securityConfig.enabled
                  ? pickLang(lang, 'Enabled', 'Вкл', 'Увімк')
                  : pickLang(lang, 'Enable', 'Включить', 'Увімкнути')}
              </button>
            </div>

            {/* Inline PIN setup / change / disable form */}
            {secFlow !== 'idle' && (
              <form
                onSubmit={(e) => void handleSaveSecurityPin(e)}
                data-testid="settings-security-form"
                className="space-y-2 pt-2 border-t border-slate-500/15"
              >
                <div className="text-[11px] font-black">
                  {secFlow === 'setup'
                    ? pickLang(lang, 'Create a 4-digit PIN', 'Задайте PIN-код из 4 цифр', 'Задайте PIN-код з 4 цифр')
                    : secFlow === 'change'
                      ? pickLang(lang, 'Change 4-digit PIN', 'Изменить PIN-код', 'Змінити PIN-код')
                      : pickLang(
                          lang,
                          'Enter current PIN to disable lock',
                          'Введите текущий PIN для отключения',
                          'Введіть поточний PIN для вимкнення'
                        )}
                </div>

                {(secFlow === 'change' || secFlow === 'disable') && (
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    autoComplete="off"
                    data-testid="settings-pin-current"
                    value={secCurrentPin}
                    onChange={(e) => {
                      setSecError(null);
                      setSecCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                    }}
                    placeholder={pickLang(lang, 'Current PIN (4 digits)', 'Текущий PIN (4 цифры)', 'Поточний PIN (4 цифри)')}
                    className="app-input w-full px-3 py-2 text-xs font-black tracking-[0.35em] text-center"
                  />
                )}

                {(secFlow === 'setup' || secFlow === 'change') && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={4}
                      autoComplete="new-password"
                      data-testid="settings-pin-input"
                      value={secNewPin}
                      onChange={(e) => {
                        setSecError(null);
                        setSecNewPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                      }}
                      placeholder={pickLang(lang, 'New PIN', 'Новый PIN', 'Новий PIN')}
                      className="app-input w-full px-2.5 py-2 text-xs font-black tracking-[0.3em] text-center"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={4}
                      autoComplete="new-password"
                      data-testid="settings-pin-confirm"
                      value={secConfirmPin}
                      onChange={(e) => {
                        setSecError(null);
                        setSecConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                      }}
                      placeholder={pickLang(lang, 'Repeat PIN', 'Повтор PIN', 'Повтор PIN')}
                      className="app-input w-full px-2.5 py-2 text-xs font-black tracking-[0.3em] text-center"
                    />
                  </div>
                )}

                {secError && (
                  <div
                    role="alert"
                    data-testid="settings-pin-error"
                    className="text-[11px] font-extrabold text-rose-500"
                  >
                    {secError}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={resetSecurityFlow}
                    className="px-3 py-1.5 rounded-[var(--radius-input)] text-xs font-extrabold app-surface border text-muted cursor-pointer"
                  >
                    {pickLang(lang, 'Cancel', 'Отмена', 'Скасувати')}
                  </button>
                  <button
                    type="submit"
                    disabled={secBusy}
                    data-testid="settings-pin-save"
                    className={`flex-1 py-1.5 px-3 rounded-[var(--radius-input)] text-xs font-black text-white shadow-sm cursor-pointer disabled:opacity-60 ${
                      secFlow === 'disable'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-teal-600 hover:bg-teal-700'
                    }`}
                  >
                    {secFlow === 'disable'
                      ? pickLang(lang, 'Disable lock', 'Отключить защиту', 'Вимкнути захист')
                      : pickLang(lang, 'Save PIN', 'Сохранить PIN', 'Зберегти PIN')}
                  </button>
                </div>
              </form>
            )}

            {/* Extra options once PIN lock is enabled */}
            {securityConfig.enabled && secFlow === 'idle' && (
              <div className="space-y-2 pt-2 border-t border-slate-500/15">
                {/* Fingerprint / Biometric unlock */}
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-start gap-2">
                    <Fingerprint className="w-4 h-4 text-teal-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">
                        {pickLang(lang, 'Fingerprint / Biometrics', 'Отпечаток пальца / биометрия', 'Відбиток пальця / біометрія')}
                      </div>
                      <div className="text-[10px] font-bold text-muted leading-tight">
                        {bioAvailable === false
                          ? pickLang(
                              lang,
                              'Unavailable in this browser — PIN remains active',
                              'Недоступно в этом браузере — используется PIN-код',
                              'Недоступно у цьому браузері — діє PIN-код'
                            )
                          : securityConfig.biometricEnabled
                            ? pickLang(
                                lang,
                                'Unlock with device fingerprint sensor or Face ID',
                                'Вход по сканеру отпечатка пальца устройства',
                                'Вхід за сканером відбитка пальця пристрою'
                              )
                            : pickLang(
                                lang,
                                'Fast unlock with your device biometrics',
                                'Быстрый вход по отпечатку или лицу устройства',
                                'Швидкий вхід за відбитком або обличчям пристрою'
                              )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="settings-biometric-toggle"
                    disabled={bioBusy || (bioAvailable === false && !securityConfig.biometricEnabled)}
                    onClick={() => void handleToggleBiometric()}
                    className={`px-2.5 py-1 rounded-[var(--radius-input)] text-[11px] font-black shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      securityConfig.biometricEnabled
                        ? 'bg-teal-600 text-white hover:bg-teal-700'
                        : 'app-surface border text-main hover:opacity-90'
                    }`}
                  >
                    {bioBusy
                      ? '...'
                      : securityConfig.biometricEnabled
                        ? pickLang(lang, 'On', 'Вкл', 'Увімк')
                        : pickLang(lang, 'Off', 'Выкл', 'Вимк')}
                  </button>
                </div>

                {/* Auto-lock when leaving app */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold truncate">
                    {pickLang(
                      lang,
                      'Auto-lock when switching apps',
                      'Блокировать при сворачивании',
                      'Блокувати при згортанні'
                    )}
                  </span>
                  <button
                    type="button"
                    data-testid="settings-autolock-toggle"
                    onClick={() =>
                      onUpdateSecurityConfig({
                        ...securityConfig,
                        autoLockOnHide: !securityConfig.autoLockOnHide,
                      })
                    }
                    className={`px-2.5 py-1 rounded-[var(--radius-input)] text-[11px] font-black shrink-0 transition-colors cursor-pointer ${
                      securityConfig.autoLockOnHide
                        ? 'bg-indigo-600 text-white'
                        : 'app-surface border text-muted'
                    }`}
                  >
                    {securityConfig.autoLockOnHide
                      ? pickLang(lang, 'On', 'Вкл', 'Увімк')
                      : pickLang(lang, 'Off', 'Выкл', 'Вимк')}
                  </button>
                </div>

                {/* Change PIN + Lock Now actions */}
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    data-testid="settings-change-pin"
                    onClick={() => {
                      setSecError(null);
                      setSecFlow('change');
                    }}
                    className="app-surface border py-1.5 px-2 text-[11px] font-extrabold rounded-[var(--radius-input)] flex items-center justify-center gap-1 hover:opacity-90 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="truncate">
                      {pickLang(lang, 'Change PIN', 'Сменить PIN', 'Змінити PIN')}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="settings-lock-now"
                    onClick={onLockAppNow}
                    className="py-1.5 px-2 text-[11px] font-black rounded-[var(--radius-input)] bg-slate-900 dark:bg-teal-600 text-white flex items-center justify-center gap-1 hover:opacity-90 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {pickLang(lang, 'Lock now', 'Заблокировать', 'Заблокувати')}
                    </span>
                  </button>
                </div>
              </div>
            )}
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

          {/* Primary Smart Excel Upload & Sample Template Download */}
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

          {/* Open Excel template directly in Google Sheets */}
          <div className="space-y-1.5 pt-0.5">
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
                <span className="truncate">
                  {googleSheetsBusy
                    ? pickLang(
                        lang,
                        'Saving to Google Drive...',
                        'Сохраняем на Google Диск...',
                        'Зберігаємо на Google Диск...'
                      )
                    : pickLang(
                        lang,
                        'Save template to Google Drive',
                        'Сохранить образец на Google Диск',
                        'Зберегти зразок на Google Диск'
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
                  className="w-full py-2.5 px-3 rounded-[var(--radius-sub)] text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {googleSheetsBusy
                      ? pickLang(
                          lang,
                          'Saving to Google Drive...',
                          'Сохраняем на Google Диск...',
                          'Зберігаємо на Google Диск...'
                        )
                      : pickLang(
                          lang,
                          'Save to Google Drive & Open',
                          'Сохранить на Google Диск и открыть',
                          'Зберегти на Google Диск та відкрити'
                        )}
                  </span>
                </button>
                {googleEmail && (
                  <div className="flex items-center justify-between gap-2 px-1 text-[10px] font-bold text-muted">
                    <span className="truncate">Google: {googleEmail}</span>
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

            {createdGoogleSheet && (
              <div
                data-testid="google-sheets-created-card"
                className="app-subsurface p-2.5 space-y-2 border border-emerald-500/40"
              >
                <div className="space-y-0.5">
                  <div className="text-[11px] font-black text-emerald-700 dark:text-emerald-300 truncate">
                    ✅ {createdGoogleSheet.title}
                  </div>
                  <div className="text-[10px] font-bold text-muted">
                    {pickLang(
                      lang,
                      'Saved directly to your Google Drive as a Google Sheet',
                      'Сохранено на ваш Google Диск как Google Таблица',
                      'Збережено на ваш Google Диск як Google Таблиця'
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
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
                    className="flex-1 py-2 px-3 rounded-[var(--radius-input)] text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {pickLang(
                        lang,
                        'Open in Google Sheets',
                        'Открыть в Google Таблицах',
                        'Відкрити у Google Таблицях'
                      )}
                    </span>
                  </a>
                  <button
                    type="button"
                    data-testid="google-sheets-copy-link"
                    onClick={() => {
                      if (navigator.clipboard?.writeText) {
                        void navigator.clipboard.writeText(createdGoogleSheet.spreadsheetUrl);
                        onToast(
                          pickLang(
                            lang,
                            'Google Sheets link copied',
                            'Ссылка на Google Таблицу скопирована',
                            'Посилання на Google Таблицю скопійовано'
                          )
                        );
                      }
                    }}
                    aria-label={pickLang(lang, 'Copy link', 'Копировать ссылку', 'Копіювати посилання')}
                    className="p-2 rounded-[var(--radius-input)] app-surface border text-muted hover:opacity-85 shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            data-testid="settings-download-excel-template"
            onClick={onDownloadExcelTemplate}
            className="w-full app-subsurface py-2 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-teal-500 shrink-0" />
            <span className="truncate">
              {pickLang(
                lang,
                'Download Excel file (.xlsx)',
                'Скачать файлом Excel (.xlsx)',
                'Завантажити файлом Excel (.xlsx)'
              )}
            </span>
          </button>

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
});
