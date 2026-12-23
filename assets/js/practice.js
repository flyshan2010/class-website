/* ✏️ 線上加強練習（老師 2026-12-23 定案範本 ClassOS_v3.5_藍圖/學習報告線上加強練習_範本.html）
   資料：學習報告（加密）裡每份卷的 prac＝相似題＋每格知識點（sync 端 quiz-errors.mjs 的 practiceFor 組好，成績入紀錄庫後下次同步就出現）。
   一題一頁、做完就對答；紀錄先存這台，再由代理 pr_push 存到 Notion「✏️ 加強練習紀錄」，換載具由 pr_pull 接續。
   一格的紀錄＝[這次對不對, 真的會, 第幾天做的]；真的會＝第一次就答對，或看過答案後隔天（以上）再答對。
   弱點解決＝這個觀念做滿 5 格（不到 5 格就全部）且真的會 80% 以上；不到 3 格只當參考。
   build() 不碰畫面，Node 測試直接拿來驗九份卷。 */
(function (root) {
'use strict';
var CIRC = '①②③④⑤⑥⑦⑧⑨⑩';
function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function rich(t) {
  return esc(t).replace(/(\d+)\/(\d+)/g, '<span class="fr"><i>$1</i><i>$2</i></span>')
    .replace(/\{([_~=^])([^}]+)\}/g, function (_, k, x) { return '<span class="' + { _: 'un', '~': 'wv', '=': 'db', '^': 'ov' }[k] + '">' + x + '</span>'; })
    .replace(/\{w\}/g, '<svg class="wi" viewBox="0 0 40 14" fill="none" stroke="#111" stroke-width="1.3"><path d="M2 5q4.500-5 9 0t9 0t9 0t9 0M2 11q4.500-5 9 0t9 0t9 0t9 0"/></svg>').replace(/\n/g, '<br>');
}
function bpm(t) { return esc(t).replace(/[ㄅ-ㄩˊˇˋ˙]+/g, '<span class="nw">$&</span>'); }   // 注音不拆行
/* ── 圖：和錯題表 quiz.html 同一份（practice.test.mjs 會比對，改圖兩邊一起改）── */
function svg(w, h, s) { w = Math.round(w); h = Math.round(h); return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" fill="none" stroke="#111" stroke-width="1.5" font-size="14">' + s + '</svg>'; }
function tx(p, t, z) { p = p.split(' '); return '<text x="' + p[0] + '" y="' + (+p[1] + 5) + '" text-anchor="middle" fill="#111" stroke="none"' + (z ? ' font-size="' + z + '"' : '') + '>' + t + '</text>'; }
function ln(a, b, w) { a = a.split(' '); b = b.split(' '); return '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"' + (w ? ' stroke-width="' + w + '"' : '') + '/>'; }
function n2(t) { return +t; }
function fig(f) {
  var a = f.split(':'), n = +a[1], s = '', i, x, c;
  if (a[0] === 'hun') {                                    // 百格板：整張、條、小格
    x = 2;
    for (c = 0; c < n; c++, x += 112) { s += '<rect x="' + x + '" y="2" width="100" height="100" fill="#ddd"/>'; for (i = 1; i < 10; i++) s += ln((x + i * 10) + ' 2', (x + i * 10) + ' 102', .7) + ln(x + ' ' + (2 + i * 10), (x + 100) + ' ' + (2 + i * 10), .7); }
    for (c = 0; c < +a[2]; c++, x += 18) { s += '<rect x="' + x + '" y="2" width="10" height="100" fill="#ddd"/>'; for (i = 1; i < 10; i++) s += ln(x + ' ' + (2 + i * 10), (x + 10) + ' ' + (2 + i * 10), .7); }
    for (c = 0; c < +a[3]; c++, x += 18) s += '<rect x="' + x + '" y="92" width="10" height="10" fill="#ddd"/>';
    return svg(x + 4, 106, s);
  }
  if (a[0] === 'tape') {                                   // 線段圖：全長在上，灰色幾段在下
    var w = 420 / n, k = +a[2], m = 10 + k * w / 2;
    for (i = 0; i < n; i++) s += '<rect x="' + (10 + i * w) + '" y="34" width="' + w + '" height="18" fill="' + (i < k ? '#bbb' : '#fff') + '"/>';
    s += '<path stroke-dasharray="4 3" stroke-width="1" d="M10 32Q220 4 430 32M10 54Q' + m + ' 82 ' + (10 + k * w) + ' 54"/><rect x="188" y="8" width="64" height="18" fill="#fff" stroke="none"/><rect x="' + (m - 11) + '" y="60" width="22" height="16" fill="#fff" stroke="none"/>' + tx('220 16', a[3]) + tx(m + ' 68', '？');
    return svg(440, 80, s);
  }
  if (a[0] === 'dots') {                                   // 點卡：1 張 n 點，下面幾張 6 點
    var card = function (x, y, g) { return '<rect x="' + x + '" y="' + y + '" width="48" height="30" rx="4"/>' + g.map(function (d) { return '<circle cx="' + (x + d) + '" cy="' + (y + 9) + '" r="3" fill="#111" stroke="none"/><circle cx="' + (x + d) + '" cy="' + (y + 21) + '" r="3" fill="#111" stroke="none"/>'; }).join(''); };
    s = card(2, 2, [14, 34]); for (i = 0; i < +a[3]; i++) s += card(2 + i * 56, 38, [12, 24, 36]);
    return svg(4 + a[3] * 56, 72, s);
  }
  if (a[0] === 'scale') {                                  // 秤
    for (i = 0; i < n; i++) s += '<circle cx="' + (110 + (i - (n - 1) / 2) * 30) + '" cy="17" r="14" fill="#ccc"/>';
    s += '<path fill="#fff" d="M20 32H200L188 40H32Z"/><path fill="#eee" d="M38 40H182L192 76H28Z"/><rect x="70" y="47" width="80" height="22" fill="#fff"/>' + tx('110 58', a[2]);
    return svg(220, 80, s);
  }
  if (a[0] === 'unit') {                                   // 1 張、0.1 張、0.01 張
    s = fig('hun:1:1:0').replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/#ddd/g, '#bbb') + '<rect x="170" y="48" width="10" height="10" fill="#fff"/>';
    return svg(210, 128, s + tx('52 114', '1 張') + tx('119 114', '0.1 張') + tx('175 114', '0.01 張'));
  }
  if (a[0] === 'geo') {                                    // 自由圖 geo:寬:高:版面毫米:指令;… P 多邊形（R 紅色，教師用答案）／T x y 字／D 弧線標邊長 x1 y1 x2 y2 彎度 字／G 角 cx cy r 起訖角度／O 黑點
    f.split(':').slice(4).join(':').split(';').forEach(function (z) {
      var q = z.split(' '), v = q.slice(1).map(Number);
      if (q[0] === 'P' || q[0] === 'R') s += '<polygon points="' + v.join(' ') + '"' + (q[0] === 'R' ? ' stroke="#c00"' : '') + '/>';
      if (q[0] === 'O') s += '<circle cx="' + v[0] + '" cy="' + v[1] + '" r="2.4" fill="#111"/>';
      if (q[0] === 'T') s += tx(v[0] + ' ' + v[1], esc(q.slice(3).join(' ')));
      if (q[0] === 'G') { var R = Math.PI / 180, e = function (d) { return (v[0] + v[2] * Math.cos(d * R)).toFixed(1) + ' ' + (v[1] + v[2] * Math.sin(d * R)).toFixed(1); }; s += '<path stroke-width="1" d="M' + e(v[3]) + 'A' + v[2] + ' ' + v[2] + ' 0 0 1 ' + e(v[4]) + '"/>'; }
      if (q[0] === 'D') { var X = v[2] - v[0], Y = v[3] - v[1], l = Math.sqrt(X * X + Y * Y), cx = (v[0] + v[2]) / 2, cy = (v[1] + v[3]) / 2, mx = cx - Y / l * v[4], my = cy + X / l * v[4], hx = (mx + cx) / 2, hy = (my + cy) / 2; s += '<path stroke-width="1" stroke-dasharray="4 3" d="M' + v[0] + ' ' + v[1] + 'Q' + mx + ' ' + my + ' ' + v[2] + ' ' + v[3] + '"/><rect x="' + (hx - 17) + '" y="' + (hy - 8) + '" width="34" height="16" fill="#fff" stroke="none"/>' + tx(hx + ' ' + hy, esc(q.slice(6).join(' '))); }
    });
    return svg(n, +a[2], s);
  }
  if (a[0] === 'fold') {                                   // 正三角形沿中線對摺
    s = '<path d="M10 80L52 8L94 80Z"/><path stroke-dasharray="4 3" d="M52 8V80"/><path d="M106 48H128M122 43L128 48L122 53"/><path d="M146 8V80H188Z"/>';
    return svg(200, 88, s);
  }
  if (a[0] === 'cong') {                                   // 兩個全等三角形：甲 ABC、乙 DEF
    s = '<path d="M12 62L150 62L98 14Z"/><path d="M12 92L150 92L98 140Z" transform="translate(0,2)"/>';
    return svg(166, 164, s + tx('98 5', 'A') + tx('4 62', 'B') + tx('159 62', 'C') + tx('92 44', '甲') + tx('98 154', 'D') + tx('4 94', 'E') + tx('159 94', 'F') + tx('92 112', '乙'));
  }
  if (a[0] === 'bar' || a[0] === 'lin') {                  // 長條圖 bar:縱軸:最大:每格:名=數,…:橫軸:圖名；折線圖 lin:縱軸:最小:最大:名=數,…:橫軸:圖名
    var L0 = a[0] === 'lin', d = a[4].split(',').map(function (t) { t = t.split('='); return [t[0], +t[1]]; }), W = 46 * d.length + 24, top = +(L0 ? a[3] : a[2]), lo = L0 ? n2(a[2]) : 0, u = L0 ? 22 : 100 / (top / a[3]) * 1.3 / +a[3], y0 = L0 ? 24 + (top - lo) * u + 62 : 24 + top * u, Y = function (v) { return y0 - (L0 ? 62 + (v - lo) * u : v * u); };
    s = '<defs><pattern id="ht" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 0H5" stroke="#111" stroke-width="1.4"/></pattern></defs>';
    for (i = lo; i <= top; i += L0 ? .5 : +a[3]) { s += ln('40 ' + Y(i), (40 + W) + ' ' + Y(i), .8); if (i % 1 === 0) s += '<text x="35" y="' + (Y(i) + 5) + '" text-anchor="end" fill="#111" stroke="none">' + i + '</text>'; }
    if (L0) {
      for (i = 0; i < 3; i++) { s += ln('40 ' + (y0 - i * 11), (40 + W) + ' ' + (y0 - i * 11), .8); if (i % 2 === 0) s += '<text x="35" y="' + (y0 - i * 11 + 5) + '" text-anchor="end" fill="#111" stroke="none">' + i / 2 + '</text>'; }
      [y0 - 34, y0 - 44].forEach(function (y) { for (var p = 'M40 ' + y, k = 0; k < W / 12 - 1; k++) p += 'q3 -5 6 0t6 0'; s += '<path stroke-width="1" d="' + p + '"/>'; });
    }
    s += '<path d="M40 ' + Y(top) + 'V' + y0 + 'H' + (40 + W) + 'V' + Y(top) + '"/>';
    d.forEach(function (t, j) { var X = 40 + 34 + j * 46; if (L0) s += ln(X + ' ' + Y(top), X + ' ' + y0, .8) + '<circle cx="' + X + '" cy="' + Y(t[1]) + '" r="3.4" fill="#111"/>' + (j ? ln((X - 46) + ' ' + Y(d[j - 1][1]), X + ' ' + Y(t[1]), 2) : ''); else s += '<rect x="' + (X - 10) + '" y="' + Y(t[1]) + '" width="20" height="' + (y0 - Y(t[1])) + '" fill="url(#ht)"/>'; s += tx(X + ' ' + (y0 + 14), t[0]); });
    return svg(W + 84, y0 + 44, s + '<text x="4" y="13" fill="#111" stroke="none">' + a[1] + '</text>' + tx((W + 60) + ' ' + (y0 + 14), a[5]) + tx((40 + W / 2) + ' ' + (y0 + 34), a[6], 16));
  }
  if (a[0] === 'grid') {                                   // 空白長條圖 grid:縱軸:最大:名,名…:橫軸
    var g = a[3].split(','), Wg = 78 * g.length, yb = 26 + a[2] * 9.4;
    for (i = 0; i <= +a[2]; i++) s += ln('62 ' + (yb - i * 9.4), (62 + Wg) + ' ' + (yb - i * 9.4), .8);
    for (i = 0; i <= +a[2]; i += 5) s += '<text x="56" y="' + (yb - i * 9.4 + 6) + '" text-anchor="end" fill="#111" stroke="none" font-size="17">' + (i > 5 ? a[5] ? '（<tspan fill="#c00">' + i + '</tspan>）' : '（　）' : i) + '</text>';
    s += '<path d="M62 26V' + yb + 'H' + (62 + Wg) + 'V26"/>';
    if (a[5]) a[5].split(',').forEach(function (v, j) { s += '<rect x="' + (88 + j * 78) + '" y="' + (yb - v * 9.4) + '" width="26" height="' + v * 9.4 + '" fill="#c00" fill-opacity=".35" stroke="#c00"/>'; });
    g.forEach(function (t, j) { s += tx((62 + 39 + j * 78) + ' ' + (yb + 16), t, 17); });
    return svg(62 + Wg + 6, yb + 44, s + '<text x="8" y="16" fill="#111" stroke="none" font-size="17">' + a[1] + '</text><text x="' + (62 + Wg) + '" y="' + (yb + 40) + '" text-anchor="end" fill="#111" stroke="none" font-size="17">' + a[4] + '</text>');
  }
  return '';
}
/* ── 圖結束 ── */
function pct(a, b) { return Math.floor(a / b * 100 + .5); }
function today() { return Math.floor((Date.now() + 288e5) / 864e5); }   // 臺灣日期的日序

/* ── 題目：把相似卷資料轉成一題一頁；格子順序和原卷相同，知識點直接沿用考卷的設定 ── */
function opts(t) { var r = [], m, re = /(?:\(([A-E])\)|([①-⑩])|([甲乙丙丁戊己庚辛])、|([ㄅ-ㄩ])(?=[^ㄅ-ㄩˊˇˋ˙]))\s*([^　\n]+)/g; while ((m = re.exec(t))) r.push([m[1] || m[2] || m[3] || m[4], m[5].trim()]); return r; }
function wid(a) { return /^[A-Z]{2}$/.test(a) ? 'txt' : /^[\d.、]+$/.test(a) ? (a.indexOf('、') > 0 ? 'txt' : 'num') : 'txt'; }
function build(P) {
  var out = [], off = 0;
  P.p.forEach(function (p, si) {
    var sec = P.secs[si], at = off; off += sec.t.length;
    var cell = function (i, a, w, o) { return { i: at + i, tag: sec.t[i], a: String(a), w: w || wid(String(a)), o: o }; };
    var mk = function (k, x) { x.k = k; x.sec = sec.n; out.push(x); return x; };
    if (p.k === 'pass') {
      p.pass.forEach(function (g) {
        var buf = '', last = null;
        (g.join('').match(/[^。！？]+[。！？]?[」』]*/g) || []).forEach(function (l) {
          buf += l; if (!/【\d+:/.test(l)) return;
          last = mk(p.kind, { t: buf, cells: (l.match(/【\d+:/g) || []).map(function (x) { var i = +x.slice(1, -1), c = cell(i, p.it[i].a.split('→').pop()); c.show = p.it[i].a; return c; }) }); buf = '';
        });
        if (buf && last) last.t += buf;
      });
      return;
    }
    if (p.k === 'grp') return group(p, cell, mk);
    var gt = '';
    p.it.forEach(function (q, i) {
      if (!q) return;
      var n = 1, a = String(q.a), t = q.q, j, x = { f: q.f, tb: q.tb, box: q.box }; while (p.it[i + n] === 0) n++;
      if (q.gt) gt = q.gt; if (!q.g) gt = '';
      var many = function (w) { var r = []; for (j = 0; j < n; j++) r.push(cell(i + j, w || '')); return r; };
      var pick = function (o) { x.o = o; x.cells = [cell(i, a, 'sel')]; };
      if (p.k === 'phrase' || p.k === 'make') { x.t = t; x.ref = a; x.cells = many(); return mk('open', x); }
      if (p.k === 'mc') { x.t = t; pick(q.o ? q.o.map(function (z, y) { return [CIRC[y], z]; }) : [['○', '對'], ['✕', '錯']]); return mk('pick', x); }
      if (p.k === 'def') { x.lead = '「' + (t.match(/「(.+?)」/) || [])[1] + '」在這一句是什麼意思？'; x.t = t; pick(opts(gt)); return mk('pick', x); }
      if (p.k === 'cmp') { x.t = t; pick([['＞', '大於'], ['＜', '小於'], ['＝', '等於']]); return mk('pick', x); }
      if (p.k === 'match') { x.t = t; pick(opts(p.bank)); return mk('pick', x); }
      if (p.k === 'setq') { if (gt) x.lead = gt.split('\n')[0]; x.t = t; pick(opts(q.q2 || gt)); return mk('pick', x); }
      if (p.k === 'order') { var l = t.split('\n'); x.t = l[0] + '\n' + l.slice(1).map(function (z, y) { return z.replace(/（　+）/, '【' + y + '】'); }).join('\n'); x.cells = a.split('、').map(function (z, y, r) { return cell(i + y, z, 'sel', r.map(function (_, v) { return String(v + 1); })); }); return mk('cells', x); }
      if (p.k === 'calc') { x.hint = '先在紙上寫直式，再把答案填進來。'; x.t = t.replace(/＝?\s*$/, '＝') + '【0】'; x.cells = [cell(i, a, /÷/.test(t) ? 'div' : 'num')]; return mk('cells', x); }
      // 填充、看圖、應用題
      if (q.box && /^[A-E]$/.test(a)) { x.t = t; x.box = ''; var o = []; q.box.replace(/([A-E]) ([^、\n]+)/g, function (_, c, y) { o.push([c, y]); }); pick(o); return mk('pick', x); }
      if (/^(不)?一樣$/.test(a)) { x.t = t.replace(/（　+）/, ''); pick([['一樣', ''], ['不一樣', '']]); return mk('pick', x); }
      if (n > 1 ? a.split('、').length !== n : !/＝/.test(a) && /[畫繪]/.test(t)) { x.t = t.replace(/\n?　*（　{6,}）長條圖/, ''); x.ref = a; x.cells = many(); return mk('draw', x); }
      if (/＝/.test(a)) {
        var m = a.split('，'); x.t = t.replace(/（　+）/, ''); x.ref = a; x.ex = m[0]; x.br = /括號/.test(t);
        x.ans = m.slice(1).map(function (z) { var y = z.match(/^(\D*)([\d.]+)\s*(.*)$/); return [y[1], y[2], y[3]]; }); x.cells = [cell(i, a)]; return mk('expr', x);
      }
      x.cells = (n > 1 ? a.split('、') : [a]).map(function (z, y) { return cell(i + y, z); });
      var hole = (t.match(/（　+）/g) || []).length, y = 0;
      x.t = hole === n ? t.replace(/（　+）/g, function () { return '【' + y++ + '】'; }) : t + '\n' + x.cells.map(function (_, v) { return '【' + v + '】'; }).join('　');
      mk('cells', x);
    });
  });
  out.forEach(function (o, i) { o.i = i; });
  return out;
}
function group(p, cell, mk) {
  (p.gs || []).forEach(function (g, k) {
    var ids = []; p.it.forEach(function (q, i) { if (q && q.g === k) ids.push(i); });
    if (!ids.length) return;
    var bank = g.bank ? opts(g.bank.join('　')) : null, codes = bank && bank.map(function (o) { return o[0]; }), names = (g.tb || []).slice(1).map(function (r) { return r[0]; });
    var base = function () { return { lead: g.t || '', psg: g.p, f: g.fg, tb: g.f === 'tbl' ? null : g.tb, bank: g.bank }; };
    var c = function (i) { return cell(i, p.it[i].a, bank ? 'sel' : 0, codes); };
    if (g.f === 'box') { var b = base(); b.lead = (p.how || '') + (p.how ? '\n' : '') + b.lead; b.t = ''; b.it = ids.map(function (i) { return p.it[i].q; }); b.cells = ids.map(function (i) { return cell(i, p.it[i].a, 'chk'); }); return mk('box', b); }
    if (g.f === 'cloze' || g.f === 'tbl') {
      var parts;
      if (g.f === 'tbl') parts = [''];
      else if (g.c.some(function (l) { return /^(（\d）|[①-⑩])/.test(l); })) { parts = []; var buf = ''; g.c.forEach(function (l) { buf += (buf ? '\n' : '') + l; if (/【\d+】/.test(l)) { parts.push(buf); buf = ''; } }); }
      else parts = [g.c.join('\n')];
      parts.forEach(function (t) {
        var x = base(), src = g.f === 'tbl' ? JSON.stringify(g.tb) : t, use = [];
        src = src.replace(/【(\d+)】/g, function (_, j) { use.push(ids[+j]); return '【' + (use.length - 1) + '】'; });
        x.cells = use.map(c); if (g.f === 'tbl') { x.t = '{t}'; x.tb = JSON.parse(src); } else x.t = src; mk('cells', x);
      });
      return;
    }
    ids.forEach(function (i) {
      var q = p.it[i], x = base(); x.t = String(q.q).replace(/【】/g, '（　　）');
      if (q.f) x.f = q.f;
      if (g.f === 'wk') { x.hint = '先在紙上算算看，再選答案。'; x.ref = q.a; x.o = names.map(function (n) { return [n, '']; }); x.cells = [cell(i, q.a.split('，').pop(), 'sel')]; }
      else { x.o = q.o ? q.o.map(function (z, y) { return [CIRC[y], z]; }) : bank || []; x.bank = null; x.cells = [cell(i, q.a, 'sel')]; }
      mk('pick', x);
    });
  });
}

/* ── 對答 ── */
function norm(t) { return String(t).replace(/[０-９Ａ-Ｚａ-ｚ．（）＋－×÷＝／＊]/g, function (c) { return { '．': '.', '（': '(', '）': ')', '＋': '+', '－': '-', '×': '*', '÷': '/', '＝': '=', '／': '/', '＊': '*' }[c] || String.fromCharCode(c.charCodeAt(0) - 65248); }).replace(/[xX]/g, '*').replace(/[−–—]/g, '-').replace(/[\s,，]/g, ''); }
function same(a, b) { a = norm(a); b = norm(b); var r = /^(\d+\.?\d*|\.\d+)$/; return a !== '' && (a === b || (r.test(a) && r.test(b) && Math.abs(a - b) < 1e-9)); }
function abc(t) { return String(t).split('').sort().join(''); }
function judge(c, v) {                          // true／false／null＝看不準，請學生自己比對
  if (c.w === 'sel' || c.w === 'chk') return v === c.a;
  if (c.w === 'div') { var x = c.a.split('…'), y = String(v).split('…'); return same(y[0], x[0]) && same(y[1] || '0', x[1] || '0'); }
  if (/^[A-Z]{2}$/.test(c.a)) return abc(norm(v).toUpperCase()) === abc(c.a);   // 對應邊：順序顛倒也算對
  if (/^[\d.]+(、[\d.]+)+$/.test(c.a)) { var s = function (t) { return String(t).split(/[、,，;；\s]+/).map(norm).filter(Boolean).sort().join(); }; return s(v) === s(c.a); }
  if (c.w === 'num') return same(v, c.a);
  return norm(v).replace(/角$/, '') === norm(c.a).replace(/角$/, '') ? true : null;
}
function calc(t) {                             // 只認數字、四則、括號；看不懂回傳 null
  var p = 0, k = t.match(/\d+\.?\d*|\.\d+|[-+*/()]/g) || [];
  if (!k.length || k.join('') !== t) return null;
  function f() { var x = k[p++], v; if (x === '(') { v = s(); if (k[p++] !== ')') throw 0; return v; } if (!/\d/.test(x || '')) throw 0; return +x; }
  function m() { var v = f(); while (k[p] === '*' || k[p] === '/') v = k[p++] === '*' ? v * f() : v / f(); return v; }
  function s() { var v = m(); while (k[p] === '+' || k[p] === '-') v = k[p++] === '+' ? v + m() : v - m(); return v; }
  try { var r = s(); return p === k.length && isFinite(r) ? r : null; } catch (e) { return null; }
}
function nums(t) { return (t.match(/\d+\.?\d*/g) || []).map(Number).sort().join(); }
function expr(my, std, br) {                   // 數字一樣、算出來一樣＝對（交換順序也算）；值一樣但數字不同＝null；題目要括號就要有括號
  var m = norm(my).split('='), s = norm(std).split('='), v = calc(m[0]), w = calc(s[0]);
  if (v === null || Math.abs(v - w) > 1e-9 || (br && !/\(/.test(m[0]))) return false;
  if (m.length > 1 && m[1] !== '' && (s[1].indexOf('…') > 0 ? !/^\d/.test(m[1]) || parseFloat(m[1]) !== parseFloat(s[1]) : Math.abs(parseFloat(m[1]) - w) > 1e-9)) return false;
  return nums(m[0]) === nums(s[0]) ? true : null;
}

/* ── 紀錄與弱點 ── */
function scored(q) { return q.k !== 'open'; }
function weakTags(P) { return Object.keys(P.kp).filter(function (t) { return P.kp[t] < 80; }).sort(function (a, b) { return P.kp[a] - P.kp[b]; }); }
function next1(o, ok, d) { return [ok ? 1 : 0, ok && (!o || o[1] || o[2] < d) ? 1 : 0, d]; }   // o＝這一格作答前的紀錄
function stat(P, qs, c, t) {
  var s = { n: 0, p: 0, ok: 0, all: 0 };
  qs.forEach(function (q) { if (scored(q)) q.cells.forEach(function (x) { if (x.tag !== t) return; s.all++; var r = c[x.i]; if (r) { s.n++; s.p += r[1]; s.ok += r[0]; } }); });
  var min = Math.min(5, s.all);
  s.r = s.n ? pct(s.p, s.n) : 0;
  s.k = !s.all ? 'na' : !s.n ? 'none' : s.n < min ? 'part' : s.all < 3 ? 'few' : s.p / s.n >= .8 ? 'yes' : s.ok / s.n >= .8 ? 'fix' : 'no';
  s.t = { na: '看複習卡練習', none: '還沒練', part: '再做 ' + (min - s.n) + ' 格就能判斷', few: '題數少，先當參考', yes: '✓ 已解決', fix: '已訂正，明天再練一次確認', no: '還沒解決' }[s.k];
  return s;
}
function weakList(P, qs, c) {                  // 沒做過的先、還不算真的會的其次；由最弱的觀念開始各湊滿 5 格，題型平均分散，最多 10 題
  var w = weakTags(P), has = function (q, t) { return q.cells.some(function (x) { return x.tag === t; }); };
  var rk = function (q) { var x = q.cells.map(function (y) { return c[y.i]; }); return x.some(function (y) { return !y; }) ? 0 : x.some(function (y) { return !y[1]; }) ? 1 : 2; };
  var wt = function (q) { return Math.min.apply(null, q.cells.map(function (x) { var i = w.indexOf(x.tag); return i < 0 ? 99 : i; })); };
  var pool = qs.filter(function (q) { return scored(q) && w.some(function (t) { return has(q, t); }); }).sort(function (a, b) { return rk(a) - rk(b) || wt(a) - wt(b) || a.i - b.i; }), out = [];
  w.forEach(function (t) {
    var l = pool.filter(function (q) { return out.indexOf(q) < 0 && rk(q) < 2 && has(q, t); }), n = 0, k, a = l.filter(function (q) { return rk(q) === 0; });
    if (!a.length) a = l;
    var m = Math.min(5, a.length);
    for (k = 0; k < m && n < 5 && out.length < 10; k++) { var q = a[Math.floor(k * a.length / m)]; out.push(q); n += q.cells.length; }
  });
  pool.forEach(function (q) { if (out.length < 10 && out.indexOf(q) < 0) out.push(q); });
  return out.sort(function (a, b) { return a.i - b.i; });
}
function mergeRec(a, b) {                      // a＝這台（含還沒上傳的），b＝雲端
  if (!a || a.n !== b.n) return { n: b.n, c: b.c, pos: b.pos || 0, at: b.at || 0, dirty: {} };
  Object.keys(b.c).forEach(function (i) { var x = a.c[i], y = b.c[i]; if (!x || y[2] > x[2] || (y[2] === x[2] && !a.dirty[i])) { a.c[i] = y; delete a.dirty[i]; } });
  if ((b.at || 0) > (a.at || 0)) { a.pos = b.pos || 0; a.at = b.at; }
  return a;
}

var API = { build: build, judge: judge, expr: expr, same: same, stat: stat, weakList: weakList, weakTags: weakTags, next1: next1, mergeRec: mergeRec, today: today, fig: fig, opts: opts };
if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }

/* ════════ 以下是畫面 ════════ */
var ME = null, ALL = {}, REC = {}, V = {}, app = null, cloud = 'off', timer = 0, busy = false;
var COLOR = { 國語: ['#B23A2E', '#FAEEEC'], 數學: ['#1F5FA8', '#EAF1F9'], 社會: ['#6B4423', '#F4EEE9'] };
function $(q) { return app.querySelector(q); }
function $$(q, f) { Array.prototype.forEach.call(app.querySelectorAll(q), f); }
function secName(q) { return q.sec.replace(/（.*/, ''); }
function tname(t) { return V.P.tags[t][0]; }
function card(P, t) { var u = String(P.tags[t][2] || ''); return /^review\.html\?s=[^"<>\s]+$/.test(u) ? esc(u) : ''; }
function qsOf(P) { return P._qs || (P._qs = build(P)); }
function rec(P) {
  var n = P.secs.reduce(function (a, s) { return a + s.t.length; }, 0), r = REC[P.id];
  if (!r || r.n !== n) r = REC[P.id] = { n: n, c: {}, pos: 0, at: 0, dirty: {} };
  return r;
}
function saveLocal() { try { localStorage.setItem('cw.prac.v1.' + ME.seat, JSON.stringify(REC)); } catch (e) {} }

/* 雲端：代理 pr_pull／pr_push。連不上就只存這台，下次打開再補 */
function call(body, keep) {
  return fetch(ME.url, { method: 'POST', keepalive: !!keep, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
}
function setCloud(s) { cloud = s; var e = app && $('#cs'); if (e) e.textContent = cloudText(); }
function cloudText() { return { on: '☁️ 紀錄已存好，換一台平板也能接著做', wait: '☁️ 正在存紀錄…', off: '📱 紀錄先存在這台，連上網路後會自動補存' }[cloud]; }
function start0(o) {                           // 報告解密後呼叫：{seat, code, url, list:[prac…]}
  if (ME) push(true); clearTimeout(timer); timer = 0; busy = false; // 換人或離開前，先把還沒上傳的送出去
  ME = { seat: o.seat, code: o.code, url: o.url, token: '' }; ALL = {}; REC = {}; cloud = 'off';
  o.list.forEach(function (P) { ALL[P.id] = P; });
  try { REC = JSON.parse(localStorage.getItem('cw.prac.v1.' + ME.seat)) || {}; } catch (e) {}
  if (!o.list.length || !o.url) return;
  pull(0);
}
function pull(n) {
  var me = ME;
  call({ action: 'pr_pull', seat: me.seat, code: me.code }).then(function (r) {
    if (ME !== me) return;
    if (!r.ok) { if (r.retry && n < 3) setTimeout(function () { if (ME === me) pull(n + 1); }, 3000 * (n + 1)); return; }
    me.token = r.token;
    Object.keys(r.recs || {}).forEach(function (id) { if (ALL[id]) { rec(ALL[id]); var b = unpack(r.recs[id]); if (b.n === REC[id].n) REC[id] = mergeRec(REC[id], b); } });
    saveLocal(); setCloud('on'); refresh(); if (V.page === 'home') home(); push();
  }).catch(function () { if (ME === me && n < 3) setTimeout(function () { if (ME === me) pull(n + 1); }, 4000 * (n + 1)); });
}
function unpack(r) { var c = {}; Object.keys(r.c || {}).forEach(function (i) { c[i] = r.c[i]; }); return { n: r.n, c: c, pos: r.pos || 0, at: r.at || 0 }; }
function later() { if (timer) return; timer = setTimeout(function () { timer = 0; push(); }, 6000); }
function push(keep) {
  var me = ME; if (!me || !me.token || (busy && !keep)) return;
  var id = Object.keys(REC).filter(function (x) { return ALL[x] && (Object.keys(REC[x].dirty).length || REC[x].pd); })[0];
  if (!id) return;
  var P = ALL[id], r = REC[id], c = {}, sent = Object.keys(r.dirty), qs = qsOf(P), at = r.at;
  sent.forEach(function (i) { c[i] = r.c[i]; });
  var w = weakTags(P).map(function (t) { var s = stat(P, qs, r.c, t); return [P.tags[t][0], P.kp[t], s.r, s.n, s.t.replace('✓ ', '')]; });
  busy = true; setCloud('wait');
  call({ action: 'pr_push', token: me.token, ex: id, n: r.n, c: c, pos: r.pos, at: at, w: w }, keep).then(function (x) {
    busy = false; if (ME !== me) return;
    if (!x.ok) { if (x.relogin) me.token = ''; setCloud('off'); if (x.retry) later(); return; }
    sent.forEach(function (i) { if (r.c[i] === c[i]) delete r.dirty[i]; }); if (r.at === at) delete r.pd;
    saveLocal(); setCloud('on'); push();
  }).catch(function () { busy = false; if (ME === me) { setCloud('off'); if (!keep) setTimeout(later, 20000); } });
}
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') push(true); });

/* 報告裡的入口卡片 */
function entry(P) {
  if (!P || !ME) return '';
  var r = rec(P), qs = qsOf(P), nd = qs.filter(function (q) { return q.cells.every(function (c) { return r.c[c.i]; }); }).length;
  var w = weakTags(P), y = w.filter(function (t) { return stat(P, qs, r.c, t).k === 'yes'; }).length;
  return '<div class="prac-card no-print" data-prac-card="' + esc(P.id) + '"><div><b>✏️ 線上加強練習</b><span>' + (nd ? '做過 ' + nd + '／' + qs.length + ' 題' + (w.length ? '・' + w.length + ' 個弱點，已經解決 ' + y + ' 個' : '') : '新的題目，考一樣的觀念；做完一題就對答案') + '</span></div><button type="button" data-prac="' + esc(P.id) + '">' + (nd ? '接著練' : '開始練習') + '</button></div>';
}
function refresh() { Array.prototype.forEach.call(document.querySelectorAll('[data-prac-card]'), function (e) { var P = ALL[e.dataset.pracCard]; if (P) e.outerHTML = entry(P); }); }
document.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('[data-prac]'); if (b && ALL[b.dataset.prac]) open(ALL[b.dataset.prac]); });
function open(P) {
  close(); V = { P: P, qs: qsOf(P), page: 'home', back: window.scrollY };
  app = document.createElement('div'); app.className = 'prac no-print'; app.setAttribute('role', 'dialog'); app.setAttribute('aria-modal', 'true'); app.setAttribute('aria-label', '線上加強練習');
  var c = COLOR[P.subj] || ['#4b5563', '#f3f4f6']; app.style.setProperty('--c', c[0]); app.style.setProperty('--l', c[1]);
  document.body.appendChild(app); document.body.classList.add('prac-open');
  history.pushState({ prac: 1 }, ''); home();
}
function close() { if (!app) return; push(true); app.remove(); app = null; document.body.classList.remove('prac-open'); refresh(); window.scrollTo(0, V.back || 0); V = {}; }
window.addEventListener('popstate', function () { if (app) close(); });
function leave() { if (history.state && history.state.prac) history.back(); else close(); }

function paint(h) { app.innerHTML = '<div class="pw">' + h + '</div>'; app.scrollTop = 0; }
function bar(n, r) { return '<div class="kn">' + esc(n) + '</div><div class="kb"><i style="width:' + r + '%;background:' + (r < 60 ? '#D63031' : r < 80 ? '#E67E22' : '#10AC84') + '"></i></div><div class="kp">' + r + '%</div>'; }
function cardA(t) { var u = card(V.P, t); return u ? '<a class="cb" href="' + u + '" target="_blank" rel="noopener">👉 複習卡</a>' : ''; }
function weakRow(t) {
  var s = stat(V.P, V.qs, rec(V.P).c, t);
  return '<li class="' + s.k + '"><div class="rt"><b>' + esc(tname(t)) + '</b><span class="st">' + s.t + '</span></div><div class="cmp">考卷 ' + V.P.kp[t] + '%' + (s.n ? ' → 練習 <b>' + s.r + '%</b>（' + s.n + ' 格裡真的會 ' + s.p + ' 格）' : '') + '</div>' +
    (s.k === 'no' || s.k === 'fix' ? '<div class="tp">💡 ' + bpm(V.P.tags[t][1]) + '</div>' : '') + (s.k === 'yes' ? '' : cardA(t) + (s.all ? ' <button type="button" data-tag="' + esc(t) + '">練這一類</button>' : '')) + '</li>';
}
function weakBox() {
  var w = weakTags(V.P), c = rec(V.P).c, y = w.filter(function (t) { return stat(V.P, V.qs, c, t).k === 'yes'; }).length;
  if (!w.length) return '';
  return '<h3>📌 我的弱點解決了嗎？</h3><p class="vd">' + (y === w.length ? '🎉 ' + w.length + ' 個弱點都解決了！' : w.length + ' 個弱點，已經解決 ' + y + ' 個') + '</p><ul class="rl">' + w.map(weakRow).join('') + '</ul>';
}
function doneQ(q) { var c = rec(V.P).c; return q.cells.every(function (x) { return c[x.i]; }); }
function allFrom() {                            // 整份練習從哪一題接著做
  var pos = rec(V.P).pos || 0, k = V.qs.findIndex(function (q, i) { return i >= pos && !doneQ(q); });
  if (k < 0) k = V.qs.findIndex(function (q) { return !doneQ(q); });
  return k < 0 ? (pos < V.qs.length ? pos : 0) : k;
}
function home() {
  V.page = 'home'; V.res = {};
  var P = V.P, all = V.qs, nd = all.filter(doneQ).length, w = weakTags(P), wl = weakList(P, all, rec(P).c), k = allFrom();
  paint('<div class="top"><button type="button" class="back" data-x>✕ 回學習報告</button><b>✏️ 線上加強練習</b></div><h2>' + esc(P.name) + '</h2>' +
    '<div class="kps">' + Object.keys(P.kp).sort(function (a, b) { return P.kp[a] - P.kp[b]; }).map(function (t) { return bar(tname(t), P.kp[t]); }).join('') + '</div>' +
    (wl.length ? '<button type="button" class="go" data-go="weak"><b>⭐ 先練我的弱點</b><span>' + w.slice(0, 3).map(tname).map(esc).join('、') + '｜這次 ' + wl.length + ' 題</span></button>' : '') +
    '<button type="button" class="go alt" data-go="all"><b>📄 ' + (nd === all.length ? (k ? '再做一次整份（從第 ' + (k + 1) + ' 題接著做）' : '再做一次整份') : nd ? '接著做整份練習：第 ' + (k + 1) + ' 題' : '整份練習') + '</b><span>共 ' + all.length + ' 題，做過 ' + nd + ' 題。可以隨時離開，下次接著做</span></button>' +
    '<details><summary>只練某一類</summary><div class="cls">' + Object.keys(P.tags).filter(function (t) { return byTag(t).length; }).map(function (t) { return '<button type="button" data-tag="' + esc(t) + '">' + esc(tname(t)) + '</button>'; }).join('') + '</div></details>' +
    (nd ? weakBox() : '') + '<p class="mut" id="cs">' + cloudText() + '</p><p class="mut">不計分、不排名，也不會改變考卷成績；老師看得到練習結果。</p>');
  $('[data-x]').onclick = leave;
  $$('[data-go]', function (b) { b.onclick = function () { if (b.dataset.go === 'weak') start(wl, 'weak'); else start(V.qs, 'all'); }; });
  tagButtons();
}
function byTag(t) { return V.qs.filter(function (q) { return scored(q) && q.cells.some(function (c) { return c.tag === t; }); }); }
function tagButtons() { $$('[data-tag]', function (b) { b.onclick = function () { start(byTag(b.dataset.tag), 'tag'); }; }); }
function start(list, mode) { V.list = list; V.mode = mode; V.res = {}; V.i = mode === 'all' ? allFrom() : 0; quiz(); }
function setPos(p) { var r = rec(V.P); r.pos = p; r.at = Date.now(); r.pd = 1; saveLocal(); }

function table(q, f) { var r = q.tb; return '<div class="tw"><table class="gt">' + r.map(function (c) { return '<tr>' + c.map(function (t, i) { return '<td' + (c.length < r[0].length && !i ? ' colspan="' + (r[0].length - c.length + 1) + '"' : '') + '>' + (t === '/' ? '' : f(t)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>'; }
function widget(q, j) {
  var c = q.cells[j], l = ' data-i="' + j + '" aria-label="第 ' + (j + 1) + ' 格"';
  if (c.w === 'sel') return '<select' + l + '><option value="">？</option>' + c.o.map(function (o) { return '<option>' + o + '</option>'; }).join('') + '</select>';
  if (c.w === 'div') return '<span class="nw">商<input' + l + ' inputmode="decimal" autocomplete="off"></span> <span class="nw">餘<input data-r="' + j + '" aria-label="餘數" inputmode="decimal" autocomplete="off" placeholder="沒有就空著"></span>';
  return '<input' + l + (c.w === 'num' ? ' inputmode="decimal"' : '') + ' autocomplete="off" autocapitalize="off">';
}
function holes(q, h) { return h.replace(/【(\d+)】/g, function (_, j) { return widget(q, +j); }); }
function passage(q, show) {
  return rich(q.t).replace(/【(\d+):(.*?)\|(.+?)】/g, function (_, i, s) { s = s.replace(/<[^>]+>/g, ''); return q.k === 'zh' ? '<span class="tg">「' + s + '」</span>' : show ? '<span class="tg">' + s + '</span>' : s; });
}
function quiz() {
  V.page = 'quiz'; V.prev = {}; var q = V.list[V.i], c0 = rec(V.P).c, b = '', t;
  q.cells.forEach(function (c) { V.prev[c.i] = c0[c.i]; });
  var ds = V.ds = q.k === 'draw' && root.PracticeDraw ? root.PracticeDraw.spec(q) : null;   // 認得的畫圖題在畫面上畫，其他照舊畫在紙上
  var f = q.f && !ds ? '<div class="fig">' + fig(q.f) + '</div>' : '', last = V.i === V.list.length - 1;
  t = q.k === 'zh' || q.k === 'fix' ? passage(q, false) : rich(q.t);
  if (q.k === 'cells') t = holes(q, t);
  if (q.tb) { var tb = table(q, function (x) { return holes(q, rich(x)); }); t = t.indexOf('{t}') >= 0 ? t.replace('{t}', tb) : tb + t; }
  if (q.box) t += '<div class="bx">' + rich(q.box) + '</div>';
  t = t.indexOf('{f}') >= 0 ? t.replace('{f}', f) : q.psg || q.lead ? f + t : t + f;
  var pre = (q.lead ? '<div class="lead">' + rich(q.lead) + '</div>' : '') + (q.psg ? '<div class="psg">' + q.psg.map(function (x) { return '<p>' + rich(x) + '</p>'; }).join('') + '</div>' : '') + (q.bank ? '<div class="bx">' + q.bank.map(rich).join('<br>') + '</div>' : '');
  if (q.hint) b += '<p class="mut">' + q.hint + '</p>';
  if (q.k === 'pick') b += '<div class="opts' + (q.o.every(function (o) { return o[1].length < 3; }) ? ' row' : '') + '" role="radiogroup" aria-label="選項">' + q.o.map(function (o) { return '<button type="button" role="radio" aria-checked="false" data-o="' + esc(o[0]) + '"><b>' + esc(o[0]) + '</b>' + (o[1] ? '<span>' + rich(o[1]) + '</span>' : '') + '</button>'; }).join('') + '</div>';
  if (q.k === 'box') b += '<div class="opts">' + q.it.map(function (x, j) { return '<button type="button" role="checkbox" aria-checked="false" data-k="' + j + '"><b class="ck"></b><span>' + rich(x) + '</span></button>'; }).join('') + '</div>';
  if (q.k === 'expr') b += '<div class="ex"><label>算式 <input data-i="0" class="w" autocomplete="off" placeholder="例：(8＋4)×2＝24"></label><div class="keys">' + ['＋', '－', '×', '÷', '(', ')', '＝'].map(function (c) { return '<button type="button" data-key="' + c + '">' + c + '</button>'; }).join('') + '</div>' + q.ans.map(function (a, j) { return '<label>' + (a[0] ? esc(a[0]) : j ? '' : '答案') + ' <input data-i="' + (j + 1) + '" inputmode="decimal" autocomplete="off"> ' + esc(a[2]) + '</label>'; }).join('') + '</div>';
  if (q.k === 'open') b += '<textarea rows="3" aria-label="作答" placeholder="在這裡寫，或寫在紙上"></textarea>';
  if (ds) b += '<div id="dw"></div>'; else if (q.k === 'draw') b += '<p class="mut">這題要用尺，請畫在紙上，畫好再對答案。</p>';
  if (q.k === 'zh' || q.k === 'fix') b += '<p class="mut">' + (q.k === 'zh' ? '看到注音就寫國字，看到國字就寫注音。' : '找出 ' + q.cells.length + ' 個錯字，在格子裡寫出正確的字。') + '用手指寫在格子裡；不方便寫，就寫在紙上。</p><div class="pads">' + q.cells.map(function (_, i) { return '<div class="padw"><canvas width="240" height="240" data-p="' + i + '" aria-label="第 ' + (i + 1) + ' 個字的書寫格"></canvas><button type="button" class="clr" data-c="' + i + '">擦掉</button></div>'; }).join('') + '</div>';
  paint('<div class="top"><button type="button" class="back" data-x>✕ 先離開</button><div class="kb"><i style="width:' + pct(V.i, V.list.length) + '%"></i></div><span>第 ' + (V.i + 1) + '／' + V.list.length + ' 題</span></div>' +
    '<div class="sec">' + esc(secName(q)) + '</div>' + pre + '<div class="qt">' + t + '</div>' + b + '<div id="fb" aria-live="polite"></div><div class="act"><button type="button" id="ck" class="go c">對答案</button>' + (ds ? '<button type="button" class="gv">不會畫，直接看正確的圖</button>' : '') + '</div>');
  V.dr = ds && root.PracticeDraw.mount($('#dw'), ds, function () { $('#fb').innerHTML = ''; });
  if (ds) $('.gv').onclick = function () { check(q, last, true); };
  $('[data-x]').onclick = function () { if (Object.keys(V.res).length) result(true); else home(); };
  $$('[data-o]', function (x) { x.onclick = function () { $$('[data-o]', function (y) { y.setAttribute('aria-checked', y === x); }); $('#fb').innerHTML = ''; }; });
  $$('[data-k]', function (x) { x.onclick = function () { x.setAttribute('aria-checked', x.getAttribute('aria-checked') !== 'true'); $('#fb').innerHTML = ''; }; });
  $$('[data-key]', function (x) { x.onclick = function () { var n = $('input[data-i="0"]'); n.setRangeText(x.dataset.key, n.selectionStart, n.selectionEnd, 'end'); n.focus(); }; });
  $$('canvas', pad);
  $$('input', function (x) { x.onkeydown = function (ev) { if (ev.key === 'Enter' && !ev.isComposing && $('#ck')) { ev.preventDefault(); check(q, last); } }; });
  $('#ck').onclick = function () { check(q, last); };
}
function pad(c) {
  var x = c.getContext('2d'), on = false;
  var grid = function () { x.clearRect(0, 0, 240, 240); x.setLineDash([8, 8]); x.lineWidth = 1.5; x.strokeStyle = '#d9cfc0'; x.beginPath(); x.moveTo(120, 0); x.lineTo(120, 240); x.moveTo(0, 120); x.lineTo(240, 120); x.stroke(); x.setLineDash([]); };
  var at = function (e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 240 / r.width, (e.clientY - r.top) * 240 / r.height]; };
  grid();
  c.onpointerdown = function (e) { if (c.dataset.lock) return; on = true; try { c.setPointerCapture(e.pointerId); } catch (z) {} var p = at(e); x.beginPath(); x.moveTo(p[0], p[1]); x.lineWidth = 9; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#2d3436'; };
  c.onpointermove = function (e) { if (!on) return; var p = at(e); x.lineTo(p[0], p[1]); x.stroke(); };
  c.onpointerup = c.onpointercancel = function () { on = false; };
  $('[data-c="' + c.dataset.p + '"]').onclick = grid;
}
function tip(t) { return '<div class="tip">💡 <b>' + esc(tname(t)) + '</b>：' + bpm(V.P.tags[t][1]) + ' ' + cardA(t).replace(' class="cb"', '') + '</div>'; }
function warn(t) { $('#fb').innerHTML = '<div class="warn">' + t + '</div>'; }
function put(c, ok, my, self) {
  var r = rec(V.P); r.c[c.i] = next1(V.prev[c.i], ok, today()); r.dirty[c.i] = 1; r.at = Date.now();
  V.res[c.i] = { ok: ok ? 1 : 0, my: my || '', self: self }; saveLocal(); later();
}
function show(q, c) { if (c.show) return c.show; if (c.w === 'chk') return c.a === '勾' ? '要打勾' : '不打勾'; var o = q.k === 'pick' && q.o.filter(function (z) { return z[0] === c.a; })[0]; return o ? o[0] + (o[1] ? '　' + o[1] : '') : q.k === 'expr' ? q.ref : c.a.replace('…', ' 餘 '); }
function list(r) { var li = function (c) { return function (x) { return '<li class="' + c + '">' + esc(x) + '</li>'; }; }; return '<ul>' + r.good.map(li('g')).join('') + r.bad.map(li('')).join('') + '</ul>'; }
function check(q, last, give) {
  var get = function (k, i) { var x = $('[data-' + k + '="' + i + '"]'); return x ? x.value.trim() : ''; }, mine = [], mk, part = '', dr;
  if (q.k === 'open') {
    q.cells.forEach(function (c) { put(c, 1, ''); });
    $('#fb').innerHTML = '<div class="fb ref"><b>參考寫法</b><br>' + rich(q.ref) + '</div><p class="mut">這題沒有標準答案，不算進弱點。檢查一下：句子通順嗎？有照題目的句型嗎？</p>'; return next(last);
  }
  if (q.k === 'pick') { var x = $('[data-o][aria-checked="true"]'); if (!x) return warn('先選一個答案。'); mine = [x.dataset.o]; mk = [judge(q.cells[0], mine[0])]; }
  else if (q.k === 'box') { $$('[data-k]', function (y) { mine.push(y.getAttribute('aria-checked') === 'true' ? '勾' : '不勾'); }); if (mine.indexOf('勾') < 0) return warn('把正確的都打勾。'); mk = q.cells.map(function (c, i) { return judge(c, mine[i]); }); }
  else if (q.k === 'expr') {
    if (!get('i', 0) || q.ans.some(function (_, j) { return !get('i', j + 1); })) return warn(q.ans.length ? '算式和答案都要寫。' : '先寫出算式。');
    var e = expr(get('i', 0), q.ex, q.br), n = q.ans.every(function (a, j) { return same(get('i', j + 1), a[1]); });
    mine = [get('i', 0) + q.ans.map(function (a, j) { return '，' + a[0] + get('i', j + 1) + a[2]; }).join('')];
    mk = [!n || e === false ? false : e]; part = e === false && n && q.ans.length ? '答案對了，再看看算式' + (q.br && !/[(（]/.test(get('i', 0)) ? '：題目要用括號。' : '。') : e && !n ? '算式對了，再算一次答案。' : e === null && n ? '你的算法和參考寫法不一樣，算出來的答案相同。' : '';
  } else if (q.k === 'cells') {
    mine = q.cells.map(function (c, i) { var v = get('i', i); return c.w === 'div' && v ? v + (get('r', i) ? '…' + get('r', i) : '') : v; });
    if (mine.some(function (m) { return !m; })) return warn('每一格都要填。'); mk = q.cells.map(function (c, i) { return judge(c, mine[i]); });
  } else if (V.dr) { dr = V.dr.grade(give); if (dr.warn) return warn(dr.warn); mk = dr.mk; mine = dr.mine; }
  else mk = q.cells.map(function () { return null; });
  $$('canvas', function (c) { c.dataset.lock = 1; }); $$('.clr', function (b) { b.hidden = true; });
  if (q.k === 'zh' || q.k === 'fix') $('.qt').innerHTML = passage(q, true);
  q.cells.forEach(function (c, i) { if (mk[i] !== null) put(c, mk[i], mine[i]); });
  $$('[data-o]', function (b) { b.disabled = true; if (b.dataset.o === q.cells[0].a) b.classList.add('ok'); else if (b.getAttribute('aria-checked') === 'true') b.classList.add('no'); });
  $$('[data-k]', function (b) { b.disabled = true; var i = +b.dataset.k; b.classList.add(mk[i] ? 'ok' : 'no'); b.classList.add(q.cells[i].a === '勾' ? 'yy' : 'nn'); });
  $$('input,select', function (n2) { n2.disabled = true; var i = n2.dataset.i || n2.dataset.r; if (q.k === 'cells' && mk[i] !== null) n2.classList.add(mk[i] ? 'ok' : 'no'); });
  $$('[data-key]', function (n3) { n3.disabled = true; });
  var bad = q.cells.filter(function (_, i) { return mk[i] === false; }), self = q.cells.map(function (_, i) { return i; }).filter(function (i) { return mk[i] === null; }), h = '';
  if (dr) h = '<div class="fb ' + (dr.bad.length ? 'no' : 'ok') + '"><b>' + (dr.bad.length ? '這題再看一下' : self.length ? '其他都對了，再看圖名' : '答對了') + (mk.length > 1 ? '　對 ' + mk.filter(Boolean).length + '／' + mk.length + ' 格' : '') + '</b>' + list(dr) + (dr.bad.length ? '<p class="mut">綠色虛線是正確的' + (V.ds.k === 'bar' ? '長條' : '圖') + '。</p>' : '') + '</div>';
  else if (bad.length) h = '<div class="fb no"><b>這題再想一下</b>' + (part ? '<br>' + part : '') + '<br>正確答案：<strong>' + rich(q.k === 'box' ? '綠色框標「要打勾」的' : (q.cells.length > 1 ? q.cells : bad).map(function (c) { return show(q, c); }).join('、')) + '</strong>' + (q.k === 'pick' && q.ref ? '<br>' + rich(q.ref) : '') + '</div>';
  else if (!self.length) h = '<div class="fb ok"><b>答對了</b>' + (q.ref ? '<br>參考寫法：' + rich(q.ref) : '') + '</div>';
  if (!self.length) { $('#fb').innerHTML = h + (bad.length ? tip(bad[0].tag) : ''); return next(last); }
  // 自己對：國字注音、改錯字、畫在紙上的圖、圖名、看不準的文字答案與算法
  var one = q.k === 'draw' && !dr;
  h += '<div class="fb ref">' + (part ? part + '<br>' : '') + '<b>' + (dr ? '圖名和參考寫法比一比，意思一樣嗎？' : '和正確答案比一比，' + (one ? '畫對了嗎？' : '寫對了嗎？')) + '</b>' + (one ? [0] : self).map(function (i) { var c = q.cells[i]; return '<div class="sf"><span class="' + (one || dr || q.k === 'expr' ? 'md' : 'big') + '">' + rich(dr ? dr.self.ref : one || q.k === 'expr' ? q.ref : c.a) + '</span>' + (q.k === 'fix' ? '<span class="mut">' + esc(c.show) + '</span>' : '') + '<span class="sb"><button type="button" data-s="' + i + '" data-v="1">' + (one ? '都畫對了' : '我寫對了') + '</button><button type="button" data-s="' + i + '" data-v="0">' + (one ? '有地方不對' : '我寫錯了') + '</button></span></div>'; }).join('') + '</div><div id="t2"></div>';
  $('#fb').innerHTML = h; $('.act').innerHTML = '';
  var got = {}, need = one ? 1 : self.length;
  $$('[data-s]', function (b) { b.onclick = function () {
    var i = +b.dataset.s, v = +b.dataset.v; got[i] = v; $$('[data-s="' + i + '"]', function (z) { z.classList.toggle('on', z === b); });
    (one ? q.cells : [q.cells[i]]).forEach(function (c) { put(c, v, mine[i] || '', 1); });
    if (Object.keys(got).length === need) { var z = bad.concat(self.filter(function (y) { return got[y] === 0; }).map(function (y) { return q.cells[y]; })); $('#t2').innerHTML = z.length ? tip(z[0].tag) : ''; next(last); }
  }; });
}
function next(last) {
  if (V.mode === 'all') setPos(last ? 0 : V.i + 1);
  $('.act').innerHTML = '<button type="button" id="nx" class="go c">' + (last ? '看練習結果' : '下一題 →') + '</button>';
  $('#nx').onclick = function () { if (last) result(); else { V.i++; quiz(); } }; $('#nx').focus({ preventScroll: true }); $('#nx').scrollIntoView({ block: 'nearest' });
}

/* ── 練習結果 ── */
function result(mid) {
  V.page = 'result'; push();
  var P = V.P, g = {}, n = 0, ok = 0, sf = 0, bad = [], op = 0;
  V.list.forEach(function (q) {
    var miss = false;
    q.cells.forEach(function (c) { var r = V.res[c.i]; if (!r) return; if (!scored(q)) { op++; return; } var t = g[c.tag] = g[c.tag] || [0, 0]; t[1]++; n++; if (r.self) sf++; if (r.ok) { t[0]++; ok++; } else miss = true; });
    if (miss) bad.push(q);
  });
  var ts = Object.keys(g).filter(function (t) { return P.kp[t] >= 80; });
  var row = function (t) { var x = g[t], r = pct(x[0], x[1]); return '<li class="' + (r >= 80 ? '' : 'fix') + '"><div class="rt"><b>' + esc(tname(t)) + '</b><span class="st">' + (r >= 80 ? '維持得很好' : x[1] < 3 ? '題數少，先當參考' : '這次錯比較多，要留意') + '</span></div><div class="cmp">考卷 ' + P.kp[t] + '% → 這次 <b>' + r + '%</b>（對 ' + x[0] + '／' + x[1] + ' 格）</div>' + (r < 80 ? cardA(t) : '') + '</li>'; };
  var one = function (q) { return '<li><span>' + esc(secName(q)) + '</span> ' + q.cells.filter(function (c) { return V.res[c.i] && !V.res[c.i].ok; }).slice(0, q.k === 'draw' ? 1 : 99).map(function (c) { var m = V.res[c.i].my; return (q.k === 'draw' ? (m && q.cells.length === 1 ? '我畫的：' + esc(m) + '，' : '') : m ? '我寫 ' + esc(m) + '，' : '') + '正確 <b>' + rich(q.k === 'draw' ? q.ref : show(q, c)) + '</b>'; }).join('；') + '</li>'; };
  paint('<div class="top"><button type="button" class="back" data-x>✕ 回學習報告</button><b>✏️ 練習結果</b></div><h2 class="rh">' + (n ? '答對 ' + ok + '／' + n + ' 格' : '這次只做了自由作答的題目') + '</h2><p class="mut">' + esc(P.name) + (sf ? '｜其中 ' + sf + ' 格是自己對的' : '') + (op ? '｜另有 ' + op + ' 格自由作答，不算進來' : '') + '</p>' +
    (mid && V.mode === 'all' ? '<p class="keep">🔖 已記住做到這裡，下次從第 ' + (allFrom() + 1) + ' 題接著做。</p>' : '') + '<p class="mut" id="cs">' + cloudText() + '</p>' +
    weakBox() + (ts.length ? '<h3>原本就會的觀念</h3><ul class="rl">' + ts.map(row).join('') + '</ul>' : '') +
    (bad.length ? '<h3>這次錯的題目</h3><ul class="wl">' + bad.map(one).join('') + '</ul><button type="button" class="go c" id="again">只重做錯的 ' + bad.length + ' 題</button>' : '') + '<button type="button" class="go alt c" id="bk">選其他練習</button>');
  $('[data-x]').onclick = leave; $('#bk').onclick = home; if ($('#again')) $('#again').onclick = function () { start(bad, 'again'); };
  tagButtons();
}
root.Practice = { init: start0, entry: entry, _t: { api: API, get V() { return V; }, get REC() { return REC; }, get app() { return app; }, open: open, start: start, quiz: quiz, home: home, result: result, push: push } };
})(typeof window !== 'undefined' ? window : this);
