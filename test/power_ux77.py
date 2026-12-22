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







WAVE77 = [
    ('insert-direct-sum', 'Insert Direct Sum'),
    ('cycle-circled-operator-at-caret', 'Cycle Circled Operator at Caret'),
    ('audit-circled-operator-notation', 'Audit Circled Operator Notation'),
    ('insert-defined-as', 'Insert Defined-As'),
    ('cycle-definition-relation-at-caret', 'Cycle Definition Relation at Caret'),
    ('audit-definition-relation-notation', 'Audit Definition Relation Notation'),
    ('insert-logical-and', 'Insert Logical And'),
    ('cycle-logical-connective-at-caret', 'Cycle Logical Connective at Caret'),
    ('audit-logical-connective-notation', 'Audit Logical Connective Notation'),
]


def close_src_pane(page):
    if src_pane_open(page):
        key(page, 'Control+Alt+\\', 400)


def line3(page):
    return src(page).splitlines()[2].split(' and ')[0]


def part(page, k):
    return src(page).splitlines()[2].split(' and ')[k]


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
        for cid, q in WAVE77:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 77 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 77 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 77 command', not any(n in ' '.join(bul) for _, n in WAVE77), str(bul[:6]))
        key(page, 'Escape', 120)

        # ---- 1. Insert Direct Sum ----
        insert_cases(page, 'insert-direct-sum', 'direct sum', '\\oplus',
                     '\\documentclass{article}\n\\begin{document}\nSum MARK here and $z = SELA + 1$.\n\\end{document}\n',
                     'SELA', '$z = \\oplus + 1$.')

        # ---- 2. Cycle Circled Operator at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$a \\oplus b$ and $\\bigoplus_i V_i$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\oplus b', 3)
        seq = []
        for _ in range(5):
            run_cmd(page, 'cycle-circled-operator-at-caret')
            seq.append(line3(page))
        check('circled cycle: oplus -> otimes -> ominus -> odot -> oslash -> oplus',
              seq == ['$a \\otimes b$', '$a \\ominus b$', '$a \\odot b$', '$a \\oslash b$', '$a \\oplus b$'], str(seq))
        before = src(page)
        src_mode_caret(page, '\\bigoplus', 4)
        run_cmd(page, 'cycle-circled-operator-at-caret')
        check('circled cycle: \\bigoplus is not a binary circled operator', src(page) == before, src(page))
        src_mode_caret(page, '\\oplus b', 3)
        run_cmd(page, 'cycle-circled-operator-at-caret')
        check('circled cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-circled-operator-at-caret')
        check('circled cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Circled Operator Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$a \\oplus b$ and $c (+) d$ and $V (x) W$ and $e ⊕ f$ and $g otimes h$ and $f(x) + (y)$\n'
            '% $c (+) d$ and $e ⊕ f$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-circled-operator-notation')
        check('audit circled: opens modal', pop_open(page, 'pop-circled77-audit'))
        t = pop_text(page, 'pop-circled77-audit')
        check('audit circled: flags ASCII (+)', t.count('ASCII "(+)" used as a circled operator') == 1, t)
        check('audit circled: flags ASCII (x)', t.count('ASCII "(x)" used as a circled operator') == 1, t)
        check('audit circled: flags Unicode ⊕', t.count('Unicode "⊕" in math') == 1, t)
        check('audit circled: flags spelled-out otimes', t.count('Spelled-out "otimes" in math') == 1, t)
        check('audit circled: Jump buttons', jumps(page, 'pop-circled77-audit') == 4, str(jumps(page, 'pop-circled77-audit')))
        page.click('.pop-circled77-audit .chk-jump')
        settle(page, 250)
        check('audit circled: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$a \\oplus b$ and $c \\otimes d$ and $f(x) + g(y)$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-circled-operator-notation')
        check('audit circled: clean doc toasts, no modal', not pop_open(page, 'pop-circled77-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 4. Insert Defined-As ----
        insert_cases(page, 'insert-defined-as', 'defined-as', '\\coloneqq',
                     '\\documentclass{article}\n\\begin{document}\nDef MARK here and $z SELB 1$.\n\\end{document}\n',
                     'SELB', '$z \\coloneqq 1$.')

        # ---- 5. Cycle Definition Relation at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$x \\coloneqq y$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\coloneqq', 4)
        seq = []
        for _ in range(4):
            run_cmd(page, 'cycle-definition-relation-at-caret')
            seq.append(line3(page))
        check('definition cycle: coloneqq -> triangleq -> eqqcolon -> := -> coloneqq',
              seq == ['$x \\triangleq y$', '$x \\eqqcolon y$', '$x := y$', '$x \\coloneqq y$'], str(seq))
        run_cmd(page, 'cycle-definition-relation-at-caret')
        check('definition cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-definition-relation-at-caret')
        check('definition cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 6. Audit Definition Relation Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$x \\coloneqq y$ and $a := b$ and $c =: d$ and $e ≜ f$ and $g triangleq h$\n'
            '% $a := b$ and $e ≜ f$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-definition-relation-notation')
        check('audit definition: opens modal', pop_open(page, 'pop-defrel77-audit'))
        t = pop_text(page, 'pop-defrel77-audit')
        check('audit definition: flags ASCII :=', t.count('ASCII ":=" definition') == 1, t)
        check('audit definition: flags ASCII =:', t.count('ASCII "=:" definition') == 1, t)
        check('audit definition: flags Unicode ≜', t.count('Unicode "≜" in math') == 1, t)
        check('audit definition: flags spelled-out triangleq', t.count('Spelled-out "triangleq" in math') == 1, t)
        check('audit definition: Jump buttons', jumps(page, 'pop-defrel77-audit') == 4, str(jumps(page, 'pop-defrel77-audit')))
        page.click('.pop-defrel77-audit .chk-jump')
        settle(page, 250)
        check('audit definition: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$x \\coloneqq y$ and $a \\triangleq b$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-definition-relation-notation')
        check('audit definition: clean doc toasts, no modal', not pop_open(page, 'pop-defrel77-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 7. Insert Logical And ----
        insert_cases(page, 'insert-logical-and', 'logical and', '\\wedge',
                     '\\documentclass{article}\n\\begin{document}\nLogic MARK here and $p SELC q$.\n\\end{document}\n',
                     'SELC', '$p \\wedge q$.')

        # ---- 8. Cycle Logical Connective at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$p \\wedge q$ and $\\bigwedge_i p_i$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\wedge q', 3)
        seq = []
        for _ in range(4):
            run_cmd(page, 'cycle-logical-connective-at-caret')
            seq.append(line3(page))
        check('logical cycle: wedge -> land -> vee -> lor -> wedge',
              seq == ['$p \\land q$', '$p \\vee q$', '$p \\lor q$', '$p \\wedge q$'], str(seq))
        before = src(page)
        src_mode_caret(page, '\\bigwedge', 4)
        run_cmd(page, 'cycle-logical-connective-at-caret')
        check('logical cycle: \\bigwedge is not a binary connective', src(page) == before, src(page))
        src_mode_caret(page, '\\wedge q', 3)
        run_cmd(page, 'cycle-logical-connective-at-caret')
        check('logical cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-logical-connective-at-caret')
        check('logical cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 9. Audit Logical Connective Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$p \\wedge q$ and $a && b$ and $c ∧ d$ and $e vee f$\n'
            '% $a && b$ and $c ∧ d$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-logical-connective-notation')
        check('audit logical: opens modal', pop_open(page, 'pop-logical77-audit'))
        t = pop_text(page, 'pop-logical77-audit')
        check('audit logical: flags ASCII &&', t.count('ASCII "&&" used as logical and') == 1, t)
        check('audit logical: flags Unicode ∧', t.count('Unicode "∧" in math') == 1, t)
        check('audit logical: flags spelled-out vee', t.count('Spelled-out "vee" in math') == 1, t)
        check('audit logical: Jump buttons', jumps(page, 'pop-logical77-audit') == 3, str(jumps(page, 'pop-logical77-audit')))
        page.click('.pop-logical77-audit .chk-jump')
        settle(page, 250)
        check('audit logical: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n\\[\\begin{aligned} a &= b \\\\ c &= d \\end{aligned}\\]\nand $p \\wedge q$ and $x \\& y$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-logical-connective-notation')
        check('audit logical: clean doc (alignment & and \\& ignored) toasts, no modal', not pop_open(page, 'pop-logical77-audit') and 'clean' in toast_text(page), toast_text(page))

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
