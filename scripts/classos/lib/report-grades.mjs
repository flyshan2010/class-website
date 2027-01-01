/**
 * 學習報告四等第＋生活技能分數機器判（SPEC_學習報告評分標準v2 §0、§4，2026-09-28 定稿）。
 * 純函式、不讀檔、不連 Notion；participation-grade.mjs 讀 prep.json 後呼叫這裡。
 * 正本在班網 repo（2026-10-18 BX 線自 班級事務/.claude/workflows/ 搬來）：GitHub Actions 的學期日常換分（lib/term-daily-hw.mjs）
 * 也要用同一套週等第判法，Actions 只拿得到本 repo；舊位置留一行轉接檔，影子試跑腳本照舊 import。
 * 量尺一律整數（一項一分、每日相加），只有生活技能分數的 ×0.5 在最後用整數算四捨五入，沒有小數誤差。
 *
 * 紀錄格式（prep.json records 的一筆）：{ date, category, subject, polarity: "＋"|"－"|"中性", level: 1-3|null, desc, score? }
 * 請假日檢核台只產生中性紀錄（2026-11-18 起到校請假送中性「到校請假」、作業請假不算未交、各站自動帶入請假），
 * 中性紀錄不進任何扣分，所以「沒有負向紀錄的日子」＝本分做到，正好等於 SPEC「請假算滿分」，不需要另外判斷請假。
 */

// ── 通則 ──
export const GRADES = ["特優", "優", "甲", "乙", "丙"];
const pnOf = p => (/[+＋正]/.test(p ?? "") ? "＋" : /[-－負]/.test(p ?? "") ? "－" : null);
const lvOf = v => (v === null || v === undefined || v === "" ? null : Number(v));
const has = (r, words) => words.some(w => (r.desc ?? "").includes(w));

/** 本週五個上課日（週一到週五）。放假日沒有紀錄＝本分，門檻不因放假變難。 */
export function weekDays(start) {
  const d0 = new Date(`${start}T00:00:00Z`);
  const dow = (d0.getUTCDay() + 6) % 7; // 週一＝0
  return Array.from({ length: 5 }, (_, i) => new Date(d0.getTime() + (i - dow) * 86400000).toISOString().slice(0, 10));
}

/** §0-4 降一級（程度 ≥2 的個人負向＝非輕微；最低到甲），再套 §0-5 乙／丙門檻（覆蓋）。
 *  程度 1 的負向是輕微，已經在每日量尺扣過，不再降級（SPEC 4-1 範例⑤：每天舉手＋一次講話＝9＝優）。 */
export function applyNegatives(grade, negLevels) {
  let g = grade;
  if (negLevels.some(l => l >= 2)) g = g === "特優" ? "優" : "甲";
  const n1 = negLevels.filter(l => l === 1).length;
  const n2 = negLevels.filter(l => l === 2).length;
  const n3 = negLevels.filter(l => l >= 3).length;
  if (n2 >= 3 || n3 >= 1) return "丙";
  if (n1 >= 5 || n2 >= 1) return "乙";
  return g;
}

/** 每日量尺：當天基準 base（本分）；有正向就取當天最高一級取代基準；負向每筆再扣。 */
function dailySum(days, recsOf, { base, posValue, negValue }) {
  let sum = 0;
  for (const day of days) {
    const rs = recsOf(day);
    const pos = rs.filter(r => r.pn === "＋").map(posValue);
    const top = pos.length ? Math.max(base, ...pos) : base;
    sum += top - rs.filter(r => r.pn === "－").reduce((a, r) => a + negValue(r), 0);
  }
  return sum;
}

function norm(recs) {
  return recs.map(r => ({ ...r, pn: pnOf(r.polarity), level: lvOf(r.level), desc: r.desc ?? "" }));
}
function byDay(recs, days) {
  const set = new Set(days);
  return { recsOf: day => recs.filter(r => r.date === day), outside: recs.filter(r => !set.has(r.date)) };
}

// ── 4-1 上課參與 ──
const TALLY = ["舉手回答", "小組加分", "小組扣分"]; // 檢核台計次，類別可能沒標課堂表現
const HELP = ["協助發作業", "協助老師"];          // 老師 09-25：幫忙歸人際互動
// 課堂作答（R18 assess 列，如「國L7-2 課堂作答：小考 4/5・課中 1/2」；SPEC_單節課簡報v4 §6.4）。
// 老師 2026-10-22 裁定：＋ 照一般課堂表現進每日量尺（當天 +2）；－ 只扣該科分數 0.5，不進量尺、不數乙丙門檻。
const ASSESS = "課堂作答";
export function classroomRecords(recs) {
  return norm(recs).filter(r => (r.category === "課堂表現" || has(r, TALLY)) && !has(r, HELP) && r.pn)
    .filter(r => !(r.pn === "－" && r.desc.includes("小組扣分")))  // 小組扣分不算個人負向
    .filter(r => !(r.pn === "－" && r.desc.includes(ASSESS)));     // 課堂作答答錯不扣量尺、不數乙丙
}
export function participation(recs, days) {
  const rs = classroomRecords(recs);
  const { recsOf, outside } = byDay(rs, days);
  const score = dailySum(days, recsOf, { base: 1, posValue: r => 1 + (r.level ?? 1), negValue: r => r.level ?? 1 });
  const grade = score >= 10 ? "特優" : score >= 6 ? "優" : "甲";
  const negs = rs.filter(r => r.pn === "－").map(r => r.level ?? 1);
  return { score, grade: applyNegatives(grade, negs), outside: outside.length };
}

// ── 4-2 作業成績 ──
const SETTLE = /^第\s*\d+\s*週/;                       // 週結寫回列（第N週作業完成獎勵／第N週打掃未達標）：是入帳用的彙總，不是當天狀態
const HW_REWARD = /作業完成獎勵/;
const HW_RULE = ["作業沒交", "沒有訂正"];              // 班規④（乙丙只數這些）
export function homeworkRecords(recs) {
  return norm(recs).filter(r => r.category === "作業" && r.pn && !HW_REWARD.test(r.desc) && !SETTLE.test(r.desc)).map(r => {
    if (r.pn === "＋") {
      const v = r.desc.includes("甲上上") ? 3 : r.desc.includes("甲上") ? 2 : r.level ? 1 + r.level : 1; // 完成、甲＝本分 +1
      return { ...r, value: v };
    }
    return { ...r, value: r.level ?? 1, rule: has(r, HW_RULE) };           // 未交、要訂正、甲下＝每筆 −1
  });
}
export function homework(recs, days) {
  const rs = homeworkRecords(recs);
  const { recsOf, outside } = byDay(rs, days);
  const score = dailySum(days, recsOf, { base: 1, posValue: r => r.value, negValue: r => r.value });
  const grade = score >= 7 ? "特優" : score >= 6 ? "優" : "甲";
  const negs = rs.filter(r => r.pn === "－" && r.rule).map(r => r.level ?? 1);
  return { score, grade: applyNegatives(grade, negs), outside: outside.length };
}

// ── 4-4 生活常規等第＋生活技能分數（同一個週分數）──
const LIFE = ["生活指導", "生活技能"];
const LATE = ["上學遲到"];
const TEETH = ["常規未達成", "沒潔牙", "含氟漱口水沒做"];
const CLEAN_MISS = ["打掃未達標"];
const NOSHOW = "輪到的工作或幹部職務沒做完"; // 班規⑦：打掃或午餐無故
export function lifeRecords(recs) {
  return norm(recs).filter(r => LIFE.includes(r.category) && !SETTLE.test(r.desc));
}
/** 一天的生活量尺：本份分（準時／打掃達標／潔牙各 1）＋正向取最高＋班規負向。
 *  遲到、潔牙沒做、打掃未達標是本份沒做到（該項 0 分），不是負向，不進乙丙次數。
 *  無故不掃＝打掃本份 0＋班規⑦ −1（SPEC L）：當天有「打掃缺席」且有班規⑦ 無故那一筆才算。 */
export function lifeDay(rs) {
  const late = rs.some(r => has(r, LATE));
  const teeth = rs.some(r => has(r, TEETH));
  const noShowClean = rs.some(r => r.desc === "打掃缺席") && rs.some(r => r.pn === "－" && r.desc.includes(NOSHOW));
  const clean = rs.some(r => has(r, CLEAN_MISS)) || noShowClean;
  const duty = 3 - late - teeth - clean;
  const pos = rs.filter(r => r.pn === "＋").map(r => r.level ?? 1);
  const rule = rs.filter(r => r.pn === "－" && !has(r, [...LATE, ...TEETH, ...CLEAN_MISS]));
  return { duty, bonus: pos.length ? Math.max(...pos) : 0, ruleNeg: rule.map(r => r.level ?? 1) };
}
/** 生活技能分數＝3＋（週分數−15）×0.5，.5 進位，夾 1–5（做法 B）。整數算：(週分數−9) ÷ 2 無條件進位。 */
export function lifeSkillScore(week) {
  const v = Math.ceil((week - 9) / 2); // 3 + (w-15)/2 四捨五入 = ceil((w-9)/2)，w 為整數時等價（半數一律往上）
  return Math.min(5, Math.max(1, v));
}
export function life(recs, days) {
  const rs = lifeRecords(recs);
  const { recsOf, outside } = byDay(rs, days);
  let score = 0; const negs = [];
  for (const day of days) {
    const d = lifeDay(recsOf(day));
    score += d.duty + d.bonus - d.ruleNeg.reduce((a, b) => a + b, 0);
    negs.push(...d.ruleNeg);
  }
  outside.filter(r => r.pn === "－" && !has(r, [...LATE, ...TEETH, ...CLEAN_MISS])).forEach(r => negs.push(r.level ?? 1));
  const grade = score >= 20 ? "特優" : score >= 16 ? "優" : "甲";
  return { score, grade: applyNegatives(grade, negs), skill: lifeSkillScore(score), outside: outside.length };
}

// ── 4-3 內容評量 ──
/** 導師課每週節數（課表名稱→權重）。英語(彈性) 是英師的課，不列入。課表改了這裡跟著改。 */
export const CONTENT_WEIGHTS = { 國語: 5, 數學: 4, 社會: 3, 綜合: 2, 健康: 1, 崑山活力Go: 1 };
const subjectKey = s => String(s ?? "").replace(/[（(]彈性[)）]/, "").replace(/\s/g, "").replace(/^綜合活動$/, "綜合");
/** scores：[{ subject, score }]。回傳 { grade, avg }；有讀不懂的科目或分數 → grade＝"需人工"（fail-closed）。 */
export function contentGrade(scores) {
  const by = {};
  for (const { subject, score } of scores) {
    const k = subjectKey(subject);
    if (k === "英語" || k === "其他") continue; // 科任課（英語、自然…紀錄庫科目選「其他」）不列入導師課加權
    if (!(k in CONTENT_WEIGHTS) || !Number.isFinite(score)) return { grade: "需人工", why: `科目或分數判不出：${subject ?? "（空）"} ${score}` };
    (by[k] ??= []).push(score);
  }
  const ks = Object.keys(by);
  if (!ks.length) return { grade: "甲", avg: null };
  let num = 0, den = 0;
  for (const k of ks) {
    const mean = by[k].reduce((a, b) => a + b, 0) / by[k].length;
    num += mean * CONTENT_WEIGHTS[k]; den += CONTENT_WEIGHTS[k];
  }
  const avg = num / den;
  const grade = avg >= 90 ? "特優" : avg >= 80 ? "優" : avg >= 70 ? "甲" : avg >= 60 ? "乙" : "丙";
  return { grade, avg: Math.round(avg * 10) / 10 };
}
/** 紀錄庫「評量」類 → 分數：讀 score（＝紀錄庫「分數」欄，2026-10-17 起 class-log 一律寫這欄）；
 *  舊列沒有 score 才退回描述裡的「NN 分」。缺考（score 空且描述含「缺考」）不計入。讀不到分數 → 需人工。 */
export function contentFromRecords(recs) {
  const rs = norm(recs).filter(r => r.category === "評量")
    .filter(r => !((r.score === null || r.score === undefined || r.score === "") && r.desc.includes("缺考")));
  const scores = rs.map(r => {
    const m = (r.score === "" ? null : r.score) ?? (r.desc.match(/(\d{1,3}(?:\.\d+)?)\s*分/) || [])[1];
    return { subject: r.subject, score: m === undefined || m === null ? NaN : Number(m) };
  });
  return contentGrade(scores);
}

// ── SEL 五能力分數（class-report SKILL「SEL 五能力」v11，2026-12-19 起由程式判，報告直接抄）──
// 規則表與 v10 相同（只計生活指導／人際互動／生活技能／亮點；一則可入兩項就兩項都計），v11 改三處（老師 2026-12-19 裁定）：
//   ① 同一天沒潔牙只算一次：檢核台會同時送「常規未達成」與班規⑦「午餐後沒潔牙，也沒有補刷」兩筆，v10 會扣兩次。
//   ② 整週好習慣算正向：本週沒有任何沒潔牙＝自我管理 +1 級（+0.5 分）、本週沒有遲到＝再 +1 級；整週請假不給。
//   ③「作業補交完成」（檢核台正向）算自我管理 +1 級（老師同日改裁定：原本算自我覺察，改歸作業清點＝自我管理）。
// 補刷不加分：檢核台補刷完點 ✓＝視同有潔牙，不留紀錄，系統分不出來（routine.js 2026-09-12 起兩態）。
// 老師 2026-12-19 再定歸類：生活指導（到校、作業清點、潔牙）＝自我管理；生活技能（打掃、午餐）＝負責任決策。
//   例外：生活技能裡管自己東西的（抽屜擺放整齊、桌面未整理）＝自我管理；「餐車桌面」是午餐服務，仍算負責任決策。
//   作業清點的紀錄類別是「作業」：未交、沒訂正等負向每筆 −1 級；本週有「作業完成」且沒有任何作業負向＝整週好習慣 +1 級。
//   「作業完成」每天一筆是本分，不逐筆加（逐筆加全班都會滿分）。
export const SEL_ABILITIES = ["自我覺察", "自我管理", "社會覺察", "人際技巧", "負責任決策"];
const SEL_CATS = ["生活指導", "人際互動", "生活技能", "亮點"];
const ACADEMIC = ["國語", "數學", "社會", "英語", "自然"]; // 亮點類這些科目＝課業，不算 SEL
const ACADEMIC_DESC = ["成績優異", "期中考", "期末考", "普測", "小考"]; // 科目空白但內容是課業（f56 第 9、11 週真資料）
const CLASS_AWARD = ["全班", "榮譽競賽"]; // 全班一起得的獎（生活榮譽競賽）不是個人表現，正式報告也沒算（f56 第 1、10、12 週）
const REFLECT = ["說出感受", "反省", "承認錯誤"];
const CARE = ["幫助", "協助", "同理", "關心", "安慰"]; // v10 舊規則用：含這些就人際技巧＋社會覺察兩項都計
// 老師 2026-12-19：人際互動一筆只歸一項——同學出了意外、受傷、心情不好、缺東西，自己發現後主動去幫＝社會覺察；
//   其餘（日常幫忙、服務、合作、教同學、協助發作業／老師）＝人際技巧（預設）。負向：嘲笑、取笑、排擠＝社會覺察，其餘＝人際技巧。
const AWARE = ["翻倒", "打翻", "弄濕", "受傷", "跌倒", "摔", "保健室", "擦藥", "關心", "安慰", "同理", "口渴", "善後", "借"];
const AWARE_NEG = ["嘲笑", "取笑", "排擠"];
const OWN = ["主動承擔", "修復", "選擇"];
const SUPPORT = ["打掃支援", "午餐支援"];             // SKILL：支援＝負責任決策 +0.5
const PERSONAL = /抽屜|(?<!餐車)桌面/;               // 老師 2026-12-19：生活技能裡管自己東西的（抽屜擺放整齊、桌面未整理）改算自我管理
const HW_MAKEUP = "作業補交完成";
const LEAVE = "到校請假";
const V11 = { dedupeTeeth: true, weeklyHabits: true, hwMakeup: true, hwSelf: true, splitSocial: true };
// v12（老師 2027-01-01 裁定，2027-01-04 起的週次適用；之前的週次照 v11，已發布報告不重算）：
//   ① keepTrend：本週該能力合計為正 → 不低於上週；合計為負 → 不高於上週（原本一律從 3 重算，上週 5＋好表現會掉到 4）。
//   ② noShowDuty：「輪到的工作或幹部職務沒做完」（班規⑦，紀錄類別是生活指導）改算負責任決策，不算自我管理。
export const V12_FROM = "2027-01-04";
const V12 = { ...V11, keepTrend: true, noShowDuty: true };
/** 依該週日期選規則版本。 */
export const selRule = days => ((days?.[0] ?? "") >= V12_FROM ? V12 : V11);
const hwNeg = r => r.category === "作業" && r.pn === "－" && !SETTLE.test(r.desc);

/** 一筆紀錄歸入哪些能力（空陣列＝不計）。 */
export function selAbilities(r, opt = V11) {
  if (!r.pn || SETTLE.test(r.desc)) return [];
  if (r.category === "作業") {
    if (r.pn === "＋") return opt.hwMakeup && r.desc.includes(HW_MAKEUP) ? ["自我管理"] : [];
    return opt.hwSelf ? ["自我管理"] : [];                 // 作業清點負向（未交、沒訂正、甲下）
  }
  const cat = has(r, HELP) ? "人際互動" : r.category; // 老師 09-25：協助發作業／協助老師歸人際互動
  if (!SEL_CATS.includes(cat)) return [];
  if (cat === "亮點") return ACADEMIC.includes(subjectKey(r.subject)) || has(r, ACADEMIC_DESC) || has(r, CLASS_AWARD) ? [] : ["自我覺察"];
  const out = [];
  if (cat === "人際互動") {
    if (!opt.splitSocial) { out.push("人際技巧"); if (has(r, CARE)) out.push("社會覺察"); }
    else out.push(!has(r, HELP) && has(r, r.pn === "＋" ? AWARE : AWARE_NEG) ? "社會覺察" : "人際技巧");
  }
  else if (opt.noShowDuty && has(r, [NOSHOW])) out.push("負責任決策");
  else if ((cat === "生活技能" && !PERSONAL.test(r.desc)) || has(r, SUPPORT)) out.push("負責任決策");
  else { out.push("自我管理"); if (has(r, OWN)) out.push("負責任決策"); }
  if (has(r, REFLECT)) out.push("自我覺察");
  return out;
}

/** 3＋級數合計×0.5，.5 進位，夾 1–5。整數算：floor((級數合計＋7)÷2)。 */
const selScore = h => Math.min(5, Math.max(1, Math.floor((h + 7) / 2)));

/** v12：合計為正不低於上週、合計為負不高於上週；正負抵銷（0）或查無上週 → 照公式。 */
const withTrend = (score, h, p) => (!p || h === 0 ? score : h > 0 ? Math.max(score, p) : Math.min(score, p));

// ── 五向度的國語／數學／社會／人際互動（2027-01-01 起由程式判，報告直接抄；生活技能另算，見 4-4）──
export const DIMS = ["國語", "數學", "社會", "人際互動"];
/** 一筆紀錄算進哪個向度（null＝不計）。作業、評量不計；協助發作業／協助老師歸人際互動。 */
export function dimOf(r) {
  if (SETTLE.test(r.desc ?? "")) return null;
  if (r.category === "人際互動" || has(r, HELP)) return "人際互動";
  if (r.category !== "課堂表現" && !has(r, TALLY)) return null;
  const s = subjectKey(r.subject);
  return DIMS.slice(0, 3).includes(s) ? s : null;
}
/** 四向度分數：3＋Σ(±程度×0.5)，程度空白當 1，中性不加不扣；整週沒紀錄（含中性）沿用上週，查無上週＝3。
 *  2027-01-04 起（v12，老師 2027-01-01 裁定）同 SEL：合計為正不低於上週、合計為負不高於上週。 */
export function dims(recs, days, prev = {}, opt = selRule(days)) {
  const h = Object.fromEntries(DIMS.map(d => [d, null]));
  for (const r of norm(recs)) {
    const d = dimOf(r);
    if (d) h[d] = (h[d] ?? 0) + (r.pn === "＋" ? 1 : r.pn === "－" ? -1 : 0) * (r.level ?? 1);
  }
  return Object.fromEntries(DIMS.map(d => [d, h[d] === null ? (Number(prev[d]) || 3)
    : opt.keepTrend ? withTrend(selScore(h[d]), h[d], Number(prev[d])) : selScore(h[d])]));
}

/** 一位學生本週 SEL 五能力。prev＝上週分數（沒有就 3）；該能力本週沒有任何計入項目 → 沿用上週。
 *  回傳 { 分數: {能力: 1–5}, 整週好習慣: ["本週天天潔牙", …] }（有請假的週改「本週到校的每一天都有潔牙／準時」）（後者給 SEL 觀察引用當證據）。
 *  attend＝本週有上課的日子（school-days.mjs 的 attendDays）。放假日不算到校，上課日全部請假就不給整週好習慣
 *  （2026-12-31 老師同意：1/1 放假、12/28–12/31 都請假的學生被多給 0.5×2）。 */
export function sel(recs, days, prev = {}, opt = selRule(days), attend = days) {
  const rs = norm(recs);
  const h = Object.fromEntries(SEL_ABILITIES.map(a => [a, null]));
  const add = (a, v) => { h[a] = (h[a] ?? 0) + v; };
  const teethDays = new Set();
  for (const r of rs) {
    const abs = selAbilities(r, opt);
    if (!abs.length) continue;
    if (opt.dedupeTeeth && r.pn === "－" && abs.includes("自我管理") && has(r, TEETH)) {
      if (teethDays.has(r.date)) continue; // 同一天第二筆（常規未達成＋班規⑦）不再扣
      teethDays.add(r.date);
    }
    const v = (r.pn === "＋" ? 1 : -1) * (r.level ?? 1);
    for (const a of abs) add(a, v);
  }
  const habits = [];
  if (opt.weeklyHabits) {
    const set = new Set(days);
    const inWeek = rs.filter(r => set.has(r.date));
    const leave = new Set(inWeek.filter(r => r.desc.includes(LEAVE)).map(r => r.date));
    if (attend.some(d => !leave.has(d))) {
      // 有請假的週：分數照給，字改成「到校的每一天」，報告不寫成天天（老師 2026-12-19）
      const each = days.some(d => leave.has(d)) ? "本週到校的每一天都" : "本週天天";
      if (!inWeek.some(r => r.pn === "－" && has(r, TEETH))) habits.push(each === "本週天天" ? "本週天天潔牙" : each + "有潔牙");
      if (!inWeek.some(r => r.pn === "－" && has(r, LATE))) habits.push(each === "本週天天" ? "本週天天準時到校" : each + "準時");
      if (opt.hwSelf && inWeek.some(r => r.category === "作業" && r.desc === "作業完成") && !inWeek.some(hwNeg)) habits.push("本週作業都交齊");
      for (const _ of habits) add("自我管理", 1);
    }
  }
  const 分數 = Object.fromEntries(SEL_ABILITIES.map(a => [a, h[a] === null ? (Number(prev[a]) || 3)
    : opt.keepTrend ? withTrend(selScore(h[a]), h[a], Number(prev[a])) : selScore(h[a])]));
  return { 分數, 整週好習慣: habits };
}

/** 一位學生本週全部機器判。 */
export function gradeStudent(recs, days, prevSel = {}, attend = days, prevDims = {}) {
  const p = participation(recs, days), h = homework(recs, days), l = life(recs, days), c = contentFromRecords(recs), e = sel(recs, days, prevSel, undefined, attend);
  return {
    上課參與: p.grade, 作業成績: h.grade, 生活常規: l.grade, 內容評量: c.grade, 生活技能分數: l.skill,
    週分數: { 上課參與: p.score, 作業: h.score, 生活: l.score },
    向度分數: { ...dims(recs, days, prevDims), 生活技能: l.skill },
    SEL: e.分數, SEL整週好習慣: e.整週好習慣,
    ...(c.why ? { 需人工: c.why } : {}),
    週外紀錄: p.outside + h.outside + l.outside,
  };
}
