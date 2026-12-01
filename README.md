[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/NathaniaQuentin/gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/NathaniaQuentin/gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

# Verdant Acres

**Verdant Acres** is an original gardening game that runs offline in a desktop browser
from its own files. You inherit a patch of garden beds and grow it through four
seasons — Spring, Summer, Autumn and Winter, ten days each. Plant seeds, water the
beds with your can, watch crops grow through four visible stages, chase off snails
and aphids, harvest what is ripe, and sell it at the market to buy better seeds and
upgrades. Crops pay off on different schedules, each has a favourite season that
pays 1.5×, and the weather each morning — sun, rain, drought or frost — changes how
the day plays. There is no game over: every season ends with a Festival summary, and
your best garden is kept between visits.

## How to play

| Action | How |
|---|---|
| Plant a seed | Pick a seed in the Seed Pouch (keys 1–7 or click), then click an empty bed |
| Plant, water or harvest with the keyboard | Arrow keys move the gold plot cursor, Enter tends that plot (plants, waters, harvests, or squishes a pest) |
| Water a plot | Switch to the watering can (Q) and click a planted plot |
| Harvest a crop | Switch to harvest mode (E) and click a ripe, gold-sparkled crop |
| Sell the harvest | Click **Sell all** in the Harvest Basket, or press G |
| Next day | Click **Next Day** or press Space — crops grow only when watered |
| Open the shop | Click **Shop** or press B — buy seeds and upgrades with coins |
| Pause | P |
| Mute | M — your mute choice is remembered between visits |

Crops only grow on days their soil is wet, so water every morning. Rain waters
everything for free, sunshine doubles growth on watered plots, drought dries the
soil twice as fast, and winter frost halves growth. A pest nibbles 1 growth a day:
a watered crop is only nibbled back to a seed, but a dry crop can be eaten whole,
so keep the beds watered and click a pest (or press Enter on it with the plot
cursor) to squish it. Earn XP by planting,
watering, harvesting and selling; each garden level unlocks new seeds, and the shop
sells a bigger watering can (3 plots at once), a sprinkler (auto-waters the top row),
fertilizer (instant +1 growth everywhere) and extra beds (up to 24 plots).

## What's inside

- `game/index.html` — the page; everything else is a file under `game/`, no network
- `game/src/config.js` — crops, seasons, weather, upgrades and all tuning numbers
- `game/src/world.js` — the rules: growth, water, seasons, pests, economy, levels
- `game/src/render.js` — all the drawing: beds, crops at four stages, the watering can in hand, weather, HUD, shop and festival panels
- `game/src/input.js` — keyboard and pointer input
- `game/src/audio.js` — synthesized Web Audio effects (planting plip, watering splash, harvest chime, coin, birdsong) — no audio files, no human voice
- `game/src/shots.js` — deterministic screenshot scenes that play the real rules forward
- `game/src/main.js` — boot, the game loop, and the `?shot=` staging hook
- `main.ts` — the Node 22 program that hands the game in (copies `game/` and `screenshots/` to `/output` and writes `dossier.json`)
- `serve.ts` — a tiny static server for local play-testing

Play it locally with `node serve.ts`, then open http://localhost:8080.

## Screenshots

Real renders of the game's own code, staged deterministically with `?shot=…&seed=7`:

![Spring — the garden in mid-growth](screenshots/1-spring.jpg)
![Summer — harvest time](screenshots/2-summer.jpg)
![The garden shop](screenshots/3-shop.jpg)
![Autumn rain — and a snail to squish](screenshots/4-autumn.jpg)

## License

MIT — see [LICENSE](LICENSE).
