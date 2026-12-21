"""Power-user UI/UX wave 5 (docs/handoff/POWER-USER.md): keyboard-first navigation.

shortcuts: Ctrl+Alt+/ opens the Keyboard Shortcuts Cheat Sheet, built from the command registry
(every bound key there, grouped, the Search box's prefix modes), the filter focused; typing
filters by command or key; Esc closes it and puts the caret back on the page. Also from Alt+Q.
jumps: the caret's place before a jump (Alt+Q # heading, : page, :L line, @ Shift+Enter to a
.bib entry, Ctrl+G, the Navigation pane's headings, F12 on a cross reference) is kept; Ctrl+Alt+Left
goes back to it, Ctrl+Alt+Right forward again, with no Undo step. Also from Alt+Q.
files: Ctrl+Alt+Shift+P opens Quick Switch File: the project's files, the ones opened last first,
with a badge of their kind; letters filter, arrows move, Enter opens, Esc puts the caret back.
Also from Alt+Q, and on a document of one file.
keys: none of the new chords is one another command had.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, src, click_text, load_doc
from playwright.sync_api import sync_playwright

M = ("\\documentclass{article}\n\\begin{document}\n\n\\section{Intro}\\label{sec:intro}\n\nAlpha beta gamma, see Section \\ref{sec:end}.\n\n"
     + "\n\n".join("Paragraph %d with some words in it." % i for i in range(50))
     + "\n\n\\section{End}\\label{sec:end}\n\nOmega text cited \\cite{knuth}.\n\n\\end{document}\n")
BIB = "@book{knuth, title={The TeXbook}, author={Knuth}, year={1984}}\n"
PROJECT = {'main.tex': M, 'refs.bib': BIB, 'chapters/extra.tex': '\\section{Extra}\nExtra file text.\n', 'mystyle.sty': '% style\n'}


def key(page, k, wait=200):
    page.keyboard.press(k); settle(page, wait)


def typed(page, text, wait=250):
    page.keyboard.type(text); settle(page, wait)


def active(page):
    return page.evaluate("(() => { const a = document.activeElement; return a ? (a.id || a.tagName.toLowerCase()) : null; })()")


def caret(page):
    return page.evaluate("(() => { const c = window.rikuy.caretNow(); return c ? [c.f, c.a] : null; })()")


def hist(page):
    return page.evaluate("(() => { const h = window.rikuy.jumpHistory; return h ? [h.back.length, h.fwd.length] : null; })()")


def undo_len(page):
    return page.evaluate("window.rikuy.hist.length")


def search(page, text, enter='Enter'):
    key(page, 'Alt+q')
    typed(page, text)
    key(page, enter, 400)


def put(page, needle, off=0):
    """The caret off characters into needle in the main file, on the page."""
    page.evaluate("""([needle, off]) => { const g = window.rikuy; const i = g.src('main.tex').indexOf(needle) + off;
        g.root.focus({ preventScroll: true }); g.restoreCaret({ f: 'main.tex', p: i, bias: 1 }, true); }""", [needle, off])
    settle(page, 150)


def fresh(page, files=PROJECT):
    load_doc(page, files)
    page.evaluate("(() => { const g = window.rikuy; if (g.jumpHistory) { g.jumpHistory.back.length = 0; g.jumpHistory.fwd.length = 0; } g.fileMru = []; if (document.body.classList.contains('src-on')) g.toggleSource(false); if (g.navOpen && g.navOpen('outline')) g.toggleNav(false); })()")
    settle(page, 300)


def shortcuts(page):
    fresh(page)
    put(page, 'gamma', 3); settle(page, 150)
    c0 = caret(page)
    key(page, 'Control+Alt+/', 400)
    st = page.evaluate("""(() => { const p = document.querySelector('.pop-ks'); if (!p) return null;
      return { heads: [...p.querySelectorAll('.ks-h')].map((h) => h.textContent), n: p.querySelectorAll('dl.ks-list dt').length,
               ids: [...p.querySelectorAll('dt[data-id]')].map((d) => d.dataset.id), active: document.activeElement.id,
               bold: [...p.querySelectorAll('dt[data-id=bold]')].map((d) => d.nextElementSibling.textContent)[0] || '',
               modes: [...p.querySelectorAll('.ks-modes kbd')].map((k) => k.textContent) }; })()""")
    check('shortcuts: Ctrl+Alt+/ opens the cheat sheet with the filter focused', bool(st) and st['active'] == 'ks-q', st and st['active'])
    if not st:
        return
    for g in ['Navigation', 'Editing', 'Math & Equations', 'Citations & References', 'View & Panes', 'File & Project']:
        check('shortcuts: the group ' + g + ' is listed', g in st['heads'], st['heads'])
    check('shortcuts: the Search box prefix modes #, @, :L, : and > are listed',
          all(m in st['modes'] for m in ['#', '@', ':L', ':', '>']), st['modes'])
    reg = page.evaluate("""(() => { const g = window.rikuy; const out = []; for (const c of g.cmds.commands()) { if (c.searchable === false && !c.keys && !c.keysElsewhere) continue;
        const k = [...(c.keys || []), ...(c.keysElsewhere || [])]; if (k.length) out.push(c.id); } return out; })()""")
    missing = [i for i in reg if i not in st['ids']]
    check('shortcuts: every command with keys in the registry is listed (no drift)', not missing and len(st['ids']) > 100, missing[:8])
    check('shortcuts: Bold shows Ctrl+B', 'Ctrl+B' in st['bold'], st['bold'])
    typed(page, 'quick switch')
    names = page.evaluate("[...document.querySelectorAll('.pop-ks dt.ks-n')].map((d) => d.textContent)")
    check('shortcuts: the filter narrows by command name', 'Quick Switch File' in names and 'Bold' not in names, names)
    page.fill('#ks-q', ''); typed(page, 'Shift+F5')
    names = page.evaluate("[...document.querySelectorAll('.pop-ks dt.ks-n')].map((d) => d.textContent)")
    check('shortcuts: the filter narrows by key', 'Go Back' in names and 'Bold' not in names, names)
    page.fill('#ks-q', ''); typed(page, 'zzzzqqq')
    check('shortcuts: nothing matching says so', page.evaluate("!!document.querySelector('.pop-ks .ks-none')"))
    key(page, 'Escape', 300)
    check('shortcuts: Esc closes it and puts the caret back on the page',
          not page.evaluate("!!document.querySelector('.pop-ks')") and active(page) == 'pages' and caret(page) == c0, [active(page), caret(page), c0])
    typed(page, 'X')
    check('shortcuts: typing after Esc goes in at the caret', 'gamXma' in src(page), src(page)[40:120])
    key(page, 'Control+z', 300)
    # Help's own Keyboard shortcuts (Alt+Shift+K, PR #199) is untouched; the cheat sheet links to it
    key(page, 'Alt+Shift+K', 400)
    check("shortcuts: Alt+Shift+K still opens Help's Keyboard shortcuts list, not the cheat sheet",
          page.evaluate("!!document.querySelector('.pop-help.pop-guide') && !document.querySelector('.pop-ks')"), page.evaluate("[...document.querySelectorAll('.pop')].map((p) => p.className)"))
    key(page, 'Escape', 300)
    key(page, 'Control+Alt+/', 400)
    listed = page.evaluate("(() => { const d = document.querySelector('.pop-ks dt[data-id=help-keys]'); return d ? d.nextElementSibling.textContent : null; })()")
    check("shortcuts: the cheat sheet lists Help's Keyboard shortcuts with Alt+Shift+K", listed is not None and 'Alt+Shift+K' in listed, listed)
    page.click('#ks-help-keys'); settle(page, 400)
    check('shortcuts: its "Keyboard shortcuts by tab" button opens Help\'s list',
          page.evaluate("!!document.querySelector('.pop-help.pop-guide') && !document.querySelector('.pop-ks')"), page.evaluate("[...document.querySelectorAll('.pop')].map((p) => p.className)"))
    key(page, 'Escape', 300)
    # from Alt+Q
    search(page, 'cheat sheet')
    check('shortcuts: Alt+Q "cheat sheet" opens it', page.evaluate("!!document.querySelector('.pop-ks')"))
    key(page, 'Escape', 300)
    # a Mac writes Cmd and Option
    page.evaluate("window.rikuy.cmds.run('shortcuts-sheet')"); settle(page, 300)
    check('shortcuts: the command opens it', page.evaluate("!!document.querySelector('.pop-ks')"))
    key(page, 'Escape', 300)


def jumps(page):
    fresh(page)
    put(page, 'gamma', 3); settle(page, 150)
    c0 = caret(page)
    u0 = undo_len(page)
    search(page, '#End')
    c1 = caret(page)
    check('jumps: Alt+Q # jumps to the heading and keeps the place before it', c1 != c0 and hist(page) == [1, 0], [c0, c1, hist(page)])
    key(page, 'Control+Alt+ArrowLeft', 300)
    check('jumps: Ctrl+Alt+Left goes back to the place before the jump', caret(page) == c0 and hist(page) == [0, 1], [caret(page), c0, hist(page)])
    check('jumps: going back adds no Undo step', undo_len(page) == u0, [undo_len(page), u0])
    key(page, 'Control+Alt+ArrowRight', 300)
    check('jumps: Ctrl+Alt+Right goes forward again', caret(page) == c1 and hist(page) == [1, 0], [caret(page), c1, hist(page)])
    key(page, 'Control+Alt+ArrowLeft', 300)
    # : page and :L line
    put(page, 'gamma', 3); settle(page, 150)
    c0 = caret(page)
    page.evaluate("window.rikuy.jumpHistory.back.length = 0")
    search(page, ':2')
    check('jumps: Alt+Q :2 (a page) keeps the place before it', hist(page)[0] == 1, hist(page))
    key(page, 'Control+Alt+ArrowLeft', 300)
    check('jumps: back from a page jump', caret(page) == c0, [caret(page), c0])
    page.evaluate("window.rikuy.jumpHistory.back.length = 0")
    search(page, ':L60')
    c2 = caret(page)
    check('jumps: Alt+Q :L60 (a source line) keeps the place before it', hist(page)[0] == 1 and c2 != c0, [hist(page), c2])
    key(page, 'Control+Alt+ArrowLeft', 300)
    check('jumps: back from a source line jump', caret(page) == c0, [caret(page), c0])
    # Ctrl+G
    page.evaluate("window.rikuy.jumpHistory.back.length = 0")
    key(page, 'Control+g', 400)
    typed(page, '2'); key(page, 'Enter', 400); key(page, 'Escape', 300)
    check('jumps: Ctrl+G Go To keeps the place before it', hist(page)[0] == 1, hist(page))
    key(page, 'Control+Alt+ArrowLeft', 300)
    check('jumps: back from Ctrl+G', caret(page) == c0, [caret(page), c0])
    # @ Shift+Enter to the .bib entry
    page.evaluate("window.rikuy.jumpHistory.back.length = 0")
    put(page, 'beta', 2); settle(page, 150)
    cb = caret(page)
    search(page, '@knuth', 'Shift+Enter')
    settle(page, 400)
    check('jumps: Alt+Q @ Shift+Enter to the .bib entry keeps the place before it', hist(page)[0] == 1, hist(page))
    key(page, 'Control+Alt+ArrowLeft', 400)
    check('jumps: back from the .bib entry', caret(page) == cb, [caret(page), cb])
    page.evaluate("window.rikuy.toggleSource(false)"); settle(page, 300)
    # the Navigation pane's headings
    page.evaluate("window.rikuy.jumpHistory.back.length = 0; window.rikuy.toggleNav(true, 'outline')"); settle(page, 400)
    put(page, 'beta', 2); settle(page, 150)
    cb = caret(page)
    page.locator('#nv-view .nav-item', has_text='End').first.click(); settle(page, 400)
    check('jumps: a heading of the Navigation pane keeps the place before it', hist(page)[0] == 1, hist(page))
    page.evaluate("window.rikuy.toggleNav(false)"); settle(page, 200)
    key(page, 'Control+Alt+ArrowLeft', 300)
    check('jumps: back from the Navigation pane', caret(page) == cb, [caret(page), cb])
    # F12 on a cross reference
    page.evaluate("window.rikuy.jumpHistory.back.length = 0")
    ok = page.evaluate("""(() => { const g = window.rikuy; const t = g.src('main.tex'); const i = t.indexOf('\\\\ref{sec:end}');
        g.restoreCaret({ f: 'main.tex', selA: i, selB: i + '\\\\ref{sec:end}'.length }, true); return g.refHere() ? true : false; })()""")
    settle(page, 200)
    cr = caret(page)
    key(page, 'F12', 400)
    c3 = caret(page)
    check('jumps: F12 on a cross reference goes to its label and keeps the reference', ok and c3 != cr and hist(page)[0] >= 1, [ok, cr, c3, hist(page)])
    key(page, 'Control+Alt+ArrowLeft', 300)
    check('jumps: back from the label', caret(page) == cr, [caret(page), cr])
    # a new jump clears forward
    search(page, '#Intro')
    check('jumps: a new jump clears Go Forward', hist(page)[1] == 0, hist(page))
    # from Alt+Q
    page.evaluate("window.rikuy.cmds.run('jump-back')"); settle(page, 300)
    n = hist(page)
    search(page, 'go forward to next')
    check('jumps: Alt+Q finds Go Forward to Next Location and runs it', hist(page)[1] == n[1] - 1, [n, hist(page)])
    # nothing to go back to says so
    page.evaluate("window.rikuy.jumpHistory.back.length = 0; window.rikuy.jumpHistory.fwd.length = 0")
    key(page, 'Control+Alt+ArrowLeft', 300)
    check('jumps: Ctrl+Alt+Left with nothing to go back to changes nothing', caret(page) is not None and hist(page) == [0, 0], [caret(page), hist(page)])


def rows(page):
    return page.evaluate("[...document.querySelectorAll('.pop-fs .fs-item')].map((x) => [x.dataset.file, x.querySelector('.fs-badge').textContent, x.classList.contains('on')])")


def files(page):
    fresh(page)
    put(page, 'gamma', 3); settle(page, 150)
    c0 = caret(page)
    key(page, 'Control+Alt+Shift+P', 400)
    r = rows(page)
    names = [x[0] for x in r]
    check('files: Ctrl+Alt+Shift+P opens Quick Switch File with the filter focused', active(page) == 'fs-q' and bool(r), [active(page), r])
    check('files: every file of the project is listed, with a badge of its kind',
          set(names) == set(PROJECT) and dict((x[0], x[1]) for x in r) == {'main.tex': 'TEX', 'refs.bib': 'BIB', 'chapters/extra.tex': 'TEX', 'mystyle.sty': 'STY'}, r)
    check('files: the current file is first', names and names[0] == 'main.tex', names)
    key(page, 'Escape', 300)
    check('files: Esc closes it and puts the caret back', not page.evaluate("!!document.querySelector('.pop-fs')") and active(page) == 'pages' and caret(page) == c0, [active(page), caret(page), c0])
    # open refs.bib, then extra
    key(page, 'Control+Alt+Shift+P', 400)
    typed(page, 'bib')
    r = rows(page)
    check('files: letters filter by name', [x[0] for x in r] == ['refs.bib'], r)
    key(page, 'Enter', 600)
    check('files: Enter opens the .bib in the source pane', page.evaluate("document.body.classList.contains('src-on') && window.rikuy.srcFile === 'refs.bib'"), page.evaluate("[document.body.classList.contains('src-on'), window.rikuy.srcFile]"))
    page.evaluate("window.rikuy.toggleSource(false)"); settle(page, 300)
    key(page, 'Control+Alt+Shift+P', 400)
    r = rows(page)
    check('files: the file opened last comes first', r and r[0][0] == 'refs.bib', r)
    key(page, 'ArrowDown', 150)
    r = rows(page)
    check('files: Down moves the highlight', len(r) > 1 and r[1][2] and not r[0][2], r)
    key(page, 'ArrowUp', 150)
    typed(page, 'extra')
    key(page, 'Enter', 600)
    check('files: an \\input-less .tex not drawn on the page opens in the source', page.evaluate("window.rikuy.srcFile") == 'chapters/extra.tex', page.evaluate("window.rikuy.srcFile"))
    page.evaluate("window.rikuy.toggleSource(false)"); settle(page, 300)
    key(page, 'Control+Alt+Shift+P', 400)
    r = rows(page)
    check('files: most recently opened first', [x[0] for x in r][:2] == ['chapters/extra.tex', 'refs.bib'], r)
    typed(page, 'zzzq')
    check('files: nothing matching says so', page.evaluate("!!document.querySelector('.pop-fs .fs-none')"))
    key(page, 'Escape', 300)
    # back to the main file from the switcher
    key(page, 'Control+Alt+Shift+P', 400)
    typed(page, 'main'); key(page, 'Enter', 500)
    check('files: Enter on the main file puts the caret on the page', active(page) == 'pages' and (caret(page) or [None])[0] == 'main.tex', [active(page), caret(page)])
    # from Alt+Q
    search(page, 'quick switch file', 'Enter')
    check('files: Alt+Q "quick switch file" opens it', page.evaluate("!!document.querySelector('.pop-fs')"))
    key(page, 'Escape', 300)
    # one file
    fresh(page, M)
    put(page, 'gamma', 3)
    key(page, 'Control+Alt+Shift+P', 400)
    r = rows(page)
    check('files: a document of one file lists that file', [x[0] for x in r] == ['main.tex'], r)
    key(page, 'Escape', 300)


def keys_free(page):
    got = page.evaluate("""(() => { const out = {}; for (const id of ['shortcuts-sheet', 'jump-back', 'jump-forward', 'quick-switch-file']) { const c = window.rikuy.cmds.command(id); out[id] = c ? c.keys : null; } return out; })()""")
    check('keys: the four commands are registered with their chords',
          got == {'shortcuts-sheet': ['Ctrl+Alt+/'], 'jump-back': ['Ctrl+Alt+ArrowLeft'], 'jump-forward': ['Ctrl+Alt+ArrowRight'], 'quick-switch-file': ['Ctrl+Alt+Shift+P']}, got)
    clash = page.evaluate("""(() => { const g = window.rikuy; const mine = new Set(['shortcuts-sheet', 'jump-back', 'jump-forward', 'quick-switch-file']); const ks = new Set(['Ctrl+Alt+/', 'Ctrl+Alt+ArrowLeft', 'Ctrl+Alt+ArrowRight', 'Ctrl+Alt+Shift+P']);
        return g.cmds.commands().filter((c) => !mine.has(c.id)).filter((c) => [...(c.keys || []), ...(c.keysElsewhere || []), ...(c.keysQuiet || []), ...(c.keysMac || [])].some((k) => ks.has(k))).map((c) => c.id); })()""")
    check('keys: no other command has one of the new chords', not clash, clash)


PARTS = [shortcuts, jumps, files, keys_free]


def run():
    only = sys.argv[1:]
    with sync_playwright() as p:
        browser, page, errors = open_page(p)
        for f in PARTS:
            if only and f.__name__ not in only: continue
            try: f(page)
            except Exception as e: check(f.__name__ + ' runs to its end', False, str(e)[:300])
            page.evaluate('window.rikuy.closePop && window.rikuy.closePop(true)')
        check('no page errors', not [e for e in errors if 'tree.wasm' not in e and 'TeX' not in e], errors[:4])
        browser.close()
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    run()
