# Rikuy for a power user: the audit of 2026-11-20

The owner writes math heavy papers, problem set solutions and lecture notes every day, knows
Word's keyboard (KeyTips, F4, Ctrl+Shift chords, Alt+=, styles by key), Overleaf and VS Code with
LaTeX Workshop, and has no patience for anything slow, modal or mouse only. This audit did his
work in the two built copies, keys first, then keys and mouse, and timed it.

- **Builds:** `/home/claude/wt-ux/dist` (ux-pass-2, PR 79, with `dist/tex`) and a copy of
  `/home/claude/wt-tabs/dist` taken at 15:00 (ribbon-tabs-word, PR 78). Chromium 1366 x 900 through
  `test/browser.py`'s `open_page`; two cores shared with three other agents, so every time below
  is an upper bound.
- **Scripts:** `/tmp/power-out/scripts/` (`paper.py` the keys only paper, `probe2.py` to
  `probe11.py` one area each, `latency.py` input to paint, `cmdlat.py` per command). Run one with
  `/tmp/rk-heavy python3 scripts/<name>.py ux|tabs`.
- **Area:** every finding says whose files it touches: **78** (`src/ribbon/`, the ribbon's CSS),
  **79** (outside the ribbon: bar, panes, dialogs, File view, status bar), or **core** (the editor
  itself: `app.js`, the math field, `commands.js`; neither PR).

## Where it stands (branch `power-keys`, draft PR 87)

Fixed, each with its part of `test/power.py` (79 checks; 54 of them fail on the build before):
1 (footnotes), 2 (`$...$`), 3 (LaTeX in the equation field), 4 (keys typed while the page builds:
the page done 81 ms after a fast typist's last key, 1605 ms before; 306 ms at a phone's speed, 2315
before), 5 (KeyTips: PR 78 drew them on every tab; Home's own Insert group and Table's grid here),
6 (Tab), 7 (the pickers), 8 (Go to Label, Enter and F2 on a formula), 9 (Alt+Q), 10 (the insert
list), 13 (Ctrl+Shift+=), 14 (F4 typing), 16's Read Mode (Esc already left Focus), 17 (Go to File,
Ctrl+P, with Print first), 18's TypeError. Each commit names its finding.

Fixed in the power-user pass of 2026-12-08 (`test/power.py` `power_more`, 15 checks): 11 (Ctrl+\
places the source cursor and focuses it, Ctrl+F opens Find in the source, a typed command completes),
12 (Quick Access Toolbar, Alt+1 to Alt+9, Customize Keyboard, Alt+Q finds them), 15 (Alt+U toggles
Use wildcards in Find), 16 (Print opens the PDF only for the print and gives the page back), 18
(Apply Styles Title leaves the caret at the end of the title's words; Tab from File's Back stays in
the view). The economist dogfood's W1 to W4 are in the same pass: `\input` resolves as TeX does,
empty paragraphs stay when the caret leaves and Ctrl+Y brings a counted Enter back, and Ctrl+B after
a word inside a longer bold run splits the run.

Changed in the power-user pass of 2026-12-15 (`test/power.py` `power_custom`, 15 checks;
`test/keys.test.mjs`): **Customize Keyboard** offers every command by name, opens on a command from
its right click on the ribbon, lists its Current keys with Remove, adds a key beside them (it
replaced them), takes a key from another command without wiping that command's other keys (it set
them all to none: giving Ctrl+] to Bold took Ctrl+Shift+> from Increase Font Size too), refuses a
key the browser or the page keeps, and has Reset All (pressed twice). The **Quick Access Toolbar**'s
dialog finds any command by its name or Word's (it listed the first 40 commands and stopped), shows
the toolbar in its Alt+1 to Alt+9 order with Move up, Move down and Remove, and Reset; a right click
on a toolbar button opens a menu (Remove, Move Left, Move Right, Customize…) where it removed the
command at once; Alt+N follows the order drawn. The **Zoom** dialog takes a percent set by the arrows
(OK zoomed to the choice still ticked).

Changed in the power-user UX wave-2 pass of 2026-12-21 (`test/power.py` `power_ux_wave2`, 28 checks):
- **Supercharged Command Palette (`Alt+Q` Tell Me, `src/ui/search.js`):** shows MRU commands at the top when opened empty with styled inline keyboard shortcut badges (`.srch-k`) and a prefix hint footer (`.srch-hint`), plus instant prefix modes: `#` jumps to any heading/section, `@` inserts a bibliography citation at the caret (`Enter`) or jumps to its `.bib` / `\bibitem` definition (`Shift+Enter`), `:` jumps to a page (`:12`) or source line (`:L120`), and `>` (or default) searches all commands.
- **Inline Citation & Cross-Reference Quick-Insert (`src/ui/quickinsert.js`, `src/app.js`, `src/cmd/refs.js`):** typing `\cite{` (or `\citep{`, `\citet{`, `\parencite{`, `\textcite{`) or `\ref{` / `\eqref{` (and `\cref{`, `\Cref{`, `\autoref{`, `\pageref{`) on the typeset page — or pressing `Alt+Shift+C` / `Alt+Shift+R` (Mac: `Control+Shift+C` / `Control+Shift+R`) — opens a lightweight, non-modal completion popover (`#pop-qi`) right at the caret with ArrowUp/Down navigation, Enter/Tab insertion (one Undo step), and Esc dismissal; `\eqref{` prioritizes equation labels first.
- **One-Keystroke Label Copy & Enhanced `Ctrl+G` Go To (`src/cmd/refs.js`, `src/ui/menu.js`, `src/ui/finddialog.js`):** `Copy Label Reference` (`Alt+Shift+L`, Mac `Control+Shift+L`, also in `Alt+Q` and the right-click context menu when inside a labeled equation, theorem, figure, table, or heading) copies `\eqref{label}` for equations and `\ref{label}` for theorems, figures, tables, and headings; `Ctrl+G` opens Go To focused on `#fr-n` with its value selected for instant Enter-to-jump and Esc-to-return-caret.

Changed in the Word-like typing pass of 2026-12-17 (`test/power.py` `word_math`, 24 checks;
`test/autocorrect.test.mjs`): in the **equation field** a number in a superscript stays whole, as
Word builds it: `x^10` wrote `x^10` (x¹0 in TeX) and `x^{10}` wrote `x^10\}`, because MathLive's
smartSuperscript leapt out after the first digit; it is off, and the field leaps after the number
instead (`x^2y`, `x^2(a+b)` and `x^2\alpha` keep the script to the 2, as LaTeX reads them). A
command's name ended by a symbol goes on through the build-up rules, where the symbol went into the
field as it stood: `e^(i\pi)` wrote `e^{i\pi)}`, `x^\alpha+1` `x^{\alpha+1}`, `\frac{\alpha}{2}` and
`x_{\alpha}` a printed brace. `\sqrt[3]{x}` writes the root with its index (it wrote
`\sqrt{[]3}]\{x\}`). On the page, **AutoCorrect's Hyphens with dash** (Word's AutoFormat): a spaced
hyphen between two words, `word - word`, becomes `--` once the second word ends; one undo gives the
hyphen back, `--` and `---` typed stay, and the switch is in AutoCorrect Options.

Measured in the same pass, for the next speed step (not changed): on a 1,500 paragraph document a
keystroke costs about 45 ms of script in `beforeinput`. About 15 ms is `buildModel` (`src/model.js`,
Rust B3's ground) and about 10 ms is Chromium's `Editor::SyncSelection` on the first selection change
of each input event (`restoreCaret`'s `collapse`). That second cost grows with the elements drawn in
`#pages` (0.7 ms at 100 paragraphs, 2.4 at 400, 9 at 1,500, 19 at 3,000) and drops to 0.4 ms when
the pages away from the caret have `content-visibility: hidden`. Every page is drawn on purpose for
the accessibility tree (`LAZY` in `src/app.js`, review H2), so making pages away from the caret
skippable needs its own change that keeps agents and screen readers whole.

Looked into on 2026-12-17 (branch `fast-long-typing`), Chromium in Playwright, documents of N
paragraphs of dev/bench/long's prose, a section every 20 (`dev/bench_selsync.py`: this build against
main's, rounds that take turns). `Editor::SyncSelection` is not the selection's geometry: a
`collapse` outside an input event costs under 1 ms at 3,000 paragraphs. It is the browser keeping
the input method's copy of the editable text up to date (`CachedTextInputInfo`): on the first
selection change of each input event it reads the whole text of the editable root (`#pages`) with a
`TextIterator`, and a text node changed since the last layout throws its cache away, so every
keystroke reads all of it again. The cost follows the characters in `#pages` (1.15 million at 1,500
paragraphs, 2.3 million at 3,000), not which pages are near the view. Measured by taking pages out
of that walk, at 1,500 / 3,000 paragraphs, `SyncSelection` a key (trace):

| pages away from the caret | 1,500 | 3,000 | accessibility tree |
|---|---|---|---|
| as drawn (main) | 7-10 ms | 16-20 ms | whole |
| `content-visibility: hidden` the whole time | 1.1-1.3 ms | 1.9-2.4 ms | gone: of 20 headings 1 left, of 1,184 texts 92 (a 400 paragraph document, Chromium's full tree) |
| `content-visibility: hidden` only around the `collapse` call | about 5 ms | about 9.5 ms | whole, but key to next frame +13 / +27 ms: the pages are laid out again after |
| `content-visibility: auto` (`#pages.lazy`) | unchanged | unchanged | gone for pages out of view |
| `contenteditable` moved from `#pages` to the caret's page | 3.4 ms | 5.6 ms | not checked; a selection across pages then spans two editables |

Every way to skip pages away from the caret skips them because Chromium does not lay them out, and
that is the same reason the accessibility tree leaves them out (review H2). Hiding them only for
the sync loses more after the key than the sync saves. No mechanism was found that cuts
`SyncSelection` and keeps the accessibility tree whole, so the pages stay as they are. What would
cut it: a Chromium that caches that text across edits (or reads only the text around the caret), or
fewer characters drawn in `#pages`.

What did cost time a key on those documents, and is cut: the spelling, grammar and Find marks keep
only what is near the view, and their IntersectionObserver watched every item (1,920 at 1,500
paragraphs), which Chromium works out again on each frame after a change. It now watches the pages
(431) where the document is in pages, an item counting as near when its page is; in Web Layout and
Mobile View (`body.pg-web`, a page as tall as its text) it watches the items as before. Measured
against main at 3dbb9bee (Rust B10 in), medians:

| a key | 1,500 main | 1,500 now | 3,000 main | 3,000 now |
|---|---|---|---|---|
| IntersectionObserver, ms a key (trace) | 3.17 | 0.67 | 6.95 | 1.51 |
| Commit, ms a key (trace) | 4.46 | 1.93 | 9.31 | 4.21 |
| key to next frame, ms | 26.7 | 24.9 | 203.0 | 191.7 |
| `beforeinput` script, ms | 23.2 | 22.2 | 194.9 | 185.2 |
| `SyncSelection`, ms a key (trace) | 6.7 | 7.1 | 15.8 | 15.4 |

`test/spell.py` checks that pages are watched in Print Layout and items in Web Layout, and that the
misspelt words on the screen are marked in both (136 checks).

Looked into on 2026-12-17 (branch `fast-3k-beforeinput`): the 185 ms a key at 3,000 paragraphs was
not a threshold. `dev/bench_selsync.py` puts the caret in the middle of the drawn texts, and at
3,000 paragraphs that text is the heading "Part 76", at 1,500 a paragraph. The incremental model
build (`incremental` in `src/model.js`) built again only top level paragraphs of plain text; a key
in a heading took the full build, and because a heading's words are in `model.headings` (the
outline, the contents), the second pass saw other headings and built the whole document again, so
each key there was two full builds. Profiled (CDP Profiler, development build), a key in the
heading at 3,000 paragraphs: `buildModel` about 160 ms of about 185, most of it `flow`, `inlBody`,
the word count and the paragraph signatures; in a paragraph, `buildModel` about 19 ms on the fast
path (a parse of the whole text, 12 ms, and the user's signatures, 3 ms).

Now a key inside the title of one top level heading (`\section` and the others, numbered or
starred) builds that heading alone again: its number, look, direction and signature are the old
ones, its title's words the new ones, and its entry in `model.headings` gets the new words (and
its end moved). It takes the full build as before where the title is not plain words (a
`\label`, a `\ref`, a footnote, a brace or backslash typed), where it has a short title
(`\section[short]{...}`), where the edit touches its command, its braces or a paragraph break,
where it runs into the paragraph after it (`\paragraph`, titlesec's runin), and in a document
with a table of contents.

Measured against main at 74964240, paired rounds that take turns, 5 rounds (`dev/bench_selsync.py`,
now with `--caret middle|para|heading`; `caret in` says where the caret stood), medians, ms:

| a key | 1,500 main | 1,500 now | 3,000 main | 3,000 now |
|---|---|---|---|---|
| caret as before (middle): where | a paragraph | a paragraph | the heading | the heading |
| `beforeinput` script | 28.45 | 27.9 | 206.25 | 53.7 |
| key to next frame | 32.1 | 31.85 | 211.85 | 59.25 |
| caret in the middle paragraph: `beforeinput` script | 28.55 | 28.4 | 53.95 | 53.75 |
| key to next frame | 32.8 | 32.5 | 59.7 | 59.95 |
| caret in the middle heading: `beforeinput` script | 101.85 | 27.0 | 216.7 | 59.65 |
| key to next frame | 105.6 | 30.65 | 223.4 | 65.95 |

(`SyncSelection`, IntersectionObserver and Commit a key unchanged within the noise: 7.4-8.6 /
15.6-17.8 ms, 0.6-0.9 / 1.5-1.7 ms, 2.0-2.8 / 3.5-4.6 ms.) Typing in a paragraph was never slower
at 3,000 than twice 1,500. What a key still costs in a paragraph at 3,000 paragraphs, about 54 ms
of script: the caret's `collapse` (`SyncSelection`, 18-19 ms), the parse of the whole text on the
fast path (about 12 ms), the spelling and grammar plan and paint (about 30 ms together, inclusive),
the layout pass (about 11 ms).

`test/incremental.test.mjs` checks typing in headings of an article, a book and a KOMA-Script
book, with titlesec looks, against the full build, and which of them take the fast path, and
random edits in headings' titles (640 edits, 313 on the fast path); `test/outline.py` checks the
page's heading, its number, a reference to it, the outline's entry, the Navigation pane's row and
undo after typing in a heading (119 checks).

Looked into on 2026-12-17 (branch `fast-3k-spell-parse`): after PR #175 (`80ba8281`), a paragraph
keystroke at 3,000 paragraphs cost ~50–54 ms of `beforeinput` script, of which ~18 ms was
Chromium's `Editor::SyncSelection` (off-limits under review H2) and ~33–35 ms was Rikuy's own JS:
1. `incremental()` (`src/model.js`) called `parseCached(f, now, ...)`, re-parsing the entire
   2.3 MB document through Wasm (~11.4 ms/key at 3,000, ~6.0 ms at 1,500) just to obtain the AST
   of one ~500-byte paragraph or heading. It now parses only the edited unit slice when its left
   and right boundaries are isolated (balanced braces, no `%` comments, no `\begin`/`\end`/verbatim/
   catcode commands, no trailing `\` or leading `[`/`{`/`*` after a non-paragraph boundary),
   shifting the local AST by `U.s` and falling back cleanly to the full build otherwise.
2. `keepSavedPairs()` (`src/lists.js`) ran `/\bresume\b/.test(src)` over the entire 2.3 MB file on
   every keystroke (~2.8–4.2 ms/key at 3,000). A single-edit O(1) guard now checks only whether
   the edit deletes a newline or changes the count of `\rkenum{i..iv}` within ±16 characters.
3. `layout.apply()` (`src/layout.js`) called `fillFields(P.el, ...)` (`getElementsByClassName`) on
   all 861 pages on every keystroke (~1.0–1.8 ms/key); it now skips unchanged pages when page
   number and total page count are unchanged.
4. Outside `beforeinput`, `spellPaint()` (`src/cmd/review.js`) and `grammarPaint()`
   (`src/cmd/proofing.js`) built DOM `Range` objects via `index.domRanges` for every misspelt word
   across all 861 pages (~48.7 ms × 2 at 3,000) before `marks.js` discarded ~98% of offscreen
   ranges. `setMarks()` now accepts a lazy range builder that passes `marks.js`'s near-view check
   into `index.domRanges(f, rs, filter)`, cutting `spellPaint` from 48.7 ms to 26.0 ms at 3,000
   paragraphs (25.1 ms to 11.0 ms at 1,500).

Measured against main at `80ba8281`, paired alternating rounds, 5 rounds (`dev/bench_selsync.py`),
medians, ms:

| a key | 1,500 main | 1,500 now | 3,000 main | 3,000 now |
|---|---|---|---|---|
| caret in the middle paragraph: `beforeinput` script | 25.85 | 18.3 | 50.4 | 35.9 |
| key to next frame | 29.55 | 22.0 | 55.8 | 41.05 |
| caret in the middle heading: `beforeinput` script | 23.65 | 16.95 | 51.7 | 35.65 |
| key to next frame | 26.4 | 19.75 | 56.75 | 41.35 |

(`SyncSelection`, IntersectionObserver and Commit a key unchanged within noise: 7.2–7.6 /
15.1–16.9 ms, 0.6–0.7 / 1.4–1.6 ms, 1.9–2.1 / 3.4–4.3 ms. Excluding Chromium's ~18 ms
`SyncSelection`, Rikuy's own JS per keystroke at 3,000 paragraphs dropped from ~33–34 ms to
~17.6–17.7 ms, nearly 2× faster. What remains in Rikuy's ~17.7 ms JS budget at 3,000 paragraphs:
`layoutPass` ~7.6 ms, `incremental()` ~6.1 ms (unit shifting + array copies), `renderer.sync`
~1.5 ms, and misc `commit`/`status`/`chemIn` ~2.5 ms.)

Looked into again on 2026-12-20 (branch `fast-3k-layout-incremental`, off `da7bf92a`): targeting
the remaining Rikuy-side JS inside `layoutPass` and `incremental()` while keeping all 861 pages
drawn (review H2):
1. `incremental()` (`src/model.js`): replaced 4× `Object.defineProperty` + `Object.keys` per unit
   in `movedUnit` with a `MovedUnit` class (prototype getters + `toJSON`), cached per-base
   metadata (`BASE_META`), eliminated O(N) `types(u).includes('toc')` scans when the document has
   no TOC (tracking `tocIdx` and `mono` in `_incr`), added binary search in `touched()`, and
   passed `commit()`'s exact `{ f, old, now, p, del, d }` edit hint (verified by strict string
   reference equality) into `buildModel`, `chemIn()`, and `cjkOrder()`.
2. `layoutPass` (`src/layout.js`, `src/app.js`): added `Layout.trySwap()` — when a few simple
   unsplit items change and their measured height, spacing, and line boxes are unchanged, it swaps
   only those DOM elements in place and updates only their pages (skipping full `plan()` and
   861-page `apply()`). Optimized `apply()` / `fillOf()` / `wrapPairs()` for reflows, replaced
   3,150 DOM `classList.contains('runin')` calls in `runInOverFloats()` with a JS flag, and
   replaced `querySelectorAll('span.t')` across all 861 pages in `emptyGhost()` with O(1)
   `querySelector()`.
3. `renderer.sync` (`src/render.js`) & `CaretIndex.local` (`src/editor.js`): cached `--lk-*`
   CSS custom properties on `#pages` so they are only written when `model.opts.links` changes
   (avoiding full-document style invalidation per keystroke), stored unique blocks directly in
   `pool` without 3,150 array allocations, and scoped `CaretIndex.local` queries to the matched
   block's own DOM elements instead of `#pages`.

Measured against `main` at `da7bf92a`, paired alternating rounds, 5 rounds × 12 keys
(`dev/bench_selsync.py`), medians, ms:

| a key | 1,500 main | 1,500 now | 3,000 main | 3,000 now |
|---|---|---|---|---|
| middle paragraph: `beforeinput` script | 21.30 | 16.10 | 41.60 | 30.05 |
| middle paragraph: key to next frame | 24.95 | 19.95 | 47.70 | 35.90 |
| middle heading: `beforeinput` script | 21.75 | 15.00 | 39.90 | 28.80 |
| middle heading: key to next frame | 25.40 | 18.80 | 45.00 | 34.85 |

(Excluding Chromium's ~19–21 ms `Selection.collapse` / `Editor::SyncSelection`, Rikuy's own JS
per keystroke at 3,000 paragraphs dropped from 20.50 ms to 10.00 ms in a paragraph (2.05× faster)
and from 21.30 ms to 8.85 ms in a heading (2.41× faster); `SyncSelection`, `IntersectionObserver`,
and `Commit` unchanged within noise with all 861 pages / 3,840 items drawn. Debounced
`spellPaint` at 3,000 paragraphs also dropped from 29.65 ms to 20.55 ms; Enter/reflow stayed at
parity: 36.9 ms → 36.4 ms.)

## The work, keys only

A two page paper from Alt+Q › Blank document, measured per step (`paper.py`, `paper-ux.json`).

| step | Rikuy keys only | keys, ms | Word | Overleaf / VS Code |
|---|---|---|---|---|
| new document | Alt+Q, "blank document", Enter (Ctrl+N is the browser's) | 16, 656 | Ctrl+N | menu |
| title | Ctrl+Shift+S, "Title", Enter | 7, 402 | same | `\title{}` |
| heading 1, 2 | Ctrl+Alt+1, Ctrl+Alt+2 | 1 each | same | `\section{` and completion |
| footnote | Ctrl+Alt+F, text, **then no key leaves it** (finding 1) | 19, 146 | Shift+F5 returns | type past `}` |
| theorem | Alt+Q, "theorem", Enter; Enter Enter stays inside (finding 10) | 10 | Ctrl+Shift+S Theorem | snippet |
| numbered aligned equation | Alt+= on an empty line, Ctrl+Enter per row (better than Word); LaTeX typed into it is mangled (finding 3) | 2 + text | Alt+= | type it |
| table 3 x 4 | Alt+Q, "insert table", Enter, 3, Tab, 4, Enter | 18, 970 | Alt N T I 3 Tab 4 Enter: 8 | snippet |
| figure placeholder | `\` "figure" opens the Interactive graph dialog; nothing writes a figure float | none | Insert › Picture, Caption | `\begin{figure}` snippet |
| cross reference | `\` ref Enter, filter, Enter, **Esc** (finding 7) | 9+ | Alt S R F, arrows, Enter, Esc | `\ref{` and completion with preview |
| citation | `\` cite Enter, filter, Enter, **Esc** | 9+ | Alt S C | `\cite{` and completion |
| restyle headings | Alt+Q "modify style": the dialog is complete by keys | 14 | same | edit the preamble |
| replace with wildcards | Ctrl+H, find, Tab, replace, Tab x3 Space, Tab x5 Enter | about 14 | Ctrl+H, Alt+M, Alt+U, Alt+A: about 7 | Ctrl+H, Alt+R |
| move a section | Alt+Shift+Down on its heading moves the whole section | 1 | same | cut and paste |
| second file | `\input` files are drawn and typed in on the page; Ctrl+F finds in them; no way to open one by keys (finding 17) | | n/a | Ctrl+P |
| source and back | Alt+F9 lands at the same character both ways; Ctrl+\ does not (finding 11) | 1 | Alt+F9 | always both |
| undo 200 words in 5 paragraphs | 11 Ctrl+Z, 18 ms each, back byte for byte | 11 | similar | similar |
| download | F12 LaTeX (.zip for a project), Alt+Q "download word" Enter; Ctrl+S saves in the browser | 1, 15 | F12 | menu |

With the mouse the same paper is quicker only where the keys fail: a click leaves the footnote,
closes the reference picker, opens an existing formula and switches source files. Everywhere else
the keys are as fast as Word's or faster.

Already as good as Word or better: Ctrl+Alt+1 to 3, Alt+Shift+arrows on sections, Ctrl+Enter
turning an equation into `align` rows, Alt+F9 with exact sync, Shift+F10 menus fully by arrows,
Modify Style by Tab, Ctrl+F6 through six panes, undo, F4 after a style or Bold.

## Measured

| what | number | how |
|---|---|---|
| a key typed in `dev/bench/long` (144 KB, 41 pages), input to paint | median 56 ms, p90 72, max 88 (ux); 88, 128, 168 (tabs, busier machine) | Event Timing API, 20 keys 120 ms apart (`latency.py`) |
| the same, a 63 character burst | 64 ms a character (4.0 s); 75 on tabs; none lost | `keyboard.type` with no delay |
| Enter, Backspace, Ctrl+B on that document | 64 to 144 ms; Ctrl+B 160 to 216 ms | Event Timing |
| typing with the source pane open | 56 to 128 ms a key | Event Timing |
| on the sample (1 page) | a key 96 ms first, commands 16 to 120 ms (Alt+= 112, Ctrl+Alt+F 120) | `cmdlat.py` |
| opening `long` | 0.7 s (ux), 0.9 s (tabs) | `load_doc` to two frames |
| source pane on `long` | 175 ms (ux), 251 ms (tabs) | Ctrl+\ to text in CodeMirror |
| memory on `long` | 39 MB heap, 12.8k nodes; 68 MB, 18.8k with the source pane | CDP `Performance.getMetrics` |
| Word, Overleaf (CodeMirror 6) | under 16 ms a key | |

Not measured here: offline (`npm run test:offline` covers it) and a phone's speed (the UX audit:
500 ms a key at 6x CPU on `long`).

## Shipped: Power-user Outline, Find/Replace, and Diagnostics Jump (2026-12-21)

- **Navigation / Outline Pane (`src/nav.js`, backed by `planOutline` in `src/ui/plan.js`):**
  - Added a live **Filter headings** input (`#nv-fq`) at the top of the Outline pane, focused directly via `Ctrl+Shift+O` (pressing `Ctrl+Shift+O` again while inside the Outline pane closes it and returns focus to the editor).
  - Live filtering delegates directly to `planOutline(..., { filterActive: true })` so Rust (`rust/ui`) and JS parity stays intact, preserving matching headings together with their ancestor chain.
  - Full keyboard tree flow: `ArrowDown` / `ArrowUp` across visible headings (and back into the filter input from the top row), `Enter` to jump and return focus to the editor, `ArrowLeft` / `ArrowRight` to collapse/expand subtrees (and `ArrowLeft` on a leaf/collapsed heading to jump to its parent), `Esc` to clear an active filter or return to the editor, plus Collapse All / Expand All toolbar controls and `Alt+Shift+ArrowLeft/Right` heading Promote/Demote with single-step Undo.
- **Find & Replace Power Polish (`src/cmd/find.js`, `src/nav.js`, `src/ui/finddialog.js`):**
  - Pressing `Ctrl+F` with no selection auto-seeds the Find box with the word under the caret (when Find was not already open with a query) and selects it so typing replaces it immediately.
  - Added `F3` / `Shift+F3` to step to next / previous matches both inside the Find bar / dialog and after closing the Find bar whenever a query is active (while preserving Word's `Shift+F3` Change Case cycle when no Find query is active).
  - Added inline Find bar toggle buttons with keyboard shortcuts and tooltips for **Match case (`Alt+C`)**, **Find whole words only (`Alt+W`)**, and **Use wildcards (`Alt+U`)**, synced with the live `Result X of Y` / `N results` indicator.
- **Instant Problem / Diagnostics Jump (`F8` / `Shift+F8`, `src/cmd/find.js`, `src/nav.js`):**
  - Wired `F8` (Next Problem) and `Shift+F8` (Previous Problem) to jump straight to the next/previous LaTeX diagnostic, missing reference, citation, or compile error, highlighting the target on the typeset page, marking the active row in the Problems pane when open, and surfacing a concise status message—while preserving Word's `F8` / `Shift+F8` Extend/Shrink Selection on clean documents.
- **Verification:** Covered in `test/power_ux3.py` (registered in `.github/ci-shards.json`).

## Shipped: Power-user Wave 9 — Symbol Palette, Comment/TODO Jump, Plain Text & Compile/Error Jump (2026-12-21)

- **Searchable LaTeX Symbol & Operator Palette** (`Ctrl+Alt+S`, `Alt+Q` "Insert Symbol / Math Operator", `src/ui/symbolpicker.js`, `src/cmd/powerux9.js`): ~150 curated academic LaTeX symbols (Greek, blackboard bold `\mathbb{R}/\mathbb{E}/\mathbb{P}/\mathbb{N}/\mathbb{Z}`, sets, logic, calculus, relations, arrows, delimiters, accents) searchable by LaTeX command or plain English keywords, with rendered KaTeX/Unicode previews, `localStorage` MRU recents at the top, full `Up`/`Down`/`Enter`/`Esc` flow, and smart insertion (inserts into an open equation popover without closing it, or inserts an inline math node `$...$` in body prose in a single Undo step).
- **Next / Previous Comment or TODO Navigation** (`Ctrl+Alt+]` / `Ctrl+Alt+[`, `Alt+Q`): cycles through Rikuy review comments, `\todo{...}`, `% TODO`, and `% FIXME` markers across project `.tex` files with wraparound, jump-history recording, and concise count feedback (`TODO 2 of 4` or `No comments or TODOs in document`).
- **Copy Clean Plain Text** (`Ctrl+Alt+Shift+T`, context menu, `Alt+Q`): copies the selection (or current paragraph/document) stripped of LaTeX markup, braces, citations, and comments into clean plain text with clipboard fallback.
- **Quick Compile PDF & Jump to First Build Error in Source** (`Ctrl+Alt+B` / `Ctrl+Alt+E`, `Alt+Q`): opens the PDF pane and triggers compile, or jumps directly to the first build error/problem line in the LaTeX source pane. Verified in `test/power_ux9.py`.

## Findings, ranked by what they cost a power user

### 1. A footnote is a trap: no key leaves it (HIGH, small, core)

- **Repro:** caret after "gamma.", Ctrl+Alt+F, type "Note.", then any of Esc, Shift+F5, End then
  Right, Right twice, Ctrl+Right, Down, Ctrl+End, `}`; type "XYZ". Every time the source is
  `\footnote{Note.XYZ}` (`}` gives `\}`), also after 1.2 s pauses (`probe11.py`). In the paper the
  theorem, the equation and a heading all went into the footnote before anything looked wrong.
- **Word:** Shift+F5 (Microsoft's own advice) or a click returns to the reference mark.
  **Overleaf, VS Code:** the caret walks past `}`.
- **Fix:** `src/app.js` `onKeyDown` (line 1380): with the caret in a `.fn` at the page's foot,
  Esc, Shift+F5, and Right at its end put the caret after the footnote's `}` in the body (the
  reverse of `gotoFootnote`, line 2387, through the `fn` atom's `e`); `goBack` in
  `src/cmd/find.js` (line 757) does the same from a footnote; Ctrl+End stops at the body's last
  paragraph. Test in `test/shortcuts.py`.

### 2. `$...$` typed as in Overleaf writes the wrong thing (HIGH, small, core)

- **Repro:** in a paragraph type ` so $x^2$ is fine`. `$` opens the field, the closing `$`
  becomes `\$` inside it, and " is fine" goes into the formula without its spaces:
  `$x^2\$isfine$` (`probe3.py math`). Nothing on the page says so until the PDF.
- **Word:** Alt+= then type, Enter or the arrow leaves. **Overleaf:** `$...$` is the formula.
- **Fix:** `attachField` in `src/app.js` (line 2630): in an inline field (`!opts.display`) a `$`
  key commits and closes as Enter does, caret after the formula; `$$` on an empty paragraph opens
  display math (`newDisplayMath`).

### 3. LaTeX typed into the equation field is mangled (HIGH, small, core)

- **Repro:** Alt+= on an empty line and type, then Enter (`probe2.py C2`):
  `\sum_{i=1}^n x_i` gives `\sum_{\{i=1\}^{n}x_{i}}`, `\mathbb{R}` gives `\{R\}`, `\text{if }x`
  gives `\{if\}x`, `\left( x \right)` gives `((x)`, `\begin{aligned}a&=b\end{aligned}` gives
  `(\{aligned\}a\&=b\{aligned\}`. Word's linear forms work (`a/b`, `\alpha` Space, `x_1`). The
  LaTeX box that takes all of it verbatim (`#pop-tex`) is above the field, reached only by
  Shift+Tab and named nowhere; Ctrl+Shift+= (Word's "linear format") does not reach it (finding 13).
- **Word:** linear format by Ctrl+Shift+=; LaTeX input mode. **Overleaf:** source.
- **Fix:** `attachField`: a `{` typed in the field (or `\begin`) moves what the field holds plus
  the brace to `#pop-tex` and focuses it at its end; the hint line says "{ switches to LaTeX". A
  preference "Type equations as LaTeX" opens new formulas in `#pop-tex` first.

### 4. Typing on a long document lags (HIGH, medium, core)

- **Repro:** `latency.py ux long`: 56 ms a key median, 64 ms a character sustained, Enter to
  144 ms, Ctrl+B to 216 ms. At 15 characters a second a fast typist runs ahead of the page.
- **Word, Overleaf:** under 16 ms.
- **Fix now:** `onBeforeInput` (`src/app.js` line 1441): text typed while a rebuild is pending
  joins one commit per animation frame (one model build for a burst; undo already groups typing).
  Then the incremental model build and the C++ track (PLAN.md). Check with `latency.py` and
  `dev/bench_native_page.py`.

### 5. KeyTips stop at the tab; the next letter is typed into the document (HIGH, medium, 78)

- **Repro:** F10 (or Alt), N, T: the Insert tab opens, KeyTips go away, and "t" lands in the text
  ("Altpha", `probe3.py keytips`). Alt, H then 1 does nothing; the focus stays on the page.
- **Word:** every control of the open tab gets a KeyTip (Alt, H, 1 Bold; Alt, N, T, I Insert
  Table; Alt, S, F Footnote); letters with no tip are swallowed.
- **Fix:** `installKeyTips` in `src/ribbon/tabs.js`: after a tab's letter stay in KeyTips mode
  and draw tips on the tab's visible controls (a `keytip` field in `src/commands.js`, Word's
  letters for Home, Insert, References and Review, initials elsewhere, folded groups by their
  button); swallow every letter while the tips show; Esc goes up a level, then back to the caret.

### 6. Tab in a paragraph throws the focus off the page (HIGH, small, core)

- **Repro:** caret in plain text, Tab: the focus goes to the status bar's page count, or with the
  PDF pane open to its TeX engine list, where the next letters pick an engine by type ahead
  ("l" is LuaLaTeX); "zz" typed after it never reaches the source (`probe2.py`, `probe3.py tab`).
- **Word:** Tab indents (a first line indent at a paragraph's start). **VS Code:** inserts.
- **Fix:** `onKeyDown` (`src/app.js` line 1392, which handles cells only): Tab outside a cell,
  list or tab stops is kept on the page (at a paragraph's start: First line indent through
  `src/parasrc.js`); Esc then Tab leaves, the rule the source pane already has.

### 7. The reference and citation pickers stay open after Enter (MEDIUM-HIGH, small, core)

- **Repro:** `\` ref Enter, type "euler", Enter: `\eqref{eq:euler}` is written, but the picker
  stays and "XYZ" typed next goes into its filter; Up and Down do not move in the list; each label
  shows only "Equation 1 eq:euler", not the equation or the heading's words. The citation picker
  the same (it does show author, year and title). One extra Esc per reference, and lost keys.
- **Word:** the Cross-reference dialog lists headings' text and equations; Insert closes it.
  **Overleaf, LaTeX Workshop:** completion with a preview, Enter closes it.
- **Fix:** `openRef` (`src/app.js` line 3270) and `openCite` (line 3190): Enter picks and closes
  with the caret after the reference (`closePop(true)` with `returnCaret`); Up and Down move the
  highlight; each label line shows its text (the section title, the equation drawn small, the
  caption), from the block `model.labels` points to. Ctrl+Enter keeps the citation picker open to
  add another key.

### 8. No way to follow a reference or open a formula by keys (MEDIUM-HIGH, small, core)

- **Repro:** no command goes from `\ref{sec:model}` to its `\label` and back; Shift+F10 on a
  selected reference or formula shows the plain text menu (`probe9.py`); Shift+Left over `$x+y$`
  then Enter deletes the formula; F2 and Alt+Q "Edit equation" do nothing beside it. (Backspace
  then Enter opens it, by `armed`, but nothing says so.)
- **Word:** Ctrl+click a cross reference; arrows into an equation. **VS Code:** F12, Alt+Left.
- **Fix:** Go To (`src/cmd/find.js` line 50) with the caret on a reference opens with that label
  chosen, Enter jumps and Shift+F5 returns (the Go Back ring); Ctrl+click does the same; a `ref`
  kind of right click menu with "Go to Section 2" and "Change reference". In `onKeyDown`, Enter or
  F2 with exactly one formula, citation or reference selected opens it as `armed` does
  (`eq-edit`'s `when` reads the selection too).

### 9. Alt+Q finds only the starts of words, and remembers nothing (MEDIUM, small, core)

- **Repro:** `tbl`, `insrt table`, `hed 2`, `heading2`, `eqn`, `xref` find nothing
  (`probe3.py search`); an empty box lists nothing; Ctrl+Shift+P is the font size box.
- **Word:** Search finds by meaning and lists recent actions. **VS Code:** Ctrl+Shift+P, fuzzy,
  recently used first, keys shown (Rikuy shows keys and tabs already).
- **Fix:** `search` in `src/commands.js` (line 135): below the word start matches, score the
  letters in order (`tbl`, `eqn`), initials (`xr`) and a digit joined to a word (`heading2`);
  `runCommand` keeps the last 20 ids in prefs; `src/ui/search.js` lists them when the box is
  empty and ranks them first among equal scores.

### 10. The insert list writes invalid LaTeX and lacks the environments (MEDIUM, small, core)

- **Repro:** `\` then `alpha`, `frac`, `align` or `begin` and Enter writes `\alpha ` and the like
  into the text (a TeX error); `figure` offers only Interactive graph; nothing writes a figure
  float, `align`, `cases`, `proof` or `lemma`. In a theorem Enter twice adds blank lines inside it
  (`probe2.py B`); Insert Theorem leaves three blank lines after `\end{theorem}`.
- **Word:** a style's Next style leaves the theorem. **Overleaf:** environment snippets.
- **Fix:** `openPalette` and `runPalette` (`src/app.js` lines 3329 and 3348): a typed math
  command (one KaTeX knows) opens a formula holding it; `begin` and an environment's name write
  `\begin{x}...\end{x}`; items for figure (`\includegraphics[width=.8\linewidth]{example-image}`,
  `\caption{}`, `\label{fig:}`), align, align*, gather, cases, proof, lemma, definition. Enter on
  an empty last line of a theorem, proof or quote leaves it as lists do (`src/blockenv.js`).

### 11. The source pane opens at line 1 and drops the focus when closed (MEDIUM, small, 79)

- **Repro:** caret in "Model text", Ctrl+\: CodeMirror's cursor is at line 0, column 0 and the
  focus stays on the page; with the cursor moved in the source, Ctrl+\ closes the pane and the
  focus falls to the body (the next keys type nothing). Ctrl+F in the pane does nothing; no
  completion of commands, labels or keys; no bracket matching (`probe3.py source`). Alt+F9 does
  all the place keeping right.
- **Overleaf, LaTeX Workshop:** the source and the PDF follow each other; Ctrl+F, completion,
  matching brackets.
- **Fix:** `toggleSource` (`src/app.js` line 3480): opening puts CodeMirror's cursor at the
  caret's place and scrolls it to the middle, closing from the pane puts the page's caret at the
  cursor's place (`viewSpotNow`, `viewPlaceInSource`, `viewPlaceOnPage` in `src/cmd/view.js` do
  both for Alt+F9); CodeMirror's `extraKeys` send Ctrl+F and Ctrl+H to Find and Replace with In
  LaTeX source ticked. Later, CodeMirror 5's show-hint (labels, `.bib` keys, commands),
  matchbrackets and closebrackets, pinned by hash in `CDN` and `SRI`.

### 12. Nothing can be customized: no keys, no Quick Access Toolbar (MEDIUM, medium, 79 and 78)

- **Repro:** the bar's Save, Undo, Undo options and Redo are fixed; no "Add to Quick Access
  Toolbar" anywhere; Alt+Q "customize" and "quick access" find nothing; Alt+1 to 9 do nothing; no
  command's keys can be changed.
- **Word:** right click any control › Add to Quick Access Toolbar, Alt+1 to 9 run them; File ›
  Options › Customize Keyboard. **VS Code:** keybindings for every command.
- **Fix:** `prefs.qat` (ids) drawn after Redo in the bar (`src/template.html`, `src/app.js` near
  line 1222), "Add to Quick Access Toolbar" in the ribbon's right click menu (`src/ribbon/tabs.js`)
  and the search list, Alt+1 to 9 on the page. `prefs.keys` overrides read by `matches` in
  `src/keys.js`; a Customize Keyboard dialog (Help or File) with a field that takes a chord and
  says what it replaces; Help's key list and tooltips follow.

### 13. Ctrl+Shift+= in an equation shows the wrong thing (MEDIUM, small, core)

- **Repro:** Alt+= on an empty line, type x, Ctrl+Shift+=: the field closes and the paragraph
  before it turns into "LaTeX view · Esc shows it typeset" (`/tmp/power-out/shots/ux-eq-linear-crop.png`).
- **Word:** the equation itself switches to its linear text; Ctrl+= switches back.
- **Fix:** while the equation popover is open, Ctrl+Shift+= focuses its `#pop-tex` and Ctrl+=
  the field (`show-latex` in `src/cmd/view.js` and `src/cmd/equation.js` take `eqPop()` first).

### 14. F4 repeats commands, not typing (LOW-MEDIUM, small, core)

- **Repro:** type "abc " in one paragraph, click into another, F4: nothing (`probe3.py repeat`).
  After Bold or Heading 2 it works.
- **Word:** F4 types the last typed run again (and repeats deletes, row inserts).
- **Fix:** `repeatLast` (`src/cmd/view.js` line 540) and `App.commit`: the last run of typing
  becomes `lastAct = { text }` while the caret has not moved away, and F4 inserts it.

### 15. Dialogs have no Alt+letter keys (LOW-MEDIUM, small, 79)

- **Repro:** Find and Replace: Use wildcards is Tab x3 then Space, Replace All Tab x5; no
  `accesskey` anywhere (`probe3.py find`). The four option boxes have no names for a screen reader
  ("input." in the Tab order).
- **Word:** Alt+U wildcards, Alt+A Replace All, Alt+R Replace, Alt+F Find Next, Alt+M More, an
  underlined letter in every dialog.
- **Fix:** the dialog shell in `src/ui/kit.js`: a label's letter marked as its Alt key,
  underlined while Alt is down, Alt+letter clicks or toggles it in the open dialog; Word's letters
  in `src/ui/finddialog.js`, then Font, Paragraph and Insert Table.

### 16. Modes and Print move things under the caret (LOW, small, 79)

- Esc leaves neither Focus nor Read Mode; Read Mode drops the focus to the body
  (`probe5.py`). Word: Esc leaves both.
- Ctrl+P opens the PDF pane and the side panel and shrinks the page to about half its size while
  TeX runs; Word's Ctrl+P is a view one Esc closes.
- **Fix:** `src/cmd/view.js`: Esc in Focus and Read Mode returns to Print Layout with the caret
  kept; Ctrl+P's view gives the page back as it was on Esc.

### 17. Files of a project cannot be opened by keys (LOW, small, core)

- **Repro:** the source pane's file tabs (`#ftabs`) take clicks only; Alt+Q "files" finds only
  Recent documents. The page itself is fine: `\input` files are drawn, typed in and found by
  Ctrl+F.
- **VS Code, Overleaf:** Ctrl+P, a file's name.
- **Fix:** the search box lists the project's files under their names ("model.tex: open in the
  source"), and the page scrolls to the file's first block; the file tabs a roving toolbar.

### 18. Smaller ones

- The search box throws `TypeError: Cannot read properties of null (reading 'tex')` in
  `blockStyleOf` on every keystroke when the caret's block is gone (typing "theorem", `probe2.py`
  log): `when` of the style commands (`src/cmd/styles.js`) must guard a missing block.
- Apply Styles › Title leaves the caret in the middle of the title ("A Note on G|rowth").
- Alt, F opens File with the focus on Back; Tab from Back leaves the view for the side panel and
  the bar (`probe6.py`, `probe10.py`); its commands sit in Back's toolbar, so the arrows should
  reach them (not checked), but Word's backstage takes Tab too (79).
- The first heading typed in a blank document took 1.7 s once in `paper.py` (the same keys take
  56 ms on the sample); not reproduced.

## What the next pass should build first

Findings 1, 2, 3, 6 and 7 are each under a day, in `src/app.js`, and remove every place where a
power user's keys went somewhere wrong without a word. Then 5 (78's KeyTips), 4 (latency
batching), 8 to 11, and 12 last (it needs a dialog and preferences that survive versions).

## Power-user math, table, environment, and view ergonomics (2026-12-21, `test/power_ux2.py`)

Added keyboard-first workflows for writing math-heavy economics and academic papers without leaving the keyboard (all single-step Undo, registered in the command palette and Help › Keyboard shortcuts, with Mac `Control+Shift+…` equivalents):

- **Equation keyboard ergonomics (`src/cmd/equation.js`):** wired directly into the open equation popover (working in both the visual MathLive field and its inline LaTeX box) as well as the command registry:
  - `Alt+Shift+E` (`eq-display`): toggle inline `$…$` ↔ display `\begin{equation}`, keeping the math field open.
  - `Alt+Shift+N` (`eq-numbered`): toggle numbered ↔ unnumbered (`equation` ↔ `equation*` / `\[…\]`, `align` ↔ `align*`, `gather` ↔ `gather*`, `multline` ↔ `multline*`).
  - `Alt+Shift+G` (`eq-cycle-env`): cycle display equation environments (`equation` → `align` → `gather` → `multline`, preserving numbered/unnumbered state and skipping kinds disallowed by `&` or `\\`).
- **Keyboard-first table editing (`src/table.js`, `src/cmd/table.js`):**
  - `Alt+Shift+←` / `Alt+Shift+→` (`table-move-col-left`, `table-move-col-right`): move the current column left or right, swapping both its alignment spec in `\begin{tabular}{…}` and every row's cell content (preserving `\rowcolor` in column 0, updating table formulas, and safely rejecting merged cells across the boundary).
  - `Alt+Shift+Y` (`table-row-duplicate`): duplicate the current row directly below it, matching the table's rule style and keeping the caret in the same column.
  - `Alt+Shift+Enter` (`table-row-above`) and `Alt+Shift+Backspace` (`delete-rows`): insert a row above or delete the current row(s) from the keyboard (complementing `Ctrl+Enter` Insert Row Below and `Tab` in the last cell).
- **Academic environment cycling & list conversion (`src/cmd/styles.js`, `src/cmd/lists.js`):**
  - `Alt+Shift+B` / `Ctrl+Alt+Shift+B` (`cycle-theorem`, `cycle-theorem-prev`): wrap a Normal paragraph in `\begin{theorem}` (auto-adding `\newtheorem` once) or cycle forward/backward through `theorem` → `lemma` → `proposition` → `corollary` → `definition` → `example` → `remark` → `proof`.
  - `Alt+Shift+U` (`list-cycle`): switch the current list between `itemize` and `enumerate` in one step, preserving all items and cursor position.
- **View & quick-reference shortcuts (`src/cmd/view.js`, `src/cmd/help.js`):**
  - `Alt+Shift+F` (`focus`): toggle distraction-free Focus Mode.
  - `Alt+Shift+V` (`read-mode`): toggle Read Mode (full-window PDF).
  - `Alt+Shift+K` (`help-keys`): open the Keyboard Shortcuts quick-reference pane from anywhere.

## Power-user UI/UX wave 5: keyboard-first navigation and discoverability

Three additions, each a command of the registry (so Alt+Q finds it) with a chord no other command
had (test/keys.test.mjs, the registry's bindings):

- **Keyboard Shortcuts Cheat Sheet** (src/ui/shortcuts.js), Ctrl+Alt+/ or Alt+Q "cheat sheet".
  Built each time it opens from the command registry (chordsOf, so a person's own keys from
  Customize Keyboard show too), grouped into Navigation, Editing, Math & Equations, Citations &
  References, View & Panes and File & Project, with the keys as this computer writes them (Ctrl or
  Cmd, Alt or Option). A last section lists the Search box's prefix modes (# headings, @ citations,
  : page, :L source line, > commands). The filter is focused on open and matches names, keys and
  groups; Esc closes it and puts the caret back on the page. Help's "Keyboard shortcuts" list stays
  as it was, on Alt+Shift+K (PR #199): the cheat sheet is the searchable companion, lists help-keys
  with its Alt+Shift+K, and has a chord and a name of its own, so neither replaces the other.
- **Go Back / Go Forward over jumps** (src/ui/jumphistory.js): Go Back to Previous Location
  (Ctrl+Alt+Left) and Go Forward to Next Location (Ctrl+Alt+Right). Alt+Left and Alt+Right are a
  Mac's word moves, so Ctrl+Alt is used. The place before a jump is the last caret the page had
  (selectionchange), kept when goTo, goToPage, followRef or a reveal of a .bib file runs:
  Ctrl+G, Alt+Q # / : / :L / @ Shift+Enter, the Navigation pane's headings and pages, Go to File,
  F12 on a cross reference. Up to 50 places, places within 2 characters counted as one; a new jump
  clears Forward. Only the caret moves, so no Undo step. Word's Go Back (Shift+F5, the last edits)
  is unchanged. The names say "Location" because "Go Back" is already Shift+F5's.
- **Quick Switch File** (src/ui/fileswitcher.js), Ctrl+Alt+Shift+P or Alt+Q "quick switch file".
  Ctrl+P stays Go to File (Print on Enter), Ctrl+Shift+P Font Size, Alt+Shift+P the page number.
  The project's files (.tex, .bib, .sty, .cls, figures), the ones opened last first, each with its
  path and a badge of its kind; letters filter fuzzily; arrows move, Enter opens the file on the
  page where it is drawn, else in the source pane; Esc puts the caret back. A document of one file
  lists that file.

Hooks: src/app.js imports and calls installJumpHistory(app) (it wraps the app's own goTo,
goToPage, followRef and reveal); src/cmd/index.js loads src/cmd/powerux5.js; styles at the end of
src/app.css. Tests: test/power_ux5.py (shard 8).

## Power-user Quick Access Toolbar, academic stats, and dialog keys (2026-12-21, `test/power_ux7.py`)

- **Customizable Quick Access Toolbar (`src/ui/qat.js`):** a small arrow, *Customize Quick Access Toolbar*, at the right end of the toolbar. It is drawn while the pointer or the keys are on the toolbar and stays once a command is pinned, so a toolbar nobody customized looks as it did. Its popover lists the pinned commands in their order (Alt+1 to Alt+9), with Move up, Move down and Remove; finds any command by name, each with a tick when pinned and its shortcut beside it, and Enter pins or unpins the first found; and has **Reset to Defaults**. It uses the same pinned list as Help › Quick Access Toolbar (`prefs.qat`, kept in `localStorage`, and still working for the session where storage is refused). Pinned buttons' tooltips give their own shortcut and Alt number.
- **Academic document stats (`Ctrl+Shift+G`, `src/ui/wordcount.js`):** Word Count keeps Word's rows (pages, words, characters with and without spaces, paragraphs, lines) and adds equations (inline and display), citations (`\cite…`, `\…cite…`), cross-references (`\ref`, `\eqref`, `\cref`…), figures, tables and reading time (238 words a minute), counted in the LaTeX source without comments, the preamble or verbatim text. With a selection, its stats come first and the whole document's under them. **Copy Stats** copies the numbers as text; Esc closes and gives the caret (and the selection) back.
- **Keyboard-first dialogs (`src/ui/dialogkeys.js`):** Esc that nothing else handled closes an open dialog and gives the document its caret back; Tab and Shift+Tab stay inside an open dialog; a dialog that opens with nothing focused gets its first field or control; Enter in a single-line field presses the dialog's default button unless the field already used it.

### Power-user wave 8: Source sync ergonomics, progressive selection, paragraph move & inline peek

- **Caret ↔ LaTeX Source Sync & Split-Pane Ergonomics** (`src/cmd/powerux8.js`):
  - **Toggle / Focus LaTeX Source Pane** (`Ctrl+Alt+\`): opens the split source pane if closed, jumps to the source line matching the WYSIWYG caret, and focuses the source editor; pressing `Ctrl+Alt+\` again or `Esc` inside `#srcpane` bounces focus cleanly back to the corresponding WYSIWYG page position (while preserving `Esc, then Tab` accessibility navigation).
  - **Sync Caret to LaTeX Source** (`Ctrl+Alt+Shift+J`) and **Sync Source Line to Page** (`Ctrl+Alt+Shift+K`). Not `Ctrl+Alt+]` / `Ctrl+Alt+[`, which wave 9 uses for Next / Previous Comment or TODO; and not `Ctrl+Alt+Shift+]` / `Ctrl+Alt+Shift+[`, because a chord on a sign such as `]` ignores Shift when matching, so those would still take wave 9's keys.
  - **Source Pane Width Presets** (`30%`, `50%`, `70%`; cycle via `Ctrl+Alt+W` or pick directly in `Alt+Q`), persisted in `localStorage` (`rikuy.srcPaneWidthPct`).
- **Progressive Expand / Shrink Selection & Structural Paragraph Move** (`src/cmd/powerux8.js`):
  - **Expand Selection** (`Ctrl+Alt+Shift+ArrowRight`): progressively grows selection along caret → word → inline math/citation/cross-ref/label → sentence → paragraph → containing section (up to the next heading of same or higher level).
  - **Shrink Selection Step** (`Ctrl+Alt+Shift+ArrowLeft`): steps back down the exact recorded selection stack (resetting on typing or clicking elsewhere).
  - **Move Paragraph Up / Down** (`Ctrl+Alt+ArrowUp` / `Ctrl+Alt+ArrowDown`): atomic, single-Undo sibling paragraph swaps that never break headings or page layout, plus **Duplicate Paragraph** (`Ctrl+Alt+Shift+D`).
- **Inline Peek Card for Citations & Cross-References** (`src/ui/peek.js`):
  - **Peek Definition / Reference** (`Alt+F12`, `Alt+Q`, and context menu when the caret is on `\cite{...}`, `\ref{...}`, `\eqref{...}`, `\pageref{...}`, or `\label{...}`).
  - Shows a lightweight floating peek card anchored near the caret: bibliography metadata + raw BibTeX snippet for `\cite`, target snippet + page number for `\ref`/`\eqref`/`\pageref`, and reference count + keyboard-navigable list for `\label`. `Enter` jumps to the target (recording jump history); `Esc` closes and restores the exact caret.

Hooks: `src/cmd/index.js` loads `src/cmd/powerux8.js`; `src/ui/menu.js` adds the `peek` context; styles at the end of `src/app.css`. Tests: `test/power_ux8.py`.

## Wave 11 — Reference & Citation Integrity Inspector, Wrap Picker & Zen Mode

- **Reference & Citation Integrity Inspector** (`Ctrl+Alt+Shift+I`, `src/ui/refinspector.js`): scans all `.tex` files (ignoring `%` comments, `\verb|...|`, and verbatim/lstlisting/minted/comment environments) plus `.bib` files and `\bibitem` entries for undefined references, duplicate `\label` definitions, missing citations, and unused labels. Filterable by search query and category pills (`All`, `Errors`, `Unused`); `ArrowUp`/`ArrowDown` + `Enter` jumps directly to the offending source location (recording into jump history); `Esc` restores exact caret.
- **Wrap Selection Picker** (`Alt+Shift+W`; macOS `Ctrl+Alt+Shift+W`, `src/ui/wrappicker.js`) & **Toggle Inline Math** (`Ctrl+Alt+Shift+E`): wraps the active selection (or word under caret if collapsed) in common LaTeX commands/delimiters (`\emph`, `\textbf`, `\texttt`, `\underline`, `$...$`, `\[ ... \]`, `\left( ... \right)`, quotes, math styles) or any custom `\command{...}` / `\begin{env}...\end{env}` in a single atomic Undo step. `Ctrl+Alt+Shift+E` toggles `$...$` around selection/word or unwraps enclosing inline math in one Undo step.
- **Zen / Focus Mode** (`Ctrl+Alt+Shift+Z`, `src/cmd/powerux11.js`) & **Toggle Typewriter Scrolling**: hides ribbon, sidebars, rulers, and status bar with a floating top-right Exit Zen Mode pill rendered only while active (zero DOM/CSS difference when off). Typewriter Scrolling (persisted in `localStorage` under `rikuy.typewriter.v1`) gently keeps the active caret line vertically centered in the viewport.

## Power-user macros, footnotes and Copy as LaTeX (2026-12-21, `test/power_ux6.py`)

Wave 6, keyboard-first academic LaTeX ergonomics on the typeset page (keys checked free in the registry and `test/keys.test.mjs`, both commands in Alt+Q Tell Me):

- **Copy as LaTeX (`src/cmd/copylatex.js`, `copy-as-latex`, Ctrl+Alt+Shift+C):** copies the underlying LaTeX of the selection; with the caret collapsed, of the equation it is in or beside (or open in its field), else of the whole table it is in, else of the footnote, heading, theorem, proof, environment or paragraph it stands in. A toast says what was copied ("Copied LaTeX (equation)."). Also in the right click menu of text, a selection, a table, a list and a heading; an equation's own right click menu keeps its "Copy as LaTeX". The document is unchanged.
- **Insert Macro (`src/cmd/powerux6.js`, `src/ui/macroinsert.js`, `insert-macro`, Alt+Shift+M; a Mac's Control+Option+Shift+M, since Control+Shift+M is its Increase Indent):** a lightweight, non-modal list at the caret of the document's own macros as the model read them from the preamble and the files it reads (`\newcommand`, `\renewcommand`, `\providecommand`, `\def`, `\DeclareMathOperator`), each with its arguments (`#1`, `#2`) and definition; with none defined, common academic and economics operators and symbols. Typing filters, ArrowUp/Down move, Enter inserts `\name`, or `\name{}` with the caret between the braces when it takes arguments, in one Undo step; Esc dismisses and gives the caret back.
- **Footnotes by keys (`src/cmd/refs.js`, Footnote, Ctrl+Alt+F):** Ctrl+Alt+F already put a footnote in and let typing start in it, and Esc, Shift+F5 and Right at its end already returned to the body after the mark. Added: Ctrl+Alt+F right before or after a footnote's mark opens that footnote for editing instead of adding a new one, and Ctrl+Alt+F inside a footnote returns to the body right after its mark, as Esc does (the command `footnote-back`, on the same chord, which Footnote cannot take there, so the Footnote button stays off inside a footnote as before). Elsewhere Ctrl+Alt+F inserts a new footnote as before.
