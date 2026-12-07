import assert from 'node:assert/strict';
import test from 'node:test';
import type { Transaction } from '../types';
import { ART_STYLE_THEMES, buildArtSceneModel, nextArtSeed } from './artSceneModel';

const RATES = { USD: 41.5, EUR: 45.2, RUB: 0.47 };

const PERIOD_TX: Transaction[] = [
  { id: '1', title: 'Зарплата', amount: 83000, currency: 'UAH', amountUAH: 83000, type: 'income', category: '💰 Зарплата', date: '2026-11-05' },
  { id: '2', title: 'Аренда квартиры', amount: 16600, currency: 'UAH', amountUAH: 16600, type: 'expense', category: '🏠 Жильё', date: '2026-11-07' },
  { id: '3', title: 'Бензин ОККО', amount: 3400, currency: 'UAH', amountUAH: 3400, type: 'expense', category: '🚗 Транспорт', date: '2026-11-10' },
  { id: '4', title: 'Продукты Сильпо', amount: 2850, currency: 'UAH', amountUAH: 2850, type: 'expense', category: '🛒 Продукты', date: '2026-11-15' },
  { id: '5', title: 'Ужин и кофе', amount: 1250, currency: 'UAH', amountUAH: 1250, type: 'expense', category: '☕ Кафе', date: '2026-11-18' },
];

test('ART_STYLE_THEMES provides predominantly realistic styles plus Pixar 3D with multiple hidden scenes per style', () => {
  const realistic = ART_STYLE_THEMES.filter((t) => t.category === 'realistic');
  const pixar = ART_STYLE_THEMES.filter((t) => t.category === 'pixar');

  assert.equal(realistic.length, 4);
  assert.equal(pixar.length, 1);

  ART_STYLE_THEMES.forEach((theme) => {
    assert.ok(theme.hiddenScenes.length >= 3, `Expected >= 3 hidden scenes for ${theme.id}`);
  });
});

test('nextArtSeed locally reassembles a distinct hidden scene without immediate repeats', () => {
  for (const theme of ART_STYLE_THEMES) {
    const s0 = buildArtSceneModel(theme.id, PERIOD_TX, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0);
    const seed1 = nextArtSeed(0, theme.id);
    const s1 = buildArtSceneModel(theme.id, PERIOD_TX, 'Ноябрь 2026', 'ru', 'UAH', RATES, seed1);
    const seed2 = nextArtSeed(seed1, theme.id);
    const s2 = buildArtSceneModel(theme.id, PERIOD_TX, 'Ноябрь 2026', 'ru', 'UAH', RATES, seed2);

    assert.notEqual(s0.sceneKey, s1.sceneKey);
    assert.notEqual(s1.sceneKey, s2.sceneKey);
    assert.notEqual(s0.sceneKey, s2.sceneKey);
  }
});

test('buildArtSceneModel maps fuel sub-label, balances, and extra categories accurately', () => {
  const extraTx: Transaction[] = [
    ...PERIOD_TX,
    { id: '6', title: 'Аптека', amount: 900, currency: 'UAH', amountUAH: 900, type: 'expense', category: '💊 Здоровье', date: '2026-11-19' },
  ];
  const scene = buildArtSceneModel('real_nature', extraTx, 'Всё время', 'ru', 'UAH', RATES, 0);

  assert.equal(scene.incomeUAH, 83000);
  assert.equal(scene.expenseUAH, 25000);
  assert.equal(scene.netUAH, 58000);
  assert.equal(scene.activeCategoryCount, 5);

  const fuelSpot = scene.hotspots.find((h) => h.categoryId === '🚗 Транспорт');
  assert.ok(fuelSpot);
  assert.equal(fuelSpot.label, 'Бензин');
  assert.equal(fuelSpot.amountUAH, 3400);

  const healthSpot = scene.hotspots.find((h) => h.categoryId === '💊 Здоровье');
  assert.ok(healthSpot);
  assert.equal(healthSpot.amountUAH, 900);
});

test('buildArtSceneModel handles empty period cleanly without zero-amount category clutter', () => {
  const scene = buildArtSceneModel('pixar', [], '6 декабря 2026', 'ru', 'UAH', RATES, 1);
  assert.equal(scene.netUAH, 0);
  assert.equal(scene.hotspots.length, 3);
});
