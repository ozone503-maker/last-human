// Draws the news wall from /api/news. Headlines come straight from each publisher's feed,
// unchanged, and every one links to the original story on the publisher's site.
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safe = u => /^https?:\/\//i.test(u || '') ? u : '';
  const day = d => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const link = (s, inner) => `<a href="${esc(safe(s.url))}" target="_blank" rel="noopener noreferrer nofollow">${inner}</a>`;
  const meta = s => `<p class="byline">${esc(s.source)}${s.date ? ' · ' + esc(day(s.date)) : ''}</p>`;
  const pic = s => s.image && safe(s.image) ? link(s, `<img src="${esc(s.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`) : '';

  function story(s, size) {
    return `<article class="story ${size}">${size !== 'small' ? pic(s) : ''}<h3>${link(s, esc(s.title))}</h3>${meta(s)}</article>`;
  }

  window.renderNews = function (el, { count = 0, more = false } = {}) {
    if (!el) return;
    el.innerHTML = '<p class="byline">Loading the bad news...</p>';
    fetch('/api/news').then(r => r.json()).then(d => {
      const list = (d.stories || []).slice(0, count || undefined);
      if (!list.length) { el.innerHTML = '<p class="byline">No headlines came in just now. Check back soon.</p>'; return; }
      const [top, ...rest] = list;
      const big = rest.slice(0, 4), small = rest.slice(4);
      el.innerHTML = story(top, 'top')
        + (big.length ? `<div class="news-big">${big.map(s => story(s, 'big')).join('')}</div>` : '')
        + (small.length ? `<div class="news-small">${small.map(s => story(s, 'small')).join('')}</div>` : '')
        + (more ? '<p class="more-news"><a class="btn" href="/news/">More bad news</a></p>' : '')
        + '<p class="fine">Real headlines from the publishers named, linked to their own stories. We did not write them.</p>';
    }).catch(() => { el.innerHTML = '<p class="byline">The news did not load. Refresh to try again.</p>'; });
  };
})();
