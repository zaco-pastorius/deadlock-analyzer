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

### `v1.3.0`（オーバーレイの正式版）と Microsoft Store 版の更新を準備する
- 担当: Claude（スレッド「Microsoft Store版を更新する」）
- 状態: Microsoft の審査待ち（1.3.0 を 2027-01-01 に提出。通過後は Partner Center の「Publish now」で配信開始。GitHub の Release とタグはまだ作らない。審査通過まで版の番号を変えない）
- 触るファイル: バージョンの4ファイル、`.github/workflows/release-desktop.yml`、`public/privacy.html`、`src/components/SiteFooter.tsx`、`src/components/DesktopAppSection.tsx`、`src/components/BetaSection.tsx`、`src/components/MicrosoftStoreSection.tsx`、`README.md`、`CLAUDE.md`、`docs/HANDOFF.md`
- ブランチ: `main`
- 次の一手: 審査後に「Publish now」と、GitHub での公開を ZACO さんに確認する。公開時に `DesktopAppSection.tsx` の「提出済み・公開待ち」を「実装済」に直す。Store で 1.3.0 の公開を確認したら、`MicrosoftStoreSection.tsx` の「Store は v1.2.0 でオーバーレイなし」の文（日英）と、`BetaSection.tsx` の「審査に提出済み」の文を直す
- 更新: 2027-01-01 19:50 JST

## 待ち

### 品質点検で見つかった5点の修正
- 担当: 4〜5は未定（1〜3は Antigravity が PR #13 で `main` 反映済み）
- 状態: 1（二重起動防止）・2（英語エラーの日本語混入）・3（接続失敗と未検出の区別）は PR #13 で `main` 反映済み（1はテスト版で実機確認待ち）。4（スマホ共有リンク位置）・5（スマホのアイテム図鑑の長さ）は未着手（ZACO さんの指示待ち）。一覧は `docs/HANDOFF.md` のセクション 5
- 次の一手: 1はテスト版で実機確認。4〜5は直すか決まったら着手する
- 更新: 2026-12-29 23:12 JST

## 最近の完了（新しい順に 10 件まで）

- 2027-01-01 21:00 JST Claude: オーバーレイの対面が違うヒーローになる不具合を修正。最初に読んだ後で枠が入れ替わった（または読み違えた）時、2体がはっきり別の枠に見えたら直す。自分の枠も同じ。PR #41。β版は 1.2.23（`09a6cae`）に差し替え済み。Store で公開中の 1.3.0 には入っておらず、1.3.1 で直す。試合中の動きは実機で未確認
- 2027-01-01 20:00 JST Claude: 配布中のβ版を 1.2.22（`6a7ece1`、PR #39 まで）に差し替え。Store へ提出した 1.3.0 と同じ内容
- 2027-01-01 17:13 JST Claude: 全体の見直しで見つかった不具合12件を修正（PR #39）。ダウンロード記録は地域の保存を続け、プライバシーの説明に明記。Do Not Track の人は記録しない。デスクトップ版だけの5件は実機で未確認。Store へ出す 1.3.0 はこの版から作り直す
- 2027-01-01 14:20 JST Claude: Microsoft Store の審査通過に合わせて、トップとガイドに「Microsoft Storeから入手」ボタン、お知らせに公開の報告を追加（Web 版だけに表示。クリック数は `/admin` のデスクトップDLに出る）。Store 版が 1.3.0 になったら `MicrosoftStoreSection.tsx` の「v1.2.0・オーバーレイなし」の文を直す
- 2027-01-01 13:32 JST Claude: 配布中のβ版を 1.2.21（`14c9488`、PR #36 まで）に差し替え。1.2.20 との違いは PR #28・#29・#31・#36 など画面側だけで、オーバーレイは同じ
- 2027-01-01 08:13 JST Claude: まとめタブの「敵対策を見る」「ビルドを見る」「チームで詳しく」を押すと、下のヒーロー別成績サマリーが見えてしまう不具合を修正。開いたタブの先頭へ移動する
- 2026-12-31 01:57 JST Claude: トップページのオーバーレイの宣伝を、6つの機能（次に買う・連続キル・対面・入れ替え・購入済み・TAB）を画像つきで見せる形に広げた。スマホは横スワイプ。ガイドのβ版の案内にも一覧を追加。ブラウザだけに表示
- 2026-12-31 01:55 JST Claude: お知らせに公式X（@DLAZ_zaco）の紹介を追加。本番のデータベースには1回だけ入り、管理画面で編集・削除できる（PR #34）
- 2026-12-31 01:50 JST Claude: サイト更新の直後に画面が真っ白になる問題を修正。読み込みに失敗したら案内を出して自動で読み直す。Service Worker が間違ったファイルを保存し、更新後も白いままになる不具合も直した
- 2026-12-31 01:35 JST Claude: トップページのいちばん上に「試合中オーバーレイ、新登場！」の宣伝（画像つき・閉じると1行になる）を追加し、ガイドのβ版の案内も上へ移した。ブラウザだけに表示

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
