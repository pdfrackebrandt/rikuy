"""Keyboard focus rings that can be seen, light and dark.

- The File tab is filled with blue, the colour of the focus ring, so its ring was blue on blue
  (1:1 in light, 2.6:1 in dark). Its ring is white now, at least 3:1 against the tab.
- The side panel's tab row (Outline, Problems, Review, Git and Close the panel) scrolls sideways,
  which also clips what is drawn above and below it, so the bottom of each tab's focus ring was cut
  off. The ring is drawn inside the tab now.
- In the Package Manager the row the arrow keys are on is washed like the row that has the focus,
  so the focused row had no mark of its own. It has a ring inside it now.
- The other ribbon tabs keep their blue ring.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle, load_doc  # noqa: E402

results = []


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)))


DOC = '\\documentclass{article}\n\\begin{document}\n\\section{Intro}\nHello world.\n\nSecond paragraph here.\n\\end{document}\n'

FOCUS = '''(sel) => {
  const a = document.querySelector(sel);
  a.focus({preventScroll: true});
  const cs = getComputedStyle(a);
  const parse = (c) => { const m = c.match(/[\\d.]+/g).map(Number); return [m[0], m[1], m[2], m.length > 3 ? m[3] : 1]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (e) => { for (let p = e; p; p = p.parentElement) { const c = parse(getComputedStyle(p).backgroundColor); if (c[3] > 0.5) return c; } return [255, 255, 255, 1]; };
  const bg = bgOf(a), oc = parse(cs.outlineColor);
  const ring = [0, 1, 2].map((i) => oc[i] * oc[3] + bg[i] * (1 - oc[3]));
  const x = lum(ring), y = lum(bg);
  const r = a.getBoundingClientRect();
  const off = parseFloat(cs.outlineOffset) || 0, ow = parseFloat(cs.outlineWidth) || 0;
  const ext = cs.outlineStyle !== 'none' ? Math.max(0, off + ow) : 0;
  const box = {l: r.left - ext, t: r.top - ext, r: r.right + ext, b: r.bottom + ext};
  const clips = [];
  for (let p = a.parentElement; p; p = p.parentElement) {
    const ps = getComputedStyle(p);
    if (ps.overflowX !== 'visible' || ps.overflowY !== 'visible') {
      const pr = p.getBoundingClientRect();
      if (ps.overflowX !== 'visible' && (box.l < pr.left - 0.5 || box.r > pr.right + 0.5)) clips.push('x');
      if (ps.overflowY !== 'visible' && (box.t < pr.top - 0.5 || box.b > pr.bottom + 0.5)) clips.push('y');
    }
  }
  return {active: document.activeElement === a, fv: a.matches(':focus-visible'), style: cs.outlineStyle, width: ow, offset: off,
    color: cs.outlineColor, contrast: Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100, clips};
}'''


def run(p, dark):
    theme = 'dark' if dark else 'light'
    b, page, errs = open_page(p, width=1400, height=900, dark=dark)
    settle(page)
    load_doc(page, DOC)
    settle(page)
    page.keyboard.press('Tab')

    f = page.evaluate(FOCUS, '.rb-tab[data-tab="file"]')
    check(f'{theme} File tab takes the keyboard focus with a ring', f['active'] and f['fv'] and f['style'] != 'none' and f['width'] >= 2, f)
    check(f'{theme} File tab focus ring is at least 3:1 against the tab', f['contrast'] >= 3, f)
    h = page.evaluate(FOCUS, '#rt-home')
    check(f'{theme} Home tab keeps its blue focus ring', h['style'] != 'none' and h['width'] >= 2 and h['contrast'] >= 3 and h['color'] != 'rgb(255, 255, 255)', h)

    page.evaluate("() => document.querySelector('#pages').focus()")
    if not page.evaluate("() => document.body.classList.contains('nav-on')"):
        page.click('#b-nav')
        page.wait_for_timeout(600)
    page.keyboard.press('Tab')
    for sel, name in [('#nt-outline', 'Outline'), ('#nt-problems', 'Problems'), ('#nt-changes', 'Review'), ('#nt-git', 'Git'), ('#nav-close', 'Close the panel')]:
        s = page.evaluate(FOCUS, sel)
        check(f'{theme} side panel {name}: focus ring is drawn and not clipped', s['active'] and s['fv'] and s['style'] != 'none' and s['width'] >= 2 and not s['clips'], s)
        check(f'{theme} side panel {name}: focus ring is at least 3:1', s['contrast'] >= 3, s)

    page.evaluate("() => document.querySelector('#pages').focus()")
    page.evaluate("() => window.rikuy.runCommand('package-manager')")
    page.wait_for_timeout(900)
    page.keyboard.press('Tab')
    page.keyboard.press('ArrowDown')
    page.wait_for_timeout(300)
    st = page.evaluate('''() => {
      const a = document.activeElement;
      const on = document.querySelector('.pkg-add-item.on');
      return {cls: a.className, isRow: a.classList.contains('pkg-add-item'), differs: !!on && on !== a};
    }''')
    k = page.evaluate('''() => {
      const a = document.activeElement, cs = getComputedStyle(a);
      return {style: cs.outlineStyle, width: parseFloat(cs.outlineWidth) || 0, offset: parseFloat(cs.outlineOffset) || 0, fv: a.matches(':focus-visible')};
    }''')
    check(f'{theme} Package Manager: a row has the focus after ArrowDown', st['isRow'], st)
    check(f'{theme} Package Manager: the focused row has a ring of its own', k['fv'] and k['style'] != 'none' and k['width'] >= 2, k)
    check(f'{theme} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run(p, False)
        run(p, True)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
