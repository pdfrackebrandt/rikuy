"""Table editing on touch screens and in dark mode.

- Insert > Table's grid of sizes and Table Column Alignments stay above the status bar.
- On a phone, Table Properties and Borders and Shading keep their title, tabs, Cancel and OK in
  view when they open and when their content is scrolled to the end.
- Table Column Alignments gives every alignment button, Cancel and Apply a 44 px touch target.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle, load_doc  # noqa: E402

results = []
SHOTS = os.environ.get('TABLE_UX_SHOTS')


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)))


DOC = '\\documentclass{article}\n\\begin{document}\nBefore the table.\n\n\\begin{tabular}{|l|l|l|}\n\\hline\nHead & Other & Third \\\\ \\hline\none & two & three \\\\ \\hline\nfour & five & six \\\\ \\hline\n\\end{tabular}\n\nAfter it.\n\\end{document}\n'

INFO = r'''() => {
  const e = [...document.body.querySelectorAll(':scope > .pop')].find(e => !e.hidden && e.getClientRects().length);
  if (!e) return null;
  const R = q => { const r = q.getBoundingClientRect(); return {l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height}; };
  const hit = q => {
    if (!q || !q.getClientRects().length) return false;
    const r = q.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || r.left < 0 || r.top < 0 || r.right > innerWidth + .5 || r.bottom > innerHeight + .5) return false;
    return [[.5, .5], [.5, .1], [.5, .9]].every(([x, y]) => {
      const t = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
      return t === q || q.contains(t);
    });
  };
  const sb = document.getElementById('status');
  const h = e.querySelector(':scope > .pop-h');
  const tabs = e.querySelector(':scope > .fd-tabs');
  const panel = [...e.children].find(k => k.classList.contains('fd-panel') && !k.hidden);
  const cut = [];
  const area = panel || e;
  const ar = area.getBoundingClientRect();
  for (const q of area.querySelectorAll('button, input:not([type=radio]):not([type=checkbox]), select, .tb-gl, .tb-r, .tb-ck, .nf')) {
    if (!q.getClientRects().length) continue;
    const r = q.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if ((r.top < ar.top - 1 && r.bottom > ar.top + 1) || (r.top < ar.bottom - 1 && r.bottom > ar.bottom + 1))
      cut.push((q.textContent.trim() || q.className).slice(0, 30) + ' ' + Math.round(r.top) + '-' + Math.round(r.bottom));
  }
  const named = {};
  for (const q of e.querySelectorAll('button')) {
    const n = q.getAttribute('aria-label') || q.textContent.trim();
    if (q.getClientRects().length) named[n] = hit(q);
  }
  return {
    cls: e.className, box: R(e),
    sb: sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : innerHeight,
    head: h && R(h), tabs: tabs && R(tabs),
    headOk: h ? hit(h.querySelector('span')) : null,
    tabsOk: tabs ? [...tabs.querySelectorAll('[role=tab]')].every(hit) : null,
    named, cut,
    targets: [...e.querySelectorAll('.tca-seg, .tca-btn')].map(q => [q.textContent.trim(), Math.round(q.getBoundingClientRect().width * 10) / 10, Math.round(q.getBoundingClientRect().height * 10) / 10]),
    lastRow: (() => { const rows = e.querySelectorAll('.tca-row'); const q = rows[rows.length - 1]; return q ? [...q.querySelectorAll('button')].every(hit) : null; })(),
    alignRows: (() => {
      const l = e.querySelector('.tca-list'); if (!l) return null;
      const a = l.getBoundingClientRect();
      return [...l.querySelectorAll('.tca-row')].map(q => { const r = q.getBoundingClientRect(); return r.top >= a.top - 1 && r.bottom <= a.bottom + 1 ? 'whole' : (r.bottom <= a.top + 1 || r.top >= a.bottom - 1 ? 'out' : 'cut'); });
    })(),
  };
}'''


def caret(page):
    page.evaluate('''() => { const g = window.rikuy, p = g.files.get('main.tex').indexOf('two'); document.getElementById('pages').focus(); g.caretToCell('main.tex', p); }''')
    settle(page, 150)


def close(page):
    page.evaluate("() => window.rikuy.closePop()")
    settle(page, 100)


def open_cmd(page, c):
    close(page)
    caret(page)
    page.evaluate('(c) => window.rikuy.runCommand(c)', c)
    settle(page, 400)
    return page.evaluate(INFO)


def scroll(page, end=True):
    page.evaluate('''(end) => {
      const e = [...document.body.querySelectorAll(':scope > .pop')].find(e => !e.hidden && e.getClientRects().length);
      if (!e) return;
      for (const q of [e, ...e.children]) {
        const o = getComputedStyle(q).overflowY;
        if (o === 'auto' || o === 'scroll') q.scrollTop = end ? q.scrollHeight : 0;
      }
    }''', end)
    settle(page, 200)
    return page.evaluate(INFO)


def shot(page, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        page.screenshot(path=os.path.join(SHOTS, name + '.png'))


def phone(p, dark):
    b, page, errs = open_page(p, width=390, height=844, touch=True, dark=dark, layout='print')
    settle(page); load_doc(page, DOC); settle(page)
    tag = '390x844' + (' dark' if dark else '')
    for c, label in [('table-properties', 'Table Properties'), ('borders-shading', 'Borders and Shading')]:
        s = open_cmd(page, c)
        for state in ['opens', 'scrolled to the end']:
            if state != 'opens':
                s = scroll(page)
            shot(page, f'{tag.replace(" ", "-")}-{c}-{"open" if state == "opens" else "end"}')
            ok = bool(s) and s['headOk'] and s['tabsOk'] and s['named'].get('Close') and s['named'].get('Cancel') and s['named'].get('OK') and s['tabs']['t'] >= s['head']['b'] - 1
            check(f'{tag} {label} {state}: title, Close, tabs, Cancel and OK in view', ok, s and {k: s[k] for k in ['head', 'tabs', 'headOk', 'tabsOk', 'named']})
    s = open_cmd(page, 'table-properties')
    check(f'{tag} Table Properties opens with no field or button cut', s and not s['cut'], s and s['cut'])
    s = scroll(page)
    check(f'{tag} Table Properties scrolled to the end: no field or button cut', s and not s['cut'], s and s['cut'])
    s = open_cmd(page, 'borders-shading')
    page_border = s and next((v for k, v in s['named'].items() if k.startswith('Page Border')), False)
    check(f'{tag} Borders and Shading opens with Page Border wholly in view', page_border and not s['cut'], s and (s['named'], s['cut']))

    s = open_cmd(page, 'insert-table-dialog')
    check(f'{tag} Insert Table opens with its title, Cancel and OK in view', s and s['headOk'] and s['named'].get('Cancel') and s['named'].get('OK'), s and s['named'])
    s = open_cmd(page, 'edit-table-column-alignments')
    shot(page, f'{tag.replace(" ", "-")}-align')
    check(f'{tag} Column Alignments: every alignment button, Cancel and Apply at least 44 px', s and len(s['targets']) == 14 and all(w >= 44 and h >= 44 for _, w, h in s['targets']), s and s['targets'])
    check(f'{tag} Column Alignments: last row, Cancel and Apply can be pressed', s and s['lastRow'] and s['named'].get('Cancel') and s['named'].get('Apply'), s and s['named'])
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def wide(p, W, H, touch, dark=False):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, dark=dark, layout='print')
    settle(page); load_doc(page, DOC); settle(page)
    tag = f'{W}x{H}' + (' touch' if touch else '') + (' dark' if dark else '')
    fn = tag.replace(' ', '-')
    close(page)
    caret(page)
    page.evaluate('''() => { const t = [...document.querySelectorAll('#rb-tabs [role=tab]')].find(t => t.textContent.trim() === 'Insert' && !t.hidden); if (t) t.click(); }''')
    settle(page, 300)
    s = None
    arrow = page.locator('.rb-split:has([data-cmd="insert-table"]) .rb-x')
    for i in range(arrow.count()):
        if arrow.nth(i).is_visible():
            arrow.nth(i).click()
            settle(page, 400)
            break
    s = page.evaluate(INFO)
    if s and 'pop-tpick' in s['cls']:
        s = scroll(page)
    shot(page, fn + '-picker-end')
    picker = bool(s) and 'pop-tpick' in s['cls']
    check(f'{tag} Insert Table picker stays above the status bar', picker and s['box']['b'] <= s['sb'] + .5 and s['box']['t'] >= 0 and s['box']['l'] >= 0 and s['box']['r'] <= W, s and (s['cls'], s['box'], s['sb']))
    last = s and next((v for k, v in s['named'].items() if k.startswith('Table from Data File')), False)
    check(f'{tag} Insert Table picker: Table from Data File can be pressed', picker and last, s and s['named'])

    s = open_cmd(page, 'edit-table-column-alignments')
    shot(page, fn + '-align')
    check(f'{tag} Column Alignments stays above the status bar with Cancel and Apply in view', s and s['box']['b'] <= s['sb'] + .5 and s['named'].get('Cancel') and s['named'].get('Apply'), s and {k: s[k] for k in ['box', 'sb', 'named']})
    if touch:
        check(f'{tag} Column Alignments: every alignment button, Cancel and Apply at least 44 px', s and len(s['targets']) == 14 and all(w >= 44 and h >= 44 for _, w, h in s['targets']), s and s['targets'])
        if H <= 440:
            check(f'{tag} Column Alignments shows whole rows and no cut row', s and s['alignRows'] and s['alignRows'].count('whole') == 2 and 'cut' not in s['alignRows'], s and s['alignRows'])
    s = scroll(page)
    check(f'{tag} Column Alignments: the last column can be reached', s and s['lastRow'], s and s['alignRows'])
    if s:
        page.locator('.pop-tbl-align .tca-seg[data-col="2"][data-align="c"]').click()
        page.locator('.pop-tbl-align [data-action="apply"]').click()
        settle(page, 300)
        src = page.evaluate("() => window.rikuy.files.get('main.tex')")
        check(f'{tag} Column Alignments applies the chosen alignment', '{|l|l|c|}' in src, src)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        phone(p, False)
        phone(p, True)
        wide(p, 844, 390, True)
        wide(p, 844, 390, True, True)
        wide(p, 1024, 768, False)
        wide(p, 1440, 900, False, True)
    print('\nSummary: %d/%d passed' % (sum(results), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
