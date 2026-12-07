# Race Lab — 競馬レース展開シミュレーター（試作 v0.1）

> **現在の3D競馬シミュレーション開発状況（2026-11-23）**：最新の引き継ぎ事項・進行中の修正・検証課題は **[3D版引き継ぎ資料](docs/RACE_LAB_HANDOVER_2026-11-23.md)** を参照してください。3D本体は [東京芝A Race Lab](tokyo-turf-a-elevation-rebuild.html?relief=3&model=design01&group=18) です。以下のv0.1説明は旧2D PWAに関する情報で、3D版の実装状況を表すものではありません。

> **正式採用モデルの厳守事項（2026-11-19）**：BabylonJSでユーザーが承認した茶色の馬・青ゼッケン4・青白菱形勝負服は、**元Meshyモデル `Meshy_AI_Blue_Ribbon_Racer_1117140038_texture.glb`** が唯一の正解。球体から制作した似た別モデル・旧UV破損GLBは採用不可。元の外観を保持して1頭のギャロップ確認を先に完成させ、ユーザー承認後に18頭へ。検証事項・SHA-256は **[docs/APPROVED-DESIGN01-READFIRST.md](docs/APPROVED-DESIGN01-READFIRST.md)** を必ず先に読むこと。


**京都芝（3D・初版）**：[Race Labで開く](nakayama-course-preview.html?venue=kyoto&group=full&v=kyoto1) · [仕様・一次情報・検証記録](docs/RACE_LAB_KYOTO_HANDOVER.md)。

**阪神芝（3D）**：[Race Labで開く](nakayama-course-preview.html?venue=hanshin&group=full&v=hanshin1-width) · [仕様・一次情報・検証記録](docs/RACE_LAB_HANSHIN_HANDOVER.md)。

18頭の脚質・スピード・スタミナ・末脚を設定し、架空の競馬レースを再生する **iPhone向けPWA** です。

## できること
- 18頭の馬名・脚質・3能力を編集し、端末内に自動保存／JSONバックアップ・復元
- 距離（1200〜3000m）とペース（標準・ハイ・スロー）を選択
- 架空の速度モデルでレースを計算し、追走風と上空の2つの2Dビューで再生
- 1,000回の仮想レースを集計し、1着率・3着以内率・平均着順を表示
- 一時停止・早送り・再生位置変更
- 対応ブラウザーでは約12秒の録画ファイルを生成（MP4/WebMの形式はブラウザー次第）

## 重要な制約
- **実際の競馬データを用いた機械学習モデルではありません。** 能力値・確率・着順は架空の教育用モデルです。
- レースコースは抽象的な隊列表示で、京都・東京・中山等の実コース形状を再現していません。
- 追走ビューは2Dの疑似立体表示です。3D馬モデルは未実装です。
- 動画保存は `canvas.captureStream` と `MediaRecorder` が必要です。iPhone Safariの仕様・バージョン次第で使えない場合があります。その場合はiPhoneの画面収録をご利用ください。
- iPhoneで保存したファイルは「ファイル」アプリのダウンロードなどを確認してください。
- ブラウザーのローカル保存データは消失する場合があります。現在はクラウド保存・ログイン機能はありません。

## GitHub Pages で公開する手順
1. GitHubで **新規リポジトリ** `race-lab` を作成する（機密データは含めない）。
2. このZIPを展開し、`race-lab-pwa` 内の全ファイル（`index.html` ほか）をリポジトリの**最上位**にアップロードする。`tests/` は任意。
3. GitHubリポジトリの **Settings → Pages → Build and deployment → Deploy from a branch** を選び、`main` / `/(root)` を指定して保存する。
4. 表示されたGitHub Pages URLをiPhone Safariで開く。
5. Safariの共有メニューから **「ホーム画面に追加」** を選ぶ。

※ 公開設定は利用アカウントやリポジトリ種別に応じて利用可否を確認してください。GitHub Pagesに配置したアプリは原則ネット経由でアクセス可能です。利用データの保存は端末内のみです。

## Macでローカル起動
```bash
cd race-lab-pwa
python3 -m http.server 8000
```
その後、Macのブラウザーで `http://localhost:8000` を開きます。

## 自動テスト
```bash
node --test tests/engine.test.mjs
```

## 開発構成
- `engine.mjs` : 乱数シード付き仮想レースエンジン。ブラウザー非依存。
- `worker.mjs` : 別スレッドで1,000回の集計。
- `visual.mjs` : HTML canvas描画（2D）。
- `app.mjs` : iPhone画面・保存・動画出力・操作。
- `styles.css` / `index.html` : 画面設計。
- `sw.js` : PWAオフラインキャッシュ。

## 今後の優先作業
1. 任意のレースをCSVで入力できる機能とバックアップ/復元
2. Three.jsで馬・騎手の3D表示
3. 競馬データ利用規約の確認、購入/利用方法の決定
4. 時系列の学習/検証区分を設けた予測モデル構築（実データ）
5. iPhone Safariで録画機能の実機検証とMP4フォールバック改善

## 注意
出走馬の初期値はすべて架空です。実在レースへの投票判断に用いる目的で作成された精度の保証された予測器ではありません。


## 最新の引き継ぎ（2026-12-06）
[回帰テスト復旧・CI対象拡張・残課題](docs/RACE_LAB_HANDOVER_2026-12-06.md)

## 以前の引き継ぎ（2026-11-26）
[背景改善前の復元ポイント・現在の仕様・次の作業候補](docs/RACE_LAB_HANDOVER_2026-11-26.md)
