// Aurelia Wilds — shared constants: canvas, tile geometry and the palette
// every biome, landmark and HUD panel is painted from.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 110;
export const WORLD_H = 82;
export const TILE_W = 64;
export const TILE_H = 32;

export const PALETTE = {
  ink: '#20303c',
  parchment: '#f3e5c3',
  parchmentDark: '#d9c08d',
  gold: '#f2b63c',
  goldBright: '#ffd76a',
  teal: '#1f7a8c',
  coral: '#e2603f',
  leaf: '#3e9b4f',
  panel: 'rgba(24,38,48,0.82)',
  panelEdge: 'rgba(243,229,195,0.55)',
};

export const BIOME_COLORS = {
  deep:   ['#14607e', '#176b8a', '#125672'],
  water:  ['#1f87a8', '#2493b5', '#1c7c9c'],
  sand:   ['#eed9a3', '#e6cf92', '#f4e2b2'],
  grass:  ['#69b356', '#5da74c', '#76bd60'],
  meadow: ['#86c65e', '#7ab854', '#93d06a'],
  forest: ['#4c9448', '#438a40', '#57a050'],
  pine:   ['#3d7f57', '#357350', '#478a61'],
  rock:   ['#8d8a94', '#7f7c88', '#9b98a2'],
  snow:   ['#eef4f8', '#e2edf4', '#f7fbfd'],
  desert: ['#eec27c', '#e5b56c', '#f6d08d'],
  dune:   ['#e2a95e', '#d99e52', '#ebba74'],
  ash:    ['#5c5350', '#524947', '#675d59'],
  lava:   ['#e85d26', '#f4762e', '#d94e1e'],
  path:   ['#cbb083', '#c0a274', '#d6ba90'],
  plaza:  ['#c9b8a3', '#bdaa93', '#d4c4ae'],
  bridge: ['#a9743f', '#9c6836', '#b57f47'],
};

export const CONTROLS_LINE =
  'WASD move · Shift sprint · F rover · E deliver · M map · N night';
