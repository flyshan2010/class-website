/**
 * f57｜只讀驗收：某一週學習報告的 SEL 五能力（v11 程式判）是否照抄、上週分數有沒有接上、整週好習慣有沒有寫進觀察
 * ───────────────────────────────────────────────────────────────
 * 用法：classos-phase-f 選本支，week 填週次標籤（逐字等於 weeks.json 的「標籤」）。
 * 照 class-report SKILL 的做法重建一次：本週紀錄＋prev_sel（上週報告五能力分數）→ report-grades.mjs 的 sel()，
 * 再和該週正式報告逐格比。三項驗收：
 *   ① 報告五能力分數＝程式算的（逐格）
 *   ② 上週報告分數有接上：每位都查得到上週五能力分數；本週某能力沒計入項目時，報告＝上週分數
 *   ③ 有整週好習慣的學生，SEL 觀察有寫到（潔牙／準時／作業交齊）
 * ⓪ 同一套「程式判、報告照抄」的四等第＋生活技能分數照抄率（看備料與照抄這兩段平常穩不穩；期考週內容評量改看成績庫，不比）
 * ④ 國語／數學／社會／人際互動分數＝程式算的（2027-01-01 起程式判；更早的週次是 AI 照同一公式算，可當校準）
 *    不同的格子只印「差幾分｜該格紀錄組成」的筆數，不印座號
 * week 填「近N週」＝最近 N 個已結束的週次各驗一次。
 * 指紋：程式算的全班五能力分數（座號由小到大）做 sha256 前 12 碼，本機重產的結果算同一個指紋就能比，不必把分數印出來。
 * 永遠只讀（只 import queryAll）。⚠️ PUBLIC repo：只印週次、人數與筆數，不印座號、姓名、事件描述。
 */
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { queryAll, DS } from "./lib/notion.mjs";
import { attendDays } from "./lib/school-days.mjs";
import { weekDays, sel, selRule, gradeStudent, SEL_ABILITIES, DIMS, dims, dimOf } from "./lib/report-grades.mjs";

const arg = (process.env.WEEK_LABEL ?? "").trim();
if (!arg) { console.error("❌ 要填 week（週次標籤，或「近N週」）"); process.exit(1); }
const readJSON = async f => JSON.parse(await readFile(new URL(`../../data/${f}`, import.meta.url), "utf8"));
const plan = await readJSON("daily-plan.json");
const allWeeks = ((await readJSON("weeks.json")).學期 ?? []).flatMap(t => t.週 ?? []);
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });
const nRecent = Number(arg.match(/^近(\d+)週$/)?.[1] ?? 0);
const targets = nRecent ? allWeeks.filter(w => w.迄 < today || w.上課迄 < today).slice(-nRecent) : allWeeks.filter(w => w.標籤 === arg);
if (!targets.length) { console.error(`❌ weeks.json 查無週次「${arg}」`); process.exit(1); }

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

const dimScores = p => { const o = {}; if (p) for (const d of DIMS) { const v = val(p, `${d}分數`); if (v !== "" && v !== null && Number.isFinite(Number(v))) o[d] = Number(v); } return o; };
const roster = (await queryAll(DS.roster)).filter(p => P(p, "在學")?.checkbox)
  .map(p => ({ id: p.id, seat: num(p, "座號") })).filter(r => Number.isFinite(r.seat));
const labels = new Set(targets.map(w => w.標籤));
const logsAll = (await queryAll(DS.log)).filter(p => labels.has(txt(p, "週次")));
const reports = (await queryAll(DS.reports)).filter(p => (sel1(p, "報告類型") || txt(p, "報告類型") || "每週") === "每週");
const repOf = (wl, id) => reports.find(p => String(val(p, "期間")) === wl && anyRel(p, id));
const rec = p => ({ date: (P(p, "日期")?.date?.start ?? "").slice(0, 10), category: sel1(p, "類別"), subject: sel1(p, "科目") || null,
  polarity: sel1(p, "正負向"), level: num(p, "程度"), desc: txt(p, "事件描述"), score: num(p, "分數") });
const HABIT_WORDS = [[/潔牙/, /潔牙|刷牙/], [/準時/, /準時/], [/交齊/, /交齊|都有交|按時交/]];
const wordsOf = h => HABIT_WORDS.find(([k]) => k.test(h))?.[1];
const GRADE_KEYS = ["上課參與", "作業成績", "生活常規", "內容評量"];
const ok = b => (b ? "✅" : "❌");

for (const W of targets) {
  const label = W.標籤, prevW = allWeeks[allWeeks.indexOf(W) - 1];
  const days = weekDays(W.起), attend = attendDays(plan, days);
  let allLeave = 0;
  const logs = logsAll.filter(p => txt(p, "週次") === label);
  console.log(`\n📅 驗收 ${label}｜上週 ${prevW?.標籤 ?? "（無）"}｜在學 ${roster.length} 位｜本週紀錄 ${logs.length} 筆`);
  let noReport = 0, noPrev = 0, cells = 0, same = 0, gCells = 0, gSame = 0;
  const diff = Object.fromEntries(SEL_ABILITIES.map(a => [a, 0])), gDiff = Object.fromEntries([...GRADE_KEYS, "生活技能分數"].map(k => [k, 0]));
  let carryCells = 0, carryOk = 0, habitStu = 0, habitCited = 0, habitMiss = 0, lateRecs = 0, gBadStu = 0, gBadLate = 0;
  const habitCount = {}, fp = [], dDiff = Object.fromEntries(DIMS.map(d => [d, 0])), dWhy = {};
  let dCells = 0, dSame = 0, dNoScore = 0;
  for (const s of roster) {
    const recs = logs.filter(p => rel(p, "學生").includes(s.id)).map(rec);
    const prev = scores(repOf(prevW?.標籤, s.id));
    if (!prev) noPrev++;
    if (attend.length && attend.every(d => recs.some(r => r.date === d && r.desc.includes("到校請假")))) allLeave++;
    const mine = sel(recs, days, prev ?? {}, undefined, attend);
    fp.push([s.seat, mine.分數]);
    // 沒計入項目的能力＝程式用上週分數（或 3）；上週分數故意設成 99 再跑一次，回 99 的就是沒計入項目
    // （關掉 v12 的「不低於上週」，否則正向的能力也會回 99）
    const probe = sel(recs, days, Object.fromEntries(SEL_ABILITIES.map(a => [a, 99])), { ...selRule(days), keepTrend: false }, attend);
    const rp = repOf(label, s.id), act = scores(rp);
    if (!rp) { noReport++; continue; }
    const g = gradeStudent(recs, days, prev ?? {}, attend);
    // 報告建好之後才補登的紀錄（程式看得到、當時寫報告的看不到）
    const late = logs.filter(p => rel(p, "學生").includes(s.id) && p.created_time > rp.created_time).length;
    lateRecs += late;
    const gBefore = gCells - gSame;
    for (const k of GRADE_KEYS) {
      if (k === "內容評量" && g.需人工) continue;
      gCells++; if (String(val(rp, k)) === String(g[k])) gSame++; else gDiff[k]++;
    }
    const ls = val(rp, "生活技能分數");
    if (ls !== "" && ls !== null) { gCells++; if (Number(ls) === g.生活技能分數) gSame++; else gDiff.生活技能分數++; }
    if (gCells - gSame > gBefore) { gBadStu++; if (late) gBadLate++; }
    const dPrev = dimScores(repOf(prevW?.標籤, s.id)), dAct = dimScores(rp), dMine = dims(recs, days, dPrev);
    for (const d of DIMS) {
      if (dAct[d] === undefined) { dNoScore++; continue; }
      dCells++;
      if (dAct[d] === dMine[d]) { dSame++; continue; }
      dDiff[d]++;
      const own = recs.filter(r => dimOf(r) === d);
      const n = f => own.filter(f).length;
      const key = `報告−程式 ${dAct[d] - dMine[d]}（上週 ${dPrev[d] ?? "無"}｜＋${n(r => /[+＋正]/.test(r.polarity))} －${n(r => /[-－負]/.test(r.polarity))} 中性${n(r => r.polarity === "中性")}｜程度空白${n(r => r.level === null)}｜舉手${n(r => r.desc.includes("舉手回答"))} 作答${n(r => r.desc.includes("課堂作答"))} 小組${n(r => r.desc.includes("小組"))} 協助${n(r => /協助發作業|協助老師/.test(r.desc))}${late ? "｜有補登" : ""}）`;
      dWhy[key] = (dWhy[key] ?? 0) + 1;
    }
    if (!act) continue;
    for (const a of SEL_ABILITIES) {
      cells++;
      if (act[a] === mine.分數[a]) same++; else diff[a]++;
      if (probe.分數[a] === 99 && prev) { carryCells++; if (act[a] === prev[a]) carryOk++; }
    }
    if (mine.整週好習慣.length) {
      habitStu++;
      const note = String(val(rp, "SEL 觀察"));
      if (mine.整週好習慣.some(h => wordsOf(h)?.test(note))) habitCited++; else habitMiss++;
      for (const h of mine.整週好習慣) habitCount[h] = (habitCount[h] ?? 0) + 1;
    }
  }
  console.log(`⓪ 四等第＋生活技能照抄：${ok(gCells > 0 && gSame === gCells)} ${gSame}/${gCells} 格相同｜不同：` + Object.entries(gDiff).map(([k, v]) => `${k} ${v}`).join("、") + `｜查無本週報告 ${noReport} 位｜報告建好後才補登 ${lateRecs} 筆；等第不同的 ${gBadStu} 位中有補登 ${gBadLate} 位`);
  console.log(`① SEL 分數照抄：${ok(cells > 0 && same === cells)} ${same}/${cells} 格相同｜不同：` + SEL_ABILITIES.map(a => `${a} ${diff[a]}`).join("、"));
  console.log(`② 上週分數：${ok(noPrev === 0 && carryOk === carryCells)} 查無上週五能力分數 ${noPrev} 位｜沒計入項目而沿用上週的 ${carryCells} 格，報告＝上週 ${carryOk} 格`);
  fp.sort((a, b) => a[0] - b[0]);
  const h = x => createHash("sha256").update(x).digest("hex").slice(0, 12);
  console.log(`🔑 程式指紋：全部 ${h(fp.map(([k, v]) => `${k}:${SEL_ABILITIES.map(a => v[a]).join(",")}`).join(";"))}｜` + SEL_ABILITIES.map(a => `${a} ${h(fp.map(([, v]) => v[a]).join(""))}`).join("、"));
  console.log(`③ 整週好習慣：${ok(habitStu > 0 && habitMiss === 0)} 有好習慣 ${habitStu} 位（${Object.entries(habitCount).map(([k, v]) => `${k} ${v}`).join("、") || "無"}）｜SEL 觀察有寫到 ${habitCited} 位、沒寫到 ${habitMiss} 位`);
  console.log(`④ 國數社人際：${ok(dCells > 0 && dSame === dCells)} ${dSame}/${dCells} 格相同｜不同：` + DIMS.map(d => `${d} ${dDiff[d]}`).join("、") + (dNoScore ? `｜報告沒填 ${dNoScore} 格` : ""));
  for (const [k, c] of Object.entries(dWhy).sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`   ④ ${c} 格 ${k}`);
  console.log(`🏠 上課日 ${attend.length} 天｜上課日全部請假 ${allLeave} 位`);
}
