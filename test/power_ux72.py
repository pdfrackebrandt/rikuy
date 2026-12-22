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


WAVE72 = [
    ('insert-limit', 'Insert Limit'),
    ('cycle-limit-operator-at-caret', 'Cycle Limit Operator at Caret'),
    ('audit-limit-notation', 'Audit Limit Notation'),
    ('insert-definite-integral', 'Insert Definite Integral'),
    ('cycle-integral-symbol-at-caret', 'Cycle Integral Symbol at Caret'),
    ('audit-integral-notation', 'Audit Integral Notation'),
    ('insert-centered-dots', 'Insert Centered Dots'),
    ('cycle-dots-at-caret', 'Cycle Dots at Caret'),
    ('audit-ellipsis-and-dots-in-math', 'Audit Ellipsis & Dots in Math'),
]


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
        for cid, q in WAVE72:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 72 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 72 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 72 command', not any(n in ' '.join(bul) for _, n in WAVE72), str(bul[:6]))
        key(page, 'Escape', 120)

        # ---- 1. Insert Limit ----
        doc = '\\documentclass{article}\n\\begin{document}\nLim MARK here and $z = SELR$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-limit')
        l1 = src(page)
        check('limit insert: caret scaffold wrapped in $...$', 'MARK$\\lim_{x \\to a}$ here' in l1, l1)
        check('limit insert: single undo restores original', undo_once(page, doc), src(page))
        check('limit insert: redo reapplies', redo_once(page, l1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELR')
        run_cmd(page, 'insert-limit')
        check('limit insert: inside math selection becomes condition, no extra $', '$z = \\lim_{SELR}$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 2. Cycle Limit Operator at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$\\lim_{x \\to 0} f(x)$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\lim_', 2)
        seq = []
        for _ in range(5):
            run_cmd(page, 'cycle-limit-operator-at-caret')
            seq.append(src(page).splitlines()[2].split(' and ')[0])
        check('limit cycle: lim -> limsup -> liminf -> varlimsup -> varliminf -> lim',
              seq == ['$\\limsup_{x \\to 0} f(x)$', '$\\liminf_{x \\to 0} f(x)$', '$\\varlimsup_{x \\to 0} f(x)$', '$\\varliminf_{x \\to 0} f(x)$', '$\\lim_{x \\to 0} f(x)$'], str(seq))
        run_cmd(page, 'cycle-limit-operator-at-caret')
        check('limit cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-limit-operator-at-caret')
        check('limit cycle: nothing at caret, no change', src(page) == before and 'limit' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Limit Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$\\lim_{x \\to 0} f$ and $lim_{x} g$ and $\\lim h$ and $\\lim_{x -> 0} k$ and $\\limsup_n a$ and $\\varlimsup_n b$\n'
            '% $lim$ and $\\lim$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-limit-notation')
        check('audit limit: opens modal', pop_open(page, 'pop-limit72-audit'))
        t = pop_text(page, 'pop-limit72-audit')
        check('audit limit: flags bare lim', t.count('Bare "lim" in math') == 1, t)
        check('audit limit: flags lim without condition', t.count('without a limit condition') == 1, t)
        check('audit limit: flags -> arrow', 'Arrow "->" in a limit condition' in t, t)
        check('audit limit: flags mixed limsup style', t.count('style') >= 1 and 'Mixed "\\' in t, t)
        check('audit limit: Jump buttons', jumps(page, 'pop-limit72-audit') == 4, str(jumps(page, 'pop-limit72-audit')))
        page.click('.pop-limit72-audit .chk-jump')
        settle(page, 250)
        check('audit limit: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$\\lim_{n \\to \\infty} a_n = L$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-limit-notation')
        check('audit limit: clean doc toasts, no modal', not pop_open(page, 'pop-limit72-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 4. Insert Definite Integral ----
        doc = '\\documentclass{article}\n\\begin{document}\nInt MARK here and $z = SELI$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-definite-integral')
        i1 = src(page)
        check('integral insert: caret scaffold wrapped in $...$', 'MARK$\\int_{a}^{b} f(x) \\, \\mathrm{d}x$ here' in i1, i1)
        check('integral insert: single undo restores original', undo_once(page, doc), src(page))
        check('integral insert: redo reapplies', redo_once(page, i1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELI')
        run_cmd(page, 'insert-definite-integral')
        check('integral insert: inside math selection becomes integrand, no extra $', '$z = \\int_{a}^{b} SELI \\, \\mathrm{d}x$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 5. Cycle Integral Symbol at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$\\int_0^1 x \\, dx$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\int_0', 2)
        seq = []
        for _ in range(4):
            run_cmd(page, 'cycle-integral-symbol-at-caret')
            seq.append(src(page).splitlines()[2].split(' and ')[0])
        check('integral cycle: int -> iint -> iiint -> oint -> int',
              seq == ['$\\iint_0^1 x \\, dx$', '$\\iiint_0^1 x \\, dx$', '$\\oint_0^1 x \\, dx$', '$\\int_0^1 x \\, dx$'], str(seq))
        run_cmd(page, 'cycle-integral-symbol-at-caret')
        check('integral cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-integral-symbol-at-caret')
        check('integral cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 6. Audit Integral Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$\\int_0^1 f \\, \\mathrm{d}x$ and $\\int_ab g \\, dx$ and $\\int^1_0 h \\, \\mathrm{d}x$ and $\\int_\\infty^2 k$\n'
            '% $\\int_cd$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-integral-notation')
        check('audit integral: opens modal', pop_open(page, 'pop-integ72-audit'))
        t = pop_text(page, 'pop-integ72-audit')
        check('audit integral: flags unbraced _ab', t.count('Unbraced limit') == 1 and '"_ab"' in t, t)
        check('audit integral: flags upper before lower', t.count('Upper limit written before') == 1, t)
        check('audit integral: flags mixed differential', 'Italic differential beside' in t, t)
        check('audit integral: Jump buttons', jumps(page, 'pop-integ72-audit') == 3, str(jumps(page, 'pop-integ72-audit')))
        page.click('.pop-integ72-audit .chk-jump')
        settle(page, 250)
        check('audit integral: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$\\int_0^1 f \\, dx$ and $\\int_a^b g \\, dx$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-integral-notation')
        check('audit integral: clean doc toasts, no modal', not pop_open(page, 'pop-integ72-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 7. Insert Centered Dots ----
        doc = '\\documentclass{article}\n\\begin{document}\nDots MARK here and $x_1 + SELD + x_n$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-centered-dots')
        d1 = src(page)
        check('dots insert: caret scaffold wrapped in $...$', 'MARK$\\cdots$ here' in d1, d1)
        check('dots insert: single undo restores original', undo_once(page, doc), src(page))
        check('dots insert: redo reapplies', redo_once(page, d1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELD')
        run_cmd(page, 'insert-centered-dots')
        check('dots insert: inside math replaces selection, no extra $', '$x_1 + \\cdots + x_n$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 8. Cycle Dots at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$x_1, \\ldots, x_n$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\ldots', 3)
        seq = []
        for _ in range(5):
            run_cmd(page, 'cycle-dots-at-caret')
            seq.append(src(page).splitlines()[2].split(' and ')[0])
        check('dots cycle: ldots -> cdots -> dots -> dotsb -> dotsc -> ldots',
              seq == ['$x_1, \\cdots, x_n$', '$x_1, \\dots, x_n$', '$x_1, \\dotsb, x_n$', '$x_1, \\dotsc, x_n$', '$x_1, \\ldots, x_n$'], str(seq))
        run_cmd(page, 'cycle-dots-at-caret')
        check('dots cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-dots-at-caret')
        check('dots cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 9. Audit Ellipsis & Dots in Math ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$a_1, \\ldots, a_n$ and $a_1, \\dots, a_n$ and $x_1 + \\ldots + x_n$ and $1 + ... + n$\n'
            '% $...$ and $x + \\ldots + y$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-ellipsis-and-dots-in-math')
        check('audit dots: opens modal', pop_open(page, 'pop-dots72-audit'))
        t = pop_text(page, 'pop-dots72-audit')
        check('audit dots: flags literal ...', t.count('Literal "..." in math') == 1, t)
        check('audit dots: flags ldots between operators', t.count('between operators') >= 1 and '"\\ldots" between operators' in t, t)
        check('audit dots: flags mixed dots style', 'differ from' in t, t)
        check('audit dots: Jump buttons', jumps(page, 'pop-dots72-audit') == 3, str(jumps(page, 'pop-dots72-audit')))
        page.click('.pop-dots72-audit .chk-jump')
        settle(page, 250)
        check('audit dots: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$a_1, \\ldots, a_n$ and $x_1 + \\cdots + x_n$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-ellipsis-and-dots-in-math')
        check('audit dots: clean doc toasts, no modal', not pop_open(page, 'pop-dots72-audit') and 'clean' in toast_text(page), toast_text(page))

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
