import React, { useState } from 'react';
import {
  COUNTRY_PRESETS,
  CURR_META,
  LANG_META,
  countryById,
  pickLang,
} from '../data/constants';
import type { CurrencyCode, LangCode } from '../types';

export const SPLASH_IMAGE_URL = '/assets/aistudio/5233600830991180041_b0d5424f.jpg';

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

  const pack = countryById(countryId);

  const handleSelectCountry = (id: string) => {
    const nextPack = countryById(id);
    setCountryId(id);
    setLang(nextPack.defLang);
    setCurrency(nextPack.defCurr);
  };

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
          className="absolute inset-0 w-full h-full object-cover object-top"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#040d16]/85 via-[#040d16]/30 to-transparent"
        />
        <div className="relative z-10 pb-8 flex flex-col items-center gap-2">
          <div className="w-36 h-1 rounded-full bg-white/15 overflow-hidden backdrop-blur-sm">
            <div
              className="h-full rounded-full animate-pulse"
              style={{
                width: '100%',
                background: 'linear-gradient(90deg, #2dd4bf 0%, #ebd096 55%, #2dd4bf 100%)',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      id="splash-loader"
      data-testid="onboarding-splash"
      className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center p-3.5 pb-5 sm:p-4 overflow-hidden bg-[#040d16]"
    >
      {/* Full-bleed user splash artwork framed from top so NM emblem + NeuroMint + Mind. Money. Mined. remain clearly visible */}
      <img
        src={SPLASH_IMAGE_URL}
        alt="NeuroMint — Mind. Money. Mined."
        className="absolute inset-0 w-full h-full object-cover object-top"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#040d16]/95 via-[#040d16]/55 to-transparent"
      />

      <div className="relative z-10 neuromint-glass-panel w-full max-w-sm rounded-3xl p-4 sm:p-5 text-slate-100 space-y-3 shadow-2xl">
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
    </div>
  );
}
