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







WAVE84 = [
    ('insert-star-operator', 'Insert Star Operator'),
    ('cycle-star-op-at-caret', 'Cycle Star / Heavy-Dot Operator at Caret'),
    ('audit-star-op-notation', 'Audit Star & Heavy-Dot Notation'),
    ('insert-sharp-accidental', 'Insert Sharp Accidental'),
    ('cycle-accidental-at-caret', 'Cycle Accidental at Caret'),
    ('audit-accidental-notation', 'Audit Accidental Notation'),
    ('insert-diamond-operator', 'Insert Diamond Operator'),
    ('cycle-sqdia-at-caret', 'Cycle Square / Diamond Symbol at Caret'),
    ('audit-sqdia-notation', 'Audit Square & Diamond Notation'),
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
        for cid, q in WAVE84:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 84 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 84 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 84 command', not any(n in ' '.join(bul) for _, n in WAVE84), str(bul[:6]))
        key(page, 'Escape', 120)


        MARK = '\\documentclass{article}\n\\begin{document}\nNote MARK here and $z = SELA + 1$.\n\\end{document}\n'
        BASE = '\\documentclass{article}\n\\begin{document}\n'

        # ---- 1. Insert Star Operator ----
        insert_cases(page, 'insert-star-operator', 'star operator', '\\star', MARK, 'SELA', '$z = \\star + 1$.')

        # ---- 2. Cycle Star / Heavy-Dot Operator at Caret ----
        cycle(page, 'cycle-star-op-at-caret', BASE + '$a \\star b$ and $c \\ast d$ and plain TXT.\n\\end{document}\n',
              '\\star b', 2,
              ['$a \\bullet b$', '$a \\star b$'],
              'star/heavy-dot cycle', 'caret')
        load_doc(page, BASE + '$a \\star b$ and $c \\ast d$\n\\end{document}\n')
        settle(page, 300)
        open_src_pane(page)
        before = src(page)
        src_mode_caret(page, '\\ast d', 2)
        run_cmd(page, 'cycle-star-op-at-caret')
        check('star/heavy-dot cycle: \\ast (wave 76 multiplication) is left alone', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Star & Heavy-Dot Notation ----
        audit(page, 'audit-star-op-notation', 'pop-star84-audit',
              BASE + '$a \\star b$ and $R*$ and $(X)*$ and $c \u22c6 d$ and $e \u2022 f$ and $g star operator h$ and $p^{*q}$\n'
              '% $R*$\n'
              '\\end{document}\n',
              [('Literal "*" after an operand', 2), ('Unicode "\u22c6" in math', 1), ('Unicode "\u2022" in math', 1), ('Spelled-out "star operator" in math', 1)],
              BASE + '$a \\star b$ and $c \\bullet d$ and $\\beta^{***}$ and $x \\ast y$\n\\end{document}\n',
              'audit star/heavy-dot')

        # ---- 4. Insert Sharp Accidental ----
        insert_cases(page, 'insert-sharp-accidental', 'sharp accidental', '\\sharp', MARK, 'SELA', '$z = \\sharp + 1$.')

        # ---- 5. Cycle Accidental at Caret ----
        cycle(page, 'cycle-accidental-at-caret', BASE + '$F \\sharp$ and $\\flat$ and plain TXT.\n\\end{document}\n',
              'F \\sharp', 4,
              ['$F \\flat$', '$F \\natural$', '$F \\sharp$'],
              'accidental cycle', 'caret')

        # ---- 6. Audit Accidental Notation ----
        audit(page, 'audit-accidental-notation', 'pop-accid84-audit',
              BASE + '$F \\sharp$ and $F#$ and $C\\#$ and $a \u266d b$ and $c \u266e d$ and $e flat sign f$\n'
              '% $F#$\n'
              '\\end{document}\n',
              [('ASCII "#" used as a sharp', 1), ('Unicode "\u266d" in math', 1), ('Unicode "\u266e" in math', 1), ('Spelled-out "flat sign" in math', 1)],
              BASE + '$F \\sharp$ and $B \\flat$ and $C \\natural$\n\\end{document}\n',
              'audit accidentals')

        # ---- 7. Insert Diamond Operator ----
        insert_cases(page, 'insert-diamond-operator', 'diamond operator', '\\diamond', MARK, 'SELA', '$z = \\diamond + 1$.')

        # ---- 8. Cycle Square / Diamond Symbol at Caret ----
        SQ = BASE + '$a \\diamond b$ and $c \\circ d$ and plain TXT.\n\\end{document}\n'
        SQ1 = SQ.replace('$a \\diamond b$', '$a \\square b$').replace('\\begin{document}', '\\usepackage{amssymb}\n\\begin{document}')
        SQ2 = SQ1.replace('$a \\square b$', '$a \\Diamond b$')
        SQ3 = SQ1.replace('$a \\square b$', '$a \\lozenge b$')
        load_doc(page, SQ)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\diamond b', 2)
        run_cmd(page, 'cycle-sqdia-at-caret')
        check('sqdia cycle: \\diamond -> \\square adds \\usepackage{amssymb}', src(page) == SQ1, src(page))
        check('sqdia cycle: single undo reverts symbol and package together', undo_once(page, SQ), src(page))
        check('sqdia cycle: redo reapplies symbol and package', redo_once(page, SQ1), src(page))
        src_mode_caret(page, '\\square b', 2)
        run_cmd(page, 'cycle-sqdia-at-caret')
        check('sqdia cycle: \\square -> \\Diamond', src(page) == SQ2, src(page))
        src_mode_caret(page, '\\Diamond b', 2)
        run_cmd(page, 'cycle-sqdia-at-caret')
        check('sqdia cycle: \\Diamond -> \\lozenge', src(page) == SQ3, src(page))
        src_mode_caret(page, '\\lozenge b', 2)
        run_cmd(page, 'cycle-sqdia-at-caret')
        check('sqdia cycle: \\lozenge -> \\diamond, package kept once', '$a \\diamond b$' in src(page) and src(page).count('amssymb') == 1, src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-sqdia-at-caret')
        check('sqdia cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 9. Audit Square & Diamond Notation ----
        audit(page, 'audit-sqdia-notation', 'pop-sqdia84-audit',
              BASE + '$a \\diamond b$ and $c \u22c4 d$ and $e \u25a1 f$ and $g \u25ca h$ and $i lozenge j$\n'
              '% $c \u22c4 d$\n'
              '\\end{document}\n',
              [('Unicode "\u22c4" in math', 1), ('Unicode "\u25a1" in math', 1), ('Unicode "\u25ca" in math', 1), ('Spelled-out "lozenge" in math', 1)],
              BASE + '$a \\diamond b$ and $c \\square d$ and $e \\Diamond f$\n\\end{document}\n',
              'audit square/diamond')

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
