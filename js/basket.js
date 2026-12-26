'use strict';
/* Basket, order form and the WhatsApp message. */
function message() {
  const L = ['Assalamu alaikum, I would like to order from Kitab Kor.', ''];
  const items = basketBooks(), yr = yearBooks();
  if (items.length) { L.push('*Books*'); items.forEach(({ b, qty }) => L.push(`${qty} x ${b.title} (${b.id.toUpperCase()}): ${rs(price(b) * qty)}`)); L.push(''); }
  if (yr.length) { L.push('*Year of books, wrapped and labelled*'); yr.forEach(({ b, i }) => L.push(`${MONTHS[i]}: ${b.title} (${b.id.toUpperCase()}): ${rs(price(b))}`)); L.push(''); }
  L.push(`*Total: ${rs(sum(price))}*${form.how === 'delivery' ? ' plus delivery' : ''}`, '');
  L.push(`Name: ${form.name.trim() || '...'}`, `Phone: ${form.phone.trim() || '...'}`);
  if (form.how === 'delivery') L.push(`City: ${form.city.trim() || '...'}`, `Address: ${form.address.trim() || '...'}`); else L.push('I will collect from the shop.');
  if (form.gift) L.push('Please wrap it as a gift.' + (form.note.trim() ? ` Card: "${form.note.trim()}"` : ''));
  L.push('', 'Please confirm the books and how to pay.');
  return L.join('\n');
}
function basketPage() {
  if (!countAll()) { main.innerHTML = `<div class="wrap"><div class="empty"><h1>Your basket is empty</h1><p class="lede">Choose a room and press Add on the books you like.</p><a class="btn" href="#/">Choose a room</a></div></div>`; return; }
  const items = basketBooks(), yr = yearBooks();
  main.innerHTML = `<div class="wrap"><h1>Your basket</h1><div class="checkout"><div>
    ${items.length ? `<ul class="lines">${items.map(({ b, qty }) => `<li>${thumb(b)}<div><a href="#/book/${b.id}"><bdi>${esc(b.title)}</bdi></a><em><bdi>${esc(b.author)}</bdi></em></div><div class="qty"><button data-qty="${b.id}" data-by="-1" aria-label="${qty === 1 ? 'Remove' : 'One less of'} ${esc(b.title)}">−</button><b>${qty}</b><button data-qty="${b.id}" data-by="1" aria-label="One more of ${esc(b.title)}">+</button></div><span class="amt">${rs(price(b) * qty)}</span></li>`).join('')}</ul>` : ''}
    ${yr.length ? `<div class="section-head" style="margin-top:0"><h2>Year of books</h2><a href="#/year">Change the months</a></div><ul class="lines">${yr.map(({ b, i }) => `<li>${thumb(b)}<div><bdi>${esc(b.title)}</bdi><em>Wrapped for ${MONTHS[i]}</em></div><span></span><span class="amt">${rs(price(b))}</span></li>`).join('')}</ul>` : ''}
    <p class="sum"><span>Total before delivery</span><strong>${rs(sum(price))}</strong></p>
    <h2 class="next">Your details</h2>
    <form data-order id="order" novalidate>
      <fieldset style="margin-bottom:18px"><legend style="font-size:1.1rem">How would you like to get it?</legend><div class="opts">${[['Deliver it', 'delivery'], ['I will collect it', 'pickup']].map(([t, v]) => `<label><input type="radio" name="how" value="${v}"${form.how === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
      ${field('name', 'Your name', 'autocomplete="name"')}${field('phone', 'Phone number', 'type="tel" inputmode="tel" autocomplete="tel"', 'Add the country code if you are outside Pakistan.')}
      <div id="where">${field('city', 'City', 'autocomplete="address-level2"')}${field('address', 'Full address', 'autocomplete="street-address"')}</div>
      <label class="tick"><input type="checkbox" name="gift"${form.gift ? ' checked' : ''}> Wrap it as a gift</label>
      <div id="card">${field('note', 'Words for the gift card (optional)', 'maxlength="160"')}</div>
    </form></div>
    <aside class="phone"><h2>Your order</h2>
    <dl class="totals"><dt class="big">Total</dt><dd class="big">${rs(sum(price))}</dd>${onSale() ? `<dt class="save">You save</dt><dd class="save">${rs(sum(b => b.full - b.sale))}</dd>` : ''}<dt>Delivery</dt><dd>Confirmed on WhatsApp</dd></dl>
    <button class="btn wa wide" data-send form="order">Send order on WhatsApp</button><p class="calm">Nothing to pay now. We confirm first, then you pay in advance. There is no cash on delivery.</p>
    <details><summary>Read the message we will receive</summary><div class="bubble" id="bubble"></div></details></aside></div></div>`;
  syncForm();
}
const field = (n, label, attrs, hint) => `<label class="field">${label}${hint ? `<span class="hint" id="h-${n}"><br>${hint}</span>` : ''}<input name="${n}" value="${esc(form[n])}" ${attrs} aria-describedby="${hint ? `h-${n} ` : ''}e-${n}"><span class="err" id="e-${n}"></span></label>`;
function syncForm() { $('#where').hidden = form.how !== 'delivery'; $('#card').hidden = !form.gift; $('#bubble').textContent = message(); save('form', form); }
const digits = s => s.replace(/\D/g, '');
const RULES = {
  name: v => v.trim() ? '' : 'Write your name so we know who the order is for.',
  phone: v => digits(v).length >= 10 && digits(v).length <= 15 ? '' : 'Write the full number, for example 0331 1234567.',
  city: v => form.how !== 'delivery' || v.trim() ? '' : 'Write the city to deliver to.',
  address: v => form.how !== 'delivery' || v.trim().length > 5 ? '' : 'Write the house, street and area.'
};
function check(n) { const e = RULES[n](form[n]), i = $(`[data-order] [name=${n}]`); $('#e-' + n).textContent = e; i.setAttribute('aria-invalid', !!e); return !e; }
function send() {
  const bad = Object.keys(RULES).filter(n => !check(n));
  if (bad.length) { $(`[data-order] [name=${bad[0]}]`).focus(); return; }
  const url = waLink(message());
  window.open(url, '_blank', 'noopener');
  main.innerHTML = `<div class="wrap"><div class="empty"><h1>Finish in WhatsApp</h1><p class="lede">Your order is written in the WhatsApp chat. Press send there and we will reply to confirm the books, the delivery charge and how to pay.</p><a class="btn wa" target="_blank" rel="noopener" href="${esc(url)}">Open WhatsApp again</a> <a class="btn line" href="#/basket" data-back>Change the order</a><p style="margin-top:20px"><button class="link" data-done>I have sent it, empty my basket</button></p></div></div>`;
  main.focus(); scrollTo(0, 0);
}
