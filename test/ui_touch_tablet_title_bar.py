"""The title bar on a touch screen from 861 to 1109 px wide (a tablet in landscape, a small tablet
in portrait).

- The title bar's buttons are 44 px there, so the search box, at least 140 px, ran over the
  Comments button from 861 to about 1025 px. The document's name was squeezed to nothing from 861
  to about 930 px, with "Saved" over the Rikuy mark, and to a few letters up to about 1100 px.
- The search box is its magnifier until it has the focus, as on a narrower touch screen, and the
  name takes the room beside it, cut with an ellipsis where it is long. With the focus, the search
  box covers the bar and shows what is typed and its list.
- The magnifier, the name and the Comments button do not overlap, and the name keeps at least its
  first letters.
- A touch screen 844 px wide and one 1110 px or wider, a 1280x640 desktop window and a 390x844
  phone keep the title bar as it was.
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
  const R = s => { const e = document.getElementById(s) || document.querySelector(s); const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width, t: r.top, b: r.bottom }; };
  const dn = document.getElementById('docname');
  const sv = document.getElementById('savestate');
  return { mark: R('.mark'), name: R('docname'), nameText: dn.textContent, nameScroll: dn.scrollWidth,
    save: R('savestate'), saveShown: getComputedStyle(sv).display !== 'none' && sv.getBoundingClientRect().width > 0,
    srch: R('srch'), comments: R('b-comments'), text: dn.textContent };
}'''

FOCUS = r'''() => {
  const s = document.getElementById('srch').getBoundingClientRect();
  const i = document.getElementById('rk-search');
  const l = document.getElementById('rk-search-list');
  return { l: s.left, r: s.right, w: s.width, value: i.value, color: getComputedStyle(i).color,
    list: getComputedStyle(l).display !== 'none' && l.getBoundingClientRect().height > 0, active: document.activeElement === i };
}'''


def run_tablet(p, W, H):
    tag = f'{W}x{H} touch'
    b, page, errs = open_page(p, width=W, height=H, touch=True)
    settle(page)
    g = page.evaluate(GEOM)
    check(f'{tag}: the search box does not run over the Comments button',
          g['srch']['r'] <= g['comments']['l'] + 0.5, g)
    check(f'{tag}: the search box does not run over the document name',
          g['name']['r'] <= g['srch']['l'] + 0.5, g)
    check(f'{tag}: the document name does not run over the Rikuy mark',
          g['name']['w'] > 0 and g['name']['l'] >= g['mark']['r'] - 0.5, g)
    check(f'{tag}: the document name keeps at least its first letters',
          g['name']['w'] >= 44, g)
    if g['saveShown']:
        check(f'{tag}: "Saved" does not run over the Rikuy mark', g['save']['l'] >= g['mark']['r'] - 0.5, g)
    # the magnifier opens the search across the bar
    page.tap('#rk-search')
    page.wait_for_timeout(400)
    page.keyboard.type('font')
    page.wait_for_timeout(500)
    f = page.evaluate(FOCUS)
    check(f'{tag}: the focused search covers the bar and shows what is typed and its list',
          f['active'] and f['l'] <= 8 and f['r'] >= W - 8 and f['value'] == 'font'
          and f['color'] not in ('rgba(0, 0, 0, 0)', 'transparent') and f['list'], f)
    page.keyboard.press('Escape')
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


def run_unchanged(p, W, H, touch, icon, saved):
    tag = f'{W}x{H} ' + ('touch' if touch else 'mouse')
    b, page, errs = open_page(p, width=W, height=H, touch=touch)
    settle(page)
    g = page.evaluate(GEOM)
    if icon:
        check(f'{tag}: the closed search box is its magnifier, as before', 30 <= g['srch']['w'] <= 46, g)
    else:
        check(f'{tag}: the closed search box is the field, as before', g['srch']['w'] >= 140, g)
    check(f'{tag}: "Saved" is ' + ('shown' if saved else 'hidden') + ', as before', g['saveShown'] == saved, g)
    check(f'{tag}: the search box does not run over the Comments button',
          g['comments']['w'] == 0 or g['srch']['r'] <= g['comments']['l'] + 0.5, g)
    if g['name']['w'] > 0:
        check(f'{tag}: the document name is whole, as before', g['name']['w'] + 0.5 >= g['nameScroll'], g)
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run_tablet(p, 861, 600)
        run_tablet(p, 880, 430)
        run_tablet(p, 932, 430)
        run_tablet(p, 1024, 768)
        run_tablet(p, 1100, 700)
        run_unchanged(p, 844, 390, True, icon=True, saved=False)
        run_unchanged(p, 1110, 700, True, icon=False, saved=True)
        run_unchanged(p, 1180, 820, True, icon=False, saved=True)
        run_unchanged(p, 1280, 640, False, icon=False, saved=True)
        run_unchanged(p, 390, 844, True, icon=True, saved=False)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
