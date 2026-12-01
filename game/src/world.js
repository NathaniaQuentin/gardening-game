// The game's rules and state, with no drawing and no browser in it: the garden beds, the
// crops and their growth, water and soil, the seasons and weather, pests, the seed and
// harvest inventories, coins, XP, levels and the shop. Every action returns what happened
// as bit flags, so the caller can react (and play sounds) without the world knowing about
// screens or sound. Nothing here depends on the clock: the same seed gives the same garden.

import {
  BEDS_PER_UPGRADE, CROPS, DAYS_PER_SEASON, GRID, PEST_CHANCE, PEST_DAYS,
  SEASONS, START_BEDS, UPGRADES, WEATHERS, XP_PER_LEVEL,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_PEST = 16;
export const EVENT_FESTIVAL = 32;
export const EVENT_LEVELUP = 64;
export const EVENT_DENIED = 128;
export const EVENT_CROP_LOST = 256;

export function cropById(id) {
  for (const crop of CROPS) if (crop.id === id) return crop;
  return CROPS[0];
}

export function seasonOf(state) {
  return SEASONS[state.season];
}

export function levelOf(state) {
  return Math.floor(state.xp / XP_PER_LEVEL) + 1;
}

/** A crop's sell price: 1.5x while its favourite season lasts. */
export function sellPriceOf(state, crop) {
  return crop.season === state.season ? Math.round(crop.sell * 1.5) : crop.sell;
}

/** 0 seed, 1 sprout, 2 growing, 3 mature. */
export function stageOf(crop) {
  if (!crop) return -1;
  const def = cropById(crop.type);
  return Math.min(3, Math.floor((crop.progress / def.growDays) * 4));
}

export function isMature(crop) {
  return crop !== null && crop.progress >= cropById(crop.type).growDays;
}

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < GRID.cols * GRID.rows; index += 1) {
    plots.push({ unlocked: false, crop: null });
  }
  const seeds = {};
  const basket = {};
  for (const crop of CROPS) {
    seeds[crop.id] = 0;
    basket[crop.id] = 0;
  }
  const upgrades = { bigcan: false, sprinkler: false, beds: 0 };

  const state = {
    plots, seeds, basket, upgrades,
    day: 1, season: 0, dayInSeason: 1, weather: 'sunny',
    coins: 30, xp: 0,
    tool: 'water', selectedSeed: 0,
    shopOpen: false, festival: null, paused: false, muted: false,
    cursor: { x: 400, y: 200, visible: false },
    // The keyboard plot cursor (arrow keys + Enter): off until the player uses it.
    plotCursor: { index: 0, visible: false },
    message: 'Welcome to Verdant Acres! Plant a seed, water it, harvest it.',
    messageTimer: 0,
    splash: null, time: 0,
    stats: { harvested: 0, earned: 0, sold: 0, planted: 0, watered: 0, pests: 0, bestDay: 0, dayEarned: 0, seasonHarvested: 0, seasonEarned: 0 },
  };

  function say(text) {
    state.message = text;
    state.messageTimer = 6;
  }

  function weatherWeights() {
    if (state.season === 0) return [['sunny', 0.4], ['rain', 0.35], ['cloudy', 0.25]];
    if (state.season === 1) return [['sunny', 0.55], ['drought', 0.2], ['cloudy', 0.15], ['rain', 0.1]];
    if (state.season === 2) return [['rain', 0.4], ['cloudy', 0.3], ['sunny', 0.2], ['drought', 0.1]];
    return [['frost', 0.4], ['cloudy', 0.3], ['sunny', 0.15], ['rain', 0.15]];
  }

  function rollWeather() {
    const roll = random();
    let acc = 0;
    for (const [name, weight] of weatherWeights()) {
      acc += weight;
      if (roll <= acc) return name;
    }
    return 'sunny';
  }

  function gainXp(amount) {
    const before = levelOf(state);
    state.xp += amount;
    if (levelOf(state) > before) {
      say(`Garden level ${levelOf(state)}! New seeds and beds unlocked.`);
      return EVENT_LEVELUP;
    }
    return 0;
  }

  function reset() {
    for (const plot of plots) {
      plot.unlocked = false;
      plot.crop = null;
    }
    for (let index = 0; index < START_BEDS; index += 1) plots[index].unlocked = true;
    for (const crop of CROPS) {
      seeds[crop.id] = 0;
      basket[crop.id] = 0;
    }
    seeds.carrot = 5;
    seeds.lettuce = 5;
    upgrades.bigcan = false;
    upgrades.sprinkler = false;
    upgrades.beds = 0;
    state.day = 1;
    state.season = 0;
    state.dayInSeason = 1;
    state.weather = rollWeather();
    state.coins = 30;
    state.xp = 0;
    state.tool = 'water';
    state.selectedSeed = 0;
    state.shopOpen = false;
    state.festival = null;
    state.paused = false;
    state.cursor = { x: 400, y: 200, visible: false };
    state.plotCursor = { index: 0, visible: false };
    state.splash = null;
    state.time = 0;
    state.message = 'Welcome to Verdant Acres! Plant a seed, water it, harvest it.';
    state.messageTimer = 0;
    state.stats = { harvested: 0, earned: 0, sold: 0, planted: 0, watered: 0, pests: 0, bestDay: 0, dayEarned: 0, seasonHarvested: 0, seasonEarned: 0 };
  }

  function plotAt(col, row) {
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return null;
    return plots[row * GRID.cols + col];
  }

  function plant(index, seedId) {
    const plot = plots[index];
    const crop = cropById(seedId);
    if (!plot || !plot.unlocked) { say('That bed is still locked. Buy Extra Beds in the shop!'); return EVENT_DENIED; }
    if (plot.crop) { say('Something already grows here.'); return EVENT_DENIED; }
    if (seeds[seedId] <= 0) { say(`No ${crop.name} seeds left — buy more in the shop (B).`); return EVENT_DENIED; }
    seeds[seedId] -= 1;
    plot.crop = { type: seedId, progress: 0, moisture: 0, pest: null };
    state.stats.planted += 1;
    say(`${crop.name} planted. Water it so it can grow!`);
    return EVENT_PLANT | gainXp(1);
  }

  function waterOne(plot) {
    if (!plot || !plot.crop) return false;
    plot.crop.moisture = 2;
    return true;
  }

  function water(index) {
    const plot = plots[index];
    if (!plot || !plot.crop) { say('Water a planted plot — empty soil needs a seed first.'); return EVENT_DENIED; }
    let watered = 0;
    if (waterOne(plot)) watered += 1;
    if (upgrades.bigcan) {
      const col = index % GRID.cols;
      const row = Math.floor(index / GRID.cols);
      if (waterOne(plotAt(col - 1, row))) watered += 1;
      if (waterOne(plotAt(col + 1, row))) watered += 1;
    }
    state.stats.watered += watered;
    const rect = plotRect(index);
    state.splash = { x: rect.x + rect.w / 2, y: rect.y + 8, t: 0.6 };
    say(watered > 1 ? `Splashed ${watered} plots at once!` : 'Watered. The soil is dark and damp now.');
    return EVENT_WATER | gainXp(1);
  }

  function harvest(index) {
    const plot = plots[index];
    if (!plot || !plot.crop) { say('Nothing to harvest here yet.'); return EVENT_DENIED; }
    if (!isMature(plot.crop)) {
      say(`${cropById(plot.crop.type).name} is still growing — wait for it to mature.`);
      return EVENT_DENIED;
    }
    const crop = cropById(plot.crop.type);
    basket[crop.id] += 1;
    plot.crop = null;
    state.stats.harvested += 1;
    state.stats.seasonHarvested += 1;
    say(`Harvested a ${crop.name}! Sell it from the basket (or press G).`);
    return EVENT_HARVEST | gainXp(2);
  }

  function removePest(index) {
    const plot = plots[index];
    if (!plot || !plot.crop || !plot.crop.pest) return 0;
    plot.crop.pest = null;
    state.stats.pests += 1;
    say('Pest squished! The crop is safe.');
    return EVENT_PEST | gainXp(1);
  }

  function sellBasket() {
    let total = 0;
    let count = 0;
    for (const crop of CROPS) {
      const n = basket[crop.id];
      if (n > 0) {
        total += n * sellPriceOf(state, crop);
        count += n;
        basket[crop.id] = 0;
      }
    }
    if (count === 0) { say('Your harvest basket is empty — harvest something first.'); return EVENT_DENIED; }
    state.coins += total;
    state.stats.earned += total;
    state.stats.sold += count;
    state.stats.seasonEarned += total;
    state.stats.dayEarned += total;
    if (state.stats.dayEarned > state.stats.bestDay) state.stats.bestDay = state.stats.dayEarned;
    say(`Sold ${count} crops for ${total} coins!`);
    return EVENT_SELL | gainXp(count);
  }

  function buySeed(seedId) {
    const crop = cropById(seedId);
    if (levelOf(state) < crop.unlockLevel) {
      say(`${crop.name} unlocks at garden level ${crop.unlockLevel}.`);
      return EVENT_DENIED;
    }
    if (state.coins < crop.seedCost) { say(`Not enough coins for ${crop.name} seeds (${crop.seedCost}c).`); return EVENT_DENIED; }
    state.coins -= crop.seedCost;
    seeds[seedId] += 1;
    say(`Bought 1 ${crop.name} seed for ${crop.seedCost} coins.`);
    return EVENT_SELL;
  }

  function buyUpgrade(id) {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def) return EVENT_DENIED;
    if (id === 'bigcan' && upgrades.bigcan) { say('You already own the Big Watering Can.'); return EVENT_DENIED; }
    if (id === 'sprinkler' && upgrades.sprinkler) { say('You already own the Sprinkler.'); return EVENT_DENIED; }
    if (id === 'beds' && upgrades.beds >= 2) { say('Every bed is already unlocked.'); return EVENT_DENIED; }
    if (state.coins < def.cost) { say(`Not enough coins for ${def.name} (${def.cost}c).`); return EVENT_DENIED; }
    state.coins -= def.cost;
    if (id === 'bigcan') { upgrades.bigcan = true; say('Big Watering Can! Each watering now splashes 3 plots.'); }
    else if (id === 'sprinkler') { upgrades.sprinkler = true; say('Sprinkler installed! It waters the top row every morning.'); }
    else if (id === 'fertilizer') {
      let fed = 0;
      for (const plot of plots) if (plot.crop) { plot.crop.progress += 1; fed += 1; }
      say(`Fertilizer fed ${fed} crops (+1 growth each).`);
    } else if (id === 'beds') {
      upgrades.beds += 1;
      const start = START_BEDS + (upgrades.beds - 1) * BEDS_PER_UPGRADE;
      for (let index = start; index < start + BEDS_PER_UPGRADE; index += 1) plots[index].unlocked = true;
      say(`6 new beds unlocked! The garden grows to ${START_BEDS + upgrades.beds * BEDS_PER_UPGRADE} plots.`);
    }
    return EVENT_SELL;
  }

  /** Advance to the next day: today's weather grows the watered crops, pests nibble, then
   * the calendar turns and tomorrow's weather is rolled. */
  function nextDay() {
    const weather = WEATHERS[state.weather];
    if (state.weather === 'rain') {
      for (const plot of plots) if (plot.crop) plot.crop.moisture = 2;
    }
    if (upgrades.sprinkler) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const plot = plotAt(col, 0);
        if (plot && plot.crop) plot.crop.moisture = 2;
      }
    }
    let lost = 0;
    for (const plot of plots) {
      const crop = plot.crop;
      if (!crop) continue;
      if (crop.moisture > 0) crop.progress += weather.growth;
      crop.moisture = Math.max(0, crop.moisture - (state.weather === 'drought' ? 2 : 1));
      if (crop.pest) {
        crop.progress -= 1;
        crop.pest.daysLeft -= 1;
        // A pest only eats the crop whole when it nibbles below zero: a watered crop
        // grows back over the pest's stay, so it is set back to a seed instead of
        // dying. A dry crop grows nothing, so the pest can still finish it.
        if (crop.progress < 0) {
          plot.crop = null;
          lost += 1;
        } else if (crop.pest.daysLeft <= 0) {
          crop.pest = null;
        }
      }
    }
    state.stats.dayEarned = 0;
    state.day += 1;
    state.dayInSeason += 1;
    let events = 0;
    if (state.dayInSeason > DAYS_PER_SEASON) {
      const ended = SEASONS[state.season].name;
      state.season = (state.season + 1) % SEASONS.length;
      state.dayInSeason = 1;
      state.festival = {
        ended,
        arrived: SEASONS[state.season].name,
        harvested: state.stats.seasonHarvested,
        earned: state.stats.seasonEarned,
      };
      state.stats.seasonHarvested = 0;
      state.stats.seasonEarned = 0;
      events |= EVENT_FESTIVAL;
      say(`${ended} ends — the ${SEASONS[state.season].name} Festival begins!`);
    }
    state.weather = rollWeather();
    // A pest may crawl in overnight.
    if (random() < PEST_CHANCE) {
      const planted = plots.filter((p) => p.crop && !p.crop.pest);
      const active = plots.filter((p) => p.crop && p.crop.pest).length;
      if (planted.length > 0 && active < 3) {
        const pick = planted[Math.floor(random() * planted.length)];
        pick.crop.pest = { kind: random() < 0.5 ? 'snail' : 'aphid', daysLeft: PEST_DAYS };
      }
    }
    if (lost > 0) {
      say(`A pest ate ${lost} crop${lost > 1 ? 's' : ''} overnight! Squish pests quickly.`);
      events |= EVENT_CROP_LOST;
    } else if (!(events & EVENT_FESTIVAL)) {
      say(`Day ${state.day} — ${seasonOf(state).name}, ${WEATHERS[state.weather].name}. ${WEATHERS[state.weather].note}.`);
    }
    return events;
  }

  /** One click on a plot: a pest is squished first, otherwise the current tool acts. */
  function clickPlot(index) {
    const plot = plots[index];
    if (!plot) return 0;
    if (plot.crop && plot.crop.pest) return removePest(index);
    if (state.tool === 'plant') return plant(index, CROPS[state.selectedSeed].id);
    if (state.tool === 'water') return water(index);
    return harvest(index);
  }

  function plotRect(index) {
    const col = index % GRID.cols;
    const row = Math.floor(index / GRID.cols);
    return {
      x: GRID.x + col * (GRID.plotW + GRID.gapX),
      y: GRID.y + row * (GRID.plotH + GRID.gapY),
      w: GRID.plotW,
      h: GRID.plotH,
    };
  }

  reset();
  return { state, reset, plant, water, harvest, removePest, sellBasket, buySeed, buyUpgrade, nextDay, clickPlot, plotRect, levelOf: () => levelOf(state), sellPriceOf: (crop) => sellPriceOf(state, crop) };
}
