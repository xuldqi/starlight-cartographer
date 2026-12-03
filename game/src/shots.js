// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot (aim
// for the nearest uncharted site, scan inside range, swing home to refuel when fuel runs low,
// shy away from asteroids), so the frame is what a real game looks like and the same seed
// always gives the same frame.
import { MISSION_TARGET, SHIP, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 40;
const SURVEY_SECONDS = 62;
const END_LIMIT_SECONDS = 900;
/** Head home to refuel below this much fuel, so the autopilot never strands itself. */
const REFUEL_AT = 40;
/** Keep this far from an asteroid, in px: inside it, the pilot steers away. */
const AVOID_RANGE = 170;

/**
 * The autopilot's thrust for one step: a desired velocity toward the current target (the
 * nearest uncharted site, or Haven Station when the atlas is done or fuel is low), eased off
 * as it closes in, plus a push away from any asteroid too close.
 */
function autopilot(state) {
  const ship = state.ship;
  let target = null;
  if (state.charted === MISSION_TARGET || ship.fuel < REFUEL_AT) {
    target = state.sites[0];
  } else {
    let bestDistance = Infinity;
    for (const site of state.sites) {
      if (site.charted || site.kind === 'station') continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y);
      if (d < bestDistance) {
        bestDistance = d;
        target = site;
      }
    }
    if (target === null) target = state.sites[0];
  }
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const cruise = Math.min(SHIP.maxSpeed * 0.8, distance * 1.1);
  let wantX = distance > 1 ? (dx / distance) * cruise : 0;
  let wantY = distance > 1 ? (dy / distance) * cruise : 0;
  for (const asteroid of state.asteroids) {
    const ax = ship.x - asteroid.x;
    const ay = ship.y - asteroid.y;
    const d = Math.hypot(ax, ay);
    if (d < AVOID_RANGE && d > 1) {
      const push = (1 - d / AVOID_RANGE) * 320;
      wantX += (ax / d) * push;
      wantY += (ay / d) * push;
    }
  }
  // Thrust is the gap between the velocity wanted and the velocity held, clamped to -1..1.
  const clamp = (v) => Math.max(-1, Math.min(1, v / SHIP.accel * 4));
  return { x: clamp(wantX - ship.vx), y: clamp(wantY - ship.vy) };
}

/** Run the autopilot for `seconds` of fixed steps, scanning whenever a site is in range. */
function fly(world, seconds) {
  let events = 0;
  for (let index = 0; index < seconds / STEP; index += 1) {
    events = world.step(STEP, autopilot(world.state));
    const site = world.nearestSiteInRange();
    if (site !== null && !site.charted) events |= world.scan();
    if (events & (EVENT_WIN | EVENT_OVER)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, survey or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 });
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    fly(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'survey') {
    fly(world, SURVEY_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  const events = fly(world, END_LIMIT_SECONDS);
  const over = world.state.over;
  return { screen: events & EVENT_WIN ? SCREEN_WIN : over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
