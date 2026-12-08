// Keyboard and mouse input handling for movement, mouse aiming, passing, charging shots, and tackles.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    mouseX: 0,
    mouseY: 0,
    mouseMoved: false,
    passPressed: false,
    switchPressed: false,
    tacklePressed: false,
    restartPressed: false,
    startPressed: false,
    shootHeld: false,
    shootReleased: false,
  };

  const setShootHeld = (held) => {
    if (state.shootHeld && !held) state.shootReleased = true;
    state.shootHeld = held;
  };

  const onKeyDown = (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    const fresh = !keys.has(code);
    keys.add(code);
    if (!fresh) return;
    if (code === 'Space') {
      state.passPressed = true;
      state.startPressed = true;
    } else if (code === 'Enter') {
      state.startPressed = true;
    } else if (code === 'KeyK') {
      setShootHeld(true);
    } else if (code === 'KeyE') {
      state.switchPressed = true;
    } else if (code === 'KeyQ') {
      state.tacklePressed = true;
    } else if (code === 'KeyR') {
      state.restartPressed = true;
    }
  };

  const onKeyUp = (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyK') setShootHeld(false);
  };

  const onPointerMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = e.clientX - rect.left;
    state.mouseY = e.clientY - rect.top;
    state.mouseMoved = true;
  };

  const onMouseDown = (e) => {
    onPointerMove(e);
    if (e.button === 0) {
      state.passPressed = true;
      state.startPressed = true;
    } else if (e.button === 2) {
      setShootHeld(true);
    }
  };

  const onMouseUp = (e) => {
    if (e.button === 2) setShootHeld(false);
  };

  const onContextMenu = (e) => e.preventDefault();
  const onBlur = () => {
    keys.clear();
    state.shootHeld = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    state,
    getMoveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    isSprinting() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    consumeFrameEvents() {
      state.passPressed = false;
      state.switchPressed = false;
      state.tacklePressed = false;
      state.restartPressed = false;
      state.startPressed = false;
      state.shootReleased = false;
    },
  };
}
