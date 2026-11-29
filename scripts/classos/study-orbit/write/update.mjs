/**
 * 自學星圖題本改稿｜把已寫進 Notion 的列改成 bundle 現在的內容（2026-11-29 老師裁定）
 *
 * 為什麼：改稿原本由 AI 用連接器逐頁打字，連兩批都把中文打成 \uXXXX 逃逸碼（形近錯字風險）。
 *   改成程式：題目文字一律由 gen.py 從 bundle 產生，不經 AI。
 * 範圍＝資料包的 levels（知識點／盲點／故事卡／題目；觀念複習卡不在這支）。
 * 先全部檢查、一筆不符就整批不改：Notion 該範圍的列和 bundle 一一對上、狀態只能是待審（改已可用的列要先由老師改回待審）。
 *   已可用且內容相同的列不擋（不會動它）。
 * 通過才逐頁只改「內容不同的欄」，狀態欄一律不碰；改完回讀那幾欄。relation 只比有沒有差（題目的盲點、知識點），有差也一併改。
 * log 只印筆數、代碼與欄名，不印內容。
 */
import { toNotionProps, mismatches, readBack } from "./props.mjs";
import { PROMOTE_STEPS, STATUS, call, queryPages } from "./promote.mjs";
import { DS } from "./writer.mjs";

const norm = (x) => String(x).replace(/-/g, "");
/** relation 欄不同就回傳欄名（順序不計） */
export function relationDiffs(props, page, schema) {
  return Object.keys(props).filter((c) => schema[c]?.type === "relation").filter((c) => {
    const want = [].concat(props[c]).map((v) => norm(v).slice(-32)).sort().join();
    const got = (page.properties?.[c]?.relation ?? []).map((r) => norm(r.id)).sort().join();
    return want !== got;
  });
}

export async function runUpdate({ payload, ids, gen, api, execute, log = console.log, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), throttleMs = 350 }) {
  const levels = payload.levels ?? [];
  if (!levels.length || levels.some((x) => !x)) throw new Error("資料包沒有指定關卡範圍 levels");
  const plans = [], problems = [];
  for (const step of PROMOTE_STEPS.filter((s) => s.gen)) {
    const { table, key, label, from } = step;
    const schema = (await call(api, "GET", `/data_sources/${DS[table]}`)).properties ?? {};
    const want = [].concat(step.gen).flatMap((g) => gen(g, ids, undefined, true));
    const expect = new Map(want.map((p) => [p.properties[key], p.properties]));
    const byKey = new Map();
    for (const p of await queryPages(api, table, schema, levels)) {
      const k = readBack(p.properties?.[key]);
      byKey.set(k, [...(byKey.get(k) ?? []), p]);
    }
    for (const [k, v] of byKey) {
      if (!expect.has(k)) problems.push(`${label}：Notion 有但 bundle 沒有 ${k || "（缺鍵）"}`);
      else if (v.length > 1) problems.push(`${label}：Notion 同鍵兩列 ${k}`);
    }
    const todo = [];
    let same = 0;
    for (const [k, props] of expect) {
      const page = byKey.get(k)?.[0];
      if (!page) { problems.push(`${label}：bundle 有但 Notion 沒有 ${k}，先跑 write`); continue; }
      const cur = readBack(page.properties?.[STATUS]);
      const { [STATUS]: _s, ...body } = props;
      const cols = [...new Set([...mismatches({ ...body, [STATUS]: cur }, page.properties), ...relationDiffs(body, page, schema)])];
      if (!cols.length) { same++; continue; }
      if (cur !== from) { problems.push(`${label} ${k}：要改「${cols.join("、")}」，但狀態是「${cur}」不是「${from}」`); continue; }
      const part = Object.fromEntries(cols.map((c) => [c, body[c]]));
      todo.push({ k, id: page.id, cols, part, properties: toNotionProps(part, schema).properties });
    }
    plans.push({ label, todo, same, schema });
  }
  if (problems.length) {
    problems.forEach((p) => log(`❌ ${p}`));
    throw new Error(`檢查不通過 ${problems.length} 項，一列都沒改`);
  }
  const summary = [];
  for (const { label, todo, same, schema } of plans) {
    for (const { k, id, cols, part, properties } of todo) {
      log(`   ${label} ${k}：${cols.join("、")}`);
      if (!execute) continue;
      const r = await api("PATCH", `/pages/${id}`, { properties });
      if (!r.ok) throw new Error(`${label} ${k} 改稿失敗：${r.status} ${r.json?.code ?? ""}（直接重跑會略過已改的）`);
      const bad = [...mismatches(part, r.json.properties), ...relationDiffs(part, r.json, schema)];
      if (bad.length) throw new Error(`${label} ${k} 改完回讀不符：${bad.join("、")}`);
      await sleep(throttleMs);
    }
    summary.push({ label, change: todo.length, already: same });
    log(`${execute ? "✅" : "🔎"} ${label}：${execute ? "已改" : "將改"} ${todo.length} 列，內容已相同 ${same} 列`);
  }
  return { summary };
}
