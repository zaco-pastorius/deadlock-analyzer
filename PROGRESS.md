# PROGRESS.md — 進行状況ボード

Antigravity と Claude が、いま誰が何をしているかを共有するファイルです。正本は `origin main` にあるこのファイルです。書き方のルールは `CLAUDE.md` のセクション 3 にあります。

このリポジトリは Public です。トークン、API キー、個人情報、未公開にしたい内容は書かないでください。

## 進行中

### 管理画面にβ版のダウンロード集計を追加
- 担当: Claude（スレッド「β版を一部の人に配る」）
- 状態: 検証中（回数を数える配布リンク `dlaz.win/beta/…` と、デスクトップDLタブの欄）
- 触るファイル: `worker/index.ts` とそのテスト、`src/admin/{AdminDashboard,BetaDownloads}.tsx`、`wrangler.jsonc`
- ブランチ: `claude/project-thread-nninuk`
- 次の一手: PR を出し、ZACO さんの了承後に取り込む
- 更新: 2026-12-30 13:40 JST

### Deadlock API のアクセス制限（429）を減らす
- 担当: Claude（スレッド「アクセス制限エラーを減らす」）
- 状態: 確認待ち（PR #19。戦績の保存と、同意した人だけ足りない試合の鍵を Deadlock API へ送る機能。テスト版 1.2.12 をビルド済み）
- 触るファイル: `src/utils/{deadlockApi,playerCache,matchSalts,desktopBridge}.ts` とそのテスト（バージョンは触らない）、`src/App.tsx`、`src/components/{DesktopControlBar,SiteFooter}.tsx`、`src-tauri/src/{steam,lib}.rs`、`public/privacy.html`、`README.md`、`CLAUDE.md`（2-⑤ だけ）
- ブランチ: `claude/project-thread-radyml`
- 次の一手: ZACO さんがテスト版で確認し、了承後に `main` へ反映する
- 更新: 2026-12-30 13:52 JST

### オーバーレイの自分のアイテム読み取りと入れ替え候補を直す
- 担当: Claude（スレッド「オーバーレイのカウンターを分離する」）
- 状態: 確認待ち（PR #18。ZACO さんがテスト版で確認後に取り込む）
- 触るファイル: `src/utils/{itemScanner,itemSwap,overlayMini,overlayCounter,hudScanner}.ts` とそのテスト、`src/components/{OverlayApp,CounterMiniApp,SwapSuggestion}.tsx`、`CLAUDE.md`（バージョンは触らない）
- ブランチ: `claude/project-thread-3qkx12`
- 次の一手: テスト版の結果を受けて取り込む
- 更新: 2026-12-30 13:03 JST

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

- 2026-12-30 11:47 JST Claude: `/macro` の「この場面どう動く？」を7場面から26場面に増やし、手順つきに変更。3万ソウル差からの動き方と、差ごとの逆転勝率を追加。`/macro#playbook-behind` で直接開ける。英語設定で `#` 付きリンクの行き先が消える不具合も修正
- 2026-12-30 11:31 JST Claude: デスクトップ版に、オーバーレイが出ない時はDeadlockの画面表示をボーダーレスに変える案内を追加（オーバーレイ表示中とホットキー設定を開いた時に出る）。`v1.3.0` から届く
- 2026-12-30 11:29 JST Claude: オーバーレイに、12枠が全部埋まったら「どれをどれに替えるか」を理由つきで1組だけ出す表示を追加。`v1.3.0` から届く（PR #17、ZACO さんがテスト版で確認済み）
- 2026-12-30 11:03 JST Claude: 日本語の文に出るアイテム名を、ゲームの公式日本語名に統一。購入済みのディスペルマジックなどをまたすすめる不具合も修正。英語名や旧名が混ざるとテストで検出（PR #15）
- 2026-12-30 11:03 JST Claude: オーバーレイが左下の自分のアイテム枠を画面から読み、買ったものを候補から自動で消す。売ると戻り、ショップ中も読む。`v1.3.0` から届く（PR #16）
- 2026-12-30 01:07 JST Claude: オーバーレイに、次に買うカウンターを最大3件だけ出す小さい窓を追加。買ったものは押すと消え、次の試合で戻る。窓が重なっていても画面を読める。`v1.3.0` から届く（PR #14、ZACO さんがテスト版で確認済み）
- 2026-12-29 23:12 JST Antigravity: 品質点検1〜3の修正（二重起動防止・英語エラーの日本語混入解消・API接続失敗と未検出の区別）と資料の整合（PR #13）
- 2026-12-29 21:54 JST Claude: 規約の点検。ストア版（MSIX）では GitHub からの更新案内とインストーラーへの導線を出さず、Discord への表示は初回に確認した人だけに変更。プライバシーポリシーを実際の通信に合わせ、「VAC 完全安全」の表記を外した。アプリの変更は `v1.3.0` から届く。残り: 実際の MSIX での確認、提出時のストア説明文の更新（`CLAUDE.md` 2-④）
- 2026-12-29 21:48 JST Claude: Antigravity への引き継ぎ資料 `docs/HANDOFF.md` と、「引き継いで」と言われたときの手順（`AGENTS.md`）を追加
- 2026-12-29 21:36 JST Claude: デスクトップ版の Discord アクティビティに、サイトのアイコンと新しい名前を表示。設定でオフにでき、初期はオン。`v1.3.0` から届く（PR #12）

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
