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


def pop_text(page, cls):
    return page.evaluate("(c) => { const el = document.querySelector('.' + c); return el ? el.textContent : ''; }", cls)


def pop_open(page, cls):
    return page.evaluate("(c) => !!document.querySelector('.' + c)", cls)


def jumps(page, cls):
    return page.evaluate("(c) => document.querySelectorAll('.' + c + ' button').length", cls)


def close_pop(page):
    key(page, 'Escape', 200)


DOC_MATH = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
\section{Math}
We have $x^2 + y^2 = z^2$ and also \(a + b = c\) in prose.

\begin{equation}\label{eq:item}
  E = mc^2
\end{equation}

\[
  \alpha + \beta = \gamma
\]

$$
  p + q = r
$$

Plain prose without math.
\end{document}
"""

DOC_MATH_AUDIT_BAD = r"""\documentclass{article}
\begin{document}
% $$ignored comment$$
\begin{verbatim}
$$ignored verbatim$$ \( \)
\end{verbatim}
Legacy block: $$x = 1$$
Empty spans: \(\) and \[  \]
Unmatched paren: \(a + b
Unmatched dollar: $z + 1

Next paragraph.
\end{document}
"""

DOC_MATH_AUDIT_CLEAN = r"""\documentclass{article}
\begin{document}
Clean inline $a + b = c$ and \(d + e = f\).
\[
  x^2 + y^2 = z^2
\]
Price is \$50.
\end{document}
"""

DOC_THM = r"""\documentclass{article}
\usepackage{amsthm}
\newtheorem{theorem}{Theorem}
\newtheorem{proposition}{Proposition}
\newtheorem{definition}{Definition}
\newtheorem{example}{Example}
\begin{document}
\section{Theory}
Intro text here.

\begin{theorem}\label{thm:main}
  Every compact metric space is complete.
\end{theorem}

\begin{remark}\label{rem:note}
  A short remark.
\end{remark}

Outside any theorem environment.
\end{document}
"""

DOC_THM_AUDIT_BAD = r"""\documentclass{article}
\newtheorem{theorem}{Theorem}
\begin{document}
\begin{theorem}\label{thm:ok}
  Good theorem.
\end{theorem}
\begin{lemma}
  Missing declaration and missing label.
\end{lemma}
\begin{proof}
  Proof without amsthm.
\end{proof}
\end{document}
"""

DOC_THM_AUDIT_CLEAN = r"""\documentclass{article}
\usepackage{amsthm}
\newtheorem{theorem}{Theorem}
\newtheorem{lemma}{Lemma}
\begin{document}
\begin{theorem}\label{thm:ok}
  Good theorem.
\end{theorem}
\begin{proof}
  Done.
\end{proof}
\end{document}
"""

DOC_GLOSS = r"""\documentclass{article}
\usepackage{glossaries}
\begin{document}
\section{Intro}
We measure GDP and Moral Hazard in this model.
Spaces:   
\end{document}
"""

DOC_GLOSS_AUDIT_BAD = r"""\documentclass{article}
\begin{document}
\newglossaryentry{unused-term}{name={Unused}, description={Never cited.}}
We cite \gls{missing-key} and \acrshort{gdp} and add \index{welfare}.
\end{document}
"""

DOC_GLOSS_AUDIT_CLEAN = r"""\documentclass{article}
\usepackage{glossaries}
\usepackage{imakeidx}
\newacronym{gdp}{GDP}{Gross Domestic Product}
\newglossaryentry{utility}{name={Utility}, description={Flow payoff.}}
\begin{document}
We analyze \acrshort{gdp} and \gls{utility}\index{utility}.
\end{document}
"""


def main():
    with sync_playwright() as p:
        browser, page, _errs = open_page(p)
        console_errors = []
        page_errors = []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        try:
            load_doc(page, DOC_MATH)

            # 0. Tell Me (Alt+Q) discoverability & zero new global shortcuts for all 9 Wave 59 commands
            queries = [
                ('Convert Inline Math to Numbered Equation', 'Convert Inline Math to Numbered Equation'),
                ('Convert Display Math to Inline Math', 'Convert Display Math to Inline Math'),
                ('Audit Math Delimiters & Legacy Dollars', 'Audit Math Delimiters & Legacy Dollars'),
                ('Insert Definition & Example Pair', 'Insert Definition & Example Pair'),
                ('Cycle Theorem Environment Kind', 'Cycle Theorem Environment Kind'),
                ('Audit Theorem Envs & Declarations', 'Audit Theorem Envs & Declarations'),
                ('Insert Glossary Entry Definition', 'Insert Glossary Entry Definition'),
                ('Wrap Selection in \\gls Reference', 'Wrap Selection in \\gls Reference'),
                ('Audit Glossary & Index Hygiene', 'Audit Glossary & Index Hygiene'),
            ]
            found_all, zero_keys, tm_details = True, True, []
            for q, expected in queries:
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 220)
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
            check('tell-me-alt-q-discovers-all-9-wave59-commands', found_all, str(tm_details))
            check('zero-new-global-keyboard-shortcuts-on-all-9', zero_keys, str(tm_details))

            # ---- 1. convert-inline-math-to-display-equation ----
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'x^2 + y^2', 2)
            check('cmd-inline-to-display-dollar-runs', run_cmd(page, 'convert-inline-math-to-display-equation'))
            after = src(page)
            check('inline-to-display-uniquifies-label-eq-item2',
                  '\\begin{equation}\\label{eq:item2}' in after and 'x^2 + y^2 = z^2' in after, after[:300])
            check('inline-to-display-dollar-single-undo', undo_once(page, before))

            # Also test \(...\) inline math
            put(page, 'a + b = c', 2)
            check('cmd-inline-to-display-paren-runs', run_cmd(page, 'convert-inline-math-to-display-equation'))
            after_p = src(page)
            check('inline-to-display-paren-converted',
                  '\\begin{equation}\\label{eq:item2}' in after_p and 'a + b = c' in after_p)
            check('inline-to-display-paren-single-undo', undo_once(page, before))

            # Outside inline math -> toast, no edit
            put(page, 'Plain prose', 3)
            run_cmd(page, 'convert-inline-math-to-display-equation')
            check('inline-to-display-outside-toasts', 'inline math' in toast_text(page).lower(), toast_text(page))
            check('inline-to-display-outside-no-edit', src(page) == before)

            # ---- 2. convert-display-math-to-inline-math ----
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'E = mc^2', 2)
            check('cmd-display-to-inline-eq-runs', run_cmd(page, 'convert-display-math-to-inline-math'))
            after = src(page)
            check('display-to-inline-strips-label', '$E = mc^2$' in after and '\\label{eq:item}' not in after)
            check('display-to-inline-eq-single-undo', undo_once(page, before))

            # \[ ... \] -> $...$
            put(page, '\\alpha + \\beta', 2)
            check('cmd-display-to-inline-bracket-runs', run_cmd(page, 'convert-display-math-to-inline-math'))
            check('display-to-inline-bracket-converted', '$\\alpha + \\beta = \\gamma$' in src(page))
            check('display-to-inline-bracket-single-undo', undo_once(page, before))

            # $$ ... $$ -> $...$
            put(page, 'p + q = r', 2)
            check('cmd-display-to-inline-ddollar-runs', run_cmd(page, 'convert-display-math-to-inline-math'))
            check('display-to-inline-ddollar-converted', '$p + q = r$' in src(page))
            check('display-to-inline-ddollar-single-undo', undo_once(page, before))

            # Outside display math -> toast
            put(page, 'Plain prose', 3)
            run_cmd(page, 'convert-display-math-to-inline-math')
            check('display-to-inline-outside-toasts', 'display math' in toast_text(page).lower(), toast_text(page))

            # ---- 3. audit-math-delimiters-and-legacy-dollars ----
            load_doc(page, DOC_MATH_AUDIT_BAD)
            check('cmd-audit-math-runs-bad', run_cmd(page, 'audit-math-delimiters-and-legacy-dollars'))
            check('audit-math-pop-open', pop_open(page, 'pop-mathmode59-audit'))
            mtxt = pop_text(page, 'pop-mathmode59-audit')
            check('audit-math-flags-legacy-empty-unmatched',
                  'Legacy $$...$$' in mtxt
                  and 'Empty math span' in mtxt
                  and 'Unmatched $' in mtxt
                  and 'Unmatched \\(' in mtxt
                  and 'ignored' not in mtxt.lower(), mtxt[:300])
            check('audit-math-has-jump-buttons', jumps(page, 'pop-mathmode59-audit') >= 4)
            close_pop(page)

            load_doc(page, DOC_MATH_AUDIT_CLEAN)
            run_cmd(page, 'audit-math-delimiters-and-legacy-dollars')
            check('audit-math-clean-passes', 'PASS' in pop_text(page, 'pop-mathmode59-audit'))
            close_pop(page)

            # ---- 4. insert-definition-and-example-pair ----
            load_doc(page, DOC_THM)
            before = src(page)
            put(page, 'Intro text here.', len('Intro text here.'))
            check('cmd-insert-def-ex-runs', run_cmd(page, 'insert-definition-and-example-pair'))
            after = src(page)
            check('insert-def-ex-inserts-pair',
                  '\\begin{definition}[Key Concept]\\label{def:concept}' in after
                  and '\\begin{example}\\label{ex:concept}' in after)
            # Run a second time to verify auto-uniquification
            put(page, '\\end{example}', len('\\end{example}'))
            run_cmd(page, 'insert-definition-and-example-pair')
            after2 = src(page)
            check('insert-def-ex-uniquifies-second-pair',
                  '\\label{def:concept2}' in after2 and '\\label{ex:concept2}' in after2)
            # Undo twice back to before
            check('insert-def-ex-undo-second', undo_once(page, after))
            check('insert-def-ex-undo-first', undo_once(page, before))

            # ---- 5. cycle-theorem-environment-kind ----
            load_doc(page, DOC_THM)
            before = src(page)
            put(page, 'Every compact metric', 3)
            check('cmd-cycle-thm-runs', run_cmd(page, 'cycle-theorem-environment-kind'))
            after = src(page)
            check('cycle-thm-to-prop-and-prefix',
                  '\\begin{proposition}\\label{prop:main}' in after
                  and '\\end{proposition}' in after
                  and '\\begin{theorem}' not in after, after[:400])
            check('cycle-thm-single-undo', undo_once(page, before))

            # Wrap remark -> theorem and rem: -> thm:
            put(page, 'A short remark.', 2)
            run_cmd(page, 'cycle-theorem-environment-kind')
            after_w = src(page)
            check('cycle-remark-wraps-to-theorem',
                  '\\begin{theorem}\\label{thm:note}' in after_w and '\\end{theorem}' in after_w)
            check('cycle-remark-single-undo', undo_once(page, before))

            # Outside theorem env -> toast
            put(page, 'Outside any theorem', 3)
            run_cmd(page, 'cycle-theorem-environment-kind')
            check('cycle-thm-outside-toasts', 'theorem-like' in toast_text(page).lower(), toast_text(page))

            # ---- 6. audit-theorem-envs-and-declarations ----
            load_doc(page, DOC_THM_AUDIT_BAD)
            check('cmd-audit-thm-runs-bad', run_cmd(page, 'audit-theorem-envs-and-declarations'))
            check('audit-thm-pop-open', pop_open(page, 'pop-thmkit59-audit'))
            ttxt = pop_text(page, 'pop-thmkit59-audit')
            check('audit-thm-flags-undeclared-unlabeled-amsthm',
                  'Undeclared theorem environment: lemma' in ttxt
                  and 'Missing \\label{...} in \\begin{lemma}' in ttxt
                  and 'without \\usepackage{amsthm}' in ttxt, ttxt[:350])
            check('audit-thm-has-jump-buttons', jumps(page, 'pop-thmkit59-audit') >= 3)
            close_pop(page)

            load_doc(page, DOC_THM_AUDIT_CLEAN)
            run_cmd(page, 'audit-theorem-envs-and-declarations')
            check('audit-thm-clean-passes', 'PASS' in pop_text(page, 'pop-thmkit59-audit'))
            close_pop(page)

            # ---- 7. insert-glossary-entry-definition ----
            load_doc(page, DOC_GLOSS)
            before = src(page)
            select_range(page, 'GDP')
            check('cmd-insert-glossary-acronym-runs', run_cmd(page, 'insert-glossary-entry-definition'))
            after = src(page)
            check('insert-glossary-creates-newacronym-before-begin-doc',
                  '\\newacronym{gdp}{GDP}{Full Name}' in after
                  and after.index('\\newacronym{gdp}') < after.index('\\begin{document}'))
            # Duplicate skip (select GDP in document body, not preamble)
            page.evaluate("""() => {
                const g = window.rikuy;
                const s = g.src('main.tex');
                const i = s.lastIndexOf('GDP');
                g.root.focus({ preventScroll: true });
                g.restoreCaret({ f: 'main.tex', selA: i, selB: i + 3 }, true);
            }""")
            settle(page, 160)
            run_cmd(page, 'insert-glossary-entry-definition')
            check('insert-glossary-skips-duplicate',
                  src(page).count('\\newacronym{gdp}') == 1 and 'already defined' in toast_text(page).lower())
            check('insert-glossary-acronym-single-undo', undo_once(page, before))

            # Regular term -> \newglossaryentry
            select_range(page, 'Moral Hazard')
            check('cmd-insert-glossary-term-runs', run_cmd(page, 'insert-glossary-entry-definition'))
            after_t = src(page)
            check('insert-glossary-creates-newglossaryentry',
                  '\\newglossaryentry{moral-hazard}{name={Moral Hazard}' in after_t)
            check('insert-glossary-term-single-undo', undo_once(page, before))

            # ---- 8. wrap-selection-in-gls-reference ----
            load_doc(page, DOC_GLOSS)
            before = src(page)
            select_range(page, 'Moral Hazard')
            check('cmd-wrap-gls-sel-runs', run_cmd(page, 'wrap-selection-in-gls-reference'))
            check('wrap-gls-replaces-selection', '\\gls{moral-hazard}' in src(page))
            check('wrap-gls-sel-single-undo', undo_once(page, before))

            # Word at caret
            put(page, 'GDP', 1)
            check('cmd-wrap-gls-word-runs', run_cmd(page, 'wrap-selection-in-gls-reference'))
            check('wrap-gls-replaces-word', '\\gls{gdp}' in src(page))
            check('wrap-gls-word-single-undo', undo_once(page, before))

            # Not on word / empty -> toast
            put(page, 'Spaces:   ', 9)
            run_cmd(page, 'wrap-selection-in-gls-reference')
            check('wrap-gls-empty-toasts', 'wrap in \\gls' in toast_text(page).lower(), toast_text(page))

            # ---- 9. audit-glossary-and-index-hygiene ----
            load_doc(page, DOC_GLOSS_AUDIT_BAD)
            check('cmd-audit-gloss-runs-bad', run_cmd(page, 'audit-glossary-and-index-hygiene'))
            check('audit-gloss-pop-open', pop_open(page, 'pop-gloss59-audit'))
            gtxt = pop_text(page, 'pop-gloss59-audit')
            check('audit-gloss-flags-undefined-unused-missing-pkgs',
                  'Undefined glossary key: \\gls{missing-key}' in gtxt
                  and 'Undefined glossary key: \\acrshort{gdp}' in gtxt
                  and 'Unused glossary definition: unused-term' in gtxt
                  and 'without \\usepackage{glossaries}' in gtxt
                  and 'without \\usepackage{makeidx}' in gtxt, gtxt[:400])
            check('audit-gloss-has-jump-buttons', jumps(page, 'pop-gloss59-audit') >= 5)
            close_pop(page)

            load_doc(page, DOC_GLOSS_AUDIT_CLEAN)
            run_cmd(page, 'audit-glossary-and-index-hygiene')
            check('audit-gloss-clean-passes', 'PASS' in pop_text(page, 'pop-gloss59-audit'))
            close_pop(page)

            check('zero-console-and-page-errors', not console_errors and not page_errors, str(console_errors + page_errors))
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSUMMARY: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        for name, _, detail in failed:
            print('FAILED:', name, detail)
        sys.exit(1)


if __name__ == '__main__':
    main()
