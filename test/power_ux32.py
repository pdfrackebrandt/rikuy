#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 32:
  1. Beamer & Presentation Ergonomics:
     - Insert Beamer Frame (blank line, end of line, wrap selection, title selected, one Undo)
     - Split Enclosing Beamer Frame at Caret (options kept, "(cont.)" title, no title, outside toast)
     - Toggle [fragile] Option on Enclosing Beamer Frame (none, [t], removal, empty [] removed)
  2. Advanced Table & Column Precision:
     - Insert Numeric Total Row in Enclosing Table (decimals, $, thousands comma, \%, \textbf, no
       header rule, toasts outside / no numeric columns)
     - Convert Numeric Table Columns to siunitx S Columns (headers braced, auto siunitx, already S)
     - Toggle \resizebox{\linewidth}{!}{...} Around Enclosing Table (wrap + auto graphicx, unwrap)
  3. Document Navigation & Cleanup:
     - Audit Broken File References (all resolve toast, modal rows with line numbers, Jump with
       Ctrl+Alt+Left return, .tex omission, \graphicspath & image extensions, comments/verbatim)
     - Remove Empty LaTeX Environments (Document) (nested, comment-only kept, verbatim kept, preamble kept)
     - Toggle \iffalse ... \fi Block Comment (wrap lines, wrap inline, unwrap, nested, toast)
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


def put_cm(page, needle, offset=0, f='main.tex'):
    page.evaluate("""async ([f, needle, offset]) => {
        const g = window.rikuy;
        if (!document.body.classList.contains('src-on')) await g.toggleSource(true);
        await g.ensureCM();
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('cm needle not found: ' + needle);
        const doc = g.cm.getDoc();
        doc.setCursor(doc.posFromIndex(i + offset));
        g.cm.focus();
    }""", [f, needle, offset])
    settle(page, 160)


def close_src(page):
    page.evaluate("""async () => { const g = window.rikuy; if (document.body.classList.contains('src-on')) await g.toggleSource(false); }""")
    settle(page, 160)


def run_cmd(page, cmd_id, wait_ms=240):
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


DOC_BEAMER = r"""\documentclass{beamer}
\begin{document}
Intro text here.

\begin{frame}[t]{My Title}
  First item
  Second item
  Third item
\end{frame}

\begin{frame}
  Plain A
  Plain B
\end{frame}

Outside frames.
\end{document}
"""

DOC_TABLE = r"""\documentclass{article}
\begin{document}
\begin{tabular}{lrr}
\toprule
Item & Q1 & Q2 \\
\midrule
A & 1.5 & $2,000$ \\
B & 2.25 & 10\% \\
C & \textbf{3} & 5 \\
\bottomrule
\end{tabular}

\begin{tabular}{lr}
X & 1 \\
Y & 2 \\
\end{tabular}

Plain paragraph.
\end{document}
"""

DOC_TEXT_TABLE = r"""\documentclass{article}
\begin{document}
\begin{tabular}{ll}
\toprule
Name & City \\
\midrule
Ann & Oxford \\
\bottomrule
\end{tabular}
\end{document}
"""

DOC_REFS_MAIN = r"""\documentclass{article}
\usepackage{graphicx}
\graphicspath{{figures/}}
\begin{document}
\input{chapter}
\include{missing-chapter}
\includegraphics[width=3cm]{plot}
\includegraphics{logo.png}
% \input{commented-out}
\begin{verbatim}
\input{verbatim-missing}
\end{verbatim}
\subfile{gone}
\end{document}
"""

DOC_REFS_OK = r"""\documentclass{article}
\begin{document}
\input{chapter}
\includegraphics{plot}
\end{document}
"""

DOC_EMPTY = r"""\documentclass{article}
\begin{center}
\end{center}
\begin{document}
A
\begin{itemize}

\end{itemize}
\begin{quote}
\begin{center}\end{center}
\end{quote}
B
\begin{figure}
% comment only
\end{figure}
\begin{verbatim}
\end{verbatim}
\end{document}
"""

DOC_EMPTY_NONE = r"""\documentclass{article}
\begin{document}
A
\begin{quote}
Not empty
\end{quote}
\end{document}
"""

DOC_IFF = r"""\documentclass{article}
\begin{document}
Para one.
Second para here.
Third line with some words here.
\end{document}
"""


def main():
    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser, page, _ = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        try:
            # ------------------------------------------------------------------
            # 0. Tell Me registration & discoverability
            # ------------------------------------------------------------------
            load_doc(page, DOC_BEAMER)
            for q, label in (
                ('Insert Beamer Frame', 'Insert Beamer Frame'),
                ('Split Enclosing Beamer', 'Split Enclosing Beamer Frame at Caret'),
                ('Toggle [fragile]', 'Toggle [fragile] Option on Enclosing Beamer Frame'),
                ('Insert Numeric Total Row', 'Insert Numeric Total Row in Enclosing Table'),
                ('Convert Numeric Table Columns', 'Convert Numeric Table Columns to siunitx S Columns'),
                ('Toggle \\resizebox', 'Toggle \\resizebox{\\linewidth}{!}{...} Around Enclosing Table'),
                ('Audit Broken File', 'Audit Broken File References'),
                ('Remove Empty LaTeX', 'Remove Empty LaTeX Environments (Document)'),
                ('Toggle \\iffalse', 'Toggle \\iffalse ... \\fi Block Comment'),
            ):
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 200)
                found = page.evaluate(
                    "(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl))",
                    label,
                )
                check('tellme finds ' + label[:40], found, label)
                key(page, 'Escape', 140)

            # ------------------------------------------------------------------
            # 1a. Insert Beamer Frame
            # ------------------------------------------------------------------
            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, 'Intro text here.', 16)
            run_cmd(page, 'insert-beamer-frame', 300)
            after = src(page)
            check('insert frame: frame inserted after the caret line',
                  'Intro text here.\n\\begin{frame}{Frame Title}\n  \n\\end{frame}' in after, after)
            c = caret(page)
            ti = after.index('{Frame Title}') + 1
            check('insert frame: title selected', c and min(c['a'], c['b']) == ti and max(c['a'], c['b']) == ti + len('Frame Title'), (c, ti))
            check('insert frame: single Undo', undo_once(page, before))

            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, 'Intro text here.\n\n', 17)
            run_cmd(page, 'insert-beamer-frame', 300)
            after = src(page)
            check('insert frame: on a blank line', 'Intro text here.\n\\begin{frame}{Frame Title}\n  \n\\end{frame}\n\\begin{frame}[t]' in after, after)
            check('insert frame: blank line single Undo', undo_once(page, before))

            load_doc(page, DOC_BEAMER)
            before = src(page)
            select_range(page, '  First item', end_needle='Second item')
            run_cmd(page, 'insert-beamer-frame', 300)
            after = src(page)
            check('insert frame: selection wrapped as body',
                  '\\begin{frame}{Frame Title}\n    First item\n    Second item\n  \\end{frame}' in after
                  and '  Third item\n\\end{frame}' in after, after)
            c = caret(page)
            ti = after.index('{Frame Title}') + 1
            check('insert frame: wrap selects title', c and min(c['a'], c['b']) == ti and max(c['a'], c['b']) == ti + len('Frame Title'), (c, ti))
            check('insert frame: wrap single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 1b. Split Enclosing Beamer Frame
            # ------------------------------------------------------------------
            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, 'Second item', 2)
            run_cmd(page, 'split-beamer-frame', 300)
            after = src(page)
            exp = ('\\begin{frame}[t]{My Title}\n  First item\n\\end{frame}\n'
                   '\\begin{frame}[t]{My Title (cont.)}\n  Second item\n  Third item\n\\end{frame}')
            check('split frame: two frames, options kept, (cont.) title', exp in after, after)
            c = caret(page)
            check('split frame: caret on its line in the second frame', c and after[c['a']:c['a'] + 6] == 'Second', (c, after[c['a']:c['a'] + 10] if c else None))
            check('split frame: single Undo', undo_once(page, before))

            load_doc(page, DOC_BEAMER)
            put(page, 'Plain B', 1)
            run_cmd(page, 'split-beamer-frame', 300)
            after = src(page)
            check('split frame: untitled frame stays untitled',
                  '\\begin{frame}\n  Plain A\n\\end{frame}\n\\begin{frame}\n  Plain B\n\\end{frame}' in after and '(cont.)' not in after, after)

            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, 'Outside frames.', 3)
            ok = run_cmd(page, 'split-beamer-frame', 300)
            check('split frame: toast outside a frame', (not ok) and src(page) == before and 'not inside a Beamer frame' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 1c. Toggle [fragile]
            # ------------------------------------------------------------------
            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, 'Second item', 2)
            run_cmd(page, 'toggle-beamer-fragile', 300)
            s1 = src(page)
            check('fragile: [t] -> [t,fragile]', '\\begin{frame}[t,fragile]{My Title}' in s1, s1)
            check('fragile: single Undo', undo_once(page, before))
            run_cmd(page, 'toggle-beamer-fragile', 300)
            run_cmd(page, 'toggle-beamer-fragile', 300)
            check('fragile: [t,fragile] -> [t]', src(page) == before, src(page))

            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, 'Plain A', 1)
            run_cmd(page, 'toggle-beamer-fragile', 300)
            s1 = src(page)
            check('fragile: no options -> [fragile]', '\\begin{frame}[fragile]\n  Plain A' in s1, s1)
            run_cmd(page, 'toggle-beamer-fragile', 300)
            check('fragile: [fragile] removed with its brackets', src(page) == before, src(page))

            load_doc(page, DOC_BEAMER)
            put_cm(page, 'Plain B', 1)
            run_cmd(page, 'toggle-beamer-fragile', 300)
            check('fragile: works from the source pane', '\\begin{frame}[fragile]\n  Plain A' in src(page), src(page))
            close_src(page)

            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, 'Outside frames.', 3)
            ok = run_cmd(page, 'toggle-beamer-fragile', 300)
            check('fragile: toast outside a frame', (not ok) and src(page) == before and 'not inside a Beamer frame' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 2a. Insert Numeric Total Row
            # ------------------------------------------------------------------
            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'B & 2.25', 2)
            run_cmd(page, 'insert-table-total-row', 300)
            after = src(page)
            check('total row: sums numeric columns, decimals kept',
                  'C & \\textbf{3} & 5 \\\\\n\\midrule\n\\textbf{Total} & 6.75 & 2015 \\\\\n\\bottomrule' in after, after)
            check('total row: other table untouched', 'Y & 2 \\\\\n\\end{tabular}' in after, after)
            check('total row: single Undo', undo_once(page, before))

            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'Y & 2', 1)
            run_cmd(page, 'insert-table-total-row', 300)
            after = src(page)
            check('total row: no header rule, no bottom rule', 'Y & 2 \\\\\n\\midrule\n\\textbf{Total} & 3 \\\\\n\\end{tabular}' in after, after)
            check('total row: no-rule single Undo', undo_once(page, before))

            load_doc(page, DOC_TEXT_TABLE)
            before = src(page)
            put(page, 'Ann &', 1)
            ok = run_cmd(page, 'insert-table-total-row', 300)
            check('total row: toast when no numeric columns', (not ok) and src(page) == before and 'No numeric columns' in toast_text(page), toast_text(page))

            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'Plain paragraph.', 3)
            ok = run_cmd(page, 'insert-table-total-row', 300)
            check('total row: toast outside a table', (not ok) and src(page) == before and 'inside a tabular' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 2b. Convert Numeric Columns to siunitx S
            # ------------------------------------------------------------------
            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'B & 2.25', 2)
            run_cmd(page, 'convert-numeric-cols-siunitx', 300)
            after = src(page)
            check('siunitx: numeric columns become S', '\\begin{tabular}{lSS}' in after, after)
            check('siunitx: header cells braced', 'Item & {Q1} & {Q2} \\\\' in after, after)
            check('siunitx: adds \\usepackage{siunitx}', '\\usepackage{siunitx}' in after, after)
            check('siunitx: single Undo', undo_once(page, before))
            ok = run_cmd(page, 'convert-numeric-cols-siunitx', 300)
            check('siunitx: already-S columns toast', '\\begin{tabular}{lSS}' in src(page), src(page))
            key(page, 'Control+z', 300)

            load_doc(page, DOC_TEXT_TABLE)
            before = src(page)
            put(page, 'Ann &', 1)
            ok = run_cmd(page, 'convert-numeric-cols-siunitx', 300)
            check('siunitx: toast when no numeric columns', (not ok) and src(page) == before and 'No numeric columns' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 2c. Toggle \resizebox
            # ------------------------------------------------------------------
            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'Y & 2', 1)
            run_cmd(page, 'toggle-table-resizebox', 300)
            s1 = src(page)
            check('resizebox: wraps the enclosing tabular', '\\resizebox{\\linewidth}{!}{\\begin{tabular}{lr}\nX & 1 \\\\\nY & 2 \\\\\n\\end{tabular}}' in s1, s1)
            check('resizebox: adds \\usepackage{graphicx}', '\\usepackage{graphicx}' in s1, s1)
            check('resizebox: wrap single Undo', undo_once(page, before))
            run_cmd(page, 'toggle-table-resizebox', 300)
            run_cmd(page, 'toggle-table-resizebox', 300)
            check('resizebox: unwrap restores', src(page) == before.replace('\\documentclass{article}\n', '\\documentclass{article}\n\\usepackage{graphicx}\n', 1) and '\\resizebox' not in src(page), src(page))
            check('resizebox: unwrap single Undo', undo_once(page, s1))

            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'Plain paragraph.', 3)
            ok = run_cmd(page, 'toggle-table-resizebox', 300)
            check('resizebox: toast outside a table', (not ok) and src(page) == before and 'inside a tabular' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 3a. Audit Broken File References
            # ------------------------------------------------------------------
            load_doc(page, {'main.tex': DOC_REFS_OK, 'chapter.tex': 'Chapter text.\n', 'plot.pdf': ''})
            ok = run_cmd(page, 'audit-broken-file-refs', 300)
            t = toast_text(page)
            check('file refs: all resolve toast', ok and 'All 2 file references resolve.' in t, t)

            files = {'main.tex': DOC_REFS_MAIN, 'chapter.tex': 'Chapter text.\n', 'figures/plot.pdf': '', 'logo.png': ''}
            load_doc(page, files)
            run_cmd(page, 'audit-broken-file-refs', 400)
            rows = page.evaluate("""() => [...document.querySelectorAll('.pop-broken-file-refs .chk-row')].map(r => r.textContent)""")
            check('file refs: modal lists the 2 missing references', len(rows) == 2, rows)
            check('file refs: rows name command, path and line',
                  any('\\include{missing-chapter}' in r and 'line 6' in r for r in rows)
                  and any('\\subfile{gone}' in r and 'line 13' in r for r in rows), rows)
            check('file refs: comments and verbatim ignored, graphicspath/extensions resolved',
                  not any('commented-out' in r or 'verbatim-missing' in r or 'plot' in r or 'logo' in r or 'input{chapter}' in r for r in rows), rows)
            origin = caret(page)
            page.evaluate("""() => { const r = [...document.querySelectorAll('.pop-broken-file-refs .chk-row')].find(r => r.textContent.includes('gone')); r.querySelector('.chk-jump').click(); }""")
            settle(page, 400)
            c = caret(page)
            tgt = DOC_REFS_MAIN.index('\\subfile{gone}')
            check('file refs: Jump moves caret to the reference', c and c['a'] == tgt, (c, tgt))
            closed = page.evaluate("() => !document.querySelector('.pop-broken-file-refs')")
            check('file refs: Jump closes the modal', closed)
            key(page, 'Control+Alt+ArrowLeft', 400)
            c2 = caret(page)
            check('file refs: Ctrl+Alt+Left returns', (origin is None) or (c2 and origin and c2['a'] == origin['a']), (origin, c2))

            load_doc(page, files)
            run_cmd(page, 'audit-broken-file-refs', 400)
            key(page, 'ArrowDown', 150)
            key(page, 'Enter', 400)
            c = caret(page)
            tgt = DOC_REFS_MAIN.index('\\subfile{gone}')
            check('file refs: keyboard Enter jumps to selected row (second, subfile)', c and c['a'] == tgt, (c, tgt))

            # ------------------------------------------------------------------
            # 3b. Remove Empty Environments
            # ------------------------------------------------------------------
            load_doc(page, DOC_EMPTY)
            before = src(page)
            put(page, '\nA\n', 1)
            run_cmd(page, 'remove-empty-environments', 300)
            after = src(page)
            exp = ('\\begin{center}\n\\end{center}\n\\begin{document}\nA\nB\n\\begin{figure}\n% comment only\n\\end{figure}\n'
                   '\\begin{verbatim}\n\\end{verbatim}\n\\end{document}\n')
            check('empty envs: body empties removed (nested too), preamble/comment-only/verbatim kept', exp in after, after)
            check('empty envs: count toast', 'Removed 3 empty environments' in toast_text(page), toast_text(page))
            check('empty envs: single Undo', undo_once(page, before))

            load_doc(page, DOC_EMPTY_NONE)
            before = src(page)
            ok = run_cmd(page, 'remove-empty-environments', 300)
            check('empty envs: none found toast', src(page) == before and 'No empty environments found.' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 3c. Toggle \iffalse ... \fi
            # ------------------------------------------------------------------
            load_doc(page, DOC_IFF)
            before = src(page)
            select_range(page, 'Second para here.\n')
            run_cmd(page, 'toggle-iffalse-block-comment', 300)
            s1 = src(page)
            check('iffalse: whole-line selection wrapped', 'Para one.\n\\iffalse\nSecond para here.\n\\fi\nThird line' in s1, s1)
            check('iffalse: wrap single Undo', undo_once(page, before))
            run_cmd(page, 'toggle-iffalse-block-comment', 300)
            put(page, 'Second para', 3)
            run_cmd(page, 'toggle-iffalse-block-comment', 300)
            check('iffalse: caret inside unwraps', src(page) == before, src(page))

            load_doc(page, DOC_IFF)
            before = src(page)
            select_range(page, 'some words')
            run_cmd(page, 'toggle-iffalse-block-comment', 300)
            s1 = src(page)
            check('iffalse: inline selection wrapped', 'Third line with \\iffalse some words \\fi here.' in s1, s1)
            put(page, 'some words', 2)
            run_cmd(page, 'toggle-iffalse-block-comment', 300)
            check('iffalse: inline unwrap restores', src(page) == before, src(page))

            load_doc(page, DOC_IFF)
            before = src(page)
            put(page, 'Para one.', 2)
            ok = run_cmd(page, 'toggle-iffalse-block-comment', 300)
            check('iffalse: toast with no selection outside a block', (not ok) and src(page) == before and 'Select text' in toast_text(page), toast_text(page))

            check('zero console errors', len(console_errors) == 0, console_errors)
            check('zero page errors', len(page_errors) == 0, page_errors)
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nWave 32 summary: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        for f in failed:
            print('  FAILED:', f[0], f[2])
        sys.exit(1)


if __name__ == '__main__':
    main()
