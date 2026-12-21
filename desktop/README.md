# Rikuy Desktop (Tauri 2)

Native desktop shell for [Rikuy](https://rikuy.rackebrandt.pe/) built with **Tauri 2**, targeting macOS (`.dmg`/`.app`), Windows (`.msi`/NSIS), and Linux (`.AppImage`/`.deb`).

See [`docs/handoff/INSTALLABLE-PLAN.md`](../docs/handoff/INSTALLABLE-PLAN.md) for the full architecture and milestone roadmap (I1–I5).

## Why Tauri 2?

- **Small footprint (~5–10 MB)** using the OS WebView instead of bundling Chromium.
- **Single frontend build:** serves `../dist` directly from `npm run build`.
- **Native Rust reuse:** designed to link Rikuy's `#![no_std]` crates in `../rust/` natively alongside native TeX Live, filesystem watching, and Git.
- **OS file associations & single-instance forwarding:** double-clicking `.tex`, `.bib`, `.zip`, or `.docx` opens directly in Rikuy via `rikuy://open-file` (macOS `RunEvent::Opened`, Windows/Linux CLI args, and `tauri-plugin-single-instance`).

## Native Backend Capabilities (Milestones I2 & I3)

Wired in `desktop/src-tauri/src/` (`lib.rs`, `tex.rs`, `watch.rs`, `git.rs`) with least-privilege permissions in `capabilities/default.json` and the thin frontend adapter `src/platform.js`:

- **Plugins:** `tauri-plugin-fs`, `tauri-plugin-dialog`, `tauri-plugin-single-instance`, `tauri-plugin-opener`, `notify`.
- **OS open-file handling:** `rikuy://open-file` live event + `take_pending_open_files` startup drain.
- **Local folder & file I/O commands:** `pick_project_dir`, `read_project_dir`, `pick_open_file`, `read_text_file`, `read_binary_file`, `pick_save_file`, `write_text_file_atomic` (temp file + `sync_all` + atomic rename).
- **Window state:** `set_window_dirty_title`.
- **Native System TeX Live (`src/tex.rs`):** `detect_system_tex` + `compile_native_tex` running `pdflatex`/`xelatex`/`lualatex` (plus optional `bibtex`/`biber` pass) with `--interaction=nonstopmode`, `--synctex=1`, **`--no-shell-escape` enforced by default** (explicit `allowShellEscape` opt-in only), and a clean 60s default timeout; seamlessly falls back to bundled Wasm TeX when no system TeX is found.
- **Local Project Filesystem Watcher (`src/watch.rs`):** `watch_project_dir` / `unwatch_project_dir` using `notify` with debounced `rikuy://project-changed` events for `.tex`, `.bib`, `.sty`, `.cls`, and figure files, ignoring `.rikuy-tmp-*` and `.git/`.
- **Native Git Backend (`src/git.rs`):** `git_status`, `git_diff`, `git_commit`, `git_pull`, `git_push` using `Command::new("git")` with explicit args (no shell interpolation, `GIT_TERMINAL_PROMPT=0`) so desktop users use their native SSH keys and credential helpers with no CORS proxy.

## Packaging & Auto-Updater Foundations (Milestone I4 Prep)

- **Homebrew Cask template:** `desktop/packaging/homebrew/rikuy.rb` (synced to `package.json` version).
- **Winget manifest template:** `desktop/packaging/winget/PedroRackebrandt.Rikuy.yaml` (synced to `package.json` version).
- **Auto-updater target:** signed update manifest planned at `https://rikuy.rackebrandt.pe/desktop/latest.json` via `tauri-plugin-updater` once release signing keys are configured.

## Isolation Guarantees

- `desktop/src-tauri/Cargo.toml` defines its own `[workspace]` table so it stays completely separate from `../rust/Cargo.toml` (which targets `wasm32-unknown-unknown`).
- `../build.mjs` never copies `desktop/` into `../dist/`, so web builds and Cloudflare Pages deployments are unaffected.
- `src/platform.js` is guarded behind `__RIKUY_APP__` so `RIKUY_SHARE=1` artifact builds compile it out completely.

## Automated Release Builds

[`.github/workflows/desktop.yml`](../.github/workflows/desktop.yml) builds macOS, Windows, and Linux installers on `v*` tags (creating a draft GitHub Release) and via manual **Run workflow** (`workflow_dispatch`), uploading bundle artifacts for each OS without affecting `ci.yml`, `deploy.yml`, or `vendor.yml`.

## Local Development (Prerequisites)

1. Install [Rust](https://rustup.rs/) and Tauri 2 OS prerequisites (<https://v2.tauri.app/start/prerequisites/>).
2. Install the Tauri CLI:
   ```bash
   cargo install tauri-cli --version "^2"
   ```
3. From the repository root, build the web assets and run the desktop shell:
   ```bash
   npm ci --omit=dev
   npm run build
   cd desktop/src-tauri
   cargo tauri dev
   ```
4. Build platform installers (`.dmg`, `.msi`, `.AppImage`, `.deb`):
   ```bash
   cd desktop/src-tauri
   cargo tauri build
   ```
