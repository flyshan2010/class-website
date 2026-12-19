/**
 * 全班潔牙達成率（老師 2026-12-19 定：一週 ≥75% → 在學每人 +5 幣；原 80%，同日改 75%；第一版只試算、不入帳，U44）。
 * 週結試算 f24 與歷史試算 f58 共用這一支（U83：同一套判斷只寫一處）。
 *   沒潔牙＝該生當天有負向紀錄、描述含「潔牙」或「含氟」（含氟日檢核台只出含氟卡＝當天的潔牙，
 *          class-manager routine.js；不算進來的話含氟日會變成全班 100%）。同一人同一天只算一次
 *          （檢核台會同時送「常規未達成」＋班規⑦兩筆）。
 *   應潔牙＝在學人數 × 工作日 −「到校請假」的人次。
 * 紀錄格式：{ date: "YYYY-MM-DD", pn: "＋"|"－"|"中性", desc, students: [學生頁 id] }
 */
export const TEETH_TARGET = 75, TEETH_PAY = 5;

export function classTeethRate(recs, rosterIds, days) {
  const inRoster = new Set(rosterIds), dayset = new Set(days);
  const miss = new Set(), leave = new Set();
  for (const r of recs) {
    if (!dayset.has(r.date)) continue;
    const desc = String(r.desc ?? "");
    for (const sid of r.students ?? []) {
      if (!inRoster.has(sid)) continue;
      const key = `${sid}|${r.date}`;
      if (desc.includes("到校請假")) leave.add(key);
      else if (r.pn === "－" && (desc.includes("潔牙") || desc.includes("含氟"))) miss.add(key);
    }
  }
  for (const k of leave) miss.delete(k);
  const due = inRoster.size * dayset.size - leave.size;
  const rate = due > 0 ? (1 - miss.size / due) * 100 : NaN;
  return { due, miss: miss.size, rate, hit: Number.isFinite(rate) && rate >= TEETH_TARGET };
}

/** 達成率顯示到小數一位（.5 進位，不用預設 round）。 */
export const pct = x => (Number.isFinite(x) ? (Math.floor(x * 10 + 0.5) / 10).toFixed(1) + "%" : "—");
