/* Uses the admin page in Chrome on a copy of the shop. The real books.xlsx is never touched. */
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), puppeteer = require('puppeteer-core');
const from = path.resolve(__dirname, '..'), root = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-admin-')), PORT = 5611, U = `http://127.0.0.1:${PORT}`;
for (const f of ['css', 'js', 'covers', 'index.html', 'books.xlsx']) fs.cpSync(path.join(from, f), path.join(root, f), { recursive: true });
let ok = 0, bad = 0; const t0 = Date.now(); let last = ''; const check = (n, v, info = '') => { last = n; if (process.env.STEPS) console.log(((Date.now() - t0) / 1000).toFixed(1), n); v ? ok++ : (bad++, console.log('FAILED', n, info)); };
const rowsNow = () => fs.readFileSync(path.join(root, 'js/data.js'), 'utf8'), real = fs.readFileSync(path.join(from, 'books.xlsx'));
(async () => {
  const srv = spawn('python', [path.join(from, 'tools/admin.py'), root, String(PORT), '--quiet'], { stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => srv.stdout.once('data', r));
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const limit = setTimeout(async () => { console.log('FAILED: stuck after "' + last + '"'); srv.kill(); await b.close(); process.exit(1); }, 55000);
  try {
    const g = await b.newPage(); g.on('dialog', d => { check('no surprise question', d.type() === 'beforeunload', d.message() + ' after ' + last); d.accept(); }); g.on('pageerror', e => check('no page errors', false, e.message)); await g.setViewport({ width: 1366, height: 768 });
    await g.goto(U + '/admin'); await g.waitForSelector('#rows [data-code]');
    const shot = n => process.env.SHOTS && g.screenshot({ path: path.join(process.env.SHOTS, n + '.jpg'), type: 'jpeg', quality: 82 });
    const msg = () => g.$eval('#msg', e => e.textContent.trim()), set = (s, v) => g.$eval(s, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    const after = async act => { await g.$eval('#msg', e => { window.undoButton = e.querySelector('#undo'); if (window.undoButton) { e.prepend('Saving…'); } else e.textContent = 'Saving…'; }); await act(); await g.waitForFunction(() => !/^(Saving…|$)/.test(document.querySelector('#msg').textContent), { timeout: 20000 }); return msg(); };
    const save = () => after(() => g.$eval('#save', e => e.click())), saveCat = () => after(() => g.$eval('#csave', e => e.click())), undo = () => after(() => g.evaluate(() => undoButton.click()));
    await shot('a1'); check('empty form asks for the title', /title/.test(await save()));
    await set('#form [name=title]', '=Test "Book" <b>'); await set('#form [name=writer]', 'Test Writer'); await set('[name=category]', 'Poetry'); await set('[name=sub]', 'Rahman Baba'); await set('[name=full]', '500'); await set('[name=sale]', '900');
    const start = rowsNow(); let m = await save(); check('sale above full is refused', /higher/.test(m), m); check('site unchanged after a mistake', rowsNow() === start); check('typed words stay after a mistake', await g.$eval('#form [name=title]', e => e.value.startsWith('=Test')));
    await set('[name=sale]', '300'); m = await save(); check('book added', /Added/.test(m) && rowsNow().includes('=Test \\"Book\\" <b>'), m);
    await set('#q', 'test book'); check('found in the list', (await g.$$('#rows [data-code]')).length === 1);
    await g.click('#rows [data-code]'); const code = await g.$eval('#rows [data-code]', e => e.dataset.code); check('new code from 1001', /^PS1\d\d\d$/.test(code), code);
    const photo = fs.readdirSync(path.join(root, 'covers')).find(f => f.endsWith('.jpg')); await (await g.$('[name=file]')).uploadFile(path.join(root, 'covers', photo)); await g.waitForFunction(() => /New photo/.test(document.querySelector('#pictext').textContent));
    m = await save(); check('cover saved', fs.existsSync(path.join(root, 'covers', code + '.jpg')), m); await shot('a2');
    m = await undo(); check('undo takes the cover away', !fs.existsSync(path.join(root, 'covers', code + '.jpg')), m);
    await g.click('#rows [data-code]'); await g.$eval('[name=gone]', e => e.click()); await save(); check('sold out hides the book', !rowsNow().includes(code)); check('sold out stays in admin', (await g.$$('#rows [data-code]')).length === 1);
    await g.click('#rows [data-code]'); await g.click('#remove'); check('remove asks first', /again/.test(await g.$eval('#remove', e => e.textContent))); await after(() => g.click('#remove')); check('removed', (await g.$$('#rows [data-code]')).length === 0);
    await undo(); check('undo brings it back', (await g.$$('#rows [data-code]')).length === 1);
    // a book hidden for having no photo comes back when it gets one
    const waiting = await g.evaluate(() => data.books.find(b => b.gone === 'no photo')?.code);
    if (waiting) {
      await set('#q', waiting); await g.click(`[data-code="${waiting}"]`); await (await g.$('[name=file]')).uploadFile(path.join(root, 'covers', photo)); await g.waitForFunction(() => /New photo/.test(document.querySelector('#pictext').textContent));
      check('hidden book was not on the site', !rowsNow().includes(`["${waiting}"`)); m = await save(); check('photo brings the book back', rowsNow().includes(`["${waiting}"`), m);
    }
    // categories
    await g.click('[data-view=cats]'); await g.waitForSelector('#catrows [data-cat]'); await g.click('[data-cat="English fiction"]'); await shot('a3');
    await set('#cform [name=name]', 'English novels'); await set('[data-old="Classics"]', 'Great classics'); m = await saveCat(); let d = rowsNow();
    check('category renamed, link kept', d.includes('"id":"fiction","name":"English novels"'), m); check('books follow', d.includes('"fiction","great-classics"') && !d.includes('"fiction","classics"')); check('home shelf follows', fs.readFileSync(path.join(root, 'js/settings.js'), 'utf8').includes("sub: 'great-classics'"));
    m = await undo(); check('category undo', rowsNow().includes('"name":"English fiction"') && fs.readFileSync(path.join(root, 'js/settings.js'), 'utf8').includes("sub: 'classics'"), m);
    await g.click('[data-cat="English fiction"]'); await set('[data-old="Romance"]', ''); m = await saveCat(); check('a full sub-category cannot be removed', /still has books/.test(m), m);
    await set('[data-old="Romance"]', 'Modern novels'); m = await saveCat(); check('two sub-categories joined', !rowsNow().includes('"romance"'), m);
    await g.click('#newcat'); await set('#cform [name=name]', 'Poetry'); await set('#subs input', 'One'); check('same name refused', /already/.test(await saveCat()));
    await set('#cform [name=name]', 'Children'); m = await saveCat(); check('category added', /Added/.test(m) && rowsNow().includes('"name":"Children"'), m);
    await g.click('[data-view=books]'); await set('#q', 'test book'); await g.click('#rows [data-code]'); await set('[name=category]', 'Children'); await set('[name=sub]', 'One'); await g.$eval('[name=gone]', e => e.click()); await save();
    const s = await b.newPage(); s.on('pageerror', e => check('site has no errors', false, e.message)); await s.goto(U + '/#/room/children'); await s.waitForSelector('main h1'); check('new room is on the site', /Children/.test(await s.$eval('main', e => e.textContent))); await s.close();
    await g.click('[data-view=sale]'); await shot('a4'); await g.$eval('#sale [name=date]', e => { e.value = '2030-01-31'; }); await g.click('#sale .btn'); await g.waitForFunction(() => document.querySelector('#salemsg').textContent); check('sale date saved', fs.readFileSync(path.join(root, 'js/settings.js'), 'utf8').includes("'2030-01-31T23:59:59+05:00'"));
    // other websites cannot change the list
    const r = await fetch(U + '/api/remove', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://example.com' }, body: '{"code":"EN17"}' }); check('other websites are refused', r.status === 403);
    for (const p of ['/books.xlsx', '/tools/admin.py', '/backups/']) check('private: ' + p, (await fetch(U + p)).status === 404);
    await g.setViewport({ width: 390, height: 800 }); for (const v of ['books', 'cats', 'sale']) { await g.click(`[data-view=${v}]`); check('fits a phone: ' + v, await g.evaluate(() => document.documentElement.scrollWidth <= 390)); }
    if (process.env.AXE) { await g.setViewport({ width: 1366, height: 768 }); await g.addScriptTag({ content: fs.readFileSync(process.env.AXE, 'utf8') }); for (const v of ['books', 'cats', 'sale']) { await g.click(`[data-view=${v}]`); const a = await g.evaluate(() => axe.run()); check('accessibility: ' + v, !a.violations.length, a.violations.map(x => x.id + ' ' + x.nodes[0].html.slice(0, 90)).join('; ')); } }
    check('the real list was not touched', real.equals(fs.readFileSync(path.join(from, 'books.xlsx'))));
  } catch (e) { check('test finished', false, e.stack); } finally { clearTimeout(limit); await b.close(); srv.kill(); await new Promise(r => setTimeout(r, 300)); fs.rmSync(root, { recursive: true, force: true }); }
  console.log(`Admin: ${ok} checks passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})();
