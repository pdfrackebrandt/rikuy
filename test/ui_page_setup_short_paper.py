"""Page setup on a shorter touch screen in landscape, from 800 px wide and below 380 px tall:
Paper size stayed under the margins, out of view, and at 844x370 the pinned buttons cut off the
bottoms of Gutter and Mirror margins.

From 369 to 379 px tall, Paper size sits under Orientation beside the margins, as it does from
380 px tall, and Gutter, Mirror margins and the margin values are wholly above the pinned
buttons. The longest paper name, Executive, fits in the Paper size list. The Orientation label
stays visible, and the dialog stays above the status bar. At 844x368 the dialog is as it was,
and at 844x380 Paper size is still beside the margins. A 1280x640 desktop window keeps Paper
size below the margins.

From 640 to 799 px wide, at 740x370, Paper size was still out of view, and the pinned buttons cut
the bottoms of Gutter and Mirror margins. From 369 to 422 px tall, Paper size sits under
Orientation beside the margins there too, and Paper size, Gutter and Mirror margins are wholly
above the buttons; Mirror margins may wrap onto two lines. At 740x423 the dialog is
as it was, and so is 639x370, below 640 px wide.

From 640 to 799 px wide, at 740x368 and 740x360, Paper size was still out of view, and the pinned
buttons cut the bottoms of Gutter and Mirror margins. From 346 to 368 px tall, Paper size sits
under Orientation beside the margins there too, and Paper size, Gutter and Mirror margins are
wholly above the buttons; Mirror margins may wrap onto two or three lines. When the dialog is
scrolled to its end, the Width and Height row is wholly below the sticky title. At 740x345 the
dialog is as it was.

From 800 px wide, at 844x360 and 844x350, Paper size was still out of view, and the pinned
buttons cut the bottoms of Gutter and Mirror margins. From 348 to 368 px tall, Paper size sits
under Orientation beside the margins there too, and Paper size, Gutter and Mirror margins are
wholly above the buttons. At 844x347 the dialog is as it was.

From 640 to 799 px wide, at 740x345, and from 800 px wide, at 844x347, Paper size was still out
of view, and the pinned buttons cut the bottoms of Gutter and Mirror margins. From 339 to 345 px
tall from 640 to 799 px wide, and from 342 to 347 px tall from 800 px wide, Paper size sits under
Orientation beside the margins, and Paper size, Gutter and Mirror margins are wholly above the
buttons. When the dialog is scrolled to its end, the Width and Height row is wholly below the
sticky title. At 740x338 and 844x341 the dialog is as it was.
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

PAGE = r'''() => {
  const e = ''' + POP + r''';
  const pr = e.getBoundingClientRect();
  const foot = e.querySelector(':scope > .pop-row:last-child');
  const ft = foot.getBoundingClientRect().top;
  const sb = document.getElementById('status');
  const box = q => q.getBoundingClientRect();
  const above = q => box(q).bottom <= ft + 0.5;
  const paper = document.getElementById('ps-paper');
  const paperLabel = e.querySelector('label[for="ps-paper"]');
  const margins = document.getElementById('ps-top').closest('.ps-sec');
  const gutter = document.getElementById('ps-gutter').closest('.nf') || document.getElementById('ps-gutter');
  const mirror = document.getElementById('ps-mirror');
  const mirrorText = document.getElementById('ps-mirror').closest('.ps-check').querySelector('span');
  const orientSec = document.getElementById('ps-orient').closest('.ps-sec');
  const orientLegend = orientSec.querySelector('legend');
  const vals = [...margins.querySelectorAll('input.nf-v')];
  const c = document.createElement('canvas').getContext('2d');
  const clipped = vals.filter(q => q.scrollWidth > q.clientWidth + 0.5).map(q => q.id + '=' + q.value);
  const shown = q => { const r = box(q); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!t && (t === q || q.contains(t) || t.contains(q)); };
  const paperName = () => { const cs = getComputedStyle(paper); c.font = cs.font;
    const longest = [...paper.options].map(o => o.text).sort((a, b) => c.measureText(b).width - c.measureText(a).width)[0];
    return { longest, fits: c.measureText(longest).width <= paper.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 16 }; };
  return { ft, top: pr.top, bottom: pr.bottom,
    statusTop: sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : null,
    paperBesideMargins: box(paper).left >= box(margins).right - 1,
    paperClear: above(paper) && above(paperLabel) && shown(paper),
    paperName: paperName(),
    gutterClear: above(gutter) && shown(gutter),
    mirrorClear: box(mirror).bottom <= ft + 0.5 && box(mirrorText).bottom <= ft + 0.5 && shown(mirror),
    mirrorOneLine: box(mirrorText).height <= 24,
    valuesClear: vals.every(above),
    values: vals.map(q => q.value),
    clipped,
    orientShown: shown(orientLegend) && box(orientLegend).width > 20 && getComputedStyle(orientLegend).clip === 'auto',
    orientText: orientLegend.textContent.trim() };
}'''


END = r'''() => {
  const e = ''' + POP + r''';
  e.scrollTop = e.scrollHeight;
  const head = e.querySelector(':scope > .pop-h').getBoundingClientRect();
  const pw = document.getElementById('ps-pw');
  const label = e.querySelector('label[for="ps-pw"]');
  const ph = document.getElementById('ps-ph');
  const label2 = e.querySelector('label[for="ps-ph"]');
  const top = q => q.getBoundingClientRect().top;
  return { ok: [pw, label, ph, label2].every(q => q && top(q) >= head.bottom - 0.5),
    headBottom: head.bottom, width: top(pw), widthLabel: label ? top(label) : null, height: top(ph), heightLabel: label2 ? top(label2) : null };
}'''


def open_dialog(page, cmd):
    click_text(page, 'After.', 0)
    page.wait_for_timeout(300)
    page.evaluate(f"() => window.rikuy.runCommand('{cmd}')")
    page.wait_for_timeout(900)
    page.evaluate("() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; }")


def run_touch(p, W, H, beside, end=False):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H} touch'
    open_dialog(page, 'page-setup')
    s = page.evaluate(PAGE)
    if beside:
        check(f'{tag} Page setup: Paper size is beside the margins and wholly above the pinned buttons', s['paperBesideMargins'] and s['paperClear'], s)
        check(f'{tag} Page setup: the longest paper name fits in Paper size', s['paperName']['fits'], s['paperName'])
        check(f'{tag} Page setup: Gutter and Mirror margins are wholly above the pinned buttons', s['gutterClear'] and s['mirrorClear'], s)
        check(f'{tag} Page setup: the margin values are wholly above the buttons and not cut', s['valuesClear'] and not s['clipped'] and len(s['values']) >= 5, s)
        check(f'{tag} Page setup: the Orientation label is visible', s['orientShown'] and s['orientText'] == 'Orientation', s)
        check(f'{tag} Page setup: the dialog stays above the status bar', s['statusTop'] is None or s['bottom'] <= s['statusTop'] + 0.5, s)
        if end:
            e = page.evaluate(END)
            check(f'{tag} Page setup scrolled to its end: Width and Height are wholly below the sticky title', e['ok'], e)
    else:
        check(f'{tag} Page setup stays as it was, Paper size below the margins', not s['paperBesideMargins'], s)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def run_desktop(p):
    b, page, errs = open_page(p, width=1280, height=640, touch=False, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    open_dialog(page, 'page-setup')
    s = page.evaluate(PAGE)
    check('1280x640 desktop Page setup keeps Paper size below the margins', not s['paperBesideMargins'], s)
    check('1280x640 desktop zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        for W, H in ((844, 370), (844, 369), (844, 379), (800, 370), (932, 370), (1024, 375)):
            run_touch(p, W, H, True)
        for W, H in ((844, 368), (844, 360), (844, 350), (844, 348), (800, 350), (932, 350), (1024, 360)):
            run_touch(p, W, H, True)
        run_touch(p, 844, 380, True)
        for W, H in ((740, 370), (740, 369), (740, 422), (640, 369), (640, 422), (667, 380), (799, 400), (780, 370)):
            run_touch(p, W, H, True)
        for W, H in ((740, 368), (740, 360), (740, 350), (740, 346), (640, 346), (640, 360), (667, 350), (799, 346)):
            run_touch(p, W, H, True, end=True)
        for W, H in ((740, 423), (639, 370)):
            run_touch(p, W, H, False)
        for W, H in ((740, 345), (740, 339), (640, 339), (667, 342), (779, 339)):
            run_touch(p, W, H, True, end=True)
        for W, H in ((844, 347), (844, 342), (800, 342), (932, 344), (1024, 345)):
            run_touch(p, W, H, True, end=True)
        for W, H in ((740, 338), (640, 338), (844, 341), (800, 341)):
            run_touch(p, W, H, False)
        run_desktop(p)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
