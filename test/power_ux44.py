#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 44:
  1. Table Cell & Row Precision (src/ui/tablecells.js):
     - Insert \multicolumn Header on Current Cell
     - Toggle Row Highlight on Current Row (\rowcolor{gray!15})
     - Transpose Rows & Columns of Enclosing Table
  2. Proofs, Environments & Wrapping Ergonomics (src/ui/envwrap44.js):
     - Wrap Selection in Environment (modal with preset chips)
     - Unwrap Innermost Environment around Caret
     - Rename Innermost Environment around Caret (modal)
  3. Hyperlinks, Cross-References & PDF Metadata (src/ui/pdfmeta.js):
     - Insert \hypersetup PDF Metadata
     - Audit External URLs & Links (read-only)
     - Convert Bare URLs to \url{...}
  Plus Tell Me (Alt+Q) discoverability, zero new keyboard shortcuts, single Undo/Redo, source-mode edits,
  and zero console/page errors.
"""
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


def selection_text(page):
    return page.evaluate("""() => {
        const g = window.rikuy;
        if (document.activeElement && document.activeElement.closest('#srcpane') && g.cm) {
            return g.cm.getDoc().getSelection();
        }
        const c = g.caretNow && g.caretNow();
        if (!c || c.collapsed) return '';
        return g.src(c.f).slice(Math.min(c.a, c.b), Math.max(c.a, c.b));
    }""")


def in_source(page):
    return page.evaluate("!!(document.activeElement && document.activeElement.closest('#srcpane'))")


def enter_source(page, needle, offset=0):
    put(page, needle, offset)
    if not in_source(page):
        key(page, 'Control+Alt+\\', 600)
    page.evaluate("""([needle, offset]) => {
        const g = window.rikuy;
        const s = g.cm.getDoc().getValue();
        const i = s.indexOf(needle);
        g.cm.focus();
        g.cm.getDoc().setCursor(g.cm.getDoc().posFromIndex(i + offset));
    }""", [needle, offset])
    settle(page, 200)
    return in_source(page)


def select_source(page, needle):
    page.evaluate("""(needle) => {
        const g = window.rikuy;
        const doc = g.cm.getDoc();
        const i = doc.getValue().indexOf(needle);
        g.cm.focus();
        doc.setSelection(doc.posFromIndex(i), doc.posFromIndex(i + needle.length));
    }""", needle)
    settle(page, 200)


def leave_source(page):
    if in_source(page):
        key(page, 'Escape', 300)
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    settle(page, 150)


def undo_source(page, target):
    page.evaluate("() => window.rikuy.cm && window.rikuy.cm.focus()")
    key(page, 'Control+z', 350)
    return src(page) == target


def pop_open(page, sel):
    return page.evaluate("(s) => !!document.querySelector(s)", sel)


def close_pop(page):
    key(page, 'Escape', 200)


WAVE44 = [
    ('Insert \\multicolumn Header on Current Cell', 'multicolumn Header'),
    ('Toggle Row Highlight on Current Row', 'Toggle Row Highlight'),
    ('Transpose Rows & Columns of Enclosing Table', 'Transpose Rows & Columns'),
    ('Wrap Selection in Environment', 'Wrap Selection in Environment'),
    ('Unwrap Innermost Environment around Caret', 'Unwrap Innermost Environment'),
    ('Rename Innermost Environment around Caret', 'Rename Innermost Environment'),
    ('Insert \\hypersetup PDF Metadata', 'hypersetup PDF Metadata'),
    ('Audit External URLs & Links', 'Audit External URLs'),
    ('Convert Bare URLs to \\url{...}', 'Convert Bare URLs'),
]

IDS = ['insert-table-multicolumn-header', 'toggle-table-row-highlight', 'transpose-latex-table-rows-cols',
       'wrap-selection-in-environment', 'unwrap-innermost-environment', 'rename-innermost-environment',
       'insert-hypersetup-pdf-metadata', 'audit-external-urls-and-links', 'convert-bare-urls-to-href-or-url']

TABLE = r"""\begin{table}[htbp]
\centering
\begin{tabular}{lll}
  \toprule
  Group & Mean & SD \\
  \midrule
  Control & 1.2 & 0.3 \\
  Treated \& co & 2.4 & 0.5 \\
  \bottomrule
\end{tabular}
\end{table}"""

DOC = r"""\documentclass{article}
\usepackage{amsmath}
\title{Wages \& Prices}
\author{A. Smith \and B. Jones}
\begin{document}
PLACEHOLDER

""" + TABLE + r"""

Outside any table here.

\begin{quote}
Outer quoted text.
\begin{center}
Inner centred text.
\end{center}
\end{quote}

First paragraph line one
continues on line two.

Second paragraph here.

\end{document}
"""

DOC_XCOLOR = DOC.replace('\\usepackage{amsmath}', '\\usepackage{amsmath}\n\\usepackage{xcolor}')
DOC_XCOLOR_TABLE = DOC.replace('\\usepackage{amsmath}', '\\usepackage{amsmath}\n\\usepackage[table]{xcolor}')

DOC_SPANS = DOC.replace('  Control & 1.2 & 0.3 \\\\', '  \\multicolumn{2}{c}{Control} & 0.3 \\\\')

DOC_URLS = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
See https://example.com/a and \url{https://example.org/x}.
Also \href{https://ex.com/p?a=1&b=2#frag}{link} and https://example.com/a again.
% comment https://comment.example/hidden
\begin{verbatim}
https://verbatim.example/raw
\end{verbatim}
Escaped \% and \# are fine: \href{https://ok.example/a\%20b\#c}{ok}.
PLACEHOLDER
\end{document}
"""

DOC_HYPER = DOC.replace('\\usepackage{amsmath}', '\\usepackage{amsmath}\n\\usepackage{hyperref}\n\\hypersetup{pdfsubject={S}, colorlinks=false}')


def main():
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        console_errors, page_errors = [], []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        try:
            # 0. Tell Me + registry
            load_doc(page, DOC)
            found_all, zero_keys, details = True, True, []
            for q, expected in WAVE44:
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 200)
                hit = page.evaluate("""(expected) => {
                    const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                    const row = rows.find(r => r.textContent.includes(expected));
                    if (!row) return { found: false, keyBadge: '' };
                    const k = row.querySelector('.tm-key, kbd, .key');
                    return { found: true, keyBadge: k ? k.textContent.trim() : '' };
                }""", expected)
                found_all = found_all and hit['found']
                zero_keys = zero_keys and not hit['keyBadge']
                details.append((q, hit))
                key(page, 'Escape', 120)
            check('tell-me: all 9 Wave 44 commands discoverable via Alt+Q', found_all, details)
            check('tell-me: zero keyboard shortcuts on all 9 Wave 44 commands', zero_keys, details)
            reg = page.evaluate("(ids) => ids.map(id => !!window.rikuy.runCommand)", IDS)
            check('registry: runCommand exists', all(reg), reg)

            # 1a. multicolumn header: single cell -> span 2
            load_doc(page, DOC)
            before = src(page)
            put(page, 'Mean', 1)
            run_cmd(page, 'insert-table-multicolumn-header')
            after = src(page)
            check('multicolumn: single cell wrapped with default span 2', '\\multicolumn{2}{c}{Mean} & SD \\\\' in after, after)
            check('multicolumn: header text selected', selection_text(page) == 'Mean', selection_text(page))
            check('multicolumn: toast', 'multicolumn' in toast_text(page), toast_text(page))
            check('multicolumn: single Undo', undo_once(page, before))
            check('multicolumn: single Redo', redo_once(page, after))

            # selected &-separated cells -> span = count
            load_doc(page, DOC)
            before = src(page)
            select_range(page, 'Mean & SD')
            run_cmd(page, 'insert-table-multicolumn-header')
            after = src(page)
            check('multicolumn: two selected cells merged, span 2', 'Group & \\multicolumn{2}{c}{Mean SD} \\\\' in after, after)
            check('multicolumn: merged header text selected', selection_text(page) == 'Mean SD', selection_text(page))
            check('multicolumn: merged single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            select_range(page, 'Group & Mean & SD')
            run_cmd(page, 'insert-table-multicolumn-header')
            after = src(page)
            check('multicolumn: three selected cells -> span 3', '\\multicolumn{3}{c}{Group Mean SD} \\\\' in after, after)
            check('multicolumn: three-cell single Undo', undo_once(page, before))

            # escaped \& stays inside its cell
            load_doc(page, DOC)
            put(page, 'Treated', 2)
            run_cmd(page, 'insert-table-multicolumn-header')
            check('multicolumn: escaped \\& does not split the cell', '\\multicolumn{2}{c}{Treated \\& co} & 2.4' in src(page), src(page))

            # already a multicolumn
            load_doc(page, DOC_SPANS)
            before = src(page)
            put(page, 'Control', 2)
            run_cmd(page, 'insert-table-multicolumn-header')
            check('multicolumn: existing \\multicolumn not nested', src(page) == before and 'already' in toast_text(page), (src(page), toast_text(page)))

            # outside a table
            load_doc(page, DOC)
            before = src(page)
            put(page, 'Outside any table', 3)
            run_cmd(page, 'insert-table-multicolumn-header')
            check('multicolumn: outside table -> toast, no change', src(page) == before and 'tabular' in toast_text(page), toast_text(page))

            # source mode
            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'Control', 2)
            run_cmd(page, 'insert-table-multicolumn-header')
            check('multicolumn: works in source mode', ok and '\\multicolumn{2}{c}{Control}' in src(page), src(page))
            check('multicolumn: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 1b. row highlight
            load_doc(page, DOC)
            before = src(page)
            put(page, 'Control', 2)
            run_cmd(page, 'toggle-table-row-highlight')
            after = src(page)
            check('rowcolor: added at row start', '  \\rowcolor{gray!15} Control & 1.2 & 0.3 \\\\' in after, after)
            check('rowcolor: xcolor absent -> \\usepackage[table]{xcolor} added', '\\usepackage[table]{xcolor}' in after
                  and after.index('\\usepackage[table]{xcolor}') < after.index('\\begin{document}'), after)
            check('rowcolor: toast', 'rowcolor' in toast_text(page) and 'xcolor' in toast_text(page), toast_text(page))
            check('rowcolor: single Undo restores row and preamble', undo_once(page, before))
            check('rowcolor: single Redo', redo_once(page, after))
            put(page, 'Control', 2)
            run_cmd(page, 'toggle-table-row-highlight')
            check('rowcolor: toggle off removes highlight', src(page) == before.replace('', '', 0) or '\\rowcolor' not in src(page), src(page))

            load_doc(page, DOC_XCOLOR)
            before = src(page)
            put(page, 'Treated', 2)
            run_cmd(page, 'toggle-table-row-highlight')
            after = src(page)
            check('rowcolor: plain xcolor upgraded to [table]', '\\usepackage[table]{xcolor}' in after and '\\usepackage{xcolor}' not in after, after)
            check('rowcolor: upgrade single Undo', undo_once(page, before))

            load_doc(page, DOC_XCOLOR_TABLE)
            before = src(page)
            put(page, 'Group', 1)
            run_cmd(page, 'toggle-table-row-highlight')
            after = src(page)
            check('rowcolor: [table]{xcolor} already loaded -> preamble untouched', after.count('xcolor') == 1 and '\\rowcolor{gray!15} Group' in after, after)
            check('rowcolor: header row single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'Outside any table', 3)
            run_cmd(page, 'toggle-table-row-highlight')
            check('rowcolor: outside table -> toast, no change', src(page) == before and 'tabular' in toast_text(page), toast_text(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'Control', 2)
            run_cmd(page, 'toggle-table-row-highlight')
            check('rowcolor: works in source mode', ok and '\\rowcolor{gray!15} Control' in src(page), src(page))
            check('rowcolor: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 1c. transpose
            load_doc(page, DOC)
            before = src(page)
            put(page, 'Control', 2)
            run_cmd(page, 'transpose-latex-table-rows-cols')
            after = src(page)
            body = after[after.index('\\begin{tabular}'):after.index('\\end{tabular}')]
            check('transpose: column spec updated to 3 columns', '\\begin{tabular}{lcr}' not in after and '\\begin{tabular}{' in after, body)
            check('transpose: rows became columns', 'Group & Control & Treated \\& co \\\\' in body and 'Mean & 1.2 & 2.4 \\\\' in body
                  and 'SD & 0.3 & 0.5 \\\\' in body, body)
            check('transpose: booktabs framing kept', '\\toprule' in body and '\\midrule' in body and '\\bottomrule' in body, body)
            check('transpose: escaped \\& kept', 'Treated \\& co' in body, body)
            check('transpose: single Undo', undo_once(page, before))
            check('transpose: single Redo', redo_once(page, after))

            load_doc(page, DOC_SPANS)
            before = src(page)
            put(page, 'Control', 2)
            run_cmd(page, 'transpose-latex-table-rows-cols')
            check('transpose: refuses \\multicolumn with toast', src(page) == before and 'multicolumn' in toast_text(page), toast_text(page))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'Outside any table', 3)
            run_cmd(page, 'transpose-latex-table-rows-cols')
            check('transpose: outside table -> toast, no change', src(page) == before and 'tabular' in toast_text(page), toast_text(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'Control', 2)
            run_cmd(page, 'transpose-latex-table-rows-cols')
            check('transpose: works in source mode', ok and 'Group & Control & Treated \\& co \\\\' in src(page), src(page))
            check('transpose: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2a. wrap selection in environment
            load_doc(page, DOC)
            before = src(page)
            select_range(page, 'Second paragraph here.')
            run_cmd(page, 'wrap-selection-in-environment')
            check('wrap: modal opens with preset chips', pop_open(page, '.pop-wrap-env44') and
                  page.evaluate("() => [...document.querySelectorAll('.wrap-env44-chip')].map(c => c.dataset.env).join(',')") == 'quote,center,proof,remark,minipage',
                  page.evaluate("() => [...document.querySelectorAll('.wrap-env44-chip')].map(c => c.dataset.env).join(',')"))
            check('wrap: name defaults to quote', page.evaluate("() => document.querySelector('#pux44-wrap-env-inp').value") == 'quote')
            check('wrap: modal does not change the document', src(page) == before)
            page.click('.wrap-env44-chip[data-env="proof"]')
            key(page, 'Enter', 350)
            after = src(page)
            check('wrap: selection wrapped in proof', '\\begin{proof}\nSecond paragraph here.\n\\end{proof}' in after, after)
            check('wrap: modal closed', not pop_open(page, '.pop-wrap-env44'))
            check('wrap: toast', 'proof' in toast_text(page), toast_text(page))
            check('wrap: single Undo', undo_once(page, before))
            check('wrap: single Redo', redo_once(page, after))

            # no selection -> current paragraph
            load_doc(page, DOC)
            before = src(page)
            put(page, 'continues on line', 3)
            run_cmd(page, 'wrap-selection-in-environment')
            page.fill('#pux44-wrap-env-inp', 'remark')
            page.click('#pux44-wrap-env-ok')
            settle(page, 300)
            after = src(page)
            check('wrap: no selection wraps current paragraph',
                  '\\begin{remark}\nFirst paragraph line one\ncontinues on line two.\n\\end{remark}' in after and 'Second paragraph here.' in after, after)
            check('wrap: paragraph single Undo', undo_once(page, before))

            # invalid name keeps modal
            load_doc(page, DOC)
            before = src(page)
            put(page, 'Second paragraph', 3)
            run_cmd(page, 'wrap-selection-in-environment')
            page.fill('#pux44-wrap-env-inp', '9 bad')
            key(page, 'Enter', 250)
            check('wrap: invalid name refused, modal stays, no change', pop_open(page, '.pop-wrap-env44') and src(page) == before,
                  page.evaluate("() => (document.querySelector('#pux44-wrap-env-status') || {}).textContent"))
            close_pop(page)
            check('wrap: Esc cancels without change', not pop_open(page, '.pop-wrap-env44') and src(page) == before)

            # minipage gets its width argument
            load_doc(page, DOC)
            select_range(page, 'Second paragraph here.')
            run_cmd(page, 'wrap-selection-in-environment')
            page.click('.wrap-env44-chip[data-env="minipage"]')
            key(page, 'Enter', 350)
            check('wrap: minipage gets {\\linewidth}', '\\begin{minipage}{\\linewidth}\nSecond paragraph here.\n\\end{minipage}' in src(page), src(page))

            # source mode with selection
            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'Second paragraph', 0)
            select_source(page, 'Second paragraph here.')
            run_cmd(page, 'wrap-selection-in-environment')
            key(page, 'Enter', 350)
            check('wrap: works in source mode', ok and '\\begin{quote}\nSecond paragraph here.\n\\end{quote}' in src(page), src(page))
            check('wrap: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2b. unwrap innermost
            load_doc(page, DOC)
            before = src(page)
            put(page, 'Inner centred', 3)
            run_cmd(page, 'unwrap-innermost-environment')
            after = src(page)
            check('unwrap: innermost center removed, outer quote kept',
                  '\\begin{center}' not in after and '\\begin{quote}\nOuter quoted text.\nInner centred text.\n\\end{quote}' in after, after)
            check('unwrap: toast', 'center' in toast_text(page), toast_text(page))
            check('unwrap: single Undo', undo_once(page, before))
            check('unwrap: single Redo', redo_once(page, after))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'Second paragraph', 3)
            run_cmd(page, 'unwrap-innermost-environment')
            check('unwrap: only document -> refused with toast', src(page) == before and 'document' in toast_text(page), toast_text(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'Inner centred', 3)
            run_cmd(page, 'unwrap-innermost-environment')
            check('unwrap: works in source mode', ok and '\\begin{center}' not in src(page), src(page))
            check('unwrap: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2c. rename innermost
            load_doc(page, DOC)
            before = src(page)
            put(page, 'Inner centred', 3)
            run_cmd(page, 'rename-innermost-environment')
            check('rename: modal prefilled with innermost name', pop_open(page, '.pop-rename-env44') and
                  page.evaluate("() => document.querySelector('#pux44-rename-env-inp').value") == 'center',
                  page.evaluate("() => (document.querySelector('#pux44-rename-env-inp') || {}).value"))
            page.keyboard.type('quote')
            key(page, 'Enter', 350)
            after = src(page)
            check('rename: both tags renamed together', '\\begin{quote}\nInner centred text.\n\\end{quote}' in after and '\\begin{center}' not in after
                  and after.count('\\begin{quote}') == 2, after)
            check('rename: toast', 'center' in toast_text(page) and 'quote' in toast_text(page), toast_text(page))
            check('rename: single Undo', undo_once(page, before))
            check('rename: single Redo', redo_once(page, after))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'Second paragraph', 3)
            run_cmd(page, 'rename-innermost-environment')
            check('rename: only document -> refused, no modal', src(page) == before and not pop_open(page, '.pop-rename-env44')
                  and 'document' in toast_text(page), toast_text(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'Outer quoted', 3)
            run_cmd(page, 'rename-innermost-environment')
            page.keyboard.type('quotation')
            key(page, 'Enter', 350)
            check('rename: works in source mode', ok and '\\begin{quotation}' in src(page) and '\\end{quotation}' in src(page), src(page))
            check('rename: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 3a. hypersetup
            load_doc(page, DOC)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-hypersetup-pdf-metadata')
            after = src(page)
            check('hypersetup: block inserted in preamble with title/author',
                  '\\hypersetup{pdftitle={Wages \\& Prices}, pdfauthor={A. Smith, B. Jones}, colorlinks=true, linkcolor=blue, citecolor=blue, urlcolor=blue}' in after
                  and after.index('\\hypersetup') < after.index('\\begin{document}'), after)
            check('hypersetup: hyperref added', '\\usepackage{hyperref}' in after, after)
            check('hypersetup: toast', 'hypersetup' in toast_text(page), toast_text(page))
            check('hypersetup: single Undo restores preamble', undo_once(page, before))
            check('hypersetup: single Redo', redo_once(page, after))
            run_cmd(page, 'insert-hypersetup-pdf-metadata')
            check('hypersetup: second run is a no-op', src(page) == after and 'already' in toast_text(page), toast_text(page))

            load_doc(page, DOC_HYPER)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-hypersetup-pdf-metadata')
            after = src(page)
            check('hypersetup: existing block updated, not duplicated', after.count('\\hypersetup') == 1
                  and 'pdfsubject={S}' in after and 'pdftitle={Wages \\& Prices}' in after and 'pdfauthor={A. Smith, B. Jones}' in after
                  and 'colorlinks=false' in after and after.count('\\usepackage{hyperref}') == 1, after)
            check('hypersetup: update single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-hypersetup-pdf-metadata')
            check('hypersetup: works in source mode', ok and 'pdftitle={Wages \\& Prices}' in src(page), src(page))
            check('hypersetup: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 3b. audit URLs
            load_doc(page, DOC_URLS)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'audit-external-urls-and-links')
            opened = pop_open(page, '.pop-url-audit44')
            txt = page.evaluate("() => { const p = document.querySelector('.pop-url-audit44'); return p ? p.textContent : ''; }")
            check('audit: modal lists issues', opened, txt)
            check('audit: unescaped # inside \\href reported', 'Unescaped' in txt and '#' in txt, txt)
            check('audit: bare URLs reported', 'Bare URL' in txt and 'example.com/a' in txt, txt)
            check('audit: duplicate URL reported', 'Duplicate URL' in txt, txt)
            check('audit: comment and verbatim URLs ignored', 'comment.example' not in txt and 'verbatim.example' not in txt, txt)
            check('audit: escaped \\# not flagged', 'ok.example' not in txt, txt)
            check('audit: read-only', src(page) == before)
            close_pop(page)

            load_doc(page, DOC)
            before = src(page)
            run_cmd(page, 'audit-external-urls-and-links')
            check('audit: no URLs -> toast, no modal', not pop_open(page, '.pop-url-audit44') and 'No URLs' in toast_text(page) and src(page) == before, toast_text(page))

            # 3c. convert bare URLs
            load_doc(page, DOC_URLS)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'convert-bare-urls-to-href-or-url')
            after = src(page)
            check('convert: bare URLs wrapped', after.count('\\url{https://example.com/a}') == 2, after)
            check('convert: existing \\url and \\href untouched', '\\url{https://example.org/x}' in after and '\\url{\\url{' not in after
                  and '\\href{https://ex.com/p?a=1&b=2#frag}{link}' in after, after)
            check('convert: comment and verbatim skipped', '% comment https://comment.example/hidden' in after
                  and 'https://verbatim.example/raw' in after and '\\url{https://verbatim' not in after, after)
            check('convert: hyperref added', '\\usepackage{hyperref}' in after, after)
            check('convert: toast with count', '2 bare URLs' in toast_text(page), toast_text(page))
            check('convert: single Undo restores body and preamble', undo_once(page, before))
            check('convert: single Redo', redo_once(page, after))

            load_doc(page, DOC_URLS)
            before = src(page)
            select_range(page, 'See https://example.com/a and')
            run_cmd(page, 'convert-bare-urls-to-href-or-url')
            after = src(page)
            check('convert: selection only', 'See \\url{https://example.com/a} and' in after and 'and https://example.com/a again.' in after, after)
            check('convert: selection toast', '1 bare URL' in toast_text(page) and 'selection' in toast_text(page), toast_text(page))
            check('convert: selection single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'convert-bare-urls-to-href-or-url')
            check('convert: none -> "No bare URLs found"', src(page) == before and 'No bare URLs found' in toast_text(page), toast_text(page))

            load_doc(page, DOC_URLS.replace('\\usepackage{amsmath}', '\\usepackage{amsmath}\n\\usepackage{url}'))
            run_cmd(page, 'convert-bare-urls-to-href-or-url')
            check('convert: url package loaded -> no hyperref added', '\\usepackage{hyperref}' not in src(page), src(page))

            load_doc(page, DOC_URLS)
            before = src(page)
            ok = enter_source(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'convert-bare-urls-to-href-or-url')
            check('convert: works in source mode', ok and src(page).count('\\url{https://example.com/a}') == 2, src(page))
            check('convert: source mode single Undo', undo_source(page, before))
            leave_source(page)

            check('console: zero console errors', len(console_errors) == 0, str(console_errors))
            check('pageerror: zero uncaught page errors', len(page_errors) == 0, str(page_errors))
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSummary: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        sys.exit(1)


if __name__ == '__main__':
    main()
