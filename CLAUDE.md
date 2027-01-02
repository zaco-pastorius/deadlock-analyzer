# CLAUDE.md — DLAZ - Deadlock Analyzer (`dlaz.win`)

Antigravity と Claude が並行作業するための共通ルール。毎回読み込まれるので、全員が毎回守ることだけを短く書く。

- 作業開始時: `git pull --rebase origin main` → `PROGRESS.md`（いま誰が何をしているか）を読む。
- コードを触る前: `docs/ARCHITECTURE.md` を触るファイル名で検索し、当たった項目だけ読む（不変条件とデータの作り直し方がある。全文は読まなくてよい）。
- `docs/HANDOFF.md`（過去の決定・やめた案・未確認の点）は、新しい提案をする時と引き継ぎの時だけ読む。

## 1. 概要

- リポジトリ: `https://github.com/zaco-pastorius/deadlock-analyzer`（`main`、Public）
- 本番: `https://dlaz.win`（`main` へ push すると Cloudflare Workers へ自動デプロイ）。D1: `deadlock-analytics`（binding `DB`）
- Microsoft Store: `9NTXWBSKW220`。公式 Instagram: `@dlaz_zacopastorius`
- 構成: React 19 + TypeScript + Vite 8 + Tailwind v4（`src/`）、Cloudflare Workers + D1（`worker/index.ts`）、Tauri v2 + Rust（`src-tauri/`）

## 2. 絶対厳守ルール

### ① 版の番号
- Store と `.exe`（GitHub Release、β版を兼ねる）で1本の通し番号。今はどちらも `1.3.5`（`83a083d`）。同じ番号で中身の違うものを出さない。
- 次の4ファイルで揃える: `package.json`、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml`、`src/utils/desktopBridge.ts`（`DESKTOP_APP_VERSION`）

### ② `git tag` (`v*`) / GitHub Release はユーザーの指示があるまで禁止
- `v*` タグを push すると `release-desktop.yml` が GitHub Release を公開し（既存の利用者に更新が届く）、`build-msix.yml` も起動する。
- MSIX だけなら `build-msix.yml` を手動実行する（公開はされない）。

### ③ テスト版
- `build-preview-exe.yml`（Build Preview Installer）を手動実行する。版の番号は CI 内だけで書き換わり、公開されず `.exe` が Artifact に出る。

### ④ リリース手順（ユーザーから「公開して」などの指示が来たら。X は新しい版）
1. 4ファイルの番号を X に更新
2. `release-desktop.yml` のリリースノートを最新内容に更新
3. `main` へコミット & push → `vX` タグを作成して push
4. `build-msix.yml` が作る MSIX を Partner Center へ提出するよう案内
5. ストア版では GitHub の更新確認・`.exe` への導線を出さない（`is_store_install`、画面側は `useCanOfferInstaller`）。お知らせのリンクも同じ

### ⑤ ゲーム規約・安全性
- ゲームメモリ読み取り・DLL 注入・キー入力の自動送信は **絶対に実装しない**。
- 使ってよいのは、画面キャプチャ画像の解析、公開 API、Steam の `loginusers.vdf`、Steam の `appcache/httpcache` の試合番号と取得用の鍵だけ。鍵は Deadlock API だけに、同意時のみ、アカウント情報なしで送る（`matchSalts.ts`）。
- 「VAC 完全安全」と書かない（Valve の承認はない）。「メモリ読み取りをしない」などの事実だけを書く。
- 通信先や送る情報を変えたら `privacy.html`・`SiteFooter.tsx`・`README.md` も直す。検索の記録に、検索した人の情報を足さない。

### ⑥ 日英対応
- UI テキストは `useI18n()` の `tx(ja, en)`。英語モードの出力に **日本語を1文字も混ぜない**（単体テストで検証）。

### ⑦ 作業スタイル
- 回答は **日本語で簡潔** に。調査 → 実装 → 検証 → 必要に応じ `main` へ push まで終える。
- ゲーム仕様（スキル効果・詠唱中断・デバフ等）は検証済みデータに基づき、推測で書かない。
- 無関係な既存のコメント・docstring は残す。自動生成のデータ（`*Stats.ts` など）は手で編集しない。

## 3. 並行作業のルール

1. **着手の登録**: コードを変える前に、`PROGRESS.md` の「進行中」へ担当・状態・触るファイルを書いて `main` へ push する。ほかの担当の「触るファイル」と重なる時は、着手せずユーザーに確認する。
2. **途中の更新**: 状態や触るファイルが変わった時、中断する時に自分の項目を更新する。ほかの担当の項目は書き換えない。
3. **完了時**: 自分の項目を「進行中」から消し、「最近の完了」の先頭に1行（150字以内）足す。5件を超えた古い行は消す。経緯や検証の詳細は PR に書く。
4. **ボードだけの更新**: 検証は不要。`main` への push は本番の再デプロイも起動するので、こまめすぎる更新は避け、未完成のコードを混ぜない。ブランチで作業中なら、`git fetch origin main` → `git worktree add --detach ../dlaz-board origin/main` で開いた別フォルダで `PROGRESS.md` だけをコミットし、`git push origin HEAD:main` → `git worktree remove ../dlaz-board`。
5. **push が拒否されたら**: `git pull --rebase origin main`（別フォルダでは `git fetch origin main` → `git rebase origin/main`）。競合したら両方の項目を残す。force push はしない。
6. **コードの push 前**: セクション 4 の3点をすべて通す。
7. **書く場所**: 毎回守るルールはこのファイル、ファイルごとの説明・不変条件・大きな仕様変更は `docs/ARCHITECTURE.md`、日々の進行は `PROGRESS.md`。同じことを2か所に書かない。このファイルは 8,000 バイト以内に保つ。`AGENTS.md` は Antigravity の入口で、このファイルを取り込んでいる。
8. **シークレット厳禁**: トークン・API キー・認証情報をリポジトリに書かない。

## 4. 必須検証コマンド

```bash
npm run lint      # 型チェック（エラー 0 必須）
npx tsx --test worker/index.test.ts src/data/*.test.ts src/utils/*.test.ts src/i18n/*.test.ts
npm run build
```

## 5. 間違えやすい所

- `worker/index.ts` にテーブルや SQL を足したら、`worker/index.test.ts` の `fakeEnv` にも同じケースを足す。
- デスクトップアプリから本番 Worker を呼ぶ時は `https://dlaz.win/api/...` を使い、Worker 側で CORS を返す（相対パスは届かない）。
- `heroAbilityProfiles.ts`: 純粋な `knockup` / `silence` / `sleep` は **絶対に `interruptsChannel: true` にしない**。
- `MatchRecord` を変えたら、`playerCache.ts` の `CACHE_VERSION` を上げる。
- 画面の切り取り範囲は `capture.rs` と `hudScanner.ts` / `itemScanner.ts` で揃える。
- `src-tauri/windows/` と `wix.upgradeCode` は消さない（旧名の版と二重に入る）。`AppxManifest.xml` の表示名はストアの予約名のまま変えない。
- ルートの `deadlock-dist-cloudflare-pages.zip` は触らない。
