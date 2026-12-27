"""Word Count on a touch screen in landscape: the Lines row.

On a touch screen in landscape at 844x390, Word Count opened with its pinned Copy Stats and Close
over the Lines row, so Lines was cut off until the dialog was scrolled. In shorter landscape
windows (667x375, 740x360) Lines was hidden completely.
- The statistics rows are a little tighter on a touch screen in landscape up to 440 px tall, and
  tighter still under 370 px, so Lines is wholly in view above the buttons when Word Count opens.
- Word Count still opens at its top, with its title, Pages and Words in view.
- A 700x600 touch window, a desktop window (1280x640) and a phone (390x844) keep their usual rows.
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

G = '''() => {
  const e = document.querySelector('.pop.rv-count');
  if (!e) return null;
  const q = e.getBoundingClientRect();
  const h = e.querySelector('.pop-h').getBoundingClientRect();
  const rowOf = (label) => [...e.querySelectorAll('tr')].find(t => t.querySelector('th') && t.querySelector('th').textContent.trim() === label);
  const textBox = (el) => {
    const rg = document.createRange(); rg.selectNodeContents(el);
    const r = rg.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right };
  };
  const hit = (x, y) => document.elementFromPoint(x, y);
  const shown = (label) => {
    const tr = rowOf(label); if (!tr) return false;
    const th = tr.querySelector('th'), td = tr.querySelector('td');
    return [th, td].every(c => { const b = textBox(c); const t = hit((b.l + b.r) / 2, b.b - 1.5); return t === c || c.contains(t); })
      && [th, td].every(c => { const b = textBox(c); const t = hit((b.l + b.r) / 2, b.t + 1.5); return t === c || c.contains(t); });
  };
  const btns = [...e.querySelectorAll('.pop-row button')].filter(b => b.getClientRects().length);
  const btnShown = (b) => { const r = b.getBoundingClientRect(); const t = hit(r.left + r.width / 2, r.top + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && (t === b || b.contains(t)); };
  return { st: Math.round(e.scrollTop), titleShown: h.top >= q.top - 1,
    pages: shown('Pages'), words: shown('Words'), lines: shown('Lines'),
    linesText: (() => { const tr = rowOf('Lines'); const b = textBox(tr.querySelector('th')); return [Math.round(b.t), Math.round(b.b)]; })(),
    btnTop: Math.round(Math.min(...btns.map(b => b.getBoundingClientRect().top))),
    btns: btns.map(b => [b.textContent.trim(), btnShown(b)]),
    pad: getComputedStyle(e.querySelector('.rv-stats td')).paddingTop };
}'''


def run(p, W, H, touch, usual=False):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H}' + (' touch' if touch else '')
    click_text(page, 'After.', 0)
    page.wait_for_timeout(300)
    page.evaluate("() => window.rikuy.runCommand('word-count')")
    page.wait_for_timeout(1000)
    s = page.evaluate(G)
    check(f'{tag} Word Count opens at its top', s and s['st'] == 0, s)
    check(f'{tag} Word Count shows its title, Pages and Words', s and s['titleShown'] and s['pages'] and s['words'], s)
    check(f'{tag} Word Count opens with its Lines row wholly in view, clear of Copy Stats and Close', s and s['lines'], s)
    if usual:
        check(f'{tag} Word Count keeps its usual row spacing', s and s['pad'] == '3px', s)
    got = dict((n, ok) for n, ok in (s['btns'] if s else []))
    check(f'{tag} Word Count opens with Copy Stats and Close in view', bool(got.get('Copy Stats')) and bool(got.get('Close')), s and s['btns'])
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run(p, 844, 390, True)
        run(p, 932, 430, True)
        run(p, 667, 375, True)
        run(p, 740, 360, True)
        run(p, 700, 600, True, usual=True)
        run(p, 1280, 640, False, usual=True)
        run(p, 390, 844, True, usual=True)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
