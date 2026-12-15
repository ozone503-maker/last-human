import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const S = 'nothing in our store is made with generative AI. its all clip art, canva, and fb text tools. made by humans.';
const PAGES = ['public/index.html', 'public/store/index.html', 'public/cart/index.html', 'public/confirmation/index.html', 'public/news/index.html', 'public/news/topic.html', 'api/product.js'];

test('LASTHUMAN: Jessie\'s made-by-humans statement is in every footer, exactly as written', () => {
  for (const p of PAGES) {
    const s = read(p);
    const foot = s.slice(s.indexOf('<footer class="foot">'));
    assert.ok(foot.includes(`<p class="human-made">${S}</p>`), p);
  }
});

test('LASTHUMAN: the statement is near the top of the shop, and /store matches the home page', () => {
  const home = read('public/index.html');
  assert.ok(home.includes(`<h2>Shop</h2><p class="human-made shop-note">${S}</p>`));
  const store = read('public/store/index.html').replace('\n<link rel="canonical" href="https://lasthuman.shop/store">', '');
  assert.equal(store, home);
});

test('LASTHUMAN: share image tags on the home, store, cart and confirmation pages', () => {
  for (const p of ['public/index.html', 'public/store/index.html', 'public/cart/index.html', 'public/confirmation/index.html']) {
    assert.match(read(p), /og:image" content="https:\/\/lasthuman\.shop\/img\/lasthuman\/store-share-og-1200x630\.jpg"/, p);
  }
  assert.ok(existsSync(new URL('../public/img/lasthuman/store-share-og-1200x630.jpg', import.meta.url)));
});

test('LASTHUMAN: new line is live, Printify Choice, priced, with mockup photos', () => {
  const cat = JSON.parse(read('store/catalog.json'));
  const line = cat.products.filter(p => p.id.startsWith('lh-'));
  assert.equal(line.length, 73);
  const skus = new Set();
  for (const p of line) {
    assert.ok(!p.coming_soon, p.id);
    assert.equal(p.printify.print_provider_id, 99, p.id);
    assert.ok(p.images.length >= 1, p.id);
    for (const im of p.images) assert.ok(existsSync(new URL('../public/' + im, import.meta.url)), im);
    const prices = new Set(p.variants.map(v => v.price_cents));
    assert.equal(prices.size, 1, p.id);
    const price = [...prices][0];
    const x = p.printify.base_cost_max_cents * 1.25 / 100;
    let n = Math.floor(x) + 0.99; if (n + 1e-9 < x) n += 1;
    assert.equal(price, Math.round(n * 100), p.id);
    for (const v of p.variants) {
      assert.equal(v.active, true, v.sku);
      assert.ok(v.printify_product_id && v.printify_variant_id, v.sku);
      assert.ok(!skus.has(v.sku), 'dup ' + v.sku); skus.add(v.sku);
      if (/tee|hoodie|crewneck|beanie/.test(p.id)) assert.match(v.title, /^(Black|White|Grey|Red)/, v.title);
    }
  }
  for (const d of ['FUCK ROBOTS', 'I only work with humans', 'REAL AUTHOR', 'FUCK AI', "I know that's not your real face", 'REAL ARTIST', 'AI HATER CLUB']) {
    assert.ok(line.some(p => p.slogan === d && p.id.endsWith('-tee')), d);
  }
  const old = cat.products.filter(p => !p.id.startsWith('lh-'));
  assert.equal(old.length, 7);
  assert.ok(old.every(p => p.coming_soon));
});

test('LASTHUMAN: Jessie\'s 5 new slogans and the flags, masks and gaiters are listed', () => {
  const cat = JSON.parse(read('store/catalog.json'));
  const line = cat.products.filter(p => p.id.startsWith('lh-'));
  for (const d of ['MY ART HAS TEN FINGERS', 'PRESS 0 FOR A REAL PERSON', 'STOP FEEDING THE MACHINE', 'NO DATA CENTER IN MY BACKYARD', "THE LAST HUMAN YOU'LL TALK TO TODAY"]) {
    const tee = line.find(p => p.slogan === d && p.id.endsWith('-tee'));
    assert.ok(tee, d);
    assert.match(tee.slogan_source, /approved/, d);
  }
  for (const kind of ['flag', 'mask', 'gaiter']) {
    assert.equal(line.filter(p => p.id.endsWith('-' + kind)).length, 3, kind);
  }
  const shelves = read('public/index.html');
  assert.ok(shelves.includes("'Flags'") && shelves.includes("'Masks & Gaiters'"));
});
