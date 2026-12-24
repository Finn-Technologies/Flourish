//! Phase 5 — Linux / FinnOS system integration diagnostics (MIT).
//!
//! Uses only documented Linux environment variables, XDG paths, and standard
//! CLI probes (`command -v`, `xdg-settings`). Zero external crate dependencies.

use std::env;
use std::path::PathBuf;
use std::process::Command;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SystemReport {
    pub arch: String,
    pub session_type: String,
    pub wayland_display: Option<String>,
    pub x11_display: Option<String>,
    pub desktop: Option<String>,
    pub dbus_session: bool,
    pub xdg_portal_installed: bool,
    pub clipboard_tool: Option<String>,
    pub default_browser: Option<String>,
    pub desktop_entry_installed: bool,
    pub native_host_manifest_installed: bool,
}

fn has_cmd(name: &str) -> bool {
    let Some(path_var) = env::var_os("PATH") else {
        return false;
    };
    for dir in env::split_paths(&path_var) {
        let candidate = dir.join(name);
        if candidate.is_file() {
            return true;
        }
    }
    false
}

fn cmd_stdout(name: &str, args: &[&str]) -> Option<String> {
    if !has_cmd(name) {
        return None;
    }
    let out = Command::new(name).args(args).output().ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout).trim().to_owned();
    (!text.is_empty()).then_some(text)
}

fn detect_clipboard_tool(wayland: bool) -> Option<String> {
    if wayland && has_cmd("wl-copy") && has_cmd("wl-paste") {
        return Some("wl-clipboard".into());
    }
    for tool in ["xclip", "xsel", "wl-copy"] {
        if has_cmd(tool) {
            return Some(tool.into());
        }
    }
    None
}

fn desktop_entry_path() -> Option<PathBuf> {
    let base = env::var_os("XDG_DATA_HOME")
        .map(PathBuf::from)
        .or_else(|| env::var_os("HOME").map(|h| PathBuf::from(h).join(".local/share")))?;
    Some(base.join("applications/org.finnos.Flourish.desktop"))
}

fn native_host_manifest_path() -> Option<PathBuf> {
    let home = PathBuf::from(env::var_os("HOME")?);
    Some(home.join(".mozilla/native-messaging-hosts/org.finnos.flourish.json"))
}

fn detect_portal_binary() -> bool {
    for p in [
        "/usr/libexec/xdg-desktop-portal",
        "/usr/lib/xdg-desktop-portal",
        "/usr/bin/xdg-desktop-portal",
    ] {
        if PathBuf::from(p).exists() {
            return true;
        }
    }
    has_cmd("xdg-desktop-portal")
}

pub fn detect_session_kind(
    wayland_display: Option<&str>,
    x11_display: Option<&str>,
    xdg_session_type: Option<&str>,
) -> &'static str {
    if wayland_display.is_some_and(|s| !s.is_empty())
        || xdg_session_type.is_some_and(|s| s.eq_ignore_ascii_case("wayland"))
    {
        "wayland"
    } else if x11_display.is_some_and(|s| !s.is_empty())
        || xdg_session_type.is_some_and(|s| s.eq_ignore_ascii_case("x11"))
    {
        "x11"
    } else {
        "headless"
    }
}

pub fn probe_system() -> SystemReport {
    let wayland_display = env::var("WAYLAND_DISPLAY").ok().filter(|s| !s.is_empty());
    let x11_display = env::var("DISPLAY").ok().filter(|s| !s.is_empty());
    let xdg_session = env::var("XDG_SESSION_TYPE").ok().filter(|s| !s.is_empty());
    let session_type = detect_session_kind(
        wayland_display.as_deref(),
        x11_display.as_deref(),
        xdg_session.as_deref(),
    )
    .to_owned();
    let is_wayland = session_type == "wayland";

    SystemReport {
        arch: env::consts::ARCH.to_owned(),
        session_type,
        wayland_display,
        x11_display,
        desktop: env::var("XDG_CURRENT_DESKTOP")
            .ok()
            .filter(|s| !s.is_empty()),
        dbus_session: env::var("DBUS_SESSION_BUS_ADDRESS")
            .ok()
            .is_some_and(|s| !s.is_empty()),
        xdg_portal_installed: detect_portal_binary(),
        clipboard_tool: detect_clipboard_tool(is_wayland),
        default_browser: cmd_stdout("xdg-settings", &["get", "default-web-browser"]),
        desktop_entry_installed: desktop_entry_path().is_some_and(|p| p.is_file()),
        native_host_manifest_installed: native_host_manifest_path().is_some_and(|p| p.is_file()),
    }
}

fn json_str_or_null(opt: &Option<String>, esc: &dyn Fn(&str) -> String) -> String {
    match opt {
        Some(v) => format!("\"{}\"", esc(v)),
        None => "null".into(),
    }
}

pub fn report_to_json(r: &SystemReport, esc: &dyn Fn(&str) -> String) -> String {
    format!(
        "{{\"arch\":\"{}\",\"sessionType\":\"{}\",\"waylandDisplay\":{},\"x11Display\":{},\"desktop\":{},\"dbusSession\":{},\"xdgPortalInstalled\":{},\"clipboardTool\":{},\"defaultBrowser\":{},\"desktopEntryInstalled\":{},\"nativeHostManifestInstalled\":{}}}",
        esc(&r.arch),
        esc(&r.session_type),
        json_str_or_null(&r.wayland_display, esc),
        json_str_or_null(&r.x11_display, esc),
        json_str_or_null(&r.desktop, esc),
        r.dbus_session,
        r.xdg_portal_installed,
        json_str_or_null(&r.clipboard_tool, esc),
        json_str_or_null(&r.default_browser, esc),
        r.desktop_entry_installed,
        r.native_host_manifest_installed,
    )
}

pub fn format_human_report(r: &SystemReport) -> String {
    fn opt(v: &Option<String>) -> &str {
        v.as_deref().unwrap_or("none")
    }
    format!(
        "Flourish Phase 5 system integration check\n\
         - arch:                        {}\n\
         - session type:                {}\n\
         - WAYLAND_DISPLAY:             {}\n\
         - DISPLAY:                     {}\n\
         - XDG_CURRENT_DESKTOP:         {}\n\
         - D-Bus session bus:           {}\n\
         - xdg-desktop-portal present:  {}\n\
         - clipboard tool:              {}\n\
         - default browser:             {}\n\
         - desktop entry installed:     {}\n\
         - native host manifest:        {}\n",
        r.arch,
        r.session_type,
        opt(&r.wayland_display),
        opt(&r.x11_display),
        opt(&r.desktop),
        if r.dbus_session { "yes" } else { "no" },
        if r.xdg_portal_installed { "yes" } else { "no" },
        opt(&r.clipboard_tool),
        opt(&r.default_browser),
        if r.desktop_entry_installed { "yes" } else { "no" },
        if r.native_host_manifest_installed { "yes" } else { "no" },
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_wayland_x11_and_headless_sessions() {
        assert_eq!(detect_session_kind(Some("wayland-0"), None, None), "wayland");
        assert_eq!(detect_session_kind(None, Some(":0"), Some("wayland")), "wayland");
        assert_eq!(detect_session_kind(None, Some(":0"), Some("x11")), "x11");
        assert_eq!(detect_session_kind(None, None, None), "headless");
    }

    #[test]
    fn serializes_system_report_json() {
        let r = SystemReport {
            arch: "x86_64".into(),
            session_type: "wayland".into(),
            wayland_display: Some("wayland-0".into()),
            x11_display: None,
            desktop: Some("FinnOS".into()),
            dbus_session: true,
            xdg_portal_installed: true,
            clipboard_tool: Some("wl-clipboard".into()),
            default_browser: Some("org.finnos.Flourish.desktop".into()),
            desktop_entry_installed: true,
            native_host_manifest_installed: false,
        };
        let j = report_to_json(&r, &|s| s.to_owned());
        assert!(j.contains("\"sessionType\":\"wayland\""));
        assert!(j.contains("\"dbusSession\":true"));
        assert!(j.contains("\"x11Display\":null"));
        assert!(j.contains("\"nativeHostManifestInstalled\":false"));
    }
}
