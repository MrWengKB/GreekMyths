# GreekMyths

施瓦布《古典古代最美的传说》三语（德/中/英）静态网站。`node build/build.mjs` 生成站点，`node build/check.mjs` 检查（错误使退出码非零；警告加 `--verbose` 看全部；含搜索验收查询，也可单独跑 `node build/test-search.mjs`）。无 npm 依赖。
实体存为 `content/entities/{id}.json`（含 `wikipedia` 与 `pinyin` 字段）。

外部资源：只有 Google Fonts 的 Noto Serif SC（中文字体）和 Google Analytics；脚本和搜索库均本地托管。
