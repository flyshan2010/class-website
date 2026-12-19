import { test } from "node:test";
import assert from "node:assert/strict";
import { classTeethRate, pct } from "./teeth-rate.mjs";

const D = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"];
const R = (date, pn, desc, ...students) => ({ date, pn, desc, students });

test("潔牙達成率：同人同天兩筆只算一次、請假不算應潔牙、含氟日沒做也算、名冊外不算", () => {
  const recs = [
    R(D[0], "－", "常規未達成｜潔牙，未補做", "a"), R(D[0], "－", "午餐後沒潔牙，也沒有補刷", "a"),
    R(D[1], "－", "含氟漱口水沒做，也沒有補做", "b"),
    R(D[2], "中性", "到校請假", "c"),
    R(D[3], "－", "午餐後沒潔牙，也沒有補刷", "x"),
    R("2026-12-19", "－", "午餐後沒潔牙，也沒有補刷", "b"),
  ];
  const r = classTeethRate(recs, ["a", "b", "c"], D);
  assert.equal(r.due, 14); assert.equal(r.miss, 2);
  assert.equal(pct(r.rate), "85.7%"); assert.equal(r.hit, true);
});

test("潔牙達成率：剛好 75% 達標、70% 不達標", () => {
  const ids = ["a", "b", "c", "d"];
  const five = D.slice(0, 5).map((d, i) => R(d, "－", "沒潔牙", ids[i % 4]));
  assert.equal(classTeethRate(five, ids, D).hit, true);            // 1−5/20＝75%
  assert.equal(classTeethRate([...five, R(D[0], "－", "沒潔牙", "b")], ids, D).hit, false);
});
