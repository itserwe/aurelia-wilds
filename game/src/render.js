// Isometric renderer: raised tiles with cliff sides, depth-sorted props,
// a gradient sky band at the horizon and soft day/night tinting.
import { TILE_W, TILE_H, BIOME_COLORS, WORLD_W, WORLD_H } from './config.js';
import { biomeAt, heightAt, hash2, WORLD_OBJECTS, LANDMARKS } from './world.js';

export function project(cam, x, y, z = 0) {
  const isoX = (x - y) * (TILE_W / 2);
  const isoY = (x + y) * (TILE_H / 2) - z * 13;
  const cx = (cam.x - cam.y) * (TILE_W / 2);
  const cy = (cam.x + cam.y) * (TILE_H / 2);
  return [640 + (isoX - cx) * cam.zoom, 380 + (isoY - cy) * cam.zoom];
}
function diamond(ctx, sx, sy, w, h) {
  ctx.beginPath();
  ctx.moveTo(sx, sy - h / 2); ctx.lineTo(sx + w / 2, sy);
  ctx.lineTo(sx, sy + h / 2); ctx.lineTo(sx - w / 2, sy);
  ctx.closePath();
}
const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f) | 0;
  const g = Math.min(255, ((n >> 8) & 255) * f) | 0;
  const b = Math.min(255, (n & 255) * f) | 0;
  return `rgb(${r},${g},${b})`;
};

export function drawSky(ctx, t, dayFrac) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  const dusk = Math.max(0, 1 - Math.abs(dayFrac - 0.78) * 6);
  g.addColorStop(0, dayFrac > 0.85 || dayFrac < 0.05 ? '#16283f' : '#7ec8e8');
  g.addColorStop(0.55, dusk > 0.3 ? '#f2a56b' : '#bfe6f2');
  g.addColorStop(1, '#e8f4e4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
  // Sun / moon arc and drifting clouds with soft shadows on the land.
  const ang = Math.PI * (0.08 + dayFrac * 0.84);
  const sx = 640 - Math.cos(ang) * 520, sy = 330 - Math.sin(ang) * 290;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
  glow.addColorStop(0, 'rgba(255,236,170,0.95)');
  glow.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 90, sy - 90, 180, 180);
  ctx.fillStyle = '#ffedb0';
  ctx.beginPath(); ctx.arc(sx, sy, 24, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 + t * (6 + i)) % 1500) - 110;
    const cy = 34 + (i % 3) * 44 + Math.sin(t * 0.2 + i) * 5;
    for (const [ox, oy, r] of [[0, 0, 30], [28, 6, 22], [-28, 7, 20], [8, -12, 20]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, 7); ctx.fill();
    }
  }
}

export function drawTiles(ctx, cam, t) {
  const range = Math.ceil(26 / cam.zoom) + 4;
  const x0 = Math.max(0, Math.floor(cam.x - range)), x1 = Math.min(WORLD_W - 1, Math.ceil(cam.x + range));
  const y0 = Math.max(0, Math.floor(cam.y - range)), y1 = Math.min(WORLD_H - 1, Math.ceil(cam.y + range));
  const w = TILE_W * cam.zoom + 1.5, h = TILE_H * cam.zoom + 1;
  for (let s = x0 + y0; s <= x1 + y1; s++) {
    for (let x = x0; x <= x1; x++) {
      const y = s - x;
      if (y < y0 || y > y1) continue;
      const b = biomeAt(x, y);
      const z = Math.min(10, heightAt(x, y));
      const [sx, sy] = project(cam, x, y, b === 'deep' || b === 'water' ? 0 : z);
      if (sx < -70 || sx > 1350 || sy < -70 || sy > 790) continue;
      const colors = BIOME_COLORS[b];
      const base = colors[(hash2(x, y) * colors.length) | 0];
      if (z > 1.6 && b !== 'water' && b !== 'deep') {
        // Cliff sides give mountains and the volcano real height.
        const drop = Math.min(46, z * 9) * cam.zoom;
        ctx.fillStyle = shade(base, 0.62);
        ctx.beginPath();
        ctx.moveTo(sx - w / 2, sy); ctx.lineTo(sx, sy + h / 2);
        ctx.lineTo(sx, sy + h / 2 + drop); ctx.lineTo(sx - w / 2, sy + drop);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = shade(base, 0.78);
        ctx.beginPath();
        ctx.moveTo(sx + w / 2, sy); ctx.lineTo(sx, sy + h / 2);
        ctx.lineTo(sx, sy + h / 2 + drop); ctx.lineTo(sx + w / 2, sy + drop);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = base;
      diamond(ctx, sx, sy, w, h);
      ctx.fill();
      // Sunlit inner diamond + speckle texture breaks the flat checkerboard.
      ctx.fillStyle = shade(base, 1.09);
      diamond(ctx, sx, sy - h * 0.06, w * 0.72, h * 0.72);
      ctx.fill();
      const speck = hash2(x * 7 + 1, y * 11 + 3);
      if (speck > 0.45) {
        ctx.fillStyle = shade(base, speck > 0.75 ? 0.88 : 1.16);
        for (let i = 0; i < 3; i++) {
          const ox = (hash2(x + i * 13, y) - 0.5) * w * 0.62;
          const oy = (hash2(x, y + i * 17) - 0.5) * h * 0.55;
          ctx.beginPath(); ctx.ellipse(sx + ox, sy + oy, 3.4 * cam.zoom, 1.7 * cam.zoom, 0, 0, 7); ctx.fill();
        }
      }
      if (b === 'water' || b === 'deep') {
        const sparkle = Math.sin(t * 2.2 + x * 1.7 + y * 2.3);
        if (sparkle > 0.55) {
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.fillRect(sx - 8 * cam.zoom, sy - 1, 16 * cam.zoom, 2);
        }
        // Foam scallops where water meets land.
        const shoreNear = ['sand', 'grass', 'meadow', 'plaza'].includes(biomeAt(x, y - 1))
          || ['sand', 'grass', 'meadow'].includes(biomeAt(x - 1, y));
        if (shoreNear) {
          ctx.strokeStyle = `rgba(255,255,255,${0.5 + Math.sin(t * 2.6 + x + y) * 0.22})`;
          ctx.lineWidth = 2.2 * cam.zoom;
          ctx.beginPath();
          ctx.moveTo(sx - w * 0.34, sy - h * 0.1);
          ctx.quadraticCurveTo(sx, sy - h * 0.42, sx + w * 0.34, sy - h * 0.1);
          ctx.stroke();
        }
      } else if (b === 'path' || b === 'plaza') {
        // Stepping stones worn into the courier road.
        ctx.fillStyle = 'rgba(146,118,84,0.55)';
        for (let i = 0; i < 3; i++) {
          const ox = (hash2(x + i * 5, y + 2) - 0.5) * w * 0.55;
          const oy = (hash2(x + 2, y + i * 5) - 0.5) * h * 0.5;
          ctx.beginPath(); ctx.ellipse(sx + ox, sy + oy, 4.6 * cam.zoom, 2.3 * cam.zoom, 0, 0, 7); ctx.fill();
        }
      } else if (b === 'wheat') {
        ctx.strokeStyle = 'rgba(196,152,44,0.8)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const gx = sx + (hash2(x + i * 3, y) - 0.5) * w * 0.7;
          const sway = Math.sin(t * 1.8 + x * 0.6 + i) * 2.2;
          ctx.beginPath(); ctx.moveTo(gx, sy + 4);
          ctx.quadraticCurveTo(gx + sway, sy - 6 * cam.zoom, gx + sway * 1.6, sy - 11 * cam.zoom);
          ctx.stroke();
        }
      } else if (b === 'lava') {
        ctx.fillStyle = `rgba(255,${170 + Math.sin(t * 3 + x) * 50 | 0},60,0.8)`;
        diamond(ctx, sx, sy, w * 0.55, h * 0.55);
        ctx.fill();
      } else if ((b === 'grass' || b === 'meadow' || b === 'forest') && hash2(x + 9, y) > 0.55) {
        ctx.strokeStyle = 'rgba(38,102,46,0.7)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 5; i++) {
          const gx = sx + (hash2(x + i, y) - 0.5) * w * 0.6;
          ctx.beginPath(); ctx.moveTo(gx, sy + 3);
          ctx.lineTo(gx + Math.sin(t * 2 + x + i) * 2, sy - 5 * cam.zoom); ctx.stroke();
        }
      }
    }
  }
}

// Drifting cloud shadows and warm sun shafts give the flat iso world depth.
export function drawAtmosphere(ctx, t, dayFrac) {
  ctx.fillStyle = 'rgba(38,64,58,0.13)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 347 + t * (11 + i * 2)) % 1650) - 190;
    const cy = 130 + (i % 3) * 190 + Math.sin(t * 0.16 + i * 2) * 16;
    for (const [ox, oy, rx] of [[0, 0, 150], [95, 16, 105], [-95, 18, 95], [30, -26, 90]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, rx, rx * 0.3, 0, 0, 7); ctx.fill();
    }
  }
  const warm = Math.max(0, 1 - Math.abs(dayFrac - 0.7) * 4);
  if (warm > 0.05) {
    const g = ctx.createLinearGradient(0, 0, 1280, 720);
    g.addColorStop(0, `rgba(255,190,90,${0.2 * warm})`);
    g.addColorStop(0.55, `rgba(255,160,80,${0.07 * warm})`);
    g.addColorStop(1, 'rgba(90,60,140,0.10)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = `rgba(255,226,160,${0.1 * warm})`;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(150 + i * 330, 0); ctx.lineTo(330 + i * 330, 0);
      ctx.lineTo(90 + i * 330, 720); ctx.lineTo(-90 + i * 330, 720);
      ctx.closePath(); ctx.fill();
    }
  }
}

// ---- props -----------------------------------------------------------------
function shadow(ctx, sx, sy, rx) {
  ctx.fillStyle = 'rgba(30,45,40,0.28)';
  ctx.beginPath(); ctx.ellipse(sx, sy, rx, rx * 0.36, 0, 0, 7); ctx.fill();
}
function tree(ctx, sx, sy, s, seed, t) {
  shadow(ctx, sx, sy, 15 * s);
  ctx.fillStyle = '#7a4a2b';
  ctx.fillRect(sx - 2.4 * s, sy - 17 * s, 4.8 * s, 17 * s);
  const sway = Math.sin(t * 1.3 + seed * 9) * 1.6 * s;
  // Layered canopy: dark under-storey, mid greens, sunlit crown highlights.
  const blobs = [
    [-13, -27, 15, '#276b34'], [13, -27, 15, '#2f7d3c'], [0, -34, 18, '#357c3b'],
    [-9, -40, 13, '#3e9b4f'], [10, -41, 13, '#47954a'], [0, -48, 14, '#57b368'],
    [-5, -53, 9, '#74c47e'], [6, -52, 8, '#8ccb5e'],
  ];
  for (const [ox, oy, r, c] of blobs) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(sx + sway + ox * s, sy + oy * s, r * s, 0, 7); ctx.fill();
  }
  if (seed > 0.6) {
    ctx.fillStyle = '#e2603f';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(sx + (hash2(i, seed * 99 | 0) - 0.5) * 30 * s, sy - (24 + hash2(i + 3, 7) * 20) * s, 2.2 * s, 0, 7);
      ctx.fill();
    }
  }
}
function pine(ctx, sx, sy, s, snowy) {
  shadow(ctx, sx, sy, 13 * s);
  ctx.fillStyle = '#6b4126';
  ctx.fillRect(sx - 2 * s, sy - 12 * s, 4 * s, 12 * s);
  for (let i = 0; i < 3; i++) {
    const wdt = (24 - i * 6) * s, top = sy - (20 + i * 15) * s;
    ctx.fillStyle = snowy ? '#3a6e5a' : '#27694a';
    ctx.beginPath();
    ctx.moveTo(sx - wdt / 2, top + 18 * s); ctx.lineTo(sx, top - 8 * s); ctx.lineTo(sx + wdt / 2, top + 18 * s);
    ctx.closePath(); ctx.fill();
    if (snowy) {
      ctx.fillStyle = 'rgba(247,251,253,0.9)';
      ctx.beginPath();
      ctx.moveTo(sx - wdt * 0.28, top + 6 * s); ctx.lineTo(sx, top - 8 * s); ctx.lineTo(sx + wdt * 0.28, top + 6 * s);
      ctx.closePath(); ctx.fill();
    }
  }
}
function palm(ctx, sx, sy, s, t, seed) {
  shadow(ctx, sx, sy, 14 * s);
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 4.4 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(sx + 4 * s, sy - 22 * s, sx + 11 * s, sy - 38 * s); ctx.stroke();
  ctx.strokeStyle = '#3e9b4f'; ctx.lineWidth = 3.4 * s;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.sin(t + seed * 7) * 0.05;
    ctx.beginPath(); ctx.moveTo(sx + 11 * s, sy - 38 * s);
    ctx.quadraticCurveTo(
      sx + 11 * s + Math.cos(a) * 15 * s, sy - 38 * s + Math.sin(a) * 6 * s - 7 * s,
      sx + 11 * s + Math.cos(a) * 24 * s, sy - 38 * s + Math.sin(a) * 11 * s + 5 * s);
    ctx.stroke();
  }
}
function house(ctx, sx, sy, s, roof, seed) {
  shadow(ctx, sx, sy + 2, 30 * s);
  const wdt = 42 * s, wallH = 24 * s;
  ctx.fillStyle = '#e8dcc4';
  ctx.beginPath();
  ctx.moveTo(sx - wdt / 2, sy - 10 * s); ctx.lineTo(sx, sy - 10 * s + wdt / 4);
  ctx.lineTo(sx, sy - 10 * s + wdt / 4 - wallH); ctx.lineTo(sx - wdt / 2, sy - 10 * s - wallH);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9c8a8';
  ctx.beginPath();
  ctx.moveTo(sx + wdt / 2, sy - 10 * s); ctx.lineTo(sx, sy - 10 * s + wdt / 4);
  ctx.lineTo(sx, sy - 10 * s + wdt / 4 - wallH); ctx.lineTo(sx + wdt / 2, sy - 10 * s - wallH);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(sx - wdt / 2 - 5 * s, sy - 10 * s - wallH);
  ctx.lineTo(sx, sy - 10 * s - wallH - 20 * s);
  ctx.lineTo(sx + wdt / 2 + 5 * s, sy - 10 * s - wallH);
  ctx.lineTo(sx, sy - 10 * s - wallH + wdt / 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(roof.startsWith('#') ? roof : '#e2603f', 0.8);
  ctx.beginPath();
  ctx.moveTo(sx, sy - 10 * s - wallH - 20 * s);
  ctx.lineTo(sx + wdt / 2 + 5 * s, sy - 10 * s - wallH);
  ctx.lineTo(sx, sy - 10 * s - wallH + wdt / 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4126';
  ctx.fillRect(sx - 4 * s, sy - 16 * s, 8 * s, 15 * s);
  ctx.fillStyle = seed > 0.4 ? '#ffd76a' : '#9fd4e8';
  ctx.fillRect(sx - 16 * s, sy - 26 * s, 7 * s, 7 * s);
  ctx.fillRect(sx + 10 * s, sy - 24 * s, 7 * s, 7 * s);
  ctx.fillStyle = '#8d8a94';
  ctx.fillRect(sx + 11 * s, sy - 52 * s, 6 * s, 13 * s);
  // Chimney smoke curls and a striped door awning make the town feel lived in.
  for (let i = 0; i < 3; i++) {
    const p = (seed + i * 0.33) % 1;
    ctx.fillStyle = `rgba(245,245,245,${0.5 * (1 - p)})`;
    ctx.beginPath();
    ctx.arc(sx + 14 * s + p * 10 * s, sy - 56 * s - p * 22 * s, (3.4 + p * 5) * s, 0, 7);
    ctx.fill();
  }
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#f4efe2' : roof;
    ctx.beginPath();
    ctx.moveTo(sx - 9 * s + i * 4.5 * s, sy - 19 * s);
    ctx.lineTo(sx - 4.5 * s + i * 4.5 * s, sy - 19 * s);
    ctx.lineTo(sx - 3 * s + i * 4.5 * s, sy - 24 * s);
    ctx.lineTo(sx - 7.5 * s + i * 4.5 * s, sy - 24 * s);
    ctx.closePath(); ctx.fill();
  }
  // Flower boxes under the windows.
  ctx.fillStyle = '#e2607a';
  for (const fx of [-16, 10]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(sx + (fx + i * 3.4) * s, sy - 17.5 * s, 1.9 * s, 0, 7); ctx.fill();
    }
  }
}
function castle(ctx, sx, sy, s, t) {
  shadow(ctx, sx, sy + 4, 62 * s);
  ctx.fillStyle = '#b9b3c4';
  ctx.fillRect(sx - 44 * s, sy - 58 * s, 88 * s, 58 * s);
  ctx.fillStyle = '#a29bb2';
  ctx.fillRect(sx, sy - 58 * s, 44 * s, 58 * s);
  for (const tx of [-52, 52]) {
    ctx.fillStyle = '#c4bdcf';
    ctx.fillRect(sx + tx * s - 13 * s, sy - 96 * s, 26 * s, 96 * s);
    ctx.fillStyle = '#4456a8';
    ctx.beginPath();
    ctx.moveTo(sx + tx * s - 17 * s, sy - 96 * s); ctx.lineTo(sx + tx * s, sy - 128 * s);
    ctx.lineTo(sx + tx * s + 17 * s, sy - 96 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(sx + tx * s, sy - 128 * s); ctx.lineTo(sx + tx * s, sy - 142 * s); ctx.stroke();
    ctx.fillStyle = '#e2603f';
    const wave = Math.sin(t * 4 + tx) * 3 * s;
    ctx.beginPath();
    ctx.moveTo(sx + tx * s, sy - 142 * s); ctx.lineTo(sx + tx * s + 18 * s, sy - 137 * s + wave);
    ctx.lineTo(sx + tx * s, sy - 132 * s); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#8d86a0';
  for (let i = 0; i < 6; i++) ctx.fillRect(sx - 44 * s + i * 16 * s, sy - 68 * s, 9 * s, 11 * s);
  ctx.fillStyle = '#4456a8';
  ctx.beginPath();
  ctx.moveTo(sx - 30 * s, sy - 66 * s); ctx.lineTo(sx, sy - 98 * s); ctx.lineTo(sx + 30 * s, sy - 66 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a3826';
  ctx.beginPath();
  ctx.moveTo(sx - 11 * s, sy); ctx.lineTo(sx - 11 * s, sy - 26 * s);
  ctx.quadraticCurveTo(sx, sy - 38 * s, sx + 11 * s, sy - 26 * s);
  ctx.lineTo(sx + 11 * s, sy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  for (const [wx, wy] of [[-30, -44], [22, -44], [-52, -78], [52, -78], [0, -78]]) {
    ctx.fillRect(sx + wx * s - 3.4 * s, sy + wy * s, 6.8 * s, 10 * s);
  }
  // Hanging banners, stone courses and a rose garden at the gate.
  for (const bx of [-34, 34]) {
    ctx.fillStyle = bx < 0 ? '#7a4f9d' : '#e2603f';
    ctx.beginPath();
    ctx.moveTo(sx + bx * s - 7 * s, sy - 58 * s);
    ctx.lineTo(sx + bx * s + 7 * s, sy - 58 * s);
    ctx.lineTo(sx + bx * s + 7 * s, sy - 28 * s);
    ctx.lineTo(sx + bx * s, sy - 22 * s);
    ctx.lineTo(sx + bx * s - 7 * s, sy - 28 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(sx + bx * s, sy - 46 * s, 3.6 * s, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(90,84,110,0.45)'; ctx.lineWidth = 1.4 * s;
  for (const yy of [-46, -34, -22, -10]) {
    ctx.beginPath(); ctx.moveTo(sx - 44 * s, sy + yy * s); ctx.lineTo(sx + 44 * s, sy + yy * s); ctx.stroke();
  }
  for (const gx of [-40, -28, 28, 40]) {
    ctx.fillStyle = '#357c3b';
    ctx.beginPath(); ctx.arc(sx + gx * s, sy - 4 * s, 8 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#e2607a';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(sx + gx * s + (hash2(gx + i, 4) - 0.5) * 12 * s, sy - (4 + hash2(i, gx) * 7) * s, 2 * s, 0, 7);
      ctx.fill();
    }
  }
}
function lighthouse(ctx, sx, sy, s, t) {
  shadow(ctx, sx, sy + 2, 24 * s);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e2603f' : '#f4efe2';
    const wdt = (30 - i * 2.6) * s;
    ctx.fillRect(sx - wdt / 2, sy - (i + 1) * 22 * s, wdt, 22 * s);
  }
  ctx.fillStyle = '#20303c';
  ctx.fillRect(sx - 11 * s, sy - 124 * s, 22 * s, 15 * s);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(sx, sy - 116 * s, 6.5 * s, 0, 7); ctx.fill();
  const beam = Math.sin(t * 0.7) * 0.5;
  ctx.fillStyle = 'rgba(255,215,106,0.20)';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 116 * s);
  ctx.lineTo(sx + Math.cos(beam) * 230 * s, sy - 116 * s + Math.sin(beam) * 60 * s - 26 * s);
  ctx.lineTo(sx + Math.cos(beam) * 230 * s, sy - 116 * s + Math.sin(beam) * 60 * s + 26 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#20303c';
  ctx.beginPath();
  ctx.moveTo(sx - 14 * s, sy - 124 * s); ctx.lineTo(sx, sy - 142 * s); ctx.lineTo(sx + 14 * s, sy - 124 * s);
  ctx.closePath(); ctx.fill();
}
function windmill(ctx, sx, sy, s, t) {
  shadow(ctx, sx, sy + 2, 26 * s);
  ctx.fillStyle = '#e8dcc4';
  ctx.beginPath();
  ctx.moveTo(sx - 19 * s, sy); ctx.lineTo(sx - 11 * s, sy - 74 * s);
  ctx.lineTo(sx + 11 * s, sy - 74 * s); ctx.lineTo(sx + 19 * s, sy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a9743f';
  ctx.beginPath();
  ctx.moveTo(sx - 14 * s, sy - 74 * s); ctx.lineTo(sx, sy - 94 * s); ctx.lineTo(sx + 14 * s, sy - 74 * s);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.translate(sx, sy - 78 * s);
  ctx.rotate(t * 0.55);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#f4efe2';
    ctx.fillRect(3 * s, -42 * s, 11 * s, 40 * s);
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2 * s;
    ctx.strokeRect(3 * s, -42 * s, 11 * s, 40 * s);
  }
  ctx.restore();
  ctx.fillStyle = '#6b4126';
  ctx.fillRect(sx - 5 * s, sy - 20 * s, 10 * s, 20 * s);
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(sx - 4 * s, sy - 52 * s, 8 * s, 9 * s);
}
function pyramid(ctx, sx, sy, s) {
  shadow(ctx, sx, sy + 4, 70 * s);
  for (let i = 0; i < 5; i++) {
    const wdt = (124 - i * 23) * s, y = sy - i * 17 * s;
    ctx.fillStyle = i % 2 ? '#e0b978' : '#ecc887';
    ctx.beginPath();
    ctx.moveTo(sx - wdt / 2, y); ctx.lineTo(sx, y + wdt / 4); ctx.lineTo(sx, y + wdt / 4 - 17 * s);
    ctx.lineTo(sx - wdt / 2, y - 17 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = i % 2 ? '#cfa55e' : '#dbb26c';
    ctx.beginPath();
    ctx.moveTo(sx + wdt / 2, y); ctx.lineTo(sx, y + wdt / 4); ctx.lineTo(sx, y + wdt / 4 - 17 * s);
    ctx.lineTo(sx + wdt / 2, y - 17 * s); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath(); ctx.arc(sx, sy - 96 * s, 8 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(sx - 6 * s, sy - 24 * s, 12 * s, 24 * s);
}
function volcano(ctx, sx, sy, s, t) {
  shadow(ctx, sx, sy + 4, 76 * s);
  ctx.fillStyle = '#6b5a54';
  ctx.beginPath();
  ctx.moveTo(sx - 78 * s, sy); ctx.lineTo(sx - 20 * s, sy - 104 * s);
  ctx.lineTo(sx + 20 * s, sy - 104 * s); ctx.lineTo(sx + 78 * s, sy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7d6a62';
  ctx.beginPath();
  ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 104 * s); ctx.lineTo(sx + 20 * s, sy - 104 * s);
  ctx.lineTo(sx + 78 * s, sy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e85d26';
  ctx.beginPath(); ctx.ellipse(sx, sy - 104 * s, 21 * s, 7 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f4762e';
  ctx.beginPath();
  ctx.moveTo(sx - 6 * s, sy - 100 * s); ctx.lineTo(sx + 3 * s, sy - 100 * s);
  ctx.lineTo(sx + 12 * s, sy - 34 * s); ctx.lineTo(sx + 2 * s, sy - 30 * s);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.14 + i * 0.25) % 1;
    ctx.fillStyle = `rgba(240,240,240,${0.5 * (1 - p)})`;
    ctx.beginPath();
    ctx.arc(sx + p * 34 * s, sy - 112 * s - p * 62 * s, (7 + p * 15) * s, 0, 7);
    ctx.fill();
  }
}
function tent(ctx, sx, sy, s, roof) {
  shadow(ctx, sx, sy + 2, 26 * s);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(sx - 26 * s, sy); ctx.lineTo(sx, sy - 34 * s); ctx.lineTo(sx + 26 * s, sy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(roof, 0.78);
  ctx.beginPath();
  ctx.moveTo(sx, sy - 34 * s); ctx.lineTo(sx + 26 * s, sy); ctx.lineTo(sx, sy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a3826';
  ctx.beginPath();
  ctx.moveTo(sx - 7 * s, sy); ctx.lineTo(sx, sy - 18 * s); ctx.lineTo(sx + 7 * s, sy);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#f2b63c'; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(sx, sy - 34 * s); ctx.lineTo(sx, sy - 44 * s); ctx.stroke();
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 44 * s); ctx.lineTo(sx + 11 * s, sy - 40 * s); ctx.lineTo(sx, sy - 36 * s);
  ctx.closePath(); ctx.fill();
}
function boat(ctx, sx, sy, s, t, seed) {
  const bob = Math.sin(t * 1.6 + seed * 8) * 2.4 * s;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 6 * s, 30 * s, 7 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.moveTo(sx - 26 * s, sy + bob); ctx.lineTo(sx + 26 * s, sy + bob);
  ctx.lineTo(sx + 17 * s, sy + 11 * s + bob); ctx.lineTo(sx - 17 * s, sy + 11 * s + bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6b4126'; ctx.lineWidth = 2.6 * s;
  ctx.beginPath(); ctx.moveTo(sx, sy + bob); ctx.lineTo(sx, sy - 40 * s + bob); ctx.stroke();
  ctx.fillStyle = '#f4efe2';
  ctx.beginPath();
  ctx.moveTo(sx + 2 * s, sy - 39 * s + bob); ctx.lineTo(sx + 2 * s, sy - 6 * s + bob);
  ctx.lineTo(sx + 21 * s, sy - 6 * s + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e2603f';
  ctx.beginPath();
  ctx.moveTo(sx - 2 * s, sy - 36 * s + bob); ctx.lineTo(sx - 2 * s, sy - 8 * s + bob);
  ctx.lineTo(sx - 16 * s, sy - 8 * s + bob); ctx.closePath(); ctx.fill();
}
function campfire(ctx, sx, sy, s, t) {
  shadow(ctx, sx, sy, 14 * s);
  ctx.strokeStyle = '#6b4126'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx - 10 * s, sy); ctx.lineTo(sx + 10 * s, sy - 4 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 10 * s, sy); ctx.lineTo(sx - 10 * s, sy - 4 * s); ctx.stroke();
  const fl = 1 + Math.sin(t * 9 + sx) * 0.16;
  ctx.fillStyle = '#f4762e';
  ctx.beginPath();
  ctx.moveTo(sx - 8 * s, sy - 3 * s); ctx.quadraticCurveTo(sx, sy - 26 * s * fl, sx + 8 * s, sy - 3 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(sx - 4.4 * s, sy - 3 * s); ctx.quadraticCurveTo(sx, sy - 17 * s * fl, sx + 4.4 * s, sy - 3 * s);
  ctx.closePath(); ctx.fill();
}
function shrine(ctx, sx, sy, s, t) {
  shadow(ctx, sx, sy, 18 * s);
  ctx.fillStyle = '#9b98a2';
  ctx.fillRect(sx - 14 * s, sy - 8 * s, 28 * s, 8 * s);
  ctx.fillRect(sx - 11 * s, sy - 34 * s, 6 * s, 26 * s);
  ctx.fillRect(sx + 5 * s, sy - 34 * s, 6 * s, 26 * s);
  ctx.fillStyle = '#7f7c88';
  ctx.fillRect(sx - 15 * s, sy - 42 * s, 30 * s, 8 * s);
  const pulse = 0.6 + Math.sin(t * 2.6) * 0.4;
  ctx.fillStyle = `rgba(255,215,106,${pulse})`;
  ctx.beginPath(); ctx.arc(sx, sy - 20 * s, 5.4 * s, 0, 7); ctx.fill();
}
function falls(ctx, sx, sy, s, t) {
  ctx.fillStyle = '#7f7c88';
  ctx.beginPath();
  ctx.moveTo(sx - 34 * s, sy); ctx.lineTo(sx - 18 * s, sy - 52 * s);
  ctx.lineTo(sx + 18 * s, sy - 52 * s); ctx.lineTo(sx + 34 * s, sy);
  ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(0, sy - 52 * s, 0, sy);
  g.addColorStop(0, '#bfe9f7'); g.addColorStop(1, '#4fb3d9');
  ctx.fillStyle = g;
  ctx.fillRect(sx - 9 * s, sy - 52 * s, 18 * s, 52 * s);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2 * s;
  for (let i = 0; i < 3; i++) {
    const off = ((t * 46 + i * 19) % 52) * s;
    ctx.beginPath(); ctx.moveTo(sx - 6 * s + i * 6 * s, sy - 52 * s + off);
    ctx.lineTo(sx - 6 * s + i * 6 * s, sy - 44 * s + off); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 3 * s, 20 * s, 6 * s, 0, 0, 7); ctx.fill();
}

function bush(ctx, sx, sy, s, seed, t) {
  shadow(ctx, sx, sy, 13 * s);
  const sway = Math.sin(t * 1.6 + seed * 8) * 1.2 * s;
  for (const [ox, oy, r, c] of [[-9, -8, 10, '#357c3b'], [9, -8, 10, '#3d8a42'], [0, -15, 12, '#47954a'], [-3, -19, 8, '#57b368']]) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(sx + ox * s + sway, sy + oy * s, r * s, 0, 7); ctx.fill();
  }
  ctx.fillStyle = seed > 0.5 ? '#e2607a' : '#ffd76a';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(sx + (hash2(i, seed * 71 | 0) - 0.5) * 26 * s, sy - (8 + hash2(i + 4, 3) * 15) * s, 2 * s, 0, 7);
    ctx.fill();
  }
}
function lamp(ctx, sx, sy, s, t) {
  shadow(ctx, sx, sy, 7 * s);
  ctx.strokeStyle = '#3c4a5a'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 34 * s); ctx.stroke();
  const glow = ctx.createRadialGradient(sx, sy - 39 * s, 2, sx, sy - 39 * s, 24 * s);
  glow.addColorStop(0, 'rgba(255,215,106,0.65)');
  glow.addColorStop(1, 'rgba(255,215,106,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 24 * s, sy - 63 * s, 48 * s, 48 * s);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(sx, sy - 39 * s, 5.4 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#20303c';
  ctx.beginPath();
  ctx.moveTo(sx - 8 * s, sy - 44 * s); ctx.lineTo(sx, sy - 52 * s); ctx.lineTo(sx + 8 * s, sy - 44 * s);
  ctx.closePath(); ctx.fill();
}
function stall(ctx, sx, sy, s, roof, seed) {
  shadow(ctx, sx, sy + 2, 28 * s);
  ctx.fillStyle = '#a9743f';
  ctx.fillRect(sx - 22 * s, sy - 16 * s, 44 * s, 16 * s);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(sx - 22 * s, sy - 16 * s, 44 * s, 4 * s);
  // Goods: fruit piles and spice sacks in bright rows.
  const goods = ['#e2603f', '#f2b63c', '#57b368', '#e2607a', '#7a4f9d'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = goods[(i + (seed * 9 | 0)) % 5];
    ctx.beginPath(); ctx.arc(sx - 16 * s + i * 8 * s, sy - 19 * s, 4.4 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(sx - 12 * s + i * 8 * s, sy - 24 * s, 3.6 * s, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#6b4126'; ctx.lineWidth = 3 * s;
  for (const px of [-21, 21]) {
    ctx.beginPath(); ctx.moveTo(sx + px * s, sy); ctx.lineTo(sx + px * s, sy - 38 * s); ctx.stroke();
  }
  // Striped awning.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#f4efe2' : roof;
    ctx.beginPath();
    ctx.moveTo(sx - 27 * s + i * 9 * s, sy - 36 * s);
    ctx.lineTo(sx - 18 * s + i * 9 * s, sy - 36 * s);
    ctx.lineTo(sx - 14 * s + i * 9 * s, sy - 48 * s);
    ctx.lineTo(sx - 23 * s + i * 9 * s, sy - 48 * s);
    ctx.closePath(); ctx.fill();
  }
}
function crate(ctx, sx, sy, s, seed) {
  shadow(ctx, sx, sy, 13 * s);
  ctx.fillStyle = '#b57f47';
  ctx.fillRect(sx - 11 * s, sy - 18 * s, 22 * s, 18 * s);
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2 * s;
  ctx.strokeRect(sx - 11 * s, sy - 18 * s, 22 * s, 18 * s);
  ctx.beginPath();
  ctx.moveTo(sx - 11 * s, sy - 18 * s); ctx.lineTo(sx + 11 * s, sy);
  ctx.moveTo(sx + 11 * s, sy - 18 * s); ctx.lineTo(sx - 11 * s, sy);
  ctx.stroke();
  if (seed > 0.55) {
    ctx.fillStyle = '#c98f52';
    ctx.fillRect(sx - 8 * s, sy - 31 * s, 16 * s, 13 * s);
    ctx.strokeRect(sx - 8 * s, sy - 31 * s, 16 * s, 13 * s);
  }
}
function barrel(ctx, sx, sy, s) {
  shadow(ctx, sx, sy, 10 * s);
  ctx.fillStyle = '#9c6836';
  ctx.beginPath(); ctx.ellipse(sx, sy - 10 * s, 9 * s, 11 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#b57f47';
  ctx.beginPath(); ctx.ellipse(sx, sy - 20 * s, 7.6 * s, 3.4 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 2 * s;
  for (const yy of [-16, -6]) {
    ctx.beginPath(); ctx.ellipse(sx, sy + yy * s, 9 * s, 3.6 * s, 0, 0.15, Math.PI - 0.15); ctx.stroke();
  }
}
function signpost(ctx, sx, sy, s, seed) {
  shadow(ctx, sx, sy, 8 * s);
  ctx.fillStyle = '#6b4126';
  ctx.fillRect(sx - 2 * s, sy - 34 * s, 4 * s, 34 * s);
  for (const [yy, dir, c] of [[-32, 1, '#e8dcc4'], [-23, -1, '#d9c8a8']]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(sx, sy + yy * s);
    ctx.lineTo(sx + dir * 19 * s, sy + yy * s);
    ctx.lineTo(sx + dir * 24 * s, sy + (yy + 3.5) * s);
    ctx.lineTo(sx + dir * 19 * s, sy + (yy + 7) * s);
    ctx.lineTo(sx, sy + (yy + 7) * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#e2603f';
  ctx.beginPath(); ctx.arc(sx, sy - 37 * s, 3.4 * s, 0, 7); ctx.fill();
}
function fountain(ctx, sx, sy, s, t) {
  shadow(ctx, sx, sy + 3, 34 * s);
  ctx.fillStyle = '#9b98a2';
  ctx.beginPath(); ctx.ellipse(sx, sy, 32 * s, 15 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2cb5cc';
  ctx.beginPath(); ctx.ellipse(sx, sy - 3 * s, 27 * s, 12 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#b9b3c4';
  ctx.fillRect(sx - 4 * s, sy - 30 * s, 8 * s, 28 * s);
  ctx.beginPath(); ctx.ellipse(sx, sy - 30 * s, 13 * s, 6 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(210,245,255,0.9)'; ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    const arc = Math.sin(t * 3 + dir) * 2 * s;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 40 * s);
    ctx.quadraticCurveTo(sx + dir * 14 * s, sy - 44 * s + arc, sx + dir * 22 * s, sy - 8 * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#8cdcff';
  ctx.beginPath(); ctx.arc(sx, sy - 42 * s, 4.6 * s, 0, 7); ctx.fill();
}
function statue(ctx, sx, sy, s) {
  shadow(ctx, sx, sy, 16 * s);
  ctx.fillStyle = '#8d86a0';
  ctx.fillRect(sx - 13 * s, sy - 10 * s, 26 * s, 10 * s);
  ctx.fillStyle = '#a8a5b0';
  ctx.fillRect(sx - 5 * s, sy - 40 * s, 10 * s, 30 * s);
  ctx.beginPath(); ctx.arc(sx, sy - 47 * s, 7 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = '#a8a5b0'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy - 34 * s); ctx.lineTo(sx + 15 * s, sy - 46 * s); ctx.stroke();
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath(); ctx.arc(sx + 17 * s, sy - 49 * s, 4.4 * s, 0, 7); ctx.fill();
}
function fence(ctx, sx, sy, s) {
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
  for (const px of [-16, 0, 16]) {
    ctx.beginPath(); ctx.moveTo(sx + px * s, sy + px * 0.32 * s);
    ctx.lineTo(sx + px * s, sy + px * 0.32 * s - 15 * s); ctx.stroke();
  }
  ctx.lineWidth = 2.4 * s;
  for (const yy of [-12, -6]) {
    ctx.beginPath(); ctx.moveTo(sx - 19 * s, sy - 6 * s + yy * s);
    ctx.lineTo(sx + 19 * s, sy + 6 * s + yy * s); ctx.stroke();
  }
}
function wheatSheaf(ctx, sx, sy, s, seed, t) {
  ctx.strokeStyle = '#deb84c'; ctx.lineWidth = 2 * s; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const ox = (hash2(i, seed * 53 | 0) - 0.5) * 22 * s;
    const sway = Math.sin(t * 1.9 + seed * 9 + i) * 2.4 * s;
    ctx.beginPath(); ctx.moveTo(sx + ox, sy);
    ctx.quadraticCurveTo(sx + ox + sway, sy - 14 * s, sx + ox + sway * 1.7, sy - 22 * s);
    ctx.stroke();
    ctx.fillStyle = '#f2d06a';
    ctx.beginPath(); ctx.ellipse(sx + ox + sway * 1.7, sy - 24 * s, 2.6 * s, 4.6 * s, 0.3, 0, 7); ctx.fill();
  }
}

// Festival bunting strung between poles: two sagging cords of pennants in
// market colours, fluttering — instant "lived-in celebration" in a still.
function bunting(ctx, sx, sy, s, t, seed) {
  const cols = ['#e2603f', '#f2b63c', '#1f7a8c', '#e2607a', '#7a4f9d', '#3e9b4f'];
  ctx.strokeStyle = '#6b4126'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
  for (const px of [-34, 34]) {
    ctx.beginPath(); ctx.moveTo(sx + px * s, sy); ctx.lineTo(sx + px * s, sy - 52 * s); ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(sx + px * s, sy - 54 * s, 3.4 * s, 0, 7); ctx.fill();
  }
  for (let cord = 0; cord < 2; cord++) {
    const y0 = sy - (50 - cord * 13) * s, sag = (13 + cord * 3) * s;
    ctx.strokeStyle = 'rgba(60,44,30,0.85)'; ctx.lineWidth = 1.6 * s;
    ctx.beginPath(); ctx.moveTo(sx - 34 * s, y0);
    ctx.quadraticCurveTo(sx, y0 + sag * 2, sx + 34 * s, y0); ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const f = (i + 0.5) / 9;
      const px = sx + (-34 + 68 * f) * s;
      const py = y0 + sag * 2 * 2 * f * (1 - f) + Math.sin(t * 3 + seed * 8 + i) * 1.4 * s;
      ctx.fillStyle = cols[(i + cord * 3 + (seed * 6 | 0)) % cols.length];
      ctx.beginPath();
      ctx.moveTo(px - 4.4 * s, py); ctx.lineTo(px + 4.4 * s, py);
      ctx.lineTo(px, py + 10 * s); ctx.closePath(); ctx.fill();
    }
  }
}
// Painted timber festival arch over the courier road, lanterns swinging.
function arch(ctx, sx, sy, s, t) {
  shadow(ctx, sx, sy, 40 * s);
  for (const px of [-38, 38]) {
    ctx.fillStyle = '#7a4a2b';
    ctx.fillRect(sx + px * s - 4 * s, sy - 78 * s, 8 * s, 78 * s);
    ctx.fillStyle = px < 0 ? '#e2603f' : '#1f7a8c';
    ctx.fillRect(sx + px * s - 4 * s, sy - 78 * s, 8 * s, 12 * s);
  }
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.moveTo(sx - 48 * s, sy - 74 * s);
  ctx.quadraticCurveTo(sx, sy - 104 * s, sx + 48 * s, sy - 74 * s);
  ctx.lineTo(sx + 48 * s, sy - 62 * s);
  ctx.quadraticCurveTo(sx, sy - 90 * s, sx - 48 * s, sy - 62 * s);
  ctx.closePath(); ctx.fill();
  const cols = ['#e2603f', '#f2b63c', '#e2607a', '#1f7a8c', '#7a4f9d'];
  for (let i = 0; i < 7; i++) {
    const f = (i + 0.5) / 7;
    const px = sx + (-42 + 84 * f) * s;
    const py = sy - (74 + Math.sin(f * Math.PI) * 22) * s;
    const sway = Math.sin(t * 2.2 + i * 1.3) * 2.4 * s;
    ctx.strokeStyle = 'rgba(60,44,30,0.8)'; ctx.lineWidth = 1.4 * s;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + sway, py + 9 * s); ctx.stroke();
    const glow = ctx.createRadialGradient(px + sway, py + 14 * s, 1, px + sway, py + 14 * s, 13 * s);
    glow.addColorStop(0, 'rgba(255,214,120,0.75)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px + sway - 13 * s, py + s, 26 * s, 26 * s);
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath(); ctx.ellipse(px + sway, py + 14 * s, 4.6 * s, 5.8 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.ellipse(px + sway, py + 14 * s, 2 * s, 3 * s, 0, 0, 7); ctx.fill();
  }
}

const BIG = new Set(['castle', 'lighthouse', 'windmill', 'pyramid', 'volcano', 'falls']);
export function drawObjects(ctx, cam, t, entities) {
  const items = [];
  for (const o of WORLD_OBJECTS) {
    const dx = Math.abs(o.x - cam.x), dy = Math.abs(o.y - cam.y);
    if (dx > 30 / cam.zoom || dy > 30 / cam.zoom) continue;
    items.push({ depth: o.x + o.y, o });
  }
  for (const e of entities) items.push({ depth: e.x + e.y + 0.01, e });
  items.sort((a, b) => a.depth - b.depth);
  for (const it of items) {
    if (it.e) { it.e.draw(ctx, cam, t); continue; }
    const o = it.o;
    const b = biomeAt(o.x, o.y);
    const z = b === 'water' || b === 'deep' ? 0 : Math.min(10, heightAt(o.x, o.y));
    const [sx, sy] = project(cam, o.x, o.y, z);
    if (sx < -160 || sx > 1440 || sy < -220 || sy > 860) continue;
    const s = cam.zoom * (o.kind === 'castle' ? 1.5 : o.kind === 'house' ? 1.32
      : BIG.has(o.kind) ? 1.3 : o.kind === 'tree' ? 1.22 : 1.1 + o.seed * 0.36);
    switch (o.kind) {
      case 'tree': tree(ctx, sx, sy, s, o.seed, t); break;
      case 'pine': pine(ctx, sx, sy, s, false); break;
      case 'snowpine': pine(ctx, sx, sy, s, true); break;
      case 'palm': palm(ctx, sx, sy, s, t, o.seed); break;
      case 'house': house(ctx, sx, sy, s, o.roof, o.seed); break;
      case 'castle': castle(ctx, sx, sy, s, t); break;
      case 'lighthouse': lighthouse(ctx, sx, sy, s, t); break;
      case 'windmill': windmill(ctx, sx, sy, s, t); break;
      case 'pyramid': pyramid(ctx, sx, sy, s); break;
      case 'volcano': volcano(ctx, sx, sy, s, t); break;
      case 'tent': tent(ctx, sx, sy, s, o.roof); break;
      case 'boat': boat(ctx, sx, sy, s, t, o.seed); break;
      case 'campfire': campfire(ctx, sx, sy, s, t); break;
      case 'shrine': shrine(ctx, sx, sy, s, t); break;
      case 'falls': falls(ctx, sx, sy, s, t); break;
      case 'bush': bush(ctx, sx, sy, s, o.seed, t); break;
      case 'lamp': lamp(ctx, sx, sy, s, t); break;
      case 'stall': stall(ctx, sx, sy, s, o.roof, o.seed); break;
      case 'crate': crate(ctx, sx, sy, s, o.seed); break;
      case 'barrel': barrel(ctx, sx, sy, s); break;
      case 'signpost': signpost(ctx, sx, sy, s, o.seed); break;
      case 'fountain': fountain(ctx, sx, sy, s, t); break;
      case 'statue': statue(ctx, sx, sy, s); break;
      case 'fence': fence(ctx, sx, sy, s); break;
      case 'bunting': bunting(ctx, sx, sy, s, t, o.seed); break;
      case 'arch': arch(ctx, sx, sy, s, t); break;
      case 'wheat': wheatSheaf(ctx, sx, sy, s, o.seed, t); break;
      case 'cactus':
        shadow(ctx, sx, sy, 10 * s);
        ctx.fillStyle = '#3e8a5a';
        ctx.fillRect(sx - 4 * s, sy - 30 * s, 8 * s, 30 * s);
        ctx.fillRect(sx - 13 * s, sy - 22 * s, 6 * s, 12 * s);
        ctx.fillRect(sx + 7 * s, sy - 26 * s, 6 * s, 14 * s);
        ctx.fillStyle = '#e2607a';
        ctx.beginPath(); ctx.arc(sx, sy - 33 * s, 3.4 * s, 0, 7); ctx.fill();
        break;
      case 'rock':
        shadow(ctx, sx, sy, 13 * s);
        ctx.fillStyle = '#8d8a94';
        ctx.beginPath();
        ctx.moveTo(sx - 13 * s, sy); ctx.lineTo(sx - 6 * s, sy - 14 * s);
        ctx.lineTo(sx + 5 * s, sy - 18 * s); ctx.lineTo(sx + 13 * s, sy);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#a8a5b0';
        ctx.beginPath();
        ctx.moveTo(sx - 6 * s, sy - 14 * s); ctx.lineTo(sx + 5 * s, sy - 18 * s);
        ctx.lineTo(sx + 4 * s, sy - 4 * s); ctx.lineTo(sx - 4 * s, sy - 3 * s);
        ctx.closePath(); ctx.fill();
        break;
      case 'flowers': {
        const cols = ['#e2607a', '#ffd76a', '#ffffff', '#b388eb'];
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = cols[(i + (o.seed * 9 | 0)) % 4];
          ctx.beginPath();
          ctx.arc(sx + (hash2(o.x + i, o.y) - 0.5) * 34 * s, sy + (hash2(o.x, o.y + i) - 0.5) * 14 * s, 2.3 * s, 0, 7);
          ctx.fill();
        }
        break;
      }
      case 'dock':
        ctx.fillStyle = '#a9743f';
        diamond(ctx, sx, sy, TILE_W * cam.zoom, TILE_H * cam.zoom);
        ctx.fill();
        ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx - 20 * s, sy - 8 * s); ctx.lineTo(sx + 20 * s, sy + 8 * s); ctx.stroke();
        break;
      case 'bridge':
        ctx.fillStyle = '#b57f47';
        diamond(ctx, sx, sy - 4 * s, TILE_W * cam.zoom, TILE_H * cam.zoom);
        ctx.fill();
        ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2.4 * s;
        ctx.beginPath(); ctx.moveTo(sx - 28 * s, sy - 14 * s); ctx.lineTo(sx + 28 * s, sy + 2 * s); ctx.stroke();
        break;
    }
  }
}

// ---- characters -------------------------------------------------------------
export function drawPerson(ctx, sx, sy, s, opt) {
  const { coat, skin = '#f0c297', hair = '#4a3220', walk = 0, dir = 1, hat = null, pack = null } = opt;
  shadow(ctx, sx, sy, 11 * s);
  const bob = Math.abs(Math.sin(walk)) * 2.2 * s;
  const legSwing = Math.sin(walk) * 6 * s;
  ctx.strokeStyle = '#3c4a5a'; ctx.lineWidth = 4.6 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy - 13 * s - bob); ctx.lineTo(sx + legSwing * dir, sy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx, sy - 13 * s - bob); ctx.lineTo(sx - legSwing * dir, sy); ctx.stroke();
  if (pack) {
    ctx.fillStyle = pack;
    ctx.fillRect(sx - dir * 11 * s - 4 * s, sy - 34 * s - bob, 8 * s, 15 * s);
  }
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(sx - 7.5 * s, sy - 13 * s - bob);
  ctx.lineTo(sx - 6 * s, sy - 32 * s - bob);
  ctx.quadraticCurveTo(sx, sy - 37 * s - bob, sx + 6 * s, sy - 32 * s - bob);
  ctx.lineTo(sx + 7.5 * s, sy - 13 * s - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2b63c';
  ctx.fillRect(sx - 6.4 * s, sy - 20 * s - bob, 12.8 * s, 3 * s);
  ctx.strokeStyle = coat; ctx.lineWidth = 4.2 * s;
  ctx.beginPath(); ctx.moveTo(sx, sy - 30 * s - bob);
  ctx.lineTo(sx - legSwing * 0.8 * dir, sy - 17 * s - bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx, sy - 30 * s - bob);
  ctx.lineTo(sx + legSwing * 0.8 * dir, sy - 17 * s - bob); ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(sx, sy - 41 * s - bob, 7.4 * s, 0, 7); ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath(); ctx.arc(sx, sy - 43.5 * s - bob, 7.4 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  if (hat) {
    ctx.fillStyle = hat;
    ctx.beginPath(); ctx.ellipse(sx, sy - 46 * s - bob, 11 * s, 3.4 * s, 0, 0, 7); ctx.fill();
    ctx.fillRect(sx - 6 * s, sy - 54 * s - bob, 12 * s, 8 * s);
  }
  ctx.fillStyle = '#20303c';
  ctx.beginPath(); ctx.arc(sx + dir * 3.4 * s, sy - 41 * s - bob, 1.1 * s, 0, 7); ctx.fill();
}

export function drawRover(ctx, sx, sy, s, dir, t, moving) {
  shadow(ctx, sx, sy + 2, 30 * s);
  const bounce = moving ? Math.sin(t * 22) * 1.1 * s : 0;
  ctx.fillStyle = '#20303c';
  for (const wx of [-17, 15]) {
    ctx.beginPath(); ctx.arc(sx + wx * s, sy - 6 * s, 8.5 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#c9d4dc';
    ctx.beginPath(); ctx.arc(sx + wx * s, sy - 6 * s, 3.6 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#20303c';
  }
  ctx.fillStyle = '#e2603f';
  ctx.beginPath();
  ctx.moveTo(sx - 27 * s, sy - 9 * s + bounce);
  ctx.lineTo(sx - 22 * s, sy - 24 * s + bounce);
  ctx.lineTo(sx + 8 * s, sy - 26 * s + bounce);
  ctx.lineTo(sx + 26 * s, sy - 17 * s + bounce);
  ctx.lineTo(sx + 28 * s, sy - 9 * s + bounce);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c94f30';
  ctx.fillRect(sx - 27 * s, sy - 13 * s + bounce, 55 * s, 4.6 * s);
  ctx.fillStyle = '#bfe9f7';
  ctx.beginPath();
  ctx.moveTo(sx - 12 * s, sy - 25 * s + bounce); ctx.lineTo(sx - 6 * s, sy - 38 * s + bounce);
  ctx.lineTo(sx + 8 * s, sy - 38 * s + bounce); ctx.lineTo(sx + 13 * s, sy - 25 * s + bounce);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#20303c';
  ctx.fillRect(sx - 14 * s, sy - 41 * s + bounce, 29 * s, 4.4 * s);
  // Roof cargo: crates and a rolled tent — this rover crosses the island.
  ctx.fillStyle = '#a9743f';
  ctx.fillRect(sx - 24 * s, sy - 34 * s + bounce, 11 * s, 10 * s);
  ctx.fillStyle = '#3e9b4f';
  ctx.beginPath(); ctx.ellipse(sx - 18 * s, sy - 38 * s + bounce, 8 * s, 3.6 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(sx + dir * 27 * s, sy - 15 * s + bounce, 3.2 * s, 0, 7); ctx.fill();
  if (moving) {
    ctx.fillStyle = 'rgba(220,205,180,0.55)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(sx - dir * (30 + i * 11) * s, sy - 5 * s - i * 3 * s, (4 + i * 2.4) * s, 0, 7);
      ctx.fill();
    }
  }
}

export function drawAnimal(ctx, sx, sy, s, kind, walk, dir) {
  shadow(ctx, sx, sy, kind === 'camel' ? 20 * s : 12 * s);
  const bob = Math.abs(Math.sin(walk)) * 1.6 * s;
  const body = { deer: '#b07a4a', rabbit: '#d8d3c8', goat: '#e8e2d4', camel: '#d9a95e', fox: '#e07a35' }[kind];
  const bw = kind === 'camel' ? 34 : kind === 'rabbit' ? 15 : 24;
  const bh = kind === 'camel' ? 30 : kind === 'rabbit' ? 12 : 22;
  ctx.strokeStyle = body; ctx.lineWidth = 3.4 * s; ctx.lineCap = 'round';
  for (const lx of [-bw / 3, bw / 3]) {
    ctx.beginPath(); ctx.moveTo(sx + lx * s, sy - bh * 0.55 * s);
    ctx.lineTo(sx + lx * s + Math.sin(walk + lx) * 3 * s, sy); ctx.stroke();
  }
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(sx, sy - bh * s - bob, bw * 0.55 * s, bh * 0.42 * s, 0, 0, 7); ctx.fill();
  if (kind === 'camel') {
    ctx.beginPath(); ctx.ellipse(sx - 4 * s, sy - bh * 1.32 * s - bob, 9 * s, 7 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#b57f47';
    ctx.fillRect(sx - 11 * s, sy - bh * 1.5 * s - bob, 14 * s, 8 * s);
  }
  const hx = sx + dir * bw * 0.58 * s, hy = sy - bh * 1.25 * s - bob;
  ctx.strokeStyle = body; ctx.lineWidth = 5 * s;
  ctx.beginPath(); ctx.moveTo(sx + dir * bw * 0.4 * s, sy - bh * s - bob); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(hx + dir * 4 * s, hy, 7 * s, 5 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#20303c';
  ctx.beginPath(); ctx.arc(hx + dir * 6 * s, hy - 1.6 * s, 1.2 * s, 0, 7); ctx.fill();
  if (kind === 'deer') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2 * s;
    for (const m of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(hx, hy - 4 * s);
      ctx.lineTo(hx + m * 5 * s, hy - 14 * s);
      ctx.moveTo(hx + m * 3 * s, hy - 10 * s); ctx.lineTo(hx + m * 8 * s, hy - 13 * s);
      ctx.stroke();
    }
  } else if (kind === 'rabbit') {
    ctx.fillStyle = body;
    for (const m of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(hx + m * 3 * s, hy - 10 * s, 2.4 * s, 8 * s, m * 0.25, 0, 7); ctx.fill();
    }
  } else if (kind === 'fox') {
    ctx.fillStyle = '#f4efe2';
    ctx.beginPath();
    ctx.moveTo(sx - dir * bw * 0.5 * s, sy - bh * s);
    ctx.quadraticCurveTo(sx - dir * bw * 0.95 * s, sy - bh * 1.2 * s, sx - dir * bw * 0.9 * s, sy - bh * 0.55 * s);
    ctx.quadraticCurveTo(sx - dir * bw * 0.6 * s, sy - bh * 0.7 * s, sx - dir * bw * 0.5 * s, sy - bh * s);
    ctx.fill();
  }
}

export function drawBeacon(ctx, cam, x, y, t, label) {
  const [sx, sy] = project(cam, x, y, Math.min(10, heightAt(x, y)));
  const pulse = 1 + Math.sin(t * 3.4) * 0.14;
  ctx.fillStyle = 'rgba(242,182,60,0.16)';
  ctx.beginPath();
  ctx.moveTo(sx - 15 * cam.zoom, sy); ctx.lineTo(sx + 15 * cam.zoom, sy);
  ctx.lineTo(sx + 6 * cam.zoom, sy - 190 * cam.zoom); ctx.lineTo(sx - 6 * cam.zoom, sy - 190 * cam.zoom);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.9)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(sx, sy, 26 * cam.zoom * pulse, 12 * cam.zoom * pulse, 0, 0, 7); ctx.stroke();
  const bobY = sy - 74 * cam.zoom + Math.sin(t * 2.6) * 5;
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath();
  ctx.moveTo(sx, bobY + 17); ctx.lineTo(sx - 12, bobY); ctx.lineTo(sx, bobY - 17); ctx.lineTo(sx + 12, bobY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(sx, bobY, 4.4, 0, 7); ctx.fill();
  if (label) {
    // Label sits right of the diamond, clear of the title banner above.
    ctx.font = '700 15px system-ui, sans-serif';
    const wdt = ctx.measureText(label).width + 20;
    const lx = sx > 740 ? sx - 26 - wdt : Math.min(sx + 26, 1264 - wdt);
    const ly = Math.max(166, bobY + 26);
    ctx.fillStyle = 'rgba(24,38,48,0.88)';
    ctx.beginPath(); ctx.roundRect(lx, ly, wdt, 27, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(242,182,60,0.85)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#f3e5c3'; ctx.textAlign = 'center';
    ctx.fillText(label, lx + wdt / 2, ly + 18);
  }
}

export function drawLandmarkLabels(ctx, cam, skipId = null) {
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    if (lm.id === skipId) continue; // the quest beacon already names its target
    if (Math.abs(lm.x - cam.x) > 21 / cam.zoom || Math.abs(lm.y - cam.y) > 21 / cam.zoom) continue;
    const [sx, sy] = project(cam, lm.x, lm.y, Math.min(10, heightAt(lm.x, lm.y)));
    if (sx < 70 || sx > 1210 || sy < 255 || sy > 650) continue;
    const wdt = ctx.measureText(lm.name).width + 15;
    ctx.fillStyle = 'rgba(24,38,48,0.55)';
    ctx.beginPath(); ctx.roundRect(sx - wdt / 2, sy - 104 * cam.zoom, wdt, 19, 7); ctx.fill();
    ctx.fillStyle = 'rgba(243,229,195,0.95)';
    ctx.fillText(lm.name, sx, sy - 104 * cam.zoom + 14);
  }
}

export function drawRouteDots(ctx, cam, from, to, t) {
  const steps = 26;
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const x = from.x + (to.x - from.x) * f;
    const y = from.y + (to.y - from.y) * f + Math.sin(f * Math.PI) * 1.6;
    const [sx, sy] = project(cam, x, y, Math.min(10, heightAt(x, y)));
    if (sx < 0 || sx > 1280 || sy < 0 || sy > 720) continue;
    const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 4 - i * 0.7));
    ctx.fillStyle = `rgba(255,215,106,${a})`;
    ctx.beginPath(); ctx.arc(sx, sy - 4, 3.6, 0, 7); ctx.fill();
  }
}

export function drawShard(ctx, cam, x, y, t) {
  const [sx, sy] = project(cam, x, y, Math.min(10, heightAt(x, y)));
  if (sx < -40 || sx > 1320 || sy < -40 || sy > 760) return;
  const bob = Math.sin(t * 2.8 + x) * 4;
  const glow = ctx.createRadialGradient(sx, sy - 26 + bob, 2, sx, sy - 26 + bob, 30);
  glow.addColorStop(0, 'rgba(140,220,255,0.75)');
  glow.addColorStop(1, 'rgba(140,220,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 30, sy - 56 + bob, 60, 60);
  ctx.fillStyle = '#8cdcff';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 44 + bob); ctx.lineTo(sx + 8, sy - 26 + bob);
  ctx.lineTo(sx, sy - 10 + bob); ctx.lineTo(sx - 8, sy - 26 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8fbff';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 44 + bob); ctx.lineTo(sx + 8, sy - 26 + bob); ctx.lineTo(sx, sy - 26 + bob);
  ctx.closePath(); ctx.fill();
}
