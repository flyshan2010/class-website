/**
 * f56｜只讀試算：SEL 五能力 v11（2026-12-19 程式化）對照正式報告與 v10 舊規則
 * ───────────────────────────────────────────────────────────────
 * 對本學年每一週、每位在學學生算三種分數，印全班平均：
 *   正式＝學習報告上的分數（模型照 SKILL v10 算的）
 *   v10＝程式照舊規則算（上週沿用正式報告分數），用來看程式和模型差多少（吻合率）
 *   v11＝程式照新規則算（上週沿用 v11 自己的結果，從第 1 週連算）
 * 永遠只讀（只 import queryAll）。⚠️ PUBLIC repo：只印週次、人數、平均與比率，不印座號、姓名、事件描述。
 */
import { readFile } from "node:fs/promises";
import { queryAll, DS } from "./lib/notion.mjs";
import { attendDays } from "./lib/school-days.mjs";
import { weekDays, sel, SEL_ABILITIES } from "./lib/report-grades.mjs";

const readJSON = async f => JSON.parse(await readFile(new URL(`../../data/${f}`, import.meta.url), "utf8"));
const P = (p, k) => p.properties?.[k];
const txt = (p, k) => ((P(p, k)?.title ?? P(p, k)?.rich_text) ?? []).map(t => t.plain_text).join("");
const sel1 = (p, k) => P(p, k)?.select?.name ?? "";
const num = (p, k) => P(p, k)?.number ?? null;
const rel = (p, k) => (P(p, k)?.relation ?? []).map(r => r.id);
const day = p => (P(p, "日期")?.date?.start ?? "").slice(0, 10);
const r1 = x => Math.floor(x * 10 + 0.5 + 1e-9) / 10;
const avg = xs => (xs.length ? r1(xs.reduce((a, b) => a + b, 0) / xs.length) : "—");
const V10 = { dedupeTeeth: false, weeklyHabits: false, hwMakeup: false, hwSelf: false };

const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });
const plan = await readJSON("daily-plan.json");
const terms = (await readJSON("weeks.json")).學期 ?? [];
const term = terms.find(t => (t.週 ?? []).some(w => today >= w.起 && today <= w.迄)) ?? terms.at(-1);
const weeks = (term.週 ?? []).filter(w => w.起 <= today);
console.log(`📅 ${today}｜${weeks[0]?.標籤} ～ ${weeks.at(-1)?.標籤}，共 ${weeks.length} 週`);

const roster = (await queryAll(DS.roster)).filter(p => P(p, "在學")?.checkbox)
  .map(p => ({ id: p.id, seat: num(p, "座號") })).filter(r => Number.isFinite(r.seat));
const labels = new Set(weeks.map(w => w.標籤));
const logs = (await queryAll(DS.log)).filter(p => labels.has(txt(p, "週次")));
const reports = (await queryAll(DS.reports)).filter(p => (sel1(p, "報告類型") || txt(p, "報告類型") || "每週") === "每週");
const val = (p, k) => { const v = P(p, k); if (!v) return ""; return v.type === "formula" ? (v.formula.string ?? v.formula.number ?? "")
  : v.type === "select" ? (v.select?.name ?? "") : v.type === "number" ? v.number : txt(p, k); };
const periodOf = p => String(val(p, "期間"));
const anyRel = (p, id) => Object.values(p.properties ?? {}).some(v => (v.relation ?? []).some(r => r.id === id));
const scoreOf = (p, a) => { const v = val(p, `${a}分數`); return v === "" || v === null ? NaN : Number(v); };
if (reports[0]) console.log("報告欄位型別：" + ["期間", ...SEL_ABILITIES.map(a => `${a}分數`)].map(k => `${k}=${P(reports[0], k)?.type ?? "無"}`).join("、"));
console.log(`紀錄 ${logs.length} 筆｜學生 ${roster.length} 位｜每週報告 ${reports.length} 份`);

const rec = p => ({ date: day(p), category: sel1(p, "類別"), subject: sel1(p, "科目") || null,
  polarity: sel1(p, "正負向"), level: num(p, "程度"), desc: txt(p, "事件描述") });
const prevNew = {}, prevAct = {};
const agree = Object.fromEntries(SEL_ABILITIES.map(a => [a, [0, 0]]));
const rows = [];
for (const w of weeks) {
  const days = weekDays(w.起);
  const acc = { 正式: {}, v10: {}, v11: {} };
  let habitsTeeth = 0, habitsLate = 0, habitsHw = 0, n = 0;
  for (const s of roster) {
    const recs = logs.filter(p => txt(p, "週次") === w.標籤 && rel(p, "學生").includes(s.id)).map(rec);
    const rp = reports.find(p => periodOf(p) === w.標籤 && anyRel(p, s.id));
    const act = rp && SEL_ABILITIES.every(a => Number.isFinite(scoreOf(rp, a)))
      ? Object.fromEntries(SEL_ABILITIES.map(a => [a, scoreOf(rp, a)])) : null;
    const v11 = sel(recs, days, prevNew[s.seat] ?? {}, undefined, attendDays(plan, days));
    prevNew[s.seat] = v11.分數;
    if (v11.整週好習慣.some(h => h.includes("潔牙"))) habitsTeeth++;
    if (v11.整週好習慣.some(h => h.includes("準時"))) habitsLate++;
    if (v11.整週好習慣.includes("本週作業都交齊")) habitsHw++;
    n++;
    const v10 = sel(recs, days, prevAct[s.seat] ?? {}, V10).分數;
    for (const a of SEL_ABILITIES) {
      (acc.v11[a] ??= []).push(v11.分數[a]);
      (acc.v10[a] ??= []).push(v10[a]);
      if (act) { (acc.正式[a] ??= []).push(act[a]); agree[a][1]++; if (act[a] === v10[a]) agree[a][0]++; }
    }
    if (act) prevAct[s.seat] = act;
  }
  rows.push({ w: w.標籤, n, teeth: habitsTeeth, late: habitsLate, hw: habitsHw, acc });
}

const head = SEL_ABILITIES.join("｜");
console.log(`\n每週全班平均（${head}）｜整週潔牙人數／整週準時人數`);
for (const { w, n, teeth, late, hw, acc } of rows) {
  const line = k => SEL_ABILITIES.map(a => avg(acc[k][a] ?? [])).join(" ");
  console.log(`${w}｜正式 ${line("正式")}｜v10 ${line("v10")}｜v11 ${line("v11")}｜潔牙 ${teeth}/${n} 準時 ${late}/${n} 作業 ${hw}/${n}`);
}
console.log("\n程式 v10 與正式報告逐格吻合率：" + SEL_ABILITIES.map(a => `${a} ${agree[a][1] ? Math.floor(agree[a][0] * 100 / agree[a][1] + 0.5) : "—"}%（${agree[a][1]} 格）`).join("｜"));
const last = rows.at(-1);
if (last) {
  const dist = k => { const m = {}; for (const v of last.acc[k].自我管理 ?? []) m[v] = (m[v] ?? 0) + 1; return [1, 2, 3, 4, 5].map(v => `${v}分 ${m[v] ?? 0}`).join("、"); };
  console.log(`\n${last.w} 自我管理分布｜正式：${dist("正式")}｜v11：${dist("v11")}`);
}
