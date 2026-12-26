// 觀念複習卡第二版（老師 2026-12-25 定案）：排版與圖形工具。內容寫在同資料夾的 math.js 等檔，由 review.js 載入。
// 文字記號：| 可換行處；{ } 關鍵詞黃底；[a/b]、[n_a/b] 直式分數；~0~ 劃掉
const fr=(a,b)=>`<span class="fr"><i>${a}</i><i>${b}</i></span>`;
const inl=x=>x.replace(/\[(\d+)_(\d+)\/(\d+)\]/g,(m,n,a,b)=>n+fr(a,b)).replace(/\[(\d+)\/(\d+)\]/g,(m,a,b)=>fr(a,b)).replace(/~(.+?)~/g,"<s>$1</s>").replace(/{(.+?)}/g,"<mark>$1</mark>");
// 分段處剛好是「數字＋國字」時補空隙；¶＝一定換行
const t=s=>s.replace(/{[^}]*}/g,x=>x.replace(/\|/g,"}|{")).replace(/([0-9A-Za-z]}?)\|(?={?[\u4e00-\u9fff])/g,"$1\u00a0|").replace(/([\u4e00-\u9fff]}?)\|(?={?[0-9A-Za-z])/g,"$1\u00a0|").split("¶").map(l=>l.split("|").map(x=>`<span class="w">${inl(x)}</span>`).join("")).join("<br>");
const p=(s,c="")=>`<p class="${c}">${t(s)}</p>`;
const big=s=>p(s,"big");
const row=(pic,...ps)=>`<div class="row"><div class="pic ${pic[0]=="<"?"":"e"}">${pic}</div><div>${ps.join("")}</div></div>`;
const box=(pic,...ps)=>`<div class="box">${pic?`<div class="pic">${pic}</div>`:""}${ps.join("")}</div>`;
const two=(...b)=>`<div class="two">${b.join("")}</div>`;
const fig=(svg,...ps)=>`<div class="box one1">${svg}${ps.join("")}</div>`;
const tip=s=>`<div class="tip">${t(s)}</div>`;
const eq=s=>`<div class="eqr">${t(s)}</div>`;
const down=`<div class="arrow">⬇</div>`;
const li=(...a)=>a.map((s,i)=>`<div class="step"><b class="n">${i+1}</b><p>${t(s)}</p></div>`).join("");
const good=s=>`<div class="gb g"><b>✓</b><p>${t(s)}</p></div>`,bad=s=>`<div class="gb b"><b>✗</b><p>${t(s)}</p></div>`;
// 位值表：hi＝標黃的欄；split＝從哪一欄前面畫粗線
const pv=(labs,rows,hi=[],split=-1)=>`<table class="pv"><tr>${labs.map((l,i)=>`<th class="${i===split?"sp":""} ${l==="."?"dt":""}">${l}</th>`).join("")}</tr>${rows.map(r=>`<tr>${[...r].map((d,i)=>`<td class="${hi.includes(i)?"hi":""} ${i===split?"sp":""}">${d}</td>`).join("")}</tr>`).join("")}</table>`;
const BIG8=["千萬","百萬","十萬","萬","千","百","十","一"];
// 直式：一格一個字、靠右對齊；"-" 是橫線；[直式, 註解]
const col=rows=>{const cells=a=>{let hi=false;const cs=[];for(const ch of a){if(ch==="{")hi=true;else if(ch==="}")hi=false;else cs.push(`<td class="${hi?"hi":""} ${ch==="."?"dot":""}">${ch}</td>`)}return cs};
  const all=rows.map(r=>r==="-"?null:cells([].concat(r)[0])),n=Math.max(...all.map(c=>c?c.length:0));
  return `<table class="col">${rows.map((r,i)=>all[i]?`<tr>${"<td></td>".repeat(n-all[i].length)}${all[i].join("")}<td class="note">${[].concat(r)[1]||""}</td></tr>`:`<tr class="ln"><td colspan="${n}"><hr></td></tr>`).join("")}</table>`};
// 單位分欄（公里｜公尺）
const ut=(heads,rows)=>`<table class="ut"><tr><th></th>${heads.map(h=>`<th>${h}</th>`).join("")}</tr>${rows.map(r=>`<tr class="${r[0]==="＝"?"sum":""}"><td>${r[0]}</td>${r.slice(1).map(x=>`<td>${inl(x)}</td>`).join("")}</tr>`).join("")}</table>`;
const S=(w,h,g)=>`<svg viewBox="0 0 ${w} ${h}">${g}</svg>`;
const T=(x,y,s,o={})=>`<text x="${x}" y="${y}" font-size="${o.s||18}" font-weight="700" fill="${o.f||"#2b2b2b"}" text-anchor="${o.a||"middle"}" dominant-baseline="central">${s}</text>`;
const C="var(--c)",YL="#ffe27a",BL="#cfe6ff",OR="#d2691e";
const pt=(cx,cy,r,d)=>[cx+r*Math.cos(d*Math.PI/180),cy-r*Math.sin(d*Math.PI/180)]; // 數學角度，逆時針
const f1=a=>a.map(x=>x.toFixed(1)).join(" ");
const sector=(cx,cy,r,a,b,f=YL)=>`<path d="M${cx} ${cy}L${f1(pt(cx,cy,r,a))}A${r} ${r} 0 ${b-a>180?1:0} 0 ${f1(pt(cx,cy,r,b))}Z" fill="${f}" stroke="#2b2b2b" stroke-width="1.5"/>`;
const ray=(cx,cy,r,d,c=C)=>`<path d="M${cx} ${cy}L${f1(pt(cx,cy,r,d))}" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>`;
// 依真實角度畫三角形：B 左下、C 右下、A 上
function tri(B,C_,o={}){
  const r=Math.PI/180,A=180-B-C_,W=o.W||112,H=o.H||84,m=o.m??8,ab=Math.sin(C_*r)/Math.sin(A*r);
  const P={B:[0,0],C:[1,0],A:[ab*Math.cos(B*r),ab*Math.sin(B*r)]},ks=["A","B","C"];
  const xs=ks.map(k=>P[k][0]),x0=Math.min(...xs),x1=Math.max(...xs),h=P.A[1],s=Math.min((W-2*m)/(x1-x0),(H-2*m)/h);
  const ox=(W-s*(x1-x0))/2,oy=(H+s*h)/2;for(const k of ks)P[k]=[ox+(P[k][0]-x0)*s,oy-P[k][1]*s];
  const deg={A,B,C:C_},u=(a,b)=>{const d=[b[0]-a[0],b[1]-a[1]],l=Math.hypot(...d);return[d[0]/l,d[1]/l]};let g="";
  for(const k of ks){const c=o[k];if(!c)continue;const[a,b]=ks.filter(x=>x!==k),v=P[k],d1=u(v,P[a]),d2=u(v,P[b]),R=c.r||16,at=(d,n)=>[v[0]+d[0]*n,v[1]+d[1]*n],p1=at(d1,R),p2=at(d2,R);
    if(deg[k]===90){const q=[p1[0]+d2[0]*R,p1[1]+d2[1]*R];g+=`<path d="M${v}L${p1}L${q}L${p2}Z" fill="${c.f||YL}" stroke="#2b2b2b" stroke-width="1.5"/>`}
    else{const cr=(p1[0]-v[0])*(p2[1]-v[1])-(p1[1]-v[1])*(p2[0]-v[0]);g+=`<path d="M${v}L${p1}A${R} ${R} 0 0 ${cr>0?1:0} ${p2}Z" fill="${c.f||YL}" stroke="#2b2b2b" stroke-width="1.5"/>`}
    if(c.t){const bi=u([0,0],[d1[0]+d2[0],d1[1]+d2[1]]),q=at(bi,c.d||R+14);g+=T(q[0],q[1],c.t,{s:c.s||16})}}
  g=(o.fill?`<path d="M${P.A}L${P.B}L${P.C}Z" fill="${o.fill}"/>`:"")+g+`<path d="M${P.A}L${P.B}L${P.C}Z" fill="none" stroke="${o.c||C}" stroke-width="3" stroke-linejoin="round"/>`;
  for(const e of o.tick||[]){const a=P[e[0]],b=P[e[1]],d=u(a,b),q=[(a[0]+b[0])/2,(a[1]+b[1])/2],n=[-d[1]*7,d[0]*7];g+=`<path d="M${q[0]-n[0]} ${q[1]-n[1]}L${q[0]+n[0]} ${q[1]+n[1]}" stroke="${OR}" stroke-width="4"/>`}
  for(const[e,s2,dx,dy]of o.lab||[]){const a=P[e[0]],b=P[e[1]];g+=T((a[0]+b[0])/2+dx,(a[1]+b[1])/2+dy,s2,{s:20,f:C})}
  for(const[k,s2,dx,dy]of o.vt||[])g+=T(P[k][0]+dx,P[k][1]+dy,s2,{s:20});
  return o.raw?g:S(W,H,g)}
const fold=S(112,92,`<rect x="16" y="6" width="80" height="80" fill="#fff" stroke="#999" stroke-width="2" stroke-dasharray="5 4"/><path d="M16 6V86H96Z" fill="#fff8dc" stroke="${C}" stroke-width="3" stroke-linejoin="round"/><path d="M16 74H28V86" fill="none" stroke="#2b2b2b" stroke-width="2"/>`+T(27,46,"45",{s:14})+T(63,78,"45",{s:14})+T(39,66,"90",{s:14}));
// 角：直角、平角、周角
const ang=(d,W=112,H=84)=>{if(d===360)return S(W,H,`<circle cx="${W/2}" cy="${H/2}" r="24" fill="${YL}" stroke="#2b2b2b" stroke-width="1.5"/>`+ray(W/2,H/2,46,0));
  const cx=d===180?W/2:26,cy=H-14;return S(W,H,(d===90?`<path d="M${cx} ${cy}h18v-18h-18Z" fill="${YL}" stroke="#2b2b2b" stroke-width="1.5"/>`:sector(cx,cy,22,0,d))+ray(cx,cy,d===180?50:66,0)+ray(cx,cy,d===180?50:62,d))};
// 相鄰兩角：a 在左（上）、b 在右（下）
const adj=(a,b,la,lb)=>{const st=a+b>=180,cx=st?150:80,cy=118;return S(300,140,sector(cx,cy,42,0,b,BL)+sector(cx,cy,42,b,a+b)+ray(cx,cy,120,0)+ray(cx,cy,110,b)+ray(cx,cy,st?120:105,a+b)+T(...pt(cx,cy,b<50?86:76,b/2),lb,{s:19})+T(...pt(cx,cy,76,b+a/2),la,{s:19}))};
const protractor=d=>{const cx=150,cy=140,R=120;let g=`<path d="M${cx-R} ${cy}A${R} ${R} 0 0 1 ${cx+R} ${cy}Z" fill="#eef5ff" stroke="#8aa" stroke-width="1.5"/>`;for(let a=0;a<=180;a+=10){const q=a%30===0;g+=`<path d="M${f1(pt(cx,cy,R,a))}L${f1(pt(cx,cy,R-(q?14:8),a))}" stroke="#667" stroke-width="1.5"/>`;if(q&&a>0&&a<180)g+=T(...pt(cx,cy,R-26,a),a,{s:14,f:"#445"})}
  return S(300,168,g+T(cx+R-26,cy-9,"0",{s:14,f:"#445"})+sector(cx,cy,34,0,d)+ray(cx,cy,142,0)+ray(cx,cy,136,d)+`<circle cx="${cx}" cy="${cy}" r="6" fill="${OR}"/>`+T(cx-8,cy+18,"中心對準頂點",{s:15,f:OR}))};
// 時鐘：從 a 轉到 b；dir=1 順時針、-1 逆時針
const clock=(a,b,dir=1)=>{const c=65,R=60,A=h=>90-h*30;let n=dir>0?(b-a+12)%12:(a-b+12)%12;if(a===b)n=12;
  let g=`<circle cx="${c}" cy="${c}" r="${R}" fill="#fff" stroke="#667" stroke-width="2"/>`+(n===12?`<circle cx="${c}" cy="${c}" r="28" fill="${YL}" stroke="#2b2b2b" stroke-width="1.5"/>`:dir>0?sector(c,c,28,A(a)-n*30,A(a)):sector(c,c,28,A(a),A(a)+n*30));
  for(let h=1;h<=12;h++)g+=T(...pt(c,c,R-10,A(h)),h,{s:14,f:"#445"});
  g+=ray(c,c,38,A(a),"#999")+ray(c,c,38,A(b));
  const m=A(a)-dir*(n*30-9),e=pt(c,c,28,m),q=(m-90*dir)*Math.PI/180,ux=Math.cos(q),uy=-Math.sin(q);
  return S(130,130,g+`<path d="M${f1([e[0]+ux*6,e[1]+uy*6])}L${f1([e[0]-ux*5-uy*6,e[1]-uy*5+ux*6])}L${f1([e[0]-ux*5+uy*6,e[1]-uy*5-ux*6])}Z" fill="${OR}"/><circle cx="${c}" cy="${c}" r="4" fill="#2b2b2b"/>`)};
// 分數條：每條 n 格，共塗 k 格
const tape=(n,k,W=112)=>{const rows=Math.ceil(k/n),h=26;let g="";for(let r=0;r<rows;r++)for(let i=0;i<n;i++)g+=`<rect x="${3+i*(W-6)/n}" y="${4+r*(h+6)}" width="${(W-6)/n}" height="${h}" fill="${r*n+i<k?YL:"#fff"}" stroke="${C}" stroke-width="2"/>`;return S(W,rows*(h+6)+4,g)};
// 分段條：[文字, 寬度比, 底色]
const seg=(a,h=56)=>{const W=300,s=a.reduce((x,y)=>x+y[1],0);let x=2,g="";for(const[l,w,f]of a){const ww=w/s*(W-4);g+=`<rect x="${x}" y="3" width="${ww}" height="${h-6}" fill="${f||BL}" stroke="${C}" stroke-width="2"/>`+T(x+ww/2,h/2,l,{s:18});x+=ww}return S(W,h,g)};
const dots=(r,c)=>{let g="";for(let i=0;i<r;i++)for(let j=0;j<c;j++)g+=`<circle cx="${65-(c-1)*13+j*26}" cy="${52-(r-1)*13+i*26}" r="9" fill="${C}"/>`;return S(130,104,g)};
const grid100=k=>{let g="";for(let i=0;i<100;i++)g+=`<rect x="${3+Math.floor(i/10)*10.6}" y="${3+(i%10)*10.6}" width="10.6" height="10.6" fill="${i<k?"#ffcf3a":"#fff"}" stroke="${C}" stroke-width=".8"/>`;return S(112,112,g+`<rect x="3" y="3" width="106" height="106" fill="none" stroke="${C}" stroke-width="2"/>`)};
const grid10=k=>{let g="";for(let i=0;i<10;i++)g+=`<rect x="${3+i*10.6}" y="3" width="10.6" height="106" fill="${i<k?"#ffcf3a":"#fff"}" stroke="${C}" stroke-width="1.2"/>`;return S(112,112,g+`<rect x="3" y="3" width="106" height="106" fill="none" stroke="${C}" stroke-width="2"/>`)};
const nline=(a,hi,jump)=>{const n=a.length,x=i=>34+i*(232/(n-1));let g=`<path d="M10 62H290" stroke="${C}" stroke-width="3"/>`;a.forEach((l,i)=>{g+=`<path d="M${x(i)} 54V70" stroke="${C}" stroke-width="3"/>`+(i===hi?`<rect x="${x(i)-24}" y="74" width="48" height="26" rx="6" fill="${YL}"/>`:"")+T(x(i),87,l,{s:18});if(i<n-1){const A=x(i),B=x(i+1),m=(A+B)/2;g+=`<path d="M${A+3} 50Q${m} 26 ${B-3} 50" fill="none" stroke="${OR}" stroke-width="2.5"/>`+(jump?T(m,24,"＋"+jump,{s:15,f:OR}):"")}});return S(300,104,g)};
// 圖表：y=[最小,最大,一格]；brk＝有省略符號
const wave=(L,Y)=>`<rect x="${L-9}" y="${Y-6}" width="18" height="12" fill="#f8f7f2"/><path d="M${L-9} ${Y-4}q4.5 -5 9 0t9 0M${L-9} ${Y+5}q4.5 -5 9 0t9 0" fill="none" stroke="${OR}" stroke-width="2.5"/>`;
const chart=o=>{const W=300,H=o.h||180,L=46,B=28,[lo,hi,st]=o.y,brk=o.brk?32:0,y=v=>H-B-brk-(v-lo)/(hi-lo)*(H-B-brk-34),n=o.x.length,x=i=>L+(W-L-6)*(i+.5)/n;let g="";
  for(let v=lo;v<=hi+1e-9;v+=st)g+=`<path d="M${L} ${y(v)}H${W-6}" stroke="#d9d9d9" stroke-width="1.5"/>`+T(L-7,y(v),v,{s:14,a:"end",f:"#555"});
  if(o.brk)g+=T(L-7,H-B,"0",{s:14,a:"end",f:"#555"});
  if(o.u)g+=T(4,11,"（"+o.u+"）",{s:14,a:"start",f:"#555"});
  g+=`<path d="M${L} 22V${H-B}H${W-6}" fill="none" stroke="#555" stroke-width="2"/>`;
  o.x.forEach((l,i)=>g+=T(x(i),H-B+15,l,{s:15}));
  if(o.bar){const k0=o.bar.length,w=Math.min(34,(W-L)/n/(k0+.8));o.bar.forEach((s,k)=>s.d.forEach((v,i)=>{const X=x(i)+(k-(k0-1)/2)*w-w/2;g+=`<rect x="${X}" y="${y(v)}" width="${w}" height="${H-B-y(v)}" fill="${s.c||C}"/>`;if(o.brk)g+=`<path d="M${X-3} ${H-B-16}q${w/4+1.5} -5 ${w/2+3} 0t${w/2+3} 0" fill="none" stroke="#f8f7f2" stroke-width="5"/>`;if(o.val)g+=T(X+w/2,y(v)-10,v,{s:15})}))}
  if(o.line)o.line.forEach(s=>{g+=`<path d="M${s.d.map((v,i)=>`${x(i)} ${y(v)}`).join("L")}" fill="none" stroke="${s.c||C}" stroke-width="3.5" stroke-linejoin="round"/>`;s.d.forEach((v,i)=>{g+=`<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="${s.c||C}"/>`+(o.val?T(x(i),y(v)-14,v,{s:15}):"")})});
  if(o.gap)o.gap.forEach(([i,a,b])=>g+=`<path d="M${x(i)} ${y(a)+7}V${y(b)-7}" stroke="#2b2b2b" stroke-width="3" stroke-dasharray="5 4"/>`);
  if(o.pt)g+=`<circle cx="${(x(o.pt[0])+x(o.pt[0]+1))/2}" cy="${y(o.pt[1])}" r="8" fill="${YL}" stroke="#2b2b2b" stroke-width="2"/>`;
  if(o.brk)g+=wave(L,H-B-16);return S(W,H,g)};
const mini=(a,b)=>S(112,70,`<path d="M10 ${a}L102 ${b}" stroke="${C}" stroke-width="5" stroke-linecap="round"/><circle cx="10" cy="${a}" r="6" fill="${C}"/><circle cx="102" cy="${b}" r="6" fill="${C}"/>`);
const leg=(...a)=>`<p class="leg">${a.map(([c,l])=>`<span class="w"><i style="background:${c}"></i>${l}</span>`).join("　")}</p>`;
// 一張卡切成一頁一重點：1 2 3…｜例｜問1 問2 問3
const pages=c=>[
 ...c.keys.map(([h,b],i)=>({l:i+1,k:`重點 ${i+1}`,h:`<h3>${h?t(h):""}</h3>${b}`})),
 {l:"例",k:"例題",g:1,h:`<h3></h3><div class="q">${t(c.ex[0])}</div>${c.ex[2]?fig(c.ex[2]):""}${c.ex[1].map(([a,b],i)=>`<div class="step ${(c.ex[1].some(z=>z[0]==="說答案")?a==="說答案":i===c.ex[1].length-1)?"ans":""}" hidden><b class="n">${i+1}</b><p><small>${a}</small>${t(b)}</p></div>`).join("")}${c.ex[1].length?'<button class="show">一步一步想 ▸</button>':""}`},
 ...c.q.map(([q,a,w],i)=>({l:"問"+(i+1),k:`自我檢查 ${i+1}`,g:!i,h:`<h3></h3><div class="q">${t(q)}</div><div class="step ans" hidden><p><span class="big">${t(a)}</span>${w?`<br>${t(w)}`:""}</p></div><button class="show">想好了，看答案 ▸</button>`}))];
// 畫進 host 的 Shadow DOM；more＝卡片最下面的「想再看上課內容」HTML（呼叫端先跳脫）
export const mount=(host,c,{css,color,more=""})=>{
 const root=host.shadowRoot||host.attachShadow({mode:"open"}),P=pages(c);let pi=0;
 root.innerHTML=`<style>${css}</style><div class="rce"></div>`;const m=root.querySelector(".rce");
 const draw=()=>{const g=P[pi];
  m.innerHTML=`<article class="card" style="--c:${color}"><h2>${t(c.t||c.n)}</h2>${c.one?`<div class="one"><small>🎯 記住這一句</small>${t(c.one)}</div>`:""}
  <div class="nav">${P.map((x,i)=>`${x.g?'<span class="gap"></span>':""}<button data-p="${i}" aria-label="${x.k}" ${i===pi?'aria-current="page"':""} class="${i===pi?"on":""} ${isNaN(x.l)?"ask":""}">${x.l}</button>`).join("")}</div>
  <section class="pg"><span class="kind">${g.k}</span>${g.h}</section>
  <div class="foot"><button class="prev" ${pi?"":"disabled"}>◂ 上一頁</button><button class="next">${pi<P.length-1?"下一頁 ▸":"從頭再看"}</button></div>${more?`<p class="more">${more}</p>`:""}</article>`;};
 m.onclick=e=>{const b=e.target.closest("button");if(!b)return;
  if(b.dataset.p)pi=+b.dataset.p;else if(b.classList.contains("prev"))pi--;else if(b.classList.contains("next"))pi=(pi+1)%P.length;
  else{const h=[...m.querySelectorAll(".pg [hidden]")];h[0].hidden=false;if(h.length<2)b.remove();else b.textContent="下一步 ▸";return}
  draw();if(host.getBoundingClientRect().top<0)host.scrollIntoView({block:"start",behavior:"instant"})};
 draw()};
// ── 自動排版（老師 2026-12-26）：Notion 改過、或還沒手工排版的卡，直接把 Notion 新內容排成一頁一重點，不必等人重做 ──
// 只搬文字、不改寫：粗體＝黃底、「→」＝下一步、句號與分號＝換一塊。格式認不得就回傳 null，由 review.js 顯示 Notion 原文。
export const auto=c=>{
 const esc=x=>x.replace(/[&<>"{}|~¶[\]]/g,k=>`&#${k.charCodeAt(0)};`);
 const line=b=>b.ul||b.ol||b.p||b.toggle||[],txt=b=>line(b).map(x=>x[0]).join("");
 const flat=(bs=[])=>bs.flatMap(b=>[line(b),...flat(b.kids)]);
 // 依 re 切段，引號與括號裡面不切；粗體保留成 {…}
 const cut=(segs,re)=>{const out=[""];let d=0;for(const[s,b]of segs){let run="";const put=()=>{if(run)out[out.length-1]+=b?`{${esc(run)}}`:esc(run);run=""};
  for(const ch of s){if("「『（".includes(ch))d++;if("」』）".includes(ch))d=Math.max(0,d-1);if(!d&&re.test(ch)){if(ch!=="→")run+=ch;put();out.push("")}else run+=ch}put()}
  return out.map(x=>x.trim()).filter(x=>/[^\s。；{}]/.test(x))};
 const sec=n=>(c.sections||[]).find(s=>s.title===n)?.blocks||[];
 if((c.sections||[]).some(s=>!["重點整理","例題示範","自我檢查"].includes(s.title)))return null;
 // 重點：開頭是粗體或「短詞：」就當標題，其餘一句一塊
 const keys=sec("重點整理").map(b=>{let segs=line(b),h="";const[s0,b0]=segs[0]||[""];
  if(b0&&/^[：:]/.test(segs[1]?.[0]||"")){h=esc(s0);segs=[[segs[1][0].replace(/^[：:]\s*/,""),segs[1][1]],...segs.slice(2)]}
  else if(!b0){const m=s0.match(/^([^：:。；，「（→]{2,12})[：:]\s*(.*)$/s);if(m){h=esc(m[1]);segs=[[m[2]],...segs.slice(1)]}}
  const rows=[segs,...flat(b.kids)].flatMap(x=>cut(x,/[。；]/)).map(x=>`<div class="tip">${t(x)}</div>`);
  return[h,rows.join("")]}).filter(k=>k[0]||k[1]);
 const E=flat(sec("例題示範")).map(x=>cut(x,/→/)).filter(x=>x.length);
 const chk=sec("自我檢查"),Q=chk.filter(b=>b.ol),A=flat(chk.filter(b=>b.toggle).flatMap(b=>b.kids||[])),note=chk.filter(b=>b.p&&txt(b).trim()).map(b=>cut(line(b),/$^/).join(""));
 if(!keys.length||!E.length||!Q.length||!A.length)return null;
 // 答案：一題一行，或全部寫在同一行（「甲　2. 乙　3. 丙」）
 let ans=A.map(x=>cut(x,/$^/).join(""));
 if(ans.length===1&&Q.length>1){let rest=ans[0].replace(/^1\.\s+/,"");ans=[];for(let k=2;k<=Q.length;k++){const m=rest.match(new RegExp(`\\s+${k}\\.\\s`));if(!m)break;ans.push(rest.slice(0,m.index));rest=rest.slice(m.index+m[0].length)}ans.push(rest)}
 const qs=Q.map(b=>[line(b),...flat(b.kids)].map(x=>cut(x,/$^/).join("")).join("¶")),pre=note.length?note.join("¶")+"¶":"";
 const q=ans.length===qs.length?qs.map((x,i)=>[pre+x,ans[i],""]):[[pre+qs.map((x,i)=>`${i+1}. ${x}`).join("¶"),A.map(x=>cut(x,/$^/).join("")).join("¶"),""]];
 const steps=E.flatMap((e,i)=>i?e:e.slice(1));
 return{n:c.name,auto:1,one:"",keys,ex:[E[0][0],steps.map((x,i)=>[i===steps.length-1?"說答案":"想一想",x])],q}};
// Notion 原卡內容的指紋：改寫時蓋在每張卡的 src，之後 Notion 改了就對不上
export const finger=sections=>{let h=0x811c9dc5;for(const ch of JSON.stringify(sections)){h^=ch.codePointAt(0);h=Math.imul(h,0x01000193)>>>0}return h.toString(36)};
export {fr,inl,t,p,big,row,box,two,fig,tip,eq,down,li,good,pv,BIG8,col,ut,S,T,C,pt,f1,sector,ray,tri,fold,ang,adj,protractor,clock,tape,seg,dots,grid100,grid10,nline,wave,chart,mini,leg,bad,YL,BL,OR};
