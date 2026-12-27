"""Import CSV / TSV as LaTeX Table on a touch screen in landscape: the Delimiter row.

- On a touch screen in landscape at 844x390, Import CSV / TSV opened with its pinned Insert Table
  and Cancel over the Delimiter row, so the row was hidden until the dialog was scrolled. The
  paste box now gives up some of its height there, and the Delimiter row is in view on open.
- The paste box keeps at least three lines of its text.
- At 932x430 touch the Delimiter drop-down was in view, but its bottom edge was cut off by the
  pinned buttons. It is now wholly above them.
- 700x600 touch, a 1280x640 desktop window and a 390x844 phone still show the Delimiter row on
  open, with the paste box at its usual height.
- Insert Table and Cancel stay in view, and the dialog stays above the status bar.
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
  const e = document.querySelector('.pop.pop-tableio');
  if (!e) return null;
  const R = q => { const r = q.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
  const hit = q => { const r = q.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) return false; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === q || q.contains(t); };
  const sb = document.getElementById('status');
  const ta = e.querySelector('.tio-input');
  const cs = getComputedStyle(ta);
  const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
  const lab = [...e.querySelectorAll('.tio-controls .tio-lab')].find(l => /^\\s*Delimiter/.test(l.textContent));
  const sel = lab && lab.querySelector('select');
  const acts = e.querySelector('.tio-acts');
  return {
    st: Math.round(e.scrollTop), d: R(e),
    sbTop: Math.round(sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : innerHeight),
    ta: R(ta), lines: Math.floor((ta.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / lh),
    delim: lab && R(lab), sel: sel && R(sel), delimShown: !!(lab && hit(lab) && sel && hit(sel)),
    actsTop: Math.round(acts.getBoundingClientRect().top),
    btns: [...e.querySelectorAll('.tio-acts button')].filter(b => b.getClientRects().length).map(b => [b.textContent.trim(), hit(b)]),
  };
}'''


def run(p, W, H, touch, short_paste=False):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    click_text(page, 'After.', 0)
    page.wait_for_timeout(300)
    page.evaluate("() => window.rikuy.runCommand('import-csv-table')")
    page.wait_for_timeout(900)
    tag = f'{W}x{H}' + (' touch' if touch else '')
    s = page.evaluate(G)
    check(f'{tag} Import CSV opens at its top', s and s['st'] == 0, s)
    check(f'{tag} Import CSV opens with its Delimiter row in view, clear of Insert Table and Cancel',
          s and s['delimShown'] and s['delim']['b'] <= s['actsTop'] and s['sel']['b'] <= s['actsTop'], s)
    if short_paste:
        check(f'{tag} Import CSV: the paste box still shows at least three lines', s and s['lines'] >= 3, s)
    else:
        check(f'{tag} Import CSV: the paste box keeps its usual height', s and s['ta']['h'] >= 96, s)
    got = dict((n, ok) for n, ok in (s['btns'] if s else []))
    check(f'{tag} Import CSV opens with Insert Table and Cancel in view', bool(got.get('Insert Table')) and bool(got.get('Cancel')), s and s['btns'])
    if 'sheet-mode' not in page.evaluate("() => document.querySelector('.pop.pop-tableio').className"):
        check(f'{tag} Import CSV stays above the status bar', s and s['d']['b'] <= s['sbTop'] + 1, s and (s['d'], s['sbTop']))
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run(p, 844, 390, True, short_paste=True)
        run(p, 932, 430, True, short_paste=True)
        run(p, 700, 600, True)
        run(p, 1280, 640, False)
        run(p, 390, 844, True)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
