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









WAVE106 = [
    ('insert-nshortmid-relation', 'Insert Negated Short Mid Relation'),
    ('cycle-nshortmid-relation-at-caret', 'Cycle Negated Short Mid Relation at Caret'),
    ('audit-nshortmid-relation-notation', 'Audit Negated Short Mid Relation Notation'),
    ('insert-nshortparallel-relation', 'Insert Negated Short Parallel Relation'),
    ('cycle-nshortparallel-relation-at-caret', 'Cycle Negated Short Parallel Relation at Caret'),
    ('audit-nshortparallel-relation-notation', 'Audit Negated Short Parallel Relation Notation'),
    ('insert-nshort-relation-pair', 'Insert Negated Short Relation Pair'),
    ('cycle-nshort-relation-family-at-caret', 'Cycle Negated Short Relation Family at Caret'),
    ('audit-nshort-relation-family-notation', 'Audit Negated Short Relation Family Notation'),
]
def close_src_pane(page):
    if src_pane_open(page):
        key(page, 'Control+Alt+\\', 400)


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
        for cid, q in WAVE106:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 106 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 106 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 106 command', not any(n in ' '.join(bul) for _, n in WAVE106), str(bul[:6]))
        key(page, 'Escape', 120)

        MARK = '\\documentclass{article}\n\\begin{document}\nNote MARK here and $z = SELA + 1$.\n\\end{document}\n'
        BASE = '\\documentclass{article}\n\\begin{document}\n'
        AMS = '\\usepackage{amssymb}\n\\begin{document}'
        MISS = ['\\shortmid', '\\shortparallel', '\\mid$', '\\nparallel']

        def insert_with_ams(cid, sym, label):
            insert_cases(page, cid, label, sym, MARK, 'SELA', '$z = ' + sym + ' + 1$.')
            load_doc(page, MARK)
            settle(page, 300)
            put(page, 'MARK', 4)
            run_cmd(page, cid)
            C1 = MARK.replace('MARK', 'MARK$' + sym + '$').replace('\\begin{document}', AMS)
            check(label + ' insert: adds \\usepackage{amssymb}', src(page) == C1, src(page))
            check(label + ' insert: single undo reverts symbol and package together', undo_once(page, MARK), src(page))

        # ---- 1. Insert Negated Short Mid Relation ----
        insert_with_ams('insert-nshortmid-relation', '\\nshortmid', 'negated short mid relation')

        # ---- 2. Cycle Negated Short Mid Relation at Caret ----
        SM = BASE + '$a \\nshortmid b$ and $\\shortmid$ and $\\shortparallel$ and $\\mid$ and $\\nparallel$ and plain TXT.\n\\end{document}\n'
        SMA = SM.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-nshortmid-relation-at-caret', SM, [
            SMA.replace('$a \\nshortmid b$', '$a \\nshortparallel b$'),
            SMA,
        ], '\\nshortmid b', 'negated short mid relation cycle', miss=MISS)

        # ---- 3. Audit Negated Short Mid Relation Notation ----
        audit(page, 'audit-nshortmid-relation-notation', 'pop-nshortmid106-audit',
              BASE + '$a \\nshortmid b$ and $c nshortmid d$ and $e nshort mid f$ and $g not short mid h$ and $i nshortparallel j$\n'
              '% $c nshortmid d$\n'
              '\\end{document}\n',
              [('Spelled-out "nshortmid" in math', 1), ('Spelled-out "nshort mid" in math', 1), ('Spelled-out "not short mid" in math', 1)],
              BASE + '$a \\nshortmid b$ and $c \\nshortparallel d$ and $e \\shortmid f$\n\\end{document}\n',
              'audit negated short mid relations')

        # ---- 4. Insert Negated Short Parallel Relation ----
        insert_with_ams('insert-nshortparallel-relation', '\\nshortparallel', 'negated short parallel relation')

        # ---- 5. Cycle Negated Short Parallel Relation at Caret ----
        SP = BASE + '$a \\nshortparallel b$ and $\\shortmid$ and $\\shortparallel$ and $\\mid$ and $\\nparallel$ and plain TXT.\n\\end{document}\n'
        SPA = SP.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-nshortparallel-relation-at-caret', SP, [
            SPA.replace('$a \\nshortparallel b$', '$a \\nshortmid b$'),
            SPA,
        ], '\\nshortparallel b', 'negated short parallel relation cycle', miss=MISS)

        # ---- 6. Audit Negated Short Parallel Relation Notation ----
        audit(page, 'audit-nshortparallel-relation-notation', 'pop-nshortparallel106-audit',
              BASE + '$a \\nshortparallel b$ and $c nshortparallel d$ and $e nshort parallel f$ and $g negated short parallel h$ and $i nshortmid j$\n'
              '% $c nshortparallel d$\n'
              '\\end{document}\n',
              [('Spelled-out "nshortparallel" in math', 1), ('Spelled-out "nshort parallel" in math', 1), ('Spelled-out "negated short parallel" in math', 1)],
              BASE + '$a \\nshortparallel b$ and $c \\nshortmid d$ and $e \\shortparallel f$\n\\end{document}\n',
              'audit negated short parallel relations')

        # ---- 7. Insert Negated Short Relation Pair ----
        insert_with_ams('insert-nshort-relation-pair', '\\nshortmid \\nshortparallel', 'negated short relation pair')

        # ---- 8. Cycle Negated Short Relation Family at Caret ----
        SF = BASE + '$a \\nshortmid b$ and $\\shortmid$ and $\\shortparallel$ and $\\mid$ and $\\nparallel$ and plain TXT.\n\\end{document}\n'
        SFA = SF.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-nshort-relation-family-at-caret', SF, [
            SFA.replace('$a \\nshortmid b$', '$a \\nshortparallel b$'),
            SFA,
        ], '\\nshortmid b', 'negated short relation family cycle', miss=MISS)

        # ---- 9. Audit Negated Short Relation Family Notation ----
        audit(page, 'audit-nshort-relation-family-notation', 'pop-nshortfam106-audit',
              BASE + '$a \\nshortmid b$ and $c nshortmid d$ and $e nshortparallel f$ and $g not short parallel h$ and $i negated short mid j$\n'
              '% $c nshortmid d$\n'
              '\\end{document}\n',
              [('Spelled-out "nshortmid" in math', 1), ('Spelled-out "nshortparallel" in math', 1), ('Spelled-out "not short parallel" in math', 1), ('Spelled-out "negated short mid" in math', 1)],
              BASE + '$a \\nshortmid b$ and $c \\nshortparallel d$\n\\end{document}\n',
              'audit negated short relation family')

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
