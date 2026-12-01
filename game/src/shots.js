// The screenshot scenes behind ?shot=spring|summer|shop|autumn. Each one plays the real
// rules forward from a fresh seeded world, steered by a simple autopilot (buy the season's
// seeds each morning, harvest what is ripe, plant the empty beds, water what is dry,
// squish any pest), so the frame is what real play looks like and the same seed always
// gives the same frame.

import { CROPS } from './config.js';
import { cropById, isMature } from './world.js';
import { SCREEN_PLAY } from './render.js';

/** Which seeds the autopilot prefers, by season, so the garden changes through the year. */
const ROTATION = {
  0: ['carrot', 'lettuce', 'tomato', 'carrot', 'lettuce', 'sunflower'],
  1: ['tomato', 'sunflower', 'strawberry', 'tomato', 'carrot', 'sunflower'],
  2: ['pumpkin', 'strawberry', 'melon', 'pumpkin', 'tomato', 'sunflower'],
  3: ['carrot', 'lettuce', 'pumpkin', 'carrot', 'lettuce', 'tomato'],
};

function morningBuys(world) {
  const state = world.state;
  const want = ROTATION[state.season].slice(0, 3);
  for (const id of want) {
    const crop = cropById(id);
    for (let buy = 0; buy < 2; buy += 1) {
      if (world.levelOf() >= crop.unlockLevel && state.coins >= crop.seedCost + 10 && state.seeds[id] < 4) {
        world.buySeed(id);
      }
    }
  }
}

function tendGarden(world, harvest) {
  const state = world.state;
  if (harvest) {
    for (let index = 0; index < state.plots.length; index += 1) {
      const plot = state.plots[index];
      if (plot.crop && isMature(plot.crop)) world.harvest(index);
    }
  }
  const rotation = ROTATION[state.season];
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (!plot.unlocked || plot.crop) continue;
    let pick = null;
    for (let offset = 0; offset < rotation.length; offset += 1) {
      const id = rotation[(index + offset) % rotation.length];
      if (state.seeds[id] > 0 && world.levelOf() >= cropById(id).unlockLevel) { pick = id; break; }
    }
    if (pick) world.plant(index, pick);
  }
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (plot.crop && plot.crop.moisture < 2) world.water(index);
  }
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (plot.crop && plot.crop.pest) world.removePest(index);
  }
}

/** One full day of autopilot: morning buys, tending, optional selling, then next day. */
function playDay(world, options) {
  morningBuys(world);
  tendGarden(world, options.harvest !== false);
  if (options.sell) world.sellBasket();
  world.nextDay();
  // A season festival would cover the staged frame; the stats are still recorded.
  world.state.festival = null;
  world.state.shopOpen = false;
}

function plotCentre(world, index) {
  const rect = world.plotRect(index);
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

function firstPlanted(world, matureOnly) {
  const state = world.state;
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (plot.crop && (!matureOnly || isMature(plot.crop))) return index;
  }
  return -1;
}

/**
 * Set `world` to the named scene and return the screen to draw over it. Any other name
 * stages the spring cover. The world is always left in the play screen.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'summer') {
    for (let day = 0; day < 10; day += 1) playDay(world, { harvest: true, sell: true });
    for (let day = 0; day < 2; day += 1) playDay(world, { harvest: true, sell: false });
    // The last two days are left unharvested so the beds stand full of ripe crops.
    for (let day = 0; day < 2; day += 1) playDay(world, { harvest: false, sell: false });
    state.tool = 'harvest';
    const target = firstPlanted(world, true);
    const centre = plotCentre(world, target === -1 ? 2 : target);
    state.cursor = { x: centre.x, y: centre.y, visible: true };
    state.message = 'Summer harvest! Ripe crops sparkle gold — click them to pick.';
  } else if (name === 'shop') {
    for (let day = 0; day < 8; day += 1) playDay(world, { harvest: true, sell: true });
    state.shopOpen = true;
    state.tool = 'water';
    state.cursor = { x: 640, y: 150, visible: true };
    state.message = `The shop is open — ${state.coins} coins to spend on seeds and upgrades.`;
  } else if (name === 'autumn') {
    for (let day = 0; day < 10; day += 1) playDay(world, { harvest: true, sell: true });
    for (let day = 0; day < 10; day += 1) playDay(world, { harvest: true, sell: true });
    for (let day = 0; day < 3; day += 1) playDay(world, { harvest: false, sell: false });
    state.weather = 'rain';
    state.tool = 'water';
    // A snail has crawled onto a planted crop: click it to squish it.
    const target = firstPlanted(world, false);
    if (target !== -1) {
      state.plots[target].crop.pest = { kind: 'snail', daysLeft: 2 };
      const centre = plotCentre(world, target);
      // The can hovers beside the snail so both are visible.
      state.cursor = { x: centre.x + 38, y: centre.y + 20, visible: true };
    } else {
      state.cursor = { x: 400, y: 200, visible: true };
    }
    state.message = 'Autumn rain waters everything — but a snail is eating a crop!';
  } else {
    // Spring cover: two tended days, then two days left to grow so the beds show seeds,
    // sprouts, growing plants and mature crops all at once.
    playDay(world, { harvest: true, sell: false });
    playDay(world, { harvest: true, sell: false });
    playDay(world, { harvest: false, sell: false });
    playDay(world, { harvest: false, sell: false });
    state.tool = 'water';
    const target = firstPlanted(world, false);
    const centre = plotCentre(world, target === -1 ? 7 : target);
    state.cursor = { x: centre.x, y: centre.y, visible: true };
    const rect = world.plotRect(target === -1 ? 7 : target);
    state.splash = { x: rect.x + rect.w / 2, y: rect.y + 8, t: 0.4 };
    state.message = 'Spring in Verdant Acres — water the beds and watch them grow!';
  }
  state.time = 2.0;
  state.messageTimer = 99;
  return { screen: SCREEN_PLAY };
}
