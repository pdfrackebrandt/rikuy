"""The Matrix gallery keeps a margin inside the window, and the math keyboard on portrait phones
has keys of at least 44 px, wrapped into whole rows, above the status bar."""
import os, sys, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, load_doc
from playwright.sync_api import sync_playwright

DOC = ('\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\nSome introductory text here.\n\n'
       '\\begin{equation}\n  \\frac{a^2+b^2}{2} = \\sqrt{x_1 + x_2}\n\\end{equation}\n\n'
       'Second paragraph with $x+1$ inline.\n\\end{document}\n')

KEYS = r'''() => {
  const rect = e => { if (!e || !e.getClientRects().length) return null; const r=e.getBoundingClientRect();
    return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}; };
  const k=document.querySelector('.ML__keyboard.is-visible');
  if (!k) return null;
  const l=k.querySelector('.MLK__layer.is-visible');
  const rows=l && l.querySelector('.MLK__rows');
  if (!rows) return null;
  const visible=e=>e.getClientRects().length && getComputedStyle(e).display!=='none';
  const keys=[...l.querySelectorAll('.MLK__row > div:not(.separator)')].filter(visible);
  const tabs=[...l.querySelectorAll('.MLK__toolbar > div > div')].filter(visible);
  return {name:l.querySelector('.MLK__toolbar .selected')?.getAttribute('data-tooltip'),
    backdrop:rect(k.querySelector('.MLK__backdrop')),status:rect(document.querySelector('#status')),
    pop:rect(document.querySelector('.pop-math')),rows:rect(rows),toolbar:rect(l.querySelector('.MLK__toolbar')),
    field:rect(document.querySelector('#pop-field')),fieldScroll:document.querySelector('#pop-field')?.scrollHeight,
    keys:keys.map(e=>({id:e.id,name:e.getAttribute('aria-label')||e.textContent.trim(),...rect(e)})),
    tabs:tabs.map(rect),scrollTop:rows.scrollTop,scrollHeight:rows.scrollHeight,clientHeight:rows.clientHeight,
    scrollWidth:rows.scrollWidth,clientWidth:rows.clientWidth};
}'''


def start(page, inline=False):
    load_doc(page, DOC)
    settle(page, 200)
    target = page.locator('#pages .atom.a-math').last if inline else page.locator('.it.dm .katex, .it.dm').first
    if not inline:
        page.locator('.it.dm').first.evaluate('(e) => e.scrollIntoView({block:"center"})')
    else:
        target.evaluate('(e) => e.scrollIntoView({block:"center"})')
    target.click()
    page.wait_for_selector('.pop-math #pop-field', timeout=10000)
    settle(page, 300)


def show_keyboard(page):
    page.evaluate("() => { document.querySelector('#pop-field')?.focus(); window.mathVirtualKeyboard.show(); }")
    page.wait_for_function("""() => {
      const k=document.querySelector('.ML__keyboard .MLK__backdrop'),K=window.mathVirtualKeyboard;
      return k && K && K.visible && K.boundingRect && (window.rikuy.kbH||0)>0 &&
        Math.abs(k.getBoundingClientRect().top-K.boundingRect.top)<10 && getComputedStyle(k).opacity==='1';
    }""", timeout=10000)
    settle(page, 400)


def errors_ok(errors):
    return [e for e in errors if 'tree.wasm' not in e and 'TeX' not in e]


def gallery(p, w, h, dark=False):
    tag = f'{w}x{h}' + (' dark' if dark else '')
    browser, page, errors = open_page(p, width=w, height=h, dark=dark)
    try:
        start(page)
        tab = page.get_by_role('tab', name='Equation', exact=True)
        if tab.count() and tab.is_visible():
            tab.click()
        else:
            page.get_by_role('combobox', name='Ribbon tab', exact=True).select_option(label='Equation')
        settle(page, 150)
        tp = page.get_by_role('tabpanel', name='Equation', exact=True)
        button = tp.get_by_role('button', name='Matrix', exact=True)
        if button.count() and button.is_visible():
            button.click()
        else:
            tp.get_by_role('button', name='Structures', exact=True).click()
            settle(page, 150)
            page.locator('.eq-menu').get_by_role('menuitem', name='Matrix', exact=False).first.click()
        page.wait_for_selector('.eq-menu .eq-mx', timeout=10000)
        settle(page, 300)
        g = page.evaluate("""() => {
          const m=document.querySelector('.eq-menu[aria-label="Matrix"]'),r=m.getBoundingClientRect();
          const cut=[...m.querySelectorAll('.eq-mi')].filter(e=>{const q=e.getBoundingClientRect();
            return q.left<r.left-1 || q.right>r.right+1;}).map(e=>e.getAttribute('aria-label'));
          return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,cut,
            count:m.querySelectorAll('.eq-mi').length,sw:m.scrollWidth,cw:m.clientWidth};
        }""")
        check(tag + ': Matrix gallery is at least 16 px inside the left and right edges',
              g['left'] >= 15.5 and g['right'] <= w - 15.5, g)
        check(tag + ': every Matrix choice is whole across the gallery', g['count'] > 0 and not g['cut'] and g['sw'] <= g['cw'] + 1, g)
        check(tag + ': Matrix gallery is inside the window vertically', g['top'] >= 0 and g['bottom'] <= h, g)

        # A wider preview, as when its font arrives late, keeps the same margin.
        page.evaluate("""() => { const x=document.querySelector('.eq-menu .eq-mi'); x.style.minWidth='150px'; }""")
        settle(page, 250)
        late = page.evaluate("""() => { const r=document.querySelector('.eq-menu').getBoundingClientRect(); return [r.left,r.right]; }""")
        check(tag + ': Matrix gallery keeps its margin when its content grows', late[0] >= 15.5 and late[1] <= w - 15.5, late)
        page.evaluate("""() => { document.querySelector('.eq-menu .eq-mi').style.minWidth=''; }""")
        settle(page, 150)

        before = page.locator('#pop-tex').input_value()
        menu = page.get_by_role('menu', name='Matrix', exact=True)
        menu.get_by_role('menuitem').first.click()
        settle(page, 300, full=True)
        after = page.locator('#pop-tex').input_value()
        check(tag + ': choosing a matrix inserts it and closes the gallery',
              after != before and page.locator('.eq-menu').count() == 0, after)
        check(tag + ': no page errors', not errors_ok(errors), errors[:4])
    except Exception:
        check(tag + ': gallery test runs to its end', False, traceback.format_exc()[-1500:])
    finally:
        browser.close()


def partial(g):
    r = g['rows']
    return [k['name'] for k in g['keys'] if k['bottom'] > r['top'] + 1 and k['top'] < r['bottom'] - 1 and
            (k['top'] < r['top'] - 1 or k['bottom'] > r['bottom'] + 1 or k['left'] < r['left'] - 1 or k['right'] > r['right'] + 1)]


def overlaps(keys):
    out = []
    for i, a in enumerate(keys):
        for b in keys[i + 1:]:
            if min(a['right'], b['right']) - max(a['left'], b['left']) > 1 and min(a['bottom'], b['bottom']) - max(a['top'], b['top']) > 1:
                out.append([a['name'], b['name']])
    return out


def phone(p, w, h, dark=False, inline=False):
    tag = f'{w}x{h}' + (' dark' if dark else '') + (' inline' if inline else '')
    browser, page, errors = open_page(p, width=w, height=h, dark=dark, touch=True)
    try:
        start(page, inline)
        show_keyboard(page)
        n = page.locator('.MLK__layer.is-visible .MLK__toolbar > .left > div').count()
        initial = None
        for i in range(n):
            page.locator('.MLK__layer.is-visible .MLK__toolbar > .left > div').nth(i).tap()
            settle(page, 350)
            g = page.evaluate(KEYS)
            layer = f'{tag} keyboard layer {i + 1}' + (f' ({g["name"]})' if g and g['name'] else '')
            check(layer + ': tapping the layer keeps the editor and keyboard open', g is not None and g['pop'] is not None, g)
            if not g or not g['pop']:
                break
            if initial is None:
                initial = g['backdrop']
            small = [k for k in g['keys'] if k['width'] < 43.9 or k['height'] < 43.9]
            check(layer + ': keys are at least 44 px wide and tall', len(g['keys']) > 0 and not small, small[:5])
            check(layer + ': layer tabs are at least 44 px wide and tall',
                  len(g['tabs']) == n and all(t['width'] >= 43.9 and t['height'] >= 43.9 and t['left'] >= 0 and t['right'] <= w for t in g['tabs']), g['tabs'])
            check(layer + ': keys do not overlap', not overlaps(g['keys']), overlaps(g['keys'])[:5])
            check(layer + ': keyboard ends above the status bar',
                  g['backdrop']['bottom'] <= g['status']['top'] + .5 and
                  all(k['left'] >= 0 and k['right'] <= w for k in g['keys']) and g['rows']['bottom'] <= g['status']['top'] + .5,
                  {k: g[k] for k in ('backdrop', 'status', 'rows')})
            check(layer + ': editor ends above the keyboard', g['pop']['bottom'] <= g['backdrop']['top'] + 1 and g['pop']['top'] >= 0,
                  {k: g[k] for k in ('pop', 'backdrop')})
            check(layer + ': no key is cut by the edge of the scrolling area', not partial(g) and g['scrollWidth'] <= g['clientWidth'] + 1,
                  {'partial': partial(g), 'rows': g['rows'], 'scroll': g['scrollTop']})
            check(layer + ': keyboard stays in place between layers', abs(g['backdrop']['top'] - initial['top']) <= 1,
                  [initial, g['backdrop']])
            if g['scrollHeight'] > g['clientHeight'] + 1:
                page.evaluate("""() => { const r=document.querySelector('.MLK__layer.is-visible .MLK__rows'); r.scrollTo({top:r.scrollHeight,behavior:'instant'}); }""")
                settle(page, 250)
                end = page.evaluate(KEYS)
                last = end['keys'][-1]
                r = end['rows']
                check(layer + ': scrolling reaches the last key without cutting keys',
                      last['top'] >= r['top'] - 1 and last['bottom'] <= r['bottom'] + 1 and not partial(end),
                      {'last': last, 'rows': r, 'partial': partial(end), 'scroll': end['scrollTop']})
                page.evaluate("""() => { const r=document.querySelector('.MLK__layer.is-visible .MLK__rows'); r.scrollTo({top:0,behavior:'instant'}); }""")
                settle(page, 150)

        page.locator('.MLK__layer.is-visible .MLK__toolbar > .left > div').nth(0).tap()
        settle(page, 300)
        cut = page.evaluate("""() => {
          const p=document.querySelector('.pop-math'),r=p.getBoundingClientRect();
          if (p.scrollHeight > p.clientHeight+1) p.scrollTop=p.scrollHeight;
          const q=p.getBoundingClientRect();
          const bad=[...p.querySelectorAll('.pop-row select,.pop-row button')].filter(e=>{
            const b=e.getBoundingClientRect();
            return b.height && (b.top<q.top-1 || b.bottom>q.bottom+1);
          }).map(e=>e.textContent.trim());
          const overflow=p.scrollHeight-p.clientHeight;
          p.scrollTop=0;
          return {bad,overflow};
        }""")
        check(tag + ': editor controls are whole, or can be reached by scrolling the editor', not cut['bad'], cut)
        if w >= 360:
            check(tag + ': editor shows all its content without scrolling', cut['overflow'] <= 1, cut)
        before = page.evaluate("() => document.querySelector('#pop-field').getValue()")
        page.locator('.MLK__layer.is-visible .MLK__keycap').filter(has_text='7').first.tap()
        settle(page, 400, full=True)
        after = page.evaluate("() => document.querySelector('#pop-field')?.getValue()")
        check(tag + ': tapping a key types into the equation', after is not None and after != before, [before, after])

        hit = page.evaluate("""() => { const s=document.querySelector('#status'),r=s.getBoundingClientRect();
          const e=document.elementFromPoint(r.left+12,r.top+r.height/2); return !!e && s.contains(e); }""")
        check(tag + ': status bar remains reachable', hit)

        # Tapping the LaTeX source switches away from the visual editor and its keyboard.
        page.locator('#pop-tex').scroll_into_view_if_needed()
        page.locator('#pop-tex').tap()
        page.evaluate("() => window.mathVirtualKeyboard.hide()")
        page.wait_for_function('() => (window.rikuy.kbH || 0) === 0', timeout=5000)
        settle(page, 300)
        check(tag + ': hiding the keyboard clears its reserved height', page.evaluate("() => (window.rikuy.kbH || 0) === 0"))
        page.locator('#pop-field').tap(position={'x': 20, 'y': 20})
        try:
            page.wait_for_function("""() => {
              const k=document.querySelector('.ML__keyboard .MLK__backdrop');
              return k && window.mathVirtualKeyboard.visible &&
                Math.abs(k.getBoundingClientRect().bottom-document.querySelector('#status').getBoundingClientRect().top)<2;
            }""", timeout=10000)
        except Exception:
            pass
        settle(page, 400)
        g = page.evaluate(KEYS)
        check(tag + ': reopened keyboard stays above the status bar',
              g and g['backdrop']['bottom'] <= g['status']['top'] + .5 and g['pop']['bottom'] <= g['backdrop']['top'] + 1,
              g and {k: g[k] for k in ('backdrop', 'status', 'pop')})
        check(tag + ': no page errors', not errors_ok(errors), errors[:4])
    except Exception:
        check(tag + ': keyboard test runs to its end', False, traceback.format_exc()[-1500:])
    finally:
        browser.close()


def main():
    with sync_playwright() as p:
        gallery(p, 1440, 900)
        gallery(p, 1280, 800, dark=True)
        gallery(p, 1920, 1080)
        phone(p, 390, 844)
        phone(p, 390, 844, dark=True)
        phone(p, 360, 740)
        phone(p, 320, 568)
        phone(p, 390, 844, inline=True)
    bad = [r for r in results if not r[1]]
    print('\n%d/%d passed, %d failed' % (len(results) - len(bad), len(results), len(bad)))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
