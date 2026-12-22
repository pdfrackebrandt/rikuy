#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 63:
  1. Econometrics tables, booktabs & panel-divider ergonomics (src/ui/econpan63.js):
     - Insert Booktabs Panel Header Row
     - Insert Table Notes Minipage Footer
     - Audit Booktabs & Table Notes (read-only modal)
  2. Math delimiters, \left/\right sizing & bracket balance ergonomics (src/ui/delims63.js):
     - Upgrade Parens to \left \right Sizing
     - Cycle Big Delimiter Size at Caret
     - Audit Unmatched Math Delimiters (read-only modal)
  3. Custom macros, \newcommand hygiene & preamble operator ergonomics (src/ui/macros63.js):
     - Extract Selection to \newcommand Macro
     - Insert \DeclareMathOperator in Preamble
     - Audit Custom Macros & Unused Definitions (read-only modal)
  Plus Tell Me (Alt+Q) discoverability, zero new keyboard shortcuts, single Undo/Redo,
  source-mode edits, and zero console/page errors.
"""
import os
import re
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


def selection_text(page):
    return page.evaluate("""() => {
        const g = window.rikuy;
        const c = g.caretNow && g.caretNow();
        if (!c || c.collapsed) return '';
        return g.src(c.f).slice(Math.min(c.a, c.b), Math.max(c.a, c.b));
    }""")


def in_source(page):
    return page.evaluate("!!(document.activeElement && document.activeElement.closest('#srcpane'))")


def enter_source(page, needle, offset=0):
    put(page, needle, offset)
    if not in_source(page):
        key(page, 'Control+Alt+\\', 600)
    page.evaluate("""([needle, offset]) => {
        const g = window.rikuy;
        const s = g.cm.getDoc().getValue();
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('source needle not found: ' + needle);
        g.cm.focus();
        g.cm.getDoc().setCursor(g.cm.getDoc().posFromIndex(i + offset));
    }""", [needle, offset])
    settle(page, 200)
    return in_source(page)


def leave_source(page):
    if in_source(page):
        key(page, 'Control+Alt+\\', 600)


def pop_info(page, cls):
    return page.evaluate("""(cls) => {
        const p = document.querySelector('.' + cls);
        if (!p) return null;
        return {
            summary: p.querySelector('.chk-summary')?.textContent || '',
            rows: [...p.querySelectorAll('.chk-row')].map(r => r.textContent.trim()),
            jumps: p.querySelectorAll('.chk-jump').length,
        };
    }""", cls)


def select_source(page, needle):
    enter_source(page, needle, 0)
    page.evaluate("""(needle) => {
        const g = window.rikuy;
        const d = g.cm.getDoc();
        const i = d.getValue().indexOf(needle);
        g.cm.focus();
        d.setSelection(d.posFromIndex(i), d.posFromIndex(i + needle.length));
    }""", needle)
    settle(page, 180)


WAVE63 = [
    ('insert-booktabs-panel-header-row', 'Insert Booktabs Panel Header Row'),
    ('insert-table-notes-minipage-footer', 'Insert Table Notes Minipage Footer'),
    ('audit-booktabs-and-table-notes', 'Audit Booktabs & Table Notes'),
    ('upgrade-parens-to-left-right-sizing', 'Upgrade Parens to \\left \\right Sizing'),
    ('cycle-big-delimiter-size-at-caret', 'Cycle Big Delimiter Size at Caret'),
    ('audit-unmatched-math-delimiters', 'Audit Unmatched Math Delimiters'),
    ('extract-selection-to-newcommand-macro', 'Extract Selection to \\newcommand Macro'),
    ('insert-declare-math-operator-preamble', 'Insert \\DeclareMathOperator in Preamble'),
    ('audit-custom-macros-and-unused-defs', 'Audit Custom Macros & Unused Definitions'),
]


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new shortcuts ----
        for cid, q in WAVE63:
            key(page, 'Alt+q', 220)
            page.keyboard.type(q, delay=6)
            settle(page, 200)
            hit = page.evaluate("""(q) => {
                const items = [...document.querySelectorAll('#tm-list .tm-item, .tm-item, [role="option"]')];
                const m = items.find(el => el.textContent && el.textContent.includes(q));
                if (!m) return null;
                const k = m.querySelector('.tm-k, .tm-key, kbd');
                return { text: m.textContent.trim(), keyBadge: k ? k.textContent.trim() : '' };
            }""", q)
            check('tellme:discover:' + cid, hit is not None and not hit.get('keyBadge'), str(hit))
            key(page, 'Escape', 140)

        here = os.path.dirname(os.path.abspath(__file__))
        cmd_src = open(os.path.join(here, '..', 'src', 'cmd', 'powerux63.js')).read()
        ids_in_src = re.findall(r"id: '([^']+)'", cmd_src)
        check('tellme:all-registered-once', sorted(ids_in_src) == sorted(c for c, _ in WAVE63), str(ids_in_src))
        check('tellme:zero-new-shortcuts', 'keys:' not in cmd_src and 'keysMac' not in cmd_src and 'keysQuiet' not in cmd_src)
        index_src = open(os.path.join(here, '..', 'src', 'cmd', 'index.js')).read()
        check('registry:imported-from-index', "powerux63.js" in index_src)
        names = re.findall(r"name: '([^']+)'", cmd_src)
        syn = re.findall(r"'([^']*)'", ' '.join(re.findall(r"synonyms: \[([^\]]*)\]", cmd_src)))
        check('tellme:no-bul-subsequence-in-table-names', not any(re.search(r'b.*u.*l', n.lower()) and 'tabl' in n.lower() for n in names + syn), str(names))

        # Tell Me runs the command end to end (Enter on the highlighted match)
        doc = "\\documentclass{article}\n\\begin{document}\nTell me anchor.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'anchor.', 0)
        key(page, 'Alt+q', 220)
        page.keyboard.type('Insert Booktabs Panel Header Row', delay=6)
        settle(page, 200)
        key(page, 'Enter', 400)
        check('tellme:enter-runs-command', '\\multicolumn{3}{l}{\\textit{Panel A: Panel title}}' in src(page), src(page))

        # ---- 1a. Insert Booktabs Panel Header Row ----
        doc = ("\\documentclass{article}\n\\usepackage{booktabs}\n\\begin{document}\n\\begin{table}\n\\centering\n"
               "\\begin{tabular}{lcc}\n\\toprule\nGDP & 1 & 2 \\\\\n\\midrule\n\\multicolumn{3}{l}{\\textit{Panel A: Levels}} \\\\\nCPI & 3 & 4 \\\\\n\\bottomrule\n\\end{tabular}\n\\end{table}\n\nOutside spot.\n\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        put(page, 'CPI & 3', 0)
        run_cmd(page, 'insert-booktabs-panel-header-row')
        after = src(page)
        check('panel:next-letter-B-and-3-columns', 'CPI & 3' in after and '\\midrule\n\\multicolumn{3}{l}{\\textit{Panel B: Panel title}} \\\\\nCPI & 3 & 4' in after, after)
        check('panel:selects-placeholder', selection_text(page) == 'Panel title', selection_text(page))
        check('panel:undo-single', undo_once(page, before))
        check('panel:redo-single', redo_once(page, after))

        # four-column spec with @{}, p{} and *{}
        doc = "\\documentclass{article}\n\\begin{document}\n\\begin{tabular}{@{}l p{2cm} *{2}{c}@{}}\n\\toprule\nrow & a & b & c \\\\\n\\bottomrule\n\\end{tabular}\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'row & a', 0)
        run_cmd(page, 'insert-booktabs-panel-header-row')
        check('panel:counts-complex-spec', '\\multicolumn{4}{l}{\\textit{Panel A: Panel title}}' in src(page), src(page))

        # caret at end of a content line inserts below it
        doc = "\\documentclass{article}\n\\begin{document}\n\\begin{tabular}{lc}\n\\toprule\nalpha & 1 \\\\\nbeta & 2 \\\\\n\\bottomrule\n\\end{tabular}\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'alpha & 1 \\\\', len('alpha & 1 \\\\'))
        run_cmd(page, 'insert-booktabs-panel-header-row')
        check('panel:end-of-line-inserts-below', 'alpha & 1 \\\\\n\\midrule\n\\multicolumn{2}{l}{\\textit{Panel A: Panel title}} \\\\\nbeta' in src(page), src(page))

        # outside tabular: 3-column default
        load_doc(page, doc.replace('\\end{document}', 'Outside spot.\n\\end{document}'))
        put(page, 'Outside spot.', 0)
        run_cmd(page, 'insert-booktabs-panel-header-row')
        check('panel:outside-default-3', 'Outside spot.' in src(page) and '\\multicolumn{3}{l}{\\textit{Panel A: Panel title}}' in src(page), src(page))

        # ---- 1b. Insert Table Notes Minipage Footer ----
        doc = ("\\documentclass{article}\n\\usepackage{booktabs}\n\\begin{document}\n\\begin{table}[htbp]\n\\centering\n\\caption{Results}\n"
               "\\begin{tabular}{lcc}\n\\toprule\nx & 1 & 2 \\\\\n\\bottomrule\n\\end{tabular}\n\\end{table}\n\n"
               "\\begin{table}\n\\begin{threeparttable}\n\\begin{tabular}{lc}\n\\toprule\ny & 3 \\\\\n\\bottomrule\n\\end{tabular}\n\\end{threeparttable}\n\\end{table}\n\nLoose spot.\n\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        put(page, 'x & 1', 2)
        run_cmd(page, 'insert-table-notes-minipage-footer')
        after = src(page)
        check('notes:minipage-after-end-tabular', '\\end{tabular}\n\\begin{minipage}{\\linewidth}\n  \\footnotesize \\textit{Notes:} Standard errors in parentheses. $^{***} p<0.01$, $^{**} p<0.05$, $^{*} p<0.10$.\n\\end{minipage}\n\\end{table}' in after, after)
        check('notes:undo-single', undo_once(page, before))
        check('notes:redo-single', redo_once(page, after))

        put(page, 'y & 3', 1)
        run_cmd(page, 'insert-table-notes-minipage-footer')
        after2 = src(page)
        check('notes:threeparttable-tablenotes', '\\end{tabular}\n\\begin{tablenotes}\n  \\footnotesize \\item \\textit{Notes:} Standard errors in parentheses.' in after2 and after2.index('\\begin{tablenotes}') < after2.index('\\end{threeparttable}'), after2)

        put(page, 'Loose spot.', 0)
        run_cmd(page, 'insert-table-notes-minipage-footer')
        after3 = src(page)
        check('notes:outside-table-at-caret', '\\begin{minipage}{\\linewidth}\n  \\footnotesize \\textit{Notes:}' in after3.split('Loose spot.')[0].split('\\end{threeparttable}')[-1], after3)

        # ---- 1c. Audit Booktabs & Table Notes ----
        doc = ("\\documentclass{article}\n\\begin{document}\n\\begin{table}\n\\begin{tabular}{|l|c|}\n\\hline\na & 1 \\\\\n\\hline\n\\end{tabular}\n\\end{table}\n\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        put(page, 'a & 1', 0)
        run_cmd(page, 'audit-booktabs-and-table-notes')
        info = pop_info(page, 'pop-econpan63')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-tables:opens-modal', info is not None and info['jumps'] >= 5, str(info))
        check('audit-tables:hline', joined.count('\\hline in tabular') == 2, joined)
        check('audit-tables:vbar', 'Vertical bar in tabular column spec' in joined, joined)
        check('audit-tables:no-booktabs', 'Missing \\usepackage{booktabs}' in joined, joined)
        check('audit-tables:no-notes', 'Table without notes' in joined, joined)
        check('audit-tables:read-only', src(page) == before)
        key(page, 'Escape', 150)

        doc = ("\\documentclass{article}\n\\usepackage{booktabs}\n\\begin{document}\n\\begin{table}\n\\begin{tabular}{lc}\n\\toprule\na & 1 \\\\\n\\bottomrule\n\\end{tabular}\n"
               "\\begin{minipage}{\\linewidth}\\footnotesize \\textit{Notes:} Standard errors in parentheses. $^{***} p<0.01$.\\end{minipage}\n\\end{table}\n\\end{document}\n")
        load_doc(page, doc)
        put(page, 'a & 1', 0)
        run_cmd(page, 'audit-booktabs-and-table-notes')
        check('audit-tables:clean-toast', 'look clean' in toast_text(page), toast_text(page))

        # ---- 2a. Upgrade Parens to \left \right Sizing ----
        doc = "\\documentclass{article}\n\\begin{document}\nWe have $(a + b)$ and $\\left[ c \\right]$ here.\n\nPlain text (not math).\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        put(page, 'a + b', 2)
        run_cmd(page, 'upgrade-parens-to-left-right-sizing')
        after = src(page)
        check('leftright:adds-sizing', '$\\left(a + b\\right)$' in after, after)
        check('leftright:undo-single', undo_once(page, before))
        check('leftright:redo-single', redo_once(page, after))
        put(page, ' c ', 1)
        run_cmd(page, 'upgrade-parens-to-left-right-sizing')
        after2 = src(page)
        check('leftright:removes-sizing', '$[ c ]$' in after2, after2)
        check('leftright:toggle-undo-single', undo_once(page, after))

        # selected pair
        select_source(page, '\\left(a + b\\right)')
        run_cmd(page, 'upgrade-parens-to-left-right-sizing')
        check('leftright:selected-pair-toggles-off', '$(a + b)$' in src(page), src(page))
        leave_source(page)

        before = src(page)
        put(page, 'not math', 2)
        run_cmd(page, 'upgrade-parens-to-left-right-sizing')
        check('leftright:outside-math-noop', src(page) == before and 'math mode' in toast_text(page), toast_text(page))

        # source mode
        doc = "\\documentclass{article}\n\\begin{document}\nInline $\\{ x \\}$ braces.\n\\end{document}\n"
        load_doc(page, doc)
        ok = enter_source(page, ' x ', 1)
        before = src(page)
        run_cmd(page, 'upgrade-parens-to-left-right-sizing')
        after = src(page)
        check('leftright:source-mode-braces', ok and '$\\left\\{ x \\right\\}$' in after, after)
        leave_source(page)

        # ---- 2b. Cycle Big Delimiter Size at Caret ----
        doc = "\\documentclass{article}\n\\begin{document}\nCycle $(a+b)$ end.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'a+b', 1)
        expect = ['\\bigl(a+b\\bigr)', '\\Bigl(a+b\\Bigr)', '\\biggl(a+b\\biggr)', '\\Biggl(a+b\\Biggr)', '(a+b)']
        states = [src(page)]
        good = True
        for i, e in enumerate(expect):
            run_cmd(page, 'cycle-big-delimiter-size-at-caret')
            s = src(page)
            states.append(s)
            if ('$' + e + '$') not in s:
                good = False
                check('bigcycle:step-%d' % (i + 1), False, s)
            else:
                check('bigcycle:step-%d' % (i + 1), True)
        check('bigcycle:full-cycle-returns', good and states[-1] == states[0], states[-1])
        check('bigcycle:undo-single', undo_once(page, states[-2]))

        # \left-sized pair cycles to plain
        doc = "\\documentclass{article}\n\\begin{document}\nCycle $\\left[a+b\\right]$ end.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'a+b', 1)
        run_cmd(page, 'cycle-big-delimiter-size-at-caret')
        check('bigcycle:left-right-to-plain', '$[a+b]$' in src(page), src(page))

        # ---- 2c. Audit Unmatched Math Delimiters ----
        doc = ("\\documentclass{article}\n\\begin{document}\nBad $\\left( q $ here.\n\nSize $\\bigl( r \\Bigr)$ and shape $\\bigl( s \\bigr]$.\n\n"
               "\\begin{align}\n\\left( a &= b \\\\\n &= c \\right)\n\\end{align}\n\nBrace $\\frac{a}{b$ end.\n\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        put(page, 'here.', 0)
        run_cmd(page, 'audit-unmatched-math-delimiters')
        info = pop_info(page, 'pop-delims63')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-delims:opens-modal', info is not None and info['jumps'] >= 4, str(info))
        check('audit-delims:left-without-right', '\\left without \\right' in joined, joined)
        check('audit-delims:size-mismatch', 'Mismatched delimiter sizes' in joined, joined)
        check('audit-delims:shape-mismatch', 'Mismatched delimiters' in joined, joined)
        check('audit-delims:left-right-across-break', 'spans a \\\\ line break' in joined, joined)
        check('audit-delims:unclosed-brace', 'Unclosed { in math' in joined, joined)
        check('audit-delims:read-only', src(page) == before)
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\n\\begin{document}\nGood $\\left( \\frac{a}{b} \\right)$ and $\\bigl[ x \\bigr]$.\n\\begin{align}\na &= \\left( b \\right) \\\\\nc &= d\n\\end{align}\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'Good', 0)
        run_cmd(page, 'audit-unmatched-math-delimiters')
        check('audit-delims:clean-toast', 'balanced' in toast_text(page), toast_text(page))

        # ---- 3a. Extract Selection to \newcommand Macro ----
        doc = "\\documentclass{article}\n\\newcommand{\\customMacro}{x}\n\\begin{document}\nLet $\\alpha + \\beta$ be the sum of $\\alpha + \\beta$.\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        select_source(page, '\\alpha + \\beta')
        run_cmd(page, 'extract-selection-to-newcommand-macro')
        after = src(page)
        check('extract:defines-suffixed-macro-before-begin-document', '\\newcommand{\\customMacroII}{\\alpha + \\beta}\n\\begin{document}' in after, after)
        check('extract:replaces-selection', 'Let $\\customMacroII$ be the sum' in after, after)
        check('extract:undo-single', undo_once(page, before))
        check('extract:redo-single', redo_once(page, after))
        leave_source(page)

        doc = "\\documentclass{article}\n\\begin{document}\nPlain words here.\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        select_range(page, 'Plain words')
        run_cmd(page, 'extract-selection-to-newcommand-macro')
        check('extract:fresh-name', '\\newcommand{\\customMacro}{Plain words}\n\\begin{document}' in src(page) and 'Plain words here' not in src(page) and '\\customMacro here.' in src(page), src(page))
        put(page, 'here', 0)
        before = src(page)
        run_cmd(page, 'extract-selection-to-newcommand-macro')
        check('extract:no-selection-noop', src(page) == before and 'Select' in toast_text(page), toast_text(page))

        # ---- 3b. Insert \DeclareMathOperator in Preamble ----
        doc = "\\documentclass{article}\n\\begin{document}\nThe $Var(x)$ term and Var outside.\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        select_source(page, 'Var(x)')
        page.evaluate("""() => { const g = window.rikuy; const d = g.cm.getDoc(); const i = d.getValue().indexOf('Var(x)'); d.setSelection(d.posFromIndex(i), d.posFromIndex(i + 3)); }""")
        settle(page, 150)
        run_cmd(page, 'insert-declare-math-operator-preamble')
        after = src(page)
        check('operator:declares-Var', '\\DeclareMathOperator{\\Var}{Var}\n\\begin{document}' in after, after)
        check('operator:replaces-in-math', 'The $\\Var(x)$ term and Var outside.' in after, after)
        check('operator:undo-single', undo_once(page, before))
        check('operator:redo-single', redo_once(page, after))
        leave_source(page)

        select_range(page, 'Var outside')
        page.evaluate("""() => { const g = window.rikuy; const i = g.src('main.tex').indexOf('Var outside'); g.restoreCaret({ f: 'main.tex', selA: i, selB: i + 3 }, true); }""")
        settle(page, 150)
        run_cmd(page, 'insert-declare-math-operator-preamble')
        after2 = src(page)
        check('operator:outside-math-keeps-word', 'and Var outside.' in after2, after2)
        check('operator:already-defined-noop-or-nodecl', after2.count('\\DeclareMathOperator{\\Var}') == 1, after2)

        load_doc(page, doc)
        put(page, 'term', 0)
        run_cmd(page, 'insert-declare-math-operator-preamble')
        check('operator:default-op', '\\DeclareMathOperator{\\op}{op}\n\\begin{document}' in src(page), src(page))

        # ---- 3c. Audit Custom Macros & Unused Definitions ----
        doc = ("\\documentclass{article}\n\\newcommand{\\used}{u}\n\\def\\raw{r}\n\\newcommand{\\dup}{1}\n\\newcommand{\\dup}{2}\n\\newcommand{\\never}{n}\n"
               "\\begin{document}\nBody \\used \\raw \\dup.\n\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        put(page, 'Body', 0)
        run_cmd(page, 'audit-custom-macros-and-unused-defs')
        info = pop_info(page, 'pop-macros63')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-macros:opens-modal', info is not None and info['jumps'] >= 3, str(info))
        check('audit-macros:raw-def', 'Raw \\def definition: \\raw' in joined, joined)
        check('audit-macros:duplicate', 'Duplicate macro definition: \\dup' in joined, joined)
        check('audit-macros:unused', 'Unused macro: \\never' in joined, joined)
        check('audit-macros:used-not-flagged', 'Unused macro: \\used' not in joined and 'Unused macro: \\raw' not in joined, joined)
        check('audit-macros:read-only', src(page) == before)
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\n\\newcommand{\\used}{u}\n\\DeclareMathOperator{\\Var}{Var}\n\\begin{document}\nBody \\used $\\Var(x)$.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'Body', 0)
        run_cmd(page, 'audit-custom-macros-and-unused-defs')
        check('audit-macros:clean-toast', 'look clean' in toast_text(page), toast_text(page))

        check('zero-console-errors', len(console_errors) == 0, str(console_errors))
        check('zero-page-errors', len(page_errors) == 0, str(page_errors))

        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    failed = len(results) - passed
    print(f"\n{passed} passed, {failed} failed")
    sys.exit(0 if failed == 0 else 1)


if __name__ == '__main__':
    main()

