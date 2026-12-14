import { loadAll, storiesFor, addPhotos, findTopic, topicList, newsConfig } from '../lib/news.js';
import { json } from '../lib/http.js';
import { rateLimit } from '../lib/rate.js';

// The news wall and the topic pages. Vercel's edge keeps each answer for 30 minutes and serves the old
// one while it fetches the feeds again, so the headlines refresh about every half hour.
//   /api/news              the main wall
//   /api/news?topic=slug   one topic page (see "topics" in store/news.json)
//   /api/news?topics=1     just the list of topics, for the nav
let memo = { at: 0, data: null };
const FRESH_MS = 30 * 60 * 1000;

export async function GET(request) {
  const limited = await rateLimit(request, { limit: 300, name: 'news' });
  if (limited) return limited;
  const q = new URL(request.url).searchParams;
  const cfg = newsConfig();
  if (q.get('topics')) return json({ topics: topicList(cfg) }, 200, { 'Cache-Control': 'public, max-age=300, s-maxage=3600' });
  const slug = q.get('topic') || '';
  const topic = slug ? findTopic(cfg, slug) : null;
  if (slug && !topic) return json({ error: 'No such topic' }, 404);

  const empty = !memo.data || !memo.data.lists.some(l => l.length);
  if (empty || Date.now() - memo.at > FRESH_MS) {
    const data = await loadAll();
    if (data.lists.some(l => l.length) || empty) memo = { at: Date.now(), data };
  }
  // Stories whose feed had no photo get the article's own photo from its page (cached, time-boxed).
  const stories = await addPhotos(storiesFor(memo.data, slug));
  // If every feed failed, ask again in a minute instead of showing an empty page for half an hour.
  const cache = stories.length ? 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400' : 'public, s-maxage=60';
  return json({
    updated: new Date(memo.at).toISOString(),
    topic: topic ? { slug: topic.slug, title: topic.title, action: topic.action } : null,
    stories,
  }, 200, { 'Cache-Control': cache });
}
