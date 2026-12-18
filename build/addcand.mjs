// Add manual candidates: node build/addcand.mjs 'Name|dewiki title|type' ... (verifies the de article exists and is not a disambiguation)
import { readFileSync, writeFileSync } from 'node:fs';
const f = 'content/entity-candidates.json', c = JSON.parse(readFileSync(f, 'utf8'));
const sleep = ms => new Promise(z => setTimeout(z, ms));
for (const a of process.argv.slice(2)) {
  const [name, title, type = 'person'] = a.split('|'); if (c.find(x => x.name === name)) { console.log('dup', name); continue; }
  let j; for (let k = 0; k < 8; k++) { await sleep(2000 + 1500 * k); const r = await fetch('https://de.wikipedia.org/w/api.php?format=json&action=query&redirects=1&prop=extracts&exintro=1&explaintext=1&exchars=250&titles=' + encodeURIComponent(title), { headers: { 'User-Agent': 'GreekMyths-bio/1.0 (static site build script)' } }); if (r.ok) { j = await r.json(); break; } }
  const p = j && Object.values(j.query.pages)[0];
  if (!p || !p.extract || /bezeichnet:|steht für|Begriffsklärung|ist der Name/.test(p.extract.slice(0, 160))) { console.log('FAIL', name, '->', p?.extract?.slice(0, 80)); continue; }
  c.push({ name, count: 0, dewiki: p.title, status: 'todo', type, manual: true }); console.log('ok', name, p.title);
}
for (const x of c) if (x.name === 'Ajax') x.status = 'skipped';
writeFileSync(f, JSON.stringify(c, null, 1) + '\n');
