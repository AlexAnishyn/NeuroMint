import MiniSearch from 'minisearch';
import {
  buildQueryTokenVariants,
  toPhoneticKey,
  transliterateToLatin,
} from './crossScriptSearch';

interface IndexedSearchDoc {
  id: string;
  raw: string;
  translit: string;
  phonetic: string;
}

interface CachedMiniSearch<T extends { id: string }> {
  sig: string;
  mini: MiniSearch<IndexedSearchDoc>;
  byId: Map<string, T>;
}

const indexCache = new WeakMap<object, CachedMiniSearch<{ id: string }>>();

const TOKEN_SPLIT_RE = /[\s.,/+\-_:;()[\]"'«»|]+/u;

function normalizeTerm(term: string): string {
  return term
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/ї/g, 'и')
    .replace(/і/g, 'и')
    .replace(/є/g, 'е');
}

function getOrBuildIndex<T extends { id: string }>(
  items: T[],
  contextSig: string,
  extractRawText: (item: T) => string
): CachedMiniSearch<T> {
  const cached = indexCache.get(items) as CachedMiniSearch<T> | undefined;
  if (cached && cached.sig === contextSig) {
    return cached;
  }

  const mini = new MiniSearch<IndexedSearchDoc>({
    fields: ['raw', 'translit', 'phonetic'],
    storeFields: [],
    tokenize: (str) =>
      str
        .split(TOKEN_SPLIT_RE)
        .map((s) => s.trim())
        .filter((s) => s.length > 0),
    processTerm: (term) => {
      const n = normalizeTerm(term);
      return n.length > 0 ? n : null;
    },
  });

  const byId = new Map<string, T>();
  const docs: IndexedSearchDoc[] = new Array(items.length);
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const raw = extractRawText(item);
    byId.set(item.id, item);
    docs[i] = {
      id: item.id,
      raw,
      translit: transliterateToLatin(raw),
      phonetic: toPhoneticKey(raw),
    };
  }
  mini.addAll(docs);

  const entry: CachedMiniSearch<T> = { sig: contextSig, mini, byId };
  indexCache.set(items, entry as unknown as CachedMiniSearch<{ id: string }>);
  return entry;
}

/**
 * Uses MiniSearch's inverted index (over raw, transliterated, and phonetic fields)
 * to retrieve candidate records in sub-millisecond time across thousands of rows.
 *
 * Returns `null` when an indexed prefilter is not applicable (e.g., very small arrays
 * or pure numeric/operator tokens where a direct scan is faster or required for substrings).
 */
export function queryMiniSearchCandidates<T extends { id: string }>(
  items: T[],
  contextSig: string,
  extractRawText: (item: T) => string,
  tokens: string[],
  minItemsThreshold = 40
): T[] | null {
  if (items.length < minItemsThreshold || tokens.length === 0) {
    return null;
  }

  // Only prefilter when there is at least one alphabetic token of length >= 2.
  // Pure numeric tokens (e.g. "25" matching "1250" mid-string) need substring matching.
  const alphaTokens = tokens.filter(
    (t) => t.length >= 2 && /[\p{L}]/u.test(t) && !/^[><=]/.test(t)
  );
  if (alphaTokens.length === 0) {
    return null;
  }

  const { mini, byId } = getOrBuildIndex(items, contextSig, extractRawText);

  // Union candidates for each token across raw / translit / phonetic / layout-swapped variants,
  // then intersect across tokens if all tokens match (or fall back to union for multi-word queries).
  const perTokenHitSets: Set<string>[] = [];

  for (let i = 0; i < alphaTokens.length; i += 1) {
    const tok = alphaTokens[i];
    const variants = buildQueryTokenVariants(tok);
    const probeTerms = new Set<string>();
    if (variants.raw.length >= 2) probeTerms.add(variants.raw);
    if (variants.translit.length >= 2) probeTerms.add(variants.translit);
    if (variants.phonetic.length >= 2) probeTerms.add(variants.phonetic);
    if (variants.layoutSwappedTranslit.length >= 2) probeTerms.add(variants.layoutSwappedTranslit);
    if (variants.layoutSwappedPhonetic.length >= 2) probeTerms.add(variants.layoutSwappedPhonetic);

    // Also include Russian/Ukrainian stem prefixes (length - 1 / - 2) so inflected queries hit the prefix trie
    const addStem = (s: string) => {
      if (s.length >= 5) {
        const stemLen = s.length >= 7 ? s.length - 2 : s.length - 1;
        if (stemLen >= 4) probeTerms.add(s.slice(0, stemLen));
      }
    };
    addStem(variants.raw);
    addStem(variants.translit);
    addStem(variants.phonetic);

    const hitSet = new Set<string>();
    for (const term of probeTerms) {
      const fuzzy = term.length >= 4 ? (term.length >= 7 ? 2 : 1) : false;
      const results = mini.search(term, {
        prefix: true,
        fuzzy,
        combineWith: 'OR',
      });
      for (let r = 0; r < results.length; r += 1) {
        hitSet.add(String(results[r].id));
      }
    }
    perTokenHitSets.push(hitSet);
  }

  // If any single-token query had 0 index hits, return null so substring/mid-word fallback
  // (e.g. searching "маркет" inside "супермаркет") still works with 100% recall!
  if (perTokenHitSets.some((s) => s.size === 0)) {
    return null;
  }

  let candidateIds: Set<string>;
  if (perTokenHitSets.length === 1) {
    candidateIds = perTokenHitSets[0];
  } else {
    // Intersect starting from smallest set
    const sortedSets = [...perTokenHitSets].sort((a, b) => a.size - b.size);
    const intersected = new Set<string>();
    sortedSets[0].forEach((id) => {
      if (sortedSets.every((s) => s.has(id))) {
        intersected.add(id);
      }
    });
    if (intersected.size > 0) {
      candidateIds = intersected;
    } else {
      // Multi-word partial-match fallback: union all token hits
      candidateIds = new Set<string>();
      for (const s of perTokenHitSets) {
        s.forEach((id) => candidateIds.add(id));
      }
    }
  }

  if (candidateIds.size === 0 || candidateIds.size >= items.length) {
    return null;
  }

  // Preserve original array ordering
  const out: T[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (candidateIds.has(item.id) && byId.has(item.id)) {
      out.push(item);
    }
  }
  return out;
}
