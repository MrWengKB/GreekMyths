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
  participants: { zh: '人物', en: 'People', de: 'Beteiligte' },
  evPlaces: { zh: '地点', en: 'Places', de: 'Orte' },
  span: { zh: '书中段落', en: 'In the book', de: 'Im Buch' },
  spanTo: { zh: '至', en: 'to', de: 'bis' },
  partOf: { zh: '属于', en: 'Part of', de: 'Teil von' },
  subEvents: { zh: '分项', en: 'Episodes', de: 'Einzelne Episoden' },
  evList: { zh: '相关事件', en: 'Events', de: 'Ereignisse' },
  evAt: { zh: '在此发生的事件', en: 'Events here', de: 'Ereignisse an diesem Ort' },
  aiSummary: { zh: '事件简介由 AI 根据施瓦布原文撰写，可能有错误，以正文为准。', en: 'Event summary written by AI from Schwab’s text; it may contain errors, and the text of the book is authoritative.', de: 'Zusammenfassung von einer KI nach Schwabs Text verfasst; sie kann Fehler enthalten, maßgeblich ist der Text des Buches.' },
  type: { zh: '类型', en: 'Type', de: 'Art' },
  stories: { zh: '篇数', en: 'Stories', de: 'Geschichten' },
  all: { zh: '全部', en: 'All', de: 'Alle' },
  filter: { zh: '筛选：输入名字或拼音', en: 'Filter: type a name', de: 'Filtern: Namen eingeben' },
  inUnit: { zh: '本篇出现的人名地名', en: 'Names in this story', de: 'Namen in dieser Geschichte' },
  tmeta: { zh: '译文信息', en: 'About this translation', de: 'Zur Übersetzung' },
  tmModel: { zh: '翻译模型', en: 'Model', de: 'Modell' },
  tmDate: { zh: '翻译日期', en: 'Date', de: 'Datum' },
  tmPrompt: { zh: '提示词版本', en: 'Prompt version', de: 'Prompt-Version' },
  tmUnit: { zh: '篇目编号', en: 'Story ID', de: 'Kapitel-ID' },
  related: { zh: '相关人名地名', en: 'Related names', de: 'Verwandte Namen' },
  relNote: { zh: '按同篇出现的次数计算', en: 'Names that most often appear in the same stories', de: 'Namen, die am häufigsten in denselben Geschichten vorkommen' },
  nParas: { zh: n => `${n} 段`, en: n => `${n} ${n === 1 ? 'passage' : 'passages'}`, de: n => `${n} ${n === 1 ? 'Absatz' : 'Absätze'}` },
  nStories: { zh: n => `出现于 ${n} 篇`, en: n => `in ${n} ${n === 1 ? 'story' : 'stories'}`, de: n => `in ${n} ${n === 1 ? 'Geschichte' : 'Geschichten'}` },
  noOcc: { zh: '正文中没有标注出处。', en: 'Not tagged in the text.', de: 'Im Text nicht markiert.' },
  report: { zh: '报错', en: 'Report an error', de: 'Fehler melden' },
  aiTag: { zh: 'AI 撰写', en: 'AI-written', de: 'KI-verfasst' },
  searchHint: { zh: '可输入德文、英文、中文或拼音，也可混合输入，例如：赫拉克勒斯 lion、hlkls、Odysseus Polyphem', en: 'Type German, English, Chinese or pinyin, or mix them, e.g. Odysseus Polyphem, 赫拉克勒斯 lion, hlkls', de: 'Deutsch, Englisch, Chinesisch oder Pinyin, auch gemischt, z. B. Odysseus Polyphem, 赫拉克勒斯 lion, hlkls' },
};

const TYPE = {
  person: { zh: '人物', en: 'Person', de: 'Person' }, place: { zh: '地点', en: 'Place', de: 'Ort' }, event: { zh: '事件', en: 'Event', de: 'Ereignis' },
  group: { zh: '群体', en: 'Group', de: 'Gruppe' }, creature: { zh: '生物', en: 'Creature', de: 'Wesen' },
};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const t = (k, tag = 'span') => LANGS.map(l => `<${tag} data-l="${l}" lang="${l}">${esc(UI[k][l])}</${tag}>`).join('');
const tn = (k, n) => LANGS.map(l => `<span data-l="${l}" lang="${l}">${esc(UI[k][l](n))}</span>`).join('');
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

const plainText = s => (s || '').replace(/\[\[[a-z0-9-]+\|([^\]]+)\]\]/g, '$1');
// trusted, hand-written HTML in three languages
const triHtml = (obj, tag = 'div') => LANGS.map(l => `<${tag} data-l="${l}" lang="${l}">${obj[l]}</${tag}>`).join('');
function aboutBody(units) {
  const metas = [...new Set(units.map(u => JSON.stringify(u.translation_meta || {})))].map(x => JSON.parse(x));
  const models = [...new Set(metas.map(m => m.model).filter(Boolean))].join(', ');
  const dates = [...new Set(metas.map(m => m.date).filter(Boolean))].sort();
  const date = dates.length > 1 ? `${dates[0]} – ${dates[dates.length - 1]}` : dates[0] || '';
  const prompts = [...new Set(metas.map(m => m.prompt_version).filter(Boolean))].join(', ');
  const gut = n => `https://projekt-gutenberg.org/authors/gustav-schwab/books/sagen-des-klassischen-altertums-${['erster-teil', 'zweiter-teil-die-sagen-trojas', 'dritter-teil'][n - 1]}/`;
  const g = l => [1, 2, 3].map(n => `<a href="${gut(n)}" rel="noopener">${esc(UI['part' + n][l].split(/[:：]/)[0])}</a>`).join(l === 'zh' ? '、' : ', ');
  const cc = '<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener">CC BY-SA 4.0</a>';
  const repo = '<a href="https://github.com/MrWengKB/GreekMyths/issues" rel="noopener">GitHub Issues</a>';
  const sec = (h, obj) => `<h2>${tri(h)}</h2>${triHtml(obj)}`;
  return `<h1>${t('about')}</h1>
${sec({ zh: '底本', en: 'The book', de: 'Das Buch' }, {
    zh: `<p>古斯塔夫·施瓦布（Gustav Schwab，1792–1850）《古典古代最美的传说》（<em>Die schönsten Sagen des klassischen Altertums</em>），共三部分，1838 年起陆续出版，原文在公有领域。</p><p>德文原文取自 Projekt Gutenberg-DE（${g('zh')}），网页标注的底本为 Insel Verlag 1982 年版。整理时只去掉页眉、导航和排版标记，不改动措辞；现代版本的编辑成分不在本站使用范围内。</p>`,
    en: `<p>Gustav Schwab (1792–1850), <em>Die schönsten Sagen des klassischen Altertums</em> (“The Most Beautiful Legends of Classical Antiquity”), in three parts, first published from 1838. The original text is in the public domain.</p><p>The German text comes from Projekt Gutenberg-DE (${g('en')}), whose pages name the Insel Verlag edition of 1982. Only headers, navigation and layout markup were removed; the wording is unchanged, and no modern editorial material is used.</p>`,
    de: `<p>Gustav Schwab (1792–1850), <em>Die schönsten Sagen des klassischen Altertums</em>, drei Teile, erschienen ab 1838; der Text ist gemeinfrei.</p><p>Der deutsche Text stammt von Projekt Gutenberg-DE (${g('de')}), dessen Seiten die Ausgabe des Insel Verlags von 1982 nennen. Entfernt wurden nur Kopfzeilen, Navigation und Satzauszeichnungen; der Wortlaut ist unverändert, modernes Herausgebermaterial wird nicht verwendet.</p>`,
  })}
${sec({ zh: '译文', en: 'The translations', de: 'Die Übersetzungen' }, {
    zh: `<p>中文和英文译文由 AI 直接从德文翻译，不参考已出版的译本。模型：${esc(models)}；翻译日期：${esc(date)}；提示词版本：${esc(prompts)}。每篇阅读页底部的“译文信息”里也写着这些信息。</p><p>翻译原则：忠于德文，不增、不删、不改写情节，不把其他版本的异文补进来；段落一一对应，一个德文段落不拆、不合；中文用现代书面语，不仿古；英文用流畅自然的叙事英语。人名地名一律按本站的术语表（即各实体页上的三语名称），同一人物在全书中译名一致。</p>`,
    en: `<p>The Chinese and English texts were translated by AI directly from the German, without reference to published translations. Model: ${esc(models)}; date: ${esc(date)}; prompt version: ${esc(prompts)}. The same details appear under “About this translation” at the bottom of each reading page.</p><p>Principles: stay faithful to the German, adding, removing or retelling nothing, and not filling in variants from other versions of the myths; keep paragraphs one to one, never splitting or merging a German paragraph; write modern standard Chinese rather than imitating classical style, and fluent narrative English rather than archaic English. Names follow the site’s glossary (the three-language names on each name page), so each figure has one name throughout the book.</p>`,
    de: `<p>Die chinesische und die englische Fassung wurden von einer KI direkt aus dem Deutschen übersetzt, ohne veröffentlichte Übersetzungen heranzuziehen. Modell: ${esc(models)}; Datum: ${esc(date)}; Prompt-Version: ${esc(prompts)}. Dieselben Angaben stehen unter „Zur Übersetzung“ am Ende jeder Leseseite.</p><p>Grundsätze: treu zum deutschen Text, nichts hinzufügen, weglassen oder umerzählen und keine Varianten aus anderen Fassungen der Sagen ergänzen; Absätze eins zu eins, kein deutscher Absatz wird geteilt oder zusammengelegt; modernes Schriftchinesisch statt archaisierendem Stil, flüssiges erzählendes Englisch statt altertümlichem Englisch. Namen folgen dem Glossar der Website (den dreisprachigen Namen auf jeder Namensseite), sodass jede Gestalt im ganzen Buch denselben Namen trägt.</p>`,
  })}
${sec({ zh: '已知局限', en: 'Known limitations', de: 'Bekannte Grenzen' }, {
    zh: `<p>${esc(UI.footer.zh)} AI 最容易出错的地方是人物关系（谁是谁的儿子、妻子）、数字、地点之间的位置关系和同名异人。部分名字在正文里还没有加链接。</p>`,
    en: `<p>${esc(UI.footer.en)} The errors AI is most prone to involve family relationships (who is whose son or wife), numbers, the relative position of places, and different people with the same name. Some names in the text are not yet linked.</p>`,
    de: `<p>${esc(UI.footer.de)} Am fehleranfälligsten sind bei KI-Übersetzungen Verwandtschaftsverhältnisse (wer wessen Sohn oder Frau ist), Zahlen, die Lage von Orten zueinander und verschiedene Personen gleichen Namens. Einige Namen im Text sind noch nicht verlinkt.</p>`,
  })}
${sec({ zh: '人名地名与事件', en: 'Names and events', de: 'Namen und Ereignisse' }, {
    zh: `<p>${esc(UI.wiki.zh)}，采用 ${cc} 许可；没有中文或德文条目时由 AI 从英文维基百科翻译，页面上会注明。事件页的简介由 AI 根据施瓦布原文撰写，标有“AI 撰写”。小人物和同名异人拆分后的条目，小传由 AI 根据英文维基百科和施瓦布原文（个别参考荷马史诗）撰写，同样标有“AI 撰写”，并列出所依据的资料。</p>`,
    en: `<p>${esc(UI.wiki.en)}, under ${cc}; where there is no Chinese or German article, the text was translated by AI from English Wikipedia, as the page says. Event summaries were written by AI from Schwab’s text and are marked “AI-written”. Bios of minor figures, and of people split off from a shared name, were written by AI from English Wikipedia and Schwab’s text (in a few cases Homer), are also marked “AI-written”, and list their sources.</p>`,
    de: `<p>${esc(UI.wiki.de)}, unter ${cc}; fehlt ein chinesischer oder deutscher Artikel, wurde der Text von einer KI aus der englischen Wikipedia übersetzt, was die Seite angibt. Die Zusammenfassungen der Ereignisse hat eine KI nach Schwabs Text verfasst; sie sind als „KI-verfasst“ gekennzeichnet. Die Kurzbiografien kleinerer Gestalten und der nach Namensgleichheit getrennten Personen hat eine KI nach der englischen Wikipedia und Schwabs Text (in einigen Fällen nach Homer) verfasst; auch sie sind als „KI-verfasst“ gekennzeichnet und nennen ihre Quellen.</p>`,
  })}
${sec({ zh: '报错', en: 'Reporting errors', de: 'Fehler melden' }, {
    zh: `<p>阅读页每段旁有“!”按钮，实体页底部有“报错”链接，都会打开预填了段落或实体编号的 ${repo} 页面（需要 GitHub 账号）。修正后会发布新版本，并在下面的更新记录里写明改了哪些地方。</p>`,
    en: `<p>Each paragraph on a reading page has a “!” button, and each name page has a “Report an error” link at the bottom. Both open a ${repo} form with the paragraph or name ID filled in (a GitHub account is needed). Corrections go out in a new version, listed in the changelog below.</p>`,
    de: `<p>Neben jedem Absatz einer Leseseite gibt es eine „!“-Schaltfläche, am Ende jeder Namensseite einen Link „Fehler melden“. Beide öffnen ein Formular bei ${repo}, in dem die Absatz- oder Namens-ID schon eingetragen ist (ein GitHub-Konto ist nötig). Korrekturen erscheinen in einer neuen Version und werden unten im Änderungsprotokoll genannt.</p>`,
  })}
<h2>${tri({ zh: '更新记录', en: 'Changelog', de: 'Änderungsprotokoll' })}</h2>${changelog()}`;
}
const titleImgs = () => LANGS.map(l => `<img data-l="${l}" lang="${l}" src="${BASE}/img/title-${l}.png?v=${version()}" alt="${esc(SITE[l])}" loading="lazy" decoding="async">`).join('');

// ---- the single page template (GA lives here only) ----
function page({ title, body, wide = false, reader = false, scripts = [], path = '', desc = '', type = 'website' }) {
  const d = (desc || UI.intro.en).replace(/\s+/g, ' ').trim();
  const dd = d.length > 200 ? d.slice(0, 197).replace(/\s+\S*$/, '') + '…' : d;
  return `<!DOCTYPE html>
<html lang="zh" data-lang="zh" data-compare="0">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${esc(SITE.en)}</title>
<meta name="description" content="${esc(dd)}">
<link rel="canonical" href="${SITE_URL}${path}">
<meta property="og:site_name" content="${esc(SITE.en)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(dd)}">
<meta property="og:type" content="${type}">
<meta property="og:url" content="${SITE_URL}${path}">
<meta property="og:image" content="${SITE_URL}apple-touch-icon.png">
<meta name="twitter:card" content="summary">
<link rel="icon" href="${BASE}/favicon.svg?v=${version()}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${BASE}/apple-touch-icon.png?v=${version()}">
<meta name="theme-color" content="#1B4965">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${BASE}/style.css">
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());window['ga-disable-' + (location.hostname.endsWith('mrwengkb.com') ? 'G-LVJJ4GY9FC' : 'G-LTPG53P95H')] = true;gtag('config','${GA_ID}');</script>
<script>(function(){var d=document.documentElement,l=new URLSearchParams(location.search).get('lang');try{l=l||localStorage.getItem('lang')}catch(e){}
if(!/^(zh|en|de)$/.test(l||''))l='en';d.dataset.lang=l;d.lang=l;var f;try{f=+localStorage.getItem('fontScale')}catch(e){}if(f>=0.8&&f<=1.6)d.style.setProperty('--read-scale',f)})();</script>
</head>
<body>
<header class="topbar">
<a class="brand title-img" href="${BASE}/">${titleImgs()}</a>
<nav><a href="${BASE}/toc/">${t('toc')}</a><a href="${BASE}/index/people/">${t('people')}</a><a href="${BASE}/index/places/">${t('places')}</a><a href="${BASE}/index/events/">${t('events')}</a><a href="${BASE}/about/">${t('about')}</a></nav>
<form role="search" action="${BASE}/search/"><input type="search" name="q" aria-label="Search" placeholder="/"></form>
${reader ? '<div class="font-size" role="group" aria-label="Text size"><button type="button" data-fs="-1" aria-label="Smaller text" title="A−">A−</button><button type="button" data-fs="1" aria-label="Larger text" title="A+">A+</button></div>' : ''}
${reader ? `<div class="compare-ctl"><button class="compare-toggle" type="button" aria-pressed="false">${t('compare')}</button><div class="lang2-switch" role="group" aria-label="Second language">${['de', 'en', 'zh'].map(l => `<button type="button" data-set2="${l}" aria-pressed="false">+${l === 'zh' ? '中' : l.toUpperCase()}</button>`).join('')}</div></div>` : ''}
<div class="lang-switch" role="group" aria-label="Language"><button type="button" data-set="de" aria-pressed="false">DE</button><button type="button" data-set="en" aria-pressed="false">EN</button><button type="button" data-set="zh" aria-pressed="false">中</button></div>
</header>
<main${wide ? ' class="wide"' : ''}${reader ? ' class="reader"' : ''}>
${body}
</main>
<footer>${t('footer', 'p')}<p><a href="${BASE}/about/">${t('about')}</a> · ${esc(version())}</p></footer>
<script type="module" src="${BASE}/js/app.js"></script>
<script type="module" src="${BASE}/js/entity-card.js"></script>
<script type="module" src="${BASE}/js/search.js"></script>${scripts.map(f => `\n<script type="module" src="${BASE}/js/${f}"></script>`).join('')}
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

function readPage(u, ents, prev, next, ctx) {
  const paras = u.paragraphs.map(p => {
    const inner = LANGS.map(l => {
      const txt = p[l], miss = !txt;
      const seen = new Set();
      return `<p data-l="${l}" lang="${miss ? 'de' : l}"${miss ? ' class="untranslated"' : ''}>${renderText(miss ? p.de : txt, ents, seen)}</p>`;
    }).join('');
    return `<div class="para" id="p-${p.id}" data-pid="${p.id}">${inner}</div>`;
  }).join('\n');
  const nav = chapterNav(prev, next);
  const first = plainText(u.paragraphs[0]?.en || '');
  return page({ title: u.title.en, reader: true, path: `read/${u.part}/${u.file}/`, type: 'article', desc: `${UI['part' + u.part].en}. ${first}`, body: `${nav}<h1>${tri(u.title)}</h1>\n<div class="compare-grid">${paras}</div>\n${nav}\n${unitEntities(u, ents, ctx)}\n${translationMeta(u)}` });
}

// "names in this story": grouped by type with passage counts; a click highlights the name in the text (js/app.js)
function unitEntities(u, ents, ctx) {
  const count = new Map();
  for (const p of u.paragraphs) {
    const ids = new Set();
    for (const l of LANGS) for (const m of (p[l] || '').matchAll(MARK)) ids.add(m[1]);
    for (const id of ids) if (ents.has(id)) count.set(id, (count.get(id) || 0) + 1);
  }
  const groups = [['people', x => ['person', 'group', 'creature'].includes(x.type)], ['places', x => x.type === 'place']];
  const item = (x, n) => `<li><button type="button" class="hl-btn" data-hl="${x.id}" aria-pressed="false">${triName(x)}</button>${n ? ` <span class="muted">${n}</span>` : ''} <a class="ent-go" href="${BASE}/entity/${x.id}/" aria-label="${esc(x.names.en.primary)}">→</a></li>`;
  const byCount = [...count].map(([id, n]) => [ents.get(id), n]).sort((a, b) => b[1] - a[1] || a[0].names.en.primary.localeCompare(b[0].names.en.primary));
  const blocks = groups.map(([k, f]) => {
    const xs = byCount.filter(([x]) => f(x));
    return xs.length ? `<h3>${t(k)}</h3><ul>${xs.map(([x, n]) => item(x, n)).join('')}</ul>` : '';
  }).join('');  // events link to their chapters, but the reading pages do not link back to events
  if (!blocks) return '';
  return `<aside class="unit-ents-wrap"><details class="unit-ents"><summary>${t('inUnit')} <span class="muted">${count.size}</span></summary>${blocks}</details></aside>`;
}
function translationMeta(u) {
  const m = u.translation_meta;
  if (!m) return '';
  return `<details class="tmeta"><summary>${t('tmeta')}</summary><dl class="facts"><dt>${t('tmModel')}</dt><dd>${esc(m.model || '')}</dd><dt>${t('tmDate')}</dt><dd>${esc(m.date || '')}</dd><dt>${t('tmPrompt')}</dt><dd>${esc(m.prompt_version || '')}</dd><dt>${t('tmUnit')}</dt><dd>${esc(u.id)}</dd></dl>${tri(UI.footer, 'p', ' class="muted"')}</details>`;
}

const LICENSE = '<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener">CC BY-SA 4.0</a>';
const NOTE = {
  zh: { name: '中文', own: u => `本页内容取自<a href="${u}" rel="noopener">中文维基百科条目</a>之导言`, tr: u => `中文维基百科无条目，译自<a href="${u}" rel="noopener">英文维基百科</a>` },
  en: { name: 'English', own: u => `Text from the lead of the <a href="${u}" rel="noopener">English Wikipedia article</a>`, tr: u => `No English Wikipedia article; translated from <a href="${u}" rel="noopener">English Wikipedia</a>` },
  de: { name: 'deutsch', own: u => `Text aus der Einleitung des <a href="${u}" rel="noopener">deutschen Wikipedia-Artikels</a>`, tr: u => `Kein Artikel in der deutschen Wikipedia; übersetzt aus der <a href="${u}" rel="noopener">englischen Wikipedia</a>` },
};
const PENDING = { zh: '小传待补。', en: 'Biography pending.', de: 'Kurzbiografie folgt.' };
// AI-written bios (summary_source "ai"): list the sources the bio was written from
const REFL = {
  wikipedia: { zh: r => `英文维基百科“${r.title}”`, en: r => `English Wikipedia, “${r.title}”`, de: r => `englische Wikipedia, „${r.title}“` },
  schwab: { zh: () => '施瓦布原文', en: () => 'Schwab’s text', de: () => 'Schwabs Text' },
  homer: { zh: r => `荷马${r.work === 'iliad' ? '《伊利亚特》' : '《奥德赛》'}第 ${r.book} 卷（巴特勒英译本，维基文库）`, en: r => `Homer, ${r.work === 'iliad' ? 'Iliad' : 'Odyssey'}, Book ${r.book} (Butler’s translation, Wikisource)`, de: r => `Homer, ${r.work === 'iliad' ? 'Ilias' : 'Odyssee'}, ${r.book}. Gesang (englische Übersetzung von Butler, Wikisource)` },
};
const AIBIO = { zh: s => `本小传由 AI 根据以下资料撰写：${s}。可能有错误，以正文为准。`, en: s => `Short biography written by AI from ${s}. It may contain errors; the text of the book is authoritative.`, de: s => `Kurzbiografie von einer KI verfasst nach: ${s}. Sie kann Fehler enthalten; maßgeblich ist der Text des Buches.` };
const AILIC = { zh: `维基百科内容采用 ${LICENSE} 许可。`, en: ` Wikipedia content is licensed under ${LICENSE}.`, de: ` Wikipedia-Inhalte stehen unter ${LICENSE}.` };
function aiBioNote(e) {
  const refs = e.bio_refs || [], wiki = refs.some(r => r.kind === 'wikipedia');
  return LANGS.map(l => {
    const list = refs.map(r => { const t = esc(REFL[r.kind][l](r)); return r.url ? `<a href="${esc(r.url)}" rel="noopener">${t}</a>` : t; }).join(l === 'zh' ? '、' : ', ');
    return `<p class="muted" data-l="${l}" lang="${l}">${AIBIO[l](list)}${wiki ? AILIC[l] : ''}</p>`;
  }).join('');
}
const bioNote = (l, x) => `<p class="muted" data-l="${l}" lang="${l}">${(x.translated ? NOTE[l].tr : NOTE[l].own)(esc(x.url))}（${LICENSE}）</p>`.replace(l === 'zh' ? '' : /（|）/g, m => l === 'zh' ? m : (m === '（' ? ' (' : ')'));

// same-name entities (split homonyms): related entries that share the German primary name; shown with their qualifiers
const qual = (e, l) => e.qualifier?.[l] ? (l === 'zh' ? `（${e.qualifier[l]}）` : ` (${e.qualifier[l]})`) : '';
const nameOf = (e, l) => e.names[l].primary + qual(e, l);
const entLinks = (ids, ents) => LANGS.map(l => `<span data-l="${l}" lang="${l}">${ids.map(id => ents.get(id)).filter(Boolean).map(x => `<a href="${BASE}/entity/${x.id}/">${esc(nameOf(x, l))}</a>`).join(l === 'zh' ? '、' : ', ')}</span>`).join('');
const typeBadge = e => `<span class="badge">${TYPE[e.type] ? tri(TYPE[e.type]) : esc(e.type)}</span>`;
// snippet of one language around the first mention of id (or the paragraph start), mention in <mark>
function mentionSnippet(raw, id, l) {
  let plain = '', at = -1, len = 0, last = 0, m;
  MARK.lastIndex = 0;
  while ((m = MARK.exec(raw))) {
    plain += raw.slice(last, m.index);
    if (at < 0 && m[1] === id) { at = plain.length; len = m[2].length; }
    plain += m[2]; last = MARK.lastIndex;
  }
  plain += raw.slice(last);
  const [before, after] = l === 'zh' ? [30, 60] : [70, 140];
  let a = Math.max(0, (at < 0 ? 0 : at) - before), b = Math.min(plain.length, (at < 0 ? 0 : at + len) + after);
  if (l !== 'zh') {
    if (a > 0) { const sp = plain.indexOf(' ', a); if (sp > -1 && sp < (at < 0 ? a + 20 : at)) a = sp + 1; }
    if (b < plain.length) { const sp = plain.lastIndexOf(' ', b); if (sp > (at < 0 ? 0 : at + len)) b = sp; }
  }
  const pre = (a > 0 ? '…' : ''), post = (b < plain.length ? '…' : '');
  if (at < 0) return pre + esc(plain.slice(a, b)) + post;
  return pre + esc(plain.slice(a, at)) + `<mark>${esc(plain.slice(at, at + len))}</mark>` + esc(plain.slice(at + len, b)) + post;
}
const paraNo = pid => +pid.split('-p')[1];
const paraLink = (ctx, pid) => { const u = ctx.unitOfPara.get(pid); return `<a href="${BASE}/read/${u.part}/${u.file}/#p-${pid}">${tri(u.title)} ¶${paraNo(pid)}</a>`; };

// event-only block: part of / episodes / people / places / passage range
function eventBlock(e, ents, ctx) {
  const rows = [];
  if (e.part_of && ents.get(e.part_of)) rows.push([t('partOf'), entLinks([e.part_of], ents)]);
  if (e.participants?.length) rows.push([t('participants'), entLinks(e.participants, ents)]);
  if (e.places?.length) rows.push([t('evPlaces'), entLinks(e.places, ents)]);
  if (e.span) rows.push([t('span'), `${paraLink(ctx, e.span.from)}${e.span.to !== e.span.from ? ` ${t('spanTo')} ${paraLink(ctx, e.span.to)}` : ''}`]);
  let out = `<dl class="facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const kids = (e.children || []).map(id => ents.get(id)).filter(Boolean);
  if (kids.length) out += `<h2>${t('subEvents')}</h2><ol class="sub-events">${kids.map(k => `<li><a href="${BASE}/entity/${k.id}/">${tri(Object.fromEntries(LANGS.map(l => [l, k.names[l].primary])))}</a></li>`).join('')}</ol>`;
  return out;
}

const REPO = 'https://github.com/MrWengKB/GreekMyths';
const issueUrl = (title, body) => `${REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
const triName = x => tri(Object.fromEntries(LANGS.map(l => [l, nameOf(x, l)])));

// where the name appears: grouped by part, one line per story with passage count and a snippet
function occBlock(e, ctx) {
  const list = ctx.occDetail.get(e.id) || [];
  if (!list.length) return `<h2>${t('occ')}</h2><p class="muted">${t('noOcc')}</p>`;
  const total = list.reduce((n, o) => n + o.pids.length, 0);
  const parts = [1, 2, 3].map(n => {
    const items = list.filter(o => o.u.part === n);
    if (!items.length) return '';
    return `<h3>${t('part' + n)}</h3><ul class="occ">${items.map(o => {
      const p = ctx.paraById.get(o.pids[0]);
      return `<li><a href="${BASE}/read/${o.u.part}/${o.u.file}/#p-${o.pids[0]}">${tri(o.u.title)}</a> <span class="muted">· ${tn('nParas', o.pids.length)}</span>`
        + `<div class="snip">${LANGS.map(l => `<div data-l="${l}" lang="${l}">${mentionSnippet(p[l] || p.de, e.id, l)}</div>`).join('')}</div></li>`;
    }).join('')}</ul>`;
  }).join('');
  return `<h2>${t('occ')} <span class="muted">${tn('nStories', list.length)} · ${tn('nParas', total)}</span></h2>${parts}`;
}

function relatedBlock(e, ents, ctx) {
  const ids = ctx.related.get(e.id) || [];
  if (!ids.length) return '';
  const groups = [['people', x => ['person', 'group', 'creature'].includes(x.type)], ['places', x => x.type === 'place'], ['events', x => x.type === 'event']];
  const rows = groups.map(([k, f]) => {
    const xs = ids.map(id => ents.get(id)).filter(x => x && f(x));
    return xs.length ? `<dt>${t(k)}</dt><dd>${xs.map(x => `<a href="${BASE}/entity/${x.id}/">${triName(x)}</a>`).join('<span class="sep"> · </span>')}</dd>` : '';
  }).join('');
  return `<h2>${t('related')}</h2><p class="muted">${t('relNote')}</p><dl class="facts">${rows}</dl>`;
}

function entityPage(e, occ, ents, ctx) {
  const homs = (e.related || []).map(id => ents.get(id)).filter(x => x && (x.names.de.primary === e.names.de.primary || x.names.en.primary === e.names.en.primary));
  const isEvent = e.type === 'event';
  const evs = (ctx.eventsOf.get(e.id) || []).map(id => ents.get(id));
  const body = `<h1>${tri({ zh: e.names.zh.primary, en: e.names.en.primary, de: e.names.de.primary })} ${typeBadge(e)}${isEvent || e.summary_source === 'ai' ? ` <span class="badge badge-ai">${t('aiTag')}</span>` : ''}</h1>
${e.qualifier ? `<p class="muted">${tri(e.qualifier)}</p>` : ''}
${homs.length ? `<p class="muted">${LANGS.map(l => `<span data-l="${l}" lang="${l}">${esc(UI.homonyms[l])}${homs.map(h => `<a href="${BASE}/entity/${h.id}/">${esc(h.names[l].primary + qual(h, l))}</a>`).join(l === 'zh' ? '、' : ', ')}</span>`).join('')}</p>` : ''}
<div class="names3">${LANGS.map(l => `<div lang="${l}"><div>${esc(e.names[l].primary)}</div><div class="muted">${esc((e.names[l].variants || []).join(', '))}</div></div>`).join('')}</div>
<div>${LANGS.map(l => e.summary?.[l] ? `<p data-l="${l}" lang="${l}">${esc(e.summary[l])}</p>` : `<p class="muted" data-l="${l}" lang="${l}">${PENDING[l]}</p>`).join('')}</div>
${isEvent ? `${tri(UI.aiSummary, 'p', ' class="muted"')}${eventBlock(e, ents, ctx)}` : ''}
${e.sources ? LANGS.map(l => e.summary[l] ? bioNote(l, e.sources[l]) : '').join('') : ''}
${e.summary_source === 'ai' ? aiBioNote(e) : ''}
${evs.length ? `<h2>${t(e.type === 'place' ? 'evAt' : 'evList')}</h2><ul>${evs.map(x => `<li><a href="${BASE}/entity/${x.id}/">${tri(Object.fromEntries(LANGS.map(l => [l, x.names[l].primary])))}</a></li>`).join('')}</ul>` : ''}
${relatedBlock(e, ents, ctx)}
${occBlock(e, ctx)}
<p class="muted report"><a href="${issueUrl(`Entity ${e.id}: `, `Entity: ${e.id}\nPage: ${SITE_URL}entity/${e.id}/\n\nWhat is wrong:\n`)}" rel="noopener">${t('report')}</a></p>`;
  const kind = TYPE[e.type]?.en || e.type;
  const lead = (e.summary?.en || '').split(/(?<=[.!?])\s+/)[0] || e.qualifier?.en || '';
  return page({ title: e.names.en.primary, path: `entity/${e.id}/`, desc: `${e.names.en.primary} (${e.names.de.primary}, ${e.names.zh.primary}), ${kind.toLowerCase()} in Gustav Schwab’s Greek myths. ${lead}`, body });
}

const SUBTYPE = {
  deity: { zh: '神', en: 'God', de: 'Gottheit' }, hero: { zh: '英雄', en: 'Hero', de: 'Held' }, heroine: { zh: '女英雄', en: 'Heroine', de: 'Heldin' },
  mortal: { zh: '凡人', en: 'Mortal', de: 'Sterblicher' }, monster: { zh: '怪物', en: 'Monster', de: 'Ungeheuer' }, king: { zh: '国王', en: 'King', de: 'König' },
  queen: { zh: '王后', en: 'Queen', de: 'Königin' }, nymph: { zh: '宁芙', en: 'Nymph', de: 'Nymphe' }, animal: { zh: '动物', en: 'Animal', de: 'Tier' },
  craftsman: { zh: '工匠', en: 'Craftsman', de: 'Handwerker' },
};
const kindOf = e => e.type === 'person' ? (SUBTYPE[e.subtype] ? e.subtype : 'person') : e.type;
const kindLabel = k => SUBTYPE[k] || TYPE[k];
const sortKey = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(the|der|die|das) /, '');

// /index/{people,places,events}/: sortable, filterable three-language table (js/index-table.js)
function indexPage(kind, ents, ctx) {
  const types = { people: ['person', 'group', 'creature'], places: ['place'], events: ['event'] }[kind];
  const pos = e => e.span ? ctx.pidPos.get(e.span.from) ?? 1e9 : 1e9;
  const list = [...ents.values()].filter(e => types.includes(e.type));
  if (kind === 'events') list.sort((a, b) => pos(a) - pos(b) || (a.order || 0) - (b.order || 0));
  else list.sort((a, b) => a.names.en.primary.localeCompare(b.names.en.primary));
  const withType = kind === 'people', ordered = kind === 'events';
  const rows = list.map((e, i) => {
    const q = [...LANGS.flatMap(l => [e.names[l].primary, ...(e.names[l].variants || [])]), e.pinyin || ''].join(' ');
    const n = ctx.occDetail.get(e.id)?.length || 0, k = kindOf(e);
    return `<tr data-o="${i}" data-de="${esc(sortKey(e.names.de.primary))}" data-en="${esc(sortKey(e.names.en.primary))}" data-zh="${esc(e.names.zh.primary)}" data-py="${esc((e.pinyin || '').toLowerCase())}" data-n="${n}" data-k="${k}" data-q="${esc(sortKey(q))}"${e.part_of ? ' class="sub"' : ''}>`
      + (ordered ? `<td class="num">${i + 1}</td>` : '')
      + `<td lang="de"><a href="${BASE}/entity/${e.id}/">${esc(nameOf(e, 'de'))}</a></td><td lang="zh"><a href="${BASE}/entity/${e.id}/">${esc(nameOf(e, 'zh'))}</a></td><td lang="en"><a href="${BASE}/entity/${e.id}/">${esc(nameOf(e, 'en'))}</a></td>`
      + (withType ? `<td>${kindLabel(k) ? tri(kindLabel(k)) : ''}</td>` : '')
      + `<td class="num">${n}</td></tr>`;
  }).join('');
  const kinds = withType ? [...new Set(list.map(kindOf))].filter(k => kindLabel(k)) : [];
  const th = (key, label, cls = '') => `<th${cls ? ` class="${cls}"` : ''}><button type="button" data-sort="${key}">${label}<span class="arrow" aria-hidden="true"></span></button></th>`;
  const head = (ordered ? th('o', '#', 'num') : '') + th('de', 'Deutsch') + th('zh', '中文') + th('en', 'English') + (withType ? `<th>${t('type')}</th>` : '') + th('n', t('stories'), 'num');
  const tools = `<div class="index-tools"><input type="search" class="index-filter" aria-label="Filter" data-ph-zh="${esc(UI.filter.zh)}" data-ph-en="${esc(UI.filter.en)}" data-ph-de="${esc(UI.filter.de)}">
${kinds.length ? `<div class="chips" role="group"><button type="button" data-kind="" aria-pressed="true">${t('all')}</button>${kinds.map(k => `<button type="button" data-kind="${k}" aria-pressed="false">${tri(kindLabel(k))}</button>`).join('')}</div>` : ''}
<span class="index-count muted" aria-live="polite"></span></div><nav class="letters" aria-label="Jump to letter"></nav>`;
  return page({ title: UI[kind].en, wide: true, scripts: ['index-table.js'], path: `index/${kind}/`, desc: `${UI[kind].en} in Gustav Schwab’s Greek myths: names in German, Chinese and English, with the stories they appear in.`, body: `<h1>${t(kind)}</h1>${tools}<table class="index-table" data-default="${ordered ? 'o' : 'lang'}"><thead><tr>${head}</tr></thead><tbody>${rows || `<tr><td colspan="5">${t('empty')}</td></tr>`}</tbody></table>` });
}

function build() {
  const units = loadUnits(), ents = loadEntities();
  for (const d of ['read', 'entity']) rmSync(join(ROOT, d), { recursive: true, force: true });

  // paragraph order (for event spans)
  const ctx = { pidPos: new Map(), unitOfPara: new Map(), eventsOf: new Map(), spanParas: new Map() };
  const allParas = [];
  for (const u of units) for (const p of u.paragraphs) { ctx.pidPos.set(p.id, allParas.length); ctx.unitOfPara.set(p.id, u); allParas.push(p); }
  // occurrences: scan every [[id|…]] in every language; events occur in the paragraphs of their span
  const occ = new Map();
  for (const u of units) {
    const ids = new Set();
    for (const p of u.paragraphs) for (const l of LANGS) for (const m of (p[l] || '').matchAll(MARK)) ids.add(m[1]);
    for (const id of ids) occ.set(id, [...(occ.get(id) || []), u]);
  }
  for (const e of ents.values()) if (e.type === 'event') {
    for (const id of [...(e.participants || []), ...(e.places || [])]) ctx.eventsOf.set(id, [...(ctx.eventsOf.get(id) || []), e.id]);
    const a = ctx.pidPos.get(e.span?.from), b = ctx.pidPos.get(e.span?.to);
    if (a == null || b == null) { console.log(`event ${e.id}: bad span`); continue; }
    const ps = allParas.slice(a, b + 1);
    ctx.spanParas.set(e.id, new Set(ps.map(p => p.id)));
    occ.set(e.id, [...new Set(ps.map(p => ctx.unitOfPara.get(p.id)))]);
  }
  // per entity: stories (units) with the tagged paragraph ids; events use their span
  ctx.paraById = new Map(allParas.map(p => [p.id, p]));
  ctx.occDetail = new Map();
  for (const u of units) {
    const per = new Map();
    for (const p of u.paragraphs) {
      const ids = new Set();
      for (const l of LANGS) for (const m of (p[l] || '').matchAll(MARK)) ids.add(m[1]);
      for (const id of ids) per.set(id, [...(per.get(id) || []), p.id]);
    }
    for (const [id, pids] of per) ctx.occDetail.set(id, [...(ctx.occDetail.get(id) || []), { u, pids }]);
  }
  for (const [id, set] of ctx.spanParas) {
    const byUnit = new Map();
    for (const pid of set) { const u = ctx.unitOfPara.get(pid); byUnit.set(u, [...(byUnit.get(u) || []), pid]); }
    ctx.occDetail.set(id, [...byUnit].map(([u, pids]) => ({ u, pids })));
  }
  // related: manual "related" first, then names sharing the most stories (weighted against very common names)
  const unitsOf = new Map([...ctx.occDetail].map(([id, l]) => [id, new Set(l.map(o => o.u.id))]));
  const byUnit = new Map();
  for (const [id, us] of unitsOf) for (const uid of us) byUnit.set(uid, [...(byUnit.get(uid) || []), id]);
  ctx.related = new Map();
  for (const e of ents.values()) {
    const mine = unitsOf.get(e.id) || new Set(), shared = new Map();
    for (const uid of mine) for (const o of byUnit.get(uid) || []) if (o !== e.id) shared.set(o, (shared.get(o) || 0) + 1);
    const min = mine.size <= 2 ? 1 : 2;
    const auto = [...shared].filter(([, n]) => n >= min).map(([o, n]) => [o, n / Math.sqrt(unitsOf.get(o).size)]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12).map(x => x[0]);
    const manual = (e.related || []).filter(id => ents.has(id) && ents.get(id).names.de.primary !== e.names.de.primary);
    ctx.related.set(e.id, [...new Set([...manual, ...auto])]);
  }
  // events listed on a person/place page in story order
  const evPos = id => ctx.pidPos.get(ents.get(id).span?.from) ?? 1e9;
  for (const [k, v] of ctx.eventsOf) ctx.eventsOf.set(k, v.sort((x, y) => evPos(x) - evPos(y)));

  units.forEach((u, i) => write(`read/${u.part}/${u.file}/index.html`, readPage(u, ents, units[i - 1], units[i + 1], ctx)));
  for (const e of ents.values()) write(`entity/${e.id}/index.html`, entityPage(e, occ, ents, ctx));
  for (const k of ['people', 'places', 'events']) write(`index/${k}/index.html`, indexPage(k, ents, ctx));

  const unitList = n => `<ol class="toc-list">${units.filter(u => u.part === n).map(u => `<li><a href="${BASE}/read/${n}/${u.file}/">${tri(u.title)}</a></li>`).join('') || `<li class="muted">${t('empty')}</li>`}</ol>`;
  const parts = [1, 2, 3].map(n => `<h2 id="part${n}"><a href="${BASE}/toc/${n}/">${t('part' + n)}</a></h2>${unitList(n)}`).join('');
  write('toc/index.html', page({ title: UI.toc.en, path: 'toc/', body: `<h1>${t('toc')}</h1>${parts}` }));
  for (const n of [1, 2, 3]) {
    const others = [1, 2, 3].filter(m => m !== n).map(m => `<a href="${BASE}/toc/${m}/">${t('part' + m)}</a>`).join(' · ');
    write(`toc/${n}/index.html`, page({ title: UI['part' + n].en, path: `toc/${n}/`, body: `<p class="muted"><a href="${BASE}/toc/">${t('toc')}</a></p><h1>${t('part' + n)}</h1>${unitList(n)}<p class="muted">${others}</p>` }));
  }

  write('index.html', page({ title: SITE.en, path: '', body: `<div class="hero"><h1 class="title-img">${titleImgs()}</h1>${tri(UI.intro, 'p')}</div>
<div class="part-buttons">${[1, 2, 3].map(n => `<a href="${BASE}/toc/${n}/">${t('part' + n)}</a>`).join('')}</div>
<p>${['people', 'places', 'events'].map(k => `<a href="${BASE}/index/${k}/">${t(k)}</a>`).join(' · ')}</p>` }));

  write('search/index.html', page({ title: UI.search.en, wide: true, path: 'search/', body: `<h1>${t('search')}</h1>
<form class="search-page" role="search" action="./"><input type="search" name="q" id="search-q" aria-label="Search" autocomplete="off"><button type="submit">${t('search')}</button></form>
<p class="muted search-hint">${t('searchHint')}</p>
<div id="search-status" class="muted" aria-live="polite"></div>
<div id="search-filters"></div>
<div id="search-results"></div>` }));
  writeSearchData(units, ents, ctx);
  writeSitemap(units, ents);
  write('about/index.html', page({ title: UI.about.en, path: 'about/', body: aboutBody(units) }));

  // lightweight entity data for preview cards
  const lite = {};
  for (const e of ents.values()) lite[e.id] = { type: e.type, names: Object.fromEntries(LANGS.map(l => [l, e.names[l].primary])), summary: Object.fromEntries(LANGS.map(l => [l, (e.summary?.[l] || '').split(/(?<=[.。!?])\s*/)[0] || e.qualifier?.[l] || ''])) };
  write('data/entities-lite.json', JSON.stringify(lite));
  console.log(`built: ${units.length} units, ${ents.size} entities`);
}
// ---- search data (js/search-core.js reads it): data/search/entities.json + one text shard per part ----
const plain = s => (s || '').replace(MARK, '$2');
function writeSearchData(units, ents, ctx) {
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
    const o = { id: e.id, t: e.type, n, c: count.get(e.id) || ctx.spanParas.get(e.id)?.size || 0 };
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
  const paths = ['', 'toc/', 'toc/1/', 'toc/2/', 'toc/3/', 'index/people/', 'index/places/', 'index/events/', 'about/', 'search/',
    ...units.map(u => `read/${u.part}/${u.file}/`), ...[...ents.keys()].sort().map(id => `entity/${id}/`)];
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(p => `<url><loc>${SITE_URL}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
  write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}sitemap.xml\n`);
}

build();
