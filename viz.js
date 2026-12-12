// 小さな図(味のレーダー・日本列島のピン)。外部の部品は使わず、SVGの文字列を作ります。
const AX = 6, SCALE = 0.7;               // さけのわの味の値は概ね0.1〜0.7。0.7を外周とみなす
const f1 = n => n.toFixed(1);

export function svgEl(str) { const e = document.createElement('span'); e.className = 'svgw'; e.innerHTML = str; return e; }

// f: 6つの味の値 [華やか, 芳醇, 重厚, 穏やか, ドライ, 軽快]。labels を渡すと周りに文字を出す
export function radar(f, size = 72, labels) {
  const c = size / 2, R = size * (labels ? 0.30 : 0.42);
  const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / AX; return [c + Math.cos(a) * R * r, c + Math.sin(a) * R * r]; };
  const poly = fn => [...Array(AX)].map((_, i) => fn(i).map(f1).join(',')).join(' ');
  const val = poly(i => pt(i, Math.max(0.14, Math.min(1, f[i] / SCALE))));
  let s = '<svg class="radar" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" aria-hidden="true">'
    + '<polygon class="rg" points="' + poly(i => pt(i, 1)) + '"/><polygon class="rg" points="' + poly(i => pt(i, 0.5)) + '"/>'
    + [...Array(AX)].map((_, i) => '<line class="rg" x1="' + f1(c) + '" y1="' + f1(c) + '" x2="' + f1(pt(i, 1)[0]) + '" y2="' + f1(pt(i, 1)[1]) + '"/>').join('')
    + '<polygon class="rv" points="' + val + '"/>';
  if (labels) s += labels.map((L, i) => { const [x, y] = pt(i, 1.42); return '<text class="rl" x="' + f1(x) + '" y="' + f1(y) + '" text-anchor="middle" dominant-baseline="central">' + L + '</text>'; }).join('');
  return s + '</svg>';
}

// 日本列島の輪郭に、ピンを1つ立てる。land は japan.json(輪郭の点の並びの集まり)
let LAND = null;
const PX = lo => (lo - 122.9) * 0.81, PY = la => 45.7 - la;
export function jpPin(land, la, lo, w = 34) {
  if (!LAND) LAND = land.map(r => 'M' + r.map(p => f1(PX(p[0])) + ',' + f1(PY(p[1]))).join('L') + 'Z').join('');
  const W = PX(146.2), H = PY(24.0), k = w / W;
  return '<svg class="jp" viewBox="0 0 ' + f1(W) + ' ' + f1(H) + '" width="' + w + '" height="' + f1(H * k) + '" aria-hidden="true"><path d="' + LAND + '"/><circle cx="' + f1(PX(lo)) + '" cy="' + f1(PY(la)) + '" r="3.4"/></svg>';
}

// 地図に点が無い蔵は、「その県の造り手の座標の平均」を目安のピンにする
export function prefCenter(items, p) {
  const a = items.filter(d => d.p === p && d.la != null);
  return a.length ? [a.reduce((s, d) => s + d.la, 0) / a.length, a.reduce((s, d) => s + d.lo, 0) / a.length] : null;
}
