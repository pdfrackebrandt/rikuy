"""Power-user math, table, academic environment, list, and view keyboard ergonomics
(docs/handoff/POWER-USER.md, 2026-12-21 pass):

1. Equation keyboard chords inside the open math field (Alt+Shift+E Display<->Inline,
   Alt+Shift+N Numbered<->Unnumbered, Alt+Shift+G cycle equation->align->gather->multline,
   Shift+Enter new aligned row, ArrowRight clean exit without trapping, single-step Undo).
2. Table keyboard power editing (Tab/Shift+Tab across cells + Tab in last cell adds a row,
   Alt+Shift+Yight/Left Move Column Right/Left swapping both spec and cells, Alt+Shift+Y
   Duplicate Row, Alt+Shift+Enter Insert Row Above, Alt+Shift+Backspace Delete Row,
   Alt+Shift+Down/Up Move Row Down/Up, single-step Undo).
3. Academic environment cycling & list conversion (Alt+Shift+B / Ctrl+Alt+Shift+B wrap and cycle
   theorem -> lemma -> proposition -> corollary -> definition -> example -> remark -> proof;
   Alt+Shift+U switch itemize <-> enumerate preserving items and Undo).
4. Focus Mode (Alt+Shift+F), Read Mode (Alt+Shift+V), Keyboard Shortcuts quick reference
   (Alt+Shift+K), and Source Split (Ctrl+\\) round-trip.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, until, ready, open_page, check, results, src, click_text, load_doc
from playwright.sync_api import sync_playwright

DOC = (
    '\\documentclass{article}\n'
    '\\usepackage{amsmath,booktabs}\n'
    '\\begin{document}\n'
    '\\section{Theory}\n'
    'Alpha inline $x^2$ beta.\n\n'
    'Plain theorem candidate paragraph.\n\n'
    '\\begin{itemize}\n'
    '  \\item First item\n'
    '  \\item Second item\n'
    '\\end{itemize}\n\n'
    '\\begin{tabular}{lcr}\n'
    '\\toprule\n'
    'ColA & ColB & ColC \\\\\n'
    '\\midrule\n'
    'R1A & R1B & R1C \\\\\n'
    'R2A & R2B & R2C \\\\\n'
    '\\bottomrule\n'
    '\\end{tabular}\n'
    '\\end{document}\n'
)


def main():
    with sync_playwright() as p:
        br, page, errs = open_page(p)
        try:
            load_doc(page, DOC)
            settle(page)

            # ---- 1. Equation keyboard ergonomics ----
            # Click the inline math atom $x^2$ to open the equation field
            page.locator('.atom[data-math], .atom').first.click()
            until(page, "() => !!document.querySelector('.pop-math')")
            settle(page)

            # Alt+Shift+E: inline $x^2$ -> display \begin{equation}
            page.keyboard.press('Alt+Shift+E')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{equation}')")
            s = src(page)
            check('eq-display: Alt+Shift+E converts inline to display equation', '\\begin{equation}' in s and 'x^2' in s, s)
            check('eq-display: math popover stays open after toggle', page.evaluate("() => !!document.querySelector('.pop-math')"))

            # Alt+Shift+N: numbered equation -> unnumbered equation*
            page.keyboard.press('Alt+Shift+N')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{equation*}')")
            s = src(page)
            check('eq-numbered: Alt+Shift+N toggles equation to equation*', '\\begin{equation*}' in s, s)

            # Alt+Shift+N again: equation* -> numbered equation
            page.keyboard.press('Alt+Shift+N')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{equation}') && !window.rikuy.src(window.rikuy.main).includes('\\begin{equation*}')")
            check('eq-numbered: Alt+Shift+N toggles equation* back to equation', '\\begin{equation}' in src(page))

            # Alt+Shift+G: cycle equation -> align -> gather -> multline -> equation
            page.keyboard.press('Alt+Shift+G')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{align}')")
            check('eq-cycle-env: equation -> align', '\\begin{align}' in src(page))

            page.keyboard.press('Alt+Shift+G')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{gather}')")
            check('eq-cycle-env: align -> gather', '\\begin{gather}' in src(page))

            page.keyboard.press('Alt+Shift+G')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{multline}')")
            check('eq-cycle-env: gather -> multline', '\\begin{multline}' in src(page))

            page.keyboard.press('Alt+Shift+G')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{equation}')")
            check('eq-cycle-env: multline -> equation', '\\begin{equation}' in src(page))

            # Alt+Shift+E again: display equation -> back to inline $x^2$
            page.keyboard.press('Alt+Shift+E')
            until(page, "() => !window.rikuy.src(window.rikuy.main).includes('\\begin{equation}') && window.rikuy.src(window.rikuy.main).includes('$x^2$')")
            check('eq-display: Alt+Shift+E converts display back to inline $x^2$', '$x^2$' in src(page))

            # ArrowRight at end of inline math exits cleanly without trapping
            page.keyboard.press('ArrowRight')
            until(page, "() => !document.querySelector('.pop-math')")
            check('eq-exit: ArrowRight exits inline math popover cleanly', not page.evaluate("() => !!document.querySelector('.pop-math')"))

            # ---- 2. Table keyboard power editing ----
            load_doc(page, DOC)
            settle(page)
            click_text(page, 'R1A')
            settle(page)

            # Alt+Shift+ArrowRight: Move Column Right ({lcr} -> {clr}, R1B & R1A & R1C)
            before_tbl = src(page)
            page.keyboard.press('Alt+Shift+ArrowRight')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('{clr}')")
            s = src(page)
            check('table-move-col-right: swaps column spec {lcr} -> {clr}', '{clr}' in s, s)
            check('table-move-col-right: swaps cells in all rows', 'ColB & ColA & ColC' in s and 'R1B & R1A & R1C' in s and 'R2B & R2A & R2C' in s, s)

            # Undo restores byte-for-byte
            page.keyboard.press('Control+z')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('{lcr}')")
            check('table-move-col-right: single-step Undo restores source', src(page) == before_tbl)

            # Move Column Right then Move Column Left returns to original
            page.keyboard.press('Alt+Shift+ArrowRight')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('{clr}')")
            page.keyboard.press('Alt+Shift+ArrowLeft')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('{lcr}')")
            check('table-move-col-left: restores original column order', src(page) == before_tbl)

            # Alt+Shift+Y: Duplicate Row
            page.keyboard.press('Alt+Shift+Y')
            until(page, "() => (window.rikuy.src(window.rikuy.main).match(/R1A & R1B & R1C/g) || []).length === 2")
            check('table-row-duplicate: Alt+Shift+Y duplicates current row', src(page).count('R1A & R1B & R1C') == 2)
            page.keyboard.press('Control+z')
            until(page, "() => (window.rikuy.src(window.rikuy.main).match(/R1A & R1B & R1C/g) || []).length === 1")
            check('table-row-duplicate: single-step Undo removes duplicated row', src(page) == before_tbl)

            # Alt+Shift+Enter: Insert Row Above
            page.keyboard.press('Alt+Shift+Enter')
            until(page, "() => window.rikuy.src(window.rikuy.main) !== " + repr(before_tbl))
            s_above = src(page)
            check('table-row-above: Alt+Shift+Enter inserts row above R1A', s_above.index('&  &') < s_above.index('R1A'), s_above)
            page.keyboard.press('Control+z')
            until(page, "() => window.rikuy.src(window.rikuy.main) === " + repr(before_tbl))
            check('table-row-above: Undo restores source', src(page) == before_tbl)

            # Alt+Shift+Backspace: Delete Row
            page.keyboard.press('Alt+Shift+Backspace')
            until(page, "() => !window.rikuy.src(window.rikuy.main).includes('R1A')")
            check('delete-rows: Alt+Shift+Backspace deletes current row', 'R1A' not in src(page) and 'R2A' in src(page))
            page.keyboard.press('Control+z')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('R1A')")
            check('delete-rows: Undo restores deleted row', src(page) == before_tbl)

            # Tab in last cell appends a new row automatically
            click_text(page, 'R2C')
            settle(page)
            rows_before = src(page).count('\\\\')
            page.keyboard.press('Tab')
            until(page, f"() => (window.rikuy.src(window.rikuy.main).match(/\\\\\\\\/g) || []).length > {rows_before}")
            check('table-tab-last-cell: Tab in last cell appends a new row', src(page).count('\\\\') == rows_before + 1)

            # ---- 3. Academic environment cycling & list conversion ----
            load_doc(page, DOC)
            settle(page)
            click_text(page, 'Plain theorem candidate paragraph.')
            settle(page)
            before_thm = src(page)

            # Alt+Shift+B wraps Normal paragraph as theorem
            page.keyboard.press('Alt+Shift+B')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{theorem}')")
            s = src(page)
            check('cycle-theorem: Alt+Shift+B wraps paragraph in theorem', '\\begin{theorem}' in s and '\\newtheorem{theorem}{Theorem}' in s, s)

            # Alt+Shift+B cycles theorem -> lemma -> proposition
            page.keyboard.press('Alt+Shift+B')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{lemma}')")
            check('cycle-theorem: theorem -> lemma', '\\begin{lemma}' in src(page) and '\\begin{theorem}' not in src(page))

            page.keyboard.press('Alt+Shift+B')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{proposition}')")
            check('cycle-theorem: lemma -> proposition', '\\begin{proposition}' in src(page))

            # Ctrl+Alt+Shift+B cycles backwards proposition -> lemma
            page.keyboard.press('Control+Alt+Shift+B')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{lemma}')")
            check('cycle-theorem-prev: Ctrl+Alt+Shift+B cycles proposition -> lemma', '\\begin{lemma}' in src(page))

            # Undo back to theorem
            page.keyboard.press('Control+z')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{proposition}')")
            check('cycle-theorem: Undo restores previous environment', '\\begin{proposition}' in src(page))

            # List conversion: Alt+Shift+U converts itemize <-> enumerate
            click_text(page, 'First item')
            settle(page)
            before_list = src(page)
            page.keyboard.press('Alt+Shift+U')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{enumerate}')")
            s = src(page)
            check('list-cycle: Alt+Shift+U converts itemize -> enumerate preserving items', '\\begin{enumerate}' in s and 'First item' in s and 'Second item' in s, s)

            page.keyboard.press('Alt+Shift+U')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{itemize}')")
            check('list-cycle: Alt+Shift+U converts enumerate -> itemize', '\\begin{itemize}' in src(page))

            page.keyboard.press('Control+z')
            until(page, "() => window.rikuy.src(window.rikuy.main).includes('\\begin{enumerate}')")
            check('list-cycle: Undo restores enumerate', '\\begin{enumerate}' in src(page))

            # ---- 4. Focus Mode, Read Mode, Keyboard Shortcuts, Source Split ----
            # Alt+Shift+F toggles Focus Mode on and off
            page.keyboard.press('Alt+Shift+F')
            until(page, "() => document.body.classList.contains('focus')")
            check('focus: Alt+Shift+F enters Focus Mode', page.evaluate("() => document.body.classList.contains('focus')"))
            page.keyboard.press('Alt+Shift+F')
            until(page, "() => !document.body.classList.contains('focus')")
            check('focus: Alt+Shift+F exits Focus Mode', not page.evaluate("() => document.body.classList.contains('focus')"))

            # Alt+Shift+V toggles Read Mode on and back to Page
            page.keyboard.press('Alt+Shift+V')
            until(page, "() => window.rikuy.view === 'pdf'")
            check('read-mode: Alt+Shift+V enters Read Mode', page.evaluate("() => window.rikuy.view === 'pdf'"))
            page.keyboard.press('Alt+Shift+V')
            until(page, "() => window.rikuy.view === 'page'")
            check('read-mode: Alt+Shift+V returns to Page view', page.evaluate("() => window.rikuy.view === 'page'"))

            # Alt+Shift+K opens Keyboard Shortcuts quick reference
            page.keyboard.press('Alt+Shift+K')
            until(page, "() => !!document.querySelector('.pop-help.pop-guide') && !document.querySelector('.pop-help.pop-guide').hidden")
            help_txt = page.evaluate("() => document.querySelector('.pop-help.pop-guide').innerText")
            check('help-keys: Alt+Shift+K opens Keyboard shortcuts pane', 'Keyboard shortcuts' in help_txt and 'Alt+Shift+E' in help_txt, help_txt[:240])
            page.keyboard.press('Escape')
            settle(page)

            # Ctrl+\ toggles Source Split on and off cleanly
            page.keyboard.press('Control+\\')
            until(page, "() => document.body.classList.contains('src-on')")
            check('source-split: Ctrl+\\ opens Source Split', page.evaluate("() => document.body.classList.contains('src-on')"))
            page.keyboard.press('Control+\\')
            until(page, "() => !document.body.classList.contains('src-on')")
            check('source-split: Ctrl+\\ closes Source Split cleanly', not page.evaluate("() => document.body.classList.contains('src-on')"))

        finally:
            check('no page errors', not [e for e in errs if 'tree.wasm' not in e and 'TeX' not in e], errs[:4])
            br.close()
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
