import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const PAGES = ['public/index.html', 'public/cart/index.html', 'public/confirmation/index.html',
  'public/news/index.html', 'public/news/topic.html', 'public/store/index.html', 'api/product.js'];

test('look: every page has the plain header and none of the old slogan strip', () => {
  for (const p of PAGES) {
    const s = read(p);
    assert.doesNotMatch(s, /class="strip"|Robots keep out/i, p);
    assert.match(s, /<a href="\/news\/">News<\/a>/, p);
    assert.match(s, /id="topics"/, p);
    assert.match(s, /<script src="\/ransom\.js" defer><\/script>/, p);
    assert.doesNotMatch(s, /logo\.png/, p);
  }
});

test('look: topics are a plain bulleted list and the config has no slogans left', () => {
  assert.match(read('public/news.js'), /<li><a href="\$\{href\}"/);
  const page = JSON.parse(read('store/config.json')).page;
  for (const k of ['headline', 'intro', 'manifesto']) assert.equal(page[k], undefined, k);
  assert.ok(Array.isArray(page.words));
});

test('look: every page header shows the C logo and headings get typewriter tiles, no yellow or red anywhere', () => {
  for (const p of PAGES) assert.match(read(p), /<a class="logo" href="\/"><img src="\/art\/logos\/mon-afternoon-lasthuman-c-header\.png" alt="LASTHUMAN"/, p);
  const js = read('public/ransom.js');
  assert.match(js, /const SELECT = 'h1, h2, \.ransom'/);
  for (const f of ['public/ransom.js', 'public/store.css']) assert.doesNotMatch(read(f), /#ff[0-9a-f]{2}00|#ffff99|#ffef8a|#cc0000|#d40000|\bred\b|\byellow\b/i, f);
  for (const p of JSON.parse(read('store/catalog.json')).products) for (const i of p.images || []) assert.doesNotMatch(i, /^\/?art\/(skull-fist|fuck-ai|i-hate-ai)\.png$/, p.id);
});

test('look: the home page opens with real apparel photos, then spreads the gear between his words and puts the news lower', () => {
  const home = read('public/index.html');
  const at = id => home.indexOf(`id="${id}"`);
  for (const id of ['featured', 'line-1', 'merch-1', 'line-2', 'merch-2', 'line-3', 'news', 'merch-3']) assert.ok(at(id) > 0, id);
  assert.ok(at('featured') < at('line-1') && at('line-1') < at('merch-1') && at('merch-1') < at('line-2') && at('line-2') < at('merch-2')
    && at('merch-2') < at('line-3') && at('line-3') < at('news') && at('news') < at('merch-3'));
  assert.doesNotMatch(home, /id="shop"|SHELVES|id="shelves"/, 'the full shop lives on /store only (Jessie, Dec 15)');
  assert.match(read('public/store/index.html'), /<section id="shop">/);
  assert.match(home, /<p>\$\{esc\(l\)\}<\/p>/);
  const { products } = JSON.parse(read('store/catalog.json'));
  assert.equal(products.filter(x => x.coming_soon).length, 0, 'no coming-soon slots (Jessie, Dec 15)');
  const featured = JSON.parse(read('store/config.json')).page.featured;
  assert.equal(featured.length, 4, 'four picks at the top');
  const APPAREL = ['Tees', 'Hoodies', 'Crewnecks', 'Beanies & Caps', 'Masks & Gaiters'];
  assert.equal(new Set(featured.map(f => products.find(x => x.id === f.id).category)).size, 4, 'an assortment, one of each kind (Jessie, Dec 15)');
  for (const f of featured) {
    const p = products.find(x => x.id === f.id);
    assert.ok(p, f.id);
    assert.ok(APPAREL.includes(p.category), f.id);
    const img = f.image || p.images[0];
    assert.ok(p.images.includes(img), f.id);
    readFileSync(new URL('../public/' + img, import.meta.url));
  }
});
