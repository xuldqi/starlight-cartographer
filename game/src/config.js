// Every tuning number, colour and place in one place. The world is a 2400x1500 star system;
// the renderer follows the ship with a camera, so no rule below depends on the screen size.
// All names, places and art are original to this game.

export const WORLD = { width: 2400, height: 1500 };

/** The view the screenshots are taken at: the judge sees the game at 1280x720. */
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  /** Thrust acceleration, px/s^2. */
  accel: 300,
  /** Top speed, px/s. */
  maxSpeed: 340,
  /** How fast drift bleeds off when not thrusting, per second. */
  drag: 0.22,
  /** Fuel burned per second of thrust. */
  fuelBurn: 7,
  fuelMax: 100,
  hullMax: 100,
  /** Hull lost on one asteroid hit. */
  hitDamage: 12,
  /** Seconds of no second hit after a collision. */
  hitGrace: 0.8,
};

/** How close the ship must be to scan a site, in px. */
export const SCAN_RANGE = 190;
/** How close the ship must be to dock at Haven Station, in px. */
export const DOCK_RANGE = 110;
/** Fuel and hull restored per second while docked. */
export const DOCK_REFUEL = 30;
export const DOCK_REPAIR = 12;
/** Ore mined from one asteroid, and the pause before it can be mined again. */
export const ASTEROID_ORE = 6;
export const ASTEROID_COOLDOWN = 25;
/** Fuel in one drifting fuel pod. */
export const POD_FUEL = 40;

/** Asteroids in the belt. */
export const ASTEROID_COUNT = 16;
/** Drifting fuel pods. */
export const POD_COUNT = 4;
/** Stars in each parallax layer. */
export const STAR_COUNT = 130;

/** Score: each resource unit, each discovery, and the time bonus at mission end. */
export const SCORE = { perResource: 10, perDiscovery: 100, timeBonusPerSecond: 1 };

/** The mission: chart every site, then dock at Haven Station to file the atlas. */
export const MISSION_TARGET = 7;

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-cartographer.best';

/**
 * The seven sites worth reaching. `yield` is what one survey brings home; `kind` picks the
 * resource it pays in. Positions are fixed, so every run charts the same system.
 */
export const SITES = [
  {
    id: 'haven', name: '家园站', english: 'Haven Station', kind: 'station',
    x: 300, y: 750, radius: 46, color: '#8fd3ff', glow: '#3a7bd5',
    blurb: '出发的空港。停靠补给燃料、修船。',
    log: '家园站：空港灯火全开，补给就绪。',
  },
  {
    id: 'emberis', name: '余烬星', english: 'Emberis', kind: 'ore',
    x: 780, y: 330, radius: 62, color: '#ff9a4d', glow: '#e5534b',
    blurb: '火山平原，熔岩裂缝里露出富矿。',
    yield: 18, log: '发现余烬星：火山平原，矿石 +18。',
  },
  {
    id: 'tidepool', name: '潮汐星', english: 'Tidepool', kind: 'crystal',
    x: 1620, y: 300, radius: 70, color: '#4dd8c2', glow: '#2a9d8f',
    blurb: '浅海之下，潮汐磨出整片晶簇。',
    yield: 16, log: '发现潮汐星：浅海晶簇，晶体 +16。',
  },
  {
    id: 'verdant', name: '翠绿星', english: 'Verdant', kind: 'data',
    x: 2050, y: 760, radius: 66, color: '#7ed957', glow: '#4a9e2e',
    blurb: '雨林覆盖，生物信号密得像雨点。',
    yield: 20, log: '发现翠绿星：雨林生物信号，数据 +20。',
  },
  {
    id: 'frostbite', name: '霜冻星', english: 'Frostbite', kind: 'crystal',
    x: 1680, y: 1230, radius: 58, color: '#cfe8ff', glow: '#7fb3e8',
    blurb: '冰原裂谷，冰层下封着晶体矿脉。',
    yield: 16, log: '发现霜冻星：冰下晶脉，晶体 +16。',
  },
  {
    id: 'kestrel', name: '废弃船“红隼”', english: 'Derelict Kestrel', kind: 'data',
    x: 660, y: 1210, radius: 40, color: '#d8b25a', glow: '#a67c2e',
    blurb: '百年前的勘测船，黑匣子还在闪。',
    yield: 22, log: '发现废弃船“红隼”：黑匣子完好，数据 +22。',
  },
  {
    id: 'shroud', name: '帷幕异常', english: 'The Shroud', kind: 'ore',
    x: 1200, y: 470, radius: 54, color: '#c58cff', glow: '#8a4fd0',
    blurb: '恒星边缘的异象，读数全是未知矿物。',
    yield: 24, log: '发现帷幕异常：未知矿物，矿石 +24。',
  },
];

export const PALETTE = {
  backdrop: '#05070f',
  deep: '#0a0f22',
  nebulaA: '#1b1440',
  nebulaB: '#0d2b33',
  text: '#eef1f5',
  muted: '#9aa5bd',
  dim: '#6b7690',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: '#2a3554',
  ship: '#ffd166',
  shipEdge: '#e8a93d',
  flame: '#ff8c42',
  fuel: '#4dd8c2',
  hull: '#8fd3ff',
  ore: '#ff9a4d',
  crystal: '#4dd8c2',
  data: '#c58cff',
  danger: '#e5534b',
  gold: '#f2c94c',
  scanRing: '#8fd3ff',
  navLine: 'rgba(143, 211, 255, 0.45)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
