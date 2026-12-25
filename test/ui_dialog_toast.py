"""Messages, dialogs and the File view.

- A message (toast) does not cover an open dialog: it moves to a free place, or, where a phone
  dialog fills the screen, hides until the dialog closes and then shows again if still up.
- A message does not cover the outline panel on a phone.
- The selection toolbar of the page does not float over the File view.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle  # noqa: E402

results = []


def check(name, ok, detail=''):
    results.append(ok)
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)))


STATE = '''() => {
  const t = document.getElementById('toast');
  const shown = !t.hidden && getComputedStyle(t).visibility !== 'hidden';
  const tr = t.getBoundingClientRect();
  const obs = [...document.body.querySelectorAll(':scope > .pop')].filter(e => !e.hidden && e.getClientRects().length);
  if (document.body.classList.contains('nav-on') && innerWidth <= 860) {
    const n = document.getElementById('nav');
    if (n && n.getClientRects().length) obs.push(n);
  }
  const over = shown && obs.some(e => { const o = e.getBoundingClientRect(); return tr.left < o.right - 1 && tr.right > o.left + 1 && tr.top < o.bottom - 1 && tr.bottom > o.top + 1; });
  const pages = [...document.querySelectorAll('.page')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect());
  const onDoc = shown && pages.some(o => tr.left < o.right - 1 && tr.right > o.left + 1 && tr.top < o.bottom - 1 && tr.bottom > o.top + 1);
  const b = document.getElementById('bubble');
  return { hidden: t.hidden, shown, over, onDoc, pops: obs.length, bubble: getComputedStyle(b).display, fileOpen: document.body.classList.contains('file-open') };
}'''


def tour(page):
    page.evaluate("() => window.rikuy.openTour()")
    page.wait_for_timeout(1200)
    settle(page)
    page.evaluate("() => window.rikuy.toast('Saved to this browser', 60000)")
    page.wait_for_timeout(200)


def main():
    with sync_playwright() as p:
        b, page, errs = open_page(p, width=1400, height=900)
        settle(page)
        tour(page)
        eq = page.locator('.page .katex-display, .page [data-math], .page .math-display').first
        eq.scroll_into_view_if_needed()
        eq.click()
        page.wait_for_timeout(700)
        s = page.evaluate(STATE)
        check('desktop: message stays clear of the equation dialog', s['pops'] > 0 and s['shown'] and not s['over'], s)
        check('desktop: message moved off the equation dialog stays off the document', s['shown'] and not s['onDoc'], s)
        page.keyboard.press('Escape')
        page.wait_for_timeout(500)
        page.evaluate("() => window.rikuy.runCommand('paragraph-settings')")
        page.wait_for_timeout(700)
        s = page.evaluate(STATE)
        check('desktop: message stays clear of the Paragraph dialog', s['pops'] > 0 and s['shown'] and not s['over'], s)
        check('desktop: message moved off the Paragraph dialog stays off the document', s['shown'] and not s['onDoc'], s)
        page.keyboard.press('Escape')
        page.wait_for_timeout(500)
        s = page.evaluate(STATE)
        check('desktop: message back at the bottom once the dialog closes', s['shown'] and page.evaluate("() => !document.getElementById('toast').getAttribute('style')"), s)
        page.get_by_text('This is a real document', exact=False).first.dblclick()
        page.wait_for_timeout(500)
        s = page.evaluate(STATE)
        check('desktop: selection toolbar shows for a selection on the page', s['bubble'] != 'none', s)
        page.get_by_text('File', exact=True).first.click()
        page.wait_for_timeout(900)
        s = page.evaluate(STATE)
        check('desktop: selection toolbar hidden over the File view', s['fileOpen'] and s['bubble'] == 'none', s)
        page.keyboard.press('Escape')
        page.wait_for_timeout(900)
        s = page.evaluate(STATE)
        check('desktop: selection toolbar back after leaving File', not s['fileOpen'] and s['bubble'] != 'none', s)
        b.close()

        b, page, errs = open_page(p, width=390, height=844, touch=True, layout='mobile')
        settle(page)
        tour(page)
        eq = page.locator('.page .katex-display, .page [data-math], .page .math-display').first
        eq.scroll_into_view_if_needed()
        eq.tap()
        page.wait_for_timeout(900)
        s = page.evaluate(STATE)
        check('phone: message moved to the top by the equation dialog does not cover the document', s['pops'] > 0 and not s['over'] and not s['onDoc'], s)
        page.keyboard.press('Escape')
        page.wait_for_timeout(700)
        s = page.evaluate(STATE)
        check('phone: message shows again after the equation dialog closes', s['shown'], s)
        page.evaluate("() => window.rikuy.toast('Saved to this browser', 60000)")
        page.wait_for_timeout(200)
        page.evaluate("() => window.rikuy.runCommand('paragraph-settings')")
        page.wait_for_timeout(700)
        s = page.evaluate(STATE)
        check('phone: message does not cover the full-screen Paragraph dialog', s['pops'] > 0 and not s['over'], s)
        page.keyboard.press('Escape')
        page.wait_for_timeout(700)
        s = page.evaluate(STATE)
        check('phone: message shows again after the dialog closes', s['shown'], s)
        page.evaluate("() => window.rikuy.toast('Saved to this browser', 60000)")
        page.click('#b-nav')
        page.wait_for_timeout(700)
        s = page.evaluate(STATE)
        check('phone: message does not cover the outline panel', not s['over'], s)
        page.click('#nav-close')
        page.wait_for_timeout(700)
        s = page.evaluate(STATE)
        check('phone: message shows again after the outline panel closes', s['shown'], s)
        check('zero page errors', not errs, errs[:3])
        b.close()
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
