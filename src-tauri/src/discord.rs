//! Tells the Discord client on this PC that DLAZ is running, so the activity shows
//! the registered app name and icon instead of an unknown-app placeholder.
//! Only talks to Discord's local pipe, and only while the setting is on (the default).

use serde_json::{json, Value};
use std::io::{self, Read, Write};
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// Public ID of the "DLAZ - Deadlock Analyzer" app in the Discord Developer Portal (not a secret).
const DISCORD_APP_ID: &str = "499512365092438017";
/// How often the activity is sent again. This also notices a Discord that was started or restarted later.
const REFRESH_INTERVAL: Duration = Duration::from_secs(15);
const MAX_FRAME_BYTES: usize = 64 * 1024;

const OP_HANDSHAKE: u32 = 0;
const OP_FRAME: u32 = 1;
const OP_CLOSE: u32 = 2;
const OP_PING: u32 = 3;
const OP_PONG: u32 = 4;

/// Handle to the background thread that owns the Discord connection.
pub struct DiscordPresence {
    sender: Mutex<Sender<bool>>,
}

impl Default for DiscordPresence {
    fn default() -> Self {
        let (sender, receiver) = channel();
        std::thread::spawn(move || run_worker(receiver));
        Self {
            sender: Mutex::new(sender),
        }
    }
}

impl DiscordPresence {
    pub fn set_enabled(&self, enabled: bool) {
        let sender = self.sender.lock().unwrap_or_else(|e| e.into_inner());
        let _ = sender.send(enabled);
    }
}

fn run_worker(receiver: Receiver<bool>) {
    let started_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let mut enabled = false;
    let mut connection = None;

    loop {
        let message = if enabled {
            receiver.recv_timeout(REFRESH_INTERVAL)
        } else {
            receiver.recv().map_err(|_| RecvTimeoutError::Disconnected)
        };
        match message {
            Ok(value) => enabled = value,
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }

        if !enabled {
            // Discord removes the activity when the pipe closes.
            connection = None;
            continue;
        }
        if connection.is_none() {
            connection = connect();
        }
        if let Some(pipe) = connection.as_mut() {
            if set_activity(pipe, std::process::id(), started_at).is_err() {
                connection = None;
            }
        }
    }
}

#[cfg(target_os = "windows")]
fn connect() -> Option<std::fs::File> {
    (0..10).find_map(|index| {
        let mut pipe = std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .open(format!(r"\\.\pipe\discord-ipc-{index}"))
            .ok()?;
        handshake(&mut pipe).ok()?;
        Some(pipe)
    })
}

#[cfg(not(target_os = "windows"))]
fn connect() -> Option<std::fs::File> {
    None
}

fn handshake<S: Read + Write>(stream: &mut S) -> io::Result<()> {
    write_frame(
        stream,
        OP_HANDSHAKE,
        json!({ "v": 1, "client_id": DISCORD_APP_ID }).to_string().as_bytes(),
    )?;
    read_reply(stream)
}

/// No image is named here, so Discord uses the app's own icon.
fn set_activity<S: Read + Write>(stream: &mut S, pid: u32, started_at: u64) -> io::Result<()> {
    let command = json!({
        "cmd": "SET_ACTIVITY",
        "args": { "pid": pid, "activity": { "timestamps": { "start": started_at } } },
        "nonce": format!("{pid}-{started_at}"),
    });
    write_frame(stream, OP_FRAME, command.to_string().as_bytes())?;
    read_reply(stream)
}

fn write_frame<S: Write>(stream: &mut S, opcode: u32, payload: &[u8]) -> io::Result<()> {
    // Discord needs the header and payload in a single write.
    let mut frame = Vec::with_capacity(8 + payload.len());
    frame.extend_from_slice(&opcode.to_le_bytes());
    frame.extend_from_slice(&(payload.len() as u32).to_le_bytes());
    frame.extend_from_slice(payload);
    stream.write_all(&frame)
}

fn read_frame<S: Read>(stream: &mut S) -> io::Result<(u32, Vec<u8>)> {
    let mut opcode = [0u8; 4];
    let mut length = [0u8; 4];
    stream.read_exact(&mut opcode)?;
    stream.read_exact(&mut length)?;
    let length = u32::from_le_bytes(length) as usize;
    if length > MAX_FRAME_BYTES {
        return Err(io::Error::new(io::ErrorKind::InvalidData, "frame too large"));
    }
    let mut payload = vec![0u8; length];
    stream.read_exact(&mut payload)?;
    Ok((u32::from_le_bytes(opcode), payload))
}

/// Waits for the answer to the last frame, answering pings that arrive before it.
fn read_reply<S: Read + Write>(stream: &mut S) -> io::Result<()> {
    loop {
        let (opcode, payload) = read_frame(stream)?;
        match opcode {
            OP_PING => write_frame(stream, OP_PONG, &payload)?,
            OP_FRAME => {
                let reply: Value = serde_json::from_slice(&payload)?;
                if reply["evt"] == "ERROR" {
                    return Err(io::Error::new(io::ErrorKind::Other, reply["data"].to_string()));
                }
                return Ok(());
            }
            OP_CLOSE => {
                return Err(io::Error::new(
                    io::ErrorKind::ConnectionAborted,
                    String::from_utf8_lossy(&payload).into_owned(),
                ))
            }
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Plays back prepared replies and records what was written, one entry per write.
    struct FakeDiscord {
        replies: io::Cursor<Vec<u8>>,
        writes: Vec<Vec<u8>>,
    }

    impl FakeDiscord {
        fn new(replies: &[(u32, &str)]) -> Self {
            let mut bytes = Vec::new();
            for (opcode, payload) in replies {
                write_frame(&mut bytes, *opcode, payload.as_bytes()).unwrap();
            }
            Self { replies: io::Cursor::new(bytes), writes: Vec::new() }
        }

        fn sent(&self, index: usize) -> (u32, Value) {
            let (opcode, payload) = read_frame(&mut self.writes[index].as_slice()).unwrap();
            (opcode, serde_json::from_slice(&payload).unwrap())
        }
    }

    impl Read for FakeDiscord {
        fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
            self.replies.read(buf)
        }
    }

    impl Write for FakeDiscord {
        fn write(&mut self, buf: &[u8]) -> io::Result<usize> {
            self.writes.push(buf.to_vec());
            Ok(buf.len())
        }
        fn flush(&mut self) -> io::Result<()> {
            Ok(())
        }
    }

    #[test]
    fn sends_app_id_then_activity_in_single_writes() {
        let mut pipe = FakeDiscord::new(&[
            (OP_FRAME, r#"{"cmd":"DISPATCH","evt":"READY"}"#),
            (OP_FRAME, r#"{"cmd":"SET_ACTIVITY","evt":null}"#),
        ]);
        handshake(&mut pipe).unwrap();
        set_activity(&mut pipe, 42, 1_700_000_000).unwrap();

        assert_eq!(pipe.writes.len(), 2);
        assert_eq!(pipe.sent(0), (OP_HANDSHAKE, json!({ "v": 1, "client_id": DISCORD_APP_ID })));
        let (opcode, command) = pipe.sent(1);
        assert_eq!(opcode, OP_FRAME);
        assert_eq!(command["cmd"], "SET_ACTIVITY");
        assert_eq!(command["args"]["pid"], 42);
        assert_eq!(command["args"]["activity"]["timestamps"]["start"], 1_700_000_000);
    }

    #[test]
    fn answers_ping_before_the_reply() {
        let mut pipe = FakeDiscord::new(&[(OP_PING, r#"{"n":1}"#), (OP_FRAME, r#"{"evt":null}"#)]);
        read_reply(&mut pipe).unwrap();
        assert_eq!(pipe.sent(0), (OP_PONG, json!({ "n": 1 })));
    }

    #[test]
    fn reports_errors_and_closed_pipes() {
        let rejected = (OP_CLOSE, r#"{"code":4000,"message":"Invalid Client ID"}"#);
        assert!(handshake(&mut FakeDiscord::new(&[rejected])).is_err());
        let error = (OP_FRAME, r#"{"evt":"ERROR","data":{"code":4000}}"#);
        assert!(set_activity(&mut FakeDiscord::new(&[error]), 1, 1).is_err());
        assert!(read_reply(&mut FakeDiscord::new(&[])).is_err());
    }
}
