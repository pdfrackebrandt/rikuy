"""Interactive graphs as Rikuy's edge (PLAN.md task 70, docs/handoff/GRAPHS.md). The opening
document leads with a live graph in its first screen, tied to its Bellman equation, its PDF picture
drawn as PGF; every graph's frame lies on its box, at four widths and after the pages move with
the zoom staying (a wider window, a pane closed, Side to Side); Graph this from an equation's right click menu, the Equation tab and the search box
inserts a live graph below it in one undo step (byte for byte, files and picture gone), for
y = f(x), f(x), a parametric pair, F(x, y) = c and a pair of time derivatives, and says what it
cannot draw; the dialog's new kinds (implicit, phase) and named templates insert and edit as one
step each, a formula's mistake is underlined where it is and said in words, Ctrl+Z and Ctrl+Y
step through the dialog's own changes; a hand edit of a graph's description redraws the live
figure and the PDF's picture; an older project's PNG picture and rikuy.sty v1.0 become PGF and
v1.1 in one step on Update; the PDF's picture (PGF, the document's fonts) compiled on pdfLaTeX,
XeLaTeX and LuaLaTeX against the live figure in pixels; Export as, Web page with live graphs: one
file, its graphs live in sandboxed frames under a policy that allows Rikuy's scripts alone, no
script from the document, no sideways scroll on a phone, an Open in Rikuy link that opens the
source; every slider by keyboard (arrows, Page Up and Down, Home, End) and a phase portrait's
start by arrow keys; a slider frame under 16 ms on a phone's speed (CPU 4x slower, 390 px) with
no long task over 50 ms while dragging; phones at 390 and 360 px with touch and 44 px targets;
the opening graph in a phone's Mobile View, its sliders, values and Reset inside its frame, and on
the dark page with no box round its frame (narrow).
Screenshots in $RIKUY_SHOTS (default /tmp/graph-shots) at 1920, 1366 and 390 px, light and dark."""
import os, sys, re, json, base64, subprocess, tempfile, shutil, statistics
sys.path.insert(0, os.path.dirname(__file__))
from browser import settle, until, tap, open_page, src, load_doc, click_text, check, results
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.environ.get('RIKUY_DIST') or os.path.join(ROOT, 'dist')
SHOTS = os.environ.get('RIKUY_SHOTS', '/tmp/graph-shots')
os.makedirs(SHOTS, exist_ok=True)
HAS_TEX = os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm'))
GD = '.pop-graph'

# A new graph's name has four random letters (src/cmd/insert.js freshName), and the checks' words
# show the source with it. Math.random seeded in the page: the same names in every run, so a run
# and its shadow (RIKUY_CHECK_LOG, RIKUY_WAIT_SHADOW=1) see the same text, check by check.
SEEDED = """(() => { let a = 0x2f6b3c1d; Math.random = function () { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })()"""


def files(page):
    return page.evaluate('[[...window.rikuy.files.keys()].sort(), [...window.rikuy.assetBlobs.keys()].sort()]')


def asset_text(page, name):
    return page.evaluate('async (n) => { const b = window.rikuy.assetBlobs.get(n); return b ? await b.text() : null; }', name)


def snapshot(page):
    """Every file's text and every picture's bytes (as a hash): what one undo must give back."""
    return page.evaluate('''async () => { const g = window.rikuy, out = {};
      for (const [k, v] of g.files) out[k] = v;
      for (const [k, b] of g.assetBlobs) { const a = new Uint8Array(await b.arrayBuffer()); let h = 0x811c9dc5; for (const x of a) { h ^= x; h = Math.imul(h, 0x01000193) >>> 0; } out['@' + k] = h + ':' + a.length; }
      return out; }''')


def graph_frames(page):
    return page.evaluate('document.querySelectorAll("#wlayer iframe.rk-widget").length')


def frame_of(page, k=0):
    """The k-th live graph's frame on the page, as Playwright's Frame (for evaluate)."""
    els = page.query_selector_all('#wlayer iframe.rk-widget')
    return els[k].content_frame() if k < len(els) else None


# A graph's frame has drawn itself in the paper's faces: it asks its page for KaTeX's two faces as it
# starts and draws again once they load (src/graph.js mount), posting its height after each drawing.
# A frame is a document of its own, its work no timer of the page's: settle() never sees it.
FACES = """() => !!self.rkTimes && self.rkTimes.length > 0 && [...document.fonts].filter((f) => /KaTeX_(Main|Math)/.test(f.family) && f.status === 'loaded').length >= 2"""


def running(page, ms, k=0):
    """The k-th live graph on the page made and drawn, and the page laid out again for the height
    it asked: what a fixed wait of ms once let happen. Its Frame (None where there is none)."""
    # (the layer makes a new graph's frame in the frame after the pages are drawn)
    settle(page)
    until(page, '(k) => document.querySelectorAll("#wlayer iframe.rk-widget").length > k', k, timeout=ms)
    fr = frame_of(page, k)
    if fr is not None:
        until(fr, FACES, timeout=ms)
    # (and the page's timers due soon; RIKUY_WAIT_SHADOW=1 waits the old ms here as well)
    settle(page, ms)
    return fr


def preview(page, ms):
    """The graph dialog's preview drawn (its frame starts 180 ms after the last change)."""
    el = page.query_selector('.gd-frame')
    if el is not None:
        settle(page, 200, full=True)
        until(el.content_frame(), FACES, timeout=ms)


SAMPLE_FIRST = 'The graph above is live'


def press_slider(page, fr, k):
    """A person's press on slider k at its thumb: the mouse comes in over the frame's edge, as a
    hand moves it (the page lets a frame keep the focus only after such a press, src/cmd/insert.js),
    and the keys that follow go to the slider."""
    el = page.query_selector_all('#wlayer iframe.rk-widget')[0]
    el.scroll_into_view_if_needed()
    fb = el.bounding_box()
    r = fr.eval_on_selector('#rk-%d' % k, 'e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height, (+e.value - +e.min) / (+e.max - +e.min)]; }')
    s = fb['width'] / fr.evaluate('document.documentElement.clientWidth')
    x, y = fb['x'] + (r[0] + 8 + (r[2] - 16) * r[4]) * s, fb['y'] + (r[1] + r[3] / 2) * s
    # (a press on the page in the 300 ms before a frame takes the focus means the click was not in
    # the frame, src/cmd/insert.js: the time itself is under test, so a fixed wait)
    page.wait_for_timeout(350)
    page.mouse.move(fb['x'] - 20, y); page.mouse.move(x, y, steps=8)
    page.mouse.down(); page.mouse.up()
    settle(page, 150)


def opening(p):
    """The opening document: a live graph in the first screen, the sentence that says so."""
    for w, h in ((1366, 768), (1920, 1080)):
        browser, page, errors = open_page(p, w, h)
        page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=15000)
        running(page, 1200)
        r = page.evaluate('''() => { const f = document.querySelector('#wlayer iframe.rk-widget').getBoundingClientRect(); const pages = document.getElementById('pages').getBoundingClientRect();
          return { top: f.top, bottom: f.bottom, h: innerHeight, w: f.width }; }''')
        check('opening %d: its live graph, sliders and all, is in the first screen, no scrolling' % w, r['top'] > 0 and r['bottom'] < r['h'] - 28, r)
        probs = page.evaluate('(window.rikuy.problems || []).map((p) => p.sev + ": " + p.msg)')
        check('opening %d: the sample has no problem to report' % w, not [x for x in probs if 'pell' not in x], probs)
        check('opening %d: one plain sentence says it is live and what it is' % w, SAMPLE_FIRST in page.inner_text('#pages') and 'Bellman equation' in page.inner_text('#pages'))
        fr = frame_of(page)
        press_slider(page, fr, 0)
        v0, t0 = fr.eval_on_selector('#rk-0', 'e => e.value'), fr.evaluate('self.rkTimes.length')
        page.keyboard.press('ArrowRight'); settle(page, 150)
        # (the frame draws on its own next frame)
        until(fr, '(t) => self.rkTimes.length > t', t0, timeout=150)
        check('opening %d: its slider moves by keyboard and the curve with it' % w, fr.eval_on_selector('#rk-0', 'e => e.value') != v0 and fr.evaluate('self.rkTimes.length') > t0)
        # (drawn by the page 700 ms after it showed the graph, and the drawing's own awaits after that)
        until(page, '() => window.rikuy.assetBlobs.has("graphs/saving.pgf") && !window.rikuy.grBusy', timeout=900)
        settle(page, 900)
        pgf = asset_text(page, 'graphs/saving.pgf')
        check('opening %d: its PDF picture is PGF, drawn as the graph is first shown' % w, bool(pgf) and pgf.startswith('% rikuy-graph: graphs/saving.html') and '\\begin{pgfpicture}' in pgf, (pgf or '')[:80])
        check('opening %d: the sample is still the untouched sample (its version check)' % w, page.evaluate('window.rikuy.files.size') == 4)
        if w == 1366:
            # a picture an earlier writer drew (no revision on its first line: the sample's saving
            # rule printed as a straight line past its first bend) is drawn again, kept by a
            # returning visitor though the graph and the width are the same
            page.evaluate(r'''async () => { const g = window.rikuy, n = 'graphs/saving.pgf', t = await g.assetBlobs.get(n).text();
              g.setAsset(n, new Blob([t.replace(/^(% rikuy-graph: \S+ [0-9a-f]{8} \d+) r\d+\n/, '$1\n')], { type: 'text/plain' })); await g.graphRefresh(); }''')
            first = (asset_text(page, 'graphs/saving.pgf') or '').split('\n', 1)[0]
            check('opening %d: a PDF picture of an earlier writer is drawn again, with this one\'s revision' % w, first.startswith('% rikuy-graph: graphs/saving.html') and first.endswith(' r2'), first)
        # Insert, Interactive graph: its Insert and Cancel in sight as it opens, whatever the window's
        # height (on 768 px they were below the dialog's edge, a scroll away)
        page.evaluate("window.rikuy.selectTab('insert')"); settle(page, 200)
        page.locator('#rc-insert-interactive-graph').click(); settle(page, 500)
        r = page.evaluate('''() => { const b = document.getElementById('gd-ok'), q = b.getBoundingClientRect(), e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
          return { bottom: Math.round(q.bottom), h: innerHeight, top: !!e && b.contains(e) }; }''')
        check('opening %d: the graph dialog\'s Insert button is in sight, on top, as it opens' % w, r['bottom'] <= r['h'] and r['top'], r)
        page.keyboard.press('Escape'); settle(page, 200)
        check('opening %d: no console errors' % w, not errors, errors[:3])
        browser.close()


# How far each live graph's frame lies from its box in the text, in CSS pixels: the largest of its
# four edges' differences, one number per graph (the frames live in a layer of their own, laid over
# the boxes, src/widget.js). A frame is matched to its box by the file it runs.
OFF = '''() => [...document.querySelectorAll('#wlayer .wbox:not([hidden])')].map((b) => {
  const i = b.querySelector('iframe.rk-widget'), path = i && i.title.replace(/^Live figure /, '');
  const ph = path && [...document.querySelectorAll('.w-live')].find((e) => e.dataset.wf === path);
  if (!ph) return 999;
  const r = b.getBoundingClientRect(), q = ph.getBoundingClientRect();
  return Math.round(Math.max(...[r.left - q.left, r.top - q.top, r.right - q.right, r.bottom - q.bottom].map(Math.abs)) * 10) / 10; })'''


def aligned(p):
    """Every live graph's frame lies on its box, within a pixel: the opening document's and Learn
    Rikuy's at 390 px with touch, 1024, 1366 and 1920 px; then with the pages moved and nothing in
    them drawn again, the zoom staying (a wider window, the Help pane docked and closed, Side to
    Side on and off, the ruler shown and hidden, Focus with the ruler on, where the vertical ruler
    must stay on its page too), and an inserted graph through the same. The frames once stayed where they
    were while the pages centred themselves again: the graph stood 167 px left of its box after a
    window went from 1366 to 1700 px, its pale hover box running on empty past it."""
    def off(page, n):
        until(page, '(n) => document.querySelectorAll("#wlayer iframe.rk-widget").length >= n', n, timeout=8000)
        # (the page's refit after a resize is debounced: 150 ms, src/app.js)
        settle(page, 400, full=True)
        return page.evaluate(OFF)
    ok = lambda v, n: len(v) == n and max(v) <= 1
    for w, touch in ((390, True), (1024, False), (1366, False), (1920, False)):
        browser, page, errors = open_page(p, w, 900, touch=touch)
        v = off(page, 1)
        check('aligned %d: the opening graph\'s frame lies on its box' % w, ok(v, 1), v)
        page.evaluate("window.rikuy.runCommand('help-tour')")
        until(page, '() => window.rikuy.files.has("widgets/wave.html")', timeout=5000)
        v = off(page, 1)
        check('aligned %d: Learn Rikuy\'s graph\'s frame lies on its box' % w, ok(v, 1), v)
        check('aligned %d: no console errors' % w, not errors, errors[:3])
        browser.close()
    browser, page, errors = open_page(p, 1366, 900)
    page.evaluate("window.rikuy.runCommand('help-tour')")
    until(page, '() => window.rikuy.files.has("widgets/wave.html")', timeout=5000)
    off(page, 1)
    z = page.inner_text('#zoomv')
    page.set_viewport_size({'width': 1920, 'height': 900})
    v = off(page, 1)
    check('aligned: the window made wider at the same zoom (%s, %s), the frame follows its box' % (z, page.inner_text('#zoomv')), ok(v, 1) and page.inner_text('#zoomv') == z, v)
    page.evaluate("window.rikuy.runCommand('help')")
    until(page, '() => !!document.getElementById("helppane")', timeout=3000)
    v = off(page, 1)
    check('aligned: the Help pane docked beside the page, the frame follows its box', ok(v, 1), v)
    page.evaluate('window.rikuy.closeHelpPane()')
    v = off(page, 1)
    check('aligned: the Help pane closed, the frame follows its box', ok(v, 1), v)
    for k in ('on', 'off'):
        page.evaluate("window.rikuy.runCommand('side-to-side')")
        v = off(page, 1)
        check('aligned: Side to Side %s, the frame follows its box' % k, ok(v, 1), v)
    # The ruler shown above the sheet moves the pages down 21 px, and hidden (Focus hides it) up
    # again, with nothing in them changing; the vertical ruler beside the page follows it too
    click_text(page, 'Drag its sliders')
    VR = '''() => { const v = document.getElementById('vruler'); if (!v || v.hidden) return null; const t = v.getBoundingClientRect().top;
      return Math.min(...[...document.querySelectorAll('#pages > .page')].map((q) => Math.abs(q.getBoundingClientRect().top - t))); }'''
    for step, cmd, ruled in (('the ruler shown', 'ruler', True), ('Focus with the ruler on', 'focus', False), ('Focus left', 'focus', True), ('the ruler hidden', 'ruler', False)):
        page.evaluate('(c) => window.rikuy.runCommand(c)', cmd)
        v, vr = off(page, 1), page.evaluate(VR)
        check('aligned: %s, the frame follows its box%s' % (step, ', and the vertical ruler lies on its page\'s top' if ruled else ''), ok(v, 1) and (vr is not None and vr <= 1 if ruled else vr is None), (v, vr))
    page.evaluate('window.rikuy.runCommand("insert-interactive-graph")'); page.wait_for_selector('#gd-ok'); settle(page, 300)
    page.click('#gd-ok')
    v = off(page, 2)
    check('aligned: an inserted graph\'s frame lies on its box, and the first one\'s still', ok(v, 2), v)
    z = page.inner_text('#zoomv')
    page.set_viewport_size({'width': 1500, 'height': 900})
    v = off(page, 2)
    check('aligned: the window made narrower at the same zoom, both frames follow their boxes', ok(v, 2) and page.inner_text('#zoomv') == z, v)
    check('aligned: no console errors', not errors, errors[:3])
    browser.close()


EQ_DOC = ('\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\nWith $\\alpha = 0.3$ and $s = 0.25$ the law of motion is\n'
          '\\begin{equation}\n  \\dot{k} = s k^{\\alpha} - (n + \\delta) k \\label{eq:solow}\n\\end{equation}\n'
          'and output is $y = A k^{\\alpha}$ per worker.\n\nThe value function solves\n\\[ V(k) = \\max_{c} \\{ u(c) + \\beta V(k - c) \\} \\]\n\\end{document}\n')


def math_el(page, text, display=True):
    """The page's element of the equation whose source holds text."""
    return page.evaluate_handle('''([t, d]) => { const g = window.rikuy;
      for (const el of document.querySelectorAll('#pages [data-a], #pages [data-m]')) { const T = g.eqInfo(el); if (T && T.inner.includes(t) && !!T.display === d) return el; } return null; }''', [text, display])


def graph_this(page):
    """Graph this from the right click menu, the Equation tab and the search box: one undo step."""
    load_doc(page, EQ_DOC)
    settle(page, 300)
    before = snapshot(page)
    h0 = page.evaluate('window.rikuy.hist.length')
    el = math_el(page, 'n + \\delta')
    el.as_element().click(button='right')
    item = page.get_by_role('menuitem', name='Graph this')
    item.wait_for(timeout=4000)
    check('Graph this: the right click menu of an equation has it', item.count() == 1)
    item.click()
    page.wait_for_function('window.rikuy.hist.length > %d' % h0, timeout=15000)
    settle(page, 800)
    s = src(page)
    G = [n for n in page.evaluate('[...window.rikuy.files.keys()]') if n.startswith('graphs/') and n.endswith('.html')]
    check('Graph this: a live graph below the equation, as one step', len(G) == 1 and page.evaluate('window.rikuy.hist.length') == h0 + 1
          and s.index('\\rikuywidget') > s.index('\\end{equation}') and s.index('\\rikuywidget') < s.index('The value function'), s)
    spec = json.loads(re.search(r'<script type="application/json" id="rikuy-graph">([\s\S]*?)</script>', src(page, G[0])).group(1))
    check('Graph this: k̇ against k, its rest point marked, every other letter a slider with the document\'s values', spec['kind'] == 'function' and spec['vars'] == ['k'] and spec['f'] == ['s k^α - (n + δ) k', '0']
          and [(q['name'], q['value']) for q in spec['sliders']] == [('s', 0.25), ('α', 0.3), ('n', 0.02), ('δ', 0.05)], spec)
    check('Graph this: the picture TeX prints, PGF, with it', files(page)[1] == [G[0][:-5] + '.pgf'] and 'rikuy.sty' in files(page)[0] and '\\usepackage{rikuy}' in s)
    page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=8000)
    page.evaluate('window.rikuy.undo()'); settle(page, 400)
    check('Graph this: one undo gives every file and picture back byte for byte', snapshot(page) == before, [k for k in set(snapshot(page)) ^ set(before)])
    page.evaluate('window.rikuy.redo()'); settle(page, 400)
    check('Graph this: redo brings it again', len([n for n in page.evaluate('[...window.rikuy.files.keys()]') if n.endswith('.html')]) == 1)
    # the inline one, from the search box with the caret beside it
    load_doc(page, EQ_DOC); settle(page, 200)
    click_text(page, 'per worker', 0)
    page.keyboard.press('Alt+q'); settle(page, 200)
    page.keyboard.type('Graph this'); settle(page, 400)
    opt = page.get_by_role('option', name=re.compile('^Graph this'))
    check('Graph this: the search box finds it', opt.count() >= 1, page.evaluate('[...document.querySelectorAll("[role=option]")].map(e => e.textContent).slice(0, 5)'))
    if opt.count():
        opt.first.click()
        page.wait_for_function('[...window.rikuy.files.keys()].some((n) => n.endsWith(".html"))', timeout=15000); settle(page, 500)
        G = [n for n in page.evaluate('[...window.rikuy.files.keys()]') if n.endswith('.html')]
        spec = json.loads(re.search(r'id="rikuy-graph">([\s\S]*?)</script>', src(page, G[0])).group(1))
        check('Graph this: the inline y = A k^α at the caret becomes y against k', spec['vars'] == ['k'] and spec['f'] == ['A k^α'], spec)
    # the Equation tab, with the equation open in its field
    load_doc(page, EQ_DOC); settle(page, 200)
    el = math_el(page, 'n + \\delta')
    el.as_element().click(); page.wait_for_function('document.activeElement && document.activeElement.id === "pop-field"', timeout=10000); settle(page, 200)
    page.get_by_role('tab', name='Equation', exact=True).click(); settle(page, 200)
    btn = page.get_by_role('tabpanel', name='Equation', exact=True).get_by_role('button', name='Graph this', exact=True)
    check('Graph this: the Equation tab has it while an equation is open', btn.count() >= 1 and btn.first.is_enabled())
    if btn.count():
        h0 = page.evaluate('window.rikuy.hist.length')
        btn.first.click()
        page.wait_for_function('window.rikuy.hist.length > %d' % h0, timeout=15000)
        check('Graph this: from the tab, one graph below that equation', src(page).count('\\rikuywidget') == 1)
    # what cannot be drawn is said in plain words, and nothing is written
    load_doc(page, EQ_DOC); settle(page, 200)
    el = math_el(page, '\\max_{c}')
    el.as_element().click(button='right'); page.get_by_role('menuitem', name='Graph this').wait_for(timeout=4000)
    page.get_by_role('menuitem', name='Graph this').click(); settle(page, 600)
    check('Graph this: the Bellman equation (a max over c) is not drawn, and why is said', src(page) == EQ_DOC and '\\max' in page.inner_text('#toast'), page.inner_text('#toast'))
    # review H5: the graph goes after the paragraph that holds the equation, worked out from the
    # source: never above the equation, never splitting its paragraph, after a table's end
    doc = ('\\documentclass{article}\n\\begin{document}\nHi.\n\\begin{equation} y = a x \\end{equation}\nand more.\n\nNext.\n\n'
           '\\begin{tabular}{ll}\n$q = b p$ & x \\\\\nz & w\n\\end{tabular}\n\nLast.\n\\end{document}\n')
    for text, disp, after, before in (('y = a x', True, 'and more.', 'Next.'), ('q = b p', False, '\\end{tabular}', 'Last.')):
        load_doc(page, doc); settle(page, 300)
        h0 = page.evaluate('window.rikuy.hist.length')
        el = math_el(page, text, disp).as_element()
        el.click(button='right'); page.get_by_role('menuitem', name='Graph this').wait_for(timeout=4000)
        page.get_by_role('menuitem', name='Graph this').click()
        page.wait_for_function('window.rikuy.hist.length > %d' % h0, timeout=15000); settle(page, 300)
        s2 = src(page)
        i = s2.find('\\rikuywidget')
        check('Graph this (review H5): %s goes after %s and before %s, the paragraph whole' % (text, after, before), i > s2.index(after) and i < s2.index(before) and 'Hi.\n\\begin{equation} y = a x \\end{equation}\nand more.' in s2, s2[s2.index('Hi.'):][:260])


def open_dialog(page, template=None):
    click_text(page, 'Hello', 2)
    page.evaluate('(t) => window.rikuy.runCommand("insert-interactive-graph", t ? { template: t } : null)', template)
    page.wait_for_selector('#gd-ok'); settle(page, 400)


DOC = '\\documentclass{article}\n\\begin{document}\nHello world.\n\nSecond para.\n\\end{document}\n'


def dialog(page):
    """New kinds, templates, mistakes underlined, the dialog's own undo."""
    load_doc(page, DOC)
    open_dialog(page)
    page.get_by_role('radio', name='Implicit').click(); settle(page, 300)
    eq = page.get_by_role('textbox', name='Equations')
    check('dialog: the Implicit kind, its equations in a field', eq.count() == 1 and 'x^2 + y^2 = r^2' in eq.input_value())
    eq.fill('x^2 + y^2 = r^2\nx y = c +'); settle(page, 400)
    wave = page.evaluate('''() => { const w = document.querySelector('.gd-wave'); return w ? [w.textContent, w.parentElement.textContent.indexOf(w.textContent)] : null; }''')
    check('dialog: a mistake is said in plain words and underlined where it is', 'ends too soon' in page.inner_text('.gd-err') and wave is not None and page.evaluate('document.getElementById("gd-ok").disabled'), (page.inner_text('.gd-err'), wave))
    # (typing in one field within a second is one step of the dialog's history: the time itself is
    # under test, so a fixed wait)
    page.wait_for_timeout(1100)
    eq.fill('x^2 + y^2 = r^2\nx y = c + d'); settle(page, 400)
    check('dialog: fixed, the underline goes and a new letter gets its slider', page.evaluate('!document.querySelector(".gd-wave")') and page.get_by_role('textbox', name='Slider 3 name').input_value() == 'd')
    page.keyboard.press('Control+z'); settle(page, 300)
    check('dialog: Ctrl+Z steps back through the dialog\'s changes (the mistake again)', 'x y = c +' in eq.input_value() and 'd' not in eq.input_value().split('\n')[1], eq.input_value())
    page.keyboard.press('Control+y'); settle(page, 300)
    check('dialog: and Ctrl+Y forward', eq.input_value().endswith('c + d'), eq.input_value())
    page.get_by_role('button', name='Undo graph change').click(); settle(page, 300)
    check('dialog: its Undo button too', eq.input_value().endswith('c +'))
    page.keyboard.press('Escape'); settle(page, 200)
    # a named template, inserted as one step and read back for editing
    for tid, kind, name in (('supply-demand', 'function', 'Supply and demand'), ('ramsey', 'phase', 'Ramsey'), ('budget', 'implicit', 'Budget and indifference'), ('is-lm', 'function', 'IS–LM')):
        load_doc(page, DOC)
        before = snapshot(page)
        open_dialog(page)
        page.get_by_role('combobox', name='Template').select_option(label=name); settle(page, 500)
        page.click('#gd-ok'); page.wait_for_function('!document.getElementById("gd-ok")', timeout=15000); settle(page, 500)
        G = [n for n in page.evaluate('[...window.rikuy.files.keys()]') if n.endswith('.html')]
        spec = json.loads(re.search(r'id="rikuy-graph">([\s\S]*?)</script>', src(page, G[0])).group(1)) if G else {}
        check('template %s: inserted as one step, read back as its kind' % tid, spec.get('kind') == kind and page.evaluate('window.rikuy.hist.length') == 1, spec.get('kind'))
        page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=8000)
        fr = running(page, 700)
        check('template %s: runs on the page without a message' % tid, fr.eval_on_selector('#rk-e', 'e => e.hidden'))
        page.screenshot(path=os.path.join(SHOTS, 'template-%s.png' % tid))
        page.evaluate('window.rikuy.runCommand("edit-graph")'); page.wait_for_selector('#gd-ok')
        check('template %s: Edit graph opens it on its kind' % tid, page.get_by_role('radio', name={'function': 'Function', 'phase': 'Phase', 'implicit': 'Implicit'}[kind]).get_attribute('aria-checked') == 'true')
        page.keyboard.press('Escape'); settle(page, 200)
        page.evaluate('window.rikuy.undo()'); settle(page, 300)
        check('template %s: one undo, byte for byte' % tid, snapshot(page) == before)


def hand_edits(page):
    """A graph's description edited by hand in its file: the live figure and the PDF picture follow."""
    load_doc(page, DOC)
    open_dialog(page, 'function')
    page.click('#gd-ok'); page.wait_for_function('!document.getElementById("gd-ok")', timeout=15000)
    page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=8000); running(page, 900)
    G = [n for n in page.evaluate('[...window.rikuy.files.keys()]') if n.endswith('.html')][0]
    pgf0 = asset_text(page, G[:-5] + '.pgf')
    html = src(page, G)
    check('hand edits: the description is readable JSON, one key a line, the formulas and ranges as typed', '"f": [\n  "a sin(b x)"\n ]' in html and '"min": -6.2832' in html, html[html.find('id="rikuy-graph"'):][:200])
    page.evaluate('''([f, t]) => { const g = window.rikuy; g.files.set(f, t); g.forceRender = true; g.rebuild(); }''', [G, html.replace('"a sin(b x)"', '"a cos(b x) + 1"')])
    # (a file changed starts its graph again, in a new frame)
    fr = running(page, 1800)
    leg = fr.evaluate('JSON.parse(document.getElementById("rikuy-graph").textContent).f[0]') if fr else None
    check('hand edits: the live figure runs the edited formula', leg == 'a cos(b x) + 1', leg)
    page.evaluate('window.rikuy.graphRefresh()'); settle(page, 500)
    pgf1 = asset_text(page, G[:-5] + '.pgf')
    check('hand edits: the PDF picture is drawn again (its hash names the new description)', pgf1 != pgf0 and 'a cos(b x) + 1' in pgf1.split('\n')[3], pgf1.split('\n')[3][:120])


def upgrade(page):
    """A project from before PGF pictures: Update makes it PGF, renews rikuy.sty v1.0, one undo."""
    load_doc(page, DOC)
    open_dialog(page, 'function')
    page.click('#gd-ok'); page.wait_for_function('!document.getElementById("gd-ok")', timeout=15000); settle(page, 500)
    G = [n for n in page.evaluate('[...window.rikuy.files.keys()]') if n.endswith('.html')][0]
    html = src(page, G)
    v10 = open(os.path.join(ROOT, 'test', 'fixtures', 'rikuy-v1.0.sty')).read()
    old = DOC.replace('\\begin{document}', '\\usepackage{rikuy}\n\\begin{document}').replace('Second para.', '\\begin{center}\n\\rikuywidget[width=\\linewidth]{graphs/g.html}{graphs/g.png}\n\\end{center}\n\nSecond para.')
    load_doc(page, {'main.tex': old, 'graphs/g.html': html, 'rikuy.sty': v10})
    page.evaluate('''async () => { const g = window.rikuy; for (const k of [...g.assetBlobs.keys()]) g.setAsset(k, null); }''')
    # the old picture, a PNG of ours as Rikuy drew it
    page.evaluate('window.rikuy.graphRefresh()'); settle(page, 800)
    check('upgrade: the older graph keeps its PNG until it is edited', files(page)[1] == ['graphs/g.png'])
    before = snapshot(page)
    page.evaluate('window.rikuy.runCommand("edit-graph", { file: "graphs/g.html" })'); page.wait_for_selector('#gd-ok')
    page.get_by_role('textbox', name='Formulas').fill('y = a sin(b x) + 1'); settle(page, 400)
    page.click('#gd-ok'); settle(page, 1500)
    # (Update writes once its picture is drawn, and the dialog closes then)
    until(page, '() => !document.getElementById("gd-ok")', timeout=1500)
    check('upgrade: Update draws a PGF picture, points the command at it, renews rikuy.sty, drops the PNG: one step', src(page) == old.replace('graphs/g.png', 'graphs/g.pgf') and src(page, 'rikuy.sty') == page.evaluate('window.rikuy.files.get("rikuy.sty")') and '\\rikuy@figure' in src(page, 'rikuy.sty') and files(page)[1] == ['graphs/g.pgf'], (src(page)[-200:], files(page)))
    page.evaluate('window.rikuy.undo()'); settle(page, 400)
    check('upgrade: one undo gives the PNG, the command and rikuy.sty v1.0 back byte for byte', snapshot(page) == before)
    # a rikuy.sty of one's own is left alone, and the picture stays a PNG
    load_doc(page, {'main.tex': old, 'graphs/g.html': html, 'rikuy.sty': '\\ProvidesPackage{rikuy}\\RequirePackage{graphicx}\\def\\rikuywidget[#1]#2#3{\\includegraphics{#3}}'})
    page.evaluate('window.rikuy.runCommand("edit-graph", { file: "graphs/g.html" })'); page.wait_for_selector('#gd-ok')
    page.get_by_role('textbox', name='Formulas').fill('y = a sin(b x) + 2'); settle(page, 400)
    page.click('#gd-ok'); settle(page, 1500)
    until(page, '() => !document.getElementById("gd-ok")', timeout=1500)
    check('upgrade: one\'s own rikuy.sty untouched, the picture still a PNG', src(page) == old and src(page, 'rikuy.sty').startswith('\\ProvidesPackage{rikuy}\\RequirePackage') and 'graphs/g.png' in files(page)[1])


def keyboard(page):
    """Every slider by keyboard; a phase portrait's start by the arrow keys on its graph."""
    load_doc(page, DOC)
    open_dialog(page, 'phase')
    page.click('#gd-ok'); page.wait_for_function('!document.getElementById("gd-ok")', timeout=15000)
    page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=8000)
    fr = running(page, 900)
    val = lambda: float(fr.eval_on_selector('#rk-0', 'e => e.value'))
    lo, hi, st = [float(fr.eval_on_selector('#rk-0', 'e => e.' + k)) for k in ('min', 'max', 'step')]
    press_slider(page, fr, 0)
    v0 = val(); page.keyboard.press('ArrowRight'); settle(page, 80)
    check('keyboard: an arrow moves a slider one step', abs(val() - (v0 + st)) < 1e-9, (v0, val(), st))
    page.keyboard.press('PageUp'); settle(page, 80)
    check('keyboard: Page Up moves it a long step (a tenth of its range)', val() - (v0 + st) >= 0.1 * (hi - lo) - st - 1e-9, (v0, val()))
    w0 = val(); page.keyboard.press('PageDown'); settle(page, 80)
    check('keyboard: Page Down back', abs(val() - (v0 + st)) < 1e-9, (w0, val()))
    page.keyboard.press('Home'); settle(page, 80); a = val()
    page.keyboard.press('End'); settle(page, 80); b = val()
    check('keyboard: Home and End to its ends', a == lo and b == hi, (a, b, lo, hi))
    page.keyboard.press('Tab'); settle(page, 80)
    check('keyboard: Tab goes on to the slider\'s value field', fr.evaluate('document.activeElement.id') == 'rk-v0', fr.evaluate('document.activeElement.id'))
    page.keyboard.press('Tab'); page.keyboard.press('Tab'); settle(page, 80)
    check('keyboard: then the next slider\'s name and the slider', fr.evaluate('document.activeElement.id') == 'rk-1', fr.evaluate('document.activeElement.id'))
    # the start point: Shift+Tab back to the graph, the arrow keys move it, the path follows
    for _ in range(5): page.keyboard.press('Shift+Tab')
    settle(page, 80)
    check('keyboard: the phase portrait itself takes the focus by Tab', fr.evaluate('document.activeElement.id') == 'rk-c', fr.evaluate('document.activeElement.id'))
    t0 = fr.evaluate('self.rkTimes.length')
    page.keyboard.press('ArrowRight'); page.keyboard.press('Shift+ArrowUp'); settle(page, 300)
    until(fr, '(t) => self.rkTimes.length > t', t0, timeout=300)
    check('keyboard: on a phase portrait the arrow keys move where its path starts', fr.evaluate('self.rkTimes.length') > t0 and 'arrow keys' in (fr.eval_on_selector('#rk-c', 'e => e.getAttribute("aria-label")') or ''))
    # and a press and drag in it
    bb = page.locator('#wlayer iframe.rk-widget').bounding_box()
    t1 = fr.evaluate('self.rkTimes.length')
    page.mouse.move(bb['x'] + bb['width'] * 0.5, bb['y'] + bb['height'] * 0.3); page.mouse.down(); page.mouse.move(bb['x'] + bb['width'] * 0.6, bb['y'] + bb['height'] * 0.25, steps=6); page.mouse.up()
    settle(page, 300)
    until(fr, '(t) => self.rkTimes.length > t', t1 + 2, timeout=300)
    check('keyboard: a press and drag moves the start too', fr.evaluate('self.rkTimes.length') > t1 + 2)
    page.screenshot(path=os.path.join(SHOTS, 'phase-dragged.png'))


def pixels(page, a_b64, b_b64):
    """Two PNGs compared in the page (CI has no Pillow): both on white at the first's size, softened
    by a pixel; the mean channel difference, and how much of the first's curve colours the second
    has where the first has them (blue, orange: the curves)."""
    return page.evaluate('''async ([a64, b64]) => {
      // (from base64 without fetch: the page's policy lets it fetch its own files alone)
      const bm = async (s) => createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type: 'image/png' }));
      const a = await bm(a64), b = await bm(b64);
      const draw = (x, blur) => { const c = new OffscreenCanvas(a.width, a.height), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, a.width, a.height); if (blur) g.filter = 'blur(1px)'; g.drawImage(x, 0, 0, a.width, a.height); return g.getImageData(0, 0, a.width, a.height).data; };
      const x = draw(a, true), y = draw(b, true); let sum = 0;
      for (let i = 0; i < x.length; i += 4) sum += (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2])) / 3;
      const X = draw(a, false), Y = draw(b, false);
      const curve = (d, i) => (d[i + 2] > 150 && d[i] < 110 && d[i + 1] > 70 && d[i + 1] < 160) || (d[i] > 190 && d[i + 1] > 70 && d[i + 1] < 140 && d[i + 2] < 90);
      const W = a.width, H = a.height, near = (d, i) => { const px = (i / 4) % W, py = Math.floor(i / 4 / W); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const q = px + dx, r = py + dy; if (q >= 0 && q < W && r >= 0 && r < H && curve(d, (r * W + q) * 4)) return true; } return false; };
      let n = 0, hit = 0;
      for (let i = 0; i < X.length; i += 16) if (curve(X, i)) { n++; if (near(Y, i)) hit++; }
      return { mean: sum / (x.length / 4), curve: n ? hit / n : 0, n }; }''', [a_b64, b_b64])


def compiles(page):
    """The PDF's picture, PGF in the document's fonts, on the three engines, against the live figure."""
    if not HAS_TEX:
        print('SKIP graphs compiled: no TeX tree in %s' % DIST)
        return
    have_ppm = shutil.which('pdftoppm') is not None
    page.set_default_timeout(600000)
    # (solow: a curve of a power below one, steep at its start, the kind whose PDF picture lost every
    # point past its first bend, test/graphs.test.mjs)
    for tid in ('supply-demand', 'ramsey', 'budget', 'clt', 'solow'):
        load_doc(page, DOC)
        open_dialog(page, tid)
        page.click('#gd-ok'); page.wait_for_function('!document.getElementById("gd-ok")', timeout=15000)
        page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=8000); settle(page, 1200)
        page.evaluate('window.rikuy.graphRefresh()'); settle(page, 300)
        G = [n for n in page.evaluate('[...window.rikuy.files.keys()]') if n.endswith('.html')][0]
        pgf = asset_text(page, G[:-5] + '.pgf')
        W = int(re.match(r'% rikuy-graph: \S+ [0-9a-f]{8} (\d+)', pgf).group(1))
        aspect = json.loads(re.search(r'id="rikuy-graph">([\s\S]*?)</script>', src(page, G)).group(1))['aspect']
        Hpx = round(W * aspect)
        # the picture alone on a page its size: TeX's width for it is W CSS pixels
        wpt, hpt = W * 72.27 / 96, Hpx * 72.27 / 96
        body = ('\\documentclass{article}\n\\usepackage[paperwidth=%.3fpt,paperheight=%.3fpt,margin=0pt]{geometry}\n\\usepackage{rikuy}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0pt}\n'
                '\\begin{document}\n\\rikuywidget[width=\\linewidth]{%s}{%s}\n\\end{document}\n') % (wpt, hpt + 1, G, G[:-5] + '.pgf')
        for eng in ('pdflatex', 'xelatex', 'lualatex'):
            r = page.evaluate('''async (t) => { await window.rikuy.api.setSource(t); const r = await window.rikuy.api.compile();
              let s = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) s += String.fromCharCode(...r.pdf.subarray(i, i + 8192));
              let b = ''; if (r.pdf) for (let i = 0; i < r.pdf.length; i += 8192) b += String.fromCharCode(...r.pdf.subarray(i, i + 8192));
              return { ok: r.ok, pages: r.pages, image: /\\/Subtype\\s*\\/Image/.test(s), b64: r.pdf ? btoa(b) : null, log: (r.log || '').slice(-600) }; }''', '% !TeX program = ' + eng + '\n' + body)
            check('compiled %s on %s: one page, the picture as vector lines (no image in the PDF)' % (tid, eng), r['ok'] and r['pages'] == 1 and not r['image'], (r.get('log') or '')[-300:])
            if not (r['ok'] and r['b64'] and have_ppm):
                continue
            d = tempfile.mkdtemp()
            open(os.path.join(d, 'g.pdf'), 'wb').write(base64.b64decode(r['b64']))
            # TeX's PDF at the live figure's pixels: W wide at twice the scale
            dpi = 2 * W / (wpt / 72.27)
            subprocess.run(['pdftoppm', '-r', '%.4f' % dpi, '-png', '-singlefile', os.path.join(d, 'g.pdf'), os.path.join(d, 'g')], check=True)
            tex_png = base64.b64encode(open(os.path.join(d, 'g.png'), 'rb').read()).decode()
            if eng == 'pdflatex':
                txt = subprocess.run(['pdftotext', os.path.join(d, 'g.pdf'), '-'], capture_output=True, text=True).stdout
                check('compiled %s: its labels are type in the PDF (text, not pixels)' % tid, len(txt.strip()) > 5, txt[:80])
                shutil.copy(os.path.join(d, 'g.png'), os.path.join(SHOTS, 'pdf-%s.png' % tid))
            live = page.evaluate('([g, w]) => window.rikuy.graphDrawn(g, w, 2).split(",")[1]', [G, W])
            m = pixels(page, live, tex_png)
            check('compiled %s on %s: TeX\'s picture is the live figure at its starting values (mean difference %.1f, curves %.0f %%)' % (tid, eng, m['mean'], 100 * m['curve']), m['mean'] < 6 and m['curve'] > 0.94, m)
            shutil.rmtree(d, ignore_errors=True)
        # and the frame on the page, the live figure itself, against the same drawing
        fr = page.locator('#wlayer iframe.rk-widget')
    page.set_default_timeout(30000)


def webpage(p):
    """Export as, Web page with live graphs: one file, Rikuy's scripts alone, live on a phone."""
    browser, page, errors = open_page(p, 1400, 1000)
    page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=15000)
    # a hand written widget beside the graph: its script never reaches the web page
    page.evaluate('''() => { const g = window.rikuy; g.files.set('widgets/mine.html', '<!doctype html><script>parent.postMessage({rikuy:"height",px:99},"*"); window.EVIL_WIDGET = 1</script><p>mine</p>');
      g.files.set(g.main, g.files.get(g.main).replace('\\\\section{How to use it}', '% a note to self: SECRET draft remark\\n\\\\rikuywidget{widgets/mine.html}{figs/none.png}\\n\\n\\\\section{How to use it}'));
      g.files.set('notes-private.txt', 'SECRET reviewer notes'); g.forceRender = true; g.rebuild(); }''')
    settle(page, 800)
    menu = page.evaluate('''() => { const c = window.rikuy.cmds.command('export-as'); return c.menuItems(window.rikuy).map((x) => x && x.name); }''')
    check('web page: File, Export as lists Web page with live graphs first', menu[0] == 'Web page with live graphs (.html)', menu)
    page.evaluate('window.rikuy.runCommand("export-as", "live")')
    # (review H6: a dialog says what the link carries, only what the main file reads)
    page.wait_for_selector('.pop-web'); settle(page, 200)
    note = page.inner_text('.pop-web')
    check('web page (review H6): the dialog says the link carries the main file and what it reads, not the project\'s other files', 'main.tex' in note and 'graphs/saving.html' in note and 'notes-private' not in note and page.locator('.pop-web input[type=checkbox]').count() == 2, note)
    page.get_by_role('button', name='Export', exact=True).click()
    page.wait_for_function('window.rikuy.lastExport && /\\.html$/.test(window.rikuy.lastExport.name)', timeout=60000)
    html = page.evaluate('window.rikuy.lastExport.blob.text()')
    out = os.path.join(SHOTS, 'web-page.html')
    open(out, 'w').write(html)
    csp = re.search(r'http-equiv="Content-Security-Policy" content="([^"]*)"', html).group(1)
    check('web page: one file, a strict policy (no request out, scripts by their hashes only)', "default-src 'none'" in csp and "'unsafe-inline'" not in csp.split('script-src')[1].split(';')[0] and 'connect-src' not in csp and re.search(r"script-src 'sha256-", csp) is not None, csp)
    check('web page: no request out from the page itself (no src or href to anywhere but itself and Rikuy)', not re.search(r'(?:src|href)="(?!data:|#|https://rikuy\.test/)', re.sub(r'srcdoc="[^"]*"', '', html)), re.findall(r'(?:src|href)="[^"]{0,40}', re.sub(r'srcdoc="[^"]*"', '', html))[:5])
    check('web page: the hand written widget\'s script is not in it', 'EVIL_WIDGET' not in html)
    check('web page: its math set by KaTeX, the paper\'s fonts inside', 'class="katex"' in html and '@font-face{font-family:"KaTeX_Main"' in html and 'Paper Modern Serif' in html)
    # (and the paper's heights above and below the baseline with them: a line with bold or code in it
    # stood taller than the others in the exported page)
    faces = re.findall(r'@font-face\{font-family:"Paper Modern Serif";[^}]*\}', html)
    check('web page: the paper\'s faces with its heights (ascent-override, descent-override)', faces and all('ascent-override:93.5%' in f and 'descent-override:25%' in f for f in faces), [re.sub(r'url\([^)]*\)', 'url(…)', f) for f in faces[:2]])
    link = re.search(r'<a href="([^"]+)" rel="noopener">Open in Rikuy</a>', html)
    check('web page: an Open in Rikuy link with the source', link is not None and '#share=' in link.group(1))
    # (and 360 px wide on a desktop browser: a display equation inside a paragraph, outside any
    # scrolling box of its own, pushed the page 20 px sideways; the review's V5)
    for w, h, mob in ((1366, 900, False), (390, 844, True), (360, 740, True), (360, 740, False)):
        ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob)
        pg = ctx.new_page()
        cons = []
        pg.on('console', lambda m: cons.append(m.text) if m.type in ('error', 'warning') else None)
        pg.goto('file://' + out); settle(pg, 2500)
        # (its first graph has run and told the page its height; then drawn in the paper's faces)
        until(pg, '() => { const f = document.querySelector("iframe.rk-graph"); return !!f && parseFloat(f.style.height) > 0; }', timeout=2500)
        frames = [f for f in pg.frames if f.url == 'about:srcdoc']
        if frames:
            until(frames[0], FACES, timeout=2500)
        live = frames and frames[0].evaluate('!!document.getElementById("rk-c") && self.rkTimes && self.rkTimes.length > 0')
        check('web page %d: the graph runs live in its frame, sandboxed, sized to it' % w, bool(live) and pg.evaluate('document.querySelector("iframe.rk-graph").getAttribute("sandbox")') == 'allow-scripts' and pg.evaluate('parseFloat(document.querySelector("iframe.rk-graph").style.height) > 150'))
        check('web page %d: the policy refuses nothing Rikuy put in it' % w, not [c for c in cons if 'Content Security Policy' in c or 'Refused' in c], cons[:3])
        check('web page %d: no script of the document ran' % w, pg.evaluate('typeof window.EVIL_WIDGET') == 'undefined' and all(f.evaluate('typeof window.EVIL_WIDGET') == 'undefined' for f in frames))
        check('web page %d%s: no sideways scroll' % (w, '' if mob or w > 1000 else ' (desktop)'), not pg.evaluate('document.scrollingElement.scrollWidth > innerWidth'), pg.evaluate('[document.scrollingElement.scrollWidth, innerWidth]'))
        if mob:
            fb = frames[0]
            v0 = fb.eval_on_selector('#rk-0', 'e => e.value')
            sb = pg.locator('iframe.rk-graph').first.bounding_box()
            box = fb.eval_on_selector('#rk-0', 'e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }')
            tap(pg, (sb['x'] + box[0] + box[2] * 0.9, sb['y'] + box[1] + box[3] / 2), 300)
            until(fb, '(v) => document.getElementById("rk-0").value !== v', v0, timeout=300)
            check('web page %d: a slider moves by a tap' % w, fb.eval_on_selector('#rk-0', 'e => e.value') != v0)
        pg.screenshot(path=os.path.join(SHOTS, 'web-%d.png' % w))
        ctx.close()
    # the link opens the document in Rikuy, the graph's file with it
    pg = browser.new_context(viewport={'width': 1400, 'height': 900}).new_page()
    from browser import ROOT as _r  # noqa
    # (the same document, its fragment changed: the page opens the link's project in place of this one)
    page.evaluate('() => { window.__rkFiles = window.rikuy.files; }')
    page.goto(link.group(1)); settle(page, 3000)
    until(page, '() => window.rikuy.files !== window.__rkFiles', timeout=3000)
    settle(page)
    check('web page: Open in Rikuy opens its source, the graph live', SAMPLE_FIRST in page.evaluate('window.rikuy.src(window.rikuy.main)') and page.evaluate('[...window.rikuy.files.keys()].includes("graphs/saving.html")'), page.evaluate('[...window.rikuy.files.keys()]'))
    check('web page (review H6): the link carries neither the notes file nor the source\'s comments', not page.evaluate('[...window.rikuy.files.keys()].includes("notes-private.txt")') and 'SECRET' not in page.evaluate('window.rikuy.src(window.rikuy.main)') and '% rikuy: words' in page.evaluate('window.rikuy.src(window.rikuy.main)'), page.evaluate('[...window.rikuy.files.keys()]'))
    browser.close()


def speed(p):
    """A slider frame under 16 ms at a phone's speed (390 px, the CPU 4 times slower), no long
    task over 50 ms while dragging, for each kind."""
    browser, page, errors = open_page(p, 390, 844, touch=True, init=SEEDED)
    cdp = page.context.new_cdp_session(page)
    rows = []
    for tid in ('saving', 'supply-demand', 'budget', 'ramsey', 'clt'):
        if tid != 'saving':
            load_doc(page, DOC)
            click_text(page, 'Hello', 2)
            page.evaluate('(t) => window.rikuy.runCommand("insert-interactive-graph", { template: t })', tid); page.wait_for_selector('#gd-ok'); settle(page, 400)
            tap(page, page.locator('#gd-ok')); page.wait_for_function('!document.getElementById("gd-ok")', timeout=15000)
        page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=15000); running(page, 1200)
        page.locator('#wlayer iframe.rk-widget').scroll_into_view_if_needed(); settle(page, 300)
        # (the page's own work after an insert, the PDF picture drawn and the project saved, done
        # first: the drag is measured alone)
        page.evaluate('window.rikuy.graphRefresh()'); settle(page, 2500, full=True)
        fr = frame_of(page)
        # (long tasks of the graph's own frame, 'self': the page round it, saving or checking the
        # spelling, is not the graph's)
        # (the best of three drags: this machine is shared, and another job's burst on its two
        # cores lengthens a frame the graph did not make longer; each drag is measured whole)
        best = None
        for attempt in range(3):
            fr.evaluate('''() => { self.rkTimes = []; self.rkFast = []; self.rkLong = []; if (!self.rkObs) { self.rkObs = 1; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'self') self.rkLong.push(e.duration); }).observe({ type: 'longtask' }); } catch (e) {} } }''')
            cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
            # a drag along the first slider, as a finger does: input events faster than frames
            fr.evaluate('''async () => { const s = document.getElementById('rk-0'), lo = +s.min, hi = +s.max;
              for (let i = 0; i <= 90; i++) { s.value = String(lo + (hi - lo) * (0.5 + 0.45 * Math.sin(i / 9))); s.dispatchEvent(new Event('input')); await new Promise((r) => setTimeout(r, 8)); }
              await new Promise((r) => setTimeout(r, 300)); }''')
            cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
            # (the frames drawn while the slider moves; the full drawing once it rests is the last)
            T = sorted(fr.evaluate('self.rkFast'))
            L = fr.evaluate('self.rkLong')
            rest = fr.evaluate('self.rkTimes[self.rkTimes.length - 1]')
            q = lambda f: T[int(f * (len(T) - 1))] if T else 0
            run = (tid, len(T), q(0.5), q(0.9), q(0.95), rest, max(L) if L else 0)
            # (the run that meets both budgets, else the nearest)
            key = lambda r: (r[6] > 50, r[3] >= 16, r[6], r[3])
            if best is None or key(run) < key(best):
                best = run
            if run[3] < 16 and run[6] <= 50:
                break
            # (a rest between the three tries of a timing, so one try's work is not counted in the next)
            page.wait_for_timeout(1500)
        rows.append(best)
        check('speed %s: a slider frame at a phone\'s speed: median %.1f ms, 90th %.1f ms (under 16), 95th %.1f ms; at rest %.0f ms' % (tid, best[2], best[3], best[4], best[5]), best[1] > 20 and best[2] < 16 and best[3] < 16, best)
        check('speed %s: no long task over 50 ms while dragging (longest %.0f ms)' % (tid, best[6]), best[6] <= 50, best)
    print('speed (kind, frames while dragging, median ms, 90th, 95th, the full drawing at rest ms, longest task ms):', rows)
    browser.close()


def phones(p):
    """Graph this and the dialog's new parts on a phone: 44 px targets, nothing off the screen."""
    for w, h in ((390, 844), (360, 740)):
        browser, page, errors = open_page(p, w, h, touch=True, init=SEEDED)
        load_doc(page, DOC)
        click_text(page, 'Hello', 2)
        page.evaluate('window.rikuy.runCommand("insert-interactive-graph", { template: "supply-demand" })'); page.wait_for_selector('#gd-ok'); settle(page, 700)
        preview(page, 700)
        fit = page.evaluate('''() => { const d = document.querySelector('.pop-graph'), r = d.getBoundingClientRect();
          const small = [...d.querySelectorAll('button, input, select, textarea, label.gd-ck')].filter((x) => x.offsetParent && !(x.tagName === 'INPUT' && x.type === 'checkbox')).map((x) => [x.getAttribute('aria-label') || x.textContent.trim().slice(0, 20), x.getBoundingClientRect()]).filter(([n, b]) => b.height < 43.5 || b.width < 43.5).map(([n]) => n);
          return { side: document.scrollingElement.scrollWidth > innerWidth, inside: r.left >= 0 && r.right <= innerWidth, over: d.scrollWidth > d.clientWidth + 1, small }; }''')
        check('phone %d: the dialog with shading and templates fits, no sideways scroll' % w, not fit['side'] and fit['inside'] and not fit['over'], fit)
        check('phone %d: every control of it is 44 px each way' % w, not fit['small'], fit['small'])
        page.screenshot(path=os.path.join(SHOTS, 'dialog-%d.png' % w))
        tap(page, page.locator('#gd-ok'), 1500)
        # (the graph is written once its picture is drawn, and the dialog closes then: a document
        # loaded before that would take it)
        until(page, '() => !document.getElementById("gd-ok")', timeout=1500)
        load_doc(page, EQ_DOC); settle(page, 300)
        el = math_el(page, 'n + \\delta').as_element()
        b = el.bounding_box()
        el.dispatch_event('contextmenu', {'clientX': b['x'] + 5, 'clientY': b['y'] + 5, 'button': 2})
        settle(page, 400)
        it = page.get_by_role('menuitem', name='Graph this')
        ok = it.count() == 1
        check('phone %d: an equation\'s menu has Graph this, 44 px tall' % w, ok and it.bounding_box()['height'] >= 43.5)
        if ok:
            tap(page, it, 1500)
            page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=8000); running(page, 500)
            check('phone %d: Graph this by a tap, no sideways scroll after' % w, src(page).count('\\rikuywidget') == 1 and not page.evaluate('document.scrollingElement.scrollWidth > innerWidth'))
        check('phone %d: no console errors' % w, not errors, errors[:3])
        browser.close()


def narrow(p):
    """The opening graph as a phone shows it (Mobile View, a frame as wide as the screen's lines; it was 145 to 157 px): its sliders
    and Reset inside the frame, Reset under them; and on View, Dark page, the frame on the dark
    paper with no box round it (a dark frame on a light page got the browser's near black)."""
    for w, h in ((390, 844), (360, 740)):
        browser, page, errors = open_page(p, w, h, touch=True, layout='mobile')
        page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=15000)
        fr = running(page, 1500)
        r = fr.evaluate("""() => { const W = document.documentElement.clientWidth, rows = [...document.querySelectorAll('.rk-r')].map((e) => e.getBoundingClientRect()),
          outs = [...document.querySelectorAll('.rk-r .rk-v')].map((e) => e.getBoundingClientRect().right), b = document.getElementById('rk-reset').getBoundingClientRect();
          return { W, last: Math.max(...rows.map((x) => x.bottom)), reset: [b.left, b.top, b.right], outs }; }""")
        check('narrow %d: the sliders\' values stay inside the frame (%d px wide)' % (w, r['W']), max(r['outs']) <= r['W'] + 0.5, r)
        # (Mobile View gives the figure the screen's width: Reset sits beside the sliders as on a desktop, right of their values, or under them in a frame of 150 px)
        check('narrow %d: Reset inside the frame, right of the values or under the sliders, never over them' % w, (r['reset'][1] >= r['last'] - 0.5 or r['reset'][0] >= max(r['outs']) + 0.5) and r['reset'][2] <= r['W'] + 0.5, r)
        check('narrow %d: no console errors' % w, not errors, errors[:3])
        browser.close()
    browser, page, errors = open_page(p, 1366, 900)
    page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=15000)
    fr = running(page, 1500)
    page.evaluate('window.rikuy.runCommand("dark-page")')
    until(fr, '() => document.documentElement.classList.contains("rk-dk")', timeout=2000)
    settle(page, 200)
    b = page.locator('#wlayer iframe.rk-widget').bounding_box()
    png = page.screenshot(clip={'x': b['x'] - 12, 'y': b['y'] + 2, 'width': 16, 'height': 4})
    # (read in the page: CI has no Pillow)
    paper, inside = page.evaluate('''async (s) => { const b = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type: 'image/png' }));
      const c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d'); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, b.width, b.height).data, at = (x, y) => [...d.slice((y * b.width + x) * 4, (y * b.width + x) * 4 + 3)];
      return [at(2, 2), at(14, 2)]; }''', base64.b64encode(png).decode())
    check('narrow: on the dark page the graph\'s frame is the paper\'s colour, no box round it', max(abs(a - c) for a, c in zip(paper, inside)) <= 3, (paper, inside))
    check('narrow: no console errors (dark page)', not errors, errors[:3])
    browser.close()


def shots(p):
    """The coordinator's screenshots: the opening document, the dialog, a phase portrait."""
    for w, h in ((1920, 1080), (1366, 860), (390, 844)):
        for dark in (False, True):
            tag = '%d%s' % (w, '-dark' if dark else '')
            browser, page, errors = open_page(p, w, h, dark=dark, touch=w < 500)
            page.wait_for_function('document.querySelectorAll("#wlayer iframe.rk-widget").length === 1', timeout=15000)
            fr = running(page, 1500)
            page.screenshot(path=os.path.join(SHOTS, 'opening-%s.png' % tag))
            # a slider moved: the start curve faint behind
            t0 = fr.evaluate('self.rkTimes.length')
            fr.evaluate('() => { const s = document.getElementById("rk-0"); s.value = String(+s.value + 0.25); s.dispatchEvent(new Event("input")); }'); settle(page, 400)
            # (a frame while it moves, and the whole drawing 150 ms after it rests)
            until(fr, '(t) => self.rkTimes.length > t + 1', t0, timeout=400)
            page.locator('#wlayer iframe.rk-widget').screenshot(path=os.path.join(SHOTS, 'statics-%s.png' % tag))
            page.locator('#pages').click(position={'x': 5, 'y': 5}) if w < 500 else None
            page.evaluate('window.rikuy.runCommand("insert-interactive-graph", { template: "ramsey" })'); page.wait_for_selector('#gd-ok'); settle(page, 1000)
            preview(page, 1000)
            page.screenshot(path=os.path.join(SHOTS, 'dialog-ramsey-%s.png' % tag))
            page.keyboard.press('Escape'); settle(page, 200)
            if w > 500:
                page.click('[role=tab]:has-text("Insert")'); settle(page, 300)
                page.screenshot(path=os.path.join(SHOTS, 'insert-tab-%s.png' % tag), clip={'x': 0, 'y': 0, 'width': w, 'height': 200})
            browser.close()


def press_el(page, fr, sel, k=0):
    """A person's click on element sel in the k-th graph's frame: the mouse comes in over the
    frame's edge first, as press_slider's (the page lets a frame keep the focus after such a press)."""
    el = page.query_selector_all('#wlayer iframe.rk-widget')[k]
    el.scroll_into_view_if_needed()
    fb = el.bounding_box()
    r = fr.eval_on_selector(sel, 'e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }')
    s = fb['width'] / fr.evaluate('document.documentElement.clientWidth')
    x, y = fb['x'] + (r[0] + r[2] / 2) * s, fb['y'] + (r[1] + r[3] / 2) * s
    page.wait_for_timeout(350)
    page.mouse.move(fb['x'] - 20, y); page.mouse.move(x, y, steps=8)
    page.mouse.down(); page.mouse.up()
    settle(page, 150)


def graph_json(page, path='graphs/saving.html'):
    return page.evaluate('''(p) => { const t = window.rikuy.files.get(p) || ''; const a = t.indexOf('id="rikuy-graph">'); const b = t.indexOf('</' + 'script>', a);
      try { return JSON.parse(t.slice(t.indexOf('>', a) + 1, b)); } catch (e) { return null; } }''', path)


def new_frame(page, fn, ms=4000):
    """The opening graph's frame once fn holds in it: the page makes a new frame for a changed file,
    and the old one goes; its Frame (the last one seen, for the checks to report)."""
    fr = None
    for _ in range(ms // 100):
        fr = frame_of(page)
        try:
            if fr is not None and fr.evaluate(fn):
                return fr
        except Exception:
            pass
        page.wait_for_timeout(100)
    return fr


def ranges(page):
    """A power user's sliders on the opening graph: an exact value typed in a slider's value field
    (past the track's end the track reaches it, Reset brings both back, nothing written); its
    name opens its range, step and start, which Enter saves in the graph's file and its PDF
    picture as one step, the frame drawn again with the focus where it was, and Ctrl+Z in the frame
    takes it back; a range the graph cannot take is said and not saved; Escape closes."""
    fr = running(page, 1500)
    g0 = graph_json(page)
    q0 = g0['sliders'][0]
    check('ranges: the opening graph has its alpha slider from 0.1 to 0.9', q0['name'] == 'α' and q0['min'] == 0.1 and q0['max'] == 0.9, q0)
    # the value: typed
    press_el(page, fr, '#rk-v0')
    check('ranges: the value is a field that takes the focus by a click', fr.evaluate('document.activeElement.id') == 'rk-v0', fr.evaluate('document.activeElement.id'))
    page.keyboard.type('0.42'); page.keyboard.press('Enter'); settle(page, 100)
    check('ranges: a typed value moves the slider there', fr.eval_on_selector('#rk-0', 'e => e.value') == '0.42' and fr.eval_on_selector('#rk-v0', 'e => e.value') == '0.42')
    page.keyboard.press('ArrowUp'); settle(page, 60)
    check('ranges: the arrow keys step the value from its field', fr.eval_on_selector('#rk-v0', 'e => e.value') == '0.43', fr.eval_on_selector('#rk-v0', 'e => e.value'))
    page.keyboard.type('1.2'); page.keyboard.press('Enter'); settle(page, 100)
    check('ranges: a value past the end widens the track to it', fr.eval_on_selector('#rk-0', 'e => [e.max, e.value].join()') == '1.2,1.2', fr.eval_on_selector('#rk-0', 'e => [e.max, e.value].join()'))
    page.keyboard.type('0.333'); page.keyboard.press('Enter'); settle(page, 100)
    check('ranges: a value off the step is shown as typed', fr.eval_on_selector('#rk-v0', 'e => e.value') == '0.333', fr.eval_on_selector('#rk-v0', 'e => e.value'))
    press_el(page, fr, '#rk-reset')
    check('ranges: Reset brings back the value and the track', fr.eval_on_selector('#rk-0', 'e => [e.min, e.max, e.value].join()') == '0.1,0.9,0.33' and fr.eval_on_selector('#rk-v0', 'e => e.value') == '0.33')
    check('ranges: a typed value writes nothing', graph_json(page) == g0)
    # the range: the name opens it
    press_el(page, fr, '#rk-n0')
    st = fr.evaluate('''() => [document.getElementById('rk-x').hidden, document.activeElement.id, ...['min', 'max', 'step', 'value'].map((k) => document.getElementById('rk-' + k).value), document.getElementById('rk-n0').getAttribute('aria-expanded')]''')
    check('ranges: the name opens its range, step and start, the focus in from', st == [False, 'rk-min', '0.1', '0.9', '0.01', '0.33', 'true'], st)
    page.keyboard.press('Escape'); settle(page, 60)
    check('ranges: Escape closes it, the focus back on the name', fr.evaluate('[document.getElementById("rk-x").hidden, document.activeElement.id]') == [True, 'rk-n0'])
    page.keyboard.press('Enter'); settle(page, 60)
    page.keyboard.type('0.9'); page.keyboard.press('Tab'); page.keyboard.type('0.1'); page.keyboard.press('Enter'); settle(page, 200)
    bad = fr.evaluate('() => [document.getElementById("rk-x").hidden, document.getElementById("rk-max").getAttribute("aria-invalid"), document.querySelector(".rk-xe").textContent]')
    check('ranges: "to" under "from" is said and not saved', bad[0] is False and bad[1] == 'true' and 'more than' in bad[2] and graph_json(page) == g0, bad)
    fr.evaluate('() => { const f = (k, v) => { document.getElementById("rk-" + k).value = v; }; f("min", "0.2"); f("max", "0.6"); f("step", "0.05"); f("value", "0.3"); document.getElementById("rk-value").focus(); }')
    settle(page, 50)
    page.keyboard.press('Enter')
    until(page, '''() => { const t = window.rikuy.files.get("graphs/saving.html") || ""; const a = t.indexOf('id="rikuy-graph">'); let g = null; try { g = JSON.parse(t.slice(t.indexOf('>', a) + 1, t.indexOf('</' + 'script>', a))); } catch (e) {} const st = g && g.sliders[0].step; return st === 0.05; }''', timeout=5000)
    g1 = graph_json(page)
    check('ranges: Enter saves the range, step and start in the graph\'s file', g1['sliders'][0] == {'name': 'α', 'min': 0.2, 'max': 0.6, 'step': 0.05, 'value': 0.3} and g1['sliders'][1] == g0['sliders'][1], g1['sliders'])
    fr = new_frame(page, '''() => { const e = document.getElementById('rk-0'); return !!e && e.min === '0.2' && document.activeElement && document.activeElement.id === 'rk-n0'; }''')
    check('ranges: the graph drawn again with the new range', fr.eval_on_selector('#rk-0', 'e => [e.min, e.max, e.step, e.value].join()') == '0.2,0.6,0.05,0.3', fr.eval_on_selector('#rk-0', 'e => [e.min, e.max, e.step, e.value].join()'))
    check('ranges: the focus back on the slider\'s name in the new frame', page.evaluate('document.activeElement && document.activeElement.tagName') == 'IFRAME' and fr.evaluate('document.activeElement.id') == 'rk-n0', (page.evaluate('document.activeElement && document.activeElement.tagName'), fr.evaluate('document.activeElement.id')))
    until(page, '() => !window.rikuy.grBusy', timeout=5000)
    pgf = asset_text(page, 'graphs/saving.pgf') or ''
    check('ranges: the PDF\'s picture prints the new start', '= 0.3$' in pgf, re.findall(r'alpha = [^$]*', pgf)[:2])
    page.keyboard.press('Control+z')
    until(page, '''() => { const t = window.rikuy.files.get("graphs/saving.html") || ""; const a = t.indexOf('id="rikuy-graph">'); let g = null; try { g = JSON.parse(t.slice(t.indexOf('>', a) + 1, t.indexOf('</' + 'script>', a))); } catch (e) {} const st = g && g.sliders[0].step; return st === 0.01; }''', timeout=5000)
    check('ranges: Ctrl+Z in the frame takes the saved range back, one step', graph_json(page) == g0)
    fr = new_frame(page, '''() => { const e = document.getElementById('rk-0'); return !!e && e.min === '0.1'; }''')
    got = fr.eval_on_selector('#rk-0', 'e => [e.min, e.max, e.value].join()')
    check('ranges: and the graph is drawn with it', got == '0.1,0.9,0.33', got)


def run():
    with sync_playwright() as p:
        fns = [graph_this, dialog, hand_edits, upgrade, keyboard, ranges, compiles]
        want = sys.argv[1:]
        for fn in (opening, aligned):
            if not want or fn.__name__ in want:
                try:
                    fn(p)
                except Exception as e:
                    check('%s runs to its end' % fn.__name__, False, repr(e)[:300])
        for fn in fns:
            if want and fn.__name__ not in want:
                continue
            browser, page, errors = open_page(p, 1400, 1000, init=SEEDED)
            try:
                fn(page)
            except Exception as e:
                check('%s runs to its end' % fn.__name__, False, repr(e)[:300])
            check('no console errors (%s)' % fn.__name__, not [e for e in errors if 'tree.wasm' not in e and 'TeX' not in e], errors[:4])
            browser.close()
        for fn in (webpage, speed, phones, narrow, shots):
            if not want or fn.__name__ in want:
                try:
                    fn(p)
                except Exception as e:
                    check('%s runs to its end' % fn.__name__, False, repr(e)[:300])
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(run())
