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

function isNearWhite(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  const minChannel = Math.min(r, g, b);
  const spread = Math.max(r, g, b) - minChannel;
  return minChannel > 220 && spread < 35;
}

test('random style cycles through ALL 21 object-rich plates without repeating and excludes abstract scenes', () => {
  assert.equal(RANDOM_WORLD_DECK.length, 21);
  const allKeys = Object.keys(ART_PLATE_URLS);
  assert.equal(allKeys.length, 21);
  assert.equal(
    allKeys.some((k) => k.startsWith('theme_')),
    false,
    'Abstract/empty theme_* plates (gothic church, marble gallery, etc.) must be removed'
  );

  const seenPlates = new Set<string>();
  const seenResolved = new Set<string>();
  let seed = 0;

  for (let i = 0; i < 21; i += 1) {
    const m = buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, seed, 'base');
    seenPlates.add(m.plateKey);
    seenResolved.add(m.resolvedStyleId);
    seed = nextArtSeed(seed);
  }

  assert.equal(seenPlates.size, 21, 'Random mode must visit all 21 unique object-rich artworks before repeating');
  assert.equal(seenResolved.size, 21);

  // Cycle 2 flips horizontally so users get 42 distinct compositions
  const mirrored = buildArtSceneModel('random', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 21, 'base');
  assert.equal(mirrored.framing.flipX, true);
});

test('every plate splits Income (vivid green) and Expenses (vivid red), uses white Balance ("Баланс") and crisp white categories, and locks onto real objects', () => {
  const allPlateKeys = Object.keys(ART_PLATE_URLS) as Array<keyof typeof ART_PLATE_URLS>;
  assert.equal(allPlateKeys.length, 21);

  allPlateKeys.forEach((key) => {
    const anchor = PLATE_ANCHORS[key];
    assert.ok(anchor, `Missing visual object anchor map for ${key}`);
    assert.ok(anchor.income[0] < 35, `Plate ${key} income should be on left half (<35), got ${anchor.income[0]}`);
    assert.ok(anchor.expense[0] > 65, `Plate ${key} expense should be on right half (>65), got ${anchor.expense[0]}`);
  });

  // Check Feudal Japan specifically: Fuel/Transport locked on wooden rickshaw [69, 72], Groceries on Edo produce baskets [21, 80]
  const japanL = buildArtSceneModel('feudal_japan', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'base');
  const japanR = buildArtSceneModel('feudal_japan', SAMPLE_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 1, 'base');

  const fuelL = japanL.hotspots.find((h) => h.categoryId === '🚗 Транспорт')!;
  const fuelR = japanR.hotspots.find((h) => h.categoryId === '🚗 Транспорт')!;
  const grocL = japanL.hotspots.find((h) => h.categoryId === '🛒 Продукты')!;

  assert.equal(fuelL.label, 'Бензин');
  assert.equal(fuelL.xPct, 69);
  assert.equal(fuelL.yPct, 72);
  assert.equal(grocL.xPct, 21);
  assert.equal(grocL.yPct, 80);
  assert.equal(japanR.framing.flipX, true);
  assert.equal(fuelR.xPct, 31);
  assert.equal(fuelR.yPct, 72);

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
      const [ir, ig, ib] = hexToRgb(inc.inkColor);
      const [er, eg, eb] = hexToRgb(exp.inkColor);

      assert.equal(bal.label, 'Баланс', `Style ${style.id} balance label must be simply 'Баланс'`);
      assert.equal(bal.inkColor, '#ffffff', `Style ${style.id} balance color must be crisp white`);
      assert.ok(ig > ir && ig > ib, `Style ${style.id} income color ${inc.inkColor} must be clearly green`);
      assert.ok(er > eg + 80 && er > eb + 60, `Style ${style.id} expense color ${exp.inkColor} must be clearly red`);

      m.hotspots
        .filter((h) => h.kind === 'category')
        .forEach((cat) => {
          assert.equal(cat.inkColor, '#ffffff', `Style ${style.id} category ${cat.label} must be crisp white`);
        });
    }
  });
});

test('catalog ships 10 thematic styles, 1 object-rich exclusive per UI theme, and removes non-working custom style', () => {
  const uiThemes: UiStyle[] = ['base', 'minimal', 'glass', 'neomorph', 'organic', 'gothic'];
  uiThemes.forEach((ui) => {
    const exclusives = getExclusiveStylesForUiTheme(ui);
    assert.equal(exclusives.length, 1);
    const groups = getDropdownStyleGroups(ui, 'ru');
    assert.equal(groups.thematic.length, 10);
    assert.equal(groups.exclusive.length, 1);

    const allIds = [...groups.thematic, ...groups.exclusive].map((s) => s.id as string);
    assert.equal(allIds.includes('custom'), false, 'Custom prompt style must be removed');
    assert.equal(allIds.includes('excl_gothic_cathedral'), false);
    assert.equal(allIds.includes('excl_base_marble'), false);
  });
});
