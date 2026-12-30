"""Citations and references: long names wrap, popovers stay above the status bar, touch targets are
44 px, highlighted text is readable, and a search with no match says so.

    cd test && python3 ui_citations_ux.py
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


BIB = r'''@book{knuth84, author={Donald E. Knuth}, title={The TeXbook}, year={1984}, publisher={Addison-Wesley}}

@article{long2024, author={Alexandrina Konstantinopoulos-Wolfeschlegelsteinhausen and Bartholomew Fitzgerald and Christina Montgomery},
 title={A comprehensive investigation into the reproducibility of large scale computational experiments}, journal={J}, year={2024}}

@misc{unbroken2025, author={{SupercalifragilisticexpialidociousInternationalResearchConsortium}},
 title={https://example.org/abcdefghijklmnopqrstuvwxyz0123456789abcdefghijklmnopqrstuvwxyz}, year={2025}}

@article{lamport94, author={Leslie Lamport}, title={LaTeX}, journal={J}, year={1994}}
'''
DOC = ('\\documentclass{article}\n\\usepackage{natbib}\n\\begin{document}\n'
       'Earlier work \\citep{knuth84,long2024}. Words to cite here.\n\n'
       'Another result \\citet{unbroken2025} and \\citep{lamport94}.\n\n'
       '\\bibliographystyle{plainnat}\n\\bibliography{refs}\n\\end{document}\n')

MEASURE = r'''(sel) => {
 const p = document.querySelector(sel);
 if (!p) return null;
 const rect = e => { const r=e.getBoundingClientRect(); return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}; };
 const parse = s => { const m=(s||'').match(/[\d.]+/g); return m ? m.map(Number) : [0,0,0,0]; };
 const bg = e => {
   const layers=[];
   for(let x=e;x;x=x.parentElement){const c=parse(getComputedStyle(x).backgroundColor),a=c.length>3?c[3]:1;if(a>0)layers.push([...c.slice(0,3),a]);if(a>=1)break;}
   let out=[255,255,255];
   for(const l of layers.reverse()) out=out.map((v,i)=>l[i]*l[3]+v*(1-l[3]));
   return out;
 };
 const lum = c => {const a=c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2];};
 const contrast = e => {
   const x=lum(parse(getComputedStyle(e).color)), y=lum(bg(e));
   return Number(((Math.max(x,y)+.05)/(Math.min(x,y)+.05)).toFixed(2));
 };
 const list=p.querySelector('.plist, .refs-list');
 const labels=[...p.querySelectorAll('.pop-cite .pitem > b, #srcm-list .refs-it b')];
 const outside=labels.filter(e=>{
   const box=e.closest('button').getBoundingClientRect(), rg=document.createRange();rg.selectNodeContents(e);
   return [...rg.getClientRects()].some(r=>r.width && (r.left<box.left-1 || r.right>box.right+1 || r.top<box.top-1 || r.bottom>box.bottom+1));
 }).map(e=>e.textContent);
 const marked=[...p.querySelectorAll('.pop-cite .pitem.on > span, .pop-qi .pitem.on .qi-sub, .pop-qi .pitem.on .qi-meta, #srcm-list .refs-it.on small')];
 return {
   box:rect(p), status:document.getElementById('status').getBoundingClientRect().top,
   overflow:p.scrollWidth-p.clientWidth,
   listOverflow:list?list.scrollWidth-list.clientWidth:0,
   outside,
   contrasts:marked.map(e=>[e.textContent.slice(0,40),contrast(e)]),
   controls:[...p.querySelectorAll('button, input, select')].filter(e=>e.getClientRects().length && getComputedStyle(e).visibility!=='hidden').map(e=>{
     const r=e.getBoundingClientRect();return [e.id||e.getAttribute('aria-label')||e.textContent.trim().slice(0,30),Math.round(r.width*10)/10,Math.round(r.height*10)/10];
   })
 };
}'''

VIEWS = [
    ('1440x900', 1440, 900, False, False),
    ('1024x768', 1024, 768, False, False),
    ('1440x900 dark', 1440, 900, False, True),
    ('844x390 touch', 844, 390, True, False),
    ('390x844 touch dark', 390, 844, True, True),
]


def run(p, tag, w, h, touch, dark):
    b, page, errs = open_page(p, width=w, height=h, touch=touch, dark=dark)
    settle(page)

    def load(empty=False):
        page.evaluate('rikuy.closePop(true)')
        load_doc(page, '\\documentclass{article}\n\\begin{document}\nWords to cite here.\n\\end{document}\n' if empty else {'main.tex': DOC, 'refs.bib': BIB})
        page.evaluate('rikuy.bib.load()')
        settle(page, 200)
        page.evaluate('rikuy.selectTab("references")')

    def command(c):
        page.evaluate('rikuy.closePop(true)')
        page.evaluate(r'''() => { const g=rikuy, s=g.src(g.main); g.restoreCaret({f:g.main, p:s.indexOf('Words to cite')+13}); }''')
        settle(page, 100)
        page.evaluate('(c) => rikuy.runCommand(c)', c)
        settle(page, 300)

    def measure(sel):
        d = page.evaluate(MEASURE, sel)
        if d is None:
            check(f'{tag}: {sel} opens', False)
        return d

    def bounded(d, name):
        box = d['box']
        check(f'{tag} {name}: above the status bar and inside the window',
              box['l'] >= -1 and box['r'] <= w + 1 and box['t'] >= -1 and box['b'] <= d['status'] + 1,
              [box, d['status']])

    load()
    command('citation')
    d = measure('.pop-cite')
    if d:
        check(f'{tag} citation picker: long author names stay inside their choices',
              not d['outside'] and d['overflow'] <= 1 and d['listOverflow'] <= 1,
              [d['outside'], d['overflow'], d['listOverflow']])
        if w >= 640:
            bounded(d, 'citation picker')
        if touch:
            small = [c for c in d['controls'] if c[1] < 43.5 or c[2] < 43.5]
            check(f'{tag} citation picker: controls are at least 44 px', not small, small)
        check(f'{tag} citation picker: highlighted title has 4.5:1 contrast',
              d['contrasts'] and all(c[1] >= 4.5 for c in d['contrasts']), d['contrasts'])

        if (w, h) == (844, 390):
            whole = page.evaluate(r'''() => {
              const p=document.querySelector('.pop-cite'), q=p.querySelector('.plist').getBoundingClientRect(), r=p.getBoundingClientRect();
              return q.top >= r.top-1 && q.bottom <= r.bottom+1 && p.scrollHeight <= p.clientHeight+1;
            }''')
            check(f'{tag} citation picker: the whole list and fields fit without the popover cutting a choice', whole)

        page.locator('#pop-citesearch').fill('zzzz-no-match')
        settle(page, 100)
        text = page.locator('.pop-cite .plist').inner_text() if page.locator('.pop-cite .plist').is_visible() else ''
        check(f'{tag} citation picker: an unmatched search says so', 'No sources match your search' in text, text)

    command('quick-cite')
    d = measure('.pop-qi')
    if d:
        if w >= 640:
            bounded(d, 'quick citation')
        check(f'{tag} quick citation: highlighted details have 4.5:1 contrast',
              d['contrasts'] and all(c[1] >= 4.5 for c in d['contrasts']), d['contrasts'])
        if touch:
            small = [c for c in d['controls'] if c[1] < 43.5 or c[2] < 43.5]
            check(f'{tag} quick citation: controls are at least 44 px', not small, small)

    page.evaluate('rikuy.closePop(true)')
    page.locator('.a-cite').first.click()
    settle(page, 300)
    d = measure('.pop-cite')
    if d:
        if touch:
            small = [c for c in d['controls'] if c[1] < 43.5 or c[2] < 43.5]
            check(f'{tag} editing a citation: remove buttons and other controls are at least 44 px', not small, small)
        chips = page.evaluate(r'''() => [...document.querySelectorAll('.pop-cite .chipk')].map(c => {
          const r=c.getBoundingClientRect(), x=c.querySelector('button').getBoundingClientRect(), p=c.closest('.pop').getBoundingClientRect();
          const range=document.createRange(); range.selectNodeContents(c.firstChild);
          const t=range.getBoundingClientRect();
          return {inside:r.left>=p.left && r.right<=p.right && x.right<=r.right+1, beside:x.left>=t.right-1};
        })''')
        check(f'{tag} editing a citation: each remove button stays beside its citation name',
              chips and all(c['inside'] and c['beside'] for c in chips), chips)

    page.evaluate('rikuy.closePop(true)')
    page.evaluate(r'''() => { const g=rikuy, s=g.src(g.main); g.restoreCaret({f:g.main, p:s.indexOf('\\citet')+8}); }''')
    settle(page, 150)
    page.evaluate('rikuy.runCommand("peek-definition")')
    settle(page, 300)
    d = measure('.pop-peek')
    if d:
        check(f'{tag} citation preview: a long title or author does not overflow', d['overflow'] <= 1, d['overflow'])

    command('manage-sources')
    page.locator('#srcm-list .refs-it').nth(1).click()
    settle(page, 100)
    d = measure('.pop-srcm')
    if d:
        check(f'{tag} Source Manager: selected source details have 4.5:1 contrast',
              d['contrasts'] and all(c[1] >= 4.5 for c in d['contrasts']), d['contrasts'])
    page.locator('#srcm-search').fill('zzzz-no-match')
    settle(page, 100)
    text = page.locator('#srcm-list').inner_text()
    check(f'{tag} Source Manager: an unmatched search says so', 'No sources match your search' in text, text)

    load(True)
    command('manage-sources')
    check(f'{tag} Source Manager: with no sources it does not ask to pick one',
          not page.locator('.pop-srcm .src-prev').is_visible() and 'No sources yet' in page.locator('#srcm-list').inner_text())

    check(f'{tag}: zero page errors', not errs, errs[:3])
    b.close()


with sync_playwright() as p:
    for v in VIEWS:
        run(p, *v)

print(f'{sum(results)}/{len(results)} passed')
sys.exit(0 if all(results) else 1)
