// LASTHUMAN cart: localStorage cart, a small drawer, the /cart page, and checkout through /api/checkout (Stripe).
// Wrapped in a function so its names never collide with the inline scripts on the pages.
(() => {
const CART_KEY = 'store-cart-default';
let catalog = null;

function getCart() { try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { return []; } }
function saveCart(cart) { localStorage.setItem(CART_KEY, JSON.stringify(cart)); render(); }
const money = cents => '$' + (cents / 100).toFixed(2);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function findVariant(sku) {
  if (!catalog) return null;
  for (const p of catalog.products) {
    const v = p.variants.find(x => x.sku === sku);
    if (v) return { product: p, variant: v };
  }
  return null;
}
const live = p => !p.coming_soon && p.variants.some(v => v.available !== false);
function suggestions() {
  if (!catalog) return [];
  const cart = getCart();
  const inCart = new Set(cart.map(i => i.sku));
  const want = new Set();
  cart.forEach(i => (findVariant(i.sku)?.product.pairs || []).forEach(id => want.add(id)));
  const out = [...want].map(id => catalog.products.find(p => p.id === id)).filter(p => p && live(p) && !p.variants.some(v => inCart.has(v.sku)));
  return out.slice(0, (catalog.store && catalog.store.suggestions) || 3);
}

function ensureDrawer() {
  if (document.getElementById('cart-drawer')) return;
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <a id="cart-badge" href="/cart/">Cart (0)</a>
    <div id="cart-drawer" hidden>
      <div class="cart-head"><strong>YOUR CART</strong><button id="cart-close" type="button">Close</button></div>
      <div id="cart-lines"></div>
      <div id="cart-suggest"></div>
      <div class="cart-foot">
        <div id="cart-sub">Subtotal $0.00</div>
        <button id="cart-checkout" type="button">Checkout</button>
        <a href="/cart/">View cart</a>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  document.getElementById('cart-badge').addEventListener('click', e => {
    if (location.pathname.startsWith('/cart')) return;
    e.preventDefault();
    document.getElementById('cart-drawer').hidden = false;
  });
  document.getElementById('cart-close').addEventListener('click', () => { document.getElementById('cart-drawer').hidden = true; });
  document.getElementById('cart-checkout').addEventListener('click', checkout);
}

function render() {
  ensureDrawer();
  const cart = getCart();
  document.getElementById('cart-badge').textContent = `Cart (${cart.reduce((s, i) => s + (i.quantity || 1), 0)})`;
  let sub = 0;
  const html = cart.map((item, i) => {
    const hit = findVariant(item.sku);
    const gone = catalog && (!hit || hit.variant.available === false);
    if (hit && !gone) sub += hit.variant.price_cents * (item.quantity || 1);
    return `<div class="cart-line">
      <div><b>${esc(hit ? `${hit.product.title}, ${hit.variant.title}` : item.sku)}</b><div>${gone ? '<span class="stock-out">Not available, please remove</span>' : hit ? money(hit.variant.price_cents) : ''}</div></div>
      <div class="qty">
        <button type="button" data-qty="${i}" data-d="-1" aria-label="One less">-</button>
        <span>${esc(Number.isInteger(item.quantity) ? item.quantity : 1)}</span>
        <button type="button" data-qty="${i}" data-d="1" aria-label="One more">+</button>
        <button type="button" data-remove="${i}">Remove</button>
      </div>
    </div>`;
  }).join('') || '<p>Your cart is empty.</p>';
  document.getElementById('cart-lines').innerHTML = html;
  const page = document.getElementById('cart-page');
  if (page) page.innerHTML = html;
  ['cart-sub', 'cart-page-sub'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = 'Subtotal ' + money(sub); });
  const sugHtml = suggestions().map(p => {
    const v = p.variants.find(x => x.available !== false);
    return `<div class="suggest"><b>${esc(p.title)}</b> ${money(v.price_cents)} <button type="button" data-add-sku="${esc(v.sku)}">Add</button></div>`;
  }).join('');
  const block = sugHtml ? `<p><b>GOES WITH IT</b></p>${sugHtml}` : '';
  ['cart-suggest', 'cart-page-suggest'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = block; });
}

function addToCart(sku, quantity = 1) {
  const hit = findVariant(sku);
  if (hit && (hit.variant.available === false || hit.product.coming_soon)) return;
  const cart = getCart();
  const existing = cart.find(i => i.sku === sku);
  if (existing) existing.quantity += quantity; else cart.push({ sku, quantity });
  saveCart(cart);
  document.getElementById('cart-drawer').hidden = false;
}
function setQty(index, delta) {
  const cart = getCart();
  if (!cart[index]) return;
  cart[index].quantity = (cart[index].quantity || 1) + delta;
  if (cart[index].quantity < 1) cart.splice(index, 1);
  saveCart(cart);
}
async function checkout() {
  const cart = getCart();
  if (!cart.length) return alert('Your cart is empty.');
  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart,
        success_url: location.origin + '/confirmation?session_id={CHECKOUT_SESSION_ID}',
        cancel_url: location.origin + '/cart/',
      }),
    });
    const data = await res.json();
    if (data.url) location.href = data.url; else alert(data.error || 'Checkout failed');
  } catch { alert('Checkout failed. Try again in a minute.'); }
}

document.addEventListener('click', e => {
  const add = e.target.closest('[data-add-sku]');
  if (add) { e.preventDefault(); addToCart(add.dataset.addSku); return; }
  const qty = e.target.closest('[data-qty]');
  if (qty) { setQty(Number(qty.dataset.qty), Number(qty.dataset.d)); return; }
  const rm = e.target.closest('[data-remove]');
  if (rm) { const cart = getCart(); cart.splice(Number(rm.dataset.remove), 1); saveCart(cart); return; }
  if (e.target.id === 'cart-page-checkout') checkout();
});

fetch('/api/catalog').then(r => r.json()).then(data => { catalog = data; render(); }).catch(() => render());
render();
})();
