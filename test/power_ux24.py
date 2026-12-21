r"""Power-user UI/UX wave 24 E2E tests (Tell Me / Command Registry only):
1. Table CSV/TSV & Markdown I/O:
   - Import CSV / TSV as LaTeX Table (modal pre-fill from selection, delimiter auto-detect & override,
     quoted CSV fields, LaTeX special char escaping, header row, booktabs + auto \usepackage{booktabs},
     right-align numeric columns, table float with caption & label, single Undo, Esc closes & restores focus)
   - Copy Enclosing Table as CSV (RFC-4180, strips rules, unwraps \textbf/\emph/$...$, unescapes)
   - Copy Enclosing Table as Markdown (GFM pipe table)
2. Modern Math Delimiter & Inline Math Helpers:
   - Convert $$...$$ to \[...\] (skips comments, \$, verbatim/Verbatim/lstlisting/minted, single Undo)
   - Convert $...$ to \(...\) (skips $$...$$, \$, comments, verbatim, single Undo)
   - Convert \(...\) to $...$ (round-trip, skips comments & verbatim, single Undo)
   - Toggle \displaystyle in Enclosing Inline Math ($...$ and \(...\), single Undo)
3. Journal-Ready LaTeX Modernizers:
   - Convert eqnarray to align (eqnarray & eqnarray*, normalizes &=&/&\le&/&\approx&, auto \usepackage{amsmath}, single Undo)
   - Wrap Bare URLs in \url{...} (trims trailing punctuation & unbalanced ), skips preamble/comments/verbatim/existing \url/\href/\nolinkurl/\path, auto \usepackage{hyperref}, single Undo)
   - Sort Preamble Packages (Safe Order: alphabetical with hyperref/bookmark/cleveref/glossaries/glossaries-extra pinned at end, preserves attached & inline comments, leaves non-\usepackage lines untouched, single Undo)
4. Tell Me (Alt+Q) finds every command; zero console/page errors.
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


def run_cmd(page, cmd_id, wait_ms=240):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


def install_clipboard_spy(page):
    page.evaluate("""() => {
        window.__w24Clip = '';
        if (!navigator.clipboard) {
            Object.defineProperty(navigator, 'clipboard', { value: {}, configurable: true });
        }
        navigator.clipboard.writeText = (t) => {
            window.__w24Clip = String(t);
            return Promise.resolve();
        };
    }""")


DOC_TABLE = r"""\documentclass{article}
\title{Wave 24 Tables}
\begin{document}
\maketitle

Intro paragraph here.

\begin{tabular}{lrr}
\toprule
\textbf{Model} & \emph{Score} & Cost \\
\midrule
"Alpha, v1" & $95.2$ & 10\% \\
Beta \& Gamma & $88.0$ & 20\% \\
\cmidrule(lr){1-3}
Total & $183.2$ & 30\% \\
\bottomrule
\end{tabular}

\end{document}
"""

DOC_MATH = r"""\documentclass{article}
\begin{document}
Display one:
$$a^2 + b^2 = c^2$$

Inline one: $x + \frac{1}{2}$ and second: $y = 3$.
Price is \$50 and \$100.
% Commented $$x$$ and $y$
\begin{verbatim}
$$verbatim_dd$$ and $verbatim_inline$
\end{verbatim}
\begin{Verbatim}
$$FancyVerbatim$$ and $fancy_inline$
\end{Verbatim}
\begin{lstlisting}
$$code_dd$$ and $code_inline$
\end{lstlisting}
\end{document}
"""

DOC_MODERNIZE = r"""\documentclass{article}
% load cleveref too early
\usepackage{cleveref}
\usepackage{graphicx} % figures
\usepackage{hyperref}
\newcommand{\R}{\mathbb{R}}
\usepackage{glossaries-extra}
\usepackage{booktabs}
% bookmark support
\usepackage{bookmark}
\usepackage{glossaries}
\title{Wave 24 Modernize}
\begin{document}
\maketitle

\begin{eqnarray}
y &=& mx + b \\
z & \le & 2x \\
w & \approx & 0
\end{eqnarray}

\begin{eqnarray*}
p & = & q + r
\end{eqnarray*}

% \begin{eqnarray} a &=& b \end{eqnarray}
\begin{verbatim}
\begin{eqnarray} u &=& v \end{eqnarray}
https://verbatim.example.com/skip
\end{verbatim}

Visit https://example.com/docs, or see (https://en.wikipedia.org/wiki/LaTeX_(software)).
Already wrapped: \url{https://already.example.com} and \href{https://href.example.com}{link} and \nolinkurl{https://nolink.example.com} and \path{https://path.example.com}.
% Commented URL: https://comment.example.com
Also http://plain.example.org/test; and done.
\end{document}
"""

DOC_URL_NO_PKG = r"""\documentclass{article}
\begin{document}
See https://example.org/hello.
\end{document}
"""


def main():
    with sync_playwright() as p:
        browser, page, errs = open_page(p)
        load_doc(page, DOC_TABLE)
        install_clipboard_spy(page)

        # ---- 1a. Import CSV / TSV as LaTeX Table ----
        # Test pre-fill from selection + Esc focus restoration
        select_range(page, 'Intro paragraph here.')
        run_cmd(page, 'import-csv-table')
        check('csv_modal_opens', page.locator('.pop.pop-tableio').is_visible())
        check('csv_prefills_selection', page.locator('#tio-input').input_value() == 'Intro paragraph here.')
        key(page, 'Escape')
        check('csv_modal_esc_closes', page.locator('.pop.pop-tableio').count() == 0)
        focused_editor = page.evaluate("() => document.activeElement === window.rikuy.root || (window.rikuy.root && window.rikuy.root.contains(document.activeElement))")
        check('csv_modal_esc_restores_focus', focused_editor)

        # Now import quoted CSV with special chars, numeric right-align, booktabs, and table float
        before_csv = src(page)
        put(page, 'Intro paragraph here.', len('Intro paragraph here.'))
        run_cmd(page, 'import-csv-table')
        csv_data = 'Name,Share,Notes\n"Smith, A.",42.5%,Q1_rev & #1 $5\n"Jones, B.",57.5%,Q2_rev'
        page.locator('#tio-input').fill(csv_data)
        page.locator('#tio-float').check()
        page.locator('#tio-caption').fill('Quarterly summary (50% target)')
        page.locator('#tio-label').fill('tab:qsummary')
        settle(page, 120)
        preview = page.locator('#tio-preview').inner_text()
        check('csv_preview_align_lrl', r'\begin{tabular}{lrl}' in preview, preview)
        check('csv_preview_booktabs', r'\toprule' in preview and r'\midrule' in preview and r'\bottomrule' in preview)
        check('csv_preview_escapes', r'42.5\%' in preview and r'Q1\_rev \& \#1 \$5' in preview, preview)
        check('csv_preview_float', r'\begin{table}[htbp]' in preview and r'\caption{Quarterly summary (50\% target)}' in preview and r'\label{tab:qsummary}' in preview)

        page.locator('#tio-insert').click()
        settle(page, 220)
        after_csv = src(page)
        check('csv_inserted_table', r'\begin{tabular}{lrl}' in after_csv and r'Smith, A.' in after_csv)
        check('csv_auto_adds_booktabs', r'\usepackage{booktabs}' in after_csv)
        key(page, 'Control+z')
        check('csv_single_undo', src(page) == before_csv)

        # Test TSV auto-detect and explicit semicolon override
        run_cmd(page, 'import-csv-table')
        page.locator('#tio-input').fill('ColA\tColB\nfoo\t123')
        settle(page, 100)
        check('tsv_autodetect', 'Tab' in page.locator('#tio-delim-hint').inner_text() and r'\begin{tabular}{lr}' in page.locator('#tio-preview').inner_text())
        page.locator('#tio-input').fill('X;Y\n1;2')
        page.locator('#tio-delim').select_option(';')
        settle(page, 100)
        check('semicolon_override', r'1 & 2 \\' in page.locator('#tio-preview').inner_text())
        key(page, 'Escape')

        # ---- 1b. Copy Enclosing Table as CSV & Markdown ----
        put(page, 'Intro paragraph here.', 2)
        ok_outside = run_cmd(page, 'copy-table-csv')
        check('copy_csv_outside_table_warns', not ok_outside and 'tabular' in toast(page).lower(), toast(page))

        put(page, 'Beta', 1)
        run_cmd(page, 'copy-table-csv')
        csv_clip = page.evaluate("() => window.__w24Clip")
        check('copy_csv_content', csv_clip.splitlines()[0] == 'Model,Score,Cost' and '95.2,10%' in csv_clip and 'Beta & Gamma,88.0,20%' in csv_clip, repr(csv_clip))
        check('copy_csv_toast', 'CSV' in toast(page), toast(page))

        run_cmd(page, 'copy-table-markdown')
        md_clip = page.evaluate("() => window.__w24Clip")
        md_lines = md_clip.splitlines()
        check('copy_md_content', len(md_lines) == 5 and md_lines[0] == '| Model | Score | Cost |' and md_lines[1] == '| --- | --- | --- |' and '| Beta & Gamma | 88.0 | 20% |' in md_clip, repr(md_clip))
        check('copy_md_toast', 'Markdown' in toast(page), toast(page))

        # ---- 2. Modern Math Delimiter & Inline Math Helpers ----
        load_doc(page, DOC_MATH)

        # 2a. Convert $$...$$ to \[...\]
        before_dd = src(page)
        run_cmd(page, 'convert-double-dollar-math')
        after_dd = src(page)
        check('dd_converted', r'\[a^2 + b^2 = c^2\]' in after_dd and '$$a^2' not in after_dd)
        check('dd_skips_comment_and_verbatim', '% Commented $$x$$' in after_dd and '$$verbatim_dd$$' in after_dd and '$$FancyVerbatim$$' in after_dd and '$$code_dd$$' in after_dd)
        check('dd_toast_count', '1 display math' in toast(page), toast(page))
        key(page, 'Control+z')
        check('dd_single_undo', src(page) == before_dd)

        # 2b. Convert $...$ to \(...\) (strictly skipping $$...$$, \$, comments, verbatim)
        before_d2p = src(page)
        run_cmd(page, 'convert-dollar-to-paren-math')
        after_d2p = src(page)
        check('d2p_converted', r'\(x + \frac{1}{2}\)' in after_d2p and r'\(y = 3\)' in after_d2p)
        check('d2p_skips_dd_and_escaped', '$$a^2 + b^2 = c^2$$' in after_d2p and r'\$50' in after_d2p and r'\$100' in after_d2p)
        check('d2p_skips_comment_and_verbatim', '$verbatim_inline$' in after_d2p and '$fancy_inline$' in after_d2p and '$code_inline$' in after_d2p)
        check('d2p_toast_count', '2 inline math' in toast(page), toast(page))

        # 2c. Convert \(...\) to $...$ round-trip
        run_cmd(page, 'convert-paren-to-dollar-math')
        after_p2d = src(page)
        check('p2d_roundtrip', after_p2d == before_d2p)
        key(page, 'Control+z')
        check('p2d_single_undo', src(page) == after_d2p)

        # 2d. Toggle \displaystyle in Enclosing Inline Math (both \(...\) and $...$)
        put(page, r'\frac{1}{2}', 1)
        run_cmd(page, 'toggle-displaystyle')
        check('displaystyle_add_paren', r'\(\displaystyle x + \frac{1}{2}\)' in src(page))
        run_cmd(page, 'toggle-displaystyle')
        check('displaystyle_remove_paren', r'\(x + \frac{1}{2}\)' in src(page))
        key(page, 'Control+z')
        check('displaystyle_single_undo', r'\(\displaystyle x + \frac{1}{2}\)' in src(page))

        # Also test inside $...$
        run_cmd(page, 'convert-paren-to-dollar-math')
        put(page, 'y = 3', 1)
        run_cmd(page, 'toggle-displaystyle')
        check('displaystyle_add_dollar', r'$\displaystyle y = 3$' in src(page))
        run_cmd(page, 'toggle-displaystyle')
        check('displaystyle_remove_dollar', '$y = 3$' in src(page))

        # ---- 3. Journal-Ready LaTeX Modernizers ----
        load_doc(page, DOC_MODERNIZE)

        # 3a. Convert eqnarray to align + auto \usepackage{amsmath}
        before_eqn = src(page)
        run_cmd(page, 'convert-eqnarray-to-align')
        after_eqn = src(page)
        check('eqn_to_align_env', r'\begin{align}' in after_eqn and r'\end{align}' in after_eqn and r'\begin{align*}' in after_eqn and r'\end{align*}' in after_eqn)
        check('eqn_normalizes_relations', 'y &= mx + b' in after_eqn and r'z &\le 2x' in after_eqn and r'w &\approx 0' in after_eqn and 'p &= q + r' in after_eqn, after_eqn)
        check('eqn_auto_adds_amsmath', r'\usepackage{amsmath}' in after_eqn)
        check('eqn_skips_comment_and_verbatim', r'% \begin{eqnarray}' in after_eqn and r'\begin{eqnarray} u &=& v \end{eqnarray}' in after_eqn)
        key(page, 'Control+z')
        check('eqn_single_undo', src(page) == before_eqn)

        # 3b. Wrap Bare URLs in \url{...}
        before_url = src(page)
        run_cmd(page, 'wrap-bare-urls')
        after_url = src(page)
        check('url_wraps_bare_and_trims', r'\url{https://example.com/docs},' in after_url and r'(\url{https://en.wikipedia.org/wiki/LaTeX_(software)}).' in after_url and r'\url{http://plain.example.org/test};' in after_url, after_url)
        check('url_skips_existing_and_ignored', r'\url{https://already.example.com}' in after_url and r'\url{\url{' not in after_url and r'\href{https://href.example.com}{link}' in after_url and r'\nolinkurl{https://nolink.example.com}' in after_url and r'\path{https://path.example.com}' in after_url and 'https://verbatim.example.com/skip' in after_url and r'\url{https://verbatim.example.com/skip}' not in after_url and r'\url{https://comment.example.com}' not in after_url)
        key(page, 'Control+z')
        check('url_single_undo', src(page) == before_url)

        # Verify auto-adding \usepackage{hyperref} when neither hyperref nor url is present
        load_doc(page, DOC_URL_NO_PKG)
        before_u2 = src(page)
        run_cmd(page, 'wrap-bare-urls')
        after_u2 = src(page)
        check('url_auto_adds_hyperref', r'\usepackage{hyperref}' in after_u2 and r'\url{https://example.org/hello}.' in after_u2, after_u2)
        key(page, 'Control+z')
        check('url_auto_hyperref_single_undo', src(page) == before_u2)

        # 3c. Sort Preamble Packages (Safe Order)
        load_doc(page, DOC_MODERNIZE)
        before_sort = src(page)
        run_cmd(page, 'sort-preamble-packages')
        after_sort = src(page)
        pre = after_sort.split(r'\begin{document}')[0]
        pkg_order = [line.strip() for line in pre.splitlines() if line.strip().startswith(r'\usepackage')]
        check('sort_pkgs_safe_order', pkg_order == [
            r'\usepackage{booktabs}',
            r'\usepackage{graphicx} % figures',
            r'\usepackage{hyperref}',
            r'\usepackage{bookmark}',
            r'\usepackage{cleveref}',
            r'\usepackage{glossaries}',
            r'\usepackage{glossaries-extra}',
        ], pkg_order)
        check('sort_pkgs_preserves_comments', '% bookmark support\n\\usepackage{bookmark}' in pre and '% load cleveref too early\n\\usepackage{cleveref}' in pre, pre)
        check('sort_pkgs_keeps_non_pkg_lines', r'\newcommand{\R}{\mathbb{R}}' in pre and r'\title{Wave 24 Modernize}' in pre)
        key(page, 'Control+z')
        check('sort_pkgs_single_undo', src(page) == before_sort)

        # ---- 4. Tell Me (Alt+Q) discoverability & zero errors ----
        for q, expected_label in (
            ('Import CSV', 'Import CSV / TSV as LaTeX Table'),
            ('Copy Enclosing Table as CSV', 'Copy Enclosing Table as CSV'),
            ('Copy Enclosing Table as Markdown', 'Copy Enclosing Table as Markdown'),
            ('Convert $$...$$', 'Convert $$...$$ to'),
            ('Convert $...$ to', 'Convert $...$ to'),
            ('Convert \\(...\\) to', 'Convert \\(...\\) to $...$'),
            ('Toggle \\displaystyle', 'Toggle \\displaystyle in Enclosing Inline Math'),
            ('eqnarray', 'Convert Legacy Equation Array to align'),
            ('Wrap Bare URLs', 'Wrap Bare URLs in'),
            ('Sort Preamble Packages', 'Sort Preamble Packages (Safe Order)'),
        ):
            key(page, 'Alt+q', 200)
            page.keyboard.type(q)
            settle(page, 200)
            found = page.evaluate("(lbl) => [...document.querySelectorAll('[role=option], .qat-row, .tm-row, li')].some(e => e.textContent.includes(lbl)) || document.body.textContent.includes(lbl)", expected_label)
            check('tellme_finds_' + q.replace(' ', '_')[:24], found, expected_label)
            key(page, 'Escape', 160)

        check('zero_console_and_page_errors', len(errs) == 0, str(errs[:3]))

        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f'\nSummary: {passed}/{total} passed')
    sys.exit(0 if passed == total else 1)


if __name__ == '__main__':
    main()
