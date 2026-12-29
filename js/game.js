'use strict';
/* table, plates, cutting, serving, drawing and scoring */
const cv = $('c'), g = cv.getContext('2d');
let H = 1150, FH = 620, L, li, di, D, items = [], pieces = [], plates = [], results = [];
let left = 0, running = false, over = true, paused = false, cutCount = 0, takeBack = false, pressed = null, holding = null;
let surpriseAt = null, shake = 0, punch = 0, last = 0, beatAt = 0, stroke = 0;
let showNums = store.get('nums', false);
/* Easy and Normal always show amounts, Hard is the player's choice, Holiday Rush never does */
const nums = () => L.id === 'easy' || L.id === 'normal' || L.id === 'hard' && showNums;
let usedShown = -1;
function meter() {
  $('used').hidden = !nums();
  if (!nums()) return;
  const n = Math.min(100, Math.round(shares().reduce((a, b) => a + b, 0) * 100));
  if (n === usedShown) return;
  usedShown = n;
  $('usedFill').style.transform = `scaleX(${n / 100})`;
  $('usedText').textContent = n + (D.pour ? '% poured' : '% served');
}

/* ---------- layout ---------- */
function plateLayout() {
  const n = plates.length, rows = n <= 3 ? [n] : n <= 8 ? [Math.ceil(n / 2), n >> 1] : [5, n - 5];
  const zone = H - FH, rowH = zone / rows.length, cols = Math.max(...rows), r = Math.min(108, 800 / cols / 2 - 10, rowH / 2 - 30);
  let k = 0;
  rows.forEach((count, row) => { for (let j = 0; j < count; j++, k++) { const p = plates[k]; p.x = 400 + (j - (count - 1) / 2) * (800 / cols); p.y = FH + rowH * row + rowH / 2 - 14; p.r = p.weight > 1 ? r * 1.1 : r } });
}
function sizeCanvas() {
  const box = $('stage').getBoundingClientRect(), k = Math.min(box.width / W, box.height / H);
  if (k > 0) cv.style.width = W * k + 'px', cv.style.height = H * k + 'px';
}
function fit() {
  const box = $('stage').getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  H = Math.round(Math.max(1040, Math.min(1500, W * box.height / Math.max(1, box.width))));
  FH = Math.round(H * .54);
  cv.width = W * dpr | 0; cv.height = H * dpr | 0; g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  sizeCanvas();
}
new ResizeObserver(sizeCanvas).observe($('stage'));

/* ---------- a new dish ---------- */
const addPlate = (name, weight) => plates.push({ name, weight, amt: 0, x: 400, y: H + 100, r: 60, bump: 0, full: false });
function deal() {
  pieces = items.map(it => ({ it, poly: it.outline, a0: it.f.round ? null : undefined, span: TAU, ox: 0, oy: 0, vx: 0, vy: 0, rot: 0, vr: 0, plate: -1, stroke: 0 }));
  plates.forEach(p => p.amt = 0); cutCount = 0; pressed = holding = null; fx.reset();
}
function loadDish() {
  D = L.dishes[di]; fit();
  const R = rng(`${TODAY}|${L.id}|${di}`), scale = Math.min(1, (FH - 40) / 600);
  items = D.pour ? [] : D.lay(R).map(s => {
    const solo = D.lay(rng('x')).length === 1;
    const rot = FOODS[s[0]].round ? 0 : (R() - .5) * (solo ? .12 : .3);
    return makeItem(s[0], s[1], 40 + s[2] * (FH - 60), s[3] * scale, rot);
  });
  if (D.cherries) {
    const it = items[0], from = R() * TAU;
    it.tops = Array.from({ length: D.cherries }, (_, i) => { const a = from + i / D.cherries * TAU + (R() - .5) * .34, d = it.w * (.2 + R() * .08); return [d * Math.cos(a), d * Math.sin(a)] });
  }
  plates = []; for (let i = 0; i < D.n; i++) addPlate(NAMES[i], L.double === i ? 2 : 1);
  deal(); plateLayout();
  left = L.time; running = false; over = false; takeBack = false; shake = punch = 0;
  surpriseAt = L.surprise && di % 2 === (R() < .5 ? 0 : 1) ? L.time * (.62 + R() * .18) : null;
}

/* ---------- words for the header ---------- */
function goalText() {
  if (L.double != null) return 'Daddy gets two helpings, everyone else one';
  if (D.cherries) return `${plates.length} plates, share the cherries too`;
  return `Same for all ${plates.length} plates`;
}

/* ---------- sharing maths ---------- */
const target = i => plates[i].weight / plates.reduce((s, p) => s + p.weight, 0);
const totalArea = () => items.reduce((s, i) => s + i.total, 0);
function shares() {
  if (D.pour) return plates.map(p => p.amt);
  const t = totalArea();
  return plates.map((_, k) => pieces.reduce((s, q) => s + (q.plate === k ? area(q.poly) : 0), 0) / t);
}
const pos = p => [p.it.x + p.ox, p.it.y + p.oy];
const pieceAt = (x, y) => [...pieces].reverse().find(p => p.plate < 0 && inside(p.poly, x - pos(p)[0], y - pos(p)[1]));
const plateAt = (x, y) => plates.findIndex(p => Math.hypot(p.x - x, p.y - y) < p.r + 20);

/* ---------- cutting ---------- */
function freshCut(a, b, it, made) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  cutCount++; sound.cut(); punch = 1;
  fx.slash(a, b);
  fx.splash((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, it.f.juice, -(b[1] - a[1]) / len, (b[0] - a[0]) / len);
  if (L.id !== 'rush') {
    /* praise a piece that is exactly a whole number of helpings */
    const one = totalArea() / plates.reduce((s, p) => s + p.weight, 0);
    const good = made.filter(q => { const n = area(q.poly) / one, k = Math.round(n); return k >= 1 && k <= 2 && Math.abs(n - k) < .06 * k });
    if (good.length) {
      for (const q of good) { const c = centroid(q.poly); fx.sparkle(pos(q)[0] + c[0], pos(q)[1] + c[1]) }
      sound.perfect(); fx.word('Clean cut!', 400, FH * .2, 80);
    }
  }
}
function push(p, nx, ny, s) { return { ...p, ox: p.ox + nx * s * 7, oy: p.oy + ny * s * 7, vx: nx * s * 2.4, vy: ny * s * 2.4, rot: 0, vr: s * .012, stroke } }

/* straight cut along a→b through one piece. Returns the two halves, or null. */
function split(p, a, b) {
  const [px, py] = pos(p), A = [a[0] - px, a[1] - py], B = [b[0] - px, b[1] - py];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
  const two = [1, -1].map(s => push({ ...p, poly: clip(p.poly, A, B, s), a0: undefined }, nx, ny, s));
  if (two.some(q => q.poly.length < 3 || area(q.poly) < p.it.total * .025)) return null;
  pieces.splice(pieces.indexOf(p), 1, ...two);
  return two;
}
/* one slice line from the middle of a round food out towards angle a */
function spoke(it, a) {
  if (L.guides) { const n = plates.length / gcd(items.length, plates.length), stepA = TAU / n, s = Math.round((a + TAU / 4) / stepA) * stepA - TAU / 4; if (Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) < .13) a = s }
  a = mod(a);
  const p = pieces.find(q => q.it === it && q.a0 !== undefined && (q.a0 === null || mod(a - q.a0) < q.span));
  if (!p) {
    /* this part was already cut straight across: slice it along the same line */
    const free = [...pieces].reverse().find(q => q.it === it && q.plate < 0 && q.a0 === undefined && chord(q.poly, [-q.ox, -q.oy], [Math.cos(a) * it.w - q.ox, Math.sin(a) * it.w - q.oy])?.[0] < .4);
    return free ? split(free, [it.x, it.y], [it.x + Math.cos(a) * it.w, it.y + Math.sin(a) * it.w]) : null;
  }
  if (p.plate >= 0) { sound.nope(); ui.say('That slice is on a plate. Tap the plate to take it back first.'); return null }
  const make = (a0, span) => {
    const mid = a0 + span / 2, k = span < TAU - 1e-6 ? 1 : 0;
    return { it, a0, span, poly: wedge(it.outline, a0, span), ox: p.ox + Math.cos(mid) * 5 * k, oy: p.oy + Math.sin(mid) * 5 * k, vx: Math.cos(mid) * 1.7 * k, vy: Math.sin(mid) * 1.7 * k, rot: 0, vr: .01 * k, plate: -1, stroke };
  };
  let made;
  if (p.a0 === null) made = [make(a, TAU)];
  else {
    const first = mod(a - p.a0), rest = p.span - first;
    if (first < .09 || rest < .09) return null;
    made = [make(p.a0, first), make(a, rest)];
  }
  pieces.splice(pieces.indexOf(p), 1, ...made);
  return made;
}

const fromMiddle = (it, a, b) => Math.min(Math.hypot(a[0] - it.x, a[1] - it.y), Math.hypot(b[0] - it.x, b[1] - it.y)) < it.R * .42;

/* Cut everything the swipe a→b passes through.
   live = finger still moving, so only cut what the blade has completely left. */
function swipe(a, b, live) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 40) return false;
  let any = false;
  const done = new Set();
  for (const p of [...pieces]) {
    if (p.plate >= 0 || p.stroke === stroke || done.has(p.it) && p.it.f.round) continue;
    /* a swipe that starts or stops at the middle of round food is a single slice line: slice() handles it */
    if (p.it.f.round && fromMiddle(p.it, a, b)) continue;
    const [px, py] = pos(p), t = chord(p.poly, [a[0] - px, a[1] - py], [b[0] - px, b[1] - py]);
    if (!t) continue;
    const full = t[0] >= 0 && t[1] <= 1;
    if (live ? !full : Math.min(1, t[1]) - Math.max(0, t[0]) < .55 * (t[1] - t[0])) continue;
    const it = p.it;
    if (it.f.round) {
      const miss = Math.abs(side(a, b, [it.x, it.y])) / len;
      if (miss < it.R * .36) {
        /* close enough to the middle: cut right through the centre, both ways */
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), m1 = spoke(it, ang), m2 = spoke(it, ang + Math.PI);
        const made = [...(m1 || []), ...(m2 || [])].filter(q => pieces.includes(q));
        done.add(it);
        if (m1 || m2) { any = true; freshCut([it.x - Math.cos(ang) * it.w / 2, it.y - Math.sin(ang) * it.w / 2], [it.x + Math.cos(ang) * it.w / 2, it.y + Math.sin(ang) * it.w / 2], it, made) }
        continue;
      }
    }
    const two = split(p, a, b);
    if (two) {
      any = true;
      const l = [a[0] + (b[0] - a[0]) * Math.max(0, t[0]), a[1] + (b[1] - a[1]) * Math.max(0, t[0])], r = [a[0] + (b[0] - a[0]) * Math.min(1, t[1]), a[1] + (b[1] - a[1]) * Math.min(1, t[1])];
      freshCut(l, r, it, two);
    }
  }
  return any;
}
/* half swipe (middle ↔ edge) or a tap: one slice line on a round food */
function slice(a, b) {
  const tap = Math.hypot(b[0] - a[0], b[1] - a[1]) < 24;
  for (const it of items) {
    if (!it.f.round) continue;
    const da = Math.hypot(a[0] - it.x, a[1] - it.y) / it.R, db = Math.hypot(b[0] - it.x, b[1] - it.y) / it.R;
    let end = null;
    if (tap) { if (db > .3 && db < 1.45) end = b; else if (db <= .3) { ui.say('Start in the middle and swipe outwards.'); return } }
    else if (da < .42 && db > .5) end = b;
    else if (db < .42 && da > .5) end = a;
    if (!end) continue;
    const ang = Math.atan2(end[1] - it.y, end[0] - it.x), made = spoke(it, ang);
    if (made) freshCut([it.x, it.y], [it.x + Math.cos(ang) * it.w * .52, it.y + Math.sin(ang) * it.w * .52], it, made);
    return;
  }
}

/* ---------- serving ---------- */
function toPlate(p, k) {
  p.plate = k; p.rot = p.vr = 0; plates[k].bump = 1; pieces.splice(pieces.indexOf(p), 1); pieces.push(p); sound.plop();
  fx.sparkle(plates[k].x, plates[k].y, 8);
}
function unplate(p) {
  p.plate = -1; p.ox = p.oy = p.vx = p.vy = 0;
  if (p.a0 !== null && p.span < TAU - 1e-6) { const c = centroid(p.poly), l = Math.hypot(...c) || 1; p.ox = c[0] / l * 10; p.oy = c[1] / l * 10 }
  sound.lift();
}
/* can this piece be picked up? A single food that hasn't been cut yet cannot. */
const movable = p => items.length > 1 || pieces.filter(q => q.it === p.it).length > 1;

/* ---------- touch ---------- */
const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height] };
cv.addEventListener('pointerdown', e => {
  if (over || paused || !e.isPrimary || pressed) return;
  e.preventDefault(); try { cv.setPointerCapture(e.pointerId) } catch (x) {}
  sound.unlock(); running = true; stroke++;
  const q = at(e), k = plateAt(...q);
  if (D.pour) { if (k >= 0) { holding = k; pressed = { q, cur: q }; sound.pour(true) } else ui.say('Press and hold one of the plates below.'); return }
  if (k >= 0) { const p = [...pieces].reverse().find(z => z.plate === k); if (p) pressed = { q, cur: q, carry: p }; return }
  const piece = pieceAt(...q);
  pressed = { q, cur: q, from: q, piece: piece && movable(piece) ? piece : null, hit: false, swished: false };
});
cv.addEventListener('pointermove', e => {
  if (!pressed || !e.isPrimary || D.pour) { if (pressed) pressed.cur = at(e); return }
  const q = at(e), m = pressed; m.cur = q;
  if (m.carry || m.piece) return;
  fx.blade(q);
  if (!m.swished && Math.hypot(q[0] - m.q[0], q[1] - m.q[1]) > 90) { m.swished = true; sound.swish() }
  if (swipe(m.from, q, true)) { m.hit = true; m.from = q }
});
function release(e) {
  if (!pressed || !e.isPrimary) return;
  const q = at(e), m = pressed; pressed = null; holding = null; sound.pour(false);
  if (over || D.pour) return;
  const k = plateAt(...q), moved = Math.hypot(q[0] - m.q[0], q[1] - m.q[1]);
  if (m.carry) { if (moved >= 25 && k >= 0) toPlate(m.carry, k); else unplate(m.carry); return }
  if (e.type === 'pointercancel') return;
  if (m.piece && k >= 0) return toPlate(m.piece, k);
  if (m.piece && q[1] > FH) return;
  if (!swipe(m.from, q, false) && !m.hit) slice(m.q, q);
}
cv.addEventListener('pointerup', release);
cv.addEventListener('pointercancel', release);

/* ---------- drawing ---------- */
function rrect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
function ell(x, y, rx, ry, fill, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fillStyle = fill; g.fill() }
function label(t, x, y, size, fill = '#fff', stroke = '#4a1259', font = 'Cherry') {
  g.font = `${font === 'Quicksand' ? 700 : 400} ${size}px ${font}, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = size * .22; g.strokeStyle = stroke; g.strokeText(t, x, y); g.fillStyle = fill; g.fillText(t, x, y);
}
const edgeCache = new WeakMap();
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function cutEdges(p) {
  if (p.poly === p.it.outline) return [];
  let e = edgeCache.get(p.poly);
  if (!e) {
    const o = p.it.outline;
    e = p.poly.map((a, i) => [a, p.poly[(i + 1) % p.poly.length]]).filter(([a, b]) => {
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      return !o.some((q, j) => segDist(mid, q, o[(j + 1) % o.length]) < 2.5);
    });
    /* the very first slice line has no gap yet, so draw it */
    if (p.a0 != null && p.span >= TAU - 1e-6) { const r = ray(o, p.a0); e.push([[0, 0], [r * Math.cos(p.a0), r * Math.sin(p.a0)]]) }
    edgeCache.set(p.poly, e);
  }
  return e;
}
function drawPiece(p, x, y, k = 1, depth = 14) {
  const path = () => { g.beginPath(); p.poly.forEach(q => g.lineTo(q[0], q[1])); g.closePath() };
  const c = centroid(p.poly);
  g.save(); g.translate(x + c[0] * k, y + c[1] * k); g.rotate(p.rot); g.scale(k, k); g.translate(-c[0], -c[1]);
  g.save(); g.translate(0, depth + 9); path(); g.fillStyle = '#3a0a4a2e'; g.fill(); g.restore();
  g.save(); g.translate(0, depth); path(); g.fillStyle = p.it.f.edge; g.fill(); g.restore();
  g.save(); path(); g.clip(); g.drawImage(p.it.sprite, -p.it.S / 2, -p.it.S / 2, p.it.S, p.it.S);
  const edges = cutEdges(p);
  if (edges.length) {
    g.beginPath(); for (const [u, v] of edges) { g.moveTo(u[0], u[1]); g.lineTo(v[0], v[1]) }
    g.lineCap = 'round'; g.lineWidth = 16; g.strokeStyle = p.it.f.edge; g.stroke(); g.lineWidth = 10; g.strokeStyle = p.it.f.crumb; g.stroke();
  }
  g.restore();
  for (const t of p.it.tops) if (inside(p.poly, t[0], t[1])) cherry(t[0], t[1]);
  g.restore();
}
function cherry(x, y) { ell(x + 3, y + 6, 19, 17, '#7a0b2a66'); ell(x, y, 19, 19, '#d90f3f'); ell(x - 6, y - 7, 6, 4, '#ffb3c4', -.6); g.strokeStyle = '#3f8f3a'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - 14); g.quadraticCurveTo(x + 6, y - 34, x + 20, y - 36); g.stroke() }
function face(x, y, mood) {
  ell(x, y + 3, 26, 26, '#4a125955'); ell(x, y, 26, 26, mood === 'mad' ? '#ff7a6b' : '#ffd93d');
  g.strokeStyle = '#4a1259'; g.lineWidth = 4; g.lineCap = 'round';
  for (const s of [-1, 1]) { ell(x + s * 8, y - 5, 3.4, mood === 'yum' ? 2 : 4.4, '#4a1259'); if (mood === 'mad') { g.beginPath(); g.moveTo(x + s * 14, y - 16); g.lineTo(x + s * 4, y - 11); g.stroke() } }
  g.beginPath();
  if (mood === 'happy' || mood === 'yum') g.arc(x, y + 3, 11, .2, Math.PI - .2);
  else if (mood === 'mad') g.arc(x, y + 19, 10, Math.PI + .5, TAU - .5);
  else { g.moveTo(x - 8, y + 11); g.lineTo(x + 8, y + 11) }
  g.stroke();
}
function mound(x, y, r, spec, seed) {
  if (spec.drink) { ell(x, y, r, r, spec.base); ell(x - r * .3, y - r * .35, r * .28, r * .14, '#ff8fc088', -.6); return }
  ell(x, y + r * .1, r, r * .9, '#00000022'); ell(x, y, r, r * .9, spec.base);
  const rand = rng(seed);
  for (let i = 0; i < r * 1.5; i++) { const a = rand() * TAU, d = Math.sqrt(rand()) * r * .86; ell(x + d * Math.cos(a), y + d * Math.sin(a) * .9, 6, 2.6, spec.bits[i % spec.bits.length], rand() * 3) }
}
function table() {
  g.fillStyle = '#fff7ec'; rrect(14, 12, W - 28, FH - 22, 44); g.fill();
  g.save(); g.clip(); g.fillStyle = '#ff5c9a1c';
  for (let x = 14; x < W; x += 96) g.fillRect(x, 0, 48, FH);
  for (let y = 12; y < FH; y += 96) g.fillRect(0, y, W, 48);
  g.restore(); g.lineWidth = 9; g.strokeStyle = '#fff'; rrect(14, 12, W - 28, FH - 22, 44); g.stroke();
}
function hand(x, y, down) { g.save(); g.translate(x, y); g.scale(down ? .88 : 1, down ? .88 : 1); g.font = '100px system-ui'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('👆', 6, -10); g.restore() }
/* shows what to do until the first touch */
function coachHint(now) {
  const t = calm ? .6 : (now % 2800) / 2800, k = Math.min(1, t * 1.4);
  if (D.pour) {
    const p = plates[0];
    for (const d of [0, .5]) { const u = (t + d) % 1; g.beginPath(); g.arc(p.x, p.y, p.r * (.5 + u), 0, TAU); g.lineWidth = 8; g.strokeStyle = `rgba(255,224,74,${1 - u})`; g.stroke() }
    hand(p.x, p.y, t > .2 && t < .8);
    label('Press and hold', 400, FH - 56, 52, '#ffe04a');
    return;
  }
  const it = items[0], round = it.f.round;
  const x = items.length > 1 && !round ? 400 : it.x, top = round ? it.y - it.h / 2 - 40 : 50, end = round ? it.y + it.h / 2 + 40 : (items.length > 1 ? FH - 60 : it.y + it.h / 2 + 50);
  const x0 = items.length > 1 && round ? it.x : x, y = top + k * (end - top);
  g.setLineDash([18, 14]); g.strokeStyle = '#7a1f8f'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, top); g.lineTo(x0, y); g.stroke(); g.setLineDash([]);
  hand(x0, y, true);
  label('Swipe to cut', 400, FH - 46, 46, '#ffe04a');
}
/* after the first cut, show a piece travelling to a plate until something is served */
function carryHint(now) {
  const p = [...pieces].reverse().find(z => z.plate < 0 && movable(z)); if (!p) return;
  const [cx, cy] = centroid(p.poly), [ox, oy] = pos(p), to = plates[0];
  const x = cx + ox, y = cy + oy, k = calm ? 1 : Math.min(1, (now % 2400) / 1700);
  g.save(); g.setLineDash([4, 20]); g.lineCap = 'round'; g.lineWidth = 10; g.strokeStyle = '#7a1f8f';
  g.beginPath(); g.moveTo(x, y); g.lineTo(to.x, to.y); g.stroke(); g.restore();
  g.beginPath(); g.arc(to.x, to.y, to.r + 12 + Math.sin(now / 200) * 5, 0, TAU); g.lineWidth = 9; g.strokeStyle = '#ffe04a'; g.stroke();
  hand(x + (to.x - x) * k, y + (to.y - y) * k, true);
  label('Now drag it to a plate', 400, FH - 40, 46, '#ffe04a');
}
function draw(now) {
  g.clearRect(0, 0, W, H);
  g.save();
  if (!calm) { if (shake > 0) g.translate(Math.sin(now / 22) * shake * 12, 0); if (punch > 0) { const s = 1 + Math.sin(punch * Math.PI) * .012; g.translate(400, FH / 2); g.scale(s, s); g.translate(-400, -FH / 2) } }
  table(); fx.under(g);
  const sh = shares(), spec = POURS[D.pour];
  if (D.pour) {
    const used = plates.reduce((s, p) => s + p.amt, 0), cy = FH / 2, r = Math.min(225, FH / 2 - 60), rest = Math.max(0, 1 - used);
    ell(400, cy + 18, r + 22, r + 22, '#3a0a4a33');
    for (const s of [-1, 1]) { g.fillStyle = spec.vessel; rrect(400 + s * (r + 24) - 27, cy - 44, 54, 88, 22); g.fill() }
    ell(400, cy, r + 22, r + 22, spec.vessel); ell(400, cy, r + 4, r + 4, '#ffffff33'); ell(400, cy, r - 8, r - 8, '#00000055');
    if (rest > .004) mound(400, cy, (r - 12) * Math.sqrt(rest), spec, 'pot');
    if (holding !== null && !takeBack && rest > .001) {
      const p = plates[holding];
      for (let i = 0; i < 16; i++) { const u = (i / 16 + now / 420) % 1, x = 400 + (p.x - 400) * u, y = cy + (p.y - cy) * u - Math.sin(u * Math.PI) * 130; ell(x, y, 13 - u * 4, 13 - u * 4, spec.bits[i % 4] || spec.base) }
    }
  } else {
    for (const p of pieces) if (p.plate < 0 && p !== pressed?.carry) drawPiece(p, ...pos(p));
    if (nums()) for (const p of pieces) if (p.plate < 0 && pieces.length > items.length) { const c = centroid(p.poly), a = area(p.poly) / totalArea(); if (a > .03) label(Math.round(a * 100) + '%', pos(p)[0] + c[0], pos(p)[1] + c[1], 30) }
    if (L.guides && !over) for (const it of items) if (it.f.round) {
      const n = plates.length / gcd(items.length, plates.length);
      g.setLineDash([4, 16]); g.lineCap = 'round'; g.lineWidth = 8; g.strokeStyle = '#b04cd6';
      for (let k = 0; k < n; k++) { const a = k / n * TAU - TAU / 4, rr = ray(it.outline, a); g.beginPath(); g.moveTo(it.x + (rr + 14) * Math.cos(a), it.y + (rr + 14) * Math.sin(a)); g.lineTo(it.x + (rr + 46) * Math.cos(a), it.y + (rr + 46) * Math.sin(a)); g.stroke() }
      g.setLineDash([]);
    }
    if (!over) for (const it of items) if (it.f.round) { ell(it.x, it.y, 13, 13, '#4a125966'); ell(it.x, it.y, 8, 8, '#fff') }
  }
  plates.forEach((p, k) => {
    const s = 1 + Math.sin(p.bump * Math.PI) * .1, t = target(k), err = (sh[k] - t) / t, dbl = p.weight > 1;
    g.save(); g.translate(p.x, p.y); g.scale(s, s);
    ell(0, 9, p.r, p.r, '#3a0a4a38');
    if (spec?.drink) { ell(0, 0, p.r, p.r, dbl ? '#ffd45e' : '#ffffffcc'); ell(0, 0, p.r * .8, p.r * .8, '#cfeeff') }
    else { ell(0, 0, p.r, p.r, dbl ? '#ffd45e' : '#fff'); ell(0, 0, p.r * .86, p.r * .86, dbl ? '#e89a00' : '#ff9cc4'); ell(0, 0, p.r * .76, p.r * .76, '#fffaf4') }
    const mine = pieces.filter(q => q.plate === k && q !== pressed?.carry);
    mine.forEach((q, j) => {
      const c = centroid(q.poly), size = Math.sqrt(area(q.poly)), m = Math.min(.62, p.r * 1.05 / Math.max(size, 1) * (mine.length > 2 ? .6 : .85));
      const a = j * 2.4, d = mine.length > 1 ? p.r * .34 * Math.min(1, .5 + j * .2) : 0;
      drawPiece(q, d * Math.cos(a) - c[0] * m, d * Math.sin(a) - c[1] * m, m, 9);
    });
    if (spec && p.amt > .002) mound(0, 0, Math.min(p.r * .72, p.r * 1.7 * Math.sqrt(p.amt)), spec, 'p' + k);
    if (holding === k) { g.setLineDash([22, 16]); g.lineDashOffset = -now / 12; g.beginPath(); g.arc(0, 0, p.r + 10, 0, TAU); g.lineWidth = 9; g.strokeStyle = '#ffe04a'; g.stroke(); g.setLineDash([]) }
    if (nums()) {
      /* Easy: a full ring means "enough". Otherwise the ring is this plate's slice of all the food. */
      const easy = L.id === 'easy', full = easy ? sh[k] / t : sh[k];
      g.lineCap = 'round'; g.lineWidth = 9;
      g.beginPath(); g.arc(0, 0, p.r + 3, 0, TAU); g.strokeStyle = '#ffffff55'; g.stroke();
      if (full > .005) { g.beginPath(); g.arc(0, 0, p.r + 3, -TAU / 4, -TAU / 4 + TAU * Math.min(1, full)); g.strokeStyle = !easy ? '#ffe04a' : err > .1 ? '#ff2e63' : err > -.1 ? '#2ed9a7' : '#ffe04a'; g.stroke() }
    }
    g.restore();
    const mood = over ? (Math.abs(err) < .1 ? 'happy' : Math.abs(err) < .3 ? 'meh' : 'mad') : holding === k ? 'yum' : sh[k] > 0 ? 'happy' : 'meh';
    face(p.x + p.r * .72, p.y - p.r * .72, mood);
    if (dbl) label('×2', p.x - p.r * .72, p.y - p.r * .72, 40, '#ffe04a');
    label(p.name + (nums() ? ` ${Math.round(sh[k] * 100)}%` : ''), p.x, p.y + p.r + 19, plates.length > 8 ? 26 : 32, '#fff', '#4a1259', 'Quicksand');
  });
  if (pressed?.carry || pressed?.piece) {
    const m = pressed, [x, y] = m.cur, c = m.carry || (y > FH ? m.piece : null);
    if (c && Math.hypot(x - m.q[0], y - m.q[1]) > 20) { const mid = centroid(c.poly), k = Math.min(.75, 190 / Math.sqrt(area(c.poly))); drawPiece(c, x - mid[0] * k, y - 70 - mid[1] * k, k) }
    else if (!c) { g.lineCap = 'round'; g.beginPath(); g.moveTo(...m.q); g.lineTo(x, y); g.strokeStyle = '#fff'; g.lineWidth = 9; g.stroke() }
  }
  if (!running && !over && !paused) coachHint(now);
  else if (!D.pour && !over && !paused && !pressed && cutCount > 0 && !pieces.some(z => z.plate >= 0)) carryHint(now);
  fx.over(g, label);
  g.restore();
}

/* ---------- the clock ---------- */
function step(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (D && !$('game').hidden) {
    if (running && !over && !paused) {
      left -= dt;
      if (holding !== null) {
        const p = plates[holding], used = plates.reduce((s, q) => s + q.amt, 0), rate = dt * .15;
        p.amt = takeBack ? Math.max(0, p.amt - rate) : p.amt + Math.max(0, Math.min(rate, 1 - used));
        p.bump = Math.max(p.bump, .25);
      }
      if (surpriseAt !== null && left <= surpriseAt) { surpriseAt = null; addPlate('Visitor', 1); plateLayout(); ui.goal(); shake = 1; sound.knock(); fx.word('Surprise visitor!', 400, FH / 2, 70) }
      const low = left < L.time * .25;
      if (low && now - beatAt > Math.max(380, left * 90)) { beatAt = now; sound.beat() }
      if (left <= 0) { left = 0; finish(true) }
      $('fill').style.transform = `scaleX(${left / L.time})`;
      $('timer').classList.toggle('low', low);
    }
    const f = dt * 60;
    for (const p of pieces) { p.ox += p.vx * f; p.oy += p.vy * f; p.vx *= .88 ** f; p.vy *= .88 ** f; p.rot += p.vr * f; p.vr = (p.vr - p.rot * .12 * f) * .8 ** f }
    for (const p of plates) p.bump = Math.max(0, p.bump - dt * 3.5);
    meter();
    fx.update(dt); shake = Math.max(0, shake - dt * 2); punch = Math.max(0, punch - dt * 6);
    draw(now);
  }
  requestAnimationFrame(step);
}

/* ---------- scoring ---------- */
const stars = s => s >= 92 ? 3 : s >= 78 ? 2 : s >= 55 ? 1 : 0;
function verdict(share, t) {
  const d = (share - t) / t;
  if (share < .012) return ['mad', 'got nothing'];
  if (d < -.3) return ['mad', 'far too small'];
  if (d < -.1) return ['meh', 'a bit small'];
  if (d > .3) return ['mad', 'far too much'];
  if (d > .1) return ['meh', 'a bit much'];
  return ['happy', 'just right'];
}
function score(timeUp) {
  const sh = shares(), off = sh.reduce((s, x, i) => s + Math.abs(x - target(i)), 0);
  let fair = Math.max(0, 1 - off);
  let cherries = null;
  if (D.cherries) {
    const got = plates.map((_, k) => pieces.filter(q => q.plate === k).reduce((s, q) => s + q.it.tops.filter(t => inside(q.poly, ...t)).length, 0));
    const miss = got.reduce((s, n, i) => s + Math.abs(n - target(i) * D.cherries), 0) / D.cherries;
    fair *= 1 - .2 * Math.min(1, miss); cherries = miss < .2;
  }
  const speed = fair > .85 && !timeUp ? 10 * left / L.time : 0;
  const extra = D.pour ? 0 : Math.min(6, Math.max(0, cutCount - plates.length - items.length));
  return { sc: Math.max(0, Math.min(100, Math.round(fair * 93 + speed - extra))), fair: Math.round(fair * 100), cherries, leftover: 1 - sh.reduce((a, b) => a + b, 0) > .06 };
}
function finish(timeUp) {
  if (over) return;
  over = true; running = false; pressed = holding = null; sound.pour(false);
  $('timer').classList.remove('low');
  const r = score(timeUp), n = stars(r.sc), sh = shares();
  const people = plates.map((p, i) => { const [mood, text] = verdict(sh[i], target(i)); return { name: p.name, mood, text, share: Math.round(sh[i] * 100) } });
  results[di] = { ...r, stars: n, name: D.name, moods: people.map(p => ({ happy: '😄', meh: '😐', mad: '😠' })[p.mood]) };
  const earned = rank.dish(L.id, di, r.sc, people.filter(p => p.mood === 'happy').length);
  if (timeUp) { sound.lose(); shake = 1.2; fx.word("Time's up!", 400, FH / 2, 118, '#ff6b6b') }
  else { n ? sound.win(n) : sound.lose(); if (!n) shake = .8 }
  if (n === 3) fx.confetti();
  setTimeout(() => { if (over && !$('game').hidden) ui.result(r, n, people, timeUp, earned) }, timeUp ? 1300 : 800);
}
