# some clouds

数学・電験の学習記録、こくもたちの作品、アプリ・ゲームへの入口となる静的サイトです。

- 公開URL: https://sakurak02.github.io/some-clouds/
- 公開: GitHub Pages / `.github/workflows/deploy-pages.yml`
- 必要環境: Node.js 24（追加パッケージのインストール不要）

## 更新と公開

既存のHTML、Timeline・開発日記・読書ノートのMarkdownを従来どおり編集してください。VS Codeや記録データの設定変更は不要です。

```sh
npm test
npm run build
npm run check:seo
```

npmがない環境では、順に `node --test`、`node scripts/build.mjs`、`node scripts/check-seo.mjs` でも実行できます。

`build` は既存の開発・読書ページ生成の後に、一度だけSEO設定を更新します。`build:development` / `build:reading` も同じ一連のビルドを実行し、サイトマップなどの更新漏れを防ぎます。生成したHTML・`sitemap.xml`・`feed.xml` も差分を確認してください。生成ページへの本文の直接編集は次回ビルドで上書きされるため、元のMarkdownまたは生成スクリプトを編集します。

ローカル表示の例:

```sh
python3 -m http.server 8000
```

`http://localhost:8000/` をPCとスマートフォン幅で確認します。公開URLの `/some-clouds/` はSEO設定にのみ使用し、既存の相対リンクは維持しています。

`main` へのpushで、テスト → ビルド → SEO・内部リンク検査 → 公開を実行します。いずれかが失敗した場合は公開しません。Pull Requestでは同じ検査を実行し、公開は行いません。公開後はActionsの成功と実際のページを確認してください。

## SEO設定の管理

処理を `scripts/seo.mjs`、HTML検査を `scripts/seo-html.mjs`、公開前検査を `scripts/check-seo.mjs` にまとめています。既存ビルドに組み込んであり、別のサイト生成ツールや二重のサイトマップ生成処理はありません。

### タイトル・説明文・canonical

主要ページの固有タイトル・説明文は `scripts/seo.mjs` の `settings` で管理します。画面上の説明文を増やす必要はありません。新しい開発日記・読書ノートは元データのタイトル・日付・著者・本文から自動設定します。

手書きのHTMLを追加する場合は、固有の `<title>`、`<meta name="description">`、本文の `h1` を用意してください。未設定の場合は見出しや本文から補いますが、意図どおりの説明になっているか確認してください。固有の説明を管理したい主要ページは `settings` に登録します。

全HTMLを自動発見し、公開URLを使ったcanonical、OGP、Twitterカード、JSON-LD、RSSの発見リンクを `<!-- seo:start -->` 内に生成します。この範囲は直接編集せず生成元を更新してください。`index.html` のcanonicalは末尾 `/` のURLとし、通常のHTML記事は既存の `.html` URLを保ちます。

旧 `/books/` は現在の数学教材Shopへ転送し、同じ転送先をcanonicalに指定します。内容の異なる壁紙Shopへのcanonicalは使用しません。旧URL自体は残します。

### サイトマップと所有権確認

[`sitemap.xml`](https://sakurak02.github.io/some-clouds/sitemap.xml) は実在する、インデックス対象かつ自己canonicalのHTMLから毎回再生成します。新規ページの手作業でのリスト追加は不要です。`noindex` ページ、所有権確認HTML、404、転送用の旧Booksは掲載しません。`assets`・`scripts`・`templates`・隠しフォルダは探索対象外です。

`lastmod` はGit履歴の実更新日時を使用し、ビルド時刻で全ページを更新しません。開発・読書の生成ページは元データと生成スクリプトの履歴も参照します。履歴のない新規ファイルには日時を捏造せず、コミット後の公開ビルドで反映します。Actionsでは全履歴を取得します。

ホスト直下の既存 [`robots.txt`](https://sakurak02.github.io/robots.txt) はこのサイトマップを案内済みです。プロジェクト配下に別のrobots.txtは作りません。既存の所有権確認ファイル、確認meta、アクセス解析設定は維持します。Search Console等で手動送信する場合も同じサイトマップURLを使用してください。

### 構造化データ・画像・内部リンク

WebSite・WebPageに加え、アプリ一覧・キャラクター紹介・壁紙Shopの表示内容からItemListを生成します。「こくもログ」は案内ページから実際のWebアプリを示すWebApplicationを設定します。架空のレビュー・評価は追加しません。壁紙商品はBOOTH側が販売ページであり、この案内サイトでは購入条件を重複管理せず一覧として扱います。

キャラクター紹介にはカード単位の安定したアンカーを追加します。公開前検査は通常リンク、アンカー、画像・スクリプト・スタイルシート参照、構造化データ内の内部URLを確認します。同じGitHub Pagesホストでも数学・電験など別リポジトリのサイトは外部リンクとして扱います。外部サービスの可用性はローカル検査の対象外です。

画像のaltは内容を説明し、装飾画像は `alt=""` と `aria-hidden="true"` にします。追加画像にもaltを記載してください。ローカル画像は縦横比に合うwidth・heightと非同期デコードを自動補完します。トップの雲は既存CSSの比率・配置を維持します。2枚目以降のキャラクター画像は遅延読み込みにします。Aboutの埋め込みロゴは同じPNGデータを `assets/brand/k-project.png` に分離し、HTMLを軽量化しています。

### RSSの方針

静的な商品・キャラクター一覧に更新日時を捏造したRSSは作りません。継続的な更新を購読する用途として、既存の開発日記Markdownから [`feed.xml`](https://sakurak02.github.io/some-clouds/feed.xml) を生成します。最新30件、日付の降順です。日付しかない記録はその日の日本時間0時として出力します。元Markdownのない旧HTML記事はRSSに新着として追加しません。画面上の新しいバナーや説明文は追加せず、headの発見リンクで購読できます。

### 公開前検査とテスト

`check:seo` はcanonical・固有タイトル/説明文・アクティブ言語のh1・見出しの段飛び・alt/画像サイズ・重複ID・JSON-LD・OGP画像・内部リンク/アンカー・サイトマップの過不足・RSSのURL/日付/重複を検査します。日英切り替えで非表示になっている見出しは二重カウントしません。Timelineの見出しは元の文字サイズを保つクラスを付けて段飛びを補正します。

`node --test` は既存のMarkdown生成に加え、新規ページの自動発見、noindex/所有権確認の維持、再ビルドの安定性、リンク切れや重複メタ情報の検出、RSS/XML/JSON-LDのエスケープ、画像の比率を検証します。

検査は検索順位やインデックス登録を保証するものではありません。公開後の登録状況・検索結果はSearch Consoleで継続確認してください。

参考: [Googleのサイトマップ作成方法](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)、[canonicalの整理](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)、[ソフトウェアアプリの構造化データ](https://developers.google.com/search/docs/appearance/structured-data/software-app)。
