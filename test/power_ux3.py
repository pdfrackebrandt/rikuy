"""Power-user UI/UX Wave 4: Outline live filter & keyboard tree, Find auto-seed / F3 / Alt+C/W/U,
and instant Problem/Diagnostics jump (F8 / Shift+F8)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, src, click_text, load_doc
from playwright.sync_api import sync_playwright


def key(page, k, wait=180):
    page.keyboard.press(k); settle(page, wait)


OUTLINE_DOC = (
    '\\documentclass{article}\n\\begin{document}\n\n'
    '\\section{Introduction}\nIntroductory paragraph text here.\n\n'
    '\\subsection{Motivation}\nMotivation details here.\n\n'
    '\\section{Main Results}\nCore theorem overview.\n\n'
    '\\subsection{Proof Strategy}\nOutline of the proof.\n\n'
    '\\section{Conclusion}\nFinal remarks here.\n\n'
    '\\end{document}\n'
)

FIND_DOC = (
    '\\documentclass{article}\n\\begin{document}\n\n'
    'Alpha alpha alphabet beta alpha Alpha.\n\n'
    'Second paragraph with beta and gamma.\n\n'
    '\\end{document}\n'
)

PROB_DOC = (
    '\\documentclass{article}\n\\begin{document}\n\n'
    '\\section{Setup}\nSee Section~\\ref{sec:missing} for background.\n\n'
    'As shown in \\cite{unknown2026}, the bound holds.\n\n'
    'Also check Equation~\\ref{eq:nope} below.\n\n'
    '\\end{document}\n'
)

CLEAN_DOC = (
    '\\documentclass{article}\n\\begin{document}\n\n'
    'Clean paragraph here. It has two sentences.\n\n'
    '\\end{document}\n'
)


def test_outline_power(page):
    load_doc(page, OUTLINE_DOC)
    click_text(page, 'Introductory', 2)

    key(page, 'Control+Shift+O', 300)
    fq = page.get_by_role('searchbox', name='Filter headings', exact=True)
    check('Ctrl+Shift+O opens Outline and focuses Filter headings',
          fq.count() == 1 and page.evaluate('document.activeElement && document.activeElement.id') == 'nv-fq')

    page.keyboard.type('proof', delay=20); settle(page, 200)
    vis = page.evaluate("[...document.querySelectorAll('#nv-view .nav-item')].map(b => b.textContent.trim())")
    check('live filter keeps matching subsection and its parent section via planOutline',
          len(vis) == 2 and any('Main Results' in v for v in vis) and any('Proof Strategy' in v for v in vis), vis)

    fq.fill('zzzznonexistent'); settle(page, 180)
    empty = page.evaluate("document.querySelector('#nv-view .nav-empty')?.textContent || ''")
    check('non-matching filter shows clean empty message', 'No headings match' in empty, empty)

    key(page, 'Escape', 200)
    all_vis = page.evaluate("[...document.querySelectorAll('#nv-view .nav-item')].length")
    check('first Esc clears filter, restores all 5 headings, keeps focus in filter box',
          all_vis == 5 and page.evaluate("document.activeElement?.id") == 'nv-fq', all_vis)
    key(page, 'Escape', 200)
    check('second Esc returns focus to editor (#pages)',
          page.evaluate("document.activeElement?.id") == 'pages',
          page.evaluate("document.activeElement?.id"))

    key(page, 'Control+Shift+O', 200)
    key(page, 'ArrowDown', 150)
    f1 = page.evaluate("document.activeElement?.textContent?.trim() || ''")
    check('ArrowDown from filter focuses first heading', 'Introduction' in f1, f1)

    key(page, 'ArrowLeft', 200)
    after_col = page.evaluate("[...document.querySelectorAll('#nv-view .nav-item')].map(b => b.textContent.trim())")
    check('ArrowLeft collapses section subtree',
          len(after_col) == 4 and not any('Motivation' in v for v in after_col), after_col)

    key(page, 'ArrowRight', 200)
    after_exp = page.evaluate("[...document.querySelectorAll('#nv-view .nav-item')].map(b => b.textContent.trim())")
    check('ArrowRight expands section subtree',
          len(after_exp) == 5 and any('Motivation' in v for v in after_exp), after_exp)

    key(page, 'ArrowDown', 150)
    mot = page.evaluate("document.activeElement?.textContent?.trim() || ''")
    check('ArrowDown moves to Motivation subsection', 'Motivation' in mot, mot)
    before_src = src(page)
    key(page, 'Alt+Shift+ArrowLeft', 300)
    promoted_src = src(page)
    check('Alt+Shift+ArrowLeft promotes \\subsection{Motivation} to \\section{Motivation}',
          '\\section{Motivation}' in promoted_src and '\\subsection{Motivation}' not in promoted_src, promoted_src[:220])
    key(page, 'Escape', 150)
    key(page, 'Control+z', 250)
    check('single-step Undo restores \\subsection{Motivation} byte-for-byte',
          src(page) == before_src, (src(page)[:160], before_src[:160]))

    page.get_by_role('button', name='Collapse all', exact=True).click(); settle(page, 200)
    col_all = page.evaluate("[...document.querySelectorAll('#nv-view .nav-item')].length")
    page.get_by_role('button', name='Expand all', exact=True).click(); settle(page, 200)
    exp_all = page.evaluate("[...document.querySelectorAll('#nv-view .nav-item')].length")
    check('Collapse all hides subsections (3 top sections) and Expand all restores all 5',
          col_all == 3 and exp_all == 5, (col_all, exp_all))

    key(page, 'Control+Shift+O', 200)
    page.keyboard.type('Conclusion', delay=20); settle(page, 180)
    key(page, 'Enter', 250)
    check('Enter in filtered Outline jumps to Conclusion and returns focus to editor',
          page.evaluate("document.activeElement?.id") == 'pages' and 'Conclusion' in page.evaluate("window.rikuy.src('main.tex').slice(Math.max(0, window.rikuy.caretNow().a - 20), window.rikuy.caretNow().a + 30)"),
          page.evaluate("[document.activeElement?.id, window.rikuy.caretNow()?.a]"))

    key(page, 'Control+Shift+O', 200)
    key(page, 'Control+Shift+O', 200)
    check('Ctrl+Shift+O while in Outline closes the side panel',
          not page.evaluate("document.body.classList.contains('nav-on')"))


def test_find_power(page):
    load_doc(page, FIND_DOC)
    click_text(page, 'alphabet', 3)

    key(page, 'Control+f', 300)
    seeded = page.evaluate("(() => { const q = document.querySelector('.nv-q'); return [q ? q.value : '', q ? q.selectionStart : -1, q ? q.selectionEnd : -1]; })()")
    check('Ctrl+F with no selection auto-seeds word under caret ("alphabet") and selects it',
          seeded == ['alphabet', 0, len('alphabet')], seeded)

    page.keyboard.type('alpha', delay=20); settle(page, 350)
    qval = page.evaluate("document.querySelector('.nv-q')?.value || ''")
    cnt_all = page.evaluate("document.querySelector('.nv-count')?.textContent || ''")
    check('typing immediately replaces seeded word and shows accurate count (5 results)',
          qval == 'alpha' and cnt_all == '5 results', (qval, cnt_all))

    tips = page.evaluate("[...document.querySelectorAll('.nv-opt')].map(b => [b.dataset.opt, b.title, b.getAttribute('aria-pressed')])")
    check('Find bar option buttons carry clear Alt+C/W/U tooltips',
          any(o == 'matchCase' and 'Alt+C' in t for o, t, _ in tips)
          and any(o == 'wholeWord' and 'Alt+W' in t for o, t, _ in tips)
          and any(o == 'wildcards' and 'Alt+U' in t for o, t, _ in tips), tips)

    key(page, 'Alt+c', 300)
    mc_state = page.evaluate("[document.querySelector('.nv-opt[data-opt=matchCase]')?.getAttribute('aria-pressed'), document.querySelector('.nv-count')?.textContent]")
    check('Alt+C toggles Match case on (3 lowercase matches)',
          mc_state == ['true', '3 results'], mc_state)

    key(page, 'Alt+w', 300)
    ww_state = page.evaluate("[document.querySelector('.nv-opt[data-opt=wholeWord]')?.getAttribute('aria-pressed'), document.querySelector('.nv-count')?.textContent]")
    check('Alt+W toggles Whole word on (2 whole lowercase matches, excluding "alphabet")',
          ww_state == ['true', '2 results'], ww_state)

    key(page, 'Alt+c', 250)
    key(page, 'Alt+w', 250)
    page.locator('.nv-q').fill('alp*t'); settle(page, 250)
    key(page, 'Alt+u', 300)
    wu_state = page.evaluate("[document.querySelector('.nv-opt[data-opt=wildcards]')?.getAttribute('aria-pressed'), document.querySelector('.nv-count')?.textContent]")
    check('Alt+U toggles Use wildcards on ("alp*t" matches "alphabet": 1 result)',
          wu_state == ['true', '1 result'], wu_state)
    key(page, 'Alt+u', 200)

    page.locator('.nv-q').fill('alpha'); settle(page, 350)
    key(page, 'F3', 200)
    s1 = page.evaluate("document.querySelector('.nv-count')?.textContent || ''")
    key(page, 'F3', 200)
    s2 = page.evaluate("document.querySelector('.nv-count')?.textContent || ''")
    key(page, 'Shift+F3', 200)
    s3 = page.evaluate("document.querySelector('.nv-count')?.textContent || ''")
    check('F3 / Shift+F3 step forward and backward in Find bar with current/total indicator',
          s1.startswith('Result ') and s2.startswith('Result ') and s1 != s2 and s3 == s1, (s1, s2, s3))

    page.evaluate("window.rikuy.toggleNav(false)"); settle(page, 200)
    page.evaluate("window.rikuy.root.focus()")
    key(page, 'F3', 250)
    c1 = page.evaluate("[window.rikuy.fs.cur, String(getSelection())]")
    key(page, 'F3', 250)
    c2 = page.evaluate("[window.rikuy.fs.cur, String(getSelection())]")
    key(page, 'Shift+F3', 250)
    c3 = page.evaluate("[window.rikuy.fs.cur, String(getSelection())]")
    check('F3 / Shift+F3 jump smoothly even after closing the Find bar',
          c1[0] >= 0 and c2[0] != c1[0] and c3[0] == c1[0] and c1[1].lower() == 'alpha', (c1, c2, c3))


def test_problems_f8(page):
    load_doc(page, PROB_DOC)
    settle(page, 500)
    nprobs = page.evaluate("window.rikuy.problems ? window.rikuy.problems.length : 0")
    check('document has >= 3 detected LaTeX problems', nprobs >= 3, nprobs)

    click_text(page, 'Setup', 2)
    key(page, 'F8', 250)
    t1 = page.evaluate("[window.rikuy.probIdx, document.getElementById('toast')?.textContent || '', document.getElementById('st-warn')?.title || '']")
    check('F8 jumps to Problem 1/N and shows concise message in toast & status bar',
          t1[0] == 0 and 'Problem 1/' in t1[1] and 'Problem 1/' in t1[2], t1)

    key(page, 'F8', 250)
    t2 = page.evaluate("[window.rikuy.probIdx, document.getElementById('toast')?.textContent || '']")
    check('second F8 advances to Problem 2/N',
          t2[0] == 1 and 'Problem 2/' in t2[1], t2)

    key(page, 'Shift+F8', 250)
    t3 = page.evaluate("[window.rikuy.probIdx, document.getElementById('toast')?.textContent || '']")
    check('Shift+F8 steps back to Problem 1/N',
          t3[0] == 0 and 'Problem 1/' in t3[1], t3)

    page.evaluate("window.rikuy.toggleNav(true, 'problems')"); settle(page, 250)
    key(page, 'F8', 250)
    on_idx = page.evaluate("document.querySelector('#nav-body .prob.on')?.dataset?.idx || ''")
    check('F8 highlights active .prob.on row in Problems pane', on_idx == '1', on_idx)
    page.evaluate("window.rikuy.toggleNav(false)")

    load_doc(page, CLEAN_DOC)
    settle(page, 400)
    click_text(page, 'Clean', 2)
    key(page, 'F8', 180)
    ext_on = page.evaluate("!!(window.rikuy.extSel && window.rikuy.extSel.mode)")
    key(page, 'Escape', 150)
    check('on a clean document (0 problems), F8 still activates Word Extend Selection', ext_on, ext_on)


def main():
    with sync_playwright() as pw:
        browser, page, errs = open_page(pw)
        try:
            test_outline_power(page)
            test_find_power(page)
            test_problems_f8(page)
            check('no page errors', not errs, errs)
        finally:
            browser.close()
    ok = sum(1 for r in results if r[0])
    bad = sum(1 for r in results if not r[0])
    print(f'\n{ok} passed, {bad} failed')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
