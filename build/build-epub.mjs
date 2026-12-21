// Build Chinese-only EPUB 3 (with EPUB 2 NCX fallback). No npm dependencies.
// Run from repo root: node build/build-epub.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync, copyFileSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_EPUB = join(ROOT, 'greekmyths-zh.epub');
const COVER_SRC = join(ROOT, 'img/ebookcover-zh.png');

const BOOK_ID = 'urn:uuid:7c9e6679-7425-40de-944b-e07fc1f90ae7';
const BOOK_TITLE = '古希腊神话与传说';
const BOOK_AUTHOR = '古斯塔夫·施瓦布';
const BOOK_DESC = '古斯塔夫·施瓦布《古典古代最美的传说》中文译文，包含全部三部分正文篇目。';

const PARTS = [
  { num: 1, title: '第一部分：特洛伊战争之前', label: '第一部分', subtitle: '特洛伊战争之前' },
  { num: 2, title: '第二部分：特洛伊传说', label: '第二部分', subtitle: '特洛伊传说' },
  { num: 3, title: '第三部分：返乡与埃涅阿斯', label: '第三部分', subtitle: '返乡与埃涅阿斯' },
];

const MARK = /\[\[([a-z0-9-]+)\|([^\]]+)\]\]/g;
const stripMarks = s => String(s || '').replace(MARK, '$2');
const escXml = s => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

function loadUnitsByPart() {
  const byPart = new Map();
  for (const part of PARTS) {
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
          title: stripMarks(u.title?.zh || '').trim(),
          paragraphs: (u.paragraphs || []).map(p => stripMarks(p.zh || '').trim()).filter(Boolean),
        });
      }
    }
    byPart.set(part.num, list);
  }
  return byPart;
}

function xhtmlDoc({ title, cssHref, bodyClass = '', body }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-CN" lang="zh-CN">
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

const BOOK_CSS = `@charset "UTF-8";

body {
  font-family: "Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", "STSong", "SimSun", serif;
  line-height: 1.8;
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
  letter-spacing: 0.2em;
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
  text-indent: 2em;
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

function build() {
  if (!existsSync(COVER_SRC)) {
    throw new Error(`Cover image not found: ${COVER_SRC}`);
  }
  const byPart = loadUnitsByPart();
  const allUnits = PARTS.flatMap(p => byPart.get(p.num));
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  const work = mkdtempSync(join(tmpdir(), 'greekmyths-epub-'));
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
    copyFileSync(COVER_SRC, join(imagesDir, 'ebookcover-zh.png'));
    writeFileSync(join(stylesDir, 'book.css'), BOOK_CSS);

    // 4. Cover XHTML
    writeFileSync(
      join(oebps, 'cover.xhtml'),
      xhtmlDoc({
        title: BOOK_TITLE,
        cssHref: 'styles/book.css',
        bodyClass: 'cover-page',
        body: `  <section epub:type="cover" class="cover-wrap">
    <img src="images/ebookcover-zh.png" alt="${escXml(BOOK_TITLE)}"/>
  </section>`,
      })
    );

    // 5. Part divider pages & chapter pages
    for (const part of PARTS) {
      writeFileSync(
        join(textDir, `part-${part.num}.xhtml`),
        xhtmlDoc({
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
        const paras = u.paragraphs.map(p => `    <p>${escXml(p)}</p>`).join('\n');
        writeFileSync(
          join(oebps, u.href),
          xhtmlDoc({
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
    const navItems = PARTS.map(part => {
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
        title: '目录',
        cssHref: 'styles/book.css',
        body: `  <nav epub:type="toc" id="toc">
    <h1>目录</h1>
    <ol>
${navItems}
    </ol>
  </nav>`,
      })
    );

    // 7. EPUB 2 NCX (toc.ncx) - 2-level TOC
    let playOrder = 1;
    const ncxPoints = PARTS.map(part => {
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
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1" xml:lang="zh-CN">
  <head>
    <meta name="dtb:uid" content="${BOOK_ID}"/>
    <meta name="dtb:depth" content="2"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escXml(BOOK_TITLE)}</text></docTitle>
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
      `    <item id="cover-image" href="images/ebookcover-zh.png" media-type="image/png" properties="cover-image"/>`,
      `    <item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`,
    ];
    const spineItems = [
      `    <itemref idref="cover"/>`,
      `    <itemref idref="nav"/>`,
    ];
    for (const part of PARTS) {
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
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="zh-CN">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${BOOK_ID}</dc:identifier>
    <dc:title>${escXml(BOOK_TITLE)}</dc:title>
    <dc:creator>${escXml(BOOK_AUTHOR)}</dc:creator>
    <dc:language>zh-CN</dc:language>
    <dc:description>${escXml(BOOK_DESC)}</dc:description>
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
    <reference type="cover" title="封面" href="cover.xhtml"/>
    <reference type="toc" title="目录" href="nav.xhtml"/>
    <reference type="text" title="正文" href="text/part-1.xhtml"/>
  </guide>
</package>
`
    );

    // 9. Package as EPUB zip (mimetype first, stored uncompressed)
    if (existsSync(OUT_EPUB)) rmSync(OUT_EPUB);
    execFileSync('zip', ['-0', '-X', OUT_EPUB, 'mimetype'], { cwd: work, stdio: 'pipe' });
    execFileSync('zip', ['-r', '-X', '-9', OUT_EPUB, 'META-INF', 'OEBPS'], { cwd: work, stdio: 'pipe' });

    console.log(`Built ${OUT_EPUB}: ${PARTS.length} parts, ${allUnits.length} chapters`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

build();
