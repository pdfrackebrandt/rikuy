#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 48:
  1. Matrices & Linear Algebra (src/ui/matrixlinalg.js):
     - Insert Matrix Scaffold (3x3 bmatrix or convert selected rows, ensuring amsmath)
     - Cycle Matrix Bracket Style (bmatrix -> pmatrix -> vmatrix -> Bmatrix -> Vmatrix -> matrix -> smallmatrix)
     - Transpose Enclosing Matrix
  2. Numbers, Units & siunitx Formatting (src/ui/numergo.js):
     - Wrap Selected Numbers in \num{...}
     - Convert Numeric Columns to siunitx S Columns
     - Audit Numbers, Percentages & Units Consistency (read-only modal + Jump)
  3. Glossaries & arXiv / Journal Export Prep (src/ui/exportprep.js):
     - Insert Glossary Entry Scaffold
     - Strip LaTeX Comments (Selection or Body)
     - Audit arXiv & Journal Submission Readiness (read-only modal + Jump)
  Plus Tell Me (Alt+Q) discoverability, zero new keyboard shortcuts, single Undo/Redo, source-mode edits,
  and zero console/page errors.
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


def in_source(page):
    return page.evaluate("!!(document.activeElement && document.activeElement.closest('#srcpane'))")


def enter_source(page, needle, offset=0):
    put(page, needle, offset)
    if not in_source(page):
        key(page, 'Control+Alt+\\', 600)
    page.evaluate("""([needle, offset]) => {
        const g = window.rikuy;
        const s = g.cm.getDoc().getValue();
        const i = s.indexOf(needle);
        g.cm.focus();
        g.cm.getDoc().setCursor(g.cm.getDoc().posFromIndex(i + offset));
    }""", [needle, offset])
    settle(page, 200)
    return in_source(page)


def select_source(page, needle):
    page.evaluate("""(needle) => {
        const g = window.rikuy;
        const doc = g.cm.getDoc();
        const i = doc.getValue().indexOf(needle);
        g.cm.focus();
        doc.setSelection(doc.posFromIndex(i), doc.posFromIndex(i + needle.length));
    }""", needle)
    settle(page, 200)


def leave_source(page):
    if in_source(page):
        key(page, 'Control+Alt+\\', 500)


def caret_pos(page):
    return page.evaluate("""() => {
        const c = window.rikuy.caretNow && window.rikuy.caretNow();
        return c ? c.a : -1;
    }""")


def main():
    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # =================================================================================
        # 0. Tell Me (Alt+Q) discoverability & zero new global shortcuts
        # =================================================================================
        load_doc(page, r"""\documentclass{article}
\begin{document}
Hello world.
\end{document}
""")
        wave48_queries = [
            ('Insert Matrix Scaffold', 'Insert Matrix Scaffold'),
            ('Cycle Matrix Bracket Style', 'Cycle Matrix Bracket Style'),
            ('Transpose Enclosing Matrix', 'Transpose Enclosing Matrix'),
            ('Wrap Selected Numbers in', 'Wrap Selected Numbers in'),
            ('Convert Numeric Columns to siunitx S Columns', 'Convert Numeric Columns to siunitx S Columns'),
            ('Audit Numbers, Percentages & Units Consistency', 'Audit Numbers, Percentages & Units Consistency'),
            ('Insert Glossary Entry Scaffold', 'Insert Glossary Entry Scaffold'),
            ('Strip LaTeX Comments (Selection or Body)', 'Strip LaTeX Comments (Selection or Body)'),
            ('Audit arXiv & Journal Submission Readiness', 'Audit arXiv & Journal Submission Readiness'),
        ]
        found_all, zero_keys, tm_details = True, True, []
        for q, expected in wave48_queries:
            key(page, 'Alt+q', 180)
            page.keyboard.type(q)
            settle(page, 200)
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 48 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 48 commands', zero_keys, str(tm_details))

        # =================================================================================
        # 1. Matrices & Linear Algebra (src/ui/matrixlinalg.js)
        # =================================================================================
        mat_doc = r"""\documentclass{article}
\begin{document}
Matrix here:
MARK_HERE

Data block:
1, 2, 3
4, 5, 6
\end{document}
"""
        load_doc(page, mat_doc)
        orig = src(page)
        put(page, 'MARK_HERE', len('MARK_HERE'))
        check('insert-matrix-scaffold at caret runs', run_cmd(page, 'insert-matrix-scaffold'))
        after_ins = src(page)
        check('insert-matrix-scaffold inserts 3x3 bmatrix', r'\begin{bmatrix}' in after_ins and 'a_{11} & a_{12} & a_{13}' in after_ins and r'\end{bmatrix}' in after_ins)
        check('insert-matrix-scaffold adds amsmath to preamble', r'\usepackage{amsmath}' in after_ins)
        check('insert-matrix-scaffold single Undo restores original', undo_once(page, orig))
        check('insert-matrix-scaffold single Redo restores bmatrix', redo_once(page, after_ins))

        # Convert selected rows into bmatrix
        select_range(page, '1, 2, 3\n4, 5, 6')
        before_conv = src(page)
        check('insert-matrix-scaffold converts selected rows', run_cmd(page, 'insert-matrix-scaffold'))
        after_conv = src(page)
        check(r'converted matrix has & and \\', '1 & 2 & 3 \\\\' in after_conv and '4 & 5 & 6' in after_conv)
        check('amsmath not duplicated on second matrix', after_conv.count(r'\usepackage{amsmath}') == 1)
        check('converted matrix single Undo restores selection text', undo_once(page, before_conv))

        # Cycle Matrix Bracket Style through full cycle
        cycle_doc = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
Outside text.
\[
\begin{bmatrix}
  1 & 2 & 3 \\
  4 & 5 & 6
\end{bmatrix}
\]
\end{document}
"""
        load_doc(page, cycle_doc)
        put(page, 'Outside text.')
        check('cycle-matrix-bracket-style outside matrix returns false', not run_cmd(page, 'cycle-matrix-bracket-style'))
        check('cycle-matrix-bracket-style outside shows helpful toast', 'matrix' in toast_text(page).lower())

        put(page, '1 & 2 & 3')
        before_cyc = src(page)
        expected_cycle = ['pmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'matrix', 'smallmatrix', 'bmatrix']
        cycle_ok = True
        for env in expected_cycle:
            run_cmd(page, 'cycle-matrix-bracket-style', 200)
            s = src(page)
            if (r'\begin{' + env + '}') not in s or (r'\end{' + env + '}') not in s:
                cycle_ok = False
                break
        check('cycle-matrix-bracket-style cycles all 7 environments cleanly', cycle_ok)
        # Undo one step should go back to smallmatrix
        page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
        key(page, 'Control+z', 300)
        check('cycle-matrix-bracket-style single Undo reverts last step', r'\begin{smallmatrix}' in src(page))

        # Transpose Enclosing Matrix
        load_doc(page, cycle_doc)
        put(page, 'Outside text.')
        check('transpose-enclosing-matrix outside matrix returns false', not run_cmd(page, 'transpose-enclosing-matrix'))
        check('transpose-enclosing-matrix outside shows toast', 'matrix' in toast_text(page).lower())

        put(page, '1 & 2 & 3')
        before_tr = src(page)
        check('transpose-enclosing-matrix runs on 2x3 matrix', run_cmd(page, 'transpose-enclosing-matrix'))
        after_tr = src(page)
        check('transposed matrix has 3x2 rows', '1 & 4 \\\\' in after_tr and '2 & 5 \\\\' in after_tr and '3 & 6' in after_tr)
        check('transpose-enclosing-matrix single Undo restores 2x3', undo_once(page, before_tr))

        # Empty matrix edge case
        empty_mat = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
$\begin{pmatrix}   \end{pmatrix}$
\end{document}
"""
        load_doc(page, empty_mat)
        put(page, 'pmatrix}', len('pmatrix}') + 1)
        check('transpose-enclosing-matrix on empty matrix returns false', not run_cmd(page, 'transpose-enclosing-matrix'))
        check('transpose-enclosing-matrix empty matrix shows helpful toast', 'no cells' in toast_text(page).lower())

        # =================================================================================
        # 2. Numbers, Units & siunitx Formatting (src/ui/numergo.js)
        # =================================================================================
        num_doc = r"""\documentclass{article}
\begin{document}
\section{1}
\label{eq:1}
Values: 1.5e-3, -4.2, 100, and \num{99} % comment 42
Single token: 3.14159 here.
\end{document}
"""
        load_doc(page, num_doc)
        orig_num = src(page)
        select_range(page, r"""\section{1}
\label{eq:1}
Values: 1.5e-3, -4.2, 100, and \num{99} % comment 42""")
        check('wrap-numbers-in-siunitx-num runs on selection', run_cmd(page, 'wrap-numbers-in-siunitx-num'))
        after_wrap = src(page)
        check('wraps scientific, signed, and integer literals', r'\num{1.5e-3}' in after_wrap and r'\num{-4.2}' in after_wrap and r'\num{100}' in after_wrap)
        check(r'skips already-wrapped \num{99}', r'\num{\num{99}}' not in after_wrap and r'\num{99}' in after_wrap)
        check(r'skips \section{1}, \label{eq:1}, and comment % comment 42', r'\section{1}' in after_wrap and r'\label{eq:1}' in after_wrap and '% comment 42' in after_wrap)
        check(r'adds \usepackage{siunitx} to preamble', r'\usepackage{siunitx}' in after_wrap)
        check('toast reports wrapped count (3)', '3 numbers' in toast_text(page))
        check('wrap-numbers-in-siunitx-num single Undo restores original', undo_once(page, orig_num))

        # Collapsed caret on a single number
        put(page, '3.14159', 2)
        check('wrap-numbers-in-siunitx-num works at collapsed caret', run_cmd(page, 'wrap-numbers-in-siunitx-num'))
        check('collapsed caret wraps 3.14159', r'\num{3.14159}' in src(page))

        # Convert Numeric Columns to siunitx S Columns
        tab_doc = r"""\documentclass{article}
\begin{document}
Outside paragraph.
\begin{tabular}{l r c}
  Model & Accuracy & Loss \\
  \hline
  Baseline & 84.5 & 0.412 \\
  Ours & 91.2 & 0.215 \\
\end{tabular}
\end{document}
"""
        load_doc(page, tab_doc)
        put(page, 'Outside paragraph.')
        check('format-table-numbers-siunitx outside tabular returns false', not run_cmd(page, 'format-table-numbers-siunitx'))
        check('format-table-numbers-siunitx outside shows toast', 'tabular' in toast_text(page).lower())

        put(page, 'Baseline & 84.5')
        before_tab = src(page)
        check('format-table-numbers-siunitx runs inside tabular', run_cmd(page, 'format-table-numbers-siunitx'))
        after_tab = src(page)
        check('converts r and c numeric columns to S (keeps text col l)', r'\begin{tabular}{l S S}' in after_tab)
        check('wraps non-numeric header cells in {...}', '{Accuracy}' in after_tab and '{Loss}' in after_tab and '{Model}' not in after_tab)
        check(r'adds \usepackage{siunitx} for S columns', r'\usepackage{siunitx}' in after_tab)
        check('format-table-numbers-siunitx single Undo restores original tabular', undo_once(page, before_tab))

        # Audit Numbers, Percentages & Units Consistency (read-only modal + Jump)
        audit_num_doc = r"""\documentclass{article}
\usepackage{siunitx}
\begin{document}
Bare sci: 1.2e-4 and proper \num{2.5e-3}.
Mixed pct: 12\% versus \qty{25}{\percent}.
\begin{tabular}{l r}
  Item & Val \\
  \hline
  A & 1.2 \\
  B & 1.25 \\
\end{tabular}
\end{document}
"""
        load_doc(page, audit_num_doc)
        before_an = src(page)
        check('audit-numbers-and-units-consistency opens modal', run_cmd(page, 'audit-numbers-and-units-consistency'))
        pop_text = page.evaluate("() => { const el = document.querySelector('.pop-numunits-audit48'); return el ? el.textContent : ''; }")
        check('audit modal flags bare scientific notation', '1.2e-4' in pop_text)
        check('audit modal flags mixed percentage styles', 'percentage' in pop_text.lower())
        check('audit modal flags inconsistent decimal precision', 'decimal precision' in pop_text.lower())
        jump_count = page.evaluate("() => document.querySelectorAll('.pop-numunits-audit48 .chk-jump').length")
        check('audit modal has working Jump buttons', jump_count >= 3, f'jumps={jump_count}')
        page.click('.pop-numunits-audit48 .chk-jump >> nth=0')
        settle(page, 250)
        check('clicking Jump closes modal', page.evaluate("() => !document.querySelector('.pop-numunits-audit48')"))
        check('audit-numbers-and-units-consistency is strictly read-only', src(page) == before_an)

        # Clean numbers doc
        clean_num_doc = r"""\documentclass{article}
\usepackage{siunitx}
\begin{document}
Clean: \num{1.2e-4} and \qty{25}{\percent}.
\end{document}
"""
        load_doc(page, clean_num_doc)
        check('audit-numbers-and-units-consistency on clean doc succeeds', run_cmd(page, 'audit-numbers-and-units-consistency'))
        check('clean numbers audit shows clean toast & no modal', 'consistent' in toast_text(page).lower() and page.evaluate("() => !document.querySelector('.pop-numunits-audit48')"))

        # =================================================================================
        # 3. Glossaries & arXiv / Journal Export Prep (src/ui/exportprep.js)
        # =================================================================================
        gloss_doc = r"""\documentclass{article}
\begin{document}
We study Nash Equilibrium and another Nash Equilibrium here.
Placeholder spot: SPOT
\end{document}
"""
        load_doc(page, gloss_doc)
        orig_gloss = src(page)
        select_range(page, 'Nash Equilibrium')
        check('insert-glossary-entry-scaffold runs on selection', run_cmd(page, 'insert-glossary-entry-scaffold'))
        after_g1 = src(page)
        check(r'adds \usepackage{glossaries} and \makeglossaries', r'\usepackage{glossaries}' in after_g1 and r'\makeglossaries' in after_g1)
        check(r'adds \newglossaryentry{nash-equilibrium}', r'\newglossaryentry{nash-equilibrium}{name={Nash Equilibrium}, description={...}}' in after_g1)
        check(r'replaces selection with \gls{nash-equilibrium}', r'We study \gls{nash-equilibrium} and' in after_g1)
        check('insert-glossary-entry-scaffold single Undo restores original', undo_once(page, orig_gloss))
        check('insert-glossary-entry-scaffold single Redo restores entry', redo_once(page, after_g1))

        # Second occurrence generates unique slug nash-equilibrium-2 (select body occurrence via lastIndexOf)
        page.evaluate("""() => {
            const g = window.rikuy;
            const s = g.src('main.tex');
            const needle = 'Nash Equilibrium';
            const i = s.lastIndexOf(needle);
            g.root.focus({ preventScroll: true });
            g.restoreCaret({ f: 'main.tex', selA: i, selB: i + needle.length }, true);
        }""")
        settle(page, 160)
        check('second glossary entry with same term runs', run_cmd(page, 'insert-glossary-entry-scaffold'))
        after_g2 = src(page)
        check('unique slug nash-equilibrium-2 generated without duplicating glossaries',
              r'\newglossaryentry{nash-equilibrium-2}' in after_g2
              and r'\gls{nash-equilibrium-2}' in after_g2
              and after_g2.count(r'\usepackage{glossaries}') == 1
              and after_g2.count(r'\makeglossaries') == 1)

        # Strip LaTeX Comments (Selection or Body)
        comm_doc = r"""\documentclass{article}
% Preamble comment stays when stripping body
\begin{document}
% Line comment in selection
Keep 50\% discount here % inline comment in selection
\verb|a % b| stays intact
\begin{verbatim}
% verbatim comment stays
\end{verbatim}
Outside selection % outside comment
\end{document}
"""
        load_doc(page, comm_doc)
        orig_comm = src(page)
        enter_source(page, 'Keep 50')
        select_source(page, r"""% Line comment in selection
Keep 50\% discount here % inline comment in selection
\verb|a % b| stays intact
\begin{verbatim}
% verbatim comment stays
\end{verbatim}""")
        check('strip-latex-comments-in-selection runs on selection', run_cmd(page, 'strip-latex-comments-in-selection'))
        after_cs = src(page)
        check('strips comment line and inline comment in selection', '% Line comment in selection' not in after_cs and '% inline comment in selection' not in after_cs)
        check(r'preserves escaped \%, \verb|a % b|, verbatim block, and outside comment',
              r'50\%' in after_cs
              and r'\verb|a % b|' in after_cs
              and '% verbatim comment stays' in after_cs
              and '% outside comment' in after_cs)
        leave_source(page)
        check('strip-latex-comments single Undo restores original', undo_once(page, orig_comm))

        # Body mode (no selection)
        put(page, 'Keep 50')
        check('strip-latex-comments runs on whole document body when collapsed', run_cmd(page, 'strip-latex-comments-in-selection'))
        after_cb = src(page)
        check('body mode strips all body comments but keeps preamble comment & verbatim',
              '% Preamble comment stays' in after_cb
              and '% outside comment' not in after_cb
              and '% verbatim comment stays' in after_cb
              and r'50\%' in after_cb)
        check('running again on clean body reports already clean', not run_cmd(page, 'strip-latex-comments-in-selection') and 'clean' in toast_text(page).lower())

        # Audit arXiv & Journal Submission Readiness (read-only modal + Jump)
        arxiv_doc = r"""\documentclass[11pt,draft]{article}
\usepackage{graphicx}
\usepackage{minted}
\begin{document}
% TODO: fix intro
\todo{check proof}
\includegraphics{/Users/alice/paper/fig1.png}
Some prose % trailing comment
\end{document}
"""
        load_doc(page, arxiv_doc)
        before_ax = src(page)
        check('audit-arxiv-submission-readiness opens modal', run_cmd(page, 'audit-arxiv-submission-readiness'))
        ax_text = page.evaluate("() => { const el = document.querySelector('.pop-arxiv-audit48'); return el ? el.textContent : ''; }")
        check('arXiv audit flags [draft] option', 'draft' in ax_text.lower())
        check(r'arXiv audit flags \todo / TODO markers', 'todo' in ax_text.lower())
        check('arXiv audit flags absolute file path', '/Users/alice/paper/fig1.png' in ax_text)
        check('arXiv audit flags minted -shell-escape', 'minted' in ax_text.lower() and 'shell-escape' in ax_text.lower())
        check(r'arXiv audit flags missing \pdfoutput=1', 'pdfoutput=1' in ax_text)
        check('arXiv audit reports remaining comments count', 'Remaining LaTeX comments' in ax_text)
        ax_jumps = page.evaluate("() => document.querySelectorAll('.pop-arxiv-audit48 .chk-jump').length")
        check('arXiv audit has Jump buttons', ax_jumps >= 5, f'jumps={ax_jumps}')
        page.click('.pop-arxiv-audit48 .chk-jump >> nth=0')
        settle(page, 250)
        check('arXiv audit Jump closes modal', page.evaluate("() => !document.querySelector('.pop-arxiv-audit48')"))
        check('audit-arxiv-submission-readiness is strictly read-only', src(page) == before_ax)

        # Clean arXiv doc
        clean_ax = r"""\pdfoutput=1
\documentclass{article}
\usepackage{graphicx}
\begin{document}
\includegraphics{fig1.png}
Clean submission text.
\end{document}
"""
        load_doc(page, clean_ax)
        check('audit-arxiv-submission-readiness on clean doc succeeds', run_cmd(page, 'audit-arxiv-submission-readiness'))
        check('clean arXiv audit shows ready toast & no modal', 'ready' in toast_text(page).lower() and page.evaluate("() => !document.querySelector('.pop-arxiv-audit48')"))

        # =================================================================================
        # 4. Source-mode verification
        # =================================================================================
        src_doc = r"""\documentclass{article}
\begin{document}
Here: SRC_SPOT
Text % strip me in source mode
\end{document}
"""
        load_doc(page, src_doc)
        check('enter source mode', enter_source(page, 'SRC_SPOT', len('SRC_SPOT')))
        check('insert-matrix-scaffold works in source mode', run_cmd(page, 'insert-matrix-scaffold'))
        check('source mode inserted bmatrix', r'\begin{bmatrix}' in src(page))
        select_source(page, 'Text % strip me in source mode')
        check('strip-latex-comments works in source mode', run_cmd(page, 'strip-latex-comments-in-selection'))
        check('source mode stripped inline comment', '% strip me in source mode' not in src(page))
        leave_source(page)

        check('zero console errors', len(console_errors) == 0, str(console_errors[:3]))
        check('zero page errors', len(page_errors) == 0, str(page_errors[:3]))

        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f'\nSUMMARY: {passed}/{total} passed')
    sys.exit(0 if passed == total else 1)


if __name__ == '__main__':
    main()
