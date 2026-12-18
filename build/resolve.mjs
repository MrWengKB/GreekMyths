// Create entity stubs for todo candidates via de.wikipedia langlinks (en, zh). Usage: node build/resolve.mjs [limit]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const PLACES = new Set('Griechenland Kreta Delphi Arkadien Aulis Elis Euböa Phokis Iolkos Korinth Pherai Mysien Ilion Delos Kolonos Dulichion Phthia Kolchis Lemnos Karthago Rom Sizilien Symplegaden Argolis Naxos Dodona Kalydon Phrygien Messenien Lesbos Kleinasien Lykien Hesperien Lydien Malea Aphidnai Lakedaimon Salamis Trachis Messene Nemea Eridanos Thermodon Sipylos Psophis Pedasos Tmolos Aiaia Scheria Ismaros Taygetos Ogygia Pergamos Chryse Peloponnes'.split(' '));
const SKIP = new Set(['Ich', 'Doch', 'Körperkraft', 'Ambrosia', 'Ilion', 'Lakedaimon']);
const sleep = ms => new Promise(z => setTimeout(z, ms));
const slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-');
async function api(q) { for (let k = 0; k < 8; k++) { await sleep(1800 + 1200 * k); const r = await fetch('https://de.wikipedia.org/w/api.php?format=json&redirects=1&' + q, { headers: { 'User-Agent': 'GreekMyths-bio/1.0 (static site build script)' } }); if (r.ok) return r.json(); } return null; }
const file = 'content/entity-candidates.json', cands = JSON.parse(readFileSync(file, 'utf8'));
let n = 0; const lim = +process.argv[2] || 1e9;
for (const c of cands) {
  if (c.status !== 'todo' || n >= lim) continue;
  if (SKIP.has(c.name)) { c.status = 'skipped'; continue; }
  const id = slug(c.name); if (existsSync(`content/entities/${id}.json`)) { c.status = 'done'; continue; }
  const j = await api('action=query&prop=langlinks&lllimit=500&titles=' + encodeURIComponent(c.dewiki)); if (!j) continue;
  const ll = Object.values(j.query.pages)[0].langlinks || [];
  const en = ll.find(x => x.lang === 'en')?.['*'], zh = ll.find(x => x.lang === 'zh')?.['*'];
  const e = { id, type: c.type || (PLACES.has(c.name) ? 'place' : 'person'), names: { de: { primary: c.name, variants: [] }, zh: { primary: zh || '', variants: [] }, en: { primary: (en || c.name).replace(/ \(.*\)$/, ''), variants: [] } }, pinyin: '', summary: { de: '', zh: '', en: '' }, related: [] };
  if (en) e.enwiki = 'https://en.wikipedia.org/wiki/' + en.replace(/ /g, '_'); else e.bio_pending = true;
  writeFileSync(`content/entities/${id}.json`, JSON.stringify(e, null, 1) + '\n'); c.status = 'stub'; n++;
  writeFileSync(file, JSON.stringify(cands, null, 1) + '\n');
}
writeFileSync(file, JSON.stringify(cands, null, 1) + '\n'); console.log('stubs', n);
