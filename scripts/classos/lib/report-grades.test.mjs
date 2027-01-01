// 跑法：node --test report-grades.test.mjs
// 題目＝SPEC_學習報告評分標準v2 §4 的範例，答案寫死；規則一漂這裡就紅。只用虛構事件，不含學生資料。
import test from "node:test";
import assert from "node:assert/strict";
import { weekDays, applyNegatives, participation, homework, life, lifeSkillScore, contentGrade, contentFromRecords, gradeStudent, sel, selAbilities, dims, dimOf } from "./report-grades.mjs";

const D = weekDays("2026-09-21"); // 週一～週五 09-21～09-25
const [MON, TUE, WED, THU, FRI] = D;
const R = (date, category, polarity, level, desc, extra = {}) => ({ date, category, subject: null, polarity, level, desc, ...extra });
const hand = d => R(d, "課堂表現", "＋", null, "在國語課舉手回答", { subject: "國語" });
const talk = d => R(d, "課堂表現", "－", 1, "上課講話");
const done = d => R(d, "作業", "＋", null, "作業完成");
const noHw = d => R(d, "作業", "－", 1, "作業沒交");
const noTeeth = d => [R(d, "生活指導", "－", null, "常規未達成"), R(d, "生活指導", "－", 1, "午餐後沒潔牙，也沒有補刷")];

test("週一到週五：從任何一天起算都回到同一週", () => {
  assert.deepEqual(weekDays("2026-09-24"), D);
  assert.equal(D.length, 5);
  assert.equal(MON, "2026-09-21");
  assert.equal(FRI, "2026-09-25");
});

test("4-1 上課參與範例①～⑥", () => {
  assert.deepEqual([participation([], D).score, participation([], D).grade], [5, "甲"]);                      // ①
  assert.deepEqual([participation([hand(MON)], D).score, participation([hand(MON)], D).grade], [6, "優"]);    // ②
  const all = D.map(hand);
  assert.deepEqual([participation(all, D).score, participation(all, D).grade], [10, "特優"]);                 // ③
  const four = [R(TUE, "課堂表現", "＋", 2, "帶動小組討論"), hand(THU)];
  assert.deepEqual([participation(four, D).score, participation(four, D).grade], [8, "優"]);                  // ④
  const five = [...D.map(hand), talk(WED)];
  assert.deepEqual([participation(five, D).score, participation(five, D).grade], [9, "優"]);                  // ⑤ 輕微不降級
  assert.equal(participation(D.map(talk), D).grade, "乙");                                                    // ⑥
});

test("4-1 同日取最高、負向當天扣、只有講話＝0", () => {
  const twoSubjects = [hand(MON), R(MON, "課堂表現", "＋", 1, "數學課主動發表", { subject: "數學" })];
  assert.equal(participation(twoSubjects, D).score, 6);         // 同天國語數學都舉手仍 +2
  assert.equal(participation([hand(MON), talk(MON)], D).score, 5); // 舉手又講話＝1
  assert.equal(participation([talk(MON)], D).score, 4);         // 只有講話＝0
});

test("4-1 小組扣分不算個人、小組加分算 +2、協助發作業不算課堂", () => {
  const g = [R(MON, "班級", "＋", null, "在數學課小組加分"), R(TUE, "班級", "－", null, "在數學課小組扣分")];
  assert.deepEqual([participation(g, D).score, participation(g, D).grade], [6, "優"]);
  assert.equal(participation([R(MON, "課堂表現", "＋", 1, "協助發作業訂正")], D).score, 5);
});

test("§0-4／0-5 降一級與乙丙門檻", () => {
  assert.equal(applyNegatives("特優", [2]), "乙");  // 程度2 一次＝乙（覆蓋）
  assert.equal(applyNegatives("特優", [3]), "丙");
  assert.equal(applyNegatives("優", [2, 2, 2]), "丙");
  assert.equal(applyNegatives("特優", [1, 1, 1, 1]), "特優"); // 輕微不降級
  assert.equal(applyNegatives("甲", [1, 1, 1, 1, 1]), "乙");
});

test("4-2 作業成績範例①～⑤", () => {
  const five = D.map(done);
  assert.deepEqual([homework(five, D).score, homework(five, D).grade], [5, "甲"]);                              // ①
  const a = [...five, R(WED, "作業", "＋", 1, "8號甲本甲上")];
  assert.deepEqual([homework(a, D).score, homework(a, D).grade], [6, "優"]);                                    // ②
  const b = [...five, R(WED, "作業", "＋", 2, "8號甲本甲上上")];
  assert.deepEqual([homework(b, D).score, homework(b, D).grade], [7, "特優"]);                                  // ③
  const c = [...five, R(TUE, "作業", "＋", 1, "甲本甲上"), R(THU, "作業", "＋", 1, "甲本甲上")];
  assert.equal(homework(c, D).grade, "特優");                                                                   // ③ 甲上兩天
  const d = [done(MON), noHw(TUE), done(WED), done(THU), done(FRI)];
  assert.deepEqual([homework(d, D).score, homework(d, D).grade], [4, "甲"]);                                    // ④ 當天只有未交＝0
  assert.equal(homework(D.map(noHw), D).grade, "乙");                                                         // ⑤
});

test("4-2 兩份完成一份未交＝0；週結獎勵列不算；甲下 −1 但不進班規次數", () => {
  assert.equal(homework([done(MON), done(MON), noHw(MON)], D).score, 4);
  assert.equal(homework([R(FRI, "作業", "＋", null, "第4週作業完成獎勵")], D).score, 5);
  const low = D.map(d => R(d, "作業", "－", 1, "甲本甲下要重寫"));
  assert.deepEqual([homework(low, D).score, homework(low, D).grade], [0, "甲"]);
});

test("4-4 生活範例①～⑦（等第＋生活技能分數）", () => {
  const chk = (recs, score, grade, skill) => assert.deepEqual([life(recs, D).score, life(recs, D).grade, life(recs, D).skill], [score, grade, skill]);
  chk([], 15, "甲", 3);                                                                          // ①
  chk(noTeeth(TUE), 14, "甲", 3);                                                                // ② 本份不進乙丙
  chk([...noTeeth(TUE), ...noTeeth(THU)], 13, "甲", 2);                                          // ③
  chk([R(WED, "生活技能", "＋", null, "打掃支援")], 16, "優", 4);                                 // ④
  chk([R(TUE, "生活技能", "中性", null, "打掃缺席"), R(TUE, "生活技能", "－", 1, "輪到的工作或幹部職務沒做完")], 13, "甲", 2); // ⑤ 無故不掃＝1
  chk(D.map(d => R(d, "生活技能", "＋", 1, "主動整理教室環境")), 20, "特優", 5);                   // ⑥
  chk([R(MON, "生活技能", "中性", null, "打掃缺席"), R(TUE, "生活技能", "中性", null, "午餐缺席")], 15, "甲", 3); // ⑦ 請假
});

test("4-4 有掃沒達標＝2、同日多個正向取最高、遲到不進乙丙次數", () => {
  assert.equal(life([R(MON, "生活技能", "－", null, "打掃未達標")], D).score, 14);
  assert.equal(life([R(MON, "生活技能", "＋", null, "打掃支援"), R(MON, "生活技能", "＋", 2, "帶動同學一起打掃")], D).score, 17);
  assert.equal(life(D.map(d => R(d, "生活指導", "－", 1, "上學遲到")), D).grade, "甲");
  assert.equal(life(D.map(d => R(d, "生活指導", "－", 1, "上課前沒把物品收好")), D).grade, "乙");
  // 週結寫回列（打掃未達標 ≥3 次的 ③ −5）只是入帳彙總，當天的未達標已經各自算過，不重複扣
  const miss3 = [MON, TUE, WED].map(d => R(d, "生活技能", "－", null, "打掃未達標"));
  assert.equal(life([...miss3, R(FRI, "生活技能", "－", 1, "第4週打掃未達標（3 次）")], D).score, 12);
});

test("生活技能分數查表（做法 B：3＋(週分數−15)×0.5，.5 進位，夾 1–5）", () => {
  const got = [9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 25].map(lifeSkillScore);
  assert.deepEqual(got, [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 5]);
});

test("4-3 內容評量：加權平均、英語不列、沒考＝甲、讀不懂＝需人工", () => {
  assert.deepEqual(contentGrade([{ subject: "國語", score: 92 }, { subject: "數學", score: 80 }]), { grade: "優", avg: 86.7 });
  assert.equal(contentGrade([]).grade, "甲");
  assert.equal(contentGrade([{ subject: "英語(彈性)", score: 40 }]).grade, "甲");
  assert.equal(contentGrade([{ subject: "崑山活力Go(彈性)", score: 95 }]).grade, "特優");
  assert.equal(contentGrade([{ subject: "國語", score: 90 }, { subject: "國語", score: 70 }]).grade, "優"); // 同科先平均
  assert.equal(contentGrade([{ subject: "國語", score: 59 }]).grade, "丙");
  assert.equal(contentGrade([{ subject: "自然", score: 90 }]).grade, "需人工");
  assert.equal(contentFromRecords([R(MON, "評量", "中性", null, "國語聽寫 92 分", { subject: "國語" })]).grade, "特優");
  assert.equal(contentFromRecords([R(MON, "評量", "中性", null, "數學小考訂正", { subject: "數學" })]).grade, "需人工");
  // 2026-10-17 BT 線：分數欄優先、缺考不計、科目「其他」＝科任課不列
  assert.equal(contentFromRecords([R(MON, "評量", "中性", null, "數學平時考：2-1小考 50分", { subject: "數學", score: 95 })]).grade, "特優");
  assert.equal(contentFromRecords([R(MON, "評量", "中性", null, "數學平時考：2-1小考 缺考", { subject: "數學", score: null })]).grade, "甲");
  assert.deepEqual(contentFromRecords([
    R(MON, "評量", "中性", null, "數學平時考：2-1小考 缺考", { subject: "數學", score: null }),
    R(MON, "評量", "中性", null, "國語平時考：L3聽寫 82分", { subject: "國語", score: 82 }),
  ]), { grade: "優", avg: 82 });
  assert.equal(contentFromRecords([R(MON, "評量", "中性", null, "自然小考", { subject: "其他", score: 40 })]).grade, "甲");
  assert.equal(contentFromRecords([R(MON, "評量", "中性", null, "綜合平時考：防災 88分", { subject: "綜合", score: 88 })]).grade, "優");
});

test("gradeStudent：沒有紀錄＝四個甲、生活技能 3", () => {
  const g = gradeStudent([], D);
  assert.deepEqual([g.上課參與, g.作業成績, g.生活常規, g.內容評量, g.生活技能分數], ["甲", "甲", "甲", "甲", 3]);
});

test("4-1 課堂作答：＋ 照常進量尺，－ 不扣量尺、不數乙丙（老師 2026-10-22）", () => {
  const ans = (d, pn) => R(d, "課堂表現", pn, 1, "國L7-2 課堂作答：小考 4/5・課中 1/2", { subject: "國語" });
  const wrong5 = D.map(d => ans(d, "－"));
  assert.deepEqual([participation(wrong5, D).score, participation(wrong5, D).grade], [5, "甲"]); // 一週 5 筆答錯仍不是乙
  assert.equal(participation([...D.map(hand), ...wrong5], D).grade, "特優");                      // 答錯不壓掉舉手
  assert.equal(participation([ans(MON, "＋")], D).score, 6);                                     // 答對當天 +2
  assert.equal(participation([...wrong5, talk(MON), talk(TUE), talk(WED), talk(THU), talk(FRI)], D).grade, "乙"); // 真班規照數
});

// ── SEL 五能力 v11（老師 2026-12-19 裁定）──
const late = d => R(d, "生活指導", "－", 1, "上學遲到");
const leave = d => R(d, "事務通知", "中性", null, "到校請假");
const S = (recs, prev, opt) => sel(recs, D, prev, opt).分數;

test("SEL：整週沒潔牙紀錄、沒遲到＝自我管理 3＋0.5＋0.5＝4，其他能力 3", () => {
  const r = sel([], D);
  assert.deepEqual(r.分數, { 自我覺察: 3, 自我管理: 4, 社會覺察: 3, 人際技巧: 3, 負責任決策: 3 });
  assert.deepEqual(r.整週好習慣, ["本週天天潔牙", "本週天天準時到校"]);
});

test("SEL：同一天沒潔牙兩筆只扣一次；2 天沒潔牙、沒遲到＝3−1＋0.5＝2.5→3", () => {
  assert.equal(S([...noTeeth(MON)]).自我管理, 3);                 // 3−0.5＋0.5（準時）＝3
  assert.equal(S([...noTeeth(MON), ...noTeeth(WED)]).自我管理, 3); // 3−1＋0.5＝2.5→3（.5 進位）
  assert.equal(S([...noTeeth(MON), ...noTeeth(WED), ...noTeeth(FRI)]).自我管理, 2); // 3−1.5＋0.5＝2
});

test("SEL：舊規則（v10）同一天扣兩次、沒有整週正向", () => {
  const v10 = { dedupeTeeth: false, weeklyHabits: false, hwMakeup: false, hwSelf: false };
  assert.equal(S([...noTeeth(MON), ...noTeeth(WED)], {}, v10).自我管理, 1); // 3−2＝1
  assert.equal(S([], { 自我管理: 2 }, v10).自我管理, 2);                     // 沒紀錄沿用上週
});

test("SEL：遲到一次就沒有準時那 +0.5；整週請假不給整週正向", () => {
  assert.equal(S([late(TUE)]).自我管理, 3);          // 3−0.5＋0.5（潔牙）＝3
  const allLeave = D.map(leave);
  const r = sel(allLeave, D, { 自我管理: 2 });
  assert.deepEqual(r.整週好習慣, []);
  assert.equal(r.分數.自我管理, 2);                   // 沒有計入項目 → 沿用上週
  assert.deepEqual(sel([leave(MON), leave(TUE)], D).整週好習慣.length, 2); // 請假兩天仍算
});

test("SEL：作業補交完成＝自我管理 +0.5（不算自我覺察）", () => {
  const mk = d => R(d, "作業", "＋", null, "作業補交完成");
  assert.equal(S([mk(MON)]).自我覺察, 3);
  assert.equal(S([mk(MON)]).自我管理, 5);                       // 3＋0.5（潔牙）＋0.5（準時）＋0.5（補交）＝4.5→5
  assert.equal(S([noHw(MON), mk(TUE)]).自我管理, 4);            // 未交 −0.5、補交 +0.5 抵銷；沒有交齊 +0.5 → 3＋1＝4
  assert.equal(S([done(MON)], { 自我覺察: 2 }).自我覺察, 2);
});

test("SEL 映射：亮點分課業／非課業、人際一筆只歸一項、支援歸負責任決策", () => {
  const n = (cat, desc, subject = null) => selAbilities({ category: cat, subject, pn: "＋", level: null, desc });
  assert.deepEqual(n("亮點", "數學競賽佳作", "數學"), []);
  assert.deepEqual(n("亮點", "跳繩比賽第一名", "其他"), ["自我覺察"]);
  assert.deepEqual(n("亮點", "閱讀心得佳作"), ["自我覺察"]);
  assert.deepEqual(n("亮點", "全班獲得第一週生活榮譽競賽－秩序獎勵班級"), []);
  assert.deepEqual(n("亮點", "生活榮譽競賽秩序獎—班級領導組額外獎金"), []);
  assert.deepEqual(n("亮點", "115上期中考獲校內成績優異獎"), []);
  assert.deepEqual(n("亮點", "校內四年級英語單字普測第一名"), []);
  assert.deepEqual(n("人際互動", "協助同學搬桌椅"), ["人際技巧"]);
  assert.deepEqual(n("課堂表現", "協助發作業"), ["人際技巧"]);
  assert.deepEqual(n("生活指導", "打掃支援"), ["負責任決策"]);
  assert.deepEqual(n("生活指導", "主動承擔收拾責任"), ["自我管理", "負責任決策"]);
  assert.deepEqual(n("生活指導", "主動承認錯誤並反省"), ["自我管理", "自我覺察"]);
  assert.deepEqual(n("課堂表現", "舉手回答"), []);
  assert.deepEqual(selAbilities({ category: "生活指導", pn: null, desc: "打掃缺席" }), []);
});

test("SEL：亮點程度空白當 1；分數夾 1–5", () => {
  const hl = R(MON, "亮點", "＋", null, "跳繩比賽第一名", { subject: "其他" });
  assert.equal(S([hl]).自我覺察, 4);
  const many = [1, 2, 3, 4, 5].map(() => R(MON, "人際互動", "－", 3, "推人"));
  assert.equal(S(many).人際技巧, 1);
});

test("gradeStudent：帶出 SEL 與上週沿用", () => {
  const g = gradeStudent([], D, { 社會覺察: 5 });
  assert.equal(g.SEL.社會覺察, 5);
  assert.equal(g.SEL.自我管理, 4);
});

test("SEL：作業清點歸自我管理——交齊＋0.5、未交／沒訂正每筆 −0.5、作業完成不逐筆加", () => {
  const all = D.map(done);
  const r = sel(all, D);
  assert.deepEqual(r.整週好習慣, ["本週天天潔牙", "本週天天準時到校", "本週作業都交齊"]);
  assert.equal(r.分數.自我管理, 5);                                  // 3＋1.5＝4.5→5
  assert.equal(S([...all, noHw(WED)]).自我管理, 4);                  // 3＋1−0.5＝3.5→4（沒有交齊那 +0.5）
  assert.equal(S([...all, noHw(WED), R(THU, "作業", "－", 1, "作業沒有訂正")]).自我管理, 3); // 3＋1−1＝3
  assert.deepEqual(sel([], D).整週好習慣.length, 2);                  // 沒有清點紀錄＝不給交齊
  assert.equal(S([R(MON, "作業", "＋", null, "第3週作業完成獎勵")]).自我管理, 4); // 週結寫回不算
});

test("SEL：打掃、午餐（生活技能）歸負責任決策", () => {
  assert.equal(S([R(MON, "生活技能", "－", 1, "打掃未達標")]).負責任決策, 3); // 2.5→3
  assert.equal(S([R(MON, "生活技能", "－", 1, "打掃未達標"), R(TUE, "生活技能", "－", 1, "打掃未達標")]).負責任決策, 2);
  assert.equal(S([R(MON, "生活技能", "＋", 1, "午餐支援")]).負責任決策, 4);
  assert.equal(S([R(MON, "生活技能", "－", 1, "打掃未達標")]).自我管理, 4);  // 不影響自我管理
});

test("SEL：生活技能裡的抽屜、桌面（管自己東西）歸自我管理；餐車桌面仍歸負責任決策", () => {
  const n = (desc, pn = "＋") => selAbilities({ category: "生活技能", subject: null, pn, level: null, desc });
  assert.deepEqual(n("抽屜擺放整齊"), ["自我管理"]);
  assert.deepEqual(n("桌面未整理", "－"), ["自我管理"]);
  assert.deepEqual(n("吃完後帶大家把餐車桌面整理乾淨"), ["負責任決策"]);
  assert.deepEqual(n("打掃未達標", "－"), ["負責任決策"]);
});

test("SEL：社會覺察＝發現同學有狀況主動幫；人際技巧＝日常幫忙合作；一筆只歸一項；v10 舊規則兩項都計", () => {
  const n = (desc, pn = "＋", opt) => selAbilities({ category: "人際互動", subject: null, pn, level: null, desc }, opt);
  for (const d of ["主動協助清理午餐翻倒的湯", "中午帶跌倒的同學去保健室", "協助同學處理被水弄濕的簿本", "主動關心安慰同學", "座號22 主動提供口渴同學水", "借聯絡簿給還沒抄完的同學抄", "多次主動協助同學善後"])
    assert.deepEqual(n(d), ["社會覺察"], d);
  for (const d of ["主動協助發作業", "協助老師將作文分類", "主動協助同學訂正考卷", "主動協助收拾同學未收拾的桌遊器具", "主動提醒旁邊同學午餐時間要把餐具拿出來", "主動協助處理未倒水桶"])
    assert.deepEqual(n(d), ["人際技巧"], d);
  assert.deepEqual(n("取笑同學的作品", "－"), ["社會覺察"]);
  assert.deepEqual(n("未經同學同意拿他人零食，已訓誡並要求道歉", "－"), ["人際技巧"]);
  const v10 = { dedupeTeeth: false, weeklyHabits: false, hwMakeup: false, hwSelf: false };
  assert.deepEqual(n("主動協助發作業", "＋", v10), ["人際技巧", "社會覺察"]);
});

test("SEL：有請假的週，整週好習慣分數照給、字改成「到校的每一天」", () => {
  const r = sel([leave(D[3]), leave(D[4])], D);
  assert.equal(r.分數.自我管理, 4);
  assert.deepEqual(r.整週好習慣, ["本週到校的每一天都有潔牙", "本週到校的每一天都準時"]);
  assert.deepEqual(sel(D.map(leave), D).整週好習慣, []);          // 整週請假仍不給
});

test("SEL：有放假的週，上課日全部請假＝不給整週好習慣、沿用上週；有到校一天就照給", () => {
  const attend = D.slice(0, 4);                                    // 週五放假（2026-12-31 第18週實例）
  const r = gradeStudent(attend.map(leave), D, { 自我管理: 3 }, attend);
  assert.deepEqual(r.SEL整週好習慣, []);
  assert.equal(r.SEL.自我管理, 3);
  assert.equal(gradeStudent(D.slice(0, 3).map(leave), D, {}, attend).SEL.自我管理, 4);
});

// ── SEL v12（老師 2027-01-01 裁定，2027-01-04 起的週次）──
const D12 = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"];
const S12 = (recs, prev, days = D12) => sel(recs, days, prev).分數;
const duty = (pn, level = 1, d = D12[0]) => R(d, "生活技能", pn, level, pn === "＋" ? "午餐支援" : "打掃未達標");

test("SEL v12：合計正向不低於上週、合計負向不高於上週", () => {
  assert.equal(S12([duty("＋")], { 負責任決策: 5 }).負責任決策, 5); // 原本掉到 4
  assert.equal(S12([duty("＋")], { 負責任決策: 2 }).負責任決策, 4); // 比上週高就照公式
  assert.equal(S12([duty("－")], { 負責任決策: 1 }).負責任決策, 1); // 原本升到 3
  assert.equal(S12([duty("－")], { 負責任決策: 5 }).負責任決策, 3); // 比上週低就照公式
  assert.equal(S12([duty("＋"), duty("－")], { 負責任決策: 5 }).負責任決策, 3); // 正負抵銷照公式
  assert.equal(S12([duty("＋")], {}).負責任決策, 4);                 // 沒有上週照公式
  assert.equal(S12([], { 負責任決策: 5 }).負責任決策, 5);            // 沒紀錄沿用上週
});

test("SEL v12：輪到的工作或幹部職務沒做完＝負責任決策，不算自我管理", () => {
  const r = d => R(d, "生活指導", "－", 2, "輪到的工作或幹部職務沒做完");
  const s = S12([r(D12[0])], {});
  assert.equal(s.負責任決策, 2);
  assert.equal(s.自我管理, 4); // 只剩整週好習慣
  const g = gradeStudent([r(D12[0])], D12, {});
  assert.equal(g.SEL.負責任決策, 2);
});

test("SEL v12：2027-01-04 以前的週次照 v11，已發布報告重算不變", () => {
  const old = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"];
  assert.equal(S12([duty("＋", 1, old[0])], { 負責任決策: 5 }, old).負責任決策, 4);
  assert.equal(S12([R(old[0], "生活指導", "－", 2, "輪到的工作或幹部職務沒做完")], {}, old).負責任決策, 3);
});

// ── 國語／數學／社會／人際互動（2027-01-01 起程式判）──
const cls = (subject, pn, level = 1, desc = "上台發表", d = D12[0]) => R(d, "課堂表現", pn, level, desc, { subject });
const OLD = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"];

test("四向度：歸類——作業、評量不計；舉手程度空白當 1；協助老師歸人際互動", () => {
  assert.equal(dimOf(cls("國語", "＋")), "國語");
  assert.equal(dimOf(cls("英語", "＋")), null);
  assert.equal(dimOf(R(D12[0], "作業", "－", 1, "作業沒交", { subject: "數學" })), null);
  assert.equal(dimOf(R(D12[0], "評量", "中性", null, "小考", { subject: "數學" })), null);
  assert.equal(dimOf(cls("國語", "＋", 1, "協助發作業")), "人際互動");
  assert.equal(dims([cls("數學", "＋", null, "在數學課舉手回答")], OLD).數學, 4); // 3.5→4
});

test("四向度：公式 .5 進位、夾 1–5、中性不加不扣、沒紀錄沿用上週", () => {
  assert.equal(dims([cls("國語", "－", 1)], OLD).國語, 3);                     // 2.5→3
  assert.equal(dims([cls("國語", "－", 2), cls("國語", "－", 1)], OLD).國語, 2); // 1.5→2
  assert.equal(dims([1, 2, 3, 4, 5].map(() => cls("社會", "＋", 2)), OLD).社會, 5);
  assert.deepEqual(dims([], D12, { 國語: 5, 人際互動: 2 }), { 國語: 5, 數學: 3, 社會: 3, 人際互動: 2 });
});

test("四向度 v12：合計正向不低於上週、負向不高於上週；之前的週次照原公式", () => {
  const up = [cls("國語", "＋")], down = [cls("國語", "－")];
  assert.equal(dims(up, D12, { 國語: 5 }).國語, 5);
  assert.equal(dims(down, D12, { 國語: 1 }).國語, 1);
  assert.equal(dims(down, D12, { 國語: 5 }).國語, 3);
  assert.equal(dims([...up, ...down], D12, { 國語: 5 }).國語, 3); // 抵銷照公式
  assert.equal(dims(up, OLD, { 國語: 5 }).國語, 4);
  assert.equal(dims(down, OLD, { 國語: 1 }).國語, 3);
});

test("gradeStudent：帶出五個向度分數（生活技能＝量尺換算，不比上週）", () => {
  const g = gradeStudent([cls("國語", "＋")], D12, {}, D12, { 國語: 5, 數學: 4 });
  assert.deepEqual(g.向度分數, { 國語: 5, 數學: 4, 社會: 3, 人際互動: 3, 生活技能: g.生活技能分數 });
});
