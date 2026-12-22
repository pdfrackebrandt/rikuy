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







WAVE82 = [
    ('insert-degree', 'Insert Degree Symbol'),
    ('cycle-degree-at-caret', 'Cycle Degree Symbol at Caret'),
    ('audit-degree-notation', 'Audit Degree Notation'),
    ('insert-diagarrow', 'Insert Northeast Arrow'),
    ('cycle-diagarrow-at-caret', 'Cycle Diagonal Arrow at Caret'),
    ('audit-diagarrow-notation', 'Audit Diagonal Arrow Notation'),
    ('insert-real-part', 'Insert Real Part'),
    ('cycle-reim-at-caret', 'Cycle Real / Imaginary Part at Caret'),
    ('audit-reim-notation', 'Audit Real & Imaginary Part Notation'),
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
        for cid, q in WAVE82:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 82 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 82 commands', zero_keys, str(tm_details))
        key(page, 'Alt+q', 180)
        page.keyboard.type('bul')
        settle(page, 300)
        bul = page.evaluate("() => [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')].map(r => r.textContent)")
        check('"bul" search shows no Wave 82 command', not any(n in ' '.join(bul) for _, n in WAVE82), str(bul[:6]))
        key(page, 'Escape', 120)


        MARK = '\\documentclass{article}\n\\begin{document}\nNote MARK here and $z = SELA + 1$.\n\\end{document}\n'
        BASE = '\\documentclass{article}\n\\begin{document}\n'

        # ---- 1. Insert Degree Symbol ----
        insert_cases(page, 'insert-degree', 'degree', '^{\\circ}', MARK, 'SELA', '$z = ^{\\circ} + 1$.')

        # ---- 2. Cycle Degree Symbol at Caret ----
        DEG = BASE + '$90^{\\circ}$ and $f \\circ g$ and $45^\\circ$ and plain TXT.\n\\end{document}\n'
        DEG1 = DEG.replace('$90^{\\circ}$', '$90\\degree$').replace('\\begin{document}', '\\usepackage{gensymb}\n\\begin{document}')
        load_doc(page, DEG)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '90^{\\circ}', 4)
        run_cmd(page, 'cycle-degree-at-caret')
        check('degree cycle: ^{\\circ} -> ^\\circ', '$90^\\circ$' in src(page) and 'gensymb' not in src(page), src(page))
        check('degree cycle: single undo reverts one step', undo_once(page, DEG), src(page))
        run_cmd(page, 'cycle-degree-at-caret')
        run_cmd(page, 'cycle-degree-at-caret')
        check('degree cycle: ^\\circ -> \\degree adds \\usepackage{gensymb}', src(page) == DEG1, src(page))
        check('degree cycle: single undo reverts symbol and package together', undo_once(page, DEG.replace('$90^{\\circ}$', '$90^\\circ$')), src(page))
        run_cmd(page, 'cycle-degree-at-caret')
        src_mode_caret(page, '90\\degree', 4)
        run_cmd(page, 'cycle-degree-at-caret')
        check('degree cycle: \\degree -> ^{\\circ}', '$90^{\\circ}$' in src(page), src(page))
        before = src(page)
        src_mode_caret(page, 'f \\circ g', 3)
        run_cmd(page, 'cycle-degree-at-caret')
        check('degree cycle: plain \\circ (composition) is not a degree sign, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-degree-at-caret')
        check('degree cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 3. Audit Degree Notation ----
        audit(page, 'audit-degree-notation', 'pop-degree82-audit',
              BASE + '$90^o$ and $45^{o}$ and $30°$ and $\\theta = 60 degrees$ and $x^{\\circ}$\n'
              '% $90^o$ and $30°$\n'
              '\\end{document}\n',
              [('used as a degree sign', 2), ('Unicode "°" in math', 1), ('Spelled-out "degrees" in math', 1)],
              BASE + '$90^{\\circ}$ and $x^o$ and $f \\circ g$\n\\end{document}\n',
              'audit degree')

        # ---- 4. Insert Northeast Arrow ----
        insert_cases(page, 'insert-diagarrow', 'diagonal arrow', '\\nearrow', MARK, 'SELA', '$z = \\nearrow + 1$.')

        # ---- 5. Cycle Diagonal Arrow at Caret ----
        cycle(page, 'cycle-diagarrow-at-caret', BASE + '$x \\nearrow y$ and $\\to$ and plain TXT.\n\\end{document}\n',
              '\\nearrow y', 3,
              ['$x \\searrow y$', '$x \\swarrow y$', '$x \\nwarrow y$', '$x \\nearrow y$'],
              'diagonal arrow cycle', 'caret')

        # ---- 6. Audit Diagonal Arrow Notation ----
        audit(page, 'audit-diagarrow-notation', 'pop-diagarrow82-audit',
              BASE + '$x \\nearrow y$ and $a ↗ b$ and $c ↙ d$ and $e = searrow f$ and $p \\to q$\n'
              '% $a ↗ b$\n'
              '\\end{document}\n',
              [('Unicode "↗" in math', 1), ('Unicode "↙" in math', 1), ('Spelled-out "searrow" in math', 1)],
              BASE + '$x \\nearrow y$ and $p \\to q$\n\\end{document}\n',
              'audit diagonal arrow')

        # ---- 7. Insert Real Part ----
        insert_cases(page, 'insert-real-part', 'real part', '\\Re', MARK, 'SELA', '$z = \\Re + 1$.')

        # ---- 8. Cycle Real / Imaginary Part at Caret ----
        RI = BASE + '$\\Re z$ and $\\Im w$ and plain TXT.\n\\end{document}\n'
        RI1 = RI.replace('$\\Re z$', '$\\operatorname{Re} z$').replace('\\begin{document}', '\\usepackage{amsmath}\n\\begin{document}')
        RI2 = RI1.replace('$\\operatorname{Re} z$', '$\\mathrm{Re} z$')
        load_doc(page, RI)
        settle(page, 300)
        open_src_pane(page)
        src_mode_caret(page, '\\Re z', 2)
        run_cmd(page, 'cycle-reim-at-caret')
        check('reim cycle: \\Re -> \\operatorname{Re} adds \\usepackage{amsmath}', src(page) == RI1, src(page))
        check('reim cycle: single undo reverts symbol and package together', undo_once(page, RI), src(page))
        check('reim cycle: redo reapplies symbol and package', redo_once(page, RI1), src(page))
        run_cmd(page, 'cycle-reim-at-caret')
        check('reim cycle: \\operatorname{Re} -> \\mathrm{Re}', src(page) == RI2, src(page))
        run_cmd(page, 'cycle-reim-at-caret')
        check('reim cycle: \\mathrm{Re} -> \\Re', '$\\Re z$' in src(page), src(page))
        src_mode_caret(page, '\\Im w', 2)
        run_cmd(page, 'cycle-reim-at-caret')
        check('reim cycle: \\Im -> \\operatorname{Im}', '$\\operatorname{Im} w$' in src(page), src(page))
        before = src(page)
        src_mode_caret(page, 'plain TXT', 6)
        run_cmd(page, 'cycle-reim-at-caret')
        check('reim cycle: nothing at caret, no change', src(page) == before and 'caret' in toast_text(page), toast_text(page))
        close_src_pane(page)

        # ---- 9. Audit Real & Imaginary Part Notation ----
        audit(page, 'audit-reim-notation', 'pop-reim82-audit',
              BASE + '$\\Re z$ and $Re(z)$ and $Im(w)$ and $\\mathfrak{R} z$ and $ℜ z$ and $the real part$\n'
              '% $Re(z)$\n'
              '\\end{document}\n',
              [('Italic "Re" used as an operator', 1), ('Italic "Im" used as an operator', 1), ('Unicode "ℜ" in math', 1), ('Spelled-out "real part" in math', 1)],
              BASE + '$\\Re z$ and $\\mathrm{Re}(z)$ and $\\operatorname{Im}(w)$\n\\end{document}\n',
              'audit reim')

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
