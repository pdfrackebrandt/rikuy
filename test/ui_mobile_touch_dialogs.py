"""Dialogs on phones and short touch screens in landscape.

- Quick Add BibTeX Entry keeps its two action buttons separate and their labels whole.
- On a short touch screen, dialogs stop above the status bar and their remaining controls can be
  reached by scrolling.
- Zoom, Equation Options, Create a Style, Properties and Create Source show their main controls
  whole when they open. Create Source still lets every field be reached after scrolling.
- The Symbol Palette opens wholly inside the window, as a bottom sheet on a phone.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle, load_doc, click_text  # noqa: E402

results = []


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)), flush=True)


DOC = '\\documentclass{article}\n\\begin{document}\nBefore.\n\nAfter.\n\\end{document}\n'

# Measures named groups of controls. "reach" scrolls each control into view first.
GEOM = r'''({sel, groups}) => {
  const visible = q => q && q.getClientRects().length && getComputedStyle(q).visibility !== 'hidden';
  const e = [...document.querySelectorAll(sel)].find(q => !q.hidden && visible(q));
  if (!e) return null;
  const box = q => { const r = q.getBoundingClientRect(); return {l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height}; };
  const overlap = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;
  const name = q => (q.id ? '#' + q.id : '') + ' ' + (q.getAttribute('aria-label') || q.getAttribute('placeholder') || q.textContent || q.tagName).trim().replace(/\s+/g, ' ').slice(0, 45);

  function state(q) {
    const r = box(q), d = box(e);
    let ok = visible(q) && r.w > 0 && r.h > 0 && r.l >= Math.max(0, d.l) - 1 && r.r <= Math.min(innerWidth, d.r) + 1 &&
      r.t >= Math.max(0, d.t) - 1 && r.b <= Math.min(innerHeight, d.b) + 1;
    for (let a = q.parentElement; a && a !== e.parentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.display === 'contents') continue;
      const ar = box(a);
      if (/auto|scroll|hidden|clip/.test(cs.overflowY) && (r.t < ar.t - 1 || r.b > ar.b + 1)) ok = false;
      if (/auto|scroll|hidden|clip/.test(cs.overflowX) && (r.l < ar.l - 1 || r.r > ar.r + 1)) ok = false;
    }
    for (const [x, y] of [[.5, .5], [.15, .2], [.85, .8]]) {
      const hit = document.elementFromPoint(r.l + r.w * x, r.t + r.h * y);
      if (!hit || !(hit === q || q.contains(hit) || (hit.tagName === 'LABEL' && hit.contains(q)))) ok = false;
    }
    return {name: name(q), ok, ...r};
  }

  const out = {dialog: box(e), groups: {}};
  const sb = document.getElementById('status');
  out.statusTop = visible(sb) ? sb.getBoundingClientRect().top : innerHeight;
  out.overflow = e.scrollWidth - e.clientWidth;
  const saved = [e, ...e.querySelectorAll('*')].map(q => [q, q.scrollTop, q.scrollLeft]);
  for (const [key, spec] of Object.entries(groups)) {
    const cfg = typeof spec === 'string' ? {css: spec} : spec;
    let qs = [...e.querySelectorAll(cfg.css)].filter(visible);
    if (cfg.text) qs = qs.filter(q => q.textContent.includes(cfg.text));
    if (cfg.last) qs = qs.slice(-1);
    if (cfg.first) qs = qs.slice(0, cfg.first);
    out.groups[key] = qs.map(q => {
      if (cfg.reach) q.scrollIntoView({block: 'center', inline: 'nearest'});
      return state(q);
    });
    if (cfg.reach) for (const [q, top, left] of saved) { q.scrollTop = top; q.scrollLeft = left; }
  }
  return out;
}'''


def close(page):
    page.keyboard.press('Escape')
    page.evaluate("""() => { for (const e of document.querySelectorAll('body > .pop, body > .fr'))
      if (!e.hidden && !e.classList.contains('sp-pane')) {
        const x = e.querySelector('.pop-x, .fr-x, [aria-label=Close]'); if (x) x.click();
      } }""")
    page.keyboard.press('Escape')
    page.wait_for_timeout(100)


def open_dialog(page, cmd, sel):
    close(page)
    click_text(page, 'After.', 0)
    page.evaluate("id => window.rikuy.runCommand(id)", cmd)
    try:
        page.locator(sel).first.wait_for(state='visible', timeout=3000)
    except Exception:
        pass
    page.wait_for_timeout(250)
    page.evaluate("() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; }")


def geom(page, sel, groups=None):
    return page.evaluate(GEOM, {'sel': sel, 'groups': groups or {}})


def inside(r, w, h):
    return r['l'] >= -1 and r['t'] >= -1 and r['r'] <= w + 1 and r['b'] <= h + 1


def whole(items):
    return bool(items) and all(x['ok'] for x in items)


def overlap(a, b):
    return min(a['r'], b['r']) - max(a['l'], b['l']) > 1 and min(a['b'], b['b']) - max(a['t'], b['t']) > 1


def separate(items):
    return not any(overlap(a, b) for i, a in enumerate(items) for b in items[i + 1:])


def same_row(a, b):
    return bool(a and b) and abs((a[0]['t'] + a[0]['b']) / 2 - (b[0]['t'] + b[0]['b']) / 2) <= 14


def brief(g):
    if not g:
        return 'dialog did not open'
    def rd(r):
        return [round(r[k]) for k in ('l', 't', 'r', 'b')]
    return {'dialog': rd(g['dialog']), 'groups': {k: [(x['name'], x['ok'], rd(x)) for x in v] for k, v in g['groups'].items()}}


def qb_buttons(page, tag):
    open_dialog(page, 'quick-add-bibtex', '.pop-qb')
    g = geom(page, '.pop-qb', {'buttons': {'css': '#qb-add-only, #qb-add-cite', 'reach': True}})
    buttons = g['groups']['buttons'] if g else []
    fits = page.evaluate("""() => [...document.querySelectorAll('.pop-qb .qb-foot .btn')].map(b => {
      const range = document.createRange(); range.selectNodeContents(b);
      const t = range.getBoundingClientRect(), r = b.getBoundingClientRect();
      return t.left >= r.left - 1 && t.right <= r.right + 1 && t.top >= r.top - 1 && t.bottom <= r.bottom + 1;
    })""")
    check(f'{tag} Quick Add BibTeX buttons are whole, separate and show their full labels',
          len(buttons) == 2 and whole(buttons) and separate(buttons) and len(fits) == 2 and all(fits), brief(g))


def symbols(page, tag, W, H, touch):
    open_dialog(page, 'symbol-palette', '.pop-sp')
    g = geom(page, '.pop-sp', {
        'controls': '.pop-h, #sp-q, .pop-x',
        'first': {'css': '.sp-item', 'first': 1},
        'last': {'css': '.sp-item', 'last': 1, 'reach': True},
    })
    if not g:
        check(f'{tag} Symbol Palette opens', False)
        return
    r = g['dialog']
    check(f'{tag} Symbol Palette is wholly inside the window', inside(r, W, H), brief(g))
    if W < 640:
        check(f'{tag} Symbol Palette is a sheet at the bottom', abs(r['l'] - 8) <= 1 and abs(r['r'] - (W - 8)) <= 1 and abs(r['b'] - (H - 8)) <= 1, brief(g))
    else:
        check(f'{tag} Symbol Palette opens centred below the top bar', abs(r['t'] - 70) <= 1 and abs((r['l'] + r['r']) / 2 - W / 2) <= 1, brief(g))
        if touch and H <= 440:
            check(f'{tag} Symbol Palette stops above the status bar', r['b'] <= g['statusTop'] + 1, brief(g))
    gs = g['groups']
    check(f'{tag} Symbol Palette search and first symbol are visible', whole(gs['controls']) and whole(gs['first']), brief(g))
    check(f'{tag} Symbol Palette last symbol can be reached by scrolling', whole(gs['last']), brief(g))


PANELS = [
    ('quick-add-bibtex', '.pop-qb', 'Quick Add BibTeX Entry'),
    ('package-manager', '.pop-pkgmgr', 'Preamble & Package Manager'),
    ('quick-style-picker', '.pop-stp', 'Quick Style Picker'),
    ('project-search', '.pop-proj-search', 'Search & Replace Across Project'),
    ('insert-matrix-cases', '.pop-matrix', 'Insert Matrix or Cases'),
    ('share', '.pop-share', 'Share'),
    ('replace', '.fr', 'Find and Replace'),
]


def panels(page, tag, W, H):
    for cmd, sel, title in PANELS:
        open_dialog(page, cmd, sel)
        groups = {}
        if cmd == 'quick-add-bibtex':
            groups['main'] = {'css': 'input[placeholder="Paper or book title"]', 'reach': True}
        elif cmd == 'project-search':
            groups = {'main': 'input[placeholder="Replace with…"]'}
        elif cmd == 'replace':
            groups = {'main': '#fr-q, #fr-r'}
        groups['last'] = {'css': 'button:not(.pop-x), input:not([type=hidden]), select, textarea, [role=option]', 'last': 1, 'reach': True}
        g = geom(page, sel, groups)
        if not g:
            check(f'{tag} {title} opens', False)
            continue
        r = g['dialog']
        check(f'{tag} {title} stays inside the window and above the status bar',
              inside(r, W, H) and r['b'] <= g['statusTop'] + 1, {'dialog': r, 'statusTop': g['statusTop']})
        if 'main' in groups:
            check(f'{tag} {title} shows its main fields whole', whole(g['groups']['main']), brief(g))
        check(f'{tag} {title} last control can be reached by scrolling', whole(g['groups']['last']), brief(g))
    open_dialog(page, 'replace', '.fr')
    g = geom(page, '.fr', {'match': {'css': '.fr-o', 'text': 'Match case', 'reach': True}})
    check(f'{tag} Find and Replace Match case can be reached by scrolling', g and whole(g['groups']['match']), brief(g))


def compact(page, tag, W, H):
    open_dialog(page, 'zoom-dialog', '.pop-zoom')
    g = geom(page, '.pop-zoom', {'zoom': '.zd-radios > .tb-r', 'fields': '.tb-sec .tb-f', 'buttons': '.tb-btns button'})
    if g:
        z, f, b = (g['groups'][k] for k in ('zoom', 'fields', 'buttons'))
        check(f'{tag} Zoom choices, fields and buttons are whole and separate',
              len(z) == 7 and len(f) == 2 and whole(z + f + b) and separate(z + f + b) and g['overflow'] <= 1, brief(g))
        check(f'{tag} Zoom Many pages and Percent share a row', len(f) == 2 and same_row(f[:1], f[1:]), brief(g))
    else:
        check(f'{tag} Zoom opens', False)

    open_dialog(page, 'eq-options', '.pop-eqopt')
    g = geom(page, '.pop-eqopt', {'choices': '.tb-r', 'buttons': '.tb-btns button', 'note': '.tb-note'})
    if g:
        c, b = g['groups']['choices'], g['groups']['buttons']
        check(f'{tag} Equation Options choices are whole and above the buttons',
              len(c) == 5 and whole(c + b) and separate(c + b) and all(x['h'] >= 43.5 for x in c), brief(g))
    else:
        check(f'{tag} Equation Options opens', False)

    open_dialog(page, 'create-style', '.pop-modstyle')
    g = geom(page, '.pop-modstyle', {
        'name': '#cs-name', 'type': '#cs-type', 'font': '#ms-family', 'checks': '.ms-checks .ms-c',
        'colour': '#ms-color', 'preview': '.ms-preview', 'buttons': '.fd-btns button'})
    if g:
        s = g['groups']
        controls = sum(s.values(), [])
        check(f'{tag} Create a Style controls and preview are whole and separate',
              len(s['checks']) == 4 and all(s.values()) and whole(controls) and separate(controls) and g['overflow'] <= 1, brief(g))
        check(f'{tag} Create a Style Name and Style type share a row', same_row(s['name'], s['type']), brief(g))
    else:
        check(f'{tag} Create a Style opens', False)

    open_dialog(page, 'properties', '.pop-props')
    g = geom(page, '.pop-props', {
        'author': {'css': '.props-row', 'text': 'Author'},
        'buttons': '.pop-row button',
        'last': {'css': '.props-row textarea, .props-row input', 'last': 1, 'reach': True},
    })
    # Check the Author text box itself below; the explanatory note may scroll under the buttons.
    if g:
        a = page.evaluate("""() => {
          const row = [...document.querySelectorAll('.pop-props .props-row')].find(q => q.querySelector('span')?.textContent.trim() === 'Author');
          const q = row && row.querySelector('textarea'); if (!q) return null;
          q.id = q.id || 'test-properties-author'; return '#' + q.id;
        }""")
        g2 = geom(page, '.pop-props', {'author': a or '#missing', 'buttons': '.pop-row button'})
        author = g2['groups']['author']
        if H >= 375:
            check(f'{tag} Properties Author box is whole and above the buttons',
                  whole(author) and separate(author + g2['groups']['buttons']), brief(g2))
        check(f'{tag} Properties last field can be reached by scrolling', whole(g['groups']['last']), brief(g))
        check(f'{tag} Properties stays inside the window and above the status bar',
              inside(g['dialog'], W, H) and g['dialog']['b'] <= g['statusTop'] + 1, brief(g))
    else:
        check(f'{tag} Properties opens', False)

    open_dialog(page, 'add-source', '.pop-src')
    g = geom(page, '.pop-src', {
        'main': '#src-type, #src-f-author, #src-f-title, #src-f-journal, #src-f-year',
        'all': 'label.ps-check:has(> #src-all)', 'buttons': '.ps-acts button'})
    if not g:
        check(f'{tag} Create Source opens', False)
        return
    s = g['groups']
    controls = s['main'] + s['all'] + s['buttons']
    check(f'{tag} Create Source main fields and actions are whole and separate',
          len(s['main']) == 5 and whole(controls) and separate(controls) and g['overflow'] <= 1, brief(g))
    fields = geom(page, '.pop-src', {'fields': {'css': '.src-fields input, #src-key, #src-cite, #src-all', 'reach': True}})
    check(f'{tag} Create Source every field can be reached without overlapping another control',
          whole(fields['groups']['fields']), brief(fields))

    page.locator('#src-all').scroll_into_view_if_needed()
    page.locator('#src-all').click()
    page.wait_for_timeout(150)
    expanded = geom(page, '.pop-src', {
        'last': {'css': '#src-f-abstract, #src-key, #src-all, .ps-acts button', 'reach': True}})
    check(f'{tag} Create Source with all bibliography fields lets the remaining fields be reached',
          page.locator('#src-all').is_checked() and len(expanded['groups']['last']) == 5 and whole(expanded['groups']['last']), brief(expanded))


def run(p, W, H, touch=True, parts=('panels', 'compact', 'qb', 'symbols')):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    tag = f'{W}x{H}' + (' touch' if touch else ' desktop')
    try:
        settle(page)
        load_doc(page, DOC)
        settle(page)
        if 'panels' in parts:
            panels(page, tag, W, H)
        if 'compact' in parts:
            compact(page, tag, W, H)
        if 'qb' in parts:
            qb_buttons(page, tag)
        if 'symbols' in parts:
            symbols(page, tag, W, H, touch)
        check(f'{tag} zero page errors', not errs, errs[:3])
    finally:
        b.close()


def main():
    with sync_playwright() as p:
        run(p, 844, 390)
        run(p, 667, 375)
        run(p, 740, 360, parts=('compact', 'symbols'))
        run(p, 640, 360, parts=('compact',))
        run(p, 700, 600, parts=('qb',))
        run(p, 390, 844, parts=('qb', 'symbols'))
        run(p, 375, 667, parts=('qb', 'symbols'))
        run(p, 1280, 800, touch=False, parts=('symbols',))
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
