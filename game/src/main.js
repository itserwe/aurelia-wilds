// Aurelia Wilds — an open-world courier adventure. Cross one island of
// five biomes on foot or by rover, follow the quest route from Lantern Port
// to the sun shrine, discover twelve landmarks and gather star shards.
import { biomeAt, heightAt, isWater, LANDMARKS, QUESTS, landmarkById, SHARD_SPOTS, NPC_DEFS, ANIMAL_DEFS } from './world.js';
import { drawSky, drawTiles, drawAtmosphere, drawObjects, drawPerson, drawRover, drawAnimal, drawBeacon, drawLandmarkLabels, drawRouteDots, drawShard, project } from './render.js';
import { drawHud, drawWorldMap } from './hud.js';
import { initInput, moveVector, wasPressed, sprinting, mouse } from './input.js';
import { ensureAudio, sfx, updateMusic } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  player: { x: 52, y: 62, vx: 0, vy: -1, dir: 1, walk: 0, hp: 100, stamina: 100, riding: false, moving: false },
  rover: { x: 50.4, y: 63.4, dir: 1 },
  cam: { x: 52, y: 62, zoom: 1 },
  questIndex: 0, carrying: false, coins: 35, shards: 0,
  found: new Set(['port']), discovered: 1,
  day: 1, dayFrac: 0.3, weather: 'Clear', region: 'Lantern Port',
  banner: null, toast: null, mapOpen: false, lamp: false,
  shardTaken: new Set(),
};
const npcs = NPC_DEFS.map((d, i) => ({ ...d, x: d.home[0], y: d.home[1], tx: d.home[0], ty: d.home[1], walk: i * 2, dir: 1, wait: i }));
const animals = ANIMAL_DEFS.map((d, i) => ({ ...d, x: d.home[0], y: d.home[1], tx: d.home[0], ty: d.home[1], walk: i * 3, dir: 1, wait: i * 0.7 }));
const birds = Array.from({ length: 9 }, (_, i) => ({ x: 20 + i * 9, y: 18 + (i % 4) * 9, phase: i * 1.7 }));
const motes = Array.from({ length: 46 }, (_, i) => ({ a: i * 2.39, r: 3 + (i % 9), h: (i % 7) / 7 }));

function quest() { return QUESTS[state.questIndex] || null; }
function questFrom() { const q = quest(); return q ? landmarkById(q.from) : null; }
function questTo() { const q = quest(); return q ? landmarkById(q.to) : null; }
function target() { return state.carrying ? questTo() : questFrom(); }
function banner(title, sub, secs = 4.2) { state.banner = { title, sub, until: now + secs }; }
function toast(text, secs = 3.4) { state.toast = { text, until: now + secs }; }

let now = 0;
function applyShotPreset() {
  const p = state.player;
  if (shot === 'cover') {
    // Golden-hour hero frame: castle, market, wheat fields, river and sea
    // in one shot, hero on the rover mid-route.
    p.x = 49; p.y = 59; p.riding = true; p.dir = 1;
    state.rover.x = p.x; state.rover.y = p.y;
    state.cam.zoom = 0.6;
    state.questIndex = 1; state.carrying = true;
    state.coins = 128; state.shards = 3;
    state.found = new Set(['port', 'market', 'castle', 'windmill']);
    state.discovered = 4; state.dayFrac = 0.7; state.weather = 'Warm breeze';
    banner('Aurelia Wilds', 'One island · five biomes · a road worth crossing', 999);
  } else if (shot === 'town') {
    p.x = 53; p.y = 61; state.cam.zoom = 1.02;
    state.questIndex = 0; state.carrying = true; state.coins = 55;
    state.dayFrac = 0.42;
    banner('Lantern Port', 'Boats, brass bells and the start of the courier’s road', 999);
  } else if (shot === 'snow') {
    p.x = 18; p.y = 30; state.cam.zoom = 0.72;
    state.questIndex = 3; state.carrying = true;
    state.coins = 210; state.shards = 5;
    state.found = new Set(['port', 'market', 'castle', 'grove', 'falls', 'windmill']);
    state.discovered = 6; state.dayFrac = 0.62;
    banner('Frostspire Approach', 'Pinewood gives way to snow above Ribbon Falls', 999);
  } else if (shot === 'desert') {
    p.x = 92; p.y = 44; p.riding = true;
    state.rover.x = p.x; state.rover.y = p.y;
    state.cam.zoom = 0.55;
    state.questIndex = 6; state.carrying = true;
    state.coins = 340; state.shards = 8;
    state.found = new Set(LANDMARKS.slice(0, 9).map((l) => l.id));
    state.discovered = 9; state.dayFrac = 0.68; state.weather = 'Warm breeze';
    banner('Ember Oasis', 'Palms, spring water and the Sunstep Pyramid beyond', 999);
  } else if (shot === 'map') {
    p.x = 54; p.y = 57; state.mapOpen = true;
    state.questIndex = 4; state.carrying = true;
    state.coins = 265; state.shards = 6; state.discovered = 7;
    state.found = new Set(['port', 'market', 'castle', 'grove', 'peak', 'lake', 'windmill']);
  } else {
    banner('Aurelia Wilds', 'Collect the lantern oil at Lantern Port — follow the gold beacon', 6);
  }
  state.cam.x = p.x; state.cam.y = p.y;
  updateRegion();
}
function updateRegion() {
  let best = null, bd = 1e9;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(lm.x - state.player.x, lm.y - state.player.y);
    if (d < bd) { bd = d; best = lm; }
  }
  const b = biomeAt(Math.round(state.player.x), Math.round(state.player.y));
  const wild = { forest: 'Elder Pinewood', pine: 'Pinewood Slopes', snow: 'Frostspire Snows', desert: 'Ember Desert', dune: 'Ember Dunes', ash: 'Cinder Flats', sand: 'Gullwing Shore', meadow: 'Heartland Meadows', grass: 'Heartland Meadows', water: 'The Shallows' };
  state.region = bd < 7 ? best.name : (wild[b] || 'Aurelia Wilds');
}

function walkable(x, y) {
  const b = biomeAt(Math.round(x), Math.round(y));
  if (!isWater(b)) return true;
  // Docks and the Millbrook bridge carry you over water.
  if (Math.abs(x - 30) < 1.8 && Math.abs(y - 50) < 1.2) return true;
  if (Math.abs(x - 52) < 1.2 && y > 67 && y < 72) return true;
  return false;
}
function tryMove(ent, dx, dy) {
  if (walkable(ent.x + dx, ent.y)) ent.x += dx;
  if (walkable(ent.x, ent.y + dy)) ent.y += dy;
}

function interact() {
  const p = state.player;
  const q = quest();
  if (q) {
    const dest = target();
    if (Math.hypot(dest.x - p.x, dest.y - p.y) < 3.2) {
      if (!state.carrying) {
        state.carrying = true;
        toast(`Collected ${q.item} — now to ${questTo().name}!`);
        sfx.pickup();
      } else {
        state.carrying = false;
        state.coins += q.reward;
        state.questIndex++;
        sfx.deliver();
        if (quest()) {
          banner('Delivery complete!', `+◉ ${q.reward} · next: ${quest().item} from ${questFrom().name}`, 4.6);
        } else {
          banner('The Courier’s Road is complete!', 'Every landmark reached — Aurelia is yours to roam', 7);
        }
      }
      return;
    }
  }
  for (const npc of npcs) {
    if (Math.hypot(npc.x - p.x, npc.y - p.y) < 2.4) {
      toast(`${npc.name}: “${npc.line}”`, 4.4);
      return;
    }
  }
  toast('Nothing to do here — follow the gold beacon.');
}

let stepTimer = 0;
function update(dt) {
  now += dt;
  const p = state.player;
  if (wasPressed('m') || wasPressed('escape')) state.mapOpen = !state.mapOpen;
  if (wasPressed('n')) { state.dayFrac = state.dayFrac > 0.7 ? 0.28 : 0.86; toast(state.dayFrac > 0.7 ? 'Night falls over Aurelia…' : 'Dawn breaks over Aurelia.'); }
  if (wasPressed('l')) { state.lamp = !state.lamp; toast(state.lamp ? 'Lamp lit.' : 'Lamp doused.'); }
  if (wasPressed('q')) { p.hp = Math.min(100, p.hp + 18); toast('You eat a orchard apple. ♥ +18'); sfx.pickup(); }
  if (wasPressed('f')) {
    if (p.riding) {
      p.riding = false;
      state.rover.x = p.x; state.rover.y = p.y;
      p.x += 0.9;
      toast('You park the rover and continue on foot.');
    } else if (Math.hypot(state.rover.x - p.x, state.rover.y - p.y) < 3) {
      p.riding = true;
      sfx.engine();
      toast('Rover started — hold Shift to boost across the island!');
    } else {
      toast('The rover is parked nearby — walk to it and press F.');
    }
  }
  if (wasPressed('e')) interact();
  if (wasPressed('+') || wasPressed('=')) state.cam.zoom = Math.min(1.5, state.cam.zoom * 1.12);
  if (wasPressed('-')) state.cam.zoom = Math.max(0.45, state.cam.zoom / 1.12);

  const mv = state.mapOpen ? null : moveVector();
  p.moving = !!mv;
  if (mv) {
    const b = biomeAt(Math.round(p.x), Math.round(p.y));
    let speed = p.riding ? 10.5 : 5.4;
    if (sprinting() && p.stamina > 1) {
      speed *= p.riding ? 1.45 : 1.6;
      p.stamina = Math.max(0, p.stamina - dt * (p.riding ? 7 : 17));
    } else {
      p.stamina = Math.min(100, p.stamina + dt * 11);
    }
    if (b === 'sand' || b === 'desert' || b === 'dune' || b === 'snow') speed *= 0.82;
    if (b === 'path' || b === 'plaza' || b === 'bridge') speed *= 1.18;
    const climb = heightAt(p.x + mv.x, p.y + mv.y) - heightAt(p.x, p.y);
    if (climb > 0.4) speed *= 0.72;
    p.vx = mv.x; p.vy = mv.y;
    if (mv.screenX) p.dir = mv.screenX;
    else if (Math.abs(mv.x - mv.y) > 0.2) p.dir = mv.x - mv.y > 0 ? 1 : -1;
    tryMove(p, mv.x * speed * dt, mv.y * speed * dt);
    p.walk += dt * (p.riding ? 4 : speed * 2.1);
    if (p.riding) { state.rover.x = p.x; state.rover.y = p.y; state.rover.dir = p.dir; }
    stepTimer -= dt;
    if (stepTimer <= 0 && !p.riding) { sfx.step(); stepTimer = sprinting() ? 0.24 : 0.36; }
  } else {
    p.stamina = Math.min(100, p.stamina + dt * 14);
  }

  // Camera glides after the player, leaning a little toward the mouse.
  const lookX = (mouse.x - 640) / 640 * 1.6;
  const lookY = (mouse.y - 360) / 360 * 1.2;
  state.cam.x += (p.x + lookX - state.cam.x) * Math.min(1, dt * 4.5);
  state.cam.y += (p.y + lookY - state.cam.y) * Math.min(1, dt * 4.5);

  for (const npc of npcs) wander(npc, dt, 1.5, 3.4);
  for (const a of animals) wander(a, dt, a.kind === 'rabbit' ? 3.4 : 2.1, 6);
  for (const bird of birds) {
    bird.x += dt * 2.6;
    bird.y += Math.sin(now * 0.7 + bird.phase) * dt * 1.4;
    if (bird.x > 112) { bird.x = -2; bird.y = 12 + Math.random() * 40; }
  }

  // Discovery, shards, region.
  for (const lm of LANDMARKS) {
    if (!state.found.has(lm.id) && Math.hypot(lm.x - p.x, lm.y - p.y) < 4.2) {
      state.found.add(lm.id);
      state.discovered = state.found.size;
      state.coins += 15;
      banner(lm.name, `${lm.blurb} · discovered ${state.discovered}/12 · +◉ 15`, 4.6);
      sfx.discover();
    }
  }
  SHARD_SPOTS.forEach(([x, y], i) => {
    if (!state.shardTaken.has(i) && Math.hypot(x - p.x, y - p.y) < 1.5) {
      state.shardTaken.add(i);
      state.shards++;
      state.coins += 10;
      toast(`◆ Star shard ${state.shards}/12 gathered! +◉ 10`);
      sfx.pickup();
    }
  });
  updateRegion();

  if (!shot) {
    state.dayFrac += dt / 420;
    if (state.dayFrac > 1) { state.dayFrac -= 1; state.day++; }
    const w = Math.sin(now / 95);
    state.weather = w > 0.72 ? 'Light rain' : w > 0.25 ? 'Warm breeze' : 'Clear';
  }
  updateMusic();
}
function wander(ent, dt, speed, radius) {
  const d = Math.hypot(ent.tx - ent.x, ent.ty - ent.y);
  if (d < 0.25) {
    ent.wait -= dt;
    if (ent.wait <= 0) {
      ent.tx = ent.home[0] + (Math.random() - 0.5) * radius * 2;
      ent.ty = ent.home[1] + (Math.random() - 0.5) * radius * 2;
      ent.wait = 1 + Math.random() * 3;
    }
    return;
  }
  const vx = (ent.tx - ent.x) / d, vy = (ent.ty - ent.y) / d;
  ent.dir = vx - vy >= 0 ? 1 : -1;
  ent.walk += dt * speed * 2.4;
  tryMove(ent, vx * speed * dt, vy * speed * dt);
}

function draw() {
  const cam = state.cam;
  const p = state.player;
  drawSky(ctx, now, state.dayFrac);
  drawTiles(ctx, cam, now);
  drawAtmosphere(ctx, now, state.dayFrac);
  const dest = target();
  if (dest) drawRouteDots(ctx, cam, p, dest, now);
  SHARD_SPOTS.forEach(([x, y], i) => {
    if (!state.shardTaken.has(i)) drawShard(ctx, cam, x, y, now);
  });

  const entities = [];
  for (const npc of npcs) {
    entities.push({
      x: npc.x, y: npc.y,
      draw: (c, cm, t) => {
        const [sx, sy] = project(cm, npc.x, npc.y, Math.min(10, heightAt(npc.x, npc.y)));
        drawPerson(c, sx, sy, cm.zoom, { coat: npc.coat, walk: npc.walk, dir: npc.dir, hat: '#f2b63c' });
        if (Math.hypot(npc.x - p.x, npc.y - p.y) < 6) {
          c.font = '700 12px system-ui, sans-serif'; c.textAlign = 'center';
          const w = c.measureText(npc.name).width + 14;
          c.fillStyle = 'rgba(24,38,48,0.72)';
          c.beginPath(); c.roundRect(sx - w / 2, sy - 86 * cm.zoom, w, 20, 7); c.fill();
          c.fillStyle = '#f3e5c3';
          c.fillText(npc.name, sx, sy - 86 * cm.zoom + 14);
        }
      },
    });
  }
  for (const a of animals) {
    entities.push({
      x: a.x, y: a.y,
      draw: (c, cm) => {
        const [sx, sy] = project(cm, a.x, a.y, Math.min(10, heightAt(a.x, a.y)));
        drawAnimal(c, sx, sy, cm.zoom, a.kind, a.walk, a.dir);
      },
    });
  }
  if (!p.riding) {
    entities.push({
      x: state.rover.x, y: state.rover.y,
      draw: (c, cm, t) => {
        const [sx, sy] = project(cm, state.rover.x, state.rover.y, Math.min(10, heightAt(state.rover.x, state.rover.y)));
        drawRover(c, sx, sy, cm.zoom, state.rover.dir, t, false);
        if (Math.hypot(state.rover.x - p.x, state.rover.y - p.y) < 5) {
          c.font = '800 13px system-ui, sans-serif'; c.textAlign = 'center';
          c.fillStyle = 'rgba(24,38,48,0.8)';
          c.beginPath(); c.roundRect(sx - 52, sy - 84 * cm.zoom, 104, 22, 8); c.fill();
          c.fillStyle = '#ffd76a';
          c.fillText('F — ride rover', sx, sy - 84 * cm.zoom + 15);
        }
      },
    });
  }
  entities.push({
    x: p.x, y: p.y,
    draw: (c, cm, t) => {
      const [sx, sy] = project(cm, p.x, p.y, Math.min(10, heightAt(p.x, p.y)));
      if (p.riding) {
        drawRover(c, sx, sy, cm.zoom * 1.06, p.dir, t, p.moving);
        drawPerson(c, sx - 2 * cm.zoom, sy - 26 * cm.zoom, cm.zoom * 0.92,
          { coat: '#e2603f', walk: 0, dir: p.dir, hat: '#f2b63c', pack: state.carrying ? '#1f7a8c' : null });
      } else {
        drawPerson(c, sx, sy, cm.zoom * 1.08,
          { coat: '#e2603f', walk: p.moving ? p.walk : 0, dir: p.dir, hat: '#f2b63c', pack: state.carrying ? '#1f7a8c' : '#7a4f9d' });
      }
      // Nameplate keeps the hero readable at any zoom.
      c.font = '800 13px system-ui, sans-serif'; c.textAlign = 'center';
      const label = state.carrying ? 'Wren ◆ carrying' : 'Wren';
      const w = c.measureText(label).width + 16;
      const ly = sy - (p.riding ? 112 : 82) * cm.zoom;
      c.fillStyle = 'rgba(24,38,48,0.78)';
      c.beginPath(); c.roundRect(sx - w / 2, ly, w, 21, 8); c.fill();
      c.strokeStyle = 'rgba(242,182,60,0.85)'; c.lineWidth = 1.3; c.stroke();
      c.fillStyle = '#ffffff';
      c.fillText(label, sx, ly + 15);
    },
  });
  drawObjects(ctx, cam, now, entities);
  drawLandmarkLabels(ctx, cam, dest ? dest.id : null);
  if (dest) {
    const d = Math.round(Math.hypot(dest.x - p.x, dest.y - p.y) * 12);
    drawBeacon(ctx, cam, dest.x, dest.y, now, `${state.carrying ? 'Deliver' : 'Collect'} · ${dest.name} · ${d} m`);
  }

  // Birds and drifting pollen / fireflies.
  ctx.strokeStyle = 'rgba(32,48,60,0.8)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  for (const bird of birds) {
    const [sx, sy] = project(cam, bird.x, bird.y, 9);
    if (sx < 0 || sx > 1280 || sy < 0 || sy > 500) continue;
    const flap = Math.sin(now * 9 + bird.phase) * 5;
    ctx.beginPath();
    ctx.moveTo(sx - 9, sy - flap); ctx.quadraticCurveTo(sx, sy + 3, sx, sy);
    ctx.quadraticCurveTo(sx, sy + 3, sx + 9, sy - flap);
    ctx.stroke();
  }
  const night = state.dayFrac > 0.82 || state.dayFrac < 0.04;
  for (const m of motes) {
    const x = p.x + Math.cos(m.a + now * 0.14) * m.r;
    const y = p.y + Math.sin(m.a * 1.3 + now * 0.11) * m.r;
    const [sx, sy] = project(cam, x, y, 1 + m.h * 2.4);
    ctx.fillStyle = night ? 'rgba(255,240,160,0.9)' : 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(sx, sy + Math.sin(now * 2 + m.a) * 4, night ? 2.4 : 1.7, 0, 7); ctx.fill();
  }
  if (state.weather === 'Light rain') {
    ctx.strokeStyle = 'rgba(190,225,245,0.55)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 90; i++) {
      const rx = (i * 173 + now * 420) % 1280;
      const ry = (i * 97 + now * 640) % 720;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 15); ctx.stroke();
    }
  }
  // Day/night tint + lamp pool + vignette.
  if (night) {
    ctx.fillStyle = 'rgba(16,28,58,0.42)';
    ctx.fillRect(0, 0, 1280, 720);
    const [sx, sy] = project(cam, p.x, p.y, 1);
    const pool = ctx.createRadialGradient(sx, sy - 30, 10, sx, sy - 30, state.lamp ? 300 : 170);
    pool.addColorStop(0, 'rgba(255,214,120,0.34)');
    pool.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, 1280, 720);
  } else if (state.dayFrac > 0.68) {
    ctx.fillStyle = 'rgba(242,140,70,0.16)';
    ctx.fillRect(0, 0, 1280, 720);
  }
  const vig = ctx.createRadialGradient(640, 360, 420, 640, 360, 820);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,20,28,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);

  drawHud(ctx, {
    ...state,
    quest: quest(), questFrom: questFrom(), questTo: questTo(), target: dest,
    discovered: state.found.size,
  }, now);
  if (state.mapOpen) drawWorldMap(ctx, { ...state, target: dest }, now);
}

applyShotPreset();
initInput(canvas, ensureAudio);
let last = performance.now();
function frame(tms) {
  const dt = Math.min(0.05, (tms - last) / 1000);
  last = tms;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
