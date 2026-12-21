// Fetch Wikipedia lead sections per language (verbatim, plain text; pronunciation clutter stripped).
// de/zh: that language's own article if it exists (zh in zh-cn variant), otherwise the existing translation is kept.
// Writes summary.{en,de,zh}, sources.{lang}={url,translated}. Usage: node build/wikilead.mjs [--pending] [id ...]
// --pending: only entities marked bio_pending. Missing or disambiguation articles are skipped and stay pending.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const PENDING_ONLY = process.argv.includes('--pending');
const ids = process.argv.slice(2).filter(a => a !== '--pending');
const files = readdirSync('content/entities').filter(f => f.endsWith('.json') && (!ids.length || ids.includes(f.slice(0, -5))));
const clean = s => s
  .replace(/\s*\((?:\s*[A-Z][A-Za-zɐ-˿]*(?:[-‧·ˈ][^();]*)+|[^()]*(?:IPA|\[|\bGreek:|\bAncient Greek:|\bpronounced\b)[^()]*)\)/g, m => /^\s*\([^)]*[Ͱ-Ͽ]/.test(m) && !/IPA|\[|Greek:/.test(m) ? m : '')
  .replace(/\[\d+\]|\[citation needed\]|\[来源请求\]/g, '').replace(/[ \t]+/g, ' ').replace(/ ([,.;])/g, '$1').replace(/ +\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
const sleep = ms => new Promise(z => setTimeout(z, ms));
async function api(lang, q) {
  for (let k = 0; k < 10; k++) {
    await sleep(2500 + 1500 * k);
    const r = await fetch(`https://${lang}.wikipedia.org/w/api.php?format=json&redirects=1&${q}`, { headers: { 'User-Agent': 'GreekMyths-bio/1.0 (static site build script)' } });
    if (r.status !== 429) return r.ok ? (await r.json()) : null;
  }
  return null;
}
const page = j => j && j.query && Object.values(j.query.pages)[0];
for (const f of files) {
  const p = 'content/entities/' + f, e = JSON.parse(readFileSync(p, 'utf8'));
  if (PENDING_ONLY && !e.bio_pending) continue;
  if (e.summary_source === 'ai') continue; // AI-written bios (with bio_refs) are not replaced by Wikipedia leads
  const enUrl = e.enwiki || e.wikipedia;
  if (!enUrl) continue;
  const title = decodeURIComponent(enUrl.split('/wiki/')[1]);
  const en = page(await api('en', `action=query&prop=extracts|langlinks|pageprops&ppprop=disambiguation&exintro=1&explaintext=1&lllimit=500&titles=${encodeURIComponent(title)}`));
  if (!en || !en.extract || en.missing !== undefined || (en.pageprops && 'disambiguation' in en.pageprops)) { console.log('PENDING', e.id, en && en.pageprops ? '(disambiguation)' : ''); continue; }
  delete e.bio_pending;
  e.enwiki = enUrl; delete e.wikipedia;
  e.summary.en = clean(en.extract);
  e.sources = { en: { url: enUrl, translated: false } };
  for (const [l, v] of [['de', ''], ['zh', '&variant=zh-cn']]) {
    const ll = (en.langlinks || []).find(x => x.lang === l)?.['*'];
    let ok = false;
    if (ll) {
      const pg = page(await api(l, `action=query&prop=extracts&exintro=1&explaintext=1${v}&titles=${encodeURIComponent(ll)}`));
      if (pg && pg.extract && pg.extract.length > 20) {
        e.summary[l] = clean(pg.extract);
        e.sources[l] = { url: `https://${l}.wikipedia.org/${l === 'zh' ? 'zh-cn/' : 'wiki/'}${encodeURIComponent(ll.replace(/ /g, '_'))}`, translated: false };
        ok = true;
      }
    }
    if (!ok) e.sources[l] = { url: enUrl, translated: true };
  }
  e.summary_source = 'Lead sections of Wikipedia (CC BY-SA 4.0); see sources per language';
  writeFileSync(p, JSON.stringify(e, null, 1) + '\n');
  console.log('ok', e.id, '|', e.summary.en.slice(0, 90).replace(/\n/g, ' '), '|', Object.entries(e.sources).map(([l, s]) => l + (s.translated ? '*' : '')).join(' '));
}
