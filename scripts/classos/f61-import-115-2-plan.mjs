/**
 * ClassOS｜f61：把老師確認過的「四下（115 下）每日課程進度」草案第 2 版寫進 Notion 📅 每日課程進度
 *
 * 只新增列，不改、不刪任何既有列。
 * 防護：這 100 天只要有一天已有列、學年與日期算出來的不同、資料筆數不對 → 整批停下，一列都不寫。
 *       所以重跑一定會停（列已存在），不會重複建列。
 * 單元連結：只掛「年段＝四下」且教材列已存在的課次；同一格有兩行時，要兩份都在才掛（否則會錯位）。
 *       之後教材上線，跑 f21 補連結。
 * 寫完重撈整庫，逐列逐欄比對（含單元連結），並確認既有列一列都沒變。
 *
 * 來源 data/115-2-daily-plan.json 由 ClassOS_v3.5_藍圖/工具/dp_4b.py 產生。
 * 用法：MODE=dry-run|execute（走 .github/workflows/classos-phase-f.yml）
 * ⚠️ Actions log 公開：只印日期、課次代碼與統計。
 */
import { readFile } from "node:fs/promises";
import { api, queryAll, propText, forEachThrottled, isExecute, DS } from "./lib/notion.mjs";
import { academicYearValue } from "./lib/academic-year.mjs";

const SUBJECTS = ["國語", "數學", "社會"];
const CODE_RE = /(?:^|\s)((?:國|數|社)[A-Za-z]*\d+(?:-\d+)*[A-Za-z]?)(?=\s|$)/;   // 與 f21 同一規則
const { days } = JSON.parse(await readFile(new URL("./data/115-2-daily-plan.json", import.meta.url), "utf8"));
const relIds = (p, n) => (p.properties?.[n]?.relation ?? []).map((r) => r.id);

// ── 教學單元（四下）：課次代碼 → 頁面 id ──
const byCode = new Map();
const dup = [];
for (const p of await queryAll(DS.lessons)) {
  if (propText(p, "年段") !== "四下") continue;
  const code = (CODE_RE.exec(propText(p, "單元")) ?? [])[1];
  if (!code) continue;
  if (byCode.has(code)) dup.push(code); else byCode.set(code, p.id);
}

// ── 每一列要寫的值 ──
const want = days.map((d) => {
  const v = { "日期": d.title, "上課日": d.date, "週次": String(d.week), "學年": d.year, "放假": String(d.holiday), "重要行事": d.note };
  const rel = {};
  for (const s of SUBJECTS) {
    v[`${s}進度`] = d[s].map((x) => x.text).join("\n");
    const ids = d[s].map((x) => byCode.get(x.code));
    rel[`${s}單元`] = ids.length && ids.every(Boolean) ? ids : [];
  }
  return { date: d.date, v, rel };
});

// ── 寫入前檢查 ──
const before = await queryAll(DS.dailyPlan);
const dates = new Set(days.map((d) => d.date));
const bad = [];
if (days.length !== 100 || dates.size !== 100) bad.push(`資料應為 100 天，實際 ${days.length}／不重複 ${dates.size}`);
for (const p of before) {
  if (dates.has(propText(p, "上課日")) || dates.has(propText(p, "日期").slice(0, 10))) bad.push(`${propText(p, "上課日")} 已有列`);
}
for (const d of days) if (String(academicYearValue(d.date)) !== d.year) bad.push(`${d.date} 學年不符`);
for (const c of dup) bad.push(`四下教學單元 ${c} 有兩列`);
if (bad.length) { console.error(`❌ 停下，未寫入：\n${bad.join("\n")}`); process.exit(1); }

const linked = want.flatMap((w) => Object.values(w.rel).filter((r) => r.length));
console.log(`既有 ${before.length} 列；待新增 ${want.length} 列（${days[0].date}～${days.at(-1).date}），日期衝突 0`);
console.log(`四下教材列 ${byCode.size} 個：${[...byCode.keys()].sort().join(" ")}；會掛上連結 ${linked.length} 格`);
if (!isExecute()) { console.log("✅ dry-run 結束，未寫入"); process.exit(0); }

// ── 寫入 ──
const rt = (s) => (s ? [{ type: "text", text: { content: s } }] : []);
const { ok, fail } = await forEachThrottled(want, ({ v, rel }) => {
  const properties = {
    "日期": { title: rt(v["日期"]) },
    "上課日": { date: { start: v["上課日"] } },
    "週次": { number: Number(v["週次"]) },
    "學年": { select: { name: v["學年"] } },
    "放假": { checkbox: v["放假"] === "true" },
  };
  for (const k of ["重要行事", ...SUBJECTS.map((s) => `${s}進度`)]) if (v[k]) properties[k] = { rich_text: rt(v[k]) };
  for (const [k, ids] of Object.entries(rel)) if (ids.length) properties[k] = { relation: ids.map((id) => ({ id })) };
  return api("POST", "/pages", { parent: { type: "data_source_id", data_source_id: DS.dailyPlan }, properties });
});
console.log(`新增成功 ${ok.length}／失敗 ${fail.length}`);
for (const f of fail) console.error(`  ❌ ${f.item.date} ${f.error ?? f.r?.json?.code ?? ""}`);

// ── 回讀（剛寫完可能少一兩列，最多等三次）──
let after;
for (let i = 0; i < 3; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  after = await queryAll(DS.dailyPlan);
  if (after.length >= before.length + ok.length) break;
}
const diff = [];
for (const w of want) {
  const rows = after.filter((p) => propText(p, "上課日") === w.date);
  if (rows.length !== 1) { diff.push(`${w.date} 有 ${rows.length} 列`); continue; }
  for (const [k, x] of Object.entries(w.v)) if (propText(rows[0], k) !== x) diff.push(`${w.date} ${k}`);
  for (const [k, x] of Object.entries(w.rel)) if (relIds(rows[0], k).join() !== x.join()) diff.push(`${w.date} ${k}`);
}
const stamp = new Map(after.map((p) => [p.id, p.last_edited_time]));
const touched = before.filter((p) => stamp.get(p.id) !== p.last_edited_time).map((p) => propText(p, "上課日"));
console.log(`回讀：全庫 ${after.length} 列；${want.length} 列逐欄比對，不同 ${diff.length} 處 ${diff.join("、")}`);
console.log(`既有列有變動 ${touched.length} 列 ${touched.join(" ")}`);
if (fail.length || diff.length) process.exit(1);
console.log("✅ 全部寫入並回讀相同");
