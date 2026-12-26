// The island of Aurelia: one hand-shaped landmass holding five biomes —
// snowpeak west, pinewood north, meadow heartland, ember desert east and
// a southern port — joined by a road network the quest route follows.
import { WORLD_W, WORLD_H } from './config.js';

export function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
function smoothNoise(x, y, s) {
  const xi = Math.floor(x / s), yi = Math.floor(y / s);
  const xf = x / s - xi, yf = y / s - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const dist = (x, y, cx, cy) => Math.hypot(x - cx, y - cy);

// Landmarks double as quest stops, map pins and discovery rewards.
export const LANDMARKS = [
  { id: 'port',    name: 'Lantern Port',    x: 52, y: 64, icon: '⚓', blurb: 'Fishing boats and the ferry bell' },
  { id: 'market',  name: 'Brass Market',    x: 56, y: 55, icon: '⛺', blurb: 'Stalls, spice and gossip' },
  { id: 'castle',  name: 'Aurelia Castle',  x: 47, y: 40, icon: '♜', blurb: 'Seat of the island warden' },
  { id: 'windmill',name: 'Millbrook Mill',  x: 38, y: 50, icon: '✿', blurb: 'Flour for the whole heartland' },
  { id: 'grove',   name: 'Elder Pine Grove',x: 30, y: 22, icon: '♣', blurb: 'Trees older than the port' },
  { id: 'peak',    name: 'Frostspire Peak', x: 14, y: 18, icon: '▲', blurb: 'Snow that never melts' },
  { id: 'lake',    name: 'Mirror Lake',     x: 66, y: 34, icon: '≈', blurb: 'Still water, silver fish' },
  { id: 'oasis',   name: 'Ember Oasis',     x: 88, y: 44, icon: '☀', blurb: 'Palms around a spring' },
  { id: 'pyramid', name: 'Sunstep Pyramid', x: 96, y: 26, icon: '△', blurb: 'Steps to the old sun shrine' },
  { id: 'volcano', name: 'Cindercone',      x: 92, y: 62, icon: '♨', blurb: 'Warm rocks, warmer temper' },
  { id: 'light',   name: 'Gullwing Light',  x: 40, y: 70, icon: '✦', blurb: 'Guides the night ferries' },
  { id: 'falls',   name: 'Ribbon Falls',    x: 24, y: 36, icon: '≋', blurb: 'The river leaps here' },
];

// Road polylines in tile space; tiles near a segment become path.
export const ROADS = [
  [[52, 64], [54, 58], [56, 55], [52, 47], [47, 40]],
  [[47, 40], [42, 45], [38, 50], [44, 57], [52, 64]],
  [[47, 40], [38, 32], [30, 22], [20, 19], [14, 18]],
  [[56, 55], [62, 46], [66, 38], [66, 34]],
  [[66, 38], [76, 42], [88, 44], [92, 36], [96, 26]],
  [[88, 44], [90, 54], [92, 62]],
  [[52, 64], [46, 68], [40, 70]],
  [[38, 50], [31, 43], [24, 36]],
];
function roadDistance(x, y) {
  let best = 1e9;
  for (const line of ROADS) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i], [bx, by] = line[i + 1];
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      best = Math.min(best, dist(x, y, ax + dx * t, ay + dy * t));
    }
  }
  return best;
}

// Elevation shapes the silhouette: peaks west, volcano south-east.
export function heightAt(x, y) {
  let h = 0;
  h += Math.max(0, 26 - dist(x, y, 14, 18)) * 0.55;          // Frostspire
  h += Math.max(0, 15 - dist(x, y, 92, 62)) * 0.7;           // Cindercone
  h += Math.max(0, 10 - dist(x, y, 47, 40)) * 0.35;          // castle hill
  h += smoothNoise(x, y, 9) * 2.2;
  if (y > 68) h -= (y - 68) * 0.8;                            // shore falls away
  return h;
}

export function biomeAt(x, y) {
  if (x < 1 || y < 1 || x >= WORLD_W - 1 || y >= WORLD_H - 1) return 'deep';
  const n = smoothNoise(x, y, 7);
  const shore = 69 + Math.sin(x * 0.16) * 2.4 + n * 3;
  if (y > shore + 3.2) return 'deep';
  if (y > shore) return 'water';
  if (dist(x, y, 66, 34) < 5.2 + n * 1.6) return 'water';    // Mirror Lake
  if (dist(x, y, 88, 44) < 2.6) return 'water';               // oasis spring
  const river = Math.abs(x - (30 + Math.sin(y * 0.22) * 3.4));
  if (y > 30 && y < 69 && river < 1.15) return 'water';       // Millbrook river
  if (dist(x, y, 92, 62) < 3.4) return hash2(x, y) > 0.45 ? 'lava' : 'ash';
  if (dist(x, y, 92, 62) < 8.5) return 'ash';
  const h = heightAt(x, y);
  if (h > 9.5) return 'snow';
  if (h > 6.2) return 'rock';
  if (roadDistance(x, y) < 1.05 && h < 6) {
    return dist(x, y, 54, 60) < 6 ? 'plaza' : 'path';
  }
  if (y > shore - 2.2) return 'sand';
  // Golden wheat fields ring the mill and the heartland road.
  if ((dist(x, y, 36, 54) < 4.1 || dist(x, y, 44, 47) < 3.1 || dist(x, y, 60, 49) < 3.4)
      && roadDistance(x, y) > 1.4) return 'wheat';
  if (x > 74 + n * 6) return hash2(x >> 1, y >> 1) > 0.5 ? 'desert' : 'dune';
  if (x < 26 && y < 34) return h > 3.4 ? 'pine' : 'forest';
  if (y < 30) return n > 0.42 ? 'forest' : 'pine';
  if (dist(x, y, 52, 58) < 9) return 'meadow';
  return n > 0.55 ? 'meadow' : 'grass';
}
export const isWater = (b) => b === 'water' || b === 'deep' || b === 'lava';

// ---- placed objects -------------------------------------------------------
const OBJECTS = [];
function add(kind, x, y, extra = {}) {
  OBJECTS.push({ kind, x, y, seed: hash2(x * 3 + 7, y * 5 + 1), ...extra });
}
// Town: two streets of houses around the port plaza.
const HOUSE_SPOTS = [
  [48, 60, '#e2603f'], [50, 58, '#1f7a8c'], [58, 59, '#f2b63c'], [60, 61, '#7a4f9d'],
  [49, 63, '#3e9b4f'], [57, 63, '#e2603f'], [61, 57, '#1f7a8c'], [46, 58, '#f2b63c'],
  [54, 52, '#e2603f'], [58, 53, '#3e9b4f'], [51, 54, '#7a4f9d'], [63, 63, '#f2b63c'],
  // Castle village + market row so the cover frame reads as a lived-in town.
  [43, 44, '#7a4f9d'], [51, 44, '#e2603f'], [44, 37, '#1f7a8c'], [50, 37, '#f2b63c'],
  [53, 57, '#e2607a'], [59, 51, '#1f7a8c'], [62, 54, '#e2603f'], [47, 55, '#3e9b4f'],
  [36, 47, '#f2b63c'], [40, 53, '#e2603f'], [64, 59, '#7a4f9d'], [45, 62, '#1f7a8c'],
  // Third row infill: a proper harbour town, not scattered cottages.
  [47, 57, '#e2607a'], [50, 61, '#7a4f9d'], [55, 61, '#1f7a8c'], [59, 64, '#3e9b4f'],
  [62, 58, '#e2603f'], [65, 61, '#f2b63c'], [49, 52, '#1f7a8c'], [57, 50, '#e2607a'],
  [61, 51, '#f2b63c'], [45, 48, '#3e9b4f'], [52, 42, '#1f7a8c'], [42, 41, '#e2603f'],
  [66, 55, '#3e9b4f'], [44, 65, '#7a4f9d'], [68, 62, '#e2607a'],
];
for (const [x, y, roof] of HOUSE_SPOTS) add('house', x, y, { roof });
add('castle', 47, 40); add('lighthouse', 40, 70); add('windmill', 38, 50);
add('pyramid', 96, 26); add('volcano', 92, 62); add('falls', 24, 36);
add('tent', 55, 56, { roof: '#e2603f' }); add('tent', 57, 54, { roof: '#1f7a8c' });
add('tent', 87, 42, { roof: '#f2b63c' }); add('tent', 89, 46, { roof: '#e2603f' });
// Market stalls, harbour clutter, lamps and signposts dress the roads.
for (const [x, y, roof] of [[54, 56, '#e2603f'], [58, 56, '#f2b63c'], [55, 53, '#1f7a8c'],
    [60, 53, '#e2607a'], [52, 59, '#3e9b4f'], [87, 45, '#7a4f9d'],
    [53, 55, '#f2b63c'], [57, 57, '#e2607a'], [59, 55, '#3e9b4f'], [51, 57, '#7a4f9d'],
    [56, 51, '#e2603f'], [63, 56, '#1f7a8c'], [50, 64, '#e2607a']]) add('stall', x, y, { roof });
// Festival dressing over the market square and the port road.
for (const [x, y] of [[55, 55], [57, 54], [54, 58], [59, 57], [52, 61], [48, 46], [50, 44]]) add('bunting', x, y);
add('arch', 53, 60); add('arch', 49, 44);
for (const [x, y] of [[54, 62], [56, 63], [58, 60], [53, 63], [60, 60], [49, 59], [64, 57]]) add('lamp', x, y);
for (const [x, y] of [[50, 66], [54, 65], [57, 61], [49, 57], [62, 62], [45, 41], [49, 42]]) add('crate', x, y);
for (const [x, y] of [[51, 65], [56, 60], [53, 54], [48, 45], [59, 58]]) add('barrel', x, y);
for (const [x, y] of [[52, 62], [55, 55], [50, 46], [47, 43], [54, 50], [44, 50], [60, 57], [48, 60]]) add('lamp', x, y);
for (const [x, y] of [[53, 58], [49, 48], [41, 47], [63, 45]]) add('signpost', x, y);
add('fountain', 56, 58); add('statue', 47, 43);
for (const [x, y] of [[42, 52], [43, 53], [44, 54], [58, 47], [59, 48], [60, 49]]) add('fence', x, y);
for (const [x, y] of [[46, 52], [49, 50], [57, 49], [61, 56], [43, 58], [52, 44]]) add('bush', x, y);
// Orchard rows and avenue trees frame the heartland roads.
for (const [x, y] of [[42, 49], [44, 51], [46, 53], [58, 45], [60, 47], [62, 49],
    [50, 49], [53, 46], [45, 45], [64, 52], [40, 56], [66, 57]]) add('tree', x, y);
for (const [x, y] of [[34, 40], [36, 38], [57, 42], [70, 40], [74, 44]]) add('pine', x, y);
add('boat', 49, 72); add('boat', 56, 73); add('boat', 63, 71);
add('dock', 52, 69); add('dock', 53, 70); add('dock', 52, 71);
add('bridge', 30, 50); add('bridge', 31, 50); add('bridge', 29, 50);
add('shrine', 14, 18); add('shrine', 66, 31); add('campfire', 30, 24);
add('campfire', 88, 47); add('campfire', 47, 44);
// Scattered nature, density by biome.
for (let y = 2; y < WORLD_H - 2; y++) {
  for (let x = 2; x < WORLD_W - 2; x++) {
    const b = biomeAt(x, y), r = hash2(x, y);
    if (b === 'forest' && r > 0.3) add(r > 0.78 ? 'pine' : 'tree', x, y);
    else if (b === 'pine' && r > 0.28) add('pine', x, y);
    else if (b === 'grass' && r > 0.72) add(r > 0.93 ? 'pine' : 'tree', x, y);
    else if (b === 'meadow' && r > 0.74) add('tree', x, y);
    else if (b === 'snow' && r > 0.8) add('snowpine', x, y);
    else if (b === 'rock' && r > 0.66) add('rock', x, y);
    else if ((b === 'desert' || b === 'dune') && r > 0.86) add(r > 0.95 ? 'rock' : 'cactus', x, y);
    else if (b === 'sand' && r > 0.9) add('palm', x, y);
    else if (b === 'ash' && r > 0.74) add('rock', x, y);
    else if (b === 'wheat' && r > 0.55) add('wheat', x, y);
    if ((b === 'meadow' || b === 'grass') && hash2(x + 40, y) > 0.62) add('flowers', x, y);
    if ((b === 'grass' || b === 'meadow' || b === 'forest') && hash2(x + 80, y + 3) > 0.86) add('bush', x, y);
  }
}
for (const [x, y] of [[86, 43], [90, 43], [87, 46], [90, 46], [85, 45]]) add('palm', x, y);
export const WORLD_OBJECTS = OBJECTS;

// Star shards reward leaving the road.
export const SHARD_SPOTS = [
  [14, 15], [24, 33], [30, 20], [40, 68], [47, 37], [66, 29],
  [76, 42], [88, 41], [96, 23], [92, 58], [38, 47], [58, 66],
];

// Delivery chain: each stop names the next, so the route crosses the island.
export const QUESTS = [
  { from: 'port',    to: 'market',   item: 'a crate of lantern oil', reward: 20 },
  { from: 'market',  to: 'castle',   item: 'the spice parcel', reward: 30 },
  { from: 'castle',  to: 'grove',    item: 'a sealed letter', reward: 45 },
  { from: 'grove',   to: 'peak',     item: 'warm shrine socks', reward: 60 },
  { from: 'peak',    to: 'lake',     item: 'a vial of meltwater', reward: 70 },
  { from: 'lake',    to: 'oasis',    item: 'silver fish on ice', reward: 85 },
  { from: 'oasis',   to: 'pyramid',  item: 'an offering of dates', reward: 100 },
  { from: 'pyramid', to: 'light',    item: 'the sun blessing', reward: 150 },
];
export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

export const NPC_DEFS = [
  { name: 'Mara the ferryman', home: [52, 66], coat: '#1f7a8c', line: 'Ferry bell rings at dusk, friend.' },
  { name: 'Tobin the baker', home: [55, 57], coat: '#e2603f', line: 'Fresh rolls! The mill keeps us fed.' },
  { name: 'Warden Sella', home: [47, 43], coat: '#7a4f9d', line: 'Keep to the road after dark.' },
  { name: 'Old Fen', home: [30, 24], coat: '#3e7a3e', line: 'The elder pines hum when rain is near.' },
  { name: 'Zia of the oasis', home: [88, 46], coat: '#f2b63c', line: 'Drink deep. The desert is honest.' },
  { name: 'Pip the fisher', home: [64, 37], coat: '#2e6fb7', line: 'Mirror Lake fish bite at dawn.' },
  // Market-day crowd so the square reads alive in every frame.
  { name: 'Saffron seller', home: [56, 56], coat: '#e2607a', line: 'Saffron, cinnamon, star anise!' },
  { name: 'Brass tinker', home: [58, 55], coat: '#f2b63c', line: 'Bells mended while you wait.' },
  { name: 'Net mender', home: [51, 65], coat: '#3e9b4f', line: 'Tide turns at dusk, courier.' },
  { name: 'Lantern boy', home: [54, 60], coat: '#7a4f9d', line: 'Festival lanterns tonight!' },
  { name: 'Castle guard', home: [48, 43], coat: '#4456a8', line: 'Warden expects your parcel.' },
  { name: 'Orchard auntie', home: [59, 59], coat: '#e2603f', line: 'Apples for the road, dear?' },
];
export const ANIMAL_DEFS = [
  { kind: 'deer', home: [34, 30] }, { kind: 'deer', home: [58, 44] },
  { kind: 'rabbit', home: [50, 52] }, { kind: 'rabbit', home: [70, 48] },
  { kind: 'goat', home: [20, 24] }, { kind: 'camel', home: [84, 50] },
  { kind: 'fox', home: [42, 34] }, { kind: 'deer', home: [44, 58] },
];
