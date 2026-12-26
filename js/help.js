'use strict';
/* How to order, and the page shown for a wrong link. */
const HELP = [
  ['How do I order?', 'Press Add on every book you want. Open your basket, write your name, phone and address, then press "Send order on WhatsApp". WhatsApp opens with your order already written. Press send.'],
  ['When do I pay?', 'After we confirm. We check your books and tell you the delivery charge on WhatsApp. Then you pay in advance. We do not offer cash on delivery.'],
  ['How much is delivery?', 'It depends on where you live and how many books you order. We tell you before you pay.'],
  ['Can I collect my books?', () => `Yes. Choose "I will collect it" in the basket. The shop is at ${SHOP.address}.`],
  ['Can I change my order?', 'Before you send it, change anything in your basket. After you send it, write to us in the same WhatsApp chat.'],
  ['I closed the page. Is my basket gone?', 'No. It stays on this phone or computer until you send the order or remove the books.'],
  ['My book is not here. What now?', 'Write its name to us on WhatsApp and we will look for it.']
];
function help() {
  main.innerHTML = `<div class="wrap help"><h1>How to order</h1>${HELP.map(([q, a]) => `<section><h2>${q}</h2><p>${esc(typeof a === 'function' ? a() : a)}</p></section>`).join('')}
    <p class="acts"><a class="btn wa" target="_blank" rel="noopener" href="${esc(waLink('Assalamu alaikum, I have a question about ordering.'))}">Ask us on WhatsApp</a><a class="btn line" href="#/books">See all books</a></p></div>`;
}
const missing = () => { main.innerHTML = `<div class="wrap"><div class="empty"><h1>This page is not here</h1><p class="lede">The book or room may have moved.</p><a class="btn" href="#/books">See all books</a></div></div>`; };
