// Every tuning number, crop, season and colour in one place. The playfield is a fixed
// 1280x480 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. Verdant Acres is an original gardening game: plant, water, harvest,
// sell, and grow your garden through four seasons.

export const FIELD = { width: 1280, height: 480 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Days in one season; the year runs Spring -> Summer -> Autumn -> Winter. */
export const DAYS_PER_SEASON = 10;

export const SEASONS = [
  { name: 'Spring', color: '#7ec850', sky: '#bfe8a8', soil: '#6b4a2b', grass: '#69b455' },
  { name: 'Summer', color: '#e8a13c', sky: '#ffe9a8', soil: '#7a5230', grass: '#4da34a' },
  { name: 'Autumn', color: '#d97b2f', sky: '#f2c98f', soil: '#6e4526', grass: '#a8873f' },
  { name: 'Winter', color: '#7fa8c9', sky: '#dfe9f2', soil: '#5d4030', grass: '#8fae8b' },
];

/** Weather rolled each morning; it changes how the day plays. */
export const WEATHERS = {
  sunny: { name: 'Sunny', icon: '☀', growth: 2, note: 'Crops grow twice as fast when watered' },
  rain: { name: 'Rain', icon: '🌧', growth: 1, note: 'Rain waters every plot for free' },
  cloudy: { name: 'Cloudy', icon: '☁', growth: 1, note: 'A calm, ordinary day' },
  drought: { name: 'Drought', icon: '🔥', growth: 1, note: 'Plots dry out twice as fast' },
  frost: { name: 'Frost', icon: '❄', growth: 0.5, note: 'Frost slows all growth to half speed' },
};

/**
 * The seven crops. growDays is watered days to maturity; waterNeed is only flavour for the
 * shop text (every crop needs water to grow). season is the crop's favourite season: its
 * harvest sells for 1.5x while that season lasts. unlockLevel gates the seed in the shop.
 */
export const CROPS = [
  { id: 'carrot', name: 'Carrot', key: '1', growDays: 3, seedCost: 2, sell: 6, season: 0, unlockLevel: 1, leaf: '#3f9e4d', fruit: '#e8722a', body: '#e8722a' },
  { id: 'lettuce', name: 'Lettuce', key: '2', growDays: 2, seedCost: 2, sell: 5, season: 0, unlockLevel: 1, leaf: '#7ed957', fruit: '#7ed957', body: '#5cb85c' },
  { id: 'tomato', name: 'Tomato', key: '3', growDays: 4, seedCost: 4, sell: 12, season: 1, unlockLevel: 2, leaf: '#2f7d32', fruit: '#e53935', body: '#e53935' },
  { id: 'sunflower', name: 'Sunflower', key: '4', growDays: 5, seedCost: 6, sell: 18, season: 1, unlockLevel: 2, leaf: '#558b2f', fruit: '#fdd835', body: '#fdd835' },
  { id: 'pumpkin', name: 'Pumpkin', key: '5', growDays: 6, seedCost: 8, sell: 25, season: 2, unlockLevel: 3, leaf: '#33691e', fruit: '#fb8c00', body: '#fb8c00' },
  { id: 'strawberry', name: 'Strawberry', key: '6', growDays: 5, seedCost: 7, sell: 20, season: 1, unlockLevel: 4, leaf: '#2e7d32', fruit: '#e91e63', body: '#e91e63' },
  { id: 'melon', name: 'Golden Melon', key: '7', growDays: 8, seedCost: 15, sell: 50, season: 2, unlockLevel: 5, leaf: '#1b5e20', fruit: '#ffd54f', body: '#ffd54f' },
];

/** The garden bed: 6 columns by 4 rows of plots. */
export const GRID = { cols: 6, rows: 4, x: 16, y: 58, plotW: 116, plotH: 86, gapX: 8, gapY: 8 };

/** Plots unlocked at the start; each Extra Beds purchase unlocks six more. */
export const START_BEDS = 12;
export const BEDS_PER_UPGRADE = 6;

/** The four upgrades in the shop. fertilizer is instant: +1 growth on every planted crop. */
export const UPGRADES = [
  { id: 'bigcan', name: 'Big Watering Can', cost: 40, desc: 'Waters 3 plots at once' },
  { id: 'sprinkler', name: 'Sprinkler', cost: 80, desc: 'Auto-waters the top row each morning' },
  { id: 'fertilizer', name: 'Fertilizer', cost: 30, desc: '+1 growth on every planted crop, now' },
  { id: 'beds', name: 'Extra Beds', cost: 60, desc: 'Unlocks 6 more garden plots' },
];

/** XP: 25 per garden level. */
export const XP_PER_LEVEL = 25;

/** A pest eats 1 growth a day and leaves after this many days if not squished. */
export const PEST_DAYS = 2;
/** Chance each morning that a new pest crawls onto a planted plot (at most 3 at once). */
export const PEST_CHANCE = 0.3;

export const PALETTE = {
  panel: '#fff8e7',
  panelEdge: '#8d6e63',
  text: '#3e2723',
  muted: '#8d6e63',
  gold: '#b8860b',
  coin: '#f2c94c',
  button: '#66bb6a',
  buttonEdge: '#2e7d32',
  danger: '#c62828',
  water: '#29b6f6',
  soilDry: '#8d6e63',
  soilWet: '#5d4037',
  locked: '#558b2f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best garden stats are kept between visits (this browser only). */
export const BEST_KEY = 'verdant-acres.best';

/** Where the mute choice is kept, so a muted garden stays muted on the next visit. */
export const MUTE_KEY = 'verdant-acres.muted';
