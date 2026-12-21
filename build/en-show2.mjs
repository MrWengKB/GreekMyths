// Usage: node build/en-show2.mjs 2-05 -> German paragraphs (markers stripped) + glossary of linked entities (de=en)
import { readFileSync, readdirSync } from 'node:fs';
const n = process.argv[2], part = n.split('-')[0], d = `content/text/${part}/`;
const f = readdirSync(d).find(x => x.endsWith('.json') && JSON.parse(readFileSync(d + x, 'utf8')).id === n);
const u = JSON.parse(readFileSync(d + f, 'utf8')), ids = new Map();
const E = id => JSON.parse(readFileSync(`content/entities/${id}.json`, 'utf8'));
console.log('FILE', f, '| title de:', u.title.de);
for (const p of u.paragraphs) { console.log(`\n${p.id.split('-p')[1]}|${p.de.replace(/\[\[[a-z0-9-]+\|([^\]]+)\]\]/g, '$1')}`); for (const m of p.de.matchAll(/\[\[([a-z0-9-]+)\|/g)) ids.set(m[1], 1); }
console.log('\nGLOSSARY:', [...ids.keys()].map(i => { const e = E(i).names; return `${e.de.primary}=${e.en.primary}${e.en.variants?.length ? ' (' + e.en.variants.join('/') + ')' : ''}`; }).join('; '));
