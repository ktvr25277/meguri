// 地図(canvas)。点のまとめ表示、ドラッグ・ピンチ・ホイール、現在地の表示を受け持ちます。
import { MAP, SPRITES } from './config.js';
import { mer } from './data.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class MapView {
  constructor(canvas, opts) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.o = opts || {};           // { onTap(item), onCluster(items), onMove(view) }
    this.items = [];               // 表示する造り手(種類・都道府県で絞り込み済み)
    this.favs = new Set();
    this.sel = null;
    this.user = null;
    this.ins = { t: 0, r: 0, b: 0, l: 0 };
    this.view = { cx: 137, cy: -mer(36), w: 25 };
    this.markers = [];
    this.land = null;
    this.sprites = {};
    this.ptrs = new Map();
    this.anim = null;
    this.vel = null;
    this._req = false;
    this._moveT = 0;
    Object.keys(SPRITES).forEach(k => (this.sprites[k] = this.makeSprite(SPRITES[k].stops)));
    this.bind();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement);
    this.resize();
  }

  makeSprite(stops) {
    const s = 64, c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    return c;
  }

  setLand(rings) {
    const p = new Path2D();
    rings.forEach(r => {
      r.forEach(([lo, la], i) => (i ? p.lineTo(lo, -mer(la)) : p.moveTo(lo, -mer(la))));
      p.closePath();
    });
    this.land = p; this.req();
  }
  setItems(a) { this.items = a; this.req(); this.moved(); }
  setFavs(s) { this.favs = s; this.req(); }
  setSelected(k) { this.sel = k; this.req(); }
  setUser(u) { this.user = u; this.req(); }
  setInsets(ins) { this.ins = ins; this.req(); this.moved(); }

  resize() {
    const r = this.c.parentElement.getBoundingClientRect();
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.c.width = Math.round(this.W * this.dpr); this.c.height = Math.round(this.H * this.dpr);
    this.req(); this.moved();
  }

  geom() {
    const { W, H, ins, view } = this;
    return { s: W / view.w, fx: ins.l + (W - ins.l - ins.r) / 2, fy: ins.t + (H - ins.t - ins.b) / 2 };
  }
  toScreen(X, Y, g) { g = g || this.geom(); return [(X - this.view.cx) * g.s + g.fx, (Y - this.view.cy) * g.s + g.fy]; }

  // 範囲に収める(絞り込み後の表示や、最初の表示で使う)
  fitBounds(x0, x1, y0, y1, animate = true) {
    const { W, H, ins } = this;
    const aw = Math.max(40, W - ins.l - ins.r), ah = Math.max(40, H - ins.t - ins.b);
    const sx = aw / Math.max(1e-6, x1 - x0), sy = ah / Math.max(1e-6, y1 - y0);
    const s = Math.min(sx, sy) * 0.88;
    this.goTo({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: clamp(W / s, MAP.minW, MAP.maxW) }, animate);
  }
  fitJapan(animate = false) {
    const j = MAP.japan;
    this.fitBounds(j.lon[0], j.lon[1], -mer(j.lat[1]), -mer(j.lat[0]), animate);
  }
  fitItems(list, animate = true) {
    const pts = list.filter(d => d.X != null);
    if (!pts.length) return;
    const cut = a => { const s = [...a].sort((x, y) => x - y), k = Math.floor(s.length * 0.05); return [s[k], s[s.length - 1 - k]]; };
    let [x0, x1] = cut(pts.map(d => d.X)), [y0, y1] = cut(pts.map(d => d.Y));
    const mx = Math.max(0, 0.25 - (x1 - x0)) / 2, my = Math.max(0, 0.25 - (y1 - y0)) / 2;
    this.fitBounds(x0 - mx, x1 + mx, y0 - my, y1 + my, animate);
  }
  flyTo(lon, lat, w, animate = true) {
    this.goTo({ cx: lon, cy: -mer(lat), w: clamp(w || this.view.w, MAP.minW, MAP.maxW) }, animate);
  }
  goTo(to, animate) {
    this.vel = null;
    if (!animate) { this.view = to; this.req(); this.moved(); return; }
    this.anim = { from: { ...this.view }, to, t0: performance.now(), dur: 520 };
    this.req();
  }

  inView() {
    const { W, H, ins } = this, g = this.geom(), v = this.view;
    const x0 = (ins.l - g.fx) / g.s + v.cx, x1 = (W - ins.r - g.fx) / g.s + v.cx;
    const y0 = (ins.t - g.fy) / g.s + v.cy, y1 = (H - ins.b - g.fy) / g.s + v.cy;
    return this.items.filter(d => d.X != null && d.X >= x0 && d.X <= x1 && d.Y >= y0 && d.Y <= y1);
  }

  zoomAt(f, px, py) {
    const g = this.geom(), v = this.view;
    const w = clamp(v.w * f, MAP.minW, MAP.maxW), s2 = this.W / w;
    const X = (px - g.fx) / g.s + v.cx, Y = (py - g.fy) / g.s + v.cy;
    this.view = { w, cx: X - (px - g.fx) / s2, cy: Y - (py - g.fy) / s2 };
    this.req(); this.moved();
  }
  zoomCenter(f) { const g = this.geom(); this.zoomAt(f, g.fx, g.fy); }

  moved() {
    clearTimeout(this._moveT);
    this._moveT = setTimeout(() => this.o.onMove && this.o.onMove(this.view), 90);
  }

  req() {
    if (this._req) return;
    this._req = true;
    requestAnimationFrame(t => { this._req = false; this.frame(t); });
  }

  frame(now) {
    let again = false;
    if (this.anim) {
      const a = this.anim, p = clamp((now - a.t0) / a.dur, 0, 1), e = 1 - Math.pow(1 - p, 3);
      // 拡大率は対数で補間すると、遠くへ飛ぶときも自然に見えます
      const lw = Math.log(a.from.w) + (Math.log(a.to.w) - Math.log(a.from.w)) * e;
      this.view = { cx: a.from.cx + (a.to.cx - a.from.cx) * e, cy: a.from.cy + (a.to.cy - a.from.cy) * e, w: Math.exp(lw) };
      if (p >= 1) { this.anim = null; this.moved(); } else again = true;
    }
    if (this.vel) {
      const g = this.geom(), v = this.vel;
      this.view = { ...this.view, cx: this.view.cx - v.x / g.s * 16, cy: this.view.cy - v.y / g.s * 16 };
      v.x *= 0.92; v.y *= 0.92;
      if (Math.hypot(v.x, v.y) < 0.03) this.vel = null; else again = true;
      this.moved();
    }
    this.draw();
    if (again) this.req();
  }

  draw() {
    const { ctx, W, H, dpr } = this, g = this.geom(), v = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#12203a'; ctx.fillRect(0, 0, W, H);
    if (this.land) {
      ctx.save();
      ctx.setTransform(dpr * g.s, 0, 0, dpr * g.s, dpr * (g.fx - v.cx * g.s), dpr * (g.fy - v.cy * g.s));
      ctx.fillStyle = '#21375c'; ctx.fill(this.land);
      ctx.lineWidth = 1.1 / g.s; ctx.lineJoin = 'round'; ctx.strokeStyle = '#7893be'; ctx.stroke(this.land);
      ctx.restore();
    }
    // --- 点とまとめ表示 ---
    const z = Math.log2(1 + g.s / 18);
    const r1 = clamp(3.2 + 1.5 * z, 5, 11);
    const cell = g.s > 1500 ? 0 : MAP.clusterPx;
    const pin = new Set(this.favs); if (this.sel) pin.add(this.sel);
    const grid = new Map(), singles = [];
    const m = 30;
    for (const d of this.items) {
      if (d.X == null) continue;
      const [x, y] = this.toScreen(d.X, d.Y, g);
      if (x < -m || y < -m || x > W + m || y > H + m) continue;
      if (pin.has(d.k) || !cell) { singles.push({ x, y, items: [d] }); continue; }
      const key = Math.floor(x / cell) + ',' + Math.floor(y / cell);
      let c = grid.get(key);
      if (!c) grid.set(key, (c = { x: 0, y: 0, items: [] }));
      c.x += x; c.y += y; c.items.push(d);
    }
    const marks = [];
    grid.forEach(c => { c.x /= c.items.length; c.y /= c.items.length; marks.push(c); });
    singles.forEach(s => marks.push(s));
    // 大きいまとまりを先に描く(重なったとき、小さい点が上に見える)
    marks.sort((a, b) => b.items.length - a.items.length);
    marks.forEach(mk => {
      const n = mk.items.length;
      mk.r = n === 1 ? r1 : r1 + Math.min(9, 1.9 * Math.sqrt(n));
      const kinds = new Set(mk.items.map(d => d.t));
      mk.sp = kinds.size > 1 ? 'mix' : mk.items[0].t === 's' ? 'sake' : 'beer';
      const R = mk.r * (mk.items.length === 1 ? 1.7 : 1.3);
      ctx.drawImage(this.sprites[mk.sp], mk.x - R, mk.y - R, R * 2, R * 2);
    });
    // お気に入り・選択のリング
    marks.forEach(mk => {
      if (mk.items.length !== 1) return;
      const d = mk.items[0];
      if (this.favs.has(d.k)) { ctx.beginPath(); ctx.arc(mk.x, mk.y, mk.r + 3, 0, 7); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff6fa5'; ctx.stroke(); }
      if (d.k === this.sel) { ctx.beginPath(); ctx.arc(mk.x, mk.y, mk.r + 7, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); }
    });
    // 件数
    ctx.font = '700 12px "Noto Sans JP",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    marks.forEach(mk => {
      const n = mk.items.length; if (n < 2) return;
      ctx.fillStyle = SPRITES[mk.sp].ink; ctx.fillText(n > 999 ? '999+' : String(n), mk.x, mk.y + 0.5);
    });
    // 名前(拡大したときだけ)
    if (g.s > 700) {
      ctx.font = '500 12px "Noto Sans JP",system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const boxes = [];
      marks.filter(mk => mk.items.length === 1).sort((a, b) => Math.hypot(a.x - g.fx, a.y - g.fy) - Math.hypot(b.x - g.fx, b.y - g.fy)).forEach(mk => {
        const d = mk.items[0], name = d.b || d.c, w = ctx.measureText(name).width;
        const bx = mk.x + mk.r + 5, by = mk.y - 8, box = [bx - 2, by, bx + w + 2, by + 16];
        if (bx + w > W || boxes.some(b => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) return;
        boxes.push(box);
        ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(14,26,50,.85)'; ctx.strokeText(name, bx, mk.y);
        ctx.fillStyle = '#eef2fa'; ctx.fillText(name, bx, mk.y);
      });
    }
    // 現在地
    if (this.user) {
      const [x, y] = this.toScreen(this.user.lon, -mer(this.user.lat), g);
      ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fillStyle = 'rgba(80,150,255,.25)'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fillStyle = '#4a90ff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
    this.markers = marks;
  }

  hit(px, py) {
    let best = null, bd = 1e9;
    for (const mk of this.markers) {
      const d = Math.hypot(mk.x - px, mk.y - py), lim = mk.r + 16;
      if (d < lim && d < bd) { bd = d; best = mk; }
    }
    return best;
  }

  // --- 操作(ドラッグ・ピンチ・ホイール) ---
  bind() {
    const c = this.c;
    const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let moved = 0, t0 = 0, last = null;
    c.addEventListener('pointerdown', e => {
      c.setPointerCapture(e.pointerId);
      const [x, y] = pos(e);
      this.ptrs.set(e.pointerId, [x, y]);
      this.vel = null; this.anim = null;
      if (this.ptrs.size === 1) { moved = 0; t0 = performance.now(); last = { x, y, t: t0, vx: 0, vy: 0 }; }
    });
    c.addEventListener('pointermove', e => {
      if (!this.ptrs.has(e.pointerId)) return;
      const [x, y] = pos(e), prev = this.ptrs.get(e.pointerId);
      if (this.ptrs.size === 1) {
        const dx = x - prev[0], dy = y - prev[1], g = this.geom();
        moved += Math.abs(dx) + Math.abs(dy);
        this.view = { ...this.view, cx: this.view.cx - dx / g.s, cy: this.view.cy - dy / g.s };
        const now = performance.now(), dt = Math.max(1, now - last.t);
        last = { x, y, t: now, vx: dx / dt * 0.6 + last.vx * 0.4, vy: dy / dt * 0.6 + last.vy * 0.4 };
        this.ptrs.set(e.pointerId, [x, y]); this.req(); this.moved();
      } else if (this.ptrs.size === 2) {
        const o = [...this.ptrs.entries()].find(([id]) => id !== e.pointerId)[1];
        const d0 = Math.hypot(prev[0] - o[0], prev[1] - o[1]), d1 = Math.hypot(x - o[0], y - o[1]);
        const c0 = [(prev[0] + o[0]) / 2, (prev[1] + o[1]) / 2], c1 = [(x + o[0]) / 2, (y + o[1]) / 2];
        moved += 20;
        if (d0 > 5 && d1 > 5) this.zoomAt(d0 / d1, c1[0], c1[1]);
        const g = this.geom();
        this.view = { ...this.view, cx: this.view.cx - (c1[0] - c0[0]) / g.s, cy: this.view.cy - (c1[1] - c0[1]) / g.s };
        this.ptrs.set(e.pointerId, [x, y]); this.req(); this.moved();
      }
    });
    const end = e => {
      if (!this.ptrs.has(e.pointerId)) return;
      const [x, y] = pos(e), single = this.ptrs.size === 1;
      this.ptrs.delete(e.pointerId);
      if (single && e.type === 'pointerup') {
        if (moved < 8 && performance.now() - t0 < 600) this.tap(x, y);
        else if (last && performance.now() - last.t < 80 && Math.hypot(last.vx, last.vy) > 0.25) { this.vel = { x: last.vx, y: last.vy }; this.req(); }
      }
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = pos(e); this.zoomAt(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), x, y); }, { passive: false });
    c.addEventListener('dblclick', e => { const [x, y] = pos(e); this.zoomAt(0.5, x, y); });
  }

  tap(x, y) {
    const mk = this.hit(x, y);
    if (!mk) { this.o.onTap && this.o.onTap(null); return; }
    if (mk.items.length === 1) { this.o.onTap && this.o.onTap(mk.items[0]); return; }
    this.o.onCluster && this.o.onCluster(mk.items, mk);
  }
}
