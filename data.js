// データの読み込みと、造り手の共通の扱い。
import { TYPES } from './config.js?v=20261212n';

export const mer = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 180 / Math.PI;
export const nameOf = d => d.b || d.c;
export const typeOf = d => TYPES.find(x => x.t === d.t);
export function km(la1, lo1, la2, lo2) {
  const r = Math.PI / 180, dla = (la2 - la1) * r, dlo = (lo2 - lo1) * r;
  const a = Math.sin(dla / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dlo / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

export const VER = '20261212n';
const getJSON = u => fetch(u + '?v=' + VER).then(r => { if (!r.ok) throw new Error(u); return r.json(); });

export async function loadAll() {
  const [land, ...rest] = await Promise.all([
    getJSON('japan.json'),
    ...TYPES.map(ty => getJSON(ty.data).catch(() => [])),
    getJSON('rank.json').catch(() => null),
    getJSON('works.json').catch(() => []),
  ]);
  const works = rest.pop(), rank = rest.pop();
  const items = [];
  TYPES.forEach((ty, i) => rest[i].forEach(d => { d.t = ty.t; if (d.la) { d.X = d.lo; d.Y = -mer(d.la); } items.push(d); }));
  const byKey = new Map(items.map(d => [d.k, d]));
  return { land, items, byKey, rank, works };
}
