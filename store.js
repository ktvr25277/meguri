// 状態の置き場。画面の部品は on() で変更を受け取ります。
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
let lang = 'ja';
try { const s = localStorage.getItem('bm_lang'); if (s) lang = s; else { const nl = (navigator.language || 'ja').toLowerCase(); lang = /^ja/.test(nl) ? 'ja' : /^ko/.test(nl) ? 'ko' : /^zh/.test(nl) ? 'zh' : 'en'; } if (!['ja', 'en', 'ko', 'zh'].includes(lang)) lang = 'ja'; } catch (e) {}

export const state = {
  lang,
  favs: new Set(LS.get('bm_fav', [])),
  votes: LS.get('bm_vote', {}),
  types: { beer: true, sake: true },   // 表示するお酒の種類
  pref: '',                            // 都道府県の絞り込み('' は全国)
  sel: null,                           // 選んだ造り手のキー
  tab: 'explore',
  sheet: 'peek',                       // peek | half | full
  user: null,                          // 現在地 {lat, lon}
};

export const hooks = { fav: null, vote: null };   // ログインしているとき、保存先へ送る係(auth.js が入れる)
state.totals = {};                                 // みんなの投票数 { 投票ID: {1:n,2:n,3:n} }
state.account = null;                              // ログイン中の {email}
const subs = new Set();
export const on = f => { subs.add(f); return () => subs.delete(f); };
export function set(patch) {
  const keys = Object.keys(patch);
  Object.assign(state, patch);
  subs.forEach(f => f(keys));
}
export function toggleFav(k) {
  state.favs.has(k) ? state.favs.delete(k) : state.favs.add(k);
  LS.set('bm_fav', [...state.favs]);
  hooks.fav && hooks.fav(k, state.favs.has(k));
  subs.forEach(f => f(['favs']));
}
export function setVote(id, n) {
  if (state.votes[id] === n) delete state.votes[id]; else state.votes[id] = n;
  LS.set('bm_vote', state.votes);
  hooks.vote && hooks.vote(id, state.votes[id] || null);
  subs.forEach(f => f(['votes']));
}
export function setLang(l) {
  state.lang = l;
  try { localStorage.setItem('bm_lang', l); } catch (e) {}
  subs.forEach(f => f(['lang']));
}

// サーバーから受け取った内容を反映する
export function applyRemote({ favs, votes, totals, account }) {
  if (favs) { state.favs = new Set(favs); LS.set('bm_fav', [...state.favs]); }
  if (votes) { state.votes = votes; LS.set('bm_vote', votes); }
  if (totals) state.totals = totals;
  if (account !== undefined) state.account = account;
  subs.forEach(f => f(['favs', 'votes', 'account']));
}
