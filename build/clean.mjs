// Cleaning step: pandoc-style Markdown (kept OUTSIDE the repo) -> content/text/{part}/{nn}-{slug}.json (German layer only).
// Usage: node build/clean.mjs <dir-with-1.md-2.md-3.md>
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2];
if (!src) { console.error('usage: node build/clean.mjs <dir>'); process.exit(2); }

const slugify = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const inline = s => s
  .replace(/\[([^\[\]]*)\]\{\.[^}]*\}/g, '$1')    // [text]{.em} -> text
  .replace(/\[([^\[\]]*)\]\{\.[^}]*\}/g, '$1')    // nested spans: second pass
  .replace(/\\\n/g, '\n')                           // hard line break
  .replace(/\\([\\`*_{}\[\]()#+\-.!'"<>~|$&%])/g, '$1') // md escapes
  .replace(/^-{5,}[ \t]*$/gm, '')                   // decorative rules around verse
  .replace(/[ \t]+/g, ' ').replace(/\n\s*\n/g, '\n').replace(/\n /g, '\n').trim();
const heading = l => inline(l.replace(/^#+\s*/, '').replace(/\s*\{#[^}]*\}\s*$/, ''));
const bookNo = { erstes: 1, zweites: 2, drittes: 3, viertes: 4, 'fünftes': 5, sechstes: 6 };

const report = [];
for (const part of [1, 2, 3]) {
  const lines = readFileSync(join(src, part + '.md'), 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '').split('\n');
  const units = []; let book = 0, cur = null, buf = [], inToc = true;
  const flush = () => { if (cur) { cur.raw = buf.join('\n'); units.push(cur); } buf = []; };
  for (const line of lines) {
    if (/^# /.test(line)) { inToc = false; flush(); cur = null; const m = heading(line).toLowerCase().match(/^(\w+) buch/); if (m && bookNo[m[1]]) book = bookNo[m[1]]; continue; }
    if (inToc) continue;
    if (/^#### /.test(line)) { flush(); cur = { book, title: heading(line), notes: [] }; continue; }
    if (/^#{2,3} /.test(line) || /^\[\]\{#/.test(line)) continue;
    if (cur) buf.push(line);
  }
  flush();
  const dir = join(ROOT, 'content/text', String(part));
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) rmSync(join(dir, f));
  const used = new Set();
  units.forEach((u, i) => {
    const nn = String(i + 1).padStart(2, '0');
    let slug = slugify(u.title) || 'unit', s = slug, k = 2;
    while (used.has(s)) s = `${slug}-${k++}`;
    used.add(s);
    const paragraphs = [], notes = [];
    for (const block of u.raw.split(/\n{2,}/)) {
      const t = block.trim(); if (!t) continue;
      if (/^\[[^\]]*\]\{\.footnote\}$/.test(t)) { notes.push(inline(t)); continue; }
      const text = inline(t), sub = /^\[\[[^\]]*\]\{\.strong\}\]\{\.em\}$/.test(t);
      if (text) paragraphs.push({ id: `${part}-${nn}-p${String(paragraphs.length + 1).padStart(3, '0')}`, ...(sub ? { kind: 'subheading' } : {}), de: text });
    }
    const unit = { id: `${part}-${nn}`, part, book: u.book, order: i + 1, title: { de: u.title, zh: '', en: '' },
      translation_meta: null, ...(notes.length ? { notes_de: notes } : {}), paragraphs };
    writeFileSync(join(dir, `${nn}-${s}.json`), JSON.stringify(unit, null, 1) + '\n');
    if (!paragraphs.length) report.push(`empty unit: ${part}/${nn}-${s}`);
  });
  console.log(`part ${part}: ${units.length} units, ${units.reduce((n, u) => n + 0, 0)}`);
}
report.forEach(r => console.log('warn:', r));
