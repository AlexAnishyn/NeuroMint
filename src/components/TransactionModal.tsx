import React, { useEffect, useRef, useState } from 'react';
import { Calendar as CalendarIcon, Mic, MicOff, Sparkles, Trash2, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  getCategoryDisplayName,
  I18N,
  INCOME_CATEGORIES,
  pickLang,
} from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, TxType } from '../types';
import { pad2 } from '../utils/analyticsMath';
import { convertCurrency, formatDisplayNumber, getCurrencySymbol, toUAH } from '../utils/currency';
import { analyzeCommentForTransaction, parseVoiceTransactions } from '../utils/voiceParser';
import { formatIsoDateFriendly } from './UnifiedDatePickerModal';

export interface TransactionModalProps {
  open: boolean;
  editingTx: Transaction | null;
  initialType: TxType;
  lang: LangCode;
  defaultCurrency: CurrencyCode;
  availableCurrencies: CurrencyCode[];
  rates: ExchangeRates;
  defaultDateIso: string;
  onPickDate: (currentIso: string, title: string, allowClear: boolean, cb: (iso: string) => void) => void;
  onSave: (tx: Transaction, isEdit: boolean) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal?: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function TransactionModal({
  open,
  editingTx,
  initialType,
  lang,
  defaultCurrency,
  availableCurrencies,
  rates,
  defaultDateIso,
  onPickDate,
  onSave,
  onDelete,
  onClose,
  onToast,
}: TransactionModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const [type, setType] = useState<TxType>(initialType);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0].id);
  const [date, setDate] = useState(defaultDateIso);
  const [recording, setRecording] = useState(false);
  const [autoDetectedCat, setAutoDetectedCat] = useState(false);

  const recRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);
  const manualCategoryRef = useRef(false);
  const typeRef = useRef<TxType>(type);
  const amountRef = useRef<string>(amount);
  const titleRef = useRef<string>(title);

  typeRef.current = type;
  amountRef.current = amount;
  titleRef.current = title;

  useEffect(() => {
    if (!open) return;
    manualCategoryRef.current = false;
    setAutoDetectedCat(false);
    if (editingTx) {
      setType(editingTx.type);
      setAmount(String(editingTx.amount));
      setCurrency(editingTx.currency || defaultCurrency);
      setTitle(editingTx.title || '');
      setCategory(editingTx.category);
      setDate(editingTx.date || defaultDateIso);
    } else {
      setType(initialType);
      setAmount('');
      setCurrency(defaultCurrency);
      setTitle('');
      setCategory(initialType === 'income' ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[0].id);
      const now = new Date();
      setDate(defaultDateIso || `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`);
    }
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setRecording(false);
    };
  }, [open, editingTx, initialType, defaultCurrency, defaultDateIso]);

  if (!open) return null;

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const applySmartCategoryFromText = (text: string, forceOverride = false) => {
    if (!forceOverride && manualCategoryRef.current) return;
    const detected = analyzeCommentForTransaction(text, typeRef.current);
    if (!detected.matched) return;
    if (detected.type !== typeRef.current) {
      setType(detected.type);
      typeRef.current = detected.type;
    }
    setCategory(detected.category);
    setAutoDetectedCat(true);
    if (forceOverride) {
      manualCategoryRef.current = false;
    }
  };

  const handleTypeSwitch = (nextType: TxType) => {
    setType(nextType);
    typeRef.current = nextType;
    const list = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.some((c) => c.id === category)) {
      setCategory(list[0].id);
    }
  };

  const handleTitleChange = (nextVal: string) => {
    setTitle(nextVal);
    titleRef.current = nextVal;
    applySmartCategoryFromText(nextVal, false);
  };

  const toggleCommentMic = () => {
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
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      onToast(
        pickLang(
          lang,
          'Speech recognition is not supported in this browser.',
          'Голосовой ввод не поддерживается в этом браузере.',
          'Голосове введення не підтримується у цьому браузері.'
        )
      );
      return;
    }
    try {
      const rec = new SR();
      rec.lang = lang === 'en' ? 'en-US' : lang === 'uk' ? 'uk-UA' : 'ru-RU';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (ev) => {
        const spoken = (ev.results?.[0]?.[0]?.transcript || '').trim();
        if (!spoken) return;

        const now = new Date();
        const parsed = parseVoiceTransactions(spoken, {
          defaultCurrency,
          activeYear: now.getFullYear(),
          activeMonth: now.getMonth(),
          rates,
          now,
        });
        const first = parsed[0];

        // If user spoke an amount and amount field is empty, fill amount + currency too
        if (first && first.amount > 0 && !amountRef.current.trim()) {
          setAmount(String(first.amount));
          setCurrency(first.currency);
        }

        // Determine clean comment text
        const fragment = first && first.amount > 0 && first.title ? first.title : spoken;
        const prevTitle = titleRef.current.trim();
        const nextTitle = prevTitle ? `${prevTitle} ${fragment}` : fragment;
        setTitle(nextTitle);
        titleRef.current = nextTitle;

        // Immediately auto-detect category & type from spoken text (or full comment)
        const fromSpoken = analyzeCommentForTransaction(spoken, typeRef.current);
        if (fromSpoken.matched) {
          if (fromSpoken.type !== typeRef.current) {
            setType(fromSpoken.type);
            typeRef.current = fromSpoken.type;
          }
          setCategory(fromSpoken.category);
          setAutoDetectedCat(true);
          manualCategoryRef.current = false;
        } else {
          applySmartCategoryFromText(nextTitle, true);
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
    const num = Math.round((parseFloat(amount.replace(',', '.')) || 0) * 100) / 100;
    if (num <= 0) {
      onToast(pickLang(lang, 'Enter a valid amount', 'Введите корректную сумму', 'Введіть коректну суму'));
      return;
    }
    const cleanTitle = title.trim() || getCategoryDisplayName(category, lang).replace(/^[^\s]+\s/, '');
    const tx: Transaction = {
      id: editingTx ? editingTx.id : `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      amount: num,
      currency,
      amountUAH: toUAH(num, currency, rates),
      type,
      category,
      date,
      goalId: editingTx?.goalId,
    };
    onSave(tx, Boolean(editingTx));
    onClose();
  };

  return (
    <div
      id="tx-modal"
      className="fixed inset-0 z-[115] flex items-center justify-center p-3 bg-slate-950/72"
      role="dialog"
      aria-modal="true"
      aria-label={editingTx ? dict.modalEdit : dict.modalNew}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form onSubmit={handleSubmit} className="app-surface w-full max-w-md max-h-[92vh] overflow-y-auto overscroll-contain p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black text-base">
            {editingTx ? dict.modalEdit : dict.modalNew}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
            className="w-8 h-8 rounded-full app-subsurface flex items-center justify-center text-muted"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Expense / Income toggle */}
        <div className="grid grid-cols-2 gap-1.5 p-1 app-subsurface rounded-2xl">
          <button
            type="button"
            data-testid="tx-type-expense"
            onClick={() => handleTypeSwitch('expense')}
            className={`py-2 rounded-xl text-xs font-black transition-all ${
              type === 'expense'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-muted hover:opacity-90'
            }`}
          >
            {dict.modalExpense}
          </button>
          <button
            type="button"
            data-testid="tx-type-income"
            onClick={() => handleTypeSwitch('income')}
            className={`py-2 rounded-xl text-xs font-black transition-all ${
              type === 'income'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-muted hover:opacity-90'
            }`}
          >
            {dict.modalIncome}
          </button>
        </div>

        {/* Amount & 1-Tap Currency Picker */}
        <div className="space-y-2">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-extrabold text-muted">{dict.amount}</label>
              {currency !== defaultCurrency && (parseFloat(amount.replace(',', '.')) || 0) > 0 && (
                <span
                  data-testid="tx-currency-preview"
                  className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-300 tabular-nums"
                >
                  ≈{' '}
                  {formatDisplayNumber(
                    convertCurrency(parseFloat(amount.replace(',', '.')) || 0, currency, defaultCurrency, rates),
                    lang,
                    defaultCurrency,
                    false
                  )}
                </span>
              )}
            </div>
            <input
              type="number"
              inputMode="decimal"
              data-testid="tx-amount-input"
              required
              min="0.01"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="app-input w-full px-3 py-2 text-base font-black tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold text-muted mb-1">{dict.currency}</label>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={dict.currency}>
              {availableCurrencies.map((c) => {
                const active = currency === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-testid={`tx-currency-btn-${c}`}
                    onClick={() => setCurrency(c)}
                    className={`flex-1 min-w-[68px] px-2.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                        : 'app-subsurface text-muted border-transparent hover:border-indigo-400/40'
                    }`}
                  >
                    {getCurrencySymbol(c)} {c}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Comment + voice mic */}
        <div>
          <label className="block text-xs font-extrabold text-muted mb-1">{dict.comment}</label>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              data-testid="tx-comment-input"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder={dict.commentPh}
              className="app-input flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm font-bold"
            />
            <button
              type="button"
              data-testid="tx-comment-mic"
              onClick={toggleCommentMic}
              aria-label={pickLang(lang, 'Dictate comment', 'Надиктовать комментарий', 'Надиктувати коментар')}
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                recording ? 'comment-mic-recording' : 'comment-mic-idle'
              }`}
            >
              {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Unified Branded Date Picker Trigger */}
        <div>
          <label className="block text-xs font-extrabold text-muted mb-1">{dict.date}</label>
          <button
            type="button"
            data-testid="tx-date-trigger"
            onClick={() => onPickDate(date, dict.date, false, setDate)}
            className="nm-date-trigger"
          >
            <span className="truncate">{formatIsoDateFriendly(date, lang)}</span>
            <CalendarIcon className="w-4 h-4 shrink-0 text-indigo-500" />
          </button>
        </div>

        {/* Category */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label className="block text-xs font-extrabold text-muted">{dict.category}</label>
            {autoDetectedCat && (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                <Sparkles className="w-3 h-3" />
                {pickLang(lang, 'Auto-detected', 'Определена авто', 'Визначено авто')}
              </span>
            )}
          </div>
          <select
            data-testid="tx-category-select"
            value={category}
            onChange={(e) => {
              manualCategoryRef.current = true;
              setAutoDetectedCat(false);
              setCategory(e.target.value);
            }}
            className="app-input w-full px-3 py-2 text-xs sm:text-sm font-extrabold cursor-pointer"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {getCategoryDisplayName(c.id, lang)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 pt-1">
          {editingTx && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(editingTx.id);
                onClose();
              }}
              aria-label={pickLang(lang, 'Delete', 'Удалить', 'Видалити')}
              className="w-11 h-11 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 hover:bg-rose-500/25"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-black text-white shadow-md transition-transform active:scale-95 ${
              type === 'income' ? 'bg-emerald-600' : 'bg-indigo-600'
            }`}
          >
            {dict.save}
          </button>
        </div>
      </form>
    </div>
  );
}
