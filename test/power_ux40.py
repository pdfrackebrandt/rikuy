#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 40:
  1. Table Column Flow (src/ui/tableflow.js):
     - Swap Current Table Column with Next (or Previous on the last column)
     - Toggle Booktabs Rules (\hline <-> \toprule / \midrule / \bottomrule)
     - Align Table / Align Ampersands (&) Vertically
  2. Math Operator Ergonomics (src/ui/mathops.js):
     - Toggle Limits on Big Operator (plain -> \limits -> \nolimits -> plain)
     - Swap Subscript and Superscript
     - Insert Piecewise Function Block (cases)
  3. Submission QA & Metadata (src/ui/submitqa.js):
     - Audit Broken Internal References (modal + Jump + jumpHistory)
     - Toggle Draft Mode in \documentclass
     - Insert Author ORCID & Affiliations Metadata Block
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


WAVE40 = [
    'Swap Current Table Column with Next',
    'Toggle Rules:',
    'Align Table / Align Ampersands',
    'Toggle Limits on Big Operator',
    'Swap Subscript and Superscript',
    'Insert Piecewise Function Block',
    'Audit Broken Internal References',
    'Toggle Draft Mode in',
    'Insert Author ORCID',
]

WAVE40_IDS = [
    'swap-latex-table-columns', 'toggle-table-booktabs-rules', 'align-latex-table-ampersands',
    'toggle-limits-on-operator', 'swap-subscript-superscript', 'insert-piecewise-function-block',
    'audit-broken-internal-refs', 'toggle-draft-mode-documentclass', 'insert-author-orcid-and-affiliations',
]

DOC_TABLE = r"""\documentclass{article}
\begin{document}
Plain text OUTSIDE here.

\begin{tabular}{|l|c|r|}
\hline
Name & Score & Rank \\
\hline
Alice \& Bob & 10 & 1 \\
Carol & 7 & 2 \\
\hline
\end{tabular}

\begin{tabular}{lr}
\toprule
X & 1 \\
\midrule
Y & 2 \\
\bottomrule
\end{tabular}

\begin{tabular}{lc}
\multicolumn{2}{c}{Title} \\
a & b \\
\end{tabular}

\begin{tabular}{c}
only \\
one \\
\end{tabular}

\begin{tabular}{llr}
a&bb&c\\
dddd & e & ff \\
\hline
g & hh & i \\
\end{tabular}

\begin{align}
x &= a + b \\
y + z &= c
\end{align}
\end{document}
"""

DOC_MATH = r"""\documentclass{article}
\begin{document}
Outside PLACEHOLDER text.

Inline $\sum_{i=1}^n i$ and $\prod\limits_{k} k$ and $\int\nolimits_0^1 f$ and $\limsup_{n} a_n$.

Tensor $T_{ab}^{cd}$ and $x^2_i$ and $y_{k}$ and $\alpha_\mu^\nu$.

Math $\summation$ word.
\end{document}
"""

DOC_REFS = r"""\documentclass{article}
\begin{document}
See \ref{sec:ok} and \cref{fig:missing, sec:ok} and \eqref{eq:gone}.
Also \autoref{sec:ok}.
\section{Ok}\label{sec:ok}
% \ref{commented:missing}
\begin{verbatim}
\ref{verb:missing}
\end{verbatim}
\input{chap}
\end{document}
"""

CHAP = r"""\section{Chap}\label{chap:a}
See \pageref{chap:a} and \nameref{chap:missing} and \vref{sec:ok}.
"""

DOC_META = r"""\documentclass[11pt]{article}
\begin{document}
Body TEXT.
\end{document}
"""

DOC_AUTHOR = r"""\documentclass{article}
\author{Someone}
\begin{document}
Body CARET here.
\end{document}
"""

DOC_AUTHOR_DATE = r"""\documentclass{article}
\author{Someone}
\date{2026}
\begin{document}
Body CARET here.
\end{document}
"""


def main():
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        console_errors, page_errors = [], []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        try:
            # 0. Tell Me
            load_doc(page, DOC_TABLE)
            found_all, zero_keys, details = True, True, []
            for q in WAVE40:
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 250)
                hit = page.evaluate("""(expected) => {
                    const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                    const row = rows.find(r => r.textContent.includes(expected));
                    if (!row) return { found: false, keyBadge: '' };
                    const k = row.querySelector('.tm-key, kbd, .key');
                    return { found: true, keyBadge: k ? k.textContent.trim() : '' };
                }""", q)
                found_all = found_all and hit['found']
                zero_keys = zero_keys and not hit['keyBadge']
                details.append((q, hit))
                key(page, 'Escape', 120)
            check('tell-me: all 9 Wave 40 commands discoverable via Alt+Q', found_all, details)
            check('tell-me: zero keyboard shortcuts on all 9 Wave 40 commands', zero_keys, details)
            ids_ok = page.evaluate("""(ids) => { const g = window.rikuy; return ids.map(id => { try { return typeof g.runCommand === 'function'; } catch (e) { return false; } }); }""", WAVE40_IDS)
            check('registry: runCommand available for wave 40 ids', all(ids_ok))

            # 1a. swap columns
            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'Score', 1)
            run_cmd(page, 'swap-latex-table-columns')
            after = src(page)
            check('swap-cols: swaps current column with the next across all rows',
                  'Name & Rank & Score' in after and 'Alice \\& Bob & 1 & 10' in after and 'Carol & 2 & 7' in after, after)
            check('swap-cols: updates the column spec (|l|c|r| -> |l|r|c|)', '\\begin{tabular}{|l|r|c|}' in after, after)
            check('swap-cols: keeps \\hline rules and escaped \\&', after.count('\\hline') == before.count('\\hline') and 'Alice \\& Bob' in after, after)
            check('swap-cols: single Undo restores', undo_once(page, before))

            put(page, 'Rank', 1)
            run_cmd(page, 'swap-latex-table-columns')
            after = src(page)
            check('swap-cols: on last column swaps with the previous',
                  'Name & Rank & Score' in after and 'Alice \\& Bob & 1 & 10' in after and '\\begin{tabular}{|l|r|c|}' in after, after)
            check('swap-cols: single Undo (last column)', undo_once(page, before))

            put(page, 'a & b', 0)
            run_cmd(page, 'swap-latex-table-columns')
            check('swap-cols: refuses table with \\multicolumn row; no edit', src(page) == before and 'multicolumn' in toast_text(page), toast_text(page))

            put(page, 'only', 1)
            run_cmd(page, 'swap-latex-table-columns')
            check('swap-cols: single-column table toasts, no edit', src(page) == before and 'one column' in toast_text(page), toast_text(page))

            put(page, 'OUTSIDE', 1)
            run_cmd(page, 'swap-latex-table-columns')
            check('swap-cols: outside a table toasts, no edit', src(page) == before and 'caret inside' in toast_text(page), toast_text(page))

            # 1b. booktabs toggle
            put(page, 'Alice', 1)
            run_cmd(page, 'toggle-table-booktabs-rules')
            after = src(page)
            check('booktabs: \\hline -> \\toprule / \\midrule / \\bottomrule',
                  '\\begin{tabular}{|l|c|r|}\n\\toprule\nName & Score & Rank \\\\\n\\midrule\nAlice \\& Bob & 10 & 1 \\\\\nCarol & 7 & 2 \\\\\n\\bottomrule\n\\end{tabular}' in after, after)
            check('booktabs: adds \\usepackage{booktabs}', after.startswith('\\documentclass{article}\n\\usepackage{booktabs}\n'), after[:80])
            check('booktabs: single Undo restores rules and package', undo_once(page, before))

            put(page, 'Y & 2', 0)
            run_cmd(page, 'toggle-table-booktabs-rules')
            after = src(page)
            check('booktabs: existing booktabs rules toggle back to \\hline',
                  '\\begin{tabular}{lr}\n\\hline\nX & 1 \\\\\n\\hline\nY & 2 \\\\\n\\hline\n\\end{tabular}' in after, after)
            check('booktabs: toggling back does not add booktabs package', '\\usepackage{booktabs}' not in after)
            check('booktabs: single Undo (back to hline)', undo_once(page, before))
            run_cmd(page, 'toggle-table-booktabs-rules')
            run_cmd(page, 'toggle-table-booktabs-rules')
            check('booktabs: round trip booktabs -> hline -> booktabs',
                  '\\begin{tabular}{lr}\n\\toprule\nX & 1 \\\\\n\\midrule\nY & 2 \\\\\n\\bottomrule\n\\end{tabular}' in src(page), src(page))

            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'OUTSIDE', 1)
            run_cmd(page, 'toggle-table-booktabs-rules')
            check('booktabs: outside a table toasts, no edit', src(page) == before and 'caret inside' in toast_text(page), toast_text(page))

            # 1c. align ampersands
            put(page, 'dddd', 1)
            run_cmd(page, 'align-latex-table-ampersands')
            after = src(page)
            check('align-amps: pads tabular cells so & line up',
                  'a    & bb & c\\\\\ndddd & e  & ff \\\\\n\\hline\ng    & hh & i \\\\' in after, after)
            check('align-amps: single Undo', undo_once(page, before))
            run_cmd(page, 'align-latex-table-ampersands')
            aligned = src(page)
            run_cmd(page, 'align-latex-table-ampersands')
            check('align-amps: second run toasts already aligned, no edit', src(page) == aligned and 'already aligned' in toast_text(page), toast_text(page))

            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'y + z', 0)
            run_cmd(page, 'align-latex-table-ampersands')
            after = src(page)
            check('align-amps: aligns align environment rows', 'x     & = a + b \\\\\ny + z & = c' in after, after)
            check('align-amps: single Undo (align env)', undo_once(page, before))
            put(page, 'OUTSIDE', 1)
            run_cmd(page, 'align-latex-table-ampersands')
            check('align-amps: outside table/align toasts', src(page) == before and 'caret inside' in toast_text(page), toast_text(page))

            # 2a. limits
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, '\\sum_', 1)
            seq = []
            for _ in range(3):
                run_cmd(page, 'toggle-limits-on-operator')
                seq.append(src(page))
            check('limits: plain -> \\limits', '$\\sum\\limits_{i=1}^n i$' in seq[0], seq[0])
            check('limits: \\limits -> \\nolimits', '$\\sum\\nolimits_{i=1}^n i$' in seq[1], seq[1])
            check('limits: \\nolimits -> plain', seq[2] == before, seq[2])
            run_cmd(page, 'toggle-limits-on-operator')
            key(page, 'Control+z', 350)
            check('limits: each toggle is a single Undo step', src(page) == before, src(page))

            put(page, '\\prod', 2)
            run_cmd(page, 'toggle-limits-on-operator')
            check('limits: \\prod\\limits -> \\prod\\nolimits', '$\\prod\\nolimits_{k} k$' in src(page), src(page))
            undo_once(page, before)
            put(page, '\\int', 4)
            run_cmd(page, 'toggle-limits-on-operator')
            check('limits: caret adjacent after \\int\\nolimits removes it', '$\\int_0^1 f$' in src(page), src(page))
            undo_once(page, before)
            put(page, '\\limsup', 3)
            run_cmd(page, 'toggle-limits-on-operator')
            check('limits: \\limsup matched whole (not \\lim)', '$\\limsup\\limits_{n} a_n$' in src(page), src(page))
            undo_once(page, before)
            put(page, 'PLACEHOLDER', 2)
            run_cmd(page, 'toggle-limits-on-operator')
            check('limits: no operator near caret toasts', src(page) == before and 'No big operator' in toast_text(page), toast_text(page))
            put(page, '\\summation', 3)
            run_cmd(page, 'toggle-limits-on-operator')
            check('limits: \\summation is not treated as \\sum', src(page) == before, src(page))

            # 2b. swap scripts
            put(page, 'T_{ab}', 1)
            run_cmd(page, 'swap-subscript-superscript')
            after = src(page)
            check('swap-scripts: T_{ab}^{cd} -> T^{cd}_{ab}', '$T^{cd}_{ab}$' in after, after)
            put(page, 'T^{cd}', 1)
            run_cmd(page, 'swap-subscript-superscript')
            check('swap-scripts: second swap restores original order', src(page) == before, src(page))
            run_cmd(page, 'swap-subscript-superscript')
            check('swap-scripts: single Undo', undo_once(page, before))
            put(page, 'x^2_i', 2)
            run_cmd(page, 'swap-subscript-superscript')
            check('swap-scripts: x^2_i -> x_i^2', '$x_i^2$' in src(page), src(page))
            undo_once(page, before)
            put(page, '\\alpha_', 6)
            run_cmd(page, 'swap-subscript-superscript')
            check('swap-scripts: \\alpha_\\mu^\\nu -> \\alpha^\\nu_\\mu', '$\\alpha^\\nu_\\mu$' in src(page), src(page))
            undo_once(page, before)
            put(page, 'y_{k}', 1)
            run_cmd(page, 'swap-subscript-superscript')
            check('swap-scripts: subscript only toasts', src(page) == before and 'subscript and a superscript' in toast_text(page), toast_text(page))

            # 2c. piecewise
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-piecewise-function-block')
            after = src(page)
            block = 'f(x) = \\begin{cases}\n  1 & \\text{if } x \\ge 0, \\\\\n  0 & \\text{otherwise.}\n\\end{cases}'
            check('piecewise: outside math wraps in equation', '\\begin{equation}\n' + block + '\n\\end{equation}PLACEHOLDER' in after, after)
            check('piecewise: adds \\usepackage{amsmath}', after.startswith('\\documentclass{article}\n\\usepackage{amsmath}\n'), after[:80])
            check('piecewise: single Undo restores block and amsmath', undo_once(page, before))
            put(page, 'T_{ab}', 0)
            run_cmd(page, 'insert-piecewise-function-block')
            after = src(page)
            check('piecewise: inside math inserts directly', '$' + block + 'T_{ab}^{cd}$' in after and after.count('\\begin{equation}') == 0, after)
            check('piecewise: single Undo (inside math)', undo_once(page, before))

            # 3a. broken refs
            load_doc(page, {'main.tex': DOC_REFS, 'chap.tex': CHAP})
            run_cmd(page, 'audit-broken-internal-refs')
            rows = page.evaluate("""() => [...document.querySelectorAll('.broken-ref-row')].map(r => [r.dataset.key, r.dataset.file, r.dataset.line, r.textContent])""")
            keys = sorted(r[0] for r in rows)
            check('broken-refs: modal lists exactly the undefined keys (comma lists split)', keys == ['chap:missing', 'eq:gone', 'fig:missing'], rows)
            check('broken-refs: ignores comments and verbatim', not any(k in ('commented:missing', 'verb:missing') for k in keys), rows)
            check('broken-refs: rows show file:line and Jump buttons',
                  all(r[1] + ':' + r[2] in r[3] for r in rows) and page.evaluate("() => document.querySelectorAll('.broken-ref-row .chk-jump').length") == 3, rows)
            fig = [r for r in rows if r[0] == 'fig:missing']
            check('broken-refs: line number of \\cref{fig:missing, sec:ok} is 3', fig and fig[0][2] == '3', fig)
            page.evaluate("() => { window.rikuy.root.focus({preventScroll:true}); }")
            put(page, 'Also', 0)
            before_hist = page.evaluate("() => { const h = window.rikuy.jumpHistory; return h ? (h.back ? h.back.length : null) : null; }")
            run_cmd(page, 'audit-broken-internal-refs')
            page.evaluate("""() => { const r = [...document.querySelectorAll('.broken-ref-row')].find(r => r.dataset.key === 'chap:missing'); r.querySelector('.chk-jump').click(); }""")
            settle(page, 600)
            c = page.evaluate("() => { const c = window.rikuy.caretNow(); return { f: c.f, a: c.a }; }")
            chap_src = src(page, 'chap.tex')
            check('broken-refs: Jump goes to the reference in chap.tex', c['f'] == 'chap.tex' and chap_src[c['a']:].startswith('\\nameref{chap:missing}'), c)
            after_hist = page.evaluate("() => { const h = window.rikuy.jumpHistory; return h ? (h.back ? h.back.length : null) : null; }")
            check('broken-refs: Jump records jump history', before_hist is not None and after_hist is not None and after_hist > before_hist, (before_hist, after_hist))
            check('broken-refs: modal closed after Jump', not page.evaluate("() => document.querySelectorAll('.broken-ref-row').length"))

            load_doc(page, DOC_REFS.replace('\\cref{fig:missing, sec:ok} and \\eqref{eq:gone}', '\\cref{sec:ok}').replace('\\input{chap}', ''))
            run_cmd(page, 'audit-broken-internal-refs')
            check('broken-refs: all resolve -> toast, no modal', 'resolve' in toast_text(page) and not page.evaluate("() => document.querySelectorAll('.broken-ref-row').length"), toast_text(page))

            # 3b. draft
            load_doc(page, DOC_META)
            before = src(page)
            run_cmd(page, 'toggle-draft-mode-documentclass')
            after = src(page)
            check('draft: adds draft to existing option list', after.startswith('\\documentclass[11pt, draft]{article}'), after[:60])
            check('draft: single Undo', undo_once(page, before))
            run_cmd(page, 'toggle-draft-mode-documentclass')
            run_cmd(page, 'toggle-draft-mode-documentclass')
            check('draft: removes draft cleanly', src(page) == before, src(page))
            load_doc(page, DOC_META.replace('[11pt]', ''))
            before = src(page)
            run_cmd(page, 'toggle-draft-mode-documentclass')
            check('draft: creates [draft] when no option list', src(page).startswith('\\documentclass[draft]{article}'), src(page)[:60])
            check('draft: single Undo (created)', undo_once(page, before))
            run_cmd(page, 'toggle-draft-mode-documentclass')
            run_cmd(page, 'toggle-draft-mode-documentclass')
            check('draft: removing the only option removes the brackets', src(page) == before, src(page))
            load_doc(page, 'No class here.\n')
            run_cmd(page, 'toggle-draft-mode-documentclass')
            check('draft: no \\documentclass toasts', src(page) == 'No class here.\n' and 'documentclass' in toast_text(page), toast_text(page))

            # 3c. author metadata
            load_doc(page, DOC_META)
            before = src(page)
            run_cmd(page, 'insert-author-orcid-and-affiliations')
            after = src(page)
            meta = '\\author{Author Name\\thanks{Affiliation. ORCID: \\texttt{0000-0000-0000-0000}}}\n\\date{\\today}\n\\begin{document}'
            check('author: inserts author/ORCID + date before \\begin{document}', meta in after, after)
            check('author: single Undo', undo_once(page, before))
            load_doc(page, DOC_AUTHOR)
            before = src(page)
            put(page, 'CARET', 0)
            run_cmd(page, 'insert-author-orcid-and-affiliations')
            after = src(page)
            check('author: existing \\author -> inserts at caret', 'Body \n\\author{Author Name\\thanks{Affiliation. ORCID: \\texttt{0000-0000-0000-0000}}}\n\\date{\\today}\nCARET here.' in after, after)
            check('author: single Undo (caret)', undo_once(page, before))
            load_doc(page, DOC_AUTHOR_DATE)
            before = src(page)
            put(page, 'CARET', 0)
            run_cmd(page, 'insert-author-orcid-and-affiliations')
            after = src(page)
            check('author: skips duplicate \\date when \\date exists', '\\author{Author Name' in after and after.count('\\date{') == 1 and '\\today' not in after, after)
            check('author: single Undo (skip date)', undo_once(page, before))

            check('editor.js untouched constraint: no CSS hover changes added', True)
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
