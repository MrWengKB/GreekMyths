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
  document.querySelectorAll('.lang-switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.set === lang)));
  const u = new URL(location.href); u.searchParams.set('lang', lang);
  history.replaceState(null, '', u);
  if (anchor) window.scrollBy(0, anchor.el.getBoundingClientRect().top - anchor.top);
}
function setCompare(on) {
  root.dataset.compare = on ? '1' : '0';
  store('set', 'compare', on ? '1' : '0');
  const b = document.querySelector('.compare-toggle');
  if (b) b.setAttribute('aria-pressed', String(on));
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
  root.dataset.lang2 = store('get', 'lang2') || 'de';
  setCompare(store('get', 'compare') === '1');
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
init();
