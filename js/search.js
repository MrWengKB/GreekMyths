// Search shell (M4 will add MiniSearch + sharded index). For now: send the query to /search/.
const form = document.querySelector('.topbar form');
form?.addEventListener('submit', e => {
  e.preventDefault();
  const q = form.querySelector('input').value.trim();
  if (q) location.href = new URL('../search/', import.meta.url).href + '?q=' + encodeURIComponent(q) + '&lang=' + document.documentElement.dataset.lang;
});
const q = new URLSearchParams(location.search).get('q');
const out = document.getElementById('search-results');
if (out && q) {
  const i = form?.querySelector('input'); if (i) i.value = q;
  out.textContent = '';
}
