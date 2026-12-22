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


def redo_once(page, target, f='main.tex'):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+y', 350)
    return src(page, f) == target




def pop_text(page, cls):
    return page.evaluate("(c) => { const el = document.querySelector('.' + c); return el ? el.textContent : ''; }", cls)


def jumps(page, cls):
    return page.evaluate("(c) => document.querySelectorAll('.' + c + ' .chk-jump').length", cls)


def src_mode_caret(page, needle, offset=0):
    page.evaluate("""([needle, offset]) => {
        const g = window.rikuy;
        const doc = g.cm.getDoc();
        const s = doc.getValue();
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        doc.setCursor(doc.posFromIndex(i + offset));
        g.cm.focus();
    }""", [needle, offset])
    settle(page, 180)


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, server = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new global shortcuts ----
        load_doc(page, r"""\documentclass{article}
\begin{document}
Hello world.
\end{document}
""")
        queries = [
            ('Wrap Bare URLs', 'Wrap Bare URLs in'),
            ('Wrap Email in', 'Wrap Email in'),
            ('Audit URLs,', 'Audit URLs,'),
            ('Insert Non-Breaking Ties', 'Insert Non-Breaking Ties'),
            ('Replace Bare Math Operators', 'Replace Bare Math Operators'),
            ('Audit Manual Line Breaks', 'Audit Manual Line Breaks'),
            ('Insert Assumption & Proposition Pair', 'Insert Assumption & Proposition Pair'),
            ('Insert Notation & Symbols Reference Grid', 'Insert Notation & Symbols Reference Grid'),
            ('Audit Math Packages & Custom Symbols', 'Audit Math Packages & Custom Symbols'),
        ]
        found_all, zero_keys, tm_details = True, True, []
        for q, expected in queries:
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
            tm_details.append((q, hit))
            key(page, 'Escape', 120)
        check('Tell Me (Alt+Q) discovers all 9 Wave 52 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 52 commands', zero_keys, str(tm_details))

        # =================================================================================
        # 1. URLs, Mailto Links & hyperref Ergonomics (src/ui/linkergo.js)
        # =================================================================================
        url_doc = r"""\documentclass{article}
% preamble https://preamble.example/x
\begin{document}
See https://example.com/a_b, and \url{https://ok.org}. Also http://old.site/x.
% comment https://comment.example
\begin{verbatim}
https://verb.example
\end{verbatim}
\href{https://h.org}{Home}
\end{document}
"""
        load_doc(page, url_doc)
        page.evaluate("() => { const g = window.rikuy; g.root.focus({ preventScroll: true }); const s = g.src('main.tex'); g.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\begin{document}') + 16, bias: 1 }, true); }")
        settle(page, 160)
        orig = src(page)
        check('convert-bare-urls-to-hyperref runs', run_cmd(page, 'convert-bare-urls-to-hyperref'))
        after = src(page)
        check('wraps both bare body URLs in \\url{...}',
              r'\url{https://example.com/a_b}' in after and r'\url{http://old.site/x}' in after)
        check('skips preamble, comments, verbatim and already wrapped URLs',
              'preamble https://preamble.example/x' in after and '% comment https://comment.example' in after
              and 'https://verb.example\n' in after and r'\url{\url{' not in after
              and after.count(r'\url{https://ok.org}') == 1)
        check('adds \\usepackage{hyperref} when neither hyperref nor url is loaded', r'\usepackage{hyperref}' in after)
        check('convert-bare-urls-to-hyperref single Undo restores original', undo_once(page, orig))
        check('convert-bare-urls-to-hyperref single Redo restores result', redo_once(page, after))
        run_cmd(page, 'convert-bare-urls-to-hyperref')
        check('second run finds nothing and changes nothing', src(page) == after, toast_text(page))
        check('helpful toast when no bare URLs remain', 'No bare' in toast_text(page), toast_text(page))

        # url package loaded: no hyperref added
        load_doc(page, url_doc.replace(r'\begin{document}', r'\usepackage{url}' + chr(10) + r'\begin{document}'))
        page.evaluate("() => { const g = window.rikuy; g.root.focus({ preventScroll: true }); const s = g.src('main.tex'); g.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\begin{document}') + 16, bias: 1 }, true); }")
        settle(page, 160)
        run_cmd(page, 'convert-bare-urls-to-hyperref')
        check('url package present: hyperref is not added', r'\usepackage{hyperref}' not in src(page))

        # selection only wraps inside the selection
        load_doc(page, url_doc)
        select_range(page, 'https://example.com/a_b')
        run_cmd(page, 'convert-bare-urls-to-hyperref')
        s = src(page)
        check('selection wraps only the selected URL', r'\url{https://example.com/a_b}' in s and 'Also http://old.site/x.' in s)

        # source mode
        load_doc(page, url_doc)
        key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'Also http', 0)
        run_cmd(page, 'convert-bare-urls-to-hyperref')
        check('convert-bare-urls-to-hyperref works in source mode', r'\url{http://old.site/x}' in src(page))
        key(page, 'Control+Alt+\\', 400)

        # Email mailto
        mail_doc = r"""\documentclass{article}
\begin{document}
Contact pedro@example.org for details.
Already \href{mailto:done@example.org}{done}.
\end{document}
"""
        load_doc(page, mail_doc)
        orig = src(page)
        put(page, 'pedro@example.org', 4)
        check('insert-email-mailto-link runs', run_cmd(page, 'insert-email-mailto-link'))
        after = src(page)
        check('wraps email at caret in \\href{mailto:...}{\\texttt{...}}',
              r'Contact \href{mailto:pedro@example.org}{\texttt{pedro@example.org}} for details.' in after)
        check('mailto wrap adds \\usepackage{hyperref}', r'\usepackage{hyperref}' in after)
        check('insert-email-mailto-link single Undo restores original', undo_once(page, orig))
        check('insert-email-mailto-link single Redo restores result', redo_once(page, after))

        put(page, 'for details', 2)
        before = src(page)
        run_cmd(page, 'insert-email-mailto-link')
        check('no email at caret: unchanged with helpful toast', src(page) == before and 'No email' in toast_text(page), toast_text(page))

        put(page, 'done@example.org', 3)
        before = src(page)
        run_cmd(page, 'insert-email-mailto-link')
        check('email already inside \\href is not wrapped twice', src(page) == before and 'already' in toast_text(page), toast_text(page))

        load_doc(page, mail_doc)
        select_range(page, 'for details')
        before = src(page)
        run_cmd(page, 'insert-email-mailto-link')
        check('selection that is not an email: unchanged with helpful toast',
              src(page) == before and 'not an email' in toast_text(page), toast_text(page))

        load_doc(page, mail_doc.replace(r'\begin{document}', r'\usepackage{hyperref}' + chr(10) + r'\begin{document}'))
        select_range(page, 'pedro@example.org')
        run_cmd(page, 'insert-email-mailto-link')
        s = src(page)
        check('selected email is wrapped; existing hyperref not duplicated',
              r'\href{mailto:pedro@example.org}{\texttt{pedro@example.org}}' in s and s.count('hyperref}') == 1)

        # source mode email
        load_doc(page, mail_doc)
        key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'pedro@example.org', 2)
        run_cmd(page, 'insert-email-mailto-link')
        check('insert-email-mailto-link works in source mode', r'\href{mailto:pedro@example.org}' in src(page))
        key(page, 'Control+Alt+\\', 400)

        # Audit links
        audit_doc = r"""\documentclass{article}
\usepackage{url}
\begin{document}
See https://example.com/a and \url{http://ok.org}.
\href{https://h.org#frag}{Section one} and \href{https://q.org}{100% done}.
\href{https://fine.org}{Fine}.
\end{document}
"""
        load_doc(page, audit_doc)
        page.evaluate("() => { const g = window.rikuy; g.root.focus({ preventScroll: true }); const s = g.src('main.tex'); g.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\begin{document}') + 16, bias: 1 }, true); }")
        settle(page, 160)
        before = src(page)
        check('audit-urls-and-hyperlinks opens modal', run_cmd(page, 'audit-urls-and-hyperlinks'))
        t = pop_text(page, 'pop-link-audit52')
        check('link audit lists \\url, \\href and bare URLs', 'Bare URL' in t and '\\url: http://ok.org' in t and '\\href: https://fine.org' in t, t)
        check('link audit flags bare URL', 'bare URL not wrapped' in t)
        check('link audit flags http:// (not HTTPS)', 'not HTTPS' in t)
        check('link audit flags unescaped # / % in \\href', 'unescaped # in \\href target' in t and 'unescaped % in \\href text' in t, t)
        check('link audit flags missing hyperref', 'Missing \\usepackage{hyperref}' in t)
        check('link audit marks clean link OK', 'OK · looks clean' in t)
        n = jumps(page, 'pop-link-audit52')
        check('link audit has Jump buttons for every row', n >= 6, f'jumps={n}')
        page.click('.pop-link-audit52 .chk-jump >> nth=2')
        settle(page, 250)
        check('clicking link audit Jump closes modal', page.evaluate("() => !document.querySelector('.pop-link-audit52')"))
        check('audit-urls-and-hyperlinks is strictly read-only', src(page) == before)

        load_doc(page, r"""\documentclass{article}
        page.evaluate("() => { const g = window.rikuy; g.root.focus({ preventScroll: true }); const s = g.src('main.tex'); g.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\begin{document}') + 16, bias: 1 }, true); }")
        settle(page, 160)
\begin{document}
No links here.
\end{document}
""")
        run_cmd(page, 'audit-urls-and-hyperlinks')
        check('link audit with no links: toast, no modal',
              'No URLs' in toast_text(page) and page.evaluate("() => !document.querySelector('.pop-link-audit52')"), toast_text(page))

        # =================================================================================
        # 2. Typography Ties, Math Operators & Line-Break Hygiene (src/ui/typehygiene.js)
        # =================================================================================
        tie_doc = r"""\documentclass{article}
Fig. 1 in preamble
\begin{document}
See Fig. 2 and Eq. \eqref{e}, Tab. 3, Sec. 4, No. 5, Thm. 1, Prop. 2. Fig.~3 stays.
This is a test and I am here. Data is fine.
Math $a b$ stays.
% Fig. 9 comment
\begin{verbatim}
Fig. 7 a b
\end{verbatim}
\end{document}
"""
        load_doc(page, tie_doc)
        page.evaluate("() => { const g = window.rikuy; g.root.focus({ preventScroll: true }); const s = g.src('main.tex'); g.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\begin{document}') + 16, bias: 1 }, true); }")
        settle(page, 160)
        orig = src(page)
        check('fix-orphaned-single-letter-ties runs', run_cmd(page, 'fix-orphaned-single-letter-ties'))
        after = src(page)
        check('ties abbreviations Fig./Eq./Tab./Sec./No./Thm./Prop.',
              all(x in after for x in [r'Fig.~2', r'Eq.~\eqref{e}', r'Tab.~3', r'Sec.~4', r'No.~5', r'Thm.~1', r'Prop.~2']), after)
        check('ties standalone a and I before a word', 'a~test' in after and 'I~am' in after)
        check('ties skip preamble, math, comments, verbatim; keep existing ties',
              'Fig. 1 in preamble' in after and '$a b$' in after and '% Fig. 9 comment' in after
              and 'Fig. 7 a b' in after and r'Fig.~3 stays' in after and 'Fig.~~' not in after)
        check('tie toast reports count', 'Added 9 non-breaking ties' in toast_text(page), toast_text(page))
        check('fix-orphaned-single-letter-ties single Undo restores original', undo_once(page, orig))
        check('fix-orphaned-single-letter-ties single Redo restores result', redo_once(page, after))
        run_cmd(page, 'fix-orphaned-single-letter-ties')
        check('ties: second run changes nothing, helpful toast', src(page) == after and 'No short words' in toast_text(page), toast_text(page))

        load_doc(page, tie_doc)
        select_range(page, 'This is a test and I am here.')
        run_cmd(page, 'fix-orphaned-single-letter-ties')
        s = src(page)
        check('ties limited to the selection', 'a~test' in s and 'I~am' in s and 'See Fig. 2' in s, s)

        load_doc(page, tie_doc)
        key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'See Fig', 0)
        run_cmd(page, 'fix-orphaned-single-letter-ties')
        check('fix-orphaned-single-letter-ties works in source mode', 'Fig.~2' in src(page))
        key(page, 'Control+Alt+\\', 400)

        # math operators
        op_doc = r"""\documentclass{article}
\begin{document}
We have $sin x + \cos y + log z$ and \(lim x\) and text sin here.
$\text{sin x}$ and $casino$ stay.
\begin{equation}
  max f(x) = exp(-x) + Pr(A)
\end{equation}
\end{document}
"""
        load_doc(page, op_doc)
        page.evaluate("() => { const g = window.rikuy; g.root.focus({ preventScroll: true }); const s = g.src('main.tex'); g.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\begin{document}') + 16, bias: 1 }, true); }")
        settle(page, 160)
        orig = src(page)
        check('normalize-math-operator-names runs', run_cmd(page, 'normalize-math-operator-names'))
        after = src(page)
        check('bare operators in math become \\sin, \\log, \\lim, \\max, \\exp, \\Pr',
              all(x in after for x in [r'$\sin x', r' \log z$', r'\( \lim'.replace(' ', ''), r'\max f', r'\exp(-x)', r'\Pr(A)']), after)
        check('operators skip text mode, \\text{...}, words containing names, existing commands',
              'text sin here' in after and r'\text{sin x}' in after and '$casino$' in after
              and r'\cos y' in after and r'\\sin' not in after)
        check('operator toast reports count', 'Fixed 6 bare math operators' in toast_text(page), toast_text(page))
        check('normalize-math-operator-names single Undo restores original', undo_once(page, orig))
        check('normalize-math-operator-names single Redo restores result', redo_once(page, after))
        run_cmd(page, 'normalize-math-operator-names')
        check('operators: second run changes nothing, helpful toast', src(page) == after and 'No bare math operators' in toast_text(page), toast_text(page))

        load_doc(page, op_doc)
        key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'We have', 0)
        run_cmd(page, 'normalize-math-operator-names')
        check('normalize-math-operator-names works in source mode', r'\sin x' in src(page))
        key(page, 'Control+Alt+\\', 400)

        # typography audit
        typ_doc = r"""\documentclass{article}
\begin{document}
Line one \\
line two with $sin x$.


\vspace{1cm}
A -- B and 10--20.
\begin{tabular}{cc}
a \\ b \\
\end{tabular}
\end{document}
"""
        load_doc(page, typ_doc)
        page.evaluate("() => { const g = window.rikuy; g.root.focus({ preventScroll: true }); const s = g.src('main.tex'); g.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\begin{document}') + 16, bias: 1 }, true); }")
        settle(page, 160)
        before = src(page)
        check('audit-typography-and-linebreaks opens modal', run_cmd(page, 'audit-typography-and-linebreaks'))
        t = pop_text(page, 'pop-type-audit52')
        check('typography audit flags manual \\\\ in a paragraph', 'Manual line break' in t, t)
        check('typography audit flags manual spacing \\vspace', r'Manual spacing \vspace' in t, t)
        check('typography audit flags bare math operator', 'Bare math operator "sin"' in t, t)
        check('typography audit flags consecutive blank lines', 'Consecutive blank lines' in t, t)
        check('typography audit flags spaced double hyphen', 'Spaced double hyphen' in t, t)
        n = jumps(page, 'pop-type-audit52')
        check('typography audit has 5 Jump buttons (tabular \\\\ ignored)', n == 5, f'jumps={n} text={t}')
        page.click('.pop-type-audit52 .chk-jump >> nth=0')
        settle(page, 250)
        check('clicking typography audit Jump closes modal', page.evaluate("() => !document.querySelector('.pop-type-audit52')"))
        check('audit-typography-and-linebreaks is strictly read-only', src(page) == before)

        load_doc(page, r"""\documentclass{article}
        page.evaluate("() => { const g = window.rikuy; g.root.focus({ preventScroll: true }); const s = g.src('main.tex'); g.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\begin{document}') + 16, bias: 1 }, true); }")
        settle(page, 160)
\begin{document}
Clean prose here.

Next paragraph.
\end{document}
""")
        run_cmd(page, 'audit-typography-and-linebreaks')
        check('typography audit on clean doc: toast, no modal',
              'No manual line breaks' in toast_text(page) and page.evaluate("() => !document.querySelector('.pop-type-audit52')"), toast_text(page))

        # =================================================================================
        # 3. Formal Models, Proofs & Notation Reference (src/ui/modelergo.js)
        # =================================================================================
        base = r"""\documentclass{article}
\begin{document}
Model spot here.
\end{document}
"""
        load_doc(page, base)
        orig = src(page)
        put(page, 'Model spot here.', len('Model spot here.'))
        check('insert-assumption-proposition-pair runs', run_cmd(page, 'insert-assumption-proposition-pair'))
        after = src(page)
        check('inserts assumption, proposition and proof with labels',
              r'\begin{assumption}\label{assump:1}' in after and r'\begin{proposition}\label{prop:1}' in after
              and r'\begin{proof}' in after and r'\end{proof}' in after, after)
        check('ensures amsthm and \\newtheorem declarations',
              r'\usepackage{amsthm}' in after and r'\newtheorem{assumption}{Assumption}' in after
              and r'\newtheorem{proposition}{Proposition}' in after)
        check('insert-assumption-proposition-pair single Undo restores original', undo_once(page, orig))
        check('insert-assumption-proposition-pair single Redo restores result', redo_once(page, after))
        put(page, r'\end{proof}', len(r'\end{proof}'))
        run_cmd(page, 'insert-assumption-proposition-pair')
        s = src(page)
        check('second pair gets incremented labels and no duplicate declarations',
              r'\label{assump:2}' in s and r'\label{prop:2}' in s and s.count(r'\newtheorem{assumption}') == 1
              and s.count(r'\usepackage{amsthm}') == 1, s)

        load_doc(page, base)
        key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'Model spot here.', len('Model spot here.'))
        run_cmd(page, 'insert-assumption-proposition-pair')
        check('insert-assumption-proposition-pair works in source mode', r'\begin{assumption}' in src(page))
        key(page, 'Control+Alt+\\', 400)

        load_doc(page, base)
        orig = src(page)
        put(page, 'Model spot here.', len('Model spot here.'))
        check('insert-notation-glossary-table runs', run_cmd(page, 'insert-notation-glossary-table'))
        after = src(page)
        check('inserts booktabs notation grid with caption and label',
              r'\caption{Summary of Notation}' in after and r'\label{tab:notation}' in after
              and 'Symbol & Description' in after and '$Y_{it}$' in after and '$D_{it}$' in after
              and r'\toprule' in after and r'\bottomrule' in after, after)
        check('notation grid ensures booktabs', r'\usepackage{booktabs}' in after)
        check('insert-notation-glossary-table single Undo restores original', undo_once(page, orig))
        check('insert-notation-glossary-table single Redo restores result', redo_once(page, after))
        put(page, r'\end{table}', len(r'\end{table}'))
        run_cmd(page, 'insert-notation-glossary-table')
        s = src(page)
        check('second notation grid gets unique label, booktabs not duplicated',
              r'\label{tab:notation2}' in s and s.count(r'\usepackage{booktabs}') == 1, s)

        load_doc(page, base)
        key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'Model spot here.', len('Model spot here.'))
        run_cmd(page, 'insert-notation-glossary-table')
        check('insert-notation-glossary-table works in source mode', r'\label{tab:notation}' in src(page))
        key(page, 'Control+Alt+\\', 400)

        macro_doc = r"""\documentclass{article}
\newcommand{\mytheta}{\theta}
\DeclareMathOperator{\Var}{Var}
\begin{document}
See $\mathbb{R}$ and $\bm{x}$ and $\operatorname{Var}(x)$ and $\E[x]$ and $\alpha + \mytheta$.
\end{document}
"""
        load_doc(page, macro_doc)
        page.evaluate("() => { const g = window.rikuy; g.root.focus({ preventScroll: true }); const s = g.src('main.tex'); g.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\begin{document}') + 16, bias: 1 }, true); }")
        settle(page, 160)
        before = src(page)
        check('audit-undefined-math-macros opens modal', run_cmd(page, 'audit-undefined-math-macros'))
        t = pop_text(page, 'pop-mathmacro-audit52')
        check('macro audit flags \\mathbb without amssymb', 'without amssymb' in t, t)
        check('macro audit flags \\bm without bm', 'without the bm package' in t, t)
        check('macro audit flags \\operatorname without amsmath', 'without amsmath' in t, t)
        check('macro audit lists used and unused custom symbols', r'\mytheta defined' in t and 'used 1 time' in t and r'\Var defined' in t and 'never used' in t, t)
        check('macro audit flags undefined \\E in math', r'Undefined command \E in math' in t, t)
        n = jumps(page, 'pop-mathmacro-audit52')
        check('macro audit has Jump buttons', n >= 6, f'jumps={n}')
        page.click('.pop-mathmacro-audit52 .chk-jump >> nth=0')
        settle(page, 250)
        check('clicking macro audit Jump closes modal', page.evaluate("() => !document.querySelector('.pop-mathmacro-audit52')"))
        check('audit-undefined-math-macros is strictly read-only', src(page) == before)

        load_doc(page, r"""\documentclass{article}
        page.evaluate("() => { const g = window.rikuy; g.root.focus({ preventScroll: true }); const s = g.src('main.tex'); g.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\begin{document}') + 16, bias: 1 }, true); }")
        settle(page, 160)
\usepackage{amsmath,amssymb,bm}
\begin{document}
Plain text only.
\end{document}
""")
        run_cmd(page, 'audit-undefined-math-macros')
        check('macro audit with nothing to report: toast, no modal',
              'No math package issues' in toast_text(page) and page.evaluate("() => !document.querySelector('.pop-mathmacro-audit52')"), toast_text(page))

        # edge cases: empty body / no preamble must not throw
        load_doc(page, r"""\documentclass{article}
        page.evaluate("() => { const g = window.rikuy; g.root.focus({ preventScroll: true }); const s = g.src('main.tex'); g.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\begin{document}') + 16, bias: 1 }, true); }")
        settle(page, 160)
\begin{document}
\end{document}
""")
        for cid in ['convert-bare-urls-to-hyperref', 'insert-email-mailto-link', 'audit-urls-and-hyperlinks',
                    'fix-orphaned-single-letter-ties', 'normalize-math-operator-names', 'audit-typography-and-linebreaks',
                    'audit-undefined-math-macros']:
            run_cmd(page, cid)
        check('edge cases on an empty document do not throw', len(page_errors) == 0, str(page_errors[:3]))

        check('zero console errors', len(console_errors) == 0, str(console_errors[:3]))
        check('zero page errors', len(page_errors) == 0, str(page_errors[:3]))

        browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\nSUMMARY: {len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
