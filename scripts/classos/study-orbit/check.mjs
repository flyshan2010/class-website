// 自學星圖 P1 內容檢核（規格正本：ClassOS_v3.5_藍圖/SPEC_自學星圖_P1資料模型.md §4 十五條）
// 純函式 checkBundle(bundle)；輸入是已整理好的資料包（各表一列一個物件），不直接讀 Notion。
// CLI：node check.mjs <bundle.json>　→ 有錯誤就 exit 1。
//
// 資料包格式（欄名對照 SPEC §3）：
// {
//   books:      [{ code, subject, status, structure:{islands:[{id,name,levels:[{code,name,exam,slots:[7]}]}]} }],
//   kps:        [{ code, name, subject, book, level, reviewCard /*觀念複習卡卡名或空*/, status }],
//   blindspots: [{ code, name, kp, level, fix, ex, chk, status }],
//   stories:    [{ level, book, title, body, status }],
//   questions:  [{ id, type /*選擇｜配合｜是非*/, level, slot, span, mother, kp, blindspots:[盲點代碼],
//                  optionBlindspots /*「選項盲點」原文*/, options:[A,B,C,D], answer, left:[], right:[],
//                  hint1, hint2, explanation, group, material, materialType, status }],
//   reviewCards:[{ name, subject, status }],
// }

import { encodeSave, islandCore, towerPool, TOWER_TW, TOWER_POOL_MIN, TOWER_POOL_FULL } from "./rules.mjs";

export const SAVE_LIMIT_BYTES = 8 * 1024; // §4 第 12 條：存檔最壞情況 ≤8KB
const SLOT_NORMAL = ["基礎", "基礎", "基礎", "進階", "進階", "應用", "應用"];
const SLOT_MATCH = ["基礎", "基礎", "基礎", "基礎", "進階", "應用", "應用"];

// 科目字母：c 國語、m 數學、s 社會、n 自然、e 英語、x 校本（FQ 線 2026-12-20：第 6 區「校園學苑」，例 x-sb-4a）
const RE_BOOK = /^[cmsnex]-[a-z0-9]+-[a-z0-9]+$/;
export const TF = ["○", "×"]; // 是非題的兩個答案（照學校測驗卷）
// 看圖題：素材類型＝圖片，共用素材只放檔名；圖放公開教材庫 lessons/study-orbit/<題本代碼>/<檔名>（前台 IMG_BASE）
export const RE_IMG = /^[A-Za-z0-9][A-Za-z0-9_-]{0,60}\.(webp|jpg|jpeg|png)$/;
const RE_QID = /^[A-Z]{2}\d-\d{4}$/;
const levelRe = (book) => new RegExp(`^${book.replace(/[-]/g, "\\-")}-(\\d+|T[1-4]|R[12])-\\d+$`);
const len = (s) => [...String(s ?? "")].length; // 中文以字計
const blank = (s) => String(s ?? "").trim() === "";
const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

/** 第 15 條：圖表素材 JSON（格式正本 SPEC §3.6.1）。回傳問題清單，空陣列＝合格 */
const CHART_KEYS = {
  table: ["k", "title", "head", "rows"],
  bar: ["k", "title", "unit", "cat", "labels", "series", "min", "max", "step", "lab", "dir", "stack"],
  line: ["k", "title", "unit", "cat", "labels", "series", "min", "max", "step", "lab"],
};
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const oneDecimal = (v) => isNum(v) && Math.abs(v * 10 - Math.round(v * 10)) < 1e-9;
const isStr = (v) => typeof v === "string" && v.trim() !== "";
export function chartProblems(text) {
  const P = [];
  const raw = String(text ?? "");
  if (/[\r\n]/.test(raw)) P.push("要寫成一行（不換行）");
  if (raw.length > 1500) P.push(`超過 1500 字元（${raw.length}）`);
  let d;
  try { d = JSON.parse(raw); } catch (e) { return [...P, "不是合法的 JSON"]; }
  if (!d || typeof d !== "object" || Array.isArray(d)) return [...P, "要是一個 {…} 物件"];
  const keys = CHART_KEYS[d.k];
  if (!keys) return [...P, `k 要是 table／bar／line（現在是 ${JSON.stringify(d.k)}）`];
  for (const x of Object.keys(d)) if (!keys.includes(x)) P.push(`${d.k} 不認得的欄位「${x}」`);
  if (!isStr(d.title) || len(d.title) > 24) P.push("title 要 1–24 字");
  if (d.k === "table") {
    const R = d.rows;
    if (!Array.isArray(R) || R.length < 1 || R.length > 8 || !R.every(Array.isArray)) return [...P, "rows 要 1–8 列，每列是陣列"];
    const w = R[0].length;
    if (w < 1 || w > 8 || R.some((r) => r.length !== w)) P.push("rows 每列格數要相同，1–8 欄");
    if (R.flat().some((c) => !(isNum(c) || typeof c === "string"))) P.push("格子只能是字串或數字");
    if (d.head !== undefined && (!Array.isArray(d.head) || d.head.length !== w || d.head.some((h) => !isStr(h)))) P.push("head 要和每列同長、不可空");
    return P;
  }
  // bar／line
  if (!isStr(d.unit)) P.push("unit（數量軸單位）不可空");
  if (d.cat !== undefined && !isStr(d.cat)) P.push("cat 有寫就不可空");
  const L = d.labels;
  if (!Array.isArray(L) || L.length < 2 || L.length > 12 || L.some((l) => !isStr(l)) || new Set(L).size !== L.length)
    return [...P, "labels 要 2–12 個、不可空、不重複"];
  const S = d.series;
  if (!Array.isArray(S) || S.length < 1 || S.length > 3) return [...P, "series 要 1–3 組"];
  for (const se of S) {
    if (!se || typeof se !== "object" || Object.keys(se).some((x) => x !== "name" && x !== "vals")) { P.push("series 每組只能有 name、vals"); continue; }
    if (!Array.isArray(se.vals) || se.vals.length !== L.length) P.push(`series「${se.name}」的 vals 個數要等於 labels（${L.length}）`);
    else if (se.vals.some((v) => v !== null && !oneDecimal(v))) P.push(`series「${se.name}」的數值要是數字（最多一位小數）或 null`);
  }
  if (S.length === 1 && S[0].name !== "") P.push("只有一組資料時 name 要填空字串");
  if (S.length > 1 && (S.some((se) => !isStr(se.name)) || new Set(S.map((se) => se.name)).size !== S.length)) P.push("兩組以上時 name 不可空、不重複");
  if (P.length) return P;
  const min = d.min ?? 0, { max, step } = d, lab = d.lab ?? 1;
  if (!isNum(min) || min < 0) P.push("min 要是 ≥0 的數字");
  if (!isNum(max) || !(max > min)) P.push("max 要大於 min");
  if (!isNum(step) || step <= 0) P.push("step 要大於 0");
  if (!Number.isInteger(lab) || lab < 1) P.push("lab 要是正整數");
  if (P.length) return P;
  const ticks = (max - min) / step;
  if (Math.abs(ticks - Math.round(ticks)) > 1e-9 || Math.round(ticks) < 2 || Math.round(ticks) > 20) P.push(`(max−min)/step 要是 2–20 的整數（現在是 ${ticks}）`);
  if (d.dir !== undefined && d.dir !== "v" && d.dir !== "h") P.push("dir 只能是 v 或 h");
  if (d.stack !== undefined && typeof d.stack !== "boolean") P.push("stack 只能是 true／false");
  const stack = d.stack === true;
  if (stack && S.length < 2) P.push("堆疊長條圖要兩組以上");
  const vals = S.flatMap((se) => se.vals);
  const nulls = vals.filter((v) => v === null).length;
  if (nulls > 1) P.push("一張圖最多一個 null（還沒畫）");
  if (stack && nulls) P.push("堆疊長條圖不能用 null");
  const nums = vals.filter((v) => v !== null);
  const tops = stack ? L.map((_, i) => S.reduce((a, se) => a + (se.vals[i] ?? 0), 0)) : nums;
  if (tops.some((v) => v > max + 1e-9) || nums.some((v) => v < min)) P.push(`有數值超出 ${min}～${max}${stack ? "（堆疊看各組相加）" : ""}`);
  if (min > 0 && nums.some((v) => !(v > min))) P.push(`有省略符號（min=${min}）時，每個數值都要大於 min`);
  return P;
}

/** 是非題答案寫法統一：○〇O 都當 ○、×Xx✕ 都當 ×（老師在 Notion 打哪一種都行）；其他原樣回 */
export function tfNorm(s) {
  const t = String(s ?? "").trim();
  if (/^[○〇OoＯｏ◯]$/.test(t)) return "○";
  if (/^[×XxＸｘ✕✗╳]$/.test(t)) return "×";
  return t;
}

/** 解析「選項盲點」：一行 `A=代碼`、`1=代碼`（配合題）或 `○=代碼`／`×=代碼`（是非題） */
export function parseOptionBlindspots(text) {
  const map = new Map();
  const bad = [];
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    let line = raw.trim();
    if (!line) continue;
    const eq = line.indexOf("=");
    if (eq > 0) line = tfNorm(line.slice(0, eq)) + line.slice(eq);
    const m = /^([A-D]|\d+|○|×)=(\S+)$/.exec(line);
    if (!m || map.has(m[1])) bad.push(line);
    else map.set(m[1], m[2]);
  }
  return { map, bad };
}

/** 存檔最壞情況的位元組數（P2 SPEC §4 第 2 版；鍵省略題本代碼）
 *  最壞＝每關都有紀錄與故事卡、每個盲點都在「已克服」（帶日期，比「確認通過」長）、答到一半的關卡塞滿 */
export function worstSaveBytes(bookCode, levelCodes, blindspotCodes) {
  const short = (c) => c.slice(bookCode.length + 1);
  const lv = {}, cd = {};
  for (const c of levelCodes) lv[short(c)] = [3, 1, 999];
  for (const c of blindspotCodes) if (/-B([1-9]|[12]\d|3[0-5])$/.test(c)) cd[short(c)] = ["d", "2026-11-20"]; // 超過 B35 已由第 11 條報錯
  const longest = levelCodes.map(short).sort((a, b) => b.length - a.length)[0] ?? "";
  const save = {
    lv, cd, ok: [], sc: levelCodes.map(short),
    mid: { k: longest, i: 7, res: "sssssss", q: Array(7).fill("MA4-0000"), t: 1763380000000 },
  };
  return Buffer.byteLength(encodeSave(save), "utf8");
}

export function checkBundle(bundle) {
  const B = { books: [], kps: [], blindspots: [], stories: [], questions: [], reviewCards: [], ...bundle };
  const errs = new Map(); // 去重
  const err = (rule, msg, level = null) => errs.set(`${rule}|${msg}`, { rule, msg, level });

  const kpBy = new Map(B.kps.map((k) => [k.code, k]));
  const bsBy = new Map(B.blindspots.map((b) => [b.code, b]));
  const storyBy = new Map();
  for (const s of B.stories) {
    if (storyBy.has(s.level)) err(10, `${s.level} 有兩張以上故事卡`);
    storyBy.set(s.level, s);
  }

  // 關卡清單（來自題本結構）
  const levels = new Map(); // code → {book, slots}
  for (const book of B.books) {
    if (!RE_BOOK.test(book.code ?? "")) err(11, `題本代碼格式不符：${book.code}`);
    const lre = levelRe(book.code ?? "");
    for (const isl of book.structure?.islands ?? []) {
      for (const lv of isl.levels ?? []) {
        if (!lre.test(lv.code ?? "")) err(11, `關卡代碼格式不符：${lv.code}`);
        if (levels.has(lv.code)) err(11, `關卡代碼重複：${lv.code}`);
        levels.set(lv.code, { book: book.code, slots: lv.slots ?? [] });
        if ((lv.slots ?? []).length !== 7) err(1, `${lv.code} 結構不是 7 格`);
      }
    }
  }

  // 第 11 條：其餘代碼格式
  for (const k of B.kps) {
    if (!new RegExp(`^${k.level}-K\\d+$`).test(k.code ?? "")) err(11, `重點代碼格式不符或和關卡代碼不一致：${k.code}`, k.level);
    if (!levels.has(k.level)) err(11, `重點 ${k.code} 的關卡 ${k.level} 不在任何題本結構`, k.level);
  }
  for (const b of B.blindspots) {
    if (!new RegExp(`^${b.level}-B\\d+$`).test(b.code ?? "")) err(11, `盲點代碼格式不符或和關卡代碼不一致：${b.code}`, b.level);
    else if (Number(/-B(\d+)$/.exec(b.code)[1]) > 35) err(11, `盲點序號超過 B35（存檔第 2 版一關最多 35 個盲點）：${b.code}`, b.level);
  }
  const seenQ = new Set();
  for (const q of B.questions) {
    if (!RE_QID.test(q.id ?? "")) err(11, `題目ID 格式不符：${q.id}`, q.level);
    if (seenQ.has(q.id)) err(11, `題目ID 重複：${q.id}`, q.level);
    seenQ.add(q.id);
    if (q.group && !new RegExp(`^${q.level}-G\\d+$`).test(q.group)) err(11, `題組代號格式不符：${q.group}`, q.level);
    if (!levels.has(q.level)) err(1, `${q.id} 的關卡 ${q.level} 不在任何題本結構`, q.level);
  }

  // 依關卡分組
  const qByLevel = new Map();
  for (const q of B.questions) {
    if (!qByLevel.has(q.level)) qByLevel.set(q.level, []);
    qByLevel.get(q.level).push(q);
  }
  const qBy = new Map(B.questions.map((q) => [q.id, q]));

  for (const [code, lv] of levels) {
    const qs = qByLevel.get(code) ?? [];
    const hasMatch = qs.some((q) => q.type === "配合");
    const want = hasMatch ? SLOT_MATCH : SLOT_NORMAL;
    if (lv.slots.length === 7 && lv.slots.join() !== want.join())
      err(1, `${code} 的 slots 應為 ${want.join("、")}`, code);

    // 第 1 條：每格至少兩「組」；第 2 條：同格恰一題母題、其餘指向它，知識點、題型、占格相同（P3 §13.4 放寬）
    const units = new Map(); // slot → Set(unitKey)
    const atSlot = new Map(); // slot → [q]
    // 單格題組（整組小題都在同一格，例：校本成語島第 7 格「延伸閱讀」一關一篇）：同格輪流出，每一小題各算一組
    const gSlots = new Map();
    for (const q of qs) if (q.group) (gSlots.get(q.group) ?? gSlots.set(q.group, new Set()).get(q.group)).add(Number(q.slot));
    const oneSlot = (g) => gSlots.get(g)?.size === 1;
    for (const q of qs) {
      const span = Number(q.span) || 1;
      if (q.type === "配合" ? span !== (q.left ?? []).length : span !== 1) err(8, `${q.id} 占格與題型不符`, code);
      for (let s = Number(q.slot); s < Number(q.slot) + span; s++) {
        if (!(s >= 1 && s <= 7)) { err(1, `${q.id} 的格超出 1–7`, code); continue; }
        if (!units.has(s)) { units.set(s, new Set()); atSlot.set(s, []); }
        units.get(s).add(q.group && !oneSlot(q.group) ? q.group : q.id);
        atSlot.get(s).push(q);
      }
    }
    for (let s = 1; s <= 7; s++) {
      const n = units.get(s)?.size ?? 0;
      if (n < 2) err(1, `${code} 第 ${s} 格有 ${n} 組題（應至少 2）`, code);
      const at = atSlot.get(s) ?? [];
      if (at.length < 2) continue;
      const ids = at.map((q) => q.id).join("、");
      const roots = at.filter((q) => blank(q.mother));
      if (roots.length !== 1 || at.some((q) => !blank(q.mother) && q.mother !== roots[0].id))
        err(2, `${code} 第 ${s} 格：應恰一題母題留空、其餘都指向它（${ids}）`, code);
      if (new Set(at.map((q) => q.kp)).size !== 1) err(2, `${code} 第 ${s} 格題目知識點不同（${ids}）`, code);
      if (new Set(at.map((q) => `${q.type}/${Number(q.span) || 1}/${q.slot}`)).size !== 1) err(2, `${code} 第 ${s} 格題型或占格不同（${ids}）`, code);
      // 盲點：每題的盲點要是「該格母題用的盲點」或「屬於該格知識點的盲點」（§13.3：優先用該格既有盲點，沒有才新增該知識點的）
      const rootBs = new Set(roots[0]?.blindspots ?? []);
      for (const q of at) for (const c of q.blindspots ?? []) {
        const bs = bsBy.get(c);
        if (bs && !rootBs.has(c) && bs.kp !== q.kp) err(2, `${code} 第 ${s} 格 ${q.id} 的盲點 ${c} 不是母題用過的、也不屬於該格知識點 ${q.kp}`, code);
      }
    }

    // 第 9 條：題組
    const groups = new Map();
    for (const q of qs) if (q.group) {
      if (!groups.has(q.group)) groups.set(q.group, []);
      groups.get(q.group).push(q);
    }
    const positions = new Set();
    for (const [g, sub] of groups) {
      const lo = sub[0].materialType === "圖表" ? 2 : 3; // 圖表題組 2–4、文章題組 3–4（老師 2026-11-19）
      const hi = oneSlot(g) ? 5 : 4; // 單格題組 3–5 題（FQ 線範本 v3：同一篇文章 3–5 題輪流出）
      if (sub.length < lo || sub.length > hi) err(9, `題組 ${g} 有 ${sub.length} 小題（應 ${lo}–${hi}）`, code);
      if (new Set(sub.map((q) => q.material ?? "")).size !== 1) err(9, `題組 ${g} 的共用素材不是逐字相同`, code);
      if (sub[0].materialType === "文章" && len(sub[0].material) > 300) err(9, `題組 ${g} 文章超過 300 字`, code);
      positions.add(sub.map((q) => q.slot).sort().join(","));
    }
    if (positions.size > 1) err(9, `${code} 有一組以上題組`, code);

    // 第 10 條：故事卡
    const st = storyBy.get(code);
    if (!st) err(10, `${code} 沒有故事卡`, code);
    else if (len(st.body) < 40 || len(st.body) > 60) err(10, `${code} 故事卡內文 ${len(st.body)} 字（應 40–60）`, code);
  }

  // 逐題：第 3、4、5、7、8 條
  for (const q of B.questions) {
    const qerr = (r, m) => err(r, m, q.level);
    const { map, bad } = parseOptionBlindspots(q.optionBlindspots);
    for (const line of bad) qerr(4, `${q.id} 選項盲點有無法解析或重複的行：${line}`);
    let wrongKeys = [];
    if (q.type === "選擇") {
      const opts = q.options ?? [];
      if (opts.length !== 4 || opts.some(blank) || new Set(opts.map((o) => o.trim())).size !== 4)
        qerr(3, `${q.id} 選項不是四個互不相同的文字`);
      if (!/^[A-D]$/.test(q.answer ?? "")) qerr(3, `${q.id} 正確答案不是 A–D`);
      wrongKeys = ["A", "B", "C", "D"].filter((k) => k !== q.answer);
      if (map.has(q.answer)) qerr(4, `${q.id} 正確選項 ${q.answer} 不能出現在選項盲點`);
    } else if (q.type === "配合") {
      const L = q.left ?? [], R = q.right ?? [];
      // 右欄＝左欄數，或多 1 個干擾選項（FQ 線範本 v3：3 句配 4 個成語，像測驗卷的代號框）
      if (R.length !== L.length && R.length !== L.length + 1) qerr(8, `${q.id} 右欄要和左欄一樣多，或多 1 個（左 ${L.length}、右 ${R.length}）`);
      if (new Set(L).size !== L.length || new Set(R).size !== R.length) qerr(8, `${q.id} 配合題項目重複`);
      if (L.length !== Number(q.span)) qerr(8, `${q.id} 對數 ${L.length} ≠ 占格 ${q.span}`);
      const pairs = {};
      String(q.answer ?? "").toUpperCase().replace(/\s/g, "").split(",").forEach((x) => { if (x) pairs[x.slice(0, -1)] = x.slice(-1); });
      const letters = "ABCD".slice(0, R.length).split(""), vals = Object.values(pairs);
      if (Object.keys(pairs).sort().join() !== L.map((_, i) => String(i + 1)).sort().join() || vals.some((v) => !letters.includes(v)) || new Set(vals).size !== vals.length)
        qerr(3, `${q.id} 配合題正確答案要每一句配一個不重複的右欄字母（例 1C,2D,3A）`);
      wrongKeys = L.map((_, i) => String(i + 1)); // 每一對配錯都要掛盲點
    } else if (q.type === "是非") {
      // 是非題（FQ 線範本 v3）：答案 ○／×，答錯的那一個要掛盲點；沒有選項、不進百鍊塔
      if (!TF.includes(q.answer)) qerr(3, `${q.id} 是非題正確答案要是 ○ 或 ×`);
      else wrongKeys = TF.filter((k) => k !== q.answer);
      if (map.has(q.answer)) qerr(4, `${q.id} 正確答案 ${q.answer} 不能出現在選項盲點`);
      if (Number(q.span || 1) !== 1) qerr(8, `${q.id} 是非題只能占 1 格`);
    } else {
      qerr(3, `${q.id} 題型「${q.type}」不是自學星圖用的選擇、配合或是非`);
    }
    for (const k of wrongKeys) if (!map.has(k)) qerr(4, `${q.id} 錯誤選項 ${k} 沒有掛盲點`);
    for (const [k, c] of map) {
      if ((q.type === "選擇" || q.type === "是非") && !wrongKeys.includes(k)) {
        if (q.type === "是非" && !TF.includes(k)) qerr(4, `${q.id} 是非題選項盲點只能寫 ○= 或 ×=`);
        continue; // 正確選項已在上面報
      }
      if (q.type === "配合" && !wrongKeys.includes(k)) qerr(4, `${q.id} 選項盲點的 ${k} 不是配合題的項目`);
      const bs = bsBy.get(c);
      if (!bs) qerr(4, `${q.id} 選項 ${k} 的盲點 ${c} 不存在`);
      else if (bs.level !== q.level) qerr(4, `${q.id} 選項 ${k} 的盲點 ${c} 不屬於 ${q.level}`);
    }
    if (!sameSet(new Set(map.values()), new Set(q.blindspots ?? [])))
      qerr(5, `${q.id} 盲點關聯和選項盲點列出的代碼不一致`);
    if (blank(q.hint1) || blank(q.hint2)) qerr(7, `${q.id} 提示1 或提示2 是空的`);
    if (blank(q.explanation)) qerr(7, `${q.id} 解析是空的`);
    if (!blank(q.mother) && !qBy.has(q.mother)) qerr(2, `${q.id} 的母題 ${q.mother} 不存在`);
    // 第 15 條：素材（圖表單題沒有題組也可以有圖；文章只能在題組）
    const mt = q.materialType ?? "";
    if (blank(q.material) !== blank(mt)) qerr(15, `${q.id} 共用素材和素材類型要同時有或同時空`);
    else if (mt && mt !== "文章" && mt !== "圖表" && mt !== "圖片") qerr(15, `${q.id} 素材類型「${mt}」不是文章、圖表或圖片`);
    else if (mt === "文章" && blank(q.group)) qerr(15, `${q.id} 文章素材只能放在題組`);
    else if (mt === "圖片") { // 看圖題：只有選擇題、不放題組；共用素材＝圖檔檔名
      if (!RE_IMG.test(String(q.material).trim())) qerr(15, `${q.id} 圖片素材要只寫檔名（英數、底線、連字號，副檔名 webp／jpg／png），例 sb_paoding.webp`);
      if (q.type !== "選擇") qerr(15, `${q.id} 圖片素材只能用在選擇題（看圖題）`);
      if (!blank(q.group)) qerr(15, `${q.id} 看圖題不放題組`);
    }
    else if (mt === "圖表") for (const p of chartProblems(q.material)) qerr(15, `${q.id} 圖表素材：${p}`);
    // 第 16 條：塔題類（P3 §13.4）：只能是表內五個、只有國語題能填；進塔的配合題右欄四項不重複
    if (!blank(q.tw)) {
      if (!(q.tw in TOWER_TW)) qerr(16, `${q.id} 塔題類「${q.tw}」不是字音／字義／字形／詞義／情境`);
      if (!String(q.level ?? "").startsWith("c-")) qerr(16, `${q.id} 不是國語題，不能填塔題類`);
      if (q.type === "配合" && ((q.right ?? []).length !== 4 || new Set(q.right).size !== 4)) qerr(16, `${q.id} 進塔的配合題右欄要四項不重複`);
    }
  }

  // 第 6 條：盲點
  for (const b of B.blindspots) {
    if (!kpBy.has(b.kp)) err(6, `盲點 ${b.code} 沒有知識點或知識點不存在`, b.level);
    if (blank(b.fix) || blank(b.ex) || blank(b.chk)) err(6, `盲點 ${b.code} 秘笈卡三段有空的`, b.level);
  }

  // 第 12 條：存檔最壞情況
  const saveSize = {};
  for (const book of B.books) {
    const lvCodes = [...levels].filter(([, v]) => v.book === book.code).map(([c]) => c);
    const bsCodes = B.blindspots.filter((b) => lvCodes.includes(b.level)).map((b) => b.code);
    // P3 §3.4：虛擬島心 <島>-0 也會有一筆關卡紀錄，算進最壞情況
    const cores = (book.structure?.islands ?? []).map((isl) => islandCore(isl)).filter((c) => c.virtual).map((c) => c.key);
    saveSize[book.code] = worstSaveBytes(book.code, [...lvCodes, ...cores], bsCodes);
    if (saveSize[book.code] > SAVE_LIMIT_BYTES)
      err(12, `題本 ${book.code} 存檔最壞情況 ${saveSize[book.code]} bytes，超過 ${SAVE_LIMIT_BYTES}`);
  }

  // 第 14 條：觀念複習卡關聯（連不到只列清單，科目不同才算錯）
  const cardBy = new Map(B.reviewCards.map((c) => [c.name, c]));
  const noReviewCard = [];
  for (const k of B.kps) {
    if (blank(k.reviewCard)) { noReviewCard.push(k.code); continue; }
    const c = cardBy.get(k.reviewCard);
    if (!c) err(14, `知識點 ${k.code} 連到的觀念複習卡「${k.reviewCard}」不存在`);
    else if (c.subject !== k.subject) err(14, `知識點 ${k.code} 連到的觀念複習卡科目不同（${c.subject}）`);
  }

  // 第 13 條：上線門檻（fail-closed），結果只決定輸出，不算錯誤
  const publishable = {};
  for (const [code] of levels) {
    const qs = qByLevel.get(code) ?? [];
    const used = new Set(qs.flatMap((q) => q.blindspots ?? []));
    const st = storyBy.get(code);
    const errInLevel = [...errs.values()].some((e) => e.level === code);
    publishable[code] =
      !errInLevel &&
      qs.length > 0 && (units14(qs) >= 14) &&
      qs.every((q) => q.status === "可用") &&
      [...used].every((c) => bsBy.get(c)?.status === "可用") &&
      st?.status === "可用";
  }

  // 塔題池（P3 §13.4）：每本報一次各層題池數（只警告、不擋）：<10＝不開、10–19＝未滿 20
  const towerPools = {}, towerWarn = [];
  for (const book of B.books) {
    const stair = { 國語: "ch", 社會: "so", 校本: "xb" }[book.subject];
    if (!stair) continue;
    const mine = B.questions.filter((q) => String(q.level ?? "").startsWith(`${book.code}-`) && q.status !== "停用");
    const pool = towerPool(stair, { questions: mine }, book.structure) || {};
    towerPools[book.code] = Object.fromEntries(Object.keys(pool).map((f) => [f, pool[f].length]));
    for (const [f, n] of Object.entries(towerPools[book.code]))
      if (n < TOWER_POOL_FULL) towerWarn.push(`${book.code} 塔第 ${f} 層題池 ${n} 題（${n < TOWER_POOL_MIN ? "不到 10，不開" : "未滿 20"}）`);
  }

  return { errors: [...errs.values()].sort((a, b) => a.rule - b.rule), publishable, noReviewCard, saveSize, towerPools, towerWarn };
}

/** 一關的「題數」：配合題一對算一題（§四之一），至少 14＝7 格 × 2（P3 §13.4 起每格可以多於 2 題） */
function units14(qs) {
  return qs.reduce((n, q) => n + (Number(q.span) || 1), 0);
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const { readFileSync } = await import("node:fs");
  const r = checkBundle(JSON.parse(readFileSync(process.argv[2], "utf8")));
  for (const e of r.errors) console.log(`✗ 第 ${e.rule} 條｜${e.msg}`);
  console.log(`錯誤 ${r.errors.length} 筆`);
  console.log(`可上線關卡：${Object.entries(r.publishable).filter(([, v]) => v).map(([k]) => k).join("、") || "（無）"}`);
  console.log(`存檔最壞情況：${JSON.stringify(r.saveSize)}`);
  if (r.noReviewCard.length) console.log(`沒有對應觀念卡（交老師）：${r.noReviewCard.join("、")}`);
  for (const w of r.towerWarn) console.log(`⚠️ ${w}`);
  process.exit(r.errors.length ? 1 : 0);
}
