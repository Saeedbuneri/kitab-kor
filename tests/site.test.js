/* Opens the real site in Chrome and uses it like a customer. Run: npm install, then npm test.
   Expected numbers come from the book list itself, so adding books never breaks these tests. */
const puppeteer = require('puppeteer-core'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(fs.existsSync);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };
const server = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); s.end(d); });
});
const wait = ms => new Promise(r => setTimeout(r, ms));
let failed = 0, passed = 0;

async function visit(browser, base, name, width, height) {
  const page = await (await browser.createBrowserContext()).newPage(), run = s => page.evaluate(s);
  const ok = (what, value) => { value ? passed++ : failed++; if (!value) console.log(`FAIL ${name}: ${what}`); };
  const go = async hash => { await run(`location.hash=${JSON.stringify(hash)}`); await wait(120); ok('no sideways scroll on ' + hash, await run('document.documentElement.scrollWidth<=innerWidth')); };
  page.on('pageerror', e => ok('script error: ' + e.message, false));
  await page.setViewport({ width, height, isMobile: width < 900, hasTouch: width < 900 });
  await page.goto(base); await page.waitForSelector('main h1');

  ok('page fits the screen', await run('document.documentElement.scrollWidth<=innerWidth&&innerWidth<=' + width));
  ok('basket sits at the right edge', await run('innerWidth-document.querySelector(\'.basket-link\').getBoundingClientRect().right<40'));
  ok('home shows every category', await run(`document.querySelectorAll('.room').length===ROOMS.length`));
  ok('rows of the house are full', await run(`(()=>{const y={};document.querySelectorAll('.floors>a').forEach(a=>{const r=a.getBoundingClientRect(),k=Math.round(r.top);y[k]=Math.max(y[k]||0,r.right)});const v=Object.values(y);return Math.max(...v)-Math.min(...v)<3})()`));
  ok('every page opens', await run(`(()=>{const bad=[],see=(h,s,n)=>{location.hash=h;route();const c=document.querySelectorAll(s).length;if(n?c!==n:!c)bad.push(h)};
    for(const w of WRITERS.values())see(writerUrl(w.name),'.faces li',w.books.length);
    for(const r of ROOMS){see('#/room/'+r.id,'.faces li',r.count);for(const s of SHELVES[r.id])see('#/room/'+r.id+'/'+s.id,'.faces li',s.count)}
    for(const b of BOOKS)see('#/book/'+b.id,'.book h1',1);for(const h of ['#/help','#/match','#/year','#/writers','#/basket'])see(h,'main h1');return bad.length===0||(console.log(bad),false)})()`));
  ok('every book has a real category and sub-category', await run(`BOOKS.every(b=>roomOf(b.room)&&shelfOf(b))`));
  ok('no cover is missing', await run(`Promise.all([...COVERS].map(c=>fetch('covers/small/'+c+'.jpg',{method:'HEAD'}).then(r=>r.ok))).then(a=>a.every(Boolean))`));

  await go('#/'); await page.click('.top nav a[href="#/books?find"]'); await wait(150);
  ok('Search opens with the cursor in the box', await run(`document.activeElement.name==='q'`));
  await run(`window.T=BOOKS.find(b=>b.lang==='en')`); await page.keyboard.type(await run('T.title')); await wait(150);
  ok('search finds a book by its title', await run(`!!document.querySelector('.faces [data-add="'+T.id+'"]')`));
  await page.click('[data-clear]'); await wait(100); ok('Clear search shows all', await run(`document.querySelector('.count').textContent.startsWith(BOOKS.length+' ')`));
  await page.select('[name=sort]', 'low'); ok('lowest price first', await run(`(()=>{const v=[...document.querySelectorAll('.ticket b')].map(x=>+x.textContent.replace(/\\D/g,''));return v.length>1&&v.every((x,i)=>!i||x>=v[i-1])})()`));
  await page.select('[name=sort]', ''); await page.select('[name=room]', await run('ROOMS[0].id')); ok('category filter', await run(`document.querySelector('.count').textContent.startsWith(ROOMS[0].count+' ')`));
  await go('#/books?q=zzqqx'); ok('unknown book can be asked for on WhatsApp', await run(`!!document.querySelector('.empty .wa')`));

  await go('#/room/' + await run('ROOMS[0].id')); await page.click('.add'); await wait(100);
  ok('Add counts 1', await run(`$('#count').textContent==='1'`)); await wait(250);
  await page.click('#toast [data-undo]'); await wait(100); ok('Undo empties it again', await run(`$('#count').textContent==='0'&&document.querySelector('.add').textContent.startsWith('Add:')`));
  await page.click('.add'); await wait(100); await page.click('.add.on'); await wait(200); ok('a second tap opens the basket and adds nothing', await run(`location.hash==='#/basket'&&$('#count').textContent==='1'`)); await page.click('[data-by="-1"]'); await page.goBack(); await wait(300);
  await run('scrollTo(0,600)'); await wait(150); const y = await run('scrollY'); await run(`location.hash='#/book/'+T.id`); await wait(200); await page.goBack(); await wait(300);
  ok('Back returns to the same place', Math.abs(await run('scrollY') - y) < 3);

  await go('#/'); ok('no Back button on home', await run(`$('[data-goback]').hidden`)); await go('#/room/' + await run('T.room')); await go('#/book/' + await run('T.id'));
  await page.click('[data-goback]'); await wait(250); ok('Back button returns to the room', await run(`location.hash==='#/room/'+T.room`)); await page.click('[data-goback]'); await wait(250); ok('Back button returns home', await run(`location.hash==='#/'`));
  const shared = await page.browserContext().newPage(); await shared.goto(base + '#/book/' + await run('T.id')); await shared.waitForSelector('.book'); await shared.click('[data-goback]'); await wait(250);
  ok('Back works from a shared link', await shared.evaluate(`location.hash==='#/room/'+BOOKS.find(b=>b.lang==='en').room`)); await shared.close(); await page.bringToFront();
  await go('#/book/' + await run('T.id')); await page.click('[data-add="' + await run('T.id') + '"]'); await go('#/basket');
  await run(`window.sent='';window.open=u=>{window.sent=u}`); await page.click('[data-send]'); ok('order waits for name and address', await run(`!sent&&document.activeElement.name==='name'`));
  for (const [n, v] of [['name', 'Test'], ['phone', '0331 1234567'], ['city', 'Swat'], ['address', 'House 1']]) await page.type(`[name=${n}]`, v);
  await page.click('[data-qty][data-by="1"]'); await page.click('[data-send]');
  ok('order goes to the shop with the right total', await run(`sent.startsWith('https://wa.me/'+SHOP.whatsapp)&&decodeURIComponent(sent).includes('Total: '+rs(2*price(T)))&&decodeURIComponent(sent).includes(T.title)`));
  await page.close();
}

server.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${server.address().port}/`;
  if (!chrome) { console.log('Chrome was not found. Set CHROME to its full path.'); process.exit(1); }
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  const all = await Promise.allSettled([['laptop', 1366, 768], ['phone', 390, 844], ['tablet', 820, 1180]].map(v => visit(browser, base, ...v)));
  for (const r of all) if (r.status === 'rejected') { failed++; console.log('FAIL', r.reason.message); }
  console.log(`${passed} checks passed, ${failed} failed`); await browser.close(); server.close(); process.exit(failed ? 1 : 0);
});
