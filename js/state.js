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
  REGISTRY: null,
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

// 由 /api/registry 動態填入（單一真相來源：core/strategy_registry.py），不再於前端硬編碼版本清單
export const VCN = {};

let _regProm = null;
export async function loadRegistry(force = false) {
  if (PUB) return null;
  if (!force && APP.REGISTRY) return APP.REGISTRY;
  if (!force && _regProm) return _regProm;
  _regProm = gj('api/registry').then(j => {
    if (j && j.vcn) {
      APP.REGISTRY = j;
      Object.assign(VCN, j.vcn);
    }
    return APP.REGISTRY;
  }).catch(() => APP.REGISTRY).finally(() => { _regProm = null; });
  return _regProm;
}

export const latestFuturesBase = () => APP.REGISTRY?.latest_futures_base || 'v19';
export const alarmFuturesBases = () => APP.REGISTRY?.alarm_futures_bases || [];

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
