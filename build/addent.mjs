// Create entity stubs then fill leads: node build/addent.mjs 'id|De|Zh|En|pinyin|WikiTitle|subtype' ...
import { writeFileSync, existsSync } from 'node:fs';
for (const a of process.argv.slice(2)) {
  const [id, de, zh, en, py, t, st] = a.split('|'); const p = `content/entities/${id}.json`;
  if (existsSync(p)) continue;
  writeFileSync(p, JSON.stringify({ id, type: 'person', subtype: st, names: { de: { primary: de, variants: [] }, zh: { primary: zh, variants: [] }, en: { primary: en, variants: [] } }, pinyin: py, summary: { de: '', zh: '', en: '' }, enwiki: 'https://en.wikipedia.org/wiki/' + t, related: [] }, null, 1) + '\n');
}
