"""Styles pane, Spelling pane and Word Count: long names, short touch landscape screens, the docked Spelling pane.

- A long style name in the Styles pane wraps onto more lines instead of ending in an ellipsis.
- On a desktop window the Styles pane's list fills the pane down to its footer (it stopped at 290 px).
- On a touch screen in landscape up to 440 px tall, the Styles pane ends above the status bar, Show
  preview sits in the title row, and the first style is wholly in view.
- In the docked Spelling pane (320 px), Previous and Next stay on one line together.
- On a touch screen in landscape up to 440 px tall, the Spelling pane ends above the status bar, its
  suggestions list shows at least one suggestion, every button is wholly inside the pane, and a very
  long misspelled word is wholly in view in the context.
- Word Count on a touch screen in landscape shows every statistics row wholly above Copy Stats and Close.
- A phone (390x844) keeps the Spelling pane's usual stacked layout.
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


LONG = ('\\documentclass{article}\n\\newcommand{\\verylongcharacterstylenameforaudit}[1]{\\textbf{#1}}\n\\begin{document}\n'
        'This sentense has a mistaek and a verylongmisspelledwordthatgoesonandondddddddddddddddddddd here. The results are Fast and \\textbf{quick}. '
        'A \\verylongcharacterstylenameforaudit{styled} word.\n\n\\section{Intro}\nWords here.\n\\end{document}\n')

STATUS_TOP = '''() => { const s = document.getElementById('status') || document.querySelector('.status, #statusbar');
  if (!s) return innerHeight; const r = s.getBoundingClientRect(); return r.height ? r.top : innerHeight; }'''


def styles(page, w, h, touch):
    load_doc(page, LONG); settle(page, 1800)
    click_text(page, 'results', 2); page.evaluate("window.rikuy.toggleStylesPane(true)"); settle(page, 600)
    tag = '%dx%d' % (w, h)
    info = page.evaluate('''() => { const P = document.querySelector('#stylespane'); const pr = P.getBoundingClientRect();
      const L = P.querySelector('.stp-list'); const lr = L.getBoundingClientRect();
      const names = [...L.querySelectorAll('.stp-n')];
      const lng = names.find(n => /verylongcharacterstyle/.test(n.textContent));
      const foot = P.querySelector('.stp-f'); const prev = P.querySelector('.stp-prev');
      const first = L.querySelector('.stp-o');
      const lh = lng ? parseFloat(getComputedStyle(lng).lineHeight) || 16 : 16;
      return {pane: [pr.top, pr.bottom], list: [lr.top, lr.bottom, lr.height], footTop: foot.getBoundingClientRect().top,
        lng: lng ? {w: lng.clientWidth, sw: lng.scrollWidth, h: lng.getBoundingClientRect().height, lh, ws: getComputedStyle(lng).whiteSpace} : null,
        prevInHead: !!(prev && prev.closest('.stp-h')), prevShown: prev ? prev.getBoundingClientRect().height > 0 : false,
        first: first ? [first.getBoundingClientRect().top, first.getBoundingClientRect().bottom] : null}; }''')
    if info['lng']:
        check(tag + ' long style name is not cut off', info['lng']['sw'] <= info['lng']['w'] + 1 and info['lng']['ws'] != 'nowrap', info['lng'])
    else:
        # the long character style may sit further down the list
        page.evaluate("() => { const l = document.querySelector('#stylespane .stp-list'); l.scrollTop = l.scrollHeight; }"); settle(page, 200)
        lng = page.evaluate('''() => { const n = [...document.querySelectorAll('#stylespane .stp-n')].find(n => /verylongcharacterstyle/.test(n.textContent));
          return n ? {w: n.clientWidth, sw: n.scrollWidth, ws: getComputedStyle(n).whiteSpace} : null; }''')
        check(tag + ' long style name is not cut off', lng and lng['sw'] <= lng['w'] + 1 and lng['ws'] != 'nowrap', lng)
    if not touch and w >= 1024:
        check(tag + ' Styles list reaches its footer', info['footTop'] - info['list'][1] < 24, info)
    if touch and h <= 440 and w >= 701:
        st = page.evaluate(STATUS_TOP)
        check(tag + ' Styles pane ends above the status bar', info['pane'][1] <= st + 1, (info['pane'], st))
        check(tag + ' Show preview is in the Styles title row', info['prevInHead'] and info['prevShown'], info)
        check(tag + ' first style wholly in the list', info['first'] and info['first'][0] >= info['list'][0] - 1 and info['first'][1] <= info['list'][1] + 1, info)
    page.evaluate("() => { const e = document.getElementById('stylespane'); if (e) e.remove(); }")


def spelling(page, w, h, touch, word='sentense'):
    tag = '%dx%d' % (w, h)
    click_text(page, word, 3 if word.startswith('very') else 2); page.keyboard.press('F7'); settle(page, 2500)
    info = page.evaluate('''() => { const P = document.querySelector('#sp-pane'); if (!P || P.hidden) return null; const pr = P.getBoundingClientRect();
      const L = P.querySelector('.sp-list'); const lr = L.getBoundingClientRect();
      const opts = [...L.querySelectorAll('[role=option], .sp-o, li, div')].filter(o => o.getBoundingClientRect().height > 0);
      const btns = [...P.querySelectorAll('button')].filter(b => !L.contains(b)).filter(b => b.getBoundingClientRect().height > 0).map(b => { const r = b.getBoundingClientRect(); return [b.textContent.trim(), r.top, r.bottom, r.left, r.right, r.height]; });
      const cx = P.querySelector('.sp-ctx'); const wd = cx && cx.querySelector('.sp-w');
      let wordIn = null;
      if (cx && wd) { const c = cx.getBoundingClientRect(); const r = wd.getBoundingClientRect(); wordIn = r.top >= c.top - 1 && r.bottom <= c.bottom + 1 && r.left >= c.left - 1 && r.right <= c.right + 1; }
      const cs = getComputedStyle(P);
      return {pane: [pr.top, pr.bottom, pr.left, pr.right], list: [lr.top, lr.bottom, lr.height, lr.width], opts: opts.length,
        firstOpt: opts.length ? [opts[0].getBoundingClientRect().top, opts[0].getBoundingClientRect().bottom] : null,
        btns, wordIn, display: cs.display, scroll: [P.scrollHeight, P.clientHeight]}; }''')
    if not info:
        check(tag + ' Spelling pane opens', False); return
    prev = [b for b in info['btns'] if b[0] == 'Previous']; nxt = [b for b in info['btns'] if b[0] == 'Next']
    if not touch and w >= 1024:
        check(tag + ' Previous and Next share a line', prev and nxt and abs(prev[0][1] - nxt[0][1]) < 2, (prev, nxt))
        check(tag + ' docked Spelling pane keeps its stacked layout', info['display'] != 'grid', info['display'])
    if touch and w < 641:
        check(tag + ' phone Spelling pane keeps its stacked layout', info['display'] != 'grid', info['display'])
    if touch and h <= 440 and w >= 641:
        st = page.evaluate(STATUS_TOP)
        check(tag + ' ' + word + ': Spelling pane ends above the status bar', info['pane'][1] <= st + 1, (info['pane'], st))
        out = [b for b in info['btns'] if b[2] > info['pane'][1] - 1 or b[1] < info['pane'][0] or b[4] > info['pane'][3] + 1]
        check(tag + ' ' + word + ': every Spelling button wholly inside the pane', not out, out)
        small = [b for b in info['btns'] if b[5] < 43.5]
        check(tag + ' ' + word + ': Spelling buttons are 44 px tall', not small, small)
        if word == 'sentense':
            check(tag + ' suggestions list shows its first suggestion wholly', info['firstOpt'] and info['firstOpt'][1] <= info['list'][1] + 1 and info['list'][2] >= 30, info)
        else:
            check(tag + ' long misspelled word wholly in view in the context', info['wordIn'] is True, info)
            check(tag + ' suggestions box wide enough for "(no suggestions)"', info['list'][3] >= 110, info['list'])
    page.keyboard.press('Escape'); settle(page, 200)
    page.evaluate("() => { const e = document.getElementById('sp-pane'); if (e) e.hidden = true; }")


def wordcount(page, w, h):
    tag = '%dx%d' % (w, h)
    page.evaluate("() => { const b = [...document.querySelectorAll('button,[role=button],span')].find(e => /^\\s*\\d+ words/.test(e.textContent) && e.getBoundingClientRect().top > innerHeight - 80); if (b) b.click(); }")
    settle(page, 800)
    info = page.evaluate('''() => { const P = document.querySelector('.pop.rv-count'); if (!P) return null;
      const btns = [...P.querySelectorAll('button')].filter(b => /Copy Stats/.test(b.textContent));
      const bt = btns.length ? btns[0].getBoundingClientRect().top : P.getBoundingClientRect().bottom;
      const rows = [...P.querySelectorAll('.rv-stats tr')].map(tr => [tr.cells[0].textContent, tr.getBoundingClientRect().top, tr.getBoundingClientRect().bottom]);
      return {bt, rows, cut: rows.filter(r => r[2] > bt + 0.5 || r[1] < P.getBoundingClientRect().top)}; }''')
    check(tag + ' Word Count opens', bool(info))
    if info:
        check(tag + ' every Word Count row wholly above Copy Stats', not info['cut'], info['cut'])
    page.keyboard.press('Escape'); settle(page, 300)


def main():
    with sync_playwright() as p:
        for w, h, dark, touch in [(1440, 900, False, False), (1024, 768, False, False), (1440, 900, True, False), (844, 390, False, True), (390, 844, False, True)]:
            browser, page, errors = open_page(p, width=w, height=h, dark=dark, touch=touch)
            styles(page, w, h, touch)
            spelling(page, w, h, touch)
            spelling(page, w, h, touch, 'verylongmisspelledwordthatgoesonandondddddddddddddddddddd')
            if touch and h <= 440:
                wordcount(page, w, h)
            check('%dx%d no page errors' % (w, h), not errors, errors)
            page.context.close()
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
