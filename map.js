// 地図: Leaflet + 国土地理院の淡色地図タイル。
// 画面側(app.js)とのやりとりは、この部品の公開メソッドだけ。Googleマップなどに差し替えるときは、同じメソッドを持つ部品に置き換えます。
import { TYPES, MAP, iconSvg, TYPE_COLOR } from './config.js?v=20261213f';

const L = window.L;

export class MapView {
  // o: { onTap(d|null), onCluster(items), onMove() }
  constructor(el, o) {
    this.o = o; this.items = []; this.favs = new Set(); this.sel = null; this.user = null; this.nums = new Map(); this.markers = new Map();
    const j = MAP.japan;
    this.map = L.map(el, {
      zoomControl: false, attributionControl: true, minZoom: 4, maxZoom: 18, worldCopyJump: false,
      maxBounds: [[j.lat[0] - 8, j.lon[0] - 10], [j.lat[1] + 8, j.lon[1] + 10]], maxBoundsViscosity: 0.8,
      tap: true, preferCanvas: true,
    });
    L.tileLayer(MAP.tiles, {
      maxNativeZoom: 18, maxZoom: 18, minZoom: 4,
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>',
    }).addTo(this.map);
    this.cluster = L.markerClusterGroup({
      showCoverageOnHover: false, spiderfyOnMaxZoom: true, maxClusterRadius: MAP.clusterPx, chunkedLoading: true, animate: false, animateAddingMarkers: false, disableClusteringAtZoom: 14,
      iconCreateFunction: c => {
        const ch = c.getAllChildMarkers(), n = ch.length, nb = ch.filter(x => x._d.t === 'b').length, p = Math.round(nb / n * 100), s = n < 10 ? 38 : n < 100 ? 44 : 52;
        return L.divIcon({ html: '<i style="background:conic-gradient(' + TYPE_COLOR.b + ' 0 ' + p + '%,' + TYPE_COLOR.s + ' ' + p + '% 100%)"></i><span>' + n + '</span>', className: 'mk-cluster', iconSize: [s, s] });
      },
    });
    this.cluster.on('clusterclick', e => { this.o.onCluster && this.o.onCluster(e.layer.getAllChildMarkers().map(m => m._d)); });
    this.map.addLayer(this.cluster);
    this.numLayer = L.layerGroup().addTo(this.map);
    this.selLayer = L.layerGroup().addTo(this.map);
    this.tips = new Set();
    this.map.on('moveend', () => this.o.onMove && this.o.onMove());
    this.map.on('click', () => this.o.onTap && this.o.onTap(null));
    this.fitJapan(false);
  }

  invalidate() { this.map.invalidateSize(); }
  setLand() {}                                     // 陸地の図は、地図タイルが担当するので不要
  setItems(a) {
    this.items = a; this.markers.clear(); this.cluster.clearLayers(); this.numLayer.clearLayers(); this.nums = new Map();
    const ms = a.map(d => {
      const m = L.marker([d.la, d.lo], { icon: this.icon(d), keyboard: false });
      m._d = d; m.on('click', e => { L.DomEvent.stopPropagation(e); this.o.onTap && this.o.onTap(d); });
      this.markers.set(d.k, m); return m;
    });
    this.cluster.addLayers(ms);
    this.drawSel();
  }
  icon(d) {
    const fav = this.favs.has(d.k);
    const n = this.nums.get(d.k);
    return L.divIcon({ html: iconSvg(d.t, 17) + (n ? '<b class="nb">' + n + '</b>' : '') + (this.tips.has(d.k) ? '<u class="bk">📖</u>' : ''), className: 'mk mk-' + d.t + (fav ? ' mk-fav' : ''), iconSize: [34, 34], iconAnchor: [17, 17] });
  }
  setFavs(s) { this.favs = s; this.markers.forEach(m => m.setIcon(this.icon(m._d))); this.drawSel(); }
  // 一覧の番号と同じ番号を、地図の点に付ける。地図の丸の中にまとまっている造り手には付かない(丸を押すと拡大します)。
  // list: 一覧の並び順の造り手。戻り値: 番号が付いた造り手の(キー→番号)
  numberVisible(list, max = 30) {
    // 一覧の上位の造り手は、丸にまとめず、必ず単独の点(番号つき)として出す
    const next = new Map(); let n = 0;
    for (const d of list) { if (!this.markers.has(d.k)) continue; next.set(d.k, ++n); if (n >= max) break; }
    const old = this.nums;
    const gone = [...old.keys()].filter(k => !next.has(k));
    const fresh = [...next.keys()].filter(k => !old.has(k));
    const renum = [...next.keys()].filter(k => old.has(k) && old.get(k) !== next.get(k));
    this.nums = next;
    gone.forEach(k => { const mk = this.markers.get(k); if (!mk) return; this.numLayer.removeLayer(mk); mk.setIcon(this.icon(mk._d)); this.cluster.addLayer(mk); });
    fresh.forEach(k => { const mk = this.markers.get(k); if (!mk) return; this.cluster.removeLayer(mk); mk.setIcon(this.icon(mk._d)); this.numLayer.addLayer(mk); });
    renum.forEach(k => { const mk = this.markers.get(k); if (mk) mk.setIcon(this.icon(mk._d)); });
    return next;
  }
  setTips(s) { this.tips = s; }
  // 一覧の行を押したとき、その点をはねさせて場所を知らせる
  bounce(k) { const mk = this.markers.get(k); const el = mk && mk.getElement && mk.getElement(); if (!el) return; el.classList.remove('bounce'); void el.offsetWidth; el.classList.add('bounce'); }
  getView() { return { c: this.map.getCenter(), z: this.map.getZoom() }; }
  setView(v) { if (v) this.map.setView(v.c, v.z, { animate: false }); }
  setSelected(k) { this.sel = k; this.drawSel(); }
  drawSel() {
    this.selLayer.clearLayers();
    const m = this.sel && this.markers.get(this.sel);
    if (m) L.circleMarker(m.getLatLng(), { radius: 21, color: '#14213a', weight: 3, fillColor: '#14213a', fillOpacity: 0.1, interactive: false }).addTo(this.selLayer);
    if (this.user) L.circleMarker([this.user.lat, this.user.lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#2f7bff', fillOpacity: 1, interactive: false }).addTo(this.selLayer);
  }
  setUser(u) { this.user = u; this.drawSel(); }

  fitJapan(animate = false) {
    const s = this.map.getSize();                     // 北海道から沖縄までが収まる拡大(整数段)にする
    this.map.setView([35.3, 137.3], s.x >= 380 && s.y >= 470 ? 5 : 4, { animate });
  }
  fitItems(a) {
    if (!a.length) return;
    const med = k => { const v = a.map(d => d[k]).sort((x, y) => x - y); return v[v.length >> 1]; }, ma = med('la'), mo = med('lo');
    const within = r => a.filter(d => Math.abs(d.la - ma) < r && Math.abs(d.lo - mo) < r), n5 = within(5);
    const n1 = within(1.5), near = n1.length >= a.length * 0.92 ? n1 : n5;
    this.map.fitBounds(L.latLngBounds((near.length ? near : a).map(d => [d.la, d.lo])), { padding: [40, 40], maxZoom: 13, animate: true });
  }
  flyTo(lo, la, z = 12, animate = true) { this.map.setView([la, lo], Math.max(this.map.getZoom(), z), { animate }); }
  // 選んだ造り手を、まとめ丸から外れる大きさまで拡大して中央に出す
  focusMaker(k, animate = true) {
    const mk = this.markers.get(k); if (!mk) return false;
    const ll = mk.getLatLng(); this.map.setView(ll, Math.max(this.map.getZoom(), 14), { animate });
    return true;
  }
  zoomCenter(f) { f < 1 ? this.map.zoomIn() : this.map.zoomOut(); }
  inView() {
    const b = this.map.getBounds();
    return this.items.filter(d => b.contains([d.la, d.lo]));
  }
  // 画面の中心に近い順の並べ替えに使う
  zoom() { return this.map.getZoom(); }
  center() { const c = this.map.getCenter(); return { la: c.lat, lo: c.lng }; }
}
