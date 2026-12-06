# 🦦 Critter Kitchen

A cozy restaurant automation game you can install on your phone. Animal customers come in hungry, and you cook for them by hand at first. Then you build grabbers, conveyors, dispensers, splitters and waiter robots until the kitchen runs itself. After that you open more restaurants.

**Play:** https://amlubinger.github.io/critter-kitchen/

## Install on iPhone
1. Open the link above in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. Launch it from the home screen. It runs full screen and works offline.

## How it plays
- **Five restaurant types:** 🍔 Burger Barn, 🍕 Pizza Parlor, 🍣 Sushi Shack, 🥗 Salad Garden, 🦗 Bug Bistro. Each has its own recipes, and different animals love each one.
- **Cook mode:** tap crates, stations, counters and tables. Your chef walks over and handles things. Stations (🔪 🔥 ♨️) cook by themselves. Two compatible items on a counter combine.
- **Build mode:** place and rotate machines. Drag to lay conveyor lines. Tap a machine to rotate it, set a crate's ingredient, set a grabber's filter, or sell it.
- **Automation:**
  - Grabbers move items from behind them to in front of them, but only when the item fits there.
  - Filters let you sort finished dishes from parts.
  - Belts feed straight into stations, counters, tables and the trash.
  - Waiter bots carry dishes from serving hatches to the animals who ordered them.
- **Many restaurants:** every location keeps running while you're somewhere else. Automated sales keep earning while the app is closed, for up to 8 hours.
- **Chill mode** (⚙️): animals wait forever, which is good for playing while watching a show.

## Customers
The animals are inspired by the ambassador species at Alveus Sanctuary: emu, American crow, blue & gold macaw, African grey, sulcata tortoise, carpet python, blue-tongued skink, red fox, chinchilla, African bullfrog, cow, wolfdog and tarantula. Highland cows and otters are in too. This is a fan-made game and is not affiliated with Alveus Sanctuary.

## Tech
Plain HTML, CSS and JavaScript modules on a canvas. There is no build step. The service worker makes it work offline. Progress is saved in `localStorage`.

Run it locally:
```
python3 -m http.server 8000
```
Then open http://localhost:8000.

When you change files, bump `VERSION` in `sw.js` so installed copies pick up the update.
