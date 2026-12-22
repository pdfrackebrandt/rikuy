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


def pop_open(page, cls):
    return page.evaluate("(c) => !!document.querySelector('.' + c)", cls)


def jumps(page, cls):
    return page.evaluate("(c) => document.querySelectorAll('.' + c + ' .chk-jump').length", cls)


def src_mode_select(page, needle):
    page.evaluate("""([needle]) => {
        const g = window.rikuy;
        const doc = g.cm.getDoc();
        const s = doc.getValue();
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        doc.setSelection(doc.posFromIndex(i), doc.posFromIndex(i + needle.length));
        g.cm.focus();
    }""", [needle])
    settle(page, 180)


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


def close_pops(page):
    key(page, 'Escape', 120)


def src_pane_open(page):
    return page.evaluate("() => !!document.querySelector('#srcpane') && getComputedStyle(document.querySelector('#srcpane')).display !== 'none'")






def open_src_pane(page):
    if not src_pane_open(page):
        key(page, 'Control+Alt+\\', 500)







WAVE76 = [
    ('insert-plus-minus', 'Insert Plus-Minus'),
    ('cycle-plus-minus-at-caret', 'Cycle Plus-Minus at Caret'),
    ('audit-plus-minus-notation', 'Audit Plus-Minus Notation'),
    ('insert-centered-dot-product', 'Insert Centered-Dot Product'),
    ('cycle-multiplication-operator-at-caret', 'Cycle Multiplication Operator at Caret'),
    ('audit-multiplication-notation', 'Audit Multiplication Notation'),
    ('insert-perpendicular', 'Insert Perpendicular'),
    ('cycle-perpendicular-parallel-at-caret', 'Cycle Perpendicular / Parallel at Caret'),
    ('audit-perpendicular-parallel-notation', 'Audit Perpendicular & Parallel Notation'),
]


def close_src_pane(page):
    if src_pane_open(page):
        key(page, 'Control+Alt+\\', 400)


def line3(page):
    return src(page).splitlines()[2].split(' and ')[0]


def part(page, k):
    return src(page).splitlines()[2].split(' and ')[k]


def insert_cases(page, cid, label, sym, mark_doc, sel_needle, sel_expect):
    load_doc(page, mark_doc)
    settle(page, 300)
    put(page, 'MARK', 4)
    run_cmd(page, cid)
    s1 = src(page)
    check(label + ' insert: caret ' + sym + ' wrapped in $...$', 'MARK$' + sym + '$ here' in s1, s1)
    check(label + ' insert: single undo restores original', undo_once(page, mark_doc), src(page))
    check(label + ' insert: redo reapplies', redo_once(page, s1), src(page))
    load_doc(page, mark_doc)
    settle(page, 300)
    open_src_pane(page)
    src_mode_select(page, sel_needle)
    run_cmd(page, cid)
    check(label + ' insert: inside math replaces selection, no extra $', sel_expect in src(page) and src(page).count('$') == 2, src(page))
    close_src_pane(page)


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _errs = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new global shortcuts ----
        load_doc(page, '\\documentclass{article}\n\\begin{document}\nHello world.\n\\end{document}\n')
        settle(page, 300)
        found_all, zero_keys, tm_details = True, True, []
        for cid, q in WAVE76:
            key(page, 'Alt+q', 180)
            page.keyboard.type(q)
            settle(page, 300)
            hit = page.evaluate("""(expected) => {
                const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                const row = rows.find(r => r.textContent.includes(expected));
                if (!row) return { found: false, keyBadge: '' };
                const k = row.querySelector('.tm-key, kbd, .key');
                return { found: true, keyBadge: k ? k.textContent.trim() : '' };
            }""", q)
            found_all = found_all and hit['found']
            zero_keys = zero_keys and not hit['keyBadge']
            tm_details.append((q, hit))
            key(page, 'Escape', 120)
        check('Tell Me (Alt+Q) discovers all 9 Wave 76 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 76 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 76 command', not any(n in ' '.join(bul) for _, n in WAVE76), str(bul[:6]))
        key(page, 'Escape', 120)

        # ---- 1. Insert Plus-Minus ----
        insert_cases(page, 'insert-plus-minus', 'plus-minus', '\\pm',
                     '\\documentclass{article}\n\\begin{document}\nSign MARK here and $z = SELP + 1$.\n\\end{document}\n',
                     'SELP', '$z = \\pm + 1$.')

        # ---- 2. Cycle Plus-Minus at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$x \\pm y$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\pm', 2)
        seq = []
        for _ in range(2):
            run_cmd(page, 'cycle-plus-minus-at-caret')
            seq.append(line3(page))
        check('plus-minus cycle: pm -> mp -> pm', seq == ['$x \\mp y$', '$x \\pm y$'], str(seq))
        run_cmd(page, 'cycle-plus-minus-at-caret')
        check('plus-minus cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-plus-minus-at-caret')
        check('plus-minus cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Plus-Minus Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$x \\pm y$ and $a +- b$ and $c +/- d$ and $e ± f$ and $g pm h$\n'
            '% $a +- b$ and $e ± f$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-plus-minus-notation')
        check('audit plus-minus: opens modal', pop_open(page, 'pop-plusminus76-audit'))
        t = pop_text(page, 'pop-plusminus76-audit')
        check('audit plus-minus: flags ASCII +-', t.count('ASCII "+-" in math') == 1, t)
        check('audit plus-minus: flags ASCII +/-', t.count('ASCII "+/-" in math') == 1, t)
        check('audit plus-minus: flags Unicode ±', t.count('Unicode "±" in math') == 1, t)
        check('audit plus-minus: flags spelled-out pm', t.count('Spelled-out "pm" in math') == 1, t)
        check('audit plus-minus: Jump buttons', jumps(page, 'pop-plusminus76-audit') == 4, str(jumps(page, 'pop-plusminus76-audit')))
        page.click('.pop-plusminus76-audit .chk-jump')
        settle(page, 250)
        check('audit plus-minus: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$x \\pm y$ and $a \\mp b$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-plus-minus-notation')
        check('audit plus-minus: clean doc toasts, no modal', not pop_open(page, 'pop-plusminus76-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 4. Insert Centered-Dot Product ----
        insert_cases(page, 'insert-centered-dot-product', 'cdot', '\\cdot',
                     '\\documentclass{article}\n\\begin{document}\nProd MARK here and $z = SELC + 1$.\n\\end{document}\n',
                     'SELC', '$z = \\cdot + 1$.')

        # ---- 5. Cycle Multiplication Operator at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$a \\cdot b$ and $x \\cdots y$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\cdot b', 3)
        seq = []
        for _ in range(3):
            run_cmd(page, 'cycle-multiplication-operator-at-caret')
            seq.append(line3(page))
        check('multiplication cycle: cdot -> times -> ast -> cdot',
              seq == ['$a \\times b$', '$a \\ast b$', '$a \\cdot b$'], str(seq))
        before = src(page)
        src_mode_caret(page, '\\cdots', 3)
        run_cmd(page, 'cycle-multiplication-operator-at-caret')
        check('multiplication cycle: \\cdots is not a product operator', src(page) == before, src(page))
        src_mode_caret(page, '\\cdot b', 3)
        run_cmd(page, 'cycle-multiplication-operator-at-caret')
        check('multiplication cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-multiplication-operator-at-caret')
        check('multiplication cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 6. Audit Multiplication Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$a \\cdot b$ and $c * d$ and $e x f$ and $g × h$ and $k^*$ and $x + y$\n'
            '% $c * d$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-multiplication-notation')
        check('audit multiplication: opens modal', pop_open(page, 'pop-multop76-audit'))
        t = pop_text(page, 'pop-multop76-audit')
        check('audit multiplication: flags asterisk product', t.count('Asterisk "*" used as a product') == 1, t)
        check('audit multiplication: flags letter x product', t.count('Letter "x" used as a product') == 1, t)
        check('audit multiplication: flags Unicode ×', t.count('Unicode "×" in math') == 1, t)
        check('audit multiplication: Jump buttons', jumps(page, 'pop-multop76-audit') == 3, str(jumps(page, 'pop-multop76-audit')))
        page.click('.pop-multop76-audit .chk-jump')
        settle(page, 250)
        check('audit multiplication: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$a \\cdot b$ and $c \\times d$ and $k^*$ and $x + y$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-multiplication-notation')
        check('audit multiplication: clean doc toasts, no modal', not pop_open(page, 'pop-multop76-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 7. Insert Perpendicular ----
        insert_cases(page, 'insert-perpendicular', 'perp', '\\perp',
                     '\\documentclass{article}\n\\begin{document}\nGeom MARK here and $z SELQ w$.\n\\end{document}\n',
                     'SELQ', '$z \\perp w$.')

        # ---- 8. Cycle Perpendicular / Parallel at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$a \\perp b$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\perp', 3)
        seq = []
        for _ in range(3):
            run_cmd(page, 'cycle-perpendicular-parallel-at-caret')
            seq.append(line3(page))
        check('perp/parallel cycle: perp -> parallel -> nparallel -> perp',
              seq == ['$a \\parallel b$', '$a \\nparallel b$', '$a \\perp b$'], str(seq))
        run_cmd(page, 'cycle-perpendicular-parallel-at-caret')
        check('perp/parallel cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-perpendicular-parallel-at-caret')
        check('perp/parallel cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 9. Audit Perpendicular & Parallel Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$a \\perp b$ and $\\ell_1 || \\ell_2$ and $c ⊥ d$ and $e parallel f$\n'
            '% $c ⊥ d$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-perpendicular-parallel-notation')
        check('audit perp/parallel: opens modal', pop_open(page, 'pop-perppar76-audit'))
        t = pop_text(page, 'pop-perppar76-audit')
        check('audit perp/parallel: flags ASCII ||', t.count('ASCII "||" in math') == 1, t)
        check('audit perp/parallel: flags Unicode ⊥', t.count('Unicode "⊥" in math') == 1, t)
        check('audit perp/parallel: flags spelled-out parallel', t.count('Spelled-out "parallel" in math') == 1, t)
        check('audit perp/parallel: Jump buttons', jumps(page, 'pop-perppar76-audit') == 3, str(jumps(page, 'pop-perppar76-audit')))
        page.click('.pop-perppar76-audit .chk-jump')
        settle(page, 250)
        check('audit perp/parallel: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$a \\perp b$ and $c \\parallel d$ and $||x||$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-perpendicular-parallel-notation')
        check('audit perp/parallel: clean doc (norm ||x|| ignored) toasts, no modal', not pop_open(page, 'pop-perppar76-audit') and 'clean' in toast_text(page), toast_text(page))

        check('zero console errors', len(console_errors) == 0, str(console_errors))
        check('zero page errors', len(page_errors) == 0, str(page_errors))
        browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSummary: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        for name, _, detail in failed:
            print('FAILED:', name, detail)
        sys.exit(1)


if __name__ == '__main__':
    main()
