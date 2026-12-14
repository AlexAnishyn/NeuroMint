import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExchangeRates, Transaction, UiStyle } from '../types';
import {
  ART_PLATE_URLS,
  BASE_THEMATIC_STYLES,
  PLATE_ANCHORS,
  THEME_EXCLUSIVE_ENTRIES,
  buildArtSceneModel,
  estimateHotspotBoxPct,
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

test('includes all 45 distinct living-creature worlds including the 6 newest worlds, excludes Barbie/Chaplin/Cyberpunk, and verifies living creatures everywhere', () => {
  const allPlateKeys = Object.keys(ART_PLATE_URLS) as Array<keyof typeof ART_PLATE_URLS>;
  assert.equal(allPlateKeys.length, 45);
  assert.equal(allPlateKeys.some((k) => k.includes('barbie')), false);
  assert.equal(allPlateKeys.some((k) => k.includes('chaplin')), false);
  assert.equal(allPlateKeys.some((k) => k.includes('cyberpunk')), false);
  assert.ok(allPlateKeys.includes('vintage_circus_carnival'));
  assert.ok(allPlateKeys.includes('moroccan_spice_bazaar'));
  assert.ok(allPlateKeys.includes('swiss_cuckoo_clockwork'));
  assert.ok(allPlateKeys.includes('dia_de_muertos_fiesta'));
  assert.ok(allPlateKeys.includes('greek_olympus_myth'));
  assert.ok(allPlateKeys.includes('venetian_masquerade_ball'));
  assert.ok(allPlateKeys.includes('lego_brick_city'));
  assert.ok(allPlateKeys.includes('ancient_egypt_nile'));
  assert.ok(allPlateKeys.includes('russian_palekh_fairytale'));
  assert.ok(allPlateKeys.includes('floating_sky_bathhouse'));
  assert.ok(allPlateKeys.includes('art_nouveau_botanical'));
  assert.ok(allPlateKeys.includes('miniature_bug_kingdom'));
  assert.ok(allPlateKeys.includes('starwars_citadel'));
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

  // Base theme deterministic deck starts with the 6 newly added radically distinct worlds
  const seq = [0, 1, 2, 3, 4, 5].map(
    (s) => buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, s, 'base').plateKey
  );
  assert.deepEqual(seq, [
    'vintage_circus_carnival',
    'moroccan_spice_bazaar',
    'swiss_cuckoo_clockwork',
    'dia_de_muertos_fiesta',
    'greek_olympus_myth',
    'venetian_masquerade_ball',
  ]);
});

test('every UI style has strictly isolated theme-exclusive artwork that NEVER leaks into any other UI style', () => {
  ALL_UI_STYLES.forEach((ui) => {
    const ownExclusives = THEME_EXCLUSIVE_ENTRIES[ui];
    assert.ok(ownExclusives.length >= 2, `UI style "${ui}" must have at least 2 exclusive scenes`);

    const deck = getDeckForUiStyle(ui);
    assert.equal(deck.length, 35, `UI style "${ui}" deck should combine 2 exclusives + 33 shared worlds`);

    const deckPlates = new Set(deck.map((e) => e.plateKey));
    assert.equal(deckPlates.size, 35, `UI style "${ui}" deck must have 35 unique plates without duplicates`);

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

    // Verify full cycle of buildArtSceneModel visits all 35 plates cleanly
    const visited = new Set<string>();
    let seed = 0;
    for (let i = 0; i < deck.length; i += 1) {
      const scene = buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, seed, ui);
      visited.add(scene.plateKey);
      seed = nextArtSeed(seed);
    }
    assert.equal(visited.size, 35);
  });

  // Verify themed UI styles expose their flagship exclusive scene at index 0 of their deck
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

test('all 45 plates keep Balance centered-high, Income left, Expense right, zero overlap, clear Salary ink, and bold Cyrillic fonts', () => {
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
      assert.ok(bal.xPct >= 48 && bal.xPct <= 52, `Balance on ${m.plateKey} should stay centered (got x=${bal.xPct})`);
      assert.ok(bal.yPct <= 15, `Balance on ${m.plateKey} should stay high (got y=${bal.yPct})`);
      assert.ok(inc.xPct <= 30, `Income on ${m.plateKey} should align left (got x=${inc.xPct})`);
      assert.ok(exp.xPct >= 70, `Expense on ${m.plateKey} should align right (got x=${exp.xPct})`);
      assert.ok(
        Math.abs(inc.yPct - exp.yPct) <= 0.2,
        `Income (y=${inc.yPct}) and Expense (y=${exp.yPct}) on ${m.plateKey} must be aligned on the exact same row under Balance`
      );
      assert.ok(
        inc.yPct > bal.yPct + 8 && inc.yPct <= 28.5,
        `Income/Expense row (y=${inc.yPct}) on ${m.plateKey} must sit cleanly directly underneath Balance (y=${bal.yPct})`
      );
      assert.ok(
        Math.abs(inc.xPct + exp.xPct - 100) <= 1.5,
        `Income (x=${inc.xPct}) and Expense (x=${exp.xPct}) on ${m.plateKey} must be symmetrically aligned left/right`
      );
      assert.ok(ig > ir && ig > ib);
      assert.ok(er > eg + 80 && er > eb + 60);

      assert.ok(salarySpot, `Style ${style.id} must show Зарплата`);
      assert.equal(salarySpot.txType, 'income');
      assert.ok(salarySpot.formattedAmount.startsWith('+'));
      const [sr, sg, sb] = hexToRgb(salarySpot.inkColor);
      assert.ok(
        sr <= 110 && sg >= 210 && sb >= 195 && sb - ib >= 70,
        `Salary ink (${salarySpot.inkColor}) must be a luminous turquoise-aqua income hue clearly distinct from emerald Income (${inc.inkColor}) and never yellow`
      );

      for (let i = 0; i < m.hotspots.length; i += 1) {
        for (let j = i + 1; j < m.hotspots.length; j += 1) {
          const a = m.hotspots[i];
          const b = m.hotspots[j];
          const boxA = estimateHotspotBoxPct(a);
          const boxB = estimateHotspotBoxPct(b);
          const minXDist = (boxA.wPct + boxB.wPct) / 2 + 1.5;
          const minYDist = (boxA.hPct + boxB.hPct) / 2 + 1.2;
          const overlapX = Math.abs(a.xPct - b.xPct) < minXDist;
          const overlapY = Math.abs(a.yPct - b.yPct) < minYDist;
          assert.equal(
            overlapX && overlapY,
            false,
            `Plate ${m.plateKey} (flip=${m.framing.flipX}): "${a.id}" (${a.xPct},${a.yPct}) overlaps "${b.id}" (${b.xPct},${b.yPct})`
          );
        }
      }

      forbiddenFonts.forEach((bad) => {
        assert.equal(m.fontFamily.includes(bad), false);
      });
    }
  });
});

test('hotspot collision solver keeps large 7-digit amounts and 8 categories strictly separated', () => {
  const stressTxs: Transaction[] = [
    ...SAMPLE_TXS.map((tx, idx) => ({
      ...tx,
      amount: (idx + 1) * 350000,
      amountUAH: (idx + 1) * 350000,
    })),
    {
      id: '6',
      title: 'Бонус проект',
      amount: 180000,
      currency: 'UAH',
      amountUAH: 180000,
      type: 'income',
      category: '💻 Фриланс',
      date: '2026-12-06',
    },
    {
      id: '7',
      title: 'Кино и концерт',
      amount: 24500,
      currency: 'UAH',
      amountUAH: 24500,
      type: 'expense',
      category: '🎬 Развлечения',
      date: '2026-12-07',
    },
    {
      id: '8',
      title: 'Аптека витамины',
      amount: 19800,
      currency: 'UAH',
      amountUAH: 19800,
      type: 'expense',
      category: '💊 Здоровье',
      date: '2026-12-08',
    },
  ];

  BASE_THEMATIC_STYLES.forEach((style) => {
    const m = buildArtSceneModel(style.id, stressTxs, 'Всё время', 'ru', 'UAH', RATES, 0, 'base');
    const bal = m.hotspots.find((h) => h.id === 'balance')!;
    const inc = m.hotspots.find((h) => h.id === 'income')!;
    const exp = m.hotspots.find((h) => h.id === 'expense')!;
    assert.ok(
      Math.abs(inc.yPct - exp.yPct) <= 0.2,
      `All-Time stress scene ${m.plateKey}: Income (y=${inc.yPct}) and Expenses (y=${exp.yPct}) MUST stay on the exact same horizontal row`
    );
    assert.ok(
      inc.yPct > bal.yPct + 8 && inc.yPct <= 28.5,
      `All-Time stress scene ${m.plateKey}: Income/Expense row (y=${inc.yPct}) must stay directly underneath Balance (y=${bal.yPct})`
    );
    assert.ok(inc.xPct < 32 && exp.xPct > 68, `All-Time Income (x=${inc.xPct}) left and Expenses (x=${exp.xPct}) right`);

    for (let i = 0; i < m.hotspots.length; i += 1) {
      for (let j = i + 1; j < m.hotspots.length; j += 1) {
        const a = m.hotspots[i];
        const b = m.hotspots[j];
        const boxA = estimateHotspotBoxPct(a);
        const boxB = estimateHotspotBoxPct(b);
        const overlapX = Math.abs(a.xPct - b.xPct) < (boxA.wPct + boxB.wPct) / 2;
        const overlapY = Math.abs(a.yPct - b.yPct) < (boxA.hPct + boxB.hPct) / 2;
        assert.equal(
          overlapX && overlapY,
          false,
          `Stress overlap on ${m.plateKey}: "${a.id}" (${a.xPct},${a.yPct}) vs "${b.id}" (${b.xPct},${b.yPct})`
        );
      }
    }
  });
});

test('categories bind directly to their real illustrated plate objects while Balance stays top-center, Income left, Expenses right', () => {
  BASE_THEMATIC_STYLES.forEach((style) => {
    const scene = buildArtSceneModel(style.id, SAMPLE_TXS, 'Декабрь 2026', 'ru', 'UAH', RATES, 0, 'base');
    const anchors = PLATE_ANCHORS[scene.plateKey];
    const flipX = scene.framing.flipX;

    const toExpectedX = (x: number) => Math.max(16, Math.min(84, flipX ? 100 - x : x));

    const checks: Array<{ catId: string; slot: 'salary' | 'housing' | 'cafe' | 'groceries' | 'transport' }> = [
      { catId: '💼 Зарплата', slot: 'salary' },
      { catId: '🏠 Жильё', slot: 'housing' },
      { catId: '☕ Кафе', slot: 'cafe' },
      { catId: '🛒 Продукты', slot: 'groceries' },
      { catId: '🚗 Транспорт', slot: 'transport' },
    ];

    checks.forEach(({ catId, slot }) => {
      const spot = scene.hotspots.find((h) => h.categoryId === catId);
      assert.ok(spot, `Style ${style.id} missing hotspot for ${catId}`);
      assert.equal(spot.id, `cat-${slot}`, `Category ${catId} must map to slot cat-${slot}`);
      const expX = toExpectedX(anchors[slot][0]);
      const expY = anchors[slot][1];
      const dist = Math.hypot(spot.xPct - expX, spot.yPct - expY);
      assert.ok(
        dist <= 22,
        `Category ${catId} on ${scene.plateKey} drifted too far from its object anchor (${expX},${expY}) -> (${spot.xPct},${spot.yPct}), dist=${dist.toFixed(1)}`
      );
    });
  });
});



