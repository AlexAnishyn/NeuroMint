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
  drawArtisticSeaSeahorse,
  drawArtisticSeaSquid,
  drawArtisticSeaTurtle,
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
    { artStyle: 'disney', kind: 'disney_fawn', env: 'enchanted_glade', loc: 'ground', speed: 1.15, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'graceful_leap', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'base_otter', env: 'lily_pond', loc: 'ground', speed: 1.4, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'playful_trot', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'base_raccoon', env: 'autumn_forest', loc: 'ground', speed: 1.45, hasWings: false, wingStyle: null, temperament: 'twitchy', pattern: 'zigzag_dash', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'base_corgi', env: 'sunny_park', loc: 'ground', speed: 1.55, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'playful_trot', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'base_axolotl', env: 'enchanted_glade', loc: 'ground', speed: 1.35, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'playful_trot', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'base_red_panda', env: 'bamboo_grove', loc: 'ground', speed: 1.3, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'bamboo_stroll', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'base_capybara', env: 'sunny_park', loc: 'ground', speed: 0.95, hasWings: false, wingStyle: null, temperament: 'lazy', pattern: 'cozy_waddle', bulk: 1.08 },
    { artStyle: 'pikachu', kind: 'pikachu_spark', env: 'thunder_meadow', loc: 'ground', speed: 1.85, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'electric_hop', bulk: 1.0 },
  ],
  minimal: [
    { artStyle: 'pixar', kind: 'pixar_astro_bot', env: 'orbital_station', loc: 'air', speed: 1.4, hasWings: true, wingStyle: 'jet', temperament: 'glide', pattern: 'orbital_hover', bulk: 1.02 },
    { artStyle: 'pixar', kind: 'minimal_snow_leopard', env: 'aurora_tundra', loc: 'ground', speed: 1.45, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'snow_dash', bulk: 1.06 },
    { artStyle: 'disney', kind: 'minimal_prism_bird', env: 'minimal_dawn', loc: 'air', speed: 1.35, hasWings: true, wingStyle: 'origami', temperament: 'glide', pattern: 'paper_glide', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'minimal_zen_golem', env: 'minimal_dawn', loc: 'air', speed: 1.15, hasWings: false, wingStyle: null, temperament: 'glide', pattern: 'orbital_hover', bulk: 1.06 },
    { artStyle: 'disney', kind: 'minimal_origami_crane', env: 'minimal_dawn', loc: 'air', speed: 1.25, hasWings: true, wingStyle: 'origami', temperament: 'glide', pattern: 'paper_glide', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'minimal_arctic_fox', env: 'aurora_tundra', loc: 'ground', speed: 1.5, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'snow_dash', bulk: 1.04 },
    { artStyle: 'pikachu', kind: 'pikachu_cyber', env: 'neon_grid', loc: 'ground', speed: 1.7, hasWings: false, wingStyle: null, temperament: 'twitchy', pattern: 'step_scan', bulk: 1.0 },
    { artStyle: 'disney', kind: 'disney_owl', env: 'moonlit_forest', loc: 'air', speed: 1.25, hasWings: true, wingStyle: 'feather', temperament: 'glide', pattern: 'figure_eight', bulk: 1.06 },
  ],
  glass: [
    { artStyle: 'disney', kind: 'sea_fish', env: 'coral_lagoon', loc: 'water', speed: 1.2, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'swim', bulk: 1.05 },
    { artStyle: 'disney', kind: 'sea_seahorse', env: 'coral_lagoon', loc: 'water', speed: 0.95, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'swim', bulk: 1.06 },
    { artStyle: 'disney', kind: 'sea_turtle', env: 'coral_lagoon', loc: 'water', speed: 0.88, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'glide', bulk: 1.08 },
    { artStyle: 'disney', kind: 'glass_jellyfish', env: 'coral_lagoon', loc: 'water', speed: 0.9, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'pulse_drift', bulk: 1.08 },
    { artStyle: 'disney', kind: 'sea_squid', env: 'coral_lagoon', loc: 'water', speed: 1.05, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'jet', bulk: 1.05 },
    { artStyle: 'disney', kind: 'sea_moray', env: 'coral_lagoon', loc: 'water', speed: 0.95, hasWings: false, wingStyle: null, temperament: 'glide', pattern: 'slither', bulk: 1.04 },
    { artStyle: 'disney', kind: 'sea_mermaid', env: 'coral_lagoon', loc: 'water', speed: 1.1, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'swim', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'pixar_cloud_sprite', env: 'sky_sanctuary', loc: 'air', speed: 1.35, hasWings: true, wingStyle: 'pixie', temperament: 'calm', pattern: 'float_bob', bulk: 1.06 },
  ],
  neomorph: [
    { artStyle: 'pixar', kind: 'pixar_chubby_cat', env: 'cozy_roof', loc: 'ground', speed: 0.95, hasWings: false, wingStyle: null, temperament: 'lazy', pattern: 'lazy_roll', bulk: 1.14 },
    { artStyle: 'pixar', kind: 'neo_hamster', env: 'cozy_roof', loc: 'ground', speed: 1.3, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'cozy_waddle', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'neo_alpaca', env: 'eucalyptus_mist', loc: 'ground', speed: 1.05, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'cozy_waddle', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'neo_plush_bear', env: 'cozy_roof', loc: 'ground', speed: 1.1, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'cozy_waddle', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'neo_koala', env: 'eucalyptus_mist', loc: 'ground', speed: 0.85, hasWings: false, wingStyle: null, temperament: 'lazy', pattern: 'cozy_waddle', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'neo_shiba', env: 'sunny_park', loc: 'ground', speed: 1.5, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'happy_trot', bulk: 1.06 },
    { artStyle: 'disney', kind: 'disney_bunny', env: 'enchanted_glade', loc: 'ground', speed: 1.65, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'high_bounce', bulk: 1.02 },
    { artStyle: 'pikachu', kind: 'pikachu_spark', env: 'thunder_meadow', loc: 'ground', speed: 1.8, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'electric_hop', bulk: 1.0 },
  ],
  organic: [
    { artStyle: 'disney', kind: 'disney_owl', env: 'moonlit_forest', loc: 'air', speed: 1.25, hasWings: true, wingStyle: 'feather', temperament: 'glide', pattern: 'figure_eight', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'organic_bee', env: 'enchanted_glade', loc: 'air', speed: 1.55, hasWings: true, wingStyle: 'pixie', temperament: 'bouncy', pattern: 'float_bob', bulk: 1.04 },
    { artStyle: 'pixar', kind: 'organic_badger', env: 'autumn_forest', loc: 'ground', speed: 1.15, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'scurry_pause', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'organic_moss_spirit', env: 'enchanted_glade', loc: 'ground', speed: 1.2, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'leaf_swirl', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'pixar_hedgehog', env: 'autumn_forest', loc: 'ground', speed: 1.05, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'scurry_pause', bulk: 1.08 },
    { artStyle: 'pixar', kind: 'organic_squirrel', env: 'autumn_forest', loc: 'ground', speed: 1.55, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'acorn_scurry', bulk: 1.05 },
    { artStyle: 'disney', kind: 'organic_frog', env: 'lily_pond', loc: 'ground', speed: 1.35, hasWings: false, wingStyle: null, temperament: 'bouncy', pattern: 'lily_hop', bulk: 1.05 },
    { artStyle: 'pikachu', kind: 'pikachu_leaf', env: 'enchanted_glade', loc: 'ground', speed: 1.35, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'leaf_swirl', bulk: 1.0 },
  ],
  gothic: [
    { artStyle: 'disney', kind: 'gothic_skeleton_knight', env: 'gothic_spire', loc: 'ground', speed: 1.1, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'prowl_stalk', bulk: 1.06 },
    { artStyle: 'pixar', kind: 'gothic_skeleton_pup', env: 'moonlit_forest', loc: 'ground', speed: 1.45, hasWings: false, wingStyle: null, temperament: 'twitchy', pattern: 'rattle_trot', bulk: 1.04 },
    { artStyle: 'disney', kind: 'gothic_vampire_lord', env: 'gothic_spire', loc: 'ground', speed: 1.05, hasWings: false, wingStyle: null, temperament: 'calm', pattern: 'prowl_stalk', bulk: 1.06 },
    { artStyle: 'disney', kind: 'gothic_werewolf', env: 'moonlit_forest', loc: 'ground', speed: 1.35, hasWings: false, wingStyle: null, temperament: 'prowl', pattern: 'prowl_stalk', bulk: 1.08 },
    { artStyle: 'disney', kind: 'gothic_gargoyle', env: 'gothic_spire', loc: 'air', speed: 1.2, hasWings: true, wingStyle: 'bat', temperament: 'glide', pattern: 'spire_glide', bulk: 1.06 },
    { artStyle: 'disney', kind: 'gothic_lantern_ghost', env: 'moonlit_forest', loc: 'air', speed: 1.15, hasWings: false, wingStyle: null, temperament: 'glide', pattern: 'lunar_flutter', bulk: 1.06 },
    { artStyle: 'disney', kind: 'gothic_vampire_bat', env: 'crystal_cave', loc: 'air', speed: 1.85, hasWings: true, wingStyle: 'bat', temperament: 'twitchy', pattern: 'swoop_dive', bulk: 1.05 },
    { artStyle: 'disney', kind: 'gothic_raven', env: 'gothic_spire', loc: 'air', speed: 1.4, hasWings: true, wingStyle: 'feather', temperament: 'glide', pattern: 'spire_glide', bulk: 1.06 },
    { artStyle: 'disney', kind: 'gothic_moth', env: 'moonlit_forest', loc: 'air', speed: 1.3, hasWings: true, wingStyle: 'moth', temperament: 'glide', pattern: 'lunar_flutter', bulk: 1.05 },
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
  kind: 'dot' | 'heart' | 'leaf' | 'drop' | 'pixel' | 'star' | 'bubble' | 'spark' | 'ring' | 'coin' | 'bill';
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
  uiStyle?: UiStyle,
  netBalanceUAH = 0
): string {
  return resolveCreatureSpeech(kind, style, lang, uiStyle, netBalanceUAH);
}

function spawnFx(runtime: CreatureRuntime, x: number, y: number, kind: Particle['kind'], color: string, count = 1): void {
  const isMoney = kind === 'coin' || kind === 'bill';
  for (let i = 0; i < count; i++) {
    runtime.particles.push({
      x: x + (Math.random() - 0.5) * (isMoney ? 28 : 14),
      y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * (isMoney ? 115 : kind === 'bubble' || kind === 'ring' ? 18 : 54),
      vy: isMoney
        ? -(48 + Math.random() * 64)
        : kind === 'bubble' || kind === 'ring'
          ? -(20 + Math.random() * 26)
          : -(16 + Math.random() * 48),
      life: isMoney ? 1.25 : 1,
      size: isMoney ? 4.8 + Math.random() * 2.2 : kind === 'ring' ? 4.2 + Math.random() * 2.4 : 2.4 + Math.random() * 3.1,
      color,
      kind,
    });
  }
  if (runtime.particles.length > 52) {
    runtime.particles.splice(0, runtime.particles.length - 52);
  }
}

function drawPiggyBankProp(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  scale: number,
  t: number,
  hold: number
): void {
  ctx.save();
  const pop = Math.min(1, hold * 1.4);
  const bob = Math.sin(t * 4.2) * 1.4;
  ctx.translate(px, py + bob);
  ctx.scale(scale * pop, scale * pop);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 12.5, 13, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back ears & legs
  ctx.fillStyle = '#f472b6';
  ctx.beginPath();
  ctx.ellipse(-6, -8, 3.6, 5.2, -0.35, 0, Math.PI * 2);
  ctx.ellipse(5, -8, 3.6, 5.2, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#db2777';
  ctx.beginPath();
  ctx.roundRect(-9.5, 6.5, 4.4, 5.5, 2);
  ctx.roundRect(4.5, 6.5, 4.4, 5.5, 2);
  ctx.fill();

  // Glossy pink piggy body
  const pg = ctx.createRadialGradient(-4, -3, 2, 0, 1, 14);
  pg.addColorStop(0, '#fbcfe8');
  pg.addColorStop(0.55, '#f472b6');
  pg.addColorStop(1, '#be185d');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.ellipse(0, 1, 13.5, 10.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Snout
  ctx.fillStyle = '#f9a8d4';
  ctx.beginPath();
  ctx.ellipse(12.2, 1.5, 3.4, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9d174d';
  ctx.beginPath();
  ctx.arc(11.6, 0.5, 0.9, 0, Math.PI * 2);
  ctx.arc(13.2, 0.5, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Cute eye
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(6.8, -2.4, 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(6.4, -2.9, 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Coin slot on top
  ctx.fillStyle = '#500724';
  ctx.beginPath();
  ctx.roundRect(-4.2, -7.2, 8.4, 2.2, 1);
  ctx.fill();

  // Dropping gold coin above slot
  const dropPhase = (t * 1.9) % 1;
  const coinY = -22 + dropPhase * 15;
  const coinAlpha = dropPhase > 0.85 ? (1 - dropPhase) / 0.15 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, coinAlpha);
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, coinY, 4.2 * (0.65 + 0.35 * Math.abs(Math.cos(t * 7))), 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function paintParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
  ctx.fillStyle = p.color;
  ctx.strokeStyle = p.color;
  if (p.kind === 'coin') {
    ctx.translate(p.x, p.y);
    const spinX = 0.45 + 0.55 * Math.abs(Math.cos(p.life * 11));
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size * spinX, p.size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(-p.size * 0.25 * spinX, -p.size * 0.28, p.size * 0.26 * spinX, p.size * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'bill') {
    ctx.translate(p.x, p.y);
    ctx.rotate((1 - p.life) * 3.4);
    const bw = p.size * 2.3;
    const bh = p.size * 1.25;
    ctx.fillStyle = '#10b981';
    ctx.strokeStyle = '#065f46';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d1fae5';
    ctx.beginPath();
    ctx.arc(0, 0, bh * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'heart') {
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
  moodTone: CreatureMoodTone,
  netBalanceUAH = 0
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
          : k === 'sea_turtle'
            ? 0.62
            : k === 'sea_seahorse'
              ? 0.66
              : k === 'sea_squid'
                ? 0.68
                : k === 'sea_moray'
                  ? 0.8
                  : k === 'sea_mermaid'
                    ? 0.74
                    : 0.96;
      nx = Math.sin(t * swim) * (k === 'sea_moray' ? 0.62 : 0.82);
      ny = Math.sin(t * swim * 1.65) * (k === 'sea_fish' || k === 'sea_turtle' ? 0.28 : 0.42);
      pose.bodyTilt =
        Math.cos(t * swim) *
        (k === 'glass_jellyfish' || k === 'sea_seahorse' ? 0.1 : k === 'sea_mermaid' || k === 'sea_turtle' ? 0.14 : 0.22);
      pose.gait = 0;
      pose.follow = 0.42;
      pose.fx = 'bubble';
      pose.fxEvery = k === 'sea_mermaid' || k === 'glass_jellyfish' || k === 'sea_turtle' ? 0.58 : 0.48;
      pose.fxColor =
        k === 'glass_jellyfish'
          ? 'rgba(244, 114, 182, 0.85)'
          : k === 'sea_seahorse'
            ? 'rgba(253, 224, 71, 0.85)'
            : 'rgba(224,242,254,0.9)';
      pose.cyBias = -h * 0.02;
      pose.xGain = 0.33;
    } else if (spec.loc === 'air') {
      nx = Math.sin(t * (k === 'organic_bee' ? 1.15 : 0.85)) * 0.82;
      ny = Math.sin(t * (k === 'organic_bee' ? 2.4 : 1.5)) * (k === 'organic_bee' ? 0.38 : 0.5);
      pose.flapMul = 1.1;
      pose.follow = 0.38;
      pose.cyBias = -h * 0.06;
      pose.xGain = 0.33;
      if (k === 'pixar_cloud_sprite' || k === 'gothic_moth' || k === 'organic_bee') {
        pose.fx = k === 'organic_bee' ? 'dot' : 'star';
        pose.fxColor = k === 'gothic_moth' ? '#d4af37' : k === 'organic_bee' ? '#fde047' : '#fef08a';
        pose.fxEvery = k === 'organic_bee' ? 0.36 : 0.45;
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
    } else if (r === 'balance_react') {
      const wealthy = netBalanceUAH >= 1000;
      nx = Math.max(-0.66, Math.min(0.66, wealthy ? px * 0.3 : -0.22));
      ny = spec.loc === 'air' ? -0.12 + Math.sin(holdAge * 2.2) * 0.08 : 0;
      pose.bodyTilt = wealthy ? Math.sin(holdAge * 3) * 0.08 : -0.04;
      pose.flapMul = wealthy ? 1.4 : 1.05;
      pose.follow = 0.34;
      pose.fx = wealthy ? (Math.floor(holdAge * 6) % 2 === 0 ? 'coin' : 'bill') : 'coin';
      pose.fxColor = '#fbbf24';
      pose.fxEvery = wealthy ? 0.14 : 0.42;
    } else if (r === 'finance_app') {
      nx = Math.max(-0.76, Math.min(0.76, px * 0.36 + Math.sin(holdAge * 1.8) * 0.14));
      ny = spec.loc === 'air' ? -0.14 + Math.cos(holdAge * 1.8) * 0.1 : 0;
      pose.flapMul = 1.2;
      pose.follow = 0.36;
      pose.fx = Math.floor(holdAge * 4) % 2 === 0 ? 'coin' : 'star';
      pose.fxColor = '#d4af37';
      pose.fxEvery = 0.24;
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
  } else if (r === 'balance_react') {
    const wealthy = netBalanceUAH >= 1000;
    if (wealthy) {
      const ang = holdAge * 4.2;
      nx = Math.max(-0.84, Math.min(0.84, px * 0.55 + Math.sin(ang) * 0.24));
      ny = isSea || spec.loc === 'air' ? Math.cos(ang) * 0.22 : 0;
      lift = !isSea && spec.loc === 'ground' ? -Math.abs(Math.sin(holdAge * 6.2)) * h * 0.12 : 0;
      pose.bodyTilt = Math.sin(ang) * 0.16;
      pose.gait = 1.65;
      pose.flapMul = 1.6;
      pose.follow = 0.22;
      pose.fx = Math.floor(holdAge * 7) % 3 === 0 ? 'bill' : 'coin';
      pose.fxColor = '#fbbf24';
      pose.fxEvery = 0.11;
    } else {
      // Cozy pose next to the piggy bank
      nx = -0.24;
      ny = isSea || spec.loc === 'air' ? Math.sin(holdAge * 2.2) * 0.08 : 0;
      pose.bodyTilt = Math.sin(holdAge * 2.5) * 0.07;
      pose.gait = 0.4;
      pose.follow = 0.34;
      pose.fx = 'coin';
      pose.fxColor = '#fbbf24';
      pose.fxEvery = 0.45;
    }
  } else if (r === 'finance_app') {
    const ang = holdAge * 3.1;
    nx = Math.max(-0.86, Math.min(0.86, px * 0.62 + Math.sin(ang) * 0.22));
    ny = isSea || spec.loc === 'air' ? Math.cos(ang) * 0.24 : 0;
    lift = !isSea && spec.loc === 'ground' ? -Math.abs(Math.sin(ang * 1.8)) * h * 0.09 : 0;
    pose.bodyTilt = Math.sin(ang * 1.5) * 0.14;
    pose.flapMul = 1.45;
    pose.follow = 0.24;
    pose.fx = Math.floor(holdAge * 5) % 2 === 0 ? 'coin' : 'star';
    pose.fxColor = '#fbbf24';
    pose.fxEvery = 0.18;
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

const canvasCtxCache = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();

export function drawCreatureFrame(
  canvas: HTMLCanvasElement,
  runtime: CreatureRuntime,
  spec: CreatureSpec,
  now: number,
  healthyLimits: boolean,
  uiStyle?: UiStyle,
  netBalanceUAH = 0,
  cachedSize?: { w: number; h: number }
): void {
  let w = cachedSize?.w ?? 0;
  let h = cachedSize?.h ?? 0;
  if (w < 2 || h < 2) {
    const face = canvas.parentElement;
    if (!face) return;
    w = Math.max(2, face.clientWidth);
    h = Math.max(2, face.clientHeight);
  }
  const dpr = Math.min(window.devicePixelRatio || 1, w < 460 ? 1.5 : 2);
  const targetW = Math.floor(w * dpr);
  const targetH = Math.floor(h * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  let ctx = canvasCtxCache.get(canvas) ?? null;
  if (!ctx) {
    ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
    if (!ctx) return;
    canvasCtxCache.set(canvas, ctx);
  }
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

  const motion = computeMotion(spec, runtime, t, h, moodTone, netBalanceUAH);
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
  const cyBase =
    spec.loc === 'air'
      ? h * 0.53
      : inWater
        ? h * 0.54
        : spec.kind === 'gothic_skeleton_knight' || spec.kind === 'gothic_vampire_lord'
          ? h * 0.51
          : spec.kind === 'disney_fawn' ||
              spec.kind === 'gothic_skeleton_pup' ||
              spec.kind === 'gothic_werewolf' ||
              spec.kind === 'organic_badger' ||
              spec.kind === 'neo_alpaca' ||
              spec.kind === 'minimal_snow_leopard'
            ? h * 0.555
            : h * 0.585;
  const cy = Math.max(
    h * 0.38,
    Math.min(h * 0.80, cyBase + motion.pose.cyBias + runtime.curY * (h * 0.22) + runtime.jumpOffsetY)
  );

  if (!inWater) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.beginPath();
    ctx.ellipse(cx, Math.min(h * 0.93, cy + Math.min(w, h) * 0.33), w * 0.15, h * 0.025, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const blinkEvery = spec.temperament === 'lazy' ? 5.2 : 3.6;
  const cycle = t % blinkEvery;
  const blinkStart = blinkEvery - 0.18;
  const autoBlink =
    cycle > blinkStart && cycle < blinkStart + 0.16
      ? Math.sin(((cycle - blinkStart) / 0.16) * Math.PI)
      : 0;
  const flapHz =
    spec.kind === 'organic_bee'
      ? 11.5
      : spec.kind === 'gothic_vampire_bat'
        ? 6.6
        : spec.kind === 'gothic_gargoyle'
          ? 4.4
          : isFlyer
            ? 3.2
            : 2.1;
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
  } else if (spec.kind === 'sea_seahorse') {
    drawArtisticSeaSeahorse(ctx, t, autoBlink, lookX, lookY, turn, activeReaction, hold);
  } else if (spec.kind === 'sea_turtle') {
    drawArtisticSeaTurtle(ctx, t, autoBlink, lookX, lookY, turn, activeReaction, hold);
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

  // Animated piggy bank prop on low/zero/negative balance during balance_react hold
  if (hold > 0.12 && runtime.holdReaction === 'balance_react' && netBalanceUAH < 1000) {
    const piggyX = Math.min(w * 0.78, Math.max(w * 0.64, cx + w * 0.23));
    const piggyY = Math.min(h * 0.78, cy + Math.min(w, h) * 0.14);
    drawPiggyBankProp(ctx, piggyX, piggyY, Math.min(w, h) / 96, t, hold);
  }

  if (motion.pose.fx) {
    runtime.fxAcc += dt;
    if (runtime.fxAcc >= motion.pose.fxEvery) {
      runtime.fxAcc = 0;
      const burstCount =
        runtime.holdReaction === 'balance_react' && netBalanceUAH >= 1000
          ? 3
          : hold > 0.3
            ? 2
            : 1;
      spawnFx(runtime, cx, cy - Math.min(w, h) * 0.1, motion.pose.fx, motion.pose.fxColor, burstCount);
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
    if (p.kind === 'coin') {
      p.vy += 170 * dt;
    } else if (p.kind === 'bill') {
      p.vy += 45 * dt;
      p.vx += Math.sin(p.life * 10) * 18 * dt;
    }
    p.life -= dt * (p.kind === 'coin' || p.kind === 'bill' ? 0.95 : 1.35);
    if (p.life <= 0) {
      runtime.particles.splice(i, 1);
      continue;
    }
    paintParticle(ctx, p);
  }
}
