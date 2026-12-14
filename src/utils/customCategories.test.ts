import assert from 'node:assert/strict';
import test from 'node:test';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/constants';
import {
  EMPTY_CATEGORY_PREFS,
  createCustomCategory,
  deleteAnyCategory,
  editAnyCategory,
  getCategoriesForType,
  getCategoryColor,
  getCategoryLabelWithCustom,
  mergeCategoryPrefs,
  restoreHiddenBuiltInCategories,
} from './customCategories';

test('edits built-in expense and income categories via overrides while keeping stable IDs', () => {
  const res = editAnyCategory(
    '🛒 Продукты',
    'expense',
    { name: 'Супермаркет', emoji: '🛍️', color: '#0ea5e9' },
    [],
    EMPTY_CATEGORY_PREFS
  );
  assert.ok(res);
  assert.equal(res.nextId, '🛒 Продукты');
  assert.equal(res.renamedFromId, null);

  const label = getCategoryLabelWithCustom('🛒 Продукты', 'ru', [], res.prefs);
  assert.equal(label, '🛍️ Супермаркет');
  assert.equal(getCategoryColor('🛒 Продукты', 'expense', [], res.prefs), '#0ea5e9');

  const incRes = editAnyCategory(
    '💰 Зарплата',
    'income',
    { name: 'Оклад', emoji: '💎', color: '#14b8a6' },
    [],
    res.prefs
  );
  assert.ok(incRes);
  assert.equal(getCategoryLabelWithCustom('💰 Зарплата', 'ru', [], incRes.prefs), '💎 Оклад');
  assert.equal(getCategoryColor('💰 Зарплата', 'income', [], incRes.prefs), '#14b8a6');
});

test('edits custom category and returns renamedFromId for cascading transaction updates', () => {
  const created = createCustomCategory('Питомцы', '🐾', 'expense', []);
  assert.ok(created && !created.duplicate);

  const edited = editAnyCategory(
    created.category.id,
    'expense',
    { name: 'Собака', emoji: '🐶', color: '#a855f7' },
    created.list,
    EMPTY_CATEGORY_PREFS
  );
  assert.ok(edited);
  assert.equal(edited.renamedFromId, '🐾 Питомцы');
  assert.equal(edited.nextId, '🐶 Собака');
  assert.equal(edited.customCategories.length, 1);
  assert.equal(edited.customCategories[0].id, '🐶 Собака');
  assert.equal(edited.customCategories[0].color, '#a855f7');
});

test('deletes both built-in and custom categories, protects last remaining category, and restores hidden built-ins', () => {
  const created = createCustomCategory('Хобби', '🎨', 'expense', []);
  assert.ok(created);

  // Delete custom category
  const delCustom = deleteAnyCategory('🎨 Хобби', 'expense', created.list, EMPTY_CATEGORY_PREFS);
  assert.equal(delCustom.deleted, true);
  assert.equal(delCustom.customCategories.length, 0);

  // Delete built-in category
  const delBuiltIn = deleteAnyCategory('☕ Кафе', 'expense', [], EMPTY_CATEGORY_PREFS);
  assert.equal(delBuiltIn.deleted, true);
  assert.ok(delBuiltIn.prefs.hiddenBuiltInIds.includes('☕ Кафе'));
  const visibleAfter = getCategoriesForType('expense', [], delBuiltIn.prefs);
  assert.equal(visibleAfter.some((c) => c.id === '☕ Кафе'), false);

  // Guard: cannot delete last remaining category for a type
  const almostAllIncomeHidden = {
    overrides: {},
    hiddenBuiltInIds: INCOME_CATEGORIES.slice(1).map((c) => c.id),
  };
  const blocked = deleteAnyCategory(INCOME_CATEGORIES[0].id, 'income', [], almostAllIncomeHidden);
  assert.equal(blocked.deleted, false);
  assert.equal(getCategoriesForType('income', [], blocked.prefs).length, 1);

  // Restore hidden built-ins for expense only
  const restored = restoreHiddenBuiltInCategories('expense', delBuiltIn.prefs);
  assert.equal(restored.hiddenBuiltInIds.length, 0);
  assert.equal(getCategoriesForType('expense', [], restored).length, EXPENSE_CATEGORIES.length);
});

test('mergeCategoryPrefs cleanly merges imported overrides and hidden IDs', () => {
  const merged = mergeCategoryPrefs(
    {
      overrides: {
        '🛒 Продукты': { id: '🛒 Продукты', name: 'Еда', emoji: '🥗', color: '#22c55e', type: 'expense' },
      },
      hiddenBuiltInIds: ['☕ Кафе'],
    },
    {
      overrides: {
        '💰 Зарплата': { id: '💰 Зарплата', name: 'Доход', emoji: '💵', color: '#06b6d4', type: 'income' },
      },
      hiddenBuiltInIds: ['☕ Кафе', '🎁 Подарки'],
    }
  );
  assert.equal(Object.keys(merged.overrides).length, 2);
  assert.deepEqual(merged.hiddenBuiltInIds, ['☕ Кафе', '🎁 Подарки']);
});
