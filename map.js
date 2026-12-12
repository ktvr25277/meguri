// 地図: Leaflet + 国土地理院の淡色地図タイル。
// 画面側(app.js)とのやりとりは、この部品の公開メソッドだけ。Googleマップなどに差し替えるときは、同じメソッドを持つ部品に置き換えます。
import { TYPES, MAP } from './config.js';

const L = window.L;
const COL = { b: '#f29a1a', s: '#2fae93' };       // ビール=琥珀色 / 日本酒=青磁色
const typeCode = d => d.t;

export class MapView {
  // o: { onTap(d|null), onCluster(items), onMove() }
  constructor(el, o) {
    this.o = o; this.items = []; this.favs = new Set(); this.sel = null; this.user = null; this.markers = new Map();
    const j = MAP.japan;
    this.map = L.map(el, {
      zoomControl: false, attributionControl: true, minZoom: 4, maxZoom: 18, worldCopyJump: false,
      maxBounds: [[j.lat[0] - 8, j.lon[0] - 10], [j.lat[1] + 8, j.lon[1] + 10]], maxBoundsViscosity: 0.8,
      tap: true, preferCanvas: true, zoomSnap: 0.25, zoomDelta: 1,
    });
    L.tileLayer(MAP.tiles, {
      maxNativeZoom: 18, maxZoom: 18, minZoom: 4,
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>',
    }).addTo(this.map);
    this.cluster = L.markerClusterGroup({
      showCoverageOnHover: false, spiderfyOnMaxZoom: true, maxClusterRadius: MAP.clusterPx, chunkedLoading: true, disableClusteringAtZoom: 14,
      iconCreateFunction: c => {
        const n = c.getChildCount(), s = n < 10 ? 34 : n < 100 ? 40 : 48;
        return L.divIcon({ html: '<span>' + n + '</span>', className: 'mk-cluster', iconSize: [s, s] });
      },
    });
    this.cluster.on('clusterclick', e => { this.o.onCluster && this.o.onCluster(e.layer.getAllChildMarkers().map(m => m._d)); });
    this.map.addLayer(this.cluster);
    this.selLayer = L.layerGroup().addTo(this.map);
    this.map.on('moveend', () => this.o.onMove && this.o.onMove());
    this.map.on('click', () => this.o.onTap && this.o.onTap(null));
    this.fitJapan(false);
  }

  invalidate() { this.map.invalidateSize(); }
  setLand() {}                                     // 陸地の図は、地図タイルが担当するので不要
  setItems(a) {
    this.items = a; this.markers.clear(); this.cluster.clearLayers();
    const ms = a.map(d => {
      const m = L.circleMarker([d.la, d.lo], this.style(d));
      m._d = d; m.on('click', e => { L.DomEvent.stopPropagation(e); this.o.onTap && this.o.onTap(d); });
      this.markers.set(d.k, m); return m;
    });
    this.cluster.addLayers(ms);
    this.drawSel();
  }
  style(d) {
    const fav = this.favs.has(d.k);
    return { radius: fav ? 9 : 7, color: fav ? '#ff4f93' : '#ffffff', weight: fav ? 3 : 2, fillColor: COL[typeCode(d)] || '#888', fillOpacity: 1 };
  }
  setFavs(s) { this.favs = s; this.markers.forEach(m => m.setStyle(this.style(m._d))); this.drawSel(); }
  setSelected(k) { this.sel = k; this.drawSel(); }
  drawSel() {
    this.selLayer.clearLayers();
    const m = this.sel && this.markers.get(this.sel);
    if (m) L.circleMarker(m.getLatLng(), { radius: 15, color: '#14213a', weight: 3, fillColor: '#14213a', fillOpacity: 0.12, interactive: false }).addTo(this.selLayer);
    if (this.user) L.circleMarker([this.user.lat, this.user.lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#2f7bff', fillOpacity: 1, interactive: false }).addTo(this.selLayer);
  }
  setUser(u) { this.user = u; this.drawSel(); }

  fitJapan(animate = false) {
    const j = MAP.japan;
    this.map.fitBounds([[j.lat[0] + 5, j.lon[0] + 3], [j.lat[1], j.lon[1] - 2]], { animate, padding: [6, 6] });
  }
  fitItems(a) {
    if (!a.length) return;
    this.map.fitBounds(L.latLngBounds(a.map(d => [d.la, d.lo])), { padding: [40, 40], maxZoom: 13, animate: true });
  }
  flyTo(lo, la, z = 12, animate = true) { this.map.setView([la, lo], Math.max(this.map.getZoom(), z), { animate }); }
  zoomCenter(f) { f < 1 ? this.map.zoomIn() : this.map.zoomOut(); }
  inView() {
    const b = this.map.getBounds();
    return this.items.filter(d => b.contains([d.la, d.lo]));
  }
  // 画面の中心に近い順の並べ替えに使う
  center() { const c = this.map.getCenter(); return { la: c.lat, lo: c.lng }; }
}
