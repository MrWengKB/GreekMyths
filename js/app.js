// Language switching, compare mode, reading-position keeping. Native ES module.
const LANGS = ['zh', 'en', 'de'];
const root = document.documentElement;

function store(op, key, val) {
  try { return op === 'get' ? localStorage.getItem(key) : localStorage.setItem(key, val); } catch { return null; }
}
function browserLang() {
  const n = (navigator.language || 'en').toLowerCase();
  return n.startsWith('zh') ? 'zh' : n.startsWith('de') ? 'de' : 'en';
}
export function initialLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(q)) return q;
  const s = store('get', 'lang');
  return LANGS.includes(s) ? s : browserLang();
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
function init() {
  setLang(initialLang(), false);
  root.dataset.lang2 = store('get', 'lang2') || 'de';
  setCompare(store('get', 'compare') === '1');
  document.querySelectorAll('.lang-switch button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.set)));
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
