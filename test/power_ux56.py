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


def toast_text(page):
    return page.evaluate("() => { const el = document.querySelector('#toast, .toast'); return el ? el.textContent.trim() : ''; }")


def undo_once(page, target, f='main.tex'):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+z', 350)
    return src(page, f) == target


def redo_once(page, target, f='main.tex'):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+y', 350)
    return src(page, f) == target


def pop_text(page, cls):
    return page.evaluate("(c) => { const el = document.querySelector('.' + c); return el ? el.textContent : ''; }", cls)


def pop_open(page, cls):
    return page.evaluate("(c) => !!document.querySelector('.' + c)", cls)


def jumps(page, cls):
    return page.evaluate("(c) => document.querySelectorAll('.' + c + ' .chk-jump').length", cls)


def selection_text(page):
    return page.evaluate("() => { const c = window.rikuy.caretNow && window.rikuy.caretNow(); if (!c) return ''; const s = window.rikuy.src(c.f); return s.slice(Math.min(c.a, c.b), Math.max(c.a, c.b)); }")


def close_pop(page):
    key(page, 'Escape', 200)


DOC_BASE = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
\section{Results}
Main empirical results go here.

\end{document}
"""

DOC_APPENDIX_BAD = r"""\documentclass{article}
\begin{document}
\section{Main}
See Table~\ref{tab:app1} and Figure~\ref{fig:missing}.
\appendix
\section{Appendix}
\label{sec:app-unused}
\begin{table}\label{tab:app1}\end{table}
\end{document}
"""

DOC_APPENDIX_CLEAN = r"""\documentclass{article}
\begin{document}
\section{Main}
See Table~\ref{tab:app1} and Section~\cref{sec:app1}.
\clearpage
\appendix
\setcounter{table}{0}
\renewcommand{\thetable}{A\arabic{table}}
\setcounter{figure}{0}
\renewcommand{\thefigure}{A\arabic{figure}}
\section{Online Appendix}\label{sec:app1}
\begin{table}\label{tab:app1}\end{table}
\end{document}
"""

DOC_PREAMBLE = r"""\documentclass{article}
\usepackage[T1]{fontenc}
\usepackage{cleveref}
\usepackage{xcolor}
\usepackage{hyperref}
\usepackage[margin=1in]{geometry}
\usepackage{amsmath}
\usepackage[utf8]{inputenc}
% Custom macro block
\newcommand{\E}{\mathbb{E}}
\DeclareMathOperator{\Var}{Var}
\def\R{\mathbb{R}}
\begin{document}
Hello world.
\end{document}
"""

DOC_PREAMBLE_BAD = r"""\documentclass{article}
\usepackage{cleveref}
\usepackage{hyperref}
\usepackage{graphicx}
\usepackage{booktabs}
\usepackage{graphicx}
\begin{document}
\begin{align}
  y &= \text{outcome}
\end{align}
\end{document}
"""

DOC_PREAMBLE_CLEAN = r"""\documentclass{article}
\usepackage{amsmath}
\usepackage{booktabs}
\usepackage{graphicx}
\usepackage{hyperref}
\usepackage{cleveref}
\begin{document}
\begin{align}
  y &= \text{ok}
\end{align}
\end{document}
"""

DOC_TITLE_EMPTY = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
\section{Intro}
Body text.
\end{document}
"""

DOC_TITLE_PARTIAL = r"""\documentclass{article}
\title{Existing Paper}
\begin{document}
\maketitle
\section{Intro}
Body text.
\end{document}
"""

DOC_COMMENTS = r"""% !TeX program = pdflatex
% !BIB program = bibtex
\documentclass{article}
\begin{document}
% This whole comment line should go
% Another comment line
We estimate a 5\% effect on wages. % inline comment here

% Comment between blank lines

Final line with 10\% tax rate.
\end{document}
"""

LONG_ABSTRACT = ' '.join(['word'] * 160)
DOC_SUBMIT_BAD = (
    "\\documentclass[draft]{article}\n"
    "\\begin{document}\n"
    "\\begin{abstract}\n"
    + LONG_ABSTRACT + "\n"
    "\\end{abstract}\n"
    "% TODO: polish intro\n"
    "See \\cite{?} and \\ref{}.\n"
    "\\begin{itemize}\n"
    "\\item Unclosed itemize\n"
    "\\end{document}\n"
)

DOC_SUBMIT_CLEAN = r"""\documentclass{article}
\begin{document}
\begin{abstract}
This paper studies a clean natural experiment and finds robust results across specifications.
\end{abstract}
\section{Intro}
See \cite{smith2020} and Section~\ref{sec:intro}.
\label{sec:intro}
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
            load_doc(page, DOC_BASE)

            # 0. Tell Me (Alt+Q) discoverability & zero new global shortcuts for all 9 Wave 56 commands
            queries = [
                ('Insert Online Appendix Divider', 'Insert Online Appendix Divider'),
                ('Insert Robustness Checks Skeleton', 'Insert Robustness Checks Skeleton'),
                ('Audit Appendix Numbering & References', 'Audit Appendix Numbering & References'),
                ('Insert Common Econ & Math Macros', 'Insert Common Econ & Math Macros'),
                ('Sort \\usepackage Declarations', 'Sort \\usepackage Declarations'),
                ('Audit Preamble Packages & Load Order', 'Audit Preamble Packages & Load Order'),
                ('Insert Abstract & Title Block Scaffold', 'Insert Abstract & Title Block Scaffold'),
                ('Strip LaTeX Comments to Clean Copy', 'Strip LaTeX Comments to Clean Copy'),
                ('Audit Submission Readiness Checklist', 'Audit Submission Readiness Checklist'),
            ]
            found_all, zero_keys, tm_details = True, True, []
            for q, expected in queries:
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 220)
                hit = page.evaluate("""(expected) => {
                    const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                    const row = rows.find(r => r.textContent.includes(expected));
                    if (!row) return { found: false, keyBadge: '' };
                    const k = row.querySelector('.tm-key, kbd, .key');
                    return { found: true, keyBadge: k ? k.textContent.trim() : '' };
                }""", expected)
                found_all = found_all and hit['found']
                zero_keys = zero_keys and not hit['keyBadge']
                tm_details.append((q, hit))
                key(page, 'Escape', 120)
            check('tell-me-alt-q-discovers-all-9-wave56-commands', found_all, str(tm_details))
            check('zero-new-global-keyboard-shortcuts-on-all-9', zero_keys, str(tm_details))

            # 1. insert-online-appendix-divider (fresh + duplicate \appendix avoidance + single Undo)
            before = src(page)
            put(page, 'Main empirical results go here.', len('Main empirical results go here.'))
            check('cmd-online-appendix-divider-runs', run_cmd(page, 'insert-online-appendix-divider'))
            after = src(page)
            check('online-appendix-has-clearpage-appendix-counters',
                  '\\clearpage' in after and '\\appendix' in after
                  and '\\setcounter{table}{0}' in after and '\\renewcommand{\\thetable}{A\\arabic{table}}' in after
                  and '\\setcounter{figure}{0}' in after and '\\renewcommand{\\thefigure}{A\\arabic{figure}}' in after
                  and '\\section{Online Appendix}' in after)
            check('online-appendix-selects-title', selection_text(page) == 'Online Appendix', selection_text(page))
            check('online-appendix-single-undo', undo_once(page, before))
            check('online-appendix-redo', redo_once(page, after))

            # Run a second time below \appendix -> must NOT insert duplicate \appendix
            before2 = src(page)
            put(page, '\\section{Online Appendix}', len('\\section{Online Appendix}'))
            run_cmd(page, 'insert-online-appendix-divider')
            after2 = src(page)
            check('online-appendix-avoids-duplicate-appendix', after2.count('\\appendix') == 1, after2.count('\\appendix'))
            check('online-appendix-second-single-undo', undo_once(page, before2))

            # 2. insert-robustness-checks-skeleton
            load_doc(page, DOC_BASE)
            before = src(page)
            put(page, 'Main empirical results go here.', len('Main empirical results go here.'))
            check('cmd-robustness-skeleton-runs', run_cmd(page, 'insert-robustness-checks-skeleton'))
            after = src(page)
            check('robustness-has-all-subsubsections-and-todos',
                  '\\subsection{Robustness Checks}' in after
                  and '\\subsubsection{Alternative Specifications}' in after
                  and '\\subsubsection{Subsample Stability}' in after
                  and '\\subsubsection{Placebo Tests}' in after
                  and '% TODO:' in after)
            check('robustness-single-undo', undo_once(page, before))

            # 3. audit-appendix-numbering-and-refs
            load_doc(page, DOC_APPENDIX_BAD)
            check('cmd-audit-appendix-runs-bad', run_cmd(page, 'audit-appendix-numbering-and-refs'))
            check('audit-appendix-pop-open', pop_open(page, 'pop-appendix56-audit'))
            txt = pop_text(page, 'pop-appendix56-audit')
            check('audit-appendix-flags-missing-resets-unreferenced-broken',
                  '\\setcounter{table}{0}' in txt
                  and 'sec:app-unused' in txt
                  and 'fig:missing' in txt, txt[:220])
            check('audit-appendix-has-jump-buttons', jumps(page, 'pop-appendix56-audit') >= 4)
            close_pop(page)

            load_doc(page, DOC_APPENDIX_CLEAN)
            run_cmd(page, 'audit-appendix-numbering-and-refs')
            txt_clean = pop_text(page, 'pop-appendix56-audit')
            check('audit-appendix-passes-clean-doc', 'PASS' in txt_clean and '0 broken refs' in txt_clean, txt_clean[:180])
            close_pop(page)

            # 4. insert-common-econ-math-macros
            load_doc(page, DOC_PREAMBLE)
            before = src(page)
            check('cmd-insert-econ-macros-runs', run_cmd(page, 'insert-common-econ-math-macros'))
            after = src(page)
            # Should add 5 (Cov, N, ind, argmin, argmax) and skip 3 (E, Var, R)
            check('econ-macros-skips-existing-and-adds-missing',
                  after.count('\\newcommand{\\E}') == 1
                  and after.count('\\DeclareMathOperator{\\Var}') == 1
                  and '\\DeclareMathOperator{\\Cov}{Cov}' in after
                  and '\\newcommand{\\N}{\\mathbb{N}}' in after
                  and '\\newcommand{\\ind}{\\mathbb{1}}' in after
                  and '\\DeclareMathOperator*{\\argmin}' in after
                  and '\\DeclareMathOperator*{\\argmax}' in after)
            check('econ-macros-before-begin-document', after.index('\\DeclareMathOperator*{\\argmax}') < after.index('\\begin{document}'))
            check('econ-macros-toast-counts', 'Added 5' in toast_text(page) and 'skipped 3' in toast_text(page), toast_text(page))
            check('econ-macros-single-undo', undo_once(page, before))

            # Re-run when all 8 already exist
            run_cmd(page, 'insert-common-econ-math-macros')
            after_all = src(page)
            run_cmd(page, 'insert-common-econ-math-macros')
            check('econ-macros-idempotent-when-all-defined', src(page) == after_all and 'already defined' in toast_text(page), toast_text(page))

            # 5. sort-usepackage-declarations
            load_doc(page, DOC_PREAMBLE)
            before = src(page)
            check('cmd-sort-usepackage-runs', run_cmd(page, 'sort-usepackage-declarations'))
            after = src(page)
            pkg_lines = [ln.strip() for ln in after.splitlines() if ln.strip().startswith('\\usepackage')]
            expected_order = [
                '\\usepackage{amsmath}',
                '\\usepackage[T1]{fontenc}',
                '\\usepackage[margin=1in]{geometry}',
                '\\usepackage[utf8]{inputenc}',
                '\\usepackage{xcolor}',
                '\\usepackage{hyperref}',
                '\\usepackage{cleveref}',
            ]
            check('sort-usepackage-alphabetical-hyperref-cleveref-pinned', pkg_lines == expected_order, str(pkg_lines))
            check('sort-usepackage-keeps-comment-intact', '% Custom macro block' in after)
            check('sort-usepackage-single-undo', undo_once(page, before))

            # 6. audit-preamble-packages-and-order
            load_doc(page, DOC_PREAMBLE_BAD)
            check('cmd-audit-preamble-runs-bad', run_cmd(page, 'audit-preamble-packages-and-order'))
            check('audit-preamble-pop-open', pop_open(page, 'pop-preamble56-audit'))
            ptxt = pop_text(page, 'pop-preamble56-audit')
            check('audit-preamble-flags-dup-order-and-amsmath',
                  'Duplicate' in ptxt and 'graphicx' in ptxt
                  and 'cleveref loaded before hyperref' in ptxt
                  and 'booktabs loaded after hyperref' in ptxt
                  and 'amsmath/mathtools' in ptxt, ptxt[:260])
            close_pop(page)

            load_doc(page, DOC_PREAMBLE_CLEAN)
            run_cmd(page, 'audit-preamble-packages-and-order')
            ptxt_clean = pop_text(page, 'pop-preamble56-audit')
            check('audit-preamble-passes-clean', 'PASS' in ptxt_clean and '0 duplicates' in ptxt_clean, ptxt_clean[:180])
            close_pop(page)

            # 7. insert-abstract-and-title-block
            load_doc(page, DOC_TITLE_EMPTY)
            before = src(page)
            put(page, '\\usepackage{amsmath}', 5)  # caret in preamble!
            check('cmd-insert-abstract-title-runs', run_cmd(page, 'insert-abstract-and-title-block'))
            after = src(page)
            check('abstract-title-inserted-after-begin-document',
                  after.index('\\begin{document}') < after.index('\\title{Manuscript Title}')
                  and '\\author{Author Name}' in after
                  and '\\date{\\today}' in after
                  and '\\maketitle' in after
                  and '\\begin{abstract}' in after)
            check('abstract-title-single-undo', undo_once(page, before))

            # Graceful skip when \title and \maketitle already exist
            load_doc(page, DOC_TITLE_PARTIAL)
            before_p = src(page)
            put(page, '\\maketitle', len('\\maketitle'))
            run_cmd(page, 'insert-abstract-and-title-block')
            after_p = src(page)
            check('abstract-title-skips-existing-title-maketitle',
                  after_p.count('\\title{') == 1 and after_p.count('\\maketitle') == 1
                  and '\\begin{abstract}' in after_p)
            check('abstract-title-partial-single-undo', undo_once(page, before_p))

            # 8. strip-latex-comments-to-clean-copy
            load_doc(page, DOC_COMMENTS)
            before = src(page)
            put(page, 'We estimate', 0)  # no selection -> whole document
            check('cmd-strip-comments-runs', run_cmd(page, 'strip-latex-comments-to-clean-copy'))
            after = src(page)
            check('strip-comments-preserves-magic-and-escaped-percent',
                  '% !TeX program = pdflatex' in after
                  and '% !BIB program = bibtex' in after
                  and '5\\% effect on wages.' in after
                  and '10\\% tax rate.' in after
                  and 'This whole comment line' not in after
                  and 'inline comment here' not in after
                  and '\n\n\n' not in after, repr(after))
            check('strip-comments-single-undo', undo_once(page, before))

            # Selection-only strip
            load_doc(page, DOC_COMMENTS)
            before_s = src(page)
            select_range(page, 'We estimate a 5\\% effect on wages. % inline comment here')
            run_cmd(page, 'strip-latex-comments-to-clean-copy')
            after_s = src(page)
            check('strip-comments-selection-only',
                  'inline comment here' not in after_s
                  and 'This whole comment line should go' in after_s
                  and '5\\% effect on wages.' in after_s)
            check('strip-comments-selection-single-undo', undo_once(page, before_s))

            # 9. audit-submission-readiness-checklist
            load_doc(page, DOC_SUBMIT_BAD)
            check('cmd-audit-submission-runs-bad', run_cmd(page, 'audit-submission-readiness-checklist'))
            check('audit-submission-pop-open', pop_open(page, 'pop-submit56-audit'))
            stxt = pop_text(page, 'pop-submit56-audit')
            check('audit-submission-flags-all-5-issues',
                  'TODO/FIXME/XXX' in stxt
                  and 'Empty/placeholder' in stxt
                  and 'Environment balance mismatch' in stxt
                  and '160 words (> 150)' in stxt
                  and '[draft] option active' in stxt, stxt[:300])
            close_pop(page)

            load_doc(page, DOC_SUBMIT_CLEAN)
            run_cmd(page, 'audit-submission-readiness-checklist')
            stxt_clean = pop_text(page, 'pop-submit56-audit')
            check('audit-submission-passes-5-of-5',
                  '5/5 passed' in stxt_clean and '0 warnings' in stxt_clean, stxt_clean[:200])
            close_pop(page)

            check('zero-console-and-page-errors', not console_errors and not page_errors, str(console_errors + page_errors))
        finally:
            browser.close()


    failed = [r for r in results if not r[1]]
    print(f'\nSUMMARY: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        for name, _, detail in failed:
            print('FAILED:', name, detail)
        sys.exit(1)


if __name__ == '__main__':
    main()
