"""Import CSV / TSV as LaTeX Table: the preview hint on a phone.

- Before any rows are pasted, the preview shows "% Paste CSV or TSV rows above to preview LaTeX
  output". On a phone (390x844, 360x640, and 390x844 in Web Layout) that sentence wraps, so all
  of it is inside the preview instead of being cut off at the right edge.
- Once rows are pasted, the LaTeX preview keeps its lines as they are (white-space: pre), and
  clearing the rows brings the wrapped hint back.
- A wider window (844x390 touch landscape, 1280x640) still shows the hint on one line.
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
HINT = '% Paste CSV or TSV rows above to preview LaTeX output'
ROWS = 'Item,Count,Price\nApples,12,$3.50\nOranges,8,$4.25'

PRE = '''() => {
  const q = document.getElementById('tio-preview');
  if (!q) return null;
  const r = q.getBoundingClientRect();
  const cs = getComputedStyle(q);
  const rng = document.createRange();
  rng.selectNodeContents(q);
  const rects = [...rng.getClientRects()];
  const right = Math.max(...rects.map(x => x.right));
  const left = Math.min(...rects.map(x => x.left));
  const lines = new Set(rects.map(x => Math.round(x.top))).size;
  return {
    txt: q.textContent, hint: q.classList.contains('tio-preview-hint'), ws: cs.whiteSpace,
    sw: q.scrollWidth, cw: q.clientWidth,
    textRight: Math.round(right), textLeft: Math.round(left),
    innerRight: Math.round(r.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight)),
    innerLeft: Math.round(r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft)),
    lines,
  };
}'''


def setup(p, W, H, touch, web=False):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    if web:
        page.evaluate("() => window.rikuy.runCommand('web-layout')")
        page.wait_for_timeout(800)
    click_text(page, 'After.', 0)
    page.wait_for_timeout(300)
    page.evaluate("() => window.rikuy.runCommand('import-csv-table')")
    page.wait_for_timeout(900)
    return b, page, errs


def fits(s):
    return s['sw'] <= s['cw'] + 1 and s['textRight'] <= s['innerRight'] + 1 and s['textLeft'] >= s['innerLeft'] - 1


def phone(p, W, H, web=False):
    b, page, errs = setup(p, W, H, True, web)
    tag = f'{W}x{H}' + (' web' if web else '') + ' phone'
    s = page.evaluate(PRE)
    check(f'{tag} the preview shows the hint before rows are pasted', s and s['txt'] == HINT, s)
    check(f'{tag} the hint fits inside the preview, not cut off at the right edge', s and fits(s), s)
    check(f'{tag} the hint wraps onto more than one line', s and s['lines'] >= 2, s and s['lines'])
    page.fill('.tio-input', ROWS)
    page.wait_for_timeout(500)
    s = page.evaluate(PRE)
    check(f'{tag} pasted rows: the preview shows the LaTeX table', s and s['txt'].startswith('\\begin{tabular}'), s and s['txt'][:40])
    check(f'{tag} pasted rows: the LaTeX preview keeps its lines as they are', s and s['ws'] == 'pre' and not s['hint'], s and (s['ws'], s['hint']))
    page.fill('.tio-input', '')
    page.wait_for_timeout(500)
    s = page.evaluate(PRE)
    check(f'{tag} cleared rows: the wrapped hint is back and fits', s and s['txt'] == HINT and fits(s), s)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def wide(p, W, H, touch):
    b, page, errs = setup(p, W, H, touch)
    tag = f'{W}x{H}' + (' touch' if touch else '')
    s = page.evaluate(PRE)
    check(f'{tag} the hint fits on one line', s and s['txt'] == HINT and fits(s) and s['lines'] == 1, s)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        phone(p, 390, 844)
        phone(p, 390, 844, web=True)
        phone(p, 360, 640)
        wide(p, 844, 390, True)
        wide(p, 1280, 640, False)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
