// Keyboard and pointer input. Held keys do nothing here (this is a click game); one-shot
// presses are queued as bit flags and taken once by the loop, so a press between two frames
// is never lost and never counted twice. Pointer position is converted to logical field
// coordinates and handed to the world so the renderer can draw the watering can in hand.

export const ACTION_NEXT_DAY = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_SHOP = 8;
export const ACTION_SELL = 16;
export const ACTION_CONFIRM = 32;
export const ACTION_TEND = 64;

import { FIELD } from './config.js';

// Space advances the day; Enter tends the keyboard plot cursor instead.
const NEXT_DAY = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const SHOP = new Set(['KeyB']);
const SELL = new Set(['KeyG']);
const CAN = new Set(['KeyQ']);
const HARVEST = new Set(['KeyE']);
const TEND = new Set(['Enter']);
// Arrow keys move the plot cursor by this many plots; the counts accumulate, so
// two quick presses move two plots instead of collapsing into one.
const CURSOR_DELTA = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};
const SEED_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7'];

export function createInput(canvas, world) {
  let actions = 0;
  let click = null;
  // The plot the arrow keys have walked to since the loop last looked.
  let cursorDx = 0;
  let cursorDy = 0;
  // The tool and seed in hand when Enter was pressed, one entry per press: the loop
  // may run a frame later, after another key already changed them, so each press
  // keeps its own. (Two Enters in one frame plant then water, not just the last.)
  let tendQueue = [];

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const offsetX = (rect.width - FIELD.width * scale) / 2;
    const offsetY = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - offsetX) / scale,
      y: (event.clientY - rect.top - offsetY) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    const state = world.state;
    // Arrow keys move the plot cursor: holding one repeats the move, so the repeat
    // guard below does not apply to them, and quick presses add up.
    if (event.code in CURSOR_DELTA) {
      const [dx, dy] = CURSOR_DELTA[event.code];
      cursorDx += dx;
      cursorDy += dy;
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (NEXT_DAY.has(event.code)) actions |= ACTION_NEXT_DAY;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (MUTE.has(event.code)) actions |= ACTION_MUTE;
    else if (SHOP.has(event.code)) actions |= ACTION_SHOP;
    else if (SELL.has(event.code)) actions |= ACTION_SELL;
    else if (TEND.has(event.code)) {
      // Remember what was in hand for this press, not what a later key selects.
      tendQueue.push({ tool: state.tool, seed: state.selectedSeed });
      actions |= ACTION_TEND;
    }
    else if (CAN.has(event.code)) { state.tool = 'water'; }
    else if (HARVEST.has(event.code)) { state.tool = 'harvest'; }
    else {
      const seedIndex = SEED_KEYS.indexOf(event.code);
      if (seedIndex !== -1) {
        state.selectedSeed = seedIndex;
        state.tool = 'plant';
        return;
      }
      return;
    }
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(event);
    world.state.cursor.x = point.x;
    world.state.cursor.y = point.y;
    world.state.cursor.visible = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event);
    world.state.cursor.x = point.x;
    world.state.cursor.y = point.y;
    world.state.cursor.visible = true;
    // The mouse takes over from the keyboard cursor.
    world.state.plotCursor.visible = false;
    click = point;
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last pointer click since the last call, in logical coordinates, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** Arrow-key steps since the last call, as { dx, dy } in plots. */
    takeCursorMove() {
      const move = { dx: cursorDx, dy: cursorDy };
      cursorDx = 0;
      cursorDy = 0;
      return move;
    },
    /** Every Enter press since the last call, each with its tool and seed. */
    takeTends() {
      const queued = tendQueue;
      tendQueue = [];
      return queued;
    },
  };
}
