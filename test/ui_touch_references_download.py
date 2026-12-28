"""References on a touch screen wider than 860 px: Download stands beside the ribbon, and no label is cut.

On a touch screen wider than 860 px Download still stood sticky over the end of the ribbon's row, and
on References at 900x600 the group label "Table of Authorities" ran under it and read "Table of Au".
- On a touch screen (861x600, 900x600, 950x600, 1024x768) Download stands beside the open tab's
  toolbar, after it at the right edge, as on a touch screen up to 860 px wide.
- No label or control that is shown is under Download or cut in two by the toolbar's right edge, at
  rest, part way along, or scrolled to the end, on every ribbon tab.
- References at 900x600: at rest "Table of Authorities" is not shown cut (its group is hidden whole
  until the toolbar is scrolled to it), and scrolled to the end it is shown whole, left of Download.
- Scrolled to the end at 900x600, "Table of Contents" is cut on the left ("of Contents"). That is the
  start of the toolbar scrolling away: scrolled back to the beginning, "Table of Contents" is whole.
- At 1024x768 References shows "Table of Authorities" whole without scrolling.
- File on a touch screen, and a mouse window, keep their layout: Download stays in the toolbar.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle  # noqa: E402

results = []


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)))


STATE = r'''() => {
  const rb = document.getElementById('ribbon');
  const dl = rb.querySelector('.rb-dl');
  const d = dl.getBoundingClientRect();
  const open = [...rb.querySelectorAll('.rb-panel')].find(p => !p.hidden);
  const tb = open.querySelector(':scope > .rb-tb') || open;
  const t = tb.getBoundingClientRect();
  const cs = getComputedStyle(tb);
  const inset = (s) => { const m = /inset\(([^)]*)\)/.exec(s || ''); if (!m) return [0, 0, 0, 0];
    const p = m[1].trim().split(/\s+/).map(parseFloat);
    return p.length === 1 ? [p[0], p[0], p[0], p[0]] : p.length === 2 ? [p[0], p[1], p[0], p[1]] : p.length === 3 ? [p[0], p[1], p[2], p[1]] : p; };
  const ci = inset(cs.clipPath);
  const vl = t.left + (ci[3] || 0), vr = t.right - (ci[1] || 0);
  const under = [], cut = [];
  const seen = (r) => r.width && r.height && Math.min(r.right, vr) - Math.max(r.left, vl) > 0.5;
  const hitsDl = (r) => dl.offsetParent && Math.min(r.right, vr) > d.left + 1 && Math.max(r.left, vl) < d.right - 1 && r.bottom > d.top + 1 && r.top < d.bottom - 1;
  const walker = document.createTreeWalker(tb, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const s = n.textContent.trim(); if (!s) continue;
    const el = n.parentElement; if (!el || !el.offsetParent || dl.contains(el) || el.closest('.sr')) continue;
    if (getComputedStyle(el).visibility === 'hidden') continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    const r = rg.getBoundingClientRect();
    if (!seen(r)) continue;
    if (hitsDl(r)) under.push([s.slice(0, 24), Math.round(r.left), Math.round(r.right)]);
    if (r.left < vr - 1 && r.right > vr + 1) cut.push([s.slice(0, 24), Math.round(r.left), Math.round(r.right), Math.round(vr)]);
  }
  for (const c of tb.querySelectorAll('button, select, input, .fbx')) {
    if (!c.offsetParent || dl.contains(c) || (c.parentElement && c.parentElement.closest('.rb-split'))) continue;
    const r = c.getBoundingClientRect();
    if (!seen(r)) continue;
    const nm = (c.id || String(c.className)).slice(0, 24);
    if (hitsDl(r)) under.push([nm, Math.round(r.left), Math.round(r.right)]);
    if (r.left < vr - 1 && r.right > vr + 1) cut.push([nm, Math.round(r.left), Math.round(r.right), Math.round(vr)]);
  }
  const label = (text) => {
    const w = document.createTreeWalker(tb, NodeFilter.SHOW_TEXT);
    let m;
    while ((m = w.nextNode())) {
      if (m.textContent.trim() !== text) continue;
      const el = m.parentElement; if (!el || !el.offsetParent || getComputedStyle(el).visibility === 'hidden') continue;
      const rg = document.createRange(); rg.selectNodeContents(m);
      const r = rg.getBoundingClientRect();
      if (!r.width) continue;
      const shown = seen(r);
      return { shown, whole: shown && r.left >= vl - 1 && r.right <= vr + 1 && r.right <= d.left + 1,
        l: Math.round(r.left), r: Math.round(r.right), vl: Math.round(vl), vr: Math.round(vr), dl: Math.round(d.left) };
    }
    return { shown: false, whole: false, missing: true };
  };
  return { tab: open.id, dlPos: getComputedStyle(dl).position, dlParent: dl.parentElement.className,
    under, cut, sl: Math.round(tb.scrollLeft), max: Math.round(tb.scrollWidth - tb.clientWidth),
    toa: label('Table of Authorities'), toc: label('Table of Contents') };
}'''

TABS = ['home', 'insert', 'design', 'layout', 'references', 'review', 'view', 'help']


def pick(page, tab):
    page.evaluate("""(t) => { const b = document.getElementById('rt-' + t);
      if (b && b.offsetParent) b.click(); else { const s = document.getElementById('rb-tabsel'); s.value = t; s.dispatchEvent(new Event('change')); } }""", tab)
    page.wait_for_timeout(300)


def scroll_to(page, frac):
    page.evaluate("""(f) => { for (const t of document.querySelectorAll('#ribbon .rb-tb')) t.scrollLeft = (t.scrollWidth - t.clientWidth) * f; }""", frac)
    page.wait_for_timeout(200)


def run_touch(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True)
    settle(page)
    tag = f'{W}x{H} touch'
    for tab in TABS:
        pick(page, tab)
        for frac, where in [(0, 'at rest'), (0.5, 'scrolled half way'), (1, 'scrolled to the end')]:
            scroll_to(page, frac)
            s = page.evaluate(STATE)
            if frac == 0:
                check(f'{tag} {tab}: Download stands beside the toolbar', s['dlPos'] == 'static' and s['dlParent'] == 'rb-panel', (s['dlPos'], s['dlParent']))
            check(f'{tag} {tab}: no shown label or control is under Download or cut at the right edge, {where}',
                  not s['under'] and not s['cut'], (s['under'], s['cut']))
    pick(page, 'references')
    scroll_to(page, 0)
    s0 = page.evaluate(STATE)
    check(f'{tag} references: at rest "Table of Contents" is shown whole', s0['toc']['whole'], s0['toc'])
    if W == 900:
        check(f'{tag} references: at rest "Table of Authorities" is not shown cut', not s0['toa']['shown'] or s0['toa']['whole'], s0['toa'])
    if W == 1024:
        check(f'{tag} references: "Table of Authorities" is shown whole without scrolling', s0['toa']['whole'], s0['toa'])
    scroll_to(page, 1)
    s1 = page.evaluate(STATE)
    check(f'{tag} references: scrolled to the end, "Table of Authorities" is shown whole, left of Download', s1['toa']['whole'], s1['toa'])
    if W == 900:
        scroll_to(page, 0)
        s2 = page.evaluate(STATE)
        check(f'{tag} references: scrolled back to the beginning, "Table of Contents" is whole again', s2['toc']['whole'] and s2['sl'] == 0, (s2['toc'], s2['sl']))
    pick(page, 'file')
    sf = page.evaluate(STATE)
    check(f'{tag} file: Download stays in the File toolbar', sf['dlParent'] == 'rb-tb', (sf['dlPos'], sf['dlParent']))
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


def run_mouse(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=False)
    settle(page)
    tag = f'{W}x{H} mouse'
    pick(page, 'references')
    s = page.evaluate(STATE)
    check(f'{tag}: Download stays sticky at the end of the row', s['dlPos'] == 'sticky' and s['dlParent'] == 'rb-tb', (s['dlPos'], s['dlParent']))
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


with sync_playwright() as p:
    for W, H in [(861, 600), (900, 600), (950, 600), (1024, 768)]:
        run_touch(p, W, H)
    for W, H in [(900, 600), (1024, 768)]:
        run_mouse(p, W, H)

print(f'{sum(results)}/{len(results)} passed')
sys.exit(0 if all(results) else 1)
