// 執行：node --test scripts/sealed-file.test.mjs（資料全為虛構）
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { webcrypto as crypto } from "node:crypto";
import { openSealed, readOld, sealIfChanged, newTally, tallyText } from "./lib/sealed-file.mjs";

// 直接取 sync-notion.mjs 裡正在用的 encryptReport 原文來測，避免測試抄一份、正本改了卻測不到
const src = readFileSync(new URL("./sync-notion.mjs", import.meta.url), "utf8");
const body = src.match(/async function encryptReport[\s\S]*?\n}\n/)[0];
const encryptReport = new Function("crypto", "b64", `${body}; return encryptReport;`)(
  crypto, buf => Buffer.from(buf).toString("base64"));

const P = { name: "測試甲", seat: 1, balance: 30, periods: [{ period: "第1週" }] };
const seal = async (o, c = "測試碼", s = 1) => JSON.stringify(await encryptReport(o, c, s)) + "\n";

test("內容相同 → 舊檔一字不動", async () => {
  const old = await seal(P), t = newTally();
  assert.equal(await sealIfChanged(old, { ...P }, "測試碼", 1, encryptReport, t), old);
  assert.deepEqual([t.kept, t.sealed], [1, 0]);
});
test("內容有變 → 重寫，且新檔解得開、等於新內容", async () => {
  const old = await seal(P), t = newTally(), next = { ...P, balance: 31 };
  const out = await sealIfChanged(old, next, "測試碼", 1, encryptReport, t);
  assert.notEqual(out, old);
  assert.equal(await openSealed(out, "測試碼", 1), JSON.stringify(next));
  assert.deepEqual(t, { kept: 0, sealed: 1, keys: { balance: 1 } });
  assert.ok(!tallyText(t).includes("31"));
});
test("換查詢碼 → 一定重寫，舊碼打不開新檔", async () => {
  const old = await seal(P), t = newTally();
  const out = await sealIfChanged(old, P, "新測試碼", 1, encryptReport, t);
  assert.equal(t.sealed, 1);
  assert.equal(await openSealed(out, "測試碼", 1), null);
  assert.equal(await openSealed(out, "新測試碼", 1), JSON.stringify(P));
});
test("別人的檔、壞檔、空檔、沒有舊檔 → 重寫", async () => {
  for (const bad of [await seal(P, "測試碼", 2), "{壞掉", "", undefined, '{"v":2}']) {
    const t = newTally();
    const out = await sealIfChanged(bad, P, "測試碼", 1, encryptReport, t);
    assert.equal(t.sealed, 1);
    assert.equal(await openSealed(out, "測試碼", 1), JSON.stringify(P));
  }
});
test("readOld 只收座號檔；資料夾不存在回空物件", async () => {
  const d = await mkdtemp(path.join(tmpdir(), "sealed-"));
  await writeFile(path.join(d, "3.json"), "x"); await writeFile(path.join(d, "index.json"), "[]");
  assert.deepEqual(await readOld(d), { "3.json": "x" });
  await rm(d, { recursive: true });
  assert.deepEqual(await readOld(d), {});
});
