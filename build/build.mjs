// Static site generator. No npm dependencies. Run from repo root: node build/build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pinyinInitials } from '../js/search-core.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '@@ROOT@@'; // placeholder, replaced in write() with a relative prefix (./ ../ ...) so output works at any base path
const GA_ID = 'G-LVJJ4GY9FC';
const SITE_URL = 'https://greekmyths.mrwengkb.com/';
const LANGS = ['zh', 'en', 'de'];
const SITE = { zh: '古希腊神话与传说', en: 'Gods and Heroes of Ancient Greece', de: 'Die schönsten Sagen des klassischen Altertums' };

const UI = {
  toc: { zh: '目录', en: 'Contents', de: 'Inhalt' },
  search: { zh: '搜索', en: 'Search', de: 'Suche' },
  compare: { zh: '对照', en: 'Compare', de: 'Vergleich' },
  people: { zh: '人物', en: 'People', de: 'Personen' },
  places: { zh: '地点', en: 'Places', de: 'Orte' },
  events: { zh: '事件', en: 'Events', de: 'Ereignisse' },
  about: { zh: '关于', en: 'About', de: 'Über' },
  part1: { zh: '第一部分：特洛伊战争之前', en: 'Part 1: Before the Trojan War', de: 'Erster Teil: Vor dem Trojanischen Krieg' },
  part2: { zh: '第二部分：特洛伊传说', en: 'Part 2: The Trojan Cycle', de: 'Zweiter Teil: Der Trojanische Krieg' },
  part3: { zh: '第三部分：返乡与埃涅阿斯', en: 'Part 3: Homecomings and Aeneas', de: 'Dritter Teil: Heimkehr und Äneas' },
  intro: {
    zh: '古斯塔夫·施瓦布《古典古代最美的传说》：德文原文、AI 中文译文、AI 英文译文逐段对齐，人名地名各有独立页面。',
    en: 'Gustav Schwab’s “Die schönsten Sagen des klassischen Altertums”: German original with AI translations into Chinese and English, aligned paragraph by paragraph, with a page for every person and place.',
    de: 'Gustav Schwabs „Die schönsten Sagen des klassischen Altertums“: deutscher Originaltext mit KI-Übersetzungen ins Chinesische und Englische, absatzweise aligniert, mit eigener Seite für jede Person und jeden Ort.',
  },
  empty: { zh: '内容尚未上线。', en: 'No content yet.', de: 'Noch keine Inhalte.' },
  footer: {
    zh: '中文和英文译文由 AI 从德文原文翻译，可能有错误，以德文为准。',
    en: 'The Chinese and English texts are AI translations from the German original and may contain errors; the German text is authoritative.',
    de: 'Die chinesische und englische Fassung sind KI-Übersetzungen des deutschen Originals und können Fehler enthalten; maßgeblich ist der deutsche Text.',
  },
  wiki: { zh: '实体小传取自维基百科条目的导言，按页注明语言版本与来源', en: 'Entity biographies are lead sections of Wikipedia articles; each page names the language version and source', de: 'Die Kurzbiografien sind Einleitungen von Wikipedia-Artikeln; jede Seite nennt Sprachfassung und Quelle' },
  source: { zh: '原条目', en: 'Source article', de: 'Quelle' },
  also: { zh: '也作', en: 'Also', de: 'Auch' },
  occ: { zh: '出处', en: 'Occurrences', de: 'Vorkommen' },
  homonyms: { zh: '同名：', en: 'Same name:', de: 'Gleichnamig:' },
  prev: { zh: '上一篇', en: 'Previous', de: 'Zurück' },
  next: { zh: '下一篇', en: 'Next', de: 'Weiter' },
  searchHint: { zh: '可输入德文、英文、中文或拼音，也可混合输入，例如：赫拉克勒斯 lion、hlkls、Odysseus Polyphem', en: 'Type German, English, Chinese or pinyin, or mix them, e.g. Odysseus Polyphem, 赫拉克勒斯 lion, hlkls', de: 'Deutsch, Englisch, Chinesisch oder Pinyin, auch gemischt, z. B. Odysseus Polyphem, 赫拉克勒斯 lion, hlkls' },
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const t = (k, tag = 'span') => LANGS.map(l => `<${tag} data-l="${l}" lang="${l}">${esc(UI[k][l])}</${tag}>`).join('');
const tri = (obj, tag = 'span', extra = '') => LANGS.map(l => `<${tag} data-l="${l}" lang="${l}"${extra}>${esc(obj?.[l] ?? '')}</${tag}>`).join('');
const readJson = p => JSON.parse(readFileSync(p, 'utf8'));
const write = (rel, data) => { const p = join(ROOT, rel); if (typeof data === 'string' && rel.endsWith('.html')) data = data.split('@@ROOT@@/').join('../'.repeat(rel.split('/').length - 1) || './'); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, data); };

function version() {
  const m = readFileSync(join(ROOT, 'version-history.md'), 'utf8').match(/^# 更新内容 (v[\d.]+)/m);
  return m ? m[1] : 'v0';
}
function changelog() {
  return readFileSync(join(ROOT, 'version-history.md'), 'utf8').split(/\n(?=# 更新内容)/).map(b => {
    const [h, ...rest] = b.trim().split('\n');
    return `<h3>${esc(h.replace(/^# 更新内容 /, ''))}</h3><ul>${rest.filter(x => x.startsWith('- ')).map(x => `<li>${esc(x.slice(2))}</li>`).join('')}</ul>`;
  }).join('');
}

const titleImgs = () => LANGS.map(l => `<img data-l="${l}" lang="${l}" src="${BASE}/img/title-${l}.png?v=${version()}" alt="${esc(SITE[l])}" loading="lazy" decoding="async">`).join('');

// ---- the single page template (GA lives here only) ----
function page({ title, body, wide = false, reader = false }) {
  return `<!DOCTYPE html>
<html lang="zh" data-lang="zh" data-compare="0">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${esc(SITE.en)}</title>
<link rel="icon" href="${BASE}/favicon.svg?v=${version()}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${BASE}/apple-touch-icon.png?v=${version()}">
<meta name="theme-color" content="#1B4965">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${BASE}/style.css">
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA_ID}');</script>
<script>(function(){var d=document.documentElement,l=new URLSearchParams(location.search).get('lang');try{l=l||localStorage.getItem('lang')}catch(e){}
if(!/^(zh|en|de)$/.test(l||''))l='en';d.dataset.lang=l;d.lang=l;var f;try{f=+localStorage.getItem('fontScale')}catch(e){}if(f>=0.8&&f<=1.6)d.style.setProperty('--read-scale',f)})();</script>
</head>
<body>
<header class="topbar">
<a class="brand title-img" href="${BASE}/">${titleImgs()}</a>
<nav><a href="${BASE}/toc/">${t('toc')}</a><a href="${BASE}/index/people/">${t('people')}</a><a href="${BASE}/index/places/">${t('places')}</a><a href="${BASE}/about/">${t('about')}</a></nav>
<form role="search" action="${BASE}/search/"><input type="search" name="q" aria-label="Search" placeholder="/"></form>
${reader ? '<div class="font-size" role="group" aria-label="Text size"><button type="button" data-fs="-1" aria-label="Smaller text" title="A−">A−</button><button type="button" data-fs="1" aria-label="Larger text" title="A+">A+</button></div>' : ''}
<button class="compare-toggle" type="button" aria-pressed="false">${t('compare')}</button>
<div class="lang-switch" role="group" aria-label="Language"><button type="button" data-set="de" aria-pressed="false">DE</button><button type="button" data-set="en" aria-pressed="false">EN</button><button type="button" data-set="zh" aria-pressed="false">中</button></div>
</header>
<main${wide ? ' class="wide"' : ''}${reader ? ' class="reader"' : ''}>
${body}
</main>
<footer>${t('footer', 'p')}<p><a href="${BASE}/about/">${t('about')}</a> · ${esc(version())}</p></footer>
<script type="module" src="${BASE}/js/app.js"></script>
<script type="module" src="${BASE}/js/entity-card.js"></script>
<script type="module" src="${BASE}/js/search.js"></script>
</body>
</html>
`;
}

// ---- load content ----
function loadUnits() {
  const units = [];
  for (const part of [1, 2, 3]) {
    const dir = join(ROOT, 'content/text', String(part));
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort()) units.push({ ...readJson(join(dir, f)), file: f.replace(/\.json$/, '') });
  }
  return units;
}
function loadEntities() {
  const dir = join(ROOT, 'content/entities');
  const m = new Map();
  if (existsSync(dir)) for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) { const e = readJson(join(dir, f)); m.set(e.id, e); }
  return m;
}

const MARK = /\[\[([a-z0-9-]+)\|([^\]]+)\]\]/g;
function renderText(s, ents, seen) {
  let out = '', last = 0, m;
  MARK.lastIndex = 0;
  while ((m = MARK.exec(s))) {
    out += esc(s.slice(last, m.index)); last = MARK.lastIndex;
    const e = ents.get(m[1]);
    if (!e || seen.has(m[1])) { out += esc(m[2]); continue; } // first occurrence per paragraph only
    seen.add(m[1]);
    out += `<a class="ent ent-${e.type}" href="${BASE}/entity/${e.id}/" data-id="${e.id}">${esc(m[2])}</a>`;
  }
  return out + esc(s.slice(last));
}

function chapterNav(prev, next) {
  const link = (u, key, cls) => u ? `<a class="${cls}" href="${BASE}/read/${u.part}/${u.file}/" rel="${cls}">${t(key)}：${tri(u.title)}</a>` : '';
  if (!prev && !next) return '';
  return `<nav class="chapter-nav">${link(prev, 'prev', 'prev')}${prev && next ? '<span class="sep" aria-hidden="true">&nbsp;&nbsp;||&nbsp;&nbsp;</span>' : ''}${link(next, 'next', 'next')}</nav>`;
}

function readPage(u, ents, prev, next) {
  const paras = u.paragraphs.map(p => {
    const inner = LANGS.map(l => {
      const txt = p[l], miss = !txt;
      const seen = new Set();
      return `<p data-l="${l}" lang="${miss ? 'de' : l}"${miss ? ' class="untranslated"' : ''}>${renderText(miss ? p.de : txt, ents, seen)}</p>`;
    }).join('');
    return `<div class="para" id="p-${p.id}" data-pid="${p.id}">${inner}</div>`;
  }).join('\n');
  const nav = chapterNav(prev, next);
  return page({ title: u.title.en, reader: true, body: `${nav}<h1>${tri(u.title)}</h1>\n<div class="compare-grid">${paras}</div>\n${nav}` });
}

const LICENSE = '<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener">CC BY-SA 4.0</a>';
const NOTE = {
  zh: { name: '中文', own: u => `本页内容取自<a href="${u}" rel="noopener">中文维基百科条目</a>之导言`, tr: u => `中文维基百科无条目，译自<a href="${u}" rel="noopener">英文维基百科</a>` },
  en: { name: 'English', own: u => `Text from the lead of the <a href="${u}" rel="noopener">English Wikipedia article</a>`, tr: u => `No English Wikipedia article; translated from <a href="${u}" rel="noopener">English Wikipedia</a>` },
  de: { name: 'deutsch', own: u => `Text aus der Einleitung des <a href="${u}" rel="noopener">deutschen Wikipedia-Artikels</a>`, tr: u => `Kein Artikel in der deutschen Wikipedia; übersetzt aus der <a href="${u}" rel="noopener">englischen Wikipedia</a>` },
};
const PENDING = { zh: '小传待补。', en: 'Biography pending.', de: 'Kurzbiografie folgt.' };
const bioNote = (l, x) => `<p class="muted" data-l="${l}" lang="${l}">${(x.translated ? NOTE[l].tr : NOTE[l].own)(esc(x.url))}（${LICENSE}）</p>`.replace(l === 'zh' ? '' : /（|）/g, m => l === 'zh' ? m : (m === '（' ? ' (' : ')'));

// same-name entities (split homonyms): related entries that share the German primary name; shown with their qualifiers
const qual = (e, l) => e.qualifier?.[l] ? (l === 'zh' ? `（${e.qualifier[l]}）` : ` (${e.qualifier[l]})`) : '';
function entityPage(e, occ, ents) {
  const homs = (e.related || []).map(id => ents.get(id)).filter(x => x && x.names.de.primary === e.names.de.primary);
  const body = `<h1>${tri({ zh: e.names.zh.primary, en: e.names.en.primary, de: e.names.de.primary })} <span class="badge">${esc(e.type)}</span></h1>
${e.qualifier ? `<p class="muted">${tri(e.qualifier)}</p>` : ''}
${homs.length ? `<p class="muted">${LANGS.map(l => `<span data-l="${l}" lang="${l}">${esc(UI.homonyms[l])}${homs.map(h => `<a href="${BASE}/entity/${h.id}/">${esc(h.names[l].primary + qual(h, l))}</a>`).join(l === 'zh' ? '、' : ', ')}</span>`).join('')}</p>` : ''}
<div class="names3">${LANGS.map(l => `<div lang="${l}"><div>${esc(e.names[l].primary)}</div><div class="muted">${esc((e.names[l].variants || []).join(', '))}</div></div>`).join('')}</div>
<div>${LANGS.map(l => e.summary[l] ? `<p data-l="${l}" lang="${l}">${esc(e.summary[l])}</p>` : `<p class="muted" data-l="${l}" lang="${l}">${PENDING[l]}</p>`).join('')}</div>
${e.sources ? LANGS.map(l => e.summary[l] ? bioNote(l, e.sources[l]) : '').join('') : ''}
<h2>${t('occ')}</h2>
<ul>${(occ.get(e.id) || []).map(u => `<li><a href="${BASE}/read/${u.part}/${u.file}/">${esc(u.title.en)}</a></li>`).join('')}</ul>`;
  return page({ title: e.names.en.primary, body });
}

function indexPage(kind, ents) {
  const type = { people: 'person', places: 'place', events: 'event' }[kind];
  const rows = [...ents.values()].filter(e => e.type === type).sort((a, b) => a.names.en.primary.localeCompare(b.names.en.primary))
    .map(e => `<tr><td><a href="${BASE}/entity/${e.id}/">${esc(e.names.de.primary + qual(e, 'de'))}</a></td><td>${esc(e.names.zh.primary + qual(e, 'zh'))}</td><td>${esc(e.names.en.primary + qual(e, 'en'))}</td></tr>`).join('');
  return page({ title: UI[kind].en, wide: true, body: `<h1>${t(kind)}</h1><table><thead><tr><th>Deutsch</th><th>中文</th><th>English</th></tr></thead><tbody>${rows || `<tr><td colspan="3">${t('empty')}</td></tr>`}</tbody></table>` });
}

function build() {
  const units = loadUnits(), ents = loadEntities();
  for (const d of ['read', 'entity']) rmSync(join(ROOT, d), { recursive: true, force: true });

  // occurrences: scan every [[id|…]] in every language
  const occ = new Map();
  for (const u of units) {
    const ids = new Set();
    for (const p of u.paragraphs) for (const l of LANGS) for (const m of (p[l] || '').matchAll(MARK)) ids.add(m[1]);
    for (const id of ids) occ.set(id, [...(occ.get(id) || []), u]);
  }

  units.forEach((u, i) => write(`read/${u.part}/${u.file}/index.html`, readPage(u, ents, units[i - 1], units[i + 1])));
  for (const e of ents.values()) write(`entity/${e.id}/index.html`, entityPage(e, occ, ents));
  for (const k of ['people', 'places', 'events']) write(`index/${k}/index.html`, indexPage(k, ents));

  const unitList = n => `<ol class="toc-list">${units.filter(u => u.part === n).map(u => `<li><a href="${BASE}/read/${n}/${u.file}/">${tri(u.title)}</a></li>`).join('') || `<li class="muted">${t('empty')}</li>`}</ol>`;
  const parts = [1, 2, 3].map(n => `<h2 id="part${n}"><a href="${BASE}/toc/${n}/">${t('part' + n)}</a></h2>${unitList(n)}`).join('');
  write('toc/index.html', page({ title: UI.toc.en, body: `<h1>${t('toc')}</h1>${parts}` }));
  for (const n of [1, 2, 3]) {
    const others = [1, 2, 3].filter(m => m !== n).map(m => `<a href="${BASE}/toc/${m}/">${t('part' + m)}</a>`).join(' · ');
    write(`toc/${n}/index.html`, page({ title: UI['part' + n].en, body: `<p class="muted"><a href="${BASE}/toc/">${t('toc')}</a></p><h1>${t('part' + n)}</h1>${unitList(n)}<p class="muted">${others}</p>` }));
  }

  write('index.html', page({ title: SITE.en, body: `<div class="hero"><h1 class="title-img">${titleImgs()}</h1>${tri(UI.intro, 'p')}</div>
<div class="part-buttons">${[1, 2, 3].map(n => `<a href="${BASE}/toc/${n}/">${t('part' + n)}</a>`).join('')}</div>
<p>${['people', 'places', 'events'].map(k => `<a href="${BASE}/index/${k}/">${t(k)}</a>`).join(' · ')}</p>` }));

  write('search/index.html', page({ title: UI.search.en, wide: true, body: `<h1>${t('search')}</h1>
<form class="search-page" role="search" action="./"><input type="search" name="q" id="search-q" aria-label="Search" autocomplete="off"><button type="submit">${t('search')}</button></form>
<p class="muted search-hint">${t('searchHint')}</p>
<div id="search-status" class="muted" aria-live="polite"></div>
<div id="search-filters"></div>
<div id="search-results"></div>` }));
  writeSearchData(units, ents);
  writeSitemap(units, ents);
  write('about/index.html', page({ title: UI.about.en, body: `<h1>${t('about')}</h1>
<p>Gustav Schwab (1792–1850), <em>Die schönsten Sagen des klassischen Altertums</em>. Source: Projekt Gutenberg-DE (editions to be verified; see source/SOURCES.md).</p>
${tri(UI.footer, 'p')}
<p>${t("wiki")} <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener">CC BY-SA 4.0</a>.</p>
<h2>Changelog</h2>${changelog()}` }));

  // lightweight entity data for preview cards
  const lite = {};
  for (const e of ents.values()) lite[e.id] = { type: e.type, names: Object.fromEntries(LANGS.map(l => [l, e.names[l].primary])), summary: Object.fromEntries(LANGS.map(l => [l, (e.summary?.[l] || '').split(/(?<=[.。!?])\s*/)[0] || e.qualifier?.[l] || ''])) };
  write('data/entities-lite.json', JSON.stringify(lite));
  console.log(`built: ${units.length} units, ${ents.size} entities`);
}
// ---- search data (js/search-core.js reads it): data/search/entities.json + one text shard per part ----
const plain = s => (s || '').replace(MARK, '$2');
function writeSearchData(units, ents) {
  const count = new Map(), shards = { 1: [], 2: [], 3: [] };
  for (const u of units) for (const p of u.paragraphs) {
    const ids = new Set();
    for (const l of LANGS) for (const m of (p[l] || '').matchAll(MARK)) ids.add(m[1]);
    for (const id of ids) count.set(id, (count.get(id) || 0) + 1);
    shards[u.part].push([p.id, u.id, plain(p.de), plain(p.en), plain(p.zh), [...ids].join(' ')]);
  }
  const noInitials = [];
  const list = [...ents.values()].sort((a, b) => a.id.localeCompare(b.id)).map(e => {
    const n = Object.fromEntries(['de', 'en', 'zh'].map(l => [l, [e.names[l].primary, ...(e.names[l].variants || [])].filter(Boolean)]));
    const py = (e.pinyin || '').toLowerCase().replace(/[^a-z]/g, '');
    const hans = (e.names.zh.primary.match(/[\u3400-\u9fff]/g) || []).length;
    const pi = py && pinyinInitials(py, hans);
    if (py && !pi) noInitials.push(e.id);
    const o = { id: e.id, t: e.type, n, c: count.get(e.id) || 0 };
    if (py) o.py = py;
    if (pi) o.pi = pi;
    if (e.qualifier) o.q = e.qualifier;
    return o;
  });
  const unitList = units.map(u => ({ id: u.id, part: u.part, file: u.file, t: u.title }));
  rmSync(join(ROOT, 'data/search'), { recursive: true, force: true });
  write('data/search/entities.json', JSON.stringify({ v: version(), ents: list, units: unitList }));
  for (const part of [1, 2, 3]) write(`data/search/text-${part}.json`, JSON.stringify({ part, paras: shards[part] }));
  if (noInitials.length) console.log(`search: no pinyin initials for ${noInitials.join(', ')}`);
}

function writeSitemap(units, ents) {
  const paths = ['', 'toc/', 'toc/1/', 'toc/2/', 'toc/3/', 'index/people/', 'index/places/', 'about/', 'search/',
    ...units.map(u => `read/${u.part}/${u.file}/`), ...[...ents.keys()].sort().map(id => `entity/${id}/`)];
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(p => `<url><loc>${SITE_URL}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
  write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}sitemap.xml\n`);
}

build();
