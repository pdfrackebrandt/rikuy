#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 50:
  1. TikZ, PGFPlots & Diagram Ergonomics (src/ui/diagramergo.js):
     - Insert PGFPlots Axis Scaffold
     - Insert TikZ Flowchart Scaffold
     - Audit TikZ & PGFPlots Diagrams (read-only modal + Jump)
  2. Algorithms, Pseudocode & Code Listings (src/ui/algoergo.js):
     - Insert Algorithm Pseudocode Scaffold
     - Insert Code Listing Scaffold (lstlisting)
     - Audit Algorithms & Code Listings (read-only modal + Jump)
  3. Multi-File Projects, Appendices & Dependencies (src/ui/projectflow.js):
     - Insert Online Appendix Section Scaffold (insert-online-appendix-scaffold)
     - Toggle \input{...} vs. \include{...}
     - Audit \input, \include & Project Dependencies (read-only modal + Jump)
  Plus Tell Me (Alt+Q) discoverability, zero new keyboard shortcuts, single Undo/Redo,
  source-mode editing, and zero console/page errors.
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


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, server = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new global shortcuts ----
        load_doc(page, r"""\documentclass{article}
\begin{document}
Hello world.
\end{document}
""")
        wave50_queries = [
            ('Insert PGFPlots Axis Scaffold', 'Insert PGFPlots Axis Scaffold'),
            ('Insert TikZ Flowchart Scaffold', 'Insert TikZ Flowchart Scaffold'),
            ('Audit TikZ & PGFPlots Diagrams', 'Audit TikZ & PGFPlots Diagrams'),
            ('Insert Algorithm Pseudocode Scaffold', 'Insert Algorithm Pseudocode Scaffold'),
            ('Insert Code Listing Scaffold (lstlisting)', 'Insert Code Listing Scaffold (lstlisting)'),
            ('Audit Algorithms & Code Listings', 'Audit Algorithms & Code Listings'),
            ('Insert Online Appendix Section Scaffold', 'Insert Online Appendix Section Scaffold'),
            ('Toggle \\input', 'Toggle \\input'),
            ('Audit \\input, \\include & Project Dependencies', 'Project Dependencies'),
        ]
        found_all, zero_keys, tm_details = True, True, []
        for q, expected in wave50_queries:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 50 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 50 commands', zero_keys, str(tm_details))

        # =================================================================================
        # 1. TikZ, PGFPlots & Diagram Ergonomics (src/ui/diagramergo.js)
        # =================================================================================
        base_doc = r"""\documentclass{article}
\begin{document}
Diagram spot here.
\end{document}
"""
        load_doc(page, base_doc)
        orig = src(page)
        put(page, 'Diagram spot here.', len('Diagram spot here.'))
        check('insert-pgfplots-axis-scaffold runs', run_cmd(page, 'insert-pgfplots-axis-scaffold'))
        after_pgf = src(page)
        check('inserts tikzpicture + axis + addplot scaffold',
              r'\begin{tikzpicture}' in after_pgf
              and r'\begin{axis}[' in after_pgf
              and 'grid=major' in after_pgf
              and 'legend pos=north west' in after_pgf
              and r'\addplot' in after_pgf)
        check('ensures pgfplots and compat=1.18 in preamble',
              r'\usepackage{pgfplots}' in after_pgf and r'\pgfplotsset{compat=1.18}' in after_pgf)
        check('insert-pgfplots-axis-scaffold single Undo restores original', undo_once(page, orig))
        check('insert-pgfplots-axis-scaffold single Redo restores scaffold', redo_once(page, after_pgf))

        # Second insert does not duplicate pgfplots or compat
        put(page, 'Diagram spot here.', len('Diagram spot here.'))
        check('insert-pgfplots-axis-scaffold second insert runs', run_cmd(page, 'insert-pgfplots-axis-scaffold'))
        after_pgf2 = src(page)
        check('does not duplicate pgfplots or compat=1.18',
              after_pgf2.count(r'\usepackage{pgfplots}') == 1 and after_pgf2.count('compat=1.18') == 1)

        # TikZ Flowchart Scaffold
        load_doc(page, base_doc)
        orig_fc = src(page)
        put(page, 'Diagram spot here.', len('Diagram spot here.'))
        check('insert-tikz-flowchart-scaffold runs', run_cmd(page, 'insert-tikz-flowchart-scaffold'))
        after_fc = src(page)
        check('inserts 3-node Input -> Process -> Output flowchart',
              '{Input}' in after_fc and '{Process}' in after_fc and '{Output}' in after_fc
              and 'rounded corners' in after_fc and 'Stealth' in after_fc)
        check('ensures tikz and arrows.meta,positioning libraries',
              r'\usepackage{tikz}' in after_fc
              and 'arrows.meta' in after_fc
              and 'positioning' in after_fc)
        check('insert-tikz-flowchart-scaffold single Undo restores original', undo_once(page, orig_fc))
        check('insert-tikz-flowchart-scaffold single Redo restores flowchart', redo_once(page, after_fc))

        # Audit TikZ & PGFPlots Diagrams (read-only modal + Jump)
        diag_audit_doc = r"""\documentclass{article}
\begin{document}
\begin{tikzpicture}
  \draw (0,0) rectangle (18cm, 4cm);
\end{tikzpicture}
\begin{tikzpicture}
\begin{axis}[xlabel={$x$}]
  \addplot coordinates {(0,0) (1,1)};
\end{axis}
\end{tikzpicture}
\end{document}
"""
        load_doc(page, diag_audit_doc)
        before_da = src(page)
        check('audit-tikz-and-pgfplots-blocks opens modal', run_cmd(page, 'audit-tikz-and-pgfplots-blocks'))
        da_text = page.evaluate("() => { const el = document.querySelector('.pop-diagram-audit50'); return el ? el.textContent : ''; }")
        check('diagram audit flags missing tikz & pgfplots packages', 'tikz' in da_text.lower() and 'pgfplots' in da_text.lower())
        check('diagram audit flags missing compat', 'compat' in da_text.lower())
        check('diagram audit flags excessive hardcoded dimension (18cm)', '18cm' in da_text)
        da_jumps = page.evaluate("() => document.querySelectorAll('.pop-diagram-audit50 .chk-jump').length")
        check('diagram audit has working Jump buttons', da_jumps >= 4, f'jumps={da_jumps}')
        page.click('.pop-diagram-audit50 .chk-jump >> nth=0')
        settle(page, 250)
        check('clicking diagram audit Jump closes modal', page.evaluate("() => !document.querySelector('.pop-diagram-audit50')"))
        check('audit-tikz-and-pgfplots-blocks is strictly read-only', src(page) == before_da)

        # Empty diagram audit
        load_doc(page, base_doc)
        check('audit-tikz-and-pgfplots-blocks on doc without diagrams succeeds', run_cmd(page, 'audit-tikz-and-pgfplots-blocks'))
        check('empty diagram audit shows toast and no modal',
              'no tikzpicture' in toast_text(page).lower() and page.evaluate("() => !document.querySelector('.pop-diagram-audit50')"))

        # =================================================================================
        # 2. Algorithms, Pseudocode & Code Listings (src/ui/algoergo.js)
        # =================================================================================
        algo_base = r"""\documentclass{article}
\begin{document}
Algo spot here.
x = 1 + 2
print(x)
\end{document}
"""
        load_doc(page, algo_base)
        orig_a = src(page)
        put(page, 'Algo spot here.', len('Algo spot here.'))
        check('insert-algorithm-pseudocode-scaffold runs', run_cmd(page, 'insert-algorithm-pseudocode-scaffold'))
        after_a1 = src(page)
        check('inserts algorithm + algorithmic[1] with unique alg:procedure label',
              r'\begin{algorithm}' in after_a1
              and r'\begin{algorithmic}[1]' in after_a1
              and r'\label{alg:procedure}' in after_a1)
        check('ensures algorithm and algpseudocode in preamble',
              r'\usepackage{algorithm}' in after_a1 and r'\usepackage{algpseudocode}' in after_a1)
        check('insert-algorithm-pseudocode-scaffold single Undo restores original', undo_once(page, orig_a))
        check('insert-algorithm-pseudocode-scaffold single Redo restores algorithm', redo_once(page, after_a1))

        # Second algorithm gets unique label alg:procedure-2
        put(page, 'Algo spot here.', len('Algo spot here.'))
        check('second algorithm insert generates unique alg:procedure-2',
              run_cmd(page, 'insert-algorithm-pseudocode-scaffold') and r'\label{alg:procedure-2}' in src(page))

        # Code Listing Scaffold (wrap selection + standalone)
        load_doc(page, algo_base)
        orig_lst = src(page)
        select_range(page, 'x = 1 + 2\nprint(x)')
        check('insert-code-listing-scaffold wraps selection', run_cmd(page, 'insert-code-listing-scaffold'))
        after_lst = src(page)
        check('wraps selected text in lstlisting with unique lst:code label',
              r'\begin{lstlisting}[language=Python, caption={Code listing}, label={lst:code}]' in after_lst
              and 'x = 1 + 2\nprint(x)' in after_lst
              and r'\end{lstlisting}' in after_lst)
        check('ensures listings package in preamble', r'\usepackage{listings}' in after_lst)
        check('insert-code-listing-scaffold single Undo restores original', undo_once(page, orig_lst))
        check('insert-code-listing-scaffold single Redo restores listing', redo_once(page, after_lst))

        # Second lstlisting at caret gets lst:code-2
        put(page, 'Algo spot here.', len('Algo spot here.'))
        check('second lstlisting insert generates unique lst:code-2',
              run_cmd(page, 'insert-code-listing-scaffold') and 'label={lst:code-2}' in src(page))

        # Audit Algorithms & Code Listings (read-only modal + Jump)
        algo_audit_doc = r"""\documentclass{article}
\begin{document}
See Algorithm~\ref{alg:good}.
\begin{algorithm}
\caption{Good Algo}
\label{alg:good}
\begin{algorithmic}[1]
\State $x \gets 1$
\end{algorithmic}
\end{algorithm}
\begin{algorithm2e}
\caption{Unreferenced Algo}
\label{alg:unref}
$x \gets 2$;
\end{algorithm2e}
\begin{lstlisting}[language=Python]
print("no caption or label")
\end{lstlisting}
\begin{minted}{python}
def f(): pass
\end{minted}
\end{document}
"""
        load_doc(page, algo_audit_doc)
        before_aa = src(page)
        check('audit-algorithms-and-code-listings opens modal', run_cmd(page, 'audit-algorithms-and-code-listings'))
        aa_text = page.evaluate("() => { const el = document.querySelector('.pop-algo-audit50'); return el ? el.textContent : ''; }")
        check('algo audit lists all 4 environments',
              'algorithm' in aa_text and 'algorithm2e' in aa_text and 'lstlisting' in aa_text and 'minted' in aa_text)
        check('algo audit marks alg:good as OK and alg:unref as unreferenced',
              'OK' in aa_text and 'unreferenced label (alg:unref)' in aa_text)
        check('algo audit flags missing caption and missing label',
              'missing caption' in aa_text and 'missing label' in aa_text)
        aa_jumps = page.evaluate("() => document.querySelectorAll('.pop-algo-audit50 .chk-jump').length")
        check('algo audit has 4 Jump buttons', aa_jumps == 4, f'jumps={aa_jumps}')
        page.click('.pop-algo-audit50 .chk-jump >> nth=1')
        settle(page, 250)
        check('clicking algo audit Jump closes modal', page.evaluate("() => !document.querySelector('.pop-algo-audit50')"))
        check('audit-algorithms-and-code-listings is strictly read-only', src(page) == before_aa)

        # =================================================================================
        # 3. Multi-File Projects, Appendices & Dependencies (src/ui/projectflow.js)
        # =================================================================================
        app_doc = r"""\documentclass{article}
\begin{document}
Main body text.
\end{document}
"""
        load_doc(page, app_doc)
        orig_app = src(page)
        put(page, 'Main body text.', len('Main body text.'))
        check('insert-online-appendix-scaffold runs', run_cmd(page, 'insert-online-appendix-scaffold'))
        after_app1 = src(page)
        check(r'inserts \appendix, counter resets, and \section{Online Appendix}',
              r'\appendix' in after_app1
              and r'\setcounter{table}{0}' in after_app1
              and r'\renewcommand{\thetable}{A\arabic{table}}' in after_app1
              and r'\section{Online Appendix}' in after_app1)
        check('insert-online-appendix-scaffold single Undo restores original', undo_once(page, orig_app))
        check('insert-online-appendix-scaffold single Redo restores appendix', redo_once(page, after_app1))

        # Second insert does NOT duplicate \appendix
        put(page, 'Main body text.', len('Main body text.'))
        check(r'second insert-online-appendix-scaffold does not duplicate \appendix',
              run_cmd(page, 'insert-online-appendix-scaffold') and src(page).count(r'\appendix') == 1)

        # Toggle \input{...} vs. \include{...}
        inc_doc = r"""\documentclass{article}
\begin{document}
Plain prose line.
\input{sections/intro.tex}
\end{document}
"""
        load_doc(page, inc_doc)
        put(page, 'Plain prose line.')
        check('toggle-include-vs-input-command outside returns false', not run_cmd(page, 'toggle-include-vs-input-command'))
        check('toggle-include-vs-input-command outside shows helpful toast', 'input' in toast_text(page).lower())

        put(page, r'\input{sections/intro.tex}', 3)
        before_tog = src(page)
        check(r'toggle-include-vs-input-command switches \input{.tex} -> \include (stripping .tex)',
              run_cmd(page, 'toggle-include-vs-input-command'))
        after_tog1 = src(page)
        check(r'path is now \include{sections/intro}',
              r'\include{sections/intro}' in after_tog1 and r'\input{sections/intro.tex}' not in after_tog1)
        check(r'toggle-include-vs-input-command single Undo restores \input', undo_once(page, before_tog))
        check(r'toggle-include-vs-input-command single Redo restores \include', redo_once(page, after_tog1))

        # Toggle back \include -> \input
        put(page, r'\include{sections/intro}', 3)
        check(r'toggle-include-vs-input-command switches \include -> \input',
              run_cmd(page, 'toggle-include-vs-input-command'))
        check(r'path is now \input{sections/intro}', r'\input{sections/intro}' in src(page))

        # Source mode (Alt+F9) test on toggle-include-vs-input-command
        key(page, 'Control+Alt+\\', 500)
        page.evaluate("""() => {
            const g = window.rikuy;
            const doc = g.cm.getDoc();
            const s = doc.getValue();
            const i = s.indexOf('\\input{sections/intro}');
            doc.setCursor(doc.posFromIndex(i + 4));
            g.cm.focus();
        }""")
        settle(page, 180)
        check('toggle-include-vs-input-command works in source mode', run_cmd(page, 'toggle-include-vs-input-command'))
        check(r'source mode toggle switched to \include{sections/intro}', r'\include{sections/intro}' in src(page))
        key(page, 'Control+Alt+\\', 400)

        # Audit \input, \include & Project Dependencies (read-only modal + Jump)
        deps_doc = r"""\documentclass{article}
\addbibresource{refs.bib}
\begin{document}
\input{sections/intro.tex}
\include{sections/missing_chap}
\input{sections/intro}
\subfile{sections/sub}
\bibliography{extra}
\end{document}
"""
        load_doc(page, deps_doc)
        # Add existing files to project map
        page.evaluate("""() => {
            window.rikuy.files.set('sections/intro.tex', 'Intro text');
            window.rikuy.files.set('refs.bib', '@article{a, title={A}}');
        }""")
        before_deps = src(page)
        check('audit-project-inputs-and-dependencies opens modal', run_cmd(page, 'audit-project-inputs-and-dependencies'))
        deps_text = page.evaluate("() => { const el = document.querySelector('.pop-deps-audit50'); return el ? el.textContent : ''; }")
        check('deps audit marks existing files as OK', 'OK' in deps_text and 'refs.bib' in deps_text and 'sections/intro.tex' in deps_text)
        check('deps audit flags missing files', 'MISSING' in deps_text and 'missing_chap' in deps_text and 'extra' in deps_text)
        check('deps audit flags duplicate include', 'DUPLICATE' in deps_text)
        deps_jumps = page.evaluate("() => document.querySelectorAll('.pop-deps-audit50 .chk-jump').length")
        check('deps audit has 6 Jump buttons', deps_jumps == 6, f'jumps={deps_jumps}')
        page.click('.pop-deps-audit50 .chk-jump >> nth=0')
        settle(page, 250)
        check('clicking deps audit Jump closes modal', page.evaluate("() => !document.querySelector('.pop-deps-audit50')"))
        check('audit-project-inputs-and-dependencies is strictly read-only', src(page) == before_deps)

        # Console / page errors
        check('zero console errors', len(console_errors) == 0, str(console_errors[:3]))
        check('zero page errors', len(page_errors) == 0, str(page_errors[:3]))

        browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\nSUMMARY: {len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
