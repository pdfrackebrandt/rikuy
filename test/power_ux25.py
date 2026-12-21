#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 25:
  1. Reference & Citation Tie-Up:
     - Normalize ~ Before References & Citations (Document)
     - Normalize Equation References to \eqref (Document) + auto amsmath
     - Jump to Next Undefined Reference or Citation (with caret jump history)
  2. Manuscript Submission Modes & Layout:
     - Toggle Blind / Anonymized Submission Mode (multi-line balanced braces, byte-for-byte round-trip)
     - Toggle \documentclass draft Option (with and without existing options)
     - Insert Side-by-Side minipage Layout (at caret and wrapping selection)
     - Convert Enclosing Figure to Side-by-Side subfigures (2 graphics, 1 graphic, auto subcaption)
  3. Preamble Hygiene:
     - Remove Unused Custom Macros in Preamble (single/multi-line, keeps transitively used macros)
     - Copy Preamble to Clipboard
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
    return page.evaluate("(f) => window.rikuy.files.has(f) ? window.rikuy.src(f) : null", f)


def toast(page):
    return page.evaluate("() => { const t = document.querySelector('#toast, .toast'); return t ? t.textContent : ''; }")


def caret_pos(page):
    return page.evaluate("() => { const c = window.rikuy.caretNow(); return c ? c.a : -1; }")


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


def run_cmd(page, cmd_id, wait_ms=240):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


def install_clipboard_spy(page):
    page.evaluate("""() => {
        window.__w25Clip = '';
        if (!navigator.clipboard) {
            Object.defineProperty(navigator, 'clipboard', { value: {}, configurable: true });
        }
        navigator.clipboard.writeText = (t) => {
            window.__w25Clip = String(t);
            return Promise.resolve();
        };
    }""")


DOC_REF_TIES = r"""\documentclass{article}
% Preamble Table \ref{tab:pre} and word \cite{pre2020} must stay untouched
\newcommand{\mypre}{Table \ref{tab:pre} \cite{pre2020}}
\begin{document}
See Table \ref{tab:1} and Figure  \ref{fig:1} and Fig. \cref{fig:2}.
Also Theorem \eqref{thm:1} and Section~\ref{sec:already} (already tied).
Our results \cite{smith2020} and prior work \citep{jones2021} and \citet{lee2022} agree.
Already tied~\cite{smith2020} stays unchanged.
% Comment Table \ref{tab:c} and results \cite{c2020} stay untouched.
\begin{verbatim}
Table \ref{tab:verb} and results \cite{verb2020}
\end{verbatim}
\begin{lstlisting}
Figure \ref{fig:lst} and data \citep{lst2020}
\end{lstlisting}
\end{document}
"""

DOC_EQREF = r"""\documentclass{article}
\begin{document}
By (\ref{eq:euler}), Eq.~\ref{eq:gauss}, Eq. \ref{eq:laplace}, Equation \ref{eq:wave},
and bare \ref{eq:maxwell} plus \ref{eqn:dirac}.
Keep Figure~\ref{fig:1} and existing \eqref{eq:euler} unchanged.
% Comment (\ref{eq:comment}) and \ref{eq:comment2}
\begin{verbatim}
(\ref{eq:verb}) and Eq.~\ref{eq:verb2}
\end{verbatim}
\end{document}
"""

DOC_JUMP_UNDEF = r"""\documentclass{article}
\begin{document}
\section{Intro}\label{sec:intro}
Start here. Valid ref~\ref{sec:intro} and valid cite~\cite{smith2020} and \cite{bib2021}.
First broken ref~\ref{fig:missing1} here.
% Commented broken \ref{fig:commented} and \cite{commented2020}
\begin{verbatim}
\ref{fig:verb_missing} \cite{verb_missing}
\end{verbatim}
Second broken cite~\citep{missing2026} here.
\begin{thebibliography}{9}
\bibitem{bib2021} Local Bib Item.
\end{thebibliography}
\end{document}
"""

BIB_FILE = r"""@article{smith2020,
  author = {Smith, Alice},
  title = {Known Paper},
  year = {2020}
}
"""

DOC_JUMP_CLEAN = r"""\documentclass{article}
\begin{document}
\section{Intro}\label{sec:intro}
Only valid \ref{sec:intro} and \cite{bib2021}.
\begin{thebibliography}{9}
\bibitem{bib2021} Local Bib Item.
\end{thebibliography}
\end{document}
"""

DOC_BLIND = r"""\documentclass{article}
\title{A Study of Markets}
\author{Alice Smith\thanks{Supported by Grant 123.} \\
  Bob Jones}
\affil[1]{Department of Economics, Oxford}
\institute{Merton College}
\email{alice@example.edu}
\begin{document}
\maketitle
Hello world.
\end{document}
"""

DOC_DRAFT_NO_OPTS = r"""\documentclass{article}
\begin{document}
Hello draft.
\end{document}
"""

DOC_DRAFT_WITH_OPTS = r"""\documentclass[11pt,twocolumn]{article}
\begin{document}
Hello draft with opts.
\end{document}
"""

DOC_MINIPAGE = r"""\documentclass{article}
\begin{document}
Alpha paragraph.

Left content here.

Omega paragraph.
\end{document}
"""

DOC_FIG_TWO = r"""\documentclass{article}
\usepackage{graphicx}
\begin{document}
\begin{figure}[htbp]
  \centering
  \includegraphics[width=0.45\textwidth]{plot1.pdf}
  \includegraphics[width=0.45\textwidth]{plot2.pdf}
  \caption{Main comparison}
  \label{fig:comp}
\end{figure}
\end{document}
"""

DOC_FIG_ONE = r"""\documentclass{article}
\usepackage{graphicx}
\begin{document}
\begin{figure}[htbp]
  \centering
  \includegraphics[width=0.8\textwidth]{single.pdf}
  \caption{Single figure}
  \label{fig:single}
\end{figure}
\end{document}
"""

DOC_MACROS = r"""\documentclass{article}
\usepackage{amsmath}
\newcommand{\R}{\mathbb{R}}
\newcommand{\E}{\mathbb{E}}
\newcommand{\usedOuter}[1]{\helperInner{#1}}
\newcommand{\helperInner}[1]{\mathbf{#1}}
\newcommand{\unusedSingle}{\mathcal{U}}
\newcommand{\unusedMulti}[2]{
  \frac{#1}{#2}
}
\providecommand{\unusedProv}{foo}
\DeclareMathOperator{\argmax}{arg\,max}
\DeclareMathOperator*{\unusedOp}{unused}
\newcommand{\unusedChainA}{\unusedChainB}
\newcommand{\unusedChainB}{42}
\begin{document}
We use $\R$, $\usedOuter{x}$, and $\argmax_x f(x)$.
% Comment mentions \unusedSingle and \unusedOp
\begin{verbatim}
\unusedProv
\end{verbatim}
\end{document}
"""


def main():
    errs = []
    with sync_playwright() as p:
        browser, page, _ = open_page(p)
        page.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        install_clipboard_spy(page)

        # ---- 1a. Normalize ~ Before References & Citations ----
        load_doc(page, DOC_REF_TIES)
        before_ties = src(page)
        run_cmd(page, 'normalize-ref-ties')
        after_ties = src(page)
        check('ties_academic_nouns',
              r'Table~\ref{tab:1}' in after_ties and r'Figure~\ref{fig:1}' in after_ties
              and r'Fig.~\cref{fig:2}' in after_ties and r'Theorem~\eqref{thm:1}' in after_ties,
              after_ties)
        check('ties_citations',
              r'results~\cite{smith2020}' in after_ties and r'work~\citep{jones2021}' in after_ties
              and r'and~\citet{lee2022}' in after_ties,
              after_ties)
        check('ties_skips_preamble_comment_verbatim',
              r'\newcommand{\mypre}{Table \ref{tab:pre} \cite{pre2020}}' in after_ties
              and r'% Comment Table \ref{tab:c} and results \cite{c2020}' in after_ties
              and r'Table \ref{tab:verb} and results \cite{verb2020}' in after_ties
              and r'Figure \ref{fig:lst} and data \citep{lst2020}' in after_ties,
              after_ties)
        check('ties_already_tied_untouched',
              r'Section~\ref{sec:already}' in after_ties and r'tied~\cite{smith2020}' in after_ties
              and '~~' not in after_ties)
        check('ties_toast_count', 'Normalized 7' in toast(page), toast(page))
        # Second run reports already clean
        run_cmd(page, 'normalize-ref-ties')
        check('ties_second_run_clean', 'Already clean' in toast(page), toast(page))
        # Single Undo step
        key(page, 'Control+z')
        check('ties_single_undo', src(page) == before_ties)

        # ---- 1b. Normalize Equation References to \eqref ----
        load_doc(page, DOC_EQREF)
        before_eq = src(page)
        run_cmd(page, 'normalize-eqref')
        after_eq = src(page)
        check('eqref_converts_all_forms',
              r'By \eqref{eq:euler}, \eqref{eq:gauss}, \eqref{eq:laplace}, \eqref{eq:wave},' in after_eq
              and r'and bare \eqref{eq:maxwell} plus \eqref{eqn:dirac}.' in after_eq,
              after_eq)
        check('eqref_keeps_non_eq_and_skips_comment_verb',
              r'Figure~\ref{fig:1}' in after_eq
              and r'% Comment (\ref{eq:comment}) and \ref{eq:comment2}' in after_eq
              and r'(\ref{eq:verb}) and Eq.~\ref{eq:verb2}' in after_eq,
              after_eq)
        check('eqref_auto_adds_amsmath', r'\usepackage{amsmath}' in after_eq)
        check('eqref_toast_count', 'Normalized 6' in toast(page), toast(page))
        key(page, 'Control+z')
        check('eqref_single_undo', src(page) == before_eq)

        # ---- 1c. Jump to Next Undefined Reference or Citation ----
        load_doc(page, DOC_JUMP_UNDEF)
        page.evaluate("(bib) => { window.rikuy.files.set('refs.bib', bib); }", BIB_FILE)
        put(page, 'Start here.')
        start_pos = caret_pos(page)
        # First jump -> fig:missing1
        run_cmd(page, 'jump-next-undefined-ref')
        pos1 = caret_pos(page)
        t1 = toast(page)
        expected1 = src(page).index(r'\ref{fig:missing1}')
        check('jump_undef_first', abs(pos1 - expected1) <= 2 and 'fig:missing1' in t1, f'pos={pos1} exp={expected1} toast={t1}')
        # Jump history back (Ctrl+Alt+Left) returns to start_pos!
        key(page, 'Control+Alt+ArrowLeft')
        back_pos = caret_pos(page)
        check('jump_undef_history_back', abs(back_pos - start_pos) <= 3, f'back={back_pos} start={start_pos}')
        # Jump to first again, then jump again -> missing2026, then wrap -> fig:missing1
        run_cmd(page, 'jump-next-undefined-ref')
        run_cmd(page, 'jump-next-undefined-ref')
        pos2 = caret_pos(page)
        t2 = toast(page)
        expected2 = src(page).index(r'\citep{missing2026}')
        check('jump_undef_second', abs(pos2 - expected2) <= 2 and 'missing2026' in t2, f'pos={pos2} exp={expected2} toast={t2}')
        run_cmd(page, 'jump-next-undefined-ref')
        pos3 = caret_pos(page)
        check('jump_undef_wraps', abs(pos3 - expected1) <= 2, f'pos={pos3} exp={expected1}')
        # Clean document reports all resolved
        load_doc(page, DOC_JUMP_CLEAN)
        run_cmd(page, 'jump-next-undefined-ref')
        check('jump_undef_all_resolved', 'All references and citations resolved' in toast(page), toast(page))

        # ---- 2a. Toggle Blind / Anonymized Submission Mode ----
        load_doc(page, DOC_BLIND)
        before_blind = src(page)
        run_cmd(page, 'toggle-blind-mode')
        blinded = src(page)
        check('blind_enabled_comments_multiline_author_and_affils',
              r'% [rikuy-blind] \author{Alice Smith\thanks{Supported by Grant 123.} \\' in blinded
              and r'% [rikuy-blind]   Bob Jones}' in blinded
              and r'\author{Anonymous Author(s)} % [rikuy-blind-anon]' in blinded
              and r'% [rikuy-blind] \affil[1]{Department of Economics, Oxford}' in blinded
              and r'% [rikuy-blind] \institute{Merton College}' in blinded
              and r'% [rikuy-blind] \email{alice@example.edu}' in blinded,
              blinded)
        check('blind_enabled_toast', 'Blind submission mode enabled' in toast(page), toast(page))
        # Toggle off -> exact byte-for-byte restore!
        run_cmd(page, 'toggle-blind-mode')
        unblinded = src(page)
        check('blind_roundtrip_byte_for_byte', unblinded == before_blind, unblinded)
        check('blind_disabled_toast', 'Blind submission mode disabled' in toast(page), toast(page))
        # Single Undo restores blinded, another Undo restores original
        key(page, 'Control+z')
        check('blind_unblind_single_undo', src(page) == blinded)
        key(page, 'Control+z')
        check('blind_enable_single_undo', src(page) == before_blind)

        # ---- 2b. Toggle \documentclass draft Option ----
        load_doc(page, DOC_DRAFT_NO_OPTS)
        before_d1 = src(page)
        run_cmd(page, 'toggle-documentclass-draft')
        check('draft_add_no_opts', r'\documentclass[draft]{article}' in src(page), src(page))
        run_cmd(page, 'toggle-documentclass-draft')
        check('draft_remove_no_opts', src(page) == before_d1, src(page))
        key(page, 'Control+z')
        check('draft_single_undo', r'\documentclass[draft]{article}' in src(page))

        load_doc(page, DOC_DRAFT_WITH_OPTS)
        before_d2 = src(page)
        run_cmd(page, 'toggle-documentclass-draft')
        check('draft_add_with_opts', r'\documentclass[11pt,twocolumn,draft]{article}' in src(page), src(page))
        run_cmd(page, 'toggle-documentclass-draft')
        check('draft_remove_with_opts', src(page) == before_d2, src(page))

        # ---- 2c. Insert Side-by-Side minipage Layout ----
        load_doc(page, DOC_MINIPAGE)
        before_mp = src(page)
        select_range(page, 'Left content here.')
        run_cmd(page, 'insert-side-by-side-minipage')
        after_mp = src(page)
        check('minipage_wraps_selection',
              r'\begin{minipage}[t]{0.48\textwidth}' in after_mp
              and '  Left content here.' in after_mp
              and r'\end{minipage}\hfill' in after_mp
              and '% Right column' in after_mp,
              after_mp)
        key(page, 'Control+z')
        check('minipage_single_undo', src(page) == before_mp)

        # ---- 2d. Convert Enclosing Figure to Side-by-Side subfigures ----
        load_doc(page, DOC_FIG_TWO)
        before_f2 = src(page)
        put(page, 'plot1.pdf')
        run_cmd(page, 'convert-figure-to-subfigures')
        after_f2 = src(page)
        check('subfig_two_graphics',
              after_f2.count(r'\begin{subfigure}[b]{0.48\textwidth}') == 2
              and r'\hfill' in after_f2
              and r'\includegraphics[width=0.45\textwidth]{plot1.pdf}' in after_f2
              and r'\includegraphics[width=0.45\textwidth]{plot2.pdf}' in after_f2
              and r'\caption{Main comparison}' in after_f2
              and r'\label{fig:comp}' in after_f2,
              after_f2)
        check('subfig_auto_adds_subcaption', r'\usepackage{subcaption}' in after_f2)
        key(page, 'Control+z')
        check('subfig_two_single_undo', src(page) == before_f2)

        load_doc(page, DOC_FIG_ONE)
        before_f1 = src(page)
        put(page, 'single.pdf')
        run_cmd(page, 'convert-figure-to-subfigures')
        after_f1 = src(page)
        check('subfig_one_graphic_creates_two_panels',
              after_f1.count(r'\begin{subfigure}[b]{0.48\textwidth}') == 2
              and r'\includegraphics[width=0.8\textwidth]{single.pdf}' in after_f1
              and r'second-image' in after_f1
              and r'\usepackage{subcaption}' in after_f1,
              after_f1)
        key(page, 'Control+z')
        check('subfig_one_single_undo', src(page) == before_f1)

        # ---- 3a. Remove Unused Custom Macros in Preamble ----
        load_doc(page, DOC_MACROS)
        before_mac = src(page)
        run_cmd(page, 'remove-unused-macros')
        after_mac = src(page)
        check('macros_keeps_used_and_transitive',
              r'\newcommand{\R}{\mathbb{R}}' in after_mac
              and r'\newcommand{\usedOuter}[1]{\helperInner{#1}}' in after_mac
              and r'\newcommand{\helperInner}[1]{\mathbf{#1}}' in after_mac
              and r'\DeclareMathOperator{\argmax}{arg\,max}' in after_mac,
              after_mac)
        check('macros_removes_unused_single_multi_chain',
              r'\newcommand{\E}' not in after_mac
              and r'\newcommand{\unusedSingle}' not in after_mac
              and r'\newcommand{\unusedMulti}' not in after_mac
              and r'\providecommand{\unusedProv}' not in after_mac
              and r'\DeclareMathOperator*{\unusedOp}' not in after_mac
              and r'\newcommand{\unusedChainA}' not in after_mac
              and r'\newcommand{\unusedChainB}' not in after_mac,
              after_mac)
        check('macros_toast_count', 'Removed 7 unused macros' in toast(page), toast(page))
        # Second run finds nothing left to remove
        run_cmd(page, 'remove-unused-macros')
        check('macros_second_run_none', 'No unused custom macros found' in toast(page), toast(page))
        key(page, 'Control+z')
        check('macros_single_undo', src(page) == before_mac)

        # ---- 3b. Copy Preamble to Clipboard ----
        load_doc(page, DOC_MACROS)
        run_cmd(page, 'copy-preamble')
        clip = page.evaluate("() => window.__w25Clip")
        expected_pre = DOC_MACROS.split(r'\begin{document}')[0].rstrip('\r\n')
        check('copy_preamble_exact', clip == expected_pre, f'len={len(clip)} exp={len(expected_pre)}')
        check('copy_preamble_toast_lines', f'{len(expected_pre.splitlines())} lines' in toast(page), toast(page))

        # ---- 4. Tell Me (Alt+Q) discoverability & zero errors ----
        for q, expected_label in (
            ('Normalize ~ Before', 'Normalize ~ Before References & Citations (Document)'),
            ('Normalize Equation References', 'Normalize Equation References to \\eqref (Document)'),
            ('Jump to Next Undefined', 'Jump to Next Undefined Reference or Citation'),
            ('Toggle Blind', 'Toggle Blind / Anonymized Submission Mode'),
            ('documentclass draft', 'Toggle \\documentclass draft Option'),
            ('Side-by-Side minipage', 'Insert Side-by-Side minipage Layout'),
            ('Convert Enclosing Figure', 'Convert Enclosing Figure to Side-by-Side subfigures'),
            ('Remove Unused Custom Macros', 'Remove Unused Custom Macros in Preamble'),
            ('Copy Preamble', 'Copy Preamble to Clipboard'),
        ):
            key(page, 'Alt+q', 200)
            page.keyboard.type(q)
            settle(page, 200)
            found = page.evaluate(
                "(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl)) || document.body.textContent.includes(lbl)",
                expected_label,
            )
            check('tellme_finds_' + q.replace(' ', '_')[:24], found, expected_label)
            key(page, 'Escape', 160)

        check('zero_console_and_page_errors', len(errs) == 0, str(errs[:3]))

        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f'\nSummary: {passed}/{total} passed')
    sys.exit(0 if passed == total else 1)


if __name__ == '__main__':
    main()
