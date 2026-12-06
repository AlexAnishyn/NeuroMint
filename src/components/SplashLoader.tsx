import React, { useEffect, useState } from 'react';
import {
  COUNTRY_PRESETS,
  CURR_META,
  LANG_META,
  countryById,
  pickLang,
} from '../data/constants';
import type { CurrencyCode, LangCode } from '../types';

export const SPLASH_IMAGE_URL = '/assets/aistudio/Gemini_Generated_Image_r7tskwr7tskwr7ts_06b435de.jpeg';

export interface SplashLoaderProps {
  mode?: 'onboarding' | 'launch';
  fadingOut?: boolean;
  initialCountryId: string;
  initialLang: LangCode;
  initialCurrency: CurrencyCode;
  onComplete: (countryId: string, lang: LangCode, currency: CurrencyCode) => void;
  onSkipLaunch?: () => void;
}

export function SplashLoader({
  mode = 'onboarding',
  fadingOut = false,
  initialCountryId,
  initialLang,
  initialCurrency,
  onComplete,
  onSkipLaunch,
}: SplashLoaderProps) {
  const [countryId, setCountryId] = useState(initialCountryId);
  const [lang, setLang] = useState<LangCode>(initialLang);
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [progress, setProgress] = useState(8);
  const [onboardingReady, setOnboardingReady] = useState(false);

  // Notify native Android WebView wrapper that React splash is mounted so native overlay fades out seamlessly
  useEffect(() => {
    try {
      const w = window as unknown as {
        NeuroMintReady?: { postMessage?: (msg: string) => void };
      };
      w.NeuroMintReady?.postMessage?.('ready');
    } catch {
      // Browser environment
    }
  }, []);

  // Animate progress bar in BOTH 'launch' and 'onboarding' modes;
  // in 'onboarding' mode, once the progress bar reaches 100%, smoothly slide up the setup panel from below!
  useEffect(() => {
    let rafId = 0;
    let revealTimer: number | null = null;
    const start = performance.now();
    const duration = mode === 'launch' ? 1450 : 1150;

    setProgress(8);
    if (mode === 'onboarding') {
      setOnboardingReady(false);
    }

    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 2.4);
      const pct = Math.min(100, Math.max(8, Math.round(eased * 100)));
      setProgress(pct);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else if (mode === 'onboarding') {
        revealTimer = window.setTimeout(() => {
          setOnboardingReady(true);
        }, 140);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      if (revealTimer !== null) window.clearTimeout(revealTimer);
    };
  }, [mode]);

  const pack = countryById(countryId);

  const handleSelectCountry = (id: string) => {
    const nextPack = countryById(id);
    setCountryId(id);
    setLang(nextPack.defLang);
    setCurrency(nextPack.defCurr);
  };

  const renderProgressBar = () => (
    <div
      data-testid="splash-progress-wrap"
      className="relative z-10 w-full max-w-[272px] px-4 pb-11 flex flex-col items-center gap-2"
    >
      <div className="w-full flex items-center justify-between text-[11px] font-extrabold tracking-wider uppercase">
        <span className="text-teal-200/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
          {pickLang(lang, 'Loading', 'Загрузка', 'Завантаження')}
        </span>
        <span
          data-testid="splash-progress-pct"
          className="tabular-nums text-amber-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
        >
          {progress}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        className="nm-splash-track w-full h-2.5 rounded-full overflow-hidden relative"
      >
        <div
          className="nm-splash-fill h-full rounded-full relative transition-[width] duration-75 ease-out"
          style={{ width: `${progress}%` }}
        >
          <span aria-hidden="true" className="nm-splash-shimmer" />
          <span aria-hidden="true" className="nm-splash-spark" />
        </div>
      </div>

      <div className="w-full flex items-center justify-between px-0.5 opacity-60" aria-hidden="true">
        {[0, 25, 50, 75, 100].map((mark) => (
          <span
            key={mark}
            className={`h-1 rounded-full transition-all duration-200 ${
              progress >= mark
                ? 'w-2.5 bg-amber-300/90 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                : 'w-1 bg-teal-300/35'
            }`}
          />
        ))}
      </div>
    </div>
  );

  if (mode === 'launch') {
    return (
      <div
        id="splash-loader"
        data-testid="launch-splash"
        onClick={onSkipLaunch}
        className={`fixed inset-0 z-[150] flex flex-col justify-end items-center overflow-hidden bg-[#040d16] transition-opacity duration-300 cursor-pointer ${
          fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <img
          src={SPLASH_IMAGE_URL}
          alt="NeuroMint"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-top"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#030b14]/92 via-[#040d16]/55 to-transparent"
        />
        {renderProgressBar()}
      </div>
    );
  }

  return (
    <div
      id="splash-loader"
      data-testid="onboarding-splash"
      className="fixed inset-0 z-[150] flex flex-col justify-end items-center p-3.5 pb-5 sm:p-4 overflow-hidden bg-[#040d16]"
    >
      <img
        src={SPLASH_IMAGE_URL}
        alt="NeuroMint — Mind. Money. Mined."
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-top"
      />
      <div
        aria-hidden="true"
        className={`absolute inset-0 transition-opacity duration-500 ${
          onboardingReady
            ? 'bg-gradient-to-t from-[#040d16]/95 via-[#040d16]/52 to-transparent opacity-100'
            : 'bg-gradient-to-t from-[#030b14]/90 via-[#040d16]/35 to-transparent opacity-90'
        }`}
      />

      {!onboardingReady ? (
        renderProgressBar()
      ) : (
        <div
          data-testid="onboarding-panel"
          className="relative z-10 neuromint-glass-panel nm-onboard-slide-up w-full max-w-sm rounded-3xl p-4 sm:p-5 text-slate-100 space-y-3 shadow-2xl mb-1"
        >
          <p className="text-center text-xs text-amber-100/95 font-bold tracking-wide">
            {pickLang(
              lang,
              'Choose your region, language and currency',
              'Выберите регион, язык и валюту',
              'Оберіть регіон, мову та валюту'
            )}
          </p>

          {/* Country */}
          <div>
            <label className="block text-[11px] font-extrabold text-amber-200/90 mb-1">
              🌍 {pickLang(lang, 'Country', 'Страна', 'Країна')}
            </label>
            <select
              value={countryId}
              onChange={(e) => handleSelectCountry(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-xs font-extrabold bg-slate-900/90 border border-teal-400/40 text-white"
            >
              {COUNTRY_PRESETS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.flag} {c.native}
                </option>
              ))}
            </select>
          </div>

          {/* Language */}
          <div>
            <div className="text-[11px] font-extrabold text-amber-200/90 mb-1">
              🗣️ {pickLang(lang, 'Language', 'Язык', 'Мова')}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {pack.langs.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLang(l)}
                  className={`py-2 px-2 rounded-xl text-xs font-extrabold border transition-all ${
                    lang === l ? 'neuromint-choice-active-mint' : 'neuromint-choice-idle'
                  }`}
                >
                  {LANG_META[l].flag} {LANG_META[l].label}
                </button>
              ))}
            </div>
          </div>

          {/* Currency */}
          <div>
            <div className="text-[11px] font-extrabold text-amber-200/90 mb-1">
              💱 {pickLang(lang, 'Currency', 'Валюта', 'Валюта')}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {pack.currs.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`py-2 px-2 rounded-xl text-xs font-black border transition-all ${
                    currency === c ? 'neuromint-choice-active-gold' : 'neuromint-choice-idle'
                  }`}
                >
                  {CURR_META[c].flag} {c}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onComplete(countryId, lang, currency)}
            className="neuromint-start-btn w-full py-3 rounded-2xl font-black text-sm shadow-xl transition-transform active:scale-95"
          >
            {pickLang(lang, 'Start NeuroMint', 'Начать работу', 'Почати роботу')} →
          </button>
        </div>
      )}
    </div>
  );
}
