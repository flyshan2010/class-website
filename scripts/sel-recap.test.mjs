// 執行：node --test scripts/sel-recap.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregateSel, parsePeriod } from "./lib/sel-recap.mjs";

const A = ["自我覺察", "自我管理"];
const rows = (period, n, v) => Array.from({ length: n }, () =>
  ({ 期間: period, 自我覺察分數: v[0], 自我管理分數: v[1] }));

test("解析期間", () => {
  const p = parsePeriod("四上第16週(12/14-12/18)");
  assert.deepEqual([p.sem, p.week, p.start, p.end], ["四上", 16, "12/14", "12/18"]);
  assert.equal(parsePeriod("期末"), null);
});

test("基準＝前 3 週合併平均，標籤含日期", () => {
  const r = aggregateSel([
    ...rows("四上第1週(8/31-9/4)", 5, [3, 4]),
    ...rows("四上第2週(9/7-9/11)", 5, [3, 4]),
    ...rows("四上第3週(9/14-9/18)", 5, [3.5, 2.5]),
    ...rows("四上第4週(9/21-9/25)", 5, [4, 2]),
  ], { abilities: A });
  assert.equal(r.baseline.label, "四上第1–3週平均(8/31-9/18)");
  assert.deepEqual(r.baseline.avg, { 自我覺察: 3.2, 自我管理: 3.5 }); // 3.1667→3.2、3.5
  assert.equal(r.weeks.length, 4);
});

test("下學期延續上學期：四下第1週不會併進四上第1週，基準仍是四上", () => {
  const r = aggregateSel([
    ...rows("四下第1週(2/9-2/13)", 5, [5, 5]),
    ...rows("四上第1週(8/31-9/4)", 5, [3, 3]),
    ...rows("四上第2週(9/7-9/11)", 5, [3, 3]),
    ...rows("四上第3週(9/14-9/18)", 5, [3, 3]),
  ], { abilities: A });
  assert.deepEqual(r.weeks.map(w => w.sem + w.week), ["四上1", "四上2", "四上3", "四下1"]);
  assert.deepEqual(r.baseline.avg, { 自我覺察: 3, 自我管理: 3 });
});

test("升年級（新學年）重新起算", () => {
  const r = aggregateSel([
    ...rows("四上第1週(8/31-9/4)", 5, [3, 3]),
    ...rows("五上第1週(8/30-9/3)", 5, [4, 4]),
  ], { abilities: A });
  assert.deepEqual(r.weeks.map(w => w.sem), ["五上"]);
  assert.equal(r.baseline.label, "五上第1週(8/30-9/3)");
});

test("不足 minN 的週不出、不當基準", () => {
  const r = aggregateSel([
    ...rows("四上第1週(8/31-9/4)", 4, [1, 1]),
    ...rows("四上第2週(9/7-9/11)", 5, [3, 3]),
  ], { abilities: A });
  assert.equal(r.weeks.length, 1);
  assert.equal(r.baseline.label, "四上第2週(9/7-9/11)");
});

test(".5 進位不走銀行家捨入", () => {
  // (3×4 + 4.25) / 5 = 3.25 → 3.3（銀行家捨入會得 3.2）
  const r = aggregateSel([...rows("四上第1週(8/31-9/4)", 4, [3, 3]), ...rows("四上第1週(8/31-9/4)", 1, [4.25, 3])],
    { abilities: A });
  assert.equal(r.weeks[0].avg["自我覺察"], 3.3);
});
