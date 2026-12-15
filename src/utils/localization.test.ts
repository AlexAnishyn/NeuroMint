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
  getSettingsRegionChangeHint,
  isMonobankVisibleForRegion,
  isRubVisibleForRegion,
} from './localization';

test('every country preset keeps all languages unlocked and hides RUB outside Russia', () => {
  for (const preset of COUNTRY_PRESETS) {
    assert.equal(preset.langs.length, ALL_LANGUAGES.length, `${preset.id} must unlock all languages`);
    for (const l of ALL_LANGUAGES) {
      assert.ok(preset.langs.includes(l), `${preset.id} missing language ${l}`);
    }

    const available = availableCurrenciesForCountry(preset.id);
    assert.ok(available.includes('UAH'), `${preset.id} missing UAH`);
    assert.ok(available.includes('USD'), `${preset.id} missing USD`);
    assert.ok(available.includes('EUR'), `${preset.id} missing EUR`);

    if (preset.id === 'RU') {
      assert.equal(available.length, 4);
      assert.ok(available.includes('RUB'), 'RU must include RUB');
    } else {
      assert.equal(available.length, 3, `${preset.id} must hide RUB`);
      assert.ok(!available.includes('RUB'), `${preset.id} must not include RUB`);
    }
  }

  // Active preferred currency is always ordered first; non-RU keeps 3 currencies
  const plWithUah = availableCurrenciesForCountry('PL', 'UAH');
  assert.deepEqual(plWithUah, ['UAH', 'EUR', 'USD']);

  // Safety: if user already has RUB as active defaultCurrency, keep it visible until they switch away
  const uaWithActiveRub = availableCurrenciesForCountry('UA', 'RUB');
  assert.deepEqual(uaWithActiveRub, ['RUB', 'UAH', 'USD', 'EUR']);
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
  // User has NOT touched language yet -> tapping Germany suggests DE currency (EUR) & defLang (en)
  const untouched = applyOnboardingRegionPreset('DE', {
    lang: 'ru',
    currency: 'UAH',
    langTouched: false,
  });
  assert.deepEqual(untouched, { countryId: 'DE', lang: 'en', currency: 'EUR' });

  // User explicitly chose Ukrainian -> tapping Poland switches currency to EUR while keeping Ukrainian!
  const keptLang = applyOnboardingRegionPreset('PL', {
    lang: 'uk',
    currency: 'UAH',
    langTouched: true,
  });
  assert.deepEqual(keptLang, { countryId: 'PL', lang: 'uk', currency: 'EUR' });

  // Choosing universal OTHER keeps non-RUB currency, but drops RUB to USD so RUB stays regional
  const universal = applyOnboardingRegionPreset('OTHER', {
    lang: 'ru',
    currency: 'UAH',
    langTouched: false,
  });
  assert.deepEqual(universal, { countryId: 'OTHER', lang: 'ru', currency: 'UAH' });

  const universalFromRub = applyOnboardingRegionPreset('OTHER', {
    lang: 'ru',
    currency: 'RUB',
    langTouched: true,
  });
  assert.deepEqual(universalFromRub, { countryId: 'OTHER', lang: 'ru', currency: 'USD' });
});

test('Settings region change is non-destructive and gates Monobank (UA) and RUB (RU) symmetrically', () => {
  // Switching to DE while user uses UAH suggests EUR without overwriting
  const toDe = getSettingsRegionChangeHint('DE', 'UAH');
  assert.equal(toDe.countryId, 'DE');
  assert.equal(toDe.suggestedCurrency, 'EUR');
  assert.equal(toDe.enablesMonobank, false);

  // Switching to UA while already using UAH shows no redundant currency suggestion and enables Monobank
  const toUa = getSettingsRegionChangeHint('UA', 'UAH');
  assert.equal(toUa.suggestedCurrency, null);
  assert.equal(toUa.enablesMonobank, true);

  // Monobank visibility: shown for UA; hidden for PL/OTHER unless already connected
  assert.equal(isMonobankVisibleForRegion('UA', false), true);
  assert.equal(isMonobankVisibleForRegion('PL', false), false);
  assert.equal(isMonobankVisibleForRegion('OTHER', false), false);
  assert.equal(isMonobankVisibleForRegion('PL', true), true, 'Connected Monobank must never vanish when changing region');

  // RUB visibility: shown for RU; hidden for UA/PL/OTHER unless actively selected
  assert.equal(isRubVisibleForRegion('RU', 'UAH'), true);
  assert.equal(isRubVisibleForRegion('UA', 'UAH'), false);
  assert.equal(isRubVisibleForRegion('PL', 'EUR'), false);
  assert.equal(isRubVisibleForRegion('UA', 'RUB'), true);

  // Localized country labels & concise feature descriptions (empty when no regional features)
  assert.equal(getCountryDisplayName('UA', 'uk'), 'Україна');
  assert.equal(getCountryDisplayName('DE', 'ru'), 'Германия');
  assert.equal(getCountryDisplayName('OTHER', 'ru'), 'Без привязки к региону');
  assert.ok(describeRegionalFeatures('UA', 'ru').includes('Monobank'));
  assert.ok(describeRegionalFeatures('RU', 'ru').includes('RUB'));
  assert.equal(describeRegionalFeatures('DE', 'ru'), '');
  assert.equal(describeRegionalFeatures('OTHER', 'uk'), '');
});
