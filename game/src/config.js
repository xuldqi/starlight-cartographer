// 星图测绘者：全部调参、七处地点、调色板与字体。
// 这一文件是游戏唯一的数值来源；改数值只改这里。

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2400;
export const WORLD_H = 1500;
export const STEP = 1 / 60;

export const SHIP_R = 14;
export const SHIP_ACCEL = 300;
export const SHIP_MAX_SPEED = 340;
export const DRIFT_DECAY = 0.22;
export const THRUST_FUEL_PER_SEC = 7;
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const ASTEROID_HIT_DAMAGE = 12;
export const HIT_GRACE = 0.8;
export const SCAN_RANGE = 190;
export const DOCK_RANGE = 110;
export const DOCK_FUEL_PER_SEC = 30;
export const DOCK_REPAIR_PER_SEC = 12;
export const MINE_RANGE_EXTRA = 36;
export const MINE_ORE = 6;
export const MINE_COOLDOWN = 25;
export const POD_PICKUP_RANGE = 34;
export const POD_FUEL = 40;
export const POD_COUNT = 4;
export const ASTEROID_COUNT = 16;
export const ASTEROID_ORBIT_MIN = 380;
export const ASTEROID_ORBIT_MAX = 640;
export const ASTEROID_SPEED_MIN = 6;
export const ASTEROID_SPEED_MAX = 20;
export const ASTEROID_R_MIN = 16;
export const ASTEROID_R_MAX = 32;
export const SCORE_PER_RESOURCE = 10;
export const SCORE_PER_SITE = 100;
export const TIME_BONUS_BASE = 600;
export const SITE_COUNT = 7;
export const STAR_LAYERS = 2;
export const STARS_PER_LAYER = 130;

export const SUN = { x: 1200, y: 750, r: 92 };

// 七处地点：位置固定，每局同一星系。kind: station | ore | crystal | data
export const SITES = [
  { id: 'home', name: '家园站', kind: 'station', x: 300, y: 750, r: 46, color: '#9fd8ff', blurb: '出发空港，停靠补给燃料与修船', yield: { ore: 0, crystal: 0, data: 0 } },
  { id: 'ember', name: '余烬星', kind: 'ore', x: 780, y: 330, r: 62, color: '#e8703a', blurb: '火山平原富矿', yield: { ore: 18, crystal: 0, data: 0 } },
  { id: 'tide', name: '潮汐星', kind: 'crystal', x: 1620, y: 300, r: 70, color: '#4fc3e8', blurb: '浅海晶簇', yield: { ore: 0, crystal: 16, data: 0 } },
  { id: 'verdant', name: '翠绿星', kind: 'data', x: 2050, y: 760, r: 66, color: '#58c96b', blurb: '雨林生物信号', yield: { ore: 0, crystal: 0, data: 20 } },
  { id: 'frost', name: '霜冻星', kind: 'crystal', x: 1680, y: 1230, r: 58, color: '#bfe6ff', blurb: '冰下晶脉', yield: { ore: 0, crystal: 16, data: 0 } },
  { id: 'kestrel', name: '废弃船红隼', kind: 'data', x: 660, y: 1210, r: 40, color: '#c9a86a', blurb: '百年勘测船黑匣子', yield: { ore: 0, crystal: 0, data: 22 } },
  { id: 'veil', name: '帷幕异常', kind: 'ore', x: 1200, y: 470, r: 54, color: '#b78ae8', blurb: '恒星边缘异象未知矿物', yield: { ore: 24, crystal: 0, data: 0 } },
];

// 四团星云的固定位置与色调
export const NEBULAE = [
  { x: 520, y: 260, r: 260, color: 'rgba(88, 60, 160, 0.20)' },
  { x: 1900, y: 420, r: 300, color: 'rgba(30, 110, 140, 0.18)' },
  { x: 1450, y: 1180, r: 280, color: 'rgba(160, 60, 90, 0.16)' },
  { x: 900, y: 900, r: 220, color: 'rgba(60, 130, 90, 0.14)' },
];

export const PALETTE = {
  space: '#070b1a',
  spaceEdge: '#0b1230',
  hudPanel: 'rgba(8, 14, 34, 0.78)',
  hudBorder: 'rgba(150, 190, 255, 0.35)',
  text: '#e8f0ff',
  textDim: '#9fb2d8',
  gold: '#ffd166',
  fuel: '#3ec6e0',
  hull: '#7ddc8a',
  hullLow: '#ff6b5e',
  ore: '#ff9a5c',
  crystal: '#6fd8ff',
  data: '#b78ae8',
  ship: '#ffd166',
  flame: '#ff8c3a',
  waypoint: '#7ddc8a',
  scanRing: 'rgba(255, 209, 102, 0.45)',
  minimapBg: 'rgba(8, 14, 34, 0.8)',
};

export const FONTS = {
  hud: 'bold 15px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
  hudSmall: '13px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
  log: '13px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
  title: 'bold 54px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
  subtitle: '20px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
  body: '16px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
  panelTitle: 'bold 34px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
  siteName: 'bold 14px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
};
