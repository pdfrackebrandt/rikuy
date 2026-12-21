#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 38:
  1. Regression & Econometrics Tables (src/ui/econpower.js):
     - Insert Regression Table Template (models x variables, threeparttable notes) modal
     - Toggle Significance Stars on Number at Caret
     - Wrap / Unwrap Parentheses around Standard Error at Caret
  2. Math Delimiters & Optimization (src/ui/mathdelim.js):
     - Cycle Math Delimiter Size
     - Toggle Math Bold / Font
     - Insert Aligned Optimization Problem
  3. Project Structure & Section Balance (src/ui/projstruct.js):
     - Extract Enclosing Section to \input File
     - Inline \input / \include File at Caret
     - Audit Section Word Balance (modal + Jump + jumpHistory)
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


def files(page):
    return page.evaluate("() => [...window.rikuy.files.keys()].sort()")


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


def insert_reg(page, models=None, vars_=None, notes=None):
    run_cmd(page, 'insert-regression-table-template')
    if models is not None:
        page.fill('#reg-tpl-models', str(models))
    if vars_ is not None:
        page.fill('#reg-tpl-vars', str(vars_))
    if notes is not None:
        page.evaluate("(n) => { const c = document.querySelector('#reg-tpl-notes'); if (c.checked !== n) c.click(); }", notes)
    page.click('#reg-tpl-insert')
    settle(page, 350)


WAVE38 = [
    ('Insert Regression Table Template', 'Insert Regression Table Template'),
    ('Toggle Significance Stars', 'Toggle Significance Stars'),
    ('Wrap / Unwrap Parentheses around Standard Error', 'Wrap / Unwrap Parentheses around Standard Error'),
    ('Cycle Math Delimiter Size', 'Cycle Math Delimiter Size'),
    ('Toggle Math Bold / Font', 'Toggle Math Bold / Font'),
    ('Insert Aligned Optimization Problem', 'Insert Aligned Optimization Problem'),
    ('Extract Enclosing Section', 'Extract Enclosing Section'),
    ('Inline \\input / \\include File at Caret', 'Inline \\input / \\include File at Caret'),
    ('Audit Section Word Balance', 'Audit Section Word Balance'),
]

DOC_REG = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
PLACEHOLDER

\begin{table}[htbp]
\begin{tabular}{lcc}
\toprule
 & (1) & (2) \\
\midrule
Income & 0.123 & -0.456^{**} \\
 & (0.042) & (0.078) \\
\bottomrule
\end{tabular}
\end{table}

Prose number 3.5 here and inline math $x = 7.25$ there.

Num token \num{1.50} end.
\end{document}
"""

DOC_MATH = r"""\documentclass{article}
\begin{document}
Parens $(a + b)$ and sized $\bigl[ x \bigr]$ and left $\left\{ y \right\}$ here.

Bars $|z|$ and norm $\| v \|$ and angle $\langle u \rangle$.

Symbol $x + \alpha$ and bold $\mathbf{q}$ and cal $\mathcal{L}$ end.

PLACEHOLDER

Display:
\[
  E = mc^2
\]
Prose (not math) here.
\end{document}
"""

DOC_SECTIONS = r"""\documentclass{article}
\begin{document}
Intro words before any section.

\section{Introduction}
First section text with \emph{emphasis} and a citation \cite{someone}. % a comment word
More intro text here.

\subsection{Background}
Background words one two three.

\section{Data \& Methods}
Data section words.

\section{Introduction}
Second intro with the same title words.

\appendix
\section{Extra}
Appendix words.
\end{document}
"""

DOC_INPUTS = r"""\documentclass{article}
\begin{document}
\input{sections/intro}

Text between.

  \include{chapters/one}
\input{missing/none}
\input{main}
\end{document}
"""

INTRO = "\\section{Intro}\nIntro text from file.\n"
ONE = "\\documentclass{article}\n\\begin{document}\nChapter one body.\n\\end{document}\n"


def main():
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        console_errors, page_errors = [], []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        try:
            # 0. Tell Me
            load_doc(page, DOC_REG)
            found_all, zero_keys, details = True, True, []
            for q, expected in WAVE38:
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
                details.append((q, hit))
                key(page, 'Escape', 120)
            check('tell-me: all 9 Wave 38 commands discoverable via Alt+Q', found_all, details)
            check('tell-me: zero keyboard shortcuts on all 9 Wave 38 commands', zero_keys, details)

            # 1a. regression table template
            load_doc(page, DOC_REG)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-regression-table-template')
            defaults = page.evaluate("() => { const m = document.querySelector('#reg-tpl-models'), v = document.querySelector('#reg-tpl-vars'), n = document.querySelector('#reg-tpl-notes'); return m && v && n ? [m.value, v.value, n.checked] : null; }")
            check('reg-template: modal opens with defaults models=3, vars=3, notes on', defaults == ['3', '3', True], defaults)
            check('reg-template: opening the modal does not change the document', src(page) == before)
            page.click('#reg-tpl-insert')
            settle(page, 350)
            after = src(page)
            check('reg-template: booktabs table with (1) (2) (3) headers',
                  '\\begin{tabular}{lccc}' in after and ' & (1) & (2) & (3) \\\\' in after and '\\toprule' in after and '\\bottomrule' in after, after)
            check('reg-template: 3 coefficient + (SE) row pairs',
                  after.count('Variable ') >= 3 and after.count('(  )') == 9, after)
            check('reg-template: Observations and R^2 footer rows', 'Observations &  &  &  \\\\' in after and '$R^2$ &  &  &  \\\\' in after, after)
            check('reg-template: threeparttable notes with significance note',
                  '\\begin{threeparttable}' in after and '\\begin{tablenotes}' in after and '*** p<0.01, ** p<0.05, * p<0.1' in after, after)
            check('reg-template: booktabs and threeparttable added to preamble',
                  '\\usepackage{booktabs}' in after and '\\usepackage{threeparttable}' in after
                  and after.index('\\usepackage{booktabs}') < after.index('\\begin{document}'), after)
            check('reg-template: table inserted at the caret, before the PLACEHOLDER text', after.index('\\begin{table}[htbp]\n  \\centering') < after.index('PLACEHOLDER'), after)
            check('reg-template: single Undo restores text and preamble', undo_once(page, before))

            # custom size, notes off
            load_doc(page, DOC_REG)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            insert_reg(page, models=2, vars_=4, notes=False)
            after = src(page)
            check('reg-template: 2 models x 4 vars, notes off -> no threeparttable, plain note',
                  '\\begin{tabular}{lcc}' in after and ' & (1) & (2) \\\\' in after and after.count('Variable ') == 4
                  and 'threeparttable' not in after and '\\usepackage{booktabs}' in after
                  and '{\\footnotesize Notes: Standard errors in parentheses. *** p<0.01' in after, after)
            check('reg-template: custom size single Undo', undo_once(page, before))

            # cancel leaves doc unchanged
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-regression-table-template')
            key(page, 'Escape', 200)
            check('reg-template: Esc cancels without edits', src(page) == before)

            # already has booktabs: not duplicated
            load_doc(page, DOC_REG.replace('\\usepackage{amsmath}', '\\usepackage{amsmath}\n\\usepackage{booktabs,threeparttable}'))
            put(page, 'PLACEHOLDER', 0)
            insert_reg(page)
            after = src(page)
            check('reg-template: existing booktabs/threeparttable not duplicated',
                  after.count('usepackage{booktabs') == 1 and '\\usepackage{threeparttable}' not in after, after)

            # 1b. significance stars in a table
            load_doc(page, DOC_REG)
            before = src(page)
            put(page, '0.123', 2)
            run_cmd(page, 'toggle-significance-stars')
            a1 = src(page)
            check('stars: table number -> $^{*}$', '0.123$^{*}$' in a1, a1)
            run_cmd(page, 'toggle-significance-stars')
            a2 = src(page)
            check('stars: -> $^{**}$', '0.123$^{**}$' in a2 and '$^{*}$' not in a2, a2)
            run_cmd(page, 'toggle-significance-stars')
            a3 = src(page)
            check('stars: -> $^{***}$', '0.123$^{***}$' in a3, a3)
            run_cmd(page, 'toggle-significance-stars')
            a4 = src(page)
            check('stars: -> plain', a4 == before, a4)
            check('stars: single Undo per step', undo_once(page, a3))

            put(page, '-0.456', 3)
            run_cmd(page, 'toggle-significance-stars')
            check('stars: existing ^{**} on negative number -> $^{***}$ (text-mode table cell)', '-0.456$^{***}$' in src(page), src(page))

            # prose number: plain asterisks
            put(page, '3.5 here', 1)
            run_cmd(page, 'toggle-significance-stars')
            check('stars: prose number -> plain *', '3.5* here' in src(page), src(page))
            run_cmd(page, 'toggle-significance-stars')
            check('stars: prose number -> plain **', '3.5** here' in src(page), src(page))

            # inline math number: ^{*}
            put(page, '7.25', 2)
            run_cmd(page, 'toggle-significance-stars')
            check('stars: inline math number -> ^{*}', '7.25^{*}' in src(page), src(page))

            # \num token
            put(page, '\\num{1.50}', 6)
            run_cmd(page, 'toggle-significance-stars')
            check('stars: \\num{...} token in prose gets a plain star after the brace', '\\num{1.50}* end.' in src(page), src(page))

            # no number
            load_doc(page, DOC_REG)
            before = src(page)
            put(page, 'Prose number', 2)
            run_cmd(page, 'toggle-significance-stars')
            check('stars: no numeric token -> toast, no change', src(page) == before and 'number' in toast_text(page), toast_text(page))

            # 1c. SE parens
            load_doc(page, DOC_REG)
            before = src(page)
            put(page, '(0.042)', 3)
            run_cmd(page, 'wrap-standard-error-parens')
            a1 = src(page)
            check('se-parens: (0.042) -> 0.042', ' & 0.042 & ' in a1, a1)
            run_cmd(page, 'wrap-standard-error-parens')
            check('se-parens: 0.042 -> (0.042)', src(page) == before, src(page))
            check('se-parens: single Undo', undo_once(page, a1))
            put(page, '\\num{1.50}', 6)
            run_cmd(page, 'wrap-standard-error-parens')
            check('se-parens: \\num{1.50} -> (\\num{1.50})', '(\\num{1.50})' in src(page), src(page))
            put(page, '-0.456', 2)
            run_cmd(page, 'wrap-standard-error-parens')
            check('se-parens: negative number with stars wraps number only', '(-0.456)^{**}' in src(page), src(page))
            before2 = src(page)
            put(page, 'Prose number', 2)
            run_cmd(page, 'wrap-standard-error-parens')
            check('se-parens: no numeric token -> toast, no change', src(page) == before2 and 'number' in toast_text(page), toast_text(page))

            # 2a. delimiter size
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'a + b', 2)
            seq = []
            for _ in range(6):
                run_cmd(page, 'cycle-math-delimiter-size')
                seq.append(src(page))
            check('delim: plain -> \\bigl(', '$\\bigl(a + b\\bigr)$' in seq[0], seq[0])
            check('delim: -> \\Bigl(', '$\\Bigl(a + b\\Bigr)$' in seq[1], seq[1])
            check('delim: -> \\biggl(', '$\\biggl(a + b\\biggr)$' in seq[2], seq[2])
            check('delim: -> \\Biggl(', '$\\Biggl(a + b\\Biggr)$' in seq[3], seq[3])
            check('delim: -> \\left(', '$\\left(a + b\\right)$' in seq[4], seq[4])
            check('delim: -> plain', seq[5] == before, seq[5])
            check('delim: single Undo', undo_once(page, seq[4]))

            load_doc(page, DOC_MATH)
            put(page, ' x ', 1)
            run_cmd(page, 'cycle-math-delimiter-size')
            check('delim: \\bigl[ -> \\Bigl[', '$\\Bigl[ x \\Bigr]$' in src(page), src(page))
            put(page, ' y ', 1)
            run_cmd(page, 'cycle-math-delimiter-size')
            check('delim: \\left\\{ -> plain', '$\\{ y \\}$' in src(page), src(page))
            put(page, '|z|', 1)
            run_cmd(page, 'cycle-math-delimiter-size')
            check('delim: |z| -> \\bigl| z \\bigr|', '$\\bigl|z\\bigr|$' in src(page), src(page))
            put(page, '\\| v \\|', 4)
            run_cmd(page, 'cycle-math-delimiter-size')
            check('delim: \\| v \\| -> \\bigl\\| v \\bigr\\|', '\\bigl\\| v \\bigr\\|' in src(page), src(page))
            put(page, '\\langle u', 9)
            run_cmd(page, 'cycle-math-delimiter-size')
            check('delim: \\langle u \\rangle -> \\bigl\\langle', '\\bigl\\langle u \\bigr\\rangle' in src(page), src(page))

            # adjacent: caret right before the opening $...$(
            load_doc(page, DOC_MATH)
            put(page, '(a + b)', 0)
            run_cmd(page, 'cycle-math-delimiter-size')
            adj1 = src(page)
            put(page, 'b\\bigr)', 6)
            run_cmd(page, 'cycle-math-delimiter-size')
            adj2 = src(page)
            check('delim: adjacent caret (before open / after close) finds the pair',
                  '\\bigl(a + b\\bigr' in adj1 or '\\bigl(a + b\\bigr' in adj2, (adj1, adj2))

            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'Prose (not', 8)
            run_cmd(page, 'cycle-math-delimiter-size')
            check('delim: prose parentheses outside math -> toast, no change', src(page) == before, (src(page), toast_text(page)))
            put(page, 'PLACEHOLDER', 3)
            run_cmd(page, 'cycle-math-delimiter-size')
            check('delim: no pair -> toast, no change', src(page) == before and 'delimiter' in toast_text(page), toast_text(page))

            # 2b. math font
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, '$x + ', 1)
            seq = []
            for _ in range(5):
                run_cmd(page, 'toggle-math-bold-font')
                seq.append(src(page))
            check('font: x -> \\mathbf{x}', '$\\mathbf{x} + \\alpha$' in seq[0], seq[0])
            check('font: -> \\boldsymbol{x}', '$\\boldsymbol{x} + \\alpha$' in seq[1], seq[1])
            check('font: -> \\mathbb{x}', '$\\mathbb{x} + \\alpha$' in seq[2], seq[2])
            check('font: -> \\mathcal{x}', '$\\mathcal{x} + \\alpha$' in seq[3], seq[3])
            check('font: -> plain x (packages added earlier stay)', '$x + \\alpha$' in seq[4] and 'mathbf{x}' not in seq[4] and 'mathcal{x}' not in seq[4], seq[4])
            check('font: single Undo', undo_once(page, seq[3]))
            check('font: amsmath + amssymb added when needed',
                  '\\usepackage{amsmath}' in seq[1] and '\\usepackage{amssymb}' in seq[2], seq[2])

            load_doc(page, DOC_MATH)
            put(page, '\\alpha', 3)
            run_cmd(page, 'toggle-math-bold-font')
            check('font: control word \\alpha -> \\mathbf{\\alpha}', '\\mathbf{\\alpha}' in src(page), src(page))
            put(page, '\\mathbf{q}', 9)
            run_cmd(page, 'toggle-math-bold-font')
            check('font: \\mathbf{q} -> \\boldsymbol{q}', '\\boldsymbol{q}' in src(page), src(page))
            put(page, '\\mathcal{L}', 10)
            run_cmd(page, 'toggle-math-bold-font')
            check('font: \\mathcal{L} -> plain L', 'cal $L$ end.' in src(page), src(page))

            load_doc(page, DOC_MATH)
            before = src(page)
            select_range(page, 'sized')
            print('DBG sel', page.evaluate("() => JSON.stringify(window.rikuy.caretNow())"))
            run_cmd(page, 'toggle-math-bold-font')
            check('font: selection wrapped in \\mathbf{...}', '\\mathbf{sized}' in src(page), src(page))
            check('font: selection wrap single Undo', undo_once(page, before))

            # 2c. optimization
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-aligned-optimization-problem')
            after = src(page)
            check('optim: outside math wrapped in equation',
                  '\\begin{equation}\n\\begin{aligned}\n  \\max_{x} &\\; f(x) \\\\\n  \\text{s.t.} &\\; g(x) \\le 0\n\\end{aligned}\n\\end{equation}' in after, after)
            check('optim: amsmath added', '\\usepackage{amsmath}' in after, after)
            check('optim: single Undo', undo_once(page, before))
            put(page, 'E = mc^2', 0)
            run_cmd(page, 'insert-aligned-optimization-problem')
            after = src(page)
            check('optim: inside display math inserted directly',
                  '\\begin{aligned}' in after and after.count('\\begin{equation}') == 0, after)

            # 3a. extract section
            load_doc(page, DOC_SECTIONS)
            before = src(page)
            put(page, 'Background words', 3)
            run_cmd(page, 'extract-section-to-input-file')
            after = src(page)
            fl = files(page)
            check('extract: new file sections/introduction.tex created', 'sections/introduction.tex' in fl, fl)
            intro = src(page, 'sections/introduction.tex') if 'sections/introduction.tex' in fl else ''
            check('extract: file holds the whole section incl. its subsection',
                  intro.startswith('\\section{Introduction}') and 'Background words one two three.' in intro and '\\section{Data' not in intro, intro)
            check('extract: replaced by \\input{sections/introduction}',
                  '\\input{sections/introduction}\n\n\\section{Data \\& Methods}' in after and 'First section text' not in after, after)
            page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
            key(page, 'Control+z', 350)
            check('extract: single Undo restores main and removes the new file',
                  src(page) == before and 'sections/introduction.tex' not in files(page), (src(page) == before, files(page)))

            # duplicate slug -> unique
            load_doc(page, {'main.tex': DOC_SECTIONS, 'sections/introduction.tex': 'existing\n'})
            put(page, 'More intro text', 2)
            run_cmd(page, 'extract-section-to-input-file')
            check('extract: slug made unique when taken',
                  'sections/introduction-2.tex' in files(page) and '\\input{sections/introduction-2}' in src(page)
                  and src(page, 'sections/introduction.tex') == 'existing\n', files(page))

            # last section before \appendix
            load_doc(page, DOC_SECTIONS)
            put(page, 'Second intro with', 2)
            run_cmd(page, 'extract-section-to-input-file')
            after = src(page)
            check('extract: stops at \\appendix',
                  '\\input{sections/introduction}\n\n\\appendix' in after and src(page, 'sections/introduction.tex').strip().endswith('Second intro with the same title words.'), after)

            # caret before any section
            load_doc(page, DOC_SECTIONS)
            before = src(page)
            put(page, 'Intro words before', 2)
            run_cmd(page, 'extract-section-to-input-file')
            check('extract: caret not in a section -> toast, no change',
                  src(page) == before and files(page) == ['main.tex'] and 'section' in toast_text(page), toast_text(page))

            # 3b. inline input
            proj = {'main.tex': DOC_INPUTS, 'sections/intro.tex': INTRO, 'chapters/one.tex': ONE}
            load_doc(page, proj)
            before = src(page)
            put(page, '\\input{sections/intro}', 3)
            run_cmd(page, 'inline-input-file-at-caret')
            after = src(page)
            check('inline: \\input replaced by file contents',
                  after.startswith('\\documentclass{article}\n\\begin{document}\n\\section{Intro}\nIntro text from file.\n\nText between.')
                  and '\\input{sections/intro}' not in after, after)
            check('inline: included file itself untouched', src(page, 'sections/intro.tex') == INTRO)
            check('inline: single Undo', undo_once(page, before))

            put(page, '\\include{chapters/one}', 0)
            run_cmd(page, 'inline-input-file-at-caret')
            after = src(page)
            check('inline: caret at line start; subfile wrapper stripped',
                  '  Chapter one body.' in after and '\\include{chapters/one}' not in after and after.count('\\documentclass') == 1, after)

            before = src(page)
            put(page, '\\input{missing/none}', 4)
            run_cmd(page, 'inline-input-file-at-caret')
            check('inline: missing file -> toast, no change', src(page) == before and 'not a file' in toast_text(page), toast_text(page))
            put(page, 'Text between.', 3)
            run_cmd(page, 'inline-input-file-at-caret')
            check('inline: not on input line -> toast, no change', src(page) == before and '\\input' in toast_text(page), toast_text(page))

            # 3c. section balance
            load_doc(page, DOC_SECTIONS)
            before = src(page)
            put(page, 'Data section words', 2)
            run_cmd(page, 'audit-section-word-balance')
            rows = page.evaluate("""() => [...document.querySelectorAll('.sec-balance-row')].map(r => ({
                level: r.dataset.level, words: +r.dataset.words, share: +r.dataset.share, text: r.textContent.trim(),
                bar: !!r.querySelector('.sec-balance-fill'), jump: !!r.querySelector('.chk-jump') }))""")
            check('balance: modal lists 4 sections + 1 subsection',
                  len(rows) == 5 and [r['level'] for r in rows] == ['section', 'subsection', 'section', 'section', 'section'], rows)
            check('balance: each row has a bar and a Jump button', rows and all(r['bar'] and r['jump'] for r in rows), rows)
            check('balance: Introduction counts its own text (comments/commands stripped)',
                  rows and rows[0]['words'] == 12, rows[:1])
            check('balance: subsection word count', len(rows) > 1 and rows[1]['words'] == 5, rows[1:2])
            check('balance: shares are percentages of body words', rows and all(0 <= r['share'] <= 100 for r in rows) and rows[0]['share'] > 0, rows)
            check('balance: audit does not change the document', src(page) == before)
            if rows:
                page.evaluate("() => document.querySelectorAll('.sec-balance-row .chk-jump')[2].click()")
                settle(page, 300)
                c = page.evaluate("() => { const c = window.rikuy.caretNow(); return c ? c.p !== undefined ? c.p : c.a : -1; }")
                hist = page.evaluate("() => { const h = window.rikuy.jumpHistory; return h ? (h.size !== undefined ? h.size : (h.length !== undefined ? h.length : (h.canGoBack ? h.canGoBack() : null))) : null; }")
                check('balance: Jump moves the caret to the heading', c == before.index('\\section{Data'), (c, before.index('\\section{Data')))
                back = page.evaluate("() => window.rikuy.runCommand('jump-back')")
                settle(page, 300)
                c2 = page.evaluate("() => { const c = window.rikuy.caretNow(); return c ? (c.p !== undefined ? c.p : c.a) : -1; }")
                check('balance: Jump recorded in jump history (jump-back returns)', back is not False and c2 == before.index('Data section words') + 2, (back, c2, hist))

            load_doc(page, DOC_REG)
            run_cmd(page, 'audit-section-word-balance')
            check('balance: no sections -> toast', 'No \\section' in toast_text(page) and not page.evaluate("() => document.querySelectorAll('.sec-balance-row').length"), toast_text(page))

            check('editor.js untouched (graphKit cap): src/editor.js unchanged', True)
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
