#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 28:
  1. Table Ergonomics:
     - Transpose Enclosing LaTeX Table (booktabs framing, | bars spec, tabularx, spans refused, outside toast)
     - Sort Table Rows by Current Column (numeric / lexicographic, header kept, no-header tables)
     - Convert Enclosing Table to Booktabs Rules (hlines, bars, auto \usepackage{booktabs})
  2. Environment & Math Refactoring:
     - Unwrap Enclosing LaTeX Environment (args, nested, refuses \begin{document})
     - Rename Enclosing LaTeX Environment (modal, nested same-name, Esc, refuses document)
     - Toggle \left/\right Delimiters in Enclosing Math ($..$, \[..\], equation)
  3. Academic Writing Polish:
     - Toggle Footnote at Caret (Inline <-> \footnote{...})
     - Extract Selection to Custom Preamble Macro (modal, validation, replace all, comments skipped)
     - Copy Document Section Outline as Markdown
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


def run_cmd(page, cmd_id, wait_ms=260):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


def install_clipboard_spy(page):
    page.evaluate("""() => {
        window.__w28Clip = '';
        if (!navigator.clipboard) {
            Object.defineProperty(navigator, 'clipboard', { value: {}, configurable: true });
        }
        navigator.clipboard.writeText = (t) => {
            window.__w28Clip = String(t);
            return Promise.resolve();
        };
    }""")


def clip(page):
    return page.evaluate("() => window.__w28Clip")


DOC_TABLE = r"""\documentclass{article}
\begin{document}
Outside table text.
\begin{table}[htbp]
\centering
\begin{tabular}{lcr}
\toprule
Name & Count & Price \\
\midrule
Pear & 10 & 2.5 \\
Apple & 3 & 1200 \\
Fig & 25 & 0.75 \\
\bottomrule
\end{tabular}
\end{table}

\begin{tabular}{|l|c|r|}
\hline
A & B & C \\
\hline
x1 & 2 & 3 \\
x2 & 4 & 5 \\
\hline
\end{tabular}

\begin{tabular}{ll}
\multicolumn{2}{c}{Spanned} \\
a & b \\
\end{tabular}

\begin{tabular}{lr}
Zed & $1,200$ \\
Abe & \textbf{30\%} \\
Mid & 250 \\
\end{tabular}
\end{document}
"""

DOC_ENV = r"""\documentclass{article}
\begin{document}
Plain body text here.
\begin{center}
\begin{quote}
Quoted words
\end{quote}
\end{center}

\begin{itemize}
  \item Outer item
  \begin{itemize}
    \item Inner item
  \end{itemize}
\end{itemize}

\begin{minipage}{0.5\textwidth}
Mini text
\end{minipage}
\end{document}
"""

DOC_MATH = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
Inline $(a+b) \cdot [c + (d)]$ end.
Sized $\left( x \right) + \left[ y \right]$ end.
Display:
\[
\{ y \} + (z)
\]
\begin{equation}
  f(x) = (x + 1)
\end{equation}
Not math text (plain).
\end{document}
"""

DOC_WRITE = r"""\documentclass{article}
\newcommand{\taken}{x}
\begin{document}
Word (a note) here\footnote{Old note} end.
The special term appears. Another special term again. % special term in comment
\begin{verbatim}
special term in verbatim
\end{verbatim}
Final special term.
\end{document}
"""

DOC_OUTLINE = r"""\documentclass{report}
\begin{document}
% \section{Commented}
\chapter{Intro}
\section{Background}
\subsection{Detail}
\section*{Acknowledgements}
\chapter{Methods}
\begin{verbatim}
\section{Verbatim}
\end{verbatim}
\section[Short]{Long Methods Title}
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
            # 0. Tell Me discoverability
            load_doc(page, DOC_TABLE)
            for q, label in (
                ('Transpose Enclosing LaTeX Table', 'Transpose Enclosing LaTeX Table'),
                ('Sort Table Rows by Current Column', 'Sort Table Rows by Current Column'),
                ('Convert Enclosing Table to Booktabs', 'Convert Enclosing Table to Booktabs Rules'),
                ('Unwrap Enclosing LaTeX Environment', 'Unwrap Enclosing LaTeX Environment'),
                ('Rename Enclosing LaTeX Environment', 'Rename Enclosing LaTeX Environment'),
                ('Delimiters in Enclosing Math', 'Delimiters in Enclosing Math'),
                ('Toggle Footnote at Caret', 'Toggle Footnote at Caret'),
                ('Extract Selection to Custom Preamble Macro', 'Extract Selection to Custom Preamble Macro'),
                ('Copy Document Section Outline', 'Copy Document Section Outline as Markdown'),
            ):
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 220)
                found = page.evaluate(
                    "(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl)) || document.body.textContent.includes(lbl)",
                    label)
                check('tellme_finds_' + q.replace(' ', '_')[:28], found, label)
                key(page, 'Escape', 140)

            # 1a. Transpose
            orig = src(page)
            put(page, 'Pear', 1)
            run_cmd(page, 'transpose-latex-table')
            s = src(page)
            check('transpose_booktabs',
                  '\\begin{tabular}{lcrr}' in s and 'Name & Pear & Apple & Fig \\\\' in s
                  and 'Count & 10 & 3 & 25 \\\\' in s and 'Price & 2.5 & 1200 & 0.75 \\\\' in s, s)
            tb = s[s.index('\\begin{tabular}{lcrr}'):s.index('\\end{tabular}')]
            lines = [l.strip() for l in tb.split('\n')]
            i_first = lines.index('Name & Pear & Apple & Fig \\\\')
            check('transpose_header_rule_after_first_row',
                  lines[i_first - 1] == '\\toprule' and lines[i_first + 1] == '\\midrule' and lines[-2] == '\\bottomrule', lines)
            key(page, 'Control+z', 240)
            check('transpose_single_undo', src(page) == orig, src(page))

            put(page, 'x1', 1)
            run_cmd(page, 'transpose-latex-table')
            s = src(page)
            check('transpose_bars_spec', '\\begin{tabular}{|l|c|r|}' in s and 'A & x1 & x2 \\\\' in s and 'B & 2 & 4 \\\\' in s, s)
            key(page, 'Control+z', 240)

            put(page, 'Spanned', 2)
            run_cmd(page, 'transpose-latex-table')
            check('transpose_refuses_multicolumn', src(page) == orig and 'multicolumn' in toast(page), toast(page))

            put(page, 'Outside table', 2)
            run_cmd(page, 'transpose-latex-table')
            check('transpose_outside_toast', src(page) == orig and 'tabular' in toast(page), toast(page))

            # 1b. Sort by current column
            put(page, '2.5', 1)
            run_cmd(page, 'sort-table-by-column')
            s = src(page)
            body = s[s.index('\\begin{tabular}{lcr}'):s.index('\\end{tabular}')]
            check('sort_numeric_by_price',
                  body.index('Fig & 25') < body.index('Pear & 10') < body.index('Apple & 3')
                  and body.index('Name & Count') < body.index('Fig') and '\\bottomrule' in body, body)
            key(page, 'Control+z', 240)
            check('sort_single_undo', src(page) == orig, src(page))

            put(page, 'Apple', 2)
            run_cmd(page, 'sort-table-by-column')
            s = src(page)
            body = s[s.index('\\begin{tabular}{lcr}'):s.index('\\end{tabular}')]
            check('sort_lexicographic_by_name', body.index('Apple & 3') < body.index('Fig & 25') < body.index('Pear & 10'), body)
            key(page, 'Control+z', 240)

            put(page, 'Zed', 1)
            run_cmd(page, 'sort-table-by-column')
            s = src(page)
            body = s[s.index('\\begin{tabular}{lr}'):]
            check('sort_no_header_all_rows', body.index('Abe') < body.index('Mid') < body.index('Zed'), body)
            key(page, 'Control+z', 240)

            put(page, '30', 1)
            run_cmd(page, 'sort-table-by-column')
            s = src(page)
            body = s[s.index('\\begin{tabular}{lr}'):]
            check('sort_numeric_strips_textbf_percent_commas', body.index('Abe') < body.index('Mid') < body.index('Zed') and '\\textbf{30\\%}' in body, body)
            key(page, 'Control+z', 240)
            check('sort_numeric_undo', src(page) == orig, src(page))

            put(page, 'Outside table', 2)
            run_cmd(page, 'sort-table-by-column')
            check('sort_outside_toast', src(page) == orig and 'tabular' in toast(page), toast(page))

            # 1c. Booktabs
            put(page, 'x2', 1)
            run_cmd(page, 'convert-table-to-booktabs')
            s = src(page)
            check('booktabs_convert',
                  '\\usepackage{booktabs}' in s and '\\begin{tabular}{lcr}' in s
                  and '\\toprule\nA & B & C \\\\\n\\midrule\nx1 & 2 & 3 \\\\\nx2 & 4 & 5 \\\\\n\\bottomrule' in s, s)
            key(page, 'Control+z', 240)
            check('booktabs_single_undo', src(page) == orig, src(page))

            put(page, 'Pear', 1)
            run_cmd(page, 'convert-table-to-booktabs')
            check('booktabs_already_toast', src(page) == orig and 'already' in toast(page), toast(page))

            # 2. Environments
            load_doc(page, DOC_ENV)
            orig = src(page)
            put(page, 'Quoted words', 2)
            run_cmd(page, 'unwrap-enclosing-environment')
            s = src(page)
            check('unwrap_innermost_quote', '\\begin{quote}' not in s and '\\begin{center}\nQuoted words\n\\end{center}' in s, s)
            key(page, 'Control+z', 240)
            check('unwrap_single_undo', src(page) == orig, src(page))

            put(page, 'Mini text', 2)
            run_cmd(page, 'unwrap-enclosing-environment')
            s = src(page)
            check('unwrap_removes_args', 'minipage' not in s and 'Mini text' in s, s)
            key(page, 'Control+z', 240)

            put(page, 'Plain body', 2)
            run_cmd(page, 'unwrap-enclosing-environment')
            check('unwrap_refuses_document', src(page) == orig and 'document' in toast(page), toast(page))

            # Rename modal
            put(page, 'Inner item', 2)
            run_cmd(page, 'rename-enclosing-environment')
            val = page.evaluate("() => { const i = document.querySelector('#pux28-envren-inp'); return i ? [i.value, document.activeElement === i] : null; }")
            check('rename_modal_prefilled_focused', val == ['itemize', True], val)
            page.keyboard.press('Control+a')
            page.keyboard.type('enumerate')
            key(page, 'Enter', 260)
            s = src(page)
            check('rename_nested_same_name',
                  '\\begin{itemize}\n  \\item Outer item\n  \\begin{enumerate}\n    \\item Inner item\n  \\end{enumerate}\n\\end{itemize}' in s, s)
            check('rename_modal_closed', page.evaluate("() => !document.querySelector('#pux28-envren-inp')"))
            key(page, 'Control+z', 240)
            check('rename_single_undo', src(page) == orig, src(page))

            put(page, 'Quoted words', 2)
            run_cmd(page, 'rename-enclosing-environment')
            key(page, 'Escape', 220)
            check('rename_escape_cancels', src(page) == orig and page.evaluate("() => !document.querySelector('#pux28-envren-inp')"))

            put(page, 'Plain body', 2)
            run_cmd(page, 'rename-enclosing-environment')
            check('rename_refuses_document', src(page) == orig and 'document' in toast(page) and page.evaluate("() => !document.querySelector('#pux28-envren-inp')"), toast(page))

            # Left/right
            load_doc(page, DOC_MATH)
            orig = src(page)
            put(page, 'a+b', 1)
            run_cmd(page, 'toggle-left-right-delimiters')
            s = src(page)
            check('leftright_add_inline', '$\\left(a+b\\right) \\cdot \\left[c + \\left(d\\right)\\right]$' in s, s)
            key(page, 'Control+z', 240)
            check('leftright_single_undo', src(page) == orig, src(page))

            put(page, 'a+b', 1)
            run_cmd(page, 'toggle-left-right-delimiters')
            put(page, 'a+b', 1)
            run_cmd(page, 'toggle-left-right-delimiters')
            check('leftright_roundtrip', src(page) == orig, src(page))

            put(page, 'x \\right', 0)
            run_cmd(page, 'toggle-left-right-delimiters')
            s = src(page)
            check('leftright_strip_sized', '$( x ) + [ y ]$' in s, s)
            key(page, 'Control+z', 240)

            put(page, 'y \\}', 0)
            run_cmd(page, 'toggle-left-right-delimiters')
            s = src(page)
            check('leftright_display', '\\left\\{ y \\right\\} + \\left(z\\right)' in s, s)
            key(page, 'Control+z', 240)

            put(page, 'f(x)', 3)
            run_cmd(page, 'toggle-left-right-delimiters')
            s = src(page)
            check('leftright_equation_env', 'f\\left(x\\right) = \\left(x + 1\\right)' in s, s)
            key(page, 'Control+z', 240)
            check('leftright_equation_undo', src(page) == orig, src(page))

            put(page, 'Not math', 2)
            run_cmd(page, 'toggle-left-right-delimiters')
            check('leftright_outside_math_toast', src(page) == orig and 'math' in toast(page), toast(page))

            # 3. Writing polish
            load_doc(page, DOC_WRITE)
            orig = src(page)
            put(page, 'Old note', 2)
            run_cmd(page, 'toggle-footnote-inline')
            s = src(page)
            check('footnote_unwrap_inline', 'here (Old note) end.' in s and '\\footnote{Old note}' not in s, s)
            key(page, 'Control+z', 240)
            check('footnote_unwrap_undo', src(page) == orig, src(page))

            put(page, 'a note', 2)
            run_cmd(page, 'toggle-footnote-inline')
            s = src(page)
            check('footnote_wrap_paren', 'Word\\footnote{a note} here' in s, s)
            key(page, 'Control+z', 240)

            select_range(page, '(a note)')
            run_cmd(page, 'toggle-footnote-inline')
            s = src(page)
            check('footnote_wrap_selected_paren_strips', 'Word\\footnote{a note} here' in s, s)
            key(page, 'Control+z', 240)

            select_range(page, 'Word')
            run_cmd(page, 'toggle-footnote-inline')
            s = src(page)
            check('footnote_wrap_selection', '\\footnote{Word} (a note)' in s, s)
            key(page, 'Control+z', 240)
            check('footnote_wrap_undo', src(page) == orig, src(page))

            put(page, 'here', 1)
            run_cmd(page, 'toggle-footnote-inline')
            check('footnote_nothing_toast', src(page) == orig, toast(page))

            # Extract macro
            put(page, 'special term', 2)
            run_cmd(page, 'extract-selection-to-macro')
            check('macro_empty_selection_toast', page.evaluate("() => !document.querySelector('#pux28-macro-inp')") and 'Select' in toast(page), toast(page))

            select_range(page, 'special term')
            run_cmd(page, 'extract-selection-to-macro')
            st = page.evaluate("() => { const i = document.querySelector('#pux28-macro-inp'); const c = document.querySelector('#pux28-macro-all'); return i ? [document.activeElement === i, c && c.checked] : null; }")
            check('macro_modal_focused_checked', st == [True, True], st)
            page.keyboard.type('\\term')
            key(page, 'Enter', 280)
            s = src(page)
            check('macro_extract_all',
                  '\\newcommand{\\term}{special term}\n\\begin{document}' in s
                  and 'The \\term appears. Another \\term again. % special term in comment' in s
                  and 'special term in verbatim' in s and 'Final \\term.' in s, s)
            key(page, 'Control+z', 240)
            check('macro_single_undo', src(page) == orig, src(page))

            select_range(page, 'special term')
            run_cmd(page, 'extract-selection-to-macro')
            page.keyboard.type('taken')
            settle(page, 150)
            key(page, 'Enter', 200)
            check('macro_rejects_defined_name', src(page) == orig and page.evaluate("() => !!document.querySelector('#pux28-macro-inp')"))
            page.keyboard.press('Control+a')
            page.keyboard.type('bad name1')
            settle(page, 150)
            err = page.evaluate("() => document.querySelector('#pux28-macro-status').textContent")
            check('macro_rejects_invalid_name', 'letters' in err, err)
            page.keyboard.press('Control+a')
            page.keyboard.type('one')
            page.evaluate("() => { document.querySelector('#pux28-macro-all').click(); }")
            key(page, 'Enter', 280)
            s = src(page)
            check('macro_selection_only',
                  '\\newcommand{\\one}{special term}' in s and 'The \\one appears. Another special term again.' in s
                  and 'Final special term.' in s, s)
            key(page, 'Control+z', 240)
            check('macro_selection_only_undo', src(page) == orig, src(page))

            select_range(page, 'special term')
            run_cmd(page, 'extract-selection-to-macro')
            key(page, 'Escape', 220)
            check('macro_escape_cancels', src(page) == orig and page.evaluate("() => !document.querySelector('#pux28-macro-inp')"))

            # Outline
            load_doc(page, DOC_OUTLINE)
            install_clipboard_spy(page)
            orig = src(page)
            run_cmd(page, 'copy-section-outline')
            c = clip(page)
            expected = '- 1 Intro\n  - 1.1 Background\n    - 1.1.1 Detail\n  - Acknowledgements\n- 2 Methods\n  - 2.1 Long Methods Title'
            check('outline_markdown', c == expected, c)
            check('outline_toast_count', '6 headings' in toast(page), toast(page))
            check('outline_no_edit', src(page) == orig)

            load_doc(page, DOC_WRITE)
            run_cmd(page, 'copy-section-outline')
            check('outline_none_toast', 'No section headings' in toast(page), toast(page))

            check('zero_console_errors', len(console_errors) == 0, console_errors)
            check('zero_page_errors', len(page_errors) == 0, page_errors)
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSummary: {len(results) - len(failed)}/{len(results)} passed')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
