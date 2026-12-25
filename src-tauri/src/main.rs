#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    deadlock_analyzer_desktop_lib::run();
}
