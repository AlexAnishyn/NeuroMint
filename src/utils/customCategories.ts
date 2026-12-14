import type { CategoryDef, LangCode, TxType } from '../types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/constants';

export const STORAGE_KEY_CUSTOM_CATS = 'my_budget_custom_categories_v1';
export const STORAGE_KEY_CATEGORY_PREFS = 'my_budget_category_prefs_v1';

export interface CustomCategoryDef {
  id: string;
  name: string;
  emoji: string;
  type: TxType;
  color: string;
}

export interface CategoryOverride {
  id: string; // original built-in category ID
  name: string;
  emoji: string;
  color: string;
  type: TxType;
}

export interface CategoryCustomizationState {
  overrides: Record<string, CategoryOverride>;
  hiddenBuiltInIds: string[];
}

export const EMPTY_CATEGORY_PREFS: CategoryCustomizationState = {
  overrides: {},
  hiddenBuiltInIds: [],
};

export const CUSTOM_EXPENSE_EMOJIS: string[] = [
  '🐾', '🏋️', '💄', '📚', '✈️', '🛍️', '📱', '🎵',
  '👶', '🌿', '🛠️', '⚡', '🎓', '🎨', '🚲', '🍕',
  '🧴', '🧹', '💼', '🎮', '🎬', '🏥', '🧾', '💛',
];

export const CUSTOM_INCOME_EMOJIS: string[] = [
  '💵', '🏦', '🪙', '💎', '🤝', '🎯', '🧾', '🏆',
  '📣', '🧑‍💻', '🏠', '🚗', '📦', '🎁', '📈', '💳',
];

export const CUSTOM_CATEGORY_PALETTE: string[] = [
  '#0ea5e9', '#a855f7', '#f97316', '#22c55e', '#e11d48',
  '#eab308', '#06b6d4', '#ec4899', '#84cc16', '#6366f1',
  '#14b8a6', '#f43f5e',
];

function normalizeEmoji(raw: string, type: TxType): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return type === 'income' ? '💵' : '✨';
  const token = trimmed.split(/\s+/)[0] || '';
  return token.slice(0, 8) || (type === 'income' ? '💵' : '✨');
}

export function splitCategoryEmojiAndName(label: string, fallbackType: TxType = 'expense'): {
  emoji: string;
  name: string;
} {
  const trimmed = String(label || '').trim();
  const idx = trimmed.indexOf(' ');
  if (idx > 0) {
    return {
      emoji: trimmed.slice(0, idx).trim() || (fallbackType === 'income' ? '💵' : '✨'),
      name: trimmed.slice(idx + 1).trim() || trimmed,
    };
  }
  return {
    emoji: fallbackType === 'income' ? '💵' : '✨',
    name: trimmed || 'Категория',
  };
}

export function isBuiltInCategoryId(catId: string, type?: TxType): boolean {
  if (type === 'income') return INCOME_CATEGORIES.some((c) => c.id === catId);
  if (type === 'expense') return EXPENSE_CATEGORIES.some((c) => c.id === catId);
  return (
    EXPENSE_CATEGORIES.some((c) => c.id === catId) ||
    INCOME_CATEGORIES.some((c) => c.id === catId)
  );
}

export function sanitizeCustomCategory(raw: unknown): CustomCategoryDef | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const type: TxType = obj.type === 'income' ? 'income' : 'expense';
  const name = String(obj.name || '').trim().replace(/\s+/g, ' ').slice(0, 36);
  if (!name) return null;
  const emoji = normalizeEmoji(String(obj.emoji || ''), type);
  const id = `${emoji} ${name}`;
  const colorRaw = String(obj.color || '').trim();
  const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw)
    ? colorRaw
    : pickNextCategoryColor(name);
  return { id, name, emoji, type, color };
}

export function pickNextCategoryColor(seedText: string, existingCount = 0): string {
  let hash = existingCount * 31;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash * 33 + seedText.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash) % CUSTOM_CATEGORY_PALETTE.length;
  return CUSTOM_CATEGORY_PALETTE[idx];
}

export function loadCustomCategories(): CustomCategoryDef[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_CATS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: CustomCategoryDef[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      const clean = sanitizeCustomCategory(item);
      if (!clean) continue;
      const key = `${clean.type}:${clean.id.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
    return out;
  } catch {
    return [];
  }
}

export function saveCustomCategories(list: CustomCategoryDef[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY_CUSTOM_CATS, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function sanitizeCategoryPrefs(raw: unknown): CategoryCustomizationState {
  if (!raw || typeof raw !== 'object') return EMPTY_CATEGORY_PREFS;
  const obj = raw as Record<string, unknown>;
  const overrides: Record<string, CategoryOverride> = {};
  if (obj.overrides && typeof obj.overrides === 'object') {
    for (const [key, val] of Object.entries(obj.overrides as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const item = val as Record<string, unknown>;
      const type: TxType = item.type === 'income' ? 'income' : 'expense';
      const name = String(item.name || '').trim().replace(/\s+/g, ' ').slice(0, 36);
      if (!name) continue;
      const emoji = normalizeEmoji(String(item.emoji || ''), type);
      const colorRaw = String(item.color || '').trim();
      const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw)
        ? colorRaw
        : pickNextCategoryColor(name);
      overrides[key] = { id: key, name, emoji, color, type };
    }
  }
  const hiddenBuiltInIds = Array.isArray(obj.hiddenBuiltInIds)
    ? Array.from(
        new Set(
          obj.hiddenBuiltInIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        )
      )
    : [];
  return { overrides, hiddenBuiltInIds };
}

export function loadCategoryPrefs(): CategoryCustomizationState {
  try {
    if (typeof localStorage === 'undefined') return EMPTY_CATEGORY_PREFS;
    const raw = localStorage.getItem(STORAGE_KEY_CATEGORY_PREFS);
    if (!raw) return EMPTY_CATEGORY_PREFS;
    return sanitizeCategoryPrefs(JSON.parse(raw));
  } catch {
    return EMPTY_CATEGORY_PREFS;
  }
}

export function saveCategoryPrefs(prefs: CategoryCustomizationState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY_CATEGORY_PREFS, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function mergeCategoryPrefs(
  current: CategoryCustomizationState,
  incoming: unknown
): CategoryCustomizationState {
  const clean = sanitizeCategoryPrefs(incoming);
  return {
    overrides: { ...current.overrides, ...clean.overrides },
    hiddenBuiltInIds: Array.from(new Set([...current.hiddenBuiltInIds, ...clean.hiddenBuiltInIds])),
  };
}

export function createCustomCategory(
  name: string,
  emoji: string,
  type: TxType,
  existing: CustomCategoryDef[]
): { category: CustomCategoryDef; list: CustomCategoryDef[]; duplicate: boolean } | null {
  const cleanName = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 36);
  if (!cleanName) return null;
  const cleanEmoji = normalizeEmoji(emoji, type);
  const id = `${cleanEmoji} ${cleanName}`;
  const builtIns = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const lowerName = cleanName.toLowerCase();

  const existingBuiltIn = builtIns.find(
    (c) =>
      c.id.toLowerCase() === id.toLowerCase() ||
      c.ru.toLowerCase().endsWith(` ${lowerName}`) ||
      c.uk.toLowerCase().endsWith(` ${lowerName}`) ||
      c.en.toLowerCase().endsWith(` ${lowerName}`)
  );
  if (existingBuiltIn) {
    return {
      category: {
        id: existingBuiltIn.id,
        name: cleanName,
        emoji: cleanEmoji,
        type,
        color: existingBuiltIn.color,
      },
      list: existing,
      duplicate: true,
    };
  }

  const existingCustom = existing.find(
    (c) => c.type === type && (c.id.toLowerCase() === id.toLowerCase() || c.name.toLowerCase() === lowerName)
  );
  if (existingCustom) {
    return { category: existingCustom, list: existing, duplicate: true };
  }

  const color = pickNextCategoryColor(cleanName, existing.length);
  const created: CustomCategoryDef = {
    id,
    name: cleanName,
    emoji: cleanEmoji,
    type,
    color,
  };
  return {
    category: created,
    list: [...existing, created],
    duplicate: false,
  };
}

/**
 * Edits ANY category (built-in or custom):
 * - For built-ins: stores an override keyed by original stable `catId` (so existing transactions automatically display the new name/emoji/color).
 * - For custom categories: updates the custom definition and returns `renamedFromId` -> `nextId` so callers can update existing transactions & limits.
 */
export function editAnyCategory(
  catId: string,
  type: TxType,
  patch: { name: string; emoji: string; color?: string },
  customCategories: CustomCategoryDef[],
  prefs: CategoryCustomizationState
): {
  nextId: string;
  renamedFromId: string | null;
  customCategories: CustomCategoryDef[];
  prefs: CategoryCustomizationState;
} | null {
  const cleanName = String(patch.name || '').trim().replace(/\s+/g, ' ').slice(0, 36);
  if (!cleanName) return null;
  const cleanEmoji = normalizeEmoji(patch.emoji, type);

  const builtIn = (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).find((c) => c.id === catId);
  if (builtIn) {
    const color =
      patch.color && /^#[0-9a-fA-F]{6}$/.test(patch.color)
        ? patch.color
        : prefs.overrides[catId]?.color || builtIn.color;
    const nextPrefs: CategoryCustomizationState = {
      ...prefs,
      overrides: {
        ...prefs.overrides,
        [catId]: {
          id: catId,
          name: cleanName,
          emoji: cleanEmoji,
          color,
          type,
        },
      },
      hiddenBuiltInIds: prefs.hiddenBuiltInIds.filter((id) => id !== catId),
    };
    return {
      nextId: catId,
      renamedFromId: null,
      customCategories,
      prefs: nextPrefs,
    };
  }

  const customIdx = customCategories.findIndex((c) => c.id === catId && c.type === type);
  if (customIdx < 0) return null;

  const prev = customCategories[customIdx];
  const nextId = `${cleanEmoji} ${cleanName}`;
  const color =
    patch.color && /^#[0-9a-fA-F]{6}$/.test(patch.color) ? patch.color : prev.color;

  const updatedItem: CustomCategoryDef = {
    ...prev,
    id: nextId,
    name: cleanName,
    emoji: cleanEmoji,
    color,
  };
  const nextList = customCategories.map((c, idx) => (idx === customIdx ? updatedItem : c));
  return {
    nextId,
    renamedFromId: nextId !== catId ? catId : null,
    customCategories: nextList,
    prefs,
  };
}

/**
 * Deletes ANY category (custom or built-in). Always keeps at least 1 visible category for that type.
 */
export function deleteAnyCategory(
  catId: string,
  type: TxType,
  customCategories: CustomCategoryDef[],
  prefs: CategoryCustomizationState
): {
  deleted: boolean;
  fallbackId: string;
  customCategories: CustomCategoryDef[];
  prefs: CategoryCustomizationState;
} {
  const visibleBefore = getCategoriesForType(type, customCategories, prefs);
  if (visibleBefore.length <= 1) {
    return {
      deleted: false,
      fallbackId: visibleBefore[0]?.id || catId,
      customCategories,
      prefs,
    };
  }

  if (isBuiltInCategoryId(catId, type)) {
    const nextPrefs: CategoryCustomizationState = {
      ...prefs,
      hiddenBuiltInIds: Array.from(new Set([...prefs.hiddenBuiltInIds, catId])),
    };
    const remaining = getCategoriesForType(type, customCategories, nextPrefs);
    return {
      deleted: true,
      fallbackId: remaining[0]?.id || (type === 'income' ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[0].id),
      customCategories,
      prefs: nextPrefs,
    };
  }

  const nextList = customCategories.filter((c) => !(c.id === catId && c.type === type));
  const remaining = getCategoriesForType(type, nextList, prefs);
  return {
    deleted: nextList.length !== customCategories.length,
    fallbackId: remaining[0]?.id || (type === 'income' ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[0].id),
    customCategories: nextList,
    prefs,
  };
}

export function restoreHiddenBuiltInCategories(
  type: TxType,
  prefs: CategoryCustomizationState
): CategoryCustomizationState {
  const builtInIdsForType = new Set(
    (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => c.id)
  );
  return {
    ...prefs,
    hiddenBuiltInIds: prefs.hiddenBuiltInIds.filter((id) => !builtInIdsForType.has(id)),
  };
}

export function mergeCustomCategories(
  current: CustomCategoryDef[],
  incoming: unknown
): CustomCategoryDef[] {
  if (!Array.isArray(incoming)) return current;
  const out = [...current];
  const seen = new Set(out.map((c) => `${c.type}:${c.id.toLowerCase()}`));
  for (const item of incoming) {
    const clean = sanitizeCustomCategory(item);
    if (!clean) continue;
    const key = `${clean.type}:${clean.id.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export function toCategoryDef(custom: CustomCategoryDef): CategoryDef {
  return {
    id: custom.id,
    ru: custom.id,
    uk: custom.id,
    en: custom.id,
    color: custom.color,
  };
}

export function getCategoriesForType(
  type: TxType,
  customCategories: CustomCategoryDef[] = [],
  prefs: CategoryCustomizationState = EMPTY_CATEGORY_PREFS
): CategoryDef[] {
  const hiddenSet = new Set(prefs.hiddenBuiltInIds || []);
  const overrides = prefs.overrides || {};
  const base = (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)
    .filter((c) => !hiddenSet.has(c.id))
    .map((c) => {
      const ov = overrides[c.id];
      if (!ov) return c;
      const label = `${ov.emoji} ${ov.name}`;
      return {
        id: c.id,
        ru: label,
        uk: label,
        en: label,
        color: ov.color,
      };
    });
  const extras = customCategories
    .filter((c) => c.type === type)
    .map(toCategoryDef);
  const combined = [...base, ...extras];
  if (combined.length > 0) return combined;
  return [type === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]];
}

export function getCategoryColor(
  catId: string,
  type: TxType,
  customCategories: CustomCategoryDef[] = [],
  prefs: CategoryCustomizationState = EMPTY_CATEGORY_PREFS
): string {
  const ov = prefs.overrides?.[catId];
  if (ov) return ov.color;
  const list = getCategoriesForType(type, customCategories, prefs);
  const found = list.find((c) => c.id === catId);
  if (found) return found.color;
  const otherList = getCategoriesForType(type === 'income' ? 'expense' : 'income', customCategories, prefs);
  const foundOther = otherList.find((c) => c.id === catId);
  if (foundOther) return foundOther.color;
  return pickNextCategoryColor(catId || 'other');
}

export function getCategoryLabelWithCustom(
  catId: string,
  lang: LangCode,
  customCategories: CustomCategoryDef[] = [],
  prefs: CategoryCustomizationState = EMPTY_CATEGORY_PREFS
): string {
  const ov = prefs.overrides?.[catId];
  if (ov) return `${ov.emoji} ${ov.name}`;
  const builtIn = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].find((c) => c.id === catId);
  if (builtIn) return builtIn[lang] || builtIn.ru;
  const custom = customCategories.find((c) => c.id === catId);
  if (custom) return custom.id;
  return catId;
}
