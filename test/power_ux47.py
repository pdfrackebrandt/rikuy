#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 47:
  1. Custom Macros & Preamble Definitions (src/ui/macroergo.js):
     - Extract Selection to \newcommand
     - Expand Custom \newcommand at Caret
     - Audit Custom Macros & Usage (read-only modal)
  2. Cross-References & Label Hygiene (src/ui/refhygiene.js):
     - Upgrade \ref / \eqref to \cref / \Cref
     - Fix Non-Breaking Spaces Before \ref & \cite
     - Audit Label Naming Conventions (read-only modal)
  3. Beamer Presentation Polish (src/ui/slidepolish.js):
     - Insert Beamer Frame Scaffold
     - Toggle [fragile] Option on Enclosing Frame
     - Audit Beamer Frames & Slide Density (read-only modal)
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


def selection_text(page):
    return page.evaluate("""() => {
        const g = window.rikuy;
        const c = g.caretNow && g.caretNow();
        if (!c || c.collapsed) return '';
        return g.src(c.f).slice(Math.min(c.a, c.b), Math.max(c.a, c.b));
    }""")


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
        const s = doc.getValue();
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('source needle not found: ' + needle);
        g.cm.focus();
        doc.setSelection(doc.posFromIndex(i), doc.posFromIndex(i + needle.length));
    }""", needle)
    settle(page, 180)


def leave_source(page):
    if in_source(page):
        key(page, 'Control+Alt+\\', 600)


def close_pop(page):
    page.evaluate("() => { if (window.rikuy.pop) window.rikuy.closePop(); }")
    settle(page, 160)


WAVE47_IDS = [
    'extract-selection-to-newcommand',
    'expand-newcommand-at-caret',
    'audit-custom-macros-and-usage',
    'upgrade-ref-to-cleveref',
    'insert-nonbreaking-space-before-refs',
    'audit-label-naming-conventions',
    'insert-beamer-frame-scaffold',
    'toggle-beamer-fragile-option',
    'audit-beamer-frames-and-density',
]


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me discoverability & zero new keyboard shortcuts ----
        queries = [
            ('extract-selection-to-newcommand', 'Extract Selection to'),
            ('expand-newcommand-at-caret', 'Expand Custom'),
            ('audit-custom-macros-and-usage', 'Audit Custom Macros'),
            ('upgrade-ref-to-cleveref', 'Upgrade \\ref / \\eqref'),
            ('insert-nonbreaking-space-before-refs', 'Fix Non-Breaking Spaces Before'),
            ('audit-label-naming-conventions', 'Audit Label Naming Conventions'),
            ('insert-beamer-frame-scaffold', 'Insert Beamer Frame Scaffold'),
            ('toggle-beamer-fragile-option', 'Toggle [fragile] Option'),
            ('audit-beamer-frames-and-density', 'Audit Beamer Frames & Slide Density'),
        ]
        for cid, q in queries:
            key(page, 'Alt+q', 220)
            page.keyboard.type(q, delay=10)
            settle(page, 180)
            hit = page.evaluate("""(q) => {
                const items = [...document.querySelectorAll('#tm-list .tm-item, .tm-item, [role="option"]')];
                const m = items.find(el => el.textContent && el.textContent.includes(q));
                if (!m) return null;
                const k = m.querySelector('.tm-k, .tm-key, kbd');
                return { text: m.textContent.trim(), keyBadge: k ? k.textContent.trim() : '' };
            }""", q)
            check(f'tellme:{cid}', hit is not None and not hit.get('keyBadge'), str(hit))
            key(page, 'Escape', 140)

        # ---- 1. Custom Macros & Preamble Definitions ----
        macro_doc = (
            "\\documentclass{article}\n"
            "\\usepackage{amsmath}\n"
            "\\newcommand{\\myterm}{equilibrium allocation}\n"
            "\\newcommand{\\pair}[2]{(#1, #2)}\n"
            "\\renewcommand{\\myterm}{Pareto equilibrium}\n"
            "\\providecommand{\\unusedmac}{never called}\n"
            "\\DeclareMathOperator{\\E}{E}\n"
            "\\begin{document}\n"
            "We study the \\myterm{} and compute \\E[X] plus important phrase here and anotherphraseX.\n"
            "\\end{document}\n"
        )
        load_doc(page, macro_doc)

        # 1a. Extract Selection to  \newcommand: no selection -> toast
        put(page, 'important phrase')
        before = src(page)
        run_cmd(page, 'extract-selection-to-newcommand')
        check('extract:no-selection-unchanged', src(page) == before and 'Select' in toast_text(page), toast_text(page))

        # 1b. Extract Selection to  \newcommand: normal selection
        select_range(page, 'important phrase')
        run_cmd(page, 'extract-selection-to-newcommand')
        after1 = src(page)
        check('extract:preamble-def', '\\newcommand{\\customcmd}{important phrase}\n\\begin{document}' in after1)
        check('extract:body-usage', 'plus \\customcmd here' in after1)
        check('extract:selected-usage', selection_text(page).strip() == '\\customcmd', selection_text(page))
        check('extract:undo-single', undo_once(page, before))
        check('extract:redo-single', redo_once(page, after1))

        # 1c. Second extraction picks unique alphabetic name + adds {} before letter
        select_range(page, 'anotherphrase')
        run_cmd(page, 'extract-selection-to-newcommand')
        after2 = src(page)
        check('extract:unique-name', '\\newcommand{\\customcmdA}{anotherphrase}' in after2)
        check('extract:braces-before-letter', '\\customcmdA{}X.' in after2)

        # 1d. Expand Custom  \newcommand at Caret (handles \renewcommand last-wins & strips trailing {})enewcommand last-wins & strips trailing {})
        before_exp = src(page)
        put(page, '\\myterm{}', 2)
        run_cmd(page, 'expand-newcommand-at-caret')
        after_exp = src(page)
        check('expand:zero-arg-and-strip-braces', 'the Pareto equilibrium and compute' in after_exp, after_exp)
        check('expand:undo-single', undo_once(page, before_exp))

        # 1e. Expand DeclareMathOperator
        put(page, '\\E[X]', 1)
        run_cmd(page, 'expand-newcommand-at-caret')
        check('expand:math-operator', '\\operatorname{E}[X]' in src(page))

        # 1f. Skip macro with arguments [2]
        load_doc(page, macro_doc.replace('\\E[X]', '\\pair{a}{b}'))
        before_arg = src(page)
        put(page, '\\pair{a}{b}', 2)
        run_cmd(page, 'expand-newcommand-at-caret')
        check('expand:skips-arg-macro', src(page) == before_arg and 'arguments' in toast_text(page), toast_text(page))

        # 1g. Non-custom macro toast
        put(page, 'We study', 0)
        run_cmd(page, 'expand-newcommand-at-caret')
        check('expand:non-macro-toast', 'caret' in toast_text(page).lower(), toast_text(page))

        # 1h. Audit Custom Macros & Usage modal + Jump
        load_doc(page, macro_doc)
        run_cmd(page, 'audit-custom-macros-and-usage', 350)
        pop_info = page.evaluate("""() => {
            const p = document.querySelector('.pop-macro-audit47');
            if (!p) return null;
            const rows = [...p.querySelectorAll('.chk-row')].map(r => r.textContent.trim());
            return { summary: p.querySelector('.chk-summary')?.textContent || '', rows, jumps: p.querySelectorAll('.chk-jump').length };
        }""")
        check('macro-audit:opens', pop_info is not None and len(pop_info['rows']) == 5, str(pop_info))
        check('macro-audit:flags-unused-and-dup', pop_info and any('UNUSED' in r and 'unusedmac' in r for r in pop_info['rows']) and any('DUPLICATE' in r and 'myterm' in r for r in pop_info['rows']))
        check('macro-audit:jump-buttons', pop_info and pop_info['jumps'] == 5)
        page.click('.pop-macro-audit47 .chk-jump')
        settle(page, 200)
        check('macro-audit:jump-closes-pop', page.evaluate("() => !document.querySelector('.pop-macro-audit47')"))

        # 1i. Audit with zero custom macros -> toast
        load_doc(page, "\\documentclass{article}\n\\begin{document}\nPlain.\n\\end{document}\n")
        run_cmd(page, 'audit-custom-macros-and-usage')
        check('macro-audit:empty-toast', 'No custom macros' in toast_text(page), toast_text(page))

        # ---- 2. Cross-References & Label Hygiene ----
        ref_doc = (
            "\\documentclass{article}\n"
            "\\usepackage{amsmath}\n"
            "\\usepackage{hyperref}\n"
            "\\begin{document}\n"
            "Figure~\\ref{fig:1} shows the trend. See Table~\\ref{tab:1} and Equation~\\eqref{eq:1}.\n"
            "Done! Sec.~\\ref{sec:2} proves Theorem~\\ref{thm:1}.\n"
            "% Figure~\\ref{fig:comment} must be skipped\n"
            "\\begin{verbatim}\n"
            "Table~\\ref{tab:verb}\n"
            "\\end{verbatim}\n"
            "\\end{document}\n"
        )
        load_doc(page, ref_doc)
        before_ref = src(page)
        run_cmd(page, 'upgrade-ref-to-cleveref')
        after_ref = src(page)
        check('cleveref:sentence-start-Cref', '\\Cref{fig:1} shows the trend.' in after_ref)
        check('cleveref:mid-sentence-cref', 'See \\cref{tab:1} and \\cref{eq:1}.' in after_ref)
        check('cleveref:after-bang-Cref', 'Done! \\Cref{sec:2} proves \\cref{thm:1}.' in after_ref)
        check('cleveref:skips-comment', '% Figure~\\ref{fig:comment} must be skipped' in after_ref)
        check('cleveref:skips-verbatim', 'Table~\\ref{tab:verb}' in after_ref)
        check('cleveref:adds-pkg-after-hyperref', '\\usepackage{hyperref}\n\\usepackage{cleveref}\n' in after_ref)
        check('cleveref:undo-single', undo_once(page, before_ref))
        check('cleveref:redo-single', redo_once(page, after_ref))

        # Re-run on already clean doc -> toast
        run_cmd(page, 'upgrade-ref-to-cleveref')
        check('cleveref:already-clean', 'already clean' in toast_text(page).lower(), toast_text(page))

        # 2b. Fix Non-Breaking Spaces Before ef & cite
        nbsp_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "See Figure \\ref{fig:1}, Fig. \\ref{fig:2}, Table \\ref{tab:1}, Equation \\eqref{eq:1}, and Smith \\cite{smith2020} or Jones \\citep[p.~2]{jones2021}.\n"
            "\\begin{itemize}\n"
            "\\item \\ref{sec:1}\n"
            "\\end{itemize}\n"
            "Inline math $x \\ref{eq:1}$ and % Figure \\ref{fig:c}\n"
            "\\verb|Figure \\ref{fig:v}|\n"
            "\\end{document}\n"
        )
        load_doc(page, nbsp_doc)
        before_nbsp = src(page)
        run_cmd(page, 'insert-nonbreaking-space-before-refs')
        after_nbsp = src(page)
        check('nbsp:replaces-words-and-abbrev',
              'Figure~\\ref{fig:1}, Fig.~\\ref{fig:2}, Table~\\ref{tab:1}, Equation~\\eqref{eq:1}, and Smith~\\cite{smith2020} or Jones~\\citep[p.~2]{jones2021}.' in after_nbsp,
              after_nbsp)
        check('nbsp:skips-item-macro', '\\item \\ref{sec:1}' in after_nbsp)
        check('nbsp:skips-math-comment-verb', '$x \\ref{eq:1}$' in after_nbsp and '% Figure \\ref{fig:c}' in after_nbsp and '\\verb|Figure \\ref{fig:v}|' in after_nbsp)
        check('nbsp:undo-single', undo_once(page, before_nbsp))

        # Re-run on clean
        redo_once(page, after_nbsp)
        run_cmd(page, 'insert-nonbreaking-space-before-refs')
        check('nbsp:already-clean', 'already clean' in toast_text(page).lower(), toast_text(page))

        # 2c. Audit Label Naming Conventions modal + Jump
        label_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "\\section{Intro}\n\\label{sec:intro}\n"
            "\\section{Dup}\n\\label{sec:dup}\n"
            "\\subsection{Again}\n\\label{sec:dup}\n"
            "\\begin{figure}\n\\label{tab:wrongfig}\n\\end{figure}\n"
            "\\begin{equation}\n x = 1 \\label{unprefixedeq}\n\\end{equation}\n"
            "\\begin{theorem}\n\\label{thm:main}\n\\end{theorem}\n"
            "\\end{document}\n"
        )
        load_doc(page, label_doc)
        run_cmd(page, 'audit-label-naming-conventions', 350)
        lbl_pop = page.evaluate("""() => {
            const p = document.querySelector('.pop-label-audit47');
            if (!p) return null;
            return {
                summary: p.querySelector('.chk-summary')?.textContent || '',
                rows: [...p.querySelectorAll('.chk-row')].map(r => r.textContent.trim()),
                jumps: p.querySelectorAll('.chk-jump').length,
            };
        }""")
        check('label-audit:opens', lbl_pop is not None and len(lbl_pop['rows']) == 6, str(lbl_pop))
        check('label-audit:flags-dup', lbl_pop and any('DUPLICATE' in r and 'sec:dup' in r for r in lbl_pop['rows']))
        check('label-audit:flags-mismatch', lbl_pop and any('MISMATCH' in r and 'tab:wrongfig' in r for r in lbl_pop['rows']))
        check('label-audit:flags-unprefixed', lbl_pop and any('UNPREFIXED' in r and 'unprefixedeq' in r for r in lbl_pop['rows']))
        check('label-audit:ok-labels', lbl_pop and any('sec:intro' in r and 'OK' in r for r in lbl_pop['rows']) and any('thm:main' in r and 'OK' in r for r in lbl_pop['rows']))
        page.click('.pop-label-audit47 .chk-jump')
        settle(page, 200)
        check('label-audit:jump-works', page.evaluate("() => !document.querySelector('.pop-label-audit47')"))

        # ---- 3. Beamer Presentation Polish ----
        beamer_doc = (
            "\\documentclass{beamer}\n"
            "\\begin{document}\n"
            "Intro line.\n"
            "\\begin{frame}{Plain Slide}\n"
            "Hello world.\n"
            "\\end{frame}\n"
            "\\begin{frame}[t]{Top Slide}\n"
            "  \\begin{verbatim}\n"
            "  code()\n"
            "  \\end{verbatim}\n"
            "\\end{frame}\n"
            "\\begin{frame}[fragile]{Safe Code Slide}\n"
            "  \\verb|ok|\n"
            "\\end{frame}\n"
            "\\begin{frame}{Dense Slide}\n"
            "  \\begin{itemize}\n"
            "    \\item one \\item two \\item three \\item four \\item five \\item six \\item seven\n"
            "  \\end{itemize}\n"
            "\\end{frame}\n"
            "\\end{document}\n"
        )
        load_doc(page, beamer_doc)

        # 3a. Insert Beamer Frame Scaffold (no selection)
        before_fr = src(page)
        put(page, 'Intro line.', len('Intro line.'))
        run_cmd(page, 'insert-beamer-frame-scaffold')
        after_fr = src(page)
        check('beamer-scaffold:inserts', '\\begin{frame}[t]{Frame Title}' in after_fr and '\\begin{itemize}' in after_fr and '\\end{frame}' in after_fr)
        check('beamer-scaffold:selects-title', selection_text(page) == 'Frame Title', selection_text(page))
        check('beamer-scaffold:undo-single', undo_once(page, before_fr))

        # 3b. Insert Beamer Frame Scaffold wrapping selection
        select_range(page, 'Intro line.')
        run_cmd(page, 'insert-beamer-frame-scaffold')
        after_wrap = src(page)
        check('beamer-scaffold:wraps-selection', '\\begin{frame}[t]{Frame Title}\nIntro line.\n\\end{frame}' in after_wrap)
        check('beamer-scaffold:wrap-selects-title', selection_text(page) == 'Frame Title', selection_text(page))
        check('beamer-scaffold:wrap-undo-single', undo_once(page, before_fr))

        # 3c. Toggle [fragile] on egin{frame} -> [fragile] -> plain
        put(page, 'Hello world.', 2)
        run_cmd(page, 'toggle-beamer-fragile-option')
        s1 = src(page)
        check('fragile:add-plain', '\\begin{frame}[fragile]{Plain Slide}' in s1)
        check('fragile:undo-single', undo_once(page, before_fr))
        redo_once(page, s1)
        put(page, 'Hello world.', 2)
        run_cmd(page, 'toggle-beamer-fragile-option')
        check('fragile:remove-plain', '\\begin{frame}{Plain Slide}' in src(page))

        # 3d. Toggle [fragile] on egin{frame}[t] -> [t,fragile] -> [t]
        put(page, 'code()', 1)
        run_cmd(page, 'toggle-beamer-fragile-option')
        check('fragile:add-with-opt', '\\begin{frame}[t,fragile]{Top Slide}' in src(page))
        put(page, 'code()', 1)
        run_cmd(page, 'toggle-beamer-fragile-option')
        check('fragile:remove-with-opt', '\\begin{frame}[t]{Top Slide}' in src(page))

        # 3e. Toggle [fragile] outside frame -> helpful toast
        put(page, 'Intro line.', 1)
        run_cmd(page, 'toggle-beamer-fragile-option')
        check('fragile:outside-toast', 'frame' in toast_text(page).lower(), toast_text(page))

        # 3f. Audit Beamer Frames & Slide Density modal + Jump
        load_doc(page, beamer_doc)
        run_cmd(page, 'audit-beamer-frames-and-density', 350)
        b_pop = page.evaluate("""() => {
            const p = document.querySelector('.pop-beamer-audit47');
            if (!p) return null;
            return {
                summary: p.querySelector('.chk-summary')?.textContent || '',
                rows: [...p.querySelectorAll('.chk-row')].map(r => r.textContent.trim()),
                jumps: p.querySelectorAll('.chk-jump').length,
            };
        }""")
        check('beamer-audit:opens', b_pop is not None and len(b_pop['rows']) == 4, str(b_pop))
        check('beamer-audit:flags-missing-fragile', b_pop and any('Top Slide' in r and 'MISSING [fragile]' in r for r in b_pop['rows']))
        check('beamer-audit:safe-fragile-clean', b_pop and any('Safe Code Slide' in r and 'MISSING [fragile]' not in r for r in b_pop['rows']))
        check('beamer-audit:flags-overcrowded', b_pop and any('Dense Slide' in r and 'OVERCROWDED' in r for r in b_pop['rows']))
        page.click('.pop-beamer-audit47 .chk-jump')
        settle(page, 200)
        check('beamer-audit:jump-works', page.evaluate("() => !document.querySelector('.pop-beamer-audit47')"))

        # ---- 4. Source mode verification ----
        load_doc(page, macro_doc)
        ok_src = enter_source(page, 'important phrase')
        check('source:entered', ok_src)
        select_source(page, 'important phrase')
        run_cmd(page, 'extract-selection-to-newcommand')
        check('source:extract-works', '\\newcommand{\\customcmd}{important phrase}' in src(page) and 'plus \\customcmd here' in src(page))
        leave_source(page)

        # ---- 5. Zero console/page errors ----
        check('no-console-errors', len(console_errors) == 0, str(console_errors))
        check('no-page-errors', len(page_errors) == 0, str(page_errors))

        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f'\nSUMMARY: {passed}/{total} passed')
    sys.exit(0 if passed == total else 1)


if __name__ == '__main__':
    main()
