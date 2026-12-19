// 全班 SEL 成長雷達聚合（學期回顧頁 recap-extra.json 的 sel 段）
// 隱私：只出全班平均，該週已發布報告 < minN 不出（避免回推個人）。
// 基準線（老師 2026-12-19 裁定）：取「本學年最早 3 個有效週」的平均當虛線，
//   避開第 1 週全班同分的偏差；下學期延續上學期資料（同一學年＝同一年級的上下學期），
//   換學年（升年級）才重新起算。
const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };

// 「四上第16週(12/14-12/18)」→ { grade:4, half:0, sem:"四上", week:16, start:"12/14", end:"12/18" }
export function parsePeriod(period) {
  const s = String(period || "");
  const sm = s.match(/([一二三四五六])([上下])/);
  const wm = s.match(/第\s*(\d+)\s*週/);
  if (!sm || !wm) return null;
  const dm = s.match(/\((\d{1,2}\/\d{1,2})\s*[-–~]\s*(\d{1,2}\/\d{1,2})\)/);
  return { grade: CN[sm[1]], half: sm[2] === "上" ? 0 : 1, sem: sm[1] + sm[2],
    week: Number(wm[1]), start: dm?.[1] || "", end: dm?.[2] || "" };
}

// 小數一位、.5 進位（不用預設捨入，分數都是正數）
const r1 = x => Math.floor(x * 10 + 0.5 + 1e-9) / 10;

// rows：已發布的「每週」報告列，每列 { 期間, <能力>分數 }；分數空字串＝未填
export function aggregateSel(rows, { abilities, minN = 5, baselineWeeks = 3 }) {
  const byKey = {};
  for (const r of rows) {
    if (!abilities.some(a => r[`${a}分數`] !== "" && r[`${a}分數`] != null)) continue;
    const p = parsePeriod(r["期間"]);
    if (!p) continue;
    const key = (p.grade * 2 + p.half) * 100 + p.week; // 跨學期可排序，四上第1週與四下第1週不會撞在一起
    const g = byKey[key] ||= { key, ...p, period: r["期間"], n: 0,
      sum: Object.fromEntries(abilities.map(a => [a, 0])) };
    g.n++;
    for (const a of abilities) g.sum[a] += Number(r[`${a}分數`]) || 0;
  }
  const valid = Object.values(byKey).filter(g => g.n >= minN).sort((a, b) => a.key - b.key);
  if (!valid.length) return { weeks: [], baseline: null };
  const grade = valid[valid.length - 1].grade;            // 本學年＝最新一週的年級
  const scope = valid.filter(g => g.grade === grade);
  const avgOf = gs => {
    const n = gs.reduce((t, g) => t + g.n, 0);
    return Object.fromEntries(abilities.map(a => [a, r1(gs.reduce((t, g) => t + g.sum[a], 0) / n)]));
  };
  const weeks = scope.map(g => ({ week: g.week, sem: g.sem, period: g.period, n: g.n, avg: avgOf([g]) }));
  const base = scope.slice(0, baselineWeeks);
  const b0 = base[0], b1 = base[base.length - 1];
  const span = b0.sem === b1.sem
    ? (b0.week === b1.week ? `${b0.sem}第${b0.week}週` : `${b0.sem}第${b0.week}–${b1.week}週`)
    : `${b0.sem}第${b0.week}週–${b1.sem}第${b1.week}週`;
  const dates = b0.start && b1.end ? `(${b0.start}-${b1.end})` : "";
  const baseline = { label: base.length > 1 ? `${span}平均${dates}` : `${span}${dates}`,
    weeks: base.length, avg: avgOf(base) };
  return { weeks, baseline };
}
