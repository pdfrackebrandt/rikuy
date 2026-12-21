use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, RecvTimeoutError, Sender};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

pub const PROJECT_CHANGED_EVENT: &str = "rikuy://project-changed";
const DEBOUNCE_MS: u64 = 180;

const WATCHED_EXTS: &[&str] = &[
    "tex", "ltx", "bib", "bst", "sty", "cls", "def", "clo", "cfg", "dtx", "ins", "fd", "bbx",
    "cbx", "lbx", "tikz", "pgf", "png", "jpg", "jpeg", "gif", "webp", "svg", "pdf", "eps", "csv",
    "tsv", "txt", "md", "latexmkrc",
];

const IGNORED_DIRS: &[&str] = &[".git", "node_modules", "__MACOSX", "target"];

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ProjectChangedEvent {
    pub root: String,
    pub paths: Vec<String>,
    pub kind: String,
}

struct ActiveWatcher {
    _watcher: RecommendedWatcher,
    stop_tx: Sender<()>,
    _root: PathBuf,
}

#[derive(Default)]
pub struct ProjectWatcherState(Mutex<Option<ActiveWatcher>>);

fn is_ignored_path(root: &Path, path: &Path) -> bool {
    let rel = match path.strip_prefix(root) {
        Ok(r) => r,
        Err(_) => return true,
    };

    for comp in rel.components() {
        let name = comp.as_os_str().to_string_lossy();
        // Ignore Rikuy's own atomic save temp files and VCS/build directories.
        if name.starts_with(".rikuy-tmp-") {
            return true;
        }
        if IGNORED_DIRS.iter().any(|d| d.eq_ignore_ascii_case(&name)) {
            return true;
        }
        if name == ".DS_Store" || name.ends_with('~') || name.ends_with(".swp") || name.ends_with(".tmp") {
            return true;
        }
    }

    if let Some(fname) = rel.file_name().and_then(|n| n.to_str()) {
        if fname.eq_ignore_ascii_case(".latexmkrc") || fname.eq_ignore_ascii_case("latexmkrc") {
            return false;
        }
        if fname.starts_with('.') {
            return true;
        }
    }

    match rel.extension().and_then(|e| e.to_str()) {
        Some(ext) => !WATCHED_EXTS.iter().any(|w| w.eq_ignore_ascii_case(ext)),
        None => true,
    }
}

fn event_kind_label(kind: &EventKind) -> Option<&'static str> {
    match kind {
        EventKind::Create(_) => Some("create"),
        EventKind::Modify(_) => Some("modify"),
        EventKind::Remove(_) => Some("remove"),
        _ => None,
    }
}

fn rel_string(root: &Path, path: &Path) -> Option<String> {
    let rel = path.strip_prefix(root).ok()?;
    let joined = rel
        .components()
        .map(|c| c.as_os_str().to_string_lossy())
        .collect::<Vec<_>>()
        .join("/");
    if joined.is_empty() {
        None
    } else {
        Some(joined)
    }
}

pub fn stop_watching(state: &ProjectWatcherState) -> Result<(), String> {
    let mut guard = state
        .0
        .lock()
        .map_err(|_| "watcher state lock poisoned".to_string())?;
    if let Some(active) = guard.take() {
        let _ = active.stop_tx.send(());
        drop(active._watcher);
    }
    Ok(())
}

pub fn start_watching(
    app: AppHandle,
    state: &ProjectWatcherState,
    root: String,
) -> Result<String, String> {
    let raw = PathBuf::from(&root);
    if !raw.is_dir() {
        return Err(format!("not a directory: {root}"));
    }
    let canonical = fs::canonicalize(&raw).map_err(|e| format!("cannot resolve directory: {e}"))?;

    // Stop any previous watcher before starting a new one.
    stop_watching(state)?;

    let (ev_tx, ev_rx) = mpsc::channel::<notify::Result<Event>>();
    let (stop_tx, stop_rx) = mpsc::channel::<()>();

    let mut watcher = RecommendedWatcher::new(
        move |res| {
            let _ = ev_tx.send(res);
        },
        Config::default(),
    )
    .map_err(|e| format!("failed to initialize filesystem watcher: {e}"))?;

    watcher
        .watch(&canonical, RecursiveMode::Recursive)
        .map_err(|e| format!("failed to watch directory {}: {e}", canonical.display()))?;

    let root_for_thread = canonical.clone();
    let root_str = canonical.to_string_lossy().into_owned();
    let root_str_for_thread = root_str.clone();

    thread::spawn(move || {
        let debounce = Duration::from_millis(DEBOUNCE_MS);
        let mut pending_paths: BTreeSet<String> = BTreeSet::new();
        let mut pending_kind: Option<&'static str> = None;
        let mut last_event_at: Option<Instant> = None;

        loop {
            if stop_rx.try_recv().is_ok() {
                break;
            }
            let wait = if last_event_at.is_some() {
                Duration::from_millis(50)
            } else {
                Duration::from_millis(200)
            };

            match ev_rx.recv_timeout(wait) {
                Ok(Ok(event)) => {
                    if let Some(kind_label) = event_kind_label(&event.kind) {
                        let mut matched = false;
                        for p in &event.paths {
                            if is_ignored_path(&root_for_thread, p) {
                                continue;
                            }
                            if let Some(rel) = rel_string(&root_for_thread, p) {
                                pending_paths.insert(rel);
                                matched = true;
                            }
                        }
                        if matched {
                            pending_kind = match pending_kind {
                                None => Some(kind_label),
                                Some(prev) if prev == kind_label => Some(prev),
                                Some(_) => Some("mixed"),
                            };
                            last_event_at = Some(Instant::now());
                        }
                    }
                }
                Ok(Err(_)) => {}
                Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => break,
            }

            if let Some(at) = last_event_at {
                if at.elapsed() >= debounce && !pending_paths.is_empty() {
                    let payload = ProjectChangedEvent {
                        root: root_str_for_thread.clone(),
                        paths: pending_paths.iter().cloned().collect(),
                        kind: pending_kind.unwrap_or("modify").to_string(),
                    };
                    let _ = app.emit(PROJECT_CHANGED_EVENT, &payload);
                    pending_paths.clear();
                    pending_kind = None;
                    last_event_at = None;
                }
            }
        }
    });

    let mut guard = state
        .0
        .lock()
        .map_err(|_| "watcher state lock poisoned".to_string())?;
    *guard = Some(ActiveWatcher {
        _watcher: watcher,
        stop_tx,
        _root: canonical,
    });

    Ok(root_str)
}
