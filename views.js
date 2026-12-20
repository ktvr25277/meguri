// 画面(パネルの中身)。新しい画面は、関数を1つ作って VIEWS に登録し、config.js の TABS に足します。
import { state, toggleFav, setVote } from './store.js?v=20261213x';
import { t, prefName, pick, PREFS } from './i18n.js?v=20261213x';
import { nameOf, typeOf, km, isFresh } from './data.js?v=20261213x';
import { FEATURES, iconSvg, MAP } from './config.js?v=20261213x';
import { radar, jpPin, prefCenter, svgEl } from './viz.js?v=20261213x';
import { ready as tasteReady, oneLiner, MOODS, moodPicks, todayPick, profile, similarPicks, contrastPick, prefTaste, prefBrands, fromZ } from './taste.js?v=20261213x';
const MAP_TILES = MAP.tiles;

// ---- 小さな道具 ----
// お酒の種類の目印(絵+文字)。ビール=琥珀色のジョッキ、日本酒=青磁色のとっくり
export function typeTag(d, withText = true) {
  const e = h('span', { class: 'tt tt-' + d.t });
  e.innerHTML = iconSvg(d.t, 15);
  if (withText) e.append(document.createTextNode(t('type.' + (d.t === 'b' ? 'beer' : 'sake'))));
  return e;
}
const bigIcon = (d, n) => { const e = h('span', { class: 'bi bi-' + d.t, 'aria-hidden': 'true' }); e.innerHTML = iconSvg(d.t, 22) + (n ? '<b class="nb">' + n + '</b>' : ''); return e; };
// 文節ごとに折り返すための部品。「｜」と「(」の手前で区切り、各かたまりは途中で切らない
export function phr(str, sep = '') {
  const f = document.createDocumentFragment();
  String(str).split(/｜|(?=[(（])/).filter(Boolean).forEach((p, i) => {
    if (i && sep) f.append(sep);
    const s = document.createElement('span'); s.className = 'kp'; s.textContent = p; f.append(s);
  });
  return f;
}
export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(c)); }
  return e;
}
const ymText = y => { y = String(y); return state.lang === 'ja' || state.lang === 'zh' ? y.slice(0, 4) + '年' + +y.slice(4, 6) + '月' : state.lang === 'ko' ? y.slice(0, 4) + '년 ' + +y.slice(4, 6) + '월' : y.slice(0, 4) + '-' + y.slice(4, 6); };
const flavTags = f => (f ? f.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(o => t('flav')[o[1]]) : []);
const subText = (d, noType) => [prefName(d.p), noType ? null : t('type.' + typeOf(d).id), d.y ? ymText(d.y) : null].filter(Boolean).join(' ・ ');

export function distText(d, user) {
  if (!user || d.la == null) return '';
  const v = km(user.lat, user.lon, d.la, d.lo);
  return t('dist', { km: v < 10 ? v.toFixed(1) : Math.round(v) });
}

// この造り手が出てくる作品(豆知識)
const tipsOf = (ctx, d) => (ctx.data.works || []).filter(o => o.k === d.k);
const tipChip = (ctx, d) => tipsOf(ctx, d).length ? h('button', { class: 'tipchip', onclick: e => { e.stopPropagation(); ctx.actions.goTip(d.k); } }, '📖 ' + t('tip.has')) : null;

// 1件分の行(一覧・お気に入りで使う)
export function makerRow(d, ctx, n) {
  const ty = typeOf(d);
  const fresh = ctx.data.news && ctx.data.news.some(e => e.key === d.k && isFresh(e));
  const brandLine = d.br && d.br.length ? d.br.slice(0, 2).map(b => b[0]).join('、') : '';
  const dist = distText(d, state.user);
  return h('li', { class: 'row' },
    h('button', { class: 'nm', onclick: () => ctx.actions.select(d.k, true) },
      bigIcon(d, n),
      h('span', { class: 'tx' },
        h('b', {}, nameOf(d), fresh ? h('span', { class: 'newb s' }, 'NEW') : null),
        h('span', { class: 'sub2' }, typeTag(d), ' ' + subText(d, true) + (brandLine ? ' ・ ' + brandLine : '')))),
    tipChip(ctx, d),
    d.aw ? h('span', { class: 'awchip', title: t('aw.title', { n: d.aw.n }) }, '🏅' + d.aw.n) : null,
    dist ? h('span', { class: 'dist' }, dist) : null,
    h('button', { class: 'st' + (state.favs.has(d.k) ? ' on' : ''), 'aria-label': t('fav.aria', { n: nameOf(d) }), 'aria-pressed': String(state.favs.has(d.k)), onclick: () => toggleFav(d.k) }, state.favs.has(d.k) ? '★' : '☆'));
}

// 投票ボタン。数字は「このブラウザでの投票」(みんなの集計は、ログイン機能のあとに出ます)
// ---- 詳細ウィンドウ(タイルを押すと開く) ----
let modal = null;
function closeModal() { if (!modal) return; modal.el.remove(); document.body.classList.remove('noscroll'); document.removeEventListener('keydown', modal.key); const f = modal.from; modal = null; if (f && f.focus) f.focus(); }
export function openModal(build) {
  closeModal();
  const el = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('detail') });
  const key = e => {
    if (e.key === 'Escape') closeModal();
    else if (e.key === 'Tab') {
      const f = [...el.querySelectorAll('button,a[href]')].filter(x => x.offsetParent !== null); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !el.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    }
  };
  modal = { el, build, key, from: document.activeElement };
  el.addEventListener('click', e => { if (e.target === el) closeModal(); });
  document.addEventListener('keydown', key); document.body.classList.add('noscroll');
  document.body.append(el); renderModal();
}
function renderModal() {
  if (!modal) return;
  const keep = modal.el.querySelector('.sheetbox'); const top = keep ? keep.scrollTop : 0;
  const box = h('div', { class: 'sheetbox', role: 'document' }, h('button', { class: 'mclose', 'aria-label': t('close'), onclick: closeModal }, '✕'), modal.build());
  const act = document.activeElement; let idx = -1;
  if (keep && act && keep.contains(act)) idx = [...keep.querySelectorAll('button,a[href]')].indexOf(act);
  modal.el.replaceChildren(box); box.scrollTop = top;
  const fs = [...box.querySelectorAll('button,a[href]')];
  if (idx >= 0 && fs[idx]) fs[idx].focus(); else if (!keep) { const c = box.querySelector('.mclose'); if (c) c.focus(); }
}

export function voteRow(id, ctx) {
  return h('div', { class: 'vrow' }, [1, 2, 3].map(n => {
    const mine = state.votes[id] === n ? 1 : 0, tot = (state.totals[id] || {})[n] || 0;
    return h('button', { class: mine ? 'on' : '', onclick: () => { setVote(id, n); ctx.actions.toast(t('voted')); renderModal(); } },
      h('span', {}, t('vote.' + n)), h('b', { class: 'vc' }, String(Math.max(tot, mine))));
  }));
}

export function footer() {
  return h('div', { class: 'foot' },
    h('h3', {}, t('info.title')),
    [1, 2, 3, 4, 5].map(i => h('p', {}, t('foot.' + i))),
    h('p', {},
      h('a', { href: 'https://sakenowa.com', target: '_blank', rel: 'noopener' }, 'さけのわ'), ' / ',
      h('a', { href: 'about.html' }, t('link.about')), ' / ',
      h('a', { href: 'privacy.html' }, t('link.privacy')), ' / ',
      h('a', { href: 'contact.html' }, t('link.contact'))));
}

// ---- 画面: 探す(一覧) ----
function explore(ctx) {
  const { data, state: s } = ctx;
  const list = ctx.inView();
  const root = h('div', { class: 'view' });
  if (!s.sel) {
    if (s.pref) root.append(h('button', { class: 'prefcard', onclick: () => openModal(() => prefModal(ctx, s.pref)) }, h('b', {}, t('pref.go', { p: prefName(s.pref) })), h('span', {}, '→')));
    if (s.user) { const nd = data.items.filter(d => d.la != null && s.types[typeOf(d).id]).map(d => [km(s.user.lat, s.user.lon, d.la, d.lo), d]).sort((a, b) => a[0] - b[0])[0];
      if (nd) root.append(h('button', { class: 'nearcard', onclick: () => ctx.actions.select(nd[1].k, true) }, h('span', { class: 'nct' }, t('near.title')), h('b', {}, nameOf(nd[1])), h('span', { class: 'ncd' }, typeTag(nd[1]), ' ' + prefName(nd[1].p) + ' ・ ' + t('dist', { km: nd[0] < 10 ? nd[0].toFixed(1) : Math.round(nd[0]) })), h('small', {}, t('near.note')))); }
    if (ctx.wide()) {
      // 日本全体が見えているときは、一覧ではなく都道府県の選択にする(番号の対応が分かるようにするため)
      root.append(h('div', { class: 'lhead' }, h('b', {}, t('pref.pick.title')), h('span', { class: 'cnt' }, t('here.count', { n: list.length })), h('small', {}, t('pref.pick'))));
      const cnt = {}; list.forEach(d => (cnt[d.p] = (cnt[d.p] || 0) + 1));
      root.append(h('div', { class: 'prefs' }, PREFS.filter(([j]) => cnt[j]).map(([j]) =>
        h('button', { class: 'pf', onclick: () => ctx.actions.pickPref(j) }, h('span', {}, prefName(j)), h('em', {}, String(cnt[j]))))));
    } else {
      root.append(h('div', { class: 'lhead' }, h('b', {}, t('here.title')), h('span', { class: 'cnt' }, t('here.count', { n: list.length })), h('small', {}, t('rowhint'))));
      const ul = h('ul', { class: 'rows' });
      if (!list.length) ul.append(h('li', { class: 'empty' }, t('here.empty')));
      list.slice(0, ctx.shown).forEach(d => ul.append(makerRow(d, ctx, ctx.nums().get(d.k))));
      root.append(ul);
      if (list.length > ctx.shown) root.append(h('button', { class: 'btn more', onclick: () => ctx.actions.more() }, t('more')));
    }
    // 地図に出せていない日本酒の蔵
    const un = data.items.filter(d => d.t === 's' && d.la == null && s.types.sake && (!s.pref || d.p === s.pref));
    if (un.length) {
      const det = h('details', { class: 'unloc' }, h('summary', {}, t('unloc.title') + ' ' + un.length));
      if (!s.pref) det.append(h('p', {}, t('unloc.hint')));
      else det.append(h('ul', {}, un.map(d => h('li', {}, h('button', { onclick: () => ctx.actions.select(d.k, false) }, nameOf(d))))));
      root.append(det);
    }
  } else root.append(detail(ctx, data.byKey.get(s.sel)));
  return root;
}

// ---- 画面: 造り手の詳細 ----
function awardBox(o) {
  const by = {}; o.awards.forEach(a => { const k = a.event + ' ' + a.year; (by[k] = by[k] || []).push(a); });
  const srcs = [...new Set(o.awards.map(a => a.src))].slice(0, 3);
  return h('div', { class: 'awbox' }, h('b', {}, '🏅 ' + t('aw.title', { n: o.n })),
    h('ul', {}, Object.entries(by).sort((x, y) => y[0].slice(-4) - x[0].slice(-4)).slice(0, 6).map(([k, v]) => h('li', {}, k + ' : ' + v.length + (state.lang === 'ja' ? '件' : '')))),
    h('p', { class: 'meta' }, t('aw.src'), ' ', srcs.map((u, i) => h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, '[' + (i + 1) + ']')).reduce((a, x) => a.concat(a.length ? [' ', x] : [x]), [])));
}

// 確認できた情報(extra.json)。公式サイトなどで確かめた項目だけを出す
const LANGN = { ja: '日本語', en: 'English', ko: '한국어', zh: '中文' };
function extraBox(x) {
  const rows = [];
  if (x.est) rows.push([t('x.est'), t('x.est.v', { y: x.est })]);
  if (x.tour) rows.push([t('tour'), t('x.tour.' + x.tour)]);
  if (x.langs && x.langs.length) rows.push([t('lang'), x.langs.map(l => LANGN[l] || l).join(' / ')]);
  const note = pick({ ja: x.note, en: x.note_en || x.note });
  const srcs = (x.src || []).filter(u => /^https?:\/\//.test(u));
  if (!rows.length && !note) return h('span');
  return h('div', { class: 'xbox' },
    h('b', {}, t('x.title')),
    rows.length ? h('dl', {}, rows.map(r => [h('dt', {}, r[0]), h('dd', {}, r[1])]).flat()) : null,
    note ? h('p', {}, note) : null,
    srcs.length ? h('p', { class: 'meta' }, t('x.src') + ': ', srcs.map((u, i) => [i ? ' ・ ' : '', h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, new URL(u).hostname)]).flat(), x.ck ? '(' + t('x.ck') + ' ' + x.ck + ')' : '') : null);
}
// 呑んべぇの本音(honne.json)。掲示板の書き込みを読み、要点を自分の言葉でまとめたもの(書き込みは転載しない)
const HN = {
  ja: { t: '呑んべぇの本音', s: '日本の日本酒好きが本当に言っていること', mood: '話題の中身', items: '人気の銘柄・商品', get: '手に入りやすさ', how: 'おすすめの飲み方',
    m: '5ちゃんねるの日本酒スレッドで、この蔵の銘柄に触れた書き込み{n}件({a}〜{b})を読んで、要点をまとめました。書き込みはそのまま載せていません。好みは人それぞれです。' },
  en: { t: "Drinkers' Real Talk", s: "What Japan's sake lovers really say", mood: 'The verdict', items: 'Most talked-about', get: 'How easy to find', how: 'How they drink it',
    m: "Summarized from {n} posts mentioning this brewery on the sake threads of 5channel, Japan's largest anonymous forum ({a} to {b}). Posts are paraphrased, not quoted. Tastes vary." },
  ko: { t: '술꾼들의 속마음', s: '일본 사케 애호가들의 진짜 이야기', mood: '평가', items: '인기 술', get: '구하기 쉬운 정도', how: '추천하는 마시는 법',
    m: '일본 최대 익명 게시판 5ch의 사케 스레드에서 이 양조장의 술을 언급한 글 {n}건({a}~{b})을 읽고 요점을 정리했습니다. 글을 그대로 옮기지 않았습니다. 취향은 사람마다 다릅니다.' },
  zh: { t: '酒客真心話', s: '日本清酒愛好者的真實評價', mood: '大家怎麼說', items: '人氣酒款', get: '好不好買', how: '推薦喝法',
    m: '我們閱讀了日本最大匿名論壇5ch清酒討論串中提到這家酒造的{n}則留言({a}～{b})，整理出重點。未直接轉載留言。口味因人而異。' },
};
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function ym(s) {
  const [y, m] = (s || '').split('-').map(Number);
  if (!y || !m) return s || '';
  return state.lang === 'en' ? MON[m - 1] + ' ' + y : state.lang === 'ko' ? y + '년 ' + m + '월' : y + '年' + m + '月';
}
function honneBox(o) {
  const L = HN[state.lang] || HN.ja;
  const rows = ['mood', 'items', 'get', 'how'].map(f => [L[f], pick(o[f])]).filter(r => r[1]);
  if (!rows.length) return h('span');
  return h('div', { class: 'xbox hnbox' },
    h('b', {}, '🍶 ' + L.t),
    h('p', { class: 'meta hnsub' }, L.s),
    h('dl', {}, rows.map(r => [h('dt', {}, r[0]), h('dd', {}, r[1])]).flat()),
    h('p', { class: 'meta' }, L.m.replace('{n}', o.n).replace('{a}', ym(o.from)).replace('{b}', ym(o.to))));
}
function detail(ctx, d) {
  const root = h('div', { class: 'detail' });
  if (!d) return root;
  root.append(h('button', { class: 'back', onclick: () => ctx.actions.deselect() }, '← ' + t('back')));
  root.append(h('h2', {}, nameOf(d)));
  if (d.b) root.append(h('div', { class: 'co' }, d.c));
  root.append(h('p', { class: 'meta' }, typeTag(d), ' ' + subText(d, true) + (d.y ? ' ' + t('open') : '')));
  if (tipsOf(ctx, d).length) root.append(h('p', { class: 'meta' }, tipChip(ctx, d)));
  if (d.aw) root.append(awardBox(d.aw));
  if (d.t === 's' && d.la != null) root.append(h('div', { class: 'tags' }, h('span', { class: 'tag' }, t('loc.est'))));
  root.append(h('p', { class: 'meta' }, t('check')));
  if (d.a) root.append(h('p', { class: 'meta' }, d.a));
  if (d.hn) root.append(honneBox(d.hn));
  if (d.x) root.append(extraBox(d.x));
  const q = d.t === 's' ? encodeURIComponent(d.c + ' ' + d.p) : d.la != null ? d.la + ',' + d.lo : '';
  root.append(h('div', { class: 'acts' },
    h('button', { class: 'btn' + (state.favs.has(d.k) ? ' amber' : ''), onclick: () => toggleFav(d.k) }, state.favs.has(d.k) ? t('fav.on') : t('fav.add')),
    (d.u || (d.x && d.x.site)) && !/facebook\.com|instagram\.com/.test(d.u || d.x.site) ? h('a', { class: 'btn', href: d.u || d.x.site, target: '_blank', rel: 'noopener noreferrer' }, t('site')) : null,
    q ? h('a', { class: 'btn', href: 'https://www.google.com/maps/search/?api=1&query=' + q, target: '_blank', rel: 'noopener noreferrer' }, t('gmap')) : null,
    FEATURES.share ? h('button', { class: 'btn', onclick: () => ctx.actions.share(d) }, t('share')) : null));
  root.append(h('p', { class: 'meta hintfav' }, '☆ ' + t('hint.fav')));
  if (d.t === 's' && d.br && d.br.length) {
    root.append(h('h3', {}, t('brands')));
    root.append(h('ul', { class: 'brands' }, d.br.map(b => h('li', {}, h('b', {}, b[0]), flavTags(b[1]).map(f => h('span', { class: 'ft' }, f))))));
  }
  tipsOf(ctx, d).forEach(o => root.append(h('div', { class: 'tiplink' },
    h('b', {}, '📖 ' + t(o.cat === 'story' ? 'tip.in.story' : 'tip.in')),
    h('p', {}, '「' + pick({ ja: o.title, en: o.title_en }) + '」(' + pick({ ja: o.kind, en: o.kind_en }) + ')'),
    h('p', { class: 'sm' }, pick({ ja: o.text, en: o.text_en }).slice(0, 70) + '…'),
    h('button', { class: 'btn amber', onclick: () => ctx.actions.goTip(o.id) }, t('tip.see')))));
  root.append(h('div', { class: 'vote' }, h('b', {}, t('vote.q')), voteRow('m:' + d.k, ctx), h('p', { class: 'meta' }, t('vote.note'))));
  root.append(h('p', { class: 'meta rep' }, h('a', { href: 'contact.html?t=error&k=' + encodeURIComponent(d.k) + '&n=' + encodeURIComponent(nameOf(d)), target: '_blank', rel: 'noopener' }, t('report.err'))));
  return root;
}

// ---- 画面: 人気 ----
function mapBtn(ctx, d) {
  return d.la != null
    ? h('button', { class: 'btn amber', onclick: () => { closeModal(); ctx.actions.select(d.k, true); } }, t('pop.seemap'))
    : h('button', { class: 'btn amber', onclick: () => { closeModal(); ctx.actions.pickPref(d.p); document.getElementById('sec-explore').scrollIntoView({ behavior: 'smooth' }); } }, t('pref.map', { p: prefName(d.p) }));
}
const centerOf = (ctx, d) => (d.la != null ? [d.la, d.lo] : prefCenter(ctx.data.items, d.p) || [36, 138]);
const keyline = () => h('div', { class: 'keyline' }, svgEl(radar([0.5, 0.4, 0.2, 0.3, 0.2, 0.55], 44)), h('span', {}, t('key.radar')));

// 銘柄のタイル(人気・気分・おすすめで共通)。o = { n:銘柄名, d:蔵, f:6つの味, s:点数, r:順位 }
export function brandTile(ctx, o) {
  const d = o.d, f = o.f && o.f.length === 6 ? o.f : null, c = centerOf(ctx, d);
  const voted = state.votes['b:' + o.n + ':' + d.k];
  const face = h('span', { class: 't2-face' },
    o.r ? h('span', { class: 't2-rank' }, String(o.r), h('small', {}, ({ ja: '位', ko: '위', zh: '名' })[state.lang] || '')) : h('span', { class: 't2-ico' }, svgEl(iconSvg(d.t, 34))),
    f ? svgEl(radar(f, 76)) : null);
  const body = h('span', { class: 't2-body' },
    h('span', { class: 't2-name' }, o.n), h('span', { class: 't2-kura' }, nameOf(d)),
    h('span', { class: 't2-meta' }, svgEl(jpPin(ctx.data.land, c[0], c[1], 34)), h('span', {}, prefName(d.p)), o.s ? h('span', { class: 't2-sc' }, '★ ' + o.s.toFixed(2)) : null),
    f ? h('span', { class: 't2-tags' }, flavTags(f).map(x => h('i', {}, x))) : null,
    f ? h('span', { class: 't2-one' }, oneLiner(f)) : null);
  return h('button', { class: 'tile2 ' + (d.t === 'b' ? 'tb' : 'ts'), onclick: () => openModal(() => brandModal(ctx, o)) }, face, body,
    voted ? h('span', { class: 'vd' }, '✓ ' + t('voted.mark')) : null);
}
function brandModal(ctx, o) {
  const d = o.d, FL = t('flav'), f = o.f && o.f.length === 6 ? o.f : null;
  const head = h('div', { class: 'm2-face' + (d.t === 'b' ? ' tb' : '') }, o.r ? h('span', { class: 'm2-rank' }, t('pop.rank', { n: o.r })) : null, f ? svgEl(radar(f, 230, FL)) : svgEl(iconSvg(d.t, 60)));
  const bars = f ? h('div', { class: 'fbars' }, FL.map((L, i) => h('div', { class: 'fb' }, h('span', {}, L), h('i', {}, h('u', { style: 'width:' + Math.round(Math.min(1, f[i] / 0.7) * 100) + '%' })), h('em', {}, f[i].toFixed(2))))) : null;
  return h('div', { class: 'mbody' }, head,
    h('h3', {}, o.n),
    h('p', { class: 'meta' }, typeTag(d), ' ' + nameOf(d) + ' (' + prefName(d.p) + ')'),
    f ? h('p', { class: 'oneline' }, oneLiner(f)) : null,
    o.s ? h('p', { class: 'score' }, h('span', {}, t('pop.score')), h('b', {}, o.s.toFixed(2)), h('em', {}, ' / 5'), h('i', { class: 'bar' }, h('u', { style: 'width:' + Math.round(o.s / 5 * 100) + '%' }))) : null,
    bars,
    h('p', { class: 'votehd' }, t('pop.votes')), voteRow('b:' + o.n + ':' + d.k, ctx),
    h('div', { class: 'acts2' }, mapBtn(ctx, d), tipChip(ctx, d)),
    d.la == null ? h('p', { class: 'meta' }, t('nomap')) : null,
    h('p', { class: 'meta' }, t('pop.src')));
}
function popularSake(ctx) {
  const { data } = ctx, root = h('div', { class: 'view' });
  if (data.rank) {
    root.append(keyline());
    const box = h('div', { class: 'tiles2' });
    const P = SCOPE, top = data.rank.top.filter(o => { const d = data.byKey.get(o.k); return d && (!P || P.has(d.p)); });
    if (P && !top.length) { root.append(h('p', { class: 'lead' }, t('pop.pref.none', { p: SCOPE_LABEL }))); const bs = [...P].flatMap(p => prefBrands(p, Math.ceil(4 / P.size))).slice(0, 4); if (bs.length) root.append(h('div', { class: 'tiles2' }, bs.map(b => brandTile(ctx, b)))); }
    top.slice(0, ctx.popN()).forEach(o => { const d = data.byKey.get(o.k); if (d) box.append(brandTile(ctx, { n: o.n, d, f: o.f, s: o.s, r: o.r })); });
    root.append(box);
    if (top.length > ctx.popN()) root.append(h('button', { class: 'btn more', onclick: () => ctx.actions.popMore() }, t('pop.more')));
    if (P && top.length) root.append(h('p', { class: 'lead' }, t('pop.pref.note')));
  }
  return root;
}

// ---- 画面: 味で選ぶ ----
let moodSel = 'fruity';
function taste(ctx) {
  const { data } = ctx, root = h('div', { class: 'view' });
  if (!state.types.sake) { root.append(h('p', { class: 'lead' }, t('taste.nobeer'))); return root; }
  if (!tasteReady()) return root;
  const P = SCOPE, tp = todayPick(P);
  if (P && !tp) { root.append(h('p', { class: 'lead' }, t('scope.none', { p: SCOPE_LABEL }))); return root; }
  if (tp) root.append(h('div', { class: 'today' }, h('div', { class: 'tdt' }, h('b', {}, t('taste.today')), h('span', {}, t('taste.today.d'))), h('div', { class: 'tiles2 one' }, brandTile(ctx, tp))));
  root.append(h('p', { class: 'lead' }, t('taste.pick')),
    h('div', { class: 'moods', role: 'group' }, MOODS.map(m => h('button', { class: 'mood' + (m.id === moodSel ? ' on' : ''), 'aria-pressed': String(m.id === moodSel), onclick: () => { moodSel = m.id; ctx.actions.refresh(); } },
      h('b', {}, t('mood.' + m.id)), h('span', {}, t('mood.' + m.id + '.d'))))));
  root.append(h('div', { class: 'tiles2' }, moodPicks(moodSel, 8, P).map(b => brandTile(ctx, b))));
  root.append(h('p', { class: 'lead' }, t('taste.note') + ' ' + t('taste.src')));
  return root;
}

// ---- 県ごとの特集(「この県で飲むなら」) ----
export function prefModal(ctx, p) {
  const { data } = ctx, FL = t('flav');
  const nb = data.items.filter(d => d.t === 'b' && d.p === p).length, ns = data.items.filter(d => d.t === 's' && d.p === p).length;
  const root = h('div', { class: 'mbody' }, h('p', { class: 'mrank' }, t('pref.counts', { b: nb, s: ns })), h('h3', {}, t('pref.title', { p: prefName(p) })));
  const pt = prefTaste(p);
  if (pt) {
    const x = [pt.hi >= 0 ? t('pref.hi', { a: FL[pt.hi] }) : '', pt.lo >= 0 ? t('pref.lo', { a: FL[pt.lo] }) : ''].filter(Boolean).join(state.lang === 'ja' || state.lang === 'zh' ? '、' : ', ');
    root.append(h('div', { class: 'ptaste' }, svgEl(radar(pt.f, 170, FL)), x ? h('p', {}, t('pref.tend', { x })) : h('p', {}, t('tx.plain'))));
    const bs = prefBrands(p, 4);
    if (bs.length) root.append(h('h4', { class: 'sh4' }, t('pref.brands')), h('div', { class: 'tiles2' }, bs.map(b => brandTile(ctx, b))));
  } else if (ns) root.append(h('p', { class: 'meta' }, t('pref.none')));
  const old = data.items.filter(d => d.t === 'b' && d.p === p && d.y).sort((a, b) => String(a.y).localeCompare(String(b.y))).slice(0, 3);
  if (old.length) root.append(h('h4', { class: 'sh4' }, t('pref.old')), h('ul', { class: 'oldb' }, old.map(d =>
    h('li', {}, h('button', { onclick: () => { closeModal(); ctx.actions.select(d.k, true); } }, h('b', {}, nameOf(d)), h('span', {}, t('pref.open', { y: String(d.y).slice(0, 4) })))))));
  root.append(h('div', { class: 'acts2' }, h('button', { class: 'btn amber', onclick: () => { closeModal(); ctx.actions.pickPref(p); document.getElementById('sec-explore').scrollIntoView({ behavior: 'smooth' }); } }, t('pref.map', { p: prefName(p) }))));
  root.append(h('p', { class: 'meta' }, t('taste.src')));
  return root;
}

// 豆知識に出てくる造り手の場所(文字+小さな地図)。押すと、上の大きな地図がそこへ寄ります。
function whereBox(ctx, o) {
  const d = o.k && ctx.data.byKey.get(o.k);
  if (!d) return null;
  const box = h('div', { class: 'where' }, h('p', { class: 'wh' }, typeTag(d), ' ', h('b', {}, nameOf(d)), ' ' + prefName(d.p)));
  if (d.la != null && window.L) {
    const el = h('div', { class: 'mini', role: 'button', tabindex: '0', 'aria-label': t('pop.seemap') });
    box.append(el, h('p', { class: 'mn' }, t('tips.mapnote') + ' ・ 地理院タイル'));
    const go = () => ctx.actions.select(d.k, true);
    el.addEventListener('click', go); el.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    const io = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return; io.disconnect();
      const L = window.L, mm = L.map(el, { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, touchZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false }).setView([d.la, d.lo], 9);
      L.tileLayer(MAP_TILES, { maxNativeZoom: 18, maxZoom: 18 }).addTo(mm);
      L.marker([d.la, d.lo], { icon: L.divIcon({ html: iconSvg(d.t, 17), className: 'mk mk-' + d.t, iconSize: [30, 30], iconAnchor: [15, 15] }), interactive: false }).addTo(mm);
    });
    io.observe(el);
  }
  return box;
}

// ---- 画面: 豆知識 ----
function tipModal(ctx, o) {
  const d = o.k && ctx.data.byKey.get(o.k);
  return h('div', { class: 'mbody' },
    o.art ? h('img', { class: 'martc', src: o.art, alt: '' }) : null,
    h('p', { class: 'mrank' }, pick({ ja: o.kind, en: o.kind_en })), h('h3', {}, pick({ ja: o.title, en: o.title_en })),
    h('p', { class: 'meta' }, t(o.cat === 'story' ? 'tips.maker' : 'tips.drink') + ': ' + pick({ ja: o.drink, en: o.drink_en })),
    whereBox(ctx, o),
    h('p', {}, pick({ ja: o.text, en: o.text_en })),
    h('p', { class: 'src' }, t('tips.src') + ': ', h('a', { href: o.url, target: '_blank', rel: 'noopener noreferrer' }, o.src), ' (' + t('tips.date') + ' ' + o.date + ')'),
    d ? h('div', { class: 'acts2' }, mapBtn(ctx, d)) : null, d && d.la == null ? h('p', { class: 'meta' }, t('nomap')) : null);
}
export function openTip(ctx, ref) { const o = ctx.data.works.find(x => x.id === ref) || ctx.data.works.find(x => x.k === ref); if (o) openModal(() => tipModal(ctx, o)); }
let tipN = 8;
function tips(ctx) {
  const { data } = ctx, root = h('div', { class: 'view' });
  if (!data.works.length) root.append(h('p', { class: 'lead' }, t('tips.none')));
  const box = h('div', { class: 'tiles2', id: 'tiles-tips' });
  const works = data.works.filter(o => { const d = o.k && data.byKey.get(o.k); return !SCOPE || (d && SCOPE.has(d.p)); });
  if (SCOPE && !works.length) root.append(h('p', { class: 'lead' }, t('scope.none', { p: SCOPE_LABEL })));
  works.slice(0, tipN).forEach(o => {
    const d = o.k && data.byKey.get(o.k);
    box.append(h('button', { class: 'tile2 tip ' + (d && d.t === 'b' ? 'tb' : 'ts'), id: 'tip-' + o.id, onclick: () => openTip(ctx, o.id) },
      h('span', { class: 't2-face art' }, o.art ? h('img', { src: o.art, alt: '', loading: 'lazy' }) : h('span', { class: 't2-ico' }, svgEl(iconSvg(d ? d.t : 's', 40)))),
      h('span', { class: 't2-body' }, h('span', { class: 't2-name' }, phr(pick({ ja: o.title, en: o.title_en }))), h('span', { class: 't2-kura' }, phr(pick({ ja: o.kind, en: o.kind_en }))),
        h('span', { class: 't2-meta' }, d ? h('span', {}, prefName(d.p)) : null), h('span', { class: 't2-one' }, phr(pick({ ja: o.drink, en: o.drink_en }))))));
  });
  if (works.length <= tipN) box.append(h('div', { class: 'tile2 fill' }, h('span', { class: 't2-body' }, h('span', { class: 't2-name' }, phr(t('tips.more'))), h('span', { class: 't2-kura' }, phr(t('tips.more.d'))))));
  root.append(box);
  if (works.length > tipN) root.append(h('button', { class: 'btn more', onclick: () => { tipN += 8; const el = document.getElementById('v-tips'); if (el) el.replaceChildren(tips(ctx)); } }, t('more') + ' (' + (works.length - tipN) + ')'));
  return root;
}

// ---- 画面: お気に入り ----
function favs(ctx) {
  const { data } = ctx, root = h('div', { class: 'view' });
  const arr = data.items.filter(d => state.favs.has(d.k));
  const gl = h('ol', { class: 'guide' }, [1, 2, 3].map(i => h('li', {}, h('b', {}, t('guide.' + i)), h('span', {}, t('guide.' + i + '.d')))));
  if (arr.length) root.append(h('details', { class: 'guidebox' }, h('summary', {}, t('guide.how')), gl)); else root.append(gl);
  const ul = h('ul', { class: 'rows' });
  if (!arr.length) ul.append(h('li', { class: 'empty' }, t('favs.none'))); else arr.forEach(d => ul.append(makerRow(d, ctx)));
  root.append(ul, similar(ctx, arr));
  return root;
}
function similar(ctx, arr) {
  const box = h('div', { class: 'sim-box' }), FL = t('flav');
  const ents = [];
  arr.filter(d => d.t === 's').forEach(d => { const v = (d.br || []).filter(b => b[1]); v.forEach(b => ents.push({ f: b[1], w: 1 / v.length })); });
  Object.entries(state.votes).forEach(([id, v]) => {
    if (!id.startsWith('b:')) return; const r = id.slice(2), i = r.lastIndexOf(':'); const d = ctx.data.byKey.get(r.slice(i + 1)), b = d && (d.br || []).find(x => x[0] === r.slice(0, i));
    if (b && b[1]) ents.push({ f: b[1], w: v === 1 ? 2 : v === 2 ? 0.5 : -2 });
  });
  const P = tasteReady() ? profile(ents) : null;
  if (!P) { box.append(h('p', {}, t('sim.lead')), h('p', {}, t('sim.none'))); return box; }
  const ex = new Set(arr.map(d => d.k)), mine = fromZ(P.m);
  box.append(h('h3', { class: 'sh3' }, t('fav.profile')), h('div', { class: 'ptaste' }, svgEl(radar(mine, 170, FL)), h('p', {}, oneLiner(mine) + '。', h('br'), h('small', {}, t('fav.profile.d')))));
  box.append(h('h3', { class: 'sh3' }, t('fav.near')), h('div', { class: 'tiles2' }, similarPicks(P, ex, 6).map(b => brandTile(ctx, b))));
  const c = contrastPick(P, ex);
  if (c) box.append(h('h3', { class: 'sh3' }, t('fav.diff')), h('p', { class: 'lead' }, t('fav.diff.lead') + ' ' + t(c.up ? 'fav.diff.up' : 'fav.diff.down', { a: FL[c.axis] })), h('div', { class: 'tiles2 one' }, brandTile(ctx, c)));
  return box;
}

// ---- 画面: 新しい醸造所(ビール) ----
const openYm = y => y && y.length >= 6 ? t('recent.ym', { y: y.slice(0, 4), m: String(+y.slice(4, 6)) }) : '';
function recent(ctx) {
  const { data } = ctx, root = h('div', { class: 'view' }), P = SCOPE;
  if (!state.types.beer) { root.append(h('p', { class: 'lead' }, t('recent.nosake'))); return root; }
  const arr = data.items.filter(d => d.t === 'b' && (!P || P.has(d.p)) && d.y && /^\d{6}$/.test(d.y) && d.y <= new Date().toISOString().slice(0, 7).replace('-', '')).sort((a, b) => b.y.localeCompare(a.y)).slice(0, 8);
  if (!arr.length) { root.append(h('p', { class: 'lead' }, t('scope.none', { p: SCOPE_LABEL }))); return root; }
  const box = h('div', { class: 'tiles2' });
  arr.forEach(d => box.append(h('button', { class: 'tile2 rec', onclick: () => ctx.actions.select(d.k, true) },
    h('span', { class: 't2-body' },
      h('span', { class: 't2-name' }, phr(nameOf(d))),
      h('span', { class: 't2-kura' }, typeTag(d), ' ' + prefName(d.p)),
      h('span', { class: 'rec-ym' }, openYm(d.y)),
      null))));
  root.append(box, h('p', { class: 'lead' }, t('recent.note')));
  return root;
}

// ---- トップの新着帯(追加から14日だけ出る) ----
// ---- 表示する場所(全国 / 県 / 現在地周辺)。下の区画はこの範囲だけを出す ----
let SCOPE = null, SCOPE_LABEL = '';
export function setScope(set, label) { SCOPE = set; SCOPE_LABEL = label || ''; }
export function renderNews(ctx) {
  const el = document.getElementById('newsbar'); if (!el) return;
  const list = (ctx.data.news || []).filter(isFresh).slice(0, 4);
  if (!list.length) { el.hidden = true; el.replaceChildren(); return; }
  el.hidden = false;
  el.replaceChildren(h('b', { class: 'newb' }, 'NEW'), h('ul', {}, list.map(e => h('li', {}, h('span', { class: 'nd' }, e.date.slice(5).replace('-', '/')), ' ' + (state.lang === 'en' && e.title_en ? e.title_en : e.title)))), h('a', { href: 'updates.html' }, t('news.all') + ' ›'));
}
// ---- 画面: ビールの人気(みんなの投票+はじめの目安) ----
function beerRank(ctx) {
  const { data } = ctx, root = h('div', { class: 'view' });
  const rows = [];
  for (const [id, c] of Object.entries(state.totals || {})) {
    if (!id.startsWith('m:')) continue;
    const d = data.byKey.get(id.slice(2)); if (!d || d.t !== 'b' || (SCOPE && !SCOPE.has(d.p))) continue;
    const like = c[1] || 0, all = (c[1] || 0) + (c[2] || 0) + (c[3] || 0);
    if (like > 0 && all >= 3) rows.push({ d, like, all });
  }
  rows.sort((a, b) => b.like - a.like || (b.like / b.all) - (a.like / a.all));
  if (rows.length) {
    root.append(h('p', { class: 'votehd' }, t('brank.votes')));
    const box = h('div', { class: 'tiles2' });
    rows.slice(0, 8).forEach((o, i) => box.append(h('button', { class: 'tile2 rec', onclick: () => ctx.actions.select(o.d.k, true) },
      h('span', { class: 't2-body' }, h('span', { class: 'rec-ym' }, (i + 1) + t('brank.rank')), h('span', { class: 't2-name' }, phr(nameOf(o.d))),
        h('span', { class: 't2-kura' }, typeTag(o.d), ' ' + prefName(o.d.p)), h('span', { class: 't2-one' }, t('brank.like', { n: o.like, a: o.all }))))));
    root.append(box);
  } else root.append(h('p', { class: 'lead' }, t('brank.empty')));
  const seed = (data.seed || []).filter(o => { const d = data.byKey.get(o.k); return d && (!SCOPE || SCOPE.has(d.p)); }).slice(0, 8);
  if (SCOPE && !rows.length && !seed.length) { root.replaceChildren(h('p', { class: 'lead' }, t('scope.none', { p: SCOPE_LABEL }))); return root; }
  if (seed.length) {
    root.append(h('p', { class: 'votehd' }, t('brank.seed')));
    const box = h('div', { class: 'tiles2' });
    seed.forEach(o => { const d = data.byKey.get(o.k); box.append(h('button', { class: 'tile2 rec', onclick: () => ctx.actions.select(d.k, true) },
      h('span', { class: 't2-body' }, h('span', { class: 't2-name' }, phr(nameOf(d))), h('span', { class: 't2-kura' }, typeTag(d), ' ' + prefName(d.p)),
        h('span', { class: 'rec-ym' }, t('brank.aw', { n: o.n })), h('span', { class: 't2-one' }, t('brank.src', { e: [...new Set(o.awards.map(a => a.event))].slice(0, 2).join('・') }))))); });
    root.append(box, h('p', { class: 'lead' }, t('brank.seed.note')));
  }
  return root;
}
function popular(ctx) {
  const root = h('div', { class: 'view' }), b = !!state.types.beer, s = !!state.types.sake, both = b && s;
  if (b) { if (both) root.append(h('h3', { class: 'sh4' }, t('pop.sub.beer'))); root.append(beerRank(ctx)); }
  if (s) { if (both) root.append(h('h3', { class: 'sh4' }, t('pop.sub.sake'))); root.append(popularSake(ctx)); }
  return root;
}
export const VIEWS = { explore, recent, popular, taste, tips, favs };
