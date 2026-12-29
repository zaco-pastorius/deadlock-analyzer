# PROGRESS.md — 進行状況ボード

Antigravity と Claude が、いま誰が何をしているかを共有するファイルです。正本は `origin main` にあるこのファイルです。書き方のルールは `CLAUDE.md` のセクション 3 にあります。

このリポジトリは Public です。トークン、API キー、個人情報、未公開にしたい内容は書かないでください。

## 進行中

### アイテム名の表記ゆれを直す
- 担当: Claude（スレッド「アイテム名の表記ゆれを直す」）
- 状態: 確認待ち（PR #15。日本語の説明文に混ざった英語名・旧名を、ゲームの公式日本語名にそろえた）
- 触るファイル: `src/utils/{itemGuide,deadlockLogic}.ts`、`src/utils/overlayCounter.ts`（日本語名の文字だけ）、`src/data/{sampleMatches,objectiveDetailData,itemNamesJa}.ts`、`src/components/{ManualMatchForm,GuideArticleSection,ItemEncyclopediaView}.tsx`、関連テスト
- ブランチ: `claude/project-thread-s74a66`
- 次の一手: ZACO さんの OK が出たら PR #15 をマージする
- 更新: 2026-12-30 01:07 JST

### 買ったアイテムを画面から自動で読む（オーバーレイ第2段階）
- 担当: Claude（スレッド「オーバーレイのカウンターを分離する」）
- 状態: 確認待ち（PR #16。左下の自分のアイテム枠を読む方式。ZACO さんがテスト版で確認後に取り込む）
- 触るファイル: `src/utils/{itemScanner,overlayMini,desktopBridge}.ts`、`src/data/itemIconSignatures.ts`、`scripts/generate-item-icon-signatures.ts`、`src/components/OverlayApp.tsx`、`src-tauri/src/{lib,capture}.rs`、`vite.config.ts`、`CLAUDE.md`（バージョンは触らない）
- ブランチ: `claude/project-thread-3qkx12`
- 次の一手: テスト版の結果を受けて取り込み、第3段階（入れ替え候補）へ
- 更新: 2026-12-30 01:20 JST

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

- 2026-12-30 01:07 JST Claude: オーバーレイに、次に買うカウンターを最大3件だけ出す小さい窓を追加。買ったものは押すと消え、次の試合で戻る。窓が重なっていても画面を読める。`v1.3.0` から届く（PR #14、ZACO さんがテスト版で確認済み）
- 2026-12-29 23:12 JST Antigravity: 品質点検1〜3の修正（二重起動防止・英語エラーの日本語混入解消・API接続失敗と未検出の区別）と資料の整合（PR #13）
- 2026-12-29 21:54 JST Claude: 規約の点検。ストア版（MSIX）では GitHub からの更新案内とインストーラーへの導線を出さず、Discord への表示は初回に確認した人だけに変更。プライバシーポリシーを実際の通信に合わせ、「VAC 完全安全」の表記を外した。アプリの変更は `v1.3.0` から届く。残り: 実際の MSIX での確認、提出時のストア説明文の更新（`CLAUDE.md` 2-④）
- 2026-12-29 21:48 JST Claude: Antigravity への引き継ぎ資料 `docs/HANDOFF.md` と、「引き継いで」と言われたときの手順（`AGENTS.md`）を追加
- 2026-12-29 21:36 JST Claude: デスクトップ版の Discord アクティビティに、サイトのアイコンと新しい名前を表示。設定でオフにでき、初期はオン。`v1.3.0` から届く（PR #12）
- 2026-12-29 21:05 JST Claude: サイトとアプリの名前を「DLAZ - Deadlock Analyzer」に統一。旧名のアプリからは二重にならず更新できる（PR #11）
- 2026-12-29 19:22 JST Claude: 1試合の診断の「詳細分析（旧・自分の動き）・チーム・ビルド・敵対策」を切り替え式にして短くし、敵6人の内訳をアイコンと棒の図に変更（PR #10）
- 2026-12-29 15:35 JST Claude: 1試合の診断に、試合で起きたことから出すコーチングと、敵別・スキル別の「誰に、何で削られたか」を追加（PR #9）
- 2026-12-29 14:26 JST Claude: 「6指標の詳細診断」のランク表記を大きくして見やすくした（PR #8）
- 2026-12-29 13:51 JST Claude: ヒーロー解説ページ（`/heroes`、全44体）を追加し、ロール名とスキルの日本語名をゲームの呼び方に統一（PR #7）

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
