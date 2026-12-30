#[cfg(not(test_standalone))]
use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

const STEAM_ID64_BASE: u64 = 76_561_197_960_265_728;

#[derive(Debug, Clone, PartialEq, Eq)]
#[cfg_attr(not(test_standalone), derive(Serialize))]
#[cfg_attr(not(test_standalone), serde(rename_all = "camelCase"))]
pub struct DetectedSteamAccount {
    pub account_id: String,
    pub steam_id64: String,
    pub persona_name: String,
    pub account_name: String,
    pub most_recent: bool,
    pub timestamp: u64,
}

/// Converts a 64-bit SteamID to the 32-bit Steam Account ID used by Deadlock API.
pub fn steam64_to_account_id(steam64: u64) -> Option<String> {
    if steam64 <= STEAM_ID64_BASE {
        return None;
    }
    let acc = steam64 - STEAM_ID64_BASE;
    if acc == 0 || acc > u32::MAX as u64 {
        return None;
    }
    Some(acc.to_string())
}

#[derive(Debug, Clone)]
enum VdfToken {
    Str(String),
    LBrace,
    RBrace,
}

fn tokenize_vdf(input: &str) -> Vec<VdfToken> {
    let mut tokens = Vec::new();
    let mut chars = input.chars().peekable();

    while let Some(c) = chars.next() {
        match c {
            '{' => tokens.push(VdfToken::LBrace),
            '}' => tokens.push(VdfToken::RBrace),
            '/' if chars.peek() == Some(&'/') => {
                // Single-line comment
                while let Some(nc) = chars.next() {
                    if nc == '\n' {
                        break;
                    }
                }
            }
            '"' => {
                let mut s = String::new();
                while let Some(nc) = chars.next() {
                    if nc == '\\' {
                        if let Some(esc) = chars.next() {
                            match esc {
                                'n' => s.push('\n'),
                                't' => s.push('\t'),
                                'r' => s.push('\r'),
                                '\\' => s.push('\\'),
                                '"' => s.push('"'),
                                other => s.push(other),
                            }
                        }
                    } else if nc == '"' {
                        break;
                    } else {
                        s.push(nc);
                    }
                }
                tokens.push(VdfToken::Str(s));
            }
            ws if ws.is_whitespace() => {}
            other => {
                // Unquoted token fallback
                let mut s = String::new();
                s.push(other);
                while let Some(&nc) = chars.peek() {
                    if nc.is_whitespace() || nc == '{' || nc == '}' || nc == '"' {
                        break;
                    }
                    s.push(chars.next().unwrap());
                }
                tokens.push(VdfToken::Str(s));
            }
        }
    }

    tokens
}

/// Parses Valve's `config/loginusers.vdf` contents into detected Steam accounts.
/// Sorted by `most_recent` desc, then `timestamp` desc, then `account_id` asc.
pub fn parse_loginusers_vdf(content: &str) -> Vec<DetectedSteamAccount> {
    let tokens = tokenize_vdf(content);
    let mut accounts = Vec::new();
    let mut depth: usize = 0;
    let mut in_users = false;
    let mut users_depth: usize = 0;
    let mut current_steam64: Option<String> = None;
    let mut current_account_depth: usize = 0;
    let mut current_account_name = String::new();
    let mut current_persona_name = String::new();
    let mut current_most_recent = false;
    let mut current_timestamp: u64 = 0;
    let mut pending_key: Option<String> = None;

    for token in tokens {
        match token {
            VdfToken::Str(s) => {
                if let Some(key) = pending_key.take() {
                    if current_steam64.is_some() && depth == current_account_depth {
                        match key.to_ascii_lowercase().as_str() {
                            "accountname" => current_account_name = s,
                            "personaname" => current_persona_name = s,
                            "mostrecent" => {
                                current_most_recent = s == "1" || s.eq_ignore_ascii_case("true");
                            }
                            "timestamp" => {
                                current_timestamp = s.trim().parse::<u64>().unwrap_or(0);
                            }
                            _ => {}
                        }
                    }
                } else {
                    pending_key = Some(s);
                }
            }
            VdfToken::LBrace => {
                let section_key = pending_key.take();
                depth += 1;
                if !in_users {
                    if let Some(k) = section_key {
                        if k.eq_ignore_ascii_case("users") {
                            in_users = true;
                            users_depth = depth;
                        }
                    }
                } else if depth == users_depth + 1 {
                    if let Some(k) = section_key {
                        if k.parse::<u64>()
                            .ok()
                            .and_then(steam64_to_account_id)
                            .is_some()
                        {
                            current_steam64 = Some(k);
                            current_account_depth = depth;
                            current_account_name.clear();
                            current_persona_name.clear();
                            current_most_recent = false;
                            current_timestamp = 0;
                        }
                    }
                }
            }
            VdfToken::RBrace => {
                pending_key = None;
                if current_steam64.is_some() && depth == current_account_depth {
                    if let Some(steam64_str) = current_steam64.take() {
                        if let Ok(steam64_num) = steam64_str.parse::<u64>() {
                            if let Some(account_id) = steam64_to_account_id(steam64_num) {
                                let persona = if !current_persona_name.trim().is_empty() {
                                    current_persona_name.trim().to_string()
                                } else {
                                    current_account_name.trim().to_string()
                                };
                                accounts.push(DetectedSteamAccount {
                                    account_id,
                                    steam_id64: steam64_str,
                                    persona_name: persona,
                                    account_name: current_account_name.trim().to_string(),
                                    most_recent: current_most_recent,
                                    timestamp: current_timestamp,
                                });
                            }
                        }
                    }
                } else if in_users && depth == users_depth {
                    in_users = false;
                }
                depth = depth.saturating_sub(1);
            }
        }
    }

    accounts.sort_by(|a, b| {
        b.most_recent
            .cmp(&a.most_recent)
            .then_with(|| b.timestamp.cmp(&a.timestamp))
            .then_with(|| a.account_id.cmp(&b.account_id))
    });

    accounts
}

#[cfg(target_os = "windows")]
fn query_windows_registry_steam_path(key: &str, value_name: &str) -> Option<PathBuf> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let output = Command::new("reg")
        .args(["query", key, "/v", value_name])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let stdout = String::from_utf8_lossy(&output.stdout);
    for line in stdout.lines() {
        let trimmed = line.trim();
        if trimmed.to_ascii_lowercase().starts_with(&value_name.to_ascii_lowercase()) {
            // Typical format: "SteamPath    REG_SZ    c:/program files (x86)/steam"
            let parts: Vec<&str> = trimmed.split("REG_SZ").collect();
            if parts.len() >= 2 {
                let raw = parts[1].trim().replace('/', "\\");
                if !raw.is_empty() {
                    return Some(PathBuf::from(raw));
                }
            }
        }
    }
    None
}

/// Folders where Steam may be installed on this machine.
fn candidate_steam_roots() -> Vec<PathBuf> {
    let mut candidate_roots: Vec<PathBuf> = Vec::new();

    #[cfg(target_os = "windows")]
    {
        if let Some(p) = query_windows_registry_steam_path(r"HKCU\Software\Valve\Steam", "SteamPath")
        {
            candidate_roots.push(p);
        }
        if let Some(p) = query_windows_registry_steam_path(
            r"HKLM\SOFTWARE\WOW6432Node\Valve\Steam",
            "InstallPath",
        ) {
            candidate_roots.push(p);
        }
        for fallback in [
            r"C:\Program Files (x86)\Steam",
            r"C:\Program Files\Steam",
            r"D:\Steam",
            r"E:\Steam",
            r"D:\Program Files (x86)\Steam",
        ] {
            candidate_roots.push(PathBuf::from(fallback));
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        if let Some(home) = std::env::var_os("HOME").map(PathBuf::from) {
            candidate_roots.push(home.join(".steam/steam"));
            candidate_roots.push(home.join(".local/share/Steam"));
            candidate_roots.push(home.join("Library/Application Support/Steam"));
        }
    }

    candidate_roots
}

/// Locates existing `config/loginusers.vdf` files on the local machine.
pub fn find_steam_loginusers_paths() -> Vec<PathBuf> {
    let mut seen = HashSet::new();
    let mut existing = Vec::new();
    for root in candidate_steam_roots() {
        let vdf = root.join("config").join("loginusers.vdf");
        let norm = vdf.to_string_lossy().to_ascii_lowercase();
        if seen.insert(norm) && vdf.is_file() {
            existing.push(vdf);
        }
    }
    existing
}

/// Detects local Steam accounts by reading Steam's `config/loginusers.vdf`.
/// Never touches game memory or processes.
pub fn detect_steam_accounts() -> Vec<DetectedSteamAccount> {
    let mut seen_ids = HashSet::new();
    let mut results = Vec::new();

    for path in find_steam_loginusers_paths() {
        if let Ok(content) = fs::read_to_string(&path) {
            for acct in parse_loginusers_vdf(&content) {
                if seen_ids.insert(acct.account_id.clone()) {
                    results.push(acct);
                }
            }
        }
    }

    results.sort_by(|a, b| {
        b.most_recent
            .cmp(&a.most_recent)
            .then_with(|| b.timestamp.cmp(&a.timestamp))
            .then_with(|| a.account_id.cmp(&b.account_id))
    });

    results
}

/// What Deadlock API needs to fetch a match file from Valve. Holds nothing about the player.
#[derive(Debug, Clone, PartialEq, Eq)]
#[cfg_attr(not(test_standalone), derive(Serialize))]
#[cfg_attr(not(test_standalone), serde(rename_all = "camelCase"))]
pub struct MatchSalt {
    pub match_id: u64,
    pub cluster_id: u32,
    pub metadata_salt: u32,
}

const REPLAY_HOST_SUFFIX: &[u8] = b".valve.net";
const REPLAY_PATH_PREFIX: &str = "/1422450/";
/// The address sits at the start of a cached file.
const CACHE_HEADER_BYTES: u64 = 512;
const CACHE_MAX_DEPTH: usize = 3;

/// Reads the match number and key out of a cached match file's own address, such as
/// `http://replay404.valve.net/1422450/37959196_937530290.meta.bz2`.
pub fn parse_match_salt(header: &[u8]) -> Option<MatchSalt> {
    let suffix_at = header
        .windows(REPLAY_HOST_SUFFIX.len())
        .position(|w| w == REPLAY_HOST_SUFFIX)?;
    let host_start = header[..suffix_at]
        .iter()
        .rposition(|b| !b.is_ascii_alphanumeric())
        .map_or(0, |i| i + 1);
    let cluster_id = std::str::from_utf8(&header[host_start..suffix_at])
        .ok()?
        .strip_prefix("replay")?
        .parse()
        .ok()?;

    let after_host = &header[suffix_at + REPLAY_HOST_SUFFIX.len()..];
    let path = &after_host[after_host.iter().position(|&b| b == b'/')?..];
    let end = path
        .iter()
        .position(|b| !(b.is_ascii_alphanumeric() || b"/._".contains(b)))
        .unwrap_or(path.len());
    let name = std::str::from_utf8(&path[..end])
        .ok()?
        .strip_prefix(REPLAY_PATH_PREFIX)?
        .strip_suffix(".meta.bz2")?;
    let (match_id, metadata_salt) = name.split_once('_')?;
    Some(MatchSalt {
        match_id: match_id.parse().ok()?,
        cluster_id,
        metadata_salt: metadata_salt.parse().ok()?,
    })
}

fn collect_match_salts(dir: &Path, depth: usize, since: SystemTime, found: &mut Vec<MatchSalt>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let Ok(meta) = entry.metadata() else {
            continue;
        };
        if meta.is_dir() {
            if depth > 1 {
                collect_match_salts(&entry.path(), depth - 1, since, found);
            }
        } else if meta.is_file() && meta.modified().map_or(true, |t| t >= since) {
            let mut header = Vec::new();
            let read = fs::File::open(entry.path())
                .and_then(|f| f.take(CACHE_HEADER_BYTES).read_to_end(&mut header));
            if read.is_ok() {
                found.extend(parse_match_salt(&header));
            }
        }
    }
}

/// Matches opened in the game lately, read from the files Steam keeps in `appcache/httpcache`.
/// Never touches game memory or processes.
pub fn find_opened_match_salts(max_age_days: u32) -> Vec<MatchSalt> {
    let max_age = Duration::from_secs(u64::from(max_age_days) * 86_400);
    let since = SystemTime::now()
        .checked_sub(max_age)
        .unwrap_or(SystemTime::UNIX_EPOCH);
    let mut found = Vec::new();
    for root in candidate_steam_roots() {
        let cache = root.join("appcache").join("httpcache");
        collect_match_salts(&cache, CACHE_MAX_DEPTH, since, &mut found);
    }
    let mut seen = HashSet::new();
    found.retain(|salt| seen.insert(salt.match_id));
    found
}

#[cfg(test)]
mod tests {
    use super::*;

    const META_URL: &[u8] = b"\0\x01http://replay404.valve.net/1422450/37959196_937530290.meta.bz2\0junk";

    fn expected_salt() -> MatchSalt {
        MatchSalt {
            match_id: 37_959_196,
            cluster_id: 404,
            metadata_salt: 937_530_290,
        }
    }

    #[test]
    fn reads_match_salt_from_cached_address() {
        assert_eq!(parse_match_salt(META_URL), Some(expected_salt()));
        assert_eq!(
            parse_match_salt(b"replay404.valve.net\0\0/1422450/37959196_937530290.meta.bz2"),
            Some(expected_salt())
        );
    }

    #[test]
    fn ignores_other_cached_files() {
        for header in [
            &b"http://replay404.valve.net/1422450/37959196_937530290.dem.bz2"[..],
            b"http://replay404.valve.net/570/37959196_937530290.meta.bz2",
            b"http://cdn.valve.net/1422450/37959196_937530290.meta.bz2",
            b"http://replay404.valve.net",
            b"\xff\x00",
            b"",
        ] {
            assert_eq!(parse_match_salt(header), None);
        }
    }

    #[test]
    fn collects_salts_from_nested_folders_and_skips_old_files() {
        let dir = std::env::temp_dir().join(format!("dlaz-httpcache-{}", std::process::id()));
        fs::create_dir_all(dir.join("ab")).unwrap();
        fs::write(dir.join("ab").join("entry"), META_URL).unwrap();
        fs::write(dir.join("other"), b"unrelated").unwrap();

        let mut found = Vec::new();
        collect_match_salts(&dir, CACHE_MAX_DEPTH, SystemTime::UNIX_EPOCH, &mut found);
        let mut newer_only = Vec::new();
        let future = SystemTime::now() + Duration::from_secs(3600);
        collect_match_salts(&dir, CACHE_MAX_DEPTH, future, &mut newer_only);
        fs::remove_dir_all(&dir).unwrap();

        assert_eq!(found, vec![expected_salt()]);
        assert!(newer_only.is_empty());
    }

    #[test]
    fn converts_steam64_to_account_id() {
        // 76561198119975923 - 76561197960265728 = 159710195
        assert_eq!(
            steam64_to_account_id(76561198119975923),
            Some("159710195".to_string())
        );
        assert_eq!(steam64_to_account_id(76561197960265728), None);
        assert_eq!(steam64_to_account_id(12345), None);
    }

    #[test]
    fn parses_multiple_accounts_and_orders_most_recent_first() {
        let sample = r#"
"users"
{
    "76561198000000001"
    {
        "AccountName"       "older_user"
        "PersonaName"       "Old\"Nick"
        "MostRecent"        "0"
        "Timestamp"         "1700000000"
    }
    "76561198119975923"
    {
        "accountname"       "active_user"
        "personaname"       "ZacoPastorius"
        "AllowAutoLogin"    "1"
        "MostRecent"        "1"
        "Timestamp"         "1735000000"
    }
    "not_a_steam_id"
    {
        "AccountName"       "ignored"
    }
}
"#;
        let parsed = parse_loginusers_vdf(sample);
        assert_eq!(parsed.len(), 2);
        assert_eq!(parsed[0].account_id, "159710195");
        assert_eq!(parsed[0].persona_name, "ZacoPastorius");
        assert!(parsed[0].most_recent);
        assert_eq!(parsed[1].account_id, "39734273");
        assert_eq!(parsed[1].persona_name, "Old\"Nick");
        assert!(!parsed[1].most_recent);
    }

    #[test]
    fn handles_empty_or_invalid_vdf_gracefully() {
        assert!(parse_loginusers_vdf("").is_empty());
        assert!(parse_loginusers_vdf("{ broken").is_empty());
    }
}
