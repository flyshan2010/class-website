// 📚 觀念複習卡第二版檢查（assets/js/review-easy/*.js ↔ data/review-cards.json）
//   node scripts/review-easy-check.mjs          列出還沒有第二版的卡、Notion 改過而退回舊版的卡
//   node scripts/review-easy-check.mjs --stamp  第二版內容已照 Notion 新內容改好後，重蓋指紋 src
import { readFileSync, writeFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const FILES = { 國語: "chinese", 數學: "math", 社會: "social" };
const PARTIAL = new Set(["國語"]); // 還在陸續改寫的科目：沒有第二版的卡先不算問題，整科做完就拿掉
const load = f => import("data:text/javascript;base64," + readFileSync(new URL(`assets/js/review-easy/${f}.js`, root)).toString("base64"));
const lib = await load("lib");
const cards = JSON.parse(readFileSync(new URL("data/review-cards.json", root), "utf8")).cards;
const stamp = process.argv.includes("--stamp");
let bad = 0;
for (const [subject, f] of Object.entries(FILES)) {
  const easy = new Map((await load(f)).default(lib).map(c => [c.n, c]));
  const src = new Map(cards.filter(c => c.subject === subject).map(c => [c.name, lib.finger(c.sections)]));
  const none = PARTIAL.has(subject) ? [] : [...src.keys()].filter(n => !easy.has(n)), gone = [...easy.keys()].filter(n => !src.has(n));
  const old = [...src].filter(([n, h]) => easy.has(n) && easy.get(n).src !== h).map(([n]) => n);
  if (stamp && old.length) {
    const url = new URL(`assets/js/review-easy/${f}.js`, root);
    let s = readFileSync(url, "utf8");
    for (const n of old) {
      const re = new RegExp(`^\\{n:"${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}",(src:"\\w+",)?`, "gm");
      if ((s.match(re) || []).length !== 1) throw new Error(`找不到卡名：${n}`);
      s = s.replace(re, () => `{n:"${n}",src:"${src.get(n)}",`);
    }
    writeFileSync(url, s);
    console.log(`${subject}：重蓋 ${old.length} 張`);
    continue;
  }
  console.log(`${subject}：Notion ${src.size} 張、第二版 ${easy.size} 張`);
  for (const [label, list] of [["沒有第二版（顯示 Notion 原文）", none], ["Notion 改過，退回顯示 Notion 原文", old], ["Notion 已無此卡", gone]]) if (list.length) { bad += list.length; console.log(`  ⚠️ ${label}：${list.join("、")}`); }
}
if (!stamp) console.log(bad ? `共 ${bad} 張要處理` : "✓ 全部一致");
process.exitCode = bad ? 1 : 0;
