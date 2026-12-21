import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCrossScriptIndex,
  buildQueryTokenVariants,
  swapKeyboardLayout,
  toPhoneticKey,
  tokenMatchesCrossScriptIndex,
  transliterateToLatin,
} from './crossScriptSearch';

describe('crossScriptSearch', () => {
  it('matches Cyrillic and Latin equivalents bidirectionally (Арвут <-> arvut)', () => {
    const idxRu = buildCrossScriptIndex('Арвут оплата');
    const idxLat = buildCrossScriptIndex('Arvut payment');
    const idxVar = buildCrossScriptIndex('Arwut store');

    const qRu = buildQueryTokenVariants('Арвут');
    const qLat = buildQueryTokenVariants('arvut');
    const qPrefixRu = buildQueryTokenVariants('арв');
    const qPrefixLat = buildQueryTokenVariants('arv');

    assert.equal(tokenMatchesCrossScriptIndex(qRu, idxRu), true);
    assert.equal(tokenMatchesCrossScriptIndex(qRu, idxLat), true);
    assert.equal(tokenMatchesCrossScriptIndex(qRu, idxVar), true);

    assert.equal(tokenMatchesCrossScriptIndex(qLat, idxRu), true);
    assert.equal(tokenMatchesCrossScriptIndex(qLat, idxLat), true);
    assert.equal(tokenMatchesCrossScriptIndex(qLat, idxVar), true);

    assert.equal(tokenMatchesCrossScriptIndex(qPrefixRu, idxLat), true);
    assert.equal(tokenMatchesCrossScriptIndex(qPrefixLat, idxRu), true);
  });

  it('matches phonetically equivalent brand & everyday spellings across scripts', () => {
    const pairs: Array<[string, string]> = [
      ['Сильпо', 'Silpo'],
      ['Сильпо', 'Sylpo'],
      ['Кофе', 'Coffee'],
      ['Кафе', 'Cafe'],
      ['ОККО', 'OKKO'],
      ['ВОГ', 'WOG'],
      ['Пицца', 'Pizza'],
      ['Цитрус', 'Citrus'],
      ['Эпицентр', 'Epicentr'],
      ['Такси', 'Taxi'],
      ['Нетфликс', 'Netflix'],
      ['Спотифай', 'Spotify'],
      ['Водафон', 'Vodafone'],
      ['Гугл', 'Google'],
      ['Ютуб', 'YouTube'],
      ['Розетка', 'Rozetka'],
      ['Монобанк', 'Monobank'],
      ['Аптека', 'Apteka'],
      ['Киевстар', 'Kyivstar'],
      ['Тепловая энергия', 'Teplovaya energiya'],
    ];

    for (const [cyr, lat] of pairs) {
      const idxCyr = buildCrossScriptIndex(cyr);
      const idxLat = buildCrossScriptIndex(lat);
      const qCyr = buildQueryTokenVariants(cyr.split(' ')[0]);
      const qLat = buildQueryTokenVariants(lat.split(' ')[0]);

      assert.equal(
        tokenMatchesCrossScriptIndex(qCyr, idxLat),
        true,
        `Expected Cyrillic query "${cyr}" to match Latin "${lat}" (phonetic: "${toPhoneticKey(cyr)}" vs "${toPhoneticKey(lat)}")`
      );
      assert.equal(
        tokenMatchesCrossScriptIndex(qLat, idxCyr),
        true,
        `Expected Latin query "${lat}" to match Cyrillic "${cyr}" (phonetic: "${toPhoneticKey(lat)}" vs "${toPhoneticKey(cyr)}")`
      );
    }
  });

  it('handles wrong keyboard layout (QWERTY <-> ЙЦУКЕН) seamlessly', () => {
    assert.equal(swapKeyboardLayout('pfgbcb'), 'записи');
    assert.equal(swapKeyboardLayout('fhden'), 'арвут');
    assert.equal(swapKeyboardLayout('фкмге'), 'arvut');

    const idxArvutRu = buildCrossScriptIndex('Арвут');
    const idxArvutLat = buildCrossScriptIndex('Arvut');
    const qWrongEn = buildQueryTokenVariants('fhden'); // user typed "арвут" on EN keyboard
    const qWrongRu = buildQueryTokenVariants('фкмге'); // user typed "arvut" on RU keyboard

    assert.equal(tokenMatchesCrossScriptIndex(qWrongEn, idxArvutRu), true);
    assert.equal(tokenMatchesCrossScriptIndex(qWrongEn, idxArvutLat), true);
    assert.equal(tokenMatchesCrossScriptIndex(qWrongRu, idxArvutRu), true);
    assert.equal(tokenMatchesCrossScriptIndex(qWrongRu, idxArvutLat), true);
  });

  it('does not produce false positives for unrelated words', () => {
    const idxRent = buildCrossScriptIndex('Аренда квартиры');
    const idxFood = buildCrossScriptIndex('Ужин и кофе');

    assert.equal(tokenMatchesCrossScriptIndex(buildQueryTokenVariants('Арвут'), idxRent), false);
    assert.equal(tokenMatchesCrossScriptIndex(buildQueryTokenVariants('arvut'), idxRent), false);
    assert.equal(tokenMatchesCrossScriptIndex(buildQueryTokenVariants('arvut'), idxFood), false);
    assert.equal(transliterateToLatin('Привет'), 'privet');
  });
});
