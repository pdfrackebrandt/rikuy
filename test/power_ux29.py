#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 29:
  1. Math & Operator Ergonomics:
     - Toggle \limits / \nolimits on Big Operator (default -> \limits -> \nolimits -> default, caret
       right after the operator, \int not \infty, toast without an operator, source pane)
     - Wrap Selection in cases Environment (lines, " if "/" for "/", " splitting, existing &,
       \\-separated rows, auto amsmath, empty-selection toast)
     - Cycle Math Symbol Style at Caret (letter, Greek command, styled symbol, selection, full cycle,
       auto amsmath/amssymb, outside-math toast)
  2. Label Hygiene & Navigation:
     - Audit Unused Labels in Document (all referenced toast, modal rows with line numbers, Jump with
       Ctrl+Alt+Left return, Remove All Unused Labels in one Undo, comments ignored)
     - Normalize Semantic Label Prefixes (Document) (sec/eq/fig/tab/lem, references & cref lists,
       collisions skipped, one Undo)
     - Jump to Label Definition at Caret (ref, comma-list cref key, other project file, toasts,
       Ctrl+Alt+Left return)
  3. Revise-and-Resubmit Polish:
     - Insert Reviewer Comment & Response Block (caret on first placeholder, one Undo)
     - Toggle Revision Highlight (wrap selection + auto xcolor, unwrap at caret, toast)
     - Accept All Revision Highlights (nested braces, nested highlights, preamble/comments/verbatim
       kept, red kept, count toast, one Undo)
  Plus Tell Me (Alt+Q) discoverability, single Undo, and zero console/page errors.
"""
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
        g.restoreCaret({ f, p: i + offset, bias: 1 }, true);
    }""", [f, needle, offset])
    settle(page, 160)


def select_range(page, needle, f='main.tex', end_needle=None):
    page.evaluate("""([f, needle, endNeedle]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        let j = i + needle.length;
        if (endNeedle) {
            const k = s.indexOf(endNeedle, i);
            if (k < 0) throw new Error('end needle not found: ' + endNeedle);
            j = k + endNeedle.length;
        }
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, selA: i, selB: j }, true);
    }""", [f, needle, end_needle])
    settle(page, 160)


def put_cm(page, needle, offset=0, f='main.tex'):
    page.evaluate("""async ([f, needle, offset]) => {
        const g = window.rikuy;
        if (!document.body.classList.contains('src-on')) await g.toggleSource(true);
        await g.ensureCM();
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('cm needle not found: ' + needle);
        const doc = g.cm.getDoc();
        doc.setCursor(doc.posFromIndex(i + offset));
        g.cm.focus();
    }""", [f, needle, offset])
    settle(page, 160)


def close_src(page):
    page.evaluate("""async () => { const g = window.rikuy; if (document.body.classList.contains('src-on')) await g.toggleSource(false); }""")
    settle(page, 160)


def run_cmd(page, cmd_id, wait_ms=240):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


def caret(page):
    return page.evaluate("() => { const c = window.rikuy.caretNow && window.rikuy.caretNow(); return c ? { f: c.f, a: c.a, b: c.b } : null; }")


def toast_text(page):
    return page.evaluate("() => { const el = document.querySelector('#toast, .toast'); return el ? el.textContent.trim() : ''; }")


def undo_once(page, target):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+z', 300)
    return src(page) == target


DOC_MATH = r"""\documentclass{article}
\begin{document}
Sum $\sum_{i=1}^n a_i$ and integral $\int_0^1 f$ and limit $\lim_{x \to 0} g$ and $\infty$.
Plain text words here.

Pick rows:
x if a > 0
-x for a < 0
y, b = 1
z & c
End rows.

Inline rows: p \\ q if r done.

Styles $v + \alpha + \mathbf{w}$ end.
\end{document}
"""

DOC_AMS = r"""\documentclass{article}
\usepackage{amsmath,amssymb,xcolor}
\begin{document}
Styles $v + \alpha$ end.
Pick: x if a > 0
\end{document}
"""

DOC_LABELS = r"""\documentclass{article}
\begin{document}
\section{Intro}\label{intro}
See \ref{intro} and \cref{main, lem:other} and \eqref{main}.
\begin{equation}\label{main} x = 1 \end{equation}
\begin{figure}\caption{c}\label{plot}\end{figure}
\begin{lemma}\label{lem:other} L \end{lemma}
\begin{table}\label{res}\end{table}
Unused one.\label{orphan}
% \label{commented}
See Figure~\ref{plot} in \ref{sec:intro}.
Collision \label{sec:intro} here.
\end{document}
"""

DOC_ALLREF = r"""\documentclass{article}
\begin{document}
\section{A}\label{sec:a}
See \ref{sec:a} and \autoref{fig:b}.
\begin{figure}\caption{b}\label{fig:b}\end{figure}
\end{document}
"""

DOC_MULTI_MAIN = r"""\documentclass{article}
\begin{document}
See \ref{chap} and \ref{nowhere}.
\input{chapter}
\end{document}
"""

DOC_MULTI_CHAP = r"""\section{Chapter}\label{chap}
Text.
"""

DOC_REV = r"""\documentclass{article}
\textcolor{blue}{preamble stays}
\begin{document}
Alpha beta gamma.

Revised \textcolor{blue}{one \textbf{two} \textcolor{blue}{three}} end. Red \textcolor{red}{keep} here.
% \textcolor{blue}{comment stays}
\begin{verbatim}
\textcolor{blue}{verbatim stays}
\end{verbatim}
\end{document}
"""


def main():
    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser, page, _ = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        try:
            # ------------------------------------------------------------------
            # 0. Tell Me registration & discoverability
            # ------------------------------------------------------------------
            load_doc(page, DOC_MATH)
            for q, label in (
                ('Toggle \\limits', 'Toggle \\limits / \\nolimits on Big Operator'),
                ('Wrap Selection in cases', 'Wrap Selection in cases Environment'),
                ('Cycle Math Symbol Style', 'Cycle Math Symbol Style at Caret'),
                ('Audit Unused Labels', 'Audit Unused Labels in Document'),
                ('Normalize Semantic Label', 'Normalize Semantic Label Prefixes (Document)'),
                ('Jump to Label Definition', 'Jump to Label Definition at Caret'),
                ('Insert Reviewer Comment', 'Insert Reviewer Comment & Response Block'),
                ('Toggle Revision Highlight', 'Toggle Revision Highlight'),
                ('Accept All Revision Highlights', 'Accept All Revision Highlights'),
            ):
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 200)
                found = page.evaluate(
                    "(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl))",
                    label,
                )
                check('tellme finds ' + label[:40], found, label)
                key(page, 'Escape', 140)

            registered = page.evaluate("""() => ['toggle-operator-limits','wrap-selection-in-cases','cycle-math-symbol-style','audit-unused-labels','normalize-label-prefixes','jump-to-label-definition','insert-reviewer-response-block','toggle-revision-highlight','accept-all-revision-highlights'].filter(id => window.rikuy.commands ? !!window.rikuy.commands.get?.(id) : true)""")
            check('all 9 command ids present', len(registered) == 9, registered)

            # ------------------------------------------------------------------
            # 1a. Toggle \limits / \nolimits on Big Operator
            # ------------------------------------------------------------------
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, r'\sum', 4)
            run_cmd(page, 'toggle-operator-limits')
            s1 = src(page)
            check('limits: default -> \\limits', r'\sum\limits_{i=1}^n' in s1, s1)
            run_cmd(page, 'toggle-operator-limits')
            s2 = src(page)
            check('limits: \\limits -> \\nolimits', r'\sum\nolimits_{i=1}^n' in s2, s2)
            run_cmd(page, 'toggle-operator-limits')
            s3 = src(page)
            check('limits: \\nolimits -> default', s3 == before, s3)
            check('limits: single Undo restores \\nolimits', undo_once(page, s2))
            key(page, 'Control+z', 260)
            check('limits: second Undo restores \\limits', src(page) == s1, src(page))

            load_doc(page, DOC_MATH)
            put(page, r'\int_0', 4)
            run_cmd(page, 'toggle-operator-limits')
            check('limits: \\int right after operator', r'\int\limits_0^1' in src(page), src(page))
            put(page, r'\lim_', 4)
            run_cmd(page, 'toggle-operator-limits')
            check('limits: \\lim (not confused by letters)', r'\lim\limits_{x \to 0}' in src(page), src(page))
            put(page, r'\infty', 3)
            ok = run_cmd(page, 'toggle-operator-limits')
            t = toast_text(page)
            check('limits: \\infty is not a big operator, toast', (not ok) and 'No big operator' in t and r'\infty\limits' not in src(page), t)
            put(page, 'Plain text', 3)
            ok = run_cmd(page, 'toggle-operator-limits')
            check('limits: toast in plain text', (not ok) and 'No big operator' in toast_text(page), toast_text(page))

            load_doc(page, DOC_MATH)
            put_cm(page, r'\sum', 4)
            run_cmd(page, 'toggle-operator-limits')
            check('limits: works from the source pane', r'\sum\limits_{i=1}^n' in src(page), src(page))
            close_src(page)

            # ------------------------------------------------------------------
            # 1b. Wrap Selection in cases
            # ------------------------------------------------------------------
            load_doc(page, DOC_MATH)
            before = src(page)
            select_range(page, 'x if a > 0', end_needle='z & c')
            run_cmd(page, 'wrap-selection-in-cases', 300)
            after = src(page)
            expected = '\\begin{cases}\n  x & if a > 0 \\\\\n  -x & for a < 0 \\\\\n  y & b = 1 \\\\\n  z & c\n\\end{cases}'
            check('cases: lines wrapped, if/for/comma split, & kept', expected in after, after)
            check('cases: adds \\usepackage{amsmath}', '\\usepackage{amsmath}' in after, after)
            check('cases: single Undo', undo_once(page, before))

            load_doc(page, DOC_MATH)
            select_range(page, 'p \\\\ q if r')
            run_cmd(page, 'wrap-selection-in-cases', 300)
            check('cases: \\\\-separated expressions become rows', '\\begin{cases}\n  p \\\\\n  q & if r\n\\end{cases}' in src(page), src(page))

            load_doc(page, DOC_AMS)
            select_range(page, 'x if a > 0')
            run_cmd(page, 'wrap-selection-in-cases', 300)
            check('cases: amsmath not duplicated', src(page).count('amsmath') == 1 and '\\begin{cases}' in src(page), src(page))

            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'Plain text', 2)
            ok = run_cmd(page, 'wrap-selection-in-cases')
            check('cases: empty selection toasts and changes nothing', (not ok) and src(page) == before and 'Select the lines' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 1c. Cycle Math Symbol Style
            # ------------------------------------------------------------------
            load_doc(page, DOC_AMS)
            before = src(page)
            put(page, '$v +', 1)
            states = []
            for _ in range(5):
                run_cmd(page, 'cycle-math-symbol-style')
                states.append(src(page))
            check('style: v -> \\mathbf{v}', '$\\mathbf{v} +' in states[0], states[0])
            check('style: -> \\boldsymbol{v}', '$\\boldsymbol{v} +' in states[1], states[1])
            check('style: -> \\mathbb{v}', '$\\mathbb{v} +' in states[2], states[2])
            check('style: -> \\mathcal{v}', '$\\mathcal{v} +' in states[3], states[3])
            check('style: -> plain', states[4] == before, states[4])
            check('style: single Undo', undo_once(page, states[3]))

            load_doc(page, DOC_AMS)
            put(page, r'\alpha', 6)
            run_cmd(page, 'cycle-math-symbol-style')
            check('style: Greek command right before caret', '$v + \\mathbf{\\alpha}$' in src(page), src(page))

            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, r'\mathbf{w}', 9)
            run_cmd(page, 'cycle-math-symbol-style')
            after = src(page)
            check('style: caret inside \\mathbf{w} -> \\boldsymbol{w}', '\\boldsymbol{w}' in after and '\\mathbf{w}' not in after, after)
            check('style: adds amsmath for \\boldsymbol', '\\usepackage{amsmath}' in after, after)
            run_cmd(page, 'cycle-math-symbol-style')
            after2 = src(page)
            check('style: \\boldsymbol{w} -> \\mathbb{w} adds amssymb', '\\mathbb{w}' in after2 and '\\usepackage{amssymb}' in after2, after2)

            load_doc(page, DOC_AMS)
            page.evaluate("""async () => { const g = window.rikuy; if (!document.body.classList.contains('src-on')) await g.toggleSource(true); await g.ensureCM(); const s = g.src('main.tex'); const k = s.indexOf('v + '); const d = g.cm.getDoc(); d.setSelection(d.posFromIndex(k), d.posFromIndex(k + 10)); g.cm.focus(); }""")
            settle(page, 200)
            run_cmd(page, 'cycle-math-symbol-style')
            close_src(page)
            check('style: selection wrapped', '$\\mathbf{v + \\alpha}$' in src(page), src(page))

            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'Plain text', 3)
            ok = run_cmd(page, 'cycle-math-symbol-style')
            check('style: outside math toasts', (not ok) and src(page) == before and 'math' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 2a. Audit Unused Labels
            # ------------------------------------------------------------------
            load_doc(page, DOC_ALLREF)
            ok = run_cmd(page, 'audit-unused-labels')
            check('audit: all referenced toast', 'All 2 labels are referenced.' in toast_text(page), toast_text(page))
            check('audit: no modal when all referenced', page.evaluate("() => !document.querySelector('.pop-unused-labels')"))

            load_doc(page, DOC_LABELS)
            run_cmd(page, 'audit-unused-labels', 350)
            rows = page.evaluate("() => [...document.querySelectorAll('.pop-unused-labels .chk-row')].map(r => r.dataset.key + '@' + r.querySelector('.chk-detail').textContent)")
            check('audit: modal lists unused labels with line numbers',
                  rows == ['res@line 8', 'orphan@line 9'], rows)
            check('audit: referenced labels not listed', not any(r.startswith(('intro@', 'main@', 'lem:other@')) for r in rows), rows)
            check('audit: commented label ignored', not any('commented' in r for r in rows), rows)
            check('audit: Remove All button present', page.evaluate("() => !!document.querySelector('.pop-unused-labels .ul-remove-all')"))

            origin = None
            put(page, 'Unused one.', 2)
            origin = caret(page)
            run_cmd(page, 'audit-unused-labels', 350)
            page.evaluate("() => document.querySelector('.pop-unused-labels .chk-row[data-key=\"res\"] .chk-jump').click()")
            settle(page, 400)
            c = caret(page)
            tgt = src(page).index('\\label{res}')
            srcpos = page.evaluate("() => { const g = window.rikuy; return document.body.classList.contains('src-on') && g.cm ? g.cm.getDoc().indexFromPos(g.cm.getDoc().getCursor()) : -1; }")
            check('audit: Jump lands on \\label{res}', (c and c['a'] == tgt) or srcpos == tgt, (c, srcpos, tgt))
            check('audit: modal closed after Jump', page.evaluate("() => !document.querySelector('.pop-unused-labels')"))
            close_src(page)
            key(page, 'Control+Alt+ArrowLeft', 300)
            c2 = caret(page)
            check('audit: Ctrl+Alt+Left returns from Jump', c2 and origin and abs(c2['a'] - origin['a']) <= 2, (origin, c2))

            before = src(page)
            run_cmd(page, 'audit-unused-labels', 350)
            page.evaluate("() => document.querySelector('.pop-unused-labels .ul-remove-all').click()")
            settle(page, 400)
            after = src(page)
            check('audit: Remove All deletes unused labels',
                  '\\label{res}' not in after and '\\label{orphan}' not in after and '\\label{plot}' in after, after)
            check('audit: Remove All keeps referenced labels and comments',
                  '\\label{intro}' in after and '\\label{main}' in after and '\\label{lem:other}' in after and '% \\label{commented}' in after, after)
            check('audit: remove toast', 'Removed 2 unused labels' in toast_text(page), toast_text(page))
            check('audit: Remove All single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 2b. Normalize Semantic Label Prefixes
            # ------------------------------------------------------------------
            load_doc(page, DOC_LABELS)
            before = src(page)
            put(page, 'Unused one.', 2)
            run_cmd(page, 'normalize-label-prefixes', 300)
            after = src(page)
            check('normalize: section label whose sec: key is taken stays (collision skipped)', '\\section{Intro}\\label{intro}' in after and 'See \\ref{intro} and' in after, after)
            check('normalize: equation label gets eq: at label and refs', '\\label{eq:main}' in after and '\\cref{eq:main, lem:other}' in after and '\\eqref{eq:main}' in after, after)
            check('normalize: table label gets tab:', '\\label{tab:res}' in after, after)
            check('normalize: orphan after section gets sec:', 'Unused one.\\label{sec:orphan}' in after, after)
            check('normalize: prefixed labels untouched', '\\label{lem:other}' in after and '\\cref{eq:main, lem:other}' in after, after)
            check('normalize: figure label gets fig: at label and ref', '\\label{fig:plot}' in after and '\\ref{fig:plot}' in after and after.count('\\label{sec:intro}') == 1, after)
            check('normalize: comment untouched', '% \\label{commented}' in after, after)
            check('normalize: toast reports count and skip', 'Normalized 4 label prefixes' in toast_text(page) and 'skipped' in toast_text(page), toast_text(page))
            check('normalize: single Undo', undo_once(page, before))
            run_cmd(page, 'normalize-label-prefixes', 300)
            key(page, 'Control+z', 260)
            ok = run_cmd(page, 'normalize-label-prefixes', 300)

            load_doc(page, DOC_ALLREF)
            before = src(page)
            ok = run_cmd(page, 'normalize-label-prefixes', 300)
            check('normalize: nothing to do leaves document unchanged', (not ok) and src(page) == before, toast_text(page))

            # ------------------------------------------------------------------
            # 2c. Jump to Label Definition
            # ------------------------------------------------------------------
            load_doc(page, DOC_LABELS)
            put(page, r'\ref{intro}', 7)
            origin = caret(page)
            run_cmd(page, 'jump-to-label-definition', 350)
            c = caret(page)
            tgt = src(page).index('\\label{intro}')
            check('jumpdef: \\ref{intro} jumps to \\label{intro}', c and c['a'] == tgt, (c, tgt))
            key(page, 'Control+Alt+ArrowLeft', 300)
            c2 = caret(page)
            check('jumpdef: Ctrl+Alt+Left returns', c2 and abs(c2['a'] - origin['a']) <= 2, (origin, c2))

            put(page, 'lem:other}', 3)
            run_cmd(page, 'jump-to-label-definition', 350)
            c = caret(page)
            tgt = src(page).index('\\label{lem:other}')
            check('jumpdef: second key of \\cref{main, lem:other}', c and c['a'] == tgt, (c, tgt))

            put(page, 'See \\ref{intro}', 1)
            ok = run_cmd(page, 'jump-to-label-definition', 300)
            check('jumpdef: toast when not on a reference', (not ok) and 'reference' in toast_text(page), toast_text(page))

            load_doc(page, {'main.tex': DOC_MULTI_MAIN, 'chapter.tex': DOC_MULTI_CHAP})
            put(page, r'\ref{chap}', 6)
            origin = caret(page)
            run_cmd(page, 'jump-to-label-definition', 500)
            where = page.evaluate("""() => { const g = window.rikuy; const on = document.body.classList.contains('src-on'); return { srcOn: on, f: on ? (g.srcFile || g.main) : (g.caretNow() || {}).f, p: on && g.cm ? g.cm.getDoc().indexFromPos(g.cm.getDoc().getCursor()) : (g.caretNow() || {}).a }; }""")
            check('jumpdef: label in another project file opens it', where['f'] == 'chapter.tex' and where['p'] == DOC_MULTI_CHAP.index('\\label{chap}'), where)
            close_src(page)
            put(page, r'\ref{nowhere}', 6)
            ok = run_cmd(page, 'jump-to-label-definition', 300)
            check('jumpdef: toast when label not found', (not ok) and 'No \\label{nowhere}' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 3a. Insert Reviewer Comment & Response Block
            # ------------------------------------------------------------------
            load_doc(page, DOC_REV)
            before = src(page)
            put(page, 'Alpha beta', 10)
            run_cmd(page, 'insert-reviewer-response-block', 300)
            after = src(page)
            check('reviewer: block inserted',
                  '\\paragraph{Reviewer Comment.} Reviewer comment' in after and '\\paragraph{Response.} Response' in after
                  and '\\begin{quote}\nQuoted text' in after and '\\end{quote}' in after, after)
            c = caret(page)
            ph = after.index('Reviewer comment%')
            check('reviewer: caret/selection on first placeholder', c and min(c['a'], c['b']) == ph, (c, ph))
            check('reviewer: single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 3b. Toggle Revision Highlight
            # ------------------------------------------------------------------
            load_doc(page, DOC_REV)
            before = src(page)
            select_range(page, 'beta')
            run_cmd(page, 'toggle-revision-highlight', 300)
            after = src(page)
            check('revision toggle: wraps selection in \\textcolor{blue}', 'Alpha \\textcolor{blue}{beta} gamma.' in after, after)
            check('revision toggle: adds \\usepackage{xcolor}', '\\usepackage{xcolor}' in after, after)
            check('revision toggle: wrap single Undo', undo_once(page, before))

            put(page, 'textbf{two}', 3)
            run_cmd(page, 'toggle-revision-highlight', 300)
            after = src(page)
            check('revision toggle: caret inside unwraps innermost? outer blue', 'Revised one \\textbf{two}' in after, after)

            load_doc(page, DOC_REV)
            put(page, 'keep}', 2)
            run_cmd(page, 'toggle-revision-highlight', 300)
            check('revision toggle: unwraps \\textcolor{red} too', 'Red keep here.' in src(page), src(page))

            load_doc(page, DOC_REV)
            before = src(page)
            put(page, 'Alpha beta', 2)
            ok = run_cmd(page, 'toggle-revision-highlight', 300)
            check('revision toggle: toast with no selection outside \\textcolor', (not ok) and src(page) == before and 'Select text' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 3c. Accept All Revision Highlights
            # ------------------------------------------------------------------
            load_doc(page, DOC_REV)
            before = src(page)
            put(page, 'Alpha beta', 2)
            run_cmd(page, 'accept-all-revision-highlights', 300)
            after = src(page)
            check('accept highlights: unwraps nested braces and nested highlights', 'Revised one \\textbf{two} three end.' in after, after)
            check('accept highlights: preamble, comments, verbatim kept',
                  '\\textcolor{blue}{preamble stays}' in after and '% \\textcolor{blue}{comment stays}' in after
                  and '\\textcolor{blue}{verbatim stays}' in after, after)
            check('accept highlights: red kept', '\\textcolor{red}{keep}' in after, after)
            check('accept highlights: count toast', 'Accepted 2 revision highlights' in toast_text(page), toast_text(page))
            check('accept highlights: single Undo', undo_once(page, before))
            ok = run_cmd(page, 'accept-all-revision-highlights', 300)
            key(page, 'Control+z', 200)

            check('zero console errors', len(console_errors) == 0, console_errors)
            check('zero page errors', len(page_errors) == 0, page_errors)
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nWave 29 summary: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        for f in failed:
            print('  FAILED:', f[0], f[2])
        sys.exit(1)


if __name__ == '__main__':
    main()
