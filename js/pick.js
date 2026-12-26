'use strict';
/* Help me pick: three questions, four books. */
/* quiz answers come from the categories; categories with the same answer are joined */
const MOODS = Object.fromEntries(['ps', 'en'].map(l => [l, Object.entries(ROOMS.filter(r => r.lang === l).reduce((g, r) => { (g[r.mood || r.name] ||= []).push(r); return g; }, {})).map(([text, rooms]) => [text, rooms.map(r => r.id)])]));
let ask = { lang: 'ps', mood: 0, max: 600 };
const opts = (name, list) => `<div class="opts">${list.map(([t, v]) => `<label><input type="radio" name="${name}" value="${v}"${String(ask[name]) === String(v) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
function match() {
  main.innerHTML = `<div class="wrap"><h1>Help me pick</h1><p class="lede">Three quick answers, four books.</p>
  <form class="asks" data-ask><fieldset><legend>What do you read in?</legend>${opts('lang', [['Pashto or Urdu', 'ps'], ['English', 'en']])}</fieldset>
  <fieldset id="moods"></fieldset><fieldset><legend>What would you like to spend?</legend>${opts('max', [['Up to Rs. 300', 300], ['Up to Rs. 600', 600], ['Any price', 99999]])}</fieldset></form><div id="trio" aria-live="polite"></div></div>`;
  drawMoods(); drawTrio();
}
const drawMoods = () => { $('#moods').innerHTML = `<legend>What are you in the mood for?</legend>${opts('mood', MOODS[ask.lang].map((m, i) => [m[0], i]))}`; };
function drawTrio() {
  const rooms = MOODS[ask.lang][ask.mood][1], fits = shuffle(BOOKS.filter(b => rooms.includes(b.room) && price(b) <= ask.max));
  // two with real covers first, then any others
  const seen = fits.filter(hasPhoto).slice(0, 2), got = [...seen, ...fits.filter(b => !seen.includes(b))].slice(0, 4);
  $('#trio').innerHTML = `<h2>Try ${got.length === 1 ? 'this' : 'these'}</h2>${shelfHtml(got, '', 'h3')}<button class="btn line" data-again>Show me four others</button>`;
}
