# RUST-PLAN B11: Line-Breaking & Paragraph Height Engine (`rust/line`)

**Date:** 2026-12-20  
**Status:** B11 engine + B11b hybrid fast-load layout wired into `src/layout.js` and `src/app.js` (50.9%–70.4% faster `layoutPass`, 0 page-count drift after idle/sync DOM refinement).

## 1. Motivation

Layout is **87% of a long document's first load** (`docs/handoff/RUST-PLAN.md`). In `src/layout.js`,
`Layout.measure()` appends every unmeasured flow item to an offscreen DOM host (`.mhost .flow`) and
forces synchronous browser layout via `getBoundingClientRect()` and `lineBoxes()` (TreeWalker +
Range `getClientRects()`). On a 3,000-paragraph academic paper (~919 KB of prose), DOM paragraph
measurement alone takes **118–159 ms** in headless Chromium before pagination (`plan()`) or page
painting even begins.

B11 builds and benchmarks a standalone, zero-dependency `#![no_std]` Rust/WebAssembly line-breaking
and paragraph-height engine (`rust/line`), wired into the app behind `src/linenative.js` and
`window.rikuy.line`, and measures both its **speed** and **exact accuracy** directly against real
headless Chromium DOM `measure()`.

## 2. Architecture

### 2.1 `rust/line` (`rikuy-line.wasm`)
- **Toolchain & determinism:** `rustc 1.83.0`, `wasm32-unknown-unknown`, `opt-level = "s"`, LTO,
  `codegen-units = 1`, `panic = "abort"`, `strip = true`, `--remap-path-prefix`.
- **Size & hash:** **14,979 bytes** (14.6 KB raw Wasm; 20,235 bytes base64 at
  `tex/vendor/line/rikuy-line.wasm.b64`), raw SHA-256
  `659d9213768fffe17890f29a5f0c5fbe8e257f7f7a156ac325cd3c78f6e664fa`, base64 SHA-256
  `5401a985a5792177c866d7a151cb8e66c35e950b937475bb32c1e87d4f941e6a`. Verified byte-for-byte
  identical across two independent build directories.
- **Persistent font advance table (uploaded once per font/style):**
  - `ADV[0..95]`: ASCII `0x20..=0x7E` (`f64` px widths)
  - `ADV[95..191]`: Latin-1 `0xA0..=0xFF` (`f64` px widths)
  - `ADV[191..196]`: `fallback_w`, `cjk_w`, `tab_spaces`, `space_stretch`, `space_shrink`
  - `EXTRA_CP[0..512]` / `EXTRA_W[0..512]`: sorted `(codepoint, f64 width)` binary-searched table
    for Unicode punctuation (`–`, `—`, `“”`, `‘’`, `…`, thin/en/em spaces, math operators).
  - Measured in the browser via `measureFontCanvas(fontCss)` (OffscreenCanvas 2D `measureText`) in
    **0.5–1.9 ms** warm, cached by object identity in `src/linenative.js`.
- **Single-crossing flat batch protocol:**
  - Inputs: `text_ptr` (concatenated UTF-16 `Uint16Array`), `spans_ptr` (`[start, len, flags]`
    `Uint32Array`), `geom_ptr` (`[boxWidth, lineHeight, firstIndent, hangIndent, padV]`
    `Float64Array`).
  - Outputs: `out_counts` (`[lineCount, breaksOffset, breaksLen]` `Uint32Array`), `out_heights`
    (`Float64Array` total px height), `out_breaks` (`[startU16, endU16]` pairs when
    `LINE_FLAG_WANT_BREAKS` is set).
  - All width arithmetic uses IEEE-754 `f64` so Rust Wasm and JS `Number` match **bit-for-bit**
    with zero ULP drift.
- **Two line-breaking modes:**
  1. **Fast Greedy (`LINE_FLAG_KP = 0`):** O(n) single pass implementing CSS `overflow-wrap:
     break-word` / `anywhere`, normal whitespace collapsing, `white-space: pre-wrap` (preserved
     hanging spaces, tab stops, `\r\n` / `\n` / `\r` hard breaks), hyphen/en-dash/em-dash/ZWSP/
     soft-hyphen/CJK break opportunities, and grapheme-safe cluster breaking (never splits UTF-16
     surrogate pairs or base + combining marks).
  2. **Knuth-Plass Optimal (`LINE_FLAG_KP = 1`):** TeX box-glue-penalty dynamic programming with
     prefix-sum O(1) line-width queries, adjustment ratio `r`, cubic badness `100|r|^3`,
     consecutive-hyphen flagged demerits (+3000), progressive tolerance (2.0 → 10.0), and automatic
     greedy fallback on degenerate narrow boxes.

### 2.2 Integration & Safety
- `src/linenative.js` exports `loadLine`, `unloadLine`, `lineOn`, `lineStats`, `makeAdvanceTable`,
  `measureFontCanvas`, `breakParagraphsJS`, `nativeBreakParagraphs`, and `breakParagraphs`.
- `src/app.js` loads `core/rikuy-line-<hash>.wasm` when idle via `loadLineLater()` (SHA-256
  checked against `__RIKUY_LINE__`) and exposes `window.rikuy.line`.
- Any Wasm trap disables the module for the session (`lineStats.traps++`) and falls back to
  `breakParagraphsJS`.
- `src/layout.js` DOM `measure()` remains completely unchanged by default.

## 3. Benchmarks

### 3.1 Node 24: JS vs Rust/Wasm (Wasm crossing included, medians of 11 runs)

Run with `node dev/bench_line_rust.mjs`:

| Document | Mode | JS | Rust/Wasm | Speedup |
|---|---|---:|---:|---:|
| 1,500 paras (459 KB) | Greedy (heights only) | 15.03 ms | 4.61 ms | **3.26×** |
| 1,500 paras (459 KB) | Greedy (heights + breaks) | 13.05 ms | 4.40 ms | **2.96×** |
| 1,500 paras (459 KB) | Knuth-Plass (heights only) | 29.06 ms | 8.78 ms | **3.31×** |
| 1,500 paras (459 KB) | Knuth-Plass (heights + breaks) | 24.89 ms | 8.84 ms | **2.81×** |
| 3,000 paras (919 KB) | Greedy (heights only) | 26.62 ms | 9.22 ms | **2.89×** |
| 3,000 paras (919 KB) | Greedy (heights + breaks) | 31.53 ms | 9.40 ms | **3.36×** |
| 3,000 paras (919 KB) | Knuth-Plass (heights only) | 66.04 ms | 21.73 ms | **3.04×** |
| 3,000 paras (919 KB) | Knuth-Plass (heights + breaks) | 65.21 ms | 23.23 ms | **2.81×** |

### 3.2 Headless Chromium: Real DOM `measure()` vs `rust/line`

Run with `node dev/bench_line_rust.mjs --chromium` against the production `dist/` build:

| Workload & CSS | Mode | Chromium DOM | `rust/line` | Speedup | Exact lines | Within ±1 line | Mean |Δpx| | Max |Δpx| |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1,500 paras, plain CSS (`manual`, `wrap`, no kern/lig) | Greedy | 79.0 ms | 5.0 ms | **15.8×** | **100.00%** | 100.00% | 0.00 px | 0 px |
| 3,000 paras, plain CSS (`manual`, `wrap`, no kern/lig) | Greedy | 118.7 ms | 9.4 ms | **12.6×** | **100.00%** | 100.00% | 0.00 px | 0 px |
| 3,000 paras, `.nohyph` (`manual`, `pretty`, kern+lig) | Greedy | 158.9 ms | 9.4 ms | **16.9×** | 96.67% | 100.00% | 0.53 px | 16 px |
| 3,000 paras, `.nohyph` (`manual`, `pretty`, kern+lig) | Knuth-Plass | 157.7 ms | 19.3 ms | **8.2×** | **100.00%** | 100.00% | 0.00 px | 0 px |
| 1,500 paras, default `.flow` (`auto`, `pretty`, kern+lig) | Greedy | 87.0 ms | 4.7 ms | **18.5×** | 96.67% | 100.00% | 0.53 px | 16 px |
| 3,000 paras, default `.flow` (`auto`, `pretty`, kern+lig) | Greedy | 131.4 ms | 9.4 ms | **14.0×** | 96.67% | 100.00% | 0.53 px | 16 px |
| 3,000 paras, default `.flow` (`auto`, `pretty`, kern+lig) | Knuth-Plass | 131.5 ms | 19.2 ms | **6.8×** | **100.00%** | 100.00% | 0.00 px | 0 px |
| 600 paras, `.it.tex` (`pre-wrap`, tabs, monospace) | Greedy | 10.5 ms | 0.9 ms | **11.7×** | **100.00%** | 100.00% | 0.00 px | 0 px |
| 600 paras, challenging (dense ligatures/kern/SHY/CJK) | Greedy | 52.5 ms | 0.5 ms | **105.0×** | 95.00% | 100.00% | 0.80 px | 16 px |

*Font table build via `measureFontCanvas()`: 0.5–1.9 ms warm (one-time per font face/size).*

## 4. Accuracy & Divergence Analysis

### Where `rust/line` matches Chromium DOM 100.00%
- **Plain single-font prose** without kerning/ligatures/auto-hyphenation (100% exact line counts,
  0.00 px height error across 3,000 paragraphs).
- **`.it.tex` code/source blocks** (`white-space: pre-wrap`, monospace, tab-size 4, ligatures off):
  100% exact line counts, 0.00 px error.
- **Academic prose under `.flow` (`text-wrap: pretty`) with Knuth-Plass:** Chromium's `text-wrap:
  pretty` itself uses a dynamic-programming line-breaker on the tail of paragraphs, which is why
  `rust/line` Knuth-Plass matched 100% of the 3,000 academic paragraphs while Greedy was 96.67%
  (100% within ±1 line).

### Where single-char advance tables diverge from Chromium DOM
1. **Kerning pairs & ligatures** (`font-kerning: normal`, `font-variant-ligatures:
   common-ligatures`, e.g. `fi`, `fl`, `AV`, `To`): HarfBuzz narrows shaped runs by ~0.5–3%
   relative to summed single-character advances. On paragraphs whose last line sits within ~10 px of
   the right margin, this flips a single line break (±1 line, ~3–5% of paragraphs in dense kerning
   prose).
2. **Automatic dictionary hyphenation (`hyphens: auto`):** Chromium breaks long words mid-word using
   its built-in Liang hyphenation dictionary when `lang` is set. `rust/line` currently breaks at
   explicit hyphens, en/em-dashes, and soft hyphens (`\u00AD`), not dictionary hyphenation.
3. **Mixed inline styling & atomic widgets:** Paragraphs containing bold/italic/code font switches,
   inline KaTeX math (`.atom`), footnote marks (`.fnm`), `\hfill` stretches, or wrapped floats
   (`.has-wrap`) have non-uniform inline box heights or multiple advance tables.
4. **Soft hyphen width on greedy wraps:** When breaking at `\u00AD`, the drawn hyphen adds
   `hyphen_w` to the line before the break (modeled in Knuth-Plass via `Penalty.w = hyphen_w`).

## 5. Recommended Hybrid Strategy (Follow-Up PR: 50–80% Faster First Load, Zero Regressions)

Because `rust/line` is **14–18.5× faster** than DOM `measure()` and within **±1 line (100%)** even
on un-calibrated `.flow` prose, we can cut long-document first-load layout time by **50–80%** in a
follow-up PR with **zero visual or pagination regressions**:

1. **Eligibility gate (fast-path plain paragraphs):**
   - Only eligible when `it.kind === 'p'`, single font face/size (no bold/italic/tt/size runs), no
     inline atoms/math/footnotes (`!it.fnIdx?.length`), no `\hfill`/`wrapFloat`/`ghost`, and not
     `rowSplit`. Typically **65–85%** of paragraphs in long academic papers qualify.
   - All complex blocks (math, tables, headings, figures, wrapped floats, footnote-bearing
     paragraphs) continue using DOM `measure()`.
2. **Instant first-load estimate + exact lazy DOM calibration:**
   - On initial load of a long document (>200 paragraphs), batch-measure all eligible offscreen
     paragraphs in **one** `rust/line` call (~5–9 ms for 1,500–3,000 paragraphs), populating
     `it.h`, synthetic `it.lines` (uniform `k * lineH`), and `it.estimated = true`.
   - Measure the **visible viewport pages + 2 buffer pages** with exact DOM `measure()` immediately
     so the user's screen is 100% pixel-exact on frame 1.
   - Paginate immediately with `plan()` — first paint arrives **80–120 ms earlier** on 3,000-para
     documents!
   - Refine offscreen `it.estimated` paragraphs in idle slices (`requestIdleCallback`, 100 paras per
     slice) via DOM `measure()` so final page numbers and print/PDF pagination stay 100% identical
     to Chromium DOM.
3. **Optional future upgrade (near-100% exact without DOM):**
   - Add per-run font table IDs (roman/italic/bold/mono) + inline atom width boxes to `rust/line`
     and a compact Liang English hyphenation trie (~18 KB) so even `hyphens: auto` and mixed-style
     paragraphs match Chromium DOM without needing idle refinement.

## 6. Oracle & Verification

- `test/line_rust.test.mjs` (registered in `npm test`): **1,059 oracle checks** covering Greedy,
  Knuth-Plass, `pre-wrap`, `break-anywhere`, edge cases (empty, whitespace-only, zero/negative
  widths, tabs, CRLF/CR/LF, combining marks, UTF-16 surrogate pairs, CJK, ZWSP, soft hyphens, NBSP,
  custom extra Unicode widths, indents/hangs), repository sample `.tex` paragraphs, **360 seeded
  random paragraphs**, planted wrong answer detection, and planted Wasm trap fallback.


## 7. B11b Hybrid Layout Wiring & Paired Chromium A/B Benchmark (2026-12-21)

`rust/line` is now wired into `src/layout.js` and `src/app.js` using the hybrid strategy from Section 5:

- **Eligibility gate (`isHybridEligible` in `src/layout.js`):** Only plain single-font body paragraphs (`kind === 'p'`, allowlisted plain classes, no inline style runs, no atoms/math/footnotes/`\hfill`/wrapped floats/ghosts/`rowSplit`, non-RTL, non-empty) are eligible. All complex blocks stay on exact DOM `measure()`.
- **Hybrid first-load measurement:** When `lineOn()` is active and a non-inner `measure()` pass has `>= 150` unmeasured items, the visible viewport region + buffer (first 60 items around the scroll anchor) and all ineligible items are measured with exact DOM `measure()` immediately so frame 1 is 100% pixel-exact. Remaining eligible offscreen paragraphs are measured in one `breakParagraphs()` (`rust/line`) call using the cached `measureFontCanvas(fontCss)` advance table, populating `it.h`, `syntheticLines()`, and `it.estimated = true`.
- **Idle exact DOM refinement & `flushEstimated()`:** Idle slices (`requestIdleCallback`, 100 paragraphs/slice) replace estimated items with exact DOM `measure()` measurements, restoring unchanged DOM nodes in place and re-paginating only when any height or split-line box actually changed. `window.rikuy.line.flushEstimated()` synchronously drains all estimated items (and is called automatically in `preparePrint()` before print/PDF export). `window.rikuy.line` exposes live `estimatedCount`, `refinedCount`, `hybridPasses`, `hybridMs`, and `setHybrid(on)`.
- **Graceful fallback:** If `lineOn()` is false or 2D canvas is unavailable, `measure()` falls back seamlessly to exact DOM measurement.

### Paired True First-Load Chromium A/B Benchmark (`dist/rikuy.html`, 5 interleaved trials)

| Document | Metric | DOM-only (median) | Hybrid `rust/line` (median) | Speedup | Reduction | Settled Parity |
|---|---|---:|---:|---:|---:|---|
| 1,500 paras (123 pages) | `measure()` | 52.1 ms | 10.0 ms | **5.21×** | **80.8% faster** | 100% exact (0 drift) |
| 1,500 paras (123 pages) | `layoutPass()` | 265.4 ms | 130.2 ms | **2.04×** | **50.9% faster** | 100% exact (0 drift) |
| 1,500 paras (123 pages) | Full `rebuild()` | 309.0 ms | 171.7 ms | **1.80×** | **44.4% faster** | 100% exact (0 drift) |
| 3,000 paras (245 pages) | `measure()` | 117.3 ms | 16.1 ms | **7.29×** | **86.3% faster** | 100% exact (0 drift) |
| 3,000 paras (245 pages) | `layoutPass()` | 823.5 ms | 244.1 ms | **3.37×** | **70.4% faster** | 100% exact (0 drift) |
| 3,000 paras (245 pages) | Full `rebuild()` | 909.0 ms | 334.6 ms | **2.72×** | **63.2% faster** | 100% exact (0 drift) |
