// 設定ファイル: 新しい種類のお酒や画面(タブ)を足すときは、ここに1つ書き足します。
// 詳しくは ARCHITECTURE.md を見てください。

// お酒の種類。data は読み込むデータファイル。t はデータ内の種類コード(キーの先頭文字)。
export const TYPES = [
  { id: 'beer', t: 'b', data: 'data.json', sprite: 'beer', label: { ja: 'ビール', en: 'Beer' } },
  { id: 'sake', t: 's', data: 'sake.json', sprite: 'sake', label: { ja: '日本酒', en: 'Sake' } },
  // 例: { id:'wine', t:'w', data:'wine.json', sprite:'wine', label:{ja:'ワイン',en:'Wine'} },
];

// 下のタブ。view は views.js の画面名。
export const TABS = [
  { id: 'explore', view: 'explore', icon: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>' },
  { id: 'popular', view: 'popular', icon: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6"/>' },
  { id: 'tips', view: 'tips', icon: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M8 8h7M8 12h5"/>' },
  { id: 'favs', view: 'favs', icon: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>' },
];

// 機能のオン・オフ。
export const FEATURES = { geolocate: true, share: true, labels: true };

// 地図の設定。japan は初期表示で収めたい範囲(経度・緯度)。
export const MAP = {
  japan: { lon: [122.9, 146.2], lat: [24.0, 45.7] },
  clusterPx: 46,
  // 地図の絵(地理院タイル 淡色地図)。Googleマップなどに替えるときは map.js を差し替える。
  tiles: 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',
};

// 下のシートの高さ(スマホ)。peek=少しだけ、half=半分、full=ほぼ全部。
export const SHEET = { peek: 150, halfRatio: 0.5 };

// お酒の種類ごとの見た目(地図の点の色)。sprite 名に対応します(map.js)。
export const SPRITES = {
  beer: { stops: [[0, '#fff6d8'], [0.2, '#ffc062'], [0.45, 'rgba(255,162,31,.85)'], [1, 'rgba(255,154,26,0)']], ink: '#2a1700', dot: '#ffa21f' },
  sake: { stops: [[0, '#ffffff'], [0.2, '#c9f4e8'], [0.45, 'rgba(127,214,189,.85)'], [1, 'rgba(92,200,172,0)']], ink: '#06352a', dot: '#6fd6bd' },
  mix: { stops: [[0, '#ffffff'], [0.25, '#ffe9b0'], [0.5, 'rgba(255,210,120,.8)'], [1, 'rgba(255,200,100,0)']], ink: '#2a1700', dot: '#ffd278' },
};

// 写真(Unsplashのフリー素材。出典表示は about.html にも載せている)
const U = id => 'https://images.unsplash.com/' + id + '?auto=format&fit=crop&q=70&w=';
export const PHOTOS = {
  hero:    { u: U('photo-1612528443849-93d29841db4f'), by: 'Jon Parry', page: 'https://unsplash.com/photos/7NhErt8KytQ', alt: 'クラフトビールの飲み比べ' },
  explore: { u: U('photo-1766589220777-a4ba921faab6'), by: 'Diego Arenas de Rodrigo', page: 'https://unsplash.com/photos/OTCEgFOCLlI', alt: 'タップから注がれるビール' },
  popular: { u: U('photo-1722253639683-a68b1a28dcfb'), by: 'Johnny', page: 'https://unsplash.com/photos/E54fb7jv8FM', alt: '新潟の日本酒が並ぶ棚' },
  tips:    { u: U('photo-1563982546195-cc1678a6ca8b'), by: 'Thyla Jane', page: 'https://unsplash.com/photos/q_LrF-o3XZ0', alt: '明治神宮の酒樽(飾り樽)' },
  favs:    { u: U('photo-1663060435381-7a3d91a59836'), by: 'monica di loxley', page: 'https://unsplash.com/photos/3Mcn6WhJVds', alt: 'クラフトビールのグラス' },
};

// お酒の種類を見分けるための小さな絵(地図の点・一覧・見出しで共通)。b=ビール(ジョッキ) s=日本酒(とっくり)
const ICON_PATH = {
  b: '<path d="M6 8h9v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M15 10h1.8a2 2 0 0 1 0 4.5H15"/><path d="M6 8c0-1.6 1.2-2.6 2.5-2.6.6-1 2.6-1 3.2 0C13 5 15 5.8 15 8"/>',
  s: '<path d="M10 3.5h4v2.8l2 2.7v9a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9l2-2.7z"/><path d="M8 13h8"/>',
};
export const iconSvg = (t, size = 16) => '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATH[t] || '') + '</svg>';
export const TYPE_COLOR = { b: '#f29a1a', s: '#2fae93' };
