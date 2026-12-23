// 執行：node --test scripts/practice.test.mjs
// ✏️ 線上加強練習：題目轉換、對答規則、弱點判斷、sync 組資料。有 private/exams 時另外逐份驗真卷（公開 repo 沒有這個資料夾就略過）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";
import { practiceFor } from "./classos/lib/quiz-errors.mjs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const src = read("../assets/js/practice.js");
const mod = { exports: {} };
vm.runInNewContext(src, { module: mod, console });
const P = mod.exports;
const plain = (x) => JSON.parse(JSON.stringify(x));

test("圖的程式和錯題表 quiz.html 同一份", () => {
  const q = read("../quiz.html");
  const a = q.indexOf("function svg(w, h, s)"), b = q.indexOf("/* ── 分頁一", a);
  assert.ok(src.includes(q.slice(a, b).trimEnd()), "quiz.html 的圖改過了，practice.js 要一起改");
});

test("算式：順序可換、值相同但數字不同請學生自己比對、要括號就要有括號", () => {
  for (const [my, std, br, want] of [
    ["(48÷8)×15", "(48÷8)×15＝90", 1, true], ["15x(48/8)=90", "(48÷8)×15＝90", 1, true], ["48÷8×15", "(48÷8)×15＝90", 1, false],
    ["96÷(8÷4)", "(96÷8)÷4＝3", 1, false], ["36.54-21.54=15", "36.54－21.54＝15", 0, true], ["21.54-36.54", "36.54－21.54＝15", 0, false],
    ["(45×2)÷5=17", "(45×2)÷5＝18", 0, false], ["(45×2)÷5=18個", "(45×2)÷5＝18", 0, true], ["亂寫", "(75÷5)＋48＝63", 1, false],
    ["2958÷7=422…4", "2958÷7＝422…4", 0, true], ["2958÷7=421…4", "2958÷7＝422…4", 0, false], ["40-(13+9)", "40－13－9＝18", 0, true],
    ["100-60", "100－(85－25)＝40", 0, null]]) assert.equal(P.expr(my, std, br), want, my);
});

test("單格：全形、小數、商餘、對應邊顛倒、多個答案、文字答案", () => {
  const j = (w, a, v) => P.judge({ w, a }, v);
  assert.equal(j("num", "8.3", "8.30"), true); assert.equal(j("num", "30", "３０"), true); assert.equal(j("num", "8.3", "83"), false);
  assert.equal(j("div", "6…3", "6…3"), true); assert.equal(j("div", "6…3", "6"), false); assert.equal(j("div", "4", "4"), true); assert.equal(j("div", "4", "4…0"), true);
  assert.equal(j("txt", "FE", "ef"), true); assert.equal(j("txt", "FE", "FD"), false);
  assert.equal(j("txt", "7、8、9", "9,8,7"), true); assert.equal(j("txt", "7、8、9", "7、8"), false);
  assert.equal(j("txt", "鈍角", "鈍"), true); assert.equal(j("txt", "對應角", "角角"), null, "文字答案看不準，請學生自己比對");
});

test("真的會：第一次就對，或看過答案後隔天再對；當天重做只算訂正", () => {
  assert.deepEqual(plain(P.next1(undefined, 1, 100)), [1, 1, 100]);
  const wrong = P.next1(undefined, 0, 100), fix = P.next1(wrong, 1, 100);
  assert.deepEqual(plain(fix), [1, 0, 100]); assert.deepEqual(plain(P.next1(fix, 1, 101)), [1, 1, 101]);
  assert.deepEqual(plain(P.next1([1, 1, 100], 0, 101)), [0, 0, 101]);
});

test("合併：日期新的為準；同一天這台還沒上傳的為準；格數不同以雲端為準", () => {
  const a = { n: 3, c: { 0: [1, 1, 5], 1: [0, 0, 6] }, pos: 2, at: 50, dirty: { 1: 1 } };
  const m = plain(P.mergeRec(a, { n: 3, c: { 0: [0, 0, 6], 1: [1, 1, 6], 2: [1, 1, 4] }, pos: 7, at: 60 }));
  assert.deepEqual(m.c, { 0: [0, 0, 6], 1: [0, 0, 6], 2: [1, 1, 4] }); assert.equal(m.pos, 7);
  assert.equal(P.mergeRec({ n: 2, c: {}, dirty: {} }, { n: 3, c: { 0: [1, 1, 1] } }).n, 3);
});

// ── 畫圖題 practice-draw.js ──
const dg = {}; vm.runInNewContext(read("../assets/js/practice-draw.js"), { window: dg });
const X = dg.PracticeDraw;
const TRI = { t: "以A為頂點，畫出∠A為直角、且直角的兩邊分別為2公分、5公分的直角三角形。" };
const BAR = { f: "grid:數量（杯）:30:紅茶,綠茶:飲料", tb: [["飲料", "紅茶", "綠茶"], ["數量（杯）", "18", "25"]], t: "下表是{_阿美飲料店}各種飲料數量統計表。", ref: "……；圖名：各種飲料數量", cells: Array(8).fill({}) };
test("畫圖題規格：認得直角三角形與長條圖，其他回 null 照舊畫紙上", () => {
  assert.deepEqual(plain(X.spec(TRI)), { k: "tri", legs: [2, 5], iso: false, at: "A" });
  assert.deepEqual(plain(X.spec({ t: "以A為頂點，畫出兩腰分別為3公分的等腰直角三角形。" }).legs), [3, 3]);
  assert.deepEqual(plain(X.spec(BAR).ticks), [10, 15, 20, 25, 30]);
  assert.equal(X.spec({ t: "畫出一個銳角三角形。" }), null); assert.equal(X.spec({ ...BAR, cells: [{}] }), null, "格數對不起來就不在線上畫");
});
test("三角形批改：轉向與翻面都算對；邊長差 0.2 公分、直角差 3 度以內算對；頂點要在 A", () => {
  const A = [2, 5], sp = X.spec(TRI), rad = Math.PI / 180;
  const at = (l, d) => [A[0] + l * Math.cos(d * rad), A[1] - l * Math.sin(d * rad)];
  const tri = (a, b, deg = 90, r = 0) => { const p = at(a, r), q = at(b, r + deg); return [[A, p], [q, A], [p, q]]; };
  const ok = (s) => { const r = X.gradeTri(s, sp, A); return r ? r.ok : null; };
  for (const r of [0, 17, 45, 133, 200, 300]) { assert.equal(ok(tri(5, 2, 90, r)), true); assert.equal(ok(tri(2, 5, 90, r)), true); assert.equal(ok(tri(5, 2, -90, r)), true); }
  for (const [s, want, why] of [[tri(5.2, 1.8), true, "差 2 公釐"], [tri(5.3, 2), false, "差 3 公釐"], [tri(5, 2, 87), true, "87 度"], [tri(5, 2, 86), false, "86 度"], [tri(5, 5), false, "邊長錯"], [tri(5, 2).slice(0, 2), null, "沒圍起來"],
    [[...tri(5, 2), [A, [8, 1]]], true, "多一條輔助線"], [tri(5, 2).map((x) => x.map((p) => [p[0] + 1, p[1]])), false, "頂點不在 A"]]) assert.equal(ok(s), want, why);
});
test("長條圖批改：刻度、長條、圖名逐格；圖名看不準回 null 請學生自己比對", () => {
  const b = X.spec(BAR), g = { ticks: ["10", "15", "２０", "25", "30"], bars: [18, 25], title: b.title };
  assert.ok(X.gradeBar(g, b).every((x) => x === true));
  assert.deepEqual(plain(X.gradeBar({ ...g, ticks: ["10", "15", "20", "26", ""], bars: [18, 24] }, b)), [true, true, true, false, false, true, false, true]);
  for (const [t, k] of [["阿美飲料店各種飲料數量統計圖", true], ["飲料數量", true], ["飲料", null], ["", false]]) assert.equal(X.gradeBar({ ...g, title: t }, b).at(-1), k, t);
});

const EXAM = { id: "115上-數學-X", tags: { A: ["甲觀念", "多練"], B: ["乙觀念", "看圖"] },
  sections: [{ name: "一、填充", items: [["1", 50, "9", "A"], ["2", 50, "8", "B"]] }],
  practice: { layout: {}, sections: [{ k: "fill", h: "填充", it: [{ q: "1＋1＝（　　）", a: "2" }, { q: "2＋2＝（　　）", a: "4" }] }] } };
test("sync 組資料：沒有相似題回 null、對不齊回需人工、不含原卷答案、複習卡只連上架的", () => {
  const item = { subject: "數學", name: "X", kp: [{ name: "甲觀念", rate: 0 }, { name: "乙觀念", rate: 100 }] };
  assert.equal(practiceFor({ ...EXAM, practice: undefined }, item), null);
  assert.match(practiceFor({ ...EXAM, practice: { sections: [{ it: [{}] }] } }, item).manual, /對不起來/);
  const r = practiceFor(EXAM, item, (_s, n) => n === "甲觀念");
  assert.deepEqual(r.kp, { A: 0, B: 100 }); assert.ok(r.tags.A[2]); assert.equal(r.tags.B[2], null);
  assert.ok(!JSON.stringify(r).includes('"9"'), "原卷答案不外流");
  const qs = P.build(r); assert.equal(qs.length, 2);
  assert.equal(P.stat(r, qs, { 0: [1, 1, 5] }, "A").k, "few");
});

const dir = new URL("../private/exams/", import.meta.url);
const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.startsWith("115上-") && f.endsWith(".json")) : [];
for (const f of files) {
  const exam = JSON.parse(readFileSync(new URL(encodeURIComponent(f), dir), "utf8"));
  if (!exam.practice) continue;
  test(`真卷 ${f}：每格剛好用一次、正解都判對、題面沒有殘字`, () => {
    const item = { subject: exam.subj, name: exam.name, kp: Object.values(exam.tags).map(([name]) => ({ name, rate: 50 })) };
    const pr = practiceFor(exam, item); assert.ok(!pr.manual, pr.manual);
    const qs = P.build(pr), n = exam.sections.reduce((a, s) => a + s.items.length, 0);
    assert.deepEqual(plain(qs.flatMap((q) => q.cells.map((c) => c.i))).sort((a, b) => a - b), [...Array(n).keys()]);
    const kinds = {};
    for (const q of qs) {
      kinds[q.k] = (kinds[q.k] || 0) + 1;
      const at = `${q.sec} ${String(q.t).slice(0, 30)}`;
      if (q.k === "pick") { assert.ok(q.o.length >= 2, at); assert.ok(q.o.some((o) => o[0] === q.cells[0].a), `${at} 答案 ${q.cells[0].a} 不在選項裡`); }
      if (q.k === "cells") for (const c of q.cells) { assert.equal(P.judge(c, c.a), true, `${at} ${c.a}`); if (c.w === "sel") assert.ok(c.o.includes(c.a), `${at} ${c.a}`); }
      if (q.k === "expr") { assert.equal(P.expr(q.ex, q.ex, q.br), true, `${at} ${q.ex}`); assert.ok(q.ans.every((a) => a[1]), at); }
      if (q.k === "cells") { const s = q.t + JSON.stringify(q.tb || ""); q.cells.forEach((_, j) => assert.ok(s.includes(`【${j}】`), `${at} 第 ${j + 1} 格沒有作答處`)); }
      if (q.k === "draw") assert.ok(X.spec(q), `${at} 不能線上畫，會退回畫在紙上`);
      assert.ok(q.sec && q.cells.every((c) => pr.tags[c.tag]), at);
    }
    console.log(`  ${f} ${qs.length} 題 ${n} 格 ${JSON.stringify(kinds)}`);
  });
}
