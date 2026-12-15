// Ransom note lettering for the page titles (h1), section headings (h2) and shop shelf names (.ransom):
// square tiles in worn typewriter ink, black, white and newsprint gray only, to match the logo.
// The heading stays real text: a hidden copy is read out and the tiles are only the look.
// The look is picked from the letter and its place, so a heading looks the same on every visit.
(function () {
  // Tiles: [paper, ink, edge]. Black, white and newsprint gray only.
  const TILES = [['#fff', '#000', '#000'], ['#000', '#fff', '#000'], ['#ddd8cc', '#000', '#8a867c'], ['#fff', '#000', '#000'], ['#000', '#ddd8cc', '#000']];
  const TYPE = ['"Special Elite"', '"Courier Prime"', '"Cutive Mono"', '"Special Elite"', '"Courier New"'];
  const SELECT = 'h1, h2, .ransom';
  const textOf = el => { const sr = el.querySelector(':scope > .tw-sr'); return (sr ? sr.textContent : el.textContent).replace(/\s+/g, ' ').trim(); };

  // One shared ink filter: the letter spreads a little, the edges wobble and the inside wears through in specks.
  function inkFilter() {
    if (document.getElementById('lh-ink')) return;
    const box = document.createElement('div');
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    box.innerHTML = '<svg width="0" height="0" focusable="false"><filter id="lh-ink" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">'
      + '<feMorphology in="SourceGraphic" operator="dilate" radius="0.35" result="fat"/>'
      + '<feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="4" result="wob"/>'
      + '<feDisplacementMap in="fat" in2="wob" scale="1.8" xChannelSelector="R" yChannelSelector="G" result="rough"/>'
      + '<feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="11" result="grain"/>'
      + '<feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -5 0 0 0 3.85" result="holes"/>'
      + '<feComposite in="rough" in2="holes" operator="in"/></filter></svg>';
    document.body.appendChild(box);
  }

  function tiles(el, text) {
    inkFilter();
    el.dataset.ransom = text;
    el.removeAttribute('aria-label');
    const sr = document.createElement('span');
    sr.className = 'tw-sr sr';
    sr.textContent = text;
    const look = document.createElement('span');
    look.className = 'tw-row';
    look.setAttribute('aria-hidden', 'true');
    let last = -1;
    text.split(' ').forEach((word, w) => {
      if (w) { const g = document.createElement('span'); g.className = 'tw-gap'; look.appendChild(g); }
      const wd = document.createElement('span');
      wd.className = 'tw-word';
      [...word].forEach((ch, j) => {
        const i = look.textContent.length + j;
        const h = hash(text, i + w);
        let k = h % TILES.length;
        if (k === last || (TILES[k][0] === '#fff' && last >= 0 && TILES[last][0] === '#fff')) k = (k + 1) % TILES.length;
        last = k;
        const [bg, fg, edge] = TILES[k];
        const t = document.createElement('span');
        t.className = 'tw';
        t.style.background = bg;
        t.style.borderColor = edge;
        t.style.transform = `rotate(${((h >>> 12) % 7) - 3}deg)`;
        const ink = document.createElement('span');
        ink.className = 'tw-ink';
        ink.textContent = ch;
        ink.style.color = fg;
        ink.style.fontFamily = TYPE[(h >>> 4) % TYPE.length] + ', "Courier New", Courier, monospace';
        t.appendChild(ink);
        wd.appendChild(t);
      });
      look.appendChild(wd);
    });
    el.textContent = '';
    el.append(sr, look);
  }
  const hash = (s, i) => { let h = 2166136261 ^ i; for (const c of s + i) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  function cut(el) {
    const text = textOf(el);
    if (!text || el.dataset.ransom === text) return;
    tiles(el, text);
  }

  const run = root => {
    if (root.matches && root.matches(SELECT)) cut(root);
    if (root.querySelectorAll) root.querySelectorAll(SELECT).forEach(cut);
  };
  function start() {
    run(document.body);
    // Headings filled in later (topic names, news topics, shop shelves) get cut out too.
    new MutationObserver(list => list.forEach(m => {
      m.addedNodes.forEach(n => { if (n.nodeType === 1) run(n); });
      const t = m.target.nodeType === 1 ? m.target.closest(SELECT) : null;
      if (t && t.dataset.ransom !== textOf(t)) cut(t);
    })).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
