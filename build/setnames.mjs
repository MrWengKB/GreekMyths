// Apply hand-written zh names + pinyin: node build/setnames.mjs file  (lines: id|zh|pinyin)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
for (const l of readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean)) {
  const [id, zh, py] = l.split('|'), p = `content/entities/${id}.json`; if (!existsSync(p)) continue;
  const e = JSON.parse(readFileSync(p, 'utf8')); e.names.zh.primary = zh; e.pinyin = py;
  writeFileSync(p, JSON.stringify(e, null, 1) + '\n');
}
