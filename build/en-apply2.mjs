// Usage: node build/en-apply2.mjs 2-05 file.txt  (first line "TITLE|...", then "NNN|paragraph text")
// Writes the en layer and links entity names for the ids the de layer links in the same paragraph (see en-link.mjs).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { link } from './en-link.mjs';
const [n, tf] = process.argv.slice(2), part = n.split('-')[0], d = `content/text/${part}/`;
const f = readdirSync(d).find(x => x.endsWith('.json') && JSON.parse(readFileSync(d + x, 'utf8')).id === n);
const u = JSON.parse(readFileSync(d + f, 'utf8'));
const lines = readFileSync(tf, 'utf8').split('\n').filter(l => l.trim()), map = {}; let title = '';
for (const l of lines) { const i = l.indexOf('|'), k = l.slice(0, i); if (k === 'TITLE') title = l.slice(i + 1).trim(); else map[k] = l.slice(i + 1).trim(); }
if (!title) throw 'no title'; if (title.includes('[[')) throw 'markup in title';
if (Object.keys(map).length !== u.paragraphs.length) throw `count ${Object.keys(map).length} vs ${u.paragraphs.length}`;
u.title.en = title;
for (const p of u.paragraphs) {
  const k = p.id.split('-p')[1], t = map[k]; if (!t) throw 'missing ' + k;
  const ids = s => [...(s || '').matchAll(/\[\[([a-z0-9-]+)\|/g)].map(m => m[1]), guide = new Set([...ids(p.de), ...ids(p.zh)]);
  const { out, miss } = link(t, guide, p.id); p.en = out; if (miss.length) console.log(`unlinked ${p.id}: ${miss.join(',')}`);
}
u.translation_meta = { ...(u.translation_meta || {}), model: process.env.EN_MODEL || 'claude', date: new Date().toISOString().slice(0, 10), prompt_version: 'v1' };
writeFileSync(d + f, JSON.stringify(u, null, 1) + '\n'); console.log('ok', f);
