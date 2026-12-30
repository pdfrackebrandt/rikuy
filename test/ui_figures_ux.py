"""Pictures and figures on a desktop, in dark mode, and on a phone upright and on its side:
inserting, the selection frame while scrolling, the Picture Format ribbon, captions, alt text,
Wrap Text and Position, and Size and Position.

Run: cd test && python3 ui_figures_ux.py [desktop dark landscape phone]"""
import os
import sys
import traceback
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle, load_doc, click_text, src, until  # noqa: E402
from picture import WRAP, DOC, PNG, DRAWN, asset, sel_pic, run_cmd  # noqa: E402

results = []
VIEWS = [
    ('desktop', 1440, 900, False, False),
    ('dark', 1440, 900, True, False),
    ('landscape', 844, 390, False, True),
    ('phone', 390, 844, False, True),
]

POP = r"""() => {
  const p = window.rikuy.pop && window.rikuy.pop.el;
  if (!p || p.hidden) return null;
  const r = p.getBoundingClientRect(), st = document.getElementById('status').getBoundingClientRect();
  const inside = (e) => {
    const b = e.getBoundingClientRect();
    return b.width > 0 && b.height > 0 && b.left >= r.left - 1 && b.right <= r.right + 1
      && b.top >= r.top - 1 && b.bottom <= r.bottom + 1;
  };
  const controls = [...p.querySelectorAll('.tb-btns button, [role^=menuitem]')];
  const img = document.querySelector('#pages .a-img'), i = img && img.getBoundingClientRect();
  return {
    rect: [r.left, r.top, r.right, r.bottom].map(Math.round),
    inWindow: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
    aboveStatus: r.bottom <= st.top + 1,
    noSideScroll: p.scrollWidth <= p.clientWidth + 1,
    controls: controls.length,
    visible: controls.filter(inside).length,
    hidden: controls.filter(e => !inside(e)).map(e => e.getAttribute('aria-label') || e.textContent),
    overlap: i ? !(r.right <= i.left || r.left >= i.right || r.bottom <= i.top || r.top >= i.bottom) : false,
    name: p.getAttribute('aria-label') || (p.querySelector('.pop-h') || {}).textContent || ''
  };
}"""

CARET = r"""() => {
  const s = getSelection(), n = s.rangeCount ? s.anchorNode : null;
  const e = n && (n.nodeType === 1 ? n : n.parentElement), c = e && e.closest('#pages .cap');
  if (!c) return { caption: false };
  const r = c.getBoundingClientRect(), d = document.getElementById('desk').getBoundingClientRect();
  return { caption: true, visible: r.top >= d.top - 1 && r.bottom <= d.bottom + 1, text: c.textContent };
}"""


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)), flush=True)


def luminance(rgb):
    import re
    vals = [float(x) / 255 for x in re.findall(r'[\d.]+', rgb)[:3]]
    vals = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in vals]
    return .2126 * vals[0] + .7152 * vals[1] + .0722 * vals[2]


def contrast(a, b):
    x, y = sorted([luminance(a), luminance(b)])
    return (y + .05) / (x + .05)


def run_view(p, name, width, height, dark, touch):
    browser, page, errors = open_page(p, width=width, height=height, dark=dark, touch=touch)
    page.set_default_timeout(7000)

    def ck(label, ok, detail=''):
        check(name + ': ' + label, ok, detail)

    def press(loc):
        loc.scroll_into_view_if_needed()
        if touch:
            loc.tap()
        else:
            loc.click()
        settle(page, 150)

    def close():
        page.evaluate('window.rikuy.closePop(true)')
        settle(page, 80)

    def select():
        close()
        page.evaluate("document.querySelector('#pages .a-img').scrollIntoView({block:'center',inline:'nearest'})")
        sel_pic()(page)
        settle(page, 120)

    def reload(doc=DOC):
        close()
        load_doc(page, doc)
        settle(page, 150)
        if '\\includegraphics' in doc:
            until(page, DRAWN)

    def popup(label):
        info = page.evaluate(POP)
        ck(label + ' stays inside the window and above the status bar',
           info and info['inWindow'] and info['aboveStatus'] and info['noSideScroll'], info)
        return info or {}

    try:
        reload(WRAP('Before it here.\n\nAfter it here.'))
        click_text(page, 'After it')
        before = src(page)
        with page.expect_file_chooser(timeout=7000) as fc:
            page.evaluate("window.rikuy.runCommand('picture', null)")
        fc.value.set_files({'name': 'inserted.png', 'mimeType': 'image/png', 'buffer': PNG})
        until(page, "() => document.querySelector('#pages .a-img img') && window.rikuy.armed && window.rikuy.armed.kind === 'img'")
        until(page, DRAWN)
        settle(page, 300)
        state = page.evaluate(r"""() => {
          const i = document.querySelector('#pages .a-img'), d = document.getElementById('desk');
          if (!i) return {};
          const r = i.getBoundingClientRect(), v = d.getBoundingClientRect();
          return { selected: !!window.rikuy.armed, tab: window.rikuy.rbTab,
            image: [r.left,r.top,r.right,r.bottom], desk: [v.left,v.top,v.right,v.bottom],
            centered: Math.abs((r.top+r.bottom)/2 - (v.top+v.bottom)/2) < 12,
            visible: r.top >= v.top-1 && r.bottom <= v.bottom+1 && r.left >= v.left-1 && r.right <= v.right+1 };
        }""")
        ck('Insert Picture selects the new picture and opens Picture Format',
           'inserted.png' in src(page) and state.get('selected') and state.get('tab') == 'picture-format', state)
        ck('the inserted picture is brought into view', state.get('visible') or state.get('centered'), state)
        page.evaluate('window.rikuy.undo()')
        settle(page, 150)
        ck('one undo removes the inserted picture', src(page) == before, src(page))

        page.set_input_files('#picinput', {'name': 'notes.txt', 'mimeType': 'text/plain', 'buffer': b'not a picture'})
        settle(page, 150)
        ck('an unsupported file is refused and leaves the document unchanged',
           src(page) == before and 'PNG, JPEG and PDF' in page.locator('#toast').inner_text(), src(page))

        asset(page)
        reload()
        select()
        frame = page.evaluate(r"""() => {
          const f = document.querySelector('.pic-frame'), i = document.querySelector('#pages .a-img');
          const a = f.getBoundingClientRect(), b = i.getBoundingClientRect();
          return { hidden: f.hidden, handles: [...f.querySelectorAll('.pic-h')].filter(e => getComputedStyle(e).display !== 'none').length,
            aligned: Math.abs(a.left-b.left)<2 && Math.abs(a.top-b.top)<2 && Math.abs(a.width-b.width)<2 && Math.abs(a.height-b.height)<2,
            clipped: !!f.style.clipPath };
        }""")
        ck('the selected picture has an aligned frame and eight handles',
           not frame['hidden'] and frame['handles'] == 8 and frame['aligned'], frame)

        hits = page.evaluate(r"""() => ['.pic-h-nw','.pic-h-ne','.pic-h-sw','.pic-h-se','.pic-rot'].map(q => {
          const e=document.querySelector('.pic-frame '+q),r=e.getBoundingClientRect();
          return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e;
        })""")
        ck('the visible corner and rotation handles receive presses', all(hits), hits)

        label = page.evaluate(r"""() => {
          const s=document.getElementById('rb-tabsel');
          if (!s.getClientRects().length) {
            const t=document.getElementById('rt-picture-format');
            return {ok:!!t && !t.hidden && t.getClientRects().length>0 && t.textContent.includes('Picture Format')};
          }
          const c=document.createElement('canvas').getContext('2d'), st=getComputedStyle(s);
          c.font=st.font;
          const text=c.measureText('Picture Format').width;
          return {ok:s.value==='picture-format' && s.getBoundingClientRect().width >= text+24,
                  width:s.getBoundingClientRect().width,text};
        }""")
        ck('the ribbon shows the whole Picture Format name', label['ok'], label)

        if not touch:
            fields = page.evaluate("""() => ['rc-picture-height','rc-picture-width'].map(id => {
              const r=document.getElementById(id).getBoundingClientRect(); return [r.left,r.right]; })""")
            ck('Height and Width fields line up', abs(fields[0][0]-fields[1][0]) < 1 and abs(fields[0][1]-fields[1][1]) < 1, fields)

        # Scroll part of the picture under the ribbon: its frame must not cover or intercept the ribbon.
        scroll = page.evaluate(r"""async () => {
          const g=window.rikuy,d=g.desk,i=document.querySelector('#pages .a-img');
          d.scrollTop += i.getBoundingClientRect().top-d.getBoundingClientRect().top+40;
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          g.picHandles.show();
          const f=document.querySelector('.pic-frame'), fr=f.getBoundingClientRect(), dr=d.getBoundingClientRect();
          const cp=getComputedStyle(f).clipPath;
          const nums=(cp.match(/-?[\d.]+px/g)||[]).map(parseFloat);
          const x=fr.left+fr.width/2, y=dr.top-5;
          const hit=document.elementFromPoint(x,y);
          return {cp, top: fr.top+(nums[0]||0), desk:dr.top, partial:fr.top<dr.top && fr.bottom>dr.top,
                  blocked:!!(hit&&hit.closest('.pic-frame')), num:nums.length,
                  bottom:fr.bottom-(nums[2]||0), deskBottom:dr.bottom};
        }""")
        ck('scrolling clips the selection frame to the document area',
           scroll['partial'] and scroll['num'] == 4 and abs(scroll['top']-scroll['desk']) < 1.5
           and scroll['bottom'] <= scroll['deskBottom'] + 1.5 and not scroll['blocked'], scroll)

        near = page.evaluate(r"""async () => {
          const g=window.rikuy,d=g.desk,i=document.querySelector('#pages .a-img');
          d.scrollTop += i.getBoundingClientRect().top-d.getBoundingClientRect().top-8;
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          g.picHandles.show();
          const e=document.querySelector('.pic-frame .pic-rot'),r=e.getBoundingClientRect();
          return {hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e,
                  rect:[r.left,r.top,r.right,r.bottom],cls:e.parentElement.className};
        }""")
        ck('the rotation handle remains reachable near the top of the document area', near['hit'], near)

        reload()
        select()
        run_cmd(page, 'picture-caption')
        cap = page.evaluate(CARET)
        ck('Insert Caption puts a visible caret in the new caption', cap.get('caption') and cap.get('visible'), cap)
        page.keyboard.type('Mountain view')
        settle(page, 150)
        ck('typing writes the caption', r'\captionof{figure}{Mountain view}' in src(page), src(page))
        captioned = src(page)
        select()
        history = page.evaluate('window.rikuy.hist.length')
        run_cmd(page, 'picture-caption')
        cap = page.evaluate(CARET)
        ck('Insert Caption returns to an existing caption without another edit',
           cap.get('caption') and src(page) == captioned and page.evaluate('window.rikuy.hist.length') == history, cap)
        page.keyboard.type(' at dawn')
        settle(page, 150)
        ck('typing continues at the end of the existing caption',
           r'\captionof{figure}{Mountain view at dawn}' in src(page), src(page))

        reload()
        select()
        run_cmd(page, 'picture-alt')
        info = popup('Alt Text')
        ck('Alt Text shows its action buttons', info.get('visible') == 2, info)
        if not touch:
            ck('Alt Text leaves the picture in view', not info.get('overlap'), info)
        alt = page.locator('.pd-alt textarea')
        colors = alt.evaluate("""e => ({fg:getComputedStyle(e,'::placeholder').color,bg:getComputedStyle(e).backgroundColor,
          note:getComputedStyle(document.getElementById('pd-alt-note')).color,
          panel:getComputedStyle(e.closest('.pop')).backgroundColor})""")
        ck('Alt Text placeholder and explanation have readable contrast',
           contrast(colors['fg'], colors['bg']) >= 4.5 and contrast(colors['note'], colors['panel']) >= 4.5, colors)
        alt.fill('Mountains beside a lake')
        press(page.locator('.pd-alt input[type=checkbox]'))
        ck('Mark as decorative disables the description and explains the change',
           alt.is_disabled() and 'removes its description' in page.locator('#pd-alt-note').inner_text())
        press(page.locator('.pd-alt input[type=checkbox]'))
        ck('unmarking decorative restores the description', alt.is_enabled() and alt.input_value() == 'Mountains beside a lake')
        press(page.get_by_role('button', name='OK', exact=True))
        ck('OK saves the alt text', 'alt={Mountains beside a lake}' in src(page), src(page))
        saved = src(page)
        select()
        run_cmd(page, 'picture-alt')
        ck('Alt Text reopens with the saved description', page.locator('.pd-alt textarea').input_value() == 'Mountains beside a lake')
        page.locator('.pd-alt textarea').fill('Discard this')
        press(page.get_by_role('button', name='Cancel', exact=True))
        ck('Cancel leaves the saved alt text unchanged', src(page) == saved, src(page))

        for cid, label in [('picture-wrap', 'Wrap Text'), ('picture-position', 'Position')]:
            select()
            run_cmd(page, cid)
            info = popup(label)
            ck(label + ' shows every option', info.get('controls', 0) >= 8 and info.get('visible') == info.get('controls'), info)
            ck(label + ' marks the current choice',
               page.locator('.pop-pic-menu [aria-checked=true]').get_by_text('In Line with Text', exact=True).count() == 1)

        select()
        run_cmd(page, 'picture-wrap')
        behind = page.locator('.pop-pic-menu').get_by_role('menuitem', name='Behind Text', exact=True).bounding_box()
        bx, by = behind['x'] + behind['width'] / 2, behind['y'] + behind['height'] / 2
        if touch:
            page.touchscreen.tap(bx, by)
        else:
            page.mouse.click(bx, by)
        settle(page, 150)
        why = page.evaluate("""() => ({open:!!window.rikuy.pop, note:[...document.querySelectorAll('.pop-pic-menu .mi-why')].filter(e=>!e.hidden).map(e=>e.textContent).join('')})""")
        ck('an unavailable wrapping choice explains why it is unavailable', why['open'] and 'Square' in why['note'] and src(page) == saved, why)

        select()
        run_cmd(page, 'picture-wrap')
        press(page.locator('.pop-pic-menu').get_by_role('menuitemradio', name='Square', exact=True))
        ck('Square wraps text around the picture', '\\begin{wrapfigure}' in src(page), src(page))
        select()
        run_cmd(page, 'picture-position')
        checked = page.locator('.pop-pic-menu [aria-checked=true]').get_attribute('aria-label')
        ck('Position marks the wrapped picture on the right', checked == 'Right with Text Wrapping', checked)
        press(page.locator('.pop-pic-menu').get_by_role('menuitemradio', name='Top of Page', exact=True))
        ck('Top of Page makes a figure at the top', '\\begin{figure}[t]' in src(page), src(page))

        select()
        run_cmd(page, 'picture-size')
        info = popup('Size and Position')
        ck('Size and Position shows its action buttons', info.get('visible') == 2, info)
        if name == 'landscape':
            fields = page.evaluate("""() => {
              const p=document.querySelector('.pd-size');
              return [...p.querySelectorAll('input,select')].map(e=>{
                const r=e.getBoundingClientRect(),b=p.querySelector('.tb-btns').getBoundingClientRect(),h=p.querySelector('.pop-h').getBoundingClientRect();
                return {name:e.getAttribute('aria-label'),ok:r.top>=h.bottom-1 && r.bottom<=b.top+1 && r.left>=p.getBoundingClientRect().left && r.right<=p.getBoundingClientRect().right};
              });
            }""")
            ck('every Size and Position field is visible on a short landscape screen', all(f['ok'] for f in fields), fields)
        page.locator('.pd-size input[aria-label=Width]').fill('60%')
        press(page.locator('.pd-size').get_by_role('button', name='OK', exact=True))
        ck('Size and Position saves a new width', 'width=0.6\\linewidth' in src(page), src(page))

        select()
        page.locator('#pages .a-img').click(button='right')
        settle(page, 120)
        popup('the picture context menu')
        close()

        page.evaluate("() => { const g=window.rikuy; g.disarm(); g.ribbonSync(); g.picHandles.show(); }")
        settle(page, 100)
        ck('no errors on the page', not [e for e in errors if 'tree.wasm' not in e and 'TeX' not in e], errors[:4])
    except Exception:
        ck('runs to its end', False, traceback.format_exc())
    finally:
        browser.close()


def main():
    only = sys.argv[1:]
    with sync_playwright() as p:
        for view in VIEWS:
            if not only or view[0] in only:
                run_view(p, *view)
    bad = results.count(False)
    print('\n%d passed, %d failed' % (len(results) - bad, bad))
    sys.exit(1 if bad or not results else 0)


if __name__ == '__main__':
    main()
