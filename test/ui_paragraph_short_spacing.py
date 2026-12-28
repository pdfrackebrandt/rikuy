"""Paragraph on a shorter touch screen in landscape: the pinned buttons cut off the bottoms of the
Spacing fields at 844x350 from 780 px wide, and at 740x360 below 780 px.

The dialog starts just under the title bar, 8 px higher, and is 8 px taller, so the Spacing
fields and their values are wholly above the buttons: from 780 px wide between 348 and 359 px
tall, and below 780 px between 356 and 363 px tall. The dialog stays above the status bar, the
Whole document section stays below the buttons, and the Line and Page Breaks tab keeps its
checkboxes and headings wholly above the buttons. At 844x360 and 740x366 the Spacing fields were
already clear, and a 1280x640 desktop window keeps the dialog where it was.

Still shorter, the dialog reaches the status bar, so the Spacing fields are wholly above the
buttons: from 640 to 779 px wide between 348 and 355 px tall, and from 780 px wide between 340
and 347 px tall. Lower still, the dialog reaches the status bar and the pinned buttons keep their
44 px height with less padding, so the Spacing fields are wholly above the buttons:
from 640 to 779 px wide between 340 and 347 px tall, and from 780 px wide between
332 and 339 px tall. At 740x339 and 844x331 the buttons still cut the fields, and
the dialog stays where it was.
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


DOC = r'\documentclass{article}\n\begin{document}\nBefore.\n\nAfter.\n\end{document}\n'

POP = """(() => [...document.body.querySelectorAll(':scope > .pop')].filter(e => !e.hidden && e.getClientRects().length).pop())()"""

PARA = r'''() => {
  const e = ''' + POP + r''';
  const pr = e.getBoundingClientRect();
  const foot = e.querySelector(':scope > .pop-row:last-child');
  const ft = foot.getBoundingClientRect().top;
  const sb = document.getElementById('status');
  const panel = [...e.querySelectorAll('.pd-panel')].find(x => x.getClientRects().length);
  const secs = [...panel.querySelectorAll('.pd-sec')];
  const sp = secs.find(s => /^\s*Spacing/.test((s.querySelector('legend') || {}).textContent || ''));
  const wd = secs.find(s => /Whole document/.test((s.querySelector('legend') || {}).textContent || ''));
  const els = sp ? [...sp.querySelectorAll('legend, label, input, select')].filter(q => q.getClientRects().length) : [];
  const c = document.createElement('canvas').getContext('2d');
  const clipped = els.filter(q => q.matches('input')).filter(q => { const cs = getComputedStyle(q); c.font = cs.font;
    return c.measureText(q.value).width > q.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.5; }).map(q => q.value);
  const shown = q => { const r = q.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!t && (t === q || q.contains(t) || t.contains(q)); };
  return { ft, top: pr.top, bottom: pr.bottom,
    statusTop: sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : null,
    n: els.length,
    cut: els.filter(q => q.getBoundingClientRect().bottom > ft + 0.5 || !shown(q))
      .map(q => q.tagName + ' ' + (q.value || q.textContent || '').trim().slice(0, 20) + ' b' + Math.round(q.getBoundingClientRect().bottom)),
    clipped,
    wholeTop: wd ? wd.getBoundingClientRect().top : null };
}'''

BREAKS = r'''() => {
  const e = ''' + POP + r''';
  const pr = e.getBoundingClientRect();
  const foot = e.querySelector(':scope > .pop-row:last-child');
  const ft = foot.getBoundingClientRect().top;
  const sb = document.getElementById('status');
  const panel = document.getElementById('pd-p-breaks');
  const els = [...panel.querySelectorAll('legend, label, input')].filter(q => q.getClientRects().length);
  const shown = q => { const r = q.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!t && (t === q || q.contains(t) || t.contains(q)); };
  return { ft, bottom: pr.bottom, statusTop: sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : null, n: els.length,
    cut: els.filter(q => q.getBoundingClientRect().bottom > ft + 0.5 || !shown(q))
      .map(q => q.tagName + ' ' + (q.textContent || '').trim().slice(0, 24) + ' b' + Math.round(q.getBoundingClientRect().bottom)) };
}'''


def open_dialog(page):
    click_text(page, 'After.', 0)
    page.wait_for_timeout(300)
    page.evaluate("() => window.rikuy.runCommand('paragraph-settings')")
    page.wait_for_timeout(900)
    page.evaluate("() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; }")


def run_touch(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H} touch'
    open_dialog(page)
    s = page.evaluate(PARA)
    check(f'{tag} Paragraph: the Spacing fields are wholly above the pinned buttons', s['n'] >= 8 and not s['cut'], s)
    check(f'{tag} Paragraph: the Spacing values are not cut', not s['clipped'], s)
    check(f'{tag} Paragraph: the dialog stays above the status bar', s['statusTop'] is None or s['bottom'] <= s['statusTop'] + 0.5, s)
    check(f'{tag} Paragraph: the Whole document section stays below the pinned buttons', s['wholeTop'] is not None and s['wholeTop'] >= s['ft'] - 0.5, s)
    page.evaluate("() => { const t = [...document.querySelectorAll('.pop .pd-tabs [role=tab], .pop .pd-tabs button')].find(x => /Line and Page Breaks/.test(x.textContent)); if (t) t.click(); }")
    page.wait_for_timeout(500)
    s = page.evaluate(BREAKS)
    check(f'{tag} Paragraph Line and Page Breaks: every checkbox and both headings are wholly above the pinned buttons', s['n'] >= 8 and not s['cut'], s)
    check(f'{tag} Paragraph Line and Page Breaks: the dialog stays above the status bar', s['statusTop'] is None or s['bottom'] <= s['statusTop'] + 0.5, s)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()



def run_unchanged(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    open_dialog(page)
    top = page.evaluate("() => " + POP + ".getBoundingClientRect().top")
    check(f'{W}x{H} touch Paragraph stays where it was, below the title bar', top >= 52 - 0.5, top)
    check(f'{W}x{H} touch zero page errors', not errs, errs[:3])
    b.close()


def run_desktop(p):
    b, page, errs = open_page(p, width=1280, height=640, touch=False, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    open_dialog(page)
    top = page.evaluate("() => " + POP + ".getBoundingClientRect().top")
    check('1280x640 desktop Paragraph keeps its place below the top bar', top >= 52 - 0.5, top)
    check('1280x640 desktop zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        for W, H in ((844, 350), (844, 348), (844, 359), (780, 350), (932, 350),
                     (740, 360), (740, 356), (740, 363), (667, 360), (640, 360),
                     (844, 360), (740, 366),
                     (740, 355), (740, 348), (640, 348), (667, 350), (779, 348),
                     (844, 347), (844, 340), (780, 340), (932, 346)):
            run_touch(p, W, H)
        for W, H in ((740, 347), (740, 340), (640, 340), (667, 344), (779, 340),
                     (844, 339), (844, 332), (780, 332), (932, 335)):
            run_touch(p, W, H)
        for W, H in ((740, 339), (844, 331)):
            run_unchanged(p, W, H)
        run_desktop(p)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
