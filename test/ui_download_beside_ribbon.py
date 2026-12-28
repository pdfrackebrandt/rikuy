"""The Download button on a touch screen up to 860 px wide stands beside the ribbon's controls, not over them.

On a touch screen up to 860 px wide the ribbon is one row that scrolls sideways, and Download stood
sticky over the end of that row, so the controls that ran on under it were cut: at 800x500 "Styles"
read "Styl", at 600x900 the font-size box was covered, and at 390x844 the Font group was hidden under it.
- There the open tab's toolbar now scrolls beside Download, which stands after it at the right edge,
  and the tab selector stays in place while the toolbar scrolls.
- No control that is shown is under Download or cut in two by the toolbar's right edge, at rest or
  scrolled to the end, on every ribbon tab.
- Scrolled to the end, the tab's last control is shown whole, left of Download.
- The ribbon stays one short row (under 60 px).
- Changing tab starts the new tab's toolbar at its beginning.
- A mouse window (800x500, 1280x800) keeps Download sticky at the end of the row. A touch screen
  wider than 860 px has the same layout beside Download (ui_touch_references_download.py).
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
  const tb = open.querySelector(':scope > .rb-tb');
  const t = tb.getBoundingClientRect();
  const cs = getComputedStyle(tb);
  let clipR = 0;
  const m = /inset\(([^)]*)\)/.exec(cs.clipPath || '');
  if (m) { const parts = m[1].trim().split(/\s+/); clipR = parseFloat(parts[1] || parts[0]) || 0; }
  const rr = rb.getBoundingClientRect();
  const scrolls = /(auto|scroll)/.test(cs.overflowX);
  const vl = scrolls ? t.left : Math.max(t.left, rr.left);
  const vr = scrolls ? t.right - clipR : rr.right;
  const ctrls = [...tb.querySelectorAll('button, select, input, .fbx')].filter(x => x.offsetParent && !dl.contains(x)
    && !(x.parentElement && x.parentElement.closest('.rb-split')) && !(x.tagName === 'INPUT' && x.closest('.fbx')));
  const name = (x) => (x.id || String(x.className)).slice(0, 24);
  const under = [], cut = [];
  let lastWhole = null;
  for (const c of ctrls) {
    const r = c.getBoundingClientRect();
    if (!r.width) continue;
    const visL = Math.max(r.left, vl), visR = Math.min(r.right, vr);
    if (visR - visL <= 1) continue;
    if (visR > d.left + 1 && visL < d.right - 1 && r.bottom > d.top + 1 && r.top < d.bottom - 1) under.push([name(c), Math.round(r.left), Math.round(r.right)]);
    if (r.left < vr - 1 && r.right > vr + 1 && r.left >= vl - 1) cut.push([name(c), Math.round(r.left), Math.round(r.right), Math.round(vr)]);
  }
  const last = ctrls.length ? ctrls[ctrls.length - 1] : null;
  if (last) {
    const r = last.getBoundingClientRect();
    lastWhole = { id: name(last), l: Math.round(r.left), r: Math.round(r.right), whole: r.left >= vl - 3 && r.right <= vr + 1 && r.right <= d.left + 1 };
  }
  const sel = document.getElementById('rb-tabsel');
  const sr = sel && sel.getClientRects().length ? sel.getBoundingClientRect() : null;
  return { tab: open.id, h: Math.round(rr.height), dlPos: getComputedStyle(dl).position, dlParent: dl.parentElement.className,
    dl: [Math.round(d.left), Math.round(d.right)], win: [Math.round(vl), Math.round(vr)], under, cut, last: lastWhole,
    sel: sr && [Math.round(sr.left), Math.round(sr.right)], tbScroll: Math.round(tb.scrollLeft) };
}'''

TABS = ['home', 'insert', 'design', 'layout', 'references', 'review', 'view', 'help']


def pick(page, tab):
    page.evaluate("""(t) => { const b = document.getElementById('rt-' + t);
      if (b && b.offsetParent) b.click(); else { const s = document.getElementById('rb-tabsel'); s.value = t; s.dispatchEvent(new Event('change')); } }""", tab)
    page.wait_for_timeout(250)


def scroll_end(page):
    page.evaluate("() => { const rb = document.getElementById('ribbon'); rb.scrollLeft = rb.scrollWidth; for (const t of rb.querySelectorAll('.rb-tb, .rb-panel')) t.scrollLeft = t.scrollWidth; }")
    page.wait_for_timeout(250)


def run_touch(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True)
    settle(page)
    tag = f'{W}x{H} touch'
    for tab in TABS:
        pick(page, tab)
        s0 = page.evaluate(STATE)
        scroll_end(page)
        s1 = page.evaluate(STATE)
        check(f'{tag} {tab}: the ribbon stays one short row', s0['h'] < 60, s0['h'])
        check(f'{tag} {tab}: no shown control is under Download or cut at the right edge, at rest',
              not s0['under'] and not s0['cut'], (s0['under'], s0['cut'], s0['win'], s0['dl']))
        check(f'{tag} {tab}: no shown control is under Download or cut at the right edge, scrolled to the end',
              not s1['under'] and not s1['cut'], (s1['under'], s1['cut'], s1['win'], s1['dl']))
        check(f'{tag} {tab}: scrolled to the end, the last control is whole and left of Download',
              bool(s1['last'] and s1['last']['whole']), s1['last'])
        if s0['sel']:
            check(f'{tag} {tab}: the tab selector stays in place while the toolbar scrolls', s1['sel'] == s0['sel'], (s0['sel'], s1['sel']))
    # a tab change starts the toolbar at its beginning
    pick(page, 'home')
    scroll_end(page)
    pick(page, 'insert')
    si = page.evaluate(STATE)
    pick(page, 'home')
    sh = page.evaluate(STATE)
    check(f'{tag}: changing tab starts the toolbar at its beginning', si['tbScroll'] == 0 and sh['tbScroll'] == 0, (si['tbScroll'], sh['tbScroll']))
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


def run_other(p, W, H, touch):
    b, page, errs = open_page(p, width=W, height=H, touch=touch)
    settle(page)
    tag = f'{W}x{H}' + (' touch' if touch else ' mouse')
    s = page.evaluate(STATE)
    check(f'{tag}: Download stays sticky at the end of the row', s['dlPos'] == 'sticky' and s['dlParent'] == 'rb-tb', (s['dlPos'], s['dlParent']))
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


with sync_playwright() as p:
    for W, H in [(390, 844), (600, 900), (667, 375), (740, 360), (800, 500), (844, 390), (860, 600)]:
        run_touch(p, W, H)
    # (a wider touch screen too, since the same layout reaches it: References at 900x600)
    for W, H, t in [(800, 500, False), (1280, 800, False)]:
        run_other(p, W, H, t)

print(f'{sum(results)}/{len(results)} passed')
sys.exit(0 if all(results) else 1)
