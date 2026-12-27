"""Word Count opens at its top on a touch screen.

On a touch screen in landscape (844x390, 932x430) and in a 700x600 touch window, Word Count
opened scrolled down: focusing Close scrolled the dialog, so Pages and Words, and on 844x390
the title, were hidden above the visible part.
- Word Count now opens at its top, with its title, Pages and Words in view, and Close still focused.
- The rows below are still reached by scrolling the dialog to its end.
- A desktop window (1280x640) and a phone (390x844) still open it at its top.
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
  const q = e.getBoundingClientRect();
  const h = e.querySelector('.pop-h');
  const hr = h ? h.getBoundingClientRect() : null;
  const row = (label) => [...e.querySelectorAll('tr')].find(t => t.textContent.trim().startsWith(label));
  const vis = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const top = hr ? Math.max(q.top, hr.bottom) : q.top;
    const t = document.elementFromPoint(r.left + 8, r.top + r.height / 2);
    return r.top >= top - 1 && r.bottom <= q.bottom + 1 && (t === el || el.contains(t));
  };
  const a = document.activeElement;
  return { st: Math.round(e.scrollTop), title: hr ? h.textContent.trim() : null,
    titleShown: !!hr && hr.top >= q.top - 1 && hr.bottom <= q.bottom,
    pages: vis(row('Pages')), words: vis(row('Words')),
    focus: (a.getAttribute('aria-label') || a.textContent.trim()).slice(0, 20) };
}'''

END = '''() => {
  const e = [...document.body.querySelectorAll(':scope > .pop')].find(e => !e.hidden && e.getClientRects().length);
  for (const s of [...e.querySelectorAll('*'), e]) if (s.scrollHeight > s.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(s).overflowY)) s.scrollTop = s.scrollHeight;
  const rows = [...e.querySelectorAll('tr')].filter(t => t.getClientRects().length);
  const last = rows[rows.length - 1];
  const r = last.getBoundingClientRect();
  const t = document.elementFromPoint(r.left + 8, r.top + r.height / 2);
  return { last: last.textContent.trim().slice(0, 30), shown: t === last || last.contains(t) };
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
    page.evaluate("() => window.rikuy.runCommand('word-count')")
    page.wait_for_timeout(1000)
    s = page.evaluate(POP)
    check(f'{tag} Word Count opens at its top', s and s['st'] == 0, s)
    check(f'{tag} Word Count shows its title, Pages and Words', s and s['titleShown'] and s['pages'] and s['words'], s)
    check(f'{tag} Word Count still focuses Close', s and s['focus'] == 'Close', s)
    if touch:
        e = page.evaluate(END)
        check(f'{tag} Word Count scrolled to its end: its last row is in view', e['shown'], e)
    close(page)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run(p, 844, 390, True)
        run(p, 932, 430, True)
        run(p, 700, 600, True)
        run(p, 1280, 640, False)
        run(p, 390, 844, True)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
