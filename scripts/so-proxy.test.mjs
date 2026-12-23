// 執行：node --test scripts/so-proxy.test.mjs
// 代理 v2.21 自學星圖 so_* 的本機模擬（SPEC_自學星圖_P2前台與線上紀錄.md §10.1）：
// 把 apps-script-proxy-v2.gs 原樣載入 vm，Apps Script 的服務（屬性、快取、鎖、觸發器、UrlFetch）換成記憶體假物件，
// 時鐘可撥，Notion 與班網公開檔都是假的，不碰真資料。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, createHmac, randomUUID } from "node:crypto";
import vm from "node:vm";
import { build } from "./build-so-proxy.mjs";
import { decodeSave, towerFloor, towerPool, towerFloors, towerFloorBank } from "./classos/study-orbit/rules.mjs";
import { buildXb } from "./classos/study-orbit/fixture-xb.mjs";

const SRC = readFileSync(new URL("./apps-script-proxy-v2.gs", import.meta.url), "utf8");
const BOOK = JSON.parse(readFileSync(new URL("../data/study-orbit/m-h-4a.json", import.meta.url), "utf8"));
const REAL_INDEX = JSON.parse(readFileSync(new URL("../data/study-orbit/index.json", import.meta.url), "utf8"));
// v2.29：國語題本用真題本＋規則化的假塔題類（字詞語詞卡底下的題輪流標五類），只驗代理流程
const CH_IX = REAL_INDEX.books.find((b) => b.code === "c-h-4a");
const CH_BOOK = JSON.parse(readFileSync(new URL("../data/study-orbit/c-h-4a.json", import.meta.url), "utf8"));
{ const kp = Object.fromEntries(CH_BOOK.kps.map((k) => [k.code, k])); let i = 0;
  CH_BOOK.questions.forEach((q) => { if (/字詞語詞/.test(kp[q.kp]?.reviewCard || "")) q.tw = q.type === "配合" ? "詞義" : ["字音", "字義", "字形", "詞義", "情境"][i++ % 5]; }); }
// v2.31：校本題本用沙盒假題本（fixture-xb.mjs，和班網同步同一套 buildBookFiles 產生）
const XB = buildXb();
const INDEX = { books: [{ code: "m-h-4a", subject: "數學", structure: REAL_INDEX.books.find((b) => b.code === "m-h-4a").structure }, { code: "s-k-4a", subject: "社會" },
  { code: "c-h-4a", subject: "國語", structure: CH_IX.structure }, XB.entry] };
const DS = { roster: "ad232b7a-c7f8-4a68-b224-5b2d5b16599a", book: "41ab1f9d-7e45-8171-bb0d-000be3c15679",
  prog: "41ab1f9d-7e45-819c-90b8-000b0870e17e", log: "41ab1f9d-7e45-814c-83c1-000b89fcfdf0",
  progSim: "41bb1f9d-7e45-8171-8630-000b4c3f9633", logSim: "41bb1f9d-7e45-8188-a73b-000b5f24b177" };
const TEST_KEY = "test-key-123";

// 1-1 關每格一題（第一題）＋同格另一題（再挑戰用）
const Q = {};
for (const q of BOOK.questions) if (q.level === "m-h-4a-1-1") (Q[q.slot] ??= []).push(q);
const wrongOpt = (q) => Object.keys(q.ob)[0];

const rt = (s) => [{ plain_text: s, text: { content: s } }];
const signed = (buf) => [...buf].map((b) => (b > 127 ? b - 256 : b));

function makeWorld({ start = "2026-11-20T02:00:00Z", n = 8, calendar = [] } = {}) {
  const clock = { t: Date.parse(start) };
  class FakeDate extends Date {
    constructor(...a) { a.length ? super(...a) : super(clock.t); }
    static now() { return clock.t; }
  }
  // ── 假 Notion ──
  let seq = 0;
  const pages = new Map();
  const add = (ds, properties) => { const id = `pg-${++seq}`; pages.set(id, { ds, properties, created: seq }); return id; };
  const stu = {};
  for (let i = 1; i <= n; i++) stu[i] = add(DS.roster, { 姓名: { title: rt(`學生${i}`) }, 座號: { number: i }, 在學: { checkbox: true }, 學年: { select: { name: "115" } }, 查詢碼: { rich_text: rt(`code${i}`) } });
  const bookPg = add(DS.book, { 代碼: { title: rt("m-h-4a") } });
  const text = (p) => (p?.title || p?.rich_text || []).map((x) => x.plain_text ?? x.text.content).join("");
  const match = (props, f) => {
    if (!f) return true;
    if (f.and) return f.and.every((x) => match(props, x));
    const p = props[f.property];
    if (f.checkbox) return !!p?.checkbox === f.checkbox.equals;
    if (f.select) return p?.select?.name === f.select.equals;
    if (f.number) return p?.number === f.number.equals;
    if (f.title?.equals !== undefined) return text(p) === f.title.equals;
    if (f.title?.contains !== undefined) return text(p).includes(f.title.contains);
    throw new Error("假 Notion 不支援的篩選 " + JSON.stringify(f));
  };
  const norm = (props) => {
    const o = {};
    for (const [k, v] of Object.entries(props)) {
      if (v.title) o[k] = { title: v.title.map((x) => ({ plain_text: x.text.content, text: x.text })) };
      else if (v.rich_text) o[k] = { rich_text: v.rich_text.map((x) => ({ plain_text: x.text.content, text: x.text })) };
      else o[k] = JSON.parse(JSON.stringify(v));
    }
    return o;
  };
  const calls = { notion: 0, writes: 0, n429: 0 };
  const hooks = { onWrite: null, siteDown: false, give429: 0 };
  const resp = (code, data, headers = {}) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(data), getHeaders: () => headers });
  const UrlFetchApp = {
    fetch(url, opts = {}) {
      if (url.startsWith("https://flyshan2010.github.io/")) {
        if (hooks.siteDown) return resp(503, {});
        const path = url.split("/data/")[1];
        if (path === "study-orbit/index.json") return resp(200, INDEX);
        if (path === "study-orbit/m-h-4a.json") return resp(200, BOOK);
        if (path === "study-orbit/s-k-4a.json") return resp(200, { questions: [] });
        if (path === "study-orbit/c-h-4a.json") return resp(200, CH_BOOK);
        if (path === "study-orbit/x-sb-4a.json") return resp(200, XB.book);
        if (path === "calendar.json") return resp(200, calendar);
        return resp(404, {});
      }
      calls.notion++;
      const path = url.replace("https://api.notion.com/v1/", ""), body = opts.payload ? JSON.parse(opts.payload) : null;
      if (hooks.give429 > 0 && opts.method !== "get" && path.startsWith("pages")) { hooks.give429--; calls.n429++; return resp(429, {}, { "Retry-After": "2" }); }
      let m;
      if ((m = path.match(/^data_sources\/([^/]+)\/query$/))) {
        const rows = [...pages].filter(([, p]) => p.ds === m[1] && match(p.properties, body.filter)).map(([id, p]) => ({ id, properties: p.properties }));
        return resp(200, { results: rows, has_more: false });
      }
      if (path === "pages" && opts.method === "post") {
        calls.writes++; hooks.onWrite?.(body);
        return resp(200, { id: add(body.parent.data_source_id, norm(body.properties)) });
      }
      if ((m = path.match(/^pages\/(.+)$/))) {
        const pg = pages.get(m[1]); if (!pg) return resp(404, {});
        if (opts.method === "patch") { calls.writes++; hooks.onWrite?.(body); Object.assign(pg.properties, norm(body.properties)); }
        return resp(200, { id: m[1], properties: pg.properties });
      }
      return resp(400, { message: "假 Notion 未實作 " + path });
    },
  };
  // ── 假 Apps Script 服務 ──
  const store = new Map([["PASSWORD", "pw"], ["NOTION_TOKEN", "t"], ["SO_TEST_KEY", TEST_KEY]]);
  const props = {
    getProperty: (k) => (store.has(k) ? store.get(k) : null),
    setProperty: (k, v) => { store.set(k, String(v)); },
    setProperties: (o) => { for (const [k, v] of Object.entries(o)) store.set(k, String(v)); },
    deleteProperty: (k) => { store.delete(k); },
    getProperties: () => Object.fromEntries(store),
  };
  const cacheMap = new Map();
  const cache = {
    get: (k) => { const e = cacheMap.get(k); return e && e.exp > clock.t ? e.v : null; },
    put: (k, v, sec = 600) => { cacheMap.set(k, { v: String(v), exp: clock.t + sec * 1000 }); },
    remove: (k) => { cacheMap.delete(k); },
  };
  const triggers = [];
  const ScriptApp = {
    getOAuthToken: () => "x",
    getProjectTriggers: () => [...triggers],
    deleteTrigger: (t) => { triggers.splice(triggers.indexOf(t), 1); },
    newTrigger: (fn) => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => {
      const id = "trig-" + (triggers.length + 1) + "-" + clock.t; const t = { getUniqueId: () => id, getHandlerFunction: () => fn };
      triggers.push(t); return t; } }) }) }),
  };
  const tpe = (d) => { const x = new Date(d.getTime() + 8 * 3600e3); const p = (n) => String(n).padStart(2, "0");
    return { yyyy: x.getUTCFullYear(), MM: p(x.getUTCMonth() + 1), dd: p(x.getUTCDate()), HH: p(x.getUTCHours()), mm: p(x.getUTCMinutes()), ss: p(x.getUTCSeconds()) }; };
  const lock = { free: true };
  const ctx = {
    UrlFetchApp, console, Date: FakeDate, ScriptApp,
    PropertiesService: { getScriptProperties: () => props },
    CacheService: { getScriptCache: () => cache },
    LockService: { getScriptLock: () => ({ tryLock: () => lock.free, waitLock() {}, releaseLock() {} }) },
    Logger: { log() {} },
    Utilities: {
      formatDate: (d, _tz, fmt) => { const t = tpe(d); return fmt.replace(/'T'/, "T").replace("yyyy", t.yyyy).replace("MM", t.MM).replace("dd", t.dd).replace("HH", t.HH).replace("mm", t.mm).replace("ss", t.ss); },
      DigestAlgorithm: { SHA_256: "sha256" }, Charset: { UTF_8: "utf8" },
      computeDigest: (_a, s) => signed(createHash("sha256").update(s, "utf8").digest()),
      computeHmacSha256Signature: (v, k) => signed(createHmac("sha256", k).update(v, "utf8").digest()),
      base64EncodeWebSafe: (bytes) => Buffer.from(bytes.map((b) => (b + 256) % 256)).toString("base64url"),
      getUuid: () => randomUUID(),
      sleep: (ms) => { clock.t += ms; },
    },
    ContentService: { createTextOutput: (s) => ({ setMimeType() { return s; } }), MimeType: { JSON: "json" } },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }));
  const rowsOf = (ds) => [...pages.values()].filter((p) => p.ds === ds);
  const cell = (seat, book = "m-h-4a") => JSON.parse(store.get(`so:s:${book}:${seat}`) || "null");
  const at = (iso) => { clock.t = Date.parse(iso); };
  const login = (seat, code = `code${seat}`) => post({ action: "so_login", seat, code });
  return { post, ctx, clock, store, cacheMap, pages, stu, bookPg, calls, hooks, triggers, lock, rowsOf, cell, at, login, text, flush: () => ctx.soFlush() };
}

// 一回合作答事件：plan[格-1]＝"g"(首答對)／"f"(首答對但 1 秒)／"h"(用提示答對)／"r"(錯→再挑戰對)／"x"(錯→再挑戰錯)
function round(plan, src = "n", k = "1-1") {
  const ev = [];
  [...plan].forEach((p, i) => {
    const slot = i + 1, q = Q[slot][0], q2 = Q[slot][1] ?? q;
    if (p === "g") ev.push(["a", k, slot, q.id, q.answer, 0, 8, 1]);
    if (p === "f") ev.push(["a", k, slot, q.id, q.answer, 0, 1, 1]);
    if (p === "h") ev.push(["a", k, slot, q.id, q.answer, 1, 8, 1]);
    if (p === "r" || p === "x") {
      ev.push(["a", k, slot, q.id, wrongOpt(q), 0, 8, 1]);
      ev.push(["a", k, slot, q2.id, p === "r" ? q2.answer : wrongOpt(q2), 0, 8, 2]);
    }
  });
  ev.push(["e", k, src]);
  return ev;
}
function session(w, seat, code) {
  const r = w.login(seat, code);
  assert.equal(r.ok, true, JSON.stringify(r));
  const s = { token: r.token, seq: 1 };
  s.pull = (book = "m-h-4a") => w.post({ action: "so_pull", token: s.token, book });
  s.push = (ev, dev = "devA0001", extra = {}) => { const r = w.post({ action: "so_push", token: s.token, book: "m-h-4a", dev, seq0: s.seq, ev, ...extra }); if (r.ok) s.seq += ev.length; return r; };
  return s;
}

// ───────────── 登入與憑證 ─────────────
test("登入：對的回憑證；碼錯與座號不存在回同一句；每分鐘 10 次上限", () => {
  const w = makeWorld();
  const ok = w.login(3);
  assert.equal(ok.ok, true);
  assert.match(ok.token, /^3\.\d+\.[0-9a-f]{8}\.[A-Za-z0-9_-]{22}$/);
  assert.ok(!ok.token.includes("code3"), "憑證不含查詢碼原碼");
  assert.equal(w.login(3, "nope").error, "座號或查詢碼不正確");
  assert.equal(w.login(77, "code77").error, "座號或查詢碼不正確");
  for (let i = 0; i < 10; i++) w.login(5, "bad");
  assert.equal(w.login(5).error, "嘗試太多次，請等一分鐘再試"); // 同一座號第 11 次，連對的碼也擋
  w.clock.t += 61e3;
  assert.equal(w.login(5).ok, true);
  assert.ok(![...w.store.values()].some((v) => v.includes("code3")), "暫存區不存查詢碼");
});

test("憑證：180 天過期；老師換查詢碼後舊憑證失效", () => {
  const w = makeWorld();
  const s = session(w, 3);
  assert.equal(s.pull().ok, true);
  w.pages.get(w.stu[3]).properties.查詢碼 = { rich_text: rt("newcode") };
  assert.equal(w.login(3, "newcode").ok, true); // 指紋不符 → 重讀名冊 → 新碼登入成功
  assert.equal(s.pull().relogin, true, "舊憑證失效");
  const s2 = session(w, 4);
  w.clock.t += 181 * 864e5;
  assert.equal(s2.pull().relogin, true);
});

test("測試座號：只認 SO_TEST_KEY；沒設金鑰就不能登入", () => {
  const w = makeWorld();
  assert.equal(w.login(901, TEST_KEY).ok, true);
  assert.equal(w.login(902, "code902").error, "座號或查詢碼不正確");
  assert.equal(w.login(955, TEST_KEY).error, "座號或查詢碼不正確");
  const s = session(w, 903, TEST_KEY);
  w.store.delete("SO_TEST_KEY");
  assert.equal(s.pull().relogin, true);
});

test("v2.25 體驗帳號：自己的座號＋體驗碼 → 體驗座號 9xx，不碰 Notion、不進正式榜", () => {
  const w = makeWorld();
  const r = w.login(3, TEST_KEY);
  assert.deepEqual([r.ok, r.seat], [true, 903]);
  assert.equal(w.login(55, TEST_KEY).error, "座號或查詢碼不正確", "超過 54 不對應");
  assert.equal(w.login(3, "code3").seat, 3, "查詢碼照舊登入本人");
  const before = w.calls.notion;
  const d = session(w, 3, TEST_KEY); d.pull(); d.push(round("ggggggg"));
  w.clock.t += 6 * 60e3; w.flush();
  assert.equal(w.rowsOf(DS.progSim).length + w.rowsOf(DS.logSim).length + w.rowsOf(DS.prog).length + w.rowsOf(DS.log).length, 0, "四張表都沒寫");
  assert.equal(w.calls.notion, before, "體驗座號沒有任何 Notion 呼叫");
  assert.equal(w.cell(903).dirty, 0);
  assert.equal(w.post({ action: "so_health" }).stuck, 0);
  w.store.delete("SO_TEST_KEY");
  assert.equal(w.login(3, TEST_KEY).error, "座號或查詢碼不正確", "刪掉體驗碼就關閉");
});

// ───────────── 上傳與規則 ─────────────
test("格子不在暫存區要先 so_pull；全金一回合＝3 星、全對、今日任務與連續天數", () => {
  const w = makeWorld();
  const s = session(w, 3);
  assert.ok(w.cell(3), "v2.23：登入時已先補好格子");
  w.store.delete("so:s:m-h-4a:3"); // 模擬被逐出
  assert.equal(s.push(round("ggggggg")).needPull, true);
  s.seq = 1;
  const p = s.pull();
  assert.equal(p.ver, 0);
  const r = s.push(round("ggggggg"));
  assert.equal(r.ok, true);
  assert.deepEqual(r.sum, { stars: 3, completed: 1, weekly: 3 });
  assert.deepEqual(r.today, { done: 1, of: 3, src: ["n"] });
  assert.equal(r.streak, 1);
  const m = decodeSave(w.cell(3).save);
  assert.deepEqual(m.lv["1-1"], [3, 1, 1]);
  assert.deepEqual(m.sc, ["1-1"]);
});

test("作答過快＝銀燈；提示＝銀燈；錯了發卡、再挑戰對＝已克服", () => {
  const w = makeWorld();
  const s = session(w, 3); s.pull();
  s.push(round("fgggggg"));
  let m = decodeSave(w.cell(3).save);
  assert.deepEqual(m.lv["1-1"], [3, 0, 1], "6 金 1 銀＝3 星但不是全對");
  s.push(round("rgggghh"));
  m = decodeSave(w.cell(3).save);
  const bs = Q[1][0].ob[wrongOpt(Q[1][0])].replace("m-h-4a-", "");
  assert.equal(m.cd[bs][0], "d", "再挑戰答對 → 已克服");
  assert.deepEqual(m.lv["1-1"], [3, 0, 2]);
  s.push(round("xxxxggg"));
  m = decodeSave(w.cell(3).save);
  assert.equal(m.cd[bs][0], "t", "又答錯 → 回到待複習");
  assert.deepEqual(m.lv["1-1"], [3, 0, 3], "重玩只記最高星等");
});

test("同一包重送＝無作用", () => {
  const w = makeWorld();
  const s = session(w, 3); s.pull();
  const ev = round("ggggggg");
  const r1 = s.push(ev);
  const before = w.store.get("so:s:m-h-4a:3"), logBefore = w.store.get(`so:log:2026-11-20:3`);
  s.seq -= ev.length;
  const r2 = s.push(ev);
  assert.equal(r2.ver, r1.ver);
  assert.equal(w.store.get("so:s:m-h-4a:3"), before);
  assert.equal(w.store.get(`so:log:2026-11-20:3`), logBefore);
  // 部分重疊：前半已收、後半新的 → 只收後半
  const ev2 = round("ggggggg");
  s.seq -= 3;
  const r3 = w.post({ action: "so_push", token: s.token, book: "m-h-4a", dev: "devA0001", seq0: s.seq, ev: [...ev.slice(-3), ...ev2] });
  assert.equal(r3.ok, true);
  assert.deepEqual(decodeSave(w.cell(3).save).lv["1-1"], [3, 1, 2]);
});

test("兩台載具交錯送出＝單台依序送出", () => {
  const evs = [...round("gggrggg", "n"), ...round("ghggggx", "f")];
  const one = makeWorld(), two = makeWorld();
  const a = session(one, 3); a.pull(); a.push(evs);
  const b1 = session(two, 3), b2 = session(two, 3); b1.pull();
  // A 台答前 5 筆、B 台接著答、A 台再補完（各自的 seq）
  b1.push(evs.slice(0, 5), "devA0001");
  b2.push(evs.slice(5, 11), "devB0002");
  b1.push(evs.slice(11), "devA0001");
  assert.equal(two.cell(3).save, one.cell(3).save);
  assert.equal(two.store.get("so:sm:m-h-4a:3"), one.store.get("so:sm:m-h-4a:3"));
});

test("接續：mid 取 t 大的；結算的關不收舊 mid", () => {
  const w = makeWorld();
  const s = session(w, 3); s.pull();
  s.push([round("ggg")[0]], "devA0001", { mid: { k: "1-1", i: 2, res: "g", q: ["MA4-0001"], t: 100 } });
  s.push([], "devB0002", { mid: { k: "1-1", i: 1, res: "", q: [], t: 50 } });
  assert.equal(decodeSave(w.cell(3).save).mid.i, 2, "舊的 mid 不覆蓋新的");
  const pulled = s.pull();
  assert.equal(JSON.parse(pulled.save).mid.i, 2, "另一台 so_pull 看得到 mid（繼續上次）");
  s.push(round("ggggggg").slice(1), "devA0001", { mid: { k: "1-1", i: 7, res: "ggggggg", q: [], t: 200 } });
  assert.equal(decodeSave(w.cell(3).save).mid, null, "過關就清掉 mid");
});

test("答案鍵讀不到：照收標待判，落地前再判", () => {
  const w = makeWorld();
  const s = session(w, 3); s.pull();
  w.hooks.siteDown = true;
  const r = s.push(round("ggggggg"));
  assert.equal(r.ok, true);
  assert.equal(r.wait, 8);
  assert.equal(r.sum.stars, 0);
  w.flush();
  assert.equal(w.cell(3).wait.length, 8, "還是讀不到 → 不落地也不丟");
  assert.equal(w.rowsOf(DS.prog).length, 0);
  w.hooks.siteDown = false;
  w.clock.t += 60e3; w.flush();
  assert.equal(w.cell(3).wait.length, 0);
  const row = w.rowsOf(DS.prog)[0];
  assert.equal(row.properties.星數.number, 3);
});

// ───────────── 落地 ─────────────
test("落地：自學進度與紀錄建列、再寫只更新同一列；測試座號不落地（v2.25）", () => {
  const w = makeWorld();
  const s = session(w, 3); s.pull();
  s.push(round("ggggggg"));
  w.flush();
  const prog = w.rowsOf(DS.prog);
  assert.equal(prog.length, 1);
  const p = prog[0].properties;
  assert.equal(w.text(p.標題), "115｜m-h-4a｜03");
  assert.equal(p.學年.select.name, "115");
  assert.equal(p.學生.relation[0].id, w.stu[3]);
  assert.equal(p.題本.relation[0].id, w.bookPg);
  assert.equal(p.星數.number, 3);
  assert.equal(p.存檔版本.number, w.cell(3).ver);
  assert.equal(w.cell(3).dirty, 0);
  const log = w.rowsOf(DS.log);
  assert.equal(log.length, 1);
  assert.equal(w.text(log[0].properties.標題), "2026-11-20｜03");
  assert.equal(w.text(log[0].properties.作答明細).split("\n").length, 7);
  assert.equal(w.text(log[0].properties.回合摘要), "m-h-4a-1-1,3,7,0,0,56,n");
  // 第二回合：1 分鐘後只寫進度，5 分鐘後紀錄接在同一列後面
  s.push(round("rgggggg", "f"));
  w.clock.t += 60e3; w.flush();
  assert.equal(w.rowsOf(DS.prog).length, 1);
  assert.equal(w.text(w.rowsOf(DS.log)[0].properties.回合摘要).split("\n").length, 1, "紀錄每 5 分鐘才寫");
  w.clock.t += 5 * 60e3; w.flush();
  const lg = w.rowsOf(DS.log)[0].properties;
  assert.equal(w.rowsOf(DS.log).length, 1);
  assert.equal(w.text(lg.作答明細).split("\n").length, 15, "0 遺失 0 重複");
  assert.equal(lg.題數.number, 15);
  assert.equal(lg.答對數.number, 14);
  assert.deepEqual(JSON.parse(w.store.get("so:log:2026-11-20:3")).a, [], "已落地的行從暫存區移除");
  // 測試座號
  const t = session(w, 901, TEST_KEY); t.pull(); t.push(round("ggggggg"));
  w.clock.t += 5 * 60e3; w.flush();
  assert.equal(w.rowsOf(DS.progSim).length + w.rowsOf(DS.logSim).length, 0, "v2.25 起測試／體驗座號不寫任何表");
  assert.equal(w.rowsOf(DS.prog).length, 1, "測試座號不進正式表");
});

test("落地期間又被改過 → 保留 dirty 下一輪再寫；429 照 Retry-After 等後補寫", () => {
  const w = makeWorld();
  const s = session(w, 3); s.pull();
  s.push(round("ggggggg"));
  w.hooks.onWrite = () => { w.hooks.onWrite = null; const c = w.cell(3); c.ver += 1; w.store.set("so:s:m-h-4a:3", JSON.stringify(c)); };
  w.flush();
  assert.equal(w.cell(3).dirty, 1);
  assert.ok(w.cell(3).pid, "頁面 id 已存回");
  w.hooks.give429 = 1;
  w.clock.t += 60e3; w.flush();
  assert.equal(w.calls.n429, 0, "v2.23：同一格 5 分鐘內不再落地");
  w.clock.t += 4 * 60e3; w.flush();
  assert.equal(w.calls.n429, 1);
  assert.equal(w.cell(3).dirty, 0);
  assert.equal(w.rowsOf(DS.prog).length, 1);
  assert.equal(w.rowsOf(DS.prog)[0].properties.存檔版本.number, w.cell(3).ver);
  assert.match(w.store.get("so:err"), /429/);
});

test("被逐出的格：so_pull 從 Notion 讀回同一份存檔", () => {
  const w = makeWorld();
  const s = session(w, 3); s.pull();
  s.push(round("ggggggg"));
  w.flush();
  const save = w.cell(3).save, ver = w.cell(3).ver;
  w.store.delete("so:s:m-h-4a:3");
  const p = s.pull();
  assert.equal(p.save, save);
  assert.equal(p.ver, ver);
});

// ───────────── 排行、今日任務、連續天數 ─────────────
test("排行：同分 1、1、3；只回前 5 名＋本人；測試座號不進正式榜", () => {
  const w = makeWorld();
  const plans = { 1: "ggggggg", 2: "ggggggg", 3: "ggggghh", 4: "gggghhx", 5: "ggghxxx", 6: "ggxxxxx", 7: "gxxxxxx", 8: "gxxxxxx" };
  for (const [seat, plan] of Object.entries(plans)) { const s = session(w, Number(seat)); s.pull(); s.push(round(plan)); }
  const t = session(w, 901, TEST_KEY); t.pull(); t.push(round("ggggggg"));
  const me = session(w, 8);
  const r = w.post({ action: "so_rank", token: me.token, scope: "all", metric: "stars" });
  assert.deepEqual(r.top.map((x) => [x.seat, x.rank, x.value]), [[1, 1, 3], [2, 1, 3], [3, 3, 2], [4, 3, 2], [5, 5, 1]]);
  assert.deepEqual([r.me.rank, r.me.value], [6, 0]);
  assert.equal(r.catchUp, 1);
  assert.ok(!r.top.some((x) => x.seat === 901));
  const rs = w.post({ action: "so_rank", token: t.token, scope: "數學", metric: "weekly" });
  assert.deepEqual(rs.top.map((x) => x.seat), [901], "測試座號只和測試座號比");
  assert.equal(w.post({ action: "so_rank", token: me.token, scope: "all", metric: "x" }).ok, false);
  // 換週：本週星數歸零
  w.at("2026-11-23T02:00:00Z");
  const r2 = w.post({ action: "so_rank", token: me.token, scope: "all", metric: "weekly" });
  assert.ok(r2.top.every((x) => x.value === 0));
});

test("今日任務：一回合一件，做完 3／3 不再加", () => {
  const w = makeWorld();
  const s = session(w, 3); s.pull();
  s.push(round("ggggggg", "r")); s.push(round("ggggggg", "n")); s.push(round("ggggggg", "n"));
  let r = s.push(round("ggggggg", "f"));
  assert.deepEqual(r.today, { done: 3, of: 3, src: ["r", "n", "f"] });
  r = s.push(round("ggggggg", ""));
  assert.equal(r.today.done, 3);
  w.at("2026-11-21T02:00:00Z");
  assert.equal(s.pull().today.done, 0, "隔天重算");
});

test("連續自學天數：週末與停課日沒玩不中斷，上課日沒玩就斷", () => {
  const w = makeWorld({ start: "2026-11-20T02:00:00Z", calendar: [{ title: "停課", date: "2026-11-24", endDate: "", type: "放假" }] });
  const s = session(w, 3); s.pull();
  s.push(round("ggggggg"));                         // 11/20 五
  w.at("2026-11-23T02:00:00Z");                      // 11/23 一（隔週末）
  assert.equal(s.pull().streak, 1);
  assert.equal(s.push(round("ggggggg")).streak, 2);
  w.at("2026-11-25T02:00:00Z");                      // 11/25 三（11/24 停課）
  assert.equal(s.push(round("ggggggg")).streak, 3);
  w.at("2026-11-27T02:00:00Z");                      // 11/27 五（11/26 四沒玩）
  assert.equal(s.pull().streak, 0);
  assert.equal(s.push(round("ggggggg")).streak, 1);
});

test("複習卡冊：待複習答對→已克服；滿 7 天再對→結案；不影響星等", () => {
  const w = makeWorld();
  const s = session(w, 3); s.pull();
  s.push(round("xgggggg"));
  const q = Q[1][0], bs = q.ob[wrongOpt(q)].replace("m-h-4a-", "");
  const before = decodeSave(w.cell(3).save).lv["1-1"];
  s.push([["c", bs, q.id, q.answer, 6]]);
  assert.equal(decodeSave(w.cell(3).save).cd[bs][0], "d");
  w.clock.t += 3 * 864e5;
  s.push([["c", bs, q.id, q.answer, 6]]);
  assert.equal(decodeSave(w.cell(3).save).cd[bs][0], "d", "還沒滿 7 天不結案");
  w.clock.t += 4 * 864e5;
  const r = s.push([["c", bs, q.id, q.answer, 6]]);
  const m = decodeSave(w.cell(3).save);
  assert.ok(m.ok.includes(bs) && !m.cd[bs], "結案");
  assert.deepEqual(m.lv["1-1"], before);
  assert.equal(r.today.src[0], "r");
});

// ───────────── 暫存區護欄與觸發器 ─────────────
test("總量護欄：超過 400KB 先刪已落地且最久沒動的格，降到 300KB 以下；未落地的不動", () => {
  const w = makeWorld();
  const pad = "x".repeat(8000);
  for (let i = 0; i < 60; i++) w.store.set(`so:s:m-h-4a:${100 + i}`, JSON.stringify({ save: pad, ver: 1, dirty: i % 10 === 0 ? 1 : 0, ds: {}, at: 1000 + i }));
  w.store.set("so:trig", JSON.stringify({ id: "x", lastWork: w.clock.t, lastLog: w.clock.t, clean: "2026-11-20" }));
  w.store.set("NOTION_TOKEN", ""); // 只測護欄
  w.flush();
  const left = [...w.store.keys()].filter((k) => k.startsWith("so:s:")).map((k) => Number(k.split(":")[3]));
  const bytes = [...w.store].reduce((n, [k, v]) => n + Buffer.byteLength(k) + Buffer.byteLength(v), 0);
  assert.ok(bytes < 300 * 1024, `剩 ${bytes}`);
  for (let i = 0; i < 60; i += 10) assert.ok(left.includes(100 + i), "未落地的格保留");
  const kept = left.filter((s) => (s - 100) % 10);
  assert.ok(Math.min(...kept) > Math.max(...[...Array(60).keys()].map((i) => 100 + i).filter((s) => (s - 100) % 10 && !left.includes(s))), "先刪最久沒動的");
});

test("觸發器：上傳時沒有就建；過 17:00 落地完自刪；沒工作 10 分鐘自刪", () => {
  const w = makeWorld();
  const s = session(w, 3); s.pull();
  s.push(round("ggggggg"));
  assert.equal(w.triggers.length, 1);
  s.push(round("ggggggg"));
  assert.equal(w.triggers.length, 1, "不重複建");
  w.flush();
  assert.equal(w.triggers.length, 1, "上課時間、剛有工作 → 留著");
  for (let i = 0; i < 9; i++) { w.clock.t += 60e3; w.flush(); }
  assert.equal(w.triggers.length, 1);
  w.clock.t += 2 * 60e3; w.flush();
  assert.equal(w.triggers.length, 0, "沒工作 10 分鐘 → 自刪");
  // 17:00 後：有工作先落地，落地完才刪
  w.at("2026-11-20T09:30:00Z"); // 臺北 17:30
  w.cacheMap.clear();
  s.push(round("ggggggg"));
  assert.equal(w.triggers.length, 1, "下課後學生上傳 → 再建");
  w.flush();
  assert.equal(w.triggers.length, 0, "落地完、過 17:00 → 自刪");
  assert.equal(w.cell(3).dirty, 0);
});

test("so_test_clear：只清測試座號的暫存區；dry 回用量", () => {
  const w = makeWorld();
  const a = session(w, 3); a.pull(); a.push(round("ggggggg"));
  const t = session(w, 901, TEST_KEY); t.pull(); t.push(round("ggggggg"));
  assert.equal(w.post({ action: "so_test_clear", testKey: "bad" }).ok, false);
  const d = w.post({ action: "so_test_clear", testKey: TEST_KEY, dry: true });
  assert.ok(d.usage.bytes > 0 && d.usage.soBytes > 0);
  const r = w.post({ action: "so_test_clear", testKey: TEST_KEY });
  assert.equal(r.ok, true);
  assert.ok(![...w.store.keys()].some((k) => /:901$/.test(k)));
  assert.ok(w.cell(3), "正式座號不動");
  assert.ok(r.after.bytes < r.before.bytes);
});

test("暫停開關、鎖拿不到、版本號", () => {
  const w = makeWorld();
  assert.equal(w.post({ action: "version" }).version, "2.34");
  const s = session(w, 3); s.pull();
  w.lock.free = false;
  const busy = s.push(round("ggggggg"));
  assert.equal(busy.retry, true);
  w.lock.free = true;
  w.store.set("SO_PAUSED", "1");
  assert.equal(w.login(3).paused, true);
});

test("v2.25 so_health：免口令只回數字；429 另計、卡住 60 分鐘才算；暫停中也查得到", () => {
  const w = makeWorld();
  let h = w.post({ action: "so_health" });
  assert.deepEqual([h.ok, h.version, h.stuck, h.err7.fail, h.err7.retry, h.lastFail], [true, "2.34", 0, 0, 0, null]);
  const iso = (ms) => new Date(ms).toISOString();
  w.store.set("so:err", JSON.stringify([[iso(w.clock.t - 8 * 864e5), "自學紀錄寫入 500 舊的"], [iso(w.clock.t - 3600e3), "429 pages"],
    [iso(w.clock.t - 7200e3), "自學進度寫入 502 m-h-4a:3"], [iso(w.clock.t - 60e3), "暫存區超過 400KB，已逐出到 290KB"]]));
  const s = session(w, 3); s.pull(); s.push(round("ggggggg"));
  h = w.post({ action: "so_health" });
  assert.deepEqual(h.err7, { retry: 1, evict: 1, fail: 1 }, "超過 7 天的不算");
  assert.equal(h.stuck, 0, "剛改的格子還沒到 60 分鐘不算卡住");
  assert.ok(!JSON.stringify(h).includes("m-h-4a:3") && !JSON.stringify(h).includes("pg-"), "不回座號與頁面 id");
  w.clock.t += 61 * 60e3;
  h = w.post({ action: "so_health" });
  assert.ok(h.stuck >= 1 && h.stuckMaxMin >= 61, "沒落地超過 60 分鐘＝卡住");
  w.flush(); w.clock.t += 6 * 60e3; w.flush();
  assert.equal(w.post({ action: "so_health" }).stuck, 0, "落地後就不算卡住");
  w.store.set("SO_PAUSED", "1");
  assert.equal(w.post({ action: "so_health" }).paused, true);
});

test("配合題：一對一筆事件逐對判；配錯的對發卡、一題最多兩張；再挑戰只算原本錯的對", () => {
  const w = makeWorld(), c = w.ctx;
  // 判題：整題（卡冊送整串）與單一對（闖關一對一筆）
  assert.equal(c.soJudge_("1B,2D,3A,4C", "1B,2D,3A,4C"), true);
  assert.equal(c.soJudge_("1B,2D,3A,4C", "1B,2D,3C,4A"), false);
  assert.equal(c.soJudge_("1B,2D,3A,4C", "2D"), true);
  assert.equal(c.soJudge_("1B,2D,3A,4C", "3C"), false);
  const ob = { 1: "1-1-B1", 2: "1-1-B2", 3: "1-1-B3", 4: "1-1-B4" };
  assert.deepEqual([...c.soWrongBs_("1B,2D,3A,4C", "3C", ob)], ["1-1-B3"]);
  assert.deepEqual([...c.soWrongBs_("1B,2D,3A,4C", "2D", ob)], []);
  assert.deepEqual([...c.soWrongBs_("1B,2D,3A,4C", "1A,2B,3A,4C", ob)], ["1-1-B1", "1-1-B2"]);
  // 折算：配合題占 1–4 格，第 1、3、4 對配錯 → 只發兩張；再挑戰第 1、3、4 對換另一題，答對 1、3
  const ak = { M1: ["1B,2D,3A,4C", ob], M2: ["1C,2A,3D,4B", ob] };
  for (let s = 5; s <= 7; s++) ak["X" + s] = ["A", {}];
  const cell = { save: c.encodeSave(c.decodeSave(null)), ds: {}, ver: 0 };
  const me = { today: { done: [] }, streak: 0, last: "" };
  const ev = [["a", "1-1", 1, "M1", "1A", 0, 9, 1], ["a", "1-1", 2, "M1", "2D", 0, 9, 1], ["a", "1-1", 3, "M1", "3B", 0, 9, 1], ["a", "1-1", 4, "M1", "4D", 0, 9, 1],
    ["a", "1-1", 1, "M2", "1C", 0, 9, 2], ["a", "1-1", 3, "M2", "3D", 0, 9, 2], ["a", "1-1", 4, "M2", "4A", 0, 9, 2]];
  for (let s = 5; s <= 7; s++) ev.push(["a", "1-1", s, "X" + s, "A", 0, 9, 1]);
  c.soFold_(cell, "m-h-4a", ev, ak, me, "2026-11-20");
  assert.equal(cell.rr.L, "sgsxggg"); // 第 2 對第一次就對＝金；1、3 再挑戰對＝銀；4 再挑戰又錯＝不亮
  const m = decodeSave(cell.save);
  assert.deepEqual(Object.keys(m.cd).sort(), ["1-1-B1", "1-1-B3"]); // 只發兩張（第 4 對的卡被上限擋掉）
  assert.deepEqual(m.cd["1-1-B1"][0], "d"); // 再挑戰對＝已克服
  assert.deepEqual(m.cd["1-1-B3"][0], "d");
});

test("代理的自動產生區塊＝正本（rules.mjs、classview.mjs；不准手改）", () => {
  for (const b of build().blocks) assert.equal(b.current, b.block, b.name);
});

test("v2.23：登入一次補齊各本；上傳分開回等待／持鎖；落地每格 5 分鐘一次；耗時記 so:run；紀錄不重複接行", () => {
  const w = makeWorld();
  const s = session(w, 3);
  assert.ok(w.cell(3) && w.cell(3, "s-k-4a"), "兩本格子都補好");
  const n0 = w.calls.notion;
  s.pull(); s.pull("s-k-4a");
  assert.equal(w.calls.notion, n0, "拉取不再查 Notion");
  const r = s.push(round("ggggggg"));
  assert.equal(typeof r.lockWait, "number");
  assert.equal(typeof r.lockMs, "number");
  assert.ok(w.store.get("so:sm:m-h-4a:3"), "排行摘要一人一格");
  w.flush();
  const v1 = w.rowsOf(DS.prog)[0].properties.存檔版本.number;
  s.push(round("rgggggg", "f"));
  w.clock.t += 60e3; w.flush();
  assert.equal(w.rowsOf(DS.prog)[0].properties.存檔版本.number, v1, "1 分鐘內不再寫");
  w.clock.t += 4 * 60e3; w.flush();
  assert.equal(w.rowsOf(DS.prog)[0].properties.存檔版本.number, w.cell(3).ver, "滿 5 分鐘寫");
  const run = w.post({ action: "so_test_clear", testKey: TEST_KEY, dry: true }).run["2026-11-20"];
  assert.ok(run && run[1] === 3, "三輪落地都記到");
  // 寫進 Notion 後回寫暫存區失敗（鎖拿不到）→ 下一輪不重複接行
  s.push(round("ggggggg"));
  w.clock.t += 5 * 60e3; w.lock.free = false; w.flush(); w.lock.free = true;
  const lines = w.text(w.rowsOf(DS.log)[0].properties.作答明細).split("\n").length;
  w.clock.t += 5 * 60e3; w.flush();
  assert.equal(w.text(w.rowsOf(DS.log)[0].properties.作答明細).split("\n").length, lines, "0 重複");
  assert.equal(JSON.parse(w.store.get("so:log:2026-11-20:3")).dirty, 0);
});

test("v2.24：紀錄格中途被逐出／清掉 → 題數、答對數、用時由整份作答明細重算，不少算也不重算", () => {
  const w = makeWorld();
  const s = session(w, 3); s.pull();
  s.push(round("ggggggg"));
  w.flush();
  const k = "so:log:2026-11-20:3";
  const first = w.rowsOf(DS.log)[0].properties;
  assert.equal(first.題數.number, 7);
  w.store.delete(k); // 模擬總量護欄逐出（壓力測試第 2 輪是 so_test_clear）
  s.push(round("rgggggg", "f"));
  w.clock.t += 5 * 60e3; w.flush();
  const lg = w.rowsOf(DS.log)[0].properties;
  const lines = w.text(lg.作答明細).split("\n");
  assert.equal(w.rowsOf(DS.log).length, 1, "接在同一列");
  assert.equal(lg.題數.number, lines.length, "題數＝明細行數（7＋本回合），不是只剩本回合");
  assert.ok(lg.題數.number > 7);
  assert.equal(lg.答對數.number, lines.filter((x) => x.split(",").at(-4) === "1").length);
  const sec = lines.reduce((t, x) => t + Number(x.split(",").at(-2)), 0);
  assert.equal(lg.用時分.number, Math.floor(sec / 60 + 0.5));
  // 寫進 Notion 後回寫暫存區失敗 → 下一輪重寫，題數不重算
  const q0 = lg.題數.number;
  s.push(round("ggggggg"));
  w.clock.t += 5 * 60e3; w.lock.free = false; w.flush(); w.lock.free = true;
  const q1 = w.rowsOf(DS.log)[0].properties.題數.number;
  w.clock.t += 5 * 60e3; w.flush();
  assert.equal(w.rowsOf(DS.log)[0].properties.題數.number, q1);
  assert.ok(q1 > q0);
});

// ───────────── v2.26：島心、days／cw／wr（P3 SPEC §3.3）─────────────
test("v2.26 days：有自學的日子記進 so:me、只留 14 筆；登入、拉取、上傳都回日期字串", () => {
  const w = makeWorld({ start: "2026-11-02T02:00:00Z" });
  const s = session(w, 3); s.pull();
  for (let d = 0; d < 20; d++) { w.at(new Date(Date.parse("2026-11-02T02:00:00Z") + d * 864e5).toISOString()); s.push(round("ggggggg", "f")); }
  s.push(round("ggggggg", "f")); // 同一天第二回合不重記
  const me = JSON.parse(w.store.get("so:me:3"));
  assert.equal(me.days.length, 14);
  const r = s.pull();
  assert.equal(r.days.length, 14);
  assert.equal(r.days[13], "2026-11-21");
  assert.equal(r.days[0], "2026-11-08");
  assert.equal(w.login(3).days[13], "2026-11-21");
  assert.equal(s.push(round("ggggggg", "f")).days.length, 14);
});

test("v2.26 wr：課後與島心回合分開算（島心由題本結構推得）；跨週歸零", () => {
  const w = makeWorld({ start: "2026-11-20T02:00:00Z" });
  const s = session(w, 3); s.pull();
  s.push(round("ggggggg", "n", "1-1"));
  s.push(round("ggggggg", "f", "1-0"));
  s.push(round("gggxggg", "f", "1-0"));
  let me = JSON.parse(w.store.get("so:me:3"));
  assert.deepEqual(me.wr, ["2026-11-16", 1, 2, 0]);
  assert.deepEqual(decodeSave(w.cell(3).save).lv["1-0"], [3, 1, 2], "虛擬島心照一般關卡記星等與全金");
  assert.ok(w.rowsOf, "");
  w.at("2026-11-23T02:00:00Z");
  s.push(round("ggggggg", "f", "1-2"));
  me = JSON.parse(w.store.get("so:me:3"));
  assert.deepEqual(me.wr, ["2026-11-23", 1, 0, 0]);
});

test("v2.26 cw：只算已克服滿 7 天的到期卡挑戰；通過另計", () => {
  const w = makeWorld({ start: "2026-11-16T02:00:00Z" });
  const s = session(w, 3); s.pull();
  s.push(round("rrggggg")); // 格 1、2 錯→再挑戰對＝兩張已克服（d）
  const m = decodeSave(w.cell(3).save), codes = Object.keys(m.cd);
  assert.equal(codes.length >= 2, true);
  const qOf = (bs) => BOOK.questions.find((q) => Object.values(q.ob || {}).includes("m-h-4a-" + bs));
  const c = (bs, ok) => { const q = qOf(bs); return ["c", bs, q.id, ok ? q.answer : Object.keys(q.ob).find((k) => q.ob[k] !== undefined && k !== q.answer), 5]; };
  s.push([c(codes[0], true)]); // 未滿 7 天：不算
  assert.equal(JSON.parse(w.store.get("so:me:3")).cw, undefined);
  w.at("2026-11-24T02:00:00Z");
  s.push([c(codes[0], true), c(codes[1], false)]);
  assert.deepEqual(JSON.parse(w.store.get("so:me:3")).cw, ["2026-11-23", 2, 1]);
});

// ───────────── v2.27 教師專區 orbit_*（P3 SPEC §4）─────────────
test("v2.27 orbit_class／orbit_student：不帶口令、錯口令都回口令錯誤（動作名不是 so_ 開頭）", () => {
  const w = makeWorld();
  for (const action of ["orbit_class", "orbit_student"]) {
    assert.equal(w.post({ action, seat: 1 }).error, "口令錯誤");
    assert.equal(w.post({ action, seat: 1, pw: "錯的" }).error, "口令錯誤");
    assert.equal(w.post({ action, seat: 1, token: "x" }).error, "口令錯誤");
  }
  assert.equal(w.post({ action: "version" }).version, "2.34");
});

test("v2.27 orbit_class：暫存區＋Notion 補齊（唯讀）；體驗座號不算；只有座號與數字；快取 60 秒", () => {
  const w = makeWorld({ start: "2026-11-25T02:00:00Z" });
  const a = session(w, 3); a.pull(); a.push(round("ggggggg", "n", "1-1"));
  const b = session(w, 5); b.pull(); b.push(round("xxxxxxx", "n", "1-2")); b.push(round("xxxxxxx", "n", "1-2"));
  const d = session(w, 3, TEST_KEY); d.pull(); d.push(round("ggggggg", "n", "1-1")); // 體驗座號 903
  w.flush();
  w.store.delete("so:s:m-h-4a:5"); // 被逐出 → 要從 Notion 讀回
  const before = w.store.size, writes = w.calls.writes;
  const r = w.post({ action: "orbit_class", pw: "pw" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.equal(r.n, 8, "在學人數＝名冊 8 人，不含 903");
  const m = r.heat.find((h) => h.book === "m-h-4a"), i11 = m.keys.indexOf("1-1"), i12 = m.keys.indexOf("1-2");
  assert.equal(m.detail[3][i11], 3);
  assert.equal(m.detail[5][i12], 0, "座號 5 從 Notion 讀回：試 2 次 0 星");
  assert.equal(m.detail[903], undefined);
  assert.equal(r.week[3].n, 1);
  assert.equal(r.usage.after, 3, "座號 3 一回合＋座號 5 兩回合（0 星也算回合）；體驗座號不算");
  assert.deepEqual(r.missing, []);
  assert.equal(w.store.size, before, "唯讀：不寫回暫存區");
  assert.equal(w.calls.writes, writes, "唯讀：不寫 Notion");
  const txt = JSON.stringify(r);
  assert.equal(/學生\d|code\d|查詢碼|姓名|pg-\d/.test(txt), false, "回覆沒有姓名、查詢碼、頁面 id");
  // 60 秒內同一份（at 不變），過 61 秒重算
  assert.equal(w.post({ action: "orbit_class", pw: "pw" }).at, r.at);
  w.at(new Date(w.clock.t + 61e3).toISOString());
  a.push(round("ggggggg", "n", "1-2"));
  assert.equal(w.post({ action: "orbit_class", pw: "pw" }).heat.find((h) => h.book === "m-h-4a").detail[3][i12], 3);
});

test("v2.27 orbit_student：名冊內座號才回；卡冊與本週七天", () => {
  const w = makeWorld({ start: "2026-11-25T02:00:00Z" });
  const a = session(w, 3); a.pull(); a.push(round("xgggggg", "n", "1-1"));
  const r = w.post({ action: "orbit_student", pw: "pw", seat: 3 });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.equal(r.seat, 3);
  assert.equal(r.weekN, 1);
  assert.deepEqual(r.days, [false, false, true, false, false, false, false], "11-25 是週三");
  const bk = r.books.find((x) => x.book === "m-h-4a");
  assert.ok(bk.cards.length >= 1 && bk.cards.every((c) => c.st === "todo" && c.code.startsWith("m-h-4a-1-1-B")));
  assert.equal(w.post({ action: "orbit_student", pw: "pw", seat: 99 }).ok, false);
  assert.equal(w.post({ action: "orbit_student", pw: "pw", seat: 903 }).ok, false, "體驗座號不在名冊");
  assert.equal(/學生\d|code\d|查詢碼|姓名/.test(JSON.stringify(r)), false);
});

// ───────────── v2.28 百鍊之塔（P3 SPEC §5.3）─────────────
// 一層的塔事件：ok＝答對幾題（前 ok 題選正解，其餘選第一個錯的選項）
function towerEv(floor, seed, ok, sec = 60, warn = 0) {
  const qs = towerFloor("ma", floor, seed);
  return ["t", "ma", floor, seed, qs.map((q, i) => (i < ok ? q.ans : q.opts.find((o) => o !== q.ans))), sec, warn];
}
test("v2.28 塔：代理重算判對錯；≥9 對過層、開下一層；更快＝更新最佳；沒開放的層不算；wr 第 4 格、自選、連續天數", () => {
  const w = makeWorld({ start: "2026-11-25T02:00:00Z" });
  const s = session(w, 3); s.pull();
  let r = s.push([towerEv(1, 11, 8, 50)]);
  assert.deepEqual(r.tw, { ma: [0] }, "8 題對沒過層、用時不記");
  r = s.push([towerEv(2, 12, 10, 40)]);
  assert.deepEqual(r.tw, { ma: [0] }, "第 2 層還沒開放：不算");
  r = s.push([towerEv(1, 13, 9, 52), towerEv(2, 14, 10, 70)]);
  assert.deepEqual(r.tw, { ma: [2, 52, 70] }, "過第 1 層才開第 2 層（同一包也照順序）");
  r = s.push([towerEv(1, 15, 10, 47)]);
  assert.deepEqual(r.tw.ma, [2, 47, 70], "更快＝金階，更新最佳");
  const me = JSON.parse(w.store.get("so:me:3"));
  assert.deepEqual(me.wr, ["2026-11-23", 0, 0, 4], "本週塔層次：過不過都算、沒開放的不算");
  assert.deepEqual(me.today.done, ["f"], "塔一層算自選");
  assert.deepEqual(r.days, ["2026-11-25"]);
  assert.equal(r.streak, 1);
  assert.deepEqual(w.login(3).tw, { ma: [2, 47, 70] });
  assert.deepEqual(s.pull().tw, { ma: [2, 47, 70] });
  assert.deepEqual(decodeSave(w.cell(3).save).lv, {}, "塔不動島嶼存檔");
});
test("v2.28 塔：被竄改的選項（全填正解但種子不同）判錯；格式不對的不算", () => {
  const w = makeWorld({ start: "2026-11-25T02:00:00Z" });
  const s = session(w, 4); s.pull();
  const ev = towerEv(1, 21, 10, 30); ev[3] = 22; // 選項是種子 21 的正解，送種子 22
  assert.deepEqual(s.push([ev]).tw, { ma: [0] });
  assert.deepEqual(s.push([["t", "ma", 1, 21, ["1"], 30, 0]]).tw, { ma: [0] }, "選項不是 10 個");
  assert.deepEqual(s.push([["t", "zh", 1, 21, towerEv(1, 21, 10)[4], 30, 0]]).tw, { ma: [0] }, "國語階還沒開");
  assert.equal(JSON.parse(w.store.get("so:tw:4")).ma[0], 0);
});
test("v2.28 塔：落地寫進數學題本那一列的「百鍊塔」；社會題本送來的塔事件不收；so_test_clear 清 so:tw", () => {
  const w = makeWorld({ start: "2026-11-25T02:00:00Z" });
  const s = session(w, 3); s.pull();
  s.push([towerEv(1, 31, 10, 44)]);
  w.flush();
  const row = w.rowsOf(DS.prog).find((p) => w.text(p.properties.標題) === "115｜m-h-4a｜03");
  assert.deepEqual(JSON.parse(w.text(row.properties.百鍊塔)), { ma: [1, 44] });
  // 社會題本那一格送塔事件：不收
  w.post({ action: "so_pull", token: s.token, book: "s-k-4a" });
  w.post({ action: "so_push", token: s.token, book: "s-k-4a", dev: "devA0001", seq0: 1, ev: [towerEv(2, 32, 10, 30)] });
  assert.deepEqual(JSON.parse(w.store.get("so:tw:3")).ma, [1, 44]);
  // 體驗座號的塔紀錄被清掉
  const d = session(w, 3, TEST_KEY); d.pull(); d.push([towerEv(1, 33, 10, 30)]);
  assert.ok(w.store.get("so:tw:903"));
  w.post({ action: "so_test_clear", testKey: TEST_KEY });
  assert.equal(w.store.get("so:tw:903"), undefined);
  assert.ok(w.store.get("so:tw:3"), "正式座號不清");
});
test("v2.28 教師專區：百鍊塔各層人數與本週層次", () => {
  const w = makeWorld({ start: "2026-11-25T02:00:00Z" });
  const a = session(w, 3); a.pull(); a.push([towerEv(1, 41, 10, 44), towerEv(2, 42, 9, 50), towerEv(3, 43, 3, 50)]);
  const b = session(w, 5); b.pull(); b.push([towerEv(1, 44, 10, 44)]);
  const r = w.post({ action: "orbit_class", pw: "pw" });
  assert.equal(r.usage.tower, 4);
  assert.equal(r.tower.length, 1, "v2.29：三階陣列，只列有人玩的階");
  const T = r.tower[0];
  assert.equal(T.stair, "ma");
  assert.equal(T.played, 2);
  assert.equal(T.at[2], 1, "座號 3 停在第 2 層");
  assert.equal(T.at[1], 1);
  assert.equal(T.at[0], 6, "沒玩的 6 人");
  const st = w.post({ action: "orbit_student", pw: "pw", seat: 3 });
  assert.deepEqual(st.tower, { ma: [2, 44, 50] });
  assert.equal(st.usage.tower, 3);
});

// ───────────── v2.29 百鍊之塔・國語字詞階、社會常識階（P3 SPEC §13.4）─────────────
const CH_POOL = towerPool("ch", CH_BOOK, CH_IX.structure), CH_FL = towerFloors("ch", CH_POOL);
function chEv(floor, seed, ok, sec = 60) { // 前 ok 題選正解（原始字母），其餘選另一個字母
  const qs = towerFloorBank(CH_POOL, floor, seed);
  return ["t", "ch", floor, seed, qs.map((q, i) => (i < ok ? q.ans : q.ans === "A" ? "B" : "A")), sec, 0, qs.map((q) => q.key)];
}
const pushTo = (w, s, book, ev) => { w.post({ action: "so_pull", token: s.token, book }); return w.post({ action: "so_push", token: s.token, book, dev: "devC0001", seq0: s[book] = (s[book] || 0) + 1, ev }); };
test("v2.29 國語階：國語格送 ch 收、依序開放（缺號跳過）；數學格送 ch 不收；國語格送 ma 不收", () => {
  assert.ok(CH_FL.length >= 2, "假塔題類至少兩層可用");
  const [f1, f2] = CH_FL;
  const w = makeWorld({ start: "2026-11-25T02:00:00Z" });
  const s = session(w, 3); s.pull();
  assert.deepEqual(s.push([chEv(f1, 5, 10)]).tw, {}, "數學題本那一格送 ch：不收");
  let r = pushTo(w, s, "c-h-4a", [chEv(f2, 6, 10)]);
  assert.deepEqual(r.tw, {}, "第二個可用層還沒開放：不收");
  r = pushTo(w, s, "c-h-4a", [chEv(f1, 7, 9, 41), chEv(f2, 8, 10, 39)]);
  assert.deepEqual(r.tw.ch.slice(0, 1), [f2], "過了第一個可用層就開下一個可用層（中間不可用的跳過）");
  assert.equal(r.tw.ch[f1], 41); assert.equal(r.tw.ch[f2], 39);
  r = pushTo(w, s, "c-h-4a", [towerEv(1, 9, 10)]);
  assert.equal(r.tw.ma, undefined, "國語格送 ma：不收");
  const me = JSON.parse(w.store.get("so:me:3"));
  assert.equal(me.wr[3], 2, "本週塔層次：三階合計，不收的不算");
  assert.ok(w.cacheMap.get("so:tp:c-h-4a"), "題池快取 {層號:{key:正解}}");
  assert.ok(!/stem|opts/.test(w.cacheMap.get("so:tp:c-h-4a").v) && /"CH4-\d{4}(#\d)?":"[A-D]"/.test(w.cacheMap.get("so:tp:c-h-4a").v), "快取只有 key 與正解");
});
test("v2.29 國語階：竄改 key／字母判錯；換種子但 key 與字母正確照算；8 題對沒過", () => {
  const w = makeWorld({ start: "2026-11-25T02:00:00Z" });
  const s = session(w, 4); s.pull();
  const f = CH_FL[0];
  const bad = chEv(f, 11, 10); bad[7] = bad[7].slice(); bad[7][0] = bad[7][1];
  assert.deepEqual(pushTo(w, s, "c-h-4a", [bad]).tw, {}, "key 重複");
  const bad2 = chEv(f, 12, 10); bad2[4] = bad2[4].map(() => "E");
  assert.deepEqual(pushTo(w, s, "c-h-4a", [bad2]).tw, {}, "字母不是 A–D");
  assert.deepEqual(pushTo(w, s, "c-h-4a", [chEv(f, 13, 8)]).tw, { ch: [0] }, "8 題對沒過層、用時不記");
  const ev = chEv(f, 14, 10); ev[3] = 99999; // 種子不參與判分
  assert.equal(pushTo(w, s, "c-h-4a", [ev]).tw.ch[0], f);
});
test("v2.29 落地：國語列只寫 {ch}、數學列只寫 {ma}；題本讀不到吃掉 seq 不算；社會題池不到 10 題的層不收", () => {
  const w = makeWorld({ start: "2026-11-25T02:00:00Z" });
  const s = session(w, 3); s.pull();
  s.push([towerEv(1, 31, 10, 44)]);
  pushTo(w, s, "c-h-4a", [chEv(CH_FL[0], 32, 10, 50)]);
  w.flush();
  const row = (b) => w.rowsOf(DS.prog).find((p) => w.text(p.properties.標題) === `115｜${b}｜03`);
  assert.deepEqual(JSON.parse(w.text(row("m-h-4a").properties.百鍊塔)), { ma: [1, 44] });
  assert.deepEqual(JSON.parse(w.text(row("c-h-4a").properties.百鍊塔)), { ch: [CH_FL[0]].concat(Array(CH_FL[0] - 1).fill(0), [50]) });
  // 社會題本：題池空 → 不收
  const r = pushTo(w, s, "s-k-4a", [["t", "so", 1, 5, Array(10).fill("A"), 30, 0, Array.from({ length: 10 }, (_, i) => "SO4-000" + i)]]);
  assert.equal(r.ok, true); assert.equal(r.tw.so, undefined);
  // 班網掛了、快取也沒有 → 吃掉 seq 不算
  const w2 = makeWorld({ start: "2026-11-25T02:00:00Z" });
  const s2 = session(w2, 5); s2.pull();
  w2.post({ action: "so_pull", token: s2.token, book: "c-h-4a" });
  w2.hooks.siteDown = true;
  const r2 = w2.post({ action: "so_push", token: s2.token, book: "c-h-4a", dev: "devC0001", seq0: 1, ev: [chEv(CH_FL[0], 33, 10)] });
  assert.equal(r2.ok, true, JSON.stringify(r2).slice(0, 200));
  assert.equal((r2.tw || {}).ch, undefined);
  assert.equal(w2.cell(5, "c-h-4a").ds.devC0001[0], 1, "seq 照樣吃掉");
});
test("v2.29 教師專區：三階並列（國語層名從題本結構取）", () => {
  const w = makeWorld({ start: "2026-11-25T02:00:00Z" });
  const a = session(w, 3); a.pull(); a.push([towerEv(1, 41, 10, 44)]);
  pushTo(w, a, "c-h-4a", [chEv(CH_FL[0], 42, 10, 50)]);
  const r = w.post({ action: "orbit_class", pw: "pw" });
  assert.deepEqual(r.tower.map((t) => t.stair), ["ch", "ma"]);
  assert.equal(r.tower[0].names.length, 24);
  assert.equal(r.tower[0].at[CH_FL[0]], 1);
  assert.deepEqual(Object.keys(w.post({ action: "orbit_student", pw: "pw", seat: 3 }).tower).sort(), ["ch", "ma"]);
});

// ───────────── v2.31 校本區：百鍊之塔「校本・成語階」（xb）＋是非題判題（FQ 線 2026-12-20）─────────────
const XB_POOL = towerPool("xb", XB.book, XB.entry.structure), XB_FL = towerFloors("xb", XB_POOL);
function xbEv(floor, seed, ok, sec = 60) {
  const qs = towerFloorBank(XB_POOL, floor, seed);
  return ["t", "xb", floor, seed, qs.map((q, i) => (i < ok ? q.ans : q.ans === "A" ? "B" : "A")), sec, 0, qs.map((q) => q.key)];
}
test("v2.31 校本階：校本格送 xb 收、第 1 層直接開、依序開放；數學格送 xb 不收；落地校本列只寫 {xb}；教師專區四階", () => {
  assert.deepEqual(XB_FL, [1, 2, 3, 4, 5]);
  const w = makeWorld({ start: "2026-12-21T02:00:00Z" });
  const s = session(w, 3); s.pull();
  assert.deepEqual(s.push([xbEv(1, 5, 10)]).tw, {}, "數學題本那一格送 xb：不收");
  let r = pushTo(w, s, "x-sb-4a", [xbEv(2, 6, 10)]);
  assert.deepEqual(r.tw, {}, "第 2 層還沒開放：不收");
  r = pushTo(w, s, "x-sb-4a", [xbEv(1, 7, 9, 41), xbEv(2, 8, 10, 39), xbEv(3, 9, 8, 30)]);
  assert.deepEqual(r.tw.xb, [2, 41, 39], "過第 1 層開第 2 層；第 3 層 8 題沒過不記");
  assert.ok(/"XB4-\d{4}(#\d)?":"[A-D]"/.test(w.cacheMap.get("so:tp:x-sb-4a").v), "題池快取只有 key 與正解");
  w.flush();
  const row = w.rowsOf(DS.prog).find((p) => w.text(p.properties.標題) === "115｜x-sb-4a｜03");
  assert.deepEqual(JSON.parse(w.text(row.properties.百鍊塔)), { xb: [2, 41, 39] });
  const c = w.post({ action: "orbit_class", pw: "pw" });
  const T = c.tower.find((t) => t.stair === "xb");
  assert.equal(T.title, "校本・成語階"); assert.equal(T.names.length, 5); assert.equal(T.at[2], 1);
  assert.deepEqual(w.post({ action: "orbit_student", pw: "pw", seat: 3 }).tower.xb, [2, 41, 39]);
});
test("v2.31 是非題：答案 ○／× 照原本的判題（字串比對）；答錯發掛在錯答上的盲點卡；看圖題照選擇題判", () => {
  const w = makeWorld({ start: "2026-12-21T02:00:00Z" }), c = w.ctx;
  assert.equal(c.soJudge_("○", "○"), true); assert.equal(c.soJudge_("○", "×"), false); assert.equal(c.soJudge_("×", "A"), false);
  const tf = XB.book.questions.filter((q) => q.level === "x-sb-4a-1-1" && q.type === "是非");
  const pic = XB.book.questions.find((q) => q.level === "x-sb-4a-1-1" && q.materialType === "圖片");
  const s = session(w, 4); s.pull();
  const wrong = tf[0].answer === "○" ? "×" : "○";
  const r = pushTo(w, s, "x-sb-4a", [["a", "1-1", 4, tf[0].id, wrong, 0, 9, 1], ["a", "1-1", 4, tf[1].id, tf[1].answer, 0, 9, 2],
    ["a", "1-1", 5, pic.id, pic.answer, 0, 9, 1]]);
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200));
  const cell = w.cell(4, "x-sb-4a");
  assert.equal(cell.rr.L, "xxxsgxx", "第 4 格再挑戰對＝銀；第 5 格看圖第一次對＝金");
  const m = decodeSave(cell.save), bs = tf[0].ob[wrong].slice("x-sb-4a-".length);
  assert.deepEqual(m.cd[bs][0], "d", "錯答掛的盲點：發卡後再挑戰答對＝已克服");
});
test("v2.31 修正：教師專區社會階層名從題本結構帶出來（v2.30 讀 index.json 時丟了 tower 欄，層名是空的）", () => {
  const ent = INDEX.books.find((b) => b.code === "s-k-4a"), keep = ent.structure;
  ent.structure = REAL_INDEX.books.find((b) => b.code === "s-k-4a").structure; // 真社會題本結構（10 關各帶 tower 1–10）
  try {
    const w = makeWorld({ start: "2026-12-21T02:00:00Z" });
    w.store.set("so:tw:3", JSON.stringify({ so: [2, 40] })); // 模擬 3 號玩過社會階第 1 層
    const T = w.post({ action: "orbit_class", pw: "pw" }).tower.find((t) => t.stair === "so");
    assert.equal(T.title, "社會・常識階");
    assert.equal(T.names.length, 10);
    assert.equal(T.names[0], "家鄉在哪裡"); assert.equal(T.names[9], "現代的節日");
    assert.ok(T.names.every((n) => n), "十層都有層名");
  } finally { ent.structure = keep; }
});

// ───────────── ✏️ 學習報告線上加強練習 pr_*（v2.34）─────────────
const PRAC = "43fb1f9d-7e45-81da-98e9-000bb892fb25", EX = "115上-數學-L8-9";
const dayOf = (w) => Math.floor((w.clock.t + 288e5) / 864e5);
const prPull = (w, seat, code = `code${seat}`) => w.post({ action: "pr_pull", seat, code });
const prPush = (w, token, c, x = {}) => w.post({ action: "pr_push", token, ex: EX, n: 54, c, pos: 3, at: w.clock.t, w: [["觀念甲", 55, 60, 5, "還沒解決"], ["觀念乙", 72, 100, 5, "已解決"]], ...x });

test("pr：查詢碼驗證；壞憑證與壞資料擋下；體驗座號不收", () => {
  const w = makeWorld();
  assert.equal(prPull(w, 3, "nope").ok, false); assert.equal(prPull(w, 77).ok, false);
  const r = prPull(w, 3); assert.equal(r.ok, true); assert.deepEqual(r.recs, {});
  assert.equal(prPush(w, "3.1.aaaaaaaa.bbbb", { 0: [1, 1, dayOf(w)] }).relogin, true);
  for (const bad of [{ ex: "x" }, { ex: "115上-數學-L8:9" }, { n: 0 }, { n: 999 }]) assert.equal(prPush(w, r.token, { 0: [1, 1, dayOf(w)] }, bad).ok, false);
  for (const c of [{ 99: [1, 1, dayOf(w)] }, { 0: 1 }, { 0: [1, 1, "x"] }]) assert.equal(prPush(w, r.token, c).ok, false);
  assert.ok(![...w.store.keys()].some((k) => k.startsWith("pr:")), "壞資料不進暫存區");
  const demo = w.login(3, TEST_KEY); assert.equal(prPush(w, demo.token, { 0: [1, 1, dayOf(w)] }).ok, false);
});

test("pr：存檔 → 落地 Notion → 換載具接續；同一人同一卷只有一列；別人讀不到", () => {
  const w = makeWorld(), d = dayOf(w), a = prPull(w, 3);
  assert.equal(prPush(w, a.token, { 0: [1, 1, d], 1: [0, 0, d] }).ok, true);
  assert.deepEqual(prPull(w, 3).recs[EX].c, { 0: [1, 1, d], 1: [0, 0, d] }, "還沒落地，另一台就讀得到");
  assert.deepEqual(prPull(w, 4).recs, {});
  w.flush();
  let rows = w.rowsOf(PRAC); assert.equal(rows.length, 1);
  const p = rows[0].properties;
  assert.equal(w.text(p.標題), `115｜${EX}｜03`); assert.equal(p.學年.select.name, "115"); assert.equal(p.科目.select.name, "數學"); assert.equal(p.學生.relation[0].id, w.stu[3]);
  assert.deepEqual([p.做過格數.number, p.總格數.number, p.真的會格數.number, p.弱點數.number, p.已解決.number], [2, 54, 1, 2, 1]);
  assert.match(w.text(p.弱點狀況), /觀念甲：考卷 55% → 練習 60%（5 格），還沒解決/);
  assert.equal(JSON.parse(w.store.get(`pr:${EX}:3`)).dirty, 0);
  // 暫存區被清掉 → 從 Notion 接續，再存不會多一列、也不會蓋掉舊格
  w.store.delete(`pr:${EX}:3`); w.clock.t += 864e5;
  const b = prPull(w, 3); assert.equal(b.recs[EX].pos, 3); assert.equal(b.recs[EX].c[1][0], 0);
  w.store.delete(`pr:${EX}:3`);
  assert.equal(prPush(w, b.token, { 1: [1, 1, d + 1] }, { pos: 9 }).ok, true);
  w.flush(); rows = w.rowsOf(PRAC); assert.equal(rows.length, 1);
  const s = JSON.parse(w.text(rows[0].properties.存檔)); assert.deepEqual(s.c, { 0: [1, 1, d], 1: [1, 1, d + 1] }); assert.equal(s.pos, 9);
});

test("pr：兩台載具——舊日期的格蓋不掉新的；較舊的一包不改做到第幾題；未來日期壓回今天", () => {
  const w = makeWorld(), d = dayOf(w), a = prPull(w, 3), t = w.clock.t;
  prPush(w, a.token, { 0: [1, 1, d], 5: [1, 1, d + 30] }, { pos: 8, at: t });
  prPush(w, a.token, { 0: [0, 0, d - 1], 2: [1, 1, d] }, { pos: 2, at: t - 5000 });
  const r = prPull(w, 3).recs[EX]; assert.deepEqual(r.c, { 0: [1, 1, d], 2: [1, 1, d], 5: [1, 1, d] }); assert.equal(r.pos, 8);
});

test("pr：落地途中又有新紀錄不會漏；觸發器等落地完才停；暫停與健檢", () => {
  const w = makeWorld(), d = dayOf(w), a = prPull(w, 3);
  prPush(w, a.token, { 0: [1, 1, d] }); assert.equal(w.triggers.length, 1, "有上傳就建觸發器");
  w.hooks.onWrite = () => { w.hooks.onWrite = null; prPush(w, a.token, { 1: [1, 1, d] }); };
  w.flush(); assert.equal(JSON.parse(w.store.get(`pr:${EX}:3`)).dirty, 1);
  assert.equal(w.triggers.length, 1); w.clock.t += 6 * 60e3; w.flush();
  assert.equal(w.rowsOf(PRAC)[0].properties.做過格數.number, 2);
  const h = w.post({ action: "pr_health" }); assert.deepEqual([h.ok, h.db, h.version], [true, true, "2.34"]);
  w.store.set("PR_PAUSED", "1"); assert.equal(prPull(w, 3).paused, true);
});

test("pr：最大的格子仍在屬性單格上限內", () => {
  const w = makeWorld(), d = dayOf(w), a = prPull(w, 3), c = {};
  for (let i = 0; i < 100; i++) c[i] = [1, 1, d];
  assert.equal(prPush(w, a.token, c, { n: 100, w: Array.from({ length: 20 }, () => ["觀".repeat(60), 50, 50, 5, "已訂正，明天再練一次確認"]) }).ok, true);
});
