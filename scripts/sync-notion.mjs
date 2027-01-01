/**
 * Notion → data/*.json 同步腳本（零相依，Node 18+）
 * 用法：NOTION_TOKEN=secret_xxx node scripts/sync-notion.mjs
 * 圖片：Notion 的檔案連結會過期，因此同步時下載到 data/uploads/ 一併發布。
 */
import { writeFile, readFile, mkdir, rm, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { webcrypto as crypto } from "node:crypto";
import { uniqueMaskNames } from "./lib/mask-name.mjs";
import { aggregateSel } from "./lib/sel-recap.mjs";
import { analyzeEssays } from "./lib/essay-analysis.mjs";
import { buildDutyData } from "./lib/build-duties.mjs";
import { readOld, sealIfChanged, newTally, tallyText } from "./lib/sealed-file.mjs";
import { GOAL_TIER, backersNeededOf, goalBackersNeeded, inWindow, goalPrefix, tallyGoal } from "./lib/class-goal.mjs";
import { quizRange, toQuiz, toTermExam, inRange, summarize, reviewTip } from "./classos/lib/term-quiz.mjs";
import { termExamData } from "./classos/lib/midterm-report.mjs";
import { trailOf, termSummary } from "./classos/lib/term-trail.mjs";
import { matchExam, analyze, reportItem, missingCards, practiceFor } from "./classos/lib/quiz-errors.mjs";
import { rowFromRecord, teacherWeeks, seatWeek, weekKey as assessWeekKey } from "./classos/lib/assess-weak.mjs";
import { bundleFromNotion, buildBookFiles } from "./classos/study-orbit/books.mjs";

const TOKEN = process.env.NOTION_TOKEN;
if (!TOKEN) {
  console.error("缺少 NOTION_TOKEN 環境變數");
  process.exit(1);
}

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
await mkdir(UPLOAD_DIR, { recursive: true });

// 各資料庫的 data source ID（Notion「班級經營中心」底下）
const DS = {
  contactbook: "12825acc-e6b6-4273-afdf-a505f6b36ad3",
  announcements: "d113e3bb-23e5-4528-8125-cc6d9ec9834e", // 📣 公告（班級＋學校合併）
  weekly: "dcb8db22-0533-4ffc-8662-a9a9eef22eda",
  links: "3c3bf383-49b4-4492-9e65-f4d36ce62ef4",
  galleryIndex: "694e8649-0434-453f-8a55-43283a0ba102",
  schedule: "e648a412-b8ee-469d-98b8-a2ada9fd9513", // 🕐 日課表（一列＝一節課）
  settings: "166cce91-e6f1-456e-9275-097d71207b9b", // ⚙️ 網站設定與關於我們（項目/內容）
  reports: "10dbe7ca-291b-4501-a2b4-2ac30f53a7f1", // 📊 學生學習報告（一列＝一生一次評量）
  roster: "ad232b7a-c7f8-4a68-b224-5b2d5b16599a", // 👥 學生名冊
  bank: "1868a25d-f4e8-4952-9181-75bc2e349aa9", // 🏦 班級銀行帳本（一列＝一筆交易）
  store: "9e421ad0-0312-423d-b870-867b019b23d8", // 🏪 班級商店
  redeem: "f4c697c6-7c27-4d20-b54a-febac0fc5d64", // 🛒 兌換申請（已完成的特權列＝學生手上的特權券）
  portfolio: "8eb38e48-334b-45b1-ad0a-7d720782d15a", // 🎨 學生作品集（照片＝Drive 外部連結，只進加密報告）
  lessons: "d28efc6b-3f34-4a97-b72b-ddeb5ec51147", // 🚀 教學單元（教學駕駛艙；一列＝一單元，勾「顯示」上站）
  duties: "ccd4b894-5455-49f9-97e7-d56b42b51713", // 🧹 班級工作分配（打掃＋午餐；老師填座號，同步時換成遮罩姓名）
  cadreRoles: "bc029a06-3035-48c7-9298-379ec4255f69", // 🎖️ 幹部職務定義（一列＝一職務的 ISO 規格；名冊只填職務名來對應）
  classRules: "1aaeec2b-0dc3-49f3-a915-4ac3fc3ed8bd", // 📋 班規與獎懲（一列＝一筆行為；同班規併成一張卡）
  routines: "effc4788-5a86-4349-aa02-60f982a0c10e", // 🕗 作息與常規（一日作息＋上課常規）
  dailyPlan: "81515593-4d79-4b09-84a5-709628d7b58e", // 📅 每日課程進度（一列＝一個上課日；老師調課改這裡）
  proposals: "35cb027e-1465-47a2-ad91-e66fb5e83c7a", // 🧪 創造提案（學生線上填；只進加密學習報告，公開檔零洩漏）
  log: "eb529fa1-59e5-45ef-bfb4-79fc30de79e4", // 📝 班經與學習紀錄庫（教師儀表板數筆數；課堂作答／評量只進加密檔，內容不進公開 JSON）
  quizExams: "51c1c08f-78b4-4352-85f6-e45fb7361c2a", // 📝 平時卷（含答案；只算錯題分析進加密報告，開放日前不輸出答案）
  essaySheets: "56117636-5b3f-4328-8e21-43edc867a266", // 📝 作文說明單（一列＝一個作文題目；分層名單只進教師加密檔 essay-tiers.json）
  reviewCards: "74bfc789-192e-425e-b7c6-477033bec302", // 📚 觀念複習卡（一列＝一個知識點；只有「上架」輸出到公開 data/review-cards.json）
  // 🌌 自學星圖內容（P2 SPEC §3：只輸出上線題本的可用列到 data/study-orbit/；無學生資料，跨學年教材不過濾學年）
  soBooks: "41ab1f9d-7e45-8171-bb0d-000be3c15679", // 📚 題本（結構 JSON 在頁面內文）
  soKps: "41ab1f9d-7e45-81da-bd65-000b536e9294", // 🌌 知識點
  soBlindspots: "41ab1f9d-7e45-8156-bc9c-000bba6c8369", // 🎯 學習盲點（含秘笈卡）
  soStories: "41ab1f9d-7e45-8116-9be6-000b62c71f55", // 🎴 故事卡
  questionBank: "8dbb69f2-e9e2-442b-82f2-d0462c986c5a", // 📝 題庫（只取「關卡代碼」有值的自學題）
};

// ── Phase F：學年過濾與漏填偵測（SPEC_學年升級 §5）──────────────────────
// 設計要點：
//   1. 過濾集中在 queryDataSource 一處，各 sync 函式不必各自改。
//   2. 現行學年從「⚙️ 網站設定」的『學年度』讀，**不寫死**。
//   3. 學年為空 ＝ 寫入端漏填的 bug（2026-07-25 已回填 568 筆，空值無合法情境）
//      → 全部同步跑完後**非零退出**，讓 Actions 標紅。此時 commit 步驟會被跳過，
//        班網維持上一版正常內容，不會被半殘資料覆蓋。
const YEAR_FIELD = "學年";
// 需按學年過濾的庫
const YEAR_FILTERED = new Set(["roster", "weekly", "reports", "bank", "portfolio", "redeem", "dailyPlan", "proposals", "quizExams"].map(k => DS[k]));
// 有「學年」欄但**刻意不過濾**：教材是跨學年資產，過濾掉會讓升學年後既有課程頁全部消失
const YEAR_EXEMPT = new Set([DS.lessons, DS.reviewCards, DS.essaySheets]);
const DS_NAME = Object.fromEntries(Object.entries(DS).map(([k, v]) => [v, k]));

let CURRENT_YEAR = null;        // 例：'115'
const yearMissing = [];         // { ds, id }，累積後統一報錯

const yearOf = page => (page.properties?.[YEAR_FIELD]?.select?.name ?? "").trim();

async function resolveCurrentYear() {
  const rows = (await queryDataSource(DS.settings)).map(props);
  const raw = rows.find(r => (r["項目"] ?? "").includes("學年度"))?.["內容"] ?? "";
  const m = String(raw).match(/\d{3}/);            // 「115學年度」→ 115
  CURRENT_YEAR = m ? m[0] : null;
  if (!CURRENT_YEAR) {
    // 讀不到就不過濾（寧可多顯示，也不要讓班網整站空白）
    console.warn(`⚠️ 網站設定讀不到「學年度」（值：${raw || "空"}），本次略過學年過濾`);
  } else {
    console.log(`📅 現行學年＝${CURRENT_YEAR}`);
  }
}

function applyYearPolicy(dsId, rows) {
  const filtered = YEAR_FILTERED.has(dsId);
  if (!filtered && !YEAR_EXEMPT.has(dsId)) return rows;
  for (const r of rows) if (!yearOf(r)) yearMissing.push({ ds: DS_NAME[dsId] ?? dsId, id: r.id });
  if (!filtered || !CURRENT_YEAR) return rows;
  const kept = rows.filter(r => { const y = yearOf(r); return !y || y === CURRENT_YEAR; });
  const dropped = rows.length - kept.length;
  if (dropped) console.log(`  ↳ ${DS_NAME[dsId]}：略過非 ${CURRENT_YEAR} 學年 ${dropped} 筆（封存，Notion 內仍在）`);
  return kept;
}

const _dsCache = new Map();   // 同一次執行內同一個 DS 只查一次（教學單元／每日課程進度都被多處用到）
function queryDataSource(dsId) {
  if (!_dsCache.has(dsId)) _dsCache.set(dsId, queryDataSourceRaw(dsId));
  return _dsCache.get(dsId);
}

// 打 Notion API，遇 429／5xx 依 retry-after 最多重試 3 次（10/27 同步多處吃 429；紀錄庫三處查詢共用）
async function notionFetch(url, init) {
  let res;
  for (let i = 0; i <= 3; i++) {
    res = await fetch(url, init);
    if (res.ok || (res.status !== 429 && res.status < 500) || i === 3) break;
    await new Promise(r => setTimeout(r, Number(res.headers.get("retry-after")) * 1000 || 1000 * 2 ** i));
  }
  return res;
}

async function queryDataSourceRaw(dsId) {
  const results = [];
  let cursor;
  do {
    let res;
    for (let i = 0; i <= 3; i++) { // 429／5xx 重試（10/27 同步多處吃 429）；重試完仍失敗照舊丟錯
      res = await fetch(`https://api.notion.com/v1/data_sources/${dsId}/query`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          "Notion-Version": "2025-09-03",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(cursor ? { start_cursor: cursor } : {}),
      });
      if (res.ok || (res.status !== 429 && res.status < 500) || i === 3) break;
      await new Promise(r => setTimeout(r, Number(res.headers.get("retry-after")) * 1000 || 1000 * 2 ** i));
    }
    if (!res.ok) throw new Error(`Notion API ${res.status}：${await res.text()}`);
    const json = await res.json();
    results.push(...json.results);
    cursor = json.has_more ? json.next_cursor : undefined;
  } while (cursor);
  return applyYearPolicy(dsId, results);
}

// 把 Notion property 轉為單純值
function val(prop) {
  if (!prop) return "";
  switch (prop.type) {
    case "title": return prop.title.map(t => t.plain_text).join("");
    case "rich_text": return prop.rich_text.map(t => t.plain_text).join("");
    case "date": return prop.date; // {start, end} 或 null
    case "checkbox": return prop.checkbox;
    case "select": return prop.select?.name ?? "";
    case "multi_select": return prop.multi_select.map(o => o.name);
    case "url": return prop.url ?? "";
    case "number": return prop.number ?? "";
    case "files": return prop.files.map(f => ({ name: f.name, url: f.file?.url || f.external?.url || "" }));
    case "relation": return prop.relation.map(r => r.id);
    default: return "";
  }
}

function props(page) {
  const out = { _id: page.id, _created: page.created_time };
  for (const [k, v] of Object.entries(page.properties)) out[k] = val(v);
  return out;
}

// HEIF/HEIC 判定：檔頭第 4–12 byte 為 ftyp＋heic/heix/mif1 等品牌
function isHeif(buf) {
  if (buf.length < 12 || buf.toString("latin1", 4, 8) !== "ftyp") return false;
  return /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(buf.toString("latin1", 8, 12));
}

// HEIC → JPG（最長邊 1600px）。雲端 Actions 用 libheif（heif-dec／heif-convert）＋ImageMagick 縮圖；本機 Mac 用 sips。
// 全部工具都失敗回 null，由呼叫端略過該圖（寧可少一張，不留破圖）
function heicToJpg(buf, base) {
  const src = path.join(tmpdir(), `${base}.heic`);
  const out = path.join(tmpdir(), `${base}.jpg`);
  const tries = [
    () => execFileSync("heif-dec", ["-q", "85", src, out], { stdio: "pipe" }),
    () => execFileSync("heif-convert", ["-q", "85", src, out], { stdio: "pipe" }),
    () => execFileSync("sips", ["-s", "format", "jpeg", "-Z", "1600", src, "--out", out], { stdio: "ignore" }),
  ];
  const errs = [];
  try {
    rmSync(out, { force: true });
    writeFileSync(src, buf);
    for (const t of tries) {
      try { t(); break; } catch (e) { errs.push(e.message.split("\n")[0]); /* 換下一個工具 */ }
    }
    let jpg;
    try { jpg = readFileSync(out); } catch { console.warn(`   轉檔工具錯誤：${errs.join("｜")}`); return null; }
    // 縮圖（手機原圖動輒 3000px 以上）；沒有 ImageMagick 就保留原尺寸
    try { execFileSync("mogrify", ["-resize", "1600x1600>", "-quality", "85", out], { stdio: "ignore" }); jpg = readFileSync(out); } catch {}
    return jpg;
  } finally {
    rmSync(src, { force: true });
    rmSync(out, { force: true });
  }
}

// 下載 Notion 圖片到 data/uploads/（Notion 檔案網址一小時就過期，必須落地）
// 依檔頭判斷真實圖片格式；不是瀏覽器能顯示的圖片就回 null（副檔名不可信：Notion 圖片欄也收 PDF）
function sniffImage(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8) return "jpg";
  if (buf.toString("latin1", 1, 4) === "PNG") return "png";
  if (buf.toString("latin1", 0, 3) === "GIF") return "gif";
  if (buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

// docs：傳入陣列時，非圖片檔（PDF、簡報…）改收成附件 {name, url}；沒傳就略過並警告，避免被當圖片顯示成破圖
async function saveImages(files, pageId, docs = null) {
  const saved = [];
  let i = 0;
  for (const f of files || []) {
    if (!f.url) continue;
    const extMatch = (f.name || "").match(/\.(jpe?g|png|gif|webp|heic)$/i) ||
                     f.url.split("?")[0].match(/\.(jpe?g|png|gif|webp|heic)$/i);
    let ext = extMatch ? extMatch[1].toLowerCase().replace("jpeg", "jpg") : "jpg";
    // 取 ID 後 12 碼：同工作區頁面 ID 前段幾乎相同，取前段會讓不同頁面的圖互相覆蓋
    const base = `${pageId.replace(/-/g, "").slice(-12)}-${i++}`;
    try {
      const res = await fetch(f.url);
      if (!res.ok) { console.warn(`⚠️ 圖片下載失敗（${res.status}）：${f.name}`); continue; }
      let buf = Buffer.from(await res.arrayBuffer());
      // iPhone 的 HEIC 只有 Safari 顯示得出來（Notion 會自己轉檔，所以在 Notion 看起來正常）→ 一律轉 JPG
      if (ext === "heic" || isHeif(buf)) {
        const jpg = heicToJpg(buf, base);
        if (!jpg) { console.warn(`⚠️ HEIC 轉 JPG 失敗，略過此圖（請改傳 JPG）：${f.name}`); continue; }
        buf = jpg; ext = "jpg";
      }
      const kind = sniffImage(buf);
      if (!kind) {
        if (!docs) { console.warn(`⚠️ 不是圖片，略過（此欄只放圖片）：${f.name}`); continue; }
        const dext = buf.toString("latin1", 0, 4) === "%PDF" ? "pdf"
          : ((f.name || "").match(/\.([a-z0-9]{2,5})$/i)?.[1] || "bin").toLowerCase();
        const dname = `${base}.${dext}`;
        await writeFile(path.join(UPLOAD_DIR, dname), buf);
        docs.push({ name: f.name || `附件.${dext}`, url: `data/uploads/${dname}` });
        continue;
      }
      ext = kind;
      const filename = `${base}.${ext}`;
      await writeFile(path.join(UPLOAD_DIR, filename), buf);
      saved.push(`data/uploads/${filename}`);
    } catch (e) {
      console.warn(`⚠️ 圖片下載失敗：${f.name}（${e.message}）`);
    }
  }
  return saved;
}

// Phase B（ClassCare）個資鐵則：名冊這些欄位永不落地到公開站台的 data/*.json，
// 任何未來改動若把名冊列整包 dump 進輸出，這裡直接讓同步失敗而非默默外洩。
const PII_KEYS = ["支持需求與策略", "健康行政備註", "轉入交接摘要", "家長聯絡備註"];

async function save(name, data) {
  const json = JSON.stringify(data, null, 2);
  const leaked = PII_KEYS.filter(k => json.includes(`"${k}"`));
  if (leaked.length) throw new Error(`個資防漏：${name} 內含名冊敏感欄位（${leaked.join("、")}），中止同步`);
  await writeFile(path.join(DATA_DIR, name), json + "\n", "utf8");
  console.log(`✅ ${name}（${Array.isArray(data) ? data.length : 1} 筆）`);
}

// ── 聯絡簿 ──
// 發布規則（2026-07-31 起）：整學期的作業進度表預先建好但「發布」全不勾，
// 每天同步時自動放行「日期 ≤ 今天 + 7 天」的那幾天 —— 家長固定看得到未來一週。
// 「發布」勾選保留為手動超車：想更早公開某一天就自己勾起來。
const AUTO_PUBLISH_DAYS = 7;
const autoPublishUntil = () => {
  const d = new Date(Date.now() + AUTO_PUBLISH_DAYS * 864e5 + 8 * 3600e3); // 以台北時間計日
  return d.toISOString().slice(0, 10);
};

async function syncContactbook() {
  const until = autoPublishUntil();
  const rows = (await queryDataSource(DS.contactbook)).map(props)
    .filter(r => r["日期"]?.start && (r["發布"] || r["日期"].start <= until))
    .map(r => ({
      date: r["日期"].start,
      homework: r["作業"],
      bring: r["攜帶物品"],
      notes: r["提醒事項"],
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
  await save("contactbook.json", rows);
}

// ── 公告（班級＋學校合併，「來源」欄區分）──
//
// 起迄日（2026-08-14）：直接用「日期」欄的**日期區間**，不另開欄位——
//   日期.start＝發布日（畫面上顯示的那個日期）
//   日期.end  ＝下架日（含當天）。沒填就套 ANN_DEFAULT_DAYS 天。
// 過期公告不是刪掉，是由前端收進「歷史公告」分頁；超過保留期才真的不輸出，
// 免得 announcements.json 無限長大。
const ANN_DEFAULT_DAYS = 30;   // 沒填結束日期時的預設有效天數
const ANN_KEEP_DAYS = 180;     // 過期後仍保留在「歷史公告」的天數

const addDays = (iso, n) => {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

async function syncAnnouncements() {
  const pages = (await queryDataSource(DS.announcements)).map(props)
    .filter(r => r["發布"] && r["日期"]?.start);
  const today = new Date().toISOString().slice(0, 10);
  const rows = [];
  for (const r of pages) {
    const date = r["日期"].start.slice(0, 10);
    const endDate = (r["日期"].end || "").slice(0, 10);
    const expiry = endDate || addDays(date, ANN_DEFAULT_DAYS);
    // 預排（2026-08-30）：日期.start ＝ 上架日，**還沒到就整列不輸出**——
    // announcements.json 是公開檔案，只在前端隱藏等於把未來公告先攤給家長看。
    // 同步每天跑三次（07:00／16:00／20:00），到日當天早上自動上線。
    if (date > today) continue;
    if (addDays(expiry, ANN_KEEP_DAYS) < today) continue;   // 過期太久，不再輸出
    const docs = [];
    rows.push({
      // 首頁標題連結用的錨點；取 ID 後段（前段同工作區幾乎相同，2026-09-17 曾兩則公告撞同一個錨點）
      id: `n${String(r._id).replace(/-/g, "").slice(-12)}`,
      title: r["標題"],
      content: r["內容"],
      date,
      endDate,                 // 老師填的下架日；空＝沿用預設天數
      expiry,                  // 實際生效的下架日（含當天），前端只看這個
      source: r["來源"] || "班級",
      category: r["分類"] || "其他",
      pinned: !!r["置頂"],
      link: r["連結"],
      images: await saveImages(r["圖片"], r._id, docs),
      files: docs,             // 圖片欄裡的 PDF 等非圖片檔，前端顯示成下載連結
    });
  }
  rows.sort((a, b) => (b.pinned - a.pinned) || b.date.localeCompare(a.date));
  await save("announcements.json", rows);
}

// ── 週報 ──
async function syncWeekly() {
  const pages = (await queryDataSource(DS.weekly)).map(props)
    .filter(r => r["狀態"] === "已發布");
  const rows = [];
  for (const r of pages) {
    rows.push({
      week: r["週次"],
      range: r["日期區間"],
      learning: {
        chinese: r["學習重點-國語"] || r["學習重點"],
        math: r["學習重點-數學"],
        social: r["學習重點-社會"],
        other: r["學習重點-其他"],
      },
      activities: r["班級活動"],
      highlights: r["學生亮點"],
      reminders: r["下週提醒"],
      parents: r["家長配合事項"],
      webVersion: r["班網版"],
      essays: r["優良短文"],
      images: await saveImages(r["圖片"], r._id),
      _range: r["日期區間"],
    });
  }
  // 依日期區間新→舊排序（格式 yyyy/mm/dd ～ yyyy/mm/dd 可直接字串比較）
  rows.sort((a, b) => String(b._range).localeCompare(String(a._range)));
  rows.forEach(r => delete r._range);
  await save("weekly.json", rows);
}

// ── 常用網站 ──
async function syncLinks() {
  const rows = (await queryDataSource(DS.links)).map(props)
    .filter(r => r["網址"])
    .map(r => ({
      name: r["名稱"],
      url: r["網址"],
      category: r["分類"] || "其他",
      icon: r["圖示"] || "🌐",
      note: r["備註"],
    }));
  await save("links.json", rows);
}

// ── 相簿索引（照片清單由 sync-drive.mjs 補上）──
async function syncGalleryIndex() {
  const rows = (await queryDataSource(DS.galleryIndex)).map(props)
    .filter(r => r["顯示"] && r["日期"]?.start)
    .map(r => ({
      title: r["活動名稱"],
      date: r["日期"].start,
      // 2026-10-08 欄位改名「相簿連結」（Drive 資料夾或 Google 相簿分享連結都可以）；舊名留著相容
      folderUrl: r["相簿連結"] || r["Drive資料夾"],
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
  await save("gallery-index.json", rows);
}

// 去識別化姓名（公開頁用）：「王小明」→「王○明」。
// 正本在 scripts/lib/mask-name.mjs，與 build-class-duties.mjs 共用同一套規則——
// 幹部區與打掃／午餐／座位表同頁並列，兩邊遮罩不一致會被當成兩個不同的人。

// ── 網站設定與關於我們（項目→內容 對照表；nav 與模組色維持在 repo）──
async function syncSettings() {
  const settingRows = (await queryDataSource(DS.settings)).map(props);
  const kv = {};
  for (const r of settingRows) {
    if (r["項目"] && String(r["內容"]).trim()) kv[r["項目"]] = String(r["內容"]).trim();
  }
  // site-config.json：只覆蓋文字欄位，nav/moduleColors/gcalEmbedUrl 由 repo 管
  const cfg = JSON.parse(await readFile(path.join(DATA_DIR, "site-config.json"), "utf8"));
  const map = {
    "校名": "schoolName", "班級": "className", "學年度": "schoolYear",
    "網站標題": "siteTitle", "導師稱呼": "teacherName", "班級口號": "motto",
    "一鍵更新網址": "updateProxyUrl",
  };
  for (const [k, field] of Object.entries(map)) if (kv[k]) cfg[field] = kv[k];
  // 報告顯示存款開關：預設顯示；「⚙️ 網站設定」新增「報告顯示存款」列填「否/不顯示/隱藏/關」才隱藏
  cfg.showReportBalance = !kv["報告顯示存款"] || !/否|不顯示|不顯|隱藏|關/.test(kv["報告顯示存款"]);
  await save("site-config.json", cfg);
  // about.json
  const about = JSON.parse(await readFile(path.join(DATA_DIR, "about.json"), "utf8"));
  if (kv["班級介紹"]) about.intro = kv["班級介紹"];
  if (kv["老師的話"]) about.teacherWords = kv["老師的話"];
  if (kv["班級公約"]) about.rules = kv["班級公約"];
  // 班級公約圖片（「班級公約」那一列的圖片欄，可多張）
  const rulesRow = settingRows.find(r => r["項目"] === "班級公約");
  about.rulesImages = rulesRow ? await saveImages(rulesRow["圖片"], rulesRow._id) : [];
  // 班級幹部（名冊在學且有職務者；姓名去識別化後才公開，並帶出週薪連動獎懲制度）
  // 遮罩以「全班在學名單」為基準算，不能只拿有職務的人算——同名判斷的母體是全班，
  // 母體縮小會讓某些人拿到與非幹部同學相同的遮罩名。
  //
  // 職責內容（要做的事／可以決定的事／額外獎金／分組）一律來自「🎖️ 幹部職務定義」，
  // **不再存在名冊的「職務說明」欄**（2026-08-16 起停用）。理由：同一職務多人時，
  // 內容掛在每個學生身上會各存一份，老師改一個漏一個，班網就出現同職務兩種說法。
  const rosterRows = (await queryDataSource(DS.roster)).map(props);
  const maskMap = uniqueMaskNames(rosterRows.filter(r => r["在學"]).map(r => r["姓名"]));
  const roleDefs = new Map((await queryDataSource(DS.cadreRoles)).map(props)
    .filter(r => r["顯示"]).map(r => [String(r["職稱"]).trim(), r]));
  const missingRoles = new Set();
  about.cadres = rosterRows
    .filter(r => r["在學"] && String(r["職務"]).trim())
    .sort((a, b) => (a["座號"] || 0) - (b["座號"] || 0))
    .map(r => {
      const role = String(r["職務"]).trim();
      const d = roleDefs.get(role);
      if (!d) missingRoles.add(role);
      return {
        role,
        name: maskMap.get(String(r["姓名"]).trim()),
        group: d?.["組別"] ?? "",
        order: Number(d?.["排序"]) || 9999,
        desc: d?.["要做的事"] ?? "",
        authority: d?.["能管的事"] ?? "",
        bonus: d?.["額外獎金"] ?? "",
        // 幹部 8/27 才正式選出，在那之前名冊勾「職務預排」，班網在名字旁標「預排」。
        // 不標的話這份預排名單看起來就是定案，孩子與家長會當真。
        tentative: !!r["職務預排"],
        // 薪水以名冊為準（老師可個別調整），定義表的數字只當名冊沒填時的後備
        salary: r["週薪"] || Number(d?.["每週薪水"]) || 0,
      };
    });
  // 對不上就等於班網會出現一張沒有職責的空卡片——不中止同步（會讓整站停在舊版），但要吵
  if (missingRoles.size)
    console.warn(`⚠️ 這些職務在「🎖️ 幹部職務定義」查無（班網只會顯示職稱與人名）：${[...missingRoles].join("、")}`);
  await save("about.json", about);
}

// ── 日課表（課程節次由 Notion 管理；固定時段與配色在下方常數）──
const SCHEDULE_META = {
  periods: [
    { name: "晨掃", time: "07:40-08:00" },
    { name: "早自修", time: "08:00-08:35" },
    { name: "第一節", time: "08:40-09:20" },
    { name: "第二節", time: "09:30-10:10" },
    { name: "第三節", time: "10:30-11:10" },
    { name: "第四節", time: "11:20-12:00" },   // 2026-09-14 老師更正：原寫 11:10，實際 11:20 上課（11:10–11:20 為下課）
    { name: "午休", time: "12:30-13:30" },
    { name: "第五節", time: "13:40-14:20" },
    { name: "第六節", time: "14:30-15:10" },
    { name: "第七節", time: "15:20-16:00" },
  ],
  // 固定時段（非課程節次）；週三、週五半天，下午留空
  fixedRows: {
    "晨掃": ["晨掃", "晨掃", "晨掃", "晨掃", "晨掃"],
    "早自修": ["早自修", "朝會", "早自修", "早自修", "早自修"], // 朝會在週二
    "午休": ["午休", "午休", "", "午休", ""],
  },
  subjectColors: {
    "國語": "#FFF3E0", "數學": "#E3F2FD", "自然": "#E8F5E9", "社會": "#FFF8E1",
    "英語": "#F3E5F5", "英語(彈性)": "#F3E5F5", "體育": "#FFEBEE", "音樂": "#E0F7FA",
    "視覺藝術": "#FCE4EC", "玩美(彈性)": "#FCE4EC", "健康": "#F1F8E9",
    "資訊(彈性)": "#ECEFF1", "創意科技(彈性)": "#ECEFF1", "綜合": "#E8EAF6",
    "崑山活力Go(彈性)": "#FFEBEE", "本土語": "#FFF9C4",
    "午休": "#F5F5F5", "晨掃": "#F5F5F5", "早自修": "#FAFAF5", "朝會": "#FAFAF5",
  },
  notes: "週三、週五為半天課，中午 12:40 放學\n體育課請穿運動服與運動鞋，帶水壺，可帶運動飲料，若太陽太大，可準備墨鏡活動\n星期一、四穿運動服。星期二、五穿制服。星期三穿便服\n星期二實體升旗會進行服儀檢查，要戴帽子、指甲修剪整齊",
  /* 排課固定節數（老師提供，2026-08-07）。教學駕駛艙會拿它對一次日課表，對不上就標警示。
     為什麼要這道護欄：教學進度的節次對齊完全依賴日課表，日課表若被改錯（某科少排一節），
     那一科每週就會有一節進度默默掉進「彈性補充」，畫面上不會說哪裡不對。
     英語是「正課 1 節＋彈性 1 節」，兩者分開算，所以帶括號的名稱要照日課表原樣寫。
     這裡沒列到的科目（崑山活力Go、玩美、資訊等彈性課）不檢查，只在警示出現時附帶列出。 */
  weeklyRules: {
    "國語": 5, "數學": 4, "社會": 3, "自然": 3,
    "體育": 2, "視覺藝術": 2, "綜合": 2,
    "健康": 1, "音樂": 1, "本土語": 1,
    "英語": 1, "英語(彈性)": 1,
  },
};

/* 同節並排（2026-08-28）：一節課裡有部分學生被抽去上別的課（本土語分流、藝文分組），
   Notion 在同一列用「/」把科目、教師、教室各自並列（例：視覺藝術/本土語(布)）。
   拆分完全看「科目」切出幾段——只有科目有斜線才拆，
   所以「本土語（閩客手語）」那種一科三位老師不會被誤判成三科。
   第一段＝該節主課程（進度對齊與節數護欄只認它），其餘放進 parallel 給前台並排顯示。
   老師/教室段數比科目多時，多出來的併回最後一科，不靜默丟掉。 */
function splitCell(subject, teacher, room) {
  const cut = v => String(v ?? "").split("/").map(t => t.trim());
  const subs = cut(subject).filter(Boolean);
  const one = (v, i, n) => {
    const a = cut(v).filter(Boolean);
    return i === n - 1 ? a.slice(i).join("/") : (a[i] ?? "");
  };
  if (subs.length <= 1)
    return { subject: subs[0] ?? "", teacher: String(teacher ?? "").trim(), room: String(room ?? "").trim(), parallel: [] };
  const part = i => ({ subject: subs[i], teacher: one(teacher, i, subs.length), room: one(room, i, subs.length) });
  return { ...part(0), parallel: subs.slice(1).map((_, i) => part(i + 1)) };
}

async function syncSchedule() {
  const rows = (await queryDataSource(DS.schedule)).map(props).filter(r => r["顯示"]);
  const dayIdx = { "一": 0, "二": 1, "三": 2, "四": 3, "五": 4 };
  const cells = {}; // "第一節-0" → {subject, teacher, room}
  for (const r of rows) {
    const d = dayIdx[r["星期"]];
    if (d === undefined || !r["節次"]) continue;
    cells[`${r["節次"]}-${d}`] = splitCell(r["科目"], r["教師"], r["教室"]);
  }
  const table = SCHEDULE_META.periods.map(p =>
    SCHEDULE_META.fixedRows[p.name] ||
    [0, 1, 2, 3, 4].map(d => cells[`${p.name}-${d}`] || ""));
  await save("schedule.json", {
    periods: SCHEDULE_META.periods,
    table,
    subjectColors: SCHEDULE_META.subjectColors,
    notes: SCHEDULE_META.notes,
    weeklyRules: SCHEDULE_META.weeklyRules,
  });
}

// ── 學生學習報告（隱私：用該生查詢碼 AES-GCM 加密後才發布；前台輸入座號＋查詢碼解密）──
const b64 = buf => Buffer.from(buf).toString("base64");

async function encryptReport(plainObj, code, seat) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const baseKey = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(`${seat}:${code}`), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" },
    baseKey, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(plainObj)));
  return { v: 1, salt: b64(salt), iv: b64(iv), data: b64(data) };
}

// 頭貼不落地成公開檔案，改抓成 base64 放進加密內容裡
async function avatarDataURL(files) {
  const f = (files || [])[0];
  if (!f?.url) return "";
  try {
    const res = await fetch(f.url);
    if (!res.ok) return "";
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 400 * 1024) { console.warn("⚠️ 頭貼超過 400KB，略過（請用小圖）"); return ""; }
    const ext = (f.url.split("?")[0].match(/\.(jpe?g|png|gif|webp)$/i) || [, "jpeg"])[1].toLowerCase().replace("jpg", "jpeg");
    return `data:image/${ext};base64,${buf.toString("base64")}`;
  } catch { return ""; }
}

// 各座號的理財概況（帳本金額加總；供學習報告「理財表現」顯示，隨報告一起加密）
// 回傳 { [座號]: { balance, income, expense, xp } }
//   income＝收入(正)總和、expense＝支出(負)總和之絕對值
//   xp    ＝**累積經驗值**：只加總「薪水」與「獎勵金」的正數，只增不減（見下）
//
// XP（2026-08-14 雙貨幣制）：
//   崑山幣是流動資產，花掉就少；XP 是年輪，記錄「這學期做過多少好事、扛過多少責任」，
//   消費與扣點都不會讓它變少，所以拿來當解鎖條件才公平——不會因為買了東西就失去資格。
//
// **XP 分兩條軌**（2026-08-14 擴充，讓在校的每一種行為都有數值回饋）：
//   責任 XP（薪水）＝幹部週薪＋打掃薪水（依次）＋午餐工作（依次）＋班級常規獎勵（以日計）
//   貢獻 XP（獎勵金）＝正向行為（量尺 ×5）＋亮點（×10）＋國數社平均進步獎（+5）
//   總 XP＝兩者相加。
//
// 為什麼要拆兩條：薪水類幾乎是「有來上學、有把本分做完」就會穩定累積，
// 全部混在一起算，XP 就變成「出席時數」，職務公會的門檻也就變成「熬到就有」。
// 拆開之後，職務可以要求「總 XP 到門檻**且**貢獻 XP 也到門檻」——光出席拿不到。
//
// 不計入 XP 的：
//   ·「調整」——那是補正／更正用的類型，計入等於 XP 可以人工灌水。
//   ·「利息」——利息是餘額的函數，計入就變成「越有錢 XP 漲越快」；
//     2026-08-14 起利息機制本身也停用，只留歷史帳。
//   ·「消費」「懲罰金」——負數本來就不加，而且 XP 只增不減，扣點不會讓它變少。
const XP_DUTY_TYPES = new Set(["薪水"]);        // → 責任 XP
const XP_MERIT_TYPES = new Set(["獎勵金"]);     // → 貢獻 XP

// XP 稱號階梯（以總 XP 計）。**只出現在該生自己的加密報告裡**，不做全班排行——
// XP 只增不減、公開排序等於一張永遠追不上的排行榜，與「成績不排名」是同一個道理。
// 門檻依「一學期 20 週、責任 XP 約 45–55／週」估算：
//   一學期只把本分做好 ≈ 900–1100；再加上穩定的正向表現 ≈ 1400–2000。
const XP_TITLES = [
  { min: 0,    emoji: "🌱", name: "新芽" },
  { min: 300,  emoji: "⭐", name: "小星星" },
  { min: 700,  emoji: "🌟", name: "閃耀之星" },
  { min: 1200, emoji: "💫", name: "超新星" },
  { min: 1800, emoji: "🏆", name: "星際隊長" },
];

function xpTitleOf(xp) {
  const n = Math.max(0, Math.round(Number(xp) || 0));
  let i = 0;
  while (i + 1 < XP_TITLES.length && n >= XP_TITLES[i + 1].min) i++;
  const cur = XP_TITLES[i], next = XP_TITLES[i + 1] || null;
  return {
    emoji: cur.emoji, name: cur.name,
    next: next ? `${next.emoji} ${next.name}` : "",
    toNext: next ? next.min - n : 0,
  };
}

async function bankFinanceBySeat() {
  const roster = (await queryDataSource(DS.roster)).map(props)
    .filter(r => r["在學"] && r["座號"] !== "");
  const byPageId = Object.fromEntries(roster.map(r => [r._id, r]));
  const txRows = (await queryDataSource(DS.bank)).map(props)
    .filter(r => r["學生"]?.length && r["金額"] !== "");
  const fin = {};
  for (const t of txRows) {
    const stu = byPageId[t["學生"][0]];
    if (!stu) continue;
    const seat = Number(stu["座號"]);
    const amt = Math.round(Number(t["金額"]) || 0);
    const f = fin[seat] ||= { balance: 0, income: 0, expense: 0, xp: 0, xpDuty: 0, xpMerit: 0 };
    f.balance += amt;
    if (amt >= 0) f.income += amt; else f.expense += -amt;
    const type = t["類型"] || "";
    if (amt > 0 && XP_DUTY_TYPES.has(type)) { f.xpDuty += amt; f.xp += amt; }
    if (amt > 0 && XP_MERIT_TYPES.has(type)) { f.xpMerit += amt; f.xp += amt; }
  }
  return fin;
}

// 期間字串 → 週次序號（「第X週」，支援國字一~九十與阿拉伯數字，1~99）；無法解析回傳 9998。
// 成長曲線依此排序，才不會受 Notion 列建立順序影響（第五週→第十週→第十五週→第二十週）。
function periodWeek(period) {
  const s = String(period || "");
  const ar = s.match(/第\s*(\d+)\s*週/);
  if (ar) return Number(ar[1]);
  const m = s.match(/第\s*([零一二三四五六七八九十兩]+)\s*週/);
  if (!m) return 9998;
  const cn = { 零: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const t = m[1];
  const i = t.indexOf("十");
  if (i === -1) return cn[t[0]] ?? 9998;
  const tens = i === 0 ? 1 : (cn[t[0]] ?? 0);
  const rest = t.slice(i + 1);
  return tens * 10 + (rest ? (cn[rest[0]] ?? 0) : 0);
}

// 🎨 學生作品集：發布勾選者依座號分組，只隨該生報告 AES 加密發布——家長輸入座號＋查詢碼解密後才看得到。
// 照片兩種來源：
//   ① Drive 外部連結 → 照舊只存網址（前端轉縮圖網址），不落地。
//   ② Notion 內建上傳 → 網址一小時就過期，必須落地；但作品屬個資，不能放公開的 uploads/。
//      改成每張各自 AES-GCM 加密成 data/report-works/<id>.bin，金鑰與 iv 只寫進該生的加密報告（2026-09-24）。
//      金鑰由圖片內容雜湊導出：同一張圖每次同步產生同一個檔，不會每跑一次就在 git 多一份二進位檔。
const WORKS_DIR = path.join(DATA_DIR, "report-works");

async function saveEncryptedWork(url, pageId, i) {
  try {
    const res = await fetch(url);
    if (!res.ok) { console.warn(`⚠️ 作品照片下載失敗（${res.status}）`); return null; }
    let buf = Buffer.from(await res.arrayBuffer());
    const base = `${pageId.replace(/-/g, "").slice(-12)}-${i}`;
    if (isHeif(buf)) {
      const jpg = heicToJpg(buf, `work-${base}`);
      if (!jpg) { console.warn("⚠️ 作品照片 HEIC 轉 JPG 失敗，略過"); return null; }
      buf = jpg;
    }
    const kind = sniffImage(buf);
    if (!kind) { console.warn("⚠️ 作品照片不是圖片，略過"); return null; }
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",
      Buffer.concat([Buffer.from("classos-work|"), buf])));
    const iv = digest.slice(0, 12);
    const key = await crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt"]);
    const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, buf);
    const name = `${base}.bin`;
    writeFileSync(path.join(WORKS_DIR, name), Buffer.from(data));
    return { enc: `data/report-works/${name}`, k: b64(digest), iv: b64(iv),
             type: kind === "jpg" ? "image/jpeg" : `image/${kind}` };
  } catch (e) {
    console.warn(`⚠️ 作品照片處理失敗（${e.message}）`);
    return null;
  }
}

// ✍️ 作文原稿照片（2026-10-15 老師要求，便於對照 AI 辨識的原文）：與作品照片同一套 AES 加密，
//    存 data/report-works/<頁id末12碼>-e<序>.bin，金鑰只寫進該生加密報告。必須在 portfolioBySeat() 清空資料夾之後呼叫。
async function essayPhotos(r) {
  const out = [];
  let i = 0;
  for (const f of r["作文_原稿"] || []) {
    if (!f.url) continue;
    const w = await saveEncryptedWork(f.url, r._id, `e${i++}`);
    if (w) out.push(w);
  }
  return out;
}

async function portfolioBySeat() {
  if (!DS.portfolio) return {};
  rmSync(WORKS_DIR, { recursive: true, force: true });
  await mkdir(WORKS_DIR, { recursive: true });
  try {
    const rows = (await queryDataSource(DS.portfolio)).map(props).filter(r => r["發布"]);
    const by = {};
    for (const r of rows) {
      const seat = Number(r["座號"]);
      if (!seat) continue;
      const photos = [];
      let i = 0;
      for (const f of r["照片"] || []) {
        if (!f.url) continue;
        if (/drive\.google\.com/.test(f.url)) { photos.push(f.url); continue; }
        const w = await saveEncryptedWork(f.url, r._id, i++);
        if (w) photos.push(w);
      }
      (by[seat] ||= []).push({
        title: r["作品"] || "作品",
        subject: r["類型"] || "",
        caption: r["說明"] || "",
        date: r["日期"]?.start || "",
        week: periodWeek(r["週次"]), // 空白/假期 → 9998，只出現在期末作品牆
        photos,
      });
    }
    for (const list of Object.values(by)) list.sort((a, b) => a.date.localeCompare(b.date));
    return by;
  } catch (e) {
    console.warn(`⚠️ 作品集同步略過（${e.message}）`); // 防禦：作品集出錯不拖垮報告同步
    return {};
  }
}

// 🧪 創造提案（SPEC_創造提案線上版 §6）：狀態≠草稿者依座號分組，只隨該生學習報告加密發布。
// PROPOSAL_SNIPPETS 收集所有提案（含草稿）的文字，同步結尾 guardProposalLeak() 掃公開 data/，命中即中止（U42）。
const PROPOSAL_SNIPPETS = new Set();
async function proposalsBySeat() {
  if (!DS.proposals) return {};
  try {
    const rows = (await queryDataSource(DS.proposals)).map(props);
    const TEXT_KEYS = ["提案名稱", "問題", "點子", "好處", "困難與解決", "成功標準", "需要協助",
      "實際做法", "試行前", "試行後", "同學回饋", "反思", "命名候選", "計畫審核意見", "成果裁決意見"];
    for (const r of rows) for (const k of TEXT_KEYS) {
      const t = String(r[k] || "").trim();
      if (t.length >= 8) PROPOSAL_SNIPPETS.add(t.slice(0, 40)); // 短字（達到、新常規）會誤判，不收
    }
    const by = {};
    for (const r of rows) {
      const seat = Number(r["座號"]);
      const status = r["狀態"] || "草稿";
      if (!seat || status === "草稿") continue;
      (by[seat] ||= []).push({
        name: r["提案名稱"] || "（未命名提案）",
        type: r["類型"] || "",
        status,
        trial: [r["試行起"]?.start, r["試行迄"]?.start].filter(Boolean).map(d => d.slice(0, 10)),
        problem: r["問題"] || "", idea: r["點子"] || "", criteria: r["成功標準"] || "",
        achieve: r["達成"] || "", before: r["試行前"] || "", after: r["試行後"] || "",
        reflection: r["反思"] || "",
        namingName: status === "成果通過" ? (r["命名候選"] || "") : "",
        planComment: r["計畫審核意見"] || "", resultComment: r["成果裁決意見"] || "",
        naming: !!r["命名權已頒"],
        created: r._created,
      });
    }
    for (const list of Object.values(by)) list.sort((a, b) => a.created.localeCompare(b.created));
    return by;
  } catch (e) {
    // 防禦：DB 還沒分享給 integration（404）時不拖垮整個同步，只是報告暫時沒有提案區
    console.warn(`⚠️ 創造提案同步略過（${e.message.slice(0, 120)}）`);
    return {};
  }
}

// 公開輸出零洩漏護欄：掃 data/ 底下所有 json（加密檔是 base64，不會誤中）
async function guardProposalLeak() {
  if (!PROPOSAL_SNIPPETS.size) return;
  const files = [];
  const walk = async dir => {
    for (const ent of await readdir(dir, { withFileTypes: true })) {
      const fp = path.join(dir, ent.name);
      if (ent.isDirectory()) { if (ent.name !== "uploads") await walk(fp); }
      else if (ent.name.endsWith(".json")) files.push(fp);
    }
  };
  await walk(DATA_DIR);
  for (const f of files) {
    const body = await readFile(f, "utf8");
    const hit = [...PROPOSAL_SNIPPETS].find(t => body.includes(t));
    if (hit) throw new Error(`創造提案防漏：${path.relative(DATA_DIR, f)} 出現提案文字，中止同步（班網維持上一版）`);
  }
  console.log(`🔒 創造提案防漏檢查通過（${PROPOSAL_SNIPPETS.size} 段文字 × ${files.length} 個公開檔）`);
}

const SEL_ABILITIES = ["自我覺察", "自我管理", "社會覺察", "人際技巧", "負責任決策"];

// 學習報告「本週課程重點」（全班共同，2026-10-02 老師裁定）：正本在 📰 班級週報 每週一列的「課程重點-國語／數學／社會」，
// 不論週報發布與否都讀（課程內容本身無個資；只會出現在已勾發布的學習報告裡）。老師改週報那一格＝全班報告一起改。
// 週報的週次是國字（四上第五週），報告期間是數字（四上第5週）→ 用「學期前綴＋週數」對齊。
const weekKey = s => { const m = String(s || "").match(/(\S{2})第/); return m ? `${m[1]}|${periodWeek(s)}` : null; };
async function courseFocusByWeek() {
  const out = {};
  for (const r of (await queryDataSource(DS.weekly)).map(props)) {
    const k = weekKey(r["週次"]);
    const f = Object.fromEntries(["國語", "數學", "社會"].map(s => [s, String(r[`課程重點-${s}`] || "").trim()]).filter(([, v]) => v));
    if (k && Object.keys(f).length) out[k] = f;
  }
  return out;
}

// ── 📈 平時評量（BT 線，老師 2026-10-17 定案）：每生國數社平時考，只隨該生加密報告發布 ──
// 規則正本 scripts/classos/lib/term-quiz.mjs（與 f48／f49 算平考同一支，U83）。
// 即時顯示（老師 2026-10-30 改裁定，原「只顯示已發布週次」廢止）：截止日＝同步當天（臺灣日期），
// 平時考一入紀錄庫、下次同步就出現，不等週五發布。學期依今天所在學期判定（查不到才退回最後一份已發布週報那學期）。
// 期中考後、期末階段還沒有平時考 → 續顯示期中階段（老師 2026-11-05 裁定）。
// 仍須該生至少有一份已發布報告（分頁掛在他的加密報告裡）；範圍內沒有平時考 → 不放（前端不顯示這個分類）。
// DI 線 v3.1（老師 2026-11-07）：「📈 平時評量」＋「📝 期中評量」合併為「📈 學習評量」，輸出 report.evals＝[每學期一筆]，
// 四段（①期中前平時卷 ②期中考 ③期末前平時卷 ④期末考）都保留；trail／summary 規則正本 scripts/classos/lib/term-trail.mjs。
// 不放全班平均、不排名；不進任何公開 data/*.json。
async function quizBySeat(roster, bySeat) {
  let weeksFile, calendar;
  try {
    weeksFile = JSON.parse(await readFile(path.join(DATA_DIR, "weeks.json"), "utf8"));
    calendar = JSON.parse(await readFile(path.join(DATA_DIR, "calendar.json"), "utf8"));
  } catch { console.warn("⚠️ 平時評量：讀不到 weeks.json／calendar.json，略過"); return {}; }
  const recs = [];
  let cursor;
  do {
    const filter = { and: [{ property: "類別", select: { equals: "評量" } },
      ...(CURRENT_YEAR ? [{ property: "學年", select: { equals: CURRENT_YEAR } }] : [])] };
    const res = await notionFetch(`https://api.notion.com/v1/data_sources/${DS.log}/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, "Notion-Version": "2025-09-03", "Content-Type": "application/json" },
      body: JSON.stringify({ page_size: 100, filter, ...(cursor ? { start_cursor: cursor } : {}) }),
    });
    if (!res.ok) throw new Error(`Notion API ${res.status}（紀錄庫評量）：${await res.text()}`);
    const json = await res.json();
    recs.push(...json.results.map(props));
    cursor = json.has_more ? json.next_cursor : undefined;
  } while (cursor);
  const seatOfId = new Map(roster.map(r => [r._id, Number(r["座號"])]));
  const quizzesOf = new Map();
  const examOf = new Map(); // 定期評量（DG 線；DI 線起含期末考）：紀錄庫評量名稱＝期中考／期末考的列，不算平時考
  const allQ = [], allExam = [];
  for (const r of recs) {
    const base = { date: r["日期"]?.start, category: r["類別"], subject: r["科目"], score: r["分數"], name: r["評量名稱"], desc: r["事件描述"] };
    const t = toTermExam(base);
    if (t && !t.manual) {
      t.name = t.name.replace(/\s+/g, "");
      t.errors = String(r["錯題"] || "").trim();
      allExam.push(t);
      for (const id of r["學生"] || []) {
        const seat = seatOfId.get(id);
        if (seat != null) (examOf.get(seat) || examOf.set(seat, []).get(seat)).push(t);
      }
    }
    const q = toQuiz(base);
    if (!q || q.manual) continue;
    q.errors = String(r["錯題"] || "").trim(); // BY 線：錯題碼（錯題表登記的平時卷才有）
    allQ.push(q);
    for (const id of r["學生"] || []) {
      const seat = seatOfId.get(id);
      if (seat != null) (quizzesOf.get(seat) || quizzesOf.set(seat, []).get(seat)).push(q);
    }
  }
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // 臺灣日期（截止日與開放日閘門）
  const nowTerm = (weeksFile.學期 || []).find(t => today >= t.開學日 && today <= t.休業日);
  const nowWeek = nowTerm?.週?.find(w => today >= w.起 && today <= w.迄);
  const weekOf = period => {
    const t = (String(period || "").match(/(\S{2})第/) || [])[1], n = periodWeek(period);
    const term = (weeksFile.學期 || []).find(x => x.學期名稱 === t);
    const w = term?.週?.find(x => x.週次 === n);
    return w ? { term, w } : null;
  };
  const exams = await quizExams();
  // 錯題表考卷選單標「已上傳」（老師 2026-10-26）：只輸出卷 id 與紀錄庫已有錯題碼（或缺考）的人數，不含座號、分數
  if (exams.length) {
    const uploaded = {};
    for (const q of [...allQ, ...allExam]) {
      if (!q.errors && !q.absent) continue;
      const e = matchExam(exams, q);
      if (e) uploaded[e.id] = (uploaded[e.id] || 0) + 1;
    }
    await save("quiz-status.json", { updated: new Date().toISOString(), uploaded });
  }
  const cards = await reviewCards();
  const hasCard = (subject, name) => cards.some(c => c.subject === subject && c.name === name);
  const manual = [];
  // 一份卷（平時卷或期中／期末考）→ 錯題分析；對不到卷或錯題碼有問題＝需人工、不出分析。同一份卷只算一次。
  const analysisMemo = new Map();
  const analysisOf = q => {
    if (analysisMemo.has(q)) return analysisMemo.get(q);
    let item = null;
    const e = matchExam(exams, q);
    if (!e) manual.push(`${q.subject}「${q.name}」對不到📝平時卷`);
    else {
      const res = analyze(e.exam, q.errors, q.score);
      if (res.manual) manual.push(`${q.subject}「${q.name}」${res.manual}`);
      else {
        item = reportItem({ subject: q.subject, name: q.name, date: q.date, open: e.open, paper: e.paper,
          review: e.review ? { label: "整課觀念複習", href: e.review } : null }, res, today, hasCard);
        const prac = practiceFor(e.exam, item, hasCard); // ✏️ 線上加強練習：成績一入紀錄庫就開放（老師 2026-12-23）
        if (prac?.manual) manual.push(`${q.subject}「${q.name}」${prac.manual}`);
        else if (prac) item.prac = prac;
        for (const k of missingCards(item)) manual.push(`${q.subject}「${k}」沒有上架的📚觀念複習卡（報告不放連結）`);
      }
    }
    analysisMemo.set(q, item);
    return item;
  };
  const analysisList = list => list.filter(q => q.errors && !q.absent).map(analysisOf).filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date));
  const avgOf = list => Object.fromEntries(Object.entries(summarize(list).subjects).map(([k, v]) => [k, v.avg]));
  const updated = { label: nowWeek ? `第 ${nowWeek.週次} 週` : "今天", date: today };
  // 平時卷版型（① ③ 共用，沿用 BT 線 📈 平時評量）；prevAvg＝③ 才有的「期中前平時卷平均」
  const quizSeg = (list, stage, r, prevAvg) => {
    if (!list.length) return null;
    const sum = summarize(list);
    return { stage, from: r.from, to: r.to, subjects: sum.subjects, others: sum.others,
      tip: reviewTip(sum.subjects, stage), prevAvg, analysis: analysisList(list) };
  };
  // 定期考版型（② ④ 共用，沿用 DG 線 📝 期中評量）：對照該段平時卷
  const examSeg = (rows, quizList, name) => {
    const data = termExamData(rows.map(t => ({ subject: t.subject, date: t.date, score: t.score, absent: t.absent,
      item: t.errors && !t.absent ? analysisOf(t) : null })), analysisList(quizList), avgOf(quizList));
    return data ? { name, ...data } : null;
  };
  // 一位學生一個學期 → 📈 學習評量（DI 線 v3.1，老師 2026-11-07 定案）：四段都保留輸出，前端四格階段列切換。
  // 截止日＝今天（老師 2026-10-30：平時考一入紀錄庫、下次同步就出現）；期末階段今天還沒到＝③ 空。
  const termEval = (s, term) => {
    const termLabel = `${term.學年}${term.學期}`;
    const mid = quizRange(calendar, weeksFile, termLabel, "期中");
    const fin = quizRange(calendar, weeksFile, termLabel, "期末");
    if (mid.error) return null;
    const clip = r => ({ from: r.from, to: today < r.to ? today : r.to });
    const r1 = clip(mid), r3 = !fin.error && today >= fin.from ? clip(fin) : null;
    const mine = quizzesOf.get(s.seat) || [];
    const s1 = mine.filter(q => inRange(q, r1)), s3 = r3 ? mine.filter(q => inRange(q, r3)) : [];
    // 定期評量列用評量名稱分期中／期末，用學期範圍分上下學期（下學期也叫期中考）
    const rows = name => (examOf.get(s.seat) || []).filter(t => t.name === name && t.date >= term.開學日 && t.date <= term.休業日)
      .sort((a, b) => a.date.localeCompare(b.date) || a.subject.localeCompare(b.subject));
    const midE = examSeg(rows("期中考"), s1, "期中考"), finE = examSeg(rows("期末考"), s3, "期末考");
    const seg1 = quizSeg(s1, "期中", r1, null), seg3 = r3 ? quizSeg(s3, "期末", r3, avgOf(s1)) : null;
    if (!seg1 && !seg3 && !midE && !finE) return null;
    const trail = trailOf({ s1, mid: midE, s3, fin: finE });
    return { term: term.學期名稱, termLabel, updated, trail, s1: seg1, mid: midE, s3: seg3, fin: finE,
      summary: termSummary(trail, midE, finE) };
  };
  const evals = {};
  for (const s of Object.values(bySeat)) {
    const pub = s.periods.filter(p => p.reportType === "每週").map(p => weekOf(p.period)).filter(Boolean)
      .sort((a, b) => a.w.迄.localeCompare(b.w.迄));
    const last = pub[pub.length - 1];
    if (!last) continue;
    // 今天所在學期（查不到＝寒暑假，退回最後一份已發布週報那學期）＋每份期末總報告的學期（🎓 學期總結要用那學期的軌跡）
    const terms = new Map();
    const cur = nowTerm || last.term;
    terms.set(cur.學期名稱, cur);
    for (const p of s.periods) if (p.reportType === "期末總報告") {
      const t = (weeksFile.學期 || []).find(x => String(p.period || "").includes(x.學期名稱));
      if (t) terms.set(t.學期名稱, t);
      else manual.push(`期末總報告期間「${p.period}」看不出是哪個學期（學期總結不放評量軌跡）`);
    }
    const list = [...terms.values()].sort((a, b) => a.開學日.localeCompare(b.開學日)).map(t => termEval(s, t)).filter(Boolean);
    if (list.length) evals[s.seat] = list;
  }
  const n = k => Object.values(evals).filter(l => l[l.length - 1][k]).length;
  console.log(`  ↳ 學習評量：紀錄庫評量 ${recs.length} 筆，${Object.keys(evals).length} 位學生有分頁（期中前 ${n("s1")}、期中考 ${n("mid")}、期末前 ${n("s3")}、期末考 ${n("fin")}）`);
  // 公開 repo 的 Actions log 看得到：只印卷名與原因，不印座號與分數
  if (manual.length) console.warn(`⚠️ 錯題分析需人工 ${new Set(manual).size} 筆（該生該卷不出分析）：\n    ${[...new Set(manual)].join("\n    ")}`);
  return evals;
}

// ── 🔍 錯題分析的卷（BY 線，老師 2026-10-18 裁定）：讀「📝 平時卷」庫，題目結構與答案在頁面內文第一個 json 程式碼框。
// 只在記憶體裡用，不寫進任何 data/*.json；讀不到（整合未授權、JSON 壞掉）就略過該卷，不讓整個同步失敗。
async function quizExams() {
  let rows;
  try { rows = await queryDataSource(DS.quizExams); }
  catch (e) { console.warn(`⚠️ 讀不到📝平時卷庫，本次不出錯題分析：${String(e.message).slice(0, 120)}`); return []; }
  const out = [];
  for (const page of rows) {
    const r = props(page);
    try {
      // 走 blockChildren 的 429／5xx 重試（10/27 同步限流略過 2 份卷，錯題分析需人工 54 筆）
      const code = (await blockChildren(page.id)).find(b => b.type === "code");
      if (!code) throw new Error("頁面內文沒有 json 程式碼框");
      const exam = JSON.parse(code.code.rich_text.map(t => t.plain_text).join(""));
      if (exam.format !== "quiz-exam/1") throw new Error("format 不是 quiz-exam/1");
      out.push({ id: r["卷id"], subject: r["科目"], name: r["名稱"], open: r["解答開放日"]?.start?.slice(0, 10) || "",
        paper: r["試卷連結"] || "", review: r["觀念複習連結"] || "", exam });
    } catch (e) { console.warn(`⚠️ 📝平時卷「${r["卷id"]}」略過：${e.message}`); }
  }
  console.log(`  ↳ 📝平時卷：${out.length} 份`);
  return out;
}

// ── 📚 觀念複習卡（BY 線，老師 2026-10-18 定案範本 ClassOS_v3.5_藍圖/觀念複習卡與錯題公開_範本.html）──
// 一列＝一個知識點；卡名＝平時卷知識點名稱一字不差（報告靠它配對連結）。只讀「狀態＝上架」。
// 內文三段（重點整理／例題示範／自我檢查，答案放摺疊）原樣轉成 rich text 片段，前端 review.html 畫。
// 無個資、不含平時卷原題，公開輸出 data/review-cards.json。卡片是跨學年資產：學年只檢查漏填、不過濾。
const REVIEW_SUBJECTS = ["國語", "數學", "社會"];
let _reviewCards;
function reviewCards() { return (_reviewCards ||= loadReviewCards()); }
async function blockChildren(id) {
  const out = [];
  let cursor;
  do {
    let res;
    for (let i = 0; i <= 3; i++) { // 429／5xx 重試（10/26 限流漏掉 3 張上架卡，公開複習卡頁少卡）
      res = await fetch(`https://api.notion.com/v1/blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`, {
        headers: { Authorization: `Bearer ${TOKEN}`, "Notion-Version": "2025-09-03" },
      });
      if (res.ok || (res.status !== 429 && res.status < 500) || i === 3) break;
      await new Promise(r => setTimeout(r, Number(res.headers.get("retry-after")) * 1000 || 1000 * 2 ** i));
    }
    if (!res.ok) throw new Error(`Notion API ${res.status}`);
    const json = await res.json();
    out.push(...json.results);
    cursor = json.has_more ? json.next_cursor : undefined;
  } while (cursor);
  return out;
}
// rich text → [[文字, 1＝粗體]]，相鄰同樣式併成一段
const rtSegs = arr => (arr || []).reduce((acc, t) => {
  const b = t.annotations?.bold ? 1 : 0, last = acc[acc.length - 1];
  if (last && (last[1] || 0) === b) last[0] += t.plain_text; else acc.push(b ? [t.plain_text, 1] : [t.plain_text]);
  return acc;
}, []);
async function cardBlocks(id, depth = 0) {
  const out = [];
  for (const b of await blockChildren(id)) {
    const rt = b[b.type]?.rich_text;
    const kids = b.has_children && depth < 2 ? await cardBlocks(b.id, depth + 1) : [];
    if (/^heading_[123]$/.test(b.type)) out.push({ h: rtSegs(rt).map(x => x[0]).join("").trim() });
    else if (b.type === "paragraph") { if (rtSegs(rt).length) out.push({ p: rtSegs(rt) }); out.push(...kids); }
    else if (b.type === "bulleted_list_item") out.push({ ul: rtSegs(rt), ...(kids.length ? { kids } : {}) });
    else if (b.type === "numbered_list_item") out.push({ ol: rtSegs(rt), ...(kids.length ? { kids } : {}) });
    else if (b.type === "toggle") out.push({ toggle: rtSegs(rt), kids });
    else if (b.type === "quote" || b.type === "callout") out.push({ p: rtSegs(rt) }, ...kids);
  }
  return out;
}
async function loadReviewCards() {
  let rows;
  try { rows = await queryDataSource(DS.reviewCards); }
  catch (e) { console.warn(`⚠️ 讀不到📚觀念複習卡庫，本次不出複習卡：${String(e.message).slice(0, 120)}`); return []; }
  const byKey = new Map();
  for (const page of rows) {
    const r = props(page);
    const name = String(r["卡名"] || "").trim();
    if (r["狀態"] !== "上架" || !name || !REVIEW_SUBJECTS.includes(r["科目"])) continue;
    try {
      const blocks = await cardBlocks(page.id);
      const sections = [];
      for (const b of blocks) {
        if (b.h != null) sections.push({ title: b.h, blocks: [] });
        else (sections[sections.length - 1] || sections[sections.push({ title: "", blocks: [] }) - 1]).blocks.push(b);
      }
      const card = { subject: r["科目"], name, year: yearOf(page), term: r["年級學期"] || "", lessons: r["相關課次"] || [],
        href: /^https:\/\//.test(r["教學頁連結"] || "") ? r["教學頁連結"] : "", sections };
      const key = `${card.subject}｜${name}`;
      const prev = byKey.get(key);
      if (prev) console.warn(`⚠️ 📚觀念複習卡「${card.subject}・${name}」有兩張上架，取學年較新的一張`);
      if (!prev || String(card.year) > String(prev.year)) byKey.set(key, card);
    } catch (e) { console.warn(`⚠️ 📚觀念複習卡「${name}」略過：${e.message}`); }
  }
  return [...byKey.values()].sort((a, b) => REVIEW_SUBJECTS.indexOf(a.subject) - REVIEW_SUBJECTS.indexOf(b.subject)
    || String(a.lessons[0] || "").localeCompare(String(b.lessons[0] || ""), "zh-Hant", { numeric: true }) || a.name.localeCompare(b.name, "zh-Hant"));
}
async function syncReviewCards() {
  const cards = await reviewCards();
  await save("review-cards.json", { subjects: REVIEW_SUBJECTS.filter(s => cards.some(c => c.subject === s)), cards });
}

// ── 📋 課堂作答弱點分析（CG 線 P2d，老師 2026-10-23 範本定案）──
// 撈紀錄庫「類別＝課堂表現、事件描述含『課堂作答』」的作答明細；規則正本 scripts/classos/lib/assess-weak.mjs（U83）。
// 結果只進加密檔：學生報告每週期別的 assess（查詢碼加密）、教師儀表板 assess（教師口令加密）；不寫任何公開 JSON（U42）。
// 報告與儀表板並行呼叫，共用同一次查詢（快取 promise）。
let _assessRows;
function assessRows() { return (_assessRows ||= loadAssessRows()); }
async function loadAssessRows() {
  const seatOfId = new Map((await queryDataSource(DS.roster)).map(props)
    .filter(r => r["在學"] && r["座號"] !== "").map(r => [r._id, Number(r["座號"])]));
  const recs = [];
  let cursor;
  do {
    const filter = { and: [{ property: "類別", select: { equals: "課堂表現" } }, { property: "事件描述", title: { contains: "課堂作答" } },
      ...(CURRENT_YEAR ? [{ property: "學年", select: { equals: CURRENT_YEAR } }] : [])] };
    const res = await notionFetch(`https://api.notion.com/v1/data_sources/${DS.log}/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, "Notion-Version": "2025-09-03", "Content-Type": "application/json" },
      body: JSON.stringify({ page_size: 100, filter, ...(cursor ? { start_cursor: cursor } : {}) }),
    });
    if (!res.ok) throw new Error(`Notion API ${res.status}（紀錄庫課堂作答）：${await res.text()}`);
    const json = await res.json();
    recs.push(...json.results.map(props));
    cursor = json.has_more ? json.next_cursor : undefined;
  } while (cursor);
  const rows = [], skip = {};
  for (const r of recs) { const x = rowFromRecord(r, seatOfId); if (x.skip) skip[x.skip] = (skip[x.skip] || 0) + 1; else rows.push(x); }
  // 公開 repo 的 Actions log 看得到：只印筆數與原因，不印座號
  console.log(`  ↳ 課堂作答：紀錄庫 ${recs.length} 筆，可分析 ${rows.length} 筆` + (Object.keys(skip).length ? `；略過 ${Object.entries(skip).map(([k, n]) => `${k}×${n}`).join("、")}` : ""));
  return rows;
}

async function syncReports() {
  const SUBJECTS = ["國語", "數學", "社會", "人際互動", "生活技能"];
  const focusByWeek = await courseFocusByWeek();
  const finance = await bankFinanceBySeat();
  const works = await portfolioBySeat();
  const proposals = await proposalsBySeat();
  // 姓名/查詢碼/頭貼一律以名冊為準（單一來源）；報告列只需 座號＋內容欄
  const roster = (await queryDataSource(DS.roster)).map(props)
    .filter(r => r["在學"] && r["座號"] !== "" && String(r["查詢碼"]).trim());
  const rosterBySeat = Object.fromEntries(roster.map(r => [Number(r["座號"]), r]));
  // 排序：期末總報告永遠在最後（概覽預設顯示最後一列＝總報告，且成長曲線只取每週列）；
  // 每週列依「第X週」週次序號排序（避免建立順序造成成長曲線鋸齒），同週次退回建立時間。
  const rows = (await queryDataSource(DS.reports)).map(props)
    .filter(r => r["發布"] && r["座號"] !== "")
    .sort((a, b) => {
      // 類型排序：每週(0) → 作文批改(1) → 期末總報告(2)（總報告永遠最後）
      const rank = t => (t === "期末總報告" ? 2 : t === "作文批改" ? 1 : 0);
      const at = rank(a["報告類型"]), bt = rank(b["報告類型"]);
      if (at !== bt) return at - bt;
      // 作文批改的期間是日期字串，直接字典序＝時間序
      if (at === 1) {
        const c = String(a["期間"] || "").localeCompare(String(b["期間"] || ""));
        if (c) return c;
        return a._created.localeCompare(b._created);
      }
      const aw = periodWeek(a["期間"]), bw = periodWeek(b["期間"]);
      if (aw !== bw) return aw - bw;
      return a._created.localeCompare(b._created);
    });

  const bySeat = {};
  let skipped = 0;
  for (const r of rows) {
    const seat = Number(r["座號"]);
    const stu = rosterBySeat[seat];
    if (!stu) { skipped++; continue; } // 名冊查無（非在學或缺查詢碼）
    const s = bySeat[seat] ||= {
      seat, name: stu["姓名"], code: String(stu["查詢碼"]).trim(),
      avatar: await avatarDataURL(stu["頭貼"]), periods: [],
    };
    // ✍️ 作文批改（SPEC_作文批改 §2.1）：與每週/期末報告結構完全不同，
    // 只帶「作文_」欄位群，不塞五向度/SEL/成績等空殼（前端據 reportType 分流渲染）
    const period = r["報告類型"] === "作文批改" ? {
        period: r["期間"],                       // 批改日期 YYYY-MM-DD（禁「第N週」，見 §6.7）
        reportType: "作文批改",
        essay: {
          title: r["作文_題目"] || "",
          genre: r["作文_文體"] || "",
          grade: r["作文_總評等第"] || "",
          intro: r["作文_開場"] || "",
          errorCheck: r["作文_抓漏"] || "",
          formatCheck: r["作文_版面格式"] || "",
          upgrade: r["作文_升級站"] || "",
          // 「項目｜等第｜建議」固定 5 行 → 還原成表格
          scores: String(r["作文_成績單"] || "").split("\n").map(l => l.trim()).filter(Boolean)
            .map(l => l.split("｜").map(c => c.trim())).filter(c => c.length >= 2),
          finalWords: r["作文_老師的話"] || "",
          sample: r["作文_修改範文"] || "",
          original: r["作文_原文"] || "",          // 學生原文（AI 辨識，[？疑似：X]＝辨識不清）
          photos: await essayPhotos(r),            // 原稿照片（加密，去識別化時前端不顯示）
          pdf: r["作文_PDF連結"] || "",
        },
      } : {
        period: r["期間"],
        reportType: r["報告類型"] || "每週", // 每週 / 期末總報告
        radar: Object.fromEntries(SUBJECTS.map(s => [s, Number(r[`${s}分數`]) || 0])),
        grades: { "內容評量": r["內容評量"] ?? r["考試成績"], "作業成績": r["作業成績"], "上課參與": r["上課參與"], "生活常規": r["生活常規"] },
        subjects: SUBJECTS.map(s => ({ name: s, state: r[`${s}狀態`], advice: r[`${s}建議`] })),
        courseFocus: (r["報告類型"] || "每週") === "每週" ? (focusByWeek[weekKey(r["期間"])] || null) : null,
        examSummary: r["考試成績摘要"],
        highlights: r["學生亮點"],
        shortGoal: r["短期目標"],
        longGoal: r["長期目標"],
        parentTips: r["家長協助建議"],
        // SEL 支線（Phase C）：觀察短文＋五能力分數（舊報告列無此欄 → null，前端不顯示）
        selNote: r["SEL 觀察"] || "",
        sel: SEL_ABILITIES.some(a => r[`${a}分數`] !== "")
          ? Object.fromEntries(SEL_ABILITIES.map(a => [a, Number(r[`${a}分數`]) || 0]))
          : null,
        // 期末總報告專用欄位
        termComment: r["學期總評"],
        growthHighlight: r["學期成長亮點"],
        nextGoal: r["下學期目標"],
      };
    // 去重：同一學生、同一週次、同一報告類型只保留「最新建立」的一列
    // （rows 已依 _created 遞增排序，故後處理者覆蓋先前者）。避免同週重複列在報告/成長曲線各畫一次。
    // ⚠️ 作文批改的「期間」是日期字串，periodWeek() 一律回 9998 → 同生多篇會全部相撞，
    //    故改用題目當 key（同生同題重批＝保留最新，符合預期）。見 SPEC_作文批改 §2.2。
    const dkey = period.reportType === "作文批改"
      ? `作文批改|${r["作文_題目"] || r["期間"] || ""}`
      : `${period.reportType}|${periodWeek(r["期間"])}`;
    const seen = (s._seen ||= {});
    if (seen[dkey] != null) s.periods[seen[dkey]] = period;
    else { seen[dkey] = s.periods.length; s.periods.push(period); }
  }

  // 作品併入：每週報告帶該週作品；期末總報告帶整學期作品牆
  for (const s of Object.values(bySeat)) {
    const list = works[s.seat] || [];
    if (!list.length) continue;
    for (const p of s.periods) {
      // 作文批改列不帶作品：它的「期間」是日期，periodWeek() 回 9998，
      // 會與「假期作品（週次留空→9998）」誤配對。必須先排除。
      if (p.reportType === "作文批改") continue;
      p.works = p.reportType === "期末總報告" ? list : list.filter(w => w.week === periodWeek(p.period));
    }
  }

  const evals = await quizBySeat(roster, bySeat);
  // 課堂作答：每週期別帶該生該週的知識點得分率（沒有作答紀錄＝不帶，前端不顯示）
  const assess = await assessRows();
  for (const s of Object.values(bySeat)) for (const p of s.periods) {
    if (p.reportType !== "每週") continue;
    const k = assessWeekKey(p.period)?.key, a = k ? seatWeek(assess, s.seat, k) : null;
    if (a) p.assess = a;
  }

  const dir = path.join(DATA_DIR, "reports");
  const old = await readOld(dir), tally = newTally(); // 內容沒變就沿用舊密文（lib/sealed-file.mjs）
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  for (const s of Object.values(bySeat)) {
    const f = finance[s.seat];
    const fin = f ? {
      balance: f.balance, income: f.income, expense: f.expense,
      savingsRate: f.income > 0 ? Math.round((f.balance / f.income) * 100) : null,
      xp: f.xp,                    // 總 XP（只增不減，見 bankFinanceBySeat）
      xpDuty: f.xpDuty,            // 責任 XP：幹部週薪＋打掃＋午餐＋常規獎勵
      xpMerit: f.xpMerit,          // 貢獻 XP：正向行為＋亮點＋進步獎
      xpTitle: xpTitleOf(f.xp),    // { name, emoji, next, toNext } 或 null
    } : null;
    const text = await sealIfChanged(old[`${s.seat}.json`],
      { name: s.name, seat: s.seat, avatar: s.avatar, balance: f ? f.balance : null, finance: fin, periods: s.periods,
        proposals: proposals[s.seat] || [], evals: evals[s.seat] || [] }, s.code, s.seat, encryptReport, tally);
    await writeFile(path.join(dir, `${s.seat}.json`), text, "utf8");
  }
  // 只公開「哪些座號有報告」，不含任何個資
  await writeFile(path.join(dir, "index.json"),
    JSON.stringify(Object.keys(bySeat).map(Number).sort((a, b) => a - b)) + "\n", "utf8");
  if (skipped) console.warn(`⚠️ reports：${skipped} 列因名冊查無對應座號（非在學/缺查詢碼）被略過`);
  console.log(`✅ reports/（${Object.keys(bySeat).length} 位學生，已加密；${tallyText(tally)}）`);
}

// ── 📝 教師專區「作文說明單」（SPEC_作文說明單 §4，老師 2026-11-09）──
// 公開檔 essay-sheets.json：只有「已上線」列的題目、課次、文體與教材庫檔名（三版 PDF／網頁版都在 lessons，無個資）。
// 加密檔 essay-tiers.json：分層名單（只有座號＋最弱步驟），與全班儀表板同一把教師口令（TEACHER_DASH_PW）。
// 分層名單 JSON 解析失敗 → 該題標「需人工」，不猜（fail-closed）。
async function syncEssaySheets() {
  const rows = (await queryDataSource(DS.essaySheets)).map(props)
    .filter(r => r["狀態"] === "已上線" && r["名稱"] && r["教材庫資料夾"] && String(r["檔名"] || "").includes("{版}"))
    .sort((a, b) => String(b["日期"]?.start || "").localeCompare(String(a["日期"]?.start || "")) || a["名稱"].localeCompare(b["名稱"]));
  // 題目代號＝完整 Notion id（2026-11-09 修：只取前 12 碼時，同時段建立的列前綴相同 → 第八、九、十課撞號，分層名單互蓋）
  const id = r => r._id.replace(/-/g, "");
  // 作文日期（老師 2026-11-11）：週四說明、週五當作業，跟課程進度走——教材庫資料夾的「國L○-4」單元在
  // 「📅 每日課程進度」排到的第一天＝說明日（date）、最後一天＝作業日（hw）。對不到單元（如暑假作文）就用 Notion「日期」。
  const planDates = await unitDatesFromPlan();
  const sheets = rows.map(r => {
    const code = (String(r["教材庫資料夾"]).match(/國L\d+-\d+/) || [])[0];
    const d = code && planDates.get(code);
    return { id: id(r), name: r["名稱"], grade: r["年段"] || "", lesson: r["課次"] || "",
      topic: r["題目"] || "", genre: r["文體"] || "", folder: r["教材庫資料夾"], file: r["檔名"],
      date: d?.first || r["日期"]?.start || "", hw: d && d.last !== d.first ? d.last : "" };
  });
  await writeFile(path.join(DATA_DIR, "essay-sheets.json"), JSON.stringify({ generatedAt: new Date().toISOString(), sheets }, null, 1) + "\n", "utf8");
  const PW = String(process.env.TEACHER_DASH_PW || "").trim();
  if (!PW) { console.warn("⚠️ essay-tiers：未設定 TEACHER_DASH_PW，略過分層名單加密檔"); console.log(`✅ essay-sheets.json（${sheets.length} 題）`); return; }
  // 作文分析（老師 2026-11-09 定案範本）：同題目的「作文批改」報告列彙整成全班分析，只有座號，跟分層名單一起加密
  const seats = (await queryDataSource(DS.roster)).map(props)
    .filter(r => r["在學"] && r["座號"] !== "").map(r => Number(r["座號"])).filter(Number.isFinite).sort((a, b) => a - b);
  const essayRows = (await queryDataSource(DS.reports)).map(props).filter(r => r["報告類型"] === "作文批改");
  const tiers = {};
  for (const r of rows) {
    let t = null;
    try {
      const j = JSON.parse(r["分層名單"] || "null");
      if (j && typeof j === "object" && Object.values(j).every(v => Array.isArray(v) && v.every(x => Number.isFinite(Number(x?.[0])))))
        t = Object.fromEntries(Object.entries(j).map(([k, v]) => [k, v.map(x => [Number(x[0]), String(x[1] ?? "")])]));
    } catch { /* 下面標需人工 */ }
    tiers[id(r)] = t ? { tiers: t, note: r["分層說明"] || "" } : { error: "分層名單空白或格式不對，請在 Notion「📝 作文說明單」檢查（需人工）" };
    const analysis = analyzeEssays({ topic: r["題目"] || "", rows: essayRows, seats, tiers: t });
    if (analysis) tiers[id(r)].analysis = analysis;
  }
  const payload = await encryptReport({ v: 1, generatedAt: new Date().toISOString(), tiers }, PW, "teacher");
  await writeFile(path.join(DATA_DIR, "essay-tiers.json"), JSON.stringify(payload) + "\n", "utf8");
  console.log(`✅ essay-sheets.json（${sheets.length} 題）＋ essay-tiers.json（已用教師口令加密）`);
}

// ── 📊 教師專區「全班學習儀表板」彙總檔（BR 線 P2，老師 2026-10-16 定案）──
// 隱私：只放座號、不放姓名／查詢碼；整份用教師口令 AES-GCM 加密（與學生報告同一支 encryptReport，
//       金鑰材料＝「teacher:口令」），口令只放 GitHub secret TEACHER_DASH_PW，不進 repo。
// 沒設 secret → 略過產檔（不中止同步），前端顯示「尚未設定」。
// 資料：📊 學習報告（含未勾發布的草稿，供發布進度用）＋ 📝 紀錄庫（只數筆數）＋ data/weeks.json（週次日期）。
// 「需要關注」不在這裡算：前端用 assets/js/learning-watch.js（唯一一份規則，U83）依選的週次即時判斷。
async function syncTeacherDashboard() {
  const PW = String(process.env.TEACHER_DASH_PW || "").trim();
  if (!PW) { console.warn("⚠️ teacher-dashboard：未設定 TEACHER_DASH_PW，略過全班儀表板彙總檔"); return; }
  const DIMS = ["國語", "數學", "社會", "人際互動", "生活技能"];
  const seats = (await queryDataSource(DS.roster)).map(props)
    .filter(r => r["在學"] && r["座號"] !== "").map(r => Number(r["座號"]))
    .filter(Number.isFinite).sort((a, b) => a - b);
  const rows = (await queryDataSource(DS.reports)).map(props).filter(r => r["座號"] !== "");

  // 週次：只取「每週」報告出現過的週（學期前綴＋週數），上學期在前
  const termOf = s => (String(s || "").match(/(\S{2})第/) || [])[1] || "";
  const wkId = s => { const t = termOf(s), n = periodWeek(s); return t && n < 9998 ? `${t}|${n}` : null; };
  const weekly = rows.filter(r => (r["報告類型"] || "每週") === "每週" && wkId(r["期間"]))
    .sort((a, b) => a._created.localeCompare(b._created));
  const ids = [...new Set(weekly.map(r => wkId(r["期間"])))].sort((a, b) => {
    const [ta, na] = a.split("|"), [tb, nb] = b.split("|");
    return (ta.includes("下") - tb.includes("下")) || ta.localeCompare(tb) || Number(na) - Number(nb);
  });
  let weeksFile = null;
  try { weeksFile = JSON.parse(await readFile(path.join(DATA_DIR, "weeks.json"), "utf8")); } catch { /* 沒有就不算紀錄筆數 */ }
  const range = id => {
    const [t, n] = id.split("|");
    const w = (weeksFile?.學期 || []).find(x => x.學期名稱 === t)?.週?.find(x => x.週次 === Number(n));
    return w ? { from: w.起, to: w.迄 } : null;
  };
  const weeks = ids.map(id => ({ label: id.replace("|", "第") + "週", ...(range(id) || {}) }));

  // 每生每週：已發布優先，否則取最新草稿（weekly 已依建立時間遞增）
  const pick = {};
  for (const r of weekly) {
    const seat = Number(r["座號"]), wi = ids.indexOf(wkId(r["期間"]));
    const cur = (pick[seat] ||= [])[wi];
    if (cur && cur["發布"] && !r["發布"]) continue;
    pick[seat][wi] = r;
  }
  const num = v => (v === "" || v == null || Number(v) === 0 ? null : Number(v));
  const scores = {}, status = {};
  for (const seat of seats) {
    const list = pick[seat] || [];
    scores[seat] = Object.fromEntries(DIMS.map(d => [d, ids.map((_, i) => list[i] ? num(list[i][`${d}分數`]) : null)]));
    status[seat] = ids.map((_, i) => !list[i] ? "尚未產生" : list[i]["發布"] ? "已發布" : "待勾發布");
  }

  // 紀錄筆數：紀錄庫現行學年，依「日期」落在哪一週的起迄（含）計數；週次日期查不到＝null（前端顯示「—」）
  let records = ids.map(() => null);
  if (weeksFile && weeks.some(w => w.from)) {
    const logRows = [];
    let cursor;
    do {
      const body = { page_size: 100, ...(cursor ? { start_cursor: cursor } : {}),
        ...(CURRENT_YEAR ? { filter: { property: "學年", select: { equals: CURRENT_YEAR } } } : {}) };
      const res = await notionFetch(`https://api.notion.com/v1/data_sources/${DS.log}/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${TOKEN}`, "Notion-Version": "2025-09-03", "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Notion API ${res.status}（紀錄庫）：${await res.text()}`);
      const json = await res.json();
      logRows.push(...json.results.map(p => p.properties?.["日期"]?.date?.start?.slice(0, 10) || ""));
      cursor = json.has_more ? json.next_cursor : undefined;
    } while (cursor);
    records = weeks.map(w => w.from ? logRows.filter(d => d && d >= w.from && d <= w.to).length : null);
  }

  // 作文：最近一次題目（期間＝批改日期，字典序＝時間序）批了幾位
  const essays = rows.filter(r => r["報告類型"] === "作文批改" && seats.includes(Number(r["座號"])));
  let essay = null;
  if (essays.length) {
    const last = essays.reduce((m, r) => String(r["期間"] || "") > String(m["期間"] || "") ? r : m);
    const title = last["作文_題目"] || "";
    const same = essays.filter(r => (r["作文_題目"] || "") === title);
    essay = { title, date: String(last["期間"] || ""), graded: new Set(same.map(r => Number(r["座號"]))).size,
      published: new Set(same.filter(r => r["發布"]).map(r => Number(r["座號"]))).size };
  }

  // 課堂作答弱點分析（P2d）：依週分組的全班／節次／座號×知識點（座號×知識點只在這個教師加密檔）
  const assess = teacherWeeks(await assessRows(), weeksFile);
  const plain = { v: 1, generatedAt: new Date().toISOString(), seats, dims: DIMS, weeks, scores, status, records, essay, assess };
  const payload = await encryptReport(plain, PW, "teacher");
  await writeFile(path.join(DATA_DIR, "teacher-dashboard.json"), JSON.stringify(payload) + "\n", "utf8");
  console.log(`✅ teacher-dashboard.json（${seats.length} 位、${weeks.length} 週，已用教師口令加密）`);
}

// ── 班級商店（公開櫥窗，無個資）──
// 商店四層架構（2026-08-14，獎勵制度 V3）：
//   ① 社會性・免費即時　② 活動特權・消費型　③ 職務公會・解鎖型　④ 創造沙盒・系統演化
// 目的是把增強物從「只能用崑山幣買」往「靠累積的責任解鎖」推。
// 老師沒填層級的品項一律當第二層，既有品項不必逐一補填也不會消失。
const STORE_DEFAULT_TIER = "② 活動特權・消費型";

// ── 開放期間（2026-09-20）──
// 🏪 班級商店的「開放期間」是一個日期範圍（起日／迄日皆可只填一邊）：
//   空白＝常態開放（既有品項不必逐一補填，行為完全不變）。
//   起日未到或迄日已過 → **整列不輸出到 store.json**（U42：公開檔案的過濾做在產生端，
//   前端 filter 只是視覺隱藏，資料仍在檔案裡）。
// 迄日當天仍算開放（含當日）。同步每天跑三次（07:00／16:00／20:00），
// 起迄當天早上自動上／下架；要立刻生效就按一次「立即更新班網」。
// ⚠️ 這只是櫥窗的門；真正擋兌換的是 Apps Script 代理 v2.8 的同一道判斷（前端反灰只是提示）。
const todayTaipei = () =>
  new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);

/** 開放期間判定：回傳 { open, from, to }。日期欄空白一律視為開放（fail-open 是刻意的：
 *  沒填＝老師沒有要限期，不能把沒填當成「關閉」而讓整間店消失）。 */
function openWindow(r, today = todayTaipei()) {
  const from = (r["開放期間"]?.start || "").slice(0, 10);
  const to = (r["開放期間"]?.end || "").slice(0, 10);
  const open = inWindow(from, to, today);
  return { open, from, to };
}

function nextPriceOf(r, today = todayTaipei()) {
  const date = (r["調價生效日"]?.start || "").slice(0, 10);
  const price = Number(r["下期價格"]) || 0;
  return date > today && price > 0 && price !== Number(r["價格"]) ? { price, date } : null;
}

async function syncStore() {
  const rows = (await queryDataSource(DS.store)).map(props)
    .filter(r => r["上架"] && r["品項"] && openWindow(r).open)
    .map(r => ({
      id: r._id, // Notion 頁 ID：小小銀行「兌換申請」與教師核可扣庫存靠它對回品項
      name: r["品項"],
      // 「分類」是**功能性**的（特權要核銷、小物直接給），兌換流程與 Apps Script 都靠它判斷，
      // 2026-08-14 導入四層架構時刻意不動它，改用獨立的「層級」欄，避免動到兌換流程。
      category: r["分類"] || "小物",
      tier: r["層級"] || STORE_DEFAULT_TIER,   // 沒填就當第二層（消費型特權）
      unlock: r["解鎖條件"] || "",             // 第三、四層的資格門檻（例：累積 XP 達 200）；給學生看的文字
      // 機讀門檻（SPEC_兌換條件自動把關 §3）：代理端依這兩欄擋兌換，前端只用來提早反灰
      unlockXp: Number(r["解鎖總XP"]) || 0,
      unlockMerit: Number(r["解鎖貢獻XP"]) || 0,
      price: Number(r["價格"]) || 0,
      stock: Number(r["庫存"]) || 0,
      icon: r["圖示"] || "🎁",
      note: r["說明"],
      // 開放期間（空字串＝常態開放）；卡片用來顯示「開放至 X/X」的倒數提示
      openFrom: openWindow(r).from,
      openTo: openWindow(r).to,
      // 浮動調價預告（SPEC_班級經濟機制 §4）：生效日未到才輸出，卡片顯示「11/01 起 120 幣」。
      // 否決由 f34 在同步前清空兩欄，這裡不必再判斷公告。
      ...(nextPriceOf(r) ? { nextPrice: nextPriceOf(r).price, nextDate: nextPriceOf(r).date } : {}),
    }))
    .sort((a, b) => a.tier.localeCompare(b.tier, "zh-Hant") || a.price - b.price);
  await save("store.json", rows);
}

// ── 班級共同目標（通用集資；公開進度條，只出總額與人數，無個資）──
//
// 2026-09-19 改為「商店 ⑥ 層」驅動（SPEC_班級經濟機制 §2）：集資目標＝一件很貴、全班一起買的商品。
// 🏪 班級商店已經有名稱／價格／庫存／說明／層級，直接借用，**零新欄位**——
// 之後新增集資目標＝在商店加一列、層級選 ⑥ 並勾上架，**不必改一行程式**。
//   stock（庫存）在 ⑥ 層借用為「一學期可達成幾次」；班網文案要分層寫，
//   否則會顯示成「庫存 2 件」，孩子看不懂（SPEC §6）。
//
// 為什麼不開新資料庫：帳本每一筆都必須掛在一位學生身上，沒有「班級共同帳戶」這種東西。
// 捐款＝一筆普通的「消費」帳列，事由 `集資-{商店列名稱}`：
//   1. 學生的存摺自己就看得到「我捐了多少」，不必另外查。
//   2. 捐款扣崑山幣但 **XP 不受影響**——不會因為慷慨而掉稱號。
//   3. 老師的操作跟平常記一筆消費完全一樣，不必學新流程。
//
// 三條通則（SPEC §2-3）：參與門檻＝在學人數的 3/4 有出資（出 1 幣也算，**算人頭不算金額**）；
// 金額與人數**都到**才算達成；**沒有期限**（沒有失敗，只有還沒到 → 不需退款、不需認捐）。
//
// 多輪：SPEC §2-3 原寫「達成後 stock−1、池歸零」。這裡改成**零人工操作**的算法——
// 帳列依日期排序累加，每跨過一次（金額＋人數都到）就結算一輪、池自動歸零繼續累，
// `stock` 維持「一學期上限次數」不必老師手動減。手動減會讓「已完成輪數」與「剩餘次數」
// 變成兩份會互相漂掉的正本（U58）。
//
// 隱私：只輸出總額與「幾個人捐過」，不出姓名、座號、也不出誰捐多少——
// 公開頁列出個別捐款金額，等於把「誰家比較有餘裕」攤在班網上。
// GOAL_TIER、參與門檻（在學人數 3/4 無條件捨去）、輪數累計都在 lib/class-goal.mjs（與捐款入帳程式 f47 共用同一份）。

async function syncClassGoal() {
  const items = (await queryDataSource(DS.store)).map(props)
    .filter(r => r["上架"] && r["品項"] && String(r["層級"] || "").trim() === GOAL_TIER
      && openWindow(r).open);   // 集資目標同樣吃「開放期間」：還沒開放就不出進度條
  if (!items.length) { await save("class-goal.json", { enabled: false, goals: [] }); return; }

  const enrolled = (await queryDataSource(DS.roster)).map(props)
    .filter(r => r["在學"] && r["座號"] !== "").length;
  const backersNeeded = backersNeededOf(enrolled);

  const txRows = (await queryDataSource(DS.bank)).map(props)
    .filter(r => r["學生"]?.length && r["金額"] !== "" && (r["類型"] || "") === "消費");

  const goals = items.map(it => {
    const name = String(it["品項"]).trim();
    const target = Math.round(Number(it["價格"]) || 0);
    const limit = Math.max(1, Math.round(Number(it["庫存"]) || 1));
    const prefix = goalPrefix(name);
    // 事由以「集資-{名稱}」開頭才算這一列的捐款。**名稱一旦有捐款就不可改**——
    // 事由靠名稱對帳，改名會靜默斷掉（SPEC §2-4 護欄 1、U58）。
    const mine = txRows
      .filter(t => String(t["事由"] || "").trim().startsWith(prefix))
      .sort((a, b) => String(a["日期"]?.start || "").localeCompare(String(b["日期"]?.start || "")));

    // 商店「集資門檻人數」有填就用它（不超過在學人數），空白＝3/4（2026-12-05）
    const need = goalBackersNeeded(it["集資門檻人數"], enrolled, backersNeeded);
    const t = tallyGoal(
      mine.map(x => ({ amount: x["金額"], student: x["學生"][0], date: x["日期"]?.start || "" })),
      { target, limit, backersNeeded: need });
    return {
      name, target,
      note: it["說明"] || "",
      icon: it["圖示"] || "🎯",
      raised: t.raised,
      backers: t.backers,
      backersNeeded: need,
      roundsDone: t.roundsDone,
      roundsLimit: limit,
      closed: t.closed,
      lastDate: t.lastDate,
    };
  });

  await save("class-goal.json", { enabled: true, enrolled, backersNeeded, goals });
}

// ── 教學駕駛艙（🚀 教學單元；公開頁，只放連結與進度，無個資）──
// ── 每日課程進度（Notion「📅 每日課程進度」→ data/daily-plan.json）──────────
// 2026-08-21 起改由 Notion 產出（原本是 scripts/build-daily-plan.py 讀 xlsx，已封存）。
// 老師在 Notion 改進度／拖日期／改「◯◯單元」relation，按「立即更新班網」就生效。
//
// 輸出結構刻意與舊版 xlsx 產物**完全相同**（days[] ＋ weeks{週}{科}[]），
// 只多 unit、grade 兩欄＝該格對應的課次代碼與年段（由 relation 指到的單元標題與「年段」欄而來）。
// 節次對齊仍不在這裡做——那是 cockpit.js 依當下日課表即時算的事（換日課表零成本）。
const PLAN_SUBJECTS = ["國語", "數學", "社會"];
// 與 cockpit.js 同一條課次代碼正則，改了要兩邊一起改
const PLAN_CODE_RE = /(?:^|\s)((?:國|數|社|自|英|健康|藝|綜)[A-Za-z]*\d+(?:-\d+)*[A-Za-z]?|SEL\d+(?:-\d+)*)(?=\s|$)/;

// 單元 → 上課日期（2026-08-30）：從「📅 每日課程進度」的「◯◯單元」relation 反推，
// 取該單元被排到的第一天與最後一天。老師在 Notion 拖進度日期，駕駛艙卡片的日期就跟著動，
// 不必再手填第二處；真要手動指定就填「🚀 教學單元」的「日期」欄（優先於自動值）。
/* 同日同科兩節（2026-09-14）：「◯◯進度」欄 Shift+Enter 寫兩行＝兩節，一行一節、早→晚。
   「◯◯單元」relation 依序配對；行數多於 relation 就沿用最後一個（只掛一個單元的舊寫法照常）。 */
function planLines(r, s) {
  const lines = String(r[`${s}進度`] || "").split("\n").map(t => t.trim()).filter(Boolean);
  const rel = r[`${s}單元`] || [];
  return lines.map((text, i) => ({ text, relId: rel[Math.min(i, rel.length - 1)] }));
}

// 四上、四下課次代碼相同（都有國L1-1）→ 對照鍵一律「年段｜代碼」（2026-12-24，GC 線）
const unitKey = (grade, code) => `${grade || ""}|${code}`;

let _unitDatesPromise;
function unitDatesFromPlan() {
  return (_unitDatesPromise ||= (async () => {
    const codeById = new Map();
    for (const u of (await queryDataSource(DS.lessons)).map(props)) {
      const code = (PLAN_CODE_RE.exec(u["單元"] || "") || [])[1];
      if (code) codeById.set(u._id, unitKey(u["年段"], code));
    }
    const m = new Map();
    for (const r of (await queryDataSource(DS.dailyPlan)).map(props)) {
      const date = r["上課日"]?.start;
      if (!date || r["放假"]) continue;
      for (const s of PLAN_SUBJECTS) {
        for (const { relId } of planLines(r, s)) {
          const code = codeById.get(relId);
          if (!code) continue;
          const cur = m.get(code);
          if (!cur) m.set(code, { first: date, last: date });
          else if (date < cur.first) cur.first = date;
          else if (date > cur.last) cur.last = date;
        }
      }
    }
    return m;
  })());
}

async function syncDailyPlan() {
  // 單元 pageId → 課次代碼（relation 只給 id，代碼要自己從標題解析）
  const codeById = new Map();
  for (const u of (await queryDataSource(DS.lessons)).map(props)) {
    const code = (PLAN_CODE_RE.exec(u["單元"] || "") || [])[1];
    if (code) codeById.set(u._id, { code, grade: u["年段"] || "" });
  }

  const rows = (await queryDataSource(DS.dailyPlan)).map(props)
    .filter(r => r["上課日"]?.start)
    .sort((a, b) => a["上課日"].start.localeCompare(b["上課日"].start));

  const days = [];
  const weeks = {};
  for (const r of rows) {
    const date = r["上課日"].start;
    const week = Number(r["週次"]) || 0;
    // 星期由日期直接算（週一＝1），不另存欄位，避免調課時忘了改而對不上日課表。
    // ⚠️ 一律走 UTC（getUTCDay）：本腳本在 GitHub Actions 的 UTC 機器上跑，
    //    用 getDay() 會把「+08:00 的午夜」讀成前一天，整份進度整體位移一天（2026-08-21 實測踩過）。
    const dow = ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
    days.push({ date, week, dow, holiday: !!r["放假"], note: r["重要行事"] || "" });
    if (r["放假"]) continue;                       // 放假日不排新課，也不進 weeks
    for (const s of PLAN_SUBJECTS) {
      for (const { text, relId } of planLines(r, s)) {
        ((weeks[String(week)] ||= {})[s] ||= []).push({ date, text, unit: codeById.get(relId)?.code || "", grade: codeById.get(relId)?.grade || "" });
      }
    }
  }

  await save("daily-plan.json", {
    meta: {
      source: "Notion「📅 每日課程進度」",
      days: days.length,
      weeks: Object.keys(weeks).length,
      note: "由 scripts/sync-notion.mjs 從 Notion 產生，請勿手改。節次對齊由 cockpit.js 依當下的 data/schedule.json 即時計算，所以改日課表不必重跑同步。",
    },
    days,
    weeks,
  });
}

async function syncLessons() {
  const STATUS_ORDER = { "進行中": 0, "備課中": 1, "已完成": 2 };
  const unitDates = await unitDatesFromPlan();
  const rows = (await queryDataSource(DS.lessons)).map(props)
    .filter(r => r["顯示"] && r["單元"])
    .map(r => {
      const auto = unitDates.get(unitKey(r["年段"], (PLAN_CODE_RE.exec(r["單元"] || "") || [])[1])) || null;
      return {
      title: r["單元"],
      subject: r["科目"] || "其他",
      grade: r["年段"] || "",
      version: r["版本"] || "",
      status: r["狀態"] || "備課中",
      stages: r["已完成階段"] || [],
      // 內容重點在 Notion 是多行文字，一行一個重點；切成陣列給駕駛艙做條列
      points: String(r["內容重點"] || "").split("\n").map(s => s.trim()).filter(Boolean),
      // 上課日期：老師在「日期」欄手填者優先；沒填就用每日課程進度反推的首／末上課日。
      date: r["日期"]?.start || auto?.first || "",
      dateEnd: r["日期"]?.end || (auto && auto.last !== auto.first ? auto.last : ""),
      dateAuto: !r["日期"]?.start && !!auto,
      note: r["備註"],
      links: {
        material: r["教材"],
        pretest: r["起始評估"],
        site: r["教學網站"],
        differentiated: r["差異化教材"],
        exam: r["評量"],
        review: r["複習"],
      },
      };
    })
    .sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) ||
                    String(b.date).localeCompare(String(a.date)));
  await save("lessons.json", rows);
}

// ── 班級銀行（隱私：同學習報告，用座號＋查詢碼派生金鑰 AES-GCM 加密）──
async function syncBank() {
  const roster = (await queryDataSource(DS.roster)).map(props)
    .filter(r => r["在學"] && r["座號"] !== "" && String(r["查詢碼"]).trim());
  const txRows = (await queryDataSource(DS.bank)).map(props)
    .filter(r => r["學生"]?.length && r["金額"] !== "")
    .sort((a, b) => String(a["日期"]?.start || "").localeCompare(String(b["日期"]?.start || "")) ||
                    a._created.localeCompare(b._created));

  const byPageId = Object.fromEntries(roster.map(r => [r._id, r]));
  const accounts = {}; // seat → {name, seat, code, balance, tx[]}
  let bankSkipped = 0;
  // 全班先開戶：沒有任何交易的學生也要有存摺（否則查詢會顯示「這個座號目前沒有帳戶」）
  for (const r of roster) {
    const seat = Number(r["座號"]);
    accounts[seat] = { seat, name: r["姓名"], code: String(r["查詢碼"]).trim(), balance: 0, xp: 0, xpMerit: 0, tx: [] };
  }
  for (const t of txRows) {
    const stu = byPageId[t["學生"][0]];
    if (!stu) { bankSkipped++; continue; }
    const seat = Number(stu["座號"]);
    const acc = (accounts[seat] ||= {
      seat, name: stu["姓名"], code: String(stu["查詢碼"]).trim(), balance: 0, xp: 0, xpMerit: 0, tx: [],
    });
    const amount = Math.round(Number(t["金額"]) || 0);
    acc.balance += amount;
    // XP 算法與 bankFinanceBySeat 相同（商店卡「🔒 還差 XP」用；真正把關在代理端）
    if (amount > 0 && XP_DUTY_TYPES.has(t["類型"])) acc.xp += amount;
    if (amount > 0 && XP_MERIT_TYPES.has(t["類型"])) { acc.xp += amount; acc.xpMerit += amount; }
    acc.tx.push({
      date: t["日期"]?.start || "",
      week: t["週次"],
      type: t["類型"] || "調整",
      reason: t["事由"],
      amount,
      after: acc.balance,
    });
  }

  // 兌換券：已完成且剩餘次數 > 0 的兌換申請＝學生手上還能用的券。
  // 不分特權／小物（文具・食物兌換券也要讓學生在存摺看到自己還有幾張）。
  // 走同一份加密存摺（座號↔品項對應屬個資，不另開公開檔）；已用完的不出現在學生端。
  const storeMeta = Object.fromEntries((await queryDataSource(DS.store)).map(props)
    .filter(r => r["品項"])
    .map(r => [r["品項"], { icon: r["圖示"] || "🎟️", note: r["說明"] || "" }]));
  const bySeatRoster = Object.fromEntries(roster.map(r => [Number(r["座號"]), r]));
  let privSkipped = 0;
  const redeemRows = (await queryDataSource(DS.redeem)).map(props);
  const privRows = redeemRows
    .filter(r => r["狀態"] === "已完成" && Number(r["剩餘次數"]) > 0);
  for (const r of privRows) {
    const seat = Number(r["座號"]);
    const stu = bySeatRoster[seat];
    if (!stu) { privSkipped++; continue; }
    const acc = (accounts[seat] ||= {
      seat, name: stu["姓名"], code: String(stu["查詢碼"]).trim(), balance: 0, tx: [],
    });
    const meta = storeMeta[r["品項"]] || {};
    (acc.privileges ||= []).push({
      name: r["品項"],
      icon: meta.icon || "🎟️",
      note: meta.note || "",
      remaining: Math.round(Number(r["剩餘次數"]) || 0),
      total: Math.round((Number(r["剩餘次數"]) || 0) + (Number(r["已使用次數"]) || 0)),
      got: r["處理時間"]?.start?.slice(0, 10) || "",
    });
  }

  // 待處理申請：學生按了「我要兌換」、老師還沒核可的。這筆錢還沒扣，但已經被「預定」掉了——
  // 存摺要讓孩子看到「可用餘額＝餘額 − 待處理合計」，否則三筆各自看起來都買得起、
  // 合計卻超過餘額（2026-09-12 抽查座號9：餘額 152、待處理 30＋100＋60＝190）。
  for (const r of redeemRows.filter(r => r["狀態"] === "待處理")) {
    const seat = Number(r["座號"]);
    const stu = bySeatRoster[seat];
    if (!stu) continue;
    const acc = (accounts[seat] ||= {
      seat, name: stu["姓名"], code: String(stu["查詢碼"]).trim(), balance: 0, tx: [],
    });
    (acc.pending ||= []).push({
      name: r["品項"] || "",
      price: Math.round(Number(r["價格"]) || 0),
      at: r["申請時間"]?.start?.slice(0, 10) || "",
    });
  }

  const dir = path.join(DATA_DIR, "bank");
  const old = await readOld(dir), tally = newTally(); // 內容沒變就沿用舊密文（lib/sealed-file.mjs）
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  for (const acc of Object.values(accounts)) {
    acc.tx.reverse(); // 存摺新→舊
    (acc.privileges ||= []).sort((a, b) => String(b.got).localeCompare(String(a.got)));
    const text = await sealIfChanged(old[`${acc.seat}.json`],
      { name: acc.name, seat: acc.seat, balance: acc.balance, xp: acc.xp, xpMerit: acc.xpMerit,
        tx: acc.tx, privileges: acc.privileges, pending: acc.pending || [] },
      acc.code, acc.seat, encryptReport, tally);
    await writeFile(path.join(dir, `${acc.seat}.json`), text, "utf8");
  }
  // 只公開「哪些座號有帳戶」，不含任何個資
  await writeFile(path.join(dir, "index.json"),
    JSON.stringify(Object.keys(accounts).map(Number).sort((a, b) => a - b)) + "\n", "utf8");
  if (bankSkipped) console.warn(`⚠️ bank：${bankSkipped} 筆帳列的學生非在學名冊（模擬學生或漏 relation），已略過`);
  if (privSkipped) console.warn(`⚠️ bank：${privSkipped} 張特權券的座號不在在學名冊，已略過`);
  const privCount = privRows.length - privSkipped;
  console.log(`✅ bank/（${Object.keys(accounts).length} 位學生，含 ${privCount} 張特權券，已加密；${tallyText(tally)}）`);
}

// ── 學期回顧聚合（Phase C3）：班級經濟大事記＋全班 SEL 平均 ──
// 隱私鐵則：本檔案為公開 JSON，只出「全班統計值」，不含任何姓名／座號／個人分數。
const SEL_MIN_N = 5; // 該週已發布報告少於 5 位不出 SEL 聚合（避免平均值可回推個人）

async function syncRecapExtras() {
  try {
    // 全班 SEL 平均（每週；只取已發布的「每週」報告且該列有 SEL 分數）＋基準線（前 3 週平均，跨學期延續）
    const reportRows = (await queryDataSource(DS.reports)).map(props)
      .filter(r => r["發布"] && (r["報告類型"] || "每週") === "每週");
    const { weeks: selWeeks, baseline: selBaseline } = aggregateSel(reportRows, { abilities: SEL_ABILITIES, minN: SEL_MIN_N });

    // 班級經濟大事記（帳本週次聚合；只有全班總額與筆數）
    const roster = (await queryDataSource(DS.roster)).map(props)
      .filter(r => r["在學"] && r["座號"] !== "");
    const ids = new Set(roster.map(r => r._id));
    const txRows = (await queryDataSource(DS.bank)).map(props)
      .filter(t => t["學生"]?.length && ids.has(t["學生"][0]) && t["金額"] !== "");
    const ecoByWeek = {};
    const totals = { supply: 0, txCount: 0, spend: 0 };
    for (const t of txRows) {
      const amt = Math.round(Number(t["金額"]) || 0);
      totals.supply += amt; totals.txCount++;
      if (amt < 0) totals.spend += -amt;
      const w = periodWeek(t["週次"]);
      if (w >= 9998) continue;
      const g = ecoByWeek[w] ||= { week: w, label: t["週次"],
        salary: 0, reward: 0, penalty: 0, interest: 0, spend: 0, spendCount: 0, adjust: 0 };
      const type = t["類型"] || "調整";
      if (type === "薪水") g.salary += amt;
      else if (type === "獎勵金") g.reward += amt;
      else if (type === "懲罰金") g.penalty += -amt;
      else if (type === "利息") g.interest += amt;
      else if (type === "消費") { g.spend += -amt; g.spendCount++; }
      else g.adjust += amt;
    }
    const ecoWeeks = Object.values(ecoByWeek).sort((a, b) => a.week - b.week);
    await save("recap-extra.json", {
      sel: { abilities: SEL_ABILITIES, minN: SEL_MIN_N, baseline: selBaseline, weeks: selWeeks },
      economy: { totals, weeks: ecoWeeks },
    });
  } catch (e) {
    console.warn(`⚠️ recap-extra 同步略過（${e.message}）`); // 防禦：聚合出錯不拖垮其他同步
    await save("recap-extra.json", { sel: { abilities: SEL_ABILITIES, minN: SEL_MIN_N, baseline: null, weeks: [] }, economy: { totals: { supply: 0, txCount: 0, spend: 0 }, weeks: [] } });
  }
}

// ── 打掃／午餐／座位表（🧹 班級工作分配 ＋ ⚙️ 網站設定）───────────────────
// 老師在 Notion 用**座號**填分配，寫進 data/ 前一律換成遮罩姓名：class-website
// 整個 repo 都發布到 GitHub Pages，data/*.json 任何人都下載得到，而座號在班內
// 等同完整識別資訊（鐵則 10：公開頁不得出現姓名／座號）。
// **已拍板的例外（2026-09-06・Phase 2-2、3-2）**：另外輸出 duties-seats.json／seating-seats.json／lunch-seats.json
// 兩份**純座號、零姓名**的檔給 class-manager（該站一個字都不存姓名，拿遮罩姓名版對不回人）。
// 判準是資訊量而不是欄位名——這兩份說的事情（誰負責哪個掃區、坐哪裡）班網「關於我們」
// 早就以遮罩姓名公開了，換成座號並沒有多洩漏什麼，而對班外的人座號本來就沒有意義。
// 護欄在 lib/build-duties.mjs：座號版含任何一個姓名就中止同步。
// 轉換邏輯與護欄在 lib/build-duties.mjs（純函式，可離線用真實名冊驗證）。
async function syncClassDuties() {
  const [dutyRows, rosterRows, settingRows] = await Promise.all([
    queryDataSource(DS.duties).then(rs => rs.map(props)),
    queryDataSource(DS.roster).then(rs => rs.map(props)),
    queryDataSource(DS.settings).then(rs => rs.map(props)),
  ]);
  const kv = {};
  for (const r of settingRows) if (r["項目"]) kv[r["項目"]] = String(r["內容"] ?? "").trim();

  const { duties, lunch, seating, dutiesSeats, seatingSeats, lunchSeats, warnings } =
    buildDutyData({ dutyRows, rosterRows, kv });
  for (const w of warnings) console.warn(`⚠️ ${w}`);
  await save("duties.json", duties);
  await save("lunch.json", lunch);
  await save("seating.json", seating);
  // 座號版兩份：class-manager（同網域、另一個 repo）fetch 用，**只有座號、沒有姓名**。
  await save("duties-seats.json", dutiesSeats);
  await save("seating-seats.json", seatingSeats);
  await save("lunch-seats.json", lunchSeats);
}

// ── 班規與獎懲、作息與常規、抽獎池（班網「班級公約」「作息與常規」兩分頁）──────
// 三者都是**設定型資料**（就地編輯、無「學年」欄），比照 🧹 班級工作分配 不走學年過濾。
// 班規卡以「班規」欄分組：同一條班規的所有行為併成一張卡，卡序由「班規序號」決定。
// 2026-08-09 起這三個庫就是制度正本：📜 班規制度說明頁只留理念與原則說明，
// repo docs/班級經營與生活常規.md 降為匯出快照，兩者都不必再跟著改。
/**
 * 品格量尺級數（2026-08-14）：+3 / +2 / +1 / −1 / −2 / −3，另有「紅線」。
 *
 * **刻意不在 Notion 開欄位**——「點數」欄本來就是「程度 × 5」，級數直接由點數推導，
 * 老師改點數、量尺自動跟著對，永遠不會出現「級數寫 +2 但點數是 +5」這種說謊的資料。
 *   ±5 → ±1（本分）　±10 → ±2（影響到他人）　±15 → ±3（大大幫助／嚴重傷害）
 *   |點數| ≥ 100 → "red"：重大安全事件是紅線，不在量尺上量，定額處理。
 */
function scaleLevel(coin) {
  if (!coin) return 0;
  if (Math.abs(coin) >= 100) return coin > 0 ? 9 : -9;   // ±9＝紅線（量尺外）
  const lv = Math.min(3, Math.max(1, Math.round(Math.abs(coin) / 5)));
  return coin > 0 ? lv : -lv;
}

async function syncClassRules() {
  const [ruleRows, routineRows, storeRows] = await Promise.all([
    queryDataSource(DS.classRules).then(rs => rs.map(props)),
    queryDataSource(DS.routines).then(rs => rs.map(props)),
    queryDataSource(DS.store).then(rs => rs.map(props)),
  ]);

  const num = v => (typeof v === "number" ? v : Number(v) || 0);
  const txt = v => String(v ?? "").trim();
  const shown = r => r["顯示"] !== false;   // 未勾＝不上站

  // 班規卡（依班規序號排卡、排序排列內）
  const byRule = new Map();
  for (const r of ruleRows.filter(shown)) {
    const name = txt(r["班規"]);
    if (!name) continue;
    if (!byRule.has(name)) {
      byRule.set(name, { rule: name, n: num(r["班規序號"]), covenant: txt(r["對應公約"]), good: [], bad: [] });
    }
    const card = byRule.get(name);
    if (!card.covenant && txt(r["對應公約"])) card.covenant = txt(r["對應公約"]);
    const coin = num(r["點數"]);
    const item = {
      act: txt(r["行為"]),
      coin: coin > 0 ? `+${coin}` : String(coin).replace("-", "−"),
      level: scaleLevel(coin),
      sort: num(r["排序"]),
    };
    if (txt(r["方向"]) === "偏差") card.bad.push({ ...item, fix: txt(r["改正方式"]) });
    else card.good.push(item);
  }
  const cards = [...byRule.values()]
    .sort((a, b) => a.n - b.n)
    .map(c => ({
      // n 同時決定卡序與卡片樣式：1–8＝八條班規（彩色）、9＝上課時間（灰）、10＝重大安全事件（紅）
      n: c.n, rule: c.rule, covenant: c.covenant,
      good: c.good.sort((a, b) => a.sort - b.sort).map(({ sort, ...x }) => x),
      bad: c.bad.sort((a, b) => a.sort - b.sort).map(({ sort, ...x }) => x),
    }));

  // 作息與常規
  // expect/redo/covenant 為 2026-08-09 新增（B2）：學生原本只看得到「怎麼做」，
  // 看不到「沒做到要怎麼重做」——而那正是「常規不扣點、只重做」這條規則的落地處。
  // 三欄都可能是空字串（老師還沒填），前端各自判空，不會排出空欄位。
  const pick = type => routineRows
    .filter(r => shown(r) && txt(r["類型"]) === type)
    .sort((a, b) => num(a["排序"]) - num(b["排序"]))
    .map(r => ({
      label: txt(r["時間或編號"]), name: txt(r["名稱"]), sop: txt(r["內容"]),
      expect: txt(r["期待行為"]), redo: txt(r["重做練習"]), covenant: txt(r["對應公約班規"]),
    }));

  // 抽獎池＝🏪 班級商店勾「抽獎池」的品項（與商店同源，學生看到的獎品就是換得到的特權）
  const draw = storeRows
    .filter(r => r["抽獎池"] === true)
    .sort((a, b) => num(a["價格"]) - num(b["價格"]))
    .map(r => ({ icon: txt(r["圖示"]), name: txt(r["品項"]), price: num(r["價格"]), desc: txt(r["說明"]) }));

  await save("class-rules.json", { cards, daily: pick("一日作息"), flows: pick("上課常規"), draw });
}

// ── 🌌 自學星圖題本檔（P2 SPEC §3）──
// 讀題本／知識點／盲點／故事卡／題庫 → books.mjs 轉資料包並跑 checkBundle → data/study-orbit/index.json＋<題本代碼>.json。
// 某本檢核有錯：該本不輸出、沿用上一版，只印錯誤清單，**不中止整個班網同步**（讀表失敗也一樣）。
// 自學紀錄、自學進度（學生資料）本階段不讀（SPEC §9）。
async function syncStudyOrbit() {
  const dir = path.join(DATA_DIR, "study-orbit");
  try {
    const [books, kps, blindspots, stories, qbank, cards] = await Promise.all(
      [DS.soBooks, DS.soKps, DS.soBlindspots, DS.soStories, DS.questionBank, DS.reviewCards].map(queryDataSource));
    const structures = new Map();
    for (const page of books) {
      if (props(page)["狀態"] !== "上線") continue;
      const code = (await blockChildren(page.id)).find(b => b.type === "code");
      const text = (code?.code?.rich_text || []).map(t => t.plain_text).join("");
      try { structures.set(page.id, JSON.parse(text)); }
      catch { console.warn(`⚠️ 自學星圖：題本 ${props(page)["代碼"]} 內文找不到可解析的結構 JSON`); }
    }
    const B = bundleFromNotion({
      books: books.map(props), structures, kps: kps.map(props), blindspots: blindspots.map(props),
      stories: stories.map(props), questions: qbank.map(props), reviewCards: cards.map(props),
    });
    let prev = {};
    try { prev = JSON.parse(await readFile(path.join(dir, "index.json"), "utf8")); } catch { /* 第一次產生 */ }
    const { index, files, log } = buildBookFiles(B, prev);
    for (const l of log) console.log(`  ${l}`);
    await mkdir(dir, { recursive: true });
    for (const [code, data] of Object.entries(files)) {
      const json = JSON.stringify(data);
      if (/座號|查詢碼/.test(json)) throw new Error(`題本 ${code} 內含座號或查詢碼字樣`);
      await writeFile(path.join(dir, `${code}.json`), json + "\n", "utf8");
    }
    await writeFile(path.join(dir, "index.json"), JSON.stringify(index) + "\n", "utf8");
    console.log(`✅ study-orbit/index.json（${index.books.length} 本）`);
  } catch (e) {
    console.warn(`⚠️ 自學星圖題本檔本次未更新（沿用上一版）：${String(e.message).slice(0, 200)}`);
  }
}

// 先決定現行學年，後續各 sync 的查詢才知道要過濾哪一年（各 sync 為平行執行）
await resolveCurrentYear();

await Promise.all([
  syncContactbook(),
  syncAnnouncements(),
  syncWeekly(),
  syncLinks(),
  syncGalleryIndex(),
  syncSchedule(),
  syncSettings(),
  syncReports(),
  syncReviewCards(),
  syncTeacherDashboard(),
  syncEssaySheets(),
  syncStore(),
  syncBank(),
  syncClassGoal(),
  syncLessons(),
  syncDailyPlan(),
  syncRecapExtras(),
  syncClassDuties(),
  syncClassRules(),
  syncStudyOrbit(),
]);
// ── Phase F fail-loud：學年漏填即報錯（SPEC_學年升級 §5）────────────────
// 空學年在 2026-07-25 全庫回填後已無合法情境，出現即代表某支寫入端漏填。
// 這裡刻意「當場報錯」而非印個告警——靜默略過會讓那筆資料從班網、週結、報告一起消失。
if (yearMissing.length) {
  const byDs = {};
  for (const m of yearMissing) (byDs[m.ds] ||= []).push(m.id.replace(/-/g, "").slice(0, 8));
  console.error(`\n❌ 偵測到 ${yearMissing.length} 筆「學年」為空（寫入端漏填）：`);
  for (const [ds, ids] of Object.entries(byDs)) {
    console.error(`   ${ds}：${ids.length} 筆 — ${ids.slice(0, 10).join("、")}${ids.length > 10 ? " …" : ""}`);
  }
  console.error(`\n處理方式：到 Notion 找出上列頁面補填「學年」，或執行`);
  console.error(`  gh workflow run classos-phase-f.yml -f task=f03-backfill-year -f mode=dry-run`);
  console.error(`本次同步中止，班網維持上一版內容（未提交）。規則見 ClassOS_v3.5_藍圖/RULE_學年欄位.md`);
  process.exit(1);
}

// ── 空分頁自動收起（2026-08-10）────────────────────────────────────────
// 相簿、週報、學期回顧在還沒有內容時，導覽列上是三格點進去只有一句「還沒有…」的分頁。
// 這裡在同步收尾時看實際資料決定要不要掛上導覽列：**有資料就自動回來，老師不必記得改**。
// 只寫 autoHidden，不動老師手動設的 hidden（guide 那種草稿頁仍由老師自己決定何時開放）。
async function applyAutoHiddenNav() {
  const readArr = async name => {
    try { const v = JSON.parse(await readFile(path.join(DATA_DIR, name), "utf8")); return Array.isArray(v) ? v : []; }
    catch { return []; }
  };
  const [gallery, weekly] = await Promise.all([readArr("gallery.json"), readArr("weekly.json")]);
  let recapExtra = null;
  try { recapExtra = JSON.parse(await readFile(path.join(DATA_DIR, "recap-extra.json"), "utf8")); } catch { /* 檔案還沒產出 */ }
  // 學期回顧＝週報彙整＋相簿＋（SEL 雷達／經濟大事記的逐週資料），四者全空才算沒內容。
  // 註：economy.totals 有數字但 weeks 為空時圖表畫不出來，所以判 weeks 而不是 totals。
  const hasRecap = weekly.length > 0 || gallery.length > 0
    || (recapExtra?.sel?.weeks?.length ?? 0) > 0
    || (recapExtra?.economy?.weeks?.length ?? 0) > 0;
  const empty = { gallery: gallery.length === 0, weekly: weekly.length === 0, recap: !hasRecap };

  const cfg = JSON.parse(await readFile(path.join(DATA_DIR, "site-config.json"), "utf8"));
  const changed = [];
  for (const n of cfg.nav ?? []) {
    if (!(n.id in empty)) continue;
    const next = empty[n.id];
    if (Boolean(n.autoHidden) !== next) changed.push(`${n.icon} ${n.label} → ${next ? "收起" : "重新出現"}`);
    if (next) n.autoHidden = true; else delete n.autoHidden;
  }
  await save("site-config.json", cfg);
  const hiddenNow = Object.entries(empty).filter(([, v]) => v).map(([k]) => k);
  console.log(`🙈 空分頁自動收起：${hiddenNow.length ? hiddenNow.join("、") : "無（三頁都有內容）"}`);
  if (changed.length) console.log(`   本次變動：${changed.join("；")}`);
}
await applyAutoHiddenNav();
await guardProposalLeak();

// 同步時間戳（頁尾顯示「最後同步」，同步斷了看得見）——無個資
await writeFile(path.join(DATA_DIR, "synced-at.json"),
  JSON.stringify({ at: new Date().toISOString() }) + "\n", "utf8");
console.log("🎉 Notion 同步完成");
