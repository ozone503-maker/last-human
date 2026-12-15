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

test('LASTHUMAN: the statement is near the top of the shop on /store; the home page is not the shop (Jessie, Dec 15)', () => {
  const store = read('public/store/index.html');
  assert.ok(store.includes(`<h2>Shop</h2><p class="human-made shop-note">${S}</p>`));
  const home = read('public/index.html');
  assert.doesNotMatch(home, /id="shop"|SHELVES|id="shelves"/);
  assert.match(home, /href="\/store"/);
});

test('LASTHUMAN: share image tags on the home, store, cart and confirmation pages', () => {
  for (const p of ['public/index.html', 'public/store/index.html', 'public/cart/index.html', 'public/confirmation/index.html', 'public/news/index.html', 'public/news/topic.html']) {
    const s = read(p);
    assert.match(s, /og:image" content="https:\/\/lasthuman\.shop\/img\/lasthuman\/share-square-1200\.png"/, p);
    assert.match(s, /og:image:width" content="1200">\n<meta property="og:image:height" content="1200">/, p);
    assert.match(s, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png">/, p);
  }
  assert.match(read('api/product.js'), /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png">/);
  assert.ok(existsSync(new URL('../public/img/lasthuman/share-square-1200.png', import.meta.url)));
  assert.ok(existsSync(new URL('../public/apple-touch-icon.png', import.meta.url)));
});

test('LASTHUMAN: new line is live, Printify Choice, priced, with mockup photos', () => {
  const cat = JSON.parse(read('store/catalog.json'));
  const line = cat.products.filter(p => p.id.startsWith('lh-'));
  assert.equal(line.length, 85);
  const skus = new Set();
  for (const p of line) {
    assert.ok(!p.coming_soon, p.id);
    assert.equal(p.printify.print_provider_id, 99, p.id);
    assert.ok(p.images.length >= 1, p.id);
    for (const im of p.images) assert.ok(existsSync(new URL('../public/' + im, import.meta.url)), im);
    const prices = new Set(p.variants.map(v => v.price_cents));
    if (!p.id.endsWith('-flag')) assert.equal(prices.size, 1, p.id); // flags are priced per size (t129u), checked below
    const price = [...prices][0];
    const x = p.printify.base_cost_max_cents * 1.25 / 100;
    let n = Math.floor(x) + 0.99; if (n + 1e-9 < x) n += 1;
    if (!p.id.endsWith('-flag')) assert.equal(price, Math.round(n * 100), p.id);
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
  assert.equal(old.length, 0, 'the 7 old coming-soon slots are gone (Jessie, Dec 15)');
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
  const shelves = read('public/store/index.html');
  assert.ok(shelves.includes("'Flags'") && shelves.includes("'Masks & Gaiters'"));
});

const upTo99 = cents => { const x = cents * 1.25 / 100; let n = Math.floor(x) + 0.99; if (n + 1e-9 < x) n += 1; return Math.round(n * 100); };

test('LASTHUMAN: each flag size is priced on its own size cost x 1.25, rounded up to .99 (t129u)', () => {
  const cat = JSON.parse(read('store/catalog.json'));
  const flags = cat.products.filter(p => p.id.startsWith('lh-') && p.id.endsWith('-flag'));
  assert.equal(flags.length, 3);
  for (const f of flags) {
    const costs = f.printify.base_cost_by_variant_cents;
    assert.deepEqual(f.variants.map(v => costs[v.sku]), [1485, 1967, 3238], f.id);
    assert.deepEqual(f.variants.map(v => v.price_cents), [1899, 2499, 4099], f.id);
    for (const v of f.variants) assert.equal(v.price_cents, upTo99(costs[v.sku]), v.sku);
  }
  const shelf = read('public/news.js');
  assert.ok(shelf.includes("'from ' + money(low)"), 'shelf shows from-price when sizes differ');
  const page = read('api/product.js');
  assert.ok(page.includes('id="price"') && page.includes('priceEl.textContent'), 'product page price follows the chosen size');
});

test('LASTHUMAN: checkout charges the chosen flag size price', async () => {
  // Load the LASTHUMAN store in a fresh process (npm test points STORE_DIR at the Fruity Puppy fixture).
  const { execFileSync } = await import('node:child_process');
  const script = `
    process.env.STRIPE_SECRET_KEY = 'sk_test_local_only';
    const { POST: checkout } = await import(${JSON.stringify(new URL('../api/checkout.js', import.meta.url).href)});
    const { GET: product } = await import(${JSON.stringify(new URL('../api/product.js', import.meta.url).href)});
    const out = {};
    for (const sku of ['LH-FUCKAI-FLAG-18X12', 'LH-FUCKROBOTS-FLAG-36X24', 'LH-AIHATERCLUB-FLAG-60X36']) {
      const cap = [];
      const mock = async (u, i) => { cap.push(i); return new Response(JSON.stringify({ id: 'cs_test_x', url: 'https://checkout.stripe.com/x' }), { status: 200 }); };
      await checkout(new Request('https://lasthuman.shop/api/checkout', { method: 'POST', body: JSON.stringify({ items: [{ sku, quantity: 1 }] }) }), { fetchImpl: mock, printifyFetchImpl: mock });
      const c = cap.find(i => i && typeof i.body === 'string' && i.body.includes('line_items'));
      out[sku] = c ? new URLSearchParams(c.body).get('line_items[0][price_data][unit_amount]') : null;
    }
    out.page = await (await product(new Request('https://lasthuman.shop/api/product?id=lh-fuck-ai-flag'))).text();
    console.log('RESULT' + JSON.stringify(out));
  `;
  const env = { ...process.env }; delete env.STORE_DIR; delete env.NODE_TEST_CONTEXT;
  const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', script], { env, encoding: 'utf8' });
  const out = JSON.parse(stdout.split('\n').find(l => l.startsWith('RESULT')).slice(6));
  assert.equal(out['LH-FUCKAI-FLAG-18X12'], '1899');
  assert.equal(out['LH-FUCKROBOTS-FLAG-36X24'], '2499');
  assert.equal(out['LH-AIHATERCLUB-FLAG-60X36'], '4099');
  assert.ok(out.page.includes('<p class="price" id="price">$18.99</p>'));
  assert.ok(out.page.includes('"LH-FUCKAI-FLAG-36X24":2499'));
});

test('LASTHUMAN: bumper stickers for the 12 approved slogans only, Printify Choice, priced from max base cost (t130u)', () => {
  const cat = JSON.parse(read('store/catalog.json'));
  const bumpers = cat.products.filter(p => p.id.startsWith('lh-') && p.id.endsWith('-bumper'));
  assert.equal(bumpers.length, 12);
  const approved = ['FUCK AI', 'FUCK ROBOTS', 'AI HATER CLUB', 'I only work with humans', 'REAL ARTIST', 'REAL AUTHOR', "I know that's not your real face", 'MY ART HAS TEN FINGERS', 'PRESS 0 FOR A REAL PERSON', 'STOP FEEDING THE MACHINE', 'NO DATA CENTER IN MY BACKYARD', "THE LAST HUMAN YOU'LL TALK TO TODAY"];
  assert.deepEqual(bumpers.map(p => p.slogan).sort(), [...approved].sort());
  for (const b of bumpers) {
    assert.equal(b.category, 'Bumper Stickers', b.id);
    assert.match(b.slogan_source, /approved/, b.id);
    assert.equal(b.printify.print_provider_id, 99, b.id);
    assert.equal(b.printify.blueprint_id, 598, b.id);
    assert.deepEqual(b.variants.map(v => v.printify_variant_id), [71929, 71930, 71931], b.id);
    for (const v of b.variants) assert.equal(v.price_cents, upTo99(b.printify.base_cost_max_cents), v.sku);
    for (const im of b.images) assert.ok(existsSync(new URL('../public/' + im, import.meta.url)), im);
    for (const a of b.art.files) assert.ok(existsSync(new URL('../' + a, import.meta.url)), a);
  }
  for (const d of ['NO MASTERS NO ALGORITHMS', '100% human made 0% prompted', "DON'T COMPLY WITH THE ROBOTS", 'Made by my own two hands']) {
    assert.ok(!bumpers.some(p => p.slogan === d), d + ' is still pending approval');
  }
  const home = read('public/store/index.html');
  assert.ok(home.indexOf("'Stickers & Pins', 'Bumper Stickers'") > 0, 'Bumper Stickers shelf sits right after Stickers & Pins');
});
