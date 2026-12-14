// Ransom note lettering for the LASTHUMAN name and the page and section headings.
// Each letter gets its own cut-out scrap: mixed fonts, sizes, colors and a small tilt.
// The look is picked from the letter and its place, so a heading looks the same on every visit.
(function () {
  const FONTS = ['"Times New Roman", Times, serif', 'Impact, "Arial Black", sans-serif', '"Courier New", Courier, monospace',
    'Georgia, serif', '"Arial Black", Arial, sans-serif', 'Verdana, sans-serif', '"Trebuchet MS", sans-serif', '"Comic Sans MS", cursive'];
  const PAPER = [['#fff', '#000'], ['#000', '#fff'], ['#ffef8a', '#000'], ['#d40000', '#fff'], ['#e8e2d0', '#111'],
    ['#fff', '#d40000'], ['#bfe3ff', '#000'], ['#ffc8dc', '#000'], ['#222', '#ffef8a'], ['#fff', '#0033cc']];
  const SELECT = '.logo, h1, h2, .ransom';
  const hash = (s, i) => { let h = 2166136261 ^ i; for (const c of s + i) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  function cut(el) {
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    if (!text || el.dataset.ransom === text) return;
    el.dataset.ransom = text;
    el.setAttribute('aria-label', text);
    const frag = document.createDocumentFragment();
    [...text].forEach((ch, i) => {
      const s = document.createElement('span');
      s.setAttribute('aria-hidden', 'true');
      if (ch === ' ') { s.className = 'rn-gap'; s.textContent = '\u00a0'; frag.appendChild(s); return; }
      const h = hash(text, i);
      const [bg, fg] = PAPER[h % PAPER.length];
      s.className = 'rn';
      s.textContent = ch;
      s.style.fontFamily = FONTS[(h >>> 4) % FONTS.length];
      s.style.background = bg;
      s.style.color = fg;
      s.style.fontSize = (0.82 + ((h >>> 8) % 40) / 100) + 'em';
      s.style.transform = `rotate(${((h >>> 12) % 13) - 6}deg)`;
      if ((h >>> 16) % 3 === 0) s.style.textTransform = 'lowercase';
      frag.appendChild(s);
    });
    el.textContent = '';
    el.appendChild(frag);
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
      if (t && t.dataset.ransom !== t.textContent.replace(/\s+/g, ' ').trim()) cut(t);
    })).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
