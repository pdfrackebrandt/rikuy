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







WAVE80 = [
    ('insert-angle', 'Insert Angle'),
    ('cycle-angle-at-caret', 'Cycle Angle Symbol at Caret'),
    ('audit-angle-notation', 'Audit Angle Notation'),
    ('insert-turnstile', 'Insert Turnstile'),
    ('cycle-turnstile-at-caret', 'Cycle Turnstile Relation at Caret'),
    ('audit-turnstile-notation', 'Audit Turnstile Notation'),
    ('insert-dagger', 'Insert Dagger'),
    ('cycle-dagger-at-caret', 'Cycle Dagger Symbol at Caret'),
    ('audit-dagger-notation', 'Audit Dagger Notation'),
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
        for cid, q in WAVE80:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 80 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 80 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 80 command', not any(n in ' '.join(bul) for _, n in WAVE80), str(bul[:6]))
        key(page, 'Escape', 120)

        MARK = '\\documentclass{article}\n\\begin{document}\nNote MARK here and $z = SELA + 1$.\n\\end{document}\n'

        # ---- 1. Insert Angle ----
        insert_cases(page, 'insert-angle', 'angle', '\\angle', MARK, 'SELA', '$z = \\angle + 1$.')

        # ---- 2. Cycle Angle Symbol at Caret ----
        ANG = '\\documentclass{article}\n\\begin{document}\n$\\angle ABC$ and $\\measuredangle$ and plain TXT.\n\\end{document}\n'
        ANG1 = ANG.replace('$\\angle ABC$', '$\\measuredangle ABC$').replace('\\begin{document}', '\\usepackage{amssymb}\n\\begin{document}')
        ANG2 = ANG1.replace('$\\measuredangle ABC$', '$\\sphericalangle ABC$')
        ANG3 = ANG1.replace('$\\measuredangle ABC$', '$\\angle ABC$')
        load_doc(page, ANG)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\angle ABC', 3)
        run_cmd(page, 'cycle-angle-at-caret')
        check('angle cycle: \\angle -> \\measuredangle adds \\usepackage{amssymb}', src(page) == ANG1, src(page))
        check('angle cycle: single undo reverts symbol and package together', undo_once(page, ANG), src(page))
        check('angle cycle: redo reapplies symbol and package', redo_once(page, ANG1), src(page))
        run_cmd(page, 'cycle-angle-at-caret')
        check('angle cycle: \\measuredangle -> \\sphericalangle, no duplicate package', src(page) == ANG2, src(page))
        run_cmd(page, 'cycle-angle-at-caret')
        check('angle cycle: \\sphericalangle -> \\angle', src(page) == ANG3, src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-angle-at-caret')
        check('angle cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Angle Notation ----
        audit(page, 'audit-angle-notation', 'pop-angle80-audit',
              '\\documentclass{article}\n\\begin{document}\n'
              '$\\angle ABC$ and $/_ DEF$ and $G <) H$ and $∡ x$ and $y = angle z$ and $a < b$\n'
              '% $/_ DEF$ and $∡ x$\n'
              '\\end{document}\n',
              [('ASCII "/_" used as an angle', 1), ('ASCII "<)" used as an angle', 1), ('Unicode "∡" in math', 1), ('Spelled-out "angle" in math', 1)],
              '\\documentclass{article}\n\\begin{document}\n$\\angle ABC$ and $a < b$ and $\\measuredangle x$.\n\\end{document}\n',
              'audit angle')

        # ---- 4. Insert Turnstile ----
        insert_cases(page, 'insert-turnstile', 'turnstile', '\\vdash', MARK, 'SELA', '$z = \\vdash + 1$.')

        # ---- 5. Cycle Turnstile Relation at Caret ----
        cycle(page, 'cycle-turnstile-at-caret',
              '\\documentclass{article}\n\\begin{document}\n$T \\vdash p$ and $\\dashv$ and plain TXT.\n\\end{document}\n',
              '\\vdash p', 3, ['$T \\dashv p$', '$T \\models p$', '$T \\vdash p$'], 'turnstile cycle', 'caret')

        # ---- 6. Audit Turnstile Notation ----
        audit(page, 'audit-turnstile-notation', 'pop-turnstile80-audit',
              '\\documentclass{article}\n\\begin{document}\n'
              '$T \\vdash p$ and $T |- q$ and $r -| s$ and $M |= u$ and $⊢ v$ and $w = models x$ and $|y|$ and $|-| z$\n'
              '% $T |- q$ and $⊢ v$\n'
              '\\end{document}\n',
              [('ASCII "|-" used as a turnstile', 1), ('ASCII "-|" used as a turnstile', 1), ('ASCII "|=" used as a turnstile', 1), ('Unicode "⊢" in math', 1), ('Spelled-out "models" in math', 1)],
              '\\documentclass{article}\n\\begin{document}\n$T \\vdash p$ and $|y|$ and $|-| z$ and $\\models q$.\n\\end{document}\n',
              'audit turnstile')

        # ---- 7. Insert Dagger ----
        insert_cases(page, 'insert-dagger', 'dagger', '\\dagger', MARK, 'SELA', '$z = \\dagger + 1$.')

        # ---- 8. Cycle Dagger Symbol at Caret ----
        cycle(page, 'cycle-dagger-at-caret',
              '\\documentclass{article}\n\\begin{document}\n$x^{\\dagger}$ and $\\ddagger$ and plain TXT.\n\\end{document}\n',
              '\\dagger', 3, ['$x^{\\ddagger}$', '$x^{\\dagger}$', '$x^{\\ddagger}$'], 'dagger cycle', 'caret')
        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$x^{\\dag}$ and $\\ddag$ and plain TXT.\n\\end{document}\n')
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\dag}', 2)
        run_cmd(page, 'cycle-dagger-at-caret')
        check('dagger cycle: short \\dag keeps its spelling (\\ddag)', '$x^{\\ddag}$' in src(page), src(page))
        src_mode_caret(page, '\\ddag$', 2)
        run_cmd(page, 'cycle-dagger-at-caret')
        check('dagger cycle: short \\ddag keeps its spelling (\\dag)', '$x^{\\ddag}$' in src(page) and '$\\dag$' in src(page), src(page))
        close_src_pane(page)

        # ---- 9. Audit Dagger Notation ----
        audit(page, 'audit-dagger-notation', 'pop-dagger80-audit',
              '\\documentclass{article}\n\\begin{document}\n'
              '$x^{\\dagger}$ and $\\beta^{+}$ and $y^{++}$ and $z^†$ and $w = dagger v$ and $x^{+1}$ and $a + b$\n'
              '% $\\beta^{+}$ and $z^†$\n'
              '\\end{document}\n',
              [('Raised ASCII "+" used as a dagger mark', 1), ('Raised ASCII "++" used as a dagger mark', 1), ('Unicode "†" in math', 1), ('Spelled-out "dagger" in math', 1)],
              '\\documentclass{article}\n\\begin{document}\n$x^{\\dagger}$ and $x^{+1}$ and $a + b$ and $\\ddagger$.\n\\end{document}\n',
              'audit dagger')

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
