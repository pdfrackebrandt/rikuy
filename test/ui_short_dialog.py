"""Dialogs taller than a short window.

- On a desktop window (1280x640, 1366x768) a dialog stays above the status bar.
- The Paragraph dialog keeps its tabs and its Tabs, Cancel and OK buttons in view, also when
  its content is scrolled to the end, and it opens at its top, also in Learn Rikuy, where the
  paragraph's own fields are off and the document's line spacing takes the focus.
- On a touch screen at least 640 px wide (a tablet, a phone on its side), the Paragraph tabs
  stop under the taller title row when the dialog is scrolled.
- On a phone the Paragraph sheet's buttons can be reached by scrolling the sheet.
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


PLAIN = '\\documentclass{article}\n\\begin{document}\nFirst paragraph here with words.\n\nSecond paragraph of the text.\n\nThird one.\n\\end{document}\n'

POP = '''() => {
  const e = [...document.body.querySelectorAll(':scope > .pop')].find(e => !e.hidden && e.getClientRects().length);
  if (!e) return null;
  const R = q => { const r = q.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const hit = q => { const r = q.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) return false; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === q || q.contains(t); };
  const sb = document.getElementById('status');
  const h = e.querySelector('.pop-h');
  const tabs = e.querySelector(':scope > .pd-tabs');
  const btns = [...e.lastElementChild.querySelectorAll('button')].filter(b => b.getClientRects().length);
  return {
    cls: e.className, d: R(e), st: e.scrollTop,
    sbTop: sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : innerHeight,
    head: h && R(h), tabs: tabs && R(tabs),
    btns: btns.map(b => [b.textContent.trim(), hit(b)]),
    x: (() => { const x = h && h.querySelector('.pop-x'); return x ? hit(x) : null; })(),
  };
}'''


def close(page):
    page.keyboard.press('Escape')
    page.wait_for_timeout(300)
    page.evaluate("() => { for (const e of document.body.querySelectorAll(':scope > .pop')) if (!e.hidden) e.querySelector('.pop-x')?.click(); }")
    page.wait_for_timeout(300)


def open_cmd(page, cmd):
    page.evaluate(f"() => window.rikuy.runCommand('{cmd}')")
    page.wait_for_timeout(900)
    page.evaluate("() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; }")


def scroll_end(page):
    page.evaluate("() => { for (const e of document.body.querySelectorAll(':scope > .pop')) if (!e.hidden) e.scrollTop = e.scrollHeight; }")
    page.wait_for_timeout(300)


def tour(page):
    page.evaluate("() => window.rikuy.openTour()")
    page.wait_for_timeout(1500)
    settle(page)


def buttons_in_view(s, names):
    got = dict((n, ok) for n, ok in s['btns'])
    return all(got.get(n) for n in names)


def desktop(p, W, H):
    b, page, errs = open_page(p, width=W, height=H)
    settle(page)
    tour(page)
    tag = f'{W}x{H}'
    for cmd in ['paragraph-settings', 'word-count', 'font-dialog', 'page-setup']:
        open_cmd(page, cmd)
        s = page.evaluate(POP)
        check(f'{tag} {cmd}: the dialog stays above the status bar', s and s['d']['b'] <= s['sbTop'] + 1, s and (s['d'], s['sbTop']))
        close(page)
    # Learn Rikuy: the paragraph's own fields are off, the document's line spacing has the focus
    open_cmd(page, 'paragraph-settings')
    s = page.evaluate(POP)
    check(f'{tag} Paragraph in Learn Rikuy opens at its top', s['st'] == 0, s['st'])
    check(f'{tag} Paragraph: Tabs, Cancel and OK in view when it opens', buttons_in_view(s, ['Tabs\u2026', 'Cancel', 'OK']), s['btns'])
    scroll_end(page)
    s = page.evaluate(POP)
    check(f'{tag} Paragraph scrolled to its end: tabs stay under the title', s['tabs'] and s['tabs']['t'] >= s['head']['b'] - 1, (s['tabs'], s['head']))
    check(f'{tag} Paragraph scrolled to its end: Tabs, Cancel and OK in view', buttons_in_view(s, ['Tabs\u2026', 'Cancel', 'OK']), s['btns'])
    check(f'{tag} Paragraph scrolled to its end: above the status bar', s['d']['b'] <= s['sbTop'] + 1, (s['d'], s['sbTop']))
    close(page)
    # an ordinary document: the Alignment list has the focus
    load_doc(page, PLAIN)
    settle(page)
    click_text(page, 'Second', 3)
    page.wait_for_timeout(300)
    open_cmd(page, 'paragraph-settings')
    s = page.evaluate(POP)
    check(f'{tag} Paragraph in a document opens at its top', s['st'] == 0, s['st'])
    check(f'{tag} Paragraph in a document: Tabs, Cancel and OK in view', buttons_in_view(s, ['Tabs\u2026', 'Cancel', 'OK']), s['btns'])
    close(page)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def touch_wide(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page)
    tour(page)
    tag = f'{W}x{H} touch'
    open_cmd(page, 'paragraph-settings')
    scroll_end(page)
    s = page.evaluate(POP)
    check(f'{tag} Paragraph scrolled to its end: tabs stop under the title row', s['tabs'] and s['tabs']['t'] >= s['head']['b'] - 1, (s['tabs'], s['head']))
    check(f'{tag} Paragraph scrolled to its end: the close button is not covered by the tabs', s['x'] is True, s['x'])
    check(f'{tag} Paragraph scrolled to its end: Tabs, Cancel and OK in view', buttons_in_view(s, ['Tabs\u2026', 'Cancel', 'OK']), s['btns'])
    check(f'{tag} Paragraph: above the status bar', s['d']['b'] <= s['sbTop'] + 1, (s['d'], s['sbTop']))
    close(page)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def phone(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page)
    tour(page)
    tag = f'{W}x{H} phone'
    open_cmd(page, 'paragraph-settings')
    cdp = page.context.new_cdp_session(page)
    s = page.evaluate(POP)
    for _ in range(5):
        if buttons_in_view(s, ['Cancel', 'OK']):
            break
        x, y0 = W // 2, int(H * 0.75)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y0}]})
        for k in range(1, 11):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y0 - k * 25}]})
            page.wait_for_timeout(16)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        page.wait_for_timeout(700)
        s = page.evaluate(POP)
    check(f'{tag} Paragraph: Cancel and OK reached by scrolling the sheet', buttons_in_view(s, ['Cancel', 'OK']), (s['st'], s['btns']))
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
