// For entities with empty/off-topic leads, try alternative English titles: "X (mythology)", "X (Greek mythology)", de-article langlink.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const sleep = ms => new Promise(z => setTimeout(z, ms));
async function api(host, q) { for (let k = 0; k < 8; k++) { await sleep(1800 + 1200 * k); const r = await fetch(`https://${host}.wikipedia.org/w/api.php?format=json&redirects=1&${q}`, { headers: { 'User-Agent': 'GreekMyths-bio/1.0 (static site build script)' } }); if (r.ok) return r.json(); } return null; }
const OK = /mytholog|Trojan|Homer|Iliad|Odyssey|Aeneid|Argonaut|Greek|Roman god|legendary/i, BAD = /may refer to|may also refer|is the name of|or variants may/;
const cands = JSON.parse(readFileSync('content/entity-candidates.json', 'utf8'));
const ids = process.argv.slice(2);
for (const f of readdirSync('content/entities')) {
  const p = 'content/entities/' + f, e = JSON.parse(readFileSync(p, 'utf8'));
  if (ids.length ? !ids.includes(e.id) : e.summary.en) continue;
  const base = e.names.en.primary.replace(/ \(.*\)/, ''), titles = [base + ' (mythology)', base + ' (Greek mythology)'];
  const c = cands.find(x => x.name === e.names.de.primary);
  if (c) { const j = await api('de', 'action=query&prop=langlinks&lllimit=500&lllang=en&titles=' + encodeURIComponent(c.dewiki)); const ll = j && Object.values(j.query.pages)[0].langlinks?.[0]?.['*']; if (ll) titles.unshift(ll); }
  let hit = null;
  for (const t of titles) {
    const j = await api('en', 'action=query&prop=extracts&exintro=1&explaintext=1&exchars=400&titles=' + encodeURIComponent(t)); const pg = j && Object.values(j.query.pages)[0];
    if (pg && !/disambiguation/.test(pg.title) && pg.extract && OK.test(pg.extract) && !BAD.test(pg.extract.slice(0, 200))) { hit = pg.title; break; }
  }
  if (hit) { e.enwiki = 'https://en.wikipedia.org/wiki/' + hit.replace(/ /g, '_'); writeFileSync(p, JSON.stringify(e, null, 1) + '\n'); console.log('FOUND', e.id, hit); } else console.log('none', e.id);
}
