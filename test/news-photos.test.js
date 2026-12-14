import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, ogImage, addPhotos, feedUrls, bingNewsUrl, newsConfig } from '../lib/news.js';

const bing = `<?xml version="1.0" encoding="utf-8" ?><rss version="2.0" xmlns:News="https://www.bing.com/news/search?q=AI&amp;format=rss"><channel><title>AI deepfake - BingNews</title>
<item><title>Deepfake of mayor used in AI voice scam</title>
<link>http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;aid=&amp;tid=abc&amp;url=https%3a%2f%2fwww.example.com%2fnews%2fdeepfake-mayor&amp;c=1&amp;mkt=en-us</link>
<description>Some article text</description><pubDate>Sat, 13 Dec 2026 18:00:00 GMT</pubDate>
<News:Source>Example Times</News:Source><News:Image>http://www.bing.com/th?id=ONUT.abc&amp;pid=News</News:Image><News:ImageSize>w={0}&amp;h={1}&amp;c=14</News:ImageSize></item>
<item><title>Bad link</title><link>http://www.bing.com/news/apiclick.aspx?url=javascript%3aalert(1)</link><pubDate>Sat, 13 Dec 2026 18:00:00 GMT</pubDate></item>
</channel></rss>`;

test('photos: Bing News items give the real story link, the publisher and the photo', () => {
  const items = parseFeed(bing);
  assert.equal(items.length, 1, 'a javascript: link is dropped');
  assert.equal(items[0].url, 'https://www.example.com/news/deepfake-mayor');
  assert.equal(items[0].source, 'Example Times');
  assert.equal(items[0].image, 'https://www.bing.com/th?id=ONUT.abc&pid=News&w=480&h=270&c=14');
  assert.ok(!('description' in items[0]));
});

test('photos: searches go through Bing News, plain feeds stay as they are', () => {
  const cfg = newsConfig();
  const urls = feedUrls(cfg);
  assert.ok(urls.includes(bingNewsUrl(cfg.searches[0])));
  assert.ok(urls.includes(cfg.feeds[0]));
  assert.ok(!urls.some(u => u.includes('news.google.com')));
});

test('photos: the article photo comes from og:image, made absolute, https only', () => {
  assert.equal(ogImage('<head><meta property="og:image" content="/img/a.jpg"></head>', 'https://pub.example/story'), 'https://pub.example/img/a.jpg');
  assert.equal(ogImage('<meta content="https://cdn.example/b.jpg" name="twitter:image">', 'https://pub.example/'), 'https://cdn.example/b.jpg');
  assert.equal(ogImage('<meta property="og:image" content="http://cdn.example/c.jpg">', 'https://pub.example/'), '');
  assert.equal(ogImage('<meta property="og:image" content="javascript:alert(1)">', 'https://pub.example/'), '');
  assert.equal(ogImage('<p>no meta</p>', 'https://pub.example/'), '');
});

test('photos: missing photos are filled from the article page, never from odd or private hosts', async () => {
  const asked = [];
  const fetchImpl = async url => {
    asked.push(url);
    return new Response(`<meta property="og:image" content="https://cdn.example/${url.split('/').pop()}.jpg">`, { headers: { 'content-type': 'text/html' } });
  };
  const stories = [
    { title: 'a', url: 'https://pub.example/one' },
    { title: 'b', url: 'https://pub.example/two', image: 'https://keep.example/x.jpg' },
    { title: 'c', url: 'https://news.google.com/rss/articles/abc' },
    { title: 'd', url: 'https://127.0.0.1/admin' },
    { title: 'e', url: 'http://pub.example/plain' },
    { title: 'f', url: 'https://localhost/x' },
  ];
  await addPhotos(stories, { fetchImpl });
  assert.deepEqual(asked, ['https://pub.example/one']);
  assert.equal(stories[0].image, 'https://cdn.example/one.jpg');
  assert.equal(stories[1].image, 'https://keep.example/x.jpg');
  assert.equal(stories[2].image, undefined);
});

test('photos: the page shows photos with headlines and keeps the escaping', async () => {
  const { readFileSync } = await import('node:fs');
  const js = readFileSync(new URL('../public/news.js', import.meta.url), 'utf8');
  assert.match(js, /class="thumb">\$\{pic\(s\)\}/);
  assert.match(js, /src="\$\{esc\(s\.image\)\}"/);
  assert.match(js, /s\.image && safe\(s\.image\)/);
});
