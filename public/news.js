// The news with photos, the topic pages and the topic list. Headlines come straight from each publisher's
// feed, unchanged, and every one links to the original story on the publisher's site.
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safe = u => /^https?:\/\//i.test(u || '') ? u : '';
  const day = d => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const link = (s, inner) => `<a href="${esc(safe(s.url))}" target="_blank" rel="noopener noreferrer nofollow">${inner}</a>`;
  const meta = s => `<span class="byline">${esc(s.source)}${s.date ? ', ' + esc(day(s.date)) : ''}</span>`;
  const pic = s => s.image && safe(s.image) ? link(s, `<img src="${esc(s.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="var t=this.closest('td.thumb');if(t)t.style.display='none';else this.remove()">`) : '';
  const money = c => '$' + (c / 100).toFixed(2).replace(/\.00$/, '');
  const imgSrc = u => /^https?:/.test(u) ? u : '/' + String(u).replace(/^\//, '');
  const SLUG = /^[a-z0-9-]{1,40}$/;

  // Stories with a photo first: the top one big, the rest as rows with the photo on the left.
  // Stories whose photo could not be found go in a plain list at the bottom.
  function list(stories, more) {
    const withPic = stories.filter(s => s.image && safe(s.image));
    const noPic = stories.filter(s => !(s.image && safe(s.image)));
    const [top, ...rest] = withPic.length ? withPic : noPic.splice(0, 1);
    const row = s => `<tr><td class="thumb">${pic(s)}</td><td><h3>${link(s, esc(s.title))}</h3>${meta(s)}</td></tr>`;
    return `<div class="story-top">${pic(top)}<h3>${link(top, esc(top.title))}</h3>${meta(top)}</div>`
      + (rest.length ? `<table class="stories">${rest.map(row).join('')}</table>` : '')
      + (noPic.length ? `<h3>More headlines</h3><ul>${noPic.map(s => `<li>${link(s, esc(s.title))}<br>${meta(s)}</li>`).join('')}</ul>` : '')
      + (more ? '<p class="more-news"><a href="/news/">More news</a></p>' : '')
      + '<p class="fine center">Headlines, photos and links come from the publishers named. We did not write them.</p>';
  }

  function load(el, url, opts = {}) {
    if (!el) return;
    el.innerHTML = '<p class="byline">Loading...</p>';
    return fetch(url).then(r => r.json()).then(d => {
      const stories = (d.stories || []).slice(0, opts.count || undefined);
      el.innerHTML = stories.length ? list(stories, opts.more) : '<p class="byline">No headlines right now. Check back later.</p>';
      return d;
    }).catch(() => { el.innerHTML = '<p class="byline">The news did not load. Refresh to try again.</p>'; });
  }

  window.renderNews = (el, opts) => load(el, '/api/news', opts);

  // A plain bulleted list of the news topics. Topics live in store/news.json.
  window.renderTopicNav = function (el) {
    if (!el) return;
    const here = location.pathname.replace(/\/$/, '');
    fetch('/api/news?topics=1').then(r => r.json()).then(d => {
      const items = [{ slug: '', title: 'All news' }].concat((d.topics || []).filter(t => SLUG.test(t.slug)));
      el.innerHTML = '<h2>News topics</h2><ul>' + items.map(t => {
        const href = t.slug ? `/news/${t.slug}` : '/news/';
        const on = here === href.replace(/\/$/, '');
        return `<li><a href="${href}"${on ? ' aria-current="page"' : ''}>${esc(t.title)}</a></li>`;
      }).join('') + '</ul>';
    }).catch(() => {});
  };

  // A table of gear. Used on the shop page and under the news.
  // "from $X" only when a product's sizes have different prices (flags, t129u); otherwise the first variant's price as before.
  function shelfPrice(p, v) {
    const prices = (p.variants || []).filter(x => x.available !== false && x.price_cents > 0).map(x => x.price_cents);
    const low = prices.length ? Math.min(...prices) : (v.price_cents || 0);
    return prices.length && Math.max(...prices) !== low ? 'from ' + money(low) : money(v.price_cents || 0);
  }
  window.gearTable = function (products) {
    const cell = p => {
      const v = (p.variants || []).find(x => x.available !== false) || (p.variants || [])[0] || {};
      const img = p.images && p.images.length
        ? `<img src="${esc(imgSrc(p.images[0]))}" alt="${esc(p.title)}" loading="lazy">` : '<span class="slot">Design coming</span>';
      return `<td><a href="/product/${esc(p.id)}">${img}</a><a href="/product/${esc(p.id)}">${esc(p.title)}</a><br>`
        + (p.coming_soon ? '<span class="soon">Coming soon</span>' : `<span class="price">${shelfPrice(p, v)}</span>`) + '</td>';
    };
    let rows = '';
    for (let i = 0; i < products.length; i += 2) rows += `<tr>${cell(products[i])}${products[i + 1] ? cell(products[i + 1]) : '<td></td>'}</tr>`;
    return `<table class="shelf">${rows}</table>`;
  };

  // Gear under the news pages.
  window.renderGear = function (el, count = 4) {
    if (!el) return;
    fetch('/api/catalog').then(r => r.json()).then(d => {
      const products = (d.products || []).slice(0, count);
      if (!products.length) return;
      el.innerHTML = `<hr><h2>Shop</h2>${gearTable(products)}<p class="more-news"><a href="/#shop">All gear</a></p>`;
    }).catch(() => {});
  };

  // A topic page: /news/<slug>
  window.renderTopic = function () {
    const slug = location.pathname.replace(/^\/news\/|\/$/g, '');
    const title = document.getElementById('topic-title');
    if (!SLUG.test(slug)) { title.textContent = 'Not found'; return; }
    load(document.getElementById('news'), `/api/news?topic=${slug}`).then(d => {
      if (!d || !d.topic) { title.textContent = 'Not found'; return; }
      title.textContent = d.topic.title;
      document.title = `${d.topic.title} - LASTHUMAN`;
      if (d.topic.action) document.getElementById('act').hidden = false;
    });
  };

  document.addEventListener('DOMContentLoaded', () => {
    renderTopicNav(document.getElementById('topics'));
    renderGear(document.getElementById('gear'));
  });
})();
