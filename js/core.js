'use strict';
/* Shared pieces: saved basket, prices, covers, messages, search. */
const $ = (s, r = document) => r.querySelector(s);
const main = $('#main');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rs = n => 'Rs. ' + n.toLocaleString('en-US');
const byId = new Map(BOOKS.map(b => [b.id, b]));
const roomOf = id => ROOMS.find(r => r.id === id);
/* new arrivals, from the "Added on" column */
const newest = list => [...list].sort((a, b) => b.added.localeCompare(a.added));
const isNew = b => b.added && Date.now() - Date.parse(b.added) < SHOP.newForDays * 864e5;
const hasDates = BOOKS.some(b => b.added);
const shelfOf = b => SHELVES[b.room].find(s => s.id === b.sub);
const writerUrl = name => '#/writer/' + encodeURIComponent(name);
const plural = (n, one = 'book') => `${n} ${one}${n === 1 ? '' : 's'}`;
const MONTHS = ['Jan', 'Feb', 'March', 'April', 'May', 'June', 'July', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* ---------- saved state ---------- */
const KEEP = TRIAL ? 'kk-try-' : 'kk-'; // the practice copy has its own basket
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(KEEP + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(KEEP + k, JSON.stringify(v)); } catch { /* private mode: keep going in memory */ } };
let basket = Object.fromEntries(Object.entries(load('basket', {})).filter(([id]) => byId.has(id)));
let year = MONTHS.map((_, i) => { const id = load('year', [])[i]; return byId.has(id) ? id : null; });
let form = { name: '', phone: '', city: '', address: '', how: 'delivery', gift: false, note: '', ...load('form', {}) };

/* ---------- prices ---------- */
const onSale = () => Date.now() <= Date.parse(SHOP.saleEnds);
const price = b => onSale() ? b.sale : b.full;
const priceHtml = b => `<p class="price">${rs(price(b))}${onSale() ? `<s><span hidden>Full price </span>${rs(b.full)}</s>` : ''}</p>`;
const basketBooks = () => Object.entries(basket).map(([id, qty]) => ({ b: byId.get(id), qty }));
const yearBooks = () => year.map((id, i) => id && { b: byId.get(id), i }).filter(Boolean);
const sum = f => basketBooks().reduce((t, x) => t + f(x.b) * x.qty, 0) + yearBooks().reduce((t, x) => t + f(x.b), 0);
const countAll = () => basketBooks().reduce((t, x) => t + x.qty, 0) + yearBooks().length;

/* ---------- drawn covers and spines ---------- */
const INKS = [['#233672', '#fff', '#F2B33D'], ['#A3243B', '#fff', '#F6C9A8'], ['#F2B33D', '#1B2140', '#A3243B'], ['#1E6B73', '#fff', '#BFE0D2'],
  ['#DCE5CF', '#1B2140', '#4F6B2F'], ['#6D3260', '#fff', '#EFB6C8'], ['#F3F0EA', '#1B2140', '#B5542B'], ['#24513B', '#fff', '#F2B33D'], ['#B34F27', '#fff', '#FFE0B0'], ['#BCD3EC', '#1B2140', '#233672']];
const seed = b => (b.no * 7 + b.title.length * 3 + (b.lang === 'en' ? 4 : 0));
const inks = b => INKS[seed(b) % INKS.length];
const thick = b => Math.min(60, 32 + b.full / 80);
const lang = b => b.lang === 'ps' ? ' lang="ps" dir="rtl"' : '';
const ART = [
  a => `<path d="M30 110V66a70 60 0 0 1 140 0v44z" fill="${a}"/><path d="M62 110V72a38 36 0 0 1 76 0v38z" fill="#0003"/>`,
  a => [20, 60, 100, 140, 180].map((x, i) => `<path d="M${x} ${i % 2 ? 40 : 58}l20 26-20 26-20-26z" fill="${a}" opacity="${i % 2 ? .65 : 1}"/>`).join(''),
  a => `<circle cx="138" cy="66" r="34" fill="${a}"/><path d="M0 110V88l46-34 40 30 34-20 80 46z" fill="#0004"/>`,
  a => [0, 1, 2, 3].map(i => `<path d="M0 ${44 + i * 18}h200v${9 - i * 2}H0z" fill="${a}"/>`).join(''),
  a => `<path d="M0 110V60q25-34 50 0t50 0 50 0 50 0v50z" fill="${a}"/><path d="M0 110V84q25-26 50 0t50 0 50 0 50 0v26z" fill="#0003"/>`
];
const cover = b => COVERS.has(b.id.toUpperCase())
  ? `<div class="cover photo${b.lang === 'ps' ? ' rtl' : ''}"><img src="${PHOTOS[b.id.toUpperCase()] || `covers/${b.id.toUpperCase()}.jpg`}" alt="" loading="lazy"></div>` : drawnCover(b);
const drawnCover = b => {
  const [c, fg, a] = inks(b), n = b.title.length;
  const s = n < 14 ? 17 : n < 26 ? 14 : n < 40 ? 11.5 : 9.6;
  return `<div class="cover" aria-hidden="true"${lang(b)} style="--c:${c};--fg:${fg};--s:${s}"><b>${esc(b.title)}</b><small>${esc(b.author)}</small><svg viewBox="0 0 200 110">${ART[seed(b) * 3 % ART.length](a)}</svg></div>`;
};
const spineColour = b => SPINES[b.id.toUpperCase()] || inks(b)[0];
const hasPhoto = b => COVERS.has(b.id.toUpperCase());
const small = b => PHOTOS[b.id.toUpperCase()] || `covers/small/${b.id.toUpperCase()}.jpg`;
const photosFirst = list => [...list].sort((a, b) => hasPhoto(b) - hasPhoto(a));
/* Before: "Add to basket". After: a green link to the basket, so a second tap never adds a second copy by accident. */
const addBtn = (b, cls = 'btn', short = false) => {
  const same = `data-book="${b.id}" data-cls="${cls}"${short ? ' data-short' : ''}`, name = `<span class="vh">: ${esc(b.title)}</span>`;
  return basket[b.id] ? `<a class="${cls} on" href="#/basket" ${same}><span>${short ? 'Added' : 'View basket'}</span>${name}</a>` : `<button class="${cls}" data-add="${b.id}" ${same}><span>${short ? 'Add' : 'Add to basket'}</span>${name}</button>`;
};
/* the writer's name as a link to the writer's page */
const byLine = b => `<p class="by"${lang(b)}>${b.writers.length ? b.writers.map(w => `<a href="${writerUrl(w.name)}">${esc(w.text)}</a>`).join(b.lang === 'ps' ? '، ' : ' and ') : esc(b.author)}</p>`;

/* ---------- small helpers ---------- */
const waLink = text => `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent((TRIAL ? 'TEST ONLY, please ignore. ' : '') + text)}`;
let toastTimer, undo = null;
/* A short message. link: show "View basket". back: a function that puts things back, shown as "Undo". */
const toast = (msg, link, back = null) => {
  const t = $('#toast'); undo = back;
  t.innerHTML = `<span>${esc(msg)}</span>${back ? '<button data-undo>Undo</button>' : ''}${link ? '<a href="#/basket">View basket</a>' : ''}`;
  t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), back ? 7000 : 4000);
};
const refreshCount = () => { $('#count').textContent = countAll(); };
const setBasket = (id, qty) => { if (qty > 0) basket[id] = qty; else delete basket[id]; save('basket', basket); refreshCount(); };
const refreshAdd = id => document.querySelectorAll(`[data-book="${id}"]`).forEach(x => {
  const focused = x === document.activeElement, box = document.createElement('div');
  box.innerHTML = addBtn(byId.get(id), x.dataset.cls, 'short' in x.dataset); const now = box.firstChild; x.replaceWith(now); if (focused) now.focus();
});
const add = id => { setBasket(id, (basket[id] || 0) + 1); refreshAdd(id);
  toast('Added to your basket', false, () => { setBasket(id, basket[id] - 1); refreshAdd(id); });
};
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Pashto, Urdu and Arabic keyboards type the same letter with different codes; treat them as one.
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0654]/g, '')
  .replace(/[يىېۍئے]/g, 'ی').replace(/[كګگ]/g, 'ک').replace(/[ۀہةھ]/g, 'ه').replace(/ؤ/g, 'و').replace(/[آأ]/g, 'ا').replace(/ښ/g, 'ش').replace(/[^\p{L}\p{N} ]/gu, '');
const index = new Map(BOOKS.map(b => [b.id, norm(b.title + ' ' + b.author + ' ' + roomOf(b.room).name + ' ' + roomOf(b.room).native + ' ' + shelfOf(b)?.name + ' ' + b.writers.flatMap(w => WRITERS.get(w.name).names).join(' '))]));
const find = q => { const words = norm(q).split(/\s+/).filter(Boolean); return BOOKS.filter(b => words.every(w => index.get(b.id).includes(w))); };
