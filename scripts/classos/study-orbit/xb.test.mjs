// 校本區成語島＋百鍊之塔「校本・成語階」（FQ 線 2026-12-20，範本 v3）：
// 第 6 區題本代碼、是非題、看圖題（圖片素材）、配合題多 1 個干擾、單格閱讀題組、塔 xb 階、教師專區三階→四階。
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkBundle, parseOptionBlindspots, tfNorm, TF } from "./check.mjs";
import { parseOptions, bundleFromNotion, buildBookFiles } from "./books.mjs";
import { towerPool, towerFloors, towerFloorBank, towerScoreBank, towerNames, towerOpen, TOWER_STAIR_SUBJ, TOWER_STAIR_TITLE, TOWER_Q } from "./rules.mjs";
import { classView, studentView } from "./classview.mjs";
import { XB, fixtureXb, buildXb } from "./fixture-xb.mjs";

const L1 = `${XB}-1-1`;
const errsOf = (b) => checkBundle(b).errors.map((e) => `第 ${e.rule} 條｜${e.msg}`);
const qOf = (b, f) => b.questions.find(f);

test("假校本題本：零錯、5 關都可上線、存檔最壞情況在 8KB 內", () => {
  const r = checkBundle(fixtureXb());
  assert.deepEqual(r.errors, []);
  assert.equal(Object.values(r.publishable).filter(Boolean).length, 5);
  assert.ok(r.saveSize[XB] < 8192);
  assert.deepEqual(r.towerPools[XB], { 1: 16, 2: 16, 3: 16, 4: 16, 5: 16 });
});

test("題本代碼：科目字母 x＝校本；不認得的字母照樣擋", () => {
  const b = fixtureXb();
  b.books[0].code = "q-sb-4a";
  assert.ok(errsOf(b).some((e) => /題本代碼格式不符：q-sb-4a/.test(e)));
});

test("是非題：答案只能 ○／×、答錯的那一個要掛盲點、正確答案不能掛、不能放選項欄寫法", () => {
  assert.equal(tfNorm("O"), "○"); assert.equal(tfNorm("〇"), "○"); assert.equal(tfNorm("x"), "×"); assert.equal(tfNorm("✕"), "×"); assert.equal(tfNorm("A"), "A");
  assert.deepEqual([...parseOptionBlindspots("O=x-1\n×=x-2").map], [["○", "x-1"], ["×", "x-2"]]);
  let b = fixtureXb(); qOf(b, (q) => q.type === "是非").answer = "對";
  assert.ok(errsOf(b).some((e) => /是非題正確答案要是 ○ 或 ×/.test(e)));
  b = fixtureXb(); { const q = qOf(b, (q) => q.type === "是非"); q.optionBlindspots = ""; q.blindspots = []; }
  assert.ok(errsOf(b).some((e) => /錯誤選項 ○ 沒有掛盲點/.test(e)), "答案 × → ○ 要掛盲點");
  b = fixtureXb(); { const q = qOf(b, (q) => q.type === "是非"); q.optionBlindspots += `\n×=${L1}-B2`; }
  assert.ok(errsOf(b).some((e) => /正確答案 × 不能出現在選項盲點/.test(e)));
  b = fixtureXb(); { const q = qOf(b, (q) => q.type === "是非"); q.optionBlindspots += `\nA=${L1}-B2`; }
  assert.ok(errsOf(b).some((e) => /是非題選項盲點只能寫 ○= 或 ×=/.test(e)));
  assert.deepEqual(TF, ["○", "×"]);
});

test("看圖題：素材類型＝圖片只寫檔名、只能是選擇題、不放題組", () => {
  let b = fixtureXb(); qOf(b, (q) => q.materialType === "圖片").material = "../sb_x.webp";
  assert.ok(errsOf(b).some((e) => /圖片素材要只寫檔名/.test(e)));
  b = fixtureXb(); qOf(b, (q) => q.materialType === "圖片").material = "https://example.com/a.jpg";
  assert.ok(errsOf(b).some((e) => /圖片素材要只寫檔名/.test(e)));
  b = fixtureXb(); { const q = qOf(b, (q) => q.type === "是非"); q.material = "sb_a.webp"; q.materialType = "圖片"; }
  assert.ok(errsOf(b).some((e) => /圖片素材只能用在選擇題/.test(e)));
  b = fixtureXb(); qOf(b, (q) => q.materialType === "圖片").materialType = "照片";
  assert.ok(errsOf(b).some((e) => /素材類型「照片」不是文章、圖表或圖片/.test(e)));
});

test("配合題：右欄＝左欄或左欄＋1；多 2 個擋；答案每句一個不重複、在右欄範圍內的字母", () => {
  let b = fixtureXb(); assert.equal(qOf(b, (q) => q.type === "配合").right.length, 4);
  b = fixtureXb(); qOf(b, (q) => q.type === "配合").right.push("多一個");
  assert.ok(errsOf(b).some((e) => /右欄要和左欄一樣多，或多 1 個（左 3、右 5）/.test(e)));
  for (const bad of ["1A,2A,3B", "1A,2B", "1A,2B,3E", "1A,2B,4C"]) {
    b = fixtureXb(); qOf(b, (q) => q.type === "配合").answer = bad;
    assert.ok(errsOf(b).some((e) => /配合題正確答案要每一句配一個/.test(e)), bad);
  }
});

test("單格閱讀題組：同一篇 3 題都在第 7 格算 3 組；2 題太少、6 題太多", () => {
  const b = fixtureXb(), g = b.questions.filter((q) => q.level === L1 && q.group);
  assert.deepEqual(g.map((q) => q.slot), [7, 7, 7]);
  const drop = fixtureXb(); drop.questions = drop.questions.filter((q) => q.id !== g[2].id);
  assert.ok(errsOf(drop).some((e) => /題組 x-sb-4a-1-1-G1 有 2 小題（應 3–5）/.test(e)));
  const more = fixtureXb(), base = more.questions.find((q) => q.id === g[1].id);
  for (let i = 0; i < 3; i++) more.questions.push({ ...base, id: `XB4-09${i}0` });
  assert.ok(errsOf(more).some((e) => /有 6 小題（應 3–5）/.test(e)));
});

test("同步端：是非題沒有選項、答案寫 O 也轉成 ○；圖片素材只留檔名", () => {
  assert.deepEqual(parseOptions("是非", "A. 甲"), {});
  const raw = {
    books: [{ _id: "b1", 代碼: XB, 名稱: "四上校本", 科目: "校本", 狀態: "上線", 年級: "四", 學期: "上" }],
    structures: new Map([["b1", { islands: [] }]]), kps: [], blindspots: [], stories: [], reviewCards: [],
    questions: [
      { _id: "q1", 題目ID: "XB4-0001", 題型: "是非", 關卡代碼: L1, 格: 4, 占格: 1, 正確答案: " O ", 選項盲點: "X=" + L1 + "-B2", 選項: "", 狀態: "可用" },
      { _id: "q2", 題目ID: "XB4-0002", 題型: "選擇", 關卡代碼: L1, 格: 5, 占格: 1, 正確答案: "B", 選項: "A. 甲\nB. 乙\nC. 丙\nD. 丁", 共用素材: " sb_tigang.webp\n", 素材類型: "圖片", 狀態: "可用" },
    ],
  };
  const B = bundleFromNotion(raw);
  assert.equal(B.questions[0].answer, "○");
  assert.equal(B.questions[0].options, undefined);
  assert.equal(B.books[0].subject, "校本");
  const { book, entry } = buildXb();
  const tf = book.questions.find((q) => q.type === "是非");
  assert.equal(tf.options, undefined, "輸出的是非題不帶選項");
  assert.ok(TF.includes(tf.answer) && Object.keys(tf.ob).every((k) => TF.includes(k)));
  const pic = book.questions.find((q) => q.materialType === "圖片");
  assert.match(pic.material, /^sb_[a-z]+\.webp$/);
  assert.equal(entry.subject, "校本");
  assert.deepEqual(entry.structure.islands[0].levels.map((l) => [l.exam, l.tower]), [1, 2, 3, 4, 5].map((n) => ["四上", n]));
  // 整本照班網同步流程輸出（checkBundle 零錯才會有檔）
  assert.ok(buildBookFiles(fixtureXb()).files[XB]);
});

test("塔 xb 階：一關一層；題池＝配合拆題＋純文字選擇；是非、看圖、閱讀題組不進塔", () => {
  assert.equal(TOWER_STAIR_SUBJ.xb, "校本"); assert.equal(TOWER_STAIR_TITLE.xb, "校本・成語階");
  const { book, entry } = buildXb(), pool = towerPool("xb", book, entry.structure);
  assert.deepEqual(Object.keys(pool).map(Number), [1, 2, 3, 4, 5]);
  const byId = Object.fromEntries(book.questions.map((q) => [q.id, q]));
  for (const items of Object.values(pool)) {
    assert.equal(items.length, 16);
    for (const it of items) {
      const q = byId[it.key.split("#")[0]];
      assert.ok(q.type === "配合" || (q.type === "選擇" && !q.materialType && !q.group), it.key);
      assert.equal(it.opts.length, 4); assert.match(it.ans, /^[A-D]$/);
    }
  }
  const m = pool[1].find((it) => it.key.includes("#"));
  assert.match(m.stem, /連起來。\n/, "配合拆題：題幹＋換行＋左欄句");
  assert.deepEqual(towerFloors("xb", pool), [1, 2, 3, 4, 5]);
  assert.deepEqual(towerNames("xb", entry.structure), ["成語 51–55", "成語 56–60", "成語 61–65", "成語 66–70", "成語 71–75"]);
  assert.equal(towerOpen("xb", [0], 1, [1, 2, 3, 4, 5]), true, "第 1 層直接開");
  assert.equal(towerOpen("xb", [0], 2, [1, 2, 3, 4, 5]), false, "依序開放");
  assert.equal(towerOpen("xb", [1, 40], 2, [1, 2, 3, 4, 5]), true);
  const qs = towerFloorBank(pool, 1, 12345);
  assert.equal(qs.length, TOWER_Q);
  assert.equal(towerScoreBank(pool, 1, qs.map((q) => q.key), qs.map((q) => q.ans)), 10);
  // 社會階規則不受影響：xb 結構拿去建 so 題池，只收 slots 標基礎那幾格
  const so = towerPool("so", book, entry.structure);
  assert.ok(Object.values(so).flat().every((it) => byId[it.key.split("#")[0]].slot <= 4));
});

test("教師專區：塔統計多一階 xb（層名從校本題本結構取）", () => {
  const { entry } = buildXb();
  const v = classView({ books: [entry], seats: [1, 2, 3], saves: {}, today: "2026-12-21",
    tws: { 1: { xb: [2, 50, 61] }, 2: { xb: [0] } }, me: {} });
  const T = v.tower.find((t) => t.stair === "xb");
  assert.ok(T, JSON.stringify(v.tower));
  assert.equal(T.title, "校本・成語階");
  assert.equal(T.names.length, 5);
  assert.equal(T.played, 2);
  const s = studentView({ books: [entry], seat: 1, saves: {}, today: "2026-12-21", me: {}, tw: { xb: [2, 50, 61], zz: [1] } });
  assert.deepEqual(s.tower, { xb: [2, 50, 61] });
});
