/* 教師專區「🌌 自學星圖」（自學星圖 P3 第③步，SPEC_自學星圖_P3皇城四季與三種練習.md §4；FK 線 2026-12-16 依老師定稿範本重排）
 * - 按「載入自學星圖」才打代理 orbit_class（要教師口令；代理 v2.27 起）。點座號 → orbit_student 個人頁。
 * - 數字全部由代理的 classview.mjs 算好；這裡只負責畫，以及把代碼對照成名稱（班網公開的題本檔 data/study-orbit/*.json）。
 * - 只顯示座號、不排名（熱圖、名單一律依座號排）；每格一個結論，點開才有明細（PLAN §六 第 2 點）。
 * - 版面（範本 系統工作流參考資料/教師專區版面範本_FK線_定稿_2026-12-16.html）：上方 4 數字＋可點待辦 →
 *   三個子頁「全班×島／盲點排行／練習與百鍊之塔」。點島名或關卡＝右側欄列出各狀態的座號；點座號＝右側欄改成個人頁（手機＝下方滑出面板）。
 * - 島與關卡的座號名單用 heat 資料在前端算；盲點與百鍊之塔的座號名單要代理 v2.30（bsTop[].seats／ok、tower[].who／none、week[].u），
 *   代理還沒部署時只顯示人數、不壞版。
 * - 退路：P3 SPEC §9 第③步——有問題只要把本區塊藏起來（teacher.js 的 sec-orbit），學生端不受影響。 */
(function () {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const COL = { "國語": "#c2185b", "數學": "#2a78d6", "社會": "#b07a00", "校本": "#c0504d" }; // 同全班儀表板方案 A（社會字色加深，白底可讀）
  const ISLE = ["沒玩", "卡關（試過沒過）", "部分過關", "全過", "島心全金（寶箱開）"];
  const ISLE_MARK = ["", "!", "", "", "★"];
  const md = ymd => ymd ? `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}` : "";
  let api = null, V = null, NAMES = null, body = null, loaded = false;
  let curBook = null, curIsle = -1, curHead = -1, curSeat = 0, curPane = "heat", curStair = null, stuReq = 0;

  // ---------- 名稱對照（公開檔）----------
  async function loadNames() {
    const idx = await App.fetchJSON("data/study-orbit/index.json");
    const N = { books: {}, level: {}, bs: {} };
    for (const b of idx.books || []) {
      N.books[b.code] = { subject: b.subject, islands: {} };
      for (const isl of (b.structure || {}).islands || []) {
        N.books[b.code].islands[isl.id] = isl.name;
        for (const l of isl.levels || []) N.level[l.code] = { name: l.name, isle: isl.name };
      }
    }
    await Promise.all((idx.books || []).map(async b => {
      try { const d = await App.fetchJSON(`data/study-orbit/${b.code}.json`); (d.blindspots || []).forEach(x => { N.bs[x.code] = x.name; }); } catch {}
    }));
    return N;
  }
  const bookOf = code => Object.keys(NAMES.books).filter(b => code.indexOf(b + "-") === 0).sort((a, b) => b.length - a.length)[0] || "";
  const subj = book => (NAMES.books[book] || {}).subject || book;
  /** 一關的名稱：「數學・一億以內的數｜名稱」；虛擬島心＝「…｜島心試煉」 */
  function levelLabel(book, key) {
    const full = book + "-" + key, l = NAMES.level[full];
    if (l) return `${subj(book)}・${l.isle}｜${l.name}`;
    const isl = (V.heat.find(h => h.book === book) || { islands: [] }).islands.find(x => x.core === key);
    return isl ? `${subj(book)}・${isl.name}｜島心試煉` : `${subj(book)} ${key}`;
  }
  function bsLabel(code) {
    const book = bookOf(code), lv = code.replace(/-B\d+$/, "");
    return { name: NAMES.bs[code] || code, where: levelLabel(book, lv.slice(book.length + 1)) };
  }
  /** 島的短名：國語一課一島、島名卻是單元名（同單元重複）→ 改用第一關名稱「・」前的課名 */
  function isleTitle(H, i) {
    const x = H.islands[i], dup = H.islands.filter(y => y.name === x.name).length > 1;
    if (!dup) return String(x.name).split(/[、，]/).pop();
    const k = x.keys[0] || x.core, l = NAMES.level[H.book + "-" + k];
    return l ? String(l.name).split("・")[0] : x.name + " " + (i + 1);
  }
  const shortName = t => t.length > 7 ? t.slice(0, 6) + "…" : t;
  const curH = () => V.heat.find(h => h.book === curBook) || V.heat[0];
  const seatsOf = H => Object.keys(H.rows).map(Number).sort((a, b) => a - b);
  const levelKeys = isl => isl.keys.concat([isl.core]);
  const levelShort = (isl, k) => k === isl.core ? "島心" : String(k).split("-").pop();

  // ---------- 座號名單（一顆一顆的座號，點了開個人頁）----------
  const chip = (s, cls) => `<button type="button" class="sc ${cls || ""}" data-stu="${s}" aria-label="看座號 ${s} 個人頁">${s}</button>`;
  const chips = (arr, cls) => arr.length ? arr.map(s => chip(s, cls)).join("") : `<span class="none">（無）</span>`;
  const line = (lab, arr, cls) => `<div class="who-line"><span class="lab">${lab}</span><span class="chips">${chips(arr, cls)}</span></div>`;

  // ---------- A. 一眼看懂：4 個數字＋這週需要您看的事 ----------
  function kpis() {
    const K = V.kpi, early = V.weekStart < V.since;
    const note = early ? `<span class="s orbit-since">週資料從 ${md(V.since)} 起</span>` : "";
    const tile = (k, v, s, cls = "", extra = "") => `<div class="kpi ${cls}"><span class="k">${k}</span><span class="v">${v}</span>${s}${extra}</div>`;
    const half = K.week3.n * 2 > K.week3.of;
    const stuckList = K.stuck.levels.length
      ? `<details class="orbit-more"><summary>看是哪幾關</summary><ul>${K.stuck.levels.map(x => `<li><a href="#" data-lv-go="${esc(x.book)}|${esc(x.key)}">${esc(levelLabel(x.book, x.key))}</a>：${x.n} 人</li>`).join("")}</ul></details>` : "";
    const dueOk = K.due.pct != null && K.due.pct >= 70;
    return `<div class="o-kpis">
      ${tile("本週自學 ≥3 天", `${K.week3.n}<small>／${K.week3.of} 人</small>`, `<span class="s${half ? " ok" : ""}">${half ? "已過半 ✓" : "目標：過半"}</span>`, "", note)}
      ${tile("全班亮度", `${K.bright.pct}<small>%</small>`, `<span class="s">${K.bright.lit}／${K.bright.of} 關次</span>`)}
      ${tile("卡關星", `${K.stuck.n}<small> 關</small>`, `<span class="s">≥3 人挑戰 2 次仍 0 星</span>`, K.stuck.n ? "warn" : "", stuckList)}
      ${tile("到期複習答對率", K.due.pct == null ? `<small>本週還沒有到期卡</small>` : `${K.due.pct}<small>%</small>`,
        `<span class="s${dueOk ? " ok" : ""}">${K.due.tries ? `${K.due.pass}／${K.due.tries} 次・` : ""}目標 70%${dueOk ? " ✓" : ""}</span>`, "", note)}
    </div>`;
  }
  const seatList = a => a.map(s => typeof s === "object" ? `${s.seat}（${s.n} 張）` : s).join("、");
  const firstSeat = a => typeof a[0] === "object" ? a[0].seat : a[0];
  function todoItem(x) {
    const a = (tag, cls, text, link, attr) => link
      ? `<a class="todo" href="#" ${attr}><span class="tg ${cls}">${tag}</span><span>${text}</span><b>${link}</b></a>`
      : `<div class="todo"><span class="tg ${cls}">${tag}</span><span>${text}</span></div>`;
    if (x.t === "zero") return a("未自學", "t-zero", `座號 ${seatList(x.seats)} 本週還沒自學（上週有 2 天以上）`, `看 ${firstSeat(x.seats)} 號 ›`, `data-stu="${firstSeat(x.seats)}"`);
    if (x.t === "stuck") return a("卡關", "t-stuck", `${esc(levelLabel(x.book, x.key))}：${x.n} 人挑戰 2 次仍 0 星`, "看這關 ›", `data-lv-go="${esc(x.book)}|${esc(x.key)}"`);
    if (x.t === "bs") { const b = bsLabel(x.code); return a("盲點", "t-bs", `「${esc(b.name)}」（${esc(b.where)}）本週 ${x.n} 人拿到卡、還沒克服`, "看盲點 ›", `data-o="bs"`); }
    if (x.t === "due") return a("到期卡", "t-due", `座號 ${seatList(x.seats)} 到期卡還沒確認`, `看 ${firstSeat(x.seats)} 號 ›`, `data-stu="${firstSeat(x.seats)}"`);
    if (x.t === "streak") return a("鼓勵", "t-good", `👏 座號 ${seatList(x.seats)} 連續自學 5 天以上`);
    return "";
  }

  // ---------- B1. 全班 × 島（熱圖＋右側欄）----------
  function drawHeat() {
    const H = curH();
    const hm = body.querySelector("#o-hm"), crumb = body.querySelector("#o-crumb"), legend = body.querySelector("#o-legend");
    body.querySelectorAll("#o-books [data-book]").forEach(b => b.classList.toggle("on", b.dataset.book === (H && H.book)));
    if (!H) { hm.innerHTML = `<p class="empty-hint">還沒有題本。</p>`; crumb.innerHTML = legend.innerHTML = ""; return; }
    const seats = seatsOf(H);
    const days = s => { const w = V.week[s] || { n: 0 }; return `<td class="days" title="本週 ${w.n} 天">${"●".repeat(Math.min(w.n, 7))}<span>${"●".repeat(Math.max(0, 5 - w.n))}</span></td>`; };
    let head, cells, foot;
    if (curIsle < 0) {
      head = H.islands.map((x, i) => `<th class="sh${i === curHead ? " on" : ""}" data-isle="${i}" title="${esc(x.name)}：點了看這座島誰過關">${esc(shortName(isleTitle(H, i)))}</th>`).join("");
      cells = s => H.rows[s].map(v => `<td class="c i${v}" title="${ISLE[v]}">${ISLE_MARK[v]}</td>`).join("");
      foot = H.islands.map((_, i) => `<td>${seats.filter(s => H.rows[s][i] >= 3).length}</td>`).join("");
      crumb.innerHTML = `點<b>島名</b>看這座島誰過關・點<b>座號</b>看個人頁`;
      legend.innerHTML = ISLE.map((t, i) => `<span><i class="c i${i}">${ISLE_MARK[i]}</i>${t}</span>`).join("") + `<span>底列＝全過人數</span>`;
    } else {
      const isl = H.islands[curIsle], ks = levelKeys(isl);
      head = ks.map((k, j) => { const l = NAMES.level[H.book + "-" + k]; return `<th class="sh${j === curHead ? " on" : ""}" data-lv="${j}" title="${esc(l ? l.name : "島心試煉")}：點了看這一關誰過關">${esc(levelShort(isl, k))}</th>`; }).join("");
      cells = s => ks.map(k => { const v = H.detail[s][H.keys.indexOf(k)]; return `<td class="c i${v + 1}${k === isl.core ? " core" : ""}" title="${v < 0 ? "沒玩" : v === 0 ? "卡關" : v + " 星"}">${v === 0 ? "!" : ""}</td>`; }).join("");
      foot = ks.map(k => `<td>${seats.filter(s => H.detail[s][H.keys.indexOf(k)] >= 1).length}</td>`).join("");
      crumb.innerHTML = `<button type="button" class="tz-btn tz-ghost tz-sm" data-isle-back>← 全部島</button> <b>${esc(isleTitle(H, curIsle))}</b>・點<b>關卡</b>看誰過關`;
      legend.innerHTML = ["沒玩", "卡關", "1 星", "2 星", "3 星"].map((t, i) => `<span><i class="c i${i}">${i === 1 ? "!" : ""}</i>${t}</span>`).join("")
        + `<span><i class="c i3 core"></i>圓形＝島心</span><span>底列＝過關人數</span>`;
    }
    hm.innerHTML = `<table><thead><tr><th>座號</th>${head}<th>本週</th></tr></thead>
      <tbody>${seats.map(s => `<tr class="${s === curSeat ? "sel" : ""}"><td class="seat"><button type="button" data-stu="${s}" aria-label="看座號 ${s} 個人頁">${s}</button></td>${cells(s)}${days(s)}</tr>`).join("")}</tbody>
      <tfoot><tr><td>過關</td>${foot}<td></td></tr></tfoot></table>`;
  }
  const side = () => body.querySelector("#o-stu");
  const closeBtn = `<button type="button" class="tz-btn tz-ghost tz-sm o-close" data-close aria-label="關閉">✕</button>`;
  function sideEmpty() {
    side().classList.remove("open");
    side().innerHTML = `<p class="o-stu-empty">👆 點<b>島名</b>：看這座島誰過關<br>👈 點<b>座號</b>：看個人頁</p>`;
  }
  function sideOpen(html) { const el = side(); el.classList.add("open"); el.innerHTML = closeBtn + html; }
  function isleRoster(i) {
    curHead = i; curSeat = 0; drawHeat();
    const H = curH(), seats = seatsOf(H), g = v => seats.filter(s => H.rows[s][i] === v);
    sideOpen(`<b class="o-ttl">🏝️ ${esc(isleTitle(H, i))}</b>
      <p class="meta-s">全過 ${g(3).length + g(4).length}／${seats.length} 人・<a href="#" data-isle-open="${i}">看每一關 ›</a></p>
      ${line("<b>★ 島心全金</b>", g(4), "g4")}${line("<b>✓ 全過</b>", g(3), "g3")}${line("部分過關", g(2), "g2")}${line('<b class="red-t">! 卡關</b>', g(1), "g1")}${line("沒玩", g(0), "g0")}`);
  }
  function levelRoster(j) {
    curHead = j; curSeat = 0; drawHeat();
    const H = curH(), seats = seatsOf(H), isl = H.islands[curIsle], k = levelKeys(isl)[j], col = H.keys.indexOf(k);
    const g = v => seats.filter(s => H.detail[s][col] === v), l = NAMES.level[H.book + "-" + k];
    const name = k === isl.core ? "島心試煉" : `第 ${levelShort(isl, k)} 關${l ? "・" + l.name : ""}`;
    sideOpen(`<b class="o-ttl">${esc(isleTitle(H, curIsle))}・${esc(name)}</b>
      <p class="meta-s">過關（1 星以上） ${g(1).length + g(2).length + g(3).length}／${seats.length} 人</p>
      ${line("<b>3 星</b>", g(3), "g4")}${line("<b>2 星</b>", g(2), "g3")}${line("1 星", g(1), "g2")}${line('<b class="red-t">! 卡關</b>', g(0), "g1")}${line("沒玩", g(-1), "g0")}`);
  }
  function openIsle(i) { curIsle = i; curHead = -1; drawHeat(); if (!curSeat) sideEmpty(); }
  /** 從待辦／卡關清單跳到某一關：切題本、展開那座島、右側欄列出那一關的座號 */
  function goLevel(book, key) {
    curBook = book; showPane("heat");
    const H = curH(), i = H.islands.findIndex(x => levelKeys(x).includes(key));
    if (i < 0) { curIsle = -1; drawHeat(); return; }
    curIsle = i; levelRoster(levelKeys(H.islands[i]).indexOf(key));
    side().scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // ---------- 個人頁（右側欄；手機＝下方滑出面板）----------
  function towerTop(T) {
    if (!T) return "";
    const o = Array.isArray(T) ? { ma: T } : T, nm = { ch: "國語", ma: "數學", so: "社會" };
    const parts = ["ch", "ma", "so"].filter(k => o[k]).map(k => `${nm[k]}第 ${o[k][0] || 0} 層`);
    return parts.length ? `（最高過到：${parts.join("、")}）` : "";
  }
  async function student(seat) {
    curSeat = seat; curHead = -1; showPane("heat"); drawHeat();
    const req = ++stuReq;
    sideOpen(`<b class="o-ttl">座號 ${seat}</b><p class="meta-s">讀取中…</p>`);
    side().scrollIntoView({ behavior: "smooth", block: "nearest" });
    const S = await api("orbit_student", { seat }).catch(() => ({ ok: false, error: "連線失敗" }));
    if (req !== stuReq) return; // 等待中又點了別人
    if (!S.ok) { sideOpen(`<b class="o-ttl">座號 ${seat}</b><p class="meta-s">❌ ${esc(S.error || "讀取失敗")}</p>`); return; }
    const cons = S.books.map(b => `<div class="orbit-crow"><span class="sj" style="color:${COL[b.subject] || "#57606f"}">${esc(b.subject)}</span><div class="isles">${b.islands.map(x => {
      const dots = x.cells.map(v => `<i class="dot l${v}"></i>`).join("") + `<i class="dot dia l${x.coreCell}"></i>`;
      return `<span class="isle" title="${esc(x.name)}：${ISLE[x.state]}">${dots}${x.state === 4 ? "🎁" : ""}</span>`;
    }).join("")}</div></div>`).join("");
    const cards = S.books.flatMap(b => b.cards.filter(c => c.st !== "wait"));
    const cardList = cards.length ? `<ul>${cards.map(c => { const n = bsLabel(c.code); return `<li><span class="tg ${c.st === "due" ? "t-due" : "t-bs"}">${c.st === "due" ? "7 天到了" : "待複習"}</span> ${esc(n.name)} <small class="meta-s">${esc(n.where)}</small></li>`; }).join("")}</ul>` : `<p class="meta-s">沒有待複習或到期的卡。</p>`;
    const wait = S.books.reduce((a, b) => a + b.cards.filter(c => c.st === "wait").length, 0), ok = S.books.reduce((a, b) => a + b.overcome, 0);
    sideOpen(`<b class="o-ttl">座號 ${S.seat}</b>
      <p class="wk">${S.days.map((on, i) => `<i class="${on ? "on" : ""}">${"一二三四五六日"[i]}</i>`).join("")}　連續 ${S.streak} 天</p>
      <p class="meta-s">島嶼點燈 ${S.usage.after}・島心試煉 ${S.usage.core}・百鍊之塔 ${S.usage.tower || 0} 層次${towerTop(S.tower)}${S.weekStart < S.since ? `（週資料從 ${md(S.since)} 起）` : ""}</p>
      <h5>星座圖 <span class="meta-s">一點＝一關、一串＝一座島；菱形＝島心；顏色＝最高星等（紅＝試過沒過）</span></h5><div class="orbit-cons">${cons}</div>
      <h5>卡冊 <span class="meta-s">待確認 ${wait}・已結案 ${ok}</span></h5>${cardList}
      <p class="meta-s" style="margin-top:8px">個人頁給個別指導用；學生、家長看不到。</p>`);
  }
  function closeSide() { curSeat = 0; curHead = -1; stuReq++; drawHeat(); sideEmpty(); }

  // ---------- B2. 盲點排行：每項列出「還沒克服／已克服」的座號 ----------
  function bsPane() {
    if (!V.bsTop.length) return `<p class="empty-hint">本週還沒有人拿到新的盲點卡。</p>`;
    const max = Math.max(1, ...V.bsTop.map(x => x.n));
    const hasSeats = V.bsTop.some(x => Array.isArray(x.seats));
    return `<p class="meta-s">本週最多人拿到、還沒克服的盲點（最多 5 個）：紅＝本週拿到還沒克服、綠＝已克服（點座號看個人頁）</p>
      ${V.bsTop.map(x => { const b = bsLabel(x.code); return `<div class="item"><div class="item-h"><span>${esc(b.name)}<small>${esc(b.where)}</small></span><span class="bar"><i style="width:${x.n / max * 100}%"></i></span><b>${x.n} 人</b></div>
        ${Array.isArray(x.seats) ? line("還沒克服", x.seats, "red") + line("已克服", x.ok || [], "green") : ""}</div>`; }).join("")}
      ${hasSeats ? "" : `<p class="meta-s">座號名單要等代理更新到 v2.30 才會出現；目前先顯示人數。</p>`}`;
  }

  // ---------- B3. 練習與百鍊之塔：每層列出「停在這層」的座號 ----------
  const towers = () => V.tower ? (Array.isArray(V.tower) ? V.tower : [V.tower]) : []; /* v2.28 代理回單一物件也照畫 */
  const stairOf = T => T.stair || "ma";
  function towerList(T) {
    const max = Math.max(1, ...T.at.slice(1)), who = Array.isArray(T.who) ? T.who : null, rows = [];
    let top = 0; T.at.forEach((n, i) => { if (n && i) top = i; });
    for (let f = Math.min(T.names.length, top + 1); f >= 1; f--) { /* 只列到「有人到的最高層＋1」，空的高層不佔版面 */
      if (!T.names[f - 1] && !T.at[f]) continue; /* 國社沒有這一層（層號空著）就跳過 */
      rows.push(`<div class="item"><div class="item-h"><span>第 ${f} 層・${esc(T.names[f - 1] || "")}</span><span class="bar"><i style="width:${T.at[f] / max * 100}%;background:#5a4fb8"></i></span><b>${T.at[f]} 人</b></div>
        ${who ? line("停在這層", who[f] || [], "purple") : ""}</div>`);
    }
    const bottom = who
      ? `<div class="item">${line("還沒過任何一層", who[0] || [], "red")}${line("沒玩過", T.none || [], "")}</div>`
      : `<div class="item"><p class="meta-s">還沒過任何一層（含沒玩過）${T.at[0]} 人；座號名單要等代理更新到 v2.30 才會出現。</p></div>`;
    return rows.join("") + bottom;
  }
  function usePane() {
    const list = towers();
    let tw = `<p class="empty-hint">還沒有人玩過百鍊之塔。</p>`, seg = "", meta = "";
    if (list.length) {
      const T = list.find(t => stairOf(t) === curStair) || list.find(t => stairOf(t) === "ma") || list[0];
      curStair = stairOf(T);
      seg = list.length > 1 ? `<div class="tz-seg tz-big" id="o-stairs">${list.map(t => { const s = String(t.title || "").split("・")[0]; return `<button type="button" data-stair="${stairOf(t)}" class="${stairOf(t) === curStair ? "on" : ""}" style="color:${COL[s] || "inherit"}">${esc(s || t.title)}</button>`; }).join("")}</div>` : "";
      meta = `<span class="meta-s">${esc(T.title || "數學・算力階")}：玩過 ${T.played} 人</span>`;
      tw = towerList(T);
    }
    const U = V.usage, umax = Math.max(1, U.after, U.core, U.tower || 0);
    const bar = (t, n, c) => `<div class="barrow"><span>${t}</span><span class="bar"><i style="width:${n / umax * 100}%;background:${c}"></i></span><b>${n}</b></div>`;
    const seats = Object.keys(V.week).map(Number).sort((a, b) => a - b);
    const hasU = seats.some(s => typeof V.week[s].u === "number");
    const idle = seats.filter(s => V.week[s].u === 0);
    return `<div class="tz-toolbar"><b class="o-sub-t">🗼 百鍊之塔：各層停在哪裡</b>${seg}${meta}</div>
      ${tw}
      <h4 class="sub-h">三種練習・本週回合數${V.weekStart < V.since ? ` <small class="meta-s">週資料從 ${md(V.since)} 起</small>` : ""}</h4>
      ${bar("島嶼點燈", U.after, "#1baf7a")}${bar("島心試煉", U.core, "#eda100")}${bar("百鍊之塔", U.tower || 0, "#5a4fb8")}
      ${hasU ? line("本週三種都沒練", idle, "red") : ""}`;
  }

  // ---------- 子頁切換 ----------
  function showPane(k) {
    curPane = k;
    body.querySelectorAll("#o-seg button").forEach(b => b.classList.toggle("on", b.dataset.o === k));
    ["heat", "bs", "use"].forEach(x => { const el = body.querySelector("#o-" + x); if (el) el.hidden = x !== k; });
  }

  function render() {
    const miss = (V.missing || []).length ? `<p class="meta-s" style="color:#b3261e">⚠️ 有 ${V.missing.length} 本題本暫時讀不到 Notion 進度，部分學生先當「沒玩」顯示；稍後重新整理。</p>` : "";
    const meta = document.getElementById("orbit-meta");
    if (meta) meta.textContent = `資料時間 ${(V.at || "").slice(11, 16)}・在學 ${V.n} 人`;
    body.innerHTML = `${miss}
      <div class="o-top">
        ${kpis()}
        <div class="o-todo"><h4>📌 這週需要您看的事</h4>
          ${V.todo.length ? V.todo.map(todoItem).join("") : `<p class="meta-s">這週沒有需要特別注意的事。</p>`}</div>
      </div>
      <div class="tz-seg tz-big o-seg" id="o-seg"><button type="button" data-o="heat">🗺️ 全班 × 島</button><button type="button" data-o="bs">🧩 盲點排行</button><button type="button" data-o="use">🗼 練習與百鍊之塔</button></div>
      <div class="o-pane" id="o-heat">
        <div class="tz-toolbar">
          <div class="tz-seg tz-big" id="o-books">${V.heat.map(h => `<button type="button" data-book="${esc(h.book)}" style="color:${COL[h.subject] || "#57606f"}">${esc(h.subject || h.book)}</button>`).join("")}</div>
          <span id="o-crumb" class="crumb"></span>
        </div>
        <div class="o-heat-wrap">
          <div class="o-heat-main"><div class="orbit-hm" id="o-hm"></div><div class="orbit-legend" id="o-legend"></div></div>
          <aside class="o-stu" id="o-stu" aria-live="polite"></aside>
        </div>
      </div>
      <div class="o-pane" id="o-bs" hidden>${bsPane()}</div>
      <div class="o-pane" id="o-use" hidden>${usePane()}</div>`;
    showPane(curPane);
    drawHeat();
    if (curSeat) student(curSeat); else sideEmpty();
  }

  function onClick(e) {
    const t = e.target.closest("[data-stu],[data-isle],[data-lv],[data-isle-open],[data-isle-back],[data-close],[data-o],[data-book],[data-stair],[data-lv-go]");
    if (!t || !body.contains(t) || !V) return;
    if (t.tagName === "A") e.preventDefault();
    const d = t.dataset;
    if (d.stu) return student(Number(d.stu));
    if (d.isle !== undefined) return isleRoster(Number(d.isle));
    if (d.lv !== undefined) return levelRoster(Number(d.lv));
    if (d.isleOpen !== undefined) return openIsle(Number(d.isleOpen));
    if (d.isleBack !== undefined) return openIsle(-1);
    if (d.close !== undefined) return closeSide();
    if (d.o) return showPane(d.o);
    if (d.book) { curBook = d.book; curIsle = -1; curHead = -1; drawHeat(); if (!curSeat) sideEmpty(); return; }
    if (d.stair) { curStair = d.stair; body.querySelector("#o-use").innerHTML = usePane(); return; }
    if (d.lvGo) { const [book, key] = d.lvGo.split("|"); return goLevel(book, key); }
  }

  async function load(force) {
    body.innerHTML = `<p class="empty-hint">讀取全班自學星圖…（第一次約 5–15 秒）</p>`;
    try {
      if (!NAMES) NAMES = await loadNames();
      const r = await api("orbit_class", force ? { t: Date.now() } : {});
      if (!r.ok) { body.innerHTML = `<p class="empty-hint">❌ ${esc(r.error || "讀取失敗")}${/未知的動作/.test(r.error || "") ? "（代理還不是 v2.27，請重新部署）" : ""}</p>`; return; }
      V = r;
      if (!curBook || !V.heat.some(h => h.book === curBook)) curBook = ((V.heat.find(h => h.subject === "數學") || V.heat[0]) || {}).book;
      render();
    } catch (e) { body.innerHTML = `<p class="empty-hint">❌ 讀取失敗：${esc(e.message)}</p>`; }
  }

  window.OrbitTeacher = {
    mount(callApi) {
      body = document.getElementById("orbit-body");
      if (!body) return;
      api = callApi; loaded = false;
      const lock = document.getElementById("orbit-lock"), btn = document.getElementById("orbit-load"), reload = document.getElementById("orbit-reload");
      const open = () => { if (loaded) return; loaded = true; if (lock) lock.hidden = true; load(false); };
      this.open = open;
      if (btn) btn.addEventListener("click", open);
      if (reload) reload.addEventListener("click", () => { if (loaded) load(true); else open(); });
      body.addEventListener("click", onClick);
    },
  };
})();
