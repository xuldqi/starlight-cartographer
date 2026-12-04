// 键盘与鼠标输入：方向键/WASD 为推力，E 扫描，P/Esc 暂停，空格/回车确认。
// 一次性按键用标志位队列，主循环取走即清零，防重复触发。

const THRUST_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  const queue = { scan: false, pause: false, confirm: false };
  let click = null;

  function onKeyDown(event) {
    if (event.code in THRUST_KEYS) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyE') queue.scan = true;
    else if (event.code === 'KeyP' || event.code === 'Escape') queue.pause = true;
    else if (event.code === 'Space' || event.code === 'Enter') {
      queue.confirm = true;
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    click = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function releaseAll() {
    held.clear();
    queue.scan = false;
    queue.pause = false;
    queue.confirm = false;
    click = null;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseAll);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    // 当前推力方向（已归一化，长度不超过 1）
    thrustVector() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = THRUST_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
      return { x, y };
    },
    hasThrust() {
      return held.size > 0;
    },
    takeScan() {
      const v = queue.scan;
      queue.scan = false;
      return v;
    },
    takePause() {
      const v = queue.pause;
      queue.pause = false;
      return v;
    },
    takeConfirm() {
      const v = queue.confirm;
      queue.confirm = false;
      return v;
    },
    // 取走最近一次画布点击（画布坐标），没有则返回 null
    takeClick() {
      const v = click;
      click = null;
      return v;
    },
    releaseAll,
  };
}
