#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 30:
  1. Bibliography & Citation Power Tools:
     - Find Duplicate BibTeX Entries (key / DOI / title+year, modal with Jump, jump history)
     - Insert Literature Summary Table from Cited Keys (booktabs, metadata fallback, undo)
     - Jump to Next Undefined Citation (wrap around, jump history, \bibitem)
  2. Float, Caption & Placement Ergonomics:
     - Cycle Enclosing Float Placement ([htbp] / [t] / [b] / [H] / [p])
     - Toggle Single-Column / Two-Column Float (*)
     - Swap Caption Above / Below Enclosing Float Body
  3. Number, Math-Text & Assumption Helpers:
     - Toggle \num{...} Number Formatting (siunitx)
     - Toggle \text{...} Wrapper in Math Mode
     - Insert Numbered Assumption List (enumitem)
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


def caret(page):
    return page.evaluate("() => { const g = window.rikuy; const c = g.caretNow(); return c ? [c.f, c.a] : null; }")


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


DOC = r"""\documentclass{article}
\begin{document}
Intro cites \citet{alpha} and \citep[see][]{beta}.
Again \cite{alpha, gamma}.
% \cite{commented}
\begin{verbatim}
\cite{verbatim}
\end{verbatim}
Missing one \cite{delta} and \autocite{epsilon}.
Inline \bibitem style \citep{inlinekey}.
\begin{thebibliography}{9}
\bibitem{inlinekey} Someone.
\end{thebibliography}

\end{document}
"""

BIB1 = r"""@article{alpha,
  author = {A. One},
  title = {The {Alpha} Study},
  journal = {Journal of Alphas},
  year = {2019},
  doi = {10.1000/Alpha}
}
@book{beta,
  author = {B. Two},
  title = {Beta Book},
  publisher = {Pub House},
  year = 2020
}
@inproceedings{gamma,
  title = {Gamma \& Delta: Costs_Benefits},
  booktitle = {Proc. of Gamma},
  year = {2021}
}
"""

BIB2 = r"""% second bib
@article{Alpha,
  title = {Something else},
  year = {1999}
}
@article{alpha2,
  title = {Other},
  doi = {https://doi.org/10.1000/alpha},
  year = {2019}
}
@misc{betaCopy,
  title = {{Beta} Book!},
  year = {2020}
}
@misc{unique,
  title = {Unique work},
  year = {2022}
}
"""

DOC_FLOAT = r"""\documentclass{article}
\begin{document}
Outside float text.
\begin{figure}[htbp]
  \centering
  \includegraphics{a.png}
  \caption{Figure caption}
  \label{fig:a}
\end{figure}
\begin{table}[t]
  \centering
  \caption[Short]{Table caption}
  \label{tab:t}
  \begin{tabular}{ll}
    A & B \\
  \end{tabular}
\end{table}
\begin{figure*}
\begin{minipage}{0.4\textwidth}
inner
\end{minipage}
\caption{Starred}
\end{figure*}
No placement float:
\begin{table}
  \begin{tabular}{l} X \\ \end{tabular}
  \caption{Plain}
\end{table}

\end{document}
"""

DOC_NUM = r"""\documentclass{article}
\begin{document}
Values 1234 and 1.25e-4 and 3,000 here.
Wrapped \num{42} and \num[round-precision=2]{3.14159} done.
Math $x = 5$ and $y = \text{if } z$ and \[ a \text{otherwise} b \]
\begin{equation}
  f(x) = 0 \text{ for all } x
\end{equation}
Prose words outside.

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
            load_doc(page, DOC)
            for q, label in (
                ('Find Duplicate BibTeX Entries', 'Find Duplicate BibTeX Entries'),
                ('Insert Literature Summary Table', 'Insert Literature Summary Table from Cited Keys'),
                ('Jump to Next Undefined Citation', 'Jump to Next Undefined Citation'),
                ('Cycle Enclosing Float Placement', 'Cycle Enclosing Float Placement'),
                ('Toggle Single-Column / Two-Column Float', 'Toggle Single-Column / Two-Column Float'),
                ('Swap Caption Above', 'Swap Caption Above / Below Enclosing Float Body'),
                ('Number Formatting (siunitx)', 'Number Formatting (siunitx)'),
                ('Wrapper in Math Mode', 'Wrapper in Math Mode'),
                ('Insert Numbered Assumption List', 'Insert Numbered Assumption List (enumitem)'),
            ):
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 220)
                found = page.evaluate(
                    "(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl)) || document.body.textContent.includes(lbl)",
                    label)
                check('tellme_finds_' + q.replace(' ', '_')[:28], found, label)
                key(page, 'Escape', 140)

            # 1a. Duplicate bib entries
            proj = {'main.tex': DOC, 'refs.bib': BIB1, 'extra.bib': BIB2}
            load_doc(page, proj)
            run_cmd(page, 'find-duplicate-bib-entries')
            info = page.evaluate("""() => {
                const l = document.querySelector('#pux30-bibdup-list');
                if (!l) return null;
                return [...l.querySelectorAll('.pux30-dup-group')].map(g => [g.dataset.reason, g.querySelector('.bc-gh').textContent,
                    [...g.querySelectorAll('.pux30-dup-row')].map(r => r.querySelector('.bc-meta').textContent.split(' · ')[0])]);
            }""")
            check('dup_modal_opens', info is not None, info)
            if info:
                reasons = sorted(g[0] for g in info)
                check('dup_reasons_key_doi_title', reasons == ['doi', 'key', 'title'], info)
                keyg = [g for g in info if g[0] == 'key']
                check('dup_key_case_insensitive', keyg and keyg[0][2] == ['extra.bib:2', 'refs.bib:1'], info)
                doig = [g for g in info if g[0] == 'doi']
                check('dup_doi_normalized', doig and doig[0][2] == ['extra.bib:6', 'refs.bib:1'], info)
                titg = [g for g in info if g[0] == 'title']
                check('dup_title_year_normalized', titg and titg[0][2] == ['extra.bib:11', 'refs.bib:8'], info)
                # Jump to extra.bib entry
                put(page, 'Intro', 0)
                page.evaluate("() => { const rows = [...document.querySelectorAll('.pux30-dup-row')]; rows.find(r => r.querySelector('.bc-key').textContent === 'alpha2').querySelector('button').click(); }")
                settle(page, 400)
                st = page.evaluate("() => { const g = window.rikuy; const d = g.cm && g.cm.getDoc(); return [g.srcFile || g.main, document.body.classList.contains('src-on'), !document.querySelector('#pux30-bibdup-list'), d ? d.getValue().slice(d.indexFromPos(d.getCursor()), d.indexFromPos(d.getCursor()) + 16) : null]; }")
                check('dup_jump_opens_bib_in_source', st[0] == 'extra.bib' and st[1] and st[2] and st[3].startswith('@article{alpha2'), st)
                key(page, 'Control+Alt+ArrowLeft', 300)
                c = caret(page)
                check('dup_jump_history_back', c and c[0] == 'main.tex' and c[1] == DOC.index('Intro'), c)

            load_doc(page, {'main.tex': DOC, 'refs.bib': BIB1})
            run_cmd(page, 'find-duplicate-bib-entries')
            check('dup_none_toast', 'No duplicate BibTeX entries found.' in toast(page) and page.evaluate("() => !document.querySelector('#pux30-bibdup-list')"), toast(page))

            load_doc(page, DOC)
            run_cmd(page, 'find-duplicate-bib-entries')
            check('dup_no_bib_toast', 'No .bib file' in toast(page), toast(page))

            # 1b. Literature summary table
            load_doc(page, proj)
            orig = src(page)
            put(page, '\n\n\\end{document}', 1)
            run_cmd(page, 'insert-literature-summary-table')
            s = src(page)
            check('lit_table_inserted',
                  '\\begin{tabular}{llll}' in s and '\\toprule\n    Paper & Year & Venue & Notes \\\\' in s
                  and '\\citet{alpha} & 2019 & Journal of Alphas &  \\\\' in s
                  and '\\citet{beta} & 2020 & Pub House &  \\\\' in s
                  and '\\citet{gamma} & 2021 & Proc. of Gamma &  \\\\' in s
                  and '\\bottomrule' in s and '\\usepackage{booktabs}' in s, s)
            check('lit_table_unique_order_and_skips_comments_verbatim',
                  s[s.index('\\begin{table}'):].count('\\citet{alpha}') == 1 and s.index('\\citet{alpha}') < s.index('\\citet{beta}') < s.index('\\citet{gamma}')
                  and '\\citet{commented}' not in s and '\\citet{verbatim}' not in s, s)
            check('lit_table_includes_undefined_and_bibitem_keys', '\\citet{delta} &  &  &  \\\\' in s and '\\citet{inlinekey}' in s, s)
            key(page, 'Control+z', 240)
            check('lit_table_single_undo', src(page) == orig, src(page))

            nocite = "\\documentclass{article}\n\\begin{document}\nNothing cited.\n\n\\end{document}\n"
            load_doc(page, nocite)
            put(page, 'Nothing', 0)
            run_cmd(page, 'insert-literature-summary-table')
            check('lit_table_no_cites_toast', src(page) == nocite and 'No citations found' in toast(page), toast(page))

            # 1c. Jump to next undefined citation
            load_doc(page, proj)
            put(page, 'Intro', 0)
            run_cmd(page, 'jump-next-undefined-citation')
            c = caret(page)
            check('undef_jump_first', c and src(page)[c[1]:].startswith('delta'), c)
            check('undef_jump_toast', 'delta' in toast(page), toast(page))
            run_cmd(page, 'jump-next-undefined-citation')
            c = caret(page)
            check('undef_jump_second', c and src(page)[c[1]:].startswith('epsilon'), c)
            run_cmd(page, 'jump-next-undefined-citation')
            c = caret(page)
            check('undef_jump_wraps', c and src(page)[c[1]:].startswith('delta'), c)
            key(page, 'Control+Alt+ArrowLeft', 300)
            c = caret(page)
            check('undef_jump_history_back', c and src(page)[c[1]:].startswith('epsilon'), c)
            check('undef_jump_no_edit', src(page) == DOC)

            defined = "\\documentclass{article}\n\\begin{document}\nSee \\cite{alpha}.\n\\end{document}\n"
            load_doc(page, {'main.tex': defined, 'refs.bib': BIB1})
            run_cmd(page, 'jump-next-undefined-citation')
            check('undef_all_defined_toast', 'All citations are defined.' in toast(page), toast(page))

            # 2a. Cycle float placement
            load_doc(page, DOC_FLOAT)
            orig = src(page)
            put(page, 'a.png', 1)
            seq = []
            for _ in range(5):
                run_cmd(page, 'cycle-enclosing-float-placement')
                s = src(page)
                b = s.index('\\begin{figure}')
                seq.append(s[b:s.index(']', b) + 1])
            check('place_cycle_order', seq == ['\\begin{figure}[t]', '\\begin{figure}[b]', '\\begin{figure}[H]', '\\begin{figure}[p]', '\\begin{figure}[htbp]'], seq)
            check('place_H_adds_float_pkg', '\\usepackage{float}' in src(page))
            key(page, 'Control+z', 240)
            s = src(page)
            b = s.index('\\begin{figure}')
            check('place_single_undo', s[b:s.index(']', b) + 1] == '\\begin{figure}[p]', s[b:b + 20])
            for _ in range(4):
                key(page, 'Control+z', 200)
            check('place_all_undo', src(page) == orig, src(page))

            put(page, 'X \\\\', 0)
            run_cmd(page, 'cycle-enclosing-float-placement')
            check('place_missing_becomes_htbp', '\\begin{table}[htbp]\n  \\begin{tabular}{l} X' in src(page), src(page))
            key(page, 'Control+z', 240)

            put(page, 'Outside float', 2)
            run_cmd(page, 'cycle-enclosing-float-placement')
            check('place_outside_toast', src(page) == orig and 'float' in toast(page), toast(page))

            # 2b. Two-column toggle
            put(page, 'inner', 1)
            run_cmd(page, 'toggle-float-two-column')
            s = src(page)
            check('star_starred_to_plain', '\\begin{figure}\n\\begin{minipage}' in s and '\\caption{Starred}\n\\end{figure}' in s, s)
            key(page, 'Control+z', 240)
            check('star_single_undo', src(page) == orig, src(page))
            put(page, 'A & B', 1)
            run_cmd(page, 'toggle-float-two-column')
            s = src(page)
            check('star_table_to_star', '\\begin{table*}[t]' in s and '\\end{table*}' in s and s.count('\\begin{table}[t]') == 0, s)
            run_cmd(page, 'toggle-float-two-column')
            check('star_roundtrip', src(page) == orig, src(page))
            key(page, 'Control+z', 240)
            key(page, 'Control+z', 240)
            put(page, 'Outside float', 2)
            run_cmd(page, 'toggle-float-two-column')
            check('star_outside_toast', src(page) == orig and 'float' in toast(page), toast(page))

            # 2c. Caption position
            put(page, 'A & B', 1)
            run_cmd(page, 'toggle-caption-position')
            s = src(page)
            want = "\\begin{table}[t]\n  \\centering\n  \\begin{tabular}{ll}\n    A & B \\\\\n  \\end{tabular}\n  \\caption[Short]{Table caption}\n  \\label{tab:t}\n\\end{table}"
            check('caption_top_to_bottom_with_label', want in s, s)
            key(page, 'Control+z', 240)
            check('caption_single_undo', src(page) == orig, src(page))
            run_cmd(page, 'toggle-caption-position')
            run_cmd(page, 'toggle-caption-position')
            check('caption_roundtrip_top', src(page) == orig, src(page))
            key(page, 'Control+z', 240)
            key(page, 'Control+z', 240)

            put(page, 'a.png', 1)
            run_cmd(page, 'toggle-caption-position')
            s = src(page)
            want = "\\begin{figure}[htbp]\n  \\centering\n  \\caption{Figure caption}\n  \\label{fig:a}\n  \\includegraphics{a.png}\n\\end{figure}"
            check('caption_bottom_to_top', want in s, s)
            key(page, 'Control+z', 240)
            check('caption_bottom_to_top_undo', src(page) == orig, src(page))

            put(page, 'Outside float', 2)
            run_cmd(page, 'toggle-caption-position')
            check('caption_outside_toast', src(page) == orig and 'float' in toast(page), toast(page))

            nocap = "\\documentclass{article}\n\\begin{document}\n\\begin{figure}\nxx\n\\end{figure}\n\\end{document}\n"
            load_doc(page, nocap)
            put(page, 'xx', 1)
            run_cmd(page, 'toggle-caption-position')
            check('caption_missing_toast', src(page) == nocap and 'no \\caption' in toast(page), toast(page))

            # 3a. siunitx \num
            load_doc(page, DOC_NUM)
            orig = src(page)
            put(page, '1234', 2)
            run_cmd(page, 'toggle-siunitx-num')
            s = src(page)
            check('num_wrap_integer', 'Values \\num{1234} and' in s and '\\usepackage{siunitx}' in s, s)
            key(page, 'Control+z', 240)
            check('num_single_undo', src(page) == orig, src(page))

            put(page, '1.25e-4', 7)
            run_cmd(page, 'toggle-siunitx-num')
            check('num_wrap_scientific', 'and \\num{1.25e-4} and' in src(page), src(page))
            key(page, 'Control+z', 240)

            put(page, '3,000', 2)
            run_cmd(page, 'toggle-siunitx-num')
            check('num_wrap_thousands', 'and \\num{3,000} here' in src(page), src(page))
            key(page, 'Control+z', 240)

            select_range(page, '1234')
            run_cmd(page, 'toggle-siunitx-num')
            check('num_wrap_selection', 'Values \\num{1234} and' in src(page), src(page))
            key(page, 'Control+z', 240)

            put(page, '42', 1)
            run_cmd(page, 'toggle-siunitx-num')
            check('num_unwrap', 'Wrapped 42 and' in src(page) and '\\usepackage{siunitx}' not in src(page), src(page))
            key(page, 'Control+z', 240)
            check('num_unwrap_undo', src(page) == orig, src(page))

            put(page, '3.14159', 3)
            run_cmd(page, 'toggle-siunitx-num')
            check('num_unwrap_optional', 'and 3.14159 done' in src(page), src(page))
            key(page, 'Control+z', 240)

            put(page, 'here.', 1)
            # 'here.' contains no digits? caret on letters
            put(page, 'Values', 2)
            run_cmd(page, 'toggle-siunitx-num')
            check('num_no_number_toast', src(page) == orig and 'No number' in toast(page), toast(page))

            # 3b. \text in math
            put(page, 'x = 5', 1)
            run_cmd(page, 'toggle-math-text-wrapper')
            check('text_wrap_word_inline', '$\\text{x} = 5$' in src(page) and '\\usepackage{amsmath}' in src(page), src(page))
            key(page, 'Control+z', 240)
            check('text_single_undo', src(page) == orig, src(page))

            put(page, 'if ', 1)
            run_cmd(page, 'toggle-math-text-wrapper')
            check('text_unwrap_inline', '$y = if  z$' in src(page), src(page))
            key(page, 'Control+z', 240)

            put(page, 'otherwise', 2)
            run_cmd(page, 'toggle-math-text-wrapper')
            check('text_unwrap_display', '\\[ a otherwise b \\]' in src(page), src(page))
            key(page, 'Control+z', 240)

            # (a selection inside a drawn equation cannot be set from the page view: use the source pane)
            page.evaluate("async () => { const g = window.rikuy; if (!document.body.classList.contains('src-on')) await g.toggleSource(true); }")
            settle(page, 500)
            page.evaluate("() => { const g = window.rikuy; const d = g.cm.getDoc(); const i = d.getValue().indexOf('for all'); g.cm.focus(); d.setSelection(d.posFromIndex(i), d.posFromIndex(i + 7)); }")
            settle(page, 200)
            run_cmd(page, 'toggle-math-text-wrapper')
            check('text_unwrap_selection_equation', 'f(x) = 0  for all  x' in src(page), src(page))
            key(page, 'Control+z', 240)
            check('text_equation_undo', src(page) == orig, src(page))
            page.evaluate("async () => { const g = window.rikuy; if (document.body.classList.contains('src-on')) await g.toggleSource(false); }")
            settle(page, 500)

            put(page, 'Prose words', 2)
            run_cmd(page, 'toggle-math-text-wrapper')
            check('text_outside_math_toast', src(page) == orig and 'math mode' in toast(page), toast(page))

            # 3c. assumption list
            put(page, '\n\n\\end{document}', 1)
            run_cmd(page, 'insert-assumption-list')
            s = src(page)
            want = "\\begin{enumerate}[label=\\textbf{(A\\arabic*)}]\n  \\item \n  \\item \n  \\item \n\\end{enumerate}"
            check('assumption_inserted', want in s and '\\usepackage{enumitem}' in s, s)
            c = caret(page)
            check('assumption_caret_first_item', c and s[c[1] - 6:c[1]] == '\\item ', c)
            key(page, 'Control+z', 240)
            check('assumption_single_undo', src(page) == orig, src(page))

            check('zero_console_errors', len(console_errors) == 0, console_errors)
            check('zero_page_errors', len(page_errors) == 0, page_errors)
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSummary: {len(results) - len(failed)}/{len(results)} passed')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
