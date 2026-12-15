import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  COUNTRY_PRESETS,
  CURR_META,
  LANG_META,
  countryById,
  pickLang,
} from '../data/constants';
import type { CurrencyCode, LangCode } from '../types';
import { availableCurrenciesForCountry } from '../utils/currency';
import {
  ALL_LANGUAGES,
  applyOnboardingRegionPreset,
  getCountryDisplayName,
  hasRegionalFeature,
} from '../utils/localization';

export const SPLASH_IMAGE_URL = '/assets/splash-bg.jpg';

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
  const [langTouched, setLangTouched] = useState(false);
  const [regionDrawerOpen, setRegionDrawerOpen] = useState(false);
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

  const activePack = countryById(countryId);
  const activeCountryName = getCountryDisplayName(activePack, lang);
  const activeHasMonobank = hasRegionalFeature(activePack.id, 'monobank');
  const onboardingCurrencies = availableCurrenciesForCountry(countryId, currency);

  const handleSelectLanguage = (nextLang: LangCode) => {
    setLangTouched(true);
    setLang(nextLang);
  };

  const handleSelectRegionPreset = (id: string) => {
    const next = applyOnboardingRegionPreset(id, { lang, currency, langTouched });
    setCountryId(next.countryId);
    setLang(next.lang);
    setCurrency(next.currency);
    setRegionDrawerOpen(false);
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
          className="relative z-10 neuromint-glass-panel nm-onboard-slide-up w-full max-w-sm rounded-3xl p-4 sm:p-5 text-slate-100 space-y-3.5 shadow-2xl mb-1"
        >
          <p className="text-center text-xs text-amber-100/95 font-bold tracking-wide">
            {pickLang(
              lang,
              'Choose your language and main currency',
              'Выберите язык и основную валюту',
              'Оберіть мову та основну валюту'
            )}
          </p>

          {/* Language — always all 3 languages unlocked */}
          <div>
            <div className="text-[11px] font-extrabold text-amber-200/90 mb-1.5">
              {pickLang(lang, 'Language', 'Язык', 'Мова')}
            </div>
            <div className="grid grid-cols-3 gap-1.5" data-testid="onboarding-lang-group">
              {ALL_LANGUAGES.map((l) => (
                <button
                  key={l}
                  type="button"
                  data-testid={`onboarding-lang-${l}`}
                  onClick={() => handleSelectLanguage(l)}
                  className={`min-w-0 min-h-[44px] py-2 px-1 rounded-xl text-[11px] sm:text-xs font-extrabold border transition-all truncate cursor-pointer ${
                    lang === l ? 'neuromint-choice-active-mint' : 'neuromint-choice-idle'
                  }`}
                >
                  {LANG_META[l].flag} {LANG_META[l].label}
                </button>
              ))}
            </div>
          </div>

          {/* Currency — matches selected region cleanly */}
          <div>
            <div className="text-[11px] font-extrabold text-amber-200/90 mb-1.5">
              {pickLang(lang, 'Main currency', 'Основная валюта', 'Основна валюта')}
            </div>
            <div
              className={`grid gap-1.5 ${
                onboardingCurrencies.length === 2
                  ? 'grid-cols-2'
                  : onboardingCurrencies.length === 3
                    ? 'grid-cols-3'
                    : 'grid-cols-4'
              }`}
              data-testid="onboarding-curr-group"
            >
              {onboardingCurrencies.map((c) => (
                <button
                  key={c}
                  type="button"
                  data-testid={`onboarding-curr-${c}`}
                  onClick={() => setCurrency(c)}
                  className={`min-h-[44px] py-2 px-1 rounded-xl text-xs font-black border transition-all whitespace-nowrap cursor-pointer ${
                    currency === c ? 'neuromint-choice-active-gold' : 'neuromint-choice-idle'
                  }`}
                >
                  {CURR_META[c].flag} {c}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Quick Region Preset & Regional Features (collapsed by default to keep launch ultra-clean) */}
          <div className="pt-1 border-t border-teal-300/15">
            <button
              type="button"
              data-testid="onboarding-region-toggle"
              aria-expanded={regionDrawerOpen}
              onClick={() => setRegionDrawerOpen((v) => !v)}
              className="w-full min-h-[44px] px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-300/80 leading-tight">
                  {pickLang(
                    lang,
                    'Region & banks (optional)',
                    'Регион и банки (необязательно)',
                    'Регіон і банки (необовʼязково)'
                  )}
                </div>
                <div className="text-xs font-extrabold text-teal-100 truncate mt-0.5">
                  {activePack.flag} {activeCountryName}
                  {activeHasMonobank ? ' · Monobank' : ''}
                </div>
              </div>
              <div className="flex items-center gap-1 text-[11px] font-bold text-amber-200/90 shrink-0">
                <span>{pickLang(lang, 'Preset', 'Пресет', 'Пресет')}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    regionDrawerOpen ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {regionDrawerOpen && (
              <div
                data-testid="onboarding-region-drawer"
                className="mt-2"
              >
                <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-0.5">
                  {COUNTRY_PRESETS.map((preset) => {
                    const isSelected = preset.id === countryId;
                    const label = getCountryDisplayName(preset, lang);
                    const hasMono = hasRegionalFeature(preset.id, 'monobank');
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`onboarding-region-${preset.id}`}
                        onClick={() => handleSelectRegionPreset(preset.id)}
                        className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-left text-[11px] font-extrabold border transition-all cursor-pointer truncate ${
                          isSelected ? 'neuromint-choice-active-mint' : 'neuromint-choice-idle'
                        }`}
                      >
                        <span className="truncate block">
                          {preset.flag} {label}
                        </span>
                        <span className="text-[9.5px] font-semibold opacity-75 block truncate">
                          {preset.id === 'OTHER'
                            ? pickLang(lang, 'Any currency', 'Любая валюта', 'Будь-яка валюта')
                            : `${CURR_META[preset.defCurr].flag} ${preset.defCurr}${hasMono ? ' · Monobank' : ''}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            data-testid="onboarding-start-btn"
            onClick={() => onComplete(countryId, lang, currency)}
            className="neuromint-start-btn w-full min-h-[48px] py-3 rounded-2xl font-black text-sm shadow-xl transition-transform active:scale-95 cursor-pointer"
          >
            {pickLang(lang, 'Start NeuroMint', 'Начать работу', 'Почати роботу')} →
          </button>
        </div>
      )}
    </div>
  );
}
