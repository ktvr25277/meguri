// 文言。新しい言語は D に足し、LANGS に入れます。
import { state } from './store.js?v=20261212k';

export const LANGS = ['ja', 'en'];
export const PREFS = [["北海道","Hokkaido"],["青森","Aomori"],["岩手","Iwate"],["宮城","Miyagi"],["秋田","Akita"],["山形","Yamagata"],["福島","Fukushima"],["茨城","Ibaraki"],["栃木","Tochigi"],["群馬","Gunma"],["埼玉","Saitama"],["千葉","Chiba"],["東京","Tokyo"],["神奈川","Kanagawa"],["新潟","Niigata"],["富山","Toyama"],["石川","Ishikawa"],["福井","Fukui"],["山梨","Yamanashi"],["長野","Nagano"],["岐阜","Gifu"],["静岡","Shizuoka"],["愛知","Aichi"],["三重","Mie"],["滋賀","Shiga"],["京都","Kyoto"],["大阪","Osaka"],["兵庫","Hyogo"],["奈良","Nara"],["和歌山","Wakayama"],["鳥取","Tottori"],["島根","Shimane"],["岡山","Okayama"],["広島","Hiroshima"],["山口","Yamaguchi"],["徳島","Tokushima"],["香川","Kagawa"],["愛媛","Ehime"],["高知","Kochi"],["福岡","Fukuoka"],["佐賀","Saga"],["長崎","Nagasaki"],["熊本","Kumamoto"],["大分","Oita"],["宮崎","Miyazaki"],["鹿児島","Kagoshima"],["沖縄","Okinawa"]];
const PEN = Object.fromEntries(PREFS);

const D = {
  ja: {
    'app.title': '造り手めぐり', 'beta': 'β版',
    'tagline': '旅先で、｜いちばん近い｜造り手へ。',
    'tagline.sub': 'クラフトビールと日本酒。｜造っている場所で味わう、｜日本のお酒の地図です。',
    'tab.explore': '探す', 'tab.popular': '人気', 'tab.tips': '豆知識', 'tab.favs': 'お気に入り',
    'hero.pref': '都道府県から探す', 'hero.go': '地図で探す', 'hero.near': '現在地の近くを探す', 'hero.stats': 'ビールの醸造所 {b}か所｜日本酒の蔵 {s}か所｜(うち地図に出せる蔵 {m})',
    'bn.explore': '近くの造り手', 'bn.explore.d': '旅先で、｜いちばん近い｜醸造所・酒蔵が｜分かる', 'bn.popular': '人気のお酒', 'bn.popular.d': 'いま人気の｜日本酒',
    'bn.tips': '作品の豆知識', 'bn.tips.d': 'アニメ・映画に｜出てきた｜お酒の話', 'bn.favs': 'お気に入り', 'bn.favs.d': '☆で集めて、｜味の近い｜お酒も見つかる', 'map.title': '造り手マップ', 'totop': 'ページの上へ',
    'pref.all': '全国', 'locate': '現在地', 'locate.fail': '現在地を取得できませんでした。端末の位置情報の許可を確認してください。',
    'zoom.in': '拡大', 'zoom.out': '縮小',
    'here.title': '地図に見えている造り手', 'here.count': '{n}件', 'here.lead': '地図の丸の数字を全部足した数です。地図の中心に近い順に並びます。',
    'legend.b': 'ビールの醸造所', 'legend.s': '日本酒の蔵', 'legend.c': '濃い丸=まとまり(押すと拡大)', 'legend.t': '地図の見かた', 'tip.has': '豆知識あり', 'login.btn': 'ログイン', 'login.google': 'Googleでログイン', 'login.or': 'または、メールでログイン', 'login.me': 'アカウント', 'login.title': 'ログイン / 新規登録', 'login.why': 'ログインすると、☆と投票がほかの端末にも残り、みんなの投票数に数えられます。', 'login.how': 'メールアドレスを入れると、ログイン用のリンクが届きます。パスワードは要りません。', 'login.email': 'メールアドレス', 'login.send': 'ログイン用のリンクを送る', 'login.sending': '送っています…', 'login.sent': '{e} にリンクを送りました。メールを開いて、リンクを押してください。(届かないときは迷惑メールも見てください)', 'login.fail': '送れませんでした。しばらくしてからもう一度お試しください。', 'login.bad': 'メールアドレスの形が正しくありません。', 'login.note': 'メールアドレスは、ログインの確認だけに使います。', 'login.in': 'ログイン中', 'login.synced': '☆と投票は、このアカウントに保存されます。', 'login.logout': 'ログアウト', 'login.ok': 'ログインしました。☆と投票をまとめました。', 'login.out': 'ログアウトしました。', 'login.err': 'ログインできませんでした。もう一度お試しください。', 'guide.1': '行きたい所に☆', 'guide.1.d': '地図や一覧、詳細の☆を押すと、ここに集まります。', 'guide.2': '旅の前に見返す', 'guide.2.d': '行き先ごとの「行きたい所リスト」として、あとで一覧で見られます。', 'guide.3': '似た好みのお酒も', 'guide.3.d': '☆を入れるほど、味の近い造り手が下に出ます。', 'hint.fav': '行きたい所は☆で「お気に入り」に入れておくと、あとで一覧で見られます。', 'nomap': 'この蔵は住所を確認中のため、地図に点がありません。', 'pref.map': '{p}の地図を見る', 'tips.more': '豆知識を募集中', 'tips.more.d': 'これからも｜増やしていきます', 'voted.mark': '投票済み', 'detail': '詳細', 'close': '閉じる', 'pop.rank': '人気 {n}位', 'pop.src': '出典: さけのわ(スコアは利用者の評価の集計)', 'tip.see': '豆知識を読む', 'tip.in': 'この造り手が出てくる作品', 'legend.n': '黄色の番号=一覧と同じ番号', 'pref.pick.title': '都道府県から選ぶ', 'pref.pick': '都道府県を選ぶと、その県の造り手が番号つきで地図に出ます。地図の丸を押して拡大してもかまいません。', 'rowhint': '黄色の番号は地図の点と同じです。押すと地図がそこへ寄ります。', 'tips.where': '場所', 'tips.mapnote': '地図の目安(市の中心付近)', 'pop.score': 'さけのわのスコア', 'pop.votes': 'あなたの感想(数字はみんなの投票数。ログインすると集計に入ります)',
    'here.empty': 'この範囲には、まだ造り手がありません。地図を動かしてみてください。',
    'more': 'もっと見る', 'back': '一覧にもどる', 'close': '閉じる',
    'age': 'お酒は20歳になってから。飲んだら運転しないでください。','unloc.title': '住所が未確認で、地図に出せていない蔵', 'unloc.hint': '都道府県を選ぶと、ここに名前が出ます。',
    'type.beer': 'ビール', 'type.sake': '日本酒',
    'fav.add': '☆ お気に入り', 'fav.on': '★ お気に入り済み', 'site': 'ホームページ', 'gmap': 'Googleマップ', 'share': '共有',
    'share.copied': 'リンクをコピーしました。',
    'tour': '見学', 'lang': '対応言語', 'tbd': '調査中', 'open': '開業', 'brands': '代表的な銘柄', 'loc.est': '位置は、名前から割り出した目安です', 'check': '見学できるか・対応言語は、お出かけ前に公式サイトでご確認ください。', 'drive': '運転する方は飲まないで。電車・タクシーをご利用ください。', 'fav.aria': '{n} をお気に入りにする', 'zoomhint': '地図を拡大するか、都道府県を選ぶと、近い順に並びます。いまは北から南の順です。', 'pop.more': 'もっと見る', 'pop.beer.note': 'ビールの人気順は、投票が集まってから出します。',
    'vote.q': 'ここのお酒はどうでしたか?', 'vote.q2': 'この銘柄はどうでしたか?', 'vote.1': '好き', 'vote.2': 'まあまあ', 'vote.3': '合わない',
    'vote.note': '投票は、このブラウザに保存されます。みんなの集計は、ログイン機能のあとに出ます。', 'voted': '投票しました。',
    'pop.title': '人気の日本酒', 'pop.lead': '日本酒のレビューサイト「さけのわ」で、{ym}に人気だった銘柄です。', 'pop.beer': 'ビールの人気順は、投票が集まってから出します。', 'pop.seemap': '造り手を地図で見る',
    'tips.title': '作品に出てきたお酒', 'tips.lead': 'アニメ・映画・ドラマなどに登場したお酒と、その造り手。出典を確認できたものだけ載せています。',
    'tips.none': '出典を確認できた話から、順に載せていきます。', 'tips.drink': '登場したお酒', 'tips.src': '出典', 'tips.date': '確認日',
    'favs.title': 'あなたのお気に入り', 'favs.lead': '☆ を押すと、ここに集まります。', 'favs.none': 'まだお気に入りはありません。',
    'sim.title': '味が近い日本酒', 'sim.lead': '好みが近い人が好きなお酒は、投票が集まると出せるようになります。それまでは、お気に入りの蔵の味に近い日本酒を出します。', 'sim.none': '日本酒の蔵をお気に入りに入れると、味の系統が近い銘柄が出ます。',
    'flav': ['華やか', '芳醇', '重厚', '穏やか', 'ドライ', '軽快'],
    'login.soon': 'ログイン(準備中)', 'login.msg': 'ログインは準備中です。お気に入りと投票は、いまはこのブラウザに保存されます。',
    'info.title': 'このサイトについて',
    'foot.1': 'お酒は20歳になってから。飲酒運転は法律で禁止されています。',
    'foot.2': 'ビールの醸造所: きた産業「クラフトビール全国醸造所リスト」(取得できた分)。位置は国土地理院の住所検索で割り出しました。2022年に開業した所は、まだ含まれていません。',
    'foot.3': '日本酒の蔵・銘柄・味の傾向・人気順: さけのわのデータを使っています。蔵の位置は、名前から割り出した目安です。',
    'foot.4': '閉店や移転が反映されていない場合があります。お出かけの前に、公式の案内をご確認ください。',
    'foot.5': 'お気に入りと投票は、お使いのブラウザにだけ保存されます。',
    'link.about': 'サイトについて・データの出典', 'link.privacy': 'プライバシーポリシー', 'err': 'データを読み込めませんでした。',
    'dist': '{km} km', 'near': '現在地から',
  },
  en: {
    'app.title': 'Brewery Trail', 'beta': 'Beta',
    'tagline': 'Find the nearest maker, wherever you travel.',
    'tagline.sub': "Craft beer and sake. A map of Japan's drinks, to enjoy right where they are made.",
    'tab.explore': 'Explore', 'tab.popular': 'Popular', 'tab.tips': 'Stories', 'tab.favs': 'Favorites',
    'hero.pref': 'Pick a prefecture', 'hero.go': 'Open the map', 'hero.near': 'Find makers near me', 'hero.stats': '{b} breweries ・ {s} sake breweries ({m} on the map)',
    'bn.explore': 'Makers near you, on a map', 'bn.explore.d': 'See the closest brewery or sake brewery on your trip', 'bn.popular': 'Popular drinks', 'bn.popular.d': 'This month\'s popular sake',
    'bn.tips': 'Stories', 'bn.tips.d': 'Drinks that appeared in anime and films', 'bn.favs': 'Favorites', 'bn.favs.d': 'Collect with ☆, and find similar tastes', 'map.title': 'Maker map', 'totop': 'Back to top',
    'pref.all': 'All Japan', 'locate': 'Near me', 'locate.fail': 'Could not get your location. Please check the location permission on your device.',
    'zoom.in': 'Zoom in', 'zoom.out': 'Zoom out',
    'here.title': 'Makers on the map', 'here.count': '{n}', 'here.lead': 'The total of the circle numbers on the map, nearest to the map center first.',
    'legend.b': 'Brewery', 'legend.s': 'Sake brewery', 'legend.c': 'Dark circle = group (tap to zoom)', 'legend.t': 'Map key', 'tip.has': 'Story', 'login.btn': 'Log in', 'login.google': 'Continue with Google', 'login.or': 'or log in by email', 'login.me': 'Account', 'login.title': 'Log in / Sign up', 'login.why': 'Log in to keep your stars and votes on every device and count toward the shared totals.', 'login.how': 'Enter your email and we will send a login link. No password needed.', 'login.email': 'Email address', 'login.send': 'Send login link', 'login.sending': 'Sending…', 'login.sent': 'We sent a link to {e}. Open the email and tap the link. (Check spam too.)', 'login.fail': 'Could not send. Please try again later.', 'login.bad': 'The email address looks wrong.', 'login.note': 'Your email is used only to confirm login.', 'login.in': 'Logged in', 'login.synced': 'Your stars and votes are saved to this account.', 'login.logout': 'Log out', 'login.ok': 'Logged in. Stars and votes merged.', 'login.out': 'Logged out.', 'login.err': 'Login failed. Please try again.', 'guide.1': 'Star places to visit', 'guide.1.d': 'Tap ☆ on the map, list or details and they gather here.', 'guide.2': 'Review before your trip', 'guide.2.d': 'Use it as your own must-visit list, viewable later.', 'guide.3': 'Find similar tastes', 'guide.3.d': 'The more you star, the better the suggestions below.', 'hint.fav': 'Star places you want to visit; see them all later in Favorites.', 'nomap': 'Address not confirmed yet, so no pin on the map.', 'pref.map': 'See {p} on the map', 'tips.more': 'More stories coming', 'tips.more.d': 'We keep adding them', 'voted.mark': 'Voted', 'detail': 'Details', 'close': 'Close', 'pop.rank': 'Rank {n}', 'pop.src': 'Source: Sakenowa (score from user ratings)', 'tip.see': 'Read the story', 'tip.in': 'Appears in', 'legend.n': 'Yellow number = same as list', 'pref.pick.title': 'Choose a prefecture', 'pref.pick': 'Pick a prefecture to see its makers as numbered dots, or tap a circle on the map to zoom in.', 'rowhint': 'Yellow numbers match the map. Tap a row to zoom there.', 'tips.where': 'Where', 'tips.mapnote': 'Approximate (city center)', 'pop.score': 'Sakenowa score', 'pop.votes': 'Your take (numbers are votes from everyone; log in to be counted)',
    'here.empty': 'No makers in this area yet. Try moving the map.',
    'more': 'Show more', 'back': 'Back to list', 'close': 'Close',
    'age': 'You must be 20+ to drink in Japan. Never drink and drive.','unloc.title': 'Sake breweries without a confirmed address (not on the map)', 'unloc.hint': 'Choose a prefecture to list them here.',
    'type.beer': 'Beer', 'type.sake': 'Sake',
    'fav.add': '☆ Favorite', 'fav.on': '★ Saved', 'site': 'Website', 'gmap': 'Google Maps', 'share': 'Share',
    'share.copied': 'Link copied.',
    'tour': 'Tour', 'lang': 'Languages', 'tbd': 'To be checked', 'open': 'Opened', 'brands': 'Brands', 'loc.est': 'Position is estimated from the name', 'check': 'Please check the official site for tours and languages before you go.', 'drive': 'If you are driving, do not drink. Use trains or taxis.', 'fav.aria': 'Favorite {n}', 'zoomhint': 'Zoom in or pick a prefecture to sort by distance. Now sorted north to south.', 'pop.more': 'Show more', 'pop.beer.note': 'Popular beers will appear once votes come in.',
    'vote.q': 'How were the drinks here?', 'vote.q2': 'How was this brand?', 'vote.1': 'Love it', 'vote.2': "It's OK", 'vote.3': 'Not for me',
    'vote.note': "Votes are saved in this browser. Everyone's totals will appear after login is added.", 'voted': 'Vote saved.',
    'pop.title': 'Popular sake', 'pop.lead': 'Brands that were popular on the sake review site Sakenowa in {ym}.', 'pop.beer': 'Beer rankings will appear once enough votes come in.', 'pop.seemap': 'See the maker on the map',
    'tips.title': 'Drinks seen in films and shows', 'tips.lead': 'Anime, films and dramas that feature a drink, and who makes it. Only tips with a verified source are listed.',
    'tips.none': 'We will add tips one by one, as we verify their sources.', 'tips.drink': 'Drink', 'tips.src': 'Source', 'tips.date': 'Checked on',
    'favs.title': 'Your favorites', 'favs.lead': 'Tap ☆ and it collects here.', 'favs.none': 'No favorites yet.',
    'sim.title': 'Sake with a similar flavor', 'sim.lead': 'Drinks loved by people with similar taste will show once enough votes are in. Until then, we show sake with a flavor close to your favorite breweries.', 'sim.none': 'Save a sake brewery as a favorite and similar-tasting brands will appear.',
    'flav': ['Floral', 'Rich', 'Full-bodied', 'Gentle', 'Dry', 'Light'],
    'login.soon': 'Log in (soon)', 'login.msg': 'Login is coming soon. For now, favorites and votes are saved in this browser.',
    'info.title': 'About this site',
    'foot.1': 'Drink responsibly. You must be 20 or older in Japan, and drunk driving is illegal.',
    'foot.2': 'Breweries: Kita Sangyo craft brewery list (the parts available). Positions via the Geospatial Information Authority of Japan address search. Breweries opened in 2022 are not included yet.',
    'foot.3': 'Sake breweries, brands, flavor and popularity: data from Sakenowa. Sake positions are estimated from names.',
    'foot.4': 'Closures and moves may not be reflected. Check the official info before you go.',
    'foot.5': 'Favorites and votes are saved only in this browser.',
    'link.about': 'About · Data sources', 'link.privacy': 'Privacy policy', 'err': 'Could not load the data.',
    'dist': '{km} km', 'near': 'From you',
  },
};

export function t(k, v) {
  let s = (D[state.lang] || D.ja)[k];
  if (s === undefined) s = D.ja[k];
  if (s === undefined) return k;
  if (v && typeof s === 'string') for (const a in v) s = s.replace('{' + a + '}', v[a]);
  return s;
}
export const prefName = p => (state.lang === 'ja' ? p : PEN[p] || p);
export const pick = o => (o ? o[state.lang] || o.ja : '');
