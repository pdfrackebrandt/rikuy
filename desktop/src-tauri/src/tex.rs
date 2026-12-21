use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::io::Read;
use std::path::{Component, Path, PathBuf};
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

const DEFAULT_TIMEOUT_MS: u64 = 60_000;
const MAX_TIMEOUT_MS: u64 = 300_000;
const MAX_LOG_BYTES: usize = 2 * 1024 * 1024;
const MAX_PDF_BYTES: u64 = 100 * 1024 * 1024;

#[derive(Serialize, Clone)]
pub struct SystemTexInfo {
    pub available: bool,
    pub pdflatex: Option<String>,
    pub xelatex: Option<String>,
    pub lualatex: Option<String>,
    pub bibtex: Option<String>,
    pub biber: Option<String>,
    pub searched: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompileTexResult {
    pub available: bool,
    pub ok: bool,
    pub pdf_base64: Option<String>,
    pub log: String,
    pub synctex_path: Option<String>,
    pub engine: String,
    pub elapsed_ms: u64,
    pub timed_out: bool,
    pub exit_code: Option<i32>,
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

pub fn tex_search_dirs() -> Vec<PathBuf> {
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

pub fn detect_system_tex_info() -> SystemTexInfo {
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

struct ProcessOutput {
    exit_code: Option<i32>,
    timed_out: bool,
    stdout: String,
    stderr: String,
}

fn run_with_timeout(
    bin: &str,
    args: &[String],
    cwd: &Path,
    deadline: Instant,
) -> Result<ProcessOutput, String> {
    let mut cmd = Command::new(bin);
    cmd.args(args)
        .current_dir(cwd)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("failed to spawn {bin}: {e}"))?;

    let stdout_pipe = child.stdout.take();
    let stderr_pipe = child.stderr.take();

    let out_handle = thread::spawn(move || {
        let mut buf = Vec::new();
        if let Some(mut p) = stdout_pipe {
            let _ = p.take(MAX_LOG_BYTES as u64).read_to_end(&mut buf);
        }
        String::from_utf8_lossy(&buf).into_owned()
    });
    let err_handle = thread::spawn(move || {
        let mut buf = Vec::new();
        if let Some(mut p) = stderr_pipe {
            let _ = p.take(MAX_LOG_BYTES as u64).read_to_end(&mut buf);
        }
        String::from_utf8_lossy(&buf).into_owned()
    });

    let mut timed_out = false;
    let status = loop {
        match child.try_wait() {
            Ok(Some(st)) => break Some(st),
            Ok(None) => {
                if Instant::now() >= deadline {
                    timed_out = true;
                    let _ = child.kill();
                    let _ = child.wait();
                    break None;
                }
                thread::sleep(Duration::from_millis(25));
            }
            Err(e) => {
                let _ = child.kill();
                return Err(format!("error waiting for {bin}: {e}"));
            }
        }
    };

    let stdout = out_handle.join().unwrap_or_default();
    let stderr = err_handle.join().unwrap_or_default();

    Ok(ProcessOutput {
        exit_code: status.and_then(|s| s.code()),
        timed_out,
        stdout,
        stderr,
    })
}

fn validate_relative_main_file(project_dir: &Path, main_file: &str) -> Result<(PathBuf, String), String> {
    let trimmed = main_file.trim();
    if trimmed.is_empty() {
        return Err("main_file must not be empty".to_string());
    }
    if trimmed.starts_with('-') {
        return Err("main_file must not start with '-'".to_string());
    }
    let rel = Path::new(trimmed);
    if rel.is_absolute() {
        return Err("main_file must be relative to project_dir".to_string());
    }
    for comp in rel.components() {
        match comp {
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err("main_file must stay inside project_dir".to_string());
            }
            _ => {}
        }
    }
    let joined = project_dir.join(rel);
    let canonical = fs::canonicalize(&joined)
        .map_err(|e| format!("cannot resolve main_file {trimmed}: {e}"))?;
    if !canonical.starts_with(project_dir) {
        return Err("main_file escapes project_dir".to_string());
    }
    if !canonical.is_file() {
        return Err(format!("main_file is not a regular file: {trimmed}"));
    }
    let rel_str = rel
        .components()
        .map(|c| c.as_os_str().to_string_lossy())
        .collect::<Vec<_>>()
        .join("/");
    Ok((canonical, rel_str))
}

fn build_tex_args(main_rel: &str, allow_shell_escape: bool) -> Vec<String> {
    let mut args = vec![
        "--interaction=nonstopmode".to_string(),
        "--synctex=1".to_string(),
    ];
    // Enforce --no-shell-escape by default to match web Rikuy's security model.
    // Only allow --shell-escape when explicitly opted in by the caller.
    if allow_shell_escape {
        args.push("--shell-escape".to_string());
    } else {
        args.push("--no-shell-escape".to_string());
    }
    args.push(main_rel.to_string());
    args
}

fn select_engine(info: &SystemTexInfo, requested: Option<&str>) -> Result<(String, Option<String>), String> {
    let pick = match requested.map(|s| s.trim().to_ascii_lowercase()) {
        None => {
            if info.pdflatex.is_some() {
                "pdflatex".to_string()
            } else if info.xelatex.is_some() {
                "xelatex".to_string()
            } else if info.lualatex.is_some() {
                "lualatex".to_string()
            } else {
                "pdflatex".to_string()
            }
        }
        Some(ref e) if e.is_empty() => {
            if info.pdflatex.is_some() {
                "pdflatex".to_string()
            } else if info.xelatex.is_some() {
                "xelatex".to_string()
            } else if info.lualatex.is_some() {
                "lualatex".to_string()
            } else {
                "pdflatex".to_string()
            }
        }
        Some(e) if e == "pdflatex" || e == "xelatex" || e == "lualatex" => e,
        Some(other) => {
            return Err(format!(
                "unsupported TeX engine '{other}' (expected pdflatex, xelatex, or lualatex)"
            ));
        }
    };

    let bin = match pick.as_str() {
        "pdflatex" => info.pdflatex.clone(),
        "xelatex" => info.xelatex.clone(),
        "lualatex" => info.lualatex.clone(),
        _ => None,
    };
    Ok((pick, bin))
}

fn aux_needs_bibtex(aux_path: &Path) -> bool {
    let Ok(content) = fs::read_to_string(aux_path) else {
        return false;
    };
    content.contains("\\citation{") && content.contains("\\bibdata{")
}

fn log_needs_rerun(log: &str) -> bool {
    log.contains("Rerun to get cross-references right")
        || log.contains("Label(s) may have changed")
        || log.contains("Please rerun LaTeX")
}

fn truncate_log(mut s: String) -> String {
    if s.len() > MAX_LOG_BYTES {
        let mut cut = MAX_LOG_BYTES;
        while cut > 0 && !s.is_char_boundary(cut) {
            cut -= 1;
        }
        s.truncate(cut);
        s.push_str("\n... [log truncated]");
    }
    s
}

pub fn compile_native_tex_sync(
    project_dir: String,
    main_file: String,
    engine: Option<String>,
    allow_shell_escape: Option<bool>,
    run_bib: Option<bool>,
    timeout_ms: Option<u64>,
) -> Result<CompileTexResult, String> {
    let started = Instant::now();
    let info = detect_system_tex_info();
    let (engine_name, engine_bin_opt) = select_engine(&info, engine.as_deref())?;

    let Some(engine_bin) = engine_bin_opt else {
        return Ok(CompileTexResult {
            available: false,
            ok: false,
            pdf_base64: None,
            log: format!("System TeX engine '{engine_name}' not found; fall back to bundled Wasm TeX."),
            synctex_path: None,
            engine: engine_name,
            elapsed_ms: started.elapsed().as_millis() as u64,
            timed_out: false,
            exit_code: None,
        });
    };

    let raw_dir = PathBuf::from(&project_dir);
    if !raw_dir.is_dir() {
        return Err(format!("project_dir is not a directory: {project_dir}"));
    }
    let canonical_dir = fs::canonicalize(&raw_dir)
        .map_err(|e| format!("cannot resolve project_dir: {e}"))?;
    let (_main_abs, main_rel) = validate_relative_main_file(&canonical_dir, &main_file)?;

    let stem = Path::new(&main_rel)
        .file_stem()
        .and_then(|s| s.to_str())
        .ok_or_else(|| format!("cannot determine file stem for {main_rel}"))?
        .to_string();

    let timeout = Duration::from_millis(
        timeout_ms
            .unwrap_or(DEFAULT_TIMEOUT_MS)
            .clamp(1_000, MAX_TIMEOUT_MS),
    );
    let deadline = started + timeout;

    let shell_escape = allow_shell_escape.unwrap_or(false);
    let tex_args = build_tex_args(&main_rel, shell_escape);

    let mut combined_log = String::new();
    let mut last_out = run_with_timeout(&engine_bin, &tex_args, &canonical_dir, deadline)?;
    combined_log.push_str(&last_out.stdout);
    if !last_out.stderr.is_empty() {
        combined_log.push('\n');
        combined_log.push_str(&last_out.stderr);
    }

    let mut ran_bib = false;
    if !last_out.timed_out && run_bib.unwrap_or(true) && Instant::now() < deadline {
        let bcf_path = canonical_dir.join(format!("{stem}.bcf"));
        let aux_path = canonical_dir.join(format!("{stem}.aux"));

        if bcf_path.is_file() {
            if let Some(ref biber_bin) = info.biber {
                let bib_out = run_with_timeout(
                    biber_bin,
                    &[stem.clone()],
                    &canonical_dir,
                    deadline,
                )?;
                combined_log.push_str("\n--- biber ---\n");
                combined_log.push_str(&bib_out.stdout);
                if !bib_out.stderr.is_empty() {
                    combined_log.push('\n');
                    combined_log.push_str(&bib_out.stderr);
                }
                ran_bib = true;
                if bib_out.timed_out {
                    last_out.timed_out = true;
                }
            }
        } else if aux_needs_bibtex(&aux_path) {
            if let Some(ref bibtex_bin) = info.bibtex {
                let bib_out = run_with_timeout(
                    bibtex_bin,
                    &[stem.clone()],
                    &canonical_dir,
                    deadline,
                )?;
                combined_log.push_str("\n--- bibtex ---\n");
                combined_log.push_str(&bib_out.stdout);
                if !bib_out.stderr.is_empty() {
                    combined_log.push('\n');
                    combined_log.push_str(&bib_out.stderr);
                }
                ran_bib = true;
                if bib_out.timed_out {
                    last_out.timed_out = true;
                }
            }
        }
    }

    // Run follow-up TeX pass(es) if bibliography ran or cross-references need stabilization.
    let extra_passes = if ran_bib {
        2
    } else if log_needs_rerun(&combined_log) {
        1
    } else {
        0
    };
    for _ in 0..extra_passes {
        if last_out.timed_out || Instant::now() >= deadline {
            break;
        }
        let pass_out = run_with_timeout(&engine_bin, &tex_args, &canonical_dir, deadline)?;
        combined_log.push_str("\n--- rerun ---\n");
        combined_log.push_str(&pass_out.stdout);
        if !pass_out.stderr.is_empty() {
            combined_log.push('\n');
            combined_log.push_str(&pass_out.stderr);
        }
        last_out = pass_out;
        if !log_needs_rerun(&last_out.stdout) && !ran_bib {
            break;
        }
    }

    let pdf_path = canonical_dir.join(format!("{stem}.pdf"));
    let pdf_base64 = if !last_out.timed_out && pdf_path.is_file() {
        let meta = fs::metadata(&pdf_path).ok();
        if meta.map(|m| m.len() <= MAX_PDF_BYTES).unwrap_or(false) {
            fs::read(&pdf_path).ok().map(|b| crate::encode_base64(&b))
        } else {
            None
        }
    } else {
        None
    };

    let synctex_gz = canonical_dir.join(format!("{stem}.synctex.gz"));
    let synctex_plain = canonical_dir.join(format!("{stem}.synctex"));
    let synctex_path = if synctex_gz.is_file() {
        Some(synctex_gz.to_string_lossy().into_owned())
    } else if synctex_plain.is_file() {
        Some(synctex_plain.to_string_lossy().into_owned())
    } else {
        None
    };

    let log_file = canonical_dir.join(format!("{stem}.log"));
    let final_log = if combined_log.trim().is_empty() {
        fs::read_to_string(&log_file).unwrap_or_default()
    } else {
        combined_log
    };

    let ok = !last_out.timed_out && last_out.exit_code == Some(0) && pdf_base64.is_some();

    Ok(CompileTexResult {
        available: true,
        ok,
        pdf_base64,
        log: truncate_log(final_log),
        synctex_path,
        engine: engine_name,
        elapsed_ms: started.elapsed().as_millis() as u64,
        timed_out: last_out.timed_out,
        exit_code: last_out.exit_code,
    })
}
