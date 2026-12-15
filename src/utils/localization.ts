import { COUNTRY_PRESETS, countryById, pickLang } from '../data/constants';
import type { CountryPreset, CurrencyCode, LangCode, RegionalFeatureId } from '../types';

export const ALL_LANGUAGES: readonly LangCode[] = ['ru', 'uk', 'en'];

export interface DetectedLocalization {
  countryId: string;
  lang: LangCode;
  currency: CurrencyCode;
}

/**
 * Auto-detects sensible initial language, currency, and optional regional preset
 * from device locale & timezone on first launch (never overrides saved user choices).
 */
export function detectInitialLocalization(
  navigatorLanguages?: readonly string[],
  timeZone?: string
): DetectedLocalization {
  const tz = (timeZone || '').trim().toLowerCase();
  const langs = Array.isArray(navigatorLanguages)
    ? navigatorLanguages.map((l) => String(l || '').trim().toLowerCase()).filter(Boolean)
    : [];

  let countryId = 'OTHER';
  if (
    tz.includes('kyiv') ||
    tz.includes('kiev') ||
    tz.includes('uzhgorod') ||
    tz.includes('zaporozhye')
  ) {
    countryId = 'UA';
  } else if (tz.includes('warsaw')) {
    countryId = 'PL';
  } else if (tz.includes('berlin') || tz.includes('busingen')) {
    countryId = 'DE';
  } else if (tz.includes('london') || tz.includes('belfast')) {
    countryId = 'GB';
  } else if (tz.startsWith('america/')) {
    countryId = 'US';
  } else if (
    tz.includes('moscow') ||
    tz.includes('samara') ||
    tz.includes('yekaterinburg') ||
    tz.includes('novosibirsk') ||
    tz.includes('vladivostok')
  ) {
    countryId = 'RU';
  } else if (tz.startsWith('europe/')) {
    countryId = 'EU';
  } else if (langs.some((l) => l.endsWith('-ua') || l === 'uk')) {
    countryId = 'UA';
  } else if (langs.some((l) => l.endsWith('-pl'))) {
    countryId = 'PL';
  } else if (langs.some((l) => l.endsWith('-de'))) {
    countryId = 'DE';
  } else if (langs.some((l) => l.endsWith('-us'))) {
    countryId = 'US';
  } else if (langs.some((l) => l.endsWith('-gb'))) {
    countryId = 'GB';
  } else if (langs.some((l) => l.endsWith('-ru'))) {
    countryId = 'RU';
  }

  let lang: LangCode | null = null;
  for (const tag of langs) {
    if (tag.startsWith('uk')) {
      lang = 'uk';
      break;
    }
    if (tag.startsWith('ru')) {
      lang = 'ru';
      break;
    }
    if (tag.startsWith('en')) {
      lang = 'en';
      break;
    }
  }

  const pack = countryById(countryId);
  return {
    countryId: pack.id,
    lang: lang || pack.defLang,
    currency: pack.defCurr,
  };
}

/**
 * Safely detects initial localization in the browser runtime with graceful fallback.
 */
export function detectBrowserLocalization(): DetectedLocalization {
  try {
    const navLangs =
      typeof navigator !== 'undefined'
        ? navigator.languages && navigator.languages.length > 0
          ? navigator.languages
          : navigator.language
            ? [navigator.language]
            : []
        : [];
    const tz =
      typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || ''
        : '';
    if (!navLangs.length && !tz) {
      return { countryId: 'UA', lang: 'ru', currency: 'UAH' };
    }
    return detectInitialLocalization(navLangs, tz);
  } catch {
    return { countryId: 'UA', lang: 'ru', currency: 'UAH' };
  }
}

export function getCountryDisplayName(
  presetOrId: CountryPreset | string,
  lang: LangCode
): string {
  const preset = typeof presetOrId === 'string' ? countryById(presetOrId) : presetOrId;
  return preset.names?.[lang] || preset.native;
}

export function hasRegionalFeature(
  countryId: string,
  feature: RegionalFeatureId
): boolean {
  const preset = countryById(countryId);
  return Boolean(preset.regionalFeatures?.includes(feature));
}

/**
 * Monobank is a Ukrainian regional integration: show it whenever Ukraine is selected
 * OR when the user already has a connected Monobank account (so active setups never vanish).
 */
export function isMonobankVisibleForRegion(
  countryId: string,
  hasConnectedMonobank = false
): boolean {
  return hasConnectedMonobank || hasRegionalFeature(countryId, 'monobank');
}

export function isRubVisibleForRegion(
  countryId: string,
  activeCurrency?: CurrencyCode
): boolean {
  return activeCurrency === 'RUB' || hasRegionalFeature(countryId, 'rub_currency');
}

export function describeRegionalFeatures(countryId: string, lang: LangCode): string {
  if (hasRegionalFeature(countryId, 'monobank')) {
    return pickLang(
      lang,
      'Regional integrations: Monobank API',
      'Региональные интеграции: Monobank API',
      'Регіональні інтеграції: Monobank API'
    );
  }
  if (hasRegionalFeature(countryId, 'rub_currency')) {
    return pickLang(
      lang,
      'Regional currency: ₽ RUB',
      'Региональная валюта: ₽ RUB',
      'Регіональна валюта: ₽ RUB'
    );
  }
  return '';
}

/**
 * Applies a quick region preset during first-launch onboarding:
 * - Pre-fills the region's currency (unless selecting universal "OTHER", which drops RUB if active).
 * - Pre-fills the region's suggested language only if the user hasn't explicitly picked a language yet.
 */
export function applyOnboardingRegionPreset(
  nextCountryId: string,
  state: {
    lang: LangCode;
    currency: CurrencyCode;
    langTouched: boolean;
  }
): { countryId: string; lang: LangCode; currency: CurrencyCode } {
  const pack = countryById(nextCountryId);
  if (pack.id === 'OTHER') {
    return {
      countryId: 'OTHER',
      lang: state.lang,
      currency: state.currency === 'RUB' ? 'USD' : state.currency,
    };
  }
  return {
    countryId: pack.id,
    lang: state.langTouched ? state.lang : pack.defLang,
    currency: pack.defCurr,
  };
}

/**
 * Computes the non-destructive result of changing Region in Settings:
 * - Updates regional features immediately WITHOUT silently overwriting the user's chosen language or currency.
 * - Offers a 1-tap currency suggestion only if the region's default currency differs from currentCurrency.
 */
export function getSettingsRegionChangeHint(
  nextCountryId: string,
  currentCurrency: CurrencyCode
): {
  countryId: string;
  suggestedCurrency: CurrencyCode | null;
  enablesMonobank: boolean;
} {
  const pack = countryById(nextCountryId);
  const suggestedCurrency =
    pack.id !== 'OTHER' && pack.defCurr !== currentCurrency ? pack.defCurr : null;
  return {
    countryId: pack.id,
    suggestedCurrency,
    enablesMonobank: hasRegionalFeature(pack.id, 'monobank'),
  };
}

export function getAllCountryPresets(): CountryPreset[] {
  return COUNTRY_PRESETS;
}
