# 造り手めぐり 構成メモ(機能を足すとき用)

ビルド作業なしの静かな ES モジュール構成です。ファイルを置くだけで GitHub Pages で動きます。

| ファイル | 役割 |
|---|---|
| config.js | **設定の入口**。お酒の種類(TYPES)、下のタブ(TABS)、機能スイッチ(FEATURES)、地図の動き(MAP)、下から出る面の高さ(SHEET)、点の色(SPRITES) |
| store.js | アプリの状態(言語・お気に入り・投票・選択中の造り手・タブ)と保存(localStorage) |
| i18n.js | 日本語/英語の文言。`t('キー')` で取り出す |
| data.js | データ読み込みと整形(座標変換・距離計算) |
| map.js | 地図(canvas)。ドラッグ・ピンチ・まとめ表示・点の描画 |
| views.js | 画面の中身(探す/詳細/人気/豆知識/お気に入り)。`VIEWS` に登録 |
| app.js | 全部をつなぐ。画面の切替・下の面のドラッグ・URL・共有・現在地 |
| style.css | 見た目(スマホ優先、900px以上でPC用の2列) |
| data.json / sake.json / rank.json / works.json | データ(ビール・日本酒・人気順位・豆知識) |

## よくある追加のしかた

- **お酒の種類を足す(例: ワイン)**: データ(wine.json)を置き、config.js の `TYPES` に1行足し、`SPRITES` に色、i18n.js に名前を足す。チップと地図の点は自動で増える。
- **タブを足す**: views.js に画面関数を書き `VIEWS` に登録、config.js の `TABS` に1行、i18n.js に `tab.○○` を足す。
- **言語を足す**: i18n.js の `D` に言語を1つ足し、`LANGS` に登録。
- **機能のオン/オフ**: config.js の `FEATURES`。
- **豆知識を足す**: works.json に追記。出典URLを必ず確認してから(著作物の画像は使わない)。
- **ログイン・みんなの投票集計**: store.js の `setVote` / `toggleFav` を保存先(Supabaseなど)に差し替える一点で足りる設計。

## 守ること
- 日本酒データは「さけのわ」(https://sakenowa.com)の表示が必須。about.html にクレジットあり。
- 20歳未満の飲酒を勧めない注意書きを残す。広告(AdSense)は後から。
