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

### ヒーロー解説ページ（`/heroes`）を作る
- 担当: Claude（スレッド「キャラ解説ページを作る」）
- 状態: 確認待ち（PR #7。ロール名を「M1キャリー」などに変更。型チェック・テスト・ビルド通過）
- 触るファイル: `src/components/HeroGuideView.tsx`（新規）、`src/data/heroGuide*.ts`（新規）、`scripts/generate-hero-guide-stats.ts`（新規）、`src/App.tsx`、`src/seo/routes.ts`、`src/utils/analytics.ts`、`src/admin/{AdminDashboard,TrafficInsights}.tsx`、`src/components/HeroMetaTierView.tsx`、`worker/index.ts`、`worker/index.test.ts`、`public/sitemap.xml`、`index.html`、`vite.config.ts`、`src/data/{heroRoleTags,heroProfiles,brokerHolidayItems}.ts`、`src/utils/{deadlockLogic,itemGuide,overlayCounter,overlayMatchups,heroCareerInsights}.ts`、`src/components/{HeroMatchupEncyclopediaView,GuideArticleSection}.tsx`、`src/i18n/index.tsx`、`src/types/deadlock.ts`（いずれもロール名のみ）、`wrangler.jsonc`、`CLAUDE.md`
- ブランチ: `claude/project-thread-24e27o`
- 次の一手: ZACO さんが確認して PR #7 をマージする
- 更新: 2026-12-29 12:29 JST

## 待ち

### MS Store `1.2.0.0` の審査
- 担当: ZACO さん（審査結果の確認）
- 状態: 審査待ち。通過までバージョン `1.2.0` 固定、`v*` タグ禁止
- 次の一手: 通過後に `CLAUDE.md` セクション 2-④ の手順で `v1.3.0` をリリースする
- 更新: 2026-12-28 21:20 JST

## 最近の完了（新しい順に 10 件まで）

- 2026-12-29 10:43 JST Claude: 管理画面に検索された内容（プレイヤー・マッチID・見つからなかった名前）を追加し、プライバシーポリシーを更新（PR #6）
- 2026-12-29 10:25 JST Claude: 管理画面に流入元ごとの行動・段階ごとの割合・前の期間との比較・目印付きリンクを追加（PR #5）
- 2026-12-29 03:19 JST Claude: マクロガイドに橋バフ・ミッドボス・壺・裂け目の価値、レーンを離れる判断と損得計算を追加し、ミクロガイドを新設（PR #4）
- 2026-12-28 18:49 JST Claude: 1試合の診断を「まとめ・自分の動き・チーム・ビルド・敵対策」の5タブに整理し、振り返りメモ・プロンプト表示・生データの欄を外した（PR #3）
- 2026-12-28 09:43 JST Claude: おすすめカウンターを全44ヒーローの組み合わせで見直し、実戦データ（`src/data/counterItemStats.ts`）で並べる方式に変更。アイテム説明の数値と脅威タグも修正
- 2026-12-28 09:42 JST Claude: マクロ解説の復活時間を11月29日のゲーム更新に合わせて修正（中型キャンプ4:40、大型5:20、木箱・黄金像2:45）
- 2026-12-28 09:03 JST Claude: 上部ヘッダーのナビと言語切替の重なりを修正（PR #2）
- 2026-12-28 07:46 JST Claude: 「次の試合の目標チェック」を追加（PR #1）。PRごとの確認用サイトが作られるよう `wrangler.jsonc` も設定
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
