// データの読み込みと、造り手の共通の扱い。
import { TYPES } from './config.js?v=20261213x';

export const mer = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 180 / Math.PI;
export const nameOf = d => d.b || d.c || (d.br && d.br[0] ? d.br[0][0] : '');
export const typeOf = d => TYPES.find(x => x.t === d.t);
export function km(la1, lo1, la2, lo2) {
  const r = Math.PI / 180, dla = (la2 - la1) * r, dlo = (lo2 - lo1) * r;
  const a = Math.sin(dla / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dlo / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

export const VER = '20261213x';
const getJSON = u => fetch(u + '?v=' + VER).then(r => { if (!r.ok) throw new Error(u); return r.json(); });

export async function loadAll() {
  const [land, ...rest] = await Promise.all([
    getJSON('japan.json'),
    ...TYPES.map(ty => getJSON(ty.data).catch(() => [])),
    getJSON('rank.json').catch(() => null),
    getJSON('works.json').catch(() => []),
    fetch('seed_awards.json?v=' + VER).then(r => r.ok ? r.json() : []).catch(() => []),
    fetch('news.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.ok ? r.json() : []).catch(() => []),
    fetch('extra.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.ok ? r.json() : []).catch(() => []),
    fetch('honne.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.ok ? r.json() : []).catch(() => []),
  ]);
  const honne = rest.pop(), extra = rest.pop(), news = rest.pop(), seed = rest.pop(), works = rest.pop(), rank = rest.pop();
  const items = [];
  TYPES.forEach((ty, i) => rest[i].forEach(d => { d.t = ty.t; if (d.la) { d.X = d.lo; d.Y = -mer(d.la); } items.push(d); }));
  const byKey = new Map(items.map(d => [d.k, d]));
  (Array.isArray(seed) ? seed : []).forEach(o => { const d = byKey.get(o.k); if (d) d.aw = o; });
  (Array.isArray(extra) ? extra : []).forEach(o => { const d = byKey.get(o.k); if (d && !o.miss) d.x = o; });
  // 呑んべぇの本音(honne.json)。掲示板の書き込みを読んでまとめた要点
  (Array.isArray(honne) ? honne : []).forEach(o => [o.k, ...(o.also || [])].forEach(k => { const d = byKey.get(k); if (d) d.hn = o; }));
  return { land, items, byKey, rank, works, seed: Array.isArray(seed) ? seed : [], news: Array.isArray(news) ? news : [] };
}

// 「NEW」は、サイトに追加した日から14日だけ
export const NEW_DAYS = 14;
export const isFresh = e => e && e.date && (Date.now() - new Date(e.date + 'T00:00:00+09:00').getTime()) < NEW_DAYS * 864e5 && Date.now() >= new Date(e.date + 'T00:00:00+09:00').getTime();
