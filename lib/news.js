// Real news headlines about AI going wrong, pulled from public RSS and Atom feeds.
// Headlines, source names, dates and the publisher's own picture only. No article text is copied
// and no headline is rewritten. Every item links out to the original story.
import { readFileSync } from 'node:fs';

export function newsConfig() {
  return JSON.parse(readFileSync(new URL('../store/news.json', import.meta.url), 'utf8'));
}

export function googleNewsUrl(query) {
  const q = encodeURIComponent(`${query} when:7d`);
  return `https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`;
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

function picture(item) {
  const m = item.match(/<media:content\b[^>]*>/gi) || [];
  for (const t of m) {
    const url = attr(t, 'media:content', 'url');
    const medium = attr(t, 'media:content', 'medium');
    const type = attr(t, 'media:content', 'type');
    if (url && (!medium || medium === 'image') && (!type || type.startsWith('image'))) return httpsOnly(url);
  }
  const thumb = attr(item, 'media:thumbnail', 'url');
  if (thumb) return httpsOnly(thumb);
  const enc = (item.match(/<enclosure\b[^>]*>/gi) || []).find(t => /type\s*=\s*["']image/i.test(t));
  if (enc) return httpsOnly(attr(enc, 'enclosure', 'url'));
  return '';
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
    // Google News items carry the publisher in <source> and end the headline with " - Publisher".
    let source = decode(tag(it, 'source'));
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
  const searches = [...(cfg.google_news_searches || []), ...(cfg.topics || []).flatMap(t => t.searches || [])];
  return [...new Set(searches)].map(googleNewsUrl).concat(cfg.feeds || []);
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
