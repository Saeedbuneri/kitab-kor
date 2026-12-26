'use strict';
/* The public admin page. It behaves like tools/admin.py, but every change stays in the visitor's own browser.
   Nothing is sent anywhere, so the real book list cannot be changed from here. */
const Demo = (() => {
  const KEY = 'kk-demo', copy = x => JSON.parse(JSON.stringify(x)), clean = v => String(v ?? '').replace(/\s+/g, ' ').trim(), low = s => s.toLowerCase();
  const slug = s => s.normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const first = () => ({ ...copy(LIST), saleEnds: SHOP.saleEnds.slice(0, 10), renames: [] });
  let state = first(), before = null;
  try { state = JSON.parse(localStorage.getItem(KEY)) || state; } catch { /* private mode: works until the page is closed */ }
  const fail = text => { throw Error(text); };
  const store = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { fail('This browser has no more room for practice photos. Press "Start again" to clear them.'); } };
  const money = v => { const t = clean(v).replace(/rs\.?|pkr|[,\s]/gi, ''); return /^\d+$/.test(t) && +t > 0 ? +t : null; };
  const photo = url => new Promise((ok, no) => {
    const im = new Image(); im.onerror = () => no(Error('That file is not a photo we can open. Use a JPG, PNG or WEBP photo.'));
    im.onload = () => { const k = Math.min(1, 480 / im.width, 960 / im.height), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .8)); };
    im.src = url;
  });
  const acts = {
    async '/api/book'(s, d) {
      const title = clean(d.title), writer = clean(d.writer), category = clean(d.category); let sub = clean(d.sub);
      for (const [v, name] of [[title, 'the title'], [writer, 'the writer'], [category, 'a category'], [clean(d.full), 'the full price']]) if (!v) fail(`Please fill in ${name}.`);
      const full = money(d.full), sale = clean(d.sale) ? money(d.sale) : null;
      if (!full || clean(d.sale) && !sale) fail('A price is missing or is not a whole number.');
      if (sale > full) fail(`The sale price ${sale} is higher than the full price ${full}.`);
      const cat = s.categories.find(c => c.name === category) || fail('Choose a category from the list.');
      let b = d.code && (s.books.find(x => x.code === d.code) || fail('This book is no longer in the list. Reload the page.'));
      if (!b) {
        const wanted = clean(d.number); if (wanted && !/^[1-9]\d*$/.test(wanted)) fail('The shop list number must be a number, or empty.');
        const code = cat.lang + (wanted || Math.max(1000, ...s.books.filter(x => x.code.startsWith(cat.lang)).map(x => +x.code.slice(2))) + 1), same = s.books.find(x => x.code === code);
        if (same) fail(`Number ${wanted} already belongs to "${same.title}".`);
        const t = new Date(); s.books.push(b = { code, cover: 0, gone: '', added: new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) });
      }
      const cover = d.cover ? await photo(d.cover) : '', known = s.subs[category] ||= [], has = known.find(x => low(x) === low(sub));
      if (has) sub = has; else if (sub) known.push(sub);
      const home = +d.home || ''; if (home) for (const x of s.books) if (x !== b && +x.home === home) x.home = '';
      const gone = !d.gone || cover && b.gone === 'no photo' ? '' : b.gone || 'sold out'; // a photo brings the book back
      Object.assign(b, { title, writer, category, sub, full, sale, home, gone }, cover && { cover }); return b.code;
    },
    '/api/remove'(s, d) { const i = s.books.findIndex(b => b.code === d.code); if (i < 0) fail('This book is no longer in the list. Reload the page.'); s.books.splice(i, 1); return d.code; },
    '/api/category'(s, d) {
      const old = clean(d.old), name = clean(d.name), subs = d.subs.map(x => [clean(x.old), clean(x.name)]);
      if (!name) fail('Please fill in the name of the category.');
      if (!subs.some(x => x[1])) fail('Add at least one sub-category.');
      let c = s.categories.find(x => x.name === old); if (old && !c) fail('This category is no longer in the list. Reload the page.');
      if (s.categories.some(x => x !== c && low(x.name) === low(name))) fail(`There is already a category called "${name}".`);
      if (!c) { const id = slug(name) || 'category-' + (s.categories.length + 2); if (s.categories.some(x => x.id === id)) fail(`The link name "${id}" is used twice.`); s.categories.push(c = { id }); }
      const names = []; for (const [, n] of subs) if (n && !names.some(x => low(x) === low(n))) names.push(n);
      const to = new Map(subs.filter(x => x[0]).map(([o, n]) => [o, n && names.find(x => low(x) === low(n))]));
      if (old) for (const b of s.books) if (b.category === old) { b.category = name; if (to.has(b.sub)) b.sub = to.get(b.sub) || fail(`"${b.sub}" still has books. Write the name of another sub-category there to move them.`); }
      for (const [o, n] of to) if (n && slug(o) !== slug(n)) s.renames.push([c.id, slug(o), slug(n)]);
      if (old && old !== name) delete s.subs[old]; s.subs[name] = names;
      Object.assign(c, { name, native: clean(d.native), lang: d.lang === 'EN' ? 'EN' : 'PS', wall: d.wall.toUpperCase(), mood: clean(d.mood) }); return name;
    },
    '/api/remove-category'(s, d) { if (s.books.some(b => b.category === d.name)) fail('This category still has books. Move them first.'); s.categories = s.categories.filter(c => c.name !== d.name); delete s.subs[d.name]; return d.name; },
    '/api/sale'(s, d) { s.saleEnds = d.date; return d.date; }
  };
  const view = () => ({ ...copy(state), canUndo: !!before });
  return {
    data: view,
    async post(url, d) {
      if (url === '/api/undo') { if (!before) fail('There is nothing to undo.'); store(before); state = before; before = null; return { done: 'undone', data: view() }; }
      const next = copy(state), done = await acts[url](next, d); store(next); // a mistake above leaves everything as it was
      if (url !== '/api/sale') before = state; state = next; return { done, data: view() };
    },
    reset() { try { localStorage.removeItem(KEY); } catch { /* nothing was stored */ } location.reload(); }
  };
})();
