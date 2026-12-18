(async () => {
  const config = await App.init("weekly");
  const data = await App.fetchJSON("data/weekly.json").catch(() => []);

  // 固定版型海報：設計稿 1280×720（16:9），一律等比縮放，不因視窗寬度重排。
  const STAGE_W = 1280, PHOTO_SLOTS = 4;

  const subjects = [
    ["chinese", "📖", "國語", "var(--pink)"],
    ["math", "🔢", "數學", "var(--sky)"],
    ["social", "🌏", "社會", "var(--mint)"],
    ["other", "⭐", "其他", "var(--orange)"],
  ];

  // 空欄位也照樣佔位，版面才不會因為某週少填而位移
  const body = s => {
    const items = App.lines(s);
    if (!items.length) return `<p class="wk-empty">本週無</p>`;
    return items.length > 1
      ? `<ul>${items.map(t => `<li>${App.esc(t)}</li>`).join("")}</ul>`
      : `<p>${App.esc(items[0])}</p>`;
  };

  const learning = w => `
    <div class="wk-box wk-learning" style="--c:var(--pink)">
      <span class="wk-title">📚 本週學習重點</span>
      <div class="wk-fit wk-subjects">
        ${subjects.map(([k, icon, label, color]) => `
          <div class="wk-subject">
            <span class="wk-subj-name" style="color:${color}"><span class="wk-subj-icon">${icon}</span>${label}</span>
            <div class="wk-subj-text">${App.esc((w.learning || {})[k] || "—")}</div>
          </div>`).join("")}
      </div>
    </div>`;

  const box = (title, emoji, color, content) => `
    <div class="wk-box" style="--c:${color}">
      <span class="wk-title">${emoji} ${title}</span>
      <div class="wk-fit wk-body">${body(content)}</div>
    </div>`;

  // 下週重要行事：行首「M/D（週）」轉成日期標籤，長文字懸掛縮排不擠壓標籤
  const events = w => {
    const items = App.lines(w.reminders);
    return `
      <div class="wk-box" style="--c:var(--sky)">
        <span class="wk-title">📅 下週重要行事</span>
        <div class="wk-fit">
          ${items.length ? `<ul class="wk-events">
            ${items.map(t => {
              const m = t.match(/^(\d{1,2}\/\d{1,2})\s*[（(]?([一二三四五六日])?[）)]?\s*(.*)$/);
              return m && m[3]
                ? `<li><span class="wk-date">${App.esc(m[1])}${m[2] ? `（${m[2]}）` : ""}</span><span class="wk-ev-text">${App.esc(m[3])}</span></li>`
                : `<li><span class="wk-ev-text">${App.esc(t)}</span></li>`;
            }).join("")}
          </ul>` : `<p class="wk-empty">本週無</p>`}
        </div>
      </div>`;
  };

  // 本週剪影：固定 2×2 四格，不足補留白格，照片再多也只取前 4 張
  const photos = w => {
    const list = (w.images || []).slice(0, PHOTO_SLOTS);
    return `
      <div class="wk-box wk-photos" style="--c:var(--purple)">
        <span class="wk-title">📸 本週剪影</span>
        <div class="wk-photo-grid">
          ${Array.from({ length: PHOTO_SLOTS }, (_, i) => list[i]
            ? `<div class="wk-slot"><img src="${App.esc(list[i])}" alt="週報照片" loading="lazy" /></div>`
            : `<div class="wk-slot wk-slot-empty"></div>`).join("")}
        </div>
      </div>`;
  };

  // 優良短文：第一段為本週練習；之後每段三行（同學 N／短文／老師回饋），段間空一行
  // 一週可放多組練習：以「作業時間」開頭的段落視為新一組題目（第一段不論開頭都算題目，相容舊資料）
  const essayBlocks = w => String(w.essays || "").split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
  const essayGroups = w => {
    const groups = [];
    essayBlocks(w).forEach(b => {
      if (!groups.length || b.startsWith("作業時間")) groups.push({ task: b, items: [] });
      else groups[groups.length - 1].items.push(b);
    });
    return groups;
  };
  const essays = w => {
    const groups = essayGroups(w);
    if (!groups.length) return "";
    const total = groups.reduce((n, g) => n + g.items.length, 0);
    return `
      <div class="wk-box wk-essays-box" style="--c:var(--orange)">
        <span class="wk-title">📝 班級優良短文（${total} 篇）</span>
        ${groups.map(g => `
        <div class="wk-essay-group">
        <p class="wk-essay-task">${App.esc(g.task)}</p>
        ${g.items.length ? `<details class="wk-essay-fold">
        <summary>點開閱讀 ${g.items.length} 篇作品</summary>
        <div class="wk-essay-list">
          ${g.items.map(b => {
            const [name, text, comment] = b.split("\n");
            return `
              <article class="wk-essay">
                <h4>${App.esc(name)}</h4>
                <p class="wk-essay-text">${App.esc(text || "")}</p>
                ${comment ? `<p class="wk-essay-comment"><b>老師回饋：</b>${App.esc(comment)}</p>` : ""}
              </article>`;
          }).join("")}
        </div>
        </details>` : ""}
        </div>`).join("")}
      </div>`;
  };

  const poster = (w, i) => `
    <section class="wk-stage" id="w${i}">
      <div class="wk-poster${essayBlocks(w).length ? " wk-merged" : ""}">
        <header class="wk-head">
          <div>
            <h3 class="wk-brand">📰 班級週報</h3>
            <span class="wk-ribbon">${App.esc(w.week)}</span>
            <p class="wk-range">${App.esc(w.range || "")}</p>
          </div>
          <span class="wk-class">班級：<strong>${App.esc(config.className)}</strong></span>
        </header>
        <div class="wk-grid">
          <div class="wk-col wk-col-a">${learning(w)}</div>
          <div class="wk-col wk-col-b">
            ${box("班級活動", "🎉", "var(--mint)", w.activities)}
            ${box("學生亮點", "🌟", "var(--yellow)", w.highlights)}
            ${box("家長配合事項", "💗", "var(--pink)", w.parents)}
          </div>
          <div class="wk-col wk-col-c">
            ${events(w)}
            ${photos(w)}
          </div>
        </div>
        ${essays(w)}
      </div>
    </section>`;

  // 歷週索引（方案 A，老師 2026-12-18）：依月份分列的週次小方格，大字週次＋小字日期
  // 週次解析不出來就照原週次全名顯示，不吃掉任何一週
  const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const cnNum = s => {
    if (/^\d+$/.test(s)) return +s;
    const m = s.match(/^([一二三四五六七八九])?十([一二三四五六七八九])?$/);
    if (m) return (m[1] ? CN[m[1]] : 1) * 10 + (m[2] ? CN[m[2]] : 0);
    return CN[s] || 0;
  };
  const shortLabel = w => {
    const t = w.week || "";
    const n = (t.match(/第([0-9一二三四五六七八九十]+)週/) || [])[1];
    const r = t.match(/[(（](\d+)\/(\d+)-(\d+)\/(\d+)[)）]/);
    if (!n || !r || !cnNum(n)) return { month: "", n: "", short: t, full: "" };
    return { month: r[1], n: cnNum(n), short: `第${cnNum(n)}週`, full: `${r[1]}/${r[2]}-${r[3]}/${r[4]}` };
  };
  const rangeShort = full => {
    const m = full.match(/^(\d+)\/(\d+)-(\d+)\/(\d+)$/);
    return !m ? full : m[1] === m[3] ? `${m[1]}/${m[2]}-${m[4]}` : full;
  };
  const indexHtml = () => {
    const groups = [];
    data.map((w, i) => ({ i, w, ...shortLabel(w) })).forEach(it => {
      let g = groups[groups.length - 1];
      if (!g || g.month !== it.month) groups.push(g = { month: it.month, items: [] });
      g.items.push(it);
    });
    const tile = it => `<a class="wk-tile${it.i === 0 ? " wk-tile-latest" : ""}" href="#w${it.i}" data-wi="${it.i}" title="${App.esc(it.w.week)}">`
      + (it.n ? `<b>${it.n}</b><small>${App.esc(rangeShort(it.full))}</small>` : `<b class="wk-tile-wide">${App.esc(it.short)}</b>`)
      + (it.i === 0 ? `<i>最新</i>` : "") + `</a>`;
    return `<p class="wk-index-title">歷週索引<span>點週次切換・紫色＝正在看的那一期</span></p>`
      + groups.map(g => `<div class="wk-month-row"><span class="m">${g.month ? `${g.month}月` : ""}</span><div class="wk-tiles">${g.items.map(tile).join("")}</div></div>`).join("");
  };

  document.getElementById("main").innerHTML = `
    <h2 class="page-title"><span class="dot"></span>📰 班級週報</h2>
    ${data.length ? `
    <div class="card weekly-nav" style="border-top-color:var(--purple)">
      ${indexHtml()}
    </div>
    <div class="weekly-main" id="weekly-main"></div>
    ` : '<p class="empty-hint">第一期週報即將出刊，敬請期待！</p>'}`;

  // 等比縮放：畫布固定 1280×720，依容器寬度縮放，版面永遠一致
  // 719px 以下改走 CSS 堆疊可讀版（海報縮到手機寬會變成 5px 字，無法閱讀）
  const isStacked = () => matchMedia("(max-width: 719px)").matches;

  const fitStages = () => {
    let changed = false;
    document.querySelectorAll(".wk-stage").forEach(stage => {
      if (isStacked()) {
        if (stage.dataset.scale) {
          delete stage.dataset.scale;
          stage.style.removeProperty("--wk-scale");
          stage.style.removeProperty("height");
          changed = true;
        }
        return;
      }
      const scale = stage.clientWidth / STAGE_W;
      // 有優良短文的海報較長，高度取實際內容；無短文時即 720
      const height = stage.querySelector(".wk-poster").offsetHeight * scale;
      // 只在值真的變了才寫入，否則 ResizeObserver 會被自己改的高度重複觸發
      if (Math.abs(scale - parseFloat(stage.dataset.scale || 0)) < 0.001
        && Math.abs(height - parseFloat(stage.style.height || 0)) < 0.5) return;
      stage.dataset.scale = scale;
      stage.style.setProperty("--wk-scale", scale);
      stage.style.height = `${height}px`;
      changed = true;
    });
    return changed;
  };

  // 文字自動縮到不溢出：逐級降字級，保證固定版型內不爆框
  const fitText = () => {
    document.querySelectorAll(".wk-fit").forEach(el => {
      el.style.fontSize = "";
      if (isStacked()) return;   // 堆疊版箱高隨內容長，不需要縮字
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollHeight > el.clientHeight + 1 && size > 11) {
        size -= 0.5;
        el.style.fontSize = `${size}px`;
      }
    });
  };

  const relayout = () => { fitStages(); fitText(); };

  // 一次只顯示一期（老師 2026-12-18）：網址 #wN 決定顯示哪一期，預設最新一期 w0；
  // 每次切換都重畫海報，所以尺寸監看、圖片載入、作品摺疊的事件要跟著重新綁定
  const mainEl = document.getElementById("weekly-main");
  const obs = window.ResizeObserver ? new ResizeObserver(relayout) : null;
  const current = () => {
    const m = location.hash.match(/^#w(\d+)$/);
    const i = m ? +m[1] : 0;
    return i < data.length ? i : 0;
  };
  const pager = i => {
    const lbl = j => App.esc(shortLabel(data[j]).short);
    const prev = i < data.length - 1 ? `<a class="wk-pager-prev" href="#w${i + 1}">‹ 上一期｜${lbl(i + 1)}</a>` : "<span></span>";
    const next = i > 0 ? `<a class="wk-pager-next" href="#w${i - 1}">${i === 1 ? "最新一期" : "下一期"}｜${lbl(i - 1)} ›</a>` : "<span></span>";
    return `<nav class="wk-pager">${prev}${next}</nav>`;
  };
  const show = scroll => {
    if (!mainEl) return;
    const i = current();
    mainEl.innerHTML = poster(data[i], i) + (data.length > 1 ? pager(i) : "");
    document.querySelectorAll(".weekly-nav [data-wi]").forEach(a => a.classList.toggle("is-active", +a.dataset.wi === i));
    relayout();
    if (obs) {
      obs.disconnect();
      mainEl.querySelectorAll(".wk-stage, .wk-poster").forEach(el => obs.observe(el));
    }
    mainEl.querySelectorAll(".wk-photos img").forEach(img => img.addEventListener("load", relayout));
    // 摺疊作品展開／收合會改變海報高度；Safari 展開後高度較晚定案，點擊後再補算數次
    mainEl.querySelectorAll(".wk-essay-fold").forEach(d => {
      d.addEventListener("toggle", relayout);
      d.querySelector("summary").addEventListener("click", () => {
        [0, 100, 400, 1000].forEach(ms => setTimeout(relayout, ms));
      });
    });
    if (scroll) mainEl.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  show(/^#w\d+$/.test(location.hash));
  addEventListener("hashchange", () => show(true));
  addEventListener("resize", relayout);
  // 海報版 ↔ 堆疊版切換的明確觸發點（只靠 resize 事件在某些情況不會補算）
  matchMedia("(max-width: 719px)").addEventListener("change", relayout);
  if (document.fonts?.ready) document.fonts.ready.then(relayout);

  document.getElementById("main").addEventListener("click", e => {
    if (e.target.tagName !== "IMG") return;
    const box = document.createElement("div");
    box.className = "lightbox";
    box.innerHTML = `<button class="close" aria-label="關閉">×</button><img src="${e.target.src}" alt="" />`;
    box.onclick = () => box.remove();
    document.body.appendChild(box);
  });
})();
