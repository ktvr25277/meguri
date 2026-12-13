// アプリ本体: 部品(地図・パネル・タブ)をつなぎます。
import { TYPES, TABS, FEATURES, PHOTOS, iconSvg } from './config.js?v=20261213x';
import { state, on, set, toggleFav, setLang } from './store.js?v=20261213x';
import { t, PREFS, prefName, LANGS, LANG_NAMES, LANG_SHORT, HTML_LANG } from './i18n.js?v=20261213x';
import { loadAll, typeOf, nameOf, km } from './data.js?v=20261213x';
import { MapView } from './map.js?v=20261213x';
import { initAuth, openAccount } from './auth.js?v=20261213x';
import { VIEWS, h, footer, openTip, phr, renderNews, setScope } from './views.js?v=20261213x';
import { initTaste } from './taste.js?v=20261213x';

const $ = id => document.getElementById(id);
const isDesk = () => matchMedia('(min-width:900px)').matches;
const icon = (inner, size = 24, sw = 1.9) => { const e = document.createElement('span'); e.className = 'ico'; e.innerHTML = '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>'; return e; };

const img = (p, w) => h('img', { src: p.u + w, srcset: [480, 800, 1200, 1800].map(x => p.u + x + ' ' + x + 'w').join(','), sizes: '(min-width:1120px) 1120px, 100vw', alt: p.alt, loading: 'lazy', decoding: 'async' });
const credit = p => h('a', { class: 'cr', href: p.page, target: '_blank', rel: 'noopener noreferrer' }, (state.lang === 'ja' ? 'イメージ写真 ' : '') + 'Photo: ' + p.by + ' / Unsplash');
let mv = 0, data = null, map = null, shown = 12, popN = 6, pushed = false;   // pushed: 選ぶときに履歴を1つ足したか

// ---- 画面から呼ぶ操作 ----
const actions = {
  select(k, center) {
    const d = data.byKey.get(k); if (!d) return;
    if (history.state && history.state.k) history.replaceState({ k }, '', '?k=' + encodeURIComponent(k)); else { history.pushState({ k }, '', '?k=' + encodeURIComponent(k)); pushed = true; }
    if (!state.sel) savedView = map.getView();
    set({ sel: k });
    goMap();
    if (center !== false && d.la != null) requestAnimationFrame(() => { if (!map.focusMaker(k)) map.flyTo(d.lo, d.la, 12); });
  },
  deselect() {
    const v = savedView; savedView = null; if (v) setTimeout(() => map.setView(v), 60);
    if (pushed) history.back();                       // 戻るボタンと同じ動き
    else { history.replaceState({}, '', location.pathname); set({ sel: null }); }
  },
  more() { shown += 20; renderPanel(true); },
  popMore() { popN += 10; renderSections(); },
  refresh() { renderSections(); },
  goTip(k) { document.getElementById('sec-tips').scrollIntoView({ behavior: 'smooth' }); setTimeout(() => openTip(ctx, k), 350); },
  pickPref(j) { shown = 12; set({ pref: j, user: null, sel: null }); },
  toast(msg) {
    const e = $('toast'); e.textContent = msg; e.hidden = false;
    clearTimeout(actions._tt); actions._tt = setTimeout(() => (e.hidden = true), 2800);
  },
  async share(d) {
    const url = location.origin + location.pathname + '?k=' + encodeURIComponent(d.k);
    try {
      if (navigator.share) { await navigator.share({ title: nameOf(d), url }); return; }
      await navigator.clipboard.writeText(url); actions.toast(t('share.copied'));
    } catch (e) { /* 共有を閉じたときなど */ }
  },
  locate() {
    if (!navigator.geolocation) { actions.toast(t('locate.fail')); return; }
    navigator.geolocation.getCurrentPosition(
      p => { const u = { lat: p.coords.latitude, lon: p.coords.longitude }; set({ user: u, pref: '' }); goMap(); map.flyTo(u.lon, u.lat, 11); },
      () => actions.toast(t('locate.fail')), { timeout: 10000, maximumAge: 60000 });
  },
};

const ctx = {
  get state() { return state; }, get data() { return data; }, get shown() { return shown; }, actions, popN: () => popN, nums: () => map.nums, wide: () => !state.user && !state.pref && map.zoom() < 6.5,
  inView() {
    if (!state.user && map.zoom() < 6.5) {            // 日本全体が見えているときは、北から南の県の順(「近い順」は意味を持たないので)
      const o = Object.fromEntries(PREFS.map(([j], n) => [j, n]));
      return map.inView().sort((a, b) => (o[a.p] ?? 99) - (o[b.p] ?? 99));
    }
    const c = state.user ? { la: state.user.lat, lo: state.user.lon } : map.center();
    return map.inView().sort((a, b) => km(c.la, c.lo, a.la, a.lo) - km(c.la, c.lo, b.la, b.lo));
  },
};

// ---- 地図に出すもの ----
const visible = () => data.items.filter(d => state.types[typeOf(d).id] && (!state.pref || d.p === state.pref));
const updateMap = () => map.setItems(visible().filter(d => d.la != null));

// ---- 見た目の組み立て ----
// 地図の枠をちょうど見える位置へ(ページ内を滑らかに移動)
function goMap() { const el = isDesk() ? $('sec-explore') : $('stage'); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
// 地図へ移動して、都道府県の選択を開く
function pickPrefUI() { const s = document.getElementById('placesel'); goMap(); setTimeout(() => { if (s) { s.focus(); try { s.showPicker(); } catch (e) { /* 一部のブラウザでは開かない */ } } }, 500); }
const CJK = () => state.lang === 'ja' || state.lang === 'zh';
function renderSummary() {
  const sec = $('about-site'); if (!sec) return;
  if (!sec.dataset.ja) sec.dataset.ja = sec.innerHTML;
  if (state.lang === 'ja') { sec.innerHTML = sec.dataset.ja; return; }
  const lis = [...sec.querySelectorAll('li a')].map(a => a.getAttribute('href')), b = data ? data.items.filter(d => d.t === 'b').length : 870, s = data ? data.items.filter(d => d.t === 's').length : 1746;
  sec.replaceChildren(h('h2', { id: 'ssr-h' }, t('ssr.h')), h('p', {}, t('ssr.p1', { b: b.toLocaleString(), s: s.toLocaleString() })), h('p', {}, t('ssr.p2'), ' ', h('a', { href: 'about.html' }, t('ssr.about'))),
    h('h3', { style: 'font-size:15px;margin:14px 0 4px' }, t('ssr.pref')), h('ul', {}, lis.map((href, i) => h('li', {}, h('a', { href }, PREFS[i] ? (state.lang === 'en' ? PREFS[i][1] : prefName(PREFS[i][0])) : href)))));
}
function renderTop() {
  $('age').textContent = t('age');
  document.title = t('doc.title'); renderSummary();
  $('logo').textContent = t('app.title');
  { const ls = $('langbtn'); if (!ls.children.length) LANGS.forEach(l => ls.append(h('button', { type: 'button', 'data-l': l, lang: HTML_LANG[l], title: LANG_NAMES[l], onclick: () => setLang(l) }, h('span', { class: 'f' }, LANG_NAMES[l]), h('span', { class: 's' }, LANG_SHORT[l]))));
    [...ls.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === state.lang))); }
  $('h1').replaceChildren(phr(t('tagline'))); $('hsub').replaceChildren(phr(t('tagline.sub')));
  $('cta-go').textContent = t('hero.go'); $('cta-near').textContent = t('hero.near');
  $('cta-pref').textContent = t('hero.pref');
  ['explore', 'recent', 'popular', 'taste', 'tips', 'favs'].forEach(id => {
    $('t-' + id).textContent = id === 'explore' ? t('map.title') : t('bn.' + id);
    const tab = TABS.find(x => x.id === id); if (tab) $('i-' + id).replaceChildren(icon(tab.icon, 24)); else $('i-' + id).replaceChildren(icon('<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>', 24));
    const ym = data && data.rank ? data.rank.ym.slice(0, 4) + (CJK() ? '年' : state.lang === 'ko' ? '년 ' : '-') + data.rank.ym.slice(4, 6) + (CJK() ? '月' : state.lang === 'ko' ? '월' : '') : '';
    $('u-' + id).textContent = t('sub.' + id, { ym });
  });
  document.documentElement.lang = HTML_LANG[state.lang] || state.lang;
  { // ホーム画面に追加したときの名前を、表示言語に合わせる
    const hn = { ja: '造り手めぐり', en: 'Brewery Trail', ko: '브루어리 트레일', zh: '酒廠巡禮' }[state.lang] || '造り手めぐり';
    ['apple-mobile-web-app-title', 'application-name'].forEach(n => { const m = document.querySelector('meta[name="' + n + '"]'); if (m) m.setAttribute('content', hn); });
  }
  if (data) {
    const c = ty => data.items.filter(d => d.t === ty).length;
    $('stats').replaceChildren(phr(t('hero.stats', { b: c('b').toLocaleString(), s: c('s').toLocaleString(), m: data.items.filter(d => d.t === 's' && d.la != null).length }), ' '));
  }
  const hc = $('herocard'); if (!hc.querySelector('img')) hc.prepend(img(PHOTOS.hero, 1200), credit(PHOTOS.hero));
  const nav = $('banners'); nav.innerHTML = '';
  // 「近くの造り手」「県で選ぶ」のタイルは、上のボタンと同じ動きにする
  const tileAct = { explore: FEATURES.geolocate ? () => actions.locate() : null, pref: pickPrefUI };
  TABS.forEach(tb => nav.append(h('a', { class: 'bn2 bn-' + tb.id, href: tb.id === 'pref' ? '#sec-explore' : '#sec-' + tb.id, onclick: tileAct[tb.id] ? e => { e.preventDefault(); tileAct[tb.id](); } : null },
    icon(tb.icon, 22), h('span', { class: 'tx' }, h('b', {}, phr(t('bn.' + tb.id))), h('span', { class: 'd' }, phr(t('bn.' + tb.id + '.d')))))));
  $('foot').replaceChildren(footer(), h('a', { class: 'totop', href: '#' }, '↑ ' + t('totop')));
}
const AV = ['#17624f', '#8a4a00', '#14213a', '#3b4a9c', '#9c3b5f'];
function renderLogin() {
  const b = $('loginbtn'), a = state.account;
  if (!a) { b.className = 'tbtn'; b.removeAttribute('style'); b.textContent = t('login.btn'); b.setAttribute('aria-label', t('login.btn')); b.removeAttribute('aria-haspopup'); return; }
  const col = AV[[...a.email].reduce((x, c) => x + c.charCodeAt(0), 0) % AV.length];
  b.className = 'avatar'; b.style.setProperty('--av', col);
  b.replaceChildren(h('span', {}, (a.email[0] || '?').toUpperCase()));
  b.setAttribute('aria-label', t('login.me')); b.setAttribute('aria-haspopup', 'menu');
}
function renderLegend() {
  const box = $('legend'); box.innerHTML = '';
  const item = (code, text) => { const e = h('span', { class: 'lg' }, h('i', { class: 'mk mk-' + code }), text); e.firstChild.innerHTML = iconSvg(code, 15); return e; };
  box.append(h('b', {}, t('legend.t') + ':'), item('b', t('legend.b')), item('s', t('legend.s')),
    h('span', { class: 'lg' }, h('i', { class: 'mkc' }, '12'), t('legend.c')),
    h('span', { class: 'lg' }, h('i', { class: 'sample' }, h('i', { class: 'mk mk-s' }), h('b', { class: 'nb' }, '1')), t('legend.n')));
  box.querySelector('.sample .mk').innerHTML = iconSvg('s', 15);
}
const NEAR_KM = 50;
function computeScope() {
  const u = state.user;
  if (u && data) {
    const ps = new Set(); let best = null, bd = 1e9;
    data.items.forEach(d => { if (d.la == null) return; const k = km(u.lat, u.lon, d.la, d.lo); if (k < NEAR_KM) ps.add(d.p); if (k < bd) { bd = k; best = d; } });
    if (!ps.size && best) ps.add(best.p);
    scopeLabelText = t('scope.near') + '(' + [...ps].slice(0, 4).map(prefName).join(state.lang === 'ja' || state.lang === 'zh' ? '・' : ', ') + (ps.size > 4 ? '…' : '') + ')';
    scopeSetCache = ps; setScope(ps, scopeLabelText); return;
  }
  if (state.pref) { scopeLabelText = prefName(state.pref); scopeSetCache = new Set([state.pref]); setScope(scopeSetCache, scopeLabelText); return; }
  scopeLabelText = ''; scopeSetCache = null; setScope(null, '');
}
let scopeLabelText = '', scopeSetCache = null;
const SCOPE_SET = () => scopeSetCache;
const scoped = id => ['recent', 'popular', 'taste', 'tips'].includes(id);
function scopeTitle(id) { const base = t('bn.' + id); if (!scopeLabelText || !scoped(id)) return base; const lab = state.user ? t('scope.near') : scopeLabelText; return state.lang === 'ja' ? lab + 'の' + base : state.lang === 'zh' ? lab + '的' + base : state.lang === 'ko' ? lab + ' ' + base : base + ' · ' + lab; }
function renderTypeBar() {
  computeScope();
  ['recent', 'popular', 'taste', 'tips'].forEach(id => { const el = $('t-' + id); if (el) el.textContent = scopeTitle(id); });
}
// ビール専用の区画はビールが、日本酒専用の区画は日本酒が選ばれているときだけ出す
function applyTypeVisibility() {
  const b = !!state.types.beer, s = !!state.types.sake;
  
}
function renderChips() {
  const box = $('placebar'); if (!box) return; box.hidden = !data; box.replaceChildren();
  const sel = h('select', { id: 'placesel', class: 'chip prefsel', 'aria-label': t('place.label'), onchange: e => {
    const v = e.target.value; if (v === '__near') return; actions.pickPref(v === '__' ? null : v);
  } }, h('option', { value: '__' }, t('chip.all')), state.user ? h('option', { value: '__near' }, t('scope.near.km', { km: NEAR_KM })) : null, PREFS.map(([j]) => h('option', { value: j }, prefName(j))));
  sel.value = state.user ? '__near' : (state.pref || '__');
  box.append(h('span', { class: 'pb-l' }, '📍'), sel);
  if (FEATURES.geolocate) box.append(h('button', { class: 'chip', 'aria-pressed': String(!!state.user), onclick: () => (state.user ? actions.pickPref(null) : actions.locate()) },
    icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', 16, 2), t('locate')));
  if (scopeLabelText) box.append(h('button', { class: 'chip clr', onclick: () => actions.pickPref(null) }, '× ' + t('scope.all')));
  box.append(h('span', { class: 'pb-sep' }));
  TYPES.forEach(ty => {
    const n = data ? data.items.filter(d => d.t === ty.t && (!SCOPE_SET() || SCOPE_SET().has(d.p))).length : 0;
    box.append(h('button', { class: 'chip', 'aria-pressed': String(!!state.types[ty.id]), onclick: () => {
      const on_ = { ...state.types, [ty.id]: !state.types[ty.id] };
      if (!Object.values(on_).some(Boolean)) TYPES.forEach(o => (on_[o.id] = true));
      shown = 12; set({ types: on_ });
    } }, (() => { const e = h('i', { class: 'dot ' + ty.sprite }); e.innerHTML = iconSvg(ty.t, 15); return e; })(), h('span', {}, ty.label[state.lang] || ty.label.ja), n ? h('em', {}, n.toLocaleString()) : null));
  });
}
let panelQ = 0;
let savedView = null;
function renderPanel(keep) {
  if (!data) return;
  const body = $('pbody');
  if (!state.sel) { if (!ctx.wide()) map.numberVisible(ctx.inView().slice(0, Math.min(shown, 30))); else if (map.nums.size) map.numberVisible([]); }
  body.replaceChildren(VIEWS.explore(ctx));
  if (!keep) $('panel').scrollTop = 0;
}
function renderSections() {
  if (!data) return;
  computeScope();
  ['recent', 'popular', 'taste', 'tips', 'favs'].forEach(id => $('v-' + id).replaceChildren(VIEWS[id](ctx)));
  renderNews(ctx); renderTypeBar(); applyTypeVisibility();
}
const schedulePanel = keep => { clearTimeout(panelQ); panelQ = setTimeout(() => renderPanel(keep), 100); };   // 地図の丸の組み直しが済んでから描く

// ---- 状態が変わったとき ----
on(keys => {
  if (!data) return;
  const has = k => keys.includes(k);
  if (has('types')) { renderTypeBar(); applyTypeVisibility(); renderChips(); renderSections(); }
  if (has('pref') || has('user')) { renderTypeBar(); renderSections(); renderChips(); }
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
  if (has('lang')) { renderTop(); renderChips(); renderLegend(); renderSections(); if ($('q')) $('q').placeholder = t('search.ph'); }
  if (has('account') || has('lang')) renderLogin();
  if (has('favs') || has('votes') || has('lang')) renderSections();
  schedulePanel(has('favs') || has('votes'));
});

window.addEventListener('popstate', () => {
  const k = history.state && history.state.k;
  if (k && data.byKey.has(k)) set({ sel: k });
  else { pushed = false; if (state.sel) set({ sel: null }); }
});

// ---- 検索(名前・ひらがな・カタカナ) ----
const norm = x => String(x || '').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[\s・･\-＿_(（)）]/g, '');
let sidx = null;
const ROMA = { a:'あ',i:'い',u:'う',e:'え',o:'お',ka:'か',ki:'き',ku:'く',ke:'け',ko:'こ',sa:'さ',shi:'し',si:'し',su:'す',se:'せ',so:'そ',ta:'た',chi:'ち',ti:'ち',tsu:'つ',tu:'つ',te:'て',to:'と',na:'な',ni:'に',nu:'ぬ',ne:'ね',no:'の',ha:'は',hi:'ひ',fu:'ふ',hu:'ふ',he:'へ',ho:'ほ',ma:'ま',mi:'み',mu:'む',me:'め',mo:'も',ya:'や',yu:'ゆ',yo:'よ',ra:'ら',ri:'り',ru:'る',re:'れ',ro:'ろ',wa:'わ',wo:'を',ga:'が',gi:'ぎ',gu:'ぐ',ge:'げ',go:'ご',za:'ざ',ji:'じ',zi:'じ',zu:'ず',ze:'ぜ',zo:'ぞ',da:'だ',de:'で',do:'ど',ba:'ば',bi:'び',bu:'ぶ',be:'べ',bo:'ぼ',pa:'ぱ',pi:'ぴ',pu:'ぷ',pe:'ぺ',po:'ぽ',kya:'きゃ',kyu:'きゅ',kyo:'きょ',sha:'しゃ',shu:'しゅ',sho:'しょ',cha:'ちゃ',chu:'ちゅ',cho:'ちょ',nya:'にゃ',nyu:'にゅ',nyo:'にょ',hya:'ひゃ',hyu:'ひゅ',hyo:'ひょ',mya:'みゃ',myu:'みゅ',myo:'みょ',rya:'りゃ',ryu:'りゅ',ryo:'りょ',gya:'ぎゃ',gyu:'ぎゅ',gyo:'ぎょ',ja:'じゃ',ju:'じゅ',jo:'じょ',bya:'びゃ',byu:'びゅ',byo:'びょ',pya:'ぴゃ',pyu:'ぴゅ',pyo:'ぴょ',n:'ん' };
function romaToKana(s) {
  s = String(s).toLowerCase().replace(/[^a-z]/g, ''); if (!s) return '';
  let out = '', i = 0;
  while (i < s.length) {
    if (s[i] === s[i + 1] && !'aiueon'.includes(s[i])) { out += 'っ'; i++; continue; }
    if (s[i] === 'n' && s[i + 1] === 'n') { out += 'ん'; i += 2; continue; }
    let hit = null;
    for (const L of [3, 2, 1]) { const w = s.substr(i, L); if (ROMA[w] && !(w === 'n' && i + 1 < s.length && 'aiueoy'.includes(s[i + 1]))) { hit = w; break; } }
    if (!hit) return '';
    out += ROMA[hit]; i += hit.length;
  }
  return out;
}
function buildSearch() {
  sidx = data.items.map(d => ({ d, s: norm(nameOf(d) + ' ' + (d.b || '') + ' ' + (d.c || '') + ' ' + (d.br || []).map(b => b[0]).join(' ') + ' ' + d.p + ' ' + d.p + '県 ' + (PREFS.find(p => p[0] === d.p) || [0, ''])[1]), n: norm(nameOf(d)) }));
}
function doSearch() {
  const q = norm($('q').value), box = $('qres'); box.replaceChildren();
  if (!q) { box.hidden = true; return; }
  const kq = romaToKana($('q').value), qs = kq && kq.length >= 2 ? [q, norm(kq)] : [q];
  const hit = sidx.filter(o => qs.some(x => o.s.includes(x))).sort((a, b) => (b.n.startsWith(q) - a.n.startsWith(q)) || (a.s.indexOf(q) - b.s.indexOf(q))).slice(0, 8);
  if (!hit.length) box.append(h('li', { class: 'qn' }, t('search.none')));
  hit.forEach(o => { const d = o.d, br = (d.br || []).find(b => norm(b[0]).includes(q));
    box.append(h('li', {}, h('button', { onclick: () => { box.hidden = true; $('q').value = ''; actions.select(d.k, true); } },
      h('b', {}, nameOf(d)), h('span', {}, [t('type.' + (d.t === 'b' ? 'beer' : 'sake')), prefName(d.p), br ? br[0] : ''].filter(Boolean).join(' ・ ')))));
  });
  box.hidden = false;
}

// ---- 起動 ----
async function start() {
  renderTop();
  map = new MapView($('map'), {
    onTap(d) { if (d) actions.select(d.k, false); else if (state.sel) actions.deselect(); },
    onCluster(items) { map.fitItems(items); },
    onMove() { if (!state.sel) { shown = 12; clearTimeout(mv); mv = setTimeout(() => schedulePanel(false), 120); } },
  });
  $('cta-pref').onclick = pickPrefUI;
  $('cta-near').onclick = () => actions.locate();
  $('cta-go').onclick = e => { e.preventDefault(); goMap(); };
  $('zin').onclick = () => map.zoomCenter(0.55);
  $('zout').onclick = () => map.zoomCenter(1.8);
  $('zin').setAttribute('aria-label', t('zoom.in')); $('zout').setAttribute('aria-label', t('zoom.out'));
  try {
    data = await loadAll();
  } catch (e) { $('loading').textContent = t('err'); return; }
  $('loading').remove();
  initTaste(data.items); buildSearch();
  $('q').placeholder = t('search.ph'); $('q').setAttribute('aria-label', t('search.ph')); $('q').oninput = doSearch;
  renderTop(); renderSections();
  map.setLand(data.land);
  $('loginbtn').onclick = openAccount; renderLogin();
  initAuth({ toast: m => actions.toast(m) });
  map.setTips(new Set((data.works || []).map(o => o.k))); updateMap(); map.setFavs(state.favs);
  renderChips(); renderLegend();
  map.fitJapan(false);
  const k = new URLSearchParams(location.search).get('k');
  if (k && data.byKey.has(k)) {
    history.replaceState({ k }, '', '?k=' + encodeURIComponent(k));
    state.sel = k; map.setSelected(k);
    const d = data.byKey.get(k); if (d.la != null) map.flyTo(d.lo, d.la, 12, false);
    setTimeout(goMap, 300);
  }
  const pq = new URLSearchParams(location.search).get('pref');
  if (pq && PREFS.some(([j]) => j === pq)) { shown = 12; set({ pref: pq, sel: null }); }
  renderPanel(); setTimeout(() => renderPanel(), 600);
}
// ---- iPhoneの人にだけ出す「ホーム画面に追加」の案内(2回目の訪問から、最大3回。閉じたら二度と出さない) ----
function maybeA2hs() {
  try {
    const ua = navigator.userAgent || '';
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!ios || navigator.standalone) return;
    const key = 'bm_a2hs'; let s = {}; try { s = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { s = {}; }
    if (s.closed) return;
    if (!sessionStorage.getItem('bm_a2hs_s')) { sessionStorage.setItem('bm_a2hs_s', '1'); s.n = (s.n || 0) + 1; localStorage.setItem(key, JSON.stringify(s)); }
    if (s.n < 2 || s.n > 4) return;
    const bar = h('div', { class: 'a2hs', role: 'note', id: 'a2hs' },
      h('div', { class: 'a2t' }, h('b', {}, t('a2hs.t')), h('span', {}, t('a2hs.how'))),
      h('button', { type: 'button', 'aria-label': t('close'), onclick: () => { s.closed = true; try { localStorage.setItem(key, JSON.stringify(s)); } catch (e) { /* 保存できなくても閉じる */ } bar.remove(); } }, '×'));
    setTimeout(() => document.body.append(bar), 2500);
  } catch (e) { /* 案内が出せなくても、サイトは使える */ }
}

start().then(maybeA2hs);
