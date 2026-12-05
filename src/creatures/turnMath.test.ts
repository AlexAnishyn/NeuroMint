import assert from 'node:assert/strict';
import test from 'node:test';
import { getCreatureHoldSpeech, THEME_CREATURE_POOLS } from './creatureEngine';
import {
  CREATURE_INDIVIDUAL_SPEECH,
  getCreatureMoodTone,
} from './creaturePersonalities';
import {
  computeTurnTransform,
  selectCreatureHoldReaction,
  updateSmoothTurnYaw,
  type HoldReactionStyle,
  type TurnState,
} from './turnMath';

test('updateSmoothTurnYaw smoothly turns from +1 to -1 without snapping or flat-card collapse', () => {
  let state: TurnState = { yaw: 1, targetFacing: 1, turnVel: 0 };
  let minBodyScaleX = Infinity;
  let maxFrontFactor = 0;

  for (let i = 0; i < 60; i++) {
    state = updateSmoothTurnYaw(state, -0.02, 1 / 60);
    const tr = computeTurnTransform(state.yaw);
    minBodyScaleX = Math.min(minBodyScaleX, tr.bodyScaleX);
    maxFrontFactor = Math.max(maxFrontFactor, tr.frontFactor);
  }

  // Must reach left facing cleanly
  assert.ok(state.yaw < -0.9, `expected yaw < -0.9, got ${state.yaw}`);
  // Must pass smoothly through front-facing 3/4 view without collapsing horizontally below 0.66
  assert.ok(minBodyScaleX >= 0.65, `bodyScaleX collapsed to ${minBodyScaleX}`);
  assert.ok(maxFrontFactor > 0.8, `expected frontFactor > 0.8 during turn, got ${maxFrontFactor}`);
});

test('selectCreatureHoldReaction returns varied reactions across consecutive holds', () => {
  const reactions = [1, 2, 3, 4, 5].map((n) => selectCreatureHoldReaction('sea_fish', n));
  const unique = new Set(reactions);
  assert.equal(unique.size, 5);
});

test('THEME_CREATURE_POOLS provides at least 5 distinct themed creatures per UI style', () => {
  const styles = Object.keys(THEME_CREATURE_POOLS) as Array<keyof typeof THEME_CREATURE_POOLS>;
  assert.equal(styles.length, 6);
  for (const style of styles) {
    const pool = THEME_CREATURE_POOLS[style];
    assert.ok(pool.length >= 5, `expected >= 5 creatures for ${style}, got ${pool.length}`);
    const uniqueKinds = new Set(pool.map((c) => c.kind));
    assert.equal(uniqueKinds.size, pool.length, `duplicate creature kind in ${style}`);
  }
  assert.ok(
    THEME_CREATURE_POOLS.organic.some((c) => c.kind === 'pixar_hedgehog'),
    'expected pixar_hedgehog in organic pool'
  );
});

test('every creature across all 6 styles has individualized non-generic reactions in ru/uk/en and theme-authentic moods', () => {
  const styles = Object.keys(THEME_CREATURE_POOLS) as Array<keyof typeof THEME_CREATURE_POOLS>;
  const reactions: HoldReactionStyle[] = ['playful', 'affectionate', 'acrobatic', 'shy', 'sparkle'];
  const langs: Array<'ru' | 'uk' | 'en'> = ['ru', 'uk', 'en'];

  for (const style of styles) {
    for (const creature of THEME_CREATURE_POOLS[style]) {
      assert.ok(
        CREATURE_INDIVIDUAL_SPEECH[creature.kind],
        `missing individualized speech catalog for ${creature.kind}`
      );
      const seenRu = new Set<string>();
      for (const r of reactions) {
        for (const lang of langs) {
          const text = getCreatureHoldSpeech(creature.kind, r, lang, style);
          assert.ok(text.length > 8, `speech too short for ${style}:${creature.kind}:${r}:${lang}`);
          if (lang === 'ru') seenRu.add(text);
        }
      }
      assert.equal(seenRu.size, 5, `expected 5 distinct Russian lines for ${style}:${creature.kind}`);
    }
  }

  // Verify shared creatures adapt to their active theme
  assert.notEqual(
    getCreatureHoldSpeech('disney_owl', 'playful', 'ru', 'minimal'),
    getCreatureHoldSpeech('disney_owl', 'playful', 'ru', 'organic')
  );
  assert.notEqual(
    getCreatureHoldSpeech('pikachu_spark', 'playful', 'ru', 'base'),
    getCreatureHoldSpeech('pikachu_spark', 'playful', 'ru', 'neomorph')
  );

  // Verify Gothic mood profile: strict Wednesday tone + skeleton pup contrast exception
  assert.equal(getCreatureMoodTone('gothic_vampire_bat', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_raven', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_moth', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_black_cat', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_skeleton_pup', 'gothic'), 'gothic_contrast');
});
