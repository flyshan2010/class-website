#!/usr/bin/env node
/**
 * build-guide.mjs — 產生學生說明網頁 guide.html（整檔覆寫，不要手改 guide.html）
 *
 * 用法：node scripts/build-guide.mjs
 *   內容：scripts/guide-content.mjs（一題一答的學生版，老師 2026-12-25 定案）
 *   版型：scripts/lib/guide-blocks.mjs、assets/css/guide.css、assets/js/guide.js
 *
 * docs/學生操作手冊.md 是完整、詳細的規則正本；本頁是給學生看的精簡版。功能有改，兩邊都要改。
 * 產生前會核對：說明裡寫到的 [按鈕]，字樣要真的出現在班網或自學星圖的程式裡，對不到就停下來不寫檔。
 */
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { TOPICS, HOT, KEY_RULES } from "./guide-content.mjs";
import { buttons } from "./lib/guide-blocks.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const die = m => { console.error(`❌ ${m}`); process.exit(1); };

// ── 核對一：按鈕字樣 ──
const jsDir = path.join(ROOT, "assets/js");
const files = [path.join(ROOT, "data/site-config.json"),
  ...(await readdir(jsDir)).filter(f => f.endsWith(".js")).map(f => path.join(jsDir, f))];
let site = (await Promise.all(files.map(f => readFile(f, "utf8")))).join("\n");
const orbit = await readFile(path.join(ROOT, "../study-orbit/index.html"), "utf8").catch(() => "");
const plain = s => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}▶⏯]/gu, "").trim();
const missing = [...buttons].filter(b => { const t = plain(b) || b; return !site.includes(t) && !orbit.includes(t); });
if (missing.length) {
  const msg = `這些按鈕字樣在網站上找不到：${missing.join("、")}`;
  if (orbit) die(`${msg}（按鈕改名了就改 scripts/guide-content.mjs）`);
  console.warn(`⚠️ 找不到自學星圖 study-orbit/，沒辦法全部核對。${msg}`);
}

// ── 核對二：題目代號不重複、常見問題連得到 ──
const ids = TOPICS.flatMap(([t, , , , , , qs]) => [t, ...qs.map(q => `${t}-${q[0]}`)]);
if (new Set(ids).size !== ids.length) die("題目代號重複");
for (const [id] of HOT) if (!ids.includes(id)) die(`「大家最常問」連不到：${id}`);

const tag = k => k ? '<small class="gq-tag">🔑 要查詢碼</small>' : '<small class="gq-tag">不用查詢碼</small>';
const tiles = TOPICS.map(([id, e, t, a, s, k]) =>
  `<a class="gq-tile" href="#${id}" style="--a:${a};--s:${s}"><i>${e}</i><b>${t}</b>${tag(k)}</a>`).join("\n        ");
const item = (id, q) => `<details class="gq-q" name="${id}" id="${id}-${q[0]}"><summary>${q[1]}</summary><div class="gq-a">${q[2]}</div></details>`;
const views = TOPICS.map(([id, e, t, a, s, k, qs]) => {
  const help = qs.filter(q => q[3] === "help");
  return `    <section class="gq-view" id="${id}" style="--a:${a};--s:${s}" hidden>
      <a class="gq-back" href="#home">← 回到全部問題</a>
      <h2><i>${e}</i>${t}</h2>${tag(k)}
      ${qs.filter(q => q[3] !== "help").map(q => item(id, q)).join("\n      ")}${
      help.length ? `\n      <h3 class="gq-grp">🆘 遇到問題</h3>\n      ${help.map(q => item(id, q)).join("\n      ")}` : ""}
    </section>`;
}).join("\n");

// 沿用 bump-assets.mjs 蓋過的版本號，重建時不會把 ?v= 弄丟
const old = await readFile(path.join(ROOT, "guide.html"), "utf8").catch(() => "");
const v = old.match(/\?v=\d{8}-\d+/)?.[0] ?? "";

const html = `<!DOCTYPE html>
<!-- ⚠️ 本檔由 scripts/build-guide.mjs 產生，請勿手改；內容在 scripts/guide-content.mjs -->
<html lang="zh-TW">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>班級網站</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Huninn&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="assets/css/style.css${v}" />
  <link rel="stylesheet" href="assets/css/guide.css${v}" />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🏫</text></svg>" />
</head>
<body data-page-title="怎麼用這個網站">
  <header id="site-header" class="site-header"></header>
  <nav id="site-nav" class="site-nav"></nav>
  <main id="main"><div class="gq">
    <section id="home">
      <h2>❓ 你想做什麼？</h2>
      <div class="gq-tiles">
        ${tiles}
      </div>
      <div class="gq-hot"><h3>大家最常問</h3><div>${HOT.map(([h, t]) => `<a href="#${h}">${t}</a>`).join("")}</div></div>
      <div class="gq-rule"><h3>🔑 查詢碼是你的鑰匙</h3>${KEY_RULES}</div>
    </section>
${views}
  </div></main>
  <footer id="site-footer" class="site-footer"></footer>
  <script src="assets/js/common.js${v}"></script>
  <script src="assets/js/guide.js${v}"></script>
</body>
</html>
`;
await writeFile(path.join(ROOT, "guide.html"), html, "utf8");
console.log(`✅ guide.html 已產生（${TOPICS.length} 個主題、${ids.length - TOPICS.length} 題、${buttons.size} 個按鈕字樣核對過）`);
