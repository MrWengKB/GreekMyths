// Build Chinese / English EPUB 3 (with EPUB 2 NCX fallback). No npm dependencies.
// Run from repo root:
//   node build/build-epub.mjs        (builds zh and en)
//   node build/build-epub.mjs en     (builds en only)
//   node build/build-epub.mjs zh     (builds zh only)
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync, copyFileSync, mkdtempSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const CONFIGS = {
  zh: {
    lang: 'zh',
    xmlLang: 'zh-CN',
    bookId: 'urn:uuid:7c9e6679-7425-40de-944b-e07fc1f90ae7',
    title: '古希腊神话与传说',
    author: '古斯塔夫·施瓦布',
    desc: '古斯塔夫·施瓦布《古典古代最美的传说》中文译文，包含全部三部分正文篇目。',
    coverSrc: join(ROOT, 'img/ebookcover-zh.png'),
    outEpub: join(ROOT, 'greekmyths-zh.epub'),
    tocTitle: '目录',
    coverLabel: '封面',
    textLabel: '正文',
    fontFamily: '"Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", "STSong", "SimSun", serif',
    lineHeight: '1.8',
    paraIndent: '2em',
    parts: [
      { num: 1, title: '第一部分：特洛伊战争之前', label: '第一部分', subtitle: '特洛伊战争之前' },
      { num: 2, title: '第二部分：特洛伊传说', label: '第二部分', subtitle: '特洛伊传说' },
      { num: 3, title: '第三部分：返乡与埃涅阿斯', label: '第三部分', subtitle: '返乡与埃涅阿斯' },
    ],
  },
  en: {
    lang: 'en',
    xmlLang: 'en',
    bookId: 'urn:uuid:3b6f2d8e-9a41-4c23-8f52-1d7e9a3c4b10',
    title: 'Gods and Heroes of Ancient Greece',
    author: 'Gustav Schwab',
    desc: 'Gustav Schwab’s “Die schönsten Sagen des klassischen Altertums”: English translation, containing all three parts.',
    coverSrc: join(ROOT, 'img/ebookcover-en.png'),
    outEpub: join(ROOT, 'greekmyths-en.epub'),
    tocTitle: 'Contents',
    coverLabel: 'Cover',
    textLabel: 'Text',
    fontFamily: 'Georgia, "Palatino Linotype", "Book Antiqua", Palatino, serif',
    lineHeight: '1.6',
    paraIndent: '1.5em',
    parts: [
      { num: 1, title: 'Part 1: Before the Trojan War', label: 'Part 1', subtitle: 'Before the Trojan War' },
      { num: 2, title: 'Part 2: The Trojan Cycle', label: 'Part 2', subtitle: 'The Trojan Cycle' },
      { num: 3, title: 'Part 3: Homecomings and Aeneas', label: 'Part 3', subtitle: 'Homecomings and Aeneas' },
    ],
  },
};

const MARK = /\[\[([a-z0-9-]+)\|([^\]]+)\]\]/g;
const stripMarks = s => String(s || '').replace(MARK, '$2');
const escXml = s => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');
const formatPara = s => escXml(s).replace(/\r?\n/g, '<br/>');

function loadUnitsByPart(cfg) {
  const byPart = new Map();
  for (const part of cfg.parts) {
    const dir = join(ROOT, 'content/text', String(part.num));
    const list = [];
    if (existsSync(dir)) {
      for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
        const u = JSON.parse(readFileSync(join(dir, f), 'utf8'));
        const slug = f.replace(/\.json$/, '');
        list.push({
          part: part.num,
          slug,
          id: `ch-${part.num}-${slug}`,
          href: `text/${part.num}-${slug}.xhtml`,
          title: stripMarks(u.title?.[cfg.lang] || '').trim(),
          paragraphs: (u.paragraphs || []).map(p => stripMarks(p[cfg.lang] || '').trim()).filter(Boolean),
        });
      }
    }
    byPart.set(part.num, list);
  }
  return byPart;
}

function xhtmlDoc({ xmlLang, title, cssHref, bodyClass = '', body }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${xmlLang}" lang="${xmlLang}">
<head>
  <meta charset="UTF-8"/>
  <title>${escXml(title)}</title>
  <link rel="stylesheet" type="text/css" href="${cssHref}"/>
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
${body}
</body>
</html>
`;
}

function makeCss(cfg) {
  return `@charset "UTF-8";

body {
  font-family: ${cfg.fontFamily};
  line-height: ${cfg.lineHeight};
  margin: 0;
  padding: 0 0.5em;
  color: #1a1a1a;
}

body.cover-page {
  margin: 0;
  padding: 0;
  text-align: center;
}

.cover-wrap {
  margin: 0;
  padding: 0;
  text-align: center;
}

.cover-wrap img {
  max-width: 100%;
  max-height: 100%;
  height: auto;
  width: auto;
  display: block;
  margin: 0 auto;
}

body.part-page {
  text-align: center;
}

.part-header {
  margin-top: 32%;
}

.part-label {
  font-size: 1.05em;
  letter-spacing: 0.15em;
  color: #555555;
  margin: 0 0 0.8em 0;
  text-indent: 0;
  text-align: center;
}

.part-title {
  font-size: 1.75em;
  font-weight: bold;
  margin: 0;
  line-height: 1.4;
  text-align: center;
}

h1.chapter-title {
  font-size: 1.4em;
  font-weight: bold;
  line-height: 1.4;
  margin: 1.2em 0 1.2em 0;
  text-align: center;
}

section.chapter p {
  text-indent: ${cfg.paraIndent};
  margin: 0.45em 0;
  text-align: justify;
}

nav#toc h1 {
  font-size: 1.4em;
  text-align: center;
  margin: 1em 0 1.2em 0;
}

nav#toc ol {
  list-style-type: none;
  padding-left: 0;
  margin: 0;
}

nav#toc > ol > li {
  margin: 0 0 1.2em 0;
}

nav#toc > ol > li > a {
  font-weight: bold;
  font-size: 1.1em;
  color: #1a1a1a;
  text-decoration: none;
  display: inline-block;
  margin-bottom: 0.4em;
}

nav#toc > ol > li > ol {
  padding-left: 1.4em;
}

nav#toc > ol > li > ol > li {
  margin: 0.25em 0;
}

nav#toc > ol > li > ol > li > a {
  color: #2c2c2c;
  text-decoration: none;
}
`;
}

function buildLang(cfg) {
  if (!existsSync(cfg.coverSrc)) {
    throw new Error(`Cover image not found: ${cfg.coverSrc}`);
  }
  const coverName = basename(cfg.coverSrc);
  const byPart = loadUnitsByPart(cfg);
  const allUnits = cfg.parts.flatMap(p => byPart.get(p.num));
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  const work = mkdtempSync(join(tmpdir(), `greekmyths-epub-${cfg.lang}-`));
  try {
    const metaInf = join(work, 'META-INF');
    const oebps = join(work, 'OEBPS');
    const textDir = join(oebps, 'text');
    const stylesDir = join(oebps, 'styles');
    const imagesDir = join(oebps, 'images');
    for (const d of [metaInf, textDir, stylesDir, imagesDir]) mkdirSync(d, { recursive: true });

    // 1. mimetype (uncompressed, first entry in zip)
    writeFileSync(join(work, 'mimetype'), 'application/epub+zip', 'ascii');

    // 2. META-INF/container.xml
    writeFileSync(
      join(metaInf, 'container.xml'),
      `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`
    );

    // 3. Cover image & stylesheet
    copyFileSync(cfg.coverSrc, join(imagesDir, coverName));
    writeFileSync(join(stylesDir, 'book.css'), makeCss(cfg));

    // 4. Cover XHTML
    writeFileSync(
      join(oebps, 'cover.xhtml'),
      xhtmlDoc({
        xmlLang: cfg.xmlLang,
        title: cfg.title,
        cssHref: 'styles/book.css',
        bodyClass: 'cover-page',
        body: `  <section epub:type="cover" class="cover-wrap">
    <img src="images/${coverName}" alt="${escXml(cfg.title)}"/>
  </section>`,
      })
    );

    // 5. Part divider pages & chapter pages
    for (const part of cfg.parts) {
      writeFileSync(
        join(textDir, `part-${part.num}.xhtml`),
        xhtmlDoc({
          xmlLang: cfg.xmlLang,
          title: part.title,
          cssHref: '../styles/book.css',
          bodyClass: 'part-page',
          body: `  <section epub:type="part" class="part-header">
    <p class="part-label">${escXml(part.label)}</p>
    <h1 class="part-title">${escXml(part.subtitle)}</h1>
  </section>`,
        })
      );

      for (const u of byPart.get(part.num)) {
        const paras = u.paragraphs.map(p => `    <p>${formatPara(p)}</p>`).join('\n');
        writeFileSync(
          join(oebps, u.href),
          xhtmlDoc({
            xmlLang: cfg.xmlLang,
            title: u.title,
            cssHref: '../styles/book.css',
            body: `  <section epub:type="chapter" class="chapter">
    <h1 class="chapter-title">${escXml(u.title)}</h1>
${paras}
  </section>`,
          })
        );
      }
    }

    // 6. EPUB 3 Navigation Document (nav.xhtml) - 2-level TOC
    const navItems = cfg.parts.map(part => {
      const chLinks = byPart.get(part.num)
        .map(u => `          <li><a href="${u.href}">${escXml(u.title)}</a></li>`)
        .join('\n');
      return `      <li>
        <a href="text/part-${part.num}.xhtml">${escXml(part.title)}</a>
        <ol>
${chLinks}
        </ol>
      </li>`;
    }).join('\n');

    writeFileSync(
      join(oebps, 'nav.xhtml'),
      xhtmlDoc({
        xmlLang: cfg.xmlLang,
        title: cfg.tocTitle,
        cssHref: 'styles/book.css',
        body: `  <nav epub:type="toc" id="toc">
    <h1>${escXml(cfg.tocTitle)}</h1>
    <ol>
${navItems}
    </ol>
  </nav>`,
      })
    );

    // 7. EPUB 2 NCX (toc.ncx) - 2-level TOC
    let playOrder = 1;
    const ncxPoints = cfg.parts.map(part => {
      const partOrder = playOrder++;
      const chPoints = byPart.get(part.num).map(u => {
        const ord = playOrder++;
        return `      <navPoint id="nav-${u.id}" playOrder="${ord}">
        <navLabel><text>${escXml(u.title)}</text></navLabel>
        <content src="${u.href}"/>
      </navPoint>`;
      }).join('\n');
      return `    <navPoint id="nav-part-${part.num}" playOrder="${partOrder}">
      <navLabel><text>${escXml(part.title)}</text></navLabel>
      <content src="text/part-${part.num}.xhtml"/>
${chPoints}
    </navPoint>`;
    }).join('\n');

    writeFileSync(
      join(oebps, 'toc.ncx'),
      `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1" xml:lang="${cfg.xmlLang}">
  <head>
    <meta name="dtb:uid" content="${cfg.bookId}"/>
    <meta name="dtb:depth" content="2"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escXml(cfg.title)}</text></docTitle>
  <navMap>
${ncxPoints}
  </navMap>
</ncx>
`
    );

    // 8. Package Document (content.opf)
    const manifestItems = [
      `    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
      `    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
      `    <item id="style" href="styles/book.css" media-type="text/css"/>`,
      `    <item id="cover-image" href="images/${coverName}" media-type="image/png" properties="cover-image"/>`,
      `    <item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`,
    ];
    const spineItems = [
      `    <itemref idref="cover"/>`,
      `    <itemref idref="nav"/>`,
    ];
    for (const part of cfg.parts) {
      manifestItems.push(`    <item id="part-${part.num}" href="text/part-${part.num}.xhtml" media-type="application/xhtml+xml"/>`);
      spineItems.push(`    <itemref idref="part-${part.num}"/>`);
      for (const u of byPart.get(part.num)) {
        manifestItems.push(`    <item id="${u.id}" href="${u.href}" media-type="application/xhtml+xml"/>`);
        spineItems.push(`    <itemref idref="${u.id}"/>`);
      }
    }

    writeFileSync(
      join(oebps, 'content.opf'),
      `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${cfg.xmlLang}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${cfg.bookId}</dc:identifier>
    <dc:title>${escXml(cfg.title)}</dc:title>
    <dc:creator>${escXml(cfg.author)}</dc:creator>
    <dc:language>${cfg.xmlLang}</dc:language>
    <dc:description>${escXml(cfg.desc)}</dc:description>
    <meta property="dcterms:modified">${modified}</meta>
    <meta name="cover" content="cover-image"/>
  </metadata>
  <manifest>
${manifestItems.join('\n')}
  </manifest>
  <spine toc="ncx">
${spineItems.join('\n')}
  </spine>
  <guide>
    <reference type="cover" title="${escXml(cfg.coverLabel)}" href="cover.xhtml"/>
    <reference type="toc" title="${escXml(cfg.tocTitle)}" href="nav.xhtml"/>
    <reference type="text" title="${escXml(cfg.textLabel)}" href="text/part-1.xhtml"/>
  </guide>
</package>
`
    );

    // 9. Package as EPUB zip (mimetype first, stored uncompressed)
    if (existsSync(cfg.outEpub)) rmSync(cfg.outEpub);
    execFileSync('zip', ['-0', '-X', cfg.outEpub, 'mimetype'], { cwd: work, stdio: 'pipe' });
    execFileSync('zip', ['-r', '-X', '-9', cfg.outEpub, 'META-INF', 'OEBPS'], { cwd: work, stdio: 'pipe' });

    console.log(`Built ${cfg.outEpub}: ${cfg.parts.length} parts, ${allUnits.length} chapters`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const args = process.argv.slice(2);
const targets = args.length ? args : Object.keys(CONFIGS);
for (const lang of targets) {
  if (!CONFIGS[lang]) throw new Error(`Unknown lang: ${lang}`);
  buildLang(CONFIGS[lang]);
}
