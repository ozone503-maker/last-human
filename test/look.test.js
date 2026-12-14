import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const PAGES = ['public/index.html', 'public/cart/index.html', 'public/confirmation/index.html',
  'public/news/index.html', 'public/news/topic.html', 'api/product.js'];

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

test('look: every page header shows the C logo and page titles get typewriter tiles', () => {
  for (const p of PAGES) assert.match(read(p), /<a class="logo" href="\/"><img src="\/art\/logos\/mon-afternoon-lasthuman-c-header\.png" alt="LASTHUMAN"/, p);
  const js = read('public/ransom.js');
  assert.match(js, /el\.matches\('h1'\)/);
  assert.doesNotMatch(js.match(/const TILES = [^\n]*/)[0], /#ff[ec]|#d40000|#ffef8a/i, 'no yellow or red tiles');
});
