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


WAVE71 = [
    ('insert-floor', 'Insert Floor'),
    ('cycle-floor-ceiling-at-caret', 'Cycle Floor / Ceiling at Caret'),
    ('audit-floor-and-ceiling-notation', 'Audit Floor & Ceiling Notation'),
    ('insert-congruence', 'Insert Congruence'),
    ('cycle-modulus-notation-at-caret', 'Cycle Modulus Notation at Caret'),
    ('audit-modulo-and-congruence-notation', 'Audit Modulo & Congruence Notation'),
    ('insert-big-o-term', 'Insert Big-O Term'),
    ('cycle-asymptotic-notation-at-caret', 'Cycle Asymptotic Notation at Caret'),
    ('audit-asymptotic-notation', 'Audit Asymptotic Notation'),
]


def open_src_pane(page):
    if not src_pane_open(page):
        key(page, 'Control+Alt+\\', 500)


def close_src_pane(page):
    if src_pane_open(page):
        key(page, 'Control+Alt+\\', 400)


def line_with(page, needle):
    return [l for l in src(page).splitlines() if needle in l]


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
        for cid, q in WAVE71:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 71 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 71 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 71 command', not any(n in ' '.join(bul) for _, n in WAVE71), str(bul[:6]))
        key(page, 'Escape', 120)

        # ---- 1. Insert Floor ----
        doc = '\\documentclass{article}\n\\begin{document}\nFloor MARK here and $x = SELR$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-floor')
        f1 = src(page)
        check('floor insert: caret scaffold wrapped in $...$', 'MARK$\\lfloor x \\rfloor$ here' in f1, f1)
        check('floor insert: single undo restores original', undo_once(page, doc), src(page))
        check('floor insert: redo reapplies', redo_once(page, f1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELR')
        run_cmd(page, 'insert-floor')
        check('floor insert: inside math wraps selection, no extra $', '$x = \\lfloor SELR \\rfloor$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 2. Cycle Floor / Ceiling at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$\\lfloor x \\rfloor = 1$ and $\\left\\lceil y \\right\\rceil$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\lfloor x', 4)
        seq = []
        for _ in range(4):
            run_cmd(page, 'cycle-floor-ceiling-at-caret')
            seq.append(src(page).split(' and ')[0].splitlines()[2])
        check('floor cycle: floor -> ceiling -> sized floor -> sized ceiling -> floor',
              seq == ['$\\lceil x \\rceil = 1$', '$\\left\\lfloor x \\right\\rfloor = 1$', '$\\left\\lceil x \\right\\rceil = 1$', '$\\lfloor x \\rfloor = 1$'], str(seq))
        check('floor cycle: single undo reverts one step', undo_once(page, doc.replace('\\lfloor x \\rfloor', '\\left\\lceil x \\right\\rceil')), src(page))
        src_mode_caret(page, 'left\\\\lceil y'.replace('\\\\', '\\'), 3)
        run_cmd(page, 'cycle-floor-ceiling-at-caret')
        check('floor cycle: sized ceiling -> floor', '$\\lfloor y \\rfloor$' in src(page), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-floor-ceiling-at-caret')
        check('floor cycle: nothing at caret, no change', src(page) == before and 'floor' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Floor & Ceiling Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$\\lfloor x + \\lceil y \\rceil$ and $z = [n+1] + 1$ and $\\lfloor w \\rfloor$ and $\\left\\lfloor v \\right\\rfloor$\n'
            '% $\\lceil q$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-floor-and-ceiling-notation')
        check('audit floor: opens modal', pop_open(page, 'pop-floor71-audit'))
        t = pop_text(page, 'pop-floor71-audit')
        check('audit floor: flags unmatched lfloor', 'Unmatched "\\lfloor"' in t and t.count('Unmatched') == 1, t)
        check('audit floor: flags square brackets', 'Square brackets "[n+1]"' in t, t)
        check('audit floor: flags mixed sizing', 'beside \\left' in t, t)
        check('audit floor: Jump buttons', jumps(page, 'pop-floor71-audit') == 4, str(jumps(page, 'pop-floor71-audit')))
        page.click('.pop-floor71-audit .chk-jump')
        settle(page, 250)
        check('audit floor: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$\\lfloor x \\rfloor + \\lceil y \\rceil$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-floor-and-ceiling-notation')
        check('audit floor: clean doc toasts, no modal', not pop_open(page, 'pop-floor71-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 4. Insert Congruence ----
        doc = '\\documentclass{article}\n\\begin{document}\nCong MARK here and $SELC + 1$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-congruence')
        c1 = src(page)
        check('congruence insert: outside math wrapped in $...$', 'MARK$a \\equiv b \\pmod{n}$ here' in c1, c1)
        check('congruence insert: amsmath added when missing', '\\usepackage{amsmath}' in c1, c1)
        check('congruence insert: single undo restores original (text + package)', undo_once(page, doc), src(page))
        check('congruence insert: redo reapplies', redo_once(page, c1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELC')
        run_cmd(page, 'insert-congruence')
        check('congruence insert: selection becomes left side, inside math no extra $', '$SELC \\equiv b \\pmod{n} + 1$' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 5. Cycle Modulus Notation at Caret ----
        doc = '\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\n$a \\equiv b \\pmod{n}$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\pmod', 3)
        seq = []
        for _ in range(4):
            run_cmd(page, 'cycle-modulus-notation-at-caret')
            seq.append(src(page).splitlines()[3].split(' and ')[0])
        check('modulus cycle: pmod -> mod -> bmod -> (mod n) -> pmod',
              seq == ['$a \\equiv b \\mod{n}$', '$a \\equiv b \\bmod n$', '$a \\equiv b (\\mathrm{mod}\\ n)$', '$a \\equiv b \\pmod{n}$'], str(seq))
        check('modulus cycle: single undo reverts one step', undo_once(page, doc.replace('\\pmod{n}', '(\\mathrm{mod}\\ n)')), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-modulus-notation-at-caret')
        check('modulus cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 6. Audit Modulo & Congruence Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$a \\equiv b \\pmod{n}$ and $c \\equiv d \\bmod m$ and $e = f mod g$ and $h \\equiv k$\n'
            '% $p mod q$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-modulo-and-congruence-notation')
        check('audit mod: opens modal', pop_open(page, 'pop-mod71-audit'))
        t = pop_text(page, 'pop-mod71-audit')
        check('audit mod: flags bare mod', 'Bare "mod" in math' in t and t.count('Bare "mod"') == 1, t)
        check('audit mod: flags equiv without modulus', t.count('without a modulus') == 1, t)
        check('audit mod: flags mixed style', 'Modulus style "\\bmod n"' in t, t)
        check('audit mod: flags missing amsmath', 'without amsmath' in t, t)
        check('audit mod: Jump buttons', jumps(page, 'pop-mod71-audit') == 4, str(jumps(page, 'pop-mod71-audit')))
        page.click('.pop-mod71-audit .chk-jump')
        settle(page, 250)
        check('audit mod: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\n$a \\equiv b \\pmod{n}$ and $c \\equiv d \\pmod{m}$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-modulo-and-congruence-notation')
        check('audit mod: clean doc toasts, no modal', not pop_open(page, 'pop-mod71-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 7. Insert Big-O Term ----
        doc = '\\documentclass{article}\n\\begin{document}\nRuns MARK here and $T(n) = SELO$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        select_range(page, 'MARK')
        run_cmd(page, 'insert-big-o-term')
        o1 = src(page)
        check('big-o insert: wraps selection outside math in $...$', 'Runs $O(MARK)$ here' in o1, o1)
        check('big-o insert: single undo restores original', undo_once(page, doc), src(page))
        check('big-o insert: redo reapplies', redo_once(page, o1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELO')
        run_cmd(page, 'insert-big-o-term')
        check('big-o insert: inside math wraps selection, no extra $', '$T(n) = O(SELO)$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 8. Cycle Asymptotic Notation at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$T = O(n \\log n)$ and $\\mathcal{O}(n^2)$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, 'O(n \\log', 1)
        seq = []
        for _ in range(5):
            run_cmd(page, 'cycle-asymptotic-notation-at-caret')
            seq.append(src(page).split(' and ')[0].splitlines()[2])
        check('asymp cycle: O -> o -> Theta -> Omega -> mathcal O -> O',
              seq == ['$T = o(n \\log n)$', '$T = \\Theta(n \\log n)$', '$T = \\Omega(n \\log n)$', '$T = \\mathcal{O}(n \\log n)$', '$T = O(n \\log n)$'], str(seq))
        check('asymp cycle: single undo reverts one step', undo_once(page, doc.replace('O(n \\log n)', '\\mathcal{O}(n \\log n)')), src(page))
        src_mode_caret(page, '\\mathcal{O}(n^2)', 4)
        run_cmd(page, 'cycle-asymptotic-notation-at-caret')
        check('asymp cycle: mathcal O -> O', '$O(n^2)$' in src(page), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-asymptotic-notation-at-caret')
        check('asymp cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 9. Audit Asymptotic Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$O(n)$ and $O(n^2)$ and $\\mathcal{O}(n^3)$ and $o(n)$ and runs in O(n log n) time.\n'
            '% $O(m)$ and \\mathcal{O}(m) and o(m) O(m log m)\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-asymptotic-notation')
        check('audit asymp: opens modal', pop_open(page, 'pop-asymp71-audit'))
        t = pop_text(page, 'pop-asymp71-audit')
        check('audit asymp: flags mixed big-O style', t.count('Big-O style') == 1, t)
        check('audit asymp: flags lowercase o beside big-O', 'Lowercase "o(n)"' in t, t)
        check('audit asymp: flags O(n log n) outside math', '"O(n log n)" outside math mode' in t, t)
        check('audit asymp: Jump buttons', jumps(page, 'pop-asymp71-audit') == 3, str(jumps(page, 'pop-asymp71-audit')))
        page.click('.pop-asymp71-audit .chk-jump')
        settle(page, 250)
        check('audit asymp: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$O(n) + O(n^2)$ and $O(n \\log n)$ in math.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-asymptotic-notation')
        check('audit asymp: clean doc toasts, no modal', not pop_open(page, 'pop-asymp71-audit') and 'clean' in toast_text(page), toast_text(page))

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
