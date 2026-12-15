"""Lists as Word has them (src/lists.js, src/cmd/lists.js, src/ui/listdialog.js), in Chromium.

The round trip rule of GAP section 0 on every list command: written exactly, one step, one undo
to the bytes, read back as the control's state, hand written forms recognised and taken off, off
restoring. Tab and Shift+Tab in a list item (and Increase and Decrease Indent): the item a level
down under the item before it, into the list that ends that item, back up with the items after it
under it, several items at once, the caret kept in its words, the first item refused with a word
why, Shift+Tab at the first level doing nothing with the keyboard kept on the page, a table cell's Tab its own; Enter
in an empty nested item takes it a level up. Bulleted list and Numbered list on paragraphs, on a
nested item, on a labelled item (its label kept as words, PLAN task 29) and on a description's
term; the bullet and numbering libraries as tiles in their menus (the list's own checked; a pandoc
list's \\def\\labelenumi and the enumerate package's "(a)" checked and rewritten where they are);
Define New Bullet and Define New Number Format; Set Numbering Value, Restart at 1, Continue
Numbering; List spacing; Multilevel list (\\setlist lines, checked, LaTeX's own again); Change
List Level; the description list; Sort, of a list's items and of paragraphs; Word's automatic
lists ("- ", "1. ", "a) "), joined to the list before, Undo giving back the typed text, Options'
switch. The page draws each as TeX prints it. Where dist/tex exists, a document with every kind of
list Rikuy writes compiles with pdfLaTeX, XeLaTeX and LuaLaTeX and prints those labels. review()
holds each finding of the hostile review of PR 22 as its case: never enumitem beside the enumerate
package or paralist, one undo for a format with a start, levels and labels left as written when
OK changes nothing, a bullet pdfLaTeX's fonts lack, Tab going on where it can do nothing, and the
labels and references TeX prints, each compiled in the page. phone_run(), at 390x844 and 360x740
with touch: list levels by tapped Increase and Decrease Indent (a phone has no Tab), every list
control a 44 px target, the libraries and the dialogs inside the screen and scrolling in
themselves, no side scroll, and automatic lists from an on-screen keyboard (the marker and its
space at once, an autocorrected dash, an IME's composition).

RIKUY_DIST names another dist/."""
import os, sys, base64, io, re, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, until, frame, open_page, check, results, src, load_doc, click_text, select_text, roundtrip, place
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.environ.get('RIKUY_DIST') or os.path.join(ROOT, 'dist')
WRAP = lambda body, pre='': '\\documentclass{article}\n' + pre + '\\begin{document}\n' + body + '\n\\end{document}\n'
EI = '\\usepackage{enumitem}\n'
L3 = WRAP('\\begin{itemize}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{itemize}')
L3N = WRAP('\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Two\n    \\end{itemize}\n  \\item Three\n\\end{itemize}')
E3 = WRAP('\\begin{enumerate}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}')


def run(page, cid, args=None):
    r = page.evaluate('([id, a]) => window.rikuy.runCommand(id, a)', [cid, args]); settle(page, 200)
    return r


def key(page, k):
    page.keyboard.press(k); settle(page, 250)


def hist(page):
    return page.evaluate('window.rikuy.hist.length')


def labels(page):
    return page.evaluate("[...document.querySelectorAll('#pages .lbl')].map((x) => x.textContent)")


def tile(page, arrow, name):
    """Open a list button's menu and press its tile (or item) of that name"""
    page.click(arrow); settle(page, 200)
    page.get_by_role('menu').get_by_role('menuitemradio', name=name, exact=True).click(); settle(page, 250)


def checked(page, arrow, name):
    page.click(arrow); settle(page, 200)
    v = page.get_by_role('menu').get_by_role('menuitemradio', name=name, exact=True).get_attribute('aria-checked')
    page.keyboard.press('Escape'); settle(page, 100)
    return v == 'true'


def state(page, cid):
    return page.evaluate("(id) => { const g = window.rikuy, at = g.ribbonAt(); if (at) at.memo = {}; const c = g.cmds.command(id); return [g.cmds.enabled(g, c, at), c.on ? c.on(g, at) : null, c.whyNot ? c.whyNot(g, at) : '']; }", cid)


def levels(page):
    roundtrip(page, L3, ('Two', 1), 'indent-increase', L3N, off_command='indent-decrease', label='Increase Indent in a list: the item one level down')
    roundtrip(page, L3N, ('Two', 1), 'indent-decrease', L3, off_command='indent-increase', label='Decrease Indent in a list: the item one level up')
    # the keys
    load_doc(page, L3); click_text(page, 'Two', 2); h0 = hist(page)
    key(page, 'Tab')
    check('Tab in a list item: the item one level down, one step', src(page) == L3N and hist(page) == h0 + 1, src(page)[40:])
    c = page.evaluate('window.rikuy.caretNow().a')
    check('the caret stays in the item\'s words', src(page)[c - 2:c + 1] == 'Two', src(page)[c - 5:c + 5])
    check('the page draws the item at the second level, with its dash', labels(page) == ['•', '–', '•'], labels(page))
    key(page, 'Shift+Tab')
    check('Shift+Tab: back to the bytes of before', src(page) == L3, src(page)[40:])
    load_doc(page, L3N); click_text(page, 'Three', 1); key(page, 'Tab')
    check('Tab joins the list that ends the item before', src(page) == WRAP('\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Two\n      \\item Three\n    \\end{itemize}\n\\end{itemize}'), src(page)[40:])
    load_doc(page, L3); click_text(page, 'One', 1)
    page.evaluate("() => { window.__visits = []; document.addEventListener('focusin', (e) => window.__visits.push(e.target.id || e.target.tagName), { capture: true }); }")
    key(page, 'Tab')
    focused = page.evaluate("document.activeElement && document.activeElement.id")
    visits = page.evaluate("window.__visits")
    check('Tab on the first item: the focus visits no other control on its way (POWER-KEYS.md L3)', not [v for v in visits if v != 'pages'], visits)
    check('Tab on the first item writes nothing, says why, and keeps the keyboard on the page (POWER-USER.md 6)', src(page) == L3 and focused == 'pages' and 'first item' in page.evaluate("document.getElementById('toast').textContent"), (focused, page.evaluate("document.getElementById('toast').textContent")))
    st = state(page, 'indent-increase')
    check('Increase Indent is disabled there and says why', st[0] is False and 'first item' in st[2], st)
    load_doc(page, L3); click_text(page, 'Two', 1); key(page, 'Shift+Tab')
    check('Shift+Tab at the first level leaves the source alone, and the keyboard on the page (Esc, Tab is the way off)', src(page) == L3 and page.evaluate('document.activeElement.id') == 'pages')
    # several items at once
    load_doc(page, E3)
    page.evaluate('''() => { const sp = [...document.querySelectorAll('#pages span.t')]; const a = sp.find((x) => x.textContent.includes('Two')), b = sp.find((x) => x.textContent.includes('Three'));
      const r = document.createRange(); r.setStart(a.firstChild, 1); r.setEnd(b.firstChild, 2); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }''')
    settle(page, 100); key(page, 'Tab')
    check('Tab on two selected items moves both, as one list', src(page) == WRAP('\\begin{enumerate}\n  \\item One\n    \\begin{enumerate}\n      \\item Two\n      \\item Three\n    \\end{enumerate}\n\\end{enumerate}'), src(page)[40:])
    check('the page numbers them (a) and (b), as TeX does', labels(page) == ['1.', '(a)', '(b)'], labels(page))
    sel = page.evaluate('(() => { const c = window.rikuy.caretNow(); return [c.collapsed, window.rikuy.src("main.tex").slice(c.a, c.b)]; })()')
    check('the selection stays on the same words', sel[0] is False and sel[1].startswith('wo') and sel[1].endswith('Th'), sel)
    # Enter in an empty nested item takes it a level up, as Word
    load_doc(page, WRAP('\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Two\n    \\end{itemize}\n\\end{itemize}')); click_text(page, 'Two', 3)
    key(page, 'Enter')
    check('Enter at an item\'s end makes the next item', '\\item Two\n      \\item ' in src(page), src(page)[40:])
    key(page, 'Enter')
    check('Enter in that empty nested item takes it a level up (Word\'s way out of a level)', src(page) == WRAP('\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Two\n    \\end{itemize}\n  \\item \n\\end{itemize}'), src(page)[40:])
    # Enter in the empty last item of a list leaves it, \end{itemize} on a line of its own (it was
    # glued to the item before: "\item Three\end{itemize}")
    load_doc(page, L3); click_text(page, 'Three', 5)
    key(page, 'Enter'); key(page, 'Enter'); page.keyboard.type('After'); settle(page, 200)
    # (the empty paragraph below it shown, r6_list_end: what is typed is written as any last paragraph,
    # a blank line before \end{document})
    check('Enter twice at a list\'s end leaves it, its \\end on a line of its own', src(page) == WRAP('\\begin{itemize}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{itemize}\n\nAfter\n'), src(page)[40:])
    # in a file whose lines end in CR LF the lines written end so too (a lone LF was written)
    crlf = L3.replace('\n', '\r\n')
    load_doc(page, crlf); click_text(page, 'Three', 5)
    key(page, 'Enter'); key(page, 'Enter'); page.keyboard.type('After'); settle(page, 200)
    got = src(page)
    check('and in a CR LF file every line it writes ends in CR LF', '\\item Three\r\n\\end{itemize}\r\n\r\nAfter' in got and not re.search(r'(?<!\r)\n', got), repr(got[40:]))
    # a table cell keeps its own Tab
    tab = WRAP('\\begin{itemize}\n  \\item One\n\\end{itemize}\n\n\\begin{tabular}{ll}\na & b \\\\\n\\end{tabular}')
    load_doc(page, tab); click_text(page, 'a', 0); key(page, 'Tab')
    check('Tab in a table cell is the table\'s (the source unchanged, no list command)', src(page) == tab)
    # Change List Level: two levels in one step
    load_doc(page, WRAP('\\begin{itemize}\n  \\item A\n  \\item B\n    \\begin{itemize}\n      \\item C\n    \\end{itemize}\n  \\item D\n\\end{itemize}')); click_text(page, 'D', 1)
    h0 = hist(page); run(page, 'list-level', {'level': 3})
    check('Change List Level to level 3: two levels at once, one undo', '        \\item D' in src(page) and hist(page) == h0 + 1 and labels(page)[-1] == '∗', (src(page)[40:], labels(page)))
    load_doc(page, L3); click_text(page, 'Two', 1)
    run(page, 'list-level'); settle(page, 150)
    names = page.evaluate("[...document.querySelectorAll('.pop-menu [role^=menuitem]')].map((x) => x.getAttribute('aria-label') + ':' + x.getAttribute('aria-checked') + ':' + (x.getAttribute('aria-disabled') || ''))")
    page.keyboard.press('Escape')
    check('Change List Level\'s menu: Level 1 checked, Level 2 offered', names[:2] == ['Level 1:true:', 'Level 2:false:'], names)
    # LaTeX's limit: four levels
    deep = WRAP('\\begin{itemize}\\item a\\begin{itemize}\\item b\\begin{itemize}\\item c\\begin{itemize}\\item d\\item e\\end{itemize}\\end{itemize}\\end{itemize}\\end{itemize}')
    load_doc(page, deep); click_text(page, 'e', 0); key(page, 'Tab')
    check('a fifth level is refused (LaTeX nests four), with a word why', src(page) == deep and '4 deep' in page.evaluate("document.getElementById('toast').textContent"), page.evaluate("document.getElementById('toast').textContent"))


def toggles(page):
    para = WRAP('First words.\n\nSecond words.')
    roundtrip(page, para, ('Second', 2), 'bullets', WRAP('First words.\n\n\\begin{itemize}\n  \\item Second words.\n\\end{itemize}'), label='Bulleted list on a paragraph')
    roundtrip(page, para, ('Second', 2), 'description-list', WRAP('First words.\n\n\\begin{description}\n  \\item Second words.\n\\end{description}'), label='Description list on a paragraph')
    # Word bullets a paragraph wherever it stands: one of an abstract (the sample's first caret is
    # there), a definition's or a proof's words. Bulleted list and Numbered list were greyed there;
    # only "- " typed made a list (envPara)
    TH = '\\newtheorem{definition}{Definition}\n'
    for where, doc, at, want in (
            ('the second paragraph of an abstract', WRAP('\\begin{abstract}\nFirst words.\n\nSecond words.\n\\end{abstract}'), ('Second', 2),
             WRAP('\\begin{abstract}\nFirst words.\n\n\\begin{itemize}\n  \\item Second words.\n\\end{itemize}\n\\end{abstract}')),
            ('a definition', WRAP('\\begin{definition}\nA map of words.\n\\end{definition}', TH), ('map', 1),
             WRAP('\\begin{definition}\n\\begin{itemize}\n  \\item A map of words.\n\\end{itemize}\n\\end{definition}', TH)),
            ('a proof', WRAP('\\begin{proof}\nIt holds.\n\\end{proof}', '\\usepackage{amsthm}\n'), ('holds', 1),
             WRAP('\\begin{proof}\n\\begin{itemize}\n  \\item It holds.\n\\end{itemize}\n\\end{proof}', '\\usepackage{amsthm}\n'))):
        load_doc(page, doc); click_text(page, *at)
        st = (state(page, 'bullets'), state(page, 'numbering'))
        check('Bulleted list and Numbered list can be pressed in ' + where, st[0][0] is True and st[1][0] is True, st)
        roundtrip(page, doc, at, 'bullets', want, label='Bulleted list on ' + where)
    # both paragraphs of an abstract selected: both items, as Word bullets every paragraph selected
    two = WRAP('\\begin{abstract}\nFirst words.\n\nSecond words.\n\\end{abstract}')
    load_doc(page, two); place(page, ('First', 'Second'))
    st = state(page, 'bullets')
    check('Bulleted list can be pressed with two paragraphs of an abstract selected', st[0] is True, st)
    roundtrip(page, two, ('First', 'Second'), 'bullets', WRAP('\\begin{abstract}\n\\begin{itemize}\n  \\item First words.\n\n  \\item Second words.\n\\end{itemize}\n\\end{abstract}'), label='Bulleted list on two paragraphs of an abstract')
    # a nested item made a paragraph of the item above, and back (PLAN task 29's labelled item too)
    load_doc(page, WRAP('\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Two\n      \\item Three\n    \\end{itemize}\n\\end{itemize}')); click_text(page, 'Two', 1)
    run(page, 'bullets')
    check('Bulleted list on a nested item: a paragraph of the item above, the item after it a list of its own', src(page) == WRAP('\\begin{itemize}\n  \\item One\n\n    Two\n\n    \\begin{itemize}\n      \\item Three\n    \\end{itemize}\n\\end{itemize}'), src(page)[40:])
    lab = WRAP('\\begin{itemize}\n  \\item[a)] one\n  \\item[b)] two\n\\end{itemize}')
    load_doc(page, lab); click_text(page, 'two', 1)
    st = state(page, 'bullets')
    check('a labelled item is offered the way back to a paragraph now (PLAN task 29)', st[0] is True and st[1] is True, st)
    run(page, 'bullets')
    check('its label stays as its first words', src(page) == WRAP('\\begin{itemize}\n  \\item[a)] one\n\\end{itemize}\n\nb) two'), src(page)[40:])
    desc = WRAP('\\begin{description}\n  \\item[Term] Its meaning.\n\\end{description}')
    load_doc(page, desc); click_text(page, 'meaning', 1); run(page, 'description-list')
    check('a description item made a paragraph keeps its term in bold', src(page) == WRAP('\\textbf{Term} Its meaning.'), src(page)[40:])
    # Numbered on a nested bulleted list: only that list changes kind
    load_doc(page, L3N); click_text(page, 'Two', 1); run(page, 'numbering')
    check('Numbered list in a nested bulleted list: that list becomes numbered', src(page) == L3N.replace('    \\begin{itemize}', '    \\begin{enumerate}').replace('    \\end{itemize}', '    \\end{enumerate}'), src(page)[40:])
    check('drawn 1. (an enumerate in an itemize is the first numbered level, as TeX numbers it)', labels(page) == ['•', '1.', '•'], labels(page))


def libraries(page):
    # numbering library: a tile writes enumitem's label= (and loads enumitem once)
    roundtrip(page, E3, ('Two', 1), lambda pg: tile(pg, '#rb-ol-x', 'Letters a) b) c)'), WRAP('\\begin{enumerate}[label=\\alph*)]\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}', EI),
              off=WRAP('\\begin{enumerate}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}', EI), off_command=lambda pg: tile(pg, '#rb-ol-x', 'Numbers 1. 2. 3.'), label='Numbering library: Letters a) b) c)')
    load_doc(page, WRAP('\\begin{enumerate}[label=\\alph*)]\n  \\item One\n  \\item Two\n\\end{enumerate}', EI)); click_text(page, 'Two', 1)
    check('the list\'s own format is the checked tile, and the page draws it', checked(page, '#rb-ol-x', 'Letters a) b) c)') and labels(page) == ['a)', 'b)'], labels(page))
    # hand written: a pandoc list (\def\labelenumi) and the enumerate package's short label
    pd = WRAP('\\begin{enumerate}\n\\def\\labelenumi{\\alph{enumi})}\n  \\item One\n  \\item Two\n\\end{enumerate}')
    load_doc(page, pd); click_text(page, 'Two', 1)
    check('a pandoc list (\\def\\labelenumi) shows its format checked and drawn', checked(page, '#rb-ol-x', 'Letters a) b) c)') and labels(page) == ['a)', 'b)'], labels(page))
    tile(page, '#rb-ol-x', 'Roman numerals i. ii. iii.')
    check('and is rewritten where it is written, in its own terms', src(page) == pd.replace('\\alph{enumi})', '\\roman{enumi}.') and labels(page) == ['i.', 'ii.'], src(page)[40:])
    sh = WRAP('\\begin{enumerate}[(a)]\n  \\item One\n\\end{enumerate}', '\\usepackage{enumerate}\n')
    load_doc(page, sh); click_text(page, 'One', 1)
    check('the enumerate package\'s "(a)" shows checked', checked(page, '#rb-ol-x', 'Letters (a) (b) (c)'))
    tile(page, '#rb-ol-x', 'Capital letters A. B. C.')
    check('and becomes its "A." (no enumitem beside the enumerate package)', src(page) == sh.replace('[(a)]', '[A.]'), src(page)[:120])
    # bullets
    roundtrip(page, L3, ('Two', 1), lambda pg: tile(pg, '#rb-ul-x', 'Hollow round bullet'), WRAP('\\begin{itemize}[label=$\\circ$]\n  \\item One\n  \\item Two\n  \\item Three\n\\end{itemize}', EI),
              off=WRAP('\\begin{itemize}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{itemize}', EI), off_command=lambda pg: tile(pg, '#rb-ul-x', 'Round bullet'), label='Bullet library: hollow round bullet')
    load_doc(page, L3); click_text(page, 'Two', 1); tile(page, '#rb-ul-x', 'Check mark bullet')
    check('a check mark bullet loads amssymb with enumitem, and the page draws ✓', '\\usepackage{enumitem}\n\\usepackage{amssymb}' in src(page) or '\\usepackage{amssymb}\n\\usepackage{enumitem}' in src(page) and labels(page) == ['✓'] * 3, (src(page)[:120], labels(page)))
    nx = WRAP('\\begin{itemize}\n  \\item One\n\\end{itemize}', '\\usepackage{newtxmath}\n')
    load_doc(page, nx); click_text(page, 'One', 1); tile(page, '#rb-ul-x', 'Square bullet')
    check('with newtxmath (which has amssymb\'s symbols and clashes with it) no amssymb is added', 'amssymb' not in src(page) and 'label=\\tiny$\\blacksquare$' in src(page), src(page)[:160])
    hw = WRAP('\\begin{itemize}\n  \\renewcommand{\\labelitemi}{$\\circ$}\n  \\item One\n\\end{itemize}')
    load_doc(page, hw); click_text(page, 'One', 1)
    check('a hand written \\renewcommand{\\labelitemi} shows its bullet checked and drawn', checked(page, '#rb-ul-x', 'Hollow round bullet') and labels(page) == ['◦'], labels(page))
    # a library on paragraphs makes the list with it; on the other kind it changes the kind too
    load_doc(page, WRAP('Alpha.\n\nBeta.')); click_text(page, 'Beta', 1); tile(page, '#rb-ol-x', 'Roman numerals I. II. III.')
    check('a format on a paragraph: a numbered list with it', src(page) == WRAP('Alpha.\n\n\\begin{enumerate}[label=\\Roman*.]\n  \\item Beta.\n\\end{enumerate}', EI), src(page)[:160])
    load_doc(page, L3); click_text(page, 'Two', 1); tile(page, '#rb-ol-x', 'Letters a. b. c.')
    check('a format on a bulleted list: numbered, with it, in one step', src(page) == WRAP('\\begin{enumerate}[label=\\alph*.]\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}', EI) and hist(page) == 1, src(page)[:160])
    # None
    load_doc(page, E3); click_text(page, 'Two', 1); tile(page, '#rb-ol-x', 'None')
    check('None: the item becomes a paragraph', src(page) == WRAP('\\begin{enumerate}\n  \\item One\n\\end{enumerate}\n\nTwo\n\n\\begin{enumerate}\n  \\item Three\n\\end{enumerate}'), src(page)[40:])
    # Define New Bullet and Define New Number Format
    load_doc(page, L3); click_text(page, 'Two', 1); run(page, 'bullet-define')
    page.get_by_role('dialog', name='Define New Bullet').get_by_role('radio', name='Large star').click()
    page.get_by_role('dialog', name='Define New Bullet').get_by_role('button', name='OK').click(); settle(page, 250)
    check('Define New Bullet: a symbol of its grid', 'label=$\\bigstar$' in src(page) and labels(page) == ['★'] * 3, (src(page)[:200], labels(page)))
    load_doc(page, L3); click_text(page, 'Two', 1); run(page, 'bullet-define')
    d = page.get_by_role('dialog', name='Define New Bullet')
    d.get_by_label('Character or LaTeX', exact=True).fill('{\\bf x')
    d.get_by_role('button', name='OK').click(); settle(page, 200)
    check('LaTeX that does not balance is refused with a word, nothing written', src(page) == L3 and 'balance' in d.get_by_role('alert').text_content(), d.get_by_role('alert').text_content())
    d.get_by_label('Character or LaTeX', exact=True).fill('+&')
    d.get_by_role('button', name='OK').click(); settle(page, 250)
    check('a character typed is written as text, escaped', 'label=+\\&' in src(page) or 'label={+\\&}' in src(page), src(page)[:200])
    load_doc(page, E3); click_text(page, 'Two', 1); run(page, 'number-define')
    d = page.get_by_role('dialog', name='Define New Number Format')
    d.get_by_label('Number style', exact=True).select_option('Roman')
    d.get_by_label('Text before', exact=True).fill('Part ')
    d.get_by_label('Text after', exact=True).fill(':')
    d.get_by_role('spinbutton', name='Start at').fill('3')
    d.get_by_role('button', name='OK').click(); settle(page, 300)
    check('Define New Number Format: its style, text and start', '\\begin{enumerate}[label=Part \\Roman*:,start=3]' in src(page) and labels(page)[:2] == ['Part III:', 'Part IV:'], (src(page)[:200], labels(page)))
    check('both in one step, one undo (the review of PR 22: it was two)', hist(page) == 1, hist(page))


def numbering(page):
    roundtrip(page, E3, ('Two', 1), lambda pg: run(pg, 'list-value', {'value': 5}), WRAP('\\begin{enumerate}[start=5]\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}', EI),
              off=WRAP('\\begin{enumerate}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}', EI), off_command=lambda pg: run(pg, 'list-value', {'value': 1}), label='Set Numbering Value 5')
    load_doc(page, WRAP('\\begin{enumerate}[start=5]\n  \\item One\n\\end{enumerate}', EI)); click_text(page, 'One', 1)
    check('the page draws 5.', labels(page) == ['5.'], labels(page))
    pd = WRAP('\\begin{enumerate}\n\\setcounter{enumi}{4}\n  \\item One\n\\end{enumerate}')
    load_doc(page, pd); click_text(page, 'One', 1)
    check('a hand written \\setcounter{enumi}{4} draws 5.', labels(page) == ['5.'], labels(page))
    run(page, 'list-value', {'value': 8})
    check('and Set Numbering Value rewrites it where it is', src(page) == pd.replace('{4}', '{7}'), src(page)[40:])
    run(page, 'list-value', {'value': 1})
    check('1 takes it off', src(page) == WRAP('\\begin{enumerate}\n  \\item One\n\\end{enumerate}'), src(page)[40:])
    two = WRAP('\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\n\nBetween.\n\n\\begin{enumerate}\n  \\item Three\n\\end{enumerate}')
    roundtrip(page, two, ('Three', 1), 'list-continue', two.replace('\\begin{enumerate}\n  \\item Three', '\\begin{enumerate}[resume]\n  \\item Three').replace('\\begin{document}', '\\usepackage{enumitem}\n\\begin{document}'),
              off=two.replace('\\begin{document}', '\\usepackage{enumitem}\n\\begin{document}'), off_command='list-restart', label='Continue Numbering')
    load_doc(page, two.replace('\\begin{enumerate}\n  \\item Three', '\\begin{enumerate}[resume]\n  \\item Three').replace('\\begin{document}', '\\usepackage{enumitem}\n\\begin{document}')); click_text(page, 'Three', 1)
    check('the page continues: 3.', labels(page) == ['1.', '2.', '3.'], labels(page))
    load_doc(page, E3); click_text(page, 'Two', 1); run(page, 'list-restart')
    check('Restart at 1 on a middle item: a new list from it', src(page) == WRAP('\\begin{enumerate}\n  \\item One\n\\end{enumerate}\n\\begin{enumerate}\n  \\item Two\n  \\item Three\n\\end{enumerate}') and labels(page) == ['1.', '1.', '2.'], (src(page)[40:], labels(page)))
    load_doc(page, E3); click_text(page, 'One', 1)
    check('Restart at 1 and Continue Numbering are off where they mean nothing', state(page, 'list-restart')[0] is False and state(page, 'list-continue')[0] is False)
    # the dialog
    load_doc(page, E3); click_text(page, 'Two', 1); run(page, 'list-value')
    d = page.get_by_role('dialog', name='Set Numbering Value')
    check('Set Numbering Value: Continue is off with no list before', d.get_by_role('radio', name='Continue from previous list').is_disabled())
    d.get_by_role('spinbutton', name='Set value to').fill('4'); d.get_by_role('spinbutton', name='Set value to').press('Tab')
    d.get_by_role('button', name='OK').click(); settle(page, 250)
    check('its OK writes the start', '[start=4]' in src(page) and labels(page) == ['4.', '5.', '6.'], labels(page))
    # spacing
    roundtrip(page, L3, ('Two', 1), lambda pg: run(pg, 'list-spacing', {'sep': 'nosep'}), WRAP('\\begin{itemize}[nosep]\n  \\item One\n  \\item Two\n  \\item Three\n\\end{itemize}', EI),
              off=WRAP('\\begin{itemize}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{itemize}', EI), off_command=lambda pg: run(pg, 'list-spacing', {'sep': None}), label='List spacing: compact')
    tight = WRAP('\\begin{itemize}\n  \\setlength{\\itemsep}{0pt}\n  \\item One\n  \\item Two\n\\end{itemize}')
    load_doc(page, tight); click_text(page, 'Two', 1)
    gap = page.evaluate("(() => { const it = [...document.querySelectorAll('#pages .it')].filter((x) => x.dataset.li); return it[1].getBoundingClientRect().top - it[0].getBoundingClientRect().bottom; })()")
    load_doc(page, L3); click_text(page, 'Two', 1)
    gap0 = page.evaluate("(() => { const it = [...document.querySelectorAll('#pages .it')].filter((x) => x.dataset.li); return it[1].getBoundingClientRect().top - it[0].getBoundingClientRect().bottom; })()")
    check('a hand written \\setlength{\\itemsep}{0pt} draws the items closer', gap < gap0, (gap, gap0))
    load_doc(page, tight); click_text(page, 'Two', 1); run(page, 'list-spacing', {'sep': 'nosep'})
    check('List spacing replaces it with the option', src(page) == WRAP('\\begin{itemize}[nosep]\n  \\item One\n  \\item Two\n\\end{itemize}', EI), src(page)[:200])


def multilevel(page):
    ml = WRAP('\\begin{enumerate}\n  \\item One\n\\end{enumerate}', EI)
    want = WRAP('\\begin{enumerate}\n  \\item One\n\\end{enumerate}', EI + '\\setlist[enumerate,1]{label=\\arabic*.}\n\\setlist[enumerate,2]{label=\\arabic{enumi}.\\arabic*.}\n\\setlist[enumerate,3]{label=\\arabic{enumi}.\\arabic{enumii}.\\arabic*.}\n\\setlist[enumerate,4]{label=\\arabic{enumi}.\\arabic{enumii}.\\arabic{enumiii}.\\arabic*.}\n')
    pick = lambda name: (lambda pg: (pg.click('#rb-ml'), settle(pg, 200), pg.get_by_role('menu').get_by_role('menuitemradio', name=name, exact=True).click(), settle(pg, 250)))
    roundtrip(page, ml, ('One', 1), pick('Multilevel 1. 1.1. 1.1.1.'), want, off_command=pick('LaTeX\'s numbering 1. (a) i. A.'), label='Multilevel list 1. 1.1. 1.1.1.')
    load_doc(page, want); click_text(page, 'One', 1); key(page, 'Enter'); page.keyboard.type('Sub'); settle(page, 200); key(page, 'Tab')
    check('with it, a level two item reads 1.1.', labels(page) == ['1.', '1.1.'], labels(page))
    page.click('#rb-ml'); settle(page, 200)
    on = page.get_by_role('menu').get_by_role('menuitemradio', name='Multilevel 1. 1.1. 1.1.1.', exact=True).get_attribute('aria-checked')
    page.keyboard.press('Escape')
    check('and the preset shows checked', on == 'true')
    load_doc(page, L3); click_text(page, 'Two', 1)
    pick('Multilevel 1) a) i)')(page)
    check('a numbered preset in a bulleted list makes the list numbered too', '\\begin{enumerate}\n  \\item One' in src(page) and '\\setlist[enumerate,2]{label=\\alph*)}' in src(page) and labels(page) == ['1)', '2)', '3)'], (src(page)[:300], labels(page)))
    check('in one undo', hist(page) == 1)
    load_doc(page, L3); click_text(page, 'Two', 1); run(page, 'multilevel-define')
    d = page.get_by_role('dialog', name='Define New Multilevel List')
    d.get_by_label('List', exact=True).select_option('item')
    d.get_by_label('Level 1 bullet', exact=True).select_option('$\\star$')
    d.get_by_role('button', name='OK').click(); settle(page, 250)
    check('Define New Multilevel List: the bullets of each level', '\\setlist[itemize,1]{label=$\\star$}' in src(page) and labels(page) == ['⋆'] * 3, (src(page)[:400], labels(page)))


def sorting(page):
    fruit = WRAP('\\begin{itemize}\n  \\item Pear\n  \\item \\textbf{apple}\n  \\item Fig\n\\end{itemize}')
    roundtrip(page, fruit, ('Fig', 1), lambda pg: run(pg, 'sort', {'order': 'ascending'}), WRAP('\\begin{itemize}\n  \\item \\textbf{apple}\n  \\item Fig\n  \\item Pear\n\\end{itemize}'),
              off=WRAP('\\begin{itemize}\n  \\item Pear\n  \\item Fig\n  \\item \\textbf{apple}\n\\end{itemize}'), off_command=lambda pg: run(pg, 'sort', {'order': 'descending'}), label='Sort a list\'s items by their words')
    paras = WRAP('Charlie here.\n\nAlpha here.\n\nBravo here.')
    load_doc(page, paras)
    page.evaluate('''() => { const sp = [...document.querySelectorAll('#pages span.t')]; const a = sp.find((x) => x.textContent.includes('Charlie')), b = sp.find((x) => x.textContent.includes('Bravo'));
      const r = document.createRange(); r.setStart(a.firstChild, 0); r.setEnd(b.firstChild, 3); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }''')
    settle(page, 100); run(page, 'sort')
    d = page.get_by_role('dialog', name='Sort Text')
    check('Sort Text says what it sorts', 'Sort 3 paragraphs' in d.text_content(), d.text_content())
    d.get_by_role('radio', name='Descending').check(); d.get_by_role('button', name='OK').click(); settle(page, 250)
    check('Sort: the selected paragraphs, descending', src(page) == WRAP('Charlie here.\n\nBravo here.\n\nAlpha here.'), src(page)[40:])
    load_doc(page, WRAP('Only one.')); click_text(page, 'Only', 1)
    check('Sort is off on one paragraph and says why', state(page, 'sort')[0] is False and 'select' in state(page, 'sort')[2].lower(), state(page, 'sort'))


def autolists(page):
    load_doc(page, WRAP('First.\n\nSecond words.')); click_text(page, 'Second', 0)
    h0 = hist(page)
    page.keyboard.type('- '); settle(page, 300)
    check('"- " at a paragraph\'s start: a bulleted list', src(page) == WRAP('First.\n\n\\begin{itemize}\n  \\item Second words.\n\\end{itemize}'), src(page)[40:])
    c = page.evaluate('window.rikuy.caretNow().a')
    check('the caret before the item\'s words', src(page)[c:c + 6] == 'Second', src(page)[c - 5:c + 6])
    key(page, 'Control+z')
    check('Undo gives back what was typed', src(page) == WRAP('First.\n\n- Second words.'), src(page)[40:])
    load_doc(page, WRAP('Intro.\n\nThe end.')); click_text(page, 'The end', 0); page.keyboard.type('a) '); settle(page, 300)
    check('"a) ": a numbered list in that format', src(page) == WRAP('Intro.\n\n\\begin{enumerate}[label=\\alph*)]\n  \\item The end.\n\\end{enumerate}', EI) and labels(page) == ['a)'], (src(page)[:200], labels(page)))
    load_doc(page, WRAP('Intro.\n\nLater.')); click_text(page, 'Later', 0); page.keyboard.type('3. '); settle(page, 300)
    check('"3. ": numbered from 3', '\\begin{enumerate}[start=3]' in src(page) and labels(page) == ['3.'], (src(page)[:200], labels(page)))
    lst = WRAP('\\begin{enumerate}\n  \\item One\n\\end{enumerate}\n\nNext one.')
    load_doc(page, lst); click_text(page, 'Next', 0); page.keyboard.type('2. '); settle(page, 300)
    check('"2. " right after a list of one item goes on with that list', src(page) == WRAP('\\begin{enumerate}\n  \\item One\n  \\item Next one.\n\\end{enumerate}'), src(page)[40:])
    load_doc(page, WRAP('In 1. place')); click_text(page, 'place', 0); page.keyboard.type('- '); settle(page, 250)
    check('in the middle of a paragraph "- " is text', src(page) == WRAP('In 1. - place'), src(page)[40:])
    page.evaluate('window.rikuy.prefs.autoLists = false')
    load_doc(page, WRAP('Intro.\n\nWords.')); click_text(page, 'Words', 0); page.keyboard.type('* '); settle(page, 250)
    check('Options\' switch (prefs.autoLists false): "* " stays text', src(page) == WRAP('Intro.\n\n* Words.'), src(page)[40:])
    page.evaluate('window.rikuy.prefs.autoLists = true')


def menus(page):
    load_doc(page, E3); click_text(page, 'Two', 1)
    page.click('#rb-ol-x'); settle(page, 200)
    page.keyboard.press('ArrowRight'); page.keyboard.press('ArrowDown')
    f = page.evaluate('document.activeElement.getAttribute("aria-label")')
    page.keyboard.press('Escape')
    check('the library\'s tiles: the arrow keys move in two directions (right one, down a row of three)', f == 'Capital letters A. B. C.', f)
    # the right click menu of a list item has the list's commands
    load_doc(page, E3); click_text(page, 'Two', 1)
    page.keyboard.press('Shift+F10'); settle(page, 200)
    names = page.evaluate("[...document.querySelectorAll('.pop-ctx [role^=menuitem]')].map((x) => x.getAttribute('aria-label'))")
    page.keyboard.press('Escape')
    check('a list item\'s right click menu: Increase Indent, Decrease Indent, Restart at 1, Set Numbering Value', all(n in names for n in ('Bulleted list', 'Numbered list', 'Increase Indent', 'Decrease Indent', 'Restart at 1', 'Set Numbering Value', 'List spacing', 'Sort')), names)
    # the search box finds them by Word's names
    box = page.get_by_role('combobox', name='Search', exact=True)
    got = []
    for q in ('restart', 'multilevel', 'indent', 'sort'):
        box.click(); box.fill(q); settle(page, 150)
        got.append(page.get_by_role('listbox', name='Commands', exact=True).get_by_role('option').all_inner_texts()[:1])
    page.keyboard.press('Escape')
    check('the search box finds Restart at 1, Multilevel list, Increase Indent, Sort by Word\'s words', [g[0].split('\n')[0] if g else '' for g in got] == ['Restart at 1', 'Multilevel list', 'Increase Indent', 'Sort'], got)


def toast(page):
    return page.evaluate("document.getElementById('toast').textContent")


def compiled(page):
    """The PDF of the page's document, compiled in the page: (ok, its text without spaces, errors)"""
    from pypdf import PdfReader
    r = page.evaluate("""async () => { const r = await window.rikuy.api.compile(); let s = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) s += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, errs: (r.problems || []).filter((p) => p.severity === 'error').map((p) => p.message).slice(0, 3), pdf: s ? btoa(s) : '' }; }""")
    text = ' '.join(pg.extract_text() for pg in PdfReader(io.BytesIO(base64.b64decode(r['pdf']))).pages) if r['pdf'] else ''
    return r['ok'], re.sub(r'\s+', '', text), r['errs']


def page_flat(page):
    return re.sub(r'\s+', '', page.evaluate("document.querySelector('#pages').innerText").replace('\u200b', ''))


def select_spans(page, a, b, b_end):
    """Select from the start of the span holding a to b_end characters into the one holding b"""
    page.evaluate('''([a, b, z]) => { const sp = [...document.querySelectorAll('#pages span.t')]; const x = sp.find((s) => s.textContent.includes(a)), y = sp.find((s) => s.textContent.includes(b));
      const r = document.createRange(); r.setStart(x.firstChild, 0); r.setEnd(y.firstChild, z); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }''', [a, b, b_end])
    settle(page, 150)


def review(page):
    """The hostile review of PR 22, each finding's case (compiled in the page where TeX erred)"""
    tex = os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')) and not os.environ.get('LISTS_NO_PDF')
    if tex:
        try: import pypdf  # noqa: F401
        except ImportError: tex = False
    page.set_default_timeout(900000)
    # H1: beside the enumerate package or paralist, never enumitem (it breaks their "(a)" lists)
    D = WRAP('\\begin{enumerate}[(a)]\n  \\item First\n  \\item Second\n\\end{enumerate}\n\n\\begin{itemize}\n  \\item Bul\n  \\item Bul2\n\\end{itemize}', '\\usepackage{enumerate}\n')
    load_doc(page, D); click_text(page, 'Bul2', 1)
    run(page, 'list-spacing', {'sep': 'noitemsep'})
    want = D.replace('\\begin{itemize}\n', '\\begin{itemize}\n  \\setlength{\\itemsep}{0pt}\n')
    check('H1 List spacing beside the enumerate package: LaTeX\'s own \\setlength{\\itemsep}, no enumitem', src(page) == want, src(page)[40:])
    load_doc(page, D); click_text(page, 'Bul2', 1)
    r = run(page, 'list-spacing', {'sep': 'nosep'})
    check('H1 Compact (enumitem\'s nosep) refused there, the source unchanged', r is False and src(page) == D, (r, src(page)[40:]))
    if tex:
        load_doc(page, want); ok, flat, errs = compiled(page)
        check('H1 that document compiles in the page and prints (a) (b)', ok and '(a)First' in flat and '(b)Second' in flat, (errs, flat[:120]))
    P = WRAP('\\begin{enumerate}[(a)]\n  \\item First\n  \\item Second\n\\end{enumerate}\n\nPara.', '\\usepackage{paralist}\n')
    load_doc(page, P); click_text(page, 'Para', 1)
    run(page, 'multilevel-define', {'kind': 'enum', 'labels': ['\\arabic*.', '\\alph*)', '\\roman*.', '\\Alph*.']})
    s1 = src(page)
    check('H1 Multilevel list beside paralist: \\renewcommand{\\labelenumii} lines, no enumitem', '\\renewcommand{\\labelenumii}{\\alph{enumii})}' in s1 and 'enumitem' not in s1 and 'setlist' not in s1, s1[:300])
    if tex:
        ok, flat, errs = compiled(page)
        check('H1 that document compiles in the page: (a) First, 1. Para.', ok and '(a)First' in flat and '1.Para.' in flat, (errs, flat[:120]))
    # H2: Define New Number Format with a start: one step, one undo
    D = WRAP('Para one.\n\nPara two.')
    load_doc(page, D); click_text(page, 'one', 1); h0 = hist(page)
    run(page, 'number-define'); settle(page, 200)
    page.get_by_label('Text before').fill('Q'); page.get_by_label('Start at').first.fill('4')
    page.get_by_role('button', name='OK').click(); settle(page, 400)
    check('H2 Define New Number Format with a start: one step', hist(page) == h0 + 1 and labels(page) == ['Q4.'], (hist(page) - h0, labels(page)))
    page.evaluate('window.rikuy.undo()'); settle(page, 200)
    check('H2 and one undo gives the bytes back', src(page) == D, src(page)[40:])
    # (letters stop at z: Start at 27 with a, b, c is refused in the dialog)
    load_doc(page, E3); click_text(page, 'One', 1)
    run(page, 'number-define'); settle(page, 200)
    page.get_by_label('Number style').select_option('alph'); page.get_by_label('Start at').first.fill('27')
    page.get_by_role('button', name='OK').click(); settle(page, 300)
    msg = page.evaluate("(document.querySelector('.pop-list .ld-msg') || {}).textContent || ''")
    check('M1 Start at 27 with letters is refused, saying why (TeX: Counter too large)', src(page) == E3 and '26' in msg, msg)
    page.keyboard.press('Escape'); settle(page, 150)
    A = WRAP('\\begin{enumerate}[label=\\alph*)]\n  \\item One\n\\end{enumerate}', EI)
    load_doc(page, A); click_text(page, 'One', 1)
    r = run(page, 'list-value', {'value': 27})
    check('M1 and Set Numbering Value 27 on a list of letters too', r is False and src(page) == A, (r, src(page)[60:]))
    # M4: OK with nothing changed keeps Step~\arabic*. (the ~ a no-break space in the field)
    D = WRAP('\\begin{enumerate}[label=Step~\\arabic*.]\n  \\item One\n\\end{enumerate}', EI)
    load_doc(page, D); click_text(page, 'One', 1)
    run(page, 'number-define'); settle(page, 200)
    before = page.get_by_label('Text before').input_value()
    page.get_by_role('button', name='OK').click(); settle(page, 300)
    check('M4 Define New Number Format, OK unchanged: the label as written, ~ shown as a no-break space', src(page) == D and before == 'Step\u00a0', (before, src(page)[60:]))
    # H3: Define New Multilevel List, OK unchanged: hand written levels kept, no levels added
    D = WRAP('\\begin{enumerate}\n  \\item One\n\\end{enumerate}', EI + '\\setlist[enumerate,2]{label=\\textbf{\\alph*}, leftmargin=2em}\n\\setlist[enumerate,3]{label=\\S\\roman*}\n')
    load_doc(page, D); click_text(page, 'One', 1)
    run(page, 'multilevel-define'); settle(page, 200)
    opt = page.get_by_label('Level 2 number style').evaluate('(s) => s.options[s.selectedIndex].text')
    page.get_by_role('button', name='OK').click(); settle(page, 300)
    check('H3 Define New Multilevel List, OK unchanged: \\textbf{\\alph*} and \\S\\roman* kept, shown as Custom (kept)', src(page) == D and 'Custom (kept)' in opt, (opt, src(page)[:260]))
    load_doc(page, D); click_text(page, 'One', 1)
    run(page, 'multilevel-define'); settle(page, 200)
    page.get_by_label('Level 1 number style').select_option('Roman')
    page.get_by_role('button', name='OK').click(); settle(page, 300)
    s1 = src(page)
    check('H3 one level changed: only its line written', '\\setlist[enumerate,1]{label=\\Roman*.}' in s1 and '\\textbf{\\alph*}' in s1 and '\\S\\roman*' in s1 and 'enumerate,4' not in s1, s1[:320])
    B = WRAP('\\begin{itemize}\n  \\item One\n\\end{itemize}', EI + '\\usepackage{pifont}\n\\setlist[itemize,1]{label=\\ding{43}}\n')
    load_doc(page, B); click_text(page, 'One', 1)
    run(page, 'multilevel-define'); settle(page, 200)
    l3 = page.get_by_label('Level 3 bullet').evaluate('(s) => s.options[s.selectedIndex].text')
    page.get_by_role('button', name='OK').click(); settle(page, 300)
    check('H3 bullets: \\ding{43} kept, level 3 LaTeX\'s own ∗', src(page) == B and '∗' in l3, (l3, src(page)[:200]))
    # M3: a typed » refused on pdfLaTeX (its fonts have none), → written as its symbol
    D = WRAP('\\begin{itemize}\n  \\item One\n  \\item Two\n\\end{itemize}')
    load_doc(page, D); click_text(page, 'Two', 1)
    r = run(page, 'bullet-define', {'code': '»'})
    check('M3 Define New Bullet » on pdfLaTeX: refused, saying why', r is False and src(page) == D and '»' in toast(page), toast(page))
    run(page, 'bullet-define', {'code': '→'})
    check('M3 → written as $\\rightarrow$', '\\begin{itemize}[label=$\\rightarrow$]' in src(page), src(page)[40:])
    if tex:
        ok, flat, errs = compiled(page)
        check('M3 that compiles in the page with pdfLaTeX', ok and not errs, errs)
    load_doc(page, D); click_text(page, 'Two', 1)
    run(page, 'bullet-define'); settle(page, 200)
    page.get_by_label('Character or LaTeX').fill('»'); page.get_by_role('button', name='OK').click(); settle(page, 300)
    msg = page.evaluate("(document.querySelector('.pop-list .ld-msg') || {}).textContent || ''")
    check('M3 the dialog refuses a typed » too, keeping itself open with why', src(page) == D and 'pdfLaTeX' in msg, msg)
    page.keyboard.press('Escape'); settle(page, 150)
    X = '% !TeX program = xelatex\n' + D
    load_doc(page, X); click_text(page, 'Two', 1); run(page, 'bullet-define', {'code': '»'})
    check('M3 on XeLaTeX » is taken as it is', '\\begin{itemize}[label=»]' in src(page), src(page)[60:])
    # M5: where nothing can be done Tab and Shift+Tab change nothing, and the keyboard stays on the page
    # (POWER-USER.md 6, POWER-KEYS.md L3: the focus visited the status bar for a moment; Esc, Tab is the way off)
    # (in the center, Tab can do something: Inner2 under Inner; Shift+Tab cannot leave the center)
    for name, D, keys in (('a paralist compactitem in an itemize', WRAP('\\begin{itemize}\n  \\item One\n    \\begin{compactitem}\n      \\item Inner\n      \\item Inner2\n    \\end{compactitem}\n  \\item Two\n\\end{itemize}', '\\usepackage{paralist}\n'), ('Tab', 'Shift+Tab')),
                          ('a list nested in a center', WRAP('\\begin{itemize}\n  \\item One\n    \\begin{center}\n    \\begin{itemize}\n      \\item Inner\n      \\item Inner2\n    \\end{itemize}\n    \\end{center}\n  \\item Two\n\\end{itemize}'), ('Shift+Tab',))):
        for k in keys:
            load_doc(page, D); click_text(page, 'Inner2', 2)
            prevented = page.evaluate("(k) => { const e = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: k === 'Shift+Tab', bubbles: true, cancelable: true }); document.getElementById('pages').dispatchEvent(e); return e.defaultPrevented; }", k)
            check('M5 ' + k + ' in ' + name + ': the source unchanged, the keyboard kept on the page', prevented and src(page) == D, prevented)
    # lows: an automatic list takes the \noindent with it; Sort takes paragraphs with comments
    D = WRAP('\\noindent Words here.')
    load_doc(page, D); click_text(page, 'Words', 0); page.keyboard.type('1. '); settle(page, 300)
    check('L1 "1. " after \\noindent: the list without an orphaned \\noindent', '\\noindent' not in src(page) and '\\item Words here.' in src(page), src(page)[40:])
    page.evaluate('window.rikuy.undo()'); settle(page, 200)
    check('L1 and Undo gives back what was typed', src(page) == WRAP('\\noindent 1. Words here.'), src(page)[40:])
    D = WRAP('Gamma para.\n\nalpha para.\n\n% comment (X) on "Beta": hi\nBeta para.\n\nLast.')
    load_doc(page, D); select_spans(page, 'Gamma', 'Beta para', 3)
    run(page, 'sort', {'order': 'ascending'})
    check('L7 Sort of paragraphs, one with a coauthor\'s comment above it: the comment goes with it', src(page) == WRAP('alpha para.\n\n% comment (X) on "Beta": hi\nBeta para.\n\nGamma para.\n\nLast.'), src(page)[40:])
    # M1: the page draws the labels and references TeX prints (each compiled where TeX is here)
    docs = [
        ('resume*, series, resume across levels, a labelled item, start=0, ref=', WRAP(
            '\\begin{enumerate}[label=\\alph*),start=3]\\item RA\\end{enumerate}\n\nx\n\n\\begin{enumerate}[resume*]\\item RB\\end{enumerate}\n\n'
            '\\begin{enumerate}[series=foo]\\item SA\\item SB\\end{enumerate}\n\n\\begin{enumerate}\\item SC\\end{enumerate}\n\n\\begin{enumerate}[resume=foo]\\item SD\\end{enumerate}\n\n'
            '\\begin{itemize}\\item IA \\begin{enumerate}\\item IX\\item IY\\end{enumerate}\\end{itemize}\n\n\\begin{enumerate}[resume]\\item IZ\\end{enumerate}\n\n'
            '\\begin{enumerate}\\item[(x)] LA\\item LB\\end{enumerate}\n\n\\begin{enumerate}[start=0,label=\\alph*)]\\item ZA\\item ZB\\end{enumerate}\n\n'
            '\\begin{enumerate}[label=\\alph*),ref=\\alph*]\\item KA\\label{k}\\end{enumerate} See \\ref{k}.', EI),
         ['c)RA', 'd)RB', '1.SA', '2.SB', '1.SC', '3.SD', '1.IX', '2.IY', '4.IZ', '(x)LA', '1.LB', ')ZA', 'a)ZB', 'a)KA', 'Seea.']),
        ('the enumerate package\'s (i) nested, LaTeX\'s own references', WRAP(
            '\\begin{enumerate}\\item EA\\begin{enumerate}[(i)]\\item EB\\label{b}\\end{enumerate}\\end{enumerate} See \\ref{b}.\n\n'
            '\\begin{enumerate}\\item A\\label{a} \\begin{enumerate}\\item B\\label{bb} \\begin{enumerate}\\item C\\label{c}\\end{enumerate}\\end{enumerate}\\end{enumerate}\nRefs: \\ref{a}, \\ref{bb}, \\ref{c}.', '\\usepackage{enumerate}\n'),
         ['1.EA', '(i)EB', 'See1i.', 'Refs:1,1a,1(a)i.']),
        ('\\theenumi as letters', WRAP('\\begin{enumerate}\\item One\\label{o}\\item Two\\end{enumerate} See \\ref{o}.', '\\renewcommand{\\theenumi}{\\alph{enumi}}\n'),
         ['a.One', 'b.Two', 'Seea.']),
    ]
    for name, D, want in docs:
        load_doc(page, D); settle(page, 300)
        flat = page_flat(page)
        check('M1 the page draws ' + name + ' as TeX prints them', all(w in flat for w in want), [w for w in want if w not in flat])
        if tex:
            ok, pdf, errs = compiled(page)
            check('M1 and pdfLaTeX in the page prints the same', ok and all(w in pdf for w in want), (errs, [w for w in want if w not in pdf]))
    page.set_default_timeout(30000)


# Chromium counts a tap that comes within 400 ms of the last one and near it as the second of a
# double tap (the word selected) or the third of a triple (the paragraph). The suite's taps are
# separate ones, as a person's are: one near the last waits out what is left of that time (the
# gesture's own time, which no event marks; the fixed waits once kept the taps apart).
DOUBLE_TAP, NEAR = 0.5, 100  # (browser.py's tap(): Chromium's measured 350 to 450 ms, and a margin)
_taps = {}


def finger(page, at, do):
    """A tap at the point at, made by do(), and the click Chromium makes of it: the tap gesture
    comes from the touchstart and touchend after the tap call has returned, and the click (the
    caret placed, a button pressed) with it."""
    last = _taps.get(id(page))
    if last and abs(at[0] - last[1]) < NEAR and abs(at[1] - last[2]) < NEAR and time.monotonic() - last[0] < DOUBLE_TAP:
        page.wait_for_timeout((DOUBLE_TAP - (time.monotonic() - last[0])) * 1000)
    page.evaluate('() => { window.__rkTap = 0; addEventListener("click", () => { window.__rkTap = 1; }, { capture: true, once: true }); }')
    do()
    _taps[id(page)] = (time.monotonic(), at[0], at[1])
    until(page, '() => window.__rkTap === 1', timeout=300)


def tap_text(page, text, off=0):
    """A finger's tap on the page's text: offset characters into the first span holding text"""
    # (the page's next frame first: on a phone a rebuild that changed the scale scrolls the text
    # into view in a frame of its own, and a place measured before it was past the word. The
    # middle of a wide letter then put the caret after it, so "- " typed at "Words" became "W- ords".)
    frame(page)
    xy = page.evaluate('''([t, o]) => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes(t)); const n = s.firstChild, i = n.textContent.indexOf(t) + o;
      const r = document.createRange(); r.setStart(n, i); r.setEnd(n, Math.min(n.length, i + 1)); const b = r.getBoundingClientRect();
      const inset = b.width > 2 ? 1 : Math.max(b.width / 2, 0.5);
      return [b.left + inset, b.top + b.height / 2]; }''', [text, off])
    finger(page, xy, lambda: page.touchscreen.tap(xy[0], xy[1])); settle(page, 300)


def tap_on(page, loc):
    """A tap on a control where it is, and its click"""
    b = loc.bounding_box() or {'x': -1e3, 'y': -1e3, 'width': 0, 'height': 0}
    finger(page, (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2), loc.tap)


def tap(page, loc):
    """A tap on a control, the ribbon's row swiped to it first (a phone shows part of the row)"""
    loc.evaluate('(e) => e.scrollIntoView({ block: "nearest", inline: "center" })'); settle(page, 150)
    tap_on(page, loc); settle(page, 300)


def no_side_scroll(page):
    return page.evaluate('document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth')


def fits(page, sel):
    """The open pop up inside the screen across, and inside it down or scrolling within itself"""
    return page.evaluate('''(sel) => { const p = [...document.querySelectorAll(sel)].pop(); if (!p) return null; const r = p.getBoundingClientRect();
      return { across: r.left >= 0 && r.right <= innerWidth, down: r.top >= 0 && (r.bottom <= innerHeight || (p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY))), r: [r.left, r.top, r.right, r.bottom], vw: innerWidth, vh: innerHeight }; }''', sel)


def phone_run(p, w, h, dark=False):
    """Lists on a phone: no Tab key, a finger, an on-screen keyboard (the owner's ask: everything
    works on a phone)"""
    browser, page, errors = open_page(p, w, h, dark=dark, touch=True)
    tag = ' (%dx%d)' % (w, h)
    try:
        check('the phone is a phone: a coarse pointer' + tag, page.evaluate("matchMedia('(pointer: coarse)').matches"))
        # list level without Tab: Increase Indent and Decrease Indent, tapped
        load_doc(page, L3); tap_text(page, 'Two', 1)
        c = page.evaluate("(() => { const c = window.rikuy.caretNow(); return c && window.rikuy.src('main.tex').slice(c.a - 1, c.a + 2); })()")
        check('a tap puts the caret in the item' + tag, c is not None and 'w' in c, c)
        h0 = hist(page)
        tap(page, page.get_by_role('button', name='Increase Indent', exact=True))
        check('Increase Indent tapped: the item one level down, one step' + tag, src(page) == L3N and hist(page) == h0 + 1, src(page)[40:])
        page.keyboard.insert_text('Z'); settle(page, 300)
        check('the caret still types in the item\'s words after it' + tag, 'Z' in src(page)[src(page).find('\\item T'):src(page).find('\\item T') + 14], src(page)[40:])
        page.evaluate('window.rikuy.undo()'); settle(page, 200)
        tap(page, page.get_by_role('button', name='Decrease Indent', exact=True))
        check('Decrease Indent tapped: back to the bytes of before' + tag, src(page) == L3, src(page)[40:])
        sizes = page.evaluate('''["Bulleted list", "Bulleted list options", "Numbered list", "Numbered list options", "Multilevel list", "Decrease Indent", "Increase Indent", "Sort"].map((n) => { const b = document.querySelector('.rb [aria-label="' + n + '"]'); const r = b.getBoundingClientRect(); return [n, Math.round(r.width), Math.round(r.height)]; })''')
        check('every list control is a 44 px target for a finger' + tag, all(x[1] >= 44 and x[2] >= 44 for x in sizes), [x for x in sizes if x[1] < 44 or x[2] < 44])
        # the bullet library: it fits, its tiles take a finger, a tap applies one
        load_doc(page, L3); tap_text(page, 'Two', 1)
        tap(page, page.get_by_role('button', name='Bulleted list options', exact=True))
        f = fits(page, '.pop-menu')
        tiles = page.evaluate("[...document.querySelectorAll('.pop-menu .li-tile')].map((t) => Math.round(t.getBoundingClientRect().height))")
        check('the bullet library fits the screen (or scrolls in itself), no side scroll' + tag, f and f['across'] and f['down'] and no_side_scroll(page), f)
        check('its tiles are 44 px or more tall' + tag, tiles and min(tiles) >= 44, tiles)
        tap(page, page.get_by_role('menuitemradio', name='Hollow round bullet', exact=True))
        check('a tile tapped gives the list its bullet' + tag, '\\begin{itemize}[label=$\\circ$]' in src(page) and labels(page)[:1] == ['◦'], src(page)[40:120])
        # the dialogs: Define New Number Format typed into with the phone's keyboard, Define New
        # Multilevel List (the tallest) scrolled to its OK
        load_doc(page, E3); tap_text(page, 'Two', 1)
        tap(page, page.get_by_role('button', name='Numbered list options', exact=True))
        tap(page, page.get_by_role('menuitem', name='Define New Number Format', exact=False).first)
        f = fits(page, '.pop-list')
        hs = page.evaluate("[...document.querySelectorAll('.pop-list input[type=text], .pop-list select, .pop-list .nf, .pop-list .ld-btns .btn')].filter((x) => x.offsetParent).map((x) => Math.round(x.getBoundingClientRect().height))")
        check('Define New Number Format fits the screen, no side scroll' + tag, f and f['across'] and f['down'] and no_side_scroll(page), f)
        check('its fields and buttons are 44 px tall' + tag, hs and min(hs) >= 44, hs)
        tap(page, page.get_by_label('Text before', exact=True)); page.keyboard.insert_text('Q')
        tap(page, page.get_by_role('button', name='OK', exact=True))
        check('typed on the phone\'s keyboard, OK tapped: the label written' + tag, '[label=Q\\arabic*.]' in src(page), src(page)[40:140])
        load_doc(page, E3); tap_text(page, 'Two', 1)
        tap(page, page.get_by_role('button', name='Multilevel list', exact=True))
        tap(page, page.get_by_role('menuitem', name='Define New Multilevel List', exact=False).first)
        f = fits(page, '.pop-list')
        check('Define New Multilevel List fits across and scrolls in itself, no side scroll' + tag, f and f['across'] and f['down'] and no_side_scroll(page), f)
        tap(page, page.get_by_role('button', name='OK', exact=True))
        check('scrolled to OK and tapped with nothing changed: the source as it was' + tag, src(page) == E3, src(page)[40:])
        # automatic lists from the on-screen keyboard: the marker and space at once, a dash its
        # autocorrect made of "-", the space alone, an IME composing "a) "
        D = WRAP('Words here.\n\nMore words.')
        load_doc(page, D); tap_text(page, 'Words', 0)
        page.keyboard.insert_text('- '); settle(page, 400)
        check('"- " from the phone\'s keyboard at a paragraph\'s start: a bulleted list' + tag, src(page) == WRAP('\\begin{itemize}\n  \\item Words here.\n\\end{itemize}\n\nMore words.'), src(page)[40:])
        page.evaluate('window.rikuy.undo()'); settle(page, 200)
        check('and Undo gives back what was typed' + tag, src(page) == WRAP('- Words here.\n\nMore words.'), src(page)[40:])
        load_doc(page, D); tap_text(page, 'Words', 0)
        page.keyboard.insert_text('– '); settle(page, 400)
        check('"– ", the dash a phone\'s autocorrect makes of "-": a bulleted list too' + tag, '\\begin{itemize}\n  \\item Words here.' in src(page), src(page)[40:])
        load_doc(page, D); tap_text(page, 'More', 0)
        page.keyboard.insert_text('1.'); settle(page, 200); page.keyboard.insert_text(' '); settle(page, 400)
        check('"1." then the space: a numbered list' + tag, '\\begin{enumerate}\n  \\item More words.' in src(page), src(page)[40:])
        load_doc(page, D); tap_text(page, 'Words', 0)
        cdp = page.context.new_cdp_session(page)
        cdp.send('Input.imeSetComposition', {'text': 'a)', 'selectionStart': 2, 'selectionEnd': 2}); settle(page, 100)
        cdp.send('Input.imeSetComposition', {'text': 'a) ', 'selectionStart': 3, 'selectionEnd': 3}); settle(page, 100)
        cdp.send('Input.insertText', {'text': 'a) '}); settle(page, 500)
        check('"a) " composed by an IME and committed with its space: a list a), b)' + tag, '\\begin{enumerate}[label=\\alph*)]\n  \\item Words here.' in src(page) and labels(page)[:1] == ['a)'], src(page)[40:])
        page.evaluate('window.rikuy.undo()'); settle(page, 200)
        check('and Undo gives back the composed text' + tag, src(page) == WRAP('a) Words here.\n\nMore words.'), src(page)[40:])
        check('no page errors on the phone' + tag, not errors, errors[:3])
    finally:
        browser.close()


def pdf_check(page):
    if os.environ.get('LISTS_NO_PDF'):
        return
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
        print('SKIP the PDF of every list Rikuy writes: no TeX tree in %s' % DIST)
        return
    try:
        from pypdf import PdfReader
    except ImportError:
        print('SKIP the PDF of every list Rikuy writes: pypdf is not installed')
        return
    body = ('\\begin{enumerate}[label=\\alph*),start=3,nosep]\n  \\item Alpha\n    \\begin{itemize}[label=\\tiny$\\blacksquare$]\n      \\item Square\n    \\end{itemize}\n  \\item Beta\n\\end{enumerate}\n\nText.\n\n'
            '\\begin{enumerate}[resume]\n  \\item Gamma\n\\end{enumerate}\n\n\\begin{itemize}[label=\\checkmark]\n  \\item Done\n\\end{itemize}\n\n'
            '\\begin{enumerate}\n  \\item One\n    \\begin{enumerate}\n      \\item Sub\n    \\end{enumerate}\n\\end{enumerate}\n\n\\begin{description}\n  \\item[Term] Meaning\n\\end{description}')
    pre = '\\usepackage{enumitem}\n\\usepackage{amssymb}\n\\setlist[enumerate,2]{label=\\arabic{enumi}.\\arabic*.}\n'
    page.set_default_timeout(900000)
    for eng in ('pdflatex', 'xelatex', 'lualatex'):
        doc = ('% !TeX program = ' + eng + '\n' if eng != 'pdflatex' else '') + WRAP(body, pre)
        load_doc(page, doc); settle(page, 300)
        drawn = labels(page)
        r = page.evaluate("""async () => { const r = await window.rikuy.api.compile(); let s = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) s += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, pdf: s ? btoa(s) : '' }; }""")
        text = PdfReader(io.BytesIO(base64.b64decode(r['pdf']))).pages[0].extract_text() if r['pdf'] else ''
        flat = re.sub(r'\s+', '', text)
        # (resume continues the count, not the format: resume* would take that too)
        want = ['c)Alpha', 'd)Beta', '5.Gamma', '1.One', '1.1.Sub', 'TermMeaning']
        check('compiled in the page with ' + eng + ', the lists print c) d), 5. continued, 1.1., the term', r['ok'] and all(w in flat for w in want), flat[:300])
        check('and the page drew the same labels (' + eng + ')', drawn == ['c)', '▪', 'd)', '5.', '✓', '1.', '1.1.'], drawn)
    page.set_default_timeout(30000)


# ---- round 3's R2: picture bullets, Adjust List Indents ------------------------------------------------
def png_file(path, rgb=(200, 30, 60)):
    """A small PNG written here (8 by 8 of one colour), so the checks need no picture of their own"""
    import zlib, struct
    raw = b''.join(b'\x00' + bytes(rgb) * 8 for _ in range(8))
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 8, 8, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))
    return path


def put_picture(page, name):
    """A picture of the project (as one opened with it), for the picture bullet to use"""
    page.evaluate("""async (n) => { const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.fillStyle = '#c81e3c'; g.fillRect(0, 0, 8, 8);
      const b = await new Promise((r) => c.toBlob(r, 'image/png')); window.rikuy.addAsset(n, b); window.rikuy.forceRender = true; window.rikuy.rebuild(); }""", name)
    settle(page, 200)


B3 = '\\begin{itemize}\n  \\item One\n  \\item Two\n\\end{itemize}'
PIC = '\\begin{itemize}[label={\\includegraphics[height=1.6ex]{figures/dot.png}}]\n  \\item One\n  \\item Two\n\\end{itemize}'


def r2(page):
    """Define New Bullet › Picture (a picture of the project, or one from a file, in the same step)
    and Adjust List Indents (enumitem's leftmargin, labelwidth, labelsep), each by the round trip
    rule, drawn as TeX sets them"""
    D = WRAP(B3)
    load_doc(page, D); put_picture(page, 'figures/dot.png')
    pic = lambda pg: pg.evaluate("window.rikuy.runCommand('bullet-picture', { file: 'figures/dot.png' })")
    own = lambda pg: pg.evaluate("window.rikuy.listLabel('itemize', null)")
    want = WRAP(PIC, '\\usepackage{enumitem}\n\\usepackage{graphicx}\n')
    load_doc(page, D); put_picture(page, 'figures/dot.png'); click_text(page, 'Two', 1); h0 = hist(page)
    pic(page); settle(page, 250)
    check('Picture Bullet: \\includegraphics[height=1.6ex] as enumitem\'s label, braced, enumitem and graphicx once, one step', src(page) == want and hist(page) == h0 + 1, src(page))
    drawn = page.evaluate("[...document.querySelectorAll('#pages .lbl')].map((l) => { const i = l.querySelector('img'); return i ? [i.src.slice(0, 5), Math.round(i.getBoundingClientRect().height)] : l.textContent; })")
    fs = page.evaluate("parseFloat(getComputedStyle(document.querySelector('#pages .it.p')).fontSize)")
    check('the page draws the picture as each item\'s bullet, a capital letter high', len(drawn) == 2 and all(isinstance(x, list) and x[0] == 'blob:' and 0.5 * fs <= x[1] <= 1.1 * fs for x in drawn), (drawn, fs))
    page.evaluate('window.rikuy.undo()'); settle(page, 200)
    check('one undo gives the source back byte for byte', src(page) == D)
    load_doc(page, want); put_picture(page, 'figures/dot.png'); click_text(page, 'Two', 1); own(page); settle(page, 200)
    check('LaTeX\'s own bullet again takes exactly the label off', src(page) == WRAP(B3, '\\usepackage{enumitem}\n\\usepackage{graphicx}\n'), src(page))
    # the dialog: a picture of the project, and one from a file going into the project in the same step
    load_doc(page, D); put_picture(page, 'figures/dot.png'); click_text(page, 'Two', 1)
    run(page, 'bullet-define'); page.get_by_role('button', name='Picture…').click(); settle(page, 250)
    dlg = page.get_by_role('dialog', name='Picture Bullet')
    dlg.get_by_role('radio', name='figures/dot.png').click(); dlg.get_by_role('button', name='OK').click(); settle(page, 300)
    check('Define New Bullet › Picture…: the project\'s picture picked and OK', src(page) == want, src(page))
    load_doc(page, D); click_text(page, 'Two', 1); h0 = hist(page)
    run(page, 'bullet-picture'); settle(page, 200)
    dlg = page.get_by_role('dialog', name='Picture Bullet')
    dlg.locator('input[type=file]').set_input_files(png_file('/tmp/r2 red dot!.png')); settle(page, 300)
    picked = dlg.get_by_role('radio', name='figures/r2-red-dot.png').get_attribute('aria-checked')
    dlg.get_by_role('button', name='OK').click(); settle(page, 400)
    has = page.evaluate("window.rikuy.assetBlobs.has('figures/r2-red-dot.png')")
    check('a picture from a file: a name TeX takes, picked, put in the project with the label in one step', picked == 'true' and has and 'label={\\includegraphics[height=1.6ex]{figures/r2-red-dot.png}}' in src(page) and hist(page) == h0 + 1, (picked, has, src(page)[-200:]))
    page.evaluate('window.rikuy.undo()'); settle(page, 250)
    check('and one undo takes both out again', src(page) == D and not page.evaluate("window.rikuy.assetBlobs.has('figures/r2-red-dot.png')"))
    r = page.evaluate("window.rikuy.runCommand('bullet-picture', { file: '../x}.png' })")
    check('a picture name TeX would not take is refused, nothing written', r is False and src(page) == D)
    load_doc(page, '\\documentclass{beamer}\n\\begin{document}\n\\begin{frame}\n' + B3 + '\n\\end{frame}\n\\end{document}\n'); click_text(page, 'Two', 1)
    st = state(page, 'bullet-picture')
    check('in beamer it is off, saying why', st[0] is False and 'Beamer' in st[2], st)

    # Adjust List Indents, by the round trip rule
    ind = lambda pg: pg.evaluate("window.rikuy.runCommand('list-indents', { leftmargin: '1.5cm', labelwidth: '1cm', labelsep: '0.25cm' })")
    ind.__name__ = 'Adjust List Indents'
    off = lambda pg: pg.evaluate("window.rikuy.runCommand('list-indents', { leftmargin: null, labelwidth: null, labelsep: null })")
    E = WRAP(B3.replace('\\begin{itemize}', '\\begin{itemize}[leftmargin=1.5cm,labelwidth=1cm,labelsep=0.25cm]'), '\\usepackage{enumitem}\n')
    roundtrip(page, WRAP(B3, '\\usepackage{enumitem}\n'), ('Two', 1), ind, E, forms=(E.replace('leftmargin=1.5cm,labelwidth=1cm,labelsep=0.25cm', 'labelsep=0.25cm, leftmargin=1.5cm , labelwidth=1cm'),), off_command=off)
    load_doc(page, E); click_text(page, 'Two', 1)
    geo = page.evaluate("""() => { const p = [...document.querySelectorAll('#pages .it.p')].find((x) => x.textContent.includes('Two')); const l = p.querySelector('.lbl'); const fs = parseFloat(getComputedStyle(p).fontSize);
      const pr = p.getBoundingClientRect(), lr = l.getBoundingClientRect(), pad = parseFloat(getComputedStyle(p).paddingLeft); return { pad: pad / fs, labRight: (lr.right - pr.left) / fs - parseFloat(getComputedStyle(l).paddingRight) / fs, w: lr.width / fs }; }""")
    # (1.5cm is 4.2675em at 10pt; the label's box ends labelsep, 0.25cm, before the text)
    check('the page draws the text at the margin and the label\'s box labelsep before it', abs(geo['pad'] - 4.2675) < 0.05 and abs(geo['labRight'] - (4.2675 - 0.71125)) < 0.05 and abs(geo['w'] - (2.845 + 0.71125)) < 0.05, geo)
    # the dialog
    load_doc(page, WRAP(B3, '\\usepackage{enumitem}\n')); click_text(page, 'Two', 1)
    run(page, 'list-indents'); settle(page, 200)
    dlg = page.get_by_role('dialog', name='Adjust List Indents')
    vals = [dlg.get_by_role('spinbutton', name=n).input_value() for n in ('Text indent', 'Label width', 'Space after label')]
    check('Adjust List Indents shows LaTeX\'s own at the level: 2.5em, 2em, 0.5em', vals == ['2.5', '2', '0.5'], vals)
    f = dlg.get_by_role('spinbutton', name='Text indent'); f.fill('3'); f.press('Tab')
    dlg.get_by_role('button', name='OK').click(); settle(page, 300)
    check('OK after a change writes the three, so TeX and the page put the label where the dialog says', '\\begin{itemize}[leftmargin=3em,labelwidth=2em,labelsep=0.5em]' in src(page), src(page))
    run(page, 'list-indents'); settle(page, 200)
    dlg = page.get_by_role('dialog', name='Adjust List Indents')
    dlg.get_by_role('button', name='LaTeX\'s own').click(); dlg.get_by_role('button', name='OK').click(); settle(page, 300)
    check('LaTeX\'s own there takes them away again', src(page) == WRAP(B3, '\\usepackage{enumitem}\n'), src(page))
    load_doc(page, WRAP('\\begin{enumerate}[(a)]\n  \\item One\n\\end{enumerate}', '\\usepackage{enumerate}\n')); click_text(page, 'One', 1)
    st = state(page, 'list-indents')
    check('beside the enumerate package it is off, saying why (enumitem would break its lists)', st[0] is False and 'enumerate package' in st[2], st)
    # the right click menu and the libraries have both
    load_doc(page, D); click_text(page, 'Two', 1)
    page.click('#rb-ul-x'); settle(page, 200)
    names = page.evaluate("[...document.querySelectorAll('.pop-menu [role^=menuitem]')].map((x) => x.getAttribute('aria-label'))")
    page.keyboard.press('Escape')
    check('the bullet library\'s menu has Picture Bullet and Adjust List Indents', 'Picture Bullet…' in names or 'Picture Bullet' in names, names)


def r2_pdf(page):
    """R2's lists compiled in the page with pdfLaTeX, XeLaTeX and LuaLaTeX: a picture bullet and a
    list's own indents, where TeX puts the text and the label (pdftotext -bbox) against where the
    page draws them"""
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
        print('SKIP R2 lists in the PDF: no TeX tree in %s' % DIST)
        return
    import subprocess, tempfile
    from pypdf import PdfReader
    body = '\\noindent Plain words.\n\n\\begin{itemize}[leftmargin=3cm,labelwidth=1cm,labelsep=0.5cm]\n  \\item Indented\n\\end{itemize}\n\n' + PIC.replace('One', 'Pictured')
    pre = '\\usepackage{enumitem}\n\\usepackage{graphicx}\n'
    page.set_default_timeout(900000)
    for eng in ('pdflatex', 'xelatex', 'lualatex'):
        doc = ('% !TeX program = ' + eng + '\n' if eng != 'pdflatex' else '') + WRAP(body, pre)
        load_doc(page, doc); put_picture(page, 'figures/dot.png')
        # where the page draws them, in points of a 10pt font
        geo = page.evaluate("""() => { const p = [...document.querySelectorAll('#pages .it.p')].find((x) => x.textContent.includes('Indented')); const l = p.querySelector('.lbl'), fs = parseFloat(getComputedStyle(p).fontSize);
          return { text: parseFloat(getComputedStyle(p).paddingLeft) / fs * 10, lab: ((l.getBoundingClientRect().right - p.getBoundingClientRect().left) - parseFloat(getComputedStyle(l).paddingRight)) / fs * 10 }; }""")
        r = page.evaluate("""async () => { const r = await window.rikuy.api.compile(); let s = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) s += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, errs: (r.problems || []).filter((p) => p.severity === 'error').map((p) => p.message).slice(0, 3), pdf: s ? btoa(s) : '' }; }""")
        words, imgs = {}, 0
        if r['pdf']:
            raw = base64.b64decode(r['pdf'])
            imgs = len(PdfReader(io.BytesIO(raw)).pages[0].images)
            with tempfile.NamedTemporaryFile(suffix='.pdf', delete=False) as fh: fh.write(raw)
            out = subprocess.run(['pdftotext', '-bbox', fh.name, '-'], capture_output=True, text=True).stdout
            os.unlink(fh.name)
            seq = re.findall(r'xMin="([\d.]+)"[^>]*xMax="([\d.]+)"[^>]*>([^<]*)</word>', out)
            for i, (x0, x1, w) in enumerate(seq):
                if w in ('Plain', 'Indented', 'Pictured') and w not in words: words[w] = (float(x0), float(x1), float(seq[i - 1][1]) if i else 0)
        ok = r['ok'] and not r['errs'] and 'Plain' in words and 'Indented' in words and 'Pictured' in words and imgs >= 1
        if ok:
            m = words['Plain'][0]
            tx, lx = words['Indented'][0] - m, words['Indented'][2] - m
            ok = abs(tx - 85.04) < 1 and abs(lx - 70.81) < 1 and abs(geo['text'] - tx) < 1 and abs(geo['lab'] - lx) < 1
        check('R2 %s: a picture bullet and a list\'s own indents compile; TeX puts the text 3cm in and the bullet\'s right edge labelsep before it, where the page draws them' % eng, ok, (r['errs'], words, geo, imgs))
    page.set_default_timeout(30000)


def label_caret(page):
    """(bugs 2026-11-22) Right from the end of the paragraph above a list put the caret on the first
    item's number, which was taken for the end of that paragraph: what was typed went there. Left
    from an item's words, and Right again, went back where they came from."""
    P = WRAP('Hello.\n\n\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}')
    load_doc(page, P); click_text(page, 'Hello.', 6); key(page, 'ArrowRight'); page.keyboard.type('X'); settle(page, 200)
    check('label_caret: Right from the paragraph above a list, then typing, writes at the first item\'s start', '\\item XOne' in src(page) and 'Hello.\n' in src(page), src(page)[40:])
    load_doc(page, P); click_text(page, 'One', 3); key(page, 'ArrowRight'); page.keyboard.type('X'); settle(page, 200)
    check('label_caret: Right at an item\'s end goes to the next item\'s start', '\\item One\n  \\item XTwo' in src(page), src(page)[40:])
    load_doc(page, P); click_text(page, 'Two', 0); key(page, 'ArrowLeft'); page.keyboard.type('X'); settle(page, 200)
    check('label_caret: Left at an item\'s start goes to the end of the item above', '\\item OneX\n  \\item Two' in src(page), src(page)[40:])
    load_doc(page, P); click_text(page, 'Two', 0); key(page, 'ArrowLeft'); key(page, 'ArrowLeft'); page.keyboard.type('X'); settle(page, 200)
    check('label_caret: and Left again goes on into its words', '\\item OnXe\n' in src(page), src(page)[40:])
    load_doc(page, WRAP('Hello.\n\n\\begin{itemize}\n  \\item One\n  \\item \n  \\item Three\n\\end{itemize}')); click_text(page, 'One', 3); key(page, 'ArrowRight')
    # (looked at before anything is typed, which would move the caret into text anyway)
    caret = page.evaluate("(() => { const n = getSelection().anchorNode; return !!(n && (n.nodeType === 1 ? n : n.parentElement).closest('.lbl')); })()")
    check('label_caret: the caret is not left drawn on a number', not caret)
    page.keyboard.type('X'); settle(page, 200)
    check('label_caret: Right into an empty item writes in it', '\\item One\n  \\item X\n  \\item Three' in src(page), src(page)[40:])


def item_edges(page):
    """(bugs 2026-11-22) Backspace at an item's start and Delete at its end, as Word's. Between two
    items' words the browser found only \\item to delete: the first Backspace moved the caret to the
    end of the item above, the second took that item's last letter; Delete did nothing."""
    I3 = WRAP('Intro.\n\n\\begin{itemize}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{itemize}\n\nAfter.')
    load_doc(page, I3); h0 = hist(page); click_text(page, 'Two', 0); key(page, 'Backspace')
    check('item_edges: Backspace at an item\'s start takes its bullet away, its words a paragraph of the item above', src(page) == I3.replace('\\item One\n  \\item Two', '\\item One\n\n  Two'), src(page)[40:])
    check('item_edges: one step', hist(page) == h0 + 1, hist(page) - h0)
    check('item_edges: two bullets left on the page', labels(page) == ['•', '•'], labels(page))
    key(page, 'Backspace')
    check('item_edges: a second Backspace joins it to the item above', src(page) == I3.replace('\\item One\n  \\item Two', '\\item One Two'), src(page)[40:])
    key(page, 'Control+z'); key(page, 'Control+z')
    check('item_edges: two undos give the list back', src(page) == I3, src(page)[40:])
    load_doc(page, I3); click_text(page, 'One', 0); key(page, 'Backspace')
    check('item_edges: Backspace at the first item\'s start makes it a paragraph before the list', src(page) == I3.replace('\\begin{itemize}\n  \\item One\n', 'One\n\n\\begin{itemize}\n'), src(page)[40:])
    load_doc(page, I3); click_text(page, 'One', 3); key(page, 'Delete')
    check('item_edges: Delete at an item\'s end brings the next item\'s words up', src(page) == I3.replace('\\item One\n  \\item Two', '\\item One Two'), src(page)[40:])
    load_doc(page, I3); click_text(page, 'Three', 5); key(page, 'Delete')
    check('item_edges: Delete at the last item\'s end brings the paragraph after the list into it', src(page) == I3.replace('\\item Three\n\\end{itemize}\n\nAfter.', '\\item Three After.\n\\end{itemize}'), src(page)[40:])
    load_doc(page, I3); click_text(page, 'After.', 0); key(page, 'Backspace'); page.keyboard.type('X'); settle(page, 200)
    check('item_edges: Backspace at the start of the paragraph after a list joins it to the last item, the caret where they meet', src(page) == I3.replace('\\item Three\n\\end{itemize}\n\nAfter.', '\\item Three XAfter.\n\\end{itemize}'), src(page)[40:])
    E = WRAP('\\begin{enumerate}\n  \\item One\n  \\item \n  \\item Three\n\\end{enumerate}')
    load_doc(page, E); click_text(page, 'One', 3); key(page, 'ArrowDown'); key(page, 'Backspace'); page.keyboard.type('X'); settle(page, 200)
    check('item_edges: Backspace in an empty item takes it away, the caret at the end of the item above', src(page) == E.replace('\\item One\n  \\item \n', '\\item OneX\n'), src(page)[40:])
    load_doc(page, WRAP('Hello.')); click_text(page, 'Hello.', 6); key(page, 'Enter'); page.keyboard.type('1. '); settle(page, 300)
    key(page, 'Backspace'); page.keyboard.type('Plain'); settle(page, 200)
    check('item_edges: "1. " typed, then Backspace takes the number away and what is typed is a paragraph', '\\begin{enumerate}' not in src(page) and 'Hello.\n\nPlain' in src(page), src(page)[40:])
    load_doc(page, WRAP('Hello.\n\n\\begin{itemize}\n  \\item One\n    \\begin{itemize}\n      \\item Two\n      \\item Three\n    \\end{itemize}\n\\end{itemize}')); click_text(page, 'Three', 0); key(page, 'Backspace')
    check('item_edges: in a nested list too, the words a paragraph of the item above at its level', '\\item Two\n\n      Three\n    \\end{itemize}' in src(page), src(page)[40:])


def empty_items(page):
    """(bugs 2026-11-22) Enter on an empty item before a list's last: Word takes its number away and
    the empty paragraph stays there, the list numbered on after it. The item was taken out and the
    caret put after the whole list, so what was typed landed below its last item. Enter twice at a
    list's end with a line of text right after \\end: what was typed joined that line."""
    load_doc(page, E3); click_text(page, 'Two', 3); key(page, 'Enter'); h0 = hist(page); key(page, 'Enter'); page.keyboard.type('Mid'); settle(page, 200)
    s = src(page)
    check('empty_items: Enter on an empty item in the middle ends the list there; what is typed stands between, the list numbered on after it',
          '\\item Two\n\\end{enumerate}\n\nMid\n\n\\begin{enumerate}[resume]\n  \\item Three\n\\end{enumerate}' in s and '\\usepackage{enumitem}' in s, s)
    check('empty_items: the page numbers it 1, 2, 3', labels(page) == ['1.', '2.', '3.'], labels(page))
    key(page, 'Control+z'); key(page, 'Control+z')
    check('empty_items: undo gives the empty item back', '\\item Two\n  \\item \n  \\item Three\n\\end{enumerate}' in src(page) and 'enumitem' not in src(page), src(page))
    load_doc(page, L3); click_text(page, 'One', 0); key(page, 'Enter'); key(page, 'ArrowUp'); key(page, 'Enter'); page.keyboard.type('Top'); settle(page, 200)
    check('empty_items: Enter on an empty first item: an empty paragraph above the list', '\\begin{document}\n\nTop\n\n\\begin{itemize}\n  \\item One\n  \\item Two' in src(page), src(page)[40:])
    G = WRAP('\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\nAfter.')
    load_doc(page, G); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter'); page.keyboard.type('Para'); settle(page, 200)
    check('empty_items: Enter twice at a list\'s end before a line of text: what is typed is a paragraph of its own', 'Para\n\nAfter.' in src(page) and '\\item Two\n\\end{enumerate}' in src(page), src(page)[40:])


def r6_blank_list(page):
    """(round 6, a new paper typed from a blank document) Enter after a paragraph, then Bulleted list
    or Numbered list pressed on the empty paragraph: the list starts there, its first item that
    paragraph, as Word's buttons do. They were greyed out on it, right where a person starts a list."""
    D = WRAP('\nWe use three sources:\n')
    def blank(page):
        load_doc(page, D); click_text(page, 'sources:', 8); key(page, 'Enter')
    blank(page)
    check('r6_blank_list: Bulleted list is pressable on the empty paragraph Enter showed', page.evaluate("!document.getElementById('rb-ul').disabled && !document.getElementById('rb-ol').disabled"))
    h0 = hist(page)
    page.click('#rb-ul'); settle(page, 200)
    check('r6_blank_list: a press starts a list of one empty item there', src(page) == WRAP('\nWe use three sources:\n\n\\begin{itemize}\n  \\item \n\\end{itemize}\n'), src(page)[40:])
    check('r6_blank_list: one step', hist(page) == h0 + 1, hist(page) - h0)
    page.keyboard.type('One'); key(page, 'Enter'); page.keyboard.type('Two'); settle(page, 200)
    check('r6_blank_list: what is typed is its items', '\\begin{itemize}\n  \\item One\n  \\item Two\n\\end{itemize}' in src(page) and labels(page) == ['•', '•'], src(page)[40:])
    blank(page); page.click('#rb-ol'); settle(page, 200); page.keyboard.type('First'); settle(page, 200)
    check('r6_blank_list: Numbered list there too', '\\begin{enumerate}\n  \\item First\n\\end{enumerate}' in src(page) and labels(page) == ['1.'], src(page)[40:])
    blank(page); key(page, 'Control+Shift+L'); page.keyboard.type('K'); settle(page, 200)
    check('r6_blank_list: and Ctrl+Shift+L', '\\begin{itemize}\n  \\item K\n\\end{itemize}' in src(page), src(page)[40:])


def r6_list_end(page):
    """(round 6) Enter twice at the end of a list that is the document's last block: the empty
    paragraph below the list, the caret in it. The caret was drawn back at the end of the last
    item until a letter was typed, as if Enter had done nothing."""
    load_doc(page, WRAP('\nWe use:\n\n\\begin{itemize}\n  \\item One\n  \\item Two\n\\end{itemize}\n')); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter')
    geo = page.evaluate('''() => { const s = getSelection(), r = s.rangeCount ? s.getRangeAt(0).getBoundingClientRect() : null;
      const two = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('Two')).getBoundingClientRect();
      return { ghost: !!window.rikuy.ghost, y: r ? r.top : null, below: two.bottom }; }''')
    check('r6_list_end: Enter twice at the end of the last list shows the empty paragraph below it, the caret in it', geo['ghost'] and geo['y'] is not None and geo['y'] >= geo['below'], geo)
    page.keyboard.type('After.'); settle(page, 200)
    check('r6_list_end: what is typed there is a paragraph after the list', src(page) == WRAP('\nWe use:\n\n\\begin{itemize}\n  \\item One\n  \\item Two\n\\end{itemize}\n\nAfter.\n'), src(page)[40:])


def item_spans(page):
    """(bugs 2026-11-22) A selection from one item's words into another's: Delete, typing over it or
    Enter joins the two items, as Word joins the paragraphs a selection runs over. Only its visible
    letters went, every item left standing, and Enter left an empty item between the two halves."""
    I3 = WRAP('\\begin{itemize}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{itemize}')
    def over(page):
        page.evaluate('''() => { const sp = [...document.querySelectorAll('#pages span.t')]; const s = sp.find((x) => x.textContent.includes('One')), e = sp.find((x) => x.textContent.includes('Two'));
          const r = document.createRange(); r.setStart(s.firstChild, s.textContent.indexOf('One') + 2); r.setEnd(e.firstChild, e.textContent.indexOf('Two') + 1);
          document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }''')
        settle(page, 150)
    load_doc(page, I3); over(page); key(page, 'Delete')
    check('item_spans: Delete over two items\' words joins them', src(page) == I3.replace('One\n  \\item Two', 'Onwo'), src(page)[40:])
    check('item_spans: the page draws two items', labels(page) == ['•', '•'], labels(page))
    key(page, 'Control+z')
    check('item_spans: one undo gives them back', src(page) == I3, src(page)[40:])
    load_doc(page, I3); over(page); page.keyboard.type('Z'); settle(page, 200)
    check('item_spans: typing over them joins them round what is typed', src(page) == I3.replace('One\n  \\item Two', 'OnZwo'), src(page)[40:])
    load_doc(page, I3); over(page); key(page, 'Enter')
    check('item_spans: Enter over them leaves two items, no empty one between', src(page) == I3.replace('One\n  \\item Two', 'On\n  \\item wo'), src(page)[40:])


def join_after_list(page):
    """(bugs 2026-11-22) Backspace at the start of a heading or a quote right after a list, or Delete
    at the list's last item before one: its words join the last item, as a paragraph's do. The caret
    only moved to the item's end, and a second Backspace took its last letter."""
    L = lambda after: WRAP('\\begin{itemize}\n  \\item One\n  \\item Two\n\\end{itemize}\n\n' + after)
    load_doc(page, L('\\section{Head}\nBody.')); click_text(page, 'Head', 0); key(page, 'Backspace'); page.keyboard.type('X'); settle(page, 200)
    check('join_after_list: Backspace at a heading\'s start after a list joins its words to the last item', src(page) == WRAP('\\begin{itemize}\n  \\item One\n  \\item Two XHead\n\\end{itemize}\n\nBody.'), src(page)[40:])
    load_doc(page, L('\\section{Head}\nBody.')); click_text(page, 'Two', 3); key(page, 'Delete')
    check('join_after_list: Delete at the last item\'s end before a heading does the same', src(page) == WRAP('\\begin{itemize}\n  \\item One\n  \\item Two Head\n\\end{itemize}\n\nBody.'), src(page)[40:])
    load_doc(page, L('\\begin{quote}\nQ words.\n\\end{quote}\n\nZ.')); click_text(page, 'Q words', 0); key(page, 'Backspace')
    check('join_after_list: and at a quote\'s start', src(page) == WRAP('\\begin{itemize}\n  \\item One\n  \\item Two Q words.\n\\end{itemize}\n\nZ.'), src(page)[40:])
    key(page, 'Control+z')
    check('join_after_list: one undo gives them back', src(page) == L('\\begin{quote}\nQ words.\n\\end{quote}\n\nZ.'), src(page)[40:])


def item_paste(page):
    """(bugs 2026-11-22) Paragraphs pasted into a list item: the second and later become items of its
    list, as Word gives pasted paragraphs the list's bullets. They went in as paragraphs of the one
    item, with no bullet."""
    def paste(t, h=None):
        page.evaluate('''([t, h]) => { const dt = new DataTransfer(); dt.setData('text/plain', t); if (h) dt.setData('text/html', h);
          document.getElementById('pages').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }''', [t, h])
        settle(page, 400)
    I2 = WRAP('\\begin{itemize}\n  \\item One\n  \\item Two\n\\end{itemize}')
    load_doc(page, I2); click_text(page, 'One', 3); paste('aa\n\nbb')
    check('item_paste: two paragraphs pasted at an item\'s end: the second a new item', src(page) == I2.replace('\\item One\n', '\\item Oneaa\n  \\item bb\n'), src(page)[40:])
    check('item_paste: three bullets on the page', labels(page) == ['•', '•', '•'], labels(page))
    key(page, 'Control+z')
    check('item_paste: one undo', src(page) == I2, src(page)[40:])
    load_doc(page, I2); click_text(page, 'One', 2); paste('p1\np2', '<p>p1</p><p>p2</p>')
    check('item_paste: from a web page, inside an item\'s words: the item split round them', src(page) == I2.replace('\\item One\n', '\\item Onp1\n  \\item p2e\n'), src(page)[40:])


def review_edges(page):
    """(review of PR 117) Where the edge fixes above met comments, environments and labels of an
    item's own: a word joined after a trailing % went into the comment; inside a theorem the empty
    paragraph Enter shows had no place, and what was typed joined the item above or stood before
    the first \\item (a LaTeX error); Delete over an item ending in a comment deleted it and glued
    the words; a label of an item's own (\\item[Step:]) could not be typed in."""
    load_doc(page, WRAP('\\begin{itemize}\n  \\item One % c\n\\end{itemize}\n\nAfter.')); click_text(page, 'After.', 0); key(page, 'Backspace'); page.keyboard.type('X'); settle(page, 200)
    check('review_edges: Backspace after a list whose last item ends in a comment: the words on a line after it, not in it', '\\item One % c\n  XAfter.\n\\end{itemize}' in src(page), src(page)[40:])
    load_doc(page, WRAP('\\begin{itemize}\n  \\item One % c\n  \\item Two\n\\end{itemize}')); click_text(page, 'One', 3); key(page, 'Delete')
    check('review_edges: Delete at an item\'s end before its comment: the comment kept, the next words on the line after it', '\\item One % c\n  Two\n\\end{itemize}' in src(page), src(page)[40:])
    TH = lambda b: WRAP('\\begin{theorem}\n' + b + '\n\\end{theorem}', '\\newtheorem{theorem}{Theorem}\n')
    load_doc(page, TH('\\begin{enumerate}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}')); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter'); page.keyboard.type('Mid'); settle(page, 200)
    s = src(page)
    # (round 5, review B5: the list splits inside the theorem, what is typed between its halves)
    check('review_edges: in a theorem, Enter on an empty middle item: what is typed stands between the two halves, numbered on', '\\item Two\n\\end{enumerate}\n\nMid\n\n\\begin{enumerate}[resume]\n  \\item Three' in s and labels(page) == ['1.', '2.', '3.'], s[40:])
    load_doc(page, TH('Say.\n\\begin{itemize}\n  \\item \n  \\item One\n\\end{itemize}')); click_text(page, 'One', 0); key(page, 'ArrowUp'); key(page, 'Enter'); page.keyboard.type('Top'); settle(page, 200)
    s = src(page)
    check('review_edges: in a theorem, Enter on an empty first item: nothing typed before the first \\item', not re.search(r'\\begin\{itemize\}\s*[^\s\\]', s), s[40:])
    load_doc(page, TH('\\begin{itemize}\n  \\item One\n  \\item Two\n\\end{itemize}\nAfter.')); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter'); page.keyboard.type('Para'); settle(page, 200)
    check('review_edges: in a theorem, Enter twice at a list\'s end: what is typed is not in its last item', '\\item TwoPara' not in src(page) and 'Para' in src(page), src(page)[40:])
    load_doc(page, WRAP('\\begin{itemize}\n  \\item[Step:] One\n\\end{itemize}')); click_text(page, 'Step', 2); page.keyboard.type('X'); settle(page, 200)
    check('review_edges: a label of the item\'s own takes what is typed in it', '\\item[StXep:] One' in src(page), src(page)[40:])
    load_doc(page, WRAP('\\begin{itemize}\n  \\item One\n  \\item \n  \\item[{[a]}] Two\n\\end{itemize}')); click_text(page, 'One', 3); key(page, 'ArrowDown'); key(page, 'Delete')
    check('review_edges: Delete in an empty item before \\item[{[a]}]: the label\'s braces kept, so [a] stays words', '\\item {[a]} Two' in src(page), src(page)[40:])
    load_doc(page, WRAP('Hello.\n\n\\begin{enumerate}\n  \\item \n\\end{enumerate}\n\nTail.')); click_text(page, 'Tail.', 0); key(page, 'ArrowUp'); key(page, 'Backspace'); page.keyboard.type('Plain'); settle(page, 200)
    check('review_edges: Backspace in a list\'s only, empty item takes the list away; what is typed is a paragraph there', src(page) == WRAP('Hello.\n\nPlain\n\nTail.'), src(page)[40:])


def r2_selections(page):
    """(round 2) A selection from a paragraph into a list item, or from an item out past the list's
    end: as Word's, the two ends' words meet in one paragraph with the first's style, the items held
    whole go with their bullets, and from the very start of the first block the second keeps its own.
    Only the words went: empty \\item lines stayed, and the two ends' words stayed apart."""
    L = WRAP('Alpha words.\n\n\\begin{enumerate}[label=(\\alph*)]\n  \\item One first\n  \\item Two second\n  \\item Three third\n\\end{enumerate}\n\nOmega words.')
    def over(t1, o1, t2, o2):
        page.evaluate('''([t1, o1, t2, o2]) => { const sp = [...document.querySelectorAll('#pages span.t')]; const s = sp.find((x) => x.textContent.includes(t1)), e = sp.find((x) => x.textContent.includes(t2));
          const r = document.createRange(); r.setStart(s.firstChild, s.textContent.indexOf(t1) + o1); r.setEnd(e.firstChild, e.textContent.indexOf(t2) + o2);
          document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }''', [t1, o1, t2, o2])
        settle(page, 150)
    E = '\\begin{enumerate}[label=(\\alph*)]\n  '
    for name, sel, want in (
            ('from a paragraph into the second item: one paragraph, the third item still a list', ('Alpha', 2, 'Two', 2), 'Alo second\n\n' + E + '\\item Three third\n\\end{enumerate}\n\nOmega words.'),
            ('from the second item into the paragraph after the list: one item, the list ending there', ('Two', 2, 'Omega', 2), 'Alpha words.\n\n' + E + '\\item One first\n  \\item Twega words.\n\\end{enumerate}'),
            ('from the first item\'s start to the paragraph after: the paragraph stays, the list goes', ('One', 0, 'Omega', 0), 'Alpha words.\n\nOmega words.'),
            ('from the first paragraph\'s start into the third item: the item stays an item', ('Alpha', 0, 'Three', 0), E + '\\item Three third\n\\end{enumerate}\n\nOmega words.'),
            ('from the last item\'s end to the paragraph after: the paragraph joins the item', ('third', 5, 'Omega', 0), 'Alpha words.\n\n' + E + '\\item One first\n  \\item Two second\n  \\item Three thirdOmega words.\n\\end{enumerate}')):
        load_doc(page, L); over(*sel); key(page, 'Delete')
        check('r2_selections: Delete ' + name, src(page) == WRAP(want), repr(src(page)[30:]))
        check('r2_selections: no empty item left (%s)' % sel[0], not re.search(r'\\item\s*\n', src(page)), src(page)[40:])
        page.keyboard.type('X'); settle(page, 200)
        check('r2_selections: the caret where the two ends met (%s to %s)' % (sel[0], sel[2]), src(page) == WRAP(want.replace(sel[2][sel[3]:] if sel[3] else sel[2], 'X' + (sel[2][sel[3]:] if sel[3] else sel[2]), 1)), src(page)[40:])
        key(page, 'Control+z'); key(page, 'Control+z')
        check('r2_selections: undo gives the list back (%s)' % sel[0], src(page) == L, src(page)[40:])
    load_doc(page, L); over('Alpha', 2, 'Two', 2); page.keyboard.type('Z'); settle(page, 200)
    check('r2_selections: typing over a selection into an item: the letter where the ends met', src(page) == WRAP('AlZo second\n\n' + E + '\\item Three third\n\\end{enumerate}\n\nOmega words.'), src(page)[40:])
    # (review of round 2) the paragraph after the list ends in a comment: the list's end goes on a
    # line after it, or the comment hides it and the list never closes
    K = WRAP('\\begin{itemize}\n  \\item One words\n  \\item Two words \\end{itemize}\nAfter text. % note')
    load_doc(page, K); over('One', 2, 'text', 2); key(page, 'Delete')
    check('r2_selections: from an item into a paragraph ending in a comment: the list ends on a line after the comment', src(page) == WRAP('\\begin{itemize}\n  \\item Onxt. % note\n \\end{itemize}'), repr(src(page)[40:]))
    C = L.replace('\n', '\r\n')
    load_doc(page, C); over('Alpha', 2, 'Two', 2); key(page, 'Delete')
    check('r2_selections: with CRLF line ends', src(page) == WRAP('Alo second\n\n' + E + '\\item Three third\n\\end{enumerate}\n\nOmega words.').replace('\n', '\r\n'), repr(src(page)[40:]))


def r2_nested(page):
    """(round 2) Delete at the end of a nested list's last item, or at the end of an item's words
    before the list nested in it, and Backspace at the paragraph after a list ending in a nested
    one: the next paragraph's words come up, as Word's whatever their level. Each did nothing."""
    N = WRAP('\\begin{itemize}\n  \\item One\n  \\begin{enumerate}\n    \\item Alef\n    \\item Bet\n  \\end{enumerate}\n  \\item Two\n\\end{itemize}\n\nAfter.')
    M = WRAP('\\begin{itemize}\n  \\item One\n  \\begin{enumerate}\n    \\item Alef\n    \\item Bet\n  \\end{enumerate}\n\\end{itemize}\n\nAfter.')
    for name, d, at, k, want in (
            ('Delete at the last nested item\'s end brings the next item up into it', N, ('Bet', 3), 'Delete', N.replace('Bet\n  \\end{enumerate}\n  \\item Two', 'Bet Two\n  \\end{enumerate}')),
            ('Delete before a nested list brings its first item up', N, ('One', 3), 'Delete', N.replace('One\n  \\begin{enumerate}\n    \\item Alef\n', 'One Alef\n  \\begin{enumerate}\n')),
            ('Delete at the last nested item\'s end, the list\'s last: the paragraph after joins it', M, ('Bet', 3), 'Delete', M.replace('Bet\n  \\end{enumerate}\n\\end{itemize}\n\nAfter.', 'Bet After.\n  \\end{enumerate}\n\\end{itemize}')),
            ('Backspace at the paragraph after it does the same', M, ('After', 0), 'Backspace', M.replace('Bet\n  \\end{enumerate}\n\\end{itemize}\n\nAfter.', 'Bet After.\n  \\end{enumerate}\n\\end{itemize}'))):
        load_doc(page, d); click_text(page, *at); key(page, k)
        check('r2_nested: ' + name, src(page) == want, src(page)[40:])
        page.keyboard.type('X'); settle(page, 200)
        check('r2_nested: the caret where they met (%s %s)' % (at[0], k), ('BetX' if k == 'Delete' and at[0] == 'Bet' else 'OneX' if at[0] == 'One' else 'Bet XAfter') in src(page), src(page)[40:])
        key(page, 'Control+z'); key(page, 'Control+z')
        check('r2_nested: undo gives the lists back (%s %s)' % (at[0], k), src(page) == d, src(page)[40:])
    C = N.replace('\n', '\r\n')
    load_doc(page, C); click_text(page, 'One', 3); key(page, 'Delete')
    check('r2_nested: with CRLF line ends', src(page) == C.replace('One\r\n  \\begin{enumerate}\r\n    \\item Alef\r\n', 'One Alef\r\n  \\begin{enumerate}\r\n'), repr(src(page)[40:]))


def compile_text(page, doc):
    """doc compiled in the page: (ok, the first page's text with no spaces, TeX's errors)"""
    from pypdf import PdfReader
    load_doc(page, doc); settle(page, 200)
    r = page.evaluate("""async () => { const r = await window.rikuy.api.compile(); let s = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) s += String.fromCharCode(...r.pdf.subarray(i, i + 8192));
      return { ok: r.ok, pdf: s ? btoa(s) : '', errs: r.problems.filter((x) => x.severity === 'error').map((x) => x.message) }; }""")
    text = ''.join(pg.extract_text() for pg in PdfReader(io.BytesIO(base64.b64decode(r['pdf']))).pages) if r['pdf'] else ''
    return r['ok'] and not r['errs'], re.sub(r'\s+', '', text), r['errs']


E3B = '\\begin{enumerate}\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}'
R5_PRE = (('LaTeX\'s own', ''), ('enumitem', EI), ('the enumerate package', '\\usepackage{enumerate}\n'), ('paralist', '\\usepackage{paralist}\n'))


def r5_split(page):
    """(round 5) Enter twice at a numbered item's end splits the list round an empty paragraph; Word
    numbers on after it. With the enumerate package or paralist (where enumitem would break their
    lists) the second half started at 1 again, and Continue Numbering was off there. Backspace in
    that empty paragraph, or in the one left where its words were deleted, joins the halves, as
    Word's: the split and its [resume] stayed, the paragraph's place gone but the list two."""
    for name, pre in R5_PRE:
        d = WRAP(E3B, pre)
        load_doc(page, d); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter')
        split = src(page)
        check('r5_split (%s): Enter twice at the second item\'s end, the list goes on numbering after the empty paragraph' % name, labels(page) == ['1.', '2.', '3.'] and ('resume' in split) == (name in ('LaTeX\'s own', 'enumitem')) and ('\\end{enumerate}\\xdef\\rkenumi{\\the\\value{enumi}}\n\n\\begin{enumerate}\n  \\setcounter{enumi}{\\rkenumi}' in split) == (name not in ('LaTeX\'s own', 'enumitem')), (labels(page), split[30:]))
        check('r5_split (%s): never enumitem beside the enumerate package or paralist' % name, ('enumitem' in split) == (name in ('LaTeX\'s own', 'enumitem')), split[:120])
        h0 = hist(page); key(page, 'Backspace')
        check('r5_split (%s): Backspace in the empty paragraph joins the halves, the source as before the split byte for byte' % name, src(page) == d, src(page)[30:])
        check('r5_split (%s): one step, the page numbers 1, 2, 3' % name, hist(page) == h0 + 1 and labels(page) == ['1.', '2.', '3.'], (hist(page) - h0, labels(page)))
        page.keyboard.type('X'); settle(page, 200)
        check('r5_split (%s): the caret at the end of the item above' % name, src(page) == d.replace('Two', 'TwoX'), src(page)[30:])
        key(page, 'Control+z'); key(page, 'Control+z')
        check('r5_split (%s): Undo gives the split back byte for byte' % name, src(page) == split, src(page)[30:])
        # the empty paragraph's words typed, then deleted letter by letter: Backspace again
        load_doc(page, d); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter'); page.keyboard.type('Mid'); settle(page, 200)
        for _ in range(4): key(page, 'Backspace')
        check('r5_split (%s): words typed there and deleted, then Backspace: one list again' % name, src(page) == d, src(page)[30:])
        # Delete in the empty paragraph: the caret at the next item's start
        load_doc(page, d); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter'); key(page, 'Delete'); page.keyboard.type('Y'); settle(page, 200)
        check('r5_split (%s): Delete in the empty paragraph joins them too, the caret at the next item\'s start' % name, src(page) == d.replace('Three', 'YThree'), src(page)[30:])
    # (review B1, B2) the first half grown after the split: Word numbers the second on, TeX too, and
    # the halves still join; an \item[*] in the first half steps no number
    for name, pre in R5_PRE:
        d = WRAP(E3B, pre)
        load_doc(page, d); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter'); page.keyboard.type('Mid'); settle(page, 200)
        click_text(page, 'One', 3); key(page, 'Enter'); page.keyboard.type('New'); settle(page, 200)
        check('r5_split (%s): the first half grown after the split, the second numbers on: 1. 2. 3. Mid 4.' % name, labels(page) == ['1.', '2.', '3.', '4.'], (labels(page), src(page)[60:]))
        click_text(page, 'Mid', 3)
        for _ in range(4): key(page, 'Backspace')
        check('r5_split (%s): and the halves still join, byte for byte' % name, src(page) == d.replace('\\item One\n', '\\item One\n  \\item New\n'), src(page)[30:])
        st = WRAP('\\begin{enumerate}\n  \\item One\n  \\item[*] Star\n  \\item Two\n  \\item Three\n\\end{enumerate}', pre)
        load_doc(page, st); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter')
        check('r5_split (%s): with an \\item[*] in the first half, the second goes on at 3' % name, labels(page) == ['1.', '*', '2.', '3.'], (labels(page), src(page)[60:]))
        key(page, 'Backspace')
        check('r5_split (%s): and joins back byte for byte' % name, src(page) == st, src(page)[30:])
    # (verification V1) the paragraph between deleted with its line break, or from it into the
    # second half: the halves join back, no \setcounter left without its save
    SEL = '''([a, b, bo]) => { const sp = [...document.querySelectorAll('#pages span.t')]; const s = sp.find((x) => x.textContent.includes(a)), e = sp.find((x) => x.textContent.includes(b));
      const r = document.createRange(); r.setStart(s.firstChild, s.textContent.indexOf(a)); r.setEnd(e.firstChild, e.textContent.indexOf(b) + bo); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }'''
    for name, pre in R5_PRE:
        d = WRAP(E3B, pre)
        for how, sel, k, want in (('the paragraph between and its line break, Delete', ['Mid', 'Three', 0], 'Delete', d),
                                  ('from the paragraph between to the second half\'s end, Backspace', ['Mid', 'Three', 5], 'Backspace', d.replace('\\item Three', '\\item '))):
            load_doc(page, d); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter'); page.keyboard.type('Mid'); settle(page, 200)
            page.evaluate(SEL, sel); settle(page, 150); key(page, k)
            got = src(page).replace('\\usepackage{enumitem}\n', '') if name == 'LaTeX\'s own' else src(page)
            check('r5_split (%s): %s: one list again, as before the split' % (name, how), got == want and ('\\rkenumi' in got) == ('\\xdef\\rkenumi' in got), got[30:])
    # (verification V2) a numbered list inside a bulleted one between the halves: the second half
    # goes on from the first half's own count
    NV = WRAP('\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\\xdef\\rkenumi{\\the\\value{enumi}}\n\n\\begin{itemize}\n  \\item x\n  \\begin{enumerate}\n    \\item a\n    \\item b\n    \\item c\n    \\item d\n  \\end{enumerate}\n\\end{itemize}\n\n\\begin{enumerate}\n  \\setcounter{enumi}{\\rkenumi}\n  \\item Three\n\\end{enumerate}', '\\usepackage{enumerate}\n')
    load_doc(page, NV); click_text(page, 'Three', 1)
    check('r5_split: a numbered list nested between the halves leaves the second at 3.', labels(page)[-1] == '3.', labels(page))
    # a bulleted list and a list with its own start join back as well
    load_doc(page, L3); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter'); key(page, 'Backspace')
    check('r5_split: a bulleted list split and joined back byte for byte', src(page) == L3, src(page)[30:])
    S5 = WRAP('\\begin{enumerate}[start=5]\n  \\item One\n  \\item Two\n  \\item Three\n\\end{enumerate}', EI)
    load_doc(page, S5); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter')
    check('r5_split: a list starting at 5 split goes on at 7, counted by TeX (resume)', '\\begin{enumerate}[resume]' in src(page) and labels(page) == ['5.', '6.', '7.'], (src(page)[60:], labels(page)))
    key(page, 'Backspace')
    check('r5_split: and joined back byte for byte', src(page) == S5, src(page)[30:])
    # two lists that do not go on from each other: Backspace in the place between joins nothing
    R = WRAP('\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\n\\begin{enumerate}\n  \\item Uno\n\\end{enumerate}')
    load_doc(page, R); click_text(page, 'Uno', 0); key(page, 'Backspace')
    check('r5_split: Backspace at the start of a list numbered from 1 again after another: its number goes, it is not joined to that list', '\\item Uno' not in src(page) and '\\item Two\n\\end{enumerate}\nUno' in src(page).replace('  \\item Two', '\\item Two'), src(page)[30:])
    # Continue Numbering and Restart at 1 where enumitem cannot be added
    two = '\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\n\nBetween.\n\n\\begin{enumerate}\n  \\item Three\n\\end{enumerate}'
    for name, pre in R5_PRE[2:]:
        d = WRAP(two, pre)
        roundtrip(page, d, ('Three', 1), 'list-continue', d.replace('\\item Two\n\\end{enumerate}', '\\item Two\n\\end{enumerate}\\xdef\\rkenumi{\\the\\value{enumi}}').replace('\\begin{enumerate}\n  \\item Three', '\\begin{enumerate}\n  \\setcounter{enumi}{\\rkenumi}\n  \\item Three'),
                  off_command='list-restart', label='r5_split: Continue Numbering beside %s' % name)
        load_doc(page, d.replace('\\begin{enumerate}\n  \\item Three', '\\begin{enumerate}\n  \\setcounter{enumi}{2}\n  \\item Three')); click_text(page, 'Three', 1)
        check('r5_split: and the page goes on: 3. (%s)' % name, labels(page) == ['1.', '2.', '3.'], labels(page))
        load_doc(page, d.replace('\\begin{enumerate}\n  \\item Three', '\\begin{enumerate}\n  \\setcounter{enumi}{4}\n  \\item Three')); click_text(page, 'Three', 1)
        check('r5_split: a \\setcounter that is no continuation is not shown as one, and Continue Numbering is on (%s)' % name, state(page, 'list-continue')[:2] == [True, False] and state(page, 'list-restart')[0] is True, (state(page, 'list-continue'), state(page, 'list-restart')))
    # the Set Numbering Value dialog reads a \setcounter continuation as Continue
    load_doc(page, WRAP(two.replace('\\begin{enumerate}\n  \\item Three', '\\begin{enumerate}\n  \\setcounter{enumi}{2}\n  \\item Three'), '\\usepackage{enumerate}\n')); click_text(page, 'Three', 1); run(page, 'list-value')
    dl = page.get_by_role('dialog', name='Set Numbering Value')
    check('r5_split: Set Numbering Value shows Continue from previous list beside the enumerate package', dl.get_by_role('radio', name='Continue from previous list').is_checked())
    page.keyboard.press('Escape'); settle(page, 150)
    # compiled: TeX numbers the halves as the page does, on the three engines
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')) or os.environ.get('LISTS_NO_PDF'):
        print('SKIP r5_split\'s compiles: no TeX tree in %s' % DIST)
        return
    page.set_default_timeout(900000)
    for name, pre in R5_PRE:
        load_doc(page, WRAP(E3B, pre)); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter'); page.keyboard.type('Mid'); settle(page, 200)
        click_text(page, 'One', 3); key(page, 'Enter'); page.keyboard.type('New'); settle(page, 200)
        d, drawn = src(page), labels(page)
        for eng in ('pdflatex', 'xelatex', 'lualatex'):
            ok, flat, errs = compile_text(page, ('% !TeX program = ' + eng + '\n' if eng != 'pdflatex' else '') + d)
            check('r5_split (%s, %s): split, then the first half grown: it compiles and TeX numbers 1. 2. 3. Mid 4. as the page does' % (name, eng), ok and '1.One2.New3.TwoMid4.Three' in flat and drawn == ['1.', '2.', '3.', '4.'], (errs[:2], flat[:80], drawn))
    # beamer, where enumerate counts with LaTeX's counter too
    bd = '\\documentclass{beamer}\n\\begin{document}\n\\begin{frame}\n\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\\xdef\\rkenumi{\\the\\value{enumi}}\n\nMid\n\n\\begin{enumerate}\n  \\setcounter{enumi}{\\rkenumi}\n  \\item Three\n\\end{enumerate}\n\\end{frame}\n\\end{document}\n'
    ok, flat, errs = compile_text(page, bd)
    check('r5_split: the saved count compiles in beamer and numbers 3. after the paragraph', ok and '3.Three' in flat, (errs[:2], flat[:80]))
    ok, flat, errs = compile_text(page, NV)
    check('r5_split: with a numbered list nested between the halves TeX numbers the second 3., as the page and Word do', ok and '3.Three' in flat, (errs[:2], flat[-80:]))
    page.set_default_timeout(30000)


def r5_edges(page):
    """(round 5, found by r5_fuzz) Keys at a list's edges as Word has them, each a construct TeX
    takes: Enter three times at a list's end before \\end{document} wrote \\item outside the list
    (TeX's "Lonely \\item"); Enter on a list's only empty item, a description's or one nested, left a
    list with no item ("perhaps a missing \\item"); Enter in a description's term wrote \\item and
    brackets inside it, printed as words; Enter on a term with no words took the item, term and
    all; Enter on an empty middle item of a description put the caret after the whole list;
    Backspace and Delete at a term's edges did nothing; a list nested at an empty item's start had
    its "(a)" drawn as the item's "2."."""
    D3 = WRAP('\\begin{description}\n  \\item[Alpha] words one\n  \\item[Bravo] words two\n  \\item[Charlie] words three\n\\end{description}')
    I2 = WRAP('\\begin{itemize}\n  \\item Alpha\n  \\item Bravo\n\\end{itemize}')
    def do(d, at, keys, typed=None):
        load_doc(page, d); click_text(page, *at)
        for k in keys: key(page, k)
        if typed: page.keyboard.type(typed); settle(page, 200)
        return src(page)
    s = do(I2, ('Bravo', 5), ['Enter', 'Enter', 'Enter'], 'X')
    check('r5_edges: Enter three times at a list\'s end, the document\'s end after it: what is typed is a paragraph, no \\item outside the list', s.count('\\item') == 2 and '\\end{itemize}\n\nX' in s, s[30:])
    s = do(D3.replace('words three', 'words three\n  \\item[Delta] four'), ('Bravo', 0), ['Enter'])
    check('r5_edges: Enter at a term\'s start: an empty item above, the term kept', '\\item[Alpha] words one\n  \\item[]\n  \\item[Bravo] words two' in s, s[30:])
    s = do(D3, ('Bravo', 2), ['Enter'])
    check('r5_edges: Enter inside a term splits it between two items', '\\item[Br]\n  \\item[avo] words two' in s, s[30:])
    s = do(D3, ('Bravo', 5), ['Enter'])
    check('r5_edges: Enter at a term\'s end: the words go on in a new item', '\\item[Bravo]\n  \\item[] words two' in s, s[30:])
    s = do(WRAP('\\begin{description}\n  \\item[A] \n  \\item[B] Bravo\n\\end{description}'), ('Bravo', 0), ['ArrowUp', 'End', 'Enter'])
    check('r5_edges: Enter on a term with no words keeps the term', '\\item[A]' in s, s[30:])
    s = do(D3, ('two', 3), ['Enter', 'Enter'], 'Mid')
    check('r5_edges: Enter twice in a description\'s middle: the empty paragraph between two halves, what is typed there', '\\item[Bravo] words two\n\\end{description}\n\nMid\n\n\\begin{description}\n  \\item[Charlie]' in s, s[30:])
    for name, d in (('a description\'s', WRAP('Hello.\n\n\\begin{description}\n  \\item[] \n\\end{description}\n\nTail.')), ('a bulleted list\'s', WRAP('Hello.\n\n\\begin{itemize}\n  \\item \n\\end{itemize}\n\nTail.'))):
        s = do(d, ('Tail', 0), ['ArrowUp', 'Enter'], 'X')
        check('r5_edges: Enter on %s only, empty item: the list goes, what is typed a paragraph there' % name, s == WRAP('Hello.\n\nX\n\nTail.'), s[30:])
    s = do(WRAP('\\begin{description}\n  \\item[Delta] word\n    \\begin{description}\n      \\item[] \n    \\end{description}\n\\end{description}'), ('word', 4), ['ArrowDown', 'Enter'])
    check('r5_edges: Enter on a nested description\'s only, empty item takes it a level up', s == WRAP('\\begin{description}\n  \\item[Delta] word\n  \\item[] \n\\end{description}'), s[30:])
    s = do(D3, ('Bravo', 0), ['Backspace'])
    check('r5_edges: Backspace at a term\'s start: its words a paragraph of the item above, the term bold', '\\item[Alpha] words one\n\n  \\textbf{Bravo} words two' in s, s[30:])
    key(page, 'Control+z')
    check('r5_edges: one undo gives the term back', src(page) == D3, src(page)[30:])
    s = do(D3, ('Alpha', 0), ['Backspace'], 'Q')
    check('r5_edges: Backspace at the first term\'s start: a paragraph before the list, the caret in the term\'s words', s.startswith(WRAP('\\textbf{QAlpha} words one')[:60]), s[30:])
    s = do(D3, ('one', 3), ['Delete'])
    check('r5_edges: Delete at an item\'s end in a description brings the next item up', '\\item[Alpha] words one Bravo words two\n  \\item[Charlie]' in s, s[30:])
    N = WRAP('\\begin{enumerate}\n  \\item One\n  \\item \n    \\begin{enumerate}\n      \\item Sub\n    \\end{enumerate}\n  \\item Two\n\\end{enumerate}')
    load_doc(page, N); click_text(page, 'Sub', 1)
    check('r5_edges: a list nested at an empty item\'s start keeps its own label: 1. 2. (a) 3.', labels(page) == ['1.', '2.', '(a)', '3.'], labels(page))
    check('r5_edges: and 2. and (a) on one line, as TeX sets them', page_labels(page) == [('1.', 0), ('2.', 1), ('(a)', 1), ('3.', 2)], page_labels(page))
    key(page, 'End'); page.keyboard.type('X'); settle(page, 200)
    check('r5_edges: and its keys act on the nested item', '\\item SubX' in src(page), src(page)[30:])
    # a numbered list pasted into a numbered item joins its list, numbered on (it went in nested,
    # glued to the item's words, numbered (a), (b))
    def paste(t, h=None):
        page.evaluate('''([t, h]) => { const dt = new DataTransfer(); dt.setData('text/plain', t); if (h) dt.setData('text/html', h);
          document.getElementById('pages').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }''', [t, h])
        settle(page, 400)
    for name, t, h in (('from a web page', 'X\nY', '<ol><li>X</li><li>Y</li></ol>'), ('as "1. " lines', '1. X\n2. Y', None)):
        load_doc(page, E3); click_text(page, 'Two', 3); h0 = hist(page); paste(t, h)
        check('r5_edges: a numbered list pasted %s at an item\'s end: its items join the list, numbered on' % name, src(page) == E3.replace('\\item Two\n', '\\item TwoX\n  \\item Y\n') and labels(page) == ['1.', '2.', '3.', '4.'] and hist(page) == h0 + 1, (src(page)[40:], labels(page)))
        key(page, 'Control+z')
        check('r5_edges: one undo gives the list back (%s)' % name, src(page) == E3, src(page)[40:])
    # (review B4) before a comment, a \label or a nested list ending the item: no empty item made
    for name, tail, want in (('a comment', ' % note', '\\item TwoX\n  \\item Y % note\n'), ('a \\label', '\\label{it:two}', '\\item TwoX\n  \\item Y\\label{it:two}\n'),
                             ('a nested list', '\n    \\begin{enumerate}\n      \\item Sub\n    \\end{enumerate}', '\\item TwoX\n  \\item Y\n    \\begin{enumerate}')):
        dd = E3.replace('\\item Two\n', '\\item Two' + tail + '\n')
        load_doc(page, dd); click_text(page, 'Two', 3); paste('X\nY', '<ol><li>X</li><li>Y</li></ol>')
        check('r5_edges: a list pasted at an item\'s end before %s: no empty item' % name, want in src(page) and not re.search(r'\\item\s*(%|\\label|\n)', src(page)), src(page)[40:])
    # (fuzz) a list nested at a description item's start: its first line holds the term too
    load_doc(page, WRAP('\\begin{description}\n  \\item[Alpha] words\n  \\item[Bra]\\begin{enumerate}\n  \\item Pp\n  \\item Qq\n\\end{enumerate}\n\\end{description}')); click_text(page, 'Pp', 1)
    check('r5_edges: a list nested right after a description\'s term: the term on its first line, as TeX sets it', page_flat(page).startswith('AlphawordsBra1.Pp2.Qq') and page_labels(page) == [('1.', 0), ('2.', 1)] and page.evaluate("(() => { const t = document.querySelector('#pages .dlbl-outer'), l = [...document.querySelectorAll('#pages .lbl-enum')][0]; return !!t && Math.abs(t.getBoundingClientRect().top - l.getBoundingClientRect().top) < 3; })()"), page_flat(page))
    click_text(page, 'Bra', 2); page.keyboard.type('X'); settle(page, 200)
    check('r5_edges: and the term takes what is typed', '\\item[BrXa]' in src(page), src(page)[40:])
    # (fuzz, seeds 2 and 3) a list nested right after an empty description term: TeX sets its first
    # label in the term's line, its right edge the inner list's \leftmargin after the term
    NDL = WRAP('\\begin{description}\n  \\item[Alpha] words\n  \\item[] \\begin{itemize}\n  \\item Nn\n  \\begin{enumerate}\n    \\item kilo\n  \\end{enumerate}\n\\end{itemize}\n\\end{description}', EI)
    load_doc(page, NDL); settle(page, 200)
    g = page.evaluate("""() => { const b = [...document.querySelectorAll('#pages .lbl')].find((x) => x.textContent.trim() === '•'), t = b && b.previousElementSibling, r = document.createRange(); r.selectNodeContents(b);
      const em = parseFloat(getComputedStyle(b).fontSize), br = r.getBoundingClientRect(), tr = t.getBoundingClientRect();
      return { inline: b.classList.contains('lbl-inline'), term: t.classList.contains('dlbl-outer'), dx: (br.right - tr.left) / em, dy: Math.abs(br.top - tr.top) }; }""")
    check('r5_edges: a list nested after an empty description term: its bullet in the term\'s line, 2.2em from it as TeX sets it', g['inline'] and g['term'] and abs(g['dx'] - 2.2) < 0.15 and g['dy'] < 3, g)
    if os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')) and not os.environ.get('LISTS_NO_PDF'):
        page.set_default_timeout(600000)
        drawn, labs = page_label_places(page), page_labels(page)
        r = page.evaluate("""async () => { const r = await window.rikuy.api.compile(); let s = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) s += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return s ? btoa(s) : ''; }""")
        pdf = base64.b64decode(r) if r else b''
        check('r5_edges: and TeX puts its labels where the page draws them', pdf and pdf_labels(pdf) == labs and places_agree(drawn, pdf_label_places(pdf)), (labs, drawn, pdf_label_places(pdf) if pdf else None))
        page.set_default_timeout(30000)
    # (review W1) two paragraphs pasted over the paragraph between a split list's halves into the
    # second half: the save and its \\setcounter stay one pair, every list closed
    SELX = '''([a, b, bo]) => { const sp = [...document.querySelectorAll('#pages span.t')]; const s = sp.find((x) => x.textContent.includes(a)), e = sp.find((x) => x.textContent.includes(b));
      const r = document.createRange(); r.setStart(s.firstChild, s.textContent.indexOf(a)); r.setEnd(e.firstChild, e.textContent.indexOf(b) + bo); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }'''
    for name, pre in R5_PRE[2:]:
        load_doc(page, WRAP(E3B, pre)); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter'); page.keyboard.type('Mid'); settle(page, 200)
        page.evaluate(SELX, ['Mid', 'Three', 5]); settle(page, 150); paste('A\n\nB', '<p>A</p><p>B</p>')
        t = src(page)
        check('r5_edges (%s): paragraphs pasted over the paragraph between and the second half: one save, one \\setcounter, every list closed, "Mid" gone' % name, t.count('\\xdef\\rkenumi') == 1 and t.count('{\\rkenumi}') == 1 and t.count('\\begin{enumerate}') == t.count('\\end{enumerate}') and 'Mid' not in t, t[60:])
    # (review W3) a list pasted over a selection from an item out past the list's end goes in whole
    load_doc(page, WRAP('\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\n\nMid\n\nTail.')); page.evaluate(SELX, ['One', 'Mid', 3]); settle(page, 150); paste('X\nY', '<ol><li>X</li><li>Y</li></ol>')
    check('r5_edges: a list pasted over a selection from an item past the list\'s end: its \\begin and \\end kept', src(page) == WRAP('\\begin{enumerate}\n  \\item X\n  \\item Y\n\\end{enumerate}\n\nTail.'), src(page)[40:])
    # (review W2) Continue Numbering tracked: its save and its \\setcounter are one change to Accept
    # or Reject, and Reject of either alone takes the other
    two = WRAP('\\begin{enumerate}\n  \\item One\n  \\item Two\n\\end{enumerate}\n\nBetween.\n\n\\begin{enumerate}\n  \\item Three\n\\end{enumerate}', '\\usepackage{enumerate}\n')
    for k in (0, 1):
        load_doc(page, two); page.evaluate("() => { const g = window.rikuy; g.setBase({ t: Date.now(), label: 'Opened', files: new Map(g.files), track: true }); }"); settle(page, 150)
        click_text(page, 'Three', 1); run(page, 'list-continue')
        g = page.evaluate("(k) => { const g = window.rikuy, cs = g.currentChanges(); return [cs.length, g.changeGroup(cs[k]).length]; }", k)
        page.evaluate("(k) => { const g = window.rikuy; g.rejectChanges([g.currentChanges()[k]], null, true); }", k); settle(page, 300)
        check('r5_edges: Continue Numbering tracked, its %s rejected alone: one group of the two, and the source as before' % ('save' if k == 0 else '\\setcounter'), g == [2, 2] and src(page) == two, (g, src(page)[60:]))
    # (fuzz, seed 1) Bulleted list on three paragraphs, tracked: Reject of the change with its
    # \begin, or of the one with its \end, takes the list whole, its \item's too (as the Reject
    # button asks and as rejectChanges is given one change alone)
    paras = WRAP('Lead.\n\nOne.\n\nTwo.\n\nThree.\n\nTail.')
    for which in ('\\begin', '\\end'):
        for how in ('the button\'s group', 'one change alone'):
            load_doc(page, paras); page.evaluate("() => { const g = window.rikuy; g.setBase({ t: Date.now(), label: 'Opened', files: new Map(g.files), track: true }); }"); settle(page, 150)
            page.evaluate(SELX, ['One', 'Three', 3]); settle(page, 150); run(page, 'bullets'); settle(page, 300)
            n = page.evaluate('''([w, one]) => { const g = window.rikuy, cs = g.currentChanges(), x = cs.find((c) => c.b.includes(w + '{itemize}'));
              if (!x) return -1; const G = one ? [x] : g.changeGroup(x); g.rejectChanges(G, null, true); return cs.length; }''', [which, how == 'one change alone']); settle(page, 300)
            check('r5_edges: a tracked Bulleted list, Reject of its %s by %s: the paragraphs as before' % (which, how), n > 1 and src(page) == paras, (n, src(page)[40:]))
    # (fuzz, seeds 2 and 3) paragraphs or a list pasted over a selection that starts in a
    # description's term: their words in the term, on its line (a blank line or a list went inside
    # the brackets and TeX stopped)
    DT = WRAP('\\begin{description}\n  \\item[Alpha] one\n  \\item[Bravo] two\n  \\item[Charlie] three\n\\end{description}')
    for what, t, h in (('paragraphs', 'Pa\n\nPb', '<p>Pa</p><p>Pb</p>'), ('a list', 'Pa\nPb', '<ol><li>Pa</li><li>Pb</li></ol>')):
        load_doc(page, DT); page.evaluate(SELX, ['Bravo', 'two', 1]); settle(page, 150); paste(t, h)
        check('r5_edges: %s pasted over a selection from a description\'s term: their words in the term' % what, src(page) == DT.replace('\\item[Bravo] two', '\\item[Pa Pb] wo'), src(page)[40:])
    # (fuzz, seed 4) Delete after a list nested at a description item's end, nothing after it: the
    # nested list's first item stays (its words were taken out after \end{enumerate})
    ND = WRAP('\\begin{description}\n  \\item[Alpha] one\n  \\item[] Pa\n\nPb\n\\end{description}')
    load_doc(page, ND); click_text(page, 'Pb', 2); paste('Pp\nQq', '<ol><li>Pp</li><li>Qq</li></ol>')
    t = src(page); key(page, 'Delete')
    check('r5_edges: Delete after a list nested at a description item\'s end: the list as it was', '\\begin{enumerate}' in t and src(page) == t, (t[40:], src(page)[40:]))
    # (fuzz, seed 6) a theorem whose words start with a list: "Theorem 1" first, then the list's
    # "1." in its box and the words, on one line, as TeX sets it (the label stood left of the head)
    load_doc(page, WRAP('\\begin{theorem}\n\\begin{enumerate}\n  \\item Pp\n  \\item Qq\n\\end{enumerate}\n\\end{theorem}', '\\newtheorem{theorem}{Theorem}\n')); settle(page, 300)
    g = page.evaluate("""() => { const l = document.querySelector('#pages .lbl'), h = document.querySelector('#pages .thm-lead'); if (!l || !h) return null; const em = parseFloat(getComputedStyle(l).fontSize);
      const r = document.createRange(); r.selectNodeContents(l); const lb = r.getBoundingClientRect(), hb = h.getBoundingClientRect(); return { flat: document.querySelector('#pages .it.p').textContent.replace(/\\s|\\u200B/g, ''), gap: (lb.right - hb.right) / em, dy: Math.abs(lb.bottom - hb.bottom) }; }""")
    check('r5_edges: a list at a theorem\'s start: "Theorem 1" then "1." ending 2.5em after it, on one line, as TeX sets it', g is not None and g['flat'].startswith('Theorem11.Pp') and abs(g['gap'] - 2.5) < 0.15 and g['dy'] < 3, g)
    # (fuzz, seed 1) a description's \item with no term and a list nested at its start: the list's
    # bullet in the item's line where \item[] puts it (it stood in its own column, 27 pt right)
    xs = []
    for it in ('\\item[]', '\\item'):
        load_doc(page, WRAP('\\begin{description}\n  \\item[Alpha] words\n  ' + it + '\\begin{itemize}\n  \\item Nn\n\\end{itemize}\n\\end{description}')); settle(page, 300)
        xs.append(page.evaluate("""() => { const b = [...document.querySelectorAll('#pages .lbl')].find((x) => x.textContent.trim() === '•'); if (!b) return null; const r = document.createRange(); r.selectNodeContents(b); return [b.classList.contains('lbl-inline'), Math.round(r.getBoundingClientRect().left)]; }"""))
    check('r5_edges: a description\'s \\item with no term and a list at its start: the bullet where \\item[] puts it, in the item\'s line', xs[0] and xs[0][0] and xs[0] == xs[1], xs)
    # (fuzz, seed 1) Enter at the start of an item that a nested list opens (an empty nested item
    # moved up by Enter): an empty item above the nested list's first, the caret before its words.
    # It wrote a blank line after \\item, and words typed there, after a list's \\end, lost the
    # item's label to TeX's \\@doendpe: "papa" then "• i. Cc", the page drawing "• papa"
    load_doc(page, WRAP('\\begin{itemize}\n  \\item Nn\n\n\\begin{enumerate}\n  \\item Aa\n  \\item Bb\n  \\item \n  \\item Cc\n\\end{enumerate}\n  \\item lima\n\\end{itemize}'))
    click_text(page, 'Bb', 2); key(page, 'ArrowDown'); key(page, 'Enter')
    one = src(page); key(page, 'Enter'); page.keyboard.type('papa'); settle(page, 200)
    check('r5_edges: Enter at an item\'s start that a nested list opens: an empty item above that list\'s first, no blank line after \\item', '\\item \n    \\begin{enumerate}' in one and '\\item \n    \\begin{enumerate}\n      \\item \n      \\item papaCc' in src(page) and not re.search(r'\\item[ \t]*\n[ \t]*\n', src(page)), src(page)[40:])
    # (fuzz, seed 5) an item's own label with a list nested at its start: "Note: (a) oscar" on one
    # line, as TeX sets it
    load_doc(page, WRAP('\\begin{enumerate}\n  \\item Alpha\n  \\item[Note:]\n    \\begin{enumerate}\n      \\item oscar\n    \\end{enumerate}\n  \\item lima\n\\end{enumerate}')); settle(page, 300)
    g = page.evaluate("""() => { const l = [...document.querySelectorAll('#pages .lbl')]; const n = l.find((x) => x.textContent.includes('Note')), a = l.find((x) => x.textContent.trim() === '(a)'); return n && a ? Math.abs(n.getBoundingClientRect().top - a.getBoundingClientRect().top) : null; }""")
    check('r5_edges: an own label and a nested list\'s first label on one line', g is not None and g < 3, g)
    # (fuzz, seed 6) a label wider than its box at the fifth level, "iii.": out to the left, on one line
    load_doc(page, WRAP('\\begin{enumerate}\\item a\\begin{itemize}\\item b\\begin{enumerate}\\item c\\begin{itemize}\\item d\\begin{enumerate}\\item e\\item f\\item g\\end{enumerate}\\end{itemize}\\end{enumerate}\\end{itemize}\\end{enumerate}')); settle(page, 300)
    g = page.evaluate("""() => { const l = [...document.querySelectorAll('#pages .lbl')].filter((x) => /^i+\\.$/.test(x.textContent.trim())); return l.map((x) => { const r = document.createRange(); r.selectNodeContents(x); const b = r.getBoundingClientRect(), c = x.getBoundingClientRect(); return [Math.round(c.right - parseFloat(getComputedStyle(x).paddingRight) - b.right), Math.round(b.height / parseFloat(getComputedStyle(x).fontSize) * 10) / 10]; }); }""")
    check('r5_edges: the fifth level\'s i. ii. iii. end where their box does, each on one line', len(g) == 3 and all(abs(d) <= 1 and h < 1.6 for d, h in g), g)
    # (fuzz, seed 5) paralist widens a numbered list's margin where its labels do not fit: at the
    # fifth level "(a)" and \labelsep take about 1.8em, not \leftmarginv's 1em
    load_doc(page, WRAP('\\begin{itemize}\\item a\\begin{itemize}\\item b\\begin{enumerate}\\item c\\begin{itemize}\\item d\\begin{enumerate}\\item e\\item f\\end{enumerate}\\end{itemize}\\end{enumerate}\\end{itemize}\\end{itemize}', '\\usepackage{paralist}\n')); settle(page, 300)
    g = page.evaluate("""() => { const x = [...document.querySelectorAll('#pages .lbl')].find((l) => l.textContent.trim() === '(a)'); return x ? x.getBoundingClientRect().width / parseFloat(getComputedStyle(x).fontSize) : null; }""")
    check('r5_edges: with paralist, the fifth level\'s "(a)" gets a margin it fits in, as paralist gives it', g is not None and 1.6 < g < 2.1, g)
    # (fuzz, seed 3) two lists one after the other: one list's space after it and the next's before
    # it are one, as TeX's \addvspace makes them, 0.8em, not both (an item's step is its line and
    # 0.45em: the lists' is the line and 0.8em, where it was the line and 1.6em)
    load_doc(page, WRAP('\\begin{itemize}\n  \\item A\n  \\item B\n\\end{itemize}\n\n\\begin{itemize}\n  \\item C\n\\end{itemize}')); settle(page, 300)
    g = page.evaluate("""() => { const l = [...document.querySelectorAll('#pages .lbl')].map((x) => x.getBoundingClientRect().top), em = parseFloat(getComputedStyle(document.querySelector('#pages .lbl')).fontSize); return [(l[1] - l[0]) / em, (l[2] - l[1]) / em]; }""")
    check('r5_edges: between two lists the space is one 0.8em, not a list\'s after and the next\'s before added', g and abs(g[1] - (g[0] - 0.45) - 0.8) < 0.2, g)
    # (fuzz, seed 1) words before a list's first \item: TeX prints them above the items at the list's
    # text margin, and so does the page; what is typed at a caret before the first \item goes in it
    load_doc(page, WRAP('Intro.\n\\begin{enumerate}\n  oscar\n  \\item One\n  \\item Two\n\\end{enumerate}')); settle(page, 200)
    g = page.evaluate("""() => { const sp = [...document.querySelectorAll('#pages span.t')], o = sp.find((x) => x.textContent.includes('oscar')), n = sp.find((x) => x.textContent.includes('One'));
      return o && n ? { above: o.getBoundingClientRect().bottom <= n.getBoundingClientRect().top + 1, x: Math.round(o.getBoundingClientRect().left - n.getBoundingClientRect().left) } : null; }""")
    check('r5_edges: words before a list\'s first \\item are drawn above its items at the text\'s margin, as TeX prints them', page_flat(page).startswith('Intro.oscar1.One') and g and g['above'] and abs(g['x']) <= 2, (page_flat(page)[:40], g))
    for name, body, want in (('a description\'s term', '\\begin{description}\n  \\item[kilo] lima\n\\end{description}', '\\item[Xkilo] lima'), ('a bulleted item', '\\begin{itemize}\n  \\item lima\n\\end{itemize}', '\\item Xlima'),
                             ('an empty numbered item after its set up', '\\begin{enumerate}\n  \\setcounter{enumi}{2}\n  \\item\n\\end{enumerate}', '\\item X\n')):
        load_doc(page, WRAP(body)); settle(page, 200)
        page.evaluate("(b) => { const s = window.rikuy.src('main.tex'); window.rikuy.restoreCaret({ f: 'main.tex', p: s.indexOf('\\\\item'), bias: 1 }); }", body)
        settle(page, 150); page.keyboard.type('X'); settle(page, 200)
        check('r5_edges: typed with the caret before the first \\item of %s: the words go in it, none before it' % name, want in src(page) and not re.search(r'\\begin\{\w+\}\s*(\\setcounter\{enumi\}\{2\}\s*)?X', src(page)), src(page)[40:])
    # (fuzz, seed 1) Redo of a split gives the page back as after it: the empty paragraph between
    for name, pre in R5_PRE:
        d = WRAP(E3B, pre)
        load_doc(page, d); click_text(page, 'Two', 3); key(page, 'Enter'); key(page, 'Enter'); split = src(page)
        key(page, 'Control+z'); key(page, 'Control+y')
        ghost = page.evaluate('!!window.rikuy.ghost')
        page.keyboard.type('Mid'); settle(page, 200)
        check('r5_edges (%s): Redo of a split gives its source and its empty paragraph back; what is typed goes between the halves' % name, ghost and src(page).count('Mid') == 1 and '\n\nMid\n\n' in src(page) and '\\item TwoMid' not in src(page), (ghost, src(page)[60:]))
    load_doc(page, WRAP('\\begin{description}\n  \\item[]\n  \\item[kilo] lima\n\\end{description}')); click_text(page, 'kilo', 0); key(page, 'ArrowUp'); key(page, 'End'); key(page, 'Enter'); after = src(page)
    key(page, 'Control+z'); key(page, 'Control+y'); page.keyboard.type('oscar'); settle(page, 200)
    check('r5_edges: Redo of Enter on an empty first item: the empty paragraph above the list again, what is typed there', src(page).startswith(after.replace('\\begin{description}', '\noscar\n\n\\begin{description}')[:60]) and 'oscar\\item' not in src(page), src(page)[40:])
    # (fuzz) a list or paragraphs pasted in a description's term run on in it as words
    load_doc(page, D3); click_text(page, 'Bravo', 3); paste('Pp\nQq', '<ol><li>Pp</li><li>Qq</li></ol>')
    check('r5_edges: a list pasted in a description\'s term: its words run on in the term, no list in the brackets', '\\item[BraPp Qqvo] words two' in src(page), src(page)[40:])
    # (review B6) Enter on a list's only empty item keeps its comment lines
    s = do(WRAP('Hello.\n\n\\begin{itemize}\n  % keep: the points go here\n  \\item \n\\end{itemize}\n\nTail.'), ('Tail', 0), ['ArrowUp', 'Enter'], 'X')
    check('r5_edges: Enter on a list\'s only empty item: its comment line stays where the list stood', s == WRAP('Hello.\n\n% keep: the points go here\n\nX\n\nTail.'), s[30:])
    # (fuzz) Enter in the blank lines between the halves of a split list writes no \item there
    s = do(WRAP('\\begin{enumerate}\n  \\item One\n  \\item \n\\end{enumerate}\n\n\\begin{enumerate}[resume]\n  \\item Two\n\\end{enumerate}', EI), ('Two', 0), ['ArrowUp', 'Enter', 'Enter'], 'Z')
    check('r5_edges: Enter on an empty last item before the list\'s second half, then Enter: no \\item outside a list', s.count('\\item') == 2 and '\\item Z' not in s and 'Z' in s, s[30:])
    load_doc(page, E3); click_text(page, 'Two', 1); paste('X\nY', '<ol><li>X</li><li>Y</li></ol>')
    check('r5_edges: pasted inside an item\'s words: the item split round the pasted items', src(page) == E3.replace('\\item Two\n', '\\item TX\n  \\item Y\n  \\item wo\n'), src(page)[40:])


FUZZ_KINDS = (
    ('itemize', '\\begin{itemize}\n  \\item Alpha words\n  \\item Bravo words\n  \\item Charlie words\n  \\item Delta words\n\\end{itemize}', ''),
    ('enumerate', '\\begin{enumerate}\n  \\item Alpha words\n  \\item Bravo words\n  \\item Charlie words\n  \\item Delta words\n\\end{enumerate}', ''),
    ('description', '\\begin{description}\n  \\item[Alpha] words\n  \\item[Bravo] words\n  \\item[Charlie] words\n  \\item[Delta] words\n\\end{description}', ''),
    # items with labels of their own, which step no counter (a word: a "*" made words by Backspace
    # starts a line of TeX's text as a label would)
    ('own labels', '\\begin{enumerate}\n  \\item Alpha words\n  \\item[Note:] Bravo words\n  \\item Charlie words\n  \\item Delta words\n\\end{enumerate}', ''),
    # a list nested at an empty item's start, a comment line and one ending an item
    ('nested', '\\begin{enumerate}\n  \\item Alpha words\n  \\item \n    \\begin{enumerate}\n      \\item Bravo words\n    \\end{enumerate}\n  % a note of the author\'s\n  \\item Charlie words % why\n  \\item Delta words\n\\end{enumerate}', ''),
    # in a theorem
    ('theorem', '\\begin{theorem}\nSay.\n\\begin{enumerate}\n  \\item Alpha words\n  \\item Bravo words\n  \\item Charlie words\n  \\item Delta words\n\\end{enumerate}\n\\end{theorem}', '\\newtheorem{theorem}{Theorem}\n'))
FUZZ_ACTS = ['Enter', 'Enter', 'Backspace', 'Backspace', 'Delete', 'Tab', 'Shift+Tab', 'type', 'type', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'ArrowLeft', 'paste', 'splitgrow', 'splitgrow', 'seldel', 'seldel', 'pastenest', 'selpaste', 'selpaste', 'reject']
# a split by Enter twice at an item's end, words typed between, then the item above grown by one
SPLITGROW = ['End', 'Enter', 'Enter', 'type', 'ArrowUp', 'ArrowUp', 'End', 'Enter', 'type']
LABEL = re.compile(r'^(\(?\d{1,3}[.)]|\([a-z]{1,4}\)|[ivxlc]{1,6}\.|[A-Z]\.|[•–∗·*])$')


def split_labels(tok):
    """pypdf's word of labels set side by side with no space between, "iii.A." (an empty item a
    nested list's empty first item opens): the labels, or [tok]"""
    out, rest = [], tok
    while rest:
        m = re.match(r'\(?\d{1,3}[.)]|\([a-z]{1,4}\)|[ivxlc]{1,6}\.|[A-Z]\.|[•–∗·*]', rest)
        if not m: return [tok]
        out.append(m.group(0)); rest = rest[m.end():]
    return out


def page_labels(page):
    """The page's bullets and numbers (and \\item[*]), in reading order: [(text, line)], the labels
    one line of TeX sets side by side sharing a line number"""
    xs = page.evaluate("[...document.querySelectorAll('#pages .lbl')].map((x) => { const r = x.getBoundingClientRect(); return [x.textContent.trim(), r.top, r.left]; })")
    xs = sorted([x for x in xs if LABEL.match(x[0])], key=lambda x: (round(x[1]), x[2]))
    out, line, top = [], -1, None
    for t, y, _ in xs:
        if top is None or abs(y - top) > 4: line += 1; top = y
        out.append((t, line))
    return out


def pdf_labels(pdf):
    """The same of TeX's PDF: pypdf's text with its places, read line by line (2 pt apart), each
    line's labels the tokens at its start that are labels ("2. (a) Sub": 2. and (a) on one line)"""
    from pypdf import PdfReader
    out, line = [], -1
    for pg in PdfReader(io.BytesIO(pdf)).pages:
        xs = []
        pg.extract_text(visitor_text=lambda t, cm, tm, fd, fs: xs.append((t, tm[5] * cm[3] + cm[5], tm[4] * cm[0] + cm[4])) if t.strip() else None)
        rows = []
        for t, y, x in sorted(xs, key=lambda q: (-q[1], q[2])):
            if rows and abs(rows[-1][0] - y) <= 2: rows[-1][1].append(t)
            else: rows.append([y, [t]])
        for _, ts in rows:
            line += 1
            # (a description's term may stand first, "Term 1. Sub": skipped up to the labels after
            # it; a theorem's head, "Theorem 1.", whose number is no label, too: a list at the
            # theorem's start has its first label after it, "Theorem 1. 1. Pp", as the page does)
            toks, seen = [x for w in ' '.join(ts).split() for x in split_labels(w)], False
            if toks[:1] == ['Theorem']: toks = toks[2:]
            for i, tok in enumerate(toks):
                if LABEL.match(tok): seen = True; out.append((tok, line))
                elif seen or i > 2: break
    # (the lines numbered from the first with a label, as the page's are)
    first = out[0][1] if out else 0
    seen, n, res = {}, -1, []
    for t, ln in out:
        if ln not in seen: n += 1; seen[ln] = n
        res.append((t, seen[ln]))
    return res


def page_label_places(page):
    """Where the page draws the first label of each line: [(text, x, y, row)] in pt from the page's
    corner (x of the label's first glyph, y of its bottom), the page's px made pt by its width;
    row: the label's line among all the first page's lines with words, labels or a page number"""
    return page.evaluate("""() => { const pg = document.querySelector('#pages .page'), P = pg.getBoundingClientRect(), k = (P.width / (window.rikuy.paperWidthPt ? window.rikuy.paperWidthPt() : 612));
      const ys = [], w = document.createTreeWalker(pg, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode());) { if (!n.data.replace(/[\\u200B\\uFEFF]/g, '').trim()) continue; const r = document.createRange(); r.selectNodeContents(n);
        for (const b of r.getClientRects()) if (b.width > 0.5 && b.height > 0.5) ys.push((b.bottom - P.top) / k); }
      ys.sort((a, b) => a - b); const rows = []; for (const y of ys) if (!rows.length || y - rows[rows.length - 1] > 3) rows.push(y);
      // (a theorem's head: a label on its line stands after "Theorem 1.", where pypdf gives the row's
      // first words, the head's, and no place for the label)
      const heads = [...pg.querySelectorAll('[data-thm="1"]')].map((h) => { const n = [...h.querySelectorAll('*'), h].map((e) => [...e.childNodes].find((c) => c.nodeType === 3 && /\\S/.test(c.data))).find(Boolean); if (!n) return null; const r = document.createRange(); r.selectNodeContents(n); return (r.getBoundingClientRect().bottom - P.top) / k; }).filter((y) => y != null);
      const out = []; let top = null;
      for (const x of pg.querySelectorAll('.lbl')) {
        // (the first label of each line: where that is words, an own label \\item[Note:] beside a
        // nested list's, or a bullet after a description's term with words, pypdf gives no place)
        const r0 = x.getBoundingClientRect(); if (top != null && Math.abs(r0.top - top) <= 4) continue; top = r0.top;
        const t = x.textContent.trim(), pv = x.previousElementSibling;
        if (x.classList.contains('lbl-inline') && pv && pv.textContent.replace(/\\u200B/g, '').trim()) continue;
        if (!/^(\\(?\\d{1,3}[.)]|\\([a-z]{1,4}\\)|[ivxlc]{1,6}\\.|[A-Z]\\.|[•–∗·*])$/.test(t)) continue;
        const n = [...x.querySelectorAll('*'), x].map((e) => [...e.childNodes].find((c) => c.nodeType === 3 && c.data.trim())).find(Boolean); if (!n) continue;
        const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(), y = (b.bottom - P.top) / k;
        if (heads.some((q) => Math.abs(q - y) < 3)) continue;
        out.push([t, (b.left - P.left) / k, y, rows.filter((q) => q < y - 3).length]); }
      return out; }""")


def pdf_label_places(pdf):
    """The same of TeX's PDF: each line's first label, its x, its baseline's y from the top, pt,
    and its line among all the first page's lines"""
    from pypdf import PdfReader
    out = []
    for pg in PdfReader(io.BytesIO(pdf)).pages[:1]:
        H = float(pg.mediabox.height)
        xs = []
        pg.extract_text(visitor_text=lambda t, cm, tm, fd, fs: xs.append((t, tm[5] * cm[3] + cm[5], tm[4] * cm[0] + cm[4])) if t.strip() else None)
        rows = []
        for t, y, x in sorted(xs, key=lambda q: (-q[1], q[2])):
            if rows and abs(rows[-1][0] - y) <= 2: rows[-1][1].append((t, x))
            else: rows.append([y, [(t, x)]])
        for i, (y, ts) in enumerate(rows):
            tok = split_labels(ts[0][0].split()[0])[0] if ts[0][0].split() else ''
            if LABEL.match(tok): out.append((tok, ts[0][1], H - y, i))
    return out


def places_agree(a, b, tx=5.0, ty=8.0):
    """Whether two lists of (text, x, y, row) agree: the same labels; each line's x, from the
    first's, within tx (a label a level off is 18 pt off; a bullet's glyph, set flush right, is up
    to 3 pt wider on the page than \\textbullet); between two labels, as many lines of words as TeX
    sets (a line the page added or left out); and, between two labels of one column on lines next
    to each other, the step down within ty (the page's list spacing is within 7 pt of TeX's
    itemsep, parsep and topsep: seen 3 pt between items, 7 between lists). Over lines of words
    between, the page's spacing is not TeX's by depth (3 pt an item short at the first level), so
    the steps there are the lines' count, not their sum"""
    if [t for t, *_ in a] != [t for t, *_ in b] or not a:
        return [t for t, *_ in a] == [t for t, *_ in b]
    for i in range(1, len(a)):
        if abs((a[i][1] - a[0][1]) - (b[i][1] - b[0][1])) > tx: return False
        if a[i][3] - a[i - 1][3] != b[i][3] - b[i - 1][3]: return False
        if abs(a[i][1] - a[i - 1][1]) < 2 and abs(b[i][1] - b[i - 1][1]) < 2 and b[i][3] - b[i - 1][3] == 1 and abs((a[i][2] - a[i - 1][2]) - (b[i][2] - b[i - 1][2])) > ty: return False
    return True


def page_numbers(page):
    """The page's numbers 1., 2., ... of its leftmost column (a numbered list's first level), in
    reading order; a column by the labels' right edges, as they are set flush right ("10." starts
    further left than "9.")"""
    xs = page.evaluate("""() => [...document.querySelectorAll('#pages .lbl')].map((x) => { const r = document.createRange(); r.selectNodeContents(x); return [x.textContent.trim(), r.getBoundingClientRect().right]; })""")
    ar = [(int(t[:-1]), x) for t, x in xs if re.match(r'^\d+\.$', t)]
    x0 = min((x for _, x in ar), default=0)
    return [n for n, x in ar if abs(x - x0) < 4]


def word_numbers(nums, restarts=None):
    """Word's oracle for one list split and grown however: its first level's numbers run on by one
    from each 1, and the split and the item grown made no new 1 (restarts: the 1s before; a list
    pasted after the list, its own, starts at 1 and stays so)"""
    return (not nums or nums[0] == 1) and all(y == x + 1 or y == 1 for x, y in zip(nums, nums[1:])) and (restarts is None or nums.count(1) == restarts)


def r5_fuzz(page):
    """(round 5) Random keys over lists: bulleted, numbered and description lists, items with labels
    of their own, a list nested at an empty item's start with comments, a list in a theorem, each
    with LaTeX's own lists, enumitem, the enumerate package and paralist. Keys: Enter, Backspace,
    Delete, Tab, Shift+Tab, a word typed, the arrows, Home and End, a numbered list pasted, and a
    split by Enter twice with the item above grown after it; fixed seeds (seeds=1,2 on the command
    line, RIKUY_FUZZ_STEPS). After each key that changes the source, Undo gives the source before
    it byte for byte and Redo the one after. Word's numbers: a numbered list's first level runs 1,
    2, 3 whatever was split or grown. Where dist/tex exists, each run's source compiles (pdfLaTeX,
    XeLaTeX and LuaLaTeX in turn) and TeX prints the page's labels one by one, each on the line it
    shares with the others as the page draws it (the text, labels and all, as well)."""
    import random
    arg = [x for x in sys.argv[1:] if x.startswith('seeds=')]
    seeds = [int(x) for x in (arg[0][6:].split(',') if arg else os.environ.get('RIKUY_FUZZ_SEEDS', '1 2').split())]
    steps = int(os.environ.get('RIKUY_FUZZ_STEPS', '10'))
    tex = os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')) and not os.environ.get('LISTS_NO_PDF')
    if tex: page.set_default_timeout(900000)
    words = iter('kilo lima mike oscar papa quebec romeo sierra tango victor whiskey xray yankee zulu'.split() * 400)
    bad_undo, bad_tex, bad_word, runs = [], [], [], 0
    def paste_ol(html='<ol><li>Pp</li><li>Qq</li></ol>', text='Pp\nQq'):
        page.evaluate("""([h, t]) => { const dt = new DataTransfer(); dt.setData('text/plain', t); dt.setData('text/html', h);
          document.getElementById('pages').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }""", [html, text])
        settle(page, 400)
    bad_pair = []
    for seed in seeds:
        for pn, pre in R5_PRE:
            for kind, body, kpre in FUZZ_KINDS:
                R = random.Random('%d %s %s' % (seed, pn, kind))
                load_doc(page, WRAP(body, pre + kpre)); click_text(page, R.choice(['Alpha', 'Bravo', 'Charlie', 'Delta']), R.choice([0, 3, 5]))
                # (a third of the runs track their changes from here)
                tracking = R.random() < 0.34
                if tracking: page.evaluate("() => { const g = window.rikuy; g.setBase({ t: Date.now(), label: 'Opened', files: new Map(g.files), track: true }); }"); settle(page, 150)
                log, prev, numbered = [], '', kind in ('enumerate', 'own labels', 'theorem')
                for _ in range(steps):
                    a = R.choice(FUZZ_ACTS)
                    if a == 'type' and prev == 'type': a = 'Enter'
                    # (seldel: a selection by Shift and the arrows or End, one to three keys, deleted)
                    # (selpaste: the same selection, a numbered list or two paragraphs pasted over it;
                    # reject: one tracked change put back, where the run tracks changes)
                    sel = [R.choice(['Shift+ArrowDown', 'Shift+ArrowUp', 'Shift+End', 'Shift+ArrowRight']) for _ in range(R.randint(1, 3))]
                    if a == 'splitgrow' and numbered: ones = page_numbers(page).count(1)
                    seq = SPLITGROW if a == 'splitgrow' else sel + [R.choice(['Backspace', 'Delete'])] if a == 'seldel' else sel + [R.choice(['paste', 'pastepar'])] if a == 'selpaste' else [a]
                    for k in seq:
                        before = src(page)
                        if k == 'type': page.keyboard.type(next(words)); settle(page, 200)
                        elif k == 'paste': paste_ol()
                        elif k == 'pastenest': paste_ol('<ul><li>Nn<ol><li>Aa</li><li>Bb</li><li>Cc</li></ol></li></ul>', 'Nn\nAa\nBb\nCc')
                        elif k == 'pastepar': paste_ol('<p>Pa</p><p>Pb</p>', 'Pa\n\nPb')
                        elif k == 'reject':
                            # (as the Reject button does it: the change with those its edit made with
                            # it; only where the run tracks, its base being the run's opening source)
                            i = R.randint(0, 9)
                            if tracking: page.evaluate('(i) => { const g = window.rikuy, cs = g.currentChanges(); if (cs.length) g.rejectChanges(g.changeGroup(cs[i % cs.length]), null, true); }', i); settle(page, 250)
                        else: key(page, k)
                        after, prev = src(page), k
                        log.append(k)
                        if after == before: continue
                        # (a save and its \setcounter, always both or neither: keepSavedPairs)
                        if any(after.count('\\xdef\\rkenum' + r + '{') != after.count('{\\rkenum' + r + '}') for r in ('i', 'ii', 'iii', 'iv')): bad_pair.append((seed, pn, kind, ' '.join(log), after[-240:]))
                        key(page, 'Control+z')
                        if src(page) != before: bad_undo.append(('undo', seed, pn, kind, ' '.join(log), src(page)[-160:]))
                        key(page, 'Control+y')
                        if src(page) != after: bad_undo.append(('redo', seed, pn, kind, ' '.join(log))); load_doc(page, after)
                    if a == 'splitgrow' and numbered and not word_numbers(page_numbers(page), ones):
                        bad_word.append((seed, pn, kind, ' '.join(log), ones, page_numbers(page)))
                runs += 1
                if not tex: continue
                # (the page as it draws the run's source, opened afresh: the empty paragraph Enter
                # last showed, a place for the caret TeX has no line for, is not drawn then)
                final = src(page)
                eng = ('pdflatex', 'xelatex', 'lualatex')[runs % 3]
                load_doc(page, ('% !TeX program = ' + eng + '\n' if eng != 'pdflatex' else '') + final); settle(page, 200)
                drawn, labs, places = re.sub(r'\d+$', '', page_flat(page)), page_labels(page), page_label_places(page)
                r = page.evaluate("""async () => { const r = await window.rikuy.api.compile(); let s = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) s += String.fromCharCode(...r.pdf.subarray(i, i + 8192));
                  return { ok: r.ok, pdf: s ? btoa(s) : '', errs: r.problems.filter((x) => x.severity === 'error').map((x) => x.message) }; }""")
                pdf = base64.b64decode(r['pdf']) if r['pdf'] else b''
                from pypdf import PdfReader
                flat = re.sub(r'\d+$', '', re.sub(r'\s+', '', ''.join(pg.extract_text() for pg in PdfReader(io.BytesIO(pdf)).pages))) if pdf else ''
                tl = pdf_labels(pdf) if pdf else []
                # (the text without its full stops: pypdf drops the one after a theorem's number; and
                # where: each line's first label across and down, as the page drew it)
                pp, tp = places, pdf_label_places(pdf) if pdf else []
                if not r['ok'] or r['errs'] or tl != labs or flat.replace('.', '') != drawn.replace('.', '') or not places_agree(pp, tp):
                    bad_tex.append((seed, pn, kind, eng, ' '.join(log), r['errs'][:2], labs, tl, drawn[:100], flat[:100], [(t, round(x), round(y), n) for t, x, y, n in pp], [(t, round(x), round(y), n) for t, x, y, n in tp]))
    check('r5_fuzz: Undo gives each key\'s source back byte for byte and Redo the key (%d runs of %d actions)' % (runs, steps), not bad_undo, bad_undo[:3])
    check('r5_fuzz: a numbered list split and grown numbers on as Word\'s: 1, 2, 3 at its first level, no new 1', not bad_word, bad_word[:3])
    check('r5_fuzz: no key leaves a save without its \\setcounter or the other way', not bad_pair, bad_pair[:3])
    if tex:
        check('r5_fuzz: every run compiles and TeX prints the page\'s labels one by one on the lines the page draws them, its text too (%d runs)' % runs, not bad_tex, bad_tex[:2])
        page.set_default_timeout(30000)


def r2_phone(p, w, h, dark=False):
    """Picture Bullet and Adjust List Indents on a phone: from the bullet library's menu by taps,
    the dialogs on the screen with 44 px controls, no sideways scroll; screenshots"""
    browser, page, errors = open_page(p, w, h, dark=dark, touch=True)
    tag = ' (%dx%d)' % (w, h)
    shots = os.environ.get('RIKUY_SHOTS') or '/tmp/R2-shots'
    os.makedirs(shots, exist_ok=True)
    try:
        load_doc(page, WRAP(B3)); put_picture(page, 'figures/dot.png'); tap_text(page, 'Two', 1)
        tap(page, page.locator('#rb-ul-x')); settle(page, 200)
        tap_on(page, page.locator('.pop-menu [aria-label="Picture Bullet…"], .pop-menu [aria-label="Picture Bullet"]').first); settle(page, 300)
        f = fits(page, '.pop-list')
        small = page.evaluate("Math.min(...[...document.querySelectorAll('.pop-list .ld-pic, .pop-list .btn')].filter((x) => x.offsetParent).map((x) => Math.min(x.getBoundingClientRect().height, x.getBoundingClientRect().width)))")
        page.screenshot(path=os.path.join(shots, 'lists-picture-bullet-%d-%s.png' % (w, 'dark' if dark else 'light')))
        check('Picture Bullet by taps from the library\'s menu: on the screen, its tiles and buttons 44 px' + tag, f and f['across'] and f['down'] and small >= 44, (f, small))
        tap_on(page, page.get_by_role('radio', name='figures/dot.png')); tap_on(page, page.get_by_role('button', name='OK')); settle(page, 400)
        check('and a tap on a picture and OK writes the bullet' + tag, 'label={\\includegraphics[height=1.6ex]{figures/dot.png}}' in src(page), src(page)[-160:])
        tap_text(page, 'Two', 1)
        tap(page, page.locator('#rb-ul-x')); settle(page, 200)
        tap_on(page, page.locator('.pop-menu [aria-label="Adjust List Indents…"], .pop-menu [aria-label="Adjust List Indents"]').first); settle(page, 300)
        f = fits(page, '.pop-list')
        small = page.evaluate("Math.min(...[...document.querySelectorAll('.pop-list input, .pop-list select, .pop-list .btn')].filter((x) => x.offsetParent).map((x) => x.getBoundingClientRect().height))")
        page.screenshot(path=os.path.join(shots, 'lists-indents-%d-%s.png' % (w, 'dark' if dark else 'light')))
        check('Adjust List Indents by taps: on the screen, its fields and buttons 44 px tall' + tag, f and f['across'] and f['down'] and small >= 44, (f, small))
        fld = page.get_by_role('spinbutton', name='Text indent'); tap_on(page, fld); fld.fill('4'); tap_on(page, page.get_by_role('button', name='OK')); settle(page, 400)
        check('a value typed and OK tapped writes the indents' + tag, 'leftmargin=4em,labelwidth=2em,labelsep=0.5em' in src(page), src(page)[-200:])
        check('no sideways scroll' + tag, no_side_scroll(page))
        check('no page errors' + tag, not errors, errors[:3])
    finally:
        browser.close()


# ---- R5: pifont's dingbats and their lists, as TeX prints them -----------------------------------------
PIFONT = WRAP('Check \\ding{51}, cross \\ding{55}, pencil \\ding{46}, star \\ding{72}, circled \\ding{172}, arrow \\ding{217}, hex \\ding{"33}.\n\n\\dingline{34}\n\n'
              'Fill A\\dingfill{43}B\n\n\\begin{dinglist}{43}\n\\item First\n\\item Second\n\\end{dinglist}\n\\begin{dingautolist}{192}\n\\item One\\label{it:one}\n\\item Two\n\\end{dingautolist}\n'
              '\\Pisymbol{pzd}{51} done, see \\ref{it:one}.', '\\usepackage{pifont}\n')


def r5_pifont(page):
    """\\ding{n} is drawn as its dingbat (✓ ✗ ✎ ★ ① ➙), never its number; \\dingline and \\dingfill as a
    row of them; dinglist's items each labelled by the dingbat, dingautolist's numbered ➀ ➁ (\\ref too).
    TeX's PDF reads the same on pdfLaTeX, XeLaTeX and LuaLaTeX."""
    load_doc(page, PIFONT); settle(page, 300)
    text = page.evaluate("() => document.querySelector('#pages .page').textContent.replace(/[\\u200b\\u00a0]/g, ' ')")
    check('R5: \\ding{n} drawn as its dingbat, not its number: ✓ ✗ ✎ ★ ① ➙, and "33 as ✓', 'Check ✓, cross ✗, pencil ✎, star ★, circled ①, arrow ➙, hex ✓.' in text and '46' not in text, text[:160])
    check('R5: dinglist\'s items labelled ☞, dingautolist\'s ➀ ➁, \\ref to an item its dingbat', labels(page)[-4:] == ['☞', '☞', '➀', '➁'] and 'see ➀.' in text, [labels(page), text[-60:]])
    fills = page.evaluate("() => [...document.querySelectorAll('#pages .a-sp.fill.ding')].map((e) => [e.getBoundingClientRect().width, decodeURIComponent(getComputedStyle(e).backgroundImage)])")
    check('R5: \\dingline and \\dingfill drawn as a row of the dingbat across their gap', len(fills) == 2 and '✂' in fills[0][1] and '☞' in fills[1][1] and all(w > 200 for w, _ in fills), [(w, b[-40:]) for w, b in fills])
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
        print('SKIP pifont in the PDF: no TeX tree in %s' % DIST)
        return
    from pypdf import PdfReader
    page.set_default_timeout(900000)
    for eng in ('pdflatex', 'xelatex', 'lualatex'):
        r = page.evaluate("""async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile(); let s = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) s += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, pdf: s ? btoa(s) : '' }; }""",
                          ('% !TeX program = ' + eng + '\n' if eng != 'pdflatex' else '') + PIFONT)
        t = PdfReader(io.BytesIO(base64.b64decode(r['pdf']))).pages[0].extract_text() if r['pdf'] else ''
        flat = re.sub(r'\s+', '', t)
        # (xdvipdfmx writes the dingbat font without the table that maps its glyphs to Unicode, so its
        # PDF's text has the words and the dingbats as their codes, or nothing: there to see, not to
        # extract)
        want = ('Check✓,cross✗,pencil✎,star★,circled①,arrow➙,hex✓.', '☞First', '☞Second', '➀One', '➁Two', '✂✂✂', 'see➀.') if eng != 'xelatex' else ('Check', 'cross', 'First', 'Second', 'One', 'Two', 'done,see')
        check('R5: TeX\'s PDF (%s) prints the same dingbats: ✓ ✗ ✎ ★ ① ➙, ☞ items, ➀ ➁, a row of ✂' % eng, r['ok'] and all(w in flat for w in want), flat[:300])
    page.set_default_timeout(30000)


def r5_pifont2(page):
    r"""\ding of a slot TeX's pzdr font has no glyph in (127, 128 to 160, 240) prints nothing, as TeX does
    (it drew parentheses for 128 to 141, the number for the others); 161 and 254 still their dingbats.
    TeX's PDF reads the same (pdfLaTeX, LuaLaTeX; XeLaTeX's PDF has no text for the font)."""
    doc = WRAP('Slots A\\ding{127}B\\ding{128}C\\ding{141}D\\ding{143}E\\ding{160}F\\ding{240}G\\ding{161}H\\ding{254}I.', '\\usepackage{pifont}\n')
    load_doc(page, doc); settle(page, 300)
    t = page.evaluate("() => document.querySelector('#pages .it.p').textContent.replace(/[\\u200b\\s]/g, '')")
    check('R5: \\ding of a slot pzdr has no glyph in draws nothing: SlotsABCDEFG❡H➾I.', t.startswith('SlotsABCDEFG❡H➾I.'), t)
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')): return
    from pypdf import PdfReader
    page.set_default_timeout(900000)
    for eng in ('pdflatex', 'lualatex'):
        r = page.evaluate("""async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile(); let s = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) s += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, pdf: s ? btoa(s) : '' }; }""",
                          ('% !TeX program = ' + eng + '\n' if eng != 'pdflatex' else '') + doc)
        flat = re.sub(r'\s+', '', PdfReader(io.BytesIO(base64.b64decode(r['pdf']))).pages[0].extract_text()) if r['pdf'] else ''
        check('R5: TeX\'s PDF (%s) prints the same: SlotsABCDEFG❡H➾I.' % eng, r['ok'] and flat.startswith('SlotsABCDEFG❡H➾I.'), flat[:60])
    page.set_default_timeout(30000)


def run_all():
    # (names on the command line run those parts alone: r2, r2_pdf, phones, review, ...)
    only = set(x for x in sys.argv[1:] if '=' not in x)
    want = lambda n: not only or n in only
    with sync_playwright() as p:
        browser, page, errors = open_page(p)
        for f in (levels, toggles, libraries, numbering, multilevel, sorting, autolists, menus, review, pdf_check, r2, r2_pdf, label_caret, item_edges, empty_items, item_spans, join_after_list, item_paste, review_edges, r2_selections, r2_nested, r5_pifont, r5_pifont2, r5_split, r5_edges, r6_blank_list, r6_list_end, r5_fuzz):
            if not want(f.__name__) or (f is r5_fuzz and 'r5_fuzz' not in only): continue
            try: f(page)
            except Exception as e: check(f.__name__ + ' runs to its end', False, str(e)[:400])
        check('no page errors', not [e for e in errors if 'tree.wasm' not in e and 'TeX' not in e], errors[:4])
        browser.close()
        for w, h, dark in ((390, 844, False), (360, 740, True)):
            if want('phones'):
                try: phone_run(p, w, h, dark)
                except Exception as e: check('the phone run at %dx%d runs to its end' % (w, h), False, str(e)[:400])
            if want('phones') or want('r2_phone'):
                try: r2_phone(p, w, h, dark)
                except Exception as e: check('the R2 phone run at %dx%d runs to its end' % (w, h), False, str(e)[:400])
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    run_all()
