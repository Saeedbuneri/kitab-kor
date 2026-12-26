"""The shop's admin page. It opens only on this computer. It writes to books.xlsx, then runs update.py.
If update.py finds a mistake, everything is put back as it was."""
import base64, datetime, json, re, shutil, subprocess, sys, threading, webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import openpyxl

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent).resolve()
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 5600
HERE = Path(__file__).resolve().parent
BOOK, SETTINGS, NEW = ROOT / 'books.xlsx', ROOT / 'js' / 'settings.js', ROOT / 'new covers'
lock = threading.Lock()
class Problem(Exception): pass

def clean(v): return re.sub(r'\s+', ' ', str(v if v is not None else '')).strip()
def columns(ws): return {clean(c.value): c.column for c in ws[1]}
def rows(ws): return [r for r, line in enumerate(ws.iter_rows(min_row=2, values_only=True), 2) if any(clean(v) for v in line)]

def read():
    wb = openpyxl.load_workbook(BOOK); ws = wb['Books']; at = columns(ws); out = []
    for r in rows(ws):
        g = lambda n: ws.cell(r, at[n]).value
        code = clean(g('Code')).upper(); cover = ROOT / 'covers' / 'small' / f'{code}.jpg'
        out.append(dict(code=code, title=clean(g('Title')), writer=clean(g('Writer')), category=clean(g('Category')), sub=clean(g('Sub-category')),
            full=g('Full price'), sale=g('Sale price'), home=g('Home page place') or '', gone=clean(ws.cell(r, at['Hidden']).value) if 'Hidden' in at else '', cover=int(cover.stat().st_mtime) if cover.exists() else 0))
    subs = {}
    for r in rows(wb['Sub-categories']): subs.setdefault(clean(wb['Sub-categories'].cell(r, 1).value), []).append(clean(wb['Sub-categories'].cell(r, 2).value))
    cats = [dict(name=clean(wb['Categories'].cell(r, 1).value), native=clean(wb['Categories'].cell(r, 2).value), wall=clean(wb['Categories'].cell(r, 4).value), mood=clean(wb['Categories'].cell(r, 5).value), lang='EN' if clean(wb['Categories'].cell(r, 3).value) == 'English' else 'PS') for r in rows(wb['Categories'])]
    ends = re.search(r"saleEnds: '([^']*)'", SETTINGS.read_text(encoding='utf-8'))
    return dict(books=out, subs=subs, categories=cats, canUndo=bool(LAST), saleEnds=ends[1][:10] if ends else '')

LAST = {}  # what the last change replaced, for Undo
def put_back(files):
    for path, data in files.items():
        if data is None: path.unlink(missing_ok=True)
        elif not path.exists() or path.read_bytes() != data: path.write_bytes(data)
def rebuild(): return subprocess.run([sys.executable, str(HERE / 'update.py'), str(ROOT)], capture_output=True, text=True, encoding='utf-8')

def publish(change, cover=None):
    """Change the workbook, rebuild the site, and undo everything if the list has a mistake."""
    folder = ROOT / 'backups'; folder.mkdir(exist_ok=True)
    shutil.copy2(BOOK, folder / f'books {datetime.datetime.now():%Y-%m-%d %H-%M-%S-%f}.xlsx')
    for old in sorted(folder.glob('books *.xlsx'))[:-30]: old.unlink()
    files = {BOOK: BOOK.read_bytes(), SETTINGS: SETTINGS.read_bytes()}
    try:
        wb = openpyxl.load_workbook(BOOK); done = change(wb)
        try: wb.save(BOOK)
        except PermissionError: raise Problem('Close books.xlsx in Excel first, then save again.')
        if cover:
            kind, data = cover; NEW.mkdir(exist_ok=True); photo = NEW / f'{done}.{kind}'
            for f in [photo, ROOT / 'covers' / f'{done}.jpg', ROOT / 'covers' / 'small' / f'{done}.jpg', *NEW.glob(done + '.*')]: files[f] = f.read_bytes() if f.exists() else None
            for f in NEW.glob(done + '.*'): f.unlink()
            photo.write_bytes(data)
        run = rebuild()
        if run.returncode:
            found = [re.sub(r'^\s*- ([\w-]+ row \d+( \(.*?\))?: )?', '', l) for l in run.stdout.splitlines() if l.startswith('  - ')]
            raise Problem(' '.join(x[:1].upper() + x[1:] for x in found) or 'The website could not be updated. ' + run.stderr[-300:])
        if cover and f'Cover "{photo.name}" could not be opened' in run.stdout: raise Problem('That file is not a photo we can open. Use a JPG, PNG or WEBP photo.')
    except Exception:
        try: put_back(files)
        except PermissionError: pass  # open in Excel, so it was never changed
        rebuild(); raise
    LAST.clear(); LAST.update(files=files, after=BOOK.read_bytes()); return done

def undo(d):
    if not LAST: raise Problem('There is nothing to undo.')
    if BOOK.read_bytes() != LAST['after']: raise Problem('books.xlsx was changed in Excel after this, so it cannot be undone here.')
    try: put_back(LAST['files'])
    except PermissionError: raise Problem('Close books.xlsx in Excel first, then try again.')
    LAST.clear(); rebuild(); return 'undone'

def sub_rows(wb): s = wb['Sub-categories']; return [(clean(s.cell(r, 1).value), clean(s.cell(r, 2).value)) for r in rows(s)]
def write_subs(wb, pairs):
    """Rows of one category stay together, because the list in Excel needs that."""
    s = wb['Sub-categories']; order = list(dict.fromkeys(c for c, _ in pairs)); pairs = [p for c in order for p in pairs if p[0] == c]
    for i in range(max(len(pairs), s.max_row - 1)):
        for n in (0, 1): s.cell(i + 2, n + 1).value = pairs[i][n] if i < len(pairs) else None

def save_category(d):
    old, name = clean(d.get('old')), clean(d.get('name')); same = lambda a, b: a.casefold() == b.casefold()
    if not name: raise Problem('Please fill in the name of the category.')
    subs = [(clean(s.get('old')), clean(s.get('name'))) for s in d.get('subs', [])]
    if not any(n for _, n in subs): raise Problem('Add at least one sub-category.')
    def change(wb):
        ws, books = wb['Categories'], wb['Books']; at, bat = columns(ws), columns(books); used = rows(ws)
        r = next((x for x in used if clean(ws.cell(x, at['Category']).value) == old), None) if old else max(used, default=1) + 1
        if not r: raise Problem('This category is no longer in the list. Reload the page.')
        if any(x != r and same(clean(ws.cell(x, at['Category']).value), name) for x in used): raise Problem(f'There is already a category called "{name}".')
        link = ws.cell(r, at['Link name'])
        if old and not clean(link.value): link.value = re.sub(r'[^a-z0-9]+', '-', old.lower()).strip('-') or None  # shared links keep working
        for col, v in (('Category', name), ('Pashto name', clean(d.get('native'))), ('Books are in', 'English' if d.get('lang') == 'EN' else 'Pashto or Urdu'), ('Wall colour', clean(d.get('wall')).upper()), ('Quiz answer', clean(d.get('mood')))): ws.cell(r, at[col]).value = v or None
        settings = SETTINGS.read_text(encoding='utf-8'); slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-'); to = {o: n for o, n in subs if o}
        for b in rows(books) if old else []:
            if clean(books.cell(b, bat['Category']).value) != old: continue
            books.cell(b, bat['Category']).value = name; c = books.cell(b, bat['Sub-category']); was = clean(c.value)
            if was in to:
                if not to[was]: raise Problem(f'"{was}" still has books. Write the name of another sub-category there to move them.')
                c.value = to[was]
        for o, n in to.items():  # a home page shelf follows the new name
            if n and slug(o) != slug(n): settings = re.sub(rf"(category: '{re.escape(clean(link.value))}', sub: '){re.escape(slug(o))}'", lambda m: m[1] + slug(n) + "'", settings)
        if settings != SETTINGS.read_text(encoding='utf-8'): SETTINGS.write_text(settings, encoding='utf-8')
        names = list({n.casefold(): n for _, n in reversed(subs) if n}.values())[::-1]; pairs = []
        for c, s in sub_rows(wb):
            if c != old: pairs.append((c, s))
            elif not any(p[0] == name for p in pairs): pairs += [(name, n) for n in names]
        if not any(p[0] == name for p in pairs): pairs += [(name, n) for n in names]
        write_subs(wb, pairs); return name
    return publish(change)

def remove_category(d):
    name = clean(d.get('name'))
    def change(wb):
        ws, books = wb['Categories'], wb['Books']
        if any(clean(books.cell(b, columns(books)['Category']).value) == name for b in rows(books)): raise Problem('This category still has books. Move them first.')
        for r in rows(ws):
            if clean(ws.cell(r, columns(ws)['Category']).value) == name: ws.delete_rows(r); write_subs(wb, [p for p in sub_rows(wb) if p[0] != name]); return name
        raise Problem('This category is no longer in the list. Reload the page.')
    return publish(change)

def save_book(d):
    title, writer, cat, sub = (clean(d.get(k)) for k in ('title', 'writer', 'category', 'sub'))
    for value, name in ((title, 'the title'), (writer, 'the writer'), (cat, 'a category'), (clean(d.get('full')), 'the full price')):
        if not value: raise Problem(f'Please fill in {name}.')
    def price(v): return int(v) if re.fullmatch(r'\d+', clean(v)) else clean(v)
    cover = None
    if d.get('cover'):
        m = re.fullmatch(r'data:image/(jpeg|png|webp);base64,(.+)', d['cover'], re.S)
        if not m: raise Problem('Use a JPG, PNG or WEBP photo for the cover.')
        cover = ('jpg' if m[1] == 'jpeg' else m[1], base64.b64decode(m[2]))
    def change(wb):
        ws = wb['Books']; at = columns(ws); used = rows(ws); codes = {clean(ws.cell(r, at['Code']).value).upper(): r for r in used}
        old = clean(d.get('code')).upper()
        if old:
            if old not in codes: raise Problem('This book is no longer in the list. Reload the page.')
            code, r = old, codes[old]
        else:
            lang = next((('EN' if clean(wb['Categories'].cell(x, 3).value) == 'English' else 'PS') for x in rows(wb['Categories']) if clean(wb['Categories'].cell(x, 1).value) == cat), None)
            if not lang: raise Problem('Choose a category from the list.')
            wanted = clean(d.get('number'))
            if wanted and not re.fullmatch(r'[1-9]\d*', wanted): raise Problem('The shop list number must be a number, or empty.')
            code = lang + (wanted or str(max([1000] + [int(c[2:]) for c in [*codes, *(f.stem for f in (ROOT / 'covers').glob('*.jpg'))] if re.fullmatch(lang + r'\d+', c)]) + 1))
            if code in codes: raise Problem(f'Number {wanted} already belongs to "{clean(ws.cell(codes[code], at["Title"]).value)}".')
            r = max(used, default=1) + 1; ws.cell(r, at['Code']).value = code
            c = ws.cell(r, at['Added on']); c.value = datetime.datetime.combine(datetime.date.today(), datetime.time()); c.number_format = 'yyyy-mm-dd'
        if sub:
            have = sub_rows(wb)
            if (cat, sub.casefold()) not in [(c, n.casefold()) for c, n in have]: write_subs(wb, have + [(cat, sub)])
        home = int(d['home']) if clean(d.get('home')) else None
        if home:
            for x in used:
                if x != r and ws.cell(x, at['Home page place']).value == home: ws.cell(x, at['Home page place']).value = None
        if 'Hidden' not in at: at['Hidden'] = max(at.values()) + 1; ws.cell(1, at['Hidden']).value = 'Hidden'
        why = clean(ws.cell(r, at['Hidden']).value)
        hide = None if not d.get('gone') or (cover and why == 'no photo') else why or 'sold out'  # a photo brings the book back
        for name, v in (('Hidden', hide), ('Title', title), ('Writer', writer), ('Category', cat), ('Sub-category', sub or None), ('Full price', price(d['full'])), ('Sale price', price(d['sale']) if clean(d.get('sale')) else None), ('Home page place', home)):
            c = ws.cell(r, at[name]); c.value = v
            if isinstance(v, str): c.data_type = 's'  # a title that starts with = stays text
        return code
    return publish(change, cover)

def remove_book(d):
    def change(wb):
        ws = wb['Books']; at = columns(ws)
        for r in rows(ws):
            if clean(ws.cell(r, at['Code']).value).upper() == clean(d.get('code')).upper(): ws.delete_rows(r); return clean(d['code']).upper()
        raise Problem('This book is no longer in the list. Reload the page.')
    return publish(change)

def save_sale(d):
    day = clean(d.get('date'))
    if day:
        try: datetime.date.fromisoformat(day)
        except ValueError: raise Problem('Choose a date.')
    s = SETTINGS.read_text(encoding='utf-8'); new = f"{day}T23:59:59+05:00" if day else ''
    SETTINGS.write_text(re.sub(r"saleEnds: '[^']*'", f"saleEnds: '{new}'", s), encoding='utf-8'); return day

class Page(SimpleHTTPRequestHandler):
    def __init__(self, *a): super().__init__(*a, directory=str(ROOT))
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def mine(self): return self.headers.get('Host') in (f'127.0.0.1:{PORT}', f'localhost:{PORT}')
    def reply(self, code, body, kind='application/json'):
        data = body if isinstance(body, bytes) else json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code); self.send_header('Content-Type', kind + '; charset=utf-8'); self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
    def do_GET(self):
        path = self.path.split('?')[0]
        if not self.mine(): return self.reply(403, {'error': 'Not allowed.'})
        if path == '/admin': self.send_response(301); self.send_header('Location', '/admin/'); self.send_header('Content-Length', '0'); return self.end_headers()
        # data-real switches the page from practice to the real list
        if path == '/admin/': return self.reply(200, (HERE.parent / 'admin' / 'index.html').read_bytes().replace(b'<html lang="en">', b'<html lang="en" data-real>', 1), 'text/html')
        if path == '/api/data':
            try:
                with lock: return self.reply(200, read())
            except Exception as e: return self.reply(500, {'error': f'books.xlsx could not be read. {e}'})
        if path == '/' or path == '/index.html' or re.match(r'/(css|js|covers)/[\w./-]+$', path) and '..' not in path: return super().do_GET()
        self.reply(404, {'error': 'Not found.'})
    def do_POST(self):
        # only this page may change books, never another website open in the browser
        if not self.mine() or self.headers.get('Origin') not in (f'http://127.0.0.1:{PORT}', f'http://localhost:{PORT}') or self.headers.get('Content-Type') != 'application/json': return self.reply(403, {'error': 'Not allowed.'})
        size = int(self.headers.get('Content-Length') or 0)
        if size > 25_000_000: self.close_connection = True; return self.reply(413, {'error': 'The photo is too large. Use one under 15 MB.'})
        act = {'/api/book': save_book, '/api/remove': remove_book, '/api/category': save_category, '/api/remove-category': remove_category, '/api/undo': undo, '/api/sale': save_sale}.get(self.path)
        if not act: return self.reply(404, {'error': 'Not found.'})
        try:
            d = json.loads(self.rfile.read(size))
            with lock: done = act(d); return self.reply(200, {'done': done, 'data': read()})
        except Problem as e: self.reply(400, {'error': str(e)})
        except Exception as e: self.reply(500, {'error': f'Nothing was changed. {type(e).__name__}: {e}'})

if __name__ == '__main__':
    url = f'http://127.0.0.1:{PORT}/admin/'
    class Server(ThreadingHTTPServer): request_queue_size = 128; allow_reuse_address = False
    try: server = Server(('127.0.0.1', PORT), Page)
    except OSError: webbrowser.open(url); sys.exit()
    print(f'The admin page is open at {url}\nKeep this window open while you work. Close it when you finish.', flush=True)
    if '--quiet' not in sys.argv: webbrowser.open(url)
    server.serve_forever()
