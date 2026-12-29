'use strict';
/* ====== 7-star rank. Edit the numbers here. ====== */
const rank = (() => {
  /* at = total points needed. need = [counter, how many, words] */
  const RANKS = [
    { name: 'Novice', at: 0 },
    { name: 'Amateur', at: 50 },
    { name: 'Skilled', at: 200 },
    { name: 'Professional', at: 900, need: ['hard', 8, 'Hard dishes passed'] },
    { name: 'Master', at: 1400, need: ['rush', 3, 'Holiday Rush dishes passed'] },
    { name: 'Veteran', at: 2900, need: ['rush', 12, 'Holiday Rush dishes passed'] },
    { name: 'Legend', at: 4000, need: ['perfect', 25, 'three-star dishes'] }
  ];
  const PAY = { easy: 10, normal: 15, hard: 25, rush: 40 }, PERFECT = 5, DAILY = 20, SHARE = 10;
  const me = Object.assign({ pts: 0, meals: 0, hard: 0, rush: 0, perfect: 0, day: '', paid: [] }, store.get('rank', {}));
  const tier = () => { let i = 0; while (RANKS[i + 1] && me.pts >= RANKS[i + 1].at && (!RANKS[i + 1].need || me[RANKS[i + 1].need[0]] >= RANKS[i + 1].need[1])) i++; return i };
  function today() { if (me.day !== TODAY) { me.day = TODAY; me.paid = [] } }
  /* each reward pays once per day, so replaying the same table cannot farm points */
  function once(key, pts) { if (me.paid.includes(key)) return false; me.paid.push(key); me.pts += pts; return true }
  function save() { store.set('rank', me); paint() }
  const COLORS = ['#b8b0bd', '#ff8fb8', '#22b573', '#3b82f6', '#8e4ec6', '#e5484d', '#f4b400', '#14b8c4'];
  const NAMES = [...RANKS.map(r => r.name), 'Odogwu'];
  const dot = i => `<i class="dot" style="background:${COLORS[i]}"></i>`;
  function paint() { $('rankDot').style.background = COLORS[me.odogwu ? 7 : tier()] }
  /* the ladder, highest first. Odogwu appears only once earned. */
  function ladder(who) {
    const i = me.odogwu ? 7 : tier(), next = RANKS[i + 1], n = next?.need;
    const left = next ? [me.pts < next.at ? `earn ${next.at - me.pts} more points` : '', n && me[n[0]] < n[1] ? `get ${n[1] - me[n[0]]} more ${n[2]}` : ''].filter(Boolean).join(' and ') : '';
    return `<h2>My rank</h2><ul class="ladder">${NAMES.slice(0, me.odogwu ? 8 : 7).map((name, k) =>
      `<li class="${k === i ? 'mine' : ''}">${dot(k)}<span>${name}</span>${k === i ? `<em>${esc(who)}, you are here</em>` : ''}</li>`).reverse().join('')}</ul>
      <p>${next ? `To reach ${next.name}: ${left}.` : 'You are at the top.'}</p><p>${me.pts} points · ${me.meals} happy plates</p>`;
  }
  return {
    paint,
    ladder, dot, names: NAMES,
    /* the signed-in account's numbers replace what is on this phone */
    load(p) { for (const k of ['pts', 'meals', 'hard', 'rush', 'perfect']) me[k] = p[k] || 0; me.odogwu = !!p.odogwu; me.day = ''; save() },
    /* returns the line to show on the result popup */
    dish(level, di, score, happy) {
      online.dish(level, di, score, happy);
      today();
      const before = tier(), had = me.pts;
      once('daily', DAILY);
      if (score >= 55) {
        if (once(`${level}${di}`, PAY[level])) { me.meals += happy; if (level in me) me[level]++ }
        if (score >= 92 && once(`${level}${di}p`, PERFECT)) me.perfect++;
      }
      save();
      const now = tier();
      return now > before ? `New rank: ${RANKS[now].name}` : me.pts > had ? `+${me.pts - had} rank points` : '';
    },
    share() { online.share(); today(); once('share', SHARE); save() }
  };
})();
