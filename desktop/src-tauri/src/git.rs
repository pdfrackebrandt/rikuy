use serde::Serialize;
use std::fs;
use std::io::Read;
use std::path::{Component, Path, PathBuf};
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

const LOCAL_GIT_TIMEOUT_MS: u64 = 30_000;
const NETWORK_GIT_TIMEOUT_MS: u64 = 60_000;
const MAX_OUTPUT_BYTES: usize = 4 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatusEntry {
    pub path: String,
    pub index: String,
    pub worktree: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatusResult {
    pub available: bool,
    pub ok: bool,
    pub is_repo: bool,
    pub branch: Option<String>,
    pub ahead: u32,
    pub behind: u32,
    pub entries: Vec<GitStatusEntry>,
    pub raw: String,
    pub error: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitDiffResult {
    pub available: bool,
    pub ok: bool,
    pub diff: String,
    pub error: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitCommandResult {
    pub available: bool,
    pub ok: bool,
    pub stdout: String,
    pub stderr: String,
    pub exit_code: Option<i32>,
    pub error: Option<String>,
}

struct GitRun {
    available: bool,
    exit_code: Option<i32>,
    timed_out: bool,
    stdout: String,
    stderr: String,
    spawn_error: Option<String>,
}

fn validate_project_dir(project_dir: &str) -> Result<PathBuf, String> {
    let raw = PathBuf::from(project_dir);
    if !raw.is_dir() {
        return Err(format!("not a directory: {project_dir}"));
    }
    fs::canonicalize(&raw).map_err(|e| format!("cannot resolve directory: {e}"))
}

fn validate_git_ref_arg(name: &str, label: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err(format!("{label} must not be empty"));
    }
    if trimmed.starts_with('-') {
        return Err(format!("{label} must not start with '-'"));
    }
    if trimmed.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err(format!("{label} contains invalid characters"));
    }
    Ok(trimmed.to_string())
}

fn validate_repo_rel_path(rel: &str) -> Result<String, String> {
    let trimmed = rel.trim();
    if trimmed.is_empty() {
        return Err("path must not be empty".to_string());
    }
    if trimmed.starts_with('-') {
        return Err("path must not start with '-'".to_string());
    }
    let p = Path::new(trimmed);
    if p.is_absolute() {
        return Err("path must be relative to the repository".to_string());
    }
    for comp in p.components() {
        match comp {
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err("path must stay inside the repository".to_string());
            }
            _ => {}
        }
    }
    Ok(trimmed.to_string())
}

fn run_git(cwd: &Path, args: &[String], timeout_ms: u64) -> GitRun {
    // Always invoke git directly via Command::new("git") with explicit args — never a shell.
    let mut cmd = Command::new("git");
    cmd.args(args)
        .current_dir(cwd)
        .env("GIT_TERMINAL_PROMPT", "0")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let mut child = match cmd.spawn() {
        Ok(c) => c,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            return GitRun {
                available: false,
                exit_code: None,
                timed_out: false,
                stdout: String::new(),
                stderr: String::new(),
                spawn_error: Some("git executable not found on PATH".to_string()),
            };
        }
        Err(e) => {
            return GitRun {
                available: true,
                exit_code: None,
                timed_out: false,
                stdout: String::new(),
                stderr: String::new(),
                spawn_error: Some(format!("failed to run git: {e}")),
            };
        }
    };

    let stdout_pipe = child.stdout.take();
    let stderr_pipe = child.stderr.take();

    let out_handle = thread::spawn(move || {
        let mut buf = Vec::new();
        if let Some(mut p) = stdout_pipe {
            let _ = p.take(MAX_OUTPUT_BYTES as u64).read_to_end(&mut buf);
        }
        String::from_utf8_lossy(&buf).into_owned()
    });
    let err_handle = thread::spawn(move || {
        let mut buf = Vec::new();
        if let Some(mut p) = stderr_pipe {
            let _ = p.take(MAX_OUTPUT_BYTES as u64).read_to_end(&mut buf);
        }
        String::from_utf8_lossy(&buf).into_owned()
    });

    let deadline = Instant::now() + Duration::from_millis(timeout_ms);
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
            Err(_) => {
                let _ = child.kill();
                break None;
            }
        }
    };

    let stdout = out_handle.join().unwrap_or_default();
    let stderr = err_handle.join().unwrap_or_default();

    GitRun {
        available: true,
        exit_code: status.and_then(|s| s.code()),
        timed_out,
        stdout,
        stderr,
        spawn_error: if timed_out {
            Some(format!("git timed out after {}s", timeout_ms / 1000))
        } else {
            None
        },
    }
}

fn parse_branch_header(line: &str) -> (Option<String>, u32, u32) {
    let rest = line.strip_prefix("## ").unwrap_or("").trim();
    if rest.is_empty() {
        return (None, 0, 0);
    }
    let mut ahead = 0u32;
    let mut behind = 0u32;
    let branch_part = if let Some(idx) = rest.find(" [") {
        let meta = &rest[idx + 2..].trim_end_matches(']');
        for part in meta.split(',') {
            let p = part.trim();
            if let Some(n) = p.strip_prefix("ahead ") {
                ahead = n.trim().parse().unwrap_or(0);
            } else if let Some(n) = p.strip_prefix("behind ") {
                behind = n.trim().parse().unwrap_or(0);
            }
        }
        &rest[..idx]
    } else {
        rest
    };

    let branch = branch_part
        .split("...")
        .next()
        .unwrap_or(branch_part)
        .trim();
    let branch = branch
        .strip_prefix("No commits yet on ")
        .unwrap_or(branch);
    let branch_opt = if branch.is_empty() || branch.starts_with("HEAD (") {
        None
    } else {
        Some(branch.to_string())
    };
    (branch_opt, ahead, behind)
}

pub fn git_status_sync(project_dir: String) -> Result<GitStatusResult, String> {
    let cwd = validate_project_dir(&project_dir)?;
    let args = vec![
        "status".to_string(),
        "--porcelain=v1".to_string(),
        "--branch".to_string(),
    ];
    let run = run_git(&cwd, &args, LOCAL_GIT_TIMEOUT_MS);

    if !run.available {
        return Ok(GitStatusResult {
            available: false,
            ok: false,
            is_repo: false,
            branch: None,
            ahead: 0,
            behind: 0,
            entries: Vec::new(),
            raw: String::new(),
            error: run.spawn_error,
        });
    }

    if run.exit_code != Some(0) {
        let not_repo = run.stderr.to_ascii_lowercase().contains("not a git repository");
        return Ok(GitStatusResult {
            available: true,
            ok: false,
            is_repo: !not_repo,
            branch: None,
            ahead: 0,
            behind: 0,
            entries: Vec::new(),
            raw: run.stdout,
            error: run.spawn_error.or_else(|| {
                let err = run.stderr.trim();
                if err.is_empty() {
                    Some("git status failed".to_string())
                } else {
                    Some(err.to_string())
                }
            }),
        });
    }

    let mut branch = None;
    let mut ahead = 0u32;
    let mut behind = 0u32;
    let mut entries = Vec::new();

    for line in run.stdout.lines() {
        if line.starts_with("## ") {
            let (b, a, bh) = parse_branch_header(line);
            branch = b;
            ahead = a;
            behind = bh;
            continue;
        }
        if line.len() < 4 {
            continue;
        }
        let bytes = line.as_bytes();
        let index = (bytes[0] as char).to_string();
        let worktree = (bytes[1] as char).to_string();
        let path = line[3..].trim().to_string();
        if !path.is_empty() {
            entries.push(GitStatusEntry {
                path,
                index,
                worktree,
            });
        }
    }

    Ok(GitStatusResult {
        available: true,
        ok: true,
        is_repo: true,
        branch,
        ahead,
        behind,
        entries,
        raw: run.stdout,
        error: None,
    })
}

pub fn git_diff_sync(
    project_dir: String,
    path: Option<String>,
    staged: Option<bool>,
) -> Result<GitDiffResult, String> {
    let cwd = validate_project_dir(&project_dir)?;
    let mut args = vec!["diff".to_string()];
    if staged.unwrap_or(false) {
        args.push("--cached".to_string());
    }
    if let Some(p) = path.filter(|s| !s.trim().is_empty()) {
        let safe_p = validate_repo_rel_path(&p)?;
        args.push("--".to_string());
        args.push(safe_p);
    }

    let run = run_git(&cwd, &args, LOCAL_GIT_TIMEOUT_MS);
    if !run.available {
        return Ok(GitDiffResult {
            available: false,
            ok: false,
            diff: String::new(),
            error: run.spawn_error,
        });
    }

    let ok = !run.timed_out && run.exit_code == Some(0);
    let error = if ok {
        None
    } else {
        run.spawn_error.or_else(|| {
            let err = run.stderr.trim();
            Some(if err.is_empty() {
                "git diff failed".to_string()
            } else {
                err.to_string()
            })
        })
    };

    Ok(GitDiffResult {
        available: true,
        ok,
        diff: run.stdout,
        error,
    })
}

pub fn git_commit_sync(
    project_dir: String,
    message: String,
    paths: Option<Vec<String>>,
    stage_all: Option<bool>,
) -> Result<GitCommandResult, String> {
    let cwd = validate_project_dir(&project_dir)?;
    let msg = message.trim().to_string();
    if msg.is_empty() {
        return Err("commit message must not be empty".to_string());
    }

    if let Some(list) = paths.filter(|v| !v.is_empty()) {
        let mut add_args = vec!["add".to_string(), "--".to_string()];
        for p in list {
            add_args.push(validate_repo_rel_path(&p)?);
        }
        let add_run = run_git(&cwd, &add_args, LOCAL_GIT_TIMEOUT_MS);
        if !add_run.available || add_run.timed_out || add_run.exit_code != Some(0) {
            return Ok(GitCommandResult {
                available: add_run.available,
                ok: false,
                stdout: add_run.stdout,
                stderr: add_run.stderr.clone(),
                exit_code: add_run.exit_code,
                error: add_run.spawn_error.or_else(|| {
                    let e = add_run.stderr.trim();
                    Some(if e.is_empty() { "git add failed".to_string() } else { e.to_string() })
                }),
            });
        }
    } else if stage_all.unwrap_or(false) {
        let add_args = vec!["add".to_string(), "-A".to_string()];
        let add_run = run_git(&cwd, &add_args, LOCAL_GIT_TIMEOUT_MS);
        if !add_run.available || add_run.timed_out || add_run.exit_code != Some(0) {
            return Ok(GitCommandResult {
                available: add_run.available,
                ok: false,
                stdout: add_run.stdout,
                stderr: add_run.stderr.clone(),
                exit_code: add_run.exit_code,
                error: add_run.spawn_error.or_else(|| {
                    let e = add_run.stderr.trim();
                    Some(if e.is_empty() { "git add -A failed".to_string() } else { e.to_string() })
                }),
            });
        }
    }

    let commit_args = vec!["commit".to_string(), "-m".to_string(), msg];
    let run = run_git(&cwd, &commit_args, LOCAL_GIT_TIMEOUT_MS);
    let ok = run.available && !run.timed_out && run.exit_code == Some(0);
    let error = if ok {
        None
    } else {
        run.spawn_error.or_else(|| {
            let e = run.stderr.trim();
            let o = run.stdout.trim();
            if !e.is_empty() {
                Some(e.to_string())
            } else if !o.is_empty() {
                Some(o.to_string())
            } else {
                Some("git commit failed".to_string())
            }
        })
    };

    Ok(GitCommandResult {
        available: run.available,
        ok,
        stdout: run.stdout,
        stderr: run.stderr,
        exit_code: run.exit_code,
        error,
    })
}

pub fn git_pull_sync(
    project_dir: String,
    remote: Option<String>,
    branch: Option<String>,
) -> Result<GitCommandResult, String> {
    let cwd = validate_project_dir(&project_dir)?;
    let mut args = vec!["pull".to_string(), "--ff-only".to_string()];
    if let Some(r) = remote.filter(|s| !s.trim().is_empty()) {
        args.push(validate_git_ref_arg(&r, "remote")?);
        if let Some(b) = branch.filter(|s| !s.trim().is_empty()) {
            args.push(validate_git_ref_arg(&b, "branch")?);
        }
    }

    let run = run_git(&cwd, &args, NETWORK_GIT_TIMEOUT_MS);
    let ok = run.available && !run.timed_out && run.exit_code == Some(0);
    let error = if ok {
        None
    } else {
        run.spawn_error.or_else(|| {
            let e = run.stderr.trim();
            Some(if e.is_empty() { "git pull failed".to_string() } else { e.to_string() })
        })
    };

    Ok(GitCommandResult {
        available: run.available,
        ok,
        stdout: run.stdout,
        stderr: run.stderr,
        exit_code: run.exit_code,
        error,
    })
}

pub fn git_push_sync(
    project_dir: String,
    remote: Option<String>,
    branch: Option<String>,
) -> Result<GitCommandResult, String> {
    let cwd = validate_project_dir(&project_dir)?;
    let mut args = vec!["push".to_string()];
    if let Some(r) = remote.filter(|s| !s.trim().is_empty()) {
        args.push(validate_git_ref_arg(&r, "remote")?);
        if let Some(b) = branch.filter(|s| !s.trim().is_empty()) {
            args.push(validate_git_ref_arg(&b, "branch")?);
        }
    }

    let run = run_git(&cwd, &args, NETWORK_GIT_TIMEOUT_MS);
    let ok = run.available && !run.timed_out && run.exit_code == Some(0);
    let error = if ok {
        None
    } else {
        run.spawn_error.or_else(|| {
            let e = run.stderr.trim();
            Some(if e.is_empty() { "git push failed".to_string() } else { e.to_string() })
        })
    };

    Ok(GitCommandResult {
        available: run.available,
        ok,
        stdout: run.stdout,
        stderr: run.stderr,
        exit_code: run.exit_code,
        error,
    })
}
