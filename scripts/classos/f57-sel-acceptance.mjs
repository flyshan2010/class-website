/**
 * f57｜只讀驗收：某一週學習報告的 SEL 五能力（v11 程式判）是否照抄、上週分數有沒有接上、整週好習慣有沒有寫進觀察
 * ───────────────────────────────────────────────────────────────
 * 用法：classos-phase-f 選本支，week 填週次標籤（逐字等於 weeks.json 的「標籤」）。
 * 照 class-report SKILL 的做法重建一次：本週紀錄＋prev_sel（上週報告五能力分數）→ report-grades.mjs 的 sel()，
 * 再和該週正式報告逐格比。三項驗收：
 *   ① 報告五能力分數＝程式算的（逐格）
 *   ② 上週報告分數有接上：每位都查得到上週五能力分數；本週某能力沒計入項目時，報告＝上週分數
 *   ③ 有整週好習慣的學生，SEL 觀察有寫到（潔牙／準時／作業交齊）
 * 永遠只讀（只 import queryAll）。⚠️ PUBLIC repo：只印週次、人數與筆數，不印座號、姓名、事件描述。
 */
import { readFile } from "node:fs/promises";
import { queryAll, DS } from "./lib/notion.mjs";
import { weekDays, sel, SEL_ABILITIES } from "./lib/report-grades.mjs";

const label = (process.env.WEEK_LABEL ?? "").trim();
if (!label) { console.error("❌ 要填 week（週次標籤）"); process.exit(1); }
const readJSON = async f => JSON.parse(await readFile(new URL(`../../data/${f}`, import.meta.url), "utf8"));
const allWeeks = ((await readJSON("weeks.json")).學期 ?? []).flatMap(t => t.週 ?? []);
const wi = allWeeks.findIndex(w => w.標籤 === label);
if (wi < 0) { console.error(`❌ weeks.json 查無週次「${label}」`); process.exit(1); }
const W = allWeeks[wi], prevW = allWeeks[wi - 1];
const days = weekDays(W.起);

const P = (p, k) => p.properties?.[k];
const txt = (p, k) => ((P(p, k)?.title ?? P(p, k)?.rich_text) ?? []).map(t => t.plain_text).join("");
const sel1 = (p, k) => P(p, k)?.select?.name ?? "";
const num = (p, k) => P(p, k)?.number ?? null;
const rel = (p, k) => (P(p, k)?.relation ?? []).map(r => r.id);
const val = (p, k) => { const v = P(p, k); if (!v) return ""; return v.type === "formula" ? (v.formula.string ?? v.formula.number ?? "")
  : v.type === "select" ? (v.select?.name ?? "") : v.type === "number" ? v.number : txt(p, k); };
const anyRel = (p, id) => Object.values(p.properties ?? {}).some(v => (v.relation ?? []).some(r => r.id === id));
const scores = p => { if (!p) return null; const o = {};
  for (const a of SEL_ABILITIES) { const v = val(p, `${a}分數`); if (v === "" || v === null || !Number.isFinite(Number(v))) return null; o[a] = Number(v); }
  return o; };

const roster = (await queryAll(DS.roster)).filter(p => P(p, "在學")?.checkbox)
  .map(p => ({ id: p.id, seat: num(p, "座號") })).filter(r => Number.isFinite(r.seat));
const logs = (await queryAll(DS.log)).filter(p => txt(p, "週次") === label);
const reports = (await queryAll(DS.reports)).filter(p => (sel1(p, "報告類型") || txt(p, "報告類型") || "每週") === "每週");
const repOf = (wl, id) => reports.find(p => String(val(p, "期間")) === wl && anyRel(p, id));
console.log(`📅 驗收 ${label}｜上週 ${prevW?.標籤 ?? "（無）"}｜在學 ${roster.length} 位｜本週紀錄 ${logs.length} 筆`);

const rec = p => ({ date: (P(p, "日期")?.date?.start ?? "").slice(0, 10), category: sel1(p, "類別"), subject: sel1(p, "科目") || null,
  polarity: sel1(p, "正負向"), level: num(p, "程度"), desc: txt(p, "事件描述") });
const HABIT_WORDS = { 本週天天潔牙: /潔牙|刷牙/, 本週天天準時到校: /準時/, 本週作業都交齊: /交齊|都有交|按時交/ };

let noReport = 0, noPrev = 0, cells = 0, same = 0;
const diff = Object.fromEntries(SEL_ABILITIES.map(a => [a, 0]));
let carryCells = 0, carryOk = 0, habitStu = 0, habitCited = 0, habitMiss = 0;
const habitCount = {};
for (const s of roster) {
  const recs = logs.filter(p => rel(p, "學生").includes(s.id)).map(rec);
  const prev = scores(repOf(prevW?.標籤, s.id));
  if (!prev) noPrev++;
  const mine = sel(recs, days, prev ?? {});
  // 沒計入項目的能力＝程式用上週分數（或 3）；上週分數故意設成 99 再跑一次，回 99 的就是沒計入項目
  const probe = sel(recs, days, Object.fromEntries(SEL_ABILITIES.map(a => [a, 99])));
  const rp = repOf(label, s.id), act = scores(rp);
  if (!act) { noReport++; continue; }
  for (const a of SEL_ABILITIES) {
    cells++;
    if (act[a] === mine.分數[a]) same++; else diff[a]++;
    if (probe.分數[a] === 99 && prev) { carryCells++; if (act[a] === prev[a]) carryOk++; }
  }
  if (mine.整週好習慣.length) {
    habitStu++;
    const note = String(val(rp, "SEL 觀察"));
    const hit = mine.整週好習慣.filter(h => HABIT_WORDS[h]?.test(note));
    if (hit.length) habitCited++; else habitMiss++;
    for (const h of mine.整週好習慣) habitCount[h] = (habitCount[h] ?? 0) + 1;
  }
}
const ok = b => (b ? "✅" : "❌");
console.log(`\n① 分數照抄：${ok(cells > 0 && same === cells)} ${same}/${cells} 格相同｜不同：` + SEL_ABILITIES.map(a => `${a} ${diff[a]}`).join("、") + `｜查無本週報告 ${noReport} 位`);
console.log(`② 上週分數：${ok(noPrev === 0 && carryOk === carryCells)} 查無上週五能力分數 ${noPrev} 位｜沒計入項目而沿用上週的 ${carryCells} 格，報告＝上週 ${carryOk} 格`);
console.log(`③ 整週好習慣：${ok(habitStu > 0 && habitMiss === 0)} 有好習慣 ${habitStu} 位（${Object.entries(habitCount).map(([k, v]) => `${k} ${v}`).join("、") || "無"}）｜SEL 觀察有寫到 ${habitCited} 位、沒寫到 ${habitMiss} 位`);
