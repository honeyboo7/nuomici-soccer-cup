// Keyboard and mouse input. One object per frame: the move direction, whether the
// player is sprinting, and edge-triggered pass / shoot / pause / restart presses.
// Mouse: click sets a move target (the controlled cat runs there); clicking while
// carrying the ball passes toward the pointer instead.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    passPressed: false,
    shootPressed: false,
    pausePressed: false,
    restartPressed: false,
    target: null,
    pointer: { x: 640, y: 360 },
  };
  let passQueued = false;
  let shootQueued = false;
  let pauseQueued = false;
  let restartQueued = false;

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyX' || event.code === 'KeyJ') passQueued = true;
    if (event.code === 'KeyZ' || event.code === 'KeyK' || event.code === 'Space') shootQueued = true;
    if (event.code === 'KeyP' || event.code === 'Escape') pauseQueued = true;
    if (event.code === 'KeyR') restartQueued = true;
    if (event.code === 'KeyM') state.mutePressed = true;
    const mapped = KEYMAP[event.code];
    if (mapped) {
      keys.add(mapped);
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) keys.delete(mapped);
  });
  window.addEventListener('blur', () => keys.clear());

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }
  canvas.addEventListener('pointermove', (event) => { state.pointer = toLogical(event); });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    state.pointer = p;
    state.target = p;
    if (state.hasBall) passQueued = true;
  });

  return {
    state,
    /** Read the frame's input and clear the edge-triggered presses. */
    poll(hasBall) {
      state.hasBall = hasBall;
      let x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
      let y = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
      if (x === 0 && y === 0 && state.target) {
        x = state.target.x - (state.lastX ?? 640);
        y = state.target.y - (state.lastY ?? 360);
        const len = Math.hypot(x, y);
        if (len < 12) { state.target = null; x = 0; y = 0; }
        else { x /= len; y /= len; }
      } else if (x !== 0 || y !== 0) {
        state.target = null;
        const len = Math.hypot(x, y);
        x /= len; y /= len;
      }
      state.moveX = x;
      state.moveY = y;
      state.sprint = keys.has('sprint');
      state.passPressed = passQueued;
      state.shootPressed = shootQueued;
      state.pausePressed = pauseQueued;
      state.restartPressed = restartQueued;
      passQueued = false;
      shootQueued = false;
      pauseQueued = false;
      restartQueued = false;
      const mute = state.mutePressed === true;
      state.mutePressed = false;
      state.mutePressedOut = mute;
      return state;
    },
  };
}
