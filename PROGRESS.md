# PROGRESS.md — 進行状況ボード

Antigravity と Claude が、いま誰が何をしているかを共有するファイルです。正本は `origin main` にあるこのファイルです。書き方のルールは `CLAUDE.md` のセクション 3 にあります。

このリポジトリは Public です。トークン、API キー、個人情報、未公開にしたい内容は書かないでください。

## 進行中

### デス分析に「倒された場所」のマップを足す
- 担当: Claude（スレッド「デス分析にマップを足す」）
- 状態: 確認待ち（PR #26。検証3点は通過）
- 触るファイル: `src/components/{DeathMapCard,MatchDetailSections,DiagnosisPanel}.tsx`、`src/App.tsx`（DiagnosisPanel に渡す1行だけ）、`src/utils/{deathMap,objectives,deadlockApi,playerCache,matchCoaching,matchCoachingThreat}.ts` とテスト、`src/types/deadlock.ts`、`CLAUDE.md`
- ブランチ: `claude/project-thread-ce7x0s`
- 次の一手: ZACO さんの確認後に取り込む（`App.tsx` と `deadlockApi.ts` は PR #24 と別の場所）
- 更新: 2026-12-30 17:35 JST

### しまった状態でもスキャンできるようにし、TABの自動スキャンを手動と同じにする（オーバーレイ）
- 担当: Claude（スレッド「オーバーレイのカウンターを分離する」）
- 状態: 確認待ち（PR #25。ZACO さんがテスト版 1.2.18 で確認後に取り込む）
- 触るファイル: `src/components/{OverlayApp,CounterMiniApp}.tsx`、`src/utils/{hudScanner,overlayMini}.ts` とそのテスト、`CLAUDE.md`（バージョンは触らない）
- ブランチ: `claude/project-thread-3qkx12`
- 次の一手: テスト版 1.2.18 の結果を受けて取り込む
- 更新: 2026-12-30 17:23 JST

### 保存待ちの試合を自動で確認して表示する
- 担当: Claude（スレッド「アクセス制限エラーを減らす」）
- 状態: 確認待ち（PR #24。検証3点は通過）
- 触るファイル: `src/App.tsx`、`src/components/{MatchInputSection,MatchWaitNotice}.tsx`、`src/utils/matchWait.ts` とそのテスト、`CLAUDE.md`
- ブランチ: `claude/project-thread-radyml`
- 次の一手: ZACO さんの了承後に取り込む
- 更新: 2026-12-30 17:20 JST

### オーバーレイのスキャン精度を改善する
- 担当: Claude（スレッド「オーバーレイのスキャン精度を改善する」）
- 状態: 確認待ち（TABを開いたら F8 なしでビルド解析する機能を追加して push 済み。試合開始時の自動表示は ZACO さんが動作確認済み）
- 触るファイル: `src/utils/hudScanner.ts`、`src/utils/hudScanner.test.ts`、`src/components/OverlayApp.tsx`、`src/main.tsx`、`src/components/DesktopControlBar.tsx`、`src/utils/desktopBridge.ts`（バージョンは触らない）、`src-tauri/src/capture.rs`、`src-tauri/src/lib.rs`、`CLAUDE.md`
- ブランチ: `main`
- 次の一手: 新しいテスト版で ZACO さんが試合中にTABを開いて確認する
- 更新: 2026-12-28 08:38 JST

### オーバーレイの構成部分をしまえるようにする
- 担当: Claude（スレッド「オーバーレイの便利機能を考える」）
- 状態: 確認待ち（「しまう」で1行のアイコン表示になり、ウィンドウの高さも縮む。push 済み）
- 触るファイル: `src/components/OverlayApp.tsx`、`src/utils/desktopBridge.ts`（バージョンは触らない）
- ブランチ: `main`
- 次の一手: テスト版で ZACO さんが確認する
- 更新: 2026-12-28 11:05 JST

## 待ち

### 品質点検で見つかった5点の修正
- 担当: 4〜5は未定（1〜3は Antigravity が PR #13 で `main` 反映済み）
- 状態: 1（二重起動防止）・2（英語エラーの日本語混入）・3（接続失敗と未検出の区別）は PR #13 で `main` 反映済み（1はテスト版で実機確認待ち）。4（スマホ共有リンク位置）・5（スマホのアイテム図鑑の長さ）は未着手（ZACO さんの指示待ち）。一覧は `docs/HANDOFF.md` のセクション 5
- 次の一手: 1はテスト版で実機確認。4〜5は直すか決まったら着手する
- 更新: 2026-12-29 23:12 JST

### MS Store `1.2.0.0` の審査
- 担当: ZACO さん（審査結果の確認）
- 状態: 審査待ち。通過までバージョン `1.2.0` 固定、`v*` タグ禁止
- 次の一手: 通過後に `CLAUDE.md` セクション 2-④ の手順で `v1.3.0` をリリースする
- 更新: 2026-12-28 21:20 JST

## 最近の完了（新しい順に 10 件まで）

- 2026-12-30 16:53 JST Claude: デスクトップ版の初回の確認（Discord の表示と、試合の Deadlock API への登録）を、起動時の1つのポップアップにまとめた。答えた項目は聞き直さず、閉じた場合は何も送らない。`v1.3.0` から届く（実際の Windows アプリでは未確認）（PR #23）
- 2026-12-30 16:38 JST Claude: オーバーレイの入れ替え候補を、鍵つきの枠が残っていても出すように修正。試合が始まるたびに大きい窓と小さい窓の両方を出す（閉じるのはその試合だけ）。`v1.3.0` から届く（PR #22）
- 2026-12-30 15:03 JST Claude: PR #19 のレビュー4点を修正。APIにない試合は、開いただけでは Steam の枠を使わず、取得ボタンを押した時だけ使う。自動更新で表示が20試合から10試合に減らない。制限中と登録をオフにした後は、続きの登録を送らない（Windows アプリの実機は未確認）（PR #21）
- 2026-12-30 14:10 JST Claude: オーバーレイがクールダウン中のアイテムも読み、入れ替え候補が出ない時があるのを修正。満杯の時に売ったものは再びすすめず、連続キル中の敵への対策を優先。`v1.3.0` から届く（PR #18）
- 2026-12-30 14:10 JST Claude: 管理画面の「デスクトップDL」に、β版の配布リンク（`dlaz.win/beta/…`）が開かれた回数・国・端末などを出す欄を追加。置き場所は管理画面で保存する（公開リポジトリには書かない）（PR #20）
- 2026-12-30 13:53 JST Claude: アクセス制限（429）を減らした。読み込んだ戦績を端末に保存し、終わった試合は聞き直さない。デスクトップ版は、同意した人だけ、ゲーム内で開いた試合の鍵を Deadlock API に登録する（`v1.3.0` から届く。実際の PC での読み取りは未確認）（PR #19）
- 2026-12-30 11:47 JST Claude: `/macro` の「この場面どう動く？」を7場面から26場面に増やし、手順つきに変更。3万ソウル差からの動き方と、差ごとの逆転勝率を追加。`/macro#playbook-behind` で直接開ける。英語設定で `#` 付きリンクの行き先が消える不具合も修正
- 2026-12-30 11:31 JST Claude: デスクトップ版に、オーバーレイが出ない時はDeadlockの画面表示をボーダーレスに変える案内を追加（オーバーレイ表示中とホットキー設定を開いた時に出る）。`v1.3.0` から届く
- 2026-12-30 11:29 JST Claude: オーバーレイに、12枠が全部埋まったら「どれをどれに替えるか」を理由つきで1組だけ出す表示を追加。`v1.3.0` から届く（PR #17、ZACO さんがテスト版で確認済み）
- 2026-12-30 11:03 JST Claude: 日本語の文に出るアイテム名を、ゲームの公式日本語名に統一。購入済みのディスペルマジックなどをまたすすめる不具合も修正。英語名や旧名が混ざるとテストで検出（PR #15）

## 記入テンプレート

```markdown
### 作業名
- 担当: Antigravity または Claude（スレッド名）
- 状態: 調査中 / 実装中 / 検証中 / 確認待ち（ひとこと説明）
- 触るファイル: `path/to/file.ts`
- ブランチ: `main` またはブランチ名
- 次の一手: 次にすること
- 更新: YYYY-MM-DD HH:MM JST
```
