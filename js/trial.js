'use strict';
/* The practice copy. Opened with ?demo in the address, the website shows the changes someone tried on the public admin page.
   Those changes live only in that person's browser. Without ?demo this file does nothing. */
const TRIAL = new URLSearchParams(location.search).has('demo'), PHOTOS = {};
const slug = s => s.normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
if (TRIAL) {
  let d = null; try { d = JSON.parse(localStorage.getItem('kk-demo')); } catch { /* private mode: the normal shop is shown */ }
  if (d) {
    // the same rules as tools/update.py
    const light = (hex, glow) => [1, 3, 5].map((i, n) => { let x = parseInt(hex.slice(i, i + 2), 16); if (glow) x += ([255, 227, 161][n] - x) * .11; x /= 255; return (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4) * [.2126, .7152, .0722][n]; }).reduce((a, b) => a + b);
    const contrast = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    const subId = {}, cats = d.categories.map(c => {
      const white = contrast(light(c.wall, true), 1), dark = contrast(light(c.wall), light('#1B2140')), ids = subId[c.name] = {};
      const subs = (d.subs[c.name] || []).map((name, i) => [ids[name.toLowerCase()] = slug(name) || 'sub-' + (i + 1), name]);
      if (d.books.some(b => b.category === c.name && !b.sub && !b.gone)) subs.push(['other', 'Other']);
      return { id: c.id, name: c.name, native: c.native, lang: c.lang.toLowerCase(), wall: c.wall, ink: white < 4.5 && dark > white, mood: c.mood, subs };
    });
    const idOf = Object.fromEntries(cats.map(c => [c.name, c.id]));
    CATEGORIES.splice(0, Infinity, ...cats);
    BOOK_ROWS.splice(0, Infinity, ...d.books.filter(b => !b.gone).map(b => [b.code, b.title, b.writer, idOf[b.category], b.sub ? subId[b.category][b.sub.toLowerCase()] : 'other', b.full, b.sale || b.full, b.added || '', +b.home || 0]));
    for (const b of d.books) if (typeof b.cover === 'string') { PHOTOS[b.code] = b.cover; COVERS.add(b.code); delete SPINES[b.code]; }
    for (const [cat, was, now] of d.renames) for (const s of HOME_SHELVES) if (s.category === cat && s.sub === was) s.sub = now;
    SHOP.saleEnds = d.saleEnds ? d.saleEnds + 'T23:59:59+05:00' : '';
  }
  document.querySelector('main').insertAdjacentHTML('beforebegin', '<aside class="trial" aria-label="Practice copy">This is a practice copy of the shop, only in your browser. <a href="admin/">Back to admin</a> <a href="./">See the normal website</a></aside>');
  addEventListener('storage', e => { if (e.key === 'kk-demo') location.reload(); }); // a new save in admin shows here straight away
}
