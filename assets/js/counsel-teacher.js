/* 教師專區「🧭 輔導紀錄」（ClassOS_v3.5_藍圖/SPEC_輔導紀錄.md；老師 2026-12-22 定稿範本）
 * - 按「載入輔導紀錄」才打代理 counsel_load（要教師口令；代理 v2.32 起）；換學生才打 counsel_student。
 * - ⚠️ 輔導內容只放在這支程式的記憶體：不寫 localStorage／sessionStorage、不寫 console、不進網址。重新整理或登出就沒了。
 * - 存檔一定等代理回讀核對成功才清表單；失敗時內容留在畫面上，重按不會重複建列（sendId）。
 * - 欄位檢查這裡先擋一次，代理 counselSave_ 再驗一次（以代理為準）。 */
(function () {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const T = [["life", "生活常規"], ["peer", "人際互動"], ["learn", "學習情況及態度"]], TC = Object.fromEntries(T.map(([k, n]) => [n, k]));
  const H = [["warn", "告誡", "說明規範，提醒改善"], ["track", "持續追蹤", "約好日期再談"], ["case", "個案輔導", "限生活常規、人際互動"], ["refer", "轉介處室", "交由處室處理"]];
  const HC = Object.fromEntries(H.map(([k, n]) => [n, k])), CASE_T = ["生活常規", "人際互動"], OPEN = ["進行中", "持續觀察"];
  const WHO = ["學生本人", "父親", "母親", "其他照顧者", "科任老師"], HELP = ["輔導室", "專任輔導教師", "學校社工", "特教老師", "校外專業人員"], OFFICE = ["輔導室", "學務處", "教務處", "健康中心"];
  const TAIL = /\n?【處理方式】[^\n]*\s*$/, SHOW = 4;
  const pad = n => String(n).padStart(2, "0"), md = d => d ? `${d.slice(5, 7)}/${d.slice(8, 10)}` : "", ymd = d => (d || "").replace(/-/g, "/");
  const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  const yearOf = d => Number(d.slice(0, 4)) - 1911 - (Number(d.slice(5, 7)) < 8 ? 1 : 0), termOf = d => { const m = Number(d.slice(5, 7)); return m >= 8 || m === 1 ? "上" : "下"; };
  const termNo = t => t === "下" ? "2" : "1", tag = (cls, text) => `<span class="cn-tag ${cls}">${esc(text)}</span>`;
  const newId = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `cn-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  let api = null, root = null, D = null, grade = 0, stu = {}, stuReq = 0, busy = false;
  let seat = 0, topics = new Set(), hNow = "", editing = null, trackSrc = null, sendId = "", picked = new Map(), openAll = new Set();
  let fDone = "", fSeat = 0, openRec = "", xSkip = new Set(), xNow = "", view = "new", xView = "step";
  const $ = id => root.querySelector("#" + id), $$ = s => [...root.querySelectorAll(s)];
  const call = (action, params) => api(action, params).catch(() => ({ ok: false, error: "連線失敗，請檢查網路後再試" }));
  const nameOf = s => (D.roster.find(r => r.seat === s) || {}).name || "", isStu = s => D.roster.some(r => r.seat === s);
  const talks = () => D.talks.slice().sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created));
  const thisTerm = t => t.term === termOf(D.today), dueTrack = t => t.handle === "持續追蹤" && !t.tracked;
  const main = t => t.body.replace(TAIL, ""), first = t => (main(t).split("\n")[0] || "").replace("【事由】", "");
  const promise = t => ((t.body.match(/【後續約定】[ \t]*([^\n]+)/) || [])[1] || "").trim();

  function toast(t) {
    let e = document.getElementById("cn-toast");
    if (!e) { e = document.createElement("div"); e.id = "cn-toast"; e.className = "cn-toast"; e.setAttribute("role", "status"); document.body.append(e); }
    e.textContent = t; e.hidden = false; clearTimeout(e._t); e._t = setTimeout(() => { e.hidden = true; e.textContent = ""; }, 3500);
  }
  const err = t => { $("k-err").textContent = t || ""; };
  const chips = (act, list) => list.map(w => `<button type="button" class="tz-chip" data-act="${act}" data-v="${w}">${w}</button>`).join("");

  // ---------- 外框 ----------
  function frameHTML() {
    return `<div class="cn-hidden tz-locked">🔒 內容已遮住<br><button type="button" class="tz-btn cn-teal" data-act="veil">顯示輔導紀錄</button></div>
    <div class="cn-body">
      <div class="cn-stats">
        <button type="button" data-act="view" data-v="exp"><b id="n-wait"></b>筆待登錄<small>點開逐筆登錄校務系統</small></button>
        <button type="button" data-act="due"><b id="n-tr"></b>筆該追蹤了<small>約定再談的日期已到</small></button>
        <button type="button" data-act="suggest"><b id="n-sg"></b>位可以找來談談<small id="n-sg-t"></small></button>
        <button type="button" data-act="everyone"><b id="n-stu"></b>位學生有紀錄<small id="n-all"></small></button>
      </div>
      <div id="k-sg" class="cn-sg" hidden></div>
      <div class="tz-seg tz-big" id="c-seg">${[["new", "✏️ 新增記錄"], ["list", "📚 記錄清單"], ["exp", "📤 登錄校務系統"], ["case", "🧭 個案與轉介"]].map(([k, n]) => `<button type="button" data-act="view" data-v="${k}">${n}</button>`).join("")}</div>

      <div id="c-new">
        <div class="cn-who"><label for="k-seat">學生</label><select id="k-seat">${D.roster.map(r => `<option value="${r.seat}">${pad(r.seat)} 號</option>`).join("")}</select><span id="k-name"></span><span class="last" id="k-last"></span></div>
        <div id="k-src"></div>
        <p class="tz-meta">近 30 天的班級紀錄與成績。點一下就寫進下方的事由，再點一次取消。</p>
        <div class="cn-sheet"><h3 id="k-h">新增記錄</h3>
          <div class="cn-f"><label for="k-date">日期</label><div class="in"><input id="k-date" type="date" max="${D.today}"></div></div>
          <div class="cn-f"><span>談話主題</span><div class="in">${T.map(([k, n]) => `<button type="button" class="cn-tp ${k}" data-act="topic" data-v="${n}" aria-pressed="false">${n}</button>`).join("")}</div></div>
          <div class="cn-f"><label for="k-who">晤談對象</label><div class="in"><input id="k-who" autocomplete="off" maxlength="100">${chips("who", WHO)}</div></div>
          <div class="cn-f"><label for="k-body">輔導內容要點</label><div><textarea id="k-body" rows="6" autocomplete="off" maxlength="5900" placeholder="談了什麼、約定了什麼，幾句話就可以"></textarea>
            <div class="in"><button type="button" class="tz-chip" data-act="frame">插入三段格式</button><span class="tz-meta" id="k-len" style="margin-left:auto"></span></div></div></div>
          <div class="cn-f"><span>處理方式</span><div>
            <div class="cn-hs">${H.map(([k, n, s]) => `<button type="button" class="cn-hb ${k}" data-act="handle" data-v="${n}" aria-pressed="false">${n}<small>${s}</small></button>`).join("")}</div>
            <p class="tz-meta" id="h-none">不選＝談話後就結束。再點一次可取消。</p>
            <div class="cn-hx track" data-h="持續追蹤" hidden><label for="h-date">下次談話日期</label><input id="h-date" type="date"></div>
            <div class="cn-hx case" data-h="個案輔導" hidden><b>儲存時同時開個案</b>，並附上這位學生生活常規、人際互動的紀錄
              <label for="g-why">重大情形</label><textarea id="g-why" rows="2" autocomplete="off" maxlength="1500" placeholder="發生什麼事、影響到什麼"></textarea>
              <label for="g-help">外部協助</label><input id="g-help" autocomplete="off" maxlength="200" placeholder="點選或直接輸入"><div class="in">${chips("help", HELP)}</div></div>
            <div class="cn-hx refer" data-h="轉介處室" hidden><label for="h-office">轉介到</label><input id="h-office" autocomplete="off" maxlength="60" placeholder="點選或直接輸入"><div class="in">${chips("office", OFFICE)}</div></div>
          </div></div>
          <details class="cn-auto" id="k-more"><summary>自動帶入：<span id="k-auto"></span>・${esc(D.school)}</summary>
            <div class="cn-f"><label for="k-by">原撰寫者</label><div class="in"><input id="k-by" autocomplete="off" maxlength="30" placeholder="老師姓名"><span class="tz-meta">下次會帶入最近一筆的寫法</span></div></div></details>
          <div class="cn-act"><button type="button" class="tz-btn tz-ghost" data-act="clear">取消</button><button type="button" class="tz-btn tz-ghost" id="k-next" data-act="save" data-v="next">儲存，再記一位</button><button type="button" class="tz-btn cn-teal" id="k-save" data-act="save">💾 儲存記錄</button></div>
          <p class="cn-err" id="k-err" role="alert"></p>
        </div>
      </div>

      <div id="c-list" hidden>
        <p class="tz-meta">每位學生本學期的筆數，點座號看這位學生的歷程</p>
        <div class="cn-grid" id="gridn"></div>
        <div class="cn-flt" id="c-flt">${[["", "全部"], ["0", "待登錄"], ["1", "已登錄"]].map(([k, n]) => `<button type="button" class="cn-fc" data-act="done" data-v="${k}">${n}</button>`).join("")}
          <label>範圍 <select id="f-term"><option value="term">本學期</option><option value="year">本學年</option></select></label>
          <label>主題 <select id="f-topic"><option value="">全部</option>${T.map(([, n]) => `<option>${n}</option>`).join("")}</select></label>
          <label>處理 <select id="f-h"><option value="">全部</option>${H.map(([, n]) => `<option value="${n}">${n}${n === "持續追蹤" ? "（未完成）" : ""}</option>`).join("")}</select></label>
          <button type="button" class="tz-btn tz-ghost tz-sm" id="f-all" data-act="everyone" hidden>✕ 顯示全班</button><span class="tz-meta" id="f-n" style="margin-left:auto"></span></div>
        <div id="recs"></div>
      </div>

      <div id="c-exp" hidden>
        <div class="tz-seg" id="x-seg"><button type="button" data-act="xview" data-v="step">逐筆登錄</button><button type="button" data-act="xview" data-v="file">匯出 Excel</button></div>
        <div id="x-step"></div>
        <div id="x-file" hidden>
          <div class="tz-toolbar"><label>範圍 <select id="x-scope"><option value="wait">待登錄</option><option value="term">本學期全部</option></select></label><span class="tz-meta" id="x-n"></span>
            <button type="button" class="tz-btn tz-ghost" style="margin-left:auto" data-act="xcopy">複製整張表</button><button type="button" class="tz-btn cn-teal" data-act="xdown">⬇️ 下載 Excel</button></div>
          <div class="cn-scroll" id="x-table"></div>
          <p class="tz-meta">欄位順序與校務系統相同。檔案含學生姓名與輔導內容，用完請從電腦刪除。</p></div>
      </div>

      <div id="c-case" hidden><p class="tz-meta">在輔導紀錄選「個案輔導」或「轉介處室」並儲存，就會出現在這裡。個案只收生活常規與人際互動，附上的也只有這兩類紀錄。</p><div id="cases"></div></div>
    </div>`;
  }

  // ---------- 摘要與檢視切換 ----------
  function drawStats() {
    const term = D.talks.filter(thisTerm), seats = new Set(term.map(t => t.seat)), sg = suggestSeats();
    $("n-wait").textContent = D.talks.filter(t => !t.reg).length;
    $("n-tr").textContent = D.talks.filter(t => dueTrack(t) && t.next <= D.today).length;
    $("n-sg").textContent = sg.length;
    $("n-sg-t").textContent = sg.length ? `${sg.slice(0, 3).map(x => pad(x.seat) + " 號").join("、")}${sg.length > 3 ? " 等" : ""}・點開看原因` : "近兩週沒有要特別留意的";
    $("n-stu").textContent = seats.size;
    $("n-all").textContent = `本學期共 ${term.length} 筆，${D.roster.filter(r => !seats.has(r.seat)).length} 位還沒有`;
  }
  // 代理算好的名單；載入後又談過同一主題的學生就不再提醒
  function suggestSeats() {
    const by = new Map();
    D.suggest.filter(x => !D.talks.some(t => t._new && t.seat === x.seat && t.topics.includes(x.topic)))
      .forEach(x => by.set(x.seat, [...(by.get(x.seat) || []), x]));
    return [...by].map(([s, why]) => ({ seat: s, why }));
  }
  function drawSuggest() {
    const sg = suggestSeats();
    $("k-sg").innerHTML = (sg.length ? sg.map(x => `<button type="button" class="tz-chip" data-act="talk" data-v="${x.seat}"><b>${pad(x.seat)} 號</b>　${x.why.map(w => `${esc(w.cat)} ${w.n} 筆${w.major ? "（含重大）" : ""}`).join("、")}</button>`).join("") : "近兩週沒有要特別留意的學生。")
      + `<p class="tz-meta">近 14 天同一類需留意的班規紀錄 3 筆以上，或單筆程度 3；上學遲到與潔牙不算，同一主題談過就不再提醒。只是提醒，不會自動開個案。</p>`;
  }
  function show(k) {
    view = k;
    ["new", "list", "exp", "case"].forEach(x => { $("c-" + x).hidden = x !== k; });
    $$("#c-seg button").forEach(b => b.classList.toggle("on", b.dataset.v === k));
    if (k === "list") drawList(); if (k === "exp") drawExport(); if (k === "case") drawCases();
  }
  const refresh = () => { drawStats(); drawLast(); if (!$("k-sg").hidden) drawSuggest(); if (view !== "new") show(view); };

  // ---------- 新增／修改 ----------
  const dirty = () => !!(editing || trackSrc || $("k-body").value.trim() || $("g-why").value.trim());
  function drawLast() {
    $("k-name").textContent = nameOf(seat);
    const t = talks().find(x => x.seat === seat && promise(x));
    $("k-last").innerHTML = t ? `<b>上次約定</b>　${esc(promise(t))}<small>（${md(t.date)}）</small>`
      : `<small>${D.talks.some(x => x.seat === seat) ? "之前的紀錄沒有寫後續約定" : "本學年還沒有輔導紀錄"}</small>`;
  }
  // 同一主題裡同樣的事併成一列（作業完成 20 次不列 20 列）；需留意的排前面
  function groupItems(items) {
    const g = new Map();
    items.forEach(i => {
      const scored = i.score != null, text = scored ? `${i.subj}${i.exam || i.text} ${i.score} 分` : i.text;
      const k = [i.topic, i.sign, text, scored ? i.date : ""].join("|"), o = g.get(k);
      if (o) { o.n++; if (i.date > o.date) o.date = i.date; } else g.set(k, { ...i, text, n: 1, scored });
    });
    const rank = x => x.sign === "－" ? 0 : x.scored ? 1 : 2;
    return [...g.values()].sort((a, b) => rank(a) - rank(b) || b.date.localeCompare(a.date));
  }
  const pkText = o => `${md(o.date)} ${o.text.replace(/[。\s]+$/, "")}${o.n > 1 ? `（近 30 天 ${o.n} 次）` : ""}。`;
  const mark = o => o.sign === "－" ? "⚠️ 需留意" : o.scored ? "成績" : o.sign === "＋" ? "👍 良好" : "紀錄";
  function pkHTML(o, i) {
    const on = picked.has(i);
    return `<button type="button" class="cn-pk${on ? " in" : ""}" data-act="pull" data-v="${i}" aria-pressed="${on}">${esc(o.text)}${o.n > 1 ? ` ×${o.n}` : ""}<small>${md(o.date)}・${mark(o)}<i>${on ? "✓ 已帶入" : "＋ 帶入"}</i></small></button>`;
  }
  function drawSrc() {
    const box = $("k-src"), s = stu[seat];
    if (!s) { box.innerHTML = `<p class="tz-meta">讀取近 30 天紀錄…</p>`; return; }
    if (s.error) { box.innerHTML = `<p class="cn-err" style="text-align:left">近 30 天紀錄讀取失敗：${esc(s.error)} <button type="button" class="tz-btn tz-ghost tz-sm" data-act="restu">再試一次</button>（不影響新增記錄）</p>`; return; }
    const of = t => s.list.map((o, i) => [o, i]).filter(([o]) => o.topic === t);
    const num = (t, sign) => s.items.filter(i => i.topic === t && i.sign === sign).length;
    const aspect = ([cls, t]) => {
      const L = of(t), all = openAll.has(t), bad = num(t, "－"), good = num(t, "＋");
      return `<section class="${cls}"><h4>${t}<span>${bad ? `⚠️ ${bad}` : ""} ${good ? `👍 ${good}` : ""}</span></h4>${L.length ? (all ? L : L.slice(0, SHOW)).map(([o, i]) => pkHTML(o, i)).join("") : `<p class="none">近 30 天沒有紀錄</p>`}${
        L.length > SHOW ? `<button type="button" class="tz-link" data-act="more" data-v="${t}">${all ? "收合 ▴" : `還有 ${L.length - SHOW} 項 ▾`}</button>` : ""}</section>`;
    };
    const star = of("亮點");
    box.innerHTML = `<div class="cn-asp">${T.map(aspect).join("")}</div>${star.length ? `<div class="cn-star">🌟 亮點${star.slice(0, SHOW).map(([o, i]) => pkHTML(o, i)).join("")}</div>` : ""}`;
  }
  async function loadStu(s) {
    const req = ++stuReq;
    drawSrc();
    if (stu[s] && !stu[s].error) return;
    delete stu[s]; drawSrc();
    const res = await call("counsel_student", { seat: s });
    stu[s] = res.ok ? { items: res.items, list: groupItems(res.items) } : { error: res.error || "請稍後再試" };
    if (req === stuReq && root.isConnected) drawSrc();
  }
  function setSeat(s) { seat = s; $("k-seat").value = String(s); picked.clear(); openAll.clear(); drawLast(); loadStu(s); }

  const caseOk = () => CASE_T.some(t => topics.has(t));
  function drawForm() {
    $$(".cn-tp").forEach(b => { const on = topics.has(b.dataset.v); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    if (hNow === "個案輔導" && !caseOk()) { hNow = ""; toast("個案只限生活常規、人際互動，已取消個案輔導"); }
    $$(".cn-hb").forEach(b => { const on = b.dataset.v === hNow; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
      if (b.dataset.v === "個案輔導") { b.classList.toggle("off", !caseOk()); b.setAttribute("aria-disabled", !caseOk()); b.querySelector("small").textContent = caseOk() ? "情形重大，需外部人力" : "限生活常規、人際互動"; } });
    $$(".cn-hx").forEach(x => { x.hidden = x.dataset.h !== hNow; });
    $("h-none").hidden = !!hNow;
    const d = $("k-date").value;
    $("k-auto").textContent = d ? `${grade || "？"} 年級・${yearOf(d)} 學年・第 ${termNo(termOf(d))} 學期・${$("k-by").value.trim() || "（未填原撰寫者）"}` : "（先填日期）";
    $("k-len").textContent = `${$("k-body").value.replace(/\s/g, "").length} 字`;
  }
  function clearForm() {
    editing = null; trackSrc = null; hNow = ""; sendId = newId(); topics.clear(); picked.clear();
    $("k-h").textContent = "新增記錄"; $("k-next").hidden = false; $("k-seat").disabled = false;
    $("k-date").value = D.today; $("h-date").value = addDays(D.today, 7); $("k-who").value = "學生本人";
    ["k-body", "g-why", "g-help", "h-office"].forEach(i => { $(i).value = ""; });
    const last = talks().find(t => t.by); $("k-by").value = last ? last.by : ""; if (!last) $("k-more").open = true;
    err(""); drawForm(); drawSrc();
  }
  // 表單有未存內容時不給換人，避免寫到別人名下
  function talkTo(s) {
    show("new");
    if (s === seat && !editing) return true;
    if (dirty()) { err(`表單裡還有 ${pad(seat)} 號未儲存的內容，請先儲存或取消。`); return false; }
    clearForm(); setSeat(s); return true;
  }
  function insertFrame() {
    const b = $("k-body");
    if (!b.value.includes("【事由】")) b.value = `【事由】${b.value.trim()}\n【晤談內容】\n【後續約定】`;
  }
  function pull(i) {
    const o = stu[seat].list[i], x = $("k-body");
    if (picked.has(i)) {
      const t = picked.get(i);
      if (!x.value.includes(t)) { toast("這段文字已改過，請直接在內容裡刪除"); return; }
      x.value = x.value.replace(t, () => ""); picked.delete(i);
      if (!x.value.replace(/【[^】]*】|\s/g, "")) x.value = "";
    } else {
      insertFrame();
      const L = x.value.split("\n"), k = L.findIndex(l => l.includes("【事由】")), t = pkText(o);
      L[k] += t; x.value = L.join("\n"); picked.set(i, t);
      if (TC[o.topic]) topics.add(o.topic);
    }
    err(""); drawForm(); drawSrc();
  }
  const toggleWord = (id, w) => { const i = $(id), a = i.value.split("、").filter(Boolean), p = a.indexOf(w); if (p < 0) a.push(w); else a.splice(p, 1); i.value = a.join("、"); };

  function checkForm() {
    const v = i => $(i).value.trim(), miss = [];
    if (!v("k-date")) miss.push("日期"); if (!v("k-who")) miss.push("晤談對象"); if (!topics.size) miss.push("談話主題"); if (!v("k-body")) miss.push("輔導內容要點");
    if (!v("k-by")) { miss.push("原撰寫者（在「自動帶入」裡）"); $("k-more").open = true; }
    if (miss.length) return "還沒填：" + miss.join("、");
    if (v("k-date") > D.today) return "談話日期不能晚於今天。";
    if (/【晤談內容】\s*(【|$)/.test(v("k-body").replace(TAIL, ""))) return "「晤談內容」還是空白，請補上再儲存。";
    if (hNow === "持續追蹤" && !(v("h-date") > v("k-date"))) return "下次談話日期要晚於這次談話日期。";
    if (hNow === "個案輔導" && !v("g-why")) return "開個案要寫下重大情形。";
    if (hNow === "個案輔導" && !v("g-help")) return "開個案要填外部協助。不需要外部人力時，請改選「持續追蹤」。";
    if (hNow === "轉介處室" && !v("h-office")) return "請選要轉介的處室。";
    return "";
  }
  const put = t => { const i = D.talks.findIndex(x => x.id === t.id); if (i < 0) D.talks.push(t); else D.talks[i] = { ...t, _new: D.talks[i]._new }; };
  async function save(next) {
    const bad = checkForm();
    if (bad) { err(bad); return; }
    const v = i => $(i).value.trim(), isNew = !editing, src = trackSrc, handle = hNow, form = $("c-new");
    const body = { sendId, seat, date: v("k-date"), grade, topics: [...topics], who: v("k-who"), body: v("k-body"), by: v("k-by"), handle,
      next: v("h-date"), why: v("g-why"), help: v("g-help"), office: v("h-office") };
    if (editing) body.id = editing.id;
    if (src) body.trackOf = src.id;
    // 儲存中鎖住整張表單：避免送出後又改字，存成功時被清掉
    busy = true; form.inert = true; err(""); $("k-save").textContent = "⏳ 儲存中…";
    const res = await call("counsel_save", body);
    busy = false; form.inert = false; $("k-save").textContent = "💾 儲存記錄";
    if (!root.isConnected) return;
    if (!res.ok) { err(`❌ ${res.error || "儲存失敗"}（內容還在，沒有清掉）`); return; }
    if (isNew) res.talk._new = true;
    put(res.talk);
    const warn = res.warn || [];
    if (src && !warn.some(w => w.includes("追蹤完成"))) { const o = D.talks.find(t => t.id === src.id); if (o) o.tracked = true; }
    if (res.talk.caseId && !D.cases.some(c => c.id === res.talk.caseId)) D.cases.push({ id: res.talk.caseId, seat: res.talk.seat, title: "", type: "生活輔導", status: "進行中", start: res.talk.date, check: "" });
    openRec = res.talk.id; fDone = ""; fSeat = 0; $("f-topic").value = ""; $("f-h").value = "";
    if (!thisTerm(res.talk)) $("f-term").value = "year";
    const s = res.talk.seat;
    clearForm(); drawStats(); drawLast();
    if (warn.length) alert("⚠️ " + warn.join("\n"));
    if (next) { toast(`已儲存 ${pad(s)} 號，請選下一位`); $("k-seat").focus(); refresh(); }
    else { show("list"); toast(warn.length ? "已儲存（有提醒）" : handle === "個案輔導" ? "已儲存，並開好個案" : handle === "轉介處室" ? "已儲存，並記下轉介" : "已儲存"); }
  }
  function edit(t) {
    if (dirty() && !(editing && editing.id === t.id)) { show("new"); err("表單裡還有未儲存的內容，請先儲存或取消。"); return; }
    if (!isStu(t.seat)) { toast("這位學生已不在名冊，請到 Notion 修改"); return; }
    clearForm(); show("new"); if (t.seat !== seat) setSeat(t.seat);
    editing = t; topics = new Set(t.topics); hNow = t.handle;
    $("k-seat").disabled = true; $("k-date").value = t.date; $("k-who").value = t.who; $("k-body").value = main(t); $("k-by").value = t.by;
    $("g-why").value = t.why; $("g-help").value = t.help; $("h-office").value = t.office; $("h-date").value = t.next || addDays(D.today, 7);
    $("k-h").textContent = `修改記錄（${pad(t.seat)} 號 ${ymd(t.date)}）`; $("k-next").hidden = true;
    drawForm();
    if (t.reg) err("這一筆已登錄過。修改後會變回待登錄，校務系統也要一起改。");
  }
  // 追蹤：把上次的約定帶進新紀錄，儲存後原紀錄變成「追蹤完成」
  function track(t) {
    if (dirty()) { show("new"); err("表單裡還有未儲存的內容，請先儲存或取消。"); return; }
    if (!isStu(t.seat)) { toast("這位學生已不在名冊"); return; }
    clearForm(); show("new"); if (t.seat !== seat) setSeat(t.seat);
    trackSrc = t; topics = new Set(t.topics);
    $("k-h").textContent = `新增記錄（追蹤 ${ymd(t.date)} 那一筆）`;
    $("k-body").value = `【事由】追蹤 ${md(t.date)} 的約定：${promise(t)}\n【晤談內容】\n【後續約定】`;
    drawForm();
  }

  // ---------- 清單 ----------
  const hTag = t => !t.handle ? "" : t.handle === "持續追蹤" ? (t.tracked ? tag("done", "追蹤完成") : tag("track", `持續追蹤 ${md(t.next)}`)) : tag(HC[t.handle], t.handle === "轉介處室" ? "轉介" + t.office : t.handle);
  const tTags = t => t.topics.map(n => tag(TC[n], n)).join("");
  const cp = (t, k) => `<button type="button" class="tz-btn tz-ghost tz-sm" data-act="copy" data-id="${t.id}" data-v="${k}">複製</button>`;
  const btn = (act, t, text, v = "", cls = "tz-ghost") => `<button type="button" class="tz-btn ${cls} tz-sm" data-act="${act}" data-id="${t.id}" data-v="${v}">${text}</button>`;
  const fieldOf = (t, k) => ({ date: ymd(t.date), who: t.who, body: t.body, by: t.by })[k];
  function recHTML(t) {
    return `<details class="cn-rec" data-id="${t.id}"${t.id === openRec ? " open" : ""}><summary><span class="chev">▶</span><b>${md(t.date)}</b><b>${pad(t.seat)} 號</b><span>${esc(t.who)}</span><span>${tTags(t)}</span><span class="r-c">${esc(first(t))}</span><span>${hTag(t)}</span><span class="tz-badge ${t.reg ? "b-ok" : "b-warn"}">${t.reg ? "已登錄校務系統" : "待登錄校務系統"}</span></summary>
      <div class="rb"><div class="cn-kv">
        <div class="k">姓名</div><div>${esc(nameOf(t.seat))}（${pad(t.seat)} 號）</div><div></div>
        <div class="k">年級／學年／學期</div><div>${t.grade}／${t.year}／${termNo(t.term)}</div><div></div>
        <div class="k">日期</div><div>${ymd(t.date)}</div><div>${cp(t, "date")}</div>
        <div class="k">晤談對象</div><div>${esc(t.who)}</div><div>${cp(t, "who")}</div>
        <div class="k">輔導內容要點</div><div>${esc(t.body)}</div><div>${cp(t, "body")}</div>
        <div class="k">記錄者學校</div><div>${esc(t.school)}</div><div></div>
        <div class="k">原撰寫者</div><div>${esc(t.by)}</div><div>${cp(t, "by")}</div></div>
      <div class="cn-act">${dueTrack(t) ? btn("track", t, "🔁 記這次追蹤") + btn("mark", t, "標記追蹤完成", "tracked:1") : ""}${t.handle === "持續追蹤" && t.tracked ? btn("mark", t, "↩︎ 改回未完成", "tracked:0") : ""}
        ${btn("edit", t, "✏️ 修改／改處理方式")}${t.reg ? btn("mark", t, "↩︎ 改回待登錄", "reg:0") : btn("mark", t, "✅ 我已登錄校務系統", "reg:1", "tz-ok")}</div></div></details>`;
  }
  function drawList() {
    const inScope = $("f-term").value === "year" ? () => true : thisTerm, topic = $("f-topic").value, h = $("f-h").value, cnt = {};
    D.talks.filter(inScope).forEach(t => { cnt[t.seat] = (cnt[t.seat] || 0) + 1; });
    $("gridn").innerHTML = D.roster.map(r => `<button type="button" data-act="pick" data-v="${r.seat}" class="${cnt[r.seat] ? "" : "zero"}${fSeat === r.seat ? " on" : ""}">${pad(r.seat)} 號<small>${cnt[r.seat] || 0} 筆</small></button>`).join("");
    const L = talks().filter(t => inScope(t) && (!fDone || t.reg === (fDone === "1")) && (!fSeat || t.seat === fSeat) && (!topic || t.topics.includes(topic)) && (!h || (t.handle === h && !(h === "持續追蹤" && t.tracked))));
    $$("#c-flt .cn-fc").forEach(b => b.classList.toggle("on", b.dataset.v === fDone));
    $("f-all").hidden = !fSeat; $("f-n").textContent = `${fSeat ? pad(fSeat) + " 號・" : ""}${L.length} 筆`;
    $("recs").innerHTML = L.length ? L.map(recHTML).join("") : `<p class="tz-locked">${D.talks.length ? "沒有符合條件的記錄。" : "還沒有輔導紀錄，按「✏️ 新增記錄」開始。"}</p>`;
  }
  function everyone() { fSeat = 0; fDone = ""; $("f-topic").value = ""; $("f-h").value = ""; $("f-term").value = "term"; show("list"); }

  // ---------- 個案與轉介 ----------
  function drawCases() {
    const line = t => `<li>${md(t.date)} ${esc(t.who)}：${esc(first(t))}</li>`, all = talks(), box = [];
    D.cases.slice().sort((a, b) => OPEN.includes(b.status) - OPEN.includes(a.status) || b.start.localeCompare(a.start)).forEach(c => {
      const open = OPEN.includes(c.status), src = all.find(t => t.caseId === c.id), rel = all.filter(t => t.seat === c.seat && t.topics.some(x => CASE_T.includes(x)));
      box.push(`<div class="cn-box"><h3>${pad(c.seat)} 號 ${tag("case", "個案輔導")}<span class="tz-badge ${open ? "b-wait" : "b-ok"}">${esc(c.status === "結案" ? "已結案" : c.status || "未填狀態")}</span></h3>
        ${src ? `<div class="cn-abc"><div><b>重大情形</b>${esc(src.why)}</div><div><b>外部協助</b>${esc(src.help)}</div></div>` : c.title ? `<p class="tz-meta">${esc(c.title)}</p>` : ""}
        <b>附上的輔導紀錄</b><ul class="cn-tl">${rel.map(line).join("") || "<li>沒有生活常規、人際互動的紀錄</li>"}</ul>
        ${btn("case", c, open ? "標記結案" : "↩︎ 改回進行中", open ? "1" : "0")}
        <a class="tz-btn tz-ghost tz-sm" href="https://app.notion.com/p/${c.id.replace(/-/g, "")}" target="_blank" rel="noopener">開 Notion 個案 ↗</a></div>`);
    });
    all.filter(t => t.handle === "轉介處室").sort((a, b) => a.replied - b.replied).forEach(t => box.push(`<div class="cn-box"><h3>${pad(t.seat)} 號 ${tag("refer", "轉介" + t.office)}<span class="tz-badge ${t.replied ? "b-ok" : "b-wait"}">${t.replied ? "已回覆" : "等待回覆"}</span></h3>
      <ul class="cn-tl">${line(t)}</ul>${btn("mark", t, t.replied ? "↩︎ 改回等待回覆" : "處室已回覆", "replied:" + (t.replied ? 0 : 1))}</div>`));
    $("cases").innerHTML = box.join("") || `<p class="tz-locked">目前沒有個案或轉介。</p>`;
  }

  // ---------- 登錄校務系統 ----------
  const XF = [["date", "日期"], ["who", "晤談對象"], ["body", "輔導內容要點"], ["by", "原撰寫者"]], XH = ["姓名", "年級", "學年", "學期", "日期", "晤談對象", "輔導內容要點", "記錄者學校", "原撰寫者"];
  const waiting = () => talks().filter(t => !t.reg).reverse();
  const xRows = () => ($("x-scope").value === "term" ? talks().filter(thisTerm).reverse() : waiting()).map(t => [nameOf(t.seat), String(t.grade), t.year, termNo(t.term), ymd(t.date), t.who, t.body, t.school, t.by]);
  function drawExport() {
    $$("#x-seg button").forEach(b => b.classList.toggle("on", b.dataset.v === xView));
    $("x-step").hidden = xView !== "step"; $("x-file").hidden = xView !== "file";
    const q = waiting(), t = q.find(x => !xSkip.has(x.id)) || (xSkip.clear(), q[0]);
    xNow = t ? t.id : "";
    $("x-step").innerHTML = !t ? `<p class="tz-locked">都登錄完了，沒有待登錄的紀錄。</p>` : `<p class="tz-meta">把這頁和校務系統並排，依序按「複製」、貼上。</p>
      <div class="cn-xs"><h3><b>${esc(nameOf(t.seat))}（${pad(t.seat)} 號）</b><span>待登錄第 ${q.indexOf(t) + 1}／${q.length} 筆・${t.grade} 年級・${t.year} 學年・第 ${termNo(t.term)} 學期</span></h3>
      ${XF.map(([k, n], i) => `<div class="cn-xr"><div class="k">${n}</div><div>${esc(fieldOf(t, k))}</div><button type="button" class="${i ? "" : "nx"}" data-act="xcp" data-v="${i}">複製</button></div>`).join("")}
      <div class="cn-act"><button type="button" class="tz-btn tz-ghost" data-act="xskip">先跳過</button><button type="button" class="tz-btn cn-teal" data-act="xdone">✅ 校務系統已提交，下一筆</button></div></div>`;
    const rows = xRows();
    $("x-n").textContent = rows.length + " 筆";
    $("x-table").innerHTML = `<table class="cn-xt"><thead><tr>${XH.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  // 剪貼簿被擋時（例如學校電腦政策）改成選取文字，讓老師按 Ctrl+C
  async function copy(text, el) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch { if (el) { const g = getSelection(), r = document.createRange(); r.selectNodeContents(el); g.removeAllRanges(); g.addRange(r); } return false; }
  }
  function download() {
    const rows = xRows();
    if (!rows.length) { toast("沒有可匯出的紀錄"); return; }
    const url = URL.createObjectURL(new Blob([window.XlsxMini.build("輔導紀錄", [XH, ...rows], [12, 6, 6, 6, 13, 16, 70, 26, 12])], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url; a.download = `輔導紀錄_${D.today.replace(/-/g, "")}.xlsx`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast(`已下載 ${rows.length} 筆，用完請刪除檔案`);
  }

  // ---------- 標記（已登錄／追蹤完成／已回覆／結案）：等代理回讀成功才改畫面 ----------
  async function send(b, action, params) {
    if (busy) return null;
    const old = b.textContent; busy = true; b.disabled = true; b.textContent = "⏳ 處理中…";
    const res = await call(action, params);
    busy = false; b.disabled = false; b.textContent = old;
    if (!root.isConnected) return null;
    if (!res.ok) { alert(`❌ ${res.error || "沒有存進去，請再按一次"}`); return null; }
    return res;
  }

  const ACT = {
    veil: () => veil(), view: b => show(b.dataset.v),
    due: () => { everyone(); $("f-term").value = "year"; $("f-h").value = "持續追蹤"; drawList(); },
    suggest: () => { const x = $("k-sg"); x.hidden = !x.hidden; if (!x.hidden) drawSuggest(); },
    talk: b => talkTo(Number(b.dataset.v)), everyone,
    topic: b => { const v = b.dataset.v; if (topics.has(v)) topics.delete(v); else topics.add(v); drawForm(); },
    who: b => toggleWord("k-who", b.dataset.v), help: b => toggleWord("g-help", b.dataset.v), office: b => toggleWord("h-office", b.dataset.v),
    frame: () => { insertFrame(); drawForm(); }, pull: b => pull(Number(b.dataset.v)),
    more: b => { const t = b.dataset.v; if (openAll.has(t)) openAll.delete(t); else openAll.add(t); drawSrc(); },
    restu: () => loadStu(seat),
    handle: b => { const v = b.dataset.v; if (v === "個案輔導" && !caseOk()) { err("個案只限「生活常規」或「人際互動」，請先選談話主題。"); return; } err(""); hNow = hNow === v ? "" : v; drawForm(); },
    clear: () => { if (dirty() && !confirm("清空這一筆還沒儲存的內容？")) return; clearForm(); },
    save: b => save(b.dataset.v === "next"),
    done: b => { fDone = b.dataset.v; drawList(); }, pick: b => { const s = Number(b.dataset.v); fSeat = fSeat === s ? 0 : s; drawList(); },
    edit: (b, t) => edit(t), track: (b, t) => track(t),
    copy: async (b, t) => { const ok = await copy(fieldOf(t, b.dataset.v), b.parentElement.previousElementSibling); b.textContent = ok ? "已複製 ✓" : "已選取，請按複製鍵"; setTimeout(() => { b.textContent = "複製"; }, 2000); },
    mark: async (b, t) => { const [field, val] = b.dataset.v.split(":"), res = await send(b, "counsel_mark", { id: t.id, field, value: val === "1" }); if (res) { openRec = t.id; put(res.talk); refresh(); } },
    case: async b => { const c = D.cases.find(x => x.id === b.dataset.id), closed = b.dataset.v === "1";
      if (closed && !confirm(`${pad(c.seat)} 號的個案要標記結案嗎？`)) return;
      const res = await send(b, "counsel_case", { id: c.id, closed }); if (res) { Object.assign(c, res.item); refresh(); } },
    xview: b => { xView = b.dataset.v; drawExport(); },
    xcp: async b => { const i = Number(b.dataset.v), t = D.talks.find(x => x.id === xNow), ok = await copy(fieldOf(t, XF[i][0]), b.previousElementSibling); b.textContent = ok ? "✓ 已複製" : "請按複製鍵"; b.classList.add("ok"); $$(".cn-xr button").forEach((x, j) => x.classList.toggle("nx", j === i + 1)); },
    xskip: () => { xSkip.add(xNow); drawExport(); },
    xdone: async b => { const res = await send(b, "counsel_mark", { id: xNow, field: "reg", value: true }); if (res) { put(res.talk); refresh(); toast("已標記登錄"); } },
    xcopy: async () => { const ok = await copy([XH, ...xRows()].map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join("\t")).join("\n")); toast(ok ? "已複製，可直接貼進 Excel" : "瀏覽器擋下複製，請改用下載 Excel"); },
    xdown: download,
  };

  function veil() {
    const v = document.getElementById("sec-counsel").classList.toggle("veil");
    document.getElementById("counsel-veil").textContent = v ? "👁 顯示內容" : "🙈 遮住內容";
  }
  async function load() {
    const lock = document.getElementById("counsel-lock"), b = document.getElementById("counsel-load"), msg = document.getElementById("counsel-msg");
    if (D && dirty() && !confirm("表單裡還有未儲存的內容，重新讀取會清掉。要繼續嗎？")) return;
    if (busy) return;
    busy = true; b.disabled = true; msg.textContent = "讀取中…";
    const res = await call("counsel_load");
    busy = false; b.disabled = false;
    if (!root.isConnected) return;
    if (!res.ok) { msg.textContent = `❌ ${String(res.error || "").startsWith("未知的動作") ? "代理還是舊版，要先部署 v2.32" : res.error || "讀取失敗"}`; if (D) toast("重新讀取失敗，畫面還是上次的資料"); return; }
    msg.textContent = ""; lock.hidden = true;
    D = res; stu = {}; xSkip.clear(); openRec = "";
    document.getElementById("counsel-veil").hidden = false; document.getElementById("counsel-reload").hidden = false;
    root.innerHTML = frameHTML();
    clearForm(); setSeat(isStu(seat) ? seat : D.roster[0].seat); drawStats(); show("new");
  }

  /** teacher.js 每次畫完主面板呼叫一次 */
  function mount(fn, opt = {}) {
    api = fn; grade = opt.grade || 0; root = document.getElementById("counsel-body");
    D = null; stu = {}; seat = 0; busy = false; editing = trackSrc = null; view = "new"; xView = "step"; fSeat = 0; fDone = "";
    document.getElementById("counsel-load").addEventListener("click", load);
    document.getElementById("counsel-reload").addEventListener("click", load);
    document.getElementById("counsel-veil").addEventListener("click", veil);
    root.addEventListener("click", e => {
      const b = e.target.closest("[data-act]");
      if (!b || !D || b.disabled) return;
      ACT[b.dataset.act](b, b.dataset.id ? D.talks.find(t => t.id === b.dataset.id) : null);
    });
    root.addEventListener("input", e => { if (e.target.closest("#c-new")) drawForm(); });
    root.addEventListener("change", e => {
      const id = e.target.id;
      if (id === "k-seat") {
        const to = Number(e.target.value);
        if (dirty()) { e.target.value = String(seat); err(`這一筆還沒儲存。要換成 ${pad(to)} 號，請先儲存，或按「取消」清空。`); return; }
        clearForm(); setSeat(to);
      } else if (/^f-/.test(id)) drawList();
      else if (id === "x-scope") drawExport();
    });
  }
  const unsaved = () => !!(D && root && root.isConnected && (busy || dirty()));
  window.addEventListener("beforeunload", e => { if (unsaved()) { e.preventDefault(); e.returnValue = ""; } });
  // 登出：連同畫面與記憶體裡的輔導內容一起清掉
  const clear = () => { stuReq++; if (root) root.innerHTML = ""; D = null; stu = {}; editing = trackSrc = null; picked.clear(); topics.clear(); };
  window.CounselTeacher = { mount, unsaved, clear };
})();
