// Index pages (/index/people|places|events/): sort by any column, filter, jump to a letter.
// Default order follows the current language (German/English by alphabet, Chinese by pinyin); events default to story order.
const table = document.querySelector('.index-table');
if (table) {
  const root = document.documentElement;
  const tbody = table.tBodies[0];
  const rows = [...tbody.rows].filter(r => r.dataset.q !== undefined);
  const input = document.querySelector('.index-filter');
  const letters = document.querySelector('.letters');
  const count = document.querySelector('.index-count');
  const zhColl = new Intl.Collator('zh-u-co-pinyin');
  const state = { key: null, dir: 1, kind: '', q: '', userSorted: false };
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
  const lang = () => root.dataset.lang || 'en';
  const defaultKey = () => table.dataset.default === 'o' ? 'o' : lang();
  const cmp = key => {
    if (key === 'o' || key === 'n') return (a, b) => (+a.dataset[key] - +b.dataset[key]) || (+a.dataset.o - +b.dataset.o);
    if (key === 'zh') return (a, b) => (a.dataset.py && b.dataset.py ? a.dataset.py.localeCompare(b.dataset.py) : zhColl.compare(a.dataset.zh, b.dataset.zh)) || zhColl.compare(a.dataset.zh, b.dataset.zh);
    return (a, b) => a.dataset[key].localeCompare(b.dataset[key]);
  };
  const letterOf = (r, key) => {
    const s = key === 'zh' ? r.dataset.py : r.dataset[key];
    const c = (s || '').charAt(0).toUpperCase();
    return /[A-Z]/.test(c) ? c : '#';
  };
  function draw() {
    const key = state.key || defaultKey();
    const sorted = rows.slice().sort(cmp(key));
    if (state.dir < 0) sorted.reverse();
    const q = norm(state.q.trim());
    let shown = 0;
    const firstOf = new Map();
    for (const r of sorted) {
      const ok = (!state.kind || r.dataset.k === state.kind) && (!q || r.dataset.q.includes(q) || r.dataset.zh.includes(state.q.trim()));
      r.hidden = !ok;
      r.removeAttribute('id');
      if (ok) {
        shown++;
        const L = ['de', 'en', 'zh'].includes(key) ? letterOf(r, key) : null;
        if (L && !firstOf.has(L)) { firstOf.set(L, r); r.id = 'letter-' + L; }
      }
      tbody.append(r);
    }
    table.querySelectorAll('th button[data-sort]').forEach(b => {
      const on = b.dataset.sort === key;
      b.closest('th').setAttribute('aria-sort', on ? (state.dir > 0 ? 'ascending' : 'descending') : 'none');
      b.querySelector('.arrow').textContent = on ? (state.dir > 0 ? ' ▲' : ' ▼') : '';
    });
    letters.textContent = '';
    for (const [L] of firstOf) {
      const a = document.createElement('a');
      a.href = '#letter-' + L; a.textContent = L;
      letters.append(a);
    }
    letters.hidden = !firstOf.size;
    if (count) count.textContent = `${shown} / ${rows.length}`;
  }
  table.querySelectorAll('th button[data-sort]').forEach(b => b.addEventListener('click', () => {
    const key = b.dataset.sort, cur = state.key || defaultKey();
    state.dir = key === cur ? -state.dir : (key === 'n' ? -1 : 1);
    state.key = key; draw();
  }));
  document.querySelectorAll('.chips button[data-kind]').forEach(b => b.addEventListener('click', () => {
    state.kind = b.dataset.kind;
    document.querySelectorAll('.chips button[data-kind]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));
  const placeholder = () => { if (input) input.placeholder = input.dataset['ph' + lang().charAt(0).toUpperCase() + lang().slice(1)] || ''; };
  input?.addEventListener('input', () => { state.q = input.value; draw(); });
  new MutationObserver(() => { placeholder(); if (!state.key) draw(); }).observe(root, { attributes: true, attributeFilter: ['data-lang'] });
  placeholder();
  draw();
}
