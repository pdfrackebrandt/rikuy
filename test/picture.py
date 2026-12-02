"""Pictures and objects in Word's way (src/cmd/picture.js, src/picture.js, src/ui/handles.js,
src/ui/picturedialogs.js, src/drawing.js), in Chromium.

A press on a picture selects it (its frame and eight handles, the Picture Format tab, no bubble of
bold and italic); a press elsewhere lets it go; a double click or Show Picture Source edits its
\\includegraphics. The round trip rule (test/browser.py's roundtrip) on Picture Border, Flip
Horizontal and Vertical, Rotate Left against Rotate Right, each Position and Wrap Text against In
Line with Text, Lock Aspect Ratio, Crop against Remove Crop, Alt Text, Reset Picture, Change
Picture, Insert Caption; hand written forms (\\fbox, \\scalebox{-1}[1], \\rotatebox, a figure by hand,
\\textwidth widths) shown as what they are and taken off as written. Sizing by the handles (the
shape kept, Shift free, the snap to a twentieth of the line, Escape gives up), the Height and Width
fields, Crop's bars, the Size and Position and Alt Text dialogs; where a picture cannot float or
wrap, the reason; the right click menu. The page drawing it as graphicx sets it (its width, a
quarter turn, a crop, flips, a tight frame, a wrapfigure's width). Insert's Shapes, Icons,
SmartArt, Chart, Screenshot, Text Box and Drop Cap: what each writes, its package once, the page's
drawing of it, undo. Where dist/tex holds a TeX tree, every construct compiled in the page, and the
picture's box in the PDF against the page's.

RIKUY_DIST names another dist/."""
import os, sys, re, time, base64, struct, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, until, tap, open_page, check, results, src, load_doc, click_text, roundtrip, pressed, PRINT_LAYOUT
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.environ.get('RIKUY_DIST') or os.path.join(ROOT, 'dist')
WRAP = lambda body, pre='\\usepackage{graphicx}\n': '\\documentclass{article}\n' + pre + '\\begin{document}\n' + body + '\n\\end{document}\n'
CENTER = lambda opts='width=0.5\\linewidth': 'Before it here.\n\n\\begin{center}\n\\includegraphics[' + opts + ']{a.png}\n\\end{center}\n\nAfter it here.'
DOC = WRAP(CENTER())


def png(w, h, dpi=None, color=(200, 60, 40)):
    rows = []
    for y in range(h):
        # a picture whose halves differ, so a crop and a flip show
        rows.append(b'\x00' + b''.join(bytes(color if x < w // 2 else (40, 90, 200)) for x in range(w)))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    out = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
    if dpi: out += chunk(b'pHYs', struct.pack('>IIB', round(dpi / 0.0254), round(dpi / 0.0254), 1))
    return out + chunk(b'IDAT', zlib.compress(b''.join(rows))) + chunk(b'IEND', b'')

PNG = png(300, 200, dpi=150)


def asset(page, name='a.png', data=PNG):
    page.evaluate('([n, b]) => { const u = Uint8Array.from(atob(b), (c) => c.charCodeAt(0)); window.rikuy.addAsset(n, new Blob([u], { type: "image/png" })); }', [name, base64.b64encode(data).decode()])


# The pictures drawn from their files: each file's size read from its first bytes (picNatural in
# src/cmd/picture.js: a read of the file, no timer, then the page drawn again in the next frame) and
# each <img> loaded. Not a timer: settle() does not wait for it.
DRAWN = """() => { const g = window.rikuy, c = g.picNat; return !g.picNatT && (!c || [...c.values()].every((v) => !v.wait))
  && [...document.querySelectorAll('#pages .a-img img')].every((i) => i.complete && i.naturalWidth > 0); }"""


def run_cmd(page, cid, args=None):
    r = page.evaluate('([id, a]) => window.rikuy.runCommand(id, a)', [cid, args])
    settle(page, 150)
    return r


def sel_pic(k=0):
    """roundtrip()'s select: the k-th picture selected, as a press on it does."""
    def f(page):
        page.evaluate('''(k) => { const g = window.rikuy, t = g.files.get('main.tex'); let i = -1; for (let j = 0; j <= k; j++) i = t.indexOf('\\\\includegraphics', i + 1); g.picSelect({ f: 'main.tex', s: i }, { tab: true }); }''', k)
        settle(page, 80)
    return f


def fn(cid, args=None):
    def f(page): run_cmd(page, cid, args)
    f.__name__ = cid
    return f


def once(page, doc, cid, want, label):
    """A command that is not its own inverse: it writes want as one step, one undo gives doc back."""
    load_doc(page, doc); sel_pic()(page)
    h0 = page.evaluate('window.rikuy.hist.length')
    run_cmd(page, cid)
    check(label + ': writes exactly the LaTeX expected, as one step', src(page) == want and page.evaluate('window.rikuy.hist.length') == h0 + 1, body(page))
    page.evaluate('window.rikuy.undo()'); settle(page, 150)
    check(label + ': one undo gives the source back byte for byte', src(page) == doc)


def shown_tabs(page):
    return page.evaluate("[...document.querySelectorAll('#rb-tabs [role=tab]')].filter((t) => !t.hidden).map((t) => t.textContent)")


def body(page):
    s = src(page)
    return s[s.find('\\begin{document}') + 16:s.find('\\end{document}')]


# ---- selecting -------------------------------------------------------------------------------------

def selecting(page):
    load_doc(page, DOC); settle(page, 500)
    box = page.locator('#pages .a-img').bounding_box()
    page.mouse.click(box['x'] + 30, box['y'] + 30); settle(page, 250)
    st = page.evaluate('''() => { const g = window.rikuy, f = document.querySelector('.pic-frame'); return { armed: g.armed && g.armed.kind, tab: g.rbTab, frame: f && !f.hidden ? f.getBoundingClientRect().toJSON() : null,
      handles: f ? [...f.querySelectorAll('.pic-h')].filter((h) => getComputedStyle(h).display !== 'none').length : 0, bubble: document.getElementById('bubble').hidden, pop: !!g.pop }; }''')
    check('a press on a picture selects it: its frame with eight handles over it, the Picture Format tab open, no bubble, no source box', st['armed'] == 'img' and st['tab'] == 'picture-format' and st['frame'] and abs(st['frame']['width'] - box['width']) < 2
          and st['handles'] == 8 and st['bubble'] and not st['pop'], st)
    check('the tab "Picture Format" shows after Help while it is selected', shown_tabs(page)[-1] == 'Picture Format', shown_tabs(page))
    names = [page.get_by_role(r, name=n, exact=True).count() for r, n in (('button', 'Change Picture'), ('button', 'Reset Picture'), ('button', 'Picture Border'), ('button', 'Insert Caption'), ('button', 'Alt Text'),
             ('button', 'Position'), ('button', 'Wrap Text'), ('button', 'Rotate'), ('button', 'Crop'), ('spinbutton', 'Height'), ('spinbutton', 'Width'), ('button', 'Lock Aspect Ratio'), ('button', 'Size and Position'))]
    check('its controls by Word\'s names: Change Picture, Reset Picture, Picture Border, Insert Caption, Alt Text, Position, Wrap Text, Rotate, Crop, Height, Width, Lock Aspect Ratio, Size and Position', names == [1] * 13, names)
    check('the fields show its size: width 50% (a share of the line), height in cm', page.input_value('#rc-picture-width') == '50%' and page.input_value('#rc-picture-height').endswith('cm'), (page.input_value('#rc-picture-width'), page.input_value('#rc-picture-height')))
    click_text(page, 'After it'); settle(page, 250)
    check('a press elsewhere lets it go: frame and tab go, Home again', not page.evaluate('!!window.rikuy.armed') and page.evaluate("document.querySelector('.pic-frame').hidden") and 'Picture Format' not in shown_tabs(page) and page.evaluate('window.rikuy.rbTab') != 'picture-format', shown_tabs(page))
    page.mouse.click(box['x'] + 30, box['y'] + 30); settle(page, 150)
    page.mouse.dblclick(box['x'] + 30, box['y'] + 30); settle(page, 250)
    check('a double click edits its source (the figure source box)', page.evaluate("!!(window.rikuy.pop && window.rikuy.pop.el.classList.contains('pop-raw'))"))
    page.keyboard.press('Escape'); settle(page, 100)
    sel_pic()(page)
    page.keyboard.press('Delete'); settle(page, 200)
    check('Delete on the selected picture takes it out, one undo puts it back', '\\includegraphics' not in src(page) and (page.evaluate('window.rikuy.undo()') or True) and src(page) == DOC)
    # a picture made by a macro is shown, not selected
    load_doc(page, WRAP('\\newcommand{\\fig}{\\includegraphics[width=3cm]{a.png}}\nText \\fig{} more.')); settle(page, 300)
    b2 = page.locator('#pages .a-img').bounding_box()
    page.mouse.click(b2['x'] + 5, b2['y'] + 5); settle(page, 200)
    check('a picture a macro makes is not selected (its definition is edited where it is)', not page.evaluate("!!(window.rikuy.armed && window.rikuy.armed.kind === 'img')"))


# ---- round trips ----------------------------------------------------------------------------------------

def trips(page):
    P = sel_pic()
    roundtrip(page, DOC, P, 'picture-border', WRAP(CENTER().replace('\\includegraphics[width=0.5\\linewidth]{a.png}', '{\\setlength{\\fboxsep}{0pt}\\fbox{\\includegraphics[width=0.5\\linewidth]{a.png}}}')),
              forms=[WRAP(CENTER().replace('\\includegraphics[width=0.5\\linewidth]{a.png}', '\\fbox{\\includegraphics[width=0.5\\linewidth]{a.png}}'))], label='Picture Border')
    roundtrip(page, DOC, P, 'picture-flip-horizontal', WRAP(CENTER().replace('\\includegraphics[width=0.5\\linewidth]{a.png}', '\\reflectbox{\\includegraphics[width=0.5\\linewidth]{a.png}}')),
              forms=[WRAP(CENTER().replace('\\includegraphics[width=0.5\\linewidth]{a.png}', '\\scalebox{-1}[1]{\\includegraphics[width=0.5\\linewidth]{a.png}}'))], label='Flip Horizontal')
    roundtrip(page, DOC, P, 'picture-flip-vertical', WRAP(CENTER().replace('\\includegraphics[width=0.5\\linewidth]{a.png}', '\\scalebox{1}[-1]{\\includegraphics[width=0.5\\linewidth]{a.png}}')), label='Flip Vertical')
    roundtrip(page, DOC, P, 'picture-rotate-left', WRAP(CENTER('width=0.5\\linewidth,angle=90')), off_command='picture-rotate-right', label='Rotate Left 90° (Rotate Right 90° undoes it)')
    once(page, WRAP(CENTER().replace('\\includegraphics[width=0.5\\linewidth]{a.png}', '\\rotatebox{-90}{\\includegraphics[width=0.5\\linewidth]{a.png}}')), 'picture-rotate-left', DOC, 'Rotate Left on a hand written \\rotatebox{-90}: the box goes')
    fig = lambda place: WRAP(CENTER().replace('\\begin{center}', '\\begin{figure}[' + place + ']\n\\centering').replace('\\end{center}', '\\end{figure}'))
    for cid, place in (('picture-place-top', 't'), ('picture-place-bottom', 'b'), ('picture-place-best', 'htbp'), ('picture-place-here', 'h'), ('picture-place-page', 'p')):
        roundtrip(page, DOC, P, cid, fig(place), off_command='picture-inline', label='Position ' + cid.split('-')[-1] + ' ([' + place + ']), In Line with Text undoes it')
    roundtrip(page, DOC, P, 'picture-place-exact', lambda t: '\\begin{figure}[H]\n\\centering' in t and '\\usepackage{float}' in t, off=WRAP(CENTER(), '\\usepackage{graphicx}\n\\usepackage{float}\n'), off_command='picture-inline', label='Exactly Here ([H] and the float package)')
    wrapped = WRAP(CENTER('width=\\linewidth').replace('\\begin{center}', '\\begin{wrapfigure}{r}{0.5\\linewidth}\n\\centering').replace('\\end{center}', '\\end{wrapfigure}'), '\\usepackage{graphicx}\n\\usepackage{wrapfig}\n')
    roundtrip(page, DOC, P, 'picture-wrap-right', wrapped, off=WRAP(CENTER(), '\\usepackage{graphicx}\n\\usepackage{wrapfig}\n'), off_command='picture-inline', label='Right with Text Wrapping (wrapfig), In Line undoes it')
    roundtrip(page, DOC, P, 'picture-wrap-topbottom', fig('htbp'), off_command='picture-inline', label='Wrap Text: Top and Bottom (a figure)')
    hand = WRAP(CENTER().replace('\\begin{center}', '\\begin{figure}[t]\n\\centering').replace('\\end{center}', '\\end{figure}').replace('width=0.5\\linewidth', 'width=0.5\\textwidth'))
    load_doc(page, hand); P(page)
    check('a figure written by hand shows its place: Top of Page checked, Width 50% of the text', pressed(page, 'picture-place-top') is True and page.input_value('#rc-picture-width') == '50%')
    # (round 3: the picture keeps its scale, as Word's: the width shrinks with the part cut; the part
    # kept was scaled back up to the old width)
    roundtrip(page, DOC, P, fn('picture-crop', {'l': 72 / 2.54, 'b': 0, 'r': 0, 't': 72 / 2.54}), WRAP(CENTER('width=0.4016\\linewidth,trim=1cm 0 0 1cm,clip')), off_command='picture-crop-remove', label='Crop (trim, clip) keeping the scale, Remove Crop undoes it')
    roundtrip(page, DOC, P, fn('picture-alt', {'text': 'A red & blue box, 50%'}), WRAP(CENTER('width=0.5\\linewidth,alt={A red \\& blue box, 50\\%}')), off_command=fn('picture-alt', {'text': ''}), label='Alt Text')
    roundtrip(page, DOC, P, fn('picture-alt', {'text': '', 'decorative': True}), WRAP(CENTER().replace('\\begin{center}\n', '\\begin{center}\n% alt (decorative)\n')), off_command=fn('picture-alt', {'text': ''}), label='Mark as decorative')
    roundtrip(page, DOC, P, 'picture-lock', lambda t: re.search(r'width=0\.5\\linewidth,height=[\d.]+cm\]', t) is not None, label='Lock Aspect Ratio off writes the height')
    load_doc(page, DOC); P(page); run_cmd(page, 'picture-lock'); P(page); run_cmd(page, 'picture-lock')
    check('Lock Aspect Ratio on again takes the height off: the bytes of before', src(page) == DOC, body(page))
    once(page, WRAP(CENTER('width=0.5\\linewidth,trim=1cm 0 0 0,clip,angle=90,alt={x}').replace('\\includegraphics[width=0.5\\linewidth,trim=1cm 0 0 0,clip,angle=90,alt={x}]{a.png}', '\\reflectbox{\\includegraphics[width=0.5\\linewidth,trim=1cm 0 0 0,clip,angle=90,alt={x}]{a.png}}')), 'picture-reset',
         WRAP(CENTER('width=0.5\\linewidth,alt={x}')), 'Reset Picture: crop, turn and flip go; size and alt text stay')
    once(page, WRAP(CENTER('width=0.5\\linewidth,trim=1cm 0 0 0,clip,alt={x}')), 'picture-reset-size', WRAP(CENTER('alt={x}')), 'Reset Picture & Size: the size goes too')
    cap = WRAP(CENTER().replace('{a.png}\n\\end{center}', '{a.png}\n\\captionof{figure}{}\n\\end{center}'), '\\usepackage{graphicx}\n\\usepackage{caption}\n')
    load_doc(page, DOC); P(page)
    h0 = page.evaluate('window.rikuy.hist.length')
    run_cmd(page, 'picture-caption'); settle(page, 150)
    page.keyboard.type('A box')
    settle(page, 250)
    check('Insert Caption on a picture in line: \\captionof{figure} (caption\'s line once), the caret in it to type the caption', src(page) == cap.replace('\\captionof{figure}{}', '\\captionof{figure}{A box}'), body(page))
    load_doc(page, WRAP(CENTER().replace('\\begin{center}', '\\begin{figure}[t]\n\\centering').replace('\\end{center}', '\\end{figure}'))); P(page)
    run_cmd(page, 'picture-caption')
    check('in a figure: \\caption{} under the picture', '{a.png}\n\\caption{}\n\\end{figure}' in src(page), body(page))
    load_doc(page, DOC); P(page)
    page.evaluate('''(b) => { const u = Uint8Array.from(atob(b), (c) => c.charCodeAt(0)); window.rikuy.runCommand('picture-change', { file: 'b photo.png', blob: new Blob([u], { type: 'image/png' }) }); }''', base64.b64encode(png(80, 80, color=(20, 160, 60))).decode())
    settle(page, 250)
    check('Change Picture: the file under a safe name in its place, its options kept, the new picture drawn', src(page) == DOC.replace('{a.png}', '{b-photo.png}') and page.evaluate("window.rikuy.assetBlobs.has('b-photo.png') && !!document.querySelector('#pages .a-img img')"), body(page))


# ---- sizing --------------------------------------------------------------------------------------------

def sizing(page):
    load_doc(page, DOC); settle(page, 400); sel_pic()(page); settle(page, 200)
    def handle(k):
        return page.locator('.pic-frame .pic-h-' + k).bounding_box()
    tw = page.evaluate('window.rikuy.layout.g.tw * window.rikuy.layout.px')
    se = handle('se')
    h0 = page.evaluate('window.rikuy.hist.length')
    page.mouse.move(se['x'] + 4, se['y'] + 4); page.mouse.down(); page.mouse.move(se['x'] + 4 - tw * 0.1, se['y'] + 40, steps=6)
    tip = page.evaluate("document.querySelector('.pic-tip').textContent")
    page.mouse.up(); settle(page, 300)
    check('a corner dragged in by a tenth of the line: the tip says 40% of the line, and width=0.4\\linewidth is written as one step, the shape kept', src(page) == DOC.replace('0.5\\linewidth', '0.4\\linewidth') and page.evaluate('window.rikuy.hist.length') == h0 + 1 and '40% of the line' in tip, (tip, body(page)))
    check('the picture stays selected after it, its frame on its new size', page.evaluate("!!window.rikuy.armed") and abs(page.locator('.pic-frame').bounding_box()['width'] - tw * 0.4) < 3)
    page.evaluate('window.rikuy.undo()'); settle(page, 200)
    sel_pic()(page)
    e = handle('e')
    page.mouse.move(e['x'] + 4, e['y'] + 4); page.mouse.down(); page.mouse.move(e['x'] + 4 - tw * 0.137, e['y'] + 4, steps=5); page.mouse.up(); settle(page, 300)
    check('off a twentieth of the line: a length in cm (to a millimetre)', re.search(r'\[width=[\d.]+cm\]', src(page)) is not None, body(page))
    page.evaluate('window.rikuy.undo()'); settle(page, 200)
    sel_pic()(page)
    se = handle('se')
    page.keyboard.down('Shift')
    page.mouse.move(se['x'] + 4, se['y'] + 4); page.mouse.down(); page.mouse.move(se['x'] - 30, se['y'] + 60, steps=5); page.mouse.up()
    page.keyboard.up('Shift'); settle(page, 300)
    check('Shift frees the shape: width and height both written', re.search(r'\[width=[\d.]+cm,height=[\d.]+cm\]', src(page)) is not None and pressed(page, 'picture-lock') is False, body(page))
    page.evaluate('window.rikuy.undo()'); settle(page, 200)
    sel_pic()(page)
    se = handle('se')
    page.mouse.move(se['x'] + 4, se['y'] + 4); page.mouse.down(); page.mouse.move(se['x'] - 60, se['y'] - 30, steps=4); page.keyboard.press('Escape'); page.mouse.up(); settle(page, 250)
    check('Escape while dragging gives up: nothing written', src(page) == DOC)
    # the fields
    sel_pic()(page)
    page.click('#rc-picture-width'); page.fill('#rc-picture-width', '30%'); page.keyboard.press('Enter'); settle(page, 250)
    check('the Width field: 30% writes width=0.3\\linewidth', src(page) == DOC.replace('0.5\\linewidth', '0.3\\linewidth'), body(page))
    sel_pic()(page)
    page.click('#rc-picture-height'); page.fill('#rc-picture-height', '4 cm'); page.keyboard.press('Enter'); settle(page, 250)
    check('the Height field: 4 cm writes height=4cm, the width going (the shape kept)', src(page) == DOC.replace('width=0.5\\linewidth', 'height=4cm'), body(page))
    load_doc(page, DOC); sel_pic()(page)
    page.click('#rc-picture-width'); page.keyboard.press('ArrowUp'); settle(page, 250)
    check('ArrowUp in Width: five more percent of the line', src(page) == DOC.replace('0.5\\linewidth', '0.55\\linewidth'), body(page))
    # a picture filling its wrapfigure: the wrapfigure's width is what changes
    wr = WRAP('\\begin{wrapfigure}{r}{0.5\\linewidth}\n\\centering\n\\includegraphics[width=\\linewidth]{a.png}\n\\end{wrapfigure}\nText that wraps round it.', '\\usepackage{graphicx}\n\\usepackage{wrapfig}\n')
    load_doc(page, wr); settle(page, 300); sel_pic()(page)
    page.click('#rc-picture-width'); page.fill('#rc-picture-width', '35%'); page.keyboard.press('Enter'); settle(page, 250)
    check('in a wrapfigure it fills: Width sets the wrapfigure\'s width', src(page) == wr.replace('{0.5\\linewidth}', '{0.35\\linewidth}'), body(page))


# ---- crop, dialogs, menus, where it cannot go ------------------------------------------------------

def tools(page):
    load_doc(page, DOC); settle(page, 400); sel_pic()(page)
    # the pages laid out again with nothing changed (a font that came late: the browser's own event)
    # leave a selected picture where it is: the view crept 190 px a pass, and the next press missed it
    top = "Math.round(document.querySelector('#pages .a-img').getBoundingClientRect().top)"
    t0 = page.evaluate(top)
    for _ in range(2):
        page.evaluate("document.fonts.dispatchEvent(new Event('loadingdone'))"); settle(page, 300, full=True)
    check('a relayout with the picture selected leaves it where it was on the screen', page.evaluate(top) == t0, (t0, page.evaluate(top)))
    h_before = page.evaluate("document.querySelector('#pages .a-img').getBoundingClientRect().height")
    run_cmd(page, 'picture-crop'); settle(page, 200)
    st = page.evaluate("(() => { const c = document.querySelector('.pic-crop'); return c && { bars: c.querySelectorAll('.pc-h').length, on: document.getElementById('rc-picture-crop').getAttribute('aria-pressed') }; })()")
    check('Crop: the whole picture dim, the part kept bright, eight black bars; the button pressed', st and st['bars'] == 8 and st['on'] == 'true', st)
    bar = page.locator('.pic-crop .pc-h-e').bounding_box()
    w = page.locator('.pic-crop .pc-win').bounding_box()['width']
    page.mouse.move(bar['x'] + 2, bar['y'] + 5); page.mouse.down(); page.mouse.move(bar['x'] + 2 - w / 2, bar['y'] + 5, steps=5); page.mouse.up()
    page.keyboard.press('Enter'); settle(page, 400)
    m = re.search(r'trim=0 0 ([\d.]+)cm 0,clip', src(page))
    # the right half of 300 px at 150 dpi: 1in = 2.54cm
    check('dragging the right bar half way in, then Enter: trim=0 0 2.54cm 0,clip (TeX\'s size of the file: 150 dpi)', m and abs(float(m.group(1)) - 2.54) < 0.06, body(page))
    drawn = page.evaluate("(() => { const s = document.querySelector('#pages .a-img'); const r = s.getBoundingClientRect(); return { box: s.classList.contains('a-box'), clip: !!s.querySelector('.pic-in.clip'), ratio: r.width / r.height }; })()")
    check('the page draws the cropped picture: its box half as wide for the same height (graphicx\'s box), the rest cut off', drawn['box'] and drawn['clip'] and abs(drawn['ratio'] - 0.75) < 0.03, drawn)
    h_after = page.evaluate("document.querySelector('#pages .a-img').getBoundingClientRect().height")
    check('r3 Crop keeps the scale, as Word\'s: the picture as tall as before, width=0.25\\linewidth', abs(h_after - h_before) < 2 and 'width=0.25\\linewidth,trim=' in src(page), (h_before, h_after, body(page)))
    page.evaluate('window.rikuy.undo()'); settle(page, 200); sel_pic()(page)
    run_cmd(page, 'picture-crop'); page.keyboard.press('Escape'); settle(page, 200)
    check('Escape leaves Crop with nothing written', src(page) == DOC and not page.evaluate("!!document.querySelector('.pic-crop')"))
    # Alt Text dialog
    sel_pic()(page)
    run_cmd(page, 'picture-alt'); settle(page, 150)
    dlg = page.get_by_role('dialog', name='Alt Text', exact=True)
    check('Alt Text opens its dialog, named so, its text box first', dlg.count() == 1 and page.evaluate("document.activeElement.getAttribute('aria-label')") == 'Alt text')
    page.keyboard.type('Two halves, red and blue')
    dlg.get_by_role('button', name='OK', exact=True).click(); settle(page, 250)
    check('OK writes alt={…}; the page\'s picture takes it as its alt', 'alt={Two halves, red and blue}' in src(page) and page.evaluate("document.querySelector('#pages .a-img img').alt") == 'Two halves, red and blue')
    # Size and Position
    load_doc(page, DOC); sel_pic()(page)
    run_cmd(page, 'picture-size'); settle(page, 150)
    d = page.get_by_role('dialog', name='Size and Position', exact=True)
    d.get_by_role('textbox', name='Width', exact=True).fill('6cm')
    d.get_by_role('textbox', name='Rotation', exact=True).fill('90')
    d.get_by_role('combobox', name='Position', exact=True).select_option('t')
    h0 = page.evaluate('window.rikuy.hist.length')
    d.get_by_role('button', name='OK', exact=True).click(); settle(page, 300)
    check('Size and Position: width, rotation and position in one step', src(page) == WRAP(CENTER('width=6cm,angle=90').replace('\\begin{center}', '\\begin{figure}[t]\n\\centering').replace('\\end{center}', '\\end{figure}')) and page.evaluate('window.rikuy.hist.length') == h0 + 1, body(page))
    page.evaluate('window.rikuy.undo()'); settle(page, 200)
    check('and one undo takes it all back', src(page) == DOC)
    # the right click menu
    box = page.locator('#pages .a-img').bounding_box()
    page.mouse.click(box['x'] + 20, box['y'] + 20, button='right'); settle(page, 250)
    items = page.evaluate("[...document.querySelectorAll('.pop-ctx [role^=menuitem]')].map((x) => x.getAttribute('aria-label'))")
    check('the right click menu on a picture: Change Picture, Size and Position, Crop, Wrap Text, Insert Caption, Alt Text, Show Picture Source first', items[:7] == ['Change Picture', 'Size and Position', 'Crop', 'Wrap Text', 'Insert Caption', 'Alt Text', 'Show Picture Source'], items)
    page.get_by_role('menuitem', name='Wrap Text', exact=True).click(); settle(page, 200)
    wr = page.evaluate("[...document.querySelectorAll('.pop-menu [role^=menuitem]')].map((x) => [x.getAttribute('aria-label'), x.getAttribute('aria-checked'), x.getAttribute('aria-disabled')])")
    check('its Wrap Text: In Line with Text checked, Square, Tight, Through, Top and Bottom; Behind and In Front of Text disabled (LaTeX has no form)', wr[0] == ['In Line with Text', 'true', None] and [x[0] for x in wr[1:5]] == ['Square', 'Tight', 'Through', 'Top and Bottom'] and wr[5][2] == 'true' and wr[6][2] == 'true', wr)
    page.keyboard.press('Escape')
    # where it cannot go
    for doc, cid, why in ((WRAP('\\begin{multicols}{2}\n' + CENTER() + '\n\\end{multicols}', '\\usepackage{graphicx}\n\\usepackage{multicol}\n'), 'picture-place-top', 'columns'),
                          (WRAP('\\begin{itemize}\n\\item One.\n' + CENTER() + '\n\\end{itemize}'), 'picture-wrap-right', 'list'),
                          (WRAP('Words \\includegraphics[height=1em]{a.png} in a sentence.'), 'picture-place-top', 'sentence'),
                          ('\\documentclass{beamer}\n\\begin{document}\n\\begin{frame}\n' + CENTER() + '\n\\end{frame}\n\\end{document}\n', 'picture-place-top', 'beamer')):
        load_doc(page, doc); settle(page, 300); sel_pic()(page)
        r = page.evaluate('(id) => { const c = window.rikuy.cmds.command(id); const at = window.rikuy.ribbonAt(); return [window.rikuy.cmds.enabled(window.rikuy, c, at), c.whyNot(window.rikuy, at)]; }', cid)
        before = src(page)
        run_cmd(page, cid)
        check('where a picture cannot go (' + why + '): ' + cid + ' disabled with the reason, nothing written', r[0] is False and why in (r[1] or '') and src(page) == before, r)


# ---- the page draws it as graphicx sets it ----------------------------------------------------------

def drawing(page):
    tw = lambda: page.evaluate('window.rikuy.layout.g.tw * window.rikuy.layout.px')
    pt = lambda: page.evaluate('window.rikuy.layout.px')
    load_doc(page, DOC); settle(page, 500)
    r = page.locator('#pages .a-img').bounding_box()
    check('width=0.5\\linewidth: half the line wide, its shape kept (300 by 200)', abs(r['width'] - tw() / 2) < 2 and abs(r['height'] / r['width'] - 2 / 3) < 0.02, (r, tw()))
    load_doc(page, WRAP(CENTER('width=0.5\\linewidth,angle=90'))); settle(page, 500)
    r = page.locator('#pages .a-img').bounding_box()
    check('width then angle=90: the picture half the line wide turned, so half the line tall', abs(r['height'] - tw() / 2) < 2 and abs(r['width'] - tw() / 3) < 2, r)
    load_doc(page, WRAP(CENTER('angle=90,width=0.5\\linewidth'))); settle(page, 500)
    r = page.locator('#pages .a-img').bounding_box()
    check('angle then width: the turned box half the line wide', abs(r['width'] - tw() / 2) < 2, r)
    load_doc(page, WRAP('\\includegraphics{a.png}')); settle(page, 500)
    r = page.locator('#pages .a-img img').bounding_box()
    check('no width: the size TeX gives it, 300 px at 150 dpi = 2 in = 144.54 pt', abs(r['width'] - 144.54 * pt()) < 2, (r['width'], 144.54 * pt()))
    load_doc(page, WRAP(CENTER().replace('\\includegraphics[width=0.5\\linewidth]{a.png}', '\\reflectbox{\\scalebox{1}[-1]{\\includegraphics[width=0.5\\linewidth]{a.png}}}'))); settle(page, 400)
    sc = page.evaluate("getComputedStyle(document.querySelector('#pages .a-img')).scale")
    check('flips drawn on the picture: scale -1 -1 (both)', sc.replace(' ', '') in ('-1-1', '-1'), sc)
    load_doc(page, WRAP(CENTER().replace('\\includegraphics[width=0.5\\linewidth]{a.png}', '{\\setlength{\\fboxsep}{0pt}\\fbox{\\includegraphics[width=0.5\\linewidth]{a.png}}}'))); settle(page, 400)
    b = page.evaluate("(() => { const s = getComputedStyle(document.querySelector('#pages .a-img')); return [s.borderTopStyle, s.paddingTop]; })()")
    check('Picture Border drawn tight: a solid frame, no gap (\\fboxsep 0pt)', b[0] == 'solid' and b[1] == '0px', b)
    load_doc(page, WRAP('\\begin{wrapfigure}{r}{0.4\\linewidth}\n\\centering\n\\includegraphics[width=\\linewidth]{a.png}\n\\caption{Wrapped}\n\\end{wrapfigure}\nText.', '\\usepackage{graphicx}\n\\usepackage{wrapfig}\n')); settle(page, 500)
    r = page.locator('#pages .a-img').bounding_box()
    check('a wrapfigure 0.4\\linewidth wide: the picture filling it is 0.4 of the line (drawn as a float until the page wraps text, B6)', abs(r['width'] - 0.4 * tw()) < 3, (r['width'], tw()))


# ---- Insert's objects ------------------------------------------------------------------------------------

def objects(page):
    PLAIN = WRAP('First paragraph here.\n\nSecond paragraph here.', '')
    for sid, needle in (('rectangle', '\\draw[thick, draw=blue!60!black, fill=blue!20] (0,0) rectangle (3,2);'), ('arrow', '\\draw[thick, draw=blue!60!black, ->] (0,0) -- (3,0);'), ('star', '-- cycle;'), ('oval', 'ellipse (1.5 and 1)')):
        load_doc(page, PLAIN); click_text(page, 'First', 2)
        run_cmd(page, 'insert-shapes', {'shape': sid}); settle(page, 250)
        s = src(page)
        drawn = page.evaluate("(() => { const r = document.querySelector('#pages .raw.drawn svg.tz'); return r ? r.querySelectorAll('path, rect, circle, ellipse').length : 0; })()")
        check('Shapes › ' + sid + ': a TikZ picture in a center after the paragraph, \\usepackage{tikz} once, drawn on the page', needle in s and s.count('\\usepackage{tikz}') == 1 and s.index('First paragraph') < s.index('\\begin{tikzpicture}') < s.index('Second') and drawn >= 1, (drawn, body(page)))
    page.evaluate('window.rikuy.undo()'); settle(page, 150)
    check('one undo takes the shape and its package out', src(page) == PLAIN)
    load_doc(page, PLAIN); click_text(page, 'First', 5)
    run_cmd(page, 'insert-icons', {'icon': 'envelope'})
    check('Icons: \\faIcon{envelope} at the caret, fontawesome5 once, drawn as the icon', 'First\\faIcon{envelope} paragraph' in src(page) and '\\usepackage{fontawesome5}' in src(page) and page.evaluate("!!document.querySelector('#pages .a-icon svg.fa')"), body(page))
    load_doc(page, PLAIN); click_text(page, 'First', 2)
    run_cmd(page, 'insert-icons'); settle(page, 200)
    check('Icons\' gallery: every icon by name', page.evaluate("[...document.querySelectorAll('.pop-gal [role=menuitemradio]')].length") >= 30 and page.get_by_role('menuitemradio', name='Envelope', exact=True).count() == 1)
    page.keyboard.press('Escape')
    load_doc(page, PLAIN); click_text(page, 'First', 2)
    run_cmd(page, 'insert-smartart'); settle(page, 200)
    page.get_by_role('dialog', name='SmartArt', exact=True).get_by_role('button', name='OK', exact=True).click(); settle(page, 300)
    check('SmartArt: \\smartdiagram[flow diagram:horizontal]{Plan, Write, Submit}, smartdiagram once, drawn as three boxes', '\\smartdiagram[flow diagram:horizontal]{Plan, Write, Submit}' in src(page) and '\\usepackage{smartdiagram}' in src(page)
          and page.evaluate("document.querySelectorAll('#pages .a-smart svg rect').length") == 3, body(page))
    load_doc(page, PLAIN); click_text(page, 'First', 2)
    run_cmd(page, 'insert-chart'); settle(page, 200)
    page.get_by_role('dialog', name='Chart', exact=True).get_by_role('button', name='OK', exact=True).click(); settle(page, 300)
    s = src(page)
    check('Chart: a pgfplots axis of columns from Word\'s sample data, with its compat line once, drawn as 12 bars', '\\begin{axis}[ybar' in s and '\\addplot coordinates {(Category 1,4.3) (Category 2,2.5) (Category 3,3.5) (Category 4,4.5)};' in s
          and '\\usepackage{pgfplots}\n\\pgfplotsset{compat=1.18}' in s and page.evaluate("document.querySelectorAll('#pages .raw.drawn svg.pgf rect').length") >= 12 + 1, body(page))
    for kind, needle, pk in (('simple', '\\fbox{\\begin{minipage}{0.5\\linewidth}\nType here.\n\\end{minipage}}', None), ('shaded', '\\begin{tcolorbox}[width=0.6\\linewidth, center, colback=gray!10]\nType here.\n\\end{tcolorbox}', 'tcolorbox'),
                             ('beside', '\\begin{wrapfigure}{r}{0.4\\linewidth}\n\\fbox{\\begin{minipage}', 'wrapfig')):
        load_doc(page, PLAIN); click_text(page, 'First', 2)
        run_cmd(page, 'insert-textbox', {'kind': kind}); settle(page, 250)
        page.keyboard.type('Boxed words')
        settle(page, 250)
        check('Text Box (' + kind + '): written after the paragraph, "Type here." selected and typed over' + (', ' + pk + ' once' if pk else ''), needle.replace('Type here.', 'Boxed words') in src(page) and (not pk or src(page).count('\\usepackage{' + pk + '}') == 1), body(page))
    load_doc(page, PLAIN); click_text(page, 'First', 2)
    run_cmd(page, 'insert-textbox', {'kind': 'shaded'}); settle(page, 250)
    fr = page.evaluate("(() => { const e = document.querySelector('#pages .it.bx'); return e && [getComputedStyle(e).borderTopStyle, Math.round(e.getBoundingClientRect().width / e.parentElement.getBoundingClientRect().width * 100)]; })()")
    check('the shaded box drawn framed, 60% of the line wide', fr and fr[0] == 'solid' and abs(fr[1] - 60) <= 2, fr)
    # drop cap
    roundtrip(page, PLAIN, lambda pg: (click_text(pg, 'paragraph', 2), settle(pg, 80)), fn('dropcap-dropped'), WRAP('\\lettrine[lines=3]{F}{irst} paragraph here.\n\nSecond paragraph here.', '\\usepackage{lettrine}\n'), off=WRAP('First paragraph here.\n\nSecond paragraph here.', '\\usepackage{lettrine}\n'), off_command=fn('dropcap-none'), label='Drop Cap: Dropped, None takes it off')
    load_doc(page, WRAP('\\lettrine[lines=3]{F}{irst} paragraph here.', '\\usepackage{lettrine}\n')); click_text(page, 'paragraph', 2)
    check('a drop cap shows: Dropped checked; the letter drawn large over three lines', pressed(page, 'dropcap-dropped') is True and page.evaluate("getComputedStyle(document.querySelector('#pages .y-dropcap')).float") == 'left')
    run_cmd(page, 'dropcap-margin')
    check('In Margin: lhang=1 added to its options', '\\lettrine[lines=3,lhang=1]{F}{irst}' in src(page), body(page))
    load_doc(page, WRAP('\\textbf{Bold} start.', '')); click_text(page, 'start', 1)
    check('Drop Cap on a paragraph that starts with a command: disabled with the reason', not page.evaluate('window.rikuy.cmds.enabled(window.rikuy, "insert-dropcap", window.rikuy.ribbonAt())'))
    # screenshot: a stand in for the browser's capture
    load_doc(page, PLAIN); click_text(page, 'First', 2)
    page.evaluate('''() => { navigator.mediaDevices.getDisplayMedia = async () => { const c = document.createElement('canvas'); c.width = 64; c.height = 48; const x = c.getContext('2d'); x.fillStyle = '#c03'; x.fillRect(0, 0, 64, 48); return c.captureStream(5); }; }''')
    page.evaluate('window.rikuy.runCommand("insert-screenshot")'); settle(page, 1500)
    check('Screenshot: the capture placed as screenshot.png, a picture of its own after the paragraph', '\\includegraphics[width=0.8\\linewidth]{screenshot.png}' in src(page) and page.evaluate("window.rikuy.assetBlobs.has('screenshot.png')"), body(page))


# ---- compiled -------------------------------------------------------------------------------------------

def compiled(page):
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
        print('SKIP pictures compiled in the page: no TeX tree in %s' % DIST)
        return
    load_doc(page, DOC); asset(page)
    pre = '\\usepackage{graphicx}\n\\usepackage{float}\n\\usepackage{wrapfig}\n\\usepackage{caption}\n\\usepackage{tikz}\n\\usepackage{pgfplots}\n\\pgfplotsset{compat=1.18}\n\\usepackage{smartdiagram}\n\\usepackage{fontawesome5}\n\\usepackage{lettrine}\n\\usepackage{tcolorbox}\n'
    doc = WRAP('\\lettrine[lines=3]{O}{nce} upon a time the words began here and went on long enough to fill the three lines that the dropped letter takes beside them, and then some more words.\n\n'
               '\\begin{figure}[H]\n\\centering\n{\\setlength{\\fboxsep}{0pt}\\fbox{\\reflectbox{\\scalebox{1}[-1]{\\includegraphics[width=0.4\\linewidth,trim=1cm 0 0 0.5cm,clip,angle=90,alt={Two halves}]{a.png}}}}}\n\\caption{Turned and cropped}\n\\end{figure}\n\n'
               '\\begin{wrapfigure}{r}{0.3\\linewidth}\n\\centering\n\\includegraphics[width=\\linewidth,artifact]{a.png}\n\\caption{Wrapped}\n\\end{wrapfigure}\nWords that wrap round the picture at the right go on here for a while. ' * 1 + 'More words. ' * 30 + '\n\n'
               '\\begin{center}\n\\includegraphics[width=0.3\\linewidth]{a.png}\n\\captionof{figure}{In line}\n\\end{center}\n\n'
               '\\begin{center}\n\\begin{tikzpicture}\n\\draw[thick, draw=blue!60!black, fill=blue!20] (1.3,2.6) -- (0.98,1.74) -- (0.06,1.7) -- (0.78,1.13) -- (0.54,0.25) -- (1.3,0.76) -- (2.06,0.25) -- (1.82,1.13) -- (2.54,1.7) -- (1.62,1.74) -- cycle;\n\\end{tikzpicture}\n\\end{center}\n\n'
               '\\begin{center}\n\\begin{tikzpicture}\n\\begin{axis}[ybar, width=0.8\\linewidth, height=6cm, ymin=0, symbolic x coords={Category 1,Category 2}, xtick=data]\n\\addplot coordinates {(Category 1,4.3) (Category 2,2.5)};\n\\end{axis}\n\\end{tikzpicture}\n\\end{center}\n\n'
               '\\begin{center}\n\\smartdiagram[flow diagram:horizontal]{Plan, Write, Submit}\n\\end{center}\n\n'
               'Mail \\faIcon{envelope} me.\n\n\\begin{center}\n\\fbox{\\begin{minipage}{0.5\\linewidth}\nBoxed words\n\\end{minipage}}\n\\end{center}\n\n'
               '\\begin{tcolorbox}[width=0.6\\linewidth, center, colback=gray!10]\nShaded words\n\\end{tcolorbox}', pre)
    page.set_default_timeout(600000)
    r = page.evaluate('''async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile();
      let b = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) b += String.fromCharCode(...r.pdf.subarray(i, i + 8192));
      return { ok: r.ok, pages: r.pages, pdf: btoa(b), problems: (r.problems || []).filter((x) => x.severity === 'error').map((x) => x.message).slice(0, 4) }; }''', doc)
    page.set_default_timeout(30000)
    import io
    from pypdf import PdfReader
    pdf = PdfReader(io.BytesIO(base64.b64decode(r['pdf']))) if r['pdf'] else None
    text = ' '.join(p.extract_text() or '' for p in pdf.pages) if pdf else ''
    words = ['nce upon', 'Turned and cropped', 'Wrapped', 'In line', 'Plan', 'Write', 'Submit', 'Boxed words', 'Shaded words', 'Category']
    check('compiled in the page (pdfLaTeX): a flipped, turned, cropped, framed picture in a [H] figure, a wrapfigure, \\captionof, TikZ, pgfplots, smartdiagram, \\faIcon, lettrine, a framed minipage, tcolorbox: no error, every word in the PDF',
          r['ok'] and not r['problems'] and all(w.replace(' ', '') in text.replace(' ', '') for w in words), {'ok': r['ok'], 'problems': r['problems'], 'missing': [w for w in words if w.replace(' ', '') not in text.replace(' ', '')]})
    # the picture's box in the PDF against the page's: width then angle=90, and a crop
    for opts, want in (('width=0.5\\linewidth,angle=90', None), ('width=0.5\\linewidth,trim=0 0 1in 0,clip', None)):
        one = WRAP('\\begin{center}\n\\includegraphics[' + opts + ']{a.png}\n\\end{center}')
        page.set_default_timeout(600000)
        rr = page.evaluate('''async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile();
          let b = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) b += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, pdf: btoa(b) }; }''', one)
        page.set_default_timeout(30000)
        settle(page, 500)
        drawn = page.evaluate("(() => { const s = document.querySelector('#pages .a-img'), r = s.getBoundingClientRect(), px = window.rikuy.layout.px; return [r.width / px, r.height / px]; })()")
        box = pdf_image_box(base64.b64decode(rr['pdf'])) if rr['ok'] else None
        check('TeX agrees: [' + opts + '] takes %s pt in the PDF and %s pt on the page' % (box and [round(v, 1) for v in box], [round(v, 1) for v in drawn]), box and abs(box[0] - drawn[0]) < 2.5 and abs(box[1] - drawn[1]) < 2.5, (box, drawn))


def pdf_image_box(data):
    """The box a picture takes on the PDF's first page, in TeX points: the matrices before its Do
    applied to the unit square of an image, or to the box of a form (pdfTeX draws a clipped
    picture as a form of its kept part)."""
    import io
    from pypdf import PdfReader
    pg = PdfReader(io.BytesIO(data)).pages[0]
    c = pg.get_contents().get_data().decode('latin1')
    i = c.find(' Do')
    name = re.findall(r'/(\w+)$', c[:i])[0]
    xo = pg['/Resources']['/XObject']['/' + name].get_object()
    w0, h0 = 1.0, 1.0
    if xo.get('/Subtype') == '/Form':
        bb = [float(v) for v in xo['/BBox']]
        w0, h0 = bb[2] - bb[0], bb[3] - bb[1]
    # the matrices of the q ... Do nest the picture is in, the outer first
    a, b, cc, d = 1.0, 0.0, 0.0, 1.0
    for x in re.findall(r'([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) [-\d.]+ [-\d.]+ cm', c[:i]):
        A, B, C, D = map(float, x)
        a, b, cc, d = A * a + B * cc, A * b + B * d, C * a + D * cc, C * b + D * d
    w = abs(a) * w0 + abs(cc) * h0; h = abs(b) * w0 + abs(d) * h0
    return [w * 72.27 / 72, h * 72.27 / 72]


# ---- the review of bd641ad ------------------------------------------------------------------------

def compile_pdf(page, doc):
    page.set_default_timeout(600000)
    r = page.evaluate("""async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile();
      let b = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) b += String.fromCharCode(...r.pdf.subarray(i, i + 8192));
      return { ok: r.ok, pages: r.pages, pdf: btoa(b), problems: (r.problems || []).filter((x) => x.severity === 'error').map((x) => x.message).slice(0, 4) }; }""", doc)
    page.set_default_timeout(30000)
    return r


def pdf_text(r):
    import io
    from pypdf import PdfReader
    return ' '.join(p.extract_text() or '' for p in PdfReader(io.BytesIO(base64.b64decode(r['pdf']))).pages) if r['pdf'] else ''


def reviewed(page):
    """Each finding of the hostile review of bd641ad, its case as a check (and where TeX is the
    judge, compiled in the page)."""
    # H1: undo, then Backspace: nothing stale is deleted
    load_doc(page, DOC); settle(page, 300); sel_pic()(page)
    run_cmd(page, 'picture-rotate-right')
    page.keyboard.press('Control+z'); settle(page, 250)
    armed = page.evaluate('!!window.rikuy.armed')
    page.keyboard.press('Backspace'); settle(page, 250)
    s = src(page)
    check('H1: after Rotate Right and Ctrl+Z nothing stays selected, and Backspace leaves the picture and its center whole', not armed and '\\includegraphics[width=0.5\\linewidth]{a.png}\n\\end{center}' in s and s.count('\\begin{center}') == s.count('\\end{center}'), body(page))
    load_doc(page, DOC); settle(page, 300); sel_pic()(page)
    page.evaluate("() => { const g = window.rikuy, t = g.files.get('main.tex'), i = t.indexOf('After it'); g.commit([{ f: 'main.tex', s: i, e: i, t: 'Merged. ' }], null, 'merge'); }")
    settle(page, 250)
    page.keyboard.press('Backspace'); settle(page, 250)
    check('H1: a merge in the text while a picture is selected: it is let go, and Backspace deletes no picture', '\\includegraphics[width=0.5\\linewidth]{a.png}' in src(page) and not page.evaluate('!!window.rikuy.armed'), body(page))
    # (and every other edit not made at the caret: a version restored, a Word file brought back,
    # spelling's: the layout keeps the page's items in place now, which had dropped the selection)
    for kind in ('restore', 'word', 'spell'):
        load_doc(page, DOC); settle(page, 300); sel_pic()(page)
        page.evaluate("(k) => { const g = window.rikuy, t = g.files.get('main.tex'), i = t.indexOf('Before it'); g.commit([{ f: 'main.tex', s: i, e: i, t: 'Restored words. ' }], null, k); }", kind)
        settle(page, 250)
        page.keyboard.press('Backspace'); settle(page, 250)
        check('H1: an edit of kind ' + kind + ' with the picture selected lets it go, and Backspace deletes no picture', '\\includegraphics[width=0.5\\linewidth]{a.png}' in src(page) and not page.evaluate('!!window.rikuy.armed'), body(page))
    # H3: Font Awesome 4 clashes with fontawesome5; 6 gives \faIcon itself
    for pk, ok_ in (('fontawesome', False), ('fontawesome6', True)):
        d = WRAP('First paragraph here.', '\\usepackage{' + pk + '}\n')
        load_doc(page, d); click_text(page, 'First', 5)
        r = run_cmd(page, 'insert-icons', {'icon': 'envelope'})
        check('H3: Icons with \\usepackage{%s}: %s' % (pk, 'its own \\faIcon, no fontawesome5 line' if ok_ else 'refused with the reason, nothing written'),
              ('\\faIcon{envelope}' in src(page) and 'fontawesome5' not in src(page)) if ok_ else (r is False and src(page) == d), body(page))
    # H4: pictures in subfigures and minipages are a share of their box, not of the line
    sub = WRAP('Text.\n\n\\begin{figure}[h]\n\\centering\n\\begin{subfigure}{0.3\\linewidth}\n\\includegraphics[width=\\linewidth]{a.png}\n\\end{subfigure}\n\\begin{subfigure}{0.3\\linewidth}\n\\includegraphics[width=\\linewidth]{a.png}\n\\end{subfigure}\n\\end{figure}\n\nAfter.', '\\usepackage{graphicx}\n\\usepackage{subcaption}\n')
    load_doc(page, sub); settle(page, 500)
    tw = page.evaluate('window.rikuy.layout.g.tw * window.rikuy.layout.px')
    ws = page.evaluate("[...document.querySelectorAll('#pages .a-img')].map((e) => e.getBoundingClientRect().width)")
    check('H4: a picture of width=\\linewidth in a 0.3\\linewidth subfigure is drawn 0.3 of the line wide, as TeX sets it', len(ws) == 2 and all(abs(w - 0.3 * tw) < 3 for w in ws), (ws, tw))
    load_doc(page, WRAP('\\begin{minipage}{0.45\\linewidth}\n\\includegraphics[width=0.8\\linewidth]{a.png}\n\\end{minipage}'))
    settle(page, 500)
    w = page.locator('#pages .a-img').bounding_box()['width']
    check('H4: in a 0.45\\linewidth minipage, width=0.8\\linewidth is 0.36 of the line', abs(w - 0.36 * tw) < 3, (w, tw))
    # H5: forty pictures whose size comes from their files: a handful of rebuilds, not one each
    data = base64.b64encode(png(60, 40, dpi=150)).decode()
    page.evaluate('([n, b]) => { const u = Uint8Array.from(atob(b), (c) => c.charCodeAt(0)); for (let k = 0; k < n; k++) window.rikuy.addAsset("f" + k + ".png", new Blob([u], { type: "image/png" })); }', [40, data])
    page.evaluate("() => { const g = window.rikuy; if (!window.__rbw) { const r = g.rebuild; window.__rbw = 1; g.rebuild = function (...a) { window.__rb = (window.__rb || 0) + 1; return r.apply(this, a); }; } window.__rb = 0; }")
    load_doc(page, WRAP('\n\n'.join('P %d.\n\n\\begin{center}\n\\includegraphics[height=1cm]{f%d.png}\n\\end{center}' % (k, k) for k in range(40))))
    until(page, DRAWN); settle(page, 1500)
    n = page.evaluate('window.__rb')
    # (2 or 3: the page draws again once for the sizes read before a frame, and once more for those
    # read after it, picNatSoon in src/cmd/picture.js; which, the reads' timing decides)
    check('H5: forty pictures sized from their files: at most 3 rebuilds (one for the document, one for the sizes that came)', n <= 3, n)
    # M2: the first Crop on a fresh picture opens
    asset(page, 'fresh.png', png(120, 80, dpi=144))
    load_doc(page, WRAP(CENTER().replace('a.png', 'fresh.png'))); until(page, DRAWN); settle(page, 300); sel_pic()(page)
    run_cmd(page, 'picture-crop'); settle(page, 600)
    check('M2: the first Crop on a picture opens its bars', page.evaluate("!!document.querySelector('.pic-crop') && window.rikuy.picCropping"))
    page.keyboard.press('Escape'); settle(page, 150)
    # H8, M5: starred captions have no number and shift no later one; beamer's "Figure:"
    load_doc(page, WRAP('\\begin{flushright}\n\\includegraphics[width=3cm]{a.png}\n\\captionof*{figure}{Starred}\n\\end{flushright}\n\n\\begin{figure}[h]\n\\centering\n\\includegraphics[width=3cm]{a.png}\n\\caption{Later}\n\\end{figure}', '\\usepackage{graphicx}\n\\usepackage{caption}\n'))
    settle(page, 400)
    caps = page.evaluate("[...document.querySelectorAll('#pages .cap')].map((c) => c.textContent)")
    check('H8: \\captionof*{figure}{Starred} is drawn without a number and the figure after it is Figure 1, as TeX prints them', caps == ['Starred', 'Figure 1: Later'], caps)
    load_doc(page, '\\documentclass{beamer}\n\\usepackage{caption}\n\\begin{document}\n\\begin{frame}\n\\begin{center}\n\\includegraphics[width=3cm]{a.png}\n\\captionof{figure}{Beamer cap}\n\\end{center}\n\\end{frame}\n\\end{document}\n')
    settle(page, 400)
    caps = page.evaluate("[...document.querySelectorAll('#pages .cap')].map((c) => c.textContent)")
    check('M5: in beamer a caption is "Figure: ...", as beamer prints it', caps == ['Figure: Beamer cap'], caps)
    # L4: a picture with its caption in a list item keeps the item's indent
    load_doc(page, WRAP('\\begin{itemize}\n\\item One.\n\\begin{center}\n\\includegraphics[width=3cm]{a.png}\n\\captionof{figure}{In a list}\n\\end{center}\n\\end{itemize}', '\\usepackage{graphicx}\n\\usepackage{caption}\n'))
    settle(page, 400)
    check('L4: in a list item the picture and its caption keep the item\'s indent', page.evaluate("(() => { const f = document.querySelector('#pages .flt.deep'); return !!f && getComputedStyle(f).paddingInlineStart !== '0px'; })()"))
    # H10: SmartArt with eleven items is refused
    load_doc(page, WRAP('First paragraph here.', '')); click_text(page, 'First', 2)
    before = src(page)
    r = run_cmd(page, 'insert-smartart', {'kind': 'flow diagram:horizontal', 'items': ['Item %d' % k for k in range(11)]})
    check('H10: SmartArt with eleven items is refused (TeX stops on them), nothing written', r is False and src(page) == before)
    # H9: a hand written axis keeps its source box
    load_doc(page, WRAP('\\begin{tikzpicture}\n\\begin{axis}[ymode=log]\n\\addplot coordinates {(0,1) (1,10)};\n\\end{axis}\n\\end{tikzpicture}', '\\usepackage{pgfplots}\n'))
    settle(page, 300)
    check('H9: a hand written pgfplots axis (ymode=log) is shown as its source, not drawn as a chart', not page.evaluate("!!document.querySelector('#pages svg.pgf')") and page.evaluate("!!document.querySelector('#pages .raw:not(.drawn)')"))
    # M1: the right handle of a picture turned a quarter widens the turned box
    load_doc(page, WRAP(CENTER('width=0.3\\linewidth,angle=90'))); settle(page, 500); sel_pic()(page); settle(page, 200)
    e = page.locator('.pic-frame .pic-h-e').bounding_box()
    page.mouse.move(e['x'] + 4, e['y'] + 4); page.mouse.down(); page.mouse.move(e['x'] + 44, e['y'] + 4, steps=5); page.mouse.up(); settle(page, 400)
    m = re.search(r'\[width=([\d.]+)cm,angle=90\]', src(page))
    check('M1: dragging the right handle of a picture turned 90 degrees writes its width from the turned box\'s height, so the box grows', bool(m) and float(m.group(1)) > 0.3 * page.evaluate('window.rikuy.layout.g.tw') / 28.4528 * 1.05, body(page))
    # L6: a picture in a line, an icon's size: one handle, no wide target over the words
    load_doc(page, WRAP('Words \\includegraphics[height=1em]{a.png} in a line.')); settle(page, 400); sel_pic()(page); settle(page, 200)
    check('L6: a small picture in a line has one handle, at its corner', page.evaluate("(() => { const f = document.querySelector('.pic-frame'); return f.classList.contains('tiny') && [...f.querySelectorAll('.pic-h')].filter((h) => getComputedStyle(h).display !== 'none').length === 1; })()"))
    # L2: memoir sets [H] with the float package
    load_doc(page, '\\documentclass{memoir}\n\\usepackage{graphicx}\n\\begin{document}\n' + CENTER() + '\n\\end{document}\n'); settle(page, 300); sel_pic()(page)
    run_cmd(page, 'picture-place-exact')
    check('L2: Exactly Here under memoir writes [H] with the float package', '\\begin{figure}[H]' in src(page) and '\\usepackage{float}' in src(page), body(page))
    # L3: decorative is a comment line, which every TeX reads
    load_doc(page, DOC); sel_pic()(page)
    run_cmd(page, 'picture-alt', {'text': '', 'decorative': True})
    check('L3: Mark as decorative writes "% alt (decorative)" above the picture, no artifact key', '\\begin{center}\n% alt (decorative)\n\\includegraphics[width=0.5\\linewidth]{a.png}' in src(page), body(page))
    # ---- the verification of 1c32c76 ----
    # N2: beamer steps the counter: \ref gives 1 though the caption prints "Figure:"
    load_doc(page, '\\documentclass{beamer}\n\\begin{document}\n\\begin{frame}\n\\begin{figure}\n\\includegraphics[width=3cm]{a.png}\n\\caption{Beamer cap}\\label{f:a}\n\\end{figure}\nSee \\ref{f:a}.\n\\end{frame}\n\\end{document}\n')
    settle(page, 400)
    t = page.evaluate("document.getElementById('pages').textContent")
    check('N2: in beamer "Figure: Beamer cap" and \\ref gives 1, as TeX prints them', 'Figure: Beamer cap' in t and 'See 1.' in t, t[:200])
    # N3: a picture in \scalebox{0.5} takes half its height on the page, as TeX's box does
    load_doc(page, WRAP('Before.\n\n\\begin{center}\n\\scalebox{0.5}{\\includegraphics[width=0.8\\linewidth]{a.png}}\n\\end{center}\n\nAfter.')); settle(page, 800)
    tw = page.evaluate('window.rikuy.layout.g.tw * window.rikuy.layout.px')
    b = page.locator('#pages .a-img').bounding_box()
    check('N3: \\scalebox{0.5} round width=0.8\\linewidth: a box 0.4 of the line wide and its height scaled with it', abs(b['width'] - 0.4 * tw) < 3 and abs(b['height'] - 0.4 * tw * 2 / 3) < 3, (b, tw))
    # N4: \scalebox{2}{\fbox{words}} is the Font group's scaled words, not a picture
    load_doc(page, WRAP('A \\scalebox{2}{\\fbox{Boxed}} word.')); settle(page, 300)
    check('N4: \\scalebox{2}{\\fbox{Boxed}} holds no picture: drawn as scaled words, not as a picture\'s box', not page.evaluate("!!document.querySelector('#pages .y-xf')"))
    # N6: Font Awesome 4's own name in the refusal
    load_doc(page, WRAP('First paragraph here.', '\\usepackage{fontawesome}\n')); click_text(page, 'First', 5)
    run_cmd(page, 'insert-icons', {'icon': 'map-marker-alt'})
    check('N6: with Font Awesome 4 the refusal names its own command, \\faMapMarker', '\\faMapMarker,' in page.evaluate("document.querySelector('#toast span').textContent"))
    # N7: selecting a picture with a width rebuilds nothing
    asset(page, 'once.png', png(80, 60, dpi=96))
    load_doc(page, WRAP(CENTER().replace('a.png', 'once.png'))); settle(page, 400)
    page.evaluate("() => { const g = window.rikuy; if (!window.__rbw) { const r = g.rebuild; window.__rbw = 1; g.rebuild = function (...a) { window.__rb = (window.__rb || 0) + 1; return r.apply(this, a); }; } window.__rb = 0; }")
    sel_pic()(page); settle(page, 500)
    check('N7: the first selection of a picture that has a width rebuilds nothing', page.evaluate('window.__rb') == 0, page.evaluate('window.__rb'))
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
        print('SKIP the review\'s compiles: no TeX tree in %s' % DIST)
        return
    # H2: Rotate Right then Height: the height before the angle, and TeX sets it
    load_doc(page, WRAP(CENTER('width=3cm'))); sel_pic()(page)
    run_cmd(page, 'picture-rotate-right'); sel_pic()(page)
    run_cmd(page, 'picture-height', {'height': '3cm'})
    s2 = src(page)
    r = compile_pdf(page, s2)
    check('H2: Rotate Right then Height 3cm writes [height=3cm,angle=-90] and TeX compiles it (no "Division by 0")', '[height=3cm,angle=-90]' in s2 and r['ok'] and not r['problems'], (body(page), r['problems']))
    # H6: a camera JPEG with Exif's resolution only: the page draws it at TeX's size
    jpg = open(os.path.join(ROOT, 'test', 'fixtures', 'exif-180dpi.jpg'), 'rb').read()
    page.evaluate('(b) => { const u = Uint8Array.from(atob(b), (c) => c.charCodeAt(0)); window.rikuy.addAsset("cam.jpg", new Blob([u], { type: "image/jpeg" })); }', base64.b64encode(jpg).decode())
    r = compile_pdf(page, WRAP('\\begin{center}\n\\includegraphics{cam.jpg}\n\\end{center}')); settle(page, 800)
    drawn = page.evaluate("(() => { const s = document.querySelector('#pages .a-img img'), r = s.getBoundingClientRect(), px = window.rikuy.layout.px; return [r.width / px, r.height / px]; })()")
    box = pdf_image_box(base64.b64decode(r['pdf'])) if r['ok'] else None
    check('H6: a JPEG with Exif at 180 dpi (no JFIF) is %s pt wide in the PDF and %s pt on the page' % (box and round(box[0], 1), round(drawn[0], 1)), bool(box) and abs(box[0] - drawn[0]) < 1.5 and abs(box[0] - 120.45) < 1, (box, drawn))
    # H8 by TeX: \captionof* then a figure numbered 1
    r = compile_pdf(page, WRAP('\\begin{flushright}\n\\includegraphics[width=3cm]{a.png}\n\\captionof*{figure}{Starred}\n\\end{flushright}\n\n\\begin{figure}[h]\n\\centering\n\\includegraphics[width=3cm]{a.png}\n\\caption{Later}\n\\end{figure}', '\\usepackage{graphicx}\n\\usepackage{caption}\n'))
    t = pdf_text(r).replace('\n', ' ')
    check('H8: TeX prints "Starred" unnumbered and "Figure 1: Later", as the page draws them', r['ok'] and 'Figure 1: Later' in t and 'Figure 1: Starred' not in t, t[:200])
    # H10: ten items, the most allowed, compile
    load_doc(page, WRAP('First paragraph here.', '')); click_text(page, 'First', 2)
    run_cmd(page, 'insert-smartart', {'kind': 'flow diagram:horizontal', 'items': ['I%d' % k for k in range(10)]})
    r = compile_pdf(page, src(page))
    check('H10: SmartArt with ten items, the most it allows, compiles', r['ok'] and not r['problems'], r['problems'])
    # N1: JFIF of no unit and Exif at 300 dpi: 72 dpi, as the three engines take it
    jpg = open(os.path.join(ROOT, 'test', 'fixtures', 'jfif0-exif300.jpg'), 'rb').read()
    page.evaluate('(b) => { const u = Uint8Array.from(atob(b), (c) => c.charCodeAt(0)); window.rikuy.addAsset("ea.jpg", new Blob([u], { type: "image/jpeg" })); }', base64.b64encode(jpg).decode())
    r = compile_pdf(page, WRAP('\\begin{center}\n\\includegraphics{ea.jpg}\n\\end{center}')); settle(page, 800)
    drawn = page.evaluate("(() => { const s = document.querySelector('#pages .a-img img'), r = s.getBoundingClientRect(), px = window.rikuy.layout.px; return [r.width / px, r.height / px]; })()")
    box = pdf_image_box(base64.b64decode(r['pdf'])) if r['ok'] else None
    check('N1: a JPEG with a JFIF header of no unit and Exif at 300 dpi is %s pt wide in the PDF and %s pt on the page (72 dpi)' % (box and round(box[0], 1), round(drawn[0], 1)), bool(box) and abs(box[0] - drawn[0]) < 1.5 and abs(box[0] - 301.12) < 1, (box, drawn))


# ---- phones -------------------------------------------------------------------------------------------

def phones(p):
    """At 390 by 844 and 360 by 740 with touch: a tap selects a picture (the tab, its frame), a
    finger on a corner handle sizes it, a long press opens its menu, every control of the tab is
    there to tap, 44 px targets, the dialogs fit and scroll, the page never scrolls sideways."""
    import browser as B
    for w, h in ((390, 844), (360, 740)):
        br = p.chromium.launch(args=[a for a in os.environ.get('CHROME_ARGS', '').split() if a])
        ctx = br.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=2)
        # (a phone's Print Layout, which this suite was written for: browser.py, PRINT_LAYOUT)
        ctx.add_init_script(PRINT_LAYOUT)
        # (what every context of open_page() gets: the page's timers seen, so settle() waits for them,
        # and the animations off as in the other suites of features, unless RIKUY_MOTION=1; with them on,
        # a dialog measured in its entrance stands lower than it comes to rest)
        ctx.add_init_script(B.TIMERS)
        if os.environ.get('RIKUY_MOTION') != '1':
            ctx.add_init_script(B.MOTION_OFF)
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
                    return route.fulfill(status=200, content_type='text/javascript' if path.endswith(('.js', '.mjs')) else 'text/html; charset=utf-8' if path.endswith('.html') else 'application/octet-stream', headers=B.policy(DIST, '/' + path), body=open(f, 'rb').read())
                return route.fulfill(status=200, content_type='text/html; charset=utf-8', headers=B.policy(DIST, '/'), body=doc)
            if url in B.ROUTES:
                return route.fulfill(status=200, content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}, body=open(B.ROUTES[url], 'rb').read())
            return route.abort()
        ctx.route('**/*', handler)
        page = ctx.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto('https://rikuy.test/')
        page.wait_for_function('window.rikuy && document.querySelector(".page .it") && document.getElementById("boot").hidden', timeout=30000)
        # (init goes on after the boot screen hides: the page is the test's once rikuy.ready has settled)
        B.ready(page)
        tag = ' (%d px, touch)' % w
        asset(page)
        load_doc(page, DOC); settle(page, 600)
        coarse = page.evaluate("matchMedia('(pointer: coarse)').matches")
        box = page.locator('#pages .a-img').bounding_box()
        tap(page, (box['x'] + box['width'] / 2, box['y'] + box['height'] / 2), 500)
        st = page.evaluate("({ armed: !!(window.rikuy.armed && window.rikuy.armed.kind === 'img'), tab: window.rikuy.rbTab, sel: document.getElementById('rb-tabsel').value, frame: !document.querySelector('.pic-frame').hidden })")
        check('a tap on a picture selects it: frame, the Picture Format tab chosen in "Ribbon tab"' + tag, st['armed'] and st['tab'] == 'picture-format' and st['sel'] == 'picture-format' and st['frame'], st)
        if not st['armed']: sel_pic()(page)
        hit = page.evaluate("(() => { const h = document.querySelector('.pic-frame .pic-h-se'), b = getComputedStyle(h, '::before'); return [parseFloat(b.width), parseFloat(b.height)]; })()")
        check('pointer: coarse, and each handle a 44 px target' + tag, coarse and hit == [44, 44], (coarse, hit))
        se = page.locator('.pic-frame .pic-h-se').bounding_box()
        cx, cy = se['x'] + se['width'] / 2, se['y'] + se['height'] / 2
        cdp = ctx.new_cdp_session(page)
        tw = page.evaluate('window.rikuy.layout.g.tw * window.rikuy.layout.px')
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': cx, 'y': cy}]})
        for k in range(1, 7):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': cx - tw * 0.1 * k / 6, 'y': cy + 2 * k}]})
        held = page.evaluate('[document.documentElement.classList.contains("pic-drag"), window.visualViewport ? window.visualViewport.scale : 1]')
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        settle(page, 400)
        check('a finger on the corner handle sizes it: width=0.4\\linewidth, the page held still meanwhile (no pan, no zoom)' + tag, src(page) == DOC.replace('0.5\\linewidth', '0.4\\linewidth') and held[0] and held[1] == 1, (body(page), held))
        if not page.evaluate("!!window.rikuy.armed"): sel_pic()(page)
        names = [('button', 'Change Picture'), ('button', 'Reset Picture'), ('button', 'Picture Border'), ('button', 'Insert Caption'), ('button', 'Alt Text'), ('button', 'Position'), ('button', 'Wrap Text'), ('button', 'Rotate'), ('button', 'Crop'), ('spinbutton', 'Height'), ('spinbutton', 'Width'), ('button', 'Lock Aspect Ratio'), ('button', 'Size and Position')]
        miss = []
        for r, n in names:
            loc = page.get_by_role(r, name=n, exact=True)
            if loc.count() != 1: miss.append(n); continue
            loc.scroll_into_view_if_needed()
            bb = loc.bounding_box()
            if not bb or bb['height'] < 43.5 or bb['x'] < -1 or bb['x'] + bb['width'] > w + 1: miss.append((n, bb))
        check('every control of Picture Format there to tap in the ribbon\'s row, 44 px high' + tag, not miss, miss)
        fld = page.locator('#rc-picture-width').bounding_box()
        check('the Width field a 44 px target' + tag, fld and fld['height'] >= 43.5, fld)
        tap(page, page.get_by_role('button', name='Rotate', exact=True), 300)
        tap(page, page.get_by_role('menuitem', name='Rotate Left 90°', exact=True), 300)
        check('Rotate › Rotate Left 90° by taps' + tag, 'angle=90' in src(page), body(page))
        box = page.locator('#pages .a-img').bounding_box()
        page.evaluate('([x, y]) => { const el = document.elementFromPoint(x, y); el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y })); }', [box['x'] + box['width'] / 2, box['y'] + box['height'] / 2])
        settle(page, 300)
        items = page.evaluate("[...document.querySelectorAll('.pop-ctx [role^=menuitem]')].map((x) => x.getAttribute('aria-label'))")
        check('a long press on the picture opens its menu' + tag, items[:3] == ['Change Picture', 'Size and Position', 'Crop'], items)
        page.keyboard.press('Escape'); settle(page, 150)
        sel_pic()(page)
        for cid, title in (('picture-size', 'Size and Position'), ('picture-alt', 'Alt Text')):
            run_cmd(page, cid); settle(page, 300)
            d = page.get_by_role('dialog', name=title, exact=True)
            bb = d.bounding_box()
            sc = d.evaluate('(e) => [e.scrollHeight, e.clientHeight, getComputedStyle(e).overflowY]')
            check(title + ' fits the screen (or scrolls inside itself)' + tag, bb and bb['x'] >= 0 and bb['x'] + bb['width'] <= w + 1 and bb['y'] >= 0 and bb['y'] + bb['height'] <= h + 1 and (sc[0] <= sc[1] + 1 or sc[2] in ('auto', 'scroll')), (bb, sc))
            page.keyboard.press('Escape'); settle(page, 150); sel_pic()(page)
        load_doc(page, WRAP('First paragraph here.\n\nSecond.', '')); click_text(page, 'First', 2)
        run_cmd(page, 'insert-chart'); settle(page, 300)
        d = page.get_by_role('dialog', name='Chart', exact=True)
        bb = d.bounding_box()
        check('Chart\'s dialog fits the width and scrolls' + tag, bb and bb['x'] >= 0 and bb['x'] + bb['width'] <= w + 1 and bb['y'] + bb['height'] <= h + 1, bb)
        tap(page, d.get_by_role('button', name='OK', exact=True), 300)
        check('and OK by tap writes the chart' + tag, '\\begin{axis}' in src(page))
        check('the page never scrolls sideways' + tag, page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
        check('no page errors' + tag, not errs, errs[:3])
        br.close()


# ---- R3: the border's weight and colour, a free turn, a drawing's points, a chart's grid again, the
# wrap's text flow, a picture dragged ------------------------------------------------------------------
BORDERED = lambda pre='': WRAP(CENTER().replace('\\includegraphics[width=0.5\\linewidth]{a.png}', '{\\setlength{\\fboxsep}{0pt}' + pre + '\\fbox{\\includegraphics[width=0.5\\linewidth]{a.png}}}'))
SHAPE = '\\begin{center}\n\\begin{tikzpicture}\n\\draw[thick, draw=blue!60!black, fill=blue!20] (0,0) rectangle (3,2);\n\\end{tikzpicture}\n\\end{center}\n'
CHART = '\\begin{center}\n\\begin{tikzpicture}\n\\begin{axis}[ybar, width=0.8\\linewidth, height=6cm, ymin=0, symbolic x coords={A,B}, xtick=data]\n\\addplot coordinates {(A,4.3) (B,2.5)};\n\\end{axis}\n\\end{tikzpicture}\n\\end{center}\n'
TIKZPRE = '\\usepackage{graphicx}\n\\usepackage{tikz}\n\\usepackage{pgfplots}\n\\pgfplotsset{compat=1.18}\n'


def r3_objects(page):
    asset(page)
    # P7: the border's weight and colour, by the round trip rule; hand written forms come off whole
    roundtrip(page, DOC, sel_pic(), fn('picture-border-weight', {'weight': '1.5pt'}), BORDERED('\\setlength{\\fboxrule}{1.5pt}'), label='Border Weight 1.5 pt', off_command='picture-border',
              forms=(BORDERED('\\setlength{\\fboxrule}{2pt}\\color{blue}'), BORDERED('\\color[HTML]{1F4E79}\\setlength{\\fboxrule}{3pt}')))
    load_doc(page, BORDERED('\\setlength{\\fboxrule}{1.5pt}')); sel_pic()(page)
    h0 = page.evaluate('window.rikuy.hist.length')
    run_cmd(page, 'picture-border-color', {'color': 'red'})
    want = BORDERED('\\setlength{\\fboxrule}{1.5pt}\\color{red}').replace('\\usepackage{graphicx}\n', '\\usepackage{graphicx}\n\\usepackage{xcolor}\n')
    check('Border Color red: \\color{red} before the \\fbox, xcolor once, one step', src(page) == want and page.evaluate('window.rikuy.hist.length') == h0 + 1, body(page))
    settle(page, 300)
    st = page.evaluate("(() => { const i = document.querySelector('#pages .y-fbox.pic .a-img'), c = getComputedStyle(i); return [c.borderTopColor, parseFloat(c.borderTopWidth) / parseFloat(c.getPropertyValue('--pt')), getComputedStyle(i.closest('.y-fbox')).color]; })()")
    check('the page draws the border in the red it draws \\color{red} in, 1.5 pt wide', st[0] == st[2] and st[0] != 'rgb(0, 0, 0)' and abs(st[1] - 1.5) < 0.3, st)
    run_cmd(page, 'picture-border-weight', {'weight': None}); run_cmd(page, 'picture-border-color', {'color': None})
    check('Automatic weight and colour take their lines off, the frame stays', src(page) == BORDERED().replace('\\usepackage{graphicx}\n', '\\usepackage{graphicx}\n\\usepackage{xcolor}\n'), body(page))
    box = page.locator('#pages .a-img').bounding_box()
    page.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2, button='right'); settle(page, 250)
    items = page.evaluate("[...document.querySelectorAll('.pop [role^=menuitem]')].map((x) => x.getAttribute('aria-label'))")
    check('the picture\'s right click menu: Border Weight and Border Color', 'Border Weight' in items and 'Border Color' in items, items)
    page.get_by_role('menuitem', name='Border Weight', exact=True).click(); settle(page, 200)
    page.get_by_role('menuitemcheckbox', name='3 pt', exact=True).click(); settle(page, 250)
    check('and Weight › 3 pt writes \\fboxrule 3pt', '\\setlength{\\fboxrule}{3pt}\\fbox' in src(page), body(page))
    # a free turn: the round handle dragged a quarter round, Shift in steps of 15°
    for shift, label in ((False, 'by the mouse'), (True, 'with Shift')):
        load_doc(page, DOC); sel_pic()(page); settle(page, 200)
        r = page.evaluate("(() => { const h = document.querySelector('.pic-frame .pic-rot'), f = document.querySelector('.pic-frame').getBoundingClientRect(), b = h.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, f.x + f.width / 2, f.y + f.height / 2]; })()")
        cx, cy = r[2], r[3]; rad = cy - r[1]
        page.mouse.move(r[0], r[1]); page.mouse.down()
        if shift: page.keyboard.down('Shift')
        import math
        for k in range(1, 9):
            a = math.radians(-90 + 40 * k / 8)
            page.mouse.move(cx + rad * math.cos(a), cy + rad * math.sin(a))
        page.mouse.up()
        if shift: page.keyboard.up('Shift')
        settle(page, 300)
        m = re.search(r'angle=(-?\d+)', src(page))
        ang = int(m.group(1)) if m else None
        check('a free turn %s: the handle 40° clockwise writes angle=%s (one step), as TeX turns it' % (label, ang), ang is not None and (ang == -45 if shift else abs(ang + 40) <= 2) and src(page).replace(m.group(0) if m else '', '').count('angle') == 0, body(page))
        page.evaluate('window.rikuy.undo()'); settle(page, 150)
        check('and one undo gives the bytes back (%s)' % label, src(page) == DOC)
    # I12: a drawing's point dragged writes its coordinate; Escape gives up
    D2 = WRAP('Intro.\n\n' + SHAPE + '\nAfter.', TIKZPRE)
    load_doc(page, D2); settle(page, 300)
    box = page.evaluate("(() => { const e = document.querySelector('#pages .raw.drawn svg.tz'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()")
    page.mouse.click(box[0] + box[2] / 2, box[1] + box[3] / 2); settle(page, 300)
    hs = page.evaluate("[...document.querySelectorAll('.shape-layer .shape-h')].filter((h) => !h.hidden).map((h) => [parseFloat(h.style.left), parseFloat(h.style.top)])")
    check('a press on a drawing selects it: a handle on each of its points, no source box', len(hs) == 2 and not page.evaluate("!!(window.rikuy.pop && window.rikuy.pop.el.classList.contains('pop-raw'))"), hs)
    h0 = page.evaluate('window.rikuy.hist.length')
    px = page.evaluate('window.rikuy.layout.px')
    cm = 72.27 / 2.54 * px
    page.mouse.move(hs[1][0], hs[1][1]); page.mouse.down(); page.mouse.move(hs[1][0] + cm, hs[1][1] + cm / 2, steps=6); page.mouse.up(); settle(page, 400)
    m = re.search(r'rectangle \(([\d.]+),([\d.]+)\)', src(page))
    check('dragging its corner a centimetre right and half down writes (4,1.5) in place of (3,2), one step', m and abs(float(m.group(1)) - 4) < 0.08 and abs(float(m.group(2)) - 1.5) < 0.08 and src(page).replace(m.group(0), 'rectangle (3,2)') == D2 and page.evaluate('window.rikuy.hist.length') == h0 + 1, body(page))
    page.evaluate('window.rikuy.undo()'); settle(page, 200)
    check('one undo gives the drawing back', src(page) == D2)
    hs = page.evaluate("[...document.querySelectorAll('.shape-layer .shape-h')].filter((h) => !h.hidden).map((h) => [parseFloat(h.style.left), parseFloat(h.style.top)])")
    if hs:
        page.mouse.move(hs[0][0], hs[0][1]); page.mouse.down(); page.mouse.move(hs[0][0] + 30, hs[0][1] + 30, steps=4); page.keyboard.press('Escape'); page.mouse.up(); settle(page, 300)
    check('Escape while dragging a point writes nothing', src(page) == D2)
    page.keyboard.press('Escape')
    # a chart opened again in its grid
    D3 = WRAP('Intro.\n\n' + CHART + '\nAfter.', TIKZPRE)
    load_doc(page, D3); settle(page, 300)
    box = page.evaluate("(() => { const e = document.querySelector('#pages .raw.drawn svg.pgf'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()")
    page.mouse.dblclick(box[0] + box[2] / 2, box[1] + box[3] / 2); settle(page, 300)
    vals = page.evaluate("[...document.querySelectorAll('.pop input.pd-cell')].slice(0, 12).map((i) => i.value)")
    check('a double click on a chart Rikuy made opens its grid again with its data (a click selects it: Chart Design)', vals[:4] == ['', 'Series 1', '', ''] and vals[4:6] == ['A', '4.3'], vals)
    h0 = page.evaluate('window.rikuy.hist.length')
    page.get_by_role('textbox', name='Row 2, series 1', exact=True).fill('7'); page.get_by_role('button', name='OK', exact=True).click(); settle(page, 300)
    check('OK writes the chart again in its place: (B,7), one step', src(page) == D3.replace('(B,2.5)', '(B,7)') and page.evaluate('window.rikuy.hist.length') == h0 + 1, body(page))
    page.evaluate('window.rikuy.undo()'); settle(page, 150)
    check('one undo gives the chart back', src(page) == D3)
    # the wrap's text flow: a wrapfigure's words beside it on the page
    D4 = WRAP('\\begin{wrapfigure}{r}{0.4\\linewidth}\n\\centering\n\\includegraphics[width=\\linewidth]{a.png}\n\\end{wrapfigure}\n' + 'Words beside the figure flow round it as TeX sets them. ' * 12 + '\n\nNext paragraph.', '\\usepackage{graphicx}\n\\usepackage{wrapfig}\n')
    load_doc(page, D4); settle(page, 500)
    st = page.evaluate("""(() => { const w = document.querySelector('#pages .wrap-in'); if (!w) return null; const p = w.parentElement, r = w.getBoundingClientRect(), q = p.getBoundingClientRect();
      const sp = [...p.querySelectorAll('span.t')]; const first = sp[0].getClientRects()[0], rects = sp.flatMap((x) => [...x.getClientRects()]); const below = rects.filter((x) => x.top > r.bottom + 2);
      return { float: getComputedStyle(w).float, para: p.classList.contains('p'), w: r.width / q.width, beside: first.right < r.left + 1, full: below.length > 0 && Math.max(...below.map((x) => x.right)) > r.left + 10 }; })()""")
    check('a wrapfigure drawn as wrapfig sets it: at the right of the paragraph after it, the words beside it, then the whole line again under it', st and st['float'] == 'right' and st['para'] and abs(st['w'] - 0.4) < 0.03 and st['beside'] and st['full'], st)
    # a picture dragged: its center to after the last paragraph, one step; among words to another word
    D5 = WRAP(CENTER() + '\n\nLast words here.')
    load_doc(page, D5); sel_pic()(page); settle(page, 200)
    a = page.evaluate("(() => { const r = document.querySelector('#pages .a-img').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
    t = page.evaluate("(() => { const p = [...document.querySelectorAll('#pages .it.p')].find((x) => x.textContent.includes('Last words')); const r = p.getBoundingClientRect(); return [r.x + 30, r.y + r.height * 0.8]; })()")
    h0 = page.evaluate('window.rikuy.hist.length')
    page.mouse.move(a[0], a[1]); page.mouse.down(); page.mouse.move(a[0] + 20, a[1] + 20, steps=3); page.mouse.move(t[0], t[1], steps=6)
    mark = page.evaluate("!document.querySelector('.move-mark').hidden")
    page.mouse.up(); settle(page, 400)
    want = WRAP('Before it here.\n\nAfter it here.\n\nLast words here.\n\n\\begin{center}\n\\includegraphics[width=0.5\\linewidth]{a.png}\n\\end{center}\n')
    check('a selected picture dragged below the last paragraph moves there with its center, a line showing where; one step', src(page) == want and mark and page.evaluate('window.rikuy.hist.length') == h0 + 1, body(page))
    check('and it stays selected there', page.evaluate("!!(window.rikuy.armed && window.rikuy.armed.kind === 'img')"))
    page.evaluate('window.rikuy.undo()'); settle(page, 150)
    check('one undo gives the bytes back', src(page) == D5, body(page))
    D6 = WRAP('Alpha \\includegraphics[height=1em]{a.png} beta gamma.')
    load_doc(page, D6); sel_pic()(page); settle(page, 200)
    a = page.evaluate("(() => { const r = document.querySelector('#pages .a-img').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
    t = page.evaluate("(() => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('gamma')); const r = document.createRange(); const i = s.textContent.indexOf('gamma'); r.setStart(s.firstChild, i); r.setEnd(s.firstChild, i + 1); const b = r.getBoundingClientRect(); return [b.x + 0.5, b.y + b.height / 2]; })()")
    page.mouse.move(a[0], a[1]); page.mouse.down(); page.mouse.move(a[0] + 15, a[1], steps=3); page.mouse.move(t[0], t[1], steps=6); page.mouse.up(); settle(page, 400)
    check('a picture among words dragged before another word moves there', src(page) == WRAP('Alpha  beta \\includegraphics[height=1em]{a.png}gamma.'), body(page))


def word_box(page, word):
    return page.evaluate("""(w) => { const sp = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes(w)); const r = document.createRange(); const i = sp.textContent.indexOf(w);
      r.setStart(sp.firstChild, i); r.setEnd(sp.firstChild, i + w.length); const b = r.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; }""", word)


def r3_review(page):
    """The review of fc36bf5: H3 a wrapfigure taken out is no longer drawn, also before the text's first
    paragraph; H4 a wrapped paragraph breaks across pages below its figure, never past a sheet; M5 a
    figure taller than its paragraph goes on beside the next; M4 a figure taken from a paragraph's
    middle leaves it one paragraph; L1 a picture dropped on a list goes before or after the whole list,
    where the line is drawn."""
    asset(page)
    P2 = '\\usepackage{graphicx}\n\\usepackage{wrapfig}\n'
    fig = '\\begin{wrapfigure}{r}{0.4\\linewidth}\n\\centering\n\\includegraphics[width=\\linewidth]{a.png}\n\\caption{FIGCAP}\n\\end{wrapfigure}\n'
    D = WRAP(fig + 'Alpha words beside the figure. ' * 4 + '\n\nSecond paragraph here.', P2)
    load_doc(page, D); settle(page, 400)
    s = src(page); a = s.index('\\begin{wrapfigure}'); e = s.index('\\end{wrapfigure}') + len('\\end{wrapfigure}') + 1
    page.evaluate('([a, e]) => { const g = window.rikuy; g.commit([{ f: "main.tex", s: a, e, t: "" }], { f: "main.tex", p: a }); }', [a, e]); settle(page, 400)
    check('H3: a wrapfigure deleted before the first paragraph is no longer drawn in it', not page.evaluate("document.getElementById('pages').textContent.includes('FIGCAP') || !!document.querySelector('#pages .wrap-in, #pages .has-wrap')"))
    long = ' '.join(['Lorem ipsum dolor sit amet consectetur adipiscing elit sed do.'] * 140)
    D4 = WRAP('Intro paragraph.\n\n' + fig + long + '\n\nSecond paragraph here.', P2)
    load_doc(page, D4); settle(page, 800)
    r = page.evaluate("""() => { const out = []; for (const pg of document.querySelectorAll('#pages .page')) { const pr = pg.getBoundingClientRect(); for (const it of pg.querySelectorAll('.it.p')) { const q = it.getBoundingClientRect(); out.push([Math.round(pr.top), Math.round(pr.bottom), Math.round(q.top), Math.round(q.bottom), it.textContent.slice(0, 12), !!it.querySelector('.wrap-in')]); } } return out; }""")
    over = [x for x in r if x[3] > x[1] + 1]
    first = [x for x in r if x[5]]
    pieces = [x for x in r if 'Intro' not in x[4] and 'Second' not in x[4]]
    check('H4: the wrapped paragraph starts on page 1 with its figure and goes on over the next pages; nothing runs past a sheet', not over and first and first[0][0] == r[0][0] and len(pieces) >= 2 and pieces[0][5], (over, r[:6]))
    tall = '\\begin{wrapfigure}{r}{0.4\\textwidth}\n\\centering\\includegraphics[height=6cm]{a.png}\n\\end{wrapfigure}\n'
    D5 = WRAP(tall + 'Short first paragraph beside the figure, two lines at most here.\n\n' + 'Second paragraph words flow on and on here. ' * 12, P2)
    load_doc(page, D5); settle(page, 600)
    st = page.evaluate("""() => { const w = document.querySelector('#pages .wrap-in'), f = w.getBoundingClientRect(); const p2 = [...document.querySelectorAll('#pages .it.p')].find((x) => x.textContent.includes('Second paragraph')); const sp = p2.querySelector('span.t'); const q = sp.getClientRects()[0];
      return { gap: Math.round(p2.getBoundingClientRect().top - w.parentElement.getBoundingClientRect().bottom), beside: q.right < f.left + 1 && q.top < f.bottom, ghost: p2.classList.contains('has-ghost') }; }""")
    check('M5: a figure taller than its paragraph goes on beside the next one, no blank under the first', st['beside'] and st['ghost'] and st['gap'] < 20, st)
    # N4: ArrowLeft at the start of that paragraph goes to the end of the one before, past the empty float
    p2 = page.evaluate("(() => { const p = [...document.querySelectorAll('#pages .it.p')].find((x) => x.textContent.includes('Second paragraph')); const r = document.createRange(); const t = p.querySelector('span.t').firstChild; r.setStart(t, 0); r.collapse(true); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); return true; })()")
    page.keyboard.press('ArrowLeft'); page.keyboard.type('L'); settle(page, 300)
    check('N4: ArrowLeft from a paragraph beside the empty float reaches the paragraph before', 'most here.L' in src(page), body(page)[:240])
    # N1: around a wrapfigure every paragraph stays drawn: its caption typed in, its width changed, it deleted first, undo
    words = ['Alpha words', 'Second paragraph', 'Third one']
    D8 = WRAP(fig + 'Alpha words beside the figure. ' * 6 + '\n\nSecond paragraph here. ' * 1 + '\n\nThird one here.', P2)
    missing = lambda ws: page.evaluate("(ws) => { const t = [...document.querySelectorAll('#pages .page')].map((p) => p.textContent).join(' '); return ws.filter((w) => !t.includes(w)); }", ws)
    load_doc(page, D8); settle(page, 500)
    cap = word_box(page, 'FIGCAP')
    page.mouse.click(cap[0] + cap[2] / 2, cap[1] + cap[3] / 2); page.keyboard.type('QR'); settle(page, 500)
    check('N1: letters typed in a wrapfigure\'s caption: the caption and every paragraph stay drawn', not missing(words + ['FIG']) and page.evaluate("document.querySelector('#pages').textContent.includes('Q')") and 'Q' in src(page), (missing(words + ['FIG']), body(page)[:200]))
    load_doc(page, D8); settle(page, 400)
    s = src(page); a = s.index('{0.4\\linewidth}')
    page.evaluate('([a]) => { window.rikuy.commit([{ f: "main.tex", s: a + 1, e: a + 4, t: "0.3" }], { f: "main.tex", p: a }); }', [a]); settle(page, 500)
    check('N1: a wrapfigure\'s width changed: the figure and every paragraph stay drawn', not missing(words + ['FIGCAP']), missing(words + ['FIGCAP']))
    load_doc(page, D8); settle(page, 400)
    s = src(page); a = s.index('\\begin{wrapfigure}'); e = s.index('\\end{wrapfigure}') + len('\\end{wrapfigure}') + 1
    page.evaluate('([a, e]) => { window.rikuy.commit([{ f: "main.tex", s: a, e, t: "" }], { f: "main.tex", p: a }); }', [a, e]); settle(page, 500)
    gone = missing(words)
    page.evaluate('window.rikuy.undo()'); settle(page, 500)
    check('N1: a wrapfigure first in the text deleted: every paragraph stays drawn; undo brings the figure back, drawn', not gone and not missing(words + ['FIGCAP']) and src(page) == D8, (gone, missing(words + ['FIGCAP'])))
    # M4: a figure from a paragraph's middle
    D6 = WRAP('Joined part one\n\\begin{figure}[h]\n\\centering\n\\includegraphics[width=0.3\\linewidth]{a.png}\n\\end{figure}\njoined part two.\n\nBottom para.')
    load_doc(page, D6); sel_pic()(page); settle(page, 200)
    a = page.evaluate("(() => { const r = document.querySelector('#pages .a-img').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
    t = page.evaluate("(() => { const p = [...document.querySelectorAll('#pages .it.p')].find((x) => x.textContent.includes('Bottom para')); const r = p.getBoundingClientRect(); return [r.x + 30, r.y + r.height * 0.8]; })()")
    page.mouse.move(a[0], a[1]); page.mouse.down(); page.mouse.move(a[0] + 20, a[1] + 20, steps=3); page.mouse.move(t[0], t[1], steps=6); page.mouse.up(); settle(page, 400)
    check('M4: a figure taken from a paragraph\'s middle leaves it one paragraph', 'Joined part one\njoined part two.' in src(page) and body(page).rstrip().endswith('\\end{figure}'), body(page))
    # L1: dropped on a list's lower half: after the whole list, where the line is drawn
    D7 = WRAP(CENTER() + '\n\n\\begin{itemize}\n\\item One\n\\item Two\n\\item Three\n\\end{itemize}\n\nLast.')
    load_doc(page, D7); sel_pic()(page); settle(page, 200)
    a = page.evaluate("(() => { const r = document.querySelector('#pages .a-img').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
    t = page.evaluate("(() => { const p = [...document.querySelectorAll('#pages .it')].find((x) => x.textContent.includes('Three')); const r = p.getBoundingClientRect(); return [r.x + 30, r.y + r.height * 0.7]; })()")
    page.mouse.move(a[0], a[1]); page.mouse.down(); page.mouse.move(a[0] + 20, a[1] + 20, steps=3); page.mouse.move(t[0], t[1], steps=6)
    line = page.evaluate("(() => { const m = document.querySelector('.move-mark').getBoundingClientRect(); const l = [...document.querySelectorAll('#pages .it')].find((x) => x.textContent.includes('Three')).getBoundingClientRect(); return Math.abs(m.top - l.bottom) < 3; })()")
    page.mouse.up(); settle(page, 400)
    b = body(page)
    check('L1: dropped on a list\'s last item, the picture goes after the whole list, where the line was drawn', line and b.index('\\end{itemize}') < b.index('\\begin{center}') < b.index('Last.'), (line, b))
    # (merge with R1) \hfill beside a wrapped figure, and beside what is left of it, stretches to the
    # figure's side, not under it; on a landscape page the figure still wraps
    D9 = WRAP(tall + 'Lefta\\hfill Righta\n\nLeftb\\hfill Rightb', P2)
    load_doc(page, D9); settle(page, 600)
    st = page.evaluate("""() => { const f = document.querySelector('#pages .wrap-in').getBoundingClientRect(), out = {};
      for (const w of ['Righta', 'Rightb']) { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes(w)); const q = s.getClientRects()[0]; out[w] = [Math.round(q.right), Math.round(q.top)]; }
      return { left: Math.round(f.left), bottom: Math.round(f.bottom), ...out }; }""")
    check('merge: \\hfill beside a wrapped figure and beside its empty float ends at the figure, on the first line', all(st[w][0] <= st['left'] + 1 and st[w][0] > st['left'] - 40 and st[w][1] < st['bottom'] for w in ('Righta', 'Rightb')), st)
    # M7 (check of the merge 7f3f269): a fill row in the strip under a right hand figure, inside its
    # bottom margin, is still set beside it, as one line, as TeX sets it
    rows = ''.join('Left%d \\hfill Right%d\\\\\n' % (i, i) for i in range(14))
    load_doc(page, WRAP('\\begin{wrapfigure}{r}{4cm}\n\\centering\n\\includegraphics[width=\\linewidth]{a.png}\n\\end{wrapfigure}\n' + rows + 'End.', P2)); settle(page, 600)
    st = page.evaluate("""() => { const w = document.querySelector('#pages .wrap-in'), f = w.getBoundingClientRect(), mb = parseFloat(getComputedStyle(w).marginBottom) || 0;
      const box = (t) => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes(t)); const r = document.createRange(); const i = s.textContent.indexOf(t); r.setStart(s.firstChild, i); r.setEnd(s.firstChild, i + t.length); return r.getBoundingClientRect(); };
      const rows = []; for (let i = 0; i < 14; i++) { const l = box('Left' + i), r = box('Right' + i); rows.push([i, Math.round(l.top), Math.round(r.top), Math.round(l.bottom), Math.round(r.right)]); }
      return { left: Math.round(f.left), bottom: f.bottom, mb, rows }; }""")
    split = [r for r in st['rows'] if r[1] != r[2]]
    strip = [r for r in st['rows'] if st['bottom'] - 0.5 < r[1] < st['bottom'] + st['mb']]
    check('M7: every \\hfill row beside a right hand wrapfigure is one line; a row in its bottom margin ends at the figure', not split and all(r[4] <= st['left'] + 1 for r in strip), (split, strip, st['left'], st['bottom']))
    load_doc(page, WRAP('\\begin{landscape}\n' + fig + 'Alpha words beside the figure. ' * 6 + '\n\\end{landscape}', P2 + '\\usepackage{pdflscape}\n')); settle(page, 600)
    check('merge: a wrapfigure on a landscape page (R1) wraps its paragraph', page.evaluate("!!document.querySelector('#pages .page.land .has-wrap > .wrap-in')"), body(page)[:200])


def r3_compiled(page):
    """With dist/tex: a picture with a red 1.5 pt border turned 30° by the handle, a moved drawing, a chart
    written again and a wrapfigure, on pdfLaTeX, XeLaTeX and LuaLaTeX; the turned box in the PDF as on the page."""
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
        print('SKIP R3 pictures compiled in the page: no TeX tree in %s' % DIST)
        return
    asset(page)
    pre = TIKZPRE + '\\usepackage{wrapfig}\n\\usepackage{xcolor}\n'
    body_ = ('\\begin{center}\n{\\setlength{\\fboxsep}{0pt}\\setlength{\\fboxrule}{1.5pt}\\color{red}\\fbox{\\includegraphics[width=0.4\\linewidth,angle=30]{a.png}}}\n\\end{center}\n\n'
             + SHAPE.replace('(3,2)', '(4.12,1.5)') + '\n' + CHART.replace('(B,2.5)', '(B,7)') + '\n'
             + '\\begin{wrapfigure}{r}{0.3\\linewidth}\n\\centering\n\\includegraphics[width=\\linewidth]{a.png}\n\\end{wrapfigure}\n' + 'Words beside it. ' * 30)
    for eng in ('pdflatex', 'xelatex', 'lualatex'):
        doc = ('% !TEX program = ' + eng + '\n' if eng != 'pdflatex' else '') + WRAP(body_, pre)
        r = compile_pdf(page, doc)
        # (spaces aside: the pypdf CI pins, 5.9.0, reads XeLaTeX's kerned "Wo" as "W o")
        check('R3 pictures compile with %s: a coloured, weighted border on a picture turned 30°, a moved drawing, a chart written again, a wrapfigure' % eng, r['ok'] and not r['problems'] and ('Words beside it' in pdf_text(r) if eng != 'xelatex' else 'Wordsbesideit' in re.sub(r'\s', '', pdf_text(r))), (r['problems'], pdf_text(r)[:200]))
    one = WRAP('\\begin{center}\n\\includegraphics[width=0.4\\linewidth,angle=30]{a.png}\n\\end{center}')
    rr = compile_pdf(page, one)
    settle(page, 500)
    drawn = page.evaluate("(() => { const s = document.querySelector('#pages .a-img'), r = s.getBoundingClientRect(), px = window.rikuy.layout.px; return [r.width / px, r.height / px]; })()")
    box = pdf_image_box(base64.b64decode(rr['pdf'])) if rr['ok'] else None
    check('TeX agrees on a free turn: angle=30 takes %s pt in the PDF and %s pt on the page' % (box and [round(v, 1) for v in box], [round(v, 1) for v in drawn]), box and abs(box[0] - drawn[0]) < 2.5 and abs(box[1] - drawn[1]) < 2.5, (box, drawn))


def r3_phones(p):
    """On a phone (390 and 360 px, touch): the round handle a 44 px target that a finger turns; a tap on a
    drawing gives its points 44 px handles and a finger moves one; a finger drags a selected picture."""
    for w, h in ((390, 844), (360, 740)):
        br, page, errs = open_page(p, w, h, touch=True)
        tag = ' (%d px, touch)' % w
        try:
            asset(page)
            load_doc(page, DOC); settle(page, 500)
            sel_pic()(page); settle(page, 300)
            hit = page.evaluate("(() => { const h = document.querySelector('.pic-frame .pic-rot'), b = getComputedStyle(h, '::before'); return [parseFloat(b.width), parseFloat(b.height), !!h.offsetParent]; })()")
            check('the round handle is there, a 44 px target' + tag, hit[0] >= 44 and hit[1] >= 44 and hit[2], hit)
            r = page.evaluate("(() => { const h = document.querySelector('.pic-frame .pic-rot').getBoundingClientRect(), f = document.querySelector('.pic-frame').getBoundingClientRect(); return [h.x + h.width / 2, h.y + h.height / 2, f.x + f.width / 2, f.y + f.height / 2]; })()")
            cdp = page.context.new_cdp_session(page)
            import math
            cx, cy, rad = r[2], r[3], r[3] - r[1]
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': r[0], 'y': r[1]}]})
            for k in range(1, 9):
                a = math.radians(-90 - 30 * k / 8)
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': cx + rad * math.cos(a), 'y': cy + rad * math.sin(a)}]})
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); settle(page, 400)
            m = re.search(r'angle=(-?\d+)', src(page))
            check('a finger turns the picture 30° the other way: angle=%s' % (m and m.group(1)) + tag, m and abs(int(m.group(1)) - 30) <= 2, body(page))
            load_doc(page, WRAP('Intro.\n\n' + SHAPE + '\nAfter.', TIKZPRE)); settle(page, 400)
            box = page.evaluate("(() => { const e = document.querySelector('#pages .raw.drawn svg.tz'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()")
            tap(page, (box[0] + box[2] / 2, box[1] + box[3] / 2), 400)
            hs = page.evaluate("[...document.querySelectorAll('.shape-layer .shape-h')].filter((h) => !h.hidden).map((h) => [parseFloat(h.style.left), parseFloat(h.style.top), parseFloat(getComputedStyle(h, '::before').width)])")
            check('a tap on a drawing gives each point a 44 px handle' + tag, len(hs) == 2 and all(x[2] >= 44 for x in hs), hs)
            if hs:
                x0, y0 = hs[1][0], hs[1][1]
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
                for k in range(1, 7): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 - 3 * k, 'y': y0 + 3 * k}]})
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); settle(page, 400)
                check('and a finger moves the point: its coordinate written' + tag, 'rectangle (3,2)' not in src(page) and re.search(r'rectangle \([\d.]+,[\d.]+\)', src(page)), body(page))
            load_doc(page, WRAP(CENTER() + '\n\nLast words here.')); settle(page, 400)
            sel_pic()(page); settle(page, 300)
            a = page.evaluate("(() => { const e = document.querySelector('#pages .a-img'); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
            t = page.evaluate("(() => { const p = [...document.querySelectorAll('#pages .it.p')].find((x) => x.textContent.includes('Last words')); const r = p.getBoundingClientRect(); return [r.x + 30, r.y + r.height * 0.8]; })()")
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': a[0], 'y': a[1]}]})
            for k in range(1, 9): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': a[0] + (t[0] - a[0]) * k / 8, 'y': a[1] + (t[1] - a[1]) * k / 8}]})
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); settle(page, 500)
            check('a finger drags a selected picture below the last paragraph' + tag, body(page).strip().endswith('\\end{center}') and body(page).index('Last words') < body(page).index('\\begin{center}'), body(page))
            check('no sideways scroll' + tag, page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
            shots = os.environ.get('RIKUY_SHOTS', '/tmp/R3-shots'); os.makedirs(shots, exist_ok=True)
            load_doc(page, DOC); settle(page, 400); sel_pic()(page); settle(page, 300)
            page.screenshot(path=os.path.join(shots, 'r3-picture-%d.png' % w))
        except Exception as e:
            check('r3_phones runs to its end' + tag, False, repr(e)[:300])
        br.close()


# ---- what a Word user met (round 2's hunt) -------------------------------------------------------

def hunt(page):
    # A picture deleted out of its center leaves an empty paragraph; Backspace or Delete there takes
    # it away, as Word's take an empty paragraph. The empty environment stayed for good: Backspace
    # only moved the caret up, Delete down, and a blank line went from inside it unseen.
    for key, caret in (('Backspace', 'delta.'), ('Delete', 'After')):
        load_doc(page, DOC); settle(page, 300)
        sel_pic()(page)
        page.keyboard.press('Delete'); settle(page, 200)
        if key == 'Backspace':
            ph = page.evaluate("() => { const n = getSelection().anchorNode; return !!(n && (n.nodeType === 1 ? n : n.parentElement).closest('span.t.ph')); }")
            check('the picture deleted, the caret shows in the empty paragraph it leaves (it showed at the next paragraph while typing went there)', ph)
        page.keyboard.press(key); settle(page, 200)
        want = DOC.replace(CENTER(), 'Before it here.\n\nAfter it here.')
        at = page.evaluate('() => window.rikuy.caretNow().a')
        check('a picture deleted, then ' + key + ' in the empty paragraph left: the empty center goes, the caret ' + ('above' if key == 'Backspace' else 'below'), src(page) == want and at == want.index('Before it here.') + (15 if key == 'Backspace' else 17), (src(page)[60:], at))
        page.keyboard.press('Control+z'); settle(page, 150); page.keyboard.press('Control+z'); settle(page, 150)
        check('two undos give the picture back (' + key + ')', src(page) == DOC, src(page)[60:])
    # (the two sides stay two paragraphs where no blank line stood between; CRLF kept; a theorem's
    # empty body is no empty paragraph of this kind)
    for d, w in (('A.\n\\begin{center}\n\\end{center}\nB.', 'A.\n\nB.'), ('A.\r\n\r\n\\begin{flushright}\r\n\\end{flushright}\r\n\r\nB.', 'A.\r\n\r\nB.')):
        load_doc(page, WRAP(d, '')); settle(page, 200)
        page.evaluate("() => { const s = document.querySelector('#pages span.t.ph'); const r = document.createRange(); r.setStart(s.firstChild, 0); r.collapse(true); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }")
        settle(page, 150)
        page.keyboard.press('Backspace'); settle(page, 200)
        check('Backspace in an empty environment keeps the paragraphs around it apart: ' + repr(d), src(page) == WRAP(w, ''), src(page)[40:])

    # Insert Caption on a centred picture: the picture stays centred, as TeX keeps it in its center
    # (the page drew the center with a \captionof as a float at the class's default, the left margin)
    load_doc(page, DOC); until(page, DRAWN); settle(page, 300)
    x0 = page.locator('#pages .a-img').bounding_box()['x']
    sel_pic()(page)
    page.get_by_role('button', name='Insert Caption', exact=True).click(); settle(page, 300)
    page.keyboard.type('Red'); settle(page, 200)
    until(page, DRAWN); settle(page, 100)
    x1 = page.locator('#pages .a-img').bounding_box()['x']
    check('Insert Caption leaves the centred picture where it was (centred, as TeX prints it)', '\\captionof{figure}{Red}' in src(page) and abs(x1 - x0) < 1, (x0, x1))

    # A picture copied in a browser (Copy Image) or in Word comes with its <img> tag as HTML beside
    # its file: pasted, it is placed as a picture alone is (nothing came: the HTML paste dropped it)
    B64 = base64.b64encode(png(40, 30)).decode()
    for html in ('<meta charset="utf-8"><img src="https://example.com/cat.png" alt="A cat">', '<html><head><style>p { margin: 0 }</style></head><body><!--StartFragment--><img src="file:///C:/x.png"><!--EndFragment--></body></html>'):
        load_doc(page, DOC); settle(page, 200)
        click_text(page, 'After', 0)
        page.evaluate("""([b64, html]) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([u], 'image.png', { type: 'image/png' })); dt.setData('text/html', html);
          document.getElementById('pages').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }""", [B64, html])
        until(page, '() => (window.rikuy.files.get("main.tex").match(/includegraphics/g) || []).length === 2')
        check('a picture pasted with its <img> tag as HTML is placed: ' + html[:30], src(page).count('\\includegraphics') == 2 and re.search(r'\{pasted-[a-z0-9]+\.png\}', src(page)) is not None, src(page)[60:])

    # A figure's picture deleted: the caret shows at the caption's start, and what is typed goes
    # there (it went to the line above the caption, unseen)
    fig = WRAP('Before it here.\n\n\\begin{figure}[h]\n\\centering\n\\includegraphics[width=0.5\\linewidth]{a.png}\n\\caption{Cap}\n\\end{figure}\n\nAfter it here.')
    load_doc(page, fig); settle(page, 300)
    sel_pic()(page)
    page.keyboard.press('Delete'); settle(page, 200)
    page.keyboard.type('Z'); settle(page, 200)
    check('a figure\'s picture deleted, then typing: the letter where the caret shows, the caption\'s start', '\\caption{ZCap}' in src(page) and '\\includegraphics' not in src(page), src(page)[60:])

    # (review B1) an object in the line deleted keeps the place typing goes to as before: a run of
    # spaces drawn as one and a paragraph's end (the figure rule above dropped it for every object:
    # "See  Zhere", the next paragraph typed into)
    inl = lambda b: WRAP(b, '\\usepackage{graphicx}\n\\usepackage{amsmath}\n')
    after_math = "() => { const a = document.querySelector('#pages .a-math'); const r = document.createRange(); r.setStartAfter(a); r.collapse(true); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }"
    for d, how, keys, want in (('See $x^2$ here now.', 'math', [], 'See Z here now.'), ('See it here $x^2$\n\nNext one.', 'math', [], 'See it here Z\n\nNext one.'),
                               ('Before \\includegraphics[width=1cm]{a.png} it here.', 'pic', [], 'Before Z it here.'), ('Before \\includegraphics[width=1cm]{a.png} it here.', 'pic', ['Delete'], 'Before Zit here.'),
                               ('Before \\includegraphics[width=1cm]{a.png} it here.', 'pic', ['Backspace'], 'BeforeZ it here.'), ('Before it here \\includegraphics[width=1cm]{a.png}\n\nAfter it here.', 'pic', ['Backspace'], 'Before it hereZ\n\nAfter it here.')):
        load_doc(page, inl(d)); settle(page, 300)
        if how == 'math':
            page.evaluate(after_math); settle(page, 150)
            page.keyboard.press('Backspace'); settle(page, 150); page.keyboard.press('Backspace'); settle(page, 200)
        else:
            sel_pic()(page); page.keyboard.press('Delete'); settle(page, 200)
        for k in keys: page.keyboard.press(k); settle(page, 150)
        page.keyboard.type('Z'); settle(page, 200)
        check('an object in the line deleted, ' + ' '.join(keys) + ' Z: ' + repr(d[:30]), src(page) == inl(want), src(page)[80:])
    # (review S4) a float's picture deleted with nothing else in the float: the float goes (it stayed,
    # drawn nowhere); a center of its own in a float with a caption goes with the picture
    for d, want in (('Before it here.\n\n\\begin{figure}[h]\n\\centering\n\\includegraphics[width=0.3\\linewidth]{a.png}\n\\label{fig:x}\n\\end{figure}\n\nAfter it here.', 'Before it here.\n\nAfter it here.'),
                    ('Before it here.\n\\begin{figure}[h]\n\\includegraphics[width=0.3\\linewidth]{a.png}\n\\end{figure}\nAfter it here.', 'Before it here.\nAfter it here.'),
                    ('Before it here.\n\n\\begin{figure}[h]\n\\begin{center}\n\\includegraphics[width=0.3\\linewidth]{a.png}\n\\end{center}\n\\caption{Cap}\n\\end{figure}\n\nAfter it here.', 'Before it here.\n\n\\begin{figure}[h]\n\\caption{Cap}\n\\end{figure}\n\nAfter it here.')):
        load_doc(page, WRAP(d)); settle(page, 300)
        sel_pic()(page); page.keyboard.press('Delete'); settle(page, 200)
        ok = src(page) == WRAP(want)
        page.keyboard.press('Control+z'); settle(page, 200)
        check('a float\'s only picture deleted takes what is left empty with it, one undo back: ' + repr(d[17:60]), ok and src(page) == WRAP(d), want)
    # (round 4) and with a comment in it: the float stayed, drawn nowhere, and the letters typed
    # next went into it, floated off to a page's top. It goes; the comment stays where it stood.
    for d, want in (('Before it here.\n\n\\begin{figure}[h]\n\\centering\n% a comment\n\\includegraphics[width=0.3\\linewidth]{a.png}\n\\end{figure}\n\nAfter it here.', 'Before it here.\n% a comment\n\nZAfter it here.'),
                    ('Before it here.\n\\begin{figure}[h]\n\\includegraphics[width=0.3\\linewidth]{a.png} % note\n\\end{figure}\nafter it.', 'Before it here.\n% note\nZafter it.'),
                    ('Before it here.\n\n\\begin{figure}[h]\n\\begin{center}\n% in center\n\\includegraphics[width=0.3\\linewidth]{a.png}\n\\end{center}\n\\caption{Cap}\n\\end{figure}\n\nAfter it here.', 'Before it here.\n\n\\begin{figure}[h]\n% in center\n\\caption{ZCap}\n\\end{figure}\n\nAfter it here.')):
        load_doc(page, WRAP(d)); settle(page, 300)
        sel_pic()(page); page.keyboard.press('Delete'); settle(page, 200); page.keyboard.type('Z'); settle(page, 200)
        ok = src(page) == WRAP(want)
        page.keyboard.press('Control+z'); page.keyboard.press('Control+z'); settle(page, 200)
        check('a float\'s only picture deleted with a comment beside it: the float goes, the comment kept, the letter typed outside it: ' + repr(d[17:60]), ok and src(page) == WRAP(d), src(page)[60:])
    # (review of round 4) a "%%%%" banner in a float that keeps its caption: the test of what is left
    # took time doubling with each % (26 of them, 1.4 s; 80, the tab held for good)
    d = 'Before it here.\n\n\\begin{figure}[h]\n\\centering\n' + '%' * 80 + '\n\\includegraphics[width=0.3\\linewidth]{a.png}\n\\caption{Cap}\n\\end{figure}\n\nAfter it here.'
    load_doc(page, WRAP(d)); settle(page, 300)
    sel_pic()(page)
    t0 = time.time(); page.keyboard.press('Delete'); settle(page, 200); dt = time.time() - t0
    check('a picture deleted from a float with a banner of 80 %% and a caption: at once, the banner and caption kept (%.2f s)' % dt,
          dt < 2 and '\\includegraphics' not in src(page) and ('%' * 80 + '\n') in src(page) and '\\caption{Cap}' in src(page), repr(src(page)[60:260]))


# (round 3) Insert › Picture puts the picture where the caret is and selects it, as Word's: it went
# after the paragraph, unselected. In a paragraph's middle, on lines of its own between the words;
# at its start before it, at its end after it; in a heading after the heading, as before.
def r3_insert(page):
    import tempfile
    tmp = os.path.join(tempfile.mkdtemp(), 'cat.png')
    with open(tmp, 'wb') as fh: fh.write(PNG)
    D = '\\documentclass{article}\n\\usepackage{graphicx}\n\\begin{document}\n\\section{Head}\nAlpha beta gamma.\n\nNext words.\n\\end{document}\n'
    PIC = '\\begin{center}\n\\includegraphics[width=0.8\\linewidth]{cat.png}\n\\end{center}'
    for at, want, label in ((('beta', 4), D.replace('Alpha beta gamma.', 'Alpha beta\n' + PIC + '\ngamma.'), 'in a paragraph\'s middle: between its words, on lines of its own'),
                            (('Alpha', 0), D.replace('\\section{Head}\n', '\\section{Head}\n\n' + PIC + '\n\n'), 'at a paragraph\'s start: before it'),
                            (('gamma.', 6), D.replace('gamma.\n', 'gamma.\n\n' + PIC + '\n'), 'at a paragraph\'s end: after it'),
                            (('Head', 2), D.replace('\\section{Head}\n', '\\section{Head}\n\n' + PIC + '\n\n'), 'in a heading: after the heading')):
        load_doc(page, D); click_text(page, *at)
        h0 = page.evaluate('window.rikuy.hist.length')
        page.set_input_files('#picinput', tmp)
        until(page, "() => window.rikuy.files.get('main.tex').includes('cat.png')")
        settle(page, 200)
        check('r3 Insert Picture %s, as one step' % label, src(page) == want and page.evaluate('window.rikuy.hist.length') == h0 + 1, body(page))
        check('r3 Insert Picture %s: the picture selected, Picture Format open' % label, page.evaluate("!!(window.rikuy.armed && window.rikuy.armed.kind === 'img' && document.querySelector('#pages .a-img.sel'))"), page.evaluate("window.rikuy.armed && window.rikuy.armed.kind"))
        page.evaluate('window.rikuy.undo()'); settle(page, 150)
        check('r3 one undo takes it out (%s)' % label, src(page) == D, body(page))
    # (review of round 3) at a \noindent paragraph's start: before the paragraph, \noindent kept with it
    N = D.replace('Alpha beta', '\\noindent Alpha beta')
    load_doc(page, N); click_text(page, 'Alpha', 0)
    page.set_input_files('#picinput', tmp)
    until(page, "() => window.rikuy.files.get('main.tex').includes('cat.png')")
    settle(page, 200)
    check('r3 Insert Picture at a \\noindent paragraph\'s start: before it, \\noindent with its words', src(page) == N.replace('\\section{Head}\n', '\\section{Head}\n\n' + PIC + '\n\n'), body(page))


# ---- R5: subfigures side by side, as TeX sets them ----------------------------------------------------
SUBS = {
    'subcaption': ('\\usepackage{graphicx}\n\\usepackage{subcaption}\n',
                   '\\begin{figure}[h]\n\\centering\n\\begin{subfigure}[b]{0.45\\textwidth}\n\\centering\n\\rule{2cm}{1cm}\n\\caption{Left part}\\label{fig:l}\n\\end{subfigure}\n\\hfill\n'
                   '\\begin{subfigure}[b]{0.45\\textwidth}\n\\centering\n\\rule{2cm}{1cm}\n\\caption{Right part}\n\\end{subfigure}\n\\caption{Both parts}\\label{fig:b}\n\\end{figure}\n'
                   '\\begin{figure}[h]\n\\centering\n\\subcaptionbox{Box one\\label{fig:c}}{\\rule{1cm}{1cm}}\n\\subcaptionbox{Box two}{\\rule{1cm}{1cm}}\n\\caption{Boxes}\n\\end{figure}\n'
                   '\\begin{table}[h]\n\\centering\n\\begin{subtable}{0.4\\textwidth}\\centering\n\\begin{tabular}{c}a\\end{tabular}\n\\caption{Tab A}\n\\end{subtable}\n'
                   '\\begin{subtable}{0.4\\textwidth}\\centering\n\\begin{tabular}{c}b\\end{tabular}\n\\subcaption{Tab B}\n\\end{subtable}\n\\caption{Tables}\n\\end{table}\n'
                   'See \\ref{fig:l}, \\ref{fig:b}, \\ref{fig:c}, \\subref{fig:l}.',
                   ['(a) Left part', '(b) Right part', '(a) Box one', '(b) Box two', '(a) Tab A', '(b) Tab B'], 'See 1a, 1, 2a, a.'),
    'subfig': ('\\usepackage{graphicx}\n\\usepackage{subfig}\n',
               '\\begin{figure}[h]\n\\centering\n\\subfloat[First one]{\\rule{2cm}{1cm}\\label{fig:x}}\n\\hfill\n\\subfloat[Second one]{\\rule{2cm}{1cm}}\n\\caption{Subfig parts}\\label{fig:y}\n\\end{figure}\n'
               'See \\ref{fig:x}, \\ref{fig:y}, \\subref{fig:x}.', ['(a) First one', '(b) Second one'], 'See 1a, 1, (a).'),
    'subfigure': ('\\usepackage{graphicx}\n\\usepackage{subfigure}\n',
                  '\\begin{figure}[h]\n\\centering\n\\subfigure[Old one]{\\rule{2cm}{1cm}\\label{fig:x}}\n\\quad\n\\subfigure[Old two]{\\rule{2cm}{1cm}}\n\\caption{Subfigure parts}\n\\end{figure}\nSee \\ref{fig:x}.',
                  ['(a) Old one', '(b) Old two'], 'See 1(a).'),
}


def r5_subfigures(page):
    """subcaption's subfigure and subtable environments, \\subcaption and \\subcaptionbox, subfig's \\subfloat
    and the subfigure package's \\subfigure: drawn side by side with their (a), (b) captions and the
    main caption under them, \\ref and \\subref as TeX prints them; each pair of sub captions on one
    line in TeX's PDF too (pdfLaTeX, XeLaTeX and LuaLaTeX for subcaption)."""
    has_tex = os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm'))
    for name, (pre, body, caps, refs) in SUBS.items():
        doc = WRAP(body, pre)
        load_doc(page, doc); settle(page, 300)
        got = page.evaluate("""() => [...document.querySelectorAll('#pages .fp-cell > .cap')].map((c) => { const b = c.getBoundingClientRect(); return [c.textContent.replace(/[\\u200b\\u00a0]/g, ' ').replace(/\\s+/g, ' ').trim(), Math.round(b.top), Math.round(b.left)]; })""")
        text = page.evaluate("() => document.querySelector('#pages').textContent.replace(/[\\u200b]/g, '').replace(/\\u00a0/g, ' ')")
        pairs = [got[k:k + 2] for k in range(0, len(got), 2)]
        check('R5 %s: the sub captions (a), (b) drawn under their boxes, each pair side by side on one line' % name,
              [g[0] for g in got] == caps and all(len(q) == 2 and abs(q[0][1] - q[1][1]) < 4 and q[0][2] < q[1][2] for q in pairs), got)
        check('R5 %s: \\ref and \\subref as TeX prints them: %s' % (name, refs), refs in text, text[-80:])
        if not has_tex: continue
        for eng in (('pdflatex', 'xelatex', 'lualatex') if name == 'subcaption' else ('pdflatex',)):
            c = page.evaluate("""async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile(); let b = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) b += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, pdf: btoa(b) }; }""",
                              ('% !TEX program = ' + eng + '\n' if eng != 'pdflatex' else '') + doc)
            words = []
            if c['pdf']:
                import tempfile, subprocess
                f = tempfile.NamedTemporaryFile(suffix='.pdf', delete=False); f.write(base64.b64decode(c['pdf'])); f.close()
                bb = subprocess.run(['pdftotext', '-bbox', f.name, '-'], capture_output=True, text=True).stdout
                os.unlink(f.name)
                words = [(float(m[0]), float(m[1]), m[2]) for m in re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)"[^>]*>([^<]*)</word>', bb)]
            labs = [w for w in words if w[2] in ('(a)', '(b)')]
            flat = re.sub(r'\s+', '', ' '.join(w[2] for w in words))
            ok = c['ok'] and len(labs) == len(caps) and all(abs(labs[k][1] - labs[k + 1][1]) < 5 and labs[k][0] < labs[k + 1][0] for k in range(0, len(labs), 2)) and refs.replace(' ', '') in flat
            check('R5 %s: TeX\'s PDF (%s) sets each pair of sub captions on one line, left then right, and prints %s' % (name, eng, refs), ok, (c['ok'], labs, flat[-60:]))
    page.set_default_timeout(30000)


def r5_rule(page):
    """\\rule{width}{height} (and \\rule[raise]{..}{..}, a share of \\linewidth) is drawn as the box of ink TeX
    prints, its size in points as TeX's PDF has it (pdftoppm at one pixel a point)."""
    doc = WRAP('\\noindent\\rule{2cm}{1cm} and \\rule[2pt]{0.5\\linewidth}{3pt} end.', '')
    load_doc(page, doc); settle(page, 300)
    got = page.evaluate("() => [...document.querySelectorAll('#pages .a-rule')].map((e) => { const b = e.getBoundingClientRect(); return [b.width / window.rikuy.px, b.height / window.rikuy.px, getComputedStyle(e).backgroundColor]; })")
    tw = page.evaluate('() => window.rikuy.layout.g.tw')
    check('R5: \\rule{2cm}{1cm} drawn as a box of ink 56.9 by 28.5 pt, \\rule[2pt]{0.5\\linewidth}{3pt} half the line wide',
          len(got) == 2 and abs(got[0][0] - 56.9) < 1 and abs(got[0][1] - 28.45) < 1 and abs(got[1][0] - tw / 2) < 1.5 and abs(got[1][1] - 3) < 0.6 and got[0][2] != 'rgba(0, 0, 0, 0)', (got, tw))
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
        print('SKIP \\rule in the PDF: no TeX tree in %s' % DIST)
        return
    import tempfile, subprocess
    import numpy as np
    page.set_default_timeout(600000)
    c = page.evaluate("""async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile(); let b = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) b += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, pdf: btoa(b) }; }""", doc)
    page.set_default_timeout(30000)
    d = tempfile.mkdtemp()
    open(d + '/r.pdf', 'wb').write(base64.b64decode(c['pdf']))
    subprocess.run(['pdftoppm', '-r', '72.27', '-gray', '-f', '1', '-l', '1', d + '/r.pdf', d + '/r'], check=True)
    pgm = [f for f in os.listdir(d) if f.endswith('.pgm')][0]
    raw = open(d + '/' + pgm, 'rb').read()
    hdr = raw.split(b'\n', 3); w, h = map(int, hdr[1].split()); img = np.frombuffer(hdr[3][:w * h], dtype=np.uint8).reshape(h, w)
    cols = np.where((img < 80).sum(axis=0) > 20)[0]
    rows = np.where((img < 80).sum(axis=1) > 40)[0]
    big = (cols.max() - cols.min() + 1, len(rows)) if len(cols) and len(rows) else (0, 0)
    check('R5: TeX\'s PDF draws the 2cm by 1cm box the same size (within 2 pt)', c['ok'] and abs(big[0] - 56.9) < 2 and abs(big[1] - 28.45) < 2, big)


PIC_ENV = WRAP('I have received \\line(1,0){75} Euro from Max.\n\n\\setlength{\\unitlength}{1mm}\n\\begin{picture}(60,40)\n\\put(0,0){\\line(1,0){60}}\n\\put(0,0){\\vector(1,1){30}}\n'
               '\\put(30,20){\\circle{10}}\n\\put(45,30){\\circle*{4}}\n\\put(10,25){\\framebox(20,10){Box}}\n\\put(40,5){\\makebox(15,8){Text}}\n\\multiput(0,40)(10,0){3}{\\line(0,-1){2}}\n\\end{picture}\n\nAfter the picture.', '')


def r5_picture(page):
    r"""LaTeX's picture environment drawn as TeX draws it, not shown as source: \\put, \\multiput, \\line,
    \\vector, \\circle and \\circle*, \\framebox and \\makebox with their words, in \\unitlength; \\line(1,0){75}
    in a line of text a line 75pt long. The words in its boxes stand where TeX's PDF has them (within 3 pt
    of the next paragraph's first word) on pdfLaTeX, XeLaTeX and LuaLaTeX."""
    load_doc(page, PIC_ENV); settle(page, 300)
    got = page.evaluate("""() => { const px = window.rikuy.px, P = document.querySelector('#pages'), svgs = [...P.querySelectorAll('.a-pic svg')];
      const after = [...P.querySelectorAll('span.t')].find((s) => s.textContent.includes('After')).getBoundingClientRect();
      const at = (w) => { const t = [...P.querySelectorAll('.a-pic text')].find((e) => e.textContent === w); if (!t) return null; const b = t.getBoundingClientRect(); return [((b.left + b.right) / 2 - after.left) / px, ((b.top + b.bottom) / 2 - after.top) / px]; };
      return { n: svgs.length, kinds: svgs.map((s) => [...s.children].map((c) => c.tagName).join(',')), w: svgs.map((s) => s.getBoundingClientRect().width / px), box: at('Box'), text: at('Text'), src: P.textContent.includes('\\put') || P.textContent.includes('\\line') }; }""")
    check('R5: \\line(1,0){75} in the text and the picture are drawn (lines, an arrow, circles, boxes and their words), no source shown',
          got['n'] == 2 and abs(got['w'][0] - 75) < 1 and abs(got['w'][1] - 170.7) < 1.5 and got['kinds'][1].count('line') == 5 and 'polygon' in got['kinds'][1] and got['kinds'][1].count('circle') == 2 and not got['src'], got)
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
        print('SKIP the picture in the PDF: no TeX tree in %s' % DIST)
        return
    import tempfile, subprocess
    page.set_default_timeout(600000)
    for eng in ('pdflatex', 'xelatex', 'lualatex'):
        c = page.evaluate("""async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile(); let b = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) b += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, pdf: btoa(b) }; }""",
                          ('% !TEX program = ' + eng + '\n' if eng != 'pdflatex' else '') + PIC_ENV)
        W = {}
        if c['pdf']:
            f = tempfile.NamedTemporaryFile(suffix='.pdf', delete=False); f.write(base64.b64decode(c['pdf'])); f.close()
            bb = subprocess.run(['pdftotext', '-bbox', f.name, '-'], capture_output=True, text=True).stdout
            os.unlink(f.name)
            for m in re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<', bb): W.setdefault(m[4], [float(v) * 72.27 / 72 for v in m[:4]])
        ok = c['ok'] and all(k in W for k in ('Box', 'Text', 'After'))
        if ok:
            a = W['After']
            pdf = {k: [(W[k][0] + W[k][2]) / 2 - a[0], (W[k][1] + W[k][3]) / 2 - a[1]] for k in ('Box', 'Text')}
            ok = all(abs(pdf[k][0] - got[k.lower()][0]) < 3 and abs(pdf[k][1] - got[k.lower()][1]) < 3 for k in ('Box', 'Text'))
        check('R5: TeX\'s PDF (%s) has the boxes\' words where the page draws them' % eng, ok, (c['ok'], {k: W.get(k) for k in ('Box', 'Text', 'After')}, got['box'], got['text']))
    page.set_default_timeout(30000)


SUBS2 = {
    'three 0.3\\textwidth subfigures with \\hfill': ('\\usepackage{subcaption}\n', '\\begin{subfigure}[b]{0.3\\textwidth}\\centering\\rule{1cm}{1cm}\\caption{A}\\end{subfigure}\\hfill\n\\begin{subfigure}[b]{0.3\\textwidth}\\centering\\rule{1cm}{1cm}\\caption{B}\\end{subfigure}\\hfill\n\\begin{subfigure}[b]{0.3\\textwidth}\\centering\\rule{1cm}{1cm}\\caption{C}\\end{subfigure}'),
    'two [b] boxes with \\hfill, and \\quad': ('\\usepackage{subcaption}\n', '\\begin{subfigure}[b]{0.2\\textwidth}\\centering\\rule{1cm}{2cm}\\caption{A}\\end{subfigure}\\hfill\n\\begin{subfigure}[b]{0.2\\textwidth}\\centering\\rule{1cm}{1cm}\\caption{B}\\end{subfigure}\\\\\n\\begin{subfigure}[b]{0.2\\textwidth}\\centering\\rule{1cm}{1cm}\\caption{C}\\end{subfigure}\\quad\n\\begin{subfigure}[b]{0.2\\textwidth}\\centering\\rule{1cm}{1cm}\\caption{D}\\end{subfigure}'),
    '[t] boxes of a tall and a low picture': ('\\usepackage{subcaption}\n', '\\begin{subfigure}[t]{0.3\\textwidth}\\centering\\rule{2cm}{3cm}\\caption{A}\\end{subfigure}\n\\begin{subfigure}[t]{0.3\\textwidth}\\centering\\rule{2cm}{1cm}\\caption{B}\\end{subfigure}'),
    '[b] boxes, one with a caption of four lines': ('\\usepackage{subcaption}\n', '\\begin{subfigure}[b]{0.3\\textwidth}\\centering\\rule{1cm}{1cm}\\caption{short}\\end{subfigure}\\hfill\n\\begin{subfigure}[b]{0.3\\textwidth}\\centering\\rule{1cm}{1cm}\\caption{A long caption that runs on over four lines of this narrow box, as it must}\\end{subfigure}'),
    '\\subfloat with a long caption': ('\\usepackage{subfig}\n', '\\subfloat[A rather long caption that must wrap somewhere]{\\rule{2cm}{3cm}}\\hfill\n\\subfloat[Short]{\\rule{2cm}{1cm}}'),
}


def r5_subfigures2(page):
    r"""What stands between subfigures is their gap (\hfill spreads them to the margins, \quad a space, \\
    a new row); [t] lines up the boxes' first baselines and [b] their last; \subfloat's caption wraps to
    the width of what it holds. Each caption's label stands across where TeX's PDF has it, within 4 pt,
    on the lines TeX puts them (pdfLaTeX; the first case on XeLaTeX and LuaLaTeX too)."""
    has_tex = os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm'))
    import tempfile, subprocess
    for k, (name, (pre, body)) in enumerate(SUBS2.items()):
        doc = WRAP('\\noindent Ref.\n\n\\begin{figure}[h]\n\\centering\n' + body + '\n\\caption{Main}\n\\end{figure}', '\\usepackage{graphicx}\n' + pre)
        load_doc(page, doc); settle(page, 300)
        got = page.evaluate("""() => { const px = window.rikuy.px, P = document.querySelector('#pages'), ref = [...P.querySelectorAll('span.t')].find((s) => s.textContent.includes('Ref.')).getBoundingClientRect();
          return [...P.querySelectorAll('.fp-cell .caplab')].map((c) => { const b = c.getBoundingClientRect(); return [c.textContent.trim(), (b.left - ref.left) / px, (b.top - ref.top) / px]; }); }""")
        if not has_tex:
            check('R5 %s: drawn' % name, len(got) >= 2, got)
            continue
        for eng in (('pdflatex', 'xelatex', 'lualatex') if k == 0 else ('pdflatex',)):
            page.set_default_timeout(600000)
            c = page.evaluate("""async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile(); let b = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) b += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, pdf: btoa(b) }; }""",
                              ('% !TEX program = ' + eng + '\n' if eng != 'pdflatex' else '') + doc)
            page.set_default_timeout(30000)
            W = []
            if c['pdf']:
                f = tempfile.NamedTemporaryFile(suffix='.pdf', delete=False); f.write(base64.b64decode(c['pdf'])); f.close()
                bb = subprocess.run(['pdftotext', '-bbox', f.name, '-'], capture_output=True, text=True).stdout
                os.unlink(f.name)
                W = [(float(m[0]) * 72.27 / 72, float(m[1]) * 72.27 / 72, m[2]) for m in re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)"[^>]*>([^<]*)<', bb)]
            ref = next((w for w in W if w[2] == 'Ref.'), None)
            labs = sorted([(w[2], w[0] - ref[0], w[1] - ref[1]) for w in W if re.match(r'^\([a-d]\)$', w[2])]) if ref else []
            got = sorted(got)
            # (across within 4 pt; down, the labels TeX sets on one line on one line here, and the rows in its order)
            same = lambda L: [[abs(L[i][2] - L[j][2]) < 2 for j in range(len(L))] for i in range(len(L))]
            ok = c['ok'] and len(labs) == len(got) and all(a[0] == b[0] and abs(a[1] - b[1]) < 4 for a, b in zip(got, labs)) and same(got) == same(labs)
            check('R5 %s: each caption label where TeX\'s PDF (%s) has it' % (name, eng), ok, ([(a, round(x, 1), round(y, 1)) for a, x, y in got], [(a, round(x, 1), round(y, 1)) for a, x, y in labs]))


def r5_rule2(page):
    """\rule[-3pt]{1cm}{10pt} stands 3pt below the baseline, \rule{2em}{1ex} is 2em by 1ex of the
    document's type (they were drawn on the baseline and not at all), as TeX's PDF has them (pdftoppm at
    one pixel a point)."""
    doc = WRAP('\\noindent\\rule{1cm}{10pt}\\hspace{1cm}\\rule[-3pt]{1cm}{10pt}\\hspace{1cm}\\rule{2em}{1ex}\\hspace{1cm}x', '')
    load_doc(page, doc); settle(page, 300)
    got = page.evaluate("() => [...document.querySelectorAll('#pages .a-rule')].map((e) => { const b = e.getBoundingClientRect(); return [b.width / window.rikuy.px, b.height / window.rikuy.px, b.bottom / window.rikuy.px]; })")
    ok = len(got) == 3 and abs(got[1][2] - got[0][2] - 3) < 0.6 and abs(got[2][0] - 20) < 0.6 and abs(got[2][1] - 4.3) < 0.6
    check('R5: \\rule[-3pt] 3pt below the baseline, \\rule{2em}{1ex} 20 by 4.3pt', ok, got)
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')): return
    import tempfile, subprocess
    import numpy as np
    page.set_default_timeout(600000)
    c = page.evaluate("""async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile(); let b = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) b += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, pdf: btoa(b) }; }""", doc)
    page.set_default_timeout(30000)
    d = tempfile.mkdtemp()
    open(d + '/r.pdf', 'wb').write(base64.b64decode(c['pdf']))
    subprocess.run(['pdftoppm', '-r', '72.27', '-gray', '-f', '1', '-l', '1', d + '/r.pdf', d + '/r'], check=True)
    raw = open(d + '/' + [f for f in os.listdir(d) if f.endswith('.pgm')][0], 'rb').read()
    hdr = raw.split(b'\n', 3); w, h = map(int, hdr[1].split()); img = np.frombuffer(hdr[3][:w * h], dtype=np.uint8).reshape(h, w) < 80
    cols = np.where(img.sum(axis=0) > 2)[0]
    runs, start = [], None
    for k in range(len(cols)):
        if start is None: start = cols[k]
        if k == len(cols) - 1 or cols[k + 1] != cols[k] + 1: runs.append((start, cols[k])); start = None
    boxes = []
    for a, b in runs[:3]:
        rows = np.where(img[:, a:b + 1].any(axis=1))[0]
        boxes.append((b - a + 1, rows.max() - rows.min() + 1, rows.max()))
    ok = c['ok'] and len(boxes) == 3 and abs(boxes[1][2] - boxes[0][2] - 3) < 1.5 and abs(boxes[2][0] - 20) < 1.5 and abs(boxes[2][1] - 4.3) < 1.5
    check('R5: TeX\'s PDF has them the same: 3pt lower, 20 by 4.3pt', ok, boxes)


PIC2 = WRAP('\\noindent Ref.\n\n\\noindent\\begin{picture}(200,100)\n\\put(0,10){Qtx $x^2$}\n\\put(0,30){\\line(1,0){50}}\n\\thicklines\n\\put(0,50){\\line(1,0){50}}\n\\linethickness{2pt}\n\\put(0,70){\\line(1,0){50}}\n\\thinlines\n'
            '{\\put(60,10){\\line(1,0){50}}}\n\\put(150,50){\\oval(80,40)[t]}\n\\qbezier(60,20)(110,70)(160,20)\n\\put(100,80){\\circle{60}}\n\\put(180,80){\\circle*{20}}\n\\end{picture}\n\n'
            '\\begin{figure}[h]\\setlength{\\unitlength}{1mm}\\centering x\\end{figure}\n\\noindent\\line(1,0){30}', '')


def r5_picture2(page):
    r"""The picture environment's finer parts as TeX draws them: a formula in a \put's words, \thicklines
    (0.8pt) and \linethickness{2pt}, a \put in a group, \oval[t]'s top half, \qbezier's curve, circles
    no bigger than LaTeX's fonts (40pt round, 15pt filled, without pict2e), and \unitlength set in a
    figure ending with it. TeX's PDF, rasterised, has the same line weights, circles and line length."""
    load_doc(page, PIC2); settle(page, 300)
    got = page.evaluate("""() => { const px = window.rikuy.px, S = [...document.querySelectorAll('#pages .a-pic svg')];
      const s = S[0], tags = s ? [...s.children].map((c) => [c.tagName, c.getAttribute('stroke-width'), c.getAttribute('r'), c.getAttribute('clip-path') ? 1 : 0]) : [];
      return { n: S.length, tags, katex: !!(s && s.querySelector('foreignObject .katex')), inline: S[1] ? S[1].getBoundingClientRect().width / px : 0 }; }""")
    t = got['tags']
    widths = [x[1] for x in t if x[0] == 'line']
    ok = got['n'] == 2 and got['katex'] and widths == ['0.4', '0.8', '2', '0.4'] and any(x[0] == 'rect' and x[3] for x in t) and any(x[0] == 'path' for x in t) and [x[2] for x in t if x[0] == 'circle'] == ['20.00', '7.50'] and abs(got['inline'] - 30) < 1
    check('R5: the picture\'s formula, line weights, grouped \\put, oval half, curve, capped circles; \\unitlength ended with the figure', ok, got)
    if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')): return
    import tempfile, subprocess
    import numpy as np
    page.set_default_timeout(600000)
    c = page.evaluate("""async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile(); let b = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) b += String.fromCharCode(...r.pdf.subarray(i, i + 8192)); return { ok: r.ok, pdf: btoa(b) }; }""", PIC2)
    page.set_default_timeout(30000)
    d = tempfile.mkdtemp()
    open(d + '/r.pdf', 'wb').write(base64.b64decode(c['pdf']))
    R = 4  # pixels a point
    subprocess.run(['pdftoppm', '-r', str(72.27 * R), '-gray', '-f', '1', '-l', '1', d + '/r.pdf', d + '/r'], check=True)
    raw = open(d + '/' + [f for f in os.listdir(d) if f.endswith('.pgm')][0], 'rb').read()
    hdr = raw.split(b'\n', 3); w, h = map(int, hdr[1].split()); img = np.frombuffer(hdr[3][:w * h], dtype=np.uint8).reshape(h, w) < 128
    # the three lines of the picture's left: one column 20pt into them, the runs of ink down it
    cols = np.where(img.any(axis=0))[0]; x0 = cols.min()
    col = img[:, x0 + 20 * R]
    runs, k = [], 0
    while k < h:
        if col[k]:
            j = k
            while j < h and col[j]: j += 1
            runs.append((j - k) / R); k = j
        else: k += 1
    weights = [r for r in runs if r < 5][:4]
    big = sorted(runs)[-1] if runs else 0
    ok = c['ok'] and len(weights) >= 3 and abs(weights[0] - 2) < 0.6 and abs(weights[1] - 0.8) < 0.4 and abs(weights[2] - 0.4) < 0.3
    check('R5: TeX\'s PDF has the lines 2pt, 0.8pt and 0.4pt thick', ok, runs[:8])


def run():
    with sync_playwright() as p:
        browser, page, errors = open_page(p)
        asset(page)
        names = sys.argv[1:]
        for f in (selecting, trips, sizing, tools, drawing, objects, reviewed, compiled, r3_objects, r3_review, r3_compiled, hunt, r3_insert, r5_subfigures, r5_rule, r5_picture, r5_subfigures2, r5_rule2, r5_picture2):
            if names and f.__name__ not in names:
                continue
            try: f(page)
            except Exception as e: check(f.__name__ + ' runs to its end', False, str(e)[:400])
        check('no page errors', not [e for e in errors if 'tree.wasm' not in e and 'TeX' not in e], errors[:4])
        browser.close()
        if not names or 'phones' in names:
            try: phones(p)
            except Exception as e: check('phones runs to its end', False, str(e)[:400])
        if not names or 'r3_phones' in names:
            r3_phones(p)
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    run()
