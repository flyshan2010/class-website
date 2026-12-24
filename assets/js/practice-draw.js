/* ✏️ 線上加強練習的畫圖題（老師 2026-12-23 定案範本 ClassOS_v3.5_藍圖/線上畫圖題_範本.html；由 practice.js 呼叫）：三角形（螢幕直尺＋三角板）、長條圖（刻度＋長條＋圖名）。
   批改規則（grade*）不碰畫面，Node 可直接測。單位：公分；畫面 1 公分＝U。 */
(function (root) {
'use strict';
var U = 40, W = 9.6, H = 7.2, OKL = .2, OKA = 3;            // 邊長差 0.2 公分以內、直角差 3 度以內算對
function d2(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
function r1(x) { return Math.round(x * 10) / 10; }
function ang(p, a, b) { var t = Math.acos(Math.max(-1, Math.min(1, ((a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1])) / (d2(p, a) * d2(p, b))))); return t * 180 / Math.PI; }

/* 題目文字 → 規格；認不得的畫圖題回傳 null（照舊畫在紙上） */
function spec(q) {
  var g = String(q.f || '').split(':');
  if (g[0] === 'grid' && q.tb && /圖名：/.test(q.ref)) {
    var names = g[3].split(','), v = q.tb[1].slice(1).map(Number), max = +g[2], tk = [];
    for (var i = 10; i <= max; i += 5) tk.push(i);
    if (tk.length + names.length + 1 !== q.cells.length || v.length !== names.length) return null;
    return { k: 'bar', y: g[1], max: max, names: names, v: v, ticks: tk, x: g[4], title: q.ref.split('圖名：')[1].trim(), shop: (String(q.t).match(/\{_([^}]+)\}/) || [])[1] || '' };
  }
  if (/直角三角形/.test(q.t)) {
    var n = (q.t.match(/([\d.]+)(?=公分)/g) || []).map(Number); if (n.length === 1 && /等腰/.test(q.t)) n.push(n[0]);
    if (n.length !== 2) return null;
    return { k: 'tri', legs: n, iso: /等腰/.test(q.t), at: /以A為頂點/.test(q.t) ? 'A' : '' };
  }
  return null;
}

/* ── 批改：三角形。segs＝[[點,點],…]；A＝指定的直角頂點（可無）。回傳 null＝還沒圍成三角形 ── */
function gradeTri(segs, sp, A) {
  var P = [], id = function (p) { for (var i = 0; i < P.length; i++) if (d2(P[i], p) < .12) return i; P.push(p); return P.length - 1; }, e = {}, best = null;
  segs.forEach(function (s) { var a = id(s[0]), b = id(s[1]); if (a !== b) e[a + '-' + b] = e[b + '-' + a] = 1; });
  for (var i = 0; i < P.length; i++) for (var j = 0; j < P.length; j++) for (var k = j + 1; k < P.length; k++) {
    if (i === j || i === k || !e[i + '-' + j] || !e[j + '-' + k] || !e[i + '-' + k]) continue;
    var a = d2(P[i], P[j]), b = d2(P[i], P[k]), t = ang(P[i], P[j], P[k]); if (t < 2 || t > 178) continue;
    var L = sp.legs.slice().sort(function (x, y) { return x - y; }), sw = a > b, m = sw ? [b, a] : [a, b];
    var r = { p: P[i], q: sw ? [P[k], P[j]] : [P[j], P[k]], len: m, ang: t, okA: !sp.at || d2(P[i], A) < .12, okR: Math.abs(t - 90) <= OKA + 1e-9, okL: [Math.abs(m[0] - L[0]) <= OKL + 1e-9, Math.abs(m[1] - L[1]) <= OKL + 1e-9], want: L };
    r.ok = r.okA && r.okR && r.okL[0] && r.okL[1];
    r.s = (r.ok ? 100 : 0) + (r.okA ? 20 : 0) + (r.okR ? 10 : 0) + (r.okL[0] ? 2 : 0) + (r.okL[1] ? 2 : 0) - Math.abs(t - 90) / 90;
    if (!best || r.s > best.s) best = r;
  }
  return best;
}
function sayTri(r, sp) {
  var g = [], b = [];
  if (sp.at) (r.okA ? g : b).push(r.okA ? '直角的頂點在 A' : '直角的頂點要畫在 A');
  if (r.okA || !sp.at) (r.okR ? g : b).push(r.okR ? '直角畫對了' : '這個角量起來是 ' + Math.round(r.ang) + ' 度，不是直角。用三角板的直角對齊再畫');
  r.len.forEach(function (l, i) { if (sp.iso && i && r.okL[0] === r.okL[1] && r1(r.len[0]) === r1(l)) return; (r.okL[i] ? g : b).push(r.okL[i] ? r.want[i] + ' 公分的邊畫對了' : '應該是 ' + r.want[i] + ' 公分的邊，量起來是 ' + r1(l) + ' 公分'); });
  return { good: g, bad: b };
}
/* ── 批改：長條圖。逐格判斷，順序和原卷配分相同：刻度→長條→圖名；圖名看不準回傳 null 請學生自己比對 ── */
function core(t, shop) { return String(t).replace(shop, '').replace(/[\s（）()，。、的之]/g, '').replace(/長條圖|統計圖|統計表|統計|各種|各類|圖$|表$/g, ''); }
function num(t) { t = String(t).trim().replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 65248); }); return /^\d+$/.test(t) ? +t : NaN; }
function gradeBar(a, sp) {
  return sp.ticks.map(function (t, i) { return num(a.ticks[i]) === t; })
    .concat(sp.v.map(function (v, i) { return a.bars[i] === v; }), [!a.title ? false : core(a.title, sp.shop) === core(sp.title, sp.shop) ? true : null]);
}

/* ════════ 畫面 ════════ */
var NS = 'http://www.w3.org/2000/svg', uid = 0;
function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
function txt(p, x, y, t, a) { var e = el('text', Object.assign({ x: x, y: y, 'text-anchor': 'middle', fill: '#2d3436', stroke: 'none', 'font-size': 15 }, a || {}), p); e.textContent = t; return e; }

function mountTri(box, sp, on) {
  var A = sp.at ? [2.2, 5.6] : null, segs = [], cur = null, drag = null, lock = false, n = ++uid, T = null, raf = 0;
  // 尺規一次只放一個，免得疊在一起。s＝大小（公分，只改工具多長，1 大格永遠是 1 公分）；記住上次的位置與大小
  var TL = {
    ruler: { k: 'ruler', p: [1.2, .6], r: 0, s: 7, lo: 4, hi: 9, st: 1, q: [0, 180], h: '把直尺的 0 對準一個點，再沿著尺的上緣畫線。' },
    sq: { k: 'sq', p: [3.6, 6.4], r: 0, s: 5, lo: 4, hi: 7, st: 1, q: [0, 90, 180, 270], h: '把三角板的直角對準一個點，再沿著兩邊畫線；邊上有刻度可以量長度。' },
    pro: { k: 'pro', p: [5, 4.6], r: 0, s: 3.2, lo: 2.8, hi: 4, st: .4, q: [0, 180], h: '把量角器的中心點對準頂點，0 度線對準一條邊；再從頂點畫到要的度數。' }
  };
  var bt = function (a, t, l) { return '<button type="button" ' + a + (l ? ' aria-label="' + l + '"' : '') + '>' + t + '</button>'; };
  box.innerHTML = '<div class="dt">' + bt('data-t="ruler" aria-pressed="false"', '📏 直尺') + bt('data-t="sq" aria-pressed="false"', '📐 三角板') + bt('data-t="pro" aria-pressed="false"', '<svg class="pi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 18a10 10 0 0 1 20 0ZM8 18a4 4 0 0 1 8 0"/></svg> 量角器') + '<span></span>' + bt('data-u', '復原') + bt('data-z', '重畫') + '</div>' +
    '<div class="dt ds" hidden><i>大小</i>' + bt('data-sz="-1"', '－', '工具變小') + bt('data-sz="1"', '＋', '工具變大') + '<i>轉動</i>' + bt('data-tn="-1"', '↺', '向左轉 5 度') + bt('data-tn="1"', '↻', '向右轉 5 度') + '<span></span>' + bt('data-off', '✕ 收起來') + '</div><div class="dp"></div><p class="mut dh"></p>';
  var $ = function (s) { return box.querySelector(s); };
  var svg = el('svg', { viewBox: '0 0 ' + W * U + ' ' + H * U, class: 'dsvg', role: 'img', 'aria-label': '畫圖紙' }, $('.dp'));
  var df = el('defs', {}, svg), cp = el('clipPath', { id: 'lz' + n }, df); el('circle', { cx: 0, cy: 0, r: 46 }, cp);
  var sc = el('g', { id: 'sc' + n }, svg), gt = el('g', {}, sc), ink = el('g', { style: 'pointer-events:none' }, sc), mk = el('g', {}, sc);   // 線畫在尺的上面，才不會被蓋住
  var lens = el('g', { style: 'display:none;pointer-events:none' }, svg);
  var c = function (v) { return (v * U).toFixed(1); };
  function dir(t) { var a = t.r * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; }
  function edges() {                                       // 可以靠著畫線的邊：[起點, 方向, 長度]
    if (!T) return []; var d = dir(T);
    if (T.k === 'sq') return [[T.p, d, T.s], [T.p, [d[1], -d[0]], T.s]];
    return T.k === 'pro' ? [[T.p, d, T.s], [T.p, [-d[0], -d[1]], T.s]] : [[T.p, d, T.s]];
  }
  function proj(p, e) { var x = (p[0] - e[0][0]) * e[1][0] + (p[1] - e[0][1]) * e[1][1], y = (p[0] - e[0][0]) * -e[1][1] + (p[1] - e[0][1]) * e[1][0]; return { x: x, y: Math.abs(y), len: e[2] }; }
  function pts() { var o = A ? [A] : []; segs.forEach(function (s) { o.push(s[0], s[1]); }); return o; }
  function near(p, r) { var b = null, m = r; pts().forEach(function (q) { var d = d2(p, q); if (d < m) { m = d; b = q; } }); return b; }
  function onEdge(p, r, from) {
    var b = null, m = r;
    edges().forEach(function (e) {
      if (from && proj(from, e).y > .06) return;
      var z = proj(p, e); if (z.x < -.3 || z.x > z.len + .3 || z.y >= m) return;
      m = z.y; var x = Math.round(Math.max(0, Math.min(z.len, z.x)) * 10) / 10; b = [e[0][0] + e[1][0] * x, e[0][1] + e[1][1] * x];
    });
    return b;
  }
  function onArc(p, from) {                                // 從量角器中心畫到圓弧：對齊最近的 1 度
    if (!T || T.k !== 'pro' || !from || d2(from, T.p) > .06 || Math.abs(d2(p, T.p) - T.s) > .4) return null;
    var a = Math.round(((T.r - Math.atan2(p[1] - T.p[1], p[0] - T.p[0]) * 180 / Math.PI) % 360 + 360) % 360);
    if (a > 180) return null; a = (T.r - a) * Math.PI / 180; return [T.p[0] + T.s * Math.cos(a), T.p[1] + T.s * Math.sin(a)];
  }
  function snap(p, from) { return near(p, .32) || onArc(p, from) || (from && onEdge(p, T && T.k === 'pro' ? .3 : .9, from)) || onEdge(p, .35) || p; }
  function lim(p) { return [Math.max(.1, Math.min(W - .1, p[0])), Math.max(.1, Math.min(H - .1, p[1]))]; }
  function line(p, s, a) { return el('line', Object.assign({ x1: c(s[0][0]), y1: c(s[0][1]), x2: c(s[1][0]), y2: c(s[1][1]), stroke: '#2d3436', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, a || {}), p); }
  function ruled(g, L, up) {                                // 沿著 x 軸往右的刻度；up＝刻度畫在哪一側
    var a = '', b = ''; for (var i = 0; i <= L * 10; i++) { var s = 'M' + i * U / 10 + ' 0v' + up * (i % 10 ? i % 5 ? 5 : 9 : 13); if (i % 10) a += s; else b += s; }
    el('path', { d: a, stroke: '#24506e', 'stroke-width': .7, fill: 'none' }, g); el('path', { d: b, stroke: '#24506e', 'stroke-width': 1.3, fill: 'none' }, g);
  }
  var IC = { r: 'M5.500-3.200A6.300 6.300 0 1 0 6.300 1M6.600-7.500V-2.700H1.800', s: 'M-5.500 5.500L5.500-5.500M0-5.500H5.500V0M-5.500 0V5.500H0', x: 'M-4.800-4.800L4.800 4.800M4.800-4.800L-4.800 4.800' };
  function knob(g, x, y, k) { var b = el('g', { 'data-kn': k, transform: 'translate(' + x + ' ' + y + ')', style: 'cursor:' + (k === 'x' ? 'pointer' : 'grab') }, g); el('circle', { r: 21, fill: 'transparent' }, b); el('circle', { r: 13, fill: k === 'x' ? '#B03A2E' : '#1F5FA8' }, b); el('path', { d: IC[k], fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, b); }
  function build() {                                       // 換工具或改大小才重畫；移動、轉動只改位置，拖起來才順
    gt.textContent = ''; box.querySelectorAll('[data-t]').forEach(function (b) { b.setAttribute('aria-pressed', !!T && T.k === b.dataset.t); });
    $('.ds').hidden = !T || lock; if (!T || lock) return;
    var L = T.s * U, i, a, x, y, v, t1 = '', t2 = '', blue = { fill: '#24506e' }, at = function (d, r) { d *= Math.PI / 180; return [r * Math.cos(d), -r * Math.sin(d)]; };
    if (T.k === 'ruler') {
      el('rect', { x: -10, y: 0, width: L + 20, height: 62, rx: 5, fill: '#bfe3f7', 'fill-opacity': .6, stroke: '#3b7ea6', 'data-g': 1 }, gt);
      ruled(gt, T.s, 1); for (i = 0; i <= T.s; i++) txt(gt, i * U, 26, i, Object.assign({ 'font-size': 12 }, blue));
      knob(gt, L * .2, 45, 'x'); knob(gt, L * .5, 45, 'r'); knob(gt, L * .8, 45, 's');
    } else if (T.k === 'sq') {
      el('path', { d: 'M0 0H' + L + 'L0 ' + -L + 'Z', fill: '#ffd98a', 'fill-opacity': .5, stroke: '#b07a10', 'data-g': 1 }, gt);
      ruled(gt, T.s, -1); v = el('g', { transform: 'rotate(-90)' }, gt); ruled(v, T.s, 1);
      for (i = 1; i < T.s; i++) { txt(gt, i * U, -17, i, Object.assign({ 'font-size': 12 }, blue)); txt(gt, 21, -i * U + 4, i, Object.assign({ 'font-size': 12 }, blue)); }
      el('path', { d: 'M12 0V-12H0', fill: 'none', stroke: '#b07a10', 'stroke-width': 1.6 }, gt);
      a = Math.max(46, L * .24); knob(gt, a, -a, 'r'); knob(gt, a, -a - 44, 'x'); knob(gt, a + 44, -a, 's');
    } else {
      el('path', { d: 'M' + -L + ' 0A' + L + ' ' + L + ' 0 0 1 ' + L + ' 0Z', fill: '#c9efd9', 'fill-opacity': .55, stroke: '#2f7d57', 'data-g': 1 }, gt);
      for (i = 0; i <= 180; i++) { x = at(i, L); y = at(i, L - (i % 10 ? i % 5 ? 5 : 8 : 11)); a = 'M' + x[0].toFixed(2) + ' ' + x[1].toFixed(2) + 'L' + y[0].toFixed(2) + ' ' + y[1].toFixed(2); if (i % 10) t1 += a; else t2 += a; }
      el('path', { d: t1, stroke: '#1d5a3d', 'stroke-width': .6 }, gt); el('path', { d: t2, stroke: '#1d5a3d', 'stroke-width': 1.3 }, gt);
      for (i = 0; i <= 180; i += 10) [[L - 19, i, 10], [L - 34, 180 - i, 8.5]].forEach(function (z, j) {   // 外圈從右邊 0 度起，內圈從左邊 0 度起
        var q = at(i, z[0]); txt(gt, 0, 0, z[1], { 'font-size': z[2], fill: j ? '#9a4a12' : '#1d4a34', 'font-weight': i % 90 ? 400 : 700, transform: i % 180 ? 'translate(' + q[0].toFixed(1) + ' ' + q[1].toFixed(1) + ') rotate(' + (90 - i) + ') translate(0 3)' : 'translate(' + q[0].toFixed(1) + ' -3)' });
      });
      el('path', { d: 'M' + -L + ' 0H' + L + 'M0 0V' + (45 - L), stroke: '#2f7d57', 'stroke-width': .9, 'stroke-dasharray': '3 3', fill: 'none' }, gt); el('path', { d: 'M-7 0H7M0 0V-9', stroke: '#c0392b', 'stroke-width': 2 }, gt);
      knob(gt, -38, -24, 'x'); knob(gt, 0, -52, 'r'); knob(gt, 38, -24, 's');
    }
    gt.querySelectorAll('text,path:not([data-g])').forEach(function (e) { if (!e.closest('[data-kn]')) e.style.pointerEvents = 'none'; });
    place();
  }
  function place() { if (T) gt.setAttribute('transform', 'translate(' + c(T.p[0]) + ' ' + c(T.p[1]) + ') rotate(' + T.r.toFixed(2) + ')'); }
  function draw() {
    ink.textContent = '';
    if (A) { el('circle', { cx: c(A[0]), cy: c(A[1]), r: 4.5, fill: '#2d3436' }, ink); txt(ink, A[0] * U - 15, A[1] * U + 20, 'A', { 'font-size': 18, 'font-weight': 700 }); }
    segs.concat(cur ? [cur] : []).forEach(function (s) { line(ink, s); [0, 1].forEach(function (i) { el('circle', { cx: c(s[i][0]), cy: c(s[i][1]), r: 3, fill: '#2d3436' }, ink); }); });
  }
  function hint(t) { $('.dh').textContent = t; }
  function at(e) { var r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
  function zoom(p) {                                       // 放大鏡：手指會遮住刻度
    if (!p) { lens.style.display = 'none'; lens.textContent = ''; return; }
    lens.style.display = ''; lens.textContent = '';
    var X = p[0] < W / 2 && p[1] < 3.6 ? W * U - 54 : 54, z = el('g', { transform: 'translate(' + X + ' 54)' }, lens);
    el('circle', { r: 48, fill: '#fff', stroke: '#1F5FA8', 'stroke-width': 3 }, z);
    el('use', { href: '#sc' + n, transform: 'scale(2.2) translate(' + -p[0] * U + ' ' + -p[1] * U + ')' }, el('g', { 'clip-path': 'url(#lz' + n + ')' }, z));
  }
  function align(t, tight) {                               // 靠近已有的線或水平就對齊；直尺和量角器不會自動轉成直角
    var c0 = t.q.slice(), i, d;
    segs.forEach(function (s) {
      var l = d2(s[0], s[1]); if (proj(t.p, [s[0], [(s[1][0] - s[0][0]) / l, (s[1][1] - s[0][1]) / l], 9]).y > .3) return;
      var a = Math.atan2(s[1][1] - s[0][1], s[1][0] - s[0][0]) * 180 / Math.PI; t.q.forEach(function (z) { c0.unshift(a + z); });
    });
    for (i = 0; i < c0.length; i++) { d = ((t.r - c0[i]) % 360 + 540) % 360 - 180; if (Math.abs(d) < tight) { t.r = c0[i]; return; } }
  }
  function use(k) { if (lock) return; T = k && !(T && T.k === k) ? TL[k] : null; drag = cur = null; zoom(); hint(T ? T.h : '工具收起來了，要用再點上面的按鈕。'); build(); draw(); }
  function size(v) { v = Math.max(T.lo, Math.min(T.hi, +(T.lo + Math.round((v - T.lo) / T.st) * T.st).toFixed(1))); if (v !== T.s) { T.s = v; build(); } }
  svg.addEventListener('touchstart', function (e) { if (!lock) e.preventDefault(); }, { passive: false });
  svg.onpointerdown = function (e) {
    if (lock || drag) return; e.preventDefault();
    var p = at(e), k = e.target.closest('[data-kn]'), g = e.target.closest('[data-g]');
    try { svg.setPointerCapture(e.pointerId); } catch (x) {}
    if (k) { k = k.getAttribute('data-kn'); drag = k === 'x' ? { off: [p[0] - T.p[0], p[1] - T.p[1]], x: p } : k === 'r' ? { rot: Math.atan2(p[1] - T.p[1], p[0] - T.p[0]) * 180 / Math.PI - T.r } : { sz: T.s, a: p }; }
    else if (g && !near(p, .32) && !onEdge(p, .2)) drag = { off: [p[0] - T.p[0], p[1] - T.p[1]] };
    else { p = snap(p); drag = { line: 1 }; cur = [p, p]; draw(); zoom(p); }
    drag.id = e.pointerId;
  };
  function move(p) {
    var s, d, x, y;
    if (drag.x) { if (d2(drag.x, p) < .25) return; drag.x = null; }   // 按 ✕ 才收起；按著拖就是移動
    if (drag.line) { cur = [cur[0], snap(lim(p), cur[0])]; draw(); zoom(cur[1]); }
    else if (drag.off) { p = lim([p[0] - drag.off[0], p[1] - drag.off[1]]); s = near(p, .4); T.p = s || p; if (s) align(T, 12); place(); }
    else if (drag.a) { d = dir(T); x = (p[0] - drag.a[0]) * d[0] + (p[1] - drag.a[1]) * d[1]; y = (p[0] - drag.a[0]) * d[1] - (p[1] - drag.a[1]) * d[0]; size(drag.sz + (T.k === 'ruler' ? x : x + y)); }
    else { T.r = Math.atan2(p[1] - T.p[1], p[0] - T.p[0]) * 180 / Math.PI - drag.rot; align(T, 4); place(); }
  }
  svg.onpointermove = function (e) {                       // 一個畫面只更新一次
    if (!drag || e.pointerId !== drag.id) return; drag.to = at(e);
    if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (drag && drag.to) { var p = drag.to; drag.to = null; move(p); } });
  };
  svg.onpointerup = svg.onpointercancel = function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.to) move(drag.to);
    if (drag.x && e.type === 'pointerup') return use(null);
    if (drag.line && e.type === 'pointerup' && d2(cur[0], cur[1]) > .4) { segs.push(cur); on(); }
    cur = drag = null; zoom(); draw();
  };
  box.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { use(b.dataset.t); }; });
  box.querySelectorAll('[data-sz]').forEach(function (b) { b.onclick = function () { if (T && !lock) size(T.s + b.dataset.sz * T.st); }; });
  box.querySelectorAll('[data-tn]').forEach(function (b) { b.onclick = function () { if (!T || lock) return; var v = +b.dataset.tn; T.r = v > 0 ? Math.floor(T.r / 5 + 1.001) * 5 : Math.ceil(T.r / 5 - 1.001) * 5; place(); }; });
  $('[data-off]').onclick = function () { use(null); };
  $('[data-u]').onclick = function () { if (!lock) { segs.pop(); on(); draw(); } };
  $('[data-z]').onclick = function () { if (!lock) { segs = []; on(); draw(); } };
  hint('先點一個工具。這裡的 1 公分，就是直尺上的 1 大格。'); build(); draw();
  function mark(r) {
    var ok = '#047857', no = '#B03A2E', v = r && r.okA ? r.p : A || [2.2, 5.6], L = sp.legs.slice().sort(function (a, b) { return a - b; }), u = [1, 0], w, l;
    if (!r || !r.ok) {                                     // 正確圖形用虛線疊上去；直角頂點與第一條邊的方向照學生畫的
      if (r && r.okA) { l = d2(v, r.q[1]); u = [(r.q[1][0] - v[0]) / l, (r.q[1][1] - v[1]) / l]; }
      w = [u[1], -u[0]]; if (r && r.okA && w[0] * (r.q[0][0] - v[0]) + w[1] * (r.q[0][1] - v[1]) < 0) w = [-w[0], -w[1]];
      el('polygon', { points: [v, [v[0] + u[0] * L[1], v[1] + u[1] * L[1]], [v[0] + w[0] * L[0], v[1] + w[1] * L[0]]].map(function (p) { return c(p[0]) + ',' + c(p[1]); }).join(' '), fill: '#10AC84', 'fill-opacity': .1, stroke: ok, 'stroke-width': 2.4, 'stroke-dasharray': '8 5' }, mk);
    }
    if (!r) return;
    r.q.forEach(function (q, i) { line(mk, [r.p, q], { stroke: r.okL[i] ? ok : no, 'stroke-width': 3.4 }); });
    var s = r.q.map(function (q) { var l = d2(q, r.p); return [(q[0] - r.p[0]) / l * .4, (q[1] - r.p[1]) / l * .4]; });
    if (!r.okR) {                                          // 不是直角：畫弧線並標出量到的角度
      var m = [s[0][0] + s[1][0], s[0][1] + s[1][1]], ml = Math.hypot(m[0], m[1]) || 1;
      el('path', { d: 'M' + c(r.p[0] + s[0][0] * 1.4) + ' ' + c(r.p[1] + s[0][1] * 1.4) + 'A' + .56 * U + ' ' + .56 * U + ' 0 0 ' + (s[0][0] * s[1][1] - s[0][1] * s[1][0] > 0 ? 1 : 0) + ' ' + c(r.p[0] + s[1][0] * 1.4) + ' ' + c(r.p[1] + s[1][1] * 1.4), fill: 'none', stroke: no, 'stroke-width': 2.4 }, mk);
      txt(mk, (r.p[0] + m[0] / ml * 1.05) * U, (r.p[1] + m[1] / ml * 1.05) * U + 5, Math.round(r.ang) + '°', { fill: no, 'font-size': 16, 'font-weight': 700, stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke' });
    } else el('path', { d: 'M' + [s[0], [s[0][0] + s[1][0], s[0][1] + s[1][1]], s[1]].map(function (z) { return c(r.p[0] + z[0]) + ' ' + c(r.p[1] + z[1]); }).join('L'), fill: 'none', stroke: ok, 'stroke-width': 2.4 }, mk);
    r.q.forEach(function (q, i) {                          // 量到的長度標在圖形外側
      var o = r.q[1 - i], a = [r.p[0] - o[0], r.p[1] - o[1]], l = Math.hypot(a[0], a[1]);
      var x = Math.max(34, Math.min(W * U - 34, ((r.p[0] + q[0]) / 2 + a[0] / l * .75) * U)), y = Math.max(14, Math.min(H * U - 12, ((r.p[1] + q[1]) / 2 + a[1] / l * .5) * U));
      txt(mk, x, y + 5, r1(r.len[i]) + ' 公分', { fill: r.okL[i] ? ok : no, 'font-size': 16, 'font-weight': 700, stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke' });
    });
  }
  return {
    grade: function (give) {
      var r = gradeTri(segs, sp, A), y;
      if (!r && !give) return { warn: segs.length < 3 ? '還沒畫完：要有三條邊，圍成一個三角形。' : '三條邊的端點要接在一起，圍成一個三角形。' };
      lock = true; box.querySelectorAll('.dt button').forEach(function (b) { b.disabled = true; }); hint(''); build(); draw(); mark(r);
      y = r ? sayTri(r, sp) : { good: [], bad: ['這題沒有畫完'] };
      return { mk: [!!(r && r.ok)], mine: [r ? '兩邊 ' + r1(r.len[0]) + '、' + r1(r.len[1]) + ' 公分，夾角 ' + Math.round(r.ang) + ' 度' : '沒有畫完'], good: y.good, bad: y.bad };
    }
  };
}

function mountBar(box, sp, on) {
  var X0 = 76, CW = 70, Y0 = 48, Z = 10, w = X0 + CW * sp.names.length + 8, yb = Y0 + sp.max * Z, h = yb + 34, bars = sp.v.map(function () { return 0; }), lock = false, act = -1, i;
  var pc = function (v, t) { return (v / t * 100).toFixed(3) + '%'; };
  box.innerHTML = '<p class="dn"><input data-n aria-label="圖名" autocomplete="off" placeholder="寫圖的名稱"> 長條圖</p><div class="dp dbar"></div><div class="dk"></div><p class="mut dh">在每一種' + sp.x + '的上方按住，上下拖曳就能畫長條；差一點點時，用 ▲▼ 調整。橫線 1 格是 1。</p>';
  var dp = box.querySelector('.dp'), k = box.querySelector('.dk'), svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h, class: 'dsvg', role: 'img', 'aria-label': '長條圖格線' }, dp);
  txt(svg, 6, 17, sp.y, { 'text-anchor': 'start', 'font-size': 16 });
  for (i = 0; i <= sp.max; i++) el('line', { x1: X0, y1: yb - i * Z, x2: w - 8, y2: yb - i * Z, stroke: i % 5 ? '#c9c2b2' : '#6b6558', 'stroke-width': i % 5 ? .8 : 1.3 }, svg);
  txt(svg, X0 - 12, yb + 6, 0, { 'font-size': 17 }); txt(svg, X0 - 12, yb - 5 * Z + 6, 5, { 'font-size': 17 });
  var gb = el('g', {}, svg), gm = el('g', {}, svg);
  el('path', { d: 'M' + X0 + ' ' + Y0 + 'V' + yb + 'H' + (w - 8) + 'V' + Y0, fill: 'none', stroke: '#2d3436', 'stroke-width': 1.8 }, svg);
  sp.names.forEach(function (t, j) { txt(svg, X0 + CW * (j + .5), yb + 24, t, { 'font-size': 18 }); });
  sp.ticks.forEach(function (t, j) { var n = document.createElement('input'); n.dataset.y = j; n.inputMode = 'numeric'; n.autocomplete = 'off'; n.maxLength = 3; n.setAttribute('aria-label', '縱軸由下往上第 ' + (j + 1) + ' 個空格'); n.style.top = pc(yb - t * Z, h); dp.appendChild(n); });
  function draw() {
    gb.textContent = '';
    bars.forEach(function (v, j) {
      var x = X0 + CW * j + 17;
      if (v) el('rect', { x: x, y: yb - v * Z, width: CW - 34, height: v * Z, fill: '#54A0FF', 'fill-opacity': .55, stroke: '#1F5FA8', 'stroke-width': 1.6 }, gb);
      if (j === act) el('line', { x1: X0, x2: x + CW - 34, y1: yb - v * Z, y2: yb - v * Z, stroke: '#D35400', 'stroke-width': 2, 'stroke-dasharray': '6 4' }, gb);
    });
  }
  function set(j, v) { v = Math.max(0, Math.min(sp.max, v)); if (v !== bars[j]) { bars[j] = v; on(); } act = j; draw(); }
  sp.names.forEach(function (t, j) {
    var r = el('rect', { x: X0 + CW * j, y: Y0 - 10, width: CW, height: yb - Y0 + 40, fill: 'transparent', 'data-b': j, style: 'cursor:ns-resize;touch-action:none' }, svg), d = null;
    var go = function (e) { var b = svg.getBoundingClientRect(); set(j, Math.round((yb - (e.clientY - b.top) / b.height * h) / Z)); };
    r.addEventListener('touchstart', function (e) { if (!lock) e.preventDefault(); }, { passive: false });
    r.onpointerdown = function (e) { if (lock) return; d = e.pointerId; try { r.setPointerCapture(d); } catch (x) {} go(e); };
    r.onpointermove = function (e) { if (d === e.pointerId) go(e); };
    r.onpointerup = r.onpointercancel = function () { d = null; };
    var s = document.createElement('div'); s.innerHTML = '<button type="button" aria-label="加 1 格">▲</button><button type="button" aria-label="減 1 格">▼</button>';
    s.children[0].onclick = function () { set(j, bars[j] + 1); }; s.children[1].onclick = function () { set(j, bars[j] - 1); }; k.appendChild(s);
  });
  k.style.paddingLeft = pc(X0, w); k.style.paddingRight = pc(8, w);
  box.querySelectorAll('input').forEach(function (n) { n.oninput = on; });
  draw();
  return {
    grade: function (give) {
      var a = { ticks: [].map.call(box.querySelectorAll('[data-y]'), function (n) { return n.value.trim(); }), bars: bars, title: box.querySelector('[data-n]').value.trim() };
      if (!give) { if (a.ticks.some(function (t) { return !t; })) return { warn: '縱軸的空格還沒填完。' }; if (bars.some(function (v) { return !v; })) return { warn: '還有長條沒畫。' }; if (!a.title) return { warn: '還沒寫圖的名稱。' }; }
      var m = gradeBar(a, sp), nt = sp.ticks.length, last = m[m.length - 1], bad = [], good = [], nm = box.querySelector('[data-n]');
      lock = true; act = -1; draw(); k.hidden = true; box.querySelector('.dh').textContent = '';
      box.querySelectorAll('[data-y]').forEach(function (n, j) { n.disabled = true; n.classList.add(m[j] ? 'ok' : 'no'); });
      nm.disabled = true; if (last !== null) nm.classList.add(last ? 'ok' : 'no');
      if (m.slice(0, nt).every(Boolean)) good.push('縱軸刻度都對'); else bad.push('縱軸由下往上是 0、5、' + sp.ticks.join('、'));
      sp.v.forEach(function (v, j) {
        var x = X0 + CW * j + 17, ok = m[nt + j], y = yb - v * Z;
        if (!ok) { el('rect', { x: x - 5, y: y, width: CW - 24, height: v * Z, fill: 'none', stroke: '#047857', 'stroke-width': 2.4, 'stroke-dasharray': '7 4' }, gm); bad.push(sp.names[j] + '要畫到 ' + v + '，' + (bars[j] ? '你畫到 ' + bars[j] : '你還沒畫')); }
        txt(gm, x + CW / 2 - 17, Math.max(18, Math.min(y, yb - bars[j] * Z) - 6), ok ? '✓' : '✗', { fill: ok ? '#047857' : '#B03A2E', 'font-size': 20, 'font-weight': 700 });
      });
      if (m.slice(nt, -1).every(Boolean)) good.push(sp.names.length + ' 個長條都對');
      if (last) good.push('圖名對'); if (last === false) bad.push('圖名可以寫：' + sp.title);
      return { mk: m, mine: a.ticks.concat(bars.map(String), [a.title]), good: good, bad: bad, self: last === null ? { my: a.title, ref: sp.title } : null };
    }
  };
}
root.PracticeDraw = { spec: spec, gradeTri: gradeTri, gradeBar: gradeBar, mount: function (box, sp, on) { return (sp.k === 'bar' ? mountBar : mountTri)(box, sp, on || function () {}); } };
})(typeof window !== 'undefined' ? window : globalThis);
