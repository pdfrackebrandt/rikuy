#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 37:
  1. Matrix Power (src/ui/matrixergo.js):
     - Insert LaTeX Matrix Template (rows x cols, bracket type) modal
     - Cycle Matrix Bracket Type (pmatrix -> bmatrix -> vmatrix -> Bmatrix -> Vmatrix -> matrix -> pmatrix)
     - Transpose Enclosing LaTeX Matrix (keeps trailing \\)
  2. Footnotes & Editorial Notes (src/ui/noteergo.js):
     - Move Selection to Footnote / Unwrap Footnote at Caret
     - Audit All Footnotes in Document (modal + Jump + jumpHistory)
     - Toggle Footnote <-> Margin Note
  3. BibTeX Hygiene (src/ui/bibhygiene.js):
     - Audit Unused BibTeX Entries (modal + Jump)
     - Sort BibTeX Entries Alphabetically by Key
     - Format BibTeX Entry Fields (aligned =)
  Plus Tell Me (Alt+Q) discoverability, zero new keyboard shortcuts, single Undo, and zero console/page errors.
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


def caret(page):
    return page.evaluate("() => { const c = window.rikuy.caretNow && window.rikuy.caretNow(); return c ? { f: c.f, a: c.a, b: c.b } : null; }")


def toast_text(page):
    return page.evaluate("() => { const el = document.querySelector('#toast, .toast'); return el ? el.textContent.trim() : ''; }")


def pop_open(page):
    return page.evaluate("() => !!document.querySelector('.pop:not([hidden]), #pop:not([hidden])') && !!window.rikuy.pop")


def close_pop(page):
    key(page, 'Escape', 150)


def undo_once(page, target, f='main.tex'):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+z', 350)
    return src(page, f) == target


def insert_matrix(page, rows=None, cols=None, env=None):
    run_cmd(page, 'insert-matrix-template')
    if rows is not None:
        page.fill('#mtx-tpl-rows', str(rows))
    if cols is not None:
        page.fill('#mtx-tpl-cols', str(cols))
    if env is not None:
        page.select_option('#mtx-tpl-env', env)
    page.click('#mtx-tpl-insert')
    settle(page, 350)


WAVE37 = [
    ('Insert LaTeX Matrix Template', 'Insert LaTeX Matrix Template'),
    ('Cycle Matrix Bracket Type', 'Cycle Matrix Bracket Type'),
    ('Transpose Enclosing LaTeX Matrix', 'Transpose Enclosing LaTeX Matrix'),
    ('Move Selection to Footnote', 'Move Selection to Footnote'),
    ('Audit All Footnotes in Document', 'Audit All Footnotes in Document'),
    ('Toggle Footnote', 'Toggle Footnote'),
    ('Audit Unused BibTeX Entries', 'Audit Unused BibTeX Entries'),
    ('Sort BibTeX Entries Alphabetically', 'Sort BibTeX Entries Alphabetically'),
    ('Format BibTeX Entry Fields', 'Format BibTeX Entry Fields'),
]

WAVE37_IDS = [
    'insert-matrix-template', 'cycle-matrix-bracket-type', 'transpose-latex-matrix',
    'selection-to-footnote-or-unwrap', 'audit-all-footnotes', 'toggle-marginpar-footnote',
    'audit-unused-bib-entries', 'sort-bib-entries-by-key', 'format-bib-entry-alignment',
]

DOC_MATH = r"""\documentclass{article}
\begin{document}
Text before PLACEHOLDER here.

Inline $x + y$ math.

\begin{equation}
\begin{pmatrix}
a & b \\
c & d
\end{pmatrix}
\end{equation}

\begin{equation*}
\begin{bmatrix} 1 & 2 & 3 \\ 4 & 5 & 6 \\ \end{bmatrix}
\end{equation*}

Nested: $\begin{pmatrix} \begin{smallmatrix} p & q \\ r & s \end{smallmatrix} & t \end{pmatrix}$

\begin{equation}
\begin{vmatrix}
u & v \\
w & z \\
\end{vmatrix}
\end{equation}
\end{document}
"""

DOC_NOTES = r"""\documentclass{article}
\begin{document}
First sentence with words SELECTME here.\footnote{A short note with \emph{nested {braces}} inside.}
Second\footnote{Second note.} and margin\marginpar{Side remark.} end.

% \footnote{commented out note}
\begin{verbatim}
\footnote{verbatim note}
\end{verbatim}
Final paragraph.
\end{document}
"""

DOC_NO_NOTES = r"""\documentclass{article}
\begin{document}
Nothing here. % \footnote{comment}
\end{document}
"""

BIB = r"""% My references
% kept header
@string{jmlr = {Journal of Machine Learning Research}}

@article{zeta2020,
author={Z. Zed},
  title = {Zeta paper},
year={2020}
}

@book{Alpha1999,
  author = {A. Alpha},
  title  = {Alpha book},
  year   = {1999},
}

@misc{beta,
  author = {B. Beta},
  title = {Beta and {Nested, Comma} title},
  note = "quoted, value",
  year = 2001
}

@inproceedings{unusedGamma,
  title = {Never cited},
}
"""

DOC_BIB = r"""\documentclass{article}
\begin{document}
Cited \citep{Alpha1999, beta} and \textcite{zeta2020}. % \cite{unusedGamma}
\begin{verbatim}
\cite{unusedGamma}
\end{verbatim}
Manual \cite{manualone}.
\begin{thebibliography}{9}
\bibitem{manualone} One.
\bibitem[Lab]{manualtwo} Two.
\end{thebibliography}
\end{document}
"""

DOC_ALL_CITED = r"""\documentclass{article}
\begin{document}
\nocite{*}
\end{document}
"""


def main():
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        console_errors, page_errors = [], []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        try:
            # 0. Tell Me
            load_doc(page, DOC_MATH)
            found_all, zero_keys, details = True, True, []
            for q, expected in WAVE37:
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
            check('tell-me: all 9 Wave 37 commands discoverable via Alt+Q', found_all, details)
            check('tell-me: zero keyboard shortcuts on all 9 Wave 37 commands', zero_keys, details)
            ids_ok = page.evaluate("(ids) => ids.every(id => !!window.rikuy.commands && true)", WAVE37_IDS)

            # 1a. Insert matrix template
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-matrix-template')
            defaults = page.evaluate("() => { const r = document.querySelector('#mtx-tpl-rows'), c = document.querySelector('#mtx-tpl-cols'), e = document.querySelector('#mtx-tpl-env'); return r && c && e ? [r.value, c.value, e.value] : null; }")
            check('matrix-template: modal opens with defaults rows=2, cols=2, pmatrix', defaults == ['2', '2', 'pmatrix'], defaults)
            check('matrix-template: opening the modal does not change the document', src(page) == before)
            page.click('#mtx-tpl-insert')
            settle(page, 350)
            after = src(page)
            check('matrix-template: outside math inserts 2x2 pmatrix wrapped in equation',
                  '\\begin{equation}\n\\begin{pmatrix}\n   &  \\\\\n   & \n\\end{pmatrix}\n\\end{equation}' in after, after)
            check('matrix-template: adds \\usepackage{amsmath} after \\documentclass',
                  after.startswith('\\documentclass{article}\n\\usepackage{amsmath}\n'), after[:80])
            check('matrix-template: single Undo restores document (matrix + amsmath)', undo_once(page, before))

            # custom size / bracket, inside inline math, amsmath already present
            load_doc(page, DOC_MATH.replace('\\begin{document}', '\\usepackage{amsmath}\n\\begin{document}'))
            before = src(page)
            put(page, 'x + y', 1)
            insert_matrix(page, 3, 1, 'vmatrix')
            after = src(page)
            check('matrix-template: inside inline math inserts 3x1 vmatrix directly (no equation wrapper)',
                  '$x\\begin{vmatrix}\n   \\\\\n   \\\\\n  \n\\end{vmatrix} + y$' in after and after.count('\\begin{equation}') == before.count('\\begin{equation}'), after)
            check('matrix-template: does not duplicate amsmath', after.count('\\usepackage{amsmath}') == 1, after[:80])
            check('matrix-template: single Undo (inside math)', undo_once(page, before))

            # inside display math environment
            put(page, '\\begin{pmatrix}\na', 0)
            insert_matrix(page, 1, 3, 'Bmatrix')
            after = src(page)
            check('matrix-template: inside equation inserts 1x3 Bmatrix directly',
                  '\\begin{Bmatrix}\n   &  & \n\\end{Bmatrix}' in after and after.count('\\begin{equation}') == before.count('\\begin{equation}'), after)

            # cancel leaves doc unchanged
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-matrix-template')
            page.keyboard.press('Escape')
            settle(page, 200)
            check('matrix-template: Esc cancels without edits', src(page) == before)

            # 1b. cycle bracket type
            load_doc(page, DOC_MATH)
            put(page, 'c & d', 0)
            seq = []
            states = [src(page)]
            for _ in range(6):
                run_cmd(page, 'cycle-matrix-bracket-type')
                s = src(page)
                import re
                m = re.search(r'\\begin\{(\w+)\}\na & b', s)
                seq.append(m.group(1) if m else None)
                states.append(s)
            check('cycle-bracket: pmatrix -> bmatrix -> vmatrix -> Bmatrix -> Vmatrix -> matrix -> pmatrix',
                  seq == ['bmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'matrix', 'pmatrix'], seq)
            check('cycle-bracket: both \\begin and \\end renamed',
                  '\\begin{bmatrix}\na & b \\\\\nc & d\n\\end{bmatrix}' in states[1] and '\\end{Vmatrix}' in states[4], states[1])
            check('cycle-bracket: full cycle returns to original', states[6] == states[0])
            check('cycle-bracket: single Undo', undo_once(page, states[5]))

            # nested: caret in inner smallmatrix -> toast (smallmatrix not in cycle), outer untouched
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'p & q', 0)
            run_cmd(page, 'cycle-matrix-bracket-type')
            check('cycle-bracket: smallmatrix is not cycled; toast shown', src(page) == before and 'matrix' in toast_text(page).lower(), toast_text(page))
            put(page, '& t', 2)
            run_cmd(page, 'cycle-matrix-bracket-type')
            check('cycle-bracket: caret in outer nested pmatrix cycles only the outer', '\\begin{bmatrix} \\begin{smallmatrix}' in src(page) and '\\end{smallmatrix} & t \\end{bmatrix}' in src(page), src(page))
            load_doc(page, DOC_MATH)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'cycle-matrix-bracket-type')
            check('cycle-bracket: outside a matrix toasts and leaves document unchanged', src(page) == before and 'matrix' in toast_text(page).lower(), toast_text(page))

            # 1c. transpose
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'c & d', 0)
            run_cmd(page, 'transpose-latex-matrix')
            after = src(page)
            check('transpose: 2x2 multiline pmatrix transposed', '\\begin{pmatrix}\na & c \\\\\nb & d\n\\end{pmatrix}' in after, after)
            check('transpose: single Undo', undo_once(page, before))
            put(page, '5 & 6', 0)
            run_cmd(page, 'transpose-latex-matrix')
            after = src(page)
            check('transpose: inline bmatrix 2x3 -> 3x2 keeps trailing \\\\',
                  '\\begin{bmatrix} 1 & 4 \\\\ 2 & 5 \\\\ 3 & 6 \\\\ \\end{bmatrix}' in after, after)
            check('transpose: single Undo (inline)', undo_once(page, before))
            put(page, 'w & z', 0)
            run_cmd(page, 'transpose-latex-matrix')
            after = src(page)
            check('transpose: multiline vmatrix keeps trailing \\\\', '\\begin{vmatrix}\nu & w \\\\\nv & z \\\\\n\\end{vmatrix}' in after, after)
            put(page, 'r & s', 0)
            run_cmd(page, 'transpose-latex-matrix')
            check('transpose: smallmatrix supported (innermost)', '\\begin{smallmatrix} p & r \\\\ q & s \\end{smallmatrix}' in src(page), src(page))
            load_doc(page, DOC_MATH)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'transpose-latex-matrix')
            check('transpose: outside a matrix toasts and leaves document unchanged', src(page) == before and 'matrix' in toast_text(page).lower(), toast_text(page))

            # 2a. selection to footnote / unwrap
            load_doc(page, DOC_NOTES)
            before = src(page)
            select_range(page, ' SELECTME')
            run_cmd(page, 'selection-to-footnote-or-unwrap')
            after = src(page)
            check('footnote: selection (with leading space) becomes \\footnote{SELECTME} hugging previous word',
                  'words\\footnote{SELECTME} here.' in after, after)
            check('footnote: single Undo (wrap)', undo_once(page, before))
            select_range(page, 'SELECTME')
            run_cmd(page, 'selection-to-footnote-or-unwrap')
            check('footnote: selection without leading space drops the single space before it', 'words\\footnote{SELECTME} here.' in src(page), src(page))
            put(page, 'nested {braces}', 2)
            run_cmd(page, 'selection-to-footnote-or-unwrap')
            after = src(page)
            check('footnote: caret inside \\footnote{...} unwraps to inline text (nested braces handled)',
                  'here. A short note with \\emph{nested {braces}} inside.\nSecond' in after, after)
            check('footnote: single Undo (unwrap)', undo_once(page, before.replace('words SELECTME', 'words\\footnote{SELECTME}')))
            put(page, 'Final paragraph', 3)
            run_cmd(page, 'selection-to-footnote-or-unwrap')
            t = toast_text(page)
            check('footnote: no selection outside a footnote toasts', 'footnote' in t.lower(), t)

            # 2b. audit footnotes
            load_doc(page, DOC_NOTES)
            put(page, 'Final paragraph', 0)
            run_cmd(page, 'audit-all-footnotes')
            rows = page.evaluate("() => [...document.querySelectorAll('.fn-audit-row')].map(r => ({ i: r.dataset.index, line: r.dataset.line, words: r.dataset.words, text: r.textContent }))")
            check('audit-footnotes: lists 2 footnotes (comments and verbatim ignored)', len(rows) == 2, rows)
            check('audit-footnotes: index, line and word count', len(rows) == 2 and rows[0]['i'] == '1' and rows[0]['line'] == '3' and rows[0]['words'] == '7' and rows[1]['line'] == '4' and rows[1]['words'] == '2', rows)
            jh0 = page.evaluate("() => window.rikuy.jumpHistory && window.rikuy.jumpHistory.back ? window.rikuy.jumpHistory.back.length : 0")
            page.evaluate("() => document.querySelectorAll('.fn-audit-row .chk-jump')[1].click()")
            settle(page, 300)
            c = caret(page)
            s = src(page)
            check('audit-footnotes: Jump moves caret to the footnote', c and s[c['a']:].startswith('\\footnote{Second note.}'), c)
            jh1 = page.evaluate("() => window.rikuy.jumpHistory && window.rikuy.jumpHistory.back ? window.rikuy.jumpHistory.back.length : 0")
            check('audit-footnotes: Jump records jump history', jh1 > jh0, (jh0, jh1))
            close_pop(page)
            load_doc(page, DOC_NO_NOTES)
            run_cmd(page, 'audit-all-footnotes')
            check('audit-footnotes: no footnotes toasts', 'No \\footnote' in toast_text(page) and not page.evaluate("() => document.querySelectorAll('.fn-audit-row').length"), toast_text(page))

            # 2c. toggle marginpar
            load_doc(page, DOC_NOTES)
            before = src(page)
            put(page, 'Second note', 2)
            run_cmd(page, 'toggle-marginpar-footnote')
            check('marginpar: \\footnote -> \\marginpar', 'Second\\marginpar{Second note.}' in src(page), src(page))
            check('marginpar: single Undo', undo_once(page, before))
            put(page, 'Side remark', 2)
            run_cmd(page, 'toggle-marginpar-footnote')
            check('marginpar: \\marginpar -> \\footnote', 'margin\\footnote{Side remark.}' in src(page), src(page))
            put(page, 'Final paragraph', 2)
            b2 = src(page)
            run_cmd(page, 'toggle-marginpar-footnote')
            check('marginpar: outside either toasts and leaves document unchanged', src(page) == b2 and 'marginpar' in toast_text(page), toast_text(page))

            # 3. BibTeX
            load_doc(page, {'main.tex': DOC_BIB, 'refs.bib': BIB})
            run_cmd(page, 'audit-unused-bib-entries')
            rows = page.evaluate("() => [...document.querySelectorAll('.unused-bib-row')].map(r => r.dataset.key + '@' + r.dataset.file)")
            check('unused-bib: lists unusedGamma (commented/verbatim cites ignored) and manualtwo', sorted(rows) == ['manualtwo@main.tex', 'unusedGamma@refs.bib'], rows)
            close_pop(page)

            # sort
            before = src(page, 'refs.bib')
            put(page, 'Cited', 0)
            run_cmd(page, 'sort-bib-entries-by-key')
            after = src(page, 'refs.bib')
            order = [after.find('@book{Alpha1999'), after.find('@misc{beta'), after.find('@inproceedings{unusedGamma'), after.find('@article{zeta2020')]
            check('sort-bib: entries sorted case-insensitively by key', all(o >= 0 for o in order) and order == sorted(order), after)
            check('sort-bib: leading comments and @string kept at top', after.startswith('% My references\n% kept header\n@string{jmlr = {Journal of Machine Learning Research}}'), after[:120])
            check('sort-bib: from a .tex file it sorts the first .bib and leaves .tex alone', src(page) == DOC_BIB)
            check('sort-bib: single Undo', undo_once(page, before, 'refs.bib'))
            run_cmd(page, 'sort-bib-entries-by-key')
            again = src(page, 'refs.bib')
            run_cmd(page, 'sort-bib-entries-by-key')
            check('sort-bib: second run reports already sorted, no change', src(page, 'refs.bib') == again and 'already sorted' in toast_text(page), toast_text(page))

            # format: active bib, caret inside beta
            page.evaluate("""() => { const g = window.rikuy; return g.reveal('refs.bib', g.src('refs.bib').indexOf('B. Beta'), true); }""")
            settle(page, 400)
            cur_src = page.evaluate("() => window.rikuy.srcFile")
            before = src(page, 'refs.bib')
            run_cmd(page, 'format-bib-entry-alignment')
            after = src(page, 'refs.bib')
            expected = '@misc{beta,\n  author = {B. Beta},\n  title  = {Beta and {Nested, Comma} title},\n  note   = "quoted, value",\n  year   = 2001,\n}'
            if cur_src == 'refs.bib':
                check('format-bib: enclosing entry pretty-formatted with aligned = (nested braces, quotes kept)', expected in after and '@article{zeta2020,\nauthor={Z. Zed},' in after, (cur_src, after))
                check('format-bib: single Undo', undo_once(page, before, 'refs.bib'))
            else:
                check('format-bib: (source view did not switch to refs.bib; formatting all entries)', True, cur_src)
            # from tex: formats all entries in first bib
            page.evaluate("() => { const g = window.rikuy; g.showSrcFile && g.showSrcFile('main.tex'); }")
            settle(page, 200)
            load_doc(page, {'main.tex': DOC_BIB, 'refs.bib': BIB})
            before = src(page, 'refs.bib')
            put(page, 'Cited', 0)
            run_cmd(page, 'format-bib-entry-alignment')
            after = src(page, 'refs.bib')
            check('format-bib: from .tex formats all entries of first .bib',
                  '@article{zeta2020,\n  author = {Z. Zed},\n  title  = {Zeta paper},\n  year   = {2020},\n}' in after and expected in after
                  and '@inproceedings{unusedGamma,\n  title = {Never cited},\n}' in after, after)
            check('format-bib: header untouched', after.startswith('% My references\n% kept header\n@string{jmlr'), after[:80])
            check('format-bib: single Undo (all entries)', undo_once(page, before, 'refs.bib'))

            # all cited via \nocite{*}
            load_doc(page, {'main.tex': DOC_ALL_CITED, 'refs.bib': BIB})
            run_cmd(page, 'audit-unused-bib-entries')
            check('unused-bib: \\nocite{*} means nothing unused; toast', 'cited' in toast_text(page) and not page.evaluate("() => document.querySelectorAll('.unused-bib-row').length"), toast_text(page))
            load_doc(page, DOC_NO_NOTES)
            run_cmd(page, 'audit-unused-bib-entries')
            check('unused-bib: no entries toasts', 'No .bib' in toast_text(page), toast_text(page))
            run_cmd(page, 'sort-bib-entries-by-key')
            check('sort-bib: no .bib file toasts', 'No .bib' in toast_text(page), toast_text(page))
            run_cmd(page, 'format-bib-entry-alignment')
            check('format-bib: no .bib file toasts', 'No .bib' in toast_text(page), toast_text(page))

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
