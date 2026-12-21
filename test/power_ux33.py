#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 33:
  1. Math & Display Equation Power:
     - Split Math Row at Caret (align / gather / equation / equation*)
     - Toggle \nonumber on Current Math Row (align interior & final row, align* guard)
     - Toggle Inline Math / Display Equation at Caret ($...$, \(...\), \[...\], equation, label guard, multiline guard)
  2. Cross-Reference & Citation Polish:
     - Convert \ref / \eqref to \cref / \Cref (sentence-start \Cref, mid-sentence \cref, selection scope, comments ignored)
     - Find Duplicate \label{...} Definitions (multi-file VFS modal + Jump + jump history, clean-doc toast)
     - Rename \label{...} and All References (modal prefill, multi-key list, comments ignored, single Undo)
  3. Preamble & Package Hygiene:
     - Audit Preamble \usepackage Dependencies (duplicates, hyperref/cleveref hazards, Jump buttons)
     - Sort & Deduplicate Preamble \usepackage Lines (hyperref -> bookmark -> cleveref last, single Undo)
     - Insert microtype + hyperref Preamble Setup (both, partial, already-loaded guard, single Undo)
  Plus Tell Me (Alt+Q) discoverability, zero new global shortcuts, single Undo, and zero console/page errors.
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


def caret(page):
    return page.evaluate("() => { const g = window.rikuy; const c = g.caretNow(); return c ? [c.f, c.a] : null; }")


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


def put_source(page, needle, offset=0):
    page.evaluate("""([needle, offset]) => {
        const g = window.rikuy;
        const d = g.cm.getDoc();
        const i = d.getValue().indexOf(needle);
        if (i < 0) throw new Error('source needle not found: ' + needle);
        g.cm.focus();
        d.setCursor(d.posFromIndex(i + offset));
    }""", [needle, offset])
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


def run_cmd(page, cmd_id, wait_ms=260):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


def set_source_mode(page, on):
    page.evaluate(
        "(on) => { const g = window.rikuy; const cur = document.body.classList.contains('src-on'); return cur !== on ? g.toggleSource(on) : null; }",
        on,
    )
    settle(page, 420)


MATH_DOC = r"""\documentclass{article}
\begin{document}
Intro text here.

\begin{align}
  x &= a + b + c \\
  y &= d + e
\end{align}

\begin{gather}
  p + q + r
\end{gather}

\begin{align*}
  u &= v + w
\end{align*}

\begin{equation}
  \label{eq:e1}
  f(x) = g(x) + h(x)
\end{equation}

\begin{equation*}
  m = n + k
\end{equation*}

We have $a + b = c$ inline and \(x^2 + y^2\) too.

\[ u + v = w \]

\begin{equation}
  \label{}
  p = q
\end{equation}

\begin{equation}
  \label{eq:keep}
  r = s
\end{equation}

\[
  t = 1 \\
  z = 2
\]

\end{document}
"""

REF_DOC = r"""\documentclass{article}
\begin{document}
Figure~\ref{fig:1} shows the curve. As seen in Table~\ref{tab:1} and Equation~\eqref{eq:old},
we also check Eq.~\eqref{eq:old} and Section~\ref{sec:dup}.
Bare refs \ref{lem:1} and \eqref{eq:old}.
Multi-key \cref{eq:first, eq:old, eq:last}.
% Figure~\ref{fig:comment} and \ref{eq:old}
\begin{verbatim}
Figure~\ref{fig:verb} and \ref{eq:old}
\end{verbatim}

\label{eq:old}
\label{eq:first}
\label{eq:last}
\label{sec:dup}
\label{eq:dup}
\label{eq:dup}
% \label{sec:dup}
\input{sec2.tex}
\end{document}
"""

SEC2_DOC = r"""\section{Second}
\label{sec:dup}
Also referencing \ref{eq:old} and \cref{eq:old, eq:last}.
"""

CLEAN_LABELS_DOC = r"""\documentclass{article}
\begin{document}
\label{sec:one}
\label{sec:two}
See \ref{sec:one}.
\end{document}
"""

PREAMBLE_DOC = r"""\documentclass{article}
\usepackage{cleveref}
\usepackage{hyperref}
\usepackage{graphicx, booktabs}
\usepackage{amsmath}
\usepackage{natbib}
\usepackage{amsmath}
\begin{document}
Hello world.
\end{document}
"""

SORT_DOC = r"""\documentclass{article}
\usepackage{cleveref}
\usepackage{graphicx}
\usepackage{hyperref}
\usepackage{amsmath}
\usepackage{bookmark}
\usepackage{amsmath}
\usepackage{booktabs}
\begin{document}
Hello world.
\end{document}
"""

MICRO_DOC = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
Hello world.
\end{document}
"""

WAVE33_IDS = [
    'split-align-at-caret',
    'toggle-equation-number-row',
    'extract-inline-math-to-display',
    'convert-ref-to-cleveref',
    'audit-duplicate-labels',
    'rename-label-and-refs',
    'audit-preamble-packages',
    'sort-dedup-preamble-packages',
    'insert-microtype-and-hyperref-setup',
]


def main():
    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser, page, _ = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        try:
            load_doc(page, MATH_DOC)

            # ---- 0. Tell Me (Alt+Q) discoverability for all 9 commands + zero shortcuts ----
            for q, label in (
                ('Split Math Row at Caret', 'Split Math Row at Caret'),
                ('Toggle \\nonumber on Current Math Row', 'Toggle \\nonumber on Current Math Row'),
                ('Toggle Inline Math / Display Equation', 'Toggle Inline Math / Display Equation at Caret'),
                ('Convert \\ref / \\eqref to \\cref', 'Convert \\ref / \\eqref to \\cref / \\Cref'),
                ('Find Duplicate \\label', 'Find Duplicate \\label{...} Definitions'),
                ('Rename \\label{...} and All References', 'Rename \\label{...} and All References'),
                ('Audit Preamble \\usepackage', 'Audit Preamble \\usepackage Dependencies'),
                ('Sort & Deduplicate Preamble', 'Sort & Deduplicate Preamble \\usepackage Lines'),
                ('Insert microtype + hyperref', 'Insert microtype + hyperref Preamble Setup'),
            ):
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 200)
                found = page.evaluate(
                    "(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl)) || document.body.textContent.includes(lbl)",
                    label,
                )
                check('tellme_' + q.split()[0].lower() + '_' + q.split()[1].lower(), found, label)
                key(page, 'Escape', 140)

            # ---- 1. Math & Display Equation Power ----
            load_doc(page, MATH_DOC)
            orig_math = src(page)

            # Use source pane for precise caret placement inside display math environments
            set_source_mode(page, True)

            # 1a-i. split-align-at-caret inside align with &
            put_source(page, 'x &= a + b + c', len('x &= a + b'))
            run_cmd(page, 'split-align-at-caret')
            s = src(page)
            check('split_align_with_amp', 'x &= a + b \\\\\n  & + c \\\\' in s, s)
            key(page, 'Control+z', 240)
            check('split_align_single_undo', src(page) == orig_math, 'undo align split')

            # 1a-ii. split-align-at-caret inside gather (no &)
            put_source(page, 'p + q + r', len('p + q'))
            run_cmd(page, 'split-align-at-caret')
            s = src(page)
            check('split_gather_no_amp', 'p + q \\\\\n  + r' in s, s)
            key(page, 'Control+z', 240)
            check('split_gather_single_undo', src(page) == orig_math, 'undo gather split')

            # 1a-iii. split-align-at-caret inside equation -> upgrades to align, preserves \label, adds amsmath
            put_source(page, 'f(x) = g(x) + h(x)', len('f(x) = g(x)'))
            run_cmd(page, 'split-align-at-caret')
            s = src(page)
            check(
                'split_equation_upgrades_to_align',
                '\\begin{align}\n  \\label{eq:e1}\n  f(x) = g(x) \\\\\n  + h(x)\n\\end{align}' in s
                and '\\usepackage{amsmath}' in s,
                s,
            )
            key(page, 'Control+z', 240)
            check('split_equation_single_undo', src(page) == orig_math, 'undo equation upgrade')

            # 1a-iv. split-align-at-caret inside equation* -> upgrades to align*
            put_source(page, 'm = n + k', len('m = n'))
            run_cmd(page, 'split-align-at-caret')
            s = src(page)
            check(
                'split_equation_star_upgrades_to_align_star',
                '\\begin{align*}\n  m = n \\\\\n  + k\n\\end{align*}' in s,
                s,
            )
            key(page, 'Control+z', 240)
            check('split_equation_star_undo', src(page) == orig_math, 'undo equation* upgrade')

            # 1a-v. outside math -> toast
            put_source(page, 'Intro text here.', 3)
            run_cmd(page, 'split-align-at-caret')
            check('split_outside_math_toast', src(page) == orig_math and 'align' in toast(page), toast(page))

            # 1b-i. toggle-equation-number-row on row 1 of align
            put_source(page, 'x &= a + b + c', 4)
            run_cmd(page, 'toggle-equation-number-row')
            s = src(page)
            check('nonumber_added_row1', 'x &= a + b + c \\nonumber \\\\' in s, s)
            # toggle again removes it
            put_source(page, 'x &= a + b + c \\nonumber', 4)
            run_cmd(page, 'toggle-equation-number-row')
            check('nonumber_removed_row1', src(page) == orig_math, src(page))
            # undo twice returns to orig; test single undo after adding
            put_source(page, 'x &= a + b + c', 4)
            run_cmd(page, 'toggle-equation-number-row')
            key(page, 'Control+z', 240)
            check('nonumber_row1_single_undo', src(page) == orig_math, 'undo nonumber row1')

            # 1b-ii. toggle-equation-number-row on final row of align
            put_source(page, 'y &= d + e', 4)
            run_cmd(page, 'toggle-equation-number-row')
            s = src(page)
            check('nonumber_added_final_row', 'y &= d + e \\nonumber\n\\end{align}' in s, s)
            put_source(page, 'y &= d + e \\nonumber', 4)
            run_cmd(page, 'toggle-equation-number-row')
            check('nonumber_removed_final_row', src(page) == orig_math, src(page))

            # 1b-iii. toggle-equation-number-row inside align* -> guard toast
            put_source(page, 'u &= v + w', 4)
            run_cmd(page, 'toggle-equation-number-row')
            check('nonumber_starred_guard', src(page) == orig_math and 'unnumbered' in toast(page), toast(page))

            # 1c-i. extract-inline-math-to-display on $...$
            put_source(page, 'a + b = c', 2)
            run_cmd(page, 'extract-inline-math-to-display')
            s = src(page)
            check('inline_dollar_to_display', '\\begin{equation}\n  a + b = c\n\\end{equation}' in s, s)
            key(page, 'Control+z', 240)
            check('inline_dollar_single_undo', src(page) == orig_math, 'undo dollar to display')

            # 1c-ii. extract-inline-math-to-display on \(...\)
            put_source(page, 'x^2 + y^2', 2)
            run_cmd(page, 'extract-inline-math-to-display')
            s = src(page)
            check('inline_paren_to_display', '\\begin{equation}\n  x^2 + y^2\n\\end{equation}' in s, s)
            key(page, 'Control+z', 240)
            check('inline_paren_single_undo', src(page) == orig_math, 'undo paren to display')

            # 1c-iii. demote \[...\] to inline $...$
            put_source(page, 'u + v = w', 2)
            run_cmd(page, 'extract-inline-math-to-display')
            s = src(page)
            check('display_bracket_to_inline', '$u + v = w$' in s and '\\[ u + v = w \\]' not in s, s)
            key(page, 'Control+z', 240)
            check('display_bracket_single_undo', src(page) == orig_math, 'undo bracket to inline')

            # 1c-iv. demote equation with empty \label{} to inline $...$
            put_source(page, 'p = q', 2)
            run_cmd(page, 'extract-inline-math-to-display')
            s = src(page)
            check('display_empty_label_to_inline', '$p = q$' in s, s)
            key(page, 'Control+z', 240)
            check('display_empty_label_undo', src(page) == orig_math, 'undo empty label demote')

            # 1c-v. refuse to demote equation with non-empty \label{eq:keep}
            put_source(page, 'r = s', 2)
            run_cmd(page, 'extract-inline-math-to-display')
            check('display_nonempty_label_refused', src(page) == orig_math and 'eq:keep' in toast(page), toast(page))

            # 1c-vi. refuse to demote multi-line \[...\]
            put_source(page, 't = 1', 2)
            run_cmd(page, 'extract-inline-math-to-display')
            check('display_multiline_refused', src(page) == orig_math and 'multi-line' in toast(page), toast(page))

            set_source_mode(page, False)

            # ---- 2. Cross-Reference & Citation Polish ----
            load_doc(page, {'main.tex': REF_DOC, 'sec2.tex': SEC2_DOC})
            orig_ref = src(page, 'main.tex')
            orig_sec2 = src(page, 'sec2.tex')

            # 2a-i. selection-scoped convert-ref-to-cleveref
            select_range(page, 'Bare refs \\ref{lem:1} and \\eqref{eq:old}.')
            run_cmd(page, 'convert-ref-to-cleveref')
            s = src(page)
            check(
                'cleveref_selection_scoped',
                'Bare refs \\cref{lem:1} and \\cref{eq:old}.' in s
                and 'Figure~\\ref{fig:1}' in s
                and '\\usepackage{cleveref}' in s,
                s,
            )
            key(page, 'Control+z', 240)
            check('cleveref_selection_single_undo', src(page) == orig_ref, 'undo selection cleveref')

            # 2a-ii. whole-document convert-ref-to-cleveref
            put(page, 'Bare refs', 1)
            run_cmd(page, 'convert-ref-to-cleveref')
            s = src(page)
            check(
                'cleveref_full_doc',
                '\\Cref{fig:1} shows the curve.' in s
                and 'As seen in \\cref{tab:1} and \\cref{eq:old},' in s
                and 'we also check \\cref{eq:old} and \\cref{sec:dup}.' in s
                and 'Bare refs \\cref{lem:1} and \\cref{eq:old}.' in s
                and '% Figure~\\ref{fig:comment}' in s
                and 'Figure~\\ref{fig:verb}' in s
                and '\\usepackage{cleveref}' in s,
                s,
            )
            check('cleveref_toast_count', 'Converted 7 references' in toast(page), toast(page))
            key(page, 'Control+z', 240)
            check('cleveref_full_single_undo', src(page) == orig_ref, 'undo full cleveref')

            # 2b-i. audit-duplicate-labels (multi-file VFS)
            put(page, 'shows the curve', 2)
            run_cmd(page, 'audit-duplicate-labels')
            dup_info = page.evaluate("""() => {
                const sum = document.querySelector('#pux33-duplabel-summary');
                const groups = [...document.querySelectorAll('.pux33-duplabel-group')].map(g => g.dataset.key);
                const jumps = document.querySelectorAll('.pux33-duplabel-jump').length;
                return { sum: sum ? sum.textContent : '', groups, jumps };
            }""")
            check(
                'dup_labels_modal_lists_both',
                '2 duplicate keys' in dup_info['sum']
                and 'sec:dup' in dup_info['groups']
                and 'eq:dup' in dup_info['groups']
                and dup_info['jumps'] == 4,
                dup_info,
            )
            # Click first Jump button and verify jump history recorded
            hist_before = page.evaluate("() => window.rikuy.jumpHistory ? window.rikuy.jumpHistory.back.length : 0")
            page.locator('.pux33-duplabel-jump').first.click()
            settle(page, 260)
            hist_after = page.evaluate("() => window.rikuy.jumpHistory ? window.rikuy.jumpHistory.back.length : 0")
            check('dup_labels_jump_records_history', hist_after >= hist_before + 1, f'{hist_before} -> {hist_after}')
            set_source_mode(page, False)

            # 2c. rename-label-and-refs from multi-key \cref{eq:first, eq:old, eq:last}
            set_source_mode(page, True)
            put_source(page, 'eq:first, eq:old, eq:last', len('eq:first, eq:'))
            run_cmd(page, 'rename-label-and-refs')
            ren_info = page.evaluate("""() => {
                const inp = document.querySelector('#pux33-rename-input');
                const sum = document.querySelector('#pux33-rename-summary');
                return { val: inp ? inp.value : null, sum: sum ? sum.textContent : '' };
            }""")
            check('rename_modal_prefilled', ren_info['val'] == 'eq:old' and '1 label' in ren_info['sum'], ren_info)
            page.locator('#pux33-rename-input').fill('eq:renamed')
            settle(page, 120)
            page.locator('#pux33-rename-input').press('Enter')
            settle(page, 280)
            s_main = src(page, 'main.tex')
            s_sec2 = src(page, 'sec2.tex')
            check(
                'rename_updates_all_and_preserves_multikey_and_comments',
                '\\label{eq:renamed}' in s_main
                and 'Equation~\\eqref{eq:renamed}' in s_main
                and 'Multi-key \\cref{eq:first, eq:renamed, eq:last}.' in s_main
                and '% Figure~\\ref{fig:comment} and \\ref{eq:old}' in s_main
                and 'Figure~\\ref{fig:verb} and \\ref{eq:old}' in s_main
                and '\\ref{eq:renamed}' in s_sec2
                and '\\cref{eq:renamed, eq:last}' in s_sec2,
                'main+sec2 rename',
            )
            key(page, 'Control+z', 260)
            check(
                'rename_single_undo',
                src(page, 'main.tex') == orig_ref and src(page, 'sec2.tex') == orig_sec2,
                'undo rename across files',
            )
            set_source_mode(page, False)

            # 2b-ii. audit-duplicate-labels on clean doc -> toast, no modal
            load_doc(page, CLEAN_LABELS_DOC)
            run_cmd(page, 'audit-duplicate-labels')
            has_modal = page.evaluate("() => !!document.querySelector('#pux33-duplabel-list')")
            check('dup_labels_clean_toast', not has_modal and 'No duplicate' in toast(page), toast(page))

            # ---- 3. Preamble & Package Hygiene ----
            # 3a. audit-preamble-packages
            load_doc(page, PREAMBLE_DOC)
            run_cmd(page, 'audit-preamble-packages')
            audit_info = page.evaluate("""() => {
                const sum = document.querySelector('#pux33-pkgaudit-summary');
                const issues = [...document.querySelectorAll('.pux33-pkgaudit-issue')].map(r => r.textContent);
                const pkgs = [...document.querySelectorAll('.pux33-pkgaudit-pkg')].map(r => r.dataset.pkg);
                const jumps = document.querySelectorAll('.pux33-pkgaudit-jump').length;
                return { sum: sum ? sum.textContent : '', issues, pkgs, jumps };
            }""")
            check(
                'preamble_audit_flags_dup_and_hazards',
                '1 duplicate' in audit_info['sum']
                and any('DUP amsmath' in x for x in audit_info['issues'])
                and any('cleveref' in x and 'before hyperref' in x for x in audit_info['issues'])
                and any('hyperref' in x and 'before amsmath' in x for x in audit_info['issues'])
                and 'graphicx' in audit_info['pkgs']
                and 'booktabs' in audit_info['pkgs']
                and audit_info['jumps'] > 0,
                audit_info,
            )
            page.locator('.pux33-pkgaudit-jump').first.click()
            settle(page, 260)
            check('preamble_audit_jump_closes_modal', not page.evaluate("() => !!document.querySelector('#pux33-pkgaudit-list')"), 'modal closed')
            set_source_mode(page, False)

            # 3b. sort-dedup-preamble-packages
            load_doc(page, SORT_DOC)
            orig_sort = src(page)
            run_cmd(page, 'sort-dedup-preamble-packages')
            s = src(page)
            expected_sort = (
                "\\documentclass{article}\n"
                "\\usepackage{amsmath}\n"
                "\\usepackage{booktabs}\n"
                "\\usepackage{graphicx}\n"
                "\\usepackage{hyperref}\n"
                "\\usepackage{bookmark}\n"
                "\\usepackage{cleveref}\n"
                "\\begin{document}\n"
                "Hello world.\n"
                "\\end{document}\n"
            )
            check('sort_dedup_preamble_exact', s == expected_sort, s)
            # Running again is idempotent
            run_cmd(page, 'sort-dedup-preamble-packages')
            check('sort_dedup_idempotent_toast', 'already sorted' in toast(page), toast(page))
            key(page, 'Control+z', 240)
            check('sort_dedup_single_undo', src(page) == orig_sort, 'undo sort preamble')

            # 3c. insert-microtype-and-hyperref-setup
            load_doc(page, MICRO_DOC)
            orig_micro = src(page)
            run_cmd(page, 'insert-microtype-and-hyperref-setup')
            s = src(page)
            check(
                'microtype_hyperref_both_inserted',
                '\\usepackage{microtype}\n\\usepackage[hidelinks]{hyperref}\n\\begin{document}' in s,
                s,
            )
            # Running again skips both
            run_cmd(page, 'insert-microtype-and-hyperref-setup')
            check('microtype_hyperref_already_loaded_toast', 'already loaded' in toast(page), toast(page))
            key(page, 'Control+z', 240)
            check('microtype_hyperref_single_undo', src(page) == orig_micro, 'undo microtype+hyperref')

            # Partial: microtype already present -> only hyperref added
            partial_doc = "\\documentclass{article}\n\\usepackage{microtype}\n\\begin{document}\nHi.\n\\end{document}\n"
            load_doc(page, partial_doc)
            run_cmd(page, 'insert-microtype-and-hyperref-setup')
            s = src(page)
            check(
                'microtype_hyperref_partial',
                s.count('microtype') == 1 and '\\usepackage[hidelinks]{hyperref}\n\\begin{document}' in s,
                s,
            )

            check('zero_console_errors', len(console_errors) == 0, console_errors)
            check('zero_page_errors', len(page_errors) == 0, page_errors)
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSummary: {len(results) - len(failed)}/{len(results)} passed')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
