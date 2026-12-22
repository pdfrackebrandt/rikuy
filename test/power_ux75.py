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





WAVE75 = [
    ('insert-union', 'Insert Union'),
    ('cycle-set-operation-at-caret', 'Cycle Set Operation at Caret'),
    ('audit-set-operation-notation', 'Audit Set Operation Notation'),
    ('insert-maps-to', 'Insert Maps-To'),
    ('cycle-function-arrow-at-caret', 'Cycle Function Arrow at Caret'),
    ('audit-function-arrow-notation', 'Audit Function Arrow & Map Notation'),
    ('insert-real-number-set', 'Insert Real Number Set'),
    ('cycle-number-set-at-caret', 'Cycle Number Set at Caret'),
    ('audit-number-set-notation', 'Audit Number Set Notation'),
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
        for cid, q in WAVE75:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 75 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 75 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 75 command', not any(n in ' '.join(bul) for _, n in WAVE75), str(bul[:6]))
        key(page, 'Escape', 120)

        # ---- 1. Insert Union ----
        doc = '\\documentclass{article}\n\\begin{document}\nUnion MARK here and $z = SELS + 1$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-union')
        s1 = src(page)
        check('union insert: caret \\cup wrapped in $...$', 'MARK$\\cup$ here' in s1, s1)
        check('union insert: single undo restores original', undo_once(page, doc), src(page))
        check('union insert: redo reapplies', redo_once(page, s1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELS')
        run_cmd(page, 'insert-union')
        check('union insert: inside math replaces selection, no extra $', '$z = \\cup + 1$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 2. Cycle Set Operation at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$A \\cup B$ and $\\bigcup_i C$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\cup', 2)
        seq = []
        for _ in range(3):
            run_cmd(page, 'cycle-set-operation-at-caret')
            seq.append(line3(page))
        check('set op cycle: cup -> cap -> setminus -> cup',
              seq == ['$A \\cap B$', '$A \\setminus B$', '$A \\cup B$'], str(seq))
        src_mode_caret(page, '\\bigcup', 3)
        seq = []
        for _ in range(3):
            run_cmd(page, 'cycle-set-operation-at-caret')
            seq.append(src(page).splitlines()[2].split(' and ')[1])
        check('set op cycle: bigcup -> bigcap -> bigsqcup -> bigcup',
              seq == ['$\\bigcap_i C$', '$\\bigsqcup_i C$', '$\\bigcup_i C$'], str(seq))
        run_cmd(page, 'cycle-set-operation-at-caret')
        check('set op cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-set-operation-at-caret')
        check('set op cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Set Operation Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$A \\cup B$ and $A union B$ and $C ∪ D$ and $E \\union F$\n'
            '% $A union B$ and $C ∪ D$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-set-operation-notation')
        check('audit set op: opens modal', pop_open(page, 'pop-setop75-audit'))
        t = pop_text(page, 'pop-setop75-audit')
        check('audit set op: flags spelled-out union', t.count('Spelled-out "union" in math') == 1, t)
        check('audit set op: flags Unicode ∪', t.count('Unicode "∪" in math') == 1, t)
        check('audit set op: flags deprecated \\union', t.count('Deprecated "\\union"') == 1, t)
        check('audit set op: Jump buttons', jumps(page, 'pop-setop75-audit') == 3, str(jumps(page, 'pop-setop75-audit')))
        page.click('.pop-setop75-audit .chk-jump')
        settle(page, 250)
        check('audit set op: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$A \\cup B$ and $C \\cap D \\setminus E$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-set-operation-notation')
        check('audit set op: clean doc toasts, no modal', not pop_open(page, 'pop-setop75-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 4. Insert Maps-To ----
        doc = '\\documentclass{article}\n\\begin{document}\nMap MARK here and $x SELM y$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-maps-to')
        a1 = src(page)
        check('mapsto insert: caret \\mapsto wrapped in $...$', 'MARK$\\mapsto$ here' in a1, a1)
        check('mapsto insert: single undo restores original', undo_once(page, doc), src(page))
        check('mapsto insert: redo reapplies', redo_once(page, a1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'SELM')
        run_cmd(page, 'insert-maps-to')
        check('mapsto insert: inside math replaces selection, no extra $', '$x \\mapsto y$.' in src(page) and src(page).count('$') == 2, src(page))
        close_src_pane(page)

        # ---- 5. Cycle Function Arrow at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$x \\to y$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\to', 2)
        seq = []
        for _ in range(5):
            run_cmd(page, 'cycle-function-arrow-at-caret')
            seq.append(line3(page))
        check('arrow cycle: to -> mapsto -> rightarrow -> longrightarrow -> hookrightarrow -> to',
              seq == ['$x \\mapsto y$', '$x \\rightarrow y$', '$x \\longrightarrow y$', '$x \\hookrightarrow y$', '$x \\to y$'], str(seq))
        run_cmd(page, 'cycle-function-arrow-at-caret')
        check('arrow cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-function-arrow-at-caret')
        check('arrow cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 6. Audit Function Arrow & Map Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$f \\colon X \\to Y$ and $a -> b$ and $c |-> d$ and $e → f$ and $g : X \\to Y$\n'
            '% $a -> b$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-function-arrow-notation')
        check('audit arrow: opens modal', pop_open(page, 'pop-fnarrow75-audit'))
        t = pop_text(page, 'pop-fnarrow75-audit')
        check('audit arrow: flags ASCII ->', t.count('ASCII "->" in math') == 1, t)
        check('audit arrow: flags ASCII |->', t.count('ASCII "|->" in math') == 1, t)
        check('audit arrow: flags Unicode →', t.count('Unicode "→" in math') == 1, t)
        check('audit arrow: flags plain colon in signature', t.count('Plain ":" in function signature') == 1, t)
        check('audit arrow: Jump buttons', jumps(page, 'pop-fnarrow75-audit') == 4, str(jumps(page, 'pop-fnarrow75-audit')))
        page.click('.pop-fnarrow75-audit .chk-jump')
        settle(page, 250)
        check('audit arrow: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$f \\colon X \\to Y$ and $x \\mapsto y$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-function-arrow-notation')
        check('audit arrow: clean doc toasts, no modal', not pop_open(page, 'pop-fnarrow75-audit') and 'clean' in toast_text(page), toast_text(page))

        # ---- 7. Insert Real Number Set ----
        doc = '\\documentclass{article}\n\\begin{document}\nReal MARK here and $x \\in N$ and $y \\in SELR$.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-real-number-set')
        e1 = src(page)
        check('number set insert: caret \\mathbb{R} wrapped in $...$', 'MARK$\\mathbb{R}$ here' in e1, e1)
        check('number set insert: single undo restores original', undo_once(page, doc), src(page))
        check('number set insert: redo reapplies', redo_once(page, e1), src(page))
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_select(page, 'N')
        run_cmd(page, 'insert-real-number-set')
        check('number set insert: selected N becomes \\mathbb{N}', '$x \\in \\mathbb{N}$' in src(page) and src(page).count('$') == 4, src(page))
        close_src_pane(page)

        # ---- 8. Cycle Number Set at Caret ----
        doc = '\\documentclass{article}\n\\begin{document}\n$x \\in \\mathbb{R}$ and plain TXT.\n\\end{document}\n'
        load_doc(page, doc)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\mathbb{R}', 9)
        seq = []
        for _ in range(5):
            run_cmd(page, 'cycle-number-set-at-caret')
            seq.append(line3(page))
        check('number set cycle: R -> N -> Z -> Q -> C -> R',
              seq == ['$x \\in \\mathbb{N}$', '$x \\in \\mathbb{Z}$', '$x \\in \\mathbb{Q}$', '$x \\in \\mathbb{C}$', '$x \\in \\mathbb{R}$'], str(seq))
        run_cmd(page, 'cycle-number-set-at-caret')
        check('number set cycle: single undo reverts one step', undo_once(page, doc), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-number-set-at-caret')
        check('number set cycle: nothing at caret, no change', src(page) == before, src(page))
        close_src_pane(page)

        # ---- 9. Audit Number Set Notation ----
        doc = (
            '\\documentclass{article}\n\\begin{document}\n'
            '$x \\in \\mathbb{R}$ and $a \\in \\mathbf{R}$ and $b \\in \\Bbb{Z}$ and $c \\in ℝ$\n'
            '% $b \\in \\Bbb{Z}$\n'
            '\\end{document}\n'
        )
        load_doc(page, doc)
        settle(page, 300)
        run_cmd(page, 'audit-number-set-notation')
        check('audit number set: opens modal', pop_open(page, 'pop-numset75-audit'))
        t = pop_text(page, 'pop-numset75-audit')
        check('audit number set: flags bold R', t.count('Bold "R" used as a number set') == 1, t)
        check('audit number set: flags legacy \\Bbb', t.count('Legacy "\\Bbb"') == 1, t)
        check('audit number set: flags Unicode ℝ', t.count('Unicode "ℝ" in math') == 1, t)
        check('audit number set: Jump buttons', jumps(page, 'pop-numset75-audit') == 3, str(jumps(page, 'pop-numset75-audit')))
        page.click('.pop-numset75-audit .chk-jump')
        settle(page, 250)
        check('audit number set: read-only', src(page) == doc)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$x \\in \\mathbb{R}$ and $n \\in \\mathbb{N}$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-number-set-notation')
        check('audit number set: clean doc toasts, no modal', not pop_open(page, 'pop-numset75-audit') and 'clean' in toast_text(page), toast_text(page))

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
