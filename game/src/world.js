// 纯规则与状态：飞船物理、扫描、采矿、日志、胜负。
// 不含任何绘画与浏览器调用；Node 里也能直接跑自动驾驶验证。
import {
  WORLD_W, WORLD_H, STEP, SHIP_R, SHIP_ACCEL, SHIP_MAX_SPEED, DRIFT_DECAY,
  THRUST_FUEL_PER_SEC, FUEL_MAX, HULL_MAX, ASTEROID_HIT_DAMAGE, HIT_GRACE,
  SCAN_RANGE, DOCK_RANGE, DOCK_FUEL_PER_SEC, DOCK_REPAIR_PER_SEC,
  MINE_RANGE_EXTRA, MINE_ORE, MINE_COOLDOWN, POD_PICKUP_RANGE, POD_FUEL,
  POD_COUNT, ASTEROID_COUNT, ASTEROID_ORBIT_MIN, ASTEROID_ORBIT_MAX,
  ASTEROID_SPEED_MIN, ASTEROID_SPEED_MAX, ASTEROID_R_MIN, ASTEROID_R_MAX,
  SCORE_PER_RESOURCE, SCORE_PER_SITE, TIME_BONUS_BASE, SUN, SITES,
} from './config.js';
import { makeRng, range, rangeInt } from './random.js';

export { STEP };

// 一颗小行星在太阳轨道上的实时位置
export function asteroidPosition(asteroid) {
  return {
    x: SUN.x + asteroid.orbitR * Math.cos(asteroid.angle),
    y: SUN.y + asteroid.orbitR * Math.sin(asteroid.angle),
  };
}

// 新开一局：同一种子生成同一星系
export function createWorld(seed) {
  const rng = makeRng(seed);
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    const orbitR = range(rng, ASTEROID_ORBIT_MIN, ASTEROID_ORBIT_MAX);
    const radius = range(rng, ASTEROID_R_MIN, ASTEROID_R_MAX);
    const verts = [];
    const n = rangeInt(rng, 7, 10);
    for (let v = 0; v < n; v++) verts.push(range(rng, 0.72, 1.12));
    asteroids.push({
      orbitR,
      angle: range(rng, 0, Math.PI * 2),
      speed: range(rng, ASTEROID_SPEED_MIN, ASTEROID_SPEED_MAX),
      r: radius,
      verts,
      spin: range(rng, -0.4, 0.4),
      spinAngle: range(rng, 0, Math.PI * 2),
      cooldown: 0,
    });
  }
  const pods = [];
  for (let i = 0; i < POD_COUNT; i++) {
    pods.push({
      x: range(rng, 140, WORLD_W - 140),
      y: range(rng, 140, WORLD_H - 140),
      phase: range(rng, 0, Math.PI * 2),
      taken: false,
    });
  }
  const sites = SITES.map((s) => ({ ...s, yield: { ...s.yield }, surveyed: s.id === 'home' }));
  const world = {
    seed,
    time: 0,
    status: 'playing',
    ship: { x: 300, y: 640, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: FUEL_MAX, hull: HULL_MAX, grace: 0, thrusting: false },
    sites,
    asteroids,
    pods,
    ore: 0,
    crystal: 0,
    data: 0,
    log: [],
    score: 0,
    timeBonus: 0,
  };
  addLog(world, '勘测船离港，星图测绘开始。');
  return world;
}

export function addLog(world, text) {
  world.log.push({ t: world.time, text });
  if (world.log.length > 40) world.log.shift();
}

export function surveyedCount(world) {
  return world.sites.filter((s) => s.surveyed).length;
}

export function allSurveyed(world) {
  return world.sites.every((s) => s.surveyed);
}

export function homeSite(world) {
  return world.sites.find((s) => s.id === 'home');
}

export function nearestUnsurveyed(world) {
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    if (site.surveyed || site.id === 'home') continue;
    const d = Math.hypot(site.x - world.ship.x, site.y - world.ship.y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

function refreshScore(world) {
  const resourcePoints = (world.ore + world.crystal + world.data) * SCORE_PER_RESOURCE;
  const foundPoints = world.sites.filter((s) => s.surveyed && s.id !== 'home').length * SCORE_PER_SITE;
  world.score = resourcePoints + foundPoints + world.timeBonus;
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function emptyEvents() {
  return { scanned: null, mined: null, pod: false, hit: false, docked: false, won: false, lost: false };
}

// 步进一帧（固定 1/60 秒）。input: { ax, ay, scan }，ax/ay 在 -1 到 1 之间。
// 返回本步的事件标志位。
export function stepWorld(world, input, dt = STEP) {
  const events = emptyEvents();
  if (world.status !== 'playing') return events;
  world.time += dt;
  const ship = world.ship;

  // --- 推进与漂移 ---
  // 燃料按推力大小成比例烧：满推力每秒 7，轻推少烧；键盘满推即每秒 7
  const thrustMag = Math.min(1, Math.hypot(input.ax, input.ay));
  const thrusting = thrustMag > 0 && ship.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    ship.vx += input.ax * SHIP_ACCEL * dt;
    ship.vy += input.ay * SHIP_ACCEL * dt;
    ship.fuel = Math.max(0, ship.fuel - THRUST_FUEL_PER_SEC * thrustMag * dt);
  } else {
    const decay = Math.exp(-DRIFT_DECAY * dt);
    ship.vx *= decay;
    ship.vy *= decay;
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < SHIP_R) { ship.x = SHIP_R; ship.vx = 0; }
  if (ship.x > WORLD_W - SHIP_R) { ship.x = WORLD_W - SHIP_R; ship.vx = 0; }
  if (ship.y < SHIP_R) { ship.y = SHIP_R; ship.vy = 0; }
  if (ship.y > WORLD_H - SHIP_R) { ship.y = WORLD_H - SHIP_R; ship.vy = 0; }
  if (speed > 20) ship.angle = Math.atan2(ship.vy, ship.vx);
  if (ship.grace > 0) ship.grace -= dt;

  // --- 小行星：绕太阳公转 ---
  for (const ast of world.asteroids) {
    ast.angle += (ast.speed / ast.orbitR) * dt;
    ast.spinAngle += ast.spin * dt;
    if (ast.cooldown > 0) ast.cooldown -= dt;
  }

  // --- 采矿与撞击 ---
  for (const ast of world.asteroids) {
    const pos = asteroidPosition(ast);
    const d = Math.hypot(pos.x - ship.x, pos.y - ship.y);
    if (d < ast.r + MINE_RANGE_EXTRA && ast.cooldown <= 0) {
      ast.cooldown = MINE_COOLDOWN;
      world.ore += MINE_ORE;
      events.mined = ast;
      addLog(world, `小行星带采矿，矿石 +${MINE_ORE}。`);
    }
    if (d < ast.r + SHIP_R - 2) {
      // 把飞船撞开：沿连线方向推出重叠，再反弹速度
      const nx = (ship.x - pos.x) / (d || 1);
      const ny = (ship.y - pos.y) / (d || 1);
      ship.x = pos.x + nx * (ast.r + SHIP_R);
      ship.y = pos.y + ny * (ast.r + SHIP_R);
      const dot = ship.vx * nx + ship.vy * ny;
      ship.vx -= 2 * dot * nx;
      ship.vy -= 2 * dot * ny;
      ship.vx += nx * 120;
      ship.vy += ny * 120;
      if (ship.grace <= 0) {
        ship.hull = Math.max(0, ship.hull - ASTEROID_HIT_DAMAGE);
        ship.grace = HIT_GRACE;
        events.hit = true;
        addLog(world, `撞上小行星，船体 -${ASTEROID_HIT_DAMAGE}。`);
      }
    }
  }

  // --- 燃料舱 ---
  for (const pod of world.pods) {
    if (pod.taken) continue;
    const d = Math.hypot(pod.x - ship.x, pod.y - ship.y);
    if (d < POD_PICKUP_RANGE) {
      pod.taken = true;
      ship.fuel = Math.min(FUEL_MAX, ship.fuel + POD_FUEL);
      events.pod = true;
      addLog(world, `拾取漂流燃料舱，燃料 +${POD_FUEL}。`);
    }
  }

  // --- 扫描 ---
  if (input.scan) {
    let target = null;
    let targetD = Infinity;
    for (const site of world.sites) {
      if (site.surveyed || site.id === 'home') continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y) - site.r;
      if (d <= SCAN_RANGE && d < targetD) {
        targetD = d;
        target = site;
      }
    }
    if (target) {
      target.surveyed = true;
      world.ore += target.yield.ore;
      world.crystal += target.yield.crystal;
      world.data += target.yield.data;
      events.scanned = target;
      const gains = [];
      if (target.yield.ore) gains.push(`矿石 +${target.yield.ore}`);
      if (target.yield.crystal) gains.push(`晶体 +${target.yield.crystal}`);
      if (target.yield.data) gains.push(`数据 +${target.yield.data}`);
      addLog(world, `绘入星图：${target.name}（${gains.join('、')}）。`);
    }
  }

  // --- 停靠家园站：补给与归档 ---
  const home = homeSite(world);
  const homeD = Math.hypot(home.x - ship.x, home.y - ship.y);
  if (homeD < DOCK_RANGE) {
    events.docked = true;
    ship.fuel = Math.min(FUEL_MAX, ship.fuel + DOCK_FUEL_PER_SEC * dt);
    ship.hull = Math.min(HULL_MAX, ship.hull + DOCK_REPAIR_PER_SEC * dt);
    if (allSurveyed(world)) {
      world.status = 'won';
      world.timeBonus = Math.max(0, TIME_BONUS_BASE - Math.floor(world.time));
      refreshScore(world);
      events.won = true;
      addLog(world, `星图归档完成，任务完成！时间奖励 +${world.timeBonus}。`);
      return events;
    }
  }

  // --- 船体归零 ---
  if (ship.hull <= 0) {
    world.status = 'lost';
    refreshScore(world);
    events.lost = true;
    addLog(world, '船体损毁，任务失败。');
    return events;
  }

  refreshScore(world);
  return events;
}
