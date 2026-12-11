export type HoldReactionStyle =
  | 'playful'
  | 'shy'
  | 'acrobatic'
  | 'affectionate'
  | 'sparkle'
  | 'finance_app'
  | 'balance_react';

export interface TurnState {
  yaw: number; // continuous [-1, 1]: +1 right, 0 front-facing, -1 left
  targetFacing: number; // +1 or -1
  turnVel: number;
}

export interface TurnTransform {
  yaw: number;
  drawDir: 1 | -1;
  /** Volumetric horizontal width factor (never collapses to 0 like a flat card!) */
  bodyScaleX: number;
  /** 0 at full profile (|yaw|=1), 1 at exact front-facing mid-turn (yaw=0) */
  frontFactor: number;
  /** Normalized offset [-1..1] for shifting head/face features across the 3D volume */
  faceShift: number;
  /** Tail/fin depth projection factor */
  tailDepth: number;
}

/**
 * Smooth critically-damped 3D yaw update.
 * Eliminates abrupt left/right mirror snapping when creatures turn around at edges.
 */
export function updateSmoothTurnYaw(
  state: TurnState,
  moveDx: number,
  dt: number,
  threshold = 0.0025
): TurnState {
  let targetFacing = state.targetFacing >= 0 ? 1 : -1;
  if (moveDx > threshold) targetFacing = 1;
  else if (moveDx < -threshold) targetFacing = -1;

  const clampedDt = Math.max(0.001, Math.min(0.05, dt));
  // Spring-damper tuned for a ~0.34s natural 3D turn without overshoot snap
  const omega = 10.5;
  const damping = 1.05;
  const diff = targetFacing - state.yaw;
  const accel = diff * omega * omega - state.turnVel * (2 * damping * omega);
  let nextVel = state.turnVel + accel * clampedDt;
  let nextYaw = state.yaw + nextVel * clampedDt;

  if (nextYaw > 1) {
    nextYaw = 1;
    nextVel = 0;
  } else if (nextYaw < -1) {
    nextYaw = -1;
    nextVel = 0;
  }

  return {
    yaw: nextYaw,
    targetFacing,
    turnVel: nextVel,
  };
}

/**
 * Converts continuous yaw [-1..1] into volumetric 3D pseudo-projection parameters.
 * At yaw=0 (mid-turn), bodyScaleX stays at >= 0.64 so the creature smoothly turns its
 * body/head/limbs through front-facing 3/4 perspective rather than flattening to a line.
 */
export function computeTurnTransform(yaw: number): TurnTransform {
  const clamped = Math.max(-1, Math.min(1, yaw));
  const absYaw = Math.abs(clamped);
  const frontFactor = Math.max(0, 1 - absYaw);
  // Volumetric cos-like compression floor: 0.66 at front view, 1.0 at full profile
  const bodyScaleX = 0.66 + 0.34 * Math.pow(absYaw, 0.85);
  const drawDir: 1 | -1 = clamped >= 0 ? 1 : -1;

  return {
    yaw: clamped,
    drawDir,
    bodyScaleX,
    frontFactor,
    faceShift: clamped,
    tailDepth: -clamped,
  };
}

const ALL_REACTION_STYLES: HoldReactionStyle[] = [
  'playful',
  'finance_app',
  'affectionate',
  'balance_react',
  'acrobatic',
  'shy',
  'sparkle',
];

const CREATURE_REACTION_ORDERS: Record<string, HoldReactionStyle[]> = {
  // Base / Standard
  pixar_fox: ['playful', 'finance_app', 'balance_react', 'acrobatic', 'affectionate', 'shy', 'sparkle'],
  base_corgi: ['playful', 'balance_react', 'affectionate', 'finance_app', 'acrobatic', 'sparkle', 'shy'],
  base_red_panda: ['shy', 'finance_app', 'playful', 'balance_react', 'affectionate', 'sparkle', 'acrobatic'],
  disney_fawn: ['shy', 'balance_react', 'affectionate', 'finance_app', 'playful', 'sparkle', 'acrobatic'],
  pikachu_spark: ['sparkle', 'finance_app', 'balance_react', 'playful', 'acrobatic', 'affectionate', 'shy'],
  base_axolotl: ['affectionate', 'balance_react', 'playful', 'finance_app', 'sparkle', 'shy', 'acrobatic'],
  base_capybara: ['shy', 'balance_react', 'finance_app', 'affectionate', 'playful', 'sparkle', 'acrobatic'],
  base_otter: ['playful', 'affectionate', 'balance_react', 'acrobatic', 'finance_app', 'sparkle', 'shy'],
  base_raccoon: ['playful', 'finance_app', 'acrobatic', 'balance_react', 'shy', 'sparkle', 'affectionate'],
  // Minimal
  pixar_astro_bot: ['sparkle', 'finance_app', 'balance_react', 'acrobatic', 'playful', 'shy', 'affectionate'],
  minimal_origami_crane: ['acrobatic', 'balance_react', 'shy', 'finance_app', 'sparkle', 'playful', 'affectionate'],
  minimal_arctic_fox: ['shy', 'finance_app', 'sparkle', 'balance_react', 'acrobatic', 'playful', 'affectionate'],
  pikachu_cyber: ['sparkle', 'finance_app', 'acrobatic', 'balance_react', 'playful', 'shy', 'affectionate'],
  disney_owl: ['shy', 'finance_app', 'balance_react', 'sparkle', 'acrobatic', 'affectionate', 'playful'],
  minimal_zen_golem: ['finance_app', 'balance_react', 'sparkle', 'shy', 'acrobatic', 'playful', 'affectionate'],
  minimal_snow_leopard: ['acrobatic', 'finance_app', 'balance_react', 'shy', 'sparkle', 'playful', 'affectionate'],
  minimal_prism_bird: ['sparkle', 'acrobatic', 'balance_react', 'finance_app', 'playful', 'shy', 'affectionate'],
  // Liquid Glass
  sea_fish: ['playful', 'balance_react', 'acrobatic', 'finance_app', 'sparkle', 'shy', 'affectionate'],
  sea_seahorse: ['affectionate', 'sparkle', 'balance_react', 'finance_app', 'shy', 'playful', 'acrobatic'],
  sea_turtle: ['shy', 'balance_react', 'affectionate', 'finance_app', 'sparkle', 'playful', 'acrobatic'],
  glass_jellyfish: ['sparkle', 'finance_app', 'shy', 'balance_react', 'acrobatic', 'affectionate', 'playful'],
  sea_squid: ['sparkle', 'balance_react', 'acrobatic', 'finance_app', 'shy', 'playful', 'affectionate'],
  sea_moray: ['shy', 'finance_app', 'playful', 'balance_react', 'affectionate', 'acrobatic', 'sparkle'],
  sea_mermaid: ['affectionate', 'balance_react', 'sparkle', 'finance_app', 'acrobatic', 'playful', 'shy'],
  pixar_cloud_sprite: ['affectionate', 'finance_app', 'balance_react', 'sparkle', 'shy', 'playful', 'acrobatic'],
  // Neomorph
  pixar_chubby_cat: ['affectionate', 'balance_react', 'shy', 'finance_app', 'playful', 'acrobatic', 'sparkle'],
  neo_hamster: ['playful', 'balance_react', 'affectionate', 'shy', 'finance_app', 'sparkle', 'acrobatic'],
  neo_alpaca: ['affectionate', 'shy', 'balance_react', 'finance_app', 'sparkle', 'playful', 'acrobatic'],
  neo_koala: ['shy', 'balance_react', 'affectionate', 'finance_app', 'sparkle', 'playful', 'acrobatic'],
  neo_shiba: ['playful', 'finance_app', 'balance_react', 'shy', 'acrobatic', 'affectionate', 'sparkle'],
  disney_bunny: ['acrobatic', 'balance_react', 'playful', 'finance_app', 'affectionate', 'shy', 'sparkle'],
  neo_plush_bear: ['affectionate', 'balance_react', 'finance_app', 'playful', 'shy', 'sparkle', 'acrobatic'],
  // Organic
  pixar_hedgehog: ['shy', 'balance_react', 'affectionate', 'finance_app', 'playful', 'sparkle', 'acrobatic'],
  organic_bee: ['playful', 'sparkle', 'balance_react', 'acrobatic', 'finance_app', 'affectionate', 'shy'],
  organic_badger: ['shy', 'finance_app', 'balance_react', 'affectionate', 'playful', 'sparkle', 'acrobatic'],
  organic_squirrel: ['playful', 'balance_react', 'acrobatic', 'finance_app', 'sparkle', 'affectionate', 'shy'],
  organic_frog: ['acrobatic', 'finance_app', 'playful', 'balance_react', 'shy', 'sparkle', 'affectionate'],
  pikachu_leaf: ['playful', 'finance_app', 'sparkle', 'balance_react', 'affectionate', 'shy', 'acrobatic'],
  organic_moss_spirit: ['sparkle', 'balance_react', 'finance_app', 'shy', 'affectionate', 'playful', 'acrobatic'],
  // Gothic
  gothic_vampire_lord: ['finance_app', 'balance_react', 'shy', 'sparkle', 'acrobatic', 'playful', 'affectionate'],
  gothic_werewolf: ['acrobatic', 'balance_react', 'finance_app', 'playful', 'sparkle', 'shy', 'affectionate'],
  gothic_gargoyle: ['shy', 'finance_app', 'balance_react', 'acrobatic', 'sparkle', 'playful', 'affectionate'],
  gothic_vampire_bat: ['shy', 'balance_react', 'acrobatic', 'finance_app', 'sparkle', 'playful', 'affectionate'],
  gothic_raven: ['sparkle', 'finance_app', 'balance_react', 'shy', 'playful', 'acrobatic', 'affectionate'],
  gothic_moth: ['shy', 'balance_react', 'sparkle', 'finance_app', 'acrobatic', 'affectionate', 'playful'],
  gothic_skeleton_pup: ['playful', 'balance_react', 'affectionate', 'finance_app', 'acrobatic', 'shy', 'sparkle'],
  gothic_black_cat: ['shy', 'finance_app', 'balance_react', 'playful', 'affectionate', 'sparkle', 'acrobatic'],
  gothic_skeleton_knight: ['finance_app', 'balance_react', 'sparkle', 'acrobatic', 'shy', 'playful', 'affectionate'],
  gothic_lantern_ghost: ['balance_react', 'finance_app', 'shy', 'sparkle', 'acrobatic', 'playful', 'affectionate'],
};

/**
 * Picks a distinct, character-tailored hold reaction that varies both across
 * different creatures and across consecutive hold gestures.
 */
export function selectCreatureHoldReaction(kind: string, holdCount: number): HoldReactionStyle {
  const order = CREATURE_REACTION_ORDERS[kind] || ALL_REACTION_STYLES;
  const idx = Math.abs(holdCount) % order.length;
  return order[idx];
}

export type EyeExpressionStyle =
  | 'normal'
  | 'happy_arc'
  | 'wink_left'
  | 'star_glint'
  | 'shy_avert'
  | 'fierce_glare'
  | 'smug_raised'
  | 'coin_glint';

export type MouthExpressionStyle =
  | 'neutral'
  | 'happy_open'
  | 'sweet_smile'
  | 'shy_wavy'
  | 'fierce_grin'
  | 'smirk_side'
  | 'wow_o'
  | 'smug_fang';

export type BrowExpressionStyle =
  | 'none'
  | 'raised_one'
  | 'soft_up'
  | 'worried'
  | 'fierce_v'
  | 'arch_proud'
  | 'surprised_high'
  | 'focused';

export interface FacialExpressionPreset {
  eyeStyle: EyeExpressionStyle;
  mouthStyle: MouthExpressionStyle;
  browStyle: BrowExpressionStyle;
  blushBoost: number;
}

/**
 * Maps each of the 7 hold reactions + creature mood tone to a visually unmistakable
 * facial expression (eyes + brows + mouth + blush) so no creature ever repeats a frozen face.
 */
export function getCreatureFacialExpression(
  reaction: HoldReactionStyle | null,
  hold: number,
  moodTone: string = 'base'
): FacialExpressionPreset {
  if (!reaction || hold <= 0.2) {
    return {
      eyeStyle: 'normal',
      mouthStyle: 'neutral',
      browStyle: 'none',
      blushBoost: 0,
    };
  }

  if (moodTone === 'gothic_strict') {
    switch (reaction) {
      case 'playful':
        return { eyeStyle: 'smug_raised', mouthStyle: 'smirk_side', browStyle: 'raised_one', blushBoost: 0.05 };
      case 'affectionate':
        return { eyeStyle: 'happy_arc', mouthStyle: 'sweet_smile', browStyle: 'soft_up', blushBoost: 0.28 };
      case 'shy':
        return { eyeStyle: 'shy_avert', mouthStyle: 'shy_wavy', browStyle: 'worried', blushBoost: 0.42 };
      case 'acrobatic':
        return { eyeStyle: 'fierce_glare', mouthStyle: 'fierce_grin', browStyle: 'fierce_v', blushBoost: 0 };
      case 'sparkle':
        return { eyeStyle: 'star_glint', mouthStyle: 'smug_fang', browStyle: 'arch_proud', blushBoost: 0.08 };
      case 'finance_app':
        return { eyeStyle: 'wink_left', mouthStyle: 'neutral', browStyle: 'focused', blushBoost: 0 };
      case 'balance_react':
        return { eyeStyle: 'coin_glint', mouthStyle: 'wow_o', browStyle: 'surprised_high', blushBoost: 0.14 };
    }
  }

  switch (reaction) {
    case 'playful':
      return { eyeStyle: 'wink_left', mouthStyle: 'happy_open', browStyle: 'raised_one', blushBoost: 0.18 };
    case 'affectionate':
      return { eyeStyle: 'happy_arc', mouthStyle: 'sweet_smile', browStyle: 'soft_up', blushBoost: 0.36 };
    case 'shy':
      return { eyeStyle: 'shy_avert', mouthStyle: 'shy_wavy', browStyle: 'worried', blushBoost: 0.45 };
    case 'acrobatic':
      return { eyeStyle: 'fierce_glare', mouthStyle: 'fierce_grin', browStyle: 'fierce_v', blushBoost: 0.1 };
    case 'sparkle':
      return { eyeStyle: 'star_glint', mouthStyle: 'wow_o', browStyle: 'arch_proud', blushBoost: 0.2 };
    case 'finance_app':
      return { eyeStyle: 'smug_raised', mouthStyle: 'smirk_side', browStyle: 'focused', blushBoost: 0.08 };
    case 'balance_react':
      return { eyeStyle: 'coin_glint', mouthStyle: 'smug_fang', browStyle: 'surprised_high', blushBoost: 0.24 };
  }
}
