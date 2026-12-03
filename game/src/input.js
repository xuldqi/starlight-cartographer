// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses (start, scan,
// pause) are queued as bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice. A mouse click on the canvas picks a navigation target in
// world coordinates, which the loop turns into a thrust direction for mouse-only steering.

export const ACTION_CONFIRM = 1;
export const ACTION_SCAN = 2;
export const ACTION_PAUSE = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const SCAN = new Set(['KeyE']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  /** World position the player clicked to navigate toward, or null. */
  let navTarget = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (SCAN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    navTarget = { x: event.clientX, y: event.clientY, screen: true };
  });

  return {
    /** Thrust as { x, y } in -1..1, from held keys (keyboard steers; mouse steers via nav). */
    thrust() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** True while any thrust key is held. */
    hasThrust() {
      return up || down || left || right;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The latest click's screen position, or null; cleared once read. */
    takeNavClick() {
      const click = navTarget;
      navTarget = null;
      return click;
    },
    /** Forget a navigation target (reached it, or the player took the keys). */
    clearNav() {
      navTarget = null;
    },
  };
}
