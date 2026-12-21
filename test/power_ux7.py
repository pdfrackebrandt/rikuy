"""Power-user wave 7 (docs/handoff/POWER-USER.md): the Quick Access Toolbar's customize arrow and
popover, academic document stats in Word Count (Ctrl+Shift+G), and keyboard-first dialogs."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, until, ready, open_page, check, results, src, select_text, click_text, load_doc
from playwright.sync_api import sync_playwright

DOC = (
    '\\documentclass{article}\n'
    '\\usepackage{amsmath,booktabs}\n'
    '\\begin{document}\n'
    '\\section{Theory}\n'
    'Alpha inline $x^2$ and $y$ beta \\citep{smith2020}. See \\eqref{eq:one} and Figure \\ref{fig:a}.\n\n'
    '\\begin{equation}\\label{eq:one} E = mc^2 \\end{equation}\n\n'
    'Second paragraph with \\citet[p.~3]{jones}.\n\n'
    '\\begin{figure}\\caption{A figure}\\label{fig:a}\\end{figure}\n'
    '\\begin{table}\\caption{A table}\\begin{tabular}{lc} a & b \\\\ \\end{tabular}\\end{table}\n'
    '% a comment with $z$ and \\cite{nope}\n'
    '\\end{document}\n'
)

ROWS = "Object.fromEntries([...document.querySelectorAll('.rv-count .rv-stats:not(.rv-stats-doc) tr')].map(r => [r.cells[0].textContent, r.cells[1].textContent]))"
ACTIVE = "() => { const a = document.activeElement; return a ? (a.id || a.getAttribute('aria-label') || a.className || a.tagName) + (a.isContentEditable ? ' editable' : '') : null; }"


def main():
    with sync_playwright() as p:
        br, page, errs = open_page(p)
        try:
            load_doc(page, DOC)
            settle(page)

            # ---- 1. Quick Access Toolbar ----
            hidden = page.evaluate("() => { const b = document.getElementById('qat-more'); return b ? getComputedStyle(b).display : 'missing'; }")
            check('QAT: the customize arrow is there but not drawn while the toolbar is untouched and uncustomized', hidden == 'none', hidden)
            page.hover('#bar .qat')
            settle(page, 100)
            shown = page.evaluate("() => { const b = document.getElementById('qat-more'), r = document.getElementById('b-redo'); return b && getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().left >= r.getBoundingClientRect().right - 1; }")
            check('QAT: hovering the toolbar shows the arrow at its right end', shown)
            page.click('#qat-more')
            until(page, "() => !!document.querySelector('.pop-qatx')")
            settle(page, 150)
            focus = page.evaluate(ACTIVE)
            check('QAT: the arrow opens Customize Quick Access Toolbar with the search focused', 'Find a command to pin' in str(focus), focus)
            page.keyboard.type('italic', delay=20)
            settle(page, 150)
            page.keyboard.press('Enter')
            settle(page, 150)
            page.fill('.pop-qatx .qatx-q', 'subscript')
            settle(page, 150)
            page.keyboard.press('Enter')
            settle(page, 150)
            lst = page.evaluate("() => window.rikuy.qatList()")
            own = page.evaluate("() => [...document.querySelectorAll('#bar .qat-own')].map(b => b.dataset.cmd)")
            check('QAT: Enter in the search pins the first command found', lst == ['italic', 'subscript'] and own == ['italic', 'subscript'], (lst, own))
            page.fill('.pop-qatx .qatx-q', '')
            settle(page, 150)
            checked = page.evaluate("() => [...document.querySelectorAll('.pop-qatx .qatx-cmd[aria-checked=true]')].map(b => b.dataset.cmd)")
            page.evaluate("() => document.querySelector('.pop-qatx .qatx-cmd[data-cmd=\"italic\"]').click()")
            settle(page, 150)
            lst2 = page.evaluate("() => window.rikuy.qatList()")
            check('QAT: pinned commands are ticked, and a click on a ticked one unpins it', 'italic' in checked and 'subscript' in checked and lst2 == ['subscript'], (checked, lst2))
            page.evaluate("() => document.querySelector('.pop-qatx .qatx-cmd[data-cmd=\"italic\"]').click()")
            settle(page, 150)
            page.evaluate("() => document.querySelector('.pop-qatx [aria-label=\"Move Subscript up\"]').click()")
            settle(page, 150)
            rows = page.evaluate("() => [...document.querySelectorAll('.pop-qatx .qatx-row')].map(r => r.textContent)")
            lst3 = page.evaluate("() => window.rikuy.qatList()")
            check('QAT: Move up reorders the pinned commands, Alt numbers with them', lst3 == ['subscript', 'italic'] and rows[0].startswith('Alt+1Subscript'), (lst3, rows))
            page.evaluate("() => document.querySelector('.pop-qatx [aria-label^=\"Remove Italic\"]').click()")
            settle(page, 150)
            lst4 = page.evaluate("() => window.rikuy.qatList()")
            check('QAT: Remove takes a pinned command off', lst4 == ['subscript'], lst4)
            tips = page.evaluate("() => [...document.querySelectorAll('#bar .qat-own')].map(b => b.title)")
            check('QAT: a pinned button\'s tooltip gives its Alt number', tips and 'Alt+1' in tips[0], tips)
            page.keyboard.press('Escape')
            settle(page, 200)
            closed = page.evaluate("() => !document.querySelector('.pop-qatx')")
            act = page.evaluate("() => document.activeElement === window.rikuy.root || window.rikuy.root.contains(document.activeElement)")
            check('QAT: Esc closes the popover and the caret gets the keys back', closed and act, (closed, page.evaluate(ACTIVE)))
            page.reload()
            ready(page)
            settle(page, 500)
            kept = page.evaluate("() => window.rikuy.qatList()")
            custom = page.evaluate("() => document.querySelector('#bar .qat').classList.contains('qat-custom') && getComputedStyle(document.getElementById('qat-more')).display !== 'none'")
            check('QAT: pinned commands are kept across a reload, and the arrow stays while customized', kept == ['subscript'] and custom, (kept, custom))
            page.hover('#bar .qat')
            page.click('#qat-more')
            until(page, "() => !!document.querySelector('.pop-qatx')")
            settle(page, 150)
            label = page.evaluate("() => document.querySelector('.pop-qatx .qatx-reset').textContent")
            page.click('.pop-qatx .qatx-reset')
            settle(page, 150)
            lst5 = page.evaluate("() => window.rikuy.qatList()")
            stored = page.evaluate("() => JSON.parse(localStorage.getItem('galley.prefs.v1') || '{}').qat || []")
            check('QAT: Reset to Defaults takes every pinned command off, in storage too', label == 'Reset to Defaults' and lst5 == [] and stored == [], (label, lst5, stored))
            page.keyboard.press('Escape')
            settle(page, 150)
            page.mouse.move(700, 600)
            settle(page, 100)
            back = page.evaluate("() => getComputedStyle(document.getElementById('qat-more')).display")
            check('QAT: reset, the toolbar is as it was (arrow not drawn)', back == 'none', back)
            found = page.evaluate("() => window.rikuy.api ? null : null")

            # storage refused (private mode): pinning still works for this session
            page.evaluate("() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('denied', 'SecurityError'); }; }")
            page.evaluate("() => window.rikuy.qatAdd('bold')")
            settle(page, 100)
            ok = page.evaluate("() => window.rikuy.qatList()")
            check('QAT: with storage refused, pinning still works', ok == ['bold'], ok)
            page.evaluate("() => { Storage.prototype.setItem = window.__set; window.rikuy.prefs.qat = []; window.rikuy.savePrefs(); window.rikuy.qatDraw(); }")

            # ---- 2. Word Count: academic stats ----
            load_doc(page, DOC)
            settle(page)
            click_text(page, 'Second paragraph', 0)
            page.keyboard.press('Control+Shift+G')
            until(page, "() => !!document.querySelector('.rv-count')")
            settle(page, 200)
            rows = page.evaluate(ROWS)
            check('Stats: Ctrl+Shift+G keeps Word\'s rows', rows.get('Words') is not None and rows.get('Pages') == '1', rows)
            check('Stats: equations inline 2, display 1', rows.get('Equations (inline)') == '2' and rows.get('Equations (display)') == '1', rows)
            check('Stats: citations 2 (a commented one not counted), cross-references 2', rows.get('Citations') == '2' and rows.get('Cross-references') == '2', rows)
            check('Stats: figures 1, tables 1, reading time given', rows.get('Figures') == '1' and rows.get('Tables') == '1' and str(rows.get('Reading time', '')).endswith('min'), rows)
            check('Stats: Copy Stats button', page.evaluate("() => !!document.querySelector('.rv-count .rv-copy')"))
            page.keyboard.press('Escape')
            settle(page, 200)
            closed = page.evaluate("() => !document.querySelector('.rv-count')")
            act = page.evaluate("() => document.activeElement === window.rikuy.root")
            check('Stats: Esc closes Word Count and returns focus to the document', closed and act, (closed, page.evaluate(ACTIVE)))
            select_text(page, 'Alpha inline')
            settle(page, 100)
            page.keyboard.press('Control+Shift+G')
            until(page, "() => !!document.querySelector('.rv-count')")
            settle(page, 200)
            cap = page.evaluate("() => document.querySelector('.rv-count .rv-stats caption').textContent")
            dcap = page.evaluate("() => { const t = document.querySelector('.rv-count .rv-stats-doc'); return t && t.querySelector('caption') ? t.querySelector('caption').textContent : null; }")
            drows = page.evaluate("Object.fromEntries([...document.querySelectorAll('.rv-count .rv-stats-doc tr')].map(r => [r.cells[0].textContent, r.cells[1].textContent]))")
            check('Stats: with a selection, its own stats and the document\'s under them', cap == 'Statistics of the selection' and dcap == 'Statistics of the document' and drows.get('Citations') == '2', (cap, dcap, drows))
            page.keyboard.press('Escape')
            settle(page, 200)
            keptsel = page.evaluate("() => String(getSelection())")
            check('Stats: Esc keeps the selection and the document has the keys', 'Alpha inline' in keptsel and page.evaluate("() => document.activeElement === window.rikuy.root"), (keptsel, page.evaluate(ACTIVE)))

            # ---- 3. Dialog keys ----
            click_text(page, 'Second paragraph', 0)
            page.evaluate("() => window.rikuy.runCommand('font-dialog')") if page.evaluate("() => !!window.rikuy") else None
            settle(page, 200)
            if not page.evaluate("() => !!document.querySelector('[role=dialog]')"):
                page.keyboard.press('Control+d')
                settle(page, 250)
            has = page.evaluate("() => !!document.querySelector('[role=dialog]')")
            inside = True
            seq = []
            if has:
                for i in range(25):
                    page.keyboard.press('Tab')
                    seq.append(page.evaluate("() => { const d = document.querySelector('[role=dialog]'); return !!d && d.contains(document.activeElement); }"))
                for i in range(5):
                    page.keyboard.press('Shift+Tab')
                    seq.append(page.evaluate("() => { const d = document.querySelector('[role=dialog]'); return !!d && d.contains(document.activeElement); }"))
                inside = all(seq)
                infocus = page.evaluate("() => { const d = document.querySelector('[role=dialog]'); return d.contains(document.activeElement); }")
            check('Dialogs: a dialog opens with the focus inside it', has and infocus, (has, page.evaluate(ACTIVE)))
            check('Dialogs: Tab and Shift+Tab stay inside the open dialog', has and inside, seq)
            page.keyboard.press('Escape')
            settle(page, 250)
            closed = page.evaluate("() => !document.querySelector('[role=dialog]')")
            act = page.evaluate("() => document.activeElement === window.rikuy.root")
            check('Dialogs: Esc closes it and the document caret has the keys', closed and act, (closed, page.evaluate(ACTIVE)))
            before = src(page)
            page.keyboard.type('Z')
            settle(page, 200)
            check('Dialogs: typing after Esc goes into the document', 'Z' in src(page) and src(page) != before, src(page)[60:140])
            page.keyboard.press('Control+z')
            settle(page, 200)

            check('no page errors', not errs, errs[:3])
        finally:
            br.close()
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)


main()
