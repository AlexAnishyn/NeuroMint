import type { CategoryDef, LangCode, TxType } from '../types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/constants';

export const STORAGE_KEY_CUSTOM_CATS = 'my_budget_custom_categories_v1';

export interface CustomCategoryDef {
  id: string;
  name: string;
  emoji: string;
  type: TxType;
  color: string;
}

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
  // Keep up to the first whitespace token (supports multi-codepoint ZWJ emojis)
  const token = trimmed.split(/\s+/)[0] || '';
  return token.slice(0, 8) || (type === 'income' ? '💵' : '✨');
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
  customCategories: CustomCategoryDef[] = []
): CategoryDef[] {
  const base = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const extras = customCategories
    .filter((c) => c.type === type)
    .map(toCategoryDef);
  return [...base, ...extras];
}

export function getCategoryColor(
  catId: string,
  type: TxType,
  customCategories: CustomCategoryDef[] = []
): string {
  const list = getCategoriesForType(type, customCategories);
  const found = list.find((c) => c.id === catId);
  if (found) return found.color;
  const otherList = getCategoriesForType(type === 'income' ? 'expense' : 'income', customCategories);
  const foundOther = otherList.find((c) => c.id === catId);
  if (foundOther) return foundOther.color;
  return pickNextCategoryColor(catId || 'other');
}

export function getCategoryLabelWithCustom(
  catId: string,
  lang: LangCode,
  customCategories: CustomCategoryDef[] = []
): string {
  const builtIn = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].find((c) => c.id === catId);
  if (builtIn) return builtIn[lang] || builtIn.ru;
  const custom = customCategories.find((c) => c.id === catId);
  if (custom) return custom.id;
  return catId;
}
