// Language switching, compare mode, reading-position keeping. Native ES module.
const LANGS = ['zh', 'en', 'de'];
const root = document.documentElement;

function store(op, key, val) {
  try { return op === 'get' ? localStorage.getItem(key) : localStorage.setItem(key, val); } catch { return null; }
}
export function initialLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(q)) return q;
  const s = store('get', 'lang');
  return LANGS.includes(s) ? s : 'en';
}
function topParagraph() {
  for (const p of document.querySelectorAll('[data-pid]')) {
    const r = p.getBoundingClientRect();
    if (r.bottom > 60) return { el: p, top: r.top };
  }
  return null;
}
export function setLang(lang, persist = true) {
  const anchor = topParagraph();
  root.dataset.lang = lang;
  root.lang = lang;
  if (persist) store('set', 'lang', lang);
  if (root.dataset.lang2 === lang) setLang2(lang === 'de' ? 'en' : 'de', false);
  applyCompare();
  document.querySelectorAll('.lang-switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.set === lang)));
  const u = new URL(location.href); u.searchParams.set('lang', lang);
  history.replaceState(null, '', u);
  if (anchor) window.scrollBy(0, anchor.el.getBoundingClientRect().top - anchor.top);
}
// compare mode: the second language can be any of the other two
function setLang2(l, persist = true) {
  if (!LANGS.includes(l) || l === root.dataset.lang) l = root.dataset.lang === 'de' ? 'en' : 'de';
  const anchor = topParagraph();
  root.dataset.lang2 = l;
  if (persist) store('set', 'lang2', l);
  document.querySelectorAll('.lang2-switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.set2 === l)));
  if (anchor) window.scrollBy(0, anchor.el.getBoundingClientRect().top - anchor.top);
}
// German is the original text, so compare mode is off in the German interface;
// the stored choice is kept and comes back when switching to EN or 中
function applyCompare() {
  const on = store('get', 'compare') === '1' && root.dataset.lang !== 'de';
  root.dataset.compare = on ? '1' : '0';
  const b = document.querySelector('.compare-toggle');
  if (b) b.setAttribute('aria-pressed', String(on));
}
function setCompare(on) {
  const anchor = topParagraph();
  store('set', 'compare', on ? '1' : '0');
  applyCompare();
  if (anchor) window.scrollBy(0, anchor.el.getBoundingClientRect().top - anchor.top);
}
// reading-page text size (A− / A+): scales .compare-grid only, remembered across pages
const FS_MIN = 0.8, FS_MAX = 1.6, FS_STEP = 0.1;
function setFontScale(f, persist = true) {
  f = Math.round(Math.min(FS_MAX, Math.max(FS_MIN, f)) * 10) / 10;
  const anchor = topParagraph();
  root.style.setProperty('--read-scale', f);
  if (persist) store('set', 'fontScale', String(f));
  document.querySelectorAll('.font-size button').forEach(b => {
    b.disabled = b.dataset.fs > 0 ? f >= FS_MAX : f <= FS_MIN;
  });
  if (anchor) window.scrollBy(0, anchor.el.getBoundingClientRect().top - anchor.top);
}
function init() {
  setLang(initialLang(), false);
  setLang2(store('get', 'lang2') || 'de', false);
  document.querySelectorAll('.lang2-switch button').forEach(b => b.addEventListener('click', () => setLang2(b.dataset.set2)));
  applyCompare();
  document.querySelectorAll('.lang-switch button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.set)));
  if (document.querySelector('.font-size')) {
    const cur = () => parseFloat(getComputedStyle(root).getPropertyValue('--read-scale')) || 1;
    setFontScale(cur(), false);
    document.querySelectorAll('.font-size button').forEach(b => b.addEventListener('click', () => setFontScale(cur() + FS_STEP * b.dataset.fs)));
  }
  document.querySelector('.compare-toggle')?.addEventListener('click', () => setCompare(root.dataset.compare !== '1'));
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault(); document.querySelector('.topbar input[type=search]')?.focus();
    }
  });
  // keep ?lang= on internal links
  document.querySelectorAll('a[href]').forEach(a => a.addEventListener('click', () => {
    if (a.origin !== location.origin) return;
    const u = new URL(a.href); u.searchParams.set('lang', root.dataset.lang); a.href = u;
  }));
}
// reading pages: per-paragraph copy-link (¶) and report-an-error link; highlight a name from "names in this story"
const REPO = 'https://github.com/MrWengKB/GreekMyths';
const TXT = {
  copy: { zh: '复制本段链接', en: 'Copy link to this paragraph', de: 'Link zu diesem Absatz kopieren' },
  copied: { zh: '已复制', en: 'Copied', de: 'Kopiert' },
  report: { zh: '报错', en: 'Report an error', de: 'Fehler melden' },
};
const tx = k => TXT[k][root.dataset.lang] || TXT[k].en;
function paraUrl(pid) {
  const u = new URL(location.href); u.hash = 'p-' + pid; u.searchParams.set('lang', root.dataset.lang); return u.href;
}
function initParaTools() {
  const paras = document.querySelectorAll('.compare-grid .para[data-pid]');
  if (!paras.length) return;
  paras.forEach(p => {
    const pid = p.dataset.pid;
    const box = document.createElement('span'); box.className = 'ptools';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'plink'; b.textContent = '¶';
    const a = document.createElement('a'); a.className = 'preport'; a.textContent = '!'; a.rel = 'noopener'; a.target = '_blank';
    const label = () => { b.title = tx('copy'); b.setAttribute('aria-label', `${tx('copy')} (${pid})`); a.title = tx('report'); a.setAttribute('aria-label', `${tx('report')} (${pid})`); };
    label();
    b.addEventListener('click', async () => {
      const url = paraUrl(pid);
      try { await navigator.clipboard.writeText(url); } catch { history.replaceState(null, '', url); }
      b.textContent = '✓'; b.title = tx('copied'); setTimeout(() => { b.textContent = '¶'; label(); }, 1500);
    });
    a.addEventListener('click', () => {
      const l = root.dataset.lang;
      const body = `Paragraph: ${pid}\nPage: ${paraUrl(pid)}\nLanguage: ${l}\n\nWhat is wrong:\n\n`;
      a.href = `${REPO}/issues/new?title=${encodeURIComponent(`[${pid}] (${l}) `)}&body=${encodeURIComponent(body)}`;
    });
    a.href = `${REPO}/issues/new?title=${encodeURIComponent(`[${pid}] `)}`;
    box.append(b, a); p.prepend(box);
    p.addEventListener('focusin', () => p.classList.add('tools-on')); p.addEventListener('focusout', () => p.classList.remove('tools-on'));
  });
  new MutationObserver(() => document.querySelectorAll('.ptools').forEach(x => {
    const pid = x.parentElement.dataset.pid;
    x.firstChild.title = tx('copy'); x.firstChild.setAttribute('aria-label', `${tx('copy')} (${pid})`);
    x.lastChild.title = tx('report'); x.lastChild.setAttribute('aria-label', `${tx('report')} (${pid})`);
  })).observe(root, { attributes: true, attributeFilter: ['data-lang'] });
}
function initHighlight() {
  const box = document.querySelector('.unit-ents');
  if (!box) return;
  if (matchMedia('(min-width: 88rem)').matches) box.open = true;
  box.addEventListener('click', e => {
    const b = e.target.closest('button[data-hl]'); if (!b) return;
    const on = b.getAttribute('aria-pressed') !== 'true';
    box.querySelectorAll('button[data-hl]').forEach(x => x.setAttribute('aria-pressed', 'false'));
    document.querySelectorAll('a.ent.hl').forEach(a => a.classList.remove('hl'));
    if (!on) return;
    b.setAttribute('aria-pressed', 'true');
    const hits = [...document.querySelectorAll(`.compare-grid a.ent[data-id="${b.dataset.hl}"]`)];
    hits.forEach(a => a.classList.add('hl'));
    const first = hits.find(a => a.offsetParent !== null);
    first?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
}
init();
initParaTools();
initHighlight();
