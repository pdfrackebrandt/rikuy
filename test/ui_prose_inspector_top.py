"""The prose inspector opens at the top of its list.

On a touch screen in landscape (844x390), the prose inspector opened with its list scrolled down
about 18 px: the selected row, below the section headings, was scrolled into view as the inspector
opened, so the first heading "Duplicate adjacent words" was just above the visible list.
- The list now opens at its top, with its first heading in view.
- Arrow keys still bring the selected row into view.
- Other sizes (932x430 and 700x600 touch, 1280x640 desktop, 390x844 phone) still open it at the top.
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
    r'\documentclass{article}', r'\begin{document}', 'Before.', '',
    r'\begin{tabular}{ll}', r'A & B\\', r'C & D\\', r'\end{tabular}', '',
    'After.', r'\end{document}', ''])
LONG = NL.join([
    r'\documentclass{article}', r'\begin{document}', 'The the cat sat.', '']
    + [x for i in range(6) for x in (
        'Sentence %d has the same words again and again in a row that goes on for a while, with more words added here, '
        'and still more words added there, and yet more words to push it past forty words in total for sure now.' % i, '')]
    + [r'\begin{tabular}{ll}', r'A & B\\', r'C & D\\', r'\end{tabular}', '', 'After.', r'\end{document}', ''])

G = '''() => {
  const l = document.querySelector('.pop-prose .prose-list');
  if (!l) return null;
  const lr = l.getBoundingClientRect();
  const h = l.firstElementChild;
  const hr = h.getBoundingClientRect();
  const on = l.querySelector('.prose-row.on');
  const r = on && on.getBoundingClientRect();
  return { st: Math.round(l.scrollTop), first: h.textContent.trim(),
    firstVis: hr.top >= lr.top - 1 && hr.bottom <= lr.bottom + 1,
    on: on && on.textContent.trim().slice(0, 30),
    onVis: r ? (r.top >= lr.top - 1 && r.bottom <= lr.bottom + 1) : null };
}'''


def close(page):
    page.keyboard.press('Escape')
    page.wait_for_timeout(300)
    page.evaluate("() => { for (const e of document.body.querySelectorAll(':scope > .pop')) if (!e.hidden) e.querySelector('.pop-x')?.click(); }")
    page.wait_for_timeout(300)


def run(p, W, H, touch, keys=False):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H}' + (' touch' if touch else '')
    click_text(page, 'After.', 0)
    page.wait_for_timeout(300)
    page.evaluate("() => window.rikuy.runCommand('inspect-prose-style')")
    page.wait_for_timeout(1000)
    s = page.evaluate(G)
    check(f'{tag} prose inspector opens at the top of its list', s and s['st'] == 0, s)
    check(f'{tag} prose inspector shows its first heading', s and s['first'].startswith('Duplicate adjacent words') and s['firstVis'], s)
    close(page)
    if keys:
        load_doc(page, LONG)
        settle(page)
        page.evaluate("() => window.rikuy.runCommand('inspect-prose-style')")
        page.wait_for_timeout(1000)
        moved = True
        last = None
        for _ in range(6):
            page.keyboard.press('ArrowDown')
            page.wait_for_timeout(200)
            last = page.evaluate(G)
            moved = moved and last['onVis']
        check(f'{tag} prose inspector: ArrowDown keeps the selected row in view', moved and last['st'] > 0, last)
        page.keyboard.press('ArrowUp')
        page.wait_for_timeout(200)
        u = page.evaluate(G)
        check(f'{tag} prose inspector: ArrowUp keeps the selected row in view', u['onVis'], u)
        close(page)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run(p, 844, 390, True, keys=True)
        run(p, 932, 430, True)
        run(p, 700, 600, True)
        run(p, 1280, 640, False)
        run(p, 390, 844, True)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
