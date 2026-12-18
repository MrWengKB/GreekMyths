// Hover/tap preview card for entity links. Data from /data/entities-lite.json (loaded on demand).
let lite = null, card = null, timer = null;
async function load() {
  if (lite) return lite;
  try { lite = await (await fetch(new URL('../data/entities-lite.json', import.meta.url))).json(); } catch { lite = {}; }
  return lite;
}
function hide() { card?.remove(); card = null; }
async function show(a) {
  const e = (await load())[a.dataset.id]; if (!e) return;
  hide();
  const lang = document.documentElement.dataset.lang;
  card = document.createElement('div'); card.className = 'ent-card';
  const h = document.createElement('strong'); h.textContent = e.names[lang] || e.names.en;
  const n = document.createElement('div'); n.className = 'muted'; n.textContent = ['zh', 'en', 'de'].map(l => e.names[l]).join(' · ');
  const s = document.createElement('div'); s.textContent = (e.summary && e.summary[lang]) || '';
  card.append(h, n, s);
  const r = a.getBoundingClientRect();
  card.style.left = Math.max(8, r.left + scrollX) + 'px'; card.style.top = (r.bottom + scrollY + 6) + 'px';
  document.body.append(card);
}
const touch = matchMedia('(hover: none)').matches;
document.addEventListener('mouseover', e => {
  const a = e.target.closest?.('a.ent'); if (!a || touch) return;
  timer = setTimeout(() => show(a), 300);
});
document.addEventListener('mouseout', e => { if (e.target.closest?.('a.ent')) { clearTimeout(timer); hide(); } });
document.addEventListener('click', e => {
  const a = e.target.closest?.('a.ent');
  if (a && touch && !card) { e.preventDefault(); show(a); } else if (!a) hide();
});
