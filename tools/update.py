"""Turns books.xlsx into js/data.js and prepares new cover photos.
Nothing on the site changes if the list has a mistake: every problem is printed with its row."""
import datetime, difflib, json, os, re, sys, unicodedata, zipfile
from pathlib import Path
import openpyxl
from PIL import Image, ImageOps

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent)
sys.stdout.reconfigure(encoding='utf-8')
errors, notes = [], []

def text(v):
    if isinstance(v, float) and v.is_integer(): v = int(v)
    return re.sub(r'\s+', ' ', str(v if v is not None else '')).strip()
def key(s): return text(s).casefold()
def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')
def near(word, words):
    by = {key(w): w for w in words}; hit = difflib.get_close_matches(key(word), by, 1, .6)
    return f' Did you mean "{by[hit[0]]}"?' if hit else ''
def table(name, columns, extra=()):
    if name not in wb.sheetnames: errors.append(f'The tab "{name}" is missing.'); return []
    rows = wb[name].iter_rows(values_only=True); head = [key(c) for c in next(rows, [])]
    lost = [c for c in columns if key(c) not in head]
    if lost: errors.append(f'Tab {name}: the column {", ".join(lost)} is missing from the first row.'); return []
    at = {c: head.index(key(c)) for c in columns}
    at.update({c: head.index(key(c)) for c in extra if key(c) in head})
    return [(i, {c: r[at[c]] if c in at else None for c in (*columns, *extra)}) for i, r in enumerate(rows, 2) if any(text(v) for v in r)]
def money(v):
    n = re.sub(r'(?i)rs\.?|pkr|[,\s]', '', text(v)); return int(n) if n.isdigit() and int(n) > 0 else None
def light(hexa, glow):
    c = [int(hexa[i:i + 2], 16) for i in (1, 3, 5)]
    c = [x + (g - x) * .11 for x, g in zip(c, (255, 227, 161))] if glow else c
    c = [x / 255 / 12.92 if x / 255 <= .03928 else ((x / 255 + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
def contrast(a, b): a, b = sorted((a, b), reverse=True); return (a + .05) / (b + .05)

try: wb = openpyxl.load_workbook(ROOT / 'books.xlsx', data_only=True)
except FileNotFoundError: sys.exit('books.xlsx was not found next to this program.')
except (PermissionError, zipfile.BadZipFile): sys.exit('books.xlsx could not be read. Save it, close it in Excel and try again.')

# categories and sub-categories
WALLS = ['#5B3A8C', '#0F6A6A', '#8A2F5B', '#2C5A8A', '#7A4A12', '#3F5F3A', '#8C2F2F', '#4A4A7A']
cats, links = {}, set()
for i, r in table('Categories', ['Category', 'Pashto name', 'Books are in', 'Wall colour', 'Quiz answer', 'Link name']):
    name, wall, lang = text(r['Category']), text(r['Wall colour']).upper(), key(r['Books are in'])
    if not name: errors.append(f'Categories row {i}: the category has no name.'); continue
    if key(name) in cats: errors.append(f'Categories row {i}: "{name}" is there twice.'); continue
    if lang not in ('pashto or urdu', 'english'): errors.append(f'Categories row {i}: "Books are in" must be Pashto or Urdu, or English.')
    if wall and not re.fullmatch(r'#[0-9A-F]{6}', wall): errors.append(f'Categories row {i}: the colour must look like #A3243B. You can also leave it empty.'); wall = ''
    link = slug(text(r['Link name']) or name) or f'category-{i}'
    if link in links: errors.append(f'Categories row {i}: the link name "{link}" is used twice.')
    links.add(link); wall = wall or WALLS[len(cats) % len(WALLS)]
    white, dark = contrast(light(wall, True), 1), contrast(light(wall, False), light('#1B2140', False))
    if max(white, dark) < 4.5: notes.append(f'Categories row {i}: words will be hard to read on {wall}. Choose a darker colour.')
    cats[key(name)] = dict(id=link, name=name, native=text(r['Pashto name']), lang='en' if lang == 'english' else 'ps', wall=wall, ink=white < 4.5 and dark > white, mood=text(r['Quiz answer']), subs=[])
subs = {}
for i, r in table('Sub-categories', ['Category', 'Sub-category']):
    c, name = cats.get(key(r['Category'])), text(r['Sub-category'])
    if not c: errors.append(f'Sub-categories row {i}: there is no category "{text(r["Category"])}".' + near(r['Category'], [x['name'] for x in cats.values()])); continue
    if not name: errors.append(f'Sub-categories row {i}: the sub-category has no name.'); continue
    if (c['id'], key(name)) in subs: errors.append(f'Sub-categories row {i}: "{name}" is there twice in {c["name"]}.'); continue
    sid = slug(name) or f'sub-{i}'
    if sid in [s[0] for s in c['subs']]: sid += f'-{i}'
    subs[c['id'], key(name)] = sid; c['subs'].append([sid, name])

# writers with more than one spelling
same, owner = [], {}
for i, r in table('Writers', ['Name on the site', 'Name in the other language', 'Other spellings']):
    names = [text(r['Name on the site']), text(r['Name in the other language'])]; extra = [text(x) for x in text(r['Other spellings']).split(';') if text(x)]
    if not names[0]: errors.append(f'Writers row {i}: "Name on the site" is empty.'); continue
    for n in filter(None, names + extra):
        if key(n) in owner: errors.append(f'Writers row {i}: "{n}" is already used in row {owner[key(n)]}.')
        owner[key(n)] = i
    same.append(names + extra)

# books
books, seen, titles, spots, writers = [], {}, {}, {}, {}
top = {'EN': 1000, 'PS': 1000}  # lower numbers belong to the shop's printed lists
raw = table('Books', ['Code', 'Title', 'Writer', 'Category', 'Sub-category', 'Full price', 'Sale price', 'Added on', 'Home page place'], ['Hidden'])
hidden = 0
for i, r in raw:
    m = re.fullmatch(r'(EN|PS)\s*-?0*([1-9]\d*)', text(r['Code']).upper())
    if m: top[m[1]] = max(top[m[1]], int(m[2]))
for i, r in raw:
    title, who, where = text(r['Title']), text(r['Writer']), f'Books row {i}'
    if title: where += f' ({title})'
    m = re.fullmatch(r'(EN|PS)\s*-?0*([1-9]\d*)', text(r['Code']).upper())
    if not m: errors.append(f'{where}: the code must be EN or PS and a number. Next free codes: EN{top["EN"] + 1}, PS{top["PS"] + 1}.'); continue
    code = m[1] + m[2]
    if code in seen: errors.append(f'{where}: code {code} is already used in row {seen[code]}. Next free code: {m[1]}{top[m[1]] + 1}.'); continue
    seen[code] = i
    if not title or not who: errors.append(f'{where}: the {"title" if not title else "writer"} is empty.')
    c = cats.get(key(r['Category']))
    if not c: errors.append(f'{where}: ' + (f'there is no category "{text(r["Category"])}".' + near(r['Category'], [x['name'] for x in cats.values()]) if text(r['Category']) else 'choose a category.')); continue
    sub = text(r['Sub-category']); sid = subs.get((c['id'], key(sub))) if sub else 'other'
    if not sid: errors.append(f'{where}: {c["name"]} has no sub-category "{sub}".' + (near(sub, [s[1] for s in c['subs']]) or ' Add it in the Sub-categories tab first.')); continue
    full, sale = money(r['Full price']), money(r['Sale price']) if text(r['Sale price']) else money(r['Full price'])
    if not full or not sale: errors.append(f'{where}: a price is missing or is not a whole number.'); continue
    if sale > full: errors.append(f'{where}: the sale price {sale} is higher than the full price {full}.')
    added = r['Added on']
    if isinstance(added, datetime.datetime): added = added.date().isoformat()
    elif text(added):
        try: added = datetime.date.fromisoformat(text(added)).isoformat()
        except ValueError: errors.append(f'{where}: write the date like 2027-01-15.'); added = ''
    else: added = ''
    spot = text(r['Home page place'])
    if spot and not (spot.isdigit() and 1 <= int(spot) <= 6): errors.append(f'{where}: "Home page place" must be 1 to 6, or empty.'); spot = ''
    if spot and spot in spots: errors.append(f'{where}: home page place {spot} is already used in row {spots[spot]}.')
    if spot: spots[spot] = i
    if text(r['Hidden']): hidden += 1; continue  # stays in the list, not on the website
    twin = (key(title), key(who))
    if twin in titles: notes.append(f'{where}: the same title and writer are also in row {titles[twin]}.')
    titles[twin] = i
    for w in re.split(r' and |، ', who): writers.setdefault(w, []).append((i, c['name'], sub))
    books.append([code, title, who, c['id'], sid, full, sale, added, int(spot or 0)])
    if not sub: books[-1].append(i)
for b in books:
    if len(b) == 10:
        i = b.pop(); known = [w for w in writers.get(b[2], []) if w[0] != i and w[2]]
        notes.append(f'Books row {i} ({b[1]}): no sub-category, so it is shown under "Other".' + (f' Other books by this writer are in {known[0][1]}, {known[0][2]}.' if known else ''))
for c in cats.values():
    if any(b[3] == c['id'] and b[4] == 'other' for b in books) and 'other' not in [s[0] for s in c['subs']]: c['subs'].append(['other', 'Other'])
# spellings that differ by a letter would split one writer into two pages
names = sorted(writers)
for n, a in enumerate(names):
    for b in names[n + 1:]:
        if key(a) in owner and owner.get(key(b)) == owner[key(a)]: continue
        if key(a)[:2] == key(b)[:2] and min(len(a), len(b)) > 7 and difflib.SequenceMatcher(None, key(a), key(b)).ratio() > .9:
            notes.append(f'Are these the same writer? "{a}" (row {writers[a][0][0]}) and "{b}" (row {writers[b][0][0]}). If so, join them in the Writers tab.')

if not books and not errors: errors.append('The Books tab has no books.')
if errors:
    print(f'\nThe website was NOT changed. Please fix {len(errors)} thing{"s" if len(errors) > 1 else ""} in books.xlsx:\n'); print('\n'.join('  - ' + e for e in errors)); sys.exit(1)

# covers: photos in "new covers" are resized and renamed; the originals stay where they are
covers, small = ROOT / 'covers', ROOT / 'covers' / 'small'; small.mkdir(parents=True, exist_ok=True); done = 0
for f in sorted((ROOT / 'new covers').glob('*')):
    code = f.stem.upper().replace(' ', '')
    if f.suffix.lower() not in ('.jpg', '.jpeg', '.png', '.webp'): continue
    if code not in seen: notes.append(f'Cover "{f.name}": no book has this code. Name the photo like EN17.jpg.'); continue
    out = covers / f'{code}.jpg'
    if out.exists() and out.stat().st_mtime >= f.stat().st_mtime: continue
    try:
        im = ImageOps.exif_transpose(Image.open(f)).convert('RGB'); im.thumbnail((480, 960)); im.save(out, quality=84); done += 1
    except OSError: notes.append(f'Cover "{f.name}" could not be opened as a photo.')
have = []
for f in covers.glob('*.jpg'):
    if f.stem not in seen: continue
    have.append(f.stem); t = small / f.name
    if not t.exists() or t.stat().st_mtime < f.stat().st_mtime: ImageOps.fit(Image.open(f).convert('RGB'), (150, 225), centering=(.5, 0)).save(t, quality=76)
def spine(code):
    """The strongest colour of a cover, a little darkened, for the back of the book on the home page."""
    im = Image.open(small / f'{code}.jpg').convert('RGB').resize((40, 60)).quantize(6); pal = im.getpalette()
    def weight(n, rgb): return n * (.12 + (max(rgb) - min(rgb)) / 255)
    rgb = max(((weight(n, pal[i * 3:i * 3 + 3]), pal[i * 3:i * 3 + 3]) for n, i in im.getcolors()))[1]
    top = max(rgb) or 1; k = min(1, 205 / top) if top > 205 else max(1, 70 / top)
    return '#%02X%02X%02X' % tuple(min(255, round((c * k) * .8 + m * .2)) for c, m in zip(rgb, (120, 95, 75)))  # softened with a little brown
have.sort(key=lambda c: (c[:2], int(c[2:])))

j = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
lines = lambda xs: '[\n' + ',\n'.join(map(j, xs)) + '\n]'
out = ROOT / 'js' / 'data.js'; tmp = out.with_suffix('.tmp')
tmp.write_text('/* Made by "Update website" from books.xlsx. Do not edit: change books.xlsx instead. */\n'
    f'const CATEGORIES = {lines(cats.values())};\nconst SAME_WRITER = {lines(same)};\n'
    '/* code, title, writer, category, sub-category, full price, sale price, added on, home page place */\n'
    f'const BOOK_ROWS = {lines(books)};\nconst COVERS = new Set({j(have)});\n/* the main colour of each cover */\nconst SPINES = {j({c: spine(c) for c in have})};\n', encoding='utf-8')
os.replace(tmp, out)
# the starting list of the public practice admin page
practice = dict(books=[dict(code=''.join(re.fullmatch(r'(EN|PS)\s*-?0*([1-9]\d*)', text(r['Code']).upper()).groups()), title=text(r['Title']), writer=text(r['Writer']), category=cats[key(r['Category'])]['name'], sub=text(r['Sub-category']),
    full=money(r['Full price']), sale=money(r['Sale price']), home=int(text(r['Home page place']) or 0) or '', gone=text(r['Hidden']), added=text(r['Added on'])[:10]) for _, r in raw],
    subs={c['name']: [s[1] for s in c['subs'] if s[0] != 'other'] for c in cats.values()},
    categories=[dict(id=c['id'], name=c['name'], native=c['native'], wall=c['wall'], mood=c['mood'], lang=c['lang'].upper()) for c in cats.values()])
for b in practice['books']: b['cover'] = int(b['code'] in have)
(ROOT / 'admin').mkdir(exist_ok=True)
(ROOT / 'admin' / 'list.js').write_text(f'/* Made by "Update website" from books.xlsx. Do not edit. */\nconst LIST = {j(practice)};\n', encoding='utf-8')
print(f'\nDone. {len(books)} books in {len({b[3] for b in books})} categories. {done} new cover{"" if done == 1 else "s"} prepared. {len(books) - len(have)} books have no cover photo yet.' + (f' {hidden} are hidden.' if hidden else ''))
if notes: print(f'\nWorth a look ({len(notes)}):\n' + '\n'.join('  - ' + n for n in notes[:25]) + (f'\n  and {len(notes) - 25} more.' if len(notes) > 25 else ''))
