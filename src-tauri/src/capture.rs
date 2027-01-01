#[cfg(not(test_standalone))]
use serde::Serialize;

pub const HUD_CANON_W: u32 = 640;
pub const HUD_CANON_H: u32 = 260;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CropRect {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
#[cfg_attr(not(test_standalone), derive(Serialize))]
#[cfg_attr(not(test_standalone), serde(rename_all = "camelCase"))]
pub struct CapturedHudStrip {
    pub width: u32,
    pub height: u32,
    pub monitor_width: u32,
    pub monitor_height: u32,
    pub rgba_base64: String,
    /// Canonical x ranges hidden behind our own visible windows, for those that overlap the strip.
    pub covered_x: Vec<(i32, i32)>,
    #[cfg_attr(not(test_standalone), serde(skip))]
    pub crop: CropRect,
}

/// The player's own item slots, in pixels of a 1080-pixel-tall screen. Keep in step with
/// `SLOT_AREA` in src/utils/itemScanner.ts.
pub const ITEM_SLOTS_W: u32 = 384;
pub const ITEM_SLOTS_H: u32 = 176;
const ITEM_SLOTS_LEFT: f64 = 16.0;
const ITEM_SLOTS_BOTTOM: f64 = 184.0;

#[derive(Debug, Clone, PartialEq, Eq)]
#[cfg_attr(not(test_standalone), derive(Serialize))]
#[cfg_attr(not(test_standalone), serde(rename_all = "camelCase"))]
pub struct CapturedItemSlots {
    pub width: u32,
    pub height: u32,
    pub rgba_base64: String,
}

/// The item slots sit at the bottom left of the screen and scale like the rest of the HUD.
pub fn compute_item_slots_rect(mon_left: i32, mon_top: i32, mon_w: u32, mon_h: u32) -> CropRect {
    let scale = (mon_w as f64 * 9.0 / 16.0).min(mon_h as f64) / 1080.0;
    CropRect {
        x: mon_left + (ITEM_SLOTS_LEFT * scale).round() as i32,
        y: mon_top + mon_h as i32 - (ITEM_SLOTS_BOTTOM * scale).round() as i32,
        width: ((ITEM_SLOTS_W as f64 * scale).round() as u32).max(1),
        height: ((ITEM_SLOTS_H as f64 * scale).round() as u32).max(1),
    }
}

/// Which canonical columns of the strip a window placed over it hides, if any.
pub fn covered_canonical_x(crop: &CropRect, x: i32, y: i32, width: u32, height: u32) -> Option<(i32, i32)> {
    let left = x.max(crop.x);
    let right = (x + width as i32).min(crop.x + crop.width as i32);
    let top = y.max(crop.y);
    let bottom = (y + height as i32).min(crop.y + crop.height as i32);
    if left >= right || top >= bottom {
        return None;
    }
    let scale = HUD_CANON_W as f64 / crop.width as f64;
    Some((
        ((left - crop.x) as f64 * scale).floor() as i32,
        ((right - crop.x) as f64 * scale).ceil() as i32,
    ))
}

/// The outermost scoreboard columns end at canonical x 29 and 611; outside is only game scenery.
pub fn reaches_scoreboard(range: (i32, i32)) -> bool {
    range.1 > 28 && range.0 < 612
}

/// Computes the top-center Deadlock HUD strip covering all 6 ally and 6 enemy portraits
/// plus the TAB scoreboard columns below them across 16:9, 16:10, and ultrawide monitors.
pub fn compute_hud_crop_rect(mon_left: i32, mon_top: i32, mon_w: u32, mon_h: u32) -> CropRect {
    let mw = mon_w.max(64);
    let mh = mon_h.max(60);
    let hud_scale = (mw as f64 * 9.0 / 16.0).min(mh as f64);
    let crop_w = ((1.28 * hud_scale).round() as u32).clamp(64, mw);
    let crop_h = ((0.52 * hud_scale).round() as u32).clamp(60, mh);
    let crop_x = mon_left + ((mw as i32 - crop_w as i32) / 2);
    let crop_y = mon_top;
    CropRect {
        x: crop_x,
        y: crop_y,
        width: crop_w,
        height: crop_h,
    }
}

/// Box-resamples a top-down 32-bit BGRA buffer into a canonical RGBA buffer.
pub fn resample_bgra_to_canonical_rgba(
    bgra: &[u8],
    src_w: u32,
    src_h: u32,
    dst_w: u32,
    dst_h: u32,
) -> Vec<u8> {
    let dw = dst_w as usize;
    let dh = dst_h as usize;
    let sw = src_w as usize;
    let sh = src_h as usize;
    let mut out = vec![0u8; dw * dh * 4];
    if sw == 0 || sh == 0 || dw == 0 || dh == 0 || bgra.len() < sw * sh * 4 {
        return out;
    }

    for dy in 0..dh {
        let y0 = (dy * sh) as f64 / dh as f64;
        let y1 = ((dy + 1) * sh) as f64 / dh as f64;
        let sy0 = y0.floor() as usize;
        let sy1 = (y1.ceil() as usize).min(sh).max(sy0 + 1);

        for dx in 0..dw {
            let x0 = (dx * sw) as f64 / dw as f64;
            let x1 = ((dx + 1) * sw) as f64 / dw as f64;
            let sx0 = x0.floor() as usize;
            let sx1 = (x1.ceil() as usize).min(sw).max(sx0 + 1);

            let mut r_sum = 0.0f64;
            let mut g_sum = 0.0f64;
            let mut b_sum = 0.0f64;
            let mut w_sum = 0.0f64;

            for sy in sy0..sy1 {
                let wy = (y1.min((sy + 1) as f64) - y0.max(sy as f64)).max(0.0);
                if wy <= 0.0 {
                    continue;
                }
                let row_off = sy * sw;
                for sx in sx0..sx1 {
                    let wx = (x1.min((sx + 1) as f64) - x0.max(sx as f64)).max(0.0);
                    let w = wx * wy;
                    if w <= 0.0 {
                        continue;
                    }
                    let idx = (row_off + sx) * 4;
                    let b = bgra[idx] as f64;
                    let g = bgra[idx + 1] as f64;
                    let r = bgra[idx + 2] as f64;
                    r_sum += r * w;
                    g_sum += g * w;
                    b_sum += b * w;
                    w_sum += w;
                }
            }

            let oidx = (dy * dw + dx) * 4;
            if w_sum > 0.0 {
                out[oidx] = (r_sum / w_sum).round().clamp(0.0, 255.0) as u8;
                out[oidx + 1] = (g_sum / w_sum).round().clamp(0.0, 255.0) as u8;
                out[oidx + 2] = (b_sum / w_sum).round().clamp(0.0, 255.0) as u8;
            }
            out[oidx + 3] = 255;
        }
    }

    out
}

/// Standard RFC 4648 base64 encoder with zero external dependencies.
pub fn encode_base64(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(((input.len() + 2) / 3) * 4);
    let mut i = 0;
    while i < input.len() {
        let b0 = input[i] as u32;
        let b1 = if i + 1 < input.len() { input[i + 1] as u32 } else { 0 };
        let b2 = if i + 2 < input.len() { input[i + 2] as u32 } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;

        out.push(TABLE[((triple >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3F) as usize] as char);
        if i + 1 < input.len() {
            out.push(TABLE[((triple >> 6) & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
        if i + 2 < input.len() {
            out.push(TABLE[(triple & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
        i += 3;
    }
    out
}

/// Strictly validates that an image proxy request targets only official Deadlock assets.
pub fn validate_deadlock_asset_url(url: &str) -> Result<String, String> {
    let trimmed = url.trim();
    if trimmed.is_empty() || trimmed.len() > 512 {
        return Err("Invalid asset URL length".to_string());
    }
    if trimmed.chars().any(|c| c.is_whitespace()) {
        return Err("Asset URL must not contain whitespace".to_string());
    }
    if trimmed.contains("..") {
        return Err("Asset URL must not contain path traversal".to_string());
    }
    if !trimmed.starts_with("https://assets.deadlock-api.com/") {
        return Err("Only https://assets.deadlock-api.com/ URLs are allowed".to_string());
    }
    Ok(trimmed.to_string())
}

/// Matches the game's executable name (`project8.exe` was used before the rename).
pub fn is_deadlock_exe_name(name: &str) -> bool {
    name.eq_ignore_ascii_case("deadlock.exe") || name.eq_ignore_ascii_case("project8.exe")
}

#[cfg(all(target_os = "windows", not(test_standalone)))]
mod win_impl {
    use super::*;
    use std::ffi::c_void;
    use std::io::Read;
    use std::ptr;
    use std::sync::{Mutex, MutexGuard};
    use std::time::Duration;

    type HWND = *mut c_void;
    type HMONITOR = *mut c_void;
    type HDC = *mut c_void;
    type HBITMAP = *mut c_void;
    type HGDIOBJ = *mut c_void;

    const MONITOR_DEFAULTTOPRIMARY: u32 = 1;
    const SRCCOPY: u32 = 0x00CC_0020;
    const BI_RGB: u32 = 0;
    const DIB_RGB_COLORS: u32 = 0;
    const SM_CXSCREEN: i32 = 0;
    const SM_CYSCREEN: i32 = 1;

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct RECT {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    #[repr(C)]
    struct MONITORINFO {
        cb_size: u32,
        rc_monitor: RECT,
        rc_work: RECT,
        dw_flags: u32,
    }

    #[repr(C)]
    struct BITMAPINFOHEADER {
        bi_size: u32,
        bi_width: i32,
        bi_height: i32,
        bi_planes: u16,
        bi_bit_count: u16,
        bi_compression: u32,
        bi_size_image: u32,
        bi_x_pels_per_meter: i32,
        bi_y_pels_per_meter: i32,
        bi_clr_used: u32,
        bi_clr_important: u32,
    }

    #[repr(C)]
    struct RGBQUAD {
        rgb_blue: u8,
        rgb_green: u8,
        rgb_red: u8,
        rgb_reserved: u8,
    }

    #[repr(C)]
    struct BITMAPINFO {
        bmi_header: BITMAPINFOHEADER,
        bmi_colors: [RGBQUAD; 1],
    }

    const TH32CS_SNAPPROCESS: u32 = 0x0000_0002;
    const INVALID_HANDLE_VALUE: isize = -1;

    #[repr(C)]
    struct PROCESSENTRY32W {
        dw_size: u32,
        cnt_usage: u32,
        th32_process_id: u32,
        th32_default_heap_id: usize,
        th32_module_id: u32,
        cnt_threads: u32,
        th32_parent_process_id: u32,
        pc_pri_class_base: i32,
        dw_flags: u32,
        sz_exe_file: [u16; 260],
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn CreateToolhelp32Snapshot(dw_flags: u32, th32_process_id: u32) -> *mut c_void;
        fn Process32FirstW(h_snapshot: *mut c_void, lppe: *mut PROCESSENTRY32W) -> i32;
        fn Process32NextW(h_snapshot: *mut c_void, lppe: *mut PROCESSENTRY32W) -> i32;
        fn CloseHandle(h_object: *mut c_void) -> i32;
    }

    #[link(name = "user32")]
    extern "system" {
        fn GetForegroundWindow() -> HWND;
        fn SetForegroundWindow(hwnd: HWND) -> i32;
        fn GetWindowThreadProcessId(hwnd: HWND, lpdw_process_id: *mut u32) -> u32;
        fn MonitorFromWindow(hwnd: HWND, dw_flags: u32) -> HMONITOR;
        fn GetMonitorInfoW(h_monitor: HMONITOR, lpmi: *mut MONITORINFO) -> i32;
        fn GetDC(hwnd: HWND) -> HDC;
        fn ReleaseDC(hwnd: HWND, hdc: HDC) -> i32;
        fn GetSystemMetrics(n_index: i32) -> i32;
        fn SetWindowDisplayAffinity(hwnd: HWND, dw_affinity: u32) -> i32;
    }

    #[link(name = "dwmapi")]
    extern "system" {
        fn DwmFlush() -> i32;
    }

    const WDA_NONE: u32 = 0;
    const WDA_EXCLUDEFROMCAPTURE: u32 = 0x11;

    /// Keeps windows of this app out of screen captures until dropped. They stay visible on the
    /// monitor. This is held only for one capture, so recordings and streams still show them.
    /// Only one can exist at a time, so an ending capture never exposes the windows to another one.
    pub struct ExcludedFromCapture(Vec<isize>, #[allow(dead_code)] MutexGuard<'static, ()>);

    static EXCLUSION: Mutex<()> = Mutex::new(());

    impl ExcludedFromCapture {
        /// None when Windows cannot exclude one of them (before Windows 10 version 2004).
        pub fn new(windows: &[isize]) -> Option<Self> {
            let lock = EXCLUSION.lock().unwrap_or_else(|e| e.into_inner());
            let mut excluded = Self(Vec::new(), lock);
            for &hwnd in windows {
                if unsafe { SetWindowDisplayAffinity(hwnd as HWND, WDA_EXCLUDEFROMCAPTURE) } == 0 {
                    return None;
                }
                excluded.0.push(hwnd);
            }
            if !windows.is_empty() {
                unsafe { DwmFlush() };
            }
            Some(excluded)
        }
    }

    impl Drop for ExcludedFromCapture {
        fn drop(&mut self) {
            for &hwnd in &self.0 {
                unsafe { SetWindowDisplayAffinity(hwnd as HWND, WDA_NONE) };
            }
        }
    }

    pub fn active_hud_crop() -> CropRect {
        let (left, top, width, height) = active_monitor_rect();
        compute_hud_crop_rect(left, top, width, height)
    }

    #[link(name = "gdi32")]
    extern "system" {
        fn CreateCompatibleDC(hdc: HDC) -> HDC;
        fn CreateCompatibleBitmap(hdc: HDC, cx: i32, cy: i32) -> HBITMAP;
        fn SelectObject(hdc: HDC, h: HGDIOBJ) -> HGDIOBJ;
        fn BitBlt(
            hdc: HDC,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            hdc_src: HDC,
            x1: i32,
            y1: i32,
            rop: u32,
        ) -> i32;
        fn GetDIBits(
            hdc: HDC,
            hbm: HBITMAP,
            start: u32,
            c_lines: u32,
            lpv_bits: *mut c_void,
            lpbmi: *mut BITMAPINFO,
            usage: u32,
        ) -> i32;
        fn DeleteObject(ho: HGDIOBJ) -> i32;
        fn DeleteDC(hdc: HDC) -> i32;
    }

    pub fn foreground_window() -> isize {
        unsafe { GetForegroundWindow() as isize }
    }

    pub fn set_foreground_window(hwnd: isize) {
        unsafe {
            SetForegroundWindow(hwnd as HWND);
        }
    }

    /// Whether Deadlock owns the foreground window. Only the system's process name list is read;
    /// no handle to the game process is ever opened.
    pub fn is_deadlock_foreground() -> bool {
        // The process list is only read again when another process comes to the front
        static LAST_CHECK: Mutex<(u32, bool)> = Mutex::new((0, false));
        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.is_null() {
                return false;
            }
            let mut pid = 0u32;
            GetWindowThreadProcessId(hwnd, &mut pid);
            if pid == 0 {
                return false;
            }
            let mut last_check = LAST_CHECK.lock().unwrap_or_else(|e| e.into_inner());
            if last_check.0 == pid {
                return last_check.1;
            }
            let Some(found) = find_deadlock_process(Some(pid)) else {
                return false;
            };
            *last_check = (pid, found);
            found
        }
    }

    /// Whether Deadlock is open at all, in front or not. Reads the same process name list.
    pub fn is_deadlock_running() -> bool {
        find_deadlock_process(None).unwrap_or(false)
    }

    /// Looks for the game in the process name list, or checks just the process `only`.
    /// None when the list could not be read.
    fn find_deadlock_process(only: Option<u32>) -> Option<bool> {
        // SAFETY: the snapshot handle is checked before use and closed once; `entry` is a plain
        // struct with its size set, as the API requires.
        unsafe {
            let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
            if snapshot as isize == INVALID_HANDLE_VALUE {
                return None;
            }
            let mut entry: PROCESSENTRY32W = std::mem::zeroed();
            entry.dw_size = std::mem::size_of::<PROCESSENTRY32W>() as u32;
            let mut found = false;
            let mut has_entry = Process32FirstW(snapshot, &mut entry) != 0;
            while has_entry {
                if only.map_or(true, |pid| entry.th32_process_id == pid) {
                    let len = entry
                        .sz_exe_file
                        .iter()
                        .position(|&c| c == 0)
                        .unwrap_or(entry.sz_exe_file.len());
                    found = is_deadlock_exe_name(&String::from_utf16_lossy(&entry.sz_exe_file[..len]));
                    if found || only.is_some() {
                        break;
                    }
                }
                has_entry = Process32NextW(snapshot, &mut entry) != 0;
            }
            CloseHandle(snapshot);
            Some(found)
        }
    }

    fn active_monitor_rect() -> (i32, i32, u32, u32) {
        unsafe {
            let hwnd = GetForegroundWindow();
            let hmon = MonitorFromWindow(hwnd, MONITOR_DEFAULTTOPRIMARY);
            if !hmon.is_null() {
                let mut info = MONITORINFO {
                    cb_size: std::mem::size_of::<MONITORINFO>() as u32,
                    rc_monitor: RECT {
                        left: 0,
                        top: 0,
                        right: 0,
                        bottom: 0,
                    },
                    rc_work: RECT {
                        left: 0,
                        top: 0,
                        right: 0,
                        bottom: 0,
                    },
                    dw_flags: 0,
                };
                if GetMonitorInfoW(hmon, &mut info) != 0 {
                    let w = (info.rc_monitor.right - info.rc_monitor.left).max(0) as u32;
                    let h = (info.rc_monitor.bottom - info.rc_monitor.top).max(0) as u32;
                    if w >= 64 && h >= 16 {
                        return (info.rc_monitor.left, info.rc_monitor.top, w, h);
                    }
                }
            }
            let w = GetSystemMetrics(SM_CXSCREEN).max(64) as u32;
            let h = GetSystemMetrics(SM_CYSCREEN).max(16) as u32;
            (0, 0, w, h)
        }
    }

    /// Copies an area of the screen as top-down BGRA rows.
    fn capture_area(crop: &CropRect) -> Result<Vec<u8>, String> {
        let mut bgra = vec![0u8; (crop.width as usize) * (crop.height as usize) * 4];

        unsafe {
            let screen_dc = GetDC(ptr::null_mut());
            if screen_dc.is_null() {
                return Err("Failed to acquire screen device context".to_string());
            }

            let mem_dc = CreateCompatibleDC(screen_dc);
            if mem_dc.is_null() {
                ReleaseDC(ptr::null_mut(), screen_dc);
                return Err("Failed to create compatible device context".to_string());
            }

            let hbm = CreateCompatibleBitmap(screen_dc, crop.width as i32, crop.height as i32);
            if hbm.is_null() {
                DeleteDC(mem_dc);
                ReleaseDC(ptr::null_mut(), screen_dc);
                return Err("Failed to create capture bitmap".to_string());
            }

            let old_obj = SelectObject(mem_dc, hbm);
            let blt_ok = BitBlt(
                mem_dc,
                0,
                0,
                crop.width as i32,
                crop.height as i32,
                screen_dc,
                crop.x,
                crop.y,
                SRCCOPY,
            );

            let mut bmi = BITMAPINFO {
                bmi_header: BITMAPINFOHEADER {
                    bi_size: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                    bi_width: crop.width as i32,
                    // Negative height requests a top-down DIB (row 0 = top of screen).
                    bi_height: -(crop.height as i32),
                    bi_planes: 1,
                    bi_bit_count: 32,
                    bi_compression: BI_RGB,
                    bi_size_image: 0,
                    bi_x_pels_per_meter: 0,
                    bi_y_pels_per_meter: 0,
                    bi_clr_used: 0,
                    bi_clr_important: 0,
                },
                bmi_colors: [RGBQUAD {
                    rgb_blue: 0,
                    rgb_green: 0,
                    rgb_red: 0,
                    rgb_reserved: 0,
                }],
            };

            let dib_lines = if blt_ok != 0 {
                GetDIBits(
                    mem_dc,
                    hbm,
                    0,
                    crop.height,
                    bgra.as_mut_ptr() as *mut c_void,
                    &mut bmi,
                    DIB_RGB_COLORS,
                )
            } else {
                0
            };

            SelectObject(mem_dc, old_obj);
            DeleteObject(hbm);
            DeleteDC(mem_dc);
            ReleaseDC(ptr::null_mut(), screen_dc);

            if blt_ok == 0 {
                return Err("BitBlt screen capture failed (ensure Deadlock is in Borderless mode)".to_string());
            }
            if dib_lines == 0 {
                return Err("GetDIBits failed to read the captured area".to_string());
            }
        }
        Ok(bgra)
    }

    pub fn capture_hud_top_strip() -> Result<CapturedHudStrip, String> {
        let (mon_left, mon_top, mon_w, mon_h) = active_monitor_rect();
        let crop = compute_hud_crop_rect(mon_left, mon_top, mon_w, mon_h);
        let bgra = capture_area(&crop)?;
        let rgba = resample_bgra_to_canonical_rgba(
            &bgra,
            crop.width,
            crop.height,
            HUD_CANON_W,
            HUD_CANON_H,
        );

        Ok(CapturedHudStrip {
            width: HUD_CANON_W,
            height: HUD_CANON_H,
            monitor_width: mon_w,
            monitor_height: mon_h,
            rgba_base64: encode_base64(&rgba),
            covered_x: Vec::new(),
            crop,
        })
    }

    pub fn active_item_slots_crop() -> CropRect {
        let (left, top, width, height) = active_monitor_rect();
        compute_item_slots_rect(left, top, width, height)
    }

    pub fn capture_item_slots() -> Result<CapturedItemSlots, String> {
        let crop = active_item_slots_crop();
        let bgra = capture_area(&crop)?;
        let rgba = resample_bgra_to_canonical_rgba(
            &bgra,
            crop.width,
            crop.height,
            ITEM_SLOTS_W,
            ITEM_SLOTS_H,
        );
        Ok(CapturedItemSlots {
            width: ITEM_SLOTS_W,
            height: ITEM_SLOTS_H,
            rgba_base64: encode_base64(&rgba),
        })
    }

    pub fn fetch_deadlock_asset_data_url(url: &str) -> Result<String, String> {
        let valid_url = validate_deadlock_asset_url(url)?;
        let client = reqwest::blocking::Client::builder()
            .timeout(Duration::from_secs(8))
            .build()
            .map_err(|e| format!("Failed to build HTTP client: {e}"))?;

        let response = client
            .get(&valid_url)
            .send()
            .map_err(|e| format!("Asset download failed: {e}"))?;

        if !response.status().is_success() {
            return Err(format!("Asset HTTP error: {}", response.status()));
        }

        let content_type = response
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .to_ascii_lowercase();

        let mime = if content_type.contains("png") || valid_url.to_ascii_lowercase().ends_with(".png") {
            "image/png"
        } else if content_type.contains("jpeg")
            || content_type.contains("jpg")
            || valid_url.to_ascii_lowercase().ends_with(".jpg")
            || valid_url.to_ascii_lowercase().ends_with(".jpeg")
        {
            "image/jpeg"
        } else {
            "image/webp"
        };

        const MAX_BYTES: usize = 2 * 1024 * 1024;
        let mut bytes: Vec<u8> = Vec::new();
        let mut limited = response.take((MAX_BYTES + 1) as u64);
        limited
            .read_to_end(&mut bytes)
            .map_err(|e| format!("Failed reading asset bytes: {e}"))?;
        if bytes.len() > MAX_BYTES {
            return Err("Asset exceeds 2 MB limit".to_string());
        }

        Ok(format!("data:{mime};base64,{}", encode_base64(&bytes)))
    }
}

#[cfg(all(target_os = "windows", not(test_standalone)))]
pub use win_impl::{
    active_hud_crop, active_item_slots_crop, capture_hud_top_strip, capture_item_slots,
    fetch_deadlock_asset_data_url, foreground_window, is_deadlock_foreground,
    is_deadlock_running,    set_foreground_window, ExcludedFromCapture,
};

#[cfg(all(not(target_os = "windows"), not(test_standalone)))]
pub fn capture_hud_top_strip() -> Result<CapturedHudStrip, String> {
    Err("Screen capture is only supported on Windows".to_string())
}

#[cfg(all(not(target_os = "windows"), not(test_standalone)))]
pub struct ExcludedFromCapture;

#[cfg(all(not(target_os = "windows"), not(test_standalone)))]
impl ExcludedFromCapture {
    pub fn new(_windows: &[isize]) -> Option<Self> {
        Some(Self)
    }
}

#[cfg(all(not(target_os = "windows"), not(test_standalone)))]
pub fn active_hud_crop() -> CropRect {
    compute_hud_crop_rect(0, 0, 1920, 1080)
}

#[cfg(all(not(target_os = "windows"), not(test_standalone)))]
pub fn active_item_slots_crop() -> CropRect {
    compute_item_slots_rect(0, 0, 1920, 1080)
}

#[cfg(all(not(target_os = "windows"), not(test_standalone)))]
pub fn capture_item_slots() -> Result<CapturedItemSlots, String> {
    Err("Screen capture is only supported on Windows".to_string())
}

#[cfg(all(not(target_os = "windows"), not(test_standalone)))]
pub fn is_deadlock_foreground() -> bool {
    false
}

#[cfg(all(not(target_os = "windows"), not(test_standalone)))]
pub fn is_deadlock_running() -> bool {
    false
}

#[cfg(all(not(target_os = "windows"), not(test_standalone)))]
pub fn fetch_deadlock_asset_data_url(url: &str) -> Result<String, String> {
    let _ = validate_deadlock_asset_url(url)?;
    Err("Asset proxy is only supported on Windows desktop".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn computes_crop_rect_across_aspect_ratios_and_monitors() {
        let r1080 = compute_hud_crop_rect(0, 0, 1920, 1080);
        assert_eq!(r1080, CropRect { x: 269, y: 0, width: 1382, height: 562 });

        let r1440 = compute_hud_crop_rect(0, 0, 2560, 1440);
        assert_eq!(r1440, CropRect { x: 358, y: 0, width: 1843, height: 749 });

        // Ultrawide 21:9 remains centered on HUD scale = 1440
        let r_ultra = compute_hud_crop_rect(0, 0, 3440, 1440);
        assert_eq!(r_ultra.width, 1843);
        assert_eq!(r_ultra.height, 749);
        assert_eq!(r_ultra.x, (3440 - 1843) / 2);
        assert_eq!(r_ultra.y, 0);

        // 16:10 uses 1920 * 9 / 16 = 1080 as HUD scale
        let r1610 = compute_hud_crop_rect(0, 0, 1920, 1200);
        assert_eq!(r1610, CropRect { x: 269, y: 0, width: 1382, height: 562 });

        // Secondary monitor with negative left offset
        let r_sec = compute_hud_crop_rect(-1920, 100, 1920, 1080);
        assert_eq!(r_sec, CropRect { x: -1920 + 269, y: 100, width: 1382, height: 562 });
    }

    #[test]
    fn places_item_slots_at_the_bottom_left() {
        assert_eq!(
            compute_item_slots_rect(0, 0, 1920, 1080),
            CropRect { x: 16, y: 896, width: 384, height: 176 }
        );
        assert_eq!(
            compute_item_slots_rect(-2560, 100, 2560, 1440),
            CropRect { x: -2560 + 21, y: 100 + 1440 - 245, width: 512, height: 235 }
        );
    }

    #[test]
    fn resamples_bgra_swapping_channels_to_rgba() {
        // 2x2 BGRA image: top-left pure red (B=0,G=0,R=255), top-right pure green,
        // bottom-left pure blue, bottom-right white
        let bgra: Vec<u8> = vec![
            0, 0, 255, 255,   0, 255, 0, 255,
            255, 0, 0, 255,   255, 255, 255, 255,
        ];
        let rgba = resample_bgra_to_canonical_rgba(&bgra, 2, 2, 2, 2);
        assert_eq!(&rgba[0..4], &[255, 0, 0, 255]);
        assert_eq!(&rgba[4..8], &[0, 255, 0, 255]);
        assert_eq!(&rgba[8..12], &[0, 0, 255, 255]);
        assert_eq!(&rgba[12..16], &[255, 255, 255, 255]);

        let down = resample_bgra_to_canonical_rgba(&bgra, 2, 2, 1, 1);
        assert_eq!(down, vec![128, 128, 128, 255]);
    }

    #[test]
    fn maps_overlay_position_to_covered_columns() {
        let crop = compute_hud_crop_rect(0, 0, 1920, 1080);
        // Default spot: only reaches the first ally column
        assert_eq!(covered_canonical_x(&crop, 24, 48, 392, 640), Some((0, 69)));
        // Right edge of the screen: hides the last enemy columns
        assert_eq!(covered_canonical_x(&crop, 1500, 48, 392, 640), Some((570, 640)));
        // Below the strip or beside it
        assert_eq!(covered_canonical_x(&crop, 24, 600, 392, 400), None);
        assert_eq!(covered_canonical_x(&crop, 1660, 0, 200, 640), None);
    }

    #[test]
    fn default_window_spots_leave_the_scoreboard_free() {
        let crop = compute_hud_crop_rect(0, 0, 1920, 1080);
        let reaches = |x, y, w, h| {
            covered_canonical_x(&crop, x, y, w, h).is_some_and(reaches_scoreboard)
        };
        assert!(!reaches(24, 497, 236, 180));
        assert!(!reaches(1592, 130, 316, 480));
        assert!(reaches(24, 48, 392, 640));
        assert!(reaches(1500, 130, 392, 480));
    }

    #[test]
    fn recognizes_only_the_game_executable() {
        assert!(is_deadlock_exe_name("deadlock.exe"));
        assert!(is_deadlock_exe_name("Project8.EXE"));
        assert!(!is_deadlock_exe_name("deadlock-analyzer-desktop.exe"));
        assert!(!is_deadlock_exe_name("chrome.exe"));
    }

    #[test]
    fn encodes_base64_rfc4648() {
        assert_eq!(encode_base64(b""), "");
        assert_eq!(encode_base64(b"f"), "Zg==");
        assert_eq!(encode_base64(b"fo"), "Zm8=");
        assert_eq!(encode_base64(b"foo"), "Zm9v");
        assert_eq!(encode_base64(b"foobar"), "Zm9vYmFy");
    }

    #[test]
    fn validates_deadlock_asset_urls_strictly() {
        assert!(validate_deadlock_asset_url("https://assets.deadlock-api.com/images/heroes/inferno_card.webp").is_ok());
        assert!(validate_deadlock_asset_url("http://assets.deadlock-api.com/a.webp").is_err());
        assert!(validate_deadlock_asset_url("https://evil.example.com/a.webp").is_err());
        assert!(validate_deadlock_asset_url("https://assets.deadlock-api.com/../secret").is_err());
        assert!(validate_deadlock_asset_url("https://assets.deadlock-api.com/a b.webp").is_err());
    }
}
