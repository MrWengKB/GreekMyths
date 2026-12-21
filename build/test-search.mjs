// Search acceptance queries (design doc). Run from anywhere: node build/test-search.mjs
// Cases live in build/tests/search-queries.json; "pending" cases are reported but do not fail.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SearchEngine, norm } from '../js/search-core.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = p => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

export function runSearchTests() {
  const eng = new SearchEngine(readJson('data/search/entities.json'));
  for (const n of [1, 2, 3]) eng.addShard(readJson(`data/search/text-${n}.json`));
  const cases = readJson('build/tests/search-queries.json');
  const out = { passed: [], failed: [], pending: [] };
  for (const c of cases) for (const q of c.queries) {
    const t0 = performance.now();
    const r = eng.search(q);
    const ms = performance.now() - t0;
    const x = c.expect, why = [];
    const first = r.entities[0]?.e;
    if (x.firstEntity && first?.id !== x.firstEntity) why.push(`first entity ${first?.id ?? 'none'}, expected ${x.firstEntity}`);
    if (x.firstEntityType && first?.t !== x.firstEntityType) why.push(`first entity type ${first?.t ?? 'none'}, expected ${x.firstEntityType}`);
    for (const id of x.entities || []) if (!r.entities.slice(0, 5).some(s => s.e.id === id)) why.push(`entity ${id} not in top 5`);
    if (x.minParas && r.paras.length < x.minParas) why.push(`${r.paras.length} passages, expected ≥ ${x.minParas}`);
    if (x.allParasHaveEntities) { const bad = r.paras.filter(p => !x.allParasHaveEntities.every(id => p.p.ents.has(id) || eng.entById.get(id).all.some(n => Object.values(p.p.n).some(h => h.includes(n))))); if (bad.length) why.push(`${bad.length} passages without ${x.allParasHaveEntities.join('+')}, e.g. ${bad[0].p.id}`); }
    if (x.someParaText && !r.paras.some(p => Object.entries(x.someParaText).every(([l, s]) => p.p.n[l].includes(norm(s))))) why.push(`no passage with ${JSON.stringify(x.someParaText)}`);
    if (ms > 300) why.push(`slow: ${ms.toFixed(0)} ms`);
    const line = `${JSON.stringify(q)} → ${first ? first.id : '-'}, ${r.paras.length} passages, ${ms.toFixed(0)} ms${why.length ? ': ' + why.join('; ') : ''}`;
    (why.length ? (c.pending ? out.pending : out.failed) : out.passed).push(c.pending && why.length ? `${line} [pending: ${c.pending}]` : line);
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = runSearchTests();
  r.passed.forEach(l => console.log('pass:', l));
  r.pending.forEach(l => console.log('pending:', l));
  r.failed.forEach(l => console.error('FAIL:', l));
  console.log(`search: ${r.passed.length} passed, ${r.failed.length} failed, ${r.pending.length} pending`);
  process.exit(r.failed.length ? 1 : 0);
}
