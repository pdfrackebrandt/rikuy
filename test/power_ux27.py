#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 27:
  1. Matrix & Delimiter Sizing:
     - Transpose Enclosing Matrix (rectangular, ragged, single-line smallmatrix, toast outside)
     - Cycle Matrix Bracket Type (full 6-type cycle + auto amsmath)
     - Cycle Delimiter Size at Caret (all 6 stages, innermost pair, \{...\}, |...|, \|...\|, \langle...\rangle)
  2. Smart List Manipulation:
     - Sort Items in Enclosing List (A->Z) (multi-line & nested sublists, [options], description [label])
     - Reverse Items in Enclosing List (preserving nested sublists)
     - Flatten Enclosing List to Inline Prose ((i), (ii), and (iii) without double punctuation)
  3. Citations, Figures & Block Quotes:
     - Merge Adjacent Citations (Document) (3+ chains, commas/semicolons, dedup, preserves [opt], diff cmds, comments, verbatim)
     - Jump to Next Missing Figure File (\graphicspath, extensions, wrap-around, Ctrl+Alt+Left jump history, clean toast)
     - Toggle Block Quote (quote / quotation) Environment (wrap paragraph, wrap selection, unwrap)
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


DOC_MATRIX = r"""\documentclass{article}
\begin{document}
Intro text outside matrix.
\[
\begin{pmatrix}
  1 & 2 & 3 \\
  4 & 5 & 6
\end{pmatrix}
\]
Ragged matrix:
\[
\begin{bmatrix}
  a & b & c \\
  d
\end{bmatrix}
\]
Inline $\begin{smallmatrix} x & y \\ z & w \end{smallmatrix}$.
\end{document}
"""

DOC_DELIMS = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
Plain parens: $(a + b)$.
Nested: $\left( [x + 1] \right)$.
Braces: $\{u, v\}$.
Bars: $|p + q|$.
Norm: $\|v_1\|$.
Angle: $\langle f, g \rangle$.
\end{document}
"""

DOC_LISTS = r"""\documentclass{article}
\usepackage{enumitem}
\begin{document}
\begin{enumerate}[label=(\alph*)]
  \item Zebra item
    with a second line
  \item Alpha item
    \begin{itemize}
      \item Nested bullet two
      \item Nested bullet one
    \end{itemize}
  \item Middle item
\end{enumerate}

\begin{description}
  \item[Gamma] Third Greek letter
  \item[Alpha] First Greek letter
  \item[Beta] Second Greek letter
\end{description}

\begin{itemize}
  \item first item.
  \item second item;
  \item third item
\end{itemize}
\end{document}
"""

DOC_CITES = r"""\documentclass{article}
% Preamble \cite{pre1} \cite{pre2} untouched
\newcommand{\precite}{\cite{pre1} \cite{pre2}}
\begin{document}
Chain of three: \cite{a} \cite{b} \cite{c}.
Comma and dedup: \cite{x, y}, \cite{y, z}.
Semicolon citep: \citep{p1}; \citep{p2}.
Adjacent citet: \citet{t1} \citet{t2}.
Optional note kept: \cite[p.~5]{opt1} \cite{opt2} and \cite{opt3} \cite[ch.~2]{opt4}.
Different commands kept: \citet{d1} \citep{d2}.
% Comment \cite{c1} \cite{c2} untouched
\begin{verbatim}
\cite{v1} \cite{v2}
\end{verbatim}
\end{document}
"""

DOC_FIGURES = r"""\documentclass{article}
\usepackage{graphicx}
\graphicspath{{figs/}}
\begin{document}
Start here for figure jump.
Resolved direct: \includegraphics[width=0.5\linewidth]{existing.svg}.
Resolved via graphicspath and ext: \includegraphics{chart}.
% Commented missing: \includegraphics{commented_missing.png}
\begin{verbatim}
\includegraphics{verbatim_missing.png}
\end{verbatim}
First missing: \includegraphics[width=0.8\linewidth]{missing_one.png}.
Second missing: \includegraphics{missing_two}.
\end{document}
"""

DOC_FIGURES_CLEAN = r"""\documentclass{article}
\usepackage{graphicx}
\graphicspath{{figs/}}
\begin{document}
Only valid: \includegraphics{existing.svg} and \includegraphics{chart}.
\end{document}
"""

DOC_QUOTE = r"""\documentclass{article}
\begin{document}
First paragraph to wrap in a block quote.
It spans two lines cleanly.

Second paragraph with a selected phrase inside it.

\begin{quotation}
An existing quotation block.
\end{quotation}
\end{document}
"""


def main():
    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser, page, _ = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        try:
            # ------------------------------------------------------------------
            # 0. Tell Me registration & discoverability
            # ------------------------------------------------------------------
            load_doc(page, DOC_MATRIX)
            for q, expected_label in (
                ('Transpose Enclosing Matrix', 'Transpose Enclosing Matrix'),
                ('Cycle Matrix Bracket', 'Cycle Matrix Bracket Type'),
                ('Cycle Delimiter Size', 'Cycle Delimiter Size at Caret'),
                ('Sort Items in Enclosing List', 'Sort Items in Enclosing List (A→Z)'),
                ('Reverse Items in Enclosing List', 'Reverse Items in Enclosing List'),
                ('Flatten Enclosing List', 'Flatten Enclosing List to Inline Prose'),
                ('Merge Adjacent Citations', 'Merge Adjacent Citations (Document)'),
                ('Jump to Next Missing Figure', 'Jump to Next Missing Figure File'),
                ('Toggle Block Quote', 'Toggle Block Quote (quote) Environment'),
            ):
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 180)
                found = page.evaluate(
                    "(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl)) || document.body.textContent.includes(lbl)",
                    expected_label,
                )
                check('tellme_finds_' + q.replace(' ', '_')[:24], found, expected_label)
                key(page, 'Escape', 140)

            # ------------------------------------------------------------------
            # 1a. Transpose Enclosing Matrix
            # ------------------------------------------------------------------
            # Outside matrix -> toast
            put(page, 'Intro text', 2)
            ok_out = run_cmd(page, 'transpose-matrix')
            check('transpose_outside_toasts', (not ok_out) and ('matrix' in toast(page).lower()), toast(page))

            # Rectangular 2x3 pmatrix -> 3x2 pmatrix
            orig_mat = src(page)
            put(page, '1 & 2 & 3', 2)
            ok_t1 = run_cmd(page, 'transpose-matrix')
            s1 = src(page)
            check('transpose_2x3_ok', ok_t1 and '1 & 4 \\' in s1 and '2 & 5 \\' in s1 and '3 & 6' in s1 and '\\begin{pmatrix}' in s1, s1)
            # Single Undo restores original
            key(page, 'Control+z', 240)
            check('transpose_single_undo', src(page) == orig_mat)

            # Ragged matrix (3 cols in row 1, 1 col in row 2 -> 3x2 with empty cells)
            put(page, 'a & b & c', 2)
            ok_rag = run_cmd(page, 'transpose-matrix')
            s_rag = src(page)
            check('transpose_ragged_ok', ok_rag and 'a & d \\' in s_rag and 'b &  \\' in s_rag and 'c & ' in s_rag and '\\begin{bmatrix}' in s_rag, s_rag)
            key(page, 'Control+z', 220)
            check('transpose_ragged_undo', src(page) == orig_mat)

            # Single-line smallmatrix
            put(page, 'x & y', 1)
            ok_sm = run_cmd(page, 'transpose-matrix')
            s_sm = src(page)
            check('transpose_smallmatrix_ok', ok_sm and '\\begin{smallmatrix} x & z \\\\ y & w \\end{smallmatrix}' in s_sm, s_sm)
            key(page, 'Control+z', 220)

            # ------------------------------------------------------------------
            # 1b. Cycle Matrix Bracket Type (full 6-type cycle + auto amsmath)
            # ------------------------------------------------------------------
            orig_cyc = src(page)
            check('cycle_matrix_no_amsmath_initially', '\\usepackage{amsmath}' not in orig_cyc)
            put(page, '1 & 2 & 3', 2)
            expected_cycle = ['bmatrix', 'Bmatrix', 'vmatrix', 'Vmatrix', 'matrix', 'pmatrix']
            cycle_ok = True
            cycle_seen = []
            for idx, target_env in enumerate(expected_cycle):
                ok_c = run_cmd(page, 'cycle-matrix-type', 200)
                cur_s = src(page)
                has_env = ('\\begin{' + target_env + '}') in cur_s and ('\\end{' + target_env + '}') in cur_s
                cycle_seen.append((target_env, ok_c, has_env))
                if not (ok_c and has_env):
                    cycle_ok = False
                if idx == 0:
                    check('cycle_matrix_adds_amsmath', '\\usepackage{amsmath}' in cur_s)
                    # Verify single undo reverts both bracket change and amsmath
                    key(page, 'Control+z', 220)
                    check('cycle_matrix_single_undo_with_amsmath', src(page) == orig_cyc)
                    # Re-apply step 0 to continue full cycle
                    put(page, '1 & 2 & 3', 2)
                    run_cmd(page, 'cycle-matrix-type', 200)
            check('cycle_matrix_full_6_types', cycle_ok, cycle_seen)

            # ------------------------------------------------------------------
            # 1c. Cycle Delimiter Size at Caret (all 6 stages + innermost + types)
            # ------------------------------------------------------------------
            load_doc(page, DOC_DELIMS)
            orig_del = src(page)
            put(page, 'a + b', 2)
            stages_expected = [
                r'\bigl(a + b\bigr)',
                r'\Bigl(a + b\Bigr)',
                r'\biggl(a + b\biggr)',
                r'\Biggl(a + b\Biggr)',
                r'\left(a + b\right)',
                r'(a + b)',
            ]
            delim_ok = True
            delim_seen = []
            for exp in stages_expected:
                ok_d = run_cmd(page, 'cycle-delimiter-size', 180)
                cur_s = src(page)
                hit = exp in cur_s
                delim_seen.append((exp, ok_d, hit))
                if not (ok_d and hit):
                    delim_ok = False
            check('cycle_delim_all_6_stages', delim_ok, delim_seen)

            # Innermost pair selection: \left( [x + 1] \right) -> cycles [...] not (...)
            put(page, 'x + 1', 2)
            ok_in = run_cmd(page, 'cycle-delimiter-size', 180)
            s_in = src(page)
            check('cycle_delim_innermost_bracket', ok_in and r'\left( \bigl[x + 1\bigr] \right)' in s_in, s_in)
            key(page, 'Control+z', 200)
            check('cycle_delim_single_undo', r'\left( [x + 1] \right)' in src(page))

            # Other delimiter types: \{...\}, |...|, \|...\|, \langle...\rangle
            put(page, 'u, v', 1)
            run_cmd(page, 'cycle-delimiter-size', 160)
            check('cycle_delim_braces', r'\bigl\{u, v\bigr\}' in src(page))

            put(page, 'p + q', 1)
            run_cmd(page, 'cycle-delimiter-size', 160)
            check('cycle_delim_bars', r'\bigl|p + q\bigr|' in src(page))

            put(page, 'v_1', 1)
            run_cmd(page, 'cycle-delimiter-size', 160)
            check('cycle_delim_norm', r'\bigl\|v_1\bigr\|' in src(page))

            put(page, 'f, g', 1)
            run_cmd(page, 'cycle-delimiter-size', 160)
            check('cycle_delim_angle', r'\bigl\langle f, g \bigr\rangle' in src(page))

            # ------------------------------------------------------------------
            # 2a. Sort Items in Enclosing List (A->Z)
            # ------------------------------------------------------------------
            load_doc(page, DOC_LISTS)
            orig_lists = src(page)
            put(page, 'Zebra item', 2)
            ok_sort = run_cmd(page, 'sort-list-items-asc')
            s_sort = src(page)
            idx_a = s_sort.find('Alpha item')
            idx_m = s_sort.find('Middle item')
            idx_z = s_sort.find('Zebra item')
            idx_sub = s_sort.find('Nested bullet two')
            check(
                'sort_list_multiline_and_nested',
                ok_sort and (0 < idx_a < idx_sub < idx_m < idx_z)
                and 'with a second line' in s_sort[idx_z:]
                and r'\begin{enumerate}[label=(\alph*)]' in s_sort,
                (idx_a, idx_sub, idx_m, idx_z)
            )
            key(page, 'Control+z', 220)
            check('sort_list_single_undo', src(page) == orig_lists)

            # Description list sorted by [label]
            put(page, 'Third Greek letter', 2)
            ok_dsort = run_cmd(page, 'sort-list-items-asc')
            s_dsort = src(page)
            da = s_dsort.find('\\item[Alpha]')
            db = s_dsort.find('\\item[Beta]')
            dg = s_dsort.find('\\item[Gamma]')
            check('sort_description_by_label', ok_dsort and (0 < da < db < dg), (da, db, dg))
            key(page, 'Control+z', 200)

            # ------------------------------------------------------------------
            # 2b. Reverse Items in Enclosing List
            # ------------------------------------------------------------------
            put(page, 'Zebra item', 2)
            ok_rev = run_cmd(page, 'reverse-list-items')
            s_rev = src(page)
            rm = s_rev.find('Middle item')
            ra = s_rev.find('Alpha item')
            rsub = s_rev.find('Nested bullet two')
            rz = s_rev.find('Zebra item')
            check('reverse_list_preserves_nested', ok_rev and (0 < rm < ra < rsub < rz), (rm, ra, rsub, rz))
            key(page, 'Control+z', 220)
            check('reverse_list_single_undo', src(page) == orig_lists)

            # ------------------------------------------------------------------
            # 2c. Flatten Enclosing List to Inline Prose
            # ------------------------------------------------------------------
            put(page, 'first item.', 2)
            ok_flat = run_cmd(page, 'flatten-list-to-prose')
            s_flat = src(page)
            check(
                'flatten_list_inline_roman',
                ok_flat and '(i) first item, (ii) second item, and (iii) third item.' in s_flat
                and '..' not in s_flat and ';,' not in s_flat,
                s_flat
            )
            key(page, 'Control+z', 220)
            check('flatten_list_single_undo', src(page) == orig_lists)

            # ------------------------------------------------------------------
            # 3a. Merge Adjacent Citations (Document)
            # ------------------------------------------------------------------
            load_doc(page, DOC_CITES)
            orig_cites = src(page)
            ok_mc = run_cmd(page, 'merge-adjacent-citations')
            s_mc = src(page)
            check('merge_cites_chain_3', ok_mc and r'\cite{a, b, c}.' in s_mc, s_mc)
            check('merge_cites_comma_dedup', r'\cite{x, y, z}.' in s_mc)
            check('merge_cites_semicolon_citep', r'\citep{p1, p2}.' in s_mc)
            check('merge_cites_citet', r'\citet{t1, t2}.' in s_mc)
            check('merge_cites_preserves_opt_args', r'\cite[p.~5]{opt1} \cite{opt2}' in s_mc and r'\cite{opt3} \cite[ch.~2]{opt4}' in s_mc)
            check('merge_cites_preserves_diff_cmds', r'\citet{d1} \citep{d2}' in s_mc)
            check('merge_cites_preserves_preamble_comment_verbatim',
                  r'\newcommand{\precite}{\cite{pre1} \cite{pre2}}' in s_mc
                  and r'% Comment \cite{c1} \cite{c2} untouched' in s_mc
                  and r'\cite{v1} \cite{v2}' in s_mc)
            key(page, 'Control+z', 220)
            check('merge_cites_single_undo', src(page) == orig_cites)

            # ------------------------------------------------------------------
            # 3b. Jump to Next Missing Figure File (+ jump history return)
            # ------------------------------------------------------------------
            load_doc(page, {
                'main.tex': DOC_FIGURES,
                'existing.svg': '<svg></svg>',
                'figs/chart.pdf': '%PDF-1.4',
            })
            put(page, 'Start here', 0)
            start_pos = caret_pos(page)
            ok_f1 = run_cmd(page, 'jump-next-missing-figure')
            p1 = caret_pos(page)
            t1 = toast(page)
            exp1 = src(page).index('missing_one.png')
            check('jump_missing_fig_1', ok_f1 and abs(p1 - exp1) <= 2 and 'missing_one.png' in t1, (p1, exp1, t1))

            # Second call jumps to missing_two
            ok_f2 = run_cmd(page, 'jump-next-missing-figure')
            p2 = caret_pos(page)
            t2 = toast(page)
            exp2 = src(page).index('missing_two')
            check('jump_missing_fig_2', ok_f2 and abs(p2 - exp2) <= 2 and 'missing_two' in t2, (p2, exp2, t2))

            # Third call wraps around to missing_one.png
            ok_f3 = run_cmd(page, 'jump-next-missing-figure')
            p3 = caret_pos(page)
            check('jump_missing_fig_wrap', ok_f3 and abs(p3 - exp1) <= 2, (p3, exp1))

            # Jump history back (Ctrl+Alt+Left) steps back through jumps to start
            key(page, 'Control+Alt+ArrowLeft', 200)
            key(page, 'Control+Alt+ArrowLeft', 200)
            key(page, 'Control+Alt+ArrowLeft', 200)
            back_pos = caret_pos(page)
            check('jump_missing_fig_history_back', abs(back_pos - start_pos) <= 4, (back_pos, start_pos))

            # Clean document -> All figure paths resolved
            load_doc(page, {
                'main.tex': DOC_FIGURES_CLEAN,
                'existing.svg': '<svg></svg>',
                'figs/chart.pdf': '%PDF-1.4',
            })
            ok_clean = run_cmd(page, 'jump-next-missing-figure')
            check('jump_missing_fig_all_resolved', (not ok_clean) and ('resolved' in toast(page).lower()), toast(page))

            # ------------------------------------------------------------------
            # 3c. Toggle Block Quote (quote / quotation) Environment
            # ------------------------------------------------------------------
            load_doc(page, DOC_QUOTE)
            orig_q = src(page)

            # Wrap current paragraph
            put(page, 'First paragraph', 4)
            ok_qw = run_cmd(page, 'toggle-blockquote')
            s_qw = src(page)
            check(
                'blockquote_wrap_paragraph',
                ok_qw and '\\begin{quote}\nFirst paragraph to wrap in a block quote.\nIt spans two lines cleanly.\n\\end{quote}' in s_qw,
                s_qw
            )
            # Single Undo restores original
            key(page, 'Control+z', 220)
            check('blockquote_wrap_single_undo', src(page) == orig_q)

            # Wrap then unwrap round-trip
            put(page, 'First paragraph', 4)
            run_cmd(page, 'toggle-blockquote')
            put(page, 'First paragraph', 4)
            ok_qu = run_cmd(page, 'toggle-blockquote')
            check('blockquote_unwrap_roundtrip', ok_qu and src(page) == orig_q, src(page))

            # Unwrap existing quotation environment
            put(page, 'existing quotation', 2)
            ok_qu2 = run_cmd(page, 'toggle-blockquote')
            s_qu2 = src(page)
            check('blockquote_unwrap_quotation', ok_qu2 and '\\begin{quotation}' not in s_qu2 and 'An existing quotation block.' in s_qu2, s_qu2)
            key(page, 'Control+z', 220)
            check('blockquote_unwrap_single_undo', src(page) == orig_q)

            # Wrap explicit selection
            select_range(page, 'selected phrase')
            ok_qs = run_cmd(page, 'toggle-blockquote')
            s_qs = src(page)
            check('blockquote_wrap_selection', ok_qs and '\\begin{quote}\nselected phrase\n\\end{quote}' in s_qs, s_qs)
            key(page, 'Control+z', 220)
            check('blockquote_selection_single_undo', src(page) == orig_q)

            check('zero_console_errors', len(console_errors) == 0, console_errors)
            check('zero_page_errors', len(page_errors) == 0, page_errors)
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSummary: {len(results) - len(failed)}/{len(results)} passed')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
