"""Table Properties in a short window.

- At 1280x640 the Table Properties dialog's Cancel and OK are in view when it opens, and its
  tabs and buttons stay in view when its content is scrolled to the end.
- On a touch screen at least 640 px wide the tabs stop under the taller title row.
- On a phone the sheet's Cancel and OK can be reached by scrolling the sheet.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle, load_doc, click_text  # noqa: E402

results = []


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)))


DOC = '\\documentclass{article}\n\\begin{document}\nBefore.\n\n\\begin{tabular}{ll}\nA & B\\\\\nC & D\\\\\n\\end{tabular}\n\nAfter.\n\\end{document}\n'

POP = '''() => {
  const e = [...document.body.querySelectorAll(':scope > .pop')].find(e => !e.hidden && e.getClientRects().length);
  if (!e) return null;
  const R = q => { const r = q.getBoundingClientRect(); return { t: r.top, b: r.bottom }; };
  const hit = q => { const r = q.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) return false; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === q || q.contains(t); };
  const sb = document.getElementById('status');
  const h = e.querySelector('.pop-h');
  const tabs = e.querySelector(':scope > .fd-tabs');
  return {
    cls: e.className, d: R(e), st: e.scrollTop,
    sbTop: sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : innerHeight,
    head: R(h), tabs: tabs && R(tabs),
    btns: [...e.lastElementChild.querySelectorAll('button')].filter(b => b.getClientRects().length).map(b => [b.textContent.trim(), hit(b)]),
  };
}'''


def setup(p, W, H, touch=False):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    click_text(page, 'A', 0)
    page.wait_for_timeout(300)
    return b, page, errs


def open_tp(page):
    click_text(page, 'A', 0)
    page.wait_for_timeout(300)
    page.evaluate("() => window.rikuy.runCommand('table-properties')")
    page.wait_for_timeout(900)
    page.evaluate("() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; }")


def scroll_end(page):
    page.evaluate("() => { for (const e of document.body.querySelectorAll(':scope > .pop')) if (!e.hidden) e.scrollTop = e.scrollHeight; }")
    page.wait_for_timeout(300)


def close(page):
    page.keyboard.press('Escape')
    page.wait_for_timeout(300)
    page.evaluate("() => { for (const e of document.body.querySelectorAll(':scope > .pop')) if (!e.hidden) e.querySelector('.pop-x')?.click(); }")
    page.wait_for_timeout(300)


def in_view(s, names=('Cancel', 'OK')):
    got = dict((n, ok) for n, ok in s['btns'])
    return all(got.get(n) for n in names)


def desktop(p, W, H):
    b, page, errs = setup(p, W, H)
    tag = f'{W}x{H}'
    open_tp(page)
    s = page.evaluate(POP)
    check(f'{tag} Table Properties opens with Cancel and OK in view', s and 'tb-props' in s['cls'] and in_view(s), s and s['btns'])
    check(f'{tag} Table Properties stays above the status bar', s and s['d']['b'] <= s['sbTop'] + 1, s and (s['d'], s['sbTop']))
    scroll_end(page)
    s = page.evaluate(POP)
    check(f'{tag} Table Properties scrolled to its end: tabs stay under the title', s['tabs'] and s['tabs']['t'] >= s['head']['b'] - 1, (s['tabs'], s['head']))
    check(f'{tag} Table Properties scrolled to its end: Cancel and OK in view', in_view(s), s['btns'])
    close(page)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def touch_wide(p, W, H):
    b, page, errs = setup(p, W, H, touch=True)
    tag = f'{W}x{H} touch'
    open_tp(page)
    scroll_end(page)
    s = page.evaluate(POP)
    check(f'{tag} Table Properties scrolled to its end: tabs stop under the title row', s['tabs'] and s['tabs']['t'] >= s['head']['b'] - 1, (s['tabs'], s['head']))
    check(f'{tag} Table Properties scrolled to its end: Cancel and OK in view', in_view(s), s['btns'])
    close(page)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def phone(p, W, H):
    b, page, errs = setup(p, W, H, touch=True)
    tag = f'{W}x{H} phone'
    open_tp(page)
    cdp = page.context.new_cdp_session(page)
    s = page.evaluate(POP)
    for _ in range(6):
        if in_view(s):
            break
        x, y0 = W // 2, int(H * 0.75)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y0}]})
        for k in range(1, 11):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y0 - k * 25}]})
            page.wait_for_timeout(16)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        page.wait_for_timeout(700)
        s = page.evaluate(POP)
    check(f'{tag} Table Properties: Cancel and OK reached by scrolling the sheet', in_view(s), (s['st'], s['btns']))
    close(page)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        desktop(p, 1280, 640)
        desktop(p, 1366, 768)
        touch_wide(p, 844, 390)
        touch_wide(p, 1024, 768)
        phone(p, 390, 844)
        phone(p, 360, 640)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
