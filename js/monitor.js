// Public Monitor tab module: live quotes, timeline, strategy board, alerts, performance & positions panels.
import {
  $, gj, missingToday, pct, cls, money, sm, tag, TAGN, zh, esc, bp2pct, css, seg,
  hm2m, dayChart, idxCard, sessChart, spark, maxDD, HV, pxTip,
  LOT, allocLots, lotTxt, localDay, setH, flash, mnt, nowHM, dur, nxt
} from './core.js';
import { PUB, APP, BUS, loadNames, nm, srcp, dtag, HEDGE, SCH, RGX, VCN } from './state.js';

let bench = {}, range = 'ALL', ofilter = 'all';

// 元大行情(yuanta_quotes.py)的一檔商品:日盤檔 + 夜盤檔,同一天的才接在一起;報價用最新的那一份。get(doc) → {symbol, points};sp = 沒有元大日盤時的備援分鐘點
function yqAll(get,sp){const P=d=>{const s=d&&d.session&&get(d);return s&&(s.points||[]).length?s.points:null},dOf=d=>P(d)?d.session.slice(0,10):'';
 const yd=P(YQD)?YQD:YQ&&/日盤/.test(YQ.session||'')&&P(YQ)?YQ:null;
 let dd=dOf(yd),dp=dd?P(yd):[];if(sp&&sp.d>dd){dd=sp.d;dp=sp.p}
 const nd=dOf(YQN),D=dd>nd?dd:nd;
 const pts=[...(dd===D?dp:[]).map(p=>[hm2m(p[0]),p[1]]).filter(p=>p[0]<=825),...(nd&&nd===D?P(YQN):[]).map(p=>{const m=hm2m(p[0]);return [m<360?m+1440:m,p[1]]}).filter(p=>p[0]>=900)];
 const doc=[YQ,YQN,YQD].filter(d=>d&&d.quotes&&d.updated&&get(d)).sort((a,b)=>a.updated<b.updated?1:-1)[0],sym=doc?get(doc).symbol:'',q=doc&&doc.quotes[sym]||{};
 const live=doc&&(Date.now()-new Date(doc.updated.replace(' ','T')))/1000<120;
 return {q,pts,stamp:doc?.updated,live,sym}}
// ---- session ----
function session(){const now=new Date(),hm=now.toTimeString().slice(0,5),mins=now.getHours()*60+now.getMinutes();
 const wk='日一二三四五六'[now.getDay()];$('#hdate').textContent=`${now.getFullYear()}/${String(now.getMonth()+1).padStart(2,'0')}/${String(now.getDate()).padStart(2,'0')}(${wk})`;
 let label,sub,p,c;const iso=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
 if(MS&&MS.date===iso&&MS.closed){label='休市';sub='今日休市・暫停更新';p=0;c=css('--mute2')}
 else if(mins<540){label='盤前';sub=`${hm} → 09:00`;p=0;c=css('--warn')}
 else if(mins<810){p=(mins-540)/270;label='盤中交易';sub=`${hm} / 13:30・已過 ${Math.round(p*100)}%`;c=css('--ok')}
 else if(mins<=830){label='收盤後・隔夜進場';sub=`${hm} / 13:50`;p=1;c=css('--acc')}
 else{label='已收工';sub='13:50 收工';p=1;c=css('--mute2')}
 $('#slabel').textContent=label;$('#ssub').textContent=sub;$('#sdot').style.background=c;
 return hm}

// ---- equity chart + daily bars ----
// 缺報日斷開走勢，之後從上一筆有效淨值繼續累計。
function equitySeries(rows,k){let e=1;return [0,...rows.map(r=>r[k]==null?null:(e*=1+r[k])-1)]}
function equityPath(values,X,Y){
 return values.map((v,i)=>v==null?'':(i&&values[i-1]!=null?'L':'M')+X(i)+' '+Y(v)+(values[i-1]==null&&values[i+1]==null?'h.1':'')).join(' ')}
const hasPair=r=>r.combo!=null&&r.b0050!=null;
function chart(rows){const W=800,H=250,box=$('#chart');
 const keys=[['b0050','--mute2','0050 基準',1.5,''],['combo','--c-all','合體(依方案)',2.25,''],['rgmc','--c-rg',TAGN.RGMC,1.4,'6 4'],['dispo','--c-dp','處置股',1.4,'6 4'],['v41','--c-v4','期貨',1.4,'6 4'],['txn','--c-txn',TAGN.TXN,1.4,'6 4'],['l1','--c-l1',TAGN.L1,1.4,'6 4'],['l4','--c-l4',TAGN.L4,1.4,'6 4']].filter(k=>!(k[0]==='rgmc'&&RGX()));
 if(!rows.length){box.innerHTML='<div class="sub">尚無績效紀錄</div>';$('#bars').innerHTML=$('#legend').innerHTML='';$('#rangeDays').textContent=0;$('#winrate').textContent='—';return}
 const ser={};keys.forEach(([k])=>{let e=1;ser[k]=['combo','b0050'].includes(k)?equitySeries(rows,k):[0,...rows.map(r=>(e*=1+(r[k]||0))-1)]});
 const all=Object.values(ser).flat();let lo=Math.min(...all),hi=Math.max(...all);const pd=(hi-lo)*0.08||0.005;lo-=pd;hi+=pd;
 const n=rows.length,X=i=>(i/n*W).toFixed(1),Y=v=>(H-(v-lo)/(hi-lo)*H).toFixed(1);
 let g='',ticks='';for(let k=0;k<=4;k++){const v=lo+(hi-lo)*k/4;g+=`M0 ${Y(v)} H${W} `;ticks+=`<div class="num" style="position:absolute;left:0;width:52px;top:${((1-k/4)*250/270*100+10/270*100).toFixed(2)}%;transform:translateY(-50%);font-size:11px;color:var(--mute2)">${pct(v,1)}</div>`}
 let paths=`<path d="${g}" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke" fill="none"/>`;
 if(lo<0&&hi>0)paths+=`<path d="M0 ${Y(0)} H${W}" stroke="var(--btn)" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>`;
 if(!ser.combo.includes(null)){const cp=equityPath(ser.combo,X,Y);
 paths+=`<path d="${cp} L${X(n)} ${H} L0 ${H} Z" fill="var(--c-all)" fill-opacity=".08"/>`;}
 keys.slice().reverse().forEach(([k,c,,w,da])=>paths+=`<path d="${equityPath(ser[k],X,Y)}" stroke="var(${c})" stroke-width="${w}" stroke-linecap="round" ${da?`stroke-dasharray="${da}"`:''} vector-effect="non-scaling-stroke" fill="none"/>`);
 HV.eq={x:ser.combo.map((_,i)=>i/n),y:ser.combo.map(v=>v==null?null:+Y(v)/H),tip:i=>`<div class="sub">${i?rows[i-1].d+(rows[i-1].final?' 收盤':' 暫估'):'起點'}</div>`+keys.map(([k,c,l])=>`<div class="r"><span><i style="background:var(${c})"></i>${l}</span><b class="num ${cls(ser[k][i])}">${pct(ser[k][i])}</b></div>`).join('')};
 HV.bars={x:rows.map((_,i)=>(i+.5)/n),tip:i=>`<div class="sub">${rows[i].d}</div>合體當日 <b class="num ${cls(rows[i].combo)}">${pct(rows[i].combo)}</b>`+(rows[i].b0050!=null?`<div class="sub">0050 <span class="num ${cls(rows[i].b0050)}">${pct(rows[i].b0050)}</span></div>`:'')};
 box.innerHTML=`<div style="position:relative;height:270px">${ticks}<svg data-hv="eq" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="累積績效曲線" style="position:absolute;left:58px;top:10px;height:250px;width:calc(100% - 58px);overflow:visible">${paths}</svg></div>`;
 $('#legend').innerHTML=keys.map(([k,c,l,,da])=>`<span><i style="background:${da?'none':`var(${c})`};${da?`border-top:2px dashed var(${c});height:0`:''}"></i>${l} <span class="num ${cls(ser[k][n])}">${pct(ser[k][n])}</span></span>`).join('');
 // daily bars
 const v=rows.map(r=>r.combo||0),m=Math.max(1e-5,...v.map(Math.abs)),bw=W/n;let pos='',neg='';
 v.forEach((x,i)=>{const x0=(i*bw+bw*.18).toFixed(1),x1=((i+1)*bw-bw*.18).toFixed(1),y=(36-x/m*32).toFixed(1),s=`M${x0} 36 V${y} H${x1} V36 Z `;x>=0?pos+=s:neg+=s});
 const lab=n>6?[rows[0].d,rows[Math.floor(n/2)].d,rows[n-1].d]:[rows[0].d,rows[n-1].d];
 $('#bars').innerHTML=`<div style="padding-left:58px"><svg data-hv="bars" viewBox="0 0 ${W} 72" preserveAspectRatio="none" role="img" aria-label="合體每日報酬" style="width:100%;height:72px;background:var(--card2);border-radius:6px"><path d="M0 36 H${W}" stroke="var(--btn)" vector-effect="non-scaling-stroke"/><path d="${pos||'M0 0'}" fill="var(--up)"/><path d="${neg||'M0 0'}" fill="var(--dn)"/></svg><div class="num" style="display:flex;justify-content:space-between;font-size:11px;color:var(--mute2)">${lab.map(d=>`<span>${d.slice(5)}</span>`).join('')}</div></div>`;
 $('#rangeDays').textContent=n;{const b=rows.filter(hasPair);$('#winrate').textContent=b.length?`${b.filter(r=>r.combo>r.b0050).length}/${b.length} 天(${Math.round(b.filter(r=>r.combo>r.b0050).length/b.length*100)}%)`:'—'}
 return ser}



// ---- 每個策略統一 8 欄(2026-10-19):標的/股數(回測)/成本/現價/報酬/目前權重/換股時目標/依分配金額 ----
const STD8=[['標的'],['股數(回測)','r'],['成本','r'],['現價','r'],['報酬','r'],['目前權重','r'],['換股時目標','r'],['依分配金額','r']];
// rows 依排名排好;tw = 該策略分配金額內的目標權重;整張分配器同 core/lot_alloc
function std8Lots(rows,amt){const it=rows.filter(r=>(r.tw||0)>0&&(r.apx||r.px)>0).map(r=>({id:r.sid,px:r.apx||r.px,base:r.tw*amt,adv:r.adv||0}));
 return allocLots(it,it.reduce((a,x)=>a+x.base,0))}
function std8Cells(r,lots,suf=''){const n=lots[r.sid]||0,f=v=>v==null||v===''||Number.isNaN(v)?'—':v,up=r.apx||r.px;
 return `<td>${r.label||`<span class="code">${r.sid}</span> ${esc(r.name||nm(r.sid))}${dtag(r.sid)}`}${suf}</td><td class="r">${r.shares==null?'—':typeof r.shares==='number'?r.shares.toLocaleString():r.shares}</td><td class="r">${f(r.cost)}</td><td class="r">${f(r.px)}</td><td class="r ${cls(r.ret)}">${r.ret==null?'—':pct(r.ret,1)}</td><td class="r">${r.w==null?'—':typeof r.w==='string'?r.w:pct(r.w,1)}</td><td class="r">${r.tw==null?'—':typeof r.tw==='string'?r.tw:pct(r.tw,1)}</td><td class="r">${r.alloc!=null?r.alloc:(r.tw||0)>0?`${lotTxt(n)}<span class="sub"> · ${n>0?money(n*LOT*up):'一張 '+money(LOT*up)}</span>`:'—'}</td>`}
// ---- 進場日 / 預計出場(2026-10-20):IG.cal = RGMC 資料日起的交易日(週末 + 已公告休市;颱風假不知道)----
const EX2=[['進場日'],['預計出場 / 條件']];
function tdNext(d,n=1){const c=(APP.IG&&APP.IG.cal)||[],i=c.findIndex(x=>x>d);if(i>=0&&c[i+n-1])return c[i+n-1];
 const t=new Date(d+'T12:00:00');while(n>0){t.setDate(t.getDate()+1);if(t.getDay()%6)n--}return t.toISOString().slice(0,10)}
const xw=(d,t,how)=>`<span class="num">${d||'—'}</span>${t?' '+t:''}${how?` <span class="sub">${how}</span>`:''}`;
const ex2Cells=(ed,xd)=>`<td>${ed||'—'}</td><td style="white-space:normal;min-width:220px;line-height:1.5">${xd||'—'}</td>`;
// ---- orders ----
function orders(day,isToday){
 const F=futPlan(),p1=perL1(day),p4=perL4(),ptx=F?F.ov*F.txe:2500000,mul=+$('#c_ct').value,hedgeOn=F&&F.hedgeOn;
 const ctn={10:'微台',50:'小台',200:'大台'}[mul];const O=[];
 const qtyOf=lots=>(sid)=>{const n=lots[sid]||0;return {sh:n*LOT,txt:lotTxt(n)}};
 const adv4=new Map(((((APP.state&&APP.state.cap)||{}).l4_picks)||[]).map(x=>[x.sid,x.adv20||0]));
 const l1ents=Object.entries((day&&day.l1)||{}).sort((a,b)=>(b[1].og||0)-(a[1].og||0));
 const l1lots=allocLots(l1ents.map(([sid,x])=>({id:sid,px:x.open,base:p1,adv:x.adv20||0})),IGAMT.L1||0);
 const l4lots=allocLots(((day&&day.l4_entry)||[]).map(e=>({id:e.sid,px:e.entry,base:p4,adv:adv4.get(e.sid)||0})),IGAMT.L4||0);
 const l4old=allocLots(((day&&day.closed_overnight)||[]).filter(c=>c.kind==='L4').map(c=>({id:c.sid,px:c.entry,base:p4,adv:adv4.get(c.sid)||0})),IGAMT.L4||0);
 const q1=qtyOf(l1lots),q4=qtyOf(l4lots),q4o=qtyOf(l4old);
 const txLots=px=>Math.max(1,Math.round(ptx/(px*mul)));
 if(!day)return O;
 (day.closed_overnight||[]).forEach(c=>{
  if(c.kind==='L4'){const q=q4o(c.sid);O.push({t:c.exit_t||'09:00:00',k:'L4',p:`<span class="code">${c.sid}</span> ${nm(c.sid)}`,s:'賣出',q:q.txt,px:c.exit,how:'開盤競價・市價',amt:q.sh*c.exit,why:`昨收盤買進 @ ${c.entry} → ${pct(c.ret)}`})}
  else if(c.kind==='TXN'){const n=txLots(c.entry);O.push({t:c.exit_t||'09:00:00',k:'TXN',p:ctn,s:'賣出平倉',q:n+' 口',px:c.exit,how:'09:00 市價',amt:n*c.exit*mul,why:`昨 13:30 買 @ ${c.entry} → ${pct(c.ret)}`})}
  else if(c.kind==='L4H'){const n=Math.max(1,Math.round(p4*5*(c.w||0.9)/(c.entry*mul)));O.push({t:c.exit_t||'09:00:00',k:'L4H',p:ctn,s:'買進平倉',q:n+' 口',px:c.exit,how:'09:00 市價',amt:n*c.exit*mul,why:`避險空單回補 → ${pct(c.ret)}`+(hedgeOn?'':'(第二階段才下,目前不送)')})}});
 l1ents.forEach(([sid,x])=>{const q=q1(sid),lab=`<span class="code">${sid}</span> ${x.name||nm(sid)}`;
  O.push({t:'09:00:00',k:'L1',p:lab,s:'賣出(當沖先賣)',q:q.txt,px:x.open,how:'開盤競價・市價',amt:q.sh*x.open,why:`跳空 ${pct(x.og,1)}`});
  if(x.cover!=null)O.push({t:(x.cover_t||'13:30').padEnd(8,':00').slice(0,8),k:'L1',p:lab,s:'買進(回補)',q:q.txt,px:x.cover,how:x.status==='漲停市價回補'?'盤中・漲停價':'收盤競價・限價漲停價',amt:q.sh*x.cover,why:`${x.status} → ${pct(x.ret)}`})});
 if(day.txn_entry){const e=day.txn_entry,n=txLots(e.entry);O.push({t:e.t,k:'TXN',p:ctn,s:'買進',q:n+' 口',px:e.entry,how:'13:30 市價',amt:n*e.entry*mul,why:'抱隔夜,明天 09:00 出'});
  const hh=hedgeOn&&(day.l4_entry||[]).length?Math.max(1,Math.round(p4*day.l4_entry.length*0.9/(e.entry*mul))):0,nn=n-hh;
  if(hh)O.push({t:e.t,k:'L4H',p:ctn,s:'賣出(避險)',q:hh+' 口',px:e.entry,how:'13:30 市價',amt:hh*e.entry*mul,why:'抵掉籌碼隔夜的大盤風險;和台指隔夜合成淨單'});
  O.push({t:e.t,k:'V41',p:`${ctn}・期貨淨單`,s:nn>=0?'買進':'賣出',q:Math.abs(nn)+' 口',px:e.entry,how:'13:30 市價(實際只送這一張)',amt:Math.abs(nn)*e.entry*mul,why:`台指隔夜 +${n}`+(hh?` − 避險 ${hh}`:'')+` = 淨 ${nn>=0?'+':''}${nn} 口`})}
 (day.l4_entry||[]).forEach(e=>{const q=q4(e.sid);O.push({t:'13:30:00',k:'L4',p:`<span class="code">${e.sid}</span> ${e.name||nm(e.sid)}${dtag(e.sid)}`,s:'買進',q:q.txt,px:e.entry,how:'收盤競價・限價',amt:q.sh*e.entry,why:'抱隔夜,明天開盤賣'})});
 if(isToday&&APP.IG){const g=APP.IG.rgmc,T=igToday();
  if(T.rebalToday){const ra=IGAMT.RGMC||0,rr=g.rows.slice().sort((a,b)=>(b.target_w||0)-(a.target_w||0)),rl=allocLots(rr.filter(r=>r.target_w>0).map(r=>({id:r.sid,px:r.px,base:r.target_w*ra,adv:r.adv20||0})),ra),rp=r=>`<span class="code">${r.sid}</span> ${nm(r.sid)}${dtag(r.sid)}`;
   rr.filter(r=>!(r.target_w>0)).forEach(r=>{const n=Math.floor((r.w||0)*ra/(r.px*LOT));O.push({t:'09:05:00',k:'RGMC',p:rp(r),s:'賣出',q:lotTxt(n),px:r.px,how:'AI 操盤手早盤場次・現價 ×0.99',amt:n*LOT*r.px,why:`換股賣出(成本 ${r.cost} → ${pct(r.ret,1)},價格以昨收估)`})});
   rr.filter(r=>r.new).forEach(r=>{const n=rl[r.sid]||0;O.push({t:'13:10:00',k:'RGMC',p:rp(r),s:'買進',q:lotTxt(n),px:r.px,how:'AI 操盤手收盤前場次・限價當日有效',amt:n*LOT*r.px,why:`換股買進・目標 ${pct(r.target_w,1)}(價格以昨收估)`})})}
  const dR=sid=>(APP.IG.dispo.rows||[]).find(x=>x.stock_id===sid)||{},dpx=sid=>dR(sid).mark_px??dR(sid).ref_price_basis,dl=allocLots(T.dispoTargets.map(([sid,w])=>({id:sid,px:dpx(sid),base:w*(IGAMT.DISPO||0),adv:((APP.IG.dispo.liq||{})[sid]||{}).adv20||0})),IGAMT.DISPO||0);
  T.dispoTargets.forEach(([sid,w])=>{const n=dl[sid]||0;O.push({t:'13:10:00',k:'DISPO',p:`<span class="code">${sid}</span> ${nm(sid)}${dtag(sid)}`,s:'買進',q:lotTxt(n),px:dpx(sid)??'—',how:'AI 操盤手收盤前場次・限價當日有效',amt:n?n*LOT*dpx(sid):w*(IGAMT.DISPO||0),why:'處置期倒數進場(成交價以收盤估算)'})});
  if(F&&F.tgt!==F.cur)O.push({t:'15:00:00',k:'V41',p:`${F.ctn}・夜盤`,s:F.tgt>F.cur?'買進':'賣出',q:Math.abs(F.tgt-F.cur)+' 口',px:F.px,how:'期貨自動下單・穿價限價',amt:Math.abs(F.tgt-F.cur)*F.px*F.mul,why:`槓桿 ${APP.IG.v41.current_lev}x → ${APP.IG.v41.execution_target_lev}x(目標口數要加上未平的疊加 ${F.ovn>=0?'+':''}${F.ovn} 口)`})}
 return O.sort((a,b)=>a.t.localeCompare(b.t))}

// ---- futures account: one net order ----
function igToday(){const today=new Date().toISOString().slice(0,10),g=APP.IG.rgmc,dtr=g.days_to_rebal,n=(APP.IG.dispo.notes)||{};
 return {rebalToday:g.pending_action?g.pending_action==='rebalance'&&today>g.as_of:g.regime_on&&dtr!=null&&dtr<=1&&today>g.as_of,dispoOn:(n.capital||0)>=1000,dispoTargets:(n.capital||0)>=1000?Object.entries(APP.IG.dispo.weights).filter(([k])=>k!=='CASH'):[]}}
// futures sub-rows under 期貨 in the allocation table: TXN overlay and L4 hedge share the 期貨 futures equity
function futRows(amt){const F=futPlan();if(!F)return '';const t=APP.IG.strategies.TXN||{},sub=(k,l,lots,notional,st,why)=>`<tr style="background:var(--card2)"><td style="padding-left:22px">└ ${tag(k)} <span class="sub">${l}</span></td><td class="r sub">共用</td><td class="r">${sm(lots)} 口<div class="sub">名目 ${money(notional)}</div></td>${st}<td class="u-fi u-f12 u-c-ink3">${why}</td></tr>`;
 return (F.hedge?sub('L4H','放空台指',-F.hedge,F.hedge*F.px*F.mul,'<td class="r sub">—</td><td class="r sub">—</td><td class="r sub">—</td>',`空單,抵掉籌碼隔夜 ${money(amt.L4||0)} 股票的大盤風險;績效算在籌碼隔夜裡`):'')
  +`<tr style="background:var(--card2)"><td style="padding-left:22px">└ ${tag('ALL')} <span class="sub">期貨淨部位</span></td><td class="r sub">—</td><td class="r"><b>白天 ${F.tgt} / 隔夜 ${F.tgt+F.ovn} 口</b></td><td colspan="3" class="sub">期貨 ${F.tgt} ${F.txn?'+'+F.txn:''} ${F.hedge?'− '+F.hedge:''}</td><td class="u-fi u-f12 u-c-ink3">同一個期貨帳戶只下淨單</td></tr>`}
function futReal(){const today=new Date().toISOString().slice(0,10);return (FT&&FT.date===today&&FT.target_lots!=null)?FT:null}
function futPlan(){if(!APP.IG)return null;const R=futReal();
 // 有今天的實際下單紀錄 → 期貨用真實帳戶(權益、持倉、成交,微台等值);否則用研究分配金額估算
 const mul=R?10:+$('#c_ct').value,ctn=R?'微台等值':{10:'微台',50:'小台',200:'大台'}[mul];
 const eq=R?((R.verified||R.before||{}).equity||IGAMT.V41||0):(IGAMT.V41||0);
 const px=R?(R.settle||APP.IG.v41.index_close):((APP.state&&APP.state.tx&&APP.state.tx.last)||APP.IG.v41.index_close),L=x=>Math.round(x*eq/(px*mul));
 const ov=+$('#c_ov').value||0,hedgeOn=HEDGE(),l4n=IGAMT.L4||0,txe=IGAMT.TXN||0;   // TXN = own sleeve; L4H follows the page switch
 const cur=R?R.current_lots:L(APP.IG.v41.current_lev),tgt=R?R.target_lots:L(APP.IG.v41.execution_target_lev),txn=Math.round(ov*txe/(px*mul)),hedge=hedgeOn?Math.round(0.9*l4n/(px*mul)):0;
 return {mul,ctn,eq,px,ov,txe,hedgeOn,cur,tgt,txn,hedge,ovn:txn-hedge,real:R}}
function futRender(){const F=futPlan();if(!F)return;const sg=x=>(x>0?'+':x<0?'−':'')+Math.abs(x);
 $('#fut_sub').textContent=F.real?`期貨實際帳戶權益 ${money(F.eq)}・結算 ${Math.round(F.px).toLocaleString()}・口數為微台等值`:`期貨分配 ${money(F.eq)}・台指 ${Math.round(F.px).toLocaleString()}・${F.ctn}(×${F.mul})`;
 const fills=F.real?(F.real.fills||[]).map(f=>`${f.side} ${f.qty} 口 ${f.sym.replace(/J\d$/,'').replace('MXF','小台').replace('TMF','微台').replace('TXF','大台')} @${f.px.toLocaleString()}`).join('、'):'';
 const px_=Math.round(F.px).toLocaleString(),l4amt=IGAMT.L4||0,night=F.tgt+F.ovn,o1330=F.txn-F.hedge;
 $('#fut_k').innerHTML=([
  ['V41',F.real?'實際:期貨目標':'理論:期貨今天想持有',`${F.tgt} 口`,F.real?`= 目標槓桿 ${F.real.target_lev}x × 權益 ${money(F.eq)} ÷ (結算 ${px_} × 10);原有 ${F.cur} 口`:`= 目標槓桿 ${APP.IG.v41.execution_target_lev}x × 分配 ${money(F.eq)} ÷ (台指 ${px_} × ${F.mul});目前 ${F.cur} 口`,'--c-v4'],
  ['TXN','今晚想多買',`+${F.txn} 口`,`= ${F.ov} 倍 × 台指隔夜分配 ${money(F.txe)} ÷ (台指 ${px_} × ${F.mul});13:30 進、明天 09:00 出`,'--c-txn'],
  F.hedge?['L4H','今晚想避險(空)',`−${F.hedge} 口`,`= 0.9 × 籌碼隔夜分配 ${money(IGAMT.L4||0)} ÷ (台指 ${px_} × ${F.mul});13:30 進、明天 09:00 出`,'--c-l4']:null,
  F.real?['ALL','實際帳戶部位',`${F.real.status==='done'?F.tgt:F.cur} 口`,`微台等值・實際`,'--c-all']:['ALL','合起來',`白天 ${F.tgt} / 隔夜 ${night} 口`,`隔夜 = ${F.tgt} ${sg(F.txn)} − ${F.hedge}(台指隔夜與避險${F.txn===F.hedge?'剛好互相抵銷':'軋差 '+sg(o1330)+' 口'})`,'--c-all']]).filter(c=>c&&(!F.real||c[0]==='V41'||c[0]==='ALL'))
  .map(([k,l,v,n,c])=>`<div class="card kpi" style="--kc:var(${c})"><div class="sub">${tag(k)} ${l}</div><div class="v num">${v}</div><div class="sub">${n}</div></div>`).join('');
 $('#fut_title').textContent=F.real?'期貨帳戶(實際)':'期貨帳戶(理論):期貨 + 台指隔夜'+(HEDGE()?' − 籌碼隔夜避險':'')+' 合成一張淨單';$('#fut_desc').textContent=F.real?'期貨自動下單的實際結果':'期貨槓桿部位 + 台指隔夜疊加 − 籌碼隔夜避險,同一個帳戶只下淨口數';
 {const c=$('#fut .cfg');if(c)c.style.display=F.real?'none':'';}
 const RD=F.real&&F.real.status==='done',dT=RD?(F.real.done_time||'').slice(0,5):'',dq=F.tgt-F.cur;
 if(F.real){
  $('#fut_sum').innerHTML=(RD?`<b>實際:${dT} 完成今天調倉</b>:${fills||'沒有成交(差額太小不調)'}(微台等值 ${dq>0?'+':''}${dq} 口,${F.cur} → ${F.tgt} 口)`
    :F.real.status==='aborted'?`<b>今天調倉中止</b>:${esc(F.real.abort||'')}`:`<b>今天調倉尚未完成</b>(目標 ${F.tgt} 口,原有 ${F.cur} 口)`)
;
  const R=[['09:00','實際:白天帳戶不動(期貨持有)',0,F.cur],
   [RD?dT:'15:00',RD?`實際:完成今天調倉・${fills||'無成交'}`:'期貨夜盤調槓桿(尚未完成)',dq,RD?F.tgt:F.cur]];
  $('#fut_th').innerHTML='<tr><th>時間</th><th>實際動作</th><th class="r">期貨</th><th class="r">這筆淨單</th><th class="r">下單後總部位</th></tr>';
  $('#fut_t tbody').innerHTML=R.map(r=>`<tr class="${r[2]&&RD?'ok-row':''}"><td>${r[0]}</td><td class="u-fi">${r[1]}</td><td class="r">${r[2]?sg(r[2]):'—'}</td><td class="r"><b class="${r[2]>0?'up':r[2]<0?'dn':''}">${r[2]?(r[2]>0?'買 ':'賣 ')+Math.abs(r[2])+' 口':'不下單'}</b></td><td class="r">${r[3]} 口</td></tr>`).join('');
 } else {
  $('#fut_th').innerHTML='<tr><th>時間</th><th>這一刻在做什麼</th><th class="r">期貨</th><th class="r">台指隔夜疊加</th><th class="r">這筆淨單</th><th class="r">下單後總部位</th></tr>';
 $('#fut_sum').innerHTML=(F.real?`<b>今天的期貨單</b><span class="sub">(實際帳戶只做 15:00 的期貨;13:30 / 09:00 的台指隔夜只算理論部位,沒有實際下單)</span>:`:`<b>今天實際只要下的單:</b>`)
  +`13:30 ${o1330?`<b class="${o1330>0?'up':'dn'}">${o1330>0?'買':'賣'} ${Math.abs(o1330)} 口</b>(台指隔夜${F.hedge?' +'+F.txn+'、籌碼隔夜避險 −'+F.hedge+' 軋差':''})`:'<b>不用下單</b>'}・`
  +`15:00 ${F.real&&F.real.status==='done'?`<b>已成交</b> ${fills||'無(差額太小不調)'}(期貨 ${F.cur} → ${F.tgt} 口微台等值)`:F.tgt-F.cur?`<b class="${F.tgt>F.cur?'up':'dn'}">${F.tgt>F.cur?'買':'賣'} ${Math.abs(F.tgt-F.cur)} 口</b>(期貨 ${F.cur} → ${F.tgt})`:'<b>不用下單</b>(期貨不變)'}・`
  +`明天 09:00 ${o1330?`<b class="${o1330>0?'dn':'up'}">${o1330>0?'賣':'買'} ${Math.abs(o1330)} 口</b>(把 13:30 那筆平掉)`:'<b>不用下單</b>'}。`;
 const hm=new Date().toTimeString().slice(0,5);
 const R=[['09:00',F.real?'台指隔夜平倉(不下單)':'台指隔夜平倉(白天只留期貨)',0,-F.txn,F.hedge,F.cur],
  ['13:30',F.real?'台指隔夜進場(不下單)':'台指隔夜進場',0,F.txn,-F.hedge,F.cur+F.ovn],
  ['15:00',F.real&&F.real.status==='done'?`期貨夜盤調槓桿・實際成交:${fills||'無'}`:'期貨夜盤調槓桿(疊加口數不動)',F.tgt-F.cur,0,0,F.tgt+F.ovn]];
 let cur=-1;R.forEach((r,i)=>{if(hm>=r[0])cur=i});
 $('#fut_t tbody').innerHTML=R.map((r,i)=>{const net=r[2]+r[3]+r[4];return `<tr class="${i===cur?'ok-row':''}"><td>${r[0]}</td><td class="u-fi">${r[1]}</td><td class="r">${r[2]?sg(r[2]):'—'}</td><td class="r">${r[3]?sg(r[3]):'—'}</td><td class="r"><b class="${net>0?'up':net<0?'dn':''}">${net?(net>0?'買 ':'賣 ')+Math.abs(net)+' 口':'不下單'}</b></td><td class="r">${r[5]} 口</td></tr>`}).join('');
 }
 $('#fut_note').style.display=F.real?'none':'';$('#fut_note').textContent='本分頁顯示股期基準組合視角（期貨主倉原版 ＋ 台指隔夜疊加 − 籌碼隔夜避險）；現行元大實單主力期貨統一排程與即時部位明細，請至「操盤手」分頁檢視。註：基準回測（2020-01～2026-04，疊加上限 6.5 倍）期貨不動、夜間疊 1 倍台指隔夜可將夏普值由 1.79 升至 1.84、年化 179% → 217%；實作時 15:00 目標口數須含未平疊加口數。'}

// ---- capacity ----
function capacity(day){const p=+$('#part').value;const rows=[];
 Object.entries(day&&day.l1||{}).forEach(([sid,x])=>rows.push({k:'L1',s:`<span class="code">${sid}</span> ${x.name||nm(sid)}`,amt:x.amt||0,adv:x.adv20||0}));
 const l4=(APP.state.cap&&APP.state.cap.l4_picks&&APP.state.cap.l4_picks.length)?APP.state.cap.l4_picks:(APP.state.overnight_open||[]).filter(o=>o.kind==='L4');
 l4.forEach(x=>rows.push({k:'L4',s:`<span class="code">${x.sid}</span> ${x.name||nm(x.sid)}`,amt:x.amt||0,adv:x.adv20||0}));
 const lots=(APP.state.cap&&APP.state.cap.tx_lots)||0,nl=(APP.state.cap&&APP.state.cap.tx_notional_lot)||0;
 if(APP.IG){APP.IG.rgmc.rows.forEach(r=>rows.push({k:'RGMC',s:`<span class="code">${r.sid}</span> ${nm(r.sid)}${dtag(r.sid)}`,amt:r.amt||0,adv:r.adv20||0}));
  Object.entries(APP.IG.dispo.liq||{}).forEach(([sid,x])=>rows.push({k:'DISPO',s:`<span class="code">${sid}</span> ${nm(sid)}${dtag(sid)}`,amt:x.amt||0,adv:x.adv20||0}))}
 rows.push({k:'V41',s:`台指期(今日 ${lots.toLocaleString()} 口・期貨 + 台指隔夜共用)`,amt:lots*nl,adv:lots*nl});
 const sum=k=>rows.filter(r=>r.k===k).reduce((a,r)=>a+p*(r.amt||r.adv),0);
 const c1=sum('L1'),c4=sum('L4'),ct=sum('V41'),cr=sum('RGMC'),cd=sum('DISPO');
 const al=k=>IGAMT[k]?`分配 ${money(IGAMT[k])}`:'';
 $('#capk').innerHTML=[['RGMC','今天可放',cr,`持股合計・${al('RGMC')}`,'--c-rg'],['DISPO','今天可放',cd,`候選合計・處置股撮合較慢・${al('DISPO')}`,'--c-dp'],['V41','今天可放',ct,`和台指隔夜共用・${al('V41')}`,'--c-v4'],['L1','今天可放',c1,'','--c-l1'],['L4','今天可放',c4,`收盤競價,建議用 1%・${al('L4')}`,'--c-l4']].filter(x=>!(x[0]==='RGMC'&&RGX()))
  .map(([k,l,v,n,c])=>{
    const a=IGAMT[k],mx=Math.max(v,a);
    const bars=k!=='V41'&&v>0&&a>0?`<div class="cap-compare" aria-hidden="true"><i style="width:${v/mx*100}%"></i><i style="width:${a/mx*100}%"></i></div>`:'';
    return `<div class="card kpi" style="--kc:var(${c})"><div class="sub">${tag(k)} ${l}</div><div class="v num">${money(v)}</div>${bars}<div class="sub">${n||(k==='L1'?al(k):'')}</div></div>`}).join('');
 $('#cap tbody').innerHTML=rows.map(r=>`<tr><td>${tag(r.k)}</td><td>${r.s}</td><td class="r">${money(r.amt)}</td><td class="r">${money(r.adv)}</td><td class="r">${money(p*r.amt)}</td><td class="r">${money(p*r.adv)}</td></tr>`).join('')}

// ---- alerts from events ----
function alertKind(m){if(/失敗|錯誤|讀不到/.test(m))return['風險','t-risk'];if(/漲停/.test(m))return['漲停','t-lu'];if(/處置|阻擋/.test(m))return['處置','t-disp'];
 if(/回補|放空/.test(m))return['L1','k-L1'];if(/TXN/.test(m))return['TXN','k-TXN'];if(/L4/.test(m))return['L4','k-L4'];if(/出場/.test(m))return['結算','t-ok'];return['資訊','t-info']}

function syncDay(){
 const days=Object.keys(APP.state.history||{}).sort(),td0=localDay();
 const opts=days.includes(td0)?days:[...days,td0];   // 過午夜就換到今天,監看程式還沒寫今天的資料也一樣(不顯示舊的一天)
 const sel=$('#day');if(sel.dataset.k!==opts.join()){sel.innerHTML=opts.map(d=>`<option>${d}</option>`).join('');sel.dataset.k=opts.join()}
 if(!APP.dayPinned||!opts.includes(APP.selDay))APP.selDay=td0;sel.value=APP.selDay;{const dv=$('#dayview');dv.hidden=APP.selDay===td0;dv.textContent='回看 '+APP.selDay}   // 沒手動選日期就跟著今天
}
// ---- 今天的判斷:一句話 + 狀態列。只彙整各區已經算好的結果,不另立門檻、不重算部位 ----
const AI_STEPS=new Set(['am','orders_am','open','pre_close','orders_pre_close','safety','post']);   // 股票 AI 操盤手自己回報的步驟,關掉時整天不會有回報
const MON_STEPS=new Set(['08:25','08:59','l4picks','13:30']);   // monitor.py / l4_today.py 回報的步驟,股票紙上監看停用時不會跑
let OPS=null,OPS_T=0;   // api/v16_live_status:期貨全停、股票 AI 與紙上監看是否啟用(只在非公開模式讀,每分鐘一次)
function drawVerdict({SV,off,rk,reds,errs,hr,l1hold,ovn}){
 const today=APP.selDay===localDay(),E=engine(),todo=[],memo=[],info=[],fail=SV.filter(([,f])=>f.s==='failed'),name=x=>x[0]+' '+x[1].replace(/^★ /,'');
 const go=(attr,v)=>`data-${attr}="${v}"`;
 if(today&&!PUB&&E.k==='bad')todo.push([`監看程式${E.t}，之後的部位與警示都不是現況`,go('jump','#engine')]);
 const quiet=fail.filter(([x,f])=>!f.t&&AI_STEPS.has(x[5])),loud=fail.filter(v=>!quiet.includes(v));
 if(!PUB){
  if(today&&reds)todo.push([`策略看板有 ${reds} 項紅燈`,go('vtab','strategies')]);
  loud.forEach(([x,f])=>todo.push([`${name(x)}：${zh(f.note)||'失敗'}`,go('open-step',x[0])]));
  const aiSkipped=SV.filter(([x,f])=>AI_STEPS.has(x[5])&&f.s==='skipped'&&!f.t).length;
  if(quiet.length&&today&&OPS?.trader_enabled===true)todo.push([`股票 AI 操盤手有 ${quiet.length} 步沒有回報`,go('jump','#today')]);
  else if(today&&OPS?.trader_enabled===false&&aiSkipped)info.push(`股票 AI 操盤手關閉中，相關 ${aiSkipped} 步不會執行`);
  else if(quiet.length)info.push(`股票 AI 操盤手 ${quiet.length} 步沒有回報，關閉時屬正常`);
  if(today&&OPS?.stock_monitors_enabled===false)info.push('股票紙上監看已停用（保留期貨即時行情與網站）');
  if(today&&OPS?.halted)memo.push('期貨全停開啟中，不會開新倉');
 }
 rk.forEach(([k,l,v,lim,vs,ls,ok])=>{if(v==null)return;
  if(ok){if(v/lim>=.85)memo.push(`${l} ${vs}，接近界線 ${ls}`)}
  else if(k==='L1')memo.push(`有放空股離漲停只剩 ${vs}，碰到會自動回補`);
  else todo.push([k==='L4'?`今晚名單有 ${vs}處置股，買進前要先預繳`:`${l} ${vs}，已過停損線 ${ls}`,go('open-row',k)])});
 if(errs)memo.push(`抓資料失敗 ${errs} 次`);
 const n=todo.length,day=today?'':`回看 ${APP.selDay}：`,tone=n?'bad':off?'mute':memo.length&&today?'warn':'ok';
 const head=PUB?(n?`理論部位有 ${n} 項要留意`:'理論部位都在風控界線內'):n>1?`${day}有 ${n} 件事要處理`:n?day+todo[0][0]:off?`${day||'今天'}休市，沒有要處理的事`:`${day}${today?'目前':'當天'}正常，沒有要處理的事`;
 const nxs=SV.find(([,f])=>f.s==='pending'),run=SV.find(([,f])=>f.s==='running'),bad=rk.filter(r=>r[2]!=null&&!r[6]).length,done=SV.filter(([,f])=>f.s==='done').length;
 const step=today&&!PUB?[run&&`現在 ${name(run[0])}`,nxs&&`下一步 ${name(nxs[0])}`].filter(Boolean).join('，'):'';
 const F=PUB?[]:FPS.map(fpLive).filter(Boolean),eq=F.reduce((a,x)=>a+x.eq,0),mv=F.reduce((a,x)=>a+x.mv,0),flt=F.reduce((a,x)=>a+x.flt,0);
 const cell=(k,l,v,s,at,priv)=>`<button type="button" class="vd-c${priv?' priv':''}" ${at}><span class="vd-l"><i class="dot" style="background:var(${TONE[k]})"></i>${l}</span><b>${v}</b><small>${s}</small></button>`;
 setH($('#verdict'),`<div class="vd-top" style="--c:var(${TONE[tone]})"><div><h2 class="vd-h">${esc(head)}</h2>
  ${n>1?`<ol class="vd-list">${todo.slice(0,n>5?4:5).map(([t,at])=>`<li><button type="button" class="link" ${at}>${esc(t)}</button></li>`).join('')}${n>5?`<li class="sub vd-more">另外 ${n-4} 件在下面的流程與警示</li>`:''}</ol>`:''}
  ${step||memo.length||info.length?`<p class="vd-p">${esc([step,...memo,...info].filter(Boolean).join('。'))}。</p>`:''}</div>
  ${n?`<button type="button" class="ibtn vd-go" ${todo[0][1]}>${n>1?'看第一件':'去看'}</button>`:PUB?'':`<button type="button" class="ibtn vd-go priv" data-jump="#today">看今天流程</button>`}</div>
 <div class="vd-cells">${cell(E.k,'監看程式',E.t,(OPS?.stock_monitors_enabled===false?'最後快照 ':'資料時間 ')+esc(String(APP.state.updated).slice(5,16)),go('jump','#engine'))}
  ${PUB?'':cell(loud.length?'bad':off?'mute':'ok',today?'今天流程':'當天流程',off?'休市':`${done} 步完成`,loud.length?`${loud.length} 步沒成功或沒回報`:'沒有故障',go('jump','#today'),1)}
  ${cell(bad?'bad':'ok','風控界線',bad?`${bad} 項碰線`:'都在界線內',`合體當日 ${pct(hr.combo??null)}，停損線 −2.00%`,go('jump','.att'))}
  ${cell('mute','理論部位',[ovn&&`隔夜 ${ovn} 筆`,l1hold&&`放空 ${l1hold} 檔`].filter(Boolean).join('・')||'空手','不讀帳戶，依規則推算',go('pos','holdings'))}
  ${PUB?'':cell(OPS?.halted?'warn':'mute','期貨帳戶',F.length&&eq?`${(mv/eq).toFixed(2)} 倍`:'—',F.length?`未平倉 ${snt(flt)}`:'還沒有查帳快照',go('pos','fut'),1)}</div>`);
 if(!PUB)document.title=(today&&n?`(${n}) `:'')+'合體策略監看台'}
let daily=null;
function render(){
 if(APP.curV!=='monitor'||!daily||daily.date!==APP.selDay||!APP.state)return;
 const {day,LF,flt,TRD,L4P}=daily,hm=session(),H=APP.state.history||{},days=Object.keys(H).sort();
 const today=APP.state.updated.slice(0,10),isToday=APP.selDay===today;
 const h=H[APP.selDay]||{};
 // market strip
 const sp=APP.state.spark||{},m=APP.state.market||{},n=m.n||0,up=m.up||0,dn=m.down||0,fl=Math.max(0,n-up-dn),tot=up+dn+fl||1;
 // 台指期:元大即時成交價。NQ / 道瓊 / 標普:CME 期貨近月,Yahoo 分鐘線(延遲約 10 分)+ 新浪即時買賣中價接最後那幾分鐘(q.live)
 const T=yqAll(d=>d.series,{d:APP.state.spark&&(APP.state.spark.tx||[]).length?APP.state.updated.slice(0,10):'',p:(APP.state.spark||{}).tx});
 if(!T.q.last&&APP.state.tx)T.q={last:APP.state.tx.last,ref:APP.state.tx.chg!=null?APP.state.tx.last/(1+APP.state.tx.chg/100):null};
 const U=(USQ&&USQ.quotes)||{},us=(k,name)=>{const q=U[k];return idxCard(name,q?`<span title="${esc(q.symbol)} 期貨近月・${q.live?'現價與最後幾分鐘 = 新浪即時買賣中價,之前 = Yahoo 分鐘線':'Yahoo 分鐘線,延遲約 10 分'}・資料時間 ${esc(q.time)}">${q.live?(PUB?'快照':'即時'):'延遲'} ${esc(q.time.slice(5,16))}</span>`:'',q,q&&q.points,'s_'+k,[420,1800,1110])};   // 美股三檔:07:00 → 隔天 06:00
 $('#mk_t').textContent='日盤 + 夜盤連成一條・台指期 08:45 → 隔天 05:00(元大即時)・NQ / 道瓊 / 標普 07:00 → 隔天 06:00(CME 期貨:Yahoo 分鐘線 + 即時買賣中價)';
 $('#mk_asof').textContent=(APP.selDay!==localDay()?'回看不改報價 · ':'')+'台股廣度 '+APP.state.updated.slice(5,16);
 const txSub=T.stamp?`<span title="最後更新 ${esc(T.stamp)}">${esc(T.sym)} ${T.live&&!PUB?'即時':T.live?'快照':'停'} ${esc(T.stamp.slice(5,16))}</span>`:T.q.last?'備援 '+esc(APP.state.updated.slice(5,16)):'';
 setH($('#mkstrip'),idxCard('台指期',txSub,T.q,T.pts,'s_tx')+us('NQ','NQ 那斯達克')+us('DOW','DOW 道瓊')+us('SPX','標普 500')+`
  <div class="mk"><div class="l"><span>等權平均漲跌</span><span class="num">${n.toLocaleString()} 檔</span></div>
   <div class="v num ${cls(m.ew_change)}">${m.ew_change==null?'—':pct(m.ew_change/100)}</div><div class="ch">${sessChart(sp.ew,'09:00','13:30',0,css(m.ew_change>=0?'--up':'--dn'),'s_ew',v=>`<b class="num ${cls(v)}">${pct(v/100)}</b>`)}</div></div>
  <div class="mk"><div class="l"><span>漲跌家數</span><span class="num">上漲比 ${Math.round(up/((up+dn)||1)*100)}%</span></div>
   <div class="v num"><span class="up">${up.toLocaleString()}</span><small class="mute">/ ${fl.toLocaleString()} /</small><span class="dn">${dn.toLocaleString()}</span></div>
   <div style="display:flex;height:6px;border-radius:3px;overflow:hidden;gap:2px;margin-top:4px"><div style="width:${up/tot*100}%;background:var(--up)"></div><div style="width:${fl/tot*100}%;background:var(--btn)"></div><div style="width:${dn/tot*100}%;background:var(--dn)"></div></div>
   <div class="ch">${sessChart(sp.br,'09:00','13:30',0.5,css('--acc'),'s_br',v=>`上漲比 <b class="num">${Math.round(v*100)}%</b>`)}</div></div>`);
 $('#mklimits').innerHTML=`
  <div class="mk blk"><div class="l"><span>阻擋名單</span><span>處置 / 暫停當沖</span></div>
   <div class="v num u-c-warn">${APP.state.blocked??'—'} <small class="mute">檔不放空</small></div>
   <div class="sub u-mt6">隔夜名單裡的處置股 <span class="num warn">${((APP.state.cap&&APP.state.cap.l4_picks)||[]).filter(x=>APP.dispo.has(x.sid)).length}</span> 檔・需預繳</div></div>`;
 // history & chart
 const LO=liveOld(),rowsAll=days.filter(d=>!((MS&&MS.closed_days)||[]).includes(d)).map(d=>{const o=(APP.IG&&APP.IG.recent&&APP.IG.recent[d])||(d===today?{RGMC:LO.rgmc,DISPO:LO.dispo,V41:LO.v41,live:1}:{}),r={d,...H[d],b0050:(bench.ret||{})[d],rgmc:o.RGMC??null,stack3:o.STACK3??null,dispo:o.DISPO??null,v41:o.V41??null,live:!!o.live};if(HEDGE()&&r.l4!=null)r.l4=r.l4+(r.l4h||0);r.combo=comboOf(r);return r});const rows=range==='5'?rowsAll.slice(-5):range==='20'?rowsAll.slice(-20):rowsAll;
 seg($('#ranges'),[['5','近 5 日'],['20','近 20 日'],['ALL','全部']],range,k=>{range=k;render()});
 const ser=chart(rows);
 $('#positionDate').textContent='所選日 '+APP.selDay+'・持倉快照 '+today;
 $('#perfDates').textContent=rowsAll.length?'全期 '+rowsAll[0].d+' 至 '+rowsAll.at(-1).d+'・短期波動較大':'尚無紀錄';
 $('#chartDates').textContent=rows.length?'圖表區間 '+rows[0].d+' 至 '+rows.at(-1).d+'・上方統計為全期，曲線按區間重新累積。':'';
 const pairs=rowsAll.map(r=>hasPair(r)?r.combo-r.b0050:null);
 const scale=Math.max(0,...rowsAll.flatMap((r,i)=>[r.combo,r.b0050,pairs[i]].map(x=>Math.abs(x||0))));
 const axis=x=>x==null?'':`<span class="axis-r" aria-hidden="true"><i style="width:${scale?Math.abs(x)/scale*50:0}%;margin-left:${50+(x<0?x/scale*50:0)}%"></i></span>`;
 let eq=1,eb=1;$('#hist tbody').innerHTML=rowsAll.map((r,i)=>{eq*=1+r.combo;eb*=1+(r.b0050||0);const ex=pairs[i];return `<tr><td>${r.d}${r.final?'':'<br><span class="pill t-info" style="font-size:11px;padding:1px 6px">進行中</span>'}</td><td class="r ${cls(r.combo)}"><b>${pct(r.combo)}</b>${axis(r.combo)}</td><td class="r ${cls(r.b0050)}">${pct(r.b0050)}${axis(r.b0050)}</td><td class="r ${cls(ex)}">${pct(ex)}${axis(ex)}</td><td class="r c-rg ${cls(r.rgmc)}">${pct(r.rgmc)}</td><td class="r ${cls(r.dispo)}">${pct(r.dispo)}</td><td class="r ${cls(r.v41)}">${pct(r.v41)}</td><td class="r ${cls(r.txn)}">${pct(r.txn)}</td><td class="r ${cls(r.l1)}">${pct(r.l1)}</td><td class="r ${cls(r.l4)}">${pct(r.l4)}</td><td class="r ${cls(eq-1)}">${r.combo==null?'—':pct(eq-1)}</td><td class="r ${cls(eb-1)}">${r.b0050==null?'—':pct(eb-1)}</td></tr>`}).reverse().join('');
 // KPIs
 const cumAll=rowsAll.reduce((e,r)=>e*(1+(r.combo||0)),1)-1;
 const ovOpen=APP.state.overnight_open||[];const txo=ovOpen.find(o=>o.kind==='TXN'&&o.date===today);
 const hr=rowsAll.find(r=>r.d===APP.selDay)||{},est=hr.live?'盤中暫估':'';
 const cum0=rowsAll.reduce((e,r)=>e*(1+(r.b0050||0)),1)-1,wb=rowsAll.filter(hasPair),wn=wb.filter(r=>r.combo>r.b0050).length;
 const anyCombo=rowsAll.some(r=>r.combo!=null),anyBench=rowsAll.some(r=>r.b0050!=null);
 $('#kpis').innerHTML=[['合體累積',anyCombo?pct(cumAll):'—',cls(cumAll)],['同期 0050',anyBench?pct(cum0):'—',cls(cum0)],['最大回撤・合體',anyCombo?pct(maxDD(rowsAll.map(r=>r.combo))):'—','dn'],['勝過 0050',wb.length?`${wn}/${wb.length} 天(${Math.round(wn/wb.length*100)}%)`:'—','']]
  .map(([l,v,c])=>`<div><span class="l">${l}</span><span class="v num ${c}">${v}</span></div>`).join('');
 // alerts
 const evs=(day?day.events:[])||[];
 const stratReds=(!PUB&&APP.ALARM_ROLLUP&&Array.isArray(APP.ALARM_ROLLUP.red_alerts))
  ?APP.ALARM_ROLLUP.red_alerts.map(a=>{
   const cat=a.category==='live_guard'?'🛡 實盤執行／風控異常':'📉 策略零件衰退';
   return {t:(APP.ALARM_ROLLUP.evaluated_at||'').slice(11,19)||'00:00:00',msg:`失敗：🚨 ${cat}【${a.strategy_name}】${a.block_name}（${a.label}）— ${a.why}`};
  })
  :[];
 const al=[...stratReds,...evs.slice().reverse().filter(e=>!/^回放|啟動/.test(e.msg))].slice(0,30);
 if(stratReds.length&&!AG.closed?.has('風險'))AG.open.add('風險');
 $('#alertn').textContent=al.length;drawAlerts(al);
 // strategy cards
 const l1=day?Object.entries(day.l1||{}).map(([sid,p])=>({sid,...p})):[];
 const l1hold=l1.filter(p=>p.cover==null).length;
 // risks
 const p1=perL1(day),near=l1.filter(p=>p.cover==null&&p.last).map(p=>p.limit/p.last-1);const minDist=near.length?Math.min(...near):null;
 const picks=(APP.state.cap&&APP.state.cap.l4_picks)||[];const dispN=picks.filter(x=>APP.dispo.has(x.sid)).length;
 const dayLoss=hr.combo==null?null:Math.min(0,hr.combo);
 $('#riskStamp').textContent='理論部位・'+APP.selDay+' / 名單 '+today.slice(5);
 const rk=[
  ['ALL','合體當日虧損',dayLoss==null?null:Math.abs(dayLoss),0.02,pct(dayLoss),'−2.00%',dayLoss>-0.02],
  ['L1','放空股離漲停最近',minDist==null?null:Math.max(0,0.1-minDist),0.1,minDist==null?(!day||l1hold?'—':'無持倉'):pct(minDist,1),'0%(觸及即回補)',minDist==null||minDist>0.02],
  ['L4','隔夜名單裡的處置股',APP.state.cap?.l4_picks?dispN:null,2,APP.state.cap?.l4_picks?dispN+' 檔':'—','2 檔',dispN<2]];
 $('#risks').innerHTML=rk.map(([k,l,v,lim,vs,ls,ok])=>{const w=Math.min(100,v/lim*100),c=v==null?'--mute':!ok?'--bad':w>=85?'--warn':'--ok';return `<button type="button" class="rm" data-open-row="${k}"><div class="row"><span>${l}</span><span><span style="color:var(${c})">${vs}</span> <span class="u-c-mute2">/ ${ls}</span></span></div><div class="mbar"><i style="width:${w}%;background:var(${c})"></i></div></button>`}).join('');
 {const ck=k=>!rowsAll.some(r=>r[k]!=null)?null:rowsAll.reduce((e,r)=>e*(1+(r[k]||0)),1)-1,sk=k=>{if(k==='combo'||k==='b0050')return equitySeries(rowsAll.slice(-20),k);let e=1;return [0,...rowsAll.slice(-20).map(r=>(e*=1+(r[k]||0))-1)]},K=['combo','b0050','rgmc','dispo','v41','txn','l1','l4'];
  BD={rowsAll,curves:rows===rowsAll?ser:null,hr,h,hm,day,txo,picks,l1,l1hold,minDist,isToday,est:hr.live?'盤中暫估':isToday?(h.final?'今日已收盤':'今日盤中暫估'):APP.selDay,since:rowsAll.length?rowsAll[0].d:null,n:Math.min(20,rowsAll.length),
   cum:Object.fromEntries(K.map(k=>[k,ck(k)])),sp:Object.fromEntries(K.map(k=>[k,sk(k)]))}}
 // holdings
 const ov=[];(day?day.closed_overnight||[]:[]).forEach(c=>ov.push({...c,done:true}));if(isToday)ovOpen.forEach(c=>ov.push({...c,done:false}));
 const th0=[];if(isToday&&APP.IG){const F=futPlan();APP.IG.rgmc.rows.filter(r=>!r.new).forEach(r=>th0.push({kind:'RGMC',sid:r.sid,date:APP.IG.rgmc.last_rebal,entry:r.cost,mark_px:r.px,unreal:r.ret,amt:(r.w||0)*(IGAMT.RGMC||0)}));
  igToday().dispoTargets.forEach(([sid,w])=>{const R=(APP.IG.dispo.rows||[]).find(x=>x.stock_id===sid)||{};th0.push({kind:'DISPO',sid,date:R.entry_date||APP.IG.dispo.as_of,entry:R.entry_px??'—',mark_px:R.mark_px??null,unreal:R.ret??null,amt:w*(IGAMT.DISPO||0)})});
  if(F){const ft=(FT&&FT.verified&&FT.date===new Date().toISOString().slice(0,10))?FT:null;th0.push({kind:'V41',contract:ft?`實際 ${ft.verified.lots_micro} 口微台等值(${(ft.verified.mix||'').replace(/[{}' ]/g,'').replace('MXF:','小台 ').replace('TMF:','微台 ').replace(',','、')})・目標槓桿 ${ft.target_lev}x`:`${F.ctn} ${F.cur} 口(槓桿 ${APP.IG.v41.current_lev}x)`,date:ft?ft.date:APP.IG.v41.as_of,entry:APP.IG.v41.avg_cost?Math.round(APP.IG.v41.avg_cost):'—',mark_px:Math.round(F.px),unreal:APP.IG.v41.avg_cost?F.px/APP.IG.v41.avg_cost-1:null,amt:F.cur*F.px*F.mul})}}
 const openR=ov.filter(c=>!c.done&&c.unreal!=null);
 $('#hold_sum').innerHTML=`持有中 <span class="num u-c-ink">${ov.filter(c=>!c.done).length}</span> 筆・已出場 <span class="num u-c-ink">${ov.filter(c=>c.done).length}</span> 筆${openR.length?`・未實現平均 <span class="num ${cls(openR.reduce((a,c)=>a+c.unreal,0)/openR.length)}">${pct(openR.reduce((a,c)=>a+c.unreal,0)/openR.length)}</span>`:''}${th0.length?` · 另列策略快照 ${th0.length} 筆`:''}`;
 const head=(label,n)=>`<tr class="hold-group"><td colspan="7">${label} · ${n} 筆</td></tr>`;
 $('#ov tbody').innerHTML=ov.length?ov.sort((a,b)=>Number(a.done)-Number(b.done)).map((c,i)=>{const s=c.sid?`<span class="code">${c.sid}</span> ${nm(c.sid)}${dtag(c.sid)}${c.done?'':srcp(c.sid)}`:`台指期 <span class="code">${c.contract||''}</span>`;const r=c.done?c.ret:c.unreal;
  return (ov[i-1]?.done!==c.done?head(c.done?'已出場':'持有中',ov.filter(r=>r.done===c.done).length):'')+`<tr><td>${tag(c.kind)}</td><td>${s}</td><td>${c.date}</td><td class="r">${c.entry}</td><td class="r">${c.done?c.exit+' <span class="mute">'+(c.exit_t||'').slice(0,5)+'</span>':(c.mark_px!=null?c.mark_px:'—')}</td><td>${c.done?'<span class="pill t-ok">已出場</span>':'<span class="pill t-info">持有中</span>'}</td><td class="r ${cls(r)}">${pct(r)}${c.done?'':' <span class="mute">未實現</span>'}</td></tr>`}).join(''):th0.length?'':'<tr><td colspan="7" class="mute">無</td></tr>';
 $('#ov tbody').innerHTML+=(th0.length?head("策略快照 · 金額依分配方案",th0.length):"")+th0.map(c=>{const s=c.sid?`<span class="code">${c.sid}</span> ${nm(c.sid)}${dtag(c.sid)}`:`台指期 ${c.contract}`;return `<tr><td>${tag(c.kind)}</td><td>${s}</td><td>${c.date}</td><td class="r">${c.entry}</td><td class="r">${c.mark_px??'—'}</td><td><span class="mute">${money(c.amt)}</span></td><td class="r ${cls(c.unreal)}">${c.unreal==null?'—':pct(c.unreal)}</td></tr>`}).join('');
 $('#pt_hold').textContent=ov.length+th0.length;
 // orders
 const O=orders(day,isToday);$('#pt_ord').textContent=O.length;const fk={all:'全部',RGMC:TAGN.RGMC,DISPO:TAGN.DISPO,V41:TAGN.V41,L1:TAGN.L1,TXN:TAGN.TXN,L4:TAGN.L4};
 const fo=o=>ofilter==='all'||o.k===ofilter||(ofilter==='L4'&&o.k==='L4H');
 seg($('#otabs'),Object.entries(fk).map(([k,l])=>[k,`${l} <span class="num">${O.filter(o=>k==='all'||o.k===k||(k==='L4'&&o.k==='L4H')).length}</span>`]),ofilter,k=>{ofilter=k;render()});
 const OF=O.filter(fo);
 $('#ord tbody').innerHTML=OF.length?OF.map(o=>`<tr><td class="mute">${o.t}</td><td>${tag(o.k)}</td><td>${o.p}</td><td><span class="side ${o.s.startsWith('賣')?'dn':'up'}">${o.s}</span></td><td class="r">${o.q}</td><td class="r">${o.px}</td><td class="mute">${o.how}</td><td class="r">${money(o.amt)}</td><td class="mute">${o.why}</td></tr>`).join(''):`<tr><td colspan="9" class="mute">${isToday?'今天還沒有委託,09:00 開盤後出現':'這天沒有委託'}</td></tr>`;
 // 實單 vs 理論(tools/remote_bot/fills_today.py 唯讀查券商 → live_fills_<日>.json)
 const ACN={default:'中信',yuanta:'元大'},sidOf=o=>(String(o.p).match(/class="code">(\w+)</)||[])[1],n0=x=>x==null||isNaN(x)?'—':Math.round(x).toLocaleString();
 const rv=[];if(LF)Object.entries(LF.accounts||{}).forEach(([a,x])=>Object.entries(x.matches||{}).forEach(([sid,m])=>[['sell','賣'],['buy','買']].forEach(([k,s])=>{if(!(m[k]>0))return;
  const o=O.find(o=>sidOf(o)===sid&&o.s.startsWith(s)),avg=+m[k+'_avg_price'],d=o&&+o.px?(k==='sell'?avg/o.px-1:1-avg/o.px):null;
  rv.push(`<tr><td>${ACN[a]||a}</td><td><span class="code">${sid}</span> ${esc(m.name||nm(sid))}</td><td><span class="side ${k==='sell'?'dn':'up'}">${s}${k==='sell'?'出':'進'}</span></td><td class="r">${m[k].toLocaleString()}</td><td class="r">${avg.toFixed(2)}${(()=>{const f=(m.fills||[]).filter(f=>f.side===k.toUpperCase()).sort((x,y)=>String(x.time).localeCompare(y.time))[0];return f?`<br><span class="sub">首筆 ${String(f.time).replace(/(\d\d)(\d\d)(\d\d)/,'$1:$2:$3')} @ ${f.price}</span>`:''})()}</td><td class="r">${n0(m[k+'_amount'])}</td><td>${o?tag(o.k):'<span class="warn">策略沒有這筆</span>'}</td><td class="r">${o?o.q:'—'}</td><td class="r">${o?o.px:'—'}</td><td class="r">${o?n0(o.amt):'—'}</td><td class="r ${cls(d)}">${d==null?'—':(d*1e4).toFixed(0)+' bp'+(d>0?' 較佳':d<0?' 較差':' 持平')}</td></tr>`)})));
 $('#rvs_t tbody').innerHTML=rv.join('')||`<tr><td colspan="11" class="mute">${LF?'這天沒有實際成交':'沒有實單成交資料(每段下單後與 13:35 自動查)'}</td></tr>`;
 // 實單部位損益:成本 = 券商成交均價;未平倉部位以監看台現價(L1 已回補用回補價)計
 const pxOf=sid=>{const p=l1.find(p=>p.sid===sid);return p?+(p.cover??p.last):null};
 const rp=[];let rpT=0;if(LF)Object.entries(LF.accounts||{}).forEach(([a,x])=>Object.entries(x.matches||{}).forEach(([sid,m])=>{
  const S=+m.sell||0,B=+m.buy||0,SA=+m.sell_amount||0,BA=+m.buy_amount||0,net=B-S,px=pxOf(sid);
  const fb=(+m.buy_fee||0)+(+m.sell_fee||0)+(+m.sell_tax||0),fee=fb>0?fb:Math.round((SA+BA)*0.001425+SA*0.0015);
  const pnl=net&&px==null?null:SA-BA+net*(px||0)-fee;if(pnl!=null)rpT+=pnl;
  rp.push(`<tr><td>${ACN[a]||a}</td><td><span class="code">${sid}</span> ${esc(m.name||nm(sid))}</td><td class="r">${S?S.toLocaleString()+' / '+(+m.sell_avg_price).toFixed(2):'—'}</td><td class="r">${B?B.toLocaleString()+' / '+(+m.buy_avg_price).toFixed(2):'—'}</td><td class="r ${net<0?'dn':net>0?'up':''}">${net?net.toLocaleString():'0'}</td><td class="r">${px??'—'}</td><td class="r">${n0(fee)}${fb>0?'':'<span class="sub"> 估</span>'}</td><td class="r ${cls(pnl)}">${n0(pnl)}</td></tr>`)}));
 $('#rvp_t tbody').innerHTML=rp.join('')||`<tr><td colspan="8" class="mute">沒有實單成交</td></tr>`;
 $('#rvp_note').textContent=rp.length?`實單損益合計 ${n0(rpT)} 元。損益 = 賣出金額 − 買進金額 + 淨部位 × 現價 − 費稅;券商沒回費稅時以手續費 0.1425% + 當沖證交稅 0.15% 估。`:'';
 $('#rvs_upd').textContent=LF?'券商資料 '+(LF.updated||'').slice(11):'';
 $('#rvs_note').textContent=(LF?Object.entries(LF.accounts||{}).map(([a,x])=>`${ACN[a]||a} 未成交委託 ${(x.pending||[]).length} 筆${x.error?'('+x.error+')':''}`).join('・')+'。':'')+'每股價差:賣出 = 實單均價 ÷ 理論價 − 1,買進 = 1 − 實單均價 ÷ 理論價,正值 = 實單比理論好。理論數量依分配金額;實單跳空放空每檔 1 張、籌碼隔夜每檔 1 股是刻意的最小量,股數不同不是錯。';
 $('#ordnote').textContent=`共 ${O.length} 筆策略委託・成交價依規則取當時實際價格(開盤競價 / 漲停價 / 收盤競價 / 台指期當時成交價),未計排隊與衝擊。`;
 // L1 table
 const l1R=l1.slice().sort((a,b)=>(b.og||0)-(a.og||0)).map(p=>({sid:p.sid,name:p.name,shares:p.shares,cost:p.open,px:p.cover??p.last,ret:p.ret,w:p.cover==null?1/l1.length:0,tw:1/l1.length,apx:p.open,adv:p.adv20||0}));
 const l1L=std8Lots(l1R,IGAMT.L1||0),l1M=new Map(l1R.map(r=>[r.sid,r]));
 const l1P=p=>(l1L[p.sid]||0)*LOT*p.open*(p.ret||0);   // 損益 = 依分配金額的張數 × LOT × 開盤價 × ret(ret 已扣成本)
 $('#l1t tbody').innerHTML=l1.length?l1.map(p=>{const dist=p.limit/p.last-1,f=Math.max(0,Math.min(1,1-dist/0.1));
  return `<tr>${std8Cells(l1M.get(p.sid),l1L,isToday?srcp(p.sid):'')}${ex2Cells(xw(APP.selDay,'09:00','開盤放空'),p.cover!=null?xw(APP.selDay,(p.cover_t||'').slice(0,5),'已回補'):xw(APP.selDay,'13:25','收盤競價回補(漲停價掛單);停利 3% / 碰漲停 −3 檔全補 / 12:00 起分段補'))}<td class="r up">${pct(p.og,1)}</td><td class="r">${p.limit}</td>
  <td>${p.cover!=null?'—':pct(dist,1)+`<span class="meter"><i style="width:${(f*100).toFixed(0)}%;background:var(${f>.8?'--up':'--warn'})"></i></span>`}</td>
  <td>${p.cover==null?'<span class="pill t-info">持有空單</span>':`<span class="pill ${/漲停/.test(p.status)?'t-lu':'t-ok'}">${esc(p.status)}</span>`}${p.touch_before10?' <span class="warn" title="10:00 前碰過漲停">●</span>':''}</td>
  <td class="r">${p.cover!=null?p.cover+' <span class="mute">'+(p.cover_t||'')+'</span>':'—'}</td><td class="r ${cls(l1P(p))}">${sm(l1P(p))}</td></tr>`}).join(''):`<tr><td colspan="16" class="mute">${isToday&&!APP.state.market_open?'等待 09:00 開盤…':'這天沒有符合條件的股票'}</td></tr>`;
 const tt=l1.reduce((a,p)=>a+l1P(p),0);$('#l1note').textContent=l1.length?`合計損益 ${sm(tt)} 元(${l1.length} 檔;每檔 ${money(p1)} = 跳空放空分配 ÷ 檔數)`:'';
 capacity(day);
 // 今日事件與心跳另隨共用頂列更新
 const LV=e=>/失敗|錯誤/.test(e)?['ERR','t-risk']:/漲停|處置/.test(e)?['WARN','t-disp']:/出場|放空|回補|買進/.test(e)?['FILL','t-info']:['INFO','t-ok'];
 $('#log').innerHTML=evs.slice().reverse().map(e=>{const[l,c]=LV(e.msg);return `<div style="font-size:12px;padding:7px 0"><span class="num" style="color:var(--mute2);white-space:nowrap">${e.t}</span><span class="tag ${c}">${l}</span><span style="color:var(--ink2);min-width:0">${bp2pct(e.msg)}</span></div>`}).join('')||'<div class="sub">無</div>';
 $('#recentLog').innerHTML=$('#log').innerHTML;$('#recentN').textContent=evs.length?`今天 ${evs.length} 筆,最新在上`:'';
 // daily rules:[顯示時間, 標題, 說明, 標籤, [沒回報算故障的時間, 執行中算逾時的時間], 回報鍵(省略 = 顯示時間), 從哪天起才有, 單據規則]
 // 單據規則 {s:場次, f:篩選, end:這類單最晚何時送完, hide:沒單就不顯示}:狀態直接由下單紀錄(data/trader_<日>.json)算,每筆單只歸第一張符合的卡
 const T0='2026-10-21',OR=(sess,f,end,hide)=>({s:sess,f,end,hide}),ot=o=>o.t||'';
 const S=[['08:25','監看啟動','監看程式啟動,載入處置 / 暫停當沖名單;之後整天算理論部位與 L1 名單',['系統'],['08:30','08:35']],
  ['08:20','資料更新','排程在早盤會議前 10 分鐘更新股價、處置股;每場會產生資訊包時再檢查一次,缺檔或過期就先重抓再交給操盤手',['系統'],['08:25','08:50']],
  ['08:30','★ 早盤會議','對帳(持倉、掛單、每筆單實況)→ 操盤手寫上午的程式 → 審查 → TG 核准鈕。最好 09:00 前按',['RGMC','DISPO','L1','L4'],['09:00','09:15'],'am',T0],
  ['09:00','L1 名單','08:59 盤前門檻單:試撮跳空 8%–9.5% 現沖先賣,限價 = 前收 × 1.08(開盤成交 = 跳空 ≥ 8%);監看程式用開盤跳空 8%–9.5% 算理論空單',['L1'],['09:05','09:30'],'08:59'],
  ['09:01','早盤程式','核准後啟動,一路跑到 13:25;它做的每個動作在下面各一張卡',['L4','L1','RGMC','DISPO'],['13:30','13:40'],'orders_am',T0],
  ['09:01','L4 昨天部位賣','開盤 ×0.97 賣出(不低於跌停);賣完的同一檔接第二腿:開盤 ≥ 昨收就現沖先賣 0.5 倍,+7% 停損,收盤回補',['L4'],0,'o1',T0,OR(['am'],o=>o.strategy==='l4'&&o.kind==='sell','09:05')],
  ['09:01','L1 放空','盤前門檻單開盤成交 / 退路(沒有試撮價或券商拒收盤前單):09:01–09:30 開盤跳空 ≥ 8% 現沖先賣(整張、×0.98)',['L1'],0,'o2',T0,OR(['am'],o=>o.kind==='short','09:30')],
  ['09:05','RGMC 賣','換倉 / 清倉要賣的,×0.99',['RGMC'],0,'o3',T0,OR(['am'],o=>o.strategy==='rgmc'&&o.kind==='sell','09:10')],
  ['09:05','處置股賣','早盤要出場的處置股',['DISPO'],0,'o4',T0,OR(['am'],o=>o.strategy==='disposition_combined'&&o.kind==='sell','09:10')],
  ['09:15','L4 名單','依今天開盤跳空打分,產生今天收盤要買的名單',['L4'],['09:40','09:50'],'l4picks',T0],
  ['09:20','盤中檢查','L1 放空結果、L4 名單出來後:對帳、重算張數,只回報不下單',['L1','L4'],['11:00','11:10'],'open',T0],
  ['10:00','L1 漲停回補','10:00–13:24 空單碰漲停就用漲停價買回(10:00 前碰到不補)',['L1'],0,'o5',T0,OR(['am','pre_close'],o=>o.cover&&ot(o)<'13:25','13:25')],
  ['12:40','★ 收盤前會議','對帳 → 操盤手寫下午的程式 → 審查 → TG 核准鈕。要 13:10 前按;早盤沒核准就不開',['RGMC','DISPO','L4'],['13:00','13:15'],'pre_close',T0],
  ['13:10','收盤前程式','核准後啟動,跑到 13:25;它做的每個動作在下面各一張卡',['RGMC','DISPO','L4'],['13:30','13:40'],'orders_pre_close',T0],
  ['13:10','上午剩單補賣','上午沒賣掉的零股或剩單',['L4','RGMC','DISPO'],0,'o6',T0,OR(['pre_close'],o=>o.kind==='sell'&&ot(o)<'13:25','13:15')],
  ['13:10','RGMC 買','依排名買進(參考價 ×1.05)',['RGMC'],0,'o7',T0,OR(['pre_close'],o=>o.strategy==='rgmc'&&o.kind==='buy','13:15')],
  ['13:10','處置股買','追價上限:現價超過參考價 3% 或漲停就跳過、遞補下一名',['DISPO'],0,'o8',T0,OR(['pre_close'],o=>o.strategy==='disposition_combined'&&o.kind==='buy','13:15')],
  ['13:25','L1 收盤回補','刪掉沒成交的先賣單,剩下的空單用漲停價回補',['L1'],0,'o9',T0,OR(['am','pre_close'],o=>o.cover,'13:30')],
  ['13:25','處置股競價賣','到期的處置股 ×0.97 掛收盤競價',['DISPO'],0,'o10',T0,OR(['pre_close'],o=>o.strategy==='disposition_combined'&&o.kind==='sell','13:30')],
  ['13:25','L4 收盤買','×1.03 掛收盤競價,明天 09:01 賣',['L4'],0,'o11',T0,OR(['pre_close'],o=>o.strategy==='l4'&&o.kind==='buy','13:30')],
  ['13:25','其他單','不屬於上面任何一類的單(例如操盤手加的修補單)',['系統'],0,'o12',T0,OR(['am','pre_close'],o=>true,'13:30',true)],
  ['13:26','空單保險','固定程式,不經核准:所有淨空(含手動單)扣掉已掛的買單,用漲停價買回;13:31 收盤後還有空單 → TG 🔴',['系統','L1'],['13:35','13:40'],'safety',T0],
  ['13:30','TXN 隔夜','監看程式算理論部位:TXN 買進台指期,抱到明天 09:00',['TXN'],['13:35','13:40']],
  ['13:40','盤後檢查','比對成交與計畫、未成交、空單、帳本和券商的差異;帳本修正每筆附理由。只回報',['系統'],['13:50','15:05'],'post',T0],
  ['15:00','期貨調倉','期貨夜盤調整口數(元大,只下淨口數)',['V41'],['15:05','16:05']],
  ['16:10','研究數據更新','當天資料到齊後(17:30 補抓後)自動重算六策略報酬與組合圖,網站畫到今天(約 16 分鐘)',['系統'],['20:00','20:30']],
  ['17:30','收盤資料補抓','15:3x 那次上櫃資料常常還沒上架,17:30 重抓一次,隔天早盤資訊包才不缺檔',['系統'],['17:35','18:00'],'17:30',T0],
  ['21:00','公開頁','排程把監看台快照(遮掉實單/帳戶)推到 github.io',['系統'],['21:10','21:30'],'21:00',T0]].filter(x=>!(RGX()&&x[3].join()==='RGMC')).map(x=>RGX()?[x[0],x[1],x[2],x[3].filter(k=>k!=='RGMC'),...x.slice(4)]:x).map(x=>[x[0],zh(x[1]),zh(x[2]),...x.slice(3)]);
 // 每個工作做完自己回報(core/flow_status.py → data/flow_<日>.jsonl);沒回報又過了時間 → 故障
 const FL=flt==null?null:flt.split('\n').filter(Boolean).map(l=>{try{return JSON.parse(l)}catch(e){return null}}).filter(Boolean);
 const fdn=new Date(),td=`${fdn.getFullYear()}-${String(fdn.getMonth()+1).padStart(2,"0")}-${String(fdn.getDate()).padStart(2,"0")}`,past=APP.selDay<td;
 const off=!!(MS&&(MS.date===APP.selDay&&MS.closed||(MS.closed_days||[]).includes(APP.selDay)));   // 休市日(含回看過去的休市日):排程本來就停,沒回報不算故障
 const monOff=!PUB&&APP.selDay===td&&OPS?.stock_monitors_enabled===false;
 const aiOff=!PUB&&APP.selDay===td&&OPS?.trader_enabled===false;
 const FS={done:['已完成','t-ok'],running:['進行中','t-info'],waiting:['待命','t-info'],failed:['故障','t-risk'],skipped:['已略過','t-disp'],pending:['待執行',''],none:['無紀錄','']};
 // 每筆單歸到第一張符合的單據卡
 const OB=new Map();(TRD&&TRD.orders||[]).forEach(o=>{const x=S.find(x=>x[7]&&x[7].s.includes(o.session)&&x[7].f(o));if(x){if(!OB.has(x))OB.set(x,[]);OB.get(x).push(o)}});
 const KZ={buy:'買',sell:'賣',short:'現沖賣'},closed=past||hm>='13:30';
 const ordSt=x=>{const R=x[7],os=OB.get(x)||[],M=((TRD&&TRD.meetings)||{})[R.s[0]],ap=M&&M.approval;
  if(os.length){const tot=os.reduce((a,o)=>a+(o.shares||0),0),known=os.every(o=>o.filled!=null),fil=os.reduce((a,o)=>a+(o.filled||0),0),
    bad=os.filter(o=>o.state!=='sent'||o.partial_error);
   const note=`${os.length} 筆:`+os.slice(0,4).map(o=>`${KZ[o.kind]||o.kind}${o.sid} ${(o.shares||0).toLocaleString()}股${o.state!=='sent'?'❌'+(o.error?'('+o.error+')':''):o.filled!=null?(o.filled>=o.shares?' 全成交':` 成交 ${o.filled.toLocaleString()}`):''}`).join('、')+(os.length>4?'…':'');
   const s=bad.length?'failed':known&&fil>=tot?'done':closed||(M&&M.finished)?'done':'running';
   return {s,note:s==='done'&&known&&fil<tot?note+`;未成交 ${(tot-fil).toLocaleString()} 股`:s==='done'&&!known?note+'(成交請看 app)':note,t:os.map(ot).sort().pop()}}
  if(R.hide)return null;
  if(/^o[59]$/.test(x[5])&&(past||hm>='09:30')&&!(TRD&&TRD.orders||[]).some(o=>o.kind==='short'))return {s:'done',note:'今天沒有放空,不用回補'};
  if(ap&&ap.decision==='go'&&M.finished)return {s:'done',note:'程式已結束,今天沒有這類單'};
  if(!(past||hm>=R.end))return ap&&ap.decision==='go'&&hm>=x[0]?{s:'running',note:`已核准,${x[0]}–${R.end} 監看中,還沒有單`}:{s:'pending',note:ap&&ap.decision==='go'?'已核准,等時間到':''};
  if(ap&&ap.decision==='go')return {s:'done',note:'今天沒有這類單'};
  return {s:'skipped',note:!M?'會議沒開,不送':ap?'你按了不做':'沒核准,不送'}};
 const fst=S.map(x=>{if(x[6]&&APP.selDay<x[6])return {s:'none',note:`${x[6].slice(5)} 起上線,這天還沒有`};
  if(x[7]){const r=ordSt(x);return off&&r&&r.s==='pending'?{s:'skipped',note:'休市,不送'}:r}
  if(x[5]==='l4picks')return L4P?{s:'done',note:`選出 ${(L4P.picks||[]).length} 檔:${(L4P.picks||[]).join('、')}`}:off?{s:'skipped',note:'休市,沒有名單'}:monOff?{s:'skipped',note:'股票紙上監看已停用，不跑'}:{s:!past&&hm<x[4][0]?'pending':'failed',note:!past&&hm<x[4][0]?'':'時間已過,還沒有名單'};
  const by={};(FL||[]).filter(e=>e.step===(x[5]||x[0])).forEach(e=>by[e.src]=e);const L=Object.values(by),of=k=>L.filter(e=>e.status===k);
  let s=of('failed').length?'failed':of('running').length?'running':of('waiting').length?'waiting':of('done').length?'done':of('skipped').length?'skipped':FL?'pending':'none';
  let note=(s==='failed'?of('failed'):L).map(e=>e.note).filter(Boolean).join(';');
  if(off&&s==='pending'){s='skipped';note='休市,不跑'}
  else if(monOff&&MON_STEPS.has(x[5]||x[0])&&s==='pending'){s='skipped';note='股票紙上監看已停用，不跑'}
  else if(aiOff&&AI_STEPS.has(x[5])&&s==='pending'){s='skipped';note='股票 AI 操盤手關閉中，不跑'}
  else if(FL&&(s==='pending'&&(past||hm>=x[4][0]))){s='failed';note='時間已過,沒有任何回報(程式沒跑?)'}
  else if(FL&&(s==='running'||s==='waiting')&&(past||hm>=x[4][1])){s=off?'skipped':'failed';note=(off?'休市,之後沒有回報':'逾時未完成')+(note?':'+note:'')}
  return {s,note,t:L.map(e=>e.t).sort().pop()}});
 const SV=S.map((x,i)=>[x,fst[i]]).filter(([x,f])=>f);
 // 同一個時間的事合併成一張卡,卡裡每件事各一行(各自的狀態)
 const pl=s=>{const [lb,c]=FS[s];return `<span class="pill ${c}"${c?'':' style="color:var(--mute);border:1px solid var(--line)"'}>${lb}</span>`};
 const nt=({s,note,t})=>note?`<span style="font-size:12px;color:var(${s==='failed'?'--t-risk-fg':'--mute'})">${t?`<span class="num">${t.slice(0,5)}</span> `:''}${esc(zh(note))}</span>`:'';
 const GP=[];SV.forEach(v=>{const g=GP[GP.length-1];if(g&&g[0][0][0]===v[0][0])g.push(v);else GP.push([v])});
 const agg=fs=>fs.some(f=>f.s==='failed')?'failed':fs.some(f=>f.s==='running')?'running':fs.some(f=>f.s==='waiting')?'waiting':fs.some(f=>f.s==='pending')?'pending':fs.every(f=>f.s==='none')?'none':fs.every(f=>f.s==='skipped')?'skipped':'done';
 $('#sched').innerHTML=GP.map(g=>{const s=agg(g.map(([x,f])=>f)),one=g.length===1;
  const body=one?`<span class="u-f13 u-fw5 u-c-ink">${g[0][0][1]}</span><span class="ds">${g[0][0][2]}</span><span>${g[0][0][3].map(tag).join(' ')}</span>${nt(g[0][1])}`
   :g.map(([x,f])=>`<div style="border-top:1px solid var(--line);padding-top:8px;display:flex;flex-direction:column;gap:4px"><div class="between u-g8"><span class="u-f13 u-fw5 u-c-ink">${x[1]}</span>${pl(f.s)}</div><span class="ds">${x[2]}</span><span>${x[3].map(tag).join(' ')}</span>${nt(f)}</div>`).join('');
  return `<div class="step ${s==='running'||s==='waiting'?'now':s==='done'?'done':s==='failed'?'bad':''}"><div class="between"><span class="num tm">${g[0][0][0]}</span>${pl(s)}</div>${body}</div>`}).join('');
 drawVerdict({SV,off,rk,reds:stratReds.length,errs:evs.filter(e=>/失敗|錯誤/.test(e.msg)).length,hr,l1hold,ovn:ov.filter(c=>!c.done).length});
 const SF=SV.map(([x,f])=>f),nf=SF.filter(x=>x.s==="failed").length,ri=SF.findIndex(x=>x.s==="running"),pi=SF.findIndex(x=>x.s==="pending"),SX=SV.map(([x])=>x);
 $('#rules_now').innerHTML=(off?`<b>${APP.selDay===td?'今日':''}休市</b>・`:'')+(nf?`<b style="color:var(--t-risk-fg)">${nf} 項故障</b>・`:'')+(!FL?(APP.selDay===td?(off?'沒有流程回報':'今天還沒有任何流程回報(休市或排程沒啟動)'):APP.selDay+' 沒有流程紀錄'):[ri>=0?`目前:<b style="color:var(--c-all)">${SX[ri][0]} ${SX[ri][1]}</b>`:'',pi>=0?`下一步 ${SX[pi][0]} ${SX[pi][1]}`:''].filter(Boolean).join('・')||(APP.selDay===td?'今天':'這天')+'流程已全部結束');{const mf=$('#mh_flow');if(mf)mf.innerHTML=`<span>${$('#rules_now').innerHTML}</span>`}
 FLOW={GP,SV,agg,off,FL:!!FL,past,isToday:APP.selDay===td,day:APP.selDay};drawFlow();drawBoard();
}
// ---- six-strategy integration (integration.json from build_integration.py) ----
const RK={RGMC:'rgmc',DISPO:'dispo',V41:'v41',TXN:'txn',L1:'l1',L4:'l4',STACK3:'stack3'};
function liveOld(){if(!APP.IG||!APP.state)return {};const X=APP.state.extra||{},chg=s=>X[s]&&X[s].chg!=null?X[s].chg/100:null;
 const wsum=(pairs)=>{let v=0,n=0;pairs.forEach(([s,w])=>{const c=chg(s);if(c!=null){v+=w*c;n++}});return n?v:null};
 const today=APP.state.updated.slice(0,10),v=APP.IG.v41,lev=v.as_of<today?v.execution_target_lev:v.current_lev;
 return {rgmc:wsum(APP.IG.rgmc.rows.map(r=>[r.sid,r.w||0])),dispo:wsum(Object.entries((APP.IG.dispo||{}).positions||{})),
  v41:APP.state.tx&&APP.state.tx.chg!=null?lev*APP.state.tx.chg/100:null,lev}}
// integration.json 的現價是收盤後算的(昨收):有今天的即時價(state.extra,元大證券為主)就蓋上去、報酬重算;沒有就留原值
function liveMark(){if(!APP.IG||!APP.state)return;const X=APP.state.extra||{},today=APP.state.updated.slice(0,10);
 const mk=(r,sid,pk,ck)=>{if(!('_p0' in r))r._p0=[r[pk],r.ret];const q=X[sid],p=q&&q.close>0&&String(q.date||'').slice(0,10)===today?q.close:null;
  r[pk]=p??r._p0[0];r.ret=p!=null&&r[ck]>0?p/r[ck]-1:r._p0[1]};
 (APP.IG.rgmc.rows||[]).forEach(r=>mk(r,r.sid,'px','cost'));
 const d=APP.IG.dispo||{};(d.rows||[]).forEach(r=>mk(r,r.stock_id,'mark_px','entry_px'));
 Object.entries(d.sim||{}).forEach(([s,m])=>mk(m,s,'mark_px','entry_px'))}
const perL1=day=>(IGAMT.L1||0)/Math.max(1,Object.keys((day&&day.l1)||{}).length||(((APP.state||{}).l1||{}).positions||[]).length);
const perL4=()=>(IGAMT.L4||0)/5;
function comboOf(r){if(!APP.IG||!SCH()[igScheme])return r.combo;const S=SCH()[igScheme],w=S.weights,ov=S.l1_overlay?'L1':null;let c=0,ws=0;Object.entries(w).forEach(([k,v])=>{if(k===ov)return;const x=r[RK[k]];if(x!=null){c+=v*x;ws+=v}});const l1=ov&&r[RK.L1]!=null?S.l1_overlay*r[RK.L1]:0;return ws?c/ws+l1:null}   // 新方案:L1 是 1.25x 疊加,不在權重裡
let IGAMT={};
const th=a=>`<tr>${a.map(([x,r])=>`<th${r?' class="r"':''}>${x}</th>`).join('')}</tr>`;
function detailStack3(){const x=APP.IG.stack3;if(!x)return;const amt=IGAMT.STACK3||0,per=amt/(x.k||10),rgs=new Set(APP.IG.rgmc.holdings);
 const stale=x.score_date<new Date().toISOString().slice(0,10);
 $('#d_stack3_sub').textContent=`${x.variant}・模型分數 ${x.score_date}・分配 ${money(amt)}`;
 $('#d_stack3_todo').innerHTML=`<b>今天要做:</b>`+(stale?`<span class="warn">模型分數只到 ${x.score_date},目前沒有每日打分流程,今天無法產生選股、不下單。</span>下表是最後一次的前 ${x.k} 名,示範每天的樣子。`:'')
  +` 規則:13:25 收盤競價買進分數前 ${x.k} 名(只選站上 20 日線、200 日線且 60 日報酬為正的股票),抱 5 天後在開盤賣出,仍在前 ${x.k} 名就續抱;每天最多換 2 檔;大盤(加權報酬指數)跌破 200 日線時全部空手。大盤閘:${x.gate_on?'<span class="up">開</span>':'<span class="dn">關</span>'}。`;
 $('#d_stack3_t thead').innerHTML=th([['排名'],['標的'],['分數','r'],['每檔金額','r'],['今日成交額','r'],['20 日均額','r'],['衝突']]);
 $('#d_stack3_t tbody').innerHTML=x.picks.map((r,i)=>`<tr class="${rgs.has(r.sid)?'bad-row':'ok-row'}"><td>${i+1}</td><td><span class="code">${r.sid}</span> ${esc(nm(r.sid))}${dtag(r.sid)}</td><td class="r">${(r.score*100).toFixed(1)}</td><td class="r">${money(per)}</td><td class="r">${money(r.amt)}</td><td class="r">${money(r.adv20)}</td><td>${rgs.has(r.sid)?'<span class="pill t-risk u-f11">RGMC 持有</span>':'<span class="pill t-ok u-f11">無</span>'}</td></tr>`).join('');
 const s=APP.IG.strategies.STACK3||{};
 $('#d_stack3_note').textContent=`三個選股模型(own_C、雙頭、lambdarank)的排名等權。回測(2023-01 ~ 2026-09,扣成本)年化 77%、Sharpe 2.08、MDD −26%;和 RGMC 日報酬相關 ${(APP.IG.corr.STACK3||{}).RGMC??'—'}、持股重疊約 7–16%。變體是看過結果才挑的,有挑選偏誤;2025 年明顯弱於 RGMC。`}
// ultra15 / long_alloc:只給目標倉位(不在資金分配方案內、沒有實單)
const wpc=w=>(w<0?'−':'')+Math.abs(w*100).toFixed(1)+'%';
function detailU15(){const u=APP.IG.ultra15;if(!u||!u.rows)return;
 $('#d_u15_sub').innerHTML=`本季 ${u.entry_date} 開盤換股・至 ${u.as_of} <span class="${cls(u.qtd)}">${pct(u.qtd)}</span>`;
 $('#d_u15_t thead').innerHTML=th([['標的'],['目標權重','r'],['本季報酬','r']]);
 $('#d_u15_t tbody').innerHTML=u.rows.map(r=>`<tr><td><span class="code">${r.sid}</span> ${esc(r.name||nm(r.sid))}</td><td class="r">${wpc(r.w)}</td><td class="r ${cls(r.ret)}">${pct(r.ret,1)}</td></tr>`).join('')}
function detailLA(){const a=APP.IG.lalloc;if(!a)return;
 $('#d_la_sub').textContent=a.error?'':`訊號日 ${a.as_of}・兩池各自 100%・手動下單`;
 $('#d_la_t thead').innerHTML=th([['池'],['目標倉位(占該池權益,0% 不列)']]);
 $('#d_la_t tbody').innerHTML=a.error?`<tr><td colspan="2" class="warn">訊號讀取失敗:${esc(a.error)}</td></tr>`:(a.pools||[]).map(p=>
  `<tr><td>${p.name==='TW Mr'?'台股':'美股'}</td><td class="u-wsn">${Object.entries(p.targets).filter(([,w])=>Math.abs(w)>=0.0005).map(([s,w])=>`${esc(s.replace('借款',''))} ${wpc(w)}`).join('・')}</td></tr>`).join('')}
function details(){if(!APP.IG)return;detailStack3();detailU15();detailLA();const today=new Date().toISOString().slice(0,10);
 // L4
 const picks=(((APP.state&&APP.state.cap)||{}).l4_picks)||[],ent=new Map((((APP.state&&APP.state.l4)||{}).entry||[]).map(e=>[e.sid,e])),p4=IGAMT.L4||0;
 $('#d_l4_sub').textContent=`監看快照 ${APP.state?.updated||'待更新'}・${picks.length} 檔・分配 ${money(p4)}`;
 $('#d_l4_todo').innerHTML=picks.length?`<b>操作規則　</b>13:25 收盤競價買進下面 ${picks.length} 檔(每檔約 ${money(p4/Math.max(1,picks.length))}),次一交易日 09:00 開盤競價全部賣出。處置股要先預繳,動能選股與跳空放空當日的標的要跳過。`:'快照中尚無選股(09:05 之後產生)。';
 const l4d=APP.state?APP.state.updated.slice(0,10):today;
 $('#d_l4_t thead').innerHTML=th([...STD8,...EX2,['預測隔夜','r'],['20 日均額','r'],['衝突'],['狀態']]);
 const rgs=new Set(APP.IG.rgmc.holdings),l1s=new Set((((APP.state&&APP.state.l1)||{}).positions||[]).map(p=>p.sid));
 const l4K=Math.min(5,picks.length),l4Z=l4K*(l4K+1)/2+(5-l4K)*l4K,l4R=picks.map((x,i)=>{const e=ent.get(x.sid),tw=i<5?(5-i)/l4Z:0;return {sid:x.sid,name:x.name,shares:null,cost:e?e.entry:null,px:x.last??null,ret:e&&x.last?x.last/e.entry-1:null,w:e?(e.w??tw):0,tw,apx:e?e.entry:x.last,adv:x.adv20||0}}),l4L=std8Lots(l4R,p4);
 $('#d_l4_t tbody').innerHTML=picks.map((x,i)=>{const cf=[rgs.has(x.sid)?'動能選股持有':'',l1s.has(x.sid)?'快照日已放空':'',APP.dispo.has(x.sid)?'處置股':''].filter(Boolean);const e=ent.get(x.sid);
  return `<tr class="${cf.length?'bad-row':'ok-row'}">${std8Cells(l4R[i],l4L)}${ex2Cells(xw(l4d,'13:25',e?'收盤競價買進':'待收盤競價買進'),xw(tdNext(l4d),'09:00','開盤競價全部賣出'))}<td class="r up">+${(x.pred_bp/100).toFixed(2)}%</td><td class="r">${money(x.adv20)}</td><td>${cf.length?`<span class="pill t-risk u-f11">${cf.join('・')}</span>`:'<span class="pill t-ok u-f11">無</span>'}</td><td>${e?`已買 @ ${e.entry}`:'快照待買 13:25'}</td></tr>`}).join('')||'<tr><td colspan="14" class="sub">尚無選股</td></tr>';
 // 今早 09:00 開盤賣出的昨天部位(monitor.py closed_overnight)
 const co=(APP.state&&APP.state.closed_overnight)||[],xo=co.filter(c=>c.kind==='L4'),xh=co.find(c=>c.kind==='L4H'),xa=xo.length?xo.reduce((a,c)=>a+(c.w??1/xo.length)*(c.ret+(((APP.state.l4||{}).leg2||{})[c.sid]?0.5*(1+APP.state.l4.leg2[c.sid].gap)*(APP.state.l4.leg2[c.sid].ret||0):0)),0)/Math.max(1e-9,xo.reduce((a,c)=>a+(c.w??1/xo.length),0)):null;
 $('#d_l4_x_h').innerHTML=xo.length?`<b>快照日早盤出場　</b>${xo[0].date} 收盤買進的 ${xo.length} 檔,09:00 開盤賣出・排名加權報酬(扣成本,含第二腿)<span class="${cls(xa)}">${pct(xa)}</span>`+(xh?`・避險腿 <span class="${cls(xh.ret)}">${pct(xh.ret)}</span>・含避險 <span class="${cls(xa+xh.ret)}">${pct(xa+xh.ret)}</span>`:''):'<b>快照日早盤出場　</b>無(前一交易日沒有籌碼隔夜部位,或還沒開盤)';
 $('#d_l4_x thead').innerHTML=th([['標的'],['買進日'],['買進價','r'],['賣出價','r'],['賣出時間'],['報酬(扣成本)','r'],['損益(每檔 '+money(perL4())+')','r']]);
 $('#d_l4_x tbody').innerHTML=xo.map(c=>`<tr><td><span class="code">${c.sid}</span> ${esc(nm(c.sid))}${dtag(c.sid)}</td><td>${c.date}</td><td class="r">${c.entry}</td><td class="r">${c.exit}</td><td>${c.exit_t}</td><td class="r ${cls(c.ret)}">${pct(c.ret)}</td><td class="r ${cls(c.ret)}">${c.ret<0?'−':'+'}${money(Math.abs(c.ret*perL4()))}</td></tr>`).join('')||'<tr><td colspan="7" class="sub">快照日早盤沒有出場</td></tr>';
 $('#d_l4_note').textContent='2026-11-09 上線的精簡版規則:預算 = 籌碼隔夜分配 × 短線溫度倍數(0.25–1,只縮不放);前 5 名配額 5:4:3:2:1,整張、每檔 ≤ 5% 20 日均額、買不到一張遞補。隔天開盤賣出後,同一檔開盤 ≥ 昨收就現沖先賣 0.5 倍(第二腿,不佔資金),+7% 停損,收盤回補。預測隔夜 = 模型預測收盤到次一交易日開盤的超額報酬。不避險;研究回測 2022-01~2026-11 整張 1,000 萬:年化 107.5%、夏普值 3.64、最大回撤 −12%(競價衝擊未實測)。';
 // RGMC
 const g=APP.IG.rgmc,amt=IGAMT.RGMC||0,dtr=g.days_to_rebal;
 const rebalToday=igToday().rebalToday;
 $('#d_rgmc_sub').textContent=`資料日 ${g.as_of}・最近換股 ${g.last_rebal}・分配 ${money(amt)}`;
 $('#d_rgmc_todo').innerHTML=`<b>操作規則　</b>`+(!g.regime_on?'大盤開關關閉,全部現金,不買。':g.pending_action==='rebalance'&&!rebalToday?`<span class="warn">下個交易日換股</span>:引擎已依 ${g.as_of} 收盤排名定出新目標,AI 操盤手 09:05 賣出 ${g.rows.filter(r=>!(r.target_w>0)).length} 檔、13:10 買進 ${g.rows.filter(r=>r.new).length} 檔新標的(下表「新買進」,成本以 ${g.as_of} 收盤估算)。`:rebalToday?'<span class="warn">換股日</span>:AI 操盤手 09:05 先賣出(早盤場次)、13:10 買進(收盤前場次),依最新排名重新配置(每 7 個交易日一次)。':dtr===0?'資料日就是換股日,13:10 依排名配置。':`不換股,持有下面 ${g.rows.length} 檔;資料日後第 ${dtr} 個交易日換股。`)+(g.cash_w!=null?` 現金比例 ${Math.round(g.cash_w*100)}%。`:'');
 $('#d_rgmc_t thead').innerHTML=th([...STD8,...EX2]);
 // 換股:資料日後第 dtr 個交易日收盤排名 → 下個交易日 09:05 賣 / 13:10 買
 const nd=dtr>0?tdNext(g.as_of,dtr):g.as_of,nx=tdNext(nd),ex0=tdNext(g.as_of);
 const keepX=g.regime_on?xw(nx,'09:05'):xw(ex0,'09:05','大盤開關關閉,全部賣出');
 const rb=g.pending_action==='rebalance',rgR=g.rows.slice().sort((a,b)=>(b.target_w||0)-(a.target_w||0)).map(r=>({sid:r.sid,shares:r.shares,cost:r.cost,px:r.px,ret:r.new?0:r.ret,w:r.w,tw:r.target_w,adv:r.adv20||0,new:r.new,alloc:rb&&!(r.target_w>0)?'<span class="sub">換股賣出</span>':null,
  ed:r.new?xw(ex0,'13:10','待買進'):r.entry_date,xd:rb&&!(r.target_w>0)?xw(ex0,'09:05','換股賣出(跌出新目標)'):keepX})),rgL=std8Lots(rgR,amt);
 $('#d_rgmc_t tbody').innerHTML=rgR.map(r=>`<tr class="${r.new?'bad-row':''}">${std8Cells(r,rgL,r.new?' <span class="pill t-disp u-f11">新買進</span>':'')}${ex2Cells(r.ed,r.xd)}</tr>`).join('');
 $('#d_rgmc_note').textContent='持股來自動能選股回測引擎跑到最新資料日的理論部位(不讀帳戶)。股數(回測)是回測帳本的規模;依分配金額 = 分配金額 × 換股時目標,用整張分配器取整(每檔 ≤ 5% 20 日均額,買不到一張就跳過,附一張的金額),以現價估算。「新買進」= 引擎已排定、下個交易日買進的標的,股數(回測)= 回測帳本目標金額 ÷ 收盤,成本 = 收盤估算進場價。';
 {const hm=nowHM(),f=d=>d.slice(5).replace('-','/');const tg=g.thermo_gate===0;BX.RGMC={pos:!g.regime_on?'大盤開關關閉・全部現金':tg?'溫度閘關(長熱短冷)・全部現金':`${g.rows.filter(r=>!r.new).length} 檔持有中`,
  nt:rebalToday?(hm<'09:05'?'09:05':'13:10'):null,nx:!g.regime_on?'<span class="mute">—</span>':tg?'等溫度閘打開(閘開後下一個換股日進場)':rebalToday?(hm<'09:05'?nxt('09:05','換股賣出'):hm<'13:10'?nxt('13:10','換股買進'):'換股日'):rb?nxt(f(ex0),'換股(09:05 賣・13:10 買)'):nxt(f(nx),'下次換股')}}
 // DISPO
 const d=APP.IG.dispo,n=d.notes||{},pa=IGAMT.DISPO||0,k_=pa/(d.cap_base||1),held=d.positions||{},rows=d.rows||[];
 const tsid=new Set(rows.map(r=>r.stock_id));
 const dd=n.decision_date||d.as_of,tw_=d.weights||{};
 const act=r=>{const h=r.stock_id in held;if(r.period_end&&r.period_end<=dd)return h?['賣出','13:25 出關日收盤競價賣出','t-risk']:['不動','出關日,不進場','t-info'];return h?((tw_[r.stock_id]||0)>held[r.stock_id]+1e-4?['加碼','13:10 限價加碼一批','t-disp']:['續抱',`持有到 ${r.period_end} 出關日`,'t-ok']):['買進','13:10 限價買進','t-disp']};
 const hpe=d.held_pe||{},extra=Object.keys(held).filter(s=>!tsid.has(s)),exits=extra.filter(s=>!hpe[s]||hpe[s]<=dd),keeps=extra.filter(s=>hpe[s]&&hpe[s]>dd);
 const nb=rows.filter(r=>['買進','加碼'].includes(act(r)[0])).length,ns=rows.filter(r=>act(r)[0]==='賣出').length+exits.length;
 $('#d_dispo_sub').textContent=`決策日 ${dd}・持有截至 ${d.positions_as_of||'—'}・目標 ${rows.length} 檔・分配 ${money(pa)}`;
 $('#d_dispo_todo').innerHTML=`<b>${dd} 操作規則　</b>AI 操盤手收盤前場次下單 — 13:10 買進/加碼 ${nb} 檔、13:25 收盤競價賣出 ${ns} 檔、續抱 ${rows.filter(r=>act(r)[0]==='續抱').length+keeps.length} 檔。規則:處置期結束前倒數 5~2 個交易日每天進一批(每批 10%、單檔上限 40%;含上市第二次處置,排最後),出關日 13:25 收盤競價賣出(現價 ×0.97);買進價不追超過公告日收盤 +3%。`;
 $('#d_dispo_t thead').innerHTML=th([...STD8,...EX2,['處置類別'],['買進上限','r'],['決策日動作']]);
 const peX=(pe,proj,how)=>xw(pe,'13:25',(how||'出關日收盤競價賣出')+(proj?'(出關日推估)':''));
 const cb=d.cap_base||1,liq=d.liq||{};
 const dpR=rows.map(r=>{const [a]=act(r),h=r.stock_id in held,px=r.mark_px??r.ref_price_basis,sh=r.target_shares||0;
  return {sid:r.stock_id,shares:sh,cost:r.entry_px??null,px,ret:r.ret??null,w:h?held[r.stock_id]:0,tw:a==='賣出'||a==='不動'?0:sh*r.ref_price_basis/cb,apx:r.ref_price_basis,adv:(liq[r.stock_id]||{}).adv20||0}}),dpL=std8Lots(dpR,pa);
 const sim=d.sim||{},blank=(s,w)=>{const m=sim[s];return `<td><span class="code">${s}</span> ${esc(nm(s))}</td><td class="r">—</td><td class="r">${m?m.entry_px:'—'}</td><td class="r">${m?m.mark_px:'—'}</td><td class="r ${m?cls(m.ret):''}">${m?pct(m.ret,1):'—'}</td><td class="r">${w==null?'—':pct(w,1)}</td><td class="r">0.0%</td><td class="r">${m?`<span class="sub">一張 ${money(LOT*m.mark_px)}</span>`:'—'}</td>`};
 $('#d_dispo_t tbody').innerHTML=rows.map((r,i)=>{const [a,why,c]=act(r),cap=r.ref_price_basis*(1+(r.chase_cap_pct||0));
  return `<tr class="${a==='續抱'||a==='不動'?'ok-row':'bad-row'}">${std8Cells(dpR[i],dpL,rgs.has(r.stock_id)?' <span class="pill t-risk u-f11">動能選股持有→讓出</span>':'')}${ex2Cells(r.entry_date,r.period_end?peX(r.period_end,r.period_end_mode==='projected'):'—')}<td>${esc(r.measure||'')}・${r.auction_interval_minutes||'—'} 分盤</td><td class="r">${cap.toFixed(2)}</td><td><span class="pill ${c} u-f11">${a}</span> <span class="sub">${why}</span></td></tr>`}).join('')
  +exits.map(s=>`<tr class="bad-row">${blank(s,held[s])}${ex2Cells((sim[s]||{}).entry_date,hpe[s]?peX(dd,false,`出關日 ${hpe[s]} 已到,收盤競價賣出`):xw(dd,'13:25','收盤競價賣出'))}<td class="sub">已持有</td><td class="r">—</td><td><span class="pill t-risk u-f11">賣出</span> <span class="sub">13:25 競價賣出</span></td></tr>`).join('')
  +keeps.map(s=>`<tr class="ok-row">${blank(s,held[s])}${ex2Cells((sim[s]||{}).entry_date,peX(hpe[s]))}<td class="sub">不在決策日新目標內;依賣出保護抱到出關日</td><td class="r">—</td><td><span class="pill t-ok u-f11">續抱</span></td></tr>`).join('')
  +(d.skipped||[]).filter(x=>!(x.stock_id in held)).map(x=>`<tr>${blank(x.stock_id,null)}${ex2Cells(sim[x.stock_id]?xw(sim[x.stock_id].entry_date,'13:10',`理論進場 @ ${sim[x.stock_id].entry_px}`):'<span class="sub">未進場</span>','—')}<td colspan="2" class="sub">${x.reason==='gross_weight_cap'?'名額已滿(總權重上限)':x.reason}</td><td><span class="pill t-info u-f11">跳過</span></td></tr>`).join('')
  ||'<tr><td colspan="13" class="sub">決策日沒有目標</td></tr>';
 $('#d_dispo_note').textContent=`持有 = 處置股程式前一交易日(${d.positions_as_of||'—'})的理論部位,不讀帳戶;目前權重 = 該部位佔試算資金比例,換股時目標 > 目前權重 = 決策日加碼一批。股數(回測)= 處置股程式用試算資金 ${money(d.cap_base)} 算出的目標股數;成本 = 進場窗第一天收盤;換股時目標 = 目標股數 × 公告日收盤 ÷ 試算資金;依分配金額用整張分配器(每檔 ≤ 5% 20 日均額)。已持有但不在目標內、或被跳過的名單:成本 = 同一進場窗第一天收盤(理論,進場日 = 出關日往前 4 個交易日),依分配金額欄列一張的金額。出關日標「推估」= 依處置天數推算,公告後以實際為準。`;
 BX.DISPO={pos:`目標 ${rows.length}・持有 ${Object.keys(held).length} 檔`,nt:nb?'13:10':ns?'13:25':null,nx:nb||ns?[nb?nxt('13:10',`買 ${nb} 檔`):'',ns?nxt('13:25',`賣 ${ns} 檔`):''].filter(Boolean).join(' '):'決策日不動'};
 // V41
 const v=APP.IG.v41,eqv=IGAMT.V41||0,px=v.index_close||1,lot=x=>x*eqv/(px*10);
 const dl=Math.round(lot(v.execution_target_lev))-Math.round(lot(v.current_lev));
 $('#d_v41_sub').textContent=`訊號日 ${v.as_of}・台指 ${px.toLocaleString()}・分配 ${money(eqv)}(保證金權益)`;
 $('#d_v41_todo').innerHTML=`<b>操作規則　</b>15:00 夜盤把槓桿從 <b>${v.current_lev}x</b> 調到 <b>${v.execution_target_lev}x</b>,以分配金額換算約微台 ${Math.round(lot(v.current_lev))} → ${Math.round(lot(v.execution_target_lev))} 口(${dl>=0?'加':'減'} ${Math.abs(dl)} 口)。理論回撤 ${pct(-v.settlement_drawdown,1)}。`;
 const F=futPlan(),txs=(APP.state&&APP.state.txn)||{},txe=txs.entry||null,lv=x=>(x*100).toFixed(0)+'%';
 $('#d_v41_t thead').innerHTML=th([['策略'],...STD8,...EX2]);
 const vd=APP.state?APP.state.updated.slice(0,10):today;
 const fr=F?[[tag('V41'),{label:'台指期・'+F.ctn,shares:F.cur+' 口',cost:v.avg_cost?Math.round(v.avg_cost).toLocaleString():null,px:Math.round(F.px).toLocaleString(),ret:v.avg_cost?F.px/v.avg_cost-1:null,w:lv(v.current_lev),tw:lv(v.execution_target_lev),alloc:`${F.tgt} 口<span class="sub"> · 名目 ${money(v.execution_target_lev*eqv)}</span>`,
   ed:v.avg_cost_since?xw(v.avg_cost_since,'','換月建倉'):null,xd:`無固定出場日 <span class="sub">每天 15:00 依訊號調口數,目標槓桿降到 0 才全部出場;到期前換月</span>`}],
  [tag('TXN'),{label:'台指期隔夜'+(txe?'・'+txe.contract:''),shares:txe?F.txn+' 口':'—',cost:txe?txe.entry.toLocaleString():null,px:(APP.state&&APP.state.tx&&APP.state.tx.last)?APP.state.tx.last.toLocaleString():null,ret:txe?txs.mark:null,w:txe?lv(F.ov):'0%',tw:lv(F.ov),alloc:`${F.txn} 口<span class="sub"> · 名目 ${money(F.ov*F.txe)}</span>`,
   ed:xw(vd,'13:30',txe?'市價買進':'待 13:30 市價買進'),xd:xw(tdNext(vd),'09:00','市價平倉')}]]:[];
 $('#d_v41_t tbody').innerHTML=fr.map(([k,r])=>`<tr><td>${k}</td>${std8Cells(r,{})}${ex2Cells(r.ed,r.xd)}</tr>`).join('');
 $('#d_v41_t2 thead').innerHTML=th([['項目'],['數值','r']]);
 const hist=(v.lev_hist||[]).map(x=>x[1]);
 $('#d_v41_t2 tbody').innerHTML=[['目前槓桿',v.current_lev+'x'],['訊號目標槓桿',v.execution_target_lev+'x'],['槓桿上限',v.gap_cap+'x'],['訊號口徑',v.execution_policy],['基差 / 大額交易人資料日',`${v.basis_as_of} / ${v.net10_as_of}`]].map(([a,b])=>`<tr><td>${a}</td><td class="r">${esc(b)}</td></tr>`).join('')+`<tr><td>近 ${hist.length} 天槓桿</td><td>${spark(hist,css('--c-v4'))}</td></tr>`;
 $('#d_v41_note').textContent=`期貨用同一套 8 欄:股數→口數,目前權重 / 換股時目標→槓桿(名目 ÷ 權益),依分配金額→依分配金額換算的口數;成本 = 期貨理論帳本的平均成本(${v.avg_cost_since||'—'} 換月建倉起算,加碼加權平均、減碼不變;實際帳戶成本未接)。理論值用 13:45 結算價計算,會高估報酬。實盤由期貨自動下單程式每天 15:00 依權益算口數。10/15 理論單日 −24.9%(台指 −3.8% × 約 6.5 倍槓桿)。`;
}

// STACK3 先不上網頁(使用者 2026-10-19 指示):資料照產生,畫面不顯示
function hideStack3(j){delete j.stack3;if(j.strategies)delete j.strategies.STACK3;if(j.corr){delete j.corr.STACK3;Object.values(j.corr).forEach(r=>delete r.STACK3)}
 if(j.schemes)Object.keys(j.schemes).forEach(k=>{if((j.schemes[k].weights||{}).STACK3)delete j.schemes[k]});
 if(j.recent)Object.values(j.recent).forEach(r=>delete r.STACK3);
 if(j.schemes)Object.values(j.schemes).forEach(v=>{if(v.label)v.label=v.label.replace(/[((]不?含 ?STACK3[))]/g,'')});
 if(j.notes)j.notes=j.notes.map(n=>n.split(/(?<=[。;;])/).filter(x=>!/STACK3/.test(x)).join('')).filter(n=>n.trim());return j}
let igScheme='plan';
async function monitorRefs(){
 const [j,d]=await Promise.all([gj('integration.json'),gj('dispo.json'),loadNames()]);
 if(d)APP.dispo=new Set(d);
 if(!j){$('#ig_note').textContent='讀不到 integration.json:請先執行 python build_integration.py';return}
 APP.IG=hideStack3(j);document.body.classList.toggle('rgx',RGX());const nv=$('#note_v41'),av=j.v41_presets&&j.v41_presets.active;if(nv&&av)nv.textContent=(VCN[av]||av)+'（配置快照）'
}
const IGN={RGMC:['RGMC','動能選股,每 7 個交易日換股'],DISPO:['DISPO','處置股,出關前進場'],V41:['V41','台指期槓桿多單(保證金)'],L1:['L1','跳空股開盤放空・當沖額度'],L4:['L4','籌碼選股隔夜・收盤買開盤賣'],TXN:['TXN','台指期隔夜多單'],STACK3:['STACK3','三模型排名選股・收盤買抱 5 天']};
const IGC={RGMC:'--c-rg',DISPO:'--c-dp',V41:'--c-v4',L1:'--c-l1',L4:'--c-l4',TXN:'--c-txn',STACK3:'--c-s3'};
function igAlloc(s,T){const amt={};Object.entries(s.weights).forEach(([k,v])=>amt[k]=v*T);return {amt}}
function igChart(){const W=800,H=180,sc=SCH(),ks=['old','rec','ewv','all','plan'].filter(k=>sc[k]),col={all:'--c-all',ewv:'--acc',rec:'--c-txn',old:'--mute2',plan:'--ok'};
 const L=v=>Math.log1p(v);   // log scale so the leveraged old mix does not flatten the others
 const all=ks.flatMap(k=>sc[k].curve.map(p=>L(p[1])));const lo=Math.min(0,...all),hi=Math.max(...all);const D=[...new Set(ks.flatMap(k=>sc[k].curve.map(p=>p[0])))].sort(),DI=new Map(D.map((d,i)=>[d,i])),n=D.length;
 const X=d=>(DI.get(d)/(n-1)*W).toFixed(1),Y=v=>(H-(L(v)-lo)/(hi-lo||1)*H).toFixed(1);
 let p=`<path d="M0 ${Y(0)} H${W}" stroke="var(--btn)" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>`;
 ks.forEach(k=>p+=`<path d="${sc[k].curve.map((q,i)=>(i?'L':'M')+X(q[0])+' '+Y(q[1])).join(' ')}" stroke="var(${col[k]})" stroke-width="${k===igScheme?2.4:1.3}" fill="none" vector-effect="non-scaling-stroke"/>`);
 const CV=Object.fromEntries(ks.map(k=>[k,new Map(sc[k].curve)]));
 HV.ig={x:D.map((_,i)=>i/(n-1)),tip:i=>`<div class="sub">${D[i]}</div>`+ks.map(k=>{const v=CV[k].get(D[i]);return `<div class="r"><span><i style="background:var(${col[k]})"></i>${esc(sc[k].label)}</span><b class="num ${cls(v)}">${v==null?'—':pct(v,0)}</b></div>`}).join('')};
 $('#ig_chart').innerHTML=`<div class="between sub"><span>各方案累積報酬(對數刻度,回測 ${APP.IG.window[0]} ~ ${APP.IG.window[1]})</span><span class="num">${ks.map(k=>pct(sc[k].curve.at(-1)[1],0)).join(' / ')}</span></div><svg data-hv="ig" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="資金分配方案累積報酬" style="width:100%;height:180px;background:var(--card2);border-radius:6px">${p}</svg>`;
 $('#ig_legend').innerHTML=ks.map(k=>`<span><i style="background:var(${col[k]})"></i>${sc[k].label} <span class="num">夏普值 ${sc[k].sharpe.toFixed(2)}</span></span>`).join('')}
function integ(){
 if(!APP.IG)return;
 // allocation
 seg($('#ig_seg'),Object.entries(SCH()).map(([k,v])=>[k,v.label.split(':').pop()]),igScheme,k=>{$('#scheme').open=false;$('#scheme summary').focus({preventScroll:true});igScheme=k;try{localStorage.setItem('ig_scheme_v5',k)}catch(_){}integ();render()});
 if(!SCH()[igScheme])igScheme='all';
 const s=SCH()[igScheme],T=+$('#c_total').value||0,{amt}=igAlloc(s,T),old=SCH().old;IGAMT=amt;$('#ig_cur').textContent=s.label+(HEDGE()?'・籌碼隔夜避險':'')+(s.note?'・'+s.note:'');
 $('#ig_kpi').innerHTML=[['方案夏普值',s.sharpe.toFixed(2),`現況 ${old.sharpe.toFixed(2)}`],['年化報酬・單利',pct(s.cagr_s,0),`現況 ${pct(old.cagr_s,0)}`],['年化報酬・複利',pct(s.cagr,0),`現況 ${pct(old.cagr,0)}`],['最大回撤・單利',pct(s.mdd_s,1),`現況 ${pct(old.mdd_s,1)}`],['最大回撤・複利',pct(s.mdd,1),`現況 ${pct(old.mdd,1)}`],['最差一年夏普值',Math.min(...Object.values(s.years)).toFixed(2),Object.entries(s.years).map(([y,v])=>y.slice(2)+':'+v.toFixed(1)).join(' ')]]
  .map(([l,v,n])=>`<div class="card kpi" style="--kc:var(--c-all)"><div class="sub">${l}</div><div class="v num">${v}</div><div class="sub num">${n}</div></div>`).join('');
 $('#ig_tbl tbody').innerHTML=Object.keys(s.weights).map(k=>{const st=APP.IG.strategies[k];
  return `<tr><td>${tag(IGN[k][0])}</td><td class="r">${(s.weights[k]*100).toFixed(1)}%<i aria-hidden="true" style="display:block;height:4px;margin-top:4px;background:var(--acc);width:${100*Math.abs(s.weights[k])/Math.max(1,...Object.values(s.weights).map(Math.abs))}%"></i></td><td class="r"><b>${money(amt[k])}</b></td><td class="r ${cls(st.cagr_s)}">${pct(st.cagr_s,0)} / ${pct(st.cagr,0)}</td><td class="r">${st.sharpe.toFixed(2)}</td><td class="r dn">${pct(st.mdd_s,1)} / ${pct(st.mdd,1)}</td><td class="u-fi u-f12 u-c-ink3">${IGN[k][1]}</td></tr>`+(k==='V41'?futRows(amt):'')}).join('')
;
 igChart();
 // conflict rules + today's checks
 const R=[[true,'期貨只下一張淨單','期貨、台指隔夜(各自一份資金)和籌碼隔夜避險(可開關)在同一個期貨帳戶軋成淨口數;15:00 期貨調倉時要把當時未平的疊加與避險口數算進去,否則會被當成多出來的口數修掉'],
  [true,'資金不互相佔用','跳空放空用當沖額度(收盤前平倉不佔現金);籌碼隔夜佔現金(T+2 交割,隔天賣出回補);期貨策略用期貨帳戶保證金']];
 $('#ig_rules').innerHTML=R.map(([,t,d])=>`<div><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><span class="u-f13 u-fw5 u-c-ink">${t}</span><span style="font-size:12px;color:var(--ink3);line-height:1.5">${esc(d)}</span></div></div>`).join('');
 // correlation
 const K=['RGMC','DISPO','V41','L1','L4','TXN'].filter(k=>!(k==='RGMC'&&RGX()));
 $('#ig_corr thead').innerHTML=`<tr><th></th>${K.map(k=>`<th class="r">${tag(IGN[k][0])}</th>`).join('')}</tr>`;
 $('#ig_corr tbody').innerHTML=K.map(a=>`<tr><td>${tag(IGN[a][0])}</td>${K.map(b=>{const v=APP.IG.corr[a][b],al=a===b?0:Math.min(1,Math.abs(v)/0.6);return `<td class="r" style="background:color-mix(in srgb,var(${v>0?'--warn':'--c-txn'}) ${Math.round(al*35)}%,transparent)">${a===b?'—':v.toFixed(2)}</td>`}).join('')}</tr>`).join('');
 details();futRender();
 $('#ig_note').textContent='回測期間 '+APP.IG.window.join(' ~ ')+'。'+APP.IG.notes.join('。')+'。權重 = 最近一年的平均權重;反波動 = 波動越大的策略分越少。分配是研究建議,實際配置由你決定。';
}

// ---- 今天期貨實際下單(futures_today.json:serve.py 在 auto_daily 期貨完成後解析 futures/auto_trader.log)----
let FT=null;
function renderFT(){const box=$('#fut_real');if(!box)return;const today=new Date().toISOString().slice(0,10);
 if(!FT||FT.date!==today){box.innerHTML=`<div class="note">今天的期貨自動下單(15:00)還沒完成或還沒解析;完成後一分鐘內自動更新。</div>`;return}
 const st={done:['t-ok','已完成'],aborted:['t-risk','中止'],running:['t-info','進行中'],no_run:['','未執行']}[FT.status]||['',FT.status];
 const mix=s=>(s||'').replace(/[{}' ]/g,'').replace(/MXF:/,'小台 ').replace(/TMF:/,'微台 ').replace(/TXF:/,'大台 ').replace(/,/g,'、');
 const rows=(FT.fills||[]).map(f=>`<tr><td>${f.time}</td><td>${f.side}</td><td>${esc(f.sym)}</td><td class="r">${f.qty}</td><td class="r">${f.px.toLocaleString()}</td></tr>`).join('')||'<tr><td colspan="5" class="sub">沒有成交(差額太小不調或中止)</td></tr>';
 box.innerHTML=`<div style="display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:8px;background:var(--card2)">
  <div class="between"><b>今天期貨實際下單</b><span><span class="pill ${st[0]} u-f11">${st[1]}</span> <span class="sub num">${FT.done_time||''}・嘗試 ${FT.attempts||0} 次</span></span></div>
  <div class="num" style="font-size:13px;color:var(--ink2);line-height:1.7">目標槓桿 <b>${FT.target_lev??'—'}x</b>(結算價 ${FT.settle?.toLocaleString()??'—'})・目標 ${FT.target_lots??'—'} 口 / 原有 ${FT.current_lots??'—'} 口 / 差 ${FT.diff>0?'+':''}${FT.diff??'—'} 口(微台等值)・拆單 ${esc(FT.split||'—')}<br>
  驗倉:${FT.verified?`${FT.verified.lots_micro} 口(${mix(FT.verified.mix)})・權益 ${money(FT.verified.equity)}`:'—'}${FT.abort?`<br><span class="warn">${esc(FT.abort)}</span>`:''}</div>
  <div class="tbl"><table><thead><tr><th>時間</th><th>方向</th><th>合約</th><th class="r">口數</th><th class="r">成交價</th></tr></thead><tbody class="num">${rows}</tbody></table></div>
  ${(FT.warnings||[]).map(w=>`<div class="note u-c-warn">${esc(w)}</div>`).join('')}</div>`}
// ---- 期貨即時權益與倉位(兩個元大帳戶)----
// 基準 = 最近一次券商查帳(futures_position{,_2}.json,auto_trader / night_stop / position_snapshot 查帳時寫):base = 權益 − 浮動損益
// 即時權益 = base + Σ 淨口數 ×(即時價 − 成本)× 每點價值;即時價用元大行情常駐的同月台指期(小台/微台也用台指期價,差幾點)
let FPS=[null,null];
const PNM={TXF:'大台',MXF:'小台',TMF:'微台'},nt=x=>x==null||isNaN(x)?'—':Math.round(x).toLocaleString(),snt=x=>x==null||isNaN(x)?'—':(x>0?'+':x<0?'−':'')+Math.abs(Math.round(x)).toLocaleString();
function fpLive(P){if(!P||P.base==null)return null;
 const fresh=!!(YQ&&YQ.updated>P.time),q=(YQ&&YQ.quotes)||{};
 const rows=Object.entries(P.contracts||{}).filter(([s])=>!!PNM[s.slice(0,3)]).map(([s,c])=>{const lq=fresh?q['TXF'+s.slice(3)]:null,px=(lq&&lq.last)||c.last_px;return {s,...c,px,live:!!(lq&&lq.last),pnl:c.net*(px-c.open_px)*c.point}});
 const ssfRows=Object.entries(P.ssf_contracts||{}).map(([s,c])=>({s,net:+(c.net||0),open_px:+(c.open_px||0),last_px:+(c.last_px||0),unit:+(c.unit||2000),im:+(c.im||0),mmkt:+(c.mmkt||0)}));
 const ssfFlt=ssfRows.reduce((a,r)=>a+r.mmkt,0),ssfIm=+(P.ssf_im||0)||ssfRows.reduce((a,r)=>a+r.im,0);
 const live=fresh&&rows.every(r=>r.live),flt=rows.reduce((a,r)=>a+r.pnl,0)+ssfFlt;
 return {P,rows,ssfRows,ssfIm,live,eq:live?P.base+flt:P.equity,flt:live?flt:P.float_pnl,chg:live?P.base+flt-P.equity:0,t:live?YQ.updated:P.time,
  tx:rows.reduce((a,r)=>a+r.net*r.point/200,0),mv:rows.reduce((a,r)=>a+r.net*r.px*r.point,0)}}   // tx 大台等值口數、mv 台指名目市值(不含 SSF)
const txl=v=>`大台 ${v<0?'−':''}${(+Math.abs(v).toFixed(2)).toLocaleString()} 口`;
function renderFP(){const L=FPS.map(fpLive),el=$('#futEqCell'),box=$('#fut_live');
 const posTxt=x=>(x.rows.length?txl(x.tx):'空手')+(x.ssfRows.length?` + SSF ${x.ssfRows.length}檔`:'');
 if(el){const hd=`<div class="l"><span>期貨權益快照 <span class="lock">私密</span></span><span class="num">${L.some(x=>x&&x.live)?(L.find(x=>x&&x.live).t.slice(5,19)):'查帳值'}</span></div>`;
  if(!L.some(Boolean))el.innerHTML=hd+`<div class="v num mute">—</div><div class="sub">還沒有新格式的查帳快照(下次 15:00 查帳後出現)</div>`;
  else{const tot=L.reduce((a,x)=>a+(x?x.eq:0),0),ft=L.reduce((a,x)=>a+(x?x.flt:0),0),mv=L.reduce((a,x)=>a+(x?x.mv:0),0);
   el.innerHTML=hd+`<div class="v num">${nt(tot)}</div><div class="sub" style="line-height:1.6">${L.map((x,i)=>x?`帳戶${i+1} <b class="num u-c-ink">${nt(x.eq)}</b> ${posTxt(x)}`:`帳戶 ${i+1} —`).join('<br>')}<br>台指市值 <b class="num u-c-ink">${money(Math.abs(mv))}</b>${tot?`(${(mv/tot).toFixed(2)}x)`:''}・未平倉 <b class="num ${cls(ft)}">${snt(ft)}</b></div>`}}
 if(!box)return;
 if(!L.some(Boolean)){box.innerHTML='';return}
 const th='<tr><th>帳戶</th><th>合約</th><th class="r">口數</th><th class="r">大台等值</th><th class="r">成本</th><th class="r">現價</th><th class="r">名目市值</th><th class="r">未平倉損益</th></tr>';
 const tr=L.map((x,i)=>!x?`<tr><td>帳戶 ${i+1}</td><td colspan="7" class="sub">沒有查帳快照</td></tr>`:(x.rows.length?x.rows:[null]).map(r=>r?`<tr><td>帳戶 ${i+1}</td><td>${esc(r.s)} ${PNM[r.s.slice(0,3)]||''}</td><td class="r ${cls(r.net)}">${r.net>0?'+':''}${r.net}</td><td class="r ${cls(r.net)}">${(r.net>0?'+':'')+(+(r.net*r.point/200).toFixed(2))}</td><td class="r">${r.open_px.toLocaleString(undefined,{maximumFractionDigits:1})}</td><td class="r">${r.px.toLocaleString()}${r.live?'':' <span class="sub">券商</span>'}</td><td class="r">${snt(r.net*r.px*r.point)}</td><td class="r ${cls(r.pnl)}">${snt(r.pnl)}</td></tr>`:`<tr><td>帳戶 ${i+1}</td><td colspan="7" class="sub">台指空手</td></tr>`).join('')).join('');
 const ssfAll=L.flatMap((x,i)=>x?x.ssfRows.map(r=>({...r,acct:i+1})):[]);
 const ssfTbl=ssfAll.length?`<div class="between" style="margin-top:4px"><b>個股期貨（SSF）配對持倉</b><span class="sub num">合計 SSF IM ${nt(L.reduce((a,x)=>a+(x?x.ssfIm:0),0))}</span></div><div class="tbl"><table><thead><tr><th>帳戶</th><th>SSF 合約</th><th class="r">口數</th><th class="r">股數/口</th><th class="r">成本</th><th class="r">券商現價</th><th class="r">原始保證金</th><th class="r">未平倉損益</th></tr></thead><tbody class="num">${ssfAll.map(r=>`<tr><td>帳戶 ${r.acct}</td><td>${esc(r.s)}</td><td class="r ${cls(r.net)}">${r.net>0?'+':''}${r.net}</td><td class="r">${r.unit.toLocaleString()}</td><td class="r">${r.open_px.toLocaleString(undefined,{maximumFractionDigits:2})}</td><td class="r">${r.last_px.toLocaleString(undefined,{maximumFractionDigits:2})}</td><td class="r">${nt(r.im)}</td><td class="r ${cls(r.mmkt)}">${snt(r.mmkt)}</td></tr>`).join('')}</tbody></table></div>`:'';
 const acc=L.map((x,i)=>!x?'':`<div class="num" style="font-size:13px;color:var(--ink2);line-height:1.7">帳戶 ${i+1}:即時權益 <b style="color:var(--ink);font-size:15px">${nt(x.eq)}</b>${x.live?`(比查帳時 <span class="${cls(x.chg)}">${snt(x.chg)}</span>)`:''}・未平倉 <span class="${cls(x.flt)}">${snt(x.flt)}</span>・${x.rows.length?`${txl(x.tx)}・名目市值 ${nt(Math.abs(x.mv))}(${(x.mv/x.eq).toFixed(2)}x 權益)`:'台指空手'}${x.ssfRows.length?`・SSF ${x.ssfRows.length} 檔 (IM ${nt(x.ssfIm)})`:''}${x.P.withdraw?`・策略認列 ${nt(x.eq-x.P.withdraw)}(扣 ${nt(x.P.withdraw)})`:''}<br><span class="sub">券商查帳 ${esc(x.P.time.slice(5,16))} 權益 ${nt(x.P.equity)}・${x.live?`行情 ${esc(x.t.slice(11,19))} 重算`:'行情比查帳舊或沒有報價,顯示券商查帳值'}</span></div>`).join('');
 box.innerHTML=`<div style="display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:8px;background:var(--card2)">
  <div class="between"><b>期貨帳戶即時權益與倉位</b><span class="sub">兩個元大帳戶・每 3 秒更新</span></div>${acc}
  <div class="tbl"><table><thead>${th}</thead><tbody class="num">${tr}</tbody></table></div>
  ${ssfTbl}
  <div class="note">即時權益 = 券商查帳時的權益 − 當時浮動損益 + 台指即時浮動損益 + SSF 券商查帳損益（台指與個股期貨獨立拆表、不混算大台等值）。查帳後若有平倉 / 新倉(尾盤、夜盤停損、轉倉、SSF 配對),要等下一次查帳才會反映;想立刻對帳跑 <code>futures/position_snapshot.py [--account 2]</code>。</div></div>`}
// ---- 轉倉價差(state.roll:monitor.py 用 core/futures_roll 算)----
let ROLL=null;
function renderRoll(){const box=$('#roll_box');if(!box)return;const R=ROLL;rollCell(R);
 if(!R){box.innerHTML='<div class="note">讀不到 data/roll.json(serve.py 每分鐘產生)。</div>';return}
 $('#roll_sub').textContent=`${R.src||''}・更新 ${(R.updated||'').slice(11,16)}`;
 if(R.error){box.innerHTML=`<div class="note u-c-warn">${esc(R.error)}</div>`;return}
 const k=R.nt_per_bp||0,nt=bp=>k?` ≈ NT$${Math.round(Math.abs(bp)*k).toLocaleString()}`:'';
 const pm=R.pct,lv=pm==null?['','—']:pm<=30?['t-ok','便宜']:pm>=70?['t-risk','偏貴']:['t-info','普通'];
 const dm=R.median_bp==null?null:R.bp-R.median_bp;
 const held=R.by_symbol?Object.entries(R.by_symbol).filter(([,n])=>n).map(([s,n])=>`${s} ${n}`).join('、'):'';
 box.innerHTML=`<div style="display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:8px;background:var(--card2)">
  <div class="between"><b class="num">${esc(R.near)} → ${esc(R.next)}・到期 ${R.expiry}(剩 ${R.n} 個交易日)</b><span class="pill ${lv[0]} u-f11">近三個月比:${lv[1]}</span></div>
  <div class="num" style="font-size:14px;color:var(--ink);line-height:1.8">月價差 <b>${R.spread_pt>0?'+':''}${R.spread_pt} 點(${R.bp>0?'+':''}${R.bp} bp)</b>・近月 ${R.near_px.toLocaleString()} / 次月 ${R.next_px.toLocaleString()}<br>
  近三個月(${R.win_from??'—'} 起 ${R.win_n??0} 個交易日)百分位 <b>${pm??'—'}%</b><span class="sub">(越低越便宜)</span>・中位 ${R.median_bp??'—'} bp・10–90% 區間 ${R.p10_bp??'—'} ~ ${R.p90_bp??'—'} bp<br>
  ${dm==null?'':`比近三個月中位 ${dm>0?'貴':'便宜'} <b>${Math.abs(dm).toFixed(1)} bp${nt(dm)}</b>`}${R.n===0?'<br>今天是最後交易日:13:30 前可轉,否則到期結算、晚上 /futures 重建':''}</div>
  <div class="sub num">${k?`目前持倉 ${R.micro_lots} 口微台等值(${esc(held)}・${esc(R.pos_time||'')} 查)・1 bp ≈ NT$${Math.round(k).toLocaleString()}`:'沒有持倉快照(下一次 auto_trader / rollover 查帳後出現),新台幣暫不換算'}</div></div>`}
let YQ=null,YQN=null,YQD=null;   // 元大即時行情(dashboard/yuanta_quotes.py):目前這一盤 / 最近一次夜盤 / 最近一次日盤
let USQ=null,USQ_T=0;   // 美股三大指數期貨(serve.py us_index_loop:Yahoo 分鐘線 + 新浪即時買賣中價,每 5 秒更新)
let MS=null;   // serve.py 每分鐘寫:今天是否休市(週末/公告休市/颱風假)
// 每頁保留共同日期、心跳、價格來源、事件與錯誤。非監看台不需讀行情、部位或重建表格。
const TONE={ok:'--ok',warn:'--warn',bad:'--bad',mute:'--mute2'};
function engine(){
 const up=String(APP.state.updated),today=localDay(),hm=nowHM(),at=up.slice(11,16),same=up.slice(0,10)===today,age=(Date.now()-new Date(up.replace(' ','T')))/1000;
 if(PUB)return {k:'mute',t:'快照 '+up.slice(5,10)};
 if(age<30)return {k:'ok',t:Math.max(0,age).toFixed(0)+' 秒前'};
 if(OPS?.stock_monitors_enabled===false)return {k:'mute',t:'股票監看已停用'};
 if(MS?.date===today?MS.closed:new Date().getDay()%6===0)return {k:'mute',t:'休市'};
 if(hm<'08:35')return {k:'mute',t:'未開工'};
 if(hm>='13:50'&&same&&at>='13:45')return {k:'mute',t:'已收工'};
 return {k:age<120?'warn':'bad',t:`停在 ${same?'':up.slice(5,10)+' '}${at}`}}
function updateHealth(day){
 const evs=day&&day.events||[];
 const age=(Date.now()-new Date(APP.state.updated.replace(' ','T')))/1000,E=engine(),ec=TONE[E.k];
 const srcs=Object.values(APP.state.src||{});const fb=srcs.filter(s=>!/^元大$/.test(s)).length;
 const errs=evs.filter(e=>/失敗|錯誤/.test(e.msg)).length;
 $('#hb_dot').style.background=css(ec);$('#hb_txt').textContent=E.t;
 $('#src_txt').textContent=srcs.length?(fb?`元大 ${srcs.length-fb}・備援 ${fb}`:'元大證券'):'—';
 $('#hc_err').textContent=errs;$('#hc_ev').textContent=evs.length;
 if(APP.curV!=='monitor')return;
 $('#eng_state').innerHTML=`<span class="dot" style="width:7px;height:7px;background:var(${ec})"></span><span style="color:var(${ec})">${E.k==='ok'?'運行中':E.t}</span>`;
 $('#health').innerHTML=[['心跳延遲',age<1e5?age.toFixed(0)+'s':'—','上次 '+APP.state.updated.slice(11),ec],['資料錯誤(今日)',errs,'抓資料失敗次數',errs?'--warn':'--ok'],['價格來源',srcs.length?(srcs.length-fb)+'/'+srcs.length:'—','元大即時 / 總檔數',fb?'--warn':'--ok'],['事件(今日)',evs.length,'含進出場與回補','--ink']]
 .map(([l,v,s,c])=>`<div class="inner" style="gap:4px;padding:10px 12px"><span class="u-f11 u-c-mute">${l}</span><span class="num" style="font-size:18px;font-weight:500;color:var(${c})">${v}</span><span class="num u-f11 u-c-mute2">${s}</span></div>`).join('');
}
let YQ_T=0,tickID=0,lastFrame='';
function tick(force=false){
 if(document.hidden&&APP.state)return;
 if(APP.poll&&!force)return APP.poll;
 const id=++tickID;
 APP.poll=readTick(id,force).finally(()=>{if(id===tickID)APP.poll=null});
 return APP.poll}
async function readTick(id,force){
 const monitor=APP.curV==='monitor',date=APP.dayPinned&&APP.selDay||localDay(),t=Date.now();
 const current=gj('state.json'),status=monitor?gj('data/market_status.json'):null;
 // 實際回 404 的當日選填檔先冷卻 30 秒再重問，避免每 3 秒觸發 404 破壞 keep-alive 連線。
 const todayFile=u=>monitor&&!force&&!APP.dayPinned&&t<(missingToday.get(u)||0)?Promise.resolve(null):gj(u);
 const readDay=()=>todayFile(`day_${date}.json`);
 const shared=[current,PUB?current.then(s=>s?.history?.[date]?readDay():null):readDay()];
 const opsProm=(!PUB&&monitor&&(!OPS||t-OPS_T>60000))?gj('api/v16_live_status'):null;
 const [st,day,ms,bn,,y,u,ft,fp,roll,lf,flt,trd,l4p,opsRes]=await Promise.all(monitor?[...shared,
  status,gj('bench.json'),force||!APP.IG?monitorRefs():null,
  force||t-YQ_T>9000?Promise.all(['tx','night','day'].map(k=>gj(`data/yuanta_${k}.json`))):null,
  force||t-USQ_T>5000?gj('data/us_index.json'):null,
  ...(PUB?Array(8).fill(null):[gj('futures_today.json'),Promise.all(['','_2'].map(s=>gj(`data/futures_position${s}.json`))),gj('data/roll.json'),
   todayFile(`live_fills_${date}.json`),todayFile(`data/flow_${date}.jsonl`),todayFile(`data/trader_${date}.json`),todayFile(`l4_picks_${date}.json`),opsProm])
 ]:shared);
 if(id!==tickID)return;
 if(opsProm){OPS_T=t;if(opsRes&&!opsRes.error)OPS=opsRes}
 if(!st||!st.updated){$('#hb_txt').textContent='讀不到 state.json';$('#hb_dot').style.background=css('--bad');return}
 APP.state=st;syncDay();
 if(date!==APP.selDay)return tick(true);
 updateHealth(day);
 if(!monitor||APP.curV!=='monitor')return;
 MS=ms;if(bn)bench=bn;if(y){[YQ,YQN,YQD]=y;YQ_T=t}if(u){USQ=u;USQ_T=t}
 FT=ft;FPS=fp;ROLL=roll;
 const prevDaily=daily&&daily.date===date?daily:null;
 daily={date,day:day??(prevDaily?prevDaily.day:null),LF:lf??(prevDaily?prevDaily.LF:null),flt:flt??(prevDaily?prevDaily.flt:null),TRD:trd??(prevDaily?prevDaily.TRD:null),L4P:l4p??(prevDaily?prevDaily.L4P:null)};
 // 即使休市仍準時核對每份資料；內容相同時只更新心跳，每分鐘重算一次時段與流程逾時。
 const frame=JSON.stringify([Math.floor(t/60000),APP.state,daily,MS,bench,YQ,YQN,YQD,USQ,FT,FPS,ROLL,PUB?null:APP.ALARM_ROLLUP?.red_alerts||null,PUB?null:[OPS?.stock_monitors_enabled,OPS?.trader_enabled,OPS?.halted]]);
 if(!force&&frame===lastFrame&&APP.IG)return;
 $('#upd').textContent=APP.state.updated;liveMark();integ();
 if(!PUB){renderFT();renderFP();renderRoll()}
 render();lastFrame=frame}
let BD=null,FLOW=null,selStep=null;const BX={};
// 分頁:按鈕 data-k ↔ 同層 data-pane;記住上次選的
function tabset(bar,key,def){const panes=()=>[...bar.parentElement.querySelectorAll(':scope>[data-pane]')];
 const set=k=>{const b=bar.querySelector(`button[data-k="${k}"]`);if(!b||(PUB&&b.classList.contains('priv')))k=def;
  bar.querySelectorAll('button[data-k]').forEach(x=>x.setAttribute('aria-selected',x.dataset.k===k));panes().forEach(p=>p.hidden=p.dataset.pane!==k);try{localStorage.setItem(key,k)}catch(e){}};
 bar.addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(b)set(b.dataset.k)});
 let k0=def;try{k0=localStorage.getItem(key)||def}catch(e){}set(k0);return set}
const perfTab=tabset($('#perfTabs'),'perf_tab','eq'),posTab=tabset($('#posTabs'),'pos_tab','holdings');

// ---- 今天:時間軸(節點 = 每日流程的卡片,同時間合併)----
function drawFlow(){const F=FLOW;if(!F)return;
 const G=F.GP.map((g,i)=>{const s=F.agg(g.map(v=>v[1])),x=g[0][0];return {i,tm:x[0],nm:x[1],names:g.map(v=>v[0][1]).join('、'),
   st:s==='running'||s==='waiting'?'run':s==='done'?'done':s==='failed'?'fail':s==='skipped'?'skip':'',star:g.some(v=>/★/.test(v[0][1])),run:(x[2].match(/跑到 (\d\d:\d\d)/)||[])[1]}})
  .sort((a,b)=>a.tm.localeCompare(b.tm)||a.i-b.i);
 const n=G.length,X=i=>(i+.5)/n*100,hm=nowHM(),m=mnt(hm),live=F.isToday;if(!n){$('#track').innerHTML='';$('#focus').innerHTML='';return}
 const posOf=t=>{const v=mnt(t),i=G.findIndex(c=>mnt(c.tm)>v);if(i<0)return X(n-1)+(100-X(n-1))*.5;if(i===0)return X(0)*.5;const a=mnt(G[i-1].tm),b=mnt(G[i].tm);return X(i-1)+(X(i)-X(i-1))*((v-a)/(b-a||1))};
 const fi=t=>{const i=G.findIndex(c=>c.tm>=t);return i<0?n:i},bx=i=>i<=0?0:i>=n?100:(X(i-1)+X(i))/2,pre=fi('09:00'),post=fi('13:30');
 let h=`<div class="band b-pre" style="left:0;width:${bx(pre)}%"><span>盤前</span></div><div class="band b-mkt" style="left:${bx(pre)}%;width:${bx(post)-bx(pre)}%"><span>盤中 09:00–13:30</span></div><div class="band b-post" style="left:${bx(post)}%;right:0"><span>盤後</span></div><div class="tline"></div><div class="prog" style="width:${live?posOf(hm):F.past?100:0}%"></div>`;
 G.forEach((c,i)=>{if(c.st==='run'&&c.run&&!c.star){const j=G.findIndex(x=>x.tm>=c.run),e=j<0?100:X(j);if(e>X(i))h+=`<div class="span" style="left:${X(i)}%;width:${e-X(i)}%"><b>${esc(c.nm)} 執行中 → ${c.run}</b></div>`}});
 G.forEach((c,i)=>{h+=`<button type="button" class="node ${c.st} ${c.star?'star':''} ${selStep===c.tm?'sel':''}" style="left:${X(i)}%" data-tm="${c.tm}" title="${c.tm} ${esc(c.names)}">${c.star||c.st==='fail'?`<span class="n">${esc(c.nm)}</span>`:''}<i></i><span class="t">${c.tm}</span></button>`});
 if(live)h+=`<div class="nowline" style="left:${posOf(hm)}%"><span>現在 ${hm}</span></div>`;
 $('#track').innerHTML=h;
 if(live&&!drawFlow.sc){const w=$('.trackwrap'),nl=$('.nowline');if(w&&nl&&w.scrollWidth>w.clientWidth)w.scrollLeft=nl.offsetLeft-w.clientWidth/2;drawFlow.sc=1}
 const C={done:0,run:0,fail:0,'':0,skip:0};G.forEach(c=>C[c.st]++);
 $('#flowSum').innerHTML=`<span><b class="num u-c-ok">${C.done}</b> 完成</span><span><b class="num u-c-now">${C.run}</b> 進行中</span><span><b class="num" style="color:var(${C.fail?'--bad':'--ink'})">${C.fail}</b> 故障</span><span><b class="num">${C['']}</b> 待執行</span>${C.skip?`<span><b class="num">${C.skip}</b> 略過</span>`:''}`;
 // 三張焦點卡:現在 / 下一步 / 流程健康
 const SV=F.SV.slice().sort((a,b)=>a[0][0].localeCompare(b[0][0])),B=BD||{};
 const runs=SV.filter(([,f])=>f.s==='running'||f.s==='waiting'),nx=SV.find(([,f])=>f.s==='pending'),fails=SV.filter(([,f])=>f.s==='failed'),dones=SV.filter(([,f])=>f.s==='done'&&f.t).sort((a,b)=>a[1].t.localeCompare(b[1].t));
 const rk=x=>x[3][0]==='TXN'?['paper','監看']:x[3].length===1&&x[3][0]==='系統'?['sys','系統']:['','實單'],toC=mnt('13:30')-m;
 const items=runs.map(([x,f])=>{const [c,l]=rk(x),r=(x[2].match(/跑到 (\d\d:\d\d)/)||[])[1];return `<button type="button" class="run" data-open-step="${x[0]}"><span class="rk ${c}">${l}</span><div><b>${esc(x[1])}</b><span class="m">${x[0]}${r?' → '+r:''}</span><div class="d">${esc(f.note||x[2])}</div></div></button>`});
 if(live&&B.l1hold)items.push(`<button type="button" class="run" data-open-row="L1"><span class="rk paper">監看</span><div><b>跳空放空 ${B.l1hold} 檔</b><span class="m">${B.minDist==null?'':'離漲停最近 '+pct(B.minDist,1)}</span><div class="d">停利 3%、碰漲停 −3 檔全補、12:00 起分段補,剩下 13:25 收盤補</div></div></button>`);
 const f1=`<div class="fc ${items.length?'now':'idle'}"><div class="k"><span class="dot" style="background:var(${items.length?'--now':'--mute2'})"></span>現在・進行中 ${items.length} 件${live&&m>=540&&toC>0?`<span class="cd u-c-now">距收盤 ${toC} 分</span>`:''}</div>${items.length?`<div class="runs">${items.join('')}</div>`:`<div class="d">${F.off?'休市':live?'目前沒有進行中的工作':'回看 '+F.day+',不是今天'}</div>`}</div>`;
 const f2=nx?`<button type="button" class="fc you" data-open-step="${nx[0][0]}"><div class="k"><span class="dot" style="background:var(--acc)"></span>下一步${live?`<span class="cd">${dur(mnt(nx[0][0])-m)}</span>`:''}</div><div class="v">${nx[0][0]} ${esc(nx[0][1])}</div><div class="d">${esc(nx[0][2])}</div></button>`
  :`<div class="fc idle"><div class="k"><span class="dot" style="background:var(--mute2)"></span>下一步</div><div class="v">${F.FL?(live?'今天':'這天')+'流程已全部結束':'沒有流程紀錄'}</div></div>`;
 const f3=`<button type="button" class="fc ${fails.length?'bad':'ok'}" id="fcHealth"><div class="k"><span class="dot" style="background:var(${fails.length?'--bad':'--ok'})"></span>流程健康</div><div style="display:flex;align-items:baseline;gap:8px"><span class="okbig" style="color:var(${fails.length?'--bad':'--ok'})">${fails.length}</span><span class="u-c-ink2">故障</span></div><div class="d">${fails.length?fails.slice(0,3).map(([x,f])=>`${x[0]} ${esc(x[1])}${f.note?':'+esc(f.note):''}`).join('<br>'):dones.length?'最近完成:'+dones.slice(-2).map(([x,f])=>`${esc(x[1])} ${f.t.slice(0,5)}`).join('、'):'還沒有完成的步驟'}。點這裡看全部 ${n} 步。</div></button>`;
 $('#focus').innerHTML=f1+f2+f3;
 $('#flowToggle').textContent=$('#flowbox').hidden?`展開完整流程 ${n} 步 ▾`:'收起完整流程 ▴';
 const sg=selStep&&G.find(c=>c.tm===selStep),card=sg&&$('#sched').children[sg.i];
 setH($('#drawer'),card?`<div class="drawer"><button type="button" class="ibtn x" aria-label="關閉" data-close-step>✕</button>${card.outerHTML}</div>`:'')}
function openStep(tm,scroll){if(!tm)return;selStep=selStep===tm&&!scroll?null:tm;drawFlow();if(scroll)$('#today').scrollIntoView({block:'start'})}
function toggleFlow(){const f=$('#flowbox');f.hidden=!f.hidden;drawFlow();if(!f.hidden)f.scrollIntoView({block:'nearest'})}

// ---- 策略總表:每列一個策略,展開列放原本的明細區塊 ----
// [key, 名稱, 說明, 顏色, 報酬欄位, 明細區塊 id(null = 由程式產生)]
const BROWS=[['grp','合起來'],['ALL','合體','','--c-all','combo',null],['BM','0050 基準','同期比較','--c-bm','b0050',''],
 ['grp','每日訊號'],['RGMC','動能選股','8 檔・每 7 個交易日換股・長熱短冷時空手','--c-rg','rgmc','d_rgmc'],['DISPO','處置股','處置期結束前幾天分批買・出關日收盤賣','--c-dp','dispo','d_dispo'],
 ['V41','期貨','台指期槓桿部位(保證金)','--c-v4','v41','d_v41'],['TXN','台指隔夜','台指期 13:30 買 → 隔天 09:00 賣','--c-txn','txn',null],
 ['L1','跳空放空','開盤跳空 8–9.5% 放空・當天回補','--c-l1','l1','l1'],['L4','籌碼隔夜','籌碼排名前 5 檔・收盤買隔天開盤賣・不避險','--c-l4','l4','d_l4'],
 ['grp','季度 / 手動(不在資金分配方案內)'],['U15','季調多因子','15 檔・累積 = 本季','--c-u15','','d_u15'],['LA','長線雙池','台股與美股兩池・永遠手動','--c-la','','d_la']];
BROWS.forEach(([k,n])=>{if(k!=='grp')TAGN[k]=n});TAGN.L4H=TAGN.L4+'避險';
function boardOpen(){try{return new Set(JSON.parse(localStorage.getItem('board_open')||'[]'))}catch(e){return new Set()}}
function buildBoard(){const tb=$('#board'),open=boardOpen();
 BROWS.forEach(([k,nm,desc,c,key,sec])=>{if(k==='grp'){tb.insertAdjacentHTML('beforeend',`<tr class="grp"><td colspan="7">${nm}</td></tr>`);return}
  const x=sec!=='';
  tb.insertAdjacentHTML('beforeend',`<tr class="s ${x?'x':''} ${k==='ALL'?'total':k==='BM'?'bm':''}" data-k="${k}" data-c="${c}"${x?' tabindex="0" aria-expanded="false"':''}>
   <td style="padding-left:20px"><div class="sname"><span class="sw" style="background:var(${c})"></span><div><b>${nm}</b><span class="b-desc">${desc}</span></div></div></td>
   <td class="r"><span class="num big b-td">—</span></td><td class="r"><span class="num b-cm" style="font-size:14px">—</span></td>
   <td class="b-sp"><span class="mute">—</span></td><td class="pos b-pos"></td><td class="next b-nx"></td>
   <td class="r alloc" style="padding-right:20px"><span class="b-al"></span>${x?'<span class="chev">▾</span>':''}${key&&k!=='BM'?`<i><em class="b-w" style="background:var(${c})"></em></i>`:''}</td></tr>`);
  if(!x)return;
  tb.insertAdjacentHTML('beforeend',`<tr class="detail" data-d="${k}" hidden><td colspan="7"><div class="det"></div></td></tr>`);
  const det=tb.lastElementChild.querySelector('.det');if(sec)det.appendChild(document.getElementById(sec));else det.innerHTML='<div class="det-copy"></div>';
  if(open.has(k))setRow(k,true)});
}
function setRow(k,on){const tr=$(`#board tr.s[data-k="${k}"]`),d=$(`#board tr.detail[data-d="${k}"]`);if(!tr||!d)return;
 tr.classList.toggle('open',on);tr.setAttribute('aria-expanded',on);d.hidden=!on;if(on&&(k==='ALL'||k==='TXN'))drawBoard();
 const s=boardOpen();on?s.add(k):s.delete(k);try{localStorage.setItem('board_open',JSON.stringify([...s]))}catch(e){}}
function openRow(k){setRow(k,true);const tr=$(`#board tr.s[data-k="${k}"]`);if(tr){tr.scrollIntoView({block:'center'});tr.querySelectorAll('td').forEach(flash)}}
function bSpark(a,c){if(!a||a.length<2||!a.slice(1).some(v=>v!=null))return '<span class="mute">—</span>';const W=200,H=24,lo=Math.min(...a,0),hi=Math.max(...a,0),r=hi-lo||1,Y=v=>(H-2-(v-lo)/r*(H-4)).toFixed(1);
 return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" style="width:110px;height:26px;display:block"><path d="M0 ${Y(0)} H${W}" stroke="var(--btn)" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/><path d="${equityPath(a,i=>(i/(a.length-1)*W).toFixed(1),Y)}" fill="none" stroke="var(${c})" stroke-width="1.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`}
// 首屏的累積值始終取全部紀錄；日期選擇器只影響當日損益。
function comparisonChart(rows,curves){
 const n=rows.length,A=curves?.combo||equitySeries(rows,'combo'),B=curves?.b0050||equitySeries(rows,'b0050');
 const hi=Math.max(...A,...B),lo=Math.min(...A,...B),target=Math.max(.001,(hi-lo)/4);
 const scale=10**Math.floor(Math.log10(target)),step=scale*[1,2,3,5,10].find(s=>s*scale>=target*.9);
 const top=hi===lo?1:Math.ceil(hi/step-.15),bottom=hi===lo?-1:Math.min(top-1,Math.floor(lo/step+.15));
 const X=i=>+(i/n*900).toFixed(1),Y=v=>+(10+80*(top-v/step)/(top-bottom)).toFixed(2);
 HV.desk={x:A.map((_,i)=>i/n),y:A.map(v=>v==null?null:Y(v)/100),tip:i=>`<div class="sub">${i?esc(rows[i-1].d)+(rows[i-1].final?'':' 暫估'):'起點'}</div>合體 ${pct(A[i])}<br>0050 ${pct(B[i])}`};
 let grid='';for(let j=bottom;j<=top;j++)grid+=`<span class="desk-tick num ${j?'':'zero'}" style="top:${Y(j*step)}%">${j?+(j*step*100).toFixed(1):0}%</span>`;
 const lines=[['合體',A,'--c-all'],['0050',B,'--c-bm']].map(([name,values,c])=>{
  const i=values.findLastIndex(v=>v!=null),v=values[i];return {name,values,c,i,v,y:Y(v),label:Y(v)}}).filter(s=>s.i>0);
 const [u,l]=lines.slice().sort((a,b)=>a.y-b.y);if(l&&l.y-u.y<31){
  u.label=Math.max(8,Math.min(61,(u.y+l.y-31)/2));l.label=u.label+31}
 const paths=lines.map(({values,c},i)=>`<path d="${equityPath(values,X,Y)}" vector-effect="non-scaling-stroke" fill="none" stroke="var(${c})" stroke-width="${i?1.9:2.6}" stroke-linejoin="round" stroke-linecap="round" ${c==='--c-bm'?'stroke-dasharray="5 4"':''}/>`).join('');
 const dates=n<4?[n]:[1,Math.floor(n/2),n];
 return `<span class="desk-chart">${grid}<svg data-hv="desk" aria-hidden="true" viewBox="0 0 900 100" preserveAspectRatio="none">${paths}</svg>
 ${lines.map(({name,c,i,v,y,label})=>`<span class="desk-dot" style="left:${X(i)/9}%;top:${y}%;background:var(${c})"></span>
 <span class="desk-tail" style="top:${label}%;color:var(${c})">${name}<strong class="num">${pct(v)}</strong></span>`).join('')}
 <span class="desk-axis num">${dates.map(i=>`<span>${esc(rows[i-1].d.slice(5))}</span>`).join('')}</span></span>`}
function mHero(R,B){
 const day=$('#day').value,rows=B.rowsAll,n=rows.length,a=R.ALL.td,b=R.BM.td,ca=R.ALL.cm,cb=R.BM.cm;
 const closed=MS&&(MS.date===day&&MS.closed||MS.closed_days?.includes(day)),history=!$('#dayview').hidden;
 const date=esc(day),status=closed?'休市':a==null?'尚無損益':B.hr.live||!B.hr.final?'盤中暫估':'已收盤';
 const daily=`<span>當日合體 <b class="num mh-big ${cls(a)}">${pct(a)}</b></span><span>0050 <b class="num ${cls(b)}">${pct(b)}</b></span><span>超額 <b class="num ${cls(a!=null&&b!=null?a-b:null)}">${a!=null&&b!=null?pct(a-b):'—'}</b></span>`;
 const missing=[['合體','combo'],['0050','b0050']].map(([label,k])=>{
  const miss=rows.filter(r=>r[k]==null);
  return !miss.length?'':`${label} ${n-miss.length}/${n} 日${miss.length<n?'，缺 '+miss.map(r=>esc(r.d.slice(5))).join('、'):''}`}).filter(Boolean).join('　');
 const diff=ca!=null&&cb!=null&&rows.some(hasPair)?ca-cb:null,any=ca!=null||cb!=null;
 const period=n?`${esc(rows[0].d)} 至 ${esc(rows[n-1].d)}${!rows[n-1].final?'（暫估）':''}`:'';
 $('#schemeName').textContent=(APP.IG&&SCH()[igScheme]?.label||'全部等權').split(':').pop().split('(')[0]+(HEDGE()?'・籌碼隔夜避險':'');
 const noDay=a==null&&b==null,field=noDay?'cm':'td';
 $('#scheme').hidden=!APP.IG;
 const nm=k=>$(`#board tr.s[data-k="${k}"] .sname b`)?.textContent||k;
 setH($('#mhero'),`<div class="desk-date ${a==null?'quiet':''}"><span>${history?'回看 ':''}${date}　${status}${closed&&noDay?' · 當日無損益資料':''}</span></div>
  <div class="desk-changes">${noDay?`<span>合體累積 <b class="num mh-big ${cls(ca)}">${pct(ca)}</b></span><span>0050 累積 <b class="num ${cls(cb)}">${pct(cb)}</b></span>`:daily}</div>
  <div class="desk-chip-title">${noDay?'各策略全期累積　'+period:'各策略當日損益'}</div><div class="mh-chips">${['RGMC','DISPO','V41','TXN','L1','L4'].map(k=>`<button type="button" data-open-row="${k}"${k==='RGMC'?' class="c-rg"':''}><span>${esc(nm(k))}</span><b class="num ${cls(R[k][field])}">${pct(R[k][field])}</b></button>`).join('')}</div>`)
 setH($('#desk-long'),`
  <div class="desk-summary"><h2 class="page-title">合體累積 <span class="num mh-big ${ca==null?'empty':cls(ca)}">${ca!=null?pct(ca):'尚無紀錄'}</span></h2>
  ${diff==null?'':`<span class="desk-gap">${missing?'各自累積差 · 合體 − 0050':diff>0?'高於':diff<0?'低於':'持平於'}${missing?'':' 0050'}${missing||diff?` <b class="num ${cls(diff)}">${missing?(diff>=0?'+':'−'):''}${Math.abs(diff*100).toFixed(2)}</b> 個百分點`:''}</span>`}</div>
  ${any?`<div class="desk-period">全期　${period} <button type="button" class="link" data-perf="eq">完整績效 ↓</button></div>
  <button type="button" class="desk-plot" data-perf="eq" aria-label="合體與 0050 累積曲線，前往完整績效">${comparisonChart(rows,B.curves)}</button>
  ${missing?`<button type="button" class="desk-note" data-perf="hist">${missing}。各自累積，缺報日不計勝率。</button>`:''}`: '<div class="sub">有紀錄後會顯示合體與 0050 的累積曲線。</div>'}`)}
function drawBoard(){const B=BD;if(!B)return;const sc=APP.IG&&SCH()[igScheme],W=(sc&&sc.weights)||{},T=+$('#c_total').value||0,F=APP.IG?futPlan():null,mn=mnt(B.hm);
 const day=B.day||{},co=day.closed_overnight||[],v4=APP.IG&&APP.IG.v41,FR=F&&F.real,u=APP.IG&&APP.IG.ultra15,la=APP.IG&&APP.IG.lalloc;
 const txIn=(B.isToday&&B.txo)||day.txn_entry,txOut=co.find(c=>c.kind==='TXN'),l4n=(day.l4_entry||[]).length,l4x=co.filter(c=>c.kind==='L4');
 const R={
  ALL:{td:B.hr.combo,cm:B.cum.combo,sp:'combo',desc:(sc?sc.label:'全部等權')+(HEDGE()?'・籌碼隔夜避險':'')+'・'+B.est.replace(/^今日/,''),pos:sc?Object.keys(W).length+' 個策略合體':'—',nx:'<span class="mute">—</span>',al:money(T),w:100},
  BM:{td:B.hr.b0050,cm:B.cum.b0050,sp:'b0050',al:''},
  RGMC:{td:B.hr.rgmc,cm:B.cum.rgmc,sp:'rgmc',...BX.RGMC},
  DISPO:{td:B.hr.dispo,cm:B.cum.dispo,sp:'dispo',...BX.DISPO},
  V41:{td:B.hr.v41,cm:B.cum.v41,sp:'v41',pos:F?`${F.ctn} ${F.cur} 口・${v4.current_lev}x`:'—',nt:'15:00',
   nx:!F?'—':FR&&FR.status==='done'?nxt((FR.done_time||'15:00').slice(0,5),`已調倉 ${F.cur} → ${F.tgt} 口`):F.tgt!==F.cur?nxt('15:00',`${F.tgt>F.cur?'加':'減'} ${Math.abs(F.tgt-F.cur)} 口(→ ${v4.execution_target_lev}x)`):nxt('15:00',`不用調(${v4.execution_target_lev}x 不變)`)},
  TXN:{td:B.hr.txn,cm:B.cum.txn,sp:'txn',pos:txIn?'持有隔夜多單':txOut?`當日早盤已平倉 <span class="${cls(txOut.ret)}">${pct(txOut.ret)}</span>`:'空手',nt:txIn?null:'13:30',
   nx:txIn?nxt('09:00','次一交易日開盤平倉'):F?nxt('13:30',`買 ${F.txn} 口${F.hedge?`(避險 −${F.hedge})`:''}`):'—'},
  L1:{td:B.h.l1,cm:B.cum.l1,sp:'l1',pos:B.l1hold?`理論空單 ${B.l1hold} 檔${B.minDist!=null?'・離漲停 '+pct(B.minDist,1):''}`:B.l1.length?`${B.l1.length} 檔已全數回補`:B.isToday&&B.hm<'09:00'?'等待開盤':'當日無訊號',
   nt:B.l1hold?'13:25':B.isToday&&B.hm<'09:00'?'08:59':null,nx:B.l1hold?nxt('13:25','收盤回補(停利 3%・碰漲停 −3 檔全補・12:00 起分段補)'):B.isToday&&B.hm<'09:00'?nxt('08:59','盤前門檻單(跳空 8–9.5%)'):'<span class="mute">—</span>'},
  L4:{td:B.hr.l4,cm:B.cum.l4,sp:'l4',pos:l4n?`持有 ${l4n} 檔隔夜`:l4x.length?`當日早盤出場 ${l4x.length} 檔`:'空手',nt:l4n?null:B.picks.length?'13:25':'09:15',
   nx:l4n?nxt('09:00','次一交易日開盤賣出'):B.picks.length?nxt('13:25',`收盤競價買 ${B.picks.length} 檔`):nxt('09:15','產生當日名單')},
  U15:{td:null,cm:u?u.qtd:null,pos:u&&u.rows?`${u.rows.length} 檔・本季 ${String(u.entry_date).slice(5).replace('-','/')} 起`:'—',nx:'季初開盤換股',al:'不分配'},
  LA:{td:null,cm:null,pos:la&&!la.error?`訊號日 ${String(la.as_of).slice(5).replace('-','/')}`:la&&la.error?'<span class="warn">訊號讀取失敗</span>':'—',nx:'手動下單',al:'不分配'}};
 const snapshot=APP.state.updated.slice(0,10),asOf=$('#boardAsOf'),current=localDay();
 const archived=APP.selDay!==current||snapshot!==current||(MS?.date===current&&MS.closed)||MS?.closed_days?.includes(current);
 asOf.textContent=`損益日 ${APP.selDay}・監看快照 ${APP.state.updated}・${archived?'下一個動作為規則時點，非今日指令。報價與訊號依各自資料日顯示。':'報價與訊號依各自資料日顯示。'}`;
 asOf.classList.toggle('u-c-warn',!!archived);
 $('#b_cumh').textContent=B.since?`累積(${B.since.slice(5).replace('-','/')} 起)`:'累積';$('#b_sph').textContent=`近 ${B.n} 日走勢`;
 Object.entries(R).forEach(([k,v])=>{const tr=$(`#board tr.s[data-k="${k}"]`);if(!tr)return;const q=s=>tr.querySelector(s);
  const td=q('.b-td');td.className='num big b-td '+cls(v.td);td.textContent=v.td==null&&(k==='U15'||k==='LA')?'—':pct(v.td);
  const cm=q('.b-cm');cm.className='num b-cm '+cls(v.cm);cm.textContent=v.cm==null?'—':pct(v.cm)+(v.cmL?' '+v.cmL:'');
  if(v.sp)q('.b-sp').innerHTML=bSpark(B.sp[v.sp],tr.dataset.c);
  if(v.desc!=null){q('.b-desc').textContent=k==='ALL'?(HEDGE()?'籌碼隔夜避險・':'')+(v.td==null?'當日無損益資料':B.est.replace(/^今日/,'')):v.desc;q('.b-desc').title=v.desc}
  const p=q('.b-pos');p.innerHTML=v.pos??'';p.title=p.textContent;
  const x=q('.b-nx');x.innerHTML=v.nx??'';x.title=x.textContent;x.classList.toggle('soon',!!(!archived&&B.isToday&&v.nt&&mnt(v.nt)>=mn&&mnt(v.nt)-mn<=60));
  q('.b-al').textContent=v.al??(k in W?money(IGAMT[k]):'—');const w=q('.b-w');if(w)w.style.width=(v.w??(W[k]||0)*100)+'%'});
 mHero(R,B);
 const dA=$('#board tr.detail[data-d="ALL"]'),dT=$('#board tr.detail[data-d="TXN"]');
 if(dA&&!dA.hidden)dA.querySelector('.det-copy').innerHTML=`<div class="strip">${$('#ig_kpi').innerHTML}</div><div class="note">${esc(R.ALL.desc)}<br>合體報酬依右上角選的分配方案計算;各策略權重與金額在「績效與配置 → 資金分配」。</div><div><button type="button" class="link" data-perf="alloc">看資金分配 →</button></div>`;
 if(dT&&!dT.hidden)dT.querySelector('.det-copy').innerHTML=`<div class="todo">${$('#fut_sum').innerHTML}</div><div class="strip">${$('#fut_k').innerHTML}</div><div><button type="button" class="link" data-pos="fut">看期貨淨單完整時間表 →</button></div>`}

// ---- 盤中警示:依類型收合 ----
const AG={open:new Set(),closed:new Set(),all:new Set(),init:false,last:[]};
const AGN={漲停:'漲停 / 回補',L1:'跳空放空 / 回補',L4:'籌碼隔夜',TXN:'台指隔夜',處置:'處置 / 阻擋',風險:'失敗 / 錯誤',結算:'結算出場',資訊:'資訊'};
function drawAlerts(al){AG.last=al;const GR=[];al.forEach(e=>{const [k,c]=alertKind(e.msg);let g=GR.find(g=>g.k===k);if(!g)GR.push(g={k,c,items:[]});g.items.push(e)});
 if(!AG.init&&GR.length){AG.open.add(GR[0].k);AG.init=true}
 setH($('#alertlist'),GR.length?GR.map(g=>{const o=AG.open.has(g.k),all=AG.all.has(g.k),its=all?g.items:g.items.slice(0,3);
  const r=g.items.map(e=>{const m=bp2pct(e.msg).match(/報酬\s*([+−\-]?[\d.]+)%/);return m?parseFloat(m[1].replace('−','-')):null}).filter(x=>x!=null),av=r.length?r.reduce((a,b)=>a+b,0)/r.length/100:null;
  return `<div class="ag ${o?'open':''}"><button type="button" class="agh" data-g="${g.k}" aria-expanded="${o}"><span class="tag ${g.c}">${AGN[g.k]||g.k}</span><span class="sum mute">×${g.items.length}</span>${av==null?'':`<span class="sum ${cls(av)}">平均 ${pct(av)}</span>`}<span class="t">${g.items[0].t.slice(0,5)}</span><span class="chev">▾</span></button>
  ${o?`<div class="agb">${its.map(e=>`<div><span>${bp2pct(e.msg)}</span><span class="t">${e.t.slice(0,5)}</span></div>`).join('')}${g.items.length>3?`<div><button type="button" class="link" data-gall="${g.k}">${all?'收起 ▴':`再 ${g.items.length-3} 條 ▾`}</button></div>`:''}</div>`:''}</div>`}).join(''):'<div class="sub">所選日無警示紀錄</div>')}
$('#alertlist').addEventListener('click',e=>{const a=e.target.closest('[data-gall]');if(a){const k=a.dataset.gall;AG.all.has(k)?AG.all.delete(k):AG.all.add(k);drawAlerts(AG.last);return}
 const h=e.target.closest('.agh');if(h){const k=h.dataset.g;if(AG.open.has(k)){AG.open.delete(k);AG.closed.add(k)}else{AG.open.add(k);AG.closed.delete(k)}drawAlerts(AG.last)}});

// ---- 轉倉價差小卡(大盤細帶裡;點了開「部位與委託 → 轉倉價差」)----
function rollCell(R){const el=$('#rollCell');if(!el)return;const hd=n=>`<div class="l"><span>期貨轉倉 <span class="lock">私密</span></span><span class="num">${n}</span></div>`;
 if(!R||R.error){el.innerHTML=hd('')+`<div class="v num mute">—</div><div class="sub">${R?esc(R.error):'讀不到 data/roll.json'}</div>`;return}
 const pm=R.pct,lv=pm==null?['','—']:pm<=30?['t-ok','便宜']:pm>=70?['t-risk','偏貴']:['t-info','普通'],dm=R.median_bp==null?null:R.bp-R.median_bp,k=R.nt_per_bp||0;
 el.innerHTML=hd(`剩 ${R.n} 交易日`)+`<div class="v num">${R.bp>0?'+':''}${R.bp} <small class="mute">bp</small> <span class="pill ${lv[0]}">${lv[1]}</span></div>${pm==null?'':`<div class="pctbar" title="近三個月百分位 ${pm}%"><i style="left:${Math.max(0,Math.min(100,pm))}%"></i></div>`}<div class="sub u-mt6">近三月百分位 <b class="num u-c-ink">${pm??'—'}%</b>${dm==null?'':`・比中位${dm>0?'貴':'省'} ${k?`≈ NT$${Math.round(Math.abs(dm)*k).toLocaleString()}`:Math.abs(dm).toFixed(1)+' bp'}`}</div>`}


export { BROWS, perfTab, posTab, openRow, render, integ, tick };

export function initMonitor() {
  try {
    ['c_ov', 'c_ct', 'part'].forEach(id => {
      const v = localStorage.getItem(id);
      if (v) $('#' + id).value = v;
    });
    $('#l4h_on').checked = localStorage.getItem('l4h_on') === '1';
    const ct = localStorage.getItem('c_total');
    if (ct) $('#c_total').value = ct;
    igScheme = localStorage.getItem('ig_scheme_v5') || 'plan';
  } catch (e) {}

  ['c_ov', 'c_ct', 'part'].forEach(id =>
    $('#' + id).addEventListener('change', e => {
      try { localStorage.setItem(id, e.target.value); } catch (_) {}
      integ(); render();
    })
  );
  $('#l4h_on').addEventListener('change', e => {
    try { localStorage.setItem('l4h_on', e.target.checked ? '1' : '0'); } catch (_) {}
    integ(); render();
  });
  $('#c_total').addEventListener('change', e => {
    try { localStorage.setItem('c_total', e.target.value); } catch (_) {}
    integ();
  });

  buildBoard();
  $('#track').addEventListener('click', e => { const b = e.target.closest('.node'); if (b) openStep(b.dataset.tm); });
  $('#flowToggle').onclick = toggleFlow;
  if (!PUB) $('#accountJump').onclick = () => $('.desk-read').scrollIntoView({ block: 'start' });
  $('#rollCell').onclick = () => { posTab('roll'); $('#positions').scrollIntoView({ block: 'start' }); };
  $('#futEqCell').onclick = () => { posTab('fut'); $('#fut_live').scrollIntoView({ block: 'start' }); };
  $('#board').addEventListener('click', e => {
    if (e.target.closest('tr.detail')) return;
    const tr = e.target.closest('tr.s.x');
    if (tr) setRow(tr.dataset.k, !tr.classList.contains('open'));
  });
  $('#board').addEventListener('keydown', e => {
    const tr = e.target.closest('tr.s.x');
    if (tr && e.target === tr && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      setRow(tr.dataset.k, !tr.classList.contains('open'));
    }
  });
  document.addEventListener('click', e => {
    const t = e.target; let x;
    if ((x = t.closest('[data-jump]'))) { x.dataset.jump === '#engine' ? $('#healthChip').click() : $(x.dataset.jump).scrollIntoView({ block: 'start' }); return; }
    if ((x = t.closest('[data-vtab]'))) { BUS.setV(x.dataset.vtab); return; }
    if ((x = t.closest('[data-open-step]'))) { openStep(x.dataset.openStep, true); return; }
    if ((x = t.closest('[data-open-row]'))) { openRow(x.dataset.openRow); return; }
    if ((x = t.closest('[data-pos]'))) { posTab(x.dataset.pos); $('#positions').scrollIntoView({ block: 'start' }); return; }
    if ((x = t.closest('[data-perf]'))) { perfTab(x.dataset.perf); $('#perf').scrollIntoView({ block: 'start' }); return; }
    if (t.closest('[data-close-step]')) { selStep = null; drawFlow(); return; }
    if (t.closest('#fcHealth')) toggleFlow();
  });

  BUS.tick = tick;
  BUS.render = render;
  BUS.integ = integ;
  BUS.posTab = posTab;
  BUS.perfTab = perfTab;
  BUS.openRow = openRow;
}
