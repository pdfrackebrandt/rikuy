#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 57:
  1. Multi-file project & \input/\include hygiene (src/ui/projfiles57.js):
     - Insert \input{...} Directive
     - Toggle \input / \include Directive
     - Audit Project \input & \include Tree (read-only modal)
  2. Algorithms, pseudocode & code-listing ergonomics (src/ui/algocode57.js):
     - Insert Algorithmic Pseudocode Scaffold
     - Insert Code Listing (lstlisting) Block
     - Audit Code Listings & Algorithm Blocks (read-only modal)
  3. Cross-reference & citation style hygiene (src/ui/refstyle57.js):
     - Normalize Reference Prefixes to \cref / \Cref
     - Cycle \cite / \citep / \citet Style
     - Audit Reference & Citation Style Consistency (read-only modal)
  Plus Tell Me (Alt+Q) discoverability, zero new keyboard shortcuts, single Undo/Redo,
  source-mode edits, and zero console/page errors.
"""
import os
import re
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
        if (i < 0) throw new Error('source needle not found: ' + needle);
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


def pop_info(page, cls):
    return page.evaluate("""(cls) => {
        const p = document.querySelector('.' + cls);
        if (!p) return null;
        return {
            summary: p.querySelector('.chk-summary')?.textContent || '',
            rows: [...p.querySelectorAll('.chk-row')].map(r => r.textContent.trim()),
            jumps: p.querySelectorAll('.chk-jump').length,
        };
    }""", cls)


WAVE57_IDS = [
    'insert-input-or-include-directive',
    'convert-input-to-include-or-vice-versa',
    'audit-project-input-and-include-tree',
    'insert-algorithmic-pseudocode-scaffold',
    'insert-code-listing-block-scaffold',
    'audit-listings-and-algorithms',
    'normalize-ref-prefixes-to-cleveref',
    'toggle-cite-to-citep-or-citet',
    'audit-ref-and-cite-style-consistency',
]


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new shortcuts ----
        queries = [
            ('insert-input-or-include-directive', 'Insert \\input{...} Directive'),
            ('convert-input-to-include-or-vice-versa', 'Toggle \\input / \\include Directive'),
            ('audit-project-input-and-include-tree', 'Audit Project \\input & \\include Tree'),
            ('insert-algorithmic-pseudocode-scaffold', 'Insert Algorithmic Pseudocode Scaffold'),
            ('insert-code-listing-block-scaffold', 'Insert Code Listing (lstlisting) Block'),
            ('audit-listings-and-algorithms', 'Audit Code Listings & Algorithm Blocks'),
            ('normalize-ref-prefixes-to-cleveref', 'Normalize Reference Prefixes to \\cref / \\Cref'),
            ('toggle-cite-to-citep-or-citet', 'Cycle \\cite / \\citep / \\citet Style'),
            ('audit-ref-and-cite-style-consistency', 'Audit Reference & Citation Style Consistency'),
        ]
        for cid, q in queries:
            key(page, 'Alt+q', 220)
            page.keyboard.type(q, delay=6)
            settle(page, 200)
            hit = page.evaluate("""(q) => {
                const items = [...document.querySelectorAll('#tm-list .tm-item, .tm-item, [role="option"]')];
                const m = items.find(el => el.textContent && el.textContent.includes(q));
                if (!m) return null;
                const k = m.querySelector('.tm-k, .tm-key, kbd');
                return { text: m.textContent.trim(), keyBadge: k ? k.textContent.trim() : '' };
            }""", q)
            check('tellme:discover:' + cid, hit is not None and not hit.get('keyBadge'), str(hit))
            key(page, 'Escape', 140)

        cmd_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'cmd', 'powerux57.js')).read()
        ids_in_src = re.findall(r"id: '([^']+)'", cmd_src)
        check('tellme:all-registered-once', sorted(ids_in_src) == sorted(WAVE57_IDS), str(ids_in_src))
        check('tellme:zero-new-shortcuts', 'keys:' not in cmd_src and 'keysMac' not in cmd_src and 'keysQuiet' not in cmd_src)

        # ---- 1a. Insert \input{...} Directive ----
        # Case 1: unreferenced .tex files in project
        multi_doc = {
            'main.tex': (
                "\\documentclass{article}\n"
                "\\begin{document}\n"
                "\\input{sections/alpha}\n"
                "Anchor here.\n"
                "\\end{document}\n"
            ),
            'sections/alpha.tex': "Alpha text.\n",
            'sections/beta.tex': "Beta text.\n",
            'refs.bib': "@article{k, title={T}}\n",
        }
        load_doc(page, multi_doc)
        before = src(page)
        put(page, 'Anchor here.', len('Anchor here.'))
        run_cmd(page, 'insert-input-or-include-directive')
        after = src(page)
        check('input:picks-unreferenced-tex', '\\input{sections/beta}' in after, after)
        check('input:undo-single', undo_once(page, before))
        check('input:redo-single', redo_once(page, after))

        # Case 2: no unreferenced .tex files -> placeholder selected
        single_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "Placeholder spot.\n"
            "\\end{document}\n"
        )
        load_doc(page, single_doc)
        before = src(page)
        put(page, 'Placeholder spot.', len('Placeholder spot.'))
        run_cmd(page, 'insert-input-or-include-directive')
        after = src(page)
        check('input:placeholder-inserted', '\\input{sections/new-section}' in after, after)
        check('input:placeholder-undo-single', undo_once(page, before))
        # In source mode, placeholder target is selected for immediate typing
        enter_source(page, 'Placeholder spot.', len('Placeholder spot.'))
        run_cmd(page, 'insert-input-or-include-directive')
        cm_sel = page.evaluate("() => window.rikuy.cm ? window.rikuy.cm.getDoc().getSelection() : ''")
        check('input:placeholder-selected-source', cm_sel == 'sections/new-section', cm_sel)
        leave_source(page)

        # ---- 1b. Toggle \input / \include Directive ----
        inc_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "\\input{sections/intro.tex}\n"
            "\\include{sections/methods}\n"
            "Plain prose line.\n"
            "\\end{document}\n"
        )
        load_doc(page, inc_doc)
        before = src(page)
        put(page, '\\input{sections/intro.tex}', 3)
        run_cmd(page, 'convert-input-to-include-or-vice-versa')
        after = src(page)
        check('toggle-inc:input-to-include-strips-tex', '\\include{sections/intro}' in after and 'intro.tex' not in after, after)
        check('toggle-inc:undo-single', undo_once(page, before))
        check('toggle-inc:redo-single', redo_once(page, after))

        # Toggle selection with both directives in source mode
        load_doc(page, inc_doc)
        enter_source(page, '\\input{sections/intro.tex}', 0)
        select_source(page, '\\input{sections/intro.tex}\n\\include{sections/methods}')
        run_cmd(page, 'convert-input-to-include-or-vice-versa')
        s_after = src(page)
        check('toggle-inc:selection-both-source', '\\include{sections/intro}' in s_after and '\\input{sections/methods}' in s_after, s_after)
        leave_source(page)

        # Toast when none found
        load_doc(page, inc_doc)
        put(page, 'Plain prose line.', 2)
        run_cmd(page, 'convert-input-to-include-or-vice-versa')
        check('toggle-inc:none-toast', 'No \\input or \\include' in toast_text(page), toast_text(page))

        # ---- 1c. Audit Project \input & \include Tree ----
        audit_inc_doc = {
            'main.tex': (
                "\\documentclass{article}\n"
                "\\begin{document}\n"
                "% \\input{commented-out}\n"
                "\\input{sections/ok}\n"
                "\\input{sections/ok}\n"
                "\\include{sections/ok.tex}\n"
                "\\input{main}\n"
                "\\subfile{sections/missing}\n"
                "\\end{document}\n"
            ),
            'sections/ok.tex': "OK.\n",
        }
        load_doc(page, audit_inc_doc)
        put(page, 'sections/ok', 0)
        run_cmd(page, 'audit-project-input-and-include-tree')
        info = pop_info(page, 'pop-includes57')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-inc:opens-modal', info is not None and info['jumps'] >= 4, str(info))
        check('audit-inc:flags-duplicate', 'Duplicate include' in joined, joined)
        check('audit-inc:flags-include-ext', '.tex extension' in joined, joined)
        check('audit-inc:flags-self', 'Self-include' in joined, joined)
        check('audit-inc:flags-missing', 'Missing project file: sections/missing' in joined, joined)
        check('audit-inc:skips-comment', 'commented-out' not in joined, joined)
        page.click('.pop-includes57 .chk-jump')
        settle(page, 200)
        check('audit-inc:jump-closes-modal', pop_info(page, 'pop-includes57') is None)

        # ---- 2a. Insert Algorithmic Pseudocode Scaffold ----
        base_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "\\section{Method}\n"
            "Insert spot.\n"
            "\\end{document}\n"
        )
        load_doc(page, base_doc)
        before = src(page)
        put(page, 'Insert spot.', len('Insert spot.'))
        run_cmd(page, 'insert-algorithmic-pseudocode-scaffold')
        after = src(page)
        check('alg:scaffold-structure', (
            '\\begin{algorithm}[htbp]' in after
            and '\\begin{algorithmic}[1]' in after
            and '\\Require' in after
            and '\\Ensure' in after
            and '\\For{' in after
            and '\\State' in after
            and '\\EndFor' in after
            and '\\label{alg:method}' in after
        ), after)
        check('alg:undo-single', undo_once(page, before))
        check('alg:redo-single', redo_once(page, after))
        put(page, '\\end{algorithm}', len('\\end{algorithm}'))
        run_cmd(page, 'insert-algorithmic-pseudocode-scaffold')
        check('alg:unique-label-2', '\\label{alg:method2}' in src(page))
        # Preamble refusal
        load_doc(page, base_doc)
        put(page, '\\documentclass', 3)
        run_cmd(page, 'insert-algorithmic-pseudocode-scaffold')
        check('alg:preamble-refused', src(page) == base_doc)

        # ---- 2b. Insert Code Listing (lstlisting) Block ----
        load_doc(page, base_doc)
        before = src(page)
        put(page, 'Insert spot.', len('Insert spot.'))
        run_cmd(page, 'insert-code-listing-block-scaffold')
        after = src(page)
        check('lst:scaffold-inserted', (
            '\\begin{lstlisting}[language=Python, caption={Code snippet}, label={lst:snippet}]' in after
            and '\\end{lstlisting}' in after
        ), after)
        check('lst:undo-single', undo_once(page, before))
        check('lst:redo-single', redo_once(page, after))
        # Wrapping selection + uniquified label
        put(page, '\\end{lstlisting}', len('\\end{lstlisting}'))
        wrap_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "\\begin{lstlisting}[language=Python, caption={First}, label={lst:snippet}]\n"
            "pass\n"
            "\\end{lstlisting}\n"
            "print(42)\n"
            "\\end{document}\n"
        )
        load_doc(page, wrap_doc)
        before_w = src(page)
        select_range(page, 'print(42)')
        run_cmd(page, 'insert-code-listing-block-scaffold')
        after_w = src(page)
        check('lst:wraps-selection-and-uniquifies', (
            'label={lst:snippet2}' in after_w
            and 'print(42)\n\\end{lstlisting}' in after_w
        ), after_w)
        check('lst:wrap-undo-single', undo_once(page, before_w))

        # ---- 2c. Audit Code Listings & Algorithm Blocks ----
        audit_alg_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "\\begin{algorithm}\n"
            "  \\begin{algorithmic}[1]\n"
            "    \\State $x \\gets 1$\n"
            "  \\end{algorithmic}\n"
            "\\end{algorithm}\n"
            "\\begin{lstlisting}[language=Python, label={lst:unused}]\n"
            "x = 5 % 2\n"
            "\\end{lstlisting}\n"
            "\\begin{minted}{python}\n"
            "y = 1\n"
            "\\end{minted}\n"
            "\\end{document}\n"
        )
        load_doc(page, audit_alg_doc)
        put(page, '\\begin{algorithm}', 0)
        run_cmd(page, 'audit-listings-and-algorithms')
        info = pop_info(page, 'pop-algocode57')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-alg:opens-modal', info is not None and info['jumps'] >= 6, str(info))
        check('audit-alg:missing-caption', 'missing \\caption' in joined and 'lstlisting block missing caption' in joined, joined)
        check('audit-alg:missing-label', 'algorithm block missing \\label' in joined and 'minted block missing \\label' in joined, joined)
        check('audit-alg:missing-pkgs', (
            'Missing package: algorithm' in joined
            and 'Missing package: algpseudocode' in joined
            and 'Missing package: listings' in joined
            and 'Missing package: minted' in joined
        ), joined)
        check('audit-alg:unreferenced-label', 'Unreferenced label: lst:unused' in joined, joined)
        key(page, 'Escape', 150)

        # ---- 3a. Normalize Reference Prefixes to \cref / \Cref ----
        cref_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "% Section~\\ref{sec:comment}\n"
            "See Section~\\ref{sec:intro}, Fig. \\ref{fig:1}, Table~\\ref{tab:a}, and equation~\\eqref{eq:main}.\n"
            "Also Eq.~\\eqref{eq:two} and section \\ref{sec:end}.\n"
            "\\end{document}\n"
        )
        load_doc(page, cref_doc)
        before = src(page)
        put(page, 'See Section', 0)
        run_cmd(page, 'normalize-ref-prefixes-to-cleveref')
        after = src(page)
        check('cref:converts-all-body-patterns', (
            '\\Cref{sec:intro}' in after
            and '\\Cref{fig:1}' in after
            and '\\Cref{tab:a}' in after
            and '\\cref{eq:main}' in after
            and '\\Cref{eq:two}' in after
            and '\\cref{sec:end}' in after
            and '% Section~\\ref{sec:comment}' in after
        ), after)
        check('cref:toast-count', 'Converted 6 references' in toast_text(page), toast_text(page))
        check('cref:undo-single', undo_once(page, before))
        check('cref:redo-single', redo_once(page, after))

        # Selection-only mode in source mode
        load_doc(page, cref_doc)
        enter_source(page, 'Fig. \\ref{fig:1}', 0)
        select_source(page, 'Fig. \\ref{fig:1}')
        run_cmd(page, 'normalize-ref-prefixes-to-cleveref')
        s_after = src(page)
        check('cref:selection-only-source', '\\Cref{fig:1}' in s_after and 'Section~\\ref{sec:intro}' in s_after, s_after)
        leave_source(page)

        # ---- 3b. Cycle \cite / \citep / \citet Style ----
        cite_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "As shown in \\cite[see][p. 12]{smith2020} and \\citep{jones2021}.\n"
            "No citation here.\n"
            "\\end{document}\n"
        )
        load_doc(page, cite_doc)
        before = src(page)
        put(page, '\\cite[see][p. 12]{smith2020}', 3)
        run_cmd(page, 'toggle-cite-to-citep-or-citet')
        s1 = src(page)
        check('cite:cite-to-citep-preserves-args', '\\citep[see][p. 12]{smith2020}' in s1, s1)
        check('cite:undo-single', undo_once(page, before))
        check('cite:redo-single', redo_once(page, s1))
        put(page, '\\citep[see][p. 12]{smith2020}', 3)
        run_cmd(page, 'toggle-cite-to-citep-or-citet')
        s2 = src(page)
        check('cite:citep-to-citet', '\\citet[see][p. 12]{smith2020}' in s2, s2)
        put(page, '\\citet[see][p. 12]{smith2020}', 3)
        run_cmd(page, 'toggle-cite-to-citep-or-citet')
        s3 = src(page)
        check('cite:citet-to-cite', '\\cite[see][p. 12]{smith2020}' in s3, s3)

        # Selection cycling multiple citations
        load_doc(page, cite_doc)
        select_range(page, '\\cite[see][p. 12]{smith2020} and \\citep{jones2021}')
        run_cmd(page, 'toggle-cite-to-citep-or-citet')
        sm = src(page)
        check('cite:selection-cycles-both', '\\citep[see][p. 12]{smith2020} and \\citet{jones2021}' in sm, sm)

        # Toast when none found
        put(page, 'No citation here.', 2)
        run_cmd(page, 'toggle-cite-to-citep-or-citet')
        check('cite:none-toast', '\\cite, \\citep, or \\citet' in toast_text(page), toast_text(page))

        # ---- 3c. Audit Reference & Citation Style Consistency ----
        style_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "See Table \\ref{tab:1} and \\Cref{sec:2} and (\\ref{eq:1}).\n"
            "Results in \\cite{a2020} and \\citep{b2021}.\n"
            "\\end{document}\n"
        )
        load_doc(page, style_doc)
        put(page, 'See Table', 0)
        run_cmd(page, 'audit-ref-and-cite-style-consistency')
        info = pop_info(page, 'pop-refstyle57')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-style:opens-modal', info is not None and info['jumps'] >= 4, str(info))
        check('audit-style:mixed-ref', 'Mixed reference styles' in joined, joined)
        check('audit-style:bare-paren-ref', 'Bare (\\ref{eq:1})' in joined, joined)
        check('audit-style:missing-tie', 'Missing non-breaking tie ~ before \\ref' in joined, joined)
        check('audit-style:mixed-cite', 'Mixed citation styles' in joined, joined)
        key(page, 'Escape', 150)

        # Clean document toast
        clean_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "See \\Cref{sec:1} and~\\eqref{eq:1} and~\\citep{a2020}.\n"
            "\\end{document}\n"
        )
        load_doc(page, clean_doc)
        put(page, 'See', 0)
        run_cmd(page, 'audit-ref-and-cite-style-consistency')
        check('audit-style:clean-toast', 'looks consistent' in toast_text(page), toast_text(page))

        check('zero-console-errors', len(console_errors) == 0, str(console_errors))
        check('zero-page-errors', len(page_errors) == 0, str(page_errors))

        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    failed = len(results) - passed
    print(f"\n{passed} passed, {failed} failed")
    sys.exit(0 if failed == 0 else 1)


if __name__ == '__main__':
    main()
