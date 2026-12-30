# CLAUDE.md — DLAZ - Deadlock Analyzer (`dlaz.win`)

Antigravity と Claude Pro（Claude Code / Claude.ai Projects）で**並行作業**するための共通ルール・引き継ぎファイルです。
作業開始時は必ず `git pull --rebase origin main` を実行し、このファイルと `PROGRESS.md`（いま誰が何をしているか）を確認してください。

---

## 1. プロジェクト概要 & 公式リンク

- **リポジトリ**: `https://github.com/zaco-pastorius/deadlock-analyzer`（ブランチ: `main`, Public）
- **本番 Web サイト**: `https://dlaz.win`（`origin main` へ push で Cloudflare Workers + Static Assets へ自動デプロイ）
- **Cloudflare D1 DB**: `deadlock-analytics`（`wrangler.jsonc` の binding: `DB`）
- **公式 Instagram**: `https://www.instagram.com/dlaz_zacopastorius/`（`@dlaz_zacopastorius`）
- **Microsoft Store**: App ID `9NTXWBSKW220`（`DLAZ - Match Analyzer for Deadlock`）
- **技術スタック**:
  - Frontend: React 19 + TypeScript + Vite 8 + Tailwind CSS v4
  - Backend / Edge: Cloudflare Workers + D1 (`worker/index.ts`)
  - Desktop App: Tauri v2 + Rust (`src-tauri/`)

---

## 2. 絶対厳守ルール（CRITICAL Constraints）

### ① Microsoft Store 審査中のバージョンロック
- Submission 1（`1.2.0.0`）が **審査中** です。審査通過まで、以下 **4ファイル** のバージョンは必ず **`1.2.0`** 固定にし、変更しないでください。
  - `package.json`
  - `src-tauri/tauri.conf.json`
  - `src-tauri/Cargo.toml`
  - `src/utils/desktopBridge.ts`（`DESKTOP_APP_VERSION`）

### ② `git tag` (`v*`) / GitHub Release 作成禁止（審査通過まで）
- `v*` タグを push すると `.github/workflows/release-desktop.yml` と `.github/workflows/build-msix.yml` が自動起動します。
- MS Store 審査が通るまでは、**`origin main` への通常 push のみ** を行ってください。

### ③ テスト版デスクトップアプリのビルド手順
- GitHub Actions の **`Build Preview Installer (Artifact Only)`**（`.github/workflows/build-preview-exe.yml`）を手動実行（`workflow_dispatch`）します。
- CI ワークスペース内だけバージョンを `1.3.0`（指定値）に一時書き換えし、GitHub Release を公開せず `.exe` を Artifact として出力します。

### ④ MS Store 審査通過後の `v1.3.0` リリース手順
ユーザーから「MS審査通った」「`v1.3.0` を公開して」などの指示が来たら：
1. 上記 4ファイルのバージョンを `1.3.0` に更新
2. `.github/workflows/release-desktop.yml` のリリースノート文面を最新内容に更新
3. `origin main` へコミット & push → `v1.3.0` タグを作成して push
4. `build-msix.yml` が生成する `1.3.0.0` MSIX を Microsoft Partner Center へ提出するよう案内
5. ストアの説明文に、オーバーレイ機能と非公式ツールであることを書くよう案内
6. ストア版では GitHub の更新確認・`.exe` への導線を出さない（`is_store_install`、画面側は `useCanOfferInstaller`）。お知らせのリンクも同じ

### ⑤ ゲーム規約・安全性の絶対原則（メモリ読み取り等の禁止）
- ゲームメモリ読み取り・DLL 注入・キー入力自動送信マクロは **絶対に実装しない**。
- 許可される手段は「画面キャプチャ画像の解析」「公開 API 参照」「Steam ローカル設定 `loginusers.vdf` 読み取り」「Steam の `appcache/httpcache` から試合番号と取得用の鍵を読む」のみ。鍵は Deadlock API だけに、同意時のみ、アカウント情報なしで送る（`matchSalts.ts`）。
- 公開文面に「VAC 完全安全」と書かない（Valve の承認はない）。「メモリ読み取りをしない」などの事実だけを書く。
- 通信先や送る情報を変えたら `privacy.html`・`SiteFooter.tsx`・`README.md` も直す。

### ⑥ 日英バイリンガル（JA / EN）厳守
- UI テキストは `useI18n()` の `tx(ja, en)` を使用。
- 英語モード出力（相性理由・称号・お知らせ初期データ・シェアカード・スキル説明等）に **日本語文字を1文字も混ぜないこと**（単体テストで自動検証）。

### ⑦ 応答・作業スタイル
- ユーザーへの回答は **日本語で簡潔** に。
- 調査 → 実装 → 検証（lint / test / build）→ 必要に応じ `origin main` へ push まで完遂する。
- ゲーム仕様（スキル効果・詠唱中断可否・デバフ等）は検証済みデータに基づき、推測で捏造しない。
- 既存の無関係なコメント・docstring は保持する。

---

## 3. Antigravity との並行作業ルール（Git Sync Protocol）

1. **作業開始前**: 必ず `git pull --rebase origin main` を実行して最新状態にし、`PROGRESS.md`（進行状況ボード）を読む。
2. **着手の登録**: コードを変更する前に、`PROGRESS.md` の「進行中」へ担当・状態・触るファイルを書いて `origin main` へ push する。ほかの担当の「触るファイル」と重なる場合は、着手せずユーザーに確認する。
3. **途中の更新**: 状態、触るファイル、ブランチ、次の一手が変わったとき、または作業を中断するときに、自分の項目を更新して push する。ほかの担当の項目は書き換えない。
4. **完了時**: 自分の項目を「進行中」から消し、「最近の完了」の先頭に 1 行追加する（10 件を超えた古い行は消す）。
5. **ボードだけの更新**: 変更が `PROGRESS.md` だけなら、セクション 4 の検証は不要。`main` への push は本番の再デプロイも起動するため、こまめすぎる更新は避け、未完成のコードを一緒に push しない。
   - ブランチで作業中の場合は、`git fetch origin main` → `git worktree add --detach ../dlaz-board origin/main` で別フォルダに `main` を開き、そこで `PROGRESS.md` だけを編集・コミットして `git push origin HEAD:main` する。終わったら `git worktree remove ../dlaz-board` で片付ける。
   - push が拒否されたら `git pull --rebase origin main` で取り込み直す（別フォルダの場合は `git fetch origin main` → `git rebase origin/main`）。競合したら両方の項目を残す。force push はしない。
6. **コードのコミット・push 前**: 必ずセクション 4 の検証コマンド 3点をすべて通す。
7. **共通メモリの更新**: 大きな機能追加・仕様変更・制約変更（MS Store 審査通過など）を行った場合は、このファイルの **「6. 現在の状態・申し送り」** も更新して一緒に push する。日々の進行状況は `PROGRESS.md` に書き、ここには書かない。
8. **ルールの正本**: ルールはこの `CLAUDE.md` だけに書く。`AGENTS.md` は Antigravity が自動で読む入口で、このファイルを取り込んでいる。取り込み後の上限は 24,000 バイトなので、このファイルは 20,000 バイト以内に保つ。
9. **シークレット厳禁**: トークン・API キー・認証情報をコードや `CLAUDE.md`、`PROGRESS.md` に絶対に書かない。

---

## 4. 必須検証コマンド

```bash
# 1. 型チェック（エラー 0 必須）
npm run lint

# 2. 単体テスト全件（261件）
npx tsx --test worker/index.test.ts src/data/*.test.ts src/utils/*.test.ts src/i18n/*.test.ts

# 3. 本番ビルド
npm run build
```

バージョンロック確認：
```bash
grep -n '"version"\|version =\|DESKTOP_APP_VERSION =' package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml src/utils/desktopBridge.ts
```

---

## 5. 主要アーキテクチャ & ファイルマップ

- **Web アプリ本体・ルーティング・i18n**
  - `src/App.tsx`: メインアプリ・ヘッダー・ナビ・デスクトップ制御・ライブお知らせ統合
  - `src/main.tsx`: エントリ（`/admin` 分岐・WebView2 古い Service Worker キャッシュ自動解除処理を含む）
  - `src/seo/routes.ts`: SPA ルーティング & SEO メタデータ定義
  - `src/i18n/index.tsx`, `src/i18n/localizeAnalysis.ts`: 日英切替・診断文言ローカライズ
- **戦績取得・診断・称号 / 勲章**
  - `src/utils/deadlockApi.ts`: Deadlock API 通信・プレイヤー検索（50〜100件）
  - `src/utils/playerCache.ts`: 戦績の保存。`MatchRecord` を変えたら `CACHE_VERSION` を上げる
  - `src/utils/deadlockLogic.ts`: 戦績評価・KPI・スコアボード分析
  - `src/utils/awards.ts`: 称号・勲章判定（全42種、ゲームメーカー含む）
  - `src/utils/shareCardGenerator.ts`: 診断シェアカード画像生成
  - `src/utils/matchCoaching.ts`, `src/components/MatchCoachingCards.tsx`: 試合で実際に起きたこと（デスの時刻・集団戦・タワー・ソウル差）から出す助言。まとめ・詳細分析・チームの3タブで使い、12人分のデータがない試合は従来の総括を出す。「起きたこと → なぜ大事か → 次の試合」の3段で書く。判定を変えたら `npx tsx scripts/check-match-coaching.ts <試合データのフォルダ>` で偏りを見る
  - `src/utils/damageTaken.ts`, `src/utils/matchCoachingThreat.ts`, `src/components/MatchThreatCard.tsx`: 「誰に、何で削られたか」。試合データの `damage_matrix` を敵別・スキル別に集計し、対処できたか・ビルドか立ち回りかを推定する。内部名の対応は `src/data/abilityClassNames.ts`（新ヒーロー追加時に足す。テストで検出）
  - `src/utils/deathMap.ts`: デスの地図
  - `src/components/DiagnosisPanel.tsx`, `src/components/AwardCatalog.tsx`, `src/components/AwardRequestForm.tsx`
- **全44ヒーロー スキルDB・相性・カウンターエンジン**
  - `src/data/heroes.ts`: 全44プレイアブルヒーロー定義
  - `src/data/heroAbilityProfiles.ts`: 全44体の4スキル・状態異常・発動タイプ・`interruptsChannel`・`conditional`
    - **重要不変条件**: 純粋 `knockup` / 純粋 `silence` / `sleep` は **絶対に `interruptsChannel: true` にしない**（テストで強制）。壁当て限定・リアクティブ・死亡パッシブ等は `conditional: true`。
  - `src/utils/overlayMatchups.ts`: 12ルール相性計算エンジン
  - `src/utils/overlayCounter.ts`: 序盤 / 中盤 / 終盤カウンター提案・脅威タグ（`HERO_THREAT_TAGS_BY_ID`）。タグが合うアイテムを、`counterItemStats.ts` の「その敵相手に買われやすいか」と「自分のヒーローが実際に買うか」で並べる
  - `src/data/counterItemStats.ts`: 上の実戦データ（自動生成・手で編集しない）。大型パッチの約2週間後、またはカタログのアイテムを増減したときに `npx tsx scripts/generate-counter-item-stats.ts` で作り直す。効果の数値を書いた説明文は手動なので、パッチ後に公式値と照合する
  - `src/components/HeroMatchupEncyclopediaView.tsx`: Web版「相性・カウンター・スキル効果表」＋「デバフ・効果別 逆引き表」（`条件付き` バッジ対応）
- **デスクトップアプリ & オーバーレイ**
  - `src/components/OverlayApp.tsx`: インゲームオーバーレイ UI（カウンター / 相性 / 戦績ミニ / 右上ホットキー設定）。デスクトップ版専用で、本番 Web の `/overlay` と `?overlay=1` はトップページになる（UI 確認は `npm run dev` で可）。
  - `src/components/CounterMiniApp.tsx`, `src/utils/overlayMini.ts`: 試合中に出す小さいカウンター窓（`counter`、最大3件）と購入済みの印。中身の計算とスキャンは親窓（`OverlayApp`、非表示でも動く）が行い、窓の間は `publishSharedValue` で渡す。親窓を閉じるのはその試合だけで、次の試合で両方出る。小さい窓の「詳細」で開く。HUDに重なった窓は、取り込む瞬間だけ `SetWindowDisplayAffinity` で画像から外す（`ExcludedFromCapture`）。UI 確認は `/?overlay=1` と `/?overlay=counter` を同時に開く
  - `src/utils/itemScanner.ts`, `src/data/itemIconSignatures.ts`: 左下の自分のアイテム枠を約1.5秒ごとに読み（ショップ中は40px上）、買ったものを候補から消す。手で戻したものは買い直すまで触らない。満杯の時に売ったものは、その試合ではすすめない（`givenUp`）。クールダウン中は扇形に暗くなるので、戻して照合する。照合用の絵と素材の表（`itemComponents.ts`）は、アイテムが変わったら `npx tsx scripts/generate-item-icon-signatures.ts`。切り取り範囲は `capture.rs` の `ITEM_SLOTS_*` と揃える
  - `src/utils/itemSwap.ts`, `src/components/SwapSuggestion.tsx`: 鍵つき以外の枠が全部埋まって読めた時だけ、入れ替え候補を1組出す。外す側は1,600以下で、長い試合で手放されやすいもの（`src/data/itemLeaveStats.ts`、自動生成。大型パッチの約2週間後に `npx tsx scripts/generate-item-leave-stats.ts`）
  - `src/utils/hudScanner.ts`: 上部HUD 6v6認識・Pass 1A/1B 自キャラ枠検出（長髪対応）・連続キル判定（名前の下のソウル表示がミント色）・ダウン中シルエット形状判別 & 自己修復構成ロック・TAB ビルド解析
  - `src/utils/desktopBridge.ts`, `src/utils/desktopUpdate.ts`, `src/components/DesktopControlBar.tsx`
  - `src-tauri/src/{lib,main,steam,updater,overlay,capture,discord}.rs`（`discord` は初回に同意した人だけ表示）, `src-tauri/tauri.conf.json`
- **ライブお知らせ & 管理画面 & Cloudflare Worker**
  - `worker/index.ts`:
    - `POST /api/collect`: 匿名 PV / イベント解析（Cookie 不使用、生 IP 非保存）
    - `POST /api/collect-search`: 検索されたプレイヤー・マッチID・見つからなかった名前の日別回数（`search_daily`、30日で削除）。**検索した人の情報や時刻を足さない**（`public/privacy.html` での約束）
    - `GET /api/download/desktop`, `POST /api/desktop-download`, `GET /api/admin/desktop-downloads`: デスクトップ DL 計測・GitHub API 累計集計
    - `POST /api/award-requests`, `GET/PATCH/DELETE /api/admin/award-requests`: 称号・勲章応募管理
    - `GET /api/announcements`（CORS 対応・デスクトップ自動同期）, `GET/POST/PATCH/DELETE /api/admin/announcements`: D1 ライブお知らせ
    - `/meta`, `/heroes/*`, `/items` 等のエッジ SEO HTML リライト
  - `src/utils/announcements.ts`, `src/components/HomeAnnouncementsBar.tsx`
  - `src/admin/AdminDashboard.tsx`: `/admin`（利用状況 / デスクトップDL / お知らせ管理 / 称号・勲章リクエスト）
  - `src/admin/TrafficInsights.tsx`, `src/utils/trafficSource.ts`: 流入元ごとの行動・段階ごとの割合・目印付きリンク（`utm_source` / `utm_campaign`、`events` の `src` / `camp` 列）。サービス名のまとめ方は `SOURCE_RULES` に足す
  - `src/admin/SearchLog.tsx`: 検索された内容の表示
  - `src/components/BetaSection.tsx`, `src/admin/BetaDownloads.tsx`: β版の公開（`/guide#beta`、ブラウザのみ）と状況。版とファイルは `beta-files` ブランチの `beta.json` から読む。差し替えはそのブランチだけで済み、`beta.json` を消すと案内が消える
  - `src/components/InstagramFollowButton.tsx`: 公式 Instagram フォローボタン共通部品
- **ヒーロー解説（`/heroes`、`/heroes/haze` など）**
  - `src/components/HeroGuideView.tsx`: 一覧と個別ページ（3タブ）。判定と文章は `src/utils/heroGuide.ts`
  - `src/data/heroGuideText.ts`: 強み・弱み・立ち回り（手書き・日英）。スキルが変わったら見直す
  - `src/data/heroGuideSkills.ts`: 4スキルの初心者向け説明とアイコン（手書き・日英・ゲームと同じ1〜4の順）。日本語スキル名の正本は `heroAbilityProfiles.ts` の `nameJa` で、ゲーム内の公式表記に合わせる
  - `src/data/heroGuideStats.ts`: 実戦データ（自動生成・手で編集しない）。大型パッチの約2週間後に `npx tsx scripts/generate-hero-guide-stats.ts` で作り直す
  - `src/data/heroRoleTags.ts`: 解説と Tier 表のロール（M1キャリーなど12種・手書き。スピリットは瞬間火力＝ニューカー、継続・範囲＝キャリー）。診断の採点は別の `HeroRoleKey` を使う
- **その他コンテンツ**
  - `src/components/HeroMetaTierView.tsx`
  - `src/components/ItemEncyclopediaView.tsx`: 日本語の文では、アイテムを公式の日本語名で書く（正本は `src/data/itemNamesJa.ts`。英語名や旧名が混ざるとテストで検出）
  - `src/components/BrokerHolidayItemsSection.tsx`
  - `src/components/MacroTimelineGuideView.tsx`: `/macro`。「時間帯と判断」「バフ・ボス」（`MapObjectivesGuide.tsx`、`#objectives`）「ミクロ」（`MicroGuideSection.tsx`、`#micro`）の3タブ。文言と数値は `src/data/{macroGuideData,objectiveDetailData,leaveLaneData,microGuideData}.ts`。場面集は `macroPlaybookData.ts`（`#playbook-behind`）。大型パッチ後は `https://api.deadlock-api.com/v1/assets/{generic-data,misc-entities,npc-units}` の値と照合する。各オブジェクトは「やること → もらえるもの → つまり」で説明し、数値を並べるだけにしない。取った側の勝率（`OBJECTIVE_WORTH`）は実戦データの手動集計なので、大型パッチ後に集計し直す
  - `src/components/GuideArticleSection.tsx`
  - `src/components/SiteFooter.tsx`

---

## 6. 現在の状態・申し送り（2026-12-29 時点）

### 完了済みの直近変更
- **PR #1〜#12（反映済み）**: 次の試合の目標、1試合診断の5タブ（`SectionSwitch.tsx`）、Discord 表示。詳細は `docs/HANDOFF.md`・`PROGRESS.md`。
- **`baf57ae`（規約点検）**: ストア版（MSIX）の外部更新確認・`.exe` 導線を停止（`is_store_install`）、Discord 表示を初回確認（同意制）へ変更、`privacy.html` 更新、「VAC 完全安全」表記を撤去。
- **HUD スキャン・オーバーレイ**: 顔絵3種照合・位置自動補正・多数決（1920×1080 実画面18枚で正解、**他解像度は未検証**）。キャプチャ範囲 `640×260` は `capture.rs` と `hudScanner.ts` で揃える。0.75秒ごとの `overlay-auto-tick` で試合開始自動表示・TAB 自動解析（キー入力は読まない）。

### 保留・次のアクション待ち
- **MS Store `1.2.0.0` 審査通過待ち**: 通過後に `v1.3.0` リリース（セクション 2-④）。
- **名前と旧版の引き継ぎ**: 表示名は「DLAZ - Deadlock Analyzer」（ストア掲載名・`src-tauri/msix/AppxManifest.xml` は予約名一致のため `DLAZ - Match Analyzer for Deadlock` 固定）。旧名からの更新引き継ぎは `src-tauri/windows/` と `wix.upgradeCode`（消すと二重に入る）。

---

## 7. 既知の注意点（Pitfalls）

- **`worker/index.test.ts` の `fakeEnv`**: 手書きの簡易 SQL マッチャーです。`worker/index.ts` に新しいテーブルや SQL クエリを追加したら、必ず `fakeEnv` 側にも該当ケースを追加してください。
- **デスクトップアプリからの API 通信**: Tauri 内では相対パス `/api/...` がローカルオリジンになるため、本番 Worker へ通信する処理（例: `fetchLiveAnnouncements`）は `isTauriDesktop()` 時に `https://dlaz.win/api/...` を叩き、Worker 側で CORS ヘッダーを返す必要があります。
- **WebView2 キャッシュ**: 古い Service Worker キャッシュが残る問題に対する自動解除処理が `src/main.tsx` に入っています。
- **編集対象外**: ルートの `deadlock-dist-cloudflare-pages.zip` は古いアーカイブなので触らないでください。
