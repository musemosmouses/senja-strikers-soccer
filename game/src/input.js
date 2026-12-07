// Keyboard and mouse input, kept apart from the game logic so the match
// never reads the DOM directly. Keys are tracked by their physical code,
// so WASD and the arrows both work on any layout.

const MOVE_KEYS = {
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
  const down = new Set();
  const pressed = new Set();
  let mouse = { x: 0, y: 0, clicked: false, down: false };
  let hadFocus = true;

  function onKeyDown(event) {
    if (event.repeat) return;
    down.add(event.code);
    pressed.add(event.code);
    // The arrows and space scroll the page; the game owns them.
    if (event.code in MOVE_KEYS || event.code === 'Space') event.preventDefault();
  }

  function onKeyUp(event) {
    down.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      clicked: mouse.clicked,
      down: mouse.down,
    };
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      clicked: true,
      down: true,
    };
    event.preventDefault();
  }

  function onMouseUp() {
    mouse = { x: mouse.x, y: mouse.y, clicked: mouse.clicked, down: false };
  }

  function onBlur() {
    down.clear();
    hadFocus = false;
  }

  function onFocus() {
    hadFocus = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    // Normalised movement vector from the keys held down, or [0, 0].
    moveVector() {
      let x = 0;
      let y = 0;
      for (const code of down) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      if (x === 0 && y === 0) return [0, 0];
      const len = Math.hypot(x, y);
      return [x / len, y / len];
    },

    isDown(code) {
      return down.has(code);
    },

    // True once for the frame the key went down; consumed by endFrame.
    wasPressed(code) {
      return pressed.has(code);
    },

    // Mouse position in canvas pixels, plus whether it was clicked.
    mouse() {
      return { x: mouse.x, y: mouse.y, clicked: mouse.clicked, down: mouse.down };
    },

    // The page lost focus; the game pauses rather than running blind.
    get focused() {
      return hadFocus;
    },

    endFrame() {
      pressed.clear();
      mouse = { x: mouse.x, y: mouse.y, clicked: false, down: mouse.down };
    },
  };
}
