"""Display equation editing: the phone sheet stays above the status bar, touch controls are 44 px,
the box stays between the ribbon and the status bar, and structure previews and the math
keyboard have readable contrast in light and dark mode."""
import io, os, re, sys, traceback
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, src, load_doc, SHOTS
from playwright.sync_api import sync_playwright

DOC = ('\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\nSome introductory text here.\n\n'
       '\\begin{equation}\n  \\frac{a^2+b^2}{2} = \\sqrt{x_1 + x_2}\n\\end{equation}\n\n'
       'Second paragraph with $x+1$ inline.\n\n\\[\n y = 2x + 3\n\\]\n\nFinal paragraph.\n\\end{document}\n')

GEO = r'''() => {
  const rect = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect();
    return {left:r.left, top:r.top, right:r.right, bottom:r.bottom, width:r.width, height:r.height}; };
  const p = document.querySelector('.pop-math');
  const K = window.mathVirtualKeyboard;
  const kb = K && K.visible && K.boundingRect && K.boundingRect.height ? K.boundingRect.top : null;
  return {pop:rect(p), status:rect(document.querySelector('#status')), ribbon:rect(document.querySelector('#ribbon')),
    tex:rect(p && p.querySelector('#pop-tex')), field:rect(p && p.querySelector('#pop-field')), kb,
    controls:p ? [...p.querySelectorAll('.pop-x, .pop-row select, .pop-row button')].map(e => ({
      name:e.getAttribute('aria-label') || e.textContent.trim(), ...rect(e)})) : []};
}'''

CONTRAST = r'''([rootSel, itemSel]) => {
  const parse = c => { const m = c && c.match(/rgba?\(([^)]+)\)/); if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0],p[1],p[2],p.length > 3 ? p[3] : 1]; };
  const bg = e => { const chain=[]; for (let x=e; x; x=x.parentElement) {
      // The keyboard's backdrop is a sibling behind its plates, not their ancestor.
      if (x.matches('.ML__keyboard')) {
        const plate=x.querySelector('.MLK__plate'), backdrop=x.querySelector('.MLK__backdrop');
        for (const layer of [plate,backdrop]) { if (!layer) continue; const c=parse(getComputedStyle(layer).backgroundColor);
          if (c && c[3]>0) chain.push(c); if (c && c[3]>=1) break; }
        break;
      } const c=parse(getComputedStyle(x).backgroundColor);
      if (c && c[3]>0) { chain.push(c); if (c[3]>=1) break; } }
    let b=[255,255,255]; for (const c of chain.reverse()) b=b.map((v,i)=>c[i]*c[3]+v*(1-c[3])); return b; };
  const lum = c => { const a=c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);});
    return .2126*a[0]+.7152*a[1]+.0722*a[2]; };
  const out=[];
  for (const root of document.querySelectorAll(rootSel)) {
    for (const e of root.querySelectorAll(itemSel)) {
      const r=e.getBoundingClientRect(), s=getComputedStyle(e);
      if (!r.width || !r.height || s.visibility==='hidden' || s.display==='none') continue;
      const text=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
      if (!text || text==='\u200b') continue;
      if (rootSel==='.eq-menu' && text!=='□') continue;
      const b=bg(e), c=parse(s.color);
      let op=1; for(let x=e;x;x=x.parentElement) op*=Number(getComputedStyle(x).opacity);
      const alpha=c[3]*op, f=b.map((v,i)=>c[i]*alpha+v*(1-alpha));
      const l1=lum(f),l2=lum(b);
      out.push({text, color:s.color, ratio:+((Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)).toFixed(2)});
    }
  }
  return out;
}'''

VIEWS = [
    ('1440x900', 1440, 900, False, False),
    ('1024x768', 1024, 768, False, False),
    ('1440x900 dark', 1440, 900, True, False),
    ('844x390 touch', 844, 390, True, True),
    ('390x844 touch', 390, 844, False, True),
    ('390x844 touch dark', 390, 844, True, True),
]


def show_tab(page):
    tab = page.get_by_role('tab', name='Equation', exact=True)
    if tab.count() and tab.is_visible():
        tab.click()
    else:
        page.get_by_role('combobox', name='Ribbon tab', exact=True).select_option(label='Equation')
    settle(page, 150)


def set_keyboard(page, up):
    if up:
        page.evaluate("""() => { const f=document.querySelector('#pop-field'); if(f) f.focus(); window.mathVirtualKeyboard.show(); }""")
        page.wait_for_function('() => (window.rikuy.kbH || 0) > 0', timeout=10000)
    else:
        # Tapping the LaTeX source switches away from the visual editor and its keyboard.
        page.locator('#pop-tex').tap()
        page.evaluate('() => window.mathVirtualKeyboard.hide()')
        page.wait_for_function('() => (window.rikuy.kbH || 0) === 0', timeout=10000)
    settle(page, 500)


def open_gallery(page, menu):
    tp = page.get_by_role('tabpanel', name='Equation', exact=True)
    b = tp.get_by_role('button', name=menu, exact=True)
    if b.count() and b.is_visible():
        b.evaluate('(e) => e.click()')
    else:
        tp.get_by_role('button', name='Structures', exact=True).evaluate('(e) => e.click()')
        settle(page, 150)
        page.locator('.eq-menu').get_by_role('menuitem', name=menu, exact=False).first.evaluate('(e) => e.click()')
    page.wait_for_selector('.eq-menu .eq-mx', timeout=10000)
    settle(page, 150)


def close_gallery(page):
    if page.locator('.eq-menu').count():
        page.keyboard.press('Escape')
        settle(page, 100)


def run_view(p, tag, w, h, dark, touch):
    browser, page, errors = open_page(p, width=w, height=h, dark=dark, touch=touch)
    try:
        load_doc(page, DOC)
        settle(page, 200)
        eq = page.locator('.it.dm').first
        eq.evaluate('(e) => e.scrollIntoView({block:"center"})')
        page.locator('.it.dm .katex, .it.dm').first.click()
        page.wait_for_selector('.pop-math #pop-field', timeout=10000)
        settle(page, 300)

        if touch:
            set_keyboard(page, True)
            # The keyboard slides in; measure it only once it has reached its place.
            page.wait_for_function("""() => {
              const k=document.querySelector('.ML__keyboard .MLK__backdrop'), K=window.mathVirtualKeyboard;
              return k && K && K.boundingRect && Math.abs(k.getBoundingClientRect().top-K.boundingRect.top)<10 &&
                getComputedStyle(k).opacity==='1';
            }""", timeout=10000)
            keys = page.evaluate("""() => {
              const out=[];
              const sel='.MLK__toolbar .selected, .MLK__shift *, .ML__box-placeholder, .ML__box-placeholder *';
              for (const root of document.querySelectorAll('.ML__keyboard')) for (const e of root.querySelectorAll(sel)) {
                const text=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
                const r=e.getBoundingClientRect();
                if (!text || text==='\u200b' || !r.width || !r.height || getComputedStyle(e).visibility==='hidden') continue;
                // Read the background from the key itself, or from the keyboard beside its toolbar.
                const key=e.closest('.MLK__keycap');
                let points=[];
                if (key) { const k=key.getBoundingClientRect(); points.push([k.left+3,k.bottom-3],[k.right-3,k.bottom-3]); }
                out.push({text,color:getComputedStyle(e).color,points,box:[r.left,r.top,r.right,r.bottom]});
              }
              return out;
            }""")
            page.evaluate("() => Promise.all(document.getAnimations().filter(a => a.effect && a.effect.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => null)))")
            im=Image.open(io.BytesIO(page.screenshot())).convert('RGB')
            lum=lambda c: sum(w*(v/255/12.92 if v/255<=.04045 else ((v/255+.055)/1.055)**2.4) for w,v in zip((.2126,.7152,.0722),c))
            for k in keys:
                fg=[float(v) for v in re.findall(r'[\d.]+',k['color'])[:3]]
                ratios=[]
                points=k.pop('points')
                box=k.pop('box')
                backgrounds=[im.getpixel((min(im.width-1,max(0,int(x))),min(im.height-1,max(0,int(y))))) for x,y in points]
                if not points:
                    crop=im.crop(tuple(int(v) for v in box))
                    colors=crop.getcolors(crop.width*crop.height)
                    backgrounds=[max(colors)[1]]
                for bg in backgrounds:
                    l1,l2=lum(fg),lum(bg)
                    ratios.append((max(l1,l2)+.05)/(min(l1,l2)+.05))
                k['ratio']=round(min(ratios),2)
            low = [k for k in keys if k['ratio'] < 4.5]
            check(tag + ': math keyboard labels have contrast of at least 4.5:1', len(keys) >= 3 and not low, low or keys)

            g = page.evaluate(GEO)
            small = [c for c in g['controls'] if c.get('width', 0) < 43.5 or c.get('height', 0) < 43.5]
            check(tag + ': numbering selector, Copy for Word, Done and Close are at least 44 px', len(g['controls']) == 4 and not small, g['controls'])

            if w < 640:
                check(tag + ': with the math keyboard up the editor ends above it',
                      g['kb'] is not None and g['pop']['bottom'] <= g['kb'] + 1 and g['pop']['top'] >= 0, g)
                check(tag + ': with the math keyboard up the LaTeX and the equation are whole in the editor',
                      all(x['top'] >= g['pop']['top'] and x['bottom'] <= g['pop']['bottom'] for x in (g['tex'], g['field'])), g)

            set_keyboard(page, False)
            g = page.evaluate(GEO)
            if w < 640:
                check(tag + ': with the math keyboard down the editor ends above the status bar',
                      g['kb'] is None and g['pop']['bottom'] <= g['status']['top'] and g['pop']['top'] >= 0
                      and g['status']['top'] - g['pop']['bottom'] <= 16, g)
                done = [c for c in g['controls'] if c['name'] == 'Done'][0]
                hit = page.evaluate("""([x,y]) => { const e=document.elementFromPoint(x,y); return !!e && e.textContent.trim()==='Done'; }""",
                                    [done['left'] + done['width'] / 2, done['top'] + done['height'] / 2])
                check(tag + ': Done can be tapped', hit, g)
                check(tag + ': the editor stays within the width of the phone', g['pop']['left'] >= 0 and g['pop']['right'] <= w, g)
        else:
            g = page.evaluate(GEO)
            check(tag + ': the editor is below the ribbon and above the status bar',
                  g['pop']['top'] >= g['ribbon']['bottom'] and g['pop']['bottom'] <= g['status']['top'], g)

        show_tab(page)
        for menu in ('Fraction', 'Script', 'Radical', 'Matrix', 'Accent'):
            open_gallery(page, menu)
            slots = page.evaluate(CONTRAST, ['.eq-menu', '.eq-mx span'])
            low = [k for k in slots if k['ratio'] < 4.5]
            check(tag + ': ' + menu + ' empty slots have contrast of at least 4.5:1', len(slots) > 0 and not low, low[:4] or slots)
            close_gallery(page)

        # A structure still writes plain LaTeX, without the preview's colours.
        open_gallery(page, 'Fraction')
        page.get_by_role('menu', name='Fraction', exact=True).get_by_role('menuitem', name='stacked fraction', exact=True).evaluate('(e) => e.click()')
        settle(page, 400, full=True)
        value = page.locator('#pop-tex').input_value()
        check(tag + ': inserting a fraction writes LaTeX without preview colours', value.count('\\frac') == 2 and 'color' not in value, value)

        page.locator('#pop-env').select_option('equation*')
        settle(page, 400, full=True)
        check(tag + ': the numbering selector makes the equation unnumbered', '\\begin{equation*}' in src(page), src(page))

        done = page.locator('.pop-math .pop-row').get_by_role('button', name='Done', exact=True)
        if touch:
            done.scroll_into_view_if_needed()
            done.tap()
        else:
            done.click()
        settle(page, 250)
        check(tag + ': Done closes the editor', page.locator('.pop-math').count() == 0)
        check(tag + ': no page errors', not [e for e in errors if 'tree.wasm' not in e and 'TeX' not in e], errors[:4])
    except Exception:
        check(tag + ': runs to its end', False, traceback.format_exc()[-1500:])
    finally:
        browser.close()


def run():
    with sync_playwright() as p:
        for v in VIEWS:
            run_view(p, *v)
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    run()
