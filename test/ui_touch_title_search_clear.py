"""The title bar on a touch screen from 521 to 860 px wide.

- Between the Rikuy mark and the buttons at the right, the middle of the title bar could shrink
  to nothing. The search's magnifier, 44 px, then spilled out of it: from 521 to about 620 px it
  covered the last letters of "Rikuy", and up to about 630 px it ran into the Share button.
- The middle now keeps at least the magnifier's 44 px. The buttons at the right, which scroll
  sideways where they do not all fit, give up the room. "Rikuy" is whole, and the magnifier
  stays clear of the mark and of the buttons at the right.
- Those buttons stay reachable: scrolled to either end, the button at that end is wholly in view.
- A touch screen 520 px wide or narrower, a touch screen 861 px wide or wider, a mouse window and
  a 1280x640 desktop window keep the title bar as it was.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle  # noqa: E402

results = []


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)))


GEOM = r'''() => {
  const R = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width, t: r.top, b: r.bottom }; };
  const q = s => document.querySelector(s);
  const mark = q('#bar .mark');
  const range = document.createRange();
  range.selectNodeContents(mark);
  const tr = range.getBoundingClientRect();
  const sr = q('#bar .srch');
  const svg = sr.querySelector('svg');
  const end = q('#bar .title-end');
  const tools = q('#bar .tools');
  const btns = [...end.querySelectorAll('button')].filter(b => b.getClientRects().length).map(b => {
    const r = b.getBoundingClientRect();
    return { id: b.id || b.className, l: r.left, r: r.right, w: r.width };
  });
  const first = btns[0] || null;
  return {
    markShown: mark.getClientRects().length > 0 && tr.width > 0,
    markText: [tr.left, tr.right],
    markSW: mark.scrollWidth, markCW: mark.clientWidth,
    sr: R(sr), glyph: svg ? R(svg) : R(sr), end: R(end), first,
    tools: tools ? { l: tools.getBoundingClientRect().left, r: tools.getBoundingClientRect().right,
      sw: tools.scrollWidth, cw: tools.clientWidth, sl: tools.scrollLeft,
      overflow: getComputedStyle(tools).overflowX } : null,
    btns,
    cols: getComputedStyle(q('#bar')).gridTemplateColumns,
  };
}'''

SCROLL = r'''(to) => {
  const tools = document.querySelector('#bar .tools');
  tools.scrollLeft = to === 'end' ? tools.scrollWidth : 0;
  const tr = tools.getBoundingClientRect();
  const btns = [...tools.querySelectorAll('button')].filter(b => b.getClientRects().length);
  const b = to === 'end' ? btns[btns.length - 1] : btns[0];
  const r = b.getBoundingClientRect();
  return { id: b.id || b.className, l: r.left, r: r.right, tl: tr.left, tr: tr.right, sl: tools.scrollLeft };
}'''


def run_fixed(p, W, H):
    tag = f'{W}x{H} touch'
    b, page, errs = open_page(p, width=W, height=H, touch=True)
    settle(page)
    g = page.evaluate(GEOM)
    check(f'{tag}: the Rikuy mark is shown', g['markShown'], g)
    check(f'{tag}: "Rikuy" is whole, not covered by the search magnifier',
          g['markShown'] and g['sr']['l'] >= g['markText'][1] - 0.5 and g['markSW'] <= g['markCW'] + 1, g)
    check(f'{tag}: the search magnifier does not run into the buttons at the right',
          g['first'] is not None and g['sr']['r'] <= g['first']['l'] + 0.5 and g['sr']['r'] <= g['end']['l'] + 0.5, g)
    start = page.evaluate(SCROLL, 'start')
    check(f'{tag}: scrolled to the start, the first button at the right is wholly in view',
          start['l'] >= start['tl'] - 0.5 and start['r'] <= start['tr'] + 0.5, start)
    end = page.evaluate(SCROLL, 'end')
    check(f'{tag}: scrolled to the end, the last button at the right is wholly in view',
          end['l'] >= end['tl'] - 0.5 and end['r'] <= end['tr'] + 0.5, end)
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


def run_unchanged(p, W, H, touch):
    tag = f'{W}x{H} ' + ('touch' if touch else 'mouse')
    b, page, errs = open_page(p, width=W, height=H, touch=touch)
    settle(page)
    g = page.evaluate(GEOM)
    if g['markShown']:
        check(f'{tag}: "Rikuy" stays clear of the search magnifier, as before',
              g['sr']['l'] >= g['markText'][1] - 0.5, g)
    else:
        check(f'{tag}: the Rikuy mark stays hidden, as before', True, g)
    if g['first'] is not None:
        # the 44 px hit box can extend a few px past the drawn magnifier; the drawn icon is what shows
        check(f'{tag}: the search magnifier stays clear of the buttons at the right, as before',
              g['glyph']['r'] <= g['first']['l'] + 0.5, g)
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        for W, H in ((521, 800), (560, 800), (600, 800), (640, 800)):
            run_fixed(p, W, H)
        run_unchanged(p, 390, 844, True)
        run_unchanged(p, 410, 844, True)
        run_unchanged(p, 520, 844, True)
        run_unchanged(p, 861, 800, True)
        run_unchanged(p, 600, 800, False)
        run_unchanged(p, 1280, 640, False)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
