/**
 * ClassOS 系統健檢（唯讀，零相依，Node 18+）
 * 用法：node scripts/health-check.mjs            （全部檢查）
 *       node scripts/health-check.mjs --local    （跳過連線檢查，離線可跑）
 *
 * 設計原則（2026-08-10 首次全系統健檢的教訓，詳見 RUNBOOK_系統健檢.md §1）：
 * 這支腳本**只做零誤報的機器判定**。那場健檢跑出 4 個真問題、卻連帶製造了 16 次誤報，
 * 結論是：一份每週寄來、裡面混著假警報的報告，三週後就沒有人會看。所以
 *   ① 判不準的檢查一律不寫進來（廢掉哪些、為什麼，記在 health-check.config.json 的「_不做的檢查」）
 *   ② 誤報一次就往 config 加一條白名單，不改判準本身
 *   ③ 需要判斷力的（說明能不能合併、小字要不要放大、空分頁要不要隱藏）不歸這裡管，
 *      那些是 Claude 帶著老師做的季度工作，不是排程做得了的事
 *
 * 全綠時只印一行。有異常才印細節並以 exit 1 收場（給 CI 標紅用）。
 */
import { readFile, readdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");
const OFFLINE = process.argv.includes("--local");
const cfg = JSON.parse(await readFile(path.join(ROOT, "scripts/health-check.config.json"), "utf8"));

const findings = [];   // { level: "red"|"warn", area, msg, hint }
const passed = [];
const skipped = [];
const red = (area, msg, hint) => findings.push({ level: "red", area, msg, hint });
const warn = (area, msg, hint) => findings.push({ level: "warn", area, msg, hint });
const ok = msg => passed.push(msg);

const readJSON = async (f, fallback = null) => {
  try { return JSON.parse(await readFile(path.join(DATA_DIR, f), "utf8")); }
  catch { return fallback; }
};
const mtime = async p => { try { return (await stat(p)).mtimeMs; } catch { return null; } };

// ── A1 線上頁面全部回得了 200 ────────────────────────────────────────────
// 班網是家長與學生的對外窗口，任何一頁 404 都是「他們點進來看到錯誤畫面」。
async function checkPagesLive() {
  if (OFFLINE) { skipped.push("A1 線上頁面（--local）"); return; }
  const files = (await readdir(ROOT)).filter(f => f.endsWith(".html")).sort();
  const bad = [];
  await Promise.all(files.map(async f => {
    try {
      const res = await fetch(`${cfg.site}/${f}`, { method: "GET", signal: AbortSignal.timeout(20000) });
      if (!res.ok) bad.push(`${f} → HTTP ${res.status}`);
    } catch (e) { bad.push(`${f} → ${String(e).slice(0, 40)}`); }
  }));
  if (bad.length) red("前台", `${bad.length} 個分頁沒回 200：${bad.join("、")}`, "先看 GitHub Actions 的 pages build 有沒有失敗");
  else ok(`線上 ${files.length} 頁全部 200`);
}

// ── A2 同步有沒有斷 ─────────────────────────────────────────────────────
// 同步斷掉不會有任何人通知你，班網就停在舊資料上——聯絡簿一直是前天的功課。
async function checkSyncFresh() {
  const s = await readJSON("synced-at.json");
  if (!s?.at) { red("後台", "data/synced-at.json 讀不到或沒有 at 欄位", "sync-notion.mjs 收尾沒跑完"); return; }
  const hours = (Date.now() - new Date(s.at).getTime()) / 36e5;
  if (hours > cfg.syncMaxAgeHours)
    red("後台", `距離上次同步已 ${hours.toFixed(1)} 小時（門檻 ${cfg.syncMaxAgeHours}）`,
      "到 GitHub Actions 看「同步 Notion 資料到班網」最近一次是成功還是失敗");
  else ok(`同步新鮮度 ${hours.toFixed(1)} 小時內`);
}

// ── A3 空分頁有沒有乖乖收起來 ────────────────────────────────────────────
// sync-notion.mjs 收尾會依實際資料維護 nav 的 autoHidden；這裡是防它壞掉的哨兵：
// 資料全空卻還掛在導覽列 = 家長點進去只看到一句「還沒有…」。
async function checkEmptyPagesHidden() {
  const site = await readJSON("site-config.json");
  if (!site?.nav) { red("前台", "data/site-config.json 讀不到 nav", null); return; }
  const problems = [];
  for (const [id, sources] of Object.entries(cfg.emptyDataPages)) {
    // 來源可寫 "檔名" 或 "檔名#a.b"（取巢狀陣列長度）——recap 的 SEL／經濟大事記藏在 recap-extra.json
    // 底下，只數 weekly／gallery 會把「已有經濟資料的學期回顧」誤判成空頁（2026-09-02 實測誤報）。
    const counts = await Promise.all(sources.map(async src => {
      const [file, dotted] = src.split("#");
      let v = await readJSON(file, []);
      for (const k of (dotted ? dotted.split(".") : [])) v = v?.[k];
      return Array.isArray(v) ? v.length : 0;
    }));
    const isEmpty = counts.every(n => n === 0);
    const nav = site.nav.find(n => n.id === id);
    if (!nav) continue;
    const hidden = Boolean(nav.hidden || nav.autoHidden);
    if (isEmpty && !hidden) problems.push(`${nav.icon} ${nav.label}（無內容卻仍在導覽列）`);
    if (!isEmpty && nav.autoHidden) problems.push(`${nav.icon} ${nav.label}（已有內容卻仍被自動收起）`);
  }
  if (problems.length) warn("前台", `空分頁狀態與資料對不上：${problems.join("；")}`,
    "跑一次同步即會自動修正（applyAutoHiddenNav）；若沒修正代表該函式壞了");
  else ok("空分頁自動收起狀態正確");
}

// ── A4 頁面引用的本地檔案存不存在 ────────────────────────────────────────
// 改檔名忘了改引用，畫面上就是「某一區整塊不見了」而沒有任何錯誤訊息。
async function checkLocalAssets() {
  const files = (await readdir(ROOT)).filter(f => f.endsWith(".html"));
  const missing = new Set();
  for (const f of files) {
    const html = await readFile(path.join(ROOT, f), "utf8");
    for (const m of html.matchAll(/(?:src|href)="(?!https?:|\/\/|#|mailto:)([^"?#]+)/g)) {
      const rel = m[1];
      if (!/\.(js|css|json|png|jpg|svg|webp)$/i.test(rel)) continue;
      if ((cfg.crossSiteAssetPrefixes || []).some(p => rel.startsWith(p))) continue;
      if (await mtime(path.join(ROOT, rel)) === null) missing.add(`${f} → ${rel}`);
    }
  }
  if (missing.size) red("前台", `${missing.size} 個引用指向不存在的檔案：${[...missing].join("、")}`, "改檔名時漏改引用");
  else ok("頁面引用的本地檔案都在");
}

// ── A5 資料檔本身壞了沒（JSON 解析）────────────────────────────────────
// 同步端寫壞一支 json，前端 fetch 到手才 parse 失敗——畫面是「那一區整塊空白」，
// 沒有紅字、沒有 404，A1 的 HTTP 200 也照樣通過。這條是那個缺口的哨兵。
async function checkDataJsonParsable() {
  const bad = [];
  const walk = async dir => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) { await walk(full); continue; }
      if (!e.name.endsWith(".json")) continue;
      try { JSON.parse(await readFile(full, "utf8")); }
      catch (err) { bad.push(path.relative(ROOT, full)); }
    }
  };
  await walk(DATA_DIR);
  if (bad.length) red("後台", `${bad.length} 支資料檔 JSON 解析失敗：${bad.join("、")}`,
    "同步端寫壞了；前端不會報錯，只會整區空白");
  else ok("data 底下的 json 全部解析得動");
}

// ── A6 程式碼裡 fetch 的資料檔存不存在 ────────────────────────────────
// A4 只看 src/href 屬性，抓不到 JS 內的 fetch("data/xxx.json")——而那才是資料真正的入口。
// 新增功能時改了檔名／搬了目錄，舊頁面就靜默少一區（2026-09-02 回歸檢驗補上這條）。
// 只掃字面路徑；動態拼接（data/bank/${no}.json 這種）判不準，一律不掃（設計原則①）。
async function checkFetchedDataPaths() {
  const roots = [ROOT, path.join(ROOT, "assets/js")];
  const missing = new Set();
  for (const dir of roots) {
    let entries = [];
    try { entries = await readdir(dir); } catch { continue; }
    for (const f of entries) {
      if (!/\.(html|js)$/.test(f)) continue;
      const src = await readFile(path.join(dir, f), "utf8");
      for (const m of src.matchAll(/["'`](data\/[A-Za-z0-9_\-.\/]+\.json)["'`]/g)) {
        if (await mtime(path.join(ROOT, m[1])) === null) missing.add(`${f} → ${m[1]}`);
      }
    }
  }
  // 導覽列指到不存在的頁面＝家長點了就 404
  const site = await readJSON("site-config.json");
  for (const n of site?.nav ?? []) {
    const href = (n.href || "").split("#")[0];
    if (!href || /^https?:/.test(href)) continue;
    if (await mtime(path.join(ROOT, href)) === null) missing.add(`導覽「${n.label}」→ ${href}`);
  }
  if (missing.size) red("前台", `${missing.size} 個資料／導覽引用指向不存在的檔案：${[...missing].join("、")}`,
    "改檔名或搬目錄時漏改引用；畫面不會報錯，只會少一區或 404");
  else ok("程式碼 fetch 的資料檔與導覽連結都在");
}

// ── C1 藍圖總覽有沒有落後同層文件 ────────────────────────────────────────
// 藍圖是「單一事實來源」，它落後就等於新來的人（或換一台電腦的 AI）照著舊事實施工。
async function checkBlueprintDrift() {
  const dir = path.join(ROOT, cfg.blueprintDir);
  const readme = path.join(dir, cfg.blueprintIndexFile);
  const readmeAt = await mtime(readme);
  if (readmeAt === null) { skipped.push("C1 藍圖漂移（讀不到藍圖資料夾，可能是 Drive 未同步）"); return; }
  const eol = new Set(cfg.eolDocs.map(p => path.basename(p)));
  const newer = [];
  for (const f of await readdir(dir)) {
    if (!f.endsWith(".md") || f === cfg.blueprintIndexFile || eol.has(f)) continue;
    const at = await mtime(path.join(dir, f));
    if (at > readmeAt) newer.push(`${f}（${new Date(at).toISOString().slice(0, 10)}）`);
  }
  if (newer.length) red("藍圖",
    `README 停在 ${new Date(readmeAt).toISOString().slice(0, 10)}，但 ${newer.length} 個檔案更新：${newer.join("、")}`,
    "在藍圖 歷史/版本紀錄.md 最上面補一則，並更新 README 檔頭的版本與最後更新日期");
  else ok("藍圖 README 沒有落後同層文件");
}

// ── C2 藍圖索引表有沒有漏列檔案 ─────────────────────────────────────────
async function checkBlueprintIndex() {
  const dir = path.join(ROOT, cfg.blueprintDir);
  const readme = await readFile(path.join(dir, cfg.blueprintIndexFile), "utf8").catch(() => null);
  if (readme === null) { skipped.push("C2 藍圖索引（讀不到藍圖資料夾）"); return; }
  const listed = new Set([...readme.matchAll(/\[([^\]]+\.md)\]/g)].map(m => path.basename(m[1])));
  const exempt = new Set(cfg.blueprintIndexExempt);
  const actual = (await readdir(dir)).filter(f => f.endsWith(".md") && !exempt.has(f));
  const orphan = actual.filter(f => !listed.has(f));
  if (orphan.length) warn("藍圖", `${orphan.length} 個檔案沒出現在索引表：${orphan.join("、")}`,
    "在 README「檔案索引」補一列，否則等於這份規則不存在");
  else ok("藍圖索引表與實際檔案一致");
}

// ── C3 第五同步有沒有欠 ─────────────────────────────────────────────────
// 改了登記簿卻沒改 Notion 排程手冊，排程就會照舊規則跑——而且不會有人發現。
// 2026-09-28 Δ10 起比的是手冊備份 docs/routine-manual.md（班網同步自動匯出），不是 07。
async function checkFifthSync() {
  const dir = path.join(ROOT, cfg.blueprintDir);
  const problems = [];
  for (const [target, sources] of Object.entries(cfg.fifthSyncNewerThan)) {
    const tAt = await mtime(path.join(dir, target));
    if (tAt === null) { skipped.push(`C3 第五同步（讀不到 ${target}）`); return; }
    for (const s of sources) {
      const sAt = await mtime(path.join(dir, s));
      // 已逐次確認「這次改動不影響排程手冊」的來源檔：確認日（含）以前的改動不算欠
      const ack = cfg.fifthSyncAcknowledged?.[s];
      if (sAt !== null && ack && new Date(sAt).toISOString().slice(0, 10) <= ack) continue;
      if (sAt !== null && sAt > tAt)
        problems.push(`${s}（${new Date(sAt).toISOString().slice(0, 10)}）比 ${target}（${new Date(tAt).toISOString().slice(0, 10)}）新`);
    }
  }
  if (problems.length) red("藍圖", `第五同步可能沒做：${problems.join("；")}`,
    "改 Notion「🤖 雲端排程手冊」頁，再跑班網同步讓 docs/routine-manual.md 跟上（作法見 07 檔頭）");
  else ok("第五同步順序正確");
}

// ── C4 同一件事寫在兩個檔案、只改了一個 ─────────────────────────────────
// 只掃「現況」段落：版本紀錄與裁示紀錄寫的是當時的事實，改掉那些是竄改歷史。
const currentSectionOnly = text => {
  let end = text.length;
  for (const h of cfg.historySections ?? []) {
    const i = text.indexOf(`\n${h}`);
    if (i !== -1 && i < end) end = i;
  }
  return text.slice(0, end);
};

async function checkCrossFile() {
  const dir = path.join(ROOT, cfg.blueprintDir);
  for (const rule of cfg.crossFileConsistency ?? []) {
    const hits = [];
    for (const f of rule.檔案) {
      const raw = await readFile(path.join(dir, f), "utf8").catch(() => null);
      if (raw === null) continue;
      const text = currentSectionOnly(raw);
      for (const bad of rule.禁止字串) if (text.includes(bad)) hits.push(`${f} 仍寫著「${bad}」`);
    }
    if (hits.length) red("藍圖", `${rule.名稱}：${hits.join("；")}`, rule.說明);
    else ok(`跨檔一致性：${rule.名稱}`);
  }
}

// ── A7 調課後進度有沒有搬（2026-09-14）─────────────────────────────────────
// A 日某節調自 B 日（schedule-overrides.json 的 from「調9/10第三節」），B 日調課後已沒有這一科的課，
// B 日的同科進度卻還有文字 → 進度沒搬，駕駛艙那天會找不到。只查今天以後的調課。
// 判準只用 from 欄與 B 日實際節次，零推論；與 assets/js/cockpit.js 的 stalePlanOf 同規則，改要兩邊改。
async function checkSwapPlanMoved() {
  const ovDoc = await readJSON("schedule-overrides.json", { days: {} });
  const plan = await readJSON("daily-plan.json", { days: [], weeks: {} });
  const sched = await readJSON("schedule.json", { periods: [], table: [] });
  const base = s => String(s ?? "").replace(/（/g, "(").replace(/）/g, ")").replace(/\(.*?\)/g, "").trim();
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });
  const dayBy = new Map((plan.days || []).map(d => [d.date, d]));
  const hits = [];
  for (const [iso, byPeriod] of Object.entries(ovDoc.days || {})) {
    if (iso < today) continue;
    for (const [period, o] of Object.entries(byPeriod)) {
      const m = /調\s*(\d{1,2})\/(\d{1,2})/.exec(o.from || "");
      if (!m) continue;
      let y = Number(iso.slice(0, 4));
      const mon = Number(m[1]), tMon = Number(iso.slice(5, 7));
      if (mon - tMon > 6) y--; else if (tMon - mon > 6) y++;
      const src = `${y}-${String(mon).padStart(2, "0")}-${String(m[2]).padStart(2, "0")}`;
      const day = dayBy.get(src);
      if (!day || day.holiday) continue;
      const subject = base(o.subject);
      const left = (sched.periods || []).filter((p, i) => {
        const cell = ovDoc.days?.[src]?.[p.name] || (sched.table[i] || [])[day.dow - 1];
        return cell && typeof cell === "object" && base(cell.subject) === subject;
      }).length;
      if (left) continue;
      if ((plan.weeks?.[String(day.week)]?.[subject] || []).some(e => e.date === src))
        hits.push(`${iso} ${period} 改上${subject}（${o.from}），但 ${src} 的${subject}進度仍有文字`);
    }
  }
  if (hits.length) warn("駕駛艙", `調課後進度未搬 ${hits.length} 筆：${hits.join("；")}`,
    "到 Notion「📅 每日課程進度」把來源日那段文字搬到調課日（同日兩節 Shift+Enter 寫兩行），再同步");
  else ok("調課後進度皆已搬移");
}

// ── A8 已知錯字有沒有再出現（2026-09-15，SPEC_文字校對 第二層）─────────────────
// 對照表 scripts/data/錯字對照表.json 只收「整串出現就一定是錯」的寫法，逐字比對＝零推論。
// 命中代表 Notion 正本又寫進舊錯字（或沒修到）；修 Notion 後重新同步即消失。
async function checkKnownTypos() {
  const table = JSON.parse(await readFile(path.join(ROOT, "scripts/data/錯字對照表.json"), "utf8")).對照;
  const hits = [];
  const walk = async dir => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) { await walk(full); continue; }
      if (!e.name.endsWith(".json")) continue;
      // school-news.json＝校網原文快取（前台不讀），錯字在併入 announcements.json 時才改
      if (e.name === "school-news.json") continue;
      const text = await readFile(full, "utf8");
      for (const [bad, good] of Object.entries(table)) {
        const n = text.split(bad).length - 1;
        if (n) hits.push(`${path.relative(ROOT, full)}「${bad}」→「${good}」×${n}`);
      }
    }
  };
  await walk(DATA_DIR);
  if (hits.length) warn("文字", `已知錯字 ${hits.length} 處：${hits.join("；")}`,
    "到 Notion 正本改正（整欄重寫要逐字回讀），再同步；確定不是錯字就從對照表拿掉那一組");
  else ok("已知錯字 0 處");
}

// ── A9 自學星圖作答有沒有寫進 Notion（2026-11-19，代理 v2.25 so_health）────────
// 學生作答先進代理暫存區，每 5 分鐘落地到 Notion；落地壞了學生畫面照常，沒有人會發現。
// 只認兩種訊號：①卡住（改動與落地都超過 60 分鐘仍未寫入）＝紅 ②近 7 天寫入失敗或暫存區逐出＝黃。
// 429 會自動重試、不算問題（壓力測試實測會自己補上）。代理只回數字，不含座號。
async function checkStudyOrbitLanding() {
  if (OFFLINE) { skipped.push("A9 自學星圖落地（--local）"); return; }
  const conf = await readJSON("site-config.json", {});
  if (!conf.updateProxyUrl) { skipped.push("A9 自學星圖落地（site-config 沒有代理網址）"); return; }
  let h;
  try {
    const res = await fetch(conf.updateProxyUrl, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "so_health" }), signal: AbortSignal.timeout(30000) });
    h = await res.json();
  } catch (e) { warn("自學星圖", `代理連不上：${String(e).slice(0, 60)}`, "隔幾分鐘再跑一次；連續兩次都連不上再查 Apps Script 部署"); return; }
  if (!h || h.ok !== true || !h.err7) { skipped.push("A9 自學星圖落地（代理還沒部署 v2.25）"); return; }
  if (h.stuck > 0) red("自學星圖", `${h.stuck} 格作答超過 60 分鐘沒寫進 Notion（最久 ${h.stuckMaxMin} 分鐘）`,
    "學生的作答還在代理暫存區、沒有遺失；把 Apps Script 指令碼屬性 so:err 整段給 Claude，說「自學星圖落地卡住」");
  const e = h.err7;
  if (e.fail > 0) warn("自學星圖", `近 7 天寫入 Notion 失敗 ${e.fail} 次（最近一次 ${h.lastFail}）`,
    h.stuck ? "同上" : "目前沒有卡住的格子＝失敗後已自動補寫；同一種錯每週都出現再請 Claude 看 so:err");
  if (e.evict > 0) warn("自學星圖", `近 7 天暫存區超過 400KB 被逐出 ${e.evict} 次`, "代理屬性快滿了，請 Claude 量用量（SPEC_自學星圖_P2 §6.1）");
  if (!h.stuck && !e.fail && !e.evict) ok(`自學星圖落地正常${e.retry ? `（近 7 天 Notion 忙碌自動重試 ${e.retry} 次）` : ""}${h.paused ? "・目前暫停中" : ""}`);
}

// ── 觀念複習卡第二版：Notion 改過的卡會自動排版（無插圖），列出來讓 Claude 補圖 ──
async function checkReviewEasy() {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, [path.join(ROOT, "scripts/review-easy-check.mjs")], { encoding: "utf8" });
  if (r.status === 0) ok("觀念複習卡第二版與 Notion 一致");
  else warn("觀念複習卡", (r.stdout || r.stderr || "檢查沒有跑完").trim().split("\n").filter(l => l.includes("⚠️") || r.stderr).map(l => l.replace("⚠️", "").trim()).join("；"),
    "學生已看得到新內容，不急；要補插圖時，請 Claude 照 Notion 新內容改 assets/js/review-easy/ 的那張卡，再跑 node scripts/review-easy-check.mjs --stamp");
}

// ── 執行與輸出 ──────────────────────────────────────────────────────────
await checkPagesLive();
await checkSyncFresh();
await checkEmptyPagesHidden();
await checkLocalAssets();
await checkDataJsonParsable();
await checkFetchedDataPaths();
await checkBlueprintDrift();
await checkBlueprintIndex();
await checkFifthSync();
await checkCrossFile();
await checkSwapPlanMoved();
await checkKnownTypos();
await checkStudyOrbitLanding();
await checkReviewEasy();

const reds = findings.filter(f => f.level === "red");
const warns = findings.filter(f => f.level === "warn");
const stamp = new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false });

if (!findings.length) {
  console.log(`✅ ClassOS 健檢全綠（${passed.length} 項通過${skipped.length ? `，${skipped.length} 項略過` : ""}）｜${stamp}`);
  if (skipped.length) console.log(`   略過：${skipped.join("、")}`);
} else {
  console.log(`\n🩺 ClassOS 健檢｜${stamp}`);
  console.log(`   ${reds.length} 紅　${warns.length} 黃　${passed.length} 綠${skipped.length ? `　${skipped.length} 略過` : ""}\n`);
  for (const f of findings) {
    console.log(`${f.level === "red" ? "❌" : "⚠️ "} [${f.area}] ${f.msg}`);
    if (f.hint) console.log(`     → ${f.hint}`);
  }
  console.log("");
  if (passed.length) console.log(`✅ 通過：${passed.join("、")}`);
  if (skipped.length) console.log(`⏭️  略過：${skipped.join("、")}`);
  console.log("\n⚠️ 誤報是白名單的問題，不是判準的問題——確認某條是誤報就往 scripts/health-check.config.json 加一行，別把檢查關掉。");
}

// 需要判斷力的部分不歸腳本管，提醒 Claude 接手（季度健檢才做，見 RUNBOOK_系統健檢 §3）
console.log("\n🧑 需人判斷、腳本不做的：Notion 說明數字核對／說明能否合併／手機小字／空分頁去留／雲端 routine 狀態");

process.exit(reds.length ? 1 : 0);
