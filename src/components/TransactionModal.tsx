import React, { useEffect, useRef, useState } from 'react';
import { Calendar as CalendarIcon, Check, Mic, MicOff, Pencil, Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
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
import {
  CUSTOM_CATEGORY_PALETTE,
  CUSTOM_EXPENSE_EMOJIS,
  CUSTOM_INCOME_EMOJIS,
  EMPTY_CATEGORY_PREFS,
  getCategoriesForType,
  getCategoryColor,
  getCategoryLabelWithCustom,
  splitCategoryEmojiAndName,
  type CategoryCustomizationState,
  type CustomCategoryDef,
} from '../utils/customCategories';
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
  customCategories?: CustomCategoryDef[];
  categoryPrefs?: CategoryCustomizationState;
  onAddCustomCategory?: (name: string, emoji: string, type: TxType) => CustomCategoryDef | null;
  onEditCategory?: (
    catId: string,
    type: TxType,
    patch: { name: string; emoji: string; color?: string }
  ) => string | null;
  onDeleteCategory?: (id: string, type: TxType) => string | null;
  onRestoreHiddenCategories?: (type: TxType) => void;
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

const CAT_LONG_PRESS_MS = 450;

export function TransactionModal({
  open,
  editingTx,
  initialType,
  lang,
  defaultCurrency,
  availableCurrencies,
  rates,
  defaultDateIso,
  customCategories = [],
  categoryPrefs = EMPTY_CATEGORY_PREFS,
  onAddCustomCategory,
  onEditCategory,
  onDeleteCategory,
  onRestoreHiddenCategories,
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

  // Add new custom category panel
  const [showCustomCreator, setShowCustomCreator] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatEmoji, setNewCatEmoji] = useState('🐾');

  // Edit / Delete ANY category panel (triggered by long-press on chip or edit pencil)
  const [managingCatId, setManagingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatEmoji, setEditCatEmoji] = useState('✨');
  const [editCatColor, setEditCatColor] = useState('#6366f1');

  const recRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);
  const manualCategoryRef = useRef(false);
  const typeRef = useRef<TxType>(type);
  const amountRef = useRef<string>(amount);
  const titleRef = useRef<string>(title);
  const catPressTimerRef = useRef<number | null>(null);
  const catPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const catLongPressedRef = useRef<string | null>(null);

  typeRef.current = type;
  amountRef.current = amount;
  titleRef.current = title;

  useEffect(() => {
    if (!open) return;
    manualCategoryRef.current = false;
    setAutoDetectedCat(false);
    setShowCustomCreator(false);
    setManagingCatId(null);
    setNewCatName('');
    setNewCatEmoji(initialType === 'income' ? CUSTOM_INCOME_EMOJIS[0] : CUSTOM_EXPENSE_EMOJIS[0]);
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
      const initialList = getCategoriesForType(initialType, customCategories, categoryPrefs);
      setCategory(initialList[0]?.id || (initialType === 'income' ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[0].id));
      const now = new Date();
      setDate(defaultDateIso || `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`);
    }
    return () => {
      if (catPressTimerRef.current !== null) {
        window.clearTimeout(catPressTimerRef.current);
        catPressTimerRef.current = null;
      }
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setRecording(false);
    };
  }, [open, editingTx, initialType, defaultCurrency, defaultDateIso]);

  if (!open) return null;

  const categories = getCategoriesForType(type, customCategories, categoryPrefs);
  const emojiGrid = type === 'income' ? CUSTOM_INCOME_EMOJIS : CUSTOM_EXPENSE_EMOJIS;
  const hiddenCountForType = (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).filter(
    (c) => categoryPrefs.hiddenBuiltInIds.includes(c.id)
  ).length;

  const openManageCategory = (catId: string) => {
    const label = getCategoryLabelWithCustom(catId, lang, customCategories, categoryPrefs);
    const { emoji, name } = splitCategoryEmojiAndName(label, type);
    const color = getCategoryColor(catId, type, customCategories, categoryPrefs);
    setShowCustomCreator(false);
    setManagingCatId(catId);
    setEditCatEmoji(emoji);
    setEditCatName(name);
    setEditCatColor(color);
  };

  const clearCatPressTimer = () => {
    if (catPressTimerRef.current !== null) {
      window.clearTimeout(catPressTimerRef.current);
      catPressTimerRef.current = null;
    }
    catPressStartRef.current = null;
  };

  const startCatLongPress = (catId: string, clientX: number, clientY: number) => {
    clearCatPressTimer();
    catPressStartRef.current = { x: clientX, y: clientY };
    catPressTimerRef.current = window.setTimeout(() => {
      catPressTimerRef.current = null;
      catLongPressedRef.current = catId;
      openManageCategory(catId);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(18);
        } catch {
          // ignore
        }
      }
    }, CAT_LONG_PRESS_MS);
  };

  const handleSaveCategoryEdit = () => {
    if (!managingCatId || !onEditCategory) return;
    const trimmed = editCatName.trim();
    if (!trimmed) {
      onToast(pickLang(lang, 'Enter a category name', 'Введите название категории', 'Введіть назву категорії'));
      return;
    }
    const nextId = onEditCategory(managingCatId, type, {
      name: trimmed,
      emoji: editCatEmoji,
      color: editCatColor,
    });
    if (nextId) {
      if (category === managingCatId) {
        setCategory(nextId);
      }
      setManagingCatId(null);
    }
  };

  const handleDeleteManagedCategory = () => {
    if (!managingCatId || !onDeleteCategory) return;
    if (categories.length <= 1) {
      onToast(
        pickLang(
          lang,
          'At least one category must remain',
          'Должна остаться хотя бы одна категория',
          'Має залишитися хоча б одна категорія'
        )
      );
      return;
    }
    const fallbackId = onDeleteCategory(managingCatId, type);
    if (fallbackId) {
      if (category === managingCatId) {
        setCategory(fallbackId);
      }
      setManagingCatId(null);
    }
  };

  const applySmartCategoryFromText = (text: string, forceOverride = false) => {
    if (!forceOverride && manualCategoryRef.current) return;
    const detected = analyzeCommentForTransaction(text, typeRef.current, customCategories);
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
    setManagingCatId(null);
    setNewCatEmoji(nextType === 'income' ? CUSTOM_INCOME_EMOJIS[0] : CUSTOM_EXPENSE_EMOJIS[0]);
    const list = getCategoriesForType(nextType, customCategories, categoryPrefs);
    if (!list.some((c) => c.id === category)) {
      setCategory(list[0].id);
    }
  };

  const handleCreateCustomCategory = () => {
    if (!onAddCustomCategory) return;
    const trimmed = newCatName.trim();
    if (!trimmed) {
      onToast(pickLang(lang, 'Enter a category name', 'Введите название категории', 'Введіть назву категорії'));
      return;
    }
    const created = onAddCustomCategory(trimmed, newCatEmoji, type);
    if (created) {
      setCategory(created.id);
      manualCategoryRef.current = true;
      setAutoDetectedCat(false);
      setNewCatName('');
      setShowCustomCreator(false);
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

        if (first && first.amount > 0 && !amountRef.current.trim()) {
          setAmount(String(first.amount));
          setCurrency(first.currency);
        }

        const fragment = first && first.amount > 0 && first.title ? first.title : spoken;
        const prevTitle = titleRef.current.trim();
        const nextTitle = prevTitle ? `${prevTitle} ${fragment}` : fragment;
        setTitle(nextTitle);
        titleRef.current = nextTitle;

        const fromSpoken = analyzeCommentForTransaction(spoken, typeRef.current, customCategories);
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

        {/* Interactive Long-Pressable Category Chips + Inline Editor & Custom Creator */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 min-w-0">
              <label className="block text-xs font-extrabold text-muted">{dict.category}</label>
              {autoDetectedCat && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="w-3 h-3" />
                  {pickLang(lang, 'Auto', 'Авто', 'Авто')}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {onEditCategory && (
                <button
                  type="button"
                  data-testid="tx-edit-selected-cat-btn"
                  onClick={() => openManageCategory(category)}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-muted hover:text-indigo-500 cursor-pointer"
                  title={pickLang(lang, 'Edit selected category', 'Редактировать категорию', 'Редагувати категорію')}
                >
                  <Pencil className="w-3 h-3" />
                  <span>{pickLang(lang, 'Edit', 'Изм.', 'Змін.')}</span>
                </button>
              )}
              {onAddCustomCategory && (
                <button
                  type="button"
                  data-testid="tx-add-custom-cat-toggle"
                  onClick={() => {
                    setManagingCatId(null);
                    setShowCustomCreator((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-black text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{pickLang(lang, 'Custom', 'Своя', 'Своя')}</span>
                </button>
              )}
            </div>
          </div>

          <div
            data-testid="tx-category-grid"
            className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto overscroll-contain pr-0.5"
            role="radiogroup"
            aria-label={dict.category}
          >
            {categories.map((c) => {
              const active = category === c.id;
              const isManaging = managingCatId === c.id;
              const displayLabel = getCategoryLabelWithCustom(c.id, lang, customCategories, categoryPrefs);
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`tx-cat-chip-${c.id}`}
                  onPointerDown={(e) => {
                    if (e.button !== 0 && e.pointerType === 'mouse') return;
                    startCatLongPress(c.id, e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (!catPressStartRef.current) return;
                    if (
                      Math.hypot(
                        e.clientX - catPressStartRef.current.x,
                        e.clientY - catPressStartRef.current.y
                      ) > 8
                    ) {
                      clearCatPressTimer();
                    }
                  }}
                  onPointerUp={clearCatPressTimer}
                  onPointerCancel={clearCatPressTimer}
                  onPointerLeave={clearCatPressTimer}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    clearCatPressTimer();
                    openManageCategory(c.id);
                  }}
                  onClick={() => {
                    if (catLongPressedRef.current === c.id) {
                      catLongPressedRef.current = null;
                      return;
                    }
                    manualCategoryRef.current = true;
                    setAutoDetectedCat(false);
                    setCategory(c.id);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold transition-all select-none cursor-pointer border leading-snug ${
                    isManaging
                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500 ring-2 ring-amber-500/35'
                      : active
                        ? type === 'income'
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                          : 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                        : 'app-subsurface border-transparent hover:border-indigo-400/40'
                  }`}
                >
                  {displayLabel}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-muted">
            <span>
              {pickLang(
                lang,
                'Long-press any category to edit or delete',
                'Удерживайте любую категорию для редактирования или удаления',
                'Утримуйте будь-яку категорію для редагування або видалення'
              )}
            </span>
            {hiddenCountForType > 0 && onRestoreHiddenCategories && (
              <button
                type="button"
                data-testid="tx-restore-hidden-cats"
                onClick={() => onRestoreHiddenCategories(type)}
                className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-black hover:underline shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>
                  {pickLang(
                    lang,
                    `Restore (${hiddenCountForType})`,
                    `Вернуть (${hiddenCountForType})`,
                    `Повернути (${hiddenCountForType})`
                  )}
                </span>
              </button>
            )}
          </div>

          {/* Inline Edit / Delete Panel for ANY Category (Built-in or Custom) */}
          {managingCatId && onEditCategory && (
            <div
              data-testid="tx-cat-manage-panel"
              className="app-subsurface rounded-2xl p-2.5 space-y-2 border-2 border-amber-500/45"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black">
                  {pickLang(lang, 'Edit category', 'Редактировать категорию', 'Редагувати категорію')}
                </span>
                <button
                  type="button"
                  onClick={() => setManagingCatId(null)}
                  aria-label={pickLang(lang, 'Cancel', 'Отмена', 'Скасувати')}
                  className="text-muted hover:opacity-80 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  data-testid="tx-cat-edit-emoji"
                  aria-label={pickLang(lang, 'Emoji', 'Смайлик', 'Смайлик')}
                  value={editCatEmoji}
                  onChange={(e) => setEditCatEmoji(e.target.value.slice(0, 8))}
                  className="app-input w-12 px-1.5 py-1.5 text-center text-base font-bold shrink-0"
                />
                <input
                  type="text"
                  data-testid="tx-cat-edit-name"
                  value={editCatName}
                  onChange={(e) => setEditCatName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveCategoryEdit();
                    }
                  }}
                  placeholder={pickLang(lang, 'Category name', 'Название категории', 'Назва категорії')}
                  className="app-input flex-1 min-w-0 px-2.5 py-1.5 text-xs font-bold"
                />
              </div>

              {/* Quick Emoji Picker */}
              <div className="grid grid-cols-8 gap-1">
                {emojiGrid.slice(0, 16).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEditCatEmoji(em)}
                    className={`h-7 rounded-lg text-sm flex items-center justify-center transition-all cursor-pointer ${
                      editCatEmoji === em
                        ? 'bg-amber-500/25 ring-2 ring-amber-500 scale-105'
                        : 'hover:bg-slate-500/10'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>

              {/* Color Swatches */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {CUSTOM_CATEGORY_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={hex}
                    onClick={() => setEditCatColor(hex)}
                    className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                      editCatColor === hex ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5 pt-0.5">
                {onDeleteCategory && (
                  <button
                    type="button"
                    data-testid="tx-cat-edit-delete"
                    onClick={handleDeleteManagedCategory}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs font-black flex items-center gap-1 hover:bg-rose-500/25 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{pickLang(lang, 'Delete', 'Удалить', 'Видалити')}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="tx-cat-edit-save"
                  onClick={handleSaveCategoryEdit}
                  className="flex-1 py-1.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{pickLang(lang, 'Save changes', 'Сохранить', 'Зберегти')}</span>
                </button>
              </div>
            </div>
          )}

          {showCustomCreator && onAddCustomCategory && (
            <div
              data-testid="tx-custom-cat-creator"
              className="app-subsurface rounded-2xl p-2.5 space-y-2 border border-indigo-500/25"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black">
                  {pickLang(lang, 'New custom category', 'Новая своя категория', 'Нова своя категорія')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCustomCreator(false)}
                  aria-label={pickLang(lang, 'Cancel', 'Отмена', 'Скасувати')}
                  className="text-muted hover:opacity-80 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  data-testid="tx-custom-cat-emoji"
                  aria-label={pickLang(lang, 'Emoji', 'Смайлик', 'Смайлик')}
                  value={newCatEmoji}
                  onChange={(e) => setNewCatEmoji(e.target.value.slice(0, 8))}
                  className="app-input w-12 px-1.5 py-1.5 text-center text-base font-bold shrink-0"
                />
                <input
                  type="text"
                  data-testid="tx-custom-cat-name"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreateCustomCategory();
                    }
                  }}
                  placeholder={pickLang(lang, 'e.g. Pets, Sports...', 'Например: Питомцы, Спорт...', 'Наприклад: Улюбленці, Спорт...')}
                  className="app-input flex-1 min-w-0 px-2.5 py-1.5 text-xs font-bold"
                />
                <button
                  type="button"
                  data-testid="tx-custom-cat-save"
                  onClick={handleCreateCustomCategory}
                  aria-label={pickLang(lang, 'Add category', 'Добавить категорию', 'Додати категорію')}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-black flex items-center gap-1 shrink-0 hover:bg-indigo-700 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{pickLang(lang, 'Add', 'Ок', 'Ок')}</span>
                </button>
              </div>
              <div className="grid grid-cols-8 gap-1" role="listbox" aria-label={pickLang(lang, 'Pick emoji', 'Выберите смайлик', 'Оберіть смайлик')}>
                {emojiGrid.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setNewCatEmoji(em)}
                    className={`h-8 rounded-lg text-base flex items-center justify-center transition-all cursor-pointer ${
                      newCatEmoji === em
                        ? 'bg-indigo-600/20 ring-2 ring-indigo-500 scale-105'
                        : 'hover:bg-slate-500/10'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          )}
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
