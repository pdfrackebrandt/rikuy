"""The navigation panel on a short screen up to 980 px wide scrolls, so its actions and the outline can be reached.

On a screen up to 980 px wide the panel lists the bar's actions by name (Download PDF, Share, Help, ...)
above the Outline, Problems, Review and Git tabs. Where the screen is too short for the outline under
those actions (844x390 and 667x375 touch landscape, a 390x620 phone, a 980x860 touch tablet, a 900x500
window) the actions ran past the status bar and the outline was squeezed to a sliver under its own
sticky search and tools, so Undo options, Help, the tabs and the headings could not be reached.
- There the panel now scrolls as one: Help and the last heading are in view and can be tapped once
  scrolled to.
- The outline's search, tabs, "Filter headings" and tools stay stuck to the top of the panel while its
  headings scroll under them, whole, not cut at the panel's top.
- The panel ends at the status bar, so nothing in it is covered by the status bar.
- Where the outline can be reached by scrolling it alone (a 390x820 or 390x844 phone, 768x1024,
  844x900), the outline still scrolls on its own and the action list stays in place.
- A desktop window wider than 980 px (1280x640) is unchanged.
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


STATE = '''() => {
  const nav = document.getElementById('nav');
  const sb = document.getElementById('status');
  const nb = nav.getBoundingClientRect();
  const sbTop = sb && sb.getClientRects().length ? sb.getBoundingClientRect().top : innerHeight;
  const find = (txt) => [...nav.querySelectorAll('button')].find(b => b.getClientRects().length && b.textContent.trim() === txt);
  const seen = (b) => {
    if (!b) return { found: false };
    b.scrollIntoView({ block: 'nearest' });
    const r = b.getBoundingClientRect();
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { found: true, top: Math.round(r.top), bot: Math.round(r.bottom), navTop: Math.round(nb.top), navBot: Math.round(nb.bottom),
      ok: r.top >= nb.top - 1 && r.bottom <= nb.bottom + 1 && r.bottom <= sbTop + 1 && !!(t && (b.contains(t) || t.contains(b))) };
  };
  const first = find('Download PDF');
  const firstTop = () => first ? Math.round(first.getBoundingClientRect().top) : null;
  const firstBefore = firstTop();
  const help = seen(find('Help'));
  const items = [...nav.querySelectorAll('.nav-body .nav-item')].filter(e => e.getClientRects().length);
  const last = items[items.length - 1];
  if (last) last.scrollIntoView({ block: 'nearest' });
  const lastSeen = seen(last);
  // the outline's sticky top (search, tabs, Filter headings, tools) after the headings were scrolled to the end
  const body = nav.querySelector('.nav-body');
  body.scrollTop = body.scrollHeight;
  nav.scrollTop = nav.scrollHeight;
  const nb2 = nav.getBoundingClientRect();
  const fq = nav.querySelector('.nv-filter');
  const fr = fq && fq.getClientRects().length ? fq.getBoundingClientRect() : null;
  const filter = fr ? { top: Math.round(fr.top), bot: Math.round(fr.bottom), navTop: Math.round(nb2.top),
    whole: fr.top >= nb2.top - 1 && fr.bottom <= nb2.bottom + 1 } : { whole: false };
  return { navBot: Math.round(nb.bottom), sbTop: Math.round(sbTop), help, last: lastSeen, n: items.length,
    firstBefore, firstAfter: firstTop(), filter };
}'''


def run(p, W, H, touch, short):
    b, page, errs = open_page(p, width=W, height=H, touch=touch)
    settle(page)
    page.click('#b-nav')
    page.wait_for_timeout(700)
    settle(page)
    tag = f'{W}x{H}' + (' touch' if touch else '')
    s = page.evaluate(STATE)
    check(f'{tag} the panel ends at or above the status bar', s['navBot'] <= s['sbTop'] + 1, s)
    if W <= 980:
        check(f'{tag} Help can be scrolled into view and tapped', s['help'].get('ok'), s['help'])
    check(f'{tag} the last heading can be scrolled into view and tapped', s['n'] > 0 and s['last'].get('ok'), s)
    if short:
        check(f'{tag} "Filter headings" is whole at the end of the scroll', s['filter'].get('whole'), s['filter'])
    elif W <= 980:
        check(f'{tag} the action list stays in place when the outline is scrolled',
              s['firstBefore'] is not None and s['firstBefore'] == s['firstAfter'], (s['firstBefore'], s['firstAfter']))
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


with sync_playwright() as p:
    for W, H, t in [(844, 390, True), (740, 360, True), (667, 375, True), (932, 430, True), (390, 620, True),
                    (390, 800, True), (980, 860, True), (900, 500, False), (844, 390, False)]:
        run(p, W, H, t, True)
    for W, H, t in [(390, 820, True), (390, 844, True), (390, 900, True), (768, 1024, True), (844, 900, True),
                    (980, 879, True), (1280, 640, False)]:
        run(p, W, H, t, False)

print(f'{sum(results)}/{len(results)} passed')
sys.exit(0 if all(results) else 1)
