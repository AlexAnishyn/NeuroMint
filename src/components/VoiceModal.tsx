import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  Mic,
  MicOff,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  I18N,
  INCOME_CATEGORIES,
  pickLang,
} from '../data/constants';
import type {
  CurrencyCode,
  ExchangeRates,
  LangCode,
  Transaction,
  TxType,
  UtilityRecord,
  UtilityServiceDef,
  VoiceDraftItem,
} from '../types';
import { toUAH } from '../utils/currency';
import {
  EMPTY_CATEGORY_PREFS,
  getCategoriesForType,
  getCategoryLabelWithCustom,
  type CategoryCustomizationState,
  type CustomCategoryDef,
} from '../utils/customCategories';
import { startSpeechRecognition, type SpeechSessionHandle } from '../utils/speechInput';
import {
  UTILITY_SERVICE_COLORS,
  UTILITY_SERVICE_ICONS,
  detectUtilityService,
  getDefaultUtilityServices,
  getUtilityColorForIcon,
  parseVoiceUtilityRecords,
} from '../utils/utilities';
import {
  EMPTY_VOICE_DRAFT_EDITOR_STATE,
  applySpeechTranscriptToDraftState,
  clearVoiceDraft,
  finalizeLiveDrafts,
  getPersistableVoiceDraftPayload,
  hydrateVoiceDraftState,
  loadVoiceDraft,
  removeDraftAtIndex,
  saveVoiceDraft,
  updateDraftAtIndex,
  type VoiceDraftEditorState,
} from '../utils/voiceDraftStorage';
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
  customCategories?: CustomCategoryDef[];
  categoryPrefs?: CategoryCustomizationState;
  utilityServices?: UtilityServiceDef[];
  onAddUtilityService?: (input: { label: string; icon: string; color: string }) => void;
  onUpdateUtilityService?: (id: string, patch: { label: string; icon: string; color: string }) => void;
  onDeleteUtilityService?: (id: string) => void;
  onDraftPresenceChange?: () => void;
  onPickDate: (currentIso: string, title: string, allowClear: boolean, cb: (iso: string) => void) => void;
  onApplyTransactions: (txs: Transaction[]) => void;
  onApplyUtilities?: (items: UtilityRecord[]) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const SVC_LONG_PRESS_MS = 450;

export function VoiceModal({
  open,
  lang,
  defaultCurrency,
  availableCurrencies,
  rates,
  activeYear,
  activeMonth,
  mode = 'budget',
  customCategories = [],
  categoryPrefs = EMPTY_CATEGORY_PREFS,
  utilityServices,
  onAddUtilityService,
  onUpdateUtilityService,
  onDeleteUtilityService,
  onDraftPresenceChange,
  onPickDate,
  onApplyTransactions,
  onApplyUtilities,
  onClose,
  onToast,
}: VoiceModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const isUtilitiesMode = mode === 'utilities';
  const [editorState, setEditorState] = useState<VoiceDraftEditorState>(
    EMPTY_VOICE_DRAFT_EDITOR_STATE
  );
  const [recording, setRecording] = useState(false);

  const transcript = editorState.transcript;
  const drafts = [...editorState.committedDrafts, ...editorState.liveDrafts];

  // Inline utility service editor & creator inside Voice Utilities mode
  const [managingSvcTarget, setManagingSvcTarget] = useState<{ svcId: string; cardIdx: number } | null>(null);
  const [editSvcName, setEditSvcName] = useState('');
  const [editSvcIcon, setEditSvcIcon] = useState('💡');
  const [editSvcColor, setEditSvcColor] = useState(UTILITY_SERVICE_COLORS[0]);

  const [creatingSvcCardIdx, setCreatingSvcCardIdx] = useState<number | null>(null);
  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcIcon, setNewSvcIcon] = useState('💡');
  const [newSvcColor, setNewSvcColor] = useState(UTILITY_SERVICE_COLORS[0]);

  const speechRef = useRef<SpeechSessionHandle | null>(null);
  const hydratedRef = useRef(false);
  const onDraftPresenceChangeRef = useRef(onDraftPresenceChange);
  onDraftPresenceChangeRef.current = onDraftPresenceChange;
  const lastDraftPresenceRef = useRef<boolean | null>(null);
  const svcPressTimerRef = useRef<number | null>(null);
  const svcPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const svcLongPressedRef = useRef<string | null>(null);

  const quickServices =
    utilityServices && utilityServices.length > 0
      ? utilityServices
      : getDefaultUtilityServices(lang);

  const parseTextToDrafts = (text: string): VoiceDraftItem[] => {
    if (!text.trim()) return [];
    if (isUtilitiesMode) {
      const utilDrafts = parseVoiceUtilityRecords(text, {
        defaultCurrency,
        activeYear,
        activeMonth,
        rates,
        lang,
        services: quickServices,
      });
      return utilDrafts.map((u) => ({
        title: u.title,
        amount: u.amount,
        currency: u.currency,
        amountUAH: u.amountUAH,
        type: 'expense',
        category: u.service || '',
        date: u.date,
      }));
    }
    return parseVoiceTransactions(text, {
      defaultCurrency,
      activeYear,
      activeMonth,
      rates,
    });
  };
  const parseTextToDraftsRef = useRef(parseTextToDrafts);
  parseTextToDraftsRef.current = parseTextToDrafts;

  // Restore any unsaved draft (up to 1 hour old) when the modal opens.
  // Always leaves the microphone input box clean when cards are restored.
  useEffect(() => {
    if (!open) {
      hydratedRef.current = false;
      lastDraftPresenceRef.current = null;
      return;
    }
    setManagingSvcTarget(null);
    setCreatingSvcCardIdx(null);
    setNewSvcName('');
    setNewSvcIcon('💡');
    setNewSvcColor(UTILITY_SERVICE_COLORS[0]);

    const restored = loadVoiceDraft(mode);
    if (restored) {
      const hydrated = hydrateVoiceDraftState(restored, (txt) => parseTextToDraftsRef.current(txt));
      setEditorState(hydrated);
      lastDraftPresenceRef.current =
        hydrated.committedDrafts.length > 0 || Boolean(hydrated.transcript.trim());
    } else {
      setEditorState(EMPTY_VOICE_DRAFT_EDITOR_STATE);
      lastDraftPresenceRef.current = false;
    }
    hydratedRef.current = true;

    return () => {
      if (svcPressTimerRef.current !== null) {
        window.clearTimeout(svcPressTimerRef.current);
        svcPressTimerRef.current = null;
      }
      if (speechRef.current) {
        speechRef.current.stop();
        speechRef.current = null;
      }
      setRecording(false);
    };
  }, [open, mode]);

  // Auto-persist unsaved draft for 1 hour so closing the modal or leaving the app never loses dictation
  useEffect(() => {
    if (!open || !hydratedRef.current) return;
    const payload = getPersistableVoiceDraftPayload(editorState);
    const hasContent = Boolean(payload.transcript.trim() || payload.drafts.length > 0);
    if (hasContent) {
      saveVoiceDraft(mode, payload.transcript, payload.drafts);
    } else {
      clearVoiceDraft(mode);
    }
    if (lastDraftPresenceRef.current !== hasContent) {
      lastDraftPresenceRef.current = hasContent;
      onDraftPresenceChangeRef.current?.();
    }
  }, [open, mode, editorState]);

  const handleManualTranscriptChange = (text: string) => {
    setEditorState((prev) => ({
      committedDrafts: prev.committedDrafts,
      transcript: text,
      liveDrafts: parseTextToDraftsRef.current(text),
    }));
  };

  if (!open) return null;

  const toggleRecording = () => {
    if (recording && speechRef.current) {
      speechRef.current.stop();
      speechRef.current = null;
      setRecording(false);
      setEditorState((prev) => finalizeLiveDrafts(prev, true));
      return;
    }

    // Commit any typed preview cards and start recording from a completely clean mic input field
    setEditorState((prev) => finalizeLiveDrafts(prev, false));
    setRecording(true);
    const session = startSpeechRecognition({
      lang,
      continuous: true,
      prompt: isUtilitiesMode
        ? pickLang(
            lang,
            'Say services and amounts, e.g. Electricity 1250, water 420',
            'Надиктуйте услуги и суммы, напр. «Свет 1250, вода 420»',
            'Надиктуйте послуги та суми, напр. «Світло 1250, вода 420»'
          )
        : pickLang(
            lang,
            'Say operation and amount, e.g. Coffee 120',
            'Надиктуйте операции, напр. «Кофе 120, такси 250»',
            'Надиктуйте операції, напр. «Кава 120, таксі 250»'
          ),
      onResult: (spoken, isFinal) => {
        setEditorState((prev) =>
          applySpeechTranscriptToDraftState(prev, spoken, isFinal, (txt) =>
            parseTextToDraftsRef.current(txt)
          )
        );
      },
      onError: (msg) => {
        if (msg) onToast(msg);
      },
      onEnd: () => {
        setRecording(false);
        speechRef.current = null;
        setEditorState((prev) => finalizeLiveDrafts(prev, true));
      },
    });
    if (session) {
      speechRef.current = session;
    } else {
      setRecording(false);
    }
  };

  const clearSvcPressTimer = () => {
    if (svcPressTimerRef.current !== null) {
      window.clearTimeout(svcPressTimerRef.current);
      svcPressTimerRef.current = null;
    }
    svcPressStartRef.current = null;
  };

  const openManageService = (svc: UtilityServiceDef, cardIdx: number) => {
    setCreatingSvcCardIdx(null);
    setManagingSvcTarget({ svcId: svc.id, cardIdx });
    setEditSvcName(svc.label);
    setEditSvcIcon(svc.icon);
    setEditSvcColor(svc.color);
  };

  const startSvcLongPress = (
    svc: UtilityServiceDef,
    cardIdx: number,
    clientX: number,
    clientY: number
  ) => {
    if (!onUpdateUtilityService && !onDeleteUtilityService) return;
    clearSvcPressTimer();
    svcPressStartRef.current = { x: clientX, y: clientY };
    svcPressTimerRef.current = window.setTimeout(() => {
      svcPressTimerRef.current = null;
      svcLongPressedRef.current = `${cardIdx}:${svc.id}`;
      openManageService(svc, cardIdx);
      try {
        navigator.vibrate?.(18);
      } catch {
        // ignore
      }
    }, SVC_LONG_PRESS_MS);
  };

  const handleSaveServiceEdit = () => {
    if (!managingSvcTarget || !onUpdateUtilityService) return;
    const trimmed = editSvcName.trim();
    if (!trimmed) {
      onToast(pickLang(lang, 'Enter service name', 'Введите название услуги', 'Введіть назву послуги'));
      return;
    }
    const prevSvc = quickServices.find((s) => s.id === managingSvcTarget.svcId);
    onUpdateUtilityService(managingSvcTarget.svcId, {
      label: trimmed,
      icon: editSvcIcon,
      color: editSvcColor,
    });
    if (prevSvc) {
      const oldLower = prevSvc.label.trim().toLowerCase();
      setEditorState((prev) => {
        const promoted = finalizeLiveDrafts(prev, true);
        return {
          ...promoted,
          committedDrafts: promoted.committedDrafts.map((d, i) => {
            const catMatch =
              i === managingSvcTarget.cardIdx || d.category.trim().toLowerCase() === oldLower;
            const titleLiterallyOld = d.title.trim().toLowerCase() === oldLower;
            if (!catMatch && !titleLiterallyOld) return d;
            return {
              ...d,
              category: catMatch ? trimmed : d.category,
              title: titleLiterallyOld ? trimmed : d.title,
            };
          }),
        };
      });
    }
    setManagingSvcTarget(null);
  };

  const handleDeleteManagedService = () => {
    if (!managingSvcTarget || !onDeleteUtilityService) return;
    if (quickServices.length <= 1) {
      onToast(
        pickLang(
          lang,
          'At least one service must remain',
          'Должна остаться хотя бы одна услуга',
          'Має залишитися хоча б одна послуга'
        )
      );
      return;
    }
    const prevSvc = quickServices.find((s) => s.id === managingSvcTarget.svcId);
    onDeleteUtilityService(managingSvcTarget.svcId);
    if (prevSvc) {
      const fallback = quickServices.find((s) => s.id !== managingSvcTarget.svcId);
      const oldLower = prevSvc.label.trim().toLowerCase();
      setEditorState((prev) => {
        const promoted = finalizeLiveDrafts(prev, true);
        return {
          ...promoted,
          committedDrafts: promoted.committedDrafts.map((d) =>
            d.category.trim().toLowerCase() === oldLower
              ? { ...d, category: fallback?.label || '' }
              : d
          ),
        };
      });
    }
    setManagingSvcTarget(null);
  };

  const handleCreateCustomService = (cardIdx: number) => {
    if (!onAddUtilityService) return;
    const trimmed = newSvcName.trim();
    if (!trimmed) {
      onToast(pickLang(lang, 'Enter service name', 'Введите название услуги', 'Введіть назву послуги'));
      return;
    }
    onAddUtilityService({
      label: trimmed,
      icon: newSvcIcon,
      color: newSvcColor,
    });
    updateDraft(cardIdx, { category: trimmed });
    setNewSvcName('');
    setCreatingSvcCardIdx(null);
  };

  const updateDraft = (idx: number, patch: Partial<VoiceDraftItem>) => {
    setEditorState((prev) =>
      updateDraftAtIndex(prev, idx, (item) => {
        const next = { ...item, ...patch };
        if (
          isUtilitiesMode &&
          patch.title !== undefined &&
          patch.category === undefined
        ) {
          const detectedSvc = detectUtilityService(patch.title, quickServices, lang);
          if (detectedSvc) {
            next.category = detectedSvc.label;
          }
        }
        if (
          !isUtilitiesMode &&
          patch.title !== undefined &&
          patch.category === undefined &&
          patch.type === undefined
        ) {
          const detected = analyzeCommentForTransaction(patch.title, next.type, customCategories);
          if (detected.matched) {
            next.type = detected.type;
            next.category = detected.category;
          }
        }
        if (!isUtilitiesMode && patch.type && patch.type !== item.type) {
          const list = getCategoriesForType(patch.type, customCategories, categoryPrefs);
          if (!list.some((c) => c.id === next.category)) {
            next.category =
              list[0]?.id ||
              (patch.type === 'income' ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[0].id);
          }
        }
        next.amountUAH = toUAH(next.amount, next.currency, rates);
        return next;
      })
    );
  };

  const removeDraft = (idx: number) => {
    setEditorState((prev) => removeDraftAtIndex(prev, idx));
    setManagingSvcTarget(null);
    setCreatingSvcCardIdx(null);
  };

  const handleClearInputOnly = () => {
    setEditorState((prev) => ({
      ...prev,
      transcript: '',
      liveDrafts: [],
    }));
  };

  const handleClearDraft = () => {
    if (speechRef.current) {
      speechRef.current.stop();
      speechRef.current = null;
      setRecording(false);
    }
    setEditorState(EMPTY_VOICE_DRAFT_EDITOR_STATE);
    setManagingSvcTarget(null);
    setCreatingSvcCardIdx(null);
    clearVoiceDraft(mode);
    onDraftPresenceChange?.();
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
      const records: UtilityRecord[] = valid.map((d, idx) => {
        const trimmedTitle = d.title.trim();
        const resolvedService =
          d.category.trim() ||
          detectUtilityService(trimmedTitle, quickServices, lang)?.label ||
          undefined;
        return {
          id: `util_v_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          title:
            trimmedTitle ||
            resolvedService ||
            pickLang(lang, 'Utility payment', 'Коммунальный платёж', 'Комунальний платіж'),
          ...(resolvedService ? { service: resolvedService } : {}),
          amount: Math.round(Number(d.amount) * 100) / 100,
          currency: d.currency,
          amountUAH: toUAH(d.amount, d.currency, rates),
          date: d.date,
        };
      });
      clearVoiceDraft(mode);
      setEditorState(EMPTY_VOICE_DRAFT_EDITOR_STATE);
      onDraftPresenceChange?.();
      onApplyUtilities(records);
      onClose();
      return;
    }
    const txs: Transaction[] = valid.map((d, idx) => ({
      id: `tx_v_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      title:
        d.title.trim() ||
        getCategoryLabelWithCustom(d.category, lang, customCategories, categoryPrefs).replace(
          /^[^\s]+\s/,
          ''
        ),
      amount: Math.round(Number(d.amount) * 100) / 100,
      currency: d.currency,
      amountUAH: toUAH(d.amount, d.currency, rates),
      type: d.type,
      category: d.category,
      date: d.date,
    }));
    clearVoiceDraft(mode);
    setEditorState(EMPTY_VOICE_DRAFT_EDITOR_STATE);
    onDraftPresenceChange?.();
    onApplyTransactions(txs);
    onClose();
  };

  return (
    <div
      id="voice-modal"
      data-testid="voice-modal"
      className="fixed inset-0 z-[115] flex items-center justify-center p-3 bg-slate-950/72"
      role="dialog"
      aria-modal="true"
      aria-label={dict.voiceTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="app-surface w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2.5 shrink-0">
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
            data-testid="voice-close-btn"
            onClick={onClose}
            aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
            className="w-8 h-8 rounded-full app-subsurface flex items-center justify-center text-muted cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-3 space-y-3">

        {/* Record button + clean mic transcript input */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            data-testid="voice-mic-btn"
            onClick={toggleRecording}
            aria-label={
              recording
                ? pickLang(lang, 'Stop recording', 'Остановить запись', 'Зупинити запис')
                : pickLang(lang, 'Start voice recording', 'Начать голосовую запись', 'Почати голосовий запис')
            }
            className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer ${
              recording ? 'comment-mic-recording' : 'comment-mic-idle'
            }`}
          >
            {recording ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
          </button>

          <div className="relative w-full">
            <textarea
              rows={2}
              value={transcript}
              onChange={(e) => handleManualTranscriptChange(e.target.value)}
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
              className="app-input w-full px-3 py-2 pr-8 text-xs sm:text-sm font-bold resize-none"
            />
            {transcript.length > 0 && (
              <button
                type="button"
                data-testid="voice-input-clear-btn"
                onClick={handleClearInputOnly}
                aria-label={pickLang(lang, 'Clear text field', 'Очистить поле ввода', 'Очистити поле вводу')}
                className="absolute right-2 top-2 w-6 h-6 rounded-full app-subsurface flex items-center justify-center text-muted hover:text-rose-500 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Parsed editable cards */}
        {drafts.length > 0 && (
          <div className="space-y-2.5">
            {drafts.map((item, idx) => {
              const catList = getCategoriesForType(item.type, customCategories, categoryPrefs);
              const activeSvcLabel = isUtilitiesMode
                ? item.category.trim() ||
                  detectUtilityService(item.title, quickServices, lang)?.label ||
                  ''
                : '';
              const matchedSvc = isUtilitiesMode
                ? quickServices.find(
                    (s) => s.label.trim().toLowerCase() === activeSvcLabel.toLowerCase()
                  ) || quickServices[0]
                : null;
              const isManagingThisCard =
                isUtilitiesMode && managingSvcTarget?.cardIdx === idx;
              const isCreatingThisCard =
                isUtilitiesMode && creatingSvcCardIdx === idx;

              return (
                <div
                  key={idx}
                  data-testid={`voice-draft-card-${idx}`}
                  className="app-subsurface p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    {isUtilitiesMode ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-[10px] font-black">
                          ⚡ {pickLang(lang, 'Utilities · relatives', 'Коммуналка · родственники', 'Комуналка · родичі')}
                        </span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        {(['expense', 'income'] as TxType[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => updateDraft(idx, { type: t })}
                            className={`px-2 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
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
                      data-testid={`voice-draft-delete-${idx}`}
                      onClick={() => removeDraft(idx)}
                      aria-label={pickLang(lang, 'Remove item', 'Удалить карточку', 'Видалити картку')}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-muted hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Utilities mode: 1-tap service switch + long-press edit/delete + custom creator */}
                  {isUtilitiesMode && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-extrabold text-muted">
                          {pickLang(
                            lang,
                            'Service (long-press to edit)',
                            'Услуга (зажмите для ред.)',
                            'Послуга (затисніть для ред.)'
                          )}
                        </span>
                        <div className="flex items-center gap-2">
                          {onUpdateUtilityService && matchedSvc && (
                            <button
                              type="button"
                              data-testid={`voice-edit-svc-btn-${idx}`}
                              onClick={() => openManageService(matchedSvc, idx)}
                              className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-muted hover:text-cyan-600 dark:hover:text-cyan-300 cursor-pointer"
                            >
                              <Pencil className="w-2.5 h-2.5" />
                              <span>{pickLang(lang, 'Edit', 'Изм.', 'Змін.')}</span>
                            </button>
                          )}
                          {onAddUtilityService && (
                            <button
                              type="button"
                              data-testid={`voice-add-custom-svc-toggle-${idx}`}
                              onClick={() => {
                                setManagingSvcTarget(null);
                                setCreatingSvcCardIdx((cur) => (cur === idx ? null : idx));
                              }}
                              className="inline-flex items-center gap-0.5 text-[10px] font-black text-cyan-600 dark:text-cyan-300 hover:underline cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{pickLang(lang, 'Custom', 'Своя', 'Своя')}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto overscroll-contain pr-0.5">
                        {quickServices.map((svc) => {
                          const active =
                            activeSvcLabel.toLowerCase() === svc.label.toLowerCase();
                          const isManagingChip =
                            isManagingThisCard && managingSvcTarget?.svcId === svc.id;
                          return (
                            <button
                              key={svc.id}
                              type="button"
                              data-testid={`voice-svc-chip-${idx}-${svc.id}`}
                              data-active={active ? '1' : '0'}
                              aria-pressed={active}
                              onPointerDown={(e) => {
                                if (e.button !== 0 && e.pointerType === 'mouse') return;
                                startSvcLongPress(svc, idx, e.clientX, e.clientY);
                              }}
                              onPointerMove={(e) => {
                                if (!svcPressStartRef.current) return;
                                if (
                                  Math.hypot(
                                    e.clientX - svcPressStartRef.current.x,
                                    e.clientY - svcPressStartRef.current.y
                                  ) > 8
                                ) {
                                  clearSvcPressTimer();
                                }
                              }}
                              onPointerUp={clearSvcPressTimer}
                              onPointerCancel={clearSvcPressTimer}
                              onPointerLeave={clearSvcPressTimer}
                              onContextMenu={(e) => {
                                if (!onUpdateUtilityService && !onDeleteUtilityService) return;
                                e.preventDefault();
                                clearSvcPressTimer();
                                openManageService(svc, idx);
                              }}
                              onClick={() => {
                                const key = `${idx}:${svc.id}`;
                                if (svcLongPressedRef.current === key) {
                                  svcLongPressedRef.current = null;
                                  return;
                                }
                                updateDraft(idx, { category: svc.label });
                              }}
                              className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border select-none transition-all cursor-pointer ${
                                isManagingChip
                                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500 ring-2 ring-amber-500/35'
                                  : active
                                    ? 'bg-cyan-600 text-white border-cyan-500 shadow-xs'
                                    : 'app-surface border-transparent hover:border-cyan-500/40'
                              }`}
                            >
                              {svc.icon} {svc.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Inline Edit / Delete Service Panel inside Voice Card */}
                      {isManagingThisCard && onUpdateUtilityService && (
                        <div
                          data-testid="voice-svc-manage-panel"
                          className="app-surface rounded-xl p-2 space-y-2 border-2 border-amber-500/45"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-black">
                              {pickLang(lang, 'Edit service', 'Редактировать услугу', 'Редагувати послугу')}
                            </span>
                            <button
                              type="button"
                              onClick={() => setManagingSvcTarget(null)}
                              className="text-muted hover:opacity-80 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              data-testid="voice-svc-edit-emoji"
                              value={editSvcIcon}
                              onChange={(e) => setEditSvcIcon(e.target.value.slice(0, 8))}
                              className="app-input w-10 px-1 py-1 text-center text-sm font-bold shrink-0"
                            />
                            <input
                              type="text"
                              data-testid="voice-svc-edit-name"
                              value={editSvcName}
                              onChange={(e) => setEditSvcName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveServiceEdit();
                                }
                              }}
                              className="app-input flex-1 min-w-0 px-2 py-1 text-xs font-bold"
                            />
                          </div>
                          <div className="grid grid-cols-8 gap-1">
                            {UTILITY_SERVICE_ICONS.map((ic) => (
                              <button
                                key={ic}
                                type="button"
                                onClick={() => {
                                  setEditSvcIcon(ic);
                                  setEditSvcColor(getUtilityColorForIcon(ic));
                                }}
                                className={`h-6 rounded-lg text-xs flex items-center justify-center cursor-pointer ${
                                  editSvcIcon === ic
                                    ? 'bg-amber-500/25 ring-2 ring-amber-500'
                                    : 'hover:bg-slate-500/10'
                                }`}
                              >
                                {ic}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {UTILITY_SERVICE_COLORS.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                aria-label={hex}
                                onClick={() => setEditSvcColor(hex)}
                                className={`w-4 h-4 rounded-full cursor-pointer ${
                                  editSvcColor === hex ? 'ring-2 ring-offset-1 ring-cyan-500 scale-110' : ''
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {onDeleteUtilityService && quickServices.length > 1 && (
                              <button
                                type="button"
                                data-testid="voice-svc-edit-delete"
                                onClick={handleDeleteManagedService}
                                className="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>{pickLang(lang, 'Delete', 'Удалить', 'Видалити')}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              data-testid="voice-svc-edit-save"
                              onClick={handleSaveServiceEdit}
                              className="flex-1 py-1 px-2.5 rounded-lg bg-cyan-600 text-white text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>{pickLang(lang, 'Save', 'Сохранить', 'Зберегти')}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Custom Service Creator inside Voice Card */}
                      {isCreatingThisCard && onAddUtilityService && (
                        <div
                          data-testid="voice-custom-svc-creator"
                          className="app-surface rounded-xl p-2 space-y-2 border border-cyan-500/35"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-black">
                              {pickLang(lang, 'New service', 'Новая услуга', 'Нова послуга')}
                            </span>
                            <button
                              type="button"
                              onClick={() => setCreatingSvcCardIdx(null)}
                              className="text-muted hover:opacity-80 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              data-testid="voice-custom-svc-emoji"
                              value={newSvcIcon}
                              onChange={(e) => setNewSvcIcon(e.target.value.slice(0, 8))}
                              className="app-input w-10 px-1 py-1 text-center text-sm font-bold shrink-0"
                            />
                            <input
                              type="text"
                              data-testid="voice-custom-svc-name"
                              value={newSvcName}
                              onChange={(e) => setNewSvcName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleCreateCustomService(idx);
                                }
                              }}
                              placeholder={pickLang(lang, 'e.g. Parking...', 'Напр.: Парковка...', 'Напр.: Парковка...')}
                              className="app-input flex-1 min-w-0 px-2 py-1 text-xs font-bold"
                            />
                            <button
                              type="button"
                              data-testid="voice-custom-svc-save"
                              onClick={() => handleCreateCustomService(idx)}
                              className="px-2 py-1 rounded-lg bg-cyan-600 text-white text-[11px] font-black flex items-center gap-0.5 shrink-0 cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>{pickLang(lang, 'Add', 'Ок', 'Ок')}</span>
                            </button>
                          </div>
                          <div className="grid grid-cols-8 gap-1">
                            {UTILITY_SERVICE_ICONS.map((ic) => (
                              <button
                                key={ic}
                                type="button"
                                onClick={() => {
                                  setNewSvcIcon(ic);
                                  setNewSvcColor(getUtilityColorForIcon(ic));
                                }}
                                className={`h-6 rounded-lg text-xs flex items-center justify-center cursor-pointer ${
                                  newSvcIcon === ic
                                    ? 'bg-cyan-500/20 ring-2 ring-cyan-500'
                                    : 'hover:bg-slate-500/10'
                                }`}
                              >
                                {ic}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={item.amount || ''}
                      onChange={(e) =>
                        updateDraft(idx, {
                          amount: parseFloat(e.target.value.replace(',', '.')) || 0,
                        })
                      }
                      aria-label={dict.amount}
                      placeholder="0"
                      className="app-input col-span-2 px-2.5 py-1.5 text-sm font-black tabular-nums"
                    />
                    <select
                      value={item.currency}
                      onChange={(e) =>
                        updateDraft(idx, { currency: e.target.value as CurrencyCode })
                      }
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
                    data-testid={`voice-draft-title-${idx}`}
                    value={item.title}
                    onChange={(e) => updateDraft(idx, { title: e.target.value })}
                    placeholder={
                      isUtilitiesMode
                        ? pickLang(
                            lang,
                            'Comment (exact spoken text)',
                            'Комментарий (как вы сказали)',
                            'Коментар (як ви сказали)'
                          )
                        : dict.voiceCommentPh
                    }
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
                            {getCategoryLabelWithCustom(c.id, lang, customCategories, categoryPrefs)}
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

        </div>

        {/* Pinned Footer buttons */}
        <div className="flex items-center gap-2 px-4 py-3 border-t border-slate-500/15 shrink-0">
          <button
            type="button"
            data-testid="voice-clear-btn"
            onClick={handleClearDraft}
            className="py-2.5 px-3 rounded-xl text-xs font-extrabold app-subsurface text-muted cursor-pointer"
          >
            {dict.voiceClear}
          </button>
          <button
            type="button"
            data-testid="voice-apply-btn"
            onClick={handleApply}
            disabled={!drafts.some((d) => d.amount > 0)}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-black text-white bg-indigo-600 shadow-md disabled:opacity-45 cursor-pointer"
          >
            {dict.voiceApply} ({drafts.filter((d) => d.amount > 0).length})
          </button>
        </div>
      </div>
    </div>
  );
}
