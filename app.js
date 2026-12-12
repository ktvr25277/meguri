// アプリ本体: 部品(地図・パネル・タブ)をつなぎます。
import { TYPES, TABS, SHEET, MAP, FEATURES } from './config.js';
import { state, on, set, toggleFav, setLang } from './store.js';
import { t, PREFS, prefName, LANGS } from './i18n.js';
import { loadAll, typeOf, nameOf } from './data.js';
import { MapView } from './map.js';
import { VIEWS, h } from './views.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const isDesk = () => matchMedia('(min-width:900px)').matches;
const icon = (inner, size = 24, sw = 1.9) => { const e = document.createElement('span'); e.className = 'ico'; e.innerHTML = '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>'; return e; };
const CHIPS_H = 56;                      // 地図の上に浮かぶ絞り込みの高さ

let data = null, map = null, shown = 12, pushed = false;   // pushed: 選ぶときに履歴を1つ足したか

// ---- 画面から呼ぶ操作 ----
const actions = {
  select(k, center) {
    const d = data.byKey.get(k); if (!d) return;
    if (history.state && history.state.k) history.replaceState({ k }, '', '?k=' + k); else { history.pushState({ k }, '', '?k=' + k); pushed = true; }
    set({ sel: k, tab: 'explore', sheet: isDesk() ? state.sheet : 'half' });
    if (center !== false && d.la != null) requestAnimationFrame(() => map.flyTo(d.lo, d.la, Math.min(map.view.w, 1.0)));
  },
  deselect() {
    if (pushed) history.back();                       // 戻るボタンと同じ動き
    else { history.replaceState({}, '', location.pathname); set({ sel: null }); }
  },
  more() { shown += 20; renderPanel(true); },
  toast(msg) {
    const e = $('toast'); e.textContent = msg; e.hidden = false;
    clearTimeout(actions._tt); actions._tt = setTimeout(() => (e.hidden = true), 2800);
  },
  async share(d) {
    const url = location.origin + location.pathname + '?k=' + d.k;
    try {
      if (navigator.share) { await navigator.share({ title: nameOf(d), url }); return; }
      await navigator.clipboard.writeText(url); actions.toast(t('share.copied'));
    } catch (e) { /* 共有を閉じたときなど */ }
  },
  locate() {
    if (!navigator.geolocation) { actions.toast(t('locate.fail')); return; }
    navigator.geolocation.getCurrentPosition(
      p => { const u = { lat: p.coords.latitude, lon: p.coords.longitude }; set({ user: u, pref: '' }); map.flyTo(u.lon, u.lat, 1.4); if (!isDesk() && state.sheet === 'full') set({ sheet: 'half' }); },
      () => actions.toast(t('locate.fail')), { timeout: 10000, maximumAge: 60000 });
  },
};

const ctx = {
  get state() { return state; }, get data() { return data; }, get shown() { return shown; }, actions,
  inView() {
    const v = map.view;
    return map.inView().sort((a, b) => Math.hypot(a.X - v.cx, a.Y - v.cy) - Math.hypot(b.X - v.cx, b.Y - v.cy));
  },
};

// ---- 地図に出すもの ----
const visible = () => data.items.filter(d => state.types[typeOf(d).id] && (!state.pref || d.p === state.pref));
const updateMap = () => map.setItems(visible().filter(d => d.la != null));

// ---- 見た目の組み立て ----
function renderTop() {
  $('logo').textContent = t('app.title');
  $('badge').textContent = t('beta');
  $('langbtn').textContent = state.lang === 'ja' ? 'EN' : '日本語';
  const sel = $('pref'); sel.innerHTML = '';
  sel.add(new Option(t('pref.all'), ''));
  PREFS.forEach(([j]) => sel.add(new Option(prefName(j), j)));
  sel.value = state.pref;
  document.documentElement.lang = state.lang;
}
function renderChips() {
  const box = $('chips'); box.innerHTML = '';
  TYPES.forEach(ty => {
    const n = data ? data.items.filter(d => d.t === ty.t && d.la != null).length : 0;
    box.append(h('button', {
      class: 'chip', 'aria-pressed': String(!!state.types[ty.id]),
      onclick: () => {
        const on_ = { ...state.types, [ty.id]: !state.types[ty.id] };
        if (!Object.values(on_).some(Boolean)) TYPES.forEach(o => (on_[o.id] = true));
        shown = 12; set({ types: on_ });
      },
    }, h('i', { class: 'dot ' + ty.sprite }), h('span', {}, ty.label[state.lang] || ty.label.ja), n ? h('em', {}, String(n)) : null));
  });
  if (FEATURES.geolocate) box.append(h('button', { class: 'chip', onclick: () => actions.locate() },
    icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', 16, 2), t('locate')));
}
function renderTabs() {
  const nav = $('tabs'); nav.innerHTML = '';
  TABS.forEach(tb => {
    const b = h('button', { class: 'tab', 'aria-current': state.tab === tb.id ? 'page' : 'false', onclick: () => { shown = 12; set({ tab: tb.id, sel: tb.id === 'explore' ? state.sel : null }); } },
      icon(tb.icon), h('span', {}, t('tab.' + tb.id)));
    nav.append(b);
  });
}
let panelQ = 0;
function renderPanel(keep) {
  if (!data) return;
  const tb = TABS.find(x => x.id === state.tab) || TABS[0];
  const body = $('pbody'), st = body.scrollTop;
  body.replaceChildren(VIEWS[tb.view](ctx));
  body.scrollTop = keep ? st : 0;
}
const schedulePanel = keep => { cancelAnimationFrame(panelQ); panelQ = requestAnimationFrame(() => renderPanel(keep)); };

// ---- 下のシートと、地図の使える範囲 ----
function sheetHeight() {
  const H = $('stage').clientHeight;
  return state.sheet === 'full' ? H - 6 : state.sheet === 'half' ? Math.round(H * SHEET.halfRatio) : SHEET.peek;
}
function applyLayout() {
  const panel = $('panel'), desk = isDesk(), full = !desk && state.tab !== 'explore';
  panel.classList.toggle('full', full);
  panel.style.height = desk || full ? '' : sheetHeight() + 'px';
  const H = $('stage').clientHeight;
  map.setInsets({ t: CHIPS_H, r: 0, l: 0, b: desk || full ? 0 : Math.min(sheetHeight(), H * 0.6) });
}
function bindSheet() {
  const handle = $('handle'), panel = $('panel');
  let drag = null;
  handle.addEventListener('pointerdown', e => {
    handle.setPointerCapture(e.pointerId);
    drag = { y: e.clientY, h: panel.offsetHeight, t: performance.now(), moved: false, last: e.clientY, lt: performance.now(), v: 0 };
    panel.classList.add('dragging');
  });
  handle.addEventListener('pointermove', e => {
    if (!drag) return;
    const dy = drag.y - e.clientY; if (Math.abs(dy) > 4) drag.moved = true;
    const now = performance.now(); drag.v = (drag.last - e.clientY) / Math.max(1, now - drag.lt); drag.last = e.clientY; drag.lt = now;
    const H = $('stage').clientHeight, nh = clamp(drag.h + dy, SHEET.peek, H - 6);
    panel.style.height = nh + 'px';
    map.setInsets({ t: CHIPS_H, r: 0, l: 0, b: Math.min(nh, H * 0.6) });
  });
  const end = () => {
    if (!drag) return;
    panel.classList.remove('dragging');
    const H = $('stage').clientHeight, snaps = { peek: SHEET.peek, half: Math.round(H * SHEET.halfRatio), full: H - 6 };
    let next;
    if (!drag.moved) next = state.sheet === 'peek' ? 'half' : state.sheet === 'half' ? 'full' : 'peek';
    else {
      const cur = panel.offsetHeight + drag.v * 160;      // 指の勢いも少し加味する
      next = Object.entries(snaps).sort((a, b) => Math.abs(a[1] - cur) - Math.abs(b[1] - cur))[0][0];
    }
    drag = null;
    if (next === state.sheet) applyLayout(); else set({ sheet: next });
  };
  handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
}

// ---- 状態が変わったとき ----
on(keys => {
  if (!data) return;
  const has = k => keys.includes(k);
  if (has('types') || has('pref')) {
    updateMap();
    if (has('pref')) {
      const l = visible().filter(d => d.la != null);
      if (state.pref && l.length) map.fitItems(l); else map.fitJapan(true);
    }
    renderChips();
  }
  if (has('favs')) map.setFavs(state.favs);
  if (has('sel')) map.setSelected(state.sel);
  if (has('user')) map.setUser(state.user);
  if (has('lang')) { renderTop(); renderChips(); renderTabs(); }
  if (has('tab')) renderTabs();
  applyLayout();
  schedulePanel(has('favs') || has('votes'));
});

window.addEventListener('popstate', () => {
  const k = history.state && history.state.k;
  if (k && data.byKey.has(k)) set({ sel: k, tab: 'explore' });
  else { pushed = false; if (state.sel) set({ sel: null }); }
});
matchMedia('(min-width:900px)').addEventListener('change', () => { applyLayout(); renderPanel(); });

// ---- 起動 ----
async function start() {
  renderTop(); renderTabs();
  map = new MapView($('map'), {
    onTap(d) { if (d) actions.select(d.k, false); else if (state.sel) actions.deselect(); },
    onCluster(items) { map.fitItems(items); },
    onMove() { if (state.tab === 'explore' && !state.sel) { shown = 12; schedulePanel(false); } },
  });
  bindSheet();
  $('pref').onchange = e => { shown = 12; set({ pref: e.target.value, sel: null, tab: 'explore' }); };
  $('langbtn').onclick = () => setLang(LANGS[(LANGS.indexOf(state.lang) + 1) % LANGS.length]);
  $('zin').onclick = () => map.zoomCenter(0.55);
  $('zout').onclick = () => map.zoomCenter(1.8);
  $('zin').setAttribute('aria-label', t('zoom.in')); $('zout').setAttribute('aria-label', t('zoom.out'));
  try {
    data = await loadAll();
  } catch (e) { $('loading').textContent = t('err'); return; }
  $('loading').remove();
  map.setLand(data.land);
  updateMap(); map.setFavs(state.favs);
  renderChips(); applyLayout();
  map.fitJapan(false);
  const k = new URLSearchParams(location.search).get('k');
  if (k && data.byKey.has(k)) {
    history.replaceState({ k }, '', '?k=' + k);
    state.sel = k; state.sheet = isDesk() ? state.sheet : 'half';
    map.setSelected(k); applyLayout();
    const d = data.byKey.get(k); if (d.la != null) map.flyTo(d.lo, d.la, 1.0, false);
  }
  renderPanel();
}
start();
