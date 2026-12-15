import React, { useEffect, useRef, useState } from 'react';
import { Calendar as CalendarIcon, Check, Info, Mic, MicOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { I18N, pickLang } from '../data/constants';
import type {
  CurrencyCode,
  ExchangeRates,
  LangCode,
  UtilityRecord,
  UtilityServiceDef,
} from '../types';
import { formatMoney, getCurrencySymbol, toUAH } from '../utils/currency';
import { startSpeechRecognition, type SpeechSessionHandle } from '../utils/speechInput';
import {
  UTILITY_SERVICE_COLORS,
  UTILITY_SERVICE_ICONS,
  detectUtilityService,
  getDefaultUtilityServices,
  getUtilityColorForIcon,
  parseVoiceUtilityRecords,
} from '../utils/utilities';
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
  onAddService?: (input: { label: string; icon: string; color: string }) => void;
  onUpdateService?: (id: string, patch: { label: string; icon: string; color: string }) => void;
  onDeleteService?: (id: string) => void;
  onPickDate: (currentIso: string, title: string, allowClear: boolean, cb: (iso: string) => void) => void;
  onSave: (record: UtilityRecord, isEdit: boolean) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const SVC_LONG_PRESS_MS = 450;

export function UtilityModal({
  open,
  editingRecord,
  lang,
  defaultCurrency,
  availableCurrencies,
  rates,
  services,
  defaultDateIso,
  onAddService,
  onUpdateService,
  onDeleteService,
  onPickDate,
  onSave,
  onDelete,
  onClose,
  onToast,
}: UtilityModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const [title, setTitle] = useState('');
  const [service, setService] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [date, setDate] = useState(defaultDateIso);
  const [recording, setRecording] = useState(false);

  // Add custom service inline creator
  const [showCustomCreator, setShowCustomCreator] = useState(false);
  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcIcon, setNewSvcIcon] = useState('💡');
  const [newSvcColor, setNewSvcColor] = useState(UTILITY_SERVICE_COLORS[0]);

  // Edit / Delete service inline panel (triggered by long-press on chip or Edit button)
  const [managingSvcId, setManagingSvcId] = useState<string | null>(null);
  const [editSvcName, setEditSvcName] = useState('');
  const [editSvcIcon, setEditSvcIcon] = useState('💡');
  const [editSvcColor, setEditSvcColor] = useState(UTILITY_SERVICE_COLORS[0]);

  const speechRef = useRef<SpeechSessionHandle | null>(null);
  const serviceLockedRef = useRef(false);
  const svcPressTimerRef = useRef<number | null>(null);
  const svcPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const svcLongPressedRef = useRef<string | null>(null);

  const quickServices =
    services && services.length > 0 ? services : getDefaultUtilityServices(lang);

  useEffect(() => {
    if (!open) return;
    setShowCustomCreator(false);
    setManagingSvcId(null);
    setNewSvcName('');
    setNewSvcIcon('💡');
    setNewSvcColor(UTILITY_SERVICE_COLORS[0]);
    if (editingRecord) {
      const recTitle = editingRecord.title || '';
      const resolvedSvc =
        editingRecord.service ||
        detectUtilityService(recTitle, quickServices, lang)?.label ||
        '';
      setTitle(recTitle);
      setService(resolvedSvc);
      serviceLockedRef.current = Boolean(editingRecord.service);
      setAmount(String(editingRecord.amount));
      setCurrency(editingRecord.currency || defaultCurrency);
      setDate(editingRecord.date || defaultDateIso);
    } else {
      setTitle('');
      setService('');
      serviceLockedRef.current = false;
      setAmount('');
      setCurrency(defaultCurrency);
      setDate(defaultDateIso);
    }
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
  }, [open, editingRecord, defaultCurrency, defaultDateIso]);

  if (!open) return null;

  const activeSvcLabel =
    service.trim() || detectUtilityService(title, quickServices, lang)?.label || '';

  const selectedService =
    quickServices.find((s) => s.label.trim().toLowerCase() === activeSvcLabel.toLowerCase()) ||
    quickServices[0];

  const numAmt = parseFloat(amount.replace(',', '.')) || 0;
  const convertedPreview =
    numAmt > 0 && currency !== defaultCurrency
      ? `≈ ${formatMoney(toUAH(numAmt, currency, rates), lang, defaultCurrency, rates, false)}`
      : '';

  const clearSvcPressTimer = () => {
    if (svcPressTimerRef.current !== null) {
      window.clearTimeout(svcPressTimerRef.current);
      svcPressTimerRef.current = null;
    }
    svcPressStartRef.current = null;
  };

  const openManageService = (svc: UtilityServiceDef) => {
    setShowCustomCreator(false);
    setManagingSvcId(svc.id);
    setEditSvcName(svc.label);
    setEditSvcIcon(svc.icon);
    setEditSvcColor(svc.color);
  };

  const startSvcLongPress = (svc: UtilityServiceDef, clientX: number, clientY: number) => {
    if (!onUpdateService && !onDeleteService) return;
    clearSvcPressTimer();
    svcPressStartRef.current = { x: clientX, y: clientY };
    svcPressTimerRef.current = window.setTimeout(() => {
      svcPressTimerRef.current = null;
      svcLongPressedRef.current = svc.id;
      openManageService(svc);
      try {
        navigator.vibrate?.(18);
      } catch {
        // ignore
      }
    }, SVC_LONG_PRESS_MS);
  };

  const handleSaveServiceEdit = () => {
    if (!managingSvcId || !onUpdateService) return;
    const trimmed = editSvcName.trim();
    if (!trimmed) {
      onToast(pickLang(lang, 'Enter service name', 'Введите название услуги', 'Введіть назву послуги'));
      return;
    }
    const prevSvc = quickServices.find((s) => s.id === managingSvcId);
    onUpdateService(managingSvcId, {
      label: trimmed,
      icon: editSvcIcon,
      color: editSvcColor,
    });
    if (prevSvc) {
      const oldLower = prevSvc.label.trim().toLowerCase();
      if (service.trim().toLowerCase() === oldLower) setService(trimmed);
      if (title.trim().toLowerCase() === oldLower) setTitle(trimmed);
    }
    setManagingSvcId(null);
  };

  const handleDeleteManagedService = () => {
    if (!managingSvcId || !onDeleteService) return;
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
    const prevSvc = quickServices.find((s) => s.id === managingSvcId);
    onDeleteService(managingSvcId);
    if (prevSvc && service.trim().toLowerCase() === prevSvc.label.trim().toLowerCase()) {
      const fallback = quickServices.find((s) => s.id !== managingSvcId);
      setService(fallback?.label || '');
    }
    setManagingSvcId(null);
  };

  const handleCreateCustomService = () => {
    if (!onAddService) return;
    const trimmed = newSvcName.trim();
    if (!trimmed) {
      onToast(pickLang(lang, 'Enter service name', 'Введите название услуги', 'Введіть назву послуги'));
      return;
    }
    onAddService({
      label: trimmed,
      icon: newSvcIcon,
      color: newSvcColor,
    });
    serviceLockedRef.current = true;
    setService(trimmed);
    setNewSvcName('');
    setShowCustomCreator(false);
  };

  const toggleMic = () => {
    if (recording && speechRef.current) {
      speechRef.current.stop();
      speechRef.current = null;
      setRecording(false);
      return;
    }
    setRecording(true);
    const session = startSpeechRecognition({
      lang,
      continuous: false,
      prompt: pickLang(
        lang,
        'Say service and amount, e.g. Electricity 1250',
        'Скажите услугу и сумму, напр. «Свет 1250»',
        'Скажіть послугу та суму, напр. «Світло 1250»'
      ),
      onResult: (spoken) => {
        const cleaned = spoken.trim();
        if (!cleaned) return;
        const [y, m] = (date || defaultDateIso).split('-').map(Number);
        const now = new Date();
        const parsed = parseVoiceUtilityRecords(cleaned, {
          defaultCurrency,
          activeYear: y || now.getFullYear(),
          activeMonth: (m || 1) - 1,
          rates,
          lang,
          services: quickServices,
          now,
        });
        if (parsed.length > 0) {
          setTitle(parsed[0].title);
          if (parsed[0].service) {
            setService(parsed[0].service);
            serviceLockedRef.current = false;
          }
          if (parsed[0].amount > 0) setAmount(String(parsed[0].amount));
          setCurrency(parsed[0].currency);
          // Only replace date if the spoken phrase explicitly contained a date marker
          const hasDateWord =
            /(вчера|вчора|позавчера|сегодня|сьогодні|yesterday|today|\d{1,2}[./-]\d{1,2}|числ|январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр|січн|лют|берез|квіт|трав|черв|лип|серп|верес|жовт|листопад|груд)/i.test(
              cleaned
            );
          if (hasDateWord && parsed[0].date) {
            setDate(parsed[0].date);
          }
        } else {
          setTitle(cleaned);
          const det = detectUtilityService(cleaned, quickServices, lang);
          if (det) {
            setService(det.label);
            serviceLockedRef.current = false;
          }
        }
      },
      onError: (msg) => {
        if (msg) onToast(msg);
      },
      onEnd: () => {
        setRecording(false);
        speechRef.current = null;
      },
    });
    if (session) {
      speechRef.current = session;
    } else {
      setRecording(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!(numAmt > 0)) {
      onToast(pickLang(lang, 'Enter an amount', 'Укажите сумму', 'Вкажіть суму'));
      return;
    }
    const trimmedTitle = title.trim();
    const resolvedService =
      service.trim() ||
      detectUtilityService(trimmedTitle, quickServices, lang)?.label ||
      undefined;
    const cleanTitle =
      trimmedTitle ||
      resolvedService ||
      pickLang(lang, 'Utility payment', 'Коммунальный платёж', 'Комунальний платіж');
    const record: UtilityRecord = {
      id: editingRecord?.id || `util_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      ...(resolvedService ? { service: resolvedService } : {}),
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

        {/* Service selector with long-press edit/delete + custom creator + mic */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-extrabold text-muted">
              {pickLang(lang, 'Service', 'Услуга', 'Послуга')}
            </label>
            <div className="flex items-center gap-2">
              {onUpdateService && selectedService && (
                <button
                  type="button"
                  data-testid="utility-edit-selected-svc-btn"
                  onClick={() => openManageService(selectedService)}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-muted hover:text-cyan-600 dark:hover:text-cyan-300 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>{pickLang(lang, 'Edit', 'Изм.', 'Змін.')}</span>
                </button>
              )}
              {onAddService && (
                <button
                  type="button"
                  data-testid="utility-add-custom-svc-toggle"
                  onClick={() => {
                    setManagingSvcId(null);
                    setShowCustomCreator((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-black text-cyan-600 dark:text-cyan-300 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{pickLang(lang, 'Custom', 'Своя', 'Своя')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              data-testid="utility-title-input"
              value={title}
              onChange={(e) => {
                const val = e.target.value;
                setTitle(val);
                if (!serviceLockedRef.current) {
                  const det = detectUtilityService(val, quickServices, lang);
                  if (det) setService(det.label);
                }
              }}
              placeholder={pickLang(
                lang,
                'Comment, e.g. Gas distribution, Electricity...',
                'Комментарий, напр.: Распределение газа, Свет...',
                'Коментар, напр.: Розподіл газу, Світло...'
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

          <div
            data-testid="utility-services-grid"
            className="flex flex-wrap gap-1 pt-0.5 max-h-32 overflow-y-auto overscroll-contain pr-0.5"
          >
            {quickServices.map((svc) => {
              const active = activeSvcLabel.toLowerCase() === svc.label.toLowerCase();
              const isManaging = managingSvcId === svc.id;
              return (
                <button
                  key={svc.id}
                  type="button"
                  data-testid={`utility-svc-chip-${svc.id}`}
                  data-active={active ? '1' : '0'}
                  aria-pressed={active}
                  onPointerDown={(e) => {
                    if (e.button !== 0 && e.pointerType === 'mouse') return;
                    startSvcLongPress(svc, e.clientX, e.clientY);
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
                    if (!onUpdateService && !onDeleteService) return;
                    e.preventDefault();
                    clearSvcPressTimer();
                    openManageService(svc);
                  }}
                  onClick={() => {
                    if (svcLongPressedRef.current === svc.id) {
                      svcLongPressedRef.current = null;
                      return;
                    }
                    serviceLockedRef.current = true;
                    setService(svc.label);
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border select-none transition-all cursor-pointer ${
                    isManaging
                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500 ring-2 ring-amber-500/35'
                      : active
                        ? 'bg-cyan-600 text-white border-cyan-500 shadow-xs'
                        : 'app-subsurface border-transparent hover:border-cyan-500/40'
                  }`}
                >
                  {svc.icon} {svc.label}
                </button>
              );
            })}
          </div>

          {(onUpdateService || onDeleteService) && (
            <div className="text-[10px] font-bold text-muted">
              {pickLang(
                lang,
                'Long-press any service to edit or delete',
                'Удерживайте любую услугу для редактирования или удаления',
                'Утримуйте будь-яку послугу для редагування або видалення'
              )}
            </div>
          )}

          {/* Inline Edit / Delete Service Panel */}
          {managingSvcId && onUpdateService && (
            <div
              data-testid="utility-svc-manage-panel"
              className="app-subsurface rounded-2xl p-2.5 space-y-2 border-2 border-amber-500/45"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black">
                  {pickLang(lang, 'Edit service', 'Редактировать услугу', 'Редагувати послугу')}
                </span>
                <button
                  type="button"
                  onClick={() => setManagingSvcId(null)}
                  aria-label={pickLang(lang, 'Cancel', 'Отмена', 'Скасувати')}
                  className="text-muted hover:opacity-80 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  data-testid="utility-svc-edit-emoji"
                  aria-label={pickLang(lang, 'Emoji', 'Смайлик', 'Смайлик')}
                  value={editSvcIcon}
                  onChange={(e) => setEditSvcIcon(e.target.value.slice(0, 8))}
                  className="app-input w-11 px-1 py-1.5 text-center text-base font-bold shrink-0"
                />
                <input
                  type="text"
                  data-testid="utility-svc-edit-name"
                  value={editSvcName}
                  onChange={(e) => setEditSvcName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveServiceEdit();
                    }
                  }}
                  placeholder={pickLang(lang, 'Service name', 'Название услуги', 'Назва послуги')}
                  className="app-input flex-1 min-w-0 px-2.5 py-1.5 text-xs font-bold"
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
                    className={`h-7 rounded-lg text-sm flex items-center justify-center transition-all cursor-pointer ${
                      editSvcIcon === ic
                        ? 'bg-amber-500/25 ring-2 ring-amber-500 scale-105'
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
                    className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                      editSvcColor === hex ? 'ring-2 ring-offset-2 ring-cyan-500 scale-110' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5 pt-0.5">
                {onDeleteService && quickServices.length > 1 && (
                  <button
                    type="button"
                    data-testid="utility-svc-edit-delete"
                    onClick={handleDeleteManagedService}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs font-black flex items-center gap-1 hover:bg-rose-500/25 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{pickLang(lang, 'Delete', 'Удалить', 'Видалити')}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="utility-svc-edit-save"
                  onClick={handleSaveServiceEdit}
                  className="flex-1 py-1.5 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{pickLang(lang, 'Save changes', 'Сохранить', 'Зберегти')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Inline Custom Service Creator */}
          {showCustomCreator && onAddService && (
            <div
              data-testid="utility-custom-svc-creator"
              className="app-subsurface rounded-2xl p-2.5 space-y-2 border border-cyan-500/35"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black">
                  {pickLang(lang, 'New service', 'Новая услуга', 'Нова послуга')}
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
                  data-testid="utility-custom-svc-emoji"
                  aria-label={pickLang(lang, 'Emoji', 'Смайлик', 'Смайлик')}
                  value={newSvcIcon}
                  onChange={(e) => setNewSvcIcon(e.target.value.slice(0, 8))}
                  className="app-input w-11 px-1 py-1.5 text-center text-base font-bold shrink-0"
                />
                <input
                  type="text"
                  data-testid="utility-custom-svc-name"
                  value={newSvcName}
                  onChange={(e) => setNewSvcName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreateCustomService();
                    }
                  }}
                  placeholder={pickLang(lang, 'e.g. Parking, Security...', 'Напр.: Парковка, Охрана...', 'Напр.: Парковка, Охорона...')}
                  className="app-input flex-1 min-w-0 px-2.5 py-1.5 text-xs font-bold"
                />
                <button
                  type="button"
                  data-testid="utility-custom-svc-save"
                  onClick={handleCreateCustomService}
                  className="px-2.5 py-1.5 rounded-xl bg-cyan-600 text-white text-xs font-black flex items-center gap-1 shrink-0 hover:bg-cyan-700 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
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
                    className={`h-7 rounded-lg text-sm flex items-center justify-center transition-all cursor-pointer ${
                      newSvcIcon === ic
                        ? 'bg-cyan-500/20 ring-2 ring-cyan-500 scale-105'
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
                    onClick={() => setNewSvcColor(hex)}
                    className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                      newSvcColor === hex ? 'ring-2 ring-offset-2 ring-cyan-500 scale-110' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          )}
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
              onClick={() => onDelete(editingRecord.id)}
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
