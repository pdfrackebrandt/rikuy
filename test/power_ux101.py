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









WAVE101 = [
    ('insert-precneqq-relation', 'Insert Precedes-Not-Equal Relation'),
    ('cycle-precneqq-relation-at-caret', 'Cycle Precedence / Succession Not-Equal Relation at Caret'),
    ('audit-precneqq-relation-notation', 'Audit Precedence / Succession Not-Equal Relation Notation'),
    ('insert-lnsim-relation', 'Insert Less-Not-Similar Relation'),
    ('cycle-lnsim-relation-at-caret', 'Cycle Less / Greater Not-Similar Relation at Caret'),
    ('audit-lnsim-relation-notation', 'Audit Less / Greater Not-Similar Relation Notation'),
    ('insert-nlesssim-relation', 'Insert Not-Less-Similar Relation'),
    ('cycle-nlesssim-relation-at-caret', 'Cycle Not Less / Greater Similar Relation at Caret'),
    ('audit-nlesssim-relation-notation', 'Audit Not Less / Greater Similar Relation Notation'),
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
        load_doc(page, '\\documentclass{article}\n\\begin{document}\nHello world.\n\\end{document}\n')
        settle(page, 300)
        found_all, zero_keys, tm_details = True, True, []
        for cid, q in WAVE101:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 101 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 101 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 101 command', not any(n in ' '.join(bul) for _, n in WAVE101), str(bul[:6]))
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

        # ---- 1. Insert Precedes-Not-Equal Relation ----
        insert_with_ams('insert-precneqq-relation', '\\precneqq', 'precedes-not-equal relation')

        # ---- 2. Cycle Precedence / Succession Not-Equal Relation at Caret ----
        PN = BASE + '$a \\precneqq b$ and $\\prec$ and $\\preceq$ and $\\precsim$ and $\\preccurlyeq$ and plain TXT.\n\\end{document}\n'
        PNA = PN.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-precneqq-relation-at-caret', PN, [
            PNA.replace('$a \\precneqq b$', '$a \\succneqq b$'),
            PNA,
        ], '\\precneqq b', 'precedence / succession not-equal relation cycle', miss=['$\\prec$', '\\preceq', '\\precsim', '\\preccurlyeq'])

        # ---- 3. Audit Precedence / Succession Not-Equal Relation Notation ----
        audit(page, 'audit-precneqq-relation-notation', 'pop-precneqq101-audit',
              BASE + '$a \\precneqq b$ and $c ⪵ d$ and $e ⪶ f$ and $g precneqq h$ and $i succneqq j$\n'
              '% $c ⪵ d$\n'
              '\\end{document}\n',
              [('Unicode "⪵" in math', 1), ('Unicode "⪶" in math', 1), ('Spelled-out "precneqq" in math', 1), ('Spelled-out "succneqq" in math', 1)],
              BASE + '$a \\precneqq b$ and $c \\succneqq d$ and $e \\prec f$\n\\end{document}\n',
              'audit precedence / succession not-equal relations')

        # ---- 4. Insert Less-Not-Similar Relation ----
        insert_with_ams('insert-lnsim-relation', '\\lnsim', 'less-not-similar relation')

        # ---- 5. Cycle Less / Greater Not-Similar Relation at Caret ----
        LN = BASE + '$a \\lnsim b$ and $\\lesssim$ and $\\gtrsim$ and $\\lessapprox$ and $\\nlesssim$ and plain TXT.\n\\end{document}\n'
        LNA = LN.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-lnsim-relation-at-caret', LN, [
            LNA.replace('$a \\lnsim b$', '$a \\gnsim b$'),
            LNA,
        ], '\\lnsim b', 'less / greater not-similar relation cycle', miss=['\\lesssim', '\\gtrsim', '\\lessapprox', '\\nlesssim'])

        # ---- 6. Audit Less / Greater Not-Similar Relation Notation ----
        audit(page, 'audit-lnsim-relation-notation', 'pop-lnsim101-audit',
              BASE + '$a \\lnsim b$ and $c ⋦ d$ and $e ⋧ f$ and $g lnsim h$ and $i gnsim j$\n'
              '% $c ⋦ d$\n'
              '\\end{document}\n',
              [('Unicode "⋦" in math', 1), ('Unicode "⋧" in math', 1), ('Spelled-out "lnsim" in math', 1), ('Spelled-out "gnsim" in math', 1)],
              BASE + '$a \\lnsim b$ and $c \\gnsim d$ and $e \\lesssim f$\n\\end{document}\n',
              'audit less / greater not-similar relations')

        # ---- 7. Insert Not-Less-Similar Relation ----
        insert_with_ams('insert-nlesssim-relation', '\\nlesssim', 'not-less-similar relation')

        # ---- 8. Cycle Not Less / Greater Similar Relation at Caret ----
        NL = BASE + '$a \\nlesssim b$ and $\\lesssim$ and $\\gtrsim$ and $\\lnsim$ and $\\gnsim$ and plain TXT.\n\\end{document}\n'
        NLA = NL.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-nlesssim-relation-at-caret', NL, [
            NLA.replace('$a \\nlesssim b$', '$a \\ngtrsim b$'),
            NLA,
        ], '\\nlesssim b', 'not less / greater similar relation cycle', miss=['$\\lesssim$', '$\\gtrsim$', '\\lnsim', '\\gnsim'])

        # ---- 9. Audit Not Less / Greater Similar Relation Notation ----
        audit(page, 'audit-nlesssim-relation-notation', 'pop-nlesssim101-audit',
              BASE + '$a \\nlesssim b$ and $c ≴ d$ and $e ≵ f$ and $g nlesssim h$ and $i ngtrsim j$\n'
              '% $c ≴ d$\n'
              '\\end{document}\n',
              [('Unicode "≴" in math', 1), ('Unicode "≵" in math', 1), ('Spelled-out "nlesssim" in math', 1), ('Spelled-out "ngtrsim" in math', 1)],
              BASE + '$a \\nlesssim b$ and $c \\ngtrsim d$ and $e \\lesssim f$\n\\end{document}\n',
              'audit not less / greater similar relations')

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
