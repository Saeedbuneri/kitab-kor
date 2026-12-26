# Kitab Kor

A bookshop website. Customers choose books, and the finished order opens in WhatsApp. There is no server or database.

## For the shop

Double-click `Open admin`. It opens a page on this computer only.

- **Books**: add, change, hide (sold out), remove, add a cover photo.
- **Categories**: add, rename, join, remove, change the wall colour.
- **Sale**: set the last day, or end the sale.

Each save checks the list and updates the website files. A mistake changes nothing. `Undo` takes back the last change, and `backups` keeps the last 30 copies of the book list.

The same list is `books.xlsx`. For many books at once, edit it in Excel (the "How to" tab explains each column), save, close it, and double-click `Update website`.

To look at the site, double-click `index.html`. Phone number, address, sale end date and home page shelves are in `js/settings.js`.

## Practice admin page

Online, `/admin/` is a practice copy that anyone with the link can try. Adding, changing, hiding, removing, photos, categories and the sale all work, but only in that visitor's browser. `See the website` there opens the website with `?demo`, which shows the practice changes. `Start again` clears them.

The real admin page is the same page opened by `Open admin` on the shop's computer. Only that can change `books.xlsx`.

## For developers

Plain HTML, CSS and JavaScript with no build step. `Update website` needs Python with `openpyxl` and `pillow`.

    tools/admin.py (page: admin/index.html) -> books.xlsx
    books.xlsx -> tools/update.py -> js/data.js -> js/catalog.js -> pages

| File | What it holds |
|---|---|
| `js/settings.js` | Shop details and home page shelves |
| `js/data.js` | Generated. Never edit it by hand |
| `js/catalog.js` | Builds books, categories, writers and the house layout |
| `js/core.js` | Basket, prices, covers, messages, search |
| `js/home.js`, `browse.js`, `writers.js`, `book.js`, `year.js`, `pick.js`, `basket.js`, `help.js` | One file per page |
| `js/main.js` | Clicks, typing and page addresses. Loaded last |
| `js/trial.js` | Shows practice changes when the address has `?demo` |
| `admin/index.html` | The admin page, real and practice |
| `admin/demo.js` | The practice version of `tools/admin.py`. Change the rules in both |
| `admin/list.js` | Generated. The starting list for practice |
| `css/styles.css` | All styling |
| `css/*.svg` | The soft botanical drawings: blossom wallpaper, pink ivy, branches, meadow and the parcel bow |

- Scripts share one scope and load in the order listed in `index.html`.
- To add a page, write a function in its own file, add the script to `index.html`, and add the page to the list in `route()` in `main.js`.
- Do not write a book or category name into the code. Use `books.xlsx` or `settings.js`.
- Escape text from the book list with `esc()` before putting it in HTML.

Test: `cd tests`, `npm install`, `npm test`. It opens the site in Chrome at laptop, phone and tablet sizes, then uses the admin page on a temporary copy, then the practice admin page.

Publish: push to GitHub. GitHub Pages serves the `main` branch as it is. On another static host, upload `index.html`, `css`, `js`, `covers` and `admin`.

## Design rule

Keep it small. The menu has three choices and the basket. Before adding a button, filter or page, check whether an existing one can do the job.
