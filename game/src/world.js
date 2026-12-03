// The game's rules and state, with no drawing and no browser in it: the ship and its drift,
// the seven sites, the asteroid belt, fuel pods, scanning, mining, the discovery log and the
// mission's win and loss. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or sound.

import {
  ASTEROID_COOLDOWN, ASTEROID_COUNT, ASTEROID_ORE, DOCK_RANGE, DOCK_REFUEL, DOCK_REPAIR,
  MISSION_TARGET, POD_COUNT, POD_FUEL, SCAN_RANGE, SCORE, SHIP, SITES, STAR_COUNT, WORLD,
} from './config.js';

export const EVENT_SCAN = 1;
export const EVENT_MINE = 2;
export const EVENT_POD = 4;
export const EVENT_HIT = 8;
export const EVENT_DOCK = 16;
export const EVENT_WIN = 32;
export const EVENT_OVER = 64;

/** The sun the system turns around: scenery, drawn at the world's centre. */
const SUN = { x: 1200, y: 750, radius: 92 };

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clock(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest}`;
}

export function createWorld(random) {
  const ship = {
    x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, hull: SHIP.hullMax, invulnerable: 0, thrusting: false,
  };
  const sites = SITES.map((site) => ({ ...site, charted: false }));
  const asteroids = [];
  for (let index = 0; index < ASTEROID_COUNT; index += 1) {
    const angle = random() * Math.PI * 2;
    const orbit = 380 + random() * 260;
    const speed = 6 + random() * 14;
    const vertices = [];
    const points = 7 + Math.floor(random() * 4);
    for (let p = 0; p < points; p += 1) vertices.push(0.7 + random() * 0.6);
    asteroids.push({
      x: SUN.x + Math.cos(angle) * orbit,
      y: SUN.y + Math.sin(angle) * orbit,
      vx: -Math.sin(angle) * speed,
      vy: Math.cos(angle) * speed,
      radius: 16 + random() * 16,
      vertices,
      cooldown: 0,
    });
  }
  const pods = [];
  for (let index = 0; index < POD_COUNT; index += 1) {
    pods.push({
      x: 350 + random() * (WORLD.width - 700),
      y: 220 + random() * (WORLD.height - 440),
      taken: false,
      phase: random() * Math.PI * 2,
    });
  }
  const stars = [];
  for (let layer = 0; layer < 2; layer += 1) {
    for (let index = 0; index < STAR_COUNT; index += 1) {
      stars.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        layer,
        size: layer === 0 ? 1 + random() * 1.4 : 1.6 + random() * 1.6,
        twinkle: random() * Math.PI * 2,
      });
    }
  }
  const state = {
    ship, sites, asteroids, pods, stars, sun: SUN,
    ore: 0, crystal: 0, data: 0,
    charted: 0, score: 0, elapsed: 0,
    log: [], won: false, over: false, docked: false,
    /** World position the ship is steering toward by mouse, or null. */
    navTarget: null,
  };

  function addLog(text) {
    state.log.unshift({ time: clock(state.elapsed), text });
    if (state.log.length > 40) state.log.length = 40;
  }

  function totalResources() {
    return state.ore + state.crystal + state.data;
  }

  function refreshScore() {
    state.score = totalResources() * SCORE.perResource + state.charted * SCORE.perDiscovery;
  }

  function reset() {
    ship.x = 300;
    ship.y = 880;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.invulnerable = 0;
    ship.thrusting = false;
    for (const site of sites) site.charted = false;
    for (const asteroid of asteroids) asteroid.cooldown = 0;
    for (const pod of pods) pod.taken = false;
    state.ore = 0;
    state.crystal = 0;
    state.data = 0;
    state.charted = 0;
    state.score = 0;
    state.elapsed = 0;
    state.log = [];
    state.won = false;
    state.over = false;
    state.docked = false;
    state.navTarget = null;
    addLog('远航开始：绘完七处星图，回航归档。');
    addLog('导航：WASD 推进，E 扫描，点击设航线。');
  }

  /** The nearest site inside scan range, charted or not, or null. */
  function nearestSiteInRange() {
    let best = null;
    let bestDistance = SCAN_RANGE;
    for (const site of sites) {
      const d = distance(ship.x, ship.y, site.x, site.y) - site.radius;
      if (d < bestDistance) {
        bestDistance = d;
        best = site;
      }
    }
    return best;
  }

  /**
   * Scan the nearest site in range. Charting it pays its yield once, writes the discovery
   * log and, when the last site is charted, tells the player to head home.
   */
  function scan() {
    const site = nearestSiteInRange();
    if (site === null || site.charted) return 0;
    site.charted = true;
    state.charted += 1;
    if (site.kind === 'ore') state.ore += site.yield;
    else if (site.kind === 'crystal') state.crystal += site.yield;
    else if (site.kind === 'data') state.data += site.yield;
    addLog(site.log);
    if (site.kind === 'station') addLog('家园站已入图：七处星图待绘。');
    if (state.charted === MISSION_TARGET) {
      addLog('星图已绘完：回航家园站，停靠归档！');
    }
    refreshScore();
    return EVENT_SCAN;
  }

  /**
   * One fixed step. `thrust` is { x, y } in -1..1 from the keys; when the player clicked a
   * navigation target and no key is held, the ship steers toward it instead.
   */
  function step(dt, thrust) {
    let events = 0;
    if (state.won || state.over) return events;
    state.elapsed += dt;
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // Steering: keys win; otherwise the mouse's navigation target steers, and arriving clears it.
    let tx = thrust.x;
    let ty = thrust.y;
    if (tx === 0 && ty === 0 && state.navTarget !== null) {
      const dx = state.navTarget.x - ship.x;
      const dy = state.navTarget.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d < 26) {
        state.navTarget = null;
      } else {
        const slow = Math.min(1, d / 220);
        tx = (dx / d) * slow;
        ty = (dy / d) * slow;
      }
    }
    const magnitude = Math.hypot(tx, ty);
    ship.thrusting = false;
    if (magnitude > 0.01 && ship.fuel > 0) {
      const nx = tx / Math.max(1, magnitude);
      const ny = ty / Math.max(1, magnitude);
      ship.vx += nx * SHIP.accel * dt;
      ship.vy += ny * SHIP.accel * dt;
      ship.angle = Math.atan2(ny, nx);
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
      ship.thrusting = true;
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Docking at Haven Station: refuel, repair, and file the atlas when it is complete.
    const haven = sites[0];
    const havenDistance = distance(ship.x, ship.y, haven.x, haven.y) - haven.radius;
    const wasDocked = state.docked;
    state.docked = havenDistance < DOCK_RANGE;
    if (state.docked) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + DOCK_REFUEL * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + DOCK_REPAIR * dt);
      if (!wasDocked) events |= EVENT_DOCK;
      if (state.charted === MISSION_TARGET) {
        state.won = true;
        const bonus = Math.max(0, Math.round(600 - state.elapsed)) * SCORE.timeBonusPerSecond;
        state.score += bonus;
        addLog(`任务完成：星图归档！用时 ${clock(state.elapsed)}，时间奖励 +${bonus}。`);
        return events | EVENT_WIN;
      }
    }

    // The asteroid belt: a close pass mines ore; a hard hit damages the hull.
    for (const asteroid of asteroids) {
      asteroid.x += asteroid.vx * dt;
      asteroid.y += asteroid.vy * dt;
      if (asteroid.x < 0 || asteroid.x > WORLD.width) asteroid.vx *= -1;
      if (asteroid.y < 0 || asteroid.y > WORLD.height) asteroid.vy *= -1;
      if (asteroid.cooldown > 0) asteroid.cooldown -= dt;
      const d = distance(ship.x, ship.y, asteroid.x, asteroid.y);
      if (asteroid.cooldown <= 0 && d < asteroid.radius + 36) {
        asteroid.cooldown = ASTEROID_COOLDOWN;
        state.ore += ASTEROID_ORE;
        addLog(`小行星带采矿：矿石 +${ASTEROID_ORE}。`);
        refreshScore();
        events |= EVENT_MINE;
      } else if (ship.invulnerable === 0 && d < asteroid.radius + SHIP.radius - 2) {
        ship.hull -= SHIP.hitDamage;
        ship.invulnerable = SHIP.hitGrace;
        const push = Math.max(1, d);
        ship.vx += ((ship.x - asteroid.x) / push) * 160;
        ship.vy += ((ship.y - asteroid.y) / push) * 160;
        addLog(`撞上小行星：船体 -${SHIP.hitDamage}。`);
        events |= EVENT_HIT;
        if (ship.hull <= 0) {
          ship.hull = 0;
          state.over = true;
          addLog('船体损毁：远航结束。');
          return events | EVENT_OVER;
        }
      }
    }

    // Drifting fuel pods: fly through one to take its fuel.
    for (const pod of pods) {
      if (pod.taken) continue;
      if (distance(ship.x, ship.y, pod.x, pod.y) < 34) {
        pod.taken = true;
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + POD_FUEL);
        addLog(`拾取燃料舱：燃料 +${POD_FUEL}。`);
        events |= EVENT_POD;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, scan, nearestSiteInRange, addLog, refreshScore };
}
