// Public core utilities: DOM selector, ETag-aware JSON fetch, formatters, HV hover tooltip, small SVG charts, lot allocator.
export const $=s=>document.querySelector(s);
// 抓資料檔一律「先問有沒有變」:網址不帶時間戳,伺服器對 ETag,沒變回 304 不重傳(serve.py _gz_static;github.io 也支援)
export const NC={cache:'no-cache'};
// 同時讀同一靜態檔只發一份請求，讀完即移除。下一輪仍由伺服器核對 ETag。
export const reads=new Map(),missingToday=new Map();

export function localDay(){const nd=new Date();return `${nd.getFullYear()}-${String(nd.getMonth()+1).padStart(2,'0')}-${String(nd.getDate()).padStart(2,'0')}`}

export function gj(u){
 if(!reads.has(u))reads.set(u,fetch(u,NC).then(r=>{
  if(r.status===404&&/^(day_|data\/flow_|data\/trader_|l4_picks_|live_fills_)/.test(u)&&u.includes(localDay()))missingToday.set(u,Date.now()+30000);
  else missingToday.delete(u);
  return !r.ok?null:u.endsWith('.jsonl')?r.text():r.json()
 }).catch(()=>null).finally(()=>reads.delete(u)));
 return reads.get(u)}

export const pct=(x,d=2)=>x==null||isNaN(x)?'—':(x>0?'+':x<0?'−':'')+Math.abs(x*100).toFixed(d)+'%';
export const cls=x=>x==null||isNaN(x)?'':x>0?'up':x<0?'dn':'';
export const money=x=>!x?'—':x>=1e8?(x/1e8).toFixed(2)+' 億':x>=1e4?Math.round(x/1e4).toLocaleString()+' 萬':Math.round(x).toLocaleString();
export const sm=x=>x==null?'—':(x>0?'+':x<0?'−':'')+Math.round(Math.abs(x)).toLocaleString();
// 策略代號 → 白話名稱。內容由 monitor.js 的策略總表填入(只有那一份),標籤、流程、事件文字都從這裡換,畫面不出現代號
export const TAGN={};
export const zh=s=>String(s??'').replace(/\b(L1 放空|TXN 隔夜|L4 隔夜)/g,k=>k.slice(0,k.indexOf(' '))).replace(/\b(L4H|RGMC|DISPO|TXN|L1|L4)\b/g,k=>TAGN[k]||k);
export const tag=k=>`<span class="tag k-${k}">${TAGN[k]||k}</span>`;
export const esc=s=>String(s??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
export const escQ=s=>esc(s).replace(/"/g,'&quot;');
export const escA=escQ;
// monitor messages still carry "bp" -> show as %
export const bp2pct=s=>esc(zh(s)).replace(/([+\-−]?\d+(?:\.\d+)?)\s*bp/g,(m,v)=>{const n=parseFloat(v.replace('−','-'))/100;return (n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(2)+'%'});
export const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();
export const tkA=p=>new Proxy({},{get:(_,k)=>css('--'+p+'-'+String(k))});// 色盤一律讀 :root 變數(畫布用解析後的值)
export const seg=(el,items,cur,cb)=>{if(!el)return;el.innerHTML=items.map(([k,l])=>`<button type="button" aria-pressed="${k===cur}" data-k="${k}">${l}</button>`).join('');el.querySelectorAll('button').forEach(b=>b.onclick=()=>cb(b.dataset.k))};

export const setH=(el,h)=>{if(el&&el._h!==h){el.innerHTML=h;el._h=h}};   // 內容沒變就不重寫:避免 3 秒重繪讓淡入動畫重播(閃爍)
export const flash=el=>{if(!el)return;el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')};
export const mnt=hm=>{const [h,m]=hm.split(':').map(Number);return h*60+m};
export const nowHM=()=>new Date().toTimeString().slice(0,5);
export const dur=m=>m<=0?'已到':m>=60?`${Math.floor(m/60)} 小時 ${m%60} 分後`:`${m} 分後`;
export const nxt=(t,txt)=>`<span class="tm">${t}</span>${txt}`;
export const MOB=()=>matchMedia('(max-width:760px)').matches;

// ---- 四大指數(台指期 / NQ / 道瓊 / 標普):日盤 + 夜盤連成一條。x 軸 08:45 → 隔天 05:00(台北時間);點 = [從當天 00:00 起算的分鐘, 價] ----
export const hm2m=s=>{const [h,m]=s.split(':').map(Number);return h*60+m};
export const m2hm=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');

// ---- 走勢圖互動:svg 標 data-hv=key,HV[key]={x:[0..1 遞增],y?:[0..1],tip:i=>html};滑過顯示最近一點(重繪後仍有效)----
export const HV={};
const hvTip=document.createElement('div'),hvLine=document.createElement('div'),hvDot=document.createElement('div');
let hvEv=null;
hvTip.className='hvtip';hvLine.className='hvline';hvDot.className='hvline';
Object.assign(hvDot.style,{width:'7px',height:'7px',borderRadius:'50%',opacity:1,background:'var(--ink)',transform:'translate(-50%,-50%)'});
document.body.append(hvLine,hvDot,hvTip);

export const pxTip=(v,ref)=>`<b class="num">${v.toLocaleString()}</b>`+(ref?` <span class="num ${cls(v-ref)}">${v-ref>=0?'+':''}${Math.round(v-ref).toLocaleString()}(${pct(v/ref-1)})</span>`:'');

export function hvShow(e){hvEv=e;const el=e&&document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-hv]'),S=el&&HV[el.dataset.hv];
 if(!S||!S.x.length){hvTip.style.display=hvLine.style.display=hvDot.style.display='none';return}
 let r=el.getBoundingClientRect();const vb=el.viewBox&&el.viewBox.baseVal;
 if(vb&&vb.width&&el.getAttribute('preserveAspectRatio')!=='none'){const s=Math.min(r.width/vb.width,r.height/vb.height),w=vb.width*s,h=vb.height*s,t=r.top+(r.height-h)/2;r={left:r.left+(r.width-w)/2,top:t,width:w,height:h,bottom:t+h}}
 const f=(e.clientX-r.left)/r.width;let lo=0,hi=S.x.length-1;while(hi-lo>1){const m=(lo+hi)>>1;S.x[m]<f?lo=m:hi=m}
 const i=Math.abs(S.x[lo]-f)<=Math.abs(S.x[hi]-f)?lo:hi,x=r.left+S.x[i]*r.width;
 Object.assign(hvLine.style,{display:'block',left:x+'px',top:r.top+'px',height:r.height+'px'});
 if(S.y&&S.y[i]!=null)Object.assign(hvDot.style,{display:'block',left:x+'px',top:(r.top+S.y[i]*r.height)+'px'});else hvDot.style.display='none';
 hvTip.innerHTML=S.tip(i);hvTip.style.display='block';const tw=hvTip.offsetWidth,th=hvTip.offsetHeight;
 hvTip.style.left=(x+14+tw>innerWidth-8?Math.max(8,x-14-tw):x+14)+'px';hvTip.style.top=Math.max(8,Math.min(innerHeight-th-8,r.top-th-6<8?r.bottom+6:r.top-th-6))+'px'}

document.addEventListener('pointermove',hvShow,{passive:true});
document.addEventListener('scroll',()=>hvEv&&hvShow(hvEv),{passive:true,capture:true});
document.documentElement.addEventListener('mouseleave',()=>hvShow(null));
setInterval(()=>hvEv&&hvShow(hvEv),1000);

export function dayChart(P,base,color,key,D0=525,D1=1740,mid=900){const W=240,H=40,PH=26,X=m=>(m-D0)/(D1-D0)*W;   // 預設 08:45 → 隔天 05:00,中間標 15:00
 const pts=(P||[]).filter(p=>p&&p[1]!=null&&p[0]>=D0&&p[0]<=D1),vs=pts.map(p=>p[1]).concat(base!=null?[base]:[]);
 const lo=vs.length?Math.min(...vs):0,hi=vs.length?Math.max(...vs):1,r=hi-lo||1,Y=v=>2+(hi-v)/r*(PH-4);
 HV[key]={x:pts.map(p=>X(p[0])/W),y:pts.map(p=>Y(p[1])/H),tip:i=>`<div class="sub">${m2hm(pts[i][0])}</div>${pxTip(pts[i][1],base)}`};
 return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" data-hv="${key}" style="width:100%;height:40px;display:block;overflow:visible">
  ${base!=null&&pts.length?`<line x1="0" x2="${W}" y1="${Y(base).toFixed(1)}" y2="${Y(base).toFixed(1)}" stroke="var(--mute)" stroke-dasharray="3 3" stroke-width="1" vector-effect="non-scaling-stroke"/>`:`<line x1="0" x2="${W}" y1="${PH/2}" y2="${PH/2}" stroke="var(--line)" stroke-dasharray="3 3"/>`}
  ${pts.length>1?`<path d="${pts.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join(' ')}" stroke="${color}" stroke-width="1.5" fill="none" vector-effect="non-scaling-stroke"/>`:''}
  <text x="0" y="${H-1}" font-size="9" fill="var(--mute)">${m2hm(D0)}</text><text x="${X(mid).toFixed(1)}" y="${H-1}" font-size="9" fill="var(--mute2)" text-anchor="middle">${m2hm(mid)}</text><text x="${W}" y="${H-1}" font-size="9" fill="var(--mute)" text-anchor="end">${m2hm(D1)}</text></svg>`}

export function idxCard(name,sub,q,pts,key,rng=[]){q=q||{};const chg=q.last&&q.ref?q.last/q.ref-1:null;
 return `<div class="mk"><div class="l"><span>${name}</span><span class="num">${sub}</span></div>
   <div class="v num">${q.last?q.last.toLocaleString(undefined,{maximumFractionDigits:2}):'—'} <small class="${cls(chg)}">${chg==null?'':pct(chg)}</small></div>
   <div class="ch">${dayChart(pts,q.ref,css(chg>=0?'--up':'--dn'),key,...rng)}</div></div>`}

// 小走勢圖:x 軸固定開盤 → 收盤(跨午夜也可),線只畫到現在;虛線 = 基準(昨收 / 0% / 50%);底下標開、收盤時間
export function sessChart(P,start,end,base,color,key,fmt){const W=240,H=40,PH=26,mn=hm=>{const [h,m]=hm.split(':').map(Number);return h*60+m};
 const s0=mn(start),span=((mn(end)-s0)+1440)%1440||1440,X=hm=>((mn(hm)-s0+1440)%1440)/span*W;
 const pts=(P||[]).filter(p=>p&&p[1]!=null&&(mn(p[0])-s0+1440)%1440<=span),vs=pts.map(p=>p[1]).concat(base!=null?[base]:[]);
 const lo=vs.length?Math.min(...vs):0,hi=vs.length?Math.max(...vs):1,r=hi-lo||1,Y=v=>2+(hi-v)/r*(PH-4);
 const mid=(()=>{const m=(s0+Math.round(span/2))%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')})();
 if(key)HV[key]={x:pts.map(p=>X(p[0])/W),y:pts.map(p=>Y(p[1])/H),tip:i=>`<div class="sub">${pts[i][0]}</div>${(fmt||(v=>`<b class="num">${v}</b>`))(pts[i][1])}`};
 return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" ${key?`data-hv="${key}"`:''} style="width:100%;height:40px;display:block;overflow:visible">
  ${base!=null&&pts.length?`<line x1="0" x2="${W}" y1="${Y(base).toFixed(1)}" y2="${Y(base).toFixed(1)}" stroke="var(--mute)" stroke-dasharray="3 3" stroke-width="1" vector-effect="non-scaling-stroke"/>`:`<line x1="0" x2="${W}" y1="${PH/2}" y2="${PH/2}" stroke="var(--line)" stroke-dasharray="3 3"/>`}
  ${pts.length>1?`<path d="${pts.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join(' ')}" stroke="${color}" stroke-width="1.5" fill="none" vector-effect="non-scaling-stroke"/>`:''}
  <text x="0" y="${H-1}" font-size="9" fill="var(--mute)">${start}</text><text x="${W/2}" y="${H-1}" font-size="9" fill="var(--mute2)" text-anchor="middle">${mid}</text><text x="${W}" y="${H-1}" font-size="9" fill="var(--mute)" text-anchor="end">${end}</text></svg>`}

export function spark(arr,color){if(!arr||arr.length<2)return `<svg viewBox="0 0 120 28" style="width:100%;height:28px"><path d="M0 14 H120" stroke="var(--line)" stroke-dasharray="3 3"/></svg>`;
 const lo=Math.min(...arr),hi=Math.max(...arr),r=hi-lo||1;
 return `<svg viewBox="0 0 120 28" preserveAspectRatio="none" aria-hidden="true" style="width:100%;height:28px"><path d="${arr.map((v,i)=>(i?'L':'M')+(i/(arr.length-1)*120).toFixed(1)+' '+(26-(v-lo)/r*24).toFixed(1)).join(' ')}" stroke="${color}" stroke-width="1.5" fill="none" vector-effect="non-scaling-stroke"/></svg>`}

export function maxDD(arr){let e=1,pk=1,dd=0;arr.forEach(r=>{e*=1+(r||0);pk=Math.max(pk,e);dd=Math.min(dd,e/pk-1)});return dd}

// ---- 整張分配器(與 core/lot_alloc.allocate_lots 同規則,2026-10-19)----
// 依排名;每檔 ≤ min(原配額, 5%×20 日均額);買不到 1 張就跳過換下一名;剩餘現金依排名逐張加碼;Σ成本 ≤ 預算
export const LOT=1000,LIQ=0.05,BUYCM=1.0015;
export function allocLots(items,budget){let rem=budget;const out={};
 items.forEach(x=>{const cap=x.adv>0?Math.min(x.base,LIQ*x.adv):x.base,c=x.px*LOT*BUYCM,n=c>0?Math.floor(Math.min(cap,rem)/c):0;if(n>0){out[x.id]=n;rem-=n*c}});
 for(let g=true;g;){g=false;items.forEach(x=>{const cap=x.adv>0?LIQ*x.adv:1e18,c=x.px*LOT*BUYCM,n=out[x.id]||0;if(n>0&&c<=rem&&(n+1)*c<=cap){out[x.id]=n+1;rem-=c;g=true}})}
 return out}
export const lotTxt=n=>n>0?n+' 張':'0(買不到一張,跳過)';
