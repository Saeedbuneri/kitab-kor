/* Uses the public practice admin page like a visitor, from a folder address like GitHub Pages gives. Nothing on disk may change. */
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto'), puppeteer = require('puppeteer-core');
const root = path.resolve(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const print = () => ['books.xlsx', 'js/data.js', 'js/settings.js', 'admin/list.js'].map(f => crypto.createHash('md5').update(fs.readFileSync(path.join(root, f))).digest('hex')).join();
let ok = 0, bad = 0; const check = (n, v, info = '') => { v ? ok++ : (bad++, console.log('FAILED', n, info)); }, sent = [], missing = [];
const server = http.createServer((q, s) => {
  if (q.method !== 'GET') sent.push(q.url);
  const u = decodeURIComponent(q.url.split('?')[0]); if (!u.startsWith('/shop/')) { missing.push(u); s.writeHead(404); return s.end(); }
  const f = path.join(root, u.slice(5).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) missing.push(u); s.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); s.end(d); });
});
(async () => {
  const was = print(); await new Promise(r => server.listen(0, '127.0.0.1', r)); const U = `http://127.0.0.1:${server.address().port}/shop/`;
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const watch = p => p.on('pageerror', e => check('no page errors', false, e.message)), g = await b.newPage(); watch(g); g.on('dialog', d => d.accept()); await g.setViewport({ width: 1366, height: 768 });
    const openAdmin = async () => { await g.goto(U + 'admin/'); await g.waitForSelector('#rows [data-code]'); };
    const set = (s, v) => g.$eval(s, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v), msg = () => g.$eval('#msg', e => e.textContent.trim());
    const press = async s => { await g.$eval('#msg', e => { e.dataset.wait = 1; e.firstChild ? e.prepend('Saving…') : e.textContent = 'Saving…'; }); await g.$eval(s, e => e.click()); await g.waitForFunction(() => !/^(Saving…|$)/.test(document.querySelector('#msg').textContent), { timeout: 8000 }); return msg(); };
    const site = async (hash = '', query = '?demo') => { const p = await b.newPage(); watch(p); await p.goto(U + query + hash); await p.waitForSelector('main h1'); return p; }, say = async (p, f) => { const v = await p.evaluate(f); await p.close(); return v; };
    await openAdmin(); check('says it is practice', await g.$eval('#trial', e => !e.hidden)); const total = await g.evaluate(() => data.books.length);
    check('same list as the website', await g.evaluate(() => data.books.filter(b => !b.gone).length) === await say(await site('', ''), () => BOOKS.length));
    check('untouched practice shop equals the website', await say(await site(), () => JSON.stringify([ROOMS, BOOKS.length])) === await say(await site('', ''), () => JSON.stringify([ROOMS, BOOKS.length])));
    await set('#form [name=title]', 'Practice <b> book'); await set('#form [name=writer]', 'Practice Writer'); await set('[name=category]', 'Poetry'); await set('[name=sub]', 'Rahman Baba'); await set('[name=full]', '500'); await set('[name=sale]', '900');
    check('sale above full is refused', /higher/.test(await press('#save'))); await set('[name=sale]', '300');
    await (await g.$('[name=file]')).uploadFile(path.join(root, 'covers/EN17.jpg')); await g.waitForFunction(() => /New photo/.test(document.querySelector('#pictext').textContent));
    let m = await press('#save'); check('book added', /Added/.test(m), m); const code = await g.evaluate(() => data.books.at(-1).code); check('new code', /^PS1\d\d\d$/.test(code), code);
    await openAdmin(); check('still there after reload', await g.evaluate(n => data.books.length === n + 1, total));
    let p = await site('#/book/' + code.toLowerCase()); check('book, price and photo on the practice website', await say(p, () => /Practice <b> book/.test(document.querySelector('main h1').textContent) && /300/.test(document.querySelector('.price').textContent) && document.querySelector('.cover img').src.startsWith('data:') && !!document.querySelector('.trial')));
    p = await site('#/book/' + code.toLowerCase(), ''); check('not on the normal website', await say(p, c => !BOOKS.some(b => b.title.startsWith('Practice')) && !document.querySelector('.trial')));
    const again = await (await b.createBrowserContext()).newPage(); await again.goto(U + 'admin/'); await again.waitForSelector('#rows [data-code]'); check('another visitor starts clean', await again.evaluate(() => data.books.length) === total); await again.close();
    await set('#q', 'practice'); await g.click('#rows [data-code]'); await g.$eval('[name=gone]', e => e.click()); await press('#save'); check('hidden', await say(await site(), () => !BOOKS.some(b => b.title.startsWith('Practice'))));
    m = await press('#undo'); check('undo', /undone/.test(m) && await say(await site(), () => BOOKS.some(b => b.title.startsWith('Practice'))), m);
    await g.click('#rows [data-code]'); await g.click('#remove'); await press('#remove'); check('removed', await g.evaluate(n => data.books.length === n, total));
    await g.click('[data-view=cats]'); await g.click('[data-cat="English fiction"]'); await set('#cform [name=name]', 'English novels'); await set('[data-old="Classics"]', 'Great classics'); m = await press('#csave');
    check('category renamed on the practice website', await say(await site('#/room/fiction/great-classics'), () => roomOf('fiction').name === 'English novels' && document.querySelectorAll('.faces li').length > 0 && HOME_SHELVES.some(s => s.sub === 'great-classics')), m);
    await set('[data-old="Romance"]', ''); check('a full sub-category cannot be removed', /still has books/.test(await press('#csave'))); check('a mistake changes nothing', await g.evaluate(() => Demo.data().subs['English novels'].includes('Romance')));
    await g.click('#newcat'); await set('#cform [name=name]', 'poetry'); await set('#subs input', 'One'); check('same name refused', /already/.test(await press('#csave'))); await set('#cform [name=name]', 'Children'); check('category added', /Added/.test(await press('#csave'))); await press('#cremove'); check('category removed', await g.evaluate(() => !data.categories.some(c => c.name === 'Children')));
    await g.click('[data-view=sale]'); await g.click('#endsale'); await g.waitForFunction(() => document.querySelector('#salemsg').textContent); check('sale ended on the practice website only', await say(await site(), () => !onSale()) && await say(await site('', ''), () => SHOP.saleEnds !== ''));
    check('practice orders are marked', await say(await site(), () => /TEST%20ONLY/.test(waLink('x'))) && await say(await site('', ''), () => !/TEST/.test(waLink('x'))));
    await g.setViewport({ width: 390, height: 800 }); for (const v of ['books', 'cats', 'sale']) { await g.click(`[data-view=${v}]`); check('fits a phone: ' + v, await g.evaluate(() => document.documentElement.scrollWidth <= 390)); }
    if (process.env.AXE) { await g.addScriptTag({ content: fs.readFileSync(process.env.AXE, 'utf8') }); for (const v of ['books', 'cats', 'sale']) { await g.click(`[data-view=${v}]`); const a = await g.evaluate(() => axe.run()); check('accessibility: ' + v, !a.violations.length, a.violations.map(x => x.id + ' ' + x.nodes[0].html.slice(0, 90)).join('; ')); } }
    await Promise.all([g.waitForNavigation(), g.click('#reset')]); await g.waitForSelector('#rows [data-code]'); check('start again', await g.evaluate(n => data.books.length === n && data.categories.some(c => c.name === 'English fiction'), total));
    if (process.env.SHOTS) { await g.screenshot({ path: path.join(process.env.SHOTS, 'd2.png') }); await g.setViewport({ width: 1366, height: 768 }); await g.screenshot({ path: path.join(process.env.SHOTS, 'd1.png') }); p = await site(); await p.setViewport({ width: 1366, height: 768 }); await new Promise(r => setTimeout(r, 1200)); await p.screenshot({ path: path.join(process.env.SHOTS, 'd3.png') }); }
    check('nothing was sent to a server', !sent.length, sent.join()); check('no missing files', !missing.length, missing.join()); check('files on disk are the same', was === print());
  } catch (e) { check('test finished', false, e.stack); } finally { await b.close(); server.close(); }
  console.log(`Practice admin: ${ok} checks passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})();
