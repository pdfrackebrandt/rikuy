r"""Power-user UI/UX wave 6 (docs/handoff/POWER-USER.md): macros, footnotes and Copy as LaTeX.

1. Copy as LaTeX (Ctrl+Alt+Shift+C, Alt+Q, the right click menu): the selection's LaTeX, else the
   equation, the table, the footnote, the heading, the theorem or the paragraph at the caret; a
   toast says what was copied; the document is unchanged.
2. Insert Macro (Alt+Shift+M, Alt+Q): the preamble's \newcommand, \renewcommand, \providecommand,
   \def and \DeclareMathOperator with their arguments and definitions, filtered as typed; a
   curated set when the document defines none; Enter inserts \name or \name{} with the caret in
   the braces, one Undo step; Esc dismisses and gives the caret back.
3. Footnotes by keys: Ctrl+Alt+F by a footnote's mark edits that footnote, Ctrl+Alt+F inside a
   footnote returns to the body right after its mark, Esc still leaves, single-step Undo.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, until, open_page, check, results, src, click_text, select_text, load_doc
from playwright.sync_api import sync_playwright

DOC = (
    '\\documentclass{article}\n'
    '\\usepackage{amsmath,booktabs,amsthm}\n'
    '\\newcommand{\\E}{\\mathbb{E}}\n'
    '\\newcommand{\\norm}[1]{\\left\\|#1\\right\\|}\n'
    '\\renewcommand{\\vec}[1]{\\mathbf{#1}}\n'
    '\\providecommand{\\given}{\\mid}\n'
    '\\DeclareMathOperator{\\argmax}{arg\\,max}\n'
    '\\def\\R{\\mathbb{R}}\n'
    '\\newtheorem{theorem}{Theorem}\n'
    '\\begin{document}\n'
    '\\section{Theory}\n'
    'Alpha beta gamma\\footnote{A note.} delta.\n\n'
    'Inline $x^2$ and text here.\n\n'
    '\\begin{equation}\n  \\E[X] = \\norm{y}\n\\end{equation}\n\n'
    '\\begin{theorem}\nTheorem words here.\n\\end{theorem}\n\n'
    '\\begin{tabular}{lcr}\n'
    '\\toprule\n'
    'ColA & ColB & ColC \\\\\n'
    '\\midrule\n'
    'R1A & R1B & R1C \\\\\n'
    '\\bottomrule\n'
    '\\end{tabular}\n\n'
    'Last paragraph.\n'
    '\\end{document}\n'
)
NOMAC = DOC
for line in ('\\newcommand{\\E}{\\mathbb{E}}\n', '\\newcommand{\\norm}[1]{\\left\\|#1\\right\\|}\n', '\\renewcommand{\\vec}[1]{\\mathbf{#1}}\n',
             '\\providecommand{\\given}{\\mid}\n', '\\DeclareMathOperator{\\argmax}{arg\\,max}\n', '\\def\\R{\\mathbb{R}}\n'):
    NOMAC = NOMAC.replace(line, '')


def clip(page):
    return page.evaluate('() => navigator.clipboard.readText()')


def toast(page):
    return page.evaluate("() => document.querySelector('#toast').textContent")


def at(page, needle, off=0):
    page.evaluate("([n,o]) => { window.rikuy.restoreCaret({f:'main.tex', p: window.rikuy.src('main.tex').indexOf(n)+o}, true); document.getElementById('pages').focus(); }", [needle, off])
    settle(page)


def caret(page):
    return page.evaluate("() => { const c = window.rikuy.caretNow(); const n = getSelection().anchorNode; const el = n && (n.nodeType === 1 ? n : n.parentElement); return c ? { a: c.a, before: window.rikuy.src(c.f).slice(Math.max(0, c.a - 12), c.a), after: window.rikuy.src(c.f).slice(c.a, c.a + 12), fn: !!(el && el.closest('.fn')), focus: document.activeElement.id } : null; }")


def copy(page):
    page.evaluate("() => navigator.clipboard.writeText('')")
    page.keyboard.press('Control+Alt+Shift+C')
    settle(page, 300)
    return clip(page), toast(page)


def tell_me(page, words):
    page.keyboard.press('Alt+q')
    until(page, "() => !!document.querySelector('#rk-search') && document.activeElement && document.activeElement.closest('#rk-search, .srch, [role=dialog]') !== null || document.activeElement.tagName === 'INPUT'")
    settle(page, 200)
    page.keyboard.type(words)
    settle(page, 300)


def copy_as_latex(page):
    load_doc(page, DOC); settle(page)
    h0 = page.evaluate('window.rikuy.hist.length')
    select_text(page, 'beta'); settle(page)
    got, t = copy(page)
    check('copy-latex: the selection is copied as its LaTeX', got == 'beta' and 'Copied LaTeX (selection)' in t, (got, t))
    select_text(page, 'Alpha beta'); settle(page)
    got, t = copy(page)
    check('copy-latex: a longer selection, exactly its source', got == 'Alpha beta' and 'selection' in t, (got, t))
    click_text(page, 'delta', 2); settle(page)
    got, t = copy(page)
    check('copy-latex: a collapsed caret copies its paragraph, footnote and all', got == 'Alpha beta gamma\\footnote{A note.} delta.' and 'Copied LaTeX (paragraph)' in t, (got, t))
    click_text(page, 'Theory', 2); settle(page)
    got, t = copy(page)
    check('copy-latex: a heading as \\section{…}', got == '\\section{Theory}' and '(heading)' in t, (got, t))
    click_text(page, 'Theorem words', 3); settle(page)
    got, t = copy(page)
    check('copy-latex: a theorem with its \\begin and \\end', got == '\\begin{theorem}\nTheorem words here.\n\\end{theorem}' and '(theorem)' in t, (got, t))
    click_text(page, 'R1B', 1); settle(page)
    got, t = copy(page)
    check('copy-latex: a table cell copies the whole tabular', got == '\\begin{tabular}{lcr}\n\\toprule\nColA & ColB & ColC \\\\\n\\midrule\nR1A & R1B & R1C \\\\\n\\bottomrule\n\\end{tabular}' and 'Copied LaTeX (table)' in t, (got, t))
    at(page, 'norm{y}')
    got, t = copy(page)
    check('copy-latex: the display equation the caret is in', got == '\\begin{equation}\n  \\E[X] = \\norm{y}\n\\end{equation}' and 'Copied LaTeX (equation)' in t, (got, t))
    click_text(page, 'and text', 0); settle(page)
    page.keyboard.press('ArrowLeft'); settle(page)
    got, t = copy(page)
    check('copy-latex: the inline equation the caret stands beside', got == '$x^2$' and '(equation)' in t, (got, t))
    check('copy-latex: copying changes nothing in the document and adds no Undo step', src(page) == DOC and page.evaluate('window.rikuy.hist.length') == h0)
    # the right click menu (Shift+F10 at the caret)
    click_text(page, 'delta', 2); settle(page)
    page.keyboard.press('Shift+F10'); settle(page, 300)
    names = page.evaluate("() => [...document.querySelectorAll('.pop-ctx [role=menuitem]')].map(b => b.textContent.trim())")
    check('copy-latex: the right click menu on a paragraph lists Copy as LaTeX', any(n.startswith('Copy as LaTeX') for n in names), names)
    page.evaluate("() => navigator.clipboard.writeText('')")
    page.locator('.pop-ctx [role=menuitem]', has_text='Copy as LaTeX').first.click(); settle(page, 300)
    check('copy-latex: picked from the right click menu, it copies the paragraph', clip(page) == 'Alpha beta gamma\\footnote{A note.} delta.', clip(page))
    click_text(page, 'R1B', 1); settle(page)
    page.keyboard.press('Shift+F10'); settle(page, 300)
    names = page.evaluate("() => [...document.querySelectorAll('.pop-ctx [role=menuitem]')].map(b => b.textContent.trim())")
    check('copy-latex: the right click menu in a table lists it', any(n.startswith('Copy as LaTeX') for n in names), names)
    page.keyboard.press('Escape'); settle(page)
    select_text(page, 'gamma'); settle(page)
    page.keyboard.press('Shift+F10'); settle(page, 300)
    names = page.evaluate("() => [...document.querySelectorAll('.pop-ctx [role=menuitem]')].map(b => b.textContent.trim())")
    check('copy-latex: the right click menu on a selection lists it', any(n.startswith('Copy as LaTeX') for n in names), names)
    page.keyboard.press('Escape'); settle(page)
    # Alt+Q Tell Me
    click_text(page, 'delta', 2); settle(page)
    page.evaluate("() => navigator.clipboard.writeText('')")
    tell_me(page, 'copy as latex')
    opts = page.evaluate("() => [...document.querySelectorAll('[role=option]')].map(b => b.textContent.trim()).slice(0, 6)")
    page.keyboard.press('Enter'); settle(page, 400)
    check('copy-latex: Alt+Q finds Copy as LaTeX and runs it', any('Copy as LaTeX' in o for o in opts) and clip(page) == 'Alpha beta gamma\\footnote{A note.} delta.', (opts, clip(page)))


def items(page):
    return page.evaluate("() => [...document.querySelectorAll('#mi-list .pitem')].map(b => b.textContent)")


def insert_macro(page):
    load_doc(page, DOC); settle(page)
    click_text(page, 'Last paragraph', 4); settle(page)
    h0 = page.evaluate('window.rikuy.hist.length')
    page.keyboard.press('Alt+Shift+M'); settle(page, 300)
    it = items(page)
    check('macro: Alt+Shift+M opens the list at the caret, focused', page.evaluate("() => !!document.querySelector('#pop-mi-q') && document.activeElement.id === 'pop-mi-q'"), it)
    names = [x for x in it]
    check("macro: the preamble's macros are listed",
          all(any(x.startswith('\\' + n) for x in names) for n in ('E', 'norm', 'vec', 'given', 'argmax', 'R')), names)
    check('macro: each shows its arguments and its definition', any(x.startswith('\\norm{#1}') and '1 argument' in x and '\\left\\|#1\\right\\|' in x for x in names)
          and any(x.startswith('\\argmax') and 'operatorname' in x for x in names), names)
    page.keyboard.type('nor'); settle(page, 200)
    check('macro: typing filters the list', items(page) and items(page)[0].startswith('\\norm'), items(page))
    page.keyboard.press('Enter'); settle(page, 300)
    c = caret(page)
    check('macro: Enter inserts \\norm{} with the caret between the braces', 'Last\\norm{} paragraph.' in src(page) and c['before'].endswith('\\norm{') and c['after'].startswith('}') and c['focus'] == 'pages', (src(page)[-50:], c))
    page.keyboard.type('z'); settle(page, 300)
    check('macro: typing goes into the braces', 'Last\\norm{z} paragraph.' in src(page), src(page)[-50:])
    check('macro: the insertion is one Undo step', page.evaluate('window.rikuy.hist.length') == h0 + 2)
    page.keyboard.press('Control+z'); settle(page, 300)
    page.keyboard.press('Control+z'); settle(page, 300)
    check('macro: one Undo takes the macro out again', src(page) == DOC, src(page)[-50:])
    # a macro with no arguments: \\E alone
    click_text(page, 'Last paragraph', 4); settle(page)
    page.keyboard.press('Alt+Shift+M'); settle(page, 300)
    page.keyboard.type('argmax'); settle(page, 200)
    page.keyboard.press('ArrowDown'); page.keyboard.press('ArrowUp'); settle(page, 100)
    page.keyboard.press('Enter'); settle(page, 300)
    c = caret(page)
    check('macro: one without arguments goes in as \\argmax, the caret after it', 'Last\\argmax paragraph.' in src(page) and c['before'].endswith('\\argmax'), (src(page)[-50:], c))
    page.keyboard.press('Control+z'); settle(page, 300)
    check('macro: Undo restores the source byte for byte', src(page) == DOC)
    # Esc dismisses and gives the caret back
    click_text(page, 'Last paragraph', 4); settle(page)
    page.keyboard.press('Alt+Shift+M'); settle(page, 300)
    page.keyboard.type('zz'); settle(page, 200)
    check('macro: no match says so', page.evaluate("() => !!document.querySelector('#mi-list .empty')"))
    page.keyboard.press('Escape'); settle(page, 300)
    c = caret(page)
    check('macro: Esc dismisses and gives the caret back where it was', not page.evaluate("() => !!document.querySelector('#pop-mi-q')") and c['focus'] == 'pages' and c['before'].endswith('Last') and c['after'].startswith(' par'), c)
    page.keyboard.type('Q'); settle(page, 300)
    check('macro: the next key types at the caret', 'LastQ paragraph.' in src(page), src(page)[-50:])
    # Alt+Q
    load_doc(page, DOC); settle(page)
    click_text(page, 'Last paragraph', 4); settle(page)
    tell_me(page, 'insert macro')
    page.keyboard.press('Enter'); settle(page, 400)
    check('macro: Alt+Q finds Insert Macro and opens the list', page.evaluate("() => !!document.querySelector('#pop-mi-q')"))
    page.keyboard.press('Escape'); settle(page, 300)
    # none defined: the curated set
    load_doc(page, NOMAC); settle(page)
    click_text(page, 'Last paragraph', 4); settle(page)
    page.keyboard.press('Alt+Shift+M'); settle(page, 300)
    it = items(page)
    check('macro: with none defined, common academic and economics operators and symbols', all(any(x.startswith('\\' + n) for x in it) for n in ('E', 'Var', 'argmax', 'argmin', 'R', 'norm')), it)
    page.keyboard.type('var'); settle(page, 200)
    page.keyboard.press('Enter'); settle(page, 300)
    check('macro: a curated one with an argument inserts \\Var{}', 'Last\\Var{} paragraph.' in src(page), src(page)[-50:])


def footnotes(page):
    load_doc(page, DOC); settle(page)
    click_text(page, 'delta', 0); settle(page)
    page.keyboard.press('ArrowLeft'); settle(page)
    c = caret(page)
    check('footnote: the caret can stand right after the mark', c['before'].endswith('note.}'), c)
    page.keyboard.press('Control+Alt+f'); settle(page, 300)
    c = caret(page)
    check('footnote: Ctrl+Alt+F right after the mark opens that footnote, no new one', c['fn'] and src(page) == DOC and c['before'].endswith('A note.'), (c, src(page)[250:300]))
    page.keyboard.type(' More'); settle(page, 300)
    check('footnote: typing edits it', '\\footnote{A note. More}' in src(page), src(page)[250:300])
    page.keyboard.press('Control+Alt+f'); settle(page, 300)
    c = caret(page)
    check('footnote: Ctrl+Alt+F inside it returns to the body right after the mark', not c['fn'] and c['before'].endswith('More}') and c['after'].startswith(' delta'), c)
    page.keyboard.type(' Q'); settle(page, 300)
    check('footnote: the next words go after the mark', '\\footnote{A note. More} Q delta.' in src(page), src(page)[250:310])
    # right before the mark
    load_doc(page, DOC); settle(page)
    click_text(page, 'delta', 0); settle(page)
    page.keyboard.press('ArrowLeft'); settle(page)
    page.keyboard.press('ArrowLeft'); settle(page)
    c = caret(page)
    check('footnote: the caret can stand right before the mark', c['after'].startswith('\\footnote'), c)
    page.keyboard.press('Control+Alt+f'); settle(page, 300)
    c = caret(page)
    check('footnote: Ctrl+Alt+F right before the mark opens that footnote too', c['fn'] and src(page) == DOC, (c, src(page)[250:300]))
    page.keyboard.press('Escape'); settle(page, 300)
    c = caret(page)
    check('footnote: Esc still leaves it, back after the mark', not c['fn'] and c['before'].endswith('note.}'), c)
    # elsewhere Ctrl+Alt+F still inserts a new footnote, one Undo step
    load_doc(page, DOC); settle(page)
    click_text(page, 'Last paragraph', 4); settle(page)
    h0 = page.evaluate('window.rikuy.hist.length')
    page.keyboard.press('Control+Alt+f'); settle(page, 300)
    page.keyboard.type('New'); settle(page, 300)
    c = caret(page)
    check('footnote: elsewhere Ctrl+Alt+F inserts a new footnote and typing goes in it', 'Last\\footnote{New} paragraph.' in src(page) and c['fn'], (src(page)[-50:], c))
    page.keyboard.press('Escape'); settle(page, 300)
    c = caret(page)
    check('footnote: Esc returns right after the new mark', not c['fn'] and c['before'].endswith('{New}') and c['after'].startswith(' par'), c)
    page.keyboard.press('Control+z'); settle(page, 300)
    page.keyboard.press('Control+z'); settle(page, 300)
    check('footnote: Undo takes the typed words, then the footnote, out', src(page) == DOC, (src(page)[-50:], h0))
    # Next / Previous Footnote still reach the marks by keys
    load_doc(page, DOC); settle(page)
    click_text(page, 'Last paragraph', 4); settle(page)
    page.keyboard.press('Alt+Shift+<'); settle(page, 300)
    c = caret(page)
    check('footnote: Alt+Shift+< goes to the footnote before', c['before'].endswith('note.}'), c)


def main():
    with sync_playwright() as p:
        br, page, errs = open_page(p)
        try:
            page.context.grant_permissions(['clipboard-read', 'clipboard-write'])
            copy_as_latex(page)
            insert_macro(page)
            footnotes(page)
        finally:
            check('no page errors', not [e for e in errs if 'tree.wasm' not in e and 'TeX' not in e], errs[:4])
            br.close()
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
