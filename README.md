# My Recipe

iPhoneで使う日本語の個人用レシピ帳です。React、TypeScript、Viteで作成した静的PWAで、ログイン、サーバー側データベース、外部AI APIは不要です。レシピや画像は端末のIndexedDBに保存します。

- [iPhoneでの使い方と無料公開の手順](MANUAL.md)
- [開発・データ構造と検証結果](DEVELOPMENT.md)

## 開発と動作確認

Node.js 24 と npm を使用します。

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

ビルド結果は `dist/` です。PWAの動作は `npm run preview` またはHTTPSの静的ホストで確認してください。開発サーバーでは Service Worker を登録しません。

ブラウザテストを実行するときは Playwright Chromium を準備してください。日本語OCRテストには日本語フォントが必要です。

```sh
npx playwright install chromium
npm run test:e2e
```

既存のChromiumを使用する場合は `RECIPE_CHROMIUM=/path/to/chromium`、稼働中の本番ビルドをテストする場合は `RECIPE_TEST_URL=http://localhost:3000` を指定できます。

## 公開

GitHub Pages 用の手動実行ワークフローを同梱しています。既存のプロジェクトやアカウントから独立しており、リモートへの登録・公開は未実施です。GitHub Pages のプロジェクトURLでも使えるよう、アセットは相対パス、画面遷移はハッシュルート、Service Worker はその配信ディレクトリだけをスコープにします。

無料の GitHub Pages を使う場合、公開リポジトリのソースとアプリ本体を第三者も閲覧できます。入力したレシピ、個人写真、バックアップはアプリ本体と別に管理されます。バックアップファイルを公開リポジトリへ追加しないでください。

## 同梱画像とライブラリ

サンプルの料理写真とホーム画面の料理写真は生成画像です。サンプルレシピは設定から一括削除できます。OCR用のTesseract.jsと日本語データは npm で解決し、ビルド時に同じサイトへ同梱します。依存バージョンは `package-lock.json` に記録しています。
