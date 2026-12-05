import type { LangCode, UiStyle } from '../types';
import {
  getCreatureMoodTone,
  resolveCreatureSpeech,
  type CreatureMoodTone,
} from './creaturePersonalities';
import { drawHabitatBackground } from './habitats';
import { drawLandOrAirCreature } from './landCreatures';
import {
  drawArtisticSeaFish,
  drawArtisticSeaJellyfish,
  drawArtisticSeaMermaid,
  drawArtisticSeaMoray,
  drawArtisticSeaSquid,
} from './seaRenderer';
import {
  computeTurnTransform,
  selectCreatureHoldReaction,
  updateSmoothTurnYaw,
  type HoldReactionStyle,
  type TurnState,
} from './turnMath';

export interface CreatureSpec {
  artStyle: 'pixar' | 'disney' | 'pikachu';
  kind: string;
  env: string;
  loc: 'ground' | 'air' | 'water';
  speed: number;
  hasWings: boolean;
  wingStyle: 'bat' | 'feather' | 'jet' | 'pixie' | 'origami' | 'moth' | null;
  temperament: string;
  pattern: string;
  bulk: number;
}

export const THEME_CREATURE_POOLS: Record<UiStyle, CreatureSpec[]> = {
  base: [
    { artStyle: 'pixar', kind: 'pixar_fox', env: 'autumn_forest', loc: 'ground', speed: 1.65, hasWings: false, wingStyle: null, temperament: 'twitchy', pattern: 'zigzag_dash', bulk: 1.04 },
    { artStyle: 'pixar', kind: 'base_corgi', env: 'sunny_park', loc: 'ground', speed: 1.55, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'playful_trot', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'base_red_panda', env: 'bamboo_grove', loc: 'ground', speed: 1.3, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'bamboo_stroll', bulk: 1.06 },
    { artStyle: 'disney', kind: 'disney_fawn', env: 'enchanted_glade', loc: 'ground', speed: 1.15, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'graceful_leap', bulk: 1.08 },
    { artStyle: 'pikachu', kind: 'pikachu_spark', env: 'thunder_meadow', loc: 'ground', speed: 1.85, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'electric_hop', bulk: 1.0 },
  ],
  minimal: [
    { artStyle: 'pixar', kind: 'pixar_astro_bot', env: 'orbital_station', loc: 'air', speed: 1.4, hasWings: true, wingStyle: 'jet', temperament: 'glide', pattern: 'orbital_hover', bulk: 1.02 },
    { artStyle: 'disney', kind: 'minimal_origami_crane', env: 'minimal_dawn', loc: 'air', speed: 1.25, hasWings: true, wingStyle: 'origami', temperament: 'glide', pattern: 'paper_glide', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'minimal_arctic_fox', env: 'aurora_tundra', loc: 'ground', speed: 1.5, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'snow_dash', bulk: 1.04 },
    { artStyle: 'pikachu', kind: 'pikachu_cyber', env: 'neon_grid', loc: 'ground', speed: 1.7, hasWings: false, wingStyle: null, temperament: 'twitchy', pattern: 'step_scan', bulk: 1.0 },
    { artStyle: 'disney', kind: 'disney_owl', env: 'moonlit_forest', loc: 'air', speed: 1.25, hasWings: true, wingStyle: 'feather', temperament: 'glide', pattern: 'figure_eight', bulk: 1.06 },
  ],
  glass: [
    { artStyle: 'disney', kind: 'sea_fish', env: 'coral_lagoon', loc: 'water', speed: 1.2, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'swim', bulk: 1.05 },
    { artStyle: 'disney', kind: 'glass_jellyfish', env: 'coral_lagoon', loc: 'water', speed: 0.9, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'pulse_drift', bulk: 1.08 },
    { artStyle: 'disney', kind: 'sea_squid', env: 'coral_lagoon', loc: 'water', speed: 1.05, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'jet', bulk: 1.05 },
    { artStyle: 'disney', kind: 'sea_moray', env: 'coral_lagoon', loc: 'water', speed: 0.95, hasWings: false, wingStyle: null, temperament: 'glide', pattern: 'slither', bulk: 1.04 },
    { artStyle: 'disney', kind: 'sea_mermaid', env: 'coral_lagoon', loc: 'water', speed: 1.1, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'swim', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'pixar_cloud_sprite', env: 'sky_sanctuary', loc: 'air', speed: 1.35, hasWings: true, wingStyle: 'pixie', temperament: 'calm', pattern: 'float_bob', bulk: 1.06 },
  ],
  neomorph: [
    { artStyle: 'pixar', kind: 'pixar_chubby_cat', env: 'cozy_roof', loc: 'ground', speed: 0.95, hasWings: false, wingStyle: null, temperament: 'lazy', pattern: 'lazy_roll', bulk: 1.14 },
    { artStyle: 'pixar', kind: 'neo_koala', env: 'eucalyptus_mist', loc: 'ground', speed: 0.85, hasWings: false, wingStyle: null, temperament: 'lazy', pattern: 'cozy_waddle', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'neo_shiba', env: 'sunny_park', loc: 'ground', speed: 1.5, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'happy_trot', bulk: 1.06 },
    { artStyle: 'disney', kind: 'disney_bunny', env: 'enchanted_glade', loc: 'ground', speed: 1.65, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'high_bounce', bulk: 1.02 },
    { artStyle: 'pikachu', kind: 'pikachu_spark', env: 'thunder_meadow', loc: 'ground', speed: 1.8, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'electric_hop', bulk: 1.0 },
  ],
  organic: [
    { artStyle: 'disney', kind: 'disney_owl', env: 'moonlit_forest', loc: 'air', speed: 1.25, hasWings: true, wingStyle: 'feather', temperament: 'glide', pattern: 'figure_eight', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'pixar_hedgehog', env: 'autumn_forest', loc: 'ground', speed: 1.05, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'scurry_pause', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'organic_squirrel', env: 'autumn_forest', loc: 'ground', speed: 1.55, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'acorn_scurry', bulk: 1.05 },
    { artStyle: 'disney', kind: 'organic_frog', env: 'lily_pond', loc: 'ground', speed: 1.35, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'lily_hop', bulk: 1.05 },
    { artStyle: 'pikachu', kind: 'pikachu_leaf', env: 'enchanted_glade', loc: 'ground', speed: 1.35, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'leaf_swirl', bulk: 1.0 },
  ],
  gothic: [
    { artStyle: 'disney', kind: 'gothic_vampire_bat', env: 'crystal_cave', loc: 'air', speed: 1.85, hasWings: true, wingStyle: 'bat', temperament: 'twitchy', pattern: 'swoop_dive', bulk: 1.05 },
    { artStyle: 'disney', kind: 'gothic_raven', env: 'gothic_spire', loc: 'air', speed: 1.4, hasWings: true, wingStyle: 'feather', temperament: 'glide', pattern: 'spire_glide', bulk: 1.06 },
    { artStyle: 'disney', kind: 'gothic_moth', env: 'moonlit_forest', loc: 'air', speed: 1.3, hasWings: true, wingStyle: 'moth', temperament: 'glide', pattern: 'lunar_flutter', bulk: 1.05 },
    { artStyle: 'pixar', kind: 'gothic_skeleton_pup', env: 'moonlit_forest', loc: 'ground', speed: 1.45, hasWings: false, wingStyle: null, temperament: 'twitchy', pattern: 'rattle_trot', bulk: 1.02 },
    { artStyle: 'disney', kind: 'gothic_black_cat', env: 'gothic_spire', loc: 'ground', speed: 1.25, hasWings: false, wingStyle: null, temperament: 'prowl', pattern: 'prowl_stalk', bulk: 1.04 },
  ],
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
  kind: 'dot' | 'heart' | 'leaf' | 'drop' | 'pixel' | 'star' | 'bubble' | 'spark' | 'ring';
}

interface PoseState {
  earPerk: number;
  tailWag: number;
  playBow: number;
  curl: number;
  earFlop: number;
  sniff: number;
  stretch: number;
  squint: number;
  reach: number;
  headTurn: number;
  flapMul: number;
  bodyTilt: number;
  scanner: number;
  gait: number;
  fx: Particle['kind'] | null;
  fxEvery: number;
  fxColor: string;
  cyBias: number;
  xGain: number;
  follow: number;
}

export interface CreatureRuntime {
  poolIdx: number;
  holdCount: number;
  isHolding: boolean;
  holdIntensity: number;
  holdReaction: HoldReactionStyle;
  holdStarted: number;
  holdAnchorX: number;
  holdAnchorY: number;
  pointerX: number;
  pointerY: number;
  curX: number;
  curY: number;
  jumpOffsetY: number;
  squatFactor: number;
  spinAngle: number;
  turn: TurnState;
  started: number;
  lastNow: number;
  fxAcc: number;
  happyAcc: number;
  spinKey: string | null;
  particles: Particle[];
  pose: PoseState;
}

export function createCreatureRuntime(): CreatureRuntime {
  return {
    poolIdx: 0,
    holdCount: 0,
    isHolding: false,
    holdIntensity: 0,
    holdReaction: 'playful',
    holdStarted: 0,
    holdAnchorX: 0,
    holdAnchorY: 0,
    pointerX: 0,
    pointerY: 0,
    curX: 0,
    curY: 0,
    jumpOffsetY: 0,
    squatFactor: 0,
    spinAngle: 0,
    turn: { yaw: 1, targetFacing: 1, turnVel: 0 },
    started: performance.now(),
    lastNow: performance.now(),
    fxAcc: 0,
    happyAcc: 0,
    spinKey: null,
    particles: [],
    pose: emptyPose(),
  };
}

function emptyPose(): PoseState {
  return {
    earPerk: 0,
    tailWag: 1,
    playBow: 0,
    curl: 0,
    earFlop: 0.15,
    sniff: 0,
    stretch: 0,
    squint: 0,
    reach: 0,
    headTurn: 0,
    flapMul: 1,
    bodyTilt: 0,
    scanner: 0,
    gait: 1,
    fx: null,
    fxEvery: 0.35,
    fxColor: '#ffffff',
    cyBias: 0,
    xGain: 0.3,
    follow: 0.38,
  };
}

export function getActiveCreatureSpec(style: UiStyle, poolIdx: number): CreatureSpec {
  const pool = THEME_CREATURE_POOLS[style] || THEME_CREATURE_POOLS.base;
  return pool[Math.abs(poolIdx) % pool.length];
}

export function getCreatureHoldSpeech(
  kind: string,
  style: HoldReactionStyle,
  lang: LangCode,
  uiStyle?: UiStyle
): string {
  return resolveCreatureSpeech(kind, style, lang, uiStyle);
}

function spawnFx(runtime: CreatureRuntime, x: number, y: number, kind: Particle['kind'], color: string, count = 1): void {
  for (let i = 0; i < count; i++) {
    runtime.particles.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * (kind === 'bubble' || kind === 'ring' ? 18 : 54),
      vy: kind === 'bubble' || kind === 'ring' ? -(20 + Math.random() * 26) : -(16 + Math.random() * 48),
      life: 1,
      size: kind === 'ring' ? 4.2 + Math.random() * 2.4 : 2.4 + Math.random() * 3.1,
      color,
      kind,
    });
  }
  if (runtime.particles.length > 52) {
    runtime.particles.splice(0, runtime.particles.length - 52);
  }
}

function paintParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, p.life);
  ctx.fillStyle = p.color;
  ctx.strokeStyle = p.color;
  if (p.kind === 'heart') {
    ctx.font = `900 ${Math.round(p.size * 3.6)}px Inter, sans-serif`;
    ctx.fillText('♥', p.x, p.y);
  } else if (p.kind === 'leaf') {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.life * 4);
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size * 1.5, p.size * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'drop') {
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - p.size * 1.5);
    ctx.quadraticCurveTo(p.x + p.size, p.y, p.x, p.y + p.size);
    ctx.quadraticCurveTo(p.x - p.size, p.y, p.x, p.y - p.size * 1.5);
    ctx.fill();
  } else if (p.kind === 'pixel') {
    const s = Math.max(2, p.size);
    ctx.fillRect(p.x, p.y, s, s);
  } else if (p.kind === 'star') {
    ctx.font = `900 ${Math.round(p.size * 3.2)}px Inter, sans-serif`;
    ctx.fillText('✦', p.x, p.y);
  } else if (p.kind === 'bubble') {
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.stroke();
  } else if (p.kind === 'ring') {
    ctx.lineWidth = 1.6;
    const expanded = p.size * (1 + (1 - p.life) * 1.4);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, expanded, expanded * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (p.kind === 'spark') {
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x - p.size * 1.4, p.y);
    ctx.lineTo(p.x + p.size * 1.4, p.y);
    ctx.moveTo(p.x, p.y - p.size * 1.6);
    ctx.lineTo(p.x, p.y + p.size * 1.2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function computeMotion(
  spec: CreatureSpec,
  runtime: CreatureRuntime,
  t: number,
  h: number,
  moodTone: CreatureMoodTone
): { nx: number; ny: number; lift: number; squat: number; spinTrigger: boolean; pose: PoseState } {
  const k = spec.kind;
  const pose = emptyPose();
  const holding = runtime.isHolding;
  const px = runtime.pointerX;
  const py = runtime.pointerY;
  const holdAge = holding ? (performance.now() - runtime.holdStarted) / 1000 : 0;
  let nx = 0;
  let ny = 0;
  let lift = 0;
  let squat = 0;
  let spinTrigger = false;

  if (!holding) {
    if (spec.loc === 'water') {
      const swim =
        k === 'glass_jellyfish'
          ? 0.56
          : k === 'sea_squid'
            ? 0.68
            : k === 'sea_moray'
              ? 0.8
              : k === 'sea_mermaid'
                ? 0.74
                : 0.96;
      nx = Math.sin(t * swim) * (k === 'sea_moray' ? 0.62 : 0.82);
      ny = Math.sin(t * swim * 1.65) * (k === 'sea_fish' ? 0.28 : 0.42);
      pose.bodyTilt = Math.cos(t * swim) * (k === 'glass_jellyfish' ? 0.1 : k === 'sea_mermaid' ? 0.14 : 0.22);
      pose.gait = 0;
      pose.follow = 0.42;
      pose.fx = 'bubble';
      pose.fxEvery = k === 'sea_mermaid' || k === 'glass_jellyfish' ? 0.58 : 0.48;
      pose.fxColor = k === 'glass_jellyfish' ? 'rgba(244, 114, 182, 0.85)' : 'rgba(224,242,254,0.9)';
      pose.cyBias = -h * 0.02;
      pose.xGain = 0.33;
    } else if (spec.loc === 'air') {
      nx = Math.sin(t * 0.85) * 0.82;
      ny = Math.sin(t * 1.5) * 0.5;
      pose.flapMul = 1.1;
      pose.follow = 0.38;
      pose.cyBias = -h * 0.06;
      pose.xGain = 0.33;
      if (k === 'pixar_cloud_sprite' || k === 'gothic_moth') {
        pose.fx = 'star';
        pose.fxColor = k === 'gothic_moth' ? '#d4af37' : '#fef08a';
        pose.fxEvery = 0.45;
      }
    } else {
      nx = Math.sin(t * (spec.speed * 0.55)) * 0.82;
      const hop = (t * 2.2) % 1;
      if (spec.temperament === 'bouncy') lift = -Math.sin(hop * Math.PI) * h * 0.08;
      pose.gait = 1.15;
      pose.follow = 0.34;
      pose.xGain = 0.32;
      if (k.startsWith('pikachu')) {
        pose.fx = k === 'pikachu_leaf' ? 'leaf' : k === 'pikachu_cyber' ? 'pixel' : 'spark';
        pose.fxColor = k === 'pikachu_leaf' ? '#4ade80' : k === 'pikachu_cyber' ? '#22d3ee' : '#fde047';
        pose.fxEvery = 0.28;
      } else if (k === 'pixar_hedgehog' || k === 'organic_squirrel') {
        pose.fx = 'leaf';
        pose.fxColor = '#fb923c';
        pose.fxEvery = 0.68;
      } else if (k === 'organic_frog') {
        pose.fx = 'drop';
        pose.fxColor = '#67e8f9';
        pose.fxEvery = 0.6;
      }
    }
    return { nx, ny, lift, squat, spinTrigger, pose };
  }

  const r = runtime.holdReaction;
  const isSea = spec.loc === 'water';

  // Strict Gothic ("Wednesday" deadpan composure — poised, aloof, austere, never giggly)
  if (moodTone === 'gothic_strict') {
    if (r === 'playful') {
      // Refuses to chase enthusiastically — holds a cool, piercing poised stance
      nx = Math.max(-0.78, Math.min(0.78, runtime.holdAnchorX * 0.7 + px * 0.16));
      ny = spec.loc === 'air' ? -0.18 + Math.sin(holdAge * 1.8) * 0.06 : 0;
      pose.bodyTilt = (px >= 0 ? 1 : -1) * 0.06;
      pose.gait = 0.3;
      pose.follow = 0.42;
      pose.fx = 'spark';
      pose.fxColor = '#d4af37';
      pose.fxEvery = 0.42;
    } else if (r === 'shy') {
      // Aloof retreat into shadow
      const retreatDir = px >= 0 ? -1 : 1;
      nx = Math.max(-0.84, Math.min(0.84, runtime.holdAnchorX * 0.45 + retreatDir * 0.38));
      ny = spec.loc === 'air' ? -0.25 : 0;
      pose.bodyTilt = retreatDir * -0.1;
      pose.gait = 0.2;
      pose.follow = 0.5;
      pose.fx = 'dot';
      pose.fxColor = 'rgba(203, 213, 225, 0.72)';
      pose.fxEvery = 0.55;
    } else if (r === 'acrobatic') {
      // Sharp, controlled nocturnal swoop / dramatic flare
      const cyc = 1.25;
      const mark = 'goth-acro-' + Math.floor(holdAge / cyc);
      if (runtime.spinKey !== mark) {
        runtime.spinKey = mark;
        spinTrigger = true;
      }
      const phase = (holdAge % cyc) / cyc;
      nx = Math.max(-0.86, Math.min(0.86, px * 0.58 + Math.sin(holdAge * 2.6) * 0.24));
      ny = spec.loc === 'air' ? -0.22 - Math.sin(phase * Math.PI) * 0.22 : 0;
      lift = spec.loc === 'ground' ? -Math.sin(phase * Math.PI) * h * 0.14 : 0;
      pose.flapMul = 1.65;
      pose.follow = 0.22;
      pose.fx = 'star';
      pose.fxColor = '#d4af37';
      pose.fxEvery = 0.28;
    } else if (r === 'affectionate') {
      // Stern silent nod — no pink hearts! Deep crimson ring aura instead.
      nx = Math.max(-0.76, Math.min(0.76, px * 0.42));
      ny = spec.loc === 'air' ? -0.12 + Math.sin(holdAge * 1.6) * 0.05 : 0;
      pose.bodyTilt = Math.sin(holdAge * 1.8) * 0.05;
      pose.gait = 0.25;
      pose.follow = 0.45;
      pose.fx = 'ring';
      pose.fxColor = 'rgba(225, 29, 72, 0.78)';
      pose.fxEvery = 0.44;
    } else {
      // Austere golden-moonlight vigil
      nx = Math.max(-0.78, Math.min(0.78, px * 0.35 + Math.sin(holdAge * 1.5) * 0.18));
      ny = spec.loc === 'air' ? -0.16 + Math.cos(holdAge * 1.5) * 0.14 : 0;
      pose.flapMul = 1.15;
      pose.follow = 0.36;
      pose.fx = 'star';
      pose.fxColor = '#facc15';
      pose.fxEvery = 0.26;
    }
    return { nx, ny, lift, squat, spinTrigger, pose };
  }

  // Standard, Minimal, Glass, Neomorph, Organic, and Gothic Contrast (skeleton pup)
  const themeFxColor = (defaultCol: string): string => {
    if (moodTone === 'gothic_contrast') return r === 'affectionate' ? '#38bdf8' : '#e2e8f0';
    if (moodTone === 'minimal') return r === 'affectionate' ? '#38bdf8' : '#94a3b8';
    if (moodTone === 'organic') return r === 'playful' ? '#fb923c' : r === 'sparkle' ? '#fde047' : '#4ade80';
    if (moodTone === 'neomorph') return r === 'affectionate' ? '#fb923c' : '#fcd34d';
    return defaultCol;
  };

  if (r === 'playful') {
    const ang = holdAge * (moodTone === 'neomorph' ? 3.0 : moodTone === 'minimal' ? 3.5 : 4.4);
    nx = Math.max(-0.92, Math.min(0.92, px * 0.72 + Math.cos(ang) * 0.28));
    ny = isSea || spec.loc === 'air' ? Math.max(-0.7, Math.min(0.7, py * 0.45 + Math.sin(ang * 2) * 0.26)) : 0;
    lift =
      !isSea && spec.loc === 'ground'
        ? -Math.abs(Math.sin(holdAge * (moodTone === 'neomorph' ? 4.4 : 6.5))) * h * (moodTone === 'neomorph' ? 0.09 : 0.14)
        : 0;
    pose.bodyTilt = Math.cos(ang) * (moodTone === 'minimal' ? 0.12 : 0.24);
    pose.gait = moodTone === 'neomorph' ? 1.25 : 1.9;
    pose.follow = moodTone === 'neomorph' ? 0.24 : 0.16;
    pose.fx = isSea ? 'ring' : moodTone === 'minimal' ? 'pixel' : moodTone === 'organic' ? 'leaf' : 'spark';
    pose.fxColor = themeFxColor(isSea ? '#bae6fd' : '#fde047');
    pose.fxEvery = 0.22;
  } else if (r === 'shy') {
    const retreatDir = px >= 0 ? -1 : 1;
    nx = Math.max(-0.82, Math.min(0.82, runtime.holdAnchorX * 0.5 + retreatDir * 0.32));
    ny = isSea ? Math.min(0.45, py * 0.2 + 0.18) : 0;
    squat = isSea ? 0.12 : 0.42;
    pose.bodyTilt = retreatDir * -0.14;
    pose.gait = 0.25;
    pose.follow = 0.48;
    pose.fx = isSea ? 'bubble' : moodTone === 'organic' ? 'leaf' : 'dot';
    pose.fxColor = themeFxColor('#fda4af');
    pose.fxEvery = 0.5;
  } else if (r === 'acrobatic') {
    const cyc = moodTone === 'neomorph' ? 1.15 : 0.95;
    const mark = 'acro-' + Math.floor(holdAge / cyc);
    if (runtime.spinKey !== mark) {
      runtime.spinKey = mark;
      spinTrigger = true;
    }
    const phase = (holdAge % cyc) / cyc;
    nx = Math.max(-0.88, Math.min(0.88, px * 0.8 + Math.sin(holdAge * 3.8) * 0.22));
    ny = isSea || spec.loc === 'air' ? py * 0.35 - Math.sin(phase * Math.PI) * 0.36 : 0;
    lift = !isSea ? -Math.sin(phase * Math.PI) * h * 0.22 : 0;
    pose.flapMul = 1.9;
    pose.follow = 0.15;
    pose.fx = isSea ? 'bubble' : moodTone === 'minimal' ? 'pixel' : 'star';
    pose.fxColor = themeFxColor(isSea ? '#67e8f9' : '#fef08a');
    pose.fxEvery = 0.17;
  } else if (r === 'affectionate') {
    nx = Math.max(-0.86, Math.min(0.86, px * 0.86));
    ny = isSea || spec.loc === 'air' ? py * 0.42 + Math.sin(holdAge * 3) * 0.08 : 0;
    pose.bodyTilt = Math.sin(holdAge * (moodTone === 'neomorph' ? 2.4 : 3.6)) * 0.14;
    pose.gait = 0.5;
    pose.follow = 0.32;
    pose.fx = moodTone === 'minimal' ? 'ring' : moodTone === 'gothic_contrast' ? 'star' : 'heart';
    pose.fxColor = themeFxColor('#fb7185');
    pose.fxEvery = 0.28;
  } else {
    const ang = holdAge * 2.8;
    nx = Math.max(-0.88, Math.min(0.88, px * 0.65 + Math.sin(ang) * 0.3));
    ny = isSea || spec.loc === 'air' ? Math.cos(ang) * 0.32 : 0;
    lift = !isSea ? -Math.abs(Math.sin(ang * 2)) * h * 0.1 : 0;
    pose.bodyTilt = Math.sin(ang * 2) * 0.18;
    pose.flapMul = 1.5;
    pose.follow = 0.22;
    pose.fx = moodTone === 'minimal' ? 'pixel' : 'star';
    pose.fxColor = themeFxColor(isSea ? '#a5f3fc' : '#fde047');
    pose.fxEvery = 0.16;
  }

  return { nx, ny, lift, squat, spinTrigger, pose };
}

export function triggerHoldStart(runtime: CreatureRuntime, kind: string): HoldReactionStyle {
  runtime.isHolding = true;
  runtime.holdCount += 1;
  runtime.holdStarted = performance.now();
  runtime.holdAnchorX = runtime.curX;
  runtime.holdAnchorY = runtime.curY;
  runtime.spinKey = null;
  runtime.holdReaction = selectCreatureHoldReaction(kind, runtime.holdCount);
  return runtime.holdReaction;
}

export function drawCreatureFrame(
  canvas: HTMLCanvasElement,
  runtime: CreatureRuntime,
  spec: CreatureSpec,
  now: number,
  healthyLimits: boolean,
  uiStyle?: UiStyle
): void {
  const face = canvas.parentElement;
  if (!face) return;
  const w = Math.max(2, face.clientWidth);
  const h = Math.max(2, face.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const dt = Math.min(0.05, Math.max(0.001, (now - runtime.lastNow) / 1000));
  runtime.lastNow = now;

  const holdTarget = runtime.isHolding ? 1 : 0;
  runtime.holdIntensity += (holdTarget - runtime.holdIntensity) * (1 - Math.exp(-dt / 0.15));
  const t = (now - runtime.started) / 1000;
  const hold = runtime.holdIntensity;
  const inWater = spec.loc === 'water';
  const isFlyer = spec.hasWings || spec.loc === 'air' || inWater;
  const moodTone = getCreatureMoodTone(spec.kind, uiStyle);

  ctx.clearRect(0, 0, w, h);
  drawHabitatBackground(ctx, w, h, spec.env || 'enchanted_glade', t);

  const motion = computeMotion(spec, runtime, t, h, moodTone);
  runtime.pose = motion.pose;
  if (motion.spinTrigger) runtime.spinAngle = Math.PI * 2;

  const follow = 1 - Math.exp(-dt / (motion.pose.follow || 0.36));
  const prevX = runtime.curX;
  runtime.curX += (motion.nx - runtime.curX) * follow;
  runtime.curY += (motion.ny - runtime.curY) * follow;
  runtime.squatFactor += (motion.squat - runtime.squatFactor) * (1 - Math.exp(-dt / 0.16));
  runtime.jumpOffsetY += (motion.lift - runtime.jumpOffsetY) * (1 - Math.exp(-dt / 0.18));
  runtime.spinAngle *= Math.exp(-dt * 4.8);
  if (Math.abs(runtime.spinAngle) < 0.01) runtime.spinAngle = 0;

  const moveDx = runtime.curX - prevX;
  runtime.turn = updateSmoothTurnYaw(runtime.turn, moveDx, dt, 0.0022);
  const turn = computeTurnTransform(runtime.turn.yaw);

  const cx = Math.max(w * 0.16, Math.min(w * 0.84, w * 0.5 + runtime.curX * (w * motion.pose.xGain)));
  const cyBase = spec.loc === 'air' ? h * 0.54 : inWater ? h * 0.55 : h * 0.62;
  const cy = Math.max(
    h * 0.38,
    Math.min(h * 0.80, cyBase + motion.pose.cyBias + runtime.curY * (h * 0.22) + runtime.jumpOffsetY)
  );

  if (!inWater) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.beginPath();
    ctx.ellipse(cx, Math.min(h * 0.9, cy + Math.min(w, h) * 0.33), w * 0.15, h * 0.025, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const blinkEvery = spec.temperament === 'lazy' ? 5.2 : 3.6;
  const cycle = t % blinkEvery;
  const blinkStart = blinkEvery - 0.18;
  const autoBlink =
    cycle > blinkStart && cycle < blinkStart + 0.16
      ? Math.sin(((cycle - blinkStart) / 0.16) * Math.PI)
      : 0;
  const flapHz = spec.kind === 'gothic_vampire_bat' ? 6.6 : isFlyer ? 3.2 : 2.1;
  const flap = spec.wingStyle ? Math.sin(t * flapHz) * (isFlyer ? 16 : 8) * motion.pose.flapMul : 0;

  ctx.save();
  const s = (Math.min(w, h) / 82) * (spec.bulk || 1);
  const breathe = 1 + Math.sin(t * 2.1) * 0.016;
  let squashX = 1 + runtime.squatFactor * 0.14;
  let squashY = 1 - runtime.squatFactor * 0.2;
  let bounceY = 0;

  if (hold > 0.05 && moodTone !== 'gothic_strict') {
    if (runtime.holdReaction === 'playful') {
      const b = Math.abs(Math.sin(t * (moodTone === 'neomorph' ? 4.8 : 7.2)));
      bounceY = -b * (moodTone === 'neomorph' ? 3.5 : 5) * hold;
      squashX *= 1 - b * 0.06 * hold;
      squashY *= 1 + b * 0.08 * hold;
    } else if (runtime.holdReaction === 'shy') {
      squashX *= 1 + 0.08 * hold;
      squashY *= 1 - 0.1 * hold;
      bounceY = 3.5 * hold;
    } else if (runtime.holdReaction === 'affectionate') {
      squashX *= 1 + Math.sin(t * 4.2) * 0.045 * hold;
      squashY *= 1 - Math.sin(t * 4.2) * 0.04 * hold;
    }
  } else if (hold > 0.05 && moodTone === 'gothic_strict') {
    // Tall composed posture on hold (no silly squash/bounce)
    squashX *= 1 - 0.025 * hold;
    squashY *= 1 + 0.03 * hold;
    bounceY = -1.5 * hold;
  }

  ctx.translate(cx, cy + runtime.squatFactor * 8 + bounceY);
  if (runtime.spinAngle) ctx.rotate(runtime.spinAngle * turn.drawDir);

  const flipSign = turn.drawDir;
  ctx.scale(s * flipSign * turn.bodyScaleX * breathe * squashX, s * breathe * squashY);
  ctx.rotate(motion.pose.bodyTilt * flipSign + Math.sin(t * 1.9) * 0.028);

  const lookX = runtime.pointerX * flipSign * 3.2 * hold;
  const lookY = runtime.pointerY * 2.4 * hold;
  const activeReaction = hold > 0.2 ? runtime.holdReaction : null;

  if (spec.kind === 'sea_fish') {
    drawArtisticSeaFish(ctx, t, autoBlink, lookX, lookY, turn, activeReaction, hold);
  } else if (spec.kind === 'glass_jellyfish') {
    drawArtisticSeaJellyfish(ctx, t, autoBlink, lookX, lookY, turn, activeReaction, hold);
  } else if (spec.kind === 'sea_squid') {
    drawArtisticSeaSquid(ctx, t, autoBlink, lookX, lookY, turn, activeReaction, hold);
  } else if (spec.kind === 'sea_moray') {
    drawArtisticSeaMoray(ctx, t, autoBlink, lookX, lookY, turn, activeReaction, hold);
  } else if (spec.kind === 'sea_mermaid') {
    drawArtisticSeaMermaid(ctx, t, autoBlink, lookX, lookY, turn, activeReaction, hold);
  } else {
    drawLandOrAirCreature(
      ctx,
      spec,
      t,
      motion.pose.gait,
      autoBlink,
      lookX,
      lookY,
      turn,
      activeReaction,
      hold,
      flap,
      moodTone
    );
  }
  ctx.restore();

  if (motion.pose.fx) {
    runtime.fxAcc += dt;
    if (runtime.fxAcc >= motion.pose.fxEvery) {
      runtime.fxAcc = 0;
      spawnFx(runtime, cx, cy - Math.min(w, h) * 0.1, motion.pose.fx, motion.pose.fxColor, hold > 0.3 ? 2 : 1);
    }
  }
  if (!runtime.isHolding && healthyLimits) {
    runtime.happyAcc += dt;
    if (runtime.happyAcc > 1.8) {
      runtime.happyAcc = 0;
      if (moodTone === 'gothic_strict') {
        spawnFx(runtime, cx, cy - Math.min(w, h) * 0.16, 'star', '#d4af37', 1);
      } else if (moodTone === 'minimal') {
        spawnFx(runtime, cx, cy - Math.min(w, h) * 0.16, 'pixel', '#38bdf8', 1);
      } else {
        spawnFx(runtime, cx, cy - Math.min(w, h) * 0.16, 'heart', '#fb7185', 2);
      }
    }
  }

  for (let i = runtime.particles.length - 1; i >= 0; i--) {
    const p = runtime.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 1.35;
    if (p.life <= 0) {
      runtime.particles.splice(i, 1);
      continue;
    }
    paintParticle(ctx, p);
  }
}
