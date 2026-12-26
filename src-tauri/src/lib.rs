mod steam;
mod updater;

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
fn get_desktop_app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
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
        .plugin(tauri_plugin_notification::init())
        .manage(TraySettings::default())
        .invoke_handler(tauri::generate_handler![
            detect_steam_accounts,
            get_minimize_to_tray,
            set_minimize_to_tray,
            show_main_window,
            get_desktop_app_version,
            install_desktop_update,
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
                &[&show_item, &refresh_item, &check_update_item, &sep, &quit_item],
            )?;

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
