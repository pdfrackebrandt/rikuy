"""Paragraphs (src/cmd/para.js, src/parasrc.js, src/ui/paradialog.js), in Chromium.

Align Left, Center, Align Right and Justify by their buttons and by Ctrl+L, Ctrl+E, Ctrl+R and
Ctrl+J on the page: the round trip rule for each (one step, undo to the bytes, the button pressed
on the source read back, hand written forms read and taken off exactly: center, flushright,
{\\centering ...\\par}), a selection of three paragraphs in one environment, a paragraph split out
of a centred group and joined back, a figure by \\centering, and the page drawing the alignment.
Line and Paragraph Spacing: 1.0, 1.15, 1.5, 2.0 for a paragraph (setspace's environments, setspace
loaded once) and the whole document, the page's line height following. Increase and Decrease
Indent (adjustwidth, changepage). Space before and after. Keep with next, keep lines together,
page break before, widow and orphan control. Shading and Borders (tcolorbox, rules, Horizontal
Line). Show marks (Ctrl+Shift+8): drawn, nothing written. The Paragraph dialog: its tabs, its
fields, OK as one step. Layout's paragraph fields; Design's Paragraph Spacing. Agents find every
control by its name. Where dist/tex holds a TeX tree: everything written compiles in the page,
and TeX's PDF puts the words where the page does (pdftotext's boxes). Every baseline of a paragraph
with bold, italic, typewriter, sans serif and the logos the same distance apart (leading)."""
import os, re, sys, base64, tempfile, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, load_doc, src, click_text, select_text, check, results, roundtrip, pressed, ROOT, PRINT_LAYOUT
from playwright.sync_api import sync_playwright

DIST = os.environ.get('RIKUY_DIST') or os.path.join(ROOT, 'dist')
CM = 72.27 / 2.54
def D(body, pre='', cls='\\documentclass{article}'):
    return cls + '\n' + pre + '\\begin{document}\n' + body + '\n\\end{document}\n'
PLAIN = D('First paragraph here with words.\n\nSecond paragraph of the text.\n\nThird one.')
def ENV(name, arg=''):
    return D('First paragraph here with words.\n\n\\begin{' + name + '}' + arg + '\nSecond paragraph of the text.\n\\end{' + name + '}\n\nThird one.')
PKG = lambda p: '\\usepackage{' + p + '}\n'

def cmd(page, cid, args=None):
    return page.evaluate('([c, a]) => window.rikuy.runCommand(c, a === null ? undefined : a)', [cid, args])

def item_of(page, word):
    return page.evaluate('''(w) => { const el = [...document.querySelectorAll('#pages .it')].find((x) => x.textContent.includes(w)); if (!el) return null; const s = getComputedStyle(el);
      return { cls: el.className, align: s.textAlign, lh: parseFloat(s.lineHeight), ml: parseFloat(s.marginLeft), bg: s.backgroundColor, ti: s.textIndent, pl: parseFloat(s.paddingLeft) }; }''', word)

def menu_names(page):
    return page.get_by_role('menu').get_by_role('menuitemradio').all_inner_texts() + page.get_by_role('menu').get_by_role('menuitem').all_inner_texts()


def alignment(page):
    for cid, env, key in (('align-center', 'center', 'Control+e'), ('align-right', 'flushright', 'Control+r'), ('align-left', 'flushleft', 'Control+l')):
        forms = [ENV(env).replace('\\begin{' + env + '}\nSecond', '  \\begin{' + env + '}\n  Second')] if env != 'center' else [D('First paragraph here with words.\n\n{\\centering Second paragraph of the text.\\par}\n\nThird one.')]
        # (the hand written group form comes off as the group: its own bytes back are the plain paragraph)
        roundtrip(page, PLAIN, ('Second', 3), cid, ENV(env), forms=[f for f in forms if '\\centering' in f], label=cid)
        load_doc(page, PLAIN); click_text(page, 'Second', 3)
        page.keyboard.press(key); settle(page, 250)
        check(key + ' on the page writes the ' + env + ' environment', src(page) == ENV(env), src(page)[40:200])
        it = item_of(page, 'Second paragraph')
        check('and the page draws it ' + env, it and it['align'] == {'center': 'center', 'flushright': 'right', 'flushleft': 'left'}[env], it)
        page.keyboard.press('Control+j'); settle(page, 250)
        check('Ctrl+J gives the bytes back: justified is LaTeX\'s own', src(page) == PLAIN)
    # a hand written flushright, indented, comes off exactly
    hw = D('First paragraph here with words.\n\n  \\begin{flushright}\n  Second paragraph of the text.\n  \\end{flushright}\n\nThird one.')
    load_doc(page, hw); click_text(page, 'Second', 3)
    check('a hand written flushright shows Align Right pressed', pressed(page, 'align-right') is True and pressed(page, 'justify') is False)
    cmd(page, 'justify'); settle(page, 200)
    check('Justify takes exactly it off, its indented line kept', src(page) == D('First paragraph here with words.\n\n  Second paragraph of the text.\n\nThird one.'), src(page)[40:200])
    # three paragraphs selected: one environment around them all
    load_doc(page, PLAIN)
    page.evaluate('''() => { const sp = [...document.querySelectorAll('#pages span.t')]; const a = sp.find((x) => x.textContent.includes('First')), z = sp.find((x) => x.textContent.includes('Third'));
      const r = document.createRange(); r.setStart(a.firstChild, 2); r.setEnd(z.firstChild, 3); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }''')
    settle(page, 150)
    cmd(page, 'align-center'); settle(page, 250)
    check('Center on three selected paragraphs: one center environment around them', src(page) == D('\\begin{center}\nFirst paragraph here with words.\n\nSecond paragraph of the text.\n\nThird one.\n\\end{center}'), src(page)[40:220])
    check('the selection stays on the same words', page.evaluate('getSelection().toString()').startswith('rst paragraph') and page.evaluate('getSelection().toString()').endswith('Thi'), page.evaluate('getSelection().toString()'))
    # one of them out of the group, and back: the bytes of before
    cen = src(page)
    click_text(page, 'Second', 2); cmd(page, 'align-right'); settle(page, 250)
    check('Align Right on the middle one splits the group around it', '\\end{center}\n\n\\begin{flushright}\nSecond paragraph of the text.\n\\end{flushright}\n\n\\begin{center}\nThird' in src(page), src(page)[40:300])
    click_text(page, 'Second', 2); cmd(page, 'align-center'); settle(page, 250)
    check('Center again joins the three: the bytes of before', src(page) == cen, src(page)[40:300])
    # a figure: \centering at its body's start
    fig = D('Text.\n\n\\begin{figure}[h]\n\\rule{2cm}{1cm}\n\\caption{A box}\n\\end{figure}')
    load_doc(page, fig)
    page.evaluate('''() => { const r = document.createRange(), el = document.querySelector('#pages .fp'); r.setStart(el, 0); r.collapse(true); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }''')
    settle(page, 150)
    check('a figure without \\centering shows Align Left pressed, as TeX sets it', pressed(page, 'align-left') is True, [pressed(page, x) for x in ('align-left', 'align-center')])
    cmd(page, 'align-center'); settle(page, 250)
    check('Center on a figure writes \\centering at its start', src(page) == fig.replace('[h]\n', '[h]\n\\centering\n'), src(page)[40:200])
    check('and the page centres its picture', page.evaluate('getComputedStyle(document.querySelector("#pages .fp")).textAlign') == 'center')
    page.evaluate('rikuy.undo()'); settle(page, 150)
    check('one undo: the bytes back', src(page) == fig)
    # what cannot: a heading, a list item
    load_doc(page, D('\\section{Head}\nText.\n\n\\begin{itemize}\n\\item One\n\\end{itemize}'))
    click_text(page, 'Head', 1)
    check('a heading: Center disabled (its style\'s)', page.evaluate('rikuy.cmds.enabled(rikuy, "align-center", rikuy.ribbonAt())') is False)
    click_text(page, 'One', 1)
    check('a list item: Center disabled (the list\'s)', page.evaluate('rikuy.cmds.enabled(rikuy, "align-center", rikuy.ribbonAt())') is False)


def spacing(page):
    sp = lambda v: lambda pg: cmd(pg, 'line-spacing', v)
    roundtrip(page, PLAIN, ('Second', 3), sp('1.5'), ENV('onehalfspace').replace('\\begin{document}', PKG('setspace') + '\\begin{document}'),
              off=D('First paragraph here with words.\n\nSecond paragraph of the text.\n\nThird one.', PKG('setspace')), off_command=sp('1.0'), label='Line spacing 1.5 (onehalfspace)')
    load_doc(page, PLAIN); click_text(page, 'Second', 3)
    lh0 = item_of(page, 'Second')['lh']
    cmd(page, 'line-spacing', '2.0'); settle(page, 250)
    check('2.0 writes doublespace and loads setspace once', src(page) == ENV('doublespace').replace('\\begin{document}', PKG('setspace') + '\\begin{document}'), src(page)[:200])
    lh = item_of(page, 'Second')['lh']
    check('the page spaces its lines as \\doublespacing does at 10pt (1.667 times)', abs(lh / lh0 - 1.667) < 0.02, (lh0, lh))
    cmd(page, 'line-spacing', '1.15'); settle(page, 250)
    check('1.15 changes it to spacing{1.15}, setspace not loaded again', '\\begin{spacing}{1.15}\nSecond' in src(page) and src(page).count('{setspace}') == 1, src(page)[:220])
    # the menu: Word's values, the one in force checked, and the whole document's
    page.click('#rc-line-spacing'); settle(page, 200)
    names = page.get_by_role('menu').get_by_role('menuitemradio').all_inner_texts()
    checked = page.get_by_role('menu').get_by_role('menuitemradio', name='1.15', exact=True).get_attribute('aria-checked')
    check('the menu lists 1.0 to 3.0 and the whole document\'s, 1.15 checked', names[:6] == ['1.0', '1.15', '1.5', '2.0', '2.5', '3.0'] and checked == 'true' and any('Whole document' in n for n in names), names)
    page.get_by_role('menu').get_by_role('menuitemradio', name='Whole document: 1.5', exact=True).click(); settle(page, 250)
    check('Whole document: 1.5 writes \\onehalfspacing in the preamble', '\\usepackage{setspace}\n\\onehalfspacing\n\\begin{document}' in src(page), src(page)[:200])
    lh1 = item_of(page, 'First')['lh']
    check('and every paragraph of the page takes it', abs(lh1 / lh0 - 1.25) < 0.02, (lh0, lh1))
    # hand written: \linespread kept as written
    hw = D('Words.', '\\linespread{1.3}\n')
    load_doc(page, hw); click_text(page, 'Words', 2)
    cmd(page, 'line-spacing', {'v': '1.15', 'scope': 'document'}); settle(page, 200)
    check('a hand written \\linespread{1.3} keeps its form: \\linespread{1.15}', src(page) == D('Words.', '\\linespread{1.15}\n'), src(page)[:120])
    cmd(page, 'line-spacing', {'v': '1.0', 'scope': 'document'}); settle(page, 200)
    check('Whole document: 1.0 takes it off', src(page) == D('Words.'))
    # space before and after
    roundtrip(page, PLAIN, ('Second', 3), 'space-before', PLAIN.replace('\n\nSecond', '\n\n\\vspace{12pt}\nSecond'), label='Add Space Before Paragraph')
    roundtrip(page, PLAIN, ('Second', 3), 'space-after', PLAIN.replace('the text.\n', 'the text.\n\\vspace{12pt}\n'), label='Add Space After Paragraph')
    load_doc(page, PLAIN.replace('\n\nSecond', '\n\n\\vspace{12pt}\nSecond')); click_text(page, 'Second', 3)
    page.click('#rc-line-spacing'); settle(page, 200)
    check('the menu says Remove Space Before Paragraph where there is some', page.get_by_role('menu').get_by_role('menuitem', name='Remove Space Before Paragraph', exact=True).count() == 1)
    page.keyboard.press('Escape')


def indents(page):
    # (Home's Increase and Decrease Indent are B3's: outside a list they run these two)
    aw = ENV('adjustwidth', '{1.27cm}{}').replace('\\begin{document}', PKG('changepage') + '\\begin{document}')
    roundtrip(page, PLAIN, ('Second', 3), 'paragraph-indent', aw, off=D('First paragraph here with words.\n\nSecond paragraph of the text.\n\nThird one.', PKG('changepage')), off_command='paragraph-outdent', label='Increase paragraph indent (adjustwidth)')
    load_doc(page, aw); click_text(page, 'Second', 3)
    it = item_of(page, 'Second')
    check('the page sets the paragraph 1.27 cm in', abs(it['ml'] / page.evaluate('rikuy.px') - 1.27 * CM) < 0.5, it)
    cmd(page, 'paragraph-indent'); settle(page, 200)
    check('again: 2.54 cm, Word\'s next step', '\\begin{adjustwidth}{2.54cm}{}' in src(page), src(page)[:200])
    load_doc(page, PLAIN); click_text(page, 'Second', 3)
    check('Decrease paragraph indent is off where there is no indent', page.evaluate('rikuy.cmds.enabled(rikuy, "paragraph-outdent", rikuy.ribbonAt())') is False)
    # memoir has adjustwidth itself: no changepage
    load_doc(page, PLAIN.replace('{article}', '{memoir}')); click_text(page, 'Second', 3)
    cmd(page, 'paragraph-indent'); settle(page, 200)
    check('in memoir no changepage is loaded', '\\begin{adjustwidth}{1.27cm}{}' in src(page) and 'changepage' not in src(page), src(page)[:200])


def flags(page):
    roundtrip(page, PLAIN, ('Second', 3), 'keep-with-next', PLAIN.replace('the text.\n', 'the text.\n\\nopagebreak\n'), label='Keep with next')
    roundtrip(page, PLAIN, ('Second', 3), 'page-break-before', PLAIN.replace('\n\nSecond', '\n\n\\clearpage\nSecond'), label='Page break before')
    roundtrip(page, PLAIN, ('Second', 3), 'keep-lines-together', ENV('samepage'), label='Keep lines together')
    load_doc(page, PLAIN.replace('\n\nSecond', '\n\n\\clearpage\nSecond')); click_text(page, 'Second', 3)
    check('a page break before is drawn: the paragraph on page 2', page.evaluate('[...document.querySelectorAll("#pages > .page")].length') == 2)
    w = D('First paragraph here with words.\n\nSecond paragraph of the text.\n\nThird one.', '\\widowpenalty=10000\n\\clubpenalty=10000\n')
    roundtrip(page, PLAIN, ('Second', 3), 'widow-control', w, label='Widow/Orphan control')
    load_doc(page, PLAIN); click_text(page, 'Second', 3)
    check('Suppress line numbers waits for line numbers; Don\'t hyphenate for babel', page.evaluate('rikuy.cmds.enabled(rikuy, "suppress-line-numbers", rikuy.ribbonAt())') is False and page.evaluate('rikuy.cmds.enabled(rikuy, "dont-hyphenate", rikuy.ribbonAt())') is False)
    bb = D('First paragraph here with words.\n\nSecond paragraph of the text.\n\nThird one.', '\\usepackage[english]{babel}\n')
    roundtrip(page, bb, ('Second', 3), 'dont-hyphenate', bb.replace('\n\nSecond paragraph of the text.\n', '\n\n\\begin{hyphenrules}{nohyphenation}\nSecond paragraph of the text.\n\\end{hyphenrules}\n'), label='Don\'t hyphenate')
    load_doc(page, bb.replace('\n\nSecond paragraph of the text.\n', '\n\n\\begin{hyphenrules}{nohyphenation}\nSecond paragraph of the text.\n\\end{hyphenrules}\n'))
    check('the page does not hyphenate it', 'nohy' in item_of(page, 'Second')['cls'])


def boxes(page):
    sh = ENV('tcolorbox', '[colback=yellow!20,colframe=yellow!20,boxrule=0pt,sharp corners]').replace('\\begin{document}', PKG('tcolorbox') + '\\begin{document}')
    roundtrip(page, PLAIN, ('Second', 3), 'shading', sh, off=D('First paragraph here with words.\n\nSecond paragraph of the text.\n\nThird one.', PKG('tcolorbox')),
              off_command=lambda pg: cmd(pg, 'shading', {'color': None}), label='Shading')
    load_doc(page, sh); click_text(page, 'Second', 3)
    it = item_of(page, 'Second')
    check('the page draws the paragraph on its colour, its text 5 mm in as tcolorbox sets it', it['bg'] not in ('rgba(0, 0, 0, 0)', 'transparent') and abs(it['pl'] / page.evaluate('rikuy.px') - 14.23) < 0.5, it)
    # Word's standard colours are dvipsnames: xcolor gets the option, before tcolorbox loads it
    load_doc(page, PLAIN); click_text(page, 'Second', 3)
    cmd(page, 'shading', {'color': 'Orange'}); settle(page, 250)
    check('Orange (a dvipsnames colour): \\usepackage[dvipsnames]{xcolor} before tcolorbox', '\\usepackage[dvipsnames]{xcolor}\n\\usepackage{tcolorbox}\n' in src(page) and 'colback=Orange' in src(page), src(page)[:240])
    # borders
    roundtrip(page, PLAIN, ('Second', 3), 'borders', PLAIN.replace('the text.\n', 'the text.\n\\par\\noindent\\rule{\\linewidth}{0.4pt}\n'), label='Borders (Bottom Border)')
    load_doc(page, PLAIN); click_text(page, 'Second', 3)
    cmd(page, 'borders', {'kind': 'box'}); settle(page, 250)
    check('Outside Borders: a framed tcolorbox', '\\begin{tcolorbox}[colback=white,colframe=black,boxrule=0.4pt,sharp corners]\nSecond' in src(page), src(page)[:260])
    cmd(page, 'borders', {'kind': 'none'}); settle(page, 250)
    check('No Border takes the box off again (the package line stays)', src(page) == D('First paragraph here with words.\n\nSecond paragraph of the text.\n\nThird one.', PKG('tcolorbox')), src(page)[:200])
    load_doc(page, PLAIN); click_text(page, 'Second', 3)
    cmd(page, 'horizontal-line'); settle(page, 250)
    check('Horizontal Line: a rule as a paragraph of its own after this one', src(page) == PLAIN.replace('the text.\n', 'the text.\n\n\\noindent\\rule{\\linewidth}{0.4pt}\n'), src(page)[40:240])
    check('drawn on the page', page.evaluate('!!document.querySelector("#pages .a-rule, #pages .atom.a-rule")'))


def marks(page):
    load_doc(page, D('A paragraph.\n\nLine one\\\\ line two.\n\nDots\\dotfill 5\n\n\\vspace{12pt}\nAfter.')); click_text(page, 'A para', 2)
    before = src(page)
    page.keyboard.press('Control+Shift+8'); settle(page, 200)
    on = page.evaluate('document.body.classList.contains("marks-on")')
    pil = page.evaluate('getComputedStyle(document.querySelector("#pages .it.p"), "::after").content')
    br = page.evaluate('getComputedStyle(document.querySelector("#pages .a-br"), "::before").content')
    check('Ctrl+Shift+8 shows the marks: ¶ at each paragraph\'s end, ↵ at a line break', on and '¶' in pil and '↵' in br, (on, pil, br))
    check('Show marks is pressed, and nothing is written', pressed(page, 'show-marks') is True and src(page) == before)
    check('the leader of \\dotfill is drawn as dots', 'dots' in page.evaluate('document.querySelector("#pages .a-sp").className'))
    page.keyboard.press('Control+Shift+8'); settle(page, 150)
    check('and again hides them', not page.evaluate('document.body.classList.contains("marks-on")'))


def dialog(page):
    load_doc(page, PLAIN); click_text(page, 'Second', 3)
    cmd(page, 'paragraph-settings'); settle(page, 300)
    dlg = page.get_by_role('dialog', name='Paragraph')
    check('the Paragraph dialog opens, named Paragraph, with Word\'s two tabs', dlg.count() == 1 and dlg.get_by_role('tab', name='Indents and Spacing').count() == 1 and dlg.get_by_role('tab', name='Line and Page Breaks').count() == 1)
    vis = page.evaluate('(() => { const r = document.querySelector(".pop-pd").getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; })()')
    check('it stands inside the window', vis)
    dlg.get_by_role('combobox', name='Alignment').select_option('center')
    dlg.get_by_label('Before (pt)').fill('6')
    dlg.get_by_role('combobox', name='Line spacing', exact=True).select_option('onehalf')
    dlg.get_by_role('tab', name='Line and Page Breaks').click()
    dlg.get_by_label('Keep with next').check()
    h0 = page.evaluate('rikuy.hist.length')
    dlg.get_by_role('button', name='OK').click(); settle(page, 300)
    s = src(page)
    check('OK writes each change, one step of history', page.evaluate('rikuy.hist.length') == h0 + 1 and s == D('First paragraph here with words.\n\n\\vspace{6pt}\n\\begin{onehalfspace}\n\\begin{center}\nSecond paragraph of the text.\n\\end{center}\n\\end{onehalfspace}\n\\nopagebreak\n\nThird one.', PKG('setspace')), s[:400])
    page.evaluate('rikuy.undo()'); settle(page, 200)
    check('one undo gives the bytes back', src(page) == PLAIN)
    # read back
    load_doc(page, D('A.\n\n\\vspace{6pt}\n\\begin{flushright}\n\\noindent\\hangindent=1.5cm Second paragraph of the text.\n\\end{flushright}\n\nB.')); click_text(page, 'Second', 3)
    cmd(page, 'paragraph-settings'); settle(page, 300)
    dlg = page.get_by_role('dialog', name='Paragraph')
    vals = page.evaluate('["pd-align", "pd-special", "pd-by", "pd-before"].map((id) => document.getElementById(id).value)')
    check('the dialog shows what the source has: Right, Hanging by 1.5 cm, 6 pt before', vals == ['right', 'hanging', '1.5', '6'], vals)
    page.keyboard.press('Escape'); settle(page, 100)
    check('Escape closes it, nothing written', page.get_by_role('dialog', name='Paragraph').count() == 0)
    # the right click menu has Paragraph…
    load_doc(page, PLAIN); click_text(page, 'Second', 3)
    page.evaluate('rikuy.runCommand("context-menu")'); settle(page, 200)
    check('the right click menu offers Paragraph Settings', page.get_by_role('menu').get_by_role('menuitem', name='Paragraph Settings').count() == 1)
    page.keyboard.press('Escape')


def layout_and_design(page):
    load_doc(page, PLAIN); click_text(page, 'Second', 3)
    page.get_by_role('tablist', name='Ribbon').get_by_role('tab', name='Layout', exact=True).click(); settle(page, 200)
    click_text(page, 'Second', 3); settle(page, 200)
    f = page.get_by_role('spinbutton', name='Indent Left', exact=True)
    check('Layout › Paragraph has its four fields', all(page.get_by_role('spinbutton', name=n, exact=True).count() == 1 for n in ('Indent Left', 'Indent Right', 'Spacing Before', 'Spacing After')))
    f.fill('1.5'); f.press('Enter'); settle(page, 300)
    check('Indent Left 1.5 writes adjustwidth{1.5cm}{}', '\\begin{adjustwidth}{1.5cm}{}\nSecond' in src(page), src(page)[:200])
    click_text(page, 'Second', 3); settle(page, 200)
    check('and the field shows it back', page.evaluate('document.getElementById("rl-indent-left").value') == '1.5')
    sb = page.get_by_role('spinbutton', name='Spacing After', exact=True)
    sb.fill('6'); sb.press('Enter'); settle(page, 300)
    check('Spacing After 6 writes \\vspace{6pt} after it', '\\vspace{6pt}' in src(page), src(page)[100:300])
    page.get_by_role('tablist', name='Ribbon').get_by_role('tab', name='Design', exact=True).click(); settle(page, 200)
    load_doc(page, PLAIN); click_text(page, 'Second', 3)
    page.click('#rc-paragraph-spacing'); settle(page, 200)
    items = page.get_by_role('menu').get_by_role('menuitemradio').all_inner_texts()
    check('Design › Paragraph Spacing lists Word\'s sets', items == ['No Paragraph Space', 'Compact', 'Tight', 'Open', 'Relaxed', 'Double'], items)
    page.get_by_role('menu').get_by_role('menuitemradio', name='Relaxed').click(); settle(page, 300)
    check('Relaxed: parskip with 6 pt and \\onehalfspacing', src(page) == D('First paragraph here with words.\n\nSecond paragraph of the text.\n\nThird one.', '\\usepackage[skip=6pt]{parskip}\n\\usepackage{setspace}\n\\onehalfspacing\n'), src(page)[:220])
    check('the page leaves 6 pt between the paragraphs', abs(page.evaluate('rikuy.model.opts.parskip') * 10 - 6) < 0.01)
    page.click('#rc-paragraph-spacing'); settle(page, 200)
    page.get_by_role('menu').get_by_role('menuitemradio', name='No Paragraph Space').click(); settle(page, 300)
    check('No Paragraph Space takes both off (setspace\'s line stays)', src(page) == D('First paragraph here with words.\n\nSecond paragraph of the text.\n\nThird one.', '\\usepackage{setspace}\n'), src(page)[:200])
    page.get_by_role('tablist', name='Ribbon').get_by_role('tab', name='Home', exact=True).click(); settle(page, 150)


def agents(page):
    load_doc(page, PLAIN); click_text(page, 'Second', 3)
    names = ['Show marks', 'Align Left', 'Center', 'Align Right', 'Justify', 'Line and Paragraph Spacing', 'Shading', 'Borders', 'Paragraph Settings']
    tb = page.get_by_role('tabpanel', name='Home')
    got = {n: tb.get_by_role('button', name=n, exact=True).count() for n in names}
    check('Home › Paragraph has Word\'s controls by their names', all(v == 1 for v in got.values()), got)
    box = page.get_by_role('combobox', name='Search', exact=True)
    box.click(); box.fill('double spacing'); settle(page, 150)
    found = page.get_by_role('listbox', name='Commands', exact=True).get_by_role('option').all_inner_texts()
    page.keyboard.press('Escape'); page.keyboard.press('Escape')
    check('the search box finds Line and Paragraph Spacing by "double spacing"', found and found[0].startswith('Line and Paragraph Spacing'), found[:3])
    click_text(page, 'Second', 3)
    check('Ctrl+M is still Formula, not an indent', page.evaluate('rikuy.cmds.commands().filter((c) => (c.keys || []).includes("Ctrl+M")).map((c) => c.id)') == ['formula'])


def compile_doc(page, text):
    page.set_default_timeout(600000)
    r = page.evaluate('''async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile(); let s = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) s += String.fromCharCode(...r.pdf.subarray(i, i + 8192));
      return { ok: r.ok, pages: r.pages, b64: r.pdf ? btoa(s) : '', log: (r.log || '').slice(-1500) }; }''', text)
    page.set_default_timeout(30000)
    out = {'ok': r['ok'], 'pages': r['pages'], 'words': [], 'log': r['log']}
    if not r['b64']: return out
    f = tempfile.NamedTemporaryFile(suffix='.pdf', delete=False); f.write(base64.b64decode(r['b64'])); f.close()
    bb = subprocess.run(['pdftotext', '-bbox', f.name, '-'], capture_output=True, text=True).stdout
    for pg in bb.split('<page ')[1:]:
        out['words'].append([(float(m[0]), float(m[1]), float(m[2]), float(m[3]), m[4]) for m in re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>', pg)])
    os.unlink(f.name)
    return out

def page_x(page, word):
    """Where the page draws a word: its left edge from the text block's, in pt"""
    return page.evaluate('''(w) => { const px = window.rikuy.px, sp = [...document.querySelectorAll('#pages span.t')].find((s) => s.textContent.includes(w)); if (!sp) return null;
      const r = document.createRange(), i = sp.textContent.indexOf(w); r.setStart(sp.firstChild, i); r.setEnd(sp.firstChild, i + w.length); const b = r.getBoundingClientRect(), pb = sp.closest('.pb, .flow').getBoundingClientRect();
      return { l: (b.left - pb.left) / px, r: (b.right - pb.left) / px, w: pb.width / px }; }''', word)

# ---- R5: which paragraphs TeX indents after an environment ------------------------------------------
R5_ENVS = ('itemize', 'quote', 'center', 'verbatim', 'equation', 'align', 'theorem', 'tcolorbox')


def r5_indent(page):
    """Text right after \\end{itemize}, a quote, center, verbatim or a display (no blank line) goes on
    with no indent; after a blank line it is indented, displays too; after a LaTeX theorem none,
    after amsthm's one an indent; after a tcolorbox an indent. The page draws each as TeX's PDF sets
    it, on pdfLaTeX, XeLaTeX and LuaLaTeX."""
    body = []
    for e in R5_ENVS:
        inner = '\\item x' if e == 'itemize' else 'x'
        body.append('Before %s.\n\\begin{%s}\n%s\n\\end{%s}\nAfter%s text.\n\nPlain %s.\n\\begin{%s}\n%s\n\\end{%s}\n\nBlank%s text.\n' % (e, e, inner, e, e, e, e, inner, e, e))
    for thm in ('', '\\usepackage{amsthm}\n'):
        doc = D('\n'.join(body), '\\usepackage{amsmath}\n\\usepackage{tcolorbox}\n' + thm + '\\newtheorem{theorem}{Theorem}\n')
        load_doc(page, doc); settle(page, 300)
        got = page.evaluate("() => Object.fromEntries([...document.querySelectorAll('#pages .it.p')].filter((e) => /^(After|Blank)[a-z]/.test(e.textContent)).map((e) => [e.textContent.split(' ')[0], e.classList.contains('ind') && !e.classList.contains('cont')]))")
        tex_ind = {'Aftertheorem': bool(thm), 'Aftertcolorbox': True}
        want = {('After' if k < len(R5_ENVS) else 'Blank') + R5_ENVS[k % len(R5_ENVS)]: tex_ind.get(('After' if k < len(R5_ENVS) else 'Blank') + R5_ENVS[k % len(R5_ENVS)], k >= len(R5_ENVS)) for k in range(2 * len(R5_ENVS))}
        check('R5: the page indents the paragraph after an environment as TeX does (%s): none right after a list, a quote, center, verbatim or a display, one after a blank line' % ('amsthm' if thm else 'LaTeX\'s theorems'),
              got == want, {k: (got.get(k), v) for k, v in want.items() if got.get(k) != v})
        if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')): continue
        for eng in (('pdflatex', 'xelatex', 'lualatex') if thm else ('pdflatex',)):
            c = compile_doc(page, ('% !TEX program = ' + eng + '\n' if eng != 'pdflatex' else '') + doc)
            W = [w for pg in c['words'] for w in pg]
            left = min((w[0] for w in W), default=0)
            pdf = {w[4]: w[0] - left > 5 for w in W if re.match(r'^(After|Blank)[a-z]+$', w[4])}
            check('R5: and TeX\'s PDF (%s, %s) indents the same paragraphs' % (eng, 'amsthm' if thm else 'LaTeX\'s theorems'), c['ok'] and pdf == want, {k: (pdf.get(k), v) for k, v in want.items() if pdf.get(k) != v})


# ---- R5: blindtext's filler, and what a document's own environment prints as it opens -------------------
def r5_blindtext(page):
    """\\blindtext and \\Blindtext[n][m] are drawn as the filler TeX prints (Latin without babel, English
    and German with it), not as their source: the same paragraphs with the same words as TeX's PDF."""
    body = 'AAA\n\n\\blindtext\n\nBBB\n\n\\blindtext[2]\n\nCCC\n\n\\Blindtext\n\nDDD\n\n\\Blindtext[2][2]\n\nEEE'
    # (letters without their accents: pdfTeX's OT1 umlauts come out of the PDF as u and \u00a8)
    import unicodedata
    norm = lambda t: re.sub(r'[^A-Za-z0-9ß]+', '', unicodedata.normalize('NFKD', t))
    for lang, pre in (('Latin', ''), ('English', '\\usepackage[english]{babel}\n'), ('German', '\\usepackage[ngerman]{babel}\n')):
        doc = D(body, pre + '\\usepackage{blindtext}\n')
        load_doc(page, doc); settle(page, 300)
        paras = page.evaluate("() => [...document.querySelectorAll('#pages .it.p')].map((e) => e.textContent)")
        whole = page.evaluate("() => [...document.querySelectorAll('#pages .it.p:not(.split-b)')].length")
        check('R5: blindtext\'s filler drawn (%s): 14 paragraphs, no source' % lang, whole == 14 and not any('\\\\' in t for t in paras) and len(paras[1]) > 500, [whole] + [t[:30] for t in paras])
        if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')): continue
        for eng in (('pdflatex', 'xelatex', 'lualatex') if lang == 'English' else ('pdflatex',)):
            c = compile_doc(page, ('% !TEX program = ' + eng + '\n' if eng != 'pdflatex' else '') + doc)
            pdf = norm(' '.join(w[4] for pg in c['words'] for w in pg if not w[4].isdigit()))
            check('R5: and TeX\'s PDF (%s, %s) prints the same words in the same order' % (eng, lang), c['ok'] and pdf.startswith(norm(''.join(paras))), (len(pdf), len(norm(''.join(paras))), pdf[:80]))


def r5_userenv(page):
    """A document's own environment whose opening prints words (custom-environment's "Beispiel 1:" from
    a list's \\item[...] and its counter) draws them before its text, numbered as TeX numbers them, its
    optional argument after them; TeX's PDF has the same (pdfLaTeX, XeLaTeX, LuaLaTeX)."""
    pre = ('\\newcounter{examplecounter}\n\\renewcommand{\\theexamplecounter}{\\arabic{examplecounter}}\n\\newenvironment{Beispiel}[1][]{%\n\\goodbreak%\n\\refstepcounter{examplecounter}%\n'
           '\\begin{list}{}{\\setlength{\\rightmargin}{\\leftmargin}}%\n\\item[{\\textbf{Beispiel~\\theexamplecounter:}}]#1\\par\\nobreak}{%\n\\end{list}}\n'
           '\\newenvironment{note}{\\par\\noindent\\textit{Note.}\\ }{\\par}\n')
    doc = D('Intro.\n\n\\begin{Beispiel}[A title]\\label{b:one}\nFirst body.\n\\end{Beispiel}\n\n\\begin{Beispiel}\nSecond body.\n\\end{Beispiel}\n\n\\begin{note}\nMind this.\n\\end{note}\n\nSee \\ref{b:one}.', pre)
    load_doc(page, doc); settle(page, 300)
    t = page.evaluate("() => document.querySelector('#pages').textContent.replace(/[\\u200b]/g, '').replace(/\\u00a0/g, ' ').replace(/\\s+/g, ' ')")
    want = ['Beispiel 1: A title', 'First body.', 'Beispiel 2:', 'Second body.', 'Note. Mind this.', 'See 1.']
    # (the words compared without their spaces: a list item's label stands apart from its text in a box of its own)
    t = t.replace(' ', '')
    pos = [t.find(w.replace(' ', '')) for w in want]
    check('R5: a document\'s own environment draws what its opening prints, numbered: Beispiel 1: A title, Beispiel 2:, Note., and \\ref gives 1', all(p >= 0 for p in pos) and pos == sorted(pos), (pos, t[:200]))
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')): return
    for eng in ('pdflatex', 'xelatex', 'lualatex'):
        c = compile_doc(page, ('% !TEX program = ' + eng + '\n' if eng != 'pdflatex' else '') + doc)
        pt = re.sub(r'\s+', ' ', ' '.join(w[4] for pg in c['words'] for w in pg))
        pp = [pt.find(w) for w in want]
        check('R5: and TeX\'s PDF (%s) prints the same in the same order' % eng, c['ok'] and all(p >= 0 for p in pp) and pp == sorted(pp), (pp, pt[:200]))


def r5_indent2(page):
    r"""The indent after an environment as each class and package sets it: \par after a list gives it back,
    the AMS classes' theorems (amsthm built in) indent after them, report's and the titlepage option's
    abstract (a page of its own) too, a \newenvironment named like a theorem is a group (indent after), one
    wrapping itemize is a list (none), a figure between a list and the text changes nothing. TeX's PDF sets
    the same (pdfLaTeX; the first case on XeLaTeX and LuaLaTeX too)."""
    cases = [
        ('\\par after a list', D('Lead text.\n\\begin{itemize}\n\\item x\n\\end{itemize}\n\\par\nMarkone text.\n\\begin{equation}\nx\n\\end{equation}\n\\par\nMarktwo text.'), {'Markone': True, 'Marktwo': True}),
        ('amsart\'s theorem', D('Lead text.\n\\begin{theorem}\nx\n\\end{theorem}\nMarkone text.', '\\newtheorem{theorem}{Theorem}\n', '\\documentclass{amsart}'), {'Markone': True}),
        ('report\'s abstract', D('\\begin{abstract}\nx\n\\end{abstract}\nMarkone text.', '', '\\documentclass{report}'), {'Markone': True}),
        ('a \\newenvironment named remark, and one wrapping itemize', D('Lead text.\n\\begin{remark}\nx\n\\end{remark}\nMarkone text.\n\\begin{mylist}\n\\item x\n\\end{mylist}\nMarktwo text.',
                                                     '\\newenvironment{remark}{\\par\\textbf{Remark.}}{\\par}\n\\newenvironment{mylist}{\\begin{itemize}}{\\end{itemize}}\n'), {'Markone': True, 'Marktwo': False}),
        ('a figure between a list and the text', D('Lead text.\n\\begin{itemize}\n\\item x\n\\end{itemize}\n\\begin{figure}[h]\n\\centering\nPicture\n\\caption{Cap}\n\\end{figure}\nMarkone text.'), {'Markone': False}),
    ]
    has_tex = os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm'))
    for k, (name, doc, want) in enumerate(cases):
        # (a word at the margin to measure from: \\noindent Zero, as the page's first paragraph)
        doc = doc.replace('\\begin{document}\n', '\\begin{document}\n\\noindent Zero.\n\n')
        load_doc(page, doc); settle(page, 300)
        got = page.evaluate("(ws) => Object.fromEntries(ws.map((w) => { const p = [...document.querySelectorAll('#pages .it.p')].find((e) => e.textContent.trim().startsWith(w)); return [w, p ? p.classList.contains('ind') && !p.classList.contains('cont') : null]; }))", list(want))
        check('R5: the indent after an environment, %s: %s' % (name, want), got == want, got)
        if not has_tex: continue
        for eng in (('pdflatex', 'xelatex', 'lualatex') if k == 0 else ('pdflatex',)):
            c = compile_doc(page, ('% !TEX program = ' + eng + '\n' if eng != 'pdflatex' else '') + doc)
            W = [w for pg in c['words'] for w in pg]
            left = next((w[0] for w in W if w[4] == 'Zero.'), 0)
            pdf = {w[4]: w[0] - left > 5 for w in W if w[4] in want}
            check('R5: and TeX\'s PDF (%s, %s) indents the same' % (eng, name), c['ok'] and pdf == want, (pdf, want))


def r5_userenv2(page):
    r"""A document's own environment draws only what its opening prints: none of a minipage's width, a
    tcolorbox's options, adjustwidth's lengths or \hspace*'s; the optional argument's default where none
    is given; a counter reset by its \newcounter[section] parent. As TeX's PDF prints it (pdfLaTeX,
    XeLaTeX, LuaLaTeX)."""
    pre = ('\\usepackage{tcolorbox}\n\\usepackage{changepage}\n\\newcounter{exa}[section]\n\\newenvironment{exa}{\\refstepcounter{exa}\\par\\noindent\\textbf{Example \\theexa.} }{\\par}\n'
           '\\newenvironment{mybox}{\\begin{minipage}{0.5\\textwidth}}{\\end{minipage}}\n\\newenvironment{tb}{\\begin{tcolorbox}[colback=red!5]}{\\end{tcolorbox}}\n'
           '\\newenvironment{aw}{\\begin{adjustwidth}{1cm}{1cm}}{\\end{adjustwidth}}\n\\newenvironment{myskip}{\\hspace*{2em}}{}\n\\newenvironment{memo}[1][Dflt]{\\textbf{Memo #1.} }{}\n')
    body = ('\\section{One}\n\\begin{exa}Aaa.\\end{exa}\n\\begin{exa}Bbb.\\end{exa}\n\\section{Two}\n\\begin{exa}Ccc.\\end{exa}\n\n\\begin{memo}Hhh.\\end{memo}\n\n\\begin{memo}[Given]Iii.\\end{memo}\n\n'
            '\\begin{mp}Ddd.\\end{mp}\n\n\\begin{tb}Eee.\\end{tb}\n\n\\begin{aw}Fff.\\end{aw}\n\n\\begin{hs}Ggg.\\end{hs}')
    doc = D(body, pre)
    load_doc(page, doc); settle(page, 300)
    t = page.evaluate("() => [...document.querySelectorAll('#pages .it.p, #pages .it.h')].map((e) => e.textContent).join(' ').replace(/\\s+/g, ' ')")
    want = ['Example 1. Aaa.', 'Example 2. Bbb.', 'Example 1. Ccc.', 'Memo Dflt. Hhh.', 'Memo Given. Iii.', 'Ddd.', 'Eee.', 'Fff.', 'Ggg.']
    pos = [t.find(w) for w in want]
    bad = [x for x in ('0.5', 'colback', '1cm', '2em') if x in t]
    check('R5: own environments draw only what their openings print, the default argument, a counter reset by its section', all(p >= 0 for p in pos) and pos == sorted(pos) and not bad, (pos, bad, t[:300]))
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')): return
    for eng in ('pdflatex', 'xelatex', 'lualatex'):
        c = compile_doc(page, ('% !TEX program = ' + eng + '\n' if eng != 'pdflatex' else '') + doc)
        pt = re.sub(r'\s+', ' ', ' '.join(w[4] for pg in c['words'] for w in pg))
        pp = [pt.find(w) for w in want]
        check('R5: and TeX\'s PDF (%s) prints the same and none of those' % eng, c['ok'] and all(p >= 0 for p in pp) and pp == sorted(pp) and not [x for x in ('0.5', 'colback', '1cm', '2em') if x in pt], (pp, pt[:300]))


def r5_userenv3(page):
    r"""Environments of the document's own (the review's cases and definitions from the corpus,
    test/fixtures/r5_userenv.json): each drawn at least as like TeX's PDF as main drew it (difflib's ratio
    of their words), the opening, the body and the closing read as TeX reads them: a definition named
    like a built in theorem draws its own words, a list or a theorem it opens holds the body. With the
    TeX tree, against TeX's PDF compiled now (pdfLaTeX), else against the words kept in the fixture."""
    import json, difflib
    F = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures', 'r5_userenv.json'), encoding='utf8'))['cases']
    W = lambda t: re.findall(r'\w+', t)
    has_tex = os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm'))
    worse = {}
    for k, c in F.items():
        load_doc(page, c['doc']); settle(page, 300)
        drawn = page.evaluate("() => [...document.querySelectorAll('#pages .it')].map((e) => e.innerText).join(' ')")
        tex = c['tex']
        if has_tex:
            r = compile_doc(page, c['doc'])
            # (each page's number, its last word, left out)
            if r['ok'] and r['words']: tex = ' '.join(' '.join(w[4] for w in pg if not (w is pg[-1] and w[4].isdigit())) for pg in r['words'])
        ratio = difflib.SequenceMatcher(None, W(tex), W(drawn), autojunk=False).ratio()
        if ratio < c['main_ratio'] - 1e-6: worse[k] = (round(ratio, 3), c['main_ratio'], ' '.join(W(drawn))[:120], ' '.join(W(tex))[:120])
    check('R5: no environment of the document\'s own is drawn less like TeX\'s PDF than main drew it (%d cases)' % len(F), not worse, worse)
    # LaTeX's \newtheorem heads have no full stop and set the name in bold; amsthm's have one
    for pre, want in (('', ['Satz 1 A statement.', 'Definition 1 (Name) A meaning.']), ('\\usepackage{amsthm}\n', ['Satz 1. A statement.', 'Definition 1 (Name). A meaning.'])):
        load_doc(page, D('\\begin{satzX}\nA statement.\n\\end{satzX}\n\\begin{defX}[Name]\nA meaning.\n\\end{defX}', pre + '\\newtheorem{satzX}{Satz}\n\\newtheorem{defX}{Definition}\n')); settle(page, 200)
        t = page.evaluate("() => [...document.querySelectorAll('#pages .it.p')].map((e) => e.textContent.replace(/\\s+/g, ' ').trim())")
        check('R5: theorem heads %s: %s' % ('with amsthm' if pre else 'of LaTeX\'s \\newtheorem', want), t == want, t)
        if has_tex:
            r = compile_doc(page, D('\\begin{satzX}\nA statement.\n\\end{satzX}\n\\begin{defX}[Name]\nA meaning.\n\\end{defX}', pre + '\\newtheorem{satzX}{Satz}\n\\newtheorem{defX}{Definition}\n'))
            pt = re.sub(r'\s+', ' ', ' '.join(w[4] for pg in r['words'] for w in pg))
            check('R5: and TeX\'s PDF prints them so', r['ok'] and all(w in pt for w in want), pt[:120])

def r5_userenv_para(page):
    r"""Every paragraph command works on a paragraph inside an environment of the document's own as on
    one outside it (they did nothing there, its paragraph read through the definition's map had no
    places): each writes the same into the source in both, round a body the definition's opening and
    closing stand round."""
    pre = '\\newenvironment{note}{\\par\\noindent\\textbf{Note.}\\ }{\\par}\n'
    plain = D('Before words.\n\nBody words here.\n\nAfter words.', pre)
    inside = D('Before words.\n\n\\begin{note}\nBody words here.\n\\end{note}\n\nAfter words.', pre)
    cmds = [('align-center', None), ('align-right', None), ('align-left', None), ('paragraph-indent', None), ('line-spacing', '1.5'), ('keep-with-next', None),
            ('keep-lines-together', None), ('page-break-before', None), ('dont-hyphenate', None), ('hanging-indent', None), ('space-before', 12), ('space-after', 12)]
    def run(doc, cmd, arg):
        load_doc(page, doc); click_text(page, 'Body', 2)
        page.evaluate('([id, a]) => a === null ? window.rikuy.runCommand(id) : window.rikuy.runCommand(id, a)', [cmd, arg]); settle(page, 250)
        return src(page)
    import difflib
    def added(a, b):
        return ''.join(b[j1:j2] for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes() if op in ('insert', 'replace'))
    bad, done = {}, []
    # (the source written inside, the environment's own lines taken out, is the source written outside)
    strip = lambda t: t.replace('\\begin{note}\n', '').replace('\n\\end{note}', '')
    for cmd, arg in cmds:
        a = run(plain, cmd, arg)
        b = run(inside, cmd, arg)
        if a == plain: continue  # (a command with nothing to write on this paragraph anywhere)
        done.append(cmd)
        if b == inside or strip(b) != a: bad[cmd] = (added(plain, a)[:80], added(inside, b)[:80])
    check('R5: every paragraph command writes the same inside an environment of the document\'s own as outside it (%d commands)' % len(done), not bad and len(done) >= 10, (bad, done))
    load_doc(page, inside); settle(page, 200)
    t = page.evaluate("() => document.querySelector('#pages').innerText.replace(/\\s+/g, ' ')")
    check('R5: and the environment is drawn as TeX prints it: Note. Body words here.', 'Note. Body words here.' in t, t[:120])


def r5_userenv4(page):
    r"""Theorem heads keep their full stop where TeX prints one (acmart, llncs, amsthm loaded by a project
    .sty) and have none with LaTeX's own \newtheorem; \newenvironment{proof}{\paragraph{Proof:}} draws its
    heading once; an environment defined twice (\renewenvironment after a use) is drawn as main draws it,
    never the second definition at the first use. Against TeX's PDF (pdfLaTeX)."""
    has_tex = os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm'))
    body = '\\begin{theorem}\nA statement.\n\\end{theorem}'
    cases = [('acmart', {'main.tex': '\\documentclass{acmart}\n\\begin{document}\n' + body + '\n\\end{document}\n'}, True),
             ('llncs', {'main.tex': '\\documentclass{llncs}\n\\begin{document}\n' + body + '\n\\end{document}\n'}, True),
             ('amsthm from a project .sty', {'main.tex': '\\documentclass{article}\n\\usepackage{mythm}\n\\begin{document}\n' + body + '\n\\end{document}\n', 'mythm.sty': '\\RequirePackage{amsthm}\n\\newtheorem{theorem}{Theorem}\n'}, True),
             ('LaTeX\'s own', {'main.tex': '\\documentclass{article}\n\\newtheorem{theorem}{Theorem}\n\\begin{document}\n' + body + '\n\\end{document}\n'}, False)]
    for name, files, stop in cases:
        load_doc(page, files); settle(page, 300)
        t = page.evaluate("() => document.querySelector('#pages .it.p').textContent.replace(/\\s+/g, ' ').trim()")
        check('R5: the theorem head %s a full stop (%s)' % ('with' if stop else 'without', name), re.match(r'Theorem [\d.]+%s A statement' % ('\\.' if stop else ''), t) is not None, t)
        if has_tex:
            page.evaluate('(fs) => { for (const [n, t] of Object.entries(fs)) if (n !== "main.tex") window.rikuy.files.set(n, t); }', files)
            c = compile_doc(page, files['main.tex'])
            pt = re.sub(r'\s+', ' ', ' '.join(w[4] for pg in c['words'] for w in pg))
            check('R5: and TeX\'s PDF (%s) prints it so' % name, c['ok'] and re.search(r'Theorem [\d.]*\d%s A statement' % ('\\.' if stop else ''), pt) is not None, pt[:120])
    doc = D('Intro.\n\n\\begin{proof}\nUxa body.\n\\end{proof}', '\\usepackage{amssymb}\n\\newenvironment{proof}{\\paragraph{Proof:}}{\\hfill$\\square$}\n')
    load_doc(page, doc); settle(page, 300)
    t = page.evaluate("() => document.querySelector('#pages').innerText.replace(/\\s+/g, ' ')")
    check('R5: \\paragraph{Proof:} in a definition drawn once: Proof: Uxa body.', t.count('Proof:') == 1 and 'Proof: Uxa body.' in t, t[:120])
    if has_tex:
        c = compile_doc(page, doc)
        pt = re.sub(r'\s+', ' ', ' '.join(w[4] for pg in c['words'] for w in pg))
        check('R5: and TeX\'s PDF prints Proof: once', c['ok'] and pt.count('Proof:') == 1, pt[:120])
    doc = D('\\begin{note}One.\\end{note}\n\n\\renewenvironment{note}{\\par\\noindent\\textbf{Second:} }{\\par}\n\\begin{note}Two.\\end{note}', '\\newenvironment{note}{\\par\\noindent\\textbf{First:} }{\\par}\n')
    load_doc(page, doc); settle(page, 300)
    t = page.evaluate("() => document.querySelector('#pages').innerText.replace(/\\s+/g, ' ')")
    check('R5: an environment defined twice is never drawn with the later definition at the first use', 'Second: One.' not in t and 'One.' in t and 'Two.' in t, t[:120])


def r5_userenv5(page):
    r"""An environment of the document's own the page cannot run (corpus definitions round contlabelframe,
    test/fixtures/r5_userenv_fallback.json) is drawn exactly as main drew it, its built in theorem head
    "Definition 1." included, never the unknown environment's tag; TeX's PDF prints the heads too."""
    import json
    F = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures', 'r5_userenv_fallback.json'), encoding='utf8'))['cases']
    for k, c in F.items():
        load_doc(page, c['doc']); settle(page, 300)
        drawn = page.evaluate("() => [...document.querySelectorAll('#pages .it')].map((e) => e.innerText).join(' ')")
        check('R5: %s: drawn as main drew it (%s)' % (k, re.sub(r'\s+', ' ', c['main'])[:40]), drawn == c['main'], (re.sub(r'\s+', ' ', drawn)[:160], re.sub(r'\s+', ' ', c['main'])[:160]))
        if os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
            r = compile_doc(page, c['doc'])
            pt = re.sub(r'\s+', ' ', ' '.join(w[4] for pg in r['words'] for w in pg))
            check('R5: %s: TeX\'s PDF has the heads the page draws (Definition 1, Definition 2 or Satz)' % k, r['ok'] and 'Definition 1:' in pt and all(w in drawn for w in ('Definition 1', 'Ein')), pt[:120])


def hinting(p):
    """A Chromium that hints its fonts in full (CI's runner did): the page's words keep TeX's
    widths, not widths rounded to whole pixels, so the page puts them where TeX does"""
    was = os.environ.get('CHROME_ARGS', '')
    os.environ['CHROME_ARGS'] = (was + ' --font-render-hinting=full').strip()
    # (other launch arguments than the shared Chromium's: open_page() launches one for this part alone)
    try:
        br, page, errors = open_page(p)
        load_doc(page, D('\\noindent Leftmost words here.\n\n\\begin{center}\nCentredword alone.\n\\end{center}\n\n\\begin{flushright}\nRightword alone.\n\\end{flushright}'))
        settle(page, 500)
        got = [page_x(page, w) for w in ('Centredword', 'Rightword')]
        br.close()
    finally:
        os.environ['CHROME_ARGS'] = was
    # (TeX's: Centredword from 129.6 to 185.4 bp of the text's left, Rightword from 269.7 to 314.9;
    # with the fonts' hinting the page had 127.4 to 185.7 and 265.1 to 313.1)
    BP = 72 / 72.27
    want = [(129.53, 185.41), (269.73, 314.95)]
    check('with the fonts hinted in full, the page sets Centredword and Rightword where TeX does (within 0.5 bp)', all(g and abs(g['l'] * BP - a) < 0.5 and abs(g['r'] * BP - b) < 0.5 for g, (a, b) in zip(got, want)), got)


def compile_pdf(page):
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
        print('SKIP the PDF of the paragraphs: no TeX tree in %s' % DIST)
        return
    BP = 72 / 72.27
    text = D('\\noindent Leftmost words here.\n\n\\begin{center}\nCentredword alone.\n\\end{center}\n\n\\begin{flushright}\nRightword alone.\n\\end{flushright}\n\n'
             '\\begin{adjustwidth}{2cm}{}\nAdjustedword starts here.\n\\end{adjustwidth}\n\n\\begin{tcolorbox}[colback=yellow!20,colframe=yellow!20,boxrule=0pt,sharp corners]\nShadedword in a box.\n\\end{tcolorbox}\n\n'
             '\\noindent\\hangindent=1cm ' + ' '.join(['Hanging'] + ['words of a long paragraph'] * 8) + '\n\\nopagebreak\n\n\\begin{onehalfspace}\n' + ' '.join(['Spaced lines of a paragraph that runs on.'] * 6) + '\n\\end{onehalfspace}\n\n'
             '\\begin{samepage}\nKept.\n\\end{samepage}\n\n\\begin{hyphenrules}{nohyphenation}\nUnhyphenated.\n\\end{hyphenrules}\n\nDots\\dotfill 5\n\n\\vspace{12pt}\nSpaced after.',
             '\\usepackage[english]{babel}\n\\usepackage{setspace}\n\\usepackage{changepage}\n\\usepackage{tcolorbox}\n\\widowpenalty=10000\n\\clubpenalty=10000\n')
    c = compile_doc(page, text)
    check('everything Rikuy writes for paragraphs compiles in the page (pdfLaTeX)', c['ok'] and c['words'], c['log'][-400:])
    if not c['ok'] or not c['words']: return
    W = [w for pg in c['words'] for w in pg]
    x = lambda word: next((w for w in W if w[4].startswith(word)), None)
    left = x('Leftmost')[0]
    def px_of(word):
        p = page_x(page, word)
        return (p['l'] * BP + left, p['r'] * BP + left) if p else None
    for word, what in (('Centredword', 'centred'), ('Rightword', 'at the right'), ('Adjustedword', '2 cm in'), ('Shadedword', '5 mm into its box'), ('Dots', 'the leader\'s first word')):
        t, p = x(word), px_of(word)
        check('TeX sets "%s" %s, where the page draws it (within 2 bp)' % (word, what), t and p and abs(t[0] - p[0]) < 2, (t, p))
    r5 = [w for w in W if w[4] == '5']
    rw = x('Rightword'); margin = max(w[2] for w in W if abs(w[1] - rw[1]) < 1)
    check('\\dotfill sends 5 to the right margin in TeX\'s PDF', r5 and abs(r5[-1][2] - margin) < 1.5, (r5[-1:] if r5 else None, margin))
    # the hanging paragraph's lines: the first at the margin, the others 1 cm in, in TeX's PDF and on the page
    h0 = x('Hanging'); sp0 = x('Spaced')
    lines = {}
    for w in W:
        if h0[1] - 1 <= w[1] < sp0[1] - 1: lines.setdefault(round(w[1]), []).append(w[0])
    starts = [round(min(v) - left, 1) for k, v in sorted(lines.items())]
    check('the hanging indent: the first line at the margin, the next ones 1 cm in, in TeX\'s PDF', len(starts) > 1 and abs(starts[0]) < 1 and all(abs(x0 - CM * BP) < 1 for x0 in starts[1:]), starts)
    hp = page.evaluate('''() => { const el = [...document.querySelectorAll('#pages .it.p')].find((x) => x.textContent.startsWith('Hanging')); const s = getComputedStyle(el); return [parseFloat(s.paddingLeft) / window.rikuy.px, parseFloat(s.textIndent) / window.rikuy.px]; }''')
    check('and the page hangs it the same: lines after the first 1 cm in, the first at the margin', abs(hp[0] - CM) < 0.3 and abs(hp[0] + hp[1]) < 0.3, hp)
    sp = sorted({round(w[1], 1) for w in W if w[4] == 'Spaced'})
    gap = sp[1] - sp[0] if len(sp) > 1 else 0
    check('onehalfspace\'s lines 15 pt apart in TeX\'s PDF (1.25 times 12 pt), as the page spaces them', abs(gap - 15 * BP) < 0.6, sp[:4])



def select_words(page, a, b):
    """A selection from the start of word a to the end of word b on the page"""
    page.evaluate('''([a, b]) => { const sp = [...document.querySelectorAll('#pages span.t')]; const x = sp.find((s) => s.textContent.includes(a)), z = sp.find((s) => s.textContent.includes(b));
      const r = document.createRange(); r.setStart(x.firstChild, x.textContent.indexOf(a)); r.setEnd(z.firstChild, z.textContent.indexOf(b) + b.length);
      document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }''', [a, b])
    settle(page, 150)

def balanced(t):
    st = []
    for m in re.finditer(r'\\(begin|end)\{([^}]+)\}', t):
        if m.group(1) == 'begin': st.append(m.group(2))
        elif not st or st.pop() != m.group(2): return False
    return not st

def tex_ok(page, text, label):
    """Where dist/tex has a tree: the text compiles in the page; its words and TeX's boxes"""
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')): return None
    c = compile_doc(page, text)
    check(label + ': compiles in the page (pdfLaTeX)', c['ok'] and c['words'], c['log'][-300:])
    return c if c['ok'] and c['words'] else None

# a line from margin to margin in a test's text: TeX's text block measured by it
EDGES = '\\noindent Leftedge\\hfill Rightedge\n\n'
def centred_in_pdf(c, word):
    """Whether TeX's PDF centres the line of the word: the line's middle at the text block's, which
    EDGES marks (within 3 bp)"""
    W = [w for pg in c['words'][:1] for w in pg]
    t = next((w for w in W if w[4].startswith(word)), None)
    l, r = next((w for w in W if w[4] == 'Leftedge'), None), next((w for w in W if w[4] == 'Rightedge'), None)
    if not t or not l or not r: return None
    line = [w for w in W if abs(w[1] - t[1]) < 1]
    return abs((min(w[0] for w in line) + max(w[2] for w in line)) / 2 - (l[0] + r[2]) / 2) < 3

def caret_at(page, sel):
    page.evaluate('''(sel) => { const r = document.createRange(), el = document.querySelector(sel); r.setStart(el, 0); r.collapse(true); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }''', sel)
    settle(page, 150)


def reviewed(page):
    """The hostile review of b265b6f, each case as the reviewer gave it (b1 to b8 and t2 to t17 of
    the review), compiled where TeX refused what was written or set it elsewhere than the page drew it"""
    # b1: two paragraphs of a centred group and one after it selected, Align Right: every environment closed
    s = D('\\begin{center}\nAlpha words.\n\nBeta words.\n\\end{center}\n\nGamma words.\n\nDelta words.')
    load_doc(page, s); select_words(page, 'Beta', 'Gamma')
    cmd(page, 'align-right'); settle(page, 250)
    t = src(page)
    check('review 1: Align Right over the end of a centred group and the paragraph after it: one flushright, every environment closed', t == D('\\begin{center}\nAlpha words.\n\\end{center}\n\n\\begin{flushright}\nBeta words.\n\nGamma words.\n\\end{flushright}\n\nDelta words.'), t[40:300])
    check('and the page draws Beta and Gamma at the right, Alpha centred', [(item_of(page, w) or {}).get('align') for w in ('Alpha', 'Beta', 'Gamma')] == ['center', 'right', 'right'])
    select_words(page, 'Alpha', 'Beta'); cmd(page, 'justify'); settle(page, 250)
    check('Justify over the first two: the environments fit around what is left', src(page) == D('Alpha words.\n\nBeta words.\n\n\\begin{flushright}\nGamma words.\n\\end{flushright}\n\nDelta words.'), src(page)[40:300])
    tex_ok(page, t, 'review 1')
    # b2: the dialog over two paragraphs (a centred one and a plain one): Space Before for both, at their places
    s = D('\\begin{center}\nBravo words here.\n\\end{center}\n\nSpace words here.\n\nAfter.')
    load_doc(page, s); select_words(page, 'Bravo', 'Space')
    cmd(page, 'paragraph-settings'); settle(page, 300)
    dlg = page.get_by_role('dialog', name='Paragraph')
    dlg.get_by_label('Before (pt)').fill('12')
    dlg.get_by_role('button', name='OK').click(); settle(page, 300)
    t = src(page)
    check('review 2: the dialog over two paragraphs writes each one\'s \\vspace before it, nothing inside a word', t == D('\\vspace{12pt}\n\\begin{center}\nBravo words here.\n\\end{center}\n\n\\vspace{12pt}\nSpace words here.\n\nAfter.'), t[40:300])
    tex_ok(page, t, 'review 2')
    # b5, b6: the caret after OK: the next key goes into the words, not into \begin{document}
    load_doc(page, D('Intro.\n\nTarget words here.\n\nAfter.')); click_text(page, 'Target', 3)
    cmd(page, 'paragraph-settings'); settle(page, 300)
    dlg = page.get_by_role('dialog', name='Paragraph')
    dlg.get_by_role('combobox', name='Alignment').select_option('right')
    dlg.get_by_label('Before (pt)').fill('6')
    dlg.get_by_role('button', name='OK').click(); settle(page, 300)
    page.keyboard.type('Z'); settle(page, 250)
    check('review 3: after OK the next key lands where the caret was, in "Target" (the caret mapped through every edit)', src(page) == D('Intro.\n\n\\vspace{6pt}\n\\begin{flushright}\nTarZget words here.\n\\end{flushright}\n\nAfter.'), src(page)[40:260])
    # t14: a commented out \end{center} before the paragraph: no join (joined, it compiled to an error)
    s = D('Intro.\n\n\\begin{center}\nX\n\\end{center}\n% \\end{center}\n\nC words here.\n\nAfter.')
    load_doc(page, s); click_text(page, 'C words', 2); cmd(page, 'align-center'); settle(page, 250)
    t = src(page)
    check('review 4: Center beside a commented out \\end{center}: an environment of its own, the comment untouched', t == s.replace('C words here.', '\\begin{center}\nC words here.\n\\end{center}'), t[40:300])
    tex_ok(page, t, 'review 4')
    # t13: beside a LaTeX paragraph
    s = D('Intro.\n\n% rikuy: latex\n\\begin{center}\nRaw stuff\n\\end{center}\n\nC words here.\n\nAfter.')
    load_doc(page, s); click_text(page, 'C words', 2); cmd(page, 'align-center'); settle(page, 250)
    check('review 5: Center beside a LaTeX paragraph\'s center: not joined into it', src(page) == s.replace('C words here.', '\\begin{center}\nC words here.\n\\end{center}'), src(page)[40:300])
    # b4: Tabs over a selection into \textbf{: the fill at the selection's end, nothing taken
    load_doc(page, D('Some \\textbf{bold} words here.')); select_words(page, 'Some', 'bold')
    cmd(page, 'tab-leader', 'dots'); settle(page, 250)
    check('review 6: Tabs over a selection writes \\dotfill at its end and takes nothing away', src(page) == D('Some \\textbf{bold\\dotfill} words here.'), src(page)[40:200])
    # t17: { \centering ...} and {\centering<newline>...}
    for g, r in (('{ \\centering Words here.\\par}', '{ \\raggedleft Words here.\\par}'), ('{\\centering\nWords here.\\par}', '{\\raggedleft\nWords here.\\par}')):
        load_doc(page, D('Intro.\n\n' + g + '\n\nAfter.')); click_text(page, 'Words', 2)
        check('review 7: %s shows Center pressed' % g.replace('\n', ' (line break) '), pressed(page, 'align-center') is True)
        cmd(page, 'align-right'); settle(page, 200)
        check('and Align Right changes its declaration in place', src(page) == D('Intro.\n\n' + r + '\n\nAfter.'), src(page)[40:200])
        tex_ok(page, src(page), 'review 7')
        click_text(page, 'Words', 2); cmd(page, 'justify'); settle(page, 200)
        check('and Justify takes the group off', src(page) == D('Intro.\n\nWords here.\n\nAfter.'), src(page)[40:200])
    # t7, q.tex: a quote's paragraph centred: inside the quote, where TeX centres it; written outside, not centred
    s = D(EDGES + 'Intro words.\n\n\\begin{quote}\nQuoted words.\n\\end{quote}\n\nAfter.')
    load_doc(page, s); click_text(page, 'Quoted', 2); cmd(page, 'align-center'); settle(page, 250)
    t = src(page)
    check('review 8: Center in a quote writes center inside the quote', t == s.replace('Quoted words.', '\\begin{center}\nQuoted words.\n\\end{center}'), t[40:300])
    out = D(EDGES + 'Intro words.\n\n\\begin{center}\n\\begin{quote}\nOutside words.\n\\end{quote}\n\\end{center}\n\nAfter.')
    load_doc(page, out); click_text(page, 'Outside', 2)
    check('and a center written around a quote: the page draws the words flush, as TeX sets them, and the ribbon says Justify', (item_of(page, 'Outside') or {}).get('align') != 'center' and pressed(page, 'justify') is True, (item_of(page, 'Outside'), pressed(page, 'justify')))
    c = tex_ok(page, t, 'review 8, center inside the quote')
    if c: check('TeX centres the quote\'s words when center is inside it', centred_in_pdf(c, 'Quoted') is True)
    c = tex_ok(page, out, 'review 8, center around the quote')
    if c: check('and does not centre them when center is around it, as the page draws them', centred_in_pdf(c, 'Outside') is False)
    # t12: a figure in amsart without \centering: TeX centres it, so does the page
    # (words, not a rule, in it: pdftotext's boxes are words)
    am = D(EDGES + 'Text.\n\n\\begin{figure}[h]\nFigword in a figure\n\\caption{c}\n\\end{figure}', '', '\\documentclass{amsart}')
    load_doc(page, am)
    fa = page.evaluate('''() => { const el = [...document.querySelectorAll('#pages .fp *')].filter((x) => x.textContent.includes('Figword')).pop(); let e = el; while (e && getComputedStyle(e).display === 'inline') e = e.parentElement; return e ? getComputedStyle(e).textAlign : null; }''')
    check('review 9: a figure in amsart without \\centering is drawn centred, as the class sets it', fa == 'center', fa)
    caret_at(page, '#pages .fp')
    check('and the ribbon shows Center pressed', pressed(page, 'align-center') is True)
    c = tex_ok(page, am, 'review 9')
    if c: check('and TeX\'s PDF centres it', centred_in_pdf(c, 'Figword') is True)
    # b4: Shading's More colors: an HTML colour stays a shading, compiles, drawn
    load_doc(page, D('Intro.\n\nShade words here.\n\nAfter.')); click_text(page, 'Shade', 2)
    cmd(page, 'shading', {'color': 'rgb,255:red,231;green,84;blue,128'}); settle(page, 300)
    t = src(page)
    check('review 12: More colors\' E75480 as shading: colback={rgb,255:red,231;green,84;blue,128}, tcolorbox loaded', 'colback={rgb,255:red,231;green,84;blue,128}' in t and '\\usepackage{tcolorbox}' in t, t[:400])
    check('and the page draws it on that colour', (item_of(page, 'Shade words') or {}).get('bg') == 'rgb(231, 84, 128)', item_of(page, 'Shade words'))
    tex_ok(page, t, 'review 12')
    # b4: {\centering ...} without \par: not centred by TeX, nor by the page
    g = D(EDGES + 'Intro words here.\n\n{\\centering Grouped words.}\n\nAfter.')
    load_doc(page, g); click_text(page, 'Grouped', 2)
    check('review 13: {\\centering ...} without \\par: drawn justified, Justify pressed', pressed(page, 'justify') is True and (item_of(page, 'Grouped') or {}).get('align') != 'center')
    c = tex_ok(page, g, 'review 13')
    if c: check('and TeX does not centre it', centred_in_pdf(c, 'Grouped') is False)
    # t2: a paragraph with display math centred whole
    m = D(EDGES + 'Before.\n\nMath starts\n\\[ x^2 + y^2 \\]\nand continues.\n\nAfter.')
    load_doc(page, m); click_text(page, 'continues', 2); cmd(page, 'align-center'); settle(page, 250)
    t = src(page)
    check('review 17: Center in a paragraph with display math centres the whole paragraph', t == D(EDGES + 'Before.\n\n\\begin{center}\nMath starts\n\\[ x^2 + y^2 \\]\nand continues.\n\\end{center}\n\nAfter.'), t[40:300])
    check('and the page draws its words before and after the formula centred', [(item_of(page, w) or {}).get('align') for w in ('Math starts', 'continues')] == ['center', 'center'])
    c = tex_ok(page, t, 'review 17')
    if c: check('as TeX\'s PDF sets them', centred_in_pdf(c, 'Math') is True and centred_in_pdf(c, 'and') is True)
    # b2: the dialog in a figure: Centered shown for \centering, Right sets \raggedleft, the widows box in the same step
    fig = D('Text.\n\n\\begin{figure}[h]\n\\centering\n\\rule{2cm}{1cm}\n\\caption{A box}\n\\end{figure}')
    load_doc(page, fig); caret_at(page, '#pages .fp')
    cmd(page, 'paragraph-settings'); settle(page, 300)
    dlg = page.get_by_role('dialog', name='Paragraph')
    check('review 11: the dialog in a figure with \\centering shows Centered', page.evaluate('document.getElementById("pd-align").value') == 'center')
    dlg.get_by_role('combobox', name='Alignment').select_option('right')
    dlg.get_by_role('tab', name='Line and Page Breaks').click(); dlg.get_by_label('Widow/Orphan control').check()
    h0 = page.evaluate('rikuy.hist.length')
    dlg.get_by_role('button', name='OK').click(); settle(page, 300)
    t = src(page)
    check('and Right writes \\raggedleft in its place, the widows set in the same step', '\\begin{figure}[h]\n\\raggedleft\n\\rule' in t and '\\widowpenalty=10000' in t and page.evaluate('rikuy.hist.length') == h0 + 1, t[:300])


def open_phone(p, width, height, dark=False):
    """The page on a phone: a touch screen (taps, no hover, no right click), Chromium's mobile viewport"""
    import browser as B
    br = p.chromium.launch(args=[a for a in os.environ.get('CHROME_ARGS', '').split() if a])
    ctx = br.new_context(viewport={'width': width, 'height': height}, color_scheme='dark' if dark else 'light', device_scale_factor=2, has_touch=True, is_mobile=True)
    # (a phone's Print Layout, which this suite was written for: browser.py, PRINT_LAYOUT)
    ctx.add_init_script(PRINT_LAYOUT)
    # (as open_page's contexts: the page's timers seen, so settle() waits for the ones a step set
    # going; motion off, so a menu or a dialog is measured where it lands, not half way in)
    ctx.add_init_script(B.TIMERS)
    if os.environ.get('RIKUY_MOTION') != '1':
        ctx.add_init_script(B.MOTION_OFF)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
    html = open(os.path.join(DIST, 'rikuy.html'), encoding='utf8').read()
    doc = B.SKELETON_HEAD + html + '</body></html>'
    def handler(route):
        url = route.request.url
        if url.startswith('https://rikuy.test/'):
            path = url[len('https://rikuy.test/'):].split('?')[0]
            f = os.path.join(DIST, path)
            # (a page file at its address without .html, as Pages serves it: the widget document of the
            # opening document's live graph; else the page itself answered, which refuses to be framed)
            if path and not os.path.isfile(f) and os.path.isfile(f + '.html'): f, path = f + '.html', path + '.html'
            if path and os.path.isfile(f):
                ct = 'text/javascript' if path.endswith(('.js', '.mjs')) else 'application/wasm' if path.endswith('.wasm') else 'text/html; charset=utf-8' if path.endswith('.html') else 'application/octet-stream'
                return route.fulfill(status=200, content_type=ct, headers=B.policy(DIST, '/' + path), body=open(f, 'rb').read())
            return route.fulfill(status=200, content_type='text/html; charset=utf-8', headers=B.policy(DIST, '/'), body=doc)
        if url in B.ROUTES:
            return route.fulfill(status=200, content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}, body=open(B.ROUTES[url], 'rb').read())
        return route.abort()
    ctx.route('**/*', handler)
    page.goto('https://rikuy.test/')
    page.evaluate('localStorage.clear()'); page.reload()
    page.wait_for_function('window.rikuy && document.getElementById("boot").hidden', timeout=60000)
    # (and through init, the fonts in and the page laid out again for them, as open_page() ends)
    B.ready(page)
    return br, page, errors

def tap_word(page, word, off=2):
    """A finger on the page at a word: the caret goes there"""
    b = page.evaluate('''([w, off]) => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes(w)); if (!s) return null; s.scrollIntoView({ block: 'center' });
      const r = document.createRange(), i = s.textContent.indexOf(w) + off; r.setStart(s.firstChild, i); r.setEnd(s.firstChild, i + 1); const b = r.getBoundingClientRect(); return [b.left + 1, b.top + b.height / 2]; }''', [word, off])
    settle(page, 150)
    page.touchscreen.tap(b[0], b[1]); settle(page, 250)

def sideways(page):
    return page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')

def phone(p):
    """On a phone (390 x 844 and 360 x 740, touch): alignment, line spacing and Show marks by a tap,
    no key needed; the Paragraph dialog fits the screen and scrolls; 44 px targets; the page never
    scrolls sideways; screenshots at 390 px, light and dark"""
    for w, h in ((390, 844), (360, 740)):
        br, page, errors = open_phone(p, w, h)
        load_doc(page, PLAIN); settle(page, 300)
        tap_word(page, 'Second', 3)
        page.locator('#rc-align-center').tap(); settle(page, 300)
        check('%d px: a tap on Center writes the center environment, no key needed' % w, src(page) == ENV('center'), src(page)[40:200])
        check('%d px: and the page draws it centred' % w, (item_of(page, 'Second paragraph') or {}).get('align') == 'center')
        tap_word(page, 'Second', 3)
        page.locator('#rc-justify').tap(); settle(page, 300)
        check('%d px: a tap on Justify gives the bytes back' % w, src(page) == PLAIN, src(page)[40:200])
        tap_word(page, 'Second', 3)
        page.locator('#rc-line-spacing').tap(); settle(page, 300)
        menu = page.get_by_role('menu')
        fits = page.evaluate('(() => { const m = [...document.querySelectorAll("body > .pop")].pop(); if (!m) return null; const r = m.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0; })()')
        check('%d px: a tap on Line and Paragraph Spacing opens its menu inside the screen' % w, menu.count() == 1 and fits, fits)
        menu.get_by_role('menuitemradio', name='1.5', exact=True).first.tap(); settle(page, 300)
        check('%d px: a tap on 1.5 writes setspace\'s onehalfspace around the paragraph' % w, '\\begin{onehalfspace}\nSecond paragraph of the text.\n\\end{onehalfspace}' in src(page), src(page)[:300])
        page.evaluate('rikuy.undo()'); settle(page, 200)
        page.locator('#rc-show-marks').tap(); settle(page, 200)
        check('%d px: a tap on Show marks shows them, nothing written' % w, page.evaluate('document.body.classList.contains("marks-on")') and src(page) == PLAIN)
        page.locator('#rc-show-marks').tap(); settle(page, 200)
        check('%d px: and a second tap hides them' % w, not page.evaluate('document.body.classList.contains("marks-on")'))
        big = page.evaluate('''() => [...document.querySelectorAll('.rb-grp[data-group="paragraph"] button')].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return [b.id || b.dataset.cmd || '', Math.round(r.width), Math.round(r.height)]; })''')
        check('%d px: the Paragraph group\'s targets are 44 px for a finger (a split button\'s arrow 28 px wide beside its 44 px button)' % w, big and all(x[2] >= 44 and (x[1] >= 44 or (x[0].endswith('-x') and x[1] >= 28)) for x in big), big)
        tap_word(page, 'Second', 3)
        page.locator('#rc-paragraph-settings').tap(); settle(page, 400)
        box = page.evaluate('''() => { const d = document.querySelector('.pop-pd'); if (!d) return null; const r = d.getBoundingClientRect(), s = getComputedStyle(d);
          return { l: r.left, r: r.right, t: r.top, b: r.bottom, sh: d.scrollHeight, ch: d.clientHeight, oy: s.overflowY, iw: innerWidth, ih: innerHeight }; }''')
        check('%d px: the Paragraph dialog opens by a tap and fits the screen\'s width and height' % w, box and box['l'] >= 0 and box['r'] <= box['iw'] + 1 and box['t'] >= 0 and box['b'] <= box['ih'] + 1, box)
        check('%d px: what it holds past the screen scrolls inside it' % w, box and (box['sh'] <= box['ch'] + 1 or box['oy'] in ('auto', 'scroll')), box)
        dlg = page.get_by_role('dialog', name='Paragraph')
        dlg.get_by_role('combobox', name='Alignment').select_option('right')
        dlg.get_by_role('button', name='OK').tap(); settle(page, 300)
        check('%d px: OK by a tap writes it' % w, src(page) == ENV('flushright'), src(page)[40:200])
        check('%d px: the page never scrolled sideways' % w, sideways(page) <= 0, sideways(page))
        check('%d px: no page errors' % w, not errors, errors[:3])
        br.close()
    for dark in (False, True):
        br, pg, er = open_phone(p, 390, 844, dark)
        load_doc(pg, D('First paragraph here with words that run on.\n\n\\begin{center}\nA centred paragraph.\n\\end{center}\n\nThird one.'))
        tap_word(pg, 'centred', 2)
        pg.evaluate('document.getElementById("rc-align-center").scrollIntoView({ inline: "center" })'); settle(pg, 200)
        tag = 'phone-' + ('dark' if dark else 'light') + '-390'
        pg.screenshot(path='/tmp/B2-shots/' + tag + '.png')
        pg.locator('#rc-paragraph-settings').tap(); settle(pg, 400)
        pg.screenshot(path='/tmp/B2-shots/' + tag + '-dialog.png')
        br.close()

def screenshots(p):
    out = '/tmp/B2-shots'
    os.makedirs(out, exist_ok=True)
    for dark in (False, True):
        for w in (1920, 1366, 390):
            b, page, errors = open_page(p, width=w, height=900, dark=dark)
            tag = ('dark' if dark else 'light') + '-' + str(w)
            load_doc(page, D('First paragraph here with words that run on for a while to fill a line.\n\n\\begin{center}\nA centred paragraph.\n\\end{center}\n\n\\begin{tcolorbox}[colback=yellow!20,colframe=yellow!20,boxrule=0pt,sharp corners]\nA shaded paragraph.\n\\end{tcolorbox}\n\n\\noindent\\hangindent=1cm Hanging ' + 'words of a hanging paragraph ' * 6 + '\n\nLine one\\\\ line two.', '\\usepackage{tcolorbox}\n'))
            click_text(page, 'centred', 2); settle(page, 300)
            page.screenshot(path=os.path.join(out, tag + '-home.png'))
            cmd(page, 'show-marks'); settle(page, 200)
            page.screenshot(path=os.path.join(out, tag + '-marks.png'))
            cmd(page, 'show-marks')
            click_text(page, 'centred', 2)
            cmd(page, 'paragraph-settings'); settle(page, 300)
            page.screenshot(path=os.path.join(out, tag + '-dialog.png'))
            page.get_by_role('dialog', name='Paragraph').get_by_role('tab', name='Line and Page Breaks').click(); settle(page, 150)
            page.screenshot(path=os.path.join(out, tag + '-dialog-breaks.png'))
            page.keyboard.press('Escape'); settle(page, 100)
            click_text(page, 'centred', 2)
            if w > 520:
                page.click('#rc-line-spacing') if page.evaluate('!!document.getElementById("rc-line-spacing").offsetParent') else page.click('#rg-home-paragraph')
                settle(page, 200)
                page.screenshot(path=os.path.join(out, tag + '-spacing-menu.png'))
                page.keyboard.press('Escape')
            if w > 860:
                page.get_by_role('tablist', name='Ribbon').get_by_role('tab', name='Layout', exact=True).click()
            else:
                page.select_option('#rb-tabsel', 'layout')
            settle(page, 200); click_text(page, 'centred', 2); settle(page, 200)
            page.screenshot(path=os.path.join(out, tag + '-layout.png'))
            check('no page errors in the screenshots at %s' % tag, not errors, errors[:3])
            b.close()


# ---- R1: what the paragraph batch left (PLAN.md task 61) -------------------------------------------
def r1_marks(page):
    """Show marks draws a dot in each space, a degree sign in each ~ and a bracket where a \\label
    stands, over the page and taking no room; nothing written; off again takes them away"""
    d = D('One two three four.\n\nFig.~5 here and a label\\label{x} there.\n\n\\noindent Leftedge\\hfill Rightedge')
    load_doc(page, d); click_text(page, 'One', 1)
    before = page.evaluate('[...document.querySelectorAll("#pages .it.p")].map((p) => p.getBoundingClientRect().height)')
    page.keyboard.press('Control+Shift+8'); settle(page, 400)
    k = page.evaluate('[...document.querySelectorAll("#pages .pmk > span")].map((s) => s.className)')
    after = page.evaluate('[...document.querySelectorAll("#pages .it.p")].map((p) => p.getBoundingClientRect().height)')
    check('R1: Show marks: a dot in each space, a degree sign in the ~, a bracket at the \\label', k.count('pm-nb') == 1 and k.count('pm-lb') == 1 and k.count('pm-sp') == 8, k)
    check('R1: nothing written, and no paragraph moves (the marks take no room, a filled line stays one line)', src(page) == d and before == after, (before, after))
    nb = page.evaluate('''() => { const m = document.querySelector('.pmk .pm-nb').getBoundingClientRect(); const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('Fig.')); const r = document.createRange(); const i = s.textContent.indexOf('Fig.') + 4; r.setStart(s.firstChild, i); r.setEnd(s.firstChild, i + 1); const b = r.getBoundingClientRect(); return [m.left, b.left, b.right]; }''')
    check('R1: the degree sign stands in the space the ~ makes', nb[1] - 1 <= nb[0] <= nb[2] + 1, nb)
    page.keyboard.press('Control+Shift+8'); settle(page, 200)
    check('R1: and Show marks off takes them away', page.evaluate('document.querySelectorAll("#pages .pmk > span").length') == 0)

def r1_fills(page):
    """\\hfill, \\dotfill and \\hrulefill take what their line leaves, as TeX stretches them"""
    load_doc(page, D('Left \\hfill Right\n\nName\\dotfill 12\n\nOne \\hfill two \\hfill three\n\n\\noindent Leftedge\\hfill Rightedge')); settle(page, 300)
    for w in ('Right', '12', 'three', 'Rightedge'):
        x = page_x(page, w)
        check('R1: "%s" ends at the right margin, as TeX sets it' % w, x and abs(x['r'] - x['w']) < 0.6, x)
    a, b, c = page_x(page, 'One'), page_x(page, 'two'), page_x(page, 'three')
    mid = (a['r'] + c['l']) / 2
    check('R1: two fills on one line share what it leaves: "two" in the middle', abs((b['l'] + b['r']) / 2 - mid) < 1.5, (a, b, c))

def r1_tabs(page):
    """Tabs…: stops at positions make the paragraph a tabbing (its first line the stops), a round
    trip; Tab goes to the next stop (\\>), Enter starts the next line; the page sets each field at
    its stop as TeX does; Clear all takes them away to the byte"""
    d = D('First words.\n\nName and value.\n\nLast.')
    want = D('First words.\n\n\\begin{tabbing}\n\\hspace{2cm}\\=\\hspace{3cm}\\=\\kill\nName and value.\n\\end{tabbing}\n\nLast.')
    def stops(pg):
        pg.evaluate('rikuy.runCommand("tab-leader")'); settle(pg, 250)
        dlg = pg.get_by_role('dialog', name='Tabs')
        for v in ('2', '5'):
            dlg.get_by_label('Tab stop position (cm)').fill(v); dlg.get_by_role('button', name='Set', exact=True).click(); settle(pg, 80)
        dlg.get_by_role('button', name='OK', exact=True).click(); settle(pg, 300)
    def clear(pg):
        pg.evaluate('rikuy.runCommand("tab-leader")'); settle(pg, 250)
        dlg = pg.get_by_role('dialog', name='Tabs')
        dlg.get_by_role('button', name='Clear all', exact=True).click(); dlg.get_by_role('button', name='OK', exact=True).click(); settle(pg, 300)
    roundtrip(page, d, ('Name', 2), stops, want, label='R1 Tabs › stops at 2 cm and 5 cm', off_command=clear)
    load_doc(page, want); click_text(page, 'Name', 4)
    page.keyboard.press('Tab'); settle(page, 250)
    check('R1: Tab in a tabbing goes to the next stop (\\>)', 'Name\\> and value.' in src(page), src(page)[-120:])
    x = page_x(page, 'and')
    check('R1: and the page sets what follows at the stop, 2 cm in', x and abs(x['l'] - 2 * CM) < 0.6, x)
    click_text(page, 'value', 5); page.keyboard.press('Enter'); page.keyboard.type('Next'); settle(page, 300)
    check('R1: Enter starts the next line of the tabbing (\\\\)', 'and value\\\\\nNext' in src(page), src(page)[-140:])
    page.evaluate('rikuy.runCommand("tab-leader")'); settle(page, 250)
    shown = page.get_by_role('dialog', name='Tabs').get_by_role('listitem').all_inner_texts()
    page.keyboard.press('Escape')
    check('R1: the Tabs dialog reads the stops back', [t.split('\n')[0].strip() for t in shown] == ['2 cm', '5 cm'], shown)
    # hand written: stops set by the words of a \kill line; the page puts the fields there
    load_doc(page, D('\\begin{tabbing}\nNameXX \\= ValueYY \\= x\\kill\nA \\> B \\>C\n\\end{tabbing}')); settle(page, 300)
    b, n = page_x(page, 'B'), None
    check('R1: a tabbing written by hand: B at the stop the words of its \\kill line set (43.6 pt, TeX\'s)', b and abs(b['l'] - 43.61) < 0.8, b)
    click_text(page, 'B', 0); page.evaluate('rikuy.runCommand("tab-leader")'); settle(page, 250)
    dis = page.get_by_role('dialog', name='Tabs').get_by_role('button', name='Set', exact=True).is_disabled()
    page.keyboard.press('Escape')
    check('R1: its stops are its words\': the dialog says so and sets none', dis)

def r1_widows(page):
    """A paragraph's first line alone at a page's foot or its last at the next page's top, as TeX
    weighs \\clubpenalty and \\widowpenalty: 150 (LaTeX's) keeps them off a ragged page, 0 lets
    them be"""
    W = 'word ' * 60
    body = '\n\n'.join('P%d %s' % (k, W[: (k * 37 % 200) + 120]) for k in range(30))
    def last_on_first(text):
        load_doc(page, text); settle(page, 400)
        return page.evaluate('''() => { const p = document.querySelector('#pages > .page .flow'); const its = [...p.querySelectorAll('.it.p')]; const l = its[its.length - 1]; return [l.textContent.slice(0, 4), l.classList.contains('split-a'), (l.getBoundingClientRect().height / (window.rikuy.layout.g.bs * window.rikuy.px)).toFixed(1)]; }''')
    a = last_on_first(D(body))
    b = last_on_first(D(body, '\\widowpenalty=0\n\\clubpenalty=0\n'))
    check('R1: LaTeX\'s penalties: no paragraph\'s first line alone at the first page\'s foot', not (a[1] and a[2] == '1.0'), a)
    check('R1: \\clubpenalty=0: P13\'s first line ends the first page, as TeX\'s PDF has it', b[0] == 'P13 ' and b[1] and b[2] == '1.0', b)
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')): return
    c = compile_doc(page, D(body, '\\widowpenalty=0\n\\clubpenalty=0\n'))
    last = c['words'][0][-2][4] if c['words'] else None
    first2 = ' '.join(w[4] for w in c['words'][1][:1]) if len(c['words']) > 1 else None
    check('R1: and TeX\'s PDF ends the first page with that line too (the page and TeX agree)', c['ok'] and any(w[4] == 'P13' for w in c['words'][0][-40:]), (last, first2))

def r1_para_pdf(page):
    """TeX is the judge: a tabbing with Rikuy's stops, fills and Show marks' tildes compile with
    pdfLaTeX, XeLaTeX and LuaLaTeX, and TeX sets the tabbing's fields and the filled words where
    the page draws them"""
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
        print('SKIP R1\'s PDFs of paragraphs: no TeX tree in %s' % DIST)
        return
    BP = 72 / 72.27
    text = D(EDGES + 'Left \\hfill Farright\n\n\\begin{tabbing}\n\\hspace{2cm}\\=\\hspace{3cm}\\=\\kill\nAa\\>Bb\\>Cc\\\\\nDd\\>Ee\n\\end{tabbing}\n\n\\begin{tabbing}\nNameXX \\= ValueYY \\= x\\kill\nGg \\> Hh \\>Ii\n\\end{tabbing}\n\nFig.~5 and a label\\label{x}.')
    got = {}
    for eng in ('pdflatex', 'xelatex', 'lualatex'):
        page.set_default_timeout(600000)
        r = page.evaluate("""async ([t, eng]) => { await window.rikuy.api.setSource('% !TeX program = ' + eng + '\\n' + t); const r = await window.rikuy.api.compile();
          return { ok: r.ok, errors: r.problems.filter((p) => p.severity === 'error').map((p) => p.message).slice(0, 3) }; }""", [text, eng])
        page.set_default_timeout(30000)
        got[eng] = r
    check('R1: tabbing, fills and ~ compile with pdfLaTeX, XeLaTeX and LuaLaTeX', all(got[e]['ok'] and not got[e]['errors'] for e in got), got)
    c = compile_doc(page, text)
    if not c['ok'] or not c['words']: check('R1: the PDF', False, c['log'][-300:]); return
    W = c['words'][0]
    left = next(w for w in W if w[4] == 'Leftedge')[0]
    for word in ('Bb', 'Cc', 'Ee', 'Hh', 'Ii', 'Farright'):
        t = next((w for w in W if w[4] == word), None)
        p = page_x(page, word)
        check('R1: TeX sets "%s" where the page draws it (within 1.5 bp)' % word, t and p and abs(t[0] - (left + p['l'] * BP)) < 1.5, (t, p and left + p['l'] * BP))

def r1_phone(p):
    """On a phone (390 and 360 px, touch): Show marks' dots by a tap; the Tabs dialog, the watermark
    dialog's picture and the borders' Art fitting the screen; Orientation's landscape pages and
    Next tab stop by taps (a long press's menu), 44 px targets"""
    for (w, h) in ((390, 844), (360, 740)):
        br, page, errors = open_phone(p, w, h)
        load_doc(page, D('One two three four.\n\n\\begin{tabbing}\n\\hspace{2cm}\\=\\kill\nName and value.\n\\end{tabbing}\n\nLast words.')); settle(page, 400)
        tap_word(page, 'One')
        page.select_option('#rb-tabsel', 'home'); settle(page, 200)
        page.evaluate('rikuy.runCommand("show-marks")'); settle(page, 400)
        n = page.evaluate('document.querySelectorAll("#pages .pmk .pm-sp").length')
        check('R1 phone %d: Show marks draws the dots' % w, n >= 3, n)
        page.evaluate('rikuy.runCommand("show-marks")'); settle(page, 200)
        tap_word(page, 'Name')
        page.evaluate('rikuy.runCommand("tab-leader")'); settle(page, 300)
        r = page.evaluate('(() => { const d = document.querySelector("[role=dialog]"); const b = d.getBoundingClientRect(); const small = [...d.querySelectorAll("button, input, select")].filter((x) => x.offsetParent).map((x) => x.matches("[type=radio], [type=checkbox]") ? x.closest("label") : x).filter((x) => x.getBoundingClientRect().height < 43.5).map((x) => x.textContent || x.id); return [b.left, b.right, innerWidth, small]; })()')
        check('R1 phone %d: the Tabs dialog fits the screen, its targets 44 px' % w, r[0] >= 0 and r[1] <= r[2] + 0.5 and not r[3], r)
        page.keyboard.press('Escape'); settle(page, 150)
        # Next tab stop by a tap on Layout's button (no Tab key on the screen's keyboard)
        tap_word(page, 'Name', 4)
        page.select_option('#rb-tabsel', 'layout'); settle(page, 250)
        tap_word(page, 'Name', 4)
        btn = page.locator('#rc-tab-next')
        vis = btn.is_visible()
        if not vis:
            page.locator('#rg-layout-paragraph').tap(); settle(page, 250)
            btn = page.get_by_role('menu').get_by_role('menuitem', name='Next tab stop')
        bb = btn.bounding_box()
        btn.tap(); settle(page, 300)
        check('R1 phone %d: Next tab stop by a tap writes \\> at the caret, a 44 px target' % w, 'Name\\>' in src(page) and bb and bb['height'] >= 43.5, (src(page)[-100:], bb))
        # Orientation's landscape pages for the caret's paragraph, by taps
        tap_word(page, 'Last', 2)
        page.evaluate('rikuy.runCommand("orientation")'); settle(page, 300)
        it = page.get_by_role('menu').get_by_role('menuitemcheckbox', name='Landscape pages for the selection', exact=True)
        ib = it.bounding_box()
        it.tap(); settle(page, 300)
        check('R1 phone %d: Orientation › Landscape pages for the selection by taps, inside the screen' % w, '\\begin{landscape}\nLast words.\n\\end{landscape}' in src(page) and ib and ib['x'] >= 0 and ib['x'] + ib['width'] <= w + 0.5, (src(page)[-140:], ib))
        for cmd_id, name in (('page-borders', 'Page borders'), ('watermark', None)):
            tap_word(page, 'One', 1)
            if name: page.evaluate('(c) => rikuy.runCommand(c)', cmd_id)
            else: page.evaluate('rikuy.runCommand("watermark", undefined)'); settle(page, 200); page.get_by_role('menu').get_by_role('menuitem', name='Custom watermark…').tap()
            settle(page, 300)
            if not name: page.get_by_role('dialog', name='Watermark').get_by_label('Watermark', exact=True).select_option('pic'); settle(page, 150)
            r = page.evaluate('(() => { const d = document.querySelector(".pop[role=dialog]"); const b = d.getBoundingClientRect(); const small = [...d.querySelectorAll("button, input, select")].filter((x) => x.offsetParent && x.getBoundingClientRect().height < 43.5).map((x) => x.textContent || x.id); return [b.left, b.right, b.bottom, innerWidth, innerHeight, small]; })()')
            check('R1 phone %d: the %s dialog fits the screen (scrolling inside), its controls 44 px' % (w, name or 'Watermark (a picture)'), r[0] >= 0 and r[1] <= r[3] + 0.5 and r[2] <= r[4] + 0.5 and not r[5], r)
            page.keyboard.press('Escape'); settle(page, 150)
        check('R1 phone %d: no sideways scroll' % w, sideways(page) <= 0, sideways(page))
        check('R1 phone %d: no page errors' % w, not errors, errors[:3])
        br.close()

def r1_shots(p):
    """Screenshots of R1's work at 1920, 1366 and 390 px, light and dark: /tmp/R1-shots"""
    out = '/tmp/R1-shots'
    os.makedirs(out, exist_ok=True)
    doc = D('\\markboth{Left mark}{Running head}\nOne two three~four and a label\\label{x} here.\n\n\\noindent Leftedge\\hfill Rightedge\n\n\\begin{tabbing}\n\\hspace{2cm}\\=\\hspace{3cm}\\=\\kill\nName\\>Value\\>Note\\\\\nAlpha\\>Beta\\>Gamma\n\\end{tabbing}\n\n\\begin{landscape}\nA part on a landscape page. ' + ' '.join(['Wide words run on.'] * 20) + '\n\\end{landscape}\n\nBack upright.',
            '\\pagestyle{myheadings}\n\\usepackage{pdflscape}\n\\usepackage{tikz}\n\\usetikzlibrary{decorations.markings}\n\\AddToHook{shipout/background}{\\begin{tikzpicture}[remember picture,overlay]\\path[postaction={decorate},decoration={markings,mark=between positions 0 and 0.9938 step 0.0125 with {\\fill[red] (90:2pt)--(234:2pt)--(18:2pt)--(162:2pt)--(306:2pt)--cycle;}}] ([shift={(1cm,-1cm)}]current page.north west) rectangle ([shift={(-1cm,1cm)}]current page.south east);\\end{tikzpicture}}\n')
    for dark in (False, True):
        for w in (1920, 1366, 390):
            b, page, errors = open_page(p, width=w, height=900, dark=dark, touch=w < 500)
            tag = ('dark' if dark else 'light') + '-' + str(w)
            load_doc(page, doc); settle(page, 400)
            click_text(page, 'One', 2)
            cmd(page, 'show-marks'); settle(page, 400)
            page.screenshot(path=os.path.join(out, tag + '-marks.png'))
            cmd(page, 'show-marks')
            page.evaluate('document.querySelectorAll("#pages > .page")[1].scrollIntoView()'); settle(page, 300)
            page.screenshot(path=os.path.join(out, tag + '-landscape.png'))
            click_text(page, 'Name', 2)
            cmd(page, 'tab-leader'); settle(page, 300)
            page.screenshot(path=os.path.join(out, tag + '-tabs.png'))
            page.keyboard.press('Escape'); click_text(page, 'One', 2)
            cmd(page, 'page-borders'); settle(page, 300)
            page.screenshot(path=os.path.join(out, tag + '-borders.png'))
            page.keyboard.press('Escape')
            page.evaluate('rikuy.runCommand("orientation")'); settle(page, 300)
            page.screenshot(path=os.path.join(out, tag + '-orientation.png'))
            page.keyboard.press('Escape')
            check('R1: no page errors in the screenshots at %s' % tag, not errors, errors[:3])
            b.close()


# Every baseline of a paragraph the same distance apart, as TeX sets them: words in bold, italic,
# typewriter and sans serif, the TeX and LaTeX logos and a formula of letters made their lines taller (the faces'
# heights above and below the baseline differed, and the logo's letters were raised and lowered in
# the line), 2 to 4 px each in the opening document.
LEADING = D(' '.join(['Plain words run on here with %s inside them and then go on for a while longer so that the line breaks.' % x for x in (
    '\\textbf{bold words}', '\\texttt{typed code}', '\\textit{italic words}', '\\textsf{sans words}', '\\TeX{} and \\LaTeX{}', '\\textbf{\\texttt{bold code}}',
    '\\texttt{Ctrl+B}', '\\emph{a stress}', '\\textsc{Small Caps}', '\\LaTeXe{} and Xe\\LaTeX{}', '$\\alpha + \\beta = \\gamma$', '$f(x) = x^2 + y_i$', '$\\hat{X}$ and $\\tilde{A}$', '$e^{x^{2}}$')] * 2))


def leading(page):
    load_doc(page, LEADING); settle(page, 300)
    r = page.evaluate("""() => { const p = [...document.querySelectorAll('#pages .it')].find((x) => x.textContent.includes('Plain words')), lh = parseFloat(getComputedStyle(p).lineHeight);
      // (each line's baseline: the bottom of the paragraph's own roman text in it, the same face throughout)
      const at = new Set(), face = getComputedStyle(p).fontFamily;
      for (const s of p.querySelectorAll('span.t')) { const c = getComputedStyle(s); if (s.closest('.atom') || c.fontFamily !== face || c.fontWeight !== '400' || c.fontStyle !== 'normal' || c.fontVariantCaps !== 'normal') continue; for (const b of s.getClientRects()) if (b.width > 2) at.add(Math.round(b.bottom * 10) / 10); }
      const k = [...at].sort((a, b) => a - b); return { lh, lines: k.length, d: k.slice(1).map((v, i) => Math.round((v - k[i]) * 100) / 100) }; }""")
    check('every line of a paragraph with bold, italic, typewriter, sans, small caps, the logos and inline formulas the same height (%.2f px; %d lines)' % (r['lh'], r['lines']),
          r['lines'] >= 8 and all(abs(x - r['lh']) <= 0.35 for x in r['d']), r)


def r6_empty_para(page):
    """(round 6, a new paper) The empty paragraph Enter shows is a paragraph for every paragraph
    setting, as Word's empty paragraph is: Center pressed there (or Ctrl+R, the line spacing, an
    indent, Keep with next) sets the words typed next. Every one was greyed out there ("Type the
    paragraph first"), right where a person centres a line before typing it."""
    D = '\\documentclass{article}\n\\begin{document}\n\nWe use three sources:\n\n\\end{document}\n'
    def blank():
        load_doc(page, D); click_text(page, 'sources:', 8); page.keyboard.press('Enter'); settle(page, 150)
    blank()
    off = page.evaluate("['rc-align-left', 'rc-align-center', 'rc-align-right', 'rc-justify', 'rb-indent'].filter((id) => { const b = document.getElementById(id); return !b || b.disabled; })")
    check('r6_empty_para: the alignment and indent buttons are pressable on the empty paragraph Enter showed', not off, off)
    h0 = page.evaluate('window.rikuy.hist.length')
    page.click('#rc-align-center'); settle(page, 200)
    check('r6_empty_para: Center pressed there: no step yet, the button pressed, the caret drawn centred',
          src(page) == D and page.evaluate('window.rikuy.hist.length') == h0 and pressed(page, 'align-center') and page.evaluate("window.rikuy.ghost && window.rikuy.ghost.el.style.textAlign") == 'center', (src(page)[40:], pressed(page, 'align-center')))
    page.keyboard.type('Total sales'); settle(page, 200)
    check('r6_empty_para: the words typed next are a centred paragraph', src(page) == D.replace('sources:\n', 'sources:\n\n\\begin{center}\nTotal sales\n\\end{center}\n'), src(page)[40:])
    blank(); page.keyboard.press('Control+r'); settle(page, 150); page.keyboard.type('Right'); settle(page, 200)
    check('r6_empty_para: Ctrl+R there, then words: a paragraph set right', '\\begin{flushright}\nRight\n\\end{flushright}' in src(page), src(page)[40:])
    blank(); cmd(page, 'line-spacing', {'lines': 2}); page.keyboard.type('Wide'); settle(page, 200)
    check('r6_empty_para: double line spacing there, then words: the paragraph in doublespace, setspace loaded', '\\begin{doublespace}\nWide\n\\end{doublespace}' in src(page) and '\\usepackage{setspace}' in src(page), src(page))
    blank(); page.click('#rb-indent'); settle(page, 150); page.keyboard.type('In'); settle(page, 200)
    check('r6_empty_para: Increase Indent there, then words: the paragraph indented (changepage)', '\\begin{adjustwidth}{1.27cm}{}\nIn\n\\end{adjustwidth}' in src(page) and '\\usepackage{changepage}' in src(page), src(page))


def run():
    names = sys.argv[1:]
    with sync_playwright() as p:
        browser, page, errors = open_page(p)
        for f in (alignment, spacing, indents, flags, boxes, marks, dialog, layout_and_design, agents, compile_pdf, reviewed, r1_marks, r1_fills, r1_tabs, r1_widows, r1_para_pdf, leading, r5_indent, r5_indent2, r5_blindtext, r5_userenv, r5_userenv2, r5_userenv3, r5_userenv_para, r5_userenv4, r5_userenv5, r6_empty_para):
            if names and f.__name__ not in names: continue
            try: f(page)
            except Exception as e: check(f.__name__ + ' runs to its end', False, str(e)[:400])
        check('no page errors', not [e for e in errors if 'tree.wasm' not in e and 'TeX' not in e], errors[:4])
        browser.close()
        if not names or 'hinting' in names:
            try: hinting(p)
            except Exception as e: check('hinting runs to its end', False, str(e)[:400])
        if not names or 'phone' in names:
            try: phone(p)
            except Exception as e: check('phone runs to its end', False, str(e)[:400])
        if not names or 'r1_phone' in names:
            try: r1_phone(p)
            except Exception as e: check('r1_phone runs to its end', False, str(e)[:400])
        if not names or 'r1_shots' in names:
            try: r1_shots(p)
            except Exception as e: check('r1_shots run to their end', False, str(e)[:400])
        if not names or 'screenshots' in names:
            try: screenshots(p)
            except Exception as e: check('screenshots run to their end', False, str(e)[:400])
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    run()
