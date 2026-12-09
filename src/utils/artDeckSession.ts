import type { UiStyle } from '../types';
import { getDeckForUiStyle, type ArtPlateKey } from './artSceneModel';

export interface ArtDeckSessionState {
  currentPlateKey: ArtPlateKey;
  seenInCycle: ArtPlateKey[];
  remainingQueue: ArtPlateKey[];
  cycle: number;
  stepCount: number;
  visitCount: number;
}

const LAST_LAUNCH_PLATE_STORAGE_KEY = 'neuromint_art_last_launch_plate_v8';

function arraysEqual<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function fisherYatesShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Shuffles `items` using Fisher-Yates and, when `items.length >= 2` and `previousOrder`
 * is provided, guarantees the returned permutation is strictly different from `previousOrder`.
 */
export function shuffleDistinctOrder<T>(
  items: readonly T[],
  rng: () => number = Math.random,
  previousOrder?: readonly T[]
): T[] {
  if (items.length <= 1) return [...items];

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = fisherYatesShuffle(items, rng);
    if (!previousOrder || !arraysEqual(candidate, previousOrder)) {
      return candidate;
    }
  }

  // Fallback deterministic swap if RNG yielded identical order repeatedly
  const fallback = fisherYatesShuffle(items, rng);
  if (previousOrder && arraysEqual(fallback, previousOrder)) {
    const tmp = fallback[0];
    fallback[0] = fallback[1];
    fallback[1] = tmp;
  }
  return fallback;
}

/**
 * Creates a brand-new randomized session deck for an app launch.
 * Guarantees that the opening picture is different from `lastLaunchPlate` (when >= 2 plates exist).
 */
export function createInitialArtDeckSession(
  deckPlates: readonly ArtPlateKey[],
  lastLaunchPlate: ArtPlateKey | null,
  rng: () => number = Math.random,
  initialVisitCount = 1
): ArtDeckSessionState {
  const shuffled = fisherYatesShuffle(deckPlates, rng);
  if (shuffled.length >= 2 && lastLaunchPlate && shuffled[0] === lastLaunchPlate) {
    const swapIdx = 1 + Math.floor(rng() * (shuffled.length - 1));
    const tmp = shuffled[0];
    shuffled[0] = shuffled[swapIdx];
    shuffled[swapIdx] = tmp;
  }

  const first = shuffled[0];
  return {
    currentPlateKey: first,
    seenInCycle: [first],
    remainingQueue: shuffled.slice(1),
    cycle: 0,
    stepCount: 0,
    visitCount: initialVisitCount,
  };
}

/**
 * Advances to the next picture without EVER repeating a plate already seen in the current cycle.
 * Once all plates in `deckPlates` have been viewed, starts a brand-new cycle with a fresh random
 * permutation whose first item is guaranteed different from the just-viewed `currentPlateKey`.
 */
export function advanceArtDeckSession(
  state: ArtDeckSessionState,
  deckPlates: readonly ArtPlateKey[],
  rng: () => number = Math.random
): ArtDeckSessionState {
  if (state.remainingQueue.length > 0) {
    const [nextPlate, ...rest] = state.remainingQueue;
    return {
      ...state,
      currentPlateKey: nextPlate,
      seenInCycle: [...state.seenInCycle, nextPlate],
      remainingQueue: rest,
      stepCount: state.stepCount + 1,
    };
  }

  // Full deck exhausted — start a new non-repeating cycle with a fresh random order
  const freshOrder = shuffleDistinctOrder(deckPlates, rng, state.seenInCycle);
  if (freshOrder.length >= 2 && freshOrder[0] === state.currentPlateKey) {
    const swapIdx = 1 + Math.floor(rng() * (freshOrder.length - 1));
    const tmp = freshOrder[0];
    freshOrder[0] = freshOrder[swapIdx];
    freshOrder[swapIdx] = tmp;
  }

  const nextPlate = freshOrder[0];
  return {
    currentPlateKey: nextPlate,
    seenInCycle: [nextPlate],
    remainingQueue: freshOrder.slice(1),
    cycle: state.cycle + 1,
    stepCount: state.stepCount + 1,
    visitCount: state.visitCount,
  };
}

/**
 * Reshuffles ONLY the unseen `remainingQueue` when the user returns to the Pictures tab from another tab.
 * - Preserves `currentPlateKey` and `seenInCycle` so previously viewed plates NEVER repeat early.
 * - Guarantees a new regeneration order whenever >= 2 unseen plates remain.
 */
export function reshuffleRemainingOnTabReturn(
  state: ArtDeckSessionState,
  newVisitCount: number,
  rng: () => number = Math.random
): ArtDeckSessionState {
  if (newVisitCount <= state.visitCount) {
    return state;
  }
  const nextRemaining =
    state.remainingQueue.length >= 2
      ? shuffleDistinctOrder(state.remainingQueue, rng, state.remainingQueue)
      : [...state.remainingQueue];

  return {
    ...state,
    remainingQueue: nextRemaining,
    visitCount: newVisitCount,
  };
}

// ---- In-memory session store (survives switching tabs, resets fresh on every app launch) ----

const sessionByUiStyle: Partial<Record<UiStyle, ArtDeckSessionState>> = {};

function readLastLaunchMap(): Partial<Record<UiStyle, ArtPlateKey>> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(LAST_LAUNCH_PLATE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<Record<UiStyle, ArtPlateKey>>) : {};
  } catch {
    return {};
  }
}

function writeLastLaunchPlate(uiStyle: UiStyle, plateKey: ArtPlateKey): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const prev = readLastLaunchMap();
    window.localStorage.setItem(
      LAST_LAUNCH_PLATE_STORAGE_KEY,
      JSON.stringify({ ...prev, [uiStyle]: plateKey })
    );
  } catch {
    // ignore storage failures
  }
}

export function getOrInitArtDeckSession(uiStyle: UiStyle, visitCount: number): ArtDeckSessionState {
  const existing = sessionByUiStyle[uiStyle];
  if (existing) {
    if (visitCount > existing.visitCount) {
      const reshuffled = reshuffleRemainingOnTabReturn(existing, visitCount);
      sessionByUiStyle[uiStyle] = reshuffled;
      return reshuffled;
    }
    return existing;
  }

  const deckPlates = getDeckForUiStyle(uiStyle).map((entry) => entry.plateKey);
  const lastLaunchPlate = readLastLaunchMap()[uiStyle] ?? null;
  const created = createInitialArtDeckSession(deckPlates, lastLaunchPlate, Math.random, Math.max(1, visitCount));
  sessionByUiStyle[uiStyle] = created;
  writeLastLaunchPlate(uiStyle, created.currentPlateKey);
  return created;
}

export function stepArtDeckSession(uiStyle: UiStyle, visitCount: number): ArtDeckSessionState {
  const current = getOrInitArtDeckSession(uiStyle, visitCount);
  const deckPlates = getDeckForUiStyle(uiStyle).map((entry) => entry.plateKey);
  const advanced = advanceArtDeckSession(current, deckPlates, Math.random);
  sessionByUiStyle[uiStyle] = advanced;
  return advanced;
}

export function resetInMemoryArtDeckSessionsForTests(): void {
  (Object.keys(sessionByUiStyle) as UiStyle[]).forEach((k) => {
    delete sessionByUiStyle[k];
  });
}
