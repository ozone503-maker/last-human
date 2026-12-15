import { loadStore } from '../lib/store.js';
import { rateLimit } from '../lib/rate.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const money = cents => `$${(cents / 100).toFixed(2)}`;
const img = src => /^https?:/.test(src) ? src : '/' + String(src).replace(/^\//, '');

// Server-rendered product page: /product/<id>. Same plain look as the shop page.
export async function GET(request) {
  const limited = await rateLimit(request, { limit: 300, name: 'product' });
  if (limited) return limited;

  const url = new URL(request.url);
  const id = url.searchParams.get('id') || url.pathname.split('/').filter(Boolean).pop();
  if (!id) return new Response('Missing product id', { status: 400 });

  const { catalog, config } = loadStore();
  const product = catalog.products.find(p => p.id === id);
  if (!product) return new Response('Product not found', { status: 404 });

  const variants = product.variants || [];
  const buyable = variants.filter(v => v.active !== false);
  const first = buyable[0] || variants[0] || {};
  const soon = product.coming_soon || product.draft || !buyable.length;
  const pics = (product.images || []).map(src => `<img src="${esc(img(src))}" alt="${esc(product.title)}">`).join('')
    || '<span class="slot">Design coming</span>';
  const options = !soon && buyable.length > 1
    ? `<label for="sku">${esc(product.option_label || "Size")}</label><select id="sku">${buyable.map(v => `<option value="${esc(v.sku)}">${esc(v.title)} (${money(v.price_cents)})</option>`).join('')}</select>`
    : '';
  const action = soon ? '<span class="soon">Coming soon</span>'
    : `<button class="add" type="button" data-add-sku="${esc(first.sku)}">Add to cart</button>`;

  const chart = product.size_chart;
  const chartHtml = chart && chart.rows && chart.rows.length
    ? `<h2>${esc(chart.title || 'Size chart')}</h2><table><thead><tr>${chart.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${chart.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    : '';

  const pairs = (product.pairs || []).map(pid => catalog.products.find(p => p.id === pid)).filter(Boolean).slice(0, 3);
  const pairsHtml = pairs.length
    ? `<h2>Goes with it</h2><table class="shelf"><tr>${pairs.map(p => {
        const v = (p.variants || []).find(x => x.active !== false) || (p.variants || [])[0] || {};
        const pic = (p.images || [])[0] ? `<img src="${esc(img(p.images[0]))}" alt="${esc(p.title)}" loading="lazy">` : '<span class="slot">Design coming</span>';
        return `<td><a href="/product/${esc(p.id)}">${pic}</a><a href="/product/${esc(p.id)}">${esc(p.title)}</a><br><span class="price">${v.price_cents ? money(v.price_cents) : ''}</span></td>`;
      }).join('')}</tr></table>`
    : '';

  const name = config.name || 'Shop';
  const ogSrc = (product.images || [])[0] ? img(product.images[0]) : '/img/lasthuman/share-square-1200.png';
  const ogImage = `<meta property="og:image" content="${esc(/^https?:/.test(ogSrc) ? ogSrc : 'https://lasthuman.shop' + ogSrc)}">\n<meta name="twitter:card" content="summary_large_image">`;
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(product.title)} · ${esc(name)}</title>
<meta name="description" content="${esc((product.description || '').slice(0, 160))}">
<meta property="og:title" content="${esc(product.title)}">
${ogImage}
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/store.css">
</head>
<body>
<header class="head">
  <a class="logo" href="/"><img src="/art/logos/mon-afternoon-lasthuman-c-header.png" alt="LASTHUMAN" width="1120" height="183"></a>
  <nav>[ <a href="/">Home</a> | <a href="/news/">News</a> | <a href="/store">Shop</a> | <a href="/cart/">Cart</a> ]</nav>
</header>
<hr>
<main class="product">
  <div class="pics">${pics}</div>
  <div class="info">
    <h1>${esc(product.title)}</h1>
    <p>${esc(product.description || '')}</p>
    <p class="price" id="price">${first.price_cents ? money(first.price_cents) : ''}</p>
    ${options}
    ${action}
    <p class="fine">Printed to order in the USA. Shipping is added at checkout.</p>
    ${chartHtml}
  </div>
</main>
${pairsHtml}
<hr>
<nav id="topics" class="topics" aria-label="News topics"></nav>
<footer class="foot"><p class="human-made">nothing in our store is made with generative AI. its all clip art, canva, and fb text tools. made by humans.</p><p><a href="/">Back to the shop</a></p><p>&copy; ${esc(name)}</p></footer>
<script>
const sel = document.getElementById('sku');
const btn = document.querySelector('.add');
const prices = ${JSON.stringify(Object.fromEntries(buyable.map(v => [v.sku, v.price_cents])))};
const priceEl = document.getElementById('price');
if (sel && btn) sel.addEventListener('change', () => { btn.dataset.addSku = sel.value; if (priceEl && prices[sel.value]) priceEl.textContent = '$' + (prices[sel.value] / 100).toFixed(2); });
</script>
<script src="/news.js"></script>
<script src="/ransom.js" defer></script>
<script src="/cart.js" defer></script>
</body></html>`;

  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' } });
}
