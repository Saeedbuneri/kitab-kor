'use strict';
/* Builds books, categories, sub-categories and writers from data.js. Nothing here names a single book or category. */
const BOOKS = BOOK_ROWS.map(([code, title, author, room, sub, full, sale, added, home]) =>
  ({ id: code.toLowerCase(), no: +code.slice(2), lang: code.slice(0, 2).toLowerCase(), title, author, room, sub, full, sale, added, home }));
const ROOMS = CATEGORIES.map(c => ({ ...c, count: BOOKS.filter(b => b.room === c.id).length })).filter(c => c.count);
const SHELVES = Object.fromEntries(ROOMS.map(r => [r.id, r.subs.map(([id, name]) =>
  ({ id, name, room: r.id, count: BOOKS.filter(b => b.room === r.id && b.sub === id).length })).filter(s => s.count)]));

const WRITERS = new Map();
for (const b of BOOKS) {
  b.writers = b.author.split(/ and |، /).filter(t => t !== 'د مقالو ټولګه' /* "a collection of papers" */).map(text => {
    const same = SAME_WRITER.find(s => s.includes(text)), name = same ? same[0] : text;
    if (!WRITERS.has(name)) WRITERS.set(name, { name, other: same ? same[1] : '', names: same ? same.filter(Boolean) : [name], lang: /^[\u0600-\u06ff]/.test(name) ? 'ps' : 'en', books: [] });
    const w = WRITERS.get(name); if (!w.books.includes(b)) w.books.push(b);
    return { text, name };
  });
}

/* Fits any number of rooms into rows of the house (12 columns wide). The door to all books joins the last row. */
function housePlan() {
  const WIDTHS = { 1: [[12]], 2: [[7, 5], [5, 7]], 3: [[5, 4, 3], [4, 3, 5], [3, 5, 4]] }, WITH_DOOR = { 1: [10], 2: [5, 5], 3: [4, 3, 3] };
  const floors = [['Pashto and Urdu', 'ps'], ['English', 'en']].map(([name, lang]) => ({ name, rooms: ROOMS.filter(r => r.lang === lang) })).filter(f => f.rooms.length);
  return floors.map((f, i) => {
    const last = i === floors.length - 1, rows = [], left = [...f.rooms];
    while (left.length) rows.push(left.splice(0, left.length === 4 ? 2 : 3));
    const cells = rows.flatMap((row, n) => {
      const door = last && n === rows.length - 1, w = door ? WITH_DOOR[row.length] : WIDTHS[row.length][n % WIDTHS[row.length].length];
      const out = row.map((room, k) => ({ room, w: w[k] })); if (door) out.splice(1, 0, { door: true }); return out;
    });
    if (cells.length % 2) cells.at(-1).wide = true; // phones show two in a row
    return { name: f.name, cells };
  });
}
