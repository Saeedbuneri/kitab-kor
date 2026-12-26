'use strict';
/* Clicks, typing and page addresses. Loaded last because it starts the site. */
document.addEventListener('click', e => {
  const t = e.target.closest('button,a'); if (!t) return; const d = t.dataset;
  if (d.add) add(d.add);
  else if ('goback' in d) goBack();
  else if ('undo' in d) { const back = undo; undo = null; $('#toast').classList.remove('on'); back?.(); }
  else if ('more' in d) { const n = shown; shown += 24; results(); $(`.faces li:nth-child(${n + 1}) .name a`)?.focus(); }
  else if (d.slot) { slot = +d.slot; drawStack(); drawPicker(); $(`[data-slot="${slot}"]`).focus(); if (innerWidth <= 900) $('#picker').scrollIntoView({ behavior: 'smooth' }); }
  else if (d.pick) {
    year[slot] = d.pick; saveYear(); justWrapped = slot; toast(`Wrapped for ${MONTHS[slot]}`);
    const next = year.indexOf(null); if (next >= 0) slot = next; drawStack(); drawPicker(); $('#pickq').focus({ preventScroll: true });
  }
  else if ('unwrap' in d) { year[slot] = null; saveYear(); drawStack(); drawPicker(); $('#pickq').focus(); }
  else if ('fill' in d) { const pool = shuffle(BOOKS.filter(b => !year.includes(b.id) && price(b) <= 600)); year = year.map(id => id || pool.pop()?.id || null); saveYear(); drawStack(); drawPicker(); toast('Your year is full. Tap any month to change it.'); }
  else if ('clearyear' in d) { const was = [...year]; toast('Your year is empty', false, () => { year = was; saveYear(); if (location.hash === '#/year') yearPage(); }); year = year.map(() => null); slot = 0; saveYear(); drawStack(); drawPicker(); }
  else if ('clear' in d) { e.preventDefault(); const f = $('[data-filters]'); f.q.value = f.room.value = ''; fillSubs(); shown = 24; results(); f.q.focus(); }
  else if ('again' in d) drawTrio();
  else if (d.qty) { const by = +d.by, id = d.qty; setBasket(id, (basket[id] || 0) + by); const y = scrollY; basketPage(); scrollTo(0, y);
    if (!basket[id]) toast('Removed from your basket', false, () => { setBasket(id, 1); if (location.hash === '#/basket') basketPage(); });
    ($(`[data-qty="${id}"][data-by="${by}"]`) || main).focus({ preventScroll: true }); }
  else if ('back' in d) { e.preventDefault(); route(); }
  else if ('done' in d) { basket = {}; year = year.map(() => null); save('basket', basket); saveYear(); location.hash = '#/'; }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.closest('[data-filters]')) { if (t.name === 'room') fillSubs(); shown = 24; results(); }
  else if (t.closest('[data-writers]')) drawWriters();
  else if (t.closest('[data-search]')) hints(t.value);
  else if (t.id === 'pickq') drawPicks(t.value);
  else if (t.closest('[data-ask]')) { ask[t.name] = t.name === 'lang' ? t.value : +t.value; if (t.name === 'lang') { ask.mood = 0; drawMoods(); } drawTrio(); }
  else if (t.closest('[data-order]')) { form[t.name] = t.type === 'checkbox' ? t.checked : t.value; if (t.getAttribute('aria-invalid') === 'true') check(t.name); syncForm(); }
});
document.addEventListener('focusout', e => { const n = e.target.name; if (e.target.closest?.('[data-order]') && RULES[n] && form[n]) check(n); });
// suggestions close with Escape, or when you go elsewhere
const closeHints = () => { if ($('#hints')) $('#hints').innerHTML = ''; };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#hints ul')) { $('.search input').focus(); closeHints(); } });
document.addEventListener('pointerdown', e => { if (!e.target.closest('[data-search]')) closeHints(); });
document.addEventListener('focusin', e => { if (!e.target.closest('[data-search]')) closeHints(); else if (e.target.name === 'q' && !$('#hints ul')) hints(e.target.value); });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.matches('[data-order]')) send();
  else if (e.target.matches('[data-search]')) location.hash = '#/books?' + new URLSearchParams({ q: e.target.q.value });
  else if (e.target.matches('[data-request]') && e.target.want.value.trim()) window.open(waLink(`Assalamu alaikum, can you find this book for me? "${e.target.want.value.trim()}"`), '_blank', 'noopener'); });

/* ---------- routes ---------- */
const TITLES = { '': 'A house of books in Peshawar', books: 'Search all books', year: 'A year of books', match: 'Help me pick', basket: 'Your basket', help: 'How to order' };
/* Each history entry remembers its scroll position, so Back returns to the same shelf. */
history.scrollRestoration = 'manual';
const places = {}; let here = 0, depth = 0, back = null, count = Date.now();
addEventListener('scroll', () => { places[here] = { y: scrollY, shown }; }, { passive: true });
/* Back: the page before this one. Someone who arrived by a shared link goes one level up instead. */
function goBack() {
  if (depth > 0) return history.back();
  const [page, id, sub] = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
  location.hash = page === 'book' && byId.has(id) ? '#/room/' + byId.get(id).room : page === 'writer' ? '#/writers' : page === 'room' && sub ? '#/room/' + id : '#/';
}
function route(first) {
  if (location.hash === '#main') return;
  back = places[history.state?.k] || null; here = history.state?.k || ++count;
  // d counts the pages opened before this one, so Back never leaves the site
  if (!history.state?.k) history.replaceState({ k: here, d: first === true ? 0 : depth + 1 }, '');
  depth = history.state.d || 0;
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?'), [page, raw, sub] = path.split('/'); let id = raw; try { id = raw && decodeURIComponent(raw); } catch { /* damaged link: shown as not found */ }
  ({ '': home, books: () => books(new URLSearchParams(query)), room: () => room(id, sub), writers: () => writers(new URLSearchParams(query)), writer: () => writer(id), book: () => book(id), year: yearPage, match, basket: basketPage, help }[page] || missing)();
  const t = page === 'writers' ? 'Writers' : page === 'writer' ? WRITERS.get(id)?.name : page === 'room' ? roomOf(id)?.name : page === 'book' ? byId.get(id)?.title : TITLES[page];
  $('#toast').classList.remove('on');
  $('[data-goback]').hidden = !page;
  document.title = (t || 'Page not found') + ' | ' + SHOP.name;
  document.querySelectorAll('.top nav a').forEach(a => a.getAttribute('href').split('?')[0] === '#/' + (page === 'room' ? '' : page === 'writer' ? 'writers' : page) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (first !== true) { scrollTo(0, back?.y || 0); main.focus({ preventScroll: true }); }
  $('[data-focus]')?.focus();
}
addEventListener('hashchange', route);
$('#f-address').textContent = SHOP.address; $('#f-phone').textContent = SHOP.phone;
$('#f-wa').href = waLink('Assalamu alaikum, I have a question about a book.');
$('#f-mail').textContent = SHOP.email; $('#f-mail').href = 'mailto:' + SHOP.email;
refreshCount(); route(true);
