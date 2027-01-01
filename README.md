# DLAZ - Deadlock Analyzer

Free, bilingual (English / Japanese) post-game analytics tool and Windows desktop app for Valve's **Deadlock**.

- **Website:** https://dlaz.win
- **Windows App Download & Guide:** https://dlaz.win/guide#guide-desktop-app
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
- **In-Game Overlay (from version 1.3.0):** Recognizes the six enemies from the game screen and shows matchups, which counter items to buy next, and item swap ideas. Needs borderless window mode; screens other than 1920×1080 are not well tested yet.
- **No Game Tampering:** No game memory reading, no DLL injection, no DirectX hooks, and no automated input. Valve has not reviewed or approved this app.

---

## Download, Installation & Uninstallation

### Download & Install
1. Download the latest Windows installer (`.exe` NSIS or `.msi`) from [GitHub Releases](https://github.com/zaco-pastorius/deadlock-analyzer/releases/latest) or https://dlaz.win/guide#guide-desktop-app.
2. Run the installer (`currentUser` install mode; no administrator privileges required).
3. Launch **DLAZ - Deadlock Analyzer** from the Start Menu or Desktop shortcut.

### Uninstall
- Open **Windows Settings → Apps → Installed apps** (or Apps & features), select **DLAZ - Deadlock Analyzer**, and click **Uninstall**.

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
- **Windowsアプリ版（.exe）ダウンロード・解説:** https://dlaz.win/guide#guide-desktop-app
- **プライバシーポリシー:** https://dlaz.win/privacy.html
- **ライセンス:** MIT License（[`LICENSE`](LICENSE)）

Windowsアプリ版は Steam のローカル設定ファイル（`config/loginusers.vdf`）から Steam ID を自動検出し、タスクトレイ常駐・試合終了の自動取得＆デスクトップ通知に対応しています。バージョン 1.3.0 からは、敵6人を画面から読み取り、相性と次に買うカウンターアイテムを示す試合中オーバーレイも使えます（画像の処理は PC 内だけで行い、保存も送信もしません）。ゲームのメモリ読み取りや DLL 注入は一切行わず、デスクトップ版では利用統計の送信も無効化しています。

---

## License

This project is licensed under the [MIT License](LICENSE).
