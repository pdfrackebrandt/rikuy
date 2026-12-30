"""Phone bottom sheets and menus end above the status bar.

On a portrait phone (390x844, 360x740, 360x780) every bottom sheet and menu sat 8 px above the
bottom of the window, so the status bar covered its last item: New from template, Recent
documents, Set as default, Export as, the Download list, the Review menus (Display for Review,
Show Markup, Compare Documents), the equation's context menu, Find and Replace, Go To, the
Styles, Spelling and Thesaurus panes, and the other ribbon menus.
- Each sheet and menu found by opening every ribbon menu button of each tab, these commands and
  the equation's context menu now ends at or above the status bar's top.
- Scrolled to its end, its last item is wholly inside it and above the status bar.
- The status bar keeps its height.
- A touch screen in landscape (844x390) keeps its menus where they were.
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


DOC = '\\documentclass{article}\n\\begin{document}\nBefore $x^2+y^2=z^2$ after.\n\n\\begin{tabular}{ll}\nA & B\\\\\nC & D\\\\\n\\end{tabular}\n\nAfter.\n\\end{document}\n'
TABS = ['rt-file', 'rt-home', 'rt-insert', 'rt-design', 'rt-layout', 'rt-references', 'rt-review', 'rt-view', 'rt-help']
CMDS = ['new-template', 'recent', 'set-default', 'export-as', 'display-for-review', 'show-markup', 'find', 'replace', 'go-to',
        'styles-pane', 'spelling', 'thesaurus', 'font-dialog', 'paragraph-settings', 'page-setup', 'word-count', 'zoom-dialog',
        'shortcuts-sheet', 'help', 'more-symbols', 'line-numbers', 'page-number', 'watermark', 'table-properties']

SCAN = '''() => {
  const sb = document.getElementById('status');
  const sbr = sb && sb.getClientRects().length ? sb.getBoundingClientRect() : null;
  const sbTop = sbr ? sbr.top : innerHeight;
  const out = [];
  for (const e of document.querySelectorAll('body *')) {
    if (!e.getClientRects().length) continue;
    const cs = getComputedStyle(e);
    if (cs.position !== 'fixed') continue;
    const r = e.getBoundingClientRect();
    if (r.width < 100 || r.height < 40 || r.bottom < innerHeight * 0.5) continue;
    if (['status', 'desk', 'main', 'pages', 'ribbon', 'bar', 'toast'].includes(e.id) || e.classList.contains('rb-kt-layer') || e.classList.contains('toast')) continue;
    if (e.classList.contains('pop-sp')) continue;
    out.push({ el: e, cls: e.className.toString().slice(0, 80), label: e.getAttribute('aria-label') || e.id, top: r.top, bot: r.bottom, sbTop, sbH: sbr ? sbr.height : 0 });
  }
  window.__sheets = out.map(o => o.el);
  return out.map(({ el, ...o }) => ({ ...o, top: Math.round(o.top), bot: Math.round(o.bot), sbTop: Math.round(o.sbTop), sbH: Math.round(o.sbH) }));
}'''

END = '''() => {
  const res = [];
  for (const e of window.__sheets || []) {
    for (const s of [...e.querySelectorAll('*'), e]) if (s.scrollHeight > s.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(s).overflowY)) s.scrollTop = s.scrollHeight;
    const sb = document.getElementById('status');
    const sbTop = sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : innerHeight;
    const items = [...e.querySelectorAll('button, [role^="menuitem"], [role="option"], input, select, a[href], label, .chk-row')].filter(x => x.getClientRects().length && !x.classList.contains('pop-x') && !x.closest('.pop-x'));
    const q = items[items.length - 1];
    if (!q) { res.push({ n: 0 }); continue; }
    const r = q.getBoundingClientRect(); const er = e.getBoundingClientRect();
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    res.push({ n: items.length, txt: q.textContent.trim().slice(0, 30) || q.id, top: Math.round(r.top), bot: Math.round(r.bottom),
      shown: r.top >= er.top - 1 && r.bottom <= er.bottom + 1 && r.bottom <= sbTop + 1 && (t === q || q.contains(t) || (t && t.contains(q))) });
  }
  return res;
}'''

BTNS = '''() => [...document.querySelectorAll('#ribbon button, #ribbon [role=button]')].filter(b => b.getClientRects().length && b.id && (b.getAttribute('aria-haspopup') || /-x$/.test(b.id))).map(b => b.id)'''

RELOAD = '''() => { for (const e of document.querySelectorAll('.pop, .fr, .stp, .sp-pane')) if (!e.hidden) e.hidden = true; }'''


def measure(page, tag, name, phone=True):
    page.wait_for_timeout(600)
    sheets = page.evaluate(SCAN)
    if not sheets:
        return 0
    ends = page.evaluate(END)
    for s, e in zip(sheets, ends):
        if phone:
            check(f'{tag} {name} [{s["label"] or s["cls"]}] ends above the status bar', s['bot'] <= s['sbTop'] + 1, s)
            if e.get('n', 0):
                check(f'{tag} {name} [{s["label"] or s["cls"]}] scrolled to its end: its last item is wholly visible above the status bar', e.get('shown'), e)
        else:
            s['sheet'] = 'sheet-mode' in s['cls']
    return len(sheets)


def fresh(page):
    page.reload()
    settle(page)
    load_doc(page, DOC)
    settle(page)


def run(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    tag = f'{W}x{H}'
    sb0 = page.evaluate("() => Math.round(document.getElementById('status').getBoundingClientRect().height)")
    found = 0
    for t in TABS:
        page.evaluate("(t) => document.getElementById(t).click()", t)
        page.wait_for_timeout(300)
        ids = page.evaluate(BTNS)
        for bid in ids:
            page.evaluate("(t) => document.getElementById(t).click()", bid)
            found += measure(page, tag, f'{t} {bid}')
            fresh(page)
            page.evaluate("(t) => document.getElementById(t).click()", t)
            page.wait_for_timeout(250)
        fresh(page)
    for c in CMDS:
        click_text(page, 'Before', 0)
        try:
            page.evaluate(f"() => window.rikuy.runCommand('{c}')")
        except Exception as ex:
            print('note', c, str(ex)[:80])
        found += measure(page, tag, c)
        fresh(page)
    # the equation's context menu (a long press on a phone)
    page.evaluate("() => { const a = document.querySelector('#pages .atom'); const r = a.getBoundingClientRect(); window.rikuy.eqContextMenu(a, r.left + r.width / 2, r.top + r.height / 2, true); }")
    n = measure(page, tag, 'equation context menu')
    check(f'{tag} equation context menu opens', n > 0)
    found += n
    fresh(page)
    check(f'{tag} found the phone sheets and menus ({found})', found >= 40, found)
    sb1 = page.evaluate("() => Math.round(document.getElementById('status').getBoundingClientRect().height)")
    check(f'{tag} the status bar keeps its height ({sb0})', sb0 == sb1 and sb0 >= 44, (sb0, sb1))
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def landscape(p):
    b, page, errs = open_page(p, width=844, height=390, touch=True, layout='print')
    settle(page)
    load_doc(page, DOC)
    settle(page)
    page.evaluate("() => window.rikuy.runCommand('display-for-review')")
    page.wait_for_timeout(600)
    s = page.evaluate(SCAN)
    check('844x390 Display for Review is not a bottom sheet and stays above the status bar', s and 'sheet-mode' not in s[0]['cls'] and s[0]['bot'] <= s[0]['sbTop'] + 1, s)
    check('844x390 zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        for W, H in [(390, 844), (360, 740), (360, 780)]:
            run(p, W, H)
        landscape(p)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
