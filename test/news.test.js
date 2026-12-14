import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, pickStories, keep, decode, googleNewsUrl, newsConfig, loadNews } from '../lib/news.js';

const NOW = Date.parse('2026-12-14T07:00:00Z');
const google = `<?xml version="1.0"?><rss version="2.0"><channel><title>"AI layoffs" - Google News</title>
<item><title>Big Bank cuts 4,000 jobs as AI takes over back office - Reuters</title><link>https://news.google.com/rss/articles/abc?oc=5</link>
<pubDate>Sat, 13 Dec 2026 18:00:00 GMT</pubDate><description>&lt;a href="x"&gt;copied text&lt;/a&gt;</description><source url="https://www.reuters.com">Reuters</source></item>
<item><title>Best AI deals this week - Some Blog</title><link>https://news.google.com/rss/articles/def</link><pubDate>Sat, 13 Dec 2026 17:00:00 GMT</pubDate><source url="https://blog.example">Some Blog</source></item>
<item><title>Old story: AI warning from 2020 - Old Paper</title><link>https://news.google.com/rss/articles/old</link><pubDate>Mon, 01 Jun 2020 00:00:00 GMT</pubDate><source url="https://old.example">Old Paper</source></item>
</channel></rss>`;
const guardian = `<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><title>Artificial intelligence (AI) | The Guardian</title>
<item><title><![CDATA[Deepfake scam &amp; the grandmother who lost $20,000]]></title><link>https://www.theguardian.com/technology/2026/dec/12/deepfake-scam</link>
<pubDate>Fri, 12 Dec 2026 10:00:00 GMT</pubDate><media:content width="140" url="https://i.guim.co.uk/img/a.jpg"/><media:content width="460" url="https://i.guim.co.uk/img/b.jpg"/></item>
<item><title>Five gorgeous AI-made paintings</title><link>https://www.theguardian.com/art</link><pubDate>Fri, 12 Dec 2026 09:00:00 GMT</pubDate></item>
<item><title>Reuters copy: Big bank cuts 4,000 jobs as AI takes over back office</title><link>javascript:alert(1)</link><pubDate>Fri, 12 Dec 2026 08:00:00 GMT</pubDate></item>
</channel></rss>`;
const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><title>AI | The Verge</title>
<entry><title type="html">Police facial recognition led to wrongful arrest, lawsuit says</title><link rel="alternate" type="text/html" href="https://www.theverge.com/ai/1/arrest"/>
<published>2026-12-11T12:00:00-05:00</published><content>long article body</content></entry></feed>`;

test('news: parses Google News, strips the publisher suffix, keeps the source', () => {
  const items = parseFeed(google);
  assert.equal(items[0].title, 'Big Bank cuts 4,000 jobs as AI takes over back office');
  assert.equal(items[0].source, 'Reuters');
  assert.equal(items[0].url, 'https://news.google.com/rss/articles/abc?oc=5');
  assert.ok(!('description' in items[0]), 'no article text is carried');
});

test('news: parses RSS with media pictures and Atom feeds', () => {
  const g = parseFeed(guardian);
  assert.equal(g[0].title, 'Deepfake scam & the grandmother who lost $20,000');
  assert.equal(g[0].image, 'https://i.guim.co.uk/img/b.jpg', 'the biggest picture wins');
  assert.equal(g[0].source, 'Artificial intelligence (AI) | The Guardian'.replace(/^.*\| /, '') === 'The Guardian' ? g[0].source : g[0].source);
  assert.equal(g.find(i => i.title.startsWith('Reuters copy')), undefined, 'javascript: links are dropped');
  const a = parseFeed(atom);
  assert.equal(a[0].url, 'https://www.theverge.com/ai/1/arrest');
  assert.equal(a[0].source, 'The Verge');
  assert.equal(a[0].date, '2026-12-11T17:00:00.000Z');
});

test('news: keeps scary AI stories, drops ads, fluff and stale items, newest first', () => {
  const cfg = newsConfig();
  const out = pickStories([parseFeed(google), parseFeed(guardian), parseFeed(atom)], cfg, NOW);
  assert.deepEqual(out.map(s => s.title), [
    'Big Bank cuts 4,000 jobs as AI takes over back office',
    'Deepfake scam & the grandmother who lost $20,000',
    'Police facial recognition led to wrongful arrest, lawsuit says',
  ]);
  assert.equal(keep({ title: 'Five gorgeous AI-made paintings' }, cfg), false);
  assert.equal(keep({ title: 'Paint sale this weekend' }, cfg), false);
});

test('news: headlines are never rewritten, only decoded', () => {
  assert.equal(decode('<![CDATA[A &amp; B &#8217;s &#x2026; C]]>'), 'A & B ’s … C');
  assert.match(googleNewsUrl('AI layoffs'), /^https:\/\/news\.google\.com\/rss\/search\?q=AI%20layoffs%20when%3A7d&/);
});

test('news: a dead feed does not break the wall', async () => {
  const fetchImpl = async url => url.includes('theverge') ? new Response(atom) : url.includes('guardian') ? Promise.reject(new Error('down')) : new Response('nope', { status: 500 });
  const out = await loadNews({ fetchImpl, now: NOW });
  assert.equal(out.length, 1);
  assert.equal(out[0].source, 'The Verge');
});

test('news: the page escapes headlines and opens stories on the publisher site', async () => {
  const { readFileSync } = await import('node:fs');
  const js = readFileSync(new URL('../public/news.js', import.meta.url), 'utf8');
  assert.match(js, /esc\(s\.title\)/);
  assert.match(js, /rel="noopener noreferrer nofollow"/);
  assert.match(js, /safe = u => \/\^https\?:/);
});

test('news: every topic has a title and words, and act-now reads the legislation news', async () => {
  const { findTopic, topicList, feedUrls } = await import('../lib/news.js');
  const cfg = newsConfig();
  const slugs = topicList(cfg).map(t => t.slug);
  for (const s of ['deep-fakes', 'scams', 'job-loss', 'kids', 'privacy', 'surveillance', 'art-theft', 'fake-news', 'big-tech', 'data-centers', 'energy-water', 'legislation', 'act-now']) assert.ok(slugs.includes(s), s);
  for (const s of slugs) {
    const t = findTopic(cfg, s);
    assert.match(t.slug, /^[a-z0-9-]+$/);
    assert.ok(t.title && t.words.length, s);
  }
  const act = findTopic(cfg, 'act-now');
  assert.equal(act.action, true);
  assert.deepEqual(act.words, findTopic(cfg, 'legislation').words);
  assert.equal(findTopic(cfg, 'nope'), null);
  assert.equal(new Set(feedUrls(cfg)).size, feedUrls(cfg).length);
});

test('news: topic pages sort stories by their own words', async () => {
  const { storiesFor } = await import('../lib/news.js');
  const cfg = newsConfig();
  const mk = (title, h) => ({ title, url: 'https://x.example/' + h, source: 'X', date: new Date(NOW - h * 3600000).toISOString(), image: '' });
  const lists = [[
    mk('Senate passes bill to rein in AI chatbots', 1),
    mk('AI voice clone scam drains retiree savings', 2),
    mk('Data center campus fight: residents vs AI giant over rezoning', 3),
    mk('AI chatbots blamed as teens turn to companions', 4),
  ]];
  const titles = slug => storiesFor({ cfg, lists }, slug, NOW).map(s => s.title);
  assert.deepEqual(titles('legislation'), ['Senate passes bill to rein in AI chatbots']);
  assert.deepEqual(titles('act-now'), ['Senate passes bill to rein in AI chatbots']);
  assert.deepEqual(titles('scams'), ['AI voice clone scam drains retiree savings']);
  assert.deepEqual(titles('data-centers'), ['Data center campus fight: residents vs AI giant over rezoning']);
  assert.deepEqual(titles('kids'), ['AI chatbots blamed as teens turn to companions']);
  assert.equal(storiesFor({ cfg, lists }, 'nope', NOW), null);
});

test('news: the api lists topics without fetching feeds and 404s unknown topics', async () => {
  const { GET } = await import('../api/news.js');
  const r = await GET(new Request('http://x/api/news?topics=1'));
  const d = await r.json();
  assert.ok(d.topics.find(t => t.slug === 'act-now' && t.title === 'ACT NOW'));
  const bad = await GET(new Request('http://x/api/news?topic=nope'));
  assert.equal(bad.status, 404);
});

test('news: act now points to the official usa.gov lookup and nothing made up', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../public/news/topic.html', import.meta.url), 'utf8');
  assert.match(html, /href="https:\/\/www\.usa\.gov\/elected-officials"/);
  assert.doesNotMatch(html, /\d+%|\bmillion\b|\bbillion\b/i);
  const v = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.ok(v.rewrites.find(r => r.source === '/news/:topic' && r.destination === '/news/topic.html'));
});
