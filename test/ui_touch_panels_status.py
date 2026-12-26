"""Touch-landscape panels and menus stay above the status bar.

On a touch screen in landscape (844x390, 932x430) and in a 700x600 touch window, these ran
under the status bar: Compare Draft Snapshot, the prose inspector, the shortcuts sheet, the
Pre-Submission Checklist, and the Line numbers, Page number and Watermark menus.
- Each now ends above the status bar.
- What no longer fits is reached by scrolling: the last item of each is in view and can be tapped
  once it is scrolled to the end.
- A desktop window (1280x640) keeps them above the status bar too.
- A phone (390x844) still shows them as bottom sheets.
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
CMDS = ['compare-draft-snapshot', 'inspect-prose-style', 'shortcuts-sheet', 'run-presubmission-checklist', 'line-numbers', 'page-number', 'watermark']

POP = '''() => {
  const e = [...document.body.querySelectorAll(':scope > .pop')].find(e => !e.hidden && e.getClientRects().length);
  if (!e) return null;
  const sb = document.getElementById('status');
  const r = e.getBoundingClientRect();
  return { cls: e.className, top: Math.round(r.top), bot: Math.round(r.bottom),
    sbTop: Math.round(sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : innerHeight),
    sheet: e.classList.contains('sheet-mode') };
}'''

END = '''() => {
  const e = [...document.body.querySelectorAll(':scope > .pop')].find(e => !e.hidden && e.getClientRects().length);
  for (const s of [...e.querySelectorAll('*'), e]) if (s.scrollHeight > s.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(s).overflowY)) s.scrollTop = s.scrollHeight;
  const items = [...e.querySelectorAll('button, [role^="menuitem"], .chk-row, .prose-row, .ks-help button')].filter(x => x.getClientRects().length && !x.classList.contains('pop-x'));
  const q = items[items.length - 1];
  if (!q) return { n: 0 };
  const r = q.getBoundingClientRect(); const er = e.getBoundingClientRect();
  const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { n: items.length, txt: q.textContent.trim().slice(0, 30), top: Math.round(r.top), bot: Math.round(r.bottom),
    shown: r.top >= er.top - 1 && r.bottom <= er.bottom + 1 && r.bottom <= innerHeight && (t === q || q.contains(t)) };
}'''


def close(page):
    page.keyboard.press('Escape')
    page.wait_for_timeout(250)
    page.evaluate("() => { for (const e of document.body.querySelectorAll(':scope > .pop')) if (!e.hidden) { const x = e.querySelector('.pop-x'); if (x) x.click(); } }")
    page.wait_for_timeout(200)


def run(p, W, H, touch, phone=False):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H}' + (' touch' if touch else '')
    for c in CMDS:
        click_text(page, 'A', 0)
        page.wait_for_timeout(200)
        page.evaluate(f"() => window.rikuy.runCommand('{c}')")
        page.wait_for_timeout(800)
        s = page.evaluate(POP)
        if phone:
            check(f'{tag} {c} still opens as a bottom sheet', s and s['sheet'], s)
        else:
            check(f'{tag} {c} stays above the status bar', s and s['bot'] <= s['sbTop'] + 1, s)
            if touch:
                e = page.evaluate(END)
                check(f'{tag} {c} scrolled to its end: its last item is in view', e.get('n', 0) == 0 or e.get('shown'), e)
        close(page)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run(p, 844, 390, True)
        run(p, 932, 430, True)
        run(p, 700, 600, True)
        run(p, 1280, 640, False)
        run(p, 390, 844, True, phone=True)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
