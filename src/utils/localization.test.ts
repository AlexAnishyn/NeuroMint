import assert from 'node:assert/strict';
import test from 'node:test';
import { COUNTRY_PRESETS } from '../data/constants';
import { availableCurrenciesForCountry } from './currency';
import {
  ALL_LANGUAGES,
  applyOnboardingRegionPreset,
  describeRegionalFeatures,
  detectInitialLocalization,
  getCountryDisplayName,
  getDefaultCurrencyForCountry,
  getSettingsRegionChangeHint,
  isMonobankVisibleForRegion,
  isRubVisibleForRegion,
} from './localization';

test('getDefaultCurrencyForCountry maps every region directly to its default currency', () => {
  assert.equal(getDefaultCurrencyForCountry('UA'), 'UAH');
  assert.equal(getDefaultCurrencyForCountry('RU'), 'RUB');
  assert.equal(getDefaultCurrencyForCountry('EU'), 'EUR');
  assert.equal(getDefaultCurrencyForCountry('PL'), 'EUR');
  assert.equal(getDefaultCurrencyForCountry('DE'), 'EUR');
  assert.equal(getDefaultCurrencyForCountry('US'), 'USD');
  assert.equal(getDefaultCurrencyForCountry('GB'), 'USD');
  assert.equal(getDefaultCurrencyForCountry('OTHER'), 'USD');
});

test('every country preset keeps all languages unlocked and exposes strictly its own logical currencies', () => {
  for (const preset of COUNTRY_PRESETS) {
    assert.equal(preset.langs.length, ALL_LANGUAGES.length, `${preset.id} must unlock all languages`);
    for (const l of ALL_LANGUAGES) {
      assert.ok(preset.langs.includes(l), `${preset.id} missing language ${l}`);
    }
  }

  // UA: UAH + USD + EUR (no RUB)
  assert.deepEqual(availableCurrenciesForCountry('UA'), ['UAH', 'USD', 'EUR']);
  assert.deepEqual(availableCurrenciesForCountry('UA', 'EUR'), ['EUR', 'UAH', 'USD']);
  assert.deepEqual(availableCurrenciesForCountry('UA', 'RUB'), ['UAH', 'USD', 'EUR']);

  // RU: RUB + USD + EUR (no UAH)
  assert.deepEqual(availableCurrenciesForCountry('RU'), ['RUB', 'USD', 'EUR']);
  assert.deepEqual(availableCurrenciesForCountry('RU', 'UAH'), ['RUB', 'USD', 'EUR']);

  // US / GB / OTHER: USD + EUR only (no UAH, no RUB)
  assert.deepEqual(availableCurrenciesForCountry('US'), ['USD', 'EUR']);
  assert.deepEqual(availableCurrenciesForCountry('US', 'UAH'), ['USD', 'EUR']);
  assert.deepEqual(availableCurrenciesForCountry('GB'), ['USD', 'EUR']);
  assert.deepEqual(availableCurrenciesForCountry('OTHER'), ['USD', 'EUR']);

  // EU / PL / DE: EUR + USD only (no UAH, no RUB)
  assert.deepEqual(availableCurrenciesForCountry('EU'), ['EUR', 'USD']);
  assert.deepEqual(availableCurrenciesForCountry('PL', 'UAH'), ['EUR', 'USD']);
  assert.deepEqual(availableCurrenciesForCountry('DE', 'USD'), ['USD', 'EUR']);
});

test('detectInitialLocalization infers smart first-launch defaults from timezone and browser language', () => {
  const ua = detectInitialLocalization(['uk-UA', 'ru'], 'Europe/Kyiv');
  assert.deepEqual(ua, { countryId: 'UA', lang: 'uk', currency: 'UAH' });

  const uaRu = detectInitialLocalization(['ru-UA'], 'Europe/Kiev');
  assert.deepEqual(uaRu, { countryId: 'UA', lang: 'ru', currency: 'UAH' });

  const plUk = detectInitialLocalization(['uk-UA'], 'Europe/Warsaw');
  assert.deepEqual(plUk, { countryId: 'PL', lang: 'uk', currency: 'EUR' });

  const usEn = detectInitialLocalization(['en-US'], 'America/New_York');
  assert.deepEqual(usEn, { countryId: 'US', lang: 'en', currency: 'USD' });

  const unknown = detectInitialLocalization(['fr-FR'], 'Asia/Tokyo');
  assert.deepEqual(unknown, { countryId: 'OTHER', lang: 'en', currency: 'USD' });
});

test('applyOnboardingRegionPreset pre-fills currency and preserves manually selected language', () => {
  const untouched = applyOnboardingRegionPreset('DE', {
    lang: 'ru',
    currency: 'UAH',
    langTouched: false,
  });
  assert.deepEqual(untouched, { countryId: 'DE', lang: 'en', currency: 'EUR' });

  const keptLang = applyOnboardingRegionPreset('PL', {
    lang: 'uk',
    currency: 'UAH',
    langTouched: true,
  });
  assert.deepEqual(keptLang, { countryId: 'PL', lang: 'uk', currency: 'EUR' });

  // OTHER keeps EUR/USD and normalizes UAH/RUB to USD
  const universalEur = applyOnboardingRegionPreset('OTHER', {
    lang: 'ru',
    currency: 'EUR',
    langTouched: true,
  });
  assert.deepEqual(universalEur, { countryId: 'OTHER', lang: 'ru', currency: 'EUR' });

  const universalFromUah = applyOnboardingRegionPreset('OTHER', {
    lang: 'ru',
    currency: 'UAH',
    langTouched: false,
  });
  assert.deepEqual(universalFromUah, { countryId: 'OTHER', lang: 'ru', currency: 'USD' });

  const universalFromRub = applyOnboardingRegionPreset('OTHER', {
    lang: 'ru',
    currency: 'RUB',
    langTouched: true,
  });
  assert.deepEqual(universalFromRub, { countryId: 'OTHER', lang: 'ru', currency: 'USD' });
});

test('Settings region change strictly gates Monobank (UA only) and RUB (RU only)', () => {
  const toDe = getSettingsRegionChangeHint('DE', 'USD');
  assert.equal(toDe.countryId, 'DE');
  assert.equal(toDe.suggestedCurrency, 'EUR');
  assert.equal(toDe.enablesMonobank, false);

  const toUa = getSettingsRegionChangeHint('UA', 'UAH');
  assert.equal(toUa.suggestedCurrency, null);
  assert.equal(toUa.enablesMonobank, true);

  // Monobank strictly visible ONLY for UA
  assert.equal(isMonobankVisibleForRegion('UA'), true);
  assert.equal(isMonobankVisibleForRegion('US'), false);
  assert.equal(isMonobankVisibleForRegion('RU'), false);
  assert.equal(isMonobankVisibleForRegion('PL'), false);
  assert.equal(isMonobankVisibleForRegion('OTHER'), false);

  // RUB strictly visible ONLY for RU
  assert.equal(isRubVisibleForRegion('RU'), true);
  assert.equal(isRubVisibleForRegion('UA'), false);
  assert.equal(isRubVisibleForRegion('US'), false);
  assert.equal(isRubVisibleForRegion('PL'), false);

  // Localized country labels & concise feature descriptions
  assert.equal(getCountryDisplayName('UA', 'uk'), 'Україна');
  assert.equal(getCountryDisplayName('DE', 'ru'), 'Германия');
  assert.equal(getCountryDisplayName('OTHER', 'ru'), 'Без привязки к региону');
  assert.ok(describeRegionalFeatures('UA', 'ru').includes('Monobank'));
  assert.ok(describeRegionalFeatures('RU', 'ru').includes('RUB'));
  assert.equal(describeRegionalFeatures('DE', 'ru'), '');
  assert.equal(describeRegionalFeatures('US', 'ru'), '');
});
