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
    AppHandle, Emitter, Manager, PhysicalPosition, State, WindowEvent,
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

const OVERLAY_WINDOW: &str = "overlay";
const COUNTER_WINDOW: &str = "counter";

/// Labels of the overlay windows that are currently meant to be on screen.
fn visible_overlay_windows(state: &OverlayStatePayload) -> Vec<&'static str> {
    [
        (OVERLAY_WINDOW, state.visible),
        (COUNTER_WINDOW, state.counter_visible),
    ]
    .into_iter()
    .filter_map(|(label, visible)| visible.then_some(label))
    .collect()
}

fn show_overlay_window(app: &AppHandle, label: &str, click_through: bool) {
    if let Some(win) = app.get_webview_window(label) {
        let _ = win.show();
        let _ = win.set_always_on_top(true);
        let _ = win.set_ignore_cursor_events(click_through);
    }
}

fn hide_overlay_window(app: &AppHandle, label: &str) {
    if let Some(win) = app.get_webview_window(label) {
        let _ = win.hide();
    }
}

fn update_overlay_state(
    app: &AppHandle,
    update: impl FnOnce(&mut OverlayStatePayload),
) -> OverlayStatePayload {
    let settings = app.state::<OverlaySettings>();
    let mut guard = settings.state.lock().unwrap_or_else(|e| e.into_inner());
    update(&mut guard);
    guard.clone()
}

fn apply_overlay_visible(app: &AppHandle, visible: bool) -> OverlayStatePayload {
    let payload = update_overlay_state(app, |state| {
        state.visible = visible;
        state.panel_open = visible;
    });
    if visible {
        show_overlay_window(app, OVERLAY_WINDOW, payload.click_through);
    } else {
        hide_overlay_window(app, OVERLAY_WINDOW);
    }
    emit_overlay_state(app, &payload);
    payload
}

fn apply_counter_visible(app: &AppHandle, visible: bool) -> OverlayStatePayload {
    let payload = update_overlay_state(app, |state| state.counter_visible = visible);
    if visible {
        show_overlay_window(app, COUNTER_WINDOW, payload.click_through);
    } else {
        hide_overlay_window(app, COUNTER_WINDOW);
    }
    emit_overlay_state(app, &payload);
    payload
}

/// Brings up the counter window, and the panel too unless the user closed it during this match.
fn show_overlay(app: &AppHandle) -> OverlayStatePayload {
    let payload = update_overlay_state(app, |state| {
        state.counter_visible = true;
        state.visible = state.panel_open;
    });
    for label in visible_overlay_windows(&payload) {
        show_overlay_window(app, label, payload.click_through);
    }
    emit_overlay_state(app, &payload);
    payload
}

/// Hides everything without changing which windows come back next time.
fn hide_overlay(app: &AppHandle) -> OverlayStatePayload {
    let payload = update_overlay_state(app, |state| {
        state.counter_visible = false;
        state.visible = false;
    });
    hide_overlay_window(app, OVERLAY_WINDOW);
    hide_overlay_window(app, COUNTER_WINDOW);
    emit_overlay_state(app, &payload);
    payload
}

fn toggle_overlay(app: &AppHandle) -> OverlayStatePayload {
    let current = read_overlay_state(app);
    if current.visible || current.counter_visible {
        hide_overlay(app)
    } else {
        show_overlay(app)
    }
}

fn apply_overlay_click_through(app: &AppHandle, locked: bool) -> OverlayStatePayload {
    let payload = update_overlay_state(app, |state| state.click_through = locked);
    for label in visible_overlay_windows(&payload) {
        if let Some(win) = app.get_webview_window(label) {
            let _ = win.set_ignore_cursor_events(locked);
        }
    }
    emit_overlay_state(app, &payload);
    payload
}

/// Puts an overlay window at the saved spot when that is still on a monitor, and otherwise at its
/// default spot: the counters at the left edge between the kill feed and the player's souls and item
/// slots, the panel at the right edge above the minimap.
fn place_window(app: &AppHandle, label: &str, saved: Option<(i32, i32)>) {
    let Some(win) = app.get_webview_window(label) else {
        return;
    };
    let on_screen = saved.filter(|&(x, y)| {
        win.available_monitors().unwrap_or_default().iter().any(|m| {
            overlay::is_reachable_on_monitor(
                (x, y),
                (m.position().x, m.position().y),
                (m.size().width, m.size().height),
            )
        })
    });
    let target = on_screen.or_else(|| {
        let monitor = win.primary_monitor().ok().flatten()?;
        let position = (monitor.position().x, monitor.position().y);
        let size = (monitor.size().width, monitor.size().height);
        Some(if label == COUNTER_WINDOW {
            overlay::default_counter_position(position, size)
        } else {
            overlay::default_panel_position(position, size, win.outer_size().ok()?.width)
        })
    });
    if let Some((x, y)) = target {
        let _ = win.set_position(PhysicalPosition::new(x, y));
    }
}

#[cfg(target_os = "windows")]
fn window_handles(app: &AppHandle, labels: &[&str]) -> Vec<isize> {
    labels
        .iter()
        .filter_map(|label| app.get_webview_window(label)?.hwnd().ok())
        .map(|hwnd| hwnd.0 as isize)
        .collect()
}

#[cfg(not(target_os = "windows"))]
fn window_handles(_app: &AppHandle, _labels: &[&str]) -> Vec<isize> {
    Vec::new()
}

/// Captures the strip as if our own windows were not there. Windows leaves them out of the picture
/// while they stay on screen. Returns None when it cannot do that for a window in the way.
async fn capture_behind_overlay(
    app: &AppHandle,
) -> Result<Option<capture::CapturedHudStrip>, String> {
    let handles = window_handles(app, &windows_over_hud(app));
    tauri::async_runtime::spawn_blocking(move || {
        let Some(_excluded) = capture::ExcludedFromCapture::new(&handles) else {
            return Ok(None);
        };
        capture::capture_hud_top_strip().map(Some)
    })
    .await
    .map_err(|e| format!("Capture task failed: {e}"))?
}

/// The canonical columns that one of our windows covers, if it reaches the scoreboard at all.
fn covered_columns(app: &AppHandle, label: &str, crop: &capture::CropRect) -> Option<(i32, i32)> {
    let win = app.get_webview_window(label)?;
    let (pos, size) = (win.outer_position().ok()?, win.outer_size().ok()?);
    capture::covered_canonical_x(crop, pos.x, pos.y, size.width, size.height)
        .filter(|&range| capture::reaches_scoreboard(range))
}

/// True as well when the window's place cannot be read, so it is treated as being in the way.
fn window_overlaps(app: &AppHandle, label: &str, crop: &capture::CropRect) -> bool {
    let Some(win) = app.get_webview_window(label) else {
        return false;
    };
    match (win.outer_position(), win.outer_size()) {
        (Ok(pos), Ok(size)) => {
            capture::covered_canonical_x(crop, pos.x, pos.y, size.width, size.height).is_some()
        }
        _ => true,
    }
}

fn windows_over_hud(app: &AppHandle) -> Vec<&'static str> {
    let crop = capture::active_hud_crop();
    visible_overlay_windows(&read_overlay_state(app))
        .into_iter()
        .filter(|label| covered_columns(app, label, &crop).is_some())
        .collect()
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
                    let _ = toggle_overlay(app_handle);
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
async fn find_opened_match_salts(max_age_days: u32) -> Result<Vec<steam::MatchSalt>, String> {
    tauri::async_runtime::spawn_blocking(move || steam::find_opened_match_salts(max_age_days))
        .await
        .map_err(|e| format!("Match file scan failed: {e}"))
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
fn set_counter_visible(app: AppHandle, visible: bool) -> OverlayStatePayload {
    apply_counter_visible(&app, visible)
}

#[tauri::command]
fn place_overlay_window(window: tauri::WebviewWindow, x: Option<i32>, y: Option<i32>) {
    place_window(window.app_handle(), window.label(), x.zip(y));
}

#[tauri::command]
fn toggle_overlay_visible(app: AppHandle) -> OverlayStatePayload {
    toggle_overlay(&app)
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
    if let Some(strip) = capture_behind_overlay(&app).await? {
        return Ok(strip);
    }

    let prev = read_overlay_state(&app);
    let on_screen = visible_overlay_windows(&prev);
    for label in &on_screen {
        hide_overlay_window(&app, label);
    }
    std::thread::sleep(std::time::Duration::from_millis(35));

    let result = tauri::async_runtime::spawn_blocking(capture::capture_hud_top_strip)
        .await
        .map_err(|e| format!("Capture task failed: {e}"))?;

    for label in &on_screen {
        show_overlay_window(&app, label, prev.click_through);
    }

    result
}

/// Same capture for the automatic match check. The overlay is never hidden for it, so nothing
/// flickers; columns that could not be read through the overlay are reported instead.
#[tauri::command]
async fn capture_hud_if_in_game(app: AppHandle) -> Result<Option<capture::CapturedHudStrip>, String> {
    if !capture::is_deadlock_foreground() {
        return Ok(None);
    }
    if let Some(strip) = capture_behind_overlay(&app).await? {
        return Ok(Some(strip));
    }
    let mut strip = tauri::async_runtime::spawn_blocking(capture::capture_hud_top_strip)
        .await
        .map_err(|e| format!("Capture task failed: {e}"))??;
    strip.covered_x = visible_overlay_windows(&read_overlay_state(&app))
        .into_iter()
        .filter_map(|label| covered_columns(&app, label, &strip.crop))
        .collect();
    Ok(Some(strip))
}

/// The player's own item slots. None when one of our windows covers them and Windows cannot leave
/// it out of the picture, so the overlay's own icons are never taken for bought items.
#[tauri::command]
async fn capture_item_slots_if_in_game(
    app: AppHandle,
) -> Result<Option<capture::CapturedItemSlots>, String> {
    if !capture::is_deadlock_foreground() {
        return Ok(None);
    }
    let crop = capture::active_item_slots_crop();
    let covering: Vec<&'static str> = visible_overlay_windows(&read_overlay_state(&app))
        .into_iter()
        .filter(|label| window_overlaps(&app, label, &crop))
        .collect();
    let handles = window_handles(&app, &covering);
    tauri::async_runtime::spawn_blocking(move || {
        let Some(_excluded) = capture::ExcludedFromCapture::new(&handles) else {
            return Ok(None);
        };
        capture::capture_item_slots().map(Some)
    })
    .await
    .map_err(|e| format!("Capture task failed: {e}"))?
}

/// Shows both overlay windows for a new match, even when the panel was closed during the last one.
/// Hands focus straight back if Windows gave it to one of them, so an automatic popup never
/// interrupts the player's input.
#[tauri::command]
async fn show_overlay_without_focus(app: AppHandle) {
    let current = read_overlay_state(&app);
    if current.visible && current.counter_visible {
        return;
    }
    update_overlay_state(&app, |state| state.panel_open = true);

    #[cfg(target_os = "windows")]
    {
        let previous = capture::foreground_window();
        let shown = show_overlay(&app);
        let overlay = window_handles(&app, &visible_overlay_windows(&shown));
        let _ = tauri::async_runtime::spawn_blocking(move || {
            for _ in 0..20 {
                std::thread::sleep(std::time::Duration::from_millis(10));
                let current = capture::foreground_window();
                if overlay.contains(&current) && previous != current {
                    capture::set_foreground_window(previous);
                    break;
                }
            }
        })
        .await;
    }

    #[cfg(not(target_os = "windows"))]
    show_overlay(&app);
}

#[tauri::command]
async fn fetch_deadlock_asset_data_url(url: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || capture::fetch_deadlock_asset_data_url(&url))
        .await
        .map_err(|e| format!("Asset proxy task failed: {e}"))?
}

#[tauri::command]
fn reset_overlay_position(app: AppHandle) -> OverlayStatePayload {
    place_window(&app, OVERLAY_WINDOW, None);
    place_window(&app, COUNTER_WINDOW, None);
    show_overlay(&app)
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

/// Lets the app put off updates while the game is open.
#[tauri::command]
async fn is_deadlock_running() -> bool {
    capture::is_deadlock_running()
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

/// Asks about a new version in a notification that stays on screen until it is answered.
/// The answer ("update", "later", or "open" for a click elsewhere) goes to the main window.
#[tauri::command]
fn send_update_notification(
    app: AppHandle,
    title: String,
    body: String,
    update_label: String,
    later_label: String,
) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use tauri_winrt_notification::{Scenario, Toast};

        let app_handle = app.clone();
        let toast = Toast::new(&app.config().identifier)
            .title(&title)
            .text1(&body)
            .scenario(Scenario::Reminder)
            .add_button(&update_label, "update")
            .add_button(&later_label, "later")
            .on_activated(move |action| {
                let answer = match action.as_deref() {
                    Some("update") => "update",
                    Some("later") => "later",
                    _ => "open",
                };
                if answer != "later" {
                    reveal_main_window(&app_handle);
                }
                let _ = app_handle.emit_to("main", "notification-update-answer", answer);
                Ok(())
            });
        if toast.show().is_ok() {
            return Ok(());
        }
    }

    let _ = (update_label, later_label);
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
            find_opened_match_salts,
            get_minimize_to_tray,
            set_minimize_to_tray,
            set_discord_activity,
            show_main_window,
            get_overlay_state,
            set_overlay_visible,
            toggle_overlay_visible,
            set_counter_visible,
            place_overlay_window,
            set_overlay_click_through,
            set_overlay_shortcuts,
            capture_hud_top_strip,
            capture_hud_if_in_game,
            capture_item_slots_if_in_game,
            show_overlay_without_focus,
            fetch_deadlock_asset_data_url,
            reset_overlay_position,
            sync_overlay_snapshot,
            get_overlay_snapshot,
            get_desktop_app_version,
            is_store_install,
            is_deadlock_running,
            install_desktop_update,
            send_match_notification,
            send_update_notification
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
                        let _ = toggle_overlay(app);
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
                if window.label() == OVERLAY_WINDOW {
                    api.prevent_close();
                    let _ = apply_overlay_visible(window.app_handle(), false);
                } else if window.label() == COUNTER_WINDOW {
                    api.prevent_close();
                    let _ = apply_counter_visible(window.app_handle(), false);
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
