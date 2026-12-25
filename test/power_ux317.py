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


def key(page, chord, wait_ms=317):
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
    settle(page, 317)


def select_range(page, needle, f='main.tex'):
    page.evaluate("""([f, needle]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, selA: i, selB: i + needle.length }, true);
    }""", [f, needle])
    settle(page, 317)


def run_cmd(page, cmd_id, wait_ms=317):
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
    settle(page, 317)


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
    settle(page, 317)


def close_pops(page):
    key(page, 'Escape', 120)


def src_pane_open(page):
    return page.evaluate("() => !!document.querySelector('#srcpane') && getComputedStyle(document.querySelector('#srcpane')).display !== 'none'")






def open_src_pane(page):
    if not src_pane_open(page):
        key(page, 'Control+Alt+\\', 500)









WAVE317 = [
    ('insert-halloweenmath-math-bat-symbol', 'Insert Halloweenmath Math Bat Symbol'),
    ('cycle-halloweenmath-math-bat-symbol-at-caret', 'Cycle Halloweenmath Math Bat Symbol at Caret'),
    ('audit-halloweenmath-math-bat-symbol-notation', 'Audit Halloweenmath Math Bat Symbol Notation'),
    ('insert-halloweenmath-math-witch-symbol', 'Insert Halloweenmath Math Witch Symbol'),
    ('cycle-halloweenmath-math-witch-symbol-at-caret', 'Cycle Halloweenmath Math Witch Symbol at Caret'),
    ('audit-halloweenmath-math-witch-symbol-notation', 'Audit Halloweenmath Math Witch Symbol Notation'),
    ('insert-halloweenmath-math-cloud-symbol', 'Insert Halloweenmath Math Cloud Symbol'),
    ('cycle-halloweenmath-math-cloud-symbol-at-caret', 'Cycle Halloweenmath Math Cloud Symbol at Caret'),
    ('audit-halloweenmath-math-cloud-symbol-notation', 'Audit Halloweenmath Math Cloud Symbol Notation'),
]
def close_src_pane(page):
    if src_pane_open(page):
        key(page, 'Control+Alt+\\', 400)


def line3(page):
    return src(page).splitlines()[2].split(' and ')[0]


def insert_cases(page, cid, label, sym, mark_doc, sel_needle, sel_expect):
    load_doc(page, mark_doc)
    settle(page, 317)
    put(page, 'MARK', 4)
    run_cmd(page, cid)
    s1 = src(page)
    check(label + ' insert: caret ' + sym + ' wrapped in $...$', 'MARK$' + sym + '$ here' in s1, s1)
    check(label + ' insert: single undo restores original', undo_once(page, mark_doc), src(page))
    check(label + ' insert: redo reapplies', redo_once(page, s1), src(page))
    load_doc(page, mark_doc)
    settle(page, 317)
    open_src_pane(page)
    src_mode_select(page, sel_needle)
    run_cmd(page, cid)
    check(label + ' insert: inside math replaces selection, no extra $', sel_expect in src(page) and src(page).count('$') == 2, src(page))
    close_src_pane(page)


def audit(page, cid, cls, doc, expect, clean_doc, label):
    load_doc(page, doc)
    settle(page, 317)
    run_cmd(page, cid)
    check(label + ': opens modal', pop_open(page, cls))
    t = pop_text(page, cls)
    n = 0
    for needle, cnt in expect:
        check(label + ': flags ' + needle, t.count(needle) == cnt, t)
        n += cnt
    check(label + ': Jump buttons', jumps(page, cls) == n, str(jumps(page, cls)))
    page.click('.' + cls + ' .chk-jump')
    settle(page, 317)
    check(label + ': read-only', src(page) == doc)
    close_pops(page)
    load_doc(page, clean_doc)
    settle(page, 317)
    run_cmd(page, cid)
    check(label + ': clean doc toasts, no modal', not pop_open(page, cls) and 'clean' in toast_text(page), toast_text(page))


def style_cycle(page, cid, doc, doc_bold, needle, bold_needle, label, miss_needle=None):
    load_doc(page, doc)
    settle(page, 317)
    open_src_pane(page)
    src_mode_caret(page, needle, 2)
    run_cmd(page, cid)
    check(label + ': plain -> bold adds \\usepackage{amsmath}', src(page) == doc_bold, src(page))
    check(label + ': single undo reverts symbol and package together', undo_once(page, doc), src(page))
    check(label + ': redo reapplies', redo_once(page, doc_bold), src(page))
    run_cmd(page, cid)
    back = doc_bold.replace(bold_needle, needle)
    check(label + ': bold -> plain, no second amsmath', src(page) == back and src(page).count('amsmath') == 1, src(page))
    check(label + ': single undo reverts exactly one step', undo_once(page, doc_bold), src(page))
    before = src(page)
    src_mode_caret(page, 'plain TXT', 6)
    run_cmd(page, cid)
    check(label + ': nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
    if miss_needle:
        before = src(page)
        src_mode_caret(page, miss_needle, 2)
        run_cmd(page, cid)
        check(label + ': ' + miss_needle + ' is left alone', src(page) == before and 'caret' in toast_text(page), toast_text(page))
    close_src_pane(page)


def ams_cycle(page, cid, doc, steps, caret_needle, label, miss=()):
    load_doc(page, doc)
    settle(page, 317)
    open_src_pane(page)
    src_mode_caret(page, caret_needle, 2)
    for i, expect in enumerate(steps):
        run_cmd(page, cid)
        check(label + ': step %d -> %s' % (i + 1, expect.splitlines()[2]), src(page) == expect, src(page))
        if i == 0:
            check(label + ': single undo reverts symbol and package together', undo_once(page, doc), src(page))
            check(label + ': redo reapplies', redo_once(page, expect), src(page))
    check(label + ': single undo reverts exactly one step', undo_once(page, steps[-2]), src(page))
    before = src(page)
    src_mode_caret(page, 'plain TXT', 6)
    run_cmd(page, cid)
    check(label + ': nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
    for mn in miss:
        before = src(page)
        src_mode_caret(page, mn, 2)
        run_cmd(page, cid)
        check(label + ': ' + mn + ' is left alone', src(page) == before and 'caret' in toast_text(page), toast_text(page))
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
        settle(page, 317)
        found_all, zero_keys, tm_details = True, True, []
        for cid, q in WAVE317:
            key(page, 'Alt+q', 317)
            page.keyboard.type(q)
            settle(page, 317)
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 317 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 317 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 317)
        page.keyboard.type('bul')
        settle(page, 317)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 317 command', not any(n in ' '.join(bul) for _, n in WAVE317), str(bul[:6]))
        key(page, 'Escape', 120)


        MARK = '\\documentclass{article}\n\\begin{document}\nNote MARK here and $z = SELA + 1$.\n\\end{document}\n'
        BASE = '\\documentclass{article}\n\\begin{document}\n'
        AMS = '\\usepackage{amssymb}\n\\begin{document}'

        def insert_with_ams(cid, sym, label):
            insert_cases(page, cid, label, sym, MARK, 'SELA', '$z = ' + sym + ' + 1$.')
            load_doc(page, MARK)
            settle(page, 317)
            put(page, 'MARK', 4)
            run_cmd(page, cid)
            C1 = MARK.replace('MARK', 'MARK$' + sym + '$').replace('\\begin{document}', AMS)
            check(label + ' insert: adds \\usepackage{amssymb}', src(page) == C1, src(page))
            check(label + ' insert: single undo reverts symbol and package together', undo_once(page, MARK), src(page))

        # ---- 1. Insert Halloweenmath Math Bat Symbol ----
        insert_with_ams('insert-halloweenmath-math-bat-symbol', '\\mathbat', 'marvosym mathbat symbol')

        # ---- 2. Cycle Halloweenmath Math Bat Symbol at Caret ----
        D0 = BASE + '$a \\mathbat b$ and $\\mathghost$ and $\\mathcloud$ and plain TXT.\n\\end{document}\n'
        D0A = D0.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-halloweenmath-math-bat-symbol-at-caret', D0, [
            D0A.replace('$a \\mathbat b$', '$a \\mathghost b$'),
            D0A,
        ], '\\mathbat b', 'marvosym mathbat symbol cycle', miss=['$\\mathcloud$'])
        E0 = BASE + '$a \\mathghost b$ and plain TXT.\n\\end{document}\n'
        load_doc(page, E0)
        settle(page, 317)
        open_src_pane(page)
        src_mode_caret(page, '\\mathghost b', 2)
        run_cmd(page, 'cycle-halloweenmath-math-bat-symbol-at-caret')
        check('marvosym mathbat symbol cycle: \\mathghost -> \\mathbat adds \\usepackage{amssymb}', src(page) == E0.replace('$a \\mathghost b$', '$a \\mathbat b$').replace('\\begin{document}', AMS), src(page))
        check('marvosym mathbat symbol cycle: single undo reverts symbol and package together', undo_once(page, E0), src(page))
        close_src_pane(page)

        # ---- 3. Audit Halloweenmath Math Bat Symbol Notation ----
        audit(page, 'audit-halloweenmath-math-bat-symbol-notation', 'pop-hwmmathbat317-audit',
              BASE + '$a \\mathbat b$ and $c 🦇 d$ and $e mathbat f$ and $g halloweenmath math bat symbol h$\\n'
              '% $c 🦇 d$\n'
              '\\end{document}\n',
              [('Unicode "🦇" in math', 1), ('Spelled-out "mathbat" in math', 1), ('Spelled-out "halloweenmath math bat symbol" in math', 1)],
              BASE + '$a \\mathbat b$ and $c \\mathghost d$ and $e \\mathghost f$\\n\\end{document}\\n',
              'audit marvosym mathbat symbols')

        # ---- 4. Insert Halloweenmath Math Witch Symbol ----
        insert_with_ams('insert-halloweenmath-math-witch-symbol', '\\mathwitch', 'marvosym mathwitch symbol')

        # ---- 5. Cycle Halloweenmath Math Witch Symbol at Caret ----
        D3 = BASE + '$a \\mathwitch b$ and $\\mathcloud$ and $\\mathbat$ and plain TXT.\n\\end{document}\n'
        D3A = D3.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-halloweenmath-math-witch-symbol-at-caret', D3, [
            D3A.replace('$a \\mathwitch b$', '$a \\mathcloud b$'),
            D3A,
        ], '\\mathwitch b', 'marvosym mathwitch symbol cycle', miss=['$\\mathbat$'])
        E3 = BASE + '$a \\mathcloud b$ and plain TXT.\n\\end{document}\n'
        load_doc(page, E3)
        settle(page, 317)
        open_src_pane(page)
        src_mode_caret(page, '\\mathcloud b', 2)
        run_cmd(page, 'cycle-halloweenmath-math-witch-symbol-at-caret')
        check('marvosym mathwitch symbol cycle: \\mathcloud -> \\mathwitch adds \\usepackage{amssymb}', src(page) == E3.replace('$a \\mathcloud b$', '$a \\mathwitch b$').replace('\\begin{document}', AMS), src(page))
        check('marvosym mathwitch symbol cycle: single undo reverts symbol and package together', undo_once(page, E3), src(page))
        close_src_pane(page)

        # ---- 6. Audit Halloweenmath Math Witch Symbol Notation ----
        audit(page, 'audit-halloweenmath-math-witch-symbol-notation', 'pop-hwmmathwitch317-audit',
              BASE + '$a \\mathwitch b$ and $c 🧙 d$ and $e mathwitch f$ and $g halloweenmath math witch symbol h$\\n'
              '% $c 🧙 d$\n'
              '\\end{document}\n',
              [('Unicode "🧙" in math', 1), ('Spelled-out "mathwitch" in math', 1), ('Spelled-out "halloweenmath math witch symbol" in math', 1)],
              BASE + '$a \\mathwitch b$ and $c \\mathcloud d$ and $e \\mathcloud f$\\n\\end{document}\\n',
              'audit marvosym mathwitch symbols')

        # ---- 7. Insert Halloweenmath Math Cloud Symbol ----
        insert_with_ams('insert-halloweenmath-math-cloud-symbol', '\\mathcloud', 'marvosym mathcloud symbol')

        # ---- 8. Cycle Halloweenmath Math Cloud Symbol at Caret ----
        D6 = BASE + '$a \\mathcloud b$ and $\\mathbat$ and $\\mathwitch$ and plain TXT.\n\\end{document}\n'
        D6A = D6.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-halloweenmath-math-cloud-symbol-at-caret', D6, [
            D6A.replace('$a \\mathcloud b$', '$a \\mathwitch b$'),
            D6A,
        ], '\\mathcloud b', 'marvosym mathcloud symbol cycle', miss=['$\\mathbat$'])
        E6 = BASE + '$a \\mathwitch b$ and plain TXT.\n\\end{document}\n'
        load_doc(page, E6)
        settle(page, 317)
        open_src_pane(page)
        src_mode_caret(page, '\\mathwitch b', 2)
        run_cmd(page, 'cycle-halloweenmath-math-cloud-symbol-at-caret')
        check('marvosym mathcloud symbol cycle: \\mathwitch -> \\mathcloud adds \\usepackage{amssymb}', src(page) == E6.replace('$a \\mathwitch b$', '$a \\mathcloud b$').replace('\\begin{document}', AMS), src(page))
        check('marvosym mathcloud symbol cycle: single undo reverts symbol and package together', undo_once(page, E6), src(page))
        close_src_pane(page)

        # ---- 9. Audit Halloweenmath Math Cloud Symbol Notation ----
        audit(page, 'audit-halloweenmath-math-cloud-symbol-notation', 'pop-hwmmathcloud317-audit',
              BASE + '$a \\mathcloud b$ and $c ☁ d$ and $e mathcloud f$ and $g halloweenmath math cloud symbol h$\\n'
              '% $c ☁ d$\n'
              '\\end{document}\n',
              [('Unicode "☁" in math', 1), ('Spelled-out "mathcloud" in math', 1), ('Spelled-out "halloweenmath math cloud symbol" in math', 1)],
              BASE + '$a \\mathcloud b$ and $c \\mathwitch d$ and $e \\mathwitch f$\\n\\end{document}\\n',
              'audit marvosym mathcloud symbols')

        check('zero console errors', len(console_errors) == 0, str(console_errors))
        check('zero page errors', len(page_errors) == 0, str(page_errors))
        browser.close()

    failed = [r for r in results if not r[1]]
    print('\nSummary: %d/%d passed' % (len(results) - len(failed), len(results)))
    if failed:
        for name, _, detail in failed:
            print('FAILED:', name, detail)
        sys.exit(1)


if __name__ == '__main__':
    main()
