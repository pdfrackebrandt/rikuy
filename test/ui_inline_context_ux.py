"""Inline math box above the math keyboard, and Learn Rikuy's selection toolbar and note.

- On a short touch screen in landscape (844x390, 740x360, 667x375) the math keyboard left the
  inline math box taller than the space above the keyboard: the box ran under the keyboard and
  its LaTeX line was squashed to a sliver. The box now ends above the keyboard and scrolls, and
  the LaTeX line keeps its height and stays wholly above the keyboard.
- A desktop window (1440x900) still shows the whole inline math box, with its preview and buttons.
- Learn Rikuy selects "Your name". On a desktop window (1440x900, 1024x768, light and dark) the
  selection toolbar sat over the title "Learn Rikuy". It now sits under the name, above the first
  heading.
- On a short touch screen in landscape (844x390, 740x360, 667x375) the note "Learn Rikuy: a
  document of your own..." sat over the title, the selected name or the first heading. It now
  sits in the space above the title.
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


MDOC = '\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\nText with inline math $a+b=c$ here.\n\\end{document}\n'

MATH = '''() => {
  const e = document.querySelector('.pop-math');
  if (!e) return null;
  const r = e.getBoundingClientRect();
  const c = e.querySelector('textarea.code');
  const cr = c && c.getBoundingClientRect();
  const K = window.mathVirtualKeyboard;
  const kb = K && K.boundingRect && K.boundingRect.height > 0 ? K.boundingRect.top : null;
  return { top: r.top, bot: r.bottom, code: cr && [cr.top, cr.bottom, cr.height], kb,
    text: c && c.value, kbClass: e.classList.contains('pop-math-kb') };
}'''

TOUR = '''() => {
  const b = document.getElementById('bubble');
  const sel = getSelection();
  const bb = b && !b.hidden && b.getClientRects().length ? b.getBoundingClientRect() : null;
  const s = sel.rangeCount && !sel.isCollapsed ? sel.getRangeAt(0).getBoundingClientRect() : null;
  const t = document.getElementById('toast');
  const tr = t && !t.hidden && t.getClientRects().length ? t.getBoundingClientRect() : null;
  const block = [...document.querySelectorAll('#pages .it')].find((e) => e.textContent.trim().startsWith('Learn Rikuy'));
  const br = block && block.getBoundingClientRect();
  const hits = tr ? [...document.querySelectorAll('#pages .it, #pages .ln')].filter((e) => {
    const q = e.getBoundingClientRect();
    return q.height && q.bottom > tr.top + 1 && q.top < tr.bottom - 1 && q.right > tr.left && q.left < tr.right;
  }).map((e) => e.textContent.trim().slice(0, 30)) : [];
  const head = [...document.querySelectorAll('#pages .it')].find((e) => /^1\\s*Type on the page/.test(e.textContent.trim()));
  return {
    text: sel.toString(),
    bubble: bb && [bb.top, bb.bottom],
    sel: s && [s.top, s.bottom],
    toast: tr && [tr.top, tr.bottom],
    title: br && [br.top, br.bottom],
    head: head && head.getBoundingClientRect().top,
    hits,
  };
}'''


def tap_math(page):
    xy = page.evaluate('''() => { const e = document.querySelector('#pages .atom.a-math'); const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }''')
    page.touchscreen.tap(*xy)
    page.wait_for_timeout(1500)


def math_touch(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page)
    load_doc(page, MDOC)
    settle(page)
    tap_math(page)
    m = page.evaluate(MATH)
    tag = f'{W}x{H}'
    check(f'{tag} inline math box opens', m is not None, m)
    if m:
        check(f'{tag} math keyboard is up', m['kb'] is not None, m)
        check(f'{tag} math box ends above the keyboard', m['kb'] is not None and m['bot'] <= m['kb'] + 1, m)
        code = m['code']
        check(f'{tag} LaTeX line keeps its height', code and code[2] >= 28, m)
        check(f'{tag} LaTeX line is wholly inside the box', code and code[0] >= m['top'] - 1 and code[1] <= m['bot'] + 1, m)
        check(f'{tag} LaTeX line is wholly above the keyboard', code and m['kb'] is not None and code[1] <= m['kb'] + 0.5, m)
        check(f'{tag} LaTeX line shows the formula', m['text'] == 'a+b=c', m)
    check(f'{tag} no page errors', not errs, errs[:3])
    b.close()


def math_desktop(p):
    b, page, errs = open_page(p, width=1440, height=900)
    settle(page)
    load_doc(page, MDOC)
    settle(page)
    xy = page.evaluate('''() => { const e = document.querySelector('#pages .atom.a-math'); const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }''')
    page.mouse.click(*xy)
    page.wait_for_timeout(800)
    m = page.evaluate('''() => {
      const e = document.querySelector('.pop-math');
      if (!e) return null;
      const r = e.getBoundingClientRect();
      const c = e.querySelector('textarea.code').getBoundingClientRect();
      return { top: r.top, bot: r.bottom, code: [c.top, c.bottom, c.height], kbClass: e.classList.contains('pop-math-kb'), H: innerHeight };
    }''')
    check('1440x900 inline math box opens', m is not None, m)
    if m:
        check('1440x900 math box is not in the keyboard layout', not m['kbClass'], m)
        check('1440x900 LaTeX line keeps its height', m['code'][2] >= 28, m)
        check('1440x900 math box stays inside the window', m['top'] >= 0 and m['bot'] <= m['H'] + 1, m)
    check('1440x900 no page errors', not errs, errs[:3])
    b.close()


def tour(p, W, H, dark=False, touch=False):
    b, page, errs = open_page(p, width=W, height=H, dark=dark, touch=touch, layout='print')
    settle(page)
    page.evaluate("() => window.rikuy.runCommand('help-tour')")
    settle(page)
    page.wait_for_timeout(1400)
    g = page.evaluate(TOUR)
    tag = f'{W}x{H}' + (' dark' if dark else '') + (' touch' if touch else '')
    if not touch:
        check(f'{tag} tour selects Your name', g['text'] == 'Your name', g)
        check(f'{tag} selection toolbar is shown', g['bubble'] is not None, g)
        if g['bubble'] and g['sel']:
            check(f'{tag} selection toolbar sits below Your name', g['bubble'][0] >= g['sel'][1] - 1, g)
            if g['head'] is not None:
                check(f'{tag} selection toolbar stays above the first heading', g['bubble'][1] <= g['head'] + 1, g)
    else:
        check(f'{tag} tour note is shown', g['toast'] is not None, g)
        if g['toast'] and g['title']:
            check(f'{tag} tour note sits above the title', g['toast'][1] <= g['title'][0] + 1, g)
        check(f'{tag} tour note covers no tour text', g['hits'] == [], g)
    check(f'{tag} no page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        for W, H in [(844, 390), (740, 360), (667, 375)]:
            math_touch(p, W, H)
        math_desktop(p)
        tour(p, 1440, 900)
        tour(p, 1024, 768)
        tour(p, 1440, 900, dark=True)
        for W, H in [(844, 390), (740, 360), (667, 375)]:
            tour(p, W, H, touch=True)
    n = len(results)
    bad = results.count(False)
    print(f'{n - bad}/{n} passed')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
