import { getCreatureFacialExpression, type HoldReactionStyle, type TurnTransform } from './turnMath';

/**
 * Artistic coral lagoon underwater scene with layered depth, volumetric light rays,
 * caustic floor reflections, multi-species corals, pearl shell, kelp, plankton, and glass bubbles.
 */
export function drawCoralLagoonArtistic(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  ctx.save();

  // 1. Rich oceanic depth gradient (sunlit aqua surface -> cobalt midwater -> deep lagoon)
  const sea = ctx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#0ea5e9');
  sea.addColorStop(0.24, '#0284c7');
  sea.addColorStop(0.62, '#0369a1');
  sea.addColorStop(1, '#082f49');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, w, h);

  // 2. Shimmering water surface glow at top
  const surfGlow = ctx.createRadialGradient(w * 0.5, -h * 0.08, 12, w * 0.5, h * 0.05, w * 0.68);
  surfGlow.addColorStop(0, 'rgba(186, 230, 253, 0.52)');
  surfGlow.addColorStop(0.5, 'rgba(56, 189, 248, 0.18)');
  surfGlow.addColorStop(1, 'rgba(2, 132, 199, 0)');
  ctx.fillStyle = surfGlow;
  ctx.fillRect(0, 0, w, h * 0.55);

  // Surface wave ribbon
  ctx.save();
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 14) {
    const sy = 5 + Math.sin(x * 0.035 + t * 1.8) * 2.6;
    if (x === 0) ctx.moveTo(x, sy);
    else ctx.lineTo(x, sy);
  }
  ctx.stroke();
  ctx.restore();

  // 3. Volumetric sun shafts slanting through water
  for (let i = 0; i < 5; i++) {
    const rx = w * (0.1 + i * 0.21) + Math.sin(t * 0.65 + i * 1.4) * 14;
    const rw = 26 + (i % 3) * 12;
    const shaftGrad = ctx.createLinearGradient(rx, 0, rx - 30, h * 0.88);
    shaftGrad.addColorStop(0, 'rgba(224, 242, 254, 0.22)');
    shaftGrad.addColorStop(0.55, 'rgba(125, 211, 252, 0.09)');
    shaftGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = shaftGrad;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + rw, 0);
    ctx.lineTo(rx + rw * 0.6 - 38, h * 0.9);
    ctx.lineTo(rx - 52, h * 0.9);
    ctx.closePath();
    ctx.fill();
  }

  // 4. Atmospheric distant coral reef silhouettes (depth parallax)
  ctx.fillStyle = 'rgba(7, 89, 133, 0.52)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.72);
  ctx.quadraticCurveTo(w * 0.14, h * 0.52, w * 0.28, h * 0.68);
  ctx.quadraticCurveTo(w * 0.44, h * 0.58, w * 0.58, h * 0.74);
  ctx.quadraticCurveTo(w * 0.76, h * 0.52, w * 0.92, h * 0.66);
  ctx.lineTo(w, h * 0.62);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Midground rock shelf
  ctx.fillStyle = 'rgba(12, 74, 110, 0.65)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.8);
  ctx.quadraticCurveTo(w * 0.22, h * 0.66, w * 0.45, h * 0.82);
  ctx.quadraticCurveTo(w * 0.75, h * 0.7, w, h * 0.82);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // 5. Sculpted warm golden-sand seabed with shimmering caustic ripples
  const sandGrad = ctx.createLinearGradient(0, h * 0.82, 0, h);
  sandGrad.addColorStop(0, '#fcd34d');
  sandGrad.addColorStop(0.45, '#d9a441');
  sandGrad.addColorStop(1, '#92612b');
  ctx.fillStyle = sandGrad;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.87);
  ctx.quadraticCurveTo(w * 0.28, h * 0.8, w * 0.56, h * 0.87);
  ctx.quadraticCurveTo(w * 0.82, h * 0.92, w, h * 0.85);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Caustic light arcs on sand
  ctx.strokeStyle = 'rgba(254, 249, 195, 0.34)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const cx = w * (0.12 + i * 0.16) + Math.sin(t * 1.4 + i) * 9;
    const cy = h * (0.9 + (i % 2) * 0.035);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 20 + (i % 3) * 6, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 6. Swaying kelp fronds on left & right edges
  const drawKelp = (baseX: number, height: number, phase: number, col: string) => {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    const sway1 = Math.sin(t * 1.6 + phase) * 9;
    const sway2 = Math.sin(t * 1.6 + phase + 1.2) * 14;
    const topX = baseX + sway2;
    const topY = h - height;
    ctx.beginPath();
    ctx.moveTo(baseX, h + 2);
    ctx.bezierCurveTo(baseX + sway1, h - height * 0.35, baseX - sway1 * 0.6, h - height * 0.72, topX, topY);
    ctx.stroke();
    ctx.fillStyle = col;
    for (let k = 1; k <= 4; k++) {
      const f = k / 5;
      const lx = baseX + (sway1 * (1 - f) + sway2 * f) * 0.7;
      const ly = h - height * f;
      const side = k % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.ellipse(lx + side * 6.5, ly, 7.5, 3.2, side * -0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  drawKelp(w * 0.06, h * 0.56, 0.2, '#059669');
  drawKelp(w * 0.11, h * 0.42, 1.5, '#10b981');
  drawKelp(w * 0.93, h * 0.52, 2.3, '#059669');
  drawKelp(w * 0.88, h * 0.38, 0.9, '#34d399');

  // 7. Branching staghorn coral (left) & fan/anemone coral (right)
  const drawBranchCoral = (bx: number, by: number, scale: number, c1: string, c2: string) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(scale, scale);
    const grad = ctx.createLinearGradient(0, 0, 0, -42);
    grad.addColorStop(0, c2);
    grad.addColorStop(1, c1);
    ctx.strokeStyle = grad;
    ctx.lineCap = 'round';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-4, -18, -14, -34);
    ctx.moveTo(-4, -14);
    ctx.quadraticCurveTo(4, -24, 12, -38);
    ctx.moveTo(-8, -22);
    ctx.quadraticCurveTo(-18, -24, -22, -31);
    ctx.moveTo(5, -22);
    ctx.quadraticCurveTo(16, -22, 20, -28);
    ctx.stroke();
    ctx.restore();
  };
  drawBranchCoral(w * 0.18, h * 0.91, 0.88, '#fda4af', '#e11d48');
  drawBranchCoral(w * 0.82, h * 0.92, 0.82, '#c084fc', '#7e22ce');

  // Luminous pearl clam shell on seabed
  const shX = w * 0.72;
  const shY = h * 0.9;
  ctx.fillStyle = '#fbcfe8';
  ctx.beginPath();
  ctx.ellipse(shX, shY + 2, 12, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f472b6';
  ctx.beginPath();
  ctx.ellipse(shX - 2, shY - 3, 10, 5.5, -0.35, Math.PI, Math.PI * 2);
  ctx.fill();
  const pearlGlow = ctx.createRadialGradient(shX, shY - 1, 0.5, shX, shY - 1, 7);
  pearlGlow.addColorStop(0, '#ffffff');
  pearlGlow.addColorStop(0.55, '#fef9c3');
  pearlGlow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = pearlGlow;
  ctx.beginPath();
  ctx.arc(shX, shY - 1, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shX, shY - 1, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // 8. Drifting bioluminescent plankton motes
  for (let i = 0; i < 14; i++) {
    const px = ((i * 59 + Math.sin(t * 0.7 + i * 1.9) * 16) % w + w) % w;
    const py = ((i * 37 + Math.cos(t * 0.55 + i) * 12) % (h * 0.82)) + h * 0.06;
    const alpha = 0.22 + 0.35 * Math.sin(t * 2.1 + i * 1.3);
    ctx.fillStyle = i % 3 === 0 ? `rgba(165, 243, 252, ${alpha.toFixed(2)})` : `rgba(254, 240, 138, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.3 + (i % 2) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // 9. Glossy glass rising bubbles
  for (let i = 0; i < 11; i++) {
    const bx = ((i * 73 + 22 + Math.sin(t * 1.3 + i * 1.7) * 9) % (w - 16)) + 8;
    const by = h - (((i * 47 + t * (20 + (i % 3) * 8)) % (h + 16)) - 8);
    const br = 2.4 + (i % 4) * 1.25;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(bx - br * 0.32, by - br * 0.32, br * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMarineEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  iris: string,
  lx: number,
  ly: number,
  blink: number,
  reaction: HoldReactionStyle | null,
  hold: number,
  eyeSide?: -1 | 1
): void {
  const side: -1 | 1 = eyeSide ?? (x < 0 ? -1 : 1);
  const expr = getCreatureFacialExpression(reaction, hold, 'glass');
  ctx.save();
  ctx.translate(x, y);

  if (expr.eyeStyle === 'happy_arc') {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2, r * 0.36);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, r * 0.2, r * 0.74, Math.PI + 0.22, -0.22);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (expr.eyeStyle === 'wink_left' && side < 0) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2, r * 0.34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.76, r * 0.08);
    ctx.quadraticCurveTo(0, -r * 0.42, r * 0.76, r * 0.08);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (blink > 0.62 && hold <= 0.2) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.8, r * 0.3);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const eyeScaleY =
    expr.eyeStyle === 'shy_avert'
      ? 0.84
      : expr.eyeStyle === 'coin_glint' || expr.eyeStyle === 'star_glint'
        ? 1.2
        : 1.08;
  const lookX = expr.eyeStyle === 'shy_avert' ? r * 0.34 : lx * 0.28;
  const lookY = expr.eyeStyle === 'shy_avert' ? r * 0.22 : ly * 0.25;

  // Soft shadow ring
  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 0.6, r * 1.08, r * eyeScaleY * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sclera
  const sc = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, 0, r * 1.1);
  sc.addColorStop(0, '#ffffff');
  sc.addColorStop(0.86, '#f8fafc');
  sc.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = sc;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * eyeScaleY, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iris
  const ir = ctx.createRadialGradient(lookX, lookY + r * 0.22, r * 0.1, lookX, lookY, r * 0.68);
  ir.addColorStop(0, '#ffffff');
  ir.addColorStop(0.28, iris);
  ir.addColorStop(1, '#090d16');
  ctx.fillStyle = ir;
  ctx.beginPath();
  ctx.arc(lookX, lookY, r * 0.65, 0, Math.PI * 2);
  ctx.fill();

  // Pupil
  ctx.fillStyle = '#050811';
  ctx.beginPath();
  ctx.arc(lookX * 1.08, lookY * 1.05, r * 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Expression-specific catchlights
  if (expr.eyeStyle === 'star_glint') {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const sr = i % 2 === 0 ? r * 0.52 : r * 0.18;
      const sx = lookX + Math.cos(a) * sr;
      const sy = lookY + Math.sin(a) * sr;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
  } else if (expr.eyeStyle === 'coin_glint') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = Math.max(1.2, r * 0.22);
    ctx.beginPath();
    ctx.arc(lookX, lookY, r * 0.44, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lookX * 0.55 - r * 0.28, lookY * 0.5 - r * 0.32, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lookX * 0.55 + r * 0.24, lookY * 0.5 + r * 0.24, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Upper lash / expressive brow curve
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.4, r * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (expr.eyeStyle === 'fierce_glare') {
    ctx.moveTo(-r * 0.95, side < 0 ? -r * 1.25 : -r * 0.55);
    ctx.lineTo(r * 0.95, side < 0 ? -r * 0.55 : -r * 1.25);
  } else if (expr.eyeStyle === 'smug_raised') {
    ctx.moveTo(-r * 0.95, side < 0 ? -r * 1.38 : -r * 0.82);
    ctx.quadraticCurveTo(0, side < 0 ? -r * 1.65 : -r * 0.82, r * 0.95, -r * 0.95);
  } else {
    ctx.arc(0, 0, r * 1.02, Math.PI * 1.12, Math.PI * 1.88);
  }
  ctx.stroke();
  ctx.restore();
}

function drawMarineBlush(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0.5, x, y, Math.max(rx, ry));
  g.addColorStop(0, `rgba(251, 113, 133, ${alpha})`);
  g.addColorStop(1, 'rgba(251, 113, 133, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * 1. TROPICAL REEF FISH (Anatomically proportioned clown/butterfly reef fish with smooth 3D yaw)
 */
export function drawArtisticSeaFish(
  ctx: CanvasRenderingContext2D,
  t: number,
  blink: number,
  lx: number,
  ly: number,
  turn: TurnTransform,
  reaction: HoldReactionStyle | null,
  hold: number
): void {
  const wagFreq = hold > 0.3 && (reaction === 'playful' || reaction === 'acrobatic') ? 9.5 : 4.6;
  const wag = Math.sin(t * wagFreq) * (0.28 + hold * 0.18);
  const finFlutter = Math.sin(t * (wagFreq * 1.2)) * 0.28;
  const front = turn.frontFactor;
  const profile = 1 - front;

  // 1. Flowing bi-lobed tail fin (swings behind body smoothly during 3D turn)
  ctx.save();
  ctx.translate(-22 * profile, 1);
  ctx.scale(Math.max(0.32, profile * 0.95 + 0.18), 1);
  ctx.rotate(wag);
  const tailGrad = ctx.createLinearGradient(0, 0, -22, 0);
  tailGrad.addColorStop(0, '#ea580c');
  tailGrad.addColorStop(0.55, '#fb923c');
  tailGrad.addColorStop(0.88, '#fef08a');
  tailGrad.addColorStop(1, 'rgba(254, 240, 138, 0.85)');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(4, -4);
  ctx.bezierCurveTo(-6, -16, -20, -18, -22, -8);
  ctx.quadraticCurveTo(-14, 0, -22, 9);
  ctx.bezierCurveTo(-19, 19, -5, 16, 4, 4);
  ctx.closePath();
  ctx.fill();
  // Tail fin rays
  ctx.strokeStyle = 'rgba(255, 247, 237, 0.55)';
  ctx.lineWidth = 1.1;
  [-7, -2, 3, 8].forEach((ry) => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-9, ry * 0.6, -18, ry);
    ctx.stroke();
  });
  ctx.restore();

  // 2. Sculpted dorsal & ventral fins
  ctx.save();
  const dorsalGrad = ctx.createLinearGradient(0, -25, 0, -8);
  dorsalGrad.addColorStop(0, '#fde047');
  dorsalGrad.addColorStop(0.55, '#f97316');
  dorsalGrad.addColorStop(1, '#c2410c');
  ctx.fillStyle = dorsalGrad;
  ctx.beginPath();
  ctx.moveTo(8 * profile, -12);
  ctx.bezierCurveTo(2 * profile, -26 - finFlutter * 5, -14 * profile, -25, -19 * profile, -8);
  ctx.quadraticCurveTo(-6 * profile, -11, 8 * profile, -12);
  ctx.closePath();
  ctx.fill();

  // Ventral fin
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.moveTo(0, 13);
  ctx.bezierCurveTo(-5 * profile, 22, -16 * profile, 20, -18 * profile, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3. Streamlined fusiform body with 3D pearlescent shading
  const bodyRx = 23 * (0.72 + 0.28 * profile);
  const bodyRy = 15.5;
  const bodyGrad = ctx.createRadialGradient(4 * profile, -5, 2, 0, 2, 26);
  bodyGrad.addColorStop(0, '#ffedd5');
  bodyGrad.addColorStop(0.32, '#fb923c');
  bodyGrad.addColorStop(0.75, '#ea580c');
  bodyGrad.addColorStop(1, '#9a3412');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(bodyRx, 0);
  ctx.bezierCurveTo(bodyRx * 0.85, -bodyRy, -bodyRx * 0.55, -bodyRy * 1.05, -bodyRx, -2);
  ctx.quadraticCurveTo(-bodyRx * 1.04, 0, -bodyRx, 2);
  ctx.bezierCurveTo(-bodyRx * 0.55, bodyRy * 1.05, bodyRx * 0.85, bodyRy, bodyRx, 0);
  ctx.closePath();
  ctx.fill();

  // Clipped reef markings (pearl bands + subtle golden belly highlight)
  ctx.save();
  ctx.clip();
  // Soft sunlit dorsal rim
  const rimGrad = ctx.createLinearGradient(0, -bodyRy, 0, bodyRy);
  rimGrad.addColorStop(0, 'rgba(255, 251, 235, 0.42)');
  rimGrad.addColorStop(0.35, 'rgba(255, 251, 235, 0)');
  rimGrad.addColorStop(0.85, 'rgba(254, 215, 170, 0.28)');
  rimGrad.addColorStop(1, 'rgba(124, 45, 18, 0.32)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(-30, -20, 60, 40);

  // Two sculpted clownfish pearl stripes with dark contour
  const drawBand = (bx: number, bw: number) => {
    ctx.strokeStyle = 'rgba(67, 20, 7, 0.55)';
    ctx.lineWidth = bw + 2.2;
    ctx.beginPath();
    ctx.moveTo(bx, -18);
    ctx.quadraticCurveTo(bx + 4 * profile, 0, bx - 1, 18);
    ctx.stroke();
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = bw;
    ctx.beginPath();
    ctx.moveTo(bx, -18);
    ctx.quadraticCurveTo(bx + 4 * profile, 0, bx - 1, 18);
    ctx.stroke();
  };
  drawBand(3 * profile, 5.2);
  drawBand(-11 * profile, 4.2);

  // Subtle scale shimmer dots
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  [[-4, -4], [-6, 3], [8, -5]].forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.arc(sx * profile, sy, 1.5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // 4. Translucent fluttering pectoral fin
  ctx.save();
  ctx.translate(1 * profile, 5);
  ctx.rotate(0.35 + finFlutter);
  const pecGrad = ctx.createLinearGradient(0, 0, -12, 8);
  pecGrad.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
  pecGrad.addColorStop(1, 'rgba(251, 146, 60, 0.45)');
  ctx.fillStyle = pecGrad;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.bezierCurveTo(-4, -3, -13, 2, -10, 9);
  ctx.bezierCurveTo(-5, 12, 2, 6, 2, 0);
  ctx.fill();
  ctx.restore();

  // 5. Eyes & face — true 3D cheek projection so the far eye only wraps around the snout near front view
  //    (never popping out mid-flank or behind the gills!) and swaps seamlessly across drawDir flip at front = 1.
  const yawAngle = profile * Math.PI * 0.5;
  const sinYaw = Math.sin(yawAngle); // 1 at profile, 0 at front
  const cosYaw = Math.cos(yawAngle); // 0 at profile, 1 at front
  const nearEyeX = 11.4 * sinYaw - 5.6 * cosYaw;
  const farEyeX = 11.4 * sinYaw + 5.6 * cosYaw;

  // Far-side eye emerges smoothly around the snout brow only once turning past ~52% front-facing
  if (front > 0.52) {
    const farVis = Math.min(1, (front - 0.52) / 0.48);
    ctx.save();
    ctx.translate(farEyeX, -2.4);
    ctx.scale(0.36 + 0.64 * farVis, 0.86 + 0.14 * farVis);
    drawMarineEye(ctx, 0, 0, 4.5, '#0284c7', lx, ly, blink, reaction, hold);
    ctx.restore();
    if (farVis > 0.45) {
      drawMarineBlush(ctx, farEyeX + 1.4, 3.6, 3.2 * farVis, 2.0, 0.45 * farVis);
    }
  }

  drawMarineEye(ctx, nearEyeX, -2.4, 4.5 + 0.2 * profile, '#0284c7', lx, ly, blink, reaction, hold);
  drawMarineBlush(ctx, nearEyeX - 2.0 * sinYaw - 1.4 * cosYaw, 3.6, 3.6, 2.2, hold > 0.3 && reaction === 'shy' ? 0.85 : 0.55);

  // Cute expressive fish mouth centered cleanly at the snout tip
  const mouthX = 18.8 * sinYaw;
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (hold > 0.3 && reaction === 'sparkle') {
    ctx.fillStyle = '#fb7185';
    ctx.arc(mouthX - 0.8 * sinYaw, 3.3, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.moveTo(mouthX - 3.0, 3.7);
    ctx.quadraticCurveTo(mouthX - 0.4 * sinYaw, 6.1, mouthX + 2.6 * (1 - 0.35 * sinYaw), 3.4);
    ctx.stroke();
  }
}

/**
 * 2. REEF SQUID (Anatomical torpedo mantle, diamond fins, sculpted head, 8 arms + 2 feeding tentacles)
 */
export function drawArtisticSeaSquid(
  ctx: CanvasRenderingContext2D,
  t: number,
  blink: number,
  lx: number,
  ly: number,
  turn: TurnTransform,
  reaction: HoldReactionStyle | null,
  hold: number
): void {
  const pulse = Math.sin(t * (hold > 0.3 && reaction === 'sparkle' ? 7.5 : 3.2));
  const jetStretch = Math.max(0, pulse) * 0.14;
  const front = turn.frontFactor;
  const profile = 1 - front;
  const bioGlow = hold > 0.3 && reaction === 'sparkle' ? 0.85 : 0.35 + 0.25 * Math.sin(t * 2.6);

  ctx.save();
  // Slight hydrodynamic pitch along travel direction
  ctx.rotate(profile * -0.18);

  // 1. Eight tapering arms + 2 long clubbed feeding tentacles trailing behind head
  const tentBaseX = 4 * profile;
  const tentBaseY = 9;
  for (let i = 0; i < 8; i++) {
    const spread = (i - 3.5) / 3.5; // -1..1
    const isBack = i < 3 || i > 5;
    const wave = Math.sin(t * (3.6 + (hold > 0.3 ? 2.8 : 0)) + i * 0.72) * (5.5 + Math.abs(spread) * 2.5);
    const len = 21 + (i % 2) * 4;
    const sx = tentBaseX + spread * 6;
    const sy = tentBaseY + Math.abs(spread) * 1.8;
    const ex = sx - len * (0.72 * profile + 0.18) + spread * 14 * front + wave * 0.65;
    const ey = sy + 14 + spread * 9 * profile + Math.cos(t * 3 + i) * 3;

    ctx.strokeStyle = isBack ? '#a21caf' : '#e879f9';
    ctx.lineWidth = isBack ? 2.4 : 3.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo((sx + ex) * 0.5 + wave * 0.4, (sy + ey) * 0.5 + 3, ex, ey);
    ctx.stroke();

    // Delicate pearl suckers on front arms
    if (!isBack) {
      ctx.fillStyle = '#fdf4ff';
      for (let k = 1; k <= 3; k++) {
        const f = k / 4.2;
        const px = sx + (ex - sx) * f + wave * 0.15;
        const py = sy + (ey - sy) * f + 1.4;
        ctx.beginPath();
        ctx.arc(px, py, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Two longer feeding tentacles with sculpted paddle clubs
  [-1, 1].forEach((side, idx) => {
    const wave = Math.sin(t * 4.1 + idx * 2.1) * 7.5;
    const sx = tentBaseX + side * 4;
    const sy = tentBaseY + 2;
    const ex = sx - 28 * profile + side * 15 * front + wave;
    const ey = sy + 19 + side * 6;
    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.bezierCurveTo(sx - 8 * profile, sy + 9, ex + 5, ey - 6, ex, ey);
    ctx.stroke();
    // Paddle club tip
    ctx.fillStyle = '#f5d0fe';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 3.8, 2.1, side * 0.4, 0, Math.PI * 2);
    ctx.fill();
  });

  // 2. Diamond-shaped apical lateral fins on mantle tip
  const finFlap = Math.sin(t * 5.2) * 0.25;
  ctx.save();
  ctx.translate(10 * profile, -19 - jetStretch * 6);
  ctx.rotate(profile * 0.32);
  [-1, 1].forEach((side) => {
    ctx.save();
    ctx.rotate(side * finFlap);
    const fGrad = ctx.createLinearGradient(0, -6, side * 15, 6);
    fGrad.addColorStop(0, '#c026d3');
    fGrad.addColorStop(1, 'rgba(103, 232, 249, 0.82)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.quadraticCurveTo(side * 15, -3, side * 12, 7);
    ctx.quadraticCurveTo(side * 4, 8, 0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();

  // 3. Sleek streamlined torpedo mantle
  const mGrad = ctx.createRadialGradient(4 * profile, -12, 2, 4 * profile, -6, 26);
  mGrad.addColorStop(0, '#fdf4ff');
  mGrad.addColorStop(0.35, '#e879f9');
  mGrad.addColorStop(0.76, '#a21caf');
  mGrad.addColorStop(1, '#581c87');
  ctx.fillStyle = mGrad;
  ctx.beginPath();
  ctx.moveTo(11 * profile, -26 - jetStretch * 8); // Mantle apex
  ctx.bezierCurveTo(22 * profile + 13 * front, -15, 19 * profile + 13 * front, 2, 10 * profile + 9 * front, 6);
  ctx.quadraticCurveTo(3 * profile, 8, -5 * profile - 9 * front, 5);
  ctx.bezierCurveTo(-11 * profile - 13 * front, -2, -2 * profile - 13 * front, -16, 11 * profile, -26 - jetStretch * 8);
  ctx.closePath();
  ctx.fill();

  // Bioluminescent iridescent spots along mantle
  const spots: Array<[number, number, number]> = [
    [8 * profile, -17, 2.2],
    [13 * profile + 3 * front, -10, 1.8],
    [3 * profile - 3 * front, -11, 1.6],
    [9 * profile, -4, 1.9],
  ];
  spots.forEach(([sx, sy, sr], idx) => {
    const col = idx % 2 === 0 ? `rgba(103, 232, 249, ${bioGlow.toFixed(2)})` : `rgba(254, 240, 138, ${bioGlow.toFixed(2)})`;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  });

  // Mantle collar rim
  ctx.strokeStyle = 'rgba(253, 244, 255, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4 * profile - 8 * front, 4);
  ctx.quadraticCurveTo(3 * profile, 7.5, 10 * profile + 8 * front, 5);
  ctx.stroke();

  // 4. Head segment + big expressive lateral/front squid eyes
  const headGrad = ctx.createRadialGradient(3 * profile, 5, 1, 3 * profile, 7, 11);
  headGrad.addColorStop(0, '#fae8ff');
  headGrad.addColorStop(1, '#c026d3');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(3.5 * profile, 7.5, 9.5, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const rightEyeX = 8.5 * profile + 5.8 * front;
  const leftEyeX = -1.5 * profile - 5.8 * front;
  drawMarineEye(ctx, leftEyeX, 6.5, 3.6 + front * 0.6, '#38bdf8', lx, ly, blink, reaction, hold);
  drawMarineEye(ctx, rightEyeX, 6.5, 4.3, '#38bdf8', lx, ly, blink, reaction, hold);
  drawMarineBlush(ctx, rightEyeX - 2, 10.5, 3.2, 1.8, hold > 0.3 && reaction === 'shy' ? 0.85 : 0.48);

  ctx.restore();
}

/**
 * 3. EMERALD REEF MORAY (Continuous sinusoidal spine, seamless dorsal crest, distinct sculpted head & leopard rosettes)
 */
export function drawArtisticSeaMoray(
  ctx: CanvasRenderingContext2D,
  t: number,
  blink: number,
  lx: number,
  ly: number,
  turn: TurnTransform,
  reaction: HoldReactionStyle | null,
  hold: number
): void {
  const front = turn.frontFactor;
  const profile = 1 - front;
  const waveSpeed = hold > 0.3 && (reaction === 'playful' || reaction === 'acrobatic') ? 6.2 : 3.2;
  const amp = hold > 0.3 && reaction === 'shy' ? 3.2 : 6.4;

  // Compute 18 smooth spine points from tail (-34) to head (+22)
  const N = 18;
  const spine: Array<{ x: number; y: number; r: number }> = [];
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1); // 0 = tail, 1 = head
    const rawX = -34 + f * 56;
    const x = rawX * (0.28 + 0.72 * profile);
    const wavePhase = t * waveSpeed - f * 4.2;
    const y = Math.sin(wavePhase) * amp * (1.15 - f * 0.55) + (hold > 0.3 && reaction === 'shy' ? Math.sin(f * Math.PI) * 5 : 0);
    // Natural muscular taper: slim tail -> thick torso -> slightly narrow neck -> head
    const r = f < 0.15 ? 2.2 + f * 28 : f < 0.82 ? 6.8 + Math.sin(f * Math.PI) * 2.6 : 7.6;
    spine.push({ x, y, r });
  }

  // 1. Continuous translucent chartreuse-gold dorsal fin crest along entire back
  ctx.save();
  const finGrad = ctx.createLinearGradient(0, -18, 0, 12);
  finGrad.addColorStop(0, '#bef264');
  finGrad.addColorStop(0.55, '#34d399');
  finGrad.addColorStop(1, '#0f766e');
  ctx.fillStyle = finGrad;
  ctx.beginPath();
  ctx.moveTo(spine[0].x, spine[0].y);
  for (let i = 1; i < N - 1; i++) {
    const finH = 4.5 + Math.sin((i / (N - 1)) * Math.PI) * 5.2 + Math.sin(t * 5 + i * 0.5) * 0.8;
    ctx.lineTo(spine[i].x, spine[i].y - spine[i].r - finH);
  }
  for (let i = N - 2; i >= 0; i--) {
    ctx.lineTo(spine[i].x, spine[i].y - spine[i].r * 0.35);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. Smooth upper/lower ribbon polygon for moray body (no bumpy beads!)
  const upper: Array<{ x: number; y: number }> = [];
  const lower: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < N; i++) {
    const p = spine[i];
    const prev = spine[Math.max(0, i - 1)];
    const next = spine[Math.min(N - 1, i + 1)];
    const ang = Math.atan2(next.y - prev.y, next.x - prev.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    upper.push({ x: p.x + nx * p.r, y: p.y + ny * p.r });
    lower.push({ x: p.x - nx * p.r, y: p.y - ny * p.r });
  }

  const bodyGrad = ctx.createLinearGradient(0, -14, 0, 16);
  bodyGrad.addColorStop(0, '#5eead4');
  bodyGrad.addColorStop(0.45, '#14b8a6');
  bodyGrad.addColorStop(0.85, '#0f766e');
  bodyGrad.addColorStop(1, '#115e59');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(upper[0].x, upper[0].y);
  for (let i = 1; i < N; i++) ctx.lineTo(upper[i].x, upper[i].y);
  for (let i = N - 1; i >= 0; i--) ctx.lineTo(lower[i].x, lower[i].y);
  ctx.closePath();
  ctx.fill();

  // Soft pale belly & organic leopard-emerald rosettes along body
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(204, 251, 241, 0.38)';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    const lp = lower[i];
    if (i === 0) ctx.moveTo(lp.x, lp.y - 1.5);
    else ctx.lineTo(lp.x, lp.y - 1.5);
  }
  ctx.stroke();

  for (let i = 2; i < N - 2; i += 2) {
    const p = spine[i];
    ctx.fillStyle = 'rgba(13, 74, 70, 0.55)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - p.r * 0.25, 2.8, 1.9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(190, 242, 100, 0.45)';
    ctx.beginPath();
    ctx.arc(p.x + 1.5, p.y + 1.2, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Anatomically distinct moray head with arched brow, nostrils, friendly open smile
  const head = spine[N - 1];
  ctx.save();
  ctx.translate(head.x, head.y);
  const headGrad = ctx.createRadialGradient(2 * profile, -4, 2, 3 * profile, 0, 16);
  headGrad.addColorStop(0, '#a7f3d0');
  headGrad.addColorStop(0.55, '#14b8a6');
  headGrad.addColorStop(1, '#0f766e');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  // Characteristic moray snout & brow arch
  ctx.moveTo(-6, -8.5);
  ctx.bezierCurveTo(2 * profile, -12, 11 * profile + 6 * front, -8, 15 * profile + 8 * front, -1.5);
  ctx.quadraticCurveTo(16 * profile + 8 * front, 4, 11 * profile + 6 * front, 6.5);
  ctx.bezierCurveTo(4 * profile, 9.5, -5, 8.5, -7, 4);
  ctx.closePath();
  ctx.fill();

  // Cute tubular moray nostrils near snout tip
  ctx.fillStyle = '#bef264';
  ctx.beginPath();
  ctx.arc(11.5 * profile + 2.5 * front, -2.5, 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Friendly smiling mouth with subtle depth
  const mouthOpen = hold > 0.3 && reaction === 'playful' ? 2.6 : 1.1;
  ctx.strokeStyle = '#064e3b';
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(2 * profile, 3.2);
  ctx.quadraticCurveTo(8 * profile + 2 * front, 4.6 + mouthOpen, 13.5 * profile + 4 * front, 1.8);
  ctx.stroke();

  // Expressive golden-amber moray eyes (true 3D cheek projection; far eye only appears near front view)
  const mYaw = profile * Math.PI * 0.5;
  const mSin = Math.sin(mYaw);
  const mCos = Math.cos(mYaw);
  const nearMorayEyeX = 5.4 * mSin - 4.2 * mCos;
  const farMorayEyeX = 5.4 * mSin + 4.2 * mCos;
  if (front > 0.52) {
    const farVis = Math.min(1, (front - 0.52) / 0.48);
    ctx.save();
    ctx.translate(farMorayEyeX, -3.2);
    ctx.scale(0.38 + 0.62 * farVis, 0.88 + 0.12 * farVis);
    drawMarineEye(ctx, 0, 0, 3.8, '#f59e0b', lx, ly, blink, reaction, hold);
    ctx.restore();
  }
  drawMarineEye(ctx, nearMorayEyeX, -3.2, 3.8 + 0.2 * profile, '#f59e0b', lx, ly, blink, reaction, hold);
  drawMarineBlush(ctx, nearMorayEyeX - 1.2 * mSin, 1.4, 3.1, 1.8, hold > 0.3 && reaction === 'shy' ? 0.85 : 0.45);
  ctx.restore();
}

/**
 * 4. DISNEY-STYLE MERMAID (Graceful anatomical proportions, flowing hair, sculpted arms & torso, shimmering scaled tail & fluke)
 */
export function drawArtisticSeaMermaid(
  ctx: CanvasRenderingContext2D,
  t: number,
  blink: number,
  lx: number,
  ly: number,
  turn: TurnTransform,
  reaction: HoldReactionStyle | null,
  hold: number
): void {
  const front = turn.frontFactor;
  const profile = 1 - front;
  const swimWave = Math.sin(t * (hold > 0.3 && reaction === 'acrobatic' ? 6.4 : 3.1));
  const hairWave = Math.sin(t * 2.6);

  ctx.save();
  ctx.translate(0, 2);

  // 1. Back flowing hair layer (voluminous auburn-crimson with soft depth)
  ctx.save();
  const backHair = ctx.createLinearGradient(0, -28, -24 * profile, 12);
  backHair.addColorStop(0, '#991b1b');
  backHair.addColorStop(0.55, '#dc2626');
  backHair.addColorStop(1, '#f97316');
  ctx.fillStyle = backHair;
  ctx.beginPath();
  ctx.moveTo(4 * profile, -26);
  ctx.bezierCurveTo(-14 * profile - 13 * front, -26, -24 * profile - 16 * front, -8 + hairWave * 3, -18 * profile - 12 * front, 6 + hairWave * 4);
  ctx.bezierCurveTo(-10 * profile - 4 * front, 10 + hairWave * 3, -2 * profile + 12 * front, 2, 8 * profile + 11 * front, -14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. Luminous iridescent mermaid tail (smooth S-curve from waist -> fluke)
  ctx.save();
  const tailBend = swimWave * 0.24;
  ctx.translate(1 * profile, 6);
  ctx.rotate(tailBend * 0.35);

  const tailGrad = ctx.createLinearGradient(0, -2, -26 * profile, 20);
  tailGrad.addColorStop(0, '#2dd4bf');
  tailGrad.addColorStop(0.45, '#0d9488');
  tailGrad.addColorStop(0.85, '#0284c7');
  tailGrad.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(5 * profile + 5.5 * front, -1);
  ctx.bezierCurveTo(
    4 * profile + 6 * front, 9,
    -8 * profile + 4 * front, 17,
    -23 * profile + 2 * front, 16 + swimWave * 4
  );
  ctx.bezierCurveTo(
    -18 * profile - 4 * front, 22 + swimWave * 4,
    -3 * profile - 7 * front, 15,
    -5 * profile - 5.5 * front, 0
  );
  ctx.closePath();
  ctx.fill();

  // Iridescent scale shimmer arcs clipped inside tail
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(165, 243, 252, 0.42)';
  ctx.lineWidth = 1.1;
  for (let row = 0; row < 4; row++) {
    const sx = -2 * profile - row * 5.2 * profile;
    const sy = 4 + row * 3.4;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  ctx.restore();

  // Translucent waist/hip fins
  ctx.fillStyle = 'rgba(103, 232, 249, 0.72)';
  ctx.beginPath();
  ctx.moveTo(5 * profile + 5 * front, -1);
  ctx.quadraticCurveTo(10 * profile + 10 * front, 2, 7 * profile + 8 * front, 7);
  ctx.quadraticCurveTo(4 * profile + 4 * front, 4, 5 * profile + 5 * front, -1);
  ctx.fill();

  // Graceful translucent dual-lobed fluke at tail tip
  ctx.save();
  ctx.translate(-23 * profile + 2 * front, 16 + swimWave * 4);
  ctx.rotate(tailBend * 1.15);
  const flukeGrad = ctx.createLinearGradient(0, 0, -18, 0);
  flukeGrad.addColorStop(0, '#0ea5e9');
  flukeGrad.addColorStop(0.55, '#67e8f9');
  flukeGrad.addColorStop(1, 'rgba(224, 242, 254, 0.82)');
  ctx.fillStyle = flukeGrad;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.bezierCurveTo(-5, -13, -17, -15, -18, -5);
  ctx.quadraticCurveTo(-9, 0, -18, 8);
  ctx.bezierCurveTo(-15, 16, -3, 13, 2, 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore(); // end tail

  // 3. Back arm (gracefully poised or blowing kiss/waving on hold)
  const armWave = hold > 0.3 && (reaction === 'affectionate' || reaction === 'playful') ? Math.sin(t * 7.5) * 0.45 : Math.sin(t * 2.4) * 0.12;
  ctx.save();
  ctx.translate(6 * profile + 6 * front, -7);
  ctx.rotate(-0.45 + armWave);
  ctx.strokeStyle = '#f5bfa0';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(6, -3, 11, -7);
  ctx.stroke();
  ctx.fillStyle = '#fed7be';
  ctx.beginPath();
  ctx.arc(11.5, -7.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Sculpted torso + neck with warm porcelain-peach shading
  const skinGrad = ctx.createRadialGradient(2 * profile, -4, 1, 2 * profile, 0, 16);
  skinGrad.addColorStop(0, '#fff1e6');
  skinGrad.addColorStop(0.65, '#fed7be');
  skinGrad.addColorStop(1, '#eba987');
  ctx.fillStyle = skinGrad;
  // Neck
  ctx.beginPath();
  ctx.roundRect(1 * profile - 2.2, -13.5, 4.4, 5.5, 2);
  ctx.fill();
  // Torso (narrow waist flowing into tail)
  ctx.beginPath();
  ctx.moveTo(-5.5 + 1.5 * profile, -8.5);
  ctx.quadraticCurveTo(1.5 * profile, -10.5, 6.5 + 1.5 * profile, -8.5);
  ctx.bezierCurveTo(7 + 1.5 * profile, -2, 5.2 + 1.2 * profile, 4, 4.5 + 1 * profile, 6.5);
  ctx.quadraticCurveTo(1 * profile, 8, -4.5 + 1 * profile, 6.5);
  ctx.bezierCurveTo(-5.2 + 1 * profile, 4, -6 + 1.5 * profile, -2, -5.5 + 1.5 * profile, -8.5);
  ctx.closePath();
  ctx.fill();

  // Pearlescent lilac-pink seashell top
  ctx.fillStyle = '#f472b6';
  ctx.beginPath();
  ctx.ellipse(-1.5 + 2.2 * profile, -3.5, 3.6, 2.8, -0.2, 0, Math.PI * 2);
  ctx.ellipse(4.5 + 1.8 * profile, -3.5, 3.6, 2.8, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fbcfe8';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(-1.5 + 2.2 * profile, -3.5, 2.2, 0.3, Math.PI - 0.3);
  ctx.arc(4.5 + 1.8 * profile, -3.5, 2.2, 0.3, Math.PI - 0.3);
  ctx.stroke();

  // Front arm (shy: gently touches cheek; else: graceful swim pose)
  ctx.save();
  ctx.translate(-3.5 + 1.5 * profile, -7);
  ctx.rotate(hold > 0.3 && reaction === 'shy' ? -1.1 : 0.48 - armWave * 0.7);
  ctx.strokeStyle = '#fed7be';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-5, 4, -9, 7);
  ctx.stroke();
  ctx.fillStyle = '#fff1e6';
  ctx.beginPath();
  ctx.arc(-9.5, 7.2, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 5. Expressive Disney-proportioned head & face
  const headX = 2.5 * profile;
  const headY = -19;
  const headGrad = ctx.createRadialGradient(headX - 1.5, headY - 2, 1.5, headX, headY, 11);
  headGrad.addColorStop(0, '#fff5eb');
  headGrad.addColorStop(0.68, '#fed7be');
  headGrad.addColorStop(1, '#eba987');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(headX, headY, 8.6, 9.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (smoothly transition between 3/4 and front-facing)
  const rightEyeX = headX + 3.8 * profile + 3.4 * front;
  const leftEyeX = headX - 2.4 * profile - 3.4 * front;
  drawMarineEye(ctx, leftEyeX, headY - 0.4, 2.8 + front * 0.4, '#0891b2', lx, ly, blink, reaction, hold, -1);
  drawMarineEye(ctx, rightEyeX, headY - 0.4, 3.2, '#0891b2', lx, ly, blink, reaction, hold, 1);

  // Rosy cheeks & expressive mermaid mouth
  const merExpr = getCreatureFacialExpression(reaction, hold, 'glass');
  drawMarineBlush(ctx, rightEyeX - 0.8, headY + 3.2, 2.6, 1.5, Math.min(0.9, 0.5 + merExpr.blushBoost));
  drawMarineBlush(ctx, leftEyeX + 0.5, headY + 3.2, 2.2, 1.3, Math.min(0.85, 0.42 + merExpr.blushBoost));
  ctx.strokeStyle = '#be123c';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  const smX = headX + 1.5 * profile;
  ctx.beginPath();
  if (merExpr.mouthStyle === 'wow_o') {
    ctx.fillStyle = '#fb7185';
    ctx.ellipse(smX, headY + 4.8, 1.7, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (merExpr.mouthStyle === 'happy_open' || merExpr.mouthStyle === 'fierce_grin') {
    ctx.fillStyle = '#fb7185';
    ctx.moveTo(smX - 2.6, headY + 4.0);
    ctx.quadraticCurveTo(smX, headY + 7.2, smX + 2.6, headY + 4.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (merExpr.mouthStyle === 'shy_wavy') {
    ctx.moveTo(smX - 2.1, headY + 4.8);
    ctx.quadraticCurveTo(smX - 0.9, headY + 3.8, smX, headY + 4.8);
    ctx.quadraticCurveTo(smX + 0.9, headY + 5.7, smX + 2.1, headY + 4.5);
    ctx.stroke();
  } else if (merExpr.mouthStyle === 'smirk_side') {
    ctx.moveTo(smX - 2.2, headY + 4.8);
    ctx.quadraticCurveTo(smX + 0.6, headY + 5.3, smX + 2.7, headY + 3.6);
    ctx.stroke();
  } else {
    ctx.moveTo(smX - 2.3, headY + 4.3);
    ctx.quadraticCurveTo(smX, headY + 6.1, smX + 2.4, headY + 4.1);
    ctx.stroke();
  }

  // 6. Sculpted front hair bangs with sheen + pearl starfish accessory
  const frontHair = ctx.createLinearGradient(headX - 8, headY - 12, headX + 10, headY - 2);
  frontHair.addColorStop(0, '#b91c1c');
  frontHair.addColorStop(0.5, '#ef4444');
  frontHair.addColorStop(1, '#fb923c');
  ctx.fillStyle = frontHair;
  ctx.beginPath();
  ctx.moveTo(headX - 8.5, headY - 2);
  ctx.bezierCurveTo(headX - 9, headY - 13, headX + 7, headY - 14, headX + 9, headY - 4);
  ctx.quadraticCurveTo(headX + 4, headY - 8.5, headX - 1, headY - 6);
  ctx.quadraticCurveTo(headX - 5, headY - 7, headX - 8.5, headY - 2);
  ctx.closePath();
  ctx.fill();

  // Tiny golden-coral starfish hair pin
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  const stX = headX - 5.5;
  const stY = headY - 7.5;
  for (let p = 0; p < 5; p++) {
    const a1 = (p * Math.PI * 2) / 5 - Math.PI / 2;
    const a2 = a1 + Math.PI / 5;
    if (p === 0) ctx.moveTo(stX + Math.cos(a1) * 3.6, stY + Math.sin(a1) * 3.6);
    else ctx.lineTo(stX + Math.cos(a1) * 3.6, stY + Math.sin(a1) * 3.6);
    ctx.lineTo(stX + Math.cos(a2) * 1.5, stY + Math.sin(a2) * 1.5);
  }
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * 5. IRIDESCENT GLASS JELLYFISH (Luminous translucent crystal bell, scalloped pulsing rim, frilly oral arms, glowing tentacles)
 */
export function drawArtisticSeaJellyfish(
  ctx: CanvasRenderingContext2D,
  t: number,
  blink: number,
  lx: number,
  ly: number,
  turn: TurnTransform,
  reaction: HoldReactionStyle | null,
  hold: number
): void {
  const pulse = Math.sin(t * (hold > 0.3 ? 6.2 : 2.8));
  const bellW = 20 + pulse * 2.6;
  const bellH = 16 - pulse * 1.6;
  const shift = turn.faceShift * 2.6;

  ctx.save();
  ctx.translate(0, -4 - pulse * 2.4);

  // 1. Trailing bioluminescent tentacles
  for (let i = 0; i < 7; i++) {
    const spread = (i - 3) / 3;
    const bx = spread * (bellW * 0.72);
    const wave = Math.sin(t * 3.2 + i * 0.85) * 6.5;
    const len = 22 + (i % 3) * 6;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(165, 243, 252, 0.78)' : 'rgba(244, 114, 182, 0.72)';
    ctx.lineWidth = i % 2 === 0 ? 1.8 : 2.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, 4);
    ctx.bezierCurveTo(bx + wave * 0.5, 4 + len * 0.4, bx - wave * 0.7, 4 + len * 0.75, bx + wave * 0.6, 4 + len);
    ctx.stroke();

    // Glowing droplet tip
    ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.beginPath();
    ctx.arc(bx + wave * 0.6, 4 + len, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Frilly luminous inner oral ribbons
  [-5, 0, 5].forEach((ox, idx) => {
    const wave = Math.sin(t * 3.8 + idx) * 4;
    ctx.strokeStyle = 'rgba(251, 207, 232, 0.82)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(ox, 3);
    ctx.quadraticCurveTo(ox + wave, 14, ox - wave * 0.5, 22);
    ctx.stroke();
  });

  // 3. Translucent iridescent dome bell
  const bellGrad = ctx.createRadialGradient(-4, -8, 2, 0, -2, bellW * 1.15);
  bellGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  bellGrad.addColorStop(0.35, 'rgba(165, 243, 252, 0.82)');
  bellGrad.addColorStop(0.75, 'rgba(192, 132, 252, 0.72)');
  bellGrad.addColorStop(1, 'rgba(56, 189, 248, 0.65)');
  ctx.fillStyle = bellGrad;
  ctx.beginPath();
  ctx.moveTo(-bellW, 4);
  ctx.bezierCurveTo(-bellW * 1.04, -bellH * 1.25, bellW * 1.04, -bellH * 1.25, bellW, 4);
  // Scalloped underside rim
  for (let s = 3; s >= -3; s--) {
    const sx = (s / 3) * bellW;
    ctx.quadraticCurveTo(sx - bellW * 0.08, 7.5, sx - bellW * 0.16, 4.2);
  }
  ctx.closePath();
  ctx.fill();

  // Glass specular arc highlight on crown
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-3, -4, bellW * 0.62, Math.PI * 1.12, Math.PI * 1.62);
  ctx.stroke();

  // Cute glowing bioluminescent spots + marine face on bell
  ctx.fillStyle = 'rgba(254, 240, 138, 0.7)';
  ctx.beginPath();
  ctx.arc(-10, -8, 1.8, 0, Math.PI * 2);
  ctx.arc(10, -7, 1.6, 0, Math.PI * 2);
  ctx.fill();

  drawMarineEye(ctx, -5.8 + shift, -2.5, 3.8, '#0284c7', lx, ly, blink, reaction, hold);
  drawMarineEye(ctx, 5.8 + shift, -2.5, 3.8, '#0284c7', lx, ly, blink, reaction, hold);
  drawMarineBlush(ctx, -9.5 + shift, 1.2, 3.2, 1.8, 0.58);
  drawMarineBlush(ctx, 9.5 + shift, 1.2, 3.2, 1.8, 0.58);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2.4 + shift, 1.4);
  ctx.quadraticCurveTo(shift, 3.4, 2.4 + shift, 1.4);
  ctx.stroke();

  ctx.restore();
}

/**
 * 6. CRYSTAL REEF SEAHORSE (S-curved ridged torso, curled prehensile tail, coronet crown, tubular snout & fluttering dorsal fin)
 */
export function drawArtisticSeaSeahorse(
  ctx: CanvasRenderingContext2D,
  t: number,
  blink: number,
  lx: number,
  ly: number,
  turn: TurnTransform,
  reaction: HoldReactionStyle | null,
  hold: number
): void {
  const front = turn.frontFactor;
  const profile = 1 - front;
  const yawAngle = profile * Math.PI * 0.5;
  const sinYaw = Math.sin(yawAngle);
  const cosYaw = Math.cos(yawAngle);
  const bob = Math.sin(t * 2.8) * 1.8;
  const finFlutter = Math.sin(t * (hold > 0.3 ? 16 : 10)) * 0.38;

  ctx.save();
  ctx.translate(0, bob);

  // 1. Rapidly fluttering translucent dorsal fin behind back
  ctx.save();
  ctx.translate(-10 * sinYaw, 3);
  ctx.rotate(finFlutter * 0.65);
  const finGrad = ctx.createLinearGradient(0, -6, -13, 6);
  finGrad.addColorStop(0, 'rgba(103, 232, 249, 0.92)');
  finGrad.addColorStop(1, 'rgba(253, 224, 71, 0.55)');
  ctx.fillStyle = finGrad;
  ctx.beginPath();
  ctx.moveTo(2, -5);
  ctx.bezierCurveTo(-9, -12, -14, -2, -12, 6);
  ctx.quadraticCurveTo(-5, 9, 2, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. Curled prehensile spiral tail
  const tailCurl = Math.sin(t * 2.4) * 1.5;
  ctx.strokeStyle = '#0d9488';
  ctx.lineWidth = 6.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2 * sinYaw, 15);
  ctx.bezierCurveTo(-11 * sinYaw - 2, 24, -4 * sinYaw, 33 + tailCurl, 5 * sinYaw + 2, 29 + tailCurl);
  ctx.bezierCurveTo(10 * sinYaw + 4, 26 + tailCurl, 7 * sinYaw + 2, 20 + tailCurl, 2 * sinYaw, 22 + tailCurl);
  ctx.stroke();

  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 3. Arched S-curved seahorse chest & neck
  const bodyGrad = ctx.createRadialGradient(2 * sinYaw, -2, 2, 0, 6, 26);
  bodyGrad.addColorStop(0, '#fef08a');
  bodyGrad.addColorStop(0.35, '#5eead4');
  bodyGrad.addColorStop(0.78, '#0ea5e9');
  bodyGrad.addColorStop(1, '#0369a1');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(2 * sinYaw, -18);
  ctx.bezierCurveTo(11 * sinYaw + 8 * cosYaw, -12, 13 * sinYaw + 9 * cosYaw, 4, 5 * sinYaw + 6 * cosYaw, 15);
  ctx.quadraticCurveTo(0, 19, -6 * sinYaw - 6 * cosYaw, 13);
  ctx.bezierCurveTo(-11 * sinYaw - 8 * cosYaw, 4, -8 * sinYaw - 6 * cosYaw, -10, -2 * sinYaw - 5 * cosYaw, -18);
  ctx.closePath();
  ctx.fill();

  // Translucent ribbed armor segments across belly
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.55)';
  ctx.lineWidth = 1.3;
  [-2, 3, 8, 12.5].forEach((ry, i) => {
    const rw = 6.5 - Math.abs(i - 1.2) * 1.3;
    ctx.beginPath();
    ctx.arc(2 * sinYaw, ry, rw, 0.15, Math.PI - 0.15);
    ctx.stroke();
  });

  // 4. Sculpted seahorse head + golden coronet crown + tubular snout
  const headX = 1.5 * sinYaw;
  const headY = -17.5;

  // Golden coronet spikes atop crown
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(headX - 4, headY - 6);
  ctx.lineTo(headX - 6, headY - 12);
  ctx.lineTo(headX - 1.5, headY - 8.5);
  ctx.lineTo(headX + 0.5, headY - 13.5);
  ctx.lineTo(headX + 2.8, headY - 8.5);
  ctx.lineTo(headX + 6, headY - 11.5);
  ctx.lineTo(headX + 4, headY - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head dome
  const headGrad = ctx.createRadialGradient(headX + 1, headY - 2, 1.5, headX, headY, 10);
  headGrad.addColorStop(0, '#f0fdfa');
  headGrad.addColorStop(0.5, '#5eead4');
  headGrad.addColorStop(1, '#0284c7');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(headX, headY, 8.2, 7.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iconic elongated tubular seahorse snout
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(headX + 5 * sinYaw, headY - 2.2);
  ctx.quadraticCurveTo(headX + 13 * sinYaw, headY - 1.6, headX + 18.5 * sinYaw, headY + 0.2);
  ctx.lineTo(headX + 18.5 * sinYaw, headY + 3.4);
  ctx.quadraticCurveTo(headX + 12 * sinYaw, headY + 3.0, headX + 4.5 * sinYaw, headY + 3.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Trumpet snout tip
  ctx.fillStyle = '#bae6fd';
  ctx.beginPath();
  ctx.ellipse(headX + 18.5 * sinYaw, headY + 1.8, 1.8 + 1.0 * cosYaw, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // True 3D eyes on seahorse head
  const nearEyeX = headX + 3.4 * sinYaw - 4.2 * cosYaw;
  const farEyeX = headX + 3.4 * sinYaw + 4.2 * cosYaw;
  if (front > 0.54) {
    const farVis = Math.min(1, (front - 0.54) / 0.46);
    ctx.save();
    ctx.translate(farEyeX, headY - 0.8);
    ctx.scale(0.38 + 0.62 * farVis, 0.88 + 0.12 * farVis);
    drawMarineEye(ctx, 0, 0, 3.4, '#0284c7', lx, ly, blink, reaction, hold);
    ctx.restore();
  }
  drawMarineEye(ctx, nearEyeX, headY - 0.8, 3.6, '#0284c7', lx, ly, blink, reaction, hold);
  drawMarineBlush(ctx, nearEyeX - 1.5 * sinYaw, headY + 3.0, 2.8, 1.7, 0.55);

  ctx.restore();
}

/**
 * 7. CRYSTAL REEF SEA TURTLE (Domed glass-mosaic emerald carapace, sweeping wing-like flippers, serene reptilian head)
 */
export function drawArtisticSeaTurtle(
  ctx: CanvasRenderingContext2D,
  t: number,
  blink: number,
  lx: number,
  ly: number,
  turn: TurnTransform,
  reaction: HoldReactionStyle | null,
  hold: number
): void {
  const front = turn.frontFactor;
  const profile = 1 - front;
  const yawAngle = profile * Math.PI * 0.5;
  const sinYaw = Math.sin(yawAngle);
  const cosYaw = Math.cos(yawAngle);
  const strokeSpeed = hold > 0.3 && (reaction === 'playful' || reaction === 'acrobatic') ? 5.2 : 2.6;
  const stroke = Math.sin(t * strokeSpeed);

  ctx.save();

  // 1. Far front flipper (sweeping gently behind shell)
  ctx.save();
  ctx.translate(6 * sinYaw + 11 * cosYaw, 6);
  ctx.rotate(-0.4 + stroke * 0.35);
  ctx.fillStyle = '#0d9488';
  ctx.beginPath();
  ctx.ellipse(2, 8, 5.2, 12.5, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Back steering flippers
  ctx.save();
  ctx.translate(-17 * sinYaw, 7);
  ctx.rotate(0.35 - stroke * 0.22);
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.ellipse(-4, 3, 7.5, 3.6, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Sculpted turquoise turtle head extending from shell
  const headX = 21 * sinYaw;
  const headY = -2 + Math.sin(t * 2.2) * 1.1;
  // Neck
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath();
  ctx.ellipse(13 * sinYaw, 1, 7.5, 4.8, -0.15 * sinYaw, 0, Math.PI * 2);
  ctx.fill();

  const headGrad = ctx.createRadialGradient(headX + 1, headY - 2, 1.5, headX, headY, 10);
  headGrad.addColorStop(0, '#ccfbf1');
  headGrad.addColorStop(0.55, '#2dd4bf');
  headGrad.addColorStop(1, '#0f766e');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(headX, headY, 8.8, 6.8, -0.08 * sinYaw, 0, Math.PI * 2);
  ctx.fill();

  // 4. Domed glass-mosaic emerald carapace shell
  const shellRx = 20 * (0.76 + 0.24 * profile);
  const shellRy = 13.5;
  const shellGrad = ctx.createRadialGradient(-2 * sinYaw, -7, 2, 0, -1, 24);
  shellGrad.addColorStop(0, '#a7f3d0');
  shellGrad.addColorStop(0.35, '#10b981');
  shellGrad.addColorStop(0.75, '#047857');
  shellGrad.addColorStop(1, '#064e3b');
  ctx.fillStyle = shellGrad;
  ctx.beginPath();
  ctx.ellipse(-1 * sinYaw, 0, shellRx, shellRy, 0, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(shellRx - 1 * sinYaw, 7.5, -1 * sinYaw, 8.2);
  ctx.quadraticCurveTo(-shellRx - 1 * sinYaw, 7.5, -shellRx - 1 * sinYaw, 0);
  ctx.closePath();
  ctx.fill();

  // Luminous golden-cream underbelly rim (plastron)
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.ellipse(-1 * sinYaw, 6.5, shellRx * 0.92, 3.2, 0, 0, Math.PI);
  ctx.fill();

  // Hexagonal glass-mosaic scute facets on carapace
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.72)';
  ctx.lineWidth = 1.25;
  [[-8, -5], [0, -7], [8, -5], [-4, 0], [5, 0]].forEach(([sx, sy]) => {
    const px = sx * (0.65 + 0.35 * profile) - 1 * sinYaw;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const vx = px + Math.cos(a) * 4.2;
      const vy = sy + Math.sin(a) * 3.1;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.stroke();
  });

  // Specular glass highlight arc along dome top
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-2 * sinYaw, -1, shellRx * 0.65, Math.PI * 1.15, Math.PI * 1.65);
  ctx.stroke();

  // 5. Near sweeping wing-like front flipper (drawn over shell rim)
  ctx.save();
  ctx.translate(6 * sinYaw - 11 * cosYaw, 6);
  ctx.rotate(0.45 - stroke * 0.42);
  const flipGrad = ctx.createLinearGradient(0, 0, -10, 18);
  flipGrad.addColorStop(0, '#5eead4');
  flipGrad.addColorStop(0.6, '#14b8a6');
  flipGrad.addColorStop(1, '#0f766e');
  ctx.fillStyle = flipGrad;
  ctx.beginPath();
  ctx.moveTo(3, -2);
  ctx.bezierCurveTo(6, 7, -3, 18, -10, 17);
  ctx.bezierCurveTo(-13, 12, -6, 3, 3, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 6. Turtle eyes & gentle smile on head (clean 3D projection)
  const nearEyeX = headX + 3.2 * sinYaw - 4.4 * cosYaw;
  const farEyeX = headX + 3.2 * sinYaw + 4.4 * cosYaw;
  if (front > 0.52) {
    const farVis = Math.min(1, (front - 0.52) / 0.48);
    ctx.save();
    ctx.translate(farEyeX, headY - 1.4);
    ctx.scale(0.38 + 0.62 * farVis, 0.88 + 0.12 * farVis);
    drawMarineEye(ctx, 0, 0, 3.2, '#0284c7', lx, ly, blink, reaction, hold);
    ctx.restore();
  }
  drawMarineEye(ctx, nearEyeX, headY - 1.4, 3.4, '#0284c7', lx, ly, blink, reaction, hold);
  drawMarineBlush(ctx, nearEyeX - 1.2 * sinYaw, headY + 2.0, 2.6, 1.5, 0.5);

  const mouthX = headX + 6.4 * sinYaw;
  ctx.strokeStyle = '#065f46';
  ctx.lineWidth = 1.45;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(mouthX - 2.6, headY + 2.4);
  ctx.quadraticCurveTo(mouthX, headY + 4.2, mouthX + 2.2 * (1 - 0.3 * sinYaw), headY + 2.0);
  ctx.stroke();

  ctx.restore();
}


