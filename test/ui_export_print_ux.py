"""Save As, Export, Download, Print's PDF pane and the Problems list.

- Problems: a long unbroken word of a TeX error (a long command name) or a long file name in the
  place line wraps inside the panel, and the panel does not scroll sideways (1440x900, 1024x768,
  dark mode, 844x390 touch landscape, 390x844 phone).
- Export as on a portrait phone (390x844, 360x740) ends above the status bar, and its last item,
  Plain text (.txt), is wholly above it.
- The phone's Download list (PDF, Word, LaTeX) ends above the status bar, and LaTeX is wholly
  above it.
- Export as on a touch screen in landscape (844x390): the menu's bottom edge does not cut through
  an item, and Plain text (.txt) is wholly in view once the menu is scrolled to its end.
- A desktop window (1440x900) and a 932x430 touch landscape keep Export as as it was: every item
  in view, above the status bar.
- The PDF pane's line of errors and warnings, which opens Problems, is at least 44 px tall on a
  touch screen.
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


DOC = r'''\documentclass{article}
\begin{document}
\section{Intro}
See \ref{missinglabel}.
\end{document}
'''

TEX = """() => { const g = window.rikuy; g.texIssues = [
  {sev:'error', f:'main.tex', p: 60, line: 6, msg: 'Undefined control sequence \\\\verylongcommandnamethatdoesnotexistanywhereinthedocumentandkeepsgoingonandon', tex: true},
  {sev:'error', f:'chapters/appendix_with_a_very_long_file_name_for_supplementary_material.tex', p: 0, line: 123, msg: 'Missing $ inserted.', tex: true},
  {sev:'warn', f:'main.tex', p: 10, line: 2, msg: 'Overfull \\\\hbox (12.3pt too wide) in paragraph at lines 2--3', tex: true}];
  g.refreshNav(); }"""

PROBS = """() => { const nb = document.getElementById('nav-body'), n = document.getElementById('nav');
  const right = nb.getBoundingClientRect().right;
  const rows = [...nb.querySelectorAll('.prob')];
  const out = [...nb.querySelectorAll('.prob > span')].filter(s => s.getBoundingClientRect().right > right - 2).map(s => s.textContent.slice(0, 40));
  return { rows: rows.length, past: out, bodySide: nb.scrollWidth - nb.clientWidth, navSide: n.scrollWidth - n.clientWidth,
    short: rows.filter(b => b.getBoundingClientRect().height < 24).length }; }"""

MENU = """() => { const e = [...document.body.querySelectorAll(':scope > .pop')].find(e => !e.hidden && e.getClientRects().length);
  if (!e) return null;
  const r = e.getBoundingClientRect(), sb = document.getElementById('status').getBoundingClientRect();
  const cs = getComputedStyle(e);
  const edge = Math.min(r.bottom, sb.top) - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom);
  const items = [...e.querySelectorAll('.nav-act')].filter(k => k.getClientRects().length);
  const cut = items.filter(k => { const q = k.getBoundingClientRect(); return q.top < edge - 1 && q.bottom > edge + 1; }).map(k => k.textContent.trim());
  const top0 = e.scrollTop;
  e.scrollTop = e.scrollHeight;
  const last = items[items.length - 1], lr = last.getBoundingClientRect();
  const edge2 = Math.min(e.getBoundingClientRect().bottom, sb.top) - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom);
  const res = { label: e.getAttribute('aria-label') || e.textContent.trim().slice(0, 12), bot: Math.round(r.bottom), sb: Math.round(sb.top),
    cut, n: items.length, last: last.textContent.trim(), lastWhole: lr.bottom <= edge2 + 1 && lr.top >= r.top - 1,
    allIn: items.every(k => { const q = k.getBoundingClientRect(); return q.bottom <= edge2 + 1; }) };
  e.scrollTop = top0;
  return res; }"""


def problems(p, W, H, touch, dark, tag):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, dark=dark)
    settle(page)
    load_doc(page, DOC)
    settle(page)
    page.evaluate(TEX)
    if touch:
        page.click('#b-nav')
        page.wait_for_timeout(400)
        page.click('#nt-problems')
    else:
        page.evaluate("() => window.rikuy.toggleNav(true, 'problems')")
    page.wait_for_timeout(700)
    s = page.evaluate(PROBS)
    check(f'{tag} Problems lists the TeX errors', s['rows'] >= 3, s)
    check(f'{tag} long error words and file names stay inside the Problems panel', not s['past'], s)
    check(f'{tag} the Problems panel does not scroll sideways', s['bodySide'] <= 1 and s['navSide'] <= 3, s)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def menus(p, W, H, touch, tag, phone):
    b, page, errs = open_page(p, width=W, height=H, touch=touch)
    settle(page)
    load_doc(page, DOC)
    settle(page)
    page.evaluate("() => window.rikuy.selectTab('file')")
    page.wait_for_timeout(600)
    page.evaluate("() => window.rikuy.runCommand('export-as')")
    page.wait_for_timeout(600)
    s = page.evaluate(MENU)
    check(f'{tag} Export as opens with its seven formats', s and s['n'] == 7, s)
    if s:
        check(f'{tag} Export as ends above the status bar', s['bot'] <= s['sb'] + 1, s)
        check(f'{tag} Export as does not cut through an item at its bottom edge', not s['cut'], s)
        check(f'{tag} Export as: Plain text (.txt) is wholly in view, or once scrolled to', s['lastWhole'], s)
        if not phone and tag != '844x390 touch':
            check(f'{tag} Export as shows every format without scrolling', s['allIn'], s)
    page.keyboard.press('Escape')
    page.wait_for_timeout(300)
    page.evaluate("() => window.rikuy.selectTab('home')")
    page.wait_for_timeout(400)
    if phone:
        page.evaluate("() => window.rikuy.runCommand('download-menu')")
        page.wait_for_timeout(600)
        d = page.evaluate(MENU)
        check(f'{tag} Download opens with PDF, Word and LaTeX', d and d['n'] == 3, d)
        if d:
            check(f'{tag} Download ends above the status bar', d['bot'] <= d['sb'] + 1, d)
            check(f'{tag} Download: LaTeX is wholly above the status bar', d['lastWhole'], d)
        page.keyboard.press('Escape')
        page.wait_for_timeout(300)
    if touch:
        page.evaluate("() => window.rikuy.togglePdf(true)")
        page.wait_for_timeout(1000)
        page.evaluate("""() => { const msg = document.getElementById('pdf-msg'); msg.hidden = false; msg.innerHTML = '<b>1 error</b>, 1 warning from pdfLaTeX. Show them'; }""")
        page.wait_for_timeout(200)
        h = page.evaluate("() => document.getElementById('pdf-msg').getBoundingClientRect().height")
        check(f'{tag} the PDF pane line of errors is at least 44 px tall', h >= 44, h)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        problems(p, 1440, 900, False, False, '1440x900')
        problems(p, 1024, 768, False, False, '1024x768')
        problems(p, 1440, 900, False, True, '1440x900 dark')
        problems(p, 844, 390, True, False, '844x390 touch')
        problems(p, 390, 844, True, False, '390x844 phone')
        menus(p, 390, 844, True, '390x844 phone', True)
        menus(p, 360, 740, True, '360x740 phone', True)
        menus(p, 844, 390, True, '844x390 touch', False)
        menus(p, 932, 430, True, '932x430 touch', False)
        menus(p, 1440, 900, False, '1440x900', False)
    n = sum(results)
    print(f'{n}/{len(results)} passed')
    sys.exit(0 if n == len(results) else 1)


main()
