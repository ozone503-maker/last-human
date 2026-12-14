// The news wall, the topic pages and the topic nav. Headlines come straight from each publisher's
// feed, unchanged, and every one links to the original story on the publisher's site.
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safe = u => /^https?:\/\//i.test(u || '') ? u : '';
  const day = d => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const link = (s, inner) => `<a href="${esc(safe(s.url))}" target="_blank" rel="noopener noreferrer nofollow">${inner}</a>`;
  const meta = s => `<p class="byline">${esc(s.source)}${s.date ? ' · ' + esc(day(s.date)) : ''}</p>`;
  const pic = s => s.image && safe(s.image) ? link(s, `<img src="${esc(s.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`) : '';
  const money = c => '$' + (c / 100).toFixed(2).replace(/\.00$/, '');
  const imgSrc = u => /^https?:/.test(u) ? u : '/' + String(u).replace(/^\//, '');
  const SLUG = /^[a-z0-9-]{1,40}$/;

  function story(s, size) {
    return `<article class="story ${size}">${size !== 'small' ? pic(s) : ''}<h3>${link(s, esc(s.title))}</h3>${meta(s)}</article>`;
  }
  function wall(list, more) {
    const [top, ...rest] = list;
    const big = rest.slice(0, 4), small = rest.slice(4);
    return story(top, 'top')
      + (big.length ? `<div class="news-big">${big.map(s => story(s, 'big')).join('')}</div>` : '')
      + (small.length ? `<div class="news-small">${small.map(s => story(s, 'small')).join('')}</div>` : '')
      + (more ? '<p class="more-news"><a class="btn" href="/news/">More bad news</a></p>' : '')
      + '<p class="fine">Real headlines from the publishers named, linked to their own stories. We did not write them.</p>';
  }

  function load(el, url, opts = {}) {
    if (!el) return;
    el.innerHTML = '<p class="byline">Loading the bad news...</p>';
    return fetch(url).then(r => r.json()).then(d => {
      const list = (d.stories || []).slice(0, opts.count || undefined);
      el.innerHTML = list.length ? wall(list, opts.more) : '<p class="byline">No headlines came in just now. Check back soon.</p>';
      return d;
    }).catch(() => { el.innerHTML = '<p class="byline">The news did not load. Refresh to try again.</p>'; });
  }

  window.renderNews = (el, opts) => load(el, '/api/news', opts);

  // The topic nav across the top of every page. Topics live in store/news.json.
  window.renderTopicNav = function (el) {
    if (!el) return;
    const here = location.pathname.replace(/\/$/, '');
    fetch('/api/news?topics=1').then(r => r.json()).then(d => {
      const items = [{ slug: '', title: 'ALL THE NEWS' }].concat((d.topics || []).filter(t => SLUG.test(t.slug)));
      el.innerHTML = items.map(t => {
        const href = t.slug ? `/news/${t.slug}` : '/news/';
        const on = here === href.replace(/\/$/, '');
        return `<a href="${href}"${on ? ' class="on" aria-current="page"' : ''}${t.slug === 'act-now' ? ' data-act' : ''}>${esc(t.title)}</a>`;
      }).join('');
    }).catch(() => {});
  };

  // A strip of gear at the bottom of the news pages.
  window.renderGear = function (el, count = 4) {
    if (!el) return;
    fetch('/api/catalog').then(r => r.json()).then(d => {
      const list = (d.products || []).slice(0, count);
      if (!list.length) return;
      el.innerHTML = `<h2>Get the gear</h2><div class="gear-row">${list.map(p => `<a class="gear" href="/product/${esc(p.id)}">
        ${p.images && p.images.length ? `<img src="${esc(imgSrc(p.images[0]))}" alt="" loading="lazy">` : '<span class="slot">Picture coming</span>'}
        <b>${esc(p.title)}</b><span>${p.coming_soon ? 'Coming soon' : money((p.variants[0] || {}).price_cents || 0)}</span></a>`).join('')}</div>
        <p class="more-news"><a class="btn" href="/#shop">All the gear</a></p>`;
    }).catch(() => {});
  };

  // A topic page: /news/<slug>
  window.renderTopic = function () {
    const slug = location.pathname.replace(/^\/news\/|\/$/g, '');
    const title = document.getElementById('topic-title');
    if (!SLUG.test(slug)) { title.textContent = 'NOT FOUND'; return; }
    load(document.getElementById('news'), `/api/news?topic=${slug}`).then(d => {
      if (!d || !d.topic) { title.textContent = 'NOT FOUND'; return; }
      title.textContent = d.topic.title;
      document.title = `${d.topic.title} · LASTHUMAN`;
      if (d.topic.action) document.getElementById('act').hidden = false;
    });
  };

  document.addEventListener('DOMContentLoaded', () => {
    renderTopicNav(document.getElementById('topics'));
    renderGear(document.getElementById('gear'));
  });
})();
