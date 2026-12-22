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







WAVE81 = [
    ('insert-nabla', 'Insert Nabla'),
    ('cycle-nabla-at-caret', 'Cycle Nabla Style at Caret'),
    ('audit-nabla-notation', 'Audit Nabla Notation'),
    ('insert-triangle', 'Insert Triangle'),
    ('cycle-triangle-at-caret', 'Cycle Triangle Symbol at Caret'),
    ('audit-triangle-notation', 'Audit Triangle Notation'),
    ('insert-harpoon', 'Insert Right Harpoon'),
    ('cycle-harpoon-at-caret', 'Cycle Harpoon Arrow at Caret'),
    ('audit-harpoon-notation', 'Audit Harpoon Notation'),
]


def close_src_pane(page):
    if src_pane_open(page):
        key(page, 'Control+Alt+\\', 400)


def line3(page):
    return src(page).splitlines()[2].split(' and ')[0]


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


def audit(page, cid, cls, doc, expect, clean_doc, label):
    load_doc(page, doc)
    settle(page, 300)
    run_cmd(page, cid)
    check(label + ': opens modal', pop_open(page, cls))
    t = pop_text(page, cls)
    n = 0
    for needle, cnt in expect:
        check(label + ': flags ' + needle, t.count(needle) == cnt, t)
        n += cnt
    check(label + ': Jump buttons', jumps(page, cls) == n, str(jumps(page, cls)))
    page.click('.' + cls + ' .chk-jump')
    settle(page, 250)
    check(label + ': read-only', src(page) == doc)
    close_pops(page)
    load_doc(page, clean_doc)
    settle(page, 300)
    run_cmd(page, cid)
    check(label + ': clean doc toasts, no modal', not pop_open(page, cls) and 'clean' in toast_text(page), toast_text(page))


def cycle(page, cid, doc, needle, offset, expect, label, miss_hint):
    load_doc(page, doc)
    settle(page, 300)
    open_src_pane(page)
    src_mode_caret(page, needle, offset)
    seq = []
    for _ in range(len(expect)):
        run_cmd(page, cid)
        seq.append(line3(page))
    check(label + ': ' + ' -> '.join(expect), seq == expect, str(seq))
    before_undo = src(page)
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+z', 350)
    s_after = src(page)
    check(label + ': single undo reverts exactly one step', s_after != before_undo and s_after.splitlines()[2].split(' and ')[0] == expect[-2], s_after)
    before = src(page)
    src_mode_caret(page, 'plain TXT', 6)
    run_cmd(page, cid)
    check(label + ': nothing at caret, no change', src(page) == before and miss_hint in toast_text(page), toast_text(page))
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
        for cid, q in WAVE81:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 81 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 81 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 81 command', not any(n in ' '.join(bul) for _, n in WAVE81), str(bul[:6]))
        key(page, 'Escape', 120)


        MARK = '\\documentclass{article}\n\\begin{document}\\nNote MARK here and $z = SELA + 1$.\n\\end{document}\n'
        BASE = '\\documentclass{article}\n\\begin{document}\n'

        # ---- 1. Insert Nabla ----
        insert_cases(page, 'insert-nabla', 'nabla', '\\nabla', MARK, 'SELA', '$z = \\nabla + 1$.')

        # ---- 2. Cycle Nabla Style at Caret ----
        NAB = BASE + '$\\nabla f$ and $\\bm{\\nabla} g$ and plain TXT.\n\\end{document}\n'
        NAB1 = NAB.replace('$\\nabla f$', '$\\boldsymbol{\\nabla} f$').replace('\\begin{document}', '\\usepackage{amsmath}\n\\begin{document}')
        NAB2 = NAB1.replace('$\\boldsymbol{\\nabla} f$', '$\\nabla f$')
        load_doc(page, NAB)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\nabla f', 3)
        run_cmd(page, 'cycle-nabla-at-caret')
        check('nabla cycle: \\nabla -> \\boldsymbol{\\nabla} adds \\usepackage{amsmath}', src(page) == NAB1, src(page))
        check('nabla cycle: single undo reverts symbol and package together', undo_once(page, NAB), src(page))
        check('nabla cycle: redo reapplies symbol and package', redo_once(page, NAB1), src(page))
        run_cmd(page, 'cycle-nabla-at-caret')
        check('nabla cycle: \\boldsymbol{\\nabla} -> \\nabla', src(page) == NAB2, src(page))
        src_mode_caret(page, '\\bm{\\nabla}', 7)
        run_cmd(page, 'cycle-nabla-at-caret')
        check('nabla cycle: \\bm{\\nabla} -> \\nabla', '$\\nabla g$' in src(page), src(page))
        check('nabla cycle: single undo reverts \\bm unwrap', undo_once(page, NAB2), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-nabla-at-caret')
        check('nabla cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)
        NAB3 = '\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\n$\\nabla f$\n\\end{document}\n'
        load_doc(page, NAB3)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\nabla f', 3)
        run_cmd(page, 'cycle-nabla-at-caret')
        check('nabla cycle: amsmath already loaded, no duplicate package', src(page) == NAB3.replace('\\nabla f', '\\boldsymbol{\\nabla} f'), src(page))
        close_src_pane(page)

        # ---- 3. Audit Nabla Notation ----
        audit(page, 'audit-nabla-notation', 'pop-nabla81-audit',
              BASE + '$\\nabla f$ and $grad f$ and $∇ u$ and $v = nabla w$ and $\\operatorname{grad} f$ and $\\mathrm{grad} g$ and gradient\n'
              '% $grad f$ and $∇ u$\n'
              '\\end{document}\n',
              [('Spelled-out italic "grad" used as a gradient', 1), ('Unicode "∇" in math', 1), ('Spelled-out "nabla" in math', 1)],
              BASE + '$\\nabla f$ and $\\operatorname{grad} f$ and gradient flow.\n\\end{document}\n',
              'audit nabla')

        # ---- 4. Insert Triangle ----
        insert_cases(page, 'insert-triangle', 'triangle', '\\triangle', MARK, 'SELA', '$z = \\triangle + 1$.')

        # ---- 5. Cycle Triangle Symbol at Caret ----
        cycle(page, 'cycle-triangle-at-caret', BASE + '$A \\triangle B$ and $\\triangleq C$ and plain TXT.\n\\end{document}\n',
              '\\triangle B', 3, ['$A \\bigtriangleup B$', '$A \\bigtriangledown B$', '$A \\triangledown B$', '$A \\triangle B$'], 'triangle cycle', 'caret')

        # ---- 6. Audit Triangle Notation ----
        audit(page, 'audit-triangle-notation', 'pop-triangle81-audit',
              BASE + '$A \\triangle B$ and $C /\\ D$ and $x △ y$ and $z = triangle w$ and $\\triangleq q$ and $a/b$ and $p \\\\ q$\n'
              '% $C /\\ D$ and $x △ y$\n'
              '\\end{document}\n',
              [('ASCII "/\\" used as a triangle', 1), ('Unicode "△" in math', 1), ('Spelled-out "triangle" in math', 1)],
              BASE + '$A \\triangle B$ and $\\triangleq q$ and $a/b$ and $p \\\\ q$\n\\end{document}\n',
              'audit triangle')

        # ---- 7. Insert Right Harpoon ----
        insert_cases(page, 'insert-harpoon', 'harpoon', '\\rightharpoonup', MARK, 'SELA', '$z = \\rightharpoonup + 1$.')

        # ---- 8. Cycle Harpoon Arrow at Caret ----
        cycle(page, 'cycle-harpoon-at-caret', BASE + '$X_n \\rightharpoonup X$ and $\\to$ and plain TXT.\n\\end{document}\n',
              '\\rightharpoonup X', 3,
              ['$X_n \\rightharpoondown X$', '$X_n \\leftharpoonup X$', '$X_n \\leftharpoondown X$', '$X_n \\rightleftharpoons X$', '$X_n \\rightharpoonup X$'],
              'harpoon cycle', 'caret')

        # ---- 9. Audit Harpoon Notation ----
        audit(page, 'audit-harpoon-notation', 'pop-harpoon81-audit',
              BASE + '$X_n \\rightharpoonup X$ and $a ⇀ b$ and $c ⇌ d$ and $e = rightharpoondown f$ and $p \\to q$\n'
              '% $a ⇀ b$\n'
              '\\end{document}\n',
              [('Unicode "⇀" in math', 1), ('Unicode "⇌" in math', 1), ('Spelled-out "rightharpoondown" in math', 1)],
              BASE + '$X_n \\rightharpoonup X$ and $p \\to q$\n\\end{document}\n',
              'audit harpoon')

        check('zero console errors', len(console_errors) == 0, str(console_errors))
        check('zero page errors', len(page_errors) == 0, str(page_errors))
        browser.close()

    failed = [r for r in results if not r[1]]
    print('\\nSummary: %d/%d passed' % (len(results) - len(failed), len(results)))
    if failed:
        for name, _, detail in failed:
            print('FAILED:', name, detail)
        sys.exit(1)


if __name__ == '__main__':
    main()
