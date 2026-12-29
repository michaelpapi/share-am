'use strict';
/* the juice: blade trail, slash flash, splashes, stains, sparkles, floating words */
const fx = (() => {
  let trail = [], slashes = [], drops = [], stains = [], stars = [], words = [];
  const dot = (g, x, y, r, col) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = col; g.fill() };
  function star(g, x, y, r, col) {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, d = i % 2 ? r * .34 : r; g.lineTo(x + d * Math.cos(a), y + d * Math.sin(a)) }
    g.closePath(); g.fillStyle = col; g.fill();
  }
  return {
    reset() { trail = []; slashes = []; drops = []; stains = []; stars = []; words = [] },
    blade(p) { trail.push({ x: p[0], y: p[1], t: 1 }); if (trail.length > 22) trail.shift() },
    slash(a, b) { slashes.push({ a, b, t: 1 }) },
    splash(x, y, col, nx, ny) {
      if (calm) return;
      for (let i = 0; i < 26; i++) {
        const s = i % 2 ? 1 : -1, v = 4 + Math.random() * 12;
        drops.push({ x, y, u: nx * s * v + (Math.random() - .5) * 9, v: ny * s * v - Math.random() * 7, r: 3 + Math.random() * 8, t: 1, col });
      }
      for (let i = 0; i < 5; i++) stains.push({ x: x + (Math.random() - .5) * 190, y: y + (Math.random() - .5) * 190, r: 8 + Math.random() * 22, t: 1, col });
    },
    sparkle(x, y, n = 14) { if (!calm) for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 3 + Math.random() * 8; stars.push({ x, y, u: Math.cos(a) * v, v: Math.sin(a) * v, r: 8 + Math.random() * 14, t: 1 }) } },
    word(text, x, y, size = 76, col = '#ffe04a') { words.push({ text, x, y, size, col, t: 1.2 }) },
    update(dt) {
      const f = dt * 60;
      for (const p of trail) p.t -= dt * 3.5; trail = trail.filter(p => p.t > 0);
      for (const s of slashes) s.t -= dt * 1.8; slashes = slashes.filter(s => s.t > 0);
      for (const d of drops) { d.x += d.u * f; d.v += .65 * f; d.y += d.v * f; d.t -= dt * 1.5 } drops = drops.filter(d => d.t > 0);
      for (const s of stains) s.t -= dt * .35; stains = stains.filter(s => s.t > 0);
      for (const s of stars) { s.x += s.u * f; s.y += s.v * f; s.u *= .92 ** f; s.v *= .92 ** f; s.t -= dt * 1.6 } stars = stars.filter(s => s.t > 0);
      for (const w of words) w.t -= dt; words = words.filter(w => w.t > 0);
    },
    under(g) { for (const s of stains) { g.globalAlpha = Math.min(.3, s.t * .4); dot(g, s.x, s.y, s.r, s.col); dot(g, s.x + s.r, s.y + s.r * .4, s.r * .35, s.col) } g.globalAlpha = 1 },
    over(g, label) {
      g.lineCap = 'round';
      for (const s of slashes) {
        const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], l = Math.hypot(dx, dy) || 1, k = 60 / l;
        for (const [wide, col] of [[34, `rgba(255,224,74,${s.t * .45})`], [10, `rgba(255,255,255,${s.t})`]]) {
          g.beginPath(); g.moveTo(s.a[0] - dx * k, s.a[1] - dy * k); g.lineTo(s.b[0] + dx * k, s.b[1] + dy * k); g.lineWidth = wide * s.t; g.strokeStyle = col; g.stroke();
        }
      }
      for (const [wide, col] of [[36, 'rgba(176,76,214,.35)'], [22, 'rgba(127,230,255,.75)'], [9, '#fff']])
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1], b = trail[i];
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineWidth = Math.max(.5, wide * (i / trail.length) * b.t); g.strokeStyle = col; g.stroke();
        }
      for (const d of drops) { g.globalAlpha = Math.max(0, Math.min(1, d.t * 1.6)); dot(g, d.x, d.y, d.r, d.col); dot(g, d.x - d.r * .3, d.y - d.r * .3, d.r * .28, '#ffffffaa') }
      for (const s of stars) { g.globalAlpha = Math.max(0, s.t); star(g, s.x, s.y, s.r * s.t + 3, '#fff7b0') }
      for (const w of words) { g.globalAlpha = Math.min(1, w.t * 2.5); const pop = 1 + Math.max(0, w.t - .95) * 1.6; label(w.text, w.x, w.y - (1.2 - w.t) * 40, w.size * pop, w.col) }
      g.globalAlpha = 1;
    },
    confetti() {
      if (calm) return;
      const cols = ['#ff4f8b', '#ffd93d', '#2ed9a7', '#7fd3ff', '#b04cd6'];
      for (let i = 0; i < 70; i++) {
        const e = document.createElement('i'); e.className = 'bit'; e.style.background = cols[i % 5]; e.style.left = Math.random() * 100 + 'vw'; document.body.append(e);
        e.animate([{ transform: 'translate3d(0,-20px,0) rotate(0deg)' }, { transform: `translate3d(${(Math.random() - .5) * 180}px,105vh,0) rotate(${Math.random() * 900}deg)` }],
          { duration: 1400 + Math.random() * 1300, delay: Math.random() * 250, easing: 'cubic-bezier(.25,.6,.6,1)', fill: 'backwards' }).onfinish = () => e.remove();
      }
    }
  };
})();
