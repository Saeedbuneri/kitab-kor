'use strict';
/* Search suggestions, All books, and the room pages. */
const findWriters = q => { const words = norm(q).split(/\s+/).filter(Boolean); return words.length ? [...WRITERS.values()].filter(w => words.every(x => norm(w.names.join(' ')).includes(x))).sort((a, b) => b.books.length - a.books.length) : []; };
const findShelves = q => { const n = norm(q).trim(); return n ? [...ROOMS.map(r => ({ url: '#/room/' + r.id, name: r.name, text: r.name + ' ' + r.native, wall: r.wall, n: BOOKS.filter(b => b.room === r.id).length })),
  ...Object.values(SHELVES).flat().map(s => ({ url: `#/room/${s.room}/${s.id}`, name: `${s.name}, in ${roomOf(s.room).name}`, text: s.name, wall: roomOf(s.room).wall, n: s.count }))].filter(s => norm(s.text).split(' ').some((_, i, all) => all.slice(i).join(' ').startsWith(n))) : []; };
const thumb = b => hasPhoto(b) ? `<img src="${small(b)}" alt="" onerror="this.remove()">` : `<i style="--c:${inks(b)[0]}"></i>`;
const face = w => photosFirst(w.books)[0];
function hints(q) {
  const ok = q.trim().length > 1, w = ok ? findWriters(q).slice(0, 2) : [], s = ok ? findShelves(q).slice(0, 2) : [], top = ok ? photosFirst(find(q)).slice(0, 6 - w.length - s.length) : [];
  const row = (url, pic, name, sub, end) => `<li><a href="${url}">${pic}<span><bdi>${esc(name)}</bdi><em><bdi>${esc(sub)}</bdi></em></span><strong>${end}</strong></a></li>`;
  const html = w.map(x => row(writerUrl(x.name), thumb(face(x)), x.name, 'Writer', plural(x.books.length))).join('') + s.map(x => row(x.url, `<i style="--c:${x.wall}"></i>`, x.name, 'Category', plural(x.n))).join('') + top.map(b => row('#/book/' + b.id, thumb(b), b.title, b.author, rs(price(b)))).join('');
  $('#hints').innerHTML = html && `<ul>${html}</ul>`;
}

let shown = 24;
function books(params) {
  const v = { q: params.get('q') || '', room: params.get('room') || '', sub: params.get('sub') || '', sort: params.get('sort') || '' };
  main.innerHTML = `<div class="wrap"><h1>Search all books</h1>
    <form class="filters" data-filters>
      <label class="field">Search<input type="search" name="q" value="${esc(v.q)}" autocomplete="off"${params.has('find') ? ' data-focus' : ''}></label>
      <label class="field">Category<select name="room"><option value="">Every category</option><option value="ps">All Pashto and Urdu</option><option value="en">All English</option>${ROOMS.map(r => `<option value="${r.id}">${r.name}</option>`).join('')}</select></label>
      <label class="field" id="subfield" hidden>Sub-category<select name="sub"></select></label>
      <label class="field">Sort by<select name="sort"><option value="">As on the shelf</option>${hasDates ? '<option value="new">Newest</option>' : ''}<option value="low">Lowest price</option><option value="high">Highest price</option><option value="az">Title</option></select></label>
    </form><div id="results"></div></div>`;
  const f = $('[data-filters]'); f.room.value = v.room; f.sort.value = v.sort; fillSubs(v.sub);
  shown = back?.shown || 24; results();
}
/* The sub-category box appears once a category is chosen. */
function fillSubs(value = '') {
  const f = $('[data-filters]'), subs = SHELVES[f.room.value] || [];
  f.sub.innerHTML = '<option value="">All of them</option>' + subs.map(s => `<option value="${s.id}">${s.name} (${s.count})</option>`).join('');
  f.sub.value = subs.some(s => s.id === value) ? value : ''; $('#subfield').hidden = !subs.length; f.classList.toggle('four', !!subs.length);
}
function results() {
  const f = $('[data-filters]'), q = f.q.value.trim();
  let list = find(q).filter(b => (!f.room.value || b.room === f.room.value || b.lang === f.room.value) && (!f.sub.value || b.sub === f.sub.value));
  list = sorted(list, f.sort.value);
  const found = findWriters(q), people = found.slice(0, 2);
  $('#results').innerHTML = (people.length ? `<div class="people"><h2>Writers</h2><ul class="names">${people.map(writerRow).join('')}</ul>${found.length > 2 ? `<a class="go" href="#/writers?q=${encodeURIComponent(q)}">See all ${found.length} writers</a>` : ''}</div>` : '') + (list.length
    ? `<p class="count" role="status">${list.length} ${list.length === 1 ? 'book' : 'books'}${q || f.room.value ? ' <a href="#/books" data-clear>Clear search</a>' : ''}</p>${shelfHtml(list.slice(0, shown))}${list.length > shown ? '<button class="btn line more" data-more>Show more books</button>' : ''}`
    : `<div class="empty" role="status"><h2>Not on these shelves yet</h2><p class="lede">Send us the name and we will look for it. You can also clear the search and try another spelling.</p>${q ? `<a class="btn wa" target="_blank" rel="noopener" href="${esc(waLink(`Assalamu alaikum, can you find this book for me? "${q}"`))}">Ask for this book on WhatsApp</a>` : ''} <a class="btn line" href="#/books">Clear search</a></div>`);
  const p = new URLSearchParams(); for (const k of ['q', 'room', 'sub', 'sort']) if (f[k].value) p.set(k, f[k].value);
  history.replaceState(history.state, '', '#/books' + (p.size ? '?' + p : ''));
}

function room(id, sub = '') {
  const r = roomOf(id), s = SHELVES[id]?.find(x => x.id === sub); if (!r || (sub && !s)) return missing();
  const n = BOOKS.filter(b => b.room === id).length;
  const chip = (to, name, count) => `<a href="#/room/${id}${to && '/' + to}"${to === sub ? ' aria-current="page"' : ''}>${name} <span>${count}</span></a>`;
  main.innerHTML = `<div class="in-room${r.ink ? ' ink' : ''}" style="--wall:${r.wall}"><div class="room-top"><div><h1>${r.name} <span lang="ps" dir="rtl">${r.native}</span></h1><p>${s ? `${plural(s.count)} in ${s.name}` : `${plural(n)} on these shelves`}</p></div></div>${SHELVES[id].length > 1 ? `<nav class="subs" aria-label="Sub-categories">${chip('', 'All', n)}${SHELVES[id].map(x => chip(x.id, x.name, x.count)).join('')}</nav>` : ''}${shelfHtml(photosFirst(BOOKS.filter(b => b.room === id && (!sub || b.sub === sub))), r.lang === 'ps' ? ' dir="rtl"' : '')}</div>`;
  centre('.subs');
}
const centre = s => { const bar = $(s); if (!bar) return; const tab = $('[aria-current]', bar); bar.scrollLeft = tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2; };
const sorted = (list, how) => how === 'new' ? newest(photosFirst(list)) : how === 'low' ? [...list].sort((a, b) => price(a) - price(b)) : how === 'high' ? [...list].sort((a, b) => price(b) - price(a)) : how === 'az' ? [...list].sort((a, b) => a.title.localeCompare(b.title)) : photosFirst(list);
/* Books standing on a shelf. The one way books are shown on every page. */
const shelfHtml = (list, rtl = '', h = 'h2') => `<ul class="faces"${rtl}>${list.map(b => `<li><a class="stand" href="#/book/${b.id}" tabindex="-1" aria-hidden="true">${cover(b)}</a><div class="ticket" dir="ltr"><p><b>${rs(price(b))}</b>${onSale() ? `<s><span class="vh">Full price </span>${b.full.toLocaleString('en-US')}</s>` : ''}</p>${addBtn(b, 'add', true)}</div><${h} class="name"${lang(b)}><a href="#/book/${b.id}">${esc(b.title)}</a></${h}>${byLine(b)}</li>`).join('')}</ul>`;
