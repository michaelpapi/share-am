'use strict';
/* helpers, saved settings, daily seed, geometry and artwork */
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2, W = 800;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('sa3.' + k)) ?? d } catch (e) { return d } },
  set(k, v) { try { localStorage.setItem('sa3.' + k, JSON.stringify(v)) } catch (e) {} }
};

/* everyone gets the same table on the same date */
const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });
function rng(str) {
  let h = 1779033703;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = h << 13 | h >>> 19;
  return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 };
}

const gcd = (a, b) => b ? gcd(b, a % b) : a;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mod = a => (a % TAU + TAU) % TAU;
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1] } return Math.abs(a) / 2 };
function centroid(p) {
  let a = 0, x = 0, y = 0;
  for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length], c = q[0] * r[1] - r[0] * q[1]; a += c; x += (q[0] + r[0]) * c; y += (q[1] + r[1]) * c }
  return a ? [x / (3 * a), y / (3 * a)] : p[0];
}
const side = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
function clip(p, a, b, s) {
  const o = [];
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length], u = s * side(a, b, q), v = s * side(a, b, r);
    if (u >= 0) o.push(q);
    if ((u >= 0) !== (v >= 0)) { const t = u / (u - v); o.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]) }
  });
  return o;
}
function inside(p, x, y) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}
/* where the line a→b enters and leaves polygon p, as positions along the swipe (0 = start, 1 = end) */
function chord(p, a, b) {
  const ts = [], dx = b[0] - a[0], dy = b[1] - a[1];
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length], ex = r[0] - q[0], ey = r[1] - q[1], d = dx * ey - dy * ex;
    if (Math.abs(d) < 1e-9) return;
    const t = ((q[0] - a[0]) * ey - (q[1] - a[1]) * ex) / d, u = ((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / d;
    if (u >= 0 && u < 1) ts.push(t);
  });
  return ts.length < 2 ? null : [Math.min(...ts), Math.max(...ts)];
}
function ray(o, a) {
  const dx = Math.cos(a), dy = Math.sin(a); let best = 0;
  for (let i = 0; i < o.length; i++) {
    const q = o[i], r = o[(i + 1) % o.length], ex = r[0] - q[0], ey = r[1] - q[1], d = dx * ey - dy * ex;
    if (Math.abs(d) < 1e-9) continue;
    const t = (q[0] * ey - q[1] * ex) / d, u = (q[0] * dy - q[1] * dx) / d;
    if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t);
  }
  return best;
}
function wedge(o, a0, span) {
  const n = Math.max(6, Math.ceil(span / TAU * 120)), p = span < TAU - 1e-6 ? [[0, 0]] : [];
  for (let j = 0; j <= n; j++) { const a = a0 + span * j / n, r = ray(o, a); p.push([r * Math.cos(a), r * Math.sin(a)]) }
  return p;
}

/* pictures: the outline is traced from each one, so scoring measures the real food shape */
const artImg = {};
function trace(d, w, h) {
  const out = [];
  for (let i = 0; i < 240; i++) {
    const an = i / 240 * TAU, dx = Math.cos(an), dy = Math.sin(an); let far = 0;
    for (let r = 0; r < w + h; r++) {
      const x = Math.round(w / 2 + dx * r), y = Math.round(h / 2 + dy * r);
      if (x < 0 || y < 0 || x >= w || y >= h) break;
      if (d[(y * w + x) * 4 + 3] > 128) far = r;
    }
    out.push([dx * far / w, dy * far / w]);
  }
  return out;
}
const artReady = Promise.all(Object.entries(ART).map(([k, src]) => new Promise(done => {
  const im = new Image();
  im.onload = () => {
    const o = document.createElement('canvas'); o.width = 300; o.height = Math.round(300 * im.height / im.width);
    const q = o.getContext('2d'); q.drawImage(im, 0, 0, o.width, o.height);
    artImg[k] = { im, h: o.height / o.width, pts: trace(q.getImageData(0, 0, o.width, o.height).data, o.width, o.height) };
    done();
  };
  im.onerror = done; im.src = src;
})));
function makeItem(kind, x, y, width, rot) {
  const a = artImg[kind], w = width, h = w * a.h;
  const outline = a.pts.map(p => [p[0] * w, p[1] * w]).map(q => [q[0] * Math.cos(rot) - q[1] * Math.sin(rot), q[0] * Math.sin(rot) + q[1] * Math.cos(rot)]);
  const S = Math.ceil(Math.max(w, h) * 1.5), sprite = document.createElement('canvas'); sprite.width = sprite.height = S * 2;
  const c = sprite.getContext('2d'); c.scale(2, 2); c.translate(S / 2, S / 2); c.rotate(rot); c.drawImage(a.im, -w / 2, -h / 2, w, h);
  return { kind, f: FOODS[kind], x, y, w, h, R: Math.min(w, h) / 2, outline, sprite, S, total: area(outline), tops: [] };
}
