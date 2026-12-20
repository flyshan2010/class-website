// 校本區成語島的假題本（沙盒用，不寫 Notion）：FQ 線範本 v3 的 7 格題型全用上，給測試與本機預覽。
// 第 1 關用範本 v3 的真題（老師 12/20 確認的示範題），第 2–5 關是同格式的【測試】題，命題對話會換成正式題。
//   每關 7 格：1–3 配合（3 句配 4 個成語，多 1 個干擾）、4 是非（○／×）、5 看圖（選擇題＋圖片）、6 選擇、7 延伸閱讀（單格題組）
//   結構帶 tower（一關一層）＝百鍊之塔「校本・成語階」；島標「四上」（exam 欄），島心＝虛擬島心（五關混合）。
// CLI：node fixture-xb.mjs <輸出資料夾> → 寫 x-sb-4a.json，並把這本併進該資料夾的 index.json（沒有就新建）
import { buildBookFiles } from "./books.mjs";

export const XB = "x-sb-4a";
export const XB_LEVELS = [
  ["按部就班", "庖丁解牛", "提綱挈領", "一鼓作氣", "水到渠成"],
  ["臨渴掘井", "臨淵羨魚", "削足適履", "緣木求魚", "見賢思齊"],
  ["櫛風沐雨", "甘之如飴", "臥薪嘗膽", "不忮不求", "指鹿為馬"],
  ["譁眾取寵", "張冠李戴", "前倨後恭", "暴殄天物", "沽名釣譽"],
  ["倒行逆施", "美輪美奐", "南橘北枳", "固若金湯", "甚囂塵上"],
];
// 25 張簡報插圖（教學簡報/成語/成語51-75/_ai生圖/sb_*.jpg → lessons/study-orbit/x-sb-4a/sb_*.webp）
export const XB_PICS = [
  ["anbu", "paoding", "tigang", "yigu", "shuidao"],
  ["linke", "linyuan", "xiaozu", "yuanmu", "jianxian"],
  ["zhifeng", "ganzhi", "woxin", "buzhi", "zhilu"],
  ["huazhong", "zhangguan", "qianju", "baotian", "guming"],
  ["daoxing", "meilun", "nanju", "guruo", "shenxiao"],
];
const NO = ["51–55", "56–60", "61–65", "66–70", "71–75"];
const SLOTS = ["基礎", "基礎", "基礎", "基礎", "進階", "應用", "應用"];
const L = "ABCD";

export function fixtureXb({ status = "上線" } = {}) {
  let n = 0;
  const qid = () => `XB4-${String(++n).padStart(4, "0")}`;
  const questions = [], kps = [], blindspots = [], stories = [];
  XB_LEVELS.forEach((cy, li) => {
    const lv = `${XB}-1-${li + 1}`, kp = `${lv}-K1`, B = (i) => `${lv}-B${i}`;
    const base = { level: lv, kp, hint1: "先找句子裡的關鍵詞。", hint2: "把成語放回句子讀讀看。", explanation: "【測試】解析。", status: "可用" };
    kps.push({ code: kp, name: `成語 ${NO[li]}`, subject: "校本", book: XB, level: lv, reviewCard: "", status: "可用" });
    [["意思相近的成語分不清", "先抓句子裡的關鍵詞，再想每個成語在說哪一件事。"], ["照字面亂猜", "成語常常是比喻，不能只看字面。"],
      ["近義、反義弄反", "先用自己的話說出兩個成語的意思，再比一比。"], ["沒回文章找證據", "閱讀題的答案一定在文章裡。"]]
      .forEach(([name, fix], i) => blindspots.push({ code: B(i + 1), name, kp, level: lv, fix, ex: "【測試】例子。", chk: "把成語放回句子，意思通不通？", status: "可用" }));
    stories.push({ level: lv, book: XB, title: `${cy[1]}的故事`, body: `這是第 ${li + 1} 關的故事卡（測試用）：${cy.join("、")}，每一個成語背後都有一段古人的故事，等你闖關翻開。`.slice(0, 58), status: "可用" });

    // 第 1–3 格：配合（左 3 句、右 4 個成語，多 1 個干擾）×4（1 母題＋3 變式）
    let m0 = "";
    for (let k = 0; k < 4; k++) {
      const pick = [0, 1, 2, 3, 4].filter((x) => x !== k % 5).slice(0, 4); // 右欄 4 個（輪流少 1 個）
      const right = pick.map((x) => cy[x]), use = [(k + 1) % 4, (k + 2) % 4, (k + 3) % 4]; // 左 3 句用右欄的其中 3 個
      const left = li === 0 && k === 0
        ? ["這件專案自從由他接手後，便如同（　　），一切問題皆迎刃而解。", "你講話要（　　），不要拖泥帶水，浪費大家時間。", "做事就是要（　　），絕不可半途而止，導致前功盡棄。"]
        : use.map((x, j) => `【測試】第 ${li + 1} 關配合第 ${k + 1} 組第 ${j + 1} 句：這時候正適合用（　　）來形容。`);
      const ansIdx = li === 0 && k === 0 ? [right.indexOf("庖丁解牛"), right.indexOf("提綱挈領"), right.indexOf("一鼓作氣")] : use;
      const q = { ...base, id: qid(), type: "配合", slot: 1, span: 3, mother: m0, stem: "把句子和最適合填入（　）的成語連起來。",
        left, right, answer: ansIdx.map((x, j) => `${j + 1}${L[x]}`).join(","),
        optionBlindspots: `1=${B(1)}\n2=${B(1)}\n3=${B(2)}`, blindspots: [B(1), B(2)] };
      if (li === 0 && k === 0) Object.assign(q, { hint1: "先找每一句的關鍵：問題解決、講話重點、不半途而止。有一個成語用不到。", hint2: "「迎刃而解」是做得很順手；「拖泥帶水」的相反是抓住重點。",
        explanation: "庖丁解牛＝做事得心應手；提綱挈領＝抓重點；一鼓作氣＝趁勇氣一口氣做完。水到渠成這次用不到。" });
      if (!m0) m0 = q.id;
      questions.push(q);
    }
    // 第 4 格：是非 ×3（答案 ○／× 輪流；答錯的那一個掛盲點）
    let t0 = "";
    for (let k = 0; k < 3; k++) {
      const ans = k % 2 ? "○" : "×";
      const q = { ...base, id: qid(), type: "是非", slot: 4, span: 1, mother: t0, answer: ans,
        stem: li === 0 && k === 0 ? "庖丁解牛：形容廚師很會煮牛肉料理。" : li === 0 && k === 2 ? "「一鼓作氣」和「半途而廢」意思相近。" : `【測試】第 ${li + 1} 關是非第 ${k + 1} 題：「${cy[k]}」的解釋（答案 ${ans}）。`,
        optionBlindspots: `${ans === "○" ? "×" : "○"}=${B(k === 2 ? 3 : 2)}`, blindspots: [B(k === 2 ? 3 : 2)] };
      if (li === 0 && k === 0) Object.assign(q, { hint1: "這是照字面猜的解釋嗎？", hint2: "庖丁的故事重點是「煮牛肉」，還是「技術熟練」？", explanation: "錯。庖丁解牛比喻對事物瞭解透澈，做事得心應手。" });
      if (!t0) t0 = q.id;
      questions.push(q);
    }
    // 第 5 格：看圖（選擇題＋圖片）×2
    let p0 = "";
    for (let k = 0; k < 2; k++) {
      const a = k === 0 ? 2 : 1, drop = k === 0 ? 1 : 4; // 第 1 題＝範本 v3 示範題（圖是提綱挈領）
      const opts = cy.filter((_, j) => j !== drop), ansText = cy[a], ai = opts.indexOf(ansText);
      const q = { ...base, id: qid(), type: "選擇", slot: 5, span: 1, mother: p0, stem: "這張圖畫的是哪一個成語？", options: opts, answer: L[ai],
        material: `sb_${XB_PICS[li][cy.indexOf(ansText)]}.webp`, materialType: "圖片",
        optionBlindspots: L.split("").filter((x) => x !== L[ai]).map((x) => `${x}=${B(1)}`).join("\n"), blindspots: [B(1)] };
      if (!p0) p0 = q.id;
      questions.push(q);
    }
    // 第 6 格：選擇（純文字，進塔）×4
    let c0 = "";
    for (let k = 0; k < 4; k++) {
      const real = li === 0 && k === 0;
      const opts = real ? ["庖丁解牛", "不忮不求", "按部就班", "櫛風沐雨"] : [cy[k], cy[(k + 1) % 5], cy[(k + 2) % 5], XB_LEVELS[(li + 2) % 5][k]];
      const q = { ...base, id: qid(), type: "選擇", slot: 6, span: 1, mother: c0, options: opts, answer: "A",
        stem: real ? "「廚師切菜又快又好，因為他對每一種食材都非常了解，做起來得心應手。」這種情形適合用下列哪一個成語來形容？" : `【測試】第 ${li + 1} 關選擇第 ${k + 1} 題：哪一個成語最適合？（答案 ${cy[k]}）`,
        optionBlindspots: `B=${B(1)}\nC=${B(2)}\nD=${B(1)}`, blindspots: [B(1), B(2)] };
      if (!c0) c0 = q.id;
      questions.push(q);
    }
    // 第 7 格：延伸閱讀（單格題組，一關一篇、3 題同格輪流）
    const art = li === 0
      ? "古時候，有一位很會處理牛肉的廚師，大家叫他庖丁。他的刀順著牛的骨頭和筋肉之間的縫隙進出，動作輕快又有節奏。庖丁說：「一般的廚師一個月就要換一把刀，因為他們用刀去砍骨頭；我的刀已經用了十九年，刀口還像新磨的一樣，因為我只順著縫隙下刀。」"
      : `【測試】第 ${li + 1} 關延伸閱讀短文：這篇文章介紹「${cy[1]}」的由來。古時候有一個人……後來，人們就用「${cy[1]}」來比喻這種情形。`;
    let g0 = "";
    for (let k = 0; k < 3; k++) {
      const q = { ...base, id: qid(), type: "選擇", slot: 7, span: 1, mother: g0, group: `${lv}-G1`, material: art, materialType: "文章",
        stem: li === 0 && k === 0 ? "庖丁的刀用了十九年還像新的一樣，最主要的原因是什麼？" : `【測試】閱讀第 ${k + 1} 題：文章說的是哪一件事？`,
        options: li === 0 && k === 0 ? ["他只順著牛身體裡的縫隙下刀", "他每天都把刀磨得很利", "他只處理很小的牛", "他用的是最貴的刀"] : [`對的說法${k}`, `錯的說法甲${k}`, `錯的說法乙${k}`, `錯的說法丙${k}`],
        answer: "A", optionBlindspots: `B=${B(4)}\nC=${B(4)}\nD=${B(4)}`, blindspots: [B(4)] };
      if (!g0) g0 = q.id;
      questions.push(q);
    }
  });
  const levels = XB_LEVELS.map((_, i) => ({ code: `${XB}-1-${i + 1}`, name: `成語 ${NO[i]}`, exam: "四上", tower: i + 1, slots: SLOTS }));
  return {
    books: [{ code: XB, name: "四上校本（測試題本）", subject: "校本", status, semester: "四上", updated: "2026-12-20",
      structure: { islands: [{ id: "1", name: "成語島", levels }] } }],
    kps, blindspots, stories, questions, reviewCards: [],
  };
}

/** 跑同步端的 buildBookFiles，回 {index 那一列, 題本檔}（和班網同步產生的格式一樣） */
export function buildXb() {
  const r = buildBookFiles(fixtureXb());
  if (!r.files[XB]) throw new Error("假題本沒通過檢核：\n" + r.log.join("\n"));
  return { entry: r.index.books.find((b) => b.code === XB), book: r.files[XB], log: r.log };
}

import { pathToFileURL } from "node:url";
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { readFileSync, writeFileSync, mkdirSync } = await import("node:fs");
  const dir = process.argv[2];
  if (!dir) { console.error("用法：node fixture-xb.mjs <輸出資料夾>"); process.exit(1); }
  mkdirSync(dir, { recursive: true });
  const { entry, book, log } = buildXb();
  let ix = { books: [] };
  try { ix = JSON.parse(readFileSync(`${dir}/index.json`, "utf8")); } catch { /* 新建 */ }
  ix.books = ix.books.filter((b) => b.code !== XB).concat([entry]);
  writeFileSync(`${dir}/${XB}.json`, JSON.stringify(book) + "\n");
  writeFileSync(`${dir}/index.json`, JSON.stringify(ix) + "\n");
  console.log(log.join("\n"));
}
