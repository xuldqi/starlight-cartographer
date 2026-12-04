// 全部绘画：星空、星云、太阳、地点、小行星、燃料舱、飞船、航线、
// 抬头栏、日志、小地图、五屏面板，以及屏幕到世界的坐标换算。
import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, SUN, NEBULAE, PALETTE, FONTS,
  SCAN_RANGE, DOCK_RANGE, SHIP_R, FUEL_MAX, HULL_MAX, SITE_COUNT,
} from './config.js';
import { makeRng, range } from './random.js';
import { asteroidPosition, surveyedCount, formatTime } from './world.js';

// 两层视差星空：固定种子，每局同一片星空
function buildStars() {
  const rng = makeRng(20261204);
  const layers = [];
  for (let layer = 0; layer < 2; layer++) {
    const stars = [];
    for (let i = 0; i < 130; i++) {
      stars.push({
        x: range(rng, 0, WORLD_W),
        y: range(rng, 0, WORLD_H),
        r: range(rng, 0.6, layer === 0 ? 1.4 : 2.2),
        a: range(rng, 0.35, 1),
      });
    }
    layers.push({ factor: layer === 0 ? 0.3 : 0.6, stars });
  }
  return layers;
}
const STAR_LAYERS = buildStars();

// 每处地点的固定表面斑点：按地点序号取种，画面稳定不闪烁
function siteSpots(index) {
  const rng = makeRng(1000 + index * 77);
  const spots = [];
  for (let i = 0; i < 7; i++) {
    spots.push({
      a: range(rng, 0, Math.PI * 2),
      d: range(rng, 0.15, 0.72),
      r: range(rng, 0.08, 0.22),
    });
  }
  return spots;
}
const SITE_SPOTS = [0, 1, 2, 3, 4, 5, 6].map(siteSpots);

// 镜头跟随飞船，并限制在世界内
export function computeCamera(ship) {
  return {
    x: Math.max(0, Math.min(WORLD_W - VIEW_W, ship.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_H - VIEW_H, ship.y - VIEW_H / 2)),
  };
}

export function screenToWorld(sx, sy, camera) {
  return { x: sx + camera.x, y: sy + camera.y };
}

function truncate(text, maxLen) {
  return text.length > maxLen ? text.slice(0, maxLen) + '…' : text;
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawBackground(ctx, camera) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, PALETTE.spaceEdge);
  grad.addColorStop(1, PALETTE.space);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const layer of STAR_LAYERS) {
    for (const star of layer.stars) {
      const sx = star.x - camera.x * layer.factor;
      const sy = star.y - camera.y * layer.factor;
      if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
      ctx.globalAlpha = star.a;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (const neb of NEBULAE) {
    const sx = neb.x - camera.x;
    const sy = neb.y - camera.y;
    if (sx < -neb.r || sx > VIEW_W + neb.r || sy < -neb.r || sy > VIEW_H + neb.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
    g.addColorStop(0, neb.color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, neb.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSun(ctx, camera, time) {
  const sx = SUN.x - camera.x;
  const sy = SUN.y - camera.y;
  const pulse = 1 + Math.sin(time * 0.8) * 0.04;
  const glow = ctx.createRadialGradient(sx, sy, SUN.r * 0.4, sx, sy, SUN.r * 2.4 * pulse);
  glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
  glow.addColorStop(0.5, 'rgba(255, 140, 50, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, SUN.r * 2.4 * pulse, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(sx - SUN.r * 0.25, sy - SUN.r * 0.25, 4, sx, sy, SUN.r);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.55, '#ffb347');
  body.addColorStop(1, '#ff7b2f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, SUN.r, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlanetDisc(ctx, x, y, r, color, index, time) {
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  grad.addColorStop(0, shade(color, 1.25));
  grad.addColorStop(0.6, color);
  grad.addColorStop(1, shade(color, 0.45));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // 深色表面斑点
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  for (const spot of SITE_SPOTS[index]) {
    const px = x + Math.cos(spot.a) * spot.d * r;
    const py = y + Math.sin(spot.a) * spot.d * r;
    ctx.beginPath();
    ctx.arc(px, py, spot.r * r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 朝太阳一侧的亮边
  const sunAngle = Math.atan2(SUN.y - y, SUN.x - x);
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, r - 1, sunAngle - 1.1, sunAngle + 1.1);
  ctx.stroke();
}

function drawSite(ctx, site, index, camera, time) {
  const x = site.x - camera.x;
  const y = site.y - camera.y;
  if (x < -site.r - 120 || x > VIEW_W + site.r + 120 || y < -site.r - 120 || y > VIEW_H + site.r + 120) return;
  const r = site.r;

  if (site.kind === 'station') {
    // 家园站：带四盏环绕灯的环形船坞
    ctx.strokeStyle = '#cfe8ff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160, 200, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r - 12, 0, Math.PI * 2);
    ctx.stroke();
    const hub = ctx.createRadialGradient(x - 8, y - 8, 2, x, y, r * 0.5);
    hub.addColorStop(0, '#eaf6ff');
    hub.addColorStop(1, '#5f8fc9');
    ctx.fillStyle = hub;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = time * 0.25 + (i * Math.PI) / 2;
      const lx = x + Math.cos(a) * r;
      const ly = y + Math.sin(a) * r;
      ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#7ddc8a';
      ctx.beginPath();
      ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.id === 'kestrel') {
    // 废弃船红隼：倾斜断裂船体加闪烁信标
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ctx.fillStyle = '#8a7a5c';
    ctx.beginPath();
    ctx.moveTo(-34, -8);
    ctx.lineTo(10, -12);
    ctx.lineTo(34, -4);
    ctx.lineTo(10, 4);
    ctx.lineTo(-30, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6b5f49';
    ctx.beginPath();
    ctx.moveTo(16, -14);
    ctx.lineTo(30, -20);
    ctx.lineTo(38, -6);
    ctx.lineTo(22, -2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const blink = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.2));
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ff5e4d';
    ctx.beginPath();
    ctx.arc(x + 26, y - 26, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    drawPlanetDisc(ctx, x, y, r, site.color, index, time);
    if (site.id === 'tide') {
      // 潮汐星：椭圆光环
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(190, 235, 255, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, r + 16, (r + 16) * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (site.id === 'veil') {
      // 帷幕异常：三道旋转弧线
      for (let i = 0; i < 3; i++) {
        const a0 = time * 0.6 + (i * Math.PI * 2) / 3;
        ctx.strokeStyle = i === 0 ? 'rgba(255, 209, 102, 0.9)' : 'rgba(183, 138, 232, 0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, r + 12 + i * 7, a0, a0 + 1.5);
        ctx.stroke();
      }
    }
  }

  if (!site.surveyed) {
    // 未绘地点：金色虚线圈与问号
    ctx.setLineDash([8, 7]);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r + 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = FONTS.panelTitle;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x, y - r - 34);
  } else if (site.id !== 'home') {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = FONTS.siteName;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${site.name} · 已绘入星图`, x, y - r - 22);
  } else {
    ctx.fillStyle = PALETTE.text;
    ctx.font = FONTS.siteName;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('家园站', x, y - r - 22);
  }
}

function drawAsteroid(ctx, ast, camera, time) {
  const pos = asteroidPosition(ast);
  const x = pos.x - camera.x;
  const y = pos.y - camera.y;
  if (x < -ast.r - 60 || x > VIEW_W + ast.r + 60 || y < -ast.r - 60 || y > VIEW_H + ast.r + 60) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ast.spinAngle);
  ctx.fillStyle = '#6e6a63';
  ctx.beginPath();
  ast.verts.forEach((v, i) => {
    const a = (i / ast.verts.length) * Math.PI * 2;
    const px = Math.cos(a) * ast.r * v;
    const py = Math.sin(a) * ast.r * v;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.arc(-ast.r * 0.2, ast.r * 0.15, ast.r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (ast.cooldown > 0) {
    // 刚采矿过的带橙色圈
    ctx.strokeStyle = 'rgba(255, 154, 92, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, ast.r + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPod(ctx, pod, camera, time) {
  if (pod.taken) return;
  const x = pod.x - camera.x;
  const y = pod.y - camera.y;
  if (x < -40 || x > VIEW_W + 40 || y < -40 || y > VIEW_H + 40) return;
  const pulse = 12 + Math.sin(time * 2.4 + pod.phase) * 3;
  ctx.strokeStyle = 'rgba(62, 198, 224, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, pulse + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#3ec6e0';
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b2c38';
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawShip(ctx, world, camera, time) {
  const ship = world.ship;
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  // 扫描范围圈
  ctx.setLineDash([5, 8]);
  ctx.strokeStyle = PALETTE.scanRing;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, SCAN_RANGE, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const blink = ship.grace > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    // 推进尾焰
    const flameLen = 20 + Math.sin(time * 30) * 6;
    const flame = ctx.createLinearGradient(-SHIP_R, 0, -SHIP_R - flameLen, 0);
    flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-SHIP_R + 2, -6);
    ctx.lineTo(-SHIP_R - flameLen, 0);
    ctx.lineTo(-SHIP_R + 2, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = blink ? 0.35 : 1;
  // 金色箭镖形飞船
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(SHIP_R + 6, 0);
  ctx.lineTo(-SHIP_R, -10);
  ctx.lineTo(-SHIP_R + 6, 0);
  ctx.lineTo(-SHIP_R, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a5b12';
  ctx.beginPath();
  ctx.arc(2, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRoute(ctx, world, camera, waypoint) {
  if (!waypoint) return;
  const ship = world.ship;
  const x0 = ship.x - camera.x;
  const y0 = ship.y - camera.y;
  const x1 = waypoint.x - camera.x;
  const y1 = waypoint.y - camera.y;
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = PALETTE.waypoint;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = PALETTE.waypoint;
  ctx.beginPath();
  ctx.arc(x1, y1, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.waypoint;
  ctx.beginPath();
  ctx.arc(x1, y1, 3, 0, Math.PI * 2);
  ctx.fill();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.max(0, Math.min(1, frac))), h - 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = FONTS.hudSmall;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 9);
}

function drawHud(ctx, world) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(0, 0, VIEW_W, 58);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 58.5);
  ctx.lineTo(VIEW_W, 58.5);
  ctx.stroke();

  const ship = world.ship;
  bar(ctx, 16, 30, 150, 12, ship.fuel / FUEL_MAX, PALETTE.fuel, `燃料 ${Math.ceil(ship.fuel)}`);
  bar(ctx, 186, 30, 150, 12, ship.hull / HULL_MAX, ship.hull < 30 ? PALETTE.hullLow : PALETTE.hull, `船体 ${Math.ceil(ship.hull)}`);

  ctx.fillStyle = PALETTE.text;
  ctx.font = FONTS.hud;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const res = `矿石 ${world.ore}   晶体 ${world.crystal}   数据 ${world.data}`;
  ctx.fillText(res, 360, 30);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`星图 ${surveyedCount(world)}/${SITE_COUNT}`, 700, 30);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'right';
  ctx.fillText(`分数 ${world.score}`, 1010, 30);
  ctx.fillText(`时间 ${formatTime(world.time)}`, 1230, 30);
  ctx.textAlign = 'left';
}

function drawLog(ctx, world) {
  const entries = world.log.slice(-6);
  if (entries.length === 0) return;
  const w = 330;
  const h = 24 + entries.length * 20;
  const x = VIEW_W - w - 12;
  const y = 70;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONTS.hud;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('发现日志', x + 10, y + 13);
  ctx.font = FONTS.log;
  ctx.fillStyle = PALETTE.text;
  entries.forEach((entry, i) => {
    ctx.fillText(`${formatTime(entry.t)}  ${truncate(entry.text, 30)}`, x + 10, y + 36 + i * 20);
  });
}

function drawMinimap(ctx, world, camera) {
  const w = 200;
  const h = 125;
  const x = VIEW_W - w - 12;
  const y = VIEW_H - h - 12;
  const sx = w / WORLD_W;
  const sy = h / WORLD_H;
  ctx.fillStyle = PALETTE.minimapBg;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(x + SUN.x * sx, y + SUN.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const site of world.sites) {
    ctx.fillStyle = site.surveyed ? PALETTE.gold : site.color;
    ctx.beginPath();
    ctx.arc(x + site.x * sx, y + site.y * sy, site.id === 'home' ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + world.ship.x * sx, y + world.ship.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + camera.x * sx, y + camera.y * sy, VIEW_W * sx, VIEW_H * sy);
}

function centerPanel(ctx, w, h) {
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = 'rgba(6, 10, 26, 0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  return { x, y };
}

function drawTitle(ctx, best) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const panel = centerPanel(ctx, 640, 460);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONTS.title;
  ctx.fillText('星图测绘者', VIEW_W / 2, panel.y + 62);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = FONTS.subtitle;
  ctx.fillText('Starlight Cartographer', VIEW_W / 2, panel.y + 108);
  const lines = [
    '驾驶勘测船，绘完七处星图，再回航家园站归档。',
    'WASD 或方向键推进，鼠标点击设航线，靠近地点按 E 扫描。',
    '燃料只够走半程：捡漂流燃料舱，回站停靠免费加满。',
    '掠过小行星带可采矿，撞上会损船体；船体归零任务失败。',
  ];
  ctx.fillStyle = PALETTE.text;
  ctx.font = FONTS.body;
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, panel.y + 168 + i * 32));
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONTS.subtitle;
  ctx.fillText('按空格开始', VIEW_W / 2, panel.y + 330);
  if (best > 0) {
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = FONTS.body;
    ctx.fillText(`最佳分数 ${best}`, VIEW_W / 2, panel.y + 372);
  }
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = FONTS.hudSmall;
  ctx.fillText('P 暂停 · 画布配有中文标签与状态播报', VIEW_W / 2, panel.y + 414);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const panel = centerPanel(ctx, 420, 200);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = FONTS.panelTitle;
  ctx.fillText('已暂停', VIEW_W / 2, panel.y + 70);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = FONTS.body;
  ctx.fillText('按 P 或 Esc 继续', VIEW_W / 2, panel.y + 130);
}

function drawWon(ctx, world, best) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const panel = centerPanel(ctx, 560, 400);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONTS.panelTitle;
  ctx.fillText('任务完成', VIEW_W / 2, panel.y + 58);
  ctx.fillStyle = PALETTE.text;
  ctx.font = FONTS.body;
  const resourcePoints = (world.ore + world.crystal + world.data) * 10;
  const foundPoints = (surveyedCount(world) - 1) * 100;
  const lines = [
    `星图七处全部绘入，用时 ${formatTime(world.time)}`,
    `资源分 ${resourcePoints}（矿石 ${world.ore} · 晶体 ${world.crystal} · 数据 ${world.data}）`,
    `发现分 ${foundPoints} · 时间奖励 ${world.timeBonus}`,
    `总分 ${world.score}   最佳 ${Math.max(best, world.score)}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, panel.y + 124 + i * 36));
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONTS.subtitle;
  ctx.fillText('按空格重开', VIEW_W / 2, panel.y + 300);
}

function drawLost(ctx, world, best) {
  ctx.fillStyle = 'rgba(20, 4, 6, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const panel = centerPanel(ctx, 520, 340);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff6b5e';
  ctx.font = FONTS.panelTitle;
  ctx.fillText('船体损毁', VIEW_W / 2, panel.y + 58);
  ctx.fillStyle = PALETTE.text;
  ctx.font = FONTS.body;
  ctx.fillText(`任务失败 · 已绘 ${surveyedCount(world)}/${SITE_COUNT} 处 · 分数 ${world.score}`, VIEW_W / 2, panel.y + 124);
  if (best > 0) ctx.fillText(`最佳分数 ${best}`, VIEW_W / 2, panel.y + 168);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONTS.subtitle;
  ctx.fillText('按空格重开', VIEW_W / 2, panel.y + 240);
}

// 主绘制入口：screen 为 title / playing / paused / won / lost
export function drawGame(ctx, world, screen, camera, waypoint, best) {
  const time = world.time;
  drawBackground(ctx, camera);
  drawSun(ctx, camera, time);
  world.sites.forEach((site, i) => drawSite(ctx, site, i, camera, time));
  for (const pod of world.pods) drawPod(ctx, pod, camera, time);
  for (const ast of world.asteroids) drawAsteroid(ctx, ast, camera, time);
  drawRoute(ctx, world, camera, waypoint);
  drawShip(ctx, world, camera, time);
  if (screen === 'title') {
    drawTitle(ctx, best);
    return;
  }
  drawHud(ctx, world);
  drawLog(ctx, world);
  drawMinimap(ctx, world, camera);
  if (screen === 'paused') drawPaused(ctx);
  else if (screen === 'won') drawWon(ctx, world, best);
  else if (screen === 'lost') drawLost(ctx, world, best);
}
