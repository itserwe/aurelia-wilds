// HUD and the parchment world map: minimap with quest route, compass strip,
// quest tracker, vitals, hotbar and discovery banners.
import { WORLD_W, WORLD_H, PALETTE, CONTROLS_LINE } from './config.js';
import { biomeAt, LANDMARKS, ROADS } from './world.js';

const MAP_COLORS = {
  deep: '#14607e', water: '#2b9ec4', sand: '#eed9a3', grass: '#69b356',
  meadow: '#86c65e', forest: '#3f7d3a', pine: '#2f6e4e', rock: '#8d8a94',
  snow: '#f2f7fa', desert: '#eec27c', dune: '#e2a95e', ash: '#5c5350',
  lava: '#e85d26', path: '#cbb083', plaza: '#c9b8a3', bridge: '#a9743f', wheat: '#e8c65a',
};
let mapCache = null;
function islandCanvas() {
  if (mapCache) return mapCache;
  const c = document.createElement('canvas');
  c.width = WORLD_W * 4; c.height = WORLD_H * 4;
  const g = c.getContext('2d');
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      g.fillStyle = MAP_COLORS[biomeAt(x, y)] || '#69b356';
      g.fillRect(x * 4, y * 4, 4, 4);
    }
  }
  mapCache = c;
  return c;
}
function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = 'rgba(10,18,26,0.35)';
  ctx.beginPath(); ctx.roundRect(x, y + 3, w, h, r); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(34,54,68,0.9)');
  g.addColorStop(1, 'rgba(20,34,44,0.88)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 2, y + 2, w - 4, h - 4, Math.max(4, r - 2)); ctx.stroke();
}
function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, Math.max(0, (w - 3) * Math.min(1, frac)), 10, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '700 10px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 7, y + 10.5);
}

export function drawHud(ctx, state, t) {
  const { player, quest, target, coins, shards, discovered, dayFrac, weather, banner, toast } = state;
  // Vitals + portrait, top-left.
  panel(ctx, 16, 14, 252, 104);
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(52, 52, 24, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath(); ctx.arc(52, 46, 24, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e2603f';
  ctx.beginPath(); ctx.ellipse(52, 34, 30, 8, 0, 0, 7); ctx.fill();
  ctx.fillRect(38, 16, 28, 16);
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(52, 52, 27, 0, 7); ctx.stroke();
  ctx.fillStyle = '#f3e5c3'; ctx.font = '800 17px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Wren the Courier', 90, 40);
  ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = '#cfe3d8';
  ctx.fillText(`Level ${1 + ((discovered + shards) / 3 | 0)} · ${player.riding ? 'on the rover' : 'on foot'}`, 90, 58);
  bar(ctx, 90, 66, 162, player.hp / 100, '#e2603f', `♥ ${Math.round(player.hp)}`);
  bar(ctx, 90, 84, 162, player.stamina / 100, '#57b368', '⚡ stamina');
  bar(ctx, 90, 102, 162, ((discovered + shards) % 3) / 3 + 0.12, '#4fb3d9', '✦ explorer');
  // Coins / shards / discoveries, under vitals.
  panel(ctx, 16, 126, 252, 34, 10);
  ctx.font = '800 15px system-ui, sans-serif'; ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText(`◉ ${coins}`, 30, 149);
  ctx.fillStyle = '#8cdcff';
  ctx.fillText(`◆ ${shards}/12 shards`, 104, 149);
  ctx.fillStyle = '#cfe3d8';
  ctx.fillText(`⚑ ${discovered}/12`, 214, 149);

  // Compass strip, top-centre; the gold tick points at the quest target.
  panel(ctx, 440, 14, 400, 40, 10);
  const heading = Math.atan2(player.vx, -player.vy);
  const targetAng = target ? Math.atan2(target.x - player.x, -(target.y - player.y)) : 0;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(448, 18, 384, 32, 8); ctx.clip();
  ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  const dirs = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];
  for (const [label, deg] of dirs) {
    let rel = (deg * Math.PI / 180 - heading) * 180 / Math.PI;
    rel = ((rel + 540) % 360) - 180;
    if (Math.abs(rel) > 95) continue;
    ctx.fillStyle = label === 'N' ? '#e2603f' : '#f3e5c3';
    ctx.fillText(label, 640 + rel * 2, 40);
    ctx.fillRect(640 + rel * 2 - 1, 44, 2, 6);
  }
  if (target) {
    let rel = (targetAng - heading) * 180 / Math.PI;
    rel = ((rel + 540) % 360) - 180;
    const cx = 640 + Math.max(-185, Math.min(185, rel * 2));
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(cx, 20); ctx.lineTo(cx + 8, 30); ctx.lineTo(cx, 40); ctx.lineTo(cx - 8, 30);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#f3e5c3'; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('▲', 640, 66);

  // Clock + weather, under the compass.
  const hours = (6 + dayFrac * 18) % 24;
  const hh = Math.floor(hours), mm = Math.floor((hours - hh) * 60);
  panel(ctx, 528, 62, 224, 30, 9);
  ctx.font = '700 14px system-ui, sans-serif'; ctx.fillStyle = '#f3e5c3';
  ctx.fillText(`${dayFrac > 0.82 ? '☾' : '☀'} Day ${state.day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${weather}`, 640, 82);

  drawMinimap(ctx, state, t);

  // Quest tracker, right side under the minimap.
  panel(ctx, 980, 278, 284, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold; ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('◆ MAIN QUEST — THE COURIER’S ROAD', 996, 302);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 16px system-ui, sans-serif';
  if (quest) {
    ctx.fillText(state.carrying ? `Deliver ${quest.item}` : `Collect ${quest.item}`, 996, 326);
    ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#cfe3d8';
    const dest = state.carrying ? state.questTo : state.questFrom;
    const d = Math.round(Math.hypot(dest.x - player.x, dest.y - player.y) * 12);
    ctx.fillText(`→ ${dest.name} · ${d} m`, 996, 350);
    ctx.fillStyle = PALETTE.goldBright; ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(`Reward ◉ ${quest.reward} · stop ${state.questIndex + 1}/8`, 996, 374);
  } else {
    ctx.fillText('The island road is complete!', 996, 326);
    ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#cfe3d8';
    ctx.fillText('Free-roam: shards, landmarks, sunsets.', 996, 350);
  }

  // Hotbar, bottom-centre.
  const items = [['▦', 'Map', 'M'], ['◎', 'Route', ''], ['▣', 'Pack', ''], ['♥', 'Snack', 'Q'], ['☀', 'Lamp', 'L'], ['⚓', 'Rod', '']];
  panel(ctx, 440, 648, 400, 58, 12);
  items.forEach(([icon, name, key], i) => {
    const x = 452 + i * 64;
    ctx.fillStyle = i === 0 ? 'rgba(242,182,60,0.32)' : 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.roundRect(x, 656, 54, 42, 9); ctx.fill();
    ctx.strokeStyle = i === 0 ? PALETTE.gold : 'rgba(243,229,195,0.3)';
    ctx.lineWidth = 1.4; ctx.stroke();
    ctx.font = '800 21px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd76a';
    ctx.fillText(icon, x + 27, 682);
    ctx.font = '700 9.5px system-ui, sans-serif'; ctx.fillStyle = '#f3e5c3';
    ctx.fillText(key ? `${name} · ${key}` : name, x + 27, 694);
  });

  // Controls, bottom-left; location, bottom-right.
  panel(ctx, 16, 664, 408, 42, 10);
  ctx.textAlign = 'left'; ctx.font = '600 12.5px system-ui, sans-serif'; ctx.fillStyle = '#e8f0e4';
  ctx.fillText(CONTROLS_LINE, 28, 690);
  panel(ctx, 980, 664, 284, 42, 10);
  ctx.font = '800 15px system-ui, sans-serif'; ctx.fillStyle = '#f3e5c3';
  ctx.fillText(`⚑ ${state.region}`, 996, 690);

  if (banner && banner.until > t) {
    // Title banner lives in its own pill under the clock — never over the
    // world, the quest beacon or its label.
    const a = Math.min(1, (banner.until - t) / 0.6);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = '800 27px Georgia, serif';
    const titleW = ctx.measureText(banner.title).width;
    ctx.font = 'italic 600 14.5px Georgia, serif';
    const tw = Math.max(titleW, ctx.measureText(banner.sub).width) + 72;
    panel(ctx, 640 - tw / 2, 100, tw, 58, 14);
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(640 - tw / 2, 100, tw, 58, 14); ctx.stroke();
    ctx.fillStyle = '#ffd76a'; ctx.font = '800 15px Georgia, serif';
    ctx.fillText('✦', 640 - tw / 2 + 24, 134);
    ctx.fillText('✦', 640 + tw / 2 - 24, 134);
    ctx.font = '800 27px Georgia, serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText(banner.title, 640, 129);
    ctx.font = 'italic 600 14.5px Georgia, serif'; ctx.fillStyle = '#ffe9b8';
    ctx.fillText(banner.sub, 640, 150);
    ctx.globalAlpha = 1;
  }
  if (toast && toast.until > t) {
    ctx.font = '700 15px system-ui, sans-serif';
    const wdt = ctx.measureText(toast.text).width + 36;
    panel(ctx, 640 - wdt / 2, 596, wdt, 38, 10);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.fillText(toast.text, 640, 620);
  }
}

function drawMinimap(ctx, state, t) {
  const { player, target } = state;
  const cx = 1122, cy = 126, r = 104;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, 7);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  const scale = 3.1;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(islandCanvas(),
    cx - player.x * scale, cy - player.y * scale, WORLD_W * scale, WORLD_H * scale);
  ctx.imageSmoothingEnabled = true;
  // Roads, route, landmarks, player arrow.
  const px = (x) => cx + (x - player.x) * scale;
  const py = (y) => cy + (y - player.y) * scale;
  ctx.strokeStyle = 'rgba(255,248,225,0.75)'; ctx.lineWidth = 2;
  for (const line of ROADS) {
    ctx.beginPath();
    line.forEach(([x, y], i) => (i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))));
    ctx.stroke();
  }
  if (target) {
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 22;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px(target.x), py(target.y)); ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 6 + Math.sin(t * 4) * 1.8;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(px(target.x), py(target.y) - pulse - 4);
    ctx.lineTo(px(target.x) + pulse * 0.7, py(target.y));
    ctx.lineTo(px(target.x), py(target.y) + pulse + 4);
    ctx.lineTo(px(target.x) - pulse * 0.7, py(target.y));
    ctx.closePath(); ctx.fill();
  }
  ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    if (Math.hypot(lm.x - player.x, lm.y - player.y) > 34) continue;
    ctx.fillStyle = state.found.has(lm.id) ? '#ffffff' : 'rgba(255,255,255,0.55)';
    ctx.fillText(lm.icon, px(lm.x), py(lm.y) + 4);
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.atan2(player.vx, -player.vy));
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#20303c'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#e2603f'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r - 14);
  panel(ctx, cx - 62, cy + r + 12, 124, 24, 8);
  ctx.fillStyle = '#f3e5c3'; ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('M — world map', cx, cy + r + 28);
}

export function drawWorldMap(ctx, state, t) {
  ctx.fillStyle = 'rgba(14,26,36,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  const x = 150, y = 46, w = 980, h = 628;
  ctx.fillStyle = '#e9d9ae';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = 'rgba(138,90,51,0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x + 12, y + 12, w - 24, h - 24, 12); ctx.stroke();
  const mx = x + 40, my = y + 66, mw = w - 80, mh = h - 130;
  const px = (tx) => mx + (tx / WORLD_W) * mw;
  const py = (ty) => my + (ty / WORLD_H) * mh;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(islandCanvas(), mx, my, mw, mh);
  ctx.imageSmoothingEnabled = true;
  ctx.strokeStyle = 'rgba(255,248,225,0.85)'; ctx.lineWidth = 2.6;
  for (const line of ROADS) {
    ctx.beginPath();
    line.forEach(([lx, ly], i) => (i ? ctx.lineTo(px(lx), py(ly)) : ctx.moveTo(px(lx), py(ly))));
    ctx.stroke();
  }
  if (state.target) {
    ctx.strokeStyle = '#e2603f'; ctx.lineWidth = 3.4;
    ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 26;
    ctx.beginPath();
    ctx.moveTo(px(state.player.x), py(state.player.y));
    ctx.quadraticCurveTo(
      px((state.player.x + state.target.x) / 2), py((state.player.y + state.target.y) / 2) - 26,
      px(state.target.x), py(state.target.y));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5a3d22';
  ctx.font = '800 34px Georgia, serif';
  ctx.fillText('✦  The Island of Aurelia  ✦', 640, y + 48);
  ctx.font = 'italic 600 15px Georgia, serif';
  ctx.fillText('Five biomes, one courier’s road — snowpeak to sunstep, port to pinewood', 640, y + h - 34);
  for (const lm of LANDMARKS) {
    const lx = px(lm.x), ly = py(lm.y);
    const isTarget = state.target && state.target.id === lm.id;
    ctx.fillStyle = isTarget ? '#e2603f' : '#5a3d22';
    ctx.beginPath(); ctx.arc(lx, ly, isTarget ? 13 + Math.sin(t * 4) * 2 : 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#f3e5c3'; ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(lm.icon, lx, ly + 4.4);
    ctx.font = '800 13.5px Georgia, serif';
    ctx.fillStyle = '#43301c';
    ctx.shadowColor = 'rgba(243,229,195,0.9)'; ctx.shadowBlur = 5;
    const labelDy = lm.id === 'port' ? 30 : lm.id === 'volcano' ? -22 : -16;
    ctx.fillText(lm.name, lx, ly + labelDy);
    ctx.shadowBlur = 0;
  }
  const { player } = state;
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#20303c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px(player.x), py(player.y), 8, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e2603f';
  ctx.beginPath(); ctx.arc(px(player.x), py(player.y), 3.6, 0, 7); ctx.fill();
  ctx.font = '800 13px system-ui, sans-serif'; ctx.fillStyle = '#43301c';
  ctx.fillText('YOU', px(player.x), py(player.y) + 24);
  // Compass rose.
  const rx = x + w - 74, ry = y + 84;
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(rx, ry, 30, 0, 7); ctx.stroke();
  ctx.fillStyle = '#e2603f';
  ctx.beginPath(); ctx.moveTo(rx, ry - 28); ctx.lineTo(rx + 7, ry); ctx.lineTo(rx - 7, ry); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3d22';
  ctx.beginPath(); ctx.moveTo(rx, ry + 28); ctx.lineTo(rx + 7, ry); ctx.lineTo(rx - 7, ry); ctx.closePath(); ctx.fill();
  ctx.font = '900 15px Georgia, serif';
  ctx.fillText('N', rx, ry - 38);
  ctx.font = '700 14px system-ui, sans-serif'; ctx.fillStyle = '#5a3d22';
  ctx.fillText('M / Esc — close map', 640, y + h - 10);
}
