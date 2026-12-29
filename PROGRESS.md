# PROGRESS.md — 進行状況ボード

Antigravity と Claude が、いま誰が何をしているかを共有するファイルです。正本は `origin main` にあるこのファイルです。書き方のルールは `CLAUDE.md` のセクション 3 にあります。

このリポジトリは Public です。トークン、API キー、個人情報、未公開にしたい内容は書かないでください。

## 進行中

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

### 「敵6人の内訳」を見てすぐ分かる図にする
- 担当: Claude（スレッド「コーチング内容のパターンを増やす」）
- 状態: 確認待ち（PR #10。内訳の図を常に表示、スキル番号を追加、「自分の動き」タブを「詳細分析」に変え、チーム・ビルド・敵対策も切り替え式に）
- 触るファイル: `src/components/MatchThreatCard.tsx`、`src/components/DiagnosisPanel.tsx`、`src/utils/matchCoachingThreat.ts`、`src/utils/deadlockLogic.ts`、`src/utils/shareCardGenerator.ts`、`src/i18n/localizeAnalysis.ts`、`src/data/heroRoleTags.ts`、`src/components/MatchDetailSections.tsx`、`src/components/MatchTeamSections.tsx`、`src/components/SectionSwitch.tsx`、`src/components/DiagnosisScoreboardTab.tsx`、`src/utils/deadlockLogic.test.ts`、`src/components/MatchCoachingCards.tsx`、`src/components/GuideArticleSection.tsx`、`src/utils/matchCoaching.ts`、`CLAUDE.md`
- ブランチ: `claude/project-thread-70i1aq`
- 次の一手: PR のプレビューを ZACO さんに確認してもらう
- 更新: 2026-12-29 18:41 JST

## 待ち

### MS Store `1.2.0.0` の審査
- 担当: ZACO さん（審査結果の確認）
- 状態: 審査待ち。通過までバージョン `1.2.0` 固定、`v*` タグ禁止
- 次の一手: 通過後に `CLAUDE.md` セクション 2-④ の手順で `v1.3.0` をリリースする
- 更新: 2026-12-28 21:20 JST

## 最近の完了（新しい順に 10 件まで）

- 2026-12-29 15:35 JST Claude: 1試合の診断に、試合で起きたことから出すコーチングと、敵別・スキル別の「誰に、何で削られたか」を追加（PR #9）
- 2026-12-29 14:26 JST Claude: 「6指標の詳細診断」のランク表記を大きくして見やすくした（PR #8）
- 2026-12-29 13:51 JST Claude: ヒーロー解説ページ（`/heroes`、全44体）を追加し、ロール名とスキルの日本語名をゲームの呼び方に統一（PR #7）
- 2026-12-29 10:43 JST Claude: 管理画面に検索された内容（プレイヤー・マッチID・見つからなかった名前）を追加し、プライバシーポリシーを更新（PR #6）
- 2026-12-29 10:25 JST Claude: 管理画面に流入元ごとの行動・段階ごとの割合・前の期間との比較・目印付きリンクを追加（PR #5）
- 2026-12-29 03:19 JST Claude: マクロガイドに橋バフ・ミッドボス・壺・裂け目の価値、レーンを離れる判断と損得計算を追加し、ミクロガイドを新設（PR #4）
- 2026-12-28 18:49 JST Claude: 1試合の診断を「まとめ・自分の動き・チーム・ビルド・敵対策」の5タブに整理し、振り返りメモ・プロンプト表示・生データの欄を外した（PR #3）
- 2026-12-28 09:43 JST Claude: おすすめカウンターを全44ヒーローの組み合わせで見直し、実戦データ（`src/data/counterItemStats.ts`）で並べる方式に変更。アイテム説明の数値と脅威タグも修正
- 2026-12-28 09:42 JST Claude: マクロ解説の復活時間を11月29日のゲーム更新に合わせて修正（中型キャンプ4:40、大型5:20、木箱・黄金像2:45）
- 2026-12-28 09:03 JST Claude: 上部ヘッダーのナビと言語切替の重なりを修正（PR #2）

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
