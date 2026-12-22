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





WAVE69 = [
    ('insert-derivative-fraction', 'Insert Derivative Fraction'),
    ('cycle-derivative-notation', 'Cycle Derivative Notation at Caret'),
    ('audit-derivative-notation', 'Audit Derivative Notation'),
    ('insert-interval-notation', 'Insert Interval Notation'),
    ('cycle-interval-endpoint-brackets', 'Cycle Interval Endpoint Brackets'),
    ('audit-interval-and-range-notation', 'Audit Interval & Range Notation'),
    ('convert-greek-letter-names-to-commands', 'Convert Greek Letter Names to Commands'),
    ('cycle-greek-variant-at-caret', 'Cycle Greek Variant at Caret'),
    ('audit-greek-letters-outside-math', 'Audit Greek Letters Outside Math'),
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
        for cid, q in WAVE69:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 69 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 69 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 69 command', not any(n in ' '.join(bul) for _, n in WAVE69), str(bul[:6]))
        key(page, 'Escape', 120)

        # ---- 1. Insert Derivative Fraction ----
        doc = '\\documentclass{article}\n\\begin{document}\nSlope MARK here, and $z = VAL$.\n\nThe SELX term.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-derivative-fraction')
        d1 = src(page)
        check('deriv insert: outside math wrapped in $...$', 'MARK$\\frac{d y}{d x}$ here' in d1, d1)
        check('deriv insert: single undo restores original', undo_once(page, doc), src(page))
        check('deriv insert: redo reapplies', redo_once(page, d1), src(page))

        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, 'VAL', 3)
        run_cmd(page, 'insert-derivative-fraction')
        d2 = src(page)
        check('deriv insert: inside math no extra $', 'VAL\\frac{d y}{d x}$' in d2 and d2.count('$') == 2, d2)
        close_src_pane(page)

        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELX')
        run_cmd(page, 'insert-derivative-fraction')
        d3 = src(page)
        check('deriv insert: selection becomes partial-derivative numerator', 'The $\\frac{\\partial SELX}{\\partial x}$ term.' in d3, d3)
        check('deriv insert: selection form single undo', undo_once(page, doc), src(page))
        close_src_pane(page)

        # ---- 2. Cycle Derivative Notation at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$\\frac{d y}{d x} = 1$ and $f\'\' = 2$ and $\\ddot{g}$ and $\\frac{\\partial u}{\\partial x}$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\frac{d y}', 4)
        run_cmd(page, 'cycle-derivative-notation')
        c1 = src(page)
        check('deriv cycle: fraction -> prime', "$y' = 1$" in c1, c1)
        check('deriv cycle: single undo restores original', undo_once(page, doc), src(page))
        run_cmd(page, 'cycle-derivative-notation')
        run_cmd(page, 'cycle-derivative-notation')
        c2 = src(page)
        check('deriv cycle: prime -> dot', '$\\dot{y} = 1$' in c2, c2)
        run_cmd(page, 'cycle-derivative-notation')
        c3 = src(page)
        check('deriv cycle: dot -> fraction', '$\\frac{d y}{d x} = 1$' in c3, c3)
        key(page, 'Control+z', 350)
        key(page, 'Control+z', 350)
        key(page, 'Control+z', 350)
        check('deriv cycle: three undos step back to the original', src(page) == doc, src(page))

        src_mode_caret(page, "f''", 2)
        run_cmd(page, 'cycle-derivative-notation')
        check('deriv cycle: second-order prime -> ddot', '$\\ddot{f} = 2$' in src(page), src(page))
        src_mode_caret(page, '\\ddot{g}', 3)
        run_cmd(page, 'cycle-derivative-notation')
        check('deriv cycle: ddot -> second-order fraction', '$\\frac{d^2 g}{d x^2}$' in src(page), src(page))

        before = src(page)
        src_mode_caret(page, '\\partial u', 3)
        run_cmd(page, 'cycle-derivative-notation')
        check('deriv cycle: partial derivative left alone', src(page) == before and 'Partial' in toast_text(page), toast_text(page))
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-derivative-notation')
        check('deriv cycle: outside math no change', src(page) == before and 'math mode' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Derivative Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$\\frac{dy}{dx} + \\frac{\\mathrm{d} y}{\\mathrm{d} x} + \\frac{d}{dx} f + \\frac{a}{b}$ and $f\'$.\n'
            '% $\\frac{dy}{dx}$ in a comment\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-derivative-notation')
        check('audit deriv: opens modal', pop_open(page, 'pop-deriv69-audit'))
        t = pop_text(page, 'pop-deriv69-audit')
        check('audit deriv: flags italic d in dy/dx and d/dx only', t.count('Italic "d" in derivative fraction') == 2, t)
        check('audit deriv: flags mixed prime and fraction styles', 'Mixed prime and fraction' in t, t)
        check('audit deriv: Jump buttons', jumps(page, 'pop-deriv69-audit') == 3, str(jumps(page, 'pop-deriv69-audit')))
        page.click('.pop-deriv69-audit .chk-jump')
        settle(page, 250)
        check('audit deriv: Jump closes modal', not pop_open(page, 'pop-deriv69-audit'))
        check('audit deriv: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$\\frac{\\mathrm{d}y}{\\mathrm{d}x}$ and $\\frac{a}{b}$ and $\\frac{\\partial y}{\\partial x}$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-derivative-notation')
        check('audit deriv: clean doc toasts, no modal', not pop_open(page, 'pop-deriv69-audit') and 'consistent' in toast_text(page), toast_text(page))

        # ---- 4. Insert Interval Notation ----
        doc = '\\documentclass{article}\n\\begin{document}\nDomain MARK here and $x \\in SELR$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        select_range(page, 'MARK')
        run_cmd(page, 'insert-interval-notation')
        i1 = src(page)
        check('interval insert: wraps selection outside math in $...$', 'Domain $\\left[ MARK \\right]$ here' in i1, i1)
        check('interval insert: single undo restores original', undo_once(page, doc), src(page))
        check('interval insert: redo reapplies', redo_once(page, i1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELR')
        run_cmd(page, 'insert-interval-notation')
        check('interval insert: inside math wraps selection, no extra $', '$x \\in \\left[ SELR \\right]$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-interval-notation')
        check('interval insert: caret gets [a, b] scaffold', 'MARK$\\left[ a, b \\right]$ here' in src(page), src(page))

        # ---- 5. Cycle Interval Endpoint Brackets ----
        doc = '\\documentclass{article}\n\\begin{document}\n$x \\in [a, b]$ and $\\left( 0, \\infty \\right)$ and $f(x) = 1$ and $\\sqrt[3]{x}$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '[a, b]', 3)
        seq = []
        for _ in range(4):
            run_cmd(page, 'cycle-interval-endpoint-brackets')
            seq.append(src(page).split(' and ')[0].split('$x \\in ')[1].rstrip('$'))
        check('interval cycle: [] -> () -> [) -> (] -> []', seq == ['(a, b)', '[a, b)', '(a, b]', '[a, b]'], str(seq))
        check('interval cycle: single undo reverts one step', undo_once(page, doc.replace('[a, b]', '(a, b]')), src(page))

        src_mode_caret(page, '\\infty', 2)
        run_cmd(page, 'cycle-interval-endpoint-brackets')
        check('interval cycle: keeps \\left/\\right prefixes', '$\\left[ 0, \\infty \\right)$' in src(page), src(page))
        before = src(page)
        src_mode_caret(page, 'f(x)', 2)
        run_cmd(page, 'cycle-interval-endpoint-brackets')
        check('interval cycle: f(x) is not an interval', src(page) == before, src(page))
        src_mode_caret(page, '\\sqrt[3]', 6)
        run_cmd(page, 'cycle-interval-endpoint-brackets')
        check('interval cycle: optional argument [3] untouched', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 6. Audit Interval & Range Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$\\left[ 0, 1$ and $\\left[ 0-1 \\right]$ and $[a-b]$ and $[-1, 1]$ and $[x-1]$ and $(0-1)$ and $x \\right)$\n'
            '\\begin{itemize}\\item[a] item\\end{itemize}\n'
            '% $\\left[ 2, 3$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-interval-and-range-notation')
        check('audit interval: opens modal', pop_open(page, 'pop-interv69-audit'))
        t = pop_text(page, 'pop-interv69-audit')
        check('audit interval: flags unclosed \\left[ and stray \\right)', '"\\left[" without matching \\right' in t and '"\\right)" without matching \\left' in t, t)
        check('audit interval: flags hyphen ranges [0-1] and [a-b] only', t.count('Hyphen range') == 2 and '"x-1"' not in t and '"(0-1)"' not in t.replace('inside ( )', ''), t)
        check('audit interval: Jump buttons', jumps(page, 'pop-interv69-audit') == 4, str(jumps(page, 'pop-interv69-audit')))
        close_pops(page)
        check('audit interval: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$x \\in [0, 1]$ and $\\left[ -1, 1 \\right)$ and $[x-1]$ and $\\sqrt[3]{x}$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-interval-and-range-notation')
        check('audit interval: clean doc toasts, no modal', not pop_open(page, 'pop-interv69-audit') and 'look clean' in toast_text(page), toast_text(page))

        # ---- 7. Convert Greek Letter Names to Commands ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            'Let $alpha + beta_1 + \\gamma + \\text{alpha} + Delta x + alphabet$ and alpha outside.\n\n'
            'Other $delta$.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'beta_1', 1)
        run_cmd(page, 'convert-greek-letter-names-to-commands')
        g1 = src(page)
        check('greek convert: names in math become commands', 'Let $\\alpha + \\beta_1 + \\gamma + \\text{alpha} + \\Delta x + alphabet$ and alpha outside.' in g1, g1)
        check('greek convert: other paragraphs untouched', 'Other $delta$.' in g1, g1)
        check('greek convert: single undo restores original', undo_once(page, doc), src(page))
        check('greek convert: redo reapplies', redo_once(page, g1), src(page))
        run_cmd(page, 'convert-greek-letter-names-to-commands')
        check('greek convert: nothing left in paragraph toasts', 'No spelled-out Greek' in toast_text(page), toast_text(page))

        # ---- 8. Cycle Greek Variant at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$\\epsilon_i + \\varphi + \\alpha$\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\epsilon', 3)
        run_cmd(page, 'cycle-greek-variant-at-caret')
        v1 = src(page)
        check('greek variant: epsilon -> varepsilon', '$\\varepsilon_i + \\varphi + \\alpha$' in v1, v1)
        check('greek variant: single undo restores original', undo_once(page, doc), src(page))
        check('greek variant: redo reapplies', redo_once(page, v1), src(page))
        run_cmd(page, 'cycle-greek-variant-at-caret')
        check('greek variant: varepsilon -> epsilon', src(page) == doc, src(page))
        src_mode_caret(page, '\\varphi', 2)
        run_cmd(page, 'cycle-greek-variant-at-caret')
        check('greek variant: varphi -> phi', '$\\epsilon_i + \\phi + \\alpha$' in src(page), src(page))
        before = src(page)
        src_mode_caret(page, '\\alpha', 2)
        run_cmd(page, 'cycle-greek-variant-at-caret')
        check('greek variant: alpha has no variant, unchanged', src(page) == before and 'Place the caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 9. Audit Greek Letters Outside Math ----
        doc = (
            '\\documentclass{article}\n\\newcommand{\\al}{\\alpha}\n\\begin{document}\n'
            'The \\alpha here and $\\beta$ and \\(\\gamma\\) and \\[ \\Delta \\] and \\begin{equation}\\omega\\end{equation}\n'
            'Also \\pi in text.\n'
            '% \\theta comment\n'
            '\\begin{verbatim}\n\\beta\n\\end{verbatim}\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-greek-letters-outside-math')
        check('audit greek: opens modal', pop_open(page, 'pop-greek69-audit'))
        t = pop_text(page, 'pop-greek69-audit')
        check('audit greek: flags \\alpha and \\pi outside math only', '\\alpha outside math mode' in t and '\\pi outside math mode' in t and t.count('outside math mode') == 2, t)
        check('audit greek: preamble, comments, verbatim skipped', 'Line 2 ' not in t and '\\theta' not in t and '\\beta outside' not in t, t)
        check('audit greek: Jump buttons', jumps(page, 'pop-greek69-audit') == 2, str(jumps(page, 'pop-greek69-audit')))
        page.click('.pop-greek69-audit .chk-jump')
        settle(page, 250)
        check('audit greek: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$\\alpha$ and \\(\\beta\\).\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-greek-letters-outside-math')
        check('audit greek: clean doc toasts, no modal', not pop_open(page, 'pop-greek69-audit') and 'No Greek letters outside' in toast_text(page), toast_text(page))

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
