// Build content/entity-candidates.json: proper-name candidates from the German layer (script only).
// Heuristic: capitalized, not sentence-initial, rarely preceded by an article/determiner; genitive -s merged;
// then de.wikipedia batch lookup keeps titles whose lead mentions myth-related terms.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const DET = new Set('der die das den dem des ein eine einen einem einer eines kein keine sein seine seinen seinem seiner seines ihr ihre ihren ihrem ihrer mein meine meinen dein deine unser unsere dieser diese dieses diesen diesem jener jene jenes alle manche viele andere beide'.split(' '));
const c = new Map();
for (const p of [1, 2, 3]) for (const f of readdirSync(`content/text/${p}`).filter(f => f.endsWith('.json')))
  for (const para of JSON.parse(readFileSync(join(`content/text/${p}`, f), 'utf8')).paragraphs) {
    const toks = para.de.split(/\s+/);
    toks.forEach((tk, i) => {
      const m = tk.match(/^[«»"“„›‹(]*([A-ZÄÖÜ][a-zäöüßëï]{1,})[.,;:!?»«"”“›‹)]*$/); if (!m || i === 0) return;
      if (/[.!?:»«"“„]$/.test(toks[i - 1])) return;
      const w = m[1], prev = toks[i - 1].toLowerCase().replace(/[^a-zäöüß]/g, '');
      const o = c.get(w) || { n: 0, det: 0 }; o.n++; if (DET.has(prev) && prev !== 'des') o.det++; c.set(w, o);
    });
  }
const names = new Map();
for (const [w, o] of c) {
  const base = w.replace(/s$/, ''); const key = c.has(base) && base !== w ? base : w;
  const t = names.get(key) || { n: 0, det: 0 }; t.n += o.n; t.det += o.det; names.set(key, t);
}
let cand = [...names].filter(([w, o]) => o.n >= 2 && o.det / o.n < 0.35).map(([w, o]) => ({ name: w, count: o.n }));
const MY = /Mythologie|Sagengestalt|Heros|Homer|Troja|Ilias|Odyssee|Göttin|Titan|Nymphe|Halbgott|Argonaut|mythisch|griechischen? Sage|Heldengestalt|Sagenwelt|Gestalt der|Sagenkreis|Argonautensage|trojanisch/;
const have = new Set(readdirSync('content/entities').map(f => JSON.parse(readFileSync('content/entities/' + f, 'utf8')).names.de.primary));
const prev0 = new Set(existsSync('content/entity-candidates.json') ? JSON.parse(readFileSync('content/entity-candidates.json','utf8')).map(x => x.name) : []);
cand = cand.filter(x => !have.has(x.name) && !prev0.has(x.name));
const sleep = ms => new Promise(z => setTimeout(z, ms));
const out = existsSync('content/entity-candidates.json') ? JSON.parse(readFileSync('content/entity-candidates.json','utf8')) : [];
const found = new Set();
for (const suf of ['', ' (Mythologie)', ' (Sagengestalt)']) {
  const todo = cand.filter(x => !found.has(x.name));
  for (let i = 0; i < todo.length; i += 40) {
    const chunk = todo.slice(i, i + 40); let j = null;
    for (let k = 0; k < 8 && !j; k++) {
      await sleep(2000 + 1500 * k);
      const r = await fetch('https://de.wikipedia.org/w/api.php?format=json&action=query&redirects=1&prop=extracts&exintro=1&explaintext=1&exchars=300&exlimit=max&titles=' + encodeURIComponent(chunk.map(x => x.name + suf).join('|')), { headers: { 'User-Agent': 'GreekMyths-bio/1.0 (static site build script)' } });
      if (r.ok) j = await r.json();
    }
    if (!j) { console.log('chunk failed', suf, i); continue; }
    const redir = Object.fromEntries((j.query.redirects || []).map(x => [x.from, x.to]));
    const norm = Object.fromEntries((j.query.normalized || []).map(x => [x.from, x.to]));
    const pages = Object.values(j.query.pages).filter(p => p.extract);
    for (const x of chunk) {
      const q = x.name + suf, t = redir[norm[q] || q] || norm[q] || q;
      const p = pages.find(p => p.title === t);
      if (p && MY.test(p.extract) && !/Begriffsklärung|steht für|bezeichnet:|ist der Name|bezeichnen/.test(p.extract.slice(0, 220))) { out.push({ ...x, dewiki: p.title, status: 'todo' }); found.add(x.name); }
    }
  }
}
out.sort((a, b) => b.count - a.count);
console.log(out.filter(x => x.status === 'todo').map(x => x.name + ':' + x.count).join(' '));
writeFileSync('content/entity-candidates.json', JSON.stringify(out, null, 1) + '\n');
console.log(cand.length, '->', out.length);
