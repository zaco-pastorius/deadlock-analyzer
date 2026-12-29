# PROGRESS.md — 進行状況ボード

Antigravity と Claude が、いま誰が何をしているかを共有するファイルです。正本は `origin main` にあるこのファイルです。書き方のルールは `CLAUDE.md` のセクション 3 にあります。

このリポジトリは Public です。トークン、API キー、個人情報、未公開にしたい内容は書かないでください。

## 進行中

### 規約に触れそうな所を直す
- 担当: Claude（スレッド「規約に触れそうな所を直す」）
- 状態: 実装中（引き継ぎ担当による仮登録。詳しい内容は担当スレッドが更新する）
- 触るファイル: 未定（デスクトップ版の更新案内、Discord の表示設定、プライバシーポリシー周辺の見込み）
- ブランチ: 未定
- 次の一手: 修正を検証し、ZACO さんに確認する
- 更新: 2026-12-29 21:48 JST

### 全体の品質を点検する
- 担当: Claude（スレッド「全体の品質を点検する」）
- 状態: 調査中（引き継ぎ担当による仮登録。コードは未変更）
- 触るファイル: なし（点検のみ）
- ブランチ: 未定
- 次の一手: 見つかった点を重要な順に ZACO さんへ報告する
- 更新: 2026-12-29 21:48 JST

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

### 規約に触れそうな所を直す
- 担当: Claude（スレッド「規約に触れそうな所を直す」）
- 状態: 実装中（ストア版では GitHub からの更新案内とインストーラーへの導線を止める。プライバシーポリシーと VAC の表記を実態に合わせる）
- 触るファイル: `src-tauri/src/updater.rs`、`src-tauri/src/lib.rs`、`src-tauri/msix/AppxManifest.xml`、`src/App.tsx`、`src/utils/desktopBridge.ts`（バージョンは触らない）、`src/utils/useStoreInstall.ts`、`src/components/{DesktopControlBar,DesktopAppSection,GuideArticleSection,SiteFooter,OverlayApp}.tsx`、`public/privacy.html`、`README.md`、`.github/workflows/release-desktop.yml`（文面のみ）、`CLAUDE.md`
- ブランチ: `claude/project-thread-3t99lj`
- 次の一手: 検証して `main` へ反映する
- 更新: 2026-12-29 21:58 JST

## 待ち

### MS Store `1.2.0.0` の審査
- 担当: ZACO さん（審査結果の確認）
- 状態: 審査待ち。通過までバージョン `1.2.0` 固定、`v*` タグ禁止
- 次の一手: 通過後に `CLAUDE.md` セクション 2-④ の手順で `v1.3.0` をリリースする
- 更新: 2026-12-28 21:20 JST

## 最近の完了（新しい順に 10 件まで）

- 2026-12-29 21:48 JST Claude: Antigravity への引き継ぎ資料 `docs/HANDOFF.md` と、「引き継いで」と言われたときの手順（`AGENTS.md`）を追加
- 2026-12-29 21:36 JST Claude: デスクトップ版の Discord アクティビティに、サイトのアイコンと新しい名前を表示。設定でオフにでき、初期はオン。`v1.3.0` から届く（PR #12）
- 2026-12-29 21:05 JST Claude: サイトとアプリの名前を「DLAZ - Deadlock Analyzer」に統一。旧名のアプリからは二重にならず更新できる（PR #11）
- 2026-12-29 19:22 JST Claude: 1試合の診断の「詳細分析（旧・自分の動き）・チーム・ビルド・敵対策」を切り替え式にして短くし、敵6人の内訳をアイコンと棒の図に変更（PR #10）
- 2026-12-29 15:35 JST Claude: 1試合の診断に、試合で起きたことから出すコーチングと、敵別・スキル別の「誰に、何で削られたか」を追加（PR #9）
- 2026-12-29 14:26 JST Claude: 「6指標の詳細診断」のランク表記を大きくして見やすくした（PR #8）
- 2026-12-29 13:51 JST Claude: ヒーロー解説ページ（`/heroes`、全44体）を追加し、ロール名とスキルの日本語名をゲームの呼び方に統一（PR #7）
- 2026-12-29 10:43 JST Claude: 管理画面に検索された内容（プレイヤー・マッチID・見つからなかった名前）を追加し、プライバシーポリシーを更新（PR #6）
- 2026-12-29 10:25 JST Claude: 管理画面に流入元ごとの行動・段階ごとの割合・前の期間との比較・目印付きリンクを追加（PR #5）
- 2026-12-29 03:19 JST Claude: マクロガイドに橋バフ・ミッドボス・壺・裂け目の価値、レーンを離れる判断と損得計算を追加し、ミクロガイドを新設（PR #4）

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
