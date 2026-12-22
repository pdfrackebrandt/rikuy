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



def close_src_pane(page):
    if src_pane_open(page):
        key(page, 'Control+Alt+\\', 400)


WAVE73 = [
    ('insert-less-or-equal', 'Insert Less-or-Equal'),
    ('cycle-inequality-sign-at-caret', 'Cycle Inequality Sign at Caret'),
    ('audit-inequality-notation', 'Audit Inequality Notation'),
    ('insert-infinity', 'Insert Infinity'),
    ('toggle-sign-of-infinity-at-caret', 'Toggle Sign of Infinity at Caret'),
    ('audit-infinity-notation', 'Audit Infinity Notation'),
    ('insert-underbrace', 'Insert Underbrace'),
    ('toggle-underbrace-overbrace-at-caret', 'Toggle Underbrace / Overbrace at Caret'),
    ('audit-brace-annotations', 'Audit Brace Annotations'),
]


def line3(page):
    return src(page).splitlines()[2].split(' and ')[0]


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
        for cid, q in WAVE73:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 73 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 73 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 73 command', not any(n in ' '.join(bul) for _, n in WAVE73), str(bul[:6]))
        key(page, 'Escape', 120)

        # ---- 1. Insert Less-or-Equal ----
        doc = '\\documentclass{article}\n\\begin{document}\nIneq MARK here and $z SELL 1$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-less-or-equal')
        q1 = src(page)
        check('leq insert: caret \\leq wrapped in $...$', 'MARK$\\leq$ here' in q1, q1)
        check('leq insert: single undo restores original', undo_once(page, doc), src(page))
        check('leq insert: redo reapplies', redo_once(page, q1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELL')
        run_cmd(page, 'insert-less-or-equal')
        check('leq insert: inside math replaces selection, no extra $', '$z \\leq 1$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 2. Cycle Inequality Sign at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$x \\leq y$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\leq', 2)
        seq = []
        for _ in range(5):
            run_cmd(page, 'cycle-inequality-sign-at-caret')
            seq.append(line3(page))
        check('ineq cycle: leq -> leqslant -> geq -> geqslant -> neq -> leq',
              seq == ['$x \\leqslant y$', '$x \\geq y$', '$x \\geqslant y$', '$x \\neq y$', '$x \\leq y$'], str(seq))
        run_cmd(page, 'cycle-inequality-sign-at-caret')
        check('ineq cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-inequality-sign-at-caret')
        check('ineq cycle: nothing at caret, no change', src(page) == before and 'inequality' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Inequality Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$a \\leq b$ and $c <= d$ and $e \\leqslant f$ and $g \\le h$ and $i \\geq j$\n'
            '% $k <= l$ and $m \\le n$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-inequality-notation')
        check('audit ineq: opens modal', pop_open(page, 'pop-ineq73-audit'))
        t = pop_text(page, 'pop-ineq73-audit')
        check('audit ineq: flags ASCII <=', t.count('ASCII "<=" in math') == 1, t)
        check('audit ineq: flags mixed leqslant style', 'Mixed "\\leqslant" spelling' in t, t)
        check('audit ineq: flags mixed short le spelling', 'Mixed "\\le" spelling' in t, t)
        check('audit ineq: Jump buttons', jumps(page, 'pop-ineq73-audit') == 3, str(jumps(page, 'pop-ineq73-audit')))
        page.click('.pop-ineq73-audit .chk-jump')
        settle(page, 250)
        check('audit ineq: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$a \\leq b$ and $c \\geq d \\neq e$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-inequality-notation')
        check('audit ineq: clean doc toasts, no modal', not pop_open(page, 'pop-ineq73-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 4. Insert Infinity ----
        doc = '\\documentclass{article}\n\\begin{document}\nInf MARK here and $n \\to SELN$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-infinity')
        f1 = src(page)
        check('infty insert: caret \\infty wrapped in $...$', 'MARK$\\infty$ here' in f1, f1)
        check('infty insert: single undo restores original', undo_once(page, doc), src(page))
        check('infty insert: redo reapplies', redo_once(page, f1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELN')
        run_cmd(page, 'insert-infinity')
        check('infty insert: inside math replaces selection, no extra $', '$n \\to \\infty$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 5. Toggle Sign of Infinity at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$x \\to \\infty$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\infty', 3)
        seq = []
        for _ in range(3):
            run_cmd(page, 'toggle-sign-of-infinity-at-caret')
            seq.append(line3(page))
        check('infty sign: infty -> -infty -> +infty -> infty',
              seq == ['$x \\to -\\infty$', '$x \\to +\\infty$', '$x \\to \\infty$'], str(seq))
        run_cmd(page, 'toggle-sign-of-infinity-at-caret')
        check('infty sign: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'toggle-sign-of-infinity-at-caret')
        check('infty sign: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 6. Audit Infinity Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$n \\to \\infty$ and $x \\to infinity$ and $y = oo$ and $2^n\\infty$\n'
            '% $infinity$ and $oo$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-infinity-notation')
        check('audit infty: opens modal', pop_open(page, 'pop-infty73-audit'))
        t = pop_text(page, 'pop-infty73-audit')
        check('audit infty: flags spelled-out infinity', t.count('Spelled-out "infinity" in math') == 1, t)
        check('audit infty: flags oo', t.count('"oo" used for infinity') == 1, t)
        check('audit infty: flags unbraced superscript', 'Unbraced "n\\infty" superscript' in t, t)
        check('audit infty: Jump buttons', jumps(page, 'pop-infty73-audit') == 3, str(jumps(page, 'pop-infty73-audit')))
        page.click('.pop-infty73-audit .chk-jump')
        settle(page, 250)
        check('audit infty: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$n \\to \\infty$ and $2^{n\\infty}$ and $\\sum_{n=1}^{\\infty} a_n$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-infinity-notation')
        check('audit infty: clean doc toasts, no modal', not pop_open(page, 'pop-infty73-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 7. Insert Underbrace ----
        doc = '\\documentclass{article}\n\\begin{document}\nBrace MARK here and $z = SELB + 1$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-underbrace')
        b1 = src(page)
        check('underbrace insert: caret scaffold wrapped in $...$', 'MARK$\\underbrace{x}_{\\text{label}}$ here' in b1, b1)
        check('underbrace insert: single undo restores original', undo_once(page, doc), src(page))
        check('underbrace insert: redo reapplies', redo_once(page, b1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELB')
        run_cmd(page, 'insert-underbrace')
        check('underbrace insert: inside math selection becomes content, no extra $', '$z = \\underbrace{SELB}_{\\text{label}} + 1$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 8. Toggle Underbrace / Overbrace at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$\\underbrace{x + y}_{\\text{sum}}$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\underbrace', 4)
        run_cmd(page, 'toggle-underbrace-overbrace-at-caret')
        o1 = src(page)
        check('brace toggle: underbrace -> overbrace, label moves above', '$\\overbrace{x + y}^{\\text{sum}}$ and' in o1, o1)
        check('brace toggle: single undo restores original', undo_once(page, doc), src(page))
        check('brace toggle: redo reapplies', redo_once(page, o1), src(page))
        run_cmd(page, 'toggle-underbrace-overbrace-at-caret')
        check('brace toggle: overbrace -> underbrace, label moves below', '$\\underbrace{x + y}_{\\text{sum}}$ and' in src(page), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'toggle-underbrace-overbrace-at-caret')
        check('brace toggle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 9. Audit Brace Annotations ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$\\underbrace{a}_{\\text{ok}}$ and $\\underbrace{b}$ and $\\overbrace{c}^{\\text{ok}}$ and $\\underbrace{d}^{\\text{wrong}}$ and $\\overbrace{}^{\\text{e}}$\n'
            '% $\\underbrace{f}$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-brace-annotations')
        check('audit brace: opens modal', pop_open(page, 'pop-brace73-audit'))
        t = pop_text(page, 'pop-brace73-audit')
        check('audit brace: flags missing label', t.count('"\\underbrace" without a label') == 1, t)
        check('audit brace: flags label on wrong side', 'Label on the wrong side of \\underbrace' in t, t)
        check('audit brace: flags empty content', t.count('with empty content') == 1, t)
        check('audit brace: Jump buttons', jumps(page, 'pop-brace73-audit') == 3, str(jumps(page, 'pop-brace73-audit')))
        page.click('.pop-brace73-audit .chk-jump')
        settle(page, 250)
        check('audit brace: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$\\underbrace{a}_{\\text{x}}$ and $\\overbrace{b}^{\\text{y}}$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-brace-annotations')
        check('audit brace: clean doc toasts, no modal', not pop_open(page, 'pop-brace73-audit') and 'clean' in toast_text(page), toast_text(page))

        check('zero console errors', len(console_errors) == 0, str(console_errors))
        check('zero page errors', len(page_errors) == 0, str(page_errors))
        browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSummary: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        for name, _, detail in failed:
            print('FAILED:', name, detail)
        sys.exit(1)


if __name__ == '__main__':
    main()
