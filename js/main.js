// ---------------------------------------------------------------------------
// Critter Kitchen: UI, input, game loop
// ---------------------------------------------------------------------------
import {
  ITEMS, OBJECTS, BUILD_ORDER, RESTAURANTS, ANIMALS, UPGRADES, UPGRADE_MAX, STATIONS, DIR_ARROWS, DIRS,
  recipeSteps, GRID_W, GRID_H,
} from './data.js';
import {
  G, events, tick, newRestaurant, buyLocation, nextLocationCost, objAt, canBuild, buildObj, sellObj,
  restaurantItems, restaurantIngredients, unlockDish, menuEntry, chefTap, upgradeCost, buyUpgrade,
  save, load, resetSave, offlineEarnings, rates, inBounds,
} from './sim.js';
import { initRenderer, resize, draw, screenToTile, addPopup, view } from './render.js';

const $ = s => document.querySelector(s);
const ui = { mode: 'play', tool: null, dir: 1, hover: null, hoverOk: false, selected: null, tapMark: null };
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k' : Math.floor(n).toLocaleString();
const R = () => G.restaurants[G.active];
const itemLabel = id => `${ITEMS[id].e}${ITEMS[id].b ? '<small>' + ITEMS[id].b + '</small>' : ''}`;
const itemInline = id => `<span class="st">${ITEMS[id].e}${ITEMS[id].b || ''} ${ITEMS[id].n}</span>`;

// ---------- sound (tiny synth, no files) ----------
let actx = null;
function unlockAudio() {
  if (actx) return;
  try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
}
function beep(freqs, dur = 0.08, type = 'sine', vol = 0.06) {
  if (!G.sound || !actx) return;
  let t = actx.currentTime;
  for (const f of freqs) {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur);
    t += dur * 0.8;
  }
}
const sfx = {
  coin: () => beep([988, 1319], 0.09, 'triangle'),
  place: () => beep([520], 0.05, 'square', 0.03),
  nope: () => beep([180], 0.1, 'sawtooth', 0.03),
  combine: () => beep([660, 880], 0.06, 'triangle', 0.04),
  buy: () => beep([523, 659, 784], 0.07, 'triangle'),
  done: () => beep([1200], 0.04, 'sine', 0.02),
};

// ---------- toast & ticker ----------
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800);
}
function tickerChip(text) {
  const tk = $('#ticker');
  const c = document.createElement('div');
  c.className = 'chip'; c.textContent = text;
  tk.appendChild(c);
  while (tk.children.length > 3) tk.firstChild.remove();
  setTimeout(() => c.remove(), 2700);
}

// ---------- HUD ----------
let lastCoins = -1;
function updateHUD() {
  const r = R();
  if (Math.floor(G.coins) !== lastCoins) {
    const up = G.coins > lastCoins && lastCoins >= 0;
    lastCoins = Math.floor(G.coins);
    $('#coinVal').textContent = fmt(G.coins);
    if (up) { const c = $('#coins'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
    if (ui.mode === 'build') refreshPaletteAfford();
  }
  if (!r) return;
  const T = RESTAURANTS[r.type];
  $('#restEmoji').textContent = T.e;
  $('#restName').textContent = r.name;
  const stars = '★'.repeat(Math.round(r.rep)) + '☆'.repeat(5 - Math.round(r.rep));
  const others = G.restaurants.length > 1 ? ` · ${G.restaurants.length} locations` : '';
  $('#restStars').textContent = `${stars} · $${fmt(rates(r).perMin)}/min${others}`;
}

// ---------- tutorial hints ----------
const TUT = [
  { text: 'Tap a 📦 crate to pick up an ingredient.', done: () => !!R().chef.held },
  { text: 'Tap a station or counter to put it down. Stations cook by themselves!', done: () => [...R().objs.values()].some(o => o.item) },
  { text: 'Combine items on a counter, then carry the dish to the animal\'s table 🍽️', done: () => G.served > 0 },
  { text: 'Yum! Now open 🛠️ Build and place a 🦾 Grabber to start automating.', done: () => [...R().objs.values()].some(o => o.t === 'grabber') },
  { text: 'Grabbers take from BEHIND and drop IN FRONT. Try: crate → grabber → stove.', done: () => G.restaurants.some(r => r.log.some(l => l[2])) },
  { text: 'An automated sale! 🎉 Automation keeps earning even when the app is closed.', done: () => G.restaurants.length > 1 || G.coins > 600 },
  { text: 'Open more restaurants from the 🏠 menu up top. Each one runs on its own!', done: () => G.restaurants.length > 1 },
];
let tutShownAt = 0;
function updateHint() {
  const h = $('#hint');
  if (G.tutorialDone || G.tut >= TUT.length) { h.innerHTML = ''; G.tutorialDone = true; return; }
  G.tut = G.tut || 0;
  for (let i = TUT.length - 1; i >= G.tut; i--) if (TUT[i].done()) { G.tut = i + 1; break; }
  if (G.tut >= TUT.length) { G.tutorialDone = true; h.innerHTML = ''; return; }
  const txt = TUT[G.tut].text;
  if (h.dataset.t !== txt) { h.dataset.t = txt; h.innerHTML = `<span>${txt}</span>`; }
}

// ---------- modes & palette ----------
function setMode(m) {
  ui.mode = m;
  ui.tool = null; ui.selected = null; hidePop();
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.act === m));
  $('#palette').hidden = m !== 'build';
  if (m === 'build') buildPalette();
  requestAnimationFrame(() => { resize(); });
}

function buildPalette() {
  const el = $('#paletteItems');
  el.innerHTML = '';
  const rot = document.createElement('button');
  rot.className = 'pal rot';
  rot.innerHTML = `<span class="em">${DIR_ARROWS[ui.dir]}</span>Facing<span class="cost">tap ↻</span>`;
  rot.onclick = () => { ui.dir = (ui.dir + 1) % 4; buildPalette(); };
  el.appendChild(rot);
  for (const t of BUILD_ORDER) {
    const d = OBJECTS[t];
    const b = document.createElement('button');
    b.className = 'pal' + (ui.tool === t ? ' sel' : '');
    b.dataset.t = t;
    b.innerHTML = `<span class="em">${d.e}</span>${d.n.replace('Chopping Board', 'Chopper').replace('Serving Hatch', 'Hatch').replace('Supply Crate', 'Crate')}<span class="cost">$${d.cost}</span>`;
    b.onclick = () => {
      ui.tool = ui.tool === t ? null : t;
      ui.selected = null; hidePop();
      buildPalette();
      if (ui.tool) toast(`${d.e} ${d.desc}`);
    };
    el.appendChild(b);
  }
  refreshPaletteAfford();
}
function refreshPaletteAfford() {
  document.querySelectorAll('.pal[data-t]').forEach(b => b.classList.toggle('poor', OBJECTS[b.dataset.t].cost > G.coins));
}

// ---------- object popover (build mode) ----------
function hidePop() { $('#pop').hidden = true; ui.selected = null; }
function showPop(o, sub) {
  const r = R();
  ui.selected = o;
  const d = OBJECTS[o.t];
  const p = $('#pop');
  p.hidden = false;
  let html = `<div class="row"><span class="big">${d.e}</span><div class="grow"><div class="t">${d.n}</div><div class="s">${d.desc}</div></div><button class="x" data-a="close">✕</button></div>`;
  if (sub === 'ing') {
    const ings = restaurantIngredients(r);
    html += `<div class="s" style="margin-top:6px">Choose ingredient:</div><div class="pick">` +
      ings.map(i => `<button data-ing="${i}" class="${o.cfg.ing === i ? 'sel' : ''}" title="${ITEMS[i].n}">${itemLabel(i)}</button>`).join('') + '</div>';
  } else if (sub === 'filter') {
    const items = restaurantItems(r);
    html += `<div class="s" style="margin-top:6px">Only move this item:</div><div class="pick"><button class="any ${!o.cfg.filter ? 'sel' : ''}" data-filter="">Anything</button>` +
      items.map(i => `<button data-filter="${i}" class="${o.cfg.filter === i ? 'sel' : ''}" title="${ITEMS[i].n}">${itemLabel(i)}</button>`).join('') + '</div>';
  } else {
    html += '<div class="acts">';
    if (d.dir) html += `<button class="btn alt" data-a="rot">↻ Rotate ${DIR_ARROWS[o.dir]}</button>`;
    if (o.t === 'crate' || o.t === 'dispenser') html += `<button class="btn alt" data-a="ing">${o.cfg.ing ? ITEMS[o.cfg.ing].e : '❓'} Ingredient</button>`;
    if (o.t === 'grabber') html += `<button class="btn alt" data-a="filter">🎯 Filter: ${o.cfg.filter ? ITEMS[o.cfg.filter].e : 'Any'}</button>`;
    html += `<button class="btn ghost" data-a="sell">💰 Sell +$${Math.floor(d.cost * 0.75)}</button></div>`;
  }
  p.innerHTML = html;
  p.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.a === 'close') return hidePop();
    if (b.dataset.a === 'rot') { o.dir = (o.dir + 1) % 4; ui.dir = o.dir; sfx.place(); return showPop(o); }
    if (b.dataset.a === 'ing') return showPop(o, 'ing');
    if (b.dataset.a === 'filter') return showPop(o, 'filter');
    if (b.dataset.a === 'sell') { const g = sellObj(r, o); sfx.coin(); toast(`Sold for $${g}`); return hidePop(); }
    if (b.dataset.ing !== undefined) { o.cfg.ing = b.dataset.ing; sfx.place(); return showPop(o); }
    if (b.dataset.filter !== undefined) { o.cfg.filter = b.dataset.filter || null; sfx.place(); return showPop(o); }
  };
}

// ---------- input ----------
const cv = $('#cv');
let down = null;
function evPos(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

cv.addEventListener('pointerdown', e => {
  unlockAudio();
  cv.setPointerCapture?.(e.pointerId);
  const p = evPos(e);
  const t = screenToTile(p.x, p.y);
  down = { p, t, moved: false, paint: null };
  if (ui.mode === 'build' && (ui.tool === 'conveyor' || ui.tool === 'splitter') && canBuild(R(), t.x, t.y)) {
    down.paint = { last: null };
  }
  if (ui.mode === 'build') { ui.hover = t; ui.hoverOk = canBuild(R(), t.x, t.y); }
});
cv.addEventListener('pointermove', e => {
  if (!down) return;
  const p = evPos(e);
  if (Math.hypot(p.x - down.p.x, p.y - down.p.y) > 10) down.moved = true;
  const t = screenToTile(p.x, p.y);
  if (ui.mode === 'build') { ui.hover = t; ui.hoverOk = canBuild(R(), t.x, t.y); }
  if (down.paint && down.moved) {
    const pt = down.paint;
    if (!pt.last) { // place first tile at drag start
      const o = placeTool(down.t.x, down.t.y, ui.dir, true);
      if (!o) { down.paint = null; return; }
      pt.last = o;
    }
    const L = pt.last;
    const dx = t.x - L.x, dy = t.y - L.y;
    if ((dx || dy) && Math.abs(dx) + Math.abs(dy) === 1) {
      const dir = DIRS.findIndex(([a, b]) => a === dx && b === dy);
      L.dir = dir; ui.dir = dir;
      const ex = objAt(R(), t.x, t.y);
      if (ex && (ex.t === 'conveyor' || ex.t === 'splitter')) { pt.last = ex; ex.dir = dir; }
      else {
        const o = placeTool(t.x, t.y, dir, true);
        if (o) pt.last = o; else down.paint = null;
      }
    }
  }
});
cv.addEventListener('pointerup', e => {
  if (!down) return;
  const d = down; down = null;
  ui.hover = null;
  if (d.paint && d.paint.last) { buildPalette(); return; }
  if (d.moved) return;
  onTap(d.t.x, d.t.y);
});
cv.addEventListener('pointercancel', () => { down = null; ui.hover = null; });

function placeTool(x, y, dir, quiet) {
  const r = R();
  const def = OBJECTS[ui.tool];
  if (!canBuild(r, x, y)) return null;
  if (G.coins < def.cost) { toast('Not enough coins 🪙'); sfx.nope(); return null; }
  const cfg = {};
  if (ui.tool === 'crate' || ui.tool === 'dispenser') {
    const ings = restaurantIngredients(r);
    cfg.ing = ings[0];
  }
  const o = buildObj(r, ui.tool, x, y, dir, cfg);
  if (o) { sfx.place(); o.anim = 1; }
  return o;
}

function onTap(x, y) {
  const r = R();
  if (!inBounds(x, y)) { if (ui.mode === 'build') hidePop(); return; }
  if (ui.mode === 'play') {
    ui.tapMark = { x, y, t: performance.now() };
    const res = chefTap(r, x, y);
    if (res === 'noPath') { toast("Chef can't reach that spot"); sfx.nope(); }
    return;
  }
  // build mode
  const o = objAt(r, x, y);
  if (o) { showPop(o); return; }
  if (ui.tool) {
    const n = placeTool(x, y, ui.dir);
    if (n && (n.t === 'crate' || n.t === 'dispenser')) showPop(n, 'ing');
    else if (!n && !canBuild(r, x, y)) toast('Keep the doorway clear 🚪');
  } else {
    hidePop();
    toast('Pick something from the bar below to build');
  }
}

// ---------- sheets ----------
function openSheet(title, html, onclick) {
  $('#sheetTitle').textContent = title;
  $('#sheetBody').innerHTML = html;
  $('#sheet').hidden = false;
  $('#sheetBody').onclick = onclick || null;
  hidePop();
}
function closeSheet() { $('#sheet').hidden = true; }
$('#sheetClose').onclick = closeSheet;
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet' && G.restaurants.length) closeSheet(); });

function stepsHtml(d) {
  const steps = recipeSteps(d);
  if (!steps.length) return '<div class="steps">Straight from the crate.</div>';
  return '<div class="steps">' + steps.map(s => s.kind === 'proc'
    ? `${itemInline(s.from)} → ${STATIONS[s.st].e} → ${itemInline(s.to)}`
    : `${itemInline(s.a)} + ${itemInline(s.b)} → ${itemInline(s.to)}`).join('<br>') + '</div>';
}

function openMenu() {
  const r = R();
  const T = RESTAURANTS[r.type];
  const html = `<div class="s">Unlocked dishes get ordered. Fancy dishes pay more. Animals pay extra for food they love ❤️</div>` +
    T.menu.map(m => {
      const has = r.menu.includes(m.d);
      const lovers = ANIMALS.filter(a => m.tags.some(t => a.like.includes(t))).map(a => a.e).join('');
      return `<div class="card ${has ? '' : 'lock'}"><div class="row"><span class="big">${ITEMS[m.d].e}</span>
        <div class="grow"><div class="t">${ITEMS[m.d].n} <span class="s">$${m.price}</span></div><div class="s">Loved by ${lovers}</div></div>
        ${has ? '<span class="s">✅ On menu</span>' : `<button class="btn" data-unlock="${m.d}" ${G.coins < m.cost ? 'disabled' : ''}>Add $${fmt(m.cost)}</button>`}</div>
        ${stepsHtml(m.d)}</div>`;
    }).join('');
  openSheet(`📖 ${T.n} Menu`, html, e => {
    const b = e.target.closest('[data-unlock]');
    if (!b) return;
    if (unlockDish(r, b.dataset.unlock)) { sfx.buy(); toast(`${ITEMS[b.dataset.unlock].e} added to the menu!`); openMenu(); }
  });
}

function openUpgrades() {
  const html = `<div class="s">Upgrades apply to every restaurant you own.</div>` + Object.entries(UPGRADES).map(([id, u]) => {
    const lvl = G.upg[id], max = lvl >= UPGRADE_MAX, c = upgradeCost(id);
    return `<div class="card"><div class="row"><span class="big">${u.e}</span><div class="grow"><div class="t">${u.n}</div><div class="s">${u.desc}</div>
      <div class="lvl">${Array.from({ length: UPGRADE_MAX }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div></div>
      ${max ? '<span class="s">MAX</span>' : `<button class="btn" data-upg="${id}" ${G.coins < c ? 'disabled' : ''}>$${fmt(c)}</button>`}</div></div>`;
  }).join('');
  openSheet('⬆️ Upgrades', html, e => {
    const b = e.target.closest('[data-upg]');
    if (b && buyUpgrade(b.dataset.upg)) { sfx.buy(); openUpgrades(); }
  });
}

function typePicker(free) {
  return `<div class="grid" style="grid-template-columns:1fr">` + Object.entries(RESTAURANTS).map(([id, T]) => {
    const tags = new Set(T.menu.flatMap(m => m.tags));
    const fans = ANIMALS.filter(a => a.like.some(t => tags.has(t)) && a.like.filter(t => tags.has(t)).length >= Math.min(2, a.like.length)).map(a => a.e).join('');
    return `<button class="card row" style="text-align:left;margin:0" data-type="${id}"><span class="big">${T.e}</span>
      <span class="grow"><span class="t">${T.n}</span><br><span class="s">${T.blurb}</span><br><span class="s">Fans: ${fans}</span></span></button>`;
  }).join('') + '</div>';
}

function openRestaurants() {
  const cost = nextLocationCost();
  const list = G.restaurants.map((r, i) => {
    const T = RESTAURANTS[r.type];
    const rt = rates(r);
    const waiting = r.customers.filter(c => c.state === 'ordering').length;
    const bots = r.bots.length, grabbers = [...r.objs.values()].filter(o => o.t === 'grabber').length;
    return `<div class="card row"><span class="big">${T.e}</span><div class="grow"><div class="t">${r.name}${i === G.active ? ' <span class="s">(here)</span>' : ''}</div>
      <div class="s">★${r.rep.toFixed(1)} · $${fmt(rt.perMin)}/min · ⚙️ $${fmt(rt.autoPerSec * 60)}/min automated</div>
      <div class="s">🐾 ${waiting} waiting · 🦾 ${grabbers} · 🤖 ${bots}</div></div>
      ${i === G.active ? `<button class="btn ghost" data-rename="${i}">✏️</button>` : `<button class="btn alt" data-go="${i}">Go</button>`}</div>`;
  }).join('');
  const more = cost === Infinity ? '<div class="s">You own every location. Tycoon!</div>' :
    `<div class="card"><div class="t">Open a new location: $${fmt(cost)}</div><div class="s">Each restaurant runs on its own, all the time. Your chef can only be in one place, so automate!</div>
     <div style="margin-top:8px">${G.coins >= cost ? typePicker() : `<button class="btn" disabled>Need $${fmt(cost)}</button>`}</div></div>`;
  openSheet('🏠 Your Restaurants', list + more, e => {
    const go = e.target.closest('[data-go]');
    if (go) { switchTo(+go.dataset.go); closeSheet(); return; }
    const rn = e.target.closest('[data-rename]');
    if (rn) {
      const r = G.restaurants[+rn.dataset.rename];
      const name = prompt('Rename restaurant', r.name);
      if (name && name.trim()) { r.name = name.trim().slice(0, 28); openRestaurants(); }
      return;
    }
    const ty = e.target.closest('[data-type]');
    if (ty) {
      const r = buyLocation(ty.dataset.type);
      if (r) { sfx.buy(); closeSheet(); switchTo(G.active); toast(`${RESTAURANTS[r.type].e} ${r.name} is open!`); }
    }
  });
}

function switchTo(i) {
  G.active = i;
  ui.selected = null; hidePop();
  if (ui.mode === 'build') buildPalette();
  lastCoins = -1;
}

const HELP = `<div class="help">
<h3>🧑‍🍳 Cooking</h3>
<p>Tap things and your chef walks over to use them. Tap a <b>📦 crate</b> to grab an ingredient, then tap a <b>station</b> (🔪 🔥 ♨️) to drop it in. Stations work by themselves. Put two items that go together on a <b>counter</b> and they combine. Check 📖 Menu for recipes.</p>
<p>Animals sit next to a <b>🍽️ table</b> and show what they want in a bubble. Put that dish on their table. The ring around the bubble is their patience.</p>
<h3>🦾 Automation</h3>
<p><b>Grabbers</b> take an item from the tile <b>behind</b> them and drop it on the tile <b>in front</b>, but only if it fits there. They pull from crates, finished stations, counters, hatches and belts.</p>
<p><b>Conveyors</b> carry items forward into whatever they face: other belts, stations, counters (combining!), tables, the trash. Drag in build mode to lay a line.</p>
<p><b>Dispensers</b> push out ingredients by themselves. <b>Splitters</b> take turns sending items in three directions.</p>
<p><b>Filters:</b> tap a grabber in build mode and choose one item. It will then only move that item. This is the key to sorting finished dishes from parts.</p>
<p><b>Serving Hatch + 🤖 Waiter Bot:</b> send finished dishes into a hatch and waiter bots will carry them to whoever ordered them.</p>
<p>Grabbers and belts can also drop food straight onto a table. It only lands if that animal ordered it.</p>
<h3>💡 Ideas</h3>
<p>Crate → grabber → stove → grabber → counter ← grabber ← crate (the counter combines!) → grabber with filter → hatch → 🤖.</p>
<h3>🏠 Many restaurants</h3>
<p>Every restaurant keeps running while you're somewhere else. Automated sales also earn money while the app is closed (up to 8 hours).</p>
<h3>🛋️ Couch mode</h3>
<p>Turn on <b>Chill mode</b> in settings and animals will wait forever (they just tip a bit less).</p>
<h3>🐾 The customers</h3>
<p class="animals">${ANIMALS.map(a => a.e).join(' ')}</p>
<p class="s">Animal friends inspired by the ambassadors at Alveus Sanctuary, plus highland cows and otters. This is a fan-made game, not affiliated with Alveus.</p>
</div>`;

function openSettings() {
  const seen = ANIMALS.filter(a => G.seenAnimals[a.id]);
  const html = `
    <div class="card toggle"><div><div class="t">🛋️ Chill mode</div><div class="s">Animals never leave. Good for watching a show.</div></div><button class="sw ${G.chill ? 'on' : ''}" data-tg="chill"></button></div>
    <div class="card toggle"><div><div class="t">🔊 Sound</div></div><button class="sw ${G.sound ? 'on' : ''}" data-tg="sound"></button></div>
    <div class="card"><div class="t">🐾 Visitors met: ${seen.length}/${ANIMALS.length}</div><div class="animals">${ANIMALS.map(a => G.seenAnimals[a.id] ? a.e : '❔').join(' ')}</div>
    <div class="s">${seen.map(a => a.n).join(', ') || 'No visitors yet'}</div></div>
    <div class="card"><div class="t">📊 Stats</div><div class="s">Dishes served: ${fmt(G.served)} · Locations: ${G.restaurants.length}</div></div>
    <button class="btn alt" data-a="help" style="width:100%;margin:6px 0">❓ How to play</button>
    <div class="card"><div class="s">To install on iPhone: open in Safari, tap Share, then <b>Add to Home Screen</b>.</div></div>
    <button class="btn bad" data-a="reset" style="width:100%;margin-top:14px">Reset all progress</button>`;
  openSheet('⚙️ Settings', html, e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tg) { G[b.dataset.tg] = !G[b.dataset.tg]; save(); openSettings(); }
    if (b.dataset.a === 'help') openSheet('❓ How to play', HELP);
    if (b.dataset.a === 'reset' && confirm('Really erase everything and start over?')) {
      resetSave(); location.reload();
    }
  });
}

function openWelcome() {
  const html = `<div class="help"><p>Animals from the sanctuary are hungry! Cook for them, then <b>automate</b> your kitchen with grabbers, conveyors and robots, and grow it into a chain of restaurants.</p>
    <p class="animals">${ANIMALS.map(a => a.e).join(' ')}</p>
    <h3>Pick your first restaurant</h3></div>` + typePicker(true);
  openSheet('🐾 Welcome to Critter Kitchen', html, e => {
    const ty = e.target.closest('[data-type]');
    if (!ty) return;
    G.restaurants.push(newRestaurant(ty.dataset.type));
    G.active = 0;
    closeSheet(); save();
    toast(`${RESTAURANTS[ty.dataset.type].e} Welcome to your ${RESTAURANTS[ty.dataset.type].n}!`);
  });
  $('#sheetClose').style.visibility = 'hidden';
}

// ---------- events from sim ----------
function processEvents() {
  while (events.length) {
    const ev = events.shift();
    const here = ev.r === R();
    switch (ev.type) {
      case 'coin':
        if (here) { addPopup(ev.x, ev.y, `+$${ev.amt}${ev.fav ? ' ❤️' : ''}`, '#2a9d8f', ev.fav); sfx.coin(); }
        else tickerChip(`${RESTAURANTS[ev.r.type].e} +$${ev.amt}`);
        break;
      case 'angry':
        if (here) { addPopup(ev.x, ev.y, '😠 left hungry', '#e63946'); sfx.nope(); }
        else tickerChip(`${RESTAURANTS[ev.r.type].e} 😠 a customer left`);
        break;
      case 'nope': if (here) sfx.nope(); break;
      case 'combine': if (here) sfx.combine(); break;
      case 'done': if (here && ui.mode === 'play') sfx.done(); break;
      case 'newAnimal': {
        const a = ev.animal;
        toast(`New visitor: ${a.e} ${a.n}!`);
        break;
      }
    }
  }
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (G.restaurants.length) {
    tick(dt);
    processEvents();
    draw(R(), ui, now);
    updateHUD();
    updateHint();
  }
  requestAnimationFrame(frame);
}

// ---------- offline earnings ----------
function applyOffline(seconds) {
  if (seconds < 45 || !G.restaurants.length) return;
  const off = offlineEarnings(seconds);
  if (off.total <= 0) return;
  G.coins += off.total;
  const h = Math.floor(off.seconds / 3600), m = Math.floor(off.seconds % 3600 / 60);
  openSheet('🌙 While you were away', `<div class="card"><div class="t">Your automated kitchens kept cooking for ${h ? h + 'h ' : ''}${m}m</div>
    ${off.per.map(p => `<div class="row" style="margin-top:6px"><span class="big">${RESTAURANTS[p.r.type].e}</span><div class="grow">${p.r.name}</div><div class="t">+$${fmt(p.amt)}</div></div>`).join('')}
    <div class="t" style="margin-top:10px;font-size:20px">Total +$${fmt(off.total)} 🪙</div></div>
    <button class="btn alt" style="width:100%" data-a="ok">Nice!</button>`, e => { if (e.target.closest('[data-a=ok]')) closeSheet(); });
}
let hiddenAt = null;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); if (G.restaurants.length) save(); }
  else if (hiddenAt) { const s = (Date.now() - hiddenAt) / 1000; hiddenAt = null; last = performance.now(); applyOffline(s); }
});
window.addEventListener('pagehide', () => { if (G.restaurants.length) save(); });
setInterval(() => { if (G.restaurants.length) save(); }, 5000);

// ---------- wiring ----------
document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
  unlockAudio();
  const a = b.dataset.act;
  if (a === 'play' || a === 'build') setMode(a);
  else if (a === 'menu') openMenu();
  else if (a === 'upg') openUpgrades();
});
$('#btnRest').onclick = () => { unlockAudio(); openRestaurants(); };
$('#btnSettings').onclick = () => { unlockAudio(); openSettings(); };
window.addEventListener('resize', () => resize());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

// ---------- boot ----------
initRenderer(cv);
const loaded = load();
if (loaded) {
  applyOffline((Date.now() - G.lastSave) / 1000);
} else {
  openWelcome();
}
const _close = $('#sheetClose');
new MutationObserver(() => { if ($('#sheet').hidden) _close.style.visibility = ''; }).observe($('#sheet'), { attributes: true });
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// handy for debugging from the console
window.CK = { G, R, ui };
