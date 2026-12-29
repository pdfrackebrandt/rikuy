"""Ribbon menus: the folded Font group's highlight colours are a grid, and the equation gallery ends above the status bar.

The folded Font group listed each highlight colour on a row of its own, so its colours took twelve
rows of a phone's screen. The equation gallery was as tall as the window below its button and
covered the status bar, with "Insert new equation" on or under it.
- The folded Font group's twelve highlight colours stand in two rows of six, each big enough for a
  finger on a touch screen, and its other commands keep the whole width; a colour still highlights.
- The equation gallery stays within the window and above the status bar, and scrolled to its end
  its last item can be pressed.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import load_doc, open_page, select_text, settle, src  # noqa: E402

results = []


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)))


def press(page, selector, touch):
    (page.tap if touch else page.click)(selector, timeout=5000)
    settle(page, 250)


def reveal(page, tab, element_id):
    page.evaluate("tab => document.getElementById('rt-' + tab).click()", tab)
    settle(page, 200)
    shown = page.evaluate("""id => {
      const e = document.getElementById(id);
      if (!e || !e.getClientRects().length) return false;
      const tb = e.closest('.rb-tb');
      if (tb) tb.scrollLeft += e.getBoundingClientRect().left - tb.getBoundingClientRect().left - 20;
      return true;
    }""", element_id)
    settle(page, 150)
    return shown


SWATCHES = r"""() => {
  const p = document.querySelector('.pop-menu');
  if (!p) return null;
  const r = p.getBoundingClientRect(), s = getComputedStyle(p);
  const left = r.left + p.clientLeft + parseFloat(s.paddingLeft);
  const right = r.left + p.clientLeft + p.clientWidth - parseFloat(s.paddingRight);
  const sw = [...p.querySelectorAll(':scope > .gal-tile.sw')].map(e => {
    const q = e.getBoundingClientRect(), mark = e.querySelector('.mi-sw').getBoundingClientRect();
    return { name: e.getAttribute('aria-label'), l: q.left, r: q.right, t: q.top, b: q.bottom,
      w: q.width, h: q.height, dx: Math.abs((mark.left + mark.right - q.left - q.right) / 2) };
  });
  const other = [...p.children].filter(e => !e.matches('.gal-tile.sw') && e.getClientRects().length).map(e => {
    const q = e.getBoundingClientRect();
    return { name: (e.textContent || e.className).trim().slice(0, 30), l: q.left, r: q.right };
  });
  return { box: [r.left, r.top, r.right, r.bottom], left, right, sw, other,
    swidth: p.scrollWidth, cwidth: p.clientWidth };
}"""

EQUATION = r"""end => {
  const p = document.querySelector('.pop.eq-gal');
  if (!p) return null;
  if (end) p.scrollTop = p.scrollHeight;
  const r = p.getBoundingClientRect();
  const sb = document.getElementById('status').getBoundingClientRect();
  const items = [...p.querySelectorAll('[role^=menuitem]')];
  const last = end ? items[items.length - 1] : items[0];
  const q = last.getBoundingClientRect();
  const hit = document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2);
  return { box: [r.left, r.top, r.right, r.bottom], status: sb.top,
    item: [q.left, q.top, q.right, q.bottom], name: last.getAttribute('aria-label'),
    hit: !!hit && (hit === last || last.contains(hit)) };
}"""

CASES = [(320, 568, True), (390, 844, True), (568, 320, True), (640, 360, True),
         (844, 390, True), (932, 430, True), (800, 480, False), (1024, 768, False),
         (1440, 900, False)]


def run(p, width, height, touch):
    ctx, page, errs = open_page(p, width=width, height=height, touch=touch)
    try:
        settle(page, 500)
        tag = f'{width}x{height} ' + ('touch' if touch else 'mouse')
        if width < 1024:
            opened = reveal(page, 'home', 'rg-home-font')
            check(f'{tag}: the folded Font group is shown', opened)
            if opened:
                press(page, '#rg-home-font', touch)
            d = page.evaluate(SWATCHES)
            check(f'{tag}: the folded Font group opens its menu', bool(d))
            if d:
                sw = d['sw']
                rows = sorted({round(q['t']) for q in sw})
                check(f'{tag}: twelve highlight colours stand in two rows of six',
                      len(sw) == 12 and len(rows) == 2 and all(sum(round(q['t']) == t for q in sw) == 6 for t in rows),
                      [(q['name'], round(q['l']), round(q['t'])) for q in sw])
                inside = bool(sw) and all(q['l'] >= d['left'] - 1 and q['r'] <= d['right'] + 1 and q['w'] >= 28 and q['dx'] <= 1 for q in sw)
                overlap = any(min(a['r'], b['r']) - max(a['l'], b['l']) > 1 and min(a['b'], b['b']) - max(a['t'], b['t']) > 1
                              for i, a in enumerate(sw) for b in sw[i + 1:])
                check(f'{tag}: the colours are centred, inside the menu and do not overlap', inside and not overlap, sw)
                if touch:
                    check(f'{tag}: each colour is at least 44 by 44 px', bool(sw) and all(q['w'] >= 43.5 and q['h'] >= 43.5 for q in sw),
                          [(round(q['w'], 1), round(q['h'], 1)) for q in sw])
                check(f'{tag}: the other commands span the menu, which fits the window',
                      bool(d['other']) and all(abs(q['l'] - d['left']) <= 1 and abs(q['r'] - d['right']) <= 1 for q in d['other'])
                      and d['box'][0] >= 0 and d['box'][2] <= width and d['swidth'] <= d['cwidth'] + 1,
                      {'box': d['box'], 'left': d['left'], 'right': d['right'], 'other': d['other']})
                if sw:
                    yellow = page.locator('.pop-menu > .gal-tile.sw').first
                    yellow.scroll_into_view_if_needed()
                    hit = yellow.evaluate("""e => { const q = e.getBoundingClientRect();
                      const h = document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2);
                      return !!h && (h === e || e.contains(h)); }""")
                    check(f'{tag}: a highlight colour can be pressed', hit)
            page.keyboard.press('Escape')
            settle(page, 150)

        if reveal(page, 'insert', 'ri-eq-x'):
            press(page, '#ri-eq-x', touch)
        else:
            # (on the shortest and narrowest landscape screens Equation is folded into Symbols)
            reveal(page, 'insert', 'rg-insert-symbols')
            page.evaluate("() => window.rikuy.eqOpenMenu('equation', document.getElementById('rg-insert-symbols'))")
            settle(page, 250)
        for end in (False, True):
            page.evaluate(EQUATION, end)
            settle(page, 100)
            d = page.evaluate(EQUATION, end)
            where = 'last' if end else 'first'
            ok = bool(d) and d['box'][0] >= 0 and d['box'][1] >= 0 and d['box'][2] <= width + 1 and d['box'][3] <= min(height, d['status']) + 0.5
            check(f'{tag}: the equation gallery showing its {where} item is within the window and above the status bar', ok, d)
            whole = bool(d) and d['hit'] and d['item'][0] >= d['box'][0] - 1 and d['item'][2] <= d['box'][2] + 1 and d['item'][1] >= d['box'][1] - 1 and d['item'][3] <= d['box'][3] + 1
            expected = 'Insert new equation' if end else 'Area of circle'
            check(f'{tag}: the equation gallery {where} item is whole and can be pressed',
                  whole and d['name'] == expected, d)
        check(f'{tag}: zero page errors', not errs, errs[:3])
    finally:
        ctx.close()


with sync_playwright() as p:
    for case in CASES:
        run(p, *case)

    # The colour in the folded group still highlights the selected text.
    ctx, page, errs = open_page(p, width=390, height=844, touch=True)
    try:
        settle(page, 500)
        b = chr(92)
        load_doc(page, b + 'documentclass{article}\n' + b + 'begin{document}\nFirst paragraph here.\n' + b + 'end{document}\n')
        select_text(page, 'paragraph')
        if reveal(page, 'home', 'rg-home-font'):
            press(page, '#rg-home-font', True)
            press(page, '.pop-menu > .gal-tile.sw[aria-label="Yellow"]', True)
        check('390x844 touch: Yellow in the folded Font group highlights the selected text', b + 'hl{paragraph}' in src(page), src(page))
        check('390x844 touch: choosing a colour gives no page errors', not errs, errs[:3])
    finally:
        ctx.close()

    ctx, page, errs = open_page(p, width=1440, height=900, touch=False)
    try:
        settle(page, 500)
        press(page, '#rc-highlight-x', False)
        d = page.evaluate("""() => { const p = document.querySelector('.pop-hl');
          return p ? { display: getComputedStyle(p).display,
            rows: new Set([...p.querySelectorAll('.gal-tile.sw')].map(e => Math.round(e.getBoundingClientRect().top))).size } : null; }""")
        check('1440x900 mouse: the standalone highlight picker remains a grid of two rows', bool(d) and d['display'] == 'grid' and d['rows'] == 2, d)
        check('1440x900 mouse: the highlight picker gives no page errors', not errs, errs[:3])
    finally:
        ctx.close()

print(f'{sum(results)}/{len(results)} passed')
sys.exit(0 if all(results) else 1)
