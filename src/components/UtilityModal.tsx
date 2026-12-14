import React, { useEffect, useRef, useState } from 'react';
import { Calendar as CalendarIcon, Info, Mic, MicOff, Trash2, X } from 'lucide-react';
import { I18N, pickLang } from '../data/constants';
import type {
  CurrencyCode,
  ExchangeRates,
  LangCode,
  UtilityRecord,
  UtilityServiceDef,
} from '../types';
import { formatMoney, getCurrencySymbol, toUAH } from '../utils/currency';
import { getDefaultUtilityServices, parseVoiceUtilityRecords } from '../utils/utilities';
import { formatIsoDateFriendly } from './UnifiedDatePickerModal';

export interface UtilityModalProps {
  open: boolean;
  editingRecord: UtilityRecord | null;
  lang: LangCode;
  defaultCurrency: CurrencyCode;
  availableCurrencies: CurrencyCode[];
  rates: ExchangeRates;
  services?: UtilityServiceDef[];
  defaultDateIso: string;
  onPickDate: (currentIso: string, title: string, allowClear: boolean, cb: (iso: string) => void) => void;
  onSave: (record: UtilityRecord, isEdit: boolean) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

type SpeechRecCtor = new () => {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function UtilityModal({
  open,
  editingRecord,
  lang,
  defaultCurrency,
  availableCurrencies,
  rates,
  services,
  defaultDateIso,
  onPickDate,
  onSave,
  onDelete,
  onClose,
  onToast,
}: UtilityModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [date, setDate] = useState(defaultDateIso);
  const [recording, setRecording] = useState(false);

  const recRef = useRef<InstanceType<SpeechRecCtor> | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingRecord) {
      setTitle(editingRecord.title || '');
      setAmount(String(editingRecord.amount));
      setCurrency(editingRecord.currency || defaultCurrency);
      setDate(editingRecord.date || defaultDateIso);
    } else {
      setTitle('');
      setAmount('');
      setCurrency(defaultCurrency);
      setDate(defaultDateIso);
    }
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setRecording(false);
    };
  }, [open, editingRecord, defaultCurrency, defaultDateIso]);

  if (!open) return null;

  const quickServices =
    services && services.length > 0 ? services : getDefaultUtilityServices(lang);

  const numAmt = parseFloat(amount.replace(',', '.')) || 0;
  const convertedPreview =
    numAmt > 0 && currency !== defaultCurrency
      ? `≈ ${formatMoney(toUAH(numAmt, currency, rates), lang, defaultCurrency, rates, false)}`
      : '';

  const toggleMic = () => {
    if (recording) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setRecording(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      onToast(
        pickLang(
          lang,
          'Voice input is not available in this browser',
          'Голосовой ввод недоступен в этом браузере',
          'Голосовий ввід недоступний у цьому браузері'
        )
      );
      return;
    }
    try {
      const rec = new SR();
      rec.lang = lang === 'en' ? 'en-US' : lang === 'uk' ? 'uk-UA' : 'ru-RU';
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (ev) => {
        let full = '';
        for (let i = 0; i < ev.results.length; i += 1) {
          full += ev.results[i][0].transcript + ' ';
        }
        const cleaned = full.trim();
        if (!cleaned) return;
        const [y, m] = (date || defaultDateIso).split('-').map(Number);
        const parsed = parseVoiceUtilityRecords(cleaned, {
          defaultCurrency,
          activeYear: y || new Date().getFullYear(),
          activeMonth: (m || 1) - 1,
          rates,
          lang,
        });
        if (parsed.length > 0) {
          setTitle(parsed[0].title);
          if (parsed[0].amount > 0) setAmount(String(parsed[0].amount));
          setCurrency(parsed[0].currency);
          if (parsed[0].date) setDate(parsed[0].date);
        } else {
          setTitle(cleaned);
        }
      };
      rec.onerror = () => setRecording(false);
      rec.onend = () => setRecording(false);
      recRef.current = rec;
      setRecording(true);
      rec.start();
    } catch {
      setRecording(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!(numAmt > 0)) {
      onToast(pickLang(lang, 'Enter an amount', 'Укажите сумму', 'Вкажіть суму'));
      return;
    }
    const cleanTitle =
      title.trim() ||
      pickLang(lang, 'Utility payment', 'Коммунальный платёж', 'Комунальний платіж');
    const record: UtilityRecord = {
      id: editingRecord?.id || `util_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      amount: Math.round(numAmt * 100) / 100,
      currency,
      amountUAH: toUAH(numAmt, currency, rates),
      date: date || defaultDateIso,
    };
    onSave(record, Boolean(editingRecord));
    onClose();
  };

  return (
    <div
      data-testid="utility-modal"
      className="fixed inset-0 z-[115] flex items-center justify-center p-3 bg-slate-950/72"
      role="dialog"
      aria-modal="true"
      aria-label={pickLang(lang, 'Utility payment', 'Коммунальный платёж', 'Комунальний платіж')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="app-surface w-full max-w-sm max-h-[92vh] overflow-y-auto overscroll-contain p-4 space-y-3 border border-cyan-500/35"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-black text-base leading-snug">
              {editingRecord
                ? pickLang(lang, 'Edit relatives’ utility bill', 'Изменить запись коммуналки', 'Змінити запис комуналки')
                : pickLang(lang, 'Add relatives’ utility bill', 'Добавить платёж родственников', 'Додати платіж родичів')}
            </h2>
            <div className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-300 mt-0.5">
              <Info className="w-3 h-3 shrink-0" />
              <span>
                {pickLang(
                  lang,
                  'Does not reduce your balance · merged in Analytics',
                  'Не вычитается из баланса · складывается в Аналитике',
                  'Не віднімається з балансу · складається в Аналітиці'
                )}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
            className="w-8 h-8 rounded-full app-subsurface flex items-center justify-center text-muted shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Service selector (live editable services including Домофон!) + mic */}
        <div className="space-y-1.5">
          <label className="block text-xs font-extrabold text-muted">
            {pickLang(lang, 'Service', 'Услуга', 'Послуга')}
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              data-testid="utility-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={pickLang(
                lang,
                'e.g. Electricity, Water, Intercom...',
                'Например: Свет, Вода, Газ, Домофон...',
                'Наприклад: Світло, Вода, Газ, Домофон...'
              )}
              className="app-input flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm font-bold"
            />
            <button
              type="button"
              data-testid="utility-mic-btn"
              onClick={toggleMic}
              aria-label={pickLang(lang, 'Dictate utility bill', 'Продиктовать запись', 'Продиктувати запис')}
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 ${
                recording ? 'comment-mic-recording' : 'comment-mic-idle'
              }`}
            >
              {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {quickServices.map((svc) => {
              const active = title.trim().toLowerCase() === svc.label.toLowerCase();
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => setTitle(svc.label)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-600 text-white border-cyan-500'
                      : 'app-subsurface border-transparent hover:border-cyan-500/40'
                  }`}
                >
                  {svc.icon} {svc.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Amount & Currency */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-extrabold text-muted">{dict.amount}</label>
            {convertedPreview && (
              <span className="text-[11px] font-bold text-muted tabular-nums">
                {convertedPreview}
              </span>
            )}
          </div>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min="0.01"
            required
            data-testid="utility-amount-input"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="app-input w-full px-3 py-2.5 text-lg font-black tabular-nums"
          />
          <div className="grid grid-cols-4 gap-1.5">
            {availableCurrencies.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCurrency(c)}
                className={`py-1.5 rounded-xl text-xs font-black border transition-colors cursor-pointer ${
                  currency === c
                    ? 'bg-cyan-600 text-white border-cyan-500 shadow-xs'
                    : 'app-subsurface text-muted border-transparent'
                }`}
              >
                {getCurrencySymbol(c)} {c}
              </button>
            ))}
          </div>
        </div>

        {/* Date */}
        <div>
          <label className="block text-xs font-extrabold text-muted mb-1">{dict.date}</label>
          <button
            type="button"
            data-testid="utility-date-trigger"
            onClick={() => onPickDate(date, dict.date, false, setDate)}
            className="nm-date-trigger"
          >
            <span className="truncate">{formatIsoDateFriendly(date, lang)}</span>
            <CalendarIcon className="w-4 h-4 shrink-0 text-cyan-500" />
          </button>
        </div>

        {/* Footer actions */}
        <div className="flex items-center gap-2 pt-1">
          {editingRecord && onDelete && (
            <button
              type="button"
              data-testid="utility-modal-delete-btn"
              onClick={() => {
                onDelete(editingRecord.id);
                onClose();
              }}
              aria-label={pickLang(lang, 'Delete', 'Удалить', 'Видалити')}
              className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 hover:bg-rose-500/25 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            data-testid="utility-modal-save-btn"
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-black text-white bg-cyan-600 hover:bg-cyan-700 shadow-md transition-colors cursor-pointer"
          >
            {pickLang(lang, 'Save record', 'Сохранить запись', 'Зберегти запис')}
          </button>
        </div>
      </form>
    </div>
  );
}
