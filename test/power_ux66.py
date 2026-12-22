#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 66 (cmidrule spans, vector notation, document structure)."""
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



WAVE66 = [
    ('insert-booktabs-cmidrule-span', 'Insert Booktabs \\cmidrule Spanning Rule'),
    ('cycle-tabular-column-alignment-spec', 'Cycle Column Alignment Spec at Caret'),
    ('audit-tabular-spans-and-cmidrules', 'Audit Spans & \\cmidrule Rules'),
    ('cycle-vector-font-style-at-caret', 'Cycle Vector Font Style at Caret'),
    ('insert-or-cycle-norm-inner-product', 'Insert or Cycle Norm / Inner Product'),
    ('audit-vector-and-blackboard-notation', 'Audit Vector & Blackboard Notation'),
    ('insert-table-of-contents-block', 'Insert Contents Block after Abstract'),
    ('cycle-section-numbering-depth', 'Cycle Section Numbering Depth'),
    ('audit-document-structure-and-environments', 'Audit Document Structure & Environments'),
]

TAB4 = ("\\documentclass{article}\n\\usepackage{booktabs}\n\\begin{document}\n\\begin{tabular}{lccr}\n\\toprule\n"
        "A & 1 & 2 & 3 \\\\\nB & 4 & 5 & 6 \\\\\n\\bottomrule\n\\end{tabular}\n\nOutside spot.\n\\end{document}\n")


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new shortcuts ----
        for cid, q in WAVE66:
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
        cmd_src = open(os.path.join(here, '..', 'src', 'cmd', 'powerux66.js')).read()
        ids_in_src = re.findall(r"id: '([^']+)'", cmd_src)
        check('tellme:all-registered-once', sorted(ids_in_src) == sorted(c for c, _ in WAVE66), str(ids_in_src))
        check('tellme:zero-new-shortcuts', 'keys:' not in cmd_src and 'keysMac' not in cmd_src and 'keysQuiet' not in cmd_src)
        index_src = open(os.path.join(here, '..', 'src', 'cmd', 'index.js')).read()
        check('registry:imported-from-index', "powerux66.js" in index_src)
        names = re.findall(r"name: '([^']+)'", cmd_src)
        syn = re.findall(r"'([^']*)'", ' '.join(re.findall(r"synonyms: \[([^\]]*)\]", cmd_src)))
        check('tellme:no-bul-subsequence-in-table-names', not any(re.search(r'b.*u.*l', n.lower()) and 'tabl' in n.lower() for n in names + syn), str(names))

        load_doc(page, TAB4)
        put(page, 'B & 4', 0)
        key(page, 'Alt+q', 220)
        page.keyboard.type('Insert Booktabs \\cmidrule Spanning Rule', delay=6)
        settle(page, 200)
        key(page, 'Enter', 400)
        check('tellme:enter-runs-command', '\\cmidrule(lr){2-4}' in src(page), src(page))

        # ---- 1a. Insert Booktabs \cmidrule Spanning Rule ----
        load_doc(page, TAB4)
        before = src(page)
        put(page, 'B & 4', 0)
        run_cmd(page, 'insert-booktabs-cmidrule-span')
        after = src(page)
        check('cmidrule:span-2-to-N', 'A & 1 & 2 & 3 \\\\\n\\cmidrule(lr){2-4}\nB & 4' in after, after)
        check('cmidrule:undo-single', undo_once(page, before))
        check('cmidrule:redo-single', redo_once(page, after))

        load_doc(page, TAB4)
        put(page, 'A & 1 & 2 & 3 \\\\', len('A & 1 & 2 & 3 \\\\'))
        run_cmd(page, 'insert-booktabs-cmidrule-span')
        check('cmidrule:end-of-line-below', 'A & 1 & 2 & 3 \\\\\n\\cmidrule(lr){2-4}\nB & 4' in src(page), src(page))

        doc = TAB4.replace('B & 4 & 5 & 6', 'B & 4 & 2-3 & 6')
        load_doc(page, doc)
        before = src(page)
        select_range(page, '2-3')
        run_cmd(page, 'insert-booktabs-cmidrule-span')
        after = src(page)
        check('cmidrule:selected-range-used', 'B & 4 & \\cmidrule(lr){2-3} & 6' in after, after)
        check('cmidrule:selected-range-undo', undo_once(page, before))

        load_doc(page, "\\documentclass{article}\n\\begin{document}\n\\begin{tabular}{lc}\nalpha & 1 \\\\\n\\end{tabular}\n\\end{document}\n")
        put(page, 'alpha', 0)
        run_cmd(page, 'insert-booktabs-cmidrule-span')
        check('cmidrule:two-columns-default-2-3', '\\cmidrule(lr){2-3}' in src(page), src(page))

        load_doc(page, TAB4)
        put(page, 'Outside spot.', 0)
        run_cmd(page, 'insert-booktabs-cmidrule-span')
        check('cmidrule:outside-default-2-3', 'Outside spot.' in src(page) and '\\cmidrule(lr){2-3}' in src(page), src(page))

        load_doc(page, "\\documentclass{article}\n\\begin{document}\n\\begin{tabular}{@{}l *{3}{c} p{2cm}@{}}\nrow & a & b & c & d \\\\\n\\end{tabular}\n\\end{document}\n")
        put(page, 'row & a', 0)
        run_cmd(page, 'insert-booktabs-cmidrule-span')
        check('cmidrule:counts-complex-spec', '\\cmidrule(lr){2-5}' in src(page), src(page))

        load_doc(page, TAB4)
        if enter_source(page, 'B & 4', 0):
            run_cmd(page, 'insert-booktabs-cmidrule-span')
            check('cmidrule:source-mode', '\\cmidrule(lr){2-4}' in src(page), src(page))
        else:
            check('cmidrule:source-mode', False, 'could not enter source')
        leave_source(page)

        # ---- 1b. Cycle Column Alignment Spec at Caret ----
        load_doc(page, TAB4)
        before = src(page)
        put(page, 'B & 4', 0)
        run_cmd(page, 'cycle-tabular-column-alignment-spec')
        after = src(page)
        check('align:col1-l-to-c', '\\begin{tabular}{cccr}' in after, after)
        check('align:undo-single', undo_once(page, before))
        check('align:redo-single', redo_once(page, after))
        run_cmd(page, 'cycle-tabular-column-alignment-spec')
        check('align:col1-c-to-r', '\\begin{tabular}{rccr}' in src(page), src(page))
        run_cmd(page, 'cycle-tabular-column-alignment-spec')
        check('align:col1-r-to-l', '\\begin{tabular}{lccr}' in src(page), src(page))

        put(page, '5 & 6', 0)
        run_cmd(page, 'cycle-tabular-column-alignment-spec')
        check('align:col3-c-to-r', '\\begin{tabular}{lcrr}' in src(page), src(page))
        put(page, '5 & 6', 5)
        run_cmd(page, 'cycle-tabular-column-alignment-spec')
        check('align:col4-r-to-l', '\\begin{tabular}{lcrl}' in src(page), src(page))

        load_doc(page, "\\documentclass{article}\n\\begin{document}\n\\begin{tabular}{lc}\nR\\&D & 1 \\\\\n\\end{tabular}\n\\end{document}\n")
        put(page, '& 1', 2)
        run_cmd(page, 'cycle-tabular-column-alignment-spec')
        check('align:escaped-ampersand-ignored', '\\begin{tabular}{lr}' in src(page), src(page))

        load_doc(page, TAB4)
        before = src(page)
        put(page, 'Outside spot.', 0)
        run_cmd(page, 'cycle-tabular-column-alignment-spec')
        check('align:outside-tabular-noop', src(page) == before and 'tabular' in toast_text(page), toast_text(page))

        # ---- 1c. Audit Spans & \cmidrule Rules ----
        doc = ("\\documentclass{article}\n\\usepackage{booktabs}\n\\begin{document}\n\\begin{tabular}{lcc}\n\\toprule\n"
               "\\multicolumn{4}{c}{Big} \\\\\n\\cmidrule{2-4}\nX & 1 & 2 \\\\\n\\cmidrule(lr){2-3}\n\\cline{1-2}\n\\bottomrule\n\\end{tabular}\n\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        put(page, 'X & 1', 0)
        run_cmd(page, 'audit-tabular-spans-and-cmidrules')
        info = pop_info(page, 'pop-cmid66')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-spans:opens-modal', info is not None and info['jumps'] >= 4, str(info))
        check('audit-spans:multicolumn-exceeds', '\\multicolumn{4} exceeds 3 columns' in joined, joined)
        check('audit-spans:cmidrule-oob', '\\cmidrule{2-4} out of bounds' in joined, joined)
        check('audit-spans:missing-trim', '\\cmidrule without (lr) trim' in joined, joined)
        check('audit-spans:cline-with-booktabs', '\\cline alongside booktabs' in joined, joined)
        check('audit-spans:trimmed-not-flagged', '\\cmidrule{2-3} out of bounds' not in joined, joined)
        check('audit-spans:read-only', src(page) == before)
        key(page, 'Escape', 150)

        doc = ("\\documentclass{article}\n\\usepackage{booktabs}\n\\begin{document}\n\\begin{tabular}{lcc}\n\\toprule\n"
               "\\multicolumn{3}{c}{All} \\\\\n\\cmidrule(lr){2-3}\nX & 1 & 2 \\\\\n\\bottomrule\n\\end{tabular}\n\\end{document}\n")
        load_doc(page, doc)
        put(page, 'X & 1', 0)
        run_cmd(page, 'audit-tabular-spans-and-cmidrules')
        check('audit-spans:clean-toast', 'look clean' in toast_text(page), toast_text(page))

        # ---- 2a. Cycle Vector Font Style at Caret ----
        doc = "\\documentclass{article}\n\\begin{document}\nLet $x + y$ and plain words.\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        put(page, 'x + y', 0)
        run_cmd(page, 'cycle-vector-font-style-at-caret')
        after = src(page)
        check('vector:plain-to-mathbf', 'Let $\\mathbf{x} + y$' in after, after)
        check('vector:undo-single', undo_once(page, before))
        check('vector:redo-single', redo_once(page, after))
        for want, label in [('\\boldsymbol{x}', 'mathbf-to-boldsymbol'), ('\\vec{x}', 'boldsymbol-to-vec'), ('$x + y$', 'vec-to-plain')]:
            put(page, 'x', 0)
            run_cmd(page, 'cycle-vector-font-style-at-caret')
            check('vector:' + label, want in src(page), src(page))

        load_doc(page, doc)
        before = src(page)
        select_source(page, 'y')
        run_cmd(page, 'cycle-vector-font-style-at-caret')
        check('vector:selection-to-mathbf', 'x + \\mathbf{y}$' in src(page), src(page))
        page.evaluate("() => window.rikuy.cm.focus()")
        check('vector:selection-undo', undo_once(page, before))
        leave_source(page)

        load_doc(page, doc.replace('$x + y$', '$\\beta + y$'))
        put(page, '\\beta', 2)
        run_cmd(page, 'cycle-vector-font-style-at-caret')
        check('vector:greek-macro', '$\\mathbf{\\beta} + y$' in src(page), src(page))

        load_doc(page, doc)
        before = src(page)
        put(page, 'plain words', 2)
        run_cmd(page, 'cycle-vector-font-style-at-caret')
        check('vector:outside-math-noop', src(page) == before and 'math' in toast_text(page), toast_text(page))

        # ---- 2b. Insert or Cycle Norm / Inner Product ----
        doc = "\\documentclass{article}\n\\begin{document}\nLet here and $v + w$ there.\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        put(page, 'Let ', 4)
        run_cmd(page, 'insert-or-cycle-norm-inner-product')
        after = src(page)
        check('norm:insert-outside-math-wraps-dollars', 'Let $\\left\\| x \\right\\|_2$here' in after, after)
        check('norm:undo-single', undo_once(page, before))
        check('norm:redo-single', redo_once(page, after))
        for want, label in [('\\left\\langle x, y \\right\\rangle', 'norm-to-inner'), ('\\left| x \\right|', 'inner-to-abs'), ('\\left\\| x \\right\\|_2', 'abs-to-norm')]:
            page.evaluate("() => { const g = window.rikuy; const s = g.src('main.tex'); g.root.focus({ preventScroll: true }); g.restoreCaret({ f: 'main.tex', p: s.indexOf('x', s.indexOf('\\left')), bias: 1 }, true); }")
            settle(page, 160)
            run_cmd(page, 'insert-or-cycle-norm-inner-product')
            check('norm:' + label, want in src(page), src(page))

        load_doc(page, doc)
        before = src(page)
        select_source(page, 'v')
        run_cmd(page, 'insert-or-cycle-norm-inner-product')
        check('norm:wraps-selection-in-math', '$\\left\\| v \\right\\|_2 + w$' in src(page), src(page))
        page.evaluate("() => window.rikuy.cm.focus()")
        check('norm:selection-undo', undo_once(page, before))
        leave_source(page)

        load_doc(page, "\\documentclass{article}\n\\begin{document}\nOuter words here.\n\\end{document}\n")
        select_range(page, 'here')
        run_cmd(page, 'insert-or-cycle-norm-inner-product')
        check('norm:wraps-selection-outside-math', '$\\left\\| here \\right\\|_2$' in src(page), src(page))

        # ---- 2c. Audit Vector & Blackboard Notation ----
        doc = "\\documentclass{article}\n\\begin{document}\nOld ${\\bf x}$ and {\\bf text} $\\mathbb{R}^n$ and $\\boldsymbol{y}$.\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        put(page, 'Old', 0)
        run_cmd(page, 'audit-vector-and-blackboard-notation')
        info = pop_info(page, 'pop-vecnot66')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-vector:opens-modal', info is not None and info['jumps'] >= 3, str(info))
        check('audit-vector:obsolete-bf', 'Obsolete math font switch \\bf' in joined, joined)
        check('audit-vector:mathbb-package', '\\mathbb without amssymb / amsfonts' in joined, joined)
        check('audit-vector:boldsymbol-package', '\\boldsymbol without amsmath / bm' in joined, joined)
        check('audit-vector:read-only', src(page) == before)
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\n\\usepackage{amssymb}\n\\usepackage{amsmath}\n\\begin{document}\nNew $\\mathbf{x}$ $\\mathbb{R}^n$ and $\\boldsymbol{y}$.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'New', 0)
        run_cmd(page, 'audit-vector-and-blackboard-notation')
        check('audit-vector:clean-toast', 'looks clean' in toast_text(page), toast_text(page))

        # ---- 3a. Insert Contents Block after Abstract ----
        doc = "\\documentclass{article}\n\\begin{document}\n\\maketitle\n\\begin{abstract}\nAbs.\n\\end{abstract}\n\\section{Intro}\nText.\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        put(page, 'Text.', 0)
        run_cmd(page, 'insert-table-of-contents-block')
        after = src(page)
        check('toc:after-abstract', '\\end{abstract}\n\\tableofcontents\n\\clearpage\n\\section{Intro}' in after, after)
        check('toc:undo-single', undo_once(page, before))
        check('toc:redo-single', redo_once(page, after))
        before2 = src(page)
        run_cmd(page, 'insert-table-of-contents-block')
        check('toc:already-exists-noop', src(page) == before2 and 'already exists' in toast_text(page), toast_text(page))

        doc = "\\documentclass{article}\n\\begin{document}\n\\maketitle\n\\section{Intro}\nText.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'Text.', 0)
        run_cmd(page, 'insert-table-of-contents-block')
        check('toc:after-maketitle', '\\maketitle\n\\tableofcontents\n\\clearpage\n\\section{Intro}' in src(page), src(page))

        doc = "\\documentclass{article}\n\\begin{document}\nSpot here.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'Spot here.', 0)
        run_cmd(page, 'insert-table-of-contents-block')
        check('toc:at-caret', '\\tableofcontents\n\\clearpage' in src(page) and 'Spot here.' in src(page), src(page))

        # ---- 3b. Cycle Section Numbering Depth ----
        doc = "\\documentclass{article}\n\\begin{document}\n\\section{Intro}\nText.\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        put(page, 'Text.', 0)
        run_cmd(page, 'cycle-section-numbering-depth')
        after = src(page)
        check('secnum:inserts-2', '\\setcounter{secnumdepth}{2}\n\\begin{document}' in after, after)
        check('secnum:undo-single', undo_once(page, before))
        check('secnum:redo-single', redo_once(page, after))
        for want in ['3', '1', '0', '2']:
            run_cmd(page, 'cycle-section-numbering-depth')
            check('secnum:cycle-to-' + want, ('\\setcounter{secnumdepth}{' + want + '}') in src(page) and src(page).count('secnumdepth') == 1, src(page))

        # ---- 3c. Audit Document Structure & Environments ----
        doc = ("\\documentclass{article}\n\\documentclass{book}\n\\begin{document}\n\\begin{itemize}\n\\item a\n\\begin{center}\nx\n"
               "\\end{itemize}\n\\begin{quote}\nq\n\\end{document}\nstray text\n% trailing comment\n")
        load_doc(page, doc)
        before = src(page)
        put(page, 'item a', 0)
        run_cmd(page, 'audit-document-structure-and-environments')
        info = pop_info(page, 'pop-docstr66')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-structure:opens-modal', info is not None and info['jumps'] >= 4, str(info))
        check('audit-structure:duplicate-class', 'Duplicate \\documentclass' in joined, joined)
        check('audit-structure:unclosed-center', 'Unclosed \\begin{center}' in joined, joined)
        check('audit-structure:unclosed-quote', 'Unclosed \\begin{quote}' in joined, joined)
        check('audit-structure:after-end', 'Content after \\end{document}' in joined, joined)
        check('audit-structure:read-only', src(page) == before)
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\nText.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'Text.', 0)
        run_cmd(page, 'audit-document-structure-and-environments')
        info = pop_info(page, 'pop-docstr66')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-structure:missing-begin-document', 'Missing \\begin{document}' in joined, joined)
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\n\\begin{document}\n\\begin{a}\n\\end{b}\n"
        load_doc(page, doc)
        put(page, 'begin{a}', 0)
        run_cmd(page, 'audit-document-structure-and-environments')
        info = pop_info(page, 'pop-docstr66')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-structure:mismatch-and-missing-end', 'Mismatched \\end{b}' in joined and 'Missing \\end{document}' in joined, joined)
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\n\\begin{document}\n\\begin{itemize}\n\\item a\n\\end{itemize}\n\\end{document}\n% end\n"
        load_doc(page, doc)
        put(page, 'item a', 0)
        run_cmd(page, 'audit-document-structure-and-environments')
        check('audit-structure:clean-toast', 'balanced' in toast_text(page), toast_text(page))

        check('zero-console-errors', len(console_errors) == 0, str(console_errors))
        check('zero-page-errors', len(page_errors) == 0, str(page_errors))

        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    failed = len(results) - passed
    print(f"\n{passed} passed, {failed} failed")
    sys.exit(0 if failed == 0 else 1)


if __name__ == '__main__':
    main()
