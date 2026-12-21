#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 26:
  1. Acronyms, Index & Hyperlinks:
     - Define Acronym at Caret (modal, glossaries preamble, \newacronym, \gls, replace all)
     - Index Selected Term or Word at Caret (\index, makeidx + \makeindex, no duplicates)
     - Wrap Selection in \href{url}{text} (modal, hyperref)
  2. LaTeX Micro-Typography:
     - Convert Straight Quotes to LaTeX Quotes (Document)
     - Normalize Ellipses & Dashes (Document)
     - Fix Punctuation & Footnote Spacing (Document)
  3. Section & Roadmap Helpers:
     - Toggle Numbered / Starred Section Heading
     - Insert Table of Contents (insert, then jump)
     - Copy Paper Roadmap Paragraph
  Plus Tell Me (Alt+Q) discoverability, single Undo, Esc focus restoration, and zero console/page errors.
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


def caret_pos(page):
    return page.evaluate("() => { const c = window.rikuy.caretNow(); return c ? c.a : -1; }")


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


def dialog_open(page):
    return page.evaluate("() => [...document.querySelectorAll('[role=dialog]')].some(d => d.getClientRects().length > 0 && !d.hidden)")


def active_id(page):
    return page.evaluate("() => document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : ''")


def focus_in_doc(page):
    return page.evaluate("() => { const a = document.activeElement; const g = window.rikuy; return !!a && (a === g.root || g.root.contains(a) || !!(g.cm && g.cm.getWrapperElement().contains(a))); }")


def install_clipboard_spy(page):
    page.evaluate("""() => {
        window.__w26Clip = '';
        if (!navigator.clipboard) {
            Object.defineProperty(navigator, 'clipboard', { value: {}, configurable: true });
        }
        navigator.clipboard.writeText = (t) => {
            window.__w26Clip = String(t);
            return Promise.resolve();
        };
    }""")


def undo(page):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+z', 260)


DOC_ACR = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
GDP grew. The GDP deflator and GDP again, but NGDPX stays.
% GDP in a comment
Math $GDP$ stays and \(GDP\) too.
\begin{verbatim}
GDP verbatim
\end{verbatim}
\end{document}
"""

DOC_IDX = r"""\documentclass{article}
\begin{document}
Inflation matters for policy.
\end{document}
"""

DOC_HREF = r"""\documentclass{article}
\begin{document}
See the project page for details.
Visit https://example.org/data now.
\end{document}
"""

DOC_QUOTES = r"""\documentclass{article}
\newcommand{\qq}{"preamble"}
\begin{document}
He said "hello there" and "bye".
Umlauts \"a and \"o stay.
Math $"x"$ and \[ "y" \] stay.
\begin{equation}
"z"
\end{equation}
% a comment "c"
\begin{verbatim}
"v"
\end{verbatim}
\begin{lstlisting}
"l"
\end{lstlisting}
\end{document}
"""

DOC_ELL = "\\documentclass{article}\n% preamble ... \u2014 dash\n\\begin{document}\nWait... and dots\u2026 here \u2014 em and en\u2013dash.\n\\begin{verbatim}\n... \u2014\n\\end{verbatim}\n% comment ... \u2013\nFour .... dots stay.\n\\end{document}\n"

DOC_PUNCT = r"""\documentclass{article}
\begin{document}
A word \footnote{note} here . And word , then ; also : and ? plus !
Math $a , b$ stays.
\begin{tabular}{ll}
a , & b . \\
\end{tabular}
\begin{align}
c , &= d
\end{align}
% comment ,
\begin{verbatim}
v ,
\end{verbatim}
\end{document}
"""

DOC_SEC = r"""\documentclass{article}
\begin{document}
\maketitle
\begin{abstract}
Abstract text.
\end{abstract}
\section{Introduction}\label{sec:intro}
Intro text.
\section[Short]{The \textbf{Model}}\label{sec:model}
Model text.
\section*{Acknowledgements}
Thanks.
\subsection{Data}
\section{Results}

\label{sec:results}
\section{Conclusion}
\end{document}
"""

DOC_SEC_NOABS = r"""\documentclass{article}
\begin{document}
\maketitle
\section{Intro}
\end{document}
"""


def main():
    with sync_playwright() as p:
        browser, page, errs = open_page(p)
        install_clipboard_spy(page)

        # ---- 1a. Define Acronym at Caret (replace all) ----
        load_doc(page, DOC_ACR)
        before = src(page)
        put(page, 'GDP grew', 1)
        run_cmd(page, 'define-acronym')
        check('acr_modal_opens', dialog_open(page))
        vals = page.evaluate("() => ['acr-key','acr-short','acr-long','acr-replace-all'].map(i => { const e = document.getElementById(i); return e ? (e.type === 'checkbox' ? e.checked : e.value) : null; })")
        check('acr_modal_defaults', vals[0] == 'gdp' and vals[1] == 'GDP' and vals[2] == '' and vals[3] is False, vals)
        settle(page, 200)
        check('acr_long_focused', active_id(page) == 'acr-long', active_id(page))
        key(page, 'Escape')
        check('acr_esc_closes', not dialog_open(page))
        check('acr_esc_restores_focus', focus_in_doc(page), page.evaluate("() => document.activeElement && document.activeElement.tagName + '#' + document.activeElement.id"))
        check('acr_esc_no_change', src(page) == before)

        put(page, 'GDP grew', 1)
        run_cmd(page, 'define-acronym')
        page.fill('#acr-long', 'gross domestic product')
        page.check('#acr-replace-all')
        page.click('#acr-define')
        settle(page, 300)
        after = src(page)
        check('acr_modal_closed_after_define', not dialog_open(page))
        check('acr_preamble_glossaries', r'\usepackage[acronym]{glossaries}' in after and r'\makeglossaries' in after, after)
        check('acr_newacronym_before_begin', r'\newacronym{gdp}{GDP}{gross domestic product}' in after
              and after.index(r'\newacronym{gdp}') < after.index(r'\begin{document}'), after)
        body = after.split(r'\begin{document}')[1]
        check('acr_replace_all_bare', body.count(r'\gls{gdp}') == 3 and 'NGDPX' in body, body)
        check('acr_skips_comment_math_verbatim', '% GDP in a comment' in body and '$GDP$' in body and r'\(GDP\)' in body and 'GDP verbatim' in body, body)
        check('acr_toast', 'gdp' in toast(page).lower(), toast(page))
        undo(page)
        check('acr_single_undo', src(page) == before, src(page))

        # selection only (no replace all), duplicate key not redefined
        load_doc(page, DOC_ACR.replace(r'\usepackage{amsmath}', '\\usepackage{amsmath}\n\\usepackage[acronym]{glossaries}\n\\makeglossaries\n\\newacronym{gdp}{GDP}{gross domestic product}'))
        before = src(page)
        page.evaluate("""() => {
            const g = window.rikuy;
            const s = g.src('main.tex');
            const i = s.indexOf('The GDP deflator') + 4;
            g.root.focus({ preventScroll: true });
            g.restoreCaret({ f: 'main.tex', selA: i, selB: i + 3 }, true);
        }""")
        settle(page, 160)
        run_cmd(page, 'define-acronym')
        page.fill('#acr-long', 'gross domestic product')
        page.click('#acr-define')
        settle(page, 300)
        after = src(page)
        check('acr_selection_only', r'\gls{gdp} deflator' in after and after.count(r'\gls{gdp}') == 1 and 'GDP grew' in after, after)
        check('acr_no_duplicate_definition', after.count(r'\newacronym{gdp}') == 1 and after.count('{glossaries}') == 1 and after.count(r'\makeglossaries') == 1, after)
        undo(page)
        check('acr_selection_single_undo', src(page) == before)

        # ---- 1b. Index Selected Term or Word at Caret ----
        load_doc(page, DOC_IDX)
        before = src(page)
        put(page, 'Inflation', 3)
        run_cmd(page, 'index-term-at-caret')
        after = src(page)
        check('index_appended', 'Inflation\\index{Inflation} matters' in after, after)
        check('index_preamble_makeidx', r'\usepackage{makeidx}' in after and r'\makeindex' in after
              and after.index(r'\makeindex') < after.index(r'\begin{document}'), after)
        undo(page)
        check('index_single_undo', src(page) == before, src(page))
        run_cmd(page, 'index-term-at-caret')
        put(page, 'policy', 2)
        select_range(page, 'policy')
        run_cmd(page, 'index-term-at-caret')
        after2 = src(page)
        check('index_selection_and_no_duplicate_setup', r'policy\index{policy}' in after2 and after2.count(r'\makeindex') == 1 and after2.count('{makeidx}') == 1, after2)
        put(page, 'Inflation\\index', 2)
        run_cmd(page, 'index-term-at-caret')
        check('index_no_duplicate_entry', src(page).count(r'\index{Inflation}') == 1 and 'already indexed' in toast(page), src(page) + ' | ' + toast(page))

        # ---- 1c. Wrap Selection in href ----
        load_doc(page, DOC_HREF)
        before = src(page)
        select_range(page, 'project page')
        run_cmd(page, 'wrap-selection-href')
        check('href_modal_opens', dialog_open(page))
        vals = page.evaluate("() => [document.getElementById('href-url').value, document.getElementById('href-text').value]")
        check('href_text_prefilled_from_selection', vals == ['', 'project page'], vals)
        key(page, 'Escape')
        check('href_esc_closes_no_change', not dialog_open(page) and src(page) == before)
        check('href_esc_restores_focus', focus_in_doc(page))
        select_range(page, 'project page')
        run_cmd(page, 'wrap-selection-href')
        page.fill('#href-url', 'https://rikuy.example')
        page.click('#href-insert')
        settle(page, 300)
        after = src(page)
        check('href_wrapped', r'See the \href{https://rikuy.example}{project page} for details.' in after, after)
        check('href_adds_hyperref', r'\usepackage{hyperref}' in after, after)
        undo(page)
        check('href_single_undo', src(page) == before, src(page))

        select_range(page, 'https://example.org/data')
        run_cmd(page, 'wrap-selection-href')
        vals = page.evaluate("() => [document.getElementById('href-url').value, document.getElementById('href-text').value]")
        check('href_url_prefilled_from_url_selection', vals[0] == 'https://example.org/data', vals)
        page.click('#href-insert')
        settle(page, 300)
        check('href_url_selection_wrapped', r'\href{https://example.org/data}{https://example.org/data}' in src(page), src(page))

        put(page, 'details', 3)
        run_cmd(page, 'wrap-selection-href')
        vals = page.evaluate("() => document.getElementById('href-text').value")
        check('href_word_at_caret', vals == 'details', vals)
        key(page, 'Escape')

        # ---- 2a. Straight quotes ----
        load_doc(page, DOC_QUOTES)
        before = src(page)
        run_cmd(page, 'fix-latex-quotes')
        after = src(page)
        check('quotes_converted', "He said ``hello there'' and ``bye''." in after, after)
        check('quotes_toast_count', 'Converted 2' in toast(page), toast(page))
        check('quotes_preserve_umlauts_math_verbatim_comments_preamble',
              r'Umlauts \"a and \"o stay.' in after and '$"x"$' in after and r'\[ "y" \]' in after
              and '"z"' in after and '% a comment "c"' in after and '"v"' in after and '"l"' in after
              and r'\newcommand{\qq}{"preamble"}' in after, after)
        undo(page)
        check('quotes_single_undo', src(page) == before)
        run_cmd(page, 'fix-latex-quotes')
        run_cmd(page, 'fix-latex-quotes')
        check('quotes_second_run_clean', 'Already clean' in toast(page), toast(page))

        # ---- 2b. Ellipses & dashes ----
        load_doc(page, DOC_ELL)
        before = src(page)
        run_cmd(page, 'normalize-ellipses-dashes')
        after = src(page)
        check('ell_dashes_converted', 'Wait\\ldots{} and dots\\ldots{} here --- em and en--dash.' in after, after)
        check('ell_dashes_toast_count', 'Fixed 4' in toast(page), toast(page))
        check('ell_dashes_skips', '% preamble ... \u2014 dash' in after and '\\begin{verbatim}\n... \u2014' in after
              and '% comment ... \u2013' in after and 'Four .... dots stay.' in after, after)
        undo(page)
        check('ell_dashes_single_undo', src(page) == before)
        run_cmd(page, 'normalize-ellipses-dashes')
        run_cmd(page, 'normalize-ellipses-dashes')
        check('ell_dashes_second_run_clean', 'Already clean' in toast(page), toast(page))

        # ---- 2c. Punctuation & footnote spacing ----
        load_doc(page, DOC_PUNCT)
        before = src(page)
        run_cmd(page, 'fix-punctuation-spacing')
        after = src(page)
        check('punct_fixed', 'A word\\footnote{note} here. And word, then; also: and? plus!' in after, after)
        check('punct_toast_count', 'Fixed 7' in toast(page), toast(page))
        check('punct_skips_math_tables_align_comments_verbatim',
              '$a , b$' in after and 'a , & b .' in after and 'c , &= d' in after and '% comment ,' in after and 'v ,' in after, after)
        undo(page)
        check('punct_single_undo', src(page) == before)
        run_cmd(page, 'fix-punctuation-spacing')
        run_cmd(page, 'fix-punctuation-spacing')
        check('punct_second_run_clean', 'Already clean' in toast(page), toast(page))

        # ---- 3a. Toggle section star ----
        load_doc(page, DOC_SEC)
        before = src(page)
        put(page, 'Model}', 2)
        run_cmd(page, 'toggle-section-star')
        after = src(page)
        check('star_adds_star_keeps_short', r'\section*[Short]{The \textbf{Model}}' in after, after)
        undo(page)
        check('star_single_undo', src(page) == before)
        put(page, 'Acknowledgements', 3)
        run_cmd(page, 'toggle-section-star')
        check('star_removes_star', '\\section{Acknowledgements}' in src(page), src(page))
        put(page, 'Data}', 1)
        run_cmd(page, 'toggle-section-star')
        check('star_subsection', r'\subsection*{Data}' in src(page), src(page))
        put(page, 'Model text', 2)
        b3 = src(page)
        run_cmd(page, 'toggle-section-star')
        check('star_non_heading_noop', src(page) == b3 and 'heading' in toast(page), toast(page))

        # ---- 3b. Insert Table of Contents ----
        load_doc(page, DOC_SEC)
        before = src(page)
        put(page, 'Model text', 2)
        run_cmd(page, 'insert-toc-block')
        after = src(page)
        check('toc_after_abstract', '\\end{abstract}\n\\tableofcontents\n\\section{Introduction}' in after, after)
        undo(page)
        check('toc_single_undo', src(page) == before)
        run_cmd(page, 'insert-toc-block')
        toc_at = src(page).index(r'\tableofcontents')
        put(page, 'Conclusion', 2)
        c_before = caret_pos(page)
        run_cmd(page, 'insert-toc-block')
        check('toc_existing_jumps', caret_pos(page) == toc_at and src(page).count(r'\tableofcontents') == 1, (caret_pos(page), toc_at))
        back = page.evaluate("() => window.rikuy.runCommand('jump-back')")
        settle(page, 200)
        if back is not False:
            check('toc_jump_recorded_history', abs(caret_pos(page) - c_before) <= 1, (caret_pos(page), c_before, back))

        load_doc(page, DOC_SEC_NOABS)
        run_cmd(page, 'insert-toc-block')
        check('toc_after_maketitle', '\\maketitle\n\\tableofcontents\n\\section{Intro}' in src(page), src(page))

        # ---- 3c. Copy Paper Roadmap Paragraph ----
        load_doc(page, DOC_SEC)
        run_cmd(page, 'copy-section-ref-outline')
        clip = page.evaluate("() => window.__w26Clip")
        want = r'The remainder of the paper is organized as follows. Section~\ref{sec:model} covers The Model. Section~\ref{sec:results} covers Results. Section~4 covers Conclusion.'
        check('roadmap_text', clip == want, clip)
        check('roadmap_toast_count', '3 sections' in toast(page), toast(page))
        check('roadmap_no_change', src(page) == DOC_SEC)

        # ---- 4. Tell Me (Alt+Q) discoverability & zero errors ----
        for q, expected_label in (
            ('Define Acronym', 'Define Acronym at Caret'),
            ('Index Selected Term', 'Index Selected Term or Word at Caret'),
            ('Wrap Selection in', 'Wrap Selection in \\href{url}{text}'),
            ('Convert Straight Quotes', 'Convert Straight Quotes to LaTeX Quotes (Document)'),
            ('Normalize Ellipses', 'Normalize Ellipses & Dashes (Document)'),
            ('Fix Punctuation', 'Fix Punctuation & Footnote Spacing (Document)'),
            ('Toggle Numbered', 'Toggle Numbered / Starred Section Heading'),
            ('Insert Table of Contents', 'Insert Table of Contents'),
            ('Copy Paper Roadmap', 'Copy Paper Roadmap Paragraph'),
        ):
            key(page, 'Alt+q', 200)
            page.keyboard.type(q)
            settle(page, 200)
            found = page.evaluate(
                "(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl)) || document.body.textContent.includes(lbl)",
                expected_label,
            )
            check('tellme_finds_' + q.replace(' ', '_')[:24], found, expected_label)
            key(page, 'Escape', 160)

        check('zero_console_and_page_errors', len(errs) == 0, str(errs[:3]))

        browser_close = getattr(browser, "close", None)
        if browser_close:
            browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f'\nSummary: {passed}/{total} passed')
    sys.exit(0 if passed == total else 1)


if __name__ == '__main__':
    main()
