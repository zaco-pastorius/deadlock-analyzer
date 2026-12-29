mod capture;
mod discord;
mod overlay;
mod steam;
mod updater;

use overlay::OverlayStatePayload;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use steam::DetectedSteamAccount;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, LogicalPosition, Manager, State, WindowEvent,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tauri_plugin_notification::NotificationExt;

const OVERLAY_AUTO_TICK_INTERVAL: std::time::Duration = std::time::Duration::from_millis(750);

pub struct TraySettings {
    minimize_to_tray: AtomicBool,
}

impl Default for TraySettings {
    fn default() -> Self {
        Self {
            minimize_to_tray: AtomicBool::new(true),
        }
    }
}

pub struct OverlaySettings {
    state: Mutex<OverlayStatePayload>,
}

impl Default for OverlaySettings {
    fn default() -> Self {
        Self {
            state: Mutex::new(OverlayStatePayload::default()),
        }
    }
}

pub struct OverlaySnapshotStore {
    json: Mutex<Option<String>>,
}

impl Default for OverlaySnapshotStore {
    fn default() -> Self {
        Self {
            json: Mutex::new(None),
        }
    }
}

fn reveal_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn emit_overlay_state(app: &AppHandle, payload: &OverlayStatePayload) {
    let _ = app.emit("overlay-state-changed", payload.clone());
}

fn read_overlay_state(app: &AppHandle) -> OverlayStatePayload {
    let settings = app.state::<OverlaySettings>();
    settings
        .state
        .lock()
        .map(|s| s.clone())
        .unwrap_or_else(|e| e.into_inner().clone())
}

fn apply_overlay_visible(app: &AppHandle, visible: bool) -> OverlayStatePayload {
    let payload = {
        let settings = app.state::<OverlaySettings>();
        let mut guard = settings
            .state
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        guard.visible = visible;
        guard.clone()
    };

    if let Some(win) = app.get_webview_window("overlay") {
        if visible {
            let _ = win.show();
            let _ = win.set_always_on_top(true);
            let _ = win.set_ignore_cursor_events(payload.click_through);
        } else {
            let _ = win.hide();
        }
    }

    emit_overlay_state(app, &payload);
    payload
}

fn apply_overlay_click_through(app: &AppHandle, locked: bool) -> OverlayStatePayload {
    let payload = {
        let settings = app.state::<OverlaySettings>();
        let mut guard = settings
            .state
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        guard.click_through = locked;
        guard.clone()
    };

    if payload.visible {
        if let Some(win) = app.get_webview_window("overlay") {
            let _ = win.set_ignore_cursor_events(locked);
        }
    }

    emit_overlay_state(app, &payload);
    payload
}

fn apply_overlay_shortcuts(
    app: &AppHandle,
    toggle_raw: &str,
    lock_raw: &str,
    scan_raw: &str,
) -> Result<OverlayStatePayload, String> {
    let (toggle, lock, scan) = overlay::validate_shortcut_triplet(toggle_raw, lock_raw, scan_raw)?;

    let _ = app.global_shortcut().unregister_all();
    let mut errors: Vec<String> = Vec::new();

    if !toggle.is_empty() {
        let res = app
            .global_shortcut()
            .on_shortcut(toggle.as_str(), move |app_handle, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    let current = read_overlay_state(app_handle);
                    let _ = apply_overlay_visible(app_handle, !current.visible);
                }
            });
        if let Err(err) = res {
            errors.push(format!("Toggle ({toggle}): {err}"));
        }
    }

    if !lock.is_empty() {
        let res = app
            .global_shortcut()
            .on_shortcut(lock.as_str(), move |app_handle, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    let current = read_overlay_state(app_handle);
                    let _ = apply_overlay_click_through(app_handle, !current.click_through);
                }
            });
        if let Err(err) = res {
            errors.push(format!("Lock ({lock}): {err}"));
        }
    }

    if !scan.is_empty() {
        let res = app
            .global_shortcut()
            .on_shortcut(scan.as_str(), move |app_handle, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    let _ = app_handle.emit("overlay-scan-hud", ());
                }
            });
        if let Err(err) = res {
            errors.push(format!("Scan ({scan}): {err}"));
        }
    }

    let payload = {
        let settings = app.state::<OverlaySettings>();
        let mut guard = settings
            .state
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        guard.toggle_shortcut = toggle;
        guard.lock_shortcut = lock;
        guard.scan_shortcut = scan;
        guard.shortcuts_error = if errors.is_empty() {
            None
        } else {
            Some(errors.join(" / "))
        };
        guard.clone()
    };

    emit_overlay_state(app, &payload);
    Ok(payload)
}

#[tauri::command]
fn detect_steam_accounts() -> Vec<DetectedSteamAccount> {
    steam::detect_steam_accounts()
}

#[tauri::command]
fn get_minimize_to_tray(state: State<'_, TraySettings>) -> bool {
    state.minimize_to_tray.load(Ordering::Relaxed)
}

#[tauri::command]
fn set_minimize_to_tray(enabled: bool, state: State<'_, TraySettings>) -> bool {
    state.minimize_to_tray.store(enabled, Ordering::Relaxed);
    enabled
}

#[tauri::command]
fn set_discord_activity(enabled: bool, presence: State<'_, discord::DiscordPresence>) {
    presence.set_enabled(enabled);
}

#[tauri::command]
fn show_main_window(app: AppHandle) {
    reveal_main_window(&app);
}

#[tauri::command]
fn get_overlay_state(app: AppHandle) -> OverlayStatePayload {
    read_overlay_state(&app)
}

#[tauri::command]
fn set_overlay_visible(app: AppHandle, visible: bool) -> OverlayStatePayload {
    apply_overlay_visible(&app, visible)
}

#[tauri::command]
fn toggle_overlay_visible(app: AppHandle) -> OverlayStatePayload {
    let current = read_overlay_state(&app);
    apply_overlay_visible(&app, !current.visible)
}

#[tauri::command]
fn set_overlay_click_through(app: AppHandle, locked: bool) -> OverlayStatePayload {
    apply_overlay_click_through(&app, locked)
}

#[tauri::command]
fn set_overlay_shortcuts(
    app: AppHandle,
    toggle_shortcut: String,
    lock_shortcut: String,
    scan_shortcut: Option<String>,
) -> Result<OverlayStatePayload, String> {
    let resolved_scan = scan_shortcut.unwrap_or_else(|| read_overlay_state(&app).scan_shortcut);
    apply_overlay_shortcuts(&app, &toggle_shortcut, &lock_shortcut, &resolved_scan)
}

#[tauri::command]
async fn capture_hud_top_strip(app: AppHandle) -> Result<capture::CapturedHudStrip, String> {
    let prev = read_overlay_state(&app);
    if prev.visible {
        if let Some(win) = app.get_webview_window("overlay") {
            let _ = win.hide();
        }
        std::thread::sleep(std::time::Duration::from_millis(35));
    }

    let result = tauri::async_runtime::spawn_blocking(capture::capture_hud_top_strip)
        .await
        .map_err(|e| format!("Capture task failed: {e}"))?;

    if prev.visible {
        if let Some(win) = app.get_webview_window("overlay") {
            let _ = win.show();
            let _ = win.set_always_on_top(true);
            let _ = win.set_ignore_cursor_events(prev.click_through);
        }
    }

    result
}

/// Same capture for the automatic match check. The overlay is not hidden for it, so nothing flickers.
#[tauri::command]
async fn capture_hud_if_in_game(app: AppHandle) -> Result<Option<capture::CapturedHudStrip>, String> {
    let strip = tauri::async_runtime::spawn_blocking(|| {
        if !capture::is_deadlock_foreground() {
            return Ok(None);
        }
        capture::capture_hud_top_strip().map(Some)
    })
    .await
    .map_err(|e| format!("Capture task failed: {e}"))??;

    Ok(strip.map(|mut strip| {
        if read_overlay_state(&app).visible {
            if let Some(win) = app.get_webview_window("overlay") {
                if let (Ok(pos), Ok(size)) = (win.outer_position(), win.outer_size()) {
                    strip.covered_x = capture::covered_canonical_x(
                        &strip.crop, pos.x, pos.y, size.width, size.height,
                    );
                }
            }
        }
        strip
    }))
}

/// Shows the overlay and hands focus straight back if Windows gave it to the overlay,
/// so an automatic popup never interrupts the player's input.
#[tauri::command]
async fn show_overlay_without_focus(app: AppHandle) {
    if read_overlay_state(&app).visible {
        return;
    }

    #[cfg(target_os = "windows")]
    {
        let previous = capture::foreground_window();
        apply_overlay_visible(&app, true);
        let overlay = app
            .get_webview_window("overlay")
            .and_then(|win| win.hwnd().ok())
            .map(|hwnd| hwnd.0 as isize);
        let _ = tauri::async_runtime::spawn_blocking(move || {
            for _ in 0..20 {
                std::thread::sleep(std::time::Duration::from_millis(10));
                let current = capture::foreground_window();
                if Some(current) == overlay && previous != current {
                    capture::set_foreground_window(previous);
                    break;
                }
            }
        })
        .await;
    }

    #[cfg(not(target_os = "windows"))]
    apply_overlay_visible(&app, true);
}

#[tauri::command]
async fn fetch_deadlock_asset_data_url(url: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || capture::fetch_deadlock_asset_data_url(&url))
        .await
        .map_err(|e| format!("Asset proxy task failed: {e}"))?
}

#[tauri::command]
fn reset_overlay_position(app: AppHandle) -> OverlayStatePayload {
    if let Some(win) = app.get_webview_window("overlay") {
        let _ = win.set_position(LogicalPosition::new(24.0, 48.0));
    }
    apply_overlay_visible(&app, true)
}

#[tauri::command]
fn sync_overlay_snapshot(app: AppHandle, snapshot_json: String) {
    {
        let store = app.state::<OverlaySnapshotStore>();
        let mut guard = store.json.lock().unwrap_or_else(|e| e.into_inner());
        *guard = Some(snapshot_json.clone());
    }
    let _ = app.emit("overlay-snapshot-updated", snapshot_json);
}

#[tauri::command]
fn get_overlay_snapshot(state: State<'_, OverlaySnapshotStore>) -> Option<String> {
    state
        .json
        .lock()
        .map(|g| g.clone())
        .unwrap_or_else(|e| e.into_inner().clone())
}

#[tauri::command]
fn get_desktop_app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
fn is_store_install() -> bool {
    updater::is_store_install()
}

#[tauri::command]
async fn install_desktop_update(
    app: AppHandle,
    download_url: String,
    version: String,
    expected_sha256: Option<String>,
    silent: Option<bool>,
) -> Result<(), String> {
    let run_silent = silent.unwrap_or(false);
    tauri::async_runtime::spawn_blocking(move || {
        updater::download_and_install_update(
            app,
            download_url,
            version,
            expected_sha256,
            run_silent,
        )
    })
    .await
    .map_err(|e| format!("Updater task failed: {e}"))?
}

#[tauri::command]
fn send_match_notification(
    app: AppHandle,
    title: String,
    body: String,
    match_id: Option<String>,
    action_label: Option<String>,
) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use tauri_winrt_notification::Toast;

        let app_id = app.config().identifier.clone();
        let app_handle = app.clone();
        let target_match_id = match_id.clone();

        let mut toast = Toast::new(&app_id).title(&title).text1(&body);
        if let Some(label) = action_label.as_deref() {
            if !label.trim().is_empty() {
                toast = toast.add_button(label, "open_match");
            }
        }
        toast = toast.on_activated(move |_action| {
            reveal_main_window(&app_handle);
            if let Some(mid) = target_match_id.as_deref() {
                if !mid.trim().is_empty() {
                    let _ = app_handle.emit("notification-open-match", mid.to_string());
                }
            }
            Ok(())
        });

        match toast.show() {
            Ok(()) => return Ok(()),
            Err(_) => {
                // Fallback to tauri-plugin-notification if WinRT Toast fails
            }
        }
    }

    let _ = (match_id, action_label);
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            reveal_main_window(app);
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .manage(TraySettings::default())
        .manage(OverlaySettings::default())
        .manage(OverlaySnapshotStore::default())
        .manage(discord::DiscordPresence::default())
        .invoke_handler(tauri::generate_handler![
            detect_steam_accounts,
            get_minimize_to_tray,
            set_minimize_to_tray,
            set_discord_activity,
            show_main_window,
            get_overlay_state,
            set_overlay_visible,
            toggle_overlay_visible,
            set_overlay_click_through,
            set_overlay_shortcuts,
            capture_hud_top_strip,
            capture_hud_if_in_game,
            show_overlay_without_focus,
            fetch_deadlock_asset_data_url,
            reset_overlay_position,
            sync_overlay_snapshot,
            get_overlay_snapshot,
            get_desktop_app_version,
            is_store_install,
            install_desktop_update,
            send_match_notification
        ])
        .setup(|app| {
            // Never abort startup if another app already owns the default global shortcut.
            let _ = apply_overlay_shortcuts(
                app.handle(),
                overlay::DEFAULT_TOGGLE_SHORTCUT,
                overlay::DEFAULT_LOCK_SHORTCUT,
                overlay::DEFAULT_SCAN_SHORTCUT,
            );

            // Timers inside the hidden overlay page get throttled, so the match check is paced here.
            let tick_handle = app.handle().clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(OVERLAY_AUTO_TICK_INTERVAL);
                if capture::is_deadlock_foreground() {
                    let _ = tick_handle.emit_to("overlay", "overlay-auto-tick", ());
                }
            });

            let show_item =
                MenuItem::with_id(app, "show", "画面を開く (Open)", true, None::<&str>)?;
            let toggle_overlay_item = MenuItem::with_id(
                app,
                "toggle_overlay",
                "オーバーレイ表示/非表示 (Toggle Overlay)",
                true,
                None::<&str>,
            )?;
            let toggle_overlay_lock_item = MenuItem::with_id(
                app,
                "toggle_overlay_lock",
                "オーバーレイ透過ロック切替 (Toggle Click-Through)",
                true,
                None::<&str>,
            )?;
            let scan_hud_item = MenuItem::with_id(
                app,
                "scan_hud",
                "敵6人を画面スキャン (Scan HUD)",
                true,
                None::<&str>,
            )?;
            let refresh_item = MenuItem::with_id(
                app,
                "refresh",
                "最新戦績を今すぐ取得 (Refresh)",
                true,
                None::<&str>,
            )?;
            let check_update_item = MenuItem::with_id(
                app,
                "check_update",
                "アップデートを確認 (Check Updates)",
                true,
                None::<&str>,
            )?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(app, "quit", "終了 (Quit)", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[
                    &show_item,
                    &toggle_overlay_item,
                    &toggle_overlay_lock_item,
                    &scan_hud_item,
                    &refresh_item,
                ],
            )?;
            if !updater::is_store_install() {
                menu.append(&check_update_item)?;
            }
            menu.append_items(&[&sep, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("DLAZ - Deadlock Analyzer")
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "show" => reveal_main_window(app),
                    "toggle_overlay" => {
                        let current = read_overlay_state(app);
                        let _ = apply_overlay_visible(app, !current.visible);
                    }
                    "toggle_overlay_lock" => {
                        let current = read_overlay_state(app);
                        let _ = apply_overlay_click_through(app, !current.click_through);
                    }
                    "scan_hud" => {
                        let _ = app.emit("overlay-scan-hud", ());
                    }
                    "refresh" => {
                        reveal_main_window(app);
                        let _ = app.emit("tray-refresh-now", ());
                    }
                    "check_update" => {
                        reveal_main_window(app);
                        let _ = app.emit("tray-check-update", ());
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        reveal_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }

            let _tray = tray_builder.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "overlay" {
                    api.prevent_close();
                    let _ = apply_overlay_visible(window.app_handle(), false);
                } else if window.label() == "main" {
                    let settings = window.app_handle().state::<TraySettings>();
                    if settings.minimize_to_tray.load(Ordering::Relaxed) {
                        api.prevent_close();
                        let _ = window.hide();
                    } else {
                        // Ensure the hidden overlay window does not keep the process alive.
                        window.app_handle().exit(0);
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Deadlock Analyzer desktop application");
}
