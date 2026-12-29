'use strict';
/* screens, how-to cards, result popup and share card */
const ui = (() => {
  const starRow = n => [0, 1, 2].map(i => `<b class="${i < n ? 'lit' : ''}" style="--i:${i}">★</b>`).join('');
  const show = id => { for (const s of ['home', 'map', 'game', 'final']) $(s).hidden = s !== id };
  const say = t => $('say').textContent = t;
  const goal = () => $('goal').textContent = goalText();

  /* ----- how-to cards ----- */
  const HOWTO = {
    cut: { title: 'Swipe to cut', body: '<b>1.</b> Swipe across the food to cut it.<br><b>2.</b> Drag each piece onto a plate.', demo: f => `<div class="demo swipe"><img src="${ART[f]}" alt=""><i></i><s>👆</s></div>${carryDemo(f)}` },
    round: { title: 'Cutting round food', body: '<b>Right across</b> cuts it in two.<br><b>From the middle outwards</b> makes one slice line, so you can make as many slices as you need. Tapping the edge does the same.<br><b>Then drag each piece onto a plate.</b>',
      demo: f => `<div class="pair"><figure><div class="demo swipe"><img src="${ART[f]}" alt=""><i></i><s>👆</s></div><figcaption>Right across</figcaption></figure><figure><div class="demo half"><img src="${ART[f]}" alt=""><i></i><s>👆</s></div><figcaption>Middle outwards</figcaption></figure></div>${carryDemo(f)}` },
    pour: { title: 'Press and hold', body: '<b>Hold your finger on a plate</b> to fill it. Lift your finger to stop. Gave too much? Tap “Take back”, then hold that plate.', demo: () => `<div class="demo hold"><u></u><u></u><s>👆</s></div>` },
    double: { title: 'Daddy gets a double share', body: 'Daddy gets <b>two helpings</b> where everyone else gets one. So his plate should hold twice as much as Mummy’s.',
      demo: () => `<div class="helpings"><figure><span class="dish gold"><img src="${ART.puff}" alt=""><img src="${ART.puff}" alt=""></span><figcaption>Daddy</figcaption></figure><figure><span class="dish"><img src="${ART.puff}" alt=""></span><figcaption>Mummy</figcaption></figure><figure><span class="dish"><img src="${ART.puff}" alt=""></span><figcaption>Junior</figcaption></figure></div>` }
  };
  const carryDemo = f => `<div class="carry" aria-hidden="true"><img src="${ART[f]}" alt=""><span class="dish"></span></div>`;
  let queue = [];
  function nextCard() {
    const c = queue.shift();
    if (!c) { $('howto').hidden = true; paused = false; return }
    paused = true; const h = HOWTO[c.id];
    $('howtoBody').innerHTML = `<h2>${h.title}</h2>${h.demo(c.food)}<p>${h.body}</p>`;
    $('howto').hidden = false; $('gotIt').textContent = queue.length ? 'Next' : 'Got it';
  }
  function cardsFor() {
    const list = [];
    if (L.double != null) list.push({ id: 'double' });
    if (D.pour) list.push({ id: 'pour' });
    else if (items.some(i => i.f.round)) list.push({ id: 'round', food: items[0].kind });
    else list.push({ id: 'cut', food: items[0].kind });
    return list;
  }
  function howto(force) {
    const seen = store.get('seen', {});
    queue = cardsFor().filter(c => force || !seen[c.id]);
    queue.forEach(c => seen[c.id] = 1); store.set('seen', seen);
    nextCard();
  }

  /* ----- one dish ----- */
  function load() {
    keep(di);
    const d = L.dishes[di];
    $('take').hidden = !d.pour; $('take').classList.remove('on');
    $('dishName').textContent = `Share ${d.name}`; $('goal').textContent = '\u00a0';
    $('dots').innerHTML = L.dishes.map((_, i) => `<i class="${i < di ? 'done' : i === di ? 'now' : ''}"></i>`).join('');
    $('sheet').hidden = true; $('howto').hidden = true; paused = false;
    loadDish();
    usedShown = -1; $('usedIcon').src = ART[L.icon]; meter();
    document.querySelector('.strip [data-nums]').style.visibility = L.id === 'hard' ? 'visible' : 'hidden';
    goal(); $('fill').style.transform = 'scaleX(1)'; $('timer').classList.remove('low');
    say(D.pour ? 'Hold a plate to fill it' : items.some(i => i.f.round) ? 'Swipe across, or middle outwards for one slice' : 'Swipe to cut, drag to a plate');
    howto(false);
  }
  function result(r, n, people, timeUp, earned) {
    const head = timeUp ? 'Time don finish!' : r.sc >= 92 ? 'Delicious!' : r.sc >= 78 ? 'Sweet!' : r.sc >= 55 ? 'Not bad!' : 'Wahala!';
    const bad = people.filter(p => p.mood !== 'happy').length;
    const line = !bad ? 'Everybody is happy. You keep the knife.' : timeUp ? `The food didn't go round in time. ${bad} of ${people.length} are not happy.` : bad === 1 ? 'Just one person is giving you a look.' : `${bad} of ${people.length} are not happy.`;
    const notes = [r.leftover ? 'Some food never reached a plate.' : '', r.cherries === false ? 'The cherries were not shared well.' : ''].join(' ');
    $('sheetBody').innerHTML = `<div class="stars">${starRow(n)}</div><h2 class="${n ? '' : 'bad'}">${head}</h2><p>${line} ${notes}</p>
      <ul class="people">${people.map((p, i) => `<li class="${p.mood}" style="--i:${i}"><span>${{ happy: '😄', meh: '😐', mad: '😠' }[p.mood]}</span><b>${p.name}</b><em>${p.text}${nums() ? ` (${p.share}%)` : ''}</em></li>`).join('')}</ul>
      <p class="points">${r.sc} points</p><p><b>${earned}</b></p>`;
    $('next').textContent = di === L.dishes.length - 1 ? 'See my total' : 'Next dish';
    $('sheet').hidden = false;
    keep(di + 1);
  }

  /* ----- end of a buffet ----- */
  const avg = () => Math.round(results.reduce((a, b) => a + b.sc, 0) / results.length);
  let cardFile = null;
  function summary() {
    store.set('run', null);
    const a = avg(), n = stars(a), best = store.get('best', {});
    best[L.id] = Math.max(best[L.id] || 0, a); store.set('best', best);
    const key = `first.${TODAY}.${L.id}`; if (store.get(key, null) === null) store.set(key, a);
    $('sheet').hidden = true; show('final');
    $('finalStars').innerHTML = starRow(n); $('finalScore').textContent = a;
    $('finalTitle').textContent = `${L.title} buffet served`;
    $('finalList').innerHTML = results.map(r => `<li><span>${r.name}</span><span class="m">${r.moods.join('')}</span><b>${r.sc}</b></li>`).join('');
    $('finalNote').textContent = store.get(key, a) === a ? "Today's first-try score." : `Your first try today was ${store.get(key, a)}.`;
    if (n >= 2) fx.confetti();
    cardFile = null; $('cardImg').hidden = $('cardHint').hidden = true;
    card().then(b => {
      if (!b) return;
      cardFile = new File([b], 'share-am-score.png', { type: 'image/png' });
      URL.revokeObjectURL($('cardImg').src); $('cardImg').src = URL.createObjectURL(b); $('cardImg').hidden = $('cardHint').hidden = false;
    });
  }
  async function card() {
    try { await Promise.all([document.fonts.load('80px Cherry'), document.fonts.load('700 40px Quicksand')]) } catch (e) {}
    const o = document.createElement('canvas'); o.width = 1080; o.height = 1350; const c = o.getContext('2d');
    const gr = c.createLinearGradient(0, 0, 0, 1350); gr.addColorStop(0, '#6d1fb0'); gr.addColorStop(1, '#ff5c9a'); c.fillStyle = gr; c.fillRect(0, 0, 1080, 1350);
    c.fillStyle = '#ffffff12'; for (let x = 0; x < 1080; x += 120) c.fillRect(x, 0, 60, 1350);
    const t = (s, x, y, size, fill = '#fff') => { c.font = `${size}px Cherry, system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * .2; c.strokeStyle = '#4a1259'; c.strokeText(s, x, y); c.fillStyle = fill; c.fillText(s, x, y) };
    const im = artImg[L.icon]; if (im) { c.drawImage(im.im, 50, 270, 250, 250 * im.h); c.drawImage(im.im, 790, 380, 230, 230 * im.h) }
    t('Share Am', 540, 130, 140, '#ffe04a'); t(`${L.title} buffet`, 540, 260, 52);
    t('★'.repeat(stars(avg())) + '☆'.repeat(3 - stars(avg())), 540, 370, 110, '#ffe04a'); t(String(avg()), 540, 540, 200);
    results.forEach((r, i) => {
      const y = 735 + i * 118; c.fillStyle = '#fffaf4'; c.beginPath(); c.roundRect ? c.roundRect(70, y - 50, 940, 100, 36) : c.rect(70, y - 50, 940, 100); c.fill();
      c.fillStyle = '#4a1259'; c.textAlign = 'left'; c.font = '700 40px Quicksand, system-ui'; c.fillText(r.name.replace(/^the /, ''), 110, y - 18); c.font = '34px system-ui'; c.fillText(r.moods.join(''), 110, y + 24);
      c.textAlign = 'right'; c.font = '58px Cherry, system-ui'; c.fillText(r.sc, 970, y);
    });
    t('Can you share better?', 540, 1240, 58); t(HANDLE || TODAY, 540, 1310, 34, '#ffe04a');
    return new Promise(res => o.toBlob(res, 'image/png'));
  }
  async function share() {
    rank.share();
    const squares = results.map(r => r.sc >= 92 ? '🟩' : r.sc >= 55 ? '🟨' : '🟥').join('');
    const text = `Share Am, ${L.title} ${avg()}/100 ${squares}\nCan you share better?${HANDLE ? ' ' + HANDLE : ''}`;
    const url = location.protocol.startsWith('http') ? location.href.split(/[?#]/)[0] : '';
    try {
      if (cardFile && navigator.canShare?.({ files: [cardFile] })) return await navigator.share({ files: [cardFile], text: `${text}\n${url}` });
      if (navigator.share) return await navigator.share({ text, url });
    } catch (e) { if (e.name === 'AbortError') return }
    if (cardFile) { const a = document.createElement('a'); a.href = URL.createObjectURL(cardFile); a.download = 'share-am-score.png'; a.click() }
    window.open('https://x.com/intent/post?text=' + encodeURIComponent(`${text}\n${url}`), '_blank', 'noopener');
  }

  /* ----- menus and buttons ----- */
  /* the unfinished buffet. Tables change daily, so it only lasts the day. */
  const keep = next => store.set('run', { li, di: next, results: results.slice(0, next), day: TODAY });
  const saved = () => { const r = store.get('run', null); return r && r.day === TODAY && LEVELS[r.li] ? r : null };
  function leave(screen) { over = true; running = false; paused = false; sound.pour(false); $('sheet').hidden = $('howto').hidden = true; show(screen) }
  function home() {
    leave('home'); rank.paint();
    const r = saved();
    $('resume').hidden = !r;
    if (r) $('resumeInfo').textContent = `${LEVELS[r.li].title}, ${r.di < LEVELS[r.li].dishes.length ? `dish ${r.di + 1} of ${LEVELS[r.li].dishes.length}` : 'see your total'}`;
  }
  /* level path: Easy at the bottom, climbing to Holiday Rush */
  function map() {
    leave('map');
    const best = store.get('best', {}), r = saved();
    $('nodes').innerHTML = LEVELS.map((l, i) => {
      const note = r?.li === i ? 'In progress' : best[l.id] != null ? `Played · best ${best[l.id]}` : '';
      return `<button class="node ${l.colour}" data-i="${i}" style="--x:${i % 2 ? 68 : 32}%;--y:${83 - i * 23}%"><span class="ball"><img src="${ART[l.icon]}" alt=""></span><strong>${l.title}</strong>${note ? `<small>${note}</small>` : ''}</button>`;
    }).join('');
  }
  async function resume() {
    const r = saved(); if (!r) return home();
    sound.unlock(); await artReady; li = r.li; L = LEVELS[li]; results = r.results; show('game');
    if (r.di < L.dishes.length) { di = r.di; load() } else { di = L.dishes.length - 1; over = true; summary() }
  }
  async function begin(i) { sound.unlock(); await artReady; li = i; L = LEVELS[i]; di = 0; results = []; show('game'); load() }
  function settings() {
    for (const b of document.querySelectorAll('[data-mute]')) { b.textContent = sound.muted ? '🔇' : '🔊'; b.setAttribute('aria-pressed', !sound.muted) }
    for (const b of document.querySelectorAll('[data-nums]')) { b.classList.toggle('on', showNums); b.setAttribute('aria-pressed', showNums) }
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-mute]')) { sound.toggle(); settings() }
    if (e.target.closest('[data-nums]')) { showNums = !showNums; store.set('nums', showNums); settings(); if (D && !$('game').hidden) goal() }
    const lv = e.target.closest('[data-i]'); if (lv) begin(+lv.dataset.i);
  });
  $('back').onclick = home; $('menu').onclick = home; $('newGame').onclick = map; $('resume').onclick = resume; $('mapBack').onclick = home; $('again').onclick = () => begin(li);
  $('help').onclick = () => { if (!over) howto(true) };
  $('gotIt').onclick = () => { sound.unlock(); nextCard() };
  $('redo').onclick = () => { if (!over) { deal(); plateLayout(); sound.lift() } };
  $('done').onclick = () => { if (!over) finish(false) };
  $('take').onclick = () => { takeBack = !takeBack; $('take').classList.toggle('on', takeBack); say(takeBack ? 'Hold a plate to put food back' : 'Hold a plate to fill it') };
  $('retry').onclick = load;
  $('next').onclick = () => { if (di === L.dishes.length - 1) summary(); else { di++; load() } };
  $('share').onclick = share;
  $('hero').innerHTML = ['puff', 'party', 'chicken', 'samosa'].map(k => `<img src="${ART[k]}" alt="">`).join('');
  settings(); home();
  requestAnimationFrame(step);
  return { say, goal, result, load, begin, home };
})();
