"""The focused search box on a touch screen from 861 to 1109 px wide.

- There the ribbon's tabs (File, Home, Insert, ...) are a row of their own right under the 44 px
  title bar. The focused search box, 44 px tall from 6 px down, ended 6 px into that row and cut
  the tops off the tab labels while nothing was typed yet.
- Once something was typed, the list began 4 px under the box, and the tops of the tab labels
  showed in the gap between the box and its list.
- The focused box now starts at the top of the window, ends where the title bar ends, and its
  list starts right under it. It still covers the bar from side to side and shows what is typed.
- A touch screen 844 px wide, a 1280x640 desktop window and a 390x844 phone keep the focused
  search box as it was.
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


FOCUS = r'''() => {
  const sb = document.getElementById("srch");
  const s = sb.getBoundingClientRect();
  const i = document.getElementById('rk-search');
  const l = document.getElementById('rk-search-list');
  const lr = l.getBoundingClientRect();
  const tabs = [...document.querySelectorAll('#ribbon .rb-tab, [role=tab]')].filter(e => e.getClientRects().length && e.textContent.trim());
  const listShown = l.getClientRects().length > 0 && lr.height > 0;
  // each tab: the part of it in the tab row, from the row's top (44 px, where the title bar ends)
  // down. It is cut when the search box reaches into it, unless the list covers that part.
  const row = document.querySelector('.rb-top');
  const rowTop = row && row.getClientRects().length ? row.getBoundingClientRect().top : 44;
  const cut = [];
  for (const b of tabs) {
    const q = b.getBoundingClientRect();
    const x = q.left + q.width / 2;
    const from = Math.max(q.top, rowTop);
    for (let y = from + 0.5; y < q.bottom - 0.5; y += 1) {
      const e = document.elementFromPoint(x, y);
      if (e && (e === sb || sb.contains(e)) && !(e === l || l.contains(e))) { cut.push(b.textContent.trim()); break; }
    }
  }
  return { l: s.left, r: s.right, t: s.top, b: s.bottom, value: i.value, color: getComputedStyle(i).color,
    active: document.activeElement === i, listShown, listTop: lr.top, tabs: tabs.map(b => b.textContent.trim()), cut };
}'''


def run_tablet(p, W, H):
    tag = f'{W}x{H} touch'
    b, page, errs = open_page(p, width=W, height=H, touch=True)
    settle(page)
    page.tap('#rk-search')
    page.wait_for_timeout(400)
    f = page.evaluate(FOCUS)
    check(f'{tag}: the focused search covers the title bar from side to side',
          f['active'] and f['l'] <= 8 and f['r'] >= W - 8, f)
    check(f'{tag}: with nothing typed, the ribbon tabs are there', len(f['tabs']) >= 5, f)
    check(f'{tag}: with nothing typed, no tab label is cut by the focused search', not f['cut'], f)
    page.keyboard.type('paragraph')
    page.wait_for_timeout(500)
    f = page.evaluate(FOCUS)
    check(f'{tag}: the focused search shows what is typed and its list',
          f['value'] == 'paragraph' and f['color'] not in ('rgba(0, 0, 0, 0)', 'transparent') and f['listShown'], f)
    check(f'{tag}: with a query, no tab label shows cut between the search and its list', not f['cut'], f)
    check(f'{tag}: with a query, the list starts right under the search box', f['listTop'] <= f['b'] + 0.5, f)
    for _ in range(9):
        page.keyboard.press('Backspace')
    page.keyboard.type('zzqx')
    page.wait_for_timeout(500)
    f = page.evaluate(FOCUS)
    check(f'{tag}: with no match, no tab label shows cut between the search and its list',
          f['value'] == 'zzqx' and f['listShown'] and not f['cut'], f)
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


SAME = r'''() => {
  const sb = document.getElementById("srch");
  const s = sb.getBoundingClientRect();
  const l = document.getElementById('rk-search-list');
  return { t: s.top, b: s.bottom, l: s.left, r: s.right, listTop: l.getBoundingClientRect().top,
    listShown: l.getClientRects().length > 0 };
}'''


def run_unchanged(p, W, H, touch, top):
    tag = f'{W}x{H} ' + ('touch' if touch else 'mouse')
    b, page, errs = open_page(p, width=W, height=H, touch=touch)
    settle(page)
    if touch:
        page.tap('#rk-search')
    else:
        page.click('#rk-search')
    page.wait_for_timeout(400)
    page.keyboard.type('paragraph')
    page.wait_for_timeout(500)
    f = page.evaluate(SAME)
    if top is None:
        check(f'{tag}: the search box stays in the title bar, as before', f['t'] >= 0 and f['b'] <= 44.5 and f['l'] > 100, f)
    else:
        check(f'{tag}: the focused search box starts 6 px down, as before', abs(f['t'] - 6) < 0.5 and abs(f['b'] - 50) < 0.5, f)
        check(f'{tag}: its list starts 4 px under it, as before', f['listShown'] and abs(f['listTop'] - f['b'] - 4) < 0.5, f)
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run_tablet(p, 861, 600)
        run_tablet(p, 932, 430)
        run_tablet(p, 1024, 768)
        run_tablet(p, 1100, 700)
        run_unchanged(p, 844, 390, True, 6)
        run_unchanged(p, 390, 844, True, 6)
        run_unchanged(p, 1280, 640, False, None)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
