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







WAVE83 = [
    ('insert-top-symbol', 'Insert Top Symbol'),
    ('cycle-topbot-at-caret', 'Cycle Top / Bottom Symbol at Caret'),
    ('audit-topbot-notation', 'Audit Top & Bottom Notation'),
    ('insert-division-sign', 'Insert Division Sign'),
    ('cycle-division-at-caret', 'Cycle Division Sign Style at Caret'),
    ('audit-division-notation', 'Audit Division Sign Notation'),
    ('insert-much-less', 'Insert Much-Less-Than'),
    ('cycle-muchcmp-at-caret', 'Cycle Much Less / Much Greater at Caret'),
    ('audit-muchcmp-notation', 'Audit Much Less & Much Greater Notation'),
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
        for cid, q in WAVE83:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 83 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 83 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 83 command', not any(n in ' '.join(bul) for _, n in WAVE83), str(bul[:6]))
        key(page, 'Escape', 120)


        MARK = '\\documentclass{article}\n\\begin{document}\nNote MARK here and $z = SELA + 1$.\n\\end{document}\n'
        BASE = '\\documentclass{article}\n\\begin{document}\n'

        # ---- 1. Insert Top Symbol ----
        insert_cases(page, 'insert-top-symbol', 'top symbol', '\\top', MARK, 'SELA', '$z = \\top + 1$.')

        # ---- 2. Cycle Top / Bottom Symbol at Caret ----
        cycle(page, 'cycle-topbot-at-caret', BASE + '$A^\\top B$ and $\\perp$ and plain TXT.\n\\end{document}\n',
              '\\top B', 2,
              ['$A^\\bot B$', '$A^\\top B$'],
              'top/bottom cycle', 'caret')

        # ---- 3. Audit Top & Bottom Notation ----
        audit(page, 'audit-topbot-notation', 'pop-topbot83-audit',
              BASE + '$A^\\top$ and $B^T$ and $C^{T}$ and $D \\top$ and $E ⊤$ and $F transposed$\n'
              '% $B^T$\n'
              '\\end{document}\n',
              [('Superscript "T" used as a transpose', 2), ('Unicode "⊤" in math', 1), ('Spelled-out "transposed" in math', 1)],
              BASE + '$A^{\\top}$ and $x^{T_0}$ and $a \\perp b$\n\\end{document}\n',
              'audit top/bottom')

        # ---- 4. Insert Division Sign ----
        insert_cases(page, 'insert-division-sign', 'division sign', '\\div', MARK, 'SELA', '$z = \\div + 1$.')

        # ---- 5. Cycle Division Sign Style at Caret ----
        DV = BASE + '$a \\div b$ and $c / d$ and plain TXT.\n\\end{document}\n'
        DV1 = DV.replace('$a \\div b$', '$a \\boldsymbol{\\div} b$').replace('\\begin{document}', '\\usepackage{amsmath}\n\\begin{document}')
        DV2 = DV1.replace('$a \\boldsymbol{\\div} b$', '$a \\mathbf{\\div} b$')
        load_doc(page, DV)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\div b', 2)
        run_cmd(page, 'cycle-division-at-caret')
        check('division cycle: \\div -> \\boldsymbol{\\div} adds \\usepackage{amsmath}', src(page) == DV1, src(page))
        check('division cycle: single undo reverts symbol and package together', undo_once(page, DV), src(page))
        check('division cycle: redo reapplies symbol and package', redo_once(page, DV1), src(page))
        run_cmd(page, 'cycle-division-at-caret')
        check('division cycle: \\boldsymbol{\\div} -> \\mathbf{\\div}', src(page) == DV2, src(page))
        run_cmd(page, 'cycle-division-at-caret')
        check('division cycle: \\mathbf{\\div} -> \\div', '$a \\div b$' in src(page), src(page))
        before = src(page)
        src_mode_caret(page, 'c / d', 3)
        run_cmd(page, 'cycle-division-at-caret')
        check('division cycle: a plain "/" is not a division sign, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-division-at-caret')
        check('division cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 6. Audit Division Sign Notation ----
        audit(page, 'audit-division-notation', 'pop-div83-audit',
              BASE + '$a \\div b$ and $6 ÷ 3$ and $x divided by y$ and $p / q$\n'
              '% $6 ÷ 3$\n'
              '\\end{document}\n',
              [('Unicode "÷" in math', 1), ('Spelled-out "divided by" in math', 1)],
              BASE + '$a \\div b$ and $p / q$ and \\frac{p}{q}\n\\end{document}\n',
              'audit division')

        # ---- 7. Insert Much-Less-Than ----
        insert_cases(page, 'insert-much-less', 'much less', '\\ll', MARK, 'SELA', '$z = \\ll + 1$.')

        # ---- 8. Cycle Much Less / Much Greater at Caret ----
        MC = BASE + '$a \\ll b$ and $c \\leq d$ and plain TXT.\n\\end{document}\n'
        MC1 = MC.replace('$a \\ll b$', '$a \\lll b$').replace('\\begin{document}', '\\usepackage{amssymb}\n\\begin{document}')
        MC2 = MC1.replace('$a \\lll b$', '$a \\gg b$')
        MC3 = MC1.replace('$a \\lll b$', '$a \\ggg b$')
        load_doc(page, MC)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\ll b', 2)
        run_cmd(page, 'cycle-muchcmp-at-caret')
        check('muchcmp cycle: \\ll -> \\lll adds \\usepackage{amssymb}', src(page) == MC1, src(page))
        check('muchcmp cycle: single undo reverts symbol and package together', undo_once(page, MC), src(page))
        check('muchcmp cycle: redo reapplies symbol and package', redo_once(page, MC1), src(page))
        src_mode_caret(page, '\\lll b', 2)
        run_cmd(page, 'cycle-muchcmp-at-caret')
        check('muchcmp cycle: \\lll -> \\gg', src(page) == MC2, src(page))
        src_mode_caret(page, '\\gg b', 2)
        run_cmd(page, 'cycle-muchcmp-at-caret')
        check('muchcmp cycle: \\gg -> \\ggg', src(page) == MC3, src(page))
        src_mode_caret(page, '\\ggg b', 2)
        run_cmd(page, 'cycle-muchcmp-at-caret')
        check('muchcmp cycle: \\ggg -> \\ll, package kept once', '$a \\ll b$' in src(page) and src(page).count('amssymb') == 1, src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-muchcmp-at-caret')
        check('muchcmp cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 9. Audit Much Less & Much Greater Notation ----
        audit(page, 'audit-muchcmp-notation', 'pop-muchcmp83-audit',
              BASE + '$a \\ll b$ and $c << d$ and $e >> f$ and $g ≪ h$ and $i much greater than j$\n'
              '% $c << d$\n'
              '\\end{document}\n',
              [('ASCII "<<" in math', 1), ('ASCII ">>" in math', 1), ('Unicode "≪" in math', 1), ('Spelled-out "much greater" in math', 1)],
              BASE + '$a \\ll b$ and $c \\gg d$ and $e < f$\n\\end{document}\n',
              'audit much less/greater')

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
