use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

const OPEN_FILE_EVENT: &str = "rikuy://open-file";
const MAX_PROJECT_FILES: usize = 2_000;
const MAX_PROJECT_TOTAL_BYTES: u64 = 50 * 1024 * 1024;
const MAX_SINGLE_FILE_BYTES: u64 = 50 * 1024 * 1024;
const MAX_DIR_DEPTH: usize = 16;

const SUPPORTED_OPEN_EXTS: &[&str] = &[
    "tex", "bib", "zip", "docx", "sty", "cls", "bst", "ltx", "dtx", "ins",
];

const TEXT_EXTS: &[&str] = &[
    "tex", "ltx", "bib", "bst", "sty", "cls", "def", "clo", "cfg", "dtx", "ins", "fd", "bbx",
    "cbx", "lbx", "tikz", "pgf", "txt", "md", "csv", "tsv", "json", "yaml", "yml", "xml",
    "latexmkrc",
];

const SKIP_DIRS: &[&str] = &[".git", "node_modules", "__MACOSX", "target", ".DS_Store"];

#[derive(Default)]
struct PendingOpenFiles(Mutex<Vec<String>>);

#[derive(Serialize)]
struct DesktopInfo {
    version: &'static str,
    platform: &'static str,
    arch: &'static str,
}

#[derive(Serialize)]
struct ProjectFileEntry {
    path: String,
    size: u64,
    is_text: bool,
    content: Option<String>,
    base64: Option<String>,
}

#[derive(Serialize)]
struct ProjectDirListing {
    root: String,
    name: String,
    files: Vec<ProjectFileEntry>,
    truncated: bool,
}

#[derive(Serialize)]
struct SystemTexInfo {
    available: bool,
    pdflatex: Option<String>,
    xelatex: Option<String>,
    lualatex: Option<String>,
    bibtex: Option<String>,
    biber: Option<String>,
    searched: Vec<String>,
}

fn is_supported_open_file(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|ext| SUPPORTED_OPEN_EXTS.iter().any(|s| s.eq_ignore_ascii_case(ext)))
        .unwrap_or(false)
}

fn is_text_path(path: &Path) -> bool {
    if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
        if name.eq_ignore_ascii_case(".latexmkrc") || name.eq_ignore_ascii_case("latexmkrc") {
            return true;
        }
    }
    path.extension()
        .and_then(|e| e.to_str())
        .map(|ext| TEXT_EXTS.iter().any(|s| s.eq_ignore_ascii_case(ext)))
        .unwrap_or(false)
}

fn is_hidden_entry(name: &str) -> bool {
    if name == ".latexmkrc" || name == ".keep" || name == ".gitkeep" {
        return false;
    }
    name.starts_with('.') || SKIP_DIRS.iter().any(|s| s.eq_ignore_ascii_case(name))
}

fn extract_open_file_args(argv: &[String], cwd: Option<&str>) -> Vec<String> {
    let mut out = Vec::new();
    let mut seen = HashSet::new();
    for arg in argv.iter().skip(1) {
        if arg.is_empty() || arg.starts_with('-') {
            continue;
        }
        let raw = PathBuf::from(arg);
        let candidate = if raw.is_absolute() {
            raw
        } else if let Some(base) = cwd {
            Path::new(base).join(raw)
        } else {
            raw
        };
        if !is_supported_open_file(&candidate) {
            continue;
        }
        let resolved = fs::canonicalize(&candidate).unwrap_or(candidate);
        let s = resolved.to_string_lossy().into_owned();
        if seen.insert(s.clone()) {
            out.push(s);
        }
    }
    out
}

#[cfg(any(target_os = "macos", target_os = "ios"))]
fn extract_opened_urls(urls: &[tauri::Url]) -> Vec<String> {
    let mut out = Vec::new();
    let mut seen = HashSet::new();
    for url in urls {
        if let Ok(path) = url.to_file_path() {
            if is_supported_open_file(&path) {
                let s = path.to_string_lossy().into_owned();
                if seen.insert(s.clone()) {
                    out.push(s);
                }
            }
        }
    }
    out
}

fn focus_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

fn enqueue_and_emit_open_files(app: &AppHandle, paths: Vec<String>) {
    if paths.is_empty() {
        return;
    }
    if let Some(state) = app.try_state::<PendingOpenFiles>() {
        if let Ok(mut pending) = state.0.lock() {
            for p in &paths {
                if !pending.contains(p) {
                    pending.push(p.clone());
                }
            }
        }
    }
    let _ = app.emit(OPEN_FILE_EVENT, &paths);
    focus_main_window(app);
}

fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((n >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((n >> 12) & 0x3f) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((n >> 6) & 0x3f) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(n & 0x3f) as usize] as char
        } else {
            '='
        });
    }
    out
}

fn collect_project_dir(
    root: &Path,
    dir: &Path,
    depth: usize,
    total_bytes: &mut u64,
    files: &mut Vec<ProjectFileEntry>,
    truncated: &mut bool,
) -> Result<(), String> {
    if depth > MAX_DIR_DEPTH {
        *truncated = true;
        return Ok(());
    }
    let mut entries: Vec<_> = fs::read_dir(dir)
        .map_err(|e| format!("failed to read directory {}: {e}", dir.display()))?
        .filter_map(|res| res.ok())
        .collect();
    entries.sort_by_key(|e| e.file_name());

    for entry in entries {
        if files.len() >= MAX_PROJECT_FILES || *total_bytes >= MAX_PROJECT_TOTAL_BYTES {
            *truncated = true;
            break;
        }
        let name = entry.file_name().to_string_lossy().into_owned();
        if is_hidden_entry(&name) {
            continue;
        }
        let path = entry.path();
        let meta = match fs::symlink_metadata(&path) {
            Ok(m) => m,
            Err(_) => continue,
        };
        if meta.file_type().is_symlink() {
            continue;
        }
        if meta.is_dir() {
            collect_project_dir(root, &path, depth + 1, total_bytes, files, truncated)?;
            continue;
        }
        if !meta.is_file() {
            continue;
        }
        let size = meta.len();
        if size > MAX_SINGLE_FILE_BYTES || *total_bytes + size > MAX_PROJECT_TOTAL_BYTES {
            *truncated = true;
            continue;
        }
        let rel = match path.strip_prefix(root) {
            Ok(r) => r
                .components()
                .map(|c| c.as_os_str().to_string_lossy())
                .collect::<Vec<_>>()
                .join("/"),
            Err(_) => continue,
        };
        let bytes = match fs::read(&path) {
            Ok(b) => b,
            Err(_) => continue,
        };
        *total_bytes += bytes.len() as u64;
        if is_text_path(&path) {
            match String::from_utf8(bytes) {
                Ok(text) if !text.contains('\0') => {
                    files.push(ProjectFileEntry {
                        path: rel,
                        size,
                        is_text: true,
                        content: Some(text),
                        base64: None,
                    });
                }
                Ok(text) => {
                    files.push(ProjectFileEntry {
                        path: rel,
                        size,
                        is_text: false,
                        content: None,
                        base64: Some(encode_base64(text.as_bytes())),
                    });
                }
                Err(e) => {
                    files.push(ProjectFileEntry {
                        path: rel,
                        size,
                        is_text: false,
                        content: None,
                        base64: Some(encode_base64(&e.into_bytes())),
                    });
                }
            }
        } else {
            files.push(ProjectFileEntry {
                path: rel,
                size,
                is_text: false,
                content: None,
                base64: Some(encode_base64(&bytes)),
            });
        }
    }
    Ok(())
}

fn push_unique_dir(dirs: &mut Vec<PathBuf>, seen: &mut HashSet<PathBuf>, dir: PathBuf) {
    if dir.is_dir() && seen.insert(dir.clone()) {
        dirs.push(dir);
    }
}

fn collect_texlive_bins(base: &Path, dirs: &mut Vec<PathBuf>, seen: &mut HashSet<PathBuf>) {
    let Ok(years) = fs::read_dir(base) else {
        return;
    };
    let mut year_dirs: Vec<PathBuf> = years
        .filter_map(|e| e.ok())
        .map(|e| e.path())
        .filter(|p| p.is_dir())
        .collect();
    year_dirs.sort();
    year_dirs.reverse();
    for year in year_dirs {
        let bin = year.join("bin");
        if let Ok(arches) = fs::read_dir(&bin) {
            for arch in arches.filter_map(|e| e.ok()) {
                push_unique_dir(dirs, seen, arch.path());
            }
        }
    }
}

fn tex_search_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    let mut seen = HashSet::new();

    if let Some(path_var) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&path_var) {
            push_unique_dir(&mut dirs, &mut seen, dir);
        }
    }

    #[cfg(target_os = "macos")]
    {
        push_unique_dir(&mut dirs, &mut seen, PathBuf::from("/Library/TeX/texbin"));
        push_unique_dir(&mut dirs, &mut seen, PathBuf::from("/opt/homebrew/bin"));
        push_unique_dir(&mut dirs, &mut seen, PathBuf::from("/usr/local/bin"));
        collect_texlive_bins(Path::new("/usr/local/texlive"), &mut dirs, &mut seen);
    }

    #[cfg(target_os = "linux")]
    {
        collect_texlive_bins(Path::new("/usr/local/texlive"), &mut dirs, &mut seen);
        push_unique_dir(&mut dirs, &mut seen, PathBuf::from("/usr/local/bin"));
        push_unique_dir(&mut dirs, &mut seen, PathBuf::from("/usr/bin"));
    }

    #[cfg(target_os = "windows")]
    {
        collect_texlive_bins(Path::new(r"C:\texlive"), &mut dirs, &mut seen);
        push_unique_dir(
            &mut dirs,
            &mut seen,
            PathBuf::from(r"C:\Program Files\MiKTeX\miktex\bin\x64"),
        );
        if let Some(local) = std::env::var_os("LOCALAPPDATA") {
            push_unique_dir(
                &mut dirs,
                &mut seen,
                PathBuf::from(local).join(r"Programs\MiKTeX\miktex\bin\x64"),
            );
        }
    }

    dirs
}

fn find_binary_in_dirs(name: &str, dirs: &[PathBuf]) -> Option<String> {
    let exe_name = if cfg!(target_os = "windows") {
        format!("{name}.exe")
    } else {
        name.to_string()
    };
    for dir in dirs {
        let candidate = dir.join(&exe_name);
        if candidate.is_file() {
            return Some(candidate.to_string_lossy().into_owned());
        }
    }
    None
}

#[tauri::command]
fn rikuy_desktop_info() -> DesktopInfo {
    DesktopInfo {
        version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        arch: std::env::consts::ARCH,
    }
}

#[tauri::command]
fn take_pending_open_files(state: tauri::State<'_, PendingOpenFiles>) -> Vec<String> {
    match state.0.lock() {
        Ok(mut pending) => std::mem::take(&mut *pending),
        Err(_) => Vec::new(),
    }
}

#[tauri::command]
fn read_project_dir(root: String) -> Result<ProjectDirListing, String> {
    let raw = PathBuf::from(&root);
    if !raw.is_dir() {
        return Err(format!("not a directory: {root}"));
    }
    let canonical = fs::canonicalize(&raw).map_err(|e| format!("cannot resolve directory: {e}"))?;
    let name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| "project".to_string());
    let mut total_bytes = 0u64;
    let mut files = Vec::new();
    let mut truncated = false;
    collect_project_dir(&canonical, &canonical, 0, &mut total_bytes, &mut files, &mut truncated)?;
    Ok(ProjectDirListing {
        root: canonical.to_string_lossy().into_owned(),
        name,
        files,
        truncated,
    })
}

#[tauri::command]
fn read_text_file(path: String) -> Result<String, String> {
    let p = Path::new(&path);
    let meta = fs::metadata(p).map_err(|e| format!("cannot stat file: {e}"))?;
    if !meta.is_file() {
        return Err(format!("not a regular file: {path}"));
    }
    if meta.len() > MAX_SINGLE_FILE_BYTES {
        return Err(format!("file exceeds {} MiB limit", MAX_SINGLE_FILE_BYTES / (1024 * 1024)));
    }
    fs::read_to_string(p).map_err(|e| format!("failed to read text file: {e}"))
}

#[tauri::command]
fn read_binary_file(path: String) -> Result<String, String> {
    let p = Path::new(&path);
    let meta = fs::metadata(p).map_err(|e| format!("cannot stat file: {e}"))?;
    if !meta.is_file() {
        return Err(format!("not a regular file: {path}"));
    }
    if meta.len() > MAX_SINGLE_FILE_BYTES {
        return Err(format!("file exceeds {} MiB limit", MAX_SINGLE_FILE_BYTES / (1024 * 1024)));
    }
    let bytes = fs::read(p).map_err(|e| format!("failed to read file: {e}"))?;
    Ok(encode_base64(&bytes))
}

#[tauri::command]
fn write_text_file_atomic(path: String, content: String) -> Result<(), String> {
    let target = Path::new(&path);
    let parent = target
        .parent()
        .ok_or_else(|| format!("target path has no parent directory: {path}"))?;
    if !parent.is_dir() {
        return Err(format!("parent directory does not exist: {}", parent.display()));
    }
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let tmp_name = format!(".rikuy-tmp-{}-{nanos}", std::process::id());
    let tmp_path = parent.join(tmp_name);

    let write_res = (|| -> std::io::Result<()> {
        let mut f = fs::File::create(&tmp_path)?;
        f.write_all(content.as_bytes())?;
        f.sync_all()?;
        Ok(())
    })();
    if let Err(e) = write_res {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("failed to write temporary file: {e}"));
    }

    if let Err(first_err) = fs::rename(&tmp_path, target) {
        #[cfg(target_os = "windows")]
        {
            if target.exists() {
                let _ = fs::remove_file(target);
                if fs::rename(&tmp_path, target).is_ok() {
                    return Ok(());
                }
            }
        }
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("failed to replace target file atomically: {first_err}"));
    }
    Ok(())
}

#[tauri::command]
async fn pick_project_dir(app: AppHandle) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        match app
            .dialog()
            .file()
            .set_title("Open LaTeX Project Folder")
            .blocking_pick_folder()
        {
            Some(fp) => fp
                .into_path()
                .map(|p| Some(p.to_string_lossy().into_owned()))
                .map_err(|e| e.to_string()),
            None => Ok(None),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn pick_open_file(app: AppHandle) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        match app
            .dialog()
            .file()
            .set_title("Open Document")
            .add_filter("Rikuy Documents", &["tex", "bib", "zip", "docx"])
            .blocking_pick_file()
        {
            Some(fp) => fp
                .into_path()
                .map(|p| Some(p.to_string_lossy().into_owned()))
                .map_err(|e| e.to_string()),
            None => Ok(None),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn pick_save_file(app: AppHandle, default_name: Option<String>) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut builder = app
            .dialog()
            .file()
            .set_title("Save File")
            .add_filter("LaTeX Source", &["tex", "bib"]);
        if let Some(name) = default_name.filter(|s| !s.is_empty()) {
            builder = builder.set_file_name(&name);
        }
        match builder.blocking_save_file() {
            Some(fp) => fp
                .into_path()
                .map(|p| Some(p.to_string_lossy().into_owned()))
                .map_err(|e| e.to_string()),
            None => Ok(None),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn set_window_dirty_title(window: WebviewWindow, title: String, dirty: bool) -> Result<(), String> {
    let base = if title.trim().is_empty() {
        "Rikuy".to_string()
    } else if title.contains("Rikuy") {
        title
    } else {
        format!("{title} — Rikuy")
    };
    let formatted = if dirty { format!("● {base}") } else { base };
    window.set_title(&formatted).map_err(|e| e.to_string())
}

#[tauri::command]
fn detect_system_tex() -> SystemTexInfo {
    let dirs = tex_search_dirs();
    let pdflatex = find_binary_in_dirs("pdflatex", &dirs);
    let xelatex = find_binary_in_dirs("xelatex", &dirs);
    let lualatex = find_binary_in_dirs("lualatex", &dirs);
    let bibtex = find_binary_in_dirs("bibtex", &dirs);
    let biber = find_binary_in_dirs("biber", &dirs);
    let available = pdflatex.is_some() || xelatex.is_some() || lualatex.is_some();
    let searched = dirs
        .iter()
        .map(|d| d.to_string_lossy().into_owned())
        .collect();
    SystemTexInfo {
        available,
        pdflatex,
        xelatex,
        lualatex,
        bibtex,
        biber,
        searched,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .manage(PendingOpenFiles::default())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init());

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
        let paths = extract_open_file_args(&argv, Some(&cwd));
        if !paths.is_empty() {
            enqueue_and_emit_open_files(app, paths);
        } else {
            focus_main_window(app);
        }
    }));

    let app = builder
        .setup(|app| {
            let argv: Vec<String> = std::env::args().collect();
            let cwd = std::env::current_dir()
                .ok()
                .map(|p| p.to_string_lossy().into_owned());
            let initial = extract_open_file_args(&argv, cwd.as_deref());
            if !initial.is_empty() {
                if let Ok(mut pending) = app.state::<PendingOpenFiles>().0.lock() {
                    for p in initial {
                        if !pending.contains(&p) {
                            pending.push(p);
                        }
                    }
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            rikuy_desktop_info,
            take_pending_open_files,
            read_project_dir,
            read_text_file,
            read_binary_file,
            write_text_file_atomic,
            pick_project_dir,
            pick_open_file,
            pick_save_file,
            set_window_dirty_title,
            detect_system_tex,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Rikuy desktop");

    app.run(|app_handle, event| {
        let _ = app_handle;
        let _ = event;
        #[cfg(any(target_os = "macos", target_os = "ios"))]
        if let tauri::RunEvent::Opened { urls } = event {
            let paths = extract_opened_urls(&urls);
            if !paths.is_empty() {
                enqueue_and_emit_open_files(app_handle, paths);
            }
        }
    });
}
