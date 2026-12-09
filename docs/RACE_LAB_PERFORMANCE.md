# Race Lab 性能比較の使い方

## GitHub の自動比較

PRで「Race Lab performance comparison」が動きます。結果ページの Summary と `race-perf` アーティファクト（生データ JSON、要約 Markdown）を確認できます。PRの基準コミットとマージ候補を同一ランナー、同一Node、同じ登録馬・ペース・馬場・頭数で交互に計測します。ウォームアップは集計から除きます。数値が遅くなっただけではCIを失敗にしません。異常な計測条件やレースデータはエラーにします。

中山芝 A2000m / B3600m、18頭・同じシード・発走から30秒分の計算です。計測対象はエンジン準備、1,800ステップの計算、30ステップ区間p95です。**実機の画面起動・FPSとは別物**です。混雑したCIランナーの1回の測定で優劣を断定せず、特に速度差が大きい場合は同条件で再測定します。

```sh
git worktree add --detach ../race-lab-base BASE_COMMIT
node scripts/race-perf.mjs ../race-lab-base . /tmp/race-perf
```

両ディレクトリは同じリポジトリの対象コミットで、計測対象のソースは未コミット変更のない状態に揃えてください。

## iPhoneとMacの実測（別集計）

`scripts/browser-perf.mjs` は、計測時だけフレーム間隔を記録し、結果をJSONとして端末に保存できます。アプリの表示や保存データは変更せず、外部送信しません。開発用に同じオリジンで計測ファイルを配信した状態で、開発者用コンソールから使用します。現在の公開版に操作ボタンは追加していません。

1. iPhoneはホーム画面アプリをMac SafariのWebインスペクタで選択。MacはSafariで計測ページを開く。機種・OS・ブラウザ・画面モードを記録する。
2. 東京芝2400m・18頭・等倍・同一の馬設定とモデルで再生する。ネットワークが安定してから、同じ場面・画質で測る。タブを切り替えない。
3. 同じ端末・条件で変更前後を各3回以上測る。計測区間だけを比較し、iPhoneとMacを合算しない。

```js
const probe = await import('./scripts/browser-perf.mjs');
const result = await probe.captureBrowserFrames({
  revision: '対象コミット', device: '機種 / OS / Safariバージョン / ホーム画面または通常タブ',
  scenario: '東京芝2400m・18頭・等倍・同一モデル・スタート後',
  warmupSeconds: 2, seconds: 12
});
console.table(result.metrics);
probe.saveBrowserCapture(result);
```

平均FPS、中央値、p95、33.3ms超の割合（大きく間が空いたフレームの割合）を記録します。これはブラウザの描画コールバック間隔で、GPU時間ではありません。起動から操作可能になる時間と実機の描画カウンターは、別項目として今後統合します。
