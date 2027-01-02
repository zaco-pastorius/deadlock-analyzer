# ARCHITECTURE.md — ファイルごとの詳しい説明

`CLAUDE.md` から移した詳細です。自動では読み込まれません。コードを触る前に、触るファイル名でこの中を検索し、当たった項目だけ読んでください（例: `grep -n "itemScanner" docs/ARCHITECTURE.md`）。

ファイルの役割、不変条件、データの作り直し方はここに書きます。全員が毎回守るルールは `CLAUDE.md` に書きます。

## 1. ファイルマップ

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
    - `POST /api/collect-search`: 検索された名前・IDの日別の回数と分単位の時刻（`search_daily`・`search_log`、消さない）。**検索した人の情報を足さない**（`public/privacy.html` での約束）
    - `GET /api/download/desktop`, `POST /api/desktop-download`, `GET /api/admin/desktop-downloads`: デスクトップ DL 計測・GitHub API 累計集計
    - `POST /api/award-requests`, `GET/PATCH/DELETE /api/admin/award-requests`: 称号・勲章応募管理
    - `GET /api/announcements`（CORS 対応・デスクトップ自動同期）, `GET/POST/PATCH/DELETE /api/admin/announcements`: D1 ライブお知らせ
    - `/meta`, `/heroes/*`, `/items` 等のエッジ SEO HTML リライト
  - `src/utils/announcements.ts`, `src/components/HomeAnnouncementsBar.tsx`
  - `src/admin/AdminDashboard.tsx`: `/admin`（利用状況 / デスクトップDL / お知らせ管理 / 称号・勲章リクエスト）
  - `src/admin/TrafficInsights.tsx`, `src/utils/trafficSource.ts`: 流入元ごとの行動・段階ごとの割合・目印付きリンク（`utm_source` / `utm_campaign`、`events` の `src` / `camp` 列）。サービス名のまとめ方は `SOURCE_RULES` に足す
  - `src/admin/SearchLog.tsx`: 検索の内容と時間。`src/utils/usageHours.ts`: 利用の時間帯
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

## 2. これまでの大きな変更と決まったこと

### 完了済みの直近変更
- **PR #1〜#12（反映済み）**: 次の試合の目標、1試合診断の5タブ（`SectionSwitch.tsx`）、Discord 表示。詳細は `docs/HANDOFF.md`・`PROGRESS.md`。
- **`baf57ae`（規約点検）**: ストア版（MSIX）の外部更新確認・`.exe` 導線を停止（`is_store_install`）、Discord 表示を初回確認（同意制）へ変更、`privacy.html` 更新、「VAC 完全安全」表記を撤去。
- **HUD スキャン・オーバーレイ**: 顔絵3種照合・位置自動補正・多数決（1920×1080 実画面18枚で正解、**他解像度は未検証**）。キャプチャ範囲 `640×260` は `capture.rs` と `hudScanner.ts` で揃える。0.75秒ごとの `overlay-auto-tick` で試合開始自動表示・TAB 自動解析（キー入力は読まない）。

### 保留・次のアクション待ち
- **配り方**: サイトの `.exe`（GitHub Release）がβ版を兼ね、常に最新。別の「β版」欄と `beta-files` はやめた。自動更新はゲーム中は待つ。
- **名前と旧版の引き継ぎ**: 表示名は「DLAZ - Deadlock Analyzer」（ストア掲載名・`src-tauri/msix/AppxManifest.xml` は予約名一致のため `DLAZ - Match Analyzer for Deadlock` 固定）。旧名からの更新引き継ぎは `src-tauri/windows/` と `wix.upgradeCode`（消すと二重に入る）。

## 3. 既知の注意点

- **`worker/index.test.ts` の `fakeEnv`**: 手書きの簡易 SQL マッチャーです。`worker/index.ts` に新しいテーブルや SQL クエリを追加したら、必ず `fakeEnv` 側にも該当ケースを追加してください。
- **デスクトップアプリからの API 通信**: Tauri 内では相対パス `/api/...` がローカルオリジンになるため、本番 Worker へ通信する処理（例: `fetchLiveAnnouncements`）は `isTauriDesktop()` 時に `https://dlaz.win/api/...` を叩き、Worker 側で CORS ヘッダーを返す必要があります。
- **WebView2 キャッシュ**: 古い Service Worker キャッシュが残る問題に対する自動解除処理が `src/main.tsx` に入っています。
- **編集対象外**: ルートの `deadlock-dist-cloudflare-pages.zip` は古いアーカイブなので触らないでください。
