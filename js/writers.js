'use strict';
/* The list of writers and each writer's page. */
const bare = n => n.replace(/^((Dr|Prof|Lt)\.|General|ډاکټر|پروفېسر|پوهنمل|مولانا)\s+/, '');
const plainName = n => { let p; do { p = n; n = bare(n); } while (p !== n); return n; };
const writerRow = w => `<li><a href="${writerUrl(w.name)}">${thumb(face(w))}<span><bdi>${esc(w.name)}</bdi><em>${w.other ? `<bdi>${esc(w.other)}</bdi><br>` : ''}${plural(w.books.length)}</em></span></a></li>`;
function writers(params) {
  const q = params.get('q') || '';
  main.innerHTML = `<div class="wrap"><h1>Writers</h1><form class="filters two" data-writers><label class="field">Writer's name<input type="search" name="q" value="${esc(q)}" autocomplete="off"></label></form><div id="names"></div></div>`;
  drawWriters();
}
function drawWriters() {
  const f = $('[data-writers]'), q = f.q.value.trim();
  const list = (q ? findWriters(q) : [...WRITERS.values()]);
  const groups = new Map(), many = q ? [] : [...list].sort((a, b) => b.books.length - a.books.length).slice(0, 6);
  for (const w of [...list].sort((a, b) => a.lang === b.lang ? plainName(a.name).localeCompare(plainName(b.name), a.lang) : a.lang === 'en' ? -1 : 1)) {
    const c = plainName(w.name)[0].normalize('NFD')[0].toUpperCase(); groups.set(c, [...(groups.get(c) || []), w]);
  }
  $('#names').innerHTML = `<p class="count" role="status">${plural(list.length, 'writer')}</p>` + (many.length ? `<section class="letter"><h2>Most books</h2><ul class="names">${many.map(writerRow).join('')}</ul></section>` : '')
    + [...groups].map(([c, ws]) => `<section class="letter"${ws[0].lang === 'ps' ? ' dir="rtl"' : ''}><h2${ws[0].lang === 'ps' ? ' lang="ps"' : ''}>${c}</h2><ul class="names">${ws.map(writerRow).join('')}</ul></section>`).join('')
    + (list.length ? '' : `<div class="empty"><h2>No writer by that name yet</h2><p class="lede">Try another spelling, or ask us to find their books.</p><a class="btn wa" target="_blank" rel="noopener" href="${esc(waLink(`Assalamu alaikum, do you have books by ${q}?`))}">Ask on WhatsApp</a></div>`);
  const p = new URLSearchParams(); if (q) p.set('q', q);
  history.replaceState(history.state, '', '#/writers' + (p.size ? '?' + p : ''));
}
function writer(name) {
  const w = WRITERS.get(name); if (!w) return missing();
  const shelves = [...new Map(w.books.map(b => [b.room + b.sub, b])).values()], r = roomOf(w.books[0].room), rtl = w.books.every(b => b.lang === 'ps') ? ' dir="rtl"' : '';
  const near = [...WRITERS.values()].filter(x => x !== w && x.books.some(b => shelves.some(s => s.room === b.room && s.sub === b.sub))).sort((a, b) => b.books.length - a.books.length).slice(0, 6);
  main.innerHTML = `<div class="in-room${r.ink ? ' ink' : ''}" style="--wall:${r.wall}"><div class="room-top"><div><h1><bdi${w.lang === 'ps' ? ' lang="ps"' : ''}>${esc(w.name)}</bdi>${w.other ? ` <span lang="ps" dir="rtl">${esc(w.other)}</span>` : ''}</h1>
    <p>${plural(w.books.length)} in our shop, from ${rs(Math.min(...w.books.map(price)))}</p></div></div><nav class="subs" aria-label="Categories of this writer">${shelves.map(b => `<a href="#/room/${b.room}/${b.sub}">${shelfOf(b).name}</a>`).join('')}</nav>${shelfHtml(photosFirst(w.books), rtl)}</div>
    <div class="wrap"><p class="lede">Looking for another book by this writer?</p><p><a class="btn wa" target="_blank" rel="noopener" href="${esc(waLink(`Assalamu alaikum, do you have other books by ${w.name}?`))}">Ask on WhatsApp</a></p>
    ${near.length ? `<section class="letter"><h2>Writers on the same shelf</h2><ul class="names">${near.map(writerRow).join('')}</ul></section>` : ''}</div>`;
}
