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


def key(page, chord, wait_ms=233):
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
    settle(page, 233)


def select_range(page, needle, f='main.tex'):
    page.evaluate("""([f, needle]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, selA: i, selB: i + needle.length }, true);
    }""", [f, needle])
    settle(page, 233)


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
    settle(page, 233)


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
    settle(page, 233)


def close_pops(page):
    key(page, 'Escape', 120)


def src_pane_open(page):
    return page.evaluate("() => !!document.querySelector('#srcpane') && getComputedStyle(document.querySelector('#srcpane')).display !== 'none'")






def open_src_pane(page):
    if not src_pane_open(page):
        key(page, 'Control+Alt+\\', 500)









WAVE233 = [
    ('insert-textcomp-guarani-symbol', 'Insert Textcomp Guarani Symbol'),
    ('cycle-textcomp-guarani-symbol-at-caret', 'Cycle Textcomp Guarani Symbol at Caret'),
    ('audit-textcomp-guarani-symbol-notation', 'Audit Textcomp Guarani Symbol Notation'),
    ('insert-textcomp-colon-sign-symbol', 'Insert Textcomp Colon Sign Symbol'),
    ('cycle-textcomp-colon-sign-symbol-at-caret', 'Cycle Textcomp Colon Sign Symbol at Caret'),
    ('audit-textcomp-colon-sign-symbol-notation', 'Audit Textcomp Colon Sign Symbol Notation'),
    ('insert-textcomp-discount-symbol', 'Insert Textcomp Discount Symbol'),
    ('cycle-textcomp-discount-symbol-at-caret', 'Cycle Textcomp Discount Symbol at Caret'),
    ('audit-textcomp-discount-symbol-notation', 'Audit Textcomp Discount Symbol Notation'),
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


def style_cycle(page, cid, doc, doc_bold, needle, bold_needle, label, miss_needle=None):
    load_doc(page, doc)
    settle(page, 300)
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
    settle(page, 300)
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
        load_doc(page, '\\documentclass{article}\n\\begin{document}\nHtextcolonmonetaryo world.\n\\end{document}\n')
        settle(page, 300)
        found_all, zero_keys, tm_details = True, True, []
        for cid, q in WAVE233:
            key(page, 'Alt+q', 233)
            page.keyboard.type(q)
            settle(page, 300)
            hit = page.evaluate("""(expected) => {
                const rows = [...document.querySelectorAll('#ttextcolonmonetaryme-pop .tm-row, .pop-ttextcolonmonetaryme .tm-row, .tm-item, [role=option]')];
                const row = rows.find(r => r.textContent.includes(expected));
                if (!row) return { found: false, keyBadge: '' };
                const k = row.querySelector('.tm-key, kbd, .key');
                return { found: true, keyBadge: k ? k.textContent.trim() : '' };
            }""", q)
            found_all = found_all and hit['found']
            zero_keys = zero_keys and not hit['keyBadge']
            tm_details.append((q, hit))
            key(page, 'Escape', 120)
        check('Tell Me (Alt+Q) discovers all 9 Wave 233 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 233 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 233)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#ttextcolonmonetaryme-pop .tm-row, .pop-ttextcolonmonetaryme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 233 command', not any(n in ' '.join(bul) for _, n in WAVE233), str(bul[:6]))
        key(page, 'Escape', 120)


        MARK = '\\documentclass{article}\n\\begin{document}\nNote MARK here and $z = SELA + 1$.\n\\end{document}\n'
        BASE = '\\documentclass{article}\n\\begin{document}\n'
        AMS = '\\usepackage{amssymb}\n\\begin{document}'

        def insert_with_ams(cid, sym, label):
            insert_cases(page, cid, label, sym, MARK, 'SELA', '$z = ' + sym + ' + 1$.')
            load_doc(page, MARK)
            settle(page, 300)
            put(page, 'MARK', 4)
            run_cmd(page, cid)
            C1 = MARK.replace('MARK', 'MARK$' + sym + '$').replace('\\begin{document}', AMS)
            check(label + ' insert: adds \\usepackage{amssymb}', src(page) == C1, src(page))
            check(label + ' insert: single undo reverts symbol and package together', undo_once(page, MARK), src(page))

        # ---- 1. Insert Textcomp Guarani Symbol ----
        insert_with_ams('insert-textcomp-guarani-symbol', '\\textguarani', 'marvosym textguarani symbol')

        # ---- 2. Cycle Textcomp Guarani Symbol at Caret ----
        D0 = BASE + '$a \\textguarani b$ and $\\textcurrency$ and $\\textdiscount$ and plain TXT.\n\\end{document}\n'
        D0A = D0.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-textcomp-guarani-symbol-at-caret', D0, [
            D0A.replace('$a \\textguarani b$', '$a \\textcurrency b$'),
            D0A,
        ], '\\textguarani b', 'marvosym textguarani symbol cycle', miss=['$\\textdiscount$'])
        E0 = BASE + '$a \\textcurrency b$ and plain TXT.\n\\end{document}\n'
        load_doc(page, E0)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\textcurrency b', 2)
        run_cmd(page, 'cycle-textcomp-guarani-symbol-at-caret')
        check('marvosym textguarani symbol cycle: \\textcurrency -> \\textguarani adds \\usepackage{amssymb}', src(page) == E0.replace('$a \\textcurrency b$', '$a \\textguarani b$').replace('\\begin{document}', AMS), src(page))
        check('marvosym textguarani symbol cycle: single undo reverts symbol and package together', undo_once(page, E0), src(page))
        close_src_pane(page)

        # ---- 3. Audit Textcomp Guarani Symbol Notation ----
        audit(page, 'audit-textcomp-guarani-symbol-notation', 'pop-textguarani233-audit',
              BASE + '$a \\textguarani b$ and $c ₲ d$ and $e textguarani f$ and $g textcomp guarani symbol h$\\n'
              '% $c ₲ d$\n'
              '\\end{document}\n',
              [('Unicode "₲" in math', 1), ('Spelled-out "textguarani" in math', 1), ('Spelled-out "textcomp guarani symbol" in math', 1)],
              BASE + '$a \\textguarani b$ and $c \\textcurrency d$ and $e \\textcurrency f$\\n\\end{document}\\n',
              'audit marvosym textguarani symbols')

        # ---- 4. Insert Textcomp Colon Sign Symbol ----
        insert_with_ams('insert-textcomp-colon-sign-symbol', '\\textcolonmonetary', 'marvosym textcolonmonetary symbol')

        # ---- 5. Cycle Textcomp Colon Sign Symbol at Caret ----
        D3 = BASE + '$a \\textcolonmonetary b$ and $\\textcent$ and $\\textdiscount$ and plain TXT.\n\\end{document}\n'
        D3A = D3.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-textcomp-colon-sign-symbol-at-caret', D3, [
            D3A.replace('$a \\textcolonmonetary b$', '$a \\textcent b$'),
            D3A,
        ], '\\textcolonmonetary b', 'marvosym textcolonmonetary symbol cycle', miss=['$\\textdiscount$'])
        E3 = BASE + '$a \\textcent b$ and plain TXT.\n\\end{document}\n'
        load_doc(page, E3)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\textcent b', 2)
        run_cmd(page, 'cycle-textcomp-colon-sign-symbol-at-caret')
        check('marvosym textcolonmonetary symbol cycle: \\textcent -> \\textcolonmonetary adds \\usepackage{amssymb}', src(page) == E3.replace('$a \\textcent b$', '$a \\textcolonmonetary b$').replace('\\begin{document}', AMS), src(page))
        check('marvosym textcolonmonetary symbol cycle: single undo reverts symbol and package together', undo_once(page, E3), src(page))
        close_src_pane(page)

        # ---- 6. Audit Textcomp Colon Sign Symbol Notation ----
        audit(page, 'audit-textcomp-colon-sign-symbol-notation', 'pop-textcolonmonetary233-audit',
              BASE + '$a \\textcolonmonetary b$ and $c ₡ d$ and $e textcolonmonetary f$ and $g textcomp colon sign symbol h$\\n'
              '% $c ₡ d$\n'
              '\\end{document}\n',
              [('Unicode "₡" in math', 1), ('Spelled-out "textcolonmonetary" in math', 1), ('Spelled-out "textcomp colon sign symbol" in math', 1)],
              BASE + '$a \\textcolonmonetary b$ and $c \\textcent d$ and $e \\textcent f$\\n\\end{document}\\n',
              'audit marvosym textcolonmonetary symbols')

        # ---- 7. Insert Textcomp Discount Symbol ----
        insert_with_ams('insert-textcomp-discount-symbol', '\\textdiscount', 'marvosym textdiscount symbol')

        # ---- 8. Cycle Textcomp Discount Symbol at Caret ----
        D6 = BASE + '$a \\textdiscount b$ and $\\textguarani$ and $\\%$ and plain TXT.\n\\end{document}\n'
        D6A = D6.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-textcomp-discount-symbol-at-caret', D6, [
            D6A.replace('$a \\textdiscount b$', '$a \\% b$'),
            D6A,
        ], '\\textdiscount b', 'marvosym textdiscount symbol cycle', miss=['$\\textguarani$'])
        E6 = BASE + '$a \\% b$ and plain TXT.\n\\end{document}\n'
        load_doc(page, E6)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\% b', 2)
        run_cmd(page, 'cycle-textcomp-discount-symbol-at-caret')
        check('marvosym textdiscount symbol cycle: \\% -> \\textdiscount adds \\usepackage{amssymb}', src(page) == E6.replace('$a \\% b$', '$a \\textdiscount b$').replace('\\begin{document}', AMS), src(page))
        check('marvosym textdiscount symbol cycle: single undo reverts symbol and package together', undo_once(page, E6), src(page))
        close_src_pane(page)

        # ---- 9. Audit Textcomp Discount Symbol Notation ----
        audit(page, 'audit-textcomp-discount-symbol-notation', 'pop-textdiscount233-audit',
              BASE + '$a \\textdiscount b$ and $c ⁒ d$ and $e textdiscount f$ and $g textcomp discount symbol h$\\n'
              '% $c ⁒ d$\n'
              '\\end{document}\n',
              [('Unicode "⁒" in math', 1), ('Spelled-out "textdiscount" in math', 1), ('Spelled-out "textcomp discount symbol" in math', 1)],
              BASE + '$a \\textdiscount b$ and $c \\% d$ and $e \\% f$\\n\\end{document}\\n',
              'audit marvosym textdiscount symbols')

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
