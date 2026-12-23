/**
 * f21｜每日課程進度：依 Notion 現行進度文字，重新掛上「◯◯單元」relation
 * ───────────────────────────────────────────────────────────────
 * 背景：f20 是一次性遷移（xlsx → Notion，只建列不改列），來源是 data/daily-plan.json。
 *       進度正本改到 Notion 之後，老師手動調課／重排複習輪次，relation 就會指到舊單元
 *       （例：複習週三輪都指著第 1 輪的 R1-1），而新產出的 R1-2／R1-3 反而沒掛上。
 *       本腳本改為「讀 Notion 的進度文字 → 解析課次代碼 → 覆寫 relation」，可重複執行。
 *
 * 與 f20 的差異：f20 建列（跳過已存在），f21 只改既有列的 relation，不動任何進度文字。
 * 解析規則與 cockpit.js／f20 同源，複習卷（R 卷）多了「輪次 → R1-n」的對應：
 *   國語「（第N階段…）」→ `國R{期中1／期末2}-N`
 *   數學／社會 句尾「(N)」→ `數R?-N`／`社R?-N`
 *   進度文字的輪次已與代碼對齊（f22，2026-08-29），**寫幾就是第幾輪，沒有偏移量**。
 *   期中／期末以第一次定期評量日為界；R2 卷教材尚未產出，會標「教材未建」並清空 relation。
 * 教材未建的課次清空 relation，報表標「⚠️ 教材未建」。
 * 同日同科兩節（進度欄多行）逐行解析，relation 依行序寫成陣列、整個陣列相同才算已正確；
 * 多行裡任一行解析不出或教材未建 → 整格不寫，標「需人工」（relation 無法留空位，寫了會錯位）。
 *
 * 用法：GitHub Actions → ClassOS Phase F 工具 → task=f21-relink-daily-plan
 *       mode=dry-run（預設，只列不寫）／execute（實際覆寫 relation）
 *
 * ⚠️ 本 repo 為 PUBLIC，Actions log 公開可讀 —— 只印日期／科目／課次代碼，不印進度文字。
 */
import { queryAll, updatePage, isExecute, DS, forEachThrottled } from "./lib/notion.mjs";

const SUBJECTS = ["國語", "數學", "社會"];
/* 各學期第一次定期評量最後一天；之後的複習屬期末（R2）。新學期開學前補一筆，沒登記的學期會停下來。
   課次四上、四下同號（都有國L1-1），所以代碼對照、週次分組都要帶年段（2026-12-24，GC 線）。 */
const MIDTERM_ENDS = { "四上": "2026-11-06", "四下": "2027-04-16" };
const termOfDate = iso => { const m = Number(iso.slice(5, 7)); return m >= 2 && m < 8 ? "四下" : "四上"; };
const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const cnNum = s => (/^\d+$/.test(s) ? Number(s)
  : s.length === 1 ? CN[s] || 0
  : s[0] === "十" ? 10 + (CN[s[1]] || 0)
  : (CN[s[0]] || 0) * 10 + (CN[s[2]] || 0));

// 單元標題 → 課次代碼（與 cockpit.js／f20 同一條正則，改了要三邊一起改）
const CODE_RE = /(?:^|\s)((?:國|數|社|自|英|健康|藝|綜)[A-Za-z]*\d+(?:-\d+)*[A-Za-z]?|SEL\d+(?:-\d+)*)(?=\s|$)/;

const text = (page, name) => (page.properties?.[name]?.rich_text ?? []).map(t => t.plain_text).join("");
const title = (page, name) => (page.properties?.[name]?.title ?? []).map(t => t.plain_text).join("");
const relIds = (page, name) => (page.properties?.[name]?.relation ?? []).map(r => r.id);

/** 進度文字 → 課次代碼。sure=false 代表靠順序或關鍵字推測，報表會標「❓ 推測」。 */
function guessCode(subject, t, date, weekTexts, pos, hasCode) {
  if (!t) return { code: "", sure: true };
  const term = date <= MIDTERM_ENDS[termOfDate(date)] ? 1 : 2;      // 1＝期中卷、2＝期末卷

  if (subject === "國語") {
    const c = /第([一二三四五六七八九十]+)課/.exec(t);
    const d = /週([一二三四五])[：:]/.exec(t);
    // 「週五」是課後評量與驗收，教材沿用第四節（綜合整理內含評量卷）
    if (c && d) return { code: `國L${cnNum(c[1])}-${{ 一: 1, 二: 2, 三: 3, 四: 4, 五: 4 }[d[1]]}`, sure: true };
    if (c) {
      // 沒寫「週N：」時，用該課在本週已出現過幾次推第幾節（第 5 筆以上沿用第四節）
      const n = weekTexts.slice(0, pos)
        .filter(x => (/第([一二三四五六七八九十]+)課/.exec(x) || [])[1] === c[1]).length;
      return { code: `國L${cnNum(c[1])}-${Math.min(n + 1, 4)}`, sure: false };
    }
    const stage = /第(\d)階段/.exec(t);
    if (stage) return { code: `國R${term}-${Number(stage[1])}`, sure: true };
    return { code: "", sure: true };          // 認不出輪次就不猜
  }

  if (subject === "數學") {
    /* 小節代碼只看括號外：括號內是頁碼／數練編號（「數練 5-4」≠ 課本 5-4，課本第五單元只到 5-3），
       10/12、12/18 曾因此掛錯（2026-09-14）。 */
    const m = /(?:^|[\s—－-])(\d+)-(\d+)([a-z]?)/.exec(t.replace(/[（(][^）)]*[）)]/g, ""));
    if (m) {
      const base = `數L${Number(m[1])}-${Number(m[2])}`;
      // 進度文字直接寫了 a／b（6-2b、8-3b）就照寫的掛，不再一律推成 a（2026-09-14 11/12、11/30 掛錯）
      if (m[3] && hasCode(`${base}${m[3]}`)) return { code: `${base}${m[3]}`, sure: true };
      if (hasCode(base)) return { code: base, sure: true };
      if (hasCode(`${base}a`)) return { code: `${base}a`, sure: false };   // 6-2 拆成 2a／2b
      return { code: base, sure: true };
    }
    const round = /[（(](\d)[）)]\s*$/.exec(t);
    if (round) return { code: `數R${term}-${Number(round[1])}`, sure: true };
    if (/習作範圍總驗收與訂正/.test(t)) return { code: `數R${term}-1`, sure: true };   // 還沒補 (1) 的舊寫法
    // 「第1-5單元 綜合與應用（N）」是總驗收前一兩天的習作綜合題，沒有獨立教材，歸第 1 輪總複習（2026-09-14 老師要求補掛）
    if (/綜合與應用/.test(t)) return { code: `數R${term}-1`, sure: true };
    const u = /第([一二三四五六七八九十]+)單元/.exec(t);
    if (u) {                                   // 練習園地／重點複習訂正 → 該單元最後一小節
      const n = cnNum(u[1]);
      const last = hasCode.codes.filter(k => k.startsWith(`數L${n}-`)).sort().pop();
      return { code: last || "", sure: false };
    }
    return { code: "", sure: true };
  }

  if (subject === "社會") {
    const m = /^\s*(\d+)-(\d+)/.exec(t);
    if (m) return { code: `社${Number(m[1])}-${Number(m[2])}`, sure: true };
    const round = /[（(](\d)[）)]\s*$/.exec(t);
    if (round) return { code: `社R${term}-${Number(round[1])}`, sure: true };
    if (/單元[一二三四]{1,2}.*總複習|期[中末]社會總複習/.test(t)) return { code: `社R${term}-1`, sure: true };
    return { code: "", sure: true };
  }
  return { code: "", sure: true };
}

// ── 教學單元：代碼 → pageId ──
const unitPages = await queryAll(DS.lessons);
const byCode = new Map();              // `${年段}|${代碼}` → pageId
for (const p of unitPages) {
  const code = (CODE_RE.exec(title(p, "單元")) || [])[1];
  const key = `${p.properties?.["年段"]?.select?.name ?? ""}|${code}`;
  if (code && !byCode.has(key)) byCode.set(key, p.id);
}
const idToCode = new Map([...byCode].map(([k, id]) => [id, k.split("|")[1]]));
const hasCodeOf = grade => {
  const f = c => byCode.has(`${grade}|${c}`);
  f.codes = [...byCode.keys()].filter(k => k.startsWith(`${grade}|`)).map(k => k.split("|")[1]);
  return f;
};
const hasCodeBy = Object.fromEntries(Object.keys(MIDTERM_ENDS).map(g => [g, hasCodeOf(g)]));
console.log(`📚 教學單元 ${unitPages.length} 列，解析出課次代碼 ${byCode.size} 個`);

// ── 每日課程進度：逐列比對 ──
const days = (await queryAll(DS.dailyPlan))
  .map(p => ({
    id: p.id,
    date: p.properties?.["上課日"]?.date?.start ?? "",
    week: p.properties?.["週次"]?.number ?? null,
    texts: Object.fromEntries(SUBJECTS.map(s => [s, text(p, `${s}進度`)])),
    rels: Object.fromEntries(SUBJECTS.map(s => [s, relIds(p, `${s}單元`)])),
  }))
  .filter(d => d.date)
  .sort((a, b) => a.date.localeCompare(b.date));
console.log(`📅 每日課程進度 ${days.length} 列（${days[0]?.date} ~ ${days.at(-1)?.date}）`);

/* 同日同科兩節（2026-09-14，與 sync-notion.mjs 的 planLines() 同義）：
   「◯◯進度」一行一節、早→晚；「◯◯單元」relation 依行序配對，行數多於 relation 就沿用最後一個。 */
const lines = t => String(t || "").split("\n").map(x => x.trim()).filter(Boolean);

// 週內同課次的第幾節：以「同一週次、同科目」的進度行序列判定（與 f20 同義；兩節的日子算兩行）
const weekTexts = new Map();          // `${週次}|${科目}` → 該週進度行陣列（依日期、行序）
for (const d of days) {
  d.pos = {};
  for (const s of SUBJECTS) {
    if (!d.texts[s]) continue;
    const k = `${termOfDate(d.date)}|${d.week}|${s}`;
    const arr = weekTexts.get(k) ?? weekTexts.set(k, []).get(k);
    d.pos[s] = arr.length;
    arr.push(...lines(d.texts[s]));
  }
}

const updates = [];
const report = [];
let stat = { same: 0, change: 0, fill: 0, noMaterial: 0, none: 0, manual: 0 };
const codesOf = ids => ids.map(id => idToCode.get(id) ?? "?").join("、");

days.forEach(d => {
  const grade = termOfDate(d.date), hasCode = hasCodeBy[grade];
  const props = {};
  for (const s of SUBJECTS) {
    const ls = lines(d.texts[s]);
    if (!ls.length) continue;
    const wk = weekTexts.get(`${grade}|${d.week}|${s}`) ?? [];
    const guesses = ls.map((t, i) => guessCode(s, t, d.date, wk, (d.pos[s] ?? 0) + i, hasCode));
    const sure = guesses.every(g => g.sure);
    const now = d.rels[s];
    const nowCode = now.length === 1 ? (idToCode.get(now[0]) ?? "?") : now.length > 1 ? codesOf(now) : "";

    if (ls.length === 1) {
      const { code } = guesses[0];
      if (!code) { stat.none++; if (now.length) report.push(`${d.date}\t${s}\t（無法解析，保留 ${nowCode}）`); continue; }
      /* 教材還沒產出：把 relation 清掉，讓駕駛艙顯示「尚未建立 <代碼> 的教材」。
         留著舊值會讓那一節指著別輪的教材（例：第 3 輪指著第 1 輪），畫面上看不出來是錯的。
         教材一建好，重跑本腳本就會掛上。 */
      if (!hasCode(code)) {
        stat.noMaterial++;
        if (!now.length) { report.push(`${d.date}\t${s}\t${code} ⚠️ 教材未建（本來就空）`); continue; }
        props[`${s}單元`] = { relation: [] };
        report.push(`${d.date}\t${s}\t${nowCode} → （清空）${code} ⚠️ 教材未建`);
        continue;
      }
    } else {
      /* 多行：relation 無法留「空位」——任一行解析不出或教材未建，寫出去都會讓那一行（或其後各行）
         沿用別節的單元，畫面看不出錯。所以整格不寫、保留現值，報表標「需人工」由老師處理。 */
      const bad = guesses.map((g, i) => (!g.code ? `第${i + 1}行無法解析` : !hasCode(g.code) ? `第${i + 1}行 ${g.code} 教材未建` : ""))
        .filter(Boolean);
      if (bad.length) {
        stat.manual++;
        report.push(`${d.date}\t${s}\t⚠️ 需人工（${ls.length} 行）：${bad.join("；")}，保留 ${nowCode || "（空）"}`);
        continue;
      }
    }

    // 依行序的代碼；只合併「尾端」連續同代碼（planLines 沿用最後一個）。中段重複不能合併，否則後面各行會錯位。
    const codes = guesses.map(g => g.code);
    while (codes.length > 1 && codes.at(-1) === codes.at(-2)) codes.pop();
    const target = codes.map(c => byCode.get(`${grade}|${c}`));
    if (now.length === target.length && now.every((id, i) => id === target[i])) { stat.same++; continue; }
    props[`${s}單元`] = { relation: target.map(id => ({ id })) };
    const codeStr = codes.join("、");
    if (now.length) { stat.change++; report.push(`${d.date}\t${s}\t${nowCode} → ${codeStr}${sure ? "" : " ❓推測"}`); }
    else { stat.fill++; report.push(`${d.date}\t${s}\t（空）→ ${codeStr}${sure ? "" : " ❓推測"}`); }
  }
  if (Object.keys(props).length) updates.push({ date: d.date, id: d.id, props });
});

console.log(`\n── 變更明細（${report.length}）──`);
console.log(report.join("\n"));
console.log(`\n📊 已正確 ${stat.same}　改掛 ${stat.change}　補掛 ${stat.fill}　教材未建 ${stat.noMaterial}　無法解析 ${stat.none}　多行需人工 ${stat.manual}`);
console.log(`📝 待更新 ${updates.length} 列`);

if (!isExecute()) {
  console.log("\n🔍 dry-run：未寫入任何資料。確認上表無誤後改 mode=execute 重跑。");
  process.exit(0);
}

const { ok, fail } = await forEachThrottled(updates, u => updatePage(u.id, u.props));
console.log(`\n✅ 更新成功 ${ok.length} 列，失敗 ${fail.length} 列`);
for (const f of fail) console.error(`  ❌ ${f.item?.date}：${f.error || JSON.stringify(f.r?.json?.message)}`);
if (fail.length) process.exit(1);
