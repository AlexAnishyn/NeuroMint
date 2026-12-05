import { drawCoralLagoonArtistic } from './seaRenderer';

/**
 * Rich, layered atmospheric scenic habitats for all NeuroMint creatures.
 */
export function drawHabitatBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  env: string,
  t: number
): void {
  if (env === 'coral_lagoon') {
    drawCoralLagoonArtistic(ctx, w, h, t);
    return;
  }

  ctx.save();

  if (env === 'autumn_forest') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#4c1d95');
    sky.addColorStop(0.36, '#c2410c');
    sky.addColorStop(0.72, '#f59e0b');
    sky.addColorStop(1, '#78350f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Warm golden sunset sun + rays
    const sx = w * 0.78;
    const sy = h * 0.3;
    const sun = ctx.createRadialGradient(sx, sy, 6, sx, sy, 74);
    sun.addColorStop(0, '#fef9c3');
    sun.addColorStop(0.35, 'rgba(253, 224, 71, 0.5)');
    sun.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sx, sy, 74, 0, Math.PI * 2);
    ctx.fill();

    // Distant warm misty hill
    ctx.fillStyle = '#9a3412';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.68);
    ctx.quadraticCurveTo(w * 0.3, h * 0.46, w * 0.64, h * 0.63);
    ctx.quadraticCurveTo(w * 0.86, h * 0.53, w, h * 0.64);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Autumn trees on left and right edges
    const drawAutumnTree = (tx: number, ty: number, scale: number, crownCol: string, hiCol: string) => {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(-3.5, -24, 7, 28);
      ctx.fillStyle = crownCol;
      ctx.beginPath();
      ctx.arc(0, -34, 17, 0, Math.PI * 2);
      ctx.arc(-11, -26, 12, 0, Math.PI * 2);
      ctx.arc(11, -27, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hiCol;
      ctx.beginPath();
      ctx.arc(3, -38, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawAutumnTree(w * 0.1, h * 0.78, 0.95, '#b45309', '#f59e0b');
    drawAutumnTree(w * 0.21, h * 0.75, 0.72, '#9a3412', '#ea580c');
    drawAutumnTree(w * 0.9, h * 0.78, 0.92, '#c2410c', '#fbbf24');

    // Foreground mossy autumn ground
    const ground = ctx.createLinearGradient(0, h * 0.76, 0, h);
    ground.addColorStop(0, '#78350f');
    ground.addColorStop(1, '#451a03');
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.98, w * 0.66, h * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute red-capped forest mushrooms on floor
    const drawMushroom = (mx: number, my: number, sc: number) => {
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(sc, sc);
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.roundRect(-2.6, -7, 5.2, 8.5, 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, -7, 8, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(-3, -10.5, 1.3, 0, Math.PI * 2);
      ctx.arc(2.4, -11.5, 1.1, 0, Math.PI * 2);
      ctx.arc(4, -8.5, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawMushroom(w * 0.14, h * 0.9, 0.95);
    drawMushroom(w * 0.19, h * 0.92, 0.65);
    drawMushroom(w * 0.85, h * 0.91, 0.88);

    // Gently drifting autumn leaves
    for (let i = 0; i < 8; i++) {
      const lx = ((i * 53 + t * (14 + (i % 3) * 5) + Math.sin(t * 2 + i) * 14) % (w + 20)) - 10;
      const ly = ((i * 31 + t * (11 + (i % 2) * 6)) % (h * 0.88));
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(t * 1.4 + i);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 146, 60, 0.82)' : 'rgba(250, 204, 21, 0.78)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (env === 'enchanted_glade') {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    sky.addColorStop(0, '#0284c7');
    sky.addColorStop(0.55, '#38bdf8');
    sky.addColorStop(1, '#dcfce7');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Soft sunlit clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (let i = 0; i < 3; i++) {
      const cx = ((i * w * 0.42 + t * (6 + i * 2)) % (w + 70)) - 35;
      const cy = h * (0.18 + (i % 2) * 0.1);
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.arc(cx + 12, cy - 3, 15, 0, Math.PI * 2);
      ctx.arc(cx + 25, cy + 1, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant pine silhouettes
    ctx.fillStyle = 'rgba(21, 128, 61, 0.45)';
    for (let i = 0; i < 7; i++) {
      const px = w * (0.06 + i * 0.15);
      const ph = 24 + (i % 3) * 9;
      ctx.beginPath();
      ctx.moveTo(px, h * 0.68 - ph);
      ctx.lineTo(px - 11, h * 0.72);
      ctx.lineTo(px + 11, h * 0.72);
      ctx.closePath();
      ctx.fill();
    }

    // Layered rolling meadow hills
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(w * 0.24, h * 0.92, w * 0.48, h * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(w * 0.78, h * 0.94, w * 0.48, h * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 1.02, w * 0.66, h * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wildflowers (daisies & buttercups)
    const flowerPts = [0.1, 0.18, 0.27, 0.74, 0.84, 0.92];
    flowerPts.forEach((fx, i) => {
      const x = w * fx;
      const y = h * (0.86 + (i % 2) * 0.05);
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fde047' : '#f9a8d4';
      for (let p = 0; p < 5; p++) {
        const a = (p * Math.PI * 2) / 5 + t * 0.3;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 3, y + Math.sin(a) * 3, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Floating sunlit pollen sparkles
    for (let i = 0; i < 8; i++) {
      const px = ((i * 57 + Math.sin(t + i) * 18) % w + w) % w;
      const py = h * 0.25 + ((i * 29 + Math.cos(t * 0.8 + i) * 14) % (h * 0.55));
      const a = 0.3 + 0.5 * Math.sin(t * 2.5 + i);
      ctx.fillStyle = `rgba(254, 249, 195, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (env === 'moonlit_forest') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#04091b');
    sky.addColorStop(0.55, '#10244a');
    sky.addColorStop(1, '#091b24');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Twinkling stars
    for (let i = 0; i < 26; i++) {
      const sx = ((i * 89 + 17) % Math.max(10, w - 20)) + 10;
      const sy = ((i * 41 + 9) % Math.max(10, h * 0.56)) + 8;
      const pulse = 0.35 + 0.65 * Math.sin(t * 2.2 + i);
      ctx.fillStyle = `rgba(254, 249, 195, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 2) + 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing crescent moon
    const mx = w * 0.8;
    const my = h * 0.25;
    const halo = ctx.createRadialGradient(mx, my, 10, mx, my, 76);
    halo.addColorStop(0, 'rgba(254, 243, 199, 0.58)');
    halo.addColorStop(0.45, 'rgba(147, 197, 253, 0.22)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(mx, my, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a1936';
    ctx.beginPath();
    ctx.arc(mx - 9, my - 4, 19, 0, Math.PI * 2);
    ctx.fill();

    // Layered moonlit pine forest silhouettes
    ctx.fillStyle = '#0c2335';
    for (let i = 0; i < 9; i++) {
      const px = w * (0.04 + i * 0.12);
      const ph = 30 + (i % 3) * 14;
      ctx.beginPath();
      ctx.moveTo(px, h * 0.78 - ph);
      ctx.lineTo(px - 13, h * 0.82);
      ctx.lineTo(px + 13, h * 0.82);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#071a22';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.76);
    ctx.quadraticCurveTo(w * 0.35, h * 0.62, w * 0.7, h * 0.76);
    ctx.lineTo(w, h * 0.69);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Soft fireflies hovering near pines
    for (let i = 0; i < 7; i++) {
      const fx = w * (0.12 + i * 0.13) + Math.sin(t * 1.4 + i * 2) * 12;
      const fy = h * (0.64 + (i % 3) * 0.08) + Math.cos(t * 1.8 + i) * 6;
      const a = 0.35 + 0.55 * Math.sin(t * 3 + i * 1.5);
      ctx.fillStyle = `rgba(190, 242, 100, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (env === 'crystal_cave') {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0d051a');
    bg.addColorStop(0.55, '#240f42');
    bg.addColorStop(1, '#110722');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const archGrad = ctx.createRadialGradient(w * 0.5, h * 0.44, 15, w * 0.5, h * 0.44, w * 0.38);
    archGrad.addColorStop(0, '#4c1d95');
    archGrad.addColorStop(0.65, '#1d0d38');
    archGrad.addColorStop(1, '#0d051a');
    ctx.fillStyle = archGrad;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.52, w * 0.36, h * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hanging stalactites along ceiling
    ctx.fillStyle = '#18092b';
    for (let i = 0; i < 8; i++) {
      const sx = w * (0.06 + i * 0.13);
      const sh = 14 + (i % 3) * 11;
      ctx.beginPath();
      ctx.moveTo(sx - 9, 0);
      ctx.lineTo(sx, sh);
      ctx.lineTo(sx + 9, 0);
      ctx.closePath();
      ctx.fill();
    }

    const drawCrystal = (cx: number, by: number, ch: number, cw: number, c1: string, c2: string, tilt = 0) => {
      ctx.save();
      ctx.translate(cx, by);
      ctx.rotate(tilt);
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(-cw, 0);
      ctx.lineTo(-cw * 0.7, -ch * 0.72);
      ctx.lineTo(0, -ch);
      ctx.lineTo(cw * 0.7, -ch * 0.72);
      ctx.lineTo(cw, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(0, -ch);
      ctx.lineTo(cw * 0.7, -ch * 0.72);
      ctx.lineTo(cw * 0.2, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawCrystal(w * 0.09, h, 56, 14, '#e879f9', '#f5d0fe', 0.12);
    drawCrystal(w * 0.18, h, 34, 9, '#c084fc', '#f3e8ff', 0.28);
    drawCrystal(w * 0.9, h, 58, 14, '#38bdf8', '#bae6fd', -0.14);
    drawCrystal(w * 0.81, h, 36, 9, '#f472b6', '#fbcfe8', -0.3);

    // Floating crystal dust motes
    for (let i = 0; i < 12; i++) {
      const mx = ((i * 63 + Math.sin(t * 0.9 + i) * 15) % w + w) % w;
      const my = ((i * 29 + Math.cos(t * 0.7 + i) * 10) % (h * 0.84)) + 8;
      const a = 0.25 + 0.55 * Math.sin(t * 2.8 + i);
      ctx.fillStyle = i % 2 === 0 ? `rgba(240, 171, 252, ${a.toFixed(2)})` : `rgba(125, 211, 252, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (env === 'gothic_spire') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#100314');
    sky.addColorStop(0.5, '#4c0519');
    sky.addColorStop(1, '#180614');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Dramatic pale full moon with crimson-silver mist halo
    const mx = w * 0.5;
    const my = h * 0.34;
    const halo = ctx.createRadialGradient(mx, my, 18, mx, my, 74);
    halo.addColorStop(0, 'rgba(255, 241, 242, 0.55)');
    halo.addColorStop(0.5, 'rgba(225, 29, 72, 0.22)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff1f2';
    ctx.beginPath();
    ctx.arc(mx, my, 27, 0, Math.PI * 2);
    ctx.fill();

    // Gothic cathedral spires & arched rose window silhouette
    ctx.fillStyle = '#12040e';
    const drawSpire = (sx: number, sw: number, sh: number) => {
      ctx.beginPath();
      ctx.moveTo(sx - sw, h * 0.86);
      ctx.lineTo(sx - sw * 0.65, h * 0.86 - sh * 0.55);
      ctx.lineTo(sx, h * 0.86 - sh);
      ctx.lineTo(sx + sw * 0.65, h * 0.86 - sh * 0.55);
      ctx.lineTo(sx + sw, h * 0.86);
      ctx.closePath();
      ctx.fill();
    };
    drawSpire(w * 0.14, 18, h * 0.58);
    drawSpire(w * 0.24, 12, h * 0.42);
    drawSpire(w * 0.86, 18, h * 0.56);
    drawSpire(w * 0.76, 12, h * 0.4);

    // Distant tiny bats flying past moon
    ctx.strokeStyle = 'rgba(18, 4, 14, 0.8)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const bx = w * (0.34 + i * 0.16) + Math.sin(t * 1.4 + i) * 14;
      const by = h * (0.22 + (i % 2) * 0.08) + Math.cos(t * 2 + i) * 4;
      const fl = Math.sin(t * 7 + i) * 2.5;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by + fl);
      ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 6, by + fl);
      ctx.stroke();
    }

    // Stone ledge & gothic iron spikes
    ctx.fillStyle = '#0d030a';
    ctx.fillRect(0, h * 0.82, w, h * 0.18);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.82);
    ctx.lineTo(w, h * 0.82);
    ctx.stroke();
  } else if (env === 'cozy_roof') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1e1b4b');
    sky.addColorStop(0.55, '#4338ca');
    sky.addColorStop(1, '#7c2d12');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Twinkling twilight stars
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 67 + 13) % (w - 20)) + 10;
      const sy = ((i * 29 + 8) % (h * 0.54)) + 6;
      const a = 0.3 + 0.6 * Math.sin(t * 2 + i);
      ctx.fillStyle = `rgba(254, 249, 195, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm crescent moon
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(w * 0.83, h * 0.23, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d286f';
    ctx.beginPath();
    ctx.arc(w * 0.83 - 6, h * 0.23 - 3, 13, 0, Math.PI * 2);
    ctx.fill();

    // Brick chimney with cozy rising smoke puffs
    const chX = w * 0.14;
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(chX - 10, h * 0.55, 20, h * 0.26);
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(chX - 13, h * 0.53, 26, 6);
    for (let i = 0; i < 4; i++) {
      const p = ((t * 0.38 + i * 0.25) % 1);
      ctx.fillStyle = `rgba(226, 232, 240, ${(0.35 * (1 - p)).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(chX + Math.sin(t * 1.4 + i) * 6 + p * 12, h * 0.5 - p * 38, 4 + p * 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing cozy dormer window
    const winX = w * 0.82;
    ctx.fillStyle = '#451a03';
    ctx.fillRect(winX - 16, h * 0.62, 32, 22);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(winX - 12, h * 0.65, 24, 15);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(winX, h * 0.65);
    ctx.lineTo(winX, h * 0.8);
    ctx.moveTo(winX - 12, h * 0.725);
    ctx.lineTo(winX + 12, h * 0.725);
    ctx.stroke();

    // Terracotta shingled roof
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(0, h * 0.77, w, h * 0.23);
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.35)';
    ctx.lineWidth = 1.4;
    for (let row = 0; row < 3; row++) {
      const ry = h * 0.8 + row * 12;
      for (let x = -6; x < w + 16; x += 18) {
        ctx.beginPath();
        ctx.arc(x + (row % 2) * 9, ry, 9, 0, Math.PI);
        ctx.stroke();
      }
    }
  } else if (env === 'sky_sanctuary') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(0.55, '#c084fc');
    sky.addColorStop(1, '#fbcfe8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    ['rgba(251,113,133,0.32)', 'rgba(253,224,71,0.32)', 'rgba(52,211,153,0.32)', 'rgba(56,189,248,0.32)'].forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.92, w * 0.45 - i * 7, Math.PI, 0);
      ctx.stroke();
    });

    // Twinkling pastel starlets
    for (let i = 0; i < 10; i++) {
      const sx = ((i * 59 + 15) % (w - 20)) + 10;
      const sy = ((i * 23 + 12) % (h * 0.55)) + 8;
      const a = 0.4 + 0.55 * Math.sin(t * 2.5 + i);
      ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft sunlit cumulus clouds along bottom
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (let x = 0; x <= w + 24; x += 42) {
      ctx.beginPath();
      ctx.arc(x, h * 0.94 + Math.sin(x * 0.08 + t) * 5, 28, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (env === 'orbital_station' || env === 'neon_grid') {
    const space = ctx.createLinearGradient(0, 0, 0, h);
    space.addColorStop(0, '#020617');
    space.addColorStop(0.55, '#1e1b4b');
    space.addColorStop(1, '#0f172a');
    ctx.fillStyle = space;
    ctx.fillRect(0, 0, w, h);

    // Twinkling stars
    for (let i = 0; i < 28; i++) {
      const a = 0.35 + 0.6 * Math.sin(t * 2.4 + i);
      ctx.fillStyle = i % 3 ? `rgba(255,255,255,${a.toFixed(2)})` : `rgba(103,232,249,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc((i * 73) % w, (i * 31) % (h * 0.68), (i % 2) + 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ringed pastel planet
    const px = w * 0.82;
    const py = h * 0.24;
    const pGrad = ctx.createRadialGradient(px - 5, py - 5, 2, px, py, 16);
    pGrad.addColorStop(0, '#a5f3fc');
    pGrad.addColorStop(0.6, '#6366f1');
    pGrad.addColorStop(1, '#312e81');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(px, py, 24, 6, -0.32, 0, Math.PI * 2);
    ctx.stroke();

    // Perspective glowing synth-grid floor
    const horizon = h * 0.7;
    ctx.strokeStyle = env === 'neon_grid' ? 'rgba(232, 121, 249, 0.35)' : 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 1.2;
    for (let r = 0; r < 5; r++) {
      const y = horizon + Math.pow(r / 4, 1.5) * (h - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let c = -4; c <= 4; c++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + c * 22, horizon);
      ctx.lineTo(w * 0.5 + c * 78, h);
      ctx.stroke();
    }
  } else if (env === 'bamboo_grove') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#064e3b');
    sky.addColorStop(0.52, '#047857');
    sky.addColorStop(0.88, '#fde68a');
    sky.addColorStop(1, '#14532d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Warm sunset mist glow
    const mist = ctx.createRadialGradient(w * 0.5, h * 0.65, 10, w * 0.5, h * 0.65, w * 0.55);
    mist.addColorStop(0, 'rgba(254, 240, 138, 0.35)');
    mist.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, w, h);

    // Segmented bamboo stalks on sides
    const stalks = [0.08, 0.16, 0.24, 0.78, 0.87, 0.94];
    stalks.forEach((sx, idx) => {
      const bx = w * sx + Math.sin(t * 1.1 + idx) * 2.5;
      const bw = idx % 2 === 0 ? 7 : 5;
      ctx.fillStyle = idx % 2 === 0 ? '#15803d' : '#16a34a';
      ctx.fillRect(bx - bw / 2, 0, bw, h);
      ctx.fillStyle = '#bbf7d0';
      for (let ny = 18; ny < h; ny += 28) {
        ctx.fillRect(bx - bw / 2 - 1, ny, bw + 2, 2.2);
      }
      // Swaying bamboo leaf tufts
      ctx.fillStyle = '#4ade80';
      const ly = 26 + (idx % 3) * 22;
      const dir = sx < 0.5 ? 1 : -1;
      ctx.beginPath();
      ctx.ellipse(bx + dir * 10, ly, 10, 3, dir * -0.4, 0, Math.PI * 2);
      ctx.ellipse(bx + dir * 8, ly + 8, 8, 2.6, dir * 0.25, 0, Math.PI * 2);
      ctx.fill();
    });

    // Mossy forest path
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.99, w * 0.65, h * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (env === 'sunny_park') {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.7);
    sky.addColorStop(0, '#2563eb');
    sky.addColorStop(0.6, '#60a5fa');
    sky.addColorStop(1, '#dbeafe');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sunburst
    const sun = ctx.createRadialGradient(w * 0.85, h * 0.2, 4, w * 0.85, h * 0.2, 48);
    sun.addColorStop(0, '#fef9c3');
    sun.addColorStop(0.4, 'rgba(253, 224, 71, 0.45)');
    sun.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(w * 0.85, h * 0.2, 48, 0, Math.PI * 2);
    ctx.fill();

    // Soft clouds
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    [0.2, 0.58].forEach((cxF, i) => {
      const cx = w * cxF + Math.sin(t * 0.5 + i) * 10;
      const cy = h * (0.2 + i * 0.08);
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.arc(cx + 12, cy - 3, 14, 0, Math.PI * 2);
      ctx.arc(cx + 24, cy + 1, 10, 0, Math.PI * 2);
      ctx.fill();
    });

    // Park meadow & white picket fence silhouette
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    for (let x = 8; x < w; x += 22) {
      ctx.fillRect(x, h * 0.62, 5, 16);
    }
    ctx.fillRect(0, h * 0.66, w, 3);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.99, w * 0.68, h * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fluttering yellow butterfly
    const bx = w * 0.22 + Math.sin(t * 1.9) * 24;
    const by = h * 0.36 + Math.cos(t * 3.2) * 9;
    const bFlap = Math.abs(Math.sin(t * 11));
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(bx - 3, by, 4 * bFlap + 1, 3, -0.4, 0, Math.PI * 2);
    ctx.ellipse(bx + 3, by, 4 * bFlap + 1, 3, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (env === 'minimal_dawn') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.45, '#334155');
    sky.addColorStop(0.82, '#e2e8f0');
    sky.addColorStop(1, '#f8fafc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Crisp minimalist sun circle
    ctx.fillStyle = 'rgba(251, 113, 133, 0.85)';
    ctx.beginPath();
    ctx.arc(w * 0.74, h * 0.36, 22, 0, Math.PI * 2);
    ctx.fill();

    // Geometric layered alpine ridges
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.76);
    ctx.lineTo(w * 0.24, h * 0.48);
    ctx.lineTo(w * 0.48, h * 0.74);
    ctx.lineTo(w * 0.74, h * 0.54);
    ctx.lineTo(w, h * 0.76);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.84);
    ctx.lineTo(w * 0.34, h * 0.64);
    ctx.lineTo(w * 0.68, h * 0.84);
    ctx.lineTo(w, h * 0.72);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  } else if (env === 'aurora_tundra') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#020617');
    sky.addColorStop(0.55, '#0f172a');
    sky.addColorStop(1, '#1e3a5f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Undulating aurora borealis ribbon
    for (let band = 0; band < 2; band++) {
      const grad = ctx.createLinearGradient(0, h * 0.1, 0, h * 0.56);
      grad.addColorStop(0, 'rgba(52, 211, 153, 0)');
      grad.addColorStop(0.45, band === 0 ? 'rgba(52, 211, 153, 0.36)' : 'rgba(56, 189, 248, 0.28)');
      grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.48);
      for (let x = 0; x <= w; x += 24) {
        const y = h * (0.24 + band * 0.08) + Math.sin(x * 0.02 + t * 1.1 + band * 2) * 14;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h * 0.6);
      ctx.lineTo(0, h * 0.6);
      ctx.closePath();
      ctx.fill();
    }

    // Faceted snowy peaks & snowfield
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.8);
    ctx.lineTo(w * 0.22, h * 0.56);
    ctx.lineTo(w * 0.45, h * 0.78);
    ctx.lineTo(w * 0.76, h * 0.58);
    ctx.lineTo(w, h * 0.78);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.99, w * 0.68, h * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (env === 'eucalyptus_mist') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#ecfdf5');
    sky.addColorStop(0.5, '#d1fae5');
    sky.addColorStop(1, '#99f6e4');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Soft pastel sage hills
    ctx.fillStyle = 'rgba(52, 211, 153, 0.35)';
    ctx.beginPath();
    ctx.ellipse(w * 0.28, h * 0.94, w * 0.5, h * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.beginPath();
    ctx.ellipse(w * 0.78, h * 0.96, w * 0.52, h * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eucalyptus branches framing top corners
    const drawBranch = (side: -1 | 1) => {
      ctx.save();
      ctx.strokeStyle = '#0f766e';
      ctx.lineWidth = 2.4;
      const sx = side < 0 ? 0 : w;
      const sway = Math.sin(t * 1.2 + side) * 4;
      ctx.beginPath();
      ctx.moveTo(sx, h * 0.14);
      ctx.quadraticCurveTo(sx - side * 42, h * 0.28 + sway, sx - side * 78, h * 0.42 + sway);
      ctx.stroke();
      ctx.fillStyle = '#5eead4';
      for (let i = 1; i <= 4; i++) {
        const lx = sx - side * (i * 18);
        const ly = h * (0.16 + i * 0.06) + sway * (i / 4);
        ctx.beginPath();
        ctx.ellipse(lx, ly - 5, 7, 4.2, side * 0.5, 0, Math.PI * 2);
        ctx.ellipse(lx - side * 4, ly + 6, 6.5, 4, side * -0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };
    drawBranch(-1);
    drawBranch(1);
  } else if (env === 'lily_pond') {
    const pond = ctx.createLinearGradient(0, 0, 0, h);
    pond.addColorStop(0, '#0f766e');
    pond.addColorStop(0.5, '#0d9488');
    pond.addColorStop(1, '#115e59');
    ctx.fillStyle = pond;
    ctx.fillRect(0, 0, w, h);

    // Subtle water ripples
    ctx.strokeStyle = 'rgba(153, 246, 228, 0.26)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const rx = w * (0.2 + i * 0.22);
      const ry = h * (0.72 + (i % 2) * 0.12);
      const rad = 12 + ((t * 12 + i * 9) % 24);
      ctx.beginPath();
      ctx.ellipse(rx, ry, rad, rad * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Floating lily pads with pink lotus flower
    const drawPad = (px: number, py: number, rx: number, hasLotus: boolean) => {
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.ellipse(px, py, rx, rx * 0.44, 0, 0.25, Math.PI * 2 - 0.15);
      ctx.lineTo(px, py);
      ctx.closePath();
      ctx.fill();
      if (hasLotus) {
        ctx.fillStyle = '#f472b6';
        [-0.5, 0, 0.5].forEach((rot) => {
          ctx.beginPath();
          ctx.ellipse(px + rot * 6, py - 5, 4.2, 6.8, rot * 0.7, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(px, py - 4, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawPad(w * 0.16, h * 0.86, 24, true);
    drawPad(w * 0.84, h * 0.88, 22, false);
    drawPad(w * 0.5, h * 0.91, 28, false);

    // Reeds & cattails on left/right
    [0.06, 0.11, 0.92].forEach((rx, idx) => {
      const x = w * rx;
      const sw = Math.sin(t * 1.5 + idx) * 5;
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.quadraticCurveTo(x + sw * 0.5, h * 0.6, x + sw, h * 0.34);
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.ellipse(x + sw, h * 0.4, 3.2, 9, 0.08, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    // thunder_meadow
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.45, '#1d4ed8');
    sky.addColorStop(0.78, '#0ea5e9');
    sky.addColorStop(1, '#065f46');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Periodic soft distant lightning shimmer
    const flash = Math.max(0, Math.sin(t * 2.1) - 0.82) * 3.5;
    if (flash > 0) {
      ctx.strokeStyle = `rgba(254, 240, 138, ${Math.min(0.85, flash).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(w * 0.78, 4);
      ctx.lineTo(w * 0.74, h * 0.24);
      ctx.lineTo(w * 0.79, h * 0.32);
      ctx.lineTo(w * 0.73, h * 0.54);
      ctx.stroke();
    }

    ctx.fillStyle = '#047857';
    ctx.beginPath();
    ctx.ellipse(w * 0.3, h * 0.96, w * 0.52, h * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.ellipse(w * 0.75, h * 1.0, w * 0.55, h * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing electric meadow sparks
    for (let i = 0; i < 6; i++) {
      const sx = w * (0.12 + i * 0.16) + Math.sin(t * 3 + i) * 6;
      const sy = h * (0.76 + (i % 2) * 0.08);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
