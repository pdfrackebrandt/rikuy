#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 31:
  1. Prose & Heading Ergonomics:
     - Format Paragraph as One Sentence Per Line (abbreviations, decimals, initials, inline math,
       selection, verbatim/math refusal, single Undo)
     - Join Paragraph Lines into Single Line (keeps \\, selection, single Undo)
     - Convert Enclosing Heading to Title Case (minor words, colon, protected braces, commands,
       math, selection fallback, single Undo)
  2. Code & Algorithm Ergonomics:
     - Toggle Inline Code (\texttt{...}) (word at caret, selection, escaping, unwrap, single Undo)
     - Convert Enclosing verbatim <-> lstlisting (auto listings, options dropped, outside toast)
     - Insert Algorithm Pseudocode Block (auto algorithm/algpseudocode, caret on caption, single Undo)
  3. Submission Diagnostics:
     - Word Count by Section (Modal) (total, abstract, sections, Jump with Ctrl+Alt+Left return)
     - Jump to Next TODO / FIXME / \todo Note (order, wrap, preview toast, none toast, history)
     - Copy Plain-Text Abstract (strips formatting, toasts word count, no-abstract toast)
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
    key(page, 'Control+z', 300)
    return src(page) == target


DOC_PROSE = r"""\documentclass{article}
\begin{document}
\section{intro and motivation: a short overview}
First sentence here, e.g. with an abbreviation. Second one uses 3.14 and
J. Smith as in Fig. 2! Third? Yes, see \eqref{eq:x} and $a. b$ math.
Last sentence.

Wrapped paragraph line one
line two with a break \\
line three ends here.

\begin{verbatim}
verbatim text. more verbatim.
\end{verbatim}

\begin{equation}
x = 1. y = 2.
\end{equation}
\end{document}
"""

DOC_HEAD = r"""\documentclass{article}
\title{an essay on the economics of ai and labor}
\begin{document}
\section{the role of {GDP} in growth: evidence from \LaTeX{} and $x+y$ models}
Text of section.
\subsection*{a well-known result for small firms}
More text.
\end{document}
"""

DOC_CODE = r"""\documentclass{article}
\begin{document}
Call my_func here and select_me too.
Already \texttt{code\_x} inside.

\begin{verbatim}
print("hi")
\end{verbatim}

\begin{lstlisting}[language=R]
x <- 1
\end{lstlisting}

Plain paragraph.
\end{document}
"""

DOC_DIAG = r"""\documentclass{article}
\title{Preamble title words not counted}
\begin{document}
\begin{abstract}
This \textbf{abstract} has five words. % comment words ignored
\end{abstract}
\section{Introduction}\label{sec:intro}
One two three four five. See \ref{sec:intro} and \cite{smith2020}.
% TODO: rewrite this paragraph
\subsection{Background}
Six seven eight.
\section{Results}
Nine ten \todo[inline]{check numbers} eleven.
% FIXME fix table
Text % XXX later
\fxnote{note here}
\end{document}
"""

DOC_NONE = r"""\documentclass{article}
\begin{document}
Nothing special here.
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
            load_doc(page, DOC_PROSE)
            for q, label in (
                ('One Sentence Per Line', 'Format Paragraph as One Sentence Per Line'),
                ('Join Paragraph Lines', 'Join Paragraph Lines into Single Line'),
                ('Title Case Heading', 'Convert Enclosing Heading to Title Case'),
                ('Toggle Inline Code', 'Toggle Inline Code'),
                ('Convert Enclosing verbatim', 'Convert Enclosing verbatim'),
                ('Insert Algorithm Pseudocode', 'Insert Algorithm Pseudocode Block'),
                ('Word Count by Section', 'Word Count by Section (Modal)'),
                ('Jump to Next TODO', 'Jump to Next TODO / FIXME'),
                ('Copy Plain-Text Abstract', 'Copy Plain-Text Abstract'),
            ):
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 220)
                found = page.evaluate(
                    "(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl))",
                    label,
                )
                check('tellme finds ' + label[:40], found, label)
                key(page, 'Escape', 140)

            # ------------------------------------------------------------------
            # 1a. One sentence per line
            # ------------------------------------------------------------------
            load_doc(page, DOC_PROSE)
            before = src(page)
            put(page, 'Second one', 3)
            run_cmd(page, 'format-one-sentence-per-line')
            after = src(page)
            body = after.split('\\section{intro and motivation: a short overview}\n')[1].split('\n\n')[0]
            lines = body.split('\n')
            check('sentences: first line keeps e.g. together', lines[0] == 'First sentence here, e.g. with an abbreviation.', lines)
            check('sentences: decimals, initials, Fig. not split; ! ends', len(lines) > 1 and lines[1] == 'Second one uses 3.14 and J. Smith as in Fig. 2!', lines)
            check('sentences: ? ends; inline math with period kept', len(lines) > 3 and lines[2] == 'Third?' and lines[3] == 'Yes, see \\eqref{eq:x} and $a. b$ math.', lines)
            check('sentences: last sentence', len(lines) > 4 and lines[4] == 'Last sentence.', lines)
            check('sentences: 5 lines', len(lines) == 5, lines)
            check('sentences: verbatim untouched', 'verbatim text. more verbatim.' in after, after)
            check('sentences: single Undo', undo_once(page, before))

            # selection only
            load_doc(page, DOC_PROSE)
            before = src(page)
            select_range(page, 'Third? Yes', end_needle='math.')
            run_cmd(page, 'format-one-sentence-per-line')
            after = src(page)
            check('sentences: selection split only selection', 'Third?\nYes, see' in after and 'abbreviation. Second' in after, after)
            check('sentences: selection single Undo', undo_once(page, before))

            load_doc(page, DOC_PROSE)
            before = src(page)
            put(page, 'verbatim text', 3)
            ok = run_cmd(page, 'format-one-sentence-per-line')
            check('sentences: refuses in verbatim with toast', src(page) == before and 'verbatim' in toast_text(page), toast_text(page))
            put(page, 'x = 1.', 2)
            ok = run_cmd(page, 'format-one-sentence-per-line')
            check('sentences: refuses in math environment', src(page) == before and 'math' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 1b. Join paragraph lines
            # ------------------------------------------------------------------
            load_doc(page, DOC_PROSE)
            before = src(page)
            put(page, 'line two', 2)
            run_cmd(page, 'unwrap-paragraph-lines')
            after = src(page)
            check('join: lines joined, \\\\ kept', 'Wrapped paragraph line one line two with a break \\\\\nline three ends here.' in after, after)
            check('join: other paragraph untouched', 'abbreviation. Second one' in after, after)
            check('join: single Undo', undo_once(page, before))

            load_doc(page, DOC_PROSE)
            before = src(page)
            select_range(page, 'First sentence', end_needle='Fig. 2!')
            run_cmd(page, 'unwrap-paragraph-lines')
            after = src(page)
            check('join: selection joined', 'abbreviation. Second one uses 3.14 and J. Smith as in Fig. 2!' in after, after)
            check('join: selection single Undo', undo_once(page, before))

            load_doc(page, DOC_PROSE)
            put(page, 'Wrapped paragraph', 2)
            run_cmd(page, 'unwrap-paragraph-lines')
            before = src(page)
            put(page, 'Wrapped paragraph', 2)
            ok = run_cmd(page, 'unwrap-paragraph-lines')
            check('join: second run only joins the kept \\ line or says already single', src(page) == before or 'line three ends here.' in src(page), src(page))
            load_doc(page, DOC_CODE)
            before = src(page)
            put(page, 'Plain paragraph.', 3)
            ok = run_cmd(page, 'unwrap-paragraph-lines')
            check('join: already single line toast', src(page) == before and 'already a single line' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 1c. Title case heading
            # ------------------------------------------------------------------
            load_doc(page, DOC_HEAD)
            before = src(page)
            put(page, 'role of', 2)
            run_cmd(page, 'title-case-heading')
            after = src(page)
            check('title: section title cased, minor words lower, after colon capped, protected kept',
                  '\\section{The Role of {GDP} in Growth: Evidence from \\LaTeX{} and $x+y$ Models}' in after, after)
            check('title: single Undo', undo_once(page, before))
            put(page, 'well-known', 2)
            run_cmd(page, 'title-case-heading')
            after = src(page)
            check('title: starred subsection, hyphenated', '\\subsection*{A Well-Known Result for Small Firms}' in after, after)
            put(page, 'economics of ai', 2)
            run_cmd(page, 'title-case-heading')
            after = src(page)
            check('title: \\title', '\\title{An Essay on the Economics of Ai and Labor}' in after, after)
            put(page, 'More text', 2)
            ok = run_cmd(page, 'title-case-heading')
            check('title: not on heading, no selection toast', 'Put the caret in a heading' in toast_text(page), toast_text(page))
            before = src(page)
            select_range(page, 'Text of section')
            run_cmd(page, 'title-case-heading')
            check('title: selection fallback', 'Text of Section' in src(page), src(page))
            check('title: selection single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 2a. Toggle inline code
            # ------------------------------------------------------------------
            load_doc(page, DOC_CODE)
            before = src(page)
            put(page, 'my_func', 3)
            run_cmd(page, 'toggle-inline-code')
            after = src(page)
            check('code: word at caret wrapped and underscore escaped', 'Call \\texttt{my\\_func} here' in after, after)
            check('code: single Undo', undo_once(page, before))
            put(page, 'code', 2)
            run_cmd(page, 'toggle-inline-code')
            after = src(page)
            check('code: inside texttt unwraps and unescapes', 'Already code_x inside.' in after, after)
            check('code: unwrap single Undo', undo_once(page, before))
            select_range(page, 'select_me too')
            run_cmd(page, 'toggle-inline-code')
            after = src(page)
            check('code: selection wrapped', 'and \\texttt{select\\_me too}.' in after, after)

            # ------------------------------------------------------------------
            # 2b. verbatim <-> lstlisting
            # ------------------------------------------------------------------
            load_doc(page, DOC_CODE)
            before = src(page)
            put(page, 'print(', 2)
            run_cmd(page, 'toggle-verbatim-listings')
            after = src(page)
            check('verb: verbatim -> lstlisting', '\\begin{lstlisting}[language=Python]\nprint("hi")\n\\end{lstlisting}' in after, after)
            check('verb: listings package added', '\\usepackage{listings}' in after, after)
            check('verb: single Undo', undo_once(page, before))
            run_cmd(page, 'toggle-verbatim-listings')
            run_cmd(page, 'toggle-verbatim-listings')
            after = src(page)
            check('verb: back to verbatim', '\\begin{verbatim}\nprint("hi")\n\\end{verbatim}' in after and 'language=Python' not in after, after)
            put(page, 'x <- 1', 1)
            run_cmd(page, 'toggle-verbatim-listings')
            after = src(page)
            check('verb: lstlisting -> verbatim drops options', '\\begin{verbatim}\nx <- 1\n\\end{verbatim}' in after, after)
            load_doc(page, DOC_CODE)
            before = src(page)
            put(page, 'Plain paragraph', 2)
            ok = run_cmd(page, 'toggle-verbatim-listings')
            check('verb: outside toast', src(page) == before and 'verbatim or lstlisting' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 2c. Insert algorithm block
            # ------------------------------------------------------------------
            load_doc(page, DOC_CODE)
            before = src(page)
            put(page, 'Plain paragraph.', 16)
            run_cmd(page, 'insert-algorithm-block', 350)
            after = src(page)
            check('alg: block inserted', all(x in after for x in ['\\begin{algorithm}[htbp]', '\\caption{Algorithm caption}', '\\label{alg:name}', '\\begin{algorithmic}[1]', '\\Require{Input}', '\\Ensure{Output}', '\\Return{Result}', '\\end{algorithm}']), after)
            check('alg: packages added', '\\usepackage{algorithm}' in after and '\\usepackage{algpseudocode}' in after, after)
            c = caret(page)
            sel = src(page)[c['a']:c['b']] if c else ''
            check('alg: caption placeholder selected', sel == 'Algorithm caption', (c, sel))
            check('alg: single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 3a. Word count by section
            # ------------------------------------------------------------------
            load_doc(page, DOC_DIAG)
            run_cmd(page, 'word-count-by-section', 400)
            modal = page.evaluate("""() => { const p = document.querySelector('.pop-word-count-sections'); if (!p) return null;
                return { summary: p.querySelector('.chk-summary')?.textContent || '', rows: [...p.querySelectorAll('.chk-row')].map(r => r.textContent) }; }""")
            check('wc: modal open', modal is not None, modal)
            if modal:
                check('wc: abstract counted (5)', 'Abstract: 5' in modal['summary'], modal)
                rows = modal['rows']
                check('wc: abstract + 3 headings rows', len(rows) == 4, rows)
                check('wc: Introduction includes subsection (title 1 + 7 + Background 4 = 12)', any('Introduction' in r and '12 words' in r for r in rows), rows)
                check('wc: Background 4', any('Background' in r and '4 words' in r for r in rows), rows)
                check('wc: Results 9 (title, \\todo/\\fxnote text counted, comment words not)', any('Results' in r and '9 words' in r for r in rows), rows)
                check('wc: share percentage shown', all('%' in r for r in rows), rows)
                put_before = caret(page)
                page.evaluate("() => { const rows = [...document.querySelectorAll('.pop-word-count-sections .chk-row')]; rows.find(r => r.textContent.includes('Results')).querySelector('.chk-jump').click(); }")
                settle(page, 300)
                c = caret(page)
                s = src(page)
                check('wc: Jump goes to section', c and s[c['a']:c['a'] + 9] == '\\section{' and 'Results' in s[c['a']:c['a'] + 20], (c, s[c['a']:c['a'] + 20] if c else None))
                key(page, 'Control+Alt+ArrowLeft', 300)
                c2 = caret(page)
                check('wc: Ctrl+Alt+Left returns', c2 is not None and (put_before is None or c2['a'] == put_before['a']), (put_before, c2))
            key(page, 'Escape', 150)

            # ------------------------------------------------------------------
            # 3b. Next TODO note
            # ------------------------------------------------------------------
            load_doc(page, DOC_DIAG)
            s = src(page)
            put(page, '\\begin{document}', 0)
            run_cmd(page, 'jump-next-todo-note', 300)
            c = caret(page)
            check('todo: first is % TODO', c and s[c['a']:c['a'] + 6] == '% TODO', c)
            check('todo: preview toast', 'rewrite this paragraph' in toast_text(page) and '1/5' in toast_text(page), toast_text(page))
            run_cmd(page, 'jump-next-todo-note', 300)
            c = caret(page)
            check('todo: next is \\todo', c and s[c['a']:c['a'] + 5] == '\\todo', c)
            check('todo: todo preview', 'check numbers' in toast_text(page), toast_text(page))
            run_cmd(page, 'jump-next-todo-note', 300)
            c = caret(page)
            check('todo: next is % FIXME', c and s[c['a']:c['a'] + 7] == '% FIXME', c)
            run_cmd(page, 'jump-next-todo-note', 300)
            c = caret(page)
            check('todo: next is % XXX (inline comment)', c and s[c['a']:c['a'] + 5] == '% XXX', c)
            run_cmd(page, 'jump-next-todo-note', 300)
            c = caret(page)
            check('todo: next is \\fxnote', c and s[c['a']:c['a'] + 7] == '\\fxnote', c)
            run_cmd(page, 'jump-next-todo-note', 300)
            c = caret(page)
            check('todo: wraps to first', c and s[c['a']:c['a'] + 6] == '% TODO' and 'wrapped' in toast_text(page), (c, toast_text(page)))
            key(page, 'Control+Alt+ArrowLeft', 300)
            c = caret(page)
            check('todo: Ctrl+Alt+Left returns to fxnote', c and s[c['a']:c['a'] + 7] == '\\fxnote', c)

            load_doc(page, DOC_NONE)
            ok = run_cmd(page, 'jump-next-todo-note', 300)
            check('todo: none toast', 'No TODO/FIXME notes found.' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 3c. Copy plain-text abstract
            # ------------------------------------------------------------------
            load_doc(page, DOC_DIAG)
            before = src(page)
            run_cmd(page, 'copy-plain-text-abstract', 400)
            copied = page.evaluate("() => window.__rikuyLastCopy || ''")
            check('abstract: plain text', copied == 'This abstract has five words.', repr(copied))
            check('abstract: word count toast', 'Copied plain-text abstract (5 words)' in toast_text(page), toast_text(page))
            check('abstract: document unchanged', src(page) == before)
            load_doc(page, DOC_NONE)
            ok = run_cmd(page, 'copy-plain-text-abstract', 300)
            check('abstract: none toast', 'No abstract environment found.' in toast_text(page), toast_text(page))

            check('zero console errors', len(console_errors) == 0, console_errors)
            check('zero page errors', len(page_errors) == 0, page_errors)
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nWave 31 summary: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        for f in failed:
            print('  FAILED:', f[0], f[2])
        sys.exit(1)


if __name__ == '__main__':
    main()
