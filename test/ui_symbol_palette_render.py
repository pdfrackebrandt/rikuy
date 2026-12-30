"""Symbol Palette previews show the right glyph on desktop and on a phone.

- Every one of the 150 symbols draws its math preview, and the palette opens inside the window.
- Searching, recent symbols and the palette opened over an equation show the same previews.
- If math cannot be drawn, the preview falls back to the symbol's Unicode glyph.
- The other pickers, galleries, equation menus, Font menus and command search show no broken text.
"""
import json
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle, load_doc, click_text, src  # noqa: E402

results = []
DOC = '\\documentclass{article}\n\\begin{document}\nSimple prose for testing.\n\nSecond paragraph.\n\\end{document}\n'


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)[:1200]), flush=True)


def put(page):
    page.evaluate("""() => {
      const g = window.rikuy, i = g.src('main.tex').indexOf('prose') + 5;
      g.root.focus({preventScroll: true});
      g.restoreCaret({f: 'main.tex', p: i, bias: 1}, true);
    }""")


def close(page):
    page.evaluate("""() => {
      const x = document.querySelector('.pop-sp-over .pop-x');
      if (x) x.click();
      window.rikuy.closePop(true);
    }""")
    page.keyboard.press('Escape')
    settle(page, 150)
    put(page)


def open_palette(page):
    close(page)
    page.evaluate("() => window.rikuy.runCommand('symbol-palette')")
    settle(page, 250)
    page.locator('.pop-sp').wait_for(state='attached', timeout=5000)


# Independent examples of the visible characters, so a preview that draws the wrong symbol fails too.
KNOWN = {
    '\\alpha': 'α', '\\beta': 'β', '\\Gamma': 'Γ', '\\Omega': 'Ω',
    '\\forall': '∀', '\\sum': '∑', '\\int': '∫', '\\infty': '∞',
    '\\leq': '≤', '\\to': '→', '\\sqrt{}': 'x', '\\frac{}{}': 'ba',
    '\\arg\\max': 'argmax', '\\hbar': 'ℏ',
}

ROWS = r'''() => {
  const p = document.querySelector('.pop-sp');
  if (!p) return null;
  return [...p.querySelectorAll('.sp-item')].map(row => {
    const prev = row.querySelector('.sp-prev');
    const tex = row.dataset.tex;
    const special = {
      '\\sqrt{}':'\\sqrt{x}', '\\frac{}{}':'\\frac{a}{b}',
      '\\xrightarrow{}':'\\xrightarrow{p}', '\\xleftarrow{}':'\\xleftarrow{f}',
      '\\hat{}':'\\hat{x}', '\\tilde{}':'\\tilde{x}', '\\bar{}':'\\bar{x}',
      '\\vec{}':'\\vec{v}', '\\dot{}':'\\dot{x}', '\\ddot{}':'\\ddot{x}',
      '\\widehat{}':'\\widehat{xy}', '\\overline{}':'\\overline{x}'
    };
    const expected = document.createElement('span');
    expected.innerHTML = window.katex.renderToString(special[tex] || tex,
      {throwOnError:false, strict:'ignore', trust:false, output:'html'});
    const k = prev && prev.querySelector('.katex');
    const r = k ? k.getBoundingClientRect() : null;
    return {
      tex: tex,
      text: prev ? prev.textContent : '',
      expected: expected.textContent,
      drawn: !!k && !prev.querySelector('.merr,.katex-error'),
      size: r ? [r.width, r.height] : [0, 0],
      name: row.querySelector('.sp-name')?.textContent || '',
      cmd: row.querySelector('.sp-cmd')?.textContent || ''
    };
  });
}'''

SCAN = r'''(sel) => {
  const vis = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const roots = [...document.querySelectorAll(sel || '.pop, [role=dialog], [role=menu], [role=listbox]')].filter(vis);
  const bad = [], empty = [];
  const re = /\[object [^\]]+\]|\bundefined\b|\bNaN\b/;
  let items = 0;
  for (const root of roots) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while (n = w.nextNode()) if (re.test(n.textContent)) bad.push(n.textContent.trim().slice(0, 120));
    for (const e of [root, ...root.querySelectorAll('*')]) {
      for (const a of ['title','aria-label','placeholder']) {
        const v = e.getAttribute(a);
        if (v && re.test(v)) bad.push(a + ': ' + v);
      }
      if ('value' in e && ['INPUT','TEXTAREA'].includes(e.tagName) && re.test(e.value)) bad.push('value: ' + e.value);
    }
    for (const e of root.querySelectorAll('.eq-menu button, [role=option], .fbx-mi')) {
      if (!vis(e)) continue;
      items++;
      if (!e.textContent.trim() && !e.querySelector('svg,img,canvas'))
        empty.push(e.getAttribute('aria-label') || e.title || e.className);
    }
    for (const e of root.querySelectorAll('.merr,.katex-error')) if (vis(e)) bad.push('math error: ' + e.textContent);
  }
  return {open: roots.length, bad:[...new Set(bad)], empty, items};
}'''


def good(row):
    return (row['drawn'] and bool(row['text'].strip()) and row['text'] == row['expected']
            and row['size'][0] > 0 and row['size'][1] > 0 and row['cmd'] == row['tex']
            and bool(row['name'].strip()))


def run(p, W, H, touch):
    b, page, errs = open_page(p, width=W, height=H, touch=touch, layout='print')
    tag = f'{W}x{H}' + (' touch' if touch else ' desktop')
    try:
        settle(page)
        load_doc(page, DOC)
        settle(page)
        page.wait_for_function('window.katex', timeout=10000)
        page.evaluate("() => localStorage.removeItem('rikuy.symbolMru.v1')")
        click_text(page, 'Second', 0)
        put(page)
        open_palette(page)
        shots = os.environ.get('SYMBOL_SHOTS')
        if shots:
            os.makedirs(shots, exist_ok=True)
            page.screenshot(path=os.path.join(shots, f'{W}x{H}.png'))

        rows = page.evaluate(ROWS) or []
        bad = [r for r in rows if not good(r)]
        check(f'{tag} every symbol palette preview draws its symbol', len(rows) == 150 and not bad,
              {'count': len(rows), 'bad': len(bad), 'first': bad[:3]})
        by = {r['tex']: r for r in rows}
        wrong = {t: by.get(t, {}).get('text') for t, v in KNOWN.items()
                 if by.get(t, {}).get('text', '').replace('\u200b', '').strip() != v}
        check(f'{tag} known symbols, fractions, roots and operators show the right characters', not wrong, wrong)

        box = page.evaluate("""() => {
          const p=document.querySelector('.pop-sp'), a=p.querySelector('.sp-item');
          const r=p.getBoundingClientRect(), q=a.querySelector('.sp-prev').getBoundingClientRect();
          const hit=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);
          return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:innerWidth,h:innerHeight,hit:!!hit&&p.contains(hit)};
        }""")
        check(f'{tag} the palette and its first preview are inside the window',
              box['l'] >= -1 and box['t'] >= -1 and box['r'] <= box['w'] + 1 and box['b'] <= box['h'] + 1 and box['hit'], box)
        s = page.evaluate(SCAN, '.pop-sp')
        check(f'{tag} the palette contains no broken text', not s['bad'] and not s['empty'], s)

        # Some glyphs are wider than the ordinary preview (arg max, the labeled arrows).
        clipped = page.evaluate(r"""() => [...document.querySelectorAll('.sp-item')].flatMap(row => {
          const p=row.querySelector('.sp-prev'), k=p && p.querySelector('.katex');
          if (!k) return [];
          const a=p.getBoundingClientRect(), b=k.getBoundingClientRect();
          return b.left < a.left-1 || b.right > a.right+1 || b.top < a.top-1 || b.bottom > a.bottom+1
            ? [{tex:row.dataset.tex, box:[a.width,a.height], glyph:[b.width,b.height]}] : [];
        })""")
        check(f'{tag} symbol previews are not clipped', bool(rows) and not clipped and any(r['drawn'] for r in rows), clipped)

        page.fill('#sp-q', 'real numbers')
        settle(page, 150)
        found = page.evaluate(ROWS) or []
        check(f'{tag} search results keep their previews',
              bool(found) and found[0]['tex'] == '\\mathbb{R}' and all(good(r) for r in found), found[:3])
        page.locator('#sp-q').press('Enter')
        settle(page, 250)
        check(f'{tag} choosing a symbol still inserts its LaTeX', '$\\mathbb{R}$' in src(page), src(page))

        open_palette(page)
        recent = page.evaluate(ROWS) or []
        check(f'{tag} a recent symbol shows its preview',
              bool(recent) and recent[0]['tex'] == '\\mathbb{R}' and good(recent[0]), recent[:1])

        close(page)
        for mode, value in [
            ('error', "{html:'<span class=\"merr\">bad</span>',err:'bad'}"),
            ('loading', "{html:'<span class=\"mloading\">bad</span>',err:null,loading:true}"),
            ('exception', None),
        ]:
            expr = ("() => { const r=window.rikuy.renderer; r.__originalKatex=r.katex; r.katex=()=>{ "
                    + ("throw new Error('test');" if value is None else "return " + value + ";") + " }; }")
            page.evaluate(expr)
            try:
                page.evaluate("() => window.rikuy.runCommand('symbol-palette')")
                settle(page, 150)
                fb = page.evaluate("""() => {
                  const rows=[...document.querySelectorAll('.sp-item')];
                  const row=rows.find(e=>e.querySelector('.sp-name')?.textContent==='Alpha');
                  return {count:rows.length, alpha:row?.querySelector('.sp-prev')?.textContent,
                    empty:rows.filter(e=>!e.querySelector('.sp-prev')?.textContent.trim()).length};
                }""")
                check(f'{tag} {mode} falls back to Unicode glyphs',
                      fb['count'] == 150 and fb['alpha'] == 'α' and fb['empty'] == 0, fb)
            finally:
                page.evaluate("""() => { const r=window.rikuy.renderer;
                  if (r.__originalKatex) { r.katex=r.__originalKatex; delete r.__originalKatex; }
                  window.rikuy.closePop(true); }""")

        put(page)
        page.keyboard.press('Alt+=')
        settle(page, 350)
        if not touch:
            page.keyboard.press('Control+Alt+s')
        else:
            page.evaluate("() => window.rikuy.runCommand('symbol-palette')")
        settle(page, 300)
        overlay = page.locator('.pop-sp-over').count() > 0
        over = page.evaluate(ROWS) or []
        check(f'{tag} the palette over an equation draws its symbols',
              overlay and len(over) == 150 and all(good(r) for r in over),
              {'overlay': overlay, 'count': len(over), 'first': over[:1]})
        page.evaluate("""() => { const x=document.querySelector('.pop-sp-over .pop-x'); if(x)x.click(); }""")
        for _ in range(3):
            page.keyboard.press('Escape')
            settle(page, 100)
        load_doc(page, DOC)
        settle(page)

        commands = [
            ('quick-style-picker', "window.rikuy.runCommand('quick-style-picker')"),
            ('insert matrix', "window.rikuy.runCommand('insert-matrix-cases')"),
            ('more symbols', "window.rikuy.runCommand('more-symbols')"),
            ('symbol menu', "window.rikuy.runCommand('symbol')"),
            ('snippet palette', "window.rikuy.runCommand('snippet-palette')"),
            ('styles gallery', "window.rikuy.runCommand('styles-more')"),
            ('font menu', "window.rikuy.fontBoxOpen('font',true)"),
            ('font size menu', "window.rikuy.fontBoxOpen('size',true)"),
            ('font dialog', "window.rikuy.runCommand('font-dialog')"),
        ]
        for name, js in commands:
            close(page)
            page.evaluate("() => { " + js + "; }")
            settle(page, 200)
            s = page.evaluate(SCAN, None)
            check(f'{tag} {name} shows no broken or empty entries', s['open'] > 0 and not s['bad'] and not s['empty'], s)

        close(page)
        styles = page.evaluate("""() => {
          return [...document.querySelectorAll('[id^="rb-st-"]')].filter(e=>e.getClientRects().length)
            .map(e=>({id:e.id,text:e.textContent.trim(),svg:!!e.querySelector('svg')}));
        }""")
        check(f'{tag} Styles ribbon entries are not empty',
              all(x['text'] or x['svg'] or x['id'] in ('rb-st-up','rb-st-down','rb-st-more') for x in styles), styles)

        equations = ['eq-gallery'] + ['eq-sym-' + x for x in
            ['basic','greek','ops','arrows','relations','sets','geometry']] + ['eq-' + x for x in
            ['fraction','script','radical','integral','largeop','bracket','function','accent','limit','operator','matrix']]
        problems = []
        for eq in equations:
            close(page)
            page.evaluate("id => window.rikuy.eqOpenMenu(id)", eq)
            settle(page, 80)
            s = page.evaluate(SCAN, '.eq-menu')
            if not s['open'] or not s['items'] or s['bad'] or s['empty']:
                problems.append({'menu': eq, **s})
        check(f'{tag} equation gallery and all equation menus show their previews', not problems, problems[:4])

        close(page)
        for q in ['', 'alpha', 'heading']:
            page.keyboard.press('Escape')
            put(page)
            page.keyboard.press('Alt+q')
            settle(page, 150)
            if q:
                page.keyboard.type(q)
            settle(page, 200)
            s = page.evaluate(SCAN, '.srch-list')
            check(f'{tag} command search {json.dumps(q)} shows clean results',
                  s['open'] > 0 and not s['bad'] and not s['empty'], s)
            page.keyboard.press('Escape')
            settle(page, 100)

        check(f'{tag} zero page errors', not errs, errs[:3])
    finally:
        b.close()


def main():
    with sync_playwright() as p:
        run(p, 1440, 900, False)
        run(p, 390, 844, True)
    print('\n%d passed, %d failed' % (sum(results), len(results) - sum(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
