import { loadNews } from '../lib/news.js';
import { json } from '../lib/http.js';
import { rateLimit } from '../lib/rate.js';

// The news wall. Vercel's edge keeps each answer for 30 minutes and serves the old one while it
// fetches the feeds again, so the headlines refresh about every half hour without slowing anyone down.
let memo = { at: 0, stories: [] };
const FRESH_MS = 30 * 60 * 1000;

export async function GET(request) {
  const limited = await rateLimit(request, { limit: 300, name: 'news' });
  if (limited) return limited;
  if (Date.now() - memo.at > FRESH_MS || !memo.stories.length) {
    const stories = await loadNews();
    if (stories.length || !memo.stories.length) memo = { at: Date.now(), stories };
  }
  // If every feed failed, ask again in a minute instead of showing an empty wall for half an hour.
  const cache = memo.stories.length ? 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400' : 'public, s-maxage=60';
  return json({ updated: new Date(memo.at).toISOString(), stories: memo.stories }, 200, { 'Cache-Control': cache });
}
