// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 view
// is scaled to fit the window and centred; a camera follows the ship across the 2400x1500
// system, so the map reads as a place and the minimap shows where everything is. Canvas shapes
// and text only: every planet, the ship and the station are drawn, not copied.

import { DOCK_RANGE, FONT, MISSION_TARGET, PALETTE, SCAN_RANGE, SHIP, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** Fixed nebula clouds, placed once so the backdrop is the same every run. */
const NEBULAE = [
  { x: 420, y: 260, r: 320, color: '#1b1440' },
  { x: 1980, y: 1150, r: 360, color: '#0d2b33' },
  { x: 1150, y: 1350, r: 280, color: '#241a4d' },
  { x: 2050, y: 420, r: 240, color: '#0d2b33' },
];

const PANEL = { width: 620, top: 150, line: 32, bottom: 74 };
const LOG_WIDTH = 330;
const LOG_LINES = 6;
const MAP = { width: 190, height: 118 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

/** A deterministic wobble for a planet's surface marks, from its index alone. */
function markSeed(index, slot) {
  const n = Math.sin(index * 127.1 + slot * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: 0, y: 0 };
  const oreLabel = cachedLabel('矿石 ');
  const crystalLabel = cachedLabel('晶体 ');
  const dataLabel = cachedLabel('数据 ');
  const scoreLabel = cachedLabel('分数 ');
  const chartLabel = cachedLabel('星图 ');
  const fuelLabel = cachedLabel('燃料 ');
  const hullLabel = cachedLabel('船体 ');
  const timeLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, color, label) {
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
    text(label, x, y - 6, 13, PALETTE.muted, 'left');
  }

  function drawStars(state) {
    for (const star of state.stars) {
      const parallax = star.layer === 0 ? 0.25 : 0.55;
      const sx = star.x - camera.x * parallax;
      const sy = star.y - camera.y * parallax;
      const wrappedX = ((sx % WORLD.width) + WORLD.width) % WORLD.width;
      const wrappedY = ((sy % WORLD.height) + WORLD.height) % WORLD.height;
      if (wrappedX < -10 || wrappedX > VIEW.width + 10 || wrappedY < -10 || wrappedY > VIEW.height + 10) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 2 + star.twinkle);
      context.globalAlpha = star.layer === 0 ? 0.5 * twinkle : 0.9 * twinkle;
      context.fillStyle = '#dfe8ff';
      context.fillRect(wrappedX, wrappedY, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawNebulae() {
    for (const nebula of NEBULAE) {
      const gradient = context.createRadialGradient(
        nebula.x - camera.x, nebula.y - camera.y, 0,
        nebula.x - camera.x, nebula.y - camera.y, nebula.r,
      );
      gradient.addColorStop(0, nebula.color);
      gradient.addColorStop(1, 'rgba(5,7,15,0)');
      context.fillStyle = gradient;
      context.fillRect(nebula.x - camera.x - nebula.r, nebula.y - camera.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
  }

  function drawSun(state) {
    const x = state.sun.x - camera.x;
    const y = state.sun.y - camera.y;
    const glow = context.createRadialGradient(x, y, 0, x, y, state.sun.radius * 3);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 170, 80, 0.18)');
    glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    context.fillStyle = glow;
    context.fillRect(x - state.sun.radius * 3, y - state.sun.radius * 3, state.sun.radius * 6, state.sun.radius * 6);
    context.fillStyle = '#ffd682';
    context.beginPath();
    context.arc(x, y, state.sun.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff3c4';
    context.beginPath();
    context.arc(x, y, state.sun.radius * 0.62, 0, Math.PI * 2);
    context.fill();
  }

  function drawSite(site, index, state, showLabels) {
    const x = site.x - camera.x;
    const y = site.y - camera.y;
    if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 2.4 + index);
    // Names sit under the body and above it: draw them only where the whole label fits on
    // screen and clear of the HUD, the log and the minimap, so no text is ever cut in half.
    // The title screen hides labels outright: its panel carries the words.
    const labelClear = showLabels && x > 110 && x < VIEW.width - LOG_WIDTH - 60 && y - site.radius - 30 > 70 && y + site.radius + 46 < VIEW.height - MAP.height - 30;
    if (!site.charted && labelClear) {
      context.strokeStyle = `rgba(242, 201, 76, ${0.25 + 0.35 * pulse})`;
      context.lineWidth = 2;
      context.setLineDash([6, 8]);
      context.beginPath();
      context.arc(x, y, site.radius + 16, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      text('?', x, y - site.radius - 26, 22, PALETTE.gold, 'center');
    }
    const glow = context.createRadialGradient(x, y, site.radius * 0.4, x, y, site.radius * 1.7);
    glow.addColorStop(0, site.glow);
    glow.addColorStop(1, 'rgba(5,7,15,0)');
    context.globalAlpha = 0.35;
    context.fillStyle = glow;
    context.fillRect(x - site.radius * 1.7, y - site.radius * 1.7, site.radius * 3.4, site.radius * 3.4);
    context.globalAlpha = 1;

    if (site.kind === 'station') {
      // Haven Station: a ringed dock with blinking lights.
      context.strokeStyle = site.color;
      context.lineWidth = 5;
      context.beginPath();
      context.arc(x, y, site.radius * 0.72, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#202a44';
      context.beginPath();
      context.arc(x, y, site.radius * 0.42, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = site.color;
      for (let arm = 0; arm < 4; arm += 1) {
        const a = (arm * Math.PI) / 2 + state.elapsed * 0.25;
        context.beginPath();
        context.arc(x + Math.cos(a) * site.radius * 0.72, y + Math.sin(a) * site.radius * 0.72, 4, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = pulse > 0.7 ? '#ffffff' : site.color;
      context.beginPath();
      context.arc(x, y, 5, 0, Math.PI * 2);
      context.fill();
    } else if (site.id === 'kestrel') {
      // The derelict: a broken hull, dark against its beacon.
      context.save();
      context.translate(x, y);
      context.rotate(-0.5);
      context.fillStyle = '#5a4a28';
      context.fillRect(-site.radius, -9, site.radius * 2, 18);
      context.fillStyle = '#d8b25a';
      context.fillRect(-site.radius * 0.4, -13, 12, 26);
      context.fillStyle = '#3a2f18';
      context.beginPath();
      context.moveTo(site.radius, 0);
      context.lineTo(site.radius * 0.6, -12);
      context.lineTo(site.radius * 0.6, 12);
      context.closePath();
      context.fill();
      context.restore();
      context.fillStyle = pulse > 0.5 ? '#ffe9a8' : '#d8b25a';
      context.beginPath();
      context.arc(x - site.radius * 0.4, y - 13, 4, 0, Math.PI * 2);
      context.fill();
    } else {
      // A planet: a disc with darker surface marks and a lit edge.
      context.fillStyle = site.color;
      context.beginPath();
      context.arc(x, y, site.radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(0,0,0,0.18)';
      for (let slot = 0; slot < 5; slot += 1) {
        const a = markSeed(index, slot) * Math.PI * 2;
        const r = markSeed(index, slot + 9) * site.radius * 0.6;
        context.beginPath();
        context.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, site.radius * (0.12 + markSeed(index, slot + 4) * 0.16), 0, Math.PI * 2);
        context.fill();
      }
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, site.radius - 1, -2.4, -0.6);
      context.stroke();
      if (site.id === 'tidepool') {
        context.strokeStyle = 'rgba(207, 232, 255, 0.7)';
        context.lineWidth = 3;
        context.beginPath();
        context.ellipse(x, y, site.radius * 1.45, site.radius * 0.32, -0.35, 0, Math.PI * 2);
        context.stroke();
      }
      if (site.id === 'shroud') {
        context.strokeStyle = 'rgba(197, 140, 255, 0.8)';
        context.lineWidth = 2;
        for (let ring = 0; ring < 3; ring += 1) {
          context.beginPath();
          context.arc(x, y, site.radius * (0.5 + ring * 0.3), state.elapsed * (0.6 + ring * 0.2), state.elapsed * (0.6 + ring * 0.2) + Math.PI * 1.2);
          context.stroke();
        }
      }
    }
    // Name and state under the body, only where the label fits on screen.
    if (labelClear) {
      text(site.name, x, y + site.radius + 22, 16, site.charted ? PALETTE.text : PALETTE.gold, 'center');
      if (site.charted) {
        text('已绘入星图 ✓', x, y + site.radius + 42, 13, PALETTE.muted, 'center');
      } else {
        text(site.blurb, x, y + site.radius + 42, 13, PALETTE.muted, 'center');
      }
    }
  }

  function drawAsteroids(state) {
    for (const asteroid of state.asteroids) {
      const x = asteroid.x - camera.x;
      const y = asteroid.y - camera.y;
      if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) continue;
      context.fillStyle = '#6f7480';
      context.beginPath();
      for (let p = 0; p < asteroid.vertices.length; p += 1) {
        const a = (p / asteroid.vertices.length) * Math.PI * 2;
        const r = asteroid.radius * asteroid.vertices[p];
        if (p === 0) context.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        else context.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(0,0,0,0.25)';
      context.beginPath();
      context.arc(x - asteroid.radius * 0.25, y - asteroid.radius * 0.2, asteroid.radius * 0.3, 0, Math.PI * 2);
      context.fill();
      if (asteroid.cooldown > 0) {
        context.strokeStyle = 'rgba(255, 154, 77, 0.5)';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(x, y, asteroid.radius + 8, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawPods(state) {
    for (const pod of state.pods) {
      if (pod.taken) continue;
      const x = pod.x - camera.x;
      const y = pod.y - camera.y;
      if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
      const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 3 + pod.phase);
      context.strokeStyle = `rgba(77, 216, 194, ${0.3 + 0.4 * pulse})`;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, 20 + pulse * 5, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = PALETTE.fuel;
      context.fillRect(x - 7, y - 5, 14, 10);
      context.fillStyle = '#0a0f22';
      context.fillRect(x - 3, y - 2, 6, 4);
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(x, y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 12 + 6 * Math.sin(state.elapsed * 37);
      context.fillStyle = PALETTE.flame;
      context.beginPath();
      context.moveTo(-12, -6);
      context.lineTo(-12 - flicker, 0);
      context.lineTo(-12, 6);
      context.closePath();
      context.fill();
    }
    // The ship: a dart silhouette with a gold spine, the shape the player learns to know.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(-12, -11);
    context.lineTo(-6, 0);
    context.lineTo(-12, 11);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.shipEdge;
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = '#0a0f22';
    context.beginPath();
    context.arc(6, 0, 3.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Scan ring and dock ring around the ship.
    context.strokeStyle = 'rgba(143, 211, 255, 0.35)';
    context.lineWidth = 1;
    context.beginPath();
    context.arc(x, y, SCAN_RANGE, 0, Math.PI * 2);
    context.stroke();
  }

  function drawNavLine(state) {
    if (state.navTarget === null) return;
    const sx = state.ship.x - camera.x;
    const sy = state.ship.y - camera.y;
    const tx = state.navTarget.x - camera.x;
    const ty = state.navTarget.y - camera.y;
    context.strokeStyle = PALETTE.navLine;
    context.lineWidth = 2;
    context.setLineDash([8, 8]);
    context.beginPath();
    context.moveTo(sx, sy);
    context.lineTo(tx, ty);
    context.stroke();
    context.setLineDash([]);
    context.strokeStyle = PALETTE.scanRing;
    context.beginPath();
    context.arc(tx, ty, 10, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(tx - 16, ty);
    context.lineTo(tx + 16, ty);
    context.moveTo(tx, ty - 16);
    context.lineTo(tx, ty + 16);
    context.stroke();
  }

  function drawHud(state, screen) {
    context.fillStyle = 'rgba(5, 7, 15, 0.55)';
    context.fillRect(0, 0, VIEW.width, 64);
    bar(24, 34, 150, 10, state.ship.fuel / SHIP.fuelMax, PALETTE.fuel, fuelLabel(Math.round(state.ship.fuel)));
    bar(198, 34, 150, 10, state.ship.hull / SHIP.hullMax, PALETTE.hull, hullLabel(Math.round(state.ship.hull)));
    text(oreLabel(state.ore), 380, 44, 20, PALETTE.ore, 'left');
    text(crystalLabel(state.crystal), 500, 44, 20, PALETTE.crystal, 'left');
    text(dataLabel(state.data), 620, 44, 20, PALETTE.data, 'left');
    text(chartLabel(`${state.charted}/${MISSION_TARGET}`), 760, 44, 20, PALETTE.gold, 'left');
    text(scoreLabel(state.score), 920, 44, 20, PALETTE.text, 'left');
    text(timeLabel(`⏱ ${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`), VIEW.width - 24, 44, 20, PALETTE.text, 'right');
    if (state.docked) text('停靠补给中 · 燃料与船体恢复中', VIEW.width / 2, 92, 16, PALETTE.fuel, 'center');
    if (screen === SCREEN_PLAY) {
      const site = state.nearestInRange;
      if (site && !site.charted) text(`按 E 扫描「${site.name}」`, VIEW.width / 2, VIEW.height - 24, 18, PALETTE.gold, 'center');
      else if (state.charted === MISSION_TARGET) text('星图已绘完：回航家园站停靠归档！', VIEW.width / 2, VIEW.height - 24, 18, PALETTE.gold, 'center');
      else text('WASD / 方向键推进 · E 扫描 · 鼠标点击设航线 · P 暂停', VIEW.width / 2, VIEW.height - 24, 15, PALETTE.muted, 'center');
    }
  }

  function drawLog(state) {
    const x = VIEW.width - LOG_WIDTH - 16;
    const y = 80;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, LOG_WIDTH, 34 + LOG_LINES * 22 + 10);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x, y, LOG_WIDTH, 34 + LOG_LINES * 22 + 10);
    text('发现日志', x + 14, y + 24, 16, PALETTE.text, 'left');
    text(`${state.charted}/${MISSION_TARGET} 处已绘`, x + LOG_WIDTH - 14, y + 24, 13, PALETTE.gold, 'right');
    const entries = state.log.slice(0, LOG_LINES);
    for (let index = 0; index < entries.length; index += 1) {
      const entry = entries[index];
      const alpha = 1 - index * 0.13;
      // The panel fits about 30 characters a line: cut longer entries, never let text run past it.
      const line = `${entry.time}  ${entry.text}`;
      const shown = line.length > 30 ? `${line.slice(0, 29)}…` : line;
      context.globalAlpha = alpha;
      text(shown, x + 14, y + 52 + index * 22, 13, index === 0 ? PALETTE.text : PALETTE.muted, 'left');
      context.globalAlpha = 1;
    }
    if (entries.length === 0) text('尚无发现。飞向一颗行星，按 E 扫描。', x + 14, y + 52, 13, PALETTE.muted, 'left');
  }

  function drawMinimap(state) {
    const x = VIEW.width - MAP.width - 16;
    const y = VIEW.height - MAP.height - 16;
    const scaleX = MAP.width / WORLD.width;
    const scaleY = MAP.height / WORLD.height;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, MAP.width, MAP.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x, y, MAP.width, MAP.height);
    text('星图', x + 8, y + 16, 12, PALETTE.muted, 'left');
    context.fillStyle = '#ffd682';
    context.beginPath();
    context.arc(x + state.sun.x * scaleX, y + state.sun.y * scaleY, 4, 0, Math.PI * 2);
    context.fill();
    for (const site of state.sites) {
      context.fillStyle = site.charted ? PALETTE.gold : site.color;
      context.beginPath();
      context.arc(x + site.x * scaleX, y + site.y * scaleY, site.charted ? 4 : 3, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(x + state.ship.x * scaleX, y + state.ship.y * scaleY, 3.5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.6)';
    context.beginPath();
    context.arc(x + state.ship.x * scaleX, y + state.ship.y * scaleY, 6, 0, Math.PI * 2);
    context.stroke();
    // The camera's view, as a rectangle on the map.
    context.strokeStyle = 'rgba(255,255,255,0.25)';
    context.strokeRect(x + camera.x * scaleX, y + camera.y * scaleY, VIEW.width * scaleX, VIEW.height * scaleY);
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (VIEW.width - PANEL.width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, VIEW.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], VIEW.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 38, 22, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    '驾驶勘测船，绘完七处星图，再回航归档。',
    'WASD / 方向键推进 · E 扫描行星 · 鼠标点击设航线',
    '燃料只够走半程：路过燃料舱补给，回站免费加满。',
    '小行星带能采矿，也会撞坏船体。',
    '',
  ];
  const PAUSED_LINES = ['星图等你回来。'];
  const WIN_LINES = ['', '', ''];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: space, then the HUD, log and minimap, or a panel for the screen. */
  function draw(state, screen, best) {
    // The camera follows the ship and stays inside the world.
    camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, state.ship.x - VIEW.width / 2));
    camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, state.ship.y - VIEW.height / 2));

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.deep;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    drawNebulae();
    drawStars(state);
    drawSun(state);
    drawPods(state);
    for (let index = 0; index < state.sites.length; index += 1) drawSite(state.sites[index], index, state, screen !== SCREEN_TITLE);
    drawAsteroids(state);
    drawNavLine(state);
    drawShip(state);
    if (screen === SCREEN_TITLE) {
      // Dim the field behind the title panel so no half-covered label shows through it.
      context.fillStyle = 'rgba(5, 7, 15, 0.5)';
      context.fillRect(0, 0, VIEW.width, VIEW.height);
      TITLE_LINES[4] = best > 0 ? `最佳分数 ${best}` : '首次远航 · 祝好运';
      drawPanel('星图测绘者', TITLE_LINES, '按 空格 或点击 开始');
      return;
    }
    drawHud(state, screen);
    drawLog(state);
    drawMinimap(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('已暂停', PAUSED_LINES, '按 P 继续');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = `分数 ${state.score} · 已绘 ${state.charted}/${MISSION_TARGET} 处`;
      OVER_LINES[1] = `矿石 ${state.ore} · 晶体 ${state.crystal} · 数据 ${state.data}`;
      OVER_LINES[2] = best > 0 ? `最佳分数 ${best}` : '';
      drawPanel('船体损毁', OVER_LINES, '按 空格 或点击 再飞一次');
    } else if (screen === SCREEN_WIN) {
      WIN_LINES[0] = `七处星图全部归档 · 用时 ${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`;
      WIN_LINES[1] = `矿石 ${state.ore} · 晶体 ${state.crystal} · 数据 ${state.data}`;
      WIN_LINES[2] = `分数 ${state.score}${best > 0 ? ` · 最佳 ${best}` : ''}`;
      drawPanel('任务完成', WIN_LINES, '按 空格 或点击 再飞一次');
    }
  }

  /**
   * A click's screen position as a world position, or null when the click fell outside the
   * 1280x720 view. The canvas fills the window, so client coordinates map straight through
   * the view transform and the camera.
   */
  function screenToWorld(clientX, clientY) {
    const logicalX = (clientX - view.x) / view.scale;
    const logicalY = (clientY - view.y) / view.scale;
    if (logicalX < 0 || logicalX > VIEW.width || logicalY < 0 || logicalY > VIEW.height) return null;
    return { x: logicalX + camera.x, y: logicalY + camera.y };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, screenToWorld };
}
