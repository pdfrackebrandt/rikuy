# Handoff: work in flight

Rikuy is built by more than one agent: Claude, Grok Bot (Gato), and Pedro himself. Any of
them may stop in the middle of a task (a usage limit, a closed session), and another carries on
from the repository alone. This file is how. Read AGENTS.md first, then this, then the open pull
requests. When this file and a pull request's own Handoff section disagree, the pull request is
newer.

## Start here (2026-12-08)

Pedro's order, decided again on 2026-12-08: **UI and UX for power users first** (he writes math
every day; keys, not modes), then **Rust compiled to WebAssembly for Rikuy's own code, the UI
included**. That replaces the C and C++ direction. `docs/handoff/CPP-PLAN.md` is superseded; its
measurements stay, and `docs/handoff/RUST-PLAN.md` is the plan. The TeX engine and the other
vendored C programs stay as they are. UI rules are in `docs/handoff/UI-PRINCIPLES.md`.

B1, the source scanner, is the first Rust batch: `rust/scan`, `tex/vendor/scan/rikuy-scan.wasm`
(2,024 bytes), the JavaScript kept as the fallback and the oracle (`test/scan.test.mjs`).
B2 keeps the texts in the module and sends an edit as a splice (5,164 bytes; RUST-PLAN.md,
"B2, as it landed"); B2b, the incremental LaTeX parser (`rust/parse`, `tex/vendor/parse/rikuy-parse.wasm.b64`, 72,133 bytes; oracle `test/parse_rust.test.mjs`; RUST-PLAN.md, "B2b, as it landed"), keeps 8 spliced document slots and re-parses only touched top-level `document` children (13–25× faster than `parseJS`, 5–7× faster than the C++ core). B3, the model's text runs and word
counts, is a second module (`rust/runs`, `tex/vendor/runs/rikuy-runs.wasm.b64`, 11,055 bytes, Unicode
16.0 pinned in `rust/runs/src/unitables.rs`; oracle `test/runs.test.mjs`; RUST-PLAN.md, "B3, as
it landed"). B4, the diff that Review's marks, merge3 and Word's alignment run on, is a third
(`rust/diff`, `tex/vendor/diff/rikuy-diff.wasm.b64`, 2,980 bytes; oracle `test/diff.test.mjs`; RUST-PLAN.md,
"B4, as it landed"). B5, the bibliography reader (`parseBib`), is a fourth
(`rust/bib`, `tex/vendor/bib/rikuy-bib.wasm.b64`, 8,330 bytes; oracle `test/bib.test.mjs`; RUST-PLAN.md,
"B5, as it landed"). B6, the TeX worker's byte work (SHA-256, synchronous gunzip, Type 1
ciphers), is a fifth (`rust/bytes`, `tex/vendor/bytes/rikuy-bytes.wasm.b64`, 16,039 bytes; oracle
`test/bytes.test.mjs`; RUST-PLAN.md, "B6, as it landed"). B7, zip and XML for Word `.docx` files and project `.zip` archives (no JSZip CDN at runtime),
is a sixth (`rust/zip`, `tex/vendor/zip/rikuy-zip.wasm.b64`, 27,390 bytes; oracle
`test/zip.test.mjs`; RUST-PLAN.md, "B7, as it landed"). B8, the small pure functions that beat JS
with crossing included (`findProblems`/`missingFigures`, `parseTeXLog`, `wordsIn`, `scriptsIn`),
is a seventh (`rust/pure`, `tex/vendor/pure/rikuy-pure.wasm.b64`, 46,574 bytes; oracle
`test/pure.test.mjs`; RUST-PLAN.md, "B8, as it landed"). B9 (Phase 1), pure preamble and source
readers (`packages`, `parseKV`, `docClass`, `lastCall`, `defines`, `geometryPlaces`,
`titleLines`, `readFormat`, `thmMakersIn`, `listSetup`, `cmdCalls`), is an eighth
(`rust/edits`, `tex/vendor/edits/rikuy-edits.wasm.b64`, 42,309 bytes; oracle
`test/edits_rust.test.mjs`; RUST-PLAN.md, "B9 (Phase 1), as it landed"). On 2026-12-20, the 3,000-paragraph typing pass (`fast-3k-layout-incremental`) cut Rikuy-side `beforeinput` JS at 3,000 paragraphs from 20.50 ms to 10.00 ms (paragraph, 2.05×) and 21.30 ms to 8.85 ms (heading, 2.41×) via `Layout.trySwap()`, `MovedUnit`, exact edit-hint propagation, `CaretIndex.local` scoping, and `emptyGhost`/`runInOverFloats`/`renderer.sync` fixes (all 861 pages kept drawn per review H2; full paired Chromium A/B medians in `docs/handoff/POWER-USER.md`). B-UI Phase 1, the ribbon state &
paint-list engine, is an eighth (`rust/ui`, `tex/vendor/ui/rikuy-ui.wasm.b64`, 27,004 bytes;
oracle `test/ui_rust.test.mjs`; RUST-PLAN.md, "B-UI Phase 1, as it landed"). The
choice of UI is a Rust core and a thin DOM layer, argued in the plan: not a Rust web framework.

Merged since the last version of this file: 78 (ribbon tabs), 79 (UX outside the ribbon), 81
(security and the git proxy), 82 (B0), 83 (Word's object tools), 84 (Word's document gaps), 85
(arXiv rerun), 86 (ribbon polish), 88 (interactive graphs as the edge), 90 (consistency outside
the ribbon), 91 (the TeX job reuses an identical tree), 92 (agents first, motion), 93 (editor jobs
get 60 minutes), 94 (dogfood as an economist), 95 (dogfood as a Word user), 96 (dogfood as an
Overleaf user), 97 and 98 (two flaky checks fixed), 87, 89, 99 and 100. Their reviews are in `docs/reviews/`.

| work | pull request, branch | state | next step |
|---|---|---|---|
| Power users: keys, Overleaf typing, pickers, quick open, the typing queue | 87, `power-keys` | merged | none |
| This file | 89, `handoff-1120b` | merged | none |
| R6, the arXiv corpus | 99, `arxiv-shards` | merged; run 5 (44904020552) is the first full run after it: 961 of 998 compiled, 896 of 961 matched, numbers in PLAN task 16 | add `sourcesanspro`, `foekfont`, cbfonts' `grmn` once `tex.yml`'s 180 minute limit is raised or the rebuild split (PLAN task 16); 1502.01027 |
| Deploy fix | 100, `fix-widget-headers` | merged. Every deploy from PR 81 to PR 99 had failed its live check (live figures did not run on the hosted site); the deploy of 1cc5449 passed | none |
| Widget document's name | 101 | open: the widget document's name hashes its headers' rule, so browsers that cached it with the wrong headers during the PR 81 to PR 100 window get a new address | merges when green |
Pedro's to do (his accounts): the WAF rate rule on `/git/` (docs/HOSTING.md step 9, one time);
the git proxy is live. Optional `RIKUY_GIT_HOSTS`.

PLAN.md's task numbers to tidy: main has two 66s (shortcuts, C/C++), 66a (ribbon), 67 (security;
UX's 67 too), 68 (document gaps); 69 objects, 70 graphs, 71 motion; power-keys wrote 68 and must
become 72. Task 71 also has a second meaning, below (marks per version).

If a branch above is not on GitHub yet, its agent's work is in `wip/<branch>` (dev/wip.sh) or
not started.

## Follow-ups, each with its source

UI and agents first, in this order:

1. **DOGFOOD-ECON, verification 2** (`docs/reviews/DOGFOOD-ECON.md`): W1 to W4 are fixed in the
   power-user pass (a `.tex` name before a bare one, no file TeX would not find, empty paragraphs
   that stay, Ctrl+Y of a counted Enter, Ctrl+B inside a longer bold run). `\input chap1` is read
   by the page from the source. The parser still gives that name as one letter; the page skips the
   letters that follow it, so they are not drawn (`docs/reviews/BUGS-1208.md`).
2. **dogfood-word's leftovers** (PR 95's body; the verification text is `/tmp/word-verify.md` on
   the machine that ran it, so it may be gone): tracked changes inside equations are accepted
   silently; a tracked table row; the typing path's attribution loop. Its N1 to N5 lows are fixed
   (`MAX_SEGS` `rest: true` in `src/authors.js`, `joinBlank` character cost & break guard in
   `src/diff.js`, `layerStep`/`stepEdit` one-pass in `src/authors.js` + `rAF` in `src/review.js`,
   `\usefont` in `src/charfmt.js` `46085048`, verified in `test/review.test.mjs` and `test/font.test.mjs`).
3. **DOGFOOD-LATEX leftovers** (`docs/reviews/DOGFOOD-LATEX.md`):
   - ~~a pull that changes only a picture keeps the Allow~~ (fixed: `pullFileIsCode` in `src/markver.js` + `src/app.js` compares pictures named outside `\includegraphics`);
   - there is no file tree to create, rename or delete project files;
   - beamer overlays (`\only<2>`, `\uncover`, `\alert<2>`): the parser still stops at `<`; the page skips that specification and draws the text (`src/model.js`, `test/edge.test.mjs`);
   - code listings on the page.
4. **PLAN task 71, marks per version** (DOGFOOD-LATEX): fixed — `snapshot`, `persist`,
   `keepOtherTab`, and `undoUnder` carry `markId` on versions (including "From another tab"), and
   `versionMarkClash` restricts on missing or mismatched `markId` (`src/markver.js`, `src/review.js`,
   `src/app.js`).
5. **AGENTS-MOTION**: the typing latency check is flaky on loaded machines (its L5 and H2 notes
   give the numbers); typing on long documents wants its own task, and `LAZY` could count pages as
   well as elements.
6. **power.py's "keytips: F10, H, 1 makes the selection bold"** failed only with the full TeX tree
   after earlier parts: after F10, H dropped the page's selection. Pull request 153 keeps the
   selection. On the live site after that deploy, F10, H, 1 made the selected word bold.
7. **Watch main's Deploy runs after every merge.** A skipped deploy job is not a deploy; PR 81 to
   PR 99 deployed nothing that worked and no one saw it.
8. **Rust, not C++** (`docs/handoff/RUST-PLAN.md`). B1 the source scanner is in this change. Next
   is B2, the texts kept in the module so a keystroke does not copy the document (the scanner is
   slower than JavaScript once the copy is counted: 1.51 ms against 0.56 on 188,000 characters).

### Grok Bot's list of 2026-11-20 (for the record)

1. Security follow-ups from `docs/reviews/SECURITY.md` (S2 KaTeX, S3 the script policy, S4 HSTS,
   S5 the comments only filter).
2. Word shortcuts, an audit end to end, Help's list of the keys the browser keeps.
3. The other ribbon tabs laid out as closely to Word as Home.
4. R6: classify the arXiv run, write the rates into PLAN.md, README.md and tex/README.md.

Merged before that, by Grok Bot: PRs 72, 62, 63, 73, 66, 68, 74 (security review, fflate 0.8.3),
75 (Word-style title band, File backstage, labelled groups, dialog launchers, KeyTips, shortcuts,
Ask Grok in Help). Pedro's taste: Word look-alike (WordCraft the reference, clean room), Ask Grok
stays subtle (Help tab and search only; its tooltip says Rikuy is not part of xAI), plain words,
merge only when every check is green.

## The rule

- **Nothing lives only on one machine.** Commit each finished step on its branch and push it.
  On a branch that is not merged yet, a commit "WIP: done X; left Y" is fine.
- **Stopping in the middle:** `sh dev/wip.sh [worktree] "done X; left Y"` pushes the worktree as
  it stands (uncommitted changes, untracked files, a half done merge with its conflict markers)
  to `wip/<branch>`, without touching the worktree. Every push is a fast forward.
- **Every open pull request ends with a `## Handoff` section**: its state, the next step, where
  its review is. Whoever stops updates it (`gh pr edit N --body-file body.md`).
- **Reviews are files in the repository**: `docs/reviews/<batch>.md`, with the verdicts and each
  later verification appended to the same file.
- **Merging:** only when the required checks are green (test, editor, workflows; editor is the
  gate over the editor's shards, `.github/ci-shards.json`; tex runs too) and the latest verification in the review says merge. A merge to main deploys
  (tex.yml, then deploy.yml). Never force push; when a branch must take main, merge main into it.
- **This file** is rewritten whenever the list above changes. It is the one status file the
  "no status commits" rule of PLAN.md allows.

## Picking up a `wip/` snapshot

```sh
git fetch origin <branch> wip/<branch>
git log -1 origin/wip/<branch>     # what was done, what was left, whether a merge was in progress
git switch <branch>
# if its message says a merge was in progress: git merge --no-commit <the commit it names>
git restore --source origin/wip/<branch> --staged --worktree -- .
# finish, run the checks AGENTS.md names for what you touched, commit on <branch>, push
```

The `wip/round3-r2-styles`, `wip/round3-r3-objects` and `wip/round3-r4-review` snapshots of
2026-11-17 11:15 UTC are superseded: their branches have everything since. Ignore them.

## Known flaky checks

- `test/view.test.mjs` V4 now takes the best of three runs (PR 98); `preamble.py`'s clock case no
  longer depends on the minute (PR 97).
- The motion typing latency check fails on loaded machines; rerun it alone.
- `test/widgets.py` failed four checks once in CI on a docs only change (PR 71) and passed on the
  rerun of the same job.

## Lows accepted in reviews

Fixed in the review-lows change: R2 L5 (link colours in an `\input` preamble are drawn), R3 L7
(wrapfigure `i` and `o` follow the page, inside on the left of an odd page), R3 L2 (a drop that
ends in a control symbol keeps a space before the next word), R5 L1 (a break at the first word
of `{\bfseries ...}` stays inside the group), R5 L5 (a deletion across a collapsed heading keeps
the hidden text), R5 L6 (ruler markers are 44 px on a touch screen, and the ruler shows on a