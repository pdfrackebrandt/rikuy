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


def selection_text(page):
    return page.evaluate("() => { const c = window.rikuy.caretNow && window.rikuy.caretNow(); if (!c) return ''; const s = window.rikuy.src(c.f); return s.slice(Math.min(c.a, c.b), Math.max(c.a, c.b)); }")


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



BS = chr(92)


def src_pane_open(page):
    return page.evaluate("() => !!document.querySelector('#srcpane') && getComputedStyle(document.querySelector('#srcpane')).display !== 'none'")


def enter_source(page):
    if not src_pane_open(page):
        key(page, 'Control+Alt+\\', 500)


def leave_source(page):
    if src_pane_open(page):
        key(page, 'Control+Alt+\\', 400)


def body_of(page, f='main.tex'):
    s = src(page, f)
    i = s.find('\\begin{document}')
    return s[i:] if i >= 0 else s


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, server = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new global shortcuts ----
        load_doc(page, r"""\documentclass{article}
\begin{document}
Hello world.
\end{document}
""")
        queries = [
            ('Wrap Selection in \\footnote{...}', 'Wrap Selection in \\footnote{...}'),
            ('Inline Enclosing \\footnote', 'Inline Enclosing \\footnote'),
            ('Audit Footnotes: Placement', 'Audit Footnotes: Placement'),
            ('Align & Columns in Enclosing LaTeX Grid', 'Align & Columns in Enclosing LaTeX Grid'),
            ('Append Blank Column to Enclosing', 'Append Blank Column to Enclosing'),
            ('Audit LaTeX Grid Column Count', 'Audit LaTeX Grid Column Count'),
            ('Promote Section Heading One Level', 'Promote Section Heading One Level'),
            ('Demote Section Heading One Level', 'Demote Section Heading One Level'),
            ('Toggle Numbered vs. Starred Section Heading', 'Toggle Numbered vs. Starred Section Heading'),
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 55 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 55 commands', zero_keys, str(tm_details))

        ids = ['wrap-prose-selection-in-footnote-mark', 'inline-enclosing-footnote-into-prose', 'audit-footnotes-and-punctuation',
               'align-tabular-ampersands', 'add-tabular-column-right', 'audit-tabular-column-counts',
               'promote-heading-at-caret-one-level', 'demote-heading-at-caret-one-level', 'toggle-section-heading-star']

        # =================================================================================
        # 1. Footnotes & Note Hygiene (src/ui/noteergo55.js)
        # =================================================================================
        fn = r"""\documentclass{article}
\begin{document}
The estimate is robust world here.
Caret spot.
See\footnote{see \emph{nested} and {braces}} more text.
\footnote{At line start} continues.
Plain sentence.
\end{document}
"""
        load_doc(page, fn)
        orig = src(page)
        select_range(page, 'world')
        check('wrap selection in footnote runs', run_cmd(page, 'wrap-prose-selection-in-footnote-mark'))
        after = src(page)
        check('wraps selection and trims the space before \\footnote',
              'The estimate is robust\\footnote{world} here.' in after, body_of(page))
        check('wrap footnote single Undo restores original', undo_once(page, orig))
        check('wrap footnote single Redo restores result', redo_once(page, after))

        load_doc(page, fn)
        orig = src(page)
        put(page, 'Caret spot.', len('Caret spot.'))
        run_cmd(page, 'wrap-prose-selection-in-footnote-mark')
        after = src(page)
        check('no selection inserts \\footnote{Note} at the caret', 'Caret spot.\\footnote{Note}' in after, body_of(page))
        check('inserted Note is selected', selection_text(page) == 'Note', selection_text(page))
        check('insert footnote single Undo restores original', undo_once(page, orig))
        check('insert footnote single Redo restores result', redo_once(page, after))

        load_doc(page, fn)
        enter_source(page)
        src_mode_select(page, 'world')
        run_cmd(page, 'wrap-prose-selection-in-footnote-mark')
        check('wrap footnote works in source mode', 'robust\\footnote{world} here.' in src(page), body_of(page))
        leave_source(page)

        load_doc(page, fn)
        orig = src(page)
        put(page, 'nested', 2)
        check('inline enclosing footnote runs', run_cmd(page, 'inline-enclosing-footnote-into-prose'))
        after = src(page)
        check('unwraps footnote with nested braces into parenthetical prose',
              'See (see \\emph{nested} and {braces}) more text.' in after, body_of(page))
        check('inline footnote single Undo restores original', undo_once(page, orig))
        check('inline footnote single Redo restores result', redo_once(page, after))

        put(page, 'At line start', 2)
        run_cmd(page, 'inline-enclosing-footnote-into-prose')
        check('footnote at start of line becomes (text) without leading space',
              '\n(At line start) continues.' in src(page), body_of(page))

        put(page, 'Plain sentence.', 3)
        before = src(page)
        run_cmd(page, 'inline-enclosing-footnote-into-prose')
        check('caret outside any footnote: unchanged with clear toast',
              src(page) == before and 'not inside a \\footnote' in toast_text(page), toast_text(page))

        load_doc(page, fn)
        enter_source(page)
        src_mode_caret(page, 'nested', 2)
        run_cmd(page, 'inline-enclosing-footnote-into-prose')
        check('inline footnote works in source mode', 'See (see \\emph{nested} and {braces}) more text.' in src(page), body_of(page))
        leave_source(page)

        long_note = ' '.join(['word'] * 85)
        aud = r"""\documentclass{article}
\footnote{preamble note}
\begin{document}
Good\footnote{fine note} end.
Space \footnote{spaced} here.
Punct\footnote{before punct}.
Empty\footnote{} here.
% \footnote{commented}
\begin{verbatim}
\footnote{verbatim}
\end{verbatim}
Long\footnote{""" + long_note + r"""}
\end{document}
"""
        load_doc(page, aud)
        put(page, 'Good', 0)
        before = src(page)
        check('audit footnotes runs', run_cmd(page, 'audit-footnotes-and-punctuation'))
        t = pop_text(page, 'pop-notes55-audit')
        check('footnote audit opens modal', pop_open(page, 'pop-notes55-audit'), t)
        check('footnote audit flags space before \\footnote', 'space before \\footnote' in t, t)
        check('footnote audit flags footnote before punctuation', 'placed before "."' in t, t)
        check('footnote audit flags empty footnote', 'empty footnote' in t, t)
        check('footnote audit flags very long footnote (> 80 words)', 'very long (85 words)' in t, t)
        check('footnote audit skips preamble, comments and verbatim',
              'preamble note' not in t and 'commented' not in t and 'verbatim' not in t, t)
        n = jumps(page, 'pop-notes55-audit')
        check('footnote audit has Jump buttons', n >= 4, f'jumps={n}')
        page.click('.pop-notes55-audit .chk-jump >> nth=0')
        settle(page, 250)
        check('clicking footnote audit Jump closes modal', not pop_open(page, 'pop-notes55-audit'))
        check('footnote audit is strictly read-only', src(page) == before)

        load_doc(page, r"""\documentclass{article}
\begin{document}
Good\footnote{fine note} end.
\end{document}
""")
        run_cmd(page, 'audit-footnotes-and-punctuation')
        check('footnote audit with clean footnotes: toast, no modal',
              'well placed' in toast_text(page) and not pop_open(page, 'pop-notes55-audit'), toast_text(page))

        # =================================================================================
        # 2. LaTeX Grid Alignment & Column Hygiene (src/ui/tabalign55.js)
        # =================================================================================
        grid = r"""\documentclass{article}
\usepackage{booktabs}
\begin{document}
\begin{tabular}{lcr}
\toprule
Variable & Mean & SD \\
\midrule
Age & 42.1 & 3 \\
Income & 1000 & 12.5 \\
\multicolumn{3}{l}{Notes: none} \\
\bottomrule
\end{tabular}
Outside grid.
\end{document}
"""
        load_doc(page, grid)
        orig = src(page)
        put(page, 'Age', 1)
        check('align grid ampersands runs', run_cmd(page, 'align-tabular-ampersands'))
        after = src(page)
        exp = 'Variable & Mean & SD   \\\\\n\\midrule\nAge      & 42.1 & 3    \\\\\nIncome   & 1000 & 12.5 \\\\'
        check('pads cells so & and \\\\ align; rules and \\multicolumn untouched',
              exp in after and '\\toprule\n' in after and '\\multicolumn{3}{l}{Notes: none} \\\\' in after and '\\bottomrule' in after, body_of(page))
        check('align grid single Undo restores original', undo_once(page, orig))
        check('align grid single Redo restores result', redo_once(page, after))
        run_cmd(page, 'align-tabular-ampersands')
        check('aligning an aligned grid changes nothing', src(page) == after and 'already aligned' in toast_text(page), toast_text(page))

        put(page, 'Outside grid.', 2)
        before = src(page)
        run_cmd(page, 'align-tabular-ampersands')
        check('align outside any grid: unchanged with clear toast',
              src(page) == before and 'inside a LaTeX grid' in toast_text(page), toast_text(page))

        load_doc(page, grid)
        enter_source(page)
        src_mode_caret(page, 'Age', 1)
        run_cmd(page, 'align-tabular-ampersands')
        check('align grid works in source mode', 'Age      & 42.1 & 3    \\\\' in src(page), body_of(page))
        leave_source(page)

        load_doc(page, grid)
        orig = src(page)
        put(page, 'Age', 1)
        check('append blank column runs', run_cmd(page, 'add-tabular-column-right'))
        after = src(page)
        check('appends c to the column spec',
              '\\begin{tabular}{lcrc}' in after, body_of(page))
        check('adds & before each data row end, skipping rules and full-width \\multicolumn',
              ('Variable & Mean & SD & ' + BS*2 + '\n') in after and 'Age & 42.1 & 3 & \\\\' in after and 'Income & 1000 & 12.5 & \\\\' in after
              and '\\multicolumn{3}{l}{Notes: none} \\\\' in after and '\\midrule\n' in after, body_of(page))
        check('append column single Undo restores original', undo_once(page, orig))
        check('append column single Redo restores result', redo_once(page, after))

        lx = r"""\documentclass{article}
\begin{document}
\begin{tabularx}{\textwidth}{lX}
a & b \\
\end{tabularx}

\begin{longtable}[c]{lr}
x & 1 \\
\end{longtable}
\end{document}
"""
        load_doc(page, lx)
        put(page, 'a & b', 1)
        run_cmd(page, 'add-tabular-column-right')
        check('tabularx: c appended after the width argument spec', '\\begin{tabularx}{\\textwidth}{lXc}' in src(page) and 'a & b &' in src(page), body_of(page))
        put(page, 'x & 1', 1)
        run_cmd(page, 'add-tabular-column-right')
        check('longtable with [pos]: c appended to its spec', '\\begin{longtable}[c]{lrc}' in src(page) and 'x & 1 &' in src(page), body_of(page))

        load_doc(page, grid)
        enter_source(page)
        src_mode_caret(page, 'Age', 1)
        run_cmd(page, 'add-tabular-column-right')
        check('append column works in source mode', '\\begin{tabular}{lcrc}' in src(page), body_of(page))
        leave_source(page)

        caud = r"""\documentclass{article}
\begin{document}
\begin{tabular}{|l|p{2cm}|*{2}{c}|}
\hline
a & b & c & d \\
\hline
e & f & g \\
\hline
\end{tabular}

\begin{tabularx}{\textwidth}{@{}l>{\raggedright}Xr@{}}
\toprule
x & y & z \\
\multicolumn{2}{l}{m} & q \\
\multicolumn{2}{l}{short} \\
\bottomrule
\end{tabularx}

% \begin{tabular}{cc} commented & \\ \end{tabular}
\begin{array}{cc}
1 & 2 \\
3 & 4 & 5 \\
\end{array}
\end{document}
"""
        load_doc(page, caud)
        put(page, 'Outside', 0) if 'Outside' in caud else put(page, 'toprule', 0)
        before = src(page)
        check('audit grid column counts runs', run_cmd(page, 'audit-tabular-column-counts'))
        t = pop_text(page, 'pop-grid55-audit')
        check('grid column audit opens modal', pop_open(page, 'pop-grid55-audit'), t)
        check('audit flags row with too few columns (p{}, *{2}{c}, | parsed)',
              'tabular} row has 3 columns, spec declares 4' in t, t)
        check('audit counts \\multicolumn spans and flags short multicolumn row',
              'tabularx} row has 2 columns, spec declares 3' in t, t)
        check('audit flags array row with too many columns', 'array} row has 3 columns, spec declares 2' in t, t)
        check('audit accepts correct rows incl. \\multicolumn{2} & q',
              t.count('row has') == 3 and 'commented' not in t, t)
        n = jumps(page, 'pop-grid55-audit')
        check('grid column audit has Jump buttons', n == 3, f'jumps={n}')
        page.click('.pop-grid55-audit .chk-jump >> nth=2')
        settle(page, 250)
        check('clicking grid audit Jump closes modal', not pop_open(page, 'pop-grid55-audit'))
        check('grid column audit is strictly read-only', src(page) == before)

        load_doc(page, grid)
        run_cmd(page, 'audit-tabular-column-counts')
        check('grid audit with matching counts: toast, no modal',
              'match their declared column counts' in toast_text(page) and not pop_open(page, 'pop-grid55-audit'), toast_text(page))

        # =================================================================================
        # 3. Section Heading Refactoring (src/ui/secflow55.js)
        # =================================================================================
        sec = r"""\documentclass{article}
\begin{document}
\subsection*[Short]{Long Title}
Body text under it.
\section{Top}
\subparagraph{Deep}
\paragraph*{Starred para}
\end{document}
"""
        load_doc(page, sec)
        orig = src(page)
        put(page, 'Long Title', 2)
        check('promote heading runs', run_cmd(page, 'promote-heading-at-caret-one-level'))
        after = src(page)
        check('promotes \\subsection* to \\section*, keeping * and [Short]', '\\section*[Short]{Long Title}' in after, body_of(page))
        check('promote single Undo restores original', undo_once(page, orig))
        check('promote single Redo restores result', redo_once(page, after))

        load_doc(page, sec)
        orig = src(page)
        put(page, 'Long Title', 2)
        check('demote heading runs', run_cmd(page, 'demote-heading-at-caret-one-level'))
        after = src(page)
        check('demotes \\subsection* to \\subsubsection*, keeping * and [Short]', '\\subsubsection*[Short]{Long Title}' in after, body_of(page))
        check('demote single Undo restores original', undo_once(page, orig))
        check('demote single Redo restores result', redo_once(page, after))

        put(page, 'Top}', 1)
        before = src(page)
        run_cmd(page, 'promote-heading-at-caret-one-level')
        check('\\section cannot be promoted further: unchanged with toast',
              src(page) == before and 'cannot be promoted' in toast_text(page), toast_text(page))
        run_cmd(page, 'demote-heading-at-caret-one-level')
        check('demotes \\section to \\subsection', '\\subsection{Top}' in src(page), body_of(page))

        put(page, 'Deep', 1)
        run_cmd(page, 'demote-heading-at-caret-one-level')
        before = src(page)
        check('\\subparagraph stays the lowest level',
              '\\subparagraph{Deep}' in before, body_of(page))
        run_cmd(page, 'demote-heading-at-caret-one-level')
        check('demoting \\subparagraph: unchanged with toast',
              src(page) == before and 'lowest heading level' in toast_text(page), toast_text(page))
        run_cmd(page, 'promote-heading-at-caret-one-level')
        check('promotes \\subparagraph to \\paragraph', '\\paragraph{Deep}' in src(page), body_of(page))

        load_doc(page, sec)
        orig = src(page)
        put(page, 'Long Title', 2)
        check('toggle heading star runs', run_cmd(page, 'toggle-section-heading-star'))
        after = src(page)
        check('starred heading becomes numbered, [Short] kept', '\\subsection[Short]{Long Title}' in after, body_of(page))
        check('star toggle single Undo restores original', undo_once(page, orig))
        check('star toggle single Redo restores result', redo_once(page, after))
        run_cmd(page, 'toggle-section-heading-star')
        check('second toggle stars it again', src(page) == orig, body_of(page))
        put(page, 'Top}', 1)
        run_cmd(page, 'toggle-section-heading-star')
        check('numbered \\section becomes \\section*', '\\section*{Top}' in src(page), body_of(page))
        put(page, 'Starred para', 1)
        run_cmd(page, 'toggle-section-heading-star')
        check('\\paragraph* becomes \\paragraph', '\\paragraph{Starred para}' in src(page), body_of(page))

        load_doc(page, sec)
        enter_source(page)
        src_mode_caret(page, 'Long Title', 2)
        run_cmd(page, 'promote-heading-at-caret-one-level')
        check('promote works in source mode', '\\section*[Short]{Long Title}' in src(page), body_of(page))
        src_mode_caret(page, 'Long Title', 2)
        run_cmd(page, 'demote-heading-at-caret-one-level')
        check('demote works in source mode', '\\subsection*[Short]{Long Title}' in src(page), body_of(page))
        src_mode_caret(page, 'Top}', 1)
        run_cmd(page, 'toggle-section-heading-star')
        check('star toggle works in source mode', '\\section*{Top}' in src(page), body_of(page))
        leave_source(page)

        load_doc(page, r"""\documentclass{article}
\begin{document}
\end{document}
""")
        for cid in ids:
            run_cmd(page, cid)
        check('edge cases on an empty document do not throw', len(page_errors) == 0, str(page_errors[:3]))

        check('zero console errors', len(console_errors) == 0, str(console_errors[:3]))
        check('zero page errors', len(page_errors) == 0, str(page_errors[:3]))

        browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\nSUMMARY: {len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
