'use strict';
/* Home page: the house of rooms and the shelves below it. */
const daysLeft = () => Math.ceil((Date.parse(SHOP.saleEnds) - Date.now()) / 864e5);
/* Things that stand beside the books when a shelf has space */
const THINGS = {
  teapot: '<svg viewBox="0 0 92 70"><path d="M66 28c20-6 24 22 0 24" fill="none" stroke="#E9DFC9" stroke-width="6"/><path d="M26 44C12 42 14 24 4 20l8-4c12 4 10 14 20 16z" fill="#E9DFC9"/><path d="M22 40c0-32 50-32 50 0 0 16-8 28-25 28S22 56 22 40z" fill="#FBF5E6"/><path d="M34 19q13-8 26 0z" fill="#A3243B"/><circle cx="47" cy="11" r="4" fill="#A3243B"/><path d="M24 34q23 9 46 0" fill="none" stroke="#A3243B" stroke-width="2.500"/><circle cx="47" cy="49" r="6" fill="#A3243B"/><path d="M37 50q-6-6-8 0 4 5 8 0zM57 50q6-6 8 0-4 5-8 0z" fill="#286B4C"/></svg>',
  lantern: '<svg viewBox="0 0 48 92"><path d="M14 18a10 13 0 0 1 20 0" fill="none" stroke="#D99A2B" stroke-width="3"/><path d="M17 17h14l7 11H10z" fill="#B87A1E"/><path d="M12 28h24l3 46H9z" fill="#FFE7A3"/><path d="M24 40c8 11 7 23 0 25-7-2-8-14 0-25z" fill="#F08A24"/><path d="M12 28 9 74M36 28l3 46M10.500 51h27" fill="none" stroke="#B87A1E" stroke-width="2.500"/><path d="M7 74h34l4 16H3z" fill="#B87A1E"/><path d="M7 74h34l1 4H6z" fill="#E8B44C"/></svg>',
  plant: '<svg viewBox="0 0 70 92"><path d="M35 60C32 38 22 26 8 24c0 18 10 32 27 36zM35 60C36 34 44 14 60 8c4 22-4 44-25 52z" fill="#3F7D4E"/><path d="M35 62C30 40 30 22 36 4c10 16 10 38-1 58z" fill="#5E9C5F"/><path d="M16 58h38l-5 33H21z" fill="#B5542B"/><path d="M13 55h44v9H13z" fill="#CF6B3C"/></svg>',
  inkpot: '<svg viewBox="0 0 66 92"><path d="m30 58 26-54 5 2-24 54z" fill="#C99B66"/><path d="m30 58 3-7 6 3-2 6z" fill="#3a2417"/><path d="M12 62h34v8H12z" fill="#E8B44C"/><path d="M8 70h42q6 0 6 8v13H2V78q0-8 6-8z" fill="#22305F"/><path d="M8 75h10v11H8z" fill="#fff" opacity=".22"/></svg>'
};
function home() {
  const roomHtml = ({ room: r, w, wide, door }, i) => {
    if (door) return `<a class="door${wide ? ' wide' : ''}" href="#/books"><span>All ${BOOKS.length} books</span></a>`;
    const all = BOOKS.filter(b => b.room === r.id), faces = all.filter(hasPhoto).slice(0, w);
    const backs = all.filter(b => !faces.includes(b)).slice(0, 40), names = Object.keys(THINGS);
    const spines = backs.map(b => `<i style="--c:${spineColour(b)};--t:${thick(b) * .46}px;--h:${64 + seed(b) * 13 % 28}%"></i>`).join('');
    // these show only where the books leave space (see .things in styles.css)
    const things = names.concat(names).slice(i % 4, i % 4 + (all.length < 6 ? 2 : 1));
    return `<a class="room${wide ? ' wide' : ''}" href="#/room/${r.id}" style="--w:${w};--wall:${r.wall};--i:${i}"><div class="alcove"><div class="books" aria-hidden="true">${faces.map(b => `<img src="${small(b)}" alt="" onerror="this.remove()">`).join('')}${spines}</div><div class="things" aria-hidden="true">${things.map(t => THINGS[t]).join('')}</div></div><div class="plate"><span>${r.name}<small>${plural(all.length)}</small></span><span lang="ps" dir="rtl">${r.native}</span></div></a>`;
  };
  const rooms = housePlan().map(f => `<h2 class="storey">${f.name}</h2>${f.cells.map(roomHtml).join('')}`).join('');
  const picks = BOOKS.filter(b => b.home).sort((x, y) => x.home - y.home);
  for (const b of photosFirst(BOOKS)) { if (picks.length >= 6) break; if (!picks.includes(b)) picks.push(b); }
  const used = new Set(picks.map(b => b.id));
  /* six books with real covers, at most two by one writer, and none shown twice on this page */
  const six = test => { const per = {}, out = [];
    for (const b of photosFirst(BOOKS.filter(test))) { if (out.length === 6) break; if (used.has(b.id) || per[b.author] === 2) continue; per[b.author] = (per[b.author] || 0) + 1; used.add(b.id); out.push(b); } return out; };
  const band = (title, text, wall, list, url, link) => `<section class="in-room band" style="--wall:${wall}"><div class="room-top"><div><h2>${title}</h2><p>${text}</p></div><a class="btn light" href="${url}">${link}</a></div>${shelfHtml(list, list.every(b => b.lang === 'ps') ? ' dir="rtl"' : '', 'h3')}</section>`;
  const fresh = newest(BOOKS.filter(isNew)).slice(0, 6); fresh.forEach(b => used.add(b.id));
  const shelves = HOME_SHELVES.map(s => {
    const room = roomOf(s.category), test = b => (!s.category || b.room === s.category) && (!s.sub || b.sub === s.sub) && (!s.max || price(b) <= s.max), list = six(test);
    const url = s.category ? `#/room/${s.category}${s.sub ? '/' + s.sub : ''}` : '#/books?sort=low';
    return list.length < 3 ? '' : band(s.title, s.text, s.wall || room.wall, list, url, s.category ? `See all ${plural(BOOKS.filter(test).length)}` : 'See the lowest prices');
  }).filter(Boolean);
  if (fresh.length > 2) shelves.unshift(band('New in the shop', 'The latest books on our shelves.', '#233672', fresh, '#/books?sort=new', 'See the newest'));
  const known = [...WRITERS.values()].sort((a, b) => b.books.length - a.books.length).slice(0, 9);
  // the lamps light up once per visit
  let lit = false; try { lit = !!sessionStorage.getItem('kk-lit'); sessionStorage.setItem('kk-lit', '1'); } catch { /* private mode */ }
  main.innerHTML = `
  <section class="dusk${lit ? ' lit' : ''}">
    <div class="dusk-head"><div><h1>A house of books. Choose a room.</h1><p>Pashto, Urdu and English books from Peshawar.</p></div>
      <form class="search" data-search role="search"><label>Search by book or writer<input type="search" name="q" autocomplete="off"></label><button class="btn">Search</button><div id="hints"></div></form></div>
    <div class="house"><div class="parapet"></div><div class="beams"></div><div class="floors">${rooms}</div><div class="ground"></div></div>
  </section>
  ${onSale() ? `<p class="sale">Sale prices on every book until ${new Date(SHOP.saleEnds).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'Asia/Karachi' })}${daysLeft() > 1 ? `. ${daysLeft()} days left` : ''}.</p>` : ''}
  <div class="wrap">
    <div class="section-head" style="margin-top:0"><h2>Start with one of these</h2><a class="go" href="#/match">Help me pick</a></div>
    ${shelfHtml(picks, '', 'h3')}
  </div>
  ${shelves[0] || ''}
  <div class="wrap">
    <section class="how first"><h2>How ordering works</h2><ol><li><strong>Fill your basket</strong>Choose books and write your address.</li><li><strong>Send it on WhatsApp</strong>Your order is written for you. You only press send.</li><li><strong>Pay after we confirm</strong>We confirm the books and delivery charge, then you pay in advance. There is no cash on delivery.</li></ol><p><a class="go" href="#/help">Questions about ordering</a></p></section>
    <div class="section-head"><h2>Writers with the most books here</h2><a class="go" href="#/writers">All ${WRITERS.size} writers</a></div>
    <ul class="names">${known.map(writerRow).join('')}</ul>
  </div>
  ${shelves[1] || ''}
  ${shelves.slice(2).join('')}
  <div class="wrap">
    <section class="quiz"><div><h2>Not sure what to read?</h2><p class="lede">Answer three quick questions about language, mood and price. We show you four books.</p></div><a class="btn" href="#/match">Help me pick</a></section>
    <section class="duo"><div><h2>Twelve parcels, one for every month</h2><p class="lede">Choose a book for each month, for yourself or someone you love. Each one is wrapped in brown paper with its month written on it, and stays closed until that month comes.</p><a class="btn" href="#/year">Build a year of books</a></div>
      <ol class="parcels six" aria-hidden="true">${MONTHS.map((m, i) => `<li><div class="parcel" style="${parcelVars(i)}"><b>${m}</b></div></li>`).join('')}</ol></section>
  </div>
  <section class="request"><div><h2>Cannot find your book?</h2><p>Write its name. We will look for it and answer you on WhatsApp.</p></div>
    <form class="search" data-request><label>Book or writer you want<input type="text" name="want" required autocomplete="off"></label><button class="btn">Ask on WhatsApp</button></form></section>`;
}
