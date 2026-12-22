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







WAVE78 = [
    ('insert-empty-set', 'Insert Empty Set'),
    ('cycle-empty-set-at-caret', 'Cycle Empty Set at Caret'),
    ('audit-empty-set-notation', 'Audit Empty Set Notation'),
    ('insert-therefore', 'Insert Therefore'),
    ('cycle-therefore-because-at-caret', 'Cycle Therefore / Because at Caret'),
    ('audit-therefore-because-notation', 'Audit Therefore & Because Notation'),
    ('insert-precedes', 'Insert Precedes'),
    ('cycle-precedence-relation-at-caret', 'Cycle Precedence Relation at Caret'),
    ('audit-precedence-relation-notation', 'Audit Precedence Relation Notation'),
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
    key_target_ok = undo_once(page, None)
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
        for cid, q in WAVE78:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 78 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 78 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 78 command', not any(n in ' '.join(bul) for _, n in WAVE78), str(bul[:6]))
        key(page, 'Escape', 120)

        MARK = '\\documentclass{article}\n\\begin{document}\nNote MARK here and $z = SELA + 1$.\n\\end{document}\n'

        # ---- 1. Insert Empty Set ----
        insert_cases(page, 'insert-empty-set', 'empty set', '\\emptyset', MARK, 'SELA', '$z = \\emptyset + 1$.')

        # ---- 2. Cycle Empty Set at Caret ----
        cycle(page, 'cycle-empty-set-at-caret',
              '\\documentclass{article}\n\\begin{document}\n$A = \\emptyset$ and $\\varnothing$ and plain TXT.\n\\end{document}\n',
              '\\emptyset', 4, ['$A = \\varnothing$', '$A = \\emptyset$', '$A = \\varnothing$'], 'empty set cycle', 'caret')

        # ---- 3. Audit Empty Set Notation ----
        audit(page, 'audit-empty-set-notation', 'pop-empty78-audit',
              '\\documentclass{article}\n\\begin{document}\n'
              '$A = \\emptyset$ and $B = \\{\\}$ and $C = ∅$ and $D = emptyset$ and $\\hat{}$\n'
              '% $B = \\{\\}$ and $C = ∅$\n'
              '\\end{document}\n',
              [('Literal "\\{\\}" used as the empty set', 1), ('Unicode "∅" in math', 1), ('Spelled-out "emptyset" in math', 1)],
              '\\documentclass{article}\n\\begin{document}\n$A = \\emptyset$ and $\\hat{x}$ and $f()$.\n\\end{document}\n',
              'audit empty set')

        # ---- 4. Insert Therefore ----
        insert_cases(page, 'insert-therefore', 'therefore', '\\therefore', MARK, 'SELA', '$z = \\therefore + 1$.')

        # ---- 5. Cycle Therefore / Because at Caret ----
        cycle(page, 'cycle-therefore-because-at-caret',
              '\\documentclass{article}\n\\begin{document}\n$x \\therefore y$ and $\\because$ and plain TXT.\n\\end{document}\n',
              '\\therefore', 4, ['$x \\because y$', '$x \\therefore y$', '$x \\because y$'], 'therefore cycle', 'caret')

        # ---- 6. Audit Therefore & Because Notation ----
        audit(page, 'audit-therefore-because-notation', 'pop-therefore78-audit',
              '\\documentclass{article}\n\\begin{document}\n'
              '$x \\therefore y$ and $a .: b$ and $c :. d$ and $e ∴ f$ and $g because h$ and $x := y$ and $p ... q$\n'
              '% $a .: b$ and $e ∴ f$\n'
              '\\end{document}\n',
              [('ASCII ".:" used as therefore', 1), ('ASCII ":." used as because', 1), ('Unicode "∴" in math', 1), ('Spelled-out "because" in math', 1)],
              '\\documentclass{article}\n\\begin{document}\n$x \\therefore y$ and $x := y$ and $p ... q$ and $a =: b$.\n\\end{document}\n',
              'audit therefore')

        # ---- 7. Insert Precedes ----
        insert_cases(page, 'insert-precedes', 'precedes', '\\prec', MARK, 'SELA', '$z = \\prec + 1$.')

        # ---- 8. Cycle Precedence Relation at Caret ----
        cycle(page, 'cycle-precedence-relation-at-caret',
              '\\documentclass{article}\n\\begin{document}\n$x \\prec y$ and $\\preceq$ and plain TXT.\n\\end{document}\n',
              '\\prec y', 3, ['$x \\preceq y$', '$x \\succ y$', '$x \\succeq y$', '$x \\prec y$'], 'precedence cycle', 'caret')

        # ---- 9. Audit Precedence Relation Notation ----
        audit(page, 'audit-precedence-relation-notation', 'pop-prec78-audit',
              '\\documentclass{article}\n\\begin{document}\n'
              '$x \\prec y$ and $a <~ b$ and $c >~ d$ and $e ≼ f$ and $g succ h$\n'
              '% $a <~ b$ and $e ≼ f$\n'
              '\\end{document}\n',
              [('ASCII "<~" used as a precedence relation', 1), ('ASCII ">~" used as a precedence relation', 1), ('Unicode "≼" in math', 1), ('Spelled-out "succ" in math', 1)],
              '\\documentclass{article}\n\\begin{document}\n$x \\prec y$ and $a < b$ and $c > d$.\n\\end{document}\n',
              'audit precedence')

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
