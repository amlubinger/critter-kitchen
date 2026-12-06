// ---------------------------------------------------------------------------
// Critter Kitchen: game data (items, recipes, restaurants, animals, objects)
// ---------------------------------------------------------------------------

// e = emoji, n = name, b = small badge emoji drawn in the corner
export const ITEMS = {
  // --- shared / burger ---
  bun:        { e: '🍞', n: 'Bun' },
  raw_patty:  { e: '🥩', n: 'Raw Patty' },
  patty:      { e: '🍖', n: 'Grilled Patty' },
  cheese:     { e: '🧀', n: 'Cheese' },
  lettuce:    { e: '🥬', n: 'Lettuce' },
  lettuce_c:  { e: '🥬', n: 'Chopped Lettuce', b: '✂️' },
  potato:     { e: '🥔', n: 'Potato' },
  potato_c:   { e: '🥔', n: 'Cut Potato', b: '✂️' },
  fries:      { e: '🍟', n: 'Fries' },
  burger:     { e: '🍔', n: 'Burger' },
  cheeseburger: { e: '🍔', n: 'Cheeseburger', b: '🧀' },
  deluxe:     { e: '🍔', n: 'Deluxe Burger', b: '🥬' },
  // --- pizza ---
  dough:      { e: '🫓', n: 'Dough' },
  tomato:     { e: '🍅', n: 'Tomato' },
  tomato_c:   { e: '🍅', n: 'Diced Tomato', b: '✂️' },
  pizza_base: { e: '🫓', n: 'Sauced Dough', b: '🍅' },
  pizza_raw:  { e: '🫓', n: 'Raw Pizza', b: '🧀' },
  pizza:      { e: '🍕', n: 'Cheese Pizza' },
  mushroom:   { e: '🍄', n: 'Mushroom' },
  mushroom_c: { e: '🍄', n: 'Sliced Mushroom', b: '✂️' },
  mpizza_raw: { e: '🫓', n: 'Raw Mushroom Pizza', b: '🍄' },
  mpizza:     { e: '🍕', n: 'Mushroom Pizza', b: '🍄' },
  garlic:     { e: '🧄', n: 'Garlic' },
  gbread_raw: { e: '🍞', n: 'Raw Garlic Bread', b: '🧄' },
  gbread:     { e: '🥖', n: 'Garlic Bread' },
  apple:      { e: '🍎', n: 'Apple' },
  apple_c:    { e: '🍎', n: 'Sliced Apple', b: '✂️' },
  pie_raw:    { e: '🫓', n: 'Raw Apple Pie', b: '🍎' },
  pie:        { e: '🥧', n: 'Apple Pie' },
  // --- sushi ---
  rice:       { e: '🌾', n: 'Rice' },
  rice_c:     { e: '🍚', n: 'Steamed Rice' },
  nori:       { e: '🍃', n: 'Nori' },
  fish:       { e: '🐟', n: 'Fish' },
  fish_c:     { e: '🐟', n: 'Fish Slices', b: '✂️' },
  onigiri:    { e: '🍙', n: 'Onigiri' },
  nigiri:     { e: '🍣', n: 'Nigiri' },
  shrimp:     { e: '🦐', n: 'Shrimp' },
  tempura:    { e: '🍤', n: 'Tempura' },
  bento:      { e: '🍱', n: 'Bento Box' },
  clam:       { e: '🦪', n: 'Clam' },
  clam_c:     { e: '🦪', n: 'Steamed Clam', b: '🔥' },
  // --- salad garden ---
  carrot:     { e: '🥕', n: 'Carrot' },
  carrot_c:   { e: '🥕', n: 'Chopped Carrot', b: '✂️' },
  salad:      { e: '🥗', n: 'Garden Salad' },
  rainbow:    { e: '🥗', n: 'Rainbow Salad', b: '🥕' },
  hay:        { e: '🌿', n: 'Hay' },
  hay_c:      { e: '🌿', n: 'Hay Cubes', b: '✂️' },
  graze:      { e: '🥣', n: 'Grazing Bowl' },
  banana:     { e: '🍌', n: 'Banana' },
  fruitcup:   { e: '🍨', n: 'Fruit Cup' },
  sweetpot:   { e: '🍠', n: 'Sweet Potato' },
  sweetpot_b: { e: '🍠', n: 'Baked Sweet Potato', b: '♨️' },
  // --- bug bistro ---
  cricket:    { e: '🦗', n: 'Crickets' },
  cricket_t:  { e: '🦗', n: 'Toasted Crickets', b: '🔥' },
  berries:    { e: '🫐', n: 'Berries' },
  parfait:    { e: '🍧', n: 'Berry Bug Parfait' },
  bugsalad:   { e: '🥗', n: 'Crunchy Bug Salad', b: '🦗' },
  worm:       { e: '🪱', n: 'Mealworms' },
  wpie_raw:   { e: '🫓', n: 'Raw Worm Pie', b: '🪱' },
  wpie:       { e: '🥧', n: 'Worm Pie', b: '🪱' },
  roach:      { e: '🪳', n: 'Roaches' },
  roach_r:    { e: '🪳', n: 'Roasted Roaches', b: '♨️' },
};

// Stations: process one item into another over time
export const STATIONS = {
  chop:  { n: 'Chopping Board', e: '🔪', time: 2.5, color: '#e9d8b4' },
  stove: { n: 'Stove',          e: '🔥', time: 4.0, color: '#d9d9de' },
  oven:  { n: 'Oven',           e: '♨️', time: 6.0, color: '#c9a58a' },
};

export const PROC = {
  chop: {
    lettuce: 'lettuce_c', potato: 'potato_c', tomato: 'tomato_c', mushroom: 'mushroom_c',
    apple: 'apple_c', fish: 'fish_c', carrot: 'carrot_c', hay: 'hay_c',
  },
  stove: {
    raw_patty: 'patty', potato_c: 'fries', rice: 'rice_c', shrimp: 'tempura',
    cricket: 'cricket_t', clam: 'clam_c',
  },
  oven: {
    pizza_raw: 'pizza', mpizza_raw: 'mpizza', gbread_raw: 'gbread', pie_raw: 'pie',
    sweetpot: 'sweetpot_b', wpie_raw: 'wpie', roach: 'roach_r',
  },
};

// Order-independent combinations: [a, b, result]
export const COMBOS = [
  ['bun', 'patty', 'burger'],
  ['burger', 'cheese', 'cheeseburger'],
  ['cheeseburger', 'lettuce_c', 'deluxe'],
  ['dough', 'tomato_c', 'pizza_base'],
  ['pizza_base', 'cheese', 'pizza_raw'],
  ['pizza_raw', 'mushroom_c', 'mpizza_raw'],
  ['bun', 'garlic', 'gbread_raw'],
  ['dough', 'apple_c', 'pie_raw'],
  ['rice_c', 'nori', 'onigiri'],
  ['rice_c', 'fish_c', 'nigiri'],
  ['nigiri', 'tempura', 'bento'],
  ['lettuce_c', 'tomato_c', 'salad'],
  ['salad', 'carrot_c', 'rainbow'],
  ['hay_c', 'carrot_c', 'graze'],
  ['apple_c', 'banana', 'fruitcup'],
  ['berries', 'cricket_t', 'parfait'],
  ['lettuce_c', 'cricket_t', 'bugsalad'],
  ['dough', 'worm', 'wpie_raw'],
];

const COMBO_MAP = new Map();
for (const [a, b, r] of COMBOS) { COMBO_MAP.set(a + '+' + b, r); COMBO_MAP.set(b + '+' + a, r); }
export function combine(a, b) { return COMBO_MAP.get(a + '+' + b) || null; }

// Which station (if any) produces an item, and from what
const PRODUCED_BY = {};
for (const st in PROC) for (const from in PROC[st]) PRODUCED_BY[PROC[st][from]] = { st, from };
const COMBINED_FROM = {};
for (const [a, b, r] of COMBOS) COMBINED_FROM[r] = [a, b];

export function isIngredient(id) { return !PRODUCED_BY[id] && !COMBINED_FROM[id]; }

// All raw ingredients needed for a dish
export function ingredientsOf(id, out = new Set()) {
  if (PRODUCED_BY[id]) ingredientsOf(PRODUCED_BY[id].from, out);
  else if (COMBINED_FROM[id]) COMBINED_FROM[id].forEach(x => ingredientsOf(x, out));
  else out.add(id);
  return out;
}
// Every item that appears while making a dish (raw, intermediate, final)
export function itemsOf(id, out = new Set()) {
  out.add(id);
  if (PRODUCED_BY[id]) itemsOf(PRODUCED_BY[id].from, out);
  else if (COMBINED_FROM[id]) COMBINED_FROM[id].forEach(x => itemsOf(x, out));
  return out;
}
export function stationsOf(id, out = new Set()) {
  if (PRODUCED_BY[id]) { out.add(PRODUCED_BY[id].st); stationsOf(PRODUCED_BY[id].from, out); }
  else if (COMBINED_FROM[id]) COMBINED_FROM[id].forEach(x => stationsOf(x, out));
  return out;
}
// Human readable recipe steps, in build order
export function recipeSteps(id, out = [], seen = new Set()) {
  if (seen.has(id)) return out;
  seen.add(id);
  if (PRODUCED_BY[id]) {
    const { st, from } = PRODUCED_BY[id];
    recipeSteps(from, out, seen);
    out.push({ kind: 'proc', from, st, to: id });
  } else if (COMBINED_FROM[id]) {
    const [a, b] = COMBINED_FROM[id];
    recipeSteps(a, out, seen); recipeSteps(b, out, seen);
    out.push({ kind: 'combo', a, b, to: id });
  }
  return out;
}

// Food tags used for animal preferences
export const RESTAURANTS = {
  burger: {
    n: 'Burger Barn', e: '🍔', color: '#f4a259', floor: ['#f7e7ce', '#f1dcbc'],
    blurb: 'Grill patties, stack burgers, fry potatoes. A carnivore favourite.',
    menu: [
      { d: 'burger', price: 12, cost: 0, tags: ['meat', 'grain'] },
      { d: 'fries', price: 9, cost: 60, tags: ['veg'] },
      { d: 'cheeseburger', price: 18, cost: 150, tags: ['meat', 'grain'] },
      { d: 'deluxe', price: 28, cost: 400, tags: ['meat', 'grain', 'veg'] },
    ],
  },
  pizza: {
    n: 'Pizza Parlor', e: '🍕', color: '#e76f51', floor: ['#fbe3d6', '#f6d5c3'],
    blurb: 'Everything goes through the oven. Great for long conveyor lines.',
    menu: [
      { d: 'pizza', price: 20, cost: 0, tags: ['grain', 'veg'] },
      { d: 'gbread', price: 12, cost: 80, tags: ['grain'] },
      { d: 'mpizza', price: 30, cost: 300, tags: ['grain', 'veg'] },
      { d: 'pie', price: 26, cost: 450, tags: ['fruit', 'grain', 'sweet'] },
    ],
  },
  sushi: {
    n: 'Sushi Shack', e: '🍣', color: '#4ea8de', floor: ['#dff1fb', '#cfe8f6'],
    blurb: 'Fish, rice and seafood. The otters will not leave you alone.',
    menu: [
      { d: 'onigiri', price: 10, cost: 0, tags: ['grain'] },
      { d: 'nigiri', price: 18, cost: 100, tags: ['fish', 'grain'] },
      { d: 'clam_c', price: 14, cost: 160, tags: ['fish'] },
      { d: 'tempura', price: 16, cost: 220, tags: ['fish'] },
      { d: 'bento', price: 42, cost: 500, tags: ['fish', 'grain'] },
    ],
  },
  salad: {
    n: 'Salad Garden', e: '🥗', color: '#6ab04c', floor: ['#e5f5dc', '#d7efca'],
    blurb: 'Fresh greens, fruit and hay. Tortoises and cows queue for this.',
    menu: [
      { d: 'salad', price: 12, cost: 0, tags: ['veg'] },
      { d: 'graze', price: 14, cost: 70, tags: ['veg', 'grain'] },
      { d: 'sweetpot_b', price: 14, cost: 130, tags: ['veg'] },
      { d: 'fruitcup', price: 16, cost: 180, tags: ['fruit', 'sweet'] },
      { d: 'rainbow', price: 24, cost: 350, tags: ['veg'] },
    ],
  },
  bugs: {
    n: 'Bug Bistro', e: '🦗', color: '#9b5de5', floor: ['#efe3fb', '#e4d3f6'],
    blurb: 'Crickets, mealworms and roaches, served with style. Frogs approve.',
    menu: [
      { d: 'cricket_t', price: 10, cost: 0, tags: ['bug'] },
      { d: 'parfait', price: 16, cost: 80, tags: ['bug', 'fruit', 'sweet'] },
      { d: 'roach_r', price: 14, cost: 140, tags: ['bug'] },
      { d: 'bugsalad', price: 20, cost: 220, tags: ['bug', 'veg'] },
      { d: 'wpie', price: 30, cost: 420, tags: ['bug', 'grain'] },
    ],
  },
};

// Customers: species found at Alveus Sanctuary, plus highland cows and otters.
// like = tags that earn a "favourite" bonus. pat = patience multiplier, tip = tip multiplier
export const ANIMALS = [
  { id: 'emu',      e: '🦤', n: 'Emu',               c: '#b08968', like: ['veg', 'fruit', 'bug'], pat: 1.0, tip: 1.0 },
  { id: 'crow',     e: '🐦‍⬛', n: 'American Crow',    c: '#8d99ae', like: ['bug', 'meat', 'grain', 'fruit'], pat: 0.9, tip: 1.1 },
  { id: 'macaw',    e: '🦜', n: 'Blue & Gold Macaw', c: '#ffd166', like: ['fruit', 'grain', 'sweet'], pat: 0.8, tip: 1.2 },
  { id: 'grey',     e: '🦜', n: 'African Grey',      c: '#adb5bd', like: ['fruit', 'veg', 'grain'], pat: 1.0, tip: 1.1 },
  { id: 'tortoise', e: '🐢', n: 'Sulcata Tortoise',  c: '#a7c957', like: ['veg'], pat: 1.6, tip: 0.9 },
  { id: 'python',   e: '🐍', n: 'Carpet Python',     c: '#ccd5ae', like: ['meat'], pat: 1.3, tip: 1.0 },
  { id: 'skink',    e: '🦎', n: 'Blue-tongued Skink', c: '#90e0ef', like: ['bug', 'fruit', 'veg'], pat: 1.1, tip: 1.0 },
  { id: 'fox',      e: '🦊', n: 'Red Fox',           c: '#f4a261', like: ['meat', 'fruit', 'bug'], pat: 0.8, tip: 1.15 },
  { id: 'chin',     e: '🐭', n: 'Chinchilla',        c: '#dee2e6', like: ['veg', 'grain'], pat: 0.9, tip: 1.0 },
  { id: 'frog',     e: '🐸', n: 'African Bullfrog',  c: '#b5e48c', like: ['bug', 'meat'], pat: 1.2, tip: 1.0 },
  { id: 'cow',      e: '🐄', n: 'Cow',               c: '#f8edeb', like: ['veg', 'grain'], pat: 1.2, tip: 1.0 },
  { id: 'wolf',     e: '🐺', n: 'Wolfdog',           c: '#ced4da', like: ['meat'], pat: 0.9, tip: 1.2 },
  { id: 'spider',   e: '🕷️', n: 'Tarantula',        c: '#e5989b', like: ['bug'], pat: 1.4, tip: 0.9 },
  { id: 'highland', e: '🐂', n: 'Highland Cow',      c: '#e09f3e', like: ['veg', 'grain'], pat: 1.3, tip: 1.1, shaggy: true },
  { id: 'otter',    e: '🦦', n: 'Otter',             c: '#c08552', like: ['fish'], pat: 0.8, tip: 1.3 },
];

// Placeable objects
// dir: has a facing direction. walk: units can walk over it
export const OBJECTS = {
  counter:  { n: 'Counter', e: '🟫', cost: 15, desc: 'Holds one item. Put two items that go together on it and they combine.' },
  table:    { n: 'Table', e: '🍽️', cost: 30, desc: 'One animal sits beside it. Put their order on the table to serve them.' },
  crate:    { n: 'Supply Crate', e: '📦', cost: 10, desc: 'Endless supply of one ingredient. Tap it in build mode to choose which.' },
  conveyor: { n: 'Conveyor', e: '⏩', cost: 6, dir: true, walk: true, desc: 'Moves items forward. Drag to lay a line. Feeds counters, stations, tables, trash.' },
  grabber:  { n: 'Grabber', e: '🦾', cost: 35, dir: true, desc: 'Takes an item from behind and puts it in front, if it fits there. Can filter one item.' },
  dispenser:{ n: 'Dispenser', e: '🏭', cost: 60, dir: true, desc: 'Pushes its ingredient onto the tile it faces, over and over.' },
  splitter: { n: 'Splitter', e: '🔀', cost: 30, dir: true, walk: true, desc: 'A conveyor that takes turns sending items forward, left and right.' },
  chop:     { n: 'Chopping Board', e: '🔪', cost: 40, desc: 'Chops vegetables, fruit and fish by itself.' },
  stove:    { n: 'Stove', e: '🔥', cost: 60, desc: 'Grills, fries and steams.' },
  oven:     { n: 'Oven', e: '♨️', cost: 80, desc: 'Bakes pizzas, pies and more.' },
  hatch:    { n: 'Serving Hatch', e: '🛎️', cost: 25, desc: 'Holds a finished dish. Waiter bots pick dishes up from here.' },
  bot:      { n: 'Waiter Bot', e: '🤖', cost: 250, walk: true, desc: 'Charging dock for a robot that carries dishes from hatches to tables.' },
  trash:    { n: 'Trash', e: '🗑️', cost: 10, desc: 'Throws away anything.' },
  plant:    { n: 'Plant', e: '🪴', cost: 20, desc: 'Cozy. Each plant makes animals a bit more patient.' },
};
export const BUILD_ORDER = ['conveyor', 'grabber', 'counter', 'crate', 'dispenser', 'chop', 'stove', 'oven',
  'table', 'hatch', 'bot', 'splitter', 'trash', 'plant'];

export const UPGRADES = {
  conv:     { n: 'Faster Conveyors', e: '⏩', base: 80,  desc: '+25% conveyor and dispenser speed' },
  grab:     { n: 'Faster Grabbers', e: '🦾', base: 90,  desc: '+25% grabber speed' },
  station:  { n: 'Sharper Knives & Hotter Ovens', e: '🔥', base: 100, desc: '+20% station speed' },
  chef:     { n: 'Comfy Shoes', e: '👟', base: 60,  desc: '+15% chef and waiter bot speed' },
  patience: { n: 'Cozy Seating', e: '🛋️', base: 70,  desc: '+12% customer patience' },
  market:   { n: 'Sanctuary Flyers', e: '📣', base: 120, desc: '+15% more customers' },
  tips:     { n: 'Fancy Plating', e: '✨', base: 150, desc: '+10% money per dish' },
};
export const UPGRADE_MAX = 12;

export const LOCATION_COSTS = [0, 400, 1500, 5000, 15000, 40000, 100000, 250000];

export const GRID_W = 9;
export const GRID_H = 13;
export const DOOR = { x: 4, y: GRID_H - 1 };
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const DIR_ARROWS = ['⬆️', '➡️', '⬇️', '⬅️'];
