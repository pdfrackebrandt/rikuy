# Rikuy Desktop (Tauri 2)

Native desktop wrapper for [Rikuy](https://rikuy.rackebrandt.pe/) built with **Tauri 2**, targeting macOS (`.dmg`/`.app`), Windows (`.msi`/NSIS), and Linux (`.AppImage`/`.deb`).

See [`docs/handoff/INSTALLABLE-PLAN.md`](../docs/handoff/INSTALLABLE-PLAN.md) for the full architecture and milestone roadmap (I1–I5).

## Why Tauri 2?

- **Small footprint (~5–10 MB)** using the OS WebView instead of bundling Chromium.
- **Single frontend build:** serves `../dist` directly from `npm run build`.
- **Native Rust reuse:** designed to link Rikuy's `#![no_std]` crates in `../rust/` natively (Milestone I3).
- **OS file associations:** pre-configured for `.tex`, `.bib`, and `.docx`.

## Isolation Guarantees

- `desktop/src-tauri/Cargo.toml` defines its own `[workspace]` table so it stays completely separate from `../rust/Cargo.toml` (which targets `wasm32-unknown-unknown`).
- `../build.mjs` never copies `desktop/` into `../dist/`, so web builds and Cloudflare Pages deployments are unaffected.

## Local Development (Prerequisites)

1. Install [Rust](https://rustup.rs/) and Tauri 2 OS prerequisites (<https://v2.tauri.app/start/prerequisites/>).
2. Install the Tauri CLI:
   ```bash
   cargo install tauri-cli --version "^2"
   ```
3. From the repository root, build the web assets and run the desktop shell:
   ```bash
   npm run build
   cd desktop/src-tauri
   cargo tauri dev
   ```
4. Build platform installers (`.dmg`, `.msi`, `.AppImage`, `.deb`):
   ```bash
   cd desktop/src-tauri
   cargo tauri build
   ```
