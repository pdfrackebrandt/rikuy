#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 39:
  1. TikZ & Diagram Ergonomics:
     - Insert TikZ Diagram Template (modal presets flowchart / axes-plot / comm-diagram / tree,
       figure wrapper outside figures, bare inside a figure, auto tikz / pgfplots, one Undo)
     - Toggle Scale Option on Enclosing tikzpicture (plain -> 0.8 -> 1.2 -> 0.6 -> plain, other
       options kept, nested pictures, outside toast)
     - Audit tikzpicture Blocks (index, line, options, node/draw counts, tikzcd, comments ignored,
       Jump with Ctrl+Alt+Left return, none toast)
  2. Beamer & Presentation Polish:
     - Insert Beamer Two-Column Layout (blank line, selection into left column, one Undo)
     - Toggle [<+->] Incremental Reveal on Enclosing List (add, remove, existing options kept, outside toast)
     - Insert Beamer Block Box (block / alertblock / exampleblock, title, wrap selection, one Undo)
  3. Manuscript QA & Clean LaTeX:
     - Audit Repeated Words (comments / math / verbatim / command names ignored, case-insensitive,
       line numbers, Jump, Fix All in one Undo, none toast)
     - Audit Unmatched Delimiters ({ }, \left/\right, \begin/\end, escaped & verbatim ignored, Jump, balanced toast)
     - Normalize Whitespace & Blank Lines (trailing spaces/tabs, 3+ blank lines -> 1, verbatim kept,
       toast counts, Already clean, one Undo)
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
    key(page, 'Control+z', 320)
    return src(page) == target


def pop_open(page, cls):
    return page.evaluate("(c) => !!document.querySelector(c)", cls)


def rows(page, cls):
    return page.evaluate("(c) => [...document.querySelectorAll(c + ' .chk-row')].map(r => r.textContent.replace(/\\s+/g, ' ').trim())", cls)


def click_jump(page, cls, idx):
    page.evaluate("""([c, i]) => { const r = document.querySelectorAll(c + ' .chk-row')[i]; r.querySelector('.chk-jump').click(); }""", [cls, idx])
    settle(page, 360)


def insert_tikz(page, preset):
    run_cmd(page, 'insert-tikz-diagram-template', 300)
    if preset != 'flowchart':
        page.select_option('#tikz-tpl-preset', preset)
        settle(page, 120)
    page.click('#tikz-tpl-insert')
    settle(page, 320)


DOC_PLAIN = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
Intro paragraph.

Middle blank line above.

\begin{figure}[htbp]
  \centering

  \caption{Empty figure}
\end{figure}

End paragraph.
\end{document}
"""

DOC_TIKZ = r"""\documentclass{article}
\usepackage{tikz}
\begin{document}
Before pictures.

\begin{tikzpicture}
  \node (a) {A};
  \draw (a) -- (1,0);
\end{tikzpicture}

\begin{tikzpicture}[scale=1.2, every node/.style={draw}]
  \node {B};
  \node {C};
  \begin{tikzpicture}[x=1cm]
    \node {inner};
  \end{tikzpicture}
\end{tikzpicture}

% \begin{tikzpicture} commented
\begin{verbatim}
\begin{tikzpicture}
\end{verbatim}

\begin{tikzcd}
  A \arrow[r] & B \\
  C \arrow[u] & D
\end{tikzcd}

After pictures.
\end{document}
"""

DOC_NO_TIKZ = r"""\documentclass{article}
\begin{document}
Nothing drawn here.
\end{document}
"""

DOC_BEAMER = r"""\documentclass{beamer}
\begin{document}
\begin{frame}{Slide}
Slide text here.

Selected words here.

\begin{itemize}
  \item First
  \item Second
\end{itemize}

\begin{enumerate}[label=\alph*.]
  \item Alpha
\end{enumerate}

\begin{itemize}[<+->]
  \item Paused
\end{itemize}
\end{frame}
\end{document}
"""

DOC_REPEAT = r"""\documentclass{article}
\begin{document}
This is is a sentence with the the error. The The cat sat.

% the the in a comment
Math $x x$ stays and \(y y\) too.
\begin{equation}
  a a = b
\end{equation}
\begin{verbatim}
in in verbatim
\end{verbatim}
Command \emph{word} word after.

Across
lines lines too.
\end{document}
"""

DOC_REPEAT_CLEAN = r"""\documentclass{article}
\begin{document}
Every word appears once, and $x x$ is math.
\end{document}
"""

DOC_DELIM_BAD = r"""\documentclass{article}
\begin{document}
Balanced {group} and \{escaped\} braces.

Extra closing } here.

$\left( x + y $

\begin{itemize}
  \item one
  \begin{enumerate}
  \item two
\end{itemize}

\begin{verbatim}
{ \begin{nothing}
\end{verbatim}
% { in a comment
\end{document}
"""

DOC_DELIM_OK = r"""\documentclass{article}
\begin{document}
Fine {group} and $\left( a \right)$ and \{ \}.
\begin{itemize}
\item x
\end{itemize}
% unmatched { in comment
\end{document}
"""

DOC_WS = """\\documentclass{article}
\\begin{document}
Line one.   
Line two.	



Line three.  
\\begin{verbatim}
kept   




verbatim
\\end{verbatim}


Line four.
\\end{document}
"""

DOC_WS_CLEAN = """\\documentclass{article}
\\begin{document}
Line one.

Line two.
\\end{document}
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
            load_doc(page, DOC_PLAIN)
            for q, label in (
                ('Insert TikZ Diagram', 'Insert TikZ Diagram Template'),
                ('Toggle Scale Option', 'Toggle Scale Option on Enclosing tikzpicture'),
                ('Audit tikzpicture', 'Audit tikzpicture Blocks'),
                ('Two-Column Layout', 'Insert Beamer Two-Column Layout'),
                ('Incremental Reveal', 'Toggle [<+->] Incremental Reveal on Enclosing List'),
                ('Beamer Block Box', 'Insert Beamer Block Box'),
                ('Audit Repeated Words', 'Audit Repeated Words'),
                ('Unmatched Delimiters', 'Audit Unmatched Delimiters'),
                ('Normalize Whitespace', 'Normalize Whitespace & Blank Lines'),
            ):
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 220)
                found = page.evaluate(
                    "(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl))",
                    label,
                )
                check('tellme finds ' + label[:44], found, label)
                key(page, 'Escape', 140)

            # ------------------------------------------------------------------
            # 1a. Insert TikZ Diagram Template
            # ------------------------------------------------------------------
            load_doc(page, DOC_PLAIN)
            before = src(page)
            put(page, 'Middle blank line above.', 24)
            run_cmd(page, 'insert-tikz-diagram-template', 300)
            check('tikz template: modal opens', pop_open(page, '.pop-tikz-template'))
            default = page.evaluate("() => document.querySelector('#tikz-tpl-preset').value")
            check('tikz template: default preset is flowchart', default == 'flowchart', default)
            opts = page.evaluate("() => [...document.querySelectorAll('#tikz-tpl-preset option')].map(o => o.value)")
            check('tikz template: four presets', opts == ['flowchart', 'axes-plot', 'comm-diagram', 'tree'], opts)
            key(page, 'Escape', 200)
            check('tikz template: Escape leaves document unchanged', src(page) == before)

            put(page, 'Middle blank line above.', 24)
            insert_tikz(page, 'flowchart')
            after = src(page)
            check('tikz template: flowchart wrapped in figure',
                  '\\begin{figure}[htbp]\n  \\centering\n  \\begin{tikzpicture}' in after and '\\caption{Flowchart}' in after and '\\end{figure}' in after, after)
            check('tikz template: tikz package added', '\\usepackage{tikz}' in after, after)
            c = caret(page)
            ci = after.index('\\caption{Flowchart}') + len('\\caption{')
            check('tikz template: caption selected', c and min(c['a'], c['b']) == ci and max(c['a'], c['b']) == ci + len('Flowchart'), (c, ci))
            check('tikz template: single Undo', undo_once(page, before))

            for preset, marker, cap in (('axes-plot', '\\begin{axis}', 'Plot'), ('comm-diagram', '(D) at (3,-2)', 'Commutative diagram'), ('tree', 'child { node {B}', 'Tree')):
                load_doc(page, DOC_PLAIN)
                before = src(page)
                put(page, 'Middle blank line above.', 24)
                insert_tikz(page, preset)
                after = src(page)
                check('tikz template: ' + preset + ' inserted with caption', marker in after and ('\\caption{' + cap + '}') in after, after)
                if preset == 'axes-plot':
                    check('tikz template: axes-plot adds pgfplots', '\\usepackage{pgfplots}' in after, after)
                check('tikz template: ' + preset + ' single Undo', undo_once(page, before))

            load_doc(page, DOC_PLAIN)
            before = src(page)
            put(page, '\\caption{Empty figure}', 0)
            # caret on the blank line inside the figure
            put(page, '\\centering', len('\\centering') + 1)
            settle(page, 160)
            insert_tikz(page, 'tree')
            after = src(page)
            check('tikz template: inside figure inserted bare', '\\centering\n\\begin{tikzpicture}[level distance' in after and after.count('\\begin{figure}') == 1 and '\\caption{Tree}' not in after, after)
            check('tikz template: inside figure single Undo', undo_once(page, before))

            load_doc(page, DOC_TIKZ)
            before = src(page)
            put(page, 'After pictures.', 0)
            insert_tikz(page, 'flowchart')
            after = src(page)
            check('tikz template: no duplicate tikz package', after.count('\\usepackage{tikz}') == 1, after)

            # ------------------------------------------------------------------
            # 1b. Toggle Scale Option
            # ------------------------------------------------------------------
            load_doc(page, DOC_TIKZ)
            before = src(page)
            put(page, '\\node (a)', 3)
            expect = ['[scale=0.8]', '[scale=1.2]', '[scale=0.6]', None, '[scale=0.8]']
            seq = []
            for k in range(5):
                run_cmd(page, 'toggle-tikz-scale-option', 260)
                line = [l for l in src(page).split('\n') if l.startswith('\\begin{tikzpicture}')][0]
                seq.append(line)
            check('tikz scale: cycle plain -> 0.8 -> 1.2 -> 0.6 -> plain -> 0.8',
                  seq[0] == '\\begin{tikzpicture}[scale=0.8]' and seq[1] == '\\begin{tikzpicture}[scale=1.2]' and seq[2] == '\\begin{tikzpicture}[scale=0.6]'
                  and seq[3] == '\\begin{tikzpicture}' and seq[4] == '\\begin{tikzpicture}[scale=0.8]', seq)

            load_doc(page, DOC_TIKZ)
            before = src(page)
            put(page, '\\node {B}', 3)
            run_cmd(page, 'toggle-tikz-scale-option', 260)
            s1 = src(page)
            check('tikz scale: 1.2 -> 0.6 keeps other options', '\\begin{tikzpicture}[scale=0.6, every node/.style={draw}]' in s1, s1)
            check('tikz scale: single Undo', undo_once(page, before))
            run_cmd(page, 'toggle-tikz-scale-option', 260)
            run_cmd(page, 'toggle-tikz-scale-option', 260)
            s2 = src(page)
            check('tikz scale: removing scale keeps other options', '\\begin{tikzpicture}[every node/.style={draw}]' in s2, s2)
            put(page, 'inner}', 2)
            run_cmd(page, 'toggle-tikz-scale-option', 260)
            s3 = src(page)
            check('tikz scale: nested picture gets its own scale', '\\begin{tikzpicture}[scale=0.8, x=1cm]' in s3 and '\\begin{tikzpicture}[every node/.style={draw}]' in s3, s3)

            load_doc(page, DOC_TIKZ)
            before = src(page)
            put(page, 'Before pictures.', 3)
            ok = run_cmd(page, 'toggle-tikz-scale-option', 260)
            check('tikz scale: outside toast', src(page) == before and 'not inside a tikzpicture' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 1c. Audit tikzpicture Blocks
            # ------------------------------------------------------------------
            load_doc(page, DOC_TIKZ)
            before = src(page)
            put(page, 'After pictures.', 3)
            run_cmd(page, 'audit-tikzpicture-blocks', 320)
            check('tikz audit: modal opens', pop_open(page, '.pop-tikz-blocks'))
            rs = rows(page, '.pop-tikz-blocks')
            check('tikz audit: four blocks (comment/verbatim ignored)', len(rs) == 4, rs)
            check('tikz audit: first block line and counts', len(rs) == 4 and '#1' in rs[0] and 'line 6' in rs[0] and '1 node' in rs[0] and '1 draw' in rs[0], rs)
            check('tikz audit: options listed', len(rs) == 4 and 'scale=1.2' in rs[1], rs)
            check('tikz audit: nested block listed', len(rs) == 4 and 'x=1cm' in rs[2], rs)
            check('tikz audit: tikzcd listed with arrows', len(rs) == 4 and 'tikzcd' in rs[3] and '2 arrows' in rs[3], rs)
            tgt = before.index('\\begin{tikzcd}')
            click_jump(page, '.pop-tikz-blocks', 3)
            c = caret(page)
            check('tikz audit: Jump moves caret to block', c and c['a'] == tgt, (c, tgt))
            check('tikz audit: Jump closes modal', not pop_open(page, '.pop-tikz-blocks'))
            key(page, 'Control+Alt+ArrowLeft', 400)
            c = caret(page)
            back = before.index('After pictures.') + 3
            check('tikz audit: Ctrl+Alt+Left returns to original caret', c and c['a'] == back, (c, back))
            check('tikz audit: document unchanged', src(page) == before)

            load_doc(page, DOC_NO_TIKZ)
            run_cmd(page, 'audit-tikzpicture-blocks', 300)
            check('tikz audit: none toast', not pop_open(page, '.pop-tikz-blocks') and 'No tikzpicture or tikzcd blocks found.' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 2a. Beamer columns
            # ------------------------------------------------------------------
            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, 'Slide text here.', 16)
            run_cmd(page, 'insert-beamer-columns-layout', 300)
            after = src(page)
            layout = '\\begin{columns}[T]\n\\begin{column}{0.48\\textwidth}\n\n\\end{column}\n\\begin{column}{0.48\\textwidth}\n\n\\end{column}\n\\end{columns}'
            check('beamer columns: layout inserted', layout in after, after)
            c = caret(page)
            li = after.index('\\begin{column}{0.48\\textwidth}') + len('\\begin{column}{0.48\\textwidth}') + 1
            check('beamer columns: caret in left column', c and c['a'] == li, (c, li))
            check('beamer columns: single Undo', undo_once(page, before))

            select_range(page, 'Selected words here.')
            run_cmd(page, 'insert-beamer-columns-layout', 300)
            after = src(page)
            check('beamer columns: selection moved into left column',
                  '\\begin{column}{0.48\\textwidth}\nSelected words here.\n\\end{column}' in after and after.count('Selected words here.') == 1, after)
            c = caret(page)
            first = after.index('\\begin{column}{0.48\\textwidth}')
            ri = after.index('\\begin{column}{0.48\\textwidth}', first + 1) + len('\\begin{column}{0.48\\textwidth}') + 1
            check('beamer columns: caret in right column after wrap', c and c['a'] == ri, (c, ri))
            check('beamer columns: selection wrap single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 2b. Pause items
            # ------------------------------------------------------------------
            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, '\\item First', 4)
            run_cmd(page, 'toggle-beamer-pause-items', 280)
            s1 = src(page)
            check('pause items: [<+->] added', '\\begin{itemize}[<+->]\n  \\item First' in s1, s1)
            check('pause items: single Undo', undo_once(page, before))
            run_cmd(page, 'toggle-beamer-pause-items', 280)
            run_cmd(page, 'toggle-beamer-pause-items', 280)
            check('pause items: toggled off again', src(page) == before, src(page))

            put(page, '\\item Alpha', 3)
            run_cmd(page, 'toggle-beamer-pause-items', 280)
            s1 = src(page)
            check('pause items: existing options kept', '\\begin{enumerate}[<+->, label=\\alph*.]' in s1, s1)
            run_cmd(page, 'toggle-beamer-pause-items', 280)
            check('pause items: removal keeps existing options', src(page) == before, src(page))

            put(page, '\\item Paused', 3)
            run_cmd(page, 'toggle-beamer-pause-items', 280)
            s1 = src(page)
            check('pause items: overlay syntax <+-> removed', '\\begin{itemize}\n  \\item Paused' in s1, s1)

            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, 'Slide text here.', 3)
            run_cmd(page, 'toggle-beamer-pause-items', 280)
            check('pause items: outside list toast', src(page) == before and 'not inside' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 2c. Beamer block box
            # ------------------------------------------------------------------
            load_doc(page, DOC_BEAMER)
            before = src(page)
            put(page, 'Slide text here.', 16)
            run_cmd(page, 'insert-beamer-block-box', 300)
            check('beamer block: modal opens', pop_open(page, '.pop-beamer-block'))
            kinds = page.evaluate("() => [...document.querySelectorAll('#beamer-block-kind option')].map(o => o.value)")
            check('beamer block: three kinds', kinds == ['block', 'alertblock', 'exampleblock'], kinds)
            page.select_option('#beamer-block-kind', 'alertblock')
            page.fill('#beamer-block-title', 'Warning')
            page.click('#beamer-block-insert')
            settle(page, 320)
            after = src(page)
            check('beamer block: alertblock with title inserted', '\\begin{alertblock}{Warning}\n\n\\end{alertblock}' in after, after)
            c = caret(page)
            bi = after.index('\\begin{alertblock}{Warning}') + len('\\begin{alertblock}{Warning}') + 1
            check('beamer block: caret in body', c and c['a'] == bi, (c, bi))
            check('beamer block: single Undo', undo_once(page, before))

            select_range(page, 'Selected words here.')
            run_cmd(page, 'insert-beamer-block-box', 300)
            page.select_option('#beamer-block-kind', 'exampleblock')
            page.click('#beamer-block-insert')
            settle(page, 320)
            after = src(page)
            check('beamer block: selection wrapped, empty title', '\\begin{exampleblock}{}\n  Selected words here.\n\\end{exampleblock}' in after, after)
            c = caret(page)
            ti = after.index('\\begin{exampleblock}{') + len('\\begin{exampleblock}{')
            check('beamer block: caret in empty title', c and c['a'] == ti, (c, ti))
            check('beamer block: wrap single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 3a. Repeated words
            # ------------------------------------------------------------------
            load_doc(page, DOC_REPEAT)
            before = src(page)
            put(page, 'The The cat', 0)
            run_cmd(page, 'audit-repeated-words', 320)
            check('repeated: modal opens', pop_open(page, '.pop-repeated-words'))
            rs = rows(page, '.pop-repeated-words')
            joined = ' | '.join(rs)
            check('repeated: four hits', len(rs) == 4, rs)
            check('repeated: is is, the the, The The, lines lines', '"is"' in joined and '"the"' in joined and '"The"' in joined and '"lines"' in joined, rs)
            check('repeated: comments, math, verbatim, command names ignored', 'comment' not in joined and 'verbatim' not in joined and 'word' not in joined, rs)
            check('repeated: line numbers', len(rs) == 4 and 'line 3' in rs[0] and 'line 16' in rs[3], rs)
            tgt = before.index('Across') + len('Across') + 1
            click_jump(page, '.pop-repeated-words', 3)
            c = caret(page)
            check('repeated: Jump moves caret to hit', c and c['a'] == tgt, (c, tgt))
            key(page, 'Control+Alt+ArrowLeft', 400)
            c = caret(page)
            back = before.index('The The cat')
            check('repeated: Ctrl+Alt+Left returns', c and c['a'] == back, (c, back))

            run_cmd(page, 'audit-repeated-words', 320)
            page.click('#repeated-words-fix-all')
            settle(page, 360)
            after = src(page)
            check('repeated: Fix All collapses repeats',
                  'This is a sentence with the error. The cat sat.' in after and 'lines too.' in after and 'lines lines' not in after, after)
            check('repeated: Fix All keeps comments, math, verbatim', '% the the in a comment' in after and '$x x$' in after and 'in in verbatim' in after and '\\emph{word} word' in after, after)
            check('repeated: Fix All single Undo', undo_once(page, before))

            load_doc(page, DOC_REPEAT_CLEAN)
            run_cmd(page, 'audit-repeated-words', 300)
            check('repeated: none toast', not pop_open(page, '.pop-repeated-words') and 'No repeated words found.' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 3b. Unmatched delimiters
            # ------------------------------------------------------------------
            load_doc(page, DOC_DELIM_BAD)
            before = src(page)
            put(page, 'Balanced', 0)
            run_cmd(page, 'audit-unmatched-delimiters', 320)
            check('delims: modal opens', pop_open(page, '.pop-unmatched-delims'))
            rs = rows(page, '.pop-unmatched-delims')
            joined = ' | '.join(rs)
            check('delims: three issues', len(rs) == 3, rs)
            check('delims: extra }, \left, environment mismatch', 'Extra }' in joined and '\\left without \\right' in joined and 'enumerate' in joined, rs)
            check('delims: line numbers', len(rs) == 3 and 'line 5' in rs[0] and 'line 7' in rs[1], rs)
            tgt = before.index('\\left(')
            click_jump(page, '.pop-unmatched-delims', 1)
            c = caret(page)
            check('delims: Jump moves caret to issue', c and c['a'] == tgt, (c, tgt))
            key(page, 'Control+Alt+ArrowLeft', 400)
            c = caret(page)
            check('delims: Ctrl+Alt+Left returns', c and c['a'] == before.index('Balanced'), (c, before.index('Balanced')))
            check('delims: document unchanged', src(page) == before)

            load_doc(page, DOC_DELIM_OK)
            run_cmd(page, 'audit-unmatched-delimiters', 300)
            check('delims: balanced toast', not pop_open(page, '.pop-unmatched-delims') and 'balanced' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 3c. Normalize whitespace & blank lines
            # ------------------------------------------------------------------
            load_doc(page, DOC_WS)
            before = src(page)
            put(page, 'Line one.', 2)
            run_cmd(page, 'normalize-whitespace-and-blank-lines', 320)
            after = src(page)
            exp = DOC_WS.replace('Line one.   ', 'Line one.').replace('Line two.	', 'Line two.').replace('Line two.\n\n\n\nLine', 'Line two.\n\nLine').replace('Line three.  ', 'Line three.')
            check('whitespace: trailing spaces/tabs stripped and 4 blank lines -> 1', after == exp, repr(after))
            check('whitespace: verbatim untouched', 'kept   \n\n\n\n\nverbatim' in after, repr(after))
            check('whitespace: two blank lines kept', 'verbatim\n\\end{verbatim}\n\n\nLine four.' in after, repr(after))
            t = toast_text(page)
            check('whitespace: toast counts', 'Cleaned 3 lines with trailing whitespace and 1 run of extra blank lines.' == t, t)
            check('whitespace: single Undo', undo_once(page, before))

            load_doc(page, DOC_WS_CLEAN)
            before = src(page)
            run_cmd(page, 'normalize-whitespace-and-blank-lines', 300)
            check('whitespace: Already clean', src(page) == before and 'Already clean' in toast_text(page), toast_text(page))

            check('zero console errors', len(console_errors) == 0, console_errors)
            check('zero page errors', len(page_errors) == 0, page_errors)
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nWave 39 summary: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        for f in failed:
            print('  FAILED:', f[0], f[2])
        sys.exit(1)


if __name__ == '__main__':
    main()
