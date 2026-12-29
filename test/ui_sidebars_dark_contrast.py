"""Side panel, comment and Source Manager placeholders read clearly in dark mode, and the Source
Manager's search is one line high.

- The placeholders "Search document" and "Filter headings" in the side panel, "Your name" and
  "Your comment" in the Comment popup, and "Search: author, title, tag" in the Source Manager were
  the browser's own grey (#757575): 3.5:1 on the dark theme's fields, 4.3:1 on the light theme's.
  They now use the quieter interface ink, at least 4.5:1 (WCAG 1.4.3), in light and dark, on
  desktop (1280x800), tablet (768x1024 touch), touch landscape (844x390) and phone (390x844).
- The Source Manager's search field was 200 px tall: its flex basis of 200 px became its height in
  the dialog's column, so the sources were pushed down and, at 844x390, out of view. It is now one
  line high (28 px, 44 px under a finger), and the first source is wholly inside the dialog and
  above the status bar.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle, load_doc, select_text  # noqa: E402

results = []


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)))


NL = chr(10)
DOC = NL.join([r'\documentclass{article}', r'\begin{document}', r'\section{Introduction}',
               r'Some text with a citation \cite{knuth1984}.', r'\section{Method}', 'More text.',
               r'\bibliography{refs}', r'\end{document}', ''])
BIB = '@book{knuth1984, author={Knuth, Donald E.}, title={The TeXbook}, year={1984}}\n@article{smith2020, author={Smith, Jane}, title={A Study of Things}, year={2020}}\n'

PH = r"""
(ids) => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}; };
  const lum = ({r,g,b}) => { const f = (v) => { v/=255; return v<=0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4); }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
  const over = (t, b) => ({r:t.r*t.a+b.r*(1-t.a), g:t.g*t.a+b.g*(1-t.a), b:t.b*t.a+b.b*(1-t.a), a:1});
  const bgOf = (el) => { let st=[], e=el; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a>0) { st.push(c); if (c.a>=.999) break; } e = e.parentElement; } let bg={r:255,g:255,b:255,a:1}; for (let i=st.length-1;i>=0;i--) bg=over(st[i],bg); return bg; };
  const ratio = (a,b) => { const l1=lum(a), l2=lum(b); return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05); };
  return ids.map((id) => {
    const el = document.getElementById(id) || document.querySelector('.' + id);
    if (!el) return {id, missing: true};
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el, '::placeholder');
    const bg = bgOf(el);
    const fg = over({...parse(cs.color), a: parse(cs.color).a * Number(cs.opacity)}, bg);
    return {id, shown: r.width > 1 && r.height > 1, color: cs.color, ratio: +ratio(fg, bg).toFixed(2)};
  });
}
"""

SRC = r"""
() => {
  const s = document.getElementById('srcm-search');
  if (!s) return null;
  const pop = s.closest('.pop');
  const pr = pop.getBoundingClientRect();
  const sr = s.getBoundingClientRect();
  const first = document.querySelector('#srcm-list .refs-it');
  const fr = first && first.getBoundingClientRect();
  const st = document.getElementById('status') || document.querySelector('.status, #statusbar, footer');
  const stTop = st ? st.getBoundingClientRect().top : innerHeight;
  return {h: Math.round(sr.height), popTop: Math.round(pr.top), popBottom: Math.round(pr.bottom),
          first: fr ? [Math.round(fr.top), Math.round(fr.bottom)] : null, stTop: Math.round(stTop),
          text: first ? first.textContent.slice(0, 20) : null};
}
"""


def placeholders(page, tag, ids):
    for x in page.evaluate(PH, ids):
        check(f'{tag} placeholder of #{x["id"]} is shown and at least 4.5:1',
              not x.get('missing') and x['shown'] and x['ratio'] >= 4.5, x)


def run(p, W, H, touch, dark):
    tag = f'{W}x{H} {"touch " if touch else ""}{"dark" if dark else "light"}'
    b, page, errs = open_page(p, W, H, dark=dark, touch=touch)
    load_doc(page, {'main.tex': DOC, 'refs.bib': BIB})
    settle(page, 600)
    page.keyboard.press('Control+Shift+O')
    settle(page, 600)
    check(f'{tag} side panel opens', page.evaluate("() => document.body.classList.contains('nav-on')"))
    placeholders(page, tag + ' side panel', ['nv-q', 'nv-fq'])
    page.keyboard.press('Escape')
    settle(page, 300)
    select_text(page, 'Some')
    settle(page, 200)
    page.evaluate("() => window.rikuy.runCommand('comment-new')")
    settle(page, 600)
    placeholders(page, tag + ' comment', ['share-name', 'cm-body'])
    page.keyboard.press('Escape')
    settle(page, 300)
    page.evaluate("() => window.rikuy.runCommand('manage-sources')")
    settle(page, 700)
    placeholders(page, tag + ' Source Manager', ['srcm-search'])
    s = page.evaluate(SRC)
    limit = 48 if touch else 36
    check(f'{tag} Source Manager search is one line high', s and s['h'] <= limit, s)
    check(f'{tag} Source Manager shows its first source wholly inside the dialog, above the status bar',
          s and s['first'] and s['first'][0] >= s['popTop'] and s['first'][1] <= s['popBottom'] + 1
          and s['first'][1] <= s['stTop'] + 1 and s['first'][1] <= H, s)
    check(f'{tag} zero page errors', not errs, errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        for W, H, touch in [(1280, 800, False), (768, 1024, True), (844, 390, True), (390, 844, True)]:
            for dark in (False, True):
                run(p, W, H, touch, dark)
    print('\nSummary: %d/%d passed' % (sum(1 for r in results if r), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
