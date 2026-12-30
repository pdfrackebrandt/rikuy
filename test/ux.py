"""What a newcomer meets outside the ribbon, checked as docs/handoff/UX-AUDIT.md lists it: the caret
given back to the page when a dialog closes, at 1400 px and on a phone at 390 and 360 px (touch),
light and dark. Each part says what Word does and checks that Rikuy does it. Screenshots go to
$RIKUY_SHOTS (default /tmp/ux-shots).

Run: cd test && python3 ux.py [part ...]   (no part: all of them)"""
import os, sys, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import TIMERS, frame, settle, tap, until, ready, open_page, load_doc, click_text, select_text, src, check, results
from playwright.sync_api import sync_playwright

SHOTS = os.environ.get('RIKUY_SHOTS', '/tmp/ux-shots')
os.makedirs(SHOTS, exist_ok=True)
DOC = ('\\documentclass{article}\n\\begin{document}\n\\section{Opening}\nFirst paragraph here, with a bold word.\n\n'
       'Second paragraph here.\n\\end{document}\n')


def shot(page, name):
    page.screenshot(path=os.path.join(SHOTS, name + '.png'))


def run_cmd(page, cmd):
    page.evaluate('(c) => window.rikuy.runCommand(c)', cmd)
    settle(page, 250)


def dialog_open(page):
    return page.evaluate("!!document.querySelector('body > .pop')")


def dialogs_give_the_caret_back(page, w):
    """Word: a dialog closed with Esc, Cancel or its Close button gives the document back with the
    caret or the selection it had, so the next keys type there. A press outside puts the caret
    where the press is. A button of the title bar that opens nothing (Save) leaves it there."""
    for cmd in ('font-dialog', 'paragraph-settings', 'page-setup', 'insert-table-dialog', 'share'):
        load_doc(page, DOC)
        click_text(page, 'Second paragraph', 3)
        run_cmd(page, cmd)
        opened = dialog_open(page)
        page.keyboard.press('Escape'); settle(page, 200)
        page.keyboard.type('Z'); settle(page, 250)
        check(f'{cmd} closed with Esc: the next key types at the caret it opened on ({w})', opened and not dialog_open(page) and 'SecZond paragraph' in src(page), src(page)[-90:])
    # the selection, kept through Cancel
    load_doc(page, DOC)
    select_text(page, 'bold')
    run_cmd(page, 'font-dialog')
    page.locator('body > .pop button', has_text='Cancel').click(); settle(page, 200)
    check(f'Font dialog closed with Cancel: the selection is still the word it was on ({w})', page.evaluate("getSelection().toString()") == 'bold' and page.evaluate("document.activeElement.id") == 'pages')
    # its Close button
    click_text(page, 'First paragraph', 5)
    run_cmd(page, 'paragraph-settings')
    page.locator('body > .pop .pop-x').first.click(); settle(page, 200)
    page.keyboard.type('Q'); settle(page, 250)
    check(f'Paragraph dialog closed with its Close button: typing goes on at the caret ({w})', 'FirstQ paragraph' in src(page), src(page)[-120:])
    # a press outside: the caret goes where the press is, not back
    load_doc(page, DOC)
    click_text(page, 'Second paragraph', 0)
    run_cmd(page, 'font-dialog')
    # (a letter of the page the dialog does not cover: the press lands on the page, not in it)
    box = page.evaluate('''(() => { const P = document.querySelector('body > .pop').getBoundingClientRect();
      for (const s of document.querySelectorAll('#pages span.t')) { const t = s.firstChild; if (!t || t.nodeType !== 3 || t.length < 4) continue;
        for (let i = 1; i < t.length; i++) { const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1); const b = r.getBoundingClientRect();
          if (b.width && b.top > 0 && b.bottom < innerHeight && (b.right < P.left || b.left > P.right || b.bottom < P.top || b.top > P.bottom)) return [b.left + 1, b.top + b.height / 2, t.data.slice(0, i)]; } }
      return null; })()''')
    page.mouse.click(box[0], box[1]); settle(page, 250)
    page.keyboard.type('Y'); settle(page, 250)
    check(f'a press outside a dialog puts the caret where it lands, not back where it opened ({w})', box and (box[2] + 'Y' in src(page) or box[2][:-1] + 'Y' in src(page)) and 'YSecond' not in src(page), (box, src(page)[-90:]))
    # a dialog that changed the document puts the caret where the change leaves it (OK)
    load_doc(page, DOC)
    click_text(page, 'Second paragraph', 3)
    run_cmd(page, 'insert-table-dialog')
    page.locator('body > .pop button', has_text='OK').click(); settle(page, 300)
    check(f'Insert Table with OK: a table in the source, the caret on the page ({w})', '\\begin{tabular}' in src(page) and page.evaluate("document.activeElement.id") == 'pages', src(page)[-160:])
    # Cancel, and OK where it changes no text, give the caret back as Esc does: the Zoom dialog,
    # Signature Setup and Equation Options closed quietly, the focus fell to the page's body and
    # the next keys typed nothing
    for cmd, button in (('zoom-dialog', 'Cancel'), ('zoom-dialog', 'OK'), ('signature-line', 'Cancel'), ('eq-options', 'Cancel'), ('eq-options', 'OK')):
        load_doc(page, DOC)
        click_text(page, 'Second paragraph', 3)
        run_cmd(page, cmd)
        opened = dialog_open(page)
        page.locator('body > .pop button', has_text=button).first.click(); settle(page, 300)
        page.keyboard.type('Q'); settle(page, 250)
        check(f'{cmd} closed with {button}: the next key types at the caret it opened on ({w})', opened and not dialog_open(page) and 'SecQond paragraph' in src(page), (page.evaluate("document.activeElement.id"), src(page)[-60:]))
    # One rule for every button round the page that acts and opens nothing to type in (src/app.js
    # SHELL): pressed in the middle of typing, the next keys land at the caret. A note's button,
    # the side panel's tabs and close and the PDF's close took the focus, and the words went nowhere
    def mid(name, press, prep=None, after=None):
        load_doc(page, DOC); click_text(page, 'Second paragraph', 3)
        if prep: prep(); settle(page, 400)
        page.keyboard.type('ab'); settle(page, 150)
        press(); settle(page, 500)
        page.keyboard.type('cd'); settle(page, 250)
        check(f'pressed in the middle of typing, {name}: the next keys land at the caret ({w})', 'Secabcdond paragraph' in src(page), (page.evaluate("document.activeElement.id || document.activeElement.tagName"), src(page)[-60:]))
        if after: after(); settle(page, 400)
    cl = lambda sel: (lambda: page.click(sel))
    note = lambda: page.evaluate("window.rikuy.toast('A note with a button.', 8000, { label: 'Do it', fn: () => {} })")
    for name, press, prep, after in (
            ('Save', cl('#qat-save'), None, None), ('the side panel button', cl('#b-nav'), None, cl('#b-nav')),
            ('the side panel\'s Problems tab', cl('#nt-problems'), cl('#b-nav'), None), ('its Review tab', cl('#nt-changes'), None, None),
            ('its Git tab', cl('#nt-git'), None, None), ('its Outline tab', cl('#nt-outline'), None, None), ('its close', cl('#nav-close'), None, None),
            ('Comments', cl('#b-comments'), None, cl('#b-comments')), ('Zoom out', cl('#b-zout'), None, None), ('the zoom', cl('#zoomv'), None, None),
            ('Zoom in', cl('#b-zin'), None, None), ('Source', cl('#b-src'), None, cl('#b-src')), ('Preview', cl('#b-pdf'), None, None),
            ('the PDF\'s close', cl('#pdf-x'), None, None), ('Track Changes in the status bar', cl('#st-track'), None, cl('#st-track')),
            ('Page in the status bar', cl('#sv-page'), None, None), ('a note\'s button', cl('#toast button'), note, None)):
        mid(name, press, prep, after)
    # "Covered" is a state the code that covers the page sets (the PDF view; a pane over a narrow
    # window), never where the caret is drawn: with its line scrolled behind the ribbon, a press on
    # Show marks, Format Painter or Save blurred the page and the next key was lost
    many = '\\documentclass{article}\n\\begin{document}\n' + '\n\n'.join('Paragraph %d has some words in it.' % k for k in range(40)) + '\n\\end{document}\n'
    for name, el in (('Show marks', '#rc-show-marks'), ('Format Painter', '#rc-format-painter'), ('Save', '#qat-save')):
        load_doc(page, many); open_tab(page, 'Home')
        click_text(page, 'Paragraph 12 has', 4)
        page.evaluate("(() => { const d = document.getElementById('desk'), r = getSelection().getRangeAt(0).getBoundingClientRect(); d.scrollTop += r.top - d.getBoundingClientRect().top + 30; })()"); settle(page, 300)
        page.click(el); settle(page, 600)
        if el == '#rc-format-painter': page.keyboard.press('Escape'); settle(page, 150)
        page.keyboard.type('Q'); settle(page, 250)
        check(f'the caret\'s line behind the ribbon, {name} pressed: the next key types at the caret ({w})', 'ParaQgraph 12 has' in src(page), (page.evaluate("document.activeElement.id || document.activeElement.tagName"), [l for l in src(page).splitlines() if 'Q' in l][:1]))
        if el == '#rc-show-marks': page.click(el); settle(page, 200)
    # After the PDF view the page takes the focus back where it shows again, the caret at the place
    # read (Page, LaTeX and PDF at the same place): Read Mode then Print Layout, the status bar's PDF
    # then Page. The keys typed then went into nothing
    for name, a, b in (('Read Mode, then Print Layout', '#rw-read', '#rw-print'), ('the status bar\'s PDF, then Page', '#sv-pdf', '#sv-page')):
        load_doc(page, DOC); click_text(page, 'Second paragraph', 3)
        if a.startswith('#rw'): open_tab(page, 'View')
        page.click(a); settle(page, 800, full=True)
        covered = page.evaluate("document.activeElement.id") != 'pages'
        # (typed at once, as a person does)
        page.click(b); page.keyboard.type('Q'); settle(page, 1000, full=True)
        check(f'{name}: the page let the focus go under the PDF view, and the next key types on the page after ({w})', covered and page.evaluate("document.activeElement.id") == 'pages' and src(page).count('Q') == DOC.count('Q') + 1, (covered, page.evaluate("document.activeElement.id || document.activeElement.tagName"), src(page)[-80:]))
    open_tab(page, 'Home')
    # A button of the title bar that opens nothing leaves the caret where it was, as the ribbon's
    # and the status bar's do: Word's Save keeps the document typing. After a click on Save the
    # next keys went to the button, and the words typed were lost.
    for name, el, times in (('Save', '#qat-save', 1), ('the side panel', '#b-nav', 2), ('Comments', '#b-comments', 2), ('Source', '#b-src', 2)):
        load_doc(page, DOC)
        click_text(page, 'Second paragraph', 3)
        for _ in range(times):
            page.click(el); settle(page, 300)
        page.keyboard.type('Q'); settle(page, 250)
        check(f'the title bar\'s {name} pressed {times}x: the next key types at the caret ({w})', 'SecQond paragraph' in src(page), (page.evaluate("document.activeElement.id"), src(page)[-60:]))


def phone_dialogs(page, w):
    """On a touch screen the page gets the caret back only when it had the focus as the dialog
    opened (the on-screen keyboard was up): focusing it otherwise brings the keyboard up unasked."""
    load_doc(page, DOC)
    click_text(page, 'Second paragraph', 3)
    run_cmd(page, 'font-dialog')
    shot(page, f'dialog-font-{w}')
    page.keyboard.press('Escape'); settle(page, 200)
    check(f'on a phone, a dialog opened while typing gives the page back ({w})', page.evaluate("document.activeElement.id") == 'pages')
    page.evaluate("document.getElementById('pages').blur()")
    run_cmd(page, 'font-dialog')
    page.keyboard.press('Escape'); settle(page, 200)
    check(f'on a phone, a dialog opened with the keyboard down leaves it down ({w})', page.evaluate("document.activeElement.id") != 'pages')
    # a tap on Preview or the side panel's button while typing: what it opens covers the page, so the
    # page lets the focus go (the keyboard goes down) and what is typed next edits no hidden words
    for name, el, back in (('Preview', '#b-pdf', '#pdf-x'), ('the side panel button', '#b-nav', '#nav-close')):
        load_doc(page, DOC)
        click_text(page, 'Second paragraph', 3)
        before = src(page)
        tap(page, page.locator(el), 600)
        page.keyboard.type('hidden'); settle(page, 300)
        check(f'on a phone, {name} tapped while typing covers the page: it loses the focus, nothing typed into it ({w})', page.evaluate("document.activeElement.id") != 'pages' and src(page) == before, (page.evaluate("document.activeElement.id"), src(page)[-60:]))
        if page.locator(back).is_visible(): tap(page, page.locator(back), 400)


# every rule of the page's own styles (src/app.css) with a :hover that is not inside @media (hover: hover)
LOOSE_HOVER = """() => { const out = [];
  const walk = (rules, hov) => { for (const r of rules) {
    if (r.cssRules && r.conditionText !== undefined) walk(r.cssRules, hov || /\\(hover:\\s*hover\\)/.test(r.conditionText));
    else if (r.selectorText && /:hover/.test(r.selectorText.replace(/:not\\(:hover\\)/g, '')) && !hov) out.push(r.selectorText); } };
  for (const s of document.styleSheets) if (s.ownerNode && s.ownerNode.textContent.includes('.rb-tab')) walk(s.cssRules, false);
  return out; }"""


def sticky_hover(page, w):
    """A finger has no hover, but a phone's browser keeps :hover on what was tapped last until
    another tap: a hover style stayed drawn after the tap, so Bold tapped off still looked on, and
    Undo greyed out kept a grey square. Every :hover style is for a pointer that hovers alone."""
    loose = page.evaluate(LOOSE_HOVER)
    check(f'every :hover style of the page is inside @media (hover: hover) ({w})', not loose, loose[:6])
    load_doc(page, DOC); settle(page, 300)
    select_text(page, 'bold word'); settle(page, 200)
    bg = "getComputedStyle(document.getElementById('rb-b')).backgroundColor"
    off = page.evaluate(bg)
    tap(page, page.locator('#rb-b'), 250)
    on = page.evaluate(bg)
    tap(page, page.locator('#rb-b'), 250)
    again = page.evaluate(bg)
    check(f'Bold tapped on and off again: the button looks off again, as before the first tap ({w})', '\\textbf{' not in src(page) and on != off and again == off, (off, on, again, src(page)[-80:]))
    tap(page, page.locator('#b-undo'), 250)
    tap(page, page.locator('#b-undo'), 250)
    g = page.evaluate("[document.getElementById('b-undo').disabled, getComputedStyle(document.getElementById('b-undo')).backgroundColor]")
    check(f'Undo tapped until there is nothing to undo: greyed out, no square left drawn round it ({w})', g[0] and g[1] == 'rgba(0, 0, 0, 0)', g)


def bubble_touch(page, w):
    """A word selected by a finger (a double tap) shows the bubble over it: every button a 44 px
    target, as the phone's ribbon row has them, inside the screen, and Bold by a tap there."""
    load_doc(page, DOC); settle(page, 300)
    x, y = page.evaluate("""() => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('Second paragraph')); s.scrollIntoView({ block: 'center' });
      const i = s.textContent.indexOf('Second') + 2, r = document.createRange(); r.setStart(s.firstChild, i); r.setEnd(s.firstChild, i + 1); const b = r.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }""")
    # (two taps on one word inside the double tap time: the time is what makes them one double tap)
    page.touchscreen.tap(x, y); page.wait_for_timeout(80); page.touchscreen.tap(x, y); settle(page, 400)
    g = page.evaluate("""() => { const b = document.getElementById('bubble'), r = b.getBoundingClientRect();
      return { sel: getSelection().toString(), shown: !b.hidden, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0,
               small: [...b.querySelectorAll('button')].filter((e) => e.checkVisibility()).map((e) => [e.getAttribute('aria-label'), Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]).filter((t) => t[1] < 44 || t[2] < 44) }; }""")
    check(f'a double tap selects the word and shows the bubble, its buttons 44 px targets inside the screen ({w})', g['sel'] == 'Second' and g['shown'] and g['inside'] and not g['small'], g)
    tap(page, page.locator('#bubble button[aria-label="Bold selection"]'), 250)
    check(f'Bold by a tap on the bubble ({w})', '\\textbf{Second}' in src(page), src(page)[-80:])
    # (the copy on claude.ai has Ask Claude in it too, body.has-ai: on a 320 px screen it fits)
    vp = page.viewport_size
    page.set_viewport_size({'width': 320, 'height': vp['height']}); page.evaluate("document.body.classList.add('has-ai')"); settle(page, 300, full=True)
    x, y = page.evaluate("""() => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('paragraph here')); s.scrollIntoView({ block: 'center' });
      const i = s.textContent.indexOf('paragraph') + 2, r = document.createRange(); r.setStart(s.firstChild, i); r.setEnd(s.firstChild, i + 1); const b = r.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }""")
    page.touchscreen.tap(x, y); page.wait_for_timeout(80); page.touchscreen.tap(x, y); settle(page, 400)
    g = page.evaluate("""() => { const b = document.getElementById('bubble'), r = b.getBoundingClientRect(); return { shown: !b.hidden, n: [...b.querySelectorAll('button')].filter((e) => e.checkVisibility()).length, left: Math.round(r.left), right: Math.round(r.right), w: innerWidth }; }""")
    check(f'at 320 px with Ask Claude, the bubble inside the screen ({w})', g['shown'] and g['n'] >= 6 and g['left'] >= 0 and g['right'] <= g['w'], g)
    page.evaluate("document.body.classList.remove('has-ai')"); page.set_viewport_size(vp); settle(page, 300, full=True)


def pinch(page, cx, cy, d0, d1, steps=8):
    """Two fingers on the screen moved apart (d0 to d1 px) or together, through the browser's own input."""
    cdp = page.context.new_cdp_session(page)
    pts = lambda d: [{'x': cx - d / 2, 'y': cy, 'id': 0}, {'x': cx + d / 2, 'y': cy, 'id': 1}]
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pts(d0)})
    for k in range(1, steps + 1):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts(d0 + (d1 - d0) * k / steps)})
        # (a finger's moves come a frame apart)
        page.wait_for_timeout(20)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    cdp.detach()


def drag2(page, cx, cy, dy, gap=80, steps=10, gap1=None):
    """Two fingers gap px apart moved dy px together, the distance between them the same (or going
    to gap1 px on the way, as two fingers are never quite even)."""
    cdp = page.context.new_cdp_session(page)
    g1 = gap if gap1 is None else gap1
    pts = lambda y, g: [{'x': cx - g / 2, 'y': y, 'id': 0}, {'x': cx + g / 2, 'y': y, 'id': 1}]
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pts(cy, gap)})
    for k in range(1, steps + 1):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts(cy + dy * k / steps, gap + (g1 - gap) * k / steps)})
        # (a finger's moves come a frame apart)
        page.wait_for_timeout(20)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    cdp.detach()


def pinch_zoom(page, w):
    """A pinch over the pages zooms the document, as Word's phone app and Safari here do, the words
    between the fingers kept there; Android's browsers send a pinch as touches alone, which nothing
    in the page heard, so the document's zoom stayed where it was (the browser's own pinch zooms the
    window, bars and all). Two fingers dragged without pinching scroll the page, as before, and
    leave the zoom alone: Fit stays Fit, so a phone turned fits the page again."""
    # (the opening document: long enough to scroll at twice the size, as a point kept needs)
    D = "[document.getElementById('desk').scrollTop, document.getElementById('zoomv').textContent]"
    page.evaluate("document.getElementById('desk').scrollTop = 600"); settle(page, 200)
    a = page.evaluate(D)
    drag2(page, 195, 600, -200); settle(page, 300)
    b = page.evaluate(D)
    check(f'two fingers dragged up together: the page scrolls with them, the zoom as it was ({w})', b[0] - a[0] >= 150 and a[1] == b[1], (a, b))
    page.evaluate("document.getElementById('desk').scrollTop = 600"); settle(page, 200)
    a2 = page.evaluate(D)
    drag2(page, 195, 650, -300, gap=120, gap1=127, steps=12); settle(page, 300)
    b2 = page.evaluate(D)
    check(f'and dragged unevenly, 7 px further apart by the end: still a scroll, the zoom as it was ({w})', b2[0] - a2[0] >= 200 and a2[1] == b2[1], (a2, b2))
    vp = page.viewport_size
    page.set_viewport_size({'width': vp['height'], 'height': vp['width']}); settle(page, 700, full=True)
    land = page.evaluate(D)[1]
    page.set_viewport_size(vp); settle(page, 700, full=True)
    check(f'and Fit stays on: turned to landscape, the page is fitted to the new width ({w})', land != a[1], (a[1], land))
    G = """([x, y]) => { const r = document.caretRangeFromPoint(x, y); return { scale: visualViewport.scale, zoom: document.getElementById('zoomv').textContent, bar: Math.round(document.getElementById('bar').getBoundingClientRect().top),
      at: r && r.startContainer.nodeType === 3 ? r.startContainer.textContent.slice(Math.max(0, r.startOffset - 6), r.startOffset + 6) : null }; }"""
    x, y = page.evaluate("""() => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('Click anywhere')); s.scrollIntoView({ block: 'center' }); const r = document.createRange();
      const i = s.textContent.indexOf('anywhere') + 2; r.setStart(s.firstChild, i); r.setEnd(s.firstChild, i + 1); const b = r.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }""")
    g0 = page.evaluate(G, [x, y])
    pinch(page, x, y, 60, 140, steps=10); settle(page, 400)
    g1 = page.evaluate(G, [x, y])
    pct = lambda g: int(g['zoom'].rstrip('%'))
    check(f'two fingers apart over the page: the document\'s zoom grows by half or more, the window\'s scale stays 1, the bars at the top ({w})', g1['scale'] == 1 and pct(g1) >= pct(g0) * 1.5 and g1['bar'] == 0, (g0, g1))
    # (the line kept under the fingers: Mobile View cuts its lines again, so the word can move along it)
    dy = page.evaluate("""(y) => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('Click anywhere')), i = s.textContent.indexOf('anywhere'), r = document.createRange();
      r.setStart(s.firstChild, i); r.setEnd(s.firstChild, i + 8); const b = r.getClientRects()[0]; return [Math.round(b.top + b.height / 2 - y), Math.round(b.height)]; }""", y)
    check(f'and the words between the fingers stay there, on their line ({w})', abs(dy[0]) <= dy[1], (dy, g0['at'], g1['at']))
    pinch(page, x, y, 140, 60, steps=10); settle(page, 400)
    g2 = page.evaluate(G, [x, y])
    # (the first 16 px or tenth of a pinch tell it from a scroll and zoom nothing, as Android's own)
    check(f'two fingers together: the zoom comes down again, near where it was ({w})', g2['scale'] == 1 and pct(g2) <= pct(g0) * 1.15 and pct(g2) < pct(g1), (g0, g1, g2))
    # a slow pinch in Print Layout, a pixel a frame: the line between the fingers stays there
    tap(page, page.locator('#sv-mobile'), 400)
    x, y = page.evaluate("""() => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('Click anywhere')); s.scrollIntoView({ block: 'center' }); const r = document.createRange();
      const i = s.textContent.indexOf('anywhere') + 2; r.setStart(s.firstChild, i); r.setEnd(s.firstChild, i + 1); const b = r.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }""")
    z0 = page.evaluate("document.getElementById('zoomv').textContent")
    pinch(page, x, y, 100, 160, steps=60); settle(page, 400)
    dy = page.evaluate("""(y) => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('Click anywhere')), i = s.textContent.indexOf('anywhere'), r = document.createRange();
      r.setStart(s.firstChild, i); r.setEnd(s.firstChild, i + 8); const b = r.getClientRects()[0]; return [Math.round(b.top + b.height / 2 - y), Math.round(b.height)]; }""", y)
    z1 = page.evaluate("document.getElementById('zoomv').textContent")
    check(f'a slow pinch in Print Layout zooms with the words between the fingers still on their line ({w})', z1 != z0 and abs(dy[0]) <= dy[1], (z0, z1, dy))
    tap(page, page.locator('#sv-mobile'), 400)


def nav_drawer(page, w):
    """The menu panel (the bar's first button) lies over the page on a phone: a tap outside it closes
    it, as a drawer or a menu does, and does nothing else (no button pressed, no caret moved, no
    keyboard brought up). It stayed open: the caret went under it, Search and Share opened over it.
    Docked beside the page on a wide window, it stays open."""
    load_doc(page, DOC); settle(page, 300)
    on = "document.body.classList.contains('nav-on')"
    wide = page.viewport_size['width'] > 860
    press = (lambda t: tap(page, t, 300)) if not wide else (lambda t: (page.mouse.click(*t) if isinstance(t, tuple) else t.click(), settle(page, 300)))
    select_text(page, 'bold word'); settle(page, 200)
    before = src(page)
    press(page.locator('#b-nav'))
    press(page.locator('#nt-problems'))
    check(f'a tab of the panel is inside it: the panel stays open ({w})', page.evaluate(on))
    at = page.evaluate("""() => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('Second paragraph')), n = document.getElementById('nav').getBoundingClientRect();
      const r = document.createRange(); r.setStart(s.firstChild, 3); r.setEnd(s.firstChild, 4); const b = r.getBoundingClientRect();
      return [Math.max(b.left + 1, n.right + 8), b.top + b.height / 2]; }""")
    STATE = f"""[{on}, document.activeElement.id, getSelection().toString()]"""
    g0 = page.evaluate(STATE)
    press((at[0], at[1]))
    g = page.evaluate(STATE)
    if wide:
        check(f'docked beside the page, a click on the page leaves the panel open ({w})', g[0], g)
        press(page.locator('#b-nav'))
        return
    # (the focus was in the panel, which is gone: it is not given to the page, whose focus brings up a phone's keyboard)
    check(f'a tap on the page beside the panel closes it and does nothing else: the selection where it was, the page not focused ({w})', not g[0] and g[2] == g0[2] == 'bold word' and g[1] != 'pages', (g0, g))
    press(page.locator('#b-nav'))
    press(page.locator('#rb-b'))
    check(f'Bold tapped above the open panel: the panel closes, nothing made bold ({w})', not page.evaluate(on) and src(page) == before, src(page)[-90:])
    # a swipe on the page beside the panel closes it too, and makes no click: the next tap is the person's own
    press(page.locator('#b-nav'))
    cdp = page.context.new_cdp_session(page)
    sx = at[0]
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': sx, 'y': 600}]})
    for k in range(1, 7):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': sx, 'y': 600 - 25 * k}]})
        page.wait_for_timeout(16)
    # (held still before it lifts: no fling, whose end a tap only stops; the times are the swipe's own)
    page.wait_for_timeout(120)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    cdp.detach()
    closed = not page.evaluate(on)
    page.locator('#rb-b').tap(); settle(page, 300)
    check(f'a swipe beside the panel closes it, and Bold tapped at once after it works ({w})', closed and '\\textbf{bold word}' in src(page), (closed, src(page)[-90:]))
    press(page.locator('#b-nav'))
    press(page.locator('#rk-search'))
    g = page.evaluate(f"[{on}, document.activeElement.tagName]")
    check(f'Search tapped with the panel open: the panel closes, the search box not yet opened ({w})', not g[0] and g[1] != 'INPUT', g)
    press(page.locator('#rk-search'))
    check(f'and a second tap opens it ({w})', page.evaluate("document.activeElement.id") == 'rk-search')
    page.keyboard.press('Escape'); settle(page, 200)
    # the panel's own toggles on the ribbon open it and close it again, as Word's do
    for tab, el in (('view', '#rw-nav'), ('review', '#rv-pane')):
        page.select_option('#rb-tabsel', tab); settle(page, 300)
        b = page.locator(el)
        b.evaluate("(e) => e.scrollIntoView({ inline: 'center', block: 'nearest' })"); settle(page, 150)
        tap(page, b, 300)
        o1 = page.evaluate(f"[{on}, document.querySelector('{el}').getAttribute('aria-pressed')]")
        tap(page, b, 300)
        o2 = page.evaluate(f"[{on}, document.querySelector('{el}').getAttribute('aria-pressed')]")
        check(f'{el} tapped twice: the panel opens, then closes, the button pressed and then not ({w})', o1 == [True, 'true'] and o2 == [False, 'false'], (o1, o2))
    page.select_option('#rb-tabsel', 'home'); settle(page, 300)


def first_visit(page, w):
    """Word opens a document with the caret at its start: the first key a newcomer types lands,
    with no click first. Not on a phone, where focusing the page brings up the keyboard unasked."""
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    if not touch:
        # on a window 768 px tall the first paragraph began under the status bar's edge: the caret
        # there could not be seen. Its line comes into sight, the view moved no further than that
        size = page.viewport_size
        page.set_viewport_size({'width': size['width'], 'height': 768})
        page.evaluate('localStorage.clear()'); page.reload(); ready(page); settle(page, 300)
        g = page.evaluate("""(() => { const s = getSelection(), r = s.rangeCount ? s.getRangeAt(0).getBoundingClientRect() : null, st = document.getElementById('status').getBoundingClientRect(), d = document.getElementById('desk');
          return { caret: r && [Math.round(r.top), Math.round(r.bottom)], status: Math.round(st.top), top: Math.round(d.scrollTop), focus: document.activeElement.id }; })()""")
        check(f'a first visit on a window 768 px tall: the caret\'s line in sight above the status bar, the view moved less than a screen ({w})',
              g['focus'] == 'pages' and g['caret'] and g['caret'][0] > 0 and g['caret'][1] <= g['status'] and g['top'] < 200, g)
        # (then the first visit again at the suite's height, for the checks below)
        page.set_viewport_size(size); page.evaluate('localStorage.clear()'); page.reload(); ready(page); settle(page, 300)
    shot(page, f'first-visit-{w.replace(" ", "").replace(",", "-")}')
    top = page.evaluate("document.getElementById('desk').scrollTop")
    before = src(page)
    page.keyboard.type('Z'); settle(page, 300)
    if touch:
        check(f'on a phone the first visit leaves the keyboard down: the page has no focus ({w})', page.evaluate("document.activeElement.id") != 'pages' and src(page) == before)
        return
    # (Word's caret at the start of the document's first text: in the sample that is the abstract's
    # first paragraph, after the title and the live graph above it, which the caret passes over)
    first = before.split('\\begin{abstract}\n', 1)[1].split('\n', 1)[0]
    check(f'the first visit has the caret at the start of the first paragraph (the abstract\'s, after the title and the graph): a key typed lands there ({w})',
          src(page) != before and src(page) == before.replace('\\begin{abstract}\n' + first, '\\begin{abstract}\nZ' + first, 1) and first.startswith('The graph above is live'),
          src(page)[:0] or [l for l in src(page).splitlines() if 'Z' in l][:2])
    check(f'and the page did not scroll to it ({w})', page.evaluate("document.getElementById('desk').scrollTop") == top)
    page.keyboard.press('Control+z'); settle(page, 200)
    check(f'one Undo takes it back ({w})', src(page) == before)
    # Load the sample (the status bar's, then Replace in its note) opens it as a first visit does:
    # the caret at its first paragraph's start. The note's button took the focus and went, and the
    # keys typed next went nowhere
    page.evaluate("window.__files0 = window.rikuy.files")
    page.click('#b-sample'); settle(page, 200)
    page.locator('#toast').get_by_role('button', name='Replace', exact=True).click()
    until(page, "() => window.rikuy.files !== window.__files0"); settle(page, 300)
    before = src(page)
    page.keyboard.type('Z'); settle(page, 300)
    check(f'Load the sample, then Replace: a key typed lands at the start of its first paragraph ({w})',
          src(page) == before.replace('\\begin{abstract}\n' + first, '\\begin{abstract}\nZ' + first, 1) and src(page) != before,
          (page.evaluate("document.activeElement.id"), [l for l in src(page).splitlines() if 'Z' in l][:2]))


def open_tab(page, name, touch=False):
    if touch or page.viewport_size['width'] <= 860:
        page.get_by_role('combobox', name='Ribbon tab', exact=True).select_option(label=name)
    else:
        page.get_by_role('tablist', name='Ribbon', exact=True).get_by_role('tab', name=name, exact=True).click()
    settle(page, 250)


# File's Recent list: the documents kept in this browser, read from IndexedDB a moment after File opens
RECENT = "() => { const l = document.querySelector('#rf-home .rf-recent-list'); return !!l && l.childElementCount > 0; }"
FILE_GEOM = """(() => { const r = document.getElementById('ribbon').getBoundingClientRect(), s = document.getElementById('status').getBoundingClientRect(),
  d = document.getElementById('desk').getBoundingClientRect(), b = document.getElementById('rf-back');
  return { open: document.body.classList.contains('file-open'), bottom: Math.round(r.bottom), status: Math.round(s.top), desk: Math.round(d.height),
           back: b && b.offsetParent ? [b.getAttribute('aria-label'), Math.round(b.getBoundingClientRect().height)] : null, tab: window.rikuy.rbTab }; })()"""


def file_view(page, w):
    """Word's File is a view over the window with a Back button; Esc, Back or a command run from it
    give the document back, with its caret, on the tab that was open before."""
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    tag = w.replace(' ', '').replace(',', '-')
    load_doc(page, DOC)
    click_text(page, 'Second paragraph', 3)
    px = page.evaluate('window.rikuy.px')
    open_tab(page, 'Insert', touch)
    open_tab(page, 'File', touch)
    g = page.evaluate(FILE_GEOM)
    shot(page, f'file-view-{tag}')
    check(f'File covers the window from the tabs to the status bar; the page is out of sight ({w})', g['open'] and abs(g['bottom'] - g['status']) <= 1 and g['desk'] == 0, g)
    # H1, M2 of the review: the keys, Tab and a screen reader stay in the view, not in the page under it
    before = src(page)
    u = page.evaluate("[document.activeElement.id, document.getElementById('main').inert, document.getElementById('status').inert]")
    page.keyboard.type('xyz'); settle(page, 200)
    # (on a phone File opens from the tab list, which keeps the focus: it is in the view's row too)
    check(f'File takes the keys: the focus on Back (or a phone\'s tab list), the page and the status bar inert, typing writes nothing ({w})', u[0] in (('rf-back', 'rb-tabsel') if touch else ('rf-back',)) and u[1:] == [True, True] and src(page) == before, (u, src(page)[-60:]))
    if not touch:
        for _ in range(4): page.keyboard.press('Tab')
        check(f'Tab from Back stays in the view, never in the page under it ({w})', page.evaluate("!!document.activeElement.closest('#rp-file, #rb-top, #bar')"), page.evaluate("document.activeElement.id"))
    check(f'File has a Back button "Back to the document"{", 44 px under a finger" if touch else ""} ({w})', g['back'] and g['back'][0] == 'Back to the document' and (not touch or g['back'][1] >= 44), g['back'])
    if not touch:
        page.keyboard.press('Escape'); settle(page, 250)
        g = page.evaluate(FILE_GEOM)
        page.keyboard.type('Z'); settle(page, 250)
        check(f'Esc leaves File for the tab open before it (Insert), and the next key types at the caret ({w})', not g['open'] and g['tab'] == 'insert' and g['desk'] > 100 and 'SecZond paragraph' in src(page), (g, src(page)[-60:]))
        check(f'and the page was not laid out again at another size ({w})', page.evaluate('window.rikuy.px') == px)
        page.keyboard.press('Control+z'); settle(page, 150)
        open_tab(page, 'File')
    click_text(page, 'Second paragraph', 3) if not touch else None
    (tap(page, page.locator('#rf-back'), 250) if touch else (page.locator('#rf-back').click(), settle(page, 250)))
    g = page.evaluate(FILE_GEOM)
    check(f'Back leaves File ({w})', not g['open'] and g['tab'] == 'insert' and g['desk'] > 100, g)
    if not touch:
        page.keyboard.type('Q'); settle(page, 250)
        check(f'and the caret is where it was ({w})', 'SecQond paragraph' in src(page), src(page)[-60:])
        page.keyboard.press('Control+z'); settle(page, 150)
    # a command run from the view closes it; a menu of the view opening keeps it
    open_tab(page, 'File', touch)
    page.locator('#rf-template').click(); settle(page, 250)
    check(f'Templates opens its menu and File stays open under it ({w})', page.evaluate(FILE_GEOM)['open'] and page.locator('body > .pop [role=menu], body > [role=menu], .pop[role=menu]').count() >= 1)
    page.keyboard.press('Escape'); settle(page, 200)
    check(f'Esc closes the menu first, File stays, and the keys stay in it, not on the page under it ({w})', page.evaluate(FILE_GEOM)['open'] and not dialog_open(page) and page.evaluate("document.activeElement.id") != 'pages', page.evaluate("document.activeElement.id"))
    (tap(page, page.locator('#rf-props'), 300) if touch else (page.locator('#rf-props').click(), settle(page, 300)))
    g = page.evaluate(FILE_GEOM)
    check(f'Properties opens its dialog over File, which stays behind it as Word\'s Info does ({w})', g['open'] and dialog_open(page), g)
    page.keyboard.press('Escape'); settle(page, 200)
    check(f'Esc closes the dialog first, File stays ({w})', page.evaluate(FILE_GEOM)['open'] and not dialog_open(page))
    (tap(page, page.locator('#rf-blank')) if touch else page.locator('#rf-blank').click()); until(page, "() => !window.rikuy.files.get('main.tex').includes('Second paragraph')"); settle(page, 500)
    g = page.evaluate(FILE_GEOM)
    check(f'Blank document makes the new document and shows it ({w})', not g['open'] and g['desk'] > 100 and '\\begin{document}' in src(page) and 'Second paragraph' not in src(page), g)
    check(f'no sideways scroll ({w})', page.evaluate('document.documentElement.scrollWidth') <= page.viewport_size['width'])
    if touch:
        return
    # Alt, F, a letter (Word's way to File's New): the letter writes nothing into the document
    load_doc(page, DOC); click_text(page, 'Second paragraph', 3); before = src(page)
    page.keyboard.press('Alt'); settle(page, 150); page.keyboard.press('f'); settle(page, 300)
    opened = page.evaluate(FILE_GEOM)['open']
    page.keyboard.press('n'); settle(page, 250)
    check(f'Alt, F opens File, and a letter typed then writes nothing into the document ({w})', opened and src(page) == before, (opened, src(page)[-60:]))
    page.keyboard.press('Escape'); settle(page, 200)
    if page.evaluate(FILE_GEOM)['open']: page.keyboard.press('Escape'); settle(page, 200)
    # M1: Esc closes File with the Styles pane docked under it
    run_cmd(page, 'styles-pane'); click_text(page, 'Second paragraph', 3)
    open_tab(page, 'File'); page.keyboard.press('Escape'); settle(page, 250)
    check(f'Esc closes File while the Styles pane is docked under it ({w})', not page.evaluate(FILE_GEOM)['open'])
    run_cmd(page, 'styles-pane')
    # L4: the browser's Back closes it (a phone's Back button too)
    open_tab(page, 'File'); page.go_back(); settle(page, 400)
    check(f'the browser\'s Back closes File and leaves Rikuy open ({w})', not page.evaluate(FILE_GEOM)['open'] and page.evaluate('!!window.rikuy && !!document.querySelector(".page")'))
    # M6: a template from File opens with the caret in it
    open_tab(page, 'File'); page.locator('#rf-template').click(); settle(page, 250)
    k0 = src(page); page.locator('body > .pop[role=menu] [role^=menuitem]').first.click(); until(page, '(k) => window.rikuy.files.get(window.rikuy.main) !== k', k0); settle(page, 1200)
    k = src(page); page.keyboard.type('Q'); settle(page, 300)
    check(f'a template chosen from File opens with the caret in it: the first key lands ({w})', not page.evaluate(FILE_GEOM)['open'] and src(page) != k, page.evaluate('document.activeElement.id'))
    # the view's Home, as Word's backstage: a page for each template beside the commands, and the documents kept here
    open_tab(page, 'File'); settle(page, 400); until(page, RECENT)
    h = page.evaluate("""(() => { const h = document.getElementById('rf-home'), r = h && h.checkVisibility() ? h.getBoundingClientRect() : null, c = document.querySelector('#rp-file > .rb-tb').getBoundingClientRect();
      return { home: r && [Math.round(r.left), Math.round(r.width)], rail: Math.round(c.right), tiles: [...document.querySelectorAll('#rf-home .rf-tile')].map((t) => t.getAttribute('aria-label')),
               recent: [...document.querySelectorAll('#rf-home .rf-doc')].map((t) => t.getAttribute('aria-label')) }; })()""")
    shot(page, f'file-home-{tag}')
    check(f'File\'s Home beside the commands: a blank page and every template as a page to press ({w})', h['home'] and h['home'][0] >= h['rail'] - 1 and h['tiles'][:2] == ['New blank document', 'Article template'] and len(h['tiles']) >= 8, h)
    check(f'and the documents kept here, each a press away: the one open before the template is there ({w})', 'Open Untitled' in h['recent'] or any(x.startswith('Open ') for x in h['recent']), h['recent'])
    # N2: the keys in the view: Down along the column, Tab to the pages, the arrows across them, Tab to Recent
    page.focus('#rf-back')
    keys = []
    for k in ('ArrowDown', 'ArrowDown', 'ArrowUp', 'Tab', 'ArrowRight', 'Tab', 'Tab', 'Tab'):
        page.keyboard.press(k); settle(page, 60)
        keys.append(page.evaluate("document.activeElement.getAttribute('aria-label') || document.activeElement.id"))
    app_control = page.evaluate("!!document.getElementById('rf-apps')")
    rest = keys[5:]
    reached_app = not app_control or (rest and rest[0] in ('rf-install', 'rf-desktop-download'))
    if app_control: rest = rest[1:]
    check(f'in File the keys go along the column (Down, Up), Tab to the pages, Right along them, Tab to the app controls, Tab to Recent and round to the column ({w})',
          keys[0] == 'Blank document' and keys[1] == 'New from template' and keys[2] == 'Blank document' and keys[3] == 'New blank document' and keys[4] == 'Article template' and reached_app and len(rest) >= 2 and rest[0].startswith('Open ') and rest[1] == 'Blank document', keys)
    # N3: a dialog opened from File by the keys and closed with Esc gives the focus back to its command
    page.focus('#rf-props'); page.keyboard.press('Enter'); settle(page, 300)
    opened = dialog_open(page)
    page.keyboard.press('Escape'); settle(page, 250)
    check(f'Properties opened from File by the keys and closed with Esc: the focus back on Properties ({w})', opened and page.evaluate("document.activeElement.id") == 'rf-props', page.evaluate("document.activeElement.id"))
    page.get_by_role('button', name='Report template', exact=True).click(); until(page, "() => /report/.test((window.rikuy.files.get(window.rikuy.main) || '').slice(0, 200))"); settle(page, 1200)
    check(f'a press on a template\'s page makes the document and closes File ({w})', not page.evaluate(FILE_GEOM)['open'] and '\\documentclass' in src(page) and 'report' in src(page)[:200], src(page)[:120])


def status_bar(p):
    """Word's status bar: page, words, language at the left; views, zoom slider and zoom at the
    right end, always in view. A click on the word count opens Word Count. Checked on the hosted
    app as pages.py serves it (its status bar has Make available offline too)."""
    import pages
    port = int(os.environ.get('UX_PORT', '8799'))
    srv = pages.start(port, os.environ.get('RIKUY_DIST') or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'dist'))
    try:
        browser = p.chromium.launch()
        for width, dark in ((1920, False), (1366, False), (1366, True), (1280, False), (1100, True), (900, False), (800, True), (700, False)):
            w = '%d px%s' % (width, ', dark' if dark else '')
            ctx = browser.new_context(viewport={'width': width, 'height': 800}, color_scheme='dark' if dark else 'light')
            # (the page's timers seen, as in open_page()'s contexts: settle() waits for them)
            ctx.add_init_script(TIMERS)
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto('http://127.0.0.1:%d/' % port)
            page.wait_for_function('window.rikuy && document.querySelector(".page .it") && document.getElementById("boot").hidden', timeout=60000)
            page.evaluate('() => window.rikuy.ready'); settle(page, 1200)
            g = page.evaluate("""(() => { const s = document.getElementById('status').getBoundingClientRect(), r = (id) => { const e = document.getElementById(id); return e && e.offsetParent ? e.getBoundingClientRect() : null; };
              const v = r('st-views'), z = r('st-zoomv'), sv = document.getElementById('st-save');
              return { right: Math.round(s.right), views: v && [Math.round(v.left), Math.round(v.right)], zoom: z && Math.round(z.right), save: !!sv.offsetParent, saveText: sv.textContent,
                       title: document.getElementById('savestate').title, off: !!(document.getElementById('b-offline') || {}).offsetParent }; })()""")
            shot(page, 'status-' + w.replace(' ', '').replace(',', '-'))
            check(f'the views and the zoom number are whole at the right end of the status bar ({w})', g['views'] and g['zoom'] and g['zoom'] <= g['right'] - 4 and g['views'][1] <= g['right'], g)
            check(f'the line does not say "Saved in this browser" beside the title\'s Saved; the title\'s tooltip says it ({w})', not g['save'] and g['title'].startswith('Saved in this browser'), g)
            if width == 1366 and not dark:
                page.evaluate("document.getElementById('st-save').textContent = 'Not kept in this browser. Save the project as .zip.'"); settle(page, 100)
                check(f'a storage warning still shows in the status bar ({w})', page.evaluate("!!document.getElementById('st-save').offsetParent"))
                page.evaluate("document.getElementById('st-save').textContent = 'Saved in this browser'")
                page.click('#st-words'); settle(page, 400)
                check(f'a click on the word count opens Word Count ({w})', page.evaluate("[...document.querySelectorAll('body > .pop')].some((d) => /Word Count/.test(d.textContent))"))
                page.keyboard.press('Escape')
            check(f'no page errors ({w})', not errors, errors[:3])
            ctx.close()
        # a phone: no room in its status line for Make available offline; the menu panel has it
        for width in (390, 360):
            ctx = browser.new_context(viewport={'width': width, 'height': 800}, has_touch=True, is_mobile=True)
            ctx.add_init_script(TIMERS)
            page = ctx.new_page()
            page.goto('http://127.0.0.1:%d/' % port)
            page.wait_for_function('window.rikuy && document.querySelector(".page .it") && document.getElementById("boot").hidden', timeout=60000)
            page.evaluate('() => window.rikuy.ready'); settle(page, 800)
            tap(page, page.locator('#b-nav'), 300)
            item = page.get_by_role('menuitem', name='Make available offline', exact=True)
            check(f'on a phone the menu panel has Make available offline, 44 px under a finger ({width} px)', item.count() == 1 and item.is_visible() and item.bounding_box()['height'] >= 44)
            shot(page, 'menu-offline-%dpx' % width)
            ctx.close()
        browser.close()
    finally:
        srv.shutdown()


PANES = (('styles-pane', '#stylespane'), ('spelling', '#sp-pane'), ('thesaurus', '.th-pane'), ('selection-pane', '#sel-pane'))
# (the spelling worker has answered for every word of the open document: the Spelling pane then
# shows what it found, not what it has so far)
SPELLED = """() => { const g = window.rikuy, S = g.sp; return !!S && !!S.plan && S.planModel === g.model && [...S.plan.words].every(([d, ws]) => S.failed.has(d) || [...ws].every((w) => S.known.has(d) && S.known.get(d).has(w))); }"""
# (the thesaurus worker has answered the word looked up: the pane has its meanings, at its full height)
LOOKED_UP = "() => { const s = document.querySelector('#th-pane .fr-st'); return !!s && !/^Looking up/.test(s.textContent); }"
GEOM = """(sel) => { const p = document.querySelector(sel), r = p && p.checkVisibility() ? p.getBoundingClientRect() : null, rb = document.getElementById('ribbon').getBoundingClientRect(),
  st = document.getElementById('status').getBoundingClientRect(), d = document.getElementById('desk').getBoundingClientRect();
  return r && { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), ribbon: Math.round(rb.bottom), status: Math.round(st.top), desk: Math.round(d.right), win: innerWidth }; }"""


def panes(page, w):
    """Word's task panes (Styles, Editor, Thesaurus, Selection) dock at the window's right under the ribbon,
    and the page moves over: nothing of the ribbon or the page is under them. On a phone they are
    sheets at the screen's foot."""
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    tag = w.replace(' ', '').replace(',', '-')
    load_doc(page, DOC + '')
    click_text(page, 'Second paragraph', 3)
    for cmd, sel in PANES:
        click_text(page, 'Second paragraph', 3)
        if cmd == 'spelling':
            until(page, SPELLED)
        run_cmd(page, cmd); settle(page, 700)
        if cmd == 'thesaurus':
            until(page, LOOKED_UP)
        g = page.evaluate(GEOM, sel)
        shot(page, f'pane-{cmd}-{tag}')
        if not touch:
            check(f'{cmd}: docked at the right, from under the ribbon to the status bar, the page beside it ({w})',
                  g and g['right'] == g['win'] and g['top'] >= g['ribbon'] - 1 and abs(g['bottom'] - g['status']) <= 1 and g['desk'] <= g['left'] + 1, g)
            # the ribbon stays live with the focus in the pane, as Word's does (it greyed every
            # button while the Thesaurus's box had the focus)
            page.evaluate("(s) => { const p = document.querySelector(s), f = p.querySelector('input') || [...p.querySelectorAll('button')].find((b) => b.checkVisibility() && !b.classList.contains('pop-x')) || p.querySelector('.pop-x'); if (f) f.focus(); }", sel); settle(page, 300)
            rb = page.evaluate("(s) => [document.activeElement && !!document.activeElement.closest(s), document.getElementById('rb-b').disabled, document.getElementById('rc-align-center').disabled]", sel)
            check(f'{cmd}: with the focus in the pane, the ribbon\'s Bold and Center stay enabled ({w})', rb == [True, False, False], rb)
        else:
            check(f'{cmd}: a sheet inside the screen ({w})', g and g['left'] >= 0 and g['right'] <= g['win'] and g['bottom'] <= page.viewport_size['height'], g)
        page.keyboard.press('Escape') if cmd != 'styles-pane' else run_cmd(page, 'styles-pane')
        page.evaluate("(s) => { const p = document.querySelector(s); if (p && p.checkVisibility()) { const x = p.querySelector('.pop-x'); if (x) x.click(); } }", sel)
        settle(page, 300)
        g = page.evaluate(GEOM, sel)
        check(f'{cmd}: closed, the page has the width back ({w})', g is None, g)
    check(f'no sideways scroll ({w})', page.evaluate('document.documentElement.scrollWidth') <= page.viewport_size['width'])


def doc_name(page, w):
    """Word names the open document at the top, on a phone too. Where the bar's middle has room
    (from about 520 px) the name is there; on a phone the menu panel (the bar's first button)
    starts with it and whether it is saved."""
    width = page.viewport_size['width']
    tag = w.replace(' ', '').replace(',', '-')
    name = page.evaluate("document.getElementById('docname')").get('textContent') if False else page.evaluate("document.getElementById('docname').textContent")
    shown = page.evaluate("(() => { const d = document.getElementById('docname'); const r = d.getBoundingClientRect(); return d.checkVisibility() ? Math.round(r.width) : 0; })()")
    if width >= 520:
        check(f'the bar shows the document\'s name, a few words of it at least ({w})', shown >= 80, shown)
    page.locator('#b-nav').click(); settle(page, 300)
    shot(page, f'menu-panel-{tag}')
    head = page.evaluate("(() => { const d = document.getElementById('nav-doc'); return d.checkVisibility() ? d.innerText : ''; })()")
    if width <= 980:
        check(f'the menu panel starts with the document\'s name and Saved ({w})', head.startswith(name) and 'Saved' in head, (name, head))
    page.locator('#nav-close').click(); settle(page, 200)
    check(f'no sideways scroll ({w})', page.evaluate('document.documentElement.scrollWidth') <= width)


def sample_spelling(page, w):
    """The document a newcomer opens first has no red marks: its words of the trade are its own
    list (% rikuy: words, what Add to Dictionary writes) and it is spelled as its language."""
    try:
        page.wait_for_function("document.getElementById('st-lang') && document.getElementById('st-lang').dataset.st === 'ok'", timeout=15000)
    except Exception:
        pass
    st = page.evaluate("[document.getElementById('st-lang').textContent, document.getElementById('st-lang').dataset.st, (window.rikuy.sp && window.rikuy.sp.bad || []).length]")
    check(f'the sample opens with no spelling errors ({w})', st[1] == 'ok' and st[2] == 0 and 'spelling error' not in st[0], st)
    # and Learn Rikuy, the document Help opens next: no red line under Rikuy, LaTeX, Ctrl or Esc
    page.evaluate("window.rikuy.runCommand('help-tour')")
    until(page, "() => /Learn Rikuy/.test(document.getElementById('pages').textContent) && window.rikuy.sp && window.rikuy.sp.planModel === window.rikuy.model && document.getElementById('st-lang').dataset.st === 'ok'", timeout=15000)
    settle(page, 300)
    words = page.evaluate("[...new Set((window.rikuy.sp && window.rikuy.sp.bad || []).map((x) => x.w))]")
    check(f'Learn Rikuy opens with no spelling errors ({w})', not words, words)


def pdf_bar(page, w):
    """On a phone the PDF pane's bar says what TeX made in full and keeps every control whole and
    under a finger: two rows (what TeX made and Close; the engine, shell escape, Recompile and
    Download)."""
    tag = w.replace(' ', '').replace(',', '-')
    page.evaluate('window.rikuy.togglePdf(true)')
    try:
        page.wait_for_function('document.querySelector("#pdf-host canvas, #pdf-host .pdfpage, #pdf-host img") || /could not|error/i.test(document.getElementById("pdf-status").textContent)', timeout=120000)
    except Exception:
        pass
    settle(page, 800)
    g = page.evaluate("""(() => { const W = innerWidth, s = document.getElementById('pdf-status');
      const box = (id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.height)]; };
      return { cut: s.scrollWidth > s.clientWidth + 1, status: s.textContent, W, x: box('pdf-x'), re: box('pdf-re'), dl: box('pdf-dl'), eng: box('pdf-engine'),
               sh: (() => { const r = document.querySelector('.pdf-shell').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.top)]; })(),
               shell: document.querySelector('.pdf-shell').innerText.trim(), bar: Math.round(document.querySelector('.pdf-bar').getBoundingClientRect().height) }; })()""")
    shot(page, f'pdf-bar-{tag}')
    check(f'the PDF bar says what TeX made in full ({w})', not g['cut'] and g['status'], g)
    check(f'Close, the engine, Recompile and Download are whole inside the screen ({w})', all(0 <= g[k][0] and g[k][1] <= g['W'] for k in ('x', 're', 'dl', 'eng')) and g['shell'] in ('Shell escape', 'Shell'), g)
    check(f'in two rows ({w})', g['bar'] <= 2 * 44 + 16, g)
    check(f'and 44 px under a finger ({w})', all(g[k][2] >= 44 for k in ('x', 're', 'dl', 'eng')), g)


def download_pdf(page, w):
    """Download PDF before any PDF is made compiles first: while it does, the status bar says what
    TeX is doing (Word shows a PDF being published there), and goes quiet again after."""
    if not os.path.isfile(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'dist', 'tex', 'tree.wasm')):
        print('SKIP download_pdf: no dist/tex'); return
    seen = []
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    with page.expect_download(timeout=180000) as d:
        if touch:
            # (a phone's one Download button, then its menu's Download PDF)
            tap(page, page.locator('#rb-dl-menu'), 250)
            tap(page, page.locator('body > .pop [role=menuitem][aria-label="Download PDF"]'))
        else:
            page.click('#rb-pdf')
        # (a sample of the status bar every 250 ms while TeX works: what it says over that time is under test)
        for _ in range(60):
            page.wait_for_timeout(250)
            t = page.evaluate("(() => { const s = document.getElementById('st-save'); return s.checkVisibility() ? s.textContent : ''; })()")
            if t: seen.append(t)
            if not page.evaluate("window.rikuy.pdfBusy"): break
    shot(page, 'download-pdf-' + w.replace(' ', '').replace(',', '-'))
    # (what it said is a sample every 250 ms of TeX's own progress, which steps it catches differing
    # from run to run whatever the waits: kept where the check fails, for the failure's words)
    said = any(x.startswith('Making the PDF: ') and len(x) > 18 for x in seen)
    check(f'while Download PDF compiles, the status bar says what TeX is doing ({w})', said, '' if said else seen[:4])
    check(f'the PDF comes, and the status bar is quiet again ({w})', d.value.suggested_filename.endswith('.pdf') and not page.evaluate("document.getElementById('st-save').checkVisibility()"), d.value.suggested_filename)


def first_comment(page, w):
    """A browser has no account name, as Word has: the first comment from it asks for one, the
    name box first; Enter there goes on to the comment; Comment with no name says why."""
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    load_doc(page, DOC)
    select_text(page, 'bold word')
    run_cmd(page, 'comment-new'); settle(page, 300)
    TEXT = "document.activeElement.matches('input[type=text], input:not([type]), textarea')"
    if touch:
        # (under a finger the box opens with no field focused, so the phone's keyboard does not
        # cover it; a tap on the name brings it)
        check(f'on a phone the comment opens with no text field focused ({w})', not page.evaluate(TEXT))
        tap(page, page.locator('.pop-comment .share-name'), 150)
    first = page.evaluate("document.activeElement.getAttribute('aria-label')")
    check(f'the first comment\'s box starts at the name ({w})', first == 'Your name, shown with your comments and changes', first)
    page.locator('.pop-comment textarea').fill('Is this the right word?')
    page.locator('.pop-comment').get_by_role('button', name='Comment', exact=True).click(); settle(page, 250)
    g = page.evaluate("[document.activeElement.getAttribute('aria-invalid'), (document.querySelector('.cm-hint') || {}).textContent, document.querySelector('.cm-hint').checkVisibility()]")
    shot(page, 'first-comment-' + w.replace(' ', '').replace(',', '-'))
    check(f'Comment with no name says to type one, the name box marked ({w})', g[0] == 'true' and g[2] and 'your name' in (g[1] or '').lower(), g)
    page.keyboard.type('Ana'); page.keyboard.press('Enter'); settle(page, 150)
    check(f'Enter in the name box goes on to the comment ({w})', page.evaluate("document.activeElement.tagName") == 'TEXTAREA' and not page.evaluate("document.querySelector('.cm-hint').checkVisibility()"))
    page.keyboard.press('Control+Enter'); settle(page, 300)
    check(f'Ctrl+Enter sends it into the source ({w})', 'Ana' in src(page) and 'Is this the right word?' in src(page), src(page)[-200:])
    run_cmd(page, 'comment-new'); settle(page, 300)
    if touch:
        check(f'on a phone the next one too opens with no text field focused ({w})', not page.evaluate(TEXT))
        tap(page, page.locator('.pop-comment textarea'), 150)
    check(f'the next comment starts at the comment, the name known ({w})', page.evaluate("document.activeElement.tagName") == 'TEXTAREA' and page.locator('.pop-comment .share-name').count() == 0)
    page.keyboard.press('Escape')


MV = """(() => { const d = document.getElementById('desk'), sp = [...document.querySelectorAll('#pages .it.p span.t')], r = sp[0].getBoundingClientRect(), m = document.getElementById('sv-mobile');
  const wide = sp.filter((x) => { const b = x.getBoundingClientRect(); return b.right > d.getBoundingClientRect().right + 1 || b.left < -1; }).length;
  return { web: document.body.classList.contains('pg-web'), pressed: m.getAttribute('aria-pressed'), shown: m.checkVisibility(), tap: Math.round(m.getBoundingClientRect().height),
           font: parseFloat(getComputedStyle(sp[0]).fontSize), out: wide, scroll: document.documentElement.scrollWidth - innerWidth, desk: d.scrollWidth - d.clientWidth, zoom: document.getElementById('zoomv').textContent }; })()"""


def tap_text(page, text, k=0):
    """A tap on the page k letters into the first place text is drawn, as a finger puts the caret."""
    at = page.evaluate("""([t, k]) => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes(t)); if (!s) return null;
      s.scrollIntoView({ block: 'center' }); const i = s.textContent.indexOf(t) + k, r = document.createRange(); r.setStart(s.firstChild, i); r.setEnd(s.firstChild, i + 1);
      const b = r.getBoundingClientRect(); return [b.left + 1, b.top + b.height / 2]; }""", [text, k])
    tap(page, (at[0], at[1]), 250)


def mobile_view(page, w):
    """Word's phone app opens a document in Mobile View, its text reflowed to the screen. Rikuy's
    is Web Layout, the default under 700 px: the text at its actual size, no sideways scroll;
    typing, selecting, the phone's ribbon row and the on-screen keyboard work in it; Print Layout
    is one tap away (Mobile View in the status bar) and the choice is kept on this device."""
    tag = w.replace(' ', '').replace(',', '-')
    g = page.evaluate(MV)
    shot(page, f'mobile-view-{tag}')
    check(f'a phone opens in Mobile View, its toggle pressed and 44 px in the status bar ({w})', g['web'] and g['pressed'] == 'true' and g['shown'] and g['tap'] >= 44, g)
    check(f'the text at its actual size or more, every line inside the screen, no sideways scroll ({w})', g['font'] >= 13 and g['out'] == 0 and g['scroll'] <= 0 and g['desk'] <= 1 and g['zoom'] == '100%', g)
    load_doc(page, DOC); settle(page, 300)
    # typing, by a tap
    tap_text(page, 'Second paragraph', 3)
    page.keyboard.type('Z'); settle(page, 250)
    check(f'a tap puts the caret in the words and typing lands there ({w})', 'SecZond paragraph' in src(page), src(page)[-80:])
    page.keyboard.press('Backspace'); settle(page, 200)
    page.keyboard.press('Enter'); page.keyboard.type('New one.'); settle(page, 300)
    check(f'Enter makes a new paragraph ({w})', 'Sec\n\nNew one.ond paragraph' in src(page), src(page)[-80:])
    page.evaluate('window.rikuy.undo()'); page.evaluate('window.rikuy.undo()'); settle(page, 200)
    # the phone's ribbon row on a selection
    select_text(page, 'bold word'); settle(page, 200)
    tap(page, page.locator('#rb-b'), 250)
    check(f'Bold in the phone\'s ribbon row on a selection ({w})', '\\textbf{bold word}' in src(page), src(page)[-120:])
    page.evaluate('window.rikuy.undo()'); settle(page, 150)
    tap_text(page, 'Second paragraph', 2)
    page.locator('#rb-style').select_option('section'); settle(page, 300)
    check(f'the style list makes the paragraph Heading 1 ({w})', '\\section{Second paragraph here.}' in src(page), src(page)[-120:])
    page.evaluate('window.rikuy.undo()'); settle(page, 150)
    # the on-screen keyboard (a phone's browser reports it as a shorter visual viewport): the caret stays in sight above it
    tap_text(page, 'Second paragraph', 6)
    page.evaluate("""() => { const vv = visualViewport, H = innerHeight - 320; Object.defineProperty(vv, 'height', { configurable: true, get: () => H }); vv.dispatchEvent(new Event('resize')); }""")
    settle(page, 300)
    page.keyboard.type('Y'); settle(page, 400)
    caret = page.evaluate("(() => { const r = getSelection().getRangeAt(0).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight - 320]; })()")
    check(f'with the on-screen keyboard up, typing lands and the caret is above it ({w})', 'SecondY paragraph' in src(page) and caret[1] <= caret[2] and caret[0] >= 0, (caret, src(page)[-60:]))
    page.evaluate("() => { delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize')); }")
    page.evaluate('window.rikuy.undo()'); settle(page, 150)
    # the zoom button: the text a quarter larger, and back
    seen = []
    for _ in range(2):
        tap(page, page.locator('#zoomv'), 300); seen.append(page.evaluate(MV))
    check(f'the zoom button makes the text a quarter larger and back, lines still inside the screen ({w})', seen[0]['zoom'] == '125%' and seen[0]['font'] > g['font'] * 1.2 and seen[0]['out'] == 0 and seen[0]['desk'] <= 1 and seen[1]['zoom'] == '100%', [(x['zoom'], x['font'], x['out']) for x in seen])
    # Print Layout one tap away, kept on this device
    tap(page, page.locator('#sv-mobile'), 400)
    g2 = page.evaluate(MV)
    shot(page, f'mobile-view-off-{tag}')
    check(f'a tap on Mobile View gives Print Layout, TeX\'s pages ({w})', not g2['web'] and g2['pressed'] == 'false' and page.evaluate("document.querySelectorAll('#pages .page').length") >= 1, g2)
    page.reload(); page.wait_for_function('window.rikuy && document.querySelector(".page .it") && document.getElementById("boot").hidden', timeout=20000); settle(page, 400)
    check(f'Print Layout, chosen, is what this phone opens with next ({w})', not page.evaluate(MV)['web'])
    tap(page, page.locator('#sv-mobile'), 400)
    page.reload(); page.wait_for_function('window.rikuy && document.querySelector(".page .it") && document.getElementById("boot").hidden', timeout=20000); settle(page, 400)
    check(f'and Mobile View again, once chosen again ({w})', page.evaluate(MV)['web'])


def wide_print(page, w):
    """A wide window keeps Print Layout as its default, and has no Mobile View button."""
    g = page.evaluate("[document.body.classList.contains('pg-web'), document.getElementById('sv-mobile').checkVisibility()]")
    check(f'a wide window opens in Print Layout, without the Mobile View button ({w})', g == [False, False], g)


HELP = """(() => { const p = document.getElementById('helppane'), pop = document.querySelector('body > .pop.pop-help'), rb = document.getElementById('ribbon').getBoundingClientRect(),
  st = document.getElementById('status').getBoundingClientRect(), d = document.getElementById('desk').getBoundingClientRect();
  const r = p && p.checkVisibility() ? p.getBoundingClientRect() : null;
  return { pane: r && { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }, pop: !!pop, ribbon: Math.round(rb.bottom), status: Math.round(st.top), desk: Math.round(d.right), win: innerWidth,
           text: p ? p.innerText.slice(0, 3000) : '' }; })()"""


def help_pane(page, w):
    """Word's Help is a pane at the window's right, beside the page, that stays while the page is
    worked on. Rikuy's: the dialog "How Rikuy works", docked; a press on the page and typing leave
    it; Close, Esc in it, or Help pressed again close it. A phone keeps the sheet it was."""
    tag = w.replace(' ', '').replace(',', '-')
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    load_doc(page, DOC)
    if touch:
        tap(page, page.locator('#b-nav'), 250)
        tap(page, page.get_by_role('menu', name='Actions', exact=True).get_by_role('menuitem', name='Help', exact=True), 400)
        g = page.evaluate(HELP)
        shot(page, f'help-{tag}')
        check(f'on a phone Help is the sheet it was, inside the screen ({w})', g['pop'] and not g['pane'], g)
        tap(page, page.get_by_role('dialog', name='How Rikuy works', exact=True).get_by_role('button', name='Close', exact=True))
        return
    page.locator('#b-help').click(); settle(page, 400)
    g = page.evaluate(HELP)
    shot(page, f'help-{tag}')
    d = page.get_by_role('dialog', name='How Rikuy works', exact=True)
    check(f'Help opens as a pane at the right, under the ribbon to the status bar, the page beside it ({w})', g['pane'] and not g['pop'] and g['pane']['right'] == g['win'] and g['pane']['top'] >= g['ribbon'] - 1 and abs(g['pane']['bottom'] - g['status']) <= 1 and g['desk'] <= g['pane']['left'] + 1 and 'Download gives you the paper' in g['text'], g)
    check(f'it is the dialog "How Rikuy works", not modal, with its Close button ({w})', d.count() == 1 and d.get_attribute('aria-modal') is None and d.get_by_role('button', name='Close', exact=True).count() == 1)
    click_text(page, 'Second paragraph', 3)
    page.keyboard.type('Z'); settle(page, 250)
    check(f'a press on the page and typing leave the pane open ({w})', page.evaluate(HELP)['pane'] and 'SecZond paragraph' in src(page), src(page)[-60:])
    page.locator('#b-help').click(); settle(page, 300)
    check(f'Help pressed again closes it ({w})', not page.evaluate(HELP)['pane'])
    page.locator('#b-help').click(); settle(page, 300)
    page.locator('#helppane').get_by_role('button', name='Close', exact=True).click(); settle(page, 250)
    check(f'its Close button closes it, the page whole again ({w})', not page.evaluate(HELP)['pane'] and page.evaluate(HELP)['desk'] == page.evaluate('innerWidth') or not page.evaluate(HELP)['pane'], page.evaluate(HELP))
    page.locator('#b-help').click(); settle(page, 300)
    page.locator('#helppane .pop-x').focus(); page.keyboard.press('Escape'); settle(page, 250)
    check(f'Esc in it closes it ({w})', not page.evaluate(HELP)['pane'])
    # the Help tab's How it works opens the same pane
    page.evaluate("window.rikuy.runCommand('help-how')")
    settle(page, 300)
    check(f'the Help tab opens the same pane ({w})', page.evaluate(HELP)['pane'])
    page.evaluate('window.rikuy.closeHelpPane()')


LONG = '\\documentclass{article}\n\\begin{document}\n' + ''.join('\\section{Part %d}\nWords of part %d, a paragraph long enough to fill a line or two of the page with plain text.\n\n' % (i, i) for i in range(1, 90)) + 'Here is a mispeled word.\n\\end{document}\n'


def caret_back(page, w):
    """The caret is where it was when a pane, Find and Replace, Go To, the Navigation pane, the
    Thesaurus or the status bar's Word Count close with Esc, though a docked pane laid the page out
    again at a new zoom; a pane opening keeps the caret's line on the screen."""
    def lands(name, mark):
        page.keyboard.type(mark); settle(page, 250)
        t = src(page)
        # (Spelling selects the misspelling it shows, as Word's Editor does: the key types over it)
        ok = ('Words of part 4%s' % mark) in t or ('Words of part %s4' % mark) in t or (name.startswith('Spelling') and 'Here is a %s word.' % mark in t)
        check(f'{name}, then Esc: the next key lands at the caret (Spelling: over the misspelling it showed), not at the start ({w})', ok and '\\section{%sPart' % mark not in t, [l for l in t.splitlines() if mark in l][:2])
        page.keyboard.press('Control+z'); settle(page, 150)
    load_doc(page, LONG); settle(page, 400)
    # (F7 opens at the misspelling after the caret, once the spelling worker has found it)
    until(page, "() => ((window.rikuy.sp || {}).bad || []).some((x) => x.w === 'mispeled')")
    for name, how in (('Spelling (F7), docked', lambda: page.keyboard.press('F7')),
                      ('Find and Replace (Ctrl+H)', lambda: page.keyboard.press('Control+h')),
                      ('Go To (Ctrl+G)', lambda: page.keyboard.press('Control+g')),
                      ('the Navigation pane\'s search (Ctrl+F)', lambda: page.keyboard.press('Control+f')),
                      ('the Thesaurus (Shift+F7)', lambda: page.keyboard.press('Shift+F7')),
                      ('Word Count from the status bar', lambda: page.locator('#st-words').click())):
        click_text(page, 'Words of part 4', 15)
        page.evaluate("document.getElementById('pages').focus()")
        # (full: the page laid out again at the docked pane's zoom, 150 ms after the desk narrowed,
        # before Esc, and again once it widened, before the key: what this part is about)
        how(); settle(page, 900, full=True)
        page.keyboard.press('Escape'); settle(page, 400, full=True)
        if page.evaluate("!!document.querySelector('#sp-pane:not([hidden]), .th-pane:not([hidden])') && document.activeElement.id !== 'pages'"):
            page.keyboard.press('Escape'); settle(page, 300)
        lands(name, 'Q')
        page.evaluate("window.rikuy.toggleNav && window.rikuy.toggleNav(false)"); page.evaluate("document.querySelectorAll('#sp-pane, .th-pane').forEach((d) => d.hidden = true)")
    # a press on a blank part of the title bar or of the status bar, as Word's leaves the caret where
    # it is: it took the focus to the page's body, the next keys went nowhere and Ctrl+A selected
    # every word of the interface
    BLANK = """(sel) => { const b = document.querySelector(sel).getBoundingClientRect(), y = Math.round(b.top + b.height / 2);
      for (let x = Math.round(b.right) - 4; x > b.left; x -= 3) { const e = document.elementFromPoint(x, y); if (e && e.closest(sel) && !e.closest('button, input, select, textarea, a, [role=button], [tabindex], .zoom, label')) return [x, y]; }
      return null; }"""
    for name, sel in (('a press on the title bar where no control is', '#bar'), ('a press on the status bar where no control is', '#status')):
        at = page.evaluate(BLANK, sel)
        click_text(page, 'Words of part 4', 15)
        if not at:
            check(f'{name}: a blank place found ({w})', False)
            continue
        page.mouse.click(at[0], at[1]); settle(page, 200)
        page.keyboard.type('Q'); settle(page, 250)
        t = src(page)
        check(f'{name}: the next key lands at the caret ({w})', 'Words of part 4Q' in t or 'Words of part Q4' in t, [l for l in t.split('\n') if 'Q' in l][:2])
        page.keyboard.press('Control+z'); settle(page, 150)
        page.mouse.click(at[0], at[1]); settle(page, 200)
        page.keyboard.press('Control+a'); settle(page, 200)
        check(f'{name}, then Ctrl+A: the document\'s text is selected, no word of the interface ({w})',
              page.evaluate("(() => { const s = getSelection(); return s.rangeCount > 0 && document.getElementById('pages').contains(s.getRangeAt(0).commonAncestorContainer) && s.toString().length > 0; })()"))
        page.keyboard.press('ArrowRight'); settle(page, 150)
    # a pane docked on a long document: the caret's line stays on the screen
    click_text(page, 'Words of part 40', 5)
    page.evaluate("(() => { const s = getSelection().getRangeAt(0).getBoundingClientRect(); document.getElementById('desk').scrollTop += s.top - 300; })()")
    settle(page, 200)
    y0 = page.evaluate("getSelection().getRangeAt(0).getBoundingClientRect().top")
    run_cmd(page, 'styles-pane'); settle(page, 900, full=True)
    y1 = page.evaluate("(() => { const r = getSelection().getRangeAt(0).getBoundingClientRect(), d = document.getElementById('desk').getBoundingClientRect(); return [Math.round(r.top), Math.round(d.top), Math.round(d.bottom)]; })()")
    check(f'the Styles pane docking keeps the caret\'s line on the screen, near where it was ({w})', y1[1] <= y1[0] <= y1[2] and abs(y1[0] - y0) < 120, (y0, y1))
    run_cmd(page, 'styles-pane')


def pane_room(page, w):
    """One task pane docks at a time (a second one asked for takes its place), and only while the
    page keeps 560 px beside it; else it lies over the page's right side and the page keeps its
    width. Never wider than the window."""
    G = """(() => { const d = document.getElementById('desk'), ps = [...document.querySelectorAll('#main > .stp, #main > .sp-pane, #main > .help-pane')].filter((e) => e.checkVisibility());
      return { desk: Math.round(d.clientWidth), panes: ps.map((e) => e.id || e.className.split(' ')[0]), float: ps.map((e) => e.classList.contains('pane-float')), scroll: document.documentElement.scrollWidth - innerWidth,
               right: Math.max(0, ...ps.map((e) => Math.round(e.getBoundingClientRect().right))) - innerWidth }; })()"""
    load_doc(page, DOC); click_text(page, 'Second paragraph', 3)
    run_cmd(page, 'styles-pane'); settle(page, 500)
    page.keyboard.press('F7'); settle(page, 900)
    g = page.evaluate(G)
    check(f'Spelling asked for with Styles docked takes its place: one pane at a time ({w})', g['panes'] == ['sp-pane'] and g['scroll'] <= 0, g)
    page.evaluate('window.rikuy.toggleNav(true)'); page.keyboard.press('Shift+F7'); settle(page, 900)
    g = page.evaluate(G)
    check(f'with the side panel and the Thesaurus too, nothing runs past the window ({w})', len(g['panes']) == 1 and g['scroll'] <= 0 and g['right'] <= 0, g)
    page.evaluate('window.rikuy.toggleNav(false)'); page.evaluate("document.querySelectorAll('#sp-pane, .th-pane').forEach((d) => d.hidden = true)"); settle(page, 300)
    page.evaluate('window.rikuy.togglePdf(true)'); settle(page, 600)
    click_text(page, 'Second paragraph', 3); run_cmd(page, 'styles-pane'); settle(page, 800)
    g = page.evaluate(G)
    shot(page, 'pane-room-' + w.replace(' ', '').replace(',', '-'))
    want_float = page.viewport_size['width'] < 1400
    check(f'beside the PDF pane the Styles pane {"lies over the page, which keeps its width" if want_float else "docks, the page keeping 560 px"} ({w})', g['panes'] == ['stylespane'] and (g['float'] == [True] and g['desk'] >= 400 if want_float else g['float'] == [False] and g['desk'] >= 560) and g['scroll'] <= 0, g)
    run_cmd(page, 'styles-pane'); page.evaluate('window.rikuy.togglePdf(false)')


def lows(page, w):
    """The review's lows: the phone menu's zoom item has no icon of another action; a tablet's status
    bar has its views in sight; the zoom number and the comment boxes are 44 px under a finger."""
    width = page.viewport_size['width']
    if width <= 520:
        tap(page, page.locator('#b-nav'), 250)
        z = page.evaluate("(() => { const a = document.querySelector('#nav-acts [data-for=zoomv]'); return a ? a.querySelectorAll('svg').length : -1; })()")
        check(f'the menu panel\'s zoom item has no icon of another action ({w})', z == 0, z)
        tap(page, page.locator('#nav-close'), 200)
        load_doc(page, DOC); select_text(page, 'bold word'); run_cmd(page, 'comment-new')
        h = page.evaluate("[...document.querySelectorAll('.pop-comment .share-name, .pop-comment textarea')].map((e) => Math.round(e.getBoundingClientRect().height))")
        check(f'a comment\'s name and text boxes are 44 px under a finger ({w})', h and min(h) >= 44, h)
        page.keyboard.press('Escape')
    else:
        g = page.evaluate("""(() => { const s = document.getElementById('status').getBoundingClientRect(), v = document.getElementById('st-views').getBoundingClientRect(), z = document.getElementById('st-zoomv');
          return { views: [Math.round(v.left), Math.round(v.right)], status: [Math.round(s.left), Math.round(s.right)], zoom: z.checkVisibility() ? Math.round(z.getBoundingClientRect().width) : null }; })()""")
        check(f'a tablet\'s status bar has Page, LaTeX and PDF whole in sight ({w})', g['views'][0] >= g['status'][0] and g['views'][1] <= g['status'][1], g)
        if g['zoom'] is not None:
            check(f'its zoom number is 44 px wide under a finger ({w})', g['zoom'] >= 44, g)


TOP = """(() => { const D = document.getElementById('desk').getBoundingClientRect();
  for (const fy of [16, 48, 96]) { const r = document.caretRangeFromPoint(D.left + D.width / 2, D.top + fy); if (r && r.startContainer.textContent) { const m = /part (\\d+)|Part (\\d+)/.exec(r.startContainer.textContent); if (m) return +(m[1] || m[2]); } }
  return null; })()"""


def place_kept(page, w):
    """Mobile View off and on (a phone) and View › Web Layout on and off (a desktop) lay every line
    out again: the reader's place stays on the screen (the text at the top, or the caret)."""
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    load_doc(page, LONG); settle(page, 500)
    page.evaluate("(() => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('Words of part 37')); document.getElementById('desk').scrollTop += s.getBoundingClientRect().top - document.getElementById('desk').getBoundingClientRect().top - 30; })()")
    settle(page, 300)
    t0 = page.evaluate(TOP)
    flip = (lambda: tap(page, page.locator('#sv-mobile'))) if touch else (lambda: run_cmd(page, 'web-layout'))
    seen = []
    for _ in range(2):
        flip(); settle(page, 700); seen.append(page.evaluate(TOP))
    check(f'{"Mobile View off and on" if touch else "Web Layout on and off"}: the text at the window\'s top stays the same part ({w})', t0 == 37 and all(x is not None and abs(x - 37) <= 1 for x in seen), (t0, seen))
    # with the caret in view: it stays in view, near where it was
    if not touch:
        click_text(page, 'Words of part 40', 4)
        page.evaluate("(() => { const q = getSelection().getRangeAt(0).getBoundingClientRect(), d = document.getElementById('desk'); d.scrollTop += q.top - d.getBoundingClientRect().top - 200; })()"); settle(page, 300)
        y0 = page.evaluate("getSelection().getRangeAt(0).getBoundingClientRect().top")
        run_cmd(page, 'web-layout'); settle(page, 700)
        y1 = page.evaluate("(() => { const r = getSelection().getRangeAt(0).getBoundingClientRect(), d = document.getElementById('desk').getBoundingClientRect(); return [Math.round(r.top), Math.round(d.top), Math.round(d.bottom)]; })()")
        check(f'Web Layout with the caret in view: the caret stays in view, near where it was ({w})', y1[1] <= y1[0] <= y1[2] and abs(y1[0] - y0) < 60, (y0, y1))
        run_cmd(page, 'web-layout')


def place_relayout(page, w):
    """Whatever lays the pages out again leaves the reader's place where it was: a font that comes
    late, and a phone turned to landscape and back. The pass takes the pages away and builds them
    again, and the browser cut the view's scroll to what was built: the opening document, read at
    section 2 in Print Layout, went back to the abstract."""
    PARA = """() => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('The page and the source')), d = document.getElementById('desk').getBoundingClientRect();
      return s ? Math.round(s.getBoundingClientRect().top - d.top) : null; }"""
    page.evaluate("(() => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('The page and the source')); const d = document.getElementById('desk'); d.scrollTop += s.getBoundingClientRect().top - d.getBoundingClientRect().top - 30; })()")
    settle(page, 300)
    y0 = page.evaluate(PARA)
    # (a font arriving: the browser's own event, as the hosted page's fonts come after it)
    page.evaluate("document.fonts.dispatchEvent(new Event('loadingdone'))")
    settle(page, 300, full=True)
    y1 = page.evaluate(PARA)
    check(f'a font that comes late leaves the paragraph read where it was ({w})', y0 == 30 and y1 is not None and abs(y1 - y0) <= 2, (y0, y1))
    # (turned: the section read, its heading or its first lines, still in the window; the pages
    # break elsewhere at landscape's zoom, so the heading can end a page there)
    SEEN = """() => { const d = document.getElementById('desk').getBoundingClientRect(), r = [...document.querySelectorAll('#pages span.t')].filter((x) => /The round trip|The page and the source/.test(x.textContent)).map((x) => x.getBoundingClientRect());
      return [r.some((q) => q.top >= d.top && q.bottom <= d.bottom), ...r.map((q) => Math.round(q.top - d.top)), Math.round(d.height)]; }"""
    vp = page.viewport_size
    page.set_viewport_size({'width': vp['height'], 'height': vp['width']}); settle(page, 700, full=True)
    land = page.evaluate(SEEN)
    zooms = page.evaluate("[document.getElementById('zoomv').textContent, document.getElementById('st-zoomv').textContent]")
    page.set_viewport_size(vp); settle(page, 700, full=True)
    back = page.evaluate(SEEN)
    check(f'turned to landscape and back, the section read stays in the window ({w})', land[0] and back[0], (land, back))
    check(f'turned to landscape, the status bar\'s zoom says the bar\'s ({w})', zooms[0] == zooms[1], zooms)


def verify_lows(page, w):
    """The verification's lows: the top bar's zoom says the status bar's percentage (Word shows the
    percentage; Fit width is what a press does); Help narrowed below 1000 px becomes a sheet; a
    window that opened under 700 px and widens leaves Mobile View, and goes back to it narrowed
    again; File's Download row stays in its column."""
    g = page.evaluate("[document.getElementById('zoomv').textContent, document.getElementById('st-zoomv').textContent]")
    check(f'the top bar\'s zoom and the status bar\'s say the same percentage ({w})', g[0] == g[1] and g[0].endswith('%'), g)
    page.locator('#b-help').click(); settle(page, 400)
    page.set_viewport_size({'width': 900, 'height': 800}); settle(page, 600)
    h = page.evaluate("(() => { const p = document.getElementById('helppane'), r = p.getBoundingClientRect(), d = document.getElementById('desk'); return [getComputedStyle(p).position, Math.round(r.left), Math.round(r.right), innerWidth, d.clientWidth]; })()")
    check(f'Help narrowed below 1000 px is a sheet at the corner, the page not squeezed ({w})', h[0] == 'fixed' and h[1] >= 0 and h[2] <= h[3] and h[4] > 700, h)
    page.evaluate('window.rikuy.closeHelpPane()')
    page.set_viewport_size({'width': 1366, 'height': 800}); settle(page, 500)
    open_tab(page, 'File'); settle(page, 300)
    d = page.evaluate("(() => { const c = document.querySelector('#rp-file > .rb-tb').getBoundingClientRect(), b = [...document.querySelectorAll('#rp-file .rb-dl button')].filter((x) => x.offsetParent); return [Math.round(c.right), Math.max(...b.map((x) => Math.round(x.getBoundingClientRect().right)))]; })()")
    check(f'File\'s Download row stays inside its column ({w})', d[1] <= d[0], d)
    page.keyboard.press('Escape')


def widen(p):
    """A desktop window that opened under 700 px (so in Mobile View) and widens takes a wide
    window's Print Layout, where no Mobile View toggle is; narrowed again, Mobile View."""
    browser, page, errors = open_page(p, width=600, height=800, layout='mobile')
    web = lambda: page.evaluate("[document.body.classList.contains('pg-web'), document.getElementById('sv-mobile').checkVisibility()]")
    a = web()
    page.set_viewport_size({'width': 1366, 'height': 800}); settle(page, 500); b = web()
    page.set_viewport_size({'width': 600, 'height': 800}); settle(page, 500); c = web()
    check('a window opened at 600 px is in Mobile View, its toggle shown; widened to 1366 px, Print Layout and no toggle; narrowed, Mobile View again', a == [True, True] and b == [False, False] and c == [True, True], (a, b, c))
    check('no console errors (widen)', not errors, errors[:3])
    browser.close()


KIND = """(sel) => { const P = document.querySelector(sel); if (!P) return null; const vis = (e) => e.checkVisibility() && e.getBoundingClientRect().height > 0;
  const h = (q) => [...new Set([...P.querySelectorAll(q)].filter(vis).map((e) => Math.round(e.getBoundingClientRect().height)))].sort();
  const t = P.querySelector('.pop-h, .stp-h, .fr-head, .help-pane-h'), x = P.querySelector('.pop-x'), cs = t ? getComputedStyle(t) : null;
  return { btn: h('.btn'), field: h(':is(input[type=text], input[type=number], input:not([type]), select):not(.nf *), .nf'), radius: getComputedStyle(P).borderTopLeftRadius,
           title: cs ? [cs.fontSize, cs.fontWeight, cs.lineHeight] : null, close: x && vis(x) ? [Math.round(x.getBoundingClientRect().width), Math.round(x.getBoundingClientRect().height)] : null }; }"""


def consistency(page, w):
    """One size and shape per kind in the dialogs, panes and popovers (docs/handoff/UI-PRINCIPLES.md
    C1, C5, C9, C13, T1): buttons and fields 32 px tall (44 under a finger), surfaces with 8 px
    corners, one title style, the close button 44 px under a finger, a ring on keyboard focus; a
    phone's top bar 44 px."""
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    H = 44 if touch else 32
    load_doc(page, DOC)
    st = page.evaluate("""(() => { const v = [...document.querySelectorAll('#status button, #status input, #status select')].filter((e) => e.offsetParent);
      const r = (e) => Math.round(e.getBoundingClientRect().height);
      return { words: [...new Set(v.filter((e) => e.matches('.linkish')).map((e) => getComputedStyle(e).fontSize))],
               views: [...new Set(v.filter((e) => e.closest('.st-views')).map((e) => r(e) + ' ' + getComputedStyle(e).borderTopLeftRadius))],
               small: v.filter((e) => r(e) < 44 || e.getBoundingClientRect().width < 44).map((e) => e.id) }; })()""")
    check(f'the status bar\'s words one size, its views one height with 4 px corners ({w})', st['words'] == ['12px'] and len(st['views']) == 1 and st['views'][0].endswith(' 4px') and (not touch or not st['small']), st)
    if not touch:
        page.get_by_role('tab', name='File').click(); settle(page, 400)
        fv = page.evaluate("""(() => { const v = (q) => [...document.querySelectorAll(q)].filter((e) => e.offsetParent);
          return { col: [...new Set(v('#rp-file .rb-tb .btn').map((e) => Math.round(e.getBoundingClientRect().height) + ' ' + getComputedStyle(e).borderTopLeftRadius))],
                   tiles: [...new Set(v('.rf-tile').map((e) => Math.round(e.getBoundingClientRect().height) + ' ' + getComputedStyle(e).borderTopLeftRadius))] }; })()""")
        check(f'File: its column\'s commands 32 px with 4 px corners, its tiles one height ({w})', fv['col'] == ['32 4px'] and len(fv['tiles']) == 1 and fv['tiles'][0].endswith(' 4px'), fv)
        page.keyboard.press('Escape'); settle(page, 300)
    seen = {}
    for cmd in ('font-dialog', 'paragraph-settings', 'page-setup', 'insert-table-dialog', 'share', 'properties'):
        click_text(page, 'Second paragraph', 3)
        run_cmd(page, cmd); settle(page, 300)
        seen[cmd] = page.evaluate(KIND, 'body > .pop')
        if cmd == 'font-dialog' and not touch:
            page.keyboard.press('Tab'); settle(page, 80)
            ring = page.evaluate("(() => { const a = document.activeElement, c = getComputedStyle(a); return [a.tagName, c.outlineStyle, c.outlineWidth]; })()")
            check(f'a control reached by Tab in a dialog has its ring as an outline, 2 px ({w})', ring[1] != 'none' and float(ring[2][:-2]) >= 2, ring)
        page.keyboard.press('Escape'); settle(page, 150)
    bad = {k: v for k, v in seen.items() if not v or not v['btn'] or any(abs(x - H) > 1 for x in v['btn']) or v['radius'] != '8px'}
    check(f'every dialog\'s buttons {H} px tall, its corners 8 px ({w})', not bad and len(seen) == 6, bad or seen)
    badf = {k: v['field'] for k, v in seen.items() if v and v['field'] and min(v['field']) < H - 1}
    check(f'and its fields at least {H} px ({w})', not badf, badf)
    titles = {tuple(v['title']) for v in seen.values() if v and v['title']}
    check(f'one title style for every dialog: 14 px, semibold ({w})', titles == {('14px', '600', '20px')}, titles)
    if touch:
        closes = {k: v['close'] for k, v in seen.items() if v and v['close'] and min(v['close']) < 44}
        check(f'each dialog\'s Close 44 px under a finger ({w})', not closes, closes)
        bar = page.evaluate("[...document.querySelectorAll('#bar button, #bar input')].filter((e) => e.offsetParent).map((e) => [e.id, Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)])")
        check(f'the top bar\'s buttons 44 px under a finger, all on the screen ({w})', all(x[1] >= 44 and x[2] >= 44 for x in bar) and page.evaluate('document.documentElement.scrollWidth') <= page.viewport_size['width'], bar)
        # (the closed search box is one 44 px icon; opened, it must take the bar's width again:
        # the rule that made it an icon once kept it 44 px while typing, "bold" showing as "d")
        page.click('#bar .srch input')
        page.keyboard.type('bold')
        sw = page.evaluate("(() => { const r = document.querySelector('#bar .srch').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.left), Math.round(r.right)]; })()")
        check(f'the search box opened on a phone takes the bar\'s width, inside the screen ({w})', sw[0] >= page.viewport_size['width'] * 0.7 and sw[1] >= 0 and sw[2] <= page.viewport_size['width'], sw)
        page.keyboard.press('Escape')
        load_doc(page, DOC); select_text(page, 'bold word'); run_cmd(page, 'comment-new')
        cb = page.evaluate("Math.round(document.querySelector('.pop-comment .btn:not(.ghost)').getBoundingClientRect().height)")
        check(f'the comment\'s button 44 px under a finger ({w})', cb >= 44, cb)
        page.keyboard.press('Escape')
    else:
        click_text(page, 'Second paragraph', 3)
        run_cmd(page, 'styles-pane'); settle(page, 300)
        sp = page.evaluate(KIND, '#stylespane')
        run_cmd(page, 'styles-pane')
        page.keyboard.press('Control+h'); settle(page, 300)
        fr = page.evaluate(KIND, '#fr')
        page.keyboard.press('Escape')
        check(f'the Styles pane and Find and Replace: buttons 32 px, the same title style ({w})', sp['btn'] and fr['btn'] and all(abs(x - 32) <= 1 for x in sp['btn'] + fr['btn']) and tuple(sp['title']) == tuple(fr['title']) == ('14px', '600', '20px') and fr['radius'] == '8px', (sp, fr))


KINDS = """(sel) => { const P = document.querySelector(sel); if (!P) return null; const vis = (e) => e.checkVisibility() && e.getBoundingClientRect().height > 0;
  const R = (e) => e.getBoundingClientRect(), nm = (e) => (e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 16);
  return { btns: [...P.querySelectorAll('.btn')].filter(vis).map((e) => [nm(e), Math.round(R(e).width), Math.round(R(e).height), e.scrollWidth > e.clientWidth + 1]),
    fields: [...P.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]), select, textarea, .nf')].filter(vis).filter((e) => !e.parentElement.closest('.nf') && (e.tagName !== 'TEXTAREA' || e.rows === 1)).map((e) => [e.tagName + ' ' + nm(e), Math.round(R(e).height), getComputedStyle(e).borderTopLeftRadius]),
    cropped: [...P.querySelectorAll('.nf input, .nf select')].filter(vis).filter((e) => Math.abs(R(e).height - R(e.closest('.nf')).height) > 1).map((e) => nm(e) + ' ' + Math.round(R(e).height) + ' in ' + Math.round(R(e.closest('.nf')).height)),
    tabs: [...P.querySelectorAll('[role=tab]')].filter(vis).map((e) => [nm(e), Math.round(R(e).height)]),
    rows: [...P.querySelectorAll('label')].filter(vis).filter((l) => l.querySelector('input[type=checkbox], input[type=radio]') && !l.querySelector('input[type=text], select, textarea')).map((e) => [nm(e), Math.round(R(e).height)]) }; }"""


def dialog_kinds(page, w):
    """Inside every dialog, one height per kind (UI-PRINCIPLES.md C1, C9, T1, T2; the verification
    of 0a6ef7b): buttons whole and 32 px (44 under a finger, and at least as wide), single line fields
    32 px with 4 px corners, a dialog's tabs as tall as its buttons, a check box's row at least 24 px
    (44 under a finger), the Symbols grid's cell ringed when the keys reach it."""
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    H = 44 if touch else 32
    load_doc(page, DOC)
    seen = {}
    LIST = '\\documentclass{article}\n\\usepackage{enumitem}\n\\begin{document}\n\\begin{enumerate}\n\\item One\n\\item Two\n\\end{enumerate}\n\\end{document}\n'
    for cmd in ('font-dialog', 'paragraph-settings', 'page-setup', 'insert-table-dialog', 'share', 'properties', 'autocorrect-options', 'more-symbols', 'word-count', 'check-accessibility', 'find-replace',
                'list-indents', 'list-value', 'number-define', 'bullet-define', 'multilevel-define'):
        # (the list dialogs in a list: their number fields are the kinds the others lack)
        if cmd == 'list-indents':
            load_doc(page, LIST)
        click_text(page, 'Two' if cmd.startswith(('list-', 'number-', 'bullet-', 'multilevel-')) else 'Second paragraph', 1 if cmd.startswith(('list-', 'number-', 'bullet-', 'multilevel-')) else 3)
        if cmd == 'find-replace':
            page.keyboard.press('Control+h'); settle(page, 300)
            seen[cmd] = page.evaluate(KINDS, '#fr')
        else:
            run_cmd(page, cmd); settle(page, 300)
            seen[cmd] = page.evaluate(KINDS, 'body > .pop')
        if cmd == 'more-symbols' and not touch:
            for _ in range(4):
                page.keyboard.press('Tab'); settle(page, 60)
                if page.evaluate("document.activeElement.matches('.sym-b')"):
                    break
            ring = page.evaluate("(() => { const a = document.activeElement, c = getComputedStyle(a); return [a.className, c.outlineStyle, c.outlineWidth]; })()")
            check(f'a cell of the Symbols grid reached by Tab has its ring, an outline ({w})', ring[0] == 'sym-b' and ring[1] != 'none' and float(ring[2][:-2]) >= 2, ring)
        page.keyboard.press('Escape'); settle(page, 150)
    missing = [k for k, v in seen.items() if not v]
    check(f'the sixteen dialogs open ({w})', not missing and len(seen) == 16, missing)
    bad = {k: [b for b in v['btns'] if abs(b[2] - H) > 1 or b[3] or (touch and b[1] < 44)] for k, v in seen.items() if v}
    bad = {k: v for k, v in bad.items() if v}
    check(f'every dialog button whole, {H} px tall{" and at least 44 wide" if touch else ""} ({w})', not bad, bad)
    badf = {k: [f for f in v['fields'] if abs(f[1] - H) > 1 or f[2] != '4px'] + v['cropped'] for k, v in seen.items() if v}
    badf = {k: v for k, v in badf.items() if v}
    check(f'every single line field {H} px tall with 4 px corners, a number field\'s input and unit as tall as its box ({w})', not badf, badf)
    badt = {k: [t for t in v['tabs'] if abs(t[1] - H) > 1] for k, v in seen.items() if v}
    badt = {k: v for k, v in badt.items() if v}
    check(f'a dialog\'s tabs as tall as its buttons, {H} px ({w})', not badt and any(v and v['tabs'] for v in seen.values()), badt)
    R = 44 if touch else 24
    badr = {k: [r for r in v['rows'] if r[1] < R] for k, v in seen.items() if v}
    badr = {k: v for k, v in badr.items() if v}
    check(f'every check box\'s and radio button\'s row at least {R} px ({w})', not badr and any(v and v['rows'] for v in seen.values()), badr)


CONTRAST = """(el) => { const rgb = (c) => (c.match(/[\\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  let bg = null; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || (c.length === 4 && c[3] > 0.9)) { bg = c.slice(0, 3); break; } }
  const fg = rgb(getComputedStyle(el).color).slice(0, 3), a = lum(fg), b = lum(bg || [255, 255, 255]);
  return Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 100) / 100; }"""


def contrast(page, w):
    """Text on the accent blue and in the search box's list reads at 4.5:1 or more (WCAG 1.4.3,
    UI-PRINCIPLES.md D1), light and dark: the primary buttons of the dialogs (OK, Apply, Copy
    link, Find Next) and a phone's selected search result."""
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    load_doc(page, DOC)
    got = {}
    for cmd, name in (('paragraph-settings', 'OK'), ('insert-table-dialog', 'OK'), ('properties', 'Apply'), ('share', 'Copy link'), ('find-replace', 'Find Next')):
        click_text(page, 'Second paragraph', 3)
        if cmd == 'find-replace':
            page.keyboard.press('Control+h')
        else:
            run_cmd(page, cmd)
        settle(page, 300)
        h = page.evaluate_handle("(n) => [...document.querySelectorAll('body > .pop .btn, #fr .btn')].find((b) => b.offsetParent && b.textContent.trim() === n)", name)
        got[cmd + ' ' + name] = page.evaluate(CONTRAST, h) if page.evaluate('(h) => !!h', h) else None
        page.keyboard.press('Escape'); settle(page, 150)
    check(f'the dialogs\' primary buttons read at 4.5:1 or more ({w})', all(v and v >= 4.5 for v in got.values()), got)
    page.locator('#bar .srch input').click() if not touch else tap(page, page.locator('#bar .srch input'))
    page.keyboard.type('word count'); settle(page, 400)
    h = page.evaluate_handle("document.querySelector('.srch-opt.on .srch-n') || document.querySelector('.srch-opt.on')")
    c = page.evaluate(CONTRAST, h) if page.evaluate('(h) => !!h', h) else None
    check(f'the selected search result reads at 4.5:1 or more ({w})', c and c >= 4.5, c)
    page.keyboard.press('Escape')



def focus_rules(page, w):
    """UI-PRINCIPLES.md N7, N8 and C13 with the verification of 0a6ef7b: a dialog opened by a press
    on the ribbon or from the search box takes the focus (its first control; under a finger never a
    text field); Tab goes round inside it; opened by the keys from a control, Esc gives that
    control the focus back; one dialog at a time; File's Back shows its ring only when the keys
    opened File."""
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    load_doc(page, DOC)
    where = "(() => { const a = document.activeElement; return [!!(a && a.closest('body > .pop')), a.tagName, (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 20)]; })()"
    click_text(page, 'Second paragraph', 3)
    open_tab(page, 'Review', touch)
    tap(page, page.locator('#rr-a11y'), 400) if touch else (page.click('#rr-a11y'), settle(page, 400))
    a = page.evaluate(where)
    check(f'Check accessibility from the ribbon takes the focus into its dialog ({w})', a[0] and (not touch or a[1] != 'INPUT'), a)
    page.keyboard.press('Escape'); settle(page, 200)
    if touch:
        # (under a finger no dialog opens into a text field, not even one it focuses itself: the
        # phone's keyboard came up over it; the review of PR 90 found seven)
        typing = {}
        for cmd in ('page-setup', 'insert-table-dialog', 'properties', 'share', 'bookmark', 'replace', 'comment-new'):
            if cmd == 'comment-new':
                select_text(page, 'bold word')
            else:
                click_text(page, 'Second paragraph', 3)
            run_cmd(page, cmd); settle(page, 500)
            f = page.evaluate("(() => { const a = document.activeElement; return [!!a.closest('.pop, #fr'), a.matches('input:not([type]), input[type=text], input[type=search], input[type=number], textarea, [contenteditable]'), a.getAttribute('aria-label') || a.textContent.trim().slice(0, 20)]; })()")
            if not f[0] or f[1]:
                typing[cmd] = f
            page.keyboard.press('Escape'); settle(page, 150)
        check(f'seven dialogs open on a phone with the focus in them, never in a text field ({w})', not typing, typing)
        # (but a field the command names takes it on every device, as Word's: Indent Left opens the
        # Paragraph dialog at its Left field; table.py checks Alt Text's Description)
        click_text(page, 'Second paragraph', 3)
        run_cmd(page, 'indent-left'); settle(page, 500)
        f = page.evaluate("(() => { const a = document.activeElement; return [!!a.closest('.pop'), a.tagName, a.hasAttribute('data-named'), a.getAttribute('aria-label')]; })()")
        check(f'on a phone a dialog opened at the field its command names (Indent Left) has the focus in that field ({w})', f[0] and f[1] == 'INPUT' and f[2], f)
        page.keyboard.press('Escape'); settle(page, 150)
    if not touch:
        page.click('#bar .srch input'); page.keyboard.type('AutoCorrect Options'); settle(page, 300); page.keyboard.press('Enter'); settle(page, 400)
        a = page.evaluate(where)
        check(f'AutoCorrect Options from the search box takes the focus into its dialog ({w})', a[0], a)
        page.keyboard.press('Escape'); settle(page, 200)
        click_text(page, 'Second paragraph', 3); run_cmd(page, 'word-count'); settle(page, 300)
        walk = []
        for _ in range(7):
            page.keyboard.press('Tab'); settle(page, 40)
            walk.append(page.evaluate(where))
        check(f'Tab goes round inside Word Count, never out of it ({w})', all(x[0] for x in walk), walk)
        page.keyboard.press('Shift+Tab'); settle(page, 40)
        check(f'and Shift+Tab too ({w})', page.evaluate(where)[0])
        page.keyboard.press('Escape'); settle(page, 200)
        # opened by the keys from a control of the ribbon: Esc gives the page its caret back, as Word's
        # ribbon does once its command has run (tabs.py's Frontier by keys; N7's opener is the page)
        click_text(page, 'Second paragraph', 3)
        page.focus('#rr-a11y'); page.keyboard.press('Enter'); settle(page, 400)
        page.keyboard.press('Escape'); settle(page, 200)
        back = page.evaluate("document.activeElement.id")
        page.keyboard.type('Q'); settle(page, 200)
        check(f'a dialog opened by the keys from a ribbon button gives the page its caret back, as Word ({w})', back == 'pages' and 'SecQond' in src(page), (back, src(page)[-60:]))
        # a dialog opened from another by the keys (Paragraph's Tabs…) gives back what that one would:
        # the caret, and the next key lands there (it went to the ribbon's launcher, the key lost)
        load_doc(page, DOC); click_text(page, 'Second paragraph', 3)
        page.keyboard.press('Shift+F10'); settle(page, 300)
        page.get_by_role('menuitem', name='Paragraph Settings', exact=True).focus(); page.keyboard.press('Enter'); settle(page, 400)
        for _ in range(30):
            if page.evaluate("document.activeElement.textContent.trim() === 'Tabs…'"):
                break
            page.keyboard.press('Tab'); settle(page, 30)
        page.keyboard.press('Enter'); settle(page, 400)
        nested = page.evaluate("(document.querySelector('body > .pop #pop-title') || {}).textContent || ''")
        page.keyboard.press('Escape'); settle(page, 300); page.keyboard.type('Z'); settle(page, 300)
        check(f'Paragraph, then Tabs… by the keys, then Esc: the next key lands at the caret ({w})', nested == 'Tabs' and 'SecZond paragraph' in src(page), (nested, src(page)[-60:]))
        # one dialog at a time (N8)
        click_text(page, 'Second paragraph', 3); run_cmd(page, 'font-dialog'); run_cmd(page, 'paragraph-settings'); settle(page, 300)
        n = page.evaluate("[...document.querySelectorAll('[role=dialog], [aria-modal=true]')].filter((d) => d.checkVisibility() && !d.closest('[hidden]') && d.getBoundingClientRect().width > 0).map((d) => d.id || d.className.slice(0, 30))")
        check(f'one dialog at a time: a second replaces the first ({w})', len(n) == 1, n)
        page.keyboard.press('Escape'); settle(page, 200)
        # Back's ring: none after a press on File, shown after Alt, F
        # (the ring as drawn: the browser's :focus-visible guess for a focus the code moves differs
        # between Chromium's versions; the press is a real one, so the last input is the mouse)
        page.get_by_role('tab', name='File').hover(); page.get_by_role('tab', name='File').click(); settle(page, 400)
        r1 = page.evaluate("[document.activeElement.id, getComputedStyle(document.activeElement).outlineStyle]")
        page.keyboard.press('Escape'); settle(page, 300)
        click_text(page, 'Second paragraph', 3)
        page.keyboard.press('Alt'); settle(page, 150); page.keyboard.press('f'); settle(page, 400)
        r2 = page.evaluate("[document.activeElement.id, getComputedStyle(document.activeElement).outlineStyle]")
        check(f'File\'s Back: no ring after a press on File, a ring after Alt, F ({w})', r1 == ['rf-back', 'none'] and r2[0] == 'rf-back' and r2[1] != 'none', (r1, r2))
        page.keyboard.press('Escape')



BAR = """(() => [...document.querySelectorAll('#bar button, #bar input')].filter((e) => e.offsetParent && e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.className.slice(0, 12), Math.round(r.left), Math.round(r.right), Math.round(r.width), Math.round(r.height)]; }).sort((a, b) => a[1] - b[1]))()"""


def bar_room(p):
    """A phone's top bar at 390, 360 and 320 px with touch (UI-PRINCIPLES.md T1, T3, L7): every
    target 44 by 44 px, 8 px between two of them, none off the screen or over another (Search ran
    10 px into Share at 320 px); Redo, gone below 380 px, is in the menu panel by name; and a
    window 320 px wide, mouse or finger, scrolls neither way (WCAG 1.4.10)."""
    for width, touch in ((390, True), (360, True), (320, True), (320, False)):
        browser, page, errors = open_page(p, width=width, height=700, touch=touch, layout='mobile')
        settle(page, 600)
        w = f'{width} px{", touch" if touch else ""}'
        sw = page.evaluate('[document.documentElement.scrollWidth, document.body.scrollWidth]')
        check(f'nothing wider than the window ({w})', max(sw) <= width, sw)
        if touch:
            bar = page.evaluate(BAR)
            gaps = [b[1] - a[2] for a, b in zip(bar, bar[1:])]
            check(f'the bar\'s targets 44 by 44 px, 8 px apart, inside the screen ({w})', all(b[3] >= 44 and b[4] >= 44 for b in bar) and all(g >= 8 for g in gaps) and bar[0][1] >= 0 and bar[-1][2] <= width, (bar, gaps))
            if width < 380:
                tap(page, page.locator('#b-nav'), 400)
                check(f'Redo, not on the bar, is in the menu panel by name ({w})', page.get_by_role('menuitem', name='Redo', exact=True).count() == 1)
        check(f'no console errors (bar_room, {w})', not errors, errors[:3])
        browser.close()



def tap_alternatives(page, w):
    """Every drag has a single press alternative (UI-PRINCIPLES.md T5, WCAG 2.5.7): a double click
    on a ruler's indent marker opens the Paragraph dialog, on a margin marker Page setup, as Word's
    ruler does, and their tooltips say so; a picture's handles and Crop's bars have Height, Width
    and Crop by Numbers."""
    load_doc(page, DOC)
    run_cmd(page, 'ruler') if not page.evaluate('!!window.rikuy.prefs.ruler') else None
    click_text(page, 'Second paragraph', 3); settle(page, 400)
    got = {}
    for k in ('left', 'first', 'ml', 'mt'):
        loc = page.locator(f'#ruler .ru-mk.ru-{k}, #vruler .ru-mk.ru-{k}').first
        if not loc.count() or not loc.is_visible():
            got[k] = None
            continue
        title = loc.get_attribute('title') or ''
        # (where view.py presses them: a margin's marker lies under the indents' at its edge)
        r = loc.bounding_box()
        x = r['x'] + 3 if k == 'ml' else r['x'] + r['width'] / 2
        y = r['y'] + 2 if k == 'mt' else r['y'] + r['height'] / 2
        page.mouse.dblclick(x, y); settle(page, 400)
        got[k] = [page.evaluate("(document.querySelector('body > .pop #pop-title') || {}).textContent || ''"), title]
        page.keyboard.press('Escape'); settle(page, 200)
        click_text(page, 'Second paragraph', 3)
    ok = got.get('left') and got['left'][0] == 'Paragraph' and got.get('first') and got['first'][0] == 'Paragraph' and got.get('ml') and got['ml'][0].startswith('Page') and 'double click' in got['left'][1] and 'Page setup' in got['ml'][1]
    # (the margin's grey part, 40 px out of the text, and 5 px out beside the indent markers: Page
    # setup, as Word's ruler; it did nothing there, and Paragraph beside the markers)
    for dx in (40, 5):
        xy = page.evaluate("(dx) => { const R = window.rikuy.ru, S = R.S, t = R.track.getBoundingClientRect(), h = R.hr.getBoundingClientRect(); return [t.left + S.ml * S.px - dx, h.top + h.height / 2]; }", dx)
        page.mouse.dblclick(xy[0], xy[1]); settle(page, 400)
        got['margin %d px' % dx] = page.evaluate("(document.querySelector('body > .pop #pop-title') || {}).textContent || ''")
        page.keyboard.press('Escape'); settle(page, 200)
        click_text(page, 'Second paragraph', 3)
    ok = ok and all(got['margin %d px' % dx].startswith('Page') for dx in (40, 5))
    check(f'a ruler marker double clicked opens its dialog: an indent the Paragraph dialog, a margin Page setup, as its tooltip says ({w})', ok, got)
    # (Picture Format's Height and Width are number fields, as Word's; Crop's arrow has Crop by Numbers)
    import json
    ctl = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist', 'controls.json')))['controls']
    have = {x['command']: x['role'] for x in ctl if x.get('command') in ('picture-height', 'picture-width', 'picture-crop')}
    crop = page.evaluate("(window.rikuy.commandMenu ? window.rikuy.commandMenu('picture-crop') : null)")
    check(f'a picture\'s handles have Height and Width as number fields, Crop a button ({w})', have == {'picture-height': 'spinbutton', 'picture-width': 'spinbutton', 'picture-crop': 'button'}, (have, crop))



MOTION = """(() => { const out = { kf: {}, tr: [] }; const walk = (rules, media) => { for (const r of rules) {
  if (r instanceof CSSKeyframesRule) { const props = new Set(); for (const f of r.cssRules) for (let i = 0; i < f.style.length; i++) props.add(f.style[i]); out.kf[r.name] = [...props]; }
  else if (r instanceof CSSMediaRule) walk(r.cssRules, r.conditionText);
  else if (r.style && r.style.transitionProperty && !['unset', 'none', 'initial'].includes(r.style.transitionProperty)) out.tr.push([r.selectorText, r.style.transitionProperty, r.style.transitionDuration, media || '']); } };
  for (const s of document.styleSheets) { try { walk(s.cssRules, ''); } catch (e) {} } return out; })()"""


def motion(page, w):
    """Motion as UI-PRINCIPLES.md M1 to M3 ask: animations and transitions move only opacity and
    transform (the jump's mark is a still one now, the PDF's progress no longer animates its
    width), transitions last 50 to 300 ms in steps of 50 (three ran 120 ms); with reduced motion
    asked for, the PDF's busy bar stands still, the outline's triangles turn at once and the PDF
    pane does not glide. (CodeMirror's own blink is the source editor's caret.)"""
    m = page.evaluate(MOTION)
    # (scale, translate and rotate are transform's own properties: motion.css's dialog scales by one)
    TF = {'opacity', 'transform', 'scale', 'translate', 'rotate'}
    kf = {k: v for k, v in m['kf'].items() if k != 'blink' and not set(v) <= TF}
    check(f'every animation moves opacity or transform only ({w})', not kf and m['kf'], kf or m['kf'])
    ok = lambda d: all(x.strip().endswith('ms') and int(float(x.strip()[:-2])) % 50 == 0 and 50 <= float(x.strip()[:-2]) <= 300 or x.strip().endswith('s') and not x.strip().endswith('ms') and round(float(x.strip()[:-1]) * 1000) % 50 == 0 and 0.05 <= float(x.strip()[:-1]) <= 0.3 for x in d.split(','))
    bad = [t for t in m['tr'] if not set(x.strip() for x in t[1].split(',')) <= TF or not ok(t[2])]
    check(f'every transition moves opacity or transform, in 50 to 300 ms by steps of 50 ({w})', not bad, bad)
    page.emulate_media(reduced_motion='reduce')
    load_doc(page, DOC)
    r = page.evaluate("""(() => { const p = document.createElement('div'); p.className = 'pdf-prog busy'; const s = document.createElement('span'); p.append(s); document.body.append(p);
      const t = document.createElement('button'); t.className = 'nv-tog'; t.innerHTML = '<svg></svg>'; document.body.append(t);
      const out = [getComputedStyle(s).animationName, getComputedStyle(t.querySelector('svg')).transitionDuration]; p.remove(); t.remove(); return out; })()""")
    check(f'with reduced motion the PDF\'s busy bar stands still and the outline\'s triangles turn at once ({w})', r == ['none', '0s'], r)
    page.emulate_media(reduced_motion='no-preference')



MENU_DOC = ('\\documentclass{article}\n\\begin{document}\n\\section{Opening}\nFirst paragraph here, with a bold word.\n\n'
            'Second paragraph here.\n\\end{document}\n')
SMALL = {'a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to'}


def menus(page, w):
    """The right click menu as UI-PRINCIPLES.md C9, C11, C13 and P2 and the review of PR 90 ask: 8 px
    corners, items with 4 px; every item's words capitalised (but the small ones inside), four at
    most, the start of its accessible name, "…" on exactly the items that open a dialog and › on
    those that open a menu (each pressed to see); Show LaTeX, Show in Source and Next Tab Stop at the
    end under one line, a heading's expand and collapse in one Expand/Collapse; the shortcuts in one
    column at the right; the keys' ring an outline, none on a menu a press opened."""
    seen = {}
    for ctx, word in (('text', 'Second paragraph'), ('heading', 'Opening')):
        load_doc(page, MENU_DOC); click_text(page, word, 2)
        page.keyboard.press('Shift+F10'); settle(page, 300)
        m = page.evaluate("""(() => { const m = document.querySelector('.pop-ctx'); if (!m) return null; const R = (e) => e.getBoundingClientRect(); const a = document.activeElement;
          return { radius: getComputedStyle(m).borderTopLeftRadius, ring: [a.matches('.pop-ctx [role^=menuitem]'), getComputedStyle(a).outlineStyle],
            items: [...m.querySelectorAll('[role^=menuitem]:not(.mi-hint)')].map((i) => [i.getAttribute('aria-label'), (i.querySelector('.mi-n') || {}).textContent || '', i.getAttribute('aria-disabled') === 'true', getComputedStyle(i).borderTopLeftRadius, i.getAttribute('aria-haspopup') === 'menu' && !!i.querySelector('.mi-sub')]),
            groups: [...m.children].reduce((g, e) => { if (e.getAttribute('role') === 'separator') g.push([]); else if (!e.classList.contains('mi-hint')) g[g.length - 1].push(e.getAttribute('aria-label')); return g; }, [[]]).filter((x) => x.length),
            keys: [...m.querySelectorAll('.mi-k')].map((k) => { const n = k.parentElement.querySelector('.mi-n'), r = document.createRange(); r.selectNodeContents(n); return [Math.round(R(k).right), Math.round(r.getBoundingClientRect().right), Math.round(R(k).left)]; }) }; })()""")
        page.keyboard.press('Escape'); settle(page, 100)
        seen[ctx] = m
        dlg = {}
        sub = {}
        for name, label, off, _, popup in (m or {}).get('items', []):
            # (Synonyms' menu comes when the thesaurus answers, after any Esc: its › is read below)
            if off or name in ('Paste', 'Cut', 'Copy', 'Ask Claude', 'Synonyms'):
                continue
            load_doc(page, MENU_DOC); click_text(page, word, 2)
            page.keyboard.press('Shift+F10'); settle(page, 250)
            page.locator('.pop-ctx [role^=menuitem]').and_(page.get_by_label(name, exact=True)).first.click(timeout=3000); settle(page, 300)
            dlg[label] = page.evaluate("!!document.querySelector('body > .pop.pop-dlg') || !!(document.getElementById('fr') && document.getElementById('fr').offsetParent)")
            sub[label] = [popup, page.evaluate("!!document.querySelector('body > .pop[role=menu]')")]
            page.keyboard.press('Escape'); settle(page, 100)
            # (Show in Source opens the source pane, which keeps the focus: closed for the next)
            if page.evaluate("document.body.classList.contains('src-on')"):
                # (and the page laid out again at the width it gave back: the desk's ResizeObserver
                # sees it in the next frame and refits 150 ms later; a layout with the next menu
                # open takes the focus out of it, to the page, so its ring was read off the page)
                page.evaluate("window.rikuy.toggleSource()"); frame(page); settle(page, 150, full=True)
        wrong = {k: v for k, v in dlg.items() if k.endswith('…') != v}
        check(f'"…" on exactly the items that open a dialog, in the {ctx} menu ({w})', dlg and not wrong, wrong or dlg)
        wrong = {k: v for k, v in sub.items() if v[0] != v[1]}
        syn = [x[4] for x in (m or {}).get('items', []) if x[0] == 'Synonyms']
        check(f'› and aria-haspopup on exactly the items that open a menu, in the {ctx} menu ({w})', not wrong and (ctx != 'heading' or any(v[1] for v in sub.values())) and syn == [True], (wrong or sub, syn))
        # (the menu ends with where the LaTeX is and Next Tab Stop, under one line; a heading's
        # expand and collapse in one item, Expand/Collapse, as Word's)
        tail = m['groups'][-1] if m and m['groups'] else []
        names = [x[0] for x in m['items']] if m else []
        check(f'the {ctx} menu ends with Show LaTeX, Show in Source and Next Tab Stop under one line{", Expand/Collapse one item" if ctx == "heading" else ""} ({w})',
              tail and set(tail) <= {'Show LaTeX', 'Show in source', 'Next tab stop'} and 'Show LaTeX' in tail and (ctx != 'heading' or ('Expand/Collapse' in names and not any(n in names for n in ('Collapse heading', 'Expand heading', 'Expand all headings', 'Collapse all headings')))), m and m['groups'])
    bad = []
    for ctx, m in seen.items():
        for name, label, off, rad, _ in (m or {}).get('items', []):
            words = label.rstrip('…').split()
            # (four words at most, but for a command whose own name is longer: its name is its
            # accessible name, and the words shown must be in it, WCAG 2.5.3)
            inname = name.lower().startswith(label.rstrip('…').lower())
            if (len(words) > 4 and label.lower() != name.lower()) or not inname or any(not (x[0].isupper() or not x[0].isalpha() or (i and x in SMALL)) for i, x in enumerate(words)) or rad != '4px':
                bad.append((ctx, label, name, rad))
    check(f'every item\'s words capitalised, four at most, the start of its accessible name, 4 px corners ({w})', seen and all(seen.values()) and not bad, bad)
    check(f'the menus have 8 px corners and the keys\' ring is an outline ({w})', all(m['radius'] == '8px' and m['ring'][0] and m['ring'][1] != 'none' for m in seen.values()), {k: (m['radius'], m['ring']) for k, m in seen.items()})
    # (a menu opened by a press: no ring until a key moves in it)
    load_doc(page, MENU_DOC); click_text(page, 'Second paragraph', 3)
    r = page.evaluate("(() => { const s = [...document.querySelectorAll('#pages span.t')].find((x) => x.textContent.includes('Second')); const b = s.getBoundingClientRect(); return [b.left + 10, b.top + b.height / 2]; })()")
    # (the ring as drawn, not the browser's :focus-visible guess, which differs between Chromium's
    # versions for a focus the code moves; a real move and press first, so the last input is the mouse)
    page.mouse.move(r[0] + 2, r[1] + 2); page.mouse.click(r[0], r[1], button='right'); settle(page, 300)
    mr = page.evaluate("(() => { const a = document.activeElement; return [a.matches('.pop-ctx [role^=menuitem]'), getComputedStyle(a).outlineStyle]; })()")
    page.keyboard.press('ArrowDown'); settle(page, 100)
    kr = page.evaluate("getComputedStyle(document.activeElement).outlineStyle")
    page.keyboard.press('Escape')
    check(f'a menu opened by a right click shows no ring on its first item; a key brings it ({w})', mr[0] and mr[1] == 'none' and kr != 'none', (mr, kr))
    check(f'the shortcuts in one column at the right, after the names ({w})', all(m['keys'] and max(x[0] for x in m['keys']) - min(x[0] for x in m['keys']) <= 1 and all(x[2] >= x[1] + 8 for x in m['keys']) for m in seen.values()), {k: m['keys'] for k, m in seen.items()})



def empty_panes(page, w):
    """An empty pane or list says in one sentence what belongs there and offers the one command
    that puts it there (UI-PRINCIPLES.md N5): the Navigation pane's headings, Apply Heading 1, which
    makes the caret's paragraph a heading; File's Recent list, Open a file."""
    load_doc(page, '\\documentclass{article}\n\\begin{document}\nJust one paragraph of plain words.\n\\end{document}\n')
    click_text(page, 'one paragraph', 2)
    run_cmd(page, 'navigation-pane'); settle(page, 400)
    e = page.evaluate("(() => { const e = [...document.querySelectorAll('#nav .nav-empty')].find((x) => x.offsetParent); if (!e) return null; const t = e.innerText.trim().split('\\n').filter(Boolean); return { lines: t, buttons: [...e.querySelectorAll('button')].map((b) => b.textContent.trim()) }; })()")
    one = lambda t: t and len([x for x in t[0].split('. ') if x]) == 1 and '\\' not in t[0]
    check(f'the empty Navigation pane: one sentence, no LaTeX in it, one button ({w})', e and one(e['lines']) and e['buttons'] == ['Apply Heading 1'], e)
    if e and e['buttons']:
        page.locator('#nav .nav-empty button').click(); settle(page, 500)
        check(f'which makes the caret\'s paragraph a heading, listed there ({w})', '\\section{Just one paragraph' in src(page) and page.evaluate("[...document.querySelectorAll('#nav .nv-row, #nav [role=treeitem]')].some((r) => r.offsetParent && r.textContent.includes('Just one'))"), src(page)[-120:])
    open_tab(page, 'File', page.evaluate("matchMedia('(pointer: coarse)').matches")); settle(page, 500); until(page, RECENT)
    r = page.evaluate("(() => { const p = document.querySelector('.rf-none'); return p && p.offsetParent ? [p.textContent, [...p.parentElement.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.textContent.trim())] : null; })()")
    check(f'File\'s empty Recent list: one sentence and Open a file ({w})', r and one([r[0]]) and r[1] == ['Open a file'], r)
    if r:
        with page.expect_file_chooser(timeout=3000) as fc:
            page.click('#rf-none-open')
        check(f'Open there asks for a file ({w})', fc.value is not None)
    page.keyboard.press('Escape')
    # the Spelling pane with nothing to check says so, as Word's does: no empty Suggestions box and
    # no row of greyed buttons under the message
    settle(page, 300); click_text(page, 'one paragraph', 2); until(page, SPELLED)
    run_cmd(page, 'spelling'); settle(page, 500)
    sp = page.evaluate("[...document.querySelectorAll('#sp-pane .sp-sl, #sp-pane .sp-list, #sp-pane button:not(.pop-x)')].filter((e) => e.checkVisibility()).map((e) => e.className + ' ' + e.textContent.trim().slice(0, 20))")
    lab = page.evaluate("document.querySelector('#sp-pane .sp-lab').textContent")
    check(f'the Spelling pane with no errors: its message, no empty Suggestions box, no greyed buttons ({w})', lab.startswith('No spelling') and not sp, [lab, sp])
    page.keyboard.press('Escape'); settle(page, 200)



SIGHT = """(() => { const a = document.activeElement, r = a.getBoundingClientRect(), vv = window.visualViewport; let top = vv.offsetTop, bottom = vv.offsetTop + vv.height;
  for (let e = a.parentElement; e && e !== document.body; e = e.parentElement) { if (/auto|scroll|hidden/.test(getComputedStyle(e).overflowY)) { const q = e.getBoundingClientRect(); top = Math.max(top, q.top); bottom = Math.min(bottom, q.bottom); } }
  return [a.getAttribute('aria-label') || a.tagName, Math.round(r.top), Math.round(r.bottom), Math.round(top), Math.round(bottom)]; })()"""


def keyboard_room(page, w):
    """The on-screen keyboard never hides the field it types into (UI-PRINCIPLES.md T6, WCAG
    2.4.11): a dialog's lowest field focused, then the window shrunk by a keyboard's height (430 of
    800 px left): the field is still inside the window and inside every box that scrolls round it."""
    width = page.viewport_size['width']
    for cmd in ('page-setup', 'properties', 'share'):
        page.set_viewport_size({'width': width, 'height': 800}); settle(page, 200)
        load_doc(page, DOC); run_cmd(page, cmd); settle(page, 400)
        page.locator('body > .pop input:not([type=checkbox]):not([type=radio])').last.focus(); settle(page, 250)
        page.set_viewport_size({'width': width, 'height': 430}); settle(page, 500)
        r = page.evaluate(SIGHT)
        check(f'{cmd}: its last field, focused, stays in sight above a keyboard ({w})', r[1] >= r[3] - 1 and r[2] <= r[4] + 1, r)
        page.keyboard.press('Escape'); settle(page, 150)
    page.set_viewport_size({'width': width, 'height': 820})




# An Android keyboard's composition as Chrome reports it (setComposingRegion, then setComposingText):
# the word around the caret marked as composing with no change (compositionstart with no data, an
# update with the word) while the selection stays a caret; a key then a beforeinput whose target
# range is that word, the browser's own change of the word, the caret put after the letter typed.
# CDP's Input.imeSetComposition always selects what it replaces, so these are the page's events.
REGION = """([word, data, caretAfter]) => { const R = document.getElementById('pages'), s = getSelection(), n = s.focusNode, o = s.focusOffset;
  let a = o; while (a > 0 && /[\\p{L}\\p{N}]/u.test(n.data[a - 1])) a--;
  const st = n.data.indexOf(word, a); if (st !== a) return false;
  const fire = (t, d) => R.dispatchEvent(new CompositionEvent(t, { data: d, bubbles: true }));
  fire('compositionstart', ''); fire('compositionupdate', word);
  if (data == null) return true;
  fire('compositionupdate', data);
  const sr = new StaticRange({ startContainer: n, startOffset: st, endContainer: n, endOffset: st + word.length });
  R.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertCompositionText', data, isComposing: true, targetRanges: [sr], bubbles: true }));
  n.replaceData(st, word.length, data); s.collapse(n, st + caretAfter);
  R.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', data, isComposing: true, bubbles: true }));
  return true; }"""

# The same over a word the page draws in several pieces (a format inside it, a formula before it):
# the region from the start of the piece holding `first` (or of the first formula, '@atom') to the
# caret, which is put after `last` at the start of a piece; data: the region's text and `add`
# (or the word after "="), the browser's change of the page written in its place
SPAN_REGION = """([first, last, add, caretAfter]) => { const R = document.getElementById('pages'), sp = [...R.querySelectorAll('span.t')];
  const e = sp.find((x) => x.textContent.startsWith(last)); if (!e) return false;
  const en = e.firstChild, rg = document.createRange();
  if (first === '@atom') { const a = R.querySelector('.atom'); rg.setStart(a.parentNode, [...a.parentNode.childNodes].indexOf(a)); }
  else { const b = sp.find((x) => x.textContent.endsWith(first)); rg.setStart(b.firstChild, b.textContent.length - first.length); }
  rg.setEnd(en, last.length);
  const s = getSelection(); s.collapse(en, last.length);
  const old = rg.toString(), data = add[0] === '=' ? add.slice(1) : old + add;
  const fire = (t, d) => R.dispatchEvent(new CompositionEvent(t, { data: d, bubbles: true }));
  fire('compositionstart', ''); fire('compositionupdate', old); fire('compositionupdate', data);
  R.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertCompositionText', data, isComposing: true, targetRanges: [new StaticRange(rg)], bubbles: true }));
  const sc = rg.startContainer, so = rg.startOffset; rg.deleteContents();
  const t = document.createTextNode(data); (sc.nodeType === 3 ? sc.parentNode : sc).insertBefore(t, sc.nodeType === 3 ? sc.nextSibling : sc.childNodes[so] || null);
  s.collapse(t, caretAfter == null ? data.length : caretAfter);
  R.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', data, isComposing: true, bubbles: true }));
  return data; }"""


def comp_end(page, data):
    page.evaluate("(d) => document.getElementById('pages').dispatchEvent(new CompositionEvent('compositionend', { data: d, bubbles: true }))", data)
    settle(page, 250)


def body_of(page):
    s = src(page)
    return s[s.find('\\section'):s.find('\\end{document}')]


def android_input(page, w):
    """Writing with an Android phone's keyboard as Chrome hands it over. A tap in a word makes the
    keyboard mark that word as composing (for its suggestions) and end the composition, the word
    unchanged, when the caret moves on: Word's text stays as it was. A letter typed inside the
    word (the keyboard ends the composition first, as AOSP's does, and inserts the letter), a
    letter at the end of a marked word, a suggestion taken for it, change only those letters: a
    format or a formula inside the word stays."""
    doc = DOC.replace('bold word', '\\textbf{bold} word')
    load_doc(page, doc); settle(page, 300)
    before = body_of(page)
    tap_text(page, 'here.', 2)
    page.evaluate(REGION, ['here', None, 0]); comp_end(page, 'here')
    check(f'a word an Android keyboard marked, ended unchanged, is written once ({w})', body_of(page) == before, body_of(page)[-40:])
    load_doc(page, doc); tap_text(page, 'here.', 2)
    cdp = page.context.new_cdp_session(page)
    page.evaluate(REGION, ['here', None, 0]); comp_end(page, 'here')
    cdp.send('Input.insertText', {'text': 'x'}); settle(page, 150)
    page.keyboard.type('Q'); settle(page, 200)
    check(f'a letter typed in the marked word goes where it was typed, the caret after it ({w})', 'Second paragraph hexQre.' in src(page), body_of(page)[-40:])
    load_doc(page, doc); click_text(page, 'bold', 4)
    page.evaluate(REGION, ['bold', 'bolds', 5]); comp_end(page, 'bolds')
    check(f'a letter at the end of a marked bold word stays bold ({w})', 'with a \\textbf{bolds} word.' in src(page), body_of(page)[:80])
    load_doc(page, doc); tap_text(page, 'paragraph', 3)
    page.evaluate(REGION, ['paragraph', 'paragraphs', 10]); comp_end(page, 'paragraphs')
    check(f'a suggestion taken for the marked word replaces it ({w})', 'First paragraphs here' in src(page), body_of(page)[:60])
    # a marked word in two formats ("he\textbf{re}") and one after a formula ("$n$th"): a letter at
    # its end and a suggestion change those letters alone; the format and the formula stay
    two = DOC.replace('Second paragraph here.', 'Second paragraph he\\textbf{re} and $n$th now.')
    load_doc(page, two); settle(page, 300)
    d = page.evaluate(SPAN_REGION, ['he', 're', 's', None]); comp_end(page, d)
    check(f'a letter at the end of a word in two formats goes in the last, the first kept ({w})', 'paragraph he\\textbf{res} and' in src(page), body_of(page)[-60:])
    load_doc(page, two); settle(page, 300)
    d = page.evaluate(SPAN_REGION, ['he', 're', '=there', None]); comp_end(page, d)
    page.keyboard.type('Q'); settle(page, 200)
    check(f'a suggestion for a word in two formats keeps the format and puts the caret after it ({w})', 'paragraph the\\textbf{reQ} and' in src(page), body_of(page)[-60:])
    load_doc(page, two); settle(page, 300)
    d = page.evaluate(SPAN_REGION, ['@atom', 'th', 's', None]); comp_end(page, d)
    check(f'a letter at the end of a word after a formula keeps the formula ({w})', 'and $n$ths now.' in src(page), (d, body_of(page)[-60:]))
    # a suggestion that keeps the old word's last letters ("here" to "there"), and a selected word
    # typed over with a word ending as it did ("here" to "the"): the caret after the whole new word
    load_doc(page, doc); tap_text(page, 'here.', 2)
    page.evaluate(REGION, ['here', 'there', 5]); comp_end(page, 'there')
    page.keyboard.type('Q'); settle(page, 200)
    check(f'after a suggestion ending as the old word did, the caret is after it ({w})', 'Second paragraph thereQ.' in src(page), body_of(page)[-40:])
    load_doc(page, doc); select_text(page, 'here', 1)
    cdp = page.context.new_cdp_session(page)
    for t in ('t', 'th', 'the'):
        cdp.send('Input.imeSetComposition', {'text': t, 'selectionStart': len(t), 'selectionEnd': len(t)}); settle(page, 40)
    cdp.send('Input.insertText', {'text': 'the'}); settle(page, 100)
    cdp.send('Input.insertText', {'text': ' x'}); settle(page, 150)
    check(f'a word composed over a selection ending as it did leaves the caret after it ({w})', 'Second paragraph the x.' in src(page), body_of(page)[-40:])
    # words composed one by one, as a keyboard types them, at the end of a paragraph before a list:
    # the second after a space that ends the paragraph so far (the page draws that caret at the
    # list's start, caretNow() knows the place)
    load_doc(page, doc.replace('Second paragraph here.', '\\begin{itemize}\n\\item One\n\\end{itemize}')); settle(page, 300)
    click_text(page, 'word.', 5)
    cdp = page.context.new_cdp_session(page)
    for wd in ('Hello', 'world'):
        for i in range(1, len(wd) + 1):
            cdp.send('Input.imeSetComposition', {'text': wd[:i], 'selectionStart': i, 'selectionEnd': i}); settle(page, 40)
        cdp.send('Input.insertText', {'text': wd}); settle(page, 100)
        if wd == 'Hello':
            cdp.send('Input.insertText', {'text': ' '}); settle(page, 100)
    check(f'words composed after a space ending a paragraph stay in it ({w})', 'word.Hello world\n' in src(page) and '\\item One\n' in src(page), body_of(page)[:120])
    # a word still composing when Bold is tapped goes in first, the next word bold (Word takes an
    # input method's word before a button acts); and a command that draws the page again while the
    # keyboard marks a word leaves the keys after it working
    load_doc(page, doc); click_text(page, 'here.', 5)
    cdp.send('Input.insertText', {'text': ' '}); settle(page, 100)
    for wd in ('Hello', 'world'):
        for i in range(1, len(wd) + 1):
            cdp.send('Input.imeSetComposition', {'text': wd[:i], 'selectionStart': i, 'selectionEnd': i}); settle(page, 40)
        if wd == 'Hello':
            tap(page, page.locator('#rb-b'), 250)
    cdp.send('Input.insertText', {'text': 'world'}); settle(page, 150)
    check(f'a word composing when Bold is tapped is kept, the next one bold ({w})', 'here. Hello\\textbf{world}' in src(page), body_of(page)[-50:])
    load_doc(page, doc); tap_text(page, 'here.', 2)
    page.evaluate(REGION, ['here', None, 0])
    # (Bold with the caret inside a word bolds the word, as Word's does: PR 118; the key goes in it)
    tap(page, page.locator('#rb-b'), 250)
    cdp.send('Input.insertText', {'text': 'Z'}); settle(page, 150)
    check(f'a key after a command run while the keyboard marks a word goes in ({w})', 'Second paragraph \\textbf{heZre}.' in src(page), src(page)[src(page).find('Second'):][:60])
    # Select All, then a word composed (a phone's keyboard composes every word): the word is the
    # document's body, as a key typed makes it
    load_doc(page, doc); tap_text(page, 'Second paragraph', 2)
    page.evaluate("window.rikuy.runCommand('select-all')"); settle(page, 200)
    for t in ('X', 'Xy'):
        cdp.send('Input.imeSetComposition', {'text': t, 'selectionStart': len(t), 'selectionEnd': len(t)}); settle(page, 40)
    cdp.send('Input.insertText', {'text': 'Xy'}); settle(page, 200)
    cdp.send('Input.insertText', {'text': ' z'}); settle(page, 200)
    check(f'a word composed over Select All is the whole body ({w})', '\\begin{document}\n\nXy z\n\n\\end{document}' in src(page), src(page)[-60:])
    # a line break a keyboard or dictation writes as text: a new paragraph, as Enter makes; lines
    # in more text (a keyboard's clipboard) are a paste: one undo step, a cell's words kept in it
    load_doc(page, doc); tap_text(page, 'paragraph here.', 4)
    cdp.send('Input.insertText', {'text': '\n'}); settle(page, 200)
    n0 = page.evaluate('window.rikuy.hist.length')
    cdp.send('Input.insertText', {'text': 'ab\ncd\n\n' + '\n'.join('line %d' % i for i in range(40))}); settle(page, 300)
    n1 = page.evaluate('window.rikuy.hist.length')
    check(f'a line break written as text makes a new paragraph, more lines one paste ({w})', 'Second para\n\nab cd\n\nline 0 line 1' in src(page) and n1 == n0 + 1, (n0, n1, body_of(page)[-80:]))
    load_doc(page, doc.replace('Second paragraph here.', '\\begin{tabular}{ll}\na & bee\\\\\nc & d\n\\end{tabular}')); settle(page, 300)
    click_text(page, 'bee', 3)
    cdp.send('Input.insertText', {'text': 'x\ny'}); settle(page, 300)
    check(f'lines written as text in a table cell stay its words ({w})', 'a & beex y\\\\' in src(page), body_of(page)[-60:])



KB_DOC = '\\documentclass{article}\n\\begin{document}\n' + '\n\n'.join(f'Paragraph number {i} with a few words in it.' for i in range(1, 40)) + '\n\\end{document}\n'
# a phone's on-screen keyboard: Chrome on Android and Safari on iOS leave the window's height as it
# is and shorten the visual viewport (the keyboard's top at 500 of 820 px)
KEYBOARD = """(up) => { const vv = visualViewport; if (up) { const H = innerHeight - 320; Object.defineProperty(vv, 'height', { configurable: true, get: () => H }); } else delete vv.height; vv.dispatchEvent(new Event('resize')); }"""
CARET_Y = "(() => { const r = getSelection().getRangeAt(0).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight - 320]; })()"


def keyboard_caret(page, w):
    """The caret stays in sight above a phone's on-screen keyboard, as in Word's phone app: a tap
    low on the screen, then the keyboard coming up over it, scrolls it above the keyboard; and the
    lines Enter makes there go on scrolling up, never under the keyboard."""
    load_doc(page, KB_DOC); settle(page, 300)
    low = page.evaluate("""() => { const sp = [...document.querySelectorAll('#pages span.t')].filter((x) => x.getBoundingClientRect().top > innerHeight - 220 && x.getBoundingClientRect().bottom < innerHeight - 90); return sp.length ? sp[0].textContent : null; }""")
    tap_text(page, low, 3)
    page.evaluate(KEYBOARD, True); settle(page, 300)
    y = page.evaluate(CARET_Y)
    check(f'a caret tapped low on the screen is scrolled above the keyboard as it comes up ({w})', y[0] >= 0 and y[1] <= y[2], (low, y))
    cdp = page.context.new_cdp_session(page)
    seen = []
    for _ in range(6):
        page.keyboard.press('Enter'); settle(page, 150)
        cdp.send('Input.insertText', {'text': 'x'}); settle(page, 150)
        seen.append(page.evaluate(CARET_Y))
    check(f'lines typed with Enter above the keyboard stay in sight ({w})', all(a[0] >= 0 and a[1] <= a[2] for a in seen) and 'Par' + '\n\nx' * 6 + 'agraph' in src(page), seen)
    page.evaluate(KEYBOARD, False); settle(page, 200)
    # the zoom button tapped while typing: the page keeps the focus (the keyboard stays up) and the
    # caret stays where it was, as Word's zoom leaves it
    load_doc(page, DOC); tap_text(page, 'Second paragraph', 4)
    tap(page, page.locator('#zoomv'), 400)
    focus = page.evaluate('document.activeElement.id')
    cdp.send('Input.insertText', {'text': 'Q'}); settle(page, 200)
    tap(page, page.locator('#zoomv'), 400)
    check(f'the zoom button leaves the page its focus and the caret its place ({w})', focus == 'pages' and 'SecoQnd paragraph' in src(page), (focus, body_of(page)[-50:]))
    # a browser whose keyboard makes the window itself shorter (Firefox for Android): the same
    width = page.viewport_size['width']
    load_doc(page, KB_DOC); settle(page, 300)
    low = page.evaluate("""() => { const sp = [...document.querySelectorAll('#pages span.t')].filter((x) => x.getBoundingClientRect().top > innerHeight - 220 && x.getBoundingClientRect().bottom < innerHeight - 90); return sp.length ? sp[0].textContent : null; }""")
    tap_text(page, low, 3)
    page.set_viewport_size({'width': width, 'height': 450}); settle(page, 500, full=True)
    y = page.evaluate("(() => { const r = getSelection().getRangeAt(0).getBoundingClientRect(), d = document.getElementById('desk').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), Math.round(d.bottom)]; })()")
    check(f'a window the keyboard makes shorter scrolls the caret into what is left of the page ({w})', y[0] >= 0 and y[1] <= y[2], (low, y))
    page.set_viewport_size({'width': width, 'height': 820}); settle(page, 300, full=True)



def desktop_input(page, w):
    """What the phone's fixes must leave alone on a desktop. An input method composing pinyin
    ("nihao") goes on composing through a press on a ribbon tab, and converts to its characters:
    nothing half typed is written. A window made shorter keeps the reader's place in a long
    document, the caret far above, as Word does: the page scrolls back to the caret only for a
    phone's keyboard."""
    load_doc(page, DOC); settle(page, 300)
    click_text(page, 'Second paragraph', 6)
    cdp = page.context.new_cdp_session(page)
    for t in ('n', 'ni', 'nih', 'niha', 'nihao'):
        cdp.send('Input.imeSetComposition', {'text': t, 'selectionStart': len(t), 'selectionEnd': len(t)}); settle(page, 40)
    open_tab(page, 'Insert')
    cdp.send('Input.imeSetComposition', {'text': '你好', 'selectionStart': 2, 'selectionEnd': 2}); settle(page, 60)
    cdp.send('Input.insertText', {'text': '你好'}); settle(page, 200)
    check(f'pinyin composing through a press on a ribbon tab converts, none of it written ({w})', 'Second你好 paragraph' in src(page) and 'nihao' not in src(page), body_of(page)[-50:])
    open_tab(page, 'Home')
    load_doc(page, LONG); settle(page, 300)
    click_text(page, 'Words of part 2', 3)
    page.evaluate("(() => { const d = document.getElementById('desk'); d.scrollTop = Math.min(6000, d.scrollHeight - d.clientHeight - 10); })()"); settle(page, 200)
    t0 = page.evaluate("document.getElementById('desk').scrollTop")
    width, height = page.viewport_size['width'], page.viewport_size['height']
    page.set_viewport_size({'width': width, 'height': height - 100}); settle(page, 600, full=True)
    t1 = page.evaluate("document.getElementById('desk').scrollTop")
    page.set_viewport_size({'width': width, 'height': height}); settle(page, 400, full=True)
    check(f'a desktop window made shorter keeps the reader\'s place, not the caret\'s ({w})', t0 > 3000 and t1 > t0 - 600, (t0, t1))


SPACING = "*:not(#pages *):not(#pages) { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p:not(#pages *) { margin-bottom: 2em !important; }"
CUT = """(sel) => { const out = []; for (const root of document.querySelectorAll(sel)) for (const e of [root, ...root.querySelectorAll('*')]) {
  if (!e.checkVisibility || !e.checkVisibility() || !e.textContent.trim() || e.matches('.sr, .sr *')) continue; const c = getComputedStyle(e);
  const y = /hidden|clip/.test(c.overflowY) && e.scrollHeight > e.clientHeight + 1, x = /hidden|clip/.test(c.overflowX) && e.scrollWidth > e.clientWidth + 1 && c.textOverflow !== 'ellipsis';
  if (y || x) out.push([(e.id || e.className || e.tagName).toString().slice(0, 24), e.textContent.trim().slice(0, 24), e.scrollWidth + 'x' + e.scrollHeight, e.clientWidth + 'x' + e.clientHeight]); }
  return out.slice(0, 12); }"""


def text_spacing(page, w):
    """WCAG 1.4.12 (UI-PRINCIPLES.md L8): with lines 1.5 apart, paragraphs 2 em apart, letters
    0.12 em and words 0.16 em, no text of the bar, the status bar, the dialogs, File or the Styles
    pane is cut off (a word the status bar shortens with "…" where it is short of room is its
    design at any spacing, and screen reader text is hidden on purpose)."""
    touch = page.evaluate("matchMedia('(pointer: coarse)').matches")
    load_doc(page, DOC)
    page.add_style_tag(content=SPACING); settle(page, 300)
    cut = {'bar and status bar': page.evaluate(CUT, '#bar, #status')}
    for cmd in ('font-dialog', 'paragraph-settings', 'page-setup', 'insert-table-dialog', 'share', 'properties', 'word-count', 'autocorrect-options'):
        click_text(page, 'Second paragraph', 3); run_cmd(page, cmd); settle(page, 300)
        cut[cmd] = page.evaluate(CUT, 'body > .pop')
        page.keyboard.press('Escape'); settle(page, 100)
    open_tab(page, 'File', touch); settle(page, 400); until(page, RECENT)
    cut['File'] = page.evaluate(CUT, '#rp-file')
    page.keyboard.press('Escape'); settle(page, 300)
    if not touch:
        run_cmd(page, 'styles-pane'); settle(page, 300)
        cut['Styles pane'] = page.evaluate(CUT, '#stylespane')
    cut = {k: v for k, v in cut.items() if v}
    check(f'with WCAG\'s text spacing nothing of the bar, the status bar, eight dialogs, File or the Styles pane is cut off ({w})', not cut, cut)



TARGET_GAPS = """(sel) => { const T = [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility() && e.getBoundingClientRect().width > 0 && !e.closest('[inert]'));
  const R = T.map((e) => [e, e.getBoundingClientRect()]); const bad = [];
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const [a, p] = R[i], [b, q] = R[j]; if (a.contains(b) || b.contains(a)) continue;
    const dx = Math.max(0, Math.max(p.left, q.left) - Math.min(p.right, q.right)), dy = Math.max(0, Math.max(p.top, q.top) - Math.min(p.bottom, q.bottom));
    if (Math.max(dx, dy) < 8) bad.push([(a.id || a.getAttribute('aria-label') || a.textContent.trim()).slice(0, 16), (b.id || b.getAttribute('aria-label') || b.textContent.trim()).slice(0, 16), Math.round(Math.max(dx, dy))]); }
  return bad.slice(0, 14); }"""
TARGETS = 'button, input:not([type=hidden]):not(.nf *), select:not(.nf *), .nf, textarea, a[href], [role=tab], label:has(input[type=checkbox]), label:has(input[type=radio])'


def phone_status(page, w):
    """A phone's status bar (UX pass of 15 Dec 2026): the views and Mobile View, the page number and
    the word count all whole inside the screen with no sideways scroll to reach them (Page 1 of 3
    sat across the edge at 390 px), each a 44 px target; the rest (language, Track Changes, New
    document, Load the sample) may scroll past the edge. And the sample's live graph takes the
    screen's width in Mobile View (it was 48 % of the line: a 165 px plot, its legend over the curves)."""
    page.wait_for_function("document.querySelector('.w-live')", timeout=20000); settle(page, 600)
    g = page.evaluate("""(() => { const s = document.getElementById('status'), S = s.getBoundingClientRect(), R = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
      const lw = document.querySelector('.w-live').getBoundingClientRect(), d = document.querySelector('#pages .it').getBoundingClientRect();
      return { S: [Math.round(S.left), Math.round(S.right)], items: { pages: R('st-pages'), words: R('st-words'), views: R('st-views'), mobile: R('sv-mobile') }, live: Math.round(lw.width), line: Math.round(d.width), sx: s.scrollLeft, text: document.getElementById('st-pages').textContent }; })()""")
    for k in ('pages', 'words'):
        it = g['items'][k]
        check(f'{k} are whole inside the status bar, not past its edge ({w})', it['l'] >= g['S'][0] and it['r'] <= g['S'][1], g)
        check(f'{k} are 44 px tall under a finger ({w})', it['h'] >= 44 and it['w'] >= 44, g)
    check(f'the views and Mobile View are whole in sight, 44 px ({w})', g['items']['views']['r'] <= g['items']['mobile']['l'] and g['items']['mobile']['r'] <= g['S'][1] and g['items']['mobile']['h'] >= 44 and g['items']['mobile']['w'] >= 44, g)
    check(f'the live graph is as wide as the lines of Mobile View ({w})', g['live'] >= g['line'] - 4, g)
    # (no label cut by the bar's edge, at rest and scrolled: an item is whole inside, fully past the edge, or not drawn)
    CUT = """(() => { const s = document.getElementById('status'), S = s.getBoundingClientRect(), bad = [];
      for (const e of s.children) { if (!e.offsetParent || e.getBoundingClientRect().width < 1 || getComputedStyle(e).visibility === 'hidden') continue; const r = e.getBoundingClientRect();
        const inside = r.left >= S.left - 0.5 && r.right <= S.right + 0.5, outside = r.right <= S.left + 0.5 || r.left >= S.right - 0.5;
        if (!inside && !outside) bad.push([e.id || e.className, Math.round(r.left), Math.round(r.right)]); }
      return bad; })()"""
    cut = {'rest': page.evaluate(CUT)}
    mx = page.evaluate("(() => { const s = document.getElementById('status'); return s.scrollWidth - s.clientWidth; })()")
    for pos in range(20, int(mx) + 1, 20):
        page.evaluate("(v) => { document.getElementById('status').scrollLeft = v; }", pos); settle(page, 80)
        c = page.evaluate(CUT)
        if c: cut['scroll %d' % pos] = c
    page.evaluate("document.getElementById('status').scrollLeft = 0"); settle(page, 150)
    cut = {k: v for k, v in cut.items() if v}
    check(f'no status bar label is cut by the edge, at rest or scrolled ({w})', not cut, cut)
    # (one row, 45 px, also with a long page label and word count, and with the storage warning, which is a line of its own above the bar)
    H = "Math.round(document.getElementById('status').getBoundingClientRect().height)"
    check(f'the status bar is one row ({w})', page.evaluate(H) <= 48, page.evaluate(H))
    keep = page.evaluate("[document.getElementById('st-pages').textContent, document.getElementById('st-words').textContent]")
    page.evaluate("() => { document.getElementById('st-pages').textContent = 'Page 100 of 999'; document.getElementById('st-words').textContent = '12,345 words'; }"); settle(page, 300)
    g2 = page.evaluate("""(() => { const s = document.getElementById('status').getBoundingClientRect(); const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; };
      return { s: [Math.round(s.left), Math.round(s.right)], h: Math.round(s.height), pages: r('st-pages'), words: r('st-words'), cut: """ + CUT + """ }; })()""")
    check(f'a long page label and word count stay whole on one row ({w})', g2['h'] <= 48 and g2['pages'][0] >= g2['s'][0] and g2['words'][1] <= g2['s'][1] and not g2['cut'], g2)
    page.evaluate("([a, b]) => { document.getElementById('st-pages').textContent = a; document.getElementById('st-words').textContent = b; }", keep); settle(page, 300)
    page.evaluate("document.getElementById('st-save').textContent = 'Not kept in this browser. Save the project as .zip.'"); settle(page, 400)
    g3 = page.evaluate("""(() => { const s = document.getElementById('status').getBoundingClientRect(), v = document.getElementById('st-save'), b = v.getBoundingClientRect();
      return { h: Math.round(s.height), banner: v.classList.contains('st-banner'), above: b.bottom <= s.top + 0.5 && b.height > 0, whole: b.left >= 0 && b.right <= innerWidth && v.scrollWidth <= v.clientWidth + 1, pages: Math.round(document.getElementById('st-pages').getBoundingClientRect().right) <= Math.round(s.right) }; })()""")
    check(f'the storage warning is a line of its own above the one-row status bar, whole ({w})', g3['h'] <= 48 and g3['banner'] and g3['above'] and g3['whole'] and g3['pages'], g3)
    shot(page, 'phone-status-warning-%s' % w.split()[0])
    page.evaluate("document.getElementById('st-save').textContent = 'Saved in this browser'"); settle(page, 400)
    check(f'the warning gone, its line goes too ({w})', not page.evaluate("document.getElementById('st-save').classList.contains('st-banner')"))
    shot(page, 'phone-status-%s' % w.split()[0])


def target_gaps(page, w):
    """8 px between any two targets under a finger (UI-PRINCIPLES.md T3, Google's rule): the status
    bar, and the Paragraph, Insert Table, Share, Word Count, Page setup, Font, AutoCorrect Options,
    Symbols, Find and Replace and Bookmark dialogs (the views, a dialog's tabs and the Paragraph
    dialog's fields were 2 px apart; the review of PR 90 found 3 to 6 px in the last five)."""
    load_doc(page, DOC)
    bad = {'status bar': page.evaluate(TARGET_GAPS, '#status :is(%s)' % TARGETS)}
    for cmd in ('paragraph-settings', 'insert-table-dialog', 'share', 'word-count', 'page-setup', 'font-dialog', 'autocorrect-options', 'more-symbols', 'replace', 'bookmark'):
        click_text(page, 'Second paragraph', 3)
        run_cmd(page, cmd); settle(page, 300)
        root = '#fr' if cmd == 'replace' else 'body > .pop'
        bad[cmd] = page.evaluate(TARGET_GAPS, root + ' :is(%s)' % TARGETS)
        if not page.evaluate("(r) => !!document.querySelector(r) && document.querySelector(r).checkVisibility()", root):
            bad[cmd] = 'did not open'
        page.keyboard.press('Escape'); settle(page, 100)
    bad = {k: v for k, v in bad.items() if v}
    check(f'every two targets 8 px apart in the status bar and ten dialogs ({w})', not bad and len(bad) == 0, bad)



def tooltips(page, w):
    """Every tooltip of the bar, the status bar and File's Home says the control's name first,
    then its keys where it has some, then what it does (UI-PRINCIPLES.md C14): the template's own
    titles had the description alone ("Show the PDF as TeX makes it, beside the page", without
    Ctrl+F2). Native tooltips: Esc and the pointer are the browser's (WCAG 1.4.13 leaves them to it)."""
    load_doc(page, DOC)
    open_tab(page, 'File'); settle(page, 400); until(page, RECENT)
    tips = page.evaluate("""(() => { const reg = window.rikuy.cmds.commands(), byEl = new Map(reg.filter((c) => c.static && c.el).map((c) => [c.el, c]));
      return [...document.querySelectorAll('#bar button, #bar input, #status button, #status input, #rf-home button')].filter((e) => e.checkVisibility() && !['st-lang', 'st-track', 'st-words'].includes(e.id)).map((e) => { const c = byEl.get(e.id);
        return [e.id || e.className, c ? c.name : e.getAttribute('aria-label'), e.title, c ? !!((c.keys || []).length + (c.keysElsewhere || []).length) : false]; }); })()""")
    # (its keys right after the name, then a colon and the sentence: "Open (Ctrl+O): open …")
    bad = [t for t in tips if not t[2].lower().startswith((t[1] or '').lower()) or len(t[2]) <= len(t[1] or '') + 3 or (t[3] and not t[2].startswith(t[1] + ' (')) or ': ' not in t[2]]
    check(f'every tooltip of the bar, the status bar and File\'s Home: its name, its keys, what it does ({w})', tips and not bad and not page.evaluate("!!document.querySelector('[role=tooltip]')"), bad)
    page.keyboard.press('Escape')


def tab_picker(page, w):
    """On a phone the ribbon's tabs are the list "Ribbon tab": a tab chosen there by a tap gives the
    page its focus back at the caret, as Word's ribbon leaves the caret in the document (the list
    kept it, and the on-screen keyboard went down); chosen by the keys, the list keeps it."""
    load_doc(page, DOC)
    click_text(page, 'Second paragraph', 6)
    sel = page.get_by_role('combobox', name='Ribbon tab', exact=True)
    sel.tap(); settle(page, 100)
    sel.select_option(label='Insert'); settle(page, 250)
    st = page.evaluate("[document.activeElement.id, window.rikuy.rbTab]")
    page.keyboard.type('Q'); settle(page, 200)
    check(f'a tab chosen in "Ribbon tab" by a tap: Insert open, the focus on the page, the next key at the caret ({w})', st == ['pages', 'insert'] and 'SecondQ paragraph' in src(page), [st, [l for l in src(page).splitlines() if 'Q' in l][:1]])
    sel.focus(); page.keyboard.press('ArrowDown'); settle(page, 200)
    st = page.evaluate("[document.activeElement.id, window.rikuy.rbTab]")
    check(f'chosen by the keys, the list keeps the focus for the next arrow ({w})', st[0] == 'rb-tabsel' and st[1] != 'insert', st)


IOS_FIX = """([word, data]) => { const R = document.getElementById('pages'), sp = [...R.querySelectorAll('span.t')].find((x) => x.textContent.includes(word)); if (!sp) return false;
  const n = sp.firstChild, st = n.data.indexOf(word), s = getSelection(); s.collapse(n, st + word.length);
  return !R.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText', data, targetRanges: [new StaticRange({ startContainer: n, startOffset: st, endContainer: n, endOffset: st + word.length })], bubbles: true, cancelable: true })); }"""


def ios_autocorrect(page, w):
    """iOS's autocorrect as Safari hands it over: one insertText of the corrected word whose target is
    the word typed, the selection a caret after it. The word is replaced, as typed by hand would be;
    it went in at the caret, "tehthe"."""
    load_doc(page, DOC)
    click_text(page, 'Second paragraph here', 21)
    page.keyboard.type(' teh'); settle(page, 250)
    ok = page.evaluate(IOS_FIX, ['teh', 'the']); settle(page, 250)
    check(f'an iOS autocorrect over the word before the caret replaces it: "here the." ({w})', ok and 'Second paragraph here the.' in src(page) and 'teh' not in src(page), [l for l in src(page).splitlines() if 'Second' in l])
    page.keyboard.type('Q'); settle(page, 200)
    check(f'and the caret after the word it wrote ({w})', 'here theQ.' in src(page), [l for l in src(page).splitlines() if 'Second' in l])


def box_tab(page, w):
    """Round 3: in an endnote's box (Ctrl+Alt+D), a LaTeX box, Tab and Shift+Tab go round its
    field and buttons, as in a dialog: past Done the focus fell to the page's body and the next
    keys typed nothing. The field keeps the focus as the box opens."""
    load_doc(page, DOC)
    click_text(page, 'Second paragraph', 3)
    page.keyboard.press('Control+Alt+d'); settle(page, 300)
    first = page.evaluate("document.activeElement.id")
    seen = []
    for k in ['Tab'] * 4 + ['Shift+Tab'] * 4:
        page.keyboard.press(k); settle(page, 30)
        seen.append(page.evaluate("(() => { const a = document.activeElement; return a.closest('.pop-en') ? (a.id || a.textContent.trim()) : a === document.body ? 'BODY' : 'out:' + (a.id || a.tagName); })()"))
    check(f'Tab and Shift+Tab go round an endnote\'s box ({w})', first == 'pop-endnote' and all(x and not x.startswith('out') and x != 'BODY' for x in seen) and 'pop-endnote' in seen[:4], [first, seen])
    page.keyboard.type('n'); settle(page, 100)
    page.keyboard.press('Escape'); settle(page, 200)



MATH_SEL = '\\documentclass{article}\n\\begin{document}\nFirst words, then $\\alpha + \\beta = \\gamma$ in the line and on.\n\\begin{equation}\n  V(k) = \\max_{c} \\bigl\\{ u(c) + \\beta V(k) \\bigr\\}\n\\end{equation}\nLast words here.\n\\end{document}\n'
# (the share of pure white pixels in a PNG, read in the page: CI has no Pillow)
WHITE = """async (s) => { const b = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type: 'image/png' }));
  const c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d'); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, b.width, b.height).data; let n = 0, white = 0;
  for (let i = 0; i < d.length; i += 4) { n++; if (d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245) white++; } return Math.round(white / n * 1000) / 1000; }"""


def math_selection(page, w):
    """A selection across formulas, as Word draws it: one plain highlight over each formula, where
    the browser drew a patchwork of its glyphs' boxes, white between them (the spaces round + and
    =, the limits under max)."""
    load_doc(page, MATH_SEL); settle(page, 300)
    page.evaluate("""() => { const sp = [...document.querySelectorAll('#pages span.t')], a = sp.find((x) => x.textContent.includes('First words')), z = sp.find((x) => x.textContent.includes('Last words'));
      const r = document.createRange(); r.setStart(a.firstChild, 0); r.setEnd(z.firstChild, 4); document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }""")
    settle(page, 200)
    out = []
    for sel in ('#pages .atom.m .katex-html', '#pages .atom.dm .katex-html'):
        b = page.locator(sel).first.bounding_box()
        png = page.screenshot(clip={'x': b['x'], 'y': b['y'] + b['height'] * 0.3, 'width': b['width'], 'height': max(2, b['height'] * 0.4)})
        out.append(page.evaluate(WHITE, base64.b64encode(png).decode()))
    shot(page, 'math-selection-' + w.replace(' ', '').replace(',', '-'))
    check(f'a selection over an inline formula and a display: each highlighted whole, no white between its glyphs ({w})', all(x < 0.02 for x in out), out)




def r6_save_words(page, w):
    """(round 6) The words beside the document's name while an edit waits to be kept: "Saving…", as
    Word's AutoSave says, then "Saved". They read "Not saved" after every keystroke, which a person
    takes for a failure; "Not saved" is left for a text this browser could not keep. Their change
    moved the search box beside them at every edit, by the difference of the words' widths."""
    load_doc(page, '\\documentclass{article}\n\\begin{document}\nWords here.\n\\end{document}\n'); settle(page, 300)
    click_text(page, 'Words here.', 11)
    SX = "() => Math.round(document.querySelector('#bar .search, #bar input').getBoundingClientRect().x)"
    until(page, "() => document.getElementById('savestate').textContent === 'Saved'", timeout=8000); x0 = page.evaluate(SX)
    page.keyboard.type('X')
    now, x1 = page.evaluate("document.getElementById('savestate').textContent"), page.evaluate(SX)
    until(page, "() => document.getElementById('savestate').textContent === 'Saved'", timeout=8000)
    check(f'the save state says Saving… while an edit waits, then Saved ({w})', now == 'Saving…' and page.evaluate("document.getElementById('savestate').textContent") == 'Saved', now)
    check(f'and the search box beside it stays where it is ({w})', x0 == x1 == page.evaluate(SX), (x0, x1, page.evaluate(SX)))


def file_short(p):
    """File on a short window, a 1366 x 768 laptop's and 900 x 600: every command reachable by
    scrolling the view, the column's bottom padding with it (stretched to the window's height, the
    column stopped there and its last commands ran under the status bar, past the scroll's end);
    on a tall window the column's colour reaches the status bar."""
    for w, h in ((1366, 768), (900, 600), (1920, 1080)):
        browser, page, errors = open_page(p, width=w, height=h)
        page.click('#rt-file'); settle(page, 300)
        g = page.evaluate("""() => { const r = document.getElementById('ribbon'); r.scrollTop = r.scrollHeight;
          const tb = document.querySelector('#rp-file > .rb-tb'), last = [...tb.querySelectorAll('.btn')].filter((b) => b.offsetParent).pop();
          return { last: last.getBoundingClientRect().bottom, col: tb.getBoundingClientRect().bottom, status: document.getElementById('status').getBoundingClientRect().top, name: last.textContent.trim() }; }""")
        check(f'File at {w} x {h}: its last command ({g["name"]}) clear of the status bar once scrolled to the end', g['last'] <= g['status'] - 8, g)
        check(f'File at {w} x {h}: its column reaches the status bar', abs(g['col'] - g['status']) <= 1, g)
        check(f'no console errors (file_short, {w} x {h})', not errors, errors[:3])
        browser.close()


def ui_leftovers(p):
    """The UI leftovers after PR 166: the status bar's language cut short with an ellipsis on a
    touch screen as with a mouse; the Equation split button's caret level with its label at
    1024 px; File's Options one command a line; Help's keys each on one line."""
    errs = '\\documentclass{article}\n\\begin{document}\nSome words here with a mistaek and wronng and colour and houze.\n\\end{document}\n'
    LANG = """() => { const e = document.getElementById('st-lang'); const c = getComputedStyle(e); return [c.display, e.scrollWidth > e.clientWidth + 1, c.textOverflow, Math.round(e.getBoundingClientRect().height), e.classList.contains('st-gone')]; }"""
    OPTS = """() => { const g = document.querySelector('#rp-file .rb-grp[data-group="options"]'); const bs = [...g.querySelectorAll(':scope > .btn:not(.rb-gbtn)')].filter((b) => b.checkVisibility()).map((b) => b.getBoundingClientRect()); const gr = g.getBoundingClientRect(); const d = document.querySelector('#rp-file .rb-dl'); return { n: bs.length, lefts: bs.map((r) => Math.round(r.left)), tops: bs.map((r) => Math.round(r.top)), inside: bs.every((r) => r.right <= gr.right + 1 && r.left >= gr.left - 1), below: !d || d.getBoundingClientRect().top >= Math.max(...bs.map((r) => r.bottom)) - 1 }; }"""
    KEYS = """() => [...document.querySelectorAll('.pop-guide dl.keys dt')].filter((e) => e.checkVisibility()).map((e) => { const r = document.createRange(); r.selectNodeContents(e); const lines = new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size; return [e.textContent, lines, e.scrollWidth > e.clientWidth + 1]; }).filter((x) => x[1] > 1 || x[2])"""
    EQ = """() => { const b = document.getElementById('ri-eq'); const x = b.parentElement.querySelector('.rb-x'); const lab = b.querySelector('.rb-bl'); if (!lab || !lab.checkVisibility()) return null; const sv = [...x.querySelectorAll('svg')].find((s) => s.checkVisibility()); const L = lab.getBoundingClientRect(), S = sv.getBoundingClientRect(); return [Math.round(((L.top + L.bottom) - (S.top + S.bottom)) / 2), Math.round(S.left - L.right)]; }"""
    for touch in (False, True):
        tag = 'touch' if touch else 'mouse'
        for width in (800, 1024, 1279):
            b, page, err = open_page(p, width, 800, touch=touch)
            settle(page, 600); load_doc(page, errs)
            try: page.wait_for_function("document.getElementById('st-lang') && /spelling error/.test(document.getElementById('st-lang').textContent)", timeout=20000)
            except Exception: pass
            settle(page, 800)
            d = page.evaluate(LANG)
            check(f"the status bar's language, cut short, ends in an ellipsis ({tag}, {width} px)", d[1] and d[2] == 'ellipsis' and d[0] == 'block' and not d[4], d)
            if touch and not d[4]:
                check(f'and stays a 44 px target ({tag}, {width} px)', d[3] >= 44, d)
            check(f'no console errors (ui_leftovers, {tag}, {width} px)', not err, err[:3])
            b.close()
        b, page, err = open_page(p, 1024, 800, touch=touch)
        settle(page, 600); page.evaluate("window.rikuy.selectTab('insert')"); settle(page, 500)
        e = page.evaluate(EQ)
        if e is not None:
            check(f"Insert's Equation: the caret sits level with its label, beside it (1024 px, {tag})", abs(e[0]) <= 2 and 0 <= e[1] <= 16, e)
        b.close()
        for width in (1024, 1366):
            b, page, err = open_page(p, width, 800, touch=touch)
            settle(page, 600); page.evaluate("window.rikuy.selectTab('file')"); settle(page, 600)
            o = page.evaluate(OPTS)
            check(f"File's Options: one command a line, each starting at the same left edge ({tag}, {width} px)", o['n'] >= 3 and len(set(o['lefts'])) == 1 and len(set(o['tops'])) == o['n'], o)
            check(f"File's Options: every command inside the column, above Download ({tag}, {width} px)", o['inside'] and o['below'], o)
            b.close()
        for width in (390, 768, 1366):
            b, page, err = open_page(p, width, 860, touch=touch)
            settle(page, 600); page.evaluate("window.rikuy.runCommand('help-keys')"); settle(page, 600)
            k = page.evaluate(KEYS)
            check(f"Help's Keyboard shortcuts: every key list on one line, inside its column ({tag}, {width} px)", not k, k[:4])
            b.close()


PARTS = {'android_input': (android_input, [(390, False), (360, True)]),
         'keyboard_caret': (keyboard_caret, [(390, False), (360, True)]),
         'desktop_input': (desktop_input, [(1366, False)]),
         'consistency': (consistency, [(1366, False), (1920, True), (390, False), (360, True)]),
         'bar_room': (bar_room, None),
         'motion': (motion, [(1366, False)]),
         'tooltips': (tooltips, [(1366, False)]),
         'phone_status': (phone_status, [(390, False), (360, True), (320, False), (414, True), (430, False)]),
         'target_gaps': (target_gaps, [(390, False), (360, True)]),
         'text_spacing': (text_spacing, [(1366, False), (900, True), (390, False)]),
         'keyboard_room': (keyboard_room, [(390, False), (360, True)]),
         'empty_panes': (empty_panes, [(1366, False), (1920, True)]),
         'menus': (menus, [(1366, False), (1920, True)]),
         'tap_alternatives': (tap_alternatives, [(1366, False), (1920, True)]),
         'focus_rules': (focus_rules, [(1366, False), (1920, True), (390, False)]),
         'contrast': (contrast, [(1366, False), (1366, True), (390, False), (390, True)]),
         'dialog_kinds': (dialog_kinds, [(1366, False), (1920, True), (390, False), (360, True)]),
         'verify_lows': (verify_lows, [(1366, False), (1920, True)]), 'widen': (widen, None),
         'place_kept': (place_kept, [(1366, False), (390, False)]),
         'place_relayout': (place_relayout, [(390, False), (360, True)]),
         'lows': (lows, [(390, False), (768, False), (1024, True)]),
         'pane_room': (pane_room, [(1024, False), (1920, True)]),
         'caret_back': (caret_back, [(1366, False), (1100, True)]),
         'help_pane': (help_pane, [(1366, False), (1920, True), (390, False)]),
         'mobile_view': (mobile_view, [(390, False), (360, True)]), 'wide_print': (wide_print, [(1366, False)]),
         'first_comment': (first_comment, [(1366, False), (390, True)]),
         'download_pdf': (download_pdf, [(1366, False)]),
         'pdf_bar': (pdf_bar, [(390, False), (360, True)]),
         'sample_spelling': (sample_spelling, [(1366, False), (390, True)]),
         'doc_name': (doc_name, [(390, False), (360, True), (700, False), (1366, True)]),
         'panes': (panes, [(1366, False), (1920, True), (390, False)]),
         'status_bar': (status_bar, None),
         'file_view': (file_view, [(1366, False), (1920, True), (390, False), (360, True)]),
         'first_visit': (first_visit, [(1366, False), (1920, True), (390, False), (360, True)]),
         'dialogs': (dialogs_give_the_caret_back, [(1400, False), (1400, True)]),
         'phone_dialogs': (phone_dialogs, [(390, False), (360, True)]),
         'sticky_hover': (sticky_hover, [(390, False), (360, True)]),
         'nav_drawer': (nav_drawer, [(390, False), (360, True), (1366, False)]),
         'bubble_touch': (bubble_touch, [(390, False), (360, True)]),
         'pinch_zoom': (pinch_zoom, [(390, False), (360, True)]),
         'tab_picker': (tab_picker, [(390, False), (360, True)]),
         'ios_autocorrect': (ios_autocorrect, [(390, False)]),
         'box_tab': (box_tab, [(1366, False)]),
         'math_selection': (math_selection, [(1366, False), (1920, True)]),
         'file_short': (file_short, None),
         'r6_save_words': (r6_save_words, [(1366, False)]),
         'ui_leftovers': (ui_leftovers, None)}


# the parts that meet a phone's own default, Mobile View (the others open in Print Layout, as the suites written for it do)
MOBILE = {'phone_status', 'android_input', 'keyboard_caret', 'mobile_view', 'first_visit', 'doc_name', 'sample_spelling', 'place_kept', 'pinch_zoom'}
# the parts on tablets: a touch screen at any width
TOUCH = {'lows'}


def run(which):
    with sync_playwright() as p:
        for name in which:
            fn, sizes = PARTS[name]
            if sizes is None:
                fn(p)
                continue
            for width, dark in sizes:
                touch = width < 700 or name in TOUCH
                browser, page, errors = open_page(p, width=width, height=820 if touch else 900, dark=dark, touch=touch, layout='mobile' if name in MOBILE else 'print')
                fn(page, '%d px%s' % (width, ', dark' if dark else ''))
                check(f'no console errors ({name}, {width} px)', not errors, errors[:4])
                browser.close()
    bad = [r for r in results if not r[1]]
    # (the failures again at the end, where a runner's log keeps a long suite's last lines)
    for r in bad:
        print('FAILED ' + r[0] + '  :: ' + str(r[2])[:300])
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(run(sys.argv[1:] or list(PARTS)))
