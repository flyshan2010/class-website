/**
 * ClassOS｜f59：把老師確認過的「四下（115 下）聯絡簿作業對照表」寫進 Notion 📒 聯絡簿
 *
 * 只寫「作業」一欄；攜帶物品、提醒事項、發布一律不動（f13 會連那些一起覆寫，所以另寫一支）。
 * 防護：找不到列、同日兩列、日期已過、該列已勾發布 → 整批停下，不寫任何一列。
 * 寫完重撈整庫逐日比對，有一天不同就以失敗結束。
 *
 * 來源 data/115-2-homework.json 由 ClassOS_v3.5_藍圖/工具/hw_4b.py 產生。
 * 用法：MODE=dry-run|execute（走 .github/workflows/classos-phase-f.yml）
 * ⚠️ Actions log 公開：只印日期與統計。
 */
import { readFile } from "node:fs/promises";
import { queryAll, updatePage, propText, forEachThrottled, isExecute } from "./lib/notion.mjs";

const DS = "12825acc-e6b6-4273-afdf-a505f6b36ad3";
const { days } = JSON.parse(await readFile(new URL("./data/115-2-homework.json", import.meta.url), "utf8"));
const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

const index = async () => {
  const m = new Map();
  for (const p of await queryAll(DS)) {
    const d = propText(p, "日期").slice(0, 10);
    if (d) m.set(d, [...(m.get(d) ?? []), p]);
  }
  return m;
};

const before = await index();
const bad = [];
for (const { date } of days) {
  const rows = before.get(date) ?? [];
  if (rows.length !== 1) bad.push(`${date} 有 ${rows.length} 列`);
  else if (rows[0].properties["發布"]?.checkbox) bad.push(`${date} 已勾發布`);
  if (date <= today) bad.push(`${date} 日期已過`);
}
if (bad.length) { console.error(`❌ 停下，未寫入：\n${bad.join("\n")}`); process.exit(1); }

const plan = days.filter((d) => propText(before.get(d.date)[0], "作業") !== d.hw);
console.log(`對照表 ${days.length} 天，需改 ${plan.length} 天：${plan.map((d) => d.date.slice(5)).join(" ")}`);
if (!isExecute()) { console.log("✅ dry-run 結束，未寫入"); process.exit(0); }

const { ok, fail } = await forEachThrottled(plan, (d) =>
  updatePage(before.get(d.date)[0].id, { "作業": { rich_text: [{ text: { content: d.hw } }] } }));
console.log(`寫入成功 ${ok.length}／失敗 ${fail.length}`);

const after = await index();
const diff = days.filter((d) => propText(after.get(d.date)?.[0] ?? {}, "作業") !== d.hw).map((d) => d.date);
const side = days.filter((d) => ["攜帶物品", "提醒事項"].some((k) =>
  propText(after.get(d.date)[0], k) !== propText(before.get(d.date)[0], k))).map((d) => d.date);
console.log(`回讀：不同 ${diff.length} 天 ${diff.join(" ")}／其他欄位被動到 ${side.length} 天`);
if (fail.length || diff.length || side.length) process.exit(1);
console.log("✅ 全部寫入並回讀相同");
