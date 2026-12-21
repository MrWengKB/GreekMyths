// Checks from the design doc ("质量控制"). Exit non-zero on errors; warnings are reported only.
// Run from anywhere after node build/build.mjs: node build/check.mjs [--verbose]
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERBOSE = process.argv.includes('--verbose');
const L = ['de', 'zh', 'en'], errors = [], warn = new Map();
const w = (cat, msg) => { if (!warn.has(cat)) warn.set(cat, []); warn.get(cat).push(msg); };
const readJson = p => JSON.parse(readFileSync(p, 'utf8'));
const MARK = /\[\[([a-z0-9-]+)\|([^\]]+)\]\]/g;
const plain = s => (s || '').replace(MARK, '$2');

// ---- entities ----
const ents = new Map();
const ed = join(ROOT, 'content/entities');
// confirmed exceptions (same-name people, common words, names absent from a translation)
const EXC = existsSync(join(ROOT, 'content/check-exceptions.json')) ? JSON.parse(readFileSync(join(ROOT, 'content/check-exceptions.json'), 'utf8')) : {};
const excUntagged = (n, pid) => { const x = EXC.untagged?.[n]; return x === '*' || (Array.isArray(x) && x.includes(pid)); };
for (const f of readdirSync(ed).filter(f => f.endsWith('.json'))) {
  const e = readJson(join(ed, f));
  if (ents.has(e.id)) errors.push(`duplicate entity id ${e.id}`);
  if (f !== `${e.id}.json`) errors.push(`${f}: file name does not match id ${e.id}`);
  for (const l of L) if (!e.names?.[l]?.primary) errors.push(`entity ${e.id}: no ${l} primary name`);
  ents.set(e.id, e);
}

// ---- text units ----
const units = [], paras = [], pidPos = new Map();
for (const part of [1, 2, 3]) {
  const d = join(ROOT, 'content/text', String(part));
  if (!existsSync(d)) continue;
  for (const f of readdirSync(d).filter(f => f.endsWith('.json')).sort()) units.push({ ...readJson(join(d, f)), f, file: f.replace(/\.json$/, '') });
}
const badZh = t => (t || '').replace(/\[\[[a-z0-9-]+\|/g, '').replace(/\]\]/g, '').match(/[,:;?!()「」『』]/g);
const tagged = new Map(); // entity id -> paragraphs
for (const u of units) {
  const f = u.f, ids = new Set();
  if (badZh(u.title?.zh)) errors.push(`${f}: half-width punctuation or 「」 in zh title`);
  for (const l of L) {
    if (!u.title?.[l]) errors.push(`${f}: empty ${l} title`);
    if ((u.title?.[l] || '').includes('[[')) errors.push(`${f}: entity markup [[ in ${l} title`);
  }
  if (!u.translation_meta?.model) w('translation_meta missing', f);
  u.paragraphs.forEach((p, i) => {
    if (ids.has(p.id)) errors.push(`${f}: duplicate paragraph id ${p.id}`); ids.add(p.id);
    if (p.id !== `${u.id}-p${String(i + 1).padStart(3, '0')}`) errors.push(`${f}: paragraph ${i + 1} has id ${p.id}`);
    // equal paragraph counts = every paragraph has all three languages
    for (const l of L) if (!(p[l] || '').trim()) errors.push(`${f} ${p.id}: empty ${l}`);
    if (badZh(p.zh)) errors.push(`${f} ${p.id}: zh has half-width punctuation or 「」『』: ${badZh(p.zh).join('')}`);
    const per = {};
    for (const l of L) {
      per[l] = new Set();
      for (const m of (p[l] || '').matchAll(MARK)) {
        if (!ents.has(m[1])) { errors.push(`${f} ${p.id}: broken entity link ${m[1]}`); continue; }
        per[l].add(m[1]);
        if (!tagged.has(m[1])) tagged.set(m[1], new Set());
        tagged.get(m[1]).add(p.id);
        drift(m[1], l, m[2], p.id);
      }
    }
    // the same entities in all three languages
    const all = new Set(L.flatMap(l => [...per[l]]));
    const miss = [...all].filter(id => !L.every(l => per[l].has(id)) && !(EXC.parity?.[p.id] || []).includes(id));
    if (miss.length) w('entity count differs between languages (check by hand)', `${p.id}: ${miss.map(id => `${id} [${L.filter(l => per[l].has(id)).join('/')}]`).join(', ')}`);
    pidPos.set(p.id, paras.length);
    paras.push({ p, u });
  });
}

// translated entity names must use the glossary (primary or variant); German may be inflected
function drift(id, l, text, pid) {
  const e = ents.get(id), names = [e.names[l].primary, ...(e.names[l].variants || [])].filter(Boolean);
  const low = text.toLowerCase();
  let ok;
  if (l === 'zh') ok = names.some(n => text === n || text.includes(n));
  else if (l === 'en') ok = names.some(n => low.includes(n.toLowerCase()) || low.replace(/['’]s?$/, '') === n.toLowerCase());
  else ok = names.some(n => { const s = n.toLowerCase(); return low.includes(s) || low.startsWith(s.slice(0, Math.max(3, s.length - 2))); });
  if (!ok) w(`name drift (${l}): tag text is not the glossary name or a variant`, `${pid} ${id}: “${text}” (glossary: ${names.join(' / ')})`);
}

// length ratios: zh characters and en words against de words, flagged far from the median
{
  const words = s => (plain(s).match(/[\p{L}\p{N}]+/gu) || []).length;
  const hans = s => (plain(s).match(/[\u3400-\u9fff]/g) || []).length;
  const rows = paras.map(({ p }) => ({ id: p.id, de: words(p.de), zh: hans(p.zh), en: words(p.en) })).filter(r => r.de >= 40);
  const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  for (const l of ['zh', 'en']) {
    const m = med(rows.map(r => r[l] / r.de));
    for (const r of rows) {
      const x = r[l] / r.de / m;
      if (x < 0.6 || x > 1.6) w(`length ratio ${l}/de far from median (possible omission or addition)`, `${r.id}: ${x.toFixed(2)}× median (${r.de} de words, ${r[l]} ${l === 'zh' ? 'zh characters' : 'en words'})`);
    }
  }
}

// untagged candidates: a German entity name standing in the text outside any tag
{
  const byName = new Map();
  for (const e of ents.values()) if (e.type !== 'event') for (const n of [e.names.de.primary, ...(e.names.de.variants || [])]) if (n && /^\p{Lu}\p{L}{3,}$/u.test(n)) byName.set(n, [...(byName.get(n) || []), e.id]);
  const hits = new Map();
  for (const { p } of paras) {
    const outside = p.de.replace(MARK, ' ');
    for (const m of outside.matchAll(/\p{Lu}\p{L}{3,}/gu)) if (byName.has(m[0]) && !excUntagged(m[0], p.id)) hits.set(m[0], [...(hits.get(m[0]) || []), p.id]);
  }
  for (const [n, pids] of [...hits].sort((a, b) => b[1].length - a[1].length)) w('untagged candidates (German name outside a tag)', `${n} → ${byName.get(n).join('/')}: ${pids.length}× (${pids.slice(0, 3).join(', ')}${pids.length > 3 ? ', …' : ''})`);
}

// orphan entities (no tag anywhere); events are checked by their span instead
for (const e of ents.values()) if (e.type !== 'event' && !tagged.has(e.id)) w('orphan entities (never tagged in the text)', e.id);

// events: span, participants, places, part_of/children
for (const e of ents.values()) if (e.type === 'event') {
  const a = pidPos.get(e.span?.from), b = pidPos.get(e.span?.to);
  if (a == null || b == null) errors.push(`event ${e.id}: span ${e.span?.from}…${e.span?.to} not found`);
  else if (a > b) errors.push(`event ${e.id}: span ends before it starts`);
  for (const id of [...(e.participants || []), ...(e.places || [])]) if (!ents.has(id)) errors.push(`event ${e.id}: unknown entity ${id}`);
  for (const id of e.places || []) if (ents.get(id) && ents.get(id).type !== 'place') w('event places that are not places', `${e.id}: ${id}`);
  if (e.part_of && !(ents.get(e.part_of)?.children || []).includes(e.id)) errors.push(`event ${e.id}: part_of ${e.part_of} does not list it as a child`);
  for (const c of e.children || []) if (ents.get(c)?.part_of !== e.id) errors.push(`event ${e.id}: child ${c} missing or has another part_of`);
}

// volume TOC pages: one per part, linking every unit of that part
for (const part of [1, 2, 3]) {
  const page = join(ROOT, 'toc', String(part), 'index.html');
  const n = units.filter(u => u.part === part).length;
  if (!existsSync(page)) { errors.push(`toc/${part}/index.html missing`); continue; }
  const links = (readFileSync(page, 'utf8').match(new RegExp(`href="\\.\\./\\.\\./read/${part}/[^"]+/"`, 'g')) || []).length;
  if (links !== n) errors.push(`toc/${part}: ${links} unit links, expected ${n}`);
}
const home = existsSync(join(ROOT, 'index.html')) ? readFileSync(join(ROOT, 'index.html'), 'utf8') : '';
for (const part of [1, 2, 3]) if (!home.includes(`href="./toc/${part}/"`)) errors.push(`home page does not link toc/${part}/`);

// generated pages: one per unit and entity, and no broken internal links or paragraph anchors
{
  const htmls = [];
  const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.html')) htmls.push(p); } };
  for (const d of ['read', 'entity', 'index', 'toc', 'search', 'about']) if (existsSync(join(ROOT, d))) walk(join(ROOT, d));
  htmls.push(join(ROOT, 'index.html'));
  const nRead = htmls.filter(p => relative(ROOT, p).startsWith('read/')).length, nEnt = htmls.filter(p => relative(ROOT, p).startsWith('entity/')).length;
  if (nRead !== units.length) errors.push(`read/: ${nRead} pages, expected ${units.length}`);
  if (nEnt !== ents.size) errors.push(`entity/: ${nEnt} pages, expected ${ents.size}`);
  const pidsOf = new Map(units.map(u => [`read/${u.part}/${u.file}/index.html`, new Set(u.paragraphs.map(p => 'p-' + p.id))]));
  const seen = new Map();
  let links = 0;
  for (const file of htmls) {
    const html = readFileSync(file, 'utf8');
    for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const raw = m[1];
      if (/^(https?:|mailto:|data:|#|\/\/)/.test(raw)) continue;
      links++;
      const [pathPart, hash] = raw.split('#');
      const clean = pathPart.split('?')[0];
      let target = resolve(dirname(file), clean || '.');
      if (clean === '' || clean.endsWith('/')) target = join(target, 'index.html');
      const key = relative(ROOT, target);
      if (!seen.has(key)) seen.set(key, existsSync(target));
      if (!seen.get(key)) { errors.push(`broken link in ${relative(ROOT, file)}: ${raw}`); continue; }
      if (hash && pidsOf.has(key) && !pidsOf.get(key).has(hash)) errors.push(`broken anchor in ${relative(ROOT, file)}: ${raw}`);
    }
  }
  console.log(`links: ${links} internal links in ${htmls.length} pages checked`);
}

// search acceptance queries (build/tests/search-queries.json); "pending" cases only warn
if (!existsSync(join(ROOT, 'data/search/entities.json'))) errors.push('data/search/ missing: run node build/build.mjs first');
else {
  const { runSearchTests } = await import('./test-search.mjs');
  const r = runSearchTests();
  r.failed.forEach(l => errors.push(`search: ${l}`));
  r.pending.forEach(l => w('search (pending)', l));
  console.log(`search acceptance: ${r.passed.length} passed, ${r.failed.length} failed, ${r.pending.length} pending`);
}

for (const [cat, list] of warn) {
  console.log(`warn: ${cat}: ${list.length}`);
  for (const x of VERBOSE ? list : list.slice(0, 5)) console.log(`  ${x}`);
  if (!VERBOSE && list.length > 5) console.log(`  … (--verbose for all)`);
}
errors.slice(0, VERBOSE ? Infinity : 50).forEach(e => console.error('error:', e));
if (errors.length > 50 && !VERBOSE) console.error(`… ${errors.length - 50} more errors (--verbose for all)`);
console.log(`check: ${errors.length} errors, ${[...warn.values()].reduce((n, l) => n + l.length, 0)} warnings`);
process.exit(errors.length ? 1 : 0);
