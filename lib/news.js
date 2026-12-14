// Real news headlines about AI going wrong, pulled from public RSS and Atom feeds.
// Headlines, source names, dates and the story's own photo only. No article text is copied
// and no headline is rewritten. Every item links out to the original story.
import { readFileSync } from 'node:fs';

export function newsConfig() {
  return JSON.parse(readFileSync(new URL('../store/news.json', import.meta.url), 'utf8'));
}

export function googleNewsUrl(query) {
  const q = encodeURIComponent(`${query} when:7d`);
  return `https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`;
}

// Bing News search feeds carry each story's photo and the real link to the publisher, so searches go there.
export function bingNewsUrl(query) {
  return `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&setlang=en-US&cc=US`;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function decode(s) {
  return String(s ?? '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') {
        const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
      }
      return ENT[e.toLowerCase()] ?? m;
    })
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1] : '';
};
const attr = (xml, name, a) => {
  const m = xml.match(new RegExp(`<${name}\\b[^>]*\\b${a}\\s*=\\s*["']([^"']+)["']`, 'i'));
  return m ? decode(m[1]) : '';
};
const safeUrl = u => {
  try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : ''; } catch { return ''; }
};
const httpsOnly = u => { const x = safeUrl(u); return x.startsWith('https:') ? x : ''; };
// "Artificial intelligence (AI) | The Guardian" -> "The Guardian", "AI | The Verge" -> "The Verge".
const GENERIC = /^(ai|a\.i\.|artificial intelligence.*|technology.*|tech|all content|news|latest.*|feed)$/i;
export const publisherName = t => String(t || '').split(/\s+[|\u2013\u2014-]\s+/).map(x => x.trim()).filter(x => x && !GENERIC.test(x)).pop() || '';
const hostName = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

// Bing links go through bing.com/news/apiclick.aspx with the real story in ?url=.
function unwrap(u) {
  try {
    const x = new URL(u);
    if (/(^|\.)bing\.com$/i.test(x.hostname) && /apiclick/i.test(x.pathname)) return safeUrl(x.searchParams.get('url') || '');
  } catch { return ''; }
  return u;
}
const upgrade = u => String(u || '').replace(/^http:\/\/(www\.)?bing\.com\//i, 'https://www.bing.com/');

function picture(item) {
  let best = '', bestW = -1;
  for (const t of item.match(/<media:content\b[^>]*>/gi) || []) {
    const url = attr(t, 'media:content', 'url');
    const medium = attr(t, 'media:content', 'medium');
    const type = attr(t, 'media:content', 'type');
    const w = parseInt(attr(t, 'media:content', 'width'), 10) || 0;
    if (url && (!medium || medium === 'image') && (!type || type.startsWith('image')) && httpsOnly(url) && w > bestW) { best = httpsOnly(url); bestW = w; }
  }
  if (best) return best;
  const thumb = attr(item, 'media:thumbnail', 'url');
  if (thumb && httpsOnly(thumb)) return httpsOnly(thumb);
  const enc = (item.match(/<enclosure\b[^>]*>/gi) || []).find(t => /type\s*=\s*["']image/i.test(t));
  if (enc && httpsOnly(attr(enc, 'enclosure', 'url'))) return httpsOnly(attr(enc, 'enclosure', 'url'));
  // Bing News: <News:Image>http://www.bing.com/th?id=...&pid=News</News:Image>, sized with w, h and c=14 (smart crop).
  const bing = decode(tag(item, 'News:Image'));
  if (bing) { const u = httpsOnly(upgrade(bing)); if (u) return u + (u.includes('?') ? '&' : '?') + 'w=480&h=270&c=14'; }
  // Atom and some RSS feeds put the photo as the first <img> inside the content.
  const body = tag(item, 'content') || tag(item, 'content:encoded') || tag(item, 'description');
  const html = body.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const img = html.match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i);
  return img ? httpsOnly(img[1]) : '';
}

// Parse an RSS 2.0 or Atom feed into { title, url, source, date, image }.
export function parseFeed(xml, feedUrl = '') {
  const out = [];
  const channelTitle = decode(tag(xml.replace(/<(item|entry)\b[\s\S]*$/i, ''), 'title'));
  const isAtom = /<feed\b/i.test(xml) && !/<rss\b/i.test(xml);
  const items = xml.match(isAtom ? /<entry\b[\s\S]*?<\/entry>/gi : /<item\b[\s\S]*?<\/item>/gi) || [];
  for (const it of items) {
    let title = decode(tag(it, 'title'));
    let url = '';
    if (isAtom) {
      const links = it.match(/<link\b[^>]*>/gi) || [];
      const alt = links.find(l => !/rel\s*=/i.test(l) || /rel\s*=\s*["']alternate["']/i.test(l)) || links[0] || '';
      url = safeUrl(attr(alt, 'link', 'href'));
    } else {
      url = safeUrl(decode(tag(it, 'link')) || attr(it, 'guid', 'isPermaLink') && decode(tag(it, 'guid')));
    }
    url = unwrap(url);
    // Google News items carry the publisher in <source> and end the headline with " - Publisher".
    let source = decode(tag(it, 'source')) || decode(tag(it, 'News:Source'));
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3)).trim();
    if (!source) source = publisherName(channelTitle) || hostName(url || feedUrl);
    const when = decode(tag(it, 'pubDate') || tag(it, 'published') || tag(it, 'updated') || tag(it, 'dc:date'));
    const t = Date.parse(when);
    if (!title || !url) continue;
    out.push({ title, url, source, date: Number.isFinite(t) ? new Date(t).toISOString() : null, image: picture(it) });
  }
  return out;
}

const hasWord = (text, words) => words.some(w => {
  const k = w.toLowerCase();
  if (/^[a-z]+$/.test(k) && k.length <= 4) return new RegExp(`\\b${k}\\b`).test(text);
  return text.includes(k);
});

// Keep stories that are about AI and about something going wrong. Drop sales pitches.
export function keep(item, cfg) {
  const text = ` ${item.title.toLowerCase()} `;
  if (hasWord(text, cfg.block_words || [])) return false;
  return hasWord(text, cfg.ai_words || []) && hasWord(text, cfg.fear_words || []);
}

// A topic page keeps stories about AI that also hit one of that topic's words.
export function keepForTopic(item, cfg, topic) {
  const text = ` ${item.title.toLowerCase()} `;
  if (hasWord(text, cfg.block_words || [])) return false;
  return hasWord(text, cfg.ai_words || []) && hasWord(text, topic.words || []);
}

export function topicList(cfg = newsConfig()) {
  return (cfg.topics || []).map(t => ({ slug: t.slug, title: t.title }));
}
export function findTopic(cfg, slug) {
  const t = (cfg.topics || []).find(x => x.slug === slug);
  if (!t) return null;
  const base = t.from ? (cfg.topics || []).find(x => x.slug === t.from) : t;
  return { ...base, slug: t.slug, title: t.title, action: !!t.action, from: t.from };
}

const key = t => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 80);

export function pickStories(lists, cfg, now = Date.now(), { filter = i => keep(i, cfg), limit = cfg.limit || 60 } = {}) {
  const maxAge = (cfg.max_age_days || 14) * 86400000;
  const seen = new Set();
  const all = lists.flat().filter(i => i.date && now - Date.parse(i.date) < maxAge && Date.parse(i.date) <= now + 3600000 && filter(i));
  all.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const out = [];
  for (const i of all) {
    const k = key(i.title);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(i);
    if (out.length >= limit) break;
  }
  return out;
}

export async function fetchFeed(url, { fetchImpl = fetch, timeoutMs = 6000 } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetchImpl(url, { signal: ctl.signal, headers: { 'User-Agent': 'lasthuman-news/1.0 (+https://lasthuman.shop/news/)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' } });
    if (!r.ok) return [];
    const xml = await r.text();
    return parseFeed(xml.slice(0, 2_000_000), url);
  } catch { return []; } finally { clearTimeout(timer); }
}

export function feedUrls(cfg) {
  const searches = [...(cfg.searches || cfg.google_news_searches || []), ...(cfg.topics || []).flatMap(t => t.searches || [])];
  const engine = cfg.search_engine === 'google' ? googleNewsUrl : bingNewsUrl;
  return [...new Set(searches)].map(engine).concat(cfg.feeds || []);
}

// A story with no photo in its feed gets the photo the publisher set for the article page (og:image).
const ogCache = new Map();
const fetchable = u => {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && x.hostname.includes('.') && !/^[\d.]+$|^\[|(^|\.)(localhost|internal|local)$/i.test(x.hostname)
      && !/(^|\.)news\.google\.com$/i.test(x.hostname);
  } catch { return false; }
};
export function ogImage(html, pageUrl) {
  const head = String(html).slice(0, 400_000);
  const metas = head.match(/<meta\b[^>]*>/gi) || [];
  for (const name of ['og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src']) {
    const m = metas.find(t => new RegExp(`(?:property|name)\\s*=\\s*["']${name.replace(/[.:]/g, c => '\\' + c)}["']`, 'i').test(t));
    const c = m && m.match(/\bcontent\s*=\s*["']([^"']+)["']/i);
    if (c) { try { const u = httpsOnly(new URL(decode(c[1]), pageUrl).href); if (u) return u; } catch {} }
  }
  return '';
}
export async function fetchOgImage(url, { fetchImpl = fetch, timeoutMs = 4000 } = {}) {
  if (!fetchable(url)) return '';
  if (ogCache.has(url)) return ogCache.get(url);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let img = '';
  try {
    const r = await fetchImpl(url, { signal: ctl.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; lasthuman-news/1.0; +https://lasthuman.shop/news/)', Accept: 'text/html' } });
    if (r.ok && /html/i.test(r.headers.get('content-type') || 'text/html')) img = ogImage((await r.text()).slice(0, 400_000), r.url || url);
  } catch { img = ''; } finally { clearTimeout(timer); }
  if (ogCache.size > 2000) ogCache.clear();
  ogCache.set(url, img);
  return img;
}
// Fill in missing photos, a few pages at a time, within a time budget so the page never hangs.
export async function addPhotos(stories, { fetchImpl, budgetMs = 7000, max = 60 } = {}) {
  const todo = stories.filter(s => !s.image && fetchable(s.url)).slice(0, max);
  const stop = Date.now() + budgetMs;
  let i = 0;
  const worker = async () => {
    while (i < todo.length && Date.now() < stop) {
      const s = todo[i++];
      const img = await fetchOgImage(s.url, { fetchImpl, timeoutMs: Math.max(500, Math.min(4000, stop - Date.now())) });
      if (img) s.image = img;
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return stories;
}

// Every feed, fetched once. A feed that fails just gives nothing.
export async function loadAll({ fetchImpl } = {}) {
  const cfg = newsConfig();
  const lists = await Promise.all(feedUrls(cfg).map(u => fetchFeed(u, { fetchImpl })));
  return { cfg, lists };
}

export function storiesFor({ cfg, lists }, slug, now = Date.now()) {
  if (!slug) return pickStories(lists, cfg, now);
  const topic = findTopic(cfg, slug);
  if (!topic) return null;
  return pickStories(lists, cfg, now, { filter: i => keepForTopic(i, cfg, topic), limit: cfg.topic_limit || 40 });
}

export async function loadNews({ fetchImpl, now, topic } = {}) {
  return storiesFor(await loadAll({ fetchImpl }), topic, now);
}
