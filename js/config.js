'use strict';
/* ====== Things you will want to edit live here ====== */
const HANDLE = '';   // your X handle, e.g. '@yourname'

const FOODS = {
  puff:     { edge: '#8f4a10', crumb: '#ffe6b0', juice: '#f6a92c' },
  pie:      { edge: '#8f4a10', crumb: '#d8743a', juice: '#f2b34a' },
  bread:    { edge: '#8f4a10', crumb: '#fff0c8', juice: '#f7cf7a' },
  cake:     { edge: '#3b160c', crumb: '#b06a42', juice: '#6b2d18', round: true },
  party:    { edge: '#b8486f', crumb: '#ffe0b8', juice: '#ff86b4', round: true },
  moin:     { edge: '#8f3f0c', crumb: '#ffc070', juice: '#f0851f', round: true },
  chicken:  { edge: '#6e2c06', crumb: '#ffedd2', juice: '#e8871c', round: true },
  suya:     { edge: '#4a1a08', crumb: '#e08a5a', juice: '#c4481a' },
  fish:     { edge: '#6b3808', crumb: '#fff4de', juice: '#e0a02c' },
  plantain: { edge: '#8a4a00', crumb: '#ffe070', juice: '#ffbe1f' },
  goat:     { edge: '#3d1405', crumb: '#d08064', juice: '#a83c1c' },
  samosa:   { edge: '#8f4a10', crumb: '#e8a040', juice: '#f0b04a' },
  roll:     { edge: '#8f4a10', crumb: '#e09844', juice: '#e8992f' }
};
const POURS = {
  jollof: { base: '#e2531b', bits: ['#ff7a2e', '#c93a10', '#ffb347', '#3f8f3a'], vessel: '#3a3f52' },
  fried:  { base: '#e9c85a', bits: ['#fff0a8', '#3f9a44', '#f07b1f', '#d43d2a'], vessel: '#2f4f63' },
  zobo:   { base: '#9d0f4a', bits: [], vessel: '#7a1040', drink: true }
};
const NAMES = ['Mummy', 'Daddy', 'Junior', 'Aunty', 'Uncle', 'Grandma', 'Grandpa', 'Ada', 'Tobi'];

const SOLO = (kind, width, n, name, extra = {}) => ({ name, n, lay: () => [[kind, 400, .5, width]], ...extra });
const GRID = (kind, width, cols, rows, jitter = 0) => r => Array.from({ length: cols * rows }, (_, i) =>
  [kind, 400 + (i % cols - (cols - 1) / 2) * (680 / cols), ((i / cols | 0) + .5) / rows, width * (1 + (r() - .5) * jitter)]);

/* time = seconds per dish. double = which plate gets a double share (1 = Daddy). */
const LEVELS = [
  { id: 'easy', title: 'Easy', sub: 'Small chops time', icon: 'puff', time: 45, guides: true, colour: 'mint', dishes: [
    { name: '5 puff-puffs', n: 2, lay: r => [[190, .28], [400, .28], [610, .28], [295, .72], [505, .72]].map(p => ['puff', p[0], p[1], 185 * (1 + (r() - .5) * .08)]) },
    { name: '2 meat pies', n: 3, lay: () => [['pie', 400, .25, 430], ['pie', 400, .75, 430]] },
    SOLO('bread', 660, 4, 'the bread'),
    SOLO('cake', 500, 4, 'the chocolate cake')] },
  { id: 'normal', title: 'Normal', sub: 'Sunday lunch', icon: 'moin', time: 60, colour: 'mango', dishes: [
    { name: '3 moin-moin', n: 5, lay: () => [['moin', 215, .27, 280], ['moin', 585, .27, 280], ['moin', 400, .74, 280]] },
    SOLO('chicken', 440, 5, 'the roast chicken'),
    { name: 'the jollof rice', n: 4, pour: 'jollof' },
    { name: 'the zobo', n: 5, pour: 'zobo' }] },
  { id: 'hard', title: 'Hard', sub: 'Daddy gets two helpings', icon: 'fish', time: 60, double: 1, colour: 'berry', dishes: [
    { name: '4 sticks of suya', n: 5, lay: r => [0, 1, 2, 3].map(i => ['suya', 400 + (r() - .5) * 60, .14 + i * .24, 560 - r() * 80]) },
    { name: '2 fried fish', n: 5, lay: () => [['fish', 400, .26, 460], ['fish', 400, .75, 390]] },
    { name: '9 plantain slices', n: 6, lay: GRID('plantain', 165, 3, 3, .2) },
    { name: 'the fried rice', n: 6, pour: 'fried' }] },
  { id: 'rush', title: 'Holiday Rush', sub: 'Surprise visitors', icon: 'party', time: 75, surprise: true, colour: 'rose', dishes: [
    SOLO('chicken', 440, 7, 'the whole chicken'),
    { name: '11 pieces of goat meat', n: 7, lay: r => GRID('goat', 148, 4, 3, .35)(r).slice(0, 11) },
    { name: 'the small chops', n: 9, lay: r => ['puff', 'samosa', 'roll', 'puff', 'roll', 'puff', 'samosa', 'puff', 'roll', 'samosa', 'puff', 'puff']
      .map((f, i) => [f, 130 + i % 4 * 180, ((i / 4 | 0) + .5) / 3, (f === 'roll' ? 165 : f === 'samosa' ? 140 : 120) * (1 + (r() - .5) * .25)]) },
    SOLO('party', 520, 7, 'the party cake', { cherries: 8 })] }
];
