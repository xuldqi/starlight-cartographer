// 四场截图场景与自动驾驶：start 静置标题屏；play/survey/end 由自动驾驶
// 实机推演，跑满指定时长或直至胜负。
import { STEP, SHIP_ACCEL, SHIP_MAX_SPEED, SCAN_RANGE, DOCK_RANGE, SUN } from './config.js';
import { stepWorld, nearestUnsurveyed, homeSite, allSurveyed, asteroidPosition } from './world.js';

export const SHOT_DURATIONS = { start: 0, play: 40, survey: 62, end: 900 };

// 自动驾驶：返回本步输入 { ax, ay, scan }。
// 目标为最近未绘地点；星图绘完或燃料低于 50 时回航家园站。
// 回航直线穿过小行星带时先绕到太阳外侧 720 的绕行点再进站；
// 靠近地点时以扫描圈/停靠圈为到达半径提前减速，不硬刹车。
export function autopilotInput(world) {
  const ship = world.ship;
  let target;
  if (allSurveyed(world) || ship.fuel < 50) target = homeSite(world);
  else target = nearestUnsurveyed(world);

  // 回航绕行：直线离太阳中心在 300 到 700 之间时，先飞太阳内侧
  // 安全走廊（离太阳 200，小行星带内缘 380 之内无小行星）再进站；
  // 直线本已穿走廊（不足 300）或本已绕开（700 以上）时直飞。
  if (target.id === 'home') {
    const dx = target.x - ship.x;
    const dy = target.y - ship.y;
    const len = Math.hypot(dx, dy);
    if (len > 300) {
      const sx = SUN.x - ship.x;
      const sy = SUN.y - ship.y;
      // 最近点须在船与家园站之间（不含两端）：船自身已是最接近点时直飞即可
      const t = (sx * dx + sy * dy) / (len * len);
      if (t > 0.05 && t < 1) {
        const cx = ship.x + dx * t;
        const cy = ship.y + dy * t;
        const clearD = Math.hypot(SUN.x - cx, SUN.y - cy);
        if (clearD >= 300 && clearD < 700) {
          let nx = cx - SUN.x;
          let ny = cy - SUN.y;
          const nl = Math.hypot(nx, ny) || 1;
          nx /= nl;
          ny /= nl;
          target = { id: 'detour', x: SUN.x + nx * 200, y: SUN.y + ny * 200, r: 0 };
        }
      }
    }
  }

  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  // 到达半径：地点取扫描圈内缘，家园站取停靠圈内缘，绕行点取 120
  const arriveR = target.id === 'home'
    ? DOCK_RANGE - 20
    : target.id === 'detour' ? 120 : target.r + SCAN_RANGE - 40;
  // 期望速度：随接近减速，靠站时更慢；离到达半径还远时保底 40，不原地停摆。
  // 巡航不求最快：截图场景要在 40 秒与 62 秒时仍处实机推演中。
  const cruise = target.id === 'home' ? 100 : 110;
  let desiredSpeed = Math.min(cruise, Math.max(0, dist - arriveR) * 0.8);
  if (dist - arriveR > 40) desiredSpeed = Math.max(desiredSpeed, 40);
  let dvx = (dx / dist) * desiredSpeed;
  let dvy = (dy / dist) * desiredSpeed;

  // 160 像素内有小行星时推开
  for (const ast of world.asteroids) {
    const pos = asteroidPosition(ast);
    const adx = ship.x - pos.x;
    const ady = ship.y - pos.y;
    const ad = Math.hypot(adx, ady);
    if (ad < 160 && ad > 0.01) {
      const push = ((160 - ad) / 160) * 200;
      dvx += (adx / ad) * push;
      dvy += (ady / ad) * push;
    }
  }

  // 推力为期望速度与当前速度之差换算后限幅到 -1 到 1；
  // 差值过小则不推，让飞船滑行，省燃料
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  let ax = clamp((dvx - ship.vx) / SHIP_ACCEL);
  let ay = clamp((dvy - ship.vy) / SHIP_ACCEL);
  if (Math.hypot(ax, ay) < 0.08) {
    ax = 0;
    ay = 0;
  }

  // 进入扫描范围立即扫描
  let scan = false;
  const next = nearestUnsurveyed(world);
  if (next) {
    const sd = Math.hypot(next.x - ship.x, next.y - ship.y) - next.r;
    if (sd <= SCAN_RANGE) scan = true;
  }
  return { ax, ay, scan };
}

// 跑一场截图场景：返回实际步数与是否已分胜负。
// start 不推演；play/survey 跑满时长；end 跑满 900 秒上限或直至胜负。
export function runShotSim(world, shot) {
  const duration = SHOT_DURATIONS[shot] ?? 0;
  if (duration <= 0) return { steps: 0, finished: false };
  const maxSteps = Math.round(duration / STEP);
  let steps = 0;
  while (steps < maxSteps && world.status === 'playing') {
    stepWorld(world, autopilotInput(world), STEP);
    steps++;
  }
  return { steps, finished: world.status !== 'playing' };
}
