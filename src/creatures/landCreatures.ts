import type { CreatureMoodTone } from './creaturePersonalities';
import {
  getCreatureFacialExpression,
  type BrowExpressionStyle,
  type HoldReactionStyle,
  type TurnTransform,
} from './turnMath';

export interface LandCreatureSpecLike {
  kind: string;
  wingStyle: 'bat' | 'feather' | 'jet' | 'pixie' | 'origami' | 'moth' | null;
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, color: string): void {
  const innerR = outerR * 0.36;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawExpressiveBrow(
  ctx: CanvasRenderingContext2D,
  rad: number,
  side: -1 | 1,
  browStyle: BrowExpressionStyle,
  isGothic: boolean
): void {
  if (browStyle === 'none') return;
  ctx.save();
  ctx.strokeStyle = isGothic ? '#1e1b4b' : '#0f172a';
  ctx.lineWidth = Math.max(1.5, rad * 0.25);
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (browStyle === 'raised_one') {
    if (side < 0) {
      ctx.moveTo(-rad * 0.9, -rad * 1.48);
      ctx.quadraticCurveTo(0, -rad * 1.9, rad * 0.9, -rad * 1.38);
    } else {
      ctx.moveTo(-rad * 0.85, -rad * 1.05);
      ctx.lineTo(rad * 0.85, -rad * 1.05);
    }
  } else if (browStyle === 'soft_up') {
    ctx.moveTo(-rad * 0.8, -rad * 1.3);
    ctx.quadraticCurveTo(0, -rad * 1.62, rad * 0.8, -rad * 1.3);
  } else if (browStyle === 'worried') {
    const innerUp = side < 0 ? -rad * 1.55 : -rad * 1.08;
    const outerDown = side < 0 ? -rad * 1.08 : -rad * 1.55;
    ctx.moveTo(-rad * 0.85, outerDown);
    ctx.quadraticCurveTo(0, -rad * 1.38, rad * 0.85, innerUp);
  } else if (browStyle === 'fierce_v') {
    const outerY = -rad * 1.48;
    const innerY = -rad * 0.72;
    ctx.moveTo(-rad * 0.95, side < 0 ? outerY : innerY);
    ctx.lineTo(rad * 0.95, side < 0 ? innerY : outerY);
  } else if (browStyle === 'arch_proud') {
    ctx.moveTo(-rad * 0.85, -rad * 1.28);
    ctx.quadraticCurveTo(0, -rad * 1.82, rad * 0.85, -rad * 1.32);
  } else if (browStyle === 'surprised_high') {
    ctx.moveTo(-rad * 0.85, -rad * 1.55);
    ctx.quadraticCurveTo(0, -rad * 2.02, rad * 0.85, -rad * 1.55);
  } else if (browStyle === 'focused') {
    ctx.moveTo(-rad * 0.95, -rad * 1.06);
    ctx.lineTo(rad * 0.95, -rad * 1.06);
  }
  ctx.stroke();
  ctx.restore();
}

function nmEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  iris: string,
  lx: number,
  ly: number,
  blink: number,
  slit: boolean,
  reaction: HoldReactionStyle | null,
  hold: number,
  moodTone: CreatureMoodTone = 'base',
  eyeSide?: -1 | 1
): void {
  const rad = r * 1.18;
  const side: -1 | 1 = eyeSide ?? (x < 0 ? -1 : 1);
  const expr = getCreatureFacialExpression(reaction, hold, moodTone);
  const isStrictGothic = moodTone === 'gothic_strict';
  ctx.save();
  ctx.translate(x, y);

  if (expr.eyeStyle === 'happy_arc') {
    ctx.strokeStyle = isStrictGothic ? '#4c0519' : '#0f172a';
    ctx.lineWidth = Math.max(2.1, rad * 0.34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, rad * 0.24, rad * 0.74, Math.PI + 0.2, -0.2);
    ctx.stroke();
    drawExpressiveBrow(ctx, rad, side, expr.browStyle, isStrictGothic);
    ctx.restore();
    return;
  }

  if (expr.eyeStyle === 'wink_left' && side < 0) {
    // Crisp playful / sly wink on the left eye while the right eye remains open & sharp!
    ctx.strokeStyle = isStrictGothic ? '#3b0718' : '#0f172a';
    ctx.lineWidth = Math.max(2.1, rad * 0.34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-rad * 0.78, rad * 0.08);
    ctx.quadraticCurveTo(0, -rad * 0.42, rad * 0.78, rad * 0.08);
    ctx.stroke();
    drawExpressiveBrow(ctx, rad, side, expr.browStyle, isStrictGothic);
    ctx.restore();
    return;
  }

  if (blink > 0.62 && hold <= 0.2) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2.0, rad * 0.3);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.74, 0.16, Math.PI - 0.16);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const eyeScaleY =
    expr.eyeStyle === 'coin_glint' || expr.eyeStyle === 'star_glint'
      ? 1.24
      : expr.eyeStyle === 'shy_avert'
        ? 0.94
        : 1.12;
  const lookX = expr.eyeStyle === 'shy_avert' ? rad * 0.38 : lx * 0.35;
  const lookY = expr.eyeStyle === 'shy_avert' ? rad * 0.26 : ly * 0.35;

  const sc = ctx.createRadialGradient(-rad * 0.2, -rad * 0.3, rad * 0.1, 0, 0, rad * 1.15);
  sc.addColorStop(0, '#ffffff');
  sc.addColorStop(0.84, '#f8fafc');
  sc.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = sc;
  ctx.beginPath();
  ctx.ellipse(0, 0, rad, rad * eyeScaleY, 0, 0, Math.PI * 2);
  ctx.fill();

  if (slit) {
    ctx.fillStyle = iris;
    ctx.beginPath();
    ctx.ellipse(lookX * 0.85, lookY * 0.85, rad * 0.62, rad * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.ellipse(
      lookX * 0.9,
      lookY * 0.9,
      expr.eyeStyle === 'fierce_glare' ? rad * 0.15 : rad * 0.22,
      rad * 0.58,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else {
    const irisRadius = expr.eyeStyle === 'coin_glint' || expr.eyeStyle === 'star_glint' ? rad * 0.7 : rad * 0.64;
    const ig = ctx.createRadialGradient(lookX, lookY + rad * 0.2, rad * 0.08, lookX, lookY, irisRadius);
    ig.addColorStop(0, '#ffffff');
    ig.addColorStop(0.32, iris);
    ig.addColorStop(1, '#090d16');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(lookX, lookY, irisRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#050811';
    ctx.beginPath();
    ctx.arc(lookX * 1.05, lookY * 1.05, expr.eyeStyle === 'fierce_glare' ? rad * 0.26 : rad * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expression-specific eye glints!
  if (expr.eyeStyle === 'star_glint') {
    drawFourPointStar(ctx, lookX - rad * 0.08, lookY - rad * 0.08, rad * 0.52, '#fef08a');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lookX + rad * 0.26, lookY + rad * 0.24, rad * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (expr.eyeStyle === 'coin_glint') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = Math.max(1.25, rad * 0.2);
    ctx.beginPath();
    ctx.arc(lookX, lookY, rad * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lookX - rad * 0.24, lookY - rad * 0.28, rad * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lookX * 0.6 - rad * 0.28, lookY * 0.5 - rad * 0.34, rad * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lookX * 0.6 + rad * 0.22, lookY * 0.5 + rad * 0.24, rad * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expression-specific eyelids (smug half-lid on smug_raised, fierce angled lid on fierce_glare)
  if (expr.eyeStyle === 'smug_raised') {
    const lidDrop = side < 0 ? rad * 0.14 : rad * 0.48;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, rad * 1.03, rad * eyeScaleY * 1.03, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = isStrictGothic ? '#1a0918' : '#334155';
    ctx.fillRect(-rad * 1.3, -rad * 1.45, rad * 2.6, rad * 0.85 + lidDrop);
    ctx.strokeStyle = isStrictGothic ? '#d4af37' : '#0f172a';
    ctx.lineWidth = Math.max(1.0, rad * 0.16);
    ctx.beginPath();
    ctx.moveTo(-rad * 1.2, -rad * 0.6 + lidDrop);
    ctx.lineTo(rad * 1.2, -rad * 0.6 + lidDrop);
    ctx.stroke();
    ctx.restore();
  } else if (expr.eyeStyle === 'fierce_glare') {
    const tilt = side < 0 ? 0.34 : -0.34;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, rad * 1.03, rad * eyeScaleY * 1.03, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate(tilt);
    ctx.fillStyle = isStrictGothic ? '#1a0612' : '#0f172a';
    ctx.fillRect(-rad * 1.3, -rad * 1.5, rad * 2.6, rad * 1.02);
    ctx.strokeStyle = isStrictGothic ? '#fbbf24' : '#0f172a';
    ctx.lineWidth = Math.max(1.1, rad * 0.18);
    ctx.beginPath();
    ctx.moveTo(-rad * 1.2, -rad * 0.48);
    ctx.lineTo(rad * 1.2, -rad * 0.48);
    ctx.stroke();
    ctx.restore();
  }

  drawExpressiveBrow(ctx, rad, side, expr.browStyle, isStrictGothic);
  ctx.restore();
}

function nmBlush(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha = 0.55): void {
  const g = ctx.createRadialGradient(x, y, 0.5, x, y, Math.max(rx, ry));
  g.addColorStop(0, `rgba(251, 113, 133, ${alpha})`);
  g.addColorStop(1, 'rgba(251, 113, 133, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function nmCuteMouth(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: string,
  reaction: HoldReactionStyle | null,
  hold: number,
  moodTone: CreatureMoodTone = 'base'
): void {
  const expr = getCreatureFacialExpression(reaction, hold, moodTone);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.55;
  ctx.lineCap = 'round';

  if (expr.mouthStyle === 'happy_open' || expr.mouthStyle === 'fierce_grin') {
    const isFierce = expr.mouthStyle === 'fierce_grin';
    ctx.fillStyle = isFierce ? '#be123c' : '#fb7185';
    ctx.beginPath();
    ctx.moveTo(-4.0, -0.3);
    ctx.quadraticCurveTo(0, isFierce ? 5.6 : 4.8, 4.0, -0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (isFierce) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-2.7, -0.2);
      ctx.lineTo(-1.8, 2.0);
      ctx.lineTo(-0.9, -0.2);
      ctx.moveTo(0.9, -0.2);
      ctx.lineTo(1.8, 2.0);
      ctx.lineTo(2.7, -0.2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (expr.mouthStyle === 'sweet_smile') {
    ctx.beginPath();
    ctx.moveTo(-3.8, -0.2);
    ctx.quadraticCurveTo(0, 3.8, 3.8, -0.2);
    ctx.stroke();
  } else if (expr.mouthStyle === 'shy_wavy') {
    ctx.beginPath();
    ctx.moveTo(-3.4, 0.8);
    ctx.quadraticCurveTo(-1.7, -0.9, 0, 0.8);
    ctx.quadraticCurveTo(1.7, 2.2, 3.4, 0.4);
    ctx.stroke();
  } else if (expr.mouthStyle === 'smirk_side') {
    ctx.beginPath();
    ctx.moveTo(-3.6, 0.9);
    ctx.quadraticCurveTo(0.8, 1.4, 4.2, -1.2);
    ctx.stroke();
  } else if (expr.mouthStyle === 'wow_o') {
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(0, 1.1, 2.4, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr.mouthStyle === 'smug_fang') {
    ctx.beginPath();
    ctx.moveTo(-4.2, 0.2);
    ctx.quadraticCurveTo(0, 3.1, 4.2, -0.6);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(1.3, 0.8);
    ctx.lineTo(2.3, 3.4);
    ctx.lineTo(3.1, 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (moodTone === 'gothic_strict') {
    ctx.beginPath();
    ctx.moveTo(-3.6, 0.4);
    ctx.lineTo(3.6, 0.4);
    ctx.stroke();
  } else if (moodTone === 'minimal') {
    ctx.beginPath();
    ctx.moveTo(-3.0, 0.4);
    ctx.quadraticCurveTo(0, 1.3, 3.0, 0.4);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-3.6, 0);
    ctx.quadraticCurveTo(-1.7, 2.7, 0, 0.6);
    ctx.quadraticCurveTo(1.7, 2.7, 3.6, 0);
    ctx.stroke();
  }
  ctx.restore();
}

function nmWhiskers(ctx: CanvasRenderingContext2D, cx: number, cy: number, spread: number, col: string): void {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.05;
  ctx.lineCap = 'round';
  [-1, 1].forEach((dir) => {
    [-1.8, 0.6, 2.8].forEach((dy, idx) => {
      ctx.beginPath();
      ctx.moveTo(cx + dir * spread, cy + dy * 0.6);
      ctx.quadraticCurveTo(cx + dir * (spread + 5), cy + dy - 0.8, cx + dir * (spread + 9.5), cy + dy + (idx - 1) * 1.4);
      ctx.stroke();
    });
  });
  ctx.restore();
}

function nmRoundedEar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rot: number,
  outerCol: string,
  innerCol: string | null,
  tipCol?: string | null
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = outerCol;
  ctx.beginPath();
  ctx.moveTo(-w * 0.72, 0);
  ctx.bezierCurveTo(-w * 0.9, -h * 0.75, -w * 0.24, -h, 0, -h);
  ctx.bezierCurveTo(w * 0.24, -h, w * 0.9, -h * 0.75, w * 0.72, 0);
  ctx.quadraticCurveTo(0, h * 0.18, -w * 0.72, 0);
  ctx.closePath();
  ctx.fill();
  if (tipCol) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = tipCol;
    ctx.fillRect(-w, -h - 1, w * 2, h * 0.36);
    ctx.restore();
  }
  if (innerCol) {
    ctx.fillStyle = innerCol;
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, -h * 0.1);
    ctx.bezierCurveTo(-w * 0.5, -h * 0.58, -w * 0.14, -h * 0.74, 0, -h * 0.74);
    ctx.bezierCurveTo(w * 0.14, -h * 0.74, w * 0.5, -h * 0.58, w * 0.42, -h * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function nmPlushTorso(
  ctx: CanvasRenderingContext2D,
  topY: number,
  botY: number,
  topW: number,
  botW: number,
  fillStyle: string | CanvasGradient
): void {
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(0, topY);
  ctx.bezierCurveTo(topW * 1.12, topY, botW * 1.18, (topY + botY) * 0.55, botW * 0.86, botY - 4);
  ctx.quadraticCurveTo(0, botY + 6, -botW * 0.86, botY - 4);
  ctx.bezierCurveTo(-botW * 1.18, (topY + botY) * 0.55, -topW * 1.12, topY, 0, topY);
  ctx.closePath();
  ctx.fill();
}

function nmLegs(
  ctx: CanvasRenderingContext2D,
  t: number,
  gait: number,
  n: number,
  spread: number,
  y: number,
  w: number,
  h: number,
  col: string,
  pad: string | null,
  waveHands: boolean
): void {
  const freq = 3.6 * Math.max(0.65, Math.min(1.4, gait || 1));
  for (let i = 0; i < n; i++) {
    const phase = i % 2 === 0 ? 1 : -1;
    const step = Math.sin(t * freq + i * 0.8) * 5.8 * phase;
    const lift = Math.max(0, Math.cos(t * freq + i * 0.8)) * (waveHands ? 7.0 : 3.8);
    const x = (i - (n - 1) / 2) * spread + step * 0.32;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x, y - lift, w, h, phase * 0.14, 0, Math.PI * 2);
    ctx.fill();
    if (pad) {
      ctx.fillStyle = pad;
      ctx.beginPath();
      ctx.arc(x, y - lift + 1, Math.max(1.8, w * 0.36), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function nmWing(
  ctx: CanvasRenderingContext2D,
  style: LandCreatureSpecLike['wingStyle'],
  flap: number,
  main: string,
  dark: string
): void {
  ctx.save();
  if (style === 'bat') {
    [-1, 1].forEach((d) => {
      const g = ctx.createLinearGradient(0, -32, d * 74, 16);
      g.addColorStop(0, main);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(d * 9, -2);
      ctx.bezierCurveTo(d * 34, -42 + flap, d * 64, -26 + flap * 0.6, d * 74, -2 + flap * 0.35);
      ctx.quadraticCurveTo(d * 56, 15 - flap * 0.2, d * 42, 9);
      ctx.quadraticCurveTo(d * 30, 22 - flap * 0.15, d * 21, 11);
      ctx.quadraticCurveTo(d * 14, 16, d * 9, 8);
      ctx.closePath();
      ctx.fill();
      // Wing finger veins for anatomical bat realism
      ctx.strokeStyle = 'rgba(233, 213, 255, 0.35)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(d * 14, -4);
      ctx.lineTo(d * 68, -4 + flap * 0.35);
      ctx.moveTo(d * 24, -10 + flap * 0.35);
      ctx.lineTo(d * 42, 9);
      ctx.moveTo(d * 24, -10 + flap * 0.35);
      ctx.lineTo(d * 21, 11);
      ctx.stroke();
    });
  } else if (style === 'feather') {
    [-1, 1].forEach((d) => {
      const g = ctx.createRadialGradient(d * 24, 0, 4, d * 34, 4, 46);
      g.addColorStop(0, main);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(d * 13, -4);
      ctx.bezierCurveTo(d * 46, -30 + flap * 0.7, d * 66, -4 + flap * 0.4, d * 48, 18 + flap * 0.2);
      ctx.quadraticCurveTo(d * 28, 24, d * 11, 12);
      ctx.closePath();
      ctx.fill();
      // Layered primary feather strokes
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.28)';
      ctx.lineWidth = 1.2;
      for (let f = 0; f < 3; f++) {
        ctx.beginPath();
        ctx.moveTo(d * (20 + f * 9), -4 + flap * 0.22);
        ctx.lineTo(d * (34 + f * 9), 12 + f * 2 + flap * 0.15);
        ctx.stroke();
      }
    });
  } else if (style === 'jet') {
    const flame = 12 + Math.abs(flap) * 0.45;
    [-1, 1].forEach((d) => {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.roundRect(d > 0 ? 15 : -35, -2, 20, 20, 9);
      ctx.fill();
      const grd = ctx.createRadialGradient(d * 25, 22, 2, d * 25, 22 + flame * 0.5, flame);
      grd.addColorStop(0, '#fef08a');
      grd.addColorStop(0.5, '#38bdf8');
      grd.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(d * 25, 22 + flame * 0.35, flame * 0.65, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (style === 'pixie') {
    [-1, 1].forEach((d) => {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(d * 32, -4 + flap * 0.35, 22, 10.5, d * -0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(d * 24, 10 + flap * 0.2, 14, 7, d * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (style === 'moth') {
    [-1, 1].forEach((d) => {
      // Forewing (velvet plum with golden rim & crimson eyespot)
      const fg = ctx.createRadialGradient(d * 24, -6, 3, d * 34, -4, 38);
      fg.addColorStop(0, '#4c0519');
      fg.addColorStop(0.65, '#311042');
      fg.addColorStop(1, '#12041c');
      ctx.fillStyle = fg;
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(d * 6, -4);
      ctx.bezierCurveTo(d * 26, -34 + flap * 0.7, d * 58, -28 + flap * 0.55, d * 54, -2 + flap * 0.3);
      ctx.bezierCurveTo(d * 48, 12, d * 24, 10, d * 6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Hindwing with scalloped lunar tail
      ctx.fillStyle = '#240a34';
      ctx.beginPath();
      ctx.moveTo(d * 6, 4);
      ctx.bezierCurveTo(d * 30, 6, d * 42, 22 - flap * 0.2, d * 26, 30 - flap * 0.2);
      ctx.quadraticCurveTo(d * 18, 22, d * 6, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson-gold eyespot on forewing
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(d * 34, -8 + flap * 0.38, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(d * 34, -8 + flap * 0.38, 2.3, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.restore();
}

/**
 * Anatomically authentic, expressive renderers for all land & air NeuroMint creatures.
 */
export function drawLandOrAirCreature(
  ctx: CanvasRenderingContext2D,
  spec: LandCreatureSpecLike,
  t: number,
  g: number,
  blink: number,
  lx: number,
  ly: number,
  turn: TurnTransform,
  reaction: HoldReactionStyle | null,
  hold: number,
  flap: number,
  moodTone: CreatureMoodTone = 'base'
): void {
  const k = spec.kind;
  const shift = turn.faceShift * 3.4;
  const profile = 1 - turn.frontFactor;

  if (spec.wingStyle && spec.wingStyle !== 'origami') {
    const wingMain =
      k === 'gothic_vampire_bat'
        ? '#6b21a8'
        : k === 'gothic_gargoyle'
          ? '#64748b'
          : k === 'gothic_raven'
            ? '#312e81'
            : k === 'disney_owl'
              ? '#d97706'
              : k === 'pixar_astro_bot'
                ? '#475569'
                : '#e0f2fe';
    const wingDark =
      k === 'gothic_vampire_bat'
        ? '#2e1065'
        : k === 'gothic_gargoyle'
          ? '#1e293b'
          : k === 'gothic_raven'
            ? '#0f172a'
            : '#78350f';
    nmWing(ctx, spec.wingStyle, flap, wingMain, wingDark);
  }

  // =========================================================================
  // 1. HEDGEHOG (Redesigned! Dense layered sharp spiky quills, rounded ears,
  //    tapered snout with glossy black button nose, whiskers, paws & autumn leaf)
  // =========================================================================
  if (k === 'pixar_hedgehog') {
    const noseX = 11 * profile + shift * 1.45;
    const ruffX = -4 * profile;
    const quillTwitch = Math.sin(t * (hold > 0.3 ? 10 : 3)) * 0.04;

    // 1. Dense 3-layer spiky quill mantle fanning across back & crown
    ctx.save();
    ctx.translate(ruffX, 5);
    const drawQuillRow = (
      count: number,
      baseR: number,
      tipR: number,
      startA: number,
      endA: number,
      fillCol: string,
      tipCol: string | null
    ) => {
      for (let i = 0; i < count; i++) {
        const f = i / Math.max(1, count - 1);
        const ang = startA + f * (endA - startA) + Math.sin(i * 1.7) * 0.03 + quillTwitch * (i % 2 === 0 ? 1 : -1);
        const spreadA = 0.145;
        const bx1 = Math.cos(ang - spreadA) * baseR;
        const by1 = Math.sin(ang - spreadA) * baseR * 0.92;
        const bx2 = Math.cos(ang + spreadA) * baseR;
        const by2 = Math.sin(ang + spreadA) * baseR * 0.92;
        const tx = Math.cos(ang) * (tipR + (i % 2) * 2.4);
        const ty = Math.sin(ang) * (tipR + (i % 2) * 2.4) * 0.92;

        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.moveTo(bx1, by1);
        ctx.lineTo(tx, ty);
        ctx.lineTo(bx2, by2);
        ctx.closePath();
        ctx.fill();

        if (tipCol) {
          ctx.fillStyle = tipCol;
          ctx.beginPath();
          ctx.moveTo(bx1 * 0.35 + tx * 0.65, by1 * 0.35 + ty * 0.65);
          ctx.lineTo(tx, ty);
          ctx.lineTo(bx2 * 0.35 + tx * 0.65, by2 * 0.35 + ty * 0.65);
          ctx.closePath();
          ctx.fill();
        }
      }
    };

    // Dark espresso outer back quills
    drawQuillRow(17, 17, 34, Math.PI * 0.72, Math.PI * 2.02, '#3b1d0a', '#d97706');
    // Warm chestnut mid-layer quills
    drawQuillRow(13, 14, 29, Math.PI * 0.82, Math.PI * 1.94, '#6b3410', '#fef3c7');
    // Crown highlight spines peeking forward
    drawQuillRow(9, 12, 24, Math.PI * 0.96, Math.PI * 1.82, '#854d0e', '#fffbeb');

    // Solid dark spine-coat base dome
    const coatGrad = ctx.createRadialGradient(-4, -4, 4, 0, 2, 24);
    coatGrad.addColorStop(0, '#78350f');
    coatGrad.addColorStop(1, '#3b1d0a');
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.ellipse(-2, 2, 23, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute miniature autumn maple leaf perched in the quills
    ctx.save();
    ctx.translate(-12, -16);
    ctx.rotate(-0.42 + Math.sin(t * 2.4) * 0.08);
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.2, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(-2, -3, 4.5, 2.2, -0.6, 0, Math.PI * 2);
    ctx.ellipse(2, -3, 4.5, 2.2, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(5, 3, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // 2. Cute rounded hedgehog ears peeking along the quill hairline
    nmRoundedEar(ctx, -10 + shift * 0.5, -10, 6.5, 10.5, -0.45, '#b45309', '#fecdd3');
    nmRoundedEar(ctx, 10 + shift * 0.5, -10, 6.5, 10.5, 0.45, '#b45309', '#fecdd3');

    // 3. Soft warm cream belly & face mask
    const fg = ctx.createRadialGradient(2 + shift * 0.4, 2, 3, 1, 11, 23);
    fg.addColorStop(0, '#fffbeb');
    fg.addColorStop(0.55, '#fde68a');
    fg.addColorStop(1, '#d97706');
    nmPlushTorso(ctx, -11, 27, 16.5, 20, fg);

    // Inner soft vanilla cream chest patch
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(shift * 0.5, 16, 11.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Tiny hedgehog paws with pink toe pads
    nmLegs(ctx, t, g, 4, 9.2, 27.5, 4.8, 3.5, '#92400e', '#fecdd3', hold > 0.3);

    // 5. Tapered hedgehog snout protruding toward facing direction
    ctx.save();
    const snoutGrad = ctx.createRadialGradient(noseX * 0.65, 4, 1, noseX * 0.5, 6, 11);
    snoutGrad.addColorStop(0, '#fffbeb');
    snoutGrad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = snoutGrad;
    ctx.beginPath();
    ctx.moveTo(-5 + shift, 2);
    ctx.quadraticCurveTo(noseX * 0.55, 0, noseX + 1.5, 5.2);
    ctx.quadraticCurveTo(noseX * 0.55, 11.2, -5 + shift, 9.2);
    ctx.closePath();
    ctx.fill();

    // Glossy round black button nose + specular highlight dot
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(noseX + 1.6, 5.1, 3.6, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(noseX + 0.6, 4.0, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Delicate whiskers, rosy cheeks, bright dark eyes & sweet smile
    nmWhiskers(ctx, noseX * 0.55, 6.2, 5.5, 'rgba(120, 53, 15, 0.55)');
    nmBlush(ctx, -8.5 + shift, 5.2, 4.4, 2.8, 0.58);
    nmBlush(ctx, 9.5 + shift, 5.2, 4.4, 2.8, 0.58);
    nmEye(ctx, -4.8 + shift, -1.2, 4.6, '#1e293b', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.2 + shift, -1.2, 4.6, '#1e293b', lx, ly, blink, false, reaction, hold);
    nmCuteMouth(ctx, noseX * 0.45, 9.4, '#78350f', reaction, hold);
    return;
  }

  // =========================================================================
  // 2. FOX (Pointed snout, white cheek ruff, black ear tips, huge white-tipped tail)
  // =========================================================================
  if (k === 'pixar_fox' || k === 'minimal_arctic_fox') {
    const arctic = k === 'minimal_arctic_fox';
    const wag = Math.sin(t * (2.6 + hold * 4.5)) * 0.28;
    ctx.save();
    ctx.translate(-16 * (1 - turn.frontFactor * 0.6), 16);
    ctx.rotate(-0.42 + wag);
    const tg = ctx.createLinearGradient(0, 6, 4, -48);
    if (arctic) {
      tg.addColorStop(0, '#cbd5e1');
      tg.addColorStop(0.55, '#f8fafc');
      tg.addColorStop(1, '#ffffff');
    } else {
      tg.addColorStop(0, '#c2410c');
      tg.addColorStop(0.62, '#f97316');
      tg.addColorStop(0.84, '#fff7ed');
      tg.addColorStop(1, '#ffffff');
    }
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-19, -14, -15, -45, 4, -52);
    ctx.bezierCurveTo(23, -41, 20, -10, 8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const bg = ctx.createRadialGradient(-4, -2, 4, 2, 12, 34);
    if (arctic) {
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.6, '#f1f5f9');
      bg.addColorStop(1, '#94a3b8');
    } else {
      bg.addColorStop(0, '#fed7aa');
      bg.addColorStop(0.5, '#f97316');
      bg.addColorStop(1, '#c2410c');
    }
    nmPlushTorso(ctx, -16, 28, 18.5, 22.5, bg);

    // Crisp fox white cheek fluff + chest ruff
    ctx.fillStyle = arctic ? '#ffffff' : '#fff7ed';
    ctx.beginPath();
    ctx.ellipse(shift * 0.45, 14, 13, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-9 + shift, 3, 7.5, 5, -0.25, 0, Math.PI * 2);
    ctx.ellipse(10 + shift, 3, 7.5, 5, 0.25, 0, Math.PI * 2);
    ctx.fill();

    nmRoundedEar(
      ctx,
      -10.5 + shift * 0.3,
      -14,
      10,
      23,
      -0.36,
      arctic ? '#e2e8f0' : '#ea580c',
      arctic ? '#bae6fd' : '#fed7aa',
      arctic ? '#64748b' : '#1e293b'
    );
    nmRoundedEar(
      ctx,
      11.5 + shift * 0.3,
      -14,
      10,
      23,
      0.36,
      arctic ? '#f1f5f9' : '#f97316',
      arctic ? '#bae6fd' : '#fed7aa',
      arctic ? '#64748b' : '#1e293b'
    );
    nmLegs(ctx, t, g, 4, 10, 28, 5.8, 4.4, arctic ? '#94a3b8' : '#1e293b', arctic ? '#e2e8f0' : '#fed7aa', hold > 0.3);

    // Pointed triangular fox snout + shiny black nose
    ctx.fillStyle = arctic ? '#ffffff' : '#fff7ed';
    ctx.beginPath();
    ctx.moveTo(-6 + shift, 0);
    ctx.quadraticCurveTo(1 + shift * 1.25, -1, 7 + shift * 1.25, 3);
    ctx.quadraticCurveTo(1 + shift * 1.25, 8.5, -6 + shift, 5);
    ctx.closePath();
    ctx.fill();

    nmWhiskers(ctx, 1 + shift, 3.5, 7.5, arctic ? 'rgba(100,116,139,0.5)' : 'rgba(124,45,18,0.45)');
    nmBlush(ctx, -10 + shift, 2.2, 5.0, 3.2, hold > 0.3 ? 0.78 : 0.42);
    nmBlush(ctx, 11 + shift, 2.2, 5.0, 3.2, hold > 0.3 ? 0.78 : 0.42);
    nmEye(ctx, -5.5 + shift, -4.2, 5.1, arctic ? '#38bdf8' : '#0ea5e9', lx, ly, blink, false, reaction, hold, moodTone);
    nmEye(ctx, 6.5 + shift, -4.2, 5.1, arctic ? '#38bdf8' : '#0ea5e9', lx, ly, blink, false, reaction, hold, moodTone);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(1.2 + shift * 1.25, 2.2, 3.2, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0.5 + shift * 1.25, 1.5, 0.85, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, 1 + shift * 1.15, 5.5, arctic ? '#475569' : '#7c2d12', reaction, hold, moodTone);
    return;
  }

  // =========================================================================
  // 3. NEW: PEMBROKE CORGI (Standard theme — big rounded ears, white chest ruff & blaze, happy tongue, nub tail)
  // =========================================================================
  if (k === 'base_corgi') {
    const wag = Math.sin(t * (hold > 0.3 ? 11 : 5)) * 4;
    // Cute bobbing fluffy corgi nub tail
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(-18 * profile, 17 + wag * 0.35, 6.5, 5, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Big iconic upright rounded corgi ears
    nmRoundedEar(ctx, -12 + shift * 0.25, -13, 10.5, 22, -0.34, '#ea580c', '#fed7aa');
    nmRoundedEar(ctx, 12 + shift * 0.25, -13, 10.5, 22, 0.34, '#ea580c', '#fed7aa');

    // Warm golden-ginger plush corgi body
    const bg = ctx.createRadialGradient(-4, -3, 4, 0, 12, 34);
    bg.addColorStop(0, '#fdba74');
    bg.addColorStop(0.55, '#f97316');
    bg.addColorStop(1, '#c2410c');
    nmPlushTorso(ctx, -16, 27, 19.5, 24.5, bg);

    // Classic white corgi chest ruff + forehead blaze + muzzle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(shift * 0.45, 15, 15, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0.5 + shift, -10, 3.2, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0.5 + shift * 1.1, 3.5, 11, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stubby white corgi paws
    nmLegs(ctx, t, g, 4, 11, 28, 6.0, 3.8, '#ffffff', '#fecdd3', hold > 0.3);
    nmBlush(ctx, -10.5 + shift, 2.5, 4.8, 3.0, 0.55);
    nmBlush(ctx, 11 + shift, 2.5, 4.8, 3.0, 0.55);
    nmEye(ctx, -6 + shift, -4.5, 5.1, '#78350f', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.8 + shift, -4.5, 5.1, '#78350f', lx, ly, blink, false, reaction, hold);

    // Glossy heart-oval corgi nose + happy pink panting tongue
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0.6 + shift * 1.15, 1.5, 3.3, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(0.6 + shift * 1.15, 7.2, 2.6, 3.6 + Math.sin(t * 7) * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, 0.6 + shift * 1.15, 4.8, '#7c2d12', reaction, hold);
    return;
  }

  // =========================================================================
  // 4. NEW: RED PANDA (Standard theme — rust-red fur, white face mask & eyebrows, long ringed bushy tail!)
  // =========================================================================
  if (k === 'base_red_panda') {
    const wag = Math.sin(t * (2.6 + hold * 4)) * 0.22;
    // Iconic thick striped red panda tail
    ctx.save();
    ctx.translate(-17 * (1 - turn.frontFactor * 0.55), 17);
    ctx.rotate(-0.4 + wag);
    ctx.fillStyle = '#c2410c';
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-18, -10, -16, -42, 3, -46);
    ctx.bezierCurveTo(20, -38, 18, -8, 8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#7c2d12';
    for (let s = -40; s <= 0; s += 11) {
      ctx.fillRect(-20, s, 40, 4.5);
    }
    ctx.restore();
    ctx.restore();

    // White-rimmed rounded red panda ears
    nmRoundedEar(ctx, -11 + shift * 0.3, -12, 8.8, 13.5, -0.38, '#ffffff', '#9a3412');
    nmRoundedEar(ctx, 11 + shift * 0.3, -12, 8.8, 13.5, 0.38, '#ffffff', '#9a3412');

    // Rich cinnamon-rust torso & dark chocolate belly
    const bg = ctx.createRadialGradient(-4, -4, 4, 0, 10, 34);
    bg.addColorStop(0, '#fb923c');
    bg.addColorStop(0.55, '#c2410c');
    bg.addColorStop(1, '#451a03');
    nmPlushTorso(ctx, -16, 28, 19.5, 23, bg);

    // Dark espresso belly & paws (real red panda anatomy!)
    ctx.fillStyle = '#29150b';
    ctx.beginPath();
    ctx.ellipse(shift * 0.4, 17, 13, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Signature white cheek bands, muzzle, and white eyebrow dots
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(-10 + shift, 2.5, 6.2, 4.2, -0.25, 0, Math.PI * 2);
    ctx.ellipse(10.5 + shift, 2.5, 6.2, 4.2, 0.25, 0, Math.PI * 2);
    ctx.ellipse(0.3 + shift, 4.2, 6.8, 5.2, 0, 0, Math.PI * 2);
    ctx.ellipse(-6 + shift, -9.8, 3.0, 1.8, -0.2, 0, Math.PI * 2);
    ctx.ellipse(6.5 + shift, -9.8, 3.0, 1.8, 0.2, 0, Math.PI * 2);
    ctx.fill();

    nmLegs(ctx, t, g, 4, 10, 28, 6.0, 4.4, '#1c1008', '#a16207', hold > 0.3);
    nmEye(ctx, -5.8 + shift, -3.8, 4.8, '#451a03', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.2 + shift, -3.8, 4.8, '#451a03', lx, ly, blink, false, reaction, hold);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0.3 + shift * 1.15, 2.2, 3.0, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, 0.3 + shift * 1.15, 5.5, '#451a03', reaction, hold);
    return;
  }

  // =========================================================================
  // 5. DISNEY FAWN (Branching organic antlers, leafy ears, spotted coat, slender muzzle, dainty hooves & white tail)
  // =========================================================================
  if (k === 'disney_fawn') {
    const headShift = shift * 0.65;
    // Little fluffy white deer tail
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.ellipse(-18 * profile, 14, 5.8, 4.4, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted graceful branching antlers ("рожки") rising naturally from the crown between ears
    [-1, 1].forEach((dir) => {
      ctx.save();
      ctx.translate(dir * 5.2 + headShift * 0.45, -14.5);
      // Warm velvet-wood antler outline + highlight
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Shadow/outline pass
      ctx.strokeStyle = '#5c2d0c';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(dir * 3.5, -7.5, dir * 10.5, -12, dir * 12.5, -20.5);
      ctx.moveTo(dir * 5.2, -8.8);
      ctx.quadraticCurveTo(dir * 1.5, -13.5, dir * 2.5, -18.5);
      ctx.moveTo(dir * 9.5, -14.0);
      ctx.quadraticCurveTo(dir * 14.2, -14.8, dir * 16.5, -17.8);
      ctx.stroke();

      // Inner warm bone-antler ivory pass
      ctx.strokeStyle = '#e7cfa8';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(dir * 3.5, -7.5, dir * 10.5, -12, dir * 12.5, -20.5);
      ctx.moveTo(dir * 5.2, -8.8);
      ctx.quadraticCurveTo(dir * 1.5, -13.5, dir * 2.5, -18.5);
      ctx.moveTo(dir * 9.5, -14.0);
      ctx.quadraticCurveTo(dir * 14.2, -14.8, dir * 16.5, -17.8);
      ctx.stroke();

      // Pedicle tuft base
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.ellipse(0, 0.4, 2.5, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Large expressive deer ears set slightly lower & outward from the antlers
    nmRoundedEar(ctx, -13.5 + headShift * 0.3, -10.5, 7.6, 17.5, -0.78, '#b45309', '#fde68a');
    nmRoundedEar(ctx, 13.5 + headShift * 0.3, -10.5, 7.6, 17.5, 0.78, '#b45309', '#fde68a');

    // Slender deer torso & graceful neck
    const bg = ctx.createRadialGradient(-4, -4, 4, 0, 12, 34);
    bg.addColorStop(0, '#fef3c7');
    bg.addColorStop(0.45, '#d97706');
    bg.addColorStop(1, '#92400e');
    nmPlushTorso(ctx, -16, 27, 15.5, 20.5, bg);

    // Unmistakable creamy-white fawn spots across shoulders/haunches
    ctx.fillStyle = 'rgba(255, 251, 235, 0.9)';
    [[-11.5, 7.5, 2.5], [-14.5, 13, 2.1], [-8.5, 13.5, 1.9], [11.5, 8, 2.4], [14, 14, 1.9], [-12, 18, 1.7]].forEach(([sx, sy, sr]) => {
      ctx.beginPath();
      ctx.arc(sx - shift * 0.25, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    });

    // Soft creamy chest & slender fawn throat
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.ellipse(shift * 0.45, 15.5, 9.2, 9.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dainty cloven dark hooves on slender deer legs
    nmLegs(ctx, t, g, 4, 9.5, 28.5, 4.2, 5.2, '#78350f', '#1c1917', hold > 0.3);

    // Soft pale muzzle patch & dark bridge
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(0.4 + shift * 1.1, 3.0, 6.2, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    nmBlush(ctx, -9.8 + shift, 1.2, 4.6, 3.0, 0.56);
    nmBlush(ctx, 10.6 + shift, 1.2, 4.6, 3.0, 0.56);
    nmEye(ctx, -5.6 + shift, -4.8, 5.1, '#15803d', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.4 + shift, -4.8, 5.1, '#15803d', lx, ly, blink, false, reaction, hold);
    ctx.fillStyle = '#29150b';
    ctx.beginPath();
    ctx.ellipse(0.5 + shift * 1.15, 1.4, 2.9, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, 0.5 + shift * 1.1, 4.9, '#78350f', reaction, hold);
    return;
  }

  // =========================================================================
  // 6. CHUBBY TABBY CAT & GOTHIC BLACK CAT (Curling tail, whiskers, tabby stripes / crescent + ruby collar)
  // =========================================================================
  if (k === 'pixar_chubby_cat' || k === 'gothic_black_cat') {
    const gothic = k === 'gothic_black_cat';
    const tailWag = Math.sin(t * (2.6 + hold * 4)) * 6;
    // Animated curling feline tail behind body
    ctx.save();
    ctx.strokeStyle = gothic ? '#1e1b4b' : '#64748b';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14 * profile, 20);
    ctx.bezierCurveTo(-28 * profile - 10, 14, -30 * profile - 8, -8 + tailWag, -18 * profile - 6, -12 + tailWag);
    ctx.stroke();
    ctx.restore();

    const earCol = gothic ? '#1e1b4b' : '#64748b';
    const inCol = gothic ? '#be123c' : '#fecdd3';
    nmRoundedEar(ctx, -11, -11, 8.5, 16.5, -0.34, earCol, inCol);
    nmRoundedEar(ctx, 11, -11, 8.5, 16.5, 0.34, earCol, inCol);
    const cg = ctx.createRadialGradient(-4, -4, 4, 0, 12, 34);
    cg.addColorStop(0, gothic ? '#4338ca' : '#e2e8f0');
    cg.addColorStop(0.55, gothic ? '#1e1b4b' : '#94a3b8');
    cg.addColorStop(1, gothic ? '#090d16' : '#475569');
    nmPlushTorso(ctx, -16, 28, gothic ? 18 : 20, gothic ? 21 : 25, cg);

    if (!gothic) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(shift * 0.4, 16, 13, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Tabby forehead stripes
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      [-3, 0, 3].forEach((dx) => {
        ctx.beginPath();
        ctx.moveTo(dx + shift, -14.5);
        ctx.lineTo(dx + shift, -10.5);
        ctx.stroke();
      });
    } else {
      // Glowing golden crescent forehead mark + ruby collar with golden bell
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(shift, -11, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(shift - 1.3, -11.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#be123c';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(shift * 0.4, 8, 12, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(shift * 0.5, 19.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    nmLegs(ctx, t, g, 4, 10.5, 28, 6.0, 4.3, gothic ? '#090d16' : '#475569', '#fecdd3', hold > 0.3);
    nmWhiskers(ctx, shift, 2.8, 9.5, gothic ? 'rgba(226,232,240,0.65)' : 'rgba(51,65,85,0.6)');
    if (!gothic) {
      nmBlush(ctx, -11 + shift, 2, 5.0, 3.0, 0.6);
      nmBlush(ctx, 11 + shift, 2, 5.0, 3.0, 0.6);
    }
    nmEye(ctx, -6 + shift, -4, 5.4, gothic ? '#facc15' : '#10b981', lx, ly, blink, gothic, reaction, hold, gothic ? 'gothic_strict' : moodTone);
    nmEye(ctx, 6 + shift, -4, 5.4, gothic ? '#facc15' : '#10b981', lx, ly, blink, gothic, reaction, hold, gothic ? 'gothic_strict' : moodTone);
    // Cute triangular cat nose
    ctx.fillStyle = gothic ? '#fda4af' : '#fb7185';
    ctx.beginPath();
    ctx.moveTo(shift - 2.6, 1.0);
    ctx.lineTo(shift + 2.6, 1.0);
    ctx.lineTo(shift, 3.4);
    ctx.closePath();
    ctx.fill();
    nmCuteMouth(ctx, shift, 5.2, gothic ? '#e2e8f0' : '#334155', reaction, hold, gothic ? 'gothic_strict' : moodTone);
    return;
  }

  // =========================================================================
  // 7. NEW: VELVET KOALA (Neomorph theme — iconic fluffy round ears, large oval charcoal nose, eucalyptus leaf!)
  // =========================================================================
  if (k === 'neo_koala') {
    // Huge fluffy round koala ears with white fur tufts
    [-1, 1].forEach((d) => {
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(d * 17 + shift * 0.25, -8, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(d * 16 + shift * 0.25, -7.5, 6.8, 0, Math.PI * 2);
      ctx.fill();
    });

    const kg = ctx.createRadialGradient(-4, -4, 4, 0, 12, 34);
    kg.addColorStop(0, '#e2e8f0');
    kg.addColorStop(0.55, '#94a3b8');
    kg.addColorStop(1, '#475569');
    nmPlushTorso(ctx, -17, 28, 19.5, 23, kg);

    // Cream plush tummy
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(shift * 0.4, 15.5, 13, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute eucalyptus leaf held in paw
    ctx.save();
    ctx.translate(10 + shift * 0.5, 15);
    ctx.rotate(-0.4 + Math.sin(t * 2.5) * 0.14);
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(4, -7);
    ctx.stroke();
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.ellipse(5, -6, 5.2, 3.2, -0.5, 0, Math.PI * 2);
    ctx.ellipse(1, -1, 4.4, 2.8, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    nmLegs(ctx, t, g, 4, 10, 28, 5.8, 4.4, '#64748b', '#cbd5e1', hold > 0.3);
    nmBlush(ctx, -10.5 + shift, 3, 4.6, 3.0, 0.52);
    nmBlush(ctx, 11 + shift, 3, 4.6, 3.0, 0.52);
    nmEye(ctx, -7 + shift, -3.8, 4.5, '#1e293b', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 7.2 + shift, -3.8, 4.5, '#1e293b', lx, ly, blink, false, reaction, hold);

    // Unmistakable large sculpted charcoal-black oval koala nose
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(0.2 + shift * 1.15, 0.2, 4.3, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-1 + shift * 1.15, -2.0, 1.3, 2.0, -0.2, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, 0.2 + shift * 1.1, 8.0, '#334155', reaction, hold);
    return;
  }

  // =========================================================================
  // 8. NEW: SHIBA INU (Neomorph theme — sesame-amber coat, curled donut tail, cream urajiro cheeks & eyebrows!)
  // =========================================================================
  if (k === 'neo_shiba') {
    const wag = Math.sin(t * (3.4 + hold * 5)) * 0.22;
    // Iconic curled Shiba donut tail
    ctx.save();
    ctx.translate(-16 * profile, 12);
    ctx.rotate(wag);
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0.4, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 6.8, 0.7, Math.PI * 1.55);
    ctx.stroke();
    ctx.restore();

    nmRoundedEar(ctx, -11 + shift * 0.25, -13, 8.5, 16, -0.26, '#d97706', '#fef3c7');
    nmRoundedEar(ctx, 11 + shift * 0.25, -13, 8.5, 16, 0.26, '#d97706', '#fef3c7');

    const sg = ctx.createRadialGradient(-4, -4, 4, 0, 12, 34);
    sg.addColorStop(0, '#fcd34d');
    sg.addColorStop(0.55, '#d97706');
    sg.addColorStop(1, '#92400e');
    nmPlushTorso(ctx, -16, 28, 19.5, 23, sg);

    // Cream Shiba urajiro face cheeks, chest & eyebrow beans
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(shift * 0.4, 15, 14, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(-8.5 + shift, 3.2, 8.2, 5.2, -0.15, 0, Math.PI * 2);
    ctx.ellipse(9 + shift, 3.2, 8.2, 5.2, 0.15, 0, Math.PI * 2);
    ctx.ellipse(-5.5 + shift, -9.8, 2.5, 1.5, -0.2, 0, Math.PI * 2);
    ctx.ellipse(6.0 + shift, -9.8, 2.5, 1.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    nmLegs(ctx, t, g, 4, 10, 28, 5.8, 4.2, '#fef3c7', '#fecdd3', hold > 0.3);
    nmBlush(ctx, -10.5 + shift, 2.8, 4.6, 2.8, 0.5);
    nmBlush(ctx, 11 + shift, 2.8, 4.6, 2.8, 0.5);
    nmEye(ctx, -5.8 + shift, -4.2, 4.9, '#451a03', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.2 + shift, -4.2, 4.9, '#451a03', lx, ly, blink, false, reaction, hold);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0.3 + shift * 1.15, 1.8, 3.0, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, 0.3 + shift * 1.1, 5.2, '#78350f', reaction, hold);
    return;
  }

  // =========================================================================
  // 9. DISNEY BUNNY (Long expressive ears, pink Y-nose, whiskers, fluffy cotton tail!)
  // =========================================================================
  if (k === 'disney_bunny') {
    const flop = Math.sin(t * (2.6 + hold * 4)) * 0.18;
    // Fluffy white cotton-ball bunny tail peeking behind
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-18 * profile, 19, 6.5, 0, Math.PI * 2);
    ctx.fill();

    nmRoundedEar(ctx, -8, -14, 7.2, 26, -0.22 - flop, '#fb7185', '#ffe4e6');
    nmRoundedEar(ctx, 8, -14, 7.2, 26, 0.22 + flop, '#fb7185', '#ffe4e6');
    const bg = ctx.createRadialGradient(-4, -4, 4, 0, 12, 32);
    bg.addColorStop(0, '#ffe4e6');
    bg.addColorStop(0.55, '#fb7185');
    bg.addColorStop(1, '#be123c');
    nmPlushTorso(ctx, -16, 28, 18, 22, bg);
    ctx.fillStyle = '#fff1f2';
    ctx.beginPath();
    ctx.ellipse(shift * 0.4, 16, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    nmLegs(ctx, t, g, 2, 15, 29, 9.2, 5.0, '#be123c', '#fecdd3', hold > 0.3);
    nmWhiskers(ctx, shift, 2.4, 8.5, 'rgba(159, 18, 57, 0.45)');
    nmBlush(ctx, -10 + shift, 2, 5.0, 3.3, 0.65);
    nmBlush(ctx, 10 + shift, 2, 5.0, 3.3, 0.65);
    nmEye(ctx, -6 + shift, -4, 5.4, '#2563eb', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6 + shift, -4, 5.4, '#2563eb', lx, ly, blink, false, reaction, hold);
    // Cute pink twitching Y-nose
    const twitch = Math.sin(t * 7.5) * 0.5;
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(shift, 1.8 + twitch, 2.6, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, shift, 5.4, '#9f1239', reaction, hold);
    return;
  }

  // =========================================================================
  // 10. NEW: WOODLAND SQUIRREL (Organic theme — huge plumed S-tail, tufted ears, golden acorn!)
  // =========================================================================
  if (k === 'organic_squirrel') {
    const tailBob = Math.sin(t * (3.2 + hold * 4)) * 0.16;
    // Huge curled plumed squirrel tail arching over back
    ctx.save();
    ctx.translate(-12 * profile, 18);
    ctx.rotate(-0.2 + tailBob);
    const tg = ctx.createRadialGradient(-10, -24, 4, -8, -18, 32);
    tg.addColorStop(0, '#fdba74');
    tg.addColorStop(0.55, '#c2410c');
    tg.addColorStop(1, '#7c2d12');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-26, 2, -32, -34, -10, -44);
    ctx.bezierCurveTo(6, -50, 12, -30, 0, -22);
    ctx.bezierCurveTo(-12, -16, -6, -4, 6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Tufted squirrel ears
    nmRoundedEar(ctx, -9.5 + shift * 0.3, -13, 6.8, 15, -0.28, '#b45309', '#fed7aa', '#78350f');
    nmRoundedEar(ctx, 10 + shift * 0.3, -13, 6.8, 15, 0.28, '#b45309', '#fed7aa', '#78350f');

    const sq = ctx.createRadialGradient(-3, -4, 4, 0, 12, 32);
    sq.addColorStop(0, '#fed7aa');
    sq.addColorStop(0.55, '#d97706');
    sq.addColorStop(1, '#9a3412');
    nmPlushTorso(ctx, -16, 28, 17, 20.5, sq);

    // Cream chest & cute golden acorn held in paws
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(shift * 0.5, 16, 11, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Golden acorn with textured cap
    ctx.save();
    ctx.translate(6 + shift * 0.7, 15.5);
    ctx.rotate(0.2);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(0, 2, 4.8, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(0, -1, 5.4, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(1, -9);
    ctx.stroke();
    ctx.restore();

    nmLegs(ctx, t, g, 4, 9.5, 28, 5.2, 3.8, '#9a3412', '#fed7aa', hold > 0.3);
    nmBlush(ctx, -9 + shift, 2.5, 4.4, 2.8, 0.58);
    nmBlush(ctx, 9.5 + shift, 2.5, 4.4, 2.8, 0.58);
    nmEye(ctx, -5 + shift, -4, 5.0, '#451a03', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 5.8 + shift, -4, 5.0, '#451a03', lx, ly, blink, false, reaction, hold);
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.ellipse(0.5 + shift * 1.15, 1.5, 2.6, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, 0.5 + shift * 1.1, 4.8, '#7c2d12', reaction, hold);
    return;
  }

  // =========================================================================
  // 11. NEW: EMERALD TREE FROG (Organic theme — perched top eyes, glossy green skin, wide joyful smile, webbed feet!)
  // =========================================================================
  if (k === 'organic_frog') {
    const ribbit = Math.sin(t * 2.8) * 1.4;
    // Webbed frog hind feet
    [-1, 1].forEach((d) => {
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(d * 17, 25, 9.5, 5.2, d * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      [-3, 0, 3].forEach((tx) => {
        ctx.beginPath();
        ctx.arc(d * 22 + tx * 0.9, 27 + Math.abs(tx) * 0.2, 1.9, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // Plump glossy emerald frog body
    const fg = ctx.createRadialGradient(-4, -2, 4, 0, 12, 32);
    fg.addColorStop(0, '#86efac');
    fg.addColorStop(0.5, '#22c55e');
    fg.addColorStop(1, '#15803d');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(0, 10, 22, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft pale lime vocal belly
    ctx.fillStyle = '#dcfce7';
    ctx.beginPath();
    ctx.ellipse(shift * 0.5, 16 + ribbit * 0.4, 14.5 + ribbit * 0.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Characteristic perched top frog eye domes
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(-10 + shift * 0.7, -8, 8.8, 0, Math.PI * 2);
    ctx.arc(10 + shift * 0.7, -8, 8.8, 0, Math.PI * 2);
    ctx.fill();
    nmEye(ctx, -10 + shift * 0.8, -8.5, 5.5, '#f59e0b', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 10 + shift * 0.8, -8.5, 5.5, '#f59e0b', lx, ly, blink, false, reaction, hold);

    // Wide cheerful frog smile & rosy cheeks
    nmBlush(ctx, -13 + shift, 3, 4.6, 2.8, 0.58);
    nmBlush(ctx, 13 + shift, 3, 4.6, 2.8, 0.58);
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11 + shift, 4);
    ctx.quadraticCurveTo(shift, 10.5, 11 + shift, 4);
    ctx.stroke();

    // Tiny front frog hands
    nmLegs(ctx, t, g, 2, 14, 26, 4.6, 3.2, '#16a34a', '#fbbf24', hold > 0.3);
    return;
  }

  // =========================================================================
  // 12. DISNEY OWL (Feathered ear tufts, facial discs, hooked golden beak, chevron chest feathers, talons)
  // =========================================================================
  if (k === 'disney_owl') {
    nmRoundedEar(ctx, -12, -12, 7.2, 14, -0.44, '#92400e', '#fde68a');
    nmRoundedEar(ctx, 12, -12, 7.2, 14, 0.44, '#92400e', '#fde68a');
    const og = ctx.createRadialGradient(-4, -4, 5, 0, 10, 32);
    og.addColorStop(0, '#fbbf24');
    og.addColorStop(0.55, '#d97706');
    og.addColorStop(1, '#78350f');
    nmPlushTorso(ctx, -16, 26, 20, 22, og);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(shift * 0.4, 15, 13, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Scalloped chevron chest feathers
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    for (let row = 0; row < 2; row++) {
      for (let col = -1; col <= 1; col++) {
        const fx = shift * 0.4 + col * 6.5;
        const fy = 11.5 + row * 5.2;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.5, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    }

    // Golden owl talons
    nmLegs(ctx, t, g, 2, 12, 27, 5.2, 3.8, '#f59e0b', null, hold > 0.3);

    // Distinct feathered owl facial discs
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-6.2 + shift, -3, 9.6, 9.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(6.2 + shift, -3, 9.6, 9.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    nmEye(ctx, -6.2 + shift, -3, 5.6, '#d97706', lx, ly, blink, false, reaction, hold, moodTone);
    nmEye(ctx, 6.2 + shift, -3, 5.6, '#d97706', lx, ly, blink, false, reaction, hold, moodTone);

    // Sharp curved golden owl beak
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(shift - 3.6, 0.5);
    ctx.lineTo(shift + 3.6, 0.5);
    ctx.lineTo(shift, 7.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  // =========================================================================
  // 13. NEW: GOTHIC CROWNED RAVEN (Gothic theme — glossy obsidian feathers, curved beak, ruby eye, golden crown!)
  // =========================================================================
  if (k === 'gothic_raven') {
    const rg = ctx.createRadialGradient(-4, -5, 4, 0, 10, 32);
    rg.addColorStop(0, '#4338ca');
    rg.addColorStop(0.45, '#1e1b4b');
    rg.addColorStop(1, '#090d16');
    nmPlushTorso(ctx, -16, 26, 17, 20, rg);

    // Midnight tail feathers peeking below
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.moveTo(-8, 22);
    ctx.lineTo(-14, 33);
    ctx.lineTo(0, 29);
    ctx.lineTo(14, 33);
    ctx.lineTo(8, 22);
    ctx.closePath();
    ctx.fill();

    // Miniature golden gothic crown perched on head
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-7 + shift * 0.4, -15);
    ctx.lineTo(-9 + shift * 0.4, -24);
    ctx.lineTo(-3 + shift * 0.4, -19);
    ctx.lineTo(shift * 0.4, -26);
    ctx.lineTo(3 + shift * 0.4, -19);
    ctx.lineTo(9 + shift * 0.4, -24);
    ctx.lineTo(7 + shift * 0.4, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing ruby raven eyes with stern gothic lids
    nmEye(ctx, -5.8 + shift, -4.5, 4.8, '#f43f5e', lx, ly, blink, false, reaction, hold, 'gothic_strict');
    nmEye(ctx, 5.8 + shift, -4.5, 4.8, '#f43f5e', lx, ly, blink, false, reaction, hold, 'gothic_strict');

    // Curved obsidian raven beak
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(shift - 3.8, 0.5);
    ctx.quadraticCurveTo(shift + 9 * profile + 4, 0, shift + 10 * profile + 4, 6.2);
    ctx.quadraticCurveTo(shift + 2, 7.2, shift - 3.8, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  // =========================================================================
  // 14. NEW: GOTHIC LUNAR MOTH (Gothic theme — plush velvet body, feathery golden antennae, ornate wings!)
  // =========================================================================
  if (k === 'gothic_moth') {
    // Feathery golden moth antennae
    [-1, 1].forEach((d) => {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d * 4 + shift * 0.4, -14);
      ctx.quadraticCurveTo(d * 10 + shift * 0.4, -26, d * 15 + shift * 0.4, -25);
      ctx.stroke();
      // Plumed fringes along antenna
      ctx.lineWidth = 1.1;
      for (let i = 1; i <= 3; i++) {
        const ax = d * (5 + i * 3) + shift * 0.4;
        const ay = -16 - i * 3;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax - d * 3, ay - 3);
        ctx.stroke();
      }
    });

    // Plush furry cream-plum moth thorax & body
    const mg = ctx.createRadialGradient(-2, -4, 3, 0, 10, 26);
    mg.addColorStop(0, '#fff1f2');
    mg.addColorStop(0.55, '#e2e8f0');
    mg.addColorStop(1, '#4c0519');
    nmPlushTorso(ctx, -14, 24, 13, 14, mg);

    // Fuzzy golden neck collar ruff
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.ellipse(shift * 0.3, 4, 13.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    nmEye(ctx, -4.8 + shift, -4.5, 4.6, '#e11d48', lx, ly, blink, false, reaction, hold, 'gothic_strict');
    nmEye(ctx, 4.8 + shift, -4.5, 4.6, '#e11d48', lx, ly, blink, false, reaction, hold, 'gothic_strict');
    nmCuteMouth(ctx, shift, 2.5, '#4c0519', reaction, hold, 'gothic_strict');
    return;
  }

  // =========================================================================
  // 15. VAMPIRE BAT (Pointed bat ears, upturned nose, tiny white fangs, veined wings)
  // =========================================================================
  if (k === 'gothic_vampire_bat') {
    nmRoundedEar(ctx, -10.5, -10, 8.5, 19.5, -0.34, '#581c87', '#e879f9');
    nmRoundedEar(ctx, 10.5, -10, 8.5, 19.5, 0.34, '#581c87', '#e879f9');
    const bg = ctx.createRadialGradient(-4, -4, 4, 0, 8, 28);
    bg.addColorStop(0, '#9333ea');
    bg.addColorStop(0.55, '#581c87');
    bg.addColorStop(1, '#2e1065');
    nmPlushTorso(ctx, -15, 24, 16, 18, bg);
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.ellipse(shift * 0.4, 13, 9.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    nmEye(ctx, -5.5 + shift, -4, 5.0, '#f43f5e', lx, ly, blink, false, reaction, hold, 'gothic_strict');
    nmEye(ctx, 5.5 + shift, -4, 5.0, '#f43f5e', lx, ly, blink, false, reaction, hold, 'gothic_strict');
    // Upturned cute bat nose
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(shift - 2.2, 1.2);
    ctx.lineTo(shift + 2.2, 1.2);
    ctx.lineTo(shift, -1.0);
    ctx.closePath();
    ctx.fill();
    nmCuteMouth(ctx, shift, 3.6, '#f5d0fe', reaction, hold, 'gothic_strict');
    // Cute tiny white vampire fangs!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(shift - 3.2, 4.0);
    ctx.lineTo(shift - 1.6, 4.0);
    ctx.lineTo(shift - 2.4, 7.0);
    ctx.moveTo(shift + 1.6, 4.0);
    ctx.lineTo(shift + 3.2, 4.0);
    ctx.lineTo(shift + 2.4, 7.0);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // =========================================================================
  // 16. NEW: MINIMAL ORIGAMI CRANE (Minimal theme — sculpted folded-paper facets & flapping paper wings!)
  // =========================================================================
  if (k === 'minimal_origami_crane') {
    const fl = flap * 0.7;
    ctx.save();
    // Back folded wing (cool slate paper shadow)
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.lineTo(-18, -28 - fl * 0.55);
    ctx.lineTo(14, -10);
    ctx.closePath();
    ctx.fill();

    // Sculpted paper tail spike
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(-6, 6);
    ctx.lineTo(-32, -16);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.fill();

    // Main geometric diamond body facet
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-14, 12);
    ctx.lineTo(0, -8);
    ctx.lineTo(18, 6);
    ctx.lineTo(0, 18);
    ctx.closePath();
    ctx.fill();

    // Shaded lower facet
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(-14, 12);
    ctx.lineTo(18, 6);
    ctx.lineTo(0, 18);
    ctx.closePath();
    ctx.fill();

    // Tall folded paper neck + sharp red-accented origami head/beak
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(10, 2);
    ctx.lineTo(22, -22);
    ctx.lineTo(18, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(22, -22);
    ctx.lineTo(31, -16);
    ctx.lineTo(20, -14);
    ctx.closePath();
    ctx.fill();

    // Front flapping paper wing with crisp crease line
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.lineTo(4, -26 + fl * 0.85);
    ctx.lineTo(16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp minimal eye dot on head
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(21.5, -17.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // =========================================================================
  // 17. ASTRO BOT (Glowing bobbing antenna, reflective helmet visor, hovering arms, arc reactor)
  // =========================================================================
  if (k === 'pixar_astro_bot') {
    const bob = Math.sin(t * 4) * 2;
    // Glowing antenna on top of helmet
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(shift * 0.3, -16);
    ctx.lineTo(shift * 0.3, -25);
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(shift * 0.3, -26.5, 3.2 + Math.sin(t * 6) * 0.4, 0, Math.PI * 2);
    ctx.fill();

    const bg = ctx.createRadialGradient(-6, -8, 4, 0, 8, 32);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.65, '#e2e8f0');
    bg.addColorStop(1, '#94a3b8');
    nmPlushTorso(ctx, -16, 26, 17, 16, bg);

    // Floating articulated mini-hands
    [-1, 1].forEach((d) => {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(d * 21, 9 + bob * d * 0.6, 4.2, 6.2, d * 0.25, 0, Math.PI * 2);
      ctx.fill();
    });

    // Dark visor + glass reflection streak
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(shift, -4, 13.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(shift - 3, -4, 8, Math.PI * 1.15, Math.PI * 1.55);
    ctx.stroke();

    const botExpr = getCreatureFacialExpression(reaction, hold, 'minimal');
    const visorCol =
      botExpr.eyeStyle === 'happy_arc'
        ? '#34d399'
        : botExpr.eyeStyle === 'coin_glint' || botExpr.eyeStyle === 'star_glint'
          ? '#fde047'
          : botExpr.eyeStyle === 'fierce_glare'
            ? '#fb7185'
            : botExpr.eyeStyle === 'shy_avert'
              ? '#93c5fd'
              : '#38bdf8';
    ctx.fillStyle = visorCol;
    ctx.strokeStyle = visorCol;
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    if (botExpr.eyeStyle === 'happy_arc') {
      [-4.5, 4.5].forEach((ex) => {
        ctx.beginPath();
        ctx.arc(ex + shift, -3.2, 2.8, Math.PI + 0.2, -0.2);
        ctx.stroke();
      });
    } else if (botExpr.eyeStyle === 'wink_left') {
      ctx.beginPath();
      ctx.moveTo(-7.2 + shift, -4);
      ctx.quadraticCurveTo(-4.5 + shift, -6.2, -1.8 + shift, -4);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(4.5 + shift, -4, 3.0, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (botExpr.eyeStyle === 'star_glint') {
      drawFourPointStar(ctx, -4.5 + shift, -4, 3.5, '#fde047');
      drawFourPointStar(ctx, 4.5 + shift, -4, 3.5, '#fde047');
    } else if (botExpr.eyeStyle === 'coin_glint') {
      ctx.beginPath();
      ctx.arc(-4.5 + shift, -4, 3.0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4.5 + shift, -4, 3.0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (botExpr.eyeStyle === 'fierce_glare') {
      ctx.beginPath();
      ctx.moveTo(-7.5 + shift, -6.2);
      ctx.lineTo(-2.2 + shift, -3.6);
      ctx.lineTo(-7.5 + shift, -1.6);
      ctx.moveTo(7.5 + shift, -6.2);
      ctx.lineTo(2.2 + shift, -3.6);
      ctx.lineTo(7.5 + shift, -1.6);
      ctx.stroke();
    } else if (botExpr.eyeStyle === 'smug_raised') {
      ctx.fillRect(-7.5 + shift, -5.2, 5.4, 2.4);
      ctx.beginPath();
      ctx.ellipse(4.5 + shift, -4, 3.0, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const shyOffset = botExpr.eyeStyle === 'shy_avert' ? 1.8 : 0;
      ctx.beginPath();
      ctx.ellipse(-4.5 + shift + shyOffset, -4 + shyOffset * 0.5, 3.0, botExpr.eyeStyle === 'shy_avert' ? 2.0 : 4.0, 0, 0, Math.PI * 2);
      ctx.ellipse(4.5 + shift + shyOffset, -4 + shyOffset * 0.5, 3.0, botExpr.eyeStyle === 'shy_avert' ? 2.0 : 4.0, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(shift * 0.5, 12, 3.6 + Math.sin(t * 4) * 0.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // =========================================================================
  // 18. CLOUD SPRITE (Pearlescent cumulus puffs + golden starlet halo crown)
  // =========================================================================
  if (k === 'pixar_cloud_sprite') {
    const cg = ctx.createRadialGradient(-4, -6, 4, 0, 6, 30);
    cg.addColorStop(0, '#ffffff');
    cg.addColorStop(0.75, '#f0f9ff');
    cg.addColorStop(1, '#bae6fd');
    ctx.fillStyle = cg;
    [[-14, 6, 14], [14, 6, 14], [-8, -6, 15], [8, -6, 15], [0, 12, 16]].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y + Math.sin(t * 2.2 + x) * 1.4, r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Floating golden star halo above cloud sprite
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(shift * 0.4, -22, 10, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();

    nmBlush(ctx, -10 + shift, 5, 5.2, 3.4, 0.65);
    nmBlush(ctx, 10 + shift, 5, 5.2, 3.4, 0.65);
    nmEye(ctx, -5.8 + shift, 0, 4.7, '#0284c7', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 5.8 + shift, 0, 4.7, '#0284c7', lx, ly, blink, false, reaction, hold);
    nmCuteMouth(ctx, shift, 7, '#0369a1', reaction, hold);
    return;
  }

  // =========================================================================
  // 19. SKELETON PUP (True anatomical canine skeleton — sculpted hound skull, teeth/jaw,
  //     visible spine vertebrae, exposed high-contrast ribcage, pelvis, jointed leg bones & bony tail!)
  // =========================================================================
  if (k === 'gothic_skeleton_pup') {
    const wag = Math.sin(t * (4.2 + hold * 5.5)) * 0.38;
    const stepFreq = 4.0 * Math.max(0.7, Math.min(1.3, g || 1));
    const p = 0.45 + 0.55 * profile; // preserves recognizable canine length even near front turn

    const drawBoneSeg = (x1: number, y1: number, x2: number, y2: number, thick = 3.2) => {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = thick + 2.0;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Bone epiphysis joint knobs at both ends
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 0.9;
      [
        [x1, y1],
        [x2, y2],
      ].forEach(([jx, jy]) => {
        ctx.beginPath();
        ctx.arc(jx, jy, thick * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    };

    // 1. Articulated bony tail (5 distinct caudal vertebrae curving & wagging)
    ctx.save();
    ctx.translate(-17 * p, 9);
    ctx.rotate(-0.45 + wag);
    for (let v = 0; v < 5; v++) {
      const vx = -v * 3.4;
      const vy = -v * 3.2 - v * v * 0.35;
      ctx.fillStyle = v === 4 ? '#38bdf8' : '#f1f5f9';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.ellipse(vx, vy, 2.4 - v * 0.25, 1.7 - v * 0.15, -0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 2. Far-side articulated leg bones (slightly darker slate-bone for 3D depth)
    const drawCanineLeg = (hipX: number, hipY: number, phase: number, isBack: boolean, far: boolean) => {
      const swing = Math.sin(t * stepFreq + phase) * 4.5;
      const lift = Math.max(0, Math.cos(t * stepFreq + phase)) * (hold > 0.3 ? 5.5 : 3.2);
      const kneeX = hipX + (isBack ? -3.5 * p : 2.5 * p) + swing * 0.45;
      const kneeY = hipY + 9.5 - lift * 0.5;
      const pawX = hipX + swing;
      const pawY = 27.5 - lift;
      ctx.save();
      if (far) ctx.globalAlpha = 0.72;
      drawBoneSeg(hipX, hipY, kneeX, kneeY, far ? 2.6 : 3.1);
      drawBoneSeg(kneeX, kneeY, pawX, pawY, far ? 2.3 : 2.7);
      // Bony paw phalanges (3 little skeletal toes)
      ctx.fillStyle = far ? '#cbd5e1' : '#ffffff';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 0.9;
      for (let toe = -1; toe <= 1; toe++) {
        ctx.beginPath();
        ctx.ellipse(pawX + (toe * 2.1 + 1.8 * p), pawY + 1.2, 1.8, 1.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    };

    drawCanineLeg(-12 * p, 12, Math.PI, true, true);
    drawCanineLeg(6 * p, 11, 0, false, true);

    // 3. Pelvis bone + Dorsal spine vertebrae column
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-14 * p, 10.5, 5.4, 4.2, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spine vertebrae arching from pelvis to neck
    for (let i = 0; i < 6; i++) {
      const f = i / 5;
      const vx = (-13 + f * 21) * p;
      const vy = 8.5 - Math.sin(f * Math.PI) * 2.2 - f * 2.8;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(vx - 2.3, vy - 2.2, 4.6, 3.8, 1.4);
      ctx.fill();
      ctx.stroke();
    }

    // 4. High-contrast exposed ribcage (dark hollow chest interior + 5 crisp separated curved ivory ribs)
    ctx.fillStyle = 'rgba(7, 10, 20, 0.84)';
    ctx.beginPath();
    ctx.ellipse(-1.5 * p, 12, 11.5 * p + 2.5, 7.6, -0.08, 0, Math.PI * 2);
    ctx.fill();
    // Faint spectral cyan core glow deep inside ribcage
    const ribGlow = ctx.createRadialGradient(-1 * p, 12, 1, -1 * p, 12, 9);
    ribGlow.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
    ribGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = ribGlow;
    ctx.beginPath();
    ctx.arc(-1 * p, 12, 9, 0, Math.PI * 2);
    ctx.fill();

    // 5 individual crisp ivory ribs with visible dark spacing between them
    for (let r = 0; r < 5; r++) {
      const rx = (-9.5 + r * 4.5) * p;
      const ribH = 11.8 - Math.abs(r - 2.2) * 1.4;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(rx, 6.2);
      ctx.quadraticCurveTo(rx + 2.8 * p, 6.2 + ribH * 0.55, rx - 0.8 * p, 6.2 + ribH);
      ctx.stroke();

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(rx, 6.2);
      ctx.quadraticCurveTo(rx + 2.8 * p, 6.2 + ribH * 0.55, rx - 0.8 * p, 6.2 + ribH);
      ctx.stroke();
    }

    // Near-side articulated legs
    drawCanineLeg(-13 * p, 12, 0, true, false);
    drawCanineLeg(5 * p, 11, Math.PI, false, false);

    // 5. Cervical neck vertebrae connecting torso to canine skull
    drawBoneSeg(7 * p, 6.5, 10 * p, -1.5, 3.0);

    // 6. Sculpted Anatomical Canine Skull (cranium + protruding hound snout + cheekbones + dark sockets + fangs!)
    const hx = 10.5 * p + shift * 0.45;
    const hy = -6.5;

    // Bony/spectral pointed dog ears flanking cranium
    [-1, 1].forEach((dir) => {
      ctx.save();
      ctx.translate(hx + dir * 7.2 - 1.5 * p, hy - 5.5);
      ctx.rotate(dir * 0.34);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-3.2, 1);
      ctx.lineTo(0, -11.5);
      ctx.lineTo(3.4, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-1.4, -0.5);
      ctx.lineTo(0, -7.2);
      ctx.lineTo(1.4, -0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Articulated lower mandible jaw bone (varies clearly across all 7 hold expressions!)
    const pupExpr = getCreatureFacialExpression(reaction, hold, 'gothic_contrast');
    const jawDrop =
      pupExpr.mouthStyle === 'happy_open' || pupExpr.mouthStyle === 'fierce_grin'
        ? 4.2
        : pupExpr.mouthStyle === 'wow_o' || pupExpr.mouthStyle === 'smug_fang'
          ? 2.8
          : pupExpr.mouthStyle === 'shy_wavy'
            ? 0.2
            : 1.0;
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(hx - 2.5, hy + 5.2);
    ctx.lineTo(hx + 12.5 * p + 2.5, hy + 5.2 + jawDrop);
    ctx.quadraticCurveTo(hx + 11 * p + 1.5, hy + 8.6 + jawDrop, hx - 2.2, hy + 7.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Main canine cranium + elongated upper hound snout
    const skullGrad = ctx.createRadialGradient(hx - 2, hy - 4, 2, hx + 2, hy, 15);
    skullGrad.addColorStop(0, '#ffffff');
    skullGrad.addColorStop(0.68, '#e2e8f0');
    skullGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = skullGrad;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(hx, hy - 1.5, 9.4, Math.PI * 0.72, Math.PI * 2.02);
    // Elongated hound snout ridge
    ctx.quadraticCurveTo(hx + 12.5 * p + 3.5, hy - 2.2, hx + 14.5 * p + 3.5, hy + 1.4);
    ctx.lineTo(hx + 13.8 * p + 3.0, hy + 4.8);
    ctx.lineTo(hx - 2.5, hy + 5.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp upper canine teeth & fangs along jaw line
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    for (let ti = 0; ti < 4; ti++) {
      const tx = hx + (2.5 + ti * 3.1) * p;
      const toothH = ti === 3 ? 3.4 : 2.1; // longer canine fang near front!
      ctx.beginPath();
      ctx.moveTo(tx - 1.1, hy + 4.4);
      ctx.lineTo(tx, hy + 4.4 + toothH);
      ctx.lineTo(tx + 1.1, hy + 4.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Dark recessed nasal cavity at tip of snout
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.ellipse(hx + 12.8 * p + 2.2, hy + 0.6, 2.2, 2.6, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Deep obsidian eye sockets + expressive spectral soul eyes matching all 7 reactions
    const drawPupSocket = (sx: number, sy: number, rx: number, side: -1 | 1) => {
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, 3.6, -0.1, 0, Math.PI * 2);
      ctx.fill();
      if (blink >= 0.65 && hold <= 0.2) return;
      if (pupExpr.eyeStyle === 'happy_arc' || (pupExpr.eyeStyle === 'wink_left' && side < 0)) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(sx, sy + 0.8, rx * 0.58, Math.PI + 0.25, -0.25);
        ctx.stroke();
      } else if (pupExpr.eyeStyle === 'star_glint') {
        drawFourPointStar(ctx, sx, sy, rx * 0.72, '#fde047');
      } else if (pupExpr.eyeStyle === 'coin_glint') {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sx, sy, rx * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pupExpr.eyeStyle === 'fierce_glare') {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.moveTo(sx - rx * 0.6, sy - 1.4);
        ctx.lineTo(sx + rx * 0.6, sy + 0.4);
        ctx.lineTo(sx - rx * 0.4, sy + 1.8);
        ctx.closePath();
        ctx.fill();
      } else {
        const ax = pupExpr.eyeStyle === 'shy_avert' ? 1.4 : lx * 0.22;
        const ay = pupExpr.eyeStyle === 'shy_avert' ? 1.1 : ly * 0.18;
        ctx.fillStyle = pupExpr.eyeStyle === 'smug_raised' ? '#a5f3fc' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(sx + ax, sy + ay, Math.min(1.9, rx * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(sx + ax - 0.5, sy + ay - 0.5, 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawPupSocket(hx + 2.6 * p - 4.2 * (1 - p), hy - 2.4, 3.6, -1);
    if (turn.frontFactor > 0.45) {
      drawPupSocket(hx + 5.2 * (1 - p) + 4.0 * turn.frontFactor, hy - 2.4, 3.0 * turn.frontFactor, 1);
    }
    return;
  }

  // =========================================================================
  // 20. GOTHIC SKELETON KNIGHT (Overhauled! Full unmistakable anatomical human skeleton:
  //     sculpted skull + jaw, clavicles, exposed separated ribcage & sternum, lumbar spine,
  //     butterfly pelvis, jointed arm/leg bones & skeletal hands holding gothic sword — cape draped BEHIND!)
  // =========================================================================
  if (k === 'gothic_skeleton_knight') {
    const stepFreq = 3.6 * Math.max(0.7, Math.min(1.3, g || 1));
    const walkA = Math.sin(t * stepFreq);
    const sway = Math.sin(t * 2.1) * 1.1;

    const drawHumanBone = (x1: number, y1: number, x2: number, y2: number, w = 2.7) => {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#09040e';
      ctx.lineWidth = w + 1.8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#09040e';
      ctx.lineWidth = 0.85;
      [
        [x1, y1],
        [x2, y2],
      ].forEach(([jx, jy]) => {
        ctx.beginPath();
        ctx.arc(jx, jy, w * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    };

    ctx.save();
    ctx.translate(0, sway * 0.6);

    // 1. Tattered gothic velvet cape draped strictly BEHIND the skeleton (high-contrast dark backdrop!)
    const capeWave = Math.sin(t * 2.4) * 2.4;
    const capeGrad = ctx.createLinearGradient(0, -8, 0, 32);
    capeGrad.addColorStop(0, '#3b0718');
    capeGrad.addColorStop(0.55, '#190612');
    capeGrad.addColorStop(1, '#09020a');
    ctx.fillStyle = capeGrad;
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.quadraticCurveTo(0, -8, 11, -5);
    ctx.bezierCurveTo(18, 6, 21 + capeWave, 20, 18 + capeWave, 31);
    ctx.lineTo(10 + capeWave * 0.5, 26);
    ctx.lineTo(0, 32);
    ctx.lineTo(-10 - capeWave * 0.5, 26);
    ctx.lineTo(-18 - capeWave, 31);
    ctx.bezierCurveTo(-21 - capeWave, 20, -18, 6, -11, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Articulated human skeletal legs (femur -> patella kneecap -> tibia -> skeletal feet)
    [-1, 1].forEach((side) => {
      const stride = walkA * side * 3.6;
      const lift = Math.max(0, Math.cos(t * stepFreq + (side > 0 ? 0 : Math.PI))) * 2.4;
      const hipX = side * 4.8;
      const hipY = 12.5;
      const kneeX = side * 5.6 + stride * 0.55;
      const kneeY = 21.0 - lift * 0.5;
      const footX = side * 5.2 + stride;
      const footY = 29.8 - lift;
      drawHumanBone(hipX, hipY, kneeX, kneeY, 2.7);
      drawHumanBone(kneeX, kneeY, footX, footY, 2.4);
      // Patella kneecap highlight
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#09040e';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(kneeX, kneeY, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Bony foot
      drawHumanBone(footX, footY, footX + side * 3.0 + 1.8 * profile, footY + 0.8, 2.0);
    });

    // 3. Butterfly-shaped human pelvis (ilium wings + sacrum)
    ctx.fillStyle = '#f1f5f9';
    ctx.strokeStyle = '#09040e';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(0, 9.2);
    ctx.bezierCurveTo(6.5, 7.8, 9.2, 10.6, 7.6, 14.2);
    ctx.quadraticCurveTo(3.5, 14.8, 0, 12.5);
    ctx.quadraticCurveTo(-3.5, 14.8, -7.6, 14.2);
    ctx.bezierCurveTo(-9.2, 10.6, -6.5, 7.8, 0, 9.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Dark pelvic foramina holes for anatomical clarity
    ctx.fillStyle = '#09040e';
    ctx.beginPath();
    ctx.ellipse(-3.8, 11.6, 1.5, 1.1, -0.2, 0, Math.PI * 2);
    ctx.ellipse(3.8, 11.6, 1.5, 1.1, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // 4. Lumbar spine (3 crisp stacked waist vertebrae) + central vertical spine & sternum
    for (let v = 0; v < 3; v++) {
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#09040e';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.roundRect(-2.1, 4.4 + v * 2.1, 4.2, 1.8, 0.7);
      ctx.fill();
      ctx.stroke();
    }

    // 5. Anatomical Human Ribcage (4 pairs of separated curved white ribs + central sternum)
    const ribWidths = [8.6, 9.2, 8.2, 6.4];
    ribWidths.forEach((rw, idx) => {
      const ry = -3.4 + idx * 2.6;
      ctx.lineCap = 'round';
      // Left & right rib arches with crisp dark gaps
      [-1, 1].forEach((dir) => {
        ctx.strokeStyle = '#09040e';
        ctx.lineWidth = 3.1;
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.quadraticCurveTo(dir * rw, ry - 0.8, dir * (rw - 1.2), ry + 1.8);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.65;
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.quadraticCurveTo(dir * rw, ry - 0.8, dir * (rw - 1.2), ry + 1.8);
        ctx.stroke();
      });
    });

    // Central sternum bone + curved clavicles (collarbones) + cervical spine
    drawHumanBone(0, -4.8, 0, 3.6, 2.2);
    drawHumanBone(0, -5.2, -9.8, -5.6, 2.1);
    drawHumanBone(0, -5.2, 9.8, -5.6, 2.1);
    drawHumanBone(0, -5.4, shift * 0.25, -9.8, 2.3);

    // Ornate ruby-gold cloak clasp at collarbone
    ctx.fillStyle = '#be123c';
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, -5.2, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 6. Articulated human skeletal arms + hands (right hand holds gothic silver sword!)
    const swordLift = hold > 0.3 ? -0.35 : Math.sin(t * 2.2) * 0.08;
    // Left arm (poised knightly)
    const lElbowX = -13.5;
    const lElbowY = 2.0 - walkA * 1.4;
    const lHandX = -11.8;
    const lHandY = 9.5 - walkA * 1.8;
    drawHumanBone(-10.2, -5.2, lElbowX, lElbowY, 2.3);
    drawHumanBone(lElbowX, lElbowY, lHandX, lHandY, 2.0);
    // Left skeletal fingers
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.1;
    [-1.6, 0, 1.6].forEach((fx) => {
      ctx.beginPath();
      ctx.moveTo(lHandX, lHandY);
      ctx.lineTo(lHandX + fx, lHandY + 3.2);
      ctx.stroke();
    });

    // Right arm holding upright Gothic longsword
    const rElbowX = 13.8;
    const rElbowY = 1.6 + walkA * 1.2;
    const rHandX = 15.8;
    const rHandY = 7.4 + swordLift * 8;
    drawHumanBone(10.2, -5.2, rElbowX, rElbowY, 2.3);
    drawHumanBone(rElbowX, rElbowY, rHandX, rHandY, 2.0);

    // Ornate Gothic Silver-and-Gold Longsword held in right skeletal hand
    ctx.save();
    ctx.translate(rHandX, rHandY);
    ctx.rotate(0.24 + swordLift);
    // Steel blade
    const bladeGrad = ctx.createLinearGradient(-2, -26, 2, 0);
    bladeGrad.addColorStop(0, '#ffffff');
    bladeGrad.addColorStop(0.5, '#cbd5e1');
    bladeGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = bladeGrad;
    ctx.strokeStyle = '#09040e';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.lineTo(2.3, -22);
    ctx.lineTo(1.8, -3);
    ctx.lineTo(-1.8, -3);
    ctx.lineTo(-2.3, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold crossguard & ruby pommel
    ctx.fillStyle = '#d4af37';
    ctx.beginPath();
    ctx.roundRect(-5.8, -3.6, 11.6, 2.4, 1);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(-1.2, -1.2, 2.4, 5.4);
    ctx.fillStyle = '#d4af37';
    ctx.beginPath();
    ctx.arc(0, 4.8, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 7. Detailed Anatomical Human Skull (cranium + zygomatic cheekbones + nasal cavity + teeth & mandible!)
    const sx = shift * 0.55;
    const sy = -18.5;
    const skullGrad = ctx.createRadialGradient(sx - 2.5, sy - 3, 2, sx, sy, 12);
    skullGrad.addColorStop(0, '#ffffff');
    skullGrad.addColorStop(0.68, '#f1f5f9');
    skullGrad.addColorStop(1, '#94a3b8');

    // Articulated lower mandible jaw (expressive jaw drop / crooked grin across reactions)
    const skExpr = getCreatureFacialExpression(reaction, hold, 'gothic_strict');
    const jawOffset =
      skExpr.mouthStyle === 'fierce_grin'
        ? 3.2
        : skExpr.mouthStyle === 'wow_o'
          ? 2.5
          : skExpr.mouthStyle === 'sweet_smile' || skExpr.mouthStyle === 'smug_fang'
            ? 1.4
            : 0.4;
    const jawSkew = skExpr.mouthStyle === 'smirk_side' ? 0.12 : 0;
    ctx.save();
    ctx.translate(sx, sy + 7.2 + jawOffset);
    ctx.rotate(jawSkew);
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#09040e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-5.4, -2.2, 10.8, 5.2, 2.6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cranial vault + cheekbones + upper maxilla
    ctx.fillStyle = skullGrad;
    ctx.beginPath();
    ctx.arc(sx, sy - 1.2, 9.4, Math.PI * 0.85, Math.PI * 2.15);
    // Cheekbones curving inward to maxilla
    ctx.quadraticCurveTo(sx + 8.6, sy + 4.0, sx + 5.8, sy + 6.4);
    ctx.lineTo(sx - 5.8, sy + 6.4);
    ctx.quadraticCurveTo(sx - 8.6, sy + 4.0, sx - 8.4, sy + 3.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Deep recessed eye sockets with 7 distinct soul-flame expressions!
    [-1, 1].forEach((side) => {
      const ex = sx + side * 3.6;
      const ey = sy - 0.6;
      ctx.fillStyle = '#09040e';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 2.9, 3.1, side * 0.18, 0, Math.PI * 2);
      ctx.fill();
      if (blink >= 0.65 && hold <= 0.2) return;

      if (skExpr.eyeStyle === 'happy_arc' || (skExpr.eyeStyle === 'wink_left' && side < 0)) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.65;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex, ey + 0.7, 1.8, Math.PI + 0.25, -0.25);
        ctx.stroke();
      } else if (skExpr.eyeStyle === 'star_glint') {
        drawFourPointStar(ctx, ex, ey, 2.3, '#fde047');
      } else if (skExpr.eyeStyle === 'coin_glint') {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.7, 0, Math.PI * 2);
        ctx.stroke();
      } else if (skExpr.eyeStyle === 'fierce_glare') {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.moveTo(ex - side * 2.1, ey - 1.6);
        ctx.lineTo(ex + side * 1.9, ey + 0.3);
        ctx.lineTo(ex - side * 1.4, ey + 1.5);
        ctx.closePath();
        ctx.fill();
      } else {
        const ax = skExpr.eyeStyle === 'shy_avert' ? 1.1 : lx * 0.22;
        const ay = skExpr.eyeStyle === 'shy_avert' ? 0.9 : ly * 0.18;
        ctx.fillStyle = skExpr.eyeStyle === 'smug_raised' && side > 0 ? '#38bdf8' : hold > 0.25 ? '#fde047' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(ex + ax, ey + ay, skExpr.eyeStyle === 'smug_raised' && side < 0 ? 1.7 : 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
      // Expressive skeletal brow ridge
      if (skExpr.browStyle !== 'none') {
        ctx.save();
        ctx.translate(ex, ey);
        drawExpressiveBrow(ctx, 2.6, side as -1 | 1, skExpr.browStyle, true);
        ctx.restore();
      }
    });

    // Inverted-heart nasal cavity
    ctx.fillStyle = '#09040e';
    ctx.beginPath();
    ctx.moveTo(sx, sy + 1.4);
    ctx.lineTo(sx - 1.5, sy + 4.2);
    ctx.lineTo(sx + 1.5, sy + 4.2);
    ctx.closePath();
    ctx.fill();

    // Crisp individual skull teeth notches across upper & lower jaw
    ctx.strokeStyle = '#09040e';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(sx - 4.8, sy + 6.5);
    ctx.lineTo(sx + 4.8, sy + 6.5);
    ctx.stroke();
    [-3.2, -1.1, 1.1, 3.2].forEach((tx) => {
      ctx.beginPath();
      ctx.moveTo(sx + tx, sy + 4.8);
      ctx.lineTo(sx + tx, sy + 8.6 + jawOffset * 0.5);
      ctx.stroke();
    });

    ctx.restore();
    return;
  }

  // =========================================================================
  // 21. GOTHIC LANTERN GHOST (Non-animal — translucent twilight phantom + glowing amber lantern)
  // =========================================================================
  if (k === 'gothic_lantern_ghost') {
    const floatY = Math.sin(t * 2.4) * 3.2;
    const wave = Math.sin(t * 4.2) * 2.2;
    ctx.save();
    ctx.translate(0, floatY);
    // Translucent phantom shroud
    const veil = ctx.createLinearGradient(0, -22, 0, 30);
    veil.addColorStop(0, 'rgba(226, 232, 240, 0.94)');
    veil.addColorStop(0.45, 'rgba(196, 181, 253, 0.82)');
    veil.addColorStop(1, 'rgba(76, 29, 149, 0.22)');
    ctx.fillStyle = veil;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.bezierCurveTo(16, -22, 19, -2, 18, 22);
    ctx.quadraticCurveTo(12, 29 + wave, 6, 23 - wave * 0.6);
    ctx.quadraticCurveTo(0, 30 - wave, -6, 23 + wave * 0.6);
    ctx.quadraticCurveTo(-12, 29 + wave, -18, 22);
    ctx.bezierCurveTo(-19, -2, -16, -22, 0, -22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Expressive glowing phantom eyes across all 7 hold reactions
    const ghostExpr = getCreatureFacialExpression(reaction, hold, 'gothic_strict');
    if (ghostExpr.blushBoost > 0.15) {
      nmBlush(ctx, -9.2 + shift, -2.2, 3.2, 2.0, ghostExpr.blushBoost);
      nmBlush(ctx, 9.2 + shift, -2.2, 3.2, 2.0, ghostExpr.blushBoost);
    }
    [-1, 1].forEach((side) => {
      const gx = side * 5.5 + shift;
      const gy = -6.5;
      if (blink >= 0.65 && hold <= 0.2) return;
      if (ghostExpr.eyeStyle === 'happy_arc' || (ghostExpr.eyeStyle === 'wink_left' && side < 0)) {
        ctx.strokeStyle = '#1e1b4b';
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(gx, gy + 0.8, 2.5, Math.PI + 0.2, -0.2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(gx, gy, 3.1, ghostExpr.eyeStyle === 'coin_glint' ? 4.2 : 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        if (ghostExpr.eyeStyle === 'star_glint') {
          drawFourPointStar(ctx, gx, gy, 2.4, '#fef08a');
        } else if (ghostExpr.eyeStyle === 'coin_glint') {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(gx, gy, 1.9, 0, Math.PI * 2);
          ctx.stroke();
        } else if (ghostExpr.eyeStyle === 'fierce_glare') {
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.moveTo(gx - side * 2.2, gy - 1.6);
          ctx.lineTo(gx + side * 2.0, gy + 0.5);
          ctx.lineTo(gx - side * 1.4, gy + 1.8);
          ctx.closePath();
          ctx.fill();
        } else {
          const ax = ghostExpr.eyeStyle === 'shy_avert' ? 1.2 : lx * 0.2;
          const ay = ghostExpr.eyeStyle === 'shy_avert' ? 1.1 : ly * 0.2;
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(gx + ax, gy - 0.2 + ay, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (ghostExpr.browStyle !== 'none') {
        ctx.save();
        ctx.translate(gx, gy);
        drawExpressiveBrow(ctx, 2.9, side as -1 | 1, ghostExpr.browStyle, true);
        ctx.restore();
      }
    });
    nmCuteMouth(ctx, shift, 0.6, '#312e81', reaction, hold, 'gothic_strict');

    // Swinging iron lantern held at the right side
    const swing = Math.sin(t * 2.8) * 0.14;
    ctx.save();
    ctx.translate(18, 2);
    ctx.rotate(swing);
    const halo = ctx.createRadialGradient(0, 8, 1, 0, 8, 14);
    halo.addColorStop(0, 'rgba(251, 191, 36, 0.68)');
    halo.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 8, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, 2);
    ctx.stroke();
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.roundRect(-4.5, 2, 9, 11.5, 2);
    ctx.fill();
    ctx.stroke();
    // Flickering amber flame inside lantern
    const flick = 1 + Math.sin(t * 14) * 0.18;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(0, 8, 2.1 * flick, 3.2 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
    return;
  }

  // =========================================================================
  // 22. BASE AXOLOTL (Pastel blush-pink axolotl with 6 feathery coral gill fronds)
  // =========================================================================
  if (k === 'base_axolotl') {
    const gillSway = Math.sin(t * 3.4) * 0.12;
    // Translucent tail fin
    ctx.save();
    ctx.translate(-15 * (1 - turn.frontFactor * 0.45), 18);
    ctx.rotate(Math.sin(t * 3.6) * 0.22);
    ctx.fillStyle = 'rgba(244, 114, 182, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-8, 0, 12, 5.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 6 feathery external gill fronds
    [-1, 1].forEach((dir) => {
      [-0.45, 0, 0.42].forEach((ang, idx) => {
        ctx.save();
        ctx.translate(dir * 14, -5 + idx * 3.8);
        ctx.rotate(dir * (ang + gillSway));
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.ellipse(dir * 7, 0, 7.2, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    });

    const ag = ctx.createRadialGradient(-4, -6, 4, 0, 10, 32);
    ag.addColorStop(0, '#fff1f2');
    ag.addColorStop(0.55, '#fbcfe8');
    ag.addColorStop(1, '#f472b6');
    nmPlushTorso(ctx, -16, 27, 19.5, 20, ag);
    // Soft pale belly patch
    ctx.fillStyle = 'rgba(255,255,255,0.58)';
    ctx.beginPath();
    ctx.ellipse(shift * 0.35, 16, 10, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    nmLegs(ctx, t, g, 4, 10, 28, 5.2, 3.8, '#f472b6', '#fbcfe8', hold > 0.3);
    nmEye(ctx, -6.8 + shift, -5, 4.9, '#0f172a', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.8 + shift, -5, 4.9, '#0f172a', lx, ly, blink, false, reaction, hold);
    nmBlush(ctx, -11 + shift, 0.5, 4.2, 3.0, 0.72);
    nmBlush(ctx, 11 + shift, 0.5, 4.2, 3.0, 0.72);
    nmCuteMouth(ctx, shift, 2.8, '#be185d', reaction, hold);
    return;
  }

  // =========================================================================
  // 23. BASE CAPYBARA (Chill warm-chestnut capybara with a bright yuzu orange on its head)
  // =========================================================================
  if (k === 'base_capybara') {
    nmRoundedEar(ctx, -12, -14, 5.4, 8, -0.35, '#78350f', '#b45309');
    nmRoundedEar(ctx, 12, -14, 5.4, 8, 0.35, '#78350f', '#b45309');
    const cg = ctx.createRadialGradient(-5, -5, 4, 0, 10, 34);
    cg.addColorStop(0, '#d97706');
    cg.addColorStop(0.55, '#92400e');
    cg.addColorStop(1, '#451a03');
    nmPlushTorso(ctx, -16, 28, 19, 22, cg);
    // Warm blocky capybara snout
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(-8.5 + shift, -2.5, 17, 10.5, 5);
    ctx.fill();
    nmLegs(ctx, t, g, 4, 11, 29, 6.0, 4.2, '#451a03', '#78350f', hold > 0.3);
    // Serene chill eyes
    nmEye(ctx, -6.8 + shift, -6.5, 4.1, '#1e293b', lx, ly, Math.max(blink, 0.18), false, reaction, hold);
    nmEye(ctx, 6.8 + shift, -6.5, 4.1, '#1e293b', lx, ly, Math.max(blink, 0.18), false, reaction, hold);
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.ellipse(shift, 0.8, 2.8, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, shift, 4.6, '#292524', reaction, hold);
    // Iconic tiny yuzu orange balanced on top of head
    const yuzuBob = Math.sin(t * 2.4) * 0.6;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(shift * 0.4, -20.5 + yuzuBob, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fdba74';
    ctx.beginPath();
    ctx.arc(shift * 0.4 - 1.6, -22 + yuzuBob, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(shift * 0.4 + 3.6, -25.2 + yuzuBob, 3.6, 1.8, -0.45, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // =========================================================================
  // 24. MINIMAL ZEN GOLEM (Non-animal — sleek floating slate monolith + cyan orbit ring)
  // =========================================================================
  if (k === 'minimal_zen_golem') {
    const hover = Math.sin(t * 2.2) * 2.8;
    ctx.save();
    ctx.translate(0, hover);
    // Back half of cyan orbit ring
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 6, 24, 7.5, -0.18, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Sculpted floating monolith torso
    const mg = ctx.createLinearGradient(-14, -20, 14, 24);
    mg.addColorStop(0, '#f8fafc');
    mg.addColorStop(0.55, '#cbd5e1');
    mg.addColorStop(1, '#64748b');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.roundRect(-14.5, -18, 29, 38, 12);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Minimalist glass visor + 7 expressive glowing cyan/gold LED eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-10.5 + shift * 0.7, -10.5, 21, 9.5, 4.6);
    ctx.fill();
    const golemExpr = getCreatureFacialExpression(reaction, hold, 'minimal');
    if (blink < 0.65 || hold > 0.2) {
      const gxL = -4.5 + shift * 0.7;
      const gxR = 4.5 + shift * 0.7;
      const gy = -5.8;
      ctx.fillStyle = golemExpr.eyeStyle === 'fierce_glare' ? '#fb7185' : golemExpr.eyeStyle === 'coin_glint' ? '#fde047' : '#38bdf8';
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      if (golemExpr.eyeStyle === 'happy_arc') {
        [gxL, gxR].forEach((ex) => {
          ctx.beginPath();
          ctx.arc(ex, gy + 0.6, 2.2, Math.PI + 0.2, -0.2);
          ctx.stroke();
        });
      } else if (golemExpr.eyeStyle === 'wink_left') {
        ctx.beginPath();
        ctx.moveTo(gxL - 2.3, gy);
        ctx.quadraticCurveTo(gxL, gy - 1.8, gxL + 2.3, gy);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(gxR + lx * 0.2, gy + ly * 0.15, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (golemExpr.eyeStyle === 'star_glint') {
        drawFourPointStar(ctx, gxL, gy, 2.8, '#fde047');
        drawFourPointStar(ctx, gxR, gy, 2.8, '#fde047');
      } else if (golemExpr.eyeStyle === 'coin_glint') {
        ctx.beginPath();
        ctx.arc(gxL, gy, 2.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(gxR, gy, 2.4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (golemExpr.eyeStyle === 'fierce_glare') {
        ctx.beginPath();
        ctx.moveTo(gxL - 2.2, gy - 1.6);
        ctx.lineTo(gxL + 2.2, gy + 0.8);
        ctx.moveTo(gxR + 2.2, gy - 1.6);
        ctx.lineTo(gxR - 2.2, gy + 0.8);
        ctx.stroke();
      } else {
        const ax = golemExpr.eyeStyle === 'shy_avert' ? 1.5 : lx * 0.25;
        const ay = golemExpr.eyeStyle === 'shy_avert' ? 1.0 : ly * 0.18;
        ctx.beginPath();
        ctx.arc(gxL + ax, gy + ay, golemExpr.eyeStyle === 'smug_raised' ? 1.5 : 2.2, 0, Math.PI * 2);
        ctx.arc(gxR + ax, gy + ay, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Glowing floating diamond core
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(shift * 0.3, 4.5);
    ctx.lineTo(shift * 0.3 + 4.2, 9.5);
    ctx.lineTo(shift * 0.3, 14.5);
    ctx.lineTo(shift * 0.3 - 4.2, 9.5);
    ctx.closePath();
    ctx.fill();

    // Front half of cyan orbit ring + orbiting dot
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 6, 24, 7.5, -0.18, 0, Math.PI);
    ctx.stroke();
    const orbX = Math.cos(t * 2.6) * 23;
    const orbY = 6 + Math.sin(t * 2.6) * 7.2;
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(orbX, orbY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // =========================================================================
  // 25. NEO PLUSH BEAR (Sculpted soft clay caramel teddy bear with cream muzzle & heart)
  // =========================================================================
  if (k === 'neo_plush_bear') {
    nmRoundedEar(ctx, -13, -15, 7.6, 8.5, -0.3, '#b45309', '#fde68a');
    nmRoundedEar(ctx, 13, -15, 7.6, 8.5, 0.3, '#b45309', '#fde68a');
    const bg = ctx.createRadialGradient(-5, -6, 4, 0, 10, 34);
    bg.addColorStop(0, '#fcd34d');
    bg.addColorStop(0.55, '#d97706');
    bg.addColorStop(1, '#92400e');
    nmPlushTorso(ctx, -17, 28, 19, 21.5, bg);
    // Soft cream belly medallion
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(shift * 0.35, 16, 10.5, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tiny clay heart badge
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(shift * 0.35 - 2.1, 14.8, 2.3, 0, Math.PI * 2);
    ctx.arc(shift * 0.35 + 2.1, 14.8, 2.3, 0, Math.PI * 2);
    ctx.moveTo(shift * 0.35 - 4.2, 15.6);
    ctx.lineTo(shift * 0.35, 19.6);
    ctx.lineTo(shift * 0.35 + 4.2, 15.6);
    ctx.fill();

    nmLegs(ctx, t, g, 4, 10.5, 29, 6.2, 4.4, '#92400e', '#fef3c7', hold > 0.3);
    // Cream muzzle patch
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(shift, 1.5, 7.5, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();
    nmEye(ctx, -6.6 + shift, -5.5, 4.8, '#292524', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.6 + shift, -5.5, 4.8, '#292524', lx, ly, blink, false, reaction, hold);
    nmBlush(ctx, -11.5 + shift, 0.5, 4.2, 3.0, 0.62);
    nmBlush(ctx, 11.5 + shift, 0.5, 4.2, 3.0, 0.62);
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.ellipse(shift, -0.4, 2.8, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, shift, 3.4, '#451a03', reaction, hold);
    return;
  }

  // =========================================================================
  // 26. ORGANIC MOSS SPIRIT (Non-animal — woodland kodama spirit with twin sprouting fern leaves)
  // =========================================================================
  if (k === 'organic_moss_spirit') {
    const leafSway = Math.sin(t * 2.8) * 0.16;
    // Sprouting twin fern leaves atop head
    ctx.save();
    ctx.translate(shift * 0.3, -18);
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(1, -6, 0, -10);
    ctx.stroke();
    ctx.save();
    ctx.translate(0, -9);
    ctx.rotate(-0.55 + leafSway);
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(-5.5, 0, 6.5, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(0, -9);
    ctx.rotate(0.55 - leafSway);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(5.5, 0, 6.5, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    const og = ctx.createRadialGradient(-5, -6, 4, 0, 10, 32);
    og.addColorStop(0, '#ecfdf5');
    og.addColorStop(0.55, '#86efac');
    og.addColorStop(1, '#15803d');
    nmPlushTorso(ctx, -16, 27, 17.5, 20.5, og);
    // Soft mossy speckles
    ctx.fillStyle = 'rgba(21, 128, 61, 0.25)';
    ctx.beginPath();
    ctx.arc(-8, 13, 3.2, 0, Math.PI * 2);
    ctx.arc(9, 17, 2.6, 0, Math.PI * 2);
    ctx.fill();
    nmLegs(ctx, t, g, 2, 11, 28, 5.4, 3.8, '#166534', '#bbf7d0', hold > 0.3);
    nmEye(ctx, -6.2 + shift, -4.5, 5.2, '#059669', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.2 + shift, -4.5, 5.2, '#059669', lx, ly, blink, false, reaction, hold);
    nmBlush(ctx, -10.8 + shift, 1.5, 4.0, 2.8, 0.58);
    nmBlush(ctx, 10.8 + shift, 1.5, 4.0, 2.8, 0.58);
    nmCuteMouth(ctx, shift, 3.5, '#14532d', reaction, hold);
    return;
  }

  // =========================================================================
  // 27. GOTHIC VAMPIRE LORD (Aristocratic pale count, high-collared crimson-lined cape,
  //     widow's peak hair, ruby eyes, sharp fangs, Victorian cravat & orbiting tiny bats!)
  // =========================================================================
  if (k === 'gothic_vampire_lord') {
    const hover = Math.sin(t * 2.3) * 1.8;
    const capeSway = Math.sin(t * 2.8) * 2.4;
    ctx.save();
    ctx.translate(0, hover);

    // 1. High-collared Dracula cape (crimson inner lining + obsidian outer cloak)
    ctx.fillStyle = '#09040f';
    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-14, -18);
    ctx.lineTo(-22, -6);
    ctx.bezierCurveTo(-24 - capeSway, 12, -21 - capeSway, 26, -16 - capeSway, 31);
    ctx.quadraticCurveTo(0, 27, 16 + capeSway, 31);
    ctx.bezierCurveTo(21 + capeSway, 26, 24 + capeSway, 12, 22, -6);
    ctx.lineTo(14, -18);
    ctx.quadraticCurveTo(0, -10, -14, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crimson silk inner collar flare
    const collarGrad = ctx.createLinearGradient(0, -18, 0, 8);
    collarGrad.addColorStop(0, '#be123c');
    collarGrad.addColorStop(0.65, '#881337');
    collarGrad.addColorStop(1, '#3b0718');
    ctx.fillStyle = collarGrad;
    ctx.beginPath();
    ctx.moveTo(-13, -16.5);
    ctx.lineTo(-19, -5);
    ctx.lineTo(-11, 8);
    ctx.lineTo(11, 8);
    ctx.lineTo(19, -5);
    ctx.lineTo(13, -16.5);
    ctx.quadraticCurveTo(0, -9, -13, -16.5);
    ctx.closePath();
    ctx.fill();

    // 2. Tailored dark Victorian gothic suit torso + crimson waistcoat & white cravat
    ctx.fillStyle = '#140c1f';
    ctx.beginPath();
    ctx.roundRect(-10.5, -2, 21, 28, 7);
    ctx.fill();
    // Deep crimson waistcoat V
    ctx.fillStyle = '#9f1239';
    ctx.beginPath();
    ctx.moveTo(-6, -1);
    ctx.lineTo(6, -1);
    ctx.lineTo(4.5, 18);
    ctx.lineTo(0, 21);
    ctx.lineTo(-4.5, 18);
    ctx.closePath();
    ctx.fill();
    // Crisp white aristocratic cravat & golden-ruby brooch
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-3.6, -1.5);
    ctx.lineTo(3.6, -1.5);
    ctx.lineTo(2.4, 7.2);
    ctx.lineTo(0, 9.4);
    ctx.lineTo(-2.4, 7.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e11d48';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, 2.2, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dark polished boots stepping subtly
    nmLegs(ctx, t, g, 2, 9.5, 29.5, 4.6, 3.2, '#09040f', null, false);

    // 3. Pale alabaster vampire head + pointed ears + sculpted widow's peak hair
    const hx = shift * 0.65;
    const hy = -13.5;
    // Pointed vampire ears
    [-1, 1].forEach((dir) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(hx + dir * 8.5, hy - 1);
      ctx.lineTo(hx + dir * 13.8, hy - 4.2);
      ctx.lineTo(hx + dir * 9.2, hy + 3.2);
      ctx.closePath();
      ctx.fill();
    });

    const faceGrad = ctx.createRadialGradient(hx - 2, hy - 3, 2, hx, hy, 12);
    faceGrad.addColorStop(0, '#ffffff');
    faceGrad.addColorStop(0.7, '#f1f5f9');
    faceGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(hx, hy, 9.8, 10.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sleek obsidian hair with unmistakable V widow's peak
    ctx.fillStyle = '#09040f';
    ctx.beginPath();
    ctx.arc(hx, hy - 2.2, 10.4, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(hx + 7.5, hy - 7.5, hx + 4.5, hy - 7.8);
    ctx.lineTo(hx, hy - 3.6);
    ctx.lineTo(hx - 4.5, hy - 7.8);
    ctx.quadraticCurveTo(hx - 7.5, hy - 7.5, hx - 10.0, hy - 4.0);
    ctx.closePath();
    ctx.fill();
    // Silver temple streaks
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(hx - 8.5, hy - 5.5);
    ctx.lineTo(hx - 5.5, hy - 9.2);
    ctx.moveTo(hx + 8.5, hy - 5.5);
    ctx.lineTo(hx + 5.5, hy - 9.2);
    ctx.stroke();

    // Piercing glowing crimson vampire eyes with 7 distinct aristocratic expressions!
    const vampExpr = getCreatureFacialExpression(reaction, hold, 'gothic_strict');
    if (vampExpr.blushBoost > 0.1) {
      nmBlush(ctx, hx - 6.6, hy + 2.4, 3.0, 1.9, vampExpr.blushBoost);
      nmBlush(ctx, hx + 6.6, hy + 2.4, 3.0, 1.9, vampExpr.blushBoost);
    }
    nmEye(ctx, hx - 4.2, hy - 0.8, 3.6, '#e11d48', lx, ly, blink, false, reaction, hold, 'gothic_strict', -1);
    nmEye(ctx, hx + 4.2, hy - 0.8, 3.6, '#e11d48', lx, ly, blink, false, reaction, hold, 'gothic_strict', 1);

    // 7 distinct Vampire Lord mouths & fangs matching every hold reaction!
    ctx.strokeStyle = '#3b0718';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    if (vampExpr.mouthStyle === 'fierce_grin') {
      // Dramatic open vampire laugh/hiss with crimson mouth & 4 gleaming fangs!
      ctx.fillStyle = '#881337';
      ctx.beginPath();
      ctx.moveTo(hx - 4.8, hy + 4.2);
      ctx.quadraticCurveTo(hx, hy + 10.2, hx + 4.8, hy + 4.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#09040f';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(hx - 3.6, hy + 4.4);
      ctx.lineTo(hx - 2.4, hy + 8.6);
      ctx.lineTo(hx - 1.3, hy + 4.6);
      ctx.moveTo(hx + 1.3, hy + 4.6);
      ctx.lineTo(hx + 2.4, hy + 8.6);
      ctx.lineTo(hx + 3.6, hy + 4.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (vampExpr.mouthStyle === 'wow_o') {
      // Impressed surprised "O" gasp with twin peeking fangs!
      ctx.fillStyle = '#881337';
      ctx.beginPath();
      ctx.ellipse(hx, hy + 5.8, 2.7, 3.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(hx - 1.8, hy + 3.6);
      ctx.lineTo(hx - 1.1, hy + 5.6);
      ctx.lineTo(hx - 0.4, hy + 3.6);
      ctx.moveTo(hx + 0.4, hy + 3.6);
      ctx.lineTo(hx + 1.1, hy + 5.6);
      ctx.lineTo(hx + 1.8, hy + 3.6);
      ctx.closePath();
      ctx.fill();
    } else if (vampExpr.mouthStyle === 'shy_wavy') {
      // Embarrassed wavy mouth — fangs bashfully tucked away
      ctx.beginPath();
      ctx.moveTo(hx - 3.2, hy + 5.5);
      ctx.quadraticCurveTo(hx - 1.4, hy + 4.0, hx, hy + 5.4);
      ctx.quadraticCurveTo(hx + 1.4, hy + 6.8, hx + 3.2, hy + 5.1);
      ctx.stroke();
    } else if (vampExpr.mouthStyle === 'sweet_smile') {
      // Warm gentle aristocratic smile
      ctx.beginPath();
      ctx.moveTo(hx - 4.0, hy + 4.5);
      ctx.quadraticCurveTo(hx, hy + 7.4, hx + 4.0, hy + 4.5);
      ctx.stroke();
    } else if (vampExpr.mouthStyle === 'smirk_side') {
      // Roguish asymmetrical smirk with a single gleaming side fang
      ctx.beginPath();
      ctx.moveTo(hx - 3.8, hy + 5.4);
      ctx.quadraticCurveTo(hx + 0.8, hy + 6.0, hx + 4.6, hy + 3.6);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#09040f';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(hx + 1.6, hy + 4.9);
      ctx.lineTo(hx + 2.8, hy + 8.2);
      ctx.lineTo(hx + 3.6, hy + 4.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (vampExpr.mouthStyle === 'smug_fang') {
      // Proud gleaming aristocratic grin with bright twin fangs
      ctx.beginPath();
      ctx.moveTo(hx - 4.6, hy + 4.4);
      ctx.quadraticCurveTo(hx, hy + 7.2, hx + 4.6, hy + 4.0);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#09040f';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(hx - 3.3, hy + 4.9);
      ctx.lineTo(hx - 2.2, hy + 8.7);
      ctx.lineTo(hx - 1.2, hy + 5.3);
      ctx.moveTo(hx + 1.2, hy + 5.3);
      ctx.lineTo(hx + 2.2, hy + 8.7);
      ctx.lineTo(hx + 3.3, hy + 4.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Idle or focused calculating closed-lip expression with subtle twin fang tips
      ctx.beginPath();
      ctx.moveTo(hx - 4.0, hy + 4.8);
      ctx.quadraticCurveTo(hx, hy + 5.6, hx + 4.2, hy + 4.5);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#09040f';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(hx - 3.0, hy + 5.0);
      ctx.lineTo(hx - 2.0, hy + 8.0);
      ctx.lineTo(hx - 1.1, hy + 5.2);
      ctx.moveTo(hx + 1.1, hy + 5.2);
      ctx.lineTo(hx + 2.0, hy + 8.0);
      ctx.lineTo(hx + 3.0, hy + 5.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Two tiny shadow bats orbiting the vampire count
    [-1, 1].forEach((bSide, idx) => {
      const bx = bSide * 24 + Math.cos(t * 2.5 + idx * 3) * 3;
      const by = -18 + Math.sin(t * 3.4 + idx * 2) * 4;
      const bw = 4.5 + Math.sin(t * 14 + idx) * 1.4;
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx - bw, by - 3.5, bx - bw * 1.3, by + 1);
      ctx.quadraticCurveTo(bx - bw * 0.5, by + 1, bx, by + 2.2);
      ctx.quadraticCurveTo(bx + bw * 0.5, by + 1, bx + bw * 1.3, by + 1);
      ctx.quadraticCurveTo(bx + bw, by - 3.5, bx, by);
      ctx.closePath();
      ctx.fill();
    });

    ctx.restore();
    return;
  }

  // =========================================================================
  // 28. GOTHIC WEREWOLF (Muscular moonlit wolf-beast — bristling charcoal-silver mane,
  //     pointed tufted wolf ears, elongated snarling snout with fangs, amber eyes, clawed paws & wolf tail!)
  // =========================================================================
  if (k === 'gothic_werewolf') {
    const tailSway = Math.sin(t * (3.2 + hold * 4)) * 0.25;
    // 1. Bushy silver-charcoal wolf tail
    ctx.save();
    ctx.translate(-15 * profile, 16);
    ctx.rotate(-0.42 + tailSway);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-12, -4, -18, -14, -13, -22);
    ctx.bezierCurveTo(-4, -18, 2, -8, 2, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(-11.5, -18.5, 4.2, 5.2, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Broad-shouldered lupine werewolf torso + spiky fur ruff mane
    const wg = ctx.createRadialGradient(-4, -4, 4, 0, 10, 34);
    wg.addColorStop(0, '#64748b');
    wg.addColorStop(0.5, '#334155');
    wg.addColorStop(1, '#0f172a');
    nmPlushTorso(ctx, -15, 28, 19.5, 19.0, wg);

    // Shaggy moonlit silver chest mane ruff (spiky fur tufts)
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(-12 + shift * 0.3, 4);
    ctx.lineTo(-16 + shift * 0.3, 12);
    ctx.lineTo(-8 + shift * 0.3, 10);
    ctx.lineTo(-10 + shift * 0.3, 19);
    ctx.lineTo(0 + shift * 0.3, 15);
    ctx.lineTo(10 + shift * 0.3, 19);
    ctx.lineTo(8 + shift * 0.3, 10);
    ctx.lineTo(16 + shift * 0.3, 12);
    ctx.lineTo(12 + shift * 0.3, 4);
    ctx.closePath();
    ctx.fill();

    // Strong clawed werewolf paws
    nmLegs(ctx, t, g, 4, 9.8, 28.5, 5.6, 4.4, '#1e293b', '#cbd5e1', hold > 0.3);

    // Tall pointed tufted wolf ears
    nmRoundedEar(ctx, -11.5 + shift * 0.3, -11, 7.2, 19.5, -0.28, '#1e293b', '#64748b', '#090d16');
    nmRoundedEar(ctx, 11.5 + shift * 0.3, -11, 7.2, 19.5, 0.28, '#1e293b', '#64748b', '#090d16');

    // Fierce glowing amber-gold wolf eyes with 7 distinct reactions
    const wolfExpr = getCreatureFacialExpression(reaction, hold, 'gothic_strict');
    nmEye(ctx, -6.2 + shift, -5.5, 4.6, '#f59e0b', lx, ly, blink, true, reaction, hold, 'gothic_strict', -1);
    nmEye(ctx, 6.2 + shift, -5.5, 4.6, '#f59e0b', lx, ly, blink, true, reaction, hold, 'gothic_strict', 1);

    // Pronounced lupine snout + dark wolf nose + expressive wolf jaw across all 7 reactions!
    const snoutX = shift * 1.2 + 2.2 * profile;
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(snoutX, 2.2, 8.8, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Wolf nose
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.moveTo(snoutX - 3.6, -1.2);
    ctx.lineTo(snoutX + 3.6, -1.2);
    ctx.lineTo(snoutX, 2.0);
    ctx.closePath();
    ctx.fill();

    // Expressive wolf jaw + fangs matching every hold reaction
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.5;
    if (wolfExpr.mouthStyle === 'fierce_grin' || wolfExpr.mouthStyle === 'wow_o') {
      // Dramatic howling / amazed open wolf maw with crimson interior & fangs
      ctx.fillStyle = '#881337';
      ctx.beginPath();
      ctx.ellipse(snoutX, 5.8, wolfExpr.mouthStyle === 'wow_o' ? 3.5 : 5.4, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(snoutX - 3.6, 3.6);
      ctx.lineTo(snoutX - 2.6, 6.8);
      ctx.lineTo(snoutX - 1.6, 3.6);
      ctx.moveTo(snoutX + 1.6, 3.6);
      ctx.lineTo(snoutX + 2.6, 6.8);
      ctx.lineTo(snoutX + 3.6, 3.6);
      ctx.closePath();
      ctx.fill();
    } else if (wolfExpr.mouthStyle === 'sweet_smile') {
      // Warm friendly wolf smile
      ctx.beginPath();
      ctx.moveTo(snoutX - 5.0, 4.0);
      ctx.quadraticCurveTo(snoutX, 7.2, snoutX + 5.0, 4.0);
      ctx.stroke();
    } else if (wolfExpr.mouthStyle === 'shy_wavy') {
      ctx.beginPath();
      ctx.moveTo(snoutX - 4.0, 4.8);
      ctx.quadraticCurveTo(snoutX - 1.6, 3.4, snoutX, 4.8);
      ctx.quadraticCurveTo(snoutX + 1.6, 6.2, snoutX + 4.0, 4.6);
      ctx.stroke();
    } else if (wolfExpr.mouthStyle === 'smirk_side') {
      ctx.beginPath();
      ctx.moveTo(snoutX - 4.6, 4.8);
      ctx.quadraticCurveTo(snoutX + 1.0, 5.4, snoutX + 5.2, 3.1);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(snoutX + 2.0, 4.3);
      ctx.lineTo(snoutX + 3.2, 7.8);
      ctx.lineTo(snoutX + 4.2, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(snoutX - 5.2, 4.4);
      ctx.quadraticCurveTo(snoutX, 3.4, snoutX + 5.2, 4.4);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(snoutX - 4.4, 4.3);
      ctx.lineTo(snoutX - 3.2, 8.2);
      ctx.lineTo(snoutX - 2.0, 4.1);
      ctx.moveTo(snoutX + 2.0, 4.1);
      ctx.lineTo(snoutX + 3.2, 8.2);
      ctx.lineTo(snoutX + 4.4, 4.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return;
  }

  // =========================================================================
  // 29. GOTHIC CATHEDRAL GARGOYLE (Winged carved granite guardian — curved stone horns,
  //     chiseled brow, glowing molten amber eyes, stone cracks & spaded tail!)
  // =========================================================================
  if (k === 'gothic_gargoyle') {
    const tailWag = Math.sin(t * 2.4) * 3;
    // Spaded granite tail
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12 * profile, 18);
    ctx.quadraticCurveTo(-24 * profile - 6, 12 + tailWag, -20 * profile - 8, -2 + tailWag);
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(-20 * profile - 8, -7 + tailWag);
    ctx.lineTo(-24 * profile - 12, -1 + tailWag);
    ctx.lineTo(-20 * profile - 8, 2 + tailWag);
    ctx.lineTo(-16 * profile - 4, -1 + tailWag);
    ctx.closePath();
    ctx.fill();

    // Curved carved stone horns atop head
    [-1, 1].forEach((dir) => {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(dir * 5 + shift * 0.4, -13);
      ctx.bezierCurveTo(dir * 13 + shift * 0.4, -18, dir * 16 + shift * 0.4, -27, dir * 10 + shift * 0.4, -30);
      ctx.bezierCurveTo(dir * 12 + shift * 0.4, -24, dir * 9 + shift * 0.4, -19, dir * 9 + shift * 0.4, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Chiseled cathedral granite body
    const gg = ctx.createRadialGradient(-5, -6, 3, 0, 10, 32);
    gg.addColorStop(0, '#94a3b8');
    gg.addColorStop(0.5, '#475569');
    gg.addColorStop(1, '#1e293b');
    nmPlushTorso(ctx, -16, 26, 17.5, 19.5, gg);

    // Subtle weathered stone crack lines on chest
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(-2, 15);
    ctx.lineTo(-5, 20);
    ctx.moveTo(7, 13);
    ctx.lineTo(10, 18);
    ctx.stroke();

    // Perched stone claws
    nmLegs(ctx, t, g, 2, 13, 27, 5.4, 4.0, '#1e293b', '#94a3b8', false);

    // Glowing molten amber eyes under carved brow
    nmEye(ctx, -5.8 + shift, -4.5, 4.7, '#f59e0b', lx, ly, blink, true, reaction, hold, 'gothic_strict');
    nmEye(ctx, 5.8 + shift, -4.5, 4.7, '#f59e0b', lx, ly, blink, true, reaction, hold, 'gothic_strict');
    nmCuteMouth(ctx, shift, 3.8, '#0f172a', reaction, hold, 'gothic_strict');
    // Tiny stone lower tusks
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(shift - 3.6, 4.0);
    ctx.lineTo(shift - 2.6, 1.4);
    ctx.lineTo(shift - 1.6, 4.0);
    ctx.moveTo(shift + 1.6, 4.0);
    ctx.lineTo(shift + 2.6, 1.4);
    ctx.lineTo(shift + 3.6, 4.0);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // =========================================================================
  // 30. BASE RIVER OTTER (Glossy chestnut coat, cream belly, whiskered snout, holding shiny river pebble!)
  // =========================================================================
  if (k === 'base_otter') {
    const tailWag = Math.sin(t * 3.2) * 0.18;
    // Sleek rudder tail
    ctx.save();
    ctx.translate(-15 * profile, 20);
    ctx.rotate(-0.2 + tailWag);
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.ellipse(-9, 1, 13, 4.6, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    nmRoundedEar(ctx, -11.5, -13, 4.8, 7.5, -0.4, '#78350f', '#fde68a');
    nmRoundedEar(ctx, 11.5, -13, 4.8, 7.5, 0.4, '#78350f', '#fde68a');

    const og = ctx.createRadialGradient(-4, -5, 4, 0, 10, 32);
    og.addColorStop(0, '#b45309');
    og.addColorStop(0.55, '#78350f');
    og.addColorStop(1, '#451a03');
    nmPlushTorso(ctx, -16, 28, 17, 20.5, og);

    // Cream chest & belly patch
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(shift * 0.4, 15, 10.5, 10.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Favorite shiny turquoise river pebble cradled by paws on belly!
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(shift * 0.4, 14.5, 5.2, 3.8, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(shift * 0.4 - 1.8, 13.4, 1.3, 0, Math.PI * 2);
    ctx.fill();
    // Little front otter paws clutching pebble
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.ellipse(shift * 0.4 - 5.8, 14.8, 3.4, 2.5, 0.3, 0, Math.PI * 2);
    ctx.ellipse(shift * 0.4 + 5.8, 14.8, 3.4, 2.5, -0.3, 0, Math.PI * 2);
    ctx.fill();

    nmLegs(ctx, t, g, 2, 13, 28.5, 6.0, 3.8, '#451a03', '#78350f', hold > 0.3);

    // Plump cream otter snout + whiskers + button nose
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(shift, 1.8, 8.6, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();
    nmWhiskers(ctx, shift, 2.4, 5.5, '#f5d0a9');
    nmEye(ctx, -6.2 + shift, -5.2, 4.7, '#1e293b', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.2 + shift, -5.2, 4.7, '#1e293b', lx, ly, blink, false, reaction, hold);
    nmBlush(ctx, -10.8 + shift, 0.5, 4.0, 2.6, 0.58);
    nmBlush(ctx, 10.8 + shift, 0.5, 4.0, 2.6, 0.58);
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.ellipse(shift, -0.2, 3.2, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, shift, 3.8, '#451a03', reaction, hold);
    return;
  }

  // =========================================================================
  // 31. BASE MASKED RACCOON (Distinct bandit eye-mask, white-rimmed ears, bold ringed bushy tail!)
  // =========================================================================
  if (k === 'base_raccoon') {
    const tailWag = Math.sin(t * (3.0 + hold * 4.5)) * 0.25;
    // Iconic ringed raccoon tail
    ctx.save();
    ctx.translate(-15 * profile, 18);
    ctx.rotate(-0.38 + tailWag);
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.ellipse(-10, -4, 15.5, 7.6, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.2;
    [-4, -11, -18].forEach((rx) => {
      ctx.beginPath();
      ctx.moveTo(rx, -14);
      ctx.lineTo(rx - 4, 8);
      ctx.stroke();
    });
    ctx.restore();
    ctx.restore();

    nmRoundedEar(ctx, -11.5, -13, 6.8, 12.5, -0.32, '#f8fafc', '#1e293b');
    nmRoundedEar(ctx, 11.5, -13, 6.8, 12.5, 0.32, '#f8fafc', '#1e293b');

    const rg = ctx.createRadialGradient(-4, -5, 4, 0, 10, 32);
    rg.addColorStop(0, '#cbd5e1');
    rg.addColorStop(0.55, '#64748b');
    rg.addColorStop(1, '#334155');
    nmPlushTorso(ctx, -16, 28, 18.5, 21.5, rg);

    // Pale fluffy chest
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(shift * 0.4, 16, 10.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nimble dark raccoon paws
    nmLegs(ctx, t, g, 4, 10, 29, 5.2, 4.0, '#0f172a', '#475569', hold > 0.3);

    // Unmistakable white brow trim + dark bandit eye-mask!
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(shift, -1.5, 14.5, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-6.5 + shift, -4.2, 6.8, 5.2, -0.18, 0, Math.PI * 2);
    ctx.ellipse(6.5 + shift, -4.2, 6.8, 5.2, 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Vertical dark forehead stripe
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(shift - 1.8, -14.5, 3.6, 8.5, 1.8);
    ctx.fill();

    nmEye(ctx, -6.2 + shift, -4.2, 4.5, '#d97706', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.2 + shift, -4.2, 4.5, '#d97706', lx, ly, blink, false, reaction, hold);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(shift, 1.5, 2.8, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, shift, 4.8, '#0f172a', reaction, hold);
    return;
  }

  // =========================================================================
  // 32. MINIMAL SNOW LEOPARD (Sleek pale-ivory coat, crisp geometric rosette spots, long ringed tail!)
  // =========================================================================
  if (k === 'minimal_snow_leopard') {
    const tailWag = Math.sin(t * 2.2) * 5;
    // Long balanced snow leopard tail curling upward with minimalist spots
    ctx.save();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14 * profile, 19);
    ctx.bezierCurveTo(-28 * profile - 10, 14, -32 * profile - 8, -10 + tailWag, -18 * profile - 6, -14 + tailWag);
    ctx.stroke();
    ctx.fillStyle = '#334155';
    [[-24 * profile - 8, 6 + tailWag * 0.4], [-26 * profile - 8, -4 + tailWag * 0.8], [-19 * profile - 6, -13 + tailWag]].forEach(([tx, ty]) => {
      ctx.beginPath();
      ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    nmRoundedEar(ctx, -11.5, -13.5, 6.2, 10, -0.3, '#f1f5f9', '#cbd5e1', '#334155');
    nmRoundedEar(ctx, 11.5, -13.5, 6.2, 10, 0.3, '#f1f5f9', '#cbd5e1', '#334155');

    const sg = ctx.createRadialGradient(-4, -6, 4, 0, 10, 32);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(0.65, '#f1f5f9');
    sg.addColorStop(1, '#cbd5e1');
    nmPlushTorso(ctx, -16, 27, 17.5, 20, sg);

    // Clean geometric charcoal rosette rings along flanks
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.6;
    [[-10, 11, 2.7], [11, 13, 2.5], [-8, 19, 2.3], [9, 20, 2.2]].forEach(([rx, ry, rr]) => {
      ctx.beginPath();
      ctx.arc(rx - shift * 0.25, ry, rr, 0, Math.PI * 2);
      ctx.stroke();
    });

    nmLegs(ctx, t, g, 4, 10, 28.5, 5.4, 4.0, '#e2e8f0', '#94a3b8', false);
    nmWhiskers(ctx, shift, 2.5, 7.2, '#94a3b8');
    nmEye(ctx, -6.0 + shift, -4.8, 4.7, '#38bdf8', lx, ly, blink, true, reaction, hold, 'minimal');
    nmEye(ctx, 6.0 + shift, -4.8, 4.7, '#38bdf8', lx, ly, blink, true, reaction, hold, 'minimal');
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(shift - 2.6, 0.2);
    ctx.lineTo(shift + 2.6, 0.2);
    ctx.lineTo(shift, 2.6);
    ctx.closePath();
    ctx.fill();
    nmCuteMouth(ctx, shift, 4.6, '#334155', reaction, hold, 'minimal');
    return;
  }

  // =========================================================================
  // 33. MINIMAL PRISM BIRD (Architectural faceted kingfisher — cobalt, ivory & coral geometric facets!)
  // =========================================================================
  if (k === 'minimal_prism_bird') {
    const fl = flap * 0.72;
    ctx.save();
    // Back faceted cobalt wing
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.lineTo(-16, -25 - fl * 0.55);
    ctx.lineTo(12, -8);
    ctx.closePath();
    ctx.fill();

    // Geometric forked tail
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-10, 8);
    ctx.lineTo(-30, 14);
    ctx.lineTo(-22, 4);
    ctx.lineTo(-30, -4);
    ctx.closePath();
    ctx.fill();

    // Faceted chest & back polygons (cobalt top + warm coral-amber breast)
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.lineTo(-2, -12);
    ctx.lineTo(16, -8);
    ctx.lineTo(12, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.lineTo(12, 8);
    ctx.lineTo(16, 0);
    ctx.lineTo(2, 19);
    ctx.closePath();
    ctx.fill();

    // Crisp ivory throat triangle
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(17, -6);
    ctx.lineTo(14, 5);
    ctx.closePath();
    ctx.fill();

    // Sculpted angular crest + long kingfisher beak
    ctx.fillStyle = '#1e40af';
    ctx.beginPath();
    ctx.moveTo(4, -12);
    ctx.lineTo(12, -20);
    ctx.lineTo(19, -10);
    ctx.lineTo(12, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(18, -12);
    ctx.lineTo(32, -8);
    ctx.lineTo(17, -6);
    ctx.closePath();
    ctx.fill();

    // Front flapping cyan-white geometric wing
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.lineTo(2, -22 + fl * 0.85);
    ctx.lineTo(14, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp minimal eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(14.5, -11.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(15.0 + lx * 0.15, -11.5 + ly * 0.15, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // =========================================================================
  // 34. NEO PLUSH HAMSTER (Ultra-squishy caramel hamster with puffed cheeks & sunflower seed!)
  // =========================================================================
  if (k === 'neo_hamster') {
    nmRoundedEar(ctx, -12.5, -14, 5.4, 6.5, -0.35, '#d97706', '#fbcfe8');
    nmRoundedEar(ctx, 12.5, -14, 5.4, 6.5, 0.35, '#d97706', '#fbcfe8');

    const hg = ctx.createRadialGradient(-4, -5, 4, 0, 10, 32);
    hg.addColorStop(0, '#fde68a');
    hg.addColorStop(0.5, '#f59e0b');
    hg.addColorStop(1, '#b45309');
    nmPlushTorso(ctx, -16, 28, 20.5, 23, hg);

    // Cream plush belly
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(shift * 0.35, 15.5, 13.5, 11.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Striped sunflower seed held in tiny paws!
    ctx.save();
    ctx.translate(shift * 0.4, 15.5);
    ctx.rotate(Math.sin(t * 5) * 0.08);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.4, 5.6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-0.5, -4);
    ctx.lineTo(0.5, 4);
    ctx.stroke();
    ctx.restore();
    // Little pink paws gripping the seed
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.ellipse(shift * 0.4 - 4.5, 15.8, 3.2, 2.4, 0.25, 0, Math.PI * 2);
    ctx.ellipse(shift * 0.4 + 4.5, 15.8, 3.2, 2.4, -0.25, 0, Math.PI * 2);
    ctx.fill();

    nmLegs(ctx, t, g, 2, 13, 29, 5.2, 3.4, '#f9a8d4', null, hold > 0.3);

    // Iconic puffed rosy cheeks!
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(-9.5 + shift, 2.2, 7.2, 5.6, 0, 0, Math.PI * 2);
    ctx.ellipse(9.5 + shift, 2.2, 7.2, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();
    nmBlush(ctx, -10.5 + shift, 2.6, 4.8, 3.4, 0.72);
    nmBlush(ctx, 10.5 + shift, 2.6, 4.8, 3.4, 0.72);
    nmEye(ctx, -6.2 + shift, -4.8, 4.8, '#1e293b', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.2 + shift, -4.8, 4.8, '#1e293b', lx, ly, blink, false, reaction, hold);
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.ellipse(shift, 0.2, 2.2, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, shift, 3.6, '#92400e', reaction, hold);
    return;
  }

  // =========================================================================
  // 35. NEO CLOUD ALPACA (Fluffy wool cloud silhouette, long soft neck, perky ears & pastel scarf!)
  // =========================================================================
  if (k === 'neo_alpaca') {
    // Little fluffy wool tail
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(-16 * profile, 16, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Soft plush hooves
    nmLegs(ctx, t, g, 4, 9.2, 29.5, 4.4, 4.6, '#d6d3d1', '#78716c', hold > 0.3);

    // Cloud-fluff scalloped alpaca wool body + neck
    const ag = ctx.createRadialGradient(-4, -4, 4, 0, 10, 32);
    ag.addColorStop(0, '#ffffff');
    ag.addColorStop(0.65, '#fef3c7');
    ag.addColorStop(1, '#e7e5e4');
    ctx.fillStyle = ag;
    [
      [-11, 16, 10],
      [11, 16, 10],
      [0, 18, 12.5],
      [-7, 9, 9.5],
      [7, 9, 9.5],
      [shift * 0.35, -1, 10.5],
      [shift * 0.5, -10.5, 11.2],
    ].forEach(([cx, cy, cr]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    });

    // Cozy pastel mint-and-peach knitted neck scarf
    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.roundRect(-10 + shift * 0.35, 2.5, 20, 5.4, 2.7);
    ctx.fill();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.roundRect(4 + shift * 0.35, 6.0, 4.8, 9.2, 2.2);
    ctx.fill();

    // Tall fuzzy perky alpaca ears + forehead wool tuft
    nmRoundedEar(ctx, -8.5 + shift * 0.45, -18, 4.8, 13.5, -0.22, '#fef3c7', '#fbcfe8');
    nmRoundedEar(ctx, 8.5 + shift * 0.45, -18, 4.8, 13.5, 0.22, '#fef3c7', '#fbcfe8');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(shift * 0.5 - 3, -19.5, 4.2, 0, Math.PI * 2);
    ctx.arc(shift * 0.5 + 2.5, -19.5, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Gentle alpaca face on upper head
    nmEye(ctx, -4.8 + shift * 0.8, -11.5, 3.9, '#44403c', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 4.8 + shift * 0.8, -11.5, 3.9, '#44403c', lx, ly, blink, false, reaction, hold);
    nmBlush(ctx, -8.2 + shift * 0.8, -7.8, 3.4, 2.2, 0.62);
    nmBlush(ctx, 8.2 + shift * 0.8, -7.8, 3.4, 2.2, 0.62);
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.ellipse(shift * 0.85, -8.0, 2.1, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, shift * 0.85, -5.0, '#78716c', reaction, hold);
    return;
  }

  // =========================================================================
  // 36. ORGANIC BUMBLEBEE (Fuzzy golden-amber & espresso stripes, cute antennae, pollen baskets!)
  // =========================================================================
  if (k === 'organic_bee') {
    const buzz = Math.sin(t * 6.5) * 1.4;
    ctx.save();
    ctx.translate(0, buzz);

    // Cute tiny curling antennae
    [-1, 1].forEach((dir) => {
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(dir * 4.5 + shift * 0.4, -14);
      ctx.quadraticCurveTo(dir * 9 + shift * 0.4, -24, dir * 13 + shift * 0.4, -22);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(dir * 13 + shift * 0.4, -22, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Fuzzy plump golden-honey bee body
    const bg = ctx.createRadialGradient(-4, -5, 4, 0, 8, 28);
    bg.addColorStop(0, '#fef08a');
    bg.addColorStop(0.55, '#facc15');
    bg.addColorStop(1, '#ca8a04');
    nmPlushTorso(ctx, -15, 24, 17, 19, bg);

    // Velvet espresso honeybee stripes across torso
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.roundRect(-16.5, 7.5, 33, 4.6, 2.3);
    ctx.roundRect(-14.5, 15.5, 29, 4.4, 2.2);
    ctx.fill();

    // Cute tiny stinger nub + golden pollen baskets on dangling feet
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.moveTo(-3, 24);
    ctx.lineTo(0, 29);
    ctx.lineTo(3, 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(-8, 25.5, 3.0, 0, Math.PI * 2);
    ctx.arc(8, 25.5, 3.0, 0, Math.PI * 2);
    ctx.fill();

    nmBlush(ctx, -10 + shift, 1.2, 4.2, 2.8, 0.65);
    nmBlush(ctx, 10 + shift, 1.2, 4.2, 2.8, 0.65);
    nmEye(ctx, -5.6 + shift, -4.5, 4.8, '#451a03', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 5.6 + shift, -4.5, 4.8, '#451a03', lx, ly, blink, false, reaction, hold);
    nmCuteMouth(ctx, shift, 2.6, '#451a03', reaction, hold);
    ctx.restore();
    return;
  }

  // =========================================================================
  // 37. ORGANIC WOODLAND BADGER (Unmistakable black-and-white striped badger face, sturdy paws & clover sprig!)
  // =========================================================================
  if (k === 'organic_badger') {
    nmRoundedEar(ctx, -11.5, -13.5, 5.6, 8.2, -0.35, '#1e293b', '#f8fafc');
    nmRoundedEar(ctx, 11.5, -13.5, 5.6, 8.2, 0.35, '#1e293b', '#f8fafc');

    const bg = ctx.createRadialGradient(-4, -4, 4, 0, 12, 34);
    bg.addColorStop(0, '#94a3b8');
    bg.addColorStop(0.55, '#475569');
    bg.addColorStop(1, '#1e293b');
    nmPlushTorso(ctx, -16, 28, 19, 22, bg);

    // Dark forest chest & sturdy digging paws
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(shift * 0.35, 17, 12.5, 9.8, 0, 0, Math.PI * 2);
    ctx.fill();
    nmLegs(ctx, t, g, 4, 10.5, 29, 5.8, 4.2, '#0f172a', '#64748b', hold > 0.3);

    // Crisp iconic white-and-black vertical badger face mask!
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(shift, -2.5, 14.2, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Twin dark vertical eye-bands running from ears down across eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-6.4 + shift, -4.0, 4.4, 9.2, -0.14, 0, Math.PI * 2);
    ctx.ellipse(6.4 + shift, -4.0, 4.4, 9.2, 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Little lucky green clover tucked behind ear
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(12.5 + shift * 0.3, -15.5, 2.5, 0, Math.PI * 2);
    ctx.arc(15.5 + shift * 0.3, -13.5, 2.5, 0, Math.PI * 2);
    ctx.arc(13.0 + shift * 0.3, -12.0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    nmEye(ctx, -6.2 + shift, -4.2, 4.2, '#78350f', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6.2 + shift, -4.2, 4.2, '#78350f', lx, ly, blink, false, reaction, hold);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(shift, 1.6, 3.0, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
    nmCuteMouth(ctx, shift, 5.2, '#1e293b', reaction, hold);
    return;
  }

  // =========================================================================
  // 38. PIKACHU VARIANTS (Spark / Cyber / Leaf — iconic lightning tail, nose dot, leaf sprout / visor)
  // =========================================================================
  const leaf = k === 'pikachu_leaf';
  const cyber = k === 'pikachu_cyber';
  const main = leaf ? '#86efac' : cyber ? '#ddd6fe' : '#fde047';
  const shade = leaf ? '#15803d' : cyber ? '#6d28d9' : '#eab308';
  const dark = leaf ? '#14532d' : cyber ? '#312e81' : '#854d0e';
  const wag = Math.sin(t * (hold > 0.3 ? 7 : 2.8)) * 0.24;
  ctx.save();
  ctx.translate(-15 * (1 - turn.frontFactor * 0.5), 18);
  ctx.rotate(-0.32 + wag);
  ctx.fillStyle = main;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(2, 4);
  ctx.lineTo(-9, -6);
  ctx.lineTo(-2, -18);
  ctx.lineTo(8, -28);
  ctx.lineTo(15, -10);
  ctx.lineTo(6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  [-1, 1].forEach((d) => {
    ctx.save();
    ctx.translate(d * 10, -12);
    ctx.rotate(d * (0.28 + Math.sin(t * 2.5) * 0.08));
    nmRoundedEar(ctx, 0, 0, 6.2, 22, 0, main, null, dark);
    ctx.restore();
  });

  if (leaf) {
    // Sprouting little leaf crown on Leaf Pikachu
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(shift * 0.3 - 3, -20, 6, 3, -0.5, 0, Math.PI * 2);
    ctx.ellipse(shift * 0.3 + 4, -19, 5, 2.6, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const pg = ctx.createRadialGradient(-5, -6, 4, 0, 10, 32);
  pg.addColorStop(0, '#fffbeb');
  pg.addColorStop(0.45, main);
  pg.addColorStop(1, shade);
  nmPlushTorso(ctx, -16, 28, 18.5, 21.5, pg);
  nmLegs(ctx, t, g, 2, 15, 29, 7.6, 4.6, dark, '#fef08a', hold > 0.3);
  if (!cyber) {
    nmEye(ctx, -6 + shift, -4, 5.4, '#1e293b', lx, ly, blink, false, reaction, hold);
    nmEye(ctx, 6 + shift, -4, 5.4, '#1e293b', lx, ly, blink, false, reaction, hold);
    // Tiny cute dark nose dot
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(shift, 1.4, 1.8, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-12 + shift, -8, 24, 8.2, 4);
    ctx.fill();
    const cybExpr = getCreatureFacialExpression(reaction, hold, 'minimal');
    ctx.fillStyle = cybExpr.eyeStyle === 'fierce_glare' ? '#fb7185' : cybExpr.eyeStyle === 'coin_glint' ? '#fde047' : '#22d3ee';
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    if (cybExpr.eyeStyle === 'happy_arc') {
      [-5, 5].forEach((ex) => {
        ctx.beginPath();
        ctx.arc(ex + shift, -3.2, 2.4, Math.PI + 0.2, -0.2);
        ctx.stroke();
      });
    } else if (cybExpr.eyeStyle === 'wink_left') {
      ctx.beginPath();
      ctx.moveTo(-7.2 + shift, -4);
      ctx.quadraticCurveTo(-5 + shift, -6, -2.8 + shift, -4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5 + shift, -4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (cybExpr.eyeStyle === 'star_glint') {
      drawFourPointStar(ctx, -5 + shift, -4, 3.0, '#fde047');
      drawFourPointStar(ctx, 5 + shift, -4, 3.0, '#fde047');
    } else if (cybExpr.eyeStyle === 'coin_glint') {
      ctx.beginPath();
      ctx.arc(-5 + shift, -4, 2.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5 + shift, -4, 2.6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (cybExpr.eyeStyle === 'fierce_glare') {
      ctx.beginPath();
      ctx.moveTo(-7.5 + shift, -6);
      ctx.lineTo(-2.5 + shift, -3.2);
      ctx.moveTo(7.5 + shift, -6);
      ctx.lineTo(2.5 + shift, -3.2);
      ctx.stroke();
    } else {
      const shyOff = cybExpr.eyeStyle === 'shy_avert' ? 1.5 : 0;
      ctx.beginPath();
      ctx.arc(-5 + shift + shyOff, -4 + shyOff * 0.4, cybExpr.eyeStyle === 'smug_raised' ? 1.7 : 2.5, 0, Math.PI * 2);
      ctx.arc(5 + shift + shyOff, -4 + shyOff * 0.4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  nmBlush(ctx, -11.5 + shift, 3, 5.0, 4.0, hold > 0.3 ? 0.92 : 0.78);
  nmBlush(ctx, 11.5 + shift, 3, 5.0, 4.0, hold > 0.3 ? 0.92 : 0.78);
  nmCuteMouth(ctx, shift, 5, '#9f1239', reaction, hold);
}
