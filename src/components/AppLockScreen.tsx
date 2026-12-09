import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Delete, Fingerprint, Lock, ShieldCheck } from 'lucide-react';
import { pickLang } from '../data/constants';
import type { LangCode } from '../types';
import {
  MAX_PIN_ATTEMPTS,
  PIN_LENGTH,
  authenticateWithBiometric,
  clearFailedAttempts,
  getRemainingLockoutSeconds,
  isTouchLocalCredential,
  recordFailedAttempt,
  verifyPin,
  type AppSecurityConfig,
} from '../utils/appSecurity';
import { NeuroMintLogo } from './NeuroMintLogo';

export interface AppLockScreenProps {
  lang: LangCode;
  config: AppSecurityConfig;
  onUpdateConfig: (next: AppSecurityConfig) => void;
  onUnlock: () => void;
}

export const AppLockScreen = React.memo(function AppLockScreen({
  lang,
  config,
  onUpdateConfig,
  onUnlock,
}: AppLockScreenProps) {
  const [pin, setPin] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [touchScanDone, setTouchScanDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [lockoutSec, setLockoutSec] = useState<number>(() => getRemainingLockoutSeconds(config));
  const autoBiometricFiredRef = useRef(false);
  const touchTimerRef = useRef<number | null>(null);

  const isTouchMode = isTouchLocalCredential(config.biometricCredentialId);

  useEffect(() => {
    return () => {
      if (touchTimerRef.current !== null) {
        window.clearTimeout(touchTimerRef.current);
      }
    };
  }, []);

  // Tick lockout countdown when rate-limited
  useEffect(() => {
    const rem = getRemainingLockoutSeconds(config);
    setLockoutSec(rem);
    if (rem <= 0) return;

    const timer = window.setInterval(() => {
      const nextRem = getRemainingLockoutSeconds(config);
      setLockoutSec(nextRem);
      if (nextRem <= 0) {
        window.clearInterval(timer);
        setErrorMsg('');
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [config]);

  const handleBiometricUnlock = useCallback(async () => {
    if (!config.biometricEnabled || !config.biometricCredentialId || biometricBusy) return;
    setBiometricBusy(true);
    setErrorMsg('');

    // For tactile touch-sensor mode, animate a quick realistic scan before unlocking
    if (isTouchLocalCredential(config.biometricCredentialId)) {
      touchTimerRef.current = window.setTimeout(() => {
        setTouchScanDone(true);
        touchTimerRef.current = window.setTimeout(() => {
          onUpdateConfig(clearFailedAttempts(config));
          setBiometricBusy(false);
          onUnlock();
        }, 260);
      }, 480);
      return;
    }

    try {
      const res = await authenticateWithBiometric(config.biometricCredentialId, lang);
      if (res.ok) {
        onUpdateConfig(clearFailedAttempts(config));
        onUnlock();
      } else if (res.reason === 'unsupported') {
        setErrorMsg(
          pickLang(
            lang,
            'System scanner unavailable — tap the fingerprint button again',
            'Системный сканер недоступен — нажмите на иконку отпечатка ещё раз',
            'Системний сканер недоступний — натисніть на іконку відбитка ще раз'
          )
        );
      } else if (res.reason === 'error') {
        setErrorMsg(
          pickLang(
            lang,
            'Could not verify fingerprint — try again',
            'Не удалось проверить отпечаток — попробуйте ещё раз',
            'Не вдалося перевірити відбиток — спробуйте ще раз'
          )
        );
      }
    } finally {
      setBiometricBusy(false);
    }
  }, [config, biometricBusy, lang, onUpdateConfig, onUnlock]);

  const isBiometricOnly = config.lockMode === 'biometric';
  const hasPinFallback = Boolean(config.pinHash && config.pinSalt) && config.lockMode === 'pin';

  // Auto-trigger hardware biometric prompt once on mount (native Android / WebAuthn only)
  useEffect(() => {
    if (
      config.biometricEnabled &&
      config.biometricCredentialId &&
      !isTouchMode &&
      !autoBiometricFiredRef.current
    ) {
      autoBiometricFiredRef.current = true;
      void handleBiometricUnlock();
    }
  }, [config.biometricEnabled, config.biometricCredentialId, isTouchMode, handleBiometricUnlock]);

  const submitPin = useCallback(
    async (candidate: string) => {
      if (!hasPinFallback || verifying || getRemainingLockoutSeconds(config) > 0) return;
      setVerifying(true);
      try {
        const ok = await verifyPin(candidate, config);
        if (ok) {
          onUpdateConfig(clearFailedAttempts(config));
          setPin('');
          setErrorMsg('');
          onUnlock();
        } else {
          const updated = recordFailedAttempt(config);
          onUpdateConfig(updated);
          setPin('');
          setShakeKey((k) => k + 1);
          const remLock = getRemainingLockoutSeconds(updated);
          if (remLock > 0) {
            setErrorMsg(
              pickLang(
                lang,
                `Too many wrong PINs. Wait ${remLock}s`,
                `Слишком много неверных попыток. Подождите ${remLock} с`,
                `Забагато невірних спроб. Зачекайте ${remLock} с`
              )
            );
          } else {
            const left = Math.max(1, MAX_PIN_ATTEMPTS - updated.failedAttempts);
            setErrorMsg(
              pickLang(
                lang,
                `Wrong PIN (${left} attempts left)`,
                `Неверный PIN-код (осталось попыток: ${left})`,
                `Невірний PIN-код (залишилось спроб: ${left})`
              )
            );
          }
        }
      } finally {
        setVerifying(false);
      }
    },
    [config, hasPinFallback, lang, onUnlock, onUpdateConfig, verifying]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (!hasPinFallback || verifying || lockoutSec > 0) return;
      setErrorMsg('');
      setPin((prev) => {
        if (prev.length >= PIN_LENGTH) return prev;
        const next = prev + digit;
        if (next.length === PIN_LENGTH) {
          void submitPin(next);
        }
        return next;
      });
    },
    [hasPinFallback, lockoutSec, submitPin, verifying]
  );

  const handleBackspace = useCallback(() => {
    if (!hasPinFallback || verifying || lockoutSec > 0) return;
    setPin((prev) => prev.slice(0, -1));
  }, [hasPinFallback, lockoutSec, verifying]);

  // Desktop keyboard support (0-9, Backspace) when in PIN mode
  useEffect(() => {
    if (!hasPinFallback) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace, hasPinFallback]);

  const keypadDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      data-testid="app-lock-screen"
      data-lock-mode={config.lockMode}
      role="dialog"
      aria-modal="true"
      aria-label={pickLang(lang, 'App lock', 'Блокировка приложения', 'Блокування додатку')}
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center p-5 bg-slate-950/75 backdrop-blur-md select-none"
    >
      <div className="app-surface border w-full max-w-[340px] p-6 shadow-2xl flex flex-col items-center">
        <div className="flex items-center gap-2.5 mb-2">
          <NeuroMintLogo className="w-11 h-11" />
          <span className="text-xl font-black tracking-wide">NeuroMint</span>
        </div>

        {isBiometricOnly ? (
          <div className="w-full flex flex-col items-center py-4 space-y-5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-muted text-center">
              <Fingerprint className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                {pickLang(
                  lang,
                  'Touch sensor to unlock NeuroMint',
                  'Подтвердите вход отпечатком пальца',
                  'Підтвердіть вхід відбитком пальця'
                )}
              </span>
            </div>

            <button
              type="button"
              data-testid="lock-biometric-btn"
              disabled={biometricBusy}
              onClick={() => void handleBiometricUnlock()}
              aria-label={pickLang(
                lang,
                'Unlock with fingerprint',
                'Войти по отпечатку пальца',
                'Увійти за відбитком пальця'
              )}
              className={`w-24 h-24 rounded-full active:scale-95 border-2 flex items-center justify-center shadow-lg transition-all cursor-pointer ${
                touchScanDone
                  ? 'bg-emerald-500 border-emerald-400 text-white scale-105'
                  : biometricBusy
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-400 ring-4 ring-emerald-500/25'
                    : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/55 text-emerald-500'
              }`}
            >
              {touchScanDone ? (
                <Check className="w-11 h-11 stroke-[3]" />
              ) : (
                <Fingerprint className={`w-12 h-12 ${biometricBusy ? 'animate-pulse' : ''}`} />
              )}
            </button>

            <div className="min-h-[2rem] flex items-center justify-center text-center px-2">
              {errorMsg ? (
                <p data-testid="lock-error-msg" className="text-xs font-extrabold text-rose-500 leading-snug">
                  {errorMsg}
                </p>
              ) : touchScanDone ? (
                <p className="text-xs font-black text-emerald-500 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {pickLang(lang, 'Verified!', 'Отпечаток подтверждён!', 'Відбиток підтверджено!')}
                </p>
              ) : biometricBusy ? (
                <p className="text-xs font-bold text-emerald-500 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {pickLang(lang, 'Scanning fingerprint...', 'Сканирование отпечатка...', 'Сканування відбитка...')}
                </p>
              ) : null}
            </div>

            <button
              type="button"
              disabled={biometricBusy}
              onClick={() => void handleBiometricUnlock()}
              className="w-full py-2.5 px-4 rounded-[var(--radius-input)] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm transition-colors cursor-pointer disabled:opacity-55"
            >
              {pickLang(lang, 'Scan Fingerprint', 'Войти по отпечатку', 'Увійти за відбитком')}
            </button>
          </div>
        ) : (
          <>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-muted mb-5">
              <Lock className="w-3.5 h-3.5 text-indigo-500" />
              <span>
                {pickLang(
                  lang,
                  'Enter your 4-digit PIN',
                  'Введите 4-значный PIN-код',
                  'Введіть 4-значний PIN-код'
                )}
              </span>
            </div>

            {/* 4 PIN dot indicators */}
            <div
              key={shakeKey}
              data-testid="lock-pin-dots"
              className={`flex items-center justify-center gap-4 mb-3 ${shakeKey > 0 ? 'nm-pin-shake' : ''}`}
            >
              {Array.from({ length: PIN_LENGTH }).map((_, idx) => {
                const filled = idx < pin.length;
                return (
                  <span
                    key={idx}
                    className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${
                      filled
                        ? 'bg-emerald-500 border-emerald-400 scale-110 shadow-[0_0_12px_rgba(16,185,129,0.6)]'
                        : 'bg-transparent border-current opacity-35'
                    }`}
                  />
                );
              })}
            </div>

            {/* Status / error / lockout message */}
            <div className="min-h-[2rem] flex items-center justify-center text-center mb-3 px-2">
              {lockoutSec > 0 ? (
                <p
                  data-testid="lock-error-msg"
                  className="text-xs font-extrabold text-amber-500 leading-snug"
                >
                  {pickLang(
                    lang,
                    `Locked for ${lockoutSec}s due to wrong PIN attempts`,
                    `Подождите ${lockoutSec} с после неверных попыток`,
                    `Зачекайте ${lockoutSec} с після невірних спроб`
                  )}
                </p>
              ) : errorMsg ? (
                <p
                  data-testid="lock-error-msg"
                  className="text-xs font-extrabold text-rose-500 leading-snug"
                >
                  {errorMsg}
                </p>
              ) : verifying ? (
                <p className="text-xs font-bold text-emerald-500 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {pickLang(lang, 'Checking...', 'Проверка...', 'Перевірка...')}
                </p>
              ) : null}
            </div>

            {/* Tactile 3x4 PIN Keypad */}
            <div className="grid grid-cols-3 gap-3 w-full max-w-[248px]">
              {keypadDigits.map((d) => (
                <button
                  key={d}
                  type="button"
                  data-testid={`lock-key-${d}`}
                  disabled={verifying || lockoutSec > 0}
                  onClick={() => handleDigit(d)}
                  className="app-subsurface border h-15 w-15 mx-auto rounded-full text-2xl font-black tabular-nums flex items-center justify-center transition-transform active:scale-92 hover:opacity-90 cursor-pointer disabled:opacity-40"
                >
                  {d}
                </button>
              ))}

              <span className="h-15 w-15" aria-hidden="true" />

              <button
                type="button"
                data-testid="lock-key-0"
                disabled={verifying || lockoutSec > 0}
                onClick={() => handleDigit('0')}
                className="app-subsurface border h-15 w-15 mx-auto rounded-full text-2xl font-black tabular-nums flex items-center justify-center transition-transform active:scale-92 hover:opacity-90 cursor-pointer disabled:opacity-40"
              >
                0
              </button>

              <button
                type="button"
                data-testid="lock-key-backspace"
                disabled={verifying || lockoutSec > 0 || pin.length === 0}
                onClick={handleBackspace}
                aria-label={pickLang(lang, 'Delete digit', 'Стереть цифру', 'Стерти цифру')}
                className="app-subsurface border h-15 w-15 mx-auto rounded-full text-muted flex items-center justify-center transition-transform active:scale-92 hover:opacity-90 cursor-pointer disabled:opacity-35"
              >
                <Delete className="w-6 h-6" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
});
