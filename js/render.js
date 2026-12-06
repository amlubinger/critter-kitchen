// ---------------------------------------------------------------------------
// Critter Kitchen: canvas renderer
// ---------------------------------------------------------------------------
import { ITEMS, STATIONS, OBJECTS, RESTAURANTS, ANIMALS, GRID_W, GRID_H, DOOR, DIRS, PROC } from './data.js';
import { G } from './sim.js';

const FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",system-ui,sans-serif';
const ANIMAL_MAP = Object.fromEntries(ANIMALS.map(a => [a.id, a]));

export const view = { ts: 40, ox: 0, oy: 0, w: 0, h: 0, dpr: 1 };
let canvas, ctx;
const popups = [];

export function initRenderer(c) {
  canvas = c; ctx = c.getContext('2d');
  resize();
}
export function resize() {
  const rect = canvas.getBoundingClientRect();
  view.dpr = Math.min(3, window.devicePixelRatio || 1);
  view.w = rect.width; view.h = rect.height;
  canvas.width = Math.round(rect.width * view.dpr);
  canvas.height = Math.round(rect.height * view.dpr);
  const pad = 14;
  view.ts = Math.floor(Math.min((view.w - pad * 2) / GRID_W, (view.h - pad * 2 - 10) / (GRID_H + 0.4)));
  view.ox = Math.round((view.w - view.ts * GRID_W) / 2);
  view.oy = Math.round((view.h - view.ts * (GRID_H + 0.4)) / 2) + 4;
}
export function screenToTile(px, py) {
  return { x: Math.floor((px - view.ox) / view.ts), y: Math.floor((py - view.oy) / view.ts) };
}
export function tileCenter(x, y) {
  return { x: view.ox + (x + 0.5) * view.ts, y: view.oy + (y + 0.5) * view.ts };
}

// ---------- emoji cache ----------
const cache = new Map();
function emojiImg(e, size) {
  const px = Math.max(8, Math.round(size * view.dpr));
  const k = e + '|' + px;
  let c = cache.get(k);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = Math.ceil(px * 1.3);
    const x = c.getContext('2d');
    x.font = `${px}px ${FONT}`;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(e, c.width / 2, c.height / 2 + px * 0.06);
    cache.set(k, c);
    if (cache.size > 600) cache.delete(cache.keys().next().value);
  }
  return c;
}
export function drawEmoji(e, cx, cy, size, alpha = 1) {
  const img = emojiImg(e, size);
  const s = img.width / view.dpr;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(img, cx - s / 2, cy - s / 2, s, s);
  if (alpha !== 1) ctx.globalAlpha = 1;
}
export function drawItem(id, cx, cy, size) {
  const it = ITEMS[id];
  if (!it) return;
  drawEmoji(it.e, cx, cy, size);
  if (it.b) {
    const bs = size * 0.5;
    const bx = cx + size * 0.38, by = cy + size * 0.32;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.arc(bx, by, bs * 0.62, 0, Math.PI * 2); ctx.fill();
    drawEmoji(it.b, bx, by, bs);
  }
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------- popups ----------
export function addPopup(x, y, text, color = '#2b2d42', big = false) {
  popups.push({ x, y, text, color, t0: performance.now(), t: 0, big });
}

// ---------- main draw ----------
export function draw(r, ui, now) {
  const { ts, ox, oy, dpr } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const T = RESTAURANTS[r.type];
  ctx.fillStyle = '#fdf6ec';
  ctx.fillRect(0, 0, view.w, view.h);

  // walls
  const wall = ts * 0.22;
  ctx.fillStyle = '#8d6e63';
  rr(ox - wall, oy - wall, ts * GRID_W + wall * 2, ts * GRID_H + wall * 2, ts * 0.3);
  ctx.fill();
  // floor checker
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    ctx.fillStyle = T.floor[(x + y) & 1];
    ctx.fillRect(ox + x * ts, oy + y * ts, ts + 0.5, ts + 0.5);
  }
  // door + mat
  const d = tileCenter(DOOR.x, DOOR.y);
  ctx.fillStyle = T.floor[0];
  ctx.fillRect(ox + DOOR.x * ts + 2, oy + GRID_H * ts - 1, ts - 4, wall + 2);
  ctx.fillStyle = 'rgba(141,110,99,0.25)';
  rr(ox + DOOR.x * ts + ts * 0.12, oy + DOOR.y * ts + ts * 0.25, ts * 0.76, ts * 0.6, ts * 0.12); ctx.fill();
  drawEmoji('🚪', d.x, oy + GRID_H * ts + wall * 0.5 + ts * 0.25, ts * 0.35, 0.8);

  // build grid
  if (ui.mode === 'build') {
    ctx.strokeStyle = 'rgba(0,0,0,0.08)'; ctx.lineWidth = 1;
    for (let x = 0; x <= GRID_W; x++) { ctx.beginPath(); ctx.moveTo(ox + x * ts, oy); ctx.lineTo(ox + x * ts, oy + GRID_H * ts); ctx.stroke(); }
    for (let y = 0; y <= GRID_H; y++) { ctx.beginPath(); ctx.moveTo(ox, oy + y * ts); ctx.lineTo(ox + GRID_W * ts, oy + y * ts); ctx.stroke(); }
  }

  // objects: belts first (they're on the floor), then everything else
  const objs = [...r.objs.values()];
  for (const o of objs) if (o.t === 'conveyor' || o.t === 'splitter' || o.t === 'bot') drawObj(r, o, ui, now);
  for (const o of objs) if (!(o.t === 'conveyor' || o.t === 'splitter' || o.t === 'bot')) drawObj(r, o, ui, now);
  // items on belts on top
  for (const o of objs) if ((o.t === 'conveyor' || o.t === 'splitter') && o.item) {
    const c = tileCenter(o.x, o.y);
    const [dx, dy] = DIRS[o.dir];
    const p = o.prog - 0.5;
    drawItem(o.item, c.x + dx * p * ts * 0.9, c.y + dy * p * ts * 0.9, ts * 0.58);
  }
  // grabber held items on top of everything static
  for (const o of objs) if (o.t === 'grabber' && o.held) {
    const c = tileCenter(o.x, o.y);
    const [dx, dy] = DIRS[o.dir];
    const p = o.prog - 0.5;
    drawItem(o.held, c.x + dx * p * ts, c.y + dy * p * ts, ts * 0.5);
  }

  // customers
  const custs = [...r.customers].sort((a, b) => a.y - b.y);
  for (const c of custs) drawCustomer(r, c, now);
  // bots
  for (const b of r.bots) {
    const c = tileCenter(b.x, b.y);
    const bob = Math.sin(now / 200 + b.id) * ts * 0.04;
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + ts * 0.3, ts * 0.28, ts * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    drawEmoji('🤖', c.x, c.y + bob, ts * 0.62);
    if (b.held) drawItem(b.held, c.x, c.y - ts * 0.45 + bob, ts * 0.45);
  }
  // chef
  drawChef(r, now);

  // build highlight
  if (ui.mode === 'build' && ui.hover) {
    const { x, y } = ui.hover;
    ctx.strokeStyle = ui.hoverOk ? '#2a9d8f' : '#e63946'; ctx.lineWidth = 3;
    rr(ox + x * ts + 2, oy + y * ts + 2, ts - 4, ts - 4, 6); ctx.stroke();
  }
  if (ui.selected) {
    const o = ui.selected;
    ctx.strokeStyle = '#f4a259'; ctx.lineWidth = 3;
    rr(ox + o.x * ts + 1, oy + o.y * ts + 1, ts - 2, ts - 2, 7); ctx.stroke();
  }
  // tap marker
  if (ui.tapMark && now - ui.tapMark.t < 350) {
    const c = tileCenter(ui.tapMark.x, ui.tapMark.y);
    const k = (now - ui.tapMark.t) / 350;
    ctx.strokeStyle = `rgba(42,157,143,${1 - k})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(c.x, c.y, ts * (0.25 + k * 0.3), 0, Math.PI * 2); ctx.stroke();
  }

  // popups
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    p.t = (now - p.t0) / 1000;
    if (p.t > 1.4) { popups.splice(i, 1); continue; }
    const c = tileCenter(p.x, p.y);
    const a = Math.min(1, 2 * (1.4 - p.t));
    ctx.globalAlpha = a;
    ctx.font = `800 ${p.big ? ts * 0.5 : ts * 0.38}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'white';
    const yy = c.y - ts * 0.4 - p.t * ts * 0.7;
    ctx.strokeText(p.text, c.x, yy);
    ctx.fillStyle = p.color; ctx.fillText(p.text, c.x, yy);
    ctx.globalAlpha = 1;
  }
}

function drawArrow(cx, cy, dir, size, color) {
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(dir * Math.PI / 2);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.8, size * 0.2); ctx.lineTo(-size * 0.8, size * 0.2); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function progressBar(x, y, w, p, color = '#2a9d8f') {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  rr(x, y, w, 5, 2.5); ctx.fill();
  ctx.fillStyle = color;
  rr(x, y, Math.max(5, w * Math.min(1, p)), 5, 2.5); ctx.fill();
}

function drawObj(r, o, ui, now) {
  const { ts, ox, oy } = view;
  const x = ox + o.x * ts, y = oy + o.y * ts;
  const c = { x: x + ts / 2, y: y + ts / 2 };
  const pop = 1 + o.anim * 0.08;
  const m = ts * 0.06;
  switch (o.t) {
    case 'conveyor': case 'splitter': {
      ctx.fillStyle = '#6c757d';
      rr(x + m * 0.5, y + m * 0.5, ts - m, ts - m, ts * 0.12); ctx.fill();
      ctx.save();
      ctx.beginPath(); rr(x + m, y + m, ts - m * 2, ts - m * 2, ts * 0.1); ctx.clip();
      ctx.translate(c.x, c.y); ctx.rotate(o.dir * Math.PI / 2);
      const speed = 1.3 * (1 + 0.25 * G.upg.conv);
      const off = ((now / 1000) * speed * ts) % (ts / 3);
      ctx.strokeStyle = o.t === 'splitter' ? '#ffd166' : '#adb5bd'; ctx.lineWidth = ts * 0.07; ctx.lineCap = 'round';
      for (let k = -2; k <= 2; k++) {
        const yy = -k * ts / 3 - off + ts / 6;
        ctx.beginPath(); ctx.moveTo(-ts * 0.22, yy + ts * 0.1); ctx.lineTo(0, yy - ts * 0.04); ctx.lineTo(ts * 0.22, yy + ts * 0.1); ctx.stroke();
      }
      ctx.restore();
      if (o.t === 'splitter') drawEmoji('🔀', x + ts * 0.8, y + ts * 0.2, ts * 0.28);
      break;
    }
    case 'bot': {
      ctx.fillStyle = '#cfe8f6';
      ctx.beginPath(); ctx.arc(c.x, c.y, ts * 0.38, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4ea8de'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
      drawEmoji('⚡', c.x, c.y, ts * 0.35, 0.6);
      break;
    }
    case 'counter': case 'hatch': {
      ctx.fillStyle = o.t === 'hatch' ? '#ced4da' : '#c08552';
      rr(x + m, y + m, ts - m * 2, ts - m * 2, ts * 0.12); ctx.fill();
      ctx.fillStyle = o.t === 'hatch' ? '#e9ecef' : '#dda15e';
      rr(x + m * 1.8, y + m * 1.8, ts - m * 3.6, ts - m * 4.5, ts * 0.1); ctx.fill();
      if (o.t === 'hatch') drawEmoji('🛎️', x + ts * 0.8, y + ts * 0.22, ts * 0.28);
      if (o.item) drawItem(o.item, c.x, c.y - ts * 0.03, ts * 0.6 * pop);
      break;
    }
    case 'table': {
      ctx.fillStyle = 'rgba(0,0,0,0.1)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y + ts * 0.08, ts * 0.42, ts * 0.38, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e9c46a';
      ctx.beginPath(); ctx.arc(c.x, c.y, ts * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(c.x, c.y, ts * 0.24, 0, Math.PI * 2); ctx.fill();
      if (o.item) drawItem(o.item, c.x, c.y, ts * 0.52);
      break;
    }
    case 'crate': {
      ctx.fillStyle = '#b5835a';
      rr(x + m, y + m, ts - m * 2, ts - m * 2, ts * 0.08); ctx.fill();
      ctx.strokeStyle = '#8c5e3c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + m * 2, y + m * 2); ctx.lineTo(x + ts - m * 2, y + ts - m * 2); ctx.stroke();
      if (o.cfg.ing) drawItem(o.cfg.ing, c.x, c.y, ts * 0.6 * pop);
      else drawEmoji('❓', c.x, c.y, ts * 0.45);
      break;
    }
    case 'dispenser': {
      ctx.fillStyle = '#577590';
      rr(x + m, y + m, ts - m * 2, ts - m * 2, ts * 0.14); ctx.fill();
      ctx.fillStyle = '#90a8c3';
      rr(x + m * 2.2, y + m * 2.2, ts - m * 4.4, ts - m * 4.4, ts * 0.1); ctx.fill();
      const [dx, dy] = DIRS[o.dir];
      drawArrow(c.x + dx * ts * 0.36, c.y + dy * ts * 0.36, o.dir, ts * 0.1, '#ffd166');
      if (o.cfg.ing) drawItem(o.cfg.ing, c.x, c.y, ts * 0.5 * pop);
      else drawEmoji('❓', c.x, c.y, ts * 0.4);
      break;
    }
    case 'grabber': {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      rr(x + m, y + m, ts - m * 2, ts - m * 2, ts * 0.2); ctx.fill();
      const [dx, dy] = DIRS[o.dir];
      const p = o.held ? o.prog : 0;
      const ax = c.x + dx * (p - 0.5) * ts * 0.85, ay = c.y + dy * (p - 0.5) * ts * 0.85;
      ctx.strokeStyle = '#f4a259'; ctx.lineWidth = ts * 0.12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.fillStyle = '#495057';
      ctx.beginPath(); ctx.arc(c.x, c.y, ts * 0.17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4a259';
      ctx.beginPath(); ctx.arc(ax, ay, ts * 0.1, 0, Math.PI * 2); ctx.fill();
      drawArrow(c.x + dx * ts * 0.38, c.y + dy * ts * 0.38, o.dir, ts * 0.08, '#e76f51');
      if (o.cfg.filter) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath(); ctx.arc(x + ts * 0.22, y + ts * 0.22, ts * 0.17, 0, Math.PI * 2); ctx.fill();
        drawItem(o.cfg.filter, x + ts * 0.22, y + ts * 0.22, ts * 0.24);
      }
      break;
    }
    case 'chop': case 'stove': case 'oven': {
      const S = STATIONS[o.t];
      ctx.fillStyle = S.color;
      rr(x + m, y + m, ts - m * 2, ts - m * 2, ts * 0.12); ctx.fill();
      if (o.t === 'stove') {
        ctx.strokeStyle = '#495057'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(c.x, c.y, ts * 0.28, 0, Math.PI * 2); ctx.stroke();
      }
      if (o.t === 'oven') {
        ctx.fillStyle = '#6b4226';
        rr(x + ts * 0.18, y + ts * 0.3, ts * 0.64, ts * 0.5, 5); ctx.fill();
      }
      if (o.item) drawEmoji(S.e, x + ts * 0.2, y + ts * 0.2, ts * 0.26);
      else drawEmoji(S.e, c.x, c.y, ts * 0.5, 0.75);
      const working = o.item && PROC[o.t][o.item];
      if (o.item) {
        const jig = working ? Math.sin(now / 60) * ts * 0.02 : 0;
        drawItem(o.item, c.x + jig, c.y + ts * 0.02, ts * 0.52 * pop);
      }
      if (working) progressBar(x + ts * 0.15, y + ts * 0.82, ts * 0.7, o.prog);
      else if (o.item) drawEmoji('✅', x + ts * 0.8, y + ts * 0.2, ts * 0.22);
      break;
    }
    case 'trash': {
      drawEmoji('🗑️', c.x, c.y, ts * 0.7 * pop);
      break;
    }
    case 'plant': {
      drawEmoji('🪴', c.x, c.y, ts * 0.75);
      break;
    }
  }
  if (ui.mode === 'build' && OBJECTS[o.t].dir && o.t !== 'grabber' && o.t !== 'dispenser') {
    const [dx, dy] = DIRS[o.dir];
    drawArrow(c.x + dx * ts * 0.3, c.y + dy * ts * 0.3, o.dir, ts * 0.08, 'rgba(255,255,255,0.8)');
  }
}

function drawCustomer(r, c, now) {
  const { ts } = view;
  const a = ANIMAL_MAP[c.animal];
  const p = tileCenter(c.x, c.y);
  const walking = c.state === 'walkin' || c.state === 'leaving';
  const hop = walking ? Math.abs(Math.sin(now / 110 + c.id)) * ts * 0.1 : Math.sin(now / 500 + c.id) * ts * 0.02;
  const alpha = c.state === 'leaving' && c.y > GRID_H - 0.5 ? Math.max(0, 1 - (c.y - (GRID_H - 0.5)) * 1.5) : 1;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + ts * 0.3, ts * 0.3, ts * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = a.c;
  ctx.beginPath(); ctx.arc(p.x, p.y - hop, ts * 0.36, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  if (c.face < 0) { ctx.translate(p.x * 2, 0); ctx.scale(-1, 1); }
  drawEmoji(a.e, p.x, p.y - hop, ts * 0.52);
  ctx.restore();
  if (a.shaggy) { // highland cow fringe
    ctx.fillStyle = '#c1692c';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.ellipse(p.x + i * ts * 0.07, p.y - hop - ts * 0.18, ts * 0.06, ts * 0.11, i * 0.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  if (c.state === 'ordering') {
    const frac = Math.max(0, c.patience / c.maxPatience);
    const col = frac > 0.5 ? '#2a9d8f' : frac > 0.25 ? '#e9c46a' : '#e63946';
    // patience ring around the animal
    ctx.strokeStyle = col; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(p.x, p.y - hop, ts * 0.42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); ctx.stroke();
    // the order shown on their table
    const tc = tileCenter(c.tx, c.ty);
    const pulse = frac < 0.25 && !G.chill ? 1 + Math.sin(now / 90) * 0.07 : 1;
    ctx.fillStyle = 'white';
    ctx.beginPath(); ctx.arc(tc.x, tc.y, ts * 0.32 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(tc.x, tc.y, ts * 0.32 * pulse, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 0.9;
    drawItem(c.order, tc.x, tc.y, ts * 0.42 * pulse);
    ctx.globalAlpha = 1;
    drawEmoji('💬', p.x + ts * 0.3, p.y - ts * 0.42 - hop, ts * 0.26);
  } else if (c.state === 'seated') {
    drawEmoji('💭', p.x + ts * 0.25, p.y - ts * 0.6, ts * 0.35);
  } else if (c.state === 'eating') {
    drawEmoji(c.fav ? '😍' : '😋', p.x + ts * 0.28, p.y - ts * 0.5, ts * 0.3);
  } else if (c.state === 'leaving' && c.mood) {
    drawEmoji(c.mood, p.x + ts * 0.28, p.y - ts * 0.5, ts * 0.3, alpha);
  }
}

function drawChef(r, now) {
  const { ts } = view;
  const ch = r.chef;
  const p = tileCenter(ch.x, ch.y);
  const walking = ch.path.length > 0;
  const hop = walking ? Math.abs(Math.sin(now / 90)) * ts * 0.08 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + ts * 0.32, ts * 0.28, ts * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  if (ch.face < 0) { ctx.translate(p.x * 2, 0); ctx.scale(-1, 1); }
  drawEmoji('🧑‍🍳', p.x, p.y - hop, ts * 0.7);
  ctx.restore();
  if (ch.held) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(p.x, p.y - ts * 0.62 - hop, ts * 0.27, 0, Math.PI * 2); ctx.fill();
    drawItem(ch.held, p.x, p.y - ts * 0.62 - hop, ts * 0.42);
  }
}
