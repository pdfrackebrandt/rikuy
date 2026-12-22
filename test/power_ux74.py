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





WAVE74 = [
    ('insert-summation', 'Insert Summation'),
    ('cycle-summation-product-at-caret', 'Cycle Summation / Product at Caret'),
    ('audit-summation-and-product-notation', 'Audit Summation & Product Notation'),
    ('insert-approximately-equal', 'Insert Approximately Equal'),
    ('cycle-approximation-relation-at-caret', 'Cycle Approximation Relation at Caret'),
    ('audit-approximation-notation', 'Audit Approximation Notation'),
    ('insert-element-of', 'Insert Element-Of'),
    ('cycle-set-relation-at-caret', 'Cycle Set Relation at Caret'),
    ('audit-set-relation-notation', 'Audit Set Relation Notation'),
]


def close_src_pane(page):
    if src_pane_open(page):
        key(page, 'Control+Alt+\\', 400)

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
        for cid, q in WAVE74:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 74 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 74 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 74 command', not any(n in ' '.join(bul) for _, n in WAVE74), str(bul[:6]))
        key(page, 'Escape', 120)

        # ---- 1. Insert Summation ----
        doc = '\\documentclass{article}\n\\begin{document}\nSum MARK here and $z = SELS + 1$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-summation')
        s1 = src(page)
        check('sum insert: caret \\sum_{i=1}^{n} x_i wrapped in $...$', 'MARK$\\sum_{i=1}^{n} x_i$ here' in s1, s1)
        check('sum insert: single undo restores original', undo_once(page, doc), src(page))
        check('sum insert: redo reapplies', redo_once(page, s1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELS')
        run_cmd(page, 'insert-summation')
        check('sum insert: inside math selection becomes summand, no extra $', '$z = \\sum_{i=1}^{n} SELS + 1$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 2. Cycle Summation / Product at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$\\sum_{i=1}^{n} x_i$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\sum', 2)
        seq = []
        for _ in range(3):
            run_cmd(page, 'cycle-summation-product-at-caret')
            seq.append(line3(page))
        check('sum cycle: sum -> prod -> coprod -> sum, limits kept',
              seq == ['$\\prod_{i=1}^{n} x_i$', '$\\coprod_{i=1}^{n} x_i$', '$\\sum_{i=1}^{n} x_i$'], str(seq))
        run_cmd(page, 'cycle-summation-product-at-caret')
        check('sum cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-summation-product-at-caret')
        check('sum cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Summation & Product Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$\\sum_{i=1}^{n} a_i$ and $sum_{i} b$ and $\\sum_i=1^n c$ and $\\prod d$\n'
            '% $sum$ and $\\sum e$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-summation-and-product-notation')
        check('audit sum: opens modal', pop_open(page, 'pop-sumprod74-audit'))
        t = pop_text(page, 'pop-sumprod74-audit')
        check('audit sum: flags spelled-out sum', t.count('Spelled-out "sum" in math') == 1, t)
        check('audit sum: flags unbraced lower limit', t.count('Unbraced lower limit on \\sum') == 1, t)
        check('audit sum: flags operator without limits', t.count('"\prod" without limits') == 1, t)
        check('audit sum: Jump buttons', jumps(page, 'pop-sumprod74-audit') == 3, str(jumps(page, 'pop-sumprod74-audit')))
        page.click('.pop-sumprod74-audit .chk-jump')
        settle(page, 250)
        check('audit sum: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$\\sum_{i=1}^{n} a_i$ and $\\prod_{k} b_k$ and $\\sum_i c_i$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-summation-and-product-notation')
        check('audit sum: clean doc toasts, no modal', not pop_open(page, 'pop-sumprod74-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 4. Insert Approximately Equal ----
        doc = '\\documentclass{article}\n\\begin{document}\nApprox MARK here and $x SELA 1$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-approximately-equal')
        a1 = src(page)
        check('approx insert: caret \\approx wrapped in $...$', 'MARK$\\approx$ here' in a1, a1)
        check('approx insert: single undo restores original', undo_once(page, doc), src(page))
        check('approx insert: redo reapplies', redo_once(page, a1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELA')
        run_cmd(page, 'insert-approximately-equal')
        check('approx insert: inside math replaces selection, no extra $', '$x \\approx 1$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 5. Cycle Approximation Relation at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$x \\approx y$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\approx', 3)
        seq = []
        for _ in range(6):
            run_cmd(page, 'cycle-approximation-relation-at-caret')
            seq.append(line3(page))
        check('approx cycle: approx -> sim -> simeq -> cong -> equiv -> propto -> approx',
              seq == ['$x \\sim y$', '$x \\simeq y$', '$x \\cong y$', '$x \\equiv y$', '$x \\propto y$', '$x \\approx y$'], str(seq))
        run_cmd(page, 'cycle-approximation-relation-at-caret')
        check('approx cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-approximation-relation-at-caret')
        check('approx cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 6. Audit Approximation Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$a \\approx b$ and $c ~= d$ and $e \\approx approx$ and $f ≈ g$\n'
            '% $h ~= i$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-approximation-notation')
        check('audit approx: opens modal', pop_open(page, 'pop-approx74-audit'))
        t = pop_text(page, 'pop-approx74-audit')
        check('audit approx: flags ASCII ~=', t.count('ASCII "~=" in math') == 1, t)
        check('audit approx: flags spelled-out approx', t.count('Spelled-out "approx" in math') == 1, t)
        check('audit approx: flags Unicode ≈', t.count('Unicode "≈" in math') == 1, t)
        check('audit approx: Jump buttons', jumps(page, 'pop-approx74-audit') == 3, str(jumps(page, 'pop-approx74-audit')))
        page.click('.pop-approx74-audit .chk-jump')
        settle(page, 250)
        check('audit approx: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$a \\approx b$ and $c \\sim d \\equiv e$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-approximation-notation')
        check('audit approx: clean doc toasts, no modal', not pop_open(page, 'pop-approx74-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 7. Insert Element-Of ----
        doc = '\\documentclass{article}\n\\begin{document}\nElem MARK here and $x SELI S$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-element-of')
        e1 = src(page)
        check('in insert: caret \\in wrapped in $...$', 'MARK$\\in$ here' in e1, e1)
        check('in insert: single undo restores original', undo_once(page, doc), src(page))
        check('in insert: redo reapplies', redo_once(page, e1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELI')
        run_cmd(page, 'insert-element-of')
        check('in insert: inside math replaces selection, no extra $', '$x \\in S$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 8. Cycle Set Relation at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$x \\in S$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\in', 2)
        seq = []
        for _ in range(6):
            run_cmd(page, 'cycle-set-relation-at-caret')
            seq.append(line3(page))
        check('set cycle: in -> notin -> subset -> subseteq -> supset -> supseteq -> in',
              seq == ['$x \\notin S$', '$x \\subset S$', '$x \\subseteq S$', '$x \\supset S$', '$x \\supseteq S$', '$x \\in S$'], str(seq))
        run_cmd(page, 'cycle-set-relation-at-caret')
        check('set cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-set-relation-at-caret')
        check('set cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 9. Audit Set Relation Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$x \\in S$ and $A subset B$ and $y ∈ T$ and $S \\ni z$\n'
            '% $A subset B$ and $y ∈ T$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-set-relation-notation')
        check('audit set: opens modal', pop_open(page, 'pop-setrel74-audit'))
        t = pop_text(page, 'pop-setrel74-audit')
        check('audit set: flags spelled-out subset', t.count('Spelled-out "subset" in math') == 1, t)
        check('audit set: flags Unicode ∈', t.count('Unicode "∈" in math') == 1, t)
        check('audit set: flags reversed membership', t.count('Reversed membership "\\ni"') == 1, t)
        check('audit set: Jump buttons', jumps(page, 'pop-setrel74-audit') == 3, str(jumps(page, 'pop-setrel74-audit')))
        page.click('.pop-setrel74-audit .chk-jump')
        settle(page, 250)
        check('audit set: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$x \\in S$ and $A \\subseteq B$ and $y \\notin T$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-set-relation-notation')
        check('audit set: clean doc toasts, no modal', not pop_open(page, 'pop-setrel74-audit') and 'clean' in toast_text(page), toast_text(page))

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
