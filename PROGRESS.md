# PROGRESS.md — 進行状況ボード

Antigravity と Claude が、いま誰が何をしているかを共有するファイルです。正本は `origin main` にあるこのファイルです。書き方のルールは `CLAUDE.md` のセクション 3 にあります。

このリポジトリは Public です。トークン、API キー、個人情報、未公開にしたい内容は書かないでください。

## 進行中

### フッターのタブレット崩れと英語表示漏れの修正
- 担当: Antigravity
- 状態: 確認待ち（PR #47 作成済み。PR #44・#46 のファイルと重複なし。型チェック・279テスト・ビルド・ローカルブラウザ確認済み）
- 触るファイル: `src/components/SiteFooter.tsx`、`src/components/DiagnosisScoreboardTab.tsx`、`src/i18n/localizeAnalysis.ts`、`src/i18n/localizeAnalysis.test.ts`、`src/components/HeroGuideView.tsx`、`src/components/HeroMatchupEncyclopediaView.tsx`
- ブランチ: `fix/footer-tablet-and-en-leaks`
- 次の一手: PR #47 の確認用サイトで実戦試合（英語モード）と 768px フッターを確認してマージ判断する
- 更新: 2027-01-02 01:37 JST

### 新しい版が出たら「更新しますか？」とポップアップで聞く
- 担当: Claude（スレッド「サイトでβ版を公開する」）
- 状態: 実装中（`.exe` 版だけ。試合中は出さない）
- 触るファイル: `src/App.tsx`、`src/components/UpdatePromptModal.tsx`（新規）、`src/components/DesktopControlBar.tsx`、`src/utils/desktopBridge.ts`、`src/utils/desktopUpdate.ts`、`src-tauri/src/lib.rs`
- ブランチ: `claude/project-thread-9yxk2t`
- 次の一手: 動きを確かめて、次の `.exe` の公開をZACOさんに確認する
- 更新: 2027-01-02 00:36 JST

### オーバーレイの構成部分をしまえるようにする
- 担当: Claude（スレッド「オーバーレイの便利機能を考える」）
- 状態: 確認待ち（「しまう」で1行のアイコン表示になり、ウィンドウの高さも縮む。push 済み）
- 触るファイル: `src/components/OverlayApp.tsx`、`src/utils/desktopBridge.ts`（バージョンは触らない）
- ブランチ: `main`
- 次の一手: テスト版で ZACO さんが確認する
- 更新: 2026-12-28 11:05 JST

### 対面の修正を入れた `v1.3.1` を Microsoft Store に出す
- 担当: Claude（スレッド「Microsoft Store版を更新する」）
- 状態: 提出の準備中（1.3.0 は 2027-01-01 に審査を通過して Store で公開中。PR #41 の修正は入っていない。GitHub の Release とタグはまだ作らない）
- 触るファイル: バージョンの4ファイル、`src/components/DesktopAppSection.tsx`、`src/components/BetaSection.tsx`、`src/components/MicrosoftStoreSection.tsx`、`CLAUDE.md`
- ブランチ: `claude/project-thread-osu5nn`
- 次の一手: 1.3.1 の MSIX を Store に提出する。GitHub での公開は ZACO さんに確認する。公開したら `release-desktop.yml` の文面と、`MicrosoftStoreSection.tsx` の「.exe 版は v1.2.0」の文を直す
- 更新: 2027-01-01 21:11 JST

### Microsoft Store 版の入手数を管理画面に出す
- 担当: Claude（スレッド「Store版のダウンロード数を管理画面に出す」）
- 状態: 確認待ち（PR #45 で `main` 反映済み。鍵が未登録なので、画面は「まだつながっていません」と出る。本物の応答では未確認）
- 触るファイル: なし（直すときは `worker/msStore.ts`、`src/admin/StoreStatsPanel.tsx`）
- ブランチ: `main`
- 次の一手: ZACOさんの了承後、Partner Center で鍵を作り Cloudflare のシークレット `MS_STORE_*` に登録する。この鍵は掲載内容も変えられるので、集計の読み取り以外に使わない
- 更新: 2027-01-02 00:46 JST

### 画面の見やすさを直す（レビューで見つかった所）
- 担当: Claude（スレッド「サイトとアプリの画面を見やすくする」）。アイテム図鑑だけ Antigravity（差分で受け取り、Claude が取り込む）
- 状態: 実装中（お知らせと検索欄の見せ方、検索後に結果へ移動、スマホのTier表とアイテム図鑑、診断文の重複。文字の大きさは見た目の案だけ）
- 触るファイル: `src/components/HomeAnnouncementsBar.tsx`、`OverlayPromo.tsx`、`MatchInputSection.tsx`、`HeroMetaTierView.tsx`、`MacroTimelineGuideView.tsx`、`KpiCards.tsx`、`TrendChartAndHeroTable.tsx`、`ItemEncyclopediaView.tsx`（以上 `src/components/`）、`src/utils/deadlockLogic.ts`（`src/App.tsx` は触らない）
- ブランチ: `claude/project-thread-96u209`
- 次の一手: 確認用の画面をZACOさんに見せる
- 更新: 2027-01-02 01:10 JST

## 待ち

### 品質点検で見つかった5点の修正
- 担当: 4〜5は未定（1〜3は Antigravity が PR #13 で `main` 反映済み）
- 状態: 1（二重起動防止）・2（英語エラーの日本語混入）・3（接続失敗と未検出の区別）は PR #13 で `main` 反映済み（1はテスト版で実機確認待ち）。4（スマホ共有リンク位置）・5（スマホのアイテム図鑑の長さ）は未着手（ZACO さんの指示待ち）。一覧は `docs/HANDOFF.md` のセクション 5
- 次の一手: 1はテスト版で実機確認。4〜5は直すか決まったら着手する
- 更新: 2026-12-29 23:12 JST

## 最近の完了（新しい順に 10 件まで）

- 2027-01-02 00:30 JST Claude: `.exe` 版を `v1.3.2` にして公開（PR #43）。サイトの「β版」欄をなくし、`.exe` がβ版を兼ねる。自動更新はゲーム中は待ち、更新後に開き直す。別の人の診断が残る・通知で一覧が混ざる不具合も修正。Store に出す 1.3.1（`5c3aa13`）には入っていない。自動更新の実機での動きは未確認
- 2027-01-01 22:44 JST Claude: オーバーレイの自動の時期が早く「終盤」になる不具合を修正（`994becc`）。TABの境目を敵の平均約1万9千ソウル（21〜22分ごろ、棒の合計1.05）にし、自分のアイテムは3,200以上が4個で終盤にする。1.3.1 に入れる。試合中の動きは実機で未確認
- 2027-01-01 21:00 JST Claude: オーバーレイの対面が違うヒーローになる不具合を修正。最初に読んだ後で枠が入れ替わった（または読み違えた）時、2体がはっきり別の枠に見えたら直す。自分の枠も同じ。PR #41。β版は 1.2.23（`09a6cae`）に差し替え済み。Store で公開中の 1.3.0 には入っておらず、1.3.1 で直す。試合中の動きは実機で未確認
- 2027-01-01 20:00 JST Claude: 配布中のβ版を 1.2.22（`6a7ece1`、PR #39 まで）に差し替え。Store へ提出した 1.3.0 と同じ内容
- 2027-01-01 17:13 JST Claude: 全体の見直しで見つかった不具合12件を修正（PR #39）。ダウンロード記録は地域の保存を続け、プライバシーの説明に明記。Do Not Track の人は記録しない。デスクトップ版だけの5件は実機で未確認。Store へ出す 1.3.0 はこの版から作り直す
- 2027-01-01 14:20 JST Claude: Microsoft Store の審査通過に合わせて、トップとガイドに「Microsoft Storeから入手」ボタン、お知らせに公開の報告を追加（Web 版だけに表示。クリック数は `/admin` のデスクトップDLに出る）。Store 版が 1.3.0 になったら `MicrosoftStoreSection.tsx` の「v1.2.0・オーバーレイなし」の文を直す
- 2027-01-01 13:32 JST Claude: 配布中のβ版を 1.2.21（`14c9488`、PR #36 まで）に差し替え。1.2.20 との違いは PR #28・#29・#31・#36 など画面側だけで、オーバーレイは同じ
- 2027-01-01 08:13 JST Claude: まとめタブの「敵対策を見る」「ビルドを見る」「チームで詳しく」を押すと、下のヒーロー別成績サマリーが見えてしまう不具合を修正。開いたタブの先頭へ移動する
- 2026-12-31 01:57 JST Claude: トップページのオーバーレイの宣伝を、6つの機能（次に買う・連続キル・対面・入れ替え・購入済み・TAB）を画像つきで見せる形に広げた。スマホは横スワイプ。ガイドのβ版の案内にも一覧を追加。ブラウザだけに表示
- 2026-12-31 01:55 JST Claude: お知らせに公式X（@DLAZ_zaco）の紹介を追加。本番のデータベースには1回だけ入り、管理画面で編集・削除できる（PR #34）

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
