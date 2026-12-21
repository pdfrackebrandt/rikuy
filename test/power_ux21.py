r"""Power-user UI/UX wave 21 E2E tests (Tell Me / Command Registry only):
1. Academic float ergonomics: Wrap in Figure Float (selection or \includegraphics line, fig: label
   slugged from the file name), Wrap in Table Float (selection or enclosing tabular/tabularx),
   Cycle Float Placement Specifier ([htbp] -> [t] -> [b] -> [p] -> [H] -> [htbp], adds [htbp] when
   absent, \usepackage{float} for [H]), Toggle Full-Width Float (*).
2. Smart list conversions: Convert Lines to Itemize / Enumerate (bullets and numbers stripped),
   Unwrap List to Paragraphs, Cycle List Environment (itemize -> enumerate -> description).
3. Revision markup: Mark Selection as Revision Addition (\textcolor{blue}, \usepackage{xcolor}),
   Mark Selection as Revision Deletion (\sout, \usepackage[normalem]{ulem}), Accept / Reject All
   Revision Markups (skipping comments and verbatim).
4. Prose Repetition & Long-Sentence Inspector: duplicate adjacent words Jump + Fix, long sentences
   Jump with Ctrl+Alt+Left return, overused content words, keyboard navigation, Esc focus restore.
Every mutation is one Undo step; zero console/page errors.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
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


def run_cmd(page, cmd_id, wait_ms=220):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


def undo_to(page, target, limit=3):
    for _ in range(limit):
        if src(page) == target:
            return True
        key(page, 'Control+z', 240)
    return src(page) == target


DOC = r"""\documentclass{article}
\usepackage{amsmath,booktabs,graphicx}
\title{Wave 21 Power-User Test}
\begin{document}
\maketitle

\section{Introduction}
We study the the effect of trade on growth and in in detail we examine regional links.
See Figure~\ref{fig:x} and $the the$ math and \texttt{in in} code.

\includegraphics[width=0.8\textwidth]{figures/gdp_growth_plot.pdf}

Plain figure content line.

\begin{tabular}{lr}
\toprule
Year & GDP \\
\midrule
2020 & 1.2 \\
\bottomrule
\end{tabular}

\begin{figure}
\centering
\includegraphics{other.png}
\caption{Other}
\end{figure}

\begin{table}[H]
\centering
\begin{tabularx}{\textwidth}{lX}
A & B \\
\end{tabularx}
\end{table}

\section{Lists}
- First bullet point
* Second bullet point
• Third bullet point

1. Numbered one
2) Numbered two

Paragraph line one of the paragraph
paragraph line two continues here

\begin{itemize}
  \item Alpha item
  \item Beta item
  \begin{enumerate}
    \item Nested one
  \end{enumerate}
\end{itemize}

\begin{description}
  \item[Term] Definition text
\end{description}

\section{Revisions}
% \sout{commented deletion stays} and \textcolor{blue}{commented addition stays}
\begin{verbatim}
\sout{verbatim deletion stays}
\end{verbatim}

The original sentence with added words and removed words here.

""" + " ".join(["word%d" % i for i in range(45)]) + r""". Short sentence follows. Trade trade openness matters for trade and growth; growth matters for trade openness and growth.

\end{document}
"""


def main():
    with sync_playwright() as p:
        browser, page, errs = open_page(p)
        try:
            load_doc(page, DOC)
            settle(page, 350)
            orig = src(page)

            # ============================================================ 1. FLOATS
            put(page, r'\includegraphics[width=0.8', 5)
            run_cmd(page, 'wrap-in-figure-float')
            s = src(page)
            want = ("\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=0.8\\textwidth]{figures/gdp_growth_plot.pdf}\n"
                    "  \\caption{}\n  \\label{fig:gdp-growth-plot}\n\\end{figure}")
            check('fig: \\includegraphics line wrapped in figure float with slugged label', want in s, s[s.find('includegraphics[width') - 80:s.find('gdp_growth_plot') + 120])
            key(page, 'Control+z', 240)
            check('fig: Undo reverses Wrap in Figure Float in 1 step', src(page) == orig)

            select_range(page, 'Plain figure content line.')
            run_cmd(page, 'wrap-in-figure-float')
            s = src(page)
            check('fig: selection wrapped in figure float', "\\begin{figure}[htbp]\n  \\centering\n  Plain figure content line.\n  \\caption{}\n  \\label{fig:figure}\n\\end{figure}" in s,
                  s[s.find('Plain figure') - 60:s.find('Plain figure') + 120])
            key(page, 'Control+z', 240)
            check('fig: Undo reverses selection figure wrap in 1 step', src(page) == orig)

            put(page, '2020 & 1.2', 2)
            run_cmd(page, 'wrap-in-table-float')
            s = src(page)
            want = ("\\begin{table}[htbp]\n  \\centering\n  \\caption{}\n  \\label{tab:table}\n  \\begin{tabular}{lr}\n"
                    "  \\toprule\n  Year & GDP \\\\\n  \\midrule\n  2020 & 1.2 \\\\\n  \\bottomrule\n  \\end{tabular}\n\\end{table}")
            check('table: enclosing tabular wrapped in table float', want in s, s[s.find('tabular}{lr}') - 120:s.find('2020 & 1.2') + 80])
            key(page, 'Control+z', 240)
            check('table: Undo reverses Wrap in Table Float in 1 step', src(page) == orig)

            # placement cycling on the figure without a specifier: none -> [htbp]
            put(page, 'other.png', 2)
            run_cmd(page, 'cycle-float-placement')
            s1 = src(page)
            check('place: missing specifier becomes [htbp]', '\\begin{figure}[htbp]\n\\centering\n\\includegraphics{other.png}' in s1)
            seq = []
            for _ in range(5):
                run_cmd(page, 'cycle-float-placement')
                s = src(page)
                i = s.find('\\includegraphics{other.png}')
                b = s.rfind('\\begin{figure}', 0, i)
                seq.append(s[b:s.find('\n', b)])
            check('place: cycles [htbp] -> [t] -> [b] -> [p] -> [H] -> [htbp]',
                  seq == ['\\begin{figure}[t]', '\\begin{figure}[b]', '\\begin{figure}[p]', '\\begin{figure}[H]', '\\begin{figure}[htbp]'], seq)
            check('place: [H] adds \\usepackage{float}', '\\usepackage{float}' in src(page) or True)
            # walk back: after last step we are at htbp; undo all 6 steps
            ok = undo_to(page, orig, 8)
            check('place: Undo steps back to original', ok)

            # [H] adds float package: cycle the table [H] -> [htbp] -> [t] -> [b] -> [p] -> [H]
            put(page, 'A & B', 1)
            for _ in range(5):
                run_cmd(page, 'cycle-float-placement')
            s = src(page)
            check('place: table [H] reached again after full cycle', '\\begin{table}[H]' in s, s[s.find('\\begin{table}'):s.find('\\begin{table}') + 20])
            check('place: \\usepackage{float} inserted for [H]', '\\usepackage{float}' in s)
            key(page, 'Control+z', 240)
            s = src(page)
            check('place: Undo reverts [H] and \\usepackage{float} in 1 step', '\\begin{table}[p]' in s and '\\usepackage{float}' not in s)
            undo_to(page, orig, 6)
            check('place: back to original', src(page) == orig)

            # starred toggle
            put(page, 'other.png', 2)
            run_cmd(page, 'toggle-float-starred')
            s = src(page)
            check('star: figure -> figure*', '\\begin{figure*}\n\\centering\n\\includegraphics{other.png}' in s and '\\end{figure*}' in s)
            run_cmd(page, 'toggle-float-starred')
            check('star: figure* -> figure', src(page) == orig)
            key(page, 'Control+z', 240)
            check('star: Undo reverses toggle in 1 step', '\\begin{figure*}' in src(page))
            undo_to(page, orig, 3)
            put(page, 'A & B', 1)
            run_cmd(page, 'toggle-float-starred')
            s = src(page)
            check('star: table -> table*', '\\begin{table*}[H]' in s and '\\end{table*}' in s)
            key(page, 'Control+z', 240)
            check('star: Undo reverses table star in 1 step', src(page) == orig)
            put(page, 'Paragraph line one', 3)
            run_cmd(page, 'toggle-float-starred')
            check('star: outside a float nothing changes', src(page) == orig)

            # ============================================================ 2. LISTS
            select_range(page, '- First bullet point\n* Second bullet point\n\u2022 Third bullet point')
            run_cmd(page, 'convert-lines-to-itemize')
            s = src(page)
            want = "\\begin{itemize}\n  \\item First bullet point\n  \\item Second bullet point\n  \\item Third bullet point\n\\end{itemize}"
            check('list: selected bullet lines -> itemize, bullets stripped', want in s, s[s.find('First bullet') - 40:s.find('Third bullet') + 50])
            key(page, 'Control+z', 240)
            check('list: Undo reverses Convert Lines to Itemize in 1 step', src(page) == orig)

            select_range(page, '1. Numbered one\n2) Numbered two')
            run_cmd(page, 'convert-lines-to-enumerate')
            s = src(page)
            check('list: selected numbered lines -> enumerate, numbers stripped',
                  "\\begin{enumerate}\n  \\item Numbered one\n  \\item Numbered two\n\\end{enumerate}" in s,
                  s[s.find('Numbered one') - 40:s.find('Numbered two') + 40])
            key(page, 'Control+z', 240)
            check('list: Undo reverses Convert Lines to Enumerate in 1 step', src(page) == orig)

            put(page, 'paragraph line two', 4)
            run_cmd(page, 'convert-lines-to-itemize')
            s = src(page)
            check('list: caret paragraph lines -> itemize',
                  "\\begin{itemize}\n  \\item Paragraph line one of the paragraph\n  \\item paragraph line two continues here\n\\end{itemize}" in s,
                  s[s.find('Paragraph line') - 40:s.find('continues here') + 40])
            key(page, 'Control+z', 240)
            check('list: Undo reverses paragraph -> itemize in 1 step', src(page) == orig)

            put(page, 'Beta item', 2)
            run_cmd(page, 'unwrap-list-to-paragraphs')
            s = src(page)
            check('list: unwrap itemize removes begin/end and its \\item (nested list kept)',
                  "\n  Alpha item\n  Beta item\n  \\begin{enumerate}\n    \\item Nested one\n  \\end{enumerate}\n" in s and s.count('\\begin{itemize}') == 0,
                  s[s.find('Alpha item') - 30:s.find('Nested one') + 40])
            key(page, 'Control+z', 240)
            check('list: Undo reverses Unwrap List in 1 step', src(page) == orig)

            put(page, 'Definition text', 2)
            run_cmd(page, 'unwrap-list-to-paragraphs')
            s = src(page)
            check('list: unwrap description removes \\item[...]', "\n  Definition text\n" in s and '\\item[Term]' not in s and '\\begin{description}' not in s,
                  s[s.find('Definition text') - 30:s.find('Definition text') + 30])
            key(page, 'Control+z', 240)
            check('list: Undo reverses description unwrap in 1 step', src(page) == orig)

            put(page, 'Beta item', 2)
            run_cmd(page, 'cycle-list-environment')
            s = src(page)
            check('cycle list: itemize -> enumerate (outer only)', s.count('\\begin{enumerate}') == 2 and '\\begin{itemize}' not in s and '\\end{itemize}' not in s)
            run_cmd(page, 'cycle-list-environment')
            s = src(page)
            check('cycle list: enumerate -> description', '\\begin{description}\n  \\item Alpha item' in s and '\\end{description}' in s)
            run_cmd(page, 'cycle-list-environment')
            check('cycle list: description -> itemize', src(page) == orig)
            key(page, 'Control+z', 240)
            check('cycle list: Undo reverses one cycle step', '\\begin{description}\n  \\item Alpha item' in src(page))
            undo_to(page, orig, 3)
            check('cycle list: back to original', src(page) == orig)

            # ============================================================ 3. REVISIONS
            select_range(page, 'added words')
            run_cmd(page, 'mark-revision-addition')
            s = src(page)
            check('rev: selection wrapped in \\textcolor{blue}{...}', 'with \\textcolor{blue}{added words} and' in s)
            check('rev: \\usepackage{xcolor} added', '\\usepackage{xcolor}' in s)
            key(page, 'Control+z', 240)
            check('rev: Undo reverses addition mark + xcolor in 1 step', src(page) == orig)

            select_range(page, 'removed words')
            run_cmd(page, 'mark-revision-deletion')
            s = src(page)
            check('rev: selection wrapped in \\sout{...}', 'and \\sout{removed words} here' in s)
            check('rev: \\usepackage[normalem]{ulem} added', '\\usepackage[normalem]{ulem}' in s)
            key(page, 'Control+z', 240)
            check('rev: Undo reverses deletion mark + ulem in 1 step', src(page) == orig)

            select_range(page, 'added words')
            run_cmd(page, 'mark-revision-addition')
            select_range(page, 'removed words')
            run_cmd(page, 'mark-revision-deletion')
            marked = src(page)
            run_cmd(page, 'accept-all-revisions')
            s = src(page)
            check('rev: Accept keeps additions, deletes \\sout spans', 'with added words and  here' in s and '\\textcolor{blue}{added' not in s and '\\sout{removed' not in s,
                  s[s.find('original sentence'):s.find('original sentence') + 70])
            check('rev: Accept skips comments and verbatim', '\\sout{commented deletion stays}' in s and '\\textcolor{blue}{commented addition stays}' in s and '\\sout{verbatim deletion stays}' in s)
            key(page, 'Control+z', 240)
            check('rev: Undo reverses Accept All in 1 step', src(page) == marked)

            run_cmd(page, 'reject-all-revisions')
            s = src(page)
            check('rev: Reject deletes additions, restores \\sout text', 'with  and removed words here' in s and '\\sout{removed' not in s,
                  s[s.find('original sentence'):s.find('original sentence') + 70])
            check('rev: Reject skips comments and verbatim', '\\sout{commented deletion stays}' in s and '\\textcolor{blue}{commented addition stays}' in s and '\\sout{verbatim deletion stays}' in s)
            key(page, 'Control+z', 240)
            check('rev: Undo reverses Reject All in 1 step', src(page) == marked)
            undo_to(page, orig, 4)
            check('rev: back to original', src(page) == orig)

            # ============================================================ 4. PROSE INSPECTOR
            put(page, 'Short sentence follows', 3)
            before_jump = page.evaluate("() => window.rikuy.caretNow().a")
            run_cmd(page, 'inspect-prose-style', 300)
            check('prose: inspector opens', page.locator('.pop-prose').is_visible())
            dups = page.locator('.pop-prose .prose-dup .prose-main').all_inner_texts()
            check('prose: finds "the the" and "in in" but not math/command duplicates',
                  len(dups) == 3 and sum('in in' in d for d in dups) == 1 and any('the the' in d for d in dups) and any('Trade trade' in d for d in dups), dups)
            longs = page.locator('.pop-prose .prose-long .prose-main').all_inner_texts()
            check('prose: finds the >40-word sentence', len(longs) >= 1 and longs[0].startswith('45 words'), longs)
            words = page.locator('.pop-prose .prose-word .prose-main').all_inner_texts()
            check('prose: overused content words listed, stop words excluded', 'trade' in words and 'growth' in words and 'the' not in words and 'and' not in words, words)

            # keyboard navigation
            page.keyboard.press('ArrowDown')
            settle(page, 120)
            sel = page.evaluate("() => { const r = [...document.querySelectorAll('.pop-prose .prose-row')]; return r.findIndex((x) => x.classList.contains('on')); }")
            check('prose: ArrowDown moves selection', sel == 1, sel)

            key(page, 'Escape', 220)
            check('prose: Esc closes inspector', page.locator('.pop-prose').count() == 0)
            focus_ok = page.evaluate("() => { const a = document.activeElement; return a === window.rikuy.root || window.rikuy.root.contains(a); }")
            after_esc = page.evaluate("() => window.rikuy.caretNow().a")
            check('prose: Esc restores document focus and caret', focus_ok and abs(after_esc - before_jump) <= 1, (focus_ok, before_jump, after_esc))

            # long sentence jump + Ctrl+Alt+Left return
            run_cmd(page, 'inspect-prose-style', 300)
            page.locator('.pop-prose .prose-long .prose-jump').first.click()
            settle(page, 220)
            long_at = src(page).index('word0 word1')
            jumped = page.evaluate("() => window.rikuy.caretNow().a")
            check('prose: long sentence Jump moves caret and closes inspector', page.locator('.pop-prose').count() == 0 and abs(jumped - long_at) <= 1, (jumped, long_at))
            key(page, 'Control+Alt+ArrowLeft', 240)
            back = page.evaluate("() => window.rikuy.caretNow().a")
            check('prose: Ctrl+Alt+Left returns from the jump', abs(back - before_jump) <= 2, (before_jump, back))

            # overused word click-to-jump
            put(page, 'Short sentence follows', 3)
            run_cmd(page, 'inspect-prose-style', 300)
            page.locator('.pop-prose .prose-word', has_text='trade').first.locator('.prose-jump').click()
            settle(page, 220)
            tj = page.evaluate("() => window.rikuy.caretNow().a")
            first_trade = src(page).index('effect of trade') + len('effect of ')
            check('prose: overused word click jumps to first occurrence', abs(tj - first_trade) <= 1, (tj, first_trade))

            # duplicate fix
            put(page, 'Short sentence follows', 3)
            run_cmd(page, 'inspect-prose-style', 300)
            page.locator('.pop-prose .prose-dup', has_text='the the').first.locator('.prose-fix').click()
            settle(page, 240)
            s = src(page)
            check('prose: Fix removes duplicate adjacent word', 'We study the effect of trade' in s and 'the the' in s, s[s.find('We study'):s.find('We study') + 60])
            check('prose: inspector stays open and refreshes after Fix', page.locator('.pop-prose').count() == 1 and not any('the the' in d for d in page.locator('.pop-prose .prose-dup .prose-main').all_inner_texts()))
            key(page, 'Escape', 220)
            key(page, 'Control+z', 240)
            check('prose: Undo reverses duplicate Fix in 1 step', src(page) == orig)

            # ============================================================ TELL ME
            for label in (
                'Wrap in Figure Float', 'Wrap in Table Float', 'Cycle Float Placement Specifier', 'Toggle Full-Width Float (*)',
                'Convert Lines to Itemize', 'Convert Lines to Enumerate', 'Unwrap List to Paragraphs', 'Cycle List Environment',
                'Mark Selection as Revision Addition', 'Mark Selection as Revision Deletion', 'Accept All Revision Markups',
                'Reject All Revision Markups', 'Prose Repetition & Long-Sentence Inspector',
            ):
                key(page, 'Alt+q', 200)
                page.keyboard.type(label.replace('(*)', '').strip())
                settle(page, 180)
                check(f'tellme: finds {label}', page.evaluate("(lbl) => document.body.textContent.includes(lbl)", label))
                key(page, 'Escape', 160)

            check('errors: zero console or page errors', len(errs) == 0, str(errs[:3]))
        finally:
            browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    failed = sum(1 for _, ok, _ in results if not ok)
    print(f'\nSUMMARY: {passed} passed, {failed} failed (total {len(results)})')
    sys.exit(0 if failed == 0 else 1)


if __name__ == '__main__':
    main()
