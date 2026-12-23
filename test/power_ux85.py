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







WAVE85 = [
    ('insert-aleph-symbol', 'Insert Aleph Symbol'),
    ('cycle-hebrew-letter-at-caret', 'Cycle Hebrew Letter Symbol at Caret'),
    ('audit-hebrew-letter-notation', 'Audit Hebrew Letter Notation'),
    ('insert-script-ell', 'Insert Script Ell'),
    ('cycle-script-letter-at-caret', 'Cycle Script Letter Symbol at Caret'),
    ('audit-script-letter-notation', 'Audit Script Letter Notation'),
    ('insert-heart-suit', 'Insert Heart Suit'),
    ('cycle-card-suit-at-caret', 'Cycle Card Suit at Caret'),
    ('audit-card-suit-notation', 'Audit Card Suit Notation'),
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
        for cid, q in WAVE85:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 85 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 85 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 85 command', not any(n in ' '.join(bul) for _, n in WAVE85), str(bul[:6]))
        key(page, 'Escape', 120)


        MARK = '\\documentclass{article}\n\\begin{document}\nNote MARK here and $z = SELA + 1$.\n\\end{document}\n'
        BASE = '\\documentclass{article}\n\\begin{document}\n'

        # ---- 1. Insert Aleph Symbol ----
        insert_cases(page, 'insert-aleph-symbol', 'aleph symbol', '\\aleph', MARK, 'SELA', '$z = \\aleph + 1$.')

        # ---- 2. Cycle Hebrew Letter Symbol at Caret ----
        HB = BASE + '$a \\aleph b$ and plain TXT.\n\\end{document}\n'
        HB1 = HB.replace('$a \\aleph b$', '$a \\beth b$').replace('\\begin{document}', '\\usepackage{amssymb}\n\\begin{document}')
        HB2 = HB1.replace('$a \\beth b$', '$a \\gimel b$')
        HB3 = HB1.replace('$a \\beth b$', '$a \\daleth b$')
        load_doc(page, HB)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\aleph b', 2)
        run_cmd(page, 'cycle-hebrew-letter-at-caret')
        check('Hebrew letter cycle: \\aleph -> \\beth adds \\usepackage{amssymb}', src(page) == HB1, src(page))
        check('Hebrew letter cycle: single undo reverts symbol and package together', undo_once(page, HB), src(page))
        check('Hebrew letter cycle: redo reapplies', redo_once(page, HB1), src(page))
        run_cmd(page, 'cycle-hebrew-letter-at-caret')
        check('Hebrew letter cycle: \\beth -> \\gimel, no second amssymb', src(page) == HB2, src(page))
        run_cmd(page, 'cycle-hebrew-letter-at-caret')
        check('Hebrew letter cycle: \\gimel -> \\daleth', src(page) == HB3, src(page))
        run_cmd(page, 'cycle-hebrew-letter-at-caret')
        check('Hebrew letter cycle: \\daleth -> \\aleph', src(page) == HB1.replace('$a \\beth b$', '$a \\aleph b$'), src(page))
        check('Hebrew letter cycle: single undo reverts exactly one step', undo_once(page, HB3), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-hebrew-letter-at-caret')
        check('Hebrew letter cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Hebrew Letter Notation ----
        audit(page, 'audit-hebrew-letter-notation', 'pop-hebrew85-audit',
              BASE + '$a \\aleph b$ and $c ℵ d$ and $e ℶ f$ and $g aleph h$ and $i daleth j$\n'
              '% $c ℵ d$\n'
              '\\end{document}\n',
              [('Unicode "ℵ" in math', 1), ('Unicode "ℶ" in math', 1), ('Spelled-out "aleph" in math', 1), ('Spelled-out "daleth" in math', 1)],
              BASE + '$a \\aleph b$ and $c \\beth d$\n\\end{document}\n',
              'audit Hebrew letters')

        # ---- 4. Insert Script Ell ----
        insert_cases(page, 'insert-script-ell', 'script ell', '\\ell', MARK, 'SELA', '$z = \\ell + 1$.')

        # ---- 5. Cycle Script Letter Symbol at Caret ----
        cycle(page, 'cycle-script-letter-at-caret', BASE + '$a \\ell b$ and $c \\perp d$ and plain TXT.\n\\end{document}\n',
              '\\ell b', 2,
              ['$a \\hbar b$', '$a \\wp b$', '$a \\ell b$'],
              'script letter cycle', 'caret')

        # ---- 6. Audit Script Letter Notation ----
        audit(page, 'audit-script-letter-notation', 'pop-script85-audit',
              BASE + '$a \\ell b$ and $c ℓ d$ and $e ℏ f$ and $g ℘ h$ and $i script ell j$ and $k hbar m$\n'
              '% $c ℓ d$\n'
              '\\end{document}\n',
              [('Unicode "ℓ" in math', 1), ('Unicode "ℏ" in math', 1), ('Unicode "℘" in math', 1), ('Spelled-out "script ell" in math', 1), ('Spelled-out "hbar" in math', 1)],
              BASE + '$a \\ell b$ and $c \\hbar d$ and $e \\wp f$\n\\end{document}\n',
              'audit script letters')

        # ---- 7. Insert Heart Suit ----
        insert_cases(page, 'insert-heart-suit', 'heart suit', '\\heartsuit', MARK, 'SELA', '$z = \\heartsuit + 1$.')

        # ---- 8. Cycle Card Suit at Caret ----
        cycle(page, 'cycle-card-suit-at-caret', BASE + '$A \\heartsuit$ and $\\diamond$ and plain TXT.\n\\end{document}\n',
              'A \\heartsuit', 4,
              ['$A \\spadesuit$', '$A \\clubsuit$', '$A \\diamondsuit$', '$A \\heartsuit$'],
              'card suit cycle', 'caret')
        load_doc(page, BASE + '$A \\heartsuit$ and $\\diamond$\n\\end{document}\n')
        settle(page, 300)
        open_src_pane(page)
        before = src(page)
        src_mode_caret(page, '\\diamond', 2)
        run_cmd(page, 'cycle-card-suit-at-caret')
        check('card suit cycle: \\diamond (wave 84) is left alone', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 9. Audit Card Suit Notation ----
        audit(page, 'audit-card-suit-notation', 'pop-suit85-audit',
              BASE + '$A \\heartsuit$ and $B ♥$ and $C ♠$ and $A hearts$ and $Q club suit$\n'
              '% $B ♥$\n'
              '\\end{document}\n',
              [('Unicode "♥" in math', 1), ('Unicode "♠" in math', 1), ('Suit word "hearts" after a card rank', 1), ('Spelled-out "club suit" in math', 1)],
              BASE + '$A \\heartsuit$ and $B \\spadesuit$ and $diamonds are gems$\n\\end{document}\n',
              'audit card suits')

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
