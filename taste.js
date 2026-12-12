// 味の計算(ブラウザの中だけで行う)。6つの味 [華やか, 芳醇, 重厚, 穏やか, ドライ, 軽快] を、
// 全国の平均と散らばりで「標準化」して比べます(軸ごとに値の幅が違うため)。
import { t } from './i18n.js?v=20261213i';
const AX = 6;
let ST = null, BR = [];
const day = () => Math.floor(Date.now() / 864e5);
// 日付を種にした乱数(同じ日は同じ並び)
const rnd = seed => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

export function initTaste(items) {
  BR = [];
  items.forEach(d => { if (d.t === 's') (d.br || []).forEach(b => { if (b[1] && b[1].length === AX) BR.push({ n: b[0], d, f: b[1] }); }); });
  const mean = Array(AX).fill(0), sd = Array(AX).fill(0);
  BR.forEach(b => b.f.forEach((x, i) => (mean[i] += x / BR.length)));
  BR.forEach(b => b.f.forEach((x, i) => (sd[i] += (x - mean[i]) ** 2 / BR.length)));
  ST = { mean, sd: sd.map(v => Math.sqrt(v) || 0.1) };
  BR.forEach(b => (b.z = zOf(b.f)));
}
export const ready = () => !!ST && BR.length > 0;
export const zOf = f => f.map((x, i) => (x - ST.mean[i]) / ST.sd[i]);
export const fromZ = z => z.map((x, i) => ST.mean[i] + x * ST.sd[i]);
export const brandCount = () => BR.length;

// 味の一言(例: 「華やかな香り、軽快で飲みやすい。重さは控えめ」)
export function oneLiner(f) {
  if (!ST || !f) return '';
  const z = zOf(f), HI = t('tx.hi'), LO = t('tx.lo');
  const idx = z.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
  const hi = idx.filter(o => o[0] > 0.45).slice(0, 2).map(o => HI[o[1]]);
  const low = idx[AX - 1][0] < -0.8 ? LO[idx[AX - 1][1]] : '';
  if (!hi.length && !low) return t('tx.plain');
  return hi.join(t('tx.join')) + (low ? (hi.length ? t('tx.then') : '') + low : '');
}

// 気分ボタン。pos=高いほどよい軸、neg=低いほどよい軸
export const MOODS = [
  { id: 'fruity', pos: [0, 5], neg: [2] },
  { id: 'rich', pos: [1, 2], neg: [5] },
  { id: 'dry', pos: [4, 5], neg: [1] },
  { id: 'gentle', pos: [3, 1], neg: [2, 4] },
];
const avg = (z, ix) => ix.reduce((s, i) => s + z[i], 0) / (ix.length || 1);
export function moodPicks(id, n = 8, pref = null) {
  const m = MOODS.find(x => x.id === id); if (!ST || !m) return [];
  const sc = BR.filter(b => !pref || pref.has(b.d.p)).map(b => ({ b, s: avg(b.z, m.pos) - 0.5 * avg(b.z, m.neg) })).sort((a, b) => b.s - a.s);
  const out = [], kura = new Set();
  for (const o of sc) { if (kura.has(o.b.d.k)) continue; kura.add(o.b.d.k); out.push(o.b); if (out.length >= n) break; }
  return out;
}

// 今日の一本(日付で決まる。味データのある蔵からひとつ)
export function todayPick(pref = null) {
  if (!ST) return null; const pool = pref ? BR.filter(b => pref.has(b.d.p)) : BR; if (!pool.length) return null;
  const r = rnd(day() * 7919 + 13); return pool[Math.floor(r() * pool.length)];
}

// 好みの中心と、近い・あえて違う銘柄。entries は [{f, w}](w は重み: 好き+2 など)
export function profile(entries) {
  if (!ST) return null;
  const es = entries.filter(e => e.f && e.f.length === AX && e.w);
  const pos = es.filter(e => e.w > 0); if (!pos.length) return null;
  const wsum = pos.reduce((s, e) => s + e.w, 0), m = Array(AX).fill(0);
  pos.forEach(e => zOf(e.f).forEach((x, i) => (m[i] += x * e.w / wsum)));
  const neg = es.filter(e => e.w < 0), nm = Array(AX).fill(0);
  if (neg.length) neg.forEach(e => zOf(e.f).forEach((x, i) => (nm[i] += x / neg.length)));
  return { m, n: neg.length ? nm : null, count: pos.length };
}
const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
export function similarPicks(P, excludeKeys, n = 6) {
  const sc = BR.filter(b => !excludeKeys.has(b.d.k)).map(b => ({ b, e: dist(b.z, P.m) - (P.n ? 0.4 * Math.min(2, dist(b.z, P.n)) : 0) })).sort((a, b) => a.e - b.e);
  const out = [], kura = new Set();
  for (const o of sc) { if (kura.has(o.b.d.k)) continue; kura.add(o.b.d.k); out.push(o.b); if (out.length >= n) break; }
  return out;
}
// あえて違う1本: 好みから1〜2軸だけ大きく外れ、ほかの軸は近い銘柄を、日付を種に選ぶ
export function contrastPick(P, excludeKeys) {
  if (!ST) return null;
  const c = BR.filter(b => !excludeKeys.has(b.d.k)).map(b => {
    const df = b.z.map((x, i) => x - P.m[i]), ab = df.map(Math.abs), mx = Math.max(...ab), ix = ab.indexOf(mx);
    const rest = (ab.reduce((s, v) => s + v, 0) - mx) / (AX - 1);
    return { b, ix, up: df[ix] > 0, mx, s: mx - 0.9 * rest };
  }).filter(o => o.mx > 1.4).sort((a, b) => b.s - a.s).slice(0, 12);
  if (!c.length) return null;
  const r = rnd(day() * 104729 + Math.round(P.m[0] * 100)); const o = c[Math.floor(r() * c.length)];
  return { ...o.b, axis: o.ix, up: o.up };
}

// 県の味の傾向(全国の平均との差)。蔵の銘柄が5つ未満なら出さない
export function prefTaste(p) {
  if (!ST) return null;
  const bs = BR.filter(b => b.d.p === p); if (bs.length < 5) return null;
  const m = Array(AX).fill(0); bs.forEach(b => b.z.forEach((x, i) => (m[i] += x / bs.length)));
  const idx = m.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
  const hi = idx[0][0] > 0.2 ? idx[0][1] : -1, lo = idx[AX - 1][0] < -0.2 ? idx[AX - 1][1] : -1;
  const f = m.map((v, i) => ST.mean[i] + v * ST.sd[i]);
  return { hi, lo, f, n: bs.length };
}
export function prefBrands(p, n = 3) {
  const r = rnd(day() * 31 + p.length * 17 + p.charCodeAt(0));
  const bs = BR.filter(b => b.d.p === p).sort(() => r() - 0.5), out = [], kura = new Set();
  for (const b of bs) { if (kura.has(b.d.k)) continue; kura.add(b.d.k); out.push(b); if (out.length >= n) break; }
  return out;
}
