/**
 * ClassOS｜f60：清空 📒 聯絡簿 2027-02-11～06-30「攜帶物品」「提醒事項」的 7 月舊範本
 * （老師 2026-12-26 指示）。作業、發布、日期不動；寫完重撈比對。
 * 防護：已勾發布或日期已過的列 → 整批停下。Actions log 公開：只印日期與統計。
 */
import { queryAll, updatePage, propText, forEachThrottled, isExecute } from "./lib/notion.mjs";

const DS = "12825acc-e6b6-4273-afdf-a505f6b36ad3";
const COLS = ["攜帶物品", "提醒事項"];
const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const day = (p) => propText(p, "日期").slice(0, 10);
const term = async () => (await queryAll(DS)).filter((p) => day(p) >= "2027-02-11" && day(p) <= "2027-06-30");

const before = await term();
const bad = before.filter((p) => p.properties["發布"]?.checkbox || day(p) <= today);
if (bad.length) { console.error(`❌ 停下，未寫入：${bad.map(day).join(" ")}`); process.exit(1); }
const plan = before.filter((p) => COLS.some((c) => propText(p, c)));
console.log(`下學期 ${before.length} 列，需清 ${plan.length} 列`);
if (!isExecute()) { console.log("✅ dry-run 結束，未寫入"); process.exit(0); }

const { ok, fail } = await forEachThrottled(plan, (p) =>
  updatePage(p.id, Object.fromEntries(COLS.map((c) => [c, { rich_text: [] }]))));
const after = await term();
const left = after.filter((p) => COLS.some((c) => propText(p, c))).map(day);
const hw = new Map(before.map((p) => [p.id, propText(p, "作業")]));
const moved = after.filter((p) => hw.get(p.id) !== propText(p, "作業")).map(day);
console.log(`寫入成功 ${ok.length}／失敗 ${fail.length}；回讀：還有內容 ${left.length} 列，作業被動到 ${moved.length} 列`);
if (fail.length || left.length || moved.length || after.length !== before.length) process.exit(1);
console.log("✅ 全部清空並回讀確認");
