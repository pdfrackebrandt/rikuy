r"""Power-user UI/UX wave 22 E2E tests (Tell Me / Command Registry only):
1. Equation & align ergonomics: Toggle Equation Numbering (*) (equation/align/gather...),
   Toggle Line Numbering (\notag) in Align, Split Display Equation into Multi-line align
   (equation, equation*, \[...\], label kept, + / - splits).
2. Table columns: Move Table Column Left / Right, Duplicate Table Column, Delete Table Column,
   with edge, \multicolumn and single-column guards.
3. Pre-Submission Academic Checklist: PASS/WARN detection, Jump, Ctrl+Alt+Left return,
   keyboard navigation, Esc focus restore.
Every mutation is one Undo step; zero console/page errors.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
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


def caret(page):
    return page.evaluate("() => { const c = window.rikuy.caretNow(); return c ? [c.f, c.a] : null; }")


def run_cmd(page, cmd_id, wait_ms=240):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


def toast(page):
    return page.evaluate("() => { const t = document.querySelector('.toast, #toast'); return t ? t.textContent : ''; }")


def undo1(page, target):
    key(page, 'Control+z', 260)
    return src(page) == target


DOC = r"""\documentclass{article}
\usepackage{amsmath,booktabs}
\title{Wave 22 Test}
\author{Pedro}
\begin{document}
\maketitle
\begin{abstract}
An abstract.
\end{abstract}

\begin{equation}
  E = mc^2
\end{equation}

\begin{align}
  a &= b \\
  c &= d \notag \\
  e &= f
\end{align}

\begin{gather*}
  x = 1 \\
  y = 2
\end{gather*}

\begin{equation}
  y = ax + b = cx^2 + d \label{eq:chain}
\end{equation}

\begin{equation*}
  z = p + q - r
\end{equation*}

\[
  w = u = v
\]

\begin{tabular}{|l|c|r|}
\hline
Name & Value & Note \\
\hline
Alpha & 1 & first \\
Beta & 2 & second \\
\hline
\end{tabular}

\begin{tabular}{p{2cm}S[table-format=1.2]c}
\toprule
Text & 1.20 & M \\
\midrule
More & 2.50 & N \\
\bottomrule
\end{tabular}

\begin{tabular}{lcr}
\multicolumn{2}{c}{Merged} & N \\
Q & R & S \\
\end{tabular}

\begin{tabular}{c}
Only \\
\end{tabular}

\section{Body}
% TODO: expand this section
Some text FIXME here and \todo{check} plus XXX.
Added \textcolor{blue}{revision text} and removed \sout{old text}.
See \ref{sec:none} and \eqref{eq:chain} and \cite{known} and \citep{ghost}.
Unbalanced \left( x + y here.
\begin{itemize}
  \item one
\end{document}
"""

BIB = r"""@article{known,
  author = {A},
  title = {T},
  year = {2020}
}
@book{unused,
  author = {B},
  title = {U},
  year = {2021}
}
"""


def main():
    with sync_playwright() as p:
        browser, page, errs = open_page(p)
        try:
            load_doc(page, {'main.tex': DOC, 'refs.bib': BIB})
            settle(page, 400)
            orig = src(page)

            # ============================================================ 1a. NUMBERING
            put(page, 'E = mc^2', 2)
            run_cmd(page, 'toggle-equation-numbering')
            s = src(page)
            check('numbering: equation -> equation*', '\\begin{equation*}\n  E = mc^2\n\\end{equation*}' in s, s[s.find('E = mc'):s.find('E = mc') + 40])
            check('numbering: Undo restores in 1 step', undo1(page, orig))
            put(page, 'E = mc^2', 2)
            run_cmd(page, 'toggle-equation-numbering')
            run_cmd(page, 'toggle-equation-numbering')
            check('numbering: toggling twice returns to equation', src(page) == orig)
            key(page, 'Control+z', 240); key(page, 'Control+z', 240)
            put(page, 'c &= d', 1)
            run_cmd(page, 'toggle-equation-numbering')
            s = src(page)
            check('numbering: align -> align* (both ends)', '\\begin{align*}' in s and '\\end{align*}' in s and '\\begin{align}' not in s)
            check('numbering: align Undo in 1 step', undo1(page, orig))
            put(page, 'y = 2', 1)
            run_cmd(page, 'toggle-equation-numbering')
            s = src(page)
            check('numbering: gather* -> gather', '\\begin{gather}\n' in s and '\\end{gather}' in s)
            check('numbering: gather Undo in 1 step', undo1(page, orig))
            put(page, 'Some text FIXME', 2)
            run_cmd(page, 'toggle-equation-numbering')
            check('numbering: outside math refuses without change', src(page) == orig, toast(page))

            # ============================================================ 1b. NOTAG
            put(page, 'a &= b', 2)
            run_cmd(page, 'toggle-align-line-notag')
            s = src(page)
            check('notag: adds \\notag before \\\\ on the active row', 'a &= b \\notag \\\\' in s, s[s.find('a &= b') - 5:s.find('a &= b') + 30])
            check('notag: Undo in 1 step', undo1(page, orig))
            put(page, 'c &= d', 2)
            run_cmd(page, 'toggle-align-line-notag')
            s = src(page)
            check('notag: removes existing \\notag', 'c &= d \\\\' in s and 'd \\notag' not in s, s[s.find('c &= d') - 5:s.find('c &= d') + 30])
            check('notag: removal Undo in 1 step', undo1(page, orig))
            put(page, 'e &= f', 2)
            run_cmd(page, 'toggle-align-line-notag')
            s = src(page)
            check('notag: last row without \\\\ gets \\notag at its end', 'e &= f \\notag' in s, s[s.find('e &= f') - 5:s.find('e &= f') + 30])
            check('notag: last row Undo in 1 step', undo1(page, orig))
            put(page, 'x = 1', 1)
            run_cmd(page, 'toggle-align-line-notag')
            check('notag: starred environment refuses', src(page) == orig, toast(page))

            # ============================================================ 1c. SPLIT
            put(page, 'y = ax', 3)
            run_cmd(page, 'split-equation-to-align')
            s = src(page)
            want = '\\begin{align}\n  y &= ax + b \\\\\n  &= cx^2 + d \\label{eq:chain}\n\\end{align}'
            check('split: equation with two = -> align with &= and label kept', want in s, s[s.find('y = ax') - 30:s.find('y = ax') + 120] if 'y = ax' in s else s[s.find('&= ax'):s.find('&= ax') + 120])
            check('split: Undo in 1 step', undo1(page, orig))
            put(page, 'z = p', 2)
            run_cmd(page, 'split-equation-to-align')
            s = src(page)
            want = '\\begin{align*}\n  z &= p \\\\\n  &+ q \\\\\n  &- r\n\\end{align*}'
            check('split: equation* with + / - -> align* split at + and -', want in s, s[s.find('z &= p') - 30:s.find('z &= p') + 100])
            check('split: +/- Undo in 1 step', undo1(page, orig))
            put(page, 'w = u', 2)
            run_cmd(page, 'split-equation-to-align')
            s = src(page)
            want = '\\begin{align*}\n  w &= u \\\\\n  &= v\n\\end{align*}'
            check('split: \\[...\\] -> align*', want in s, s[s.find('w &= u') - 30:s.find('w &= u') + 80])
            check('split: bracket Undo in 1 step', undo1(page, orig))
            put(page, 'E = mc^2', 2)
            run_cmd(page, 'split-equation-to-align')
            check('split: single = with no + / - refuses', src(page) == orig, toast(page))

            # ============================================================ 2. TABLE COLUMNS
            put(page, 'Alpha', 2)
            run_cmd(page, 'move-table-column-right')
            s = src(page)
            ok = ('\\begin{tabular}{|c|l|r|}' in s and 'Value & Name & Note \\\\' in s and '1 & Alpha & first \\\\' in s and '2 & Beta & second \\\\' in s
                  and s.count('\\hline') == orig.count('\\hline'))
            check('table: move column 1 right swaps spec and every row, keeps \\hline', ok, s[s.find('\\begin{tabular}{|'):s.find('\\begin{tabular}{|') + 150])
            check('table: move right Undo in 1 step', undo1(page, orig))
            put(page, '1 & first' if '1 & first' in orig else 'Alpha & 1', 0)
            put(page, 'Alpha & 1 & first', len('Alpha & 1'))
            run_cmd(page, 'move-table-column-left')
            s = src(page)
            check('table: move column 2 left', '\\begin{tabular}{|c|l|r|}' in s and '1 & Alpha & first \\\\' in s, s[s.find('\\begin{tabular}{|'):s.find('\\begin{tabular}{|') + 150])
            check('table: move left Undo in 1 step', undo1(page, orig))
            put(page, 'Alpha', 1)
            run_cmd(page, 'move-table-column-left')
            check('table: move left at first column refuses', src(page) == orig, toast(page))
            put(page, 'first \\\\', 1)
            run_cmd(page, 'move-table-column-right')
            check('table: move right at last column refuses', src(page) == orig, toast(page))
            put(page, 'Alpha & 1', len('Alpha & ') + 1)
            run_cmd(page, 'duplicate-table-column')
            s = src(page)
            ok = ('\\begin{tabular}{|l|c|c|r|}' in s and 'Name & Value & Value & Note \\\\' in s and 'Alpha & 1 & 1 & first \\\\' in s and 'Beta & 2 & 2 & second \\\\' in s)
            check('table: duplicate column 2 after itself in spec and rows', ok, s[s.find('\\begin{tabular}{|'):s.find('\\begin{tabular}{|') + 170])
            check('table: duplicate Undo in 1 step', undo1(page, orig))
            put(page, 'Alpha', 1)
            run_cmd(page, 'delete-table-column')
            s = src(page)
            ok = ('\\begin{tabular}{|c|r|}' in s and 'Value & Note \\\\' in s and '1 & first \\\\' in s and '2 & second \\\\' in s and 'Alpha' not in s)
            check('table: delete column 1 from spec and rows', ok, s[s.find('\\begin{tabular}{|'):s.find('\\begin{tabular}{|') + 150])
            check('table: delete Undo in 1 step', undo1(page, orig))
            put(page, 'second \\\\', 2)
            run_cmd(page, 'delete-table-column')
            s = src(page)
            ok = ('\\begin{tabular}{|l|c|}' in s and 'Name & Value \\\\' in s and 'Alpha & 1 \\\\' in s and 'Beta & 2 \\\\' in s)
            check('table: delete last column', ok, s[s.find('\\begin{tabular}{|'):s.find('\\begin{tabular}{|') + 150])
            check('table: delete last Undo in 1 step', undo1(page, orig))
            put(page, 'Text & 1.20', 1)
            run_cmd(page, 'move-table-column-right')
            s = src(page)
            check('table: p{..} and S[..] columns swap cleanly', '\\begin{tabular}{S[table-format=1.2]p{2cm}c}' in s and '1.20 & Text & M \\\\' in s, s[s.find('\\begin{tabular}{p') if '{p' in s else s.find('table-format') - 30:][:160])
            check('table: p/S swap Undo in 1 step', undo1(page, orig))
            put(page, 'Merged', 2)
            run_cmd(page, 'move-table-column-right')
            check('table: \\multicolumn guard refuses move', src(page) == orig, toast(page))
            run_cmd(page, 'delete-table-column')
            check('table: \\multicolumn guard refuses delete', src(page) == orig, toast(page))
            run_cmd(page, 'duplicate-table-column')
            check('table: \\multicolumn guard refuses duplicate', src(page) == orig, toast(page))
            put(page, 'Only', 1)
            run_cmd(page, 'delete-table-column')
            check('table: single-column guard refuses delete', src(page) == orig, toast(page))

            # ============================================================ 3. CHECKLIST
            put(page, 'Some text FIXME', 0)
            before = caret(page)
            run_cmd(page, 'run-presubmission-checklist', 400)
            check('checklist: opens', page.locator('.pop-checklist').count() == 1)
            st = page.evaluate("""() => Object.fromEntries([...document.querySelectorAll('.pop-checklist .chk-row')].map(r => [r.dataset.check, [r.dataset.status, r.querySelector('.chk-detail').textContent, r.querySelector('.chk-badge').textContent]]))""")
            check('checklist: title & author PASS', st.get('meta', [''])[0] == 'pass', st.get('meta'))
            check('checklist: abstract PASS', st.get('abstract', [''])[0] == 'pass', st.get('abstract'))
            check('checklist: TODO markers WARN (4)', st.get('todo', [''])[0] == 'warn' and st['todo'][1].startswith('4 '), st.get('todo'))
            check('checklist: revision markups WARN (2)', st.get('rev', [''])[0] == 'warn' and st['rev'][1].startswith('2 '), st.get('rev'))
            check('checklist: unresolved refs WARN (\\ref{sec:none}, ghost)', st.get('refs', [''])[0] == 'warn' and 'sec:none' in st['refs'][1] and 'ghost' in st['refs'][1] and 'eq:chain' not in st['refs'][1], st.get('refs'))
            check('checklist: unbalanced WARN', st.get('balance', [''])[0] == 'warn', st.get('balance'))
            check('checklist: unused bib WARN (unused)', st.get('bib', [''])[0] == 'warn' and 'unused' in st['bib'][1] and 'known' not in st['bib'][1], st.get('bib'))
            check('checklist: badges read PASS/WARN', st.get('meta', ['', '', ''])[2] == 'PASS' and st.get('todo', ['', '', ''])[2] == 'WARN')

            # keyboard navigation then Enter jumps to first TODO
            page.locator('.pop-checklist .chk-row').first.focus()
            for _ in range(2):
                key(page, 'ArrowDown', 120)
            sel = page.evaluate("() => document.querySelector('.pop-checklist .chk-row.on').dataset.check")
            check('checklist: ArrowDown selects rows', sel == 'todo', sel)
            key(page, 'Enter', 350)
            check('checklist: Enter jumps and closes', page.locator('.pop-checklist').count() == 0)
            c = caret(page)
            i_todo = orig.index('% TODO') + 2
            check('checklist: jump lands on first TODO', c and c[0] == 'main.tex' and c[1] == i_todo, (c, i_todo))
            key(page, 'Control+Alt+ArrowLeft', 350)
            c = caret(page)
            check('checklist: Ctrl+Alt+Left returns to origin', c == before, (c, before))

            run_cmd(page, 'run-presubmission-checklist', 400)
            page.locator('.pop-checklist .chk-row[data-check=bib] .chk-jump').click()
            settle(page, 350)
            c = page.evaluate("() => { const g = window.rikuy; const d = g.cm.getDoc(); return [g.srcFile, d.indexFromPos(d.getCursor())]; }")
            check('checklist: unused bib Jump opens the .bib entry', c[0] == 'refs.bib' and BIB[c[1]:].startswith('@book{unused'), c)
            key(page, 'Control+Alt+ArrowLeft', 350)

            run_cmd(page, 'run-presubmission-checklist', 400)
            key(page, 'Escape', 300)
            check('checklist: Esc closes', page.locator('.pop-checklist').count() == 0)
            foc = page.evaluate("() => { const a = document.activeElement; return !!(a && (a.id === 'rikuy' || a.closest('#rikuy') || a === window.rikuy.root || window.rikuy.root.contains(a))); }")
            check('checklist: Esc restores document focus', foc, page.evaluate("() => document.activeElement && (document.activeElement.id + ' ' + document.activeElement.className)"))
            check('checklist: document unchanged', src(page) == orig)

            # clean document passes
            clean = "\\documentclass{article}\n\\title{T}\n\\author{A}\n\\begin{document}\n\\begin{abstract}Hi\\end{abstract}\nText \\label{a} \\ref{a}.\n\\end{document}\n"
            load_doc(page, {'main.tex': clean})
            settle(page, 300)
            run_cmd(page, 'run-presubmission-checklist', 400)
            st = page.evaluate("""() => [...document.querySelectorAll('.pop-checklist .chk-row')].map(r => r.dataset.check + ':' + r.dataset.status)""")
            check('checklist: clean document all PASS', all(x.endswith(':pass') for x in st) and len(st) == 7, st)
            key(page, 'Escape', 250)

            # ============================================================ TELL ME
            load_doc(page, {'main.tex': DOC, 'refs.bib': BIB})
            settle(page, 300)
            for label in (
                'Toggle Equation Numbering (*)', 'Toggle Line Numbering (\\notag) in Align', 'Split Display Equation into Multi-line align',
                'Move Table Column Left', 'Move Table Column Right', 'Duplicate Table Column', 'Delete Table Column',
                'Pre-Submission Academic Checklist',
            ):
                key(page, 'Alt+q', 200)
                page.keyboard.type(label.replace('(*)', '').replace('(\\notag)', '').strip())
                settle(page, 200)
                check(f'tellme: finds {label}', page.evaluate("(lbl) => document.body.textContent.includes(lbl)", label))
                key(page, 'Escape', 160)

            check('errors: zero console or page errors', len(errs) == 0, str(errs[:3]))
        finally:
            browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    failed = sum(1 for _, ok, _ in results if not ok)
    print(f'\nSUMMARY: {passed} passed, {failed} failed (total {len(results)})')
    sys.exit(0 if failed == 0 else 1)


if __name__ == '__main__':
    main()
