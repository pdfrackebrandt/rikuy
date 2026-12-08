# Rikuy in Rust, compiled to WebAssembly

Written 2026-12-08. Pedro's decision that day: port the whole of Rikuy's own code to Rust
compiled to WebAssembly, the UI included, over time. This replaces the C and C++ direction in
`CPP-PLAN.md`. That file is superseded. Its measurements are kept and used here; they were taken
on 2026-11-20 and nothing in this change remeasures the model.

The TeX Live engine (already WebAssembly) and the other vendored third party C programs stay as
they are. This plan is Rikuy's own code: the editor, its model, and the way the page is drawn.

## The UI decision

**A Rust core, and a thin JavaScript layer that touches the DOM. Not a Rust web UI framework.**

The whole app still moves to Rust. What stays in JavaScript is the binder: create an element,
set an attribute, listen. The decisions (what the page shows, which command runs, where a line
breaks) become Rust and return data. KaTeX, CodeMirror, pdf.js, MathLive and the TeX engine are
not Rikuy's code and stay.

Why this and not Leptos, Dioxus or Yew:

1. **Crossings, measured.** `CPP-PLAN.md` put a 141 KB paper into the C++ core in 0.22 ms and
   read the tree back in 0.16 ms. A framework updates the DOM from WebAssembly, a crossing per
   node, on the path from a key to the next paint. That budget is 50 ms at the 95th percentile
   (`UI-PRINCIPLES.md` P7). The editor already sits at about 46 to 56 ms (`PLAN.md` task 71).
   The renderer writes the blocks that changed. A framework's update would sit in front of that.
2. **The oracle.** Every port stays identical to the JavaScript, which remains the fallback,
   until the tests say it matches. The Playwright suites are that contract for the page. A
   framework that owns the DOM has no second implementation to compare. A thin binder keeps
   those tests. Later, a Rust view can return the same paint list the JavaScript renderer
   builds, and the binder applies it, so the oracle still holds.
3. **Size, and phones.** The C++ core is 60,669 bytes (`CPP-PLAN.md`). The scanner in this
   change is 2,024 bytes. A web framework's runtime is hundreds of kilobytes before the app,
   and a phone compiles it on the first visit. The claude.ai artifact has about 300 KB free.
   The scanner is fetched when the page is idle, as the core is, so the first paint does not
   wait. The page works offline either way: the service worker keeps the hashed file.
4. **A build that is byte for byte the same.** `vendor.yml` rebuilds a program and diffs the
   SHA-256. rustc 1.83.0, one library, the path of the checkout mapped away, LTO, one codegen
   unit: two builds here were identical (`e4c5e9cf…`, 2,024 bytes). A framework also emits
   JavaScript glue, a second artifact that moves. One module fits the rule the repository
   already enforces. The policy allows WebAssembly and no `eval`.
5. **What a framework would throw away.** The ribbon, the dialogs and the page are covered by
   `test/consistency.py`, `test/power.py` and `test/tabs`. Those stay the tests of the binder.
   Rewriting them in a framework would be a second UI, and the clean room rule
   (`UI-PRINCIPLES.md`) would have to be proved again from nothing.

## The bar

Same as `CPP-PLAN.md` section 1, with one change of language. A port is kept when it is
identical everywhere (the oracle below), and within its size budget. Pedro asked for the port
even where it is not faster. Where a batch is slower once the copy in and out is counted, it
still lands, the JavaScript stays the fallback, and the next batch removes the copy (the text
kept in the module) before anything on the keystroke path is required to be faster.

The page fetches a module when it is idle, checks the SHA-256 in the bundle, and uses it only
then. Until then, or if the hash fails, or if the call traps, the JavaScript runs. A trap turns
that module off for the session.

**The oracle**, for every batch: the same results as the JavaScript on the repository's
documents, on the corpus where `CORPUS_DIR` names it, on seeded random inputs, on random edits,
on the hostile cases (lone surrogates, CRLF, unclosed constructs), and a planted wrong answer
that must fail the test. `npm test` runs the JavaScript. The batch's test loads the module and
compares.

## Measured

From `CPP-PLAN.md` (2026-11-20, one core, the 141 KB paper `dev/bench/long`): a full model build
47 to 67 ms, a keystroke in `\title` 87 to 97 ms, the fast path 1.8 ms. After B0's memo (done):
about 19 ms, 30 ms, and the fast path unchanged. Comment scans were more than half of a full
build before the memo. The layout is 87% of a long document's first load. Those numbers are why
the UI stays a thin binder and why the scanner is not the win: the win is the model and the
layout, after the text is already in the module.

This batch, on this machine (node 22, 2026-12-08), blanking a text of 188,000 characters, the
copy into the module and the copy back included, 40 calls: JavaScript 0.56 ms, Rust 1.51 ms.
The module is 2,024 bytes. The memo means a text pays the Rust once; the readers after it are
free, as they were. The next batch keeps the text, so a keystroke sends the splice, not the
document (`CPP-PLAN.md` B2).

## The batches

The order and the files are `CPP-PLAN.md` B1 to B11, in Rust instead of C++. B0 is done, in
JavaScript, and stays. What changes is the language and, from B-UI on, the view.

| batch | what | note |
|---|---|---|
| B1 | the source scanner | **done here** |
| B2 | texts kept in the module; the parse made incremental | removes the copy that makes B1 slower |
| B3 | the model's text runs | the largest pure win after B0 (`CPP-PLAN.md`: about 10 ms of a 25 ms build) |
| B4 | diff and three way merge | off the keystroke path |
| B5 | the bibliography | |
| B6 | the TeX worker's byte work, a second module | SHA-256, synchronous gunzip, the Type 1 ciphers. Not the TeX engine |
| B7 | zip and XML | Word files, project zips. No JSZip from a CDN |
| B8 | the small pure functions | kept only when they are not slower, crossing included |
| B9 | the edits on strings | hosted only if the size does not fit the artifact, as in `CPP-PLAN.md` |
| B10 | the Builder | decide after B3, with a profile. The model is the file the UI batches edit |
| B11 | line breaking | research, not a port. The largest gain left, and the largest risk |
| B-UI | the view, one surface at a time | Rust returns the paint list; the binder applies it. The ribbon, then a dialog, then the page's blocks. The JavaScript view stays until that surface's browser tests pass both ways |

Each batch: `rust/<area>` in the workspace, a `cdylib` with no dependency that is not pinned,
`sh tex/build_tools.sh <area>`, the module committed under `tex/vendor/`, `vendor.yml` diffs it,
the JavaScript calls it and falls back, the oracle in `test/`. Tables come from the JavaScript
at load, not copied into Rust (`CPP-PLAN.md` section 4). Character classes that JavaScript takes
from its engine are generated into a committed table, and `npm test` regenerates it and compares.

## B1, as it landed

- `rust/scan`: comments made spaces (`blank`) and where the preamble ends, the same rules as
  `src/scan.js`, including a comment that runs past the cap and a backslash at the last unit.
- `tex/vendor/scan/rikuy-scan.wasm`, 2,024 bytes. rustc 1.83.0 (`rust/rust-toolchain.toml`).
  `sh tex/build_tools.sh scan` reproduces it; `vendor.yml`'s `scan` job checks.
- `src/scannative.js` loads it. `src/scan.js` asks it first and runs the JavaScript when it is
  absent or the call fails. The page fetches it when idle (`loadScanLater`), checks the hash
  `build.mjs` puts in the bundle, and does not wait for it on the first paint.
- `test/scan.test.mjs` holds it to the JavaScript on the repository's documents and on the cases
  the comment scanner treats specially, and rejects a planted wrong answer.

## WordCraft

Read 2026-12-08 at `97f2bb6e409c86156b3acf15b683cd1d5a6f000f` (storytold/wordcraft, "an
open-source, clean-room word processor in pure Rust", MIT OR Apache-2.0). Nothing from it is
in this repository. `NOTICE`, `LICENSES/` and `SOURCES.md` are unchanged because nothing of it
ships. The unrelated repository wordcraftartcraft/WordCraft was not used.

What it is: a Word document model (`crates/doc`), a layout engine, and one UI, egui, on the
desktop and in the browser (`apps/wordcraft-web`: eframe, wgpu, WebGPU with a WebGL2 fallback).
The workspace needs Rust 1.95 and edition 2024. The document is .docx, not a `.tex` source.

Why it does not become a dependency:

1. **The toolchain.** This repository's WebAssembly is rustc 1.83.0, one library, LTO, one
   codegen unit, and `vendor.yml` diffs the SHA-256. WordCraft does not build with that
   compiler. Raising the pin would rebuild `rikuy-scan.wasm` and every later module.
2. **The size.** The scanner is 2,024 bytes, fetched when the page is idle. WordCraft's web
   build is the whole word processor: egui, wgpu, fonts, the doc crates and the craft-libs
   git dependencies. That is megabytes before a document, against about 300 KB free in the
   claude.ai artifact and against a phone's first paint.
3. **The UI.** The plan above is a Rust core and a thin JavaScript layer that touches the DOM.
   WordCraft draws on a canvas. The ribbon, the dialogs and the page are covered by
   `test/consistency.py`, `test/power.py` and `test/tabs`, which talk to the DOM. A canvas has
   no second implementation to compare, and a sandboxed canvas is a worse accessibility tree
   than the one `src/a11y.js` already builds.
4. **The model.** Rikuy's source of truth is the `.tex` file, and TeX is the typesetter.
   WordCraft's model is a Word document. Using it would be a second document beside the source
   the page edits. Layout ideas can inform B11 later. The line breaker itself does not transfer:
   TeX breaks a paragraph as a whole, and the page is checked against TeX's PDF.

What is worth taking as behaviour, not as code, when a later batch touches that surface:

- KeyTips stay up until a command runs, and a letter with no tip is swallowed (`crates/ui-egui`
  key tips). Rikuy does this. The open failure is the one in the follow-ups: with the full TeX
  tree, F10 then H can drop the selection.
- A label on a chart does not cover the data it names. Rikuy's graph legend already moves above
  a narrow plot when the rows fit (`src/graph.js`). The steady-state numbers on the opening
  graph sit in a gap the ink test calls clear; a phone screenshot still looks crowded because
  the plot is short. That is a layout task, not a port.
- Track changes are a layer of runs with an author, accepted by rewriting the runs. Rikuy's
  leftovers are the ones in the follow-ups: an equation, a table row, and the per-span loop on
  the main thread.

B2 to B11 and B-UI do not change because of WordCraft. B-UI stays a paint list the binder
applies. If a later batch wants a WordCraft algorithm, it is rewritten in `rust/<area>` with no
dependency that is not pinned, attributed in `NOTICE` and `SOURCES.md`, and kept only when the
oracle matches and the module fits the budget.

## What stays out of Rust

The TeX engine, biber, dvips, Asymptote, gnuplot, Ghostscript, xindy, Hunspell, Harper, pandoc
and Python: already native, or not Rikuy's. The binder, the service worker, IndexedDB, and the
worker glue. KaTeX, MathLive, pdf.js, CodeMirror and isomorphic-git. `CPP-PLAN.md` section 7
lists them; the reasons hold, with the UI now scheduled as B-UI instead of "stays".
