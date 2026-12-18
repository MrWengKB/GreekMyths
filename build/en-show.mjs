// Usage: node build/en-show.mjs 1-05  -> prints German paragraphs + entity glossary hints from zh links
import { readFileSync, readdirSync } from 'node:fs';
const n = process.argv[2], d = 'content/text/1/', f = readdirSync(d).find(x => x.startsWith(n.replace('1-', '') + '-'));
const u = JSON.parse(readFileSync(d + f, 'utf8')), ids = new Map();
const E = id => JSON.parse(readFileSync(`content/entities/${id}.json`, 'utf8'));
console.log('FILE', f, '| title de:', u.title.de);
for (const p of u.paragraphs) { console.log(`\n${p.id.split('-p')[1]}|${p.de}`); for (const m of (p.zh || '').matchAll(/\[\[([a-z0-9-]+)\|/g)) ids.set(m[1], 1); }
for (const m of (u.title.zh || '').matchAll(/\[\[([a-z0-9-]+)\|/g)) ids.set(m[1], 1);
console.log('\nGLOSSARY:', [...ids.keys()].map(i => { const e = E(i); return `${e.names.de.primary}=${e.names.en.primary}`; }).join('; '));
