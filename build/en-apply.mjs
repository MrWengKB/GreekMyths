// Usage: node build/en-apply.mjs 1-05 file.txt  (first line "TITLE|...", then "NNN|paragraph text")
// Links en entity names only for entity ids that the zh layer links in the same paragraph.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const [n, tf] = process.argv.slice(2), d = 'content/text/1/', f = readdirSync(d).find(x => x.startsWith(n.replace('1-', '') + '-'));
const u = JSON.parse(readFileSync(d + f, 'utf8')), cache = {};
const E = id => cache[id] ??= JSON.parse(readFileSync(`content/entities/${id}.json`, 'utf8'));
const lines = readFileSync(tf, 'utf8').split('\n').filter(l => l.trim()), map = {}; let title = '';
for (const l of lines) { const i = l.indexOf('|'), k = l.slice(0, i); if (k === 'TITLE') title = l.slice(i + 1).trim(); else map[k] = l.slice(i + 1).trim(); }
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function link(text, ids) {
  const names = [];
  for (const id of ids) { const e = E(id).names.en; for (const nm of [e.primary, ...(e.variants || [])]) if (nm) names.push([nm.replace(/ \(.*\)$/, ''), id]); }
  names.sort((a, b) => b[0].length - a[0].length);
  const used = new Set(); let out = text;
  if (!names.length) return { out, miss: [] };
  const re = new RegExp(`(?<![\\p{L}\\[|])(${names.map(x => esc(x[0])).join('|')})(?![\\p{L}\\]])`, 'gu');
  out = text.replace(re, (m) => { const id = names.find(x => x[0] === m)[1]; used.add(id); return `[[${id}|${m}]]`; });
  return { out, miss: [...ids].filter(i => !used.has(i)) };
}
if (!title) throw 'no title'; if (title.includes('[[')) throw 'markup in title';
if (Object.keys(map).length !== u.paragraphs.length) throw `count ${Object.keys(map).length} vs ${u.paragraphs.length}`;
u.title.en = title;
for (const p of u.paragraphs) {
  const k = p.id.split('-p')[1], t = map[k]; if (!t) throw 'missing ' + k;
  const ids = new Set([...(p.zh || '').matchAll(/\[\[([a-z0-9-]+)\|/g)].map(m => m[1]));
  const { out, miss } = link(t, ids); p.en = out; if (miss.length) console.log(`unlinked ${p.id}: ${miss.join(',')}`);
}
u.translation_meta = { ...u.translation_meta, model: 'claude-sonnet-5-5', date: '2026-12-18', prompt_version: 'v1' };
writeFileSync(d + f, JSON.stringify(u, null, 1) + '\n'); console.log('ok', f);
