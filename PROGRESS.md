# PROGRESS.md — 進行状況ボード

Antigravity と Claude が、いま誰が何をしているかを共有するファイルです。正本は `origin main` にあるこのファイルです。書き方のルールは `CLAUDE.md` のセクション 3 にあります。

このリポジトリは Public です。トークン、API キー、個人情報、未公開にしたい内容は書かないでください。

## 進行中

### オーバーレイのスキャン精度を改善する
- 担当: Claude（スレッド「オーバーレイのスキャン精度を改善する」）
- 状態: 確認待ち（1920×1080 の実画面18枚でヒーロー216枠とTABのアイテム数36列がすべて正解になるよう調整して push 済み。別の解像度の実画面は未検証）
- 触るファイル: `src/utils/hudScanner.ts`、`src/utils/hudScanner.test.ts`、`src/components/OverlayApp.tsx`、`src/main.tsx`、`src-tauri/src/capture.rs`、`CLAUDE.md`
- ブランチ: `main`
- 次の一手: 新しいテスト版で須藤さんが試合中に確認し、外れた画面があれば調整する
- 更新: 2026-12-27 23:14 JST

### 次の試合の目標チェックを追加する
- 担当: Claude（スレッド「Webとデスクトップの便利機能を提案する」）
- 状態: 確認待ち（PR #1。型チェック・単体テスト139件・ビルドは成功）
- 触るファイル: `src/utils/matchGoals.ts`、`src/utils/matchGoals.test.ts`、`src/components/MatchGoalsCard.tsx`、`src/App.tsx`
- ブランチ: `claude/project-thread-hvuc6o`
- 次の一手: 須藤さんが確認し、問題なければ `main` へマージする
- 更新: 2026-12-27 23:52 JST

## 待ち

### MS Store `1.2.0.0` の審査
- 担当: 須藤さん（審査結果の確認）
- 状態: 審査待ち。通過までバージョン `1.2.0` 固定、`v*` タグ禁止
- 次の一手: 通過後に `CLAUDE.md` セクション 2-④ の手順で `v1.3.0` をリリースする
- 更新: 2026-12-27 22:15 JST

## 最近の完了（新しい順に 10 件まで）

- 2026-12-27 22:21 JST Antigravity: `AGENTS.md` / `CLAUDE.md` / `PROGRESS.md` の読み込みと `origin main` 同期を確認（現在待機中・触るファイルなし）
- 2026-12-27 Claude: 進行状況ボード `PROGRESS.md` と Antigravity 用の入口 `AGENTS.md` を追加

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
