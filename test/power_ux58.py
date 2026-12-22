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


def src_pane_open(page):
    return page.evaluate("() => !!document.querySelector('#srcpane') && getComputedStyle(document.querySelector('#srcpane')).display !== 'none'")


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _errs = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new global shortcuts ----
        load_doc(page, '\\documentclass{article}\n\\begin{document}\nHello world.\n\\end{document}\n')
        queries = [
            ('Insert 2x2 bmatrix Scaffold', 'Insert 2x2 bmatrix Scaffold'),
            ('Cycle Matrix Bracket Delimiters', 'Cycle Matrix Bracket Delimiters'),
            ('Transpose Matrix Rows and Columns at Caret', 'Transpose Matrix Rows and Columns at Caret'),
            ('Wrap Number or Quantity in siunitx', 'Wrap Number or Quantity in siunitx'),
            ('Escape Bare Percent Signs After Digits', 'Escape Bare Percent Signs After Digits'),
            ('Audit Numbers, Units, Percents', 'Audit Numbers, Units, Percents'),
            ('Insert TikZ Diagram Figure Scaffold', 'Insert TikZ Diagram Figure Scaffold'),
            ('Insert PGFPlots Line-Plot Axis Scaffold', 'Insert PGFPlots Line-Plot Axis Scaffold'),
            ('Audit TikZ & PGFPlots Syntax', 'Audit TikZ & PGFPlots Syntax'),
        ]
        found_all, zero_keys, tm_details = True, True, []
        for q, expected in queries:
            key(page, 'Alt+q', 180)
            page.keyboard.type(q)
            settle(page, 260)
            hit = page.evaluate("""(expected) => {
                const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                const row = rows.find(r => r.textContent.includes(expected));
                if (!row) return { found: false, keyBadge: '' };
                const k = row.querySelector('.tm-key, kbd, .key');
                return { found: true, keyBadge: k ? k.textContent.trim() : '' };
            }""", expected)
            found_all = found_all and hit['found']
            zero_keys = zero_keys and not hit['keyBadge']
            tm_details.append((q, hit))
            key(page, 'Escape', 120)
        check('Tell Me (Alt+Q) discovers all 9 Wave 58 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 58 commands', zero_keys, str(tm_details))

        # ---- 1. Matrix ergonomics ----
        doc_matrix = (
            '\\documentclass{article}\n'
            '\\usepackage{amsmath}\n'
            '\\begin{document}\n'
            'Prose line here.\n'
            '\n'
            '\\begin{equation}\n'
            'A = \n'
            '\\end{equation}\n'
            '\n'
            '\\[\n'
            '\\begin{bmatrix}\n'
            '  1 & 2 & 3 \\\\\n'
            '  4 & 5 \\\\\n'
            '\\end{bmatrix}\n'
            '\\]\n'
            '\n'
            'Inline $\\begin{smallmatrix} p & q & r \\\\ s & t & u \\end{smallmatrix}$.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_matrix)

        # 1a. insert-bmatrix-scaffold outside math -> wraps in \[ ... \]
        before = src(page)
        put(page, 'Prose line here.', len('Prose line here.'))
        run_cmd(page, 'insert-bmatrix-scaffold')
        after_out = src(page)
        check('insert-bmatrix-scaffold wraps in display math outside math',
              '\\[\n\\begin{bmatrix}\n  a & b \\\\\n  c & d\n\\end{bmatrix}\n\\]' in after_out)
        check('insert-bmatrix-scaffold single Undo outside math', undo_once(page, before))
        check('insert-bmatrix-scaffold single Redo outside math', redo_once(page, after_out))
        check('insert-bmatrix-scaffold undo back to clean', undo_once(page, before))

        # 1b. insert-bmatrix-scaffold inside math -> bare bmatrix without \[ ... \]
        put(page, 'A = ', len('A = '))
        run_cmd(page, 'insert-bmatrix-scaffold')
        after_in = src(page)
        eq_block = after_in.split('\\begin{equation}')[1].split('\\end{equation}')[0]
        check('insert-bmatrix-scaffold inside equation inserts bare bmatrix',
              '\\begin{bmatrix}' in eq_block and '\\[' not in eq_block)
        check('insert-bmatrix-scaffold single Undo inside math', undo_once(page, before))

        # 1c. cycle-matrix-bracket-delimiters outside matrix -> toast
        put(page, 'Prose line here.', 3)
        run_cmd(page, 'cycle-matrix-bracket-delimiters')
        check('cycle-matrix-bracket-delimiters outside matrix shows toast',
              'not inside a matrix' in toast_text(page).lower(), toast_text(page))
        check('cycle-matrix-bracket-delimiters outside matrix does not mutate', src(page) == before)

        # 1d. cycle-matrix-bracket-delimiters full 6-step cycle + single Undo
        expected_cycle = ['pmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'matrix', 'bmatrix']
        cycle_ok = True
        for target_env in expected_cycle:
            put(page, '1 & 2 & 3', 2)
            prev_s = src(page)
            run_cmd(page, 'cycle-matrix-bracket-delimiters')
            cur_s = src(page)
            if ('\\begin{' + target_env + '}') not in cur_s or ('\\end{' + target_env + '}') not in cur_s:
                cycle_ok = False
                break
        check('cycle-matrix-bracket-delimiters cycles all 6 styles back to bmatrix', cycle_ok)
        # Undo one step from bmatrix -> matrix
        check('cycle-matrix-bracket-delimiters single Undo restores prior style',
              undo_once(page, prev_s))
        # Reload clean matrix doc for transpose tests
        load_doc(page, doc_matrix)

        # 1e. transpose-enclosing-matrix-rows-cols on ragged 2x3 bmatrix with trailing \\
        before = src(page)
        put(page, '1 & 2 & 3', 2)
        run_cmd(page, 'transpose-enclosing-matrix-rows-cols')
        after_tr = src(page)
        check('transpose-enclosing-matrix-rows-cols transposes 2x3 ragged matrix and keeps trailing \\\\',
              '  1 & 4 \\\\\n  2 & 5 \\\\\n  3 &  \\\\' in after_tr, after_tr)
        check('transpose-enclosing-matrix-rows-cols single Undo', undo_once(page, before))

        # 1f. transpose-enclosing-matrix-rows-cols on single-line smallmatrix
        put(page, 'p & q & r', 2)
        run_cmd(page, 'transpose-enclosing-matrix-rows-cols')
        after_sm = src(page)
        check('transpose-enclosing-matrix-rows-cols transposes smallmatrix single-line',
              '\\begin{smallmatrix} p & s \\\\ q & t \\\\ r & u \\end{smallmatrix}' in after_sm, after_sm)
        check('transpose smallmatrix single Undo', undo_once(page, before))

        # 1g. transpose outside matrix -> toast
        put(page, 'Prose line here.', 2)
        run_cmd(page, 'transpose-enclosing-matrix-rows-cols')
        check('transpose outside matrix shows toast',
              'not inside a matrix' in toast_text(page).lower(), toast_text(page))

        # ---- 2. SI units, numbers & ranges hygiene ----
        doc_units = (
            '\\documentclass{article}\n'
            '% 40% in preamble comment\n'
            '\\begin{document}\n'
            'Plain number 42.5 here.\n'
            'Mass is 50 kg and share is 12.5 \\% and speed 3.2 km.\n'
            'Bare percents: 12.5% and 50% and already 25\\%.\n'
            'Comment line: % 99% should stay untouched.\n'
            'Inline comment foo % 88% stays untouched.\n'
            '\\begin{verbatim}\n'
            'Verbatim 77% stays untouched.\n'
            '\\end{verbatim}\n'
            'Ranges: 10-20, 2010-2020, pp. 12-15, and ISO date 2026-12-22.\n'
            'Macro without pkg: \\num{100} and \\qty{5}{m} and \\SI{9}{s}.\n'
            'Word only line.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_units)
        before_u = src(page)

        # 2a. wrap-number-in-siunitx-num at caret
        put(page, '42.5', 2)
        run_cmd(page, 'wrap-number-in-siunitx-num')
        check('wrap-number-in-siunitx-num wraps caret number in \\num{...}',
              'Plain number \\num{42.5} here.' in src(page))
        check('wrap-number-in-siunitx-num single Undo (caret)', undo_once(page, before_u))

        # 2b. wrap-number-in-siunitx-num with selected number + unit
        select_range(page, '50 kg')
        run_cmd(page, 'wrap-number-in-siunitx-num')
        check('wrap-number-in-siunitx-num wraps 50 kg in \\qty{50}{kg}',
              'Mass is \\qty{50}{kg}' in src(page))
        check('wrap-number-in-siunitx-num single Undo (50 kg)', undo_once(page, before_u))

        # 2c. wrap-number-in-siunitx-num with selected percent
        select_range(page, '12.5 \\%')
        run_cmd(page, 'wrap-number-in-siunitx-num')
        check('wrap-number-in-siunitx-num wraps 12.5 \\% in \\qty{12.5}{\\percent}',
              'share is \\qty{12.5}{\\percent}' in src(page))
        check('wrap-number-in-siunitx-num single Undo (percent)', undo_once(page, before_u))

        # 2d. wrap-number-in-siunitx-num on non-number -> toast
        put(page, 'Word only line.', 2)
        run_cmd(page, 'wrap-number-in-siunitx-num')
        check('wrap-number-in-siunitx-num on non-number shows toast',
              'no number' in toast_text(page).lower(), toast_text(page))

        # 2e. convert-bare-percents-to-escaped on document body
        put(page, 'Word only line.', 0)
        run_cmd(page, 'convert-bare-percents-to-escaped')
        after_pct = src(page)
        check('convert-bare-percents-to-escaped escapes 12.5% and 50% in body',
              'Bare percents: 12.5\\% and 50\\% and already 25\\%.' in after_pct)
        check('convert-bare-percents-to-escaped skips comment lines and inline comments',
              '% 99% should stay untouched.' in after_pct and 'foo % 88% stays untouched.' in after_pct)
        check('convert-bare-percents-to-escaped skips verbatim and preamble',
              'Verbatim 77% stays untouched.' in after_pct and '% 40% in preamble comment' in after_pct)
        check('convert-bare-percents-to-escaped reports count in toast',
              'escaped 2 bare percent' in toast_text(page).lower(), toast_text(page))
        check('convert-bare-percents-to-escaped single Undo', undo_once(page, before_u))

        # 2f. audit-numbers-units-and-ranges modal
        run_cmd(page, 'audit-numbers-units-and-ranges')
        check('audit-numbers-units-and-ranges opens modal', pop_open(page, 'pop-units58-audit'))
        utxt = pop_text(page, 'pop-units58-audit')
        check('audit flags hyphen ranges 10-20, 2010-2020, 12-15',
              '10-20' in utxt and '2010-2020' in utxt and '12-15' in utxt, utxt[:300])
        check('audit ignores ISO date 2026-12-22', '2026-12-22' not in utxt)
        check('audit flags bare % and skips comment/verbatim', 'Unescaped % after digit' in utxt and '99%' not in utxt and '77%' not in utxt)
        check('audit flags missing siunitx package', 'without \\usepackage{siunitx}' in utxt)
        check('audit has Jump buttons', jumps(page, 'pop-units58-audit') >= 8, str(jumps(page, 'pop-units58-audit')))
        # Click first Jump button
        page.click('.pop-units58-audit .chk-jump')
        settle(page, 200)
        check('audit Jump closes modal', not pop_open(page, 'pop-units58-audit'))

        # Clean units doc -> toast, no modal
        doc_units_clean = (
            '\\documentclass{article}\n'
            '\\usepackage{siunitx}\n'
            '\\begin{document}\n'
            'Clean range 10--20 and \\qty{50}{\\percent} and 25\\%.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_units_clean)
        run_cmd(page, 'audit-numbers-units-and-ranges')
        check('clean units doc shows toast and does not open modal',
              not pop_open(page, 'pop-units58-audit') and 'no number' in toast_text(page).lower(), toast_text(page))

        # ---- 3. TikZ / PGFPlots ergonomics ----
        doc_tikz = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            'Insert here.\n'
            '\n'
            'Plot here.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_tikz)
        before_t = src(page)

        # 3a. insert-tikzpicture-diagram-scaffold + uniquified label + single Undo
        put(page, 'Insert here.', len('Insert here.'))
        run_cmd(page, 'insert-tikzpicture-diagram-scaffold')
        after_t1 = src(page)
        check('insert-tikzpicture-diagram-scaffold inserts figure + tikzpicture + fig:diagram',
              '\\begin{figure}[htbp]' in after_t1 and '\\begin{tikzpicture}[>=stealth, node distance=2.2cm]' in after_t1 and '\\label{fig:diagram}' in after_t1)
        # Second insertion uniquifies label to fig:diagram2
        put(page, 'Plot here.', len('Plot here.'))
        run_cmd(page, 'insert-tikzpicture-diagram-scaffold')
        after_t2 = src(page)
        check('second insert-tikzpicture-diagram-scaffold uniquifies label to fig:diagram2',
              '\\label{fig:diagram2}' in after_t2)
        check('second insert single Undo', undo_once(page, after_t1))
        check('first insert single Undo', undo_once(page, before_t))

        # 3b. insert-pgfplots-line-plot-scaffold + single Undo
        put(page, 'Plot here.', len('Plot here.'))
        run_cmd(page, 'insert-pgfplots-line-plot-scaffold')
        after_p = src(page)
        check('insert-pgfplots-line-plot-scaffold inserts axis + addplot + legend',
              '\\begin{axis}[width=0.85\\textwidth, height=6cm' in after_p and '\\addplot coordinates {(0,0) (1,1) (2,4)};' in after_p and '\\legend{Series 1}' in after_p)
        check('insert-pgfplots-line-plot-scaffold single Undo', undo_once(page, before_t))

        # 3c. audit-tikz-pgfplots-syntax-and-preamble
        doc_tikz_bad = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            '\\begin{tikzpicture}\n'
            '  \\node (a) {A}\n'
            '  \\draw (0,0) -- (1,1)\n'
            '  % \\draw (0,0) -- (2,2) commented out\n'
            '\\end{tikzpicture}\n'
            '\\begin{figure}[htbp]\n'
            '\\begin{tikzpicture}\n'
            '  \\begin{axis}\n'
            '    \\addplot coordinates {(0,0) (1,1)}\n'
            '  \\end{axis}\n'
            '\\end{tikzpicture}\n'
            '\\caption{Plot}\n'
            '\\end{figure}\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_tikz_bad)
        run_cmd(page, 'audit-tikz-pgfplots-syntax-and-preamble')
        check('audit-tikz-pgfplots opens modal', pop_open(page, 'pop-tikz58-audit'))
        ttxt = pop_text(page, 'pop-tikz58-audit')
        check('audit flags missing tikz, pgfplots, and compat preamble',
              'Missing \\usepackage{tikz}' in ttxt and 'Missing \\usepackage{pgfplots}' in ttxt and 'Missing \\pgfplotsset{compat=...}' in ttxt, ttxt[:400])
        check('audit flags missing semicolons on \\node, \\draw, \\addplot',
              '\\node missing trailing ";"' in ttxt and '\\draw missing trailing ";"' in ttxt and '\\addplot missing trailing ";"' in ttxt)
        check('audit flags uncaptioned tikzpicture outside figure',
              'tikzpicture outside figure without caption' in ttxt)
        check('audit-tikz-pgfplots has Jump buttons', jumps(page, 'pop-tikz58-audit') >= 7, str(jumps(page, 'pop-tikz58-audit')))
        page.click('.pop-tikz58-audit .chk-jump')
        settle(page, 200)
        check('audit-tikz-pgfplots Jump closes modal', not pop_open(page, 'pop-tikz58-audit'))

        # Clean TikZ + PGFPlots doc -> toast, no modal
        doc_tikz_clean = (
            '\\documentclass{article}\n'
            '\\usepackage{tikz}\n'
            '\\usepackage{pgfplots}\n'
            '\\pgfplotsset{compat=1.18}\n'
            '\\begin{document}\n'
            '\\begin{figure}[htbp]\n'
            '\\begin{tikzpicture}\n'
            '  \\begin{axis}\n'
            '    \\addplot coordinates {(0,0) (1,1)};\n'
            '  \\end{axis}\n'
            '\\end{tikzpicture}\n'
            '\\caption{Clean plot.}\n'
            '\\end{figure}\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_tikz_clean)
        run_cmd(page, 'audit-tikz-pgfplots-syntax-and-preamble')
        check('clean TikZ/PGFPlots doc shows toast and does not open modal',
              not pop_open(page, 'pop-tikz58-audit') and 'look clean' in toast_text(page).lower(), toast_text(page))

        # ---- 4. Source mode verification ----
        load_doc(page, doc_units)
        if not src_pane_open(page):
            key(page, 'Control+Alt+\\', 500)
        src_mode_select(page, '3.2 km')
        run_cmd(page, 'wrap-number-in-siunitx-num')
        check('Source mode: wrap-number-in-siunitx-num wraps 3.2 km in \\qty{3.2}{km}',
              '\\qty{3.2}{km}' in src(page))
        src_mode_select(page, '12.5%')
        run_cmd(page, 'wrap-number-in-siunitx-num')
        check('Source mode: wrap-number-in-siunitx-num wraps 12.5% in \\qty{12.5}{\\percent}',
              'Bare percents: \\qty{12.5}{\\percent}' in src(page))
        if src_pane_open(page):
            key(page, 'Control+Alt+\\', 400)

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
