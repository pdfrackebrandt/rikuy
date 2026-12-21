r"""Power-user UI/UX wave 20 E2E tests (Tell Me / Command Registry only):
1. Multi-file \input / \include tools:
   - Open Included File at Caret (\input, omitted .tex, ./, \include, \subfile, \bibliography, \addbibresource;
     toast when not on a reference or the file is missing; jump history so Ctrl+Alt+Left returns)
   - Extract Selection to Included File (prompt default sections/section-N.tex or slug of the heading,
     new file + \input link in one Undo step, refuses overwriting an existing file, Esc restores the selection)
   - Inline Included File at Caret (verbatim, subfile wrapper stripped, one Undo step)
2. Cycle Citation Command at Caret (\cite -> \citet -> \citep -> \citeauthor -> \citeyear -> \cite,
   keeping [pre][post] and keys, one Undo step), Convert Document References to cleveref (\Cref at sentence
   start, comments/verbatim skipped, \usepackage{cleveref} right after hyperref) and back, one Undo step each.
3. Align & Columns & Re-indent Enclosing Environment; Strip LaTeX Comments (Submission Prep) keeping \%,
   verbatim/lstlisting and % inside \url/\href; selection scope; one Undo step.
4. Tell Me (Alt+Q) finds every command; zero console/page errors.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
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
    return page.evaluate("(f) => window.rikuy.files.has(f) ? window.rikuy.src(f) : null", f)


def files(page):
    return page.evaluate("() => [...window.rikuy.files.keys()].sort()")


def toast(page):
    return page.evaluate("() => { const t = document.querySelector('#toast, .toast'); return t ? t.textContent : ''; }")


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


def select_range(page, needle, f='main.tex', start_at=None):
    page.evaluate("""([f, needle, startAt]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const i = startAt != null ? s.indexOf(startAt) : s.indexOf(needle);
        if (i < 0) throw new Error('needle not found');
        const j = s.indexOf(needle, i) + needle.length;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, selA: i, selB: j }, true);
    }""", [f, needle, start_at])
    settle(page, 160)


def caret(page):
    return page.evaluate("() => { const g = window.rikuy; const c = g.caretNow(); if (c && !c.ghost && c.f != null) return { f: c.f, p: c.a }; if (document.body.classList.contains('src-on') && g.cm) return { f: g.srcFile || g.main, p: g.cm.getDoc().indexFromPos(g.cm.getDoc().getCursor()) }; return null; }")


def run_cmd(page, cmd_id, wait_ms=240):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


MAIN = r"""\documentclass{article}
\usepackage{amsmath,booktabs}
\usepackage[hidelinks]{hyperref}
\title{Wave 20}
\begin{document}
\maketitle

\input{sections/intro}
\include{./methods}
\input{missing-file}
\subfile{appendix}

\bibliography{refs}

\section{Citations}
As shown by \cite[see][p.~3]{smith2020}, later work \citep{jones2019} agrees.

\section{References}
Figure~\ref{fig:plot} shows the trend. See Table~\ref{tab:res} and Eq.~\eqref{eq:main}.
% Figure~\ref{fig:comment}
\begin{verbatim}
Section~\ref{sec:verb}
\end{verbatim}

Section~\ref{sec:intro} states Theorem~\ref{thm:one}.

\section{Tables}
\begin{tabular}{llr}
\toprule
Model & Estimate & Share \\
\midrule
Gamma & \textbf{10.3} & 45.2\% \\
Alpha & $-2.1$ & 12\% \\
\bottomrule
\end{tabular}

\begin{align}
x &= a + b \\
  y + z &= c
\end{align}

\section{Comments}
Text with 50\% kept. % trailing comment
  % comment-only line
See \url{http://example.org/a%20b} and \href{https://x.org/#f%20}{link}. % after url
\begin{lstlisting}
% kept in listing
\end{lstlisting}
Final line.

\end{document}
"""

INTRO = "\\section{Introduction}\nIntro text from the intro file.\n"
METHODS = "\\section{Methods}\nMethods text.\n"
APPENDIX = "\\documentclass[main.tex]{subfiles}\n\\begin{document}\n\\section{Appendix}\nAppendix body text.\n\\end{document}\n"
REFS = "@article{smith2020, title={A}}\n@article{jones2019, title={B}}\n"

PROJECT = {
    'main.tex': MAIN,
    'sections/intro.tex': INTRO,
    'methods.tex': METHODS,
    'appendix.tex': APPENDIX,
    'refs.bib': REFS,
}


def load_project(page):
    load_doc(page, dict(PROJECT))
    settle(page, 400)


def main():
    with sync_playwright() as p:
        browser, page, errs = open_page(p)
        try:
            # =====================================================================
            # 1a. OPEN INCLUDED FILE AT CARET
            # =====================================================================
            load_project(page)
            put(page, r'\input{sections/intro}', 8)
            run_cmd(page, 'open-included-file', 400)
            c = caret(page)
            check('open: \\input{sections/intro} opens sections/intro.tex', c and c['f'] == 'sections/intro.tex', c)
            key(page, 'Control+Alt+ArrowLeft', 400)
            c = caret(page)
            check('open: Ctrl+Alt+Left returns to main.tex at the \\input', c and c['f'] == 'main.tex' and abs(c['p'] - (MAIN.index(r'\input{sections/intro}') + 8)) <= 3, c)

            put(page, r'\include{./methods}', 4)
            run_cmd(page, 'open-included-file', 400)
            c = caret(page)
            check('open: \\include{./methods} opens methods.tex (./ and omitted .tex)', c and c['f'] == 'methods.tex', c)
            key(page, 'Control+Alt+ArrowLeft', 400)
            c = caret(page)
            check('open: Ctrl+Alt+Left returns from methods.tex', c and c['f'] == 'main.tex', c)

            put(page, r'\subfile{appendix}', 3)
            run_cmd(page, 'open-included-file', 500)
            c = caret(page)
            opened_appendix = c and c['f'] == 'appendix.tex'
            if not opened_appendix:
                opened_appendix = page.evaluate("() => document.body.classList.contains('src-on') && (window.rikuy.srcFile === 'appendix.tex')")
            check('open: \\subfile{appendix} opens appendix.tex', opened_appendix, c)

            load_project(page)
            put(page, r'\bibliography{refs}', 5)
            run_cmd(page, 'open-included-file', 600)
            bib_open = page.evaluate("() => document.body.classList.contains('src-on') && window.rikuy.srcFile === 'refs.bib'")
            c = caret(page)
            check('open: \\bibliography{refs} opens refs.bib', bib_open or (c and c['f'] == 'refs.bib'), (bib_open, c))
            key(page, 'Control+Alt+ArrowLeft', 400)

            load_project(page)
            put(page, r'\input{missing-file}', 4)
            run_cmd(page, 'open-included-file', 300)
            t = toast(page)
            c = caret(page)
            check('open: missing target shows a toast and stays put', 'not a file in this project' in t and c and c['f'] == 'main.tex', (t, c))

            put(page, 'As shown by', 3)
            run_cmd(page, 'open-included-file', 300)
            t = toast(page)
            check('open: caret not on a reference shows a toast', 'not on' in t, t)

            # =====================================================================
            # 1b. EXTRACT SELECTION TO INCLUDED FILE
            # =====================================================================
            load_project(page)
            orig = src(page)
            select_range(page, 'later work \\citep{jones2019} agrees.', start_at='As shown by')
            run_cmd(page, 'extract-selection-to-file', 300)
            check('extract: prompt opens', page.locator('.pop-extract').is_visible())
            dv = page.locator('#pop-extract-inp').input_value()
            check('extract: default path sections/section-1.tex', dv == 'sections/section-1.tex', dv)
            key(page, 'Escape', 250)
            sel = page.evaluate("() => { const c = window.rikuy.caretNow(); return c ? [c.f, c.a, c.b, c.collapsed] : null; }")
            focused = page.evaluate("() => document.activeElement === window.rikuy.root")
            check('extract: Esc closes prompt, keeps document and selection', page.locator('.pop-extract').count() == 0 and src(page) == orig and sel and sel[3] is False, sel)
            check('extract: Esc gives the focus back to the document', focused)

            select_range(page, 'later work \\citep{jones2019} agrees.', start_at='As shown by')
            run_cmd(page, 'extract-selection-to-file', 300)
            key(page, 'Enter', 350)
            m1 = src(page)
            check('extract: selection replaced by \\input{sections/section-1}', '\\input{sections/section-1}' in m1 and 'As shown by' not in m1, m1[m1.find('Citations'):m1.find('Citations') + 80])
            f1 = src(page, 'sections/section-1.tex')
            check('extract: new file holds the selected text', f1 is not None and 'As shown by \\cite[see][p.~3]{smith2020}, later work \\citep{jones2019} agrees.' in f1, f1)
            check('extract: toast confirms', 'Created sections/section-1.tex' in toast(page), toast(page))
            key(page, 'Control+z', 350)
            check('extract: one Undo restores main.tex and removes the new file', src(page) == orig and src(page, 'sections/section-1.tex') is None, files(page))

            # heading slug default, and refusal to overwrite
            select_range(page, 'Section~\\ref{sec:intro} states Theorem~\\ref{thm:one}.', start_at='\\section{References}')
            run_cmd(page, 'extract-selection-to-file', 300)
            dv = page.locator('#pop-extract-inp').input_value()
            check('extract: default path slugified from the selected heading', dv == 'sections/references.tex', dv)
            page.locator('#pop-extract-inp').fill('methods.tex')
            settle(page, 120)
            key(page, 'Enter', 300)
            st = page.locator('.pop-extract .ren-status').inner_text() if page.locator('.pop-extract').count() else ''
            check('extract: refuses to overwrite an existing file with an error', 'already exists' in st and src(page) == orig and src(page, 'methods.tex') == METHODS, st)
            page.locator('#pop-extract-inp').fill('sections/references')
            settle(page, 120)
            key(page, 'Enter', 350)
            check('extract: custom path (extension added) creates file and links it', src(page, 'sections/references.tex') is not None and '\\input{sections/references}' in src(page) and 'References}' in (src(page, 'sections/references.tex') or '') and 'Theorem~\\ref{thm:one}.' in (src(page, 'sections/references.tex') or ''), src(page, 'sections/references.tex'))
            key(page, 'Control+z', 350)
            check('extract: one Undo reverts custom-path extract', src(page) == orig and src(page, 'sections/references.tex') is None, files(page))

            # =====================================================================
            # 1c. INLINE INCLUDED FILE
            # =====================================================================
            put(page, r'\input{sections/intro}', 5)
            run_cmd(page, 'inline-included-file', 350)
            m2 = src(page)
            check('inline: \\input replaced by the file contents verbatim', '\\input{sections/intro}' not in m2 and '\\section{Introduction}\nIntro text from the intro file.' in m2, m2[:400])
            key(page, 'Control+z', 350)
            check('inline: one Undo restores the \\input', src(page) == orig)

            put(page, r'\subfile{appendix}', 5)
            run_cmd(page, 'inline-included-file', 350)
            m3 = src(page)
            check('inline: subfile inlined without \\documentclass / document wrapper', '\\subfile{appendix}' not in m3 and 'Appendix body text.' in m3 and 'subfiles' not in m3 and m3.count('\\begin{document}') == 1 and m3.count('\\end{document}') == 1, m3[m3.find('missing-file'):m3.find('missing-file') + 200])
            key(page, 'Control+z', 350)
            check('inline: one Undo restores the \\subfile', src(page) == orig)

            put(page, 'As shown by', 2)
            run_cmd(page, 'inline-included-file', 300)
            check('inline: toast when not on an \\input', 'not on' in toast(page) and src(page) == orig, toast(page))

            # =====================================================================
            # 2a. CYCLE CITATION COMMAND
            # =====================================================================
            put(page, r'\cite[see]', 3)
            seq = []
            for _ in range(5):
                run_cmd(page, 'cycle-citation-command', 250)
                s = src(page)
                i = s.index('[see][p.~3]{smith2020}')
                j = s.rfind('\\', 0, i)
                seq.append(s[j:i])
            check('cite: cycles \\cite -> \\citet -> \\citep -> \\citeauthor -> \\citeyear -> \\cite', seq == ['\\citet', '\\citep', '\\citeauthor', '\\citeyear', '\\cite'], seq)
            check('cite: optional [pre][post] and keys preserved', '\\cite[see][p.~3]{smith2020}' in src(page) and '\\citep{jones2019}' in src(page))
            check('cite: toast names the new command', '\\cite' in toast(page), toast(page))
            run_cmd(page, 'cycle-citation-command', 250)
            key(page, 'Control+z', 300)
            check('cite: one Undo reverts one cycle step', '\\cite[see][p.~3]{smith2020}' in src(page) and src(page) == orig)

            put(page, 'smith2020}', 3)
            run_cmd(page, 'cycle-citation-command', 250)
            check('cite: caret inside the keys cycles the enclosing citation', '\\citet[see][p.~3]{smith2020}' in src(page))
            key(page, 'Control+z', 300)

            # =====================================================================
            # 2b. CLEVEREF CONVERSIONS
            # =====================================================================
            run_cmd(page, 'convert-refs-to-cleveref', 350)
            s4 = src(page)
            check('cleveref: named refs converted to \\cref', '\\Cref{fig:plot} shows' in s4 and 'See \\cref{tab:res} and \\cref{eq:main}.' in s4, s4[s4.find('References}'):s4.find('References}') + 300])
            check('cleveref: \\Cref at paragraph start', '\n\n\\Cref{sec:intro} states \\cref{thm:one}.' in s4, s4[s4.find('verbatim}'):s4.find('verbatim}') + 120])
            check('cleveref: comments and verbatim untouched', '% Figure~\\ref{fig:comment}' in s4 and 'Section~\\ref{sec:verb}' in s4)
            ih, ic, ib = s4.find('\\usepackage[hidelinks]{hyperref}'), s4.find('\\usepackage{cleveref}'), s4.find('\\usepackage{amsmath,booktabs}')
            check('cleveref: \\usepackage{cleveref} inserted right after hyperref', ic > ih and s4[ih:ic].strip() == '\\usepackage[hidelinks]{hyperref}' and ic < s4.find('\\begin{document}'), (ib, ih, ic))
            check('cleveref: count toast', 'Converted 5 references to \\cref' in toast(page), toast(page))
            key(page, 'Control+z', 350)
            check('cleveref: one Undo reverts conversions and the package line', src(page) == orig)

            run_cmd(page, 'convert-refs-to-cleveref', 350)
            s5 = src(page)
            run_cmd(page, 'convert-cleveref-to-refs', 350)
            s6 = src(page)
            check('cleveref: back to Figure~\\ref / Table~\\ref / Equation~\\eqref / Section~\\ref / Theorem~\\ref', 'Figure~\\ref{fig:plot} shows' in s6 and 'See Table~\\ref{tab:res} and Equation~\\eqref{eq:main}.' in s6 and 'Section~\\ref{sec:intro} states Theorem~\\ref{thm:one}.' in s6 and '\\cref' not in s6.lower().replace('\\usepackage{cleveref}', ''), s6[s6.find('References}'):s6.find('References}') + 300])
            key(page, 'Control+z', 350)
            check('cleveref: one Undo reverts cleveref -> refs', src(page) == s5)
            key(page, 'Control+z', 350)
            check('cleveref: round trip undone back to original', src(page) == orig)

            # =====================================================================
            # 3a. ALIGN & COLUMNS
            # =====================================================================
            put(page, 'Gamma', 2)
            run_cmd(page, 'format-align-latex-env', 350)
            s7 = src(page)
            want_tab = '\\begin{tabular}{llr}\n  \\toprule\n  Model & Estimate & Share \\\\\n  \\midrule\n  Gamma & \\textbf{10.3} & 45.2\\% \\\\\n  Alpha & $-2.1$        & 12\\% \\\\\n  \\bottomrule\n\\end{tabular}'
            check('align: tabular & columns aligned and rows indented by 2', want_tab in s7, s7[s7.find('\\begin{tabular}'):s7.find('\\end{tabular}') + 14])
            key(page, 'Control+z', 350)
            check('align: one Undo reverts tabular alignment', src(page) == orig)

            put(page, 'y + z', 2)
            run_cmd(page, 'format-align-latex-env', 350)
            s8 = src(page)
            want_al = '\\begin{align}\n  x     & = a + b \\\\\n  y + z & = c\n\\end{align}'
            check('align: align environment & columns aligned', want_al in s8, s8[s8.find('\\begin{align}'):s8.find('\\end{align}') + 12])
            key(page, 'Control+z', 350)
            check('align: one Undo reverts align alignment', src(page) == orig)

            put(page, 'Final line.', 2)
            run_cmd(page, 'format-align-latex-env', 300)
            check('align: toast outside any alignable environment', 'No tabular' in toast(page) and src(page) == orig, toast(page))

            # =====================================================================
            # 3b. STRIP COMMENTS
            # =====================================================================
            run_cmd(page, 'strip-latex-comments', 350)
            s9 = src(page)
            check('strip: trailing and comment-only lines removed', '% trailing comment' not in s9 and '% comment-only line' not in s9 and '% after url' not in s9 and 'Text with 50\\% kept.\nSee' in s9, s9[s9.find('Comments}'):])
            check('strip: \\% kept', '50\\% kept.' in s9 and '45.2\\%' in s9)
            check('strip: % inside \\url and \\href kept', '\\url{http://example.org/a%20b}' in s9 and '\\href{https://x.org/#f%20}{link}.' in s9)
            check('strip: verbatim and lstlisting kept', 'Section~\\ref{sec:verb}' in s9 and '% kept in listing' in s9)
            check('strip: count toast', 'Stripped 4 comments' in toast(page), toast(page))
            key(page, 'Control+z', 350)
            check('strip: one Undo restores all comments', src(page) == orig)

            page.evaluate(r"""() => {
                const g = window.rikuy;
                const s = g.src('main.tex');
                const i = s.indexOf('See \\url');
                g.root.focus({ preventScroll: true });
                g.restoreCaret({ f: 'main.tex', selA: i, selB: s.indexOf('Final line.') }, true);
            }""")
            settle(page, 160)
            run_cmd(page, 'strip-latex-comments', 350)
            s10 = src(page)
            check('strip: selection scope strips only comments inside the selection', '% after url' not in s10 and '% trailing comment' in s10 and '% Figure~\\ref{fig:comment}' in s10 and '% comment-only line' in s10 and '\\url{http://example.org/a%20b}' in s10, s10[s10.find('Comments}'):])
            key(page, 'Control+z', 350)
            check('strip: one Undo reverts selection strip', src(page) == orig)

            # =====================================================================
            # 4. TELL ME + ERRORS
            # =====================================================================
            for label in (
                'Open Included File at Caret',
                'Extract Selection to Included File',
                'Inline Included File at Caret',
                'Cycle Citation Command at Caret',
                'Convert Document References to cleveref',
                'Convert cleveref to Standard',
                'Align & Columns & Re-indent Enclosing Environment',
                'Strip LaTeX Comments',
            ):
                key(page, 'Alt+q', 220)
                page.keyboard.type(label)
                settle(page, 220)
                found = page.evaluate("(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl)) || document.body.textContent.includes(lbl)", label)
                check('tellme: finds ' + label, found)
                key(page, 'Escape', 180)

            check('errors: zero console or page errors', len(errs) == 0, str(errs[:3]))
        finally:
            browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    failed = sum(1 for _, ok, _ in results if not ok)
    print(f'\nSUMMARY: {passed} passed, {failed} failed (total {len(results)})')
    sys.exit(0 if failed == 0 else 1)


if __name__ == '__main__':
    main()
