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









WAVE90 = [
    ('insert-negated-left-arrow', 'Insert Negated Left Arrow'),
    ('cycle-negated-arrow-at-caret', 'Cycle Negated Arrow at Caret'),
    ('audit-negated-arrow-notation', 'Audit Negated Arrow Notation'),
    ('insert-left-circular-arrow', 'Insert Left Circular Arrow'),
    ('cycle-circular-arrow-at-caret', 'Cycle Circular Arrow at Caret'),
    ('audit-circular-arrow-notation', 'Audit Circular Arrow Notation'),
    ('insert-doteq', 'Insert Doteq'),
    ('cycle-dotted-bumpy-equality-at-caret', 'Cycle Dotted / Bumpy Equality at Caret'),
    ('audit-dotted-bumpy-equality-notation', 'Audit Dotted & Bumpy Equality Notation'),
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
        for cid, q in WAVE90:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 90 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 90 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 90 command', not any(n in ' '.join(bul) for _, n in WAVE90), str(bul[:6]))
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

        # ---- 1. Insert Negated Left Arrow ----
        insert_with_ams('insert-negated-left-arrow', '\\nleftarrow', 'negated left arrow')

        # ---- 2. Cycle Negated Arrow at Caret ----
        NA = BASE + '$a \\nleftarrow b$ and $\\nLeftarrow$ and $x \\leftarrow y$ and $\\nleftrightarrow$ and plain TXT.\n\\end{document}\n'
        NAA = NA.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-negated-arrow-at-caret', NA, [
            NAA.replace('$a \\nleftarrow b$', '$a \\nrightarrow b$'),
            NAA.replace('$a \\nleftarrow b$', '$a \\nleftrightarrow b$'),
            NAA,
        ], '\\nleftarrow b', 'negated arrow cycle', miss=['\\nLeftarrow', '\\leftarrow y'])

        # ---- 3. Audit Negated Arrow Notation ----
        audit(page, 'audit-negated-arrow-notation', 'pop-negarrow90-audit',
              BASE + '$a \\nleftarrow b$ and $c \u219a d$ and $e \u219b f$ and $g \u21ae h$ and $i nrightarrow j$ and $k negated arrow l$\n'
              '% $c \u219a d$\n'
              '\\end{document}\n',
              [('Unicode "\u219a" in math', 1), ('Unicode "\u219b" in math', 1), ('Unicode "\u21ae" in math', 1), ('Spelled-out "nrightarrow" in math', 1), ('Spelled-out "negated arrow" in math', 1)],
              BASE + '$a \\nleftarrow b$ and $c \\nrightarrow d$ and $\\nleftrightarrow$\n\\end{document}\n',
              'audit negated arrows')

        # ---- 4. Insert Left Circular Arrow ----
        insert_with_ams('insert-left-circular-arrow', '\\circlearrowleft', 'left circular arrow')

        # ---- 5. Cycle Circular Arrow at Caret ----
        CA = BASE + '$a \\circlearrowleft b$ and $\\curvearrowleft$ and $\\looparrowleft$ and plain TXT.\n\\end{document}\n'
        CAA = CA.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-circular-arrow-at-caret', CA, [
            CAA.replace('$a \\circlearrowleft b$', '$a \\circlearrowright b$'),
            CAA,
        ], '\\circlearrowleft b', 'circular arrow cycle', miss=['\\curvearrowleft', '\\looparrowleft'])

        # ---- 6. Audit Circular Arrow Notation ----
        audit(page, 'audit-circular-arrow-notation', 'pop-circarrow90-audit',
              BASE + '$a \\circlearrowleft b$ and $c \u21ba d$ and $e \u21bb f$ and $g circlearrowright h$ and $i circular arrow j$\n'
              '% $c \u21ba d$\n'
              '\\end{document}\n',
              [('Unicode "\u21ba" in math', 1), ('Unicode "\u21bb" in math', 1), ('Spelled-out "circlearrowright" in math', 1), ('Spelled-out "circular arrow" in math', 1)],
              BASE + '$a \\circlearrowleft b$ and $c \\circlearrowright d$\n\\end{document}\n',
              'audit circular arrows')

        # ---- 7. Insert Doteq ----
        insert_cases(page, 'insert-doteq', 'doteq', '\\doteq', MARK, 'SELA', '$z = \\doteq + 1$.')
        load_doc(page, MARK)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-doteq')
        check('doteq insert: kernel symbol, no \\usepackage{amssymb} added', src(page) == MARK.replace('MARK', 'MARK$\\doteq$'), src(page))
        check('doteq insert: single undo restores original', undo_once(page, MARK), src(page))

        # ---- 8. Cycle Dotted / Bumpy Equality at Caret ----
        BE = BASE + '$a \\doteq b$ and $\\triangleq$ and $\\doteqdot$ and $\\approx$ and plain TXT.\n\\end{document}\n'
        BEA = BE.replace('\\begin{document}', AMS)
        cid = 'cycle-dotted-bumpy-equality-at-caret'
        load_doc(page, BE)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\doteq b', 2)
        run_cmd(page, cid)
        BE1 = BEA.replace('$a \\doteq b$', '$a \\bumpeq b$')
        check('bumpy equality cycle: step 1 -> \\bumpeq adds \\usepackage{amssymb}', src(page) == BE1, src(page))
        check('bumpy equality cycle: single undo reverts symbol and package together', undo_once(page, BE), src(page))
        check('bumpy equality cycle: redo reapplies', redo_once(page, BE1), src(page))
        run_cmd(page, cid)
        BE2 = BEA.replace('$a \\doteq b$', '$a \\Bumpeq b$')
        check('bumpy equality cycle: step 2 -> \\Bumpeq, no second amssymb', src(page) == BE2 and src(page).count('amssymb') == 1, src(page))
        check('bumpy equality cycle: single undo reverts exactly one step', undo_once(page, BE1), src(page))
        run_cmd(page, cid)
        run_cmd(page, cid)
        check('bumpy equality cycle: step 3 -> \\doteq, no second amssymb', src(page) == BEA and src(page).count('amssymb') == 1, src(page))
        check('bumpy equality cycle: single undo reverts exactly one step', undo_once(page, BE2), src(page))
        # \Bumpeq -> \doteq does not need amssymb
        BQ = BE.replace('\\doteq b', '\\Bumpeq b')
        load_doc(page, BQ)
        settle(page, 300)
        src_mode_caret(page, '\\Bumpeq b', 2)
        run_cmd(page, cid)
        check('bumpy equality cycle: \\Bumpeq -> \\doteq adds no amssymb (kernel symbol)', src(page) == BE, src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, cid)
        check('bumpy equality cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        for mn in ['\\triangleq', '\\doteqdot', '\\approx']:
            before = src(page)
            src_mode_caret(page, mn, 2)
            run_cmd(page, cid)
            check('bumpy equality cycle: ' + mn + ' is left alone', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 9. Audit Dotted & Bumpy Equality Notation ----
        audit(page, 'audit-dotted-bumpy-equality-notation', 'pop-bumpeq90-audit',
              BASE + '$a \\doteq b$ and $c \u2250 d$ and $e \u224f f$ and $g \u224e h$ and $i bumpeq j$ and $k bumpy equal l$\n'
              '% $c \u2250 d$\n'
              '\\end{document}\n',
              [('Unicode "\u2250" in math', 1), ('Unicode "\u224f" in math', 1), ('Unicode "\u224e" in math', 1), ('Spelled-out "bumpeq" in math', 1), ('Spelled-out "bumpy equal" in math', 1)],
              BASE + '$a \\doteq b$ and $c \\bumpeq d$ and $\\Bumpeq$\n\\end{document}\n',
              'audit dotted & bumpy equality')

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
