"""Navigation panel: the Git tab is not under Close, and Files shows "New file" whole.

- On a desktop window wider than 860 px, on the Outline and Problems tabs, the panel is 280 px
  wide. The tab row was 9 px wider than that, so the sticky Close button lay over the right part
  of the Git tab: a click there closed the panel instead of opening Git. Git now ends before
  Close, and a click on the right part of Git opens Git (1440x900, 1024x768, dark mode too).
- On a window up to 860 px wide (390x844 phone, 844x390 touch landscape, 800x600), the phone rule
  that makes title-bar buttons 32 px squares squeezed the Files tab's "New file" button, and its
  label ran out past both sides and was cut at the panel's left edge ("ew fi"). The button now
  holds its whole label, and is 44 px tall on a touch screen.
- A desktop window keeps "New file" as it was, and a phone's tab row keeps Git clear of Close.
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


long='A very long heading title that goes on and on about the methodology, the experimental setup and the evaluation of everything in great detail'
secs=''
for i in range(12):
    secs += f'\\section{{{long if i==2 else "Section number "+str(i)}}}\nText of section {i}.\n\n'
    if i%3==0:
        secs += '\\subsection{Subsection with a moderately long name here}\nMore text.\n\n\\subsubsection{Deep level three heading}\nDeep text.\n\n\\paragraph{Paragraph level heading}\nPara text.\n\n'
DOC='\\documentclass{article}\n\\title{Audit}\n\\begin{document}\n\\maketitle\n'+secs+'\\end{document}\n'

TABS = '''() => {
  const t = document.querySelector('.nav-tabs');
  const g = document.getElementById('nt-git').getBoundingClientRect();
  const c = document.getElementById('nav-close').getBoundingClientRect();
  const hits = [0.5, 0.8, 0.95].map(f => { const e = document.elementFromPoint(g.left + g.width * f, g.top + g.height / 2); return e ? (e.closest('button') || e).id : null; });
  const cut = [...document.querySelectorAll('#nav .nav-tab')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.textContent.trim());
  return { sw: t.scrollWidth, cw: t.clientWidth, gitR: Math.round(g.right), closeL: Math.round(c.left), hits,
    click: [g.left + g.width * 0.9, g.top + g.height / 2], cut, navW: Math.round(document.getElementById('nav').getBoundingClientRect().width) };
}'''

NEW = '''() => {
  const b = [...document.querySelectorAll('#nav button')].find(x => x.textContent.trim() === 'New file');
  if (!b || !b.getClientRects().length) return null;
  const r = b.getBoundingClientRect();
  const rg = document.createRange(); rg.selectNodeContents(b); const t = rg.getBoundingClientRect();
  const nav = document.getElementById('nav').getBoundingClientRect();
  return { l: r.left, r: r.right, w: Math.round(r.width), h: Math.round(r.height), tl: t.left, tr: t.right, navL: nav.left };
}'''


def open_nav(page):
    page.keyboard.press('Control+Shift+O')
    page.wait_for_timeout(800)
    if not page.evaluate("() => document.body.classList.contains('nav-on')"):
        page.evaluate("() => document.getElementById('b-nav').click()")
        page.wait_for_timeout(800)


def run(p, W, H, touch=False, dark=False):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, dark=dark, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H}' + (' touch' if touch else '') + (' dark' if dark else '')
    open_nav(page)
    for top in ['Outline', 'Problems']:
        if not page.evaluate("() => document.body.classList.contains('nav-on')"):
            open_nav(page)
        page.locator('#nav .nav-tab', has_text=top).first.click()
        page.wait_for_timeout(500)
        s = page.evaluate(TABS)
        check(f'{tag} {top}: the Git tab ends before the Close button', s['gitR'] <= s['closeL'] + 0.5, s)
        check(f'{tag} {top}: clicks across the Git tab land on Git', all(h == 'nt-git' for h in s['hits']), s)
        check(f'{tag} {top}: no panel tab label is cut', not s['cut'], s)
        page.mouse.click(*s['click'])
        page.wait_for_timeout(500)
        st = page.evaluate("() => [document.body.classList.contains('nav-on'), document.getElementById('nt-git').getAttribute('aria-selected')]")
        check(f'{tag} {top}: a click on the right part of Git keeps the panel open and opens Git', st == [True, 'true'], st)
    if not page.evaluate("() => document.body.classList.contains('nav-on')"):
        open_nav(page)
    page.locator('#nav .nav-tab', has_text='Outline').first.click()
    page.wait_for_timeout(400)
    page.locator('#nav .nv-tab', has_text='Files').first.click()
    page.wait_for_timeout(700)
    n = page.evaluate(NEW)
    check(f'{tag} Files: the "New file" button is shown', n is not None, n)
    if n:
        check(f'{tag} Files: "New file" holds its whole label', n['tl'] >= n['l'] - 0.5 and n['tr'] <= n['r'] + 0.5 and n['tl'] >= n['navL'] - 0.5, n)
        if touch:
            check(f'{tag} Files: "New file" is at least 44 px tall', n['h'] >= 44, n)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run(p, 1440, 900)
        run(p, 1024, 768)
        run(p, 1440, 900, dark=True)
        run(p, 844, 390, touch=True)
        run(p, 390, 844, touch=True)
        run(p, 800, 600)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
