"""Dialogs open at their top.

- Paragraph opened with the caret in a table cell, where the paragraph's own fields are off and
  the document's line spacing takes the focus, opens at its top on a touch screen: in landscape
  (844x390), on a tablet (1024x768), in a small touch window (700x600) and on a short phone (360x640).
- Zoom, which focuses the chosen option, opens at its top on a touch screen in landscape.
- Once the dialog is open, Tab still brings the focused field into sight. At 844x390 on touch,
  the whole Paragraph dialog fits, and every control reached with Tab is visible without scrolling.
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
  const a = document.activeElement;
  const r = a.getBoundingClientRect(), q = e.getBoundingClientRect();
  const h = e.querySelector('.pop-h');
  return { st: Math.round(e.scrollTop), focus: (a.getAttribute('aria-label') || a.textContent.trim()).slice(0, 40),
    head: h ? Math.round(h.getBoundingClientRect().top - q.top) : null,
    vis: r.top >= q.top - 1 && r.bottom <= q.bottom + 1 && r.bottom <= innerHeight };
}'''


def close(page):
    page.keyboard.press('Escape')
    page.wait_for_timeout(300)
    page.evaluate("() => { for (const e of document.body.querySelectorAll(':scope > .pop')) if (!e.hidden) e.querySelector('.pop-x')?.click(); }")
    page.wait_for_timeout(300)


def run(p, W, H, touch):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H}' + (' touch' if touch else '')
    click_text(page, 'A', 0)
    page.wait_for_timeout(300)
    page.evaluate("() => window.rikuy.runCommand('paragraph-settings')")
    page.wait_for_timeout(1000)
    s = page.evaluate(POP)
    check(f'{tag} Paragraph from a table cell opens at its top', s and s['st'] == 0, s)
    check(f'{tag} Paragraph from a table cell shows its title at its top', s and s['head'] is not None and s['head'] < 20, s)
    # Tab moves on from the opening focus; the field it lands on is brought into sight
    if touch and W == 844 and H == 390:
        # At this size the whole Paragraph dialog fits, so Tab should move through the controls
        # without scrolling, and each focused control must remain visible and uncovered.
        moves = []
        for _ in range(4):
            page.evaluate("() => { window.__previousFocus = document.activeElement; }")
            page.keyboard.press('Tab')
            page.wait_for_timeout(250)
            t = page.evaluate("""() => {
              const e = document.querySelector('.pop.pop-pd');
              const a = document.activeElement;
              if (!e || !a) return null;
              const r = a.getBoundingClientRect(), q = e.getBoundingClientRect();
              const h = e.querySelector('.pop-h').getBoundingClientRect();
              const footer = e.lastElementChild;
              const f = footer.getBoundingClientRect();
              const points = [[r.left + r.width / 2, r.top + r.height / 2],
                              [r.left + 3, r.top + 3], [r.right - 3, r.bottom - 3]];
              const hit = points.every(([x, y]) => { const el = document.elementFromPoint(x, y); return el && (el === a || a.contains(el)); });
              return { focus: a.id || a.getAttribute('aria-label') || a.textContent.trim(),
                moved: a !== window.__previousFocus, inside: e.contains(a),
                fits: e.scrollHeight <= e.clientHeight + 1 && e.scrollTop === 0,
                vis: r.width > 0 && r.height > 0 && r.left >= q.left - 1 && r.right <= q.right + 1 &&
                  r.top >= h.bottom - 1 && r.bottom <= (footer.contains(a) ? q.bottom : f.top) + 1 &&
                  r.bottom <= innerHeight && hit };
            }""")
            moves.append(t)
        t = moves
        seen = len(moves) == 4 and all(m and m['moved'] and m['inside'] and m['fits'] and m['vis'] for m in moves)
    else:
        seen = False
        for _ in range(4):
            page.keyboard.press('Tab')
            page.wait_for_timeout(250)
            t = page.evaluate(POP)
            if t and t['st'] > 0 and t['vis']:
                seen = True
                break
    check(f'{tag} Paragraph: Tab still brings the focused field into sight', seen, t)
    close(page)
    if touch:
        click_text(page, 'After.', 0)
        page.wait_for_timeout(300)
        page.evaluate("() => window.rikuy.runCommand('zoom-dialog')")
        page.wait_for_timeout(1000)
        z = page.evaluate(POP)
        check(f'{tag} Zoom opens at its top', z and z['st'] == 0, z)
        close(page)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run(p, 844, 390, True)
        run(p, 844, 399, True)
        run(p, 1024, 768, True)
        run(p, 700, 600, True)
        run(p, 360, 640, True)
        run(p, 1280, 640, False)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
