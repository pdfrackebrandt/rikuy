# Installable Rikuy — Architecture & Delivery Plan

> **Goal:** Ship Rikuy as a first-class installable application on **macOS** (`.dmg`/`.app`), **Windows** (`.msi`/NSIS), and **Linux** (`.AppImage`/`.deb`), alongside an immediate **installable PWA** on desktop & mobile (Chrome, Edge, Safari, Android, iOS) — while keeping the hosted web app (`https://rikuy.rackebrandt.pe/`), Cloudflare Pages deploy, and `RIKUY_SHARE` artifact build completely intact.

---

## 1. Current Baseline (What Already Ships on `main`)

Rikuy already has an unusually strong offline-first foundation:

- **Static self-contained `dist/` bundle** (`build.mjs` + `build/app.mjs`): content-addressed `app-<hash>.js`, bundled fonts, KaTeX, CodeMirror, JSZip, MathLive, Pandoc Wasm (`dist/word/`), and TeX Live Wasm packs (`dist/tex/`).
- **Versioned Service Worker** (`src/sw.js`): precaches the app shell by SHA-256 hash per release (`rikuy-v-<version>`), keeps the previous version alive for open tabs, and serves TeX packs offline from IndexedDB (`galley-tex`).
- **Web App Manifest & OS hooks** (`build/app.mjs`, `build/icons/`, `src/pwa.js`): `display: "standalone"`, 192px/512px/maskable PNG icons, `file_handlers` (`.tex`, `.bib`, `.zip`, `.docx`), `launch_handler` (`focus-existing`), `share_target` (Android), and `launchQueue` consumption.
- **`#![no_std]` Rust core crates** (`rust/`): `scan`, `runs`, `diff`, `bib`, `bytes`, `zip`, `pure` (plus upcoming `parse`, `ui`, etc.) already compiled for `wasm32-unknown-unknown`.

### What Users Still Miss Without a Native Desktop App

1. **Discoverable installability:** Users expect a downloadable installer (`.dmg`, `.msi`, `.AppImage`/`.deb`) and a subtle in-app install trigger when visiting in a browser.
2. **Real local filesystem projects:** Browser sandboxes limit persistent folder access, background file watching (for external `git`, Python/R figure scripts, or coauthor edits), and multi-window workflows.
3. **OS-native file associations everywhere:** PWA `file_handlers` only work on desktop Chromium, not Safari/macOS Finder double-click or Firefox.
4. **Native TeX Live & Git:** Desktop users often already have TeX Live / MacTeX / MiKTeX and `git` installed locally; a native app can compile natively at full speed (and push/pull Git without a CORS proxy) while falling back seamlessly to Rikuy's bundled offline Wasm TeX engine when no system TeX is present.
5. **Zero Wasm boundary on desktop:** On desktop, Rikuy's Rust crates can run natively in-process without Wasm linear-memory copying.

---

## 2. Recommended Native Shell: Tauri 2 (`desktop/src-tauri/`)

**Decision:** Use **Tauri 2** (not Electron) in a dedicated `desktop/` directory, cleanly isolated from `rust/Cargo.toml` and `dist/`.

| Criterion | Tauri 2 (`desktop/src-tauri/`) | Electron |
|---|---|---|
| Installer size | **~5–10 MB** (+ bundled `dist/`) | ~150–220 MB (ships full Chromium + Node) |
| Memory footprint | Uses OS WebView (WKWebView / WebView2 / WebKitGTK) | Separate Chromium process tree |
| Rust core reuse | **Direct native crate linking** (`rust/scan`, `runs`, `diff`, `bib`, `bytes`, `zip`, `pure`) — zero Wasm overhead | Requires N-API native addon build per ABI or staying in Wasm |
| OS file associations | First-class `bundle.fileAssociations` for `.tex`, `.bib`, `.docx` | Supported via electron-builder |
| Security model | Explicit capability files (`capabilities/*.json`), least-privilege FS/IPC | Broad Node integration unless carefully locked down |
| License compatibility | MIT / Apache-2.0 (fully compatible with Rikuy's AGPL-3.0-or-later) | MIT |

### Architectural Boundaries

- **Single frontend source of truth:** `desktop/src-tauri/tauri.conf.json` sets `frontendDist: "../../dist"`. The desktop app loads the exact same built `dist/` as the web app — zero UI fork.
- **Strict isolation from web CI & Rust Wasm builds:**
  - `desktop/src-tauri/Cargo.toml` declares its own `[workspace]` so Cargo never merges it into `rust/Cargo.toml` (which targets `wasm32-unknown-unknown` with `#![no_std]`).
  - `build.mjs` never copies `desktop/` into `dist/`, so Cloudflare Pages limits (`dev/pages_check.py`), `test/deploy_check.py`, and `vendor.yml` remain completely unaffected.
- **Platform adapter (`src/platform.js`, Milestone I2):** Thin runtime detection (`window.__TAURI_INTERNALS__`) switches file I/O, folder watching, git, and optional native TeX/Rust calls to Tauri IPC while preserving the exact browser/PWA code paths on the web.
- **Security parity with web Rikuy:** Native TeX execution respects the same restricted shell-escape policy as web Rikuy (`--no-shell-escape` by default; explicit per-project opt-in for trusted local projects only).

---

## 3. Milestone Roadmap (I1 – I5)

### Milestone I1 — Installable PWA Polish + Tauri 2 Scaffold *(Shipped — PR #182)*

- **PWA upgrades (`build/app.mjs`, `build.mjs`, `src/pwa.js`, `src/ui/fileview.js`):**
  - Enhance `manifest.webmanifest` with stable `id`, `categories`, and `shortcuts` alongside existing `icons` (192, 512, maskable-512), `file_handlers` (`.tex`, `.bib`, `.zip`, `.docx`), `launch_handler`, and `share_target`.
  - Capture `beforeinstallprompt` and `appinstalled` in `src/pwa.js` (compiled out of `RIKUY_SHARE` artifact builds via `__RIKUY_APP__`).
  - Surface a subtle, non-nagging **Install app** button in the status bar (`#b-install`) and File backstage (`#rf-install`) **only** when the browser signals installability (hidden in standalone mode, Safari, and headless tests).
- **Tauri 2 starter scaffold (`desktop/`):**
  - `desktop/README.md`, `desktop/src-tauri/tauri.conf.json`, `Cargo.toml`, `build.rs`, `src/main.rs`, `src/lib.rs`, `capabilities/default.json`.
  - Pre-configured with `pe.rackebrandt.rikuy`, `frontendDist: "../../dist"`, and OS file associations for `.tex`, `.bib`, `.docx`.
- **Verification (`test/installable.test.mjs`):**
  - Wired into `npm test`: validates manifest schema, icon PNGs, HTML manifest/icon links, service worker precaching, `beforeinstallprompt` wiring, Tauri config/capability JSON validity, version parity with `package.json`, and isolation from `dist/` and `rust/Cargo.toml`.

### Milestone I2 — Native File I/O, OS File Associations & Local Folder Projects *(Shipped)*

- Wire Tauri 2 plugins: `tauri-plugin-fs`, `tauri-plugin-dialog`, `tauri-plugin-single-instance`, `tauri-plugin-opener`.
- Handle OS open-file events (macOS `RunEvent::Opened`, Windows/Linux CLI args) so double-clicking a `.tex`, `.bib`, or `.docx` opens it directly in Rikuy's active window (or launches Rikuy with that file).
- Introduce `src/platform.js` for local folder projects:
  - Open any local directory as a multi-file LaTeX project without copying into IndexedDB.
  - Atomic save back to disk + `notify` filesystem watcher to reflect external edits (e.g. from `git pull`, R/Python figure generators, or coauthors).
- Window title/dirty-dot synchronization (`set_window_dirty_title`), atomic file saves (`write_text_file_atomic`), read-only system TeX probe (`detect_system_tex`), and 3-OS release build workflow (`.github/workflows/desktop.yml`, triggered on `v*` tags and `workflow_dispatch`).
- *(Follow-up polish: `notify` live filesystem watcher and custom native OS menu bar.)*

### Milestone I3 — Native System TeX Live, Project Watcher & Native Git *(Shipped)*

- **Native System TeX Live execution (`desktop/src-tauri/src/tex.rs`):**
  - `detect_system_tex` probes `PATH` plus standard OS locations (`/Library/TeX/texbin`, `/usr/local/texlive/*/bin/*`, MiKTeX) for `pdflatex`, `xelatex`, `lualatex`, `bibtex`, `biber`.
  - `compile_native_tex` runs the selected engine inside the local project directory with `--interaction=nonstopmode`, `--synctex=1`, **`--no-shell-escape` enforced by default** (explicit `allowShellEscape` opt-in only), optional `bibtex`/`biber` pass + rerun stabilization, and a clean timeout (60s default), returning `{ available, ok, pdfBase64, log, synctexPath, engine, elapsedMs }` so desktop compiles natively when TeX Live is present and seamlessly falls back to bundled Wasm TeX when absent.
- **Local Project Filesystem Watcher (`desktop/src-tauri/src/watch.rs`):**
  - `watch_project_dir` / `unwatch_project_dir` backed by `notify`, debouncing external edits to `.tex`, `.bib`, `.sty`, `.cls`, and figure files into `rikuy://project-changed` events while ignoring Rikuy's own atomic temp files (`.rikuy-tmp-*`) and `.git/`.
- **Native Git backend (`desktop/src-tauri/src/git.rs`):**
  - `git_status`, `git_diff`, `git_commit`, `git_pull`, `git_push` invoking local `git` directly via `Command::new("git")` with explicit args (no shell interpolation, `GIT_TERMINAL_PROMPT=0`) so desktop users use their native SSH keys and credential helper with no CORS proxy.
- **Platform adapter & I4 packaging prep (`src/platform.js`, `desktop/packaging/`):**
  - Extended `src/platform.js` (strictly behind `__RIKUY_APP__`) with `compileNativeTex`, `watchProjectDir`, `unwatchProjectDir`, `onProjectChanged`, and `nativeGit` plus clean browser/PWA fallbacks.
  - Added version-synced Homebrew Cask (`desktop/packaging/homebrew/rikuy.rb`) and Winget (`desktop/packaging/winget/PedroRackebrandt.Rikuy.yaml`) templates.
- *(Optional follow-up: direct native linking of Rikuy's `#![no_std]` Rust crates in `rust/` and offline TeX pack bundling in app-data.)*

### Milestone I4 — Signed Releases, Auto-Updater & Package Managers *(Ready — icons, updater manifest tooling & install guidance shipped; store signing awaits Pedro's certificates)*

- **Clean-room desktop bundle icons (`desktop/make_icons.py`, `desktop/src-tauri/icons/`):** `32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.png`, `icon.ico` (16–256 px) and `icon.icns` (16–1024 px), all rescaled from Rikuy's own `build/icons/icon-512.png` (drawn by `build/icons/make.py`) with a standard-library-only PNG codec and bicubic resampler, so `.dmg`, `.msi`/NSIS and `.AppImage`/`.deb` builds carry the real Rikuy mark and never fail on a missing icon. `desktop/src-tauri/tauri.conf.json` `bundle.icon` lists them; `desktop.yml` runs `python3 desktop/make_icons.py --check` (standard library only) before bundling.
- **Auto-updater manifest tooling (`desktop/scripts/make_latest_json.mjs`):** builds the Tauri v2 `latest.json` (`version`, `notes`, `pub_date`, `platforms` with `signature` + `url`) for `darwin-aarch64`, `darwin-x86_64`, `windows-x86_64` and `linux-x86_64` from signed release bundles (`.app.tar.gz`, NSIS `-setup.exe` or `.msi`, `.AppImage`, each with its `.sig`), with URLs on GitHub Releases.
- **Optional signed updater builds (`.github/workflows/desktop.yml`):** a detection step enables `createUpdaterArtifacts` and passes `TAURI_SIGNING_PRIVATE_KEY` / `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` only when that secret exists; unsigned `workflow_dispatch` builds and tags without the key build exactly as before. On `v*` tags a follow-up job attaches `latest.json` to the draft release when signed artifacts exist, and otherwise skips it successfully.
- **Desktop install link:** File backstage's **Desktop & Mobile App** section links to `https://github.com/pdfrackebrandt/rikuy/releases` from a browser, hidden inside the Tauri desktop app.
- **Still needs Pedro (cannot be automated):** Apple Developer ID signing & notarization, Windows Authenticode / Azure Trusted Signing, the Tauri updater key pair, and adding `tauri-plugin-updater` with its public key to the desktop shell once that key exists.

- Add `.github/workflows/desktop.yml` triggered on `v*` tags and `workflow_dispatch` (keeping `ci.yml`, `deploy.yml`, and `vendor.yml` untouched):
  - **macOS:** Universal binary (`aarch64-apple-darwin` + `x86_64-apple-darwin`), `.dmg` + `.app`, Apple Developer ID signing & notarization.
  - **Windows:** `x86_64` + `aarch64`, NSIS installer + `.msi`, code-signed via Authenticode / Azure Trusted Signing.
  - **Linux:** `x86_64` + `aarch64`, `.AppImage` + `.deb`.
- Enable `tauri-plugin-updater` reading a signed update manifest at `https://rikuy.rackebrandt.pe/desktop/latest.json`.
- Publish package-manager manifests:
  - **Homebrew Cask:** `brew install --cask rikuy`
  - **Winget:** `winget install PedroRackebrandt.Rikuy`
  - Direct download links on `https://rikuy.rackebrandt.pe/` and GitHub Releases.

### Milestone I5 — Mobile Installable Experience *(Shipped for the PWA; Tauri Mobile evaluated and deferred)*

- **iOS Safari guidance (`src/pwa.js` `installGuide`, `src/ui/fileview.js`):** on iPhone/iPad Safari in a tab (including iPadOS's desktop user agent), File backstage's **Desktop & Mobile App** section shows one line, "On iPhone or iPad: tap Share, then Add to Home Screen." Never a popup or banner, and not once Rikuy runs from the Home Screen.
- **Android / desktop Chromium:** the same section keeps the **Install Rikuy app** button (`#rf-install`), shown only when the browser fires `beforeinstallprompt`, which installs the WebAPK-style PWA through the browser. The manifest keeps `share_target` for sharing `.tex`/`.zip`/`.docx` from Mail/Files.
- **Isolation:** the whole section is behind `__RIKUY_APP__` and compiled out of `RIKUY_SHARE=1` builds (`test/installable.test.mjs` checks).
- **Tauri 2 Mobile:** deferred. The PWA already installs on iOS and Android, and App Store / Play Store signing and review pipelines are only worth maintaining if native Files.app / iCloud Drive / Android SAF folder sync becomes a requirement.

- Polish the mobile PWA experience (iOS Safari Add-to-Home-Screen guidance in Help/File, Android WebAPK / Trusted Web Activity verification, existing `share_target` for sharing `.tex`/`.zip`/`.docx` from Mail/Files).
- Evaluate Tauri 2 Mobile (iOS/Android) only if native Files.app / iCloud Drive / Android SAF folder sync justifies maintaining App Store & Play Store signing and review pipelines.

---

## 4. Non-Goals & Guardrails

- **No UI fork:** Desktop and web share 100% of `src/` and `dist/`.
- **No regression to web bundle size or Cloudflare Pages limits:** `desktop/` is never copied into `dist/`, and PWA install code stays strictly behind `__RIKUY_APP__` so `RIKUY_SHARE` artifact builds remain clean.
- **No nagging install banners:** The in-app install button only appears subtly in the status bar / File backstage when `beforeinstallprompt` fires, and disappears once installed.
- **No third-party or proprietary branding assets:** All icons come from Rikuy's clean-room generator (`build/icons/make.py`).
