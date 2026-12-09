import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Delete, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { pickLang } from '../data/constants';
import type { LangCode } from '../types';
import {
  PIN_LENGTH,
  activatePinSecurity,
  disableAppSecurity,
  generateSalt,
  hashPin,
  verifyPin,
  type AppSecurityConfig,
} from '../utils/appSecurity';

export type PinModalFlow = 'setup' | 'change' | 'disable';

export interface PinSetupModalProps {
  open: boolean;
  flow: PinModalFlow;
  lang: LangCode;
  securityConfig: AppSecurityConfig;
  onUpdateSecurityConfig: (next: AppSecurityConfig) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

type ModalStep = 'verifyCurrent' | 'enterNew' | 'confirmNew';

export const PinSetupModal = React.memo(function PinSetupModal({
  open,
  flow,
  lang,
  securityConfig,
  onUpdateSecurityConfig,
  onToast,
  onClose,
}: PinSetupModalProps) {
  const initialStep: ModalStep = flow === 'setup' ? 'enterNew' : 'verifyCurrent';
  const [step, setStep] = useState<ModalStep>(initialStep);
  const [digits, setDigits] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    setStep(flow === 'setup' ? 'enterNew' : 'verifyCurrent');
    setDigits('');
    setFirstPin('');
    setErrorMsg('');
    setBusy(false);
    setShakeKey(0);
  }, [open, flow]);

  const triggerError = useCallback((msg: string) => {
    setErrorMsg(msg);
    setDigits('');
    setShakeKey((k) => k + 1);
  }, []);

  const handleCompleteFourDigits = useCallback(
    async (entered: string) => {
      if (busy) return;
      setBusy(true);
      setErrorMsg('');
      try {
        if (step === 'verifyCurrent') {
          const ok = await verifyPin(entered, securityConfig);
          if (!ok) {
            triggerError(
              pickLang(
                lang,
                'Current PIN is incorrect',
                'Неверный текущий PIN-код',
                'Невірний поточний PIN-код'
              )
            );
            return;
          }
          if (flow === 'disable') {
            onUpdateSecurityConfig(disableAppSecurity());
            onToast(
              pickLang(lang, 'PIN lock disabled', 'Вход по PIN-коду отключён', 'Вхід за PIN-кодом вимкнено')
            );
            onClose();
            return;
          }
          // Advance from verifyCurrent -> enterNew
          setDigits('');
          setStep('enterNew');
          return;
        }

        if (step === 'enterNew') {
          setFirstPin(entered);
          setDigits('');
          setStep('confirmNew');
          return;
        }

        // step === 'confirmNew'
        if (entered !== firstPin) {
          triggerError(
            pickLang(
              lang,
              'PIN codes do not match. Try again',
              'PIN-коды не совпадают. Попробуйте ещё раз',
              'PIN-коди не збігаються. Спробуйте ще раз'
            )
          );
          return;
        }

        const salt = generateSalt();
        const hash = await hashPin(entered, salt);
        onUpdateSecurityConfig(activatePinSecurity(securityConfig, hash, salt));
        onToast(
          flow === 'change'
            ? pickLang(lang, 'PIN code updated', 'PIN-код успешно изменён', 'PIN-код успішно змінено')
            : pickLang(lang, 'PIN code enabled', 'PIN-код установлен', 'PIN-код встановлено')
        );
        onClose();
      } finally {
        setBusy(false);
      }
    },
    [busy, firstPin, flow, lang, onClose, onToast, onUpdateSecurityConfig, securityConfig, step, triggerError]
  );

  const handleDigit = useCallback(
    (d: string) => {
      if (busy) return;
      setErrorMsg('');
      setDigits((prev) => {
        if (prev.length >= PIN_LENGTH) return prev;
        const next = prev + d;
        if (next.length === PIN_LENGTH) {
          window.setTimeout(() => {
            void handleCompleteFourDigits(next);
          }, 90);
        }
        return next;
      });
    },
    [busy, handleCompleteFourDigits]
  );

  const handleBackspace = useCallback(() => {
    if (busy) return;
    setErrorMsg('');
    setDigits((prev) => prev.slice(0, -1));
  }, [busy]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, handleDigit, handleBackspace]);

  if (!open) return null;

  const totalSteps = flow === 'setup' ? 2 : flow === 'change' ? 3 : 1;
  const currentStepNum =
    flow === 'setup'
      ? step === 'enterNew'
        ? 1
        : 2
      : flow === 'change'
        ? step === 'verifyCurrent'
          ? 1
          : step === 'enterNew'
            ? 2
            : 3
        : 1;

  const title =
    step === 'verifyCurrent'
      ? flow === 'disable'
        ? pickLang(lang, 'Disable PIN Code', 'Отключить PIN-код', 'Вимкнути PIN-код')
        : pickLang(lang, 'Current PIN Code', 'Текущий PIN-код', 'Поточний PIN-код')
      : step === 'enterNew'
        ? flow === 'change'
          ? pickLang(lang, 'New PIN Code', 'Новый PIN-код', 'Новий PIN-код')
          : pickLang(lang, 'Set PIN Code', 'Установите PIN-код', 'Встановіть PIN-код')
        : pickLang(lang, 'Confirm PIN Code', 'Подтвердите PIN-код', 'Підтвердьте PIN-код');

  const subtitle =
    step === 'verifyCurrent'
      ? pickLang(
          lang,
          'Enter your current 4-digit PIN',
          'Введите текущий 4-значный PIN-код',
          'Введіть поточний 4-значний PIN-код'
        )
      : step === 'enterNew'
        ? pickLang(
            lang,
            'Enter 4 digits to lock NeuroMint',
            'Введите 4 цифры для входа в приложение',
            'Введіть 4 цифри для входу в додаток'
          )
        : pickLang(
            lang,
            'Re-enter your 4-digit PIN to confirm',
            'Повторите введённый PIN-код для подтверждения',
            'Повторіть введений PIN-код для підтвердження'
          );

  const keypadDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      data-testid="pin-setup-modal"
      data-pin-step={step}
      data-pin-flow={flow}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm select-none"
    >
      {/* Keyed by step so Step 1 -> Step 2 clearly animates as the next popup window */}
      <div
        key={`${flow}-${step}`}
        className="app-surface w-full max-w-[330px] p-5 border shadow-2xl space-y-4 transition-all"
      >
        {/* Top bar: Step badge + Close */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {step === 'confirmNew' && (
              <button
                type="button"
                data-testid="pin-modal-back"
                disabled={busy}
                onClick={() => {
                  setStep('enterNew');
                  setFirstPin('');
                  setDigits('');
                  setErrorMsg('');
                }}
                aria-label={pickLang(lang, 'Back', 'Назад', 'Назад')}
                className="w-7 h-7 rounded-full app-subsurface border flex items-center justify-center text-muted hover:opacity-90 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            )}
            {totalSteps > 1 && (
              <span
                data-testid="pin-modal-step-badge"
                className="app-subsurface border px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider text-muted"
              >
                {pickLang(
                  lang,
                  `Step ${currentStepNum} of ${totalSteps}`,
                  `Шаг ${currentStepNum} из ${totalSteps}`,
                  `Крок ${currentStepNum} з ${totalSteps}`
                )}
              </span>
            )}
          </div>

          <button
            type="button"
            data-testid="pin-modal-close"
            disabled={busy}
            onClick={onClose}
            aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
            className="w-7 h-7 rounded-full app-subsurface border flex items-center justify-center text-muted hover:opacity-90 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Title & themed icon */}
        <div className="text-center space-y-1">
          <div className="w-11 h-11 mx-auto rounded-2xl app-subsurface border flex items-center justify-center shadow-sm">
            {step === 'confirmNew' ? (
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
            ) : flow === 'disable' ? (
              <Lock className="w-5 h-5 text-rose-500" />
            ) : (
              <KeyRound className="w-5 h-5 text-indigo-500" />
            )}
          </div>
          <h3 data-testid="pin-modal-title" className="text-base font-black tracking-tight">
            {title}
          </h3>
          <p className="text-[11px] font-bold text-muted leading-snug">{subtitle}</p>
        </div>

        {/* 4 PIN dots */}
        <div
          key={shakeKey}
          data-testid="pin-modal-dots"
          className={`flex items-center justify-center gap-4 pt-1 ${shakeKey > 0 ? 'nm-pin-shake' : ''}`}
        >
          {Array.from({ length: PIN_LENGTH }).map((_, idx) => {
            const filled = idx < digits.length;
            return (
              <span
                key={idx}
                className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${
                  filled
                    ? 'bg-indigo-500 border-indigo-400 scale-110 shadow-[0_0_10px_rgba(99,102,241,0.55)]'
                    : 'bg-transparent border-current opacity-35'
                }`}
              />
            );
          })}
        </div>

        {/* Error / Busy message */}
        <div className="min-h-[1.25rem] flex items-center justify-center text-center">
          {errorMsg ? (
            <p
              role="alert"
              data-testid="pin-modal-error"
              className="text-[11px] font-extrabold text-rose-500 leading-tight"
            >
              {errorMsg}
            </p>
          ) : busy ? (
            <p className="text-[11px] font-extrabold text-muted">
              {pickLang(lang, 'Saving...', 'Сохраняем...', 'Зберігаємо...')}
            </p>
          ) : null}
        </div>

        {/* Themed 3x4 keypad inheriting active UI style */}
        <div className="grid grid-cols-3 gap-2.5 max-w-[244px] mx-auto pt-0.5">
          {keypadDigits.map((d) => (
            <button
              key={d}
              type="button"
              data-testid={`pin-modal-key-${d}`}
              disabled={busy}
              onClick={() => handleDigit(d)}
              className="app-subsurface border h-14 w-14 mx-auto rounded-full text-xl font-black tabular-nums flex items-center justify-center transition-transform active:scale-90 hover:opacity-90 cursor-pointer disabled:opacity-45"
            >
              {d}
            </button>
          ))}

          <span className="h-14 w-14" aria-hidden="true" />

          <button
            type="button"
            data-testid="pin-modal-key-0"
            disabled={busy}
            onClick={() => handleDigit('0')}
            className="app-subsurface border h-14 w-14 mx-auto rounded-full text-xl font-black tabular-nums flex items-center justify-center transition-transform active:scale-90 hover:opacity-90 cursor-pointer disabled:opacity-45"
          >
            0
          </button>

          <button
            type="button"
            data-testid="pin-modal-backspace"
            disabled={busy || digits.length === 0}
            onClick={handleBackspace}
            aria-label={pickLang(lang, 'Delete digit', 'Стереть цифру', 'Стерти цифру')}
            className="app-subsurface border h-14 w-14 mx-auto rounded-full flex items-center justify-center text-muted transition-transform active:scale-90 hover:opacity-90 cursor-pointer disabled:opacity-35"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
});
