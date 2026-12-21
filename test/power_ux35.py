#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 35:
  1. Math Formatting & Symbolic Ergonomics (src/ui/mathfrac.js):
     - Cycle Fraction Style at Caret (\frac -> \dfrac -> \tfrac -> \frac)
     - Convert a/b Fraction in Selection to \frac{a}{b} (incl. (a+b)/(c+d) & multi-slash guard)
     - Wrap Selection in aligned / Cycle aligned <-> gathered
  2. Graphics, Subfigures & Caption Audits (src/ui/figergo.js):
     - Insert 2-Panel Side-by-Side Subfigure Block (subcaption)
     - Cycle \includegraphics Width Preset (0.5\textwidth -> 0.75\textwidth -> 0.9\textwidth -> \linewidth)
     - Audit Figures & Tables Missing Captions/Labels or Bad Label Order (Modal + Jump + jumpHistory + clean toast)
  3. List & Section Productivity (src/ui/liststruct.js):
     - Cycle Enclosing List Environment (itemize -> enumerate -> description, nested list accuracy)
     - Convert Selected Lines to itemize List (strips -, *, •, 1., 1) prefixes)
     - Insert \appendix Divider & First Appendix Section (before \bibliography/\end{document}, or at caret after \appendix)
  Plus Tell Me (Alt+Q) discoverability, zero new keyboard shortcuts, single Undo, and zero console/page errors.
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


def run_cmd(page, cmd_id, wait_ms=260):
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


WAVE35_IDS = [
    'toggle-frac-dfrac-tfrac',
    'convert-slashes-to-frac',
    'wrap-math-aligned-block',
    'insert-subfigure-grid',
    'cycle-includegraphics-width',
    'audit-figure-captions-labels',
    'cycle-enclosing-list-env',
    'convert-selection-to-itemize',
    'insert-appendix-section-block',
]

DOC_MATH = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
We have $\frac{a + b}{c + d}$ and nested $\frac{1}{\frac{x}{y}}$ here.

Inline ratios: a/b and (x+1)/(y-2) and p/q/r.

\begin{equation}
x &= 1 \\
y &= 2
\end{equation}

\begin{equation}
\begin{aligned}
u &= v \\
w &= z
\end{aligned}
\end{equation}
\end{document}
"""

DOC_FIG = r"""\documentclass{article}
\usepackage{graphicx}
\usepackage{subcaption}
\begin{document}
Intro paragraph.

\begin{figure}[htbp]
  \centering
  \includegraphics{plain.pdf}
  \caption{Plain image.}
  \label{fig:plain}
\end{figure}

\begin{figure}[htbp]
  \centering
  \includegraphics[keepaspectratio, clip]{opts.pdf}
  \caption{Image with options.}
  \label{fig:opts}
\end{figure}

\begin{figure}[htbp]
  \centering
  \includegraphics[width=0.5\textwidth, trim={1cm 2cm 1cm 2cm}, clip]{sized.pdf}
  \label{fig:badorder}
  \caption{Label before caption.}
\end{figure}

\begin{table*}[t]
  \centering
  \begin{tabular}{ll} A & B \end{tabular}
\end{table*}
\end{document}
"""

DOC_FIG_CLEAN = r"""\documentclass{article}
\usepackage{graphicx}
\usepackage{subcaption}
\begin{document}
\begin{figure}[htbp]
  \centering
  \begin{subfigure}[t]{0.48\textwidth}
    \includegraphics[width=\linewidth]{a.pdf}
    \caption{Sub A.}
    \label{fig:sub-a}
  \end{subfigure}
  \caption{Clean outer figure.}
  \label{fig:clean}
\end{figure}
\end{document}
"""

DOC_LIST = r"""\documentclass{article}
\begin{document}
\section{Main}
Intro text.

\begin{itemize}
  \item Outer one
  \begin{enumerate}
    \item Inner alpha
    \item Inner beta
  \end{enumerate}
  \item Outer two
\end{itemize}

- First bullet
* Second bullet
• Third unicode bullet
1. Fourth numbered
2) Fifth paren numbered

\bibliography{refs}
\end{document}
"""


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        try:
            # ------------------------------------------------------------------
            # 0. Tell Me (Alt+Q) discoverability & zero keyboard shortcuts
            # ------------------------------------------------------------------
            load_doc(page, DOC_MATH)
            tm_queries = [
                ('Cycle Fraction Style at Caret', 'Cycle Fraction Style at Caret'),
                ('Convert a/b Fraction in Selection', 'Convert a/b Fraction in Selection'),
                ('Wrap Selection in aligned', 'Wrap Selection in aligned'),
                ('Insert 2-Panel Side-by-Side Subfigure', 'Insert 2-Panel Side-by-Side Subfigure'),
                ('Cycle \\includegraphics Width Preset', 'Cycle \\includegraphics Width Preset'),
                ('Audit Figures & Tables Missing', 'Audit Figures & Tables Missing'),
                ('Cycle Enclosing List Environment', 'Cycle Enclosing List Environment'),
                ('Convert Selected Lines to itemize List', 'Convert Selected Lines to itemize List'),
                ('Insert \\appendix Divider', 'Insert \\appendix Divider'),
            ]
            found_all = True
            zero_keys = True
            tm_details = []
            for q, expected in tm_queries:
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 180)
                hit = page.evaluate("""(expected) => {
                    const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                    const row = rows.find(r => r.textContent.includes(expected));
                    if (!row) return { found: false, keyBadge: '' };
                    const k = row.querySelector('.tm-key, kbd, .key');
                    return { found: true, keyBadge: k ? k.textContent.trim() : '' };
                }""", expected)
                if not hit['found']:
                    found_all = False
                if hit['keyBadge']:
                    zero_keys = False
                tm_details.append((q, hit))
                key(page, 'Escape', 120)
            check('tell-me: all 9 Wave 35 commands discoverable via Alt+Q', found_all, tm_details)
            check('tell-me: zero keyboard shortcuts on all 9 Wave 35 commands', zero_keys, tm_details)

            # ------------------------------------------------------------------
            # 1a. Cycle Fraction Style at Caret (\frac -> \dfrac -> \tfrac -> \frac)
            # ------------------------------------------------------------------
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, r'\frac{a + b}{c + d}', 3)
            run_cmd(page, 'toggle-frac-dfrac-tfrac')
            check('frac-cycle: \\frac -> \\dfrac preserving braces',
                  r'\dfrac{a + b}{c + d}' in src(page), src(page))
            check('frac-cycle: single Undo', undo_once(page, before))

            # Full cycle: frac -> dfrac -> tfrac -> frac
            put(page, r'\frac{a + b}{c + d}', 3)
            seq_ok = True
            for nxt in ['dfrac', 'tfrac', 'frac']:
                run_cmd(page, 'toggle-frac-dfrac-tfrac')
                if f'\\{nxt}{{a + b}}{{c + d}}' not in src(page):
                    seq_ok = False
                    break
            check('frac-cycle: full cycle frac -> dfrac -> tfrac -> frac', seq_ok, src(page))

            # Nested fraction: caret inside inner \frac{x}{y} cycles inner only
            put(page, r'\frac{x}{y}', 4)
            run_cmd(page, 'toggle-frac-dfrac-tfrac')
            check('frac-cycle: nested inner fraction cycles inner only',
                  r'\frac{1}{\dfrac{x}{y}}' in src(page), src(page))
            check('frac-cycle: nested Undo', undo_once(page, before))

            # Outside fraction -> helpful toast
            put(page, 'Inline ratios', 3)
            run_cmd(page, 'toggle-frac-dfrac-tfrac')
            check('frac-cycle: outside fraction toast', 'frac' in toast_text(page).lower(), toast_text(page))

            # ------------------------------------------------------------------
            # 1b. Convert a/b Fraction in Selection to \frac{a}{b}
            # ------------------------------------------------------------------
            load_doc(page, DOC_MATH)
            before = src(page)
            select_range(page, 'a/b')
            run_cmd(page, 'convert-slashes-to-frac')
            check('slash-to-frac: a/b -> \\frac{a}{b}',
                  r'Inline ratios: \frac{a}{b} and' in src(page), src(page))
            check('slash-to-frac: single Undo', undo_once(page, before))

            # Outer parens stripped: (x+1)/(y-2) -> \frac{x+1}{y-2}
            select_range(page, '(x+1)/(y-2)')
            run_cmd(page, 'convert-slashes-to-frac')
            check('slash-to-frac: (x+1)/(y-2) strips outer parens',
                  r'and \frac{x+1}{y-2} and' in src(page), src(page))
            check('slash-to-frac: parens Undo', undo_once(page, before))

            # Ambiguous multi-slash p/q/r rejected cleanly
            select_range(page, 'p/q/r')
            run_cmd(page, 'convert-slashes-to-frac')
            check('slash-to-frac: multiple top-level slashes rejected',
                  'p/q/r' in src(page) and 'multiple' in toast_text(page).lower(),
                  toast_text(page))

            # ------------------------------------------------------------------
            # 1c. Wrap Selection in aligned / Cycle aligned <-> gathered
            # ------------------------------------------------------------------
            load_doc(page, DOC_MATH)
            before = src(page)
            page.evaluate("() => window.rikuy.toggleSource(true)")
            settle(page, 260)
            page.evaluate("""() => {
                const g = window.rikuy;
                const doc = g.cm.getDoc();
                const s = doc.getValue();
                const a = s.indexOf('x &= 1');
                const b = s.indexOf('y &= 2') + 'y &= 2'.length;
                doc.setSelection(doc.posFromIndex(a), doc.posFromIndex(b));
                g.cm.focus();
            }""")
            settle(page, 180)
            run_cmd(page, 'wrap-math-aligned-block')
            after = src(page)
            check('aligned-wrap: wraps selected math lines in aligned',
                  '\\begin{aligned}\n  x &= 1 \\\\\n  y &= 2\n\\end{aligned}' in after, after)
            check('aligned-wrap: single Undo', undo_once(page, before))
            page.evaluate("() => window.rikuy.toggleSource(false)")
            settle(page, 200)

            # Cycle aligned -> gathered -> aligned with collapsed caret
            put(page, 'u &= v', 2)
            run_cmd(page, 'wrap-math-aligned-block')
            check('aligned-cycle: aligned -> gathered',
                  '\\begin{gathered}\nu &= v \\\\\nw &= z\n\\end{gathered}' in src(page), src(page))
            check('aligned-cycle: single Undo', undo_once(page, before))

            put(page, 'u &= v', 2)
            run_cmd(page, 'wrap-math-aligned-block')
            run_cmd(page, 'wrap-math-aligned-block')
            check('aligned-cycle: gathered -> aligned round-trip',
                  '\\begin{aligned}\nu &= v \\\\\nw &= z\n\\end{aligned}' in src(page), src(page))

            # ------------------------------------------------------------------
            # 2a. Insert 2-Panel Side-by-Side Subfigure Block (subcaption)
            # ------------------------------------------------------------------
            load_doc(page, DOC_FIG)
            before = src(page)
            put(page, 'Intro paragraph.', 16)
            run_cmd(page, 'insert-subfigure-grid')
            after = src(page)
            check('subfigure-grid: inserts 2-panel subfigure block with hfill, captions & labels',
                  r'\begin{subfigure}[t]{0.48\textwidth}' in after
                  and r'\end{subfigure}\hfill' in after
                  and r'\label{fig:sub-a}' in after
                  and r'\label{fig:sub-b}' in after
                  and r'\label{fig:two-panel}' in after,
                  after)
            check('subfigure-grid: single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 2b. Cycle \includegraphics Width Preset
            # ------------------------------------------------------------------
            load_doc(page, DOC_FIG)
            before = src(page)
            # No options yet -> inserts [width=0.75\textwidth]
            put(page, r'\includegraphics{plain.pdf}', 5)
            run_cmd(page, 'cycle-includegraphics-width')
            check('img-width: no opts -> [width=0.75\\textwidth]',
                  r'\includegraphics[width=0.75\textwidth]{plain.pdf}' in src(page), src(page))
            check('img-width: no opts single Undo', undo_once(page, before))

            # Existing options without width -> adds width=0.75\textwidth keeping keepaspectratio, clip
            put(page, 'opts.pdf', 2)
            run_cmd(page, 'cycle-includegraphics-width')
            check('img-width: preserves keepaspectratio, clip when adding width',
                  r'\includegraphics[width=0.75\textwidth, keepaspectratio, clip]{opts.pdf}' in src(page),
                  src(page))
            check('img-width: add-to-opts single Undo', undo_once(page, before))

            # Full preset cycle preserving trim={1cm 2cm 1cm 2cm}, clip
            put(page, 'sized.pdf', 2)
            cycle_ok = True
            for nxt in [r'0.75\textwidth', r'0.9\textwidth', r'\linewidth', r'0.5\textwidth']:
                run_cmd(page, 'cycle-includegraphics-width')
                expected = f'\\includegraphics[width={nxt}, trim={{1cm 2cm 1cm 2cm}}, clip]{{sized.pdf}}'
                if expected not in src(page):
                    cycle_ok = False
                    break
            check('img-width: full preset cycle preserves trim & clip', cycle_ok, src(page))

            # ------------------------------------------------------------------
            # 2c. Audit Figures & Tables Missing Captions/Labels or Bad Label Order
            # ------------------------------------------------------------------
            load_doc(page, DOC_FIG)
            put(page, 'Intro paragraph.', 0)
            origin = caret(page)
            run_cmd(page, 'audit-figure-captions-labels', 300)
            audit_rows = page.evaluate("""() => {
                return [...document.querySelectorAll('.pop-fig-audit .fig-audit-row')].map(r => ({
                    kind: r.dataset.kind,
                    text: r.textContent.trim(),
                }));
            }""")
            kinds = [r['kind'] for r in audit_rows]
            check('fig-audit: modal flags label-before-caption, missing-caption, missing-label',
                  'label-before-caption' in kinds
                  and 'missing-caption' in kinds
                  and 'missing-label' in kinds
                  and len(kinds) == 3,
                  str(audit_rows))

            # Click Jump on first issue (label-before-caption) -> jumps & records jumpHistory
            page.locator('.pop-fig-audit .fig-audit-row .chk-jump').first.click()
            settle(page, 260)
            jumped = caret(page)
            bad_pos = src(page).index(r'\label{fig:badorder}')
            check('fig-audit: Jump moves caret to offending \\label',
                  jumped and abs(jumped['a'] - bad_pos) <= 4,
                  f'jumped={jumped} expected={bad_pos}')
            jh_len = page.evaluate("() => window.rikuy.jumpHistory && window.rikuy.jumpHistory.back ? window.rikuy.jumpHistory.back.length : 0")
            check('fig-audit: Jump recorded jumpHistory', jh_len >= 1, f'back={jh_len}')

            # Clean document (with inner subfigure caption/label AND outer caption/label) -> toast, no modal
            load_doc(page, DOC_FIG_CLEAN)
            run_cmd(page, 'audit-figure-captions-labels', 260)
            has_modal = page.evaluate("() => !!document.querySelector('.pop-fig-audit')")
            check('fig-audit: clean doc shows status toast and no modal',
                  (not has_modal) and 'right order' in toast_text(page).lower(),
                  toast_text(page))

            # ------------------------------------------------------------------
            # 3a. Cycle Enclosing List Environment (nested accuracy)
            # ------------------------------------------------------------------
            load_doc(page, DOC_LIST)
            before = src(page)
            # Caret inside inner enumerate -> cycles ONLY inner enumerate -> description -> itemize -> enumerate
            put(page, 'Inner alpha', 3)
            run_cmd(page, 'cycle-enclosing-list-env')
            after = src(page)
            check('list-cycle: inner enumerate -> description while outer stays itemize',
                  '\\begin{itemize}' in after
                  and '\\begin{description}\n    \\item Inner alpha' in after
                  and '\\end{description}' in after,
                  after)
            check('list-cycle: single Undo', undo_once(page, before))

            # Full cycle on outer itemize -> enumerate -> description -> itemize
            put(page, 'Outer one', 2)
            list_seq_ok = True
            for nxt in ['enumerate', 'description', 'itemize']:
                run_cmd(page, 'cycle-enclosing-list-env')
                if f'\\begin{{{nxt}}}\n  \\item Outer one' not in src(page):
                    list_seq_ok = False
                    break
            check('list-cycle: full cycle itemize -> enumerate -> description -> itemize', list_seq_ok, src(page))

            # ------------------------------------------------------------------
            # 3b. Convert Selected Lines to itemize List
            # ------------------------------------------------------------------
            load_doc(page, DOC_LIST)
            before = src(page)
            select_range(page, '- First bullet', end_needle='2) Fifth paren numbered')
            run_cmd(page, 'convert-selection-to-itemize')
            after = src(page)
            expected_list = (
                '\\begin{itemize}\n'
                '  \\item First bullet\n'
                '  \\item Second bullet\n'
                '  \\item Third unicode bullet\n'
                '  \\item Fourth numbered\n'
                '  \\item Fifth paren numbered\n'
                '\\end{itemize}'
            )
            check('lines-to-itemize: strips -, *, •, 1., 2) prefixes into itemize',
                  expected_list in after, after)
            check('lines-to-itemize: single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 3c. Insert \appendix Divider & First Appendix Section
            # ------------------------------------------------------------------
            load_doc(page, DOC_LIST)
            before = src(page)
            put(page, 'Intro text.', 0)
            run_cmd(page, 'insert-appendix-section-block')
            after = src(page)
            check('appendix: inserts \\appendix and \\section{Additional Proofs and Results}\\label{app:extra} before \\bibliography',
                  '\\appendix\n\\section{Additional Proofs and Results}\\label{app:extra}' in after
                  and after.index('\\appendix') < after.index('\\bibliography{refs}'),
                  after)
            check('appendix: single Undo', undo_once(page, before))

            # Second run when \appendix already exists and caret is after \appendix -> skips duplicate \appendix
            put(page, 'Intro text.', 0)
            run_cmd(page, 'insert-appendix-section-block')
            put(page, r'\label{app:extra}', len(r'\label{app:extra}'))
            run_cmd(page, 'insert-appendix-section-block')
            after2 = src(page)
            check('appendix: skips duplicate \\appendix and inserts at caret with unique label',
                  after2.count('\\appendix') == 1
                  and '\\label{app:extra-2}' in after2,
                  after2)

            check('console: zero console errors', len(console_errors) == 0, str(console_errors))
            check('pageerror: zero uncaught page errors', len(page_errors) == 0, str(page_errors))
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSummary: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        sys.exit(1)


if __name__ == '__main__':
    main()
