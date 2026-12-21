// Add English name variants to entities: node build/en-alias.mjs id=Alias[,Alias2] ...
import { readFileSync, writeFileSync } from 'node:fs';
for (const a of process.argv.slice(2)) {
  const [id, list] = a.split('='), f = `content/entities/${id}.json`, e = JSON.parse(readFileSync(f, 'utf8'));
  const v = new Set(e.names.en.variants || []);
  for (const n of list.split(',')) if (n && n !== e.names.en.primary) v.add(n);
  e.names.en.variants = [...v]; writeFileSync(f, JSON.stringify(e, null, 1) + '\n');
}
