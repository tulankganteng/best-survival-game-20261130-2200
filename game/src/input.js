// Emberwild — keyboard and mouse. Keys are held state; actions (gather,
// swing, build, eat) are edge-triggered, so one press is one action.
// A mouse click sets a walk target in world coordinates.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas, toWorld) {
  const keys = new Set();
  const pressed = new Set();
  let click = null;
  let mouse = { x: 0, y: 0 };

  function codeOf(e) {
    return e.code;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    click = toWorld(mouse.x, mouse.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  });

  function direction() {
    let mx = 0;
    let my = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    return { mx, my };
  }

  // One frame's worth of input for the world step. Edge actions are
  // consumed here so holding a key never repeats a build or a bite, and
  // the screen actions (confirm / pause / restart) ride along in the same
  // frame, so no press is ever eaten by two readers.
  function takeFrame() {
    const { mx, my } = direction();
    const frame = {
      mx,
      my,
      gather: keys.has('KeyE'),
      attack: pressed.has('Space'),
      buildFire: pressed.has('Digit1'),
      buildWall: pressed.has('Digit2'),
      eatBerry: pressed.has('KeyQ'),
      eatMeat: pressed.has('KeyF'),
      click,
      confirm: pressed.has('Enter') || pressed.has('Space'),
      pause: pressed.has('Escape') || pressed.has('KeyP'),
      restart: pressed.has('KeyR'),
    };
    pressed.clear();
    click = null;
    return frame;
  }

  return { takeFrame, mouse };
}
