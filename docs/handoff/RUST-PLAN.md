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
| B2 | texts kept in the module; the parse made incremental | **the texts and the scan done here**; the incremental parse is B2b, open |
| B3 | the model's text runs | **done here** (`CPP-PLAN.md`: about 10 ms of a 25 ms build; measured below) |
| B4 | diff and three way merge | **done here** (diffSeq's Myers, which merge3, Review's changes and Word's alignment run on; measured below) |
| B5 | the bibliography | **done here** (`parseBib` in Rust, `rust/bib`; measured below) |
| B6 | the TeX worker's byte work, a second module | **done here** (SHA-256, synchronous gunzip, Type 1 ciphers in `rust/bytes`; measured below) |
| B7 | zip and XML | **done here** (hardened ZIP reader/writer + XML reader in `rust/zip`, Word `.docx` and project `.zip` without JSZip CDN; measured below) |
| B8 | the small pure functions | **done here** (`findProblems`/`missingFigures`, `parseTeXLog`, `wordsIn`, `scriptsIn` in `rust/pure`; sub-ms/per-short-call candidates kept in JS; measured below) |
| B9 | the edits on strings | hosted only if the size does not fit the artifact, as in `CPP-PLAN.md` |
| B10 | the Builder | decided after B3 with a profile: **B10a done here** (the runs' sources kept by splices, documentLang's script count); the Builder itself has no one hot path yet. The model is the file the UI batches edit |
| B11 | line breaking | **research engine & oracle done here** (`rust/line`, greedy + Knuth-Plass, 14–18.5× faster than Chromium DOM; see `docs/handoff/RUST-B11-LINE.md`) |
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

## B2, as it landed (the texts kept; the scan made incremental)

Landed 2026-12-17. What `CPP-PLAN.md` B2 calls the parse made incremental is in two parts here.
This one is done: the texts are kept in the module and an edit crosses as a splice, and the
comment scan is incremental. The parse tree made incremental in Rust (the parser's state across
the `document` environment's children) is **B2b, still open**; it needs the parser in Rust first,
which is B3's ground.

- `rust/scan`: eight slots, each a text and its comments made spaces, the same length.
  `slot_text` and `slot_set` put a text once; `slot_splice(slot, start, deleted, inserted)`
  moves the tail, writes what was put in, and scans again only the lines the edit touched (from
  the line start before it to the newline after what it put in). That is exact because a comment
  ends at its line's newline and the unit after a newline is never escaped (a backslash before
  it takes the newline). `slot_cut` answers a cut text (`blank(t, n)`, n below the length) from
  the kept answer by scanning the cut's line alone; `slot_end` reads the preamble's end from the
  kept answer. No allocator: regions from `memory.grow` and a free list of 32 so a buffer that
  grew gives its old region to the next. B1's calls stay, for short texts.
- `src/scannative.js` keeps each slot's text and answer as strings. A text that is not a slot's
  is compared with the slots' (most recently used first, natively, 4096 units at a time, as
  `src/model.js` `incremental` finds an edit); when one stretch changed (at most 8,192 units or
  an eighth of the text), only the inserted units cross in and only the rescanned lines cross
  back, spliced into the answer it holds. A new text crosses once. Texts under 4,096 units go
  whole, as in B1. Any throw from the module (a trap) turns it off for the session and the
  JavaScript answers. Fetched when idle and checked against the hash in the bundle, as before
  (`loadScanLater` in `src/app.js`, unchanged).
- `tex/vendor/scan/rikuy-scan.wasm.b64`, the module as base64 text (76 to a line), so it can be
  committed through the GitHub API, which takes text; `build.mjs` and the tests decode it. 5,164 bytes (`031249cb532c3330…`), rustc 1.83.0; built
  twice here, from this checkout and from a copy in another folder, the same bytes.
- The oracle, `test/scan.test.mjs`: 1,200 random edits over ten streams in turns (four of the
  repository's documents and six random texts; ten streams for eight slots), every step the
  JavaScript's answer whole, cut at a random place, and the preamble's end; a 144,608 unit document
  typed into 300 times; 15 hostile edits (a backslash before an escaped `%`, a comment escaped,
  a comment's newline taken, `\begin{document}` commented out, back, and split over a line,
  an unclosed comment and a backslash at the end, lone surrogates, CRLF, the first line made a
  comment, everything taken out and put back), each cut at every place; a planted incremental
  scan that starts at the edit and not at its line must fail; a module whose splice traps answers
  null, is off, and the JavaScript answers. Three bugs planted in the Rust (no line start, the
  answer's tail not moved, the cut's line not scanned) each failed the test.
- Measured with `node dev/bench_scan.mjs` (node 24.22.1, this box, 8 cores of an Intel Xeon; 188,000
  units of `dev/bench/long/main.tex` repeated, 40 keys at random places, 7 rounds, the median
  per key of the comments made spaces and the preamble's end, the answer read once by a regular
  expression; three runs): JavaScript 0.189 to 0.217 ms, B1 (the whole text in and out) 2.583 to
  2.733 ms, B2 0.262 to 0.275 ms. With the answer not read (`noread`): JavaScript 0.128 to
  0.142 ms, B1 2.437 to 2.583 ms, B2 0.215 to 0.294 ms. So B2 removes about nine tenths of what
  B1 cost per key and is still a little slower than the JavaScript on this text: what is left is
  joining the strings, not the scan. As the bar above says, it lands, and the JavaScript stays the
  fallback; the gain the plan is after comes when later batches read the kept text in the module
  instead of a string (B2b, B3).

## B3, as it landed (the model's text runs)

Landed 2026-12-17. A second module, `rust/runs` to `tex/vendor/runs/rikuy-runs.wasm.b64`, beside the
scanner rather than in it: its own fetch and hash, its own `vendor.yml` job (`runs`), and the
scanner's bytes unchanged (`031249cb…`, checked after the workspace gained the second crate).

- **What it does.** `src/model.js` `textRun` (what `Builder.text` did, now a function of the
  source, the node's offsets and German or not): a text node's characters as the page shows them
  (spaces folded, `--` and `---`, TeX's quotes, the inverted question and exclamation marks, German shorthands, a high
  surrogate kept with the unit after it), each with its source range; and countWords's pattern,
  `/[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200C\u200D'’-]*/gu`. A source (`ctx.src`, a file's text)
  crosses once into one of four slots (sources under 512 units share one); a node is asked by its
  offsets and its characters and ranges come back in two buffers, appended to the segment at once
  (`Acc.add`) instead of a character at a time. `map` stays a JavaScript array, so the model's
  JSON is byte for byte the same. Text under a macro's position map (`ctx.pm`) stays JavaScript,
  as `CPP-PLAN.md` says. `trimInl` stays JavaScript (two anchored patterns at a run's ends).
- **The character classes.** `dev/unitables.mjs` asks node's regular expressions for \p{L},
  \p{N} and \p{M} at every code point and writes `rust/runs/src/unitables.rs`: 1,911 runs of
  one class, `start << 2 | class`, 7.6 KB of the module. It pins **Unicode 16.0** (node 20 and
  22's) in every browser where the module runs; the JavaScript fallback keeps the browser's own.
  `test/runs.test.mjs` makes the table again: equal where node's Unicode is the table's, and on
  another node (24 is 17.0) every code point that differs must be unassigned in one of the two.
- **Hooks.** `setNativeRuns(r, wordsMin)` in `src/model.js`, which never imports the module. The
  page (`loadRunsLater` in `src/app.js`) fetches it when idle, checks the SHA-256 `build.mjs`
  puts in the bundle (`__RIKUY_RUNS__`), and only then hands it in, the word counts from the
  first unit (they measured faster too). A trap turns it off for the session (`runsStats.traps`)
  and the JavaScript answers; nothing has been appended when it fails. `window.rikuy.runs` says
  whether it runs and how often.
- **The module.** 11,055 bytes (`5a3850549c82ea71…`), rustc 1.83.0, the same profile as the scanner
  (`opt-level = "s"`, LTO, one codegen unit; the flags of section 4 not compared yet). Built twice
  here, from this checkout and from a copy in another folder: the same bytes.
- **The oracle**, `test/runs.test.mjs` (in `npm test`, and with the LaTeX-examples corpus in CI's
  test job): every model of the repository's 6 documents and 18 hostile ones (lone surrogates,
  a high surrogate at a node's end, CRLF and CR, unclosed braces, math, commands and arguments,
  nested formatting, comments, escapes, quotes and dashes cut by a command, German shorthands,
  scripts and marks, astral letters, the document's own macros, empty, a 150,000 unit
  paragraph) built three ways (JavaScript; the Rust runs; the Rust runs and word counts) and
  compared as JSON; 465 random edits of them by the full and the incremental build; 6,000
  random text nodes cut anywhere, German or not, into a segment begun or not; a 2 MB node;
  every code point (1,109,413 on node 24, all of them where the Unicode matches) starting a
  word and inside one; 20,000 random runs of word characters, joiners, marks, astral and lone
  surrogates; a planted wrong source range and a planted wrong word count must make the models
  differ; a module whose `text_run` traps gives the JavaScript's model, is off after one trap,
  and answers again when loaded again. On the corpus here: 740 of 740 models the same. Three
  bugs planted in the Rust (an em dash's range one short, the right single quote not joining a
  word, a German shorthand read past the node's end) each failed it.
- **Measured** with `node dev/bench_runs.mjs 15` (node 24.22.1, this box, 8 cores of an Intel Xeon
  shared with other work, so noisy; `dev/bench/long`, 144,440 units, the main file typed into
  before each build so no cache answers; median of 15, six runs): the first build (no hint, two
  passes) 25.1 to 26.4 ms in JavaScript, 21.9 to 24.4 ms with the Rust runs and word counts; the
  page's full build after a key (one pass, the fast path off) 13.2 to 15.6 ms and 12.0 to 13.6 ms.
  The runs alone (the 758 text nodes of one first build made again into fresh segments, each
  segment's text read once as the builder's patterns read it): JavaScript 17.0 to 19.1 ms, Rust
  5.8 to 6.4 ms; the word counts of those 758 segments 1.66 to 1.79 ms and 1.45 to 1.57 ms. So the
  pieces are three times faster, and a whole build gains one to three milliseconds: much of the
  JavaScript's cost was joining a segment's text made a character at a time, which the build
  pays later in its patterns, and the rest of the build (`inl`, `cmd`, the collector) is untouched.
  `CPP-PLAN.md`'s estimate (19 to 13 ms) is not reached by B3 alone; the Builder (B10) is where
  the rest is.

## B4, as it landed (the diff, under the three way merge)

Landed 2026-12-17. A third module, `rust/diff` to `tex/vendor/diff/rikuy-diff.wasm.b64`, beside the scanner and
the runs: its own fetch and hash, its own `vendor.yml` job (`diff`), and the other two modules' bytes
unchanged (`031249cb…` and `d19ca3a2…`, rebuilt after the workspace gained the third crate).

- **What it does.** `src/diff.js` `myers` and `backtrack`, the middle of `diffSeq`: Myers' O(ND) diff with
  every step's 2d + 3 diagonals kept for the way back, the same choice on every tie, `MAXD` (1500)
  and the whole replacement past it, and the empty sides. Everything built on `diffSeq` runs on it:
  `hunks`, `wordDiff`, `changes` (Review's marks), `src/share.js` `merge3`'s line and word edits (a
  coauthor's copy, a git pull, `mergeProjects`), `src/wordsync.js` `alignRuns` and `textHunks` (Word).
  `diffSeq` still cuts the texts and takes off what both share at the ends; `src/diffnative.js` gives
  each distinct string one number (a `Map`, so the module's equality is JavaScript's `===`, with no
  hash that could collide; an item only the new side has needs none), the numbers cross, and the
  ops come back a byte each. Items that are not all strings stay with the JavaScript.
  `merge3`'s own logic (`clash`, `glued`, the words cut by `Intl.Segmenter`, the pairs' balance and
  the widening of a conflict) stays JavaScript: it is regular expressions, the browser's word
  segmenter and a few comparisons per hunk, not where the time is.
- **The JavaScript's first steps.** Numbering every item costs about what the JavaScript's whole
  diff costs where two texts differ in a few places (most of a 6,000 line file hashed, against a
  walk down one diagonal), so `diffSeq` runs the JavaScript first, up to 4 diagonals visited per
  item (`setNativeDiff(f, min, js)`, `js` = 4), and asks the module only when that is not enough.
  Those first steps are the module's first steps, so the answer is the same either way; the oracle
  checks both settings. Chosen with `dev/bench_diff.mjs`: at 1 the paper's Review (36 changes)
  went from 1.25 to 1.75 ms, the line diff numbered at a loss; at 4 and 8 nothing is slower, and 8
  left the rewrite of 64,000 tokens to the JavaScript longer.
- **Hooks.** `setNativeDiff(f)` in `src/diff.js`, which never imports the module. The page
  (`loadDiffLater` in `src/app.js`) fetches it when idle, checks the SHA-256 `build.mjs` puts in the
  bundle (`__RIKUY_DIFF__`), and only then hands it in. A trap turns it off for the session
  (`diffStats.traps`) and the JavaScript answers; nothing is kept between calls. `window.rikuy.diff`
  says whether it runs and how often; `test/review.py` R4 loads it in the page under the hosted
  policy and runs the rest of R4 on it.
- **The module.** 2,980 bytes (`687b5a4acb7c3d05cb927a6c24f1fcab1e15c2bf2828a94c09ca3e3b6588212a`), rustc
  1.83.0, the same profile as the others, no allocator (one region taken with `memory.grow`; the
  trace at most (MAXD + 1)(MAXD + 3) numbers, 9 MB, as the JavaScript's). Built twice here, from
  this checkout and from a copy in another folder: the same bytes.
- **The oracle**, `test/diff.test.mjs` (in `npm test`, and with the LaTeX-examples corpus in CI's test
  job), each answer three ways (the JavaScript; the module answering every diff; the page's
  setting) and compared as JSON: 20,000 random pairs of 1 to 5 symbols (ties everywhere) against
  `myers` op for op; MAXD's edge (1500 edits a diff that keeps the one item in common, 1501 the
  whole replacement, and both inside a longer text through `diffSeq`); 15 hostile pairs (empty
  sides, identical, CRLF against LF, CR alone, lone surrogates, a surrogate pair cut, `__proto__`
  and `constructor` as lines, a 10,000 unit line, blank lines, repeated lines, a paragraph joined
  and one split, TeX) through `hunks`, `changes`, `wordDiff`, `textHunks` and a character diff; items that
  are not strings (NaN) left to the JavaScript; every document of the repository with 1 to 2000
  random edits (words, lines doubled, dropped, moved, line ends changed), its lines shuffled, and
  `merge3` on random three way edits (by words and by lines, both ways round, a side emptied, line
  ends changed: the text, the clean flag and how wide a conflict was taken); a rewrite of 160,000
  tokens; a 2 MB text with 30 edits; `alignRuns` of a text against its reverse. `test/share.test.mjs`,
  `test/review.test.mjs` and `test/word.test.mjs` pass again with the module answering every diff
  (297, 49,227 and 2,491 diffs; `test/diffrust.mjs` preloaded). A module whose ops break one tie the
  other way (every op still valid) must make Review's changes differ; a module whose `run` traps
  gives the JavaScript's answer, is off after one trap, and answers again when loaded again. On
  the corpus here: 911 documents, 1,852 edited pairs and 1,902 merges (1,179 with a conflict, taken
  by lines, paragraph, environment and file), 3,783 answers the same three ways, 69,676 diffs the
  module answered. Three bugs planted in the Rust each failed it: the forward step's tie (`<` as
  `<=`), the way back's tie, and MAXD one short.
- **Measured** with `node dev/bench_diff.mjs 15` (node 24.22.1, this box, 8 cores of an Intel Xeon
  shared with other work; medians of 15, three runs; the page's setting):

  | case | JavaScript | Rust |
  |---|---|---|
  | `changes()`, the paper (`dev/bench/long`), 36 changes | 1.15 to 1.27 ms | 1.12 to 1.28 ms |
  | `changes()`, a generated document of 3000 paragraphs, 443 changes | 7.67 to 8.74 ms | 7.14 to 7.74 ms |
  | `merge3`, the paper, 1 % of the lines a side | 0.34 to 0.36 ms | 0.32 to 0.37 ms |
  | `merge3`, generated, 1 % a side (61 lines) | 1.68 to 1.81 ms | 1.63 to 1.87 ms |
  | `merge3`, generated, 1648 lines a side | 31.1 to 33.6 ms | 18.3 to 19.0 ms |
  | `diffSeq`, the paper's 526 lines shuffled (past MAXD) | 2.22 to 2.90 ms | 1.26 to 1.43 ms |
  | `wordDiff`, a rewrite of 64,000 tokens | 26.6 to 26.8 ms | 19.7 to 20.2 ms |
  | `wordDiff`, one short line (30 tokens), 1000 times | 2.24 to 2.44 ms | 2.18 to 2.54 ms |

  So the worst merge is 1.7 times faster and a diff past MAXD about twice, where the plan
  estimated three: the rest of those cases is the JavaScript around the diff (the texts cut by
  regular expressions, the ops made into `[op, item]` pairs, hunks joined into strings), which this
  batch leaves, and the numbering. Where the texts differ in a few places nothing changes, by
  design. Nothing here is on the keystroke path. The next step, if it is wanted, is the cutting
  and the hunks in the module, from texts it already holds (B2's slots), so only offsets cross.

## B5, as it landed (the bibliography reader)

Landed 2026-12-17. `src/bib.js`'s `parseBib` (entries, `@comment`, `@preamble`, `@string` macros,
the twelve months, `#` joining, nested braces, quoted strings, escapes, unclosed entries, and exact
`s`/`e` offsets) runs in Rust (`rust/bib`, built to `tex/vendor/bib/rikuy-bib.wasm.b64`, 76-char
base64 text, rebuilt and SHA-256 diffed by `vendor.yml`'s `bib` job). Texts shorter than 128 UTF-16
units stay with the JavaScript (`BIB_MIN = 128`).

- **The glue**, `src/bibnative.js`: copies the `.bib`'s UTF-16 units once, calls `run(n)`, and reads
  back a flat `Int32Array` of offsets into `src` (plus negative indices into `CONSTS` for the twelve
  months and `Object.prototype`/`Object` strings). Single-piece values slice `src` directly with no
  extra copy, and the `Map` and field objects are built in the same assignment order as the
  JavaScript (`src/bib.js` `parseBibJS`). `src/app.js` `loadBibLater` fetches
  `core/rikuy-bib-<hash>.wasm` when idle, checks its SHA-256 against `__RIKUY_BIB__`, and hands it
  in via `setNativeBib`. Any trap turns the module off for the session (`bibStats.traps`) and falls
  back to the JavaScript; `window.rikuy.bib` reports status and counters; `test/refs.py` verifies it
  loads in Chromium under the hosted CSP and runs its source tests on it.
- **The module.** 8,330 bytes (`46530189c3011fdd7f01b772c59f9ac8451da8cb74735c004cb6c400368aa3f1`),
  rustc 1.83.0, `#![no_std]` with a bump allocator over `memory.grow` reset at every `prep`, zero
  external crates. Built twice here from two different directories: identical bytes.
- **The oracle**, `test/bib.test.mjs` (in `npm test`, and with the LaTeX-examples corpus in CI's
  test job): 542 three-way comparisons (JavaScript, Rust forced with `min = 0`, and page setting
  `min = 128`) with 0 differences across all 4 repository `.bib` files, all 12 LaTeX-examples corpus
  `.bib` files, 500 seeded random `.bib` texts (macros, `#`, nested braces, quotes, junk, random
  truncations), 27 hostile edge cases (empty, Unicode whitespace/BOM, unclosed braces/quotes with
  trailing `\`, `@comment`/`@preamble` bracket rules, month overrides, `__proto__`/`constructor`,
  over-window tokens, lone surrogates/emoji, CRLF/CR, duplicate keys/fields, crossref, non-string),
  macro blowup past `PIECE_LIMIT` falling back cleanly without trapping, planted wrong answer
  caught, planted trap disabling the module and falling back to JS, and `test/model.test.mjs`
  passing with `--import ./test/bibrust.mjs`.
- **Measured** with `node dev/bench_bib.mjs /tmp/le` (node 24.22.1, this box, 3 runs, medians):

  | case | JavaScript | Rust | speedup |
  |---|---|---|---|
  | `dev/bench/long/refs.bib` (10 KB) | 0.132 to 0.162 ms | 0.068 to 0.074 ms | 1.93 to 2.20× |
  | macro-heavy `.bib` (250 KB, 1,200 entries) | 4.275 to 4.425 ms | 1.728 to 1.788 ms | 2.39 to 2.56× |
  | synthetic 2 MB `.bib` (7,872 entries) | 27.138 to 27.685 ms | 11.700 to 11.854 ms | 2.29 to 2.36× |
  | corpus 12 `.bib` files (276 KB) | 1.935 to 1.997 ms | 1.343 to 1.377 ms | 1.44 to 1.45× |

  A 2 MB `.bib` drops from ~27.5 ms to ~11.8 ms (under `CPP-PLAN.md`'s 15 ms target). `texToPlain`
  stays in JavaScript (calling `parse()` and `.normalize('NFC')`) so the module needs no NFC table
  or second TeX parser.

## B6, as it landed (the TeX worker's byte work)

Landed 2026-12-17. `tex/engine.js`'s synchronous byte work — SHA-256 (`sha256hex`, used for mirror
pack hash checks and preamble format cache keys), synchronous gunzip (`gunzipSync`, used for
synchronous pack/mirror fetches during TeX's lazy file reads, SyncTeX parsing, and the fallback in
`gunzip`), and Type 1 font cipher restoration (`t1xRestore`, restoring charstring `r = 4330` and
eexec `r = 55665` ciphers from `T1X1` to `.pfb`) — runs in Rust (`rust/bytes`, built to
`tex/vendor/bytes/rikuy-bytes.wasm.b64`, 76-char base64 text, rebuilt and SHA-256 diffed by
`vendor.yml`'s `bytes` job).

- **The glue**, `tex/engine.js` (classic worker) and `src/bytesnative.js` (ES module for Node tests
  and benchmarks): `build.mjs` writes `dist/core/rikuy-bytes-<hash>.wasm`, passes
  `__RIKUY_BYTES__`, and stamps `BYTES_INFO` into `dist/tex/engine.js`. `boot()` starts
  `loadBytesLater()` in parallel with `tree.wasm`, fetches `../core/rikuy-bytes-<hash>.wasm`,
  verifies its SHA-256 (via `crypto.subtle` or `sha256hexJS`), and activates the module. A Wasm
  trap turns the module off for the session (`bytesStats.traps`) and falls back to JavaScript
  (`sha256hexJS`, `fflate.gunzipSync`, `t1xRestoreJS`). Invalid gzip (including bad CRC-32 or
  ISIZE, which `fflate.gunzipSync` does not verify) and invalid `T1X1` return `-2` and throw
  cleanly without disabling the module.
- **The module.** 16,039 bytes (`1301dd312b7cca01f287946e9181119b9b1ec8d98751897c386fdce7fc26589f`),
  rustc 1.83.0, `#![no_std]`, zero external crates, two growable linear-memory regions (growing in
  place when at the top of memory), slicing-by-4 IEEE CRC-32 (table built lazily at runtime), 9-bit
  primary + secondary DEFLATE Huffman lookup tables, and multi-member RFC 1952 support. Built twice
  here from two different directories: identical bytes.
- **The oracle**, `test/bytes.test.mjs` (in `npm test`): FIPS 180-4 SHA-256 vectors + 22 block
  boundaries + 80 seeded random buffers; gunzip across stored/fixed/dynamic/RLE/Huffman-only DEFLATE
  modes, RFC 1952 header flags (`FTEXT`/`FEXTRA`/`FNAME`/`FCOMMENT`/`FHCRC`), multi-member
  concatenation, 60 random payloads, and all three repository `.tar.gz` archives (~21.5 MB
  compressed); 16 hostile/malformed gzip inputs; structured + large-varint + 50 random `T1X1`
  fonts and 6 hostile `T1X1` inputs; end-to-end `tex/engine.js` VM wiring; planted wrong answer
  and planted Wasm trap fallback.
- **Measured** with `node dev/bench_bytes.mjs` (node 24.22.1, this box, 11 rounds, medians):

  | case | JavaScript | Rust | speedup |
  |---|---|---|---|
  | SHA-256 (1 MiB) | 6.66 ms | 5.05 ms | 1.32× |
  | SHA-256 (8 MiB) | 56.84 ms | 42.71 ms | 1.33× |
  | `gunzipSync` (LaTeX pack ~840 KB) | 1.47 ms | 1.13 ms | 1.30× |
  | `gunzipSync` (`inputs/generated.tar.gz`, 7.0 MB) | 96.99 ms | 67.89 ms | 1.43× |
  | `t1xRestore` (64 KB font, 256 glyphs) | 0.81 ms | 0.29 ms | 2.81× |
  | `t1xRestore` (512 KB font, 1,024 glyphs) | 6.81 ms | 2.23 ms | 3.06× |

  Rust `gunzipSync` is ~1.30–1.43× faster than `fflate.gunzipSync` while also verifying CRC-32 and
  ISIZE (which `fflate` skips). `t1xRestore` is ~2.8–3.1× faster.

## B10a, as it landed (the sources kept by splices, and the script count)

Landed 2026-12-17. The profile after B3 said where the model's time is, and it is not one place.
Measured with `node --cpu-prof` on `dev/bench/long` (node 24.22.1, this box), the C++ core's
parse and the Rust runs loaded as the page loads them (the node benchmarks before this ran the
JavaScript parser, which the page does not):

- **The page's full build after a key** (the fast path off, about 12 ms): the Builder's inline
  path 40 % (`inl`, `text` 29 % of it, `cmd` 10 %), of which B3's JavaScript glue (`nativeText`,
  the segment's `map` pushed a number at a time) is about 12 %; **`documentLang` 12 %**, nearly all
  of it `textLang`'s pattern tested per character over 20,000 units of prose; the citations and
  the reference list (`refList`, `citeInfo`, `formatPlain`) 10 %; the garbage collector 8 %; the
  C++ parse 7 %; `scanUserSigs` 4 %; B3's `put`, the whole file copied into the module again
  because it changed, 3 %.
- **The keystroke's build** (the fast path, about 1.75 ms): **B3's `put` 20 %**, the whole
  144,440 unit file copied a unit at a time into the runs module to build one paragraph; the C++
  core's whole parse 36 % (its own copy 7 %); `incremental`'s own JavaScript and `movedUnit` 21 %.

The Builder itself (B10 proper, about 4,000 lines of `model.js` with every reader of the model
behind it) has no single hot path that would move these numbers by itself, and an incremental
parse in the core (B2b) is a change to the C++ parser first. So this batch took the two pieces
that are self-contained and measured:

- **A source kept by splices.** `rust/runs` `src_splice(slot, start, del, ins)`: the units after
  the edit moved along in the slot (the slot grown, its text kept, where it must), the answer
  buffers grown with it, and the address to write the inserted units at; 0 when the edit is no
  edit of the slot (the slot is then empty). `src/runsnative.js` `hold` asks the slots most
  recently used first: one whose source is this one with one stretch changed (compared natively,
  4096 units at a time, as `src/scannative.js` does) takes the splice; an edit larger than
  max(8192, an eighth of the text) sends the source whole, into a slot no source holds, else the
  one used longest ago. Sources under 512 units go whole into the small slot, as before.
- **The script count.** `src/scripts.js` `textLang`'s loop is now `scriptCounts(t)`, the
  reference: the letters (`\p{L}`) and how many are kana, Hangul, Han, Arabic and Hebrew, code
  point by code point, in that order. `rust/runs` `scripts()` counts the same over the text put
  at `words_in`. Its `\p{L}` is the committed table, which now tells `\p{L}` (1) from `\p{N}`
  (3) (`dev/unitables.mjs`, made again with node 20, Unicode 16.0; the word count takes 1 or 3 to
  start a word, as before). `setNativeScripts` in `src/scripts.js`, which never imports the
  module; the page hands it in with the runs (`loadRunsLater`). A trap turns the whole module off
  for the session, and the JavaScript answers.
- **The module.** 13,530 bytes (`d19ca3a22f98cc51…`), from 11,055: the L/N split made the table
  longer, and the two functions. rustc 1.83.0, the same profile; built twice here, from this
  checkout and from a copy in another folder: the same bytes. The scanner is unchanged
  (`031249cb…`). `vendor.yml`'s `runs` job rebuilds it and compares.
- **The oracle**, `test/runskeep.test.mjs` (in `npm test`; with the LaTeX-examples corpus in CI's
  test job): ten streams (five of the repository's documents, five random texts) edited in bursts
  through the four slots, 1,500 steps, each asked at six random places and whole and compared with
  `textRun` (1,151 of them splices here); `dev/bench/long` typed into 300 times, every key a
  splice; 15 hostile splices (at either end, the first or last unit out, a surrogate pair cut, a
  lone high surrogate at the end, CRLF made CR, all but 600 units out, under the small slot's size
  and back, an edit too large to splice, the same text, a 2 MB paste and out again); seven sources
  through four slots; the repository's documents edited at random, 400 edits, by the full and the
  incremental build, built three ways (JavaScript; the Rust with splices; the Rust putting every
  source whole) and compared as JSON (with the corpus: 721 documents, 5,768 edits, all the same);
  every code point counted both ways, by blocks of 2,048 and every 64th alone (all of them where
  node's Unicode is the table's, as on node 20 and 22; on node 24 the 4,644 whose letterhood the
  two versions assign differently are left out, each unassigned in one of them); 20,000 random
  texts of every script; `documentLang` the same on 13 hostile documents (Chinese, Japanese,
  Korean, Arabic, Hebrew, English with a Chinese name, babel's English over Chinese, half and half,
  astral Han, lone surrogates, the 20,000 unit cut inside a pair, no body, empty) and on the
  repository's documents (734 with the corpus); a planted wrong splice and a planted wrong count
  must fail; a module whose splice or count traps answers nothing, is off, once, and the
  JavaScript answers. Three bugs planted in the Rust each failed it: the units after the edit not
  moved (four checks), the kana's last unit left out (the code points), the digits made letters
  (the code points and the random texts). `test/runs.test.mjs` (B3's oracle) passes unchanged,
  with the corpus too.
- **Measured** with `node dev/bench_b10.mjs 15` (node 24.22.1, this box, 8 cores of an Intel Xeon
  shared with other work, so noisy; the C++ core and the runs loaded, as the page has them; median
  of 15 rounds, of 60 for the keystroke; three runs each, the commit before this one from
  `git archive 22873097` and this one, in turns):

  | | B3 (22873097) | B10a |
  |---|---|---|
  | `dev/bench/long` (144,440 units), first build | 19.24 to 22.87 ms | 16.83 to 18.68 ms |
  | its full build after a key | 10.21 to 11.43 ms | 9.06 to 9.96 ms |
  | its keystroke (the fast path) | 1.49 to 1.64 ms | 1.24 to 1.32 ms |
  | 1,500 paragraphs (374,528 units), first build | 36.88 to 40.52 ms | 35.31 to 36.79 ms |
  | its full build after a key | 21.20 to 24.57 ms | 20.19 to 21.50 ms |
  | its keystroke (the fast path) | 4.46 to 4.91 ms | 3.46 to 3.94 ms |

  The runs module's whole puts per run of the benchmark went from 364 to 2 (362 splices), and
  `documentLang` counted in Rust 188 times. So about a tenth off a full build and a fifth off a
  keystroke's model. What is left on the keystroke is the core's whole parse and its copy of the
  text (a splice into the C++ core, then B2b's incremental parse), and on a full build the
  Builder's inline path, the citations (B5) and the garbage the segments make.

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

## B7, as it landed (zip and XML: Word files and project zips)

Landed 2026-12-19. Word `.docx` zip/XML handling (`src/docx.js` `unzip`, `zip`, `parseXml`) and
project `.zip` import/export (`src/app.js`) now run in Rust (`rust/zip`, built by
`sh tex/build_tools.sh zip` to `tex/vendor/zip/rikuy-zip.wasm.b64`, checked by `vendor.yml`'s
`zip` job).

- **How it loads.** `build.mjs` decodes the module to `dist/core/rikuy-zip-<hash>.wasm` and
  embeds its SHA-256 (`__RIKUY_ZIP__`) in both the page bundle and the Word worker
  (`src/wordworker.js`). The page fetches it when idle (`loadZipLater`) or immediately on first
  project `.zip` import/export (`loadZipNow`), verifies its SHA-256, and runs `nativeUnzipRaw` /
  `nativeZipRaw` without fetching JSZip from a CDN. The Word worker loads and verifies the same
  module and wires it into `src/docx.js` via `setNativeZip`. A WebAssembly trap disables the
  module for the session (`zipStats.traps`) and falls back cleanly to JavaScript (`unzipJS`,
  `zipJS`, `parseXmlJS` in `src/docx.js`; JSZip fallback in `src/app.js`). Hostile or malformed
  inputs return negative error codes and throw cleanly without disabling the module.
- **The module.** 27,390 bytes (`664545759f10baf5280cd949ec003edd7d9e2c3606a17d3aa57b90996534aa06`),
  rustc 1.83.0, `#![no_std]`, zero external crates, three growable linear-memory regions
  (`IN`, `OUT`, `AUX`), slicing-by-4 IEEE CRC-32, 9-bit primary + secondary RFC 1951 DEFLATE
  inflater, 32 KiB LZ77 hash-chain + fixed Huffman RFC 1951 DEFLATE compressor with stored
  fallback, central directory pre-inflation size/count/ZIP64 (GHSA-px8p-9vwx-vf98) validation,
  optional partial recovery for damaged project zips, and UTF-16 XML reader with DTD refusal and
  depth cap. Built twice from two different directories: identical bytes.
- **The oracle**, `test/zip.test.mjs` (in `npm test`): CRC-32 against Node `zlib.crc32`; ZIP
  read/write interop against `fflate` and `JSZip` across empty, stored, deflated, UTF-8, and
  directories; 80 seeded random multi-file round-trips; hostile/malformed zips (bad CRC,
  truncated, unsupported method, encrypted, GHSA-px8p-9vwx-vf98 ZIP64 bomb, declared size bomb,
  entry cap, path traversal, DTD) with 0 traps; XML parser parity against `parseXmlJS` across edge
  cases, hostile XML (DTD, 401 depth, size cap, strict malformed), and 300 seeded random documents;
  planted wrong answer and planted Wasm trap fallback. Full `test/word.test.mjs` (87 groups with
  real pandoc, 2,946 Rust zip/XML calls, 0 traps) and full Chromium `test/files.py` pass.
- **Measured** with `node dev/bench_zip.mjs` (node 24.22.1, this box, medians):

  | case | JavaScript | Rust | speedup |
  |---|---|---|---|
  | `parseXml` (1 MB `document.xml`) | 23.15 ms | 12.58 ms | 1.84× |
  | `parseXml` (5 MB `document.xml`) | 104.74 ms | 63.60 ms | 1.65× |
  | `unzip` (1 MB docx, vs JSZip) | 2.21 ms | 1.68 ms | 1.31× |
  | `unzip` (1 MB docx, vs fflate, with CRC-32) | 1.42 ms | 1.70 ms | 0.83× |
  | `zip` (1 MB docx, vs fflate) | 10.27 ms | 3.10 ms | 3.32× |
  | `zip` (1 MB docx, vs JSZip) | 10.43 ms | 3.10 ms | 3.37× |

## B8, as it landed (the small pure functions)

Landed 2026-12-19. Every B8 candidate from `CPP-PLAN.md` was benchmarked in Node 24 with
crossing included, and only the functions that are faster with crossing included were ported
to Rust (`rust/pure`, built by `sh tex/build_tools.sh pure` to
`tex/vendor/pure/rikuy-pure.wasm.b64`, checked by `vendor.yml`'s `pure` job).

- **How it loads.** `build.mjs` decodes the module to `dist/core/rikuy-pure-<hash>.wasm` and
  embeds its SHA-256 (`__RIKUY_PURE__`) in the page bundle. The page fetches it when idle
  (`loadPureLater` in `src/app.js`), verifies its SHA-256, and wires `nativeScanProblems`,
  `nativeParseTeXLog`, `nativeWordsIn`, and `nativeCountScripts` into `src/problems.js`,
  `src/tex.js`, `src/spell/words.js`, and `src/scripts.js`. A WebAssembly trap disables the
  module for the session (`pureStats.traps`) and falls back cleanly to JavaScript.
- **The module.** 46,574 bytes (`d4b031580875da40624bfed01c72da745f0c115ea0c7581f2f63b61774b268ec`),
  rustc 1.83.0, `#![no_std]`, zero external crates, bump allocator reclaimed on every `prep()`,
  sharing the committed Unicode class table `rust/runs/src/unitables.rs`. Built twice from two
  different directories: identical bytes.
- **The oracle**, `test/pure.test.mjs` (in `npm test`): 1,045 JSON-for-JSON (key-order-preserving)
  oracle checks across every sample `.tex` document in the repository, edge cases and hostile
  inputs for all four functions, 850 seeded random fuzz cases (150 multi-file TeX documents for
  `findProblems`/`missingFigures`, 200 TeX logs for `parseTeXLog`, 300 mixed-Unicode strings for
  `wordsIn`, 200 mixed-script documents for `scriptsIn`), a planted wrong answer caught, and a
  planted WebAssembly trap disabling the module and falling back to JavaScript. All existing
  unit suites (`texlog`, `spell`, `scripts`, `scriptplan`, `graphs-review`) pass.
- **Measured** with `node dev/bench_pure.mjs` (node 24.22.1, this box, medians, crossing included):

  | ported function | JavaScript | Rust | speedup |
  |---|---|---|---|
  | `findProblems` (330 KB doc, 0 problems) | 4.07 ms | 3.39 ms | 1.20× |
  | `findProblems` (330 KB doc, 20 problems) | 5.50 ms | 3.56 ms | 1.54× |
  | `findProblems` (180 KB doc, 1,500 problems) | 135.37 ms | 3.51 ms | 38.52× |
  | `parseTeXLog` (223 KB compile log) | 3.21 ms | 3.10 ms | 1.04× |
  | `wordsIn` (330 KB single call) | 6.80 ms | 1.73 ms | 3.94× |
  | `wordsIn` (190-char paragraph × 1,500 calls) | 8.38 ms | 2.46 ms | 3.41× |
  | `scriptsIn` (72 KB mixed-script doc; ASCII stays 0.001 ms JS fast path) | 5.65 ms | 1.20 ms | 4.72× |

- **Kept in JavaScript** (crossing cost exceeds JS runtime on realistic workloads):

  | candidate | realistic workload | JS median | why kept in JS |
  |---|---|---|---|
  | `Layout.plan` (`src/layout.js`) | 3,000 items → 194 pages | 0.27 ms | Packing 3,000 item structs + reconstructing 194 page objects across Wasm exceeds 0.27 ms |
  | `hashText` (`src/widget.js`) | 330 KB string | 0.43 ms | Tight JS FNV-1a `charCodeAt`/`Math.imul` loop matches UTF-16 copy-in cost |
  | `textSig` (`src/ui/dom.js`) | 330 KB project | 0.67 ms | Same tight FNV-1a loop across files |
  | `siunitx` (`src/siunitx.js`) | 200 `\qty` calls | 0.04 ms (0.2 µs/call) | Per-call string crossing is slower than JS |
  | `fenceSource` / `unfence` (`src/fences.js`) | 100 real 75–100 char equations | 0.53 ms (5.3 µs/call) | Per-equation crossing + JS `isTall` callback is slower |
  | `hfRuns` (`src/layout.js`) | 100 header/footer runs | 1.23 ms (12 µs/call) | Short header strings called per page style |
  | `wordbidi.resolve` (`src/wordbidi.js`) | 100 × 500-char paragraphs | 0.41 ms (4.1 µs/call) | Per-paragraph array crossing is slower |

## B2b, as it landed (incremental LaTeX parser in Rust)

Landed 2026-12-20. Full `parseJS` parity plus 8 persistent spliced slots in `rust/parse` (`#![no_std]`, zero external crates, segregated power-of-2 free-list allocator over `wasm32::memory_grow`).

- **The module.** `tex/vendor/parse/rikuy-parse.wasm.b64`, 72,133 bytes Wasm (`4f5dcf504c2e657c…`), rustc 1.83.0 (`rust/rust-toolchain.toml`), LTO, 1 codegen unit, `--remap-path-prefix`. Built twice from two independent directories: identical bytes. `sh tex/build_tools.sh parse` reproduces it; `vendor.yml`'s `parse` job checks it.
- **How incremental parsing works.** Each of the 8 slots keeps its UTF-16 source text and the top-level child spans (`ChildMeta`) of the `document` environment. On a single-stretch edit inside `document` (detected via 4096-unit chunk diff in `src/parsenative.js`), only the inserted UTF-16 code units cross into Wasm (`slot_splice`). Rust splices the text in place, backs up to the safe boundary before the edit, re-parses only the touched top-level `document` children until exact resync (checking text/par/comment-newline boundaries, `failedScan == 0`, `had_unclosed == false`, and intact `\end{document}`), shifts downstream child spans in place, and returns only the newly parsed children. `src/parsenative.js` reuses untouched prefix nodes and immutably clones-and-shifts downstream nodes (including `def.bs`/`def.be` on in-document `\newcommand`/`\def`), so previously returned ASTs stay immutable. Any preamble edit, `userSigs` change, unclosed construct, or `\begin{document}`/`\end{document}` edit falls back cleanly to a full slot re-parse.
- **Wiring.** `src/parsenative.js` wires into `src/parser.js` via `setRustParse` (preferred over C++ core / `parseJS` once loaded), fetched when idle in `src/app.js` (`loadParseLater`) and SHA-256 verified against `__RIKUY_PARSE__`. A Wasm trap disables the module for the session (`parseStats.traps`) and falls back to JS/C++.
- **The oracle.** `test/parse_rust.test.mjs` (in `npm test`): all repository documents + 1,500-paragraph generated doc, 3,000 seeded random TeX inputs, 200 UTF-8/UTF-16 round-trips incl. lone surrogates, CRLF, depth > 200 fallback, `MATH_BUDGET` exhaustion, 1,200 incremental splice edits across 10 streams (exercising 8-slot LRU eviction and verifying immutability at every step), 200-keystroke typing burst on `dev/bench/long/main.tex`, 13 targeted tricky transitions, planted wrong answer rejection, and planted Wasm trap fallback (4,441 oracle checks, 36/36 assertions).
- **Measurements** (`dev/bench_parse_rust.mjs`, Node 24.22.1 medians, Wasm crossing + JS AST construction included):

  | workload | `parseJS` | C++ core | Rust full | Rust incr (50% mid) | Rust incr (95% end) |
  |---|---|---|---|---|---|
  | 141 KB paper (`dev/bench/long/main.tex`) | 1.89 ms | 0.76 ms (2.49×) | 0.79 ms (2.38×) | 0.14 ms (**13.36×** vs JS, **5.35×** vs C++) | 0.10 ms (**18.49×** vs JS, **7.41×** vs C++) |
  | 330 KB doc | 4.45 ms | 1.31 ms (3.40×) | 1.94 ms (2.30×) | 0.26 ms (**16.93×** vs JS, **4.98×** vs C++) | 0.18 ms (**24.85×** vs JS, **7.30×** vs C++) |

## B11, as it landed (line-breaking & paragraph height engine, research)

Landed 2026-12-20. See `docs/handoff/RUST-B11-LINE.md` for full measurements, divergence
analysis, and the follow-up hybrid layout strategy.

- **The module**, `rust/line` (`tex/vendor/line/rikuy-line.wasm.b64`, rebuilt and SHA-256 diffed by
  `vendor.yml`'s `line` job): **14,979 bytes**
  (`659d9213768fffe17890f29a5f0c5fbe8e257f7f7a156ac325cd3c78f6e664fa`), `#![no_std]`, zero
  external crates, `rustc 1.83.0`, verified byte-for-byte identical across two build directories.
  Takes a persistent `f64` font advance table (ASCII, Latin-1, sorted Unicode extras, fallback/CJK/
  tab/stretch/shrink) and a flat batch of UTF-16 paragraphs, returning line counts, pixel heights,
  and optional UTF-16 line break offsets in one crossing. Implements both fast greedy (CSS
  `overflow-wrap: break-word` / `anywhere`, normal and `pre-wrap`) and Knuth-Plass optimal line
  breaking.
- **The glue**, `src/linenative.js` + `src/app.js` (`loadLineLater`, `__RIKUY_LINE__`,
  `window.rikuy.line`): loads when idle, SHA-256 verified, bit-exact JS fallback
  (`breakParagraphsJS`), Wasm trap disables module (`lineStats.traps`). `src/layout.js` DOM
  `measure()` stays unchanged by default.
- **The oracle**, `test/line_rust.test.mjs` (in `npm test`): 1,059 bit-exact checks across greedy,
  Knuth-Plass, `pre-wrap`, edge cases, repo samples, 360 seeded random paragraphs, planted wrong
  answer, and planted Wasm trap.
- **Measured** with `node dev/bench_line_rust.mjs --chromium` (Node 24.22.1 + headless Chromium):
  - Node 24 (Wasm crossing included): 3,000 paras (919 KB) Greedy 26.62 → 9.22 ms (**2.89×**),
    Knuth-Plass 66.04 → 21.73 ms (**3.04×**).
  - Headless Chromium DOM `measure()` vs `rust/line`: 1,500 paras default `.flow` 87.0 → 4.7 ms
    (**18.5×**), 3,000 paras default `.flow` 131.4 → 9.4 ms (**14.0×** Greedy, 96.67% exact / 100%
    within ±1 line) and 19.2 ms (**6.8×** Knuth-Plass, **100.00% exact**); plain CSS and `.it.tex`
    `pre-wrap` match **100.00% exact** (0.00 px error).

## B9 (Phase 1), as it landed (pure preamble and source readers)

Landed 2026-12-20. Pure preamble, page, look, style, list, and reference readers across six
modules (`src/preamble.js`, `src/pagesrc.js`, `src/looks.js`, `src/styles.js`, `src/lists.js`,
`src/refsrc.js`) ported to `rust/edits` (built by `sh tex/build_tools.sh edits` to
`tex/vendor/edits/rikuy-edits.wasm.b64`, checked by `vendor.yml`'s `edits` job).

- **How it loads.** `build.mjs` decodes the module to `dist/core/rikuy-edits-<hash>.wasm` and
  embeds its SHA-256 (`__RIKUY_EDITS__`) in the page bundle. The page fetches it when idle
  (`loadEditsLater` in `src/app.js`), verifies its SHA-256, and wires `setNativePreamble`,
  `setNativePageSrc`, `setNativeLooks`, `setNativeStyles`, `setNativeLists`, and
  `setNativeRefSrc`. A WebAssembly trap disables the module for the session
  (`editsStats.traps`) and falls back cleanly to JavaScript. `src/editsnative.js` caches the
  last input string by identity (`===`) and calls `reuse()` to avoid re-copying the preamble
  across repeated queries on the same file.
- **The module.** 42,309 bytes (`31ccfde130b6aaf138f08fa3dbc4c98fb37d88d44b2725ca5021b304cf3f083b`),
  rustc 1.83.0, `#![no_std]`, zero external crates, bump allocator with input-buffer reuse.
  Built twice from two different directories: identical bytes.
- **Ported functions (11 readers across 6 modules):**
  - `src/preamble.js`: `packages`, `parseKV`, `docClass`, `lastCall`, `defines`
  - `src/pagesrc.js`: `geometryPlaces` (and `geometryKeys`)
  - `src/looks.js`: `titleLines`, `readFormat` (and `readHeadLooks`)
  - `src/styles.js`: `thmMakersIn`
  - `src/lists.js`: `listSetup`
  - `src/refsrc.js`: `cmdCalls` (accelerating `refsSetup`, `bibSetup`, `bodyCalls`, etc.)
- **The oracle**, `test/edits_rust.test.mjs` (in `npm test`): 8,417 JSON-for-JSON parity checks
  across all 8 repository `.tex` documents, 8 edge/hostile preambles (nested options, comments
  in options/lists, `\makeatletter`, >20 unclosed `\usepackage[{`, lone surrogates, non-ASCII
  whitespace, CRLF), 320 seeded random preambles, planted wrong answer caught, and a planted
  WebAssembly trap disabling the module (`editsStats.traps === 1`) and falling back to JS.
- **Measured** with `node dev/bench_edits_rust.mjs` (node 24.22.1, this box, 11 rounds, medians
  on a 17.8 KB / 305-line heavy preamble, Wasm crossing included):

  | reader | JavaScript | Rust | ratio |
  |---|---|---|---|
  | `packages` | 0.0575 ms | 0.0932 ms | 0.62× |
  | `parseKV` (200 keys) | 0.0208 ms | 0.0512 ms | 0.41× |
  | `docClass` | 0.0018 ms | 0.0502 ms | 0.04× |
  | `lastCall(geometry)` | 0.0133 ms | 0.0648 ms | 0.21× |
  | `defines(mycmd59)` | 0.0184 ms | 0.0746 ms | 0.25× |
  | `geometryPlaces` | 0.0796 ms | 0.1216 ms | 0.65× |
  | `titleLines` | 0.0335 ms | 0.0912 ms | 0.37× |
  | `readHeadLooks` | 0.1028 ms | 0.1560 ms | 0.66× |
  | `thmMakersIn` | 0.0432 ms | 0.0709 ms | 0.61× |
  | `listSetup` | 0.0497 ms | 0.1070 ms | 0.46× |
  | `cmdCalls(setcounter)` | 0.0136 ms | 0.0148 ms | 0.91× |
  | `refsSetup` | 1.1617 ms | 1.4814 ms | 0.78× |

## B-UI Phase 1, as it landed (the ribbon state & paint-list engine)

Landed 2026-12-20. First UI surface ported under the "Rust core + thin JS DOM binder" architecture:
all pure ribbon state & paint-list decisions moved into `rust/ui` (built by `sh tex/build_tools.sh ui`
to `tex/vendor/ui/rikuy-ui.wasm.b64`, checked by `vendor.yml`'s `ui` job), behind the pure-data
interface in `src/ribbon/paint.js` and `src/uinative.js`.

- **What moved to Rust (`rust/ui`).**
  - `plan_sync` & `plan_rove`: contextual tab visibility & fallback detection, command button
    `disabled` / split-arrow `disabled` / `aria-pressed` states, and roving `tabIndex` target.
  - `plan_gallery`: `gallerySlots`, `tileOrder`, `pageStarts`, full 10-tile paint list
    (DOM order, `hidden`, `aria-pressed`, `aria-disabled`, tooltip-reason flag, `rowWidth`,
    paging arrows), and `#rb-style` narrow `<select>` option states.
  - `plan_pack` & `plan_two_lines`: laid-out group column packing and optimal two-line button
    label wrapping.
  - `plan_fit` & `plan_fold_sets`: responsive `ribbonFit` step planner / fold order and the
    2^N touch-screen fold-set subset search.
- **How it loads.** `build.mjs` decodes the module to `dist/core/rikuy-ui-<hash>.wasm` and
  embeds its SHA-256 (`__RIKUY_UI__`) in the page bundle. The page fetches it when idle
  (`loadUiLater` in `src/app.js`), verifies its SHA-256, and exposes `window.rikuy.ui`
  (`{ on, stats, load, forceJs }`). A WebAssembly trap disables the module for the session
  (`uiStats.traps`) and falls back cleanly to JavaScript; `app.ui.forceJs(true)` switches to
  the JS reference on demand so browser tests verify both ways.
- **The module.** 27,004 bytes (`5ac7b3b7e8873bbd0690331bd2e3242d9c4c6ece460a6820fa6cad67fac4b719`),
  rustc 1.83.0, `#![no_std]`, zero external crates, bump allocator reclaimed on every `prep()`.
  Built twice from two different directories: identical bytes.
- **The oracle & browser tests.** `test/ui_rust.test.mjs` (in `npm test` & `.github/ci-shards.json`):
  1,252 JSON-for-JSON oracle checks across all ribbon tabs, formatting/cursor contexts, gallery
  states, every real layout group & label, all viewport flag combinations, and 600+ seeded random
  state vectors, plus `forceJs` toggle, planted wrong answer caught, and planted Wasm trap fallback.
  Chromium suites pass with Rust active (`test/tabs.py` 167/167, `test/consistency.py` 23/23 with
  0 violations, `test/power.py` 263/263), and dual-mode browser verification confirms 18/18
  tab × width DOM snapshots are identical between Rust-active and JS-fallback modes (251 Wasm calls,
  0 traps).
- **Measured** with `node dev/bench_ui_rust.mjs` (node 24.22.1, this box, medians of 21 runs, Wasm crossing included):

  | function | JavaScript | Rust | speedup |
  |---|---|---|---|
  | `planSync` (51 open-tab buttons) | 0.60 µs | 1.26 µs | 0.48× |
  | `planSync` (336 all-tab buttons) | 2.63 µs | 3.89 µs | 0.68× |
  | `planRove` (90 controls) | 0.09 µs | 0.34 µs | 0.26× |
  | `planGallery` (10 tiles + 16 opts) | 0.94 µs | 1.27 µs | 0.74× |
  | `planPack` (18 items, small) | 0.18 µs | 0.33 µs | 0.53× |
  | `planTwoLines` ("Table of Contents") | 0.05 µs | 0.10 µs | 0.50× |
  | `planFit` (9 groups, laid-out) | 1.61 µs | 1.07 µs | 1.51× |
  | `planFoldSets` (8 groups, 2^8) | 16.91 µs | 7.02 µs | 2.41× |
  | `planFoldSets` (10 groups, 2^10) | 123.88 µs | 45.93 µs | 2.70× |

## B-UI Phase 2, as it landed (command search, outline tree & status bar in `rust/ui`)

Extended `rust/ui` (`rust/ui/src/{search,outline,status}.rs`, built with `sh tex/build_tools.sh ui`
to `tex/vendor/ui/rikuy-ui.wasm.b64`, checked by `vendor.yml`'s `ui` job) behind `src/uinative.js`
and `src/ui/plan.js`, keeping 100% JavaScript fallback and exact JSON-for-JSON oracle parity.

- **What moved to Rust (`rust/ui`).**
  - `plan_search` (`rust/ui/src/search.rs`): command/label search & ranking (NFD diacritic folding,
    `[a-z][0-9]` splitting, up to 8 words, exact/word-boundary prefix scoring, initials `"toc"`/`"tc"`,
    in-order subsequence `"tbl"`/`"insrt"`/`"eqn"`, recency boost as integer `score2`, deterministic
    tie-breaking) backing Tell Me (`Alt+Q`), QAT dialog, and Customize Keyboard (`src/commands.js`).
  - `plan_outline` (`rust/ui/src/outline.rs`): navigation pane / outline tree level filtering,
    collapse hiding, `--d` indent / `aria-level` / `levelClass` / toggle planning, optional
    ancestor-preserving filter, and active heading resolution (viewport threshold and caret
    `(fileId, offset)`), backing `src/nav.js` (`paintHeadings`, `markCurrentHeading`).
  - `plan_status` (`rust/ui/src/status.rs`): status bar & TeX compile indicator state planner
    (Page X of Y, en-US comma-formatted word & selection counts, problems / warnings & nav badge,
    dirty / browser-storage save states, all TeX compile status labels / announcements / progress,
    and zoom percentage & slider clamping), backing `src/cmd/find.js`, `src/nav.js`, `src/cmd/view.js`,
    and `src/app.js`.
- **The module.** 47,888 bytes (`8cb48daa343e0fc2349f88a4e79a121e60f6222f40af8e43f11f0ba1157b3f88`),
  `rikuy-ui.wasm.b64` 64,693 bytes (`99ba2e1b2be7f5ba058df839f3998d80a54972c4c89d3aeb9615d04de95d571e`),
  rustc 1.83.0, `#![no_std]`, zero external crates, bump allocator reclaimed on every `prep()`.
  Built twice from two independent directories: byte-for-byte identical.
- **The oracle & browser tests.** `test/ui_rust.test.mjs`: 1,981 JSON-for-JSON oracle checks
  (including 450+ Phase 2 seeded random queries, outline trees, and status states, plus `forceJs`,
  planted wrong answer, and planted Wasm trap fallback across Phase 1 and Phase 2 exports).
  Chromium suites pass with Rust active: `test/tabs.py` 167/167, `test/consistency.py` 23/23
  (0 violations), `test/power.py` 263/263, `test/wordmath.py` 101/101, `test/deploy_check.py` 132/132.
- **Measured** with `node dev/bench_ui_rust.mjs` (node 24.22.1, this box, medians of 21 runs, Wasm crossing included):

  | function | JavaScript | Rust | speedup |
  |---|---|---|---|
  | `planSearch` (250 cmds, `"tbl"`) | 402.67 µs | 42.33 µs | 9.51× |
  | `planSearch` (250 cmds, `"insert table"`) | 372.28 µs | 41.19 µs | 9.04× |
  | `planOutline` (200 rows, caret) | 2.55 µs | 7.07 µs | 0.36× |
  | `planOutline` (1,000 rows, caret) | 14.02 µs | 30.47 µs | 0.46× |
  | `planStatus` (full status bar) | 0.80 µs | 2.50 µs | 0.32× |

