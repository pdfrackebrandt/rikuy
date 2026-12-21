r"""Power-user UI/UX wave 16 E2E tests:
1. Project Macro & Notation Inspector (Ctrl+Alt+Shift+G):
   - Scans .tex and .sty project files for \newcommand, \renewcommand, \providecommand,
     \DeclareMathOperator, and \def
   - Accurate project-wide usage counts (skipping % comments & verbatim)
   - Insert at Caret (adds {} placeholders when arg count > 0, single Undo)
   - Jump to Definition + Go Back (Ctrl+Alt+Left)
   - Inline Define New Macro in preamble + duplicate guard + single Undo
2. Academic LaTeX Typography Lint & One-Click Fixer (Ctrl+Alt+Shift+Y):
   - Detects all 5 issue types: straight quotes, missing ~ ties, raw ..., bare math operators,
     and double spaces in prose
   - Strictly skips preamble, % comments, and verbatim/lstlisting/minted environments
   - Category filter tabs, Jump to Issue (with jumpHistory), Fix One, and atomic Fix All + single Undo
3. Power-User Copy Helpers (Tell Me & Cheat Sheet):
   - Copy Cited BibTeX Entries (extracts only cited keys in order from project .bib)
   - Copy Minimal LaTeX MWE (self-contained preamble + selection or current section)
4. Tell Me (Alt+Q) & Keyboard Shortcuts Cheat Sheet (Ctrl+Alt+/) registration + zero errors.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from browser import settle, open_page, load_doc

results = []
BT2 = chr(96) * 2


def check(name, cond, detail=''):
    ok = bool(cond)
    results.append((name, ok, detail))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if not detail else '  -- ' + str(detail)))


def key(page, chord, wait_ms=220):
    page.keyboard.press(chord)
    settle(page, wait_ms)


def src(page, f='main.tex'):
    return page.evaluate("(f) => window.rikuy.src(f)", f)


def put(page, needle, offset=0, f='main.tex'):
    page.evaluate("""([f, needle, offset]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        const p = i + offset;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, p, bias: 1 }, true);
    }""", [f, needle, offset])
    settle(page, 160)


def select_span(page, needle, f='main.tex'):
    page.evaluate("""([f, needle]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const a = s.indexOf(needle);
        if (a < 0) throw new Error('needle not found: ' + needle);
        const b = a + needle.length;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, selA: a, selB: b }, true);
    }""", [f, needle])
    settle(page, 160)


MAIN_TEX = r"""\documentclass{article}
\usepackage{amsmath}
\usepackage{amssymb}
\newcommand{\R}{\mathbb{R}}
\newcommand{\E}[1]{\mathbb{E}\left[#1\right]}
\renewcommand{\vec}[1]{\mathbf{#1}}
\providecommand{\norm}[1]{\|#1\|}
\DeclareMathOperator*{\argmax}{arg\,max}
\def\pair#1#2{(#1, #2)}
% \newcommand{\CommentedOut}{ignored}
% "preamble quote" and ... and sin(x)

\begin{document}

\section{Introduction}
We study "clean" estimators in Figure \ref{fig:one} and cite \cite{smith2024, jones2023}.
Also see  double spaces and raw ellipsis...
In math mode we have $sin(x) + log(y) + \cos(z)$ and $\E{X} \in \R$ with $\argmax_x \E{x}$ and $\StyMacro$.
% Commented usage \R \E{Y} and "ignored quote" and Figure \ref{fig:c} and ... and $max(a)$ and  spaces

\begin{verbatim}
\newcommand{\InVerb}{no}
\R "verbatim quote" Figure \ref{fig:v} ... $sin(x)$  double
\end{verbatim}

\begin{lstlisting}
"lstlisting quote" ... $log(x)$  spaces
\end{lstlisting}

\begin{figure}[h]
\caption{Sample plot}
\label{fig:one}
\end{figure}

\section{Methods}
Here we apply \pair{a}{b} and \citet{smith2024}.
Closing paragraph for insertion.

\end{document}
"""

CUSTOM_STY = r"""% Custom notation package
\newcommand{\StyMacro}{\mathcal{S}}
"""

REFS_BIB = r"""@article{unused2020,
  author = {Unused, Alice},
  title = {Never Cited Paper},
  year = {2020}
}

@article{jones2023,
  author = {Jones, Bob},
  title = {Second Cited Paper},
  year = {2023}
}

@book{smith2024,
  author = {Smith, Carol},
  title = {First Cited Book},
  year = {2024}
}
"""


def fresh(page):
    load_doc(page, {
        'main.tex': MAIN_TEX,
        'notation.sty': CUSTOM_STY,
        'refs.bib': REFS_BIB,
    })
    page.evaluate("""(() => {
        if (window.rikuy && window.rikuy.jumpHistory) {
            window.rikuy.jumpHistory.back.length = 0;
            window.rikuy.jumpHistory.fwd.length = 0;
        }
    })()""")
    settle(page, 240)


with sync_playwright() as pw:
    browser, page, errs = open_page(pw)

    # ── 1. Project Macro & Notation Inspector (Ctrl+Alt+Shift+G) ──────────────
    fresh(page)
    put(page, "Closing paragraph for insertion.", len("Closing paragraph for insertion."))

    key(page, "Control+Alt+Shift+G", 260)
    check("Ctrl+Alt+Shift+G opens Macro & Notation Inspector", page.locator(".pop-macro").is_visible())

    macro_names = page.locator(".pop-macro .macro-row").evaluate_all(
        "(els) => els.map((e) => e.dataset.macro)"
    )
    for expected in (r"\R", r"\E", r"\vec", r"\norm", r"\argmax", r"\pair", r"\StyMacro"):
        check(f"Macro Inspector finds {expected}", expected in macro_names, str(macro_names))
    check("Macro Inspector skips commented \\CommentedOut", r"\CommentedOut" not in macro_names)
    check("Macro Inspector skips verbatim \\InVerb", r"\InVerb" not in macro_names)

    # Check accurate project-wide usage counts (skipping comments & verbatim)
    e_row_text = page.locator('.pop-macro .macro-row[data-macro="\\\\E"]').inner_text()
    check("\\E shows [1] arg badge and 2 uses (ignoring comment)", "[1]" in e_row_text and "2 uses" in e_row_text, e_row_text)
    r_row_text = page.locator('.pop-macro .macro-row[data-macro="\\\\R"]').inner_text()
    check("\\R shows 1 use (ignoring comment & verbatim)", "1 use" in r_row_text and "2 uses" not in r_row_text, r_row_text)
    sty_row_text = page.locator('.pop-macro .macro-row[data-macro="\\\\StyMacro"]').inner_text()
    check("\\StyMacro shows notation.sty file and 1 use", "notation.sty" in sty_row_text and "1 use" in sty_row_text, sty_row_text)
    pair_row_text = page.locator('.pop-macro .macro-row[data-macro="\\\\pair"]').inner_text()
    check("\\pair (\\def) shows [2] args and 1 use", "[2]" in pair_row_text and "1 use" in pair_row_text, pair_row_text)

    # Esc closes & restores focus
    key(page, "Escape", 200)
    check("Esc closes Macro Inspector", page.locator(".pop-macro").count() == 0)

    # Re-open, filter for \E, press Enter to Insert at Caret (adds {} placeholder), then Undo
    orig_before_ins = src(page)
    key(page, "Control+Alt+Shift+G", 260)
    page.locator(".pop-macro .macro-q").fill(r"\E")
    settle(page, 150)
    check("Search filters to \\E", page.locator(".pop-macro .macro-row").count() == 1)
    key(page, "Enter", 260)
    check("Enter closes Macro Inspector after insert", page.locator(".pop-macro").count() == 0)
    after_ins = src(page)
    check("Inserting 1-arg macro \\E adds {} placeholder", "Closing paragraph for insertion.\\E{}" in after_ins)
    key(page, "Control+z", 260)
    check("Single Ctrl+Z undoes macro insertion cleanly", src(page) == orig_before_ins)

    # Jump to Definition + Go Back (Ctrl+Alt+Left)
    put(page, "Closing paragraph for insertion.", 0)
    before_caret = page.evaluate("() => window.rikuy.caretNow().a")
    key(page, "Control+Alt+Shift+G", 260)
    page.locator('.pop-macro .macro-row[data-macro="\\\\argmax"] button[data-action="jump"]').click()
    settle(page, 320)
    check("Jump to Definition closes popover", page.locator(".pop-macro").count() == 0)
    check("Jump to Definition reveals source pane at \\DeclareMathOperator",
          page.evaluate("() => document.body.classList.contains('src-on') && !!window.rikuy.cm"))
    check("Jump history recorded pre-jump caret",
          page.evaluate("() => window.rikuy.jumpHistory.back.length >= 1"))
    key(page, "Control+Alt+ArrowLeft", 280)
    after_back_caret = page.evaluate("() => window.rikuy.caretNow() && window.rikuy.caretNow().a")
    check("Ctrl+Alt+Left returns to pre-jump caret", abs((after_back_caret or -999) - before_caret) <= 2,
          f"before={before_caret}, after={after_back_caret}")

    # Inline Define New Macro + Duplicate Guard + Single Undo
    fresh(page)
    orig_before_def = src(page)
    key(page, "Control+Alt+Shift+G", 260)
    page.locator('.pop-macro button[data-action="toggle-define"]').click()
    settle(page, 150)
    check("Define New Macro form opens inline", page.locator(".pop-macro .macro-form").is_visible())

    # Try duplicate first (\R)
    page.locator(".pop-macro .macro-f-name").fill("R")
    page.locator(".pop-macro .macro-f-body").fill(r"\mathbb{R}")
    page.locator(".pop-macro .macro-form button[type='submit']").click()
    settle(page, 180)
    check("Duplicate guard blocks already-defined \\R",
          page.locator(".pop-macro .macro-form-err").is_visible() and src(page) == orig_before_def)

    # Now define a fresh macro \Prob[1]
    page.locator(".pop-macro .macro-f-name").fill("Prob")
    page.locator(".pop-macro .macro-f-args").fill("1")
    page.locator(".pop-macro .macro-f-body").fill(r"\mathbb{P}(#1)")
    page.locator(".pop-macro .macro-form button[type='submit']").click()
    settle(page, 260)
    after_def = src(page)
    check("Define New Macro inserts \\newcommand{\\Prob}[1]{\\mathbb{P}(#1)} into preamble",
          r"\newcommand{\Prob}[1]{\mathbb{P}(#1)}" in after_def and
          after_def.index(r"\newcommand{\Prob}") < after_def.index(r"\begin{document}"))
    check("Newly defined \\Prob appears in inspector list immediately",
          page.locator('.pop-macro .macro-row[data-macro="\\\\Prob"]').count() == 1)
    key(page, "Escape", 180)
    key(page, "Control+z", 260)
    check("Single Ctrl+Z undoes Define New Macro cleanly", src(page) == orig_before_def)

    # ── 2. Academic LaTeX Typography Lint & One-Click Fixer (Ctrl+Alt+Shift+Y) ─
    fresh(page)
    orig_lint_src = src(page)
    put(page, "Closing paragraph for insertion.", 0)

    key(page, "Control+Alt+Shift+Y", 260)
    check("Ctrl+Alt+Shift+Y opens LaTeX Typography Lint", page.locator(".pop-lint").is_visible())

    lint_kinds = page.locator(".pop-lint .lint-row").evaluate_all(
        "(els) => els.map((e) => e.dataset.kind)"
    )
    for k in ("quotes", "tie", "ellipsis", "math-op", "double-space"):
        check(f"Typography Lint detects '{k}' issue", k in lint_kinds, str(lint_kinds))

    # Exact count check:
    # 1 quotes ("clean"), 2 ties (Figure \ref, cite \cite), 1 ellipsis (...),
    # 2 math-ops (sin, log — NOT \cos), 1 double-space (see  double) = 7 issues total.
    # Comments, verbatim, lstlisting, and preamble MUST be skipped!
    check("Typography Lint finds exact 8 issues (skipping preamble, comments, verbatim, lstlisting)",
          len(lint_kinds) == 8, f"got {len(lint_kinds)}: {lint_kinds}")

    # Filter pill works
    page.locator('.pop-lint .lint-pill[data-kind="math-op"]').click()
    settle(page, 150)
    check("Math Ops filter pill shows only the 2 bare math operators",
          page.locator(".pop-lint .lint-row").count() == 2)
    page.locator('.pop-lint .lint-pill[data-kind="all"]').click()
    settle(page, 150)

    # Fix One issue (the straight quotes issue) + Undo
    page.locator('.pop-lint .lint-row[data-kind="quotes"] button[data-action="fix"]').first.click()
    settle(page, 260)
    after_fix_one = src(page)
    check("Fix One converts straight quotes to LaTeX quotes", (BT2 + "clean''") in after_fix_one and '"clean"' not in after_fix_one)
    check("After Fix One, remaining count drops to 7", page.locator(".pop-lint .lint-row").count() == 7)
    key(page, "Escape", 180)
    key(page, "Control+z", 260)
    check("Single Ctrl+Z undoes Fix One", src(page) == orig_lint_src)

    # Re-open and test Fix All in a single atomic Undo step
    key(page, "Control+Alt+Shift+Y", 260)
    page.locator('.pop-lint button[data-action="fix-all"]').click()
    settle(page, 280)
    after_fix_all = src(page)
    check("Fix All fixes straight quotes", (BT2 + "clean''") in after_fix_all)
    check("Fix All inserts non-breaking ties ~", "Figure~\\ref{fig:one}" in after_fix_all and "cite~\\cite{smith2024, jones2023}" in after_fix_all)
    check("Fix All converts raw ... to \\ldots", "raw ellipsis\\ldots" in after_fix_all)
    check("Fix All prefixes bare math operators", "$\\sin(x) + \\log(y) + \\cos(z)$" in after_fix_all)
    check("Fix All collapses double spaces", "Also see double spaces" in after_fix_all)
    check("Fix All does NOT touch comments or verbatim/lstlisting",
          '"ignored quote"' in after_fix_all and '"verbatim quote"' in after_fix_all and '"lstlisting quote"' in after_fix_all)
    check("After Fix All, popover shows 0 issues empty state",
          page.locator(".pop-lint .lint-empty").is_visible())

    key(page, "Escape", 180)
    key(page, "Control+z", 260)
    check("Single Ctrl+Z undoes entire Fix All atomically", src(page) == orig_lint_src)

    # ── 3. Power-User Copy Helpers (Copy Cited BibTeX & Copy Minimal MWE) ─────
    fresh(page)
    # 3A. Copy Cited BibTeX Entries via command registry / Tell Me
    key(page, "Alt+q", 200)
    page.keyboard.type("Copy Cited BibTeX Entries")
    settle(page, 200)
    key(page, "Enter", 260)
    settle(page, 240)
    bib_out = page.evaluate("() => window.rikuy._lastCopiedBibtex || ''")
    check("Copy Cited BibTeX includes smith2024 and jones2023",
          "@book{smith2024," in bib_out and "@article{jones2023," in bib_out, bib_out[:200])
    check("Copy Cited BibTeX excludes uncited unused2020", "unused2020" not in bib_out)
    check("Copy Cited BibTeX preserves citation order (smith2024 before jones2023)",
          bib_out.index("smith2024") < bib_out.index("jones2023"))

    # 3B. Copy Minimal LaTeX MWE — with selection
    select_span(page, r"Here we apply \pair{a}{b} and \citet{smith2024}.")
    key(page, "Alt+q", 200)
    page.keyboard.type("Copy Minimal LaTeX MWE")
    settle(page, 200)
    key(page, "Enter", 260)
    settle(page, 240)
    mwe_sel = page.evaluate("() => window.rikuy._lastCopiedMwe || ''")
    check("MWE (selection) includes \\documentclass, packages, macros, and document wrapper",
          r"\documentclass{article}" in mwe_sel and
          r"\usepackage{amsmath}" in mwe_sel and
          r"\newcommand{\R}{\mathbb{R}}" in mwe_sel and
          r"\begin{document}" in mwe_sel and
          r"\end{document}" in mwe_sel)
    check("MWE (selection) contains only the selected snippet in body",
          r"Here we apply \pair{a}{b}" in mwe_sel and "Introduction" not in mwe_sel)

    # 3C. Copy Minimal LaTeX MWE — collapsed caret inside Methods section
    put(page, "Closing paragraph for insertion.", 0)
    key(page, "Alt+q", 200)
    page.keyboard.type("Copy Minimal LaTeX MWE")
    settle(page, 200)
    key(page, "Enter", 260)
    settle(page, 240)
    mwe_sec = page.evaluate("() => window.rikuy._lastCopiedMwe || ''")
    check("MWE (collapsed caret) extracts containing Methods section",
          r"\section{Methods}" in mwe_sec and
          "Closing paragraph for insertion." in mwe_sec and
          r"\section{Introduction}" not in mwe_sec)

    # ── 4. Tell Me (Alt+Q) & Keyboard Shortcuts Cheat Sheet (Ctrl+Alt+/) ──────
    fresh(page)
    for label in (
        "Project Macro & Notation Inspector",
        "LaTeX Typography Lint",
        "Copy Cited BibTeX Entries",
        "Copy Minimal LaTeX MWE",
    ):
        key(page, "Alt+q", 200)
        page.keyboard.type(label)
        settle(page, 200)
        check(f"{label} found in Tell Me (Alt+Q)",
              page.evaluate("(lbl) => document.body.textContent.includes(lbl)", label))
        key(page, "Escape", 160)

    put(page, "Closing paragraph", 0)
    key(page, "Control+Alt+/", 260)
    check("Keyboard Shortcuts Cheat Sheet opens", page.locator("#ks-body").is_visible())
    ks_text = page.locator("#ks-body").inner_text()
    check("Cheat Sheet lists Project Macro & Notation Inspector", "Project Macro & Notation Inspector" in ks_text)
    check("Cheat Sheet lists LaTeX Typography Lint", "LaTeX Typography Lint" in ks_text)
    key(page, "Escape", 180)

    check("Zero console or page errors", len(errs) == 0, str(errs[:3]))
    browser.close()

bad = [r for r in results if not r[1]]
print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
sys.exit(1 if bad else 0)
