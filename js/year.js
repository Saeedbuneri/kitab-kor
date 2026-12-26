'use strict';
/* Year of books. */
/* no two parcels are quite the same height, and each tag hangs a little differently */
function parcelVars(i) { return `--h:${88 + i * 7 % 13}%;--tilt:${i * 5 % 7 - 3}deg`; }
let slot = 0, justWrapped = -1;
function yearPage() {
  main.innerHTML = `<div class="wrap"><h1>A year of books</h1><p class="lede">Tap a month, choose its book, and we wrap it in brown paper with the month written on it. You can fill all twelve or only a few.</p><div class="year"><div id="stack"></div><div id="picker"></div></div></div>`;
  slot = Math.max(0, year.indexOf(null)); drawStack(); drawPicker();
}
function drawStack() {
  const list = yearBooks(), left = 12 - list.length;
  $('#stack').innerHTML = `<ol class="parcels">${[...MONTHS.keys()].map(i => {
    const b = year[i] && byId.get(year[i]);
    return `<li><button class="parcel${b ? '' : ' blank'}${i === justWrapped ? ' wrapped' : ''}" data-slot="${i}" aria-pressed="${i === slot}" style="${parcelVars(i)}"><b>${MONTHS[i]}</b>${b ? `<span class="vh">: ${esc(b.title)}</span>` : '<span>Choose<span class="vh"> a book</span></span>'}</button><small${b ? lang(b) : ''} aria-hidden="true">${b ? esc(b.title) : ''}</small></li>`;
  }).join('')}</ol>
  <p class="year-total">${list.length ? `<strong>${rs(list.reduce((t, x) => t + price(x.b), 0))}</strong> for ${list.length} ${list.length === 1 ? 'book' : 'books'}` : 'Your year is empty. Start with January.'}</p>
  <div class="acts">${list.length ? '<a class="btn" href="#/basket">Go to basket</a>' : ''}${left ? `<button class="btn line" data-fill>${left === 12 ? 'Fill the year for me' : `Fill the other ${left} for me`}</button>` : ''}${list.length ? '<button class="link" data-clearyear>Empty the year</button>' : ''}</div>`;
  justWrapped = -1;
}
function drawPicker() {
  const b = year[slot] && byId.get(year[slot]);
  $('#picker').innerHTML = `<h2>Book for ${MONTHS[slot]}</h2>${b ? `<p class="lede">Now: <bdi>${esc(b.title)}</bdi> <button class="link" data-unwrap>Take it out</button></p>` : ''}
    <label class="field" style="margin-top:16px">Search by book or writer<input type="search" id="pickq" autocomplete="off"></label><ul class="picks" id="picks" tabindex="-1"></ul>`;
  drawPicks('');
}
function drawPicks(q) {
  const list = find(q).filter(b => !year.includes(b.id));
  $('#picks').innerHTML = list.map(b => `<li><button data-pick="${b.id}">${thumb(b)}<span><bdi>${esc(b.title)}</bdi><em><bdi>${esc(b.author)}</bdi></em></span><strong>${rs(price(b))}</strong></button></li>`).join('') || '<li class="count" style="padding:16px 0">No book matches that. Try another spelling.</li>';
}
const saveYear = () => { save('year', year); refreshCount(); };
