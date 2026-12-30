"""Phone and short touch screen dialog leftovers.

- Find and Replace on a portrait phone (390x844, 360x780): the bottom sheet ended 8 px above the
  bottom of the window, over the status bar, which it covered. It ends above the status bar, and
  scrolled to its end its buttons are wholly visible and can be tapped.
- Font on a touch screen in landscape at 844x370: the pinned buttons cut the Effects heading. The
  heading is wholly above the buttons, and the first Effects checkboxes are not cut by them.
- Paragraph on a touch screen in landscape at 844x340, 844x360 and 667x340: scrolled to its end,
  the bottoms of the Spacing fields stayed under the title row and the tabs. They are wholly
  under the title row, and the Whole document fields are wholly below it.
- Page setup on a touch screen in landscape at 844x340: the pinned buttons cut through Gutter and
  Mirror margins. Both are wholly above the buttons.
- A two-finger pinch on the pages at 360x780: the touchmove handler called preventDefault even
  when the event was not cancelable, which logs "Ignored attempt to cancel a touchmove event
  with cancelable=false". It calls preventDefault only when the event is cancelable.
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

POP = "(() => [...document.body.querySelectorAll(':scope > .pop')].filter(e => !e.hidden && e.getClientRects().length).pop())()"

FR = '''() => {
  const e = document.querySelector('.fr:not(.sp-pane)');
  const sb = document.getElementById('status');
  const r = e.getBoundingClientRect();
  const hit = q => { const b = q.getBoundingClientRect(); if (b.top < 0 || b.bottom > innerHeight) return false;
    const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return t === q || q.contains(t); };
  const btns = [...e.querySelectorAll('button')].filter(b => b.getClientRects().length);
  return { bottom: r.bottom, top: r.top, sbTop: sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : innerHeight,
    hiddenBtns: btns.filter(b => { const q = b.getBoundingClientRect(); return q.top < r.bottom && q.bottom > r.top && !hit(b); }).map(b => b.textContent.trim()),
    cutBtns: btns.filter(b => { const q = b.getBoundingClientRect(); return q.top < r.bottom - 0.5 && q.bottom > r.bottom + 0.5; }).map(b => b.textContent.trim()) };
}'''

FONT = '''() => {
  const e = ''' + POP + ''';
  const ft = e.querySelector(':scope > .fd-btns:last-child').getBoundingClientRect().top;
  const lg = e.querySelector('.fd-eff legend');
  const r = lg.getBoundingClientRect();
  const t = document.elementFromPoint(r.left + r.width / 2, (r.top + r.bottom) / 2);
  const cks = [...e.querySelectorAll('.fd-eff .fd-ck')].filter(q => q.getClientRects().length);
  return { ft, top: r.top, bottom: r.bottom, headingClear: r.bottom <= ft + 0.5,
    headingShown: !!t && (t === lg || lg.contains(t)),
    cutChecks: cks.filter(q => { const b = q.getBoundingClientRect(); return b.top < ft - 0.5 && b.bottom > ft + 0.5; }).map(q => q.textContent.trim()) };
}'''

PARA = r'''() => {
  const e = ''' + POP + ''';
  const h = e.querySelector(':scope > .pop-h');
  const tabs = e.querySelector(':scope > .pd-tabs');
  const lim = Math.max(h.getBoundingClientRect().bottom, tabs ? tabs.getBoundingClientRect().bottom : 0);
  const ft = e.lastElementChild.getBoundingClientRect().top;
  const panel = document.getElementById('pd-p-indents');
  const secs = [...panel.querySelectorAll('.pd-sec')];
  const sp = secs.find(s => /^\s*Spacing/.test((s.querySelector('legend') || {}).textContent || ''));
  const wd = secs.find(s => /^\s*Whole document/.test((s.querySelector('legend') || {}).textContent || ''));
  const fields = s => [...s.querySelectorAll('legend, label, input, select')].filter(q => q.getClientRects().length);
  const name = q => q.tagName + ' ' + (q.value || q.textContent || '').trim().slice(0, 18) + ' ' + Math.round(q.getBoundingClientRect().top) + '-' + Math.round(q.getBoundingClientRect().bottom);
  return { lim, ft, scroll: [e.scrollTop, e.scrollHeight - e.clientHeight],
    spacingUnder: fields(sp).filter(q => q.getBoundingClientRect().bottom > lim + 0.5).map(name),
    wholeCut: fields(wd).filter(q => { const b = q.getBoundingClientRect(); return b.top < lim - 0.5 || b.bottom > ft + 0.5; }).map(name),
    titleShown: (() => { const b = h.getBoundingClientRect(); const t = document.elementFromPoint(b.left + 20, b.top + b.height / 2); return !!t && h.contains(t); })() };
}'''

PAGE = '''() => {
  const e = ''' + POP + ''';
  const ft = e.lastElementChild.getBoundingClientRect().top;
  const g = document.getElementById('ps-gutter');
  const m = document.getElementById('ps-mirror');
  const ml = m.closest('.ps-check') || m;
  const box = q => q.getBoundingClientRect();
  return { ft, gutter: [box(g).top, box(g).bottom], mirror: [box(ml).top, box(ml).bottom],
    gutterClear: box(g).bottom <= ft + 0.5 && box(g).top >= ft - 1000,
    mirrorClear: box(ml).bottom <= ft + 0.5 && box(m).bottom <= ft + 0.5 };
}'''

PINCH = '''(cancelable) => {
  const desk = document.getElementById('desk');
  const r = desk.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const mk = pts => pts.map(([x, y, id]) => new Touch({ identifier: id, target: desk, clientX: x, clientY: y }));
  const fire = (type, pts, c) => { const t = mk(pts);
    desk.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: c, touches: type === 'touchend' ? [] : t, targetTouches: t, changedTouches: t })); };
  fire('touchstart', [[cx - 30, cy, 1], [cx + 30, cy, 2]], true);
  const calls = [];
  const op = Event.prototype.preventDefault;
  Event.prototype.preventDefault = function () { if (this.type === 'touchmove') calls.push(this.cancelable); return op.call(this); };
  fire('touchmove', [[cx - 50, cy, 1], [cx + 50, cy, 2]], cancelable);
  Event.prototype.preventDefault = op;
  fire('touchend', [], true);
  return calls;
}'''


def hide_toast(page):
    page.evaluate("() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; }")


def open_dialog(page, cmd):
    click_text(page, 'After.', 0)
    page.wait_for_timeout(300)
    page.evaluate(f"() => window.rikuy.runCommand('{cmd}')")
    page.wait_for_timeout(900)
    hide_toast(page)


def scroll_end(page, sel=None):
    if sel:
        page.evaluate(f"() => {{ const e = document.querySelector('{sel}'); e.scrollTop = e.scrollHeight; }}")
    else:
        page.evaluate("() => { const e = " + POP + "; e.scrollTop = e.scrollHeight; }")
    page.wait_for_timeout(300)


def start(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    return b, page


def run(p):
    for W, H in [(390, 844), (360, 780)]:
        b, page = start(p, W, H)
        click_text(page, 'After.', 0)
        page.wait_for_timeout(300)
        page.keyboard.press('Control+h')
        page.wait_for_timeout(900)
        hide_toast(page)
        tag = f'Find and Replace {W}x{H} phone'
        s = page.evaluate(FR)
        check(f'{tag}: the sheet ends above the status bar', s['bottom'] <= s['sbTop'] + 0.5, s)
        check(f'{tag}: the sheet stays a sheet below the top bars', s['top'] > 100, s)
        scroll_end(page, '.fr:not(.sp-pane)')
        s = page.evaluate(FR)
        check(f'{tag}: scrolled to its end, the sheet ends above the status bar', s['bottom'] <= s['sbTop'] + 0.5, s)
        check(f'{tag}: scrolled to its end, no button is cut or covered', not s['hiddenBtns'] and not s['cutBtns'], s)
        b.close()

    b, page = start(p, 844, 370)
    open_dialog(page, 'font-dialog')
    s = page.evaluate(FONT)
    check('Font 844x370 touch: the Effects heading is wholly above the pinned buttons', s['headingClear'], s)
    check('Font 844x370 touch: the Effects heading is shown', s['headingShown'], s)
    check('Font 844x370 touch: the pinned buttons do not cut an Effects checkbox', not s['cutChecks'], s)
    b.close()

    for W, H in [(844, 340), (844, 360), (667, 340)]:
        b, page = start(p, W, H)
        open_dialog(page, 'paragraph-settings')
        scroll_end(page)
        s = page.evaluate(PARA)
        tag = f'Paragraph {W}x{H} touch, scrolled to its end'
        check(f'{tag}: the Spacing fields are wholly under the title row', not s['spacingUnder'], s)
        check(f'{tag}: the Whole document fields are wholly below the title row and above the buttons', not s['wholeCut'], s)
        check(f'{tag}: the title is shown', s['titleShown'], s)
        b.close()

    b, page = start(p, 844, 340)
    open_dialog(page, 'page-setup')
    s = page.evaluate(PAGE)
    check('Page setup 844x340 touch: Gutter is wholly above the pinned buttons', s['gutterClear'], s)
    check('Page setup 844x340 touch: Mirror margins is wholly above the pinned buttons', s['mirrorClear'], s)
    b.close()

    b, page = start(p, 360, 780)
    if page.evaluate("() => 'ongesturestart' in window"):
        print('SKIP pinch: this browser sends gesture events, so the two-finger touchmove handler is not installed')
    else:
        c = page.evaluate(PINCH, True)
        check('Pinch 360x780: a cancelable two-finger touchmove is still cancelled', c == [True], c)
        c = page.evaluate(PINCH, False)
        check('Pinch 360x780: a touchmove that is not cancelable is not preventDefaulted', c == [], c)
    b.close()


def main():
    with sync_playwright() as p:
        run(p)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
