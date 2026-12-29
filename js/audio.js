'use strict';
/* every sound is made in the browser, so there are no audio files to load */
const sound = (() => {
  let ac, noise, pourNode, muted = store.get('mute', false);
  function ctx() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume();
      return ac;
    } catch (e) {}
  }
  function tone(f, dur = .1, type = 'sine', slide = 1, when = 0, vol = .16) {
    if (muted || !ctx()) return;
    const t = ac.currentTime + when, o = ac.createOscillator(), v = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur);
  }
  function hiss(from, to, dur, vol, q = 1.4, when = 0) {
    if (muted || !ctx()) return;
    const t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
    s.buffer = noise; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    v.gain.setValueAtTime(.001, t); v.gain.exponentialRampToValueAtTime(vol, t + dur * .25); v.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f).connect(v).connect(ac.destination); s.start(t); s.stop(t + dur);
  }
  const buzz = ms => navigator.vibrate?.(ms);
  return {
    unlock: ctx,
    get muted() { return muted },
    toggle() { muted = !muted; store.set('mute', muted) },
    swish() { hiss(900, 5500, .26, .45) },
    cut() { hiss(900, 5500, .26, .45); hiss(700, 160, .16, .55, .8, .04); tone(190, .09, 'sine', .5, .04, .2); buzz(15) },
    perfect() { [880, 1175, 1568].forEach((f, i) => tone(f, .22, 'triangle', 1, .08 + i * .06, .12)) },
    lift() { tone(420, .08, 'sine', 1.5) },
    plop() { tone(520, .14, 'sine', .45); tone(780, .1, 'sine', 1.3, .07, .08); buzz(18) },
    nope() { tone(170, .18, 'sawtooth', .7, 0, .08) },
    beat() { tone(95, .12, 'sine', .7, 0, .3); tone(95, .12, 'sine', .7, .17, .2) },
    win(n) { [523, 659, 784, 1047].slice(0, n + 1).forEach((f, i) => tone(f, .28, 'triangle', 1, i * .11)) },
    lose() { tone(330, .3, 'triangle', .8); tone(262, .3, 'triangle', .8, .24); tone(196, .55, 'triangle', .7, .48); buzz([60, 60, 120]) },
    knock() { [0, .14, .28].forEach(t => tone(150, .08, 'square', .6, t)) },
    pour(on) {
      if (!on) { try { pourNode?.stop() } catch (e) {} pourNode = null; return }
      if (muted || pourNode || !ctx()) return;
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
      s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; v.gain.value = .09;
      s.connect(f).connect(v).connect(ac.destination); s.start(); pourNode = s;
    }
  };
})();
