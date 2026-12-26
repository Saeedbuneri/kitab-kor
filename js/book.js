'use strict';
/* The page of one book. */
function book(id) {
  const b = byId.get(id); if (!b) return missing();
  const r = roomOf(b.room), same = BOOKS.filter(x => x.id !== id && x.writers.some(w => b.writers.some(y => y.name === w.name)));
  const near = [...same, ...photosFirst(BOOKS).filter(x => x.room === b.room && x.id !== id && !same.includes(x)).sort((x, y) => (y.sub === b.sub) - (x.sub === b.sub))].slice(0, 6);
  const T = b.lang === 'ps' ? ' lang="ps"' : '';
  main.innerHTML = `<div class="in-room${r.ink ? ' ink' : ''}" style="--wall:${r.wall}"><div class="book-room"><nav class="trail" aria-label="You are here"><a href="#/">Home</a><a href="#/room/${r.id}">${r.name}</a><a href="#/room/${r.id}/${b.sub}">${shelfOf(b).name}</a></nav>
    <article class="book"><div class="standing">${cover(b)}</div>
      <div class="book-head"><h1${T}>${esc(b.title)}</h1>${byLine(b).replace(' dir="rtl"', '')}${priceHtml(b)}${onSale() ? `<p class="save">You save ${rs(b.full - b.sale)}</p>` : ''}</div>
      <div class="book-more">${addBtn(b)}<p>We confirm the book and the delivery charge on WhatsApp before you pay.</p>
        <p><a class="go" target="_blank" rel="noopener" href="${esc(waLink(`Assalamu alaikum, I have a question about "${b.title}" by ${b.author} (book ${b.id.toUpperCase()}).`))}">Ask about this book</a> <span class="code">Book code ${b.id.toUpperCase()}</span></p></div></article></div></div>
    <div class="wrap"><div class="section-head" style="margin-top:0"><h2>${same.length ? 'More by this writer and from this room' : 'From the same room'}</h2></div>${shelfHtml(near, r.lang === 'ps' ? ' dir="rtl"' : '', 'h3')}</div>`;
}
