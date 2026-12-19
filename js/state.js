// Public shared state & cross-module action bus (zero private dependencies).
import { $, gj } from './core.js';

export const PUB = !!window.CTS_PUBLIC;   // github.io 公開快照(tools/public_site/publish.py 注入):遮掉 .priv 區塊、只留監看台

export const pDefaults = {
  q: '', probe: '', key: '', status: 'all', neg: false,
  topic: '', use: '', type: '', line: '',
  domain: '', role: '', lifecycle: ''
};

export const APP = {
  // Monitor & shared data
  names: {},
  namesReady: false,
  dispo: new Set(),
  selDay: null,
  dayPinned: false,
  state: null,
  poll: null,
  IG: null,
  // Navigation & hub
  curV: 'monitor',
  curL: (() => { try { return localStorage.getItem('ltab'); } catch { return null; } })() || 'org',
  curP: 'user',
  HUB: null,
  HUB_T: {},
  hubID: 0,
  capID: 0,
  // Agency / Decisions shared inbox
  INBOX: [],
  // Shared between trader & strategies
  V11D: null,
  ALARM_ROLLUP: null,
  // Shared filters between lab_agency (openRunItem) & lab_catalog
  RF: { wk: null, line: null, q: '', probe: null },
  PF: { ...pDefaults },
  pxTree: false,
  partZone: 'active',
};

export function pReset(values = {}) {
  Object.assign(APP.PF, pDefaults, values);
  APP.pxTree = false;
}

export async function loadNames() {
  if (!APP.namesReady) {
    const j = await gj('names.json');
    if (j) { APP.names = j; APP.namesReady = true; }
  }
}

export const nm = s => APP.names[s] || '';
export const srcp = s => {
  const v = APP.state && APP.state.src && APP.state.src[s];
  return v ? ` <span class="pill t-info" style="font-size:11px;padding:1px 6px" title="價格來源">${v}</span>` : '';
};
export const dtag = s => APP.dispo.has(s) ? ' <span class="tag t-disp">處置</span>' : '';
export const HEDGE = () => !!($('#l4h_on') && $('#l4h_on').checked);
export const SCH = () => APP.IG.schemes[HEDGE() ? 'on' : 'off'] || APP.IG.schemes;
export const RGX = () => !!(APP.IG && APP.IG.rgmc && APP.IG.rgmc.archived);   // RGMC 封存(config strategies.rgmc.enabled=false)→ 監看台不顯示

export const VCN = {
  v4:'v4 原版',v5:'v5 剃刀版',v6:'v6 確認版',v7:'v7 合成版',v8:'v8 資金版',v9:'v9 奧卡姆版',v10:'v10 雙引擎版',
  v11:'v11 標準版',v11_agg:'v11 激進版',v12:'v12 雙軌版',v12_agg:'v12 激進版',v13:'v13 空方開關版',v13_agg:'v13 激進版',
  v14:'v14 空頭日盤疊加',v14_agg:'v14 激進版',v15:'v15 低波升級',v15_agg:'v15 激進 ×1.45',
  v16:'v16 套利護欄',v16_agg:'v16 激進 ×1.45',v17:'★ v17 統一沖銷',v17_agg:'🔥 v17 激進 ×1.45+P2',
  v18:'🛡 v18 方案B防守',v18_agg:'⚡ v18 激進 ×1.45',
  v19:'✂ v19 五核心',v19_agg:'🚀 v19 五核心激進 ×1.65',
  v20:'💎 v20 減波擴套利',v20_agg:'🔥 v20 激進 ×1.65'
};

// Cross-module action hooks (populated as modules initialize; safe no-ops before lazy tabs load)
export const BUS = {
  setV: () => {},
  setL: () => {},
  renderHub: () => {},
  refreshPage: () => {},
  tick: () => {},
  render: () => {},
  integ: () => {},
  posTab: () => {},
  perfTab: () => {},
  openRow: () => {},
  renderTrader: () => {},
  renderThermo: () => {},
  resetThermo: () => {},
  redrawThermoOnTheme: () => {},
  onThermoResize: () => {},
  resetStrategies: () => {},
  onStrategiesResize: () => {},
  onTraderResize: () => {},
  labGraphDrop: () => {},
  labGraphRefresh: () => {},
  clearOrgSel: () => {},
  setDecideBadge: () => {},
  setStrategiesBadge: () => {},
  dBadge: () => {},
  clearShards: () => {},
};
