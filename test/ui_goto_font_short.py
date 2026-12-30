"""Go To and Font on short touch screens in landscape.

- Go To on a touch screen in landscape from 641 px wide and up to 440 px tall (844x390, 800x360,
  932x430) starts just under the ribbon, and its title, tabs, Close, "Go to what", the page number
  field, Previous and Next are wholly in view above the status bar, without scrolling. A message
  such as "No page 99" takes the hint's place and does not push the buttons out.
- Font on a touch screen in landscape from 641 to 739 px wide and up to 370 px tall (667x370,
  700x360, 667x340) shows the Effects heading wholly above the pinned buttons, the first Effects
  checkboxes are not cut by the buttons, and the font name is not cut.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle, load_doc  # noqa: E402

results = []


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)))


DOC = '\\documentclass{article}\n\\begin{document}\nBefore text after.\n\\end{document}\n'

VIS = '''
  const vis = k => { const r = k.getBoundingClientRect(); if (!r.width || !r.height) return false;
    for (const [fx, fy] of [[0.5, 0.5], [0.5, 0.12], [0.5, 0.88], [0.08, 0.5], [0.92, 0.5]]) {
      const t = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
      if (!(t === k || k.contains(t))) return false;
    }
    return true; };
  const R = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
'''

GOTO = '''() => {''' + VIS + '''
  const f = document.getElementById('fr');
  const sb = document.getElementById('status');
  const pan = f.querySelector('#fr-p-goto');
  const name = k => (k.getAttribute('aria-label') || k.textContent || k.id).trim().slice(0, 18);
  const ctls = [f.querySelector('.fr-head'), ...f.querySelectorAll('.fr-tab'), f.querySelector('.fr-head button'),
    ...pan.querySelectorAll('select, input, button, .fr-l')].filter(k => k && k.getClientRects().length);
  return {
    fr: R(f), sbTop: sb.getBoundingClientRect().top, st: f.scrollTop, sh: f.scrollHeight, ch: f.clientHeight,
    ctls: ctls.map(k => [name(k), R(k), vis(k)]),
  };
}'''

FONT = '''() => {''' + VIS + '''
  const e = [...document.body.querySelectorAll(':scope > .pop')].find(e => !e.hidden && e.getClientRects().length);
  const eff = [...e.querySelectorAll('legend')].find(l => l.textContent.trim() === 'Effects');
  const btns = e.lastElementChild;
  const cks = [...e.querySelectorAll('.fd-eff .fd-ck')].slice(0, 3);
  const sel = [...e.querySelectorAll('select')].find(s => s.getClientRects().length);
  const c = document.createElement('canvas').getContext('2d');
  const cs = getComputedStyle(sel);
  c.font = cs.font || (cs.fontSize + ' ' + cs.fontFamily);
  const text = sel.options[sel.selectedIndex].text;
  const tw = c.measureText(text).width;
  const room = sel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 20;
  return {
    eff: R(eff), effVis: vis(eff), btnsTop: btns.getBoundingClientRect().top,
    cks: cks.map(k => [k.textContent.trim(), R(k), vis(k)]),
    font: text, tw, room, pop: R(e),
  };
}'''


def run_goto(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page); load_doc(page, DOC); settle(page)
    page.evaluate("() => window.rikuy.runCommand('go-to')")
    page.wait_for_timeout(900)
    tag = f'{W}x{H} Go To'
    g = page.evaluate(GOTO)
    check(f'{tag}: dialog ends above the status bar', g['fr']['b'] <= g['sbTop'] + 0.5, (g['fr'], g['sbTop']))
    check(f'{tag}: dialog is inside the window', g['fr']['l'] >= 0 and g['fr']['r'] <= W and g['fr']['t'] >= 0, g['fr'])
    check(f'{tag}: nothing to scroll', g['sh'] <= g['ch'] + 1 and g['st'] == 0, (g['sh'], g['ch'], g['st']))
    bad = [c for c in g['ctls'] if not c[2] or c[1]['b'] > g['sbTop'] + 0.5]
    names = ' '.join(c[0] for c in g['ctls'])
    check(f'{tag}: title, tabs, Close, fields, Previous and Next wholly in view', not bad and 'Previous' in names and 'Next' in names, bad)
    page.fill('#fr-n', '99')
    page.keyboard.press('Enter')
    page.wait_for_timeout(500)
    g = page.evaluate(GOTO)
    bad = [c for c in g['ctls'] if not c[2] or c[1]['b'] > g['sbTop'] + 0.5]
    check(f'{tag}: with a "No page" message, the dialog and its buttons stay in view', not bad and g['sh'] <= g['ch'] + 1 and g['fr']['b'] <= g['sbTop'] + 0.5, (bad, g['sh'], g['ch']))
    check(f'{tag}: no page errors', not errs, errs[:3])
    b.close()


def run_font(p, W, H):
    b, page, errs = open_page(p, width=W, height=H, touch=True, layout='print')
    settle(page); load_doc(page, DOC); settle(page)
    page.evaluate("() => window.rikuy.runCommand('font-dialog')")
    page.wait_for_timeout(900)
    tag = f'{W}x{H} Font'
    f = page.evaluate(FONT)
    check(f'{tag}: Effects heading wholly above the pinned buttons', f['effVis'] and f['eff']['b'] <= f['btnsTop'] + 0.5, (f['eff'], f['btnsTop'], f['effVis']))
    cut = [c for c in f['cks'] if c[1]['t'] < f['btnsTop'] - 0.5 and c[1]['b'] > f['btnsTop'] + 0.5]
    check(f'{tag}: first Effects checkboxes are not cut by the buttons', not cut, cut)
    check(f'{tag}: font name "{f["font"]}" is not cut', f['tw'] <= f['room'], (f['tw'], f['room']))
    check(f'{tag}: dialog ends above the status bar', f['pop']['b'] <= H - 45 + 0.5, f['pop'])
    check(f'{tag}: no page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        for W, H in ((844, 390), (800, 360), (932, 430), (667, 370), (740, 340)):
            run_goto(p, W, H)
        for W, H in ((667, 370), (700, 360), (667, 340), (739, 350), (650, 360)):
            run_font(p, W, H)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
