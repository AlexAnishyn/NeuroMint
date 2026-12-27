/**
 * Bidirectional Cyrillic <-> Latin transliteration, phonetic normalization,
 * and QWERTY <-> ЙЦУКЕН keyboard-layout matching for instant, zero-friction search.
 *
 * Examples matched automatically in both directions:
 * - "Арвут" <-> "arvut" <-> "Arwut" <-> "fhden" (EN layout for "арвут")
 * - "Сильпо" <-> "silpo" <-> "sylpo"
 * - "Кофе" <-> "kofe" <-> "coffee"
 * - "Пицца" <-> "pizza" <-> "pitsa"
 * - "ОККО" <-> "okko"
 * - "Спотифай" <-> "spotify"
 * - "Тепловая энергия" <-> "teplovaya energiya"
 */

const CYR_TO_LAT: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'e',
  ё: 'e',
  ж: 'zh',
  з: 'z',
  и: 'i',
  і: 'i',
  ї: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
};

const EN_TO_RU_LAYOUT: Record<string, string> = {
  q: 'й',
  w: 'ц',
  e: 'у',
  r: 'к',
  t: 'е',
  y: 'н',
  u: 'г',
  i: 'ш',
  o: 'щ',
  p: 'з',
  '[': 'х',
  ']': 'ъ',
  a: 'ф',
  s: 'ы',
  d: 'в',
  f: 'а',
  g: 'п',
  h: 'р',
  j: 'о',
  k: 'л',
  l: 'д',
  ';': 'ж',
  "'": 'э',
  z: 'я',
  x: 'ч',
  c: 'с',
  v: 'м',
  b: 'и',
  n: 'т',
  m: 'ь',
  ',': 'б',
  '.': 'ю',
  '`': 'ё',
};

const RU_TO_EN_LAYOUT: Record<string, string> = {};
for (const [enKey, ruKey] of Object.entries(EN_TO_RU_LAYOUT)) {
  RU_TO_EN_LAYOUT[ruKey] = enKey;
}
// Ukrainian extra keys on standard layout
RU_TO_EN_LAYOUT['і'] = 's';
RU_TO_EN_LAYOUT['ї'] = ']';
RU_TO_EN_LAYOUT['є'] = "'";
RU_TO_EN_LAYOUT['ґ'] = '\\';

/**
 * Transliterates Cyrillic (RU/UK) letters to standard Latin while leaving Latin/digits intact.
 */
export function transliterateToLatin(input: string): string {
  const lower = String(input || '').toLowerCase();
  let out = '';
  for (let i = 0; i < lower.length; i += 1) {
    const ch = lower[i];
    const mapped = CYR_TO_LAT[ch];
    out += mapped !== undefined ? mapped : ch;
  }
  return out;
}

/**
 * Converts text into a compact phonetic Latin skeleton so Cyrillic & Latin spellings
 * that sound alike map to the exact same (or 1-edit-close) key.
 */
export function toPhoneticKey(input: string): string {
  let s = transliterateToLatin(input)
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s) return '';

  // Process word-by-word so word-boundary rules (e.g. silent trailing 'e') stay exact
  const words = s.split(' ');
  for (let i = 0; i < words.length; i += 1) {
    let w = words[i];
    if (!w || /^\d+$/.test(w)) continue;

    // 1. Multi-character phonetic equivalences across RU / UK / EN
    w = w
      .replace(/shch|sch/g, 'sh')
      .replace(/tch/g, 'ch')
      .replace(/ph/g, 'f')
      .replace(/ck/g, 'k')
      .replace(/kh/g, 'h')
      .replace(/qu/g, 'kv')
      .replace(/oo/g, 'u')
      .replace(/ou/g, 'u')
      .replace(/ee/g, 'i')
      .replace(/ea/g, 'i')
      .replace(/ts|tz|zz/g, 'c')
      .replace(/x/g, 'ks')
      .replace(/[ij]a/g, 'ya')
      .replace(/[ij]u/g, 'yu')
      .replace(/[ij]o/g, 'yo')
      .replace(/[yj]e/g, 'e');

    // 2. Single-character sound-alike folding
    w = w
      .replace(/w/g, 'v')
      .replace(/q/g, 'k')
      // Hard 'c' before a/o/u/consonant/end sounds like 'k' (cafe->kafe, coffee->kofe, socar->sokar),
      // while 'c' before e/i/y stays 'c' so citrus <-> цитрус & epicentr <-> эпицентр match!
      .replace(/c(?![eiy])/g, 'k')
      .replace(/y/g, 'i')
      .replace(/j/g, 'i');

    // 3. Collapse doubled letters (okko -> oko, coffee -> kofe, kapuchchino -> kapuchino)
    w = w.replace(/([a-z])\1+/g, '$1');

    // 4. Trim silent trailing English 'e' on longer words (vodafone -> vodafon, google -> gugl, youtube -> yutub)
    // Preserve short words like "kafe" / "kofe" (length <= 4).
    if (w.length >= 5 && w.endsWith('e') && !/[aeiou]e$/.test(w)) {
      w = w.slice(0, -1);
    }

    words[i] = w;
  }

  return words.join(' ');
}

/**
 * Swaps keyboard layout between English QWERTY and Russian/Ukrainian ЙЦУКЕН.
 * Returns empty string if no layout-swappable characters are present.
 */
export function swapKeyboardLayout(input: string): string {
  const lower = String(input || '').toLowerCase().trim();
  if (!lower) return '';

  let hasLatin = false;
  let hasCyrillic = false;
  for (let i = 0; i < lower.length; i += 1) {
    const code = lower.charCodeAt(i);
    if (code >= 97 && code <= 122) hasLatin = true;
    else if ((code >= 0x0430 && code <= 0x044f) || code === 0x0451 || code === 0x0454 || code === 0x0456 || code === 0x0457 || code === 0x0491) {
      hasCyrillic = true;
    }
  }

  if (hasLatin && !hasCyrillic) {
    let out = '';
    for (let i = 0; i < lower.length; i += 1) {
      const ch = lower[i];
      out += EN_TO_RU_LAYOUT[ch] ?? ch;
    }
    return out;
  }

  if (hasCyrillic && !hasLatin) {
    let out = '';
    for (let i = 0; i < lower.length; i += 1) {
      const ch = lower[i];
      out += RU_TO_EN_LAYOUT[ch] ?? ch;
    }
    return out;
  }

  return '';
}

/**
 * Fast bounded Levenshtein distance; exits early when distance exceeds `maxDist`.
 */
export function boundedLevenshtein(a: string, b: string, maxDist: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[b.length];
}

/**
 * Generates compact cross-script query variants for a single query token:
 * - normalized phonetic key (matches Cyrillic <-> Latin + sound-alike spellings)
 * - transliterated Latin key (exact translit fallback)
 * - keyboard-layout-swapped phonetic key (when user forgot to switch EN/RU layout)
 */
export interface QueryTokenVariants {
  raw: string;
  translit: string;
  phonetic: string;
  layoutSwappedPhonetic: string;
  layoutSwappedTranslit: string;
}

export function buildQueryTokenVariants(rawToken: string): QueryTokenVariants {
  const raw = String(rawToken || '').toLowerCase().trim();
  const translit = transliterateToLatin(raw).replace(/[^a-z0-9]/g, '');
  const phonetic = toPhoneticKey(raw).replace(/\s+/g, '');

  // Only attempt keyboard-layout swap on alphabetic tokens of length >= 3 so numbers/tiny tokens don't produce noise
  let layoutSwappedPhonetic = '';
  let layoutSwappedTranslit = '';
  if (raw.length >= 3 && !/^\d/.test(raw)) {
    const swapped = swapKeyboardLayout(raw);
    if (swapped && swapped !== raw) {
      // Ensure swapped result is cleanly alphabetic (not mostly stray punctuation)
      const cleanedSwapped = swapped.replace(/[^\p{L}]/gu, '');
      if (cleanedSwapped.length >= Math.max(3, raw.length - 1)) {
        layoutSwappedTranslit = transliterateToLatin(cleanedSwapped).replace(/[^a-z0-9]/g, '');
        layoutSwappedPhonetic = toPhoneticKey(cleanedSwapped).replace(/\s+/g, '');
      }
    }
  }

  return {
    raw,
    translit,
    phonetic,
    layoutSwappedPhonetic,
    layoutSwappedTranslit,
  };
}

function singleKeyMatchesWord(queryKey: string, targetWord: string): boolean {
  if (!queryKey || !targetWord) return false;
  if (targetWord.includes(queryKey)) return true;

  // Inflection stem tolerance (e.g. "квартиру" <-> "квартира", "арвута" <-> "арвут")
  if (queryKey.length >= 5 && targetWord.length >= 4) {
    const stemLen = queryKey.length >= 7 ? queryKey.length - 2 : queryKey.length - 1;
    const stem = queryKey.slice(0, stemLen);
    if (stem.length >= 4 && targetWord.startsWith(stem)) return true;
  }

  // Phonetic / typo edit-distance tolerance for words >= 4 chars
  // (For short 4-char keys, require the same leading character so "olya" never matches "dlya".)
  if (queryKey.length >= 4 && targetWord.length >= 4) {
    if (queryKey.length === 4 && queryKey[0] !== targetWord[0]) {
      return false;
    }
    const maxDist = queryKey.length >= 7 ? 2 : 1;
    if (boundedLevenshtein(queryKey, targetWord, maxDist) <= maxDist) return true;
    if (targetWord.length > queryKey.length + 1) {
      const prefix = targetWord.slice(0, queryKey.length);
      if (boundedLevenshtein(queryKey, prefix, 1) <= 1) return true;
    }
  }

  return false;
}

/**
 * Precomputed cross-script search index for a target record (transaction or utility entry).
 * Cached per item so repeated keystrokes require zero re-transliteration.
 */
export interface CrossScriptIndex {
  translitText: string;
  translitWords: string[];
  phoneticText: string;
  phoneticWords: string[];
}

export function buildCrossScriptIndex(rawText: string): CrossScriptIndex {
  const translitText = transliterateToLatin(rawText)
    .replace(/[^a-z0-9.,/+\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const translitWords = translitText
    ? Array.from(new Set(translitText.split(/[\s.,/+\-]+/).filter(Boolean)))
    : [];

  const phoneticText = toPhoneticKey(rawText);
  const phoneticWords = phoneticText
    ? Array.from(new Set(phoneticText.split(/\s+/).filter(Boolean)))
    : [];

  return {
    translitText,
    translitWords,
    phoneticText,
    phoneticWords,
  };
}

/**
 * Checks whether a query token matches a precomputed CrossScriptIndex via:
 * 1) direct transliterated Latin substring / stem / typo match
 * 2) phonetic sound-alike match (Cyrillic <-> Latin & spelling variants)
 * 3) QWERTY <-> ЙЦУКЕН keyboard-layout-swapped match
 */
export function tokenMatchesCrossScriptIndex(
  variants: QueryTokenVariants,
  index: CrossScriptIndex
): boolean {
  // 1. Direct transliterated Latin match (fast path)
  if (variants.translit) {
    if (index.translitText.includes(variants.translit)) return true;
    for (let i = 0; i < index.translitWords.length; i += 1) {
      if (singleKeyMatchesWord(variants.translit, index.translitWords[i])) return true;
    }
  }

  // 2. Phonetic sound-alike match
  if (variants.phonetic) {
    if (index.phoneticText.includes(variants.phonetic)) return true;
    for (let i = 0; i < index.phoneticWords.length; i += 1) {
      if (singleKeyMatchesWord(variants.phonetic, index.phoneticWords[i])) return true;
    }
  }

  // 3. Keyboard-layout-swapped match (e.g. "fhden" -> "арвут" -> "arvut", "pfgbcb" -> "записи")
  if (variants.layoutSwappedTranslit) {
    if (index.translitText.includes(variants.layoutSwappedTranslit)) return true;
    for (let i = 0; i < index.translitWords.length; i += 1) {
      if (singleKeyMatchesWord(variants.layoutSwappedTranslit, index.translitWords[i])) return true;
    }
  }
  if (variants.layoutSwappedPhonetic && variants.layoutSwappedPhonetic !== variants.layoutSwappedTranslit) {
    if (index.phoneticText.includes(variants.layoutSwappedPhonetic)) return true;
    for (let i = 0; i < index.phoneticWords.length; i += 1) {
      if (singleKeyMatchesWord(variants.layoutSwappedPhonetic, index.phoneticWords[i])) return true;
    }
  }

  return false;
}
