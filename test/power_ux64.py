import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, load_doc

results = []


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
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, p: i + offset }, true);
    }""", [f, needle, offset])
    settle(page, 160)


def select_range(page, needle, f='main.tex'):
    page.evaluate("""([f, needle]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, selA: i, selB: i + needle.length }, true);
    }""", [f, needle])
    settle(page, 160)


def run_cmd(page, cmd_id, wait_ms=300):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


def undo_once(page, target, f='main.tex'):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+z', 350)
    return src(page, f) == target


def redo_once(page, target, f='main.tex'):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+Shift+z', 350)
    if src(page, f) != target:
        key(page, 'Control+y', 350)
    return src(page, f) == target


def pop_text(page, cls):
    return page.evaluate("(c) => { const el = document.querySelector('.' + c); return el ? el.textContent : ''; }", cls)


def pop_open(page, cls):
    return page.evaluate("(c) => !!document.querySelector('.' + c)", cls)


def jumps(page, cls):
    return page.evaluate("(c) => document.querySelectorAll('.' + c + ' button').length", cls)


def close_pop(page):
    key(page, 'Escape', 200)


COMMANDS = [
    ('insert-constrained-optimization-scaffold', 'Insert Constrained Optimization Scaffold'),
    ('insert-lagrangian-and-foc-scaffold', 'Insert Lagrangian & First-Order Condition Scaffold'),
    ('audit-math-scripts-and-fractions', 'Audit Math Scripts & Fractions'),
    ('insert-section-with-slug-label', 'Insert Section with Slug Label'),
    ('normalize-enclosing-label-prefix', 'Normalize Enclosing Label Prefix'),
    ('audit-section-hierarchy-and-labels', 'Audit Section Hierarchy & Labels'),
    ('insert-or-cycle-beamer-block', 'Insert or Cycle Beamer Block'),
    ('toggle-beamer-list-overlay-spec', 'Beamer Overlay on Lists'),
    ('audit-beamer-frames-and-fragile', 'Audit Beamer Frames & [fragile]'),
]

DOC_OPT = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
Spot here.

Utility spot.

\[
x = 1
\]
\end{document}
"""

DOC_SCRIPTS_BAD = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
Bad $x_12$ and $a^ij$ and \(\frac{a}{b}\) and $x\limits^2$.
Fine $x_{12}$ and $a^{ij}$ and $\sum\limits_{i=1}^n i$ and display:
\[
\frac{e}{f} + \frac{c}{d}
\]
% $y_34$ and \(\frac{g}{h}\)
\begin{verbatim}
$z_56$
\end{verbatim}
\end{document}
"""

DOC_SCRIPTS_CLEAN = r"""\documentclass{article}
\begin{document}
Fine $x_{12}$ and $a^{ij}$ and $\prod\limits_{k} k$ and text.
\end{document}
"""

DOC_SEC = r"""\documentclass{article}
\begin{document}
\section{Model Setup}
Body text here.

\subsection{Data Sources}\label{tab:data}
See the data.

Plain words here.

\subsection*{Robustness}\label{sec:robust}
More.

\end{document}
"""

DOC_LABELS = r"""\documentclass{article}
\begin{document}
\section{Intro}\label{intro}
Text of intro.
\subsection{Data}\label{tab:data}
See \ref{intro}, \cref{intro,tab:data} and \autoref{intro}.
\begin{figure}
\caption{Cap}\label{fig:cap}
\end{figure}
\begin{equation}\label{eq:main}
x = 1
\end{equation}
As in \eqref{eq:main}.
\end{document}
"""

DOC_HIER_BAD = r"""\documentclass{article}
\begin{document}
\section{Alpha}\label{sec:alpha}
Text.
\subsubsection{Deep}
Deep text.
\section{Beta}\label{sec:beta}
\section{Alpha}\label{sec:alpha2}
More.
\end{document}
"""

DOC_HIER_CLEAN = r"""\documentclass{article}
\begin{document}
\section{One}\label{sec:one}
Text.
\subsection{Two}\label{sec:two}
More.
\section{Three}\label{sec:three}
End.
\end{document}
"""

DOC_BEAMER = r"""\documentclass{beamer}
\begin{document}
\begin{frame}{Title}
\begin{block}{A}
Block body.
\end{block}
\begin{itemize}
\item first
\end{itemize}
Outside list spot.
\end{frame}
\end{document}
"""

DOC_FRAMES_BAD = r"""\documentclass{beamer}
\begin{document}
\begin{frame}{Verbatim}
\begin{verbatim}
x = 1
\end{verbatim}
\end{frame}
\begin{frame}[fragile]{OK}
\begin{lstlisting}
y
\end{lstlisting}
\end{frame}
\begin{frame}
No title here.
\end{frame}
\begin{frame}{Outer}
\begin{frame}{Inner}
z
\end{frame}
\end{document}
"""

DOC_FRAMES_CLEAN = r"""\documentclass{beamer}
\begin{document}
\begin{frame}{Fine}
\begin{itemize}
\item a
\end{itemize}
\end{frame}
\begin{frame}[fragile]{Code}
\begin{verbatim}
z
\end{verbatim}
\end{frame}
\end{document}
"""


def main():
    with sync_playwright() as p:
        browser, page, _errs = open_page(p)
        console_errors = []
        page_errors = []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        try:
            load_doc(page, DOC_OPT)

            # 0. registration, Tell Me discovery, no new shortcuts
            found_all, zero_keys, details = True, True, []
            for cid, name in COMMANDS:
                key(page, 'Alt+q', 180)
                page.keyboard.type(name)
                settle(page, 220)
                hit = page.evaluate("""(expected) => {
                    const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                    const row = rows.find(r => r.textContent.includes(expected));
                    if (!row) return { found: false, keyBadge: '' };
                    const k = row.querySelector('.tm-key, kbd, .key');
                    return { found: true, keyBadge: k ? k.textContent.trim() : '' };
                }""", name)
                found_all = found_all and hit['found']
                zero_keys = zero_keys and not hit['keyBadge']
                details.append((cid, hit))
                key(page, 'Escape', 120)
            check('tell-me-discovers-all-9', found_all, details)
            check('no-new-shortcuts-on-9', zero_keys, details)

            # 1. constrained optimization scaffold
            load_doc(page, DOC_OPT)
            before = src(page)
            put(page, 'Spot here.', len('Spot here.'))
            check('cmd-opt-runs', run_cmd(page, 'insert-constrained-optimization-scaffold'))
            after = src(page)
            check('opt-scaffold-inserted', '\\begin{align*}\n  \\max_{x} \\quad & f(x) \\\\\n  \\text{s.t.} \\quad & g(x) \\le b\n\\end{align*}' in after, after)
            check('opt-scaffold-after-caret-line', 'Spot here.\n\\begin{align*}' in after, after)
            done = after
            check('opt-single-undo', undo_once(page, before))
            check('opt-redo', redo_once(page, done))
            undo_once(page, before)

            select_range(page, 'Utility spot.')
            run_cmd(page, 'insert-constrained-optimization-scaffold')
            after = src(page)
            check('opt-selection-becomes-objective', '& Utility spot. \\\\' in after and 'Utility spot.\n' not in after, after)
            check('opt-selection-single-undo', undo_once(page, before))

            # 2. Lagrangian scaffold
            put(page, 'Spot here.', len('Spot here.'))
            check('cmd-lagrangian-runs', run_cmd(page, 'insert-lagrangian-and-foc-scaffold'))
            after = src(page)
            check('lagrangian-inserted', '\\mathcal{L}(x, \\lambda) &= f(x) - \\lambda (g(x) - b) \\\\' in after and '\\frac{\\partial \\mathcal{L}}{\\partial x} &= 0' in after, after)
            done = after
            check('lagrangian-single-undo', undo_once(page, before))
            check('lagrangian-redo', redo_once(page, done))
            undo_once(page, before)

            # 3. math scripts audit
            load_doc(page, DOC_SCRIPTS_BAD)
            snap = src(page)
            check('cmd-scripts-audit-runs', run_cmd(page, 'audit-math-scripts-and-fractions'))
            check('scripts-audit-open', pop_open(page, 'pop-optim64-audit'))
            t = pop_text(page, 'pop-optim64-audit')
            check('scripts-flags-unbraced-subscript', 'subscript' in t and '_12' in t, t)
            check('scripts-flags-unbraced-superscript', 'superscript' in t and '^ij' in t, t)
            check('scripts-flags-inline-frac', 'inline' in t and '\\frac' in t, t)
            check('scripts-flags-limits', '\\limits' in t and 'non-operator' in t, t)
            check('scripts-ignores-comments-and-verbatim', '_34' not in t and '_56' not in t and t.count('\\frac') >= 1, t)
            check('scripts-inline-frac-count-one', '1 inline \\frac' in t, t)
            check('scripts-audit-has-jumps', jumps(page, 'pop-optim64-audit') == 5, (jumps(page, 'pop-optim64-audit'), t))
            check('scripts-audit-read-only', src(page) == snap)
            close_pop(page)
            load_doc(page, DOC_SCRIPTS_CLEAN)
            run_cmd(page, 'audit-math-scripts-and-fractions')
            check('scripts-clean-passes', 'PASS' in pop_text(page, 'pop-optim64-audit'), pop_text(page, 'pop-optim64-audit'))
            close_pop(page)

            # 4. section with slug label
            load_doc(page, DOC_SEC)
            before = src(page)
            put(page, '\\section{Model Setup}', 3)
            check('cmd-slug-runs', run_cmd(page, 'insert-section-with-slug-label'))
            after = src(page)
            check('slug-appended-to-heading', '\\section{Model Setup}\\label{sec:model-setup}' in after, after)
            done = after
            check('slug-append-single-undo', undo_once(page, before))
            check('slug-append-redo', redo_once(page, done))
            undo_once(page, before)

            put(page, '\\subsection*{Robustness}', 3)
            run_cmd(page, 'insert-section-with-slug-label')
            check('slug-labelled-heading-unchanged', src(page) == before, src(page))

            select_range(page, 'Plain words here.')
            run_cmd(page, 'insert-section-with-slug-label')
            after = src(page)
            check('slug-selection-becomes-section', '\\section{Plain words here.}\\label{sec:plain-words-here}' in after, after)
            check('slug-selection-single-undo', undo_once(page, before))

            put(page, 'Body text here.', len('Body text here.'))
            run_cmd(page, 'insert-section-with-slug-label')
            after = src(page)
            check('slug-default-section-inserted', 'Body text here.\n\\section{Section Title}\\label{sec:section-title}' in after, after)
            check('slug-default-single-undo', undo_once(page, before))

            # 5. normalize enclosing label prefix
            load_doc(page, DOC_LABELS)
            before = src(page)
            put(page, 'Text of intro.', 3)
            check('cmd-normalize-runs', run_cmd(page, 'normalize-enclosing-label-prefix'))
            after = src(page)
            check('normalize-section-prefix', '\\section{Intro}\\label{sec:intro}' in after, after)
            check('normalize-updates-refs', '\\ref{sec:intro}' in after and '\\cref{sec:intro,tab:data}' in after and '\\autoref{sec:intro}' in after and '{intro}' not in after, after)
            done = after
            check('normalize-single-undo', undo_once(page, before))
            check('normalize-redo', redo_once(page, done))
            undo_once(page, before)

            put(page, 'See ' + chr(92) + 'ref', 1)
            run_cmd(page, 'normalize-enclosing-label-prefix')
            after = src(page)
            check('normalize-subsection-mismatched-prefix', '\\subsection{Data}\\label{sec:data}' in after and '\\cref{intro,sec:data}' in after, after)
            check('normalize-subsection-single-undo', undo_once(page, before))

            put(page, '\\caption{Cap}', 3)
            run_cmd(page, 'normalize-enclosing-label-prefix')
            check('normalize-correct-figure-unchanged', src(page) == before, src(page))

            put(page, 'x = 1', 2)
            run_cmd(page, 'normalize-enclosing-label-prefix')
            check('normalize-correct-equation-unchanged', src(page) == before, src(page))

            # 6. section hierarchy audit
            load_doc(page, DOC_HIER_BAD)
            snap = src(page)
            check('cmd-hierarchy-audit-runs', run_cmd(page, 'audit-section-hierarchy-and-labels'))
            check('hierarchy-audit-open', pop_open(page, 'pop-secref64-audit'))
            t = pop_text(page, 'pop-secref64-audit')
            check('hierarchy-flags-skipped-level', 'Skipped heading level' in t, t)
            check('hierarchy-flags-unlabelled', 'Unlabelled' in t and 'Deep' in t, t)
            check('hierarchy-flags-duplicate', 'Duplicate' in t, t)
            check('hierarchy-flags-empty', 'Empty' in t and 'Beta' in t, t)
            check('hierarchy-audit-has-jumps', jumps(page, 'pop-secref64-audit') == 5, (jumps(page, 'pop-secref64-audit'), t))
            check('hierarchy-audit-read-only', src(page) == snap)
            close_pop(page)
            load_doc(page, DOC_HIER_CLEAN)
            run_cmd(page, 'audit-section-hierarchy-and-labels')
            check('hierarchy-clean-passes', 'PASS' in pop_text(page, 'pop-secref64-audit'), pop_text(page, 'pop-secref64-audit'))
            close_pop(page)

            # 7. Beamer block insert / cycle
            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, 'Block body.', 3)
            check('cmd-block-runs', run_cmd(page, 'insert-or-cycle-beamer-block'))
            after = src(page)
            check('block-cycles-to-alertblock', '\\begin{alertblock}{A}' in after and '\\end{alertblock}' in after, after)
            done = after
            check('block-cycle-single-undo', undo_once(page, before))
            check('block-cycle-redo', redo_once(page, done))
            run_cmd(page, 'insert-or-cycle-beamer-block')
            after = src(page)
            check('block-cycles-to-exampleblock', '\\begin{exampleblock}{A}' in after and '\\end{exampleblock}' in after, after)
            run_cmd(page, 'insert-or-cycle-beamer-block')
            check('block-cycles-back-to-block', src(page) == before, src(page))

            put(page, 'Outside list spot.', len('Outside list spot.'))
            run_cmd(page, 'insert-or-cycle-beamer-block')
            after = src(page)
            check('block-inserted-outside', '\\begin{block}{Title}\n  Content\n\\end{block}' in after, after)
            check('block-insert-single-undo', undo_once(page, before))

            select_range(page, 'Outside list spot.')
            run_cmd(page, 'insert-or-cycle-beamer-block')
            after = src(page)
            check('block-wraps-selection', '\\begin{block}{Title}\n  Outside list spot.\n\\end{block}' in after, after)
            check('block-wrap-single-undo', undo_once(page, before))

            # 8. list overlay toggle
            put(page, '\\item first', 3)
            check('cmd-overlay-runs', run_cmd(page, 'toggle-beamer-list-overlay-spec'))
            after = src(page)
            check('overlay-added-to-itemize', '\\begin{itemize}[<+->]' in after, after)
            done = after
            check('overlay-add-single-undo', undo_once(page, before))
            check('overlay-add-redo', redo_once(page, done))
            run_cmd(page, 'toggle-beamer-list-overlay-spec')
            check('overlay-removed-again', src(page) == before, src(page))

            put(page, 'Outside list spot.', 3)
            run_cmd(page, 'toggle-beamer-list-overlay-spec')
            after = src(page)
            check('pause-inserted-outside-list', 'Out\\pause' in after, after)
            check('pause-single-undo', undo_once(page, before))

            # 9. Beamer frames audit
            load_doc(page, DOC_FRAMES_BAD)
            snap = src(page)
            check('cmd-frames-audit-runs', run_cmd(page, 'audit-beamer-frames-and-fragile'))
            check('frames-audit-open', pop_open(page, 'pop-slides64-audit'))
            t = pop_text(page, 'pop-slides64-audit')
            check('frames-flags-missing-fragile', 'fragile' in t and 'verbatim' in t, t)
            check('frames-flags-untitled', 'without a title' in t, t)
            check('frames-flags-nested-or-unclosed', 'Nested' in t and 'without a matching' in t, t)
            check('frames-fragile-frame-not-flagged', t.count('missing [fragile]') == 1, t)
            check('frames-audit-has-jumps', jumps(page, 'pop-slides64-audit') == 5, (jumps(page, 'pop-slides64-audit'), t))
            check('frames-audit-read-only', src(page) == snap)
            close_pop(page)
            load_doc(page, DOC_FRAMES_CLEAN)
            run_cmd(page, 'audit-beamer-frames-and-fragile')
            check('frames-clean-passes', 'PASS' in pop_text(page, 'pop-slides64-audit'), pop_text(page, 'pop-slides64-audit'))
            close_pop(page)

            check('zero-console-and-page-errors', not console_errors and not page_errors, str(console_errors + page_errors))
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSUMMARY: {len(results) - len(failed)}/{len(results)} passed')
    for name, _, detail in failed:
        print('FAILED:', name, detail)
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
