const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const formatTxt = s => esc(s).replace(/@([0-9A-Fa-f]{4,6})@/g, (_, code) => `<img class="rareChar" src="https://www.cns11643.gov.tw/char/kai/4/${code}.png" alt="罕用字">`);
const fmtNum = n => Number(n || 0).toLocaleString();

const VOTER_TYPES = { '01': '一般選舉人', '02': '山地原住民', '03': '平地原住民' };

const BASEMAPS = [
  {
    id: 'nlsc-gray',
    name: '國土測繪 灰階',
    sub: '簡潔灰階街道',
    swatch: 'sw-gray',
    thumbClass: 'mode-gray',
    url: 'https://wmts.nlsc.gov.tw/wmts/EMAP01/default/GoogleMapsCompatible/{z}/{y}/{x}',
    opts: { attribution: '&copy; <a href="https://maps.nlsc.gov.tw/" target="_blank" rel="noopener">內政部國土測繪中心</a>', minZoom: 0, maxNativeZoom: 19, maxZoom: 20 }
  },
  {
    id: 'nlsc-emap',
    name: '國土測繪 彩色',
    sub: '臺灣通用電子地圖',
    swatch: 'sw-emap',
    thumbClass: '',
    url: 'https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}',
    opts: { attribution: '&copy; <a href="https://maps.nlsc.gov.tw/" target="_blank" rel="noopener">內政部國土測繪中心</a>', minZoom: 0, maxNativeZoom: 19, maxZoom: 20 }
  },
  {
    id: 'nlsc-mix',
    name: '國土衛星混合',
    sub: '正射影像＋路網',
    swatch: 'sw-mix',
    thumbClass: 'mode-sat',
    url: 'https://wmts.nlsc.gov.tw/wmts/PHOTO_MIX/default/GoogleMapsCompatible/{z}/{y}/{x}',
    opts: { attribution: '&copy; <a href="https://maps.nlsc.gov.tw/" target="_blank" rel="noopener">內政部國土測繪中心</a>', minZoom: 0, maxNativeZoom: 19, maxZoom: 20 }
  },
  {
    id: 'nlsc-photo',
    name: '國土衛星影像',
    sub: '航照正射影像',
    swatch: 'sw-sat',
    thumbClass: 'mode-sat',
    url: 'https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}',
    opts: { attribution: '&copy; <a href="https://maps.nlsc.gov.tw/" target="_blank" rel="noopener">內政部國土測繪中心</a>', minZoom: 0, maxNativeZoom: 19, maxZoom: 20 }
  },
  {
    id: 'carto-voyager',
    name: '簡潔彩色',
    sub: 'Carto Voyager',
    swatch: 'sw-carto',
    thumbClass: '',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    opts: { attribution: '&copy; OpenStreetMap &copy; CARTO', subdomains: 'abcd', maxZoom: 20 }
  },
  {
    id: 'osm',
    name: 'OpenStreetMap',
    sub: '標準社群圖磚',
    swatch: 'sw-osm',
    thumbClass: '',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    opts: { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19 }
  }
];

const OVERLAYS = [
  {
    id: 'nlsc-city',
    name: '縣市界',
    sub: '直轄市/縣市',
    color: '#F9AB00',
    defaultOn: true,
    url: 'https://wmts.nlsc.gov.tw/wmts/CITY/default/GoogleMapsCompatible/{z}/{y}/{x}'
  },
  {
    id: 'nlsc-town',
    name: '鄉鎮區界',
    sub: '鄉鎮市區',
    color: '#1A73E8',
    defaultOn: false,
    url: 'https://wmts.nlsc.gov.tw/wmts/TOWN/default/GoogleMapsCompatible/{z}/{y}/{x}'
  },
  {
    id: 'nlsc-village',
    name: '村里界',
    sub: '村里邊界',
    color: '#1E8E3E',
    defaultOn: false,
    url: 'https://wmts.nlsc.gov.tw/wmts/Village/default/GoogleMapsCompatible/{z}/{y}/{x}'
  }
];

const PARTY_COLORS = {
  '中國國民黨': '#1967D2',
  '民主進步黨': '#1B9431',
  '台灣民眾黨': '#00ACC1',
  '中國民眾黨': '#00ACC1',
  '時代力量': '#F9A825',
  '台灣基進': '#A73F24',
  '親民黨': '#F4511E',
  '新黨': '#D4AC0D',
  '勞動黨': '#C62828',
  '台灣綠黨': '#66BB6A',
  '小民參政歐巴桑聯盟': '#EC407A',
  '台聯黨': '#C68B2C',
  '台灣團結聯盟': '#C68B2C',
  '無黨籍': '#7E57C2',
  '無': '#7E57C2'
};

const PARTY_SHORT = {
  '中國國民黨': '國民黨',
  '民主進步黨': '民進黨',
  '台灣民眾黨': '民眾黨',
  '時代力量': '時力',
  '台灣基進': '基進',
  '小民參政歐巴桑聯盟': '歐巴桑聯盟',
  '無黨籍': '無黨籍'
};

function normParty(p) {
  const s = String(p || '').replace(/\s+/g, '');
  if (!s || s === '無' || s === '無黨籍及未經政黨推薦' || s === '無黨籍') return '無黨籍';
  return s;
}

function partyColor(p) {
  const np = normParty(p);
  return PARTY_COLORS[np] || '#6D4C41';
}

function partyShort(p) {
  const np = normParty(p);
  return PARTY_SHORT[np] || np;
}

const SUBRACES_BY_TIER = {
  tier1: [
    { id: 'mayor', label: '縣市長' },
    { id: 'councilor', label: '縣市議員' }
  ],
  tier2: [
    { id: 'townMayor', label: '鄉鎮市區長' },
    { id: 'townRep', label: '鄉鎮市區民代表' }
  ],
  tier3: [
    { id: 'village', label: '村里長' }
  ]
};

const state = {
  tier: 'tier1',
  race: 'mayor',
  mayorGranularity: 'county',
  councilorGranularity: 'county',
  fillNonElectingWithMayor: false,
  showDistrictLabels: true,
  showStations: false,
  autoRefresh: false,
  countyCode: '',
  deptCode: '',
  partyFilter: '',
  search: '',
  activeKey: null,
  activeDetail: null
};

let manifest = null;
let summary = null;
let geoCounties = null;
let geoTowns = null;
let countyBboxes = new Map();
let townFeatureByCode = new Map();
let countyNameByCode = new Map();
let countyCodeByName = new Map();
let townNameByCode = new Map();
let vCentroids = null;
let tvOverview = null;

const geoVillagesCache = new Map();
const tvCountyCache = new Map();
const candCache = new Map();
const stationCache = new Map();
const dataStore = new Map();
const dataWaiters = new Map();

let map = null;
let tileLayer = null;
let choroplethLayer = null;
let villageOverlayLayer = null;
let villageDotsLayer = null;
let districtLabelLayer = null;
let stationLayer = null;
let highlightLayer = null;
let choroplethRenderer = null;
let markerRenderer = null;
let currentBasemap = BASEMAPS[0];
const activeOverlays = new Map();

let listItems = [];
let shownCount = 0;
let renderGeneration = 0;
let lastTier3Key = '';
let autoRefreshTimer = null;
let isRefreshing = false;
let lastRefreshAt = 0;

window.__VOTE_LOAD__ = (key, payload) => {
  dataStore.set(key, payload);
  const w = dataWaiters.get(key);
  if (w) {
    dataWaiters.delete(key);
    w.resolve(payload);
  }
};

function loadDataScript(key, src, forceReload = false) {
  if (!forceReload) {
    if (dataStore.has(key)) return Promise.resolve(dataStore.get(key));
    if (dataWaiters.has(key)) return dataWaiters.get(key).promise;
  } else {
    dataStore.delete(key);
    const oldEl = document.querySelector(`script[data-vote-key="${CSS.escape(key)}"]`);
    if (oldEl) oldEl.remove();
  }
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  dataWaiters.set(key, { resolve, reject, promise });
  const el = document.createElement('script');
  el.dataset.voteKey = key;
  el.src = forceReload ? `${src}${src.includes('?') ? '&' : '?'}t=${Date.now()}` : src;
  el.async = true;
  el.onerror = () => {
    dataWaiters.delete(key);
    reject(new Error('Failed to load ' + src));
  };
  document.head.appendChild(el);
  return promise;
}

function reloadDataScript(key, src) {
  return loadDataScript(key, src, true);
}

async function getCountyCandidates(countyCode) {
  if (candCache.has(countyCode)) return candCache.get(countyCode);
  const meta = manifest?.counties?.find(c => c.code === countyCode);
  const url = meta?.candidateFile || `data/candidates/${countyCode}.js`;
  const data = await loadDataScript(`ca:${countyCode}`, url);
  candCache.set(countyCode, data);
  return data;
}

async function getCountyStations(countyCode) {
  if (stationCache.has(countyCode)) return stationCache.get(countyCode);
  const meta = manifest?.counties?.find(c => c.code === countyCode);
  const url = meta?.stationFile || `data/stations/${countyCode}.js`;
  const data = await loadDataScript(`st:${countyCode}`, url);
  const stations = data.stations || [];
  stationCache.set(countyCode, stations);
  return stations;
}

async function getCountyVillagesGeo(countyCode) {
  if (geoVillagesCache.has(countyCode)) return geoVillagesCache.get(countyCode);
  const topo = await loadDataScript(`geo:villages:${countyCode}`, `data/geo/villages/${countyCode}.js`);
  const fc = window.topojson.feature(topo, topo.objects.villages);
  geoVillagesCache.set(countyCode, fc);
  return fc;
}

async function getCountyVillagesRes(countyCode) {
  if (tvCountyCache.has(countyCode)) return tvCountyCache.get(countyCode);
  const data = await loadDataScript(`res:tv:${countyCode}`, `data/results/villages/${countyCode}.js`);
  tvCountyCache.set(countyCode, data);
  return data;
}

async function ensureTier3Overview() {
  const [vc, ov] = await Promise.all([
    vCentroids ? Promise.resolve(vCentroids) : loadDataScript('geo:vcentroids', 'data/geo/village-centroids.js'),
    tvOverview ? Promise.resolve(tvOverview) : loadDataScript('res:tv:overview', 'data/results/villages-overview.js')
  ]);
  vCentroids = vc;
  tvOverview = ov;
}

// ---------- Vote math & styling ----------
function sortCands(cands) {
  return [...(cands || [])].sort((a, b) => (b.votes - a.votes) || (a.no - b.no));
}

function sumVotes(cands) {
  let s = 0;
  for (const c of cands || []) s += Number(c.votes || 0);
  return s;
}

function getRaceStatus(sent, total, cands) {
  const tv = sumVotes(cands);
  if (sent === 0 && tv === 0) return 'uncounted';
  if (total > 0 && sent >= total) return 'done';
  return 'live';
}

function getLeadInfo(raceObj) {
  if (!raceObj || !raceObj.cands?.length) {
    return { status: 'uncounted', party: '', lead: null, runnerUp: null, totalVotes: 0 };
  }
  const ranked = sortCands(raceObj.cands);
  const tv = sumVotes(ranked);
  const status = getRaceStatus(raceObj.sent || 0, raceObj.total || 0, ranked);
  if (status === 'uncounted') {
    return { status, party: '', lead: ranked[0], runnerUp: ranked[1] || null, totalVotes: 0 };
  }
  const lead = ranked[0];
  return {
    status,
    party: normParty(lead.party),
    lead,
    runnerUp: ranked[1] || null,
    totalVotes: tv
  };
}

function getMultiAreaSeatSummary(areas) {
  const seatCounts = new Map();
  let sentSum = 0;
  let totalSum = 0;
  let seatsTotal = 0;
  for (const ar of areas || []) {
    sentSum += ar.sent || 0;
    totalSum += ar.total || 0;
    seatsTotal += ar.seats || 0;
    const tv = sumVotes(ar.cands);
    if ((ar.sent || 0) === 0 && tv === 0) continue;
    const electedList = (ar.cands || []).filter(c => c.elected);
    const top = electedList.length ? electedList : sortCands(ar.cands).slice(0, ar.seats || 1);
    for (const c of top) {
      const p = normParty(c.party);
      seatCounts.set(p, (seatCounts.get(p) || 0) + 1);
    }
  }
  const sortedParties = [...seatCounts.entries()].sort((a, b) => b[1] - a[1]);
  const status = sentSum === 0 && !sortedParties.length
    ? 'uncounted'
    : (totalSum > 0 && sentSum >= totalSum ? 'done' : 'live');
  const leadParty = sortedParties[0]?.[0] || '';
  const leadSeats = sortedParties[0]?.[1] || 0;
  const pct = seatsTotal > 0 ? (leadSeats / seatsTotal) * 100 : 40;
  return { status, seatCounts, sortedParties, leadParty, leadSeats, seatsTotal, sentSum, totalSum, pct };
}

function fillOpacityForPct(pct, isDone) {
  const base = 0.48 + Math.min(32, Math.max(0, (pct - 20) * 0.65)) / 100;
  return isDone ? Math.min(0.84, base + 0.05) : base;
}

function polyStyle(party, pct, status, isSelected) {
  if (status === 'nonelect') {
    return {
      fillColor: '#E2E8F0',
      fillOpacity: 0.28,
      color: isSelected ? '#1A73E8' : '#94A3B8',
      weight: isSelected ? 2.4 : 0.8,
      dashArray: null
    };
  }
  if (status === 'uncounted') {
    return {
      fillColor: '#CBD5E1',
      fillOpacity: 0.35,
      color: isSelected ? '#1A73E8' : '#64748B',
      weight: isSelected ? 2.4 : 1,
      dashArray: '4 4'
    };
  }
  return {
    fillColor: partyColor(party),
    fillOpacity: fillOpacityForPct(pct, status === 'done'),
    color: isSelected ? '#111827' : '#FFFFFF',
    weight: isSelected ? 2.6 : 1.1,
    dashArray: null
  };
}

function updateDistrictLabelCollisions() {
  if (!map || !districtLabelLayer) return;
  const markers = [];
  districtLabelLayer.eachLayer(m => markers.push(m));
  if (!markers.length) return;
  markers.sort((a, b) => (b._distTotal || 0) - (a._distTotal || 0));
  const placed = [];
  const halfW = 44;
  const halfH = 16;
  for (const m of markers) {
    const el = m.getElement();
    if (!el) continue;
    const pt = map.latLngToContainerPoint(m.getLatLng());
    const box = [pt.x - halfW, pt.y - halfH, pt.x + halfW, pt.y + halfH];
    const overlaps = placed.some(p => !(box[2] < p[0] || box[0] > p[2] || box[3] < p[1] || box[1] > p[3]));
    el.style.display = overlaps ? 'none' : '';
    if (!overlaps) placed.push(box);
  }
}

function getFeatureLabelPoint(feature) {
  const geom = feature?.geometry;
  if (!geom) return null;
  const rings = geom.type === 'Polygon'
    ? [geom.coordinates[0]]
    : (geom.type === 'MultiPolygon' ? geom.coordinates.map(p => p[0]) : []);
  let best = null;
  let bestArea = -1;
  for (const ring of rings) {
    if (!ring?.length) continue;
    let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
    for (const [lng, lat] of ring) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    }
    const area = (maxLat - minLat) * (maxLng - minLng);
    if (area > bestArea) {
      bestArea = area;
      best = [(minLat + maxLat) / 2, (minLng + maxLng) / 2];
    }
  }
  return best;
}

function fmtCompactVotes(n) {
  const v = Number(n || 0);
  if (v >= 10000) return `${(v / 10000).toFixed(1).replace(/\.0$/, '')}萬`;
  return fmtNum(v);
}

function getCountyMayorTotalVotes(cc) {
  const m = summary?.mayor?.[cc];
  if (!m) return 0;
  const tv = sumVotes(m.cands);
  if (tv > 0) return tv;
  let sum = 0;
  for (const d of Object.values(m.districts || {})) sum += sumVotes(d.cands);
  return sum;
}

async function selectMayorCountyWithDrilldown(cc) {
  if (!cc) return backToAllCountiesMayor();
  setCountySelection(cc, '');
  state.mayorGranularity = 'district';
  renderSubraceControls();
  await refreshAll();
  zoomToCounty(cc);
  await openDetailMayorCounty(cc, false);
}

function backToAllCountiesMayor() {
  setCountySelection('', '');
  state.mayorGranularity = 'county';
  if (state.activeDetail?.type === 'mayorCounty' || state.activeDetail?.type === 'mayorDistrict') {
    $('#detail').hidden = true;
    $('#app').classList.remove('detail-open');
    state.activeDetail = null;
    state.activeKey = null;
  }
  renderSubraceControls();
  refreshAll();
  map?.setView([23.75, 120.75], 7);
}

function computeFeatureBbox(feature) {
  let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
  const walk = coords => {
    if (typeof coords[0] === 'number') {
      const [lng, lat] = coords;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    } else {
      for (const c of coords) walk(c);
    }
  };
  if (feature.geometry) walk(feature.geometry.coordinates);
  return L.latLngBounds([minLat, minLng], [maxLat, maxLng]);
}

function zoomToCounty(cc) {
  const b = countyBboxes.get(cc);
  if (map && b && b.isValid()) {
    map.fitBounds(b, { padding: [36, 36], maxZoom: 12 });
    return;
  }
  const meta = manifest?.counties?.find(c => c.code === cc);
  if (map && meta?.center) map.setView(meta.center, 11);
}

function zoomToTown(tc) {
  const f = townFeatureByCode.get(tc);
  if (map && f) {
    const b = computeFeatureBbox(f);
    if (b.isValid()) {
      map.fitBounds(b, { padding: [48, 48], maxZoom: 13 });
      return;
    }
  }
  const cc = tc.slice(0, 5);
  zoomToCounty(cc);
}

// ---------- Map Initialization & Layers ----------
function initMap() {
  if (!window.L) {
    $('#map').innerHTML = '<p class="empty">地圖元件載入失敗，請檢查網路後重新整理。</p>';
    return;
  }
  map = L.map('map', { zoomControl: false, preferCanvas: true }).setView([23.75, 120.75], 7);

  const chPane = map.createPane('choroplethPane');
  chPane.style.zIndex = 320;
  const bPane = map.createPane('boundaryPane');
  bPane.style.zIndex = 350;
  bPane.style.pointerEvents = 'none';
  const lblPane = map.createPane('labelPane');
  lblPane.style.zIndex = 470;
  lblPane.style.pointerEvents = 'none';
  const hlPane = map.createPane('highlightPane');
  hlPane.style.zIndex = 480;
  hlPane.style.pointerEvents = 'none';

  // Use a single shared L.Canvas renderer so markers never sit in an upper full-viewport <canvas> blocking polygon clicks
  const sharedCanvas = L.canvas({ pane: 'choroplethPane', padding: 0.5 });
  choroplethRenderer = sharedCanvas;
  markerRenderer = sharedCanvas;

  L.control.zoom({ position: 'bottomright' }).addTo(map);
  setBasemap('nlsc-gray');

  choroplethLayer = L.layerGroup().addTo(map);
  villageOverlayLayer = L.layerGroup().addTo(map);
  villageDotsLayer = L.layerGroup().addTo(map);
  districtLabelLayer = L.layerGroup().addTo(map);
  stationLayer = L.layerGroup().addTo(map);
  highlightLayer = L.layerGroup().addTo(map);

  buildLayerSwitcher();
  for (const ov of OVERLAYS) {
    if (ov.defaultOn) toggleOverlay(ov.id, true);
  }

  let moveTimer;
  const onMapMove = () => {
    $('#map')?.classList.toggle('hide-dist-labels', map.getZoom() < 9);
    if (state.tier === 'tier1' && state.race === 'mayor' && state.mayorGranularity === 'district' && state.countyCode) {
      updateDistrictLabelCollisions();
    }
    if (state.tier === 'tier3') {
      clearTimeout(moveTimer);
      moveTimer = setTimeout(() => renderTier3Map(), 160);
    }
    if (state.showStations) {
      updateStationMarkerSizes();
    }
  };
  map.on('zoomend', onMapMove);
  map.on('moveend', onMapMove);
}

function bringGroupToFront(group) {
  if (!group) return;
  group.eachLayer(l => {
    if (typeof l.eachLayer === 'function') bringGroupToFront(l);
    else if (typeof l.bringToFront === 'function') l.bringToFront();
  });
}

function enforceCanvasDrawOrder() {
  bringGroupToFront(villageOverlayLayer);
  bringGroupToFront(villageDotsLayer);
  bringGroupToFront(stationLayer);
}

function updateLayerBadge() {
  const ovNames = OVERLAYS.filter(ov => activeOverlays.has(ov.id)).map(ov => ov.name);
  $('#layer-badge').textContent = ovNames.length ? `${currentBasemap.name} · ${ovNames.join('+')}` : currentBasemap.name;
}

function toggleOverlay(id, forceState) {
  const ov = OVERLAYS.find(o => o.id === id);
  if (!ov || !map) return;
  const shouldOn = forceState !== undefined ? forceState : !activeOverlays.has(id);
  if (shouldOn && !activeOverlays.has(id)) {
    const lyr = L.tileLayer(ov.url, {
      pane: 'boundaryPane',
      minZoom: 0,
      maxNativeZoom: 18,
      maxZoom: 20,
      opacity: 0.9,
      attribution: '&copy; <a href="https://maps.nlsc.gov.tw/" target="_blank" rel="noopener">內政部國土測繪中心</a>'
    }).addTo(map);
    activeOverlays.set(id, lyr);
  } else if (!shouldOn && activeOverlays.has(id)) {
    map.removeLayer(activeOverlays.get(id));
    activeOverlays.delete(id);
  }
  document.querySelectorAll('.overlay-chip').forEach(el => {
    const on = activeOverlays.has(el.dataset.id);
    el.classList.toggle('active', on);
    el.setAttribute('aria-pressed', String(on));
  });
  updateLayerBadge();
}

function setBasemap(id) {
  const bm = BASEMAPS.find(b => b.id === id) || BASEMAPS[0];
  currentBasemap = bm;
  if (tileLayer && map) map.removeLayer(tileLayer);
  if (map) tileLayer = L.tileLayer(bm.url, bm.opts).addTo(map);
  updateLayerBadge();
  const thumb = $('#layers-thumb');
  if (thumb) thumb.className = 'layers-thumb ' + (bm.thumbClass || '');
  document.querySelectorAll('.layer-opt').forEach(el => {
    el.classList.toggle('active', el.dataset.id === bm.id);
  });
}

function buildLayerSwitcher() {
  const grid = $('#layers-grid');
  grid.innerHTML = BASEMAPS.map(bm => `
    <button type="button" class="layer-opt ${bm.id === currentBasemap.id ? 'active' : ''}" data-id="${bm.id}">
      <div class="layer-swatch ${bm.swatch}"></div>
      <strong>${esc(bm.name)}</strong>
      <small>${esc(bm.sub)}</small>
    </button>
  `).join('');

  grid.querySelectorAll('.layer-opt').forEach(btn => {
    btn.onclick = () => {
      setBasemap(btn.dataset.id);
      $('#layers-menu').hidden = true;
      $('#layers-btn').setAttribute('aria-expanded', 'false');
    };
  });

  const ovList = $('#overlays-list');
  ovList.innerHTML = OVERLAYS.map(ov => {
    const on = activeOverlays.has(ov.id) || ov.defaultOn;
    return `
      <button type="button" class="overlay-chip ${on ? 'active' : ''}" data-id="${ov.id}" aria-pressed="${on}">
        <span class="overlay-line" style="background:${ov.color}"></span>
        <span>${esc(ov.name)}</span>
        <small>${esc(ov.sub)}</small>
      </button>
    `;
  }).join('');
  ovList.querySelectorAll('.overlay-chip').forEach(btn => {
    btn.onclick = () => toggleOverlay(btn.dataset.id);
  });

  $('#layers-btn').onclick = e => {
    e.stopPropagation();
    const next = $('#layers-menu').hidden;
    $('#layers-menu').hidden = !next;
    $('#layers-btn').setAttribute('aria-expanded', String(next));
  };
  document.addEventListener('click', e => {
    if (!$('#layers-menu').hidden && !e.target.closest('.layers-wrap')) {
      $('#layers-menu').hidden = true;
      $('#layers-btn').setAttribute('aria-expanded', 'false');
    }
  });
}

// ---------- Tabs & Sub-race Controls ----------
function syncTablistSelection(tablistEl, activeBtn) {
  const tabs = [...tablistEl.querySelectorAll('[role="tab"]')];
  for (const t of tabs) {
    const isSel = t === activeBtn;
    t.setAttribute('aria-selected', String(isSel));
    t.toggleAttribute('focusgroupstart', isSel);
  }
}

function wireTablistKeyboard(tablistEl, onSelect) {
  tablistEl.addEventListener('keydown', e => {
    const tabs = [...tablistEl.querySelectorAll('[role="tab"]')];
    const idx = tabs.indexOf(document.activeElement);
    if (idx < 0) return;
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next >= 0) {
      e.preventDefault();
      tabs[next].focus();
      onSelect(tabs[next]);
    }
  });
}

function renderSubraceControls() {
  const tabsWrap = $('#subrace-tabs');
  const optsWrap = $('#subrace-opts');
  const defs = SUBRACES_BY_TIER[state.tier];
  tabsWrap.innerHTML = defs.map(d => {
    const sel = d.id === state.race;
    return `<button type="button" role="tab" id="sub-${d.id}" data-race="${d.id}" aria-selected="${sel}" ${sel ? 'focusgroupstart' : ''}>${esc(d.label)}</button>`;
  }).join('');

  tabsWrap.querySelectorAll('[role="tab"]').forEach(btn => {
    btn.onclick = () => selectRace(btn.dataset.race);
  });

  if (state.tier === 'tier1' && state.race === 'mayor') {
    const showLabelOpt = state.mayorGranularity === 'district' && Boolean(state.countyCode);
    optsWrap.innerHTML = `
      <div class="gran-group" role="group" aria-label="縣市長版圖粒度">
        <button type="button" class="gran-btn" data-gran="county" aria-pressed="${state.mayorGranularity === 'county'}">縣市面量</button>
        <button type="button" class="gran-btn" data-gran="district" aria-pressed="${state.mayorGranularity === 'district'}">鄉鎮細分</button>
      </div>
      ${showLabelOpt ? `
        <label class="inline-check">
          <input type="checkbox" id="opt-dist-labels" ${state.showDistrictLabels ? 'checked' : ''}>
          <span>區票數標籤</span>
        </label>
        <button type="button" id="btn-back-counties" class="mini-back-btn">← 全臺</button>
      ` : ''}
    `;
    optsWrap.querySelectorAll('.gran-btn').forEach(b => {
      b.onclick = () => {
        state.mayorGranularity = b.dataset.gran;
        renderSubraceControls();
        refreshAll();
      };
    });
    if ($('#opt-dist-labels')) {
      $('#opt-dist-labels').onchange = e => {
        state.showDistrictLabels = e.target.checked;
        renderTier1MayorMap(renderGeneration);
      };
    }
    if ($('#btn-back-counties')) {
      $('#btn-back-counties').onclick = () => backToAllCountiesMayor();
    }
  } else if (state.tier === 'tier1' && state.race === 'councilor') {
    optsWrap.innerHTML = `
      <div class="gran-group" role="group" aria-label="議員視覺化粒度">
        <button type="button" class="gran-btn" data-gran="county" aria-pressed="${state.councilorGranularity === 'county'}">縣市席次</button>
        <button type="button" class="gran-btn" data-gran="district" aria-pressed="${state.councilorGranularity === 'district'}">選區分佈</button>
      </div>
    `;
    optsWrap.querySelectorAll('.gran-btn').forEach(b => {
      b.onclick = () => {
        state.councilorGranularity = b.dataset.gran;
        renderSubraceControls();
        refreshAll();
      };
    });
  } else if (state.tier === 'tier2' && state.race === 'townMayor') {
    optsWrap.innerHTML = `
      <label class="inline-check">
        <input type="checkbox" id="opt-fill-nonelect" ${state.fillNonElectingWithMayor ? 'checked' : ''}>
        <span>非民選市區顯示縣市長得票</span>
      </label>
    `;
    $('#opt-fill-nonelect').onchange = e => {
      state.fillNonElectingWithMayor = e.target.checked;
      refreshAll();
    };
  } else if (state.tier === 'tier2' && state.race === 'townRep') {
    optsWrap.innerHTML = `<span>點擊鄉鎮市區展開代表選區村里分佈</span>`;
  } else {
    optsWrap.innerHTML = `<span>放大或選取縣市即顯示村里邊界</span>`;
  }
}

function selectTier(tierId, preferredRace) {
  state.tier = tierId;
  const tabEl = $(`#tab-${tierId}`);
  if (tabEl) syncTablistSelection($('#tier-tabs'), tabEl);
  const validRaces = SUBRACES_BY_TIER[tierId].map(r => r.id);
  state.race = preferredRace && validRaces.includes(preferredRace) ? preferredRace : validRaces[0];
  state.activeKey = null;
  renderSubraceControls();
  refreshAll();
}

function selectRace(raceId) {
  state.race = raceId;
  const tabEl = $(`#sub-${raceId}`);
  if (tabEl) syncTablistSelection($('#subrace-tabs'), tabEl);
  state.activeKey = null;
  renderSubraceControls();
  refreshAll();
}

// ---------- Data Building for Lists, Filters, Summary, & Legend ----------
function populatePartyFilter(partiesPresent) {
  const sel = $('#party-filter');
  const prev = state.partyFilter;
  const sorted = [...partiesPresent].sort((a, b) => {
    const order = ['中國國民黨', '民主進步黨', '台灣民眾黨', '時代力量', '無黨籍'];
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return a.localeCompare(b, 'zh-Hant');
  });
  sel.innerHTML = `<option value="">全部結果</option>` +
    sorted.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('') +
    `<option value="__UNCOUNTED__">尚未開出</option>`;
  if ([...sel.options].some(o => o.value === prev)) {
    sel.value = prev;
  } else {
    state.partyFilter = '';
    sel.value = '';
  }
}

function updateLegend(partiesPresent, extra) {
  const titleMap = {
    mayor: '縣市長｜領先政黨色標',
    councilor: '縣市議員｜席次多數政黨',
    townMayor: '鄉鎮市區長｜領先政黨',
    townRep: '鄉鎮市區民代表｜席次多數',
    village: '村里長｜領先政黨色標'
  };
  $('#legend-title').textContent = titleMap[state.race] || '圖例';

  const order = ['中國國民黨', '民主進步黨', '台灣民眾黨', '時代力量', '台灣基進', '親民黨', '新黨', '勞動黨', '小民參政歐巴桑聯盟', '無黨籍'];
  const list = [...partiesPresent].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return a.localeCompare(b, 'zh-Hant');
  }).slice(0, 8);

  let itemsHtml = list.map(p => `
    <div class="legend-item">
      <span class="legend-swatch" style="background:${partyColor(p)}"></span>
      <span>${esc(partyShort(p))}</span>
    </div>
  `).join('');

  itemsHtml += `
    <div class="legend-item">
      <span class="legend-swatch dashed"></span>
      <span>尚未開出 (0 所)</span>
    </div>
  `;
  if (extra?.showNonElect) {
    itemsHtml += `
      <div class="legend-item">
        <span class="legend-swatch nonelect"></span>
        <span>非民選區</span>
      </div>
    `;
  }

  const cecUpd = summary?.meta?.cecUpdated || '—';
  $('#legend-body').innerHTML = `
    <div class="legend-grid">${itemsHtml}</div>
    <div class="legend-note">濃淡代表得票率 / 席次比例 · 更新 ${esc(cecUpd)}</div>
  `;
}

function renderSummaryStrip(sentTotal, boxTotal, partyCounts, unitLabel, extraNote) {
  const pct = boxTotal > 0 ? Math.round((sentTotal / boxTotal) * 1000) / 10 : 0;
  const topParties = [...partyCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const chipsHtml = topParties.map(([p, cnt]) => `
    <span class="tally-chip">
      <span class="tally-dot" style="background:${partyColor(p)}"></span>
      <span>${esc(partyShort(p))} ${cnt}</span>
    </span>
  `).join('');

  $('#tier-summary').innerHTML = `
    <div class="summary-top">
      <span><strong>開票進度</strong> ${fmtNum(sentTotal)} / ${fmtNum(boxTotal)} 所 (${pct}%)</span>
      <span>${esc(extraNote || '')}</span>
    </div>
    <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, pct)}%"></div></div>
    ${chipsHtml ? `<div class="party-tally-row">${chipsHtml}<span style="font-size:11px;color:var(--ink-2);align-self:center">(${esc(unitLabel)})</span></div>` : ''}
  `;
  $('#progress-stat').textContent = `已開 ${fmtNum(sentTotal)}/${fmtNum(boxTotal)} 所 (${pct}%)`;
}

// ---------- Build Filtered List Items + Render Map per Tier ----------
async function refreshAll() {
  const gen = ++renderGeneration;
  if (!summary || !geoCounties || !geoTowns) return;

  lastTier3Key = '';
  highlightLayer?.clearLayers();
  villageOverlayLayer?.clearLayers();
  districtLabelLayer?.clearLayers();
  if (state.tier !== 'tier3') villageDotsLayer?.clearLayers();

  const q = state.search.trim().replaceAll('台', '臺');
  const ccFilter = state.countyCode;
  const dcFilter = state.deptCode;
  const pFilter = state.partyFilter;

  const partiesPresent = new Set();
  const summaryCounts = new Map();
  let sentSum = 0;
  let totalSum = 0;
  const built = [];

  if (state.tier === 'tier1' && state.race === 'mayor') {
    if (state.mayorGranularity === 'county') {
      for (const cMeta of manifest.counties) {
        const cc = cMeta.code;
        const m = summary.mayor[cc];
        if (!m) continue;
        sentSum += m.sent;
        totalSum += m.total;
        const info = getLeadInfo(m);
        if (info.party) {
          partiesPresent.add(info.party);
          summaryCounts.set(info.party, (summaryCounts.get(info.party) || 0) + 1);
        }
        if (ccFilter && cc !== ccFilter) continue;
        if (pFilter === '__UNCOUNTED__' && info.status !== 'uncounted') continue;
        if (pFilter && pFilter !== '__UNCOUNTED__' && info.party !== pFilter) continue;
        const haystack = [cMeta.name, ...(m.cands || []).map(x => `${x.name} ${x.party}`)].join(' ').replaceAll('台', '臺');
        if (q && !haystack.includes(q)) continue;
        built.push({
          key: `tc:${cc}`,
          kind: 'mayorCounty',
          cc,
          title: cMeta.name,
          meta: `${m.title.replace('候選人得票數', '').trim()} · ${m.sent}/${m.total} 所`,
          status: info.status,
          party: info.party,
          lead: info.lead,
          onClick: () => selectMayorCountyWithDrilldown(cc)
        });
      }
      renderSummaryStrip(sentSum, totalSum, summaryCounts, '領先縣市');
    } else {
      let selectedCountyTotal = ccFilter ? getCountyMayorTotalVotes(ccFilter) : 0;
      for (const cMeta of manifest.counties) {
        const cc = cMeta.code;
        const m = summary.mayor[cc];
        if (!m) continue;
        const countyTotal = getCountyMayorTotalVotes(cc);
        for (const [dc, dObj] of Object.entries(m.districts || {})) {
          if (!ccFilter || cc === ccFilter) {
            sentSum += dObj.sent;
            totalSum += dObj.total;
          }
          const info = getLeadInfo(dObj);
          if (info.party) {
            partiesPresent.add(info.party);
            if (!ccFilter || cc === ccFilter) {
              summaryCounts.set(info.party, (summaryCounts.get(info.party) || 0) + 1);
            }
          }
          if (ccFilter && cc !== ccFilter) continue;
          if (dcFilter && dc !== dcFilter) continue;
          if (pFilter === '__UNCOUNTED__' && info.status !== 'uncounted') continue;
          if (pFilter && pFilter !== '__UNCOUNTED__' && info.party !== pFilter) continue;
          const distTotal = sumVotes(dObj.cands);
          const sharePct = countyTotal > 0 ? (distTotal / countyTotal) * 100 : 0;
          const haystack = [cMeta.name, dObj.name, ...(dObj.cands || []).map(x => `${x.name} ${x.party}`)].join(' ').replaceAll('台', '臺');
          if (q && !haystack.includes(q)) continue;
          built.push({
            key: `tcd:${cc}${dc}`,
            kind: 'mayorDistrict',
            cc,
            dc,
            distTotal,
            sharePct,
            title: `${cMeta.name} ${dObj.name}`,
            meta: `本區 ${fmtNum(distTotal)} 票 (${sharePct.toFixed(1)}%) · ${dObj.sent}/${dObj.total} 所`,
            status: info.status,
            party: info.party,
            lead: info.lead,
            onClick: () => openDetailMayorDistrict(cc, dc, true)
          });
        }
      }
      if (ccFilter) {
        built.sort((a, b) => (b.distTotal - a.distTotal) || a.dc.localeCompare(b.dc));
      }
      renderSummaryStrip(
        sentSum,
        totalSum,
        summaryCounts,
        '領先鄉鎮區',
        ccFilter ? `總有效票 ${fmtNum(selectedCountyTotal)} 票` : ''
      );
    }
    populatePartyFilter(partiesPresent);
    updateLegend(partiesPresent, {});
    renderTier1MayorMap(gen);
  } else if (state.tier === 'tier1' && state.race === 'councilor') {
    if (state.councilorGranularity === 'county' && !ccFilter) {
      for (const cMeta of manifest.counties) {
        const cc = cMeta.code;
        const areas = summary.councilor[cc] || [];
        const agg = getMultiAreaSeatSummary(areas);
        sentSum += agg.sentSum;
        totalSum += agg.totalSum;
        for (const [p, cnt] of agg.sortedParties) {
          partiesPresent.add(p);
          summaryCounts.set(p, (summaryCounts.get(p) || 0) + cnt);
        }
        if (pFilter === '__UNCOUNTED__' && agg.status !== 'uncounted') continue;
        if (pFilter && pFilter !== '__UNCOUNTED__' && agg.leadParty !== pFilter) continue;
        const haystack = [cMeta.name, ...areas.flatMap(a => a.cands.map(c => c.name))].join(' ').replaceAll('台', '臺');
        if (q && !haystack.includes(q)) continue;
        const seatStr = agg.sortedParties.slice(0, 3).map(([p, n]) => `${partyShort(p)} ${n}`).join(' · ');
        built.push({
          key: `ccov:${cc}`,
          kind: 'councilorCounty',
          cc,
          title: `${cMeta.name}議員`,
          meta: `應選 ${agg.seatsTotal} 席 · ${agg.sentSum}/${agg.totalSum} 所`,
          status: agg.status,
          party: agg.leadParty,
          lead: agg.leadParty ? { name: seatStr || '開票中', party: agg.leadParty, votes: agg.leadSeats, pct: Math.round(agg.pct) } : null,
          customSubRight: agg.leadParty ? `領先 ${agg.leadSeats} 席` : '',
          onClick: () => {
            setCountySelection(cc);
            state.councilorGranularity = 'district';
            renderSubraceControls();
            refreshAll();
            openDetailCouncilorCounty(cc);
          }
        });
      }
      renderSummaryStrip(sentSum, totalSum, summaryCounts, '領先席次');
    } else {
      const targetCounties = ccFilter ? manifest.counties.filter(c => c.code === ccFilter) : manifest.counties;
      for (const cMeta of targetCounties) {
        const cc = cMeta.code;
        const areas = summary.councilor[cc] || [];
        for (const ar of areas) {
          sentSum += ar.sent;
          totalSum += ar.total;
          const agg = getMultiAreaSeatSummary([ar]);
          for (const [p, cnt] of agg.sortedParties) {
            partiesPresent.add(p);
            summaryCounts.set(p, (summaryCounts.get(p) || 0) + cnt);
          }
          if (dcFilter && ar.depts?.length && !ar.depts.includes(dcFilter)) continue;
          if (pFilter === '__UNCOUNTED__' && agg.status !== 'uncounted') continue;
          if (pFilter && pFilter !== '__UNCOUNTED__' && agg.leadParty !== pFilter) continue;
          const deptsLabel = (ar.depts || []).map(dc => townNameByCode.get(cc + dc) || dc).join('、');
          const haystack = [cMeta.name, ar.areaName, ar.fullTitle, deptsLabel, ...ar.cands.map(c => `${c.name} ${c.party}`)].join(' ').replaceAll('台', '臺');
          if (q && !haystack.includes(q)) continue;
          const top1 = sortCands(ar.cands)[0];
          built.push({
            key: `ca:${cc}:${ar.prefix}:${ar.y}`,
            kind: 'councilorArea',
            cc,
            ar,
            title: `${cMeta.name} ${ar.areaName}`,
            meta: `${VOTER_TYPES[ar.voterType] || ''} · 應選 ${ar.seats} 席 · ${ar.sent}/${ar.total} 所`,
            status: agg.status,
            party: agg.leadParty,
            lead: top1 && agg.status !== 'uncounted' ? top1 : null,
            customSubRight: agg.status !== 'uncounted' ? `第1高票 ${fmtNum(top1?.votes)} (${top1?.pct}%)` : '',
            onClick: () => openDetailCouncilorArea(cc, ar, true)
          });
        }
      }
      renderSummaryStrip(sentSum, totalSum, summaryCounts, '領先席次');
    }
    populatePartyFilter(partiesPresent);
    updateLegend(partiesPresent, {});
    await renderTier1CouncilorMap(gen);
  } else if (state.tier === 'tier2' && state.race === 'townMayor') {
    const allTowns = geoTowns.features
      .map(f => f.properties)
      .sort((a, b) => a.TOWNCODE.localeCompare(b.TOWNCODE));

    for (const tp of allTowns) {
      const tc = tp.TOWNCODE;
      const cc = tp.COUNTYCODE;
      const dc = tc.slice(5, 8);
      const cname = countyNameByCode.get(cc) || tp.COUNTYNAME;
      const tm = summary.townMayor[tc];
      const mayorDist = summary.mayor[cc]?.districts?.[dc];

      if (tm) {
        sentSum += tm.sent;
        totalSum += tm.total;
        const info = getLeadInfo(tm);
        if (info.party) {
          partiesPresent.add(info.party);
          if (!ccFilter || cc === ccFilter) {
            summaryCounts.set(info.party, (summaryCounts.get(info.party) || 0) + 1);
          }
        }
        if (ccFilter && cc !== ccFilter) continue;
        if (dcFilter && dc !== dcFilter) continue;
        if (pFilter === '__UNCOUNTED__' && info.status !== 'uncounted') continue;
        if (pFilter && pFilter !== '__UNCOUNTED__' && info.party !== pFilter) continue;
        const haystack = [cname, tp.TOWNNAME, ...(tm.cands || []).map(x => `${x.name} ${x.party}`)].join(' ').replaceAll('台', '臺');
        if (q && !haystack.includes(q)) continue;
        built.push({
          key: `tm:${tc}`,
          kind: 'townMayor',
          tc,
          title: `${cname} ${tp.TOWNNAME}`,
          meta: `${tm.title.includes('原住民') ? '山地原住民區長' : '鄉鎮市長'} · ${tm.sent}/${tm.total} 所`,
          status: info.status,
          party: info.party,
          lead: info.lead,
          onClick: () => openDetailTownMayor(tc, true)
        });
      } else {
        if (ccFilter && cc !== ccFilter) continue;
        if (dcFilter && dc !== dcFilter) continue;
        const info = state.fillNonElectingWithMayor && mayorDist ? getLeadInfo(mayorDist) : { status: 'nonelect', party: '', lead: null };
        if (state.fillNonElectingWithMayor && info.party) partiesPresent.add(info.party);
        if (pFilter === '__UNCOUNTED__' && info.status !== 'uncounted') continue;
        if (pFilter && pFilter !== '__UNCOUNTED__' && info.party !== pFilter) continue;
        const haystack = [cname, tp.TOWNNAME, '非民選區長'].join(' ').replaceAll('台', '臺');
        if (q && !haystack.includes(q)) continue;
        built.push({
          key: `tm:${tc}`,
          kind: 'townMayor',
          tc,
          title: `${cname} ${tp.TOWNNAME}`,
          meta: '直轄市/省轄市區（非民選區長）',
          status: info.status,
          party: info.party,
          lead: state.fillNonElectingWithMayor ? info.lead : null,
          customSubRight: state.fillNonElectingWithMayor && info.lead ? `市長分區 ${info.lead.pct}%` : '非民選區',
          onClick: () => openDetailTownMayor(tc, true)
        });
      }
    }
    renderSummaryStrip(sentSum, totalSum, summaryCounts, '領先鄉鎮區');
    populatePartyFilter(partiesPresent);
    updateLegend(partiesPresent, { showNonElect: !state.fillNonElectingWithMayor });
    renderTier2TownMayorMap(gen);
  } else if (state.tier === 'tier2' && state.race === 'townRep') {
    for (const [tc, areas] of Object.entries(summary.townRep)) {
      const cc = tc.slice(0, 5);
      const dc = tc.slice(5, 8);
      const cname = countyNameByCode.get(cc) || '';
      const tname = townNameByCode.get(tc) || '';
      const agg = getMultiAreaSeatSummary(areas);
      sentSum += agg.sentSum;
      totalSum += agg.totalSum;
      for (const [p, cnt] of agg.sortedParties) {
        partiesPresent.add(p);
        if (!ccFilter || cc === ccFilter) {
          summaryCounts.set(p, (summaryCounts.get(p) || 0) + cnt);
        }
      }
      if (ccFilter && cc !== ccFilter) continue;
      if (dcFilter && dc !== dcFilter) continue;
      if (pFilter === '__UNCOUNTED__' && agg.status !== 'uncounted') continue;
      if (pFilter && pFilter !== '__UNCOUNTED__' && agg.leadParty !== pFilter) continue;
      const haystack = [cname, tname, ...areas.flatMap(a => [a.areaName, ...a.cands.map(c => c.name)])].join(' ').replaceAll('台', '臺');
      if (q && !haystack.includes(q)) continue;
      const seatStr = agg.sortedParties.slice(0, 3).map(([p, n]) => `${partyShort(p)} ${n}`).join(' · ');
      built.push({
        key: `tr:${tc}`,
        kind: 'townRep',
        tc,
        title: `${cname} ${tname}`,
        meta: `共 ${areas.length} 個代表選區 · 應選 ${agg.seatsTotal} 席 · ${agg.sentSum}/${agg.totalSum} 所`,
        status: agg.status,
        party: agg.leadParty,
        lead: agg.leadParty ? { name: seatStr || '開票中', party: agg.leadParty, votes: agg.leadSeats, pct: Math.round(agg.pct) } : null,
        customSubRight: agg.leadParty ? `領先 ${agg.leadSeats} 席` : '',
        onClick: () => openDetailTownRep(tc, true)
      });
    }
    renderSummaryStrip(sentSum, totalSum, summaryCounts, '領先席次');
    populatePartyFilter(partiesPresent);
    updateLegend(partiesPresent, { showNonElect: true });
    await renderTier2TownRepMap(gen);
  } else if (state.tier === 'tier3') {
    await ensureTier3Overview();
    if (gen !== renderGeneration) return;

    const parties = tvOverview.parties || [];
    for (const [vc, arr] of Object.entries(tvOverview.items)) {
      const cc = vc.slice(0, 5);
      const dc = vc.slice(5, 8);
      const [pIdx, sent, total, leadVotes, leadPct, leadName] = arr;
      const pName = pIdx >= 0 ? normParty(parties[pIdx]) : '';
      if (pName) partiesPresent.add(pName);

      if (ccFilter && cc !== ccFilter) continue;
      if (dcFilter && dc !== dcFilter) continue;

      sentSum += sent;
      totalSum += total;
      if (pName) summaryCounts.set(pName, (summaryCounts.get(pName) || 0) + 1);

      const status = sent === 0 && leadVotes === 0 ? 'uncounted' : (total > 0 && sent >= total ? 'done' : 'live');
      if (pFilter === '__UNCOUNTED__' && status !== 'uncounted') continue;
      if (pFilter && pFilter !== '__UNCOUNTED__' && pName !== pFilter) continue;

      const cname = countyNameByCode.get(cc) || '';
      const tname = townNameByCode.get(cc + dc) || '';
      if (q) {
        const hay = `${cname} ${tname} ${vc} ${leadName}`.replaceAll('台', '臺');
        if (!hay.includes(q)) continue;
      }

      built.push({
        key: `tv:${vc}`,
        kind: 'village',
        vc,
        cc,
        dl: vc.slice(5),
        title: `${cname} ${tname} (${vc.slice(8)})`,
        meta: `村里代碼 ${vc.slice(8)} · ${sent}/${total} 所`,
        status,
        party: pName,
        lead: pName ? { name: leadName, party: pName, votes: leadVotes, pct: leadPct } : null,
        onClick: () => openDetailVillage(cc, vc.slice(5), true)
      });
    }

    // If a county is selected, enrich village titles from res:tv:{cc}
    if (ccFilter) {
      const vRes = await getCountyVillagesRes(ccFilter);
      if (gen !== renderGeneration) return;
      for (const item of built) {
        const vd = vRes.villages[item.dl];
        if (vd) {
          item.title = `${countyNameByCode.get(ccFilter)} ${vd.distName} ${vd.name}`;
          item.meta = `村里長 · ${vd.sent}/${vd.total} 所`;
        }
      }
      // Also re-filter if search query matched village name
      if (q) {
        const filteredBuilt = [];
        for (const vc of Object.keys(vRes.villages)) {
          const vd = vRes.villages[vc];
          const fullVc = ccFilter + vc;
          const info = getLeadInfo(vd);
          if (dcFilter && vd.deptCode !== dcFilter) continue;
          if (pFilter === '__UNCOUNTED__' && info.status !== 'uncounted') continue;
          if (pFilter && pFilter !== '__UNCOUNTED__' && info.party !== pFilter) continue;
          const hay = [countyNameByCode.get(ccFilter), vd.distName, vd.name, ...(vd.cands || []).map(c => `${c.name} ${c.party}`)].join(' ').replaceAll('台', '臺');
          if (!hay.includes(q)) continue;
          filteredBuilt.push({
            key: `tv:${fullVc}`,
            kind: 'village',
            vc: fullVc,
            cc: ccFilter,
            dl: vc,
            title: `${countyNameByCode.get(ccFilter)} ${vd.distName} ${vd.name}`,
            meta: `村里長 · ${vd.sent}/${vd.total} 所`,
            status: info.status,
            party: info.party,
            lead: info.lead,
            onClick: () => openDetailVillage(ccFilter, vc, true)
          });
        }
        built.length = 0;
        built.push(...filteredBuilt);
      }
    }

    renderSummaryStrip(sentSum, totalSum, summaryCounts, '領先村里');
    populatePartyFilter(partiesPresent);
    updateLegend(partiesPresent, {});
    await renderTier3Map(gen, true);
  }

  if (gen !== renderGeneration) return;
  listItems = built;
  $('#count').textContent = `${listItems.length.toLocaleString()} 筆結果`;
  $('#results').replaceChildren();
  shownCount = 0;
  renderMore();
  if (!listItems.length) {
    $('#results').innerHTML = '<p class="empty">找不到符合的選區或結果，請調整搜尋字詞或篩選條件。</p>';
  }
}

function renderMore() {
  const end = Math.min(shownCount + 60, listItems.length);
  const frag = document.createDocumentFragment();
  for (const item of listItems.slice(shownCount, end)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'result' + (item.key === state.activeKey ? ' active' : '');
    b.dataset.key = item.key;
    if (item.party && item.status !== 'uncounted' && item.status !== 'nonelect') {
      b.style.borderLeftColor = partyColor(item.party);
    }

    let badgeCls = 'status-live', badgeText = '開票中';
    if (item.status === 'done') { badgeCls = 'status-done'; badgeText = '已開完'; }
    else if (item.status === 'uncounted') { badgeCls = 'status-wait'; badgeText = '尚未開出'; }
    else if (item.status === 'nonelect') { badgeCls = 'status-nonelect'; badgeText = '非民選區'; }

    const leadHtml = item.lead
      ? `
        <div class="result-lead-row">
          <span class="result-lead-name">
            <span class="party-dot" style="background:${partyColor(item.party || item.lead.party)}"></span>
            <span>${formatTxt(item.lead.name)}</span>
            <span style="font-weight:400;color:var(--ink-2);font-size:11.5px">${esc(partyShort(item.party || item.lead.party))}</span>
          </span>
          <span class="result-lead-votes">${esc(item.customSubRight || `${fmtNum(item.lead.votes)} 票 (${item.lead.pct}%)`)}</span>
        </div>
      `
      : `<p>${esc(item.status === 'nonelect' ? '該區未設民選區長' : '尚無投票所回報票數')}</p>`;

    const shareBarHtml = item.sharePct > 0
      ? `<div class="dist-share-bar"><div class="dist-share-fill" style="width:${Math.min(100, Math.max(2, item.sharePct * 2.5)).toFixed(1)}%;background:${partyColor(item.party || item.lead?.party)}"></div></div>`
      : '';

    b.innerHTML = `
      <div class="result-top">
        <span class="result-meta">${esc(item.meta)}</span>
        <span class="pill ${badgeCls}">${badgeText}</span>
      </div>
      <strong>${formatTxt(item.title)}</strong>
      ${leadHtml}
      ${shareBarHtml}
    `;
    b.onclick = item.onClick;
    frag.appendChild(b);
  }
  $('#results').appendChild(frag);
  shownCount = end;
  $('#more').hidden = shownCount >= listItems.length;
}

// ---------- Choropleth Map Renderers ----------
function renderTier1MayorMap(gen) {
  if (gen !== undefined && gen !== renderGeneration) return;
  choroplethLayer.clearLayers();
  districtLabelLayer?.clearLayers();

  if (state.mayorGranularity === 'county') {
    L.geoJSON(geoCounties, {
      renderer: choroplethRenderer,
      style: f => {
        const cc = f.properties.COUNTYCODE;
        const m = summary.mayor[cc];
        const info = getLeadInfo(m);
        if (state.countyCode && cc !== state.countyCode) {
          return { fillColor: '#e2e8f0', fillOpacity: 0.15, color: '#94a3b8', weight: 0.7 };
        }
        if (state.partyFilter === '__UNCOUNTED__' && info.status !== 'uncounted') {
          return { fillColor: '#e2e8f0', fillOpacity: 0.15, color: '#94a3b8', weight: 0.7 };
        }
        if (state.partyFilter && state.partyFilter !== '__UNCOUNTED__' && info.party !== state.partyFilter) {
          return { fillColor: '#e2e8f0', fillOpacity: 0.15, color: '#94a3b8', weight: 0.7 };
        }
        return polyStyle(info.party, info.lead?.pct || 45, info.status, state.activeKey === `tc:${cc}`);
      },
      onEachFeature: (f, layer) => {
        const cc = f.properties.COUNTYCODE;
        const m = summary.mayor[cc];
        const info = getLeadInfo(m);
        const leadText = info.status === 'uncounted'
          ? '尚未開出'
          : `${info.lead.name} (${partyShort(info.party)}) · ${fmtNum(info.lead.votes)} 票 (${info.lead.pct}%)`;
        layer.bindTooltip(
          `<strong>${esc(f.properties.COUNTYNAME)}</strong><br>${esc(leadText)}<br><small>進度：${m?.sent ?? 0}/${m?.total ?? 0} 所 · 點擊細分各鄉鎮區</small>`,
          { sticky: true, direction: 'top' }
        );
        layer.on('click', () => selectMayorCountyWithDrilldown(cc));
      }
    }).addTo(choroplethLayer);
  } else {
    const features = state.countyCode
      ? geoTowns.features.filter(f => f.properties.COUNTYCODE === state.countyCode)
      : geoTowns.features;
    L.geoJSON({ type: 'FeatureCollection', features }, {
      renderer: choroplethRenderer,
      style: f => {
        const tc = f.properties.TOWNCODE;
        const cc = f.properties.COUNTYCODE;
        const dc = tc.slice(5, 8);
        const dObj = summary.mayor[cc]?.districts?.[dc];
        const info = getLeadInfo(dObj);
        if (state.deptCode && dc !== state.deptCode) {
          return { fillColor: '#e2e8f0', fillOpacity: 0.15, color: '#94a3b8', weight: 0.7 };
        }
        if (state.partyFilter === '__UNCOUNTED__' && info.status !== 'uncounted') {
          return { fillColor: '#e2e8f0', fillOpacity: 0.15, color: '#94a3b8', weight: 0.7 };
        }
        if (state.partyFilter && state.partyFilter !== '__UNCOUNTED__' && info.party !== state.partyFilter) {
          return { fillColor: '#e2e8f0', fillOpacity: 0.15, color: '#94a3b8', weight: 0.7 };
        }
        return polyStyle(info.party, info.lead?.pct || 45, info.status, state.activeKey === `tcd:${tc}`);
      },
      onEachFeature: (f, layer) => {
        const tc = f.properties.TOWNCODE;
        const cc = f.properties.COUNTYCODE;
        const dc = tc.slice(5, 8);
        const dObj = summary.mayor[cc]?.districts?.[dc];
        const info = getLeadInfo(dObj);
        const countyTotal = getCountyMayorTotalVotes(cc);
        const distTotal = sumVotes(dObj?.cands);
        const shareStr = countyTotal > 0 ? `${((distTotal / countyTotal) * 100).toFixed(1)}%` : '—';
        const leadText = info.status === 'uncounted'
          ? '尚未開出'
          : `${info.lead.name} (${partyShort(info.party)}) · ${fmtNum(info.lead.votes)} 票 (${info.lead.pct}%)`;
        const runnerText = info.runnerUp && info.status !== 'uncounted'
          ? `<br><small>次高：${esc(info.runnerUp.name)} (${esc(partyShort(info.runnerUp.party))}) ${fmtNum(info.runnerUp.votes)} 票 (${info.runnerUp.pct}%)</small>`
          : '';
        layer.bindTooltip(
          `<strong>${esc(countyNameByCode.get(cc) || f.properties.COUNTYNAME)} ${esc(f.properties.TOWNNAME)}</strong><br>` +
          `本區總票：${fmtNum(distTotal)} 票（佔全縣市 ${shareStr}）<br>` +
          `${esc(leadText)}${runnerText}<br>` +
          `<small>進度：${dObj?.sent ?? 0}/${dObj?.total ?? 0} 所</small>`,
          { sticky: true, direction: 'top' }
        );
        layer.on('click', () => openDetailMayorDistrict(cc, dc, false));

        if (state.countyCode && state.showDistrictLabels) {
          const pt = getFeatureLabelPoint(f);
          if (pt) {
            const borderCol = info.status === 'uncounted' ? '#64748B' : partyColor(info.party);
            const subTxt = info.status === 'uncounted'
              ? '尚未開出'
              : `${fmtCompactVotes(distTotal)} · ${shareStr}`;
            const mkr = L.marker(pt, {
              pane: 'labelPane',
              interactive: false,
              icon: L.divIcon({
                className: 'dist-map-label-wrap',
                iconSize: [0, 0],
                html: `<div class="dist-map-label" style="border-left-color:${borderCol}"><strong>${esc(f.properties.TOWNNAME)}</strong><span>${esc(subTxt)}</span></div>`
              })
            });
            mkr._distTotal = distTotal;
            mkr.addTo(districtLabelLayer);
          }
        }
      }
    }).addTo(choroplethLayer);
    updateDistrictLabelCollisions();
  }
  enforceCanvasDrawOrder();
}

async function renderTier1CouncilorMap(gen) {
  choroplethLayer.clearLayers();
  if (state.councilorGranularity === 'county' && !state.countyCode) {
    L.geoJSON(geoCounties, {
      renderer: choroplethRenderer,
      style: f => {
        const cc = f.properties.COUNTYCODE;
        const agg = getMultiAreaSeatSummary(summary.councilor[cc] || []);
        if (state.partyFilter === '__UNCOUNTED__' && agg.status !== 'uncounted') {
          return { fillColor: '#e2e8f0', fillOpacity: 0.15, color: '#94a3b8', weight: 0.7 };
        }
        if (state.partyFilter && state.partyFilter !== '__UNCOUNTED__' && agg.leadParty !== pFilterValue()) {
          return { fillColor: '#e2e8f0', fillOpacity: 0.15, color: '#94a3b8', weight: 0.7 };
        }
        return polyStyle(agg.leadParty, agg.pct, agg.status, state.activeKey === `ccov:${cc}`);
      },
      onEachFeature: (f, layer) => {
        const cc = f.properties.COUNTYCODE;
        const agg = getMultiAreaSeatSummary(summary.councilor[cc] || []);
        const seatStr = agg.sortedParties.slice(0, 4).map(([p, n]) => `${partyShort(p)} ${n}`).join(' · ') || '尚未開出';
        layer.bindTooltip(
          `<strong>${esc(f.properties.COUNTYNAME)}議會 (應選 ${agg.seatsTotal} 席)</strong><br>${esc(seatStr)}<br><small>點擊進入該縣市議員選區分佈</small>`,
          { sticky: true, direction: 'top' }
        );
        layer.on('click', () => {
          setCountySelection(cc);
          state.councilorGranularity = 'district';
          renderSubraceControls();
          refreshAll();
          openDetailCouncilorCounty(cc);
        });
      }
    }).addTo(choroplethLayer);
    enforceCanvasDrawOrder();
    return;
  }

  // District granularity: if single county selected, check if any town is split across T1 areas (via cdata.T)
  if (state.countyCode) {
    const cc = state.countyCode;
    const [cdata, vGeo] = await Promise.all([getCountyCandidates(cc), getCountyVillagesGeo(cc)]);
    if (gen !== renderGeneration) return;
    const areas = summary.councilor[cc] || [];
    const t1Areas = areas.filter(a => a.prefix === 'T1');
    const candsT1 = (cdata?.T || []).filter(t => !t.voterType || t.voterType === '01');

    // Map villCode -> councilor area
    const areaByCode = new Map(t1Areas.map(a => [a.y, a]));
    const areaByVill = new Map();
    const areaByDept = new Map();
    for (const ct of candsT1) {
      const ar = areaByCode.get(ct.areaCode);
      if (!ar) continue;
      for (const dc of ct.depts || []) {
        if (!areaByDept.has(dc)) areaByDept.set(dc, ar);
      }
      for (const dl of ct.lis || []) {
        areaByVill.set(cc + dl, ar);
      }
    }

    if (areaByVill.size > 0) {
      L.geoJSON(vGeo, {
        renderer: choroplethRenderer,
        style: f => {
          const vc = f.properties.VILLCODE;
          const dc = (f.properties.TOWNCODE || '').slice(5, 8);
          const ar = areaByVill.get(vc) || areaByDept.get(dc);
          if (!ar) return polyStyle('', 0, 'nonelect', false);
          const agg = getMultiAreaSeatSummary([ar]);
          const isSel = state.activeKey === `ca:${cc}:${ar.prefix}:${ar.y}`;
          return polyStyle(agg.leadParty, agg.pct, agg.status, isSel);
        },
        onEachFeature: (f, layer) => {
          const vc = f.properties.VILLCODE;
          const dc = (f.properties.TOWNCODE || '').slice(5, 8);
          const ar = areaByVill.get(vc) || areaByDept.get(dc);
          if (!ar) return;
          const agg = getMultiAreaSeatSummary([ar]);
          const seatStr = agg.sortedParties.slice(0, 3).map(([p, n]) => `${partyShort(p)} ${n}`).join(' · ') || '尚未開出';
          layer.bindTooltip(
            `<strong>${esc(ar.areaName)}</strong> (${esc(f.properties.TOWNNAME)} ${esc(f.properties.VILLNAME)})<br>應選 ${ar.seats} 席 · ${esc(seatStr)}`,
            { sticky: true, direction: 'top' }
          );
          layer.on('click', () => openDetailCouncilorArea(cc, ar, false));
        }
      }).addTo(choroplethLayer);
      enforceCanvasDrawOrder();
      return;
    }
  }

  // Fallback / All-Taiwan towns mapped to T1 areas
  const features = state.countyCode
    ? geoTowns.features.filter(f => f.properties.COUNTYCODE === state.countyCode)
    : geoTowns.features;
  L.geoJSON({ type: 'FeatureCollection', features }, {
    renderer: choroplethRenderer,
    style: f => {
      const cc = f.properties.COUNTYCODE;
      const dc = f.properties.TOWNCODE.slice(5, 8);
      const matched = (summary.councilor[cc] || []).filter(a => a.prefix === 'T1' && a.depts?.includes(dc));
      const agg = getMultiAreaSeatSummary(matched);
      return polyStyle(agg.leadParty, agg.pct, agg.status, false);
    },
    onEachFeature: (f, layer) => {
      const cc = f.properties.COUNTYCODE;
      const dc = f.properties.TOWNCODE.slice(5, 8);
      const matched = (summary.councilor[cc] || []).filter(a => a.prefix === 'T1' && a.depts?.includes(dc));
      const agg = getMultiAreaSeatSummary(matched);
      const names = matched.map(a => a.areaName).join('、') || '議員選區';
      const seatStr = agg.sortedParties.slice(0, 3).map(([p, n]) => `${partyShort(p)} ${n}`).join(' · ') || '尚未開出';
      layer.bindTooltip(
        `<strong>${esc(countyNameByCode.get(cc))} ${esc(f.properties.TOWNNAME)}</strong><br>${esc(names)} · ${esc(seatStr)}`,
        { sticky: true, direction: 'top' }
      );
      layer.on('click', () => {
        if (matched.length === 1) openDetailCouncilorArea(cc, matched[0], false);
        else openDetailCouncilorCounty(cc);
      });
    }
  }).addTo(choroplethLayer);
  enforceCanvasDrawOrder();
}

function pFilterValue() {
  return state.partyFilter;
}

function renderTier2TownMayorMap(gen) {
  if (gen !== undefined && gen !== renderGeneration) return;
  choroplethLayer.clearLayers();
  const features = state.countyCode
    ? geoTowns.features.filter(f => f.properties.COUNTYCODE === state.countyCode)
    : geoTowns.features;

  L.geoJSON({ type: 'FeatureCollection', features }, {
    renderer: choroplethRenderer,
    style: f => {
      const tc = f.properties.TOWNCODE;
      const cc = f.properties.COUNTYCODE;
      const dc = tc.slice(5, 8);
      const tm = summary.townMayor[tc];
      const mayorDist = summary.mayor[cc]?.districts?.[dc];
      let info = { status: 'nonelect', party: '', lead: null };
      if (tm) info = getLeadInfo(tm);
      else if (state.fillNonElectingWithMayor && mayorDist) info = getLeadInfo(mayorDist);

      if (state.deptCode && dc !== state.deptCode) {
        return { fillColor: '#e2e8f0', fillOpacity: 0.14, color: '#94a3b8', weight: 0.6 };
      }
      if (state.partyFilter === '__UNCOUNTED__' && info.status !== 'uncounted') {
        return { fillColor: '#e2e8f0', fillOpacity: 0.14, color: '#94a3b8', weight: 0.6 };
      }
      if (state.partyFilter && state.partyFilter !== '__UNCOUNTED__' && info.party !== state.partyFilter) {
        return { fillColor: '#e2e8f0', fillOpacity: 0.14, color: '#94a3b8', weight: 0.6 };
      }
      const st = polyStyle(info.party, info.lead?.pct || 45, info.status, state.activeKey === `tm:${tc}`);
      if (!tm && state.fillNonElectingWithMayor && info.status !== 'nonelect') {
        st.dashArray = '2 3';
      }
      return st;
    },
    onEachFeature: (f, layer) => {
      const tc = f.properties.TOWNCODE;
      const cc = f.properties.COUNTYCODE;
      const dc = tc.slice(5, 8);
      const tm = summary.townMayor[tc];
      const mayorDist = summary.mayor[cc]?.districts?.[dc];
      let desc = '非民選區長（直轄市/省轄市區）';
      if (tm) {
        const info = getLeadInfo(tm);
        desc = info.status === 'uncounted'
          ? `尚未開出 (0/${tm.total} 所)`
          : `${info.lead.name} (${partyShort(info.party)}) · ${fmtNum(info.lead.votes)} 票 (${info.lead.pct}%)<br><small>進度：${tm.sent}/${tm.total} 所</small>`;
      } else if (state.fillNonElectingWithMayor && mayorDist) {
        const info = getLeadInfo(mayorDist);
        desc = info.status === 'uncounted'
          ? '非民選區（縣市長尚未開出）'
          : `縣市長分區：${info.lead.name} (${partyShort(info.party)}) ${info.lead.pct}%`;
      }
      layer.bindTooltip(
        `<strong>${esc(countyNameByCode.get(cc) || f.properties.COUNTYNAME)} ${esc(f.properties.TOWNNAME)}</strong><br>${desc}`,
        { sticky: true, direction: 'top' }
      );
      layer.on('click', () => openDetailTownMayor(tc, false));
    }
  }).addTo(choroplethLayer);
  enforceCanvasDrawOrder();
}

async function renderTier2TownRepMap(gen) {
  choroplethLayer.clearLayers();
  const features = state.countyCode
    ? geoTowns.features.filter(f => f.properties.COUNTYCODE === state.countyCode)
    : geoTowns.features;

  L.geoJSON({ type: 'FeatureCollection', features }, {
    renderer: choroplethRenderer,
    style: f => {
      const tc = f.properties.TOWNCODE;
      const dc = tc.slice(5, 8);
      const areas = summary.townRep[tc];
      if (!areas) return polyStyle('', 0, 'nonelect', false);
      const agg = getMultiAreaSeatSummary(areas);
      if (state.deptCode && dc !== state.deptCode) {
        return { fillColor: '#e2e8f0', fillOpacity: 0.16, color: '#94a3b8', weight: 0.6 };
      }
      if (state.partyFilter === '__UNCOUNTED__' && agg.status !== 'uncounted') {
        return { fillColor: '#e2e8f0', fillOpacity: 0.16, color: '#94a3b8', weight: 0.6 };
      }
      if (state.partyFilter && state.partyFilter !== '__UNCOUNTED__' && agg.leadParty !== state.partyFilter) {
        return { fillColor: '#e2e8f0', fillOpacity: 0.16, color: '#94a3b8', weight: 0.6 };
      }
      return polyStyle(agg.leadParty, agg.pct, agg.status, state.activeKey === `tr:${tc}`);
    },
    onEachFeature: (f, layer) => {
      const tc = f.properties.TOWNCODE;
      const cc = f.properties.COUNTYCODE;
      const areas = summary.townRep[tc];
      let desc = '未設鄉鎮市民代表（直轄市/省轄市區）';
      if (areas) {
        const agg = getMultiAreaSeatSummary(areas);
        const seatStr = agg.sortedParties.slice(0, 3).map(([p, n]) => `${partyShort(p)} ${n}`).join(' · ') || '尚未開出';
        desc = `應選 ${agg.seatsTotal} 席 · ${seatStr}<br><small>進度：${agg.sentSum}/${agg.totalSum} 所</small>`;
      }
      layer.bindTooltip(
        `<strong>${esc(countyNameByCode.get(cc) || f.properties.COUNTYNAME)} ${esc(f.properties.TOWNNAME)}</strong><br>${desc}`,
        { sticky: true, direction: 'top' }
      );
      layer.on('click', () => openDetailTownRep(tc, false));
    }
  }).addTo(choroplethLayer);

  // If a specific electing township is selected, also overlay its villages colored by rep district
  if (state.countyCode && state.deptCode) {
    const tc = state.countyCode + state.deptCode;
    if (summary.townRep[tc]) {
      await overlayTownRepVillages(state.countyCode, state.deptCode, gen);
    }
  }
  enforceCanvasDrawOrder();
}

async function overlayTownRepVillages(cc, dc, gen) {
  const [vGeo, cdata] = await Promise.all([getCountyVillagesGeo(cc), getCountyCandidates(cc)]);
  if (gen !== renderGeneration) return;
  villageOverlayLayer.clearLayers();

  const tc = cc + dc;
  const repAreas = summary.townRep[tc] || [];
  const repByY = new Map(repAreas.map(a => [a.y, a]));
  const candAreas = (cdata?.R?.[dc] || cdata?.R3?.[dc] || []);
  const areaByLi = new Map();
  for (const ca of candAreas) {
    const resAr = repByY.get(ca.areaCode);
    if (!resAr) continue;
    for (const lc of ca.lis || []) areaByLi.set(lc, resAr);
  }
  const townFeatures = vGeo.features.filter(f => f.properties.TOWNCODE === tc);
  if (!townFeatures.length || !areaByLi.size) return;

  L.geoJSON({ type: 'FeatureCollection', features: townFeatures }, {
    renderer: choroplethRenderer,
    style: f => {
      const lc = (f.properties.VILLCODE || '').slice(8, 11);
      const ar = areaByLi.get(lc);
      if (!ar) return polyStyle('', 0, 'uncounted', false);
      const agg = getMultiAreaSeatSummary([ar]);
      return polyStyle(agg.leadParty, agg.pct, agg.status, false);
    },
    onEachFeature: (f, layer) => {
      const lc = (f.properties.VILLCODE || '').slice(8, 11);
      const ar = areaByLi.get(lc);
      const agg = ar ? getMultiAreaSeatSummary([ar]) : null;
      const seatStr = agg ? (agg.sortedParties.slice(0, 3).map(([p, n]) => `${partyShort(p)} ${n}`).join(' · ') || '尚未開出') : '—';
      layer.bindTooltip(
        `<strong>${esc(f.properties.TOWNNAME)} ${esc(f.properties.VILLNAME)}</strong><br>${esc(ar?.areaName || '代表選區')} · ${esc(seatStr)}`,
        { sticky: true, direction: 'top' }
      );
      layer.on('click', () => openDetailTownRep(tc, false));
    }
  }).addTo(villageOverlayLayer);
  enforceCanvasDrawOrder();
}

async function renderTier3Map(gen, force = false) {
  if (gen === undefined) gen = renderGeneration;
  await ensureTier3Overview();
  if (gen !== renderGeneration || state.tier !== 'tier3') return;

  const zoom = map ? map.getZoom() : 7;
  const usePolygons = Boolean(state.countyCode) || zoom >= 11;

  if (!usePolygons) {
    const dotsKey = `dots|${state.partyFilter}|${zoom >= 9 ? 'z9' : 'z7'}|${summary?.meta?.dataHash || ''}`;
    if (!force && dotsKey === lastTier3Key) return;
    lastTier3Key = dotsKey;

    choroplethLayer.clearLayers();
    villageOverlayLayer.clearLayers();
    villageDotsLayer.clearLayers();

    const parties = tvOverview.parties || [];
    const r = zoom >= 9 ? 4.2 : 2.6;
    for (const [vc, arr] of Object.entries(tvOverview.items)) {
      const coord = vCentroids[vc];
      if (!coord) continue;
      const [pIdx, sent, , leadVotes] = arr;
      const pName = pIdx >= 0 ? normParty(parties[pIdx]) : '';
      const isUncounted = sent === 0 && leadVotes === 0;
      if (state.partyFilter === '__UNCOUNTED__' && !isUncounted) continue;
      if (state.partyFilter && state.partyFilter !== '__UNCOUNTED__' && pName !== state.partyFilter) continue;

      const cm = L.circleMarker(coord, {
        renderer: markerRenderer,
        radius: r,
        color: isUncounted ? '#64748B' : '#FFFFFF',
        weight: 0.6,
        fillColor: isUncounted ? '#CBD5E1' : partyColor(pName),
        fillOpacity: isUncounted ? 0.55 : 0.88
      });
      cm.on('click', () => openDetailVillage(vc.slice(0, 5), vc.slice(5), false));
      cm.addTo(villageDotsLayer);
    }
    enforceCanvasDrawOrder();
    return;
  }

  // Polygon mode for selected county or zoomed-in visible counties
  let targetCounties = [];
  if (state.countyCode) {
    targetCounties = [state.countyCode];
  } else {
    const viewBounds = map.getBounds().pad(0.25);
    for (const [cc, bb] of countyBboxes.entries()) {
      if (viewBounds.intersects(bb)) targetCounties.push(cc);
    }
    if (targetCounties.length > 6) targetCounties = targetCounties.slice(0, 6);
  }

  const polyKey = `poly|${state.countyCode}|${state.deptCode}|${state.partyFilter}|${targetCounties.join(',')}|${summary?.meta?.dataHash || ''}`;
  if (!force && polyKey === lastTier3Key) return;

  const loaded = await Promise.all(
    targetCounties.map(cc => Promise.all([getCountyVillagesGeo(cc), getCountyVillagesRes(cc)]).then(([g, r]) => ({ cc, g, r })))
  );
  if (gen !== renderGeneration || state.tier !== 'tier3') return;
  lastTier3Key = polyKey;

  choroplethLayer.clearLayers();
  villageDotsLayer.clearLayers();

  for (const { cc, g, r } of loaded) {
    const vMap = r.villages || {};
    const renderedCodes = new Set();

    const features = state.deptCode
      ? g.features.filter(f => (f.properties.TOWNCODE || '').slice(5, 8) === state.deptCode)
      : g.features;

    L.geoJSON({ type: 'FeatureCollection', features }, {
      renderer: choroplethRenderer,
      style: f => {
        const vc = f.properties.VILLCODE;
        const dl = vc.slice(5);
        renderedCodes.add(dl);
        const vd = vMap[dl];
        const info = getLeadInfo(vd);
        if (state.partyFilter === '__UNCOUNTED__' && info.status !== 'uncounted') {
          return { fillColor: '#e2e8f0', fillOpacity: 0.14, color: '#94a3b8', weight: 0.5 };
        }
        if (state.partyFilter && state.partyFilter !== '__UNCOUNTED__' && info.party !== state.partyFilter) {
          return { fillColor: '#e2e8f0', fillOpacity: 0.14, color: '#94a3b8', weight: 0.5 };
        }
        return polyStyle(info.party, info.lead?.pct || 50, info.status, state.activeKey === `tv:${vc}`);
      },
      onEachFeature: (f, layer) => {
        const vc = f.properties.VILLCODE;
        const dl = vc.slice(5);
        const vd = vMap[dl];
        const info = getLeadInfo(vd);
        const leadText = info.status === 'uncounted'
          ? '尚未開出'
          : `${info.lead.name} (${partyShort(info.party)}) · ${fmtNum(info.lead.votes)} 票 (${info.lead.pct}%)`;
        layer.bindTooltip(
          `<strong>${esc(f.properties.COUNTYNAME)} ${esc(f.properties.TOWNNAME)} ${esc(f.properties.VILLNAME)}</strong><br>${esc(leadText)}<br><small>進度：${vd?.sent ?? 0}/${vd?.total ?? 0} 所</small>`,
          { sticky: true, direction: 'top' }
        );
        layer.on('click', () => openDetailVillage(cc, dl, false, f.properties));
      }
    }).addTo(choroplethLayer);

    // Fallback dots for any newly-split 2026 villages missing from 2021 taiwan-atlas
    for (const [dl, vd] of Object.entries(vMap)) {
      if (renderedCodes.has(dl)) continue;
      if (state.deptCode && vd.deptCode !== state.deptCode) continue;
      const vc = cc + dl;
      const coord = vCentroids[vc];
      if (!coord) continue;
      const info = getLeadInfo(vd);
      if (state.partyFilter === '__UNCOUNTED__' && info.status !== 'uncounted') continue;
      if (state.partyFilter && state.partyFilter !== '__UNCOUNTED__' && info.party !== state.partyFilter) continue;
      const cm = L.circleMarker(coord, {
        renderer: markerRenderer,
        radius: 6,
        color: '#FFFFFF',
        weight: 1.5,
        fillColor: info.status === 'uncounted' ? '#CBD5E1' : partyColor(info.party),
        fillOpacity: 0.92
      });
      cm.bindTooltip(
        `<strong>${esc(countyNameByCode.get(cc))} ${esc(vd.distName)} ${esc(vd.name)}</strong> (新設村里點位)<br>${info.status === 'uncounted' ? '尚未開出' : `${esc(info.lead.name)} (${esc(partyShort(info.party))}) ${info.lead.pct}%`}`,
        { direction: 'top' }
      );
      cm.on('click', () => openDetailVillage(cc, dl, false));
      cm.addTo(villageDotsLayer);
    }
  }
  enforceCanvasDrawOrder();
}

// ---------- Detail Drawer Renderers ----------
function renderVoteBarsHtml(cands, seats, sent, contribByNo = null) {
  const ranked = sortCands(cands);
  const tv = sumVotes(ranked);
  const maxVotes = Math.max(1, ranked[0]?.votes || 1);
  const hasAny = sent > 0 || tv > 0;
  const hasElected = ranked.some(c => c.elected);

  return ranked.map((c, idx) => {
    const p = normParty(c.party);
    const col = partyColor(p);
    const barW = hasAny ? Math.max(2, Math.round((c.votes / maxVotes) * 100)) : 0;
    const isTop = hasAny && (hasElected ? Boolean(c.elected) : idx < seats);
    const badge = c.elected
      ? '<span class="elected-badge">當選</span>'
      : (!hasElected && isTop ? `<span class="leading-badge">${seats === 1 ? '領先' : '領先入榜'}</span>` : '');
    const contribPct = contribByNo?.get(c.no);
    const contribHtml = contribPct !== undefined && hasAny
      ? `<div class="cand-contrib">貢獻該候選人全縣市 ${contribPct.toFixed(1)}%</div>`
      : '';
    return `
      <div class="vote-row ${isTop ? 'is-leading' : ''}">
        <div class="vote-row-top">
          <div class="vote-cand-left">
            <span class="cand-no">${esc(c.no)}</span>
            <span class="cand-name">${formatTxt(c.name)}</span>
            <span class="party-badge"><span class="party-dot" style="background:${col}"></span>${esc(p)}</span>
            ${badge}
          </div>
          <div class="vote-nums">
            <strong>${fmtNum(c.votes)} 票</strong>
            <span>${Number(c.pct || 0).toFixed(2)}%</span>
            ${contribHtml}
          </div>
        </div>
        <div class="vote-bar-track">
          <div class="vote-bar-fill" style="width:${barW}%;background:${col}"></div>
        </div>
      </div>
    `;
  }).join('');
}

function showDetailShell(eyebrow, title, subtitle, actionsHtml, bodyHtml) {
  const detailEl = $('#detail');
  detailEl.hidden = false;
  $('#app').classList.add('detail-open');
  if ($('#layers-menu')) {
    $('#layers-menu').hidden = true;
    $('#layers-btn')?.setAttribute('aria-expanded', 'false');
  }
  const infoEl = document.querySelector('.info-popover');
  if (infoEl) infoEl.open = false;

  detailEl.innerHTML = `
    <div class="detail-hero">
      <div class="detail-top-row">
        <span class="detail-eyebrow">${esc(eyebrow)}</span>
        <button type="button" class="detail-close" aria-label="關閉詳細資訊">✕</button>
      </div>
      <h2>${formatTxt(title)}</h2>
      <p class="detail-addr">${esc(subtitle)}</p>
      <div class="detail-actions">${actionsHtml}</div>
    </div>
    <div class="detail-body">${bodyHtml}</div>
  `;

  detailEl.querySelector('.detail-close').onclick = () => {
    detailEl.hidden = true;
    $('#app').classList.remove('detail-open');
    state.activeKey = null;
    state.activeDetail = null;
    highlightLayer?.clearLayers();
    document.querySelectorAll('.result.active').forEach(el => el.classList.remove('active'));
  };
}

function syncActiveListItem(key) {
  state.activeKey = key;
  document.querySelectorAll('.result').forEach(el => el.classList.toggle('active', el.dataset.key === key));
}

async function openDetailMayorCounty(cc, panMap) {
  state.activeDetail = { type: 'mayorCounty', cc };
  syncActiveListItem(`tc:${cc}`);
  if (panMap) zoomToCounty(cc);
  const m = summary.mayor[cc];
  const cname = countyNameByCode.get(cc) || '';
  if (!m) return;
  const cdata = await getCountyCandidates(cc).catch(() => null);
  const bulletinUrl = cdata?.C1?.bulletinUrl || '';
  const pctDone = m.total ? ((m.sent / m.total) * 100).toFixed(1) : '0.0';

  const countyTotalVotes = getCountyMayorTotalVotes(cc);

  const actions = `
    <button type="button" class="btn-outline" id="btn-back-all-counties">← 全臺 22 縣市</button>
    <button type="button" class="btn-gblue" id="jump-councilor">查看${esc(cname)}議員 ↗</button>
    ${bulletinUrl ? `<a class="btn-outline" href="${bulletinUrl}" target="_blank" rel="noopener">選舉公報 PDF ↗</a>` : ''}
  `;

  const distEntries = Object.entries(m.districts || {}).map(([dc, dObj]) => {
    const distTotal = sumVotes(dObj.cands);
    const sharePct = countyTotalVotes > 0 ? (distTotal / countyTotalVotes) * 100 : 0;
    return { dc, dObj, distTotal, sharePct };
  }).sort((a, b) => (b.distTotal - a.distTotal) || a.dc.localeCompare(b.dc));

  const maxShare = Math.max(1, distEntries[0]?.sharePct || 1);
  const distRows = distEntries.map(({ dc, dObj, distTotal, sharePct }) => {
    const info = getLeadInfo(dObj);
    const col = info.status === 'uncounted' ? '#94a3b8' : partyColor(info.party);
    const leadTxt = info.status === 'uncounted'
      ? '<span style="color:var(--ink-2)">尚未開出</span>'
      : `<span class="party-dot" style="display:inline-block;margin-right:4px;background:${col}"></span>${formatTxt(info.lead.name)} (${info.lead.pct}%)`;
    const barW = Math.max(3, Math.round((sharePct / maxShare) * 100));
    return `
      <tr data-dc="${esc(dc)}" style="cursor:pointer">
        <td><strong>${esc(dObj.name)}</strong><div style="font-size:11px;color:var(--ink-2)">${dObj.sent}/${dObj.total} 所</div></td>
        <td class="dist-table-share">
          <strong>${fmtNum(distTotal)} 票</strong>
          <small>佔全縣市 ${sharePct.toFixed(1)}%</small>
          <div class="dist-share-bar"><div class="dist-share-fill" style="width:${barW}%;background:${col}"></div></div>
        </td>
        <td>${leadTxt}</td>
      </tr>
    `;
  }).join('');

  const body = `
    <div class="race-card">
      <div class="race-head">
        <div>
          <strong>${esc(m.title.replace('候選人得票數', '').trim())}</strong>
          <div class="race-sub">應選 ${m.seats} 名 · 有效票 ${fmtNum(countyTotalVotes)} 票 · 已送 ${m.sent}/${m.total} 所 (${pctDone}%)</div>
        </div>
        <div class="race-links">
          <a class="cec-btn" href="https://vote.cec.gov.tw/2026-local/zh-TW/TC/${cc}000000000000.html" target="_blank" rel="noopener">中選會原頁 ↗</a>
        </div>
      </div>
      <div class="vote-list">${renderVoteBarsHtml(m.cands, m.seats, m.sent)}</div>
    </div>
    <div>
      <div class="section-title"><span>各鄉鎮市區市長票數與佔比（點擊細看）</span><span>${distEntries.length} 區</span></div>
      <table class="dist-breakdown-table">
        <thead><tr><th scope="col">行政區</th><th scope="col">區市長票數 / 佔比</th><th scope="col">領先候選人</th></tr></thead>
        <tbody id="mayor-dist-tbody">${distRows}</tbody>
      </table>
    </div>
  `;

  showDetailShell('第一層級 · 縣市長開票結果', cname, `資料更新：${m.updated || summary.meta.cecUpdated}`, actions, body);
  $('#btn-back-all-counties').onclick = () => backToAllCountiesMayor();
  $('#jump-councilor').onclick = () => {
    setCountySelection(cc);
    state.councilorGranularity = 'district';
    selectTier('tier1', 'councilor');
    openDetailCouncilorCounty(cc);
  };
  document.querySelectorAll('#mayor-dist-tbody tr').forEach(tr => {
    tr.onclick = () => openDetailMayorDistrict(cc, tr.dataset.dc, true);
  });
}

async function openDetailMayorDistrict(cc, dc, panMap) {
  state.activeDetail = { type: 'mayorDistrict', cc, dc };
  const tc = cc + dc;
  syncActiveListItem(`tcd:${tc}`);
  if (panMap) zoomToTown(tc);
  const m = summary.mayor[cc];
  const dObj = m?.districts?.[dc];
  const cname = countyNameByCode.get(cc) || '';
  if (!dObj) return;

  const countyTotalVotes = getCountyMayorTotalVotes(cc);
  const distTotalVotes = sumVotes(dObj.cands);
  const sharePct = countyTotalVotes > 0 ? (distTotalVotes / countyTotalVotes) * 100 : 0;

  const countyCandTotals = new Map((m.cands || []).map(c => [c.no, Number(c.votes || 0)]));
  const contribByNo = new Map();
  for (const c of dObj.cands || []) {
    const ct = countyCandTotals.get(c.no) || 0;
    if (ct > 0) contribByNo.set(c.no, (Number(c.votes || 0) / ct) * 100);
  }

  const actions = `
    <button type="button" class="btn-gblue" id="jump-county">回${esc(cname)}總計</button>
    <button type="button" class="btn-outline" id="jump-villages">看本區村里長</button>
  `;
  const body = `
    <div class="dist-stat-banner">
      <div class="dist-stat-cell">
        <span>本區市長總票數</span>
        <strong>${fmtNum(distTotalVotes)} 票</strong>
        <small>已開 ${dObj.sent}/${dObj.total} 所</small>
      </div>
      <div class="dist-stat-cell">
        <span>佔全${esc(cname)}市長票數</span>
        <strong>${sharePct.toFixed(2)}%</strong>
        <small>全縣市共 ${fmtNum(countyTotalVotes)} 票</small>
      </div>
    </div>
    <div class="race-card">
      <div class="race-head">
        <div>
          <strong>${esc(cname)} ${esc(dObj.name)}（市長分區得票）</strong>
          <div class="race-sub">各候選人本區得票數與對全縣市貢獻佔比</div>
        </div>
        <div class="race-links">
          <a class="cec-btn" href="https://vote.cec.gov.tw/2026-local/zh-TW/TC/${cc}00${dc}0000000.html" target="_blank" rel="noopener">中選會原頁 ↗</a>
        </div>
      </div>
      <div class="vote-list">${renderVoteBarsHtml(dObj.cands, 1, dObj.sent, contribByNo)}</div>
    </div>
  `;
  showDetailShell('第一層級 · 縣市長各區得票', `${cname} ${dObj.name}`, `資料更新：${m.updated || summary.meta.cecUpdated}`, actions, body);
  $('#jump-county').onclick = () => selectMayorCountyWithDrilldown(cc);
  $('#jump-villages').onclick = () => {
    $('#detail').hidden = true;
    $('#app').classList.remove('detail-open');
    state.activeDetail = null;
    setCountySelection(cc, dc);
    selectTier('tier3', 'village');
    zoomToTown(cc + dc);
  };
}

async function openDetailCouncilorCounty(cc) {
  state.activeDetail = { type: 'councilorCounty', cc };
  const cname = countyNameByCode.get(cc) || '';
  const areas = summary.councilor[cc] || [];
  const agg = getMultiAreaSeatSummary(areas);
  const cdata = await getCountyCandidates(cc).catch(() => null);
  const bulletinByArea = new Map((cdata?.T || []).map(t => [t.areaCode, t.bulletinUrl || '']));

  const actions = `
    <button type="button" class="btn-gblue" id="jump-tier2">查看鄉鎮市區級 ↗</button>
    <button type="button" class="btn-outline" id="jump-mayor">看縣市長得票</button>
  `;

  const body = `
    <div class="race-list">
      ${areas.map(ar => {
        const bUrl = bulletinByArea.get(ar.y) || '';
        return `
          <div class="race-card">
            <div class="race-head">
              <div>
                <strong>${esc(ar.areaName)} (${esc(VOTER_TYPES[ar.voterType] || '')})</strong>
                <div class="race-sub">應選 ${ar.seats} 席${ar.womenSeats ? ` (婦保 ${ar.womenSeats})` : ''} · 已送 ${ar.sent}/${ar.total} 所</div>
              </div>
              <div class="race-links">
                ${bUrl ? `<a class="bulletin-btn" href="${bUrl}" target="_blank" rel="noopener">公報 PDF ↗</a>` : ''}
                <a class="cec-btn" href="https://vote.cec.gov.tw/2026-local/zh-TW/${ar.prefix}/${cc}${ar.y}0000000000.html" target="_blank" rel="noopener">中選會 ↗</a>
              </div>
            </div>
            <div class="vote-list">${renderVoteBarsHtml(ar.cands, ar.seats, ar.sent)}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
  showDetailShell('第一層級 · 縣市議員總覽', `${cname}議會 (${agg.seatsTotal} 席)`, `共 ${areas.length} 個選區 · 已送 ${agg.sentSum}/${agg.totalSum} 所`, actions, body);
  $('#jump-tier2').onclick = () => {
    setCountySelection(cc);
    selectTier('tier2');
  };
  $('#jump-mayor').onclick = () => {
    setCountySelection(cc);
    selectTier('tier1', 'mayor');
    openDetailMayorCounty(cc, true);
  };
}

async function openDetailCouncilorArea(cc, ar, panMap) {
  state.activeDetail = { type: 'councilorArea', cc, prefix: ar.prefix, y: ar.y };
  syncActiveListItem(`ca:${cc}:${ar.prefix}:${ar.y}`);
  if (panMap) {
    if (ar.depts?.length === 1) zoomToTown(cc + ar.depts[0]);
    else zoomToCounty(cc);
  }
  const cname = countyNameByCode.get(cc) || '';
  const cdata = await getCountyCandidates(cc).catch(() => null);
  const candArea = (cdata?.T || []).find(t => t.areaCode === ar.y);
  const bUrl = candArea?.bulletinUrl || '';
  const deptNames = (ar.depts || []).map(dc => townNameByCode.get(cc + dc) || dc).join('、');

  const actions = `
    <button type="button" class="btn-gblue" id="btn-all-councilor">全${esc(cname)}議員選區</button>
    ${bUrl ? `<a class="btn-outline" href="${bUrl}" target="_blank" rel="noopener">📄 115年選舉公報 PDF ↗</a>` : ''}
  `;
  const body = `
    ${deptNames ? `<div><div class="section-title"><span>涵蓋行政區</span></div><div class="scope-chips">${(ar.depts || []).map(dc => `<span class="scope-chip">${esc(townNameByCode.get(cc + dc) || dc)}</span>`).join('')}</div></div>` : ''}
    <div class="race-card">
      <div class="race-head">
        <div>
          <strong>${esc(ar.areaName)}</strong>
          <div class="race-sub">${esc(VOTER_TYPES[ar.voterType] || '')} · 應選 ${ar.seats} 席${ar.womenSeats ? ` (婦女保障 ${ar.womenSeats} 名)` : ''} · 已送 ${ar.sent}/${ar.total} 所</div>
        </div>
        <div class="race-links">
          <a class="cec-btn" href="https://vote.cec.gov.tw/2026-local/zh-TW/${ar.prefix}/${cc}${ar.y}0000000000.html" target="_blank" rel="noopener">中選會原頁 ↗</a>
        </div>
      </div>
      <div class="vote-list">${renderVoteBarsHtml(ar.cands, ar.seats, ar.sent)}</div>
    </div>
  `;
  showDetailShell('第一層級 · 縣市議員開票', `${cname} ${ar.areaName}`, `資料更新：${ar.updated || summary.meta.cecUpdated}`, actions, body);
  $('#btn-all-councilor').onclick = () => openDetailCouncilorCounty(cc);
}

async function openDetailTownMayor(tc, panMap) {
  state.activeDetail = { type: 'townMayor', tc };
  syncActiveListItem(`tm:${tc}`);
  if (panMap) zoomToTown(tc);
  const cc = tc.slice(0, 5);
  const dc = tc.slice(5, 8);
  const cname = countyNameByCode.get(cc) || '';
  const tname = townNameByCode.get(tc) || '';
  const tm = summary.townMayor[tc];
  const mayorDist = summary.mayor[cc]?.districts?.[dc];
  const hasRep = Boolean(summary.townRep[tc]);

  const actions = `
    ${hasRep ? `<button type="button" class="btn-gblue" id="jump-rep">看本區代表開票 ↗</button>` : ''}
    <button type="button" class="btn-outline" id="jump-vil">看本區村里長 ↗</button>
  `;

  let body = '';
  if (tm) {
    body += `
      <div class="race-card">
        <div class="race-head">
          <div>
            <strong>${esc(tm.title.replace('候選人得票數', '').trim())}</strong>
            <div class="race-sub">應選 1 名 · 已送 ${tm.sent}/${tm.total} 所</div>
          </div>
          <div class="race-links">
            <a class="cec-btn" href="https://vote.cec.gov.tw/2026-local/zh-TW/TD/${cc}00${dc}0000000.html" target="_blank" rel="noopener">中選會原頁 ↗</a>
          </div>
        </div>
        <div class="vote-list">${renderVoteBarsHtml(tm.cands, 1, tm.sent)}</div>
      </div>
    `;
  } else {
    body += `<div class="warn-note">${esc(cname)} ${esc(tname)}為直轄市/省轄市一般行政區，依制無民選區長選舉。</div>`;
  }

  if (mayorDist) {
    body += `
      <div class="race-card">
        <div class="race-head">
          <div>
            <strong>參考：本區縣市長得票</strong>
            <div class="race-sub">已送 ${mayorDist.sent}/${mayorDist.total} 所</div>
          </div>
        </div>
        <div class="vote-list">${renderVoteBarsHtml(mayorDist.cands, 1, mayorDist.sent)}</div>
      </div>
    `;
  }

  showDetailShell('第二層級 · 鄉鎮市區長', `${cname} ${tname}`, `資料更新：${tm?.updated || summary.meta.cecUpdated}`, actions, body);
  if (hasRep && $('#jump-rep')) {
    $('#jump-rep').onclick = () => {
      setCountySelection(cc, dc);
      selectTier('tier2', 'townRep');
      openDetailTownRep(tc, true);
    };
  }
  $('#jump-vil').onclick = () => {
    $('#detail').hidden = true;
    $('#app').classList.remove('detail-open');
    state.activeDetail = null;
    setCountySelection(cc, dc);
    selectTier('tier3', 'village');
    zoomToTown(cc + dc);
  };
}

async function openDetailTownRep(tc, panMap) {
  state.activeDetail = { type: 'townRep', tc };
  syncActiveListItem(`tr:${tc}`);
  const cc = tc.slice(0, 5);
  const dc = tc.slice(5, 8);
  if (panMap) zoomToTown(tc);
  const cname = countyNameByCode.get(cc) || '';
  const tname = townNameByCode.get(tc) || '';
  const areas = summary.townRep[tc] || [];
  const agg = getMultiAreaSeatSummary(areas);

  const actions = `
    <button type="button" class="btn-gblue" id="btn-overlay-rep">地圖標示代表選區村里</button>
    <button type="button" class="btn-outline" id="btn-jump-vil">切換村里長層級 ↗</button>
  `;
  const body = areas.length
    ? `<div class="race-list">${areas.map(ar => `
        <div class="race-card">
          <div class="race-head">
            <div>
              <strong>${esc(ar.areaName)}</strong>
              <div class="race-sub">應選 ${ar.seats} 席${ar.womenSeats ? ` (婦保 ${ar.womenSeats})` : ''} · 已送 ${ar.sent}/${ar.total} 所</div>
            </div>
            <div class="race-links">
              <a class="cec-btn" href="https://vote.cec.gov.tw/2026-local/zh-TW/${ar.prefix}/${cc}${ar.y}${dc}0000000.html" target="_blank" rel="noopener">中選會原頁 ↗</a>
            </div>
          </div>
          <div class="vote-list">${renderVoteBarsHtml(ar.cands, ar.seats, ar.sent)}</div>
        </div>
      `).join('')}</div>`
    : `<div class="warn-note">${esc(cname)} ${esc(tname)}無民選鄉鎮市區民代表選舉。</div>`;

  showDetailShell('第二層級 · 鄉鎮市區民代表', `${cname} ${tname}`, `共 ${areas.length} 個代表選區 · 應選 ${agg.seatsTotal} 席`, actions, body);
  $('#btn-overlay-rep').onclick = async () => {
    setCountySelection(cc, dc);
    await overlayTownRepVillages(cc, dc, renderGeneration);
    zoomToTown(tc);
  };
  $('#btn-jump-vil').onclick = () => {
    $('#detail').hidden = true;
    $('#app').classList.remove('detail-open');
    state.activeDetail = null;
    setCountySelection(cc, dc);
    selectTier('tier3', 'village');
    zoomToTown(cc + dc);
  };
}

async function openDetailVillage(cc, dl, panMap, fallbackProps = null) {
  state.activeDetail = { type: 'village', cc, dl };
  const fullVc = cc + dl;
  syncActiveListItem(`tv:${fullVc}`);
  const cname = countyNameByCode.get(cc) || '';
  if (panMap && vCentroids?.[fullVc]) {
    map?.setView(vCentroids[fullVc], Math.max(map.getZoom(), 14));
  }
  const [vRes, stations] = await Promise.all([
    getCountyVillagesRes(cc),
    getCountyStations(cc).catch(() => [])
  ]);
  let resolvedDl = dl;
  let vd = vRes.villages[dl];
  if (!vd && fallbackProps?.TOWNNAME && fallbackProps?.VILLNAME) {
    const tNorm = fallbackProps.TOWNNAME.replaceAll('台', '臺');
    const vNorm = fallbackProps.VILLNAME.replaceAll('台', '臺');
    for (const [k, candVd] of Object.entries(vRes.villages)) {
      if (candVd.distName?.replaceAll('台', '臺') === tNorm && candVd.name?.replaceAll('台', '臺') === vNorm) {
        resolvedDl = k;
        vd = candVd;
        break;
      }
    }
  }
  if (!vd) {
    const label = fallbackProps
      ? `${fallbackProps.COUNTYNAME || cname} ${fallbackProps.TOWNNAME || ''} ${fallbackProps.VILLNAME || dl}`
      : `${cname} (${dl})`;
    showDetailShell(
      '第三層級 · 村里邊界異動',
      label,
      `邊界代碼 ${fullVc}`,
      `<button type="button" class="btn-gblue" id="btn-vil-county-fallback">查看${esc(cname)}村里清單</button>`,
      `<div class="warn-note">此處為 2021 年圖資邊界（代碼 <code>${esc(fullVc)}</code>），2026 年中選會資料中已合併或改編為新村里代碼，請由左側清單或鄰近新設村里圓點查看最新開票結果。</div>`
    );
    $('#btn-vil-county-fallback').onclick = () => {
      setCountySelection(cc);
      selectTier('tier3', 'village');
    };
    return;
  }

  const dc = vd.deptCode;
  const lc = vd.liCode;
  const matchingStations = stations.filter(s => s.deptCode === dc && (s.liCodes || []).includes(lc));

  const actions = `
    <button type="button" class="btn-gblue" id="btn-vil-town">查看所屬鄉鎮區</button>
    <button type="button" class="btn-outline" id="btn-vil-county">查看縣市長</button>
  `;
  const stHtml = matchingStations.length
    ? matchingStations.map(st => `
        <button type="button" class="station-mini-btn" data-sid="${esc(st.id)}">
          <span><strong>第 ${esc(st.no)} 號 · ${formatTxt(st.name)}</strong><br><small style="color:var(--ink-2)">${formatTxt(st.address)}</small></span>
          <span style="color:var(--g-blue);font-size:12px;white-space:nowrap">詳情 ›</span>
        </button>
      `).join('')
    : '<div class="empty" style="padding:12px">無對應投開票所資料</div>';

  const body = `
    <div class="race-card">
      <div class="race-head">
        <div>
          <strong>${esc(vd.distName)} ${formatTxt(vd.name)}長開票結果</strong>
          <div class="race-sub">應選 1 名 · 已送 ${vd.sent}/${vd.total} 所</div>
        </div>
        <div class="race-links">
          <a class="cec-btn" href="https://vote.cec.gov.tw/2026-local/zh-TW/TV/${cc}00${dc}${lc}0000.html" target="_blank" rel="noopener">中選會原頁 ↗</a>
        </div>
      </div>
      <div class="vote-list">${renderVoteBarsHtml(vd.cands, 1, vd.sent)}</div>
    </div>
    <div>
      <div class="section-title"><span>轄區投開票所</span><span>${matchingStations.length} 所</span></div>
      <div style="display:flex;flex-direction:column;gap:6px" id="vil-stations">${stHtml}</div>
    </div>
  `;

  showDetailShell('第三層級 · 村里長開票', `${cname} ${vd.distName} ${vd.name}`, `資料更新：${vd.updated || vRes.updated || summary.meta.cecUpdated}`, actions, body);
  $('#btn-vil-town').onclick = () => {
    setCountySelection(cc, dc);
    selectTier('tier2');
    openDetailTownMayor(cc + dc, true);
  };
  $('#btn-vil-county').onclick = () => {
    setCountySelection(cc);
    selectTier('tier1', 'mayor');
    openDetailMayorCounty(cc, true);
  };
  document.querySelectorAll('#vil-stations .station-mini-btn').forEach(btn => {
    btn.onclick = () => {
      const st = matchingStations.find(x => x.id === btn.dataset.sid);
      if (st) openDetailStation(st);
    };
  });
}

async function openDetailStation(r, panMap = true) {
  state.activeDetail = { type: 'station', station: r };
  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.coordinates ? r.coordinates.join(',') : r.address)}`;
  const srcLabel = r.coordinateSource || '已定位';
  const actions = `
    <a class="btn-gblue" href="${gmapsUrl}" target="_blank" rel="noopener">Google 地圖導航 ↗</a>
    <button type="button" class="btn-outline" id="copy-addr">複製地址</button>
  `;

  const [cdata, vRes] = await Promise.all([
    getCountyCandidates(r.countyCode).catch(() => null),
    getCountyVillagesRes(r.countyCode).catch(() => null)
  ]);

  const dc = r.deptCode;
  const cc = r.countyCode;
  const matchedRaces = [];

  // 1. Mayor
  if (summary.mayor[cc]) {
    const m = summary.mayor[cc];
    matchedRaces.push({
      title: `${r.county}長`,
      sub: `全縣市 · 已送 ${m.sent}/${m.total} 所`,
      seats: m.seats,
      sent: m.sent,
      cands: m.cands,
      bulletinUrl: cdata?.C1?.bulletinUrl || ''
    });
  }
  // 2. Councilor
  const cAreas = (summary.councilor[cc] || []).filter(ar => (r.voters || ['01']).includes(ar.voterType) && (!ar.depts?.length || ar.depts.includes(dc)));
  for (const ar of cAreas) {
    const cArea = (cdata?.T || []).find(t => t.areaCode === ar.y);
    matchedRaces.push({
      title: `${r.county}議員 ${ar.areaName}`,
      sub: `${VOTER_TYPES[ar.voterType] || ''} · 應選 ${ar.seats} 席 · 已送 ${ar.sent}/${ar.total} 所`,
      seats: ar.seats,
      sent: ar.sent,
      cands: ar.cands,
      bulletinUrl: cArea?.bulletinUrl || ''
    });
  }
  // 3. Town Mayor
  if (summary.townMayor[cc + dc]) {
    const tm = summary.townMayor[cc + dc];
    matchedRaces.push({
      title: `${r.district}長`,
      sub: `已送 ${tm.sent}/${tm.total} 所`,
      seats: 1,
      sent: tm.sent,
      cands: tm.cands,
      bulletinUrl: ''
    });
  }
  // 4. Town Rep
  for (const tr of summary.townRep[cc + dc] || []) {
    matchedRaces.push({
      title: `${r.district}民代表 ${tr.areaName}`,
      sub: `應選 ${tr.seats} 席 · 已送 ${tr.sent}/${tr.total} 所`,
      seats: tr.seats,
      sent: tr.sent,
      cands: tr.cands,
      bulletinUrl: ''
    });
  }
  // 5. Village
  for (const lc of r.liCodes || []) {
    const vd = vRes?.villages?.[dc + lc];
    if (vd) {
      matchedRaces.push({
        title: `${r.district}${vd.name}長`,
        sub: `已送 ${vd.sent}/${vd.total} 所`,
        seats: 1,
        sent: vd.sent,
        cands: vd.cands,
        bulletinUrl: ''
      });
    }
  }

  const body = `
    <div>
      <div class="section-title"><span>服務里鄰與選舉人類型</span><span>${r.scopes.length} 筆</span></div>
      <div class="scope-chips">
        ${r.scopes.map(s => `<span class="scope-chip">${VOTER_TYPES[s.v] || s.v} · ${formatTxt(s.village)} ${s.neighbor === s.village ? '' : esc(s.neighbor) + ' 鄰'}</span>`).join('')}
      </div>
    </div>
    <div class="race-list">
      ${matchedRaces.map(rc => `
        <div class="race-card">
          <div class="race-head">
            <div>
              <strong>${formatTxt(rc.title)}</strong>
              <div class="race-sub">${esc(rc.sub)}</div>
            </div>
            ${rc.bulletinUrl ? `<div class="race-links"><a class="bulletin-btn" href="${rc.bulletinUrl}" target="_blank" rel="noopener">📄 115年公報 PDF ↗</a></div>` : ''}
          </div>
          <div class="vote-list">${renderVoteBarsHtml(rc.cands, rc.seats, rc.sent)}</div>
        </div>
      `).join('')}
    </div>
  `;

  showDetailShell(
    `${r.county} · ${r.district} · 第 ${r.no} 號投開票所`,
    r.name,
    `${r.address} (${srcLabel})`,
    actions,
    body
  );

  $('#copy-addr').onclick = async () => {
    try {
      await navigator.clipboard.writeText(r.address);
      $('#copy-addr').textContent = '已複製 ✓';
      setTimeout(() => { if ($('#copy-addr')) $('#copy-addr').textContent = '複製地址'; }, 1500);
    } catch {
      $('#copy-addr').textContent = '無法複製';
    }
  };

  if (panMap && map && r.coordinates) {
    map.setView(r.coordinates, Math.max(map.getZoom(), 16));
    highlightLayer.clearLayers();
    L.circleMarker(r.coordinates, {
      pane: 'highlightPane',
      radius: 14,
      color: '#1A73E8',
      weight: 3,
      fillColor: '#1A73E8',
      fillOpacity: 0.16,
      interactive: false
    }).addTo(highlightLayer);
  }
}

// ---------- Polling Stations Overlay ----------
function stationRadiusForZoom(z) {
  const t = Math.max(0, Math.min(1, (z - 7) / 7));
  return +(2.2 + 4.5 * t).toFixed(2);
}

function updateStationMarkerSizes() {
  if (!map || !stationLayer) return;
  const r = stationRadiusForZoom(map.getZoom());
  stationLayer.eachLayer(m => {
    if (typeof m.setRadius === 'function') m.setRadius(r);
  });
}

async function renderStationsOverlay() {
  stationLayer.clearLayers();
  if (!state.showStations) return;

  const targetCounties = state.countyCode
    ? [state.countyCode]
    : manifest.counties.map(c => c.code);

  $('#load-progress').textContent = '載入投開票所中…';
  let loaded = 0;
  const arrays = await Promise.all(
    targetCounties.map(cc => getCountyStations(cc).then(arr => {
      loaded++;
      $('#load-progress').textContent = loaded < targetCounties.length ? `投票所 ${loaded}/${targetCounties.length}` : '投票所已就緒';
      return arr;
    }))
  );
  if (!state.showStations) return;

  const stations = arrays.flat().filter(s => !state.deptCode || s.deptCode === state.deptCode);
  const groups = new Map();
  for (const s of stations) {
    if (!s.coordinates) continue;
    const k = s.coordinates.join(',');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  }

  const r = stationRadiusForZoom(map.getZoom());
  for (const rs of groups.values()) {
    const marker = L.circleMarker(rs[0].coordinates, {
      renderer: markerRenderer,
      radius: r,
      color: '#FFFFFF',
      weight: 1.2,
      fillColor: '#EA4335',
      fillOpacity: 0.92
    });
    if (rs.length === 1) {
      marker.on('click', () => openDetailStation(rs[0]));
      marker.bindTooltip(`${rs[0].no} ${rs[0].name}`, { direction: 'top', offset: [0, -6] });
    } else {
      const box = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'popup-title';
      title.textContent = `同地點共 ${rs.length} 個投開票所`;
      box.appendChild(title);
      for (const st of rs) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'place-btn';
        btn.textContent = `${st.no} · ${st.name}`;
        btn.onclick = () => openDetailStation(st);
        box.appendChild(btn);
      }
      marker.bindPopup(box);
    }
    marker.addTo(stationLayer);
  }
  enforceCanvasDrawOrder();
}

// ---------- Controls & Export ----------
function setCountySelection(cc, dc = '') {
  state.countyCode = cc;
  state.deptCode = dc;
  $('#county').value = cc;

  const distSel = $('#district');
  if (!cc) {
    distSel.innerHTML = '<option value="">全部行政區</option>';
    state.deptCode = '';
  } else {
    const towns = geoTowns.features
      .filter(f => f.properties.COUNTYCODE === cc)
      .sort((a, b) => a.properties.TOWNCODE.localeCompare(b.properties.TOWNCODE));
    distSel.innerHTML = '<option value="">全部行政區</option>' +
      towns.map(f => `<option value="${esc(f.properties.TOWNCODE.slice(5, 8))}">${esc(f.properties.TOWNNAME)}</option>`).join('');
    distSel.value = dc;
  }
}

function wireControls() {
  const tierTablist = $('#tier-tabs');
  tierTablist.querySelectorAll('[role="tab"]').forEach(btn => {
    btn.onclick = () => selectTier(btn.dataset.tier);
  });
  wireTablistKeyboard(tierTablist, btn => selectTier(btn.dataset.tier));
  wireTablistKeyboard($('#subrace-tabs'), btn => selectRace(btn.dataset.race));

  $('#county').onchange = () => {
    const cc = $('#county').value;
    if (state.tier === 'tier1' && state.race === 'mayor') {
      if (cc) selectMayorCountyWithDrilldown(cc);
      else backToAllCountiesMayor();
      if (state.showStations) renderStationsOverlay();
      return;
    }
    setCountySelection(cc, '');
    refreshAll();
    if (state.showStations) renderStationsOverlay();
    if (state.countyCode) zoomToCounty(state.countyCode);
    else map?.setView([23.75, 120.75], 7);
  };

  $('#district').onchange = () => {
    state.deptCode = $('#district').value;
    refreshAll();
    if (state.showStations) renderStationsOverlay();
    if (state.countyCode && state.deptCode) zoomToTown(state.countyCode + state.deptCode);
    else if (state.countyCode) zoomToCounty(state.countyCode);
  };

  $('#party-filter').onchange = () => {
    state.partyFilter = $('#party-filter').value;
    refreshAll();
  };

  let timer;
  $('#search').oninput = () => {
    clearTimeout(timer);
    $('#clear-search').hidden = !$('#search').value.trim();
    timer = setTimeout(() => {
      state.search = $('#search').value;
      refreshAll();
    }, 180);
  };
  $('#clear-search').onclick = () => {
    $('#search').value = '';
    $('#clear-search').hidden = true;
    state.search = '';
    refreshAll();
    $('#search').focus();
  };

  $('#more').onclick = renderMore;
  $('#reset').onclick = () => {
    setCountySelection('', '');
    state.partyFilter = '';
    $('#party-filter').value = '';
    if (state.tier === 'tier1' && state.race === 'mayor') {
      state.mayorGranularity = 'county';
      renderSubraceControls();
    }
    highlightLayer?.clearLayers();
    map?.setView([23.75, 120.75], 7);
    refreshAll();
  };

  $('#toggle-stations').onclick = () => {
    state.showStations = !state.showStations;
    $('#toggle-stations').setAttribute('aria-pressed', String(state.showStations));
    renderStationsOverlay();
  };

  if ($('#refresh-now')) $('#refresh-now').onclick = () => refreshLiveResults(false);
  if ($('#auto-refresh')) $('#auto-refresh').onclick = () => setAutoRefresh(!state.autoRefresh);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.autoRefresh && Date.now() - lastRefreshAt >= 55000) {
      refreshLiveResults(true);
    }
  });

  $('#toggle-sidebar').onclick = () => {
    $('#sidebar').classList.add('collapsed');
    $('#reopen-sidebar').hidden = false;
  };
  $('#reopen-sidebar').onclick = () => {
    $('#sidebar').classList.remove('collapsed');
    $('#reopen-sidebar').hidden = true;
  };

  $('#legend-toggle').onclick = () => {
    const body = $('#legend-body');
    const willHide = !body.hidden;
    body.hidden = willHide;
    $('#legend-toggle').setAttribute('aria-expanded', String(!willHide));
    $('#legend-toggle').textContent = willHide ? '▸' : '▾';
  };

  $('#export').onclick = () => {
    const rows = [
      ['層級項目', '選區/行政區', '進度說明', '狀態', '領先者/席次摘要', '領先政黨', '得票數/席次', '得票率%'],
      ...listItems.map(it => [
        state.race,
        it.title,
        it.meta,
        it.status,
        it.lead?.name || '',
        it.party || it.lead?.party || '',
        it.lead?.votes ?? '',
        it.lead?.pct ?? ''
      ])
    ];
    const csv = '\ufeff' + rows.map(row => row.map(v => '"' + String(/^[=+@-]/.test(String(v)) ? "'" + v : v ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `2026開票結果_${state.tier}_${state.race}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}

// ---------- Live Auto-Sync & Refresh ----------
async function reopenActiveDetail() {
  const d = state.activeDetail;
  if (!d || $('#detail').hidden) return;
  if (d.type === 'mayorCounty') await openDetailMayorCounty(d.cc, false);
  else if (d.type === 'mayorDistrict') await openDetailMayorDistrict(d.cc, d.dc, false);
  else if (d.type === 'councilorCounty') await openDetailCouncilorCounty(d.cc);
  else if (d.type === 'councilorArea') {
    const freshAr = (summary.councilor[d.cc] || []).find(a => a.prefix === d.prefix && a.y === d.y);
    if (freshAr) await openDetailCouncilorArea(d.cc, freshAr, false);
  } else if (d.type === 'townMayor') await openDetailTownMayor(d.tc, false);
  else if (d.type === 'townRep') await openDetailTownRep(d.tc, false);
  else if (d.type === 'village') await openDetailVillage(d.cc, d.dl, false);
  else if (d.type === 'station') await openDetailStation(d.station, false);
}

function updateSummaryTimestamps() {
  $('#cec-updated').textContent = `中選會 ${summary.meta.cecUpdated || '開票中'}`;
  $('#load-progress').textContent = `資料更新 ${summary.meta.cecUpdated || ''}`;
  $('#coverage').textContent = `開票快照時間：${summary.meta.fetchedAt}（中選會標記 ${summary.meta.cecUpdated}）。涵蓋 22 縣市長、221 議員選區、204 鄉鎮市區長、678 鄉鎮市區民代表選區與 7,781 村里長即時累計票數，並保留全臺 ${manifest.totalStations.toLocaleString()} 所投開票所與 115 年選舉公報 PDF。`;
}

async function refreshLiveResults(isAuto = false) {
  if (isRefreshing || !summary) return;
  isRefreshing = true;
  const btn = $('#refresh-now');
  btn?.classList.add('is-loading');
  const prevHash = summary.meta?.dataHash;

  try {
    const newSummary = await reloadDataScript('res:summary', 'data/results/summary.js');
    lastRefreshAt = Date.now();
    const changed = !prevHash || newSummary.meta?.dataHash !== prevHash;
    summary = newSummary;

    if (changed || !isAuto) {
      if (tvOverview || state.tier === 'tier3') {
        tvOverview = await reloadDataScript('res:tv:overview', 'data/results/villages-overview.js');
      }
      const reloadCounties = new Set();
      if (state.countyCode && tvCountyCache.has(state.countyCode)) reloadCounties.add(state.countyCode);
      if (state.activeDetail?.cc && tvCountyCache.has(state.activeDetail.cc)) reloadCounties.add(state.activeDetail.cc);
      if (state.activeDetail?.station?.countyCode && tvCountyCache.has(state.activeDetail.station.countyCode)) {
        reloadCounties.add(state.activeDetail.station.countyCode);
      }
      tvCountyCache.clear();
      await Promise.all(
        [...reloadCounties].map(cc =>
          reloadDataScript(`res:tv:${cc}`, `data/results/villages/${cc}.js`).then(d => tvCountyCache.set(cc, d))
        )
      );
      updateSummaryTimestamps();
      await refreshAll();
      await reopenActiveDetail();
      const hhmm = new Date().toTimeString().slice(0, 5);
      $('#load-progress').textContent = changed
        ? `已同步 ${summary.meta.cecUpdated || ''} (${hhmm})`
        : `已是最新 (${hhmm} 檢查)`;
    } else {
      updateSummaryTimestamps();
      const hhmm = new Date().toTimeString().slice(0, 5);
      $('#load-progress').textContent = `資料更新 ${summary.meta.cecUpdated || ''} (${hhmm} 檢查)`;
    }
  } catch (err) {
    console.warn('Refresh failed:', err);
    if (!isAuto) $('#load-progress').textContent = '更新失敗，保留目前快照';
  } finally {
    isRefreshing = false;
    btn?.classList.remove('is-loading');
  }
}

function setAutoRefresh(enabled) {
  state.autoRefresh = Boolean(enabled);
  const btn = $('#auto-refresh');
  if (btn) btn.setAttribute('aria-pressed', String(state.autoRefresh));
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
  if (state.autoRefresh) {
    autoRefreshTimer = setInterval(() => {
      if (!document.hidden) refreshLiveResults(true);
    }, 60000);
  }
}

// ---------- Boot ----------
async function boot() {
  initMap();
  wireControls();
  renderSubraceControls();

  try {
    const [idx, sum, cTopo, tTopo] = await Promise.all([
      loadDataScript('index', 'data/index.js'),
      loadDataScript('res:summary', 'data/results/summary.js'),
      loadDataScript('geo:counties', 'data/geo/counties.js'),
      loadDataScript('geo:towns', 'data/geo/towns.js')
    ]);
    manifest = idx;
    summary = sum;
    lastRefreshAt = Date.now();

    geoCounties = window.topojson.feature(cTopo, cTopo.objects.counties);
    geoTowns = window.topojson.feature(tTopo, tTopo.objects.towns);

    for (const f of geoCounties.features) {
      const cc = f.properties.COUNTYCODE;
      countyBboxes.set(cc, computeFeatureBbox(f));
    }
    for (const c of manifest.counties) {
      countyNameByCode.set(c.code, c.name);
      countyCodeByName.set(c.name, c.code);
    }
    for (const f of geoTowns.features) {
      const tc = f.properties.TOWNCODE;
      townFeatureByCode.set(tc, f);
      townNameByCode.set(tc, f.properties.TOWNNAME);
    }

    $('#county').innerHTML = '<option value="">全臺灣 (22 縣市)</option>' +
      manifest.counties.map(c => `<option value="${esc(c.code)}">${esc(c.name)}</option>`).join('');

    updateSummaryTimestamps();

    await refreshAll();
  } catch (err) {
    console.error(err);
    $('#count').textContent = '資料載入失敗';
    $('#results').innerHTML = '<p class="empty">無法讀取開票或地圖資料模組，請確認 data/results/ 與 data/geo/ 完整存在於 docs/ 目錄中。</p>';
  }
}

boot();
