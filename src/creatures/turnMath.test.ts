import assert from 'node:assert/strict';
import test from 'node:test';
import { getCreatureHoldSpeech, THEME_CREATURE_POOLS } from './creatureEngine';
import {
  CREATURE_INDIVIDUAL_SPEECH,
  getCreatureMoodTone,
} from './creaturePersonalities';
import {
  computeTurnTransform,
  getCreatureFacialExpression,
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

test('selectCreatureHoldReaction returns all 7 varied reactions across consecutive holds', () => {
  const reactions = [1, 2, 3, 4, 5, 6, 7].map((n) => selectCreatureHoldReaction('sea_fish', n));
  const unique = new Set(reactions);
  assert.equal(unique.size, 7);
  assert.ok(unique.has('finance_app'));
  assert.ok(unique.has('balance_react'));
});

test('THEME_CREATURE_POOLS provides expanded themed creatures and non-animal entities per UI style', () => {
  const styles = Object.keys(THEME_CREATURE_POOLS) as Array<keyof typeof THEME_CREATURE_POOLS>;
  assert.equal(styles.length, 6);
  for (const style of styles) {
    const pool = THEME_CREATURE_POOLS[style];
    assert.ok(pool.length >= 8, `expected >= 8 creatures for ${style}, got ${pool.length}`);
    const uniqueKinds = new Set(pool.map((c) => c.kind));
    assert.equal(uniqueKinds.size, pool.length, `duplicate creature kind in ${style}`);
  }
  assert.ok(
    THEME_CREATURE_POOLS.gothic.some((c) => c.kind === 'gothic_skeleton_knight'),
    'expected gothic_skeleton_knight in gothic pool'
  );
  assert.ok(
    THEME_CREATURE_POOLS.gothic.some((c) => c.kind === 'gothic_vampire_lord'),
    'expected gothic_vampire_lord in gothic pool'
  );
  assert.ok(
    THEME_CREATURE_POOLS.gothic.some((c) => c.kind === 'gothic_werewolf'),
    'expected gothic_werewolf in gothic pool'
  );
  assert.ok(
    THEME_CREATURE_POOLS.gothic.some((c) => c.kind === 'gothic_gargoyle'),
    'expected gothic_gargoyle in gothic pool'
  );
  assert.ok(
    THEME_CREATURE_POOLS.gothic.some((c) => c.kind === 'gothic_lantern_ghost'),
    'expected gothic_lantern_ghost in gothic pool'
  );
  assert.ok(
    THEME_CREATURE_POOLS.glass.some((c) => c.kind === 'sea_seahorse'),
    'expected sea_seahorse in glass pool'
  );
  assert.ok(
    THEME_CREATURE_POOLS.glass.some((c) => c.kind === 'sea_turtle'),
    'expected sea_turtle in glass pool'
  );
  assert.ok(
    THEME_CREATURE_POOLS.organic.some((c) => c.kind === 'organic_bee'),
    'expected organic_bee in organic pool'
  );
  assert.ok(
    THEME_CREATURE_POOLS.organic.some((c) => c.kind === 'organic_moss_spirit'),
    'expected organic_moss_spirit in organic pool'
  );
});

test('every creature across all 6 styles has individualized non-generic reactions including finance_app and balance_react', () => {
  const styles = Object.keys(THEME_CREATURE_POOLS) as Array<keyof typeof THEME_CREATURE_POOLS>;
  const baseReactions: HoldReactionStyle[] = ['playful', 'affectionate', 'acrobatic', 'shy', 'sparkle'];
  const langs: Array<'ru' | 'uk' | 'en'> = ['ru', 'uk', 'en'];

  for (const style of styles) {
    for (const creature of THEME_CREATURE_POOLS[style]) {
      assert.ok(
        CREATURE_INDIVIDUAL_SPEECH[creature.kind],
        `missing individualized speech catalog for ${creature.kind}`
      );
      const seenRu = new Set<string>();
      for (const r of baseReactions) {
        for (const lang of langs) {
          const text = getCreatureHoldSpeech(creature.kind, r, lang, style);
          assert.ok(text.length > 8, `speech too short for ${style}:${creature.kind}:${r}:${lang}`);
          if (lang === 'ru') seenRu.add(text);
        }
      }
      assert.equal(seenRu.size, 5, `expected 5 distinct Russian base lines for ${style}:${creature.kind}`);

      // Verify finance_app and balance_react (positive vs low/negative) across all 3 languages
      for (const lang of langs) {
        const finText = getCreatureHoldSpeech(creature.kind, 'finance_app', lang, style, 5000);
        const richText = getCreatureHoldSpeech(creature.kind, 'balance_react', lang, style, 25000);
        const lowText = getCreatureHoldSpeech(creature.kind, 'balance_react', lang, style, 0);
        const negText = getCreatureHoldSpeech(creature.kind, 'balance_react', lang, style, -500);
        assert.ok(finText.length > 8);
        assert.ok(richText.length > 8);
        assert.ok(lowText.length > 8);
        assert.equal(lowText, negText);
        assert.notEqual(richText, lowText, `balance_react should differ for rich vs low balance (${creature.kind})`);
      }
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
  assert.equal(getCreatureMoodTone('gothic_skeleton_knight', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_vampire_lord', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_werewolf', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_gargoyle', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_lantern_ghost', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_vampire_bat', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_raven', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_moth', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_black_cat', 'gothic'), 'gothic_strict');
  assert.equal(getCreatureMoodTone('gothic_skeleton_pup', 'gothic'), 'gothic_contrast');
});

test('getCreatureFacialExpression returns distinct eyes, brows, and mouths across all 7 hold reactions for both gothic_strict and standard creatures', () => {
  const reactions: HoldReactionStyle[] = [
    'playful',
    'affectionate',
    'shy',
    'acrobatic',
    'sparkle',
    'finance_app',
    'balance_react',
  ];

  for (const tone of ['gothic_strict', 'base'] as const) {
    const eyes = new Set<string>();
    const brows = new Set<string>();
    const signatures = new Set<string>();

    for (const reaction of reactions) {
      const expr = getCreatureFacialExpression(reaction, 1, tone);
      eyes.add(expr.eyeStyle);
      brows.add(expr.browStyle);
      signatures.add(`${expr.eyeStyle}|${expr.mouthStyle}|${expr.browStyle}`);
    }

    assert.equal(eyes.size, 7, `expected 7 unique eye styles for ${tone}, got ${[...eyes].join(', ')}`);
    assert.equal(brows.size, 7, `expected 7 unique brow styles for ${tone}, got ${[...brows].join(', ')}`);
    assert.equal(signatures.size, 7, `expected 7 unique expression signatures for ${tone}`);

    // Resting state (hold = 0) should return neutral/default baseline
    const rest = getCreatureFacialExpression('playful', 0, tone);
    assert.equal(rest.mouthStyle, 'neutral');
  }
});
