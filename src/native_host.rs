//! Phase 5 — Mozilla WebExtensions Native Messaging host (MIT).
//!
//! Implements the documented 4-byte little-endian length-prefixed JSON wire
//! protocol over stdin/stdout so optional FinnOS extensions can query layout,
//! pins, and system integration state without private Gecko patches.

use std::io::{self, Read, Write};

use crate::{
    export_pins_json, json_escape, load_layout_pref, save_layout_pref, system, url, LayoutMode,
};

pub const MAX_MESSAGE_BYTES: usize = 1024 * 1024; // 1 MiB MDN Native Messaging cap

pub fn read_frame<R: Read>(reader: &mut R) -> io::Result<Option<String>> {
    let mut len_buf = [0u8; 4];
    match reader.read_exact(&mut len_buf) {
        Ok(()) => {}
        Err(err) if err.kind() == io::ErrorKind::UnexpectedEof => return Ok(None),
        Err(err) => return Err(err),
    }
    let len = u32::from_le_bytes(len_buf) as usize;
    if len == 0 || len > MAX_MESSAGE_BYTES {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            format!("native messaging frame length out of bounds: {len}"),
        ));
    }
    let mut body = vec![0u8; len];
    reader.read_exact(&mut body)?;
    String::from_utf8(body)
        .map(Some)
        .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))
}

pub fn write_frame<W: Write>(writer: &mut W, json: &str) -> io::Result<()> {
    let bytes = json.as_bytes();
    if bytes.is_empty() || bytes.len() > MAX_MESSAGE_BYTES {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "native messaging response length out of bounds",
        ));
    }
    let len = (bytes.len() as u32).to_le_bytes();
    writer.write_all(&len)?;
    writer.write_all(bytes)?;
    writer.flush()
}

/// Extracts a string value for `"key":"value"` from a flat JSON object.
/// Zero-dependency parser strictly scoped to our bounded host protocol.
pub fn extract_json_string(raw: &str, key: &str) -> Option<String> {
    let needle = format!("\"{key}\"");
    let start = raw.find(&needle)? + needle.len();
    let after_key = raw[start..].trim_start();
    let after_colon = after_key.strip_prefix(':')?.trim_start();
    let inner = after_colon.strip_prefix('"')?;
    let mut out = String::new();
    let mut chars = inner.chars();
    while let Some(ch) = chars.next() {
        match ch {
            '"' => return Some(out),
            '\\' => match chars.next()? {
                '"' => out.push('"'),
                '\\' => out.push('\\'),
                '/' => out.push('/'),
                'n' => out.push('\n'),
                'r' => out.push('\r'),
                't' => out.push('\t'),
                _ => return None,
            },
            c => out.push(c),
        }
    }
    None
}

pub fn handle_message(raw: &str) -> String {
    let msg_type = extract_json_string(raw, "type").unwrap_or_default();
    match msg_type.as_str() {
        "ping" => format!(
            "{{\"ok\":true,\"app\":\"flourish\",\"version\":\"{}\"}}",
            env!("CARGO_PKG_VERSION")
        ),
        "get_layout" => {
            let layout = load_layout_pref().unwrap_or(LayoutMode::Classic);
            format!("{{\"ok\":true,\"layout\":\"{}\"}}", layout.as_str())
        }
        "set_layout" => {
            let requested = extract_json_string(raw, "layout").unwrap_or_default();
            match LayoutMode::parse(&requested) {
                Some(mode) => match save_layout_pref(mode) {
                    Ok(()) => format!("{{\"ok\":true,\"layout\":\"{}\"}}", mode.as_str()),
                    Err(e) => format!(
                        "{{\"ok\":false,\"error\":\"{}\"}}",
                        json_escape(&e.to_string())
                    ),
                },
                None => "{\"ok\":false,\"error\":\"layout must be 'classic' or 'sidebar'\"}".into(),
            }
        }
        "get_pins" => {
            let pins = url::load_pins();
            let json = export_pins_json(&pins);
            format!("{{\"ok\":true,\"pins\":{}}}", json.trim())
        }
        "system_info" => {
            let report = system::probe_system();
            let info = system::report_to_json(&report, &json_escape);
            format!("{{\"ok\":true,\"system\":{info}}}")
        }
        _ => "{\"ok\":false,\"error\":\"unknown command\"}".into(),
    }
}

pub fn run_stdio_loop() -> io::Result<()> {
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut reader = stdin.lock();
    let mut writer = stdout.lock();
    while let Some(msg) = read_frame(&mut reader)? {
        let reply = handle_message(&msg);
        write_frame(&mut writer, &reply)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn roundtrips_length_prefixed_frame() {
        let mut buf = Vec::new();
        write_frame(&mut buf, "{\"type\":\"ping\"}").unwrap();
        let mut cur = Cursor::new(buf);
        let decoded = read_frame(&mut cur).unwrap().unwrap();
        assert_eq!(decoded, "{\"type\":\"ping\"}");
        assert_eq!(read_frame(&mut cur).unwrap(), None);
    }

    #[test]
    fn rejects_oversized_or_zero_frame() {
        let zero = 0u32.to_le_bytes();
        assert!(read_frame(&mut Cursor::new(zero)).is_err());

        let too_big = ((MAX_MESSAGE_BYTES as u32) + 1).to_le_bytes();
        assert!(read_frame(&mut Cursor::new(too_big)).is_err());
    }

    #[test]
    fn handles_ping_and_unknown_commands() {
        let pong = handle_message("{\"type\":\"ping\"}");
        assert!(pong.contains("\"ok\":true"));
        assert!(pong.contains("\"app\":\"flourish\""));

        let bad = handle_message("{\"type\":\"delete_everything\"}");
        assert!(bad.contains("\"ok\":false"));
        assert!(bad.contains("unknown command"));

        let bad_layout = handle_message("{\"type\":\"set_layout\",\"layout\":\"radial\"}");
        assert!(bad_layout.contains("\"ok\":false"));
    }

    #[test]
    fn extracts_escaped_json_strings() {
        let raw = r#"{"type": "set_layout", "layout": "sidebar"}"#;
        assert_eq!(extract_json_string(raw, "type").as_deref(), Some("set_layout"));
        assert_eq!(extract_json_string(raw, "layout").as_deref(), Some("sidebar"));
        assert_eq!(extract_json_string(raw, "missing"), None);
    }
}
