// Keyboard and pointer input. Steering comes from held keys; one-shot presses
// (shoot, pass, start, pause, mute) are queued as bits and consumed once by the
// loop, so a press between two frames is never lost or counted twice.
export const BTN_SHOOT = 1;
export const BTN_PASS = 2;
export const BTN_START = 4;
export const BTN_PAUSE = 8;
export const BTN_MUTE = 16;

// One table drives both directions and presses: each physical key names what
// it does, so adding a key is one row, not a new branch.
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'shoot',
  KeyX: 'pass', ShiftLeft: 'pass', ShiftRight: 'pass',
  Enter: 'start',
  KeyP: 'pause', Escape: 'pause',
  KeyM: 'mute',
};

const PRESS_BITS = { shoot: BTN_SHOOT, pass: BTN_PASS, start: BTN_START, pause: BTN_PAUSE, mute: BTN_MUTE };

export function createPad(target) {
  const held = { up: false, down: false, left: false, right: false };
  let queued = 0;

  function down(code) {
    const what = KEYMAP[code];
    if (what === undefined) return false;
    if (what in held) held[what] = true;
    else queued |= PRESS_BITS[what];
    return true;
  }

  function up(code) {
    const what = KEYMAP[code];
    if (what !== undefined && what in held) held[what] = false;
  }

  function releaseAll() {
    held.up = false;
    held.down = false;
    held.left = false;
    held.right = false;
  }

  window.addEventListener('keydown', (event) => {
    if (down(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => up(event.code));
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', releaseAll);
  // A click confirms (start, restart); a click on the pitch also shoots.
  target.addEventListener('pointerdown', () => {
    queued |= BTN_START | BTN_SHOOT;
  });

  return {
    /** The steering direction, each component -1, 0 or 1. */
    steer() {
      return {
        x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
      };
    },
    /** The one-shot presses since the last call, as BTN_* flags. */
    consume() {
      const taken = queued;
      queued = 0;
      return taken;
    },
  };
}
