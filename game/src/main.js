// 启动与主循环：固定步长累积、五屏切换、最佳分数读写、读屏播报、截图模式分支。
import { VIEW_W, VIEW_H, STEP, SHIP_ACCEL } from './config.js';
import { createWorld, stepWorld, surveyedCount } from './world.js';
import { createInput } from './input.js';
import { drawGame, computeCamera, screenToWorld } from './render.js';
import { runShotSim, SHOT_DURATIONS } from './shots.js';

const BEST_KEY = 'starlight-cartographer-best';

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // 无痕或文件协议下本地存储不可用：最佳分数只记本局
  }
}

function randomSeed() {
  return (Date.now() % 2147483647) >>> 0;
}

function boot() {
  const canvas = document.getElementById('game');
  const statusEl = document.getElementById('status');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed')) || 7;

  const input = createInput(canvas);
  let best = loadBest();
  let world = createWorld(shot ? seed : randomSeed());
  let screen = 'title';
  let waypoint = null;
  let camera = computeCamera(world.ship);

  function announce(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function handleEvents(events) {
    if (events.scanned) announce(`已绘入星图：${events.scanned.name}。星图 ${surveyedCount(world)}/7。`);
    else if (events.mined) announce('小行星带采矿，矿石加 6。');
    else if (events.pod) announce('拾取漂流燃料舱，燃料加 40。');
    else if (events.hit) announce(`撞上小行星，船体受损，剩余 ${Math.ceil(world.ship.hull)}。`);
    if (events.won) {
      screen = 'won';
      if (world.score > best) {
        best = world.score;
        saveBest(best);
      }
      announce(`任务完成，总分 ${world.score}。`);
    } else if (events.lost) {
      screen = 'lost';
      announce('船体损毁，任务失败。');
    }
  }

  // 鼠标航线：按期望速度飞向目标并随接近减速
  function waypointInput() {
    const dx = waypoint.x - world.ship.x;
    const dy = waypoint.y - world.ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 24) {
      waypoint = null;
      return { ax: 0, ay: 0 };
    }
    const desired = Math.min(300, dist * 1.2);
    const dvx = (dx / dist) * desired;
    const dvy = (dy / dist) * desired;
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    return {
      ax: clamp((dvx - world.ship.vx) / SHIP_ACCEL),
      ay: clamp((dvy - world.ship.vy) / SHIP_ACCEL),
    };
  }

  function stepPlaying() {
    const thrust = input.thrustVector();
    if (input.hasThrust()) waypoint = null;
    let ax = thrust.x;
    let ay = thrust.y;
    if (waypoint && !input.hasThrust()) {
      const auto = waypointInput();
      ax = auto.ax;
      ay = auto.ay;
    }
    const events = stepWorld(world, { ax, ay, scan: input.takeScan() }, STEP);
    handleEvents(events);
  }

  function frame() {
    if (screen === 'playing') {
      if (input.takePause()) {
        screen = 'paused';
        announce('已暂停。');
      }
      const click = input.takeClick();
      if (click) {
        waypoint = screenToWorld(click.x, click.y, camera);
        announce('已设航线。');
      }
      stepPlaying();
      if (screen === 'playing' && world.status !== 'playing') {
        screen = world.status === 'won' ? 'won' : 'lost';
      }
    } else if (screen === 'title') {
      if (input.takeConfirm()) {
        world = createWorld(randomSeed());
        waypoint = null;
        screen = 'playing';
        announce('勘测开始。');
      }
    } else if (screen === 'paused') {
      if (input.takePause() || input.takeConfirm()) {
        screen = 'playing';
        announce('继续勘测。');
      }
    } else if (screen === 'won' || screen === 'lost') {
      if (input.takeConfirm()) {
        world = createWorld(randomSeed());
        waypoint = null;
        screen = 'title';
        announce('回到标题屏。');
      }
    }
    camera = computeCamera(world.ship);
    drawGame(ctx, world, screen, camera, waypoint, best);
  }

  // ---- 截图模式：按地址参数跑场景，画两遍后置 __shotReady ----
  if (shot && shot in SHOT_DURATIONS) {
    if (shot === 'start') {
      screen = 'title';
    } else {
      runShotSim(world, shot);
      screen = world.status === 'won' ? 'won' : world.status === 'lost' ? 'lost' : 'playing';
      if (world.status === 'won' && world.score > best) {
        best = world.score;
        saveBest(best);
      }
    }
    let draws = 0;
    const shotFrame = () => {
      camera = computeCamera(world.ship);
      drawGame(ctx, world, screen, camera, null, best);
      draws++;
      if (draws >= 2) {
        window.__shotReady = true;
        return;
      }
      requestAnimationFrame(shotFrame);
    };
    requestAnimationFrame(shotFrame);
    return;
  }

  // ---- 正常游玩：固定步长累积，与显示帧率无关 ----
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += elapsed;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      frame();
      acc -= STEP;
      steps++;
    }
    if (steps === 5) acc = 0;
    requestAnimationFrame(loop);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'playing') {
      screen = 'paused';
      input.releaseAll();
      announce('已暂停。');
    }
  });

  announce('星图测绘者标题屏，按空格开始。');
  requestAnimationFrame(loop);
}

boot();
