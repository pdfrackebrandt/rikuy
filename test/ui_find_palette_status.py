"""Command search and Find and Replace on narrow and short screens.

- Long command names end in an ellipsis, and command search does not scroll sideways.
- Find and Replace buttons fit on narrow windows: one row, or two even rows on a phone.
- Find and Replace ends above the status bar in windows wider than a phone.
- When the dialog is scrolled, its title, Close and tabs stay pinned at the top.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle, load_doc, click_text  # noqa: E402

results = []
SHOTS = os.environ.get('RIKUY_SHOTS')


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)), flush=True)


BS = chr(92)
DOC = '\n'.join([BS + 'documentclass{article}', BS + 'begin{document}',
                 'The cat sat on the mat with the cats. Another cat here.', BS + 'end{document}', ''])

STATE = r"""() => {
  const f = document.getElementById('fr');
  const box = e => {
    const r = e.getBoundingClientRect();
    return {l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height};
  };
  const info = e => {
    const r = box(e);
    const hit = document.elementFromPoint((r.l + r.r) / 2, (r.t + r.b) / 2);
    const cs = getComputedStyle(e);
    return {...r, text: e.textContent.trim(), hit: !!hit && (hit === e || e.contains(hit)),
            bg: cs.backgroundColor, position: cs.position, cut: e.scrollWidth > e.clientWidth + 1};
  };
  const st = document.getElementById('status');
  const panel = [...f.querySelectorAll('.fr-panel')].find(e => !e.hidden && e.getClientRects().length);
  const group = panel && panel.querySelector('.fr-btns');
  return {
    f: box(f), bg: getComputedStyle(f).backgroundColor, scroll: f.scrollTop,
    status: st && st.getClientRects().length ? box(st) : null,
    head: info(f.querySelector(':scope > .fr-head')),
    close: info(f.querySelector('.fr-head .pop-x')),
    tabs: info(f.querySelector(':scope > .fr-tabs')),
    tabList: [...f.querySelectorAll('.fr-tab')].map(info),
    group: group ? box(group) : null,
    buttons: group ? [...group.querySelectorAll('.btn')].filter(e => e.getClientRects().length).map(info) : [],
  };
}"""

SEARCH = r"""() => {
  const l = document.getElementById('rk-search-list');
  if (!l || !l.getClientRects().length) return null;
  const lr = l.getBoundingClientRect();
  const options = [...l.querySelectorAll('.srch-opt')].filter(e => e.getClientRects().length);
  const rows = options.map(o => {
    const n = o.querySelector('.srch-n');
    const r = o.getBoundingClientRect(), nr = n.getBoundingClientRect();
    const extras = [...o.querySelectorAll('.srch-w, .srch-k')].filter(e => e.getClientRects().length).map(e => {
      const er = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return {text: e.textContent, kind: e.className, l: er.left, r: er.right, shrink: cs.flexShrink,
              cut: e.scrollWidth > e.clientWidth + 1};
    });
    return {name: n.textContent, l: r.left, r: r.right, nl: nr.left, nr: nr.right,
            overflow: o.scrollWidth > o.clientWidth + 1,
            truncated: n.scrollWidth > n.clientWidth + 1,
            ellipsis: getComputedStyle(n).textOverflow, extras};
  });
  return {l: lr.left, r: lr.right, horizontal: l.scrollWidth > l.clientWidth + 1, rows};
}"""


def near(a, b, tol=1.5):
    return abs(a - b) <= tol


def inside(a, b, tol=1):
    return a['l'] >= b['l'] - tol and a['r'] <= b['r'] + tol and a['t'] >= b['t'] - tol and a['b'] <= b['b'] + tol


def state(page, end=True):
    page.evaluate("(end) => { const f = document.getElementById('fr'); f.scrollTop = end ? f.scrollHeight : 0; }", end)
    settle(page, 150)
    return page.evaluate(STATE)


def shot(page, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(SHOTS, name + '.png'))


def run(p, W, H, touch, dark=False, search=True):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, dark=dark)
    page.set_default_timeout(10000)
    try:
        load_doc(page, DOC)
        settle(page, 400)
        click_text(page, 'Another', 2)
        page.keyboard.press('Control+h')
        page.locator('#fr').wait_for(state='visible')
        settle(page, 300)
        page.locator('#fr-q').fill('cat')
        settle(page, 200)
        tag = '%dx%d %s%s' % (W, H, 'touch' if touch else 'desktop', ' dark' if dark else '')
        key = '%dx%d' % (W, H)

        top = state(page, False)
        shot(page, key + '-replace-top')
        s = state(page, True)
        shot(page, key + '-replace-end')

        if W > 640:
            limit = s['status']['t'] if s['status'] else H
            check(tag + ': Find and Replace ends above the status bar',
                  s['f']['t'] >= -1 and s['f']['b'] <= limit + 1, (s['f'], s['status']))

        btns = s['buttons']
        check(tag + ': Replace buttons are wholly visible and clickable at the end',
              len(btns) == 4 and all(inside(x, s['f']) and x['hit'] and not x['cut'] and x['b'] <= H + 1 for x in btns),
              (s['f'], btns))

        if len(btns) == 4 and s['group']:
            g = s['group']
            if W <= 400:
                a, c, d, e = btns
                ok = (near(a['t'], c['t']) and near(d['t'], e['t']) and d['t'] >= a['b'] - 1
                      and near(a['l'], d['l']) and near(a['r'], d['r'])
                      and near(c['l'], e['l']) and near(c['r'], e['r'])
                      and a['r'] <= c['l'] and d['r'] <= e['l'])
                check(tag + ': Replace buttons form two aligned rows', ok, btns)
            elif W <= 640:
                ok = all(near(x['t'], btns[0]['t']) for x in btns) and all(
                    btns[i]['r'] <= btns[i + 1]['l'] + 1 for i in range(3))
                check(tag + ': Replace buttons fit together on one row', ok, btns)
            else:
                check(tag + ': Replace buttons remain on one row',
                      all(near(x['t'], btns[0]['t']) for x in btns), btns)
            check(tag + ': Find Next is aligned to the right', near(btns[-1]['r'], g['r'], 2), (g, btns))

        for tab in ('replace', 'find', 'goto'):
            if tab != 'replace':
                page.locator('#fr-t-' + tab).click()
                settle(page, 200)
                cur_top = state(page, False)
                s = state(page, True)
                g = s['group']
                bs = s['buttons']
                check(tag + ' ' + tab + ': buttons are visible and aligned to the right',
                      len(bs) == 2 and near(bs[0]['t'], bs[1]['t']) and near(bs[-1]['r'], g['r'], 2)
                      and all(inside(x, s['f']) and x['hit'] and not x['cut'] for x in bs), (s['f'], g, bs))
            else:
                cur_top = top

            if W <= 640 or H <= 560:
                pinned = [s['head'], s['close'], s['tabs']] + s['tabList']
                ok = all(inside(x, s['f']) and x['hit'] for x in pinned)
                check(tag + ' ' + tab + ': title, Close and tabs stay pinned when scrolled to the end',
                      ok and near(s['head']['t'], s['f']['t'], 2), (s['f'], s['head'], s['tabs'], s['scroll']))
                aligned = (-1 <= s['tabs']['t'] - s['head']['b'] <= 4
                           and -1 <= cur_top['tabs']['t'] - cur_top['head']['b'] <= 4)
                opaque = s['head']['bg'] == s['bg'] and s['tabs']['bg'] == s['bg']
                check(tag + ' ' + tab + ': pinned tabs sit directly below the title with an opaque background',
                      aligned and opaque, (cur_top['head'], cur_top['tabs'], s['head'], s['tabs'], s['bg']))

        page.locator('#fr .fr-head .pop-x').click()
        settle(page, 200)
        check(tag + ': Close closes Find and Replace', not page.locator('#fr').is_visible())

        if search:
            for q in ('bold', 'paste'):
                box = page.locator('#rk-search')
                if box.is_visible():
                    box.click()
                else:
                    page.keyboard.press('Alt+q')
                settle(page, 200)
                page.keyboard.press('Control+a')
                page.keyboard.type(q)
                page.locator('#rk-search-list .srch-opt').first.wait_for(state='visible')
                settle(page, 300)
                d = page.evaluate(SEARCH)
                shot(page, key + '-search-' + q)
                rows = d['rows'] if d else []
                ok = bool(rows) and not d['horizontal'] and d['l'] >= -1 and d['r'] <= W + 1
                for row in rows:
                    ok = ok and not row['overflow'] and row['l'] >= d['l'] - 1 and row['r'] <= d['r'] + 1
                    ok = ok and row['nl'] >= row['l'] - 1 and row['nr'] <= row['r'] + 1
                    if row['truncated']:
                        ok = ok and row['ellipsis'] == 'ellipsis'
                    for ex in row['extras']:
                        ok = ok and not ex['cut'] and ex['shrink'] == '0' and ex['l'] >= row['nr'] - 1 and ex['r'] <= row['r'] + 1
                if W < 440 and (q == 'bold' or W == 320):
                    ok = ok and any(row['truncated'] and row['ellipsis'] == 'ellipsis' for row in rows)
                check(tag + ' search "' + q + '": command names, categories and shortcuts fit without sideways scrolling',
                      ok, d if not d else dict(l=d['l'], r=d['r'], horizontal=d['horizontal'], rows=[
                          r for r in rows if r['overflow'] or r['truncated'] or r['r'] > d['r'] + 1
                          or r['nr'] > r['r'] + 1 or any(e['cut'] or e['shrink'] != '0'
                          or e['l'] < r['nr'] - 1 or e['r'] > r['r'] + 1 for e in r['extras'])][:6]))
                page.keyboard.press('Escape')
                settle(page, 150)
        check(tag + ': zero page errors', not errs, errs[:3])
    finally:
        b.close()


def main():
    with sync_playwright() as p:
        run(p, 320, 700, True)
        run(p, 390, 844, True, dark=True)
        run(p, 430, 932, True)
        run(p, 600, 420, False)
        run(p, 640, 800, False, search=False)
        run(p, 667, 375, True, search=False)
        run(p, 844, 390, True, dark=True, search=False)
        run(p, 1024, 500, False, search=False)
        run(p, 1440, 900, False)
    print()
    print('Summary: %d/%d passed' % (sum(results), len(results)))
    sys.exit(0 if results and all(results) else 1)


if __name__ == '__main__':
    main()
