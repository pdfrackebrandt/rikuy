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









WAVE109 = [
    ('insert-thicksim-relation', 'Insert Thick Similar Relation'),
    ('cycle-thicksim-relation-at-caret', 'Cycle Thick Similarity Relation at Caret'),
    ('audit-thicksim-relation-notation', 'Audit Thick Similarity Relation Notation'),
    ('insert-thickapprox-relation', 'Insert Thick Approx Relation'),
    ('cycle-thickapprox-relation-at-caret', 'Cycle Thick Approx / Not-Approx Relation at Caret'),
    ('audit-thickapprox-relation-notation', 'Audit Thick Approx & Not-Approx Relation Notation'),
    ('insert-napprox-relation', 'Insert Not-Approx Relation'),
    ('cycle-thicksim-family-relation-at-caret', 'Cycle Thick Similarity Family Relation at Caret'),
    ('audit-thicksim-family-relation-notation', 'Audit Thick Similarity Family Relation Notation'),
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
        for cid, q in WAVE109:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 109 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 109 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 109 command', not any(n in ' '.join(bul) for _, n in WAVE109), str(bul[:6]))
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

        # ---- 1. Insert Thick Similar Relation ----
        insert_with_ams('insert-thicksim-relation', '\\thicksim', 'thick similar relation')

        # ---- 2. Cycle Thick Similarity Relation at Caret ----
        TS = BASE + '$a \\thicksim b$ and $\\napprox$ and $\\sim$ and $\\approx$ and $\\backsim$ and plain TXT.\n\\end{document}\n'
        TSA = TS.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-thicksim-relation-at-caret', TS, [
            TSA.replace('$a \\thicksim b$', '$a \\thickapprox b$'),
            TSA,
        ], '\\thicksim b', 'thick similarity relation cycle', miss=['$\\napprox$', '$\\sim$', '$\\approx$', '\\backsim'])

        # ---- 3. Audit Thick Similarity Relation Notation ----
        audit(page, 'audit-thicksim-relation-notation', 'pop-thicksim109-audit',
              BASE + '$a \\thicksim b$ and $c thicksim d$ and $e thickapprox f$ and $g napprox h$\n'
              '% $c thicksim d$\n'
              '\\end{document}\n',
              [('Spelled-out "thicksim" in math', 1), ('Spelled-out "thickapprox" in math', 1)],
              BASE + '$a \\thicksim b$ and $c \\thickapprox d$ and $e napprox f$\n\\end{document}\n',
              'audit thick similarity relations')

        # ---- 4. Insert Thick Approx Relation ----
        insert_with_ams('insert-thickapprox-relation', '\\thickapprox', 'thick approx relation')

        # ---- 5. Cycle Thick Approx / Not-Approx Relation at Caret ----
        TA = BASE + '$a \\thickapprox b$ and $\\thicksim$ and $\\approx$ and $\\lnapprox$ and $\\backsim$ and plain TXT.\n\\end{document}\n'
        TAA = TA.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-thickapprox-relation-at-caret', TA, [
            TAA.replace('$a \\thickapprox b$', '$a \\napprox b$'),
            TAA,
        ], '\\thickapprox b', 'thick approx / not-approx relation cycle', miss=['$\\thicksim$', '$\\approx$', '\\lnapprox', '\\backsim'])

        # ---- 6. Audit Thick Approx & Not-Approx Relation Notation ----
        audit(page, 'audit-thickapprox-relation-notation', 'pop-thickapprox109-audit',
              BASE + '$a \\napprox b$ and $c \u2249 d$ and $e thickapprox f$ and $g napprox h$ and $i lnapprox j$\n'
              '% $c \u2249 d$\n'
              '\\end{document}\n',
              [('Unicode "\u2249" in math', 1), ('Spelled-out "thickapprox" in math', 1), ('Spelled-out "napprox" in math', 1)],
              BASE + '$a \\napprox b$ and $c \\thickapprox d$ and $e lnapprox f$\n\\end{document}\n',
              'audit thick approx & not-approx relations')

        # ---- 7. Insert Not-Approx Relation ----
        insert_with_ams('insert-napprox-relation', '\\napprox', 'not-approx relation')

        # ---- 8. Cycle Thick Similarity Family Relation at Caret ----
        TF = BASE + '$a \\thicksim b$ and $\\sim$ and $\\approx$ and $\\eqsim$ and $\\lesssim$ and plain TXT.\n\\end{document}\n'
        TFA = TF.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-thicksim-family-relation-at-caret', TF, [
            TFA.replace('$a \\thicksim b$', '$a \\thickapprox b$'),
            TFA.replace('$a \\thicksim b$', '$a \\napprox b$'),
            TFA,
        ], '\\thicksim b', 'thick similarity family relation cycle', miss=['$\\sim$', '$\\approx$', '\\eqsim', '\\lesssim'])

        # ---- 9. Audit Thick Similarity Family Relation Notation ----
        audit(page, 'audit-thicksim-family-relation-notation', 'pop-thicksimfam109-audit',
              BASE + '$a \\thicksim b$ and $c \u2249 d$ and $e thicksim f$ and $g napprox h$ and $i thickapprox j$ and $k gnapprox l$\n'
              '% $c \u2249 d$\n'
              '\\end{document}\n',
              [('Unicode "\u2249" in math', 1), ('Spelled-out "thicksim" in math', 1), ('Spelled-out "napprox" in math', 1), ('Spelled-out "thickapprox" in math', 1)],
              BASE + '$a \\thicksim b$ and $c \\napprox d$ and $e \\thickapprox f$ and $g gnapprox h$\n\\end{document}\n',
              'audit thick similarity family relations')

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
