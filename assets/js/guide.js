/* ❓ 怎麼用這個網站：首頁選主題 → 點題目看答案。網址 #主題 或 #主題-題目 可以直接連到那一題 */
(() => {
  const home = document.getElementById("home");
  const views = [home, ...document.querySelectorAll(".gq-view")];
  const top = el => el.scrollIntoView({ behavior: "instant", block: "start" });

  const show = first => {
    const t = document.getElementById(location.hash.slice(1));
    const v = t?.closest(".gq-view") || home;
    views.forEach(x => { x.hidden = x !== v; });
    if (t?.matches(".gq-q")) { t.open = true; top(t); }
    else if (!first || v !== home) top(v);       // 第一次打開首頁時，停在網站最上面
  };
  addEventListener("hashchange", () => show(false));

  // 點開一題時，把那一題帶到畫面最上面（同一個主題一次只開一題）
  document.querySelectorAll(".gq-q > summary").forEach(s => s.addEventListener("click", () => {
    const q = s.parentElement;
    if (!q.open) setTimeout(() => top(q), 30);
  }));

  // 頁首和選單載入後高度會變，載完再定位一次
  show(true);
  App.init("guide").then(() => show(true));
})();
