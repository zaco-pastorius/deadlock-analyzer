# DLAZ - Deadlock Analyzer

Free, bilingual (English / Japanese) post-game analytics tool and Windows desktop app for Valve's **Deadlock**.

- **Website:** https://dlaz.win
- **Microsoft Store (settled version):** https://apps.microsoft.com/detail/9NTXWBSKW220
- **Windows App (.exe, beta) & Guide:** https://dlaz.win/guide#guide-desktop-app
- **Releases:** https://github.com/zaco-pastorius/deadlock-analyzer/releases/latest
- **Privacy Policy:** https://dlaz.win/privacy.html?lang=en

> Unofficial fan-made community tool. Not affiliated with or endorsed by Valve Corporation.

---

## Features

### Web & Desktop
- **Match & Player Diagnostics:** Look up recent match history by player name or Steam ID (32-bit / 64-bit / profile URL), or inspect any single match via Match ID.
- **Full 12-Player Scoreboard:** Switch perspective across all allies and enemies, inspect builds, and compare accountability metrics.
- **Build Timeline & Counter Analysis:** Chronological item purchases, 4,800-soul investment spikes, Holiday Broker 67-item guide, and enemy counter recommendations.
- **Hero Meta Tiers & Macro Guide:** Rank-bracket hero tier lists, full item encyclopedia, and interactive match timeline guide.
- **Titles & Medals (41 Badges):** Match titles, career profile medals, hero medals, and shareable summary cards.

### Windows Desktop App (Tauri v2)
- **Zero-Copy Steam ID Auto-Detection:** Reads Steam's local `config/loginusers.vdf` on launch to detect logged-in accounts with one-click switching.
- **System Tray Resident Mode:** Closing the window minimizes quietly to the system tray (toggleable). Left-click restores; right-click menu provides Open / Refresh Latest / Quit.
- **Automatic Post-Match Watcher & Alerts:** Polls every 90 seconds for newly finished matches and shows a Windows desktop notification with hero, WIN/LOSS, K/D/A, and earned match title.
- **In-Game Overlay:** Included in both the Microsoft Store and .exe versions. Reads the six enemies, your item slots, and TAB enemy builds from screen images to show lane matchups, counter items to buy next, and swap ideas. Needs borderless window mode; screens other than 1920×1080 are not well tested yet.
- **No Game Tampering:** No game memory reading, no DLL injection, no DirectX hooks, and no automated input. Valve has not reviewed or approved this app.

---

## Download, Installation & Uninstallation

The Windows desktop app is distributed in two versions:

### 1. Microsoft Store Version (Settled)
- Download from [Microsoft Store](https://apps.microsoft.com/detail/9NTXWBSKW220) (listed as **DLAZ - Match Analyzer for Deadlock**).
- This is the settled version.
- Every update goes through Microsoft's review, so updates take time to arrive.

### 2. .exe Version (Beta)
- Download from https://dlaz.win/guide#guide-desktop-app (or [GitHub Releases](https://github.com/zaco-pastorius/deadlock-analyzer/releases/latest)).
- For people who always want the latest version. Bugs may remain.
- The app tells you when a new version is out, and you update with one click. With "Auto-update" turned on, it updates by itself while the game is closed.
- Run the installer (`currentUser` install mode; no administrator privileges required) and launch **DLAZ - Deadlock Analyzer** from the Start Menu or Desktop shortcut.
- The `.exe` installer is not code signed, so Windows SmartScreen may show a warning on first launch.

### Uninstall
- Open **Windows Settings → Apps → Installed apps** (or Apps & features), select **DLAZ - Deadlock Analyzer** (or **DLAZ - Match Analyzer for Deadlock**), and click **Uninstall**.

---

## Building from Source

**Prerequisites:** Node.js 22+, Rust stable toolchain (plus WebView2 / MSVC Build Tools on Windows for Tauri builds).

```bash
npm ci
npm run build
```

For the Windows desktop installer (`.exe` / `.msi`):
- Automated builds run on GitHub Actions (`windows-latest`) via [`.github/workflows/release-desktop.yml`](.github/workflows/release-desktop.yml).
- To build locally on Windows: install the Tauri CLI and run `npx tauri build` (or `cargo tauri build`) inside `src-tauri/`.

---

## Code signing and privacy

The Windows installers published on GitHub so far are not code signed, so Windows SmartScreen may show a warning on first launch. They are built from this public source code by GitHub Actions.

### Privacy Policy
Full policy: https://dlaz.win/privacy.html?lang=en

> This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. The only exceptions are the automatic requests, the optional match registration, and the optional Discord status described below.

- **No desktop telemetry:** Anonymous web usage analytics are completely disabled inside the Windows desktop executable.
- **Steam detection:** Steam's `config/loginusers.vdf` is read locally to find your Steam account IDs. On launch, the detected account ID is looked up with the Deadlock API to load match history. Nothing from this file is uploaded to any server operated by this project.
- **Screen reading (overlay):** While Deadlock is the active window, or when you start a scan, the overlay reads parts of the game screen as images (the top of the screen and your own item slots). They are processed only on your PC and are never saved or sent anywhere.
- **Match registration (asks first):** From version 1.3.0, if you agree, the app reads the match number, server number, and download key of matches you opened in the game from files Steam keeps on your PC (`appcache/httpcache`) and sends them to the Deadlock API, so matches it has not saved yet can be loaded. No Steam account details are attached. Clear "Register matches opened in game" at the top of the app to stop it.
- **Automatic requests:** Match lookups, dictionaries, images, and hero statistics come from the public community Deadlock API (`https://api.deadlock-api.com`, `https://assets.deadlock-api.com`, `https://assets-bucket.deadlock-api.com`), including the 90-second auto-watch, which is on by default and can be turned off. Announcements are loaded from `https://dlaz.win` and fonts from Google Fonts.
- **Update checks (installer version only):** The app checks `https://api.github.com/repos/zaco-pastorius/deadlock-analyzer/releases/latest` for newer versions and, when approved by the user (or when the opt-in Auto-update toggle is enabled), downloads SHA-256 verified installers solely from `https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/`. From version 1.3.0, the Microsoft Store version is updated only by the Microsoft Store.
- **Discord activity (asks first):** If you agree, the app tells the Discord client running on the same PC that it is in use and when it was started. Discord may show this to other users, depending on your Discord settings. Clear the "Show on Discord" checkbox at the top of the app to stop it. No match data or Steam account details are shared.

---

## 日本語概要

「DLAZ - Deadlock Analyzer」は、『Deadlock』向けの無料の戦績・試合後振り返りツール（Web版 & Windows デスクトップアプリ版）です。

- **サイト:** https://dlaz.win
- **Microsoft Store 版（落ち着いた版）:** https://apps.microsoft.com/detail/9NTXWBSKW220
- **Windowsアプリ版（.exe・β版）ダウンロード・解説:** https://dlaz.win/guide#guide-desktop-app
- **プライバシーポリシー:** https://dlaz.win/privacy.html
- **ライセンス:** MIT License（[`LICENSE`](LICENSE)）

Windowsアプリ版は次の2種類で配布しています。

- **Microsoft Store 版:** 落ち着いた版です。更新のたびに Microsoft の審査を通るため、新しい版が届くまで時間がかかります。
- **.exe 版（β版）:** 常に最新の版を使いたい方向けです。新しい版が出るとアプリが知らせ、1クリックで更新できます。「自動アップデート」をオンにすると、ゲームをしていない時に自動で更新します。不具合が残っていることがあります。コード署名がないため、初回起動時に Windows の警告が出ることがあります。

主な機能と仕組み：

- Steam のローカル設定ファイル（`config/loginusers.vdf`）から Steam ID を自動検出し、タスクトレイ常駐・試合終了の自動取得＆デスクトップ通知に対応しています。
- **試合中オーバーレイ:** Microsoft Store 版と .exe 版のどちらでも使えます。画面の画像から敵6人・自分のアイテム枠・TABの敵ビルドを読み取り、対面や次に買う対策アイテム、入れ替え候補を表示します。ボーダーレスウィンドウ設定が必要で、1920×1080 以外の画面ではまだ十分に試せていません（画像の処理は PC 内だけで行い、保存も送信もしません）。
- ゲームのメモリ読み取りや DLL 注入は一切行わず、デスクトップ版では利用統計の送信も無効化しています。

---

## License

This project is licensed under the [MIT License](LICENSE).
