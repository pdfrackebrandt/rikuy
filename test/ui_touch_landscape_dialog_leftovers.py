"""Font, Page setup and Paragraph on a touch screen in landscape: headings and rows the pinned
buttons still cut after the dialogs opened with their covered row in view.

- Font: at 844x390 the Effects heading sat on the button row, and at 844x375 and 667x375 the
  buttons cut through it. The labels sit closer to their fields and the rows closer together from
  371 px tall, so the heading and the top of its box are wholly above the buttons.
- Page setup from 800 px wide: from 380 px tall, Paper size sits under Orientation beside the
  margins, so it is in view and no empty space is left under Gutter. The margin values, Gutter
  and Mirror margins stay wholly above the buttons, and the decimal values are not cut.
- Paragraph at 667x375: the Spacing fields stay wholly above the buttons.
- Paragraph from 780 px wide and up to 384 px tall: the bottoms of the Spacing fields sat behind
  the pinned buttons (844x375, 780x375). The rows above are closer together from 360 px tall, so
  the Spacing fields are wholly above the buttons.
- Paragraph's Line and Page Breaks tab: the buttons cut through Page break before (844x375) and
  through Formatting exceptions (932x430). The Pagination checkboxes sit in two columns and
  Formatting exceptions beside them, so every checkbox and both headings are wholly above the
  buttons.
- A 1280x640 desktop window and a 390x844 phone keep the Font, Page setup and Paragraph dialogs
  as they were: tabs on their own row under the title.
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

FONT = r'''() => {
  const e = ''' + POP + r''';
  const foot = e.querySelector(':scope > .fd-btns:last-child');
  const ft = foot.getBoundingClientRect().top;
  const lg = [...e.querySelectorAll('.fd-eff legend')].find(l => l.getClientRects().length);
  const r = lg.getBoundingClientRect();
  const fs = lg.parentElement.getBoundingClientRect();
  // the top border of the Effects box, level with the middle of its heading
  const borderY = fs.top + 1;
  const hit = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === lg || lg.contains(t) || t === lg.parentElement); };
  const fields = [...e.querySelectorAll('.fd-panel .fd-l, .fd-panel select, .fd-panel input, .fd-note')].filter(q => q.getClientRects().length);
  return { ft, top: r.top, bottom: r.bottom, borderY,
    headingClear: r.bottom <= ft + 0.5,
    borderClear: borderY + 6 <= ft + 0.5,
    headingShown: hit(r.left + r.width / 2, r.top + 2) && hit(r.left + r.width / 2, r.bottom - 2),
    cutFields: fields.filter(q => { const b = q.getBoundingClientRect(); return b.top < ft - 0.5 && b.bottom > ft + 0.5 && b.top < ft - 4; })
      .map(q => (q.textContent || q.value || '').trim().slice(0, 30)) };
}'''

PAGE = r'''() => {
  const e = ''' + POP + r''';
  const foot = e.querySelector(':scope > .pop-row:last-child');
  const ft = foot.getBoundingClientRect().top;
  const box = q => q.getBoundingClientRect();
  const above = q => box(q).bottom <= ft + 0.5;
  const paper = document.getElementById('ps-paper');
  const paperLabel = e.querySelector('label[for="ps-paper"]');
  const margins = document.getElementById('ps-top').closest('.ps-sec');
  const gutter = document.getElementById('ps-gutter');
  const gutterRow = gutter.closest('.ps-row') || gutter.parentElement;
  const mirror = document.getElementById('ps-mirror');
  const mirrorLabel = mirror.closest('.ps-check');
  const vals = [...margins.querySelectorAll('input.nf-v')];
  const c = document.createElement('canvas').getContext('2d');
  const clipped = vals.filter(q => { const cs = getComputedStyle(q); c.font = cs.font;
    return c.measureText(q.value).width > q.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.5; }).map(q => q.id + '=' + q.value);
  const shown = q => { const r = box(q); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!t && (t === q || q.contains(t) || t.contains(q)); };
  return { ft,
    paperBesideMargins: box(paper).left >= box(margins).right - 1,
    paperClear: above(paper) && above(paperLabel) && shown(paper),
    gutterClear: above(gutter) && above(gutterRow),
    mirrorClear: box(mirror).bottom <= ft + 0.5,
    mirrorShown: shown(mirror),
    valuesClear: vals.every(above),
    values: vals.map(q => q.value),
    clipped,
    mirrorBottom: box(mirrorLabel).bottom };
}'''

PARA = r'''() => {
  const e = ''' + POP + r''';
  const foot = e.querySelector(':scope > .pop-row:last-child');
  const ft = foot.getBoundingClientRect().top;
  const panel = [...e.querySelectorAll('.pd-panel')].find(x => x.getClientRects().length);
  const secs = [...panel.querySelectorAll('.pd-sec')];
  const sp = secs.find(s => /^\s*Spacing/.test((s.querySelector('legend') || {}).textContent || ''));
  const els = sp ? [...sp.querySelectorAll('legend, label, input, select')].filter(q => q.getClientRects().length) : [];
  return { ft, n: els.length, cut: els.filter(q => q.getBoundingClientRect().bottom > ft + 0.5)
    .map(q => q.tagName + ' ' + (q.value || q.textContent || '').trim().slice(0, 20) + ' b' + Math.round(q.getBoundingClientRect().bottom)) };
}'''

BREAKS = r'''() => {
  const e = ''' + POP + r''';
  const foot = e.querySelector(':scope > .pop-row:last-child');
  const ft = foot.getBoundingClientRect().top;
  const panel = document.getElementById('pd-p-breaks');
  const els = [...panel.querySelectorAll('legend, label, input')].filter(q => q.getClientRects().length);
  const shown = q => { const r = q.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!t && (t === q || q.contains(t) || t.contains(q)); };
  return { ft, n: els.length,
    cut: els.filter(q => q.getBoundingClientRect().bottom > ft + 0.5 || !shown(q))
      .map(q => q.tagName + ' ' + (q.textContent || '').trim().slice(0, 24) + ' b' + Math.round(q.getBoundingClientRect().bottom)) };
}'''

LAYOUT = '''() => {
  const e = ''' + POP + ''';
  const tabs = e.querySelector(':scope > :is(.fd-tabs, .pd-tabs)');
  const h = e.querySelector(':scope > .pop-h');
  return { tabsBelowTitle: tabs ? tabs.getBoundingClientRect().top >= h.getBoundingClientRect().bottom - 1 : null,
    w: Math.round(e.getBoundingClientRect().width) };
}'''


def open_dialog(page, cmd):
    click_text(page, 'After.', 0)
    page.wait_for_timeout(300)
    page.evaluate(f"() => window.rikuy.runCommand('{cmd}')")
    page.wait_for_timeout(900)
    page.evaluate("() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; }")


def run_touch(p, W, H, font=False, page_setup=False, paragraph=False, breaks=False):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H} touch'
    if font:
        open_dialog(page, 'font-dialog')
        s = page.evaluate(FONT)
        check(f'{tag} Font: the Effects heading is wholly above the pinned buttons', s['headingClear'] and s['headingShown'], s)
        check(f'{tag} Font: the top of the Effects box is above the pinned buttons', s['borderClear'], s)
        check(f'{tag} Font: no label or field above Effects is cut by the buttons', not s['cutFields'], s)
        page.keyboard.press('Escape')
        page.wait_for_timeout(300)
    if page_setup:
        open_dialog(page, 'page-setup')
        s = page.evaluate(PAGE)
        check(f'{tag} Page setup: Paper size is beside the margins and wholly above the pinned buttons', s['paperBesideMargins'] and s['paperClear'], s)
        check(f'{tag} Page setup: Gutter and Mirror margins are wholly above the pinned buttons', s['gutterClear'] and s['mirrorClear'] and s['mirrorShown'], s)
        check(f'{tag} Page setup: the margin values are wholly above the buttons and not cut', s['valuesClear'] and not s['clipped'] and len(s['values']) >= 5, s)
        page.keyboard.press('Escape')
        page.wait_for_timeout(300)
    if paragraph:
        open_dialog(page, 'paragraph-settings')
        s = page.evaluate(PARA)
        check(f'{tag} Paragraph: the Spacing fields are wholly above the pinned buttons', s['n'] > 0 and not s['cut'], s)
        page.keyboard.press('Escape')
        page.wait_for_timeout(300)
    if breaks:
        open_dialog(page, 'paragraph-settings')
        page.evaluate("() => { const t = [...document.querySelectorAll('.pop .pd-tabs [role=tab], .pop .pd-tabs button')].find(x => /Line and Page Breaks/.test(x.textContent)); if (t) t.click(); }")
        page.wait_for_timeout(500)
        s = page.evaluate(BREAKS)
        check(f'{tag} Paragraph Line and Page Breaks: every checkbox and both headings are wholly above the pinned buttons', s['n'] >= 8 and not s['cut'], s)
        page.keyboard.press('Escape')
        page.wait_for_timeout(300)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def run_unchanged(p, W, H, touch):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H}' + (' touch' if touch else ' desktop')
    for cmd in ('font-dialog', 'paragraph-settings'):
        open_dialog(page, cmd)
        s = page.evaluate(LAYOUT)
        check(f'{tag} {cmd} keeps its tabs on their own row under the title', s['tabsBelowTitle'] is True, s)
        page.keyboard.press('Escape')
        page.wait_for_timeout(300)
    open_dialog(page, 'page-setup')
    s = page.evaluate(PAGE)
    check(f'{tag} Page setup keeps Paper size below the margins', not s['paperBesideMargins'], s)
    page.keyboard.press('Escape')
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run_touch(p, 844, 390, font=True, page_setup=True)
        run_touch(p, 844, 384, font=True, page_setup=True)
        run_touch(p, 844, 380, page_setup=True)
        run_touch(p, 844, 375, font=True)
        run_touch(p, 667, 375, font=True, paragraph=True, breaks=True)
        run_touch(p, 932, 430, font=True, breaks=True)
        run_touch(p, 844, 375, paragraph=True, breaks=True)
        run_touch(p, 844, 360, paragraph=True, breaks=True)
        run_touch(p, 780, 375, paragraph=True)
        run_touch(p, 640, 360, breaks=True)
        run_unchanged(p, 1280, 640, False)
        run_unchanged(p, 390, 844, True)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
