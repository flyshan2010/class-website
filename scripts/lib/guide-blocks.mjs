/** guide-blocks.mjs — 學生說明網頁的版型小工具：每一種版型只有一種寫法（內容在 ../guide-content.mjs） */
export const buttons = new Set();   // 說明裡提到的按鈕字樣，build-guide.mjs 拿去和網站原始碼核對

// **重點**、[按鈕]、[[紅色大按鈕]]
export const rich = s => String(s)
  .replace(/\*\*(.+?)\*\*/g, '<b class="gq-hl">$1</b>')
  .replace(/\[\[(.+?)\]\]/g, (_, t) => (buttons.add(t), `<span class="gq-k gq-red">${t}</span>`))
  .replace(/\[(.+?)\]/g, (_, t) => (buttons.add(t), `<span class="gq-k">${t}</span>`));

export const steps = (...a) => `<ol class="gq-steps">${a.map(x => `<li><span>${rich(x)}</span></li>`).join("")}</ol>`;
export const say = s => `<p class="gq-say">${rich(s)}</p>`;
export const tip = (s, e = "💡") => `<p class="gq-tip"><i>${e}</i><span>${rich(s)}</span></p>`;
export const stop = s => `<p class="gq-tip gq-stop"><i>✋</i><span>${rich(s)}</span></p>`;
export const rows = (...a) => `<ul class="gq-rows">${a.map(([l, t]) => `<li><span class="gq-lead">${l}</span><span>${rich(t)}</span></li>`).join("")}</ul>`;
export const more = (t, ...a) => `<details class="gq-more"><summary>${t}</summary>${a.map(x => `<p>${rich(x)}</p>`).join("")}</details>`;
export const go = (t, u) => `<p class="gq-go"><a href="${u}" target="_blank" rel="noopener">${t}</a></p>`;
// marks：[[號碼, 左邊%, 上面%], …]
export const pic = (src, alt, cap, marks = []) => `<figure class="gq-pic"><div><img src="${src}" alt="${alt}" loading="lazy" width="4" height="3">${
  marks.map(([n, x, y]) => `<em style="left:${x}%;top:${y}%">${n}</em>`).join("")}</div><figcaption>${cap}</figcaption></figure>`;
// 燈：g 金燈、s 銀燈、x 沒亮
export const lamps = s => `<span class="gq-lamps" aria-hidden="true">${[...s].map(c => `<i class="gq-${{ g: "gold", s: "silver", x: "off" }[c]}"></i>`).join("")}</span>`;
