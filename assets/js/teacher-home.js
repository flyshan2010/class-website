/* 教師專區「首頁」（老師 2026-12-24 定稿範本）：老師場景＋上課狀態＋等我處理＋交辦＋課表＋聯絡簿＋集資＋倒數＋捷徑。
 * 只讀班網現有的 data/*.json；申請與任務由 teacher.js 載入後呼叫 setData() 餵進來，按鈕也交回 teacher.js 處理，
 * 這裡不碰口令、不打代理。圖在 bear.js，樣式在 teacher-home.css。 */
window.TeacherHome = (() => {
  const esc = s => App.esc(s), $ = id => document.getElementById(id);
  const toMin = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const addDay = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const dayDiff = (iso, d) => Math.round((Date.parse(iso + "T00:00:00Z") - Date.parse(isoOf(d) + "T00:00:00Z")) / 864e5);
  const pad = n => String(n).padStart(2, "0"), md = iso => `${+iso.slice(5, 7)}/${+iso.slice(8)}`;
  const hd = (t, right = "") => `<div class="bh-hh2"><h2>${t}</h2>${right}</div>`;
  const box = (k, inner = "") => `<section class="bh-h" id="bh-h-${k}">${inner}</section>`;
  // 首頁放最常用的 4 個快速鍵（名稱對 data/quick-keys.json，Notion 改名就自動少一顆，不會壞）
  const HOME_KEYS = ["記錄", "買東西", "本週學習報告", "改聯絡簿"];
  const DOORS = [["dash", "全班學習儀表板", "點進去再載入", "#cfe3ff"], ["orbit", "自學星圖", "點進去再載入", "#dcd3fb"],
    ["essay", "作文說明單", "", "#ffd3db"], ["counsel", "輔導紀錄", "點進去再載入", "#bfeedd"]];
  const LINK_BG = ["#dcd3fb", "#cfe3ff", "#ffe0b0", "#ffd3db", "#bfeedd", "#fff0a8"];
  const MAX_ROWS = 6;

  // 老師（bear.js 的 cast）：按場景右下角「換老師」輪流換，記在這台電腦
  const SKIN_KEY = "teacherBearSkin", cast = Bear.cast.map(c => c.id);
  let who = (() => { try { return (localStorage.getItem(SKIN_KEY) || "").split("|")[0]; } catch { return ""; } })();
  if (!cast.includes(who)) who = cast[0];
  const art = k => Bear.art(who, k);
  const applySkin = () => {
    $("bh-bd").dataset.skin = who; $("tz-cat").innerHTML = art("head");
    $("bh-runner").outerHTML = art("runner"); $("bh-claw").outerHTML = art("claw");
    // 其他時段的圖先載好，免得換時段時才慢慢出來
    ["break", "off", "work"].forEach(k => (art(k).match(/src="[^"]+"/g) || []).forEach(m => { new Image().src = m.slice(5, -1); }));
  };

  let ctx, data, state, shown, runId = 0, goalNo = 0, timer = 0;
  const items = { redeem: null, proposal: null, task: null };

  // ---------- 今天的課表與現在的狀態 ----------
  const holidayOf = iso => data.cal.find(e => e.type === "放假" && iso >= e.date && iso <= (e.endDate || e.date));
  const inTerm = iso => !data.terms.length || data.terms.some(s => s.週.some(w => (iso >= w.上課起 && iso <= w.上課迄) || w.預排日?.includes(iso)));
  const dayPlan = d => {
    const iso = isoOf(d), dow = d.getDay(), hol = holidayOf(iso);
    if (hol) return { off: hol.title, segs: [] };
    if (dow < 1 || dow > 5) return { off: "週末", segs: [] };
    if (!inTerm(iso)) return { off: "放假中", segs: [] };
    const table = data.sch.table, ov = data.ov[iso] || {};
    const teacherOf = sub => table.flat().find(c => c && c.subject === sub)?.teacher;
    const segs = data.sch.periods.map((p, i) => {
      const c = table[i][dow - 1], o = ov[p.name], subject = o ? o.subject : c && (c.subject || c); // 晨掃、早自修、午休是純文字格
      if (!subject) return null;
      const [a, b] = p.time.split("-").map(toMin);
      const teacher = o ? (o.kind === "補課" ? "導師" : teacherOf(subject)) : c.teacher, lesson = /^第.節$/.test(p.name);
      return { name: p.name, subject, a, b, lesson, other: lesson && !!teacher && teacher !== "導師" };
    }).filter(Boolean);
    return { off: segs.length ? "" : table.length ? "今天沒課" : "課表讀不到", segs };
  };
  const WORD = { 晨掃: "晨掃中", 早自修: "早自修", 朝會: "朝會中", 午休: "午休中" };
  const stateAt = d => {
    const t = d.getHours() * 60 + d.getMinutes(), plan = dayPlan(d), segs = plan.segs, lessons = segs.filter(s => s.lesson);
    const base = { d, segs, lessons, done: lessons.filter(s => t >= s.b).length, now: -1, batt: 100, board: "" };
    const tomorrow = dayPlan(addDay(d, 1)).off ? "明天放假" : "明天見";
    if (plan.off) return { ...base, m: "off", word: "放假囉", side: "★", t1: plan.off, t2: "好好休息", now1: plan.off === "課表讀不到" ? "課表讀不到，請重新整理" : `${plan.off}，好好休息` };
    const first = segs[0].a, last = segs[segs.length - 1].b;
    if (t < first) return { ...base, m: "off", word: "早安囉", side: "★", tag: "準備出門", t1: "還沒上課", t2: `${first - t} 分後${segs[0].name}`, now1: `還沒上課，${first - t} 分後${segs[0].name}` };
    if (t >= last) return { ...base, m: "off", word: "放學了", side: "★", t1: "放學", t2: tomorrow, now1: `放學了，${tomorrow}` };
    const batt = Math.round(100 - 80 * (t - first) / (last - first)), cur = segs.find(s => t >= s.a && t < s.b);
    if (cur && cur.lesson) {
      const left = `${cur.b - t} 分後下課`;
      return { ...base, batt, m: "work", word: "上課中", side: "▶◀", now: lessons.indexOf(cur), tag: `${cur.name}・${cur.subject}${cur.other ? "（科任）" : ""}`, t1: cur.name, t2: left, now1: `${cur.name} ${cur.subject}，${left}` };
    }
    if (cur) {
      const word = WORD[cur.subject] || WORD[cur.name] || "休息中", left = `${cur.b - t} 分後結束`;
      return { ...base, batt, m: "break", word, side: "◆", board: cur.subject, tag: cur.subject, t1: cur.subject, t2: left, now1: `${cur.subject}，${left}` };
    }
    const next = segs.find(s => s.a > t), prev = [...segs].reverse().find(s => s.b <= t), gap = next.a - prev.b, left = next.a - t;
    const lunch = next.name === "午休", label = next.lesson ? `${next.name} ${next.subject}` : next.name;
    return { ...base, batt, m: "break", word: lunch ? "吃午餐" : "下課了", side: "◆", board: lunch ? "午餐時間" : gap === 10 ? "下課十分鐘" : "下課時間",
      t1: lunch ? "午餐" : "下課", t2: `${left} 分後${next.lesson ? "上課" : next.name}`, now1: `${lunch ? "午餐時間" : "下課中"}，${left} 分後${label}` };
  };

  // ---------- 跟著時段變的三張卡 ----------
  const draw = {
    flip: s => {
      const [l, r] = s.side.length > 1 ? s.side : [s.side, s.side], fl = t => [...t].map(c => `<i>${c}</i>`).join("");
      $("bh-h-flip").innerHTML = `<div class="bh-fr bh-big">${fl(l + s.word + r)}</div><div class="bh-fr" id="bh-time">${fl(`${pad(s.d.getHours())}:${pad(s.d.getMinutes())}`)}</div>`;
    },
    scene: s => {
      const el = $("bh-h-scene"); el.dataset.m = s.m;
      el.innerHTML = art(s.m) + `<span class="bh-tag">${esc(s.m === "work" ? s.tag : Bear.tag[who][s.m === "off" ? 1 : 0])}</span><span class="bh-bat">老師電量 <span class="bh-cell"><i style="width:${s.batt}%"></i></span> ${s.batt}%</span>` +
        `<span class="bh-skins"><button type="button" class="bh-skin" data-act="skin" title="目前是${Bear.cast.find(c => c.id === who).name}">換老師</button></span>`;
      if (s.m === "break") $("bh-board").textContent = s.board;
    },
    sch: s => {
      const min = s.d.getHours() * 60 + s.d.getMinutes();
      $("bh-h-sch").innerHTML = `<div class="bh-clkrow">${Bear.clock}<p><b>${esc(s.t1)}</b>${esc(s.t2)}</p></div>` +
        hd("今日課表", s.lessons.length ? `<span class="bh-pill">${s.done}/${s.lessons.length}</span>` : "") +
        (s.lessons.length ? `<ol>${s.lessons.map((l, i) => { const past = min >= l.b, on = i === s.now;
          return `<li class="${past ? "bh-past" : on ? "bh-now" : ""}"><span class="bh-pn">${l.name.slice(1)}</span><b>${esc(l.subject)}</b><small>${l.other ? "科任" : ""}</small><em class="${past ? "bh-dn" : on ? "bh-nw" : ""}"></em></li>`; }).join("")}</ol>`
          : `<p class="bh-hint">今天沒有課</p>`);
      const q = c => $("bh-h-sch").querySelector(c);
      q(".bh-hh").style.transform = `rotate(${min / 2}deg)`; q(".bh-mm").style.transform = `rotate(${min * 6}deg)`; q(".bh-ss").style.animationDelay = `-${s.d.getSeconds()}s`;
    },
  };
  const DYN = Object.keys(draw);
  const pop = k => { const e = $("bh-h-" + k); if (!e) return; e.classList.remove("bh-pop"); void e.offsetWidth; e.classList.add("bh-pop"); };
  const drawAll = () => { DYN.forEach(k => draw[k](state)); shown = state.m; };

  // ---------- 換時段：放學墨丸跑回家、上課被夾回教室 ----------
  const ORDER = ["flip", "wait", "sch", "book", "stu", "task", "goal", "cnt", "link"];
  const stopRun = () => {
    runId++;
    if (!$("bh-bd")) return;
    document.querySelectorAll("#bh-runner,#bh-claw,#bh-trail").forEach(e => { e.style.display = "none"; });
    document.querySelectorAll("#bh-trail g").forEach(e => e.remove());
    $("bh-h-scene").classList.remove("bh-empty");
  };
  const change = () => {
    stopRun();
    const home = $("p-home").classList.contains("on"), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
    if (!home || calm || document.hidden || state.m === "break") { drawAll(); if (home) DYN.forEach(pop); return; }
    const off = state.m === "off", id = runId, bd = $("bh-bd"), path = $("bh-trail").querySelector("path");
    const at = k => { const a = bd.getBoundingClientRect(), r = $("bh-h-" + k).getBoundingClientRect(); return [r.left - a.left + r.width / 2, r.top - a.top + Math.min(r.height / 2, 240)]; };
    const order = ORDER.filter(k => $("bh-h-" + k)), keys = off ? order : [...order].reverse(), pts = [at("scene"), ...keys.map(at), at("scene")], near = [0];
    let line = "M" + pts[0];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      line += `Q${(a[0] + b[0]) / 2 + (b[1] - a[1]) * .18} ${(a[1] + b[1]) / 2 - (b[0] - a[0]) * .18} ${b}`;
      path.setAttribute("d", line); near.push(path.getTotalLength());
    }
    const len = near[near.length - 1], sp = $(off ? "bh-runner" : "bh-claw");
    sp.style.display = "block"; $("bh-h-scene").classList.add("bh-empty");
    if (off) $("bh-trail").style.display = "block";
    shown = state.m;
    let t0, i = 1, lastPaw = 0;
    const visit = k => { if (draw[k]) draw[k](state); pop(k); };
    requestAnimationFrame(function step(t) {
      if (id !== runId || !$("bh-bd")) return;
      t0 ??= t;
      const u = Math.min(1, (t - t0) / 3800), l = len * u, p = path.getPointAtLength(l), q = path.getPointAtLength(Math.min(len, l + 4));
      sp.style.transform = `translate(${p.x}px,${p.y}px)` + (off && q.x < p.x ? " scaleX(-1)" : "");
      if (off && l - lastPaw > 58) {
        lastPaw = l;
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.setAttribute("transform", `translate(${p.x - 10} ${p.y + 30}) scale(.85)`);
        g.innerHTML = Bear.paw.replace(/^<svg[^>]*>|<\/svg>$/g, ""); $("bh-trail").append(g);
      }
      while (i <= keys.length && l >= near[i] - 10) visit(keys[i++ - 1]);
      if (u < 1) requestAnimationFrame(step);
      else { stopRun(); drawAll(); pop("scene"); }
    });
  };
  const tick = () => {
    if (!$("bh-bd")) { clearInterval(timer); return; } // 登出就停
    const prev = state;
    state = stateAt(new Date());
    $("tz-now").textContent = state.now1;
    if (isoOf(prev.d) !== isoOf(state.d)) { drawBook(); drawCnt(); }
    if (state.m !== shown) return change();
    if (prev.d.getMinutes() !== state.d.getMinutes() || prev.d.getHours() !== state.d.getHours()) { if ($("bh-h-scene").classList.contains("bh-empty")) return; drawAll(); }
  };

  // ---------- 等我處理 ----------
  const drawWait = () => {
    const box = $("bh-wl");
    if (!box) return;
    const failed = Object.values(items).includes("err");
    const list = [items.redeem, items.proposal, items.task].filter(Array.isArray).flat(), loading = Object.values(items).includes(null);
    $("bh-all").textContent = loading ? "…" : list.length + (failed ? "＋?" : "");
    box.innerHTML = list.slice(0, MAX_ROWS).map(r => `<li><b>${esc(r.who)}</b><span>${esc(r.title)}<small${r.bad ? ' class="bh-bad"' : ""}>${esc(r.sub)}</small></span><i>${
      r.kind === "redeem" ? `<button type="button" class="bh-ok" data-act="approve" data-id="${esc(r.id)}"${r.blocked ? " disabled" : ""}>${r.blocked ? "未達條件" : "核可"}</button><button type="button" class="bh-no" data-act="reject" data-id="${esc(r.id)}">駁回</button>`
      : r.kind === "proposal" ? `<button type="button" class="bh-ok" data-act="go" data-to="todo:sec-proposal">審核</button>`
      : r.url ? `<a class="bh-ok" href="${esc(r.url)}" target="_blank" rel="noopener">開 Notion</a>`
      : `<button type="button" class="bh-ok" data-act="go" data-to="task:sec-status">查看</button>`}</i></li>`).join("") +
      (list.length > MAX_ROWS ? `<li><span>還有 ${list.length - MAX_ROWS} 件</span><i><button type="button" class="bh-ok" data-act="go" data-to="${list[MAX_ROWS].kind === "task" ? "task:sec-status" : "todo:sec-redeem"}">看全部</button></i></li>` : "") +
      (failed ? `<li><span>有資料讀不到<small>可能是連線問題</small></span><i><button type="button" class="bh-ok" data-act="reload">重新讀取</button></i></li>` : "");
    $("bh-alldone").hidden = loading || failed || list.length > 0;
    if (loading && !list.length) box.innerHTML = `<li class="bh-hint">載入中…</li>`;
  };

  // ---------- 聯絡簿、集資、倒數 ----------
  const drawBook = () => {
    const iso = isoOf(state.d), e = data.book.find(x => x.date === iso);
    const lines = e ? [...String(e.homework || "").split("\n"), ...String(e.bring || "").split("\n").filter(Boolean).map(x => "帶：" + x), ...String(e.notes || "").split("\n")].map(x => x.trim()).filter(Boolean) : [];
    $("bh-h-book").innerHTML = hd("今天聯絡簿", `<span class="bh-pill">${md(iso)}</span>`) +
      (lines.length ? `<ul class="bh-bk">${lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p class="bh-hint" style="flex:1">今天沒有聯絡簿</p>`) +
      (ctx.keys.some(k => k.name === "改聯絡簿") ? `<button type="button" class="bh-wide" data-act="key" data-key="改聯絡簿">要改聯絡簿<small>帶入交辦欄</small></button>` : "");
  };
  const drawGoal = () => {
    const g = data.goals[goalNo % data.goals.length], r = Math.min(1, g.raised / g.target);
    $("bh-h-goal").innerHTML = `<button type="button" class="bh-goal" data-act="goal" aria-label="全班集資${data.goals.length > 1 ? "，點一下看下一個目標" : ""}"><b>全班集資</b><strong>${g.raised}<small>／${g.target} 幣</small></strong><span class="bh-sg"><i style="width:${r * 100}%"></i></span><small>${esc(g.name)}</small><small>${g.backers}／${g.backersNeeded} 人參加</small>${Bear.cup}</button>`;
    $("bh-milk").style.transform = `translateY(${72 * (1 - r)}px)`;
  };
  const wheel = (total, now) => {
    const seg = i => {
      const [a, b] = [.06, .94].map(x => ((i + x) * 360 / total - 90) * Math.PI / 180), P = (R, t) => `${(50 + R * Math.cos(t)).toFixed(2)} ${(50 + R * Math.sin(t)).toFixed(2)}`;
      const col = i + 1 === now ? "#ff9aa8" : i + 1 < now ? ["#8fcbe8", "#ffd98a", "#8fdcc0"][i % 3] : "#f0e1d2";
      return `<path d="M${P(47, a)}A47 47 0 0 1 ${P(47, b)}L${P(27, b)}A27 27 0 0 0 ${P(27, a)}z" fill="${col}"/>`;
    };
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${Array.from({ length: total }, (_, i) => seg(i)).join("")}<path d="M50 20l5 9h-10z" fill="#4a2c2a" transform="rotate(${((now - .5) * 360 / total).toFixed(1)} 50 50)"/><circle cx="50" cy="50" r="17" fill="#fff" class="bh-ol" style="stroke-width:3"/><g transform="translate(38 38)" fill="#f2a45c">${Bear.paw.replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g></svg>`;
  };
  const drawCnt = () => {
    const iso = isoOf(state.d), term = data.terms.find(s => s.週.some(w => (iso >= w.起 && iso <= w.迄) || w.預排日?.includes(iso)));
    const w = term && term.週.find(w => (iso >= w.起 && iso <= w.迄) || w.預排日?.includes(iso));
    const next = (f, today) => data.cal.filter(e => f(e) && (e.date > iso || (today && (e.endDate || e.date) >= iso))).sort((a, b) => a.date < b.date ? -1 : 1)[0];
    const exam = next(e => e.type === "考試" && /^期[中末]考/.test(e.title), true), hol = next(e => e.type === "放假");
    const li = e => e ? `<li>${e.date <= iso ? "<b>今天</b>" : `<b>${dayDiff(e.date, state.d)} 天</b>到`}${esc(e.title)} ${md(e.date)}</li>` : "";
    $("bh-h-cnt").innerHTML = (w ? `<span class="bh-wh">${wheel(term.週.length, w.週次)}</span>` : "") +
      `<ul>${w ? `<li><b>第 ${w.週次} 週</b>共 ${term.週.length} 週</li>` : "<li><b>放假中</b></li>"}${li(exam)}${li(hol)}</ul>`;
  };

  // ---------- 對外 ----------
  const html = c => {
    const count = (id, label, to) => `<button type="button" class="bh-zero" data-act="go" data-to="${to}"><b id="${id}">…</b>${label}</button>`;
    return `<div id="bh-bd">${box("flip")}${box("scene")}${box("wait", hd("等我處理", `<span class="bh-pill" id="bh-all">…</span>`) +
      `<div class="bh-cnts">${count("cnt-redeem", "兌換申請", "todo:sec-redeem")}${count("cnt-proposal", "創造提案", "todo:sec-proposal")}${count("cnt-review", "交辦待審", "task:sec-status")}${count("cnt-fail", "任務失敗", "task:sec-status")}</div>
       <ul class="bh-wl" id="bh-wl"></ul><p class="bh-alldone" id="bh-alldone" hidden>${Bear.paw}都處理完了</p>
       <button type="button" class="bh-wide" data-act="go" data-to="todo:sec-priv">兌換券執行<small id="bh-priv">學生要用券</small></button>`)}${box("sch")}${box("task",
      hd("一句話交辦", `<button type="button" class="bh-hgo" data-act="go" data-to="task:sec-task">全部 ${c.keys.length} 個快速鍵</button>`) +
      `<textarea id="bh-tk" rows="2" aria-label="一句話交辦" placeholder="例：座號12 數學小考粗心 -1"></textarea><div class="bh-qk1">${HOME_KEYS.filter(n => c.keys.some(k => k.name === n)).map(n => `<button type="button" data-act="key" data-key="${esc(n)}">${esc(n)}</button>`).join("")}</div>
       <div class="bh-snd"><button type="button" class="bh-att" data-act="attach">附加照片／檔案</button><button type="button" class="bh-send" data-act="send">送出任務</button></div><p id="bh-tkmsg" role="status"></p>`)}${box("stu",
      hd("學生狀況") + `<div class="bh-doors">${DOORS.map(([k, t, s, bg]) => `<button type="button" style="background:${bg}" data-act="sub" data-sub="${k}"><b>${t}</b><small id="bh-door-${k}">${s}</small></button>`).join("")}</div>`)}${box("book")}${box("goal")}${box("cnt")}${box("link",
      hd("常用頁面") + `<div class="bh-lk">${c.links.map((m, i) => `<a href="${m.href}" style="background:${LINK_BG[i % LINK_BG.length]}"${m.ext ? ' target="_blank" rel="noopener"' : ""}><b>${esc(m.label)}</b>${m.sub ? `<small>${esc(m.sub)}</small>` : ""}</a>`).join("")}</div>`)}
      <svg id="bh-trail" aria-hidden="true"><path/></svg>${art("runner")}${art("claw")}</div>`;
  };
  const mount = async c => {
    ctx = c; Object.assign(items, { redeem: null, proposal: null, task: null });
    const get = (f, d) => App.fetchJSON("data/" + f).catch(() => App.fetchJSON("data/" + f)).catch(() => d); // 讀不到先重試一次
    $("p-home").addEventListener("click", e => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      const a = b.dataset.act;
      if (a === "goal") { goalNo++; drawGoal(); }
      else if (a === "skin") {
        who = cast[(cast.indexOf(who) + 1) % cast.length];
        try { localStorage.setItem(SKIN_KEY, who); } catch { /* 無痕模式：這次有效就好 */ }
        stopRun(); applySkin(); drawAll(); pop("scene");
      }
      else if (a === "key") {
        const k = ctx.keys.find(k => k.name === b.dataset.key), ta = $("bh-tk"), p = k.text.indexOf("＿");
        ta.value = k.text; ta.focus(); if (p >= 0) ta.setSelectionRange(p, p + 1); $("bh-tkmsg").textContent = k.hint || "";
      } else ctx.on(a, b);
    });
    applySkin(); drawWait();
    const [sch, ov, cal, terms, book, goal, essay] = await Promise.all([get("schedule.json", { periods: [], table: [] }), get("schedule-overrides.json", { days: {} }), get("calendar.json", []),
      get("weeks.json", { 學期: [] }), get("contactbook.json", []), get("class-goal.json", {}), get("essay-sheets.json", { sheets: [] })]);
    if (!$("bh-bd")) return; // 載入途中就登出
    data = { sch, ov: ov.days || {}, cal, terms: terms.學期 || [], book, goals: goal.enabled ? (goal.goals || []).filter(g => !g.closed) : [] };
    $("bh-door-essay").textContent = `${(essay.sheets || []).length} 篇`;
    state = stateAt(new Date()); $("tz-now").textContent = state.now1;
    drawAll(); drawBook(); drawCnt();
    if (data.goals.length) drawGoal(); else $("bh-h-goal").innerHTML = `<p class="bh-hint">目前沒有全班集資</p>`;
    clearInterval(timer); timer = setInterval(tick, 1000);
  };
  /* kind＝redeem／proposal／task；list＝陣列（{kind,id,who,title,sub,bad,blocked,url}）或 "err"（讀不到） */
  const setData = (kind, list) => { items[kind] = list; drawWait(); };
  const drop = id => { if (Array.isArray(items.redeem)) { items.redeem = items.redeem.filter(r => r.id !== id); drawWait(); } };
  const setPriv = n => { const e = $("bh-priv"); if (e) e.textContent = `學生要用券，持有中 ${n} 張`; };
  return { html, mount, setData, drop, setPriv, stop: stopRun, stateAt: d => stateAt(d) };
})();
