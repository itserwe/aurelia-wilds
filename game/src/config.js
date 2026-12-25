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

// Saturated storybook palette: turquoise shallows, deep emerald woods and
// warm harvest meadows so every biome reads at a glance in a screenshot.
export const BIOME_COLORS = {
  deep:   ['#0e5a7d', '#12688c', '#0b4f70', '#15739a'],
  water:  ['#1b9bb8', '#23a9c4', '#178dab', '#2cb5cc'],
  sand:   ['#f2ddaa', '#ecd096', '#f7e7ba'],
  grass:  ['#5cab4a', '#52a042', '#67b554', '#4c9840'],
  meadow: ['#7fc453', '#74b84b', '#8ccb5e', '#a8d45e'],
  forest: ['#3d8a42', '#357c3b', '#47954a'],
  pine:   ['#2f7350', '#296747', '#377f59'],
  rock:   ['#9a8f96', '#8a7f8c', '#a89aa2'],
  snow:   ['#eef4f8', '#e2edf4', '#f7fbfd'],
  desert: ['#f0c47e', '#e7b76c', '#f7d28f'],
  dune:   ['#e5ab5e', '#dca04f', '#eebb74'],
  ash:    ['#5c5350', '#524947', '#675d59'],
  lava:   ['#e85d26', '#f4762e', '#d94e1e'],
  path:   ['#d3b586', '#c7a877', '#dec093'],
  plaza:  ['#d2bfa6', '#c4ae94', '#dcc9b2'],
  bridge: ['#a9743f', '#9c6836', '#b57f47'],
  wheat:  ['#e8c65a', '#deb84c', '#f2d06a'],
};

export const CONTROLS_LINE =
  'WASD move · Shift sprint · F rover · E deliver · M map · N night';
