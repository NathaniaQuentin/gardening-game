// Boot and the one loop: input is read every frame, the world's clock advances in fixed
// 1/60 s steps for the animations, and the renderer paints what is there. The game moves
// between play and paused, with the shop and the season festival as overlays on play.
//
// ?seed=N fixes the weather and pests. ?shot=spring|summer|shop|autumn (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, GRID, MUTE_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_CROP_LOST, EVENT_DENIED, EVENT_FESTIVAL, EVENT_HARVEST, EVENT_LEVELUP,
  EVENT_PEST, EVENT_PLANT, EVENT_SELL, EVENT_WATER, createWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_NEXT_DAY, ACTION_PAUSE, ACTION_SELL,
  ACTION_SHOP, ACTION_TEND, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { LAYOUT, SCREEN_PAUSED, SCREEN_PLAY, createRenderer, inRect } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? 'null');
    return saved && typeof saved.bestDay === 'number' ? saved : { bestDay: 0, harvested: 0 };
  } catch {
    return { bestDay: 0, harvested: 0 };
  }
}

function saveBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Storage can be off (private windows): the best stats then last this visit only.
  }
}

function readMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMuted(muted) {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Storage can be off: the mute choice then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, world);
  const best = readBest();
  let screen = SCREEN_PLAY;
  let accumulator = 0;
  let last = performance.now();

  // The stored best day seeds today's best, so a returning gardener sees their record.
  world.state.stats.bestDay = Math.max(world.state.stats.bestDay, best.bestDay);
  // The stored mute choice carries over, so a muted garden stays muted.
  world.state.muted = readMuted();
  audio.setMuted(world.state.muted);

  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) audio.harvest();
    if (events & EVENT_SELL) audio.coin();
    if (events & EVENT_PEST) audio.pest();
    if (events & EVENT_DENIED) audio.denied();
    if (events & EVENT_FESTIVAL) audio.festival();
    if (events & EVENT_LEVELUP) audio.harvest();
    if (events & EVENT_CROP_LOST) audio.denied();
  }

  function recordBest() {
    const stats = world.state.stats;
    if (stats.bestDay > best.bestDay || stats.harvested > best.harvested) {
      best.bestDay = Math.max(best.bestDay, stats.bestDay);
      best.harvested = Math.max(best.harvested, stats.harvested);
      saveBest(best);
    }
  }

  function plotIndexAt(x, y) {
    if (x < GRID.x || y < GRID.y) return -1;
    const col = Math.floor((x - GRID.x) / (GRID.plotW + GRID.gapX));
    const row = Math.floor((y - GRID.y) / (GRID.plotH + GRID.gapY));
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return -1;
    const rect = world.plotRect(row * GRID.cols + col);
    if (x > rect.x + rect.w || y > rect.y + rect.h) return -1;
    return row * GRID.cols + col;
  }

  function handleClick(point) {
    const state = world.state;
    audio.unlock();
    if (state.festival) {
      if (inRect(LAYOUT.festivalClose, point.x, point.y)) state.festival = null;
      return;
    }
    if (state.shopOpen) {
      if (inRect(LAYOUT.shopClose, point.x, point.y)) {
        state.shopOpen = false;
        audio.click();
        return;
      }
      for (let i = 0; i < LAYOUT.shopSeedRows.length; i += 1) {
        if (inRect(LAYOUT.shopSeedRows[i], point.x, point.y)) {
          playEvents(world.buySeed(['carrot', 'lettuce', 'tomato', 'sunflower', 'pumpkin', 'strawberry', 'melon'][i]));
          return;
        }
      }
      for (let i = 0; i < LAYOUT.shopUpgradeRows.length; i += 1) {
        if (inRect(LAYOUT.shopUpgradeRows[i], point.x, point.y)) {
          playEvents(world.buyUpgrade(['bigcan', 'sprinkler', 'fertilizer', 'beds'][i]));
          return;
        }
      }
      return;
    }
    if (inRect(LAYOUT.nextDay, point.x, point.y)) {
      advanceDay();
      return;
    }
    if (inRect(LAYOUT.shopButton, point.x, point.y)) {
      state.shopOpen = true;
      audio.click();
      return;
    }
    if (inRect(LAYOUT.sellButton, point.x, point.y)) {
      playEvents(world.sellBasket());
      recordBest();
      return;
    }
    for (const button of LAYOUT.toolButtons) {
      if (inRect(button, point.x, point.y)) {
        state.tool = button.tool;
        audio.click();
        return;
      }
    }
    for (let i = 0; i < LAYOUT.seedChips.length; i += 1) {
      if (inRect(LAYOUT.seedChips[i], point.x, point.y)) {
        state.selectedSeed = i;
        state.tool = 'plant';
        audio.click();
        return;
      }
    }
    for (let i = 0; i < LAYOUT.upgradeRows.length; i += 1) {
      if (inRect(LAYOUT.upgradeRows[i], point.x, point.y)) {
        playEvents(world.buyUpgrade(['bigcan', 'sprinkler', 'fertilizer', 'beds'][i]));
        return;
      }
    }
    const index = plotIndexAt(point.x, point.y);
    if (index !== -1) {
      playEvents(world.clickPlot(index));
      recordBest();
    }
  }

  function advanceDay() {
    const events = world.nextDay();
    audio.day();
    playEvents(events);
    recordBest();
    announce(`Day ${world.state.day}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const state = world.state;
    // Taken here so a press while paused, shopping or celebrating is dropped
    // instead of firing later with a stale tool.
    const tends = input.takeTends();
    const move = input.takeCursorMove();
    // Any key press is a user gesture, so keyboard players get sound too.
    if (actions) audio.unlock();
    if (actions & ACTION_MUTE) {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
      saveMuted(state.muted);
      announce(state.muted ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACTION_PAUSE) {
      if (state.festival) state.festival = null;
      else if (state.shopOpen) state.shopOpen = false;
      else {
        screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
        announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
      }
      return;
    }
    if (screen === SCREEN_PAUSED) return;
    // Arrow keys walk the plot cursor across the beds (Enter tends that plot), so
    // the whole game is playable without a mouse. The steps are counted, not just
    // flagged, so quick presses all land.
    if (move.dx !== 0 || move.dy !== 0) {
      const cols = GRID.cols;
      const rows = GRID.rows;
      const col = Math.max(0, Math.min(cols - 1, (state.plotCursor.index % cols) + move.dx));
      const row = Math.max(0, Math.min(rows - 1, Math.floor(state.plotCursor.index / cols) + move.dy));
      state.plotCursor.index = row * cols + col;
      state.plotCursor.visible = true;
      audio.click();
    }
    if (actions & ACTION_TEND) {
      if (!state.festival && !state.shopOpen) {
        state.plotCursor.visible = true;
        const rect = world.plotRect(state.plotCursor.index);
        // Tend with the tool and seed each Enter was pressed with, then put back
        // whatever the player has since selected.
        const savedTool = state.tool;
        const savedSeed = state.selectedSeed;
        for (const tend of tends) {
          state.tool = tend.tool;
          state.selectedSeed = tend.seed;
          handleClick({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });
        }
        state.tool = savedTool;
        state.selectedSeed = savedSeed;
      }
    }
    if (actions & ACTION_SHOP) {
      state.shopOpen = !state.shopOpen;
      audio.click();
    }
    if (actions & ACTION_SELL) {
      playEvents(world.sellBasket());
      recordBest();
    }
    if (actions & ACTION_NEXT_DAY) {
      if (state.festival) state.festival = null;
      else if (state.shopOpen) state.shopOpen = false;
      else advanceDay();
    }
    if (actions & ACTION_CONFIRM) {
      const click = input.takeClick();
      if (click) handleClick(click);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        world.state.time += STEP;
        if (world.state.splash) {
          world.state.splash.t -= STEP;
          if (world.state.splash.t <= 0) world.state.splash = null;
        }
        if (world.state.messageTimer > 0) world.state.messageTimer -= STEP;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
  }

  // Leaving the tab pauses a running game rather than letting a day pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Verdant Acres. Plant a seed, water it, harvest it.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
