// Capitalized-word frequency over the German layer (candidate entities). Usage: node build/freq.mjs [N]
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const c = new Map();
for (const p of [1, 2, 3]) for (const f of readdirSync(`content/text/${p}`).filter(f => f.endsWith('.json')))
  for (const para of JSON.parse(readFileSync(join(`content/text/${p}`, f), 'utf8')).paragraphs)
    for (const m of para.de.matchAll(/(?<![.!?:»«"“„›‹]\s)(?<!^)\b[A-ZÄÖÜ][a-zäöüßëï]{3,}/g)) c.set(m[0], (c.get(m[0]) || 0) + 1);
console.log([...c].sort((a, b) => b[1] - a[1]).slice(0, +process.argv[2] || 80).map(([w, n]) => `${w}:${n}`).join(' '));
