mod steam;

use std::sync::atomic::{AtomicBool, Ordering};
use steam::DetectedSteamAccount;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_notification::NotificationExt;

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

fn reveal_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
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
fn show_main_window(app: AppHandle) {
    reveal_main_window(&app);
}

#[tauri::command]
fn send_match_notification(app: AppHandle, title: String, body: String) -> Result<(), String> {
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
        .plugin(tauri_plugin_notification::init())
        .manage(TraySettings::default())
        .invoke_handler(tauri::generate_handler![
            detect_steam_accounts,
            get_minimize_to_tray,
            set_minimize_to_tray,
            show_main_window,
            send_match_notification
        ])
        .setup(|app| {
            let show_item =
                MenuItem::with_id(app, "show", "画面を開く (Open)", true, None::<&str>)?;
            let refresh_item = MenuItem::with_id(
                app,
                "refresh",
                "最新戦績を今すぐ取得 (Refresh)",
                true,
                None::<&str>,
            )?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(app, "quit", "終了 (Quit)", true, None::<&str>)?;

            let menu = Menu::with_items(app, &[&show_item, &refresh_item, &sep, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Deadlock 戦績アナライザー")
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "show" => reveal_main_window(app),
                    "refresh" => {
                        reveal_main_window(app);
                        let _ = app.emit("tray-refresh-now", ());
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
                let settings = window.app_handle().state::<TraySettings>();
                if settings.minimize_to_tray.load(Ordering::Relaxed) {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Deadlock Analyzer desktop application");
}
