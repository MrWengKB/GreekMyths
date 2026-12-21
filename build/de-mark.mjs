// German entity markup: wraps entity names in the de layer as [[id|Name]] (inflected forms kept as written).
// Usage: node build/de-mark.mjs [--write] [--part N] [--report]
//  - Names = entity names.de primary + variants (+ EXTRA below); longest match first; suffixes s ' ’ es n ns allowed.
//  - Part 1: only ids that zh/en already link in the same paragraph are applied (others reported as "de-only").
//  - Split homonyms (same German name, several entities) are resolved by paragraph id via content/de-mark-homonyms.json.
//  - AMBIG names are never auto-linked; they are reported (with context) for manual resolution via content/de-mark-overrides.json
//    which maps "paraId" -> [[ "surface", "id" | null ], ...] applied in order of occurrence.
//  - Strips existing de markup first, so the script is idempotent; verifies stripped text is unchanged.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
const args = process.argv.slice(2), WRITE = args.includes('--write'), REPORT = args.includes('--report');
const onlyPart = args.includes('--part') ? +args[args.indexOf('--part') + 1] : 0;
const ents = new Map();
for (const f of readdirSync('content/entities').filter(f => f.endsWith('.json'))) { const e = JSON.parse(readFileSync('content/entities/' + f, 'utf8')); ents.set(e.id, e); }
const EXTRA = existsSync('content/de-mark-extra.json') ? JSON.parse(readFileSync('content/de-mark-extra.json', 'utf8')) : {}; // id -> [names]
const HOM = existsSync('content/de-mark-homonyms.json') ? JSON.parse(readFileSync('content/de-mark-homonyms.json', 'utf8')) : {}; // split homonyms by paragraph id
const OVR = existsSync('content/de-mark-overrides.json') ? JSON.parse(readFileSync('content/de-mark-overrides.json', 'utf8')) : {};
// surface names that are ambiguous (several referents or common words): never auto-linked
const AMBIG = new Set(['Ajax', 'Aias', 'Argos', 'Stunden', 'Kreon', 'Glaukos', 'Io', 'Hellen']);
// Manual decisions for AMBIG names (reviewed by reading every occurrence). Return id, null (leave unlinked), or undefined (report).
const AJAX_LOKRER = new Set(['2-41-p012', '2-44-p006', '2-47-p004', '2-49-p004', '2-53-p004', '2-54-p010', '2-55-p007', '2-56-p001', '2-57-p005', '2-57-p006', '3-02-p003', '3-45-p001', '3-63-p003']);
const AJAX_SEQ = { '2-04-p004': ['aias-der-grosse', 'aias-der-lokrer'], '2-29-p001': [null, 'aias-der-lokrer', 'aias-der-grosse'], '2-29-p008': [null, 'aias-der-lokrer'], '2-30-p008': ['aias-der-grosse', 'aias-der-grosse', 'aias-der-grosse', 'aias-der-lokrer'], '2-32-p006': ['aias-der-lokrer'] };
const ARGOS_NOT_CITY = /^(1-04|1-13|1-2[0-9]|3-25)-/; // Argus the watcher, Argos the shipwright, Argos son of Phrixos, Odysseus' dog
const GLAUKOS_NOT = new Set(['2-20-p001#1', '2-20-p001#2']); // Sisyphos' son, not the Lycian
function resolve(pid, base, before, after, nth) {
  if (base === 'Ajax' || base === 'Aias') {
    if (AJAX_SEQ[pid]) return AJAX_SEQ[pid][nth];
    if (/beiden\s*$|die\s*$/.test(before) || /^\s*beide/.test(after)) return null; // both Ajaxes
    return AJAX_LOKRER.has(pid) ? 'aias-der-lokrer' : 'aias-der-grosse';
  }
  if (base === 'Argos') return ARGOS_NOT_CITY.test(pid) ? null : 'argos';
  if (base === 'Glaukos') return pid.startsWith('2-') && !GLAUKOS_NOT.has(`${pid}#${nth}`) ? 'glaukos' : undefined;
  if (base === 'Kreon') return pid.startsWith('1-32-') ? 'kreon-von-korinth' : pid === '3-70-p001' ? 'kreon' : undefined;
  if (base === 'Stunden') return null; // the Horae are linked only where the zh layer links them (Part 1)
  if (base === 'Io') return pid === '3-54-p001' ? 'io' : undefined;
  if (base === 'Hellen') return 'hellen';
  return undefined;
}
const names = [];
for (const e of ents.values()) for (const n of new Set([e.names.de.primary, ...(e.names.de.variants || []), ...(EXTRA[e.id] || [])])) if (n) names.push([n, e.id]);
const byName = new Map(); for (const [n, id] of names) byName.set(n, [...(byName.get(n) || []), id]);
const list = [...byName.keys()].sort((a, b) => b.length - a.length);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RE = new RegExp(`(?<![\\p{L}\\[|])(${list.map(esc).join('|')})(s|es|ns|n|'|’)?(?![\\p{L}\\]])`, 'gu');
const strip = s => s.replace(/\[\[[a-z0-9-]+\|([^\]]+)\]\]/g, '$1');
const linked = s => new Set([...(s || '').matchAll(/\[\[([a-z0-9-]+)\|/g)].map(m => m[1]));
// simple sanity: "Athenen", "Hellenen" etc. should not match base names via 'n' suffix if that creates a different word
const BADSUF = new Set(['Hellenn', 'Athenen', 'Troern', 'Bias', 'Chryses', 'Delphin', 'Heran', 'Steropes']);
const stats = { linked: 0, ambig: 0, deonly: 0, paras: 0 }, ambigRep = [], deOnlyRep = [], perId = {};
for (const part of [1, 2, 3]) {
  if (onlyPart && part !== onlyPart) continue;
  const d = `content/text/${part}/`;
  for (const f of readdirSync(d).filter(f => f.endsWith('.json')).sort()) {
    const u = JSON.parse(readFileSync(d + f, 'utf8')); let changed = false;
    for (const p of u.paragraphs) {
      const orig = strip(p.de), guide = part === 1 ? new Set([...linked(p.zh), ...linked(p.en)]) : null;
      const ovr = OVR[p.id] ? [...OVR[p.id]] : null, nth = {};
      const out = orig.replace(RE, (m, base, suf, off) => {
        if (BADSUF.has(base + (suf || ''))) return m;
        if (ovr) { // explicit per-paragraph decisions, consumed in order for matching surfaces
          const i = ovr.findIndex(([s]) => s === m || s === base);
          if (i >= 0) { const [, id] = ovr.splice(i, 1)[0]; if (id) { stats.linked++; perId[id] = (perId[id] || 0) + 1; return `[[${id}|${m}]]`; } return m; }
        }
        const ids = byName.get(base);
        const ctx = orig.slice(Math.max(0, off - 70), off + m.length + 70).replace(/\n/g, ' ');
        if (AMBIG.has(base) || ids.length > 1 || HOM[base]) {
          if (guide) { const g = ids.filter(i => guide.has(i)); if (g.length === 1) { stats.linked++; perId[g[0]] = (perId[g[0]] || 0) + 1; return `[[${g[0]}|${m}]]`; } }
          const k = nth[base] = (nth[base] ?? -1) + 1;
          const hom = (HOM[base] || []).find(([rx]) => new RegExp(rx).test(p.id));
          if (hom && hom[1] === null) return m;
          if (hom && guide && !guide.has(hom[1])) { stats.deonly++; deOnlyRep.push(`${p.id}\t${m}\t${hom[1]}\t…${ctx}…`); return m; }
          if (hom) { stats.linked++; perId[hom[1]] = (perId[hom[1]] || 0) + 1; return `[[${hom[1]}|${m}]]`; }
          const r = resolve(p.id, base, orig.slice(Math.max(0, off - 12), off), orig.slice(off + m.length, off + m.length + 12), k);
          if (r === null) return m;
          if (r) { stats.linked++; perId[r] = (perId[r] || 0) + 1; return `[[${r}|${m}]]`; }
          stats.ambig++; ambigRep.push(`${p.id}\t${m}\t${ids.join(',')}\t…${ctx}…`); return m;
        }
        const id = ids[0];
        if (guide && !guide.has(id)) { stats.deonly++; deOnlyRep.push(`${p.id}\t${m}\t${id}\t…${ctx}…`); return m; }
        stats.linked++; perId[id] = (perId[id] || 0) + 1; return `[[${id}|${m}]]`;
      });
      if (strip(out) !== orig) throw `strip mismatch ${p.id}`;
      if (out !== p.de) { p.de = out; changed = true; }
      stats.paras++;
    }
    if (WRITE && changed) writeFileSync(d + f, JSON.stringify(u, null, 1) + '\n');
  }
}
console.log(stats); if (args.includes("--ids")) console.log(Object.entries(perId).sort((a,b)=>b[1]-a[1]).map(x=>x.join(":")).join(" "));
if (REPORT) {
  writeFileSync('/tmp/de-ambig.tsv', ambigRep.join('\n') + '\n');
  writeFileSync('/tmp/de-only.tsv', deOnlyRep.join('\n') + '\n');
  console.log('reports: /tmp/de-ambig.tsv', ambigRep.length, '/tmp/de-only.tsv', deOnlyRep.length);
}
