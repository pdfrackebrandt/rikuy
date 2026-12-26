"""Import CSV / TSV as LaTeX Table in a short window.

- On a touch screen in landscape (844x390, 932x430) the dialog stays above the status bar, and
  its Insert Table and Cancel are in view when it opens.
- Scrolled to its end, its title and its Insert Table and Cancel stay in view, and the LaTeX
  preview keeps its height instead of being squeezed flat.
- A desktop window (1280x640) still shows the whole dialog.
- On a phone the sheet's Insert Table and Cancel can be reached by scrolling the sheet.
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


DOC = '\\documentclass{article}\n\\begin{document}\nBefore.\n\nAfter.\n\\end{document}\n'

POP = '''() => {
  const e = [...document.body.querySelectorAll(':scope > .pop')].find(e => !e.hidden && e.getClientRects().length);
  if (!e) return null;
  const R = q => { const r = q.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
  const hit = q => { const r = q.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) return false; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === q || q.contains(t); };
  const sb = document.getElementById('status');
  const h = e.querySelector('.pop-h');
  const pre = e.querySelector('.tio-preview');
  return {
    cls: e.className, d: R(e), st: Math.round(e.scrollTop),
    sbTop: Math.round(sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : innerHeight),
    head: R(h), headShown: hit(h.querySelector('span') || h),
    preview: pre && R(pre),
    btns: [...e.querySelectorAll('.tio-acts button')].filter(b => b.getClientRects().length).map(b => [b.textContent.trim(), hit(b)]),
  };
}'''


def setup(p, W, H, touch=False):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    click_text(page, 'After.', 0)
    page.wait_for_timeout(300)
    page.evaluate("() => window.rikuy.runCommand('import-csv-table')")
    page.wait_for_timeout(900)
    page.evaluate("() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; }")
    return b, page, errs


def scroll_end(page):
    page.evaluate("() => { for (const e of document.body.querySelectorAll(':scope > .pop')) if (!e.hidden) e.scrollTop = e.scrollHeight; }")
    page.wait_for_timeout(300)


def in_view(s):
    got = dict((n, ok) for n, ok in s['btns'])
    return bool(got.get('Insert Table')) and bool(got.get('Cancel'))


def wide(p, W, H, touch):
    b, page, errs = setup(p, W, H, touch)
    tag = f'{W}x{H}' + (' touch' if touch else '')
    s = page.evaluate(POP)
    check(f'{tag} Import CSV opens with Insert Table and Cancel in view', s and 'pop-tableio' in s['cls'] and in_view(s), s and s['btns'])
    check(f'{tag} Import CSV stays above the status bar', s and s['d']['b'] <= s['sbTop'] + 1, s and (s['d'], s['sbTop']))
    scroll_end(page)
    s = page.evaluate(POP)
    check(f'{tag} Import CSV scrolled to its end: its title stays in view', s['headShown'] and s['head']['t'] >= s['d']['t'] - 1, (s['head'], s['d']))
    check(f'{tag} Import CSV scrolled to its end: Insert Table and Cancel in view', in_view(s), s['btns'])
    check(f'{tag} Import CSV scrolled to its end: the preview keeps its height', s['preview'] and s['preview']['h'] >= 24, s['preview'])
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def phone(p, W, H):
    b, page, errs = setup(p, W, H, True)
    tag = f'{W}x{H} phone'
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
    check(f'{tag} Import CSV: Insert Table and Cancel reached by scrolling the sheet', in_view(s), (s['st'], s['btns']))
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        wide(p, 844, 390, True)
        wide(p, 932, 430, True)
        wide(p, 1280, 640, False)
        phone(p, 390, 844)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
