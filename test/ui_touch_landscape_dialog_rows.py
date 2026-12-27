"""Font, Page setup, Paragraph, Cross-reference, Insert Table and Import CSV / TSV on a touch
screen in landscape: the row the pinned buttons covered.

- On a touch screen in landscape (844x390, 932x430 and 667x375), these dialogs opened with their
  pinned buttons over the next row:
  - Font: the Font color, Underline style and Underline color drop-downs were hidden, and their
    labels were cut off.
  - Page setup: the buttons cut through the Gutter row.
  - Paragraph: the buttons cut through the Indentation section.
  - Cross-reference: the buttons cut through the "For which" list.
  - Insert Table: "AutoFit behavior" showed, but its options were hidden.
  - Import CSV / TSV: the Header row checkboxes were below the visible part.
  The title and button rows are a little tighter there, the Font and Paragraph tabs share the
  title row, and the dialogs use the width to put rows side by side, so these are in view on open.
- The pinned buttons stay in view, the dialogs open at their top and stay above the status bar.
- A 1280x640 desktop window and a 390x844 phone keep their usual layout.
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

# Each target: a label, and JS returning the elements that must be wholly above the pinned buttons.
TARGETS = {
    'font-dialog': [
        ('Font color, Underline style and Underline color', '''(() => { const p = document.querySelector('.pop.pop-font');
          return [...p.querySelectorAll('.fd-l')].filter(l => /^(Font color|Underline style|Underline color)$/.test(l.textContent.trim()))
            .flatMap(l => { const c = l.parentElement.querySelector('select, input'); return c ? [l, c] : [l]; }); })()'''),
    ],
    'page-setup': [
        ('Gutter row', '''(() => { const g = document.getElementById('ps-gutter'); const row = g.closest('.ps-row, .ps-grid > *, label') || g.parentElement;
          const sec = g.closest('.ps-sec'); const mir = [...sec.querySelectorAll('.ps-check')];
          return [row, g, ...mir]; })()'''),
    ],
    'paragraph-settings': [
        ('Indentation row', '''(() => { const secs = [...document.querySelectorAll('.pop.pop-pd .pd-panel')].find(x => x.getClientRects().length).querySelectorAll('.pd-sec');
          return [...secs[1].querySelectorAll('legend, label, input, select, span')]; })()'''),
    ],
    'cross-reference': [
        ('"For which" list', '''(() => { const p = [...document.body.querySelectorAll(':scope > .pop')].filter(e => !e.hidden && e.getClientRects().length).pop();
          const cap = p.querySelector('.refs-cap'); const list = p.querySelector('.refs-list'); return [cap, list].filter(Boolean); })()'''),
    ],
    'insert-table-dialog': [
        ('AutoFit behavior options', '''(() => { const p = [...document.body.querySelectorAll(':scope > .pop')].filter(e => !e.hidden && e.getClientRects().length).pop();
          const gl = [...p.querySelectorAll('.tb-gl')].find(g => /AutoFit behavior/.test(g.textContent));
          const box = gl.closest('.tb-radios') || gl.parentElement;
          return [gl, ...box.querySelectorAll('input, span, label')].filter(e => e.getClientRects().length); })()'''),
    ],
    'import-csv-table': [
        ('Delimiter row and Header row checkboxes', r'''(() => { const p = document.querySelector('.pop.pop-tableio');
          const lab = [...p.querySelectorAll('.tio-controls .tio-lab')].find(l => /^\s*Delimiter/.test(l.textContent));
          const ck = [...p.querySelectorAll('.tio-ck')].filter(l => /Header row|Booktabs rules|Right-align numeric columns/.test(l.textContent));
          return [lab, lab.querySelector('select'), ...ck]; })()'''),
    ],
}

G = r'''([sels]) => {
  const e = [...document.body.querySelectorAll(':scope > .pop')].filter(e => !e.hidden && e.getClientRects().length).pop();
  if (!e) return null;
  const foot = e.querySelector(':scope > :is(.pop-row, .fd-btns, .tb-btns, .tio-acts):last-child');
  const ft = foot.getBoundingClientRect().top;
  const sb = document.getElementById('status');
  const shown = q => { const r = q.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) return false;
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === q || q.contains(t) || (t && t.contains(q)); };
  const out = { st: Math.round(e.scrollTop), cls: e.className, bottom: Math.round(e.getBoundingClientRect().bottom),
    sbTop: Math.round(sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : innerHeight),
    footTop: Math.round(ft), width: Math.round(e.getBoundingClientRect().width),
    btns: [...foot.querySelectorAll('button')].filter(b => b.getClientRects().length).map(b => [b.textContent.trim(), shown(b)]),
    targets: [] };
  for (const [name, src] of sels) {
    const els = eval(src).filter(q => q && q.getClientRects().length);
    out.targets.push({ name, n: els.length, bad: els.filter(q => !(shown(q) && (foot.contains(q) || q.getBoundingClientRect().bottom <= ft + 0.5)))
      .map(q => (q.tagName + ' ' + (q.textContent || '').trim()).slice(0, 40) + ' b' + Math.round(q.getBoundingClientRect().bottom)) });
  }
  // headings and notes that are partly behind the buttons
  out.cut = [...e.querySelectorAll('legend, .fd-note')].filter(q => q.getClientRects().length).filter(q => {
    const r = q.getBoundingClientRect(); if (!(r.top < ft - 0.5 && r.bottom > ft + 0.5)) return false;
    const t = document.elementFromPoint(r.left + Math.min(r.width / 2, 20), (r.top + ft) / 2); return t === q || q.contains(t); })
    .map(q => (q.textContent || '').trim().slice(0, 30));
  return out;
}'''


def open_dialog(page, cmd):
    click_text(page, 'After.', 0)
    page.wait_for_timeout(300)
    page.evaluate(f"() => window.rikuy.runCommand('{cmd}')")
    page.wait_for_timeout(900)
    page.evaluate("() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; }")


def run_touch(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H} touch'
    for cmd, sels in TARGETS.items():
        open_dialog(page, cmd)
        s = page.evaluate(G, [[(n, src) for n, src in sels]])
        check(f'{tag} {cmd} opens at its top', s and s['st'] == 0, s)
        for t in (s['targets'] if s else []):
            check(f"{tag} {cmd} opens with its {t['name']} in view, clear of the pinned buttons",
                  t['n'] > 0 and not t['bad'], t)
        check(f'{tag} {cmd} keeps its pinned buttons in view', s and s['btns'] and all(ok for _, ok in s['btns']), s and s['btns'])
        if s and 'sheet-mode' not in s['cls']:
            check(f'{tag} {cmd} stays above the status bar', s['bottom'] <= s['sbTop'] + 1, (s['bottom'], s['sbTop']))
        page.keyboard.press('Escape')
        page.wait_for_timeout(300)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


LAYOUT = '''() => {
  const e = [...document.body.querySelectorAll(':scope > .pop')].filter(e => !e.hidden && e.getClientRects().length).pop();
  if (!e) return null;
  const tabs = e.querySelector(':scope > :is(.fd-tabs, .pd-tabs)');
  const h = e.querySelector(':scope > .pop-h');
  return { w: Math.round(e.getBoundingClientRect().width),
    tabsBelowTitle: tabs ? tabs.getBoundingClientRect().top >= h.getBoundingClientRect().bottom - 1 : null,
    controlsRow: (() => { const c = e.querySelector('.tio-controls'); return c ? getComputedStyle(c).flexDirection : null; })() };
}'''


def run_unchanged(p, W, H, touch):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H}' + (' touch' if touch else ' desktop')
    for cmd in TARGETS:
        open_dialog(page, cmd)
        s = page.evaluate(LAYOUT)
        if s['tabsBelowTitle'] is not None:
            check(f'{tag} {cmd} keeps its tabs on their own row under the title', s['tabsBelowTitle'], s)
        if s['controlsRow'] is not None:
            check(f'{tag} {cmd} keeps its Delimiter and checkboxes stacked', s['controlsRow'] == 'column', s)
        page.keyboard.press('Escape')
        page.wait_for_timeout(300)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        run_touch(p, 844, 390)
        run_touch(p, 932, 430)
        run_touch(p, 667, 375)
        run_unchanged(p, 1280, 640, False)
        run_unchanged(p, 390, 844, True)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
