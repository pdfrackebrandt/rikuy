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


def key(page, chord, wait_ms=221):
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
    settle(page, 221)


def select_range(page, needle, f='main.tex'):
    page.evaluate("""([f, needle]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, selA: i, selB: i + needle.length }, true);
    }""", [f, needle])
    settle(page, 221)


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
    settle(page, 221)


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
    settle(page, 221)


def close_pops(page):
    key(page, 'Escape', 120)


def src_pane_open(page):
    return page.evaluate("() => !!document.querySelector('#srcpane') && getComputedStyle(document.querySelector('#srcpane')).display !== 'none'")






def open_src_pane(page):
    if not src_pane_open(page):
        key(page, 'Control+Alt+\\', 500)









WAVE221 = [
    ('insert-manfnt-quarter-circle-symbol', 'Insert Manfnt Quarter Circle Symbol'),
    ('cycle-manfnt-quarter-circle-symbol-at-caret', 'Cycle Manfnt Quarter Circle Symbol at Caret'),
    ('audit-manfnt-quarter-circle-symbol-notation', 'Audit Manfnt Quarter Circle Symbol Notation'),
    ('insert-manfnt-filled-quarter-circle-symbol', 'Insert Manfnt Filled Quarter Circle Symbol'),
    ('cycle-manfnt-filled-quarter-circle-symbol-at-caret', 'Cycle Manfnt Filled Quarter Circle Symbol at Caret'),
    ('audit-manfnt-filled-quarter-circle-symbol-notation', 'Audit Manfnt Filled Quarter Circle Symbol Notation'),
    ('insert-manfnt-quadrifolium-symbol', 'Insert Manfnt Quadrifolium Symbol'),
    ('cycle-manfnt-quadrifolium-symbol-at-caret', 'Cycle Manfnt Quadrifolium Symbol at Caret'),
    ('audit-manfnt-quadrifolium-symbol-notation', 'Audit Manfnt Quadrifolium Symbol Notation'),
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
        for cid, q in WAVE221:
            key(page, 'Alt+q', 221)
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 221 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 221 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 221)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 221 command', not any(n in ' '.join(bul) for _, n in WAVE221), str(bul[:6]))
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

        # ---- 1. Insert Manfnt Quarter Circle Symbol ----
        insert_with_ams('insert-manfnt-quarter-circle-symbol', '\\manquartercircle', 'marvosym manquartercircle symbol')

        # ---- 2. Cycle Manfnt Quarter Circle Symbol at Caret ----
        D0 = BASE + '$a \\manquartercircle b$ and $\\manfilledquartercircle$ and $\\manquadrifolium$ and plain TXT.\n\\end{document}\n'
        D0A = D0.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-manfnt-quarter-circle-symbol-at-caret', D0, [
            D0A.replace('$a \\manquartercircle b$', '$a \\manrotatedquartercircle b$'),
            D0A,
        ], '\\manquartercircle b', 'marvosym manquartercircle symbol cycle', miss=['$\\manfilledquartercircle$', '$\\manquadrifolium$'])
        E0 = BASE + '$a \\manrotatedquartercircle b$ and plain TXT.\n\\end{document}\n'
        load_doc(page, E0)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\manrotatedquartercircle b', 2)
        run_cmd(page, 'cycle-manfnt-quarter-circle-symbol-at-caret')
        check('marvosym manquartercircle symbol cycle: \\manrotatedquartercircle -> \\manquartercircle adds \\usepackage{amssymb}', src(page) == E0.replace('$a \\manrotatedquartercircle b$', '$a \\manquartercircle b$').replace('\\begin{document}', AMS), src(page))
        check('marvosym manquartercircle symbol cycle: single undo reverts symbol and package together', undo_once(page, E0), src(page))
        close_src_pane(page)

        # ---- 3. Audit Manfnt Quarter Circle Symbol Notation ----
        audit(page, 'audit-manfnt-quarter-circle-symbol-notation', 'pop-manquartercircle221-audit',
              BASE + '$a \\manquartercircle b$ and $c ◔ d$ and $e manquartercircle f$ and $g manfnt quarter circle symbol h$\\n'
              '% $c ◔ d$\n'
              '\\end{document}\n',
              [('Unicode "◔" in math', 1), ('Spelled-out "manquartercircle" in math', 1), ('Spelled-out "manfnt quarter circle symbol" in math', 1)],
              BASE + '$a \\manquartercircle b$ and $c \\manrotatedquartercircle d$ and $e \\manrotatedquartercircle f$\\n\\end{document}\\n',
              'audit marvosym manquartercircle symbols')

        # ---- 4. Insert Manfnt Filled Quarter Circle Symbol ----
        insert_with_ams('insert-manfnt-filled-quarter-circle-symbol', '\\manfilledquartercircle', 'marvosym manfilledquartercircle symbol')

        # ---- 5. Cycle Manfnt Filled Quarter Circle Symbol at Caret ----
        D3 = BASE + '$a \\manfilledquartercircle b$ and $\\manquartercircle$ and $\\manquadrifolium$ and $\\manrotatedquartercircle$ and plain TXT.\n\\end{document}\n'
        D3A = D3.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-manfnt-filled-quarter-circle-symbol-at-caret', D3, [
            D3A.replace('$a \\manfilledquartercircle b$', '$a \\manquartercircle b$'),
            D3A,
        ], '\\manfilledquartercircle b', 'marvosym manfilledquartercircle symbol cycle', miss=['$\\manrotatedquartercircle$', '$\\manquadrifolium$'])
        E3 = BASE + '$a \\manquartercircle b$ and plain TXT.\n\\end{document}\n'
        load_doc(page, E3)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\manquartercircle b', 2)
        run_cmd(page, 'cycle-manfnt-filled-quarter-circle-symbol-at-caret')
        check('marvosym manfilledquartercircle symbol cycle: \\manquartercircle -> \\manfilledquartercircle adds \\usepackage{amssymb}', src(page) == E3.replace('$a \\manquartercircle b$', '$a \\manfilledquartercircle b$').replace('\\begin{document}', AMS), src(page))
        check('marvosym manfilledquartercircle symbol cycle: single undo reverts symbol and package together', undo_once(page, E3), src(page))
        close_src_pane(page)

        # ---- 6. Audit Manfnt Filled Quarter Circle Symbol Notation ----
        audit(page, 'audit-manfnt-filled-quarter-circle-symbol-notation', 'pop-manfilledquartercircle221-audit',
              BASE + '$a \\manfilledquartercircle b$ and $c ◕ d$ and $e manfilledquartercircle f$ and $g manfnt filled quarter circle symbol h$\\n'
              '% $c ◕ d$\n'
              '\\end{document}\n',
              [('Unicode "◕" in math', 1), ('Spelled-out "manfilledquartercircle" in math', 1), ('Spelled-out "manfnt filled quarter circle symbol" in math', 1)],
              BASE + '$a \\manfilledquartercircle b$ and $c \\manquartercircle d$ and $e \\manquartercircle f$\\n\\end{document}\\n',
              'audit marvosym manfilledquartercircle symbols')

        # ---- 7. Insert Manfnt Quadrifolium Symbol ----
        insert_with_ams('insert-manfnt-quadrifolium-symbol', '\\manquadrifolium', 'marvosym manquadrifolium symbol')

        # ---- 8. Cycle Manfnt Quadrifolium Symbol at Caret ----
        D6 = BASE + '$a \\manquadrifolium b$ and $\\manquartercircle$ and $\\manfilledquartercircle$ and plain TXT.\n\\end{document}\n'
        D6A = D6.replace('\\begin{document}', AMS)
        ams_cycle(page, 'cycle-manfnt-quadrifolium-symbol-at-caret', D6, [
            D6A.replace('$a \\manquadrifolium b$', '$a \\manrotatedquadrifolium b$'),
            D6A,
        ], '\\manquadrifolium b', 'marvosym manquadrifolium symbol cycle', miss=['$\\manquartercircle$', '$\\manfilledquartercircle$'])
        E6 = BASE + '$a \\manrotatedquadrifolium b$ and plain TXT.\n\\end{document}\n'
        load_doc(page, E6)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\manrotatedquadrifolium b', 2)
        run_cmd(page, 'cycle-manfnt-quadrifolium-symbol-at-caret')
        check('marvosym manquadrifolium symbol cycle: \\manrotatedquadrifolium -> \\manquadrifolium adds \\usepackage{amssymb}', src(page) == E6.replace('$a \\manrotatedquadrifolium b$', '$a \\manquadrifolium b$').replace('\\begin{document}', AMS), src(page))
        check('marvosym manquadrifolium symbol cycle: single undo reverts symbol and package together', undo_once(page, E6), src(page))
        close_src_pane(page)

        # ---- 9. Audit Manfnt Quadrifolium Symbol Notation ----
        audit(page, 'audit-manfnt-quadrifolium-symbol-notation', 'pop-manquadrifolium221-audit',
              BASE + '$a \\manquadrifolium b$ and $c ❖ d$ and $e manquadrifolium f$ and $g manfnt quadrifolium symbol h$\\n'
              '% $c ❖ d$\n'
              '\\end{document}\n',
              [('Unicode "❖" in math', 1), ('Spelled-out "manquadrifolium" in math', 1), ('Spelled-out "manfnt quadrifolium symbol" in math', 1)],
              BASE + '$a \\manquadrifolium b$ and $c \\manrotatedquadrifolium d$ and $e \\manrotatedquadrifolium f$\\n\\end{document}\\n',
              'audit marvosym manquadrifolium symbols')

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
