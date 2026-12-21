// Re-link the en layer from the de (and zh) entity markers of the same paragraph.
// Usage: node build/en-link.mjs [--write] [--part N] [--unit 2-05] [--report]
// Guide ids = ids linked in de ∪ zh of the paragraph. Names = entity names.en primary + variants (+ content/en-link-extra.json).
// Strips existing en markup first (idempotent). Ids that de/zh link but en has no matching name for are reported as "miss".
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
const args = process.argv.slice(2), WRITE = args.includes('--write');
const opt = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const onlyPart = +opt('--part') || 0, onlyUnit = opt('--unit');
const ents = new Map();
for (const f of readdirSync('content/entities').filter(f => f.endsWith('.json'))) { const e = JSON.parse(readFileSync('content/entities/' + f, 'utf8')); ents.set(e.id, e); }
const EXTRA = existsSync('content/en-link-extra.json') ? JSON.parse(readFileSync('content/en-link-extra.json', 'utf8')) : {};
// per-paragraph decisions: "paraId" -> [[ "surface", "id" | null ], ...], consumed in order of occurrence (as in de-mark-overrides.json)
const OVR = existsSync('content/en-link-overrides.json') ? JSON.parse(readFileSync('content/en-link-overrides.json', 'utf8')) : {};
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const strip = s => s.replace(/\[\[[a-z0-9-]+\|([^\]]+)\]\]/g, '$1');
const ids = s => [...(s || '').matchAll(/\[\[([a-z0-9-]+)\|/g)].map(m => m[1]);
const enNames = id => { const e = ents.get(id); if (!e) return []; const n = e.names.en || {}; return [...new Set([n.primary, ...(n.variants || []), ...(EXTRA[id] || [])])].filter(Boolean).map(x => x.replace(/ \(.*\)$/, '')); };
export function link(text, guide, pid) {
  const ovr = pid && OVR[pid] ? OVR[pid].map(x => [...x]) : null;
  const names = []; for (const id of guide) for (const nm of enNames(id)) names.push([nm, id]);
  names.sort((a, b) => b[0].length - a[0].length);
  const used = new Set(); if (!names.length) return { out: text, miss: [...guide] };
  const re = new RegExp(`(?<![\\p{L}\\[|])(${names.map(x => esc(x[0])).join('|')})('s|’s|s)?(?![\\p{L}\\]])`, 'gu');
  const out = text.replace(re, (m, base, suf) => {
    if (ovr) { const i = ovr.findIndex(([x]) => x === base); if (i >= 0) { const [, oid] = ovr.splice(i, 1)[0]; if (!oid) return m; used.add(oid); return `[[${oid}|${base}]]${suf || ''}`; } }
    const cands = [...new Set(names.filter(x => x[0] === base).map(x => x[1]))];
    // same surface for several guided ids: prefer the one whose en primary is this surface, else the first not yet used
    const id = cands.length === 1 ? cands[0] : (cands.find(i => ents.get(i).names.en.primary.replace(/ \(.*\)$/, '') === base) || cands.find(i => !used.has(i)) || cands[0]);
    used.add(id); return `[[${id}|${base}]]${suf || ''}`;
  });
  return { out, miss: [...guide].filter(i => !used.has(i)) };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const stats = { paras: 0, links: 0, miss: 0, changed: 0 }, rep = [];
  for (const part of [1, 2, 3]) {
    if (onlyPart && part !== onlyPart) continue;
    const d = `content/text/${part}/`;
    for (const f of readdirSync(d).filter(f => f.endsWith('.json')).sort()) {
      const u = JSON.parse(readFileSync(d + f, 'utf8')); if (onlyUnit && u.id !== onlyUnit) continue; let ch = false;
      for (const p of u.paragraphs) {
        if (!p.en) continue; stats.paras++;
        const orig = strip(p.en), guide = new Set([...ids(p.de), ...ids(p.zh)]);
        const { out, miss } = link(orig, guide, p.id);
        stats.links += ids(out).length; stats.miss += miss.length;
        for (const m of miss) rep.push(`${p.id}\t${m}\t${ents.get(m)?.names.de.primary}=${enNames(m).join('/')}`);
        if (out !== p.en) { p.en = out; ch = true; stats.changed++; }
      }
      if (WRITE && ch) writeFileSync(d + f, JSON.stringify(u, null, 1) + '\n');
    }
  }
  console.log(stats); if (args.includes('--report')) console.log(rep.join('\n'));
}
