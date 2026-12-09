import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExchangeRates, Transaction, UiStyle } from '../types';
import {
  ART_PLATE_URLS,
  BASE_THEMATIC_STYLES,
  PLATE_ANCHORS,
  THEME_EXCLUSIVE_ENTRIES,
  buildArtSceneModel,
  getDeckForUiStyle,
  nextArtSeed,
} from './artSceneModel';

const RATES: ExchangeRates = { USD: 41.2, EUR: 44.5, RUB: 0.43 };
const ALL_UI_STYLES: UiStyle[] = ['base', 'minimal', 'glass', 'neomorph', 'organic', 'gothic'];

const SAMPLE_TXS: Transaction[] = [
  {
    id: '1',
    title: 'Зарплата',
    amount: 45000,
    currency: 'UAH',
    amountUAH: 45000,
    type: 'income',
    category: '💼 Зарплата',
    date: '2026-12-01',
  },
  {
    id: '2',
    title: 'Аренда квартиры',
    amount: 14000,
    currency: 'UAH',
    amountUAH: 14000,
    type: 'expense',
    category: '🏠 Жильё',
    date: '2026-12-02',
  },
  {
    id: '3',
    title: 'Капучино',
    amount: 450,
    currency: 'UAH',
    amountUAH: 450,
    type: 'expense',
    category: '☕ Кафе',
    date: '2026-12-03',
  },
  {
    id: '4',
    title: 'Супермаркет',
    amount: 5200,
    currency: 'UAH',
    amountUAH: 5200,
    type: 'expense',
    category: '🛒 Продукты',
    date: '2026-12-04',
  },
  {
    id: '5',
    title: 'Заправка ОККО бензин',
    amount: 2100,
    currency: 'UAH',
    amountUAH: 2100,
    type: 'expense',
    category: '🚗 Транспорт',
    date: '2026-12-05',
  },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

test('includes upgraded Star Wars, 5 new distinct worlds, Superhero Comics & Willy Wonka, excludes Barbie, and verifies living creatures everywhere', () => {
  const allPlateKeys = Object.keys(ART_PLATE_URLS) as Array<keyof typeof ART_PLATE_URLS>;
  assert.equal(allPlateKeys.length, 29);
  assert.equal(allPlateKeys.some((k) => k.includes('barbie')), false);
  assert.ok(allPlateKeys.includes('starwars_citadel'));
  assert.ok(allPlateKeys.includes('pixel_rpg_16bit'));
  assert.ok(allPlateKeys.includes('underwater_atlantis'));
  assert.ok(allPlateKeys.includes('victorian_steampunk'));
  assert.ok(allPlateKeys.includes('origami_papercraft'));
  assert.ok(allPlateKeys.includes('prehistoric_dino_world'));
  assert.ok(allPlateKeys.includes('comics_superheroes'));
  assert.ok(allPlateKeys.includes('wonka_factory'));
  assert.ok(allPlateKeys.includes('gothic_vampires_bloodmoon'));

  // Star Wars must feature diverse iconic alien species and droids
  assert.ok(PLATE_ANCHORS.starwars_citadel.creatures.length >= 6);

  // Every single plate MUST declare at least 1 living creature
  allPlateKeys.forEach((key) => {
    const anchor = PLATE_ANCHORS[key];
    assert.ok(anchor, `Missing anchor for ${key}`);
    assert.ok(
      Array.isArray(anchor.creatures) && anchor.creatures.length >= 1,
      `Plate ${key} must include at least 1 living creature`
    );
  });

  // Base theme opens with upgraded Star Wars followed by the 5 brand-new radically distinct worlds
  const seq = [0, 1, 2, 3, 4, 5].map(
    (s) => buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, s, 'base').plateKey
  );
  assert.deepEqual(seq, [
    'starwars_citadel',
    'pixel_rpg_16bit',
    'underwater_atlantis',
    'victorian_steampunk',
    'origami_papercraft',
    'prehistoric_dino_world',
  ]);
});

test('every UI style has strictly isolated theme-exclusive artwork that NEVER leaks into any other UI style', () => {
  ALL_UI_STYLES.forEach((ui) => {
    const ownExclusives = THEME_EXCLUSIVE_ENTRIES[ui];
    assert.ok(ownExclusives.length >= 2, `UI style "${ui}" must have at least 2 exclusive scenes`);

    const deck = getDeckForUiStyle(ui);
    assert.equal(deck.length, 19, `UI style "${ui}" deck should combine 2 exclusives + 17 shared worlds`);

    const deckPlates = new Set(deck.map((e) => e.plateKey));
    assert.equal(deckPlates.size, 19, `UI style "${ui}" deck must have 19 unique plates without duplicates`);

    // Own exclusives MUST appear in this UI style's deck
    ownExclusives.forEach((ex) => {
      assert.ok(deckPlates.has(ex.plateKey), `Own exclusive ${ex.plateKey} missing from "${ui}" deck`);
    });

    // Exclusive plates from ALL OTHER UI styles MUST NEVER appear in this UI style's deck
    ALL_UI_STYLES.filter((other) => other !== ui).forEach((other) => {
      THEME_EXCLUSIVE_ENTRIES[other].forEach((foreign) => {
        assert.equal(
          deckPlates.has(foreign.plateKey),
          false,
          `Foreign exclusive "${foreign.plateKey}" from "${other}" leaked into "${ui}" deck!`
        );
      });
    });

    // Verify full cycle of buildArtSceneModel visits all 19 plates cleanly
    const visited = new Set<string>();
    let seed = 0;
    for (let i = 0; i < deck.length; i += 1) {
      const scene = buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, seed, ui);
      visited.add(scene.plateKey);
      seed = nextArtSeed(seed);
    }
    assert.equal(visited.size, 19);
  });

  // Verify themed UI styles open immediately on their flagship exclusive scene
  assert.equal(
    buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'gothic').plateKey,
    'gothic_vampires_bloodmoon'
  );
  assert.equal(
    buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'glass').plateKey,
    'glass_crystal_aurora'
  );
  assert.equal(
    buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'organic').plateKey,
    'organic_forest_apiary'
  );
  assert.equal(
    buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'neomorph').plateKey,
    'neomorph_clay_diorama'
  );
  assert.equal(
    buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'minimal').plateKey,
    'real_city_prague'
  );
});

test('all 29 plates have non-overlapping anchors, clear Salary ink, and bold Cyrillic fonts', () => {
  const forbiddenFonts = [
    'Oswald',
    'Cormorant Garamond',
    'Oranienbaum',
    'Marck Script',
    'Pacifico',
    'Cinzel',
    'Marcellus',
    'Kelly Slab',
  ];

  BASE_THEMATIC_STYLES.forEach((style) => {
    for (let seed = 0; seed < style.plates.length * 2; seed += 1) {
      const m = buildArtSceneModel(style.id, SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, seed, 'base');
      const bal = m.hotspots.find((h) => h.id === 'balance')!;
      const inc = m.hotspots.find((h) => h.id === 'income')!;
      const exp = m.hotspots.find((h) => h.id === 'expense')!;
      const salarySpot = m.hotspots.find((h) => h.categoryId === '💼 Зарплата');

      const [ir, ig, ib] = hexToRgb(inc.inkColor);
      const [er, eg, eb] = hexToRgb(exp.inkColor);

      assert.equal(bal.label, 'Баланс');
      assert.equal(bal.inkColor, '#ffffff');
      assert.ok(ig > ir && ig > ib);
      assert.ok(er > eg + 80 && er > eb + 60);

      assert.ok(salarySpot, `Style ${style.id} must show Зарплата`);
      assert.equal(salarySpot.txType, 'income');
      assert.ok(salarySpot.formattedAmount.startsWith('+'));

      for (let i = 0; i < m.hotspots.length; i += 1) {
        for (let j = i + 1; j < m.hotspots.length; j += 1) {
          const a = m.hotspots[i];
          const b = m.hotspots[j];
          const dist = Math.hypot(a.xPct - b.xPct, a.yPct - b.yPct);
          assert.ok(
            dist >= 12,
            `Plate ${m.plateKey} (flip=${m.framing.flipX}): "${a.id}" (${a.xPct},${a.yPct}) too close to "${b.id}" (${b.xPct},${b.yPct}) [dist=${dist.toFixed(1)}]`
          );
        }
      }

      forbiddenFonts.forEach((bad) => {
        assert.equal(m.fontFamily.includes(bad), false);
      });
    }
  });
});
