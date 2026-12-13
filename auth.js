// ログイン(Supabase)。メールに届くリンクを押すだけのログイン方式です。パスワードは使いません。
// 画面側とのやりとり: initAuth() / openAccount() / state.account。キーは公開前提の「publishable key」です(行ごとの権限設定で守っています)。
import { state, hooks, applyRemote, on } from './store.js?v=20261213r';
import { t } from './i18n.js?v=20261213r';
import { h, openModal } from './views.js?v=20261213r';

const URL = 'https://surnaxsfkafqrdzduvgy.supabase.co', KEY = 'sb_publishable_J8hM6iSwJongExZ26vMPMg_KSRRPjZf';
let sess = null, toast = () => {};
try { sess = JSON.parse(localStorage.getItem('bm_sb') || 'null'); } catch (e) {}
const save = () => { try { sess ? localStorage.setItem('bm_sb', JSON.stringify(sess)) : localStorage.removeItem('bm_sb'); } catch (e) {} };
const hd = () => ({ apikey: KEY, 'Content-Type': 'application/json', ...(sess ? { Authorization: 'Bearer ' + sess.access_token } : {}) });

async function api(path, opt = {}) {
  const r = await fetch(URL + path, { ...opt, headers: { ...hd(), ...(opt.headers || {}) } });
  if (r.status === 401 && sess && !opt._retry) { if (await refresh()) return api(path, { ...opt, _retry: 1 }); }
  return r;
}
async function refresh() {
  if (!sess || !sess.refresh_token) return false;
  try {
    const r = await fetch(URL + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: sess.refresh_token }) });
    if (!r.ok) { sess = null; save(); applyRemote({ account: null }); return false; }
    const j = await r.json(); sess = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Math.floor(Date.now() / 1000) + (j.expires_in || 3600) }; save(); return true;
  } catch (e) { return false; }
}
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (p.get('error_description')) { history.replaceState({}, '', location.pathname + location.search); toast(t('login.err')); return; }
  if (!p.get('access_token')) return;
  sess = { access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_at: Math.floor(Date.now() / 1000) + Number(p.get('expires_in') || 3600) };
  save(); history.replaceState({}, '', location.pathname + location.search);
}
async function loadTotals() {
  try {
    const r = await fetch(URL + '/rest/v1/rpc/vote_counts', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' });
    if (!r.ok) return null; const o = {};
    (await r.json()).forEach(x => { (o[x.vote_id] = o[x.vote_id] || {})[x.v] = Number(x.n); }); return o;
  } catch (e) { return null; }
}
async function syncUp() {
  // この端末にある☆・投票と、保存済みの内容をひとつにまとめる(どちらも消さない)
  const [fr, vr] = await Promise.all([api('/rest/v1/favorites?select=k'), api('/rest/v1/votes?select=vote_id,v')]);
  if (!fr.ok || !vr.ok) return;
  const sf = (await fr.json()).map(x => x.k), sv = {}; (await vr.json()).forEach(x => (sv[x.vote_id] = x.v));
  const favs = new Set([...sf, ...state.favs]), votes = { ...state.votes, ...sv };
  const newF = [...favs].filter(k => !sf.includes(k)), newV = Object.keys(votes).filter(id => sv[id] !== votes[id]);
  const up = { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } };
  if (newF.length) await api('/rest/v1/favorites', { ...up, body: JSON.stringify(newF.map(k => ({ k }))) });
  if (newV.length) await api('/rest/v1/votes', { ...up, body: JSON.stringify(newV.map(id => ({ vote_id: id, v: votes[id] }))) });
  applyRemote({ favs: [...favs], votes, totals: (await loadTotals()) || undefined });
}
async function whoami() {
  const r = await api('/auth/v1/user'); if (!r.ok) return null; const j = await r.json(); return j.email ? { email: j.email } : null;
}
export async function initAuth(o) {
  toast = o.toast;
  readHash();
  const tot = await loadTotals(); if (tot) applyRemote({ totals: tot });
  if (sess) {
    if (sess.expires_at < Date.now() / 1000 + 60) await refresh();
    const me = sess && await whoami();
    if (me) { applyRemote({ account: me }); await syncUp(); toast(t('login.ok')); } else { sess = null; save(); }
  }
  hooks.fav = async (k, on_) => {
    if (!sess) return;
    if (on_) await api('/rest/v1/favorites', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ k }) });
    else await api('/rest/v1/favorites?k=eq.' + encodeURIComponent(k), { method: 'DELETE' });
  };
  hooks.vote = async (id, n) => {
    if (sess) {
      if (n) await api('/rest/v1/votes', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ vote_id: id, v: n }) });
      else await api('/rest/v1/votes?vote_id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
    }
    const tt = await loadTotals(); if (tt) applyRemote({ totals: tt });
  };
}
async function sendLink(email) {
  const r = await fetch(URL + '/auth/v1/otp?redirect_to=' + encodeURIComponent(location.origin + '/'), { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, create_user: true }) });
  return r.ok;
}
async function logout() {
  try { await api('/auth/v1/logout', { method: 'POST' }); } catch (e) {}
  sess = null; save(); applyRemote({ account: null }); toast(t('login.out'));
}
function accountMenu() {
  const old = document.querySelector('.amenu'); if (old) { old.remove(); return; }
  const m = h('div', { class: 'amenu', role: 'menu' },
    h('p', { class: 'am-mail' }, state.account.email),
    h('a', { href: '#sec-favs', role: 'menuitem', onclick: () => m.remove() }, '☆ ' + t('menu.favs') + ' ' + state.favs.size),
    h('button', { role: 'menuitem', onclick: async () => { m.remove(); await logout(); } }, t('login.logout')));
  document.querySelector('.top').append(m);
  setTimeout(() => document.addEventListener('click', function f(e) { if (!m.contains(e.target) && e.target.id !== 'loginbtn' && !e.target.closest('#loginbtn')) { m.remove(); document.removeEventListener('click', f); } }), 0);
}
export function openAccount() {
  if (state.account) { accountMenu(); return; }
  openModal(() => {
    const box = h('div', { class: 'mbody' });
    if (state.account) {
      box.append(h('h3', {}, t('login.in')), h('p', {}, state.account.email), h('p', { class: 'meta' }, t('login.synced')),
        h('button', { class: 'btn', onclick: async () => { await logout(); document.querySelector('.modal .mclose').click(); } }, t('login.logout')));
      return box;
    }
    const msg = h('p', { class: 'meta', role: 'status' }, t('login.how'));
    const inp = h('input', { type: 'email', class: 'em', placeholder: 'you@example.com', autocomplete: 'email', inputmode: 'email', 'aria-label': t('login.email') });
    const btn = h('button', { class: 'btn amber', onclick: async () => {
      const v = inp.value.trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { msg.textContent = t('login.bad'); return; }
      btn.disabled = true; msg.textContent = t('login.sending');
      const ok = await sendLink(v); msg.textContent = ok ? t('login.sent', { e: v }) : t('login.fail'); btn.disabled = false;
    } }, t('login.send'));
    const g = h('button', { class: 'btn gbtn', onclick: () => { location.href = URL + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(location.origin + '/'); } },
      h('span', { class: 'gl' }, 'G'), t('login.google'));
    box.append(h('h3', {}, t('login.title')), h('p', {}, t('login.why')), g, h('p', { class: 'or' }, t('login.or')), inp, btn, msg, h('p', { class: 'meta' }, t('login.note')));
    return box;
  });
}
