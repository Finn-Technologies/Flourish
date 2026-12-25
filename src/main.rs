//! FinnOS Browser (Flourish) — MIT Rust core & Gecko runtime launcher.
//!
//! Keeps the original Finn-Technologies/Flourish Rust foundations (strict URL
//! normalization, 4-slot `~/.config/finn/flourish-pins.tsv` persistence, layout
//! selection) while delegating web rendering, downloads, permissions and
//! extensions to the pinned Mozilla Firefox / Gecko runtime.

mod native_host;
mod system;
mod url;

use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, ExitCode};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum LayoutMode {
    Top,
    Side,
    Compact,
}

impl LayoutMode {
    fn as_str(self) -> &'static str {
        match self {
            LayoutMode::Top => "classic",
            LayoutMode::Side => "sidebar",
            LayoutMode::Compact => "compact",
        }
    }

    fn parse(s: &str) -> Option<Self> {
        match s {
            "classic" | "top" => Some(LayoutMode::Top),
            "sidebar" | "side" => Some(LayoutMode::Side),
            "compact" => Some(LayoutMode::Compact),
            _ => None,
        }
    }
}

fn project_root() -> PathBuf {
    if let Ok(exe) = env::current_exe() {
        for root in exe.ancestors() {
            if root.join("bridge").is_dir() && root.join("ui").is_dir() {
                return root.to_path_buf();
            }
        }
    }
    env::current_dir().unwrap_or_else(|_| PathBuf::from("."))
}

fn arch_dir() -> &'static str {
    match env::consts::ARCH {
        "aarch64" => "aarch64",
        _ => "x86_64",
    }
}

fn layout_pref_path() -> Option<PathBuf> {
    let home = env::var_os("HOME")?;
    let p = PathBuf::from(home);
    p.is_absolute()
        .then(|| p.join(".config").join("finn").join("flourish-layout"))
}

fn load_layout_pref() -> Option<LayoutMode> {
    let path = layout_pref_path()?;
    let raw = fs::read_to_string(path).ok()?;
    LayoutMode::parse(raw.trim())
}

fn save_layout_pref(mode: LayoutMode) -> std::io::Result<()> {
    let Some(path) = layout_pref_path() else {
        return Err(std::io::Error::new(
            std::io::ErrorKind::NotFound,
            "HOME is not set",
        ));
    };
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::write(path, format!("{}\n", mode.as_str()))
}

fn json_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        match ch {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if c.is_control() => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out
}

fn export_pins_json(pins: &[Option<url::PinnedLink>]) -> String {
    let mut entries = Vec::new();
    for pin in pins.iter().flatten() {
        entries.push(format!(
            "{{\"label\":\"{}\",\"url\":\"{}\"}}",
            json_escape(&pin.label),
            json_escape(&pin.url)
        ));
    }
    format!("[{}]\n", entries.join(","))
}

fn file_url_for_path(path: &Path) -> String {
    let abs = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let s = abs.to_string_lossy();
    let mut encoded = String::with_capacity(s.len());
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' | b'/' => {
                encoded.push(b as char);
            }
            _ => encoded.push_str(&format!("%{b:02X}")),
        }
    }
    format!("file://{encoded}")
}

fn sync_profile(root: &Path, profile_dir: &Path, layout: LayoutMode) -> std::io::Result<()> {
    let chrome_dir = profile_dir.join("chrome");
    fs::create_dir_all(&chrome_dir)?;

    for file in [
        "tokens.css",
        "theme.js",
        "userChrome.css",
        "userContent.css",
        "newtab.html",
        "newtab.css",
        "newtab.js",
        "error.html",
        "error.css",
        "error.js",
        "onboarding.html",
        "onboarding.css",
        "onboarding.js",
        "downloads.html",
        "downloads.css",
        "downloads.js",
        "settings.html",
        "settings.css",
        "settings.js",
        "bridge.html",
        "ipc.js",
    ] {
        let src = root.join("ui").join(file);
        if src.is_file() {
            fs::copy(src, chrome_dir.join(file))?;
        }
    }
    let icons_src = root.join("ui").join("icons");
    if icons_src.is_dir() {
        let icons_dst = chrome_dir.join("icons");
        fs::create_dir_all(&icons_dst)?;
        for entry in fs::read_dir(icons_src)? {
            let entry = entry?;
            let path = entry.path();
            if path.is_file() {
                fs::copy(&path, icons_dst.join(entry.file_name()))?;
            }
        }
    }
    let brand_src = root.join("ui").join("brand");
    if brand_src.is_dir() {
        let brand_dst = chrome_dir.join("brand");
        fs::create_dir_all(&brand_dst)?;
        for entry in fs::read_dir(brand_src)? {
            let entry = entry?;
            let path = entry.path();
            if path.is_file() {
                fs::copy(&path, brand_dst.join(entry.file_name()))?;
            }
        }
    }

    // Site-search shortcuts (site-search-dumps) consumed by Layer B.
    let site_search_src = root.join("bridge").join("site-search.json");
    if site_search_src.is_file() {
        fs::copy(&site_search_src, chrome_dir.join("site-search.json"))?;
    }

    // Export persisted 4-slot pins for the calm Flourish New Tab page.
    let pins = url::load_pins();
    fs::write(chrome_dir.join("newtab-pins.json"), export_pins_json(&pins))?;

    let newtab_path = chrome_dir.join("newtab.html");
    let mut user_js = fs::read_to_string(root.join("bridge").join("user.js"))?;
    user_js.push_str(&format!(
        "\n// Managed by flourish-launcher (Rust)\nuser_pref(\"sidebar.verticalTabs\", {});\nuser_pref(\"sidebar.revamp\", {});\nuser_pref(\"finnos.layout.default\", \"{}\");\n",
        matches!(layout, LayoutMode::Side | LayoutMode::Compact),
        matches!(layout, LayoutMode::Side | LayoutMode::Compact),
        layout.as_str()
    ));
    if newtab_path.is_file() {
        let homepage = file_url_for_path(&newtab_path);
        user_js.push_str(&format!(
            "user_pref(\"browser.startup.page\", 1);\nuser_pref(\"browser.startup.homepage\", \"{}\");\n",
            json_escape(&homepage)
        ));
    }
    // Live Settings written by the browser chrome bridge -> persisted prefs.
    let mut profile_engine = "ddg".to_string();
    let mut persisted_state: Option<String> = None;
    if let Some(home) = env::var_os("HOME") {
        let home = PathBuf::from(home);
        let state_path = home
            .join(".config")
            .join("finn")
            .join("flourish-state.json");
        if let Ok(raw) = fs::read_to_string(state_path) {
            let trimmed = raw.trim();
            if trimmed.len() >= 2
                && trimmed.len() <= 65536
                && trimmed.starts_with('{')
                && trimmed.ends_with('}')
            {
                persisted_state = Some(trimmed.to_string());
            }
        }
        let prefs_path = home
            .join(".config")
            .join("finn")
            .join("flourish-launch-prefs");
        if let Ok(raw) = fs::read_to_string(prefs_path) {
            let own_newtab = newtab_path
                .is_file()
                .then(|| file_url_for_path(&newtab_path));
            for line in raw.lines() {
                let line = line.trim();
                if !(line.starts_with("user_pref(\"") && line.ends_with(");") && line.len() <= 512) {
                    continue;
                }
                if line.starts_with("user_pref(\"finnos.engine.default\"") {
                    if let Some(v) = line.split('"').nth(3) {
                        if matches!(v, "ddg" | "google" | "bing" | "wiki") {
                            profile_engine = v.to_string();
                        }
                    }
                }
                // A new-tab homepage belongs to the profile it was written for;
                // re-point it when syncing into a different profile directory.
                if let Some(own) = &own_newtab {
                    if line.starts_with("user_pref(\"browser.startup.homepage\"")
                        && line.contains("/chrome/newtab.html\");")
                    {
                        user_js.push_str(&format!(
                            "user_pref(\"browser.startup.homepage\", \"{}\");\n",
                            json_escape(own)
                        ));
                        continue;
                    }
                }
                user_js.push_str(line);
                user_js.push('\n');
            }
        }
    }
    fs::write(profile_dir.join("user.js"), user_js)?;
    // Internal pages read settings from localStorage, which starts empty in a
    // fresh profile. Seed the persisted engine and, when the bridge wrote one,
    // the full visual state so a synced profile starts with the same theme,
    // accent, radius, gaps, toolbar and layout without opening Settings first.
    if profile_engine == "ddg" {
        if let Some(raw) = &persisted_state {
            if let Some(rest) = raw.split("\"engine\":\"").nth(1) {
                if let Some(v) = rest.split('"').next() {
                    if matches!(v, "ddg" | "google" | "bing" | "wiki") {
                        profile_engine = v.to_string();
                    }
                }
            }
        }
    }
    let defaults_json = format!(
        "{{\"engine\":\"{}\",\"state\":{}}}",
        profile_engine,
        persisted_state.as_deref().unwrap_or("null")
    );
    // U+2028/U+2029 are valid JSON but must stay escaped inside a JS file.
    let defaults_js = defaults_json
        .replace('\u{2028}', "\\u2028")
        .replace('\u{2029}', "\\u2029");
    fs::write(
        chrome_dir.join("profile-defaults.json"),
        format!("{defaults_json}\n"),
    )?;
    fs::write(
        chrome_dir.join("profile-defaults.js"),
        format!(
            "/* Generated by flourish-launcher for this profile (MIT) */\nwindow.FlourishProfileDefaults = {defaults_js};\n"
        ),
    )?;

    // Keep the pinned runtime's distribution policies in sync with bridge/policies.json.
    let rt_dir = runtime_bin(&root)
        .parent()
        .map(|p| p.to_path_buf())
        .unwrap_or_else(|| root.join(".runtime").join(arch_dir()).join("firefox"));
    if rt_dir.is_dir() {
        let pol_src = root.join("bridge").join("policies.json");
        if pol_src.is_file() {
            let dist_dir = rt_dir.join("distribution");
            let _ = fs::create_dir_all(&dist_dir);
            let _ = fs::copy(&pol_src, dist_dir.join("policies.json"));
        }
    }
    Ok(())
}

/// Resolve the Gecko runtime binary: the Quiet Glass artifact tree
/// (`.runtime/<arch>/flourish/flourish`) first, then the legacy tree.
fn runtime_bin(root: &std::path::Path) -> std::path::PathBuf {
    let base = root.join(".runtime").join(arch_dir());
    let flourish = base.join("flourish").join("flourish");
    if flourish.is_file() {
        return flourish;
    }
    let legacy = base.join("firefox").join("firefox");
    if legacy.is_file() {
        return legacy;
    }
    flourish
}

fn runtime_bin_from_dirs(flourish_exists: bool, legacy_exists: bool) -> &'static str {
    if flourish_exists {
        "flourish/flourish"
    } else if legacy_exists {
        "firefox/firefox"
    } else {
        "flourish/flourish"
    }
}

fn print_help() {
    println!(
        "Flourish (FinnOS Browser) — Rust launcher over Firefox/Gecko\n\
         \n\
         Usage:\n\
           flourish [--layout top|side|compact] [--profile <dir>] [--dry-run] [URL ...]\n\
           flourish [--private-window|--new-window|--new-tab|--kiosk] [-- GECKO ARGS...]\n\
           flourish --get-layout\n\
           flourish --set-layout <top|side|compact>\n\
           flourish --validate-url <url>\n\
           flourish --list-pins\n\
           flourish --pin <1-4> <label> <url>\n\
           flourish --unpin <1-4>\n\
           flourish --system-check [--json]\n\
           flourish --native-host\n\
           flourish --sync-profile"
    );
}

/// Firefox starts a Native Messaging host by executing the manifest `path`
/// directly and passing the caller (extension id or `chrome-extension://`
/// origin) plus an optional `--parent-window=<id>`. The installed manifest
/// points at this binary, so recognise that invocation and speak the framed
/// stdio protocol instead of treating the caller as a URL.
fn is_extension_caller(value: &str) -> bool {
    value == "finnos-integration@finn-os.org" || value.starts_with("chrome-extension://")
}

fn is_native_host_invocation(args: &[String]) -> bool {
    let Some(first) = args.first() else {
        return false;
    };
    // Firefox on Linux may pass the manifest path as argv[1] followed by the
    // caller extension id; older/simulated invocations start with the caller.
    let rest_start = if is_extension_caller(first) {
        1
    } else if first.ends_with(".json")
        && args.get(1).map(|a| is_extension_caller(a)).unwrap_or(false)
    {
        2
    } else {
        return false;
    };
    args.iter()
        .skip(rest_start)
        .all(|a| a.starts_with("--parent-window="))
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    if is_native_host_invocation(&args) {
        return match native_host::run_stdio_loop() {
            Ok(()) => ExitCode::SUCCESS,
            Err(err) => {
                eprintln!("native host error: {err}");
                ExitCode::FAILURE
            }
        };
    }
    let mut layout = load_layout_pref().unwrap_or(LayoutMode::Top);
    let mut dry_run = false;
    let mut profile_override: Option<PathBuf> = None;
    let mut urls: Vec<String> = Vec::new();
    let mut gecko_args: Vec<String> = Vec::new();
    let mut sync_only = false;

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--" => {
                for rest in &args[i + 1..] {
                    if rest.starts_with('-') {
                        gecko_args.push(rest.clone());
                    } else {
                        match url::normalize_url(rest) {
                            Ok(norm) => urls.push(norm),
                            Err(err) => {
                                eprintln!("blocked URL '{rest}': {err}");
                                return ExitCode::FAILURE;
                            }
                        }
                    }
                }
                break;
            }
            "--private-window" | "-private-window" | "--new-window" | "-new-window"
            | "--new-tab" | "-new-tab" | "--kiosk" | "-kiosk" | "--fullscreen"
            | "-fullscreen" | "--private" | "-private" | "--safe-mode" | "-safe-mode"
            | "--marionette" => {
                gecko_args.push(args[i].clone());
                i += 1;
            }
            "-h" | "--help" => {
                print_help();
                return ExitCode::SUCCESS;
            }
            "--layout" => {
                let Some(val) = args.get(i + 1).and_then(|s| LayoutMode::parse(s)) else {
                    eprintln!("error: --layout requires 'top', 'side' or 'compact' (or legacy 'classic'/'sidebar')");
                    return ExitCode::FAILURE;
                };
                layout = val;
                i += 2;
            }
            "--get-layout" => {
                let current = load_layout_pref().unwrap_or(LayoutMode::Top);
                let source = if load_layout_pref().is_some() {
                    "saved"
                } else {
                    "default"
                };
                println!("{} ({source})", current.as_str());
                return ExitCode::SUCCESS;
            }
            "--set-layout" => {
                let Some(val) = args.get(i + 1).and_then(|s| LayoutMode::parse(s)) else {
                    eprintln!("error: --set-layout requires 'top', 'side' or 'compact' (or legacy 'classic'/'sidebar')");
                    return ExitCode::FAILURE;
                };
                return match save_layout_pref(val) {
                    Ok(()) => {
                        println!("saved layout: {}", val.as_str());
                        ExitCode::SUCCESS
                    }
                    Err(err) => {
                        eprintln!("error saving layout preference: {err}");
                        ExitCode::FAILURE
                    }
                };
            }
            "--profile" => {
                let Some(val) = args.get(i + 1) else {
                    eprintln!("error: --profile requires a directory path");
                    return ExitCode::FAILURE;
                };
                profile_override = Some(PathBuf::from(val));
                i += 2;
            }
            "--dry-run" => {
                dry_run = true;
                i += 1;
            }
            "--system-check" => {
                let report = system::probe_system();
                let as_json = args.get(i + 1).is_some_and(|s| s == "--json");
                if as_json {
                    println!("{}", system::report_to_json(&report, &json_escape));
                } else {
                    print!("{}", system::format_human_report(&report));
                }
                return ExitCode::SUCCESS;
            }
            "--native-host" => {
                return match native_host::run_stdio_loop() {
                    Ok(()) => ExitCode::SUCCESS,
                    Err(err) => {
                        eprintln!("native host error: {err}");
                        ExitCode::FAILURE
                    }
                };
            }
            "--sync-profile" => {
                sync_only = true;
                i += 1;
            }
            "--validate-url" => {
                let Some(raw) = args.get(i + 1) else {
                    eprintln!("error: --validate-url requires an address");
                    return ExitCode::FAILURE;
                };
                return match url::normalize_url(raw) {
                    Ok(norm) => {
                        println!(
                            "{norm} (host={}, secure={})",
                            url::display_host(&norm),
                            url::is_secure(&norm)
                        );
                        ExitCode::SUCCESS
                    }
                    Err(err) => {
                        eprintln!("invalid URL: {err}");
                        ExitCode::FAILURE
                    }
                };
            }
            "--list-pins" => {
                let pins = url::load_pins();
                for (idx, slot) in pins.iter().enumerate() {
                    match slot {
                        Some(p) => println!("{}: {} -> {}", idx + 1, p.label, p.url),
                        None => println!("{}: <empty>", idx + 1),
                    }
                }
                return ExitCode::SUCCESS;
            }
            "--pin" => {
                let (Some(slot_s), Some(label), Some(raw_url)) =
                    (args.get(i + 1), args.get(i + 2), args.get(i + 3))
                else {
                    eprintln!("error: --pin requires <1-4> <label> <url>");
                    return ExitCode::FAILURE;
                };
                let Ok(slot) = slot_s.parse::<usize>() else {
                    eprintln!("error: pin slot must be 1..={}", url::MAX_PIN_SLOTS);
                    return ExitCode::FAILURE;
                };
                if slot == 0 || slot > url::MAX_PIN_SLOTS {
                    eprintln!("error: pin slot must be 1..={}", url::MAX_PIN_SLOTS);
                    return ExitCode::FAILURE;
                }
                let norm = match url::normalize_url(raw_url) {
                    Ok(v) if v != url::ABOUT_BLANK => v,
                    Ok(_) => {
                        eprintln!("error: cannot pin about:blank");
                        return ExitCode::FAILURE;
                    }
                    Err(err) => {
                        eprintln!("error: {err}");
                        return ExitCode::FAILURE;
                    }
                };
                let mut pins = url::load_pins();
                pins[slot - 1] = Some(url::PinnedLink {
                    label: label.clone(),
                    url: norm,
                });
                return match url::save_pins(&pins) {
                    Ok(()) => {
                        println!("pinned slot {slot}: {label}");
                        ExitCode::SUCCESS
                    }
                    Err(err) => {
                        eprintln!("error saving pins: {err}");
                        ExitCode::FAILURE
                    }
                };
            }
            "--unpin" => {
                let Some(slot_s) = args.get(i + 1) else {
                    eprintln!("error: --unpin requires <1-4>");
                    return ExitCode::FAILURE;
                };
                let Ok(slot) = slot_s.parse::<usize>() else {
                    eprintln!("error: pin slot must be 1..={}", url::MAX_PIN_SLOTS);
                    return ExitCode::FAILURE;
                };
                if slot == 0 || slot > url::MAX_PIN_SLOTS {
                    eprintln!("error: pin slot must be 1..={}", url::MAX_PIN_SLOTS);
                    return ExitCode::FAILURE;
                }
                let mut pins = url::load_pins();
                pins[slot - 1] = None;
                return match url::save_pins(&pins) {
                    Ok(()) => {
                        println!("cleared slot {slot}");
                        ExitCode::SUCCESS
                    }
                    Err(err) => {
                        eprintln!("error saving pins: {err}");
                        ExitCode::FAILURE
                    }
                };
            }
            other => {
                match url::normalize_url(other) {
                    Ok(norm) => urls.push(norm),
                    Err(err) => {
                        eprintln!("blocked URL '{other}': {err}");
                        return ExitCode::FAILURE;
                    }
                }
                i += 1;
            }
        }
    }

    let root = project_root();

    if sync_only {
        let target = profile_override.unwrap_or_else(|| root.join(".profile-dev"));
        return match sync_profile(&root, &target, layout) {
            Ok(()) => {
                println!("synced profile: {} (layout={})", target.display(), layout.as_str());
                ExitCode::SUCCESS
            }
            Err(err) => {
                eprintln!("error syncing profile {}: {err}", target.display());
                ExitCode::FAILURE
            }
        };
    }

    let profile_dir = profile_override.unwrap_or_else(|| root.join(".profile-dev"));
    let runtime_bin = runtime_bin(&root);

    if let Err(err) = sync_profile(&root, &profile_dir, layout) {
        eprintln!("error syncing profile {}: {err}", profile_dir.display());
        return ExitCode::FAILURE;
    }

    if dry_run {
        println!(
            "ready: runtime={} profile={} layout={} urls={:?}",
            runtime_bin.display(),
            profile_dir.display(),
            layout.as_str(),
            urls
        );
        return ExitCode::SUCCESS;
    }

    if !runtime_bin.is_file() {
        eprintln!(
            "error: runtime not found at {} (run ./scripts/fetch-runtime.sh {})",
            runtime_bin.display(),
            arch_dir()
        );
        return ExitCode::FAILURE;
    }

    // Install Layer B autoconfig bootstrap into the pinned runtime dir
    if let Some(rt_dir) = runtime_bin.parent() {
        let pref_dir = rt_dir.join("defaults").join("pref");
        let ac_src = root.join("bridge").join("autoconfig.js");
        let cfg_src = root.join("bridge").join("flourish.cfg");
        if ac_src.is_file() && cfg_src.is_file() {
            let _ = fs::create_dir_all(&pref_dir);
            let _ = fs::copy(&ac_src, pref_dir.join("autoconfig.js"));
            let _ = fs::copy(&cfg_src, rt_dir.join("flourish.cfg"));
        }
        let pol_src = root.join("bridge").join("policies.json");
        if pol_src.is_file() {
            let dist_dir = rt_dir.join("distribution");
            let _ = fs::create_dir_all(&dist_dir);
            let _ = fs::copy(&pol_src, dist_dir.join("policies.json"));
        }
    }

    let mut cmd = Command::new(&runtime_bin);
    cmd.arg("--no-remote")
        .arg("--profile")
        .arg(&profile_dir)
        .args(&gecko_args)
        .args(&urls);
    if env::var_os("MOZ_ENABLE_WAYLAND").is_none() {
        cmd.env("MOZ_ENABLE_WAYLAND", "1");
    }

    match cmd.status() {
        Ok(status) if status.success() => ExitCode::SUCCESS,
        Ok(status) => ExitCode::from(status.code().unwrap_or(1) as u8),
        Err(err) => {
            eprintln!("error launching Gecko runtime: {err}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_firefox_native_host_invocation() {
        let a = |v: &[&str]| v.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        assert!(is_native_host_invocation(&a(&[
            "finnos-integration@finn-os.org",
            "--parent-window=0"
        ])));
        assert!(is_native_host_invocation(&a(&["chrome-extension://abc/"])));
        assert!(!is_native_host_invocation(&a(&[])));
        assert!(!is_native_host_invocation(&a(&["--native-host"])));
        assert!(!is_native_host_invocation(&a(&["https://example.org"])));
        assert!(!is_native_host_invocation(&a(&[
            "finnos-integration@finn-os.org",
            "https://example.org"
        ])));
        assert!(is_native_host_invocation(&a(&[
            "/home/user/.mozilla/native-messaging-hosts/org.finnos.flourish.json",
            "finnos-integration@finn-os.org"
        ])));
        assert!(is_native_host_invocation(&a(&[
            "/home/user/.mozilla/native-messaging-hosts/org.finnos.flourish.json",
            "finnos-integration@finn-os.org",
            "--parent-window=42"
        ])));
    }


    #[test]
    fn resolves_runtime_lookup_order() {
        assert_eq!(runtime_bin_from_dirs(true, true), "flourish/flourish");
        assert_eq!(runtime_bin_from_dirs(true, false), "flourish/flourish");
        assert_eq!(runtime_bin_from_dirs(false, true), "firefox/firefox");
        assert_eq!(runtime_bin_from_dirs(false, false), "flourish/flourish");
    }

    #[test]
    fn parses_layout_modes() {
        assert_eq!(LayoutMode::parse("classic"), Some(LayoutMode::Top));
        assert_eq!(LayoutMode::parse("sidebar"), Some(LayoutMode::Side));
        assert_eq!(LayoutMode::parse("other"), None);
    }

    #[test]
    fn persists_and_loads_layout_pref() {
        let tmp = std::env::temp_dir().join(format!("flourish-layout-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();
        let prev_home = env::var_os("HOME");
        env::set_var("HOME", &tmp);

        assert_eq!(load_layout_pref(), None);
        save_layout_pref(LayoutMode::Side).unwrap();
        assert_eq!(load_layout_pref(), Some(LayoutMode::Side));
        save_layout_pref(LayoutMode::Top).unwrap();
        assert_eq!(load_layout_pref(), Some(LayoutMode::Top));

        match prev_home {
            Some(v) => env::set_var("HOME", v),
            None => env::remove_var("HOME"),
        }
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn exports_pins_as_escaped_json() {
        let mut pins: [Option<url::PinnedLink>; url::MAX_PIN_SLOTS] = Default::default();
        pins[0] = Some(url::PinnedLink {
            label: "Finn \"OS\"".into(),
            url: "https://finn-os.org/".into(),
        });
        pins[2] = Some(url::PinnedLink {
            label: "Wiki".into(),
            url: "https://www.wikipedia.org/".into(),
        });
        assert_eq!(
            export_pins_json(&pins),
            "[{\"label\":\"Finn \\\"OS\\\"\",\"url\":\"https://finn-os.org/\"},{\"label\":\"Wiki\",\"url\":\"https://www.wikipedia.org/\"}]\n"
        );
    }

    #[test]
    fn encodes_file_url_spaces() {
        let p = Path::new("/tmp/finn os/newtab.html");
        assert_eq!(file_url_for_path(p), "file:///tmp/finn%20os/newtab.html");
    }
}
