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




WAVE70 = [
    ('insert-binomial-coefficient', 'Insert Binomial Coefficient'),
    ('cycle-binomial-notation-at-caret', 'Cycle Binomial Notation at Caret'),
    ('audit-binomial-notation', 'Audit Binomial Notation'),
    ('insert-square-root', 'Insert Square Root'),
    ('cycle-root-notation-at-caret', 'Cycle Root Notation at Caret'),
    ('audit-radical-notation', 'Audit Radical Notation'),
    ('insert-quantified-statement', 'Insert Quantified Statement'),
    ('cycle-implication-arrow-at-caret', 'Cycle Implication Arrow at Caret'),
    ('audit-logic-and-implication-notation', 'Audit Logic & Implication Notation'),
]


def open_src_pane(page):
    if not src_pane_open(page):
        key(page, 'Control+Alt+\\', 500)


def close_src_pane(page):
    if src_pane_open(page):
        key(page, 'Control+Alt+\\', 400)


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
        for cid, q in WAVE70:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 70 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 70 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 70 command', not any(n in ' '.join(bul) for _, n in WAVE70), str(bul[:6]))
        key(page, 'Escape', 120)

        # ---- 1. Insert Binomial Coefficient ----
        doc = '\\documentclass{article}\n\\begin{document}\nWays MARK here, and $z = VAL$.\n\nThe SELX term.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-binomial-coefficient')
        d1 = src(page)
        check('binom insert: outside math wrapped in $...$', 'MARK$\\binom{n}{k}$ here' in d1, d1)
        check('binom insert: amsmath added when missing', '\\usepackage{amsmath}' in d1, d1)
        check('binom insert: single undo restores original (text + package)', undo_once(page, doc), src(page))
        check('binom insert: redo reapplies', redo_once(page, d1), src(page))

        doc2 = '\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\nWays MARK here, and $z = VAL$.\n\\end{document}\n'
        load_doc(page, doc2)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, 'VAL', 3)
        run_cmd(page, 'insert-binomial-coefficient')
        d2 = src(page)
        check('binom insert: inside math no extra $, amsmath not duplicated', 'VAL\\binom{n}{k}$' in d2 and d2.count('$') == 2 and d2.count('amsmath') == 1, d2)
        check('binom insert: inside math single undo', undo_once(page, doc2), src(page))

        load_doc(page, doc2)
        settle(page, 300)
        src_mode_select(page, 'MARK here')
        run_cmd(page, 'insert-binomial-coefficient')
        check('binom insert: selection becomes top entry', 'Ways $\\binom{MARK here}{k}$' in src(page), src(page))
        close_src_pane(page)

        # ---- 2. Cycle Binomial Notation at Caret ----
        doc = '\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\n$\\binom{n}{k} = 1$ and ${a \\choose b}$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\binom{n}', 4)
        seq = []
        for _ in range(4):
            run_cmd(page, 'cycle-binomial-notation-at-caret')
            seq.append(src(page).split(' and ')[0].splitlines()[3])
        check('binom cycle: binom -> dbinom -> tbinom -> choose -> binom', seq == ['$\\dbinom{n}{k} = 1$', '$\\tbinom{n}{k} = 1$', '${n \\choose k} = 1$', '$\\binom{n}{k} = 1$'], str(seq))
        check('binom cycle: single undo reverts one step', undo_once(page, doc.replace('\\binom{n}{k}', '{n \\choose k}')), src(page))
        src_mode_caret(page, '\\choose b', 3)
        run_cmd(page, 'cycle-binomial-notation-at-caret')
        check('binom cycle: legacy choose -> binom', '$\\binom{a}{b}$' in src(page), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-binomial-notation-at-caret')
        check('binom cycle: no binomial at caret, no change', src(page) == before and 'binomial' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Binomial Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '${n \\choose k}$ and $\\binom{n}{2}$ and ${a \\atop b}$ and $C(n, k)$ and $\\frac{a}{b}$\n'
            '% ${x \\choose y}$ in a comment\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-binomial-notation')
        check('audit binom: opens modal', pop_open(page, 'pop-binom70-audit'))
        t = pop_text(page, 'pop-binom70-audit')
        check('audit binom: flags legacy choose', 'Legacy "{n \\choose k}"' in t and 'choose y' not in t, t)
        check('audit binom: flags atop stack', 'Stacked "\\atop" binomial' in t, t)
        check('audit binom: flags C(n, k)', 'Inline "C(n, k)" binomial' in t, t)
        check('audit binom: flags missing amsmath', 'without amsmath' in t, t)
        check('audit binom: Jump buttons', jumps(page, 'pop-binom70-audit') == 4, str(jumps(page, 'pop-binom70-audit')))
        page.click('.pop-binom70-audit .chk-jump')
        settle(page, 250)
        check('audit binom: Jump closes modal', not pop_open(page, 'pop-binom70-audit'))
        check('audit binom: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\n$\\binom{n}{k}$ and $\\frac{a}{b}$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-binomial-notation')
        check('audit binom: clean doc toasts, no modal', not pop_open(page, 'pop-binom70-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 4. Insert Square Root ----
        doc = '\\documentclass{article}\n\\begin{document}\nRoot MARK here and $x = SELR$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        select_range(page, 'MARK')
        run_cmd(page, 'insert-square-root')
        i1 = src(page)
        check('sqrt insert: wraps selection outside math in $...$', 'Root $\\sqrt{MARK}$ here' in i1, i1)
        check('sqrt insert: single undo restores original', undo_once(page, doc), src(page))
        check('sqrt insert: redo reapplies', redo_once(page, i1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELR')
        run_cmd(page, 'insert-square-root')
        check('sqrt insert: inside math wraps selection, no extra $', '$x = \\sqrt{SELR}$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-square-root')
        check('sqrt insert: caret gets sqrt{x} scaffold', 'MARK$\\sqrt{x}$ here' in src(page), src(page))

        # ---- 5. Cycle Root Notation at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$\\sqrt{x} = 1$ and $\\sqrt[3]{y}$ and $\\sqrt{a+b}$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\sqrt{x}', 3)
        seq = []
        for _ in range(3):
            run_cmd(page, 'cycle-root-notation-at-caret')
            seq.append(src(page).split(' and ')[0].splitlines()[2])
        check('root cycle: sqrt{x} -> x^{1/2} -> (x)^{1/2} -> sqrt{x}', seq == ['$x^{1/2} = 1$', '$(x)^{1/2} = 1$', '$\\sqrt{x} = 1$'], str(seq))
        check('root cycle: single undo reverts one step', undo_once(page, doc.replace('\\sqrt{x}', '(x)^{1/2}')), src(page))

        src_mode_caret(page, '\\sqrt[3]{y}', 3)
        run_cmd(page, 'cycle-root-notation-at-caret')
        check('root cycle: cube root -> y^{1/3}', '$y^{1/3}$' in src(page), src(page))
        run_cmd(page, 'cycle-root-notation-at-caret')
        check('root cycle: y^{1/3} -> cube root', '$\\sqrt[3]{y}$' in src(page), src(page))
        src_mode_caret(page, '\\sqrt{a+b}', 3)
        run_cmd(page, 'cycle-root-notation-at-caret')
        check('root cycle: compound radicand parenthesised', '$(a+b)^{1/2}$' in src(page), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-root-notation-at-caret')
        check('root cycle: no root at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 6. Audit Radical Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$\\sqrt x + \\sqrt2 + \\sqrt{y} + \\sqrt{\\sqrt{z}} + \\sqrt{(\\sqrt{z})} + x^{1/2}$\n'
            '% $\\sqrt q$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-radical-notation')
        check('audit root: opens modal', pop_open(page, 'pop-root70-audit'))
        t = pop_text(page, 'pop-root70-audit')
        check('audit root: flags unbraced sqrt x and sqrt2', 'Unbraced "\\sqrt x"' in t and 'Unbraced "\\sqrt 2"' in t and t.count('Unbraced') == 2, t)
        check('audit root: flags nested sqrt without parens', t.count('Nested \\sqrt inside') == 1, t)
        check('audit root: flags mixed fractional exponent', 'Fractional exponent "x^{1/2}"' in t, t)
        check('audit root: Jump buttons', jumps(page, 'pop-root70-audit') == 4, str(jumps(page, 'pop-root70-audit')))
        page.click('.pop-root70-audit .chk-jump')
        settle(page, 250)
        check('audit root: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$\\sqrt{x} + \\sqrt[3]{y}$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-radical-notation')
        check('audit root: clean doc toasts, no modal', not pop_open(page, 'pop-root70-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 7. Insert Quantified Statement ----
        doc = '\\documentclass{article}\n\\begin{document}\nClaim MARK here and $QSEL$ holds.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-quantified-statement')
        q1 = src(page)
        check('quant insert: outside math wrapped in $...$', 'MARK$\\forall x \\in X \\colon P(x)$ here' in q1, q1)
        check('quant insert: single undo restores original', undo_once(page, doc), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'QSEL')
        run_cmd(page, 'insert-quantified-statement')
        check('quant insert: selection becomes quantified variable', '$\\forall QSEL \\in X \\colon $ holds.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 8. Cycle Implication Arrow at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$a \\Rightarrow b$ and $c \\to d$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\Rightarrow', 3)
        seq = []
        for _ in range(5):
            run_cmd(page, 'cycle-implication-arrow-at-caret')
            seq.append(src(page).split(' and ')[0].splitlines()[2])
        check('arrow cycle: Rightarrow -> implies -> to -> Leftrightarrow -> iff -> Rightarrow', seq == ['$a \\implies b$', '$a \\to b$', '$a \\Leftrightarrow b$', '$a \\iff b$', '$a \\Rightarrow b$'], str(seq))
        check('arrow cycle: single undo reverts one step', undo_once(page, doc.replace('\\Rightarrow', '\\iff')), src(page))
        src_mode_caret(page, '\\to d', 2)
        run_cmd(page, 'cycle-implication-arrow-at-caret')
        check('arrow cycle: to -> Leftrightarrow', '$c \\Leftrightarrow d$' in src(page), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-implication-arrow-at-caret')
        check('arrow cycle: outside math no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 9. Audit Logic & Implication Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$a -> b => c$ and $x <= y$ and $p <=> q$ and $forall x$ and $\\forall y$\n'
            'Text a -> b outside math.\n'
            '% $u -> v$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-logic-and-implication-notation')
        check('audit logic: opens modal', pop_open(page, 'pop-logic70-audit'))
        t = pop_text(page, 'pop-logic70-audit')
        check('audit logic: flags ASCII ->, => and <=> in math only', t.count('ASCII arrow "') == 3, t)
        check('audit logic: flags spelled-out forall', 'Spelled-out "forall"' in t and t.count('Spelled-out') == 1, t)
        check('audit logic: Jump buttons', jumps(page, 'pop-logic70-audit') == 4, str(jumps(page, 'pop-logic70-audit')))
        page.click('.pop-logic70-audit .chk-jump')
        settle(page, 250)
        check('audit logic: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$a \\Rightarrow b$ and $\\forall x$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-logic-and-implication-notation')
        check('audit logic: clean doc toasts, no modal', not pop_open(page, 'pop-logic70-audit') and 'clean' in toast_text(page), toast_text(page))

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
