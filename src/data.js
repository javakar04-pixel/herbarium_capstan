(() => {
const HC = (globalThis.HC = globalThis.HC || {});

const DIRS = [
  { id: 'up', label: 'North (↑)', short: '↑', dx: 0, dy: -1 },
  { id: 'right', label: 'East (→)', short: '→', dx: 1, dy: 0 },
  { id: 'down', label: 'South (↓)', short: '↓', dx: 0, dy: 1 },
  { id: 'left', label: 'West (←)', short: '←', dx: -1, dy: 0 },
];

// Tile legend:
// W = glass wall, . = wooden walkway, ~ = water canal,
// B = wooden bridge over canal, P = ornamental botanical planter,
// D = docking station (canal endpoint)

const LEVELS = {
  1: {
    id: 1,
    name: 'Training Conservatory',
    subtitle: 'Level 1 · Training Conservatory',
    theme: {
      bgTop: '#163d32',
      bgBottom: '#081713',
      walkway: '#4a3623',
      walkwayTrim: '#694e34',
      canal: '#124e61',
      canalDeep: '#0c3745',
      accent: '#d4a84b',
    },
    layout: [
      'WWWWWWWWWWWW',
      'WP........PW',
      'W~~B~~~~~P.W',
      'W.....B....W',
      'WP....~...PW',
      'W..P~~~~~D.W',
      'W..........W',
      'WWWWWWWWWWWW',
    ],
    playerStart: { x: 2.5, y: 1.5 },
    barges: [
      { id: 'barge_1', name: 'Barge Alpha', x: 2, y: 2, dockX: 9, dockY: 5, color: '#a87432' },
    ],
    capstans: [
      { id: 'cap_a', name: 'North Capstan A', x: 4, y: 1, reach: 4.5, defaultDir: 1 },
      { id: 'cap_b', name: 'South Capstan B', x: 8, y: 4, reach: 4.5, defaultDir: 1 },
    ],
    sentries: [
      { id: 'sen_1', name: 'Walkway Warden', x: 5.5, y: 3.5, axis: 'x', min: 1.5, max: 10.5, dir: 1, speed: 1.45, alertSpeed: 2.3, hearRadius: 3.0 },
    ],
    currents: [
      { name: 'Gentle East Flow', icon: '→', dx: 1, dy: 0, strength: 1, duration: 9 },
      { name: 'Gentle South Flow', icon: '↓', dx: 0, dy: 1, strength: 1, duration: 9 },
      { name: 'Calm Eddy', icon: '◎', dx: 0, dy: 0, strength: 0, duration: 6 },
    ],
    sporeZones: [
      { id: 'sz_1', name: 'West Alcove Drift', minX: 3, minY: 4, maxX: 5, maxY: 4, rate: 1.6 },
    ],
    objectives: [
      'Connect Capstan A to Barge Alpha and pull it East (→) to the cross-canal.',
      'Pull Barge Alpha South (↓) into the lower canal while evading the Sentry.',
      'Connect Capstan B and haul Barge Alpha East (→) into Dock Alpha.',
    ],
  },

  2: {
    id: 2,
    name: 'Spore Drift Conservatory',
    subtitle: 'Level 2 · Spore Drift Conservatory',
    theme: {
      bgTop: '#1d2d3d',
      bgBottom: '#091119',
      walkway: '#3b2e2a',
      walkwayTrim: '#5c463d',
      canal: '#173e57',
      canalDeep: '#0d2638',
      accent: '#e2b254',
    },
    layout: [
      'WWWWWWWWWWWWWW',
      'WP..........PW',
      'W~~B~~~~~~~D.W',
      'W.....B~.....W',
      'WP....~.....PW',
      'W.....~......W',
      'W~~B~~~~~~~D.W',
      'W............W',
      'WWWWWWWWWWWWWW',
    ],
    playerStart: { x: 2.5, y: 1.5 },
    barges: [
      { id: 'barge_1', name: 'Barge I (Upper)', x: 2, y: 2, dockX: 11, dockY: 2, color: '#a87432' },
      { id: 'barge_2', name: 'Barge II (Lower)', x: 2, y: 6, dockX: 11, dockY: 6, color: '#3b8270' },
    ],
    capstans: [
      { id: 'cap_w', name: 'West Capstan', x: 4, y: 1, reach: 4.5, defaultDir: 1 },
      { id: 'cap_c', name: 'Central Hub Capstan', x: 7, y: 4, reach: 4.8, defaultDir: 1 },
      { id: 'cap_e', name: 'East Capstan', x: 10, y: 5, reach: 4.5, defaultDir: 1 },
    ],
    sentries: [
      { id: 'sen_u', name: 'Upper Gallery Sentry', x: 4.5, y: 3.5, axis: 'x', min: 1.5, max: 5.5, dir: 1, speed: 1.75, alertSpeed: 2.75, hearRadius: 3.3 },
      { id: 'sen_e', name: 'East Gallery Sentry', x: 10.5, y: 3.5, axis: 'x', min: 8.5, max: 12.5, dir: -1, speed: 1.85, alertSpeed: 2.85, hearRadius: 3.3 },
      { id: 'sen_l', name: 'Lower Promenade Sentry', x: 7.5, y: 7.5, axis: 'x', min: 1.5, max: 12.5, dir: 1, speed: 2.0, alertSpeed: 2.95, hearRadius: 3.4 },
    ],
    currents: [
      { name: 'Strong East Surge', icon: '⇒', dx: 1, dy: 0, strength: 2, duration: 7 },
      { name: 'Cross-Canal South', icon: '⇓', dx: 0, dy: 1, strength: 2, duration: 7 },
      { name: 'Strong West Backflow', icon: '⇐', dx: -1, dy: 0, strength: 2, duration: 7 },
      { name: 'Cross-Canal North', icon: '⇑', dx: 0, dy: -1, strength: 2, duration: 7 },
    ],
    sporeZones: [
      { id: 'sz_w', name: 'West Spore Drift', minX: 2, minY: 4, maxX: 4, maxY: 5, rate: 2.5 },
      { id: 'sz_e', name: 'East Spore Drift', minX: 8, minY: 4, maxX: 11, maxY: 5, rate: 2.8 },
    ],
    objectives: [
      'Route Barge I across the upper canal to Dock I without blocking the cross-canal.',
      'Coordinate Central & East Capstans to bring Barge II into Dock II.',
      'Avoid Alerted Sentries and high-contamination Spore-Drift walkways.',
    ],
  },
};

HC.DIRS = DIRS;
HC.LEVELS = LEVELS;
})();
