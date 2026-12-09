import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Fingerprint, Lock, ShieldCheck } from 'lucide-react';
import { pickLang } from '../data/constants';
import type { LangCode } from '../types';
import {
  MAX_PIN_ATTEMPTS,
  PIN_LENGTH,
  authenticateWithBiometric,
  clearFailedAttempts,
  getRemainingLockoutSeconds,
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
  const [errorMsg, setErrorMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [lockoutSec, setLockoutSec] = useState<number>(() => getRemainingLockoutSeconds(config));
  const autoBiometricFiredRef = useRef(false);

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
    try {
      const res = await authenticateWithBiometric(config.biometricCredentialId);
      if (res.ok) {
        onUpdateConfig(clearFailedAttempts(config));
        onUnlock();
      } else if (res.reason === 'unsupported') {
        setErrorMsg(
          pickLang(
            lang,
            'Fingerprint sensor unavailable — enter PIN',
            'Отпечаток недоступен — введите PIN-код',
            'Відбиток недоступний — введіть PIN-код'
          )
        );
      } else if (res.reason === 'error') {
        setErrorMsg(
          pickLang(
            lang,
            'Could not verify fingerprint — use PIN',
            'Не удалось проверить отпечаток — введите PIN',
            'Не вдалося перевірити відбиток — введіть PIN'
          )
        );
      }
    } finally {
      setBiometricBusy(false);
    }
  }, [config, biometricBusy, lang, onUpdateConfig, onUnlock]);

  // Offer biometric prompt once on mount when enabled
  useEffect(() => {
    if (config.biometricEnabled && config.biometricCredentialId && !autoBiometricFiredRef.current) {
      autoBiometricFiredRef.current = true;
      void handleBiometricUnlock();
    }
  }, [config.biometricEnabled, config.biometricCredentialId, handleBiometricUnlock]);

  const submitPin = useCallback(
    async (candidate: string) => {
      if (verifying || getRemainingLockoutSeconds(config) > 0) return;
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
    [config, lang, onUnlock, onUpdateConfig, verifying]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (verifying || lockoutSec > 0) return;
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
    [lockoutSec, submitPin, verifying]
  );

  const handleBackspace = useCallback(() => {
    if (verifying || lockoutSec > 0) return;
    setPin((prev) => prev.slice(0, -1));
  }, [lockoutSec, verifying]);

  // Desktop keyboard support (0-9, Backspace)
  useEffect(() => {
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
  }, [handleDigit, handleBackspace]);

  const keypadDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      data-testid="app-lock-screen"
      role="dialog"
      aria-modal="true"
      aria-label={pickLang(lang, 'App lock', 'Блокировка приложения', 'Блокування додатку')}
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center p-5 bg-gradient-to-b from-[#071526] via-[#0c1d34] to-[#040c18] text-white select-none"
    >
      <div className="w-full max-w-xs flex flex-col items-center">
        <div className="flex items-center gap-2.5 mb-2">
          <NeuroMintLogo className="w-11 h-11" />
          <span className="text-xl font-black tracking-wide bg-gradient-to-b from-[#fff7dc] via-[#f2d48f] to-[#c99848] bg-clip-text text-transparent">
            NeuroMint
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-5">
          <Lock className="w-3.5 h-3.5 text-amber-300" />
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
                    ? 'bg-emerald-400 border-emerald-300 scale-110 shadow-[0_0_12px_rgba(52,211,153,0.75)]'
                    : 'bg-transparent border-slate-400/60'
                }`}
              />
            );
          })}
        </div>

        {/* Status / error / lockout message */}
        <div className="min-h-[2.2rem] flex items-center justify-center text-center mb-4 px-2">
          {lockoutSec > 0 ? (
            <p
              data-testid="lock-error-msg"
              className="text-xs font-extrabold text-amber-300 leading-snug"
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
              className="text-xs font-extrabold text-rose-400 leading-snug"
            >
              {errorMsg}
            </p>
          ) : verifying ? (
            <p className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              {pickLang(lang, 'Checking...', 'Проверка...', 'Перевірка...')}
            </p>
          ) : null}
        </div>

        {/* Tactile 3x4 PIN Keypad */}
        <div className="grid grid-cols-3 gap-3.5 w-full max-w-[260px]">
          {keypadDigits.map((d) => (
            <button
              key={d}
              type="button"
              data-testid={`lock-key-${d}`}
              disabled={verifying || lockoutSec > 0}
              onClick={() => handleDigit(d)}
              className="h-16 w-16 mx-auto rounded-full bg-white/10 hover:bg-white/18 active:scale-95 border border-white/15 text-2xl font-black text-white tabular-nums flex items-center justify-center transition-all cursor-pointer disabled:opacity-40"
            >
              {d}
            </button>
          ))}

          {/* Bottom-left: Fingerprint / Biometric trigger (when enabled) */}
          <div className="flex items-center justify-center">
            {config.biometricEnabled && config.biometricCredentialId ? (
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
                className="h-16 w-16 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 active:scale-95 border border-emerald-400/50 text-emerald-300 flex items-center justify-center transition-all cursor-pointer disabled:opacity-50"
              >
                <Fingerprint className={`w-7 h-7 ${biometricBusy ? 'animate-pulse' : ''}`} />
              </button>
            ) : (
              <span className="h-16 w-16" aria-hidden="true" />
            )}
          </div>

          {/* Bottom-center: 0 */}
          <button
            type="button"
            data-testid="lock-key-0"
            disabled={verifying || lockoutSec > 0}
            onClick={() => handleDigit('0')}
            className="h-16 w-16 mx-auto rounded-full bg-white/10 hover:bg-white/18 active:scale-95 border border-white/15 text-2xl font-black text-white tabular-nums flex items-center justify-center transition-all cursor-pointer disabled:opacity-40"
          >
            0
          </button>

          {/* Bottom-right: Backspace */}
          <button
            type="button"
            data-testid="lock-key-backspace"
            disabled={verifying || lockoutSec > 0 || pin.length === 0}
            onClick={handleBackspace}
            aria-label={pickLang(lang, 'Delete digit', 'Стереть цифру', 'Стерти цифру')}
            className="h-16 w-16 mx-auto rounded-full bg-white/8 hover:bg-white/16 active:scale-95 border border-white/12 text-slate-200 flex items-center justify-center transition-all cursor-pointer disabled:opacity-35"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>

        {config.biometricEnabled && config.biometricCredentialId && (
          <button
            type="button"
            disabled={biometricBusy}
            onClick={() => void handleBiometricUnlock()}
            className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-extrabold text-emerald-200 cursor-pointer transition-colors"
          >
            <Fingerprint className="w-4 h-4" />
            <span>
              {pickLang(
                lang,
                'Unlock with fingerprint',
                'Разблокировать отпечатком',
                'Розблокувати відбитком'
              )}
            </span>
          </button>
        )}
      </div>
    </div>
  );
});
