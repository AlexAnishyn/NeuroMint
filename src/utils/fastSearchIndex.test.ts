import assert from 'node:assert/strict';
import test from 'node:test';
import { queryMiniSearchCandidates } from './fastSearchIndex';

interface SearchableRow {
  id: string;
  text: string;
}

function buildDataset(count: number): SearchableRow[] {
  const rows: SearchableRow[] = [
    { id: 'tx_arvut_cyr', text: 'Арвут магазин электроники' },
    { id: 'tx_arvut_lat', text: 'Arvut Service Center' },
    { id: 'tx_coffee', text: 'Арома Кава утренний кофе' },
    { id: 'tx_silpo', text: 'Сільпо продукти харчування' },
  ];
  for (let i = 0; i < count; i += 1) {
    rows.push({
      id: `tx_filler_${i}`,
      text: `Покупка номер ${i} транспорт билет аптека ${i % 12}`,
    });
  }
  return rows;
}

test('queryMiniSearchCandidates retrieves Cyrillic, Latin, phonetic, and layout-swapped matches across large datasets', () => {
  const rows = buildDataset(260);

  // Latin query "arvut" finds both Cyrillic "Арвут" and Latin "Arvut"
  const fromLatin = queryMiniSearchCandidates(rows, 'sig-1', (r) => r.text, ['arvut']);
  assert.ok(fromLatin !== null, 'Should use MiniSearch index for 264 rows');
  const latinIds = new Set(fromLatin.map((r) => r.id));
  assert.ok(latinIds.has('tx_arvut_cyr'));
  assert.ok(latinIds.has('tx_arvut_lat'));
  assert.ok(fromLatin.length < 20, `Expected narrow candidate set, got ${fromLatin.length}`);

  // Cyrillic query "Арвут" finds both Latin "Arvut" and Cyrillic "Арвут"
  const fromCyr = queryMiniSearchCandidates(rows, 'sig-1', (r) => r.text, ['арвут']);
  assert.ok(fromCyr !== null);
  const cyrIds = new Set(fromCyr.map((r) => r.id));
  assert.ok(cyrIds.has('tx_arvut_cyr'));
  assert.ok(cyrIds.has('tx_arvut_lat'));

  // Phonetic Latin "kofe" finds Cyrillic "кофе"
  const fromPhonetic = queryMiniSearchCandidates(rows, 'sig-1', (r) => r.text, ['kofe']);
  assert.ok(fromPhonetic !== null);
  assert.ok(fromPhonetic.some((r) => r.id === 'tx_coffee'));

  // Wrong keyboard layout "fhden" ("арвут" typed on EN layout) finds "Арвут"
  const fromLayout = queryMiniSearchCandidates(rows, 'sig-1', (r) => r.text, ['fhden']);
  assert.ok(fromLayout !== null);
  assert.ok(fromLayout.some((r) => r.id === 'tx_arvut_cyr'));

  // Multi-word query narrows down via intersection
  const multi = queryMiniSearchCandidates(rows, 'sig-1', (r) => r.text, ['aroma', 'kofe']);
  assert.ok(multi !== null);
  assert.equal(multi.length, 1);
  assert.equal(multi[0].id, 'tx_coffee');
});

test('queryMiniSearchCandidates safely returns null for small arrays or pure numeric queries', () => {
  const small = buildDataset(10);
  assert.equal(queryMiniSearchCandidates(small, 'sig-small', (r) => r.text, ['arvut']), null);

  const large = buildDataset(100);
  assert.equal(queryMiniSearchCandidates(large, 'sig-num', (r) => r.text, ['250']), null);
  assert.equal(queryMiniSearchCandidates(large, 'sig-op', (r) => r.text, ['>500']), null);
});
