export const GRID_COLS = 8;
export const GRID_ROWS = 6;
export const MAX_CYCLES = 12;
export const TARGET_PRESTIGE = 100;
export const BASE_AP = 4;

// 4 non-overlapping 2x2 Brass Capstans placed at vertex intersections (cx, cy)
// Each rotates the 4 tiles: (cx,cy), (cx+1,cy), (cx+1,cy+1), (cx,cy+1)
export const CAPSTANS = [
  { id: 'west', name: 'West Brass Capstan', cx: 1, cy: 1 },
  { id: 'center', name: 'Grand Central Capstan', cx: 3, cy: 2 },
  { id: 'east', name: 'East Brass Capstan', cx: 5, cy: 1 },
  { id: 'south', name: 'South Conservatory Capstan', cx: 3, cy: 4 },
];

// Interactive floor switches linked to each Brass Capstan (activated with the E key)
export const CAPSTAN_SWITCHES = [
  { id: 'sw_west', capstanId: 'west', name: 'West Capstan Switch', x: 0, y: 1 },
  { id: 'sw_center', capstanId: 'center', name: 'Central Capstan Switch', x: 2, y: 3 },
  { id: 'sw_east', capstanId: 'east', name: 'East Capstan Switch', x: 7, y: 1 },
  { id: 'sw_south', capstanId: 'south', name: 'South Capstan Switch', x: 2, y: 5 },
];

// Cistern fountain tiles that permanently supply water
export const CISTERNS = [
  { x: 0, y: 2 },
  { x: 7, y: 2 },
];

// Brass Mooring Plinths where Heavy Barges are delivered for Exhibition Prestige
export const MOORING_PLINTHS = [
  { x: 1, y: 4 },
  { x: 6, y: 4 },
];

export const WEATHER_SCHEDULE = [
  { id: 'morning', name: 'Morning Sun', icon: '🌤', sunStrength: 1, frost: false, desc: 'Gentle angled sunbeams warm the glasshouse.' },
  { id: 'noon', name: 'High Noon', icon: '☀', sunStrength: 2, frost: false, desc: 'Intense golden rays energize Sun-Orchids.' },
  { id: 'dusk', name: 'Amber Dusk', icon: '🌇', sunStrength: 1, frost: false, desc: 'Soft twilight; ideal for Moon-Ferns and mist.' },
  { id: 'frost', name: 'Frost Night', icon: '❄', sunStrength: 0, frost: true, desc: 'No sun! Outer panes chill unless warmed.' },
];

export const CURRENT_SCHEDULE = [
  { id: 'east', name: 'Eastward', icon: '→', dx: 1, dy: 0, rows: [1, 4], cols: null },
  { id: 'south', name: 'Southward', icon: '↓', dx: 0, dy: 1, rows: null, cols: [2, 5] },
  { id: 'west', name: 'Westward', icon: '←', dx: -1, dy: 0, rows: [1, 4], cols: null },
  { id: 'north', name: 'Northward', icon: '↑', dx: 0, dy: -1, rows: null, cols: [2, 5] },
];

export const PLANTS = {
  sun_orchid: {
    id: 'sun_orchid',
    name: 'Sun-Orchid',
    latin: 'Helios orchidacea',
    icon: '🌺',
    costDew: 2,
    maxGrowth: 2,
    needsSun: true,
    needsShade: false,
    needsWater: true,
    harvestPrestige: 14,
    harvestDew: 2,
    bloomPassivePrestige: 4,
    color: '#ff9d47',
    accent: '#ffe27a',
    desc: 'Thrives in Sunbeam + Moisture. Blooms for +14 Prestige & +2 Dew.',
  },
  moon_fern: {
    id: 'moon_fern',
    name: 'Moon-Fern',
    latin: 'Selene filix',
    icon: '🌿',
    costDew: 2,
    maxGrowth: 2,
    needsSun: false,
    needsShade: true,
    needsWater: true,
    harvestPrestige: 10,
    harvestDew: 3,
    purifiesBlight: true,
    color: '#46d1a4',
    accent: '#a7ffeb',
    desc: 'Loves Shade + Moisture. Purifies adjacent Blight and yields +3 Dew on harvest.',
  },
  cinder_lotus: {
    id: 'cinder_lotus',
    name: 'Cinder-Lotus',
    latin: 'Pyro nelumbo',
    icon: '🪷',
    costDew: 3,
    maxGrowth: 2,
    needsSun: false,
    needsShade: false,
    needsWater: true,
    radiatesWarmth: true,
    harvestPrestige: 16,
    harvestDew: 1,
    color: '#ff6454',
    accent: '#ffb570',
    desc: 'Radiates Warmth to adjacent beds, shielding against Frost Night.',
  },
  clock_pitcher: {
    id: 'clock_pitcher',
    name: 'Clockwork Pitcher',
    latin: 'Nepenthes mechanica',
    icon: '🪴',
    costDew: 3,
    maxGrowth: 2,
    needsSun: false,
    needsShade: false,
    needsWater: false,
    eatsBlight: true,
    harvestPrestige: 12,
    harvestBrass: 2,
    color: '#c978d4',
    accent: '#f2c166',
    desc: 'Devours Blight on its bed & neighbors, converting each into +3 Prestige & +1 Brass.',
  },
  crystal_moss: {
    id: 'crystal_moss',
    name: 'Crystal Moss',
    latin: 'Bryum vitreum',
    icon: '🫧',
    costDew: 1,
    maxGrowth: 1,
    needsSun: false,
    needsShade: false,
    needsWater: false,
    spreadsMoisture: true,
    harvestPrestige: 5,
    harvestDew: 2,
    color: '#5ec9f0',
    accent: '#c2f2ff',
    desc: 'Retains condensation and hydrates orthogonal neighbor beds.',
  },
};

export const TOOLS = {
  inspect: {
    id: 'inspect',
    name: 'Inspect / Spin',
    icon: '🔍',
    costText: 'Click Capstan',
    desc: 'Inspect beds or click a Brass Capstan hub to rotate its 2×2 turntable.',
  },
  pipe_straight: {
    id: 'pipe_straight',
    name: 'Brass Aqueduct',
    icon: '═',
    costBrass: 1,
    costText: '1 Brass',
    desc: 'Channels Cistern water across beds. Click placed pipe to rotate.',
  },
  pipe_elbow: {
    id: 'pipe_elbow',
    name: 'Elbow Conduit',
    icon: '╚',
    costBrass: 1,
    costText: '1 Brass',
    desc: '90° brass pipe bend. Spin Capstans or click to redirect water.',
  },
  steam_lantern: {
    id: 'steam_lantern',
    name: 'Steam Lantern',
    icon: '🏮',
    costBrass: 2,
    costText: '2 Brass',
    desc: 'Warms its bed & 4 orthogonal neighbors against Frost Night.',
  },
  flora_capstan: {
    id: 'flora_capstan',
    name: 'Flora Ratchet',
    icon: '☸',
    costBrass: 2,
    costText: '2 Brass / 1 Turn',
    desc: 'Pressed-flora ratchet winch. Click placed machine to reel in an aligned Heavy Barge 1 tile.',
  },
  mist_purge: {
    id: 'mist_purge',
    name: 'Steam Purge',
    icon: '💨',
    costAP: 1,
    costText: '1 Turn',
    desc: 'Clears Blight Spores from a bed and refreshes soil moisture.',
  },
};

export const PRISM_POSITIONS = [
  { label: 'Left', cols: [0, 1] },
  { label: 'Center', cols: [1, 2] },
  { label: 'Right', cols: [2, 3] },
];
