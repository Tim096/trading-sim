// Public entry point (<script type="module" src="js/app.js">).
// Public site ONLY loads base.css, monitor.css, core.js, state.js, monitor.js, app.js.
// Private CSS & private tab modules (hub_shared.js, tabs/*.js) are dynamically loaded ONLY when !PUB.
import { $, esc, seg } from './core.js';
import { PUB, APP, BUS, RGX, loadRegistry } from './state.js';
import { initMonitor, BROWS, perfTab, posTab, openRow, render, tick } from './monitor.js';

if (PUB) {
  document.body.classList.add('pub');
  document.getElementById('pubnote').hidden = false;
} else {
  // 私有樣式僅在非公開模式動態插入 <link>，公開站完全不下載也不請求私有 CSS
  for (const href of ['css/hub.css', 'css/trader.css', 'css/strategies.css']) {
    if (!document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.append(link);
    }
  }
}

try {
  const t = localStorage.getItem('theme');
  if (t) document.documentElement.dataset.theme = t;
} catch (e) {}

// ---- research hub tabs(資料 data/hub.json 由 research-trunk 的 python research_lab/hub/publish_hub.py 發佈)----
const VT=PUB?[['monitor','監看台']]:[['monitor','監看台'],['cycle','盤勢溫度'],['trader','操盤手'],['strategies','策略看板'],['lab','研究所'],['decide','等你決定'],['ops','控制']];
// 研究所:原本的零件庫/研究報告/因子工廠/計畫與籃子/方法論合併成子分頁,加上 Agent 組織與飛輪紀錄(research_lab/agency)
// 依「你來這裡要找什麼」分三組;分頁代號與內容不變
const LTG = [['成果', [['parts', '零件庫'], ['reports', '研究報告'], ['factory', '因子工廠']]], ['方向', [['plan', '計畫與籃子'], ['method', '方法論']]], ['運作', [['org', 'Agent 組織'], ['runs', '研究飛輪'], ['data', '資料盤點']]]];
const LT = LTG.flatMap(g => g[1]);
if (!LT.some(x => x[0] === APP.curL)) APP.curL = 'org';

initMonitor();

// ---- Private dynamic module loaders (never invoked when PUB) ----
const _modCache = new Map();
function loadHubShared() {
  if (!_modCache.has('hub_shared')) {
    _modCache.set('hub_shared', Promise.all([import('./hub_shared.js'), loadRegistry()]).then(([m, reg]) => {
      if (reg && m.applyRegistryNames) m.applyRegistryNames(reg);
      if (!reg) _modCache.delete('hub_shared');   // 名稱表沒讀到:這次先用,下次再讀
      return m;
    }).catch(e => { _modCache.delete('hub_shared'); throw e; }));
  }
  return _modCache.get('hub_shared');
}
const _tabLoaders = {
  strategies: () => import('./tabs/strategies.js'),
  trader: () => import('./tabs/trader.js'),
  thermo: () => import('./tabs/thermo.js'),
  lab_catalog: () => import('./tabs/lab_catalog.js'),
  lab_data: () => import('./tabs/lab_data.js'),
  lab_agency: () => import('./tabs/lab_agency.js'),
  decide: () => import('./tabs/decide.js'),
  ops: () => import('./tabs/ops.js'),
};
function loadTab(name) {
  // 載入失敗不留在快取,否則伺服器恢復後這個分頁仍然打不開
  if (!_modCache.has(name)) _modCache.set(name, _tabLoaders[name]().catch(e => { _modCache.delete(name); throw e; }));
  return _modCache.get(name);
}
function tabNameFor(k) {
  if (k === 'strategies') return 'strategies';
  if (k === 'decide') return 'decide';
  if (k === 'org' || k === 'runs') return 'lab_agency';
  if (k === 'data') return 'lab_data';
  return 'lab_catalog';
}

// ---- Topbar & global interactions ----
$('#theme').onclick = () => {
  const r = document.documentElement;
  const n = r.dataset.theme === 'light' ? 'dark' : 'light';
  r.dataset.theme = n;
  try { localStorage.setItem('theme', n); } catch (e) {}
  render();
  if (!PUB) {
    BUS.redrawThermoOnTheme();
    BUS.labGraphRefresh();
    BUS.onStrategiesResize();
    BUS.onTraderResize();
  }
};
$('#refresh').onclick = () => {
  const b = $('#refresh');
  b.classList.remove('spin');
  void b.offsetWidth;
  b.classList.add('spin');
  refreshPage();
};
$('#day').onchange = e => {
  APP.selDay = e.target.value;
  APP.dayPinned = true;
  tick(true);
  if (!PUB && APP.curV === 'trader') BUS.renderTrader();
};
$('#healthChip').onclick = $('#toLog').onclick = async () => {
  if (APP.curV !== 'monitor') await setV('monitor');
  if (APP.curV !== 'monitor') return;
  $('#engine .ph').classList.add('m-open');
  $('#engine').scrollIntoView({ block: 'start' });
};
document.addEventListener('click', e => {
  if (e.target.closest('#mh_flow')) return $('#today').scrollIntoView({ block: 'start' });
  const h = e.target.closest('.m-fold');
  if (h && !e.target.closest('button,a,input,select')) h.classList.toggle('m-open');
}); // 手機:細節區塊點標題展開(桌機 CSS 不收合)

// ---- 快速前往 (Ctrl+K):只走原有的分頁與展開函式，不提供任何寫入操作 ----
{
  const dialog = $('#quick'), q = $('#quickQuery'), list = $('#quickList');
  let items = [], matches = [], index = 0;
  function destinations() {
    const rows = [];
    const add = (group, name, run, extra = '') => rows.push({ group, name, run, terms: [group, name, extra].join(' ').toLowerCase() });
    const monitor = run => async () => { if (APP.curV !== 'monitor') await setV('monitor'); if (APP.curV === 'monitor') run(); };
    for (const [k, label] of VT) add('分頁', label.replace(/<[^>]+>/g, ''), () => setV(k), k);
    for (const [target, label, keywords] of [
      ['#verdict', '今天的判斷', '異常 正常 系統 故障 要處理'],
      ['#market', '大盤狀況', '即時價格 報價 台指期 NQ 道瓊 標普 等權 漲跌'], ['#mhero', '合體損益', '0050 超額'],
      ['#desk-long', '全期累積', '合體 0050 比較'], ['.desk-read', '阻擋名單', '處置 預繳'],
      ...(PUB ? [] : [['.desk-read', '權益與轉倉', '即時權益 帳戶 轉倉價差']]),
      ['#strategies', '策略總表', '權重 分配方案'], ['.att', '風險水位與盤中警示', '停損 漲停'],
      ['#today', PUB ? '交易時段' : '每日流程', '交易時段'], ['#engine', '引擎健康與事件紀錄', '監看程式 錯誤 log']
    ]) add('監看台', label, monitor(() => {
      if (target === '#engine') $('#engine .ph').classList.add('m-open');
      $(target).scrollIntoView({ block: 'start' });
    }), keywords);
    for (const [id, select] of [['positions', posTab], ['perf', perfTab]]) {
      const section = $('#' + id);
      for (const b of section.querySelectorAll('.ptabs button')) {
        if (PUB && b.classList.contains('priv')) continue;
        add(section.getAttribute('aria-label'), b.firstChild.textContent.trim(), monitor(() => {
          select(b.dataset.k);
          section.scrollIntoView({ block: 'start' });
        }), b.dataset.k === 'fut' && !PUB ? '期貨即時權益 帳戶' : '');
      }
    }
    for (const [k, name, desc] of BROWS) if (k !== 'grp' && k !== 'BM' && (k !== 'RGMC' || !RGX()))
      add('策略明細', name, monitor(() => openRow(k)), k + ' ' + desc);
    if (!PUB) for (const [k, name] of LT) add('研究所', name, () => {
      try { localStorage.setItem('ltab', k); } catch (e) {}
      setV(k);
    }, k);
    return rows;
  }
  function filter() {
    const terms = q.value.trim().toLowerCase().split(/\s+/);
    matches = items.filter(item => terms.every(t => item.terms.includes(t)));
    index = 0;
    list.innerHTML = matches.map(({ group, name }, i) => `<button type="button" data-go="${i}" class="${i ? '' : 'current'}"><span>${esc(group)}</span>${esc(name)}</button>`).join('') || '<p role="status">找不到符合的頁面或區塊</p>';
    list.scrollTop = 0;
  }
  const open = () => { items = destinations(); q.value = ''; filter(); dialog.showModal(); q.focus(); };
  const go = i => { const hit = matches[i]; if (hit) { dialog.close(); hit.run(); } };
  $('#quickOpen').onclick = open;
  $('#quickClose').onclick = () => dialog.close();
  list.onclick = e => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); };
  q.oninput = filter;
  q.onkeydown = e => {
    if (e.isComposing || !matches.length) return;
    if (e.key === 'Enter') { e.preventDefault(); go(index); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    list.children[index].classList.remove('current');
    index = (index + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
    list.children[index].classList.add('current');
    list.children[index].scrollIntoView({ block: 'nearest' });
  };
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (!e.repeat) dialog.open ? dialog.close() : open();
    }
  });
}

// ---- View routing ----
function viewLoading() {
  BUS.labGraphDrop();
  ++APP.hubID;
  ++APP.capID;
  document.body.dataset.view = APP.curV;
  document.body.dataset.lab = APP.curL;
  $('#v-hub').innerHTML = APP.curV === 'monitor' ? '' : '<div class="pad sub" role="status">讀取資料中…</div>';
}

function setV(v) {
  const old = APP.curV, oldL = APP.curL;
  if (LT.some(x => x[0] === v)) { APP.curL = v; v = 'lab'; }
  if (!VT.some(x => x[0] === v)) v = 'monitor';
  APP.curV = v;
  try { localStorage.setItem('vtab', v); } catch (e) {}
  seg($('#vtabs'), VT, v, setV);
  $('#v-monitor').hidden = v !== 'monitor';
  $('#v-hub').hidden = v === 'monitor';
  $('#day').hidden = v !== 'monitor' && v !== 'trader';
  window.scrollTo(0, 0);
  if (document.body.dataset.view && old === v && oldL === APP.curL) return;
  viewLoading();
  if (v === 'monitor') return tick(true);
  if (!APP.state) tick();
  return renderHub();
}

function setL(l) {
  if (APP.curL !== l) {
    APP.curL = l;
    window.scrollTo(0, 0);
    viewLoading();
  }
  BUS.clearOrgSel();
  try { localStorage.setItem('ltab', l); } catch (e) {}
  return renderHub();
}

// 分頁讀不到時給原因與重試按鈕;serverNotice 偵測到伺服器恢復也會自動重試
function loadFail(note) {
  const box = $('#v-hub');
  box.innerHTML = `<section class="card pad load-fail" role="alert"><h2 class="h2">這一頁沒有讀到</h2><p class="sub">${esc(note)}</p><button type="button" class="ibtn">重試</button></section>`;
  box.querySelector('.load-fail button').onclick = () => { viewLoading(); renderHub(); };
}

async function renderHub() {
  const v = APP.curV, l = APP.curL;
  try {
    return await drawHub();
  } catch (e) {
    console.error(e);
    // 只取代「讀取資料中」;已經畫出來的內容(可能有填到一半的表單)不動
    if (v === APP.curV && l === APP.curL && $('#v-hub > [role="status"]')) loadFail('可能是網站伺服器正在重啟，恢復後會自動重新載入；也可以按重試。');
  }
}

async function drawHub() {
  if (PUB || APP.curV === 'monitor') return;
  if (APP.curV === 'cycle') {
    const id = ++APP.hubID;
    const mod = await loadTab('thermo');
    if (id !== APP.hubID || APP.curV !== 'cycle') return;
    return mod.renderThermo();
  }
  if (APP.curV === 'trader') {
    const id = ++APP.hubID;
    const mod = await loadTab('trader');
    if (id !== APP.hubID || APP.curV !== 'trader') return;
    return mod.renderTrader();
  }
  if (APP.curV === 'ops') {
    const id = ++APP.hubID;
    const mod = await loadTab('ops');
    if (id !== APP.hubID || APP.curV !== 'ops') return;
    return mod.renderOps();
  }

  const id = ++APP.hubID, v = APP.curV, k = v === 'lab' ? APP.curL : v, org = k === 'org' || k === 'runs', box = $('#v-hub');
  const moved = () => id !== APP.hubID || v !== APP.curV || (v === 'lab' && k !== APP.curL);
  const [shared, tabMod] = await Promise.all([loadHubShared(), loadTab(tabNameFor(k))]);
  if (moved()) return;
  const [H] = await Promise.all([
    shared.loadHub(k),
    k === 'parts' ? tabMod.loadPartsIndex() : null,
    org ? tabMod.loadLive() : null,
    org || k === 'decide' ? shared.loadInbox() : null
  ]);
  if (moved()) return;
  BUS.labGraphDrop();
  if (H.error) {
    return loadFail('研究資料沒有回應。可能是網站伺服器正在重啟；如果其他分頁都正常，代表研究資料還沒發佈，要在 research-trunk 執行 python research_lab/hub/publish_hub.py。');
  }
  const renderers = {
    strategies: () => tabMod.hStrat(H),
    org: () => tabMod.hOrg(H),
    runs: () => tabMod.hRuns(H),
    parts: () => tabMod.hParts(H),
    reports: () => tabMod.hReports(H),
    factory: () => tabMod.hFactory(H),
    data: () => tabMod.hData(H),
    plan: () => tabMod.hPlan(H),
    method: () => tabMod.hMethod(H),
    decide: () => tabMod.hDecide(H),
  };
  if (k === 'decide') tabMod.dBadge();
  const N = H.count || {}, nP = N.parts ?? (H.parts || []).length, nR = N.reports ?? (H.reports || []).length, nS = N.strategies ?? (H.strategies || []).length;
  box.innerHTML = `<div class="hub">${v === 'lab'
    ? `<div class="hd"><div class="seg" id="ltabs" role="tablist" aria-label="研究所分頁"></div><span class="sub">零件 ${nP}・報告 ${nR}・資料 ${esc((H.built || '').slice(5))} 更新</span></div>`
    : `<span class="sub">研究資料建置於 ${esc(H.built || '')}・零件 ${nP} 條・報告 ${nR} 份・策略 ${nS} 個</span>`}${renderers[k]()}</div>`;
  if (k === 'decide') tabMod.setupDecisionFilter();
  if (v === 'lab') {
    seg($('#ltabs'), LT, APP.curL, setL);
    for (const [label, xs] of LTG) $(`#ltabs [data-k="${xs[0][0]}"]`).insertAdjacentHTML('beforebegin', `<span class="lt-g" aria-hidden="true">${label}</span>`);
  }
  if (k === 'plan' || k === 'method') shared.labSections();
  if (k === 'runs') tabMod.wireRunHistory();
  if (org) tabMod.labGraphSetup(k, H.agency);
  if (k === 'plan') seg($('#ptabs'), [['user', '我提出的'], ['ai', '研究所提出的']], APP.curP, p => { APP.curP = p; renderHub(); });
  if (k === 'data') tabMod.loadFetch();
  if (k === 'parts') tabMod.drawParts();
  if (k === 'reports') { tabMod.wireReports(); tabMod.rpApply(); }
  if (k === 'plan') tabMod.drawPlan();
  if (k === 'strategies') tabMod.mountStrategies(H);
}

// 手動刷新只清當頁快取。用欄位識別碼保留尚未送出的文字，不觸發任何 change 或送出事件。
async function refreshPage() {
  const v = APP.curV, k = v === 'lab' ? APP.curL : v;
  const header = tick(true);
  if (PUB || v === 'monitor') return header;
  if (v === 'trader') return (await loadTab('trader')).renderTrader();
  if (v === 'cycle') {
    const mod = await loadTab('thermo');
    mod.resetThermo();
    return mod.renderThermo();
  }
  if (v === 'strategies') BUS.resetStrategies();
  const shared = await loadHubShared();
  delete APP.HUB_T[shared.HK[k]];
  if (k === 'parts' || k === 'reports' || k === 'plan') shared.clearShards();
  const box = $('#v-hub'), draft = new Map(), open = new Set();
  const fields = () => box.querySelectorAll('textarea,input:not([type="search"]),select');
  const key = e => e.id || e.closest('.cfg-c')?.querySelector('[data-p]')?.dataset.p || e.closest('[data-dc]')?.dataset.dc || e.closest('.osug')?.dataset.target;
  for (const e of fields()) {
    const saved = e.tagName === 'SELECT' ? [...e.options].find(o => o.defaultSelected)?.value : e.defaultValue;
    if (key(e) && e.value !== saved) draft.set(key(e), e.value);
  }
  for (const d of box.querySelectorAll('details[open]')) { const id = d.dataset.tk || d.dataset.key || d.id; if (id) open.add(id); }
  await renderHub();
  if (v !== APP.curV || (v === 'lab' && APP.curL !== k)) return;
  for (const e of fields()) if (draft.has(key(e))) { e.value = draft.get(key(e)); e.closest('.cfg-r')?.classList.add('dirty'); }
  for (const d of box.querySelectorAll('details')) if (open.has(d.dataset.tk || d.dataset.key || d.id)) d.open = true;
}

BUS.setV = setV;
BUS.setL = setL;
BUS.renderHub = renderHub;
BUS.refreshPage = refreshPage;
BUS.setDecideBadge = n => {
  const t = VT.find(x => x[0] === 'decide');
  if (!t) return;
  t[1] = '等你決定' + (n ? ` <b class="num u-c-acc">${n}</b>` : '');
  seg($('#vtabs'), VT, APP.curV, setV);
};
BUS.setStrategiesBadge = (redN, yelN) => {
  const t = VT.find(x => x[0] === 'strategies');
  if (!t) return;
  t[1] = '策略看板' + (redN ? ` <b class="num u-c-bad">紅${redN}</b>` : (yelN ? ` <b class="num u-c-warn">${yelN}</b>` : ''));
  seg($('#vtabs'), VT, APP.curV, setV);
};

// ---- Background timers, visibility & resize ----
setInterval(() => tick(), PUB ? 60000 : 3000);
if (!PUB) {
  setInterval(() => { if (APP.curV === 'trader' && !document.hidden) BUS.renderTrader(); }, 30000);
  addEventListener('resize', () => {
    BUS.onThermoResize();
    BUS.onStrategiesResize();
    BUS.onTraderResize();
  });
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    tick(true);
    if (!PUB && APP.curV === 'trader') BUS.renderTrader();
  }
});

// ---- Initial view bootstrap ----
if (!PUB) {
  loadRegistry();
  import('./server_notice.js').then(m => m.watchServer()).catch(() => {});
}
const firstView = setV((() => { try { return localStorage.getItem('vtab'); } catch (e) { return null; } })() || 'monitor');
if (!PUB) {
  const bootBadges = () => {
    if (APP.curV !== 'decide') loadTab('decide').then(m => m.refreshDecideBadge()).catch(() => {});
    loadTab('strategies').then(m => m.refreshStrategiesBadge?.()).catch(() => {});
  };
  if (APP.curV === 'monitor') Promise.resolve(firstView).then(bootBadges, bootBadges);
  else bootBadges();
  setInterval(() => {
    if (!document.hidden) loadTab('strategies').then(m => m.refreshStrategiesBadge?.()).catch(() => {});
  }, 60000);
}
