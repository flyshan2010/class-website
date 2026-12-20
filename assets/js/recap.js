/* 學期回顧：自動彙整已發布週報＋相簿＋全班聚合資料，變成班級成果展
   版面（2026-12-20 改版）：總覽＋快速跳轉 → 亮點牆（分類）→ 每週足跡（依月份收合）→ 活動剪影 → SEL 雷達 → 班級經濟（長條圖） */
(async () => {
  const c = await App.init("recap");
  const [weekly, gallery, extra] = await Promise.all([
    App.fetchJSON("data/weekly.json").catch(() => []),
    App.fetchJSON("data/gallery.json").catch(() => []),
    App.fetchJSON("data/recap-extra.json").catch(() => null),
  ]);
  const main = document.getElementById("main");
  const esc = s => App.esc(s);
  const ecoWeeks = extra?.economy?.weeks || [];
  const selWeeks = extra?.sel?.weeks || [];

  if (!weekly.length && !gallery.length && !ecoWeeks.length && !selWeeks.length) {
    main.innerHTML = `
      <h2 class="page-title"><span class="dot"></span>🎓 學期回顧</h2>
      <p class="empty-hint">學期回顧會隨著週報與相簿的累積自動長出來，開學後再來看看！</p>`;
    return;
  }

  // 「四上第十六週(…)」→ 16；認不出回空字串
  const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  const weekNo = w => {
    const m = String(w || "").match(/第([一二三四五六七八九十]+)週/);
    if (!m) return "";
    const s = m[1];
    if (s.length === 1) return CN[s];
    if (s[0] === "十") return 10 + (CN[s[1]] || 0);
    return CN[s[0]] * 10 + (s[2] ? CN[s[2]] : 0);
  };
  const shortRange = r => String(r || "").replace(/\d{4}\//g, "").replace(/\s*～\s*/, "–");

  // ── 統計 ──
  const photoCount = gallery.reduce((n, a) => n + (a.photos || []).length, 0);
  const allActivities = weekly.flatMap(w => App.lines(w.activities));

  // ── 亮點拆句＋分類（換行、全形分號拆開；依序比對，先中先贏）──
  const CATS = [
    { key: "honor", emo: "🏆", name: "榮譽時刻", c: "#C98A00", soft: "#fff6d6", re: /市賽|比賽|第一名|亞軍|季軍|冠軍|盃|得獎|獲獎/ },
    { key: "speak", emo: "🙋", name: "勇於發表", c: "#2E86DE", soft: "#eef5ff", re: /舉手|發表|回答/ },
    { key: "help", emo: "🤝", name: "熱心助人", c: "#E84E6A", soft: "#fff0f2", re: /幫忙|協助|支援|關心|安慰|陪|互助|遞水|貼心/ },
    { key: "duty", emo: "📚", name: "認真負責", c: "#10A37F", soft: "#e9faf5", re: /./ },
  ];
  const DUTY = CATS[3];
  const stars = [];
  weekly.forEach(w => {
    const no = weekNo(w.week);
    String(w.highlights || "").split(/\n|；/).map(s => s.trim().replace(/^也/, "")).filter(Boolean).forEach(text => {
      // 「遵守規則」類先歸認真負責，免得含「發表」字樣被分去勇於發表
      const cat = /遵守|規則/.test(text) ? DUTY : CATS.find(k => k.re.test(text));
      stars.push({ text, no, cat: cat.key });
    });
  });

  const stats = [
    { n: weekly.length, label: "週報", emoji: "📰", to: "rc-weeks" },
    { n: allActivities.length, label: "班級活動", emoji: "🎉", to: "rc-weeks" },
    { n: gallery.length, label: "活動相簿", emoji: "🖼️", to: "rc-gallery" },
    { n: photoCount, label: "照片", emoji: "📷", to: "rc-gallery" },
    { n: stars.length, label: "學生亮點", emoji: "🌟", to: "rc-stars" },
  ].filter(s => s.n > 0);

  // ══ ① 亮點牆 ══
  const starCats = CATS.filter(k => stars.some(s => s.cat === k.key));
  const PREVIEW = 6;
  const starSection = stars.length ? `
    <section class="card" id="rc-stars" style="--accent:${c.moduleColors.weekly}">
      <h2>🌟 亮點牆</h2>
      <p class="meta">週報裡記錄過的每一顆星星：${new Set(stars.map(s => s.no)).size} 週、共 ${stars.length} 顆。點分類卡可以只看那一類。</p>
      <div class="rc-tabs">
        ${starCats.map(k => {
          const list = stars.filter(s => s.cat === k.key);
          return `<button type="button" class="rc-tab" data-k="${k.key}" style="--c:${k.c};--soft:${k.soft}">
            <span class="top"><span class="emo">${k.emo}</span><span class="num">${list.length}</span></span>
            <span class="name">${k.name}</span>
            <span class="sub">出現在 ${new Set(list.map(s => s.no)).size} 週</span>
          </button>`;
        }).join("")}
      </div>
      <div id="rc-star-body"></div>
    </section>` : "";

  const renderStars = current => {
    const body = document.getElementById("rc-star-body");
    if (!body) return;
    const cats = current ? starCats.filter(k => k.key === current) : starCats;
    body.innerHTML = cats.map(k => {
      const list = stars.filter(s => s.cat === k.key);
      if (k.key === "honor") {
        return list.map(s => `<div class="rc-honor"><span class="trophy">🏆</span><div><span class="meta">第${s.no}週</span><p>${esc(s.text)}</p></div></div>`).join("");
      }
      const fold = !current && list.length > PREVIEW;
      return `<div class="rc-star-sec" style="--c:${k.c};--soft:${k.soft}">
        <div class="rc-star-head"><span>${k.emo}</span><h3>${k.name}</h3><span class="cnt">${list.length}</span></div>
        <div class="rc-star-grid">${list.map((s, n) => `<div class="rc-star${fold && n >= PREVIEW ? " hide" : ""}"><span class="wk">第${s.no}週</span>${esc(s.text)}</div>`).join("")}</div>
        ${fold ? `<button type="button" class="rc-more">看全部 ${list.length} 則 ▾</button>` : ""}
      </div>`;
    }).join("");
    document.querySelectorAll(".rc-tab").forEach(b => b.classList.toggle("on", b.dataset.k === current));
  };

  // ══ ② 每週足跡（舊→新，依月份分組；最新月份預設展開）══
  const timeline = [...weekly].reverse();
  const monthOf = w => {
    // 以週五（區間結尾）的月份歸組，跨月週（8/31–9/4）算在九月
    const all = [...String(w.range || "").matchAll(/\d{4}\/(\d{1,2})\//g)];
    return all.length ? Number(all[all.length - 1][1]) : 0;
  };
  const MONTH = ["", "一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"];
  const months = [];
  timeline.forEach(w => {
    const m = monthOf(w);
    let g = months.find(x => x.m === m);
    if (!g) months.push(g = { m, weeks: [] });
    g.weeks.push(w);
  });
  const weekCard = w => {
    const acts = App.lines(w.activities);
    const imgs = w.images || [];
    return `<div class="rc-week">
      <div class="rc-week-head"><span class="rc-wk">第${weekNo(w.week) || "?"}週</span><span class="meta">${esc(shortRange(w.range))}</span></div>
      ${acts.length ? `<ul class="rc-acts">${acts.map(a => `<li>${esc(a)}</li>`).join("")}</ul>` : `<p class="meta">本週照常上課</p>`}
      ${imgs.length ? `<div class="photo-grid rc-photos">${imgs.map(src => `<img src="${esc(src)}" alt="週報照片" loading="lazy" />`).join("")}</div>` : ""}
    </div>`;
  };
  const weeksSection = timeline.length ? `
    <section class="card" id="rc-weeks" style="--accent:${c.moduleColors.calendar}">
      <h2>🚶 每週足跡</h2>
      <p class="meta">依月份整理每週的班級活動，點月份可以展開或收起。</p>
      ${months.map((g, i) => {
        const actN = g.weeks.reduce((n, w) => n + App.lines(w.activities).length, 0);
        return `<details class="rc-month"${i === months.length - 1 ? " open" : ""}>
          <summary><strong>${MONTH[g.m] || "其他"}</strong><span class="meta">${g.weeks.length} 週・${actN} 場活動</span></summary>
          <div class="rc-week-grid">${g.weeks.map(weekCard).join("")}</div>
        </details>`;
      }).join("")}
    </section>` : "";

  // ══ ③ 活動剪影 ══
  const gallerySection = gallery.length ? `
    <section class="card" id="rc-gallery" style="--accent:${c.moduleColors.gallery}">
      <h2>🖼️ 活動剪影</h2>
      <p class="meta">共 ${gallery.length} 本相簿、${photoCount} 張照片，點封面到相簿看全部照片。</p>
      <div class="album-grid" style="margin-top:10px">
        ${gallery.map(a => `
          <a class="album-card" href="gallery.html">
            ${a.cover ? `<img class="cover" src="${esc(a.cover)}" alt="${esc(a.title)}" loading="lazy" />` : ""}
            <div class="info"><strong>${esc(a.title)}</strong><div class="meta">${App.fmtDate(a.date)}</div></div>
          </a>`).join("")}
      </div>
    </section>` : "";

  // ══ ④ 全班 SEL 成長雷達（去識別化：僅全班平均；同步端已限「該週發布數 ≥ minN」才輸出）══
  const SEL_DESC = {
    "自我覺察": "知道自己現在的心情和想法",
    "自我管理": "管好情緒、專心做該做的事",
    "社會覺察": "體會別人的感受與處境",
    "人際技巧": "好好溝通、願意合作",
    "負責任決策": "想清楚後果，做出好選擇",
  };
  const selSection = (() => {
    if (!selWeeks.length) return "";
    const abilities = extra.sel.abilities;
    const last = selWeeks[selWeeks.length - 1];
    // 虛線＝基準線（本學年前 3 週平均，下學期延續上學期）；舊資料沒有 baseline 時退回第一週
    const bl = extra.sel.baseline;
    const first = bl ? { avg: bl.avg, period: bl.label } : selWeeks[0];
    const same = selWeeks.length < 2;
    const cx = 130, cy = 118, r = 78;
    const pt = (i, ratio) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / abilities.length;
      return [cx + r * ratio * Math.cos(a), cy + r * ratio * Math.sin(a)];
    };
    const ring = ratio => abilities.map((_, i) => pt(i, ratio).map(n => n.toFixed(1)).join(",")).join(" ");
    const poly = wk => abilities.map((a, i) => pt(i, Math.max(0, Math.min(5, wk.avg[a])) / 5).map(x => x.toFixed(1)).join(",")).join(" ");
    const labels = abilities.map((a, i) => {
      const [x, y] = pt(i, 1.28);
      return `<text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="middle" font-size="12" fill="#57606f">${esc(a)}</text>`;
    }).join("");
    const diff = a => {
      if (same) return "";
      const d = Math.round((last.avg[a] - first.avg[a]) * 10) / 10;
      if (d > 0) return `<span class="rc-d up">▲ ${d}</span>`;
      if (d < 0) return `<span class="rc-d down">▼ ${Math.abs(d)}</span>`;
      return `<span class="rc-d">持平</span>`;
    };
    return `
    <section class="card" id="rc-sel" style="--accent:#5F27CD">
      <h2>🧠 全班 SEL 成長雷達</h2>
      <p class="meta">SEL＝社會情緒學習，看的是孩子「認識自己、管好自己、和別人相處」的能力。分數是全班平均（滿分 5），不呈現個人。</p>
      <div class="rc-sel">
        <figure class="rc-radar">
          <svg viewBox="0 0 260 246" role="img" aria-label="全班 SEL 五能力平均雷達圖">
            ${[1, 0.8, 0.6, 0.4, 0.2].map(rt => `<polygon points="${ring(rt)}" fill="none" stroke="#e8e4d8" />`).join("")}
            ${abilities.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${pt(i, 1)[0].toFixed(1)}" y2="${pt(i, 1)[1].toFixed(1)}" stroke="#e8e4d8" />`).join("")}
            ${same ? "" : `<polygon points="${poly(first)}" fill="rgba(87,96,111,.12)" stroke="#8395a7" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round" />`}
            <polygon points="${poly(last)}" fill="rgba(95,39,205,.25)" stroke="#5F27CD" stroke-width="2.5" stroke-linejoin="round" />
            ${labels}
          </svg>
          <figcaption class="rc-legend">
            ${same ? `<span><i class="sw solid"></i>${esc(last.period)}（${last.n} 位）</span>` : `
            <span><i class="sw dash"></i>學期初：${esc(first.period)}</span>
            <span><i class="sw solid"></i>最新：${esc(last.period)}</span>`}
          </figcaption>
        </figure>
        <div class="rc-sel-list">
          ${abilities.map(a => `
            <div class="rc-sel-row">
              <div><strong>${esc(a)}</strong><div class="meta">${esc(SEL_DESC[a] || "")}</div></div>
              <div class="rc-sel-num">${same ? "" : `<span class="meta">${first.avg[a]} →</span> `}<strong>${last.avg[a]}</strong> ${diff(a)}</div>
            </div>`).join("")}
        </div>
      </div>
    </section>`;
  })();

  // ══ ⑤ 班級經濟：每週「賺到 vs 花掉」長條圖＋明細表 ══
  const EARN = "#2E86DE", SPEND = "#E67E22";
  const earnOf = w => (w.salary || 0) + (w.reward || 0) + (w.interest || 0);
  const ecoSection = (() => {
    if (!ecoWeeks.length) return "";
    const t = extra.economy.totals;
    const max = Math.max(...ecoWeeks.map(w => Math.max(earnOf(w), w.spend || 0)), 1);
    const step = [100, 200, 500, 1000, 2000, 5000].find(s => max / s <= 5) || 10000;
    const top = Math.ceil(max / step) * step;
    // 手機窄螢幕改用較窄的座標系，字才不會被縮到看不清
    const narrow = main.clientWidth < 560;
    const W = narrow ? 360 : 640, H = narrow ? 230 : 220, L = narrow ? 36 : 44, B = 26, T = 10, plotH = H - B - T, FS = narrow ? 12 : 11;
    const gw = (W - L - 4) / ecoWeeks.length, bw = Math.min(14, gw / 2 - 3);
    const y = v => T + plotH - (v / top) * plotH;
    const bar = (x, v, color) => {
      if (!v) return "";
      const h = Math.max(2, (v / top) * plotH), r = Math.min(4, h / 2), y0 = T + plotH;
      return `<path d="M${x},${y0} V${y0 - h + r} Q${x},${y0 - h} ${x + r},${y0 - h} H${x + bw - r} Q${x + bw},${y0 - h} ${x + bw},${y0 - h + r} V${y0} Z" fill="${color}" />`;
    };
    const grid = [];
    for (let v = 0; v <= top; v += step) {
      grid.push(`<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? "#f0ece2" : "#cfc9bb"}" />
        <text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="${FS}" fill="#57606f">${v}</text>`);
    }
    const groups = ecoWeeks.map((w, i) => {
      const x0 = L + 2 + i * gw, cxm = x0 + gw / 2;
      return `<g class="rc-eco-g" data-i="${i}">
        <rect x="${x0}" y="${T}" width="${gw}" height="${plotH + B}" fill="transparent" />
        ${bar(cxm - bw - 1, earnOf(w), EARN)}${bar(cxm + 1, w.spend || 0, SPEND)}
        <text x="${cxm}" y="${H - 8}" text-anchor="middle" font-size="${FS}" fill="#57606f">${w.week}</text>
      </g>`;
    }).join("");
    return `
    <section class="card" id="rc-eco" style="--accent:${c.moduleColors.bank || "#FECA57"}">
      <h2>💰 班級經濟</h2>
      <p class="meta">崑山幣是班上的練習貨幣：做好工作、表現好可以賺幣，在班級商店花幣。以下都是全班合計，沒有個人資料。</p>
      <div class="rc-kpis">
        <div class="rc-kpi"><span class="num">${t.supply}</span><span class="label">目前全班手上的幣</span></div>
        <div class="rc-kpi"><span class="num">${t.txCount}</span><span class="label">累計交易筆數</span></div>
        <div class="rc-kpi"><span class="num">${t.spend}</span><span class="label">全班在商店花掉的幣</span></div>
      </div>
      <div class="rc-legend">
        <span><i class="sw" style="background:${EARN}"></i>賺到（薪水＋獎勵＋利息）</span>
        <span><i class="sw" style="background:${SPEND}"></i>花掉（班級商店）</span>
      </div>
      <div class="rc-eco-chart">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="每週全班賺到與花掉的崑山幣長條圖">${grid.join("")}${groups}</svg>
        <div class="rc-tip" hidden></div>
      </div>
      <p class="meta" style="text-align:center">橫軸：第幾週</p>
      <details class="rc-eco-table">
        <summary>看每週明細</summary>
        <div class="rc-table-wrap"><table>
          <thead><tr><th>週次</th><th>💵 薪水</th><th>🌟 獎勵</th><th>⚠️ 扣款</th><th>🪙 利息</th><th>🛒 消費</th></tr></thead>
          <tbody>${ecoWeeks.map(w => `<tr><td>第${w.week}週</td><td>${w.salary || 0}</td><td>${w.reward || 0}</td><td>${w.penalty || 0}</td><td>${w.interest || 0}</td><td>${w.spend || 0}（${w.spendCount || 0} 筆）</td></tr>`).join("")}</tbody>
        </table></div>
      </details>
    </section>`;
  })();

  // ══ 組頁 ══
  const nav = [
    stars.length && ["rc-stars", "🌟 亮點牆"],
    timeline.length && ["rc-weeks", "🚶 每週足跡"],
    gallery.length && ["rc-gallery", "🖼️ 活動剪影"],
    selWeeks.length && ["rc-sel", "🧠 SEL 成長"],
    ecoWeeks.length && ["rc-eco", "💰 班級經濟"],
  ].filter(Boolean);

  main.innerHTML = `
    <h2 class="page-title"><span class="dot"></span>🎓 學期回顧</h2>
    <div class="card recap-hero" style="--accent:${c.moduleColors.recap || "#FF9F43"}">
      <h2>${esc(c.schoolYear)} ${esc(c.className)}的成長足跡</h2>
      <p class="meta" style="text-align:center">這一頁會隨著每週週報、相簿自動更新，點數字或下方按鈕可直接跳到該段。</p>
      <div class="recap-stats">
        ${stats.map(s => `
          <a class="recap-stat rc-jump" href="#${s.to}">
            <div class="emoji">${s.emoji}</div>
            <div class="num">${s.n}</div>
            <div class="label">${s.label}</div>
          </a>`).join("")}
      </div>
      <nav class="rc-nav" aria-label="學期回顧段落">${nav.map(([id, t]) => `<a href="#${id}">${t}</a>`).join("")}</nav>
    </div>
    ${starSection}
    ${weeksSection}
    ${gallerySection}
    ${selSection}
    ${ecoSection}`;

  // 亮點牆互動
  let current = null;
  renderStars(current);
  main.addEventListener("click", e => {
    const tab = e.target.closest(".rc-tab");
    if (tab) { current = current === tab.dataset.k ? null : tab.dataset.k; renderStars(current); return; }
    if (e.target.classList.contains("rc-more")) {
      e.target.closest(".rc-star-sec").querySelectorAll(".rc-star.hide").forEach(x => x.classList.remove("hide"));
      e.target.remove();
      return;
    }
    // 燈箱
    if (e.target.tagName === "IMG" && e.target.closest(".photo-grid")) {
      const box = document.createElement("div");
      box.className = "lightbox";
      box.innerHTML = `<button class="close" aria-label="關閉">×</button><img src="${e.target.src}" alt="" />`;
      box.onclick = () => box.remove();
      document.body.appendChild(box);
    }
  });

  // 經濟圖：滑過／點一週顯示數字
  const chart = main.querySelector(".rc-eco-chart");
  if (chart) {
    const tip = chart.querySelector(".rc-tip");
    const show = g => {
      const w = ecoWeeks[g.dataset.i];
      chart.querySelectorAll(".rc-eco-g").forEach(x => x.classList.toggle("dim", x !== g));
      tip.innerHTML = `<strong>第${w.week}週</strong><br><i class="sw" style="background:${EARN}"></i>賺到 ${earnOf(w)}<br><i class="sw" style="background:${SPEND}"></i>花掉 ${w.spend || 0}（${w.spendCount || 0} 筆）`;
      const cr = chart.getBoundingClientRect(), gr = g.getBoundingClientRect();
      tip.hidden = false;
      const left = Math.min(Math.max(gr.left - cr.left + gr.width / 2 - tip.offsetWidth / 2, 0), cr.width - tip.offsetWidth);
      tip.style.left = `${left}px`;
    };
    const hide = () => { tip.hidden = true; chart.querySelectorAll(".rc-eco-g").forEach(x => x.classList.remove("dim")); };
    chart.querySelectorAll(".rc-eco-g").forEach(g => {
      g.addEventListener("mouseenter", () => show(g));
      g.addEventListener("click", () => show(g));
    });
    chart.addEventListener("mouseleave", hide);
  }
})();
