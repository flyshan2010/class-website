// 執行：node --test scripts/counsel-proxy.test.mjs
// 代理 v2.33 counsel_* 的本機模擬（SPEC_輔導紀錄.md）：把 apps-script-proxy-v2.gs 原樣載入 vm，
// UrlFetchApp 換成記憶體裡的假 Notion，從 doPost 進去跑，不碰真資料（姓名、內容全是示意）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const SRC = readFileSync(new URL("./apps-script-proxy-v2.gs", import.meta.url), "utf8");
const DS = { roster: "ad232b7a-c7f8-4a68-b224-5b2d5b16599a", log: "eb529fa1-59e5-45ef-bfb4-79fc30de79e4",
  talk: "43eb1f9d-7e45-81ac-a16f-000b60007d6e", cs: "2ed53a28-1cad-4aed-a028-a72dc21422af" };
const rt = s => [{ plain_text: s, text: { content: s } }], sel = s => ({ select: s ? { name: s } : null });
const txt = p => (p?.rich_text || p?.title || []).map(x => x.plain_text).join("");

function makeWorld({ today = "2026-12-22" } = {}) {
  let seq = 0;
  const pages = new Map(), cache = new Map(), logs = [], W = { failCreate: 0, failCode: 500, failRead: "", loseReply: false, creates: 0 };
  const add = (ds, properties) => { const id = (++seq).toString(16).padStart(32, "0"); pages.set(id, { ds, properties, created: `2026-12-22T02:00:${String(seq % 60).padStart(2, "0")}.000Z` }); return id; };
  const stu = {};
  for (let i = 1; i <= 5; i++) stu[i] = add(DS.roster, { 姓名: { title: rt(`學生${i}`) }, 座號: { number: i }, 性別: sel("男"), 在學: { checkbox: true }, 學年: sel("115") });
  const log = (seat, date, cat, sign, lv, text, extra = {}) => add(DS.log, { 學生: { relation: [{ id: stu[seat] }] }, 日期: { date: { start: date } }, 類別: sel(cat), 正負向: sel(sign),
    程度: { number: lv }, 事件描述: { rich_text: rt(text) }, 事件id: { rich_text: [] }, ...extra });
  const match = (props, f) => {
    if (!f) return true;
    if (f.and) return f.and.every(x => match(props, x));
    if (f.or) return f.or.some(x => match(props, x));
    const p = props[f.property];
    if (f.checkbox) return !!p?.checkbox === f.checkbox.equals;
    if (f.select) return p?.select?.name === f.select.equals;
    if (f.rich_text) return txt(p) === f.rich_text.equals;
    if (f.relation) return (p?.relation || []).some(x => x.id === f.relation.contains);
    if (f.date) return (p?.date?.start || "") >= f.date.on_or_after;
    if (f.number) return "equals" in f.number ? p?.number === f.number.equals : p?.number >= f.number.greater_than_or_equal_to;
    throw new Error("假 Notion 不支援的篩選 " + JSON.stringify(f));
  };
  const norm = props => Object.fromEntries(Object.entries(props).map(([k, v]) => {
    const key = v.rich_text ? "rich_text" : v.title ? "title" : "";
    return [k, key ? { [key]: v[key].map(x => ({ plain_text: x.text.content, text: x.text })) } : JSON.parse(JSON.stringify(v))];
  }));
  const resp = (code, data) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(data) });
  const out = id => { const p = pages.get(id); return { id, properties: p.properties, created_time: p.created, parent: { type: "data_source_id", data_source_id: p.ds } }; };
  const fetch = (url, opts) => {
    const path = url.replace("https://api.notion.com/v1/", ""), body = opts.payload ? JSON.parse(opts.payload) : null;
    let m;
    if ((m = path.match(/^data_sources\/([^/]+)\/query$/))) {
      if (W.failRead === m[1]) return resp(500, {});
      const rows = [...pages].filter(([, p]) => p.ds === m[1] && match(p.properties, body.filter)).map(([id]) => out(id));
      const at = Number(body.start_cursor || 0), page = rows.slice(at, at + 100), more = at + 100 < rows.length;
      return resp(200, { results: page, has_more: more, next_cursor: more ? String(at + 100) : null });
    }
    if (path === "pages" && opts.method === "post") {
      if (W.failCreate && body.parent.data_source_id === W.failCreate) return resp(W.failCode, {});
      W.creates++;
      const id = add(body.parent.data_source_id, norm(body.properties));
      return W.loseReply ? resp(504, {}) : resp(200, out(id));
    }
    if ((m = path.match(/^pages\/(.+)$/))) {
      const id = m[1].replace(/-/g, "");
      if (!pages.has(id)) return resp(404, {});
      if (opts.method === "patch") Object.assign(pages.get(id).properties, norm(body.properties));
      return resp(200, out(id));
    }
    return resp(400, { message: "假 Notion 未實作 " + path });
  };
  const [Y, M, D] = today.split("-"), rec = (...a) => logs.push(a.join(" "));
  const ctx = {
    UrlFetchApp: { fetch, fetchAll: rs => rs.map(r => fetch(r.url, r)) }, console: { log: rec, warn: rec, error: rec, info: rec }, Logger: { log: rec },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => ({ PASSWORD: "pw", NOTION_TOKEN: "t" })[k] ?? null }) },
    Utilities: { sleep() {}, formatDate: (_d, _tz, fmt) => fmt.replace("yyyy", Y).replace("MM", M).replace("dd", D).replace("HH:mm", "10:00") },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => { cache.set(k, v); } }) },
    ContentService: { createTextOutput: s => ({ setMimeType() { return s; } }), MimeType: { JSON: "json" } },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  const post = body => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ pw: "pw", ...body }) } }));
  const of = ds => [...pages].filter(([, p]) => p.ds === ds).map(([id, p]) => ({ id, ...p }));
  return { post, pages, stu, log, add, of, cache, logs, W };
}
let n = 0;
const rec = (o = {}) => ({ action: "counsel_save", sendId: `send-${String(++n).padStart(6, "0")}`, seat: 2, date: "2026-12-22", grade: 4, topics: ["生活常規"], who: "學生本人",
  body: "【事由】走廊奔跑。\n【晤談內容】說明原因。\n【後續約定】下課用走的", handle: "", ...o });
const CASE = { handle: "個案輔導", why: "多次動手推人", help: "輔導室、學校社工" };

test("五個動作都要口令，口令錯不碰 Notion", () => {
  const w = makeWorld();
  for (const action of ["counsel_load", "counsel_student", "counsel_save", "counsel_mark", "counsel_case"])
    assert.equal(w.post({ ...rec(), action, pw: "x" }).error, "口令錯誤", action);
  assert.equal(w.of(DS.talk).length, 0);
});

test("新增：欄位齊全、學年學期正確、處理方式附在最後一行", () => {
  const w = makeWorld(), r = w.post(rec({ handle: "持續追蹤", next: "2026-12-29", by: "導師" }));
  assert.equal(r.ok, true, r.error); assert.deepEqual(r.warn, []);
  const p = w.of(DS.talk)[0].properties;
  assert.equal("原撰寫者" in p, false); assert.equal("by" in r.talk, false); // v2.33：舊前端還送 by 也不寫
  assert.equal(txt(p.紀錄), "2026-12-22_02"); assert.equal(p.學年.select.name, "115"); assert.equal(p.學期.select.name, "上"); assert.equal(p.年級.number, 4);
  assert.equal(p.學生.relation[0].id, w.stu[2]); assert.equal(p.已登錄校務系統.checkbox, false);
  assert.match(r.talk.body, /【後續約定】下課用走的\n【處理方式】持續追蹤，2026\/12\/29 再談$/);
});

test("學期邊界：1 月屬上學期、2 月屬下學期", () => {
  assert.equal(makeWorld({ today: "2027-01-15" }).post(rec({ date: "2027-01-10" })).talk.term, "上");
  assert.equal(makeWorld({ today: "2027-02-20" }).post(rec({ date: "2027-02-18" })).talk.term, "下");
});

test("不合格整筆不寫", () => {
  const w = makeWorld();
  const bad = [[{ date: "2026-12-23" }, /晚於今天/], [{ date: "2026-02-30" }, /日期不正確/], [{ date: "2026-07-31" }, /不在本學年/], [{ topics: [] }, /主題/], [{ topics: ["其他"] }, /主題/],
    [{ who: " " }, /晤談對象/], [{ body: "" }, /內容要點/], [{ body: "【處理方式】告誡" }, /內容要點/], [{ body: "【事由】x\n【晤談內容】\n【後續約定】y" }, /晤談內容/],
    [{ seat: 99 }, /不在名冊/], [{ grade: 0 }, /年級/], [{ handle: "記過" }, /處理方式/], [{ handle: "持續追蹤", next: "2026-12-22" }, /下次談話日期/],
    [{ ...CASE, topics: ["學習情況及態度"] }, /個案只限/], [{ ...CASE, why: "" }, /重大情形/], [{ ...CASE, help: "" }, /外部協助/], [{ handle: "轉介處室" }, /處室/], [{ sendId: "x" }, /送出編號/]];
  for (const [o, re] of bad) { const r = w.post(rec(o)); assert.equal(r.ok, false, JSON.stringify(o)); assert.match(r.error, re); }
  assert.equal(w.of(DS.talk).length + w.of(DS.cs).length, 0);
});

test("重送同一筆不重複建列：回應遺失、快取清空都一樣", () => {
  const w = makeWorld(), one = rec();
  w.W.loseReply = true; assert.equal(w.post(one).ok, false);
  w.W.loseReply = false; assert.equal(w.post(one).ok, true);
  w.cache.clear(); assert.equal(w.post(one).ok, true);
  assert.equal(w.of(DS.talk).length, 1);
});

test("修改：已登錄變回待登錄、處理方式行不重複、換學生擋下", () => {
  const w = makeWorld(), a = w.post(rec({ handle: "告誡" })).talk;
  assert.equal(w.post({ action: "counsel_mark", id: a.id, field: "reg", value: true }).talk.reg, true);
  const b = w.post(rec({ id: a.id, body: a.body, handle: "轉介處室", office: "學務處" }));
  assert.equal(b.ok, true, b.error); assert.equal(b.talk.reg, false); assert.equal(b.talk.body.match(/【處理方式】/g).length, 1); assert.match(b.talk.body, /【處理方式】轉介學務處$/);
  assert.match(w.post(rec({ id: a.id, seat: 3 })).error, /另一位學生/);
  assert.equal(w.of(DS.talk).length, 1);
});

test("追蹤：新紀錄存好後，原紀錄標成追蹤完成", () => {
  const w = makeWorld(), a = w.post(rec({ date: "2026-12-10", handle: "持續追蹤", next: "2026-12-17" })).talk;
  const r = w.post(rec({ trackOf: a.id }));
  assert.deepEqual(r.warn, []); assert.equal(w.pages.get(a.id).properties.追蹤完成.checkbox, true);
  assert.equal(w.post(rec({ seat: 3, trackOf: a.id })).warn.length, 1);   // 別人的紀錄不會被標
});

test("個案：新開、接上既有、結案後再開、改掉處理方式只解除關聯", () => {
  const w = makeWorld(), a = w.post(rec(CASE));
  assert.equal(a.ok, true, a.error); assert.deepEqual(a.warn, []);
  let cs = w.of(DS.cs); assert.equal(cs.length, 1); assert.equal(a.talk.caseId, cs[0].id);
  const p = cs[0].properties;
  assert.equal(p.類型.select.name, "生活輔導"); assert.equal(p.狀態.select.name, "進行中"); assert.equal(p.學年.select.name, "115"); assert.equal(p.預定檢核日.date.start, "2027-01-05");
  assert.match(txt(p["B-行為（先兆與脈絡）"]), /【重大情形】多次動手推人\n【外部協助】輔導室、學校社工/);
  assert.equal(w.post(rec({ ...CASE, topics: ["人際互動"] })).talk.caseId, cs[0].id);
  assert.equal(w.of(DS.cs).length, 1);
  assert.equal(w.post({ action: "counsel_case", id: cs[0].id, closed: true }).item.status, "結案");
  assert.notEqual(w.post(rec(CASE)).talk.caseId, cs[0].id);
  assert.equal(w.of(DS.cs).length, 2);
  const c = w.post(rec({ id: a.talk.id, handle: "告誡" }));
  assert.equal(c.talk.caseId, ""); assert.equal(c.warn.length, 1); assert.equal(w.of(DS.cs).length, 2);
});

test("個案沒開成：紀錄照存並提醒，再存一次補開", () => {
  const w = makeWorld(); w.W.failCreate = DS.cs;
  const a = w.post(rec(CASE));
  assert.equal(a.ok, true); assert.match(a.warn[0], /個案沒開成/); assert.equal(w.of(DS.cs).length, 0);
  w.W.failCreate = 0;
  const b = w.post(rec({ ...CASE, id: a.talk.id }));
  assert.deepEqual(b.warn, []); assert.equal(w.of(DS.cs).length, 1); assert.equal(w.of(DS.talk).length, 1);
});

test("標記：只改指定欄位，不適用或不是這張表的頁擋下", () => {
  const w = makeWorld(), a = w.post(rec({ handle: "轉介處室", office: "輔導室" })).talk, m = o => w.post({ action: "counsel_mark", id: a.id, value: true, ...o });
  assert.equal(m({ field: "replied" }).talk.replied, true); assert.match(m({ field: "tracked" }).error, /不是持續追蹤/);
  assert.match(m({ field: "body" }).error, /標記項目/); assert.match(m({ field: "reg", value: "yes" }).error, /標記項目/);
  assert.match(m({ field: "reg", id: w.stu[1] }).error, /找不到/); assert.match(w.post({ action: "counsel_case", id: a.id, closed: true }).error, /找不到/);
});

test("counsel_load：本學年紀錄超過一頁也撈完；讀不到就報錯，不當成沒有紀錄", () => {
  const w = makeWorld();
  for (let i = 0; i < 130; i++) w.add(DS.talk, { 座號: { number: 1 }, 日期: { date: { start: "2026-10-01" } }, 學年: sel("115") });
  w.add(DS.talk, { 座號: { number: 1 }, 日期: { date: { start: "2026-05-01" } }, 學年: sel("114") });
  const r = w.post({ action: "counsel_load" });
  assert.equal(r.ok, true, r.error); assert.equal(r.talks.length, 130); assert.equal(r.roster.length, 5); assert.equal(r.today, "2026-12-22");
  for (const ds of [DS.talk, DS.cs, DS.log]) { w.W.failRead = ds; const e = w.post({ action: "counsel_load" }); assert.notEqual(e.ok, true); assert.match(e.error, /讀不到/); }
});

test("可以找來談談：同類 3 筆或單筆重大才列，輕微常規與已談過的不算", () => {
  const w = makeWorld(), sg = () => w.post({ action: "counsel_load" }).suggest.map(x => [x.seat, x.cat, x.n, x.major]);
  for (const d of ["2026-12-15", "2026-12-16", "2026-12-17"]) { w.log(1, d, "人際互動", "－", 1, "與同學爭執"); w.log(2, d, "生活指導", "－", 1, "上學遲到"); w.log(5, d, "作業", "－", 0, "缺交"); }
  w.log(3, "2026-12-18", "生活指導", "－", 3, "推人"); w.log(4, "2026-12-18", "作業", "－", 1, "缺交"); w.log(4, "2026-12-01", "作業", "－", 3, "太久以前");
  assert.deepEqual(sg(), [[3, "生活指導", 1, true], [1, "人際互動", 3, false]]);
  w.post(rec({ seat: 1, date: "2026-12-17", topics: ["人際互動"] }));
  assert.deepEqual(sg(), [[3, "生活指導", 1, true]]);
});

test("counsel_student：近 30 天、對應主題，事務通知與別人的紀錄不列", () => {
  const w = makeWorld();
  w.log(1, "2026-12-20", "評量", "中性", null, "小考", { 分數: { number: 0 }, 科目: sel("數學"), 評量名稱: { rich_text: rt("第八單元") } });
  w.log(1, "2026-12-20", "生活指導", "－", null, "常規未達成"); w.log(1, "2026-12-20", "事務通知", "中性", null, "繳回條"); w.log(1, "2026-12-19", "亮點", "＋", 1, "幫忙同學"); w.log(1, "2026-11-01", "作業", "－", 1, "太久"); w.log(2, "2026-12-20", "作業", "－", 1, "別人");
  const r = w.post({ action: "counsel_student", seat: 1 });
  assert.deepEqual(r.items.map(i => [i.topic, i.score]), [["學習情況及態度", 0], ["亮點", null]]);
  assert.equal(r.items[0].exam, "第八單元"); assert.equal(w.post({ action: "counsel_student", seat: 99 }).ok, false);
});

test("輔導內容不進快取也不進記錄檔", () => {
  const w = makeWorld(); w.post(rec({ body: "機密內容甲", ...CASE, why: "機密內容乙" })); w.post({ action: "counsel_load" });
  assert.doesNotMatch(JSON.stringify([...w.cache]) + w.logs.join(), /機密內容/);
});
