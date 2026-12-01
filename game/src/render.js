// Drawing only: the world's state and the current screen in, pixels out. The 1280x480
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. All art is drawn in canvas (no image files): the garden beds, the crops at four
// growth stages, the watering can in hand, the pests, the weather and the panels.

import { CROPS, FIELD, FONT, GRID, PALETTE, SEASONS, UPGRADES, WEATHERS } from './config.js';
import { cropById, isMature, levelOf, seasonOf, sellPriceOf, stageOf } from './world.js';

export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

/** Every clickable rectangle, so the loop can hit-test without duplicating layout. */
export const LAYOUT = {
  nextDay: { x: 1150, y: 432, w: 114, h: 38 },
  shopButton: { x: 1024, y: 432, w: 118, h: 38 },
  sellButton: { x: 1130, y: 220, w: 128, h: 30 },
  toolButtons: [
    { tool: 'plant', x: 1000, y: 66, w: 84, h: 40 },
    { tool: 'water', x: 1088, y: 66, w: 84, h: 40 },
    { tool: 'harvest', x: 1176, y: 66, w: 84, h: 40 },
  ],
  seedChips: [],
  upgradeRows: [],
  shopSeedRows: [],
  shopUpgradeRows: [],
  shopClose: { x: 580, y: 432, w: 120, h: 20 },
  festivalClose: { x: 580, y: 316, w: 120, h: 34 },
};
for (let i = 0; i < 7; i += 1) {
  const row = Math.floor(i / 4);
  const col = i % 4;
  LAYOUT.seedChips.push({ x: 774 + col * 122, y: 144 + row * 32, w: 116, h: 30 });
}
for (let i = 0; i < 4; i += 1) LAYOUT.upgradeRows.push({ x: 774, y: 322 + i * 26, w: 484, h: 24 });
for (let i = 0; i < 7; i += 1) LAYOUT.shopSeedRows.push({ x: 350, y: 110 + i * 28, w: 580, h: 26 });
for (let i = 0; i < 4; i += 1) LAYOUT.shopUpgradeRows.push({ x: 350, y: 326 + i * 25, w: 580, h: 23 });

export function inRect(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function panel(x, y, w, h) {
    roundRect(x, y, w, h, 8);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.stroke();
  }

  /** The watering can, drawn in hand at the cursor and in the tool box. */
  function drawCan(x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.rotate(-0.25);
    // Body
    context.fillStyle = '#5d8aa8';
    roundRect(-16, -12, 30, 26, 5);
    context.fill();
    context.strokeStyle = '#33566e';
    context.lineWidth = 2;
    context.stroke();
    // Spout
    context.strokeStyle = '#5d8aa8';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(12, -4);
    context.lineTo(30, -14);
    context.stroke();
    // Rose head
    context.fillStyle = '#7fb3d5';
    context.beginPath();
    context.arc(32, -15, 5, 0, Math.PI * 2);
    context.fill();
    // Handle
    context.strokeStyle = '#33566e';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(-16, 1, 10, Math.PI * 0.6, Math.PI * 1.5);
    context.stroke();
    // Water shine
    context.fillStyle = '#aed6f1';
    roundRect(-12, -8, 22, 5, 2);
    context.fill();
    context.restore();
  }

  function drawSeedPacket(x, y, scale, color) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = color;
    roundRect(-10, -13, 20, 26, 3);
    context.fill();
    context.strokeStyle = '#3e2723';
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = '#fff';
    context.beginPath();
    context.arc(0, -3, 4, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#2e7d32';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, 1);
    context.lineTo(0, 8);
    context.moveTo(-4, 4);
    context.lineTo(0, 1);
    context.lineTo(4, 4);
    context.stroke();
    context.restore();
  }

  function drawBasketIcon(x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = '#a67c52';
    context.beginPath();
    context.moveTo(-14, -4);
    context.lineTo(14, -4);
    context.lineTo(10, 12);
    context.lineTo(-10, 12);
    context.closePath();
    context.fill();
    context.strokeStyle = '#6d4c41';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, -4, 11, Math.PI, 0);
    context.stroke();
    context.fillStyle = '#e53935';
    context.beginPath();
    context.arc(-6, -6, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fdd835';
    context.beginPath();
    context.arc(5, -7, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  /** One crop at its growth stage, centred on (cx, cy) inside a plot. */
  function drawCrop(crop, cx, cy, time) {
    const def = cropById(crop.type);
    const stage = stageOf(crop);
    if (stage === 0) {
      // Seeds: three dots in the soil.
      context.fillStyle = '#d7ccc8';
      for (const dx of [-14, 0, 14]) {
        context.beginPath();
        context.arc(cx + dx, cy + 8, 3, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    const sway = Math.sin(time * 2 + cx) * 1.5;
    if (stage === 1) {
      // Sprout: two small leaves.
      context.strokeStyle = def.leaf;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx, cy + 12);
      context.quadraticCurveTo(cx - 6, cy - 2, cx - 10, cy - 8);
      context.moveTo(cx, cy + 12);
      context.quadraticCurveTo(cx + 6, cy - 2, cx + 10, cy - 8);
      context.stroke();
      return;
    }
    // Stem
    context.strokeStyle = def.leaf;
    context.lineWidth = stage === 2 ? 3 : 4;
    context.beginPath();
    context.moveTo(cx, cy + 14);
    context.quadraticCurveTo(cx + sway, cy - 2, cx + sway, cy - (stage === 2 ? 10 : 20));
    context.stroke();
    // Leaves
    context.fillStyle = def.leaf;
    for (const side of [-1, 1]) {
      context.beginPath();
      context.ellipse(cx + side * 10 + sway, cy - (stage === 2 ? 2 : 8), 9, 4.5, side * 0.5, 0, Math.PI * 2);
      context.fill();
    }
    if (stage === 2) return;
    // Mature: the crop itself, drawn differently per type.
    const top = cy - 20;
    if (def.id === 'carrot') {
      context.fillStyle = def.fruit;
      context.beginPath();
      context.moveTo(cx - 8, top + 2);
      context.lineTo(cx + 8, top + 2);
      context.lineTo(cx, top + 18);
      context.closePath();
      context.fill();
      context.strokeStyle = '#2e7d32';
      context.lineWidth = 2.5;
      for (const dx of [-6, 0, 6]) {
        context.beginPath();
        context.moveTo(cx + dx, top + 2);
        context.lineTo(cx + dx * 1.4, top - 10);
        context.stroke();
      }
    } else if (def.id === 'lettuce') {
      context.fillStyle = def.fruit;
      for (const [dx, dy, r] of [[-8, 4, 9], [8, 4, 9], [0, -4, 10]]) {
        context.beginPath();
        context.arc(cx + dx, top + dy, r, 0, Math.PI * 2);
        context.fill();
      }
    } else if (def.id === 'tomato') {
      context.fillStyle = def.fruit;
      for (const [dx, dy] of [[-10, 2], [10, 0], [0, 8]]) {
        context.beginPath();
        context.arc(cx + dx, top + dy, 6.5, 0, Math.PI * 2);
        context.fill();
      }
    } else if (def.id === 'sunflower') {
      context.fillStyle = def.fruit;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.ellipse(cx + Math.cos(a) * 11, top + Math.sin(a) * 11, 6, 3.5, a, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#5d4037';
      context.beginPath();
      context.arc(cx, top, 7, 0, Math.PI * 2);
      context.fill();
    } else if (def.id === 'pumpkin') {
      context.fillStyle = def.fruit;
      context.beginPath();
      context.ellipse(cx, top + 8, 20, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#e65100';
      context.lineWidth = 1.5;
      for (const dx of [-9, 0, 9]) {
        context.beginPath();
        context.ellipse(cx + dx * 0.4, top + 8, 4, 14, 0, 0, Math.PI * 2);
        context.stroke();
      }
      context.strokeStyle = '#33691e';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx, top - 6);
      context.lineTo(cx + 3, top - 12);
      context.stroke();
    } else if (def.id === 'strawberry') {
      context.fillStyle = def.fruit;
      for (const [dx, dy] of [[-9, 4], [9, 2], [0, 10], [-3, -4]]) {
        context.beginPath();
        context.arc(cx + dx, top + dy, 5, 0, Math.PI * 2);
        context.fill();
      }
    } else if (def.id === 'melon') {
      context.fillStyle = def.fruit;
      context.beginPath();
      context.ellipse(cx, top + 8, 20, 14, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#f9a825';
      context.lineWidth = 2;
      for (const dx of [-10, 0, 10]) {
        context.beginPath();
        context.moveTo(cx + dx, top - 4);
        context.lineTo(cx + dx, top + 20);
        context.stroke();
      }
    }
    if (isMature(crop)) {
      // Golden sparkle: this one is ready to harvest.
      context.fillStyle = '#ffd54f';
      const tw = 0.6 + 0.4 * Math.sin(time * 4);
      context.globalAlpha = tw;
      context.beginPath();
      context.arc(cx + 26, top - 6, 3.5, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
    }
  }

  function drawPest(pest, cx, cy, time) {
    const bob = Math.sin(time * 3 + cx) * 1.5;
    if (pest.kind === 'snail') {
      context.fillStyle = '#8d6e63';
      context.beginPath();
      context.ellipse(cx, cy + 8 + bob, 12, 5, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#a1887f';
      context.beginPath();
      context.arc(cx - 2, cy + bob, 8, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#5d4037';
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(cx - 2, cy + bob, 4, 0, Math.PI * 1.5);
      context.stroke();
    } else {
      context.fillStyle = '#7cb342';
      for (const [dx, dy] of [[-6, 0], [5, -3], [0, 5]]) {
        context.beginPath();
        context.arc(cx + dx, cy + dy + bob, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.fillStyle = '#c62828';
    context.font = `700 14px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('!', cx + 14, cy - 8 + bob);
  }

  function drawPlot(state, index) {
    const col = index % GRID.cols;
    const row = Math.floor(index / GRID.cols);
    const x = GRID.x + col * (GRID.plotW + GRID.gapX);
    const y = GRID.y + row * (GRID.plotH + GRID.gapY);
    const plot = state.plots[index];
    if (!plot.unlocked) {
      // Locked bed: grass with a little wooden fence.
      context.fillStyle = seasonOf(state).grass;
      roundRect(x, y, GRID.plotW, GRID.plotH, 8);
      context.fill();
      context.fillStyle = '#6d4c41';
      context.fillRect(x + 8, y + GRID.plotH / 2 - 4, GRID.plotW - 16, 6);
      context.fillRect(x + 12, y + GRID.plotH / 2 - 14, 6, 22);
      context.fillRect(x + GRID.plotW - 18, y + GRID.plotH / 2 - 14, 6, 22);
      text('🔒 Locked', x + GRID.plotW / 2, y + GRID.plotH - 10, 11, '#fff', 'center');
      return;
    }
    const wet = plot.crop && plot.crop.moisture > 0;
    context.fillStyle = wet ? PALETTE.soilWet : PALETTE.soilDry;
    roundRect(x, y, GRID.plotW, GRID.plotH, 8);
    context.fill();
    context.strokeStyle = '#4e342e';
    context.lineWidth = 1.5;
    context.stroke();
    // Furrows
    context.strokeStyle = 'rgba(0,0,0,0.18)';
    context.lineWidth = 2;
    for (const fy of [y + 24, y + 48, y + 72]) {
      context.beginPath();
      context.moveTo(x + 8, fy);
      context.lineTo(x + GRID.plotW - 8, fy);
      context.stroke();
    }
    if (plot.crop) {
      drawCrop(plot.crop, x + GRID.plotW / 2, y + GRID.plotH / 2 + 4, state.time);
      // Growth progress bar
      const def = cropById(plot.crop.type);
      const frac = Math.min(1, plot.crop.progress / def.growDays);
      context.fillStyle = 'rgba(0,0,0,0.35)';
      context.fillRect(x + 14, y + GRID.plotH - 12, GRID.plotW - 28, 5);
      context.fillStyle = isMature(plot.crop) ? '#ffd54f' : '#81c784';
      context.fillRect(x + 14, y + GRID.plotH - 12, (GRID.plotW - 28) * frac, 5);
      if (wet) {
        context.fillStyle = '#4fc3f7';
        context.beginPath();
        context.arc(x + GRID.plotW - 12, y + 12, 4, 0, Math.PI * 2);
        context.fill();
      }
      if (plot.crop.pest) drawPest(plot.crop.pest, x + 24, y + 16, state.time);
    }
  }

  function drawTopBar(state) {
    panel(0, 0, FIELD.width, 50);
    const season = seasonOf(state);
    text('🌱 VERDANT ACRES', 16, 32, 20, PALETTE.text, 'left', true);
    text(`🪙 ${state.coins} coins`, 250, 31, 16, PALETTE.gold, 'left', true);
    const level = levelOf(state);
    text(`Lv ${level}`, 380, 31, 16, PALETTE.text, 'left', true);
    const xpInLevel = state.xp % 25;
    context.fillStyle = '#d7ccc8';
    context.fillRect(430, 22, 110, 10);
    context.fillStyle = '#66bb6a';
    context.fillRect(430, 22, 110 * (xpInLevel / 25), 10);
    text(`${xpInLevel}/25 XP`, 546, 31, 12, PALETTE.muted, 'left');
    const daysLeft = 10 - state.dayInSeason;
    text(
      `${season.name === 'Spring' ? '🌸' : season.name === 'Summer' ? '☀️' : season.name === 'Autumn' ? '🍂' : '⛄'} ${season.name} · Day ${state.dayInSeason}/10 · ${daysLeft} day${daysLeft === 1 ? '' : 's'} left`,
      795, 31, 16, PALETTE.text, 'center', true,
    );
    const weather = WEATHERS[state.weather];
    text(`${weather.icon} ${weather.name}`, 1085, 31, 16, PALETTE.text, 'center');
    if (state.weather === 'sunny') {
      // The sun lives in the top bar beside the weather, never on a garden bed.
      context.fillStyle = '#ffeb3b';
      context.beginPath();
      context.arc(985, 25, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#ffeb3b';
      context.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(985 + Math.cos(a) * 12, 25 + Math.sin(a) * 12);
        context.lineTo(985 + Math.cos(a) * 16, 25 + Math.sin(a) * 16);
        context.stroke();
      }
    }
    text(state.muted ? '🔇 Muted' : '🔊 Sound', 1215, 31, 14, PALETTE.muted, 'center');
  }

  function drawToolBox(state) {
    panel(768, 58, 496, 56);
    text('IN HAND', 782, 78, 12, PALETTE.muted, 'left', true);
    drawCan(812, 96, 1.0);
    const toolName = state.tool === 'water' ? 'Watering Can' : state.tool === 'plant' ? `${cropById(CROPS[state.selectedSeed].id).name} Seeds` : 'Harvest Basket';
    text(toolName, 852, 84, 16, PALETTE.text, 'left', true);
    text(state.tool === 'water' ? 'Click a plot to water it' : state.tool === 'plant' ? 'Click a plot to plant' : 'Click a ripe crop to pick it', 852, 102, 12, PALETTE.muted, 'left');
    for (const button of LAYOUT.toolButtons) {
      const active = state.tool === button.tool;
      roundRect(button.x, button.y, button.w, button.h, 6);
      context.fillStyle = active ? PALETTE.button : '#efebe9';
      context.fill();
      context.strokeStyle = active ? PALETTE.buttonEdge : '#bcaaa4';
      context.lineWidth = 1.5;
      context.stroke();
      const label = button.tool === 'plant' ? '🌱 Plant' : button.tool === 'water' ? '💧 Can  Q' : '🧺 Pick  E';
      text(label, button.x + button.w / 2, button.y + 25, 14, active ? '#fff' : PALETTE.text, 'center', active);
    }
  }

  function drawSeedPouch(state) {
    panel(768, 120, 496, 88);
    text('🌱 SEED POUCH — click a seed, then a plot', 782, 140, 13, PALETTE.text, 'left', true);
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const rect = LAYOUT.seedChips[i];
      const selected = state.selectedSeed === i && state.tool === 'plant';
      const locked = levelOf(state) < crop.unlockLevel;
      roundRect(rect.x, rect.y, rect.w, rect.h, 6);
      context.fillStyle = selected ? '#c8e6c9' : locked ? '#eceff1' : '#fff';
      context.fill();
      context.strokeStyle = selected ? PALETTE.buttonEdge : '#bcaaa4';
      context.lineWidth = selected ? 2.5 : 1.5;
      context.stroke();
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.arc(rect.x + 14, rect.y + 15, 6, 0, Math.PI * 2);
      context.fill();
      const label = locked ? `${crop.name} Lv${crop.unlockLevel}` : `${crop.key} ${crop.name} ×${state.seeds[crop.id]}`;
      text(label, rect.x + 24, rect.y + 19, locked ? 11 : 12, locked ? PALETTE.muted : PALETTE.text, 'left', selected);
    }
  }

  function drawBasket(state) {
    panel(768, 214, 496, 78);
    text('🧺 HARVEST BASKET', 782, 234, 13, PALETTE.text, 'left', true);
    let total = 0;
    let worth = 0;
    let x = 782;
    for (const crop of CROPS) {
      const n = state.basket[crop.id];
      total += n;
      worth += n * sellPriceOf(state, crop);
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(x + 5, 256, 5, 0, Math.PI * 2);
      context.fill();
      text(`${crop.name.slice(0, 4)} ${n}`, x + 13, 260, 11, PALETTE.text, 'left');
      x += 62;
    }
    text(total === 0 ? 'Empty — harvest ripe crops to fill it.' : `${total} crops · worth ${worth} coins`, 782, 282, 12, PALETTE.muted, 'left');
    roundRect(LAYOUT.sellButton.x, LAYOUT.sellButton.y, LAYOUT.sellButton.w, LAYOUT.sellButton.h, 6);
    context.fillStyle = total > 0 ? '#ffd54f' : '#efebe9';
    context.fill();
    context.strokeStyle = '#b8860b';
    context.lineWidth = 1.5;
    context.stroke();
    text(`💰 Sell all  G`, LAYOUT.sellButton.x + LAYOUT.sellButton.w / 2, LAYOUT.sellButton.y + 21, 14, '#3e2723', 'center', true);
  }

  function drawUpgrades(state) {
    panel(768, 298, 496, 128);
    text('⬆ UPGRADES — click a row to buy', 782, 318, 13, PALETTE.text, 'left', true);
    for (let i = 0; i < UPGRADES.length; i += 1) {
      const def = UPGRADES[i];
      const rect = LAYOUT.upgradeRows[i];
      const owned = def.id === 'bigcan' ? state.upgrades.bigcan : def.id === 'sprinkler' ? state.upgrades.sprinkler : def.id === 'beds' ? state.upgrades.beds >= 2 : false;
      const affordable = state.coins >= def.cost;
      roundRect(rect.x, rect.y, rect.w, rect.h, 5);
      context.fillStyle = owned ? '#e8f5e9' : affordable ? '#fff' : '#fafafa';
      context.fill();
      context.strokeStyle = '#d7ccc8';
      context.lineWidth = 1;
      context.stroke();
      text(def.name, rect.x + 8, rect.y + 17, 12, PALETTE.text, 'left', true);
      text(def.desc, rect.x + 150, rect.y + 17, 11, PALETTE.muted, 'left');
      text(owned ? '✓ Owned' : def.id === 'beds' ? `${def.cost}c (${state.upgrades.beds}/2)` : `${def.cost}c`, rect.x + rect.w - 8, rect.y + 17, 12, owned ? '#2e7d32' : affordable ? PALETTE.gold : PALETTE.muted, 'right', true);
    }
  }

  function drawBottomBar(state) {
    panel(0, 426, FIELD.width, 50);
    text(state.message, 16, 446, 14, PALETTE.text, 'left');
    text('1–7 seeds · Q can · E harvest · B shop · G sell · Space next day · Arrows + Enter tend a plot · P pause · M mute', 16, 468, 12, PALETTE.muted, 'left');
    roundRect(LAYOUT.shopButton.x, LAYOUT.shopButton.y, LAYOUT.shopButton.w, LAYOUT.shopButton.h, 8);
    context.fillStyle = '#ffb74d';
    context.fill();
    context.strokeStyle = '#e65100';
    context.lineWidth = 2;
    context.stroke();
    text('🛒 Shop (B)', LAYOUT.shopButton.x + LAYOUT.shopButton.w / 2, LAYOUT.shopButton.y + 25, 14, '#3e2723', 'center', true);
    roundRect(LAYOUT.nextDay.x, LAYOUT.nextDay.y, LAYOUT.nextDay.w, LAYOUT.nextDay.h, 8);
    context.fillStyle = PALETTE.button;
    context.fill();
    context.strokeStyle = PALETTE.buttonEdge;
    context.lineWidth = 2;
    context.stroke();
    text('▶ Next Day', LAYOUT.nextDay.x + LAYOUT.nextDay.w / 2, LAYOUT.nextDay.y + 25, 15, '#fff', 'center', true);
    text(`Harvested ${state.stats.harvested} · Earned ${state.stats.earned}c · Best day ${state.stats.bestDay}c`, 1010, 456, 12, PALETTE.muted, 'right');
  }

  function drawWeatherOverlay(state) {
    const t = state.time;
    if (state.weather === 'rain') {
      context.strokeStyle = 'rgba(100,149,237,0.55)';
      context.lineWidth = 2;
      for (let i = 0; i < 40; i += 1) {
        const x = (i * 67 + t * 220) % 1300 - 10;
        const y = (i * 113 + t * 420) % 500 - 20;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - 6, y + 16);
        context.stroke();
      }
    } else if (state.weather === 'frost') {
      context.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 36; i += 1) {
        const x = (i * 97 + t * 30) % 1300 - 10;
        const y = (i * 71 + t * 60) % 500 - 10;
        context.beginPath();
        context.arc(x, y, 2.5, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Sunny days get no field overlay: the sun is drawn in the top bar instead,
    // so it never sits on a garden bed.
  }
  function drawShop(state) {
    context.fillStyle = 'rgba(30,20,10,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(330, 24, 620, 432);
    text('🛒 Garden Shop', 640, 62, 26, PALETTE.text, 'center', true);
    text(`You have 🪙 ${state.coins} coins — seeds grow into money!`, 640, 86, 14, PALETTE.muted, 'center');
    text('SEEDS', 350, 106, 13, PALETTE.text, 'left', true);
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const rect = LAYOUT.shopSeedRows[i];
      const locked = levelOf(state) < crop.unlockLevel;
      const affordable = state.coins >= crop.seedCost;
      roundRect(rect.x, rect.y, rect.w, rect.h, 5);
      context.fillStyle = locked ? '#eceff1' : affordable ? '#fff' : '#fafafa';
      context.fill();
      context.strokeStyle = '#d7ccc8';
      context.lineWidth = 1;
      context.stroke();
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(rect.x + 14, rect.y + 13, 6, 0, Math.PI * 2);
      context.fill();
      text(`${crop.key} ${crop.name}`, rect.x + 28, rect.y + 18, 13, locked ? PALETTE.muted : PALETTE.text, 'left', true);
      text(`${crop.growDays} days · sells ${sellPriceOf(state, crop)}c${crop.season === state.season ? ' ★ in season!' : ''}`, rect.x + 180, rect.y + 18, 12, PALETTE.muted, 'left');
      text(locked ? `Lv ${crop.unlockLevel}` : `${crop.seedCost}c · Buy`, rect.x + rect.w - 10, rect.y + 18, 12, locked ? PALETTE.muted : PALETTE.gold, 'right', true);
    }
    text('UPGRADES', 350, 322, 13, PALETTE.text, 'left', true);
    for (let i = 0; i < UPGRADES.length; i += 1) {
      const def = UPGRADES[i];
      const rect = LAYOUT.shopUpgradeRows[i];
      const owned = def.id === 'bigcan' ? state.upgrades.bigcan : def.id === 'sprinkler' ? state.upgrades.sprinkler : def.id === 'beds' ? state.upgrades.beds >= 2 : false;
      roundRect(rect.x, rect.y, rect.w, rect.h, 5);
      context.fillStyle = '#fff';
      context.fill();
      context.strokeStyle = '#d7ccc8';
      context.lineWidth = 1;
      context.stroke();
      text(def.name, rect.x + 8, rect.y + 16, 12, PALETTE.text, 'left', true);
      text(def.desc, rect.x + 160, rect.y + 16, 11, PALETTE.muted, 'left');
      text(owned ? '✓ Owned' : `${def.cost}c · Buy`, rect.x + rect.w - 10, rect.y + 16, 12, owned ? '#2e7d32' : PALETTE.gold, 'right', true);
    }
    roundRect(LAYOUT.shopClose.x, LAYOUT.shopClose.y, LAYOUT.shopClose.w, LAYOUT.shopClose.h, 6);
    context.fillStyle = PALETTE.button;
    context.fill();
    text('Close (B)', LAYOUT.shopClose.x + LAYOUT.shopClose.w / 2, LAYOUT.shopClose.y + 15, 13, '#fff', 'center', true);
  }

  function drawFestival(state) {
    const fest = state.festival;
    if (!fest) return;
    context.fillStyle = 'rgba(30,20,10,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(390, 110, 500, 240);
    text(`🎉 ${fest.ended} Festival!`, 640, 156, 28, PALETTE.text, 'center', true);
    text(`Welcome to ${fest.arrived}!`, 640, 190, 16, PALETTE.muted, 'center');
    text(`Last season you harvested ${fest.harvested} crops`, 640, 228, 16, PALETTE.text, 'center');
    text(`and earned ${fest.earned} coins from the market.`, 640, 252, 16, PALETTE.text, 'center');
    text(`Garden level ${levelOf(state)} · ${state.stats.harvested} crops harvested in all`, 640, 284, 14, PALETTE.muted, 'center');
    roundRect(LAYOUT.festivalClose.x, LAYOUT.festivalClose.y, LAYOUT.festivalClose.w, LAYOUT.festivalClose.h, 6);
    context.fillStyle = PALETTE.button;
    context.fill();
    text('Keep Gardening', LAYOUT.festivalClose.x + LAYOUT.festivalClose.w / 2, LAYOUT.festivalClose.y + 22, 14, '#fff', 'center', true);
  }

  /** Paint one frame: the field, the garden, the side panels and the HUD, then any overlay. */
  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#2e4a2f';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const season = seasonOf(state);
    context.fillStyle = season.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = season.grass;
    context.fillRect(0, 54, FIELD.width, FIELD.height - 54);
    for (let index = 0; index < state.plots.length; index += 1) drawPlot(state, index);
    // The keyboard plot cursor: a gold frame around the bed the arrow keys picked.
    if (state.plotCursor.visible) {
      const rect = {
        x: GRID.x + (state.plotCursor.index % GRID.cols) * (GRID.plotW + GRID.gapX),
        y: GRID.y + Math.floor(state.plotCursor.index / GRID.cols) * (GRID.plotH + GRID.gapY),
        w: GRID.plotW,
        h: GRID.plotH,
      };
      roundRect(rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 10);
      context.strokeStyle = '#ffd54f';
      context.lineWidth = 3;
      context.stroke();
      roundRect(rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 10);
      context.strokeStyle = 'rgba(255,255,255,0.85)';
      context.lineWidth = 1;
      context.stroke();
    }
    drawWeatherOverlay(state);
    drawTopBar(state);
    drawToolBox(state);
    drawSeedPouch(state);
    drawBasket(state);
    drawUpgrades(state);
    drawBottomBar(state);
    // The watering can in hand, always at the cursor (with the active tool's badge).
    if (state.cursor.visible) {
      const c = state.cursor;
      drawCan(c.x, c.y - 6, 1.1);
      if (state.tool === 'plant') drawSeedPacket(c.x + 26, c.y + 14, 0.9, cropById(CROPS[state.selectedSeed].id).leaf);
      else if (state.tool === 'harvest') drawBasketIcon(c.x + 26, c.y + 14, 0.9);
      if (state.splash && state.splash.t > 0) {
        context.fillStyle = 'rgba(79,195,247,0.8)';
        for (const [dx, dy] of [[-12, 0], [0, 6], [12, 2], [-4, 10], [8, 12]]) {
          context.beginPath();
          context.arc(state.splash.x + dx, state.splash.y + dy + (0.6 - state.splash.t) * 30, 3, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
    if (state.shopOpen) drawShop(state);
    if (state.festival) drawFestival(state);
    if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(30,20,10,0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      text('Paused', FIELD.width / 2, 220, 44, '#fff', 'center', true);
      text('Press P to keep gardening', FIELD.width / 2, 258, 18, '#fff', 'center');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, inRect };
}
