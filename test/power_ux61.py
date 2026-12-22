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



def close_pops(page):
    key(page, 'Escape', 120)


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
        queries = [
            'Convert Straight Quotes to LaTeX Quotes',
            'Normalize Hyphens to En- and Em-Dashes',
            'Audit Quotes, Dashes & Spacing',
            'Cycle Enclosing Float Placement Spec',
            'Fix Enclosing Float Label After Caption',
            'Audit Float Placements & Label Order',
            'Insert Referee Comment & Response Block',
            'Wrap Selection in Revision Highlight',
            'Audit Revision Markers & Todo Notes',
        ]
        found_all, zero_keys, tm_details = True, True, []
        for q in queries:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 61 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 61 commands', zero_keys, str(tm_details))

        # ---- 1. Quotes ----
        doc_q = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            'He said "hello" and \'world\', don\'t stop here.\n'
            'Math $"x"$ stays and \\verb|"v"| too. % "comment"\n'
            '\n'
            'Other "paragraph" untouched.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_q)
        settle(page, 300)
        put(page, 'He said', 3)
        run_cmd(page, 'convert-straight-quotes-to-latex-quotes')
        s1 = src(page)
        check('quotes: paragraph straight double quotes become ``...\'\'', 'He said ``hello\'\' and' in s1, s1)
        check('quotes: straight single quotes become `...\'', "and `world', don't stop" in s1, s1)
        check('quotes: math, \\verb and comments untouched', '$"x"$' in s1 and '\\verb|"v"|' in s1 and '% "comment"' in s1, s1)
        check('quotes: other paragraph untouched', 'Other "paragraph" untouched.' in s1, s1)
        check('quotes: single undo restores original', undo_once(page, doc_q), src(page))
        check('quotes: redo reapplies', redo_once(page, s1), src(page))

        load_doc(page, doc_q)
        settle(page, 300)
        select_range(page, '"paragraph"')
        run_cmd(page, 'convert-straight-quotes-to-latex-quotes')
        s2 = src(page)
        check('quotes: selection scope converts only the selection', 'Other ``paragraph\'\' untouched.' in s2 and 'said "hello"' in s2, s2)

        load_doc(page, doc_q)
        settle(page, 300)
        select_range(page, '$"x"$')
        run_cmd(page, 'convert-straight-quotes-to-latex-quotes')
        check('quotes: selection inside math is left alone', src(page) == doc_q and 'No straight quote' in toast_text(page), toast_text(page) + ' | ' + src(page))

        # ---- 2. Dashes ----
        doc_d = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            'From 2020-2026 and pp. 12-18, see pages -- already and $a-b$ math, \\label{sec:1-2} and \\ref{eq:3-4}.\n'
            'An aside - like this - ends. % 1990-1991 comment\n'
            '\n'
            'Next 1-2 paragraph.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_d)
        settle(page, 300)
        put(page, 'From 2020', 2)
        run_cmd(page, 'normalize-hyphens-to-en-and-em-dashes')
        d1 = src(page)
        check('dashes: year and page ranges become en-dashes', 'From 2020--2026 and pp. 12--18' in d1, d1)
        check('dashes: spaced hyphens become em-dashes', 'An aside---like this---ends.' in d1, d1)
        check('dashes: existing --, math, labels, refs and comments untouched',
              'pages -- already' in d1 and '$a-b$' in d1 and '\\label{sec:1-2}' in d1 and '\\ref{eq:3-4}' in d1 and '% 1990-1991 comment' in d1, d1)
        check('dashes: next paragraph untouched', 'Next 1-2 paragraph.' in d1, d1)
        check('dashes: single undo restores original', undo_once(page, doc_d), src(page))
        check('dashes: redo reapplies', redo_once(page, d1), src(page))

        load_doc(page, doc_d)
        settle(page, 300)
        select_range(page, 'Next 1-2')
        run_cmd(page, 'normalize-hyphens-to-en-and-em-dashes')
        check('dashes: selection scope only', 'Next 1--2 paragraph.' in src(page) and '2020-2026' in src(page), src(page))

        load_doc(page, '\\documentclass{article}\n\\begin{document}\nNothing to change here.\n\\end{document}\n')
        settle(page, 300)
        put(page, 'Nothing', 1)
        run_cmd(page, 'normalize-hyphens-to-en-and-em-dashes')
        check('dashes: no-op reports nothing to normalize', 'No hyphens' in toast_text(page), toast_text(page))

        # ---- 3. Audit quotes, dashes & spacing ----
        doc_a = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            'He said "hello" in 2020-2026 and so on ... done.\n'
            'See Figure \\ref{fig:a} and \\eqref{eq:b}, but Figure~\\ref{fig:c} is fine \\citep{k}.\n'
            'Math $"m"$ and % "comment" 1-2\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_a)
        settle(page, 300)
        put(page, 'He said', 1)
        run_cmd(page, 'audit-quotes-dashes-and-spacing')
        check('audit quotes: opens modal', pop_open(page, 'pop-punct61-audit'))
        atxt = pop_text(page, 'pop-punct61-audit')
        check('audit quotes: flags straight quotes', 'Straight double quote' in atxt, atxt)
        check('audit quotes: flags bare hyphen range', 'Bare hyphen in numeric range' in atxt, atxt)
        check('audit quotes: flags literal ellipsis', 'ellipsis' in atxt, atxt)
        check('audit quotes: flags missing ~ before refs', atxt.count('Missing non-breaking') == 3, atxt)
        check('audit quotes: skips math and comments', atxt.count('Straight double quote') == 2, atxt)
        check('audit quotes: has Jump buttons', jumps(page, 'pop-punct61-audit') >= 7, str(jumps(page, 'pop-punct61-audit')))
        page.click('.pop-punct61-audit .chk-jump')
        settle(page, 250)
        check('audit quotes: Jump closes modal', not pop_open(page, 'pop-punct61-audit'))
        check('audit quotes: read-only', src(page) == doc_a)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\nClean ``text\'\' from 2020--2026, see Figure~\\ref{fig:a} and \\dots\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-quotes-dashes-and-spacing')
        check('audit quotes: clean doc toasts and opens no modal',
              not pop_open(page, 'pop-punct61-audit') and 'look clean' in toast_text(page).lower(), toast_text(page))

        # ---- 4. Float placement spec cycle ----
        doc_f = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            '\\begin{figure}\n'
            '  \\label{fig:a}\n'
            '  \\centering\n'
            '  CONTENTA\n'
            '  \\caption{Cap A}\n'
            '\\end{figure}\n'
            '\n'
            '\\begin{table}[h]\n'
            '\\caption{T}\n'
            '\\label{tab:t}\n'
            'TT\n'
            '\\end{table}\n'
            '\n'
            '\\begin{figure*}[tbp]\n'
            '\\centering\n'
            'Text \\label{fig:b} here \\caption[short]{Long caption} tail\n'
            '\\end{figure*}\n'
            '\n'
            'OUTSIDEFLOAT\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_f)
        settle(page, 300)
        put(page, 'CONTENTA', 2)
        run_cmd(page, 'cycle-enclosing-float-placement-spec')
        c1 = src(page)
        check('float spec: omitted specifier gets [htbp]', '\\begin{figure}[htbp]' in c1, c1)
        check('float spec: single undo restores', undo_once(page, doc_f), src(page))
        run_cmd(page, 'cycle-enclosing-float-placement-spec')
        expect = ['[tbp]', '[H]', '[!htbp]', '[htbp]']
        okc = True
        for ex in expect:
            run_cmd(page, 'cycle-enclosing-float-placement-spec')
            okc = okc and ('\\begin{figure}' + ex + '\n' in src(page))
        check('float spec: cycles [htbp] -> [tbp] -> [H] -> [!htbp] -> [htbp]', okc, src(page))
        put(page, 'TT', 1)
        run_cmd(page, 'cycle-enclosing-float-placement-spec')
        check('float spec: unknown [h] resets to [htbp] on table', '\\begin{table}[htbp]' in src(page), src(page))
        put(page, 'OUTSIDEFLOAT', 2)
        before = src(page)
        run_cmd(page, 'cycle-enclosing-float-placement-spec')
        check('float spec: outside a float reports and changes nothing', src(page) == before and 'inside a figure' in toast_text(page), toast_text(page))

        # Source mode
        if not src_pane_open(page):
            key(page, 'Control+Alt+\\', 500)
        if src_pane_open(page):
            src_mode_caret(page, 'CONTENTA', 2)
            run_cmd(page, 'cycle-enclosing-float-placement-spec')
            check('float spec: works in Source mode', '\\begin{figure}[tbp]' in src(page), src(page))
            key(page, 'Control+Alt+\\', 400)

        # ---- 5. Fix label after caption ----
        load_doc(page, doc_f)
        settle(page, 300)
        put(page, 'CONTENTA', 2)
        run_cmd(page, 'fix-enclosing-float-label-after-caption')
        f1 = src(page)
        check('label fix: label moved after caption on its own line',
              '  \\caption{Cap A}\n  \\label{fig:a}\n\\end{figure}' in f1 and f1.count('\\label{fig:a}') == 1 and '  \\label{fig:a}\n  \\centering' not in f1, f1)
        check('label fix: single undo restores', undo_once(page, doc_f), src(page))
        check('label fix: redo reapplies', redo_once(page, f1), src(page))
        put(page, 'TT', 1)
        before = src(page)
        run_cmd(page, 'fix-enclosing-float-label-after-caption')
        check('label fix: already clean reported', src(page) == before and 'Already clean' in toast_text(page), toast_text(page))
        put(page, 'here', 1)
        run_cmd(page, 'fix-enclosing-float-label-after-caption')
        f2 = src(page)
        check('label fix: inline label moved after optional-argument caption',
              'Text here \\caption[short]{Long caption} \\label{fig:b} tail' in f2, f2)
        put(page, 'OUTSIDEFLOAT', 2)
        before = src(page)
        run_cmd(page, 'fix-enclosing-float-label-after-caption')
        check('label fix: outside a float reports', src(page) == before and 'inside a figure' in toast_text(page), toast_text(page))

        # ---- 6. Audit floats ----
        load_doc(page, doc_f)
        settle(page, 300)
        run_cmd(page, 'audit-float-placements-and-label-order')
        check('audit floats: opens modal', pop_open(page, 'pop-floats61-audit'))
        ftxt = pop_text(page, 'pop-floats61-audit')
        check('audit floats: label before caption', ftxt.count('has \\label before \\caption') == 2, ftxt)
        check('audit floats: [h]-only placement', '[h]-only' in ftxt, ftxt)
        check('audit floats: missing \\centering', 'has no \\centering' in ftxt, ftxt)
        check('audit floats: Jump buttons', jumps(page, 'pop-floats61-audit') >= 4, str(jumps(page, 'pop-floats61-audit')))
        page.click('.pop-floats61-audit .chk-jump')
        settle(page, 250)
        check('audit floats: Jump closes', not pop_open(page, 'pop-floats61-audit'))
        check('audit floats: read-only', src(page) == doc_f)

        doc_fc = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            '\\begin{figure}[htbp]\n\\centering\nX\n\\end{figure}\n'
            '\\begin{table}[tbp]\n\\centering\n\\caption{Only caption}\nY\n\\end{table}\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_fc)
        settle(page, 300)
        run_cmd(page, 'audit-float-placements-and-label-order')
        ftxt = pop_text(page, 'pop-floats61-audit')
        check('audit floats: missing caption and labels flagged', 'has no \\caption' in ftxt and ftxt.count('has no \\label') == 2, ftxt)
        close_pops(page)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n\\begin{figure}[htbp]\n\\centering\nX\n\\caption{C}\n\\label{fig:c}\n\\end{figure}\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-float-placements-and-label-order')
        check('audit floats: clean float toasts', not pop_open(page, 'pop-floats61-audit') and 'look clean' in toast_text(page), toast_text(page))

        # ---- 7. Referee comment & response block ----
        doc_r = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            '\\paragraph{Referee Comment 1:} Old one.\n'
            '\n'
            '\\paragraph{Referee Comment 3:} Third.\n'
            '\n'
            'SOMETEXT here.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_r)
        settle(page, 300)
        put(page, 'SOMETEXT', 3)
        run_cmd(page, 'insert-referee-comment-and-response-block')
        r1 = src(page)
        check('referee: inserts numbered block after max existing N',
              'SOMETEXT here.\n\n\\paragraph{Referee Comment 4:} Comment text.\n\n\\paragraph{Response:} Response text.' in r1, r1)
        check('referee: single undo restores', undo_once(page, doc_r), src(page))
        check('referee: redo reapplies', redo_once(page, r1), src(page))
        run_cmd(page, 'insert-referee-comment-and-response-block')
        check('referee: second insert increments to 5', '\\paragraph{Referee Comment 5:}' in src(page), src(page))

        load_doc(page, '\\documentclass{article}\n\\begin{document}\nFirst text.\n\\end{document}\n')
        settle(page, 300)
        put(page, 'First', 2)
        run_cmd(page, 'insert-referee-comment-and-response-block')
        check('referee: starts at 1 with no existing blocks', '\\paragraph{Referee Comment 1:}' in src(page), src(page))

        # ---- 8. Revision highlight ----
        doc_h = (
            '\\documentclass{article}\n'
            '\\usepackage{xcolor}\n'
            '\\begin{document}\n'
            'Alpha beta gamma delta.\n'
            '\n'
            'Already \\textcolor{blue}{revised bit} here.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_h)
        settle(page, 300)
        select_range(page, 'beta gamma')
        run_cmd(page, 'wrap-selection-in-revision-highlight')
        h1 = src(page)
        check('highlight: wraps selection in \\textcolor{blue}', 'Alpha \\textcolor{blue}{beta gamma} delta.' in h1, h1)
        check('highlight: single undo restores', undo_once(page, doc_h), src(page))
        check('highlight: redo reapplies', redo_once(page, h1), src(page))
        put(page, 'revised', 2)
        run_cmd(page, 'wrap-selection-in-revision-highlight')
        h2 = src(page)
        check('highlight: caret inside blue highlight unwraps', 'Already revised bit here.' in h2, h2)
        check('highlight: unwrap single undo restores', undo_once(page, h1), src(page))
        put(page, 'delta', 1)
        before = src(page)
        run_cmd(page, 'wrap-selection-in-revision-highlight')
        check('highlight: collapsed caret outside highlight asks for a selection', src(page) == before and 'Select the prose' in toast_text(page), toast_text(page))

        # ---- 9. Audit revision markers ----
        doc_m = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            'Text \\textcolor{blue}{new} and \\hl{hl} and \\sout{old}.\n'
            '\\added{a} \\deleted{d} \\replaced{x}{y}\n'
            '\\todo{check this} % TODO later\n'
            '% FIXME broken\n'
            '% NOTE aside\n'
            'Escaped \\% NOTE not a comment\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_m)
        settle(page, 300)
        run_cmd(page, 'audit-revision-markers-and-todo-notes')
        check('audit markers: opens modal', pop_open(page, 'pop-revise61-audit'))
        mtxt = pop_text(page, 'pop-revise61-audit')
        check('audit markers: lists highlights and markup', all(k in mtxt for k in ['\\textcolor', '\\hl', '\\sout', '\\added', '\\deleted', '\\replaced']), mtxt)
        check('audit markers: lists \\todo and comment notes', '\\todo note' in mtxt and '% TODO comment' in mtxt and '% FIXME comment' in mtxt and '% NOTE comment' in mtxt, mtxt)
        check('audit markers: escaped \\% not a comment', mtxt.count('% NOTE comment') == 1, mtxt)
        check('audit markers: summary counts', '6 highlight' in mtxt and '3 TODO/FIXME/NOTE' in mtxt, mtxt)
        check('audit markers: Jump buttons', jumps(page, 'pop-revise61-audit') == 10, str(jumps(page, 'pop-revise61-audit')))
        page.click('.pop-revise61-audit .chk-jump')
        settle(page, 250)
        check('audit markers: Jump closes modal', not pop_open(page, 'pop-revise61-audit'))
        check('audit markers: read-only', src(page) == doc_m)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\nPlain text.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-revision-markers-and-todo-notes')
        check('audit markers: none found toasts', not pop_open(page, 'pop-revise61-audit') and 'No revision markers' in toast_text(page), toast_text(page))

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
