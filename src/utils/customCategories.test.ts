import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCustomCategory,
  getCategoriesForType,
  getCategoryColor,
  getCategoryLabelWithCustom,
  mergeCustomCategories,
} from './customCategories';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/constants';

describe('customCategories & new built-in categories', () => {
  it('includes Donate, Lent, and Borrowed in built-in category lists', () => {
    assert.ok(EXPENSE_CATEGORIES.some((c) => c.id === '💛 Донат'));
    assert.ok(EXPENSE_CATEGORIES.some((c) => c.id === '🤝 Одолжил'));
    assert.ok(INCOME_CATEGORIES.some((c) => c.id === '💳 Взял в долг'));
  });

  it('creates custom categories with chosen emoji and deduplicates by normalized name', () => {
    const first = createCustomCategory('Питомец', '🐾', 'expense', []);
    assert.ok(first);
    assert.equal(first.duplicate, false);
    assert.equal(first.category.id, '🐾 Питомец');
    assert.equal(first.category.type, 'expense');
    assert.ok(first.category.color.startsWith('#'));

    // Duplicate name returns existing with duplicate=true
    const dup = createCustomCategory('питомец', '🐱', 'expense', first.list);
    assert.equal(dup?.duplicate, true);
    assert.equal(dup?.category.id, first.category.id);

    // Same or different name under income is allowed as separate category
    const inc = createCustomCategory('Дизайн', '🎨', 'income', first.list);
    assert.ok(inc);
    assert.equal(inc.duplicate, false);
    assert.equal(inc.category.type, 'income');

    const expList = getCategoriesForType('expense', inc.list);
    assert.ok(expList.some((c) => c.id === '🐾 Питомец'));
    assert.ok(!expList.some((c) => c.id === '🎨 Дизайн'));
    assert.equal(getCategoryColor('🐾 Питомец', 'expense', inc.list), first.category.color);
    assert.equal(getCategoryLabelWithCustom('🐾 Питомец', 'ru', inc.list), '🐾 Питомец');
  });

  it('merges imported custom categories without duplicating existing ones', () => {
    const first = createCustomCategory('Питомец', '🐾', 'expense', [])!;
    const merged = mergeCustomCategories(first.list, [
      { id: '🐾 Питомец', emoji: '🐾', name: 'Питомец', type: 'expense', color: '#111111' },
      { id: '🎵 Музыка', emoji: '🎵', name: 'Музыка', type: 'expense', color: '#ec4899' },
      { invalid: true },
    ]);
    assert.equal(merged.length, 2);
    assert.equal(merged[1].id, '🎵 Музыка');
  });
});
