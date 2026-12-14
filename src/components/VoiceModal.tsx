import React, { useEffect, useRef, useState } from 'react';
import { Calendar as CalendarIcon, Mic, MicOff, Trash2, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  getCategoryDisplayName,
  I18N,
  INCOME_CATEGORIES,
  pickLang,
} from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, TxType, UtilityRecord, VoiceDraftItem } from '../types';
import { toUAH } from '../utils/currency';
import { parseVoiceUtilityRecords } from '../utils/utilities';
import { analyzeCommentForTransaction, parseVoiceTransactions } from '../utils/voiceParser';
import { formatIsoDateFriendly } from './UnifiedDatePickerModal';

export interface VoiceModalProps {
  open: boolean;
  lang: LangCode;
  defaultCurrency: CurrencyCode;
  availableCurrencies: CurrencyCode[];
  rates: ExchangeRates;
  activeYear: number;
  activeMonth: number;
  mode?: 'budget' | 'utilities';
  onPickDate: (currentIso: string, title: string, allowClear: boolean, cb: (iso: string) => void) => void;
  onApplyTransactions: (txs: Transaction[]) => void;
  onApplyUtilities?: (items: UtilityRecord[]) => void;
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

export function VoiceModal({
  open,
  lang,
  defaultCurrency,
  availableCurrencies,
  rates,
  activeYear,
  activeMonth,
  mode = 'budget',
  onPickDate,
  onApplyTransactions,
  onApplyUtilities,
  onClose,
  onToast,
}: VoiceModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const isUtilitiesMode = mode === 'utilities';
  const [transcript, setTranscript] = useState('');
  const [drafts, setDrafts] = useState<VoiceDraftItem[]>([]);
  const [recording, setRecording] = useState(false);

  const recRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);
  const manualEditsRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setTranscript('');
    setDrafts([]);
    manualEditsRef.current = false;
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setRecording(false);
    };
  }, [open]);

  const reparseText = (text: string) => {
    setTranscript(text);
    if (isUtilitiesMode) {
      const utilDrafts = parseVoiceUtilityRecords(text, {
        defaultCurrency,
        activeYear,
        activeMonth,
        rates,
        lang,
      });
      setDrafts(
        utilDrafts.map((u) => ({
          title: u.title,
          amount: u.amount,
          currency: u.currency,
          amountUAH: u.amountUAH,
          type: 'expense',
          category: '',
          date: u.date,
        }))
      );
      return;
    }
    const parsed = parseVoiceTransactions(text, {
      defaultCurrency,
      activeYear,
      activeMonth,
      rates,
    });
    setDrafts(parsed);
  };

  if (!open) return null;

  const toggleRecording = () => {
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
          'Microphone speech recognition is unavailable here. You can type or paste your phrase below.',
          'Распознавание речи недоступно в этом браузере. Вы можете ввести или вставить фразу ниже.',
          'Розпізнавання мовлення недоступне у цьому браузері. Ви можете ввести або вставити фразу нижче.'
        )
      );
      return;
    }

    try {
      const rec = new SR();
      rec.lang = lang === 'en' ? 'en-US' : lang === 'uk' ? 'uk-UA' : 'ru-RU';
      rec.interimResults = true;
      rec.continuous = true;
      rec.onresult = (ev) => {
        let full = '';
        for (let i = 0; i < ev.results.length; i++) {
          full += ev.results[i][0].transcript + ' ';
        }
        reparseText(full.trim());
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

  const updateDraft = (idx: number, patch: Partial<VoiceDraftItem>) => {
    setDrafts((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = { ...item, ...patch };
        if (patch.title !== undefined && patch.category === undefined && patch.type === undefined) {
          const detected = analyzeCommentForTransaction(patch.title, next.type);
          if (detected.matched) {
            next.type = detected.type;
            next.category = detected.category;
          }
        }
        if (patch.type && patch.type !== item.type) {
          const list = patch.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
          if (!list.some((c) => c.id === next.category)) {
            next.category = list[0].id;
          }
        }
        next.amountUAH = toUAH(next.amount, next.currency, rates);
        return next;
      })
    );
  };

  const removeDraft = (idx: number) => {
    setDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleApply = () => {
    const valid = drafts.filter((d) => Number(d.amount) > 0);
    if (!valid.length) {
      onToast(
        pickLang(
          lang,
          'Add at least one entry with an amount',
          'Укажите сумму хотя бы для одной операции',
          'Вкажіть суму хоча б для однієї операції'
        )
      );
      return;
    }
    if (isUtilitiesMode && onApplyUtilities) {
      const records: UtilityRecord[] = valid.map((d, idx) => ({
        id: `util_v_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        title:
          d.title.trim() ||
          pickLang(lang, 'Utility payment', 'Коммунальный платёж', 'Комунальний платіж'),
        amount: Math.round(Number(d.amount) * 100) / 100,
        currency: d.currency,
        amountUAH: toUAH(d.amount, d.currency, rates),
        date: d.date,
      }));
      onApplyUtilities(records);
      onClose();
      return;
    }
    const txs: Transaction[] = valid.map((d, idx) => ({
      id: `tx_v_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      title: d.title.trim() || getCategoryDisplayName(d.category, lang).replace(/^[^\s]+\s/, ''),
      amount: Math.round(Number(d.amount) * 100) / 100,
      currency: d.currency,
      amountUAH: toUAH(d.amount, d.currency, rates),
      type: d.type,
      category: d.category,
      date: d.date,
    }));
    onApplyTransactions(txs);
    onClose();
  };

  return (
    <div
      id="voice-modal"
      className="fixed inset-0 z-[115] flex items-center justify-center p-3 bg-slate-950/72"
      role="dialog"
      aria-modal="true"
      aria-label={dict.voiceTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="app-surface w-full max-w-md max-h-[92vh] overflow-y-auto overscroll-contain p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black text-base flex items-center gap-1.5">
            <span>{isUtilitiesMode ? '🏠' : '🎤'}</span>
            <span>
              {isUtilitiesMode
                ? pickLang(lang, 'Voice · Utilities', 'Голос · Коммуналка', 'Голос · Комуналка')
                : dict.voiceTitle}
            </span>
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

        {/* Record button + live transcript */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={toggleRecording}
            aria-label={
              recording
                ? pickLang(lang, 'Stop recording', 'Остановить запись', 'Зупинити запис')
                : pickLang(lang, 'Start voice recording', 'Начать голосовую запись', 'Почати голосовий запис')
            }
            className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 ${
              recording ? 'comment-mic-recording' : 'comment-mic-idle'
            }`}
          >
            {recording ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
          </button>

          <textarea
            rows={2}
            value={transcript}
            onChange={(e) => reparseText(e.target.value)}
            placeholder={
              isUtilitiesMode
                ? pickLang(
                    lang,
                    'e.g. Electricity 1250, water 420 yesterday',
                    'Например: «Свет 1250 гривен, вода 420 вчера»',
                    'Наприклад: «Світло 1250 гривень, вода 420 вчора»'
                  )
                : dict.voicePh
            }
            data-testid="voice-transcript-input"
            className="app-input w-full px-3 py-2 text-xs sm:text-sm font-bold resize-none"
          />
        </div>

        {/* Parsed editable cards (with unified branded date picker!) */}
        {drafts.length > 0 && (
          <div className="space-y-2.5">
            {drafts.map((item, idx) => {
              const catList = item.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
              return (
                <div
                  key={idx}
                  data-testid={`voice-draft-card-${idx}`}
                  className="app-subsurface p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    {isUtilitiesMode ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-[10px] font-black">
                        ⚡ {pickLang(lang, 'Utilities · reference', 'Коммуналка · справочно', 'Комуналка · довідково')}
                      </span>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        {(['expense', 'income'] as TxType[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => updateDraft(idx, { type: t })}
                            className={`px-2 py-1 rounded-lg text-[11px] font-extrabold ${
                              item.type === t
                                ? t === 'income'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-rose-600 text-white'
                                : 'app-subsurface text-muted'
                            }`}
                          >
                            {t === 'income' ? dict.voiceIncome : dict.voiceExpense}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => removeDraft(idx)}
                      aria-label={pickLang(lang, 'Remove item', 'Удалить карточку', 'Видалити картку')}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-muted hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={item.amount || ''}
                      onChange={(e) =>
                        updateDraft(idx, { amount: parseFloat(e.target.value.replace(',', '.')) || 0 })
                      }
                      aria-label={dict.amount}
                      className="app-input col-span-2 px-2.5 py-1.5 text-sm font-black tabular-nums"
                    />
                    <select
                      value={item.currency}
                      onChange={(e) => updateDraft(idx, { currency: e.target.value as CurrencyCode })}
                      aria-label={dict.currency}
                      className="app-input px-2 py-1.5 text-xs font-extrabold"
                    >
                      {availableCurrencies.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateDraft(idx, { title: e.target.value })}
                    placeholder={dict.voiceCommentPh}
                    className="app-input w-full px-2.5 py-1.5 text-xs font-bold"
                  />

                  <div className={`grid gap-1.5 ${isUtilitiesMode ? 'grid-cols-1' : 'grid-cols-2'}`}>
                    {!isUtilitiesMode && (
                      <select
                        value={item.category}
                        onChange={(e) => updateDraft(idx, { category: e.target.value })}
                        aria-label={dict.category}
                        className="app-input px-2 py-1.5 text-xs font-extrabold min-w-0"
                      >
                        {catList.map((c) => (
                          <option key={c.id} value={c.id}>
                            {getCategoryDisplayName(c.id, lang)}
                          </option>
                        ))}
                      </select>
                    )}

                    {/* Branded calendar picker button */}
                    <button
                      type="button"
                      data-testid={`voice-date-trigger-${idx}`}
                      onClick={() =>
                        onPickDate(item.date, dict.date, false, (iso) =>
                          updateDraft(idx, { date: iso })
                        )
                      }
                      className="nm-date-trigger !py-1.5 !px-2 !text-[11px]"
                    >
                      <span className="truncate">{formatIsoDateFriendly(item.date, lang)}</span>
                      <CalendarIcon className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer buttons */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setTranscript('');
              setDrafts([]);
            }}
            className="py-2.5 px-3 rounded-xl text-xs font-extrabold app-subsurface text-muted"
          >
            {dict.voiceClear}
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={!drafts.some((d) => d.amount > 0)}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-black text-white bg-indigo-600 shadow-md disabled:opacity-45"
          >
            {dict.voiceApply} ({drafts.filter((d) => d.amount > 0).length})
          </button>
        </div>
      </div>
    </div>
  );
}
