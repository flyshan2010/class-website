/* 教師專區：口令驗證 → 一句話輸入／快速鍵／檔案上傳／任務狀態／一鍵更新班網
 * 資安：口令只存 sessionStorage、每次請求放 POST body；禁止進 URL query。
 * 後端＝Apps Script 代理 v2（scripts/apps-script-proxy-v2.gs），網址取自 site-config.updateProxyUrl。 */
(async () => {
  const c = await App.init("teacher");
  const main = document.getElementById("main");

  if (!c.updateProxyUrl) {
    main.innerHTML = `<section class="card"><h2>🧑‍🏫 教師專區</h2>
      <p class="empty-hint">尚未設定代理網址：請在 Notion「⚙️ 網站設定」新增「一鍵更新網址」並同步班網。</p></section>`;
    return;
  }

  // ---------- 共用：POST 呼叫代理（text/plain 避免 CORS preflight） ----------
  const api = async (action, params = {}) => {
    const pw = sessionStorage.getItem("teacherPw") || "";
    const res = await fetch(c.updateProxyUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, pw, ...params }),
    });
    return res.json();
  };

  // ---------- 口令閘（錯 3 次前端鎖 10 分；資安底線在代理端驗證） ----------
  const LOCK_KEY = "teacherLock";
  const lockInfo = () => { try { return JSON.parse(localStorage.getItem(LOCK_KEY)) || {}; } catch { return {}; } };
  const locked = () => (lockInfo().until || 0) > Date.now();
  const recordFail = () => {
    const info = lockInfo();
    info.fails = (info.fails || 0) + 1;
    if (info.fails >= 3) { info.until = Date.now() + 10 * 60 * 1000; info.fails = 0; }
    localStorage.setItem(LOCK_KEY, JSON.stringify(info));
  };
  const clearFails = () => localStorage.removeItem(LOCK_KEY);

  const renderLogin = (msg = "") => {
    document.body.classList.remove("tz-on"); // 登入頁維持班網原樣，登入後才換墨丸外觀
    main.innerHTML = `
      <section class="card" style="max-width:420px;margin:24px auto">
        <h2>🧑‍🏫 教師專區</h2>
        <p class="meta">本頁僅供老師使用，請輸入口令。</p>
        <input id="pw-input" type="password" autocomplete="current-password" placeholder="口令"
               style="width:100%;padding:10px;font-size:1.1em;border:1px solid #ccc;border-radius:8px" />
        <button id="pw-btn" class="emotion-draw" style="margin-top:10px;width:100%">進入</button>
        <p class="meta" id="pw-msg" style="color:#c0392b">${App.esc(msg)}</p>
      </section>`;
    const input = document.getElementById("pw-input");
    const tryLogin = async () => {
      if (locked()) {
        const min = Math.ceil((lockInfo().until - Date.now()) / 60000);
        document.getElementById("pw-msg").textContent = `嘗試次數過多，請 ${min} 分鐘後再試。`;
        return;
      }
      const pw = input.value.trim();
      if (!pw) return;
      document.getElementById("pw-msg").textContent = "驗證中…";
      sessionStorage.setItem("teacherPw", pw);
      const res = await api("list_tasks", { limit: 1 }).catch(() => ({ ok: false, error: "連線失敗" }));
      if (res.ok) { clearFails(); renderPanel(); }
      else {
        sessionStorage.removeItem("teacherPw");
        if ((res.error || "").includes("口令")) recordFail();
        renderLogin(res.error || "驗證失敗，請再試一次");
      }
    };
    document.getElementById("pw-btn").addEventListener("click", tryLogin);
    input.addEventListener("keydown", e => { if (e.key === "Enter") tryLogin(); });
    input.focus();
  };

  // ---------- 主面板 ----------
  // FK 線 2026-12-16 改版（老師定稿範本：系統工作流參考資料/教師專區版面範本_FK線_定稿_2026-12-16.html）：
  // 2026-12-24 加「首頁」與墨丸外觀（定稿範本：同資料夾 教師專區墨丸首頁範本_定稿_2026-12-24.html；程式 teacher-home.js）：
  // 頂列（上課狀態＋立即更新班網＋登出）→ 5 分頁（首頁／待處理／交辦／學生狀況／班級事務）；原 4 格待辦摘要併進首頁「等我處理」。
  // 四個工作分頁的元素 id、代理呼叫與業務邏輯照舊；分頁記在 location.hash（#home／#todo／#task／#stu-dash｜orbit｜essay｜counsel／#tool）。
  let attachments = []; // 已上傳待附掛的檔案連結

  const TABS = [["home", "首頁"], ["todo", "待處理"], ["task", "交辦"], ["stu", "學生狀況"], ["tool", "班級事務"]];
  const SUBS = [["dash", "📊 全班學習儀表板"], ["orbit", "🌌 自學星圖"], ["essay", "✍️ 作文說明單"], ["counsel", "🧭 輔導紀錄"]];
  // 17 個快速鍵分 5 組（依 data/quick-keys.json 的標籤文字；Notion 新增的鍵對不到就放「其他」，不會消失）
  const QK_GROUPS = [
    ["紀錄", ["記錄", "上傳作品", "開輔導個案"]],
    ["經濟", ["買東西", "查餘額", "週結"]],
    ["成績報告", ["匯入成績", "誰進步最多", "本週學習報告", "週報文案"]],
    ["班務", ["改聯絡簿", "換座位", "改打掃分配", "改幹部"]],
    ["教學", ["開新單元", "批改作文", "作文說明單"]],
  ];
  const LAUNCH = [
    ["常用系統", [
      { icon: "🖥️", label: "班級工作台 ↗", sub: "另開分頁", href: "https://crimson-wind-7a22.changsheng0612.workers.dev/", color: "#5F27CD", ext: true },
      { icon: "🚀", label: "教學駕駛艙", sub: "上課投影", href: "cockpit.html", color: "#54A0FF" },
      { icon: "🌅", label: "Morning Launch", sub: "晨間投影", href: "morning-launch.html", color: "#FF9F43" },
    ]],
    ["班務頁面", [
      { icon: "📝", label: "錯題紀錄表", href: "quiz.html", color: "#E17055" }, // 平時卷錯題登記（2026-10-18 從班級管理系統搬來）
      { icon: "🪑", label: "排座位", href: "seat-plan.html", color: "#2f6f5e" }, // DJ 線 2026-11-07
      { icon: "📰", label: "校刊挑選", href: "yearbook.html", color: "#a9731a" }, // DL 線 2026-11-08
    ]],
  ];
  const pad2 = n => String(n).padStart(2, "0");
  const fmtStamp = d => `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  // 卡片標題列統一：標題・數量・ⓘ說明・🔄
  const cardHead = (title, { badge = "", info = true, refresh = "" } = {}) =>
    `<div class="tz-head"><h2>${title}</h2>${badge}${info ? `<button type="button" class="tz-info" aria-label="說明">ⓘ</button>` : ""}${
      refresh ? `<button type="button" class="tz-btn tz-ghost tz-sm" id="${refresh}" aria-label="重新整理" title="重新整理">🔄</button>` : ""}</div>`;

  const renderPanel = async () => {
    let quickKeys = [];
    try { quickKeys = (await App.fetchJSON("data/quick-keys.json")).keys || []; } catch {}
    const keyName = k => String(k.label || "").replace(/^\S+\s+/, "");
    const qkUsed = new Set();
    const qkGroups = QK_GROUPS.map(([g, names]) => [g, names.map(n => quickKeys.findIndex(k => keyName(k) === n)).filter(i => i >= 0 && !qkUsed.has(i) && qkUsed.add(i))]);
    const qkRest = quickKeys.map((_, i) => i).filter(i => !qkUsed.has(i));
    if (qkRest.length) qkGroups.push(["其他", qkRest]);

    document.body.classList.add("tz-on");
    const homeKeys = quickKeys.map(k => ({ ...k, name: keyName(k) }));
    main.innerHTML = `
      <div class="tz" id="tz">
      <header class="tz-top" id="tz-top">
        <h1>教師專區</h1>
        <span class="tz-now" id="tz-now"></span>
        <span class="tz-sync" id="site-synced"></span>
        <button type="button" id="site-update" class="tz-btn tz-primary">立即更新班網</button>
        <a href="index.html" class="tz-btn tz-ghost tz-sm">回班網</a>
        <a href="#" id="logout" class="tz-btn tz-ghost tz-sm">登出</a>
        <p class="tz-sync-msg" id="site-update-msg" role="status"></p>
      </header>

      <nav class="tz-nav" id="tz-nav"><span id="tz-cat"></span>
      <div class="tz-tabs" id="tz-tabs" role="tablist">
        ${TABS.map(([p, label]) => `<button type="button" class="tz-tab" role="tab" data-p="${p}" aria-selected="false">${label}${p === "todo" || p === "task" ? `<span class="cnt" id="cnt-tab-${p}" hidden></span>` : ""}</button>`).join("")}
      </div></nav>

      <!-- 首頁：assets/js/teacher-home.js -->
      <section class="tz-panel" id="p-home">${TeacherHome.html({ keys: homeKeys, links: LAUNCH.flatMap(x => x[1]).map(m => ({ ...m, label: m.label.replace(" ↗", "") })) })}</section>

      <!-- 🔔 待處理：要按鈕決定的事全放這裡 -->
      <section class="tz-panel" id="p-todo">
        <div class="tz-grid2">
          <div>
            <section class="card" id="sec-redeem" style="--accent:var(--orange)">
              ${cardHead("🛒 兌換申請", { badge: `<span class="tz-badge b-wait" id="redeem-badge" hidden></span>`, refresh: "rd-refresh" })}
              <div class="tz-help">學生在小小銀行送出的商店兌換申請。核可＝自動扣崑山幣＋商店庫存 −1；處理完按右上「立即更新班網」，存摺與庫存才會更新到站上。</div>
              <div class="tz-seg"><button type="button" id="rd-tab-pending" class="on">🕐 待處理</button><button type="button" id="rd-tab-all">📜 購買明細（最近 50 筆）</button></div>
              <div id="redeem-list"><p class="empty-hint">載入中…</p></div>
              <p class="tz-more">完整明細與搜尋 → <a href="https://app.notion.com/p/c482ee9f57e549d09993a0c173fe9fb0" target="_blank" rel="noopener">Notion「🛒 兌換申請」</a></p>
            </section>

            <section class="card" id="sec-proposal" style="--accent:var(--purple)">
              ${cardHead("🧪 提案審核", { badge: `<span class="tz-badge b-wait" id="proposal-badge" hidden></span>`, refresh: "pp-refresh" })}
              <div class="tz-help">學生在班網「🧪 創造提案」線上填的計畫書（表一）與成果回報單（表二）。<strong>計畫通過＝帳本獎勵金 +10</strong>（XP 與幣一起）、<strong>成果通過＝+20 並自動頒 🏷️ 命名權券</strong>；同一件不會重複發。
                「修改／不通過／延長／未通過」要寫理由，學生在提案頁看得到。<strong>這裡即時生效</strong>；存摺、報告要按「立即更新班網」才更新。</div>
              <div class="tz-seg"><button type="button" id="pp-tab-review" class="on">🔔 待審核</button><button type="button" id="pp-tab-all">📜 本學年全部</button></div>
              <div id="proposal-list"><p class="empty-hint">載入中…</p></div>
              <p class="tz-more">系統只記流程、不判品質——成果好不好由你決定。完整資料 → <a href="https://app.notion.com/p/6c81bf751d4f402bb3421b81726d64ba" target="_blank" rel="noopener">Notion「🧪 創造提案」</a></p>
            </section>
          </div>

          <section class="card" id="sec-priv" style="--accent:#9B59B6">
            ${cardHead("🎟️ 兌換券執行", { badge: `<span class="tz-badge" id="priv-badge" hidden></span>`, refresh: "pv-refresh" })}
            <div class="tz-help">學生換到的券全在這裡——特權券與文具／食物兌換券都算。學生要用時按「✅ 使用一次」扣掉次數；扣完自動移出清單。
              少用的鈕收在「⋯」：按錯了按「↩️ 撤銷」還原；不執行也不退幣按「🚫 作廢」；<strong>要把幣還給學生按「💰 退費」</strong>（幣立刻回到帳本、庫存加回、券收回）。
              <strong>這裡即時生效</strong>，學生存摺要等按「立即更新班網」才會更新。</div>
            <div class="tz-toolbar">
              <div class="tz-seg"><button type="button" id="pv-tab-holding" class="on">🎟️ 持有中</button><button type="button" id="pv-tab-history">📜 使用歷史</button></div>
              <input id="pv-filter" type="search" placeholder="座號或券名" aria-label="用座號或券名篩選" />
            </div>
            <div id="priv-list"><p class="empty-hint">載入中…</p></div>
          </section>
        </div>
      </section>

      <!-- 💬 交辦事項：左寫、右看結果 -->
      <section class="tz-panel" id="p-task">
        <div class="tz-grid2">
          <section class="card" id="sec-task" style="--accent:var(--orange)">
            ${cardHead("💬 一句話交辦")}
            <div class="tz-help">寫一句話（例：「座號12 數學小考粗心 -1」），系統約 1 小時內處理；可先按下方快速鍵帶入範本。
              做新的作文說明單：按「📝 作文說明單」，輸入「作文說明單：第○課〈題目〉」（沒寫文體就照課文文體；附範本就照範本文體）。</div>
            <textarea id="task-text" rows="4" placeholder="請輸入要交辦的一句話…"></textarea>
            <div class="tz-qk">
              ${qkGroups.map(([g, idx]) => `<div class="tz-qk-group"><span class="g">${App.esc(g)}</span>${idx.map(i =>
                `<button type="button" class="tz-chip qk-btn" data-i="${i}">${App.esc(quickKeys[i].label)}</button>`).join("")}</div>`).join("")}
            </div>
            <div id="attach-list" class="tz-meta"></div>
            <div class="tz-send-row">
              <label class="tz-btn tz-ghost">📷 附加照片／檔案
                <input id="file-input" type="file" accept="image/*,.pdf" multiple hidden />
              </label>
              <button type="button" id="task-send" class="tz-btn tz-primary">🚀 送出任務</button>
            </div>
            <p class="tz-meta" id="task-msg" role="status"></p>
          </section>

          <section class="card" id="sec-status" style="--accent:var(--cyan)">
            ${cardHead("📋 任務狀態", { info: true, refresh: "task-refresh" })}
            <div class="tz-help">「待審」項目請點「開 Notion 審核」檢查後勾發布；「失敗」的看錯誤說明，修正後重新交辦。預設只列要你處理的（待審＋失敗）。</div>
            <div class="tz-seg"><button type="button" id="ts-tab-mine" class="on">要我處理</button><button type="button" id="ts-tab-all">最近 20 筆</button></div>
            <div id="task-list"><p class="empty-hint">載入中…</p></div>
          </section>
        </div>
      </section>

      <!-- 📊 學生狀況：四個子頁，一次只看一個 -->
      <section class="tz-panel" id="p-stu">
        <div class="tz-seg tz-big" id="stu-seg">${SUBS.map(([k, label]) => `<button type="button" data-sub="${k}">${label}</button>`).join("")}</div>

        <section class="card tz-sub" id="sec-dash" style="--accent:#2a78d6" hidden>
          <div class="tz-head"><h2>📊 全班學習儀表板</h2><span class="tz-badge">只顯示座號・不排名</span>
            <label class="tz-week">週次 <select id="dash-week" hidden></select></label></div>
          <div class="tz-locked" id="dash-lock">🔒 資料加密，點了才載入<br><button type="button" class="tz-btn tz-primary" id="dash-load">載入本週資料</button></div>
          <div id="dash-details"><div id="dash-body"></div></div>
        </section>

        <section class="card tz-sub" id="sec-orbit" style="--accent:#4b3fb5" hidden>
          <div class="tz-head"><h2>🌌 自學星圖</h2><span class="tz-badge">只顯示座號・不排名</span><span class="tz-meta" id="orbit-meta"></span>
            <button type="button" class="tz-info" aria-label="說明">ⓘ</button><button type="button" class="tz-btn tz-ghost tz-sm" id="orbit-reload" aria-label="重新整理" title="重新整理">🔄</button></div>
          <div class="tz-help">數字由代理算好（每 60 秒更新一次）；每格一個結論，點開才有明細。個人頁只給個別指導用，學生、家長看不到。名單只列座號、依座號排，不排名。</div>
          <div class="tz-locked" id="orbit-lock">🔒 點了才讀取（第一次約 5–15 秒）<br><button type="button" class="tz-btn tz-primary" id="orbit-load">載入自學星圖</button></div>
          <div id="orbit-details"><div id="orbit-body"></div></div>
        </section>

        <section class="card tz-sub" id="sec-essay" style="--accent:#c2185b" hidden>
          ${cardHead("✍️ 作文說明單", { badge: `<span class="tz-badge" id="essay-count" hidden></span>` })}
          <div class="tz-help">三版 A3 直書說明單：⬇️ PDF 列印、🌐 網頁版給學生看。預設只展開「📌 下一篇」；排序、篩選記在這台電腦。
            做新的一課：到「交辦」分頁按「📝 作文說明單」快速鍵（輸入「作文說明單：第○課〈題目〉」；沒寫文體就照課文文體；附範本就照範本文體）。</div>
          <div id="essay-body"><p class="empty-hint">載入中…</p></div>
        </section>

        <section class="card tz-sub" id="sec-counsel" style="--accent:#0f766e" hidden>
          <div class="tz-head"><h2>🧭 輔導紀錄</h2><span class="tz-badge b-warn">輔導內容・投影時請先遮住</span>
            <button type="button" class="tz-btn tz-ghost tz-sm" id="counsel-veil" hidden>🙈 遮住內容</button>
            <button type="button" class="tz-info" aria-label="說明">ⓘ</button><button type="button" class="tz-btn tz-ghost tz-sm" id="counsel-reload" aria-label="重新整理" title="重新整理" hidden>🔄</button></div>
          <div class="tz-help">平常師生談話的例行紀錄，欄位與校務系統「新增記錄」相同。寫完到「📤 登錄校務系統」逐欄複製過去，再按已提交。個案只在情形重大、必須有外部人力協助時才開，限生活常規與人際互動。
            內容存在 Notion，要口令才讀得到；網頁與這台電腦都不會留下，重新整理或登出就清掉。</div>
          <div class="tz-locked" id="counsel-lock">🔒 點了才讀取<br><button type="button" class="tz-btn cn-teal" id="counsel-load">載入輔導紀錄</button><p class="tz-meta" id="counsel-msg" role="status"></p></div>
          <div id="counsel-body"></div>
        </section>
      </section>

      <!-- 🏫 班級事務：其他頁面捷徑 -->
      <section class="tz-panel tz-launch" id="p-tool">
        ${LAUNCH.map(([h, items]) => `<h3>${h}</h3><div class="tz-launch-grid">${items.map(m => `
          <a class="tz-tile" href="${m.href}" style="--mc:${m.color}"${m.ext ? ' target="_blank" rel="noopener"' : ""}>
            <span class="i">${m.icon}</span><span class="l">${m.label}${m.sub ? `<small>${m.sub}</small>` : ""}</span></a>`).join("")}</div>`).join("")}
      </section>
      </div>`;

    const tz = document.getElementById("tz");

    // ---------- 分頁列高度 → 卡片與子頁的黏住位置；墨丸的頭坐在目前分頁上 ----------
    const navEl = document.getElementById("tz-nav");
    const setStick = () => {
      if (!navEl.isConnected) return; // 已登出
      tz.style.setProperty("--tz-stick", navEl.offsetHeight + "px");
      const t = tz.querySelector(".tz-tab[aria-selected=true]");
      if (!t) return;
      const n = navEl.getBoundingClientRect(), b = t.getBoundingClientRect();
      document.getElementById("tz-cat").style.left = (b.left - n.left + b.width / 2) + "px";
    };
    if (window.ResizeObserver) new ResizeObserver(setStick).observe(navEl);
    document.fonts?.ready.then(setStick);

    // ---------- 分頁＋學生狀況子頁（記在 #hash，重新整理不跳回第一頁） ----------
    let curSub = "dash";
    const subMounted = {};
    const showSub = k => {
      curSub = k;
      tz.querySelectorAll("#stu-seg button").forEach(b => b.classList.toggle("on", b.dataset.sub === k));
      tz.querySelectorAll(".tz-sub").forEach(c => { c.hidden = c.id !== "sec-" + k; });
      // 作文說明單第一次切到才載入；儀表板、星圖要按「載入」（資料加密／要打代理，避免投影時被看到）
      if (k === "essay" && !subMounted.essay && window.EssaySheets) { subMounted.essay = true; window.EssaySheets.mount(); }
    };
    const showTab = (p, sub) => {
      TeacherHome.stop();
      tz.querySelectorAll(".tz-tab").forEach(t => t.setAttribute("aria-selected", String(t.dataset.p === p)));
      tz.querySelectorAll(".tz-panel").forEach(x => x.classList.toggle("on", x.id === "p-" + p));
      if (p === "stu") showSub(sub || curSub);
      setStick();
      history.replaceState(null, "", "#" + (p === "stu" ? "stu-" + curSub : p));
    };
    const scrollToCard = id => setTimeout(() => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
    // 舊網址 #sec-xxx（手冊、其他頁的連結）也認得：跳到該卡所在分頁
    const SEC_SUB = { "sec-dash": "dash", "sec-orbit": "orbit", "sec-essay": "essay", "sec-counsel": "counsel" };
    const fromHash = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      const m = h.match(/^stu-(dash|orbit|essay|counsel)$/);
      if (m) return { p: "stu", sub: m[1] };
      if (TABS.some(t => t[0] === h)) return { p: h };
      if (SEC_SUB[h]) return { p: "stu", sub: SEC_SUB[h] };
      const el = /^sec-/.test(h) && document.getElementById(h), panel = el && el.closest(".tz-panel");
      if (panel) return { p: panel.id.slice(2), scroll: h };
      return null;
    };
    const applyHash = () => {
      const r = fromHash();
      if (!r) return false;
      showTab(r.p, r.sub);
      if (r.scroll) scrollToCard(r.scroll);
      return true;
    };
    if (!applyHash()) showTab("home");
    window.addEventListener("hashchange", () => { applyHash(); });
    const go = (p, id) => { showTab(p); if (id) scrollToCard(id); };
    tz.querySelectorAll(".tz-tab").forEach(t => t.addEventListener("click", () => { showTab(t.dataset.p); }));
    tz.querySelectorAll("#stu-seg button").forEach(b => b.addEventListener("click", () => { showTab("stu", b.dataset.sub); }));
    // 首頁按鈕：跳分頁、核可／駁回、交辦、附檔都交回這裡既有的函式
    TeacherHome.mount({ keys: homeKeys, on: (act, b) => {
      if (act === "go") {
        const [p, id] = b.dataset.to.split(":");
        if (id === "sec-status") setTaskView("mine");
        go(p, id);
      }
      else if (act === "sub") { showTab("stu", b.dataset.sub); window.scrollTo({ top: 0 }); }
      else if (act === "approve") approveRedeem(b);
      else if (act === "reject") rejectRedeem(b);
      else if (act === "reload") { setRedeemView("pending"); loadProposals(); loadTasks(); }
      else if (act === "send") sendTask(document.getElementById("bh-tk"), document.getElementById("bh-tkmsg"), b);
      else if (act === "attach") { // 附檔走「交辦」分頁原本的上傳：把打好的字一起帶過去
        const t = document.getElementById("bh-tk");
        if (t.value.trim()) { ta.value = t.value; t.value = ""; }
        go("task", "sec-task"); document.getElementById("file-input").click();
      }
    } });
    // ⓘ 說明：預設收起
    tz.addEventListener("click", e => {
      const b = e.target.closest(".tz-info");
      if (b) b.closest(".card").querySelector(".tz-help")?.classList.toggle("on");
    });
    // 「⋯」選單：點外面就收起
    document.addEventListener("click", e => {
      tz.querySelectorAll("details.tz-menu[open]").forEach(d => { if (!d.contains(e.target)) d.open = false; });
    });

    // ---------- 待辦摘要數字（點了跳到該分頁該卡） ----------
    const counts = { redeem: null, proposal: null, review: null, fail: null };
    const setCount = (k, n) => {
      counts[k] = n;
      const el = document.getElementById("cnt-" + k);
      if (!el) return; // 已登出
      el.textContent = n == null ? "?" : n;
      el.closest("button").classList.toggle("bh-zero", n === 0);
      [["todo", (counts.redeem || 0) + (counts.proposal || 0)], ["task", (counts.review || 0) + (counts.fail || 0)]].forEach(([p, sum]) => {
        const cnt = document.getElementById("cnt-tab-" + p);
        cnt.textContent = sum; cnt.hidden = !sum;
      });
    };
    const setBadge = (id, text) => { const b = document.getElementById(id); b.textContent = text; b.hidden = !text; };

    // 頂列：班網上次更新時間
    App.fetchJSON("data/synced-at.json").then(({ at }) => {
      document.getElementById("site-synced").textContent = `班網上次更新 ${fmtStamp(new Date(at))}`;
    }).catch(() => {});

    // 📊 全班學習儀表板（assets/js/teacher-dash.js）：按「載入本週資料」才解密
    if (window.TeacherDash) window.TeacherDash.mount();
    if (window.OrbitTeacher) window.OrbitTeacher.mount(api); // 🌌 自學星圖（assets/js/orbit-teacher.js，代理 orbit_class／orbit_student）
    // 🧭 輔導紀錄（assets/js/counsel-teacher.js，代理 counsel_*）：年級取自班名「四年四班」
    if (window.CounselTeacher) window.CounselTeacher.mount(api, { grade: "一二三四五六".indexOf(String(c.className || "").charAt(0)) + 1 });

    // 快速鍵：帶入範本，游標停在「＿」處
    const ta = document.getElementById("task-text");
    document.querySelectorAll(".qk-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const k = quickKeys[Number(btn.dataset.i)];
        ta.value = k.text;
        ta.focus();
        const pos = k.text.indexOf("＿");
        if (pos >= 0) ta.setSelectionRange(pos, pos + 1);
        document.getElementById("task-msg").textContent = k.hint || "";
      });
    });

    // 檔案上傳（base64 → 代理 → Drive；上限 10MB/檔）
    const renderAttach = () => {
      document.getElementById("attach-list").innerHTML = attachments.length
        ? "已附加：" + attachments.map((a, i) => `${App.esc(a.name)} <a href="#" data-i="${i}" class="attach-del">✕</a>`).join("、")
        : "";
      document.querySelectorAll(".attach-del").forEach(x => x.addEventListener("click", e => {
        e.preventDefault();
        attachments.splice(Number(x.dataset.i), 1);
        renderAttach();
      }));
    };
    document.getElementById("file-input").addEventListener("change", async e => {
      const msg = document.getElementById("task-msg");
      for (const f of e.target.files) {
        if (f.size > 10 * 1024 * 1024) { msg.textContent = `❌ ${f.name} 超過 10MB，未上傳`; continue; }
        msg.textContent = `⏳ 上傳 ${f.name} 中…`;
        const base64 = await new Promise(ok => {
          const r = new FileReader();
          r.onload = () => ok(String(r.result).split(",")[1]);
          r.readAsDataURL(f);
        });
        const res = await api("upload_file", { filename: f.name, base64, content_type: f.type })
          .catch(() => ({ ok: false, error: "連線失敗" }));
        if (res.ok) { attachments.push({ name: f.name, url: res.file_url }); msg.textContent = `✅ ${f.name} 已上傳`; }
        else msg.textContent = `❌ ${f.name} 上傳失敗：${res.error || ""}`;
      }
      e.target.value = "";
      renderAttach();
    });

    // 送出任務
    const sendTask = async (ta, msg, btn, files = []) => {
      const text = ta.value.trim();
      if (!text) { msg.textContent = "請先輸入一句話"; return; }
      if (text.includes("＿")) { msg.textContent = "請把「＿」改成實際內容（例如座號）再送出"; return; }
      msg.textContent = "⏳ 送出中…"; btn.disabled = true;
      const res = await api("submit_task", { text, attachment_urls: files.map(a => a.url), attachment_names: files.map(a => a.name) })
        .catch(() => ({ ok: false, error: "連線失敗" }));
      btn.disabled = false;
      if (res.ok) {
        ta.value = "";
        if (files.length) { attachments = []; renderAttach(); }
        msg.textContent = "✅ 已收到，約 1 小時內處理。可在「交辦」分頁「任務狀態」的「最近 20 筆」追蹤。";
        loadTasks();
      } else msg.textContent = `❌ ${res.error || "送出失敗"}`;
    };
    document.getElementById("task-send").addEventListener("click", e => sendTask(ta, document.getElementById("task-msg"), e.currentTarget, attachments));

    // 課堂工具送來的 #CM-EVENTS 任務包，原文是一長串 JSON，老師看不懂（2026-09-07 回饋）。
    // 這裡只改「顯示」：翻成一句話＋可展開的逐筆明細；送出與排程入庫的格式完全不動。
    const CM_TOOL = { board: "電子白板", arrive: "到校簽到", cleanup: "打掃檢核", homework: "作業清點",
                      lunch: "午餐檢核", teeth: "潔牙檢核", routine: "常規檢核（舊）" };
    // 2026-09-07 起任務原文第一行是白話標題、行尾帶 #CM-EVENTS v1，第二行起才是 JSON。
    // 舊格式（首行就是 #CM-EVENTS）一樣吃得下——收件匣裡還留著舊的那幾筆。
    const cmParse = text => {
      if (!/#CM-EVENTS/.test(text || "")) return null;
      const i = text.indexOf("{");
      if (i < 0) return null;
      try { return JSON.parse(text.slice(i)); } catch { return null; }
    };
    // 顯示用行為名：班規名稱常是「A、B」的情境列舉（④bad0＝「作業缺交、複習卷沒交」），
    // 整串照抄會讓老師以為當天真的有複習卷沒交（2026-09-09、09-17 老師回報）。
    // 作業清點依狀態對到固定短名；其他工具保留原名（括號內的「、」不能切，如「衝突動口（罵人、挑釁）」）。
    // 只改顯示——JSON 與寫進紀錄庫的 act 原封不動，週結比對不受影響。
    const HW_ACT = { 0: "作業缺交", 1: "未訂正" };
    const cmAct = (e, tool) => {
      if (!e.act) return "（未填行為）";
      if (tool === "homework" && e.src === "rule" && e.rule_n === 4 && HW_ACT[e.act_i]) return HW_ACT[e.act_i];
      return e.act;
    };
    // 作業科目（2026-10-03 老師要求「看得到科目才能確認輸入」）：直接載入 R18 入庫用的**同一支**判斷
    // （scripts/classos/lib/cm-events.mjs），不另抄一份——顯示與紀錄庫寫入不可能判得不一樣。載不到就只是不顯示科目。
    let HW = null;
    const hwReady = import("../../scripts/classos/lib/cm-events.mjs").then(m => { HW = m; }).catch(() => {});
    const hwLabel = e => {
      if (!HW) return "";
      const subs = HW.hwSubjectsOf(e.note), ok = subs.filter(s => s !== HW.HW_MANUAL);
      if (subs.includes(HW.HW_MANUAL)) {
        const unknown = String(e.note || "").split("、").map(x => x.trim()).filter(x => x && HW.hwSubjectOfItem(x) === null);
        return (ok.length ? ok.join("、") + "　" : "") + "⚠ 科目判不出：" + (unknown.join("、") || "（沒有作業名）");
      }
      return ok.length ? ok.join("、") : "不分科";
    };
    const cmView = pack => {
      const evs = pack.events || [];
      const by = {};
      evs.forEach(e => { const k = cmAct(e, pack.tool); by[k] = (by[k] || 0) + 1; });
      const acts = Object.entries(by).sort((a, b) => b[1] - a[1]);
      const head = `📋 ${CM_TOOL[pack.tool] || pack.tool || "課堂工具"}　` +
                   `${String(pack.date || "").slice(5).replace("-", "/")}　共 ${evs.length} 筆` +
                   (pack.parts > 1 ? `（第 ${pack.part}／${pack.parts} 段）` : "");
      const brief = acts.slice(0, 3).map(([a, n]) => `${a} ×${n}`).join("、") +
                    (acts.length > 3 ? ` 等 ${acts.length} 種` : "");
      const rows = evs.map(e => {
        const bits = [`座號 ${e.seat}`, cmAct(e, pack.tool)];
        if (pack.tool === "homework") { const h = hwLabel({ note: e.note ?? "" }); if (h) bits.push(h); }
        if (e.period) bits.push(e.period);
        if (e.count > 1) bits.push(`${e.count} 次`);
        if (e.coin !== undefined && e.coin !== "") bits.push(`${e.coin} 幣`);
        if (e.note) bits.push(e.note);
        return bits.join("　·　");
      });
      return { head, brief, rows };
    };
    const taskBody = text => {
      const pack = cmParse(text);
      if (!pack) return App.esc(text);
      const v = cmView(pack);
      return `<strong>${App.esc(v.head)}</strong>` +
        (v.brief ? `<br /><span class="meta">${App.esc(v.brief)}</span>` : "") +
        `<details style="margin-top:4px"><summary class="meta" style="cursor:pointer">看明細（${v.rows.length} 筆）</summary>` +
        `<span class="meta" style="display:block;line-height:1.9">${v.rows.map(r => App.esc(r)).join("<br />")}</span></details>`;
    };

    // 任務狀態清單（預設只列要我處理的：待審＋失敗；待審置頂＋醒目標記）
    const STATUS_STYLE = {
      "待審": "background:#ffe8cc;color:#b35c00", "待處理": "background:#fff3bf;color:#8a6d00",
      "處理中": "background:#d0ebff;color:#1864ab", "已完成": "background:#d3f9d8;color:#2b8a3e",
      "失敗": "background:#ffe3e3;color:#c92a2a", "已取消": "background:#eee;color:#666",
    };
    const MINE = ["待審", "失敗"];
    let taskView = "mine", tasks = null, tasksErr = "";
    const renderTasks = () => {
      const box = document.getElementById("task-list");
      if (tasksErr) { box.innerHTML = `<p class="empty-hint">載入失敗：${App.esc(tasksErr)}</p>`; return; }
      if (!tasks) { box.innerHTML = '<p class="empty-hint">載入中…</p>'; return; }
      const list = taskView === "mine" ? tasks.filter(t => MINE.includes(t.status)) : tasks;
      if (!list.length) {
        box.innerHTML = `<p class="empty-hint">${taskView === "mine" ? "目前沒有要你處理的任務 🎉（看「最近 20 筆」）" : "目前沒有任務"}</p>`;
        return;
      }
      const sorted = [...list.filter(t => t.status === "待審"), ...list.filter(t => t.status !== "待審")];
      box.innerHTML = sorted.map(t => `
        <div class="tz-row${t.status === "待審" ? " hot" : ""}">
          <span class="tz-badge" style="${STATUS_STYLE[t.status] || ""}">${App.esc(t.status || "—")}</span>
          <span class="what">${t.status === "待審" ? "🔔 " : ""}${taskBody(t.text)}
            <small>${App.fmtDateShort(String(t.created).slice(0, 10))}</small>
            ${t.error ? `<small class="tz-err">${App.esc(t.error)}</small>` : ""}</span>
          <span class="acts">
            ${t.output_url ? `<a class="tz-btn tz-ghost tz-sm" href="${App.esc(t.output_url)}" target="_blank" rel="noopener">產出 ↗</a>` : ""}
            ${t.status === "待審" && t.page_url ? `<a class="tz-btn tz-ok tz-sm" href="${App.esc(t.page_url)}" target="_blank" rel="noopener">開 Notion 審核 ↗</a>` : ""}
          </span>
        </div>`).join("");
    };
    const tsMine = document.getElementById("ts-tab-mine"), tsAll = document.getElementById("ts-tab-all");
    const setTaskView = view => {
      taskView = view;
      tsMine.classList.toggle("on", view === "mine");
      tsAll.classList.toggle("on", view === "all");
      renderTasks();
    };
    const loadTasks = async () => {
      document.getElementById("task-list").innerHTML = '<p class="empty-hint">載入中…</p>';
      await hwReady;
      const res = await api("list_tasks", { limit: 20 }).catch(() => ({ ok: false }));
      if (!res.ok) {
        tasksErr = res.error || "連線問題"; tasks = null;
        setCount("review", null); setCount("fail", null); TeacherHome.setData("task", "err");
      } else {
        tasksErr = ""; tasks = res.tasks || [];
        setCount("review", tasks.filter(t => t.status === "待審").length);
        setCount("fail", tasks.filter(t => t.status === "失敗").length);
        TeacherHome.setData("task", tasks.filter(t => MINE.includes(t.status)).map(t => {
          const pack = cmParse(t.text), title = pack ? cmView(pack).head : String(t.text || "").split("\n")[0];
          return { kind: "task", who: t.status, title: title.length > 40 ? title.slice(0, 40) + "…" : title, bad: t.status === "失敗",
            sub: t.status === "失敗" ? "看錯誤說明，修正後重送" : "檢查後勾發布", url: t.status === "待審" ? t.page_url : "" };
        }));
      }
      tsMine.textContent = `要我處理（${tasks ? tasks.filter(t => MINE.includes(t.status)).length : "?"}）`;
      renderTasks();
    };
    tsMine.addEventListener("click", () => setTaskView("mine"));
    tsAll.addEventListener("click", () => setTaskView("all"));
    document.getElementById("task-refresh").addEventListener("click", loadTasks);
    loadTasks();

    // 兌換申請：待處理（核可／駁回）＋購買明細兩個檢視
    const RD_STATUS_STYLE = {
      "待處理": "background:#fff3bf;color:#8a6d00",
      "已完成": "background:#d3f9d8;color:#2b8a3e",
      "已駁回": "background:#ffe3e3;color:#c92a2a",
    };
    let redeemView = "pending";
    const loadRedeems = async () => {
      const box = document.getElementById("redeem-list");
      box.innerHTML = '<p class="empty-hint">載入中…</p>';
      const view = redeemView;
      const params = view === "pending" ? { status: "待處理", limit: 30 } : { status: "all", limit: 50 };
      const res = await api("list_redeems", params).catch(() => ({ ok: false }));
      if (!res.ok) {
        box.innerHTML = `<p class="empty-hint">載入失敗：${App.esc(res.error || "連線問題")}</p>`;
        if (view === "pending") { setCount("redeem", null); setBadge("redeem-badge", ""); TeacherHome.setData("redeem", "err"); }
        return;
      }
      if (view === "pending") { setCount("redeem", res.items.length); setBadge("redeem-badge", res.items.length ? `待處理 ${res.items.length}` : "");
        TeacherHome.setData("redeem", res.items.map(r => ({ kind: "redeem", id: r.page_id, who: `${pad2(r.seat)} 號`, title: `${r.item} ${r.price} 幣`, blocked: r.blocked, bad: r.overspend || r.blocked,
          sub: r.blocked ? r.reason || "" : r.overspend ? `合計 ${r.pending_sum} 幣，超過餘額 ${r.balance} 幣` : typeof r.balance === "number" ? `餘額 ${r.balance} 幣` : "" }))); }
      if (!res.items.length) {
        box.innerHTML = `<p class="empty-hint">${view === "pending" ? "目前沒有待處理的申請 🎉" : "還沒有任何兌換紀錄"}</p>`;
        return;
      }
      box.innerHTML = res.items.map(r => {
        const pending = r.status === "待處理";
        const info = [
          typeof r.balance === "number" && pending ? `🪙 餘額 ${r.balance} 幣` : "",
          pending && r.pending_sum > r.price ? `這位同學待處理合計 ${r.pending_sum} 幣` : "",
          App.fmtDateShort(String(r.created).slice(0, 10)),
        ].filter(Boolean).join("・");
        return `
        <div class="tz-row${pending ? " hot" : ""}">
          <span class="who">${pad2(r.seat)} 號</span>
          <span class="what">${view === "all" ? `<span class="tz-badge" style="${RD_STATUS_STYLE[r.status] || ""}">${App.esc(r.status || "—")}</span> ` : ""}${App.esc(r.item)}　${r.price} 幣
            <small${r.overspend ? ' class="tz-err"' : ""}>${info}${r.overspend ? "　⚠️ 合計已超過餘額，不可能全部核可——請和他確認要留哪幾項" : ""}</small>
            ${pending && r.blocked ? `<small class="tz-err">🔒 ${App.esc(r.reason || "")}</small>` : ""}
            ${r.note ? `<small>${App.esc(r.note)}</small>` : ""}</span>
          ${pending ? `<span class="acts">${r.blocked
            ? `<button type="button" class="tz-btn tz-sm" disabled>🔒 未達條件</button>`
            : `<button type="button" class="tz-btn tz-ok tz-sm rd-approve" data-id="${App.esc(r.page_id)}">✅ 核可</button>`}
            <button type="button" class="tz-btn tz-danger tz-sm rd-reject" data-id="${App.esc(r.page_id)}">駁回</button></span>` : ""}
        </div>`;
      }).join("");

      document.querySelectorAll(".rd-approve").forEach(btn => btn.addEventListener("click", () => approveRedeem(btn)));
      document.querySelectorAll(".rd-reject").forEach(btn => btn.addEventListener("click", () => rejectRedeem(btn)));
    };
    // 核可／駁回：首頁與「待處理」分頁共用
    const approveRedeem = async btn => {
      btn.disabled = true; btn.textContent = "⏳ 處理中…";
      let res = await api("approve_redeem", { page_id: btn.dataset.id }).catch(() => ({ ok: false, error: "連線失敗" }));
      if (!res.ok && res.insufficient) {
        if (confirm(`${res.error}。\n仍要核可（允許餘額變負數）嗎？`)) {
          res = await api("approve_redeem", { page_id: btn.dataset.id, force: true }).catch(() => ({ ok: false, error: "連線失敗" }));
        } else { loadRedeems(); return; }
      }
      if (res.ok) alert(`✅ 已核可：座號 ${res.seat} 兌換「${res.item}」，扣 ${res.price} 幣，餘額 ${res.balance} 幣${res.stock_msg || ""}${
        res.item === "創造提案權" ? "\n🧪 學生現在就能到小小銀行商店的「✏️ 我的創造提案」開始寫，送出後會出現在「🧪 提案審核」。"
        : res.uses ? `\n🎟️ 已發特權券 ${res.uses} 次，之後在「🎟️ 兌換券執行」扣次數。` : ""}\n記得按「立即更新班網」讓存摺更新。`);
      else alert(`❌ ${res.error || "核可失敗"}`);
      if (res.ok) TeacherHome.drop(btn.dataset.id);
      loadRedeems();
      if (res.ok && res.uses) loadPrivs();
    };
    const rejectRedeem = async btn => {
      const reason = prompt("駁回原因（會顯示在明細，例：庫存不足、先完成本週任務）：", "");
      if (reason === null) return;
      btn.disabled = true; btn.textContent = "⏳ 處理中…";
      const res = await api("reject_redeem", { page_id: btn.dataset.id, reason }).catch(() => ({ ok: false, error: "連線失敗" }));
      if (!res.ok) alert(`❌ ${res.error || "駁回失敗"}`);
      else TeacherHome.drop(btn.dataset.id);
      loadRedeems();
    };
    const rdTabPending = document.getElementById("rd-tab-pending");
    const rdTabAll = document.getElementById("rd-tab-all");
    const setRedeemView = view => {
      redeemView = view;
      rdTabPending.classList.toggle("on", view === "pending");
      rdTabAll.classList.toggle("on", view === "all");
      loadRedeems();
    };
    rdTabPending.addEventListener("click", () => setRedeemView("pending"));
    rdTabAll.addEventListener("click", () => setRedeemView("all"));
    document.getElementById("rd-refresh").addEventListener("click", loadRedeems);
    loadRedeems();

    // 兌換券執行：持有中（使用一次；「⋯」收撤銷／作廢／退費）＋使用歷史
    let storeIcons = {};
    try {
      const st = await App.fetchJSON("data/store.json");
      storeIcons = Object.fromEntries(st.map(i => [i.name, i.icon]));
    } catch {}
    const privIcon = name => storeIcons[name] || "🎟️";

    const PRIV_SHOW = 5; // 預設先列 5 張，其餘按「還有 N 張 ▾」展開
    let privView = "holding";
    let privItems = [];
    let privAll = false;
    const privOpen = new Set(); // 持有中：已點開的座號（按完「使用」重新載入後仍保持展開）
    const privBox = () => document.getElementById("priv-list");

    const renderPrivs = () => {
      const box = privBox();
      // 篩選：純數字＝座號（「7」「7號」），其他＝券名關鍵字（例：「午餐」）
      const q = document.getElementById("pv-filter").value.trim();
      const seatQ = /^\d+\s*號?$/.test(q) ? parseInt(q, 10) : 0;
      const seatFilter = q ? 1 : 0; // 有篩選就全部列出、不折疊
      const items = (q ? privItems.filter(p => seatQ ? p.seat === seatQ : String(p.item).includes(q)) : privItems)
        .slice().sort((a, b) => a.seat - b.seat || String(a.got).localeCompare(String(b.got)));
      if (!items.length) {
        box.innerHTML = `<p class="empty-hint">${q ? `「${App.esc(q)}」` : ""}${
          privView === "holding" ? "目前沒有持有中的特權券" : "還沒有用完或作廢的特權券"}</p>`;
        return;
      }
      const seats = new Set(items.map(p => p.seat));
      const totalTickets = items.reduce((n, p) => n + (privView === "holding" ? p.remaining : 1), 0);
      const shown = seatFilter || privAll ? items : items.slice(0, PRIV_SHOW);
      const menu = p => {
        const opts = [
          p.used > 0 ? `<button type="button" class="pv-undo" data-id="${App.esc(p.page_id)}">↩️ 撤銷（按錯還原）</button>` : "",
          p.remaining > 0 ? `<button type="button" class="pv-void" data-id="${App.esc(p.page_id)}">🚫 作廢（不退幣）</button>` : "",
          p.remaining > 0 ? `<button type="button" class="pv-refund tz-danger-txt" data-id="${App.esc(p.page_id)}" data-price="${p.price}" data-seat="${p.seat}" data-item="${App.esc(p.item)}">💰 退費</button>` : "",
        ].join("");
        return opts ? `<details class="tz-menu"><summary class="tz-btn tz-ghost tz-sm" aria-label="更多動作">⋯</summary><div class="tz-menu-list">${opts}</div></details>` : "";
      };
      // 持有中：以學生為單位（老師 2026-12-16 選版型 B）——一人一列，收起時看券名摘要，點開才操作。
      // 同一人同種券併成一行標「×N」；「使用一次」扣最早取得、現在能用的那張；「⋯」逐張列出（多張時標取得日）。
      const holdingHTML = () => {
        const bySeat = new Map();
        items.forEach(p => {
          if (!bySeat.has(p.seat)) bySeat.set(p.seat, new Map());
          const g = bySeat.get(p.seat);
          if (!g.has(p.item)) g.set(p.item, []);
          g.get(p.item).push(p);
        });
        const d = p => App.fmtDateShort(String(p.got).slice(0, 10));
        const canUse = p => p.remaining > 0 && p.item !== "創造提案權" && p.usable !== false;
        const groupRow = ts => {
          const p0 = ts[0], n = ts.length;
          const rem = ts.reduce((k, p) => k + p.remaining, 0), tot = ts.reduce((k, p) => k + p.total, 0);
          const target = ts.find(canUse);
          const locked = !target && p0.item !== "創造提案權" ? ts.find(p => p.remaining > 0 && p.usable === false) : null;
          const lastUsed = ts.map(p => p.last_used).filter(Boolean).sort().pop();
          const logs = ts.map(p => p.log && p.log.split("\n")[0]).filter(Boolean);
          const opts = ts.map(p => {
            const tag = n > 1 ? `（${d(p)} 取得）` : "";
            return [
              p.used > 0 ? `<button type="button" class="pv-undo" data-id="${App.esc(p.page_id)}">↩️ 撤銷（按錯還原）${tag}</button>` : "",
              p.remaining > 0 ? `<button type="button" class="pv-void" data-id="${App.esc(p.page_id)}">🚫 作廢（不退幣）${tag}</button>` : "",
              p.remaining > 0 ? `<button type="button" class="pv-refund tz-danger-txt" data-id="${App.esc(p.page_id)}" data-price="${p.price}" data-seat="${p.seat}" data-item="${App.esc(p.item)}">💰 退費${tag}</button>` : "",
            ].join("");
          }).join("");
          return `
          <div class="tz-row">
            <span class="what">${privIcon(p0.item)} ${App.esc(p0.item)}
              ${n > 1 ? `<span class="tz-badge" style="background:#e7f1ff;color:#1864ab;font-weight:bold">×${n}</span>` : ""}
              ${p0.category === "小物" ? `<span class="tz-badge" style="background:#fde7f3;color:#a61e69">小物</span>` : ""}
              <small>剩 ${rem}/${tot} 次・取得 ${ts.map(d).join("、")}${lastUsed ? `・最近 ${App.fmtDateShort(lastUsed)}` : ""}</small>
              ${p0.item === "創造提案權" ? `<small style="color:#5f3dc4">✏️ 學生開始線上填寫時自動核銷</small>` : ""}
              ${p0.item === "命名權" ? `<small style="color:#6c3483">🏷️ 名字由學生自己取（提案表二的「命名候選」欄）；老師把名稱實際改到 Notion 之後再按「使用一次」核銷。</small>` : ""}
              ${locked ? `<small class="tz-err">🔒 現在不能用：${App.esc(locked.reason || "")}</small>` : ""}
              ${logs.map(l => `<small>${App.esc(l)}</small>`).join("")}</span>
            <span class="acts">
              ${target ? `<button type="button" class="tz-btn tz-ok tz-sm pv-use" data-id="${App.esc(target.page_id)}" data-item="${App.esc(target.item)}">✅ 使用一次</button>` : ""}
              ${opts ? `<details class="tz-menu"><summary class="tz-btn tz-ghost tz-sm" aria-label="更多動作">⋯</summary><div class="tz-menu-list">${opts}</div></details>` : ""}
            </span>
          </div>`;
        };
        const openAll = privAll || !!q;
        return `
        <p class="tz-meta">目前 ${seats.size} 位同學持有 ${items.length} 張券、共 ${totalTickets} 次可用
          ${q ? "" : `・<button type="button" class="tz-link" id="pv-expand">${privAll ? "全部收合 ▴" : "全部展開 ▾"}</button>`}</p>
        ${[...bySeat].map(([seat, g]) => {
          const groups = [...g.values()];
          const cnt = groups.reduce((k, ts) => k + ts.length, 0);
          const chips = groups.map(ts => {
            const lock = !ts.some(canUse) && ts[0].item !== "創造提案權";
            return `<span class="pv-chip">${privIcon(ts[0].item)} ${App.esc(String(ts[0].item).replace(/券$/, ""))}${ts.length > 1 ? ` ×${ts.length}` : ""}${lock ? " 🔒" : ""}</span>`;
          }).join("");
          return `
          <details class="tz-fold pv-stu" data-seat="${seat}"${openAll || privOpen.has(seat) ? " open" : ""}>
            <summary><span class="who">${pad2(seat)} 號</span><span class="pv-chips">${chips}</span>
              <span class="tz-badge" style="background:#e7f1ff;color:#1864ab">${cnt} 張</span>
              <span class="tz-fold-hint" data-open="展開 ▸"></span></summary>
            <div class="pv-stu-body">${groups.map(groupRow).join("")}</div>
          </details>`;
        }).join("")}`;
      };
      box.innerHTML = privView === "holding" ? holdingHTML() : `
        <p class="tz-meta">${privView === "holding"
          ? `目前 ${seats.size} 位同學持有 ${items.length} 張券、共 ${totalTickets} 次可用`
          : `共 ${items.length} 筆`}</p>
        ${shown.map(p => `
          <div class="tz-row">
            <span class="who">${pad2(p.seat)} 號</span>
            <span class="what">${privIcon(p.item)} ${App.esc(p.item)}
              ${p.category === "小物" ? `<span class="tz-badge" style="background:#fde7f3;color:#a61e69">小物</span>` : ""}
              <small>${privView === "holding" ? `剩 ${p.remaining}/${p.total} 次` : "已用完／作廢"}・取得 ${App.fmtDateShort(String(p.got).slice(0, 10))}${
                p.last_used ? `・最近 ${App.fmtDateShort(p.last_used)}` : ""}</small>
              ${p.remaining > 0 && p.item === "創造提案權" ? `<small style="color:#5f3dc4">✏️ 學生開始線上填寫時自動核銷</small>` : ""}
              ${p.remaining > 0 && p.item === "命名權" ? `<small style="color:#6c3483">🏷️ 名字由學生自己取（提案表二的「命名候選」欄）；老師把名稱實際改到 Notion 之後再按「使用一次」核銷。</small>` : ""}
              ${p.remaining > 0 && p.item !== "創造提案權" && p.usable === false ? `<small class="tz-err">🔒 現在不能用：${App.esc(p.reason || "")}</small>` : ""}
              ${p.log ? `<small>${App.esc(p.log.split("\n")[0])}</small>` : ""}</span>
            <span class="acts">
              ${p.remaining > 0 && p.item !== "創造提案權" && p.usable !== false
                ? `<button type="button" class="tz-btn tz-ok tz-sm pv-use" data-id="${App.esc(p.page_id)}" data-item="${App.esc(p.item)}">✅ 使用一次</button>` : ""}
              ${menu(p)}
            </span>
          </div>`).join("")}
        ${shown.length < items.length ? `<p class="tz-more"><button type="button" class="tz-link" id="pv-more">還有 ${items.length - shown.length} 張 ▾</button></p>`
          : privAll && items.length > PRIV_SHOW && !seatFilter ? `<p class="tz-more"><button type="button" class="tz-link" id="pv-more">收起 ▴</button></p>` : ""}`;
      const more = document.getElementById("pv-more");
      if (more) more.addEventListener("click", () => { privAll = !privAll; renderPrivs(); });
      const expand = document.getElementById("pv-expand");
      if (expand) expand.addEventListener("click", () => { privAll = !privAll; if (!privAll) privOpen.clear(); renderPrivs(); });
      box.querySelectorAll(".pv-stu").forEach(el => el.addEventListener("toggle", () => {
        const s = Number(el.dataset.seat);
        if (el.open) privOpen.add(s); else privOpen.delete(s);
      }));

      const act = async (btn, action, params, okMsg) => {
        btn.disabled = true; btn.textContent = "⏳";
        const res = await api(action, params).catch(() => ({ ok: false, error: "連線失敗" }));
        if (res.ok) alert(okMsg(res));
        else if (!res.duplicate) alert(`❌ ${res.error || "操作失敗"}`);
        return res;
      };
      box.querySelectorAll(".pv-use").forEach(btn => btn.addEventListener("click", async () => {
        // 命名權：按「使用一次」跳輸入框，老師把學生提的名字打進去才核銷（老師 2026-09-12 指示）。
        // 券的行使結果就是那個名字——不記下來，券用掉了也查不到當初命名什麼；空白不送，誤觸也不會吃掉券。
        // 代理端同樣要求命名權必須帶 note（fail-closed，前端繞不過）。
        let useNote = "";
        if (btn.dataset.item === "命名權") {
          const ans = prompt("🏷️ 命名權核銷：請輸入這次要掛上的名稱\n（學生在提案表二「命名候選」提的，老師裁定後的正式名稱）\n\n※ 記得先把這個名字實際改到 Notion（班規／常規／商店品項），按下就核銷。", "");
          if (ans === null) return;
          useNote = String(ans).trim();
          if (!useNote) { alert("❌ 沒有輸入名稱，這張券保留未動。"); return; }
          useNote = "命名＝" + useNote;
        }
        let res = await act(btn, "use_privilege", { page_id: btn.dataset.id, note: useNote },
          r => `✅ 座號 ${r.seat}「${r.item}」已扣 1 次，還剩 ${r.remaining}/${r.total} 次${useNote ? `（已記：${useNote}）` : ""}`);
        if (!res.ok && res.duplicate) {
          if (confirm(`${res.error}。\n確定要再扣一次嗎？`)) {
            res = await api("use_privilege", { page_id: btn.dataset.id, force: true, note: useNote }).catch(() => ({ ok: false, error: "連線失敗" }));
            if (res.ok) alert(`✅ 座號 ${res.seat}「${res.item}」已扣 1 次，還剩 ${res.remaining}/${res.total} 次`);
            else alert(`❌ ${res.error || "操作失敗"}`);
          }
        }
        loadPrivs();
      }));
      box.querySelectorAll(".pv-undo").forEach(btn => btn.addEventListener("click", async () => {
        if (!confirm("要把這張券的次數加回去嗎？（用於按錯）")) return;
        await act(btn, "undo_privilege", { page_id: btn.dataset.id },
          r => `↩️ 已還原：座號 ${r.seat}「${r.item}」剩 ${r.remaining} 次`);
        loadPrivs();
      }));
      box.querySelectorAll(".pv-void").forEach(btn => btn.addEventListener("click", async () => {
        const reason = prompt("作廢原因（會記在使用紀錄，例：學期末結清、條件未達成）：", "");
        if (reason === null) return;
        await act(btn, "void_privilege", { page_id: btn.dataset.id, reason },
          r => `🚫 已作廢：座號 ${r.seat}「${r.item}」${r.voided} 次（不退幣）`);
        loadPrivs();
      }));
      // 退費：券收回＋幣退回帳本＋庫存加回。動錢，所以先讓老師看到金額再確認一次。
      box.querySelectorAll(".pv-refund").forEach(btn => btn.addEventListener("click", async () => {
        const { price, seat, item } = btn.dataset;
        if (!confirm(`要退 ${price} 幣給座號 ${seat} 嗎？\n「${item}」這張券會收回，庫存加回 1。`)) return;
        const reason = prompt("退費原因（會記在帳本事由與使用紀錄）：", "老師退費");
        if (reason === null) return;
        await act(btn, "refund_privilege", { page_id: btn.dataset.id, reason },
          r => `💰 已退費：座號 ${r.seat}「${r.item}」退回 ${r.refunded} 幣${r.msg || ""}\n記得按「立即更新班網」讓存摺更新。`);
        loadPrivs();
      }));
    };

    const loadPrivs = async () => {
      privBox().innerHTML = '<p class="empty-hint">載入中…</p>';
      const view = privView;
      const res = await api("list_privileges", view === "holding" ? { view: "holding" } : { view: "history", limit: 50 })
        .catch(() => ({ ok: false }));
      if (!res.ok) { privBox().innerHTML = `<p class="empty-hint">載入失敗：${App.esc(res.error || "連線問題")}</p>`; return; }
      privItems = res.items;
      if (view === "holding") { setBadge("priv-badge", privItems.length ? `持有中 ${privItems.length} 張` : ""); TeacherHome.setPriv(privItems.length); }
      renderPrivs();
    };
    const pvHolding = document.getElementById("pv-tab-holding");
    const pvHistory = document.getElementById("pv-tab-history");
    const setPrivView = view => {
      privView = view; privAll = false;
      pvHolding.classList.toggle("on", view === "holding");
      pvHistory.classList.toggle("on", view === "history");
      loadPrivs();
    };
    pvHolding.addEventListener("click", () => setPrivView("holding"));
    pvHistory.addEventListener("click", () => setPrivView("history"));
    document.getElementById("pv-filter").addEventListener("input", renderPrivs);
    document.getElementById("pv-refresh").addEventListener("click", loadPrivs);
    loadPrivs();

    // 🧪 提案審核：待審核（計畫審核中／成果審核中）＋本學年全部
    const PP_REVIEW = ["計畫審核中", "成果審核中"];
    const PP_COLOR = { "草稿": "#868e96", "計畫審核中": "#F0932B", "計畫需修改": "#E67E22", "計畫不通過": "#8395A7",
      "試行中": "#54A0FF", "成果審核中": "#9B59B6", "延長試行": "#FF6B81", "成果通過": "#10AC84", "成果未通過": "#8395A7" };
    const PP_PLAN = ["類型", "問題", "點子", "好處", "困難與解決", "成功標準", "需要協助"];
    const PP_RESULT = ["實際做法", "試行前", "試行後", "達成", "同學回饋", "反思", "命名候選"];
    let ppView = "review";
    let ppItems = [];
    let ppXp = { plan: 10, result: 20 };
    const ppRows = (obj, keys) => keys.filter(k => obj[k]).map(k =>
      `<p style="margin:4px 0;white-space:pre-line"><strong>${App.esc(k)}：</strong>${App.esc(obj[k])}</p>`).join("");
    const renderProposals = () => {
      const box = document.getElementById("proposal-list");
      const items = (ppView === "review" ? ppItems.filter(p => PP_REVIEW.includes(p.status)) : [...ppItems])
        .sort((a, b) => (PP_REVIEW.includes(b.status) - PP_REVIEW.includes(a.status)) || (a.seat - b.seat));
      if (!items.length) {
        box.innerHTML = `<p class="empty-hint">${ppView === "review" ? "目前沒有等你審核的提案 🎉" : "本學年還沒有任何提案"}</p>`;
        return;
      }
      box.innerHTML = items.map(p => {
        const pl = p.plan, rs = p.result;
        const stage = p.status === "計畫審核中" ? "plan" : p.status === "成果審核中" ? "result" : "";
        const hasResult = PP_RESULT.some(k => rs[k]);
        return `
        <details class="pp-review tz-fold${stage ? " hot" : ""}" style="--pc:${PP_COLOR[p.status] || "#8395A7"}">
          <summary>
            <span class="who">${pad2(p.seat)} 號</span>
            <span class="what"><span class="tz-badge" style="background:var(--pc);color:#fff">${App.esc(p.status)}</span> ${App.esc(pl["提案名稱"] || "（未命名）")}
              <small>${p.submitted ? `送出 ${App.fmtDateShort(p.submitted.slice(0, 10))}` : `建立 ${App.fmtDateShort(p.created.slice(0, 10))}`}${
                p.xp_plan ? "・計畫XP已發" : ""}${p.xp_result ? "・成果XP已發" : ""}${p.naming ? "・🏷️ 命名權已頒" : ""}</small></span>
            <span class="tz-fold-hint" data-open="${stage ? "展開審核 ▸" : "展開 ▸"}"></span>
          </summary>
          <div class="pp-review-grid">
            <div><h4 style="margin:6px 0">📝 表一｜計畫書</h4>
              ${ppRows(pl, PP_PLAN)}
              ${pl["試行起"] ? `<p style="margin:4px 0"><strong>試行期間：</strong>${App.esc(pl["試行起"])} ～ ${App.esc(pl["試行迄"])}</p>` : ""}
              ${pl["記錄方式"].length ? `<p style="margin:4px 0"><strong>記錄方式：</strong>${pl["記錄方式"].map(App.esc).join("、")}</p>` : ""}
              <p style="margin:4px 0"><strong>護欄自檢：</strong>${pl["護欄自檢"].length}／5 ${pl["護欄自檢"].length === 5 ? "✅" : "⚠️"}</p>
              ${p.plan_comment ? `<p class="tz-meta" style="white-space:pre-line">👩‍🏫 計畫意見：${App.esc(p.plan_comment)}</p>` : ""}
            </div>
            ${hasResult ? `<div><h4 style="margin:6px 0">📊 表二｜成果回報</h4>
              ${ppRows(rs, PP_RESULT)}
              ${p.result_comment ? `<p class="tz-meta" style="white-space:pre-line">👩‍🏫 成果回饋：${App.esc(p.result_comment)}</p>` : ""}
            </div>` : ""}
          </div>
          ${stage ? `
          <textarea class="pp-comment-input" rows="2" maxlength="800" placeholder="${stage === "plan" ? "理由／建議（修改、不通過必填；通過可不填）" : "理由／回饋（延長、未通過必填；通過可不填）"}"></textarea>
          <div class="pp-decide-row">
            ${(stage === "plan"
              ? [["通過", `✅ 通過（+${ppXp.plan}）`, "tz-ok"], ["修改", "✏️ 修改後再交", "tz-ghost"], ["不通過", "不通過", "tz-danger"]]
              : [["通過", `🏷️ 通過（+${ppXp.result}＋命名權）`, "tz-ok"], ["延長", "⏳ 延長試行", "tz-ghost"], ["未通過", "未通過", "tz-danger"]]
            ).map(([d, label, cls]) => `<button type="button" class="tz-btn ${cls} tz-sm pp-decide" data-id="${App.esc(p.id)}" data-stage="${stage}" data-decision="${d}"
                data-seat="${p.seat}" data-name="${App.esc(pl["提案名稱"] || "未命名")}" data-paid="${stage === "plan" ? p.xp_plan : p.xp_result}">${label}</button>`).join("")}
          </div>` : ""}
        </details>`;
      }).join("");

      box.querySelectorAll(".pp-decide").forEach(btn => btn.addEventListener("click", async () => {
        const { id, stage, decision, seat, name, paid } = btn.dataset;
        const comment = btn.closest(".pp-review").querySelector(".pp-comment-input").value.trim();
        if (decision !== "通過" && !comment) { alert(`「${decision}」要寫理由，學生才知道下一步怎麼做。`); return; }
        const amount = stage === "plan" ? ppXp.plan : ppXp.result;
        const next = stage === "plan"
          ? { "通過": "試行中", "修改": "計畫需修改", "不通過": "計畫不通過" }[decision]
          : { "通過": "成果通過", "延長": "延長試行", "未通過": "成果未通過" }[decision];
        const gain = decision !== "通過" ? "不發 XP。"
          : paid === "true" ? "（這件之前已發過，不會重複發）"
          : `會發：帳本獎勵金 +${amount}（＝貢獻 XP +${amount}、崑山幣 +${amount}）${stage === "result" ? "，並頒 🏷️ 命名權券" : ""}。`;
        if (!confirm(`座號 ${seat}「${name}」→ ${decision}\n狀態改為「${next}」。\n${gain}`)) return;
        btn.closest("div").querySelectorAll("button").forEach(b => { b.disabled = true; });
        btn.textContent = "⏳ 處理中…";
        const res = await api(stage === "plan" ? "proposal_review_plan" : "proposal_review_result",
          { page_id: id, decision, comment }).catch(() => ({ ok: false, error: "連線失敗" }));
        if (res.ok) alert(`✅ 座號 ${res.seat} 已改為「${res.status}」${res.xp ? `，帳本 +${res.xp}` : ""}${res.naming ? "，🏷️ 命名權券已發" : ""}${res.note || ""}`
          + (res.warn ? `\n${res.warn}` : "") + (res.xp ? "\n記得按「立即更新班網」讓存摺更新。" : ""));
        else alert(`❌ ${res.error || "審核失敗"}`);
        loadProposals();
        if (res.naming) loadPrivs();
      }));
    };
    const loadProposals = async () => {
      const box = document.getElementById("proposal-list");
      box.innerHTML = '<p class="empty-hint">載入中…</p>';
      const res = await api("proposal_list").catch(() => ({ ok: false }));
      if (!res.ok) {
        box.innerHTML = `<p class="empty-hint">載入失敗：${App.esc(res.error || "連線問題（代理可能還沒升級到 v2.4）")}</p>`;
        setCount("proposal", null); setBadge("proposal-badge", ""); TeacherHome.setData("proposal", "err");
        return;
      }
      ppItems = res.items;
      ppXp = { plan: res.xp_plan || 10, result: res.xp_result || 20 };
      const review = ppItems.filter(p => PP_REVIEW.includes(p.status)), n = review.length;
      TeacherHome.setData("proposal", review.map(p => ({ kind: "proposal", who: `${pad2(p.seat)} 號`, title: p.plan?.["提案名稱"] || "創造提案", sub: p.status })));
      setCount("proposal", n); setBadge("proposal-badge", n ? `待審 ${n}` : "");
      renderProposals();
    };
    const ppTabReview = document.getElementById("pp-tab-review");
    const ppTabAll = document.getElementById("pp-tab-all");
    const setPpView = view => {
      ppView = view;
      ppTabReview.classList.toggle("on", view === "review");
      ppTabAll.classList.toggle("on", view === "all");
      renderProposals();
    };
    ppTabReview.addEventListener("click", () => setPpView("review"));
    ppTabAll.addEventListener("click", () => setPpView("all"));
    document.getElementById("pp-refresh").addEventListener("click", loadProposals);
    loadProposals();

    // 一鍵更新班網（POST 版）
    document.getElementById("site-update").addEventListener("click", async () => {
      const msg = document.getElementById("site-update-msg");
      msg.textContent = "⏳ 觸發中…";
      const res = await api("trigger_sync").catch(() => ({ ok: false, error: "連線失敗" }));
      msg.textContent = res.ok
        ? "✅ 已觸發更新，約 2～3 分鐘後重新整理頁面即可看到新內容。"
        : `❌ ${res.error || "更新失敗"}`;
    });

    document.getElementById("logout").addEventListener("click", e => {
      e.preventDefault();
      if (window.CounselTeacher) {
        if (window.CounselTeacher.unsaved() && !confirm("輔導紀錄還有未儲存的內容，登出會清掉。要登出嗎？")) return;
        window.CounselTeacher.clear();
      }
      sessionStorage.removeItem("teacherPw");
      history.replaceState(null, "", location.pathname);
      renderLogin("已登出");
    });
  };

  // 已有口令 → 直接進面板；否則要求輸入
  if (sessionStorage.getItem("teacherPw")) renderPanel();
  else renderLogin();
})();
