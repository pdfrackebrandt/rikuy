"""Visual polish: calm section labels and a clear, soft current-heading mark.

Section labels that were set in capitals with wide letter spacing (the Review panel's "Versions",
the Styles pane's group names, the Package Manager's "Loaded Packages" and "Add Package", the
Writing Target's "Word Target" and "Focus Sprint Timer", the prose inspector's headings) now show
in the sentence case they are written in, with normal letter spacing. The snapshot diff's kind
badges ("Modified") do the same and are pills.
In the Outline, the heading the page is at is marked by a soft rounded wash across its whole row,
chevron included, instead of a short bar at the left of its text; the row keeps its size.
Checked on a desktop window (1440x900), in light and dark, and on a tablet (1024x768).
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


NL = chr(10)
DOC = NL.join([
    r'\documentclass{article}', r'\begin{document}',
    r'\section{Introduction}', 'Intro text here.', '',
    r'\subsection{Background}', 'Background text.', '',
    r'\section{Method}', 'We use a method.', '',
    r'\subsection{Data}', 'Data text.', '',
    r'\section{Results}', 'Results text.', r'\end{document}', ''])

STYLE = "(sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length).map((e) => { const c = getComputedStyle(e); return [e.textContent.trim(), c.textTransform, c.letterSpacing]; })"


def calm(page, sel):
    got = page.evaluate(STYLE, sel)
    return got, bool(got) and all(t == 'none' and ls in ('normal', '0px') for _, t, ls in got)


def labels(page, tag):
    page.evaluate("document.querySelector('#b-nav').click()")
    settle(page, 400)
    page.locator('#nt-changes').click()
    settle(page, 600)
    got, ok = calm(page, '#nav-body .ver-h')
    check(f'{tag} Review: the Versions heading is in sentence case, normal spacing', ok and any(t.startswith('Versions') for t, _, _ in got), got)
    page.evaluate("window.rikuy.cmds.run('styles-pane')")
    settle(page, 500)
    got, ok = calm(page, '#stylespane .stp-g')
    check(f'{tag} Styles pane: group labels are in sentence case, normal spacing', ok and any(t == 'Paragraph styles' for t, _, _ in got), got)
    page.evaluate("window.rikuy.cmds.run('styles-pane')")
    page.evaluate("window.rikuy.cmds.run('package-manager')")
    settle(page, 600)
    got, ok = calm(page, '.pkg-sec-hdr')
    check(f'{tag} Package Manager: section labels are in sentence case, normal spacing', ok, got)
    page.keyboard.press('Escape')
    settle(page, 300)
    page.evaluate("window.rikuy.cmds.run('writing-sprint')")
    settle(page, 500)
    got, ok = calm(page, '.ws-lbl')
    check(f'{tag} Writing Target: field labels are in sentence case, normal spacing', ok, got)
    page.keyboard.press('Escape')
    settle(page, 300)
    page.evaluate("window.rikuy.cmds.run('inspect-prose-style')")
    settle(page, 900)
    got, ok = calm(page, '.prose-h')
    check(f'{tag} Prose inspector: section headings are in sentence case, normal spacing', ok, got)
    page.keyboard.press('Escape')
    settle(page, 300)
    page.evaluate("() => { for (const e of document.body.querySelectorAll(':scope > .pop')) if (!e.hidden) e.querySelector('.pop-x')?.click(); }")
    settle(page, 300)


CUR = '''() => {
  const b = document.querySelector('#nv-view .nv-row > .nav-item.cur');
  if (!b) return null;
  const row = b.parentElement, wash = getComputedStyle(b, '::before');
  const others = [...document.querySelectorAll('#nv-view .nv-row > .nav-item:not(.cur)')];
  return { text: b.textContent.trim(), shadow: getComputedStyle(b).boxShadow, bg: getComputedStyle(b).backgroundColor,
    content: wash.content, radius: wash.borderRadius, washBg: wash.backgroundColor,
    rowH: row.getBoundingClientRect().height, itemH: b.getBoundingClientRect().height,
    plain: (() => { b.classList.remove('cur'); const v = [row.getBoundingClientRect().height, b.getBoundingClientRect().height]; b.classList.add('cur'); return v; })(),
    washLeft: wash.left, rows: document.querySelectorAll('#nv-view .nv-row').length };
}'''


def current(page, tag):
    page.locator('#nt-outline').click()
    settle(page, 400)
    page.mouse.move(700, 500)
    page.mouse.wheel(0, 300)
    settle(page, 800)
    s = page.evaluate(CUR)
    ok = (s and s['shadow'] == 'none' and s['content'] not in ('none', 'normal') and s['radius'] == '6px'
          and s['washBg'] not in ('rgba(0, 0, 0, 0)', 'transparent'))
    check(f'{tag} Outline: the heading the page is at has a rounded wash and no left bar ({s and s["text"]})', ok, s)
    check(f'{tag} Outline: the marked row and its button keep the size they have unmarked', s and s['plain'] == [s['rowH'], s['itemH']], s)


def run(p, w, h, dark):
    _, page, errs = open_page(p, w, h, dark=dark)
    settle(page)
    load_doc(page, DOC)
    settle(page, 600)
    tag = f'{w}x{h}' + (' dark' if dark else '')
    labels(page, tag)
    current(page, tag)
    check(f'{tag} no page errors', not errs, errs)
    page.context.close()


def snapshot_badge(p):
    _, page, errs = open_page(p, 1440, 900)
    settle(page)
    load_doc(page, DOC)
    settle(page, 600)
    page.evaluate("window.rikuy.cmds.run('save-draft-snapshot')")
    settle(page, 500)
    page.keyboard.press('Enter')
    settle(page, 600)
    load_doc(page, DOC.replace('We use a method.', 'We use another method entirely.'))
    settle(page, 600)
    page.evaluate("window.rikuy.cmds.run('compare-draft-snapshot')")
    settle(page, 800)
    got = page.evaluate(STYLE, '.snap-badge')
    radii = page.evaluate("[...document.querySelectorAll('.snap-badge')].map((e) => getComputedStyle(e).borderRadius)")
    check('Compare Draft Snapshot: kind badges are in sentence case, normal spacing, and pills',
          got and all(t == 'none' and ls in ('normal', '0px') for _, t, ls in got) and all(r == '999px' for r in radii), (got, radii))
    check('Compare Draft Snapshot: no page errors', not errs, errs)
    page.context.close()


with sync_playwright() as p:
    run(p, 1440, 900, False)
    run(p, 1440, 900, True)
    run(p, 1024, 768, False)
    snapshot_badge(p)

print(f'{sum(results)} passed, {len(results) - sum(results)} failed')
sys.exit(1 if not all(results) else 0)
