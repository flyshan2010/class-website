/**
 * f58｜只讀試算：全班潔牙達成率加幣（老師 2026-12-19「依建議處理」；動錢，第一版只算不寫，U44）
 * ───────────────────────────────────────────────────────────────
 * 規則（老師 2026-12-19 定 75%（原 80%）、5 幣；判斷正本 lib/teeth-rate.mjs，週結試算 f24 ⑧ 同一支）：全班一週潔牙達成率 ≥ 門檻 → 在學每人 +獎勵幣。
 *   達成率＝1 −（沒潔牙的人次）÷（應潔牙人次）
 *   沒潔牙＝該生當天有負向紀錄、描述含「潔牙」（檢核台結算仍沒做才送；有補刷點 ✓ 不送）。同一人同一天只算一次。
 *   應潔牙＝在學人數 × 本週工作日（lib/school-days.mjs）−「到校請假」的人次。含氟日的「含氟漱口水沒做」也算當天沒潔牙。
 * 本學期每一週都算，另列 80／85／90／95% 各門檻會有幾週達成，給老師挑門檻。
 * 一律不寫任何資料庫。PUBLIC repo：只印週次、人數與比率，不印座號、姓名、事件描述。
 * 環境變數 PAYLOAD 可填「門檻 獎勵」，例：90 5。
 */
import { readFile } from "node:fs/promises";
import { queryAll, DS } from "./lib/notion.mjs";
import { weekDays } from "./lib/report-grades.mjs";
import { weekInfo } from "./lib/school-days.mjs";
import { classTeethRate, pct, TEETH_TARGET, TEETH_PAY } from "./lib/teeth-rate.mjs";

const [TH, AMT] = ((process.env.PAYLOAD ?? "").trim().split(/\s+/).filter(Boolean).map(Number).filter(Number.isFinite).concat([TEETH_TARGET, TEETH_PAY])).slice(0, 2);
const readJSON = async f => JSON.parse(await readFile(new URL(`../../data/${f}`, import.meta.url), "utf8"));
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });
const terms = (await readJSON("weeks.json")).學期 ?? [];
const term = terms.find(t => (t.週 ?? []).some(w => today >= w.起 && today <= w.迄)) ?? terms.at(-1);
const weeks = (term.週 ?? []).filter(w => (w.上課迄 ?? w.迄) < today);

const P = (p, k) => p.properties?.[k];
const txt = (p, k) => ((P(p, k)?.title ?? P(p, k)?.rich_text) ?? []).map(t => t.plain_text).join("");
const sel1 = (p, k) => P(p, k)?.select?.name ?? "";
const rel = (p, k) => (P(p, k)?.relation ?? []).map(r => r.id);
const day = p => (P(p, "日期")?.date?.start ?? "").slice(0, 10);

const roster = (await queryAll(DS.roster)).filter(p => P(p, "在學")?.checkbox).map(p => p.id);
const inRoster = new Set(roster);
const labels = new Set(weeks.map(w => w.標籤));
const logs = (await queryAll(DS.log)).filter(p => labels.has(txt(p, "週次")));
console.log(`📅 ${today}｜${weeks[0]?.標籤} ～ ${weeks.at(-1)?.標籤}，共 ${weeks.length} 週｜在學 ${roster.length} 位｜建議規則：達成率 ≥ ${TH}% → 每人 +${AMT} 幣（只試算）`);

const plan = await readJSON("daily-plan.json");
const rows = [], wdMiss = [0, 0, 0, 0, 0, 0, 0];
const norm = p => ({ date: day(p), pn: sel1(p, "正負向"), desc: txt(p, "事件描述"), students: rel(p, "學生") });
for (const w of weeks) {
  const wk = weekInfo(plan, w.起, { from: w.起, to: w.迄 });
  const days = wk.known ? wk.workDays : weekDays(w.起);
  const recs = logs.filter(p => txt(p, "週次") === w.標籤).map(norm);
  const r = classTeethRate(recs, roster, days);
  const missDays = new Set(), seen = new Set();
  for (const x of recs) if (x.pn === "－" && (x.desc.includes("潔牙") || x.desc.includes("含氟")) && days.includes(x.date)) {
    missDays.add(x.date);
    for (const sid of x.students) { const k = sid + "|" + x.date; if (!seen.has(k)) { seen.add(k); wdMiss[new Date(x.date + "T00:00:00Z").getUTCDay()]++; } }
  }
  rows.push({ w: w.標籤, due: r.due, miss: r.miss, rate: r.rate, noMissDays: days.filter(d => !missDays.has(d)).length, n: days.length });
}
console.log("\n週次｜應潔牙人次｜沒潔牙人次｜達成率｜全班沒人漏刷的天數（若是沒檢核，請人工確認）｜是否達標");
for (const r of rows) console.log(`${r.w}｜${r.due}｜${r.miss}｜${pct(r.rate)}｜${r.noMissDays}/${r.n} 天｜${r.rate >= TH ? `✅ 每人 +${AMT}` : "—"}`);
console.log("\n沒潔牙人次依星期：" + ["日", "一", "二", "三", "四", "五", "六"].map((d, i) => `${d} ${wdMiss[i]}`).slice(1, 6).join("｜"));
const hit = th => rows.filter(r => r.rate >= th).length;
console.log("\n各門檻會達成的週數：" + [80, 85, 90, 95].map(th => `${th}% ${hit(th)}/${rows.length} 週`).join("｜"));
const n = hit(TH);
console.log(`以 ≥${TH}%、每人 +${AMT} 幣回推本學期：達成 ${n} 週，共發 ${n * AMT * roster.length} 幣（每人 ${n * AMT} 幣）。⚠️ 試算而已，沒有寫入帳本或收件匣。`);
