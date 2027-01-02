"""Ribbon labels at middle window widths, and the side panel's tabs on a touch screen in landscape.

(a) From 900 to 1280 px wide, ribbonFit gives steps back, the last first, where the row still fits.
    The steps that take no control share one chain, and once one of them could not be given back the
    earlier ones were not tried, so groups kept their button labels hidden with room left on the
    ribbon: at 1024 px Insert's Pages, Header & Footer and Text, Layout's Paragraph and Document
    Setup, References' Citations & Bibliography and Captions, Review's Versions, View's Movement,
    and at 1024 px Home's Paste, Find, Replace and Select (rb-fold).
- On every ribbon tab at 900, 1024, 1152 and 1280 px (mouse), and at 1024x600 and 1180x820 with
  touch, no laid out group keeps its names hidden (nm) if showing them leaves the row fitting, and
  the row's names (rb-fold) are not hidden if showing them leaves the row fitting.
- At 1600 px every tab shows its labels as before (nothing is hidden there).

(b) On a touch screen in landscape up to 980 px wide (844x390, 932x430, 740x360) the side panel
    listed its actions by name above its tabs, which on a short screen were below the fold.
- The tabs (Outline, Problems, Review, Git) now come first, wholly in view, above the actions.
- A phone in portrait (390x844) and a mouse window (844x390) keep the actions above the tabs.
- A touch screen wider than 980 px (1024x600) has no actions list, and its tabs stay first.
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


TABS = ['home', 'insert', 'design', 'layout', 'references', 'review', 'view', 'help']

MEAS = r'''() => {
  const rb = document.getElementById('ribbon');
  const open = [...rb.querySelectorAll('.rb-panel')].find(p => !p.hidden);
  const dl = rb.querySelector('.rb-dl');
  const rr = rb.getBoundingClientRect();
  const gs = [...open.querySelectorAll('.rb-grp, .sep')].filter(x => x.offsetParent);
  const last = Math.max(...gs.map(x => x.getBoundingClientRect().right));
  const dlL = dl && dl.offsetParent ? dl.getBoundingClientRect().left : rr.right;
  return { last, dlL, right: rr.right, sw: rb.scrollWidth, cw: rb.clientWidth,
    fits: last <= dlL + 1 && rb.scrollWidth <= rb.clientWidth + 1 };
}'''

def pick(page, tab):
    page.evaluate("""(t) => { const b = document.getElementById('rt-' + t);
      if (b && b.offsetParent) b.click(); else { const s = document.getElementById('rb-tabsel'); s.value = t; s.dispatchEvent(new Event('change')); } }""", tab)
    page.wait_for_timeout(300)


def try_restore(page, group):
    """Show the labels the fit hid (a group's names, or the row's with group None) and measure the row."""
    js = """(g) => { const rb = document.getElementById('ribbon');
      if (g === null) rb.classList.remove('rb-fold');
      else rb.querySelector('.rb-panel:not([hidden]) .rb-grp[data-group="' + g + '"]').classList.remove('nm'); }"""
    back = """(g) => { const rb = document.getElementById('ribbon');
      if (g === null) rb.classList.add('rb-fold');
      else rb.querySelector('.rb-panel:not([hidden]) .rb-grp[data-group="' + g + '"]').classList.add('nm'); }"""
    page.evaluate(js, group)
    m = page.evaluate(MEAS)
    page.evaluate(back, group)
    return m


def run_ribbon(p, W, H, touch):
    b, page, errs = open_page(p, width=W, height=H, touch=touch)
    settle(page, 600)
    tag = f'{W}x{H}' + (' touch' if touch else '')
    for tab in TABS:
        pick(page, tab)
        hidden = page.evaluate("""() => { const rb = document.getElementById('ribbon'); const open = [...rb.querySelectorAll('.rb-panel')].find(p => !p.hidden);
          return { nm: [...open.querySelectorAll('.rb-grp.nm:not(.folded)')].map(g => g.dataset.group), fold: rb.classList.contains('rb-fold') }; }""")
        could = []
        for g in hidden['nm']:
            m = try_restore(page, g)
            if m['fits']:
                could.append([g, round(m['last']), round(m['dlL'])])
        check(f'{tag} {tab}: no group hides its labels while they fit', not could, could)
        if hidden['fold']:
            m = try_restore(page, None)
            check(f'{tag} {tab}: the row keeps its labels hidden (rb-fold) only where they do not fit', not m['fits'], m)
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


NAV = r'''() => {
  const n = document.getElementById('nav');
  const t = n.querySelector('.nav-tabs'), a = document.getElementById('nav-acts');
  const tr = t.getBoundingClientRect(), ar = a.getBoundingClientRect();
  const nr = n.getBoundingClientRect();
  const tabs = [...t.querySelectorAll('.nav-tab')].map(x => { const r = x.getBoundingClientRect(); return [x.textContent.trim(), Math.round(r.top), Math.round(r.bottom), Math.round(r.left), Math.round(r.right)]; });
  return { tabsTop: Math.round(tr.top), tabsBot: Math.round(tr.bottom), actsShown: !!a.offsetParent && ar.height > 0, actsTop: Math.round(ar.top),
    navTop: Math.round(nr.top), navBot: Math.round(nr.bottom), tabs };
}'''


def run_nav(p, W, H, touch, tabs_first):
    b, page, errs = open_page(p, width=W, height=H, touch=touch)
    settle(page, 600)
    tag = f'{W}x{H}' + (' touch' if touch else ' mouse')
    page.click('#b-nav')
    settle(page, 400)
    s = page.evaluate(NAV)
    if tabs_first:
        if s['actsShown']:
            check(f'{tag}: the side panel tabs come before its actions', s['tabsBot'] <= s['actsTop'] + 1, s)
        else:
            check(f'{tag}: the side panel has no actions list, and its tabs come first', s['tabsTop'] <= s['navTop'] + 2, s)
        whole = all(t[1] >= s['navTop'] - 1 and t[2] <= min(s['navBot'], H) + 1 for t in s['tabs'])
        check(f'{tag}: every panel tab is wholly in view', whole and len(s['tabs']) == 4, s)
    else:
        check(f'{tag}: the side panel keeps its actions above its tabs', s['actsShown'] and s['actsTop'] < s['tabsTop'], s)
    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


with sync_playwright() as p:
    for W in [900, 1024, 1152, 1280]:
        run_ribbon(p, W, 800, False)
    for W, H in [(1024, 600), (1180, 820)]:
        run_ribbon(p, W, H, True)
    for W, H in [(844, 390), (932, 430), (740, 360)]:
        run_nav(p, W, H, True, True)
    run_nav(p, 1024, 600, True, True)
    run_nav(p, 390, 844, True, False)
    run_nav(p, 844, 390, False, False)

print(f'{sum(results)}/{len(results)} passed')
sys.exit(0 if all(results) else 1)
