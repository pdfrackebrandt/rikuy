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


def selection_text(page):
    return page.evaluate("""() => {
        const g = window.rikuy;
        const c = g.caretNow && g.caretNow();
        if (!c || c.collapsed) return '';
        return g.src(c.f).slice(Math.min(c.a, c.b), Math.max(c.a, c.b));
    }""")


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
    key(page, 'Control+Shift+z', 350)
    if src(page, f) != target:
        key(page, 'Control+y', 350)
    return src(page, f) == target


def pop_text(page, cls):
    return page.evaluate("(c) => { const el = document.querySelector('.' + c); return el ? el.textContent : ''; }", cls)


def pop_open(page, cls):
    return page.evaluate("(c) => !!document.querySelector('.' + c)", cls)


def jumps(page, cls):
    return page.evaluate("(c) => document.querySelectorAll('.' + c + ' button').length", cls)


def close_pop(page):
    key(page, 'Escape', 200)


DOC_STAT = r"""\documentclass{article}
\usepackage{amsmath,amssymb}
\begin{document}
Prose spot here.
Inline math $a + b$ here.
Display:
\[
  x = 1
\]
Select income in prose.
\end{document}
"""

DOC_OP_AUDIT_BAD = r"""\documentclass{article}
\usepackage{amsmath}
\DeclareMathOperator{\Var}{Var}
\begin{document}
% $Var(comment)$
\begin{verbatim}
$Cov(verbatim)$
\end{verbatim}
Bare: $Var(X) + Cov(X, Y)$ and \(Corr(a, b)\).
\[
  plim \hat\beta = \beta, \quad argmin_\theta L(\theta), \quad argmax_x f(x)
\]
\begin{equation}
  diag(A) + supp(f) + OLS + IV + ATE + LATE + ATT
\end{equation}
Fine: $\operatorname{Var}(X) + \mathrm{Cov}(X, Y) + \text{Corr} + \Var(Z) + \sin x$.
Prose Var and OLS outside math are fine.
\end{document}
"""

DOC_OP_AUDIT_CLEAN = r"""\documentclass{article}
\begin{document}
$\operatorname{Var}(X) = \mathbb{E}[X^2] - (\mathbb{E}[X])^2$ and $\mathrm{ATE}$.
\end{document}
"""

DOC_LAYOUT = r"""\documentclass{article}
\begin{document}
Intro paragraph.

Wide content here.

After wide content.

Toggle spot:
\newpage
Other spot:
\clearpage

End paragraph.
\end{document}
"""

DOC_SPACING_BAD = r"""\documentclass{article}
\begin{document}
First paragraph.\\
Second paragraph ends here.\\ \\
Third paragraph.
\vspace{-1em}
More text.\\[2pt]
Last line.

\newpage
Text.
\newpage
Text.
\pagebreak
Text.
\clearpage
\begin{tabular}{ll}
a & b \\
c & d \\
\end{tabular}
\[
  x \\
  y
\]
\end{document}
"""

DOC_SPACING_CLEAN = r"""\documentclass{article}
\usepackage{geometry}
\usepackage{setspace}
\begin{document}
First paragraph.

Second paragraph.
\begin{tabular}{ll}
a & b \\
c & d \\
\end{tabular}
\clearpage
\end{document}
"""

DOC_PATHS = r"""\documentclass{article}
\usepackage{graphicx}
\begin{document}
Body text.
\end{document}
"""

DOC_PATHS_EXISTING = r"""\documentclass{article}
\usepackage{graphicx}
\graphicspath{{img/}}
\begin{document}
Body text.
\end{document}
"""

DOC_NO_BEGIN = r"""Just a fragment with no document environment.
Caret here.
"""

DOC_BIB_NATBIB = r"""\documentclass{article}
\usepackage{natbib}
\begin{document}
Body text cites \citep{key}.
\end{document}
"""

DOC_BIB_BIBLATEX = r"""\documentclass{article}
\usepackage{biblatex}
\addbibresource{refs.bib}
\begin{document}
Body text cites \autocite{key}.
\end{document}
"""

DOC_BIB_AUDIT_BAD = r"""\documentclass{article}
\usepackage{natbib}
\usepackage{biblatex}
\graphicspath{{figures/}}
\graphicspath{{img/}}
\begin{document}
Prior work \citep{smith2020} and \citet{jones2019} and \cite{doe}.
\bibliography{refs.bib}
\end{document}
"""

DOC_BIB_AUDIT_MISSING = r"""\documentclass{article}
\begin{document}
Prior work \citep{smith2020}.
\end{document}
"""

DOC_BIB_AUDIT_CLEAN = r"""\documentclass{article}
\usepackage{natbib}
\graphicspath{{figures/}{tables/}}
\begin{document}
Prior work \citep{smith2020}.
\bibliographystyle{aer}
\bibliography{references}
\end{document}
"""

COMMANDS = [
    ('insert-expectation-or-variance-operator', 'Insert Expectation or Variance Operator'),
    ('insert-hypothesis-test-pair', 'Insert Hypothesis Test Pair'),
    ('audit-math-operators-and-roman-text', 'Audit Math Operators & Roman Text'),
    ('insert-landscape-wide-float-block', 'Insert Landscape Wide Float Block'),
    ('insert-clearpage-or-newpage-divider', 'Insert \\clearpage or Toggle \\newpage Divider'),
    ('audit-manual-spacing-and-pagebreaks', 'Audit Manual Spacing & Page Breaks'),
    ('insert-graphicspath-preamble-directive', 'Insert \\graphicspath Preamble Directive'),
    ('insert-biblatex-or-natbib-print-block', 'Insert BibLaTeX or natbib Print Block'),
    ('audit-bibliography-setup-and-paths', 'Audit Bibliography Setup & Paths'),
]


def main():
    with sync_playwright() as p:
        browser, page, _errs = open_page(p)
        console_errors = []
        page_errors = []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        try:
            load_doc(page, DOC_STAT)

            # 0. All 9 commands registered, Tell Me (Alt+Q) discovery, zero new global shortcuts
            ids = page.evaluate("(ids) => ids.filter(id => window.rikuy.commands ? !!window.rikuy.commands.get?.(id) || !!window.rikuy.commands[id] : true)", [c for c, _ in COMMANDS])
            check('all-9-wave62-command-ids-runnable', all(page.evaluate("(id) => { try { return typeof window.rikuy.runCommand === 'function'; } catch (e) { return false; } }", c) for c, _ in COMMANDS), str(ids))
            found_all, zero_keys, tm_details = True, True, []
            for _cid, name in COMMANDS:
                key(page, 'Alt+q', 180)
                page.keyboard.type(name)
                settle(page, 220)
                hit = page.evaluate("""(expected) => {
                    const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                    const row = rows.find(r => r.textContent.includes(expected));
                    if (!row) return { found: false, keyBadge: '' };
                    const k = row.querySelector('.tm-key, kbd, .key');
                    return { found: true, keyBadge: k ? k.textContent.trim() : '' };
                }""", name)
                found_all = found_all and hit['found']
                zero_keys = zero_keys and not hit['keyBadge']
                tm_details.append((name, hit))
                key(page, 'Escape', 120)
            check('tell-me-alt-q-discovers-all-9-wave62-commands', found_all, str(tm_details))
            check('zero-new-global-keyboard-shortcuts-on-all-9', zero_keys, str(tm_details))

            # ---- 1. insert-expectation-or-variance-operator ----
            load_doc(page, DOC_STAT)
            before = src(page)
            put(page, 'Prose spot here.', len('Prose spot here.'))
            check('cmd-expectation-runs-prose', run_cmd(page, 'insert-expectation-or-variance-operator'))
            after = src(page)
            check('expectation-prose-wrapped-in-dollars', 'Prose spot here.$\\mathbb{E}\\left[ Y \\mid X \\right]$' in after, after)
            check('expectation-prose-single-undo', undo_once(page, before))

            put(page, 'a + b', 5)
            run_cmd(page, 'insert-expectation-or-variance-operator')
            after = src(page)
            check('expectation-inside-math-not-wrapped', '$a + b\\mathbb{E}\\left[ Y \\mid X \\right]$' in after, after)
            check('expectation-inside-math-single-undo', undo_once(page, before))

            select_range(page, 'income')
            run_cmd(page, 'insert-expectation-or-variance-operator')
            after = src(page)
            check('expectation-selection-becomes-target', 'Select $\\mathbb{E}\\left[ income \\mid X \\right]$ in prose.' in after, after)
            done = after
            check('expectation-selection-single-undo', undo_once(page, before))
            check('expectation-selection-redo', redo_once(page, done))
            undo_once(page, before)

            # (the typeset page cannot hold a selection inside math, so select it in the source pane)
            page.evaluate("() => window.rikuy.toggleSource()")
            settle(page, 400)
            page.evaluate("""() => { const g = window.rikuy; const d = g.cm.getDoc(); const i = d.getValue().indexOf('a + b'); d.setSelection(d.posFromIndex(i), d.posFromIndex(i + 5)); g.cm.focus(); }""")
            settle(page, 200)
            run_cmd(page, 'insert-expectation-or-variance-operator')
            after = src(page)
            check('expectation-selection-inside-math', '$\\mathbb{E}\\left[ a + b \\mid X \\right]$' in after, after)
            page.evaluate("() => window.rikuy.cm.focus()")
            check('expectation-selection-inside-math-single-undo', undo_once(page, before))
            page.evaluate("() => window.rikuy.toggleSource()")
            settle(page, 400)

            # ---- 2. insert-hypothesis-test-pair ----
            put(page, 'Prose spot here.', len('Prose spot here.'))
            run_cmd(page, 'insert-hypothesis-test-pair')
            after = src(page)
            check('hypothesis-prose-align-star',
                  '\\begin{align*}\n  H_0 &: \\beta = 0 \\\\\n  H_1 &: \\beta \\neq 0\n\\end{align*}' in after, after)
            done = after
            check('hypothesis-prose-single-undo', undo_once(page, before))
            check('hypothesis-prose-redo', redo_once(page, done))
            undo_once(page, before)

            put(page, 'x = 1', 5)
            run_cmd(page, 'insert-hypothesis-test-pair')
            after = src(page)
            check('hypothesis-inside-display-math-inline', 'x = 1H_0: \\beta = 0 \\quad \\text{vs.} \\quad H_1: \\beta \\neq 0' in after and after.count('\\begin{align*}') == 0, after)
            check('hypothesis-inside-math-single-undo', undo_once(page, before))

            # ---- 3. audit-math-operators-and-roman-text ----
            load_doc(page, DOC_OP_AUDIT_BAD)
            snap = src(page)
            check('cmd-audit-operators-runs', run_cmd(page, 'audit-math-operators-and-roman-text'))
            check('audit-operators-pop-open', pop_open(page, 'pop-statnot62-audit'))
            t = pop_text(page, 'pop-statnot62-audit')
            words = ['Var', 'Cov', 'Corr', 'plim', 'argmin', 'argmax', 'diag', 'supp', 'OLS', 'IV', 'ATE', 'LATE', 'ATT']
            check('audit-operators-flags-all-bare-words', all(('Bare operator "' + w + '"') in t for w in words), t[:600])
            check('audit-operators-ignores-comments-verbatim-roman', 'comment' not in t and 'verbatim' not in t and t.count('Bare operator "Var"') == 1 and t.count('Bare operator "Cov"') == 1, t[:600])
            check('audit-operators-has-jump-buttons', jumps(page, 'pop-statnot62-audit') >= 13)
            check('audit-operators-read-only', src(page) == snap)
            close_pop(page)

            load_doc(page, DOC_OP_AUDIT_CLEAN)
            run_cmd(page, 'audit-math-operators-and-roman-text')
            check('audit-operators-clean-passes', 'PASS' in pop_text(page, 'pop-statnot62-audit'), pop_text(page, 'pop-statnot62-audit'))
            close_pop(page)

            # ---- 4. insert-landscape-wide-float-block ----
            load_doc(page, DOC_LAYOUT)
            before = src(page)
            put(page, 'After wide content.', 0)
            run_cmd(page, 'insert-landscape-wide-float-block')
            after = src(page)
            check('landscape-inserts-scaffold', '\\begin{landscape}\n% wide table or figure here\n\\end{landscape}' in after, after)
            check('landscape-scaffold-single-undo', undo_once(page, before))

            select_range(page, 'Wide content here.')
            run_cmd(page, 'insert-landscape-wide-float-block')
            after = src(page)
            check('landscape-wraps-selection', '\\begin{landscape}\nWide content here.\n\\end{landscape}' in after, after)
            done = after
            check('landscape-wrap-single-undo', undo_once(page, before))
            check('landscape-wrap-redo', redo_once(page, done))
            undo_once(page, before)

            # ---- 5. insert-clearpage-or-newpage-divider ----
            put(page, 'Toggle spot:\n\\newpage', len('Toggle spot:\n\\new'))
            run_cmd(page, 'insert-clearpage-or-newpage-divider')
            after = src(page)
            check('divider-toggles-newpage-to-clearpage', 'Toggle spot:\n\\clearpage\n' in after, after)
            check('divider-toggle-single-undo', undo_once(page, before))

            put(page, 'Other spot:\n\\clearpage', len('Other spot:\n') + 3)
            run_cmd(page, 'insert-clearpage-or-newpage-divider')
            after = src(page)
            check('divider-toggles-clearpage-to-newpage', 'Other spot:\n\\newpage\n' in after, after)
            check('divider-toggle-back-single-undo', undo_once(page, before))

            put(page, 'End paragraph.', len('End paragraph.'))
            run_cmd(page, 'insert-clearpage-or-newpage-divider')
            after = src(page)
            check('divider-inserts-clearpage', 'End paragraph.\n\\clearpage' in after, after)
            done = after
            check('divider-insert-single-undo', undo_once(page, before))
            check('divider-insert-redo', redo_once(page, done))
            undo_once(page, before)

            # ---- 6. audit-manual-spacing-and-pagebreaks ----
            load_doc(page, DOC_SPACING_BAD)
            snap = src(page)
            check('cmd-audit-spacing-runs', run_cmd(page, 'audit-manual-spacing-and-pagebreaks'))
            check('audit-spacing-pop-open', pop_open(page, 'pop-layout62-audit'))
            t = pop_text(page, 'pop-layout62-audit')
            check('audit-spacing-flags-negative-vspace', 'Negative vertical space' in t, t[:600])
            check('audit-spacing-flags-consecutive-breaks', 'Consecutive' in t, t[:600])
            check('audit-spacing-flags-prose-breaks', 'paragraph break in prose' in t, t[:600])
            check('audit-spacing-flags-excessive-pagebreaks', t.count('Manual page break') == 4, t[:800])
            check('audit-spacing-reports-missing-geometry-setspace', 'Neither geometry nor setspace' in t, t[:800])
            check('audit-spacing-ignores-tabular-and-math-breaks', jumps(page, 'pop-layout62-audit') == 1 + 1 + 2 + 4 + 1 + 1, jumps(page, 'pop-layout62-audit'))
            check('audit-spacing-read-only', src(page) == snap)
            close_pop(page)

            load_doc(page, DOC_SPACING_CLEAN)
            run_cmd(page, 'audit-manual-spacing-and-pagebreaks')
            check('audit-spacing-clean-passes', 'PASS' in pop_text(page, 'pop-layout62-audit'), pop_text(page, 'pop-layout62-audit'))
            close_pop(page)

            # ---- 7. insert-graphicspath-preamble-directive ----
            load_doc(page, DOC_PATHS)
            before = src(page)
            put(page, 'Body text.', 2)
            run_cmd(page, 'insert-graphicspath-preamble-directive')
            after = src(page)
            check('graphicspath-inserted-before-begin-document', '\\graphicspath{{figures/}{tables/}}\n\\begin{document}' in after, after)
            done = after
            check('graphicspath-single-undo', undo_once(page, before))
            check('graphicspath-redo', redo_once(page, done))

            run_cmd(page, 'insert-graphicspath-preamble-directive')
            check('graphicspath-existing-skipped', src(page) == done and 'already set' in toast_text(page), toast_text(page))

            load_doc(page, DOC_PATHS_EXISTING)
            before = src(page)
            run_cmd(page, 'insert-graphicspath-preamble-directive')
            check('graphicspath-preexisting-skipped', src(page) == before and 'already set' in toast_text(page), toast_text(page))

            load_doc(page, DOC_NO_BEGIN)
            before = src(page)
            put(page, 'Caret here.', len('Caret here.'))
            run_cmd(page, 'insert-graphicspath-preamble-directive')
            after = src(page)
            check('graphicspath-no-begin-document-at-caret', 'Caret here.\n\\graphicspath{{figures/}{tables/}}' in after, after)
            check('graphicspath-no-begin-single-undo', undo_once(page, before))

            # ---- 8. insert-biblatex-or-natbib-print-block ----
            load_doc(page, DOC_BIB_NATBIB)
            before = src(page)
            put(page, '\\end{document}', 0)
            run_cmd(page, 'insert-biblatex-or-natbib-print-block')
            after = src(page)
            check('bibprint-natbib-inserts-bibliographystyle-bibliography', '\\bibliographystyle{aer}\n\\bibliography{references}\n\\end{document}' in after, after)
            done = after
            check('bibprint-natbib-single-undo', undo_once(page, before))
            check('bibprint-natbib-redo', redo_once(page, done))

            load_doc(page, DOC_BIB_BIBLATEX)
            before = src(page)
            put(page, '\\end{document}', 0)
            run_cmd(page, 'insert-biblatex-or-natbib-print-block')
            after = src(page)
            check('bibprint-biblatex-inserts-printbibliography', '\\printbibliography\n\\end{document}' in after and '\\bibliographystyle' not in after, after)
            check('bibprint-biblatex-single-undo', undo_once(page, before))

            # ---- 9. audit-bibliography-setup-and-paths ----
            load_doc(page, DOC_BIB_AUDIT_BAD)
            snap = src(page)
            check('cmd-audit-bibsetup-runs', run_cmd(page, 'audit-bibliography-setup-and-paths'))
            check('audit-bibsetup-pop-open', pop_open(page, 'pop-buildhyg62-audit'))
            t = pop_text(page, 'pop-buildhyg62-audit')
            check('audit-bibsetup-flags-conflict', 'natbib and biblatex both loaded' in t, t[:600])
            check('audit-bibsetup-flags-bib-extension', '.bib extension inside \\bibliography{refs.bib}' in t, t[:600])
            check('audit-bibsetup-flags-duplicate-graphicspath', 'Duplicate \\graphicspath' in t, t[:600])
            check('audit-bibsetup-no-missing-print-when-present', 'no \\bibliography' not in t, t[:600])
            check('audit-bibsetup-has-jump-buttons', jumps(page, 'pop-buildhyg62-audit') == 4, jumps(page, 'pop-buildhyg62-audit'))
            check('audit-bibsetup-read-only', src(page) == snap)
            close_pop(page)

            load_doc(page, DOC_BIB_AUDIT_MISSING)
            run_cmd(page, 'audit-bibliography-setup-and-paths')
            check('audit-bibsetup-flags-citations-without-print', 'citation but no \\bibliography' in pop_text(page, 'pop-buildhyg62-audit'), pop_text(page, 'pop-buildhyg62-audit'))
            close_pop(page)

            load_doc(page, DOC_BIB_AUDIT_CLEAN)
            run_cmd(page, 'audit-bibliography-setup-and-paths')
            check('audit-bibsetup-clean-passes', 'PASS' in pop_text(page, 'pop-buildhyg62-audit'), pop_text(page, 'pop-buildhyg62-audit'))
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
