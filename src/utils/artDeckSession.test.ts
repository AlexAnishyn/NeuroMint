import test from 'node:test';
import assert from 'node:assert/strict';
import { getDeckForUiStyle, type ArtPlateKey } from './artSceneModel';
import {
  advanceArtDeckSession,
  createInitialArtDeckSession,
  reshuffleRemainingOnTabReturn,
} from './artDeckSession';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('every new app launch starts on a DIFFERENT default picture than the previous launch', () => {
  const deckPlates = getDeckForUiStyle('base').map((e) => e.plateKey);
  const rng = makeSeededRng(42);
  let lastLaunchPlate: ArtPlateKey | null = null;

  for (let launch = 0; launch < 25; launch += 1) {
    // Also test worst-case constant RNG returning 0 every time
    const effectiveRng = launch % 3 === 0 ? () => 0 : rng;
    const session = createInitialArtDeckSession(deckPlates, lastLaunchPlate, effectiveRng);
    if (lastLaunchPlate !== null) {
      assert.notEqual(
        session.currentPlateKey,
        lastLaunchPlate,
        `Launch #${launch} repeated previous launch plate "${lastLaunchPlate}"`
      );
    }
    assert.equal(session.seenInCycle.length, 1);
    assert.equal(session.remainingQueue.length, deckPlates.length - 1);
    lastLaunchPlate = session.currentPlateKey;
  }
});

test('full session exhausts ALL plates with ZERO repeats before starting a fresh distinct random cycle', () => {
  const deckPlates = getDeckForUiStyle('gothic').map((e) => e.plateKey);
  const rng = makeSeededRng(1337);
  let state = createInitialArtDeckSession(deckPlates, null, rng);

  // Cycle 0: view all 25 plates
  const cycle0Order: ArtPlateKey[] = [state.currentPlateKey];
  for (let i = 1; i < deckPlates.length; i += 1) {
    state = advanceArtDeckSession(state, deckPlates, rng);
    assert.equal(
      cycle0Order.includes(state.currentPlateKey),
      false,
      `Duplicate plate "${state.currentPlateKey}" appeared at step ${i} in cycle 0!`
    );
    cycle0Order.push(state.currentPlateKey);
  }
  assert.equal(cycle0Order.length, deckPlates.length);
  assert.equal(new Set(cycle0Order).size, deckPlates.length);
  assert.equal(state.cycle, 0);
  assert.equal(state.remainingQueue.length, 0);

  // Transition into Cycle 1: must NOT repeat last plate of Cycle 0 back-to-back, and must visit all 25 plates in a new random order
  const lastOfCycle0 = state.currentPlateKey;
  state = advanceArtDeckSession(state, deckPlates, rng);
  assert.equal(state.cycle, 1);
  assert.notEqual(state.currentPlateKey, lastOfCycle0, 'Cycle boundary repeated last plate back-to-back!');

  const cycle1Order: ArtPlateKey[] = [state.currentPlateKey];
  for (let i = 1; i < deckPlates.length; i += 1) {
    state = advanceArtDeckSession(state, deckPlates, rng);
    assert.equal(
      cycle1Order.includes(state.currentPlateKey),
      false,
      `Duplicate plate "${state.currentPlateKey}" appeared at step ${i} in cycle 1!`
    );
    cycle1Order.push(state.currentPlateKey);
  }
  assert.equal(new Set(cycle1Order).size, deckPlates.length);
  assert.notDeepEqual(cycle1Order, cycle0Order, 'Cycle 1 must use a fresh random order different from Cycle 0');
});

test('returning from another tab reshuffles ONLY unseen remaining plates without ever repeating viewed pictures', () => {
  const deckPlates = getDeckForUiStyle('base').map((e) => e.plateKey);
  const rng = makeSeededRng(999);
  let state = createInitialArtDeckSession(deckPlates, null, rng, 1);

  const viewed: ArtPlateKey[] = [state.currentPlateKey];

  // View 5 pictures first
  for (let i = 0; i < 4; i += 1) {
    state = advanceArtDeckSession(state, deckPlates, rng);
    viewed.push(state.currentPlateKey);
  }
  assert.equal(viewed.length, 5);

  // Return from another tab (visit 2) -> remaining queue order MUST change, seen pictures MUST stay excluded!
  const beforeReturnQueue = [...state.remainingQueue];
  state = reshuffleRemainingOnTabReturn(state, 2, rng);
  assert.equal(state.visitCount, 2);
  assert.notDeepEqual(
    state.remainingQueue,
    beforeReturnQueue,
    'Remaining regeneration order must change when returning from another tab'
  );
  // None of the already-viewed pictures may appear in remainingQueue
  viewed.forEach((seenPlate) => {
    assert.equal(
      state.remainingQueue.includes(seenPlate),
      false,
      `Already-viewed plate "${seenPlate}" leaked back into remainingQueue after tab switch!`
    );
  });

  // Switch tabs again mid-cycle (visit 3) and finish all remaining plates -> STILL 0 duplicates across entire 25-plate cycle!
  let visit = 2;
  while (state.remainingQueue.length > 0) {
    state = advanceArtDeckSession(state, deckPlates, rng);
    assert.equal(
      viewed.includes(state.currentPlateKey),
      false,
      `Duplicate plate "${state.currentPlateKey}" shown after tab-return reshuffles!`
    );
    viewed.push(state.currentPlateKey);

    if (state.remainingQueue.length >= 2 && viewed.length % 4 === 0) {
      visit += 1;
      const prevQ = [...state.remainingQueue];
      state = reshuffleRemainingOnTabReturn(state, visit, rng);
      assert.notDeepEqual(state.remainingQueue, prevQ);
    }
  }

  assert.equal(viewed.length, deckPlates.length);
  assert.equal(new Set(viewed).size, deckPlates.length);
});
