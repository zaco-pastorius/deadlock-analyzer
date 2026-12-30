#[cfg(not(test_standalone))]
use serde::Serialize;

pub const DEFAULT_TOGGLE_SHORTCUT: &str = "Alt+Shift+O";
pub const DEFAULT_LOCK_SHORTCUT: &str = "Alt+Shift+L";
pub const DEFAULT_SCAN_SHORTCUT: &str = "F8";

#[derive(Debug, Clone, PartialEq, Eq)]
#[cfg_attr(not(test_standalone), derive(Serialize))]
#[cfg_attr(not(test_standalone), serde(rename_all = "camelCase"))]
pub struct OverlayStatePayload {
    /// The large panel: lineup, matchups, stats and settings.
    pub visible: bool,
    /// The small window that only lists the next counter items.
    pub counter_visible: bool,
    /// Whether the panel comes up together with the counter window. Closing the
    /// panel lasts until the next match starts.
    pub panel_open: bool,
    pub click_through: bool,
    pub toggle_shortcut: String,
    pub lock_shortcut: String,
    pub scan_shortcut: String,
    pub shortcuts_error: Option<String>,
}

impl Default for OverlayStatePayload {
    fn default() -> Self {
        Self {
            visible: false,
            counter_visible: false,
            panel_open: true,
            click_through: false,
            toggle_shortcut: DEFAULT_TOGGLE_SHORTCUT.to_string(),
            lock_shortcut: DEFAULT_LOCK_SHORTCUT.to_string(),
            scan_shortcut: DEFAULT_SCAN_SHORTCUT.to_string(),
            shortcuts_error: None,
        }
    }
}

/// Default spot of the counter window in physical pixels. On a 1920x1080 screen this is the empty
/// band on the left between the kill feed (ends near y 360) and the souls counter (from y 780).
pub fn default_counter_position(monitor_pos: (i32, i32), monitor_size: (u32, u32)) -> (i32, i32) {
    (
        monitor_pos.0 + (monitor_size.0 as f64 * 0.0125).round() as i32,
        monitor_pos.1 + (monitor_size.1 as f64 * 0.46).round() as i32,
    )
}

/// Default spot of the panel: against the right edge, above the minimap (from y 645 on 1920x1080).
/// At its default width it also stays clear of the TAB scoreboard columns.
pub fn default_panel_position(
    monitor_pos: (i32, i32),
    monitor_size: (u32, u32),
    panel_width: u32,
) -> (i32, i32) {
    let margin = (monitor_size.0 as f64 * 0.00625).round() as i32;
    (
        monitor_pos.0 + (monitor_size.0 as i32 - panel_width as i32 - margin).max(0),
        monitor_pos.1 + (monitor_size.1 as f64 * 0.12).round() as i32,
    )
}

/// Whether a window placed here still has enough of its title bar on this monitor to be dragged.
pub fn is_reachable_on_monitor(
    window_pos: (i32, i32),
    monitor_pos: (i32, i32),
    monitor_size: (u32, u32),
) -> bool {
    let (dx, dy) = (window_pos.0 - monitor_pos.0, window_pos.1 - monitor_pos.1);
    dx >= -120 && dx <= monitor_size.0 as i32 - 60 && dy >= 0 && dy <= monitor_size.1 as i32 - 30
}

fn canonical_modifier(token: &str) -> Option<(usize, &'static str)> {
    match token.to_ascii_lowercase().as_str() {
        "ctrl" | "control" => Some((0, "Control")),
        "alt" | "option" => Some((1, "Alt")),
        "shift" => Some((2, "Shift")),
        "super" | "win" | "meta" | "cmd" | "command" => Some((3, "Super")),
        "cmdorctrl" | "commandorcontrol" => Some((4, "CommandOrControl")),
        _ => None,
    }
}

fn canonical_key(token: &str) -> Option<String> {
    let trimmed = token.trim();
    if trimmed.is_empty() {
        return None;
    }
    let lower = trimmed.to_ascii_lowercase();

    // Single ASCII letter A-Z
    if lower.len() == 1 {
        let ch = lower.chars().next()?;
        if ch.is_ascii_alphabetic() {
            return Some(ch.to_ascii_uppercase().to_string());
        }
        if ch.is_ascii_digit() {
            return Some(ch.to_string());
        }
    }

    // Function keys F1-F24
    if let Some(rest) = lower.strip_prefix('f') {
        if let Ok(num) = rest.parse::<u8>() {
            if (1..=24).contains(&num) {
                return Some(format!("F{num}"));
            }
        }
    }

    // Numpad0-Numpad9
    if let Some(rest) = lower.strip_prefix("numpad") {
        if rest.len() == 1 && rest.chars().all(|c| c.is_ascii_digit()) {
            return Some(format!("Numpad{rest}"));
        }
    }

    // Optional KeyX / DigitX compatibility
    if let Some(rest) = lower.strip_prefix("key") {
        if rest.len() == 1 && rest.chars().all(|c| c.is_ascii_alphabetic()) {
            return Some(rest.to_ascii_uppercase());
        }
    }
    if let Some(rest) = lower.strip_prefix("digit") {
        if rest.len() == 1 && rest.chars().all(|c| c.is_ascii_digit()) {
            return Some(rest.to_string());
        }
    }

    let mapped = match lower.as_str() {
        "space" => "Space",
        "tab" => "Tab",
        "escape" | "esc" => "Escape",
        "insert" | "ins" => "Insert",
        "delete" | "del" => "Delete",
        "home" => "Home",
        "end" => "End",
        "pageup" | "pgup" => "PageUp",
        "pagedown" | "pgdn" => "PageDown",
        "up" | "arrowup" => "Up",
        "down" | "arrowdown" => "Down",
        "left" | "arrowleft" => "Left",
        "right" | "arrowright" => "Right",
        "minus" => "Minus",
        "equal" => "Equal",
        "bracketleft" => "BracketLeft",
        "bracketright" => "BracketRight",
        "backslash" => "Backslash",
        "semicolon" => "Semicolon",
        "quote" => "Quote",
        "comma" => "Comma",
        "period" => "Period",
        "slash" => "Slash",
        "backquote" => "Backquote",
        _ => return None,
    };

    Some(mapped.to_string())
}

/// Validates and canonicalizes a global shortcut string (empty string = disabled).
pub fn normalize_shortcut(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }

    let mut modifiers: [Option<&'static str>; 5] = [None; 5];
    let mut main_key: Option<String> = None;

    for part in trimmed.split('+') {
        let token = part.trim();
        if token.is_empty() {
            return Err(format!("Invalid shortcut syntax: '{trimmed}'"));
        }

        if let Some((idx, canon)) = canonical_modifier(token) {
            if modifiers[idx].is_some() {
                return Err(format!("Duplicate modifier '{canon}' in shortcut '{trimmed}'"));
            }
            modifiers[idx] = Some(canon);
            continue;
        }

        let key = canonical_key(token)
            .ok_or_else(|| format!("Unsupported key '{token}' in shortcut '{trimmed}'"))?;
        if main_key.is_some() {
            return Err(format!("Shortcut '{trimmed}' must contain only one main key"));
        }
        main_key = Some(key);
    }

    let key = main_key
        .ok_or_else(|| format!("Shortcut '{trimmed}' must include a non-modifier key"))?;

    let mut parts: Vec<String> = Vec::new();
    for m in modifiers.iter().flatten() {
        parts.push((*m).to_string());
    }
    parts.push(key);

    Ok(parts.join("+"))
}

/// Validates both overlay shortcuts and ensures they do not collide with each other.
#[allow(dead_code)]
pub fn validate_shortcut_pair(toggle_raw: &str, lock_raw: &str) -> Result<(String, String), String> {
    let toggle = normalize_shortcut(toggle_raw)?;
    let lock = normalize_shortcut(lock_raw)?;

    if !toggle.is_empty() && !lock.is_empty() && toggle.eq_ignore_ascii_case(&lock) {
        return Err("Toggle and lock shortcuts must be different".to_string());
    }

    Ok((toggle, lock))
}

/// Validates toggle, lock, and scan shortcuts and ensures no two non-empty shortcuts collide.
pub fn validate_shortcut_triplet(
    toggle_raw: &str,
    lock_raw: &str,
    scan_raw: &str,
) -> Result<(String, String, String), String> {
    let toggle = normalize_shortcut(toggle_raw)?;
    let lock = normalize_shortcut(lock_raw)?;
    let scan = normalize_shortcut(scan_raw)?;

    if !toggle.is_empty() && !lock.is_empty() && toggle.eq_ignore_ascii_case(&lock) {
        return Err("Toggle and lock shortcuts must be different".to_string());
    }
    if !toggle.is_empty() && !scan.is_empty() && toggle.eq_ignore_ascii_case(&scan) {
        return Err("Toggle and scan shortcuts must be different".to_string());
    }
    if !lock.is_empty() && !scan.is_empty() && lock.eq_ignore_ascii_case(&scan) {
        return Err("Lock and scan shortcuts must be different".to_string());
    }

    Ok((toggle, lock, scan))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_modifiers_and_keys() {
        assert_eq!(normalize_shortcut("shift+ctrl+o").unwrap(), "Control+Shift+O");
        assert_eq!(normalize_shortcut("option+shift+KeyL").unwrap(), "Alt+Shift+L");
        assert_eq!(normalize_shortcut("  F7  ").unwrap(), "F7");
        assert_eq!(normalize_shortcut("cmdorctrl+numpad1").unwrap(), "CommandOrControl+Numpad1");
    }

    #[test]
    fn places_counter_window_in_the_free_band() {
        assert_eq!(default_counter_position((0, 0), (1920, 1080)), (24, 497));
        assert_eq!(default_counter_position((1920, 0), (2560, 1440)), (1952, 662));
    }

    #[test]
    fn places_panel_beside_the_scoreboard() {
        assert_eq!(default_panel_position((0, 0), (1920, 1080), 316), (1592, 130));
        assert_eq!(default_panel_position((-1920, 0), (1920, 1080), 316), (-328, 130));
        assert_eq!(default_panel_position((0, 0), (800, 600), 900), (0, 72));
    }

    #[test]
    fn rejects_saved_spots_outside_the_monitor() {
        let on = |x, y| is_reachable_on_monitor((x, y), (0, 0), (1920, 1080));
        assert!(on(24, 497));
        assert!(on(-40, 0));
        assert!(!on(-200, 497));
        assert!(!on(1900, 497));
        assert!(!on(24, 1070));
        assert!(!on(24, -10));
    }

    #[test]
    fn allows_empty_to_disable_shortcut() {
        assert_eq!(normalize_shortcut("").unwrap(), "");
        assert_eq!(normalize_shortcut("   ").unwrap(), "");
    }

    #[test]
    fn rejects_invalid_shortcuts() {
        assert!(normalize_shortcut("Ctrl+Shift").is_err());
        assert!(normalize_shortcut("Ctrl+Ctrl+O").is_err());
        assert!(normalize_shortcut("Ctrl+O+P").is_err());
        assert!(normalize_shortcut("Alt++O").is_err());
        assert!(normalize_shortcut("Ctrl+UnsupportedKey").is_err());
    }

    #[test]
    fn validates_shortcut_pair_collision() {
        let (t, l) = validate_shortcut_pair("alt+shift+o", "alt+shift+l").unwrap();
        assert_eq!(t, "Alt+Shift+O");
        assert_eq!(l, "Alt+Shift+L");
        assert!(validate_shortcut_pair("Alt+Shift+O", "shift+alt+o").is_err());
        assert_eq!(validate_shortcut_pair("", "").unwrap(), (String::new(), String::new()));
    }

    #[test]
    fn validates_shortcut_triplet_collision() {
        let (t, l, s) =
            validate_shortcut_triplet("alt+shift+o", "alt+shift+l", "f8").unwrap();
        assert_eq!((t.as_str(), l.as_str(), s.as_str()), ("Alt+Shift+O", "Alt+Shift+L", "F8"));
        assert!(validate_shortcut_triplet("Alt+Shift+O", "Alt+Shift+L", "shift+alt+o").is_err());
        assert!(validate_shortcut_triplet("Alt+Shift+O", "F8", "f8").is_err());
        assert_eq!(
            validate_shortcut_triplet("", "", "").unwrap(),
            (String::new(), String::new(), String::new())
        );
    }
}
