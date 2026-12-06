// ---------------------------------------------------------------------------
// Critter Kitchen: simulation
// ---------------------------------------------------------------------------
import {
  ITEMS, PROC, STATIONS, combine, RESTAURANTS, ANIMALS, OBJECTS, UPGRADES, UPGRADE_MAX,
  GRID_W, GRID_H, DOOR, DIRS, ingredientsOf, stationsOf, LOCATION_COSTS, itemsOf,
} from './data.js';

export const G = {
  coins: 150,
  time: 0,
  restaurants: [],
  active: 0,
  upg: { conv: 0, grab: 0, station: 0, chef: 0, patience: 0, market: 0, tips: 0 },
  chill: false,
  sound: true,
  lastSave: Date.now(),
  served: 0,
  seenAnimals: {},
  tutorialDone: false,
};

// events consumed by UI / renderer (popups, sounds, ticker)
export const events = [];
function emit(ev) { events.push(ev); if (events.length > 200) events.shift(); }

let nextId = 1;
const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;

// ---------- upgrades ----------
export const mult = {
  conv: () => 1 + 0.25 * G.upg.conv,
  grab: () => 1 + 0.25 * G.upg.grab,
  station: () => 1 + 0.2 * G.upg.station,
  chef: () => 1 + 0.15 * G.upg.chef,
  patience: () => 1 + 0.12 * G.upg.patience,
  market: () => 1 + 0.15 * G.upg.market,
  tips: () => 1 + 0.1 * G.upg.tips,
};
export function upgradeCost(id) {
  return Math.round(UPGRADES[id].base * Math.pow(1.75, G.upg[id]));
}
export function buyUpgrade(id) {
  if (G.upg[id] >= UPGRADE_MAX) return false;
  const c = upgradeCost(id);
  if (G.coins < c) return false;
  G.coins -= c; G.upg[id]++;
  return true;
}

// ---------- restaurants ----------
export function newRestaurant(type, starter = true) {
  const T = RESTAURANTS[type];
  const count = G.restaurants.filter(r => r.type === type).length;
  const r = {
    id: nextId++,
    type,
    name: T.n + (count ? ' #' + (count + 1) : ''),
    objs: new Map(),
    customers: [],
    bots: [],
    chef: { x: DOOR.x, y: DOOR.y - 1, path: [], held: null, task: null, bob: 0 },
    menu: [T.menu[0].d],
    rep: 3,
    spawnT: 3,
    log: [],       // [time, amount, auto]
    autoRate: 0,   // coins/sec from automated sales (used for offline earnings)
    earned: 0,
  };
  if (starter) placeStarter(r);
  return r;
}

export function nextLocationCost() {
  return LOCATION_COSTS[G.restaurants.length] ?? Infinity;
}
export function buyLocation(type) {
  const c = nextLocationCost();
  if (G.coins < c) return null;
  G.coins -= c;
  const r = newRestaurant(type);
  G.restaurants.push(r);
  G.active = G.restaurants.length - 1;
  return r;
}

function placeStarter(r) {
  const T = RESTAURANTS[r.type];
  const dish = T.menu[0].d;
  const ings = [...ingredientsOf(dish)];
  const sts = [...stationsOf(dish)];
  let x = 0;
  for (const ing of ings) { put(r, 'crate', x++, 0, 2, { ing }); }
  x = 0;
  for (const st of sts) { put(r, st, x, 2, 0); x += 2; }
  put(r, 'counter', 4, 2, 0);
  put(r, 'counter', 5, 2, 0);
  put(r, 'trash', GRID_W - 1, 0, 0);
  put(r, 'table', 1, 8, 0);
  put(r, 'table', 4, 8, 0);
  put(r, 'table', 7, 8, 0);
}

export function put(r, t, x, y, dir = 0, cfg = {}) {
  const o = { t, x, y, dir, item: null, prog: 0, held: null, cfg: { ...cfg }, rr: 0, anim: 0 };
  r.objs.set(key(x, y), o);
  if (t === 'bot') r.bots.push(makeBot(x, y));
  return o;
}
function makeBot(x, y) {
  return { id: nextId++, x, y, dock: { x, y }, path: [], held: null, state: 'idle', target: null, custId: null, wait: 0 };
}

export function objAt(r, x, y) { return r.objs.get(key(x, y)); }

export function canBuild(r, x, y) {
  return inBounds(x, y) && !objAt(r, x, y) && !(x === DOOR.x && y === DOOR.y);
}
export function buildObj(r, t, x, y, dir, cfg) {
  const def = OBJECTS[t];
  if (!canBuild(r, x, y) || G.coins < def.cost) return null;
  G.coins -= def.cost;
  const o = put(r, t, x, y, dir, cfg);
  return o;
}
export function sellObj(r, o) {
  r.objs.delete(key(o.x, o.y));
  if (o.t === 'bot') {
    r.bots = r.bots.filter(b => !(b.dock.x === o.x && b.dock.y === o.y));
    for (const h of r.objs.values()) h.reservedBy = null;
  }
  if (o.t === 'table') {
    for (const c of r.customers) if (c.tableKey === key(o.x, o.y) && c.state !== 'leaving') leave(r, c, false, true);
  }
  const refund = Math.floor(OBJECTS[o.t].cost * 0.75);
  G.coins += refund;
  return refund;
}

export function restaurantItems(r) {
  const s = new Set();
  for (const d of r.menu) itemsOf(d, s);
  return [...s];
}
export function restaurantIngredients(r) {
  const s = new Set();
  for (const d of r.menu) ingredientsOf(d, s);
  return [...s];
}
export function menuEntry(r, d) { return RESTAURANTS[r.type].menu.find(m => m.d === d); }
export function unlockDish(r, d) {
  const m = menuEntry(r, d);
  if (!m || r.menu.includes(d) || G.coins < m.cost) return false;
  G.coins -= m.cost;
  r.menu.push(d);
  return true;
}

// ---------- walkability & pathfinding ----------
export function walkable(r, x, y) {
  if (!inBounds(x, y)) return false;
  const o = objAt(r, x, y);
  return !o || !!OBJECTS[o.t].walk;
}
function neighbors4(x, y) { return DIRS.map(([dx, dy]) => [x + dx, y + dy]); }

// BFS from (sx,sy) to any tile in goals (Set of keys). Returns array of [x,y] (excluding start) or null.
export function findPath(r, sx, sy, goals) {
  sx = Math.round(sx); sy = Math.round(sy);
  const sk = key(sx, sy);
  if (goals.has(sk)) return [];
  const prev = new Map([[sk, null]]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [nx, ny] of neighbors4(x, y)) {
      const nk = key(nx, ny);
      if (prev.has(nk) || !walkable(r, nx, ny)) continue;
      prev.set(nk, key(x, y));
      if (goals.has(nk)) {
        const path = [];
        let k = nk;
        while (k && k !== sk) { const [px, py] = k.split(',').map(Number); path.unshift([px, py]); k = prev.get(k); }
        return path;
      }
      q.push([nx, ny]);
    }
  }
  return null;
}
function adjWalkGoals(r, x, y) {
  const s = new Set();
  for (const [nx, ny] of neighbors4(x, y)) if (walkable(r, nx, ny)) s.add(key(nx, ny));
  return s;
}
// move a unit along its path; returns true when path is finished
function stepUnit(u, speed, dt) {
  let d = speed * dt;
  while (d > 0 && u.path.length) {
    const [tx, ty] = u.path[0];
    const dx = tx - u.x, dy = ty - u.y;
    const dist = Math.hypot(dx, dy);
    if (dx) u.face = dx > 0 ? 1 : -1;
    if (dist <= d) { u.x = tx; u.y = ty; u.path.shift(); d -= dist; }
    else { u.x += dx / dist * d; u.y += dy / dist * d; d = 0; }
  }
  return u.path.length === 0;
}

// ---------- item transfer rules ----------
export function isDish(r, item) { return RESTAURANTS[r.type].menu.some(m => m.d === item); }

function tableCustomer(r, o) {
  const k = key(o.x, o.y);
  return r.customers.find(c => c.tableKey === k && c.state !== 'leaving');
}
export function tableWants(r, o, item) {
  if (o.item) return false;
  const c = tableCustomer(r, o);
  return !!(c && c.state === 'ordering' && c.order === item);
}

export function canAccept(r, o, item, from) {
  if (!o || !item) return false;
  switch (o.t) {
    case 'counter': return !o.item || !!combine(o.item, item);
    case 'hatch': return !o.item && isDish(r, item);
    case 'chop': case 'stove': case 'oven': return !o.item && !!PROC[o.t][item];
    case 'conveyor': case 'splitter':
      if (o.item) return false;
      // don't push straight back into a conveyor facing us
      if (from && from.x === o.x + DIRS[o.dir][0] && from.y === o.y + DIRS[o.dir][1]) return false;
      return true;
    case 'trash': return true;
    case 'table': return tableWants(r, o, item);
    default: return false;
  }
}
export function accept(r, o, item, auto) {
  switch (o.t) {
    case 'counter': {
      const made = o.item ? combine(o.item, item) : null;
      o.item = made || item;
      if (made) emit({ type: 'combine', r, x: o.x, y: o.y, item: made });
      break;
    }
    case 'trash': emit({ type: 'trash', r, x: o.x, y: o.y }); break;
    case 'table': serve(r, o, item, auto); break;
    default: o.item = item; o.prog = 0;
  }
  o.anim = 1;
}
// item available to take (for grabbers): finished things only
function peekTake(r, o) {
  if (!o) return null;
  switch (o.t) {
    case 'counter': case 'hatch': case 'conveyor': case 'splitter': return o.item;
    case 'chop': case 'stove': case 'oven': return o.item && !PROC[o.t][o.item] ? o.item : null;
    case 'crate': case 'dispenser': return o.cfg.ing || null;
    default: return null;
  }
}
function doTake(o) {
  if (o.t === 'crate' || o.t === 'dispenser') { o.anim = 1; return o.cfg.ing; }
  const it = o.item; o.item = null; o.prog = 0; o.anim = 1;
  return it;
}

// ---------- customers ----------
function spawnInterval(r) {
  return 15 / ((0.55 + r.rep * 0.2) * mult.market());
}
function plantCount(r) { let n = 0; for (const o of r.objs.values()) if (o.t === 'plant') n++; return n; }

function pickAnimal(r) {
  const T = RESTAURANTS[r.type];
  const tags = new Set();
  for (const d of r.menu) menuEntry(r, d).tags.forEach(t => tags.add(t));
  const weights = ANIMALS.map(a => 1 + 3 * a.like.filter(t => tags.has(t)).length);
  let tot = weights.reduce((a, b) => a + b, 0), x = Math.random() * tot;
  for (let i = 0; i < ANIMALS.length; i++) { x -= weights[i]; if (x <= 0) return ANIMALS[i]; }
  return ANIMALS[0];
}
function pickOrder(r, animal) {
  const opts = r.menu.map(d => {
    const m = menuEntry(r, d);
    const fav = m.tags.some(t => animal.like.includes(t));
    return { d, w: fav ? 3 : 1 };
  });
  let tot = opts.reduce((a, o) => a + o.w, 0), x = Math.random() * tot;
  for (const o of opts) { x -= o.w; if (x <= 0) return o.d; }
  return opts[0].d;
}

function freeTables(r) {
  const taken = new Set(r.customers.filter(c => c.state !== 'leaving').map(c => c.tableKey));
  return [...r.objs.values()].filter(o => o.t === 'table' && !taken.has(key(o.x, o.y)));
}

function spawnCustomer(r) {
  const tables = freeTables(r);
  if (!tables.length) return;
  // shuffle
  for (let i = tables.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [tables[i], tables[j]] = [tables[j], tables[i]]; }
  const animal = pickAnimal(r);
  const start = { x: DOOR.x, y: GRID_H - 0.5 };
  let chosen = null, path = null, seat = null;
  for (const t of tables) {
    const goals = adjWalkGoals(r, t.x, t.y);
    if (!goals.size) continue;
    const p = walkable(r, DOOR.x, DOOR.y) ? findPath(r, DOOR.x, DOOR.y, goals) : null;
    if (p) { chosen = t; path = [[DOOR.x, DOOR.y], ...p]; seat = path[path.length - 1]; break; }
  }
  if (!chosen) { // nobody can reach a table: walk straight over (ghosting) to keep things casual
    chosen = tables[0];
    seat = [chosen.x, Math.min(GRID_H - 1, chosen.y + 1)];
    path = [[DOOR.x, DOOR.y], seat];
  }
  const c = {
    id: nextId++, animal: animal.id, x: start.x, y: start.y, path, face: 1,
    tableKey: key(chosen.x, chosen.y), tx: chosen.x, ty: chosen.y,
    state: 'walkin', t: 0, order: null, patience: 1, maxPatience: 1, mood: null,
  };
  r.customers.push(c);
  if (!G.seenAnimals[animal.id]) { G.seenAnimals[animal.id] = true; emit({ type: 'newAnimal', r, animal }); }
}

function leave(r, c, happy, silent) {
  c.state = 'leaving';
  c.mood = happy ? '😊' : '😠';
  const tbl = objAt(r, c.tx, c.ty);
  if (tbl && tbl.t === 'table') tbl.item = null;
  const goals = new Set([key(DOOR.x, DOOR.y)]);
  const p = findPath(r, c.x, c.y, goals);
  c.path = p ? [...p, [DOOR.x, GRID_H + 0.6]] : [[DOOR.x, DOOR.y], [DOOR.x, GRID_H + 0.6]];
  if (!happy && !silent) {
    r.rep = Math.max(0.5, r.rep - 0.15);
    emit({ type: 'angry', r, x: c.x, y: c.y });
  }
}

function serve(r, tableObj, item, auto) {
  const c = tableCustomer(r, tableObj);
  if (!c) return;
  tableObj.item = item;
  c.state = 'eating';
  c.t = 3;
  const m = menuEntry(r, item);
  const animal = ANIMALS.find(a => a.id === c.animal);
  const fav = m.tags.some(t => animal.like.includes(t));
  const frac = Math.max(0, c.patience / c.maxPatience);
  const pay = Math.max(1, Math.round(m.price * mult.tips() * animal.tip * (0.65 + 0.35 * frac) * (fav ? 1.25 : 1)));
  c.pay = pay; c.fav = fav; c.auto = auto;
}

function finishMeal(r, c) {
  G.coins += c.pay;
  r.earned += c.pay;
  G.served++;
  r.log.push([G.time, c.pay, c.auto ? 1 : 0]);
  r.rep = Math.min(5, r.rep + 0.05);
  emit({ type: 'coin', r, x: c.tx, y: c.ty, amt: c.pay, fav: c.fav });
  leave(r, c, true);
}

function updateCustomers(r, dt) {
  const T = RESTAURANTS[r.type];
  if (freeTables(r).length) {
    r.spawnT -= dt;
    if (r.spawnT <= 0) { spawnCustomer(r); r.spawnT = spawnInterval(r) * (0.7 + Math.random() * 0.6); }
  }
  for (const c of r.customers) {
    switch (c.state) {
      case 'walkin':
        if (stepUnit(c, 2.4, dt)) { c.state = 'seated'; c.t = 1.2; }
        break;
      case 'seated':
        c.t -= dt;
        if (c.t <= 0) {
          c.state = 'ordering';
          c.order = pickOrder(r, ANIMALS.find(a => a.id === c.animal));
          const a = ANIMALS.find(a => a.id === c.animal);
          c.maxPatience = 75 * a.pat * mult.patience() * (1 + 0.04 * Math.min(10, plantCount(r)));
          c.patience = c.maxPatience;
        }
        break;
      case 'ordering':
        c.patience -= dt;
        if (c.patience <= 0) {
          if (G.chill) c.patience = 0;
          else leave(r, c, false);
        }
        break;
      case 'eating':
        c.t -= dt;
        if (c.t <= 0) finishMeal(r, c);
        break;
      case 'leaving':
        if (stepUnit(c, 2.6, dt)) c.gone = true;
        break;
    }
  }
  r.customers = r.customers.filter(c => !c.gone);
}

// ---------- machines ----------
function frontOf(r, o) { const [dx, dy] = DIRS[o.dir]; return objAt(r, o.x + dx, o.y + dy); }
function backOf(r, o) { const [dx, dy] = DIRS[o.dir]; return objAt(r, o.x - dx, o.y - dy); }

function updateObjects(r, dt) {
  const cs = mult.conv(), gs = mult.grab(), ss = mult.station();
  for (const o of r.objs.values()) {
    if (o.anim > 0) o.anim = Math.max(0, o.anim - dt * 4);
    switch (o.t) {
      case 'conveyor': {
        if (!o.item) break;
        o.prog = Math.min(1, o.prog + dt * 1.3 * cs);
        if (o.prog >= 1) {
          const f = frontOf(r, o);
          if (f && f.t !== 'grabber' && canAccept(r, f, o.item, o)) { accept(r, f, o.item, true); o.item = null; o.prog = 0; }
        }
        break;
      }
      case 'splitter': {
        if (!o.item) break;
        o.prog = Math.min(1, o.prog + dt * 1.3 * cs);
        if (o.prog >= 1) {
          const outs = [o.dir, (o.dir + 1) % 4, (o.dir + 3) % 4];
          for (let i = 0; i < 3; i++) {
            const d = outs[(o.rr + i) % 3];
            const f = objAt(r, o.x + DIRS[d][0], o.y + DIRS[d][1]);
            if (f && f.t !== 'grabber' && canAccept(r, f, o.item, o)) {
              accept(r, f, o.item, true); o.item = null; o.prog = 0; o.rr = (o.rr + i + 1) % 3; break;
            }
          }
        }
        break;
      }
      case 'dispenser': {
        if (!o.cfg.ing) break;
        o.prog += dt * cs / 2.5;
        if (o.prog >= 1) {
          const f = frontOf(r, o);
          if (f && f.t !== 'grabber' && canAccept(r, f, o.cfg.ing, o)) { accept(r, f, o.cfg.ing, true); o.prog = 0; o.anim = 1; }
          else o.prog = 1;
        }
        break;
      }
      case 'grabber': {
        const f = frontOf(r, o);
        if (!o.held) {
          const b = backOf(r, o);
          const it = peekTake(r, b);
          if (it && (!o.cfg.filter || o.cfg.filter === it) && f && canAccept(r, f, it, o)) {
            o.held = doTake(b); o.prog = 0;
          }
        } else {
          o.prog = Math.min(1, o.prog + dt * 1.4 * gs);
          if (o.prog >= 1 && f && canAccept(r, f, o.held, o)) { accept(r, f, o.held, true); o.held = null; o.prog = 0; }
        }
        break;
      }
      case 'chop': case 'stove': case 'oven': {
        if (o.item && PROC[o.t][o.item]) {
          o.prog += dt * ss / STATIONS[o.t].time;
          if (o.prog >= 1) { o.item = PROC[o.t][o.item]; o.prog = 0; o.anim = 1; emit({ type: 'done', r, x: o.x, y: o.y }); }
        }
        break;
      }
    }
  }
}

// ---------- waiter bots ----------
function updateBots(r, dt) {
  const speed = 2.6 * mult.chef();
  const claimed = new Set(r.bots.map(b => b.custId).filter(Boolean));
  for (const b of r.bots) {
    const arrived = stepUnit(b, speed, dt);
    if (!arrived) continue;
    if (b.state === 'idle' || b.state === 'home') {
      b.wait -= dt;
      if (b.wait > 0) continue;
      b.wait = 0.4;
      // find hatch with a dish someone is waiting for
      const waiting = r.customers.filter(c => c.state === 'ordering' && !claimed.has(c.id));
      let best = null;
      for (const o of r.objs.values()) {
        if (o.t !== 'hatch' || !o.item || o.reservedBy) continue;
        const c = waiting.find(c => c.order === o.item);
        if (!c) continue;
        const p = findPath(r, b.x, b.y, adjWalkGoals(r, o.x, o.y));
        if (p && (!best || p.length < best.p.length)) best = { o, c, p };
      }
      if (best) {
        b.state = 'toPick'; b.target = key(best.o.x, best.o.y); b.custId = best.c.id; b.path = best.p;
        best.o.reservedBy = b.id; claimed.add(best.c.id);
      } else if (b.state !== 'home' && (b.x !== b.dock.x || b.y !== b.dock.y)) {
        const p = findPath(r, b.x, b.y, new Set([key(b.dock.x, b.dock.y)]));
        if (p) { b.path = p; b.state = 'home'; }
      }
    } else if (b.state === 'toPick') {
      const o = r.objs.get(b.target);
      if (o) o.reservedBy = null;
      if (o && o.t === 'hatch' && o.item) {
        b.held = o.item; o.item = null; o.anim = 1;
        b.state = 'deliver';
      } else { b.state = 'idle'; b.custId = null; }
    }
    if (b.state === 'deliver' && arrived) {
      // find customer wanting what we hold (prefer claimed one)
      let c = r.customers.find(c => c.id === b.custId && c.state === 'ordering' && c.order === b.held);
      if (!c) c = r.customers.find(c => c.state === 'ordering' && c.order === b.held && (!claimed.has(c.id) || c.id === b.custId));
      if (!c) {
        // nobody wants it any more: put it back in a free hatch, else trash it
        const free = [...r.objs.values()].find(o => o.t === 'hatch' && !o.item);
        if (free) {
          const p = findPath(r, b.x, b.y, adjWalkGoals(r, free.x, free.y));
          const adj = Math.abs(free.x - Math.round(b.x)) + Math.abs(free.y - Math.round(b.y)) <= 1;
          if (adj) { free.item = b.held; b.held = null; b.state = 'idle'; b.custId = null; }
          else if (p) { b.path = p; }
          else { b.held = null; b.state = 'idle'; }
        } else { b.held = null; b.state = 'idle'; b.custId = null; }
        continue;
      }
      b.custId = c.id;
      const tbl = objAt(r, c.tx, c.ty);
      const adj = tbl && Math.abs(tbl.x - Math.round(b.x)) + Math.abs(tbl.y - Math.round(b.y)) <= 1;
      if (adj) {
        if (canAccept(r, tbl, b.held)) { accept(r, tbl, b.held, true); b.held = null; }
        b.state = 'idle'; b.custId = null; b.wait = 0.2;
      } else {
        const p = tbl ? findPath(r, b.x, b.y, adjWalkGoals(r, tbl.x, tbl.y)) : null;
        if (p && p.length) b.path = p;
        else { b.wait = 0.5; b.state = 'deliver'; b.custId = null; }
      }
    }
  }
}

// ---------- chef (player) ----------
export function chefTap(r, x, y) {
  const ch = r.chef;
  const o = objAt(r, x, y);
  const isBelt = o && (o.t === 'conveyor' || o.t === 'splitter');
  if (!o || o.t === 'bot' || (isBelt && !o.item && !ch.held)) {
    // walk there
    if (!walkable(r, x, y)) return 'blocked';
    const p = findPath(r, ch.x, ch.y, new Set([key(x, y)]));
    if (!p) return 'noPath';
    ch.path = p; ch.task = null;
    return 'walk';
  }
  const cx = Math.round(ch.x), cy = Math.round(ch.y);
  if (Math.abs(cx - x) + Math.abs(cy - y) <= 1 && ch.path.length === 0) {
    ch.task = null; return chefInteract(r, o);
  }
  const goals = adjWalkGoals(r, x, y);
  // conveyors are walkable but we want to stand next to them
  goals.delete(key(x, y));
  const p = findPath(r, ch.x, ch.y, goals);
  if (!p) return 'noPath';
  ch.path = p; ch.task = key(x, y);
  return 'walk';
}

function chefInteract(r, o) {
  const ch = r.chef;
  const held = ch.held;
  o.anim = 1;
  let ok = false;
  switch (o.t) {
    case 'crate': case 'dispenser': {
      const ing = o.cfg.ing;
      if (!ing) break;
      if (!held) { ch.held = ing; ok = true; }
      else if (held === ing) { ch.held = null; ok = true; }
      else { const c = combine(held, ing); if (c) { ch.held = c; ok = true; } }
      break;
    }
    case 'trash': if (held) { ch.held = null; ok = true; emit({ type: 'trash', r, x: o.x, y: o.y }); } break;
    case 'table': if (held && tableWants(r, o, held)) { accept(r, o, held, false); ch.held = null; ok = true; } break;
    case 'counter': {
      if (!held && o.item) { ch.held = o.item; o.item = null; ok = true; }
      else if (held && !o.item) { o.item = held; ch.held = null; ok = true; }
      else if (held && o.item) {
        const c = combine(held, o.item);
        if (c) { o.item = c; ch.held = null; ok = true; emit({ type: 'combine', r, x: o.x, y: o.y, item: c }); }
        else { [o.item, ch.held] = [held, o.item]; ok = true; } // swap
      }
      break;
    }
    case 'chop': case 'stove': case 'oven': {
      if (!held && o.item) { ch.held = o.item; o.item = null; o.prog = 0; ok = true; }
      else if (held && canAccept(r, o, held)) { o.item = held; o.prog = 0; ch.held = null; ok = true; }
      else if (held && o.item && !PROC[o.t][o.item]) {
        const c = combine(held, o.item);
        if (c) { ch.held = c; o.item = null; ok = true; }
      }
      break;
    }
    case 'hatch': case 'conveyor': case 'splitter': {
      if (!held && o.item) { ch.held = o.item; o.item = null; o.prog = 0; ok = true; }
      else if (held && canAccept(r, o, held)) { o.item = held; o.prog = 0; ch.held = null; ok = true; }
      else if (held && o.item) { const c = combine(held, o.item); if (c) { ch.held = c; o.item = null; ok = true; } }
      break;
    }
    case 'grabber': if (!held && o.held) { ch.held = o.held; o.held = null; ok = true; } break;
  }
  if (!ok) emit({ type: 'nope', r, x: o.x, y: o.y });
  return ok ? 'ok' : 'nope';
}

function updateChef(r, dt) {
  const ch = r.chef;
  ch.bob += dt;
  if (stepUnit(ch, 3.6 * mult.chef(), dt) && ch.task) {
    const [x, y] = ch.task.split(',').map(Number);
    ch.task = null;
    const o = objAt(r, x, y);
    if (o) chefInteract(r, o);
  }
}

// ---------- main tick ----------
export function tick(dt) {
  G.time += dt;
  for (const r of G.restaurants) {
    updateObjects(r, dt);
    updateCustomers(r, dt);
    updateBots(r, dt);
    updateChef(r, dt);
    // trim log & compute rates
    const cutoff = G.time - 180;
    while (r.log.length && r.log[0][0] < cutoff) r.log.shift();
  }
}

export function rates(r) {
  const window = Math.min(180, Math.max(30, G.time));
  let all = 0, auto = 0;
  for (const [t, a, au] of r.log) { all += a; if (au) auto += a; }
  return { perMin: all / window * 60, autoPerSec: auto / window };
}

// ---------- save / load ----------
const SAVE_KEY = 'critter-kitchen-save-v1';
export function save() {
  G.lastSave = Date.now();
  const data = {
    ...G,
    restaurants: G.restaurants.map(r => ({
      id: r.id, type: r.type, name: r.name, menu: r.menu, rep: r.rep, earned: r.earned,
      autoRate: rates(r).autoPerSec || r.autoRate || 0,
      chefHeld: r.chef.held,
      objs: [...r.objs.values()].map(o => ({ t: o.t, x: o.x, y: o.y, dir: o.dir, item: o.item, prog: o.prog, held: o.held, cfg: o.cfg })),
    })),
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* storage full or blocked */ }
}
export function load() {
  let data;
  try { data = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { data = null; }
  if (!data || !data.restaurants) return false;
  Object.assign(G, { ...data, restaurants: [], time: 0 });
  G.upg = { conv: 0, grab: 0, station: 0, chef: 0, patience: 0, market: 0, tips: 0, ...data.upg };
  for (const rd of data.restaurants) {
    const r = newRestaurant(rd.type, false);
    Object.assign(r, { name: rd.name, menu: rd.menu, rep: rd.rep, earned: rd.earned || 0, autoRate: rd.autoRate || 0 });
    r.chef.held = rd.chefHeld || null;
    for (const od of rd.objs) {
      const o = put(r, od.t, od.x, od.y, od.dir, od.cfg);
      o.item = od.item; o.prog = od.prog || 0; o.held = od.held || null;
    }
    G.restaurants.push(r);
  }
  if (G.active >= G.restaurants.length) G.active = 0;
  return true;
}
export function resetSave() { localStorage.removeItem(SAVE_KEY); }

// Earnings while the app was closed: only automated income counts (that's the point of automating!)
export function offlineEarnings(seconds) {
  const s = Math.min(seconds, 8 * 3600);
  let total = 0;
  const per = [];
  for (const r of G.restaurants) {
    const rate = r.autoRate || rates(r).autoPerSec || 0;
    const amt = Math.floor(rate * s * 0.6);
    if (amt > 0) per.push({ r, amt });
    total += amt;
  }
  return { total, per, seconds: s };
}
