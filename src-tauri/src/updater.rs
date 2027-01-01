pub const ALLOWED_RELEASE_URL_PREFIX: &str =
    "https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/";

/// True when this process runs from an MSIX package, which is how the Microsoft Store installs it.
/// The Store updates that copy itself, so the GitHub updater must stay off there.
#[cfg(target_os = "windows")]
pub fn is_store_install() -> bool {
    const APPMODEL_ERROR_NO_PACKAGE: i32 = 15700;

    #[link(name = "kernel32")]
    extern "system" {
        fn GetCurrentPackageFullName(length: *mut u32, name: *mut u16) -> i32;
    }

    let mut length: u32 = 0;
    // SAFETY: a null buffer with length 0 only asks for the required size.
    let rc = unsafe { GetCurrentPackageFullName(&mut length, std::ptr::null_mut()) };
    rc != APPMODEL_ERROR_NO_PACKAGE
}

#[cfg(not(target_os = "windows"))]
pub fn is_store_install() -> bool {
    false
}

/// Validates that an update download URL points strictly to an `.exe` asset
/// hosted on this project's official GitHub Releases path.
pub fn validate_release_download_url(url: &str) -> Result<(), String> {
    let trimmed = url.trim();
    if trimmed.is_empty() {
        return Err("Update download URL is empty.".to_string());
    }
    if !trimmed.starts_with(ALLOWED_RELEASE_URL_PREFIX) {
        return Err(
            "Untrusted update URL: must originate from official GitHub Releases.".to_string(),
        );
    }
    if trimmed.chars().any(|c| c.is_whitespace()) {
        return Err("Update URL must not contain whitespace.".to_string());
    }
    if trimmed.contains("..")
        || trimmed.contains('?')
        || trimmed.contains('#')
        || trimmed.contains('\\')
    {
        return Err("Update URL contains disallowed characters.".to_string());
    }
    if !trimmed.to_ascii_lowercase().ends_with(".exe") {
        return Err("Update artifact must be a Windows .exe installer.".to_string());
    }
    Ok(())
}

/// Normalizes a SHA-256 hex digest (optionally prefixed with `sha256:`)
/// and verifies that it is exactly 64 ASCII hexadecimal characters.
pub fn normalize_sha256_hex(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    let hex_part = if trimmed.len() >= 7 && trimmed[..7].eq_ignore_ascii_case("sha256:") {
        &trimmed[7..]
    } else {
        trimmed
    };
    let lower = hex_part.trim().to_ascii_lowercase();
    if lower.len() != 64 || !lower.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("Invalid SHA-256 digest format.".to_string());
    }
    Ok(lower)
}

/// Sanitizes a version string for safe use in a temporary installer filename.
pub fn sanitize_version_for_filename(version: &str) -> String {
    let stripped = version
        .trim()
        .trim_start_matches('v')
        .trim_start_matches('V');
    let mut clean: String = stripped
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        .collect();
    while clean.contains("..") {
        clean = clean.replace("..", "");
    }
    let clean = clean.trim_matches('.').to_string();
    if clean.is_empty() {
        "latest".to_string()
    } else {
        clean
    }
}

#[cfg(not(test_standalone))]
use serde::Serialize;

#[cfg(not(test_standalone))]
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateDownloadProgress {
    pub downloaded: u64,
    pub total: u64,
    pub percent: u8,
}

#[cfg(all(not(test_standalone), target_os = "windows"))]
fn bytes_to_hex(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        use std::fmt::Write;
        let _ = write!(&mut out, "{b:02x}");
    }
    out
}

#[cfg(not(test_standalone))]
pub fn download_and_install_update(
    app: tauri::AppHandle,
    download_url: String,
    version: String,
    expected_sha256: Option<String>,
    silent: bool,
) -> Result<(), String> {
    if is_store_install() {
        return Err("This copy is updated through the Microsoft Store.".to_string());
    }
    validate_release_download_url(&download_url)?;
    let normalized_sha = match expected_sha256 {
        Some(raw) if !raw.trim().is_empty() => Some(normalize_sha256_hex(&raw)?),
        _ => None,
    };

    #[cfg(target_os = "windows")]
    {
        use sha2::{Digest, Sha256};
        use std::fs::{self, File};
        use std::io::{Read, Write};
        use std::process::Command;
        use std::time::Duration;
        use tauri::Emitter;

        let safe_ver = sanitize_version_for_filename(&version);
        let dest_path = std::env::temp_dir().join(format!("deadlock-analyzer-update-{safe_ver}.exe"));

        let client = reqwest::blocking::Client::builder()
            .user_agent("Deadlock-Analyzer-Updater")
            .timeout(Duration::from_secs(120))
            .build()
            .map_err(|e| format!("Failed to initialize updater HTTP client: {e}"))?;

        let mut response = client
            .get(&download_url)
            .send()
            .map_err(|e| format!("Failed to download update installer: {e}"))?;

        if !response.status().is_success() {
            return Err(format!(
                "Update download failed with HTTP status {}",
                response.status()
            ));
        }

        let total = response.content_length().unwrap_or(0);
        let mut downloaded: u64 = 0;
        let mut last_emitted: u64 = 0;
        let mut hasher = Sha256::new();
        let mut buf = [0u8; 16 * 1024];

        {
            let mut file = File::create(&dest_path)
                .map_err(|e| format!("Failed to create temporary installer file: {e}"))?;

            loop {
                let n = response.read(&mut buf).map_err(|e| {
                    let _ = fs::remove_file(&dest_path);
                    format!("Failed while downloading update installer: {e}")
                })?;
                if n == 0 {
                    break;
                }
                file.write_all(&buf[..n]).map_err(|e| {
                    let _ = fs::remove_file(&dest_path);
                    format!("Failed while writing installer file: {e}")
                })?;
                hasher.update(&buf[..n]);
                downloaded += n as u64;

                if downloaded.saturating_sub(last_emitted) >= 64 * 1024 || (total > 0 && downloaded == total) {
                    last_emitted = downloaded;
                    let percent = if total > 0 {
                        ((downloaded.saturating_mul(100)) / total).min(100) as u8
                    } else {
                        0
                    };
                    let _ = app.emit(
                        "update-download-progress",
                        UpdateDownloadProgress {
                            downloaded,
                            total,
                            percent,
                        },
                    );
                }
            }

            file.flush().map_err(|e| {
                let _ = fs::remove_file(&dest_path);
                format!("Failed to flush temporary installer file: {e}")
            })?;
            // File handle is dropped at end of this block before verifying/spawning on Windows.
        }

        let _ = app.emit(
            "update-download-progress",
            UpdateDownloadProgress {
                downloaded,
                total: total.max(downloaded),
                percent: 100,
            },
        );

        if let Some(expected) = normalized_sha {
            let actual = bytes_to_hex(&hasher.finalize());
            if actual != expected {
                let _ = fs::remove_file(&dest_path);
                return Err(
                    "SHA-256 checksum mismatch. Aborted update for your safety.".to_string(),
                );
            }
        }

        let mode_flag = if silent { "/S" } else { "/P" };
        Command::new(&dest_path)
            // /R starts the new version once it is installed
            .args([mode_flag, "/UPDATE", "/R"])
            .spawn()
            .map_err(|e| format!("Failed to launch update installer: {e}"))?;

        let app_handle = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(450));
            app_handle.exit(0);
        });

        Ok(())
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, version, normalized_sha, silent);
        Err("In-app installer update is currently supported on Windows only.".to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_official_release_exe_urls() {
        let valid = "https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.1.0/Deadlock.Analyzer_1.1.0_x64-setup.exe";
        assert!(validate_release_download_url(valid).is_ok());
        assert!(validate_release_download_url(&valid.replace(".exe", ".EXE")).is_ok());

        // Reject wrong origin / protocol / extension / traversal / query / whitespace
        assert!(validate_release_download_url("https://evil.example/app.exe").is_err());
        assert!(validate_release_download_url(
            "http://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.1.0/setup.exe"
        )
        .is_err());
        assert!(validate_release_download_url(
            "https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.1.0/app.msi"
        )
        .is_err());
        assert!(validate_release_download_url(
            "https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/../evil/setup.exe"
        )
        .is_err());
        assert!(validate_release_download_url(
            "https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.1.0/setup.exe?foo=bar"
        )
        .is_err());
        assert!(validate_release_download_url(
            "https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.1.0/setup.exe#frag"
        )
        .is_err());
        assert!(validate_release_download_url(
            "https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.1.0/my setup.exe"
        )
        .is_err());
        assert!(validate_release_download_url(
            "https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.1.0\\setup.exe"
        )
        .is_err());
    }

    #[test]
    fn normalizes_and_validates_sha256_hex() {
        let hex = "58933761B2E78D3D7EF055DB38CF1E9F422ED771CAE48B9DA1DD7DF37EFA993C";
        assert_eq!(
            normalize_sha256_hex(&format!("sha256:{hex}")).unwrap(),
            hex.to_ascii_lowercase()
        );
        assert_eq!(
            normalize_sha256_hex(&format!("  SHA256:{hex}  ")).unwrap(),
            hex.to_ascii_lowercase()
        );
        assert_eq!(
            normalize_sha256_hex(hex).unwrap(),
            hex.to_ascii_lowercase()
        );
        assert!(normalize_sha256_hex("sha256:1234").is_err());
        assert!(normalize_sha256_hex(&format!("sha256:{}", "z".repeat(64))).is_err());
    }

    #[test]
    fn sanitizes_version_filenames() {
        assert_eq!(sanitize_version_for_filename("v1.2.3"), "1.2.3");
        assert_eq!(sanitize_version_for_filename("V1.2.3-beta.1"), "1.2.3-beta.1");
        assert_eq!(sanitize_version_for_filename("../1.0.0\\evil"), "1.0.0evil");
        assert_eq!(sanitize_version_for_filename("///"), "latest");
    }
}
