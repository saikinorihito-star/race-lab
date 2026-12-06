# Race Lab 引き継ぎ 2026-12-06 — 回帰テスト復旧
基準：main、調査前 4e1902eef765e9d1a9929e80b961c74da1750676（2026-12-03）。従来の詳細仕様は [11月26日の記録](RACE_LAB_HANDOVER_2026-11-26.md) と [11月23日の記録](RACE_LAB_HANDOVER_2026-11-23.md) を参照。正式モデル制約は [Design01厳守事項](APPROVED-DESIGN01-READFIRST.md)。
## 今回確認したこと
- 最新の本体変更 smooth2 は東京のタッチ端末で遠距離カメラ切替時の同期WebGL画像コピー・読み戻しを省略。近距離パン、決勝線、デスクトップのディゾルブは維持する実装。実機のFPS改善は未計測。
- 12月3日の旧CIは141件中85合格、56失敗。失敗には分離テストの依存関数欠落・旧実装の文字列検査も含む。全て実アプリ不具合とは断定しない。[旧CI](https://github.com/saikinorihito-star/race-lab/actions/runs/47027641994)
## 今回の変更
- fa7defe9d57b9abaabef55694b9946149fc01519：馬名・順位表示のテストに実際の共有raceOverlayInterval、clampTokyoVisualLane、表示位置の模擬入力、更新時刻を提供。既存の検査条件を削除していない。
- 12d48f40d7ac21dc0fe63e9c421d19a0dea6dfb5：中山単走の発馬比較で東京の現行共有sampleStartDelayを参照、同一時刻の骨格再評価省略関数に合わせた静的検査。旧CI同条件141件中105合格・36失敗（20件改善）。[CI](https://github.com/saikinorihito-star/race-lab/actions/runs/47603293401)
- ef0c16b7348a49952e53bb963ab7c67bf8020665：発馬遅延の正負ゼロを経過時間として等価に比較。非ゼロの差は引き続き厳密検査。
- 263f36104000dc5d8a688dc3322616d81b6c3e71：CIのHTML・mjs変更時の起動対象を拡張、現行race-*.test.mjs、中山エンジン等、東京タッチ端末カメラのテストを別ジョブで実行。旧ジョブは維持し、失敗を隠さない。[拡張CI](https://github.com/saikinorihito-star/race-lab/actions/runs/47603402376)（記録時点実行中）。
- 今回は検証基盤と記録のみ更新。走行本体、能力、承認済みGLB、画質、保存、同期設定は変更していない。
## 未解決・次回優先
1. 旧2/4/8/18頭のテストを現行sharedRaceTick・race-runner-profileに接続。従来の停止・衝突・柵・隊列形成の数値基準は維持。テストを通す目的で基準を緩めない。
2. ターフビジョンのuv不足モック、ゲート・カメラ・樹木・能力テストの旧文字列検査を現行の振る舞い検査へ移行し、実装不具合と区別する。
3. 拡張CI全ジョブの結果を確認し、失敗ごとに原因を分類。東京実コース・中山全ルート・接触・走行の滑らかさを再検証。
4. iPhone実機：smooth2のカット時カクつき、ゴール前先頭馬見切れ、30/60FPSの挙動、発熱、同期を確認。Mac実機：ディゾルブ、フレーム時間、同期を別に確認。両端末とも今回実機未確認。自動テストは実機代替ではない。
5. 前詰まり・追い抜き成立・能力バランスの調整は既存安全基準と対照試験を維持して進める。
## アプリURL
- 東京: https://saikinorihito-star.github.io/race-lab/tokyo-turf-a-elevation-rebuild.html?relief=3&model=design01&group=18&v=smooth2
- 中山: https://saikinorihito-star.github.io/race-lab/nakayama-course-preview.html?v=smooth2
vはキャッシュ回避用。中山に東京smooth2固有の変更を実装したという意味ではない。今回の公開画面・実機動作は未確認。
