/**
 * f24｜週五週結試算（只試算，不入帳）
 * ───────────────────────────────────────────────────────────────
 * 老師 2026-09-02 指示：週五 16:00 自動試算 → 結果停在「待審」→ 看過確認才入帳。
 * 先這樣跑幾輪、確認金額都對，才考慮讓它自動入帳（通用鐵則 1：新流程先手動跑 PDCA）。
 *
 * **本腳本永遠不寫「🏦 班級銀行帳本」**——它只算、只在「📥 任務收件匣」留一筆待審摘要。
 * 真正入帳仍走 Claude Code 對話的 /class-bank 週結（老師說「週結」時）。
 *
 * 週結七項（公式正本＝docs/班級銀行制度設計.md，與 class-bank SKILL 同源；⑦ 2026-09-11 補）：
 *   ⑦ 打掃未達標班規③ 同一週 ≥3 次 → −5 一週一筆；已寫回紀錄庫的座號改由 ② 入帳
 *   ① 職務薪水     名冊「週薪」
 *   ② 獎懲入帳     紀錄庫本週「金幣影響」≠0 且尚未入帳者（鍵＝紀錄id×學生id）
 *   ③ 打掃薪水     每人 max(0, 份數×本週工作天數 ＋ 打掃支援 − 打掃缺席 − 打掃未達標 − 免打掃券使用) × 2 幣
 *                  （免打掃券：同日已記打掃缺席就不重扣；2026-09-10 SPEC_兌換條件自動把關 §4）
 *                  （與 class-bank SKILL 同一條公式；固定支援 2026-09-10 廢止，支援只看當天指派）
 *   ④ 午餐工作薪水 固定崗 本週工作天數 次 × 2 幣；輪值崗只有輪到那週才算（同樣依工作天數）
 *   本週工作天數＝上課日扣掉校外活動日與休業式（2026-10-06 老師裁定，原本寫死 5；判定正本 lib/school-days.mjs）
 *   ⑤ 班級常規獎勵 達成天數 × 1 ＋ 本週工作天全到再 +3（例外管理：有常規未達成紀錄才扣那天）
 *   ⑥ 作業完成獎勵 本週無作業類負向紀錄、且至少 1 天有「作業完成」tally → +5（一週一筆；本週無該 tally 一律不給）
 *   ⑧ 全班潔牙達成獎勵 全班一週潔牙達成率 ≥75% → 在學每人 +5（老師 2026-12-19 定，原 80% 同日改 75%；
 *                  同日老師說正式發，第 17 週起計入合計與待入帳，入帳走 f31 payload 的 teeth 鍵；判斷正本 lib/teeth-rate.mjs）
 * 消費類（購物／兌換／捐款／臨時加減幣）是當天結，不在週結範圍。
 *
 * 午餐輪值輪次 =（該學期週次 −1）% 完整輪替週數 + 1，下學期從第 1 輪重新起算。
 * ⚠️ 模數讀 data/lunch.json 的「完整輪替週數」，**不可寫死 21**——轉學一人就會變。
 *
 * 用法：GitHub Actions →「週五週結試算」（每週五 16:00 自動跑，也可手動）
 *       mode=dry-run 只印不寫收件匣／execute 建立待審任務
 *
 * ⚠️ 本 repo 為 PUBLIC，Actions log 公開可讀——只印座號與金額，不印姓名與事件描述。
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { queryAll, api, updatePage, isExecute, DS } from "./lib/notion.mjs";
import { evaluate, loadFixedBase } from "./lib/price.mjs";
import { weekInfo } from "./lib/school-days.mjs";
import { oncePerDay, pairsOfPage } from "./lib/once-per-day.mjs";
import { settleInboxDecision } from "./lib/settle-inbox.mjs";
import { classTeethRate, pct, TEETH_TARGET, TEETH_PAY } from "./lib/teeth-rate.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const readJSON = async f => JSON.parse(await readFile(path.join(ROOT, "data", f), "utf8"));

const CLEAN_PAY = 2, LUNCH_PAY = 2, ROUTINE_PAY = 1, ROUTINE_FULL = 3;   // 每週工作天數 WORK_DAYS 見下方（依行事曆算，不再寫死 5）
/* ⑤ 班級常規獎勵的總開關（2026-09-04 老師裁示：先關）。
   ⑤ 採「例外管理」——預設全員達成，只有記到未達成才扣那天。這在**還沒開始追蹤常規**的週次
   會變成「發了一週沒人在看的全勤獎」（四上第1週就發生：22 人全勤 +8、5 人是被不相關的
   生活指導負向紀錄扣到，兩邊都不是常規觀察的結果）。
   ▶ 開始逐日追蹤常規那一週，把這行改成 true 即可，其餘公式不用動。 */
const ROUTINE_ENABLED = true;   // 2026-09-11 老師裁示：四上第2週起開始發（常規檢核台已逐日記潔牙）
const rt = s => [{ type: "text", text: { content: String(s).slice(0, 2000) } }];
const num = (p, k) => p.properties?.[k]?.number ?? null;
const sel = (p, k) => p.properties?.[k]?.select?.name ?? "";
const txt = (p, k) => (p.properties?.[k]?.rich_text ?? []).map(t => t.plain_text).join("");
const relIds = (p, k) => (p.properties?.[k]?.relation ?? []).map(r => r.id);
// ⚠️ 一定要先濾掉空字串再轉數字：Number("") 是 0 而不是 NaN，
//    空的「支援座號」會變成一位不存在的「座號 0」，整批多算份數（2026-09-02 第一次試算就踩到）。
const seatsOf = s => String(s ?? "").split(/[,、，\s]+/)
  .map(x => x.trim()).filter(Boolean)
  .map(Number).filter(n => Number.isInteger(n) && n > 0);

// ── 本週是哪一週（單一出處：data/weeks.json）────────────────────────
// F24_TODAY：回溯試算用（「第N週應該發多少」對帳）。**只在非 execute 模式生效**——
// 帶著假日期去 execute 會把待審任務寫到錯誤的週次（2026-09-12 加入時就先擋掉這條路）。
const AS_OF = process.env.MODE !== "execute" && /^\d{4}-\d{2}-\d{2}$/.test(process.env.F24_TODAY || "")
  ? process.env.F24_TODAY : "";
const today = AS_OF || new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });
if (AS_OF) console.log(`🕰️ 回溯試算（只讀）：以 ${AS_OF} 當作「今天」`);
const weeksFile = await readJSON("weeks.json");
let WEEK = null, TERM_NO = null, WEEK_FROM = null, WEEK_TO = null;
for (const t of weeksFile.學期 ?? []) {
  const w = (t.週 ?? []).find(w => (today >= w.起 && today <= w.迄) || w.預排日?.includes(today));
  if (w) { WEEK = w.標籤; TERM_NO = w.週次; WEEK_FROM = w.起; WEEK_TO = w.迄; break; }
}
if (!WEEK) { console.log(`🏖️ ${today} 不在任何上課週內（假期），本次不試算。`); process.exit(0); }
const YEAR = String(Number(today.slice(0, 4)) - 1911 - (Number(today.slice(5, 7)) < 8 ? 1 : 0));
console.log(`📅 ${today}｜${WEEK}｜學期第 ${TERM_NO} 週｜學年 ${YEAR}`);

// ── 本週工作天數（2026-10-06 老師裁定：打掃／午餐／常規依實際工作天數計，不再寫死 5 天）──
// 工作日＝上課日扣掉校外活動日與休業式（定義正本：lib/school-days.mjs；資料：data/daily-plan.json）。
// 判不出就中止——少一天多一天都是全班的錢，不可默默當 5 天算。
const wk = weekInfo(await readJSON("daily-plan.json"), WEEK_FROM, { from: WEEK_FROM, to: WEEK_TO });
if (!wk.known) {
  console.error(`❌ data/daily-plan.json 沒有 ${WEEK} 的任何一列，算不出本週工作天數。請先同步班網（每日課程進度）再跑，需人工。`);
  process.exit(1);
}
const WORK_DAYS = wk.workDays.length;
const offNote = [
  wk.schoolDays.length < 5 ? `放假 ${5 - wk.schoolDays.length} 天` : "",
  wk.tripDays.length ? `校外活動／休業式 ${wk.tripDays.map(d => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`).join("、")} 不計` : "",
].filter(Boolean).join("、");
console.log(`🗓️ 本週工作日 ${WORK_DAYS} 天（${wk.workDays.map(d => d.slice(5)).join("、")}）${offNote ? `｜${offNote}` : ""}`);

// ── 名冊 ────────────────────────────────────────────────────────
const roster = (await queryAll(DS.roster))
  .filter(p => p.properties?.["在學"]?.checkbox)
  .map(p => ({ id: p.id, seat: num(p, "座號"), pay: num(p, "週薪") ?? 0, job: txt(p, "職務") }))
  .filter(r => Number.isFinite(r.seat))
  .sort((a, b) => a.seat - b.seat);
const seatOf = new Map(roster.map(r => [r.id, r.seat]));
console.log(`👥 在學 ${roster.length} 人`);

// ① 職務薪水 ─────────────────────────────────────────────────────
const noPay = roster.filter(r => !r.pay).map(r => r.seat);
const salary = roster.filter(r => r.pay).reduce((a, r) => a + r.pay, 0);

// ② 獎懲：本週紀錄庫 vs 帳本已入帳（鍵＝紀錄id×學生id，一筆紀錄可掛多人）──
const ledger = await queryAll(DS.bank);
const settled = new Set();
for (const b of ledger) {
  for (const lid of relIds(b, "紀錄庫")) for (const sid of relIds(b, "學生")) settled.add(`${lid}|${sid}`);
}
// 舊帳護欄（2026-09-12，第二版）：② 的防重複靠「帳本列有掛『紀錄庫』relation」。
// 開始掛 relation 之前的舊帳（四上第1週逐筆入帳的那批）比對不到，會被判成「尚未入帳」
// ——回溯第1週跑出 420 幣／54 筆的假缺口，照發就是全班重發。
// 第一版想用「帳本第一筆有 relation 的日期」當分界，實測不成立：第1週本身就混了少數有 relation 的列。
// 改用與寫回紀錄庫同款的**次要比對鍵＝學生 × 金額 × 事由前 12 字**，且只認**日期落在本週**的帳本列
// （跨週同名同額才不會互相吃掉）；並且**比對筆數而非有無**——同一週真的發生兩次一樣的事
// （同一人兩天都「社會課舉手發表 +5」）時，帳本只有一筆就還有一筆該發。
const altPaid = new Map();
for (const b of ledger) {
  const amt = num(b, "金額");
  if (!amt) continue;
  if (relIds(b, "紀錄庫").length) continue; // 有 relation 的已由 settled 處理
  // 認哪幾列算「本週」：優先用帳本自己的「週次」欄（補登入帳常常寫在下週一二，用日期會漏），
  // 週次空白（代理 v2.6 以前寫的列）才退回日期區間。
  const bw = txt(b, "週次");
  const d = (b.properties?.["日期"]?.date?.start ?? "").slice(0, 10);
  if (bw ? bw !== WEEK : !(d >= WEEK_FROM && d <= WEEK_TO)) continue;
  // 事由要去掉「座號N 」前綴：早期逐筆入帳的事由是「座號9 晨掃工作窗戶沒擦乾淨」，
  // 紀錄庫的事件描述沒有那個前綴，不去掉就永遠對不上（2026-09-12 第一版就是這樣落空的）。
  const reason = (b.properties?.["事由"]?.title ?? []).map(t => t.plain_text).join("")
    .replace(/^座號\d+\s*/, "").slice(0, 12);
  for (const sid of relIds(b, "學生")) {
    const k = `${sid}|${amt}|${reason}`;
    altPaid.set(k, (altPaid.get(k) ?? 0) + 1);
  }
}

// 診斷數字（只有筆數，不印事件描述——本 repo 是 public）：
// 讓「② 到底是漏發還是舊帳」可以當場判斷，而不是靠猜。
let bkWeekN = 0, bkWeekRel = 0;
for (const b of ledger) {
  const ty = sel(b, "類型");
  if (ty !== "獎勵金" && ty !== "懲罰金") continue;
  const bw = txt(b, "週次");
  const d = (b.properties?.["日期"]?.date?.start ?? "").slice(0, 10);
  if (bw ? bw !== WEEK : !(d >= WEEK_FROM && d <= WEEK_TO)) continue;
  bkWeekN++;
  if (relIds(b, "紀錄庫").length) bkWeekRel++;
}

const weekLogs = (await queryAll(DS.log)).filter(p => txt(p, "週次") === WEEK);
const logs = weekLogs.filter(p => num(p, "金幣影響"));
let rewardN = 0, rewardSum = 0, oldN = 0, oldSum = 0;
// 同生同日同科舉手只算一筆（2026-10-11 老師裁定；判斷正本 lib/once-per-day.mjs，入帳 f29 引用同一支，試算與入帳才對得上）
const once = oncePerDay(weekLogs.flatMap(pairsOfPage), settled);
let onceN = 0, onceSum = 0;
const dueBySeat = new Map(); // 待入帳的座號 → 金額小計（只印座號與金額，供老師抽查）
for (const l of logs) {
  const amt = num(l, "金幣影響");
  const desc = (l.properties?.["事件描述"]?.title ?? []).map(t => t.plain_text).join("").slice(0, 12);
  for (const sid of relIds(l, "學生")) {
    if (settled.has(`${l.id}|${sid}`)) continue;
    if (once.skip.has(`${l.id}|${sid}`)) { onceN++; onceSum += amt; continue; } // 重複舉手：不計入待入帳，下方標紅
    const k = `${sid}|${amt}|${desc}`;
    const left = altPaid.get(k) ?? 0;
    if (left > 0) { altPaid.set(k, left - 1); oldN++; oldSum += amt; continue; } // 舊帳：已發過，只是沒掛 relation
    rewardN++; rewardSum += amt;
    const seatDue = seatOf.get(sid);
    if (seatDue) dueBySeat.set(seatDue, (dueBySeat.get(seatDue) ?? 0) + amt);
  }
}

const onceWho = rows => rows.map(r => `座號${seatOf.get(r.stuId) ?? "?"} ${Number(r.date.slice(5, 7))}/${Number(r.date.slice(8, 10))} ${r.subject}`).join("、");
const onceOver = once.groups.flatMap(g => g.overpaid);
const onceNote =
  (onceN ? `\n　　🔴 同日同科舉手重複 ${onceN} 筆／${onceSum} 幣：**不入帳**（每生每科每天只算一筆）——${onceWho(once.groups.flatMap(g => g.unpaid))}` : "")
  + (onceOver.length ? `\n　　🔴 另有 ${onceOver.length} 筆重複舉手**已入帳**（${onceWho(onceOver)}），錢已發出，**需人工補扣**` : "")
  + (once.manual.length ? `\n　　⚠️ ${once.manual.length} 筆舉手的科目或日期判不出，未去重、照常計入，需人工確認` : "");

// ③④ 工作分配 ───────────────────────────────────────────────────
const duties = (await queryAll(DS.duties)).filter(p => p.properties?.["顯示"]?.checkbox);
const cleanShares = new Map();          // 座號 → 份數
let fixedLunch = new Set();
for (const d of duties) {
  const type = sel(d, "類型"), zone = sel(d, "區域");
  const members = seatsOf(txt(d, "成員座號"));
  if (type === "打掃") {
    for (const s of members) cleanShares.set(s, (cleanShares.get(s) ?? 0) + 1);
  } else if (type === "午餐" && zone === "午餐固定崗") {
    for (const s of members) fixedLunch.add(s);
  }
}
// 例外次數：紀錄庫本週事件描述「逐字等於」撈取鍵（class-manager 工作檢核台送出的 tally），按學生逐人累計
const titleOf = p => (p.properties?.["事件描述"]?.title ?? []).map(t => t.plain_text).join("");
const tallyBySeat = act => {
  const m = new Map();
  for (const p of weekLogs.filter(p => titleOf(p) === act)) {
    for (const sid of relIds(p, "學生")) {
      const s = seatOf.get(sid); if (!s) continue;
      m.set(s, (m.get(s) ?? 0) + (num(p, "次數") ?? 1));
    }
  }
  return m;
};
const cleanSup = tallyBySeat("打掃支援"), cleanAbs = tallyBySeat("打掃缺席"), cleanBad = tallyBySeat("打掃未達標");
const sumMap = m => [...m.values()].reduce((a, b) => a + b, 0);
const supportTimes = sumMap(cleanSup), absentTimes = sumMap(cleanAbs), badTimes = sumMap(cleanBad);
// 🧹 免打掃一次券：使用那天沒有打掃薪水（SPEC_兌換條件自動把關 §4），老師不必再到檢核台點 ✗。
// 讀 🛒 兌換申請「最近使用」落在本週、且「已使用次數」>0（老師撤銷後會變 0，不算）的券。
// 同一天老師又點了 ✗ 未到（紀錄庫「打掃缺席」同座號同日期）→ 那次已經少算，不重扣。
const absentDay = new Set();
for (const p of weekLogs.filter(p => titleOf(p) === "打掃缺席")) {
  const d = (p.properties?.["日期"]?.date?.start ?? "").slice(0, 10);
  for (const sid of relIds(p, "學生")) { const s = seatOf.get(sid); if (s && d) absentDay.add(`${s}|${d}`); }
}
const cleanFree = new Map();
let freeTimes = 0, freeDup = 0;
for (const t of await queryAll(DS.redeem, { filter: { and: [
  { property: "品項", rich_text: { equals: "免打掃一次券" } },
  { property: "已使用次數", number: { greater_than: 0 } },
  { property: "最近使用", date: { on_or_after: WEEK_FROM } },
  { property: "最近使用", date: { on_or_before: WEEK_TO } },
] } })) {
  const s = num(t, "座號"), d = (t.properties?.["最近使用"]?.date?.start ?? "").slice(0, 10);
  if (!s || !d) continue;
  if (absentDay.has(`${s}|${d}`)) { freeDup++; continue; }
  cleanFree.set(s, (cleanFree.get(s) ?? 0) + 1); freeTimes++;
}
// 逐人算、每人下限 0：缺席扣到負數不能拿去抵別人的支援
const cleanSeats = new Set([...cleanShares.keys(), ...cleanSup.keys()]);
let cleanTimes = 0;
const cleanBySeat = new Map();   // 座號 → 本週打掃次數（入帳端逐人建帳用，見檔尾「薪水類逐人明細」）
for (const s of cleanSeats) {
  const n = Math.max(0, (cleanShares.get(s) ?? 0) * WORK_DAYS + (cleanSup.get(s) ?? 0)
    - (cleanAbs.get(s) ?? 0) - (cleanBad.get(s) ?? 0) - (cleanFree.get(s) ?? 0));
  cleanTimes += n;
  if (n) cleanBySeat.set(s, n);
}
const cleanTotal = cleanTimes * CLEAN_PAY;
// 驗算用明細（只印座號與份數，不印姓名）——打掃份數算錯就是有人少領錢，一定要看得見
console.log(`🧹 打掃列 ${duties.filter(d => sel(d, "類型") === "打掃").length} 組｜份數分布：`
  + [...cleanShares.entries()].sort((a, b) => a[0] - b[0]).map(([s, n]) => `${s}:${n}`).join(" "));
console.log(`🍱 午餐固定崗座號：${[...fixedLunch].sort((a, b) => a - b).join("、")}`);
const noClean = roster.filter(r => !cleanShares.has(r.seat)).map(r => r.seat);

// 午餐輪值：直接讀同步端排好的 lunch-seats.json（班網、教室黑板顯示的同一份），不在這裡重算——
// 2026-11-18 起有「午餐輪值接續」（學期中換固定崗，起算週前照舊名單），重算一份會跟班網對不起來（U83）。
const lunchJson = await readJSON("lunch-seats.json");
const cycle = Number(lunchJson.完整輪替週數) || (lunchJson.rotation ?? []).length;
const round = cycle ? ((TERM_NO - 1) % cycle) + 1 : null;
const rotSeats = ((lunchJson.rotation ?? []).find(r => r.week === round)?.assign ?? []).map(a => Number(a.seat));
if (cycle && !rotSeats.length) console.log(`⚠️ lunch-seats.json 找不到第 ${round} 輪的搬餐桶名單——需人工`);
console.log(`🍱 本週搬餐桶（第 ${round} 輪）：${rotSeats.join("、")}`);
// 午餐例外：檢核台的「午餐支援／午餐缺席」tally（2026-09-11 補，原本只算基準，缺席也照發）
const lunchSup = tallyBySeat("午餐支援"), lunchAbs = tallyBySeat("午餐缺席");
const lunchSeats = new Set([...fixedLunch, ...rotSeats, ...lunchSup.keys()]);
let lunchTimes = 0;
const lunchBySeat = new Map();   // 座號 → 本週午餐工作次數
for (const s of lunchSeats) {
  // 固定崗＋本週搬餐桶同一人（學期中換打飯班那週）也只算一份基準；多做的依工作檢核台「＋加支援」記錄給薪
  // （2026-11-18 老師裁定「依工作檢核台給薪」，不自動雙薪）
  const base = (fixedLunch.has(s) || rotSeats.includes(s)) ? WORK_DAYS : 0;
  const n = Math.max(0, base + (lunchSup.get(s) ?? 0) - (lunchAbs.get(s) ?? 0));
  lunchTimes += n;
  if (n) lunchBySeat.set(s, n);
}
const lunchTotal = lunchTimes * LUNCH_PAY;

// ⑤ 班級常規獎勵：例外管理（本週有「常規未達成」負向紀錄才扣那天）────
// 2026-09-11 老師定案「依行為分」：只有常規層的「常規未達成」（檢核台送出＝沒做、也沒補做）才扣那天；
// 班規紀錄（遲到①、不肯重做的⑦、週結寫回的③…）只扣班規那一筆，不再連帶扣常規獎勵。
// （舊版把「生活指導／生活技能類、有扣幣」的班規紀錄也當常規沒達成，第2週因此 4 人多扣 5 幣。）
const missDays = new Map();             // 座號 → Set(日期)
for (const l of weekLogs) {
  if (titleOf(l) !== "常規未達成") continue;
  const d = (l.properties?.["日期"]?.date?.start ?? "").slice(0, 10);
  if (!wk.workDays.includes(d)) continue;   // 非工作日（放假、校外活動）本來就不發，不可再扣一次
  for (const sid of relIds(l, "學生")) {
    const s = seatOf.get(sid); if (!s || !d) continue;
    if (!missDays.has(s)) missDays.set(s, new Set());
    missDays.get(s).add(d);
  }
}
let routineTotal = 0;
const routineDetail = [];
const routineBySeat = new Map();   // 座號 → 本週常規獎勵金額
for (const r of (ROUTINE_ENABLED ? roster : [])) {
  const miss = missDays.get(r.seat)?.size ?? 0;
  const days = Math.max(0, WORK_DAYS - miss);
  const amt = days * ROUTINE_PAY + (WORK_DAYS > 0 && days === WORK_DAYS ? ROUTINE_FULL : 0);
  routineTotal += amt;
  if (amt) routineBySeat.set(r.seat, amt);
  if (miss) routineDetail.push(`座號${r.seat} 少 ${miss} 天`);
}

// ⑥ 作業完成獎勵：看全週一次給（class-bank SKILL 2026-09-06 定案，2026-09-11 補進試算）──
// 判準＝本週沒有作業類負向紀錄（類別＝作業、正負向＝－，如 ④作業缺交）且至少 1 天有 `作業完成` tally → +5，一週一筆。
// 本週一筆 `作業完成` tally 都沒有＝老師沒用檢核台清點作業，不是全班沒交——一律不給。
const HW_PAY = 5;
const hwBad = new Set();
for (const l of weekLogs) {
  if (sel(l, "類別") !== "作業" || sel(l, "正負向") !== "－") continue;
  for (const sid of relIds(l, "學生")) { const s = seatOf.get(sid); if (s) hwBad.add(s); }
}
const hwDone = tallyBySeat("作業完成");
// 已寫回紀錄庫（「第N週作業完成獎勵」列）的座號改由 ② 獎懲入帳（紀錄id×學生id 防重複）處理，這裡排除——
// 否則寫回後、建帳前中斷時重跑試算，② 與 ⑥ 會各算一次（2026-09-11 模擬驗證補）
const writtenBack = re => {
  const s = new Set();
  for (const p of weekLogs.filter(p => re.test(titleOf(p)))) {
    for (const sid of relIds(p, "學生")) { const x = seatOf.get(sid); if (x) s.add(x); }
  }
  return s;
};
const hwWb = writtenBack(new RegExp(`^第${TERM_NO}週作業完成獎勵`));
const hwGive = hwDone.size ? roster.filter(r => hwDone.has(r.seat) && !hwBad.has(r.seat) && !hwWb.has(r.seat)).map(r => r.seat) : [];
const hwNo = hwDone.size ? roster.map(r => r.seat).filter(s => !hwGive.includes(s) && !hwWb.has(s)) : [];
const hwTotal = hwGive.length * HW_PAY;

// ⑦ 打掃未達標累計：同一週 ≥3 次 → 班規③ −5，一週一筆（class-bank SKILL 2026-09-06 定案）。
// 2026-09-11 模擬驗證補進試算：原本只有 class-bank 手動週結會算，week-publish 照試算入帳就整條漏掉。
// 已寫回紀錄庫的座號同 ⑥ 改由 ② 處理（不另設「已入帳」整項標記：那會讓新累計滿 3 次的人被一起略過）。
const CLEAN_BAD_LIMIT = 3, CLEAN_BAD_FINE = -5;
const badWb = writtenBack(new RegExp(`^第${TERM_NO}週打掃未達標`));
const badFine = [...cleanBad.entries()].filter(([s, n]) => n >= CLEAN_BAD_LIMIT && !badWb.has(s)).sort((a, b) => a[0] - b[0]);
const badTotal = badFine.length * CLEAN_BAD_FINE;
const seatList = set => [...set].sort((a, b) => a - b).join("、");

// ⑧ 全班潔牙達成獎勵（2026-12-19 起正式計入；全班一起達標、在學每人同額）──────────
const teeth = classTeethRate(weekLogs.map(l => ({
  date: (l.properties?.["日期"]?.date?.start ?? "").slice(0, 10), pn: sel(l, "正負向"), desc: titleOf(l), students: relIds(l, "學生"),
})), roster.map(r => r.id), wk.workDays);
const teethBySeat = new Map(teeth.hit ? roster.map(r => [r.seat, TEETH_PAY]) : []);
const teethTotal = TEETH_PAY * teethBySeat.size;

// ── 防重複：①③④⑤ 本週是否已經入過帳（2026-09-04 新增）────────────
/* ② 靠「紀錄id×學生id」防重複，①③④⑤ 原本完全沒有防線——只要公式跑得出來就照列，
   於是 09-04 手動發完薪水後，同日的試算又把同一筆 1115 幣列成「尚未入帳」。
   照著再入一次就是全班薪水發兩次，而且帳本不會有任何錯誤訊息。
   判定鍵＝帳本「事由」開頭的「第N週…」（入帳端寫死的格式），只認本學期第 TERM_NO 週。 */
/* 只看最近 7 天的帳列——「第1週薪水」下學期還會再出現一次（四下第1週），
   單靠事由字串會誤判成已入帳而整週不發薪。 */
const since = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
/* 帳本的「事由」是 title 不是 rich_text，txt() 讀不到（首版就栽在這裡，
   ⚠️ 完全不會報錯，只是防重複整條失效）。兩種都讀。 */
const anyText = (p, k) => ((p.properties?.[k]?.title ?? p.properties?.[k]?.rich_text ?? [])).map(t => t.plain_text).join("");
const paidOf = (re) => {
  const hit = ledger.filter(b => re.test(anyText(b, "事由"))
    && (b.properties?.["日期"]?.date?.start ?? "") >= since);
  return { n: hit.length, sum: hit.reduce((a, b) => a + (num(b, "金額") ?? 0), 0) };
};
const W = TERM_NO;
const paid = {
  job: paidOf(new RegExp(`^第${W}週薪水（`)),
  clean: paidOf(new RegExp(`^第${W}週打掃薪水`)),
  lunch: paidOf(new RegExp(`^第${W}週午餐工作薪水`)),
  routine: paidOf(new RegExp(`^第${W}週(班級)?常規獎勵`)),
  hw: paidOf(new RegExp(`^第${W}週作業完成獎勵`)),
  teeth: paidOf(new RegExp(`^第${W}週全班潔牙達成獎勵`)),
};
const mark = (p) => p.n ? `　⚠️ **已入帳 ${p.sum} 幣（${p.n} 筆），本次不重複計**` : "";

// ── 報表 ────────────────────────────────────────────────────────
/* 薪水類逐人明細（2026-09-18 新增）：①③④⑤ 沒有腳本入帳，是由 Claude Code 逐筆建帳本列，
   而逐人金額只有這支算得出來。不印出來，入帳端就只能自己算一次——那是兩份會漂的公式。
   ⚠️ 本 repo 為 PUBLIC：只印座號與金額，不印姓名。 */
const perSeat = m => [...m.entries()].sort((a, b) => a[0] - b[0]).map(([s, v]) => `${s}:${v}`).join(" ");
console.log(`💰 薪水類逐人明細（單位：幣）`);
console.log(`　① 職務薪水　　${roster.filter(r => r.pay).sort((a, b) => a.seat - b.seat).map(r => `${r.seat}:${r.pay}`).join(" ")}`);
console.log(`　③ 打掃薪水　　${perSeat(new Map([...cleanBySeat].map(([s, n]) => [s, n * CLEAN_PAY])))}`);
console.log(`　④ 午餐薪水　　${perSeat(new Map([...lunchBySeat].map(([s, n]) => [s, n * LUNCH_PAY])))}`);
console.log(`　⑤ 常規獎勵　　${perSeat(routineBySeat)}`);
console.log(`　⑧ 潔牙達成　　${perSeat(teethBySeat)}`);
// 入帳端 f31 的 payload 直接整行複製（座號→金額；只印座號與金額）
const asObj = m => Object.fromEntries([...m.entries()].sort((a, b) => a[0] - b[0]).map(([s, v]) => [String(s), v]));
console.log(`　f31 payload　${JSON.stringify({
  job: asObj(new Map(roster.filter(r => r.pay).map(r => [r.seat, r.pay]))),
  clean: asObj(new Map([...cleanBySeat].map(([s, n]) => [s, n * CLEAN_PAY]))),
  lunch: asObj(new Map([...lunchBySeat].map(([s, n]) => [s, n * LUNCH_PAY]))),
  routine: asObj(routineBySeat),
  teeth: asObj(teethBySeat),
})}`);

const total = salary + rewardSum + cleanTotal + lunchTotal + routineTotal + hwTotal + badTotal + teethTotal;
// 實際還要入帳的＝扣掉已入過帳的那幾項（②本來就只算未入帳的；⑦ 已入帳者必有寫回列，已在上面排除）
const due = (paid.job.n ? 0 : salary) + rewardSum + (paid.clean.n ? 0 : cleanTotal)
  + (paid.lunch.n ? 0 : lunchTotal) + (paid.routine.n ? 0 : routineTotal) + (paid.hw.n ? 0 : hwTotal) + badTotal
  + (paid.teeth.n ? 0 : teethTotal);
// ── 🎈 通膨體檢（2026-09-12 老師指示自動化）───────────────────────────────
/* 為什麼要做：作業完成 +5 之類的定額不是失衡主因（占總收入約 9%），真正會讓獎勵失去意義的是
   「錢一直進、沒什麼出去」。兩週實測：總收入 5427 幣、總支出只 730 幣（12.4%），
   平均餘額 174 幣 ≈ 商店中位價的 3 倍——什麼都買得起，特權就不特別了。
   所以每週試算順手算兩個數字，過線才出聲（沒過線只印一行，不要變成每週都在喊的罐頭警示）。
   指標一：當週消費÷當週收入（低＝錢只進不出）
   指標二：全班平均餘額÷商店中位價（>3 就該動手，門檻由老師 2026-09-12 裁定） */
const INFL_RATIO_LIMIT = 3;     // 平均餘額 ÷ 商店中位價
const INFL_SPEND_FLOOR = 0.15;  // 當週消費÷收入 低於這個值＝錢幾乎沒流出
const inWeek = b => {
  const d = (b.properties?.["日期"]?.date?.start ?? "").slice(0, 10);
  return d >= WEEK_FROM && d <= WEEK_TO;
};
let wkIn = 0, wkOut = 0, balAll = 0;
for (const b of ledger) {
  const amt = num(b, "金額") ?? 0;
  balAll += amt;
  if (!inWeek(b)) continue;
  if (amt > 0) wkIn += amt; else wkOut += -amt;
}
const storeRows = (await queryAll(DS.store))
  .filter(p => p.properties?.["上架"]?.checkbox && (num(p, "價格") ?? 0) > 0);
const prices = storeRows.map(p => num(p, "價格")).sort((a, b) => a - b);
const median = prices.length
  ? (prices.length % 2 ? prices[(prices.length - 1) / 2]
    : Math.floor((prices[prices.length / 2 - 1] + prices[prices.length / 2]) / 2 + 0.5))
  : 0;
const avgBal = roster.length ? Math.floor(balAll / roster.length + 0.5) : 0;
const ratio = median ? avgBal / median : 0;
const spendRate = wkIn ? wkOut / wkIn : 0;
/* 2026-10-04 廢止：原「🎯 共同目標啟用條件」（兌換過的學生 ≥80% 或兌換總額 ≥ 發出總額 50%）。
   老師 2026-10-04 確認第二個集資目標＝期末夢幻餐點（🏪 商店 ⑥ 層已建列，11/09 自動上架），
   兩個目標都已排定，不再需要「要不要再開一個」的提醒；集資一律由商店 ⑥ 層驅動（SPEC_班級經濟機制 §2）。 */

// ── 📈 W：全班每人平均每週實得金幣（SPEC_班級經濟機制 §3-1）───────────────
/* 算法正本在 lib/price.mjs 的 evaluate()（f33 決定調不調也呼叫同一支），這裡只負責印「近 4 週中位數」。
   達標觸發制（2026-09-24）：R＝M÷上次定價時的 W，±15% 連續 2 週就調；要不要調以 f33 的收件匣列為準
   （f33 讀得到調價公告、知道上次定價點；這裡沒讀公告，只印 M）。 */
const ledgerRows = ledger.map(b => ({
  date: (b.properties?.["日期"]?.date?.start ?? "").slice(0, 10), amount: num(b, "金額") ?? 0, type: sel(b, "類型") }));
const ev = evaluate({ ledgerRows, weeksFile, rosterN: roster.length, today, fixedBase: await loadFixedBase() });

const inflLines = [];
inflLines.push(ev.M == null
  ? `📈 W（每人每週實得）　已結完的上課週還不到 4 週，暫不計算`
  : `📈 **近 4 週中位數 W＝${ev.M} 幣**／人／週（不含學期第 1 週、不含消費；本週還沒入帳不算）`
    + `\n　　浮動價格的基準（SPEC §3-1）。f33 每週拿它跟上次定價時比：±15% 連續 2 週就調價（監測期只記錄；115 學年 W₀＝60 已於 9/28 定案），公告週內可否決。`);
inflLines.push(`🎈 通膨體檢　平均餘額 ${avgBal} 幣 ÷ 商店中位價 ${median} 幣＝**${ratio.toFixed(1)} 倍**`
  + `（門檻 ${INFL_RATIO_LIMIT}）｜本週收入 ${wkIn} 幣、支出 ${wkOut} 幣＝流出率 ${(spendRate * 100).toFixed(0)}%`);
if (ratio > INFL_RATIO_LIMIT || (wkIn > 0 && spendRate < INFL_SPEND_FLOOR)) {
  inflLines.push(`　⚠️ **過線了**${ratio > INFL_RATIO_LIMIT ? "（餘額太厚：什麼都買得起，特權就不特別了）" : ""}`
    + `${wkIn > 0 && spendRate < INFL_SPEND_FLOOR ? "（流出率太低：錢只進不出）" : ""}`);
  // 2026-10-03：原「建議三選一」處方已與定案衝突（加高階特權作廢 2026-09-19；調價改由 f33 浮動價格 2026-09-24；集資受啟用條件管制 2026-09-12）
  inflLines.push(`　→ 過線不需手動處理：調價交給每週「調價監測」自動判斷（SPEC_班級經濟機制 §3），存款累積有期末 100:1 好兒童章出口`);
} else {
  inflLines.push(`　✅ 在合理範圍，不必調整。`);
}

const lines = [
  `【${WEEK} 週結試算】試算於 ${today}，**尚未入帳**`,
  `🗓️ 本週工作日 ${WORK_DAYS} 天${offNote ? `（${offNote}）` : ""}——③④⑤ 依此計`,
  `① 職務薪水　　　${salary} 幣（${roster.length - noPay.length} 人）${noPay.length ? `｜未填週薪：座號 ${noPay.join("、")}` : ""}${mark(paid.job)}`,
  `② 獎懲入帳　　　${rewardSum >= 0 ? "+" : ""}${rewardSum} 幣（${rewardN} 筆待入帳）｜本週紀錄庫有金幣的 ${logs.length} 列、帳本獎懲列 ${bkWeekN} 筆（其中 ${bkWeekRel} 筆有掛紀錄庫）${
    dueBySeat.size ? `
　　待入帳明細：${[...dueBySeat.entries()].sort((a, b) => a[0] - b[0]).map(([s2, v]) => `座號${s2} ${v >= 0 ? "+" : ""}${v}`).join("、")}` : ""}${
    oldN ? `
　　ℹ️ 另有 ${oldN} 筆／${oldSum} 幣是**舊帳**：帳本本週已有同學生、同金額、同事由的列，只是沒掛紀錄庫 relation（早期逐筆入帳的批次）——**已排除，不重複發**` : ""}${onceNote}`,
  `③ 打掃薪水　　　${cleanTotal} 幣（${cleanTimes} 次 × ${CLEAN_PAY}＝${[...cleanShares.values()].reduce((a, b) => a + b, 0)} 份×${WORK_DAYS} 天 ＋ 支援 ${supportTimes} − 缺席 ${absentTimes} − 未達標 ${badTimes} − 免打掃券 ${freeTimes}${freeDup ? `（另 ${freeDup} 次同日已記缺席，不重扣）` : ""}）${noClean.length ? `｜無掃區：座號 ${noClean.join("、")}` : ""}${mark(paid.clean)}`,
  `④ 午餐工作薪水　${lunchTotal} 幣（${lunchTimes} 次 × ${LUNCH_PAY}＝固定崗 ${fixedLunch.size} 人＋第 ${round} 輪輪值 ${rotSeats.join("、")}，支援 ${sumMap(lunchSup)} − 缺席 ${sumMap(lunchAbs)}）${mark(paid.lunch)}`,
  ROUTINE_ENABLED
    ? `⑤ 班級常規獎勵　${routineTotal} 幣${routineDetail.length ? `｜未全勤：${routineDetail.join("、")}` : "（全班全勤）"}${mark(paid.routine)}`
    : `⑤ 班級常規獎勵　**本週不計**（尚未開始逐日追蹤常規；要開啟改 f24 的 ROUTINE_ENABLED）`,
  hwDone.size
    ? `⑥ 作業完成獎勵　${hwTotal} 幣（${hwGive.length} 人）${hwNo.length ? `｜不給：座號 ${hwNo.join("、")}` : ""}${hwWb.size ? `｜已寫回紀錄庫、改由②入帳：座號 ${seatList(hwWb)}` : ""}${mark(paid.hw)}`
    : `⑥ 作業完成獎勵　0 幣（本週無作業完成 tally，不給）${mark(paid.hw)}`,
  `⑦ 打掃未達標班規③　${badTotal} 幣`
    + (badFine.length ? `（${badFine.map(([s, n]) => `座號${s}（${n} 次）`).join("、")}，各 ${CLEAN_BAD_FINE}；入帳時先寫回紀錄庫）` : "（本週無人累計 ≥3 次）")
    + (badWb.size ? `｜已寫回紀錄庫、改由②入帳：座號 ${seatList(badWb)}` : ""),
  `⑧ 全班潔牙達成獎勵　${teethTotal} 幣｜達成率 ${pct(teeth.rate)}（沒潔牙 ${teeth.miss}／應潔牙 ${teeth.due} 人次）`
  + `｜門檻 ${TEETH_TARGET}% → ${teeth.hit ? `達標，在學每人 +${TEETH_PAY}` : "未達標，本週不發"}${mark(paid.teeth)}`,
  `　　　　　　　　合計 ${total} 幣`
  + (due === total ? "" : `\n　　　　　　　　**本次實際待入帳 ${due} 幣**（其餘已入帳，見上方 ⚠️）`),
  `確認無誤 → 在 Claude Code 說「週結」即入帳（**只入「待入帳」的部分**）；有問題就先改資料再說一次。`,
  ...inflLines,
];
console.log("\n" + lines.join("\n"));

// 要不要建待審（老師 2026-10-16 裁定）：全部已入帳的週不再多建一張單子；判斷只吃上面已算好的已入帳偵測（U83）
const inbox = settleInboxDecision({
  formula: {
    job: { total: salary, paidN: paid.job.n }, clean: { total: cleanTotal, paidN: paid.clean.n },
    lunch: { total: lunchTotal, paidN: paid.lunch.n }, routine: { total: routineTotal, paidN: paid.routine.n },
    hw: { total: hwTotal, paidN: paid.hw.n }, teeth: { total: teethTotal, paidN: paid.teeth.n },
  },
  rewardN, badN: badFine.length,
  ledgerHits: Object.values(paid).reduce((a, p) => a + p.n, 0) + bkWeekRel,
});
console.log(`\n📮 收件匣：${inbox.create ? "會建立／刷新待審" : "不建待審"}——${inbox.reason}`);

if (!isExecute()) { console.log("\n🔍 dry-run：未建立待審任務（要建請用 mode=execute）"); process.exit(0); }

// ── 寫入收件匣（狀態＝待審；不碰帳本）──────────────────────────────
/* 同一週已有待審的試算就「刷新」它，不要跳過也不要疊第二筆：
   跳過會讓週五排程沿用幾天前的舊金額（獎懲每天都在長），疊第二筆則是兩張單子要對。 */
const prev = (await queryAll(DS.inbox)).find(p =>
  (p.properties?.["任務原文"]?.title ?? []).map(t => t.plain_text).join("").includes(`${WEEK} 週結試算`)
  && (p.properties?.["狀態"]?.select?.name ?? "") === "待審");
if (prev) {
  const u = await updatePage(prev.id, {
    "任務原文": { title: rt(`${WEEK} 週結試算（自動・${today} 更新）`) },
    "執行紀錄": { rich_text: rt(lines.join("\n")) },
  });
  if (!u.ok) { console.error(`❌ 刷新待審任務失敗：${u.status} ${u.json?.message ?? ""}`); process.exit(1); }
  console.log(`\n♻️ 已刷新收件匣既有的待審試算（合計 ${total} 幣）`);
  process.exit(0);
}

if (!inbox.create) {
  console.log(`\n⏭️ 本週已入帳，略過建立待審（${inbox.reason}）`);
  console.log(`::notice title=週結試算::${WEEK} 本週已入帳，略過建立待審`);
  process.exit(0);
}

const r = await api("POST", "/pages", {
  parent: { type: "data_source_id", data_source_id: DS.inbox },
  properties: {
    "任務原文": { title: rt(`${WEEK} 週結試算（自動）`) },
    "狀態": { select: { name: "待審" } },
    "路由ID": { rich_text: rt("R03") },
    "執行紀錄": { rich_text: rt(lines.join("\n")) },
    "學年": { select: { name: YEAR } },
  },
});
if (!r.ok) { console.error(`❌ 建立待審任務失敗：${r.status} ${r.json?.message ?? ""}`); process.exit(1); }
console.log(`\n✅ 已在收件匣建立待審任務（合計 ${total} 幣，等老師確認）`);
