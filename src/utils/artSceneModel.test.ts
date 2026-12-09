import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExchangeRates, Transaction, UiStyle } from '../types';
import {
  ART_PLATE_URLS,
  BASE_THEMATIC_STYLES,
  PLATE_ANCHORS,
  RANDOM_WORLD_DECK,
  buildArtSceneModel,
  getDropdownStyleGroups,
  getExclusiveStylesForUiTheme,
  nextArtSeed,
} from './artSceneModel';

const RATES: ExchangeRates = { USD: 41.2, EUR: 44.5, RUB: 0.43 };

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

test('random style cycles through ALL 24 object-rich plates without repeating and excludes abstract scenes', () => {
  assert.equal(RANDOM_WORLD_DECK.length, 24);
  const allKeys = Object.keys(ART_PLATE_URLS);
  assert.equal(allKeys.length, 24);
  assert.ok(allKeys.includes('disco_80s'));
  assert.ok(allKeys.includes('chaplin_30s'));
  assert.ok(allKeys.includes('real_nature_apiary'));
  assert.equal(
    allKeys.some((k) => k.startsWith('theme_')),
    false,
    'Abstract/empty theme_* plates must stay removed'
  );

  const seenPlates = new Set<string>();
  const seenResolved = new Set<string>();
  let seed = 0;

  for (let i = 0; i < 24; i += 1) {
    const m = buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, seed, 'base');
    seenPlates.add(m.plateKey);
    seenResolved.add(m.resolvedStyleId);
    seed = nextArtSeed(seed);
  }

  assert.equal(seenPlates.size, 24, 'Random mode must visit all 24 unique object-rich artworks before repeating');
  assert.equal(seenResolved.size, 24);

  // Cycle 2 flips horizontally so users get 48 distinct compositions
  const mirrored = buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 24, 'base');
  assert.equal(mirrored.framing.flipX, true);
});

test('every plate displays both Expense and Income categories (e.g. Salary on beehives/vault/bank) with legible bold Cyrillic fonts', () => {
  const allPlateKeys = Object.keys(ART_PLATE_URLS) as Array<keyof typeof ART_PLATE_URLS>;
  assert.equal(allPlateKeys.length, 24);

  allPlateKeys.forEach((key) => {
    const anchor = PLATE_ANCHORS[key];
    assert.ok(anchor, `Missing visual object anchor map for ${key}`);
    assert.ok(anchor.income[0] < 35, `Plate ${key} income should be on left half (<35), got ${anchor.income[0]}`);
    assert.ok(anchor.expense[0] > 65, `Plate ${key} expense should be on right half (>65), got ${anchor.expense[0]}`);
    assert.ok(Array.isArray(anchor.salary), `Plate ${key} must have a salary income object anchor`);
    assert.ok(Array.isArray(anchor.incomeExtra), `Plate ${key} must have an incomeExtra object anchor`);
  });

  // Forbidden narrow/thin/Latin-only fonts that caused unreadable cityscapes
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

  // Check Feudal Japan flips cleanly between passes
  const japanL = buildArtSceneModel('feudal_japan', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'base');
  const japanR = buildArtSceneModel('feudal_japan', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 1, 'base');
  const fuelL = japanL.hotspots.find((h) => h.categoryId === '🚗 Транспорт')!;
  const fuelR = japanR.hotspots.find((h) => h.categoryId === '🚗 Транспорт')!;
  assert.equal(fuelL.label, 'Бензин');
  assert.equal(japanR.framing.flipX, true);
  assert.equal(fuelR.xPct, 100 - fuelL.xPct);
  assert.equal(fuelR.yPct, fuelL.yPct);

  // Left/right separation flips cleanly between passes
  const incL = japanL.hotspots.find((h) => h.id === 'income')!;
  const expL = japanL.hotspots.find((h) => h.id === 'expense')!;
  assert.ok(incL.xPct < 35 && expL.xPct > 65);
  const incR = japanR.hotspots.find((h) => h.id === 'income')!;
  const expR = japanR.hotspots.find((h) => h.id === 'expense')!;
  assert.ok(incR.xPct > 65 && expR.xPct < 35);

  BASE_THEMATIC_STYLES.forEach((style) => {
    for (let seed = 0; seed < 3; seed += 1) {
      const m = buildArtSceneModel(style.id, SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, seed, 'base');
      const bal = m.hotspots.find((h) => h.id === 'balance')!;
      const inc = m.hotspots.find((h) => h.id === 'income')!;
      const exp = m.hotspots.find((h) => h.id === 'expense')!;
      const salarySpot = m.hotspots.find((h) => h.categoryId === '💼 Зарплата');

      const [ir, ig, ib] = hexToRgb(inc.inkColor);
      const [er, eg, eb] = hexToRgb(exp.inkColor);

      assert.equal(bal.label, 'Баланс', `Style ${style.id} balance label must be simply 'Баланс'`);
      assert.equal(bal.inkColor, '#ffffff', `Style ${style.id} balance color must be crisp white`);
      assert.ok(ig > ir && ig > ib, `Style ${style.id} income color ${inc.inkColor} must be clearly green`);
      assert.ok(er > eg + 80 && er > eb + 60, `Style ${style.id} expense color ${exp.inkColor} must be clearly red`);

      // Salary income category MUST appear on every artwork with luminous green ink and '+' prefix
      assert.ok(salarySpot, `Style ${style.id} must display the Зарплата income category on the artwork`);
      assert.equal(salarySpot.txType, 'income');
      const [sr, sg, sb] = hexToRgb(salarySpot.inkColor);
      assert.ok(sg > sr + 40 && sg > sb + 40, `Style ${style.id} salary ink ${salarySpot.inkColor} must be luminous green`);
      assert.ok(salarySpot.formattedAmount.startsWith('+'), `Income category amount should start with +`);

      // Expense categories must be crisp white
      m.hotspots
        .filter((h) => h.kind === 'category' && h.txType === 'expense')
        .forEach((cat) => {
          assert.equal(cat.inkColor, '#ffffff', `Style ${style.id} expense category ${cat.label} must be crisp white`);
        });

      // Verify bold Cyrillic-safe font
      forbiddenFonts.forEach((bad) => {
        assert.equal(
          m.fontFamily.includes(bad),
          false,
          `Style ${style.id} must not use thin/narrow/Latin-only font ${bad}, got ${m.fontFamily}`
        );
      });
    }
  });
});

test('Charlie Chaplin 1930s style enforces monochrome B&W grading and keeps Charlie Chaplin uncovered', () => {
  const m = buildArtSceneModel('chaplin_30s', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'base');
  assert.equal(m.plateKey, 'chaplin_30s');
  assert.equal(m.mood.id, 'monochrome');
  assert.ok(m.mood.cssFilter.includes('grayscale(1)'), 'Chaplin 30s must render in black & white monochrome');

  // Charlie Chaplin stands in the center foreground (x: 44..58, y: 60..88)
  const categorySpots = m.hotspots.filter((h) => h.kind === 'category');
  categorySpots.forEach((spot) => {
    const coversChaplin = spot.xPct >= 44 && spot.xPct <= 58 && spot.yPct >= 60 && spot.yPct <= 88;
    assert.equal(
      coversChaplin,
      false,
      `Category "${spot.label}" at (${spot.xPct}, ${spot.yPct}) must not overlap Charlie Chaplin`
    );
  });
});

test('catalog ships 12 thematic styles (including 80s Disco & 30s Chaplin), removes "21 мир" and "Эксклюзив выбранной темы"', () => {
  const uiThemes: UiStyle[] = ['base', 'minimal', 'glass', 'neomorph', 'organic', 'gothic'];
  uiThemes.forEach((ui) => {
    const exclusives = getExclusiveStylesForUiTheme(ui);
    assert.equal(exclusives.length, 1);
    const groups = getDropdownStyleGroups(ui, 'ru');
    assert.equal(groups.thematic.length, 12);
    assert.equal(groups.exclusive.length, 1);

    // Random style must not show "21 мир" or world count
    assert.equal(groups.special[0].label, 'Случайный стиль');
    assert.equal(groups.special[0].label.includes('мир'), false);
    assert.equal('exclusiveGroupLabel' in groups, false);

    const allIds = [...groups.thematic, ...groups.exclusive].map((s) => s.id as string);
    assert.ok(allIds.includes('disco_80s'));
    assert.ok(allIds.includes('chaplin_30s'));
    assert.equal(allIds.includes('custom'), false, 'Custom prompt style must be removed');
  });

  // Also check EN & UK random labels
  assert.equal(getDropdownStyleGroups('base', 'en').special[0].label, 'Random Style');
  assert.equal(getDropdownStyleGroups('base', 'uk').special[0].label, 'Випадковий стиль');
});
