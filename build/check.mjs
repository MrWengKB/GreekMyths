// Checks (skeleton). Exit non-zero on failure. Run from repo root.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const L = ['de', 'zh', 'en'], errors = [], warn = [];
const ents = new Set();
const ed = join(ROOT, 'content/entities');
if (existsSync(ed)) for (const f of readdirSync(ed).filter(f => f.endsWith('.json'))) ents.add(JSON.parse(readFileSync(join(ed, f), 'utf8')).id);
for (const part of [1, 2, 3]) {
  const d = join(ROOT, 'content/text', String(part));
  if (!existsSync(d)) continue;
  for (const f of readdirSync(d).filter(f => f.endsWith('.json'))) {
    const u = JSON.parse(readFileSync(join(d, f), 'utf8'));
    const ids = new Set();
    const badZh = t => (t || '').replace(/\[\[[a-z0-9-]+\|/g, '').replace(/\]\]/g, '').match(/[,:;?!()「」『』]/g);
    if (badZh(u.title && u.title.zh)) errors.push(`${f}: half-width punctuation or 「」 in zh title`);
    for (const l of ['de', 'zh', 'en']) if (u.title && (u.title[l] || '').includes('[[')) errors.push(`${f}: entity markup [[ in ${l} title`);
    for (const p of u.paragraphs) {
      if (ids.has(p.id)) errors.push(`${f}: duplicate paragraph id ${p.id}`); ids.add(p.id);
      if (!p.de) errors.push(`${f} ${p.id}: empty German`);
      if (badZh(p.zh)) errors.push(`${f} ${p.id}: zh has half-width punctuation or 「」『』: ${badZh(p.zh).join('')}`);
      for (const l of L) for (const m of (p[l] || '').matchAll(/\[\[([a-z0-9-]+)\|/g)) if (!ents.has(m[1])) errors.push(`${f} ${p.id}: broken entity link ${m[1]}`);
    }
  }
}
// volume TOC pages: one per part, linking every unit of that part
for (const part of [1, 2, 3]) {
  const d = join(ROOT, 'content/text', String(part)), page = join(ROOT, 'toc', String(part), 'index.html');
  const n = existsSync(d) ? readdirSync(d).filter(f => f.endsWith('.json')).length : 0;
  if (!existsSync(page)) { errors.push(`toc/${part}/index.html missing`); continue; }
  const links = (readFileSync(page, 'utf8').match(new RegExp(`href="\\.\\./\\.\\./read/${part}/[^"]+/"`, 'g')) || []).length;
  if (links !== n) errors.push(`toc/${part}: ${links} unit links, expected ${n}`);
}
const home = existsSync(join(ROOT, 'index.html')) ? readFileSync(join(ROOT, 'index.html'), 'utf8') : '';
for (const part of [1, 2, 3]) if (!home.includes(`href="./toc/${part}/"`)) errors.push(`home page does not link toc/${part}/`);
// search acceptance queries (build/tests/search-queries.json); "pending" cases only warn
if (!existsSync(join(ROOT, 'data/search/entities.json'))) errors.push('data/search/ missing: run node build/build.mjs first');
else {
  const { runSearchTests } = await import('./test-search.mjs');
  const r = runSearchTests();
  r.failed.forEach(l => errors.push(`search: ${l}`));
  r.pending.forEach(l => warn.push(`search: ${l}`));
  console.log(`search acceptance: ${r.passed.length} passed, ${r.failed.length} failed, ${r.pending.length} pending`);
}
warn.forEach(w => console.log('warn:', w));
errors.forEach(e => console.error('error:', e));
process.exit(errors.length ? 1 : 0);
