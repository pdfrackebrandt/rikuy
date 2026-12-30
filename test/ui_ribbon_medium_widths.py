"""The ribbon at medium widths, on every tab including the contextual ones, light and dark, and on a touch tablet.

From 640 to 860 px the tab selector cut its name mid-word ("Reference" for "References",
"Header & F" for "Header & Footer"). Folded groups in the compact ribbon were icons alone, with no
arrow to say they open a menu. The style list was an empty box where the caret's block has no style,
and a tablet's first folded group was cut 2 px at its toolbar's left edge.
- No ribbon control extends past the ribbon's visible area or overlaps another (a scrolling touch
  toolbar may hide a whole control until it is scrolled to).
- The tab selector shows the whole name of every tab; folded groups show that they open a menu;
  the style list names itself; touch controls are at least 44 px.
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle  # noqa: E402

results = []


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)))

AUDIT = r"""() => {
 const rb=document.getElementById('ribbon'), panel=[...rb.querySelectorAll('.rb-panel')].find(p=>!p.hidden);
 const tabs=document.getElementById('rb-tabs');
 const vis=e=>{if(!e||!e.getClientRects().length)return false;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity!==0;};
 const box=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(x=>Math.round(x*10)/10)};
 const name=e=>e.id||e.getAttribute('aria-label')||(e.textContent||'').trim().slice(0,30)||String(e.className);
 const clip=e=>{
   let c={l:Math.max(0,rb.getBoundingClientRect().left),r:Math.min(innerWidth,rb.getBoundingClientRect().right),t:rb.getBoundingClientRect().top,b:rb.getBoundingClientRect().bottom};
   return c;
 };
 const R=box(rb);
 const tb=panel&&panel.querySelector(':scope > .rb-tb');
 const out={rb:R,cls:rb.className,groups:[],cut:[],partial:[],overlap:[],trunc:[],small:[],tabs:null};
 if(!panel)return out;
 out.panel=panel.id;
 const scope=[...tabs.querySelectorAll('button,select'),...panel.querySelectorAll('button,select,input')];
 const collapse=document.getElementById('rb-collapse'); if(collapse)scope.push(collapse);
 const sel=document.getElementById('rb-tabsel'); if(sel&&!scope.includes(sel))scope.push(sel);
 let controls=scope.filter(vis).filter(e=>!e.closest('.pop,[aria-hidden=true]'));
 // avoid checking nested controls
 controls=controls.filter(e=>!controls.some(o=>o!==e&&o.contains(e)));
 const visibleRect=e=>{
   const r=e.getBoundingClientRect(); let v={l:0,r:innerWidth,t:0,b:innerHeight};
   for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){
     const s=getComputedStyle(a),q=a.getBoundingClientRect();
     let al=q.left+a.clientLeft, ar=al+a.clientWidth, at=q.top+a.clientTop, ab=at+a.clientHeight;
     const m=/inset\(([^)]*)\)/.exec(s.clipPath||'');
     if(m){const p=m[1].trim().split(/\s+/).map(parseFloat);at=q.top+(p[0]||0);ar=q.right-(p[1]??p[0]??0);ab=q.bottom-(p[2]??p[0]??0);al=q.left-(0)+(p[3]??p[1]??p[0]??0);}
     if(m||/(hidden|clip|auto|scroll)/.test(s.overflowX)){v.l=Math.max(v.l,al);v.r=Math.min(v.r,ar);}
     if(m||/(hidden|clip|auto|scroll)/.test(s.overflowY)){v.t=Math.max(v.t,at);v.b=Math.min(v.b,ab);}
   }
   return {l:Math.max(r.left,v.l),r:Math.min(r.right,v.r),t:Math.max(r.top,v.t),b:Math.min(r.bottom,v.b)};
 };
 for(const g of panel.querySelectorAll('.rb-grp,.rb-dl')){
   if(!vis(g))continue;
   const q=box(g);
   out.groups.push((g.getAttribute('aria-label')||g.id||'styles')+':'+Math.round(q[0])+'-'+Math.round(q[2])+' '+g.className.replace('rb-grp','').trim()+(g.dataset.rank?' r'+g.dataset.rank:''));
 }
 for(const e of controls){
   const r=e.getBoundingClientRect(),v=visibleRect(e);
   const width=v.r-v.l,height=v.b-v.t;
   const label=name(e);
   if(width<=1||height<=1){out.cut.push(label);continue;}
   if(r.left<v.l-1||r.right>v.r+1||r.top<v.t-1||r.bottom>v.b+1)
      out.partial.push([label,...box(e),'visible',[v.l,v.t,v.r,v.b].map(Math.round)]);
   if(r.width<43.5||r.height<43.5)out.small.push(label+' '+Math.round(r.width)+'x'+Math.round(r.height));
   const seen=new Set();
   const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
   let n;
   while(n=walker.nextNode()){
     if(!n.textContent.trim())continue;
     const p=n.parentElement;
     if(!vis(p)||p.closest('svg,.sr,select,option'))continue;
     const range=document.createRange();range.selectNodeContents(n);
     const t=range.getBoundingClientRect();
     if(!t.width)continue;
     let a=p;
     while(a){
       const s=getComputedStyle(a),q=a.getBoundingClientRect();
       if((/(hidden|clip)/.test(s.overflowX)||/(hidden|clip)/.test(s.overflowY))){
         if(t.left<q.left-1.5||t.right>q.right+1.5||t.top<q.top-2||t.bottom>q.bottom+2){
           const title=e.getAttribute('title')||p.getAttribute('title')||'';
           const key=n.textContent;
           if(!seen.has(key)){seen.add(key);out.trunc.push({label,text:n.textContent.trim(),by:a.id||String(a.className),ellipsis:s.textOverflow,title:!!title,textBox:[t.left,t.top,t.right,t.bottom].map(Math.round),box:box(a)});}
           break;
         }
       }
       if(a===e)break;
       a=a.parentElement;
     }
   }
 }
 for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){
   const a=controls[i],b=controls[j],x=visibleRect(a),y=visibleRect(b);
   const w=Math.min(x.r,y.r)-Math.max(x.l,y.l),h=Math.min(x.b,y.b)-Math.max(x.t,y.t);
   if(w>1&&h>1)out.overlap.push([name(a),name(b),Math.round(w),Math.round(h)]);
 }
 const ts=getComputedStyle(tabs);
 out.tabs={box:box(tabs),display:ts.display,sw:tabs.scrollWidth,cw:tabs.clientWidth,sl:tabs.scrollLeft,ox:ts.overflowX,mask:ts.maskImage,parent:tabs.parentElement.id||tabs.parentElement.className};
 if(tb){const s=getComputedStyle(tb);out.tb={box:box(tb),sw:tb.scrollWidth,cw:tb.clientWidth,sl:tb.scrollLeft,ox:s.overflowX,clip:s.clipPath,mask:s.maskImage};}
 out.rbScroll=[rb.scrollWidth,rb.clientWidth,rb.scrollLeft,getComputedStyle(rb).overflowX,getComputedStyle(rb).clipPath];
 out.theme=[document.documentElement.dataset.theme,document.body.className];
 return out;
}"""

SHOW = r"""t => {
  const a = window.rikuy, rb = document.getElementById('ribbon');
  const pairs = {
    'table-design': ['table-design', 'table-layout'], 'table-layout': ['table-design', 'table-layout'],
    'chart-design': ['chart-design', 'chart-format'], 'chart-format': ['chart-design', 'chart-format'],
    'smart-design': ['smart-design', 'smart-format'], 'smart-format': ['smart-design', 'smart-format']
  };
  // (a contextual tab, shown as selectTab shows a tab, without its object: test/tabs.py does the same)
  a.rbTab = t;
  for (const p of rb.querySelectorAll('.rb-panel')) p.hidden = p.dataset.tab !== t;
  document.getElementById('rp-' + t).querySelector('.rb-tb').append(document.querySelector('.rb-dl'));
  const sel = document.getElementById('rb-tabsel');
  sel.value = t;
  const shown = pairs[t] || [t];
  for (const b of document.querySelectorAll('#rb-tabs .rb-tab')) {
    if (b.classList.contains('ctx')) b.hidden = !shown.includes(b.dataset.tab);
    b.classList.toggle('on', b.dataset.tab === t);
  }
  rb.scrollLeft = 0;
  a.ribbonFit();

  const d = {};
  const sr = sel.getBoundingClientRect(), ss = getComputedStyle(sel);
  if (sr.width > 0) {
    const c = document.createElement('canvas').getContext('2d');
    c.font = ss.fontSize + ' ' + ss.fontFamily;
    const text = sel.selectedOptions[0].textContent;
    const need = c.measureText(text).width;
    // native selects keep about 18 px for their own arrow beyond their padding
    const arrow = ss.appearance === 'none' ? 0 : 18;
    const room = sr.width - parseFloat(ss.borderLeftWidth) - parseFloat(ss.borderRightWidth)
      - parseFloat(ss.paddingLeft) - parseFloat(ss.paddingRight) - arrow;
    d.selector = { text, need: Math.ceil(need), room: Math.floor(room), ok: need <= room + 0.5 };
  }
  d.noArrow = [];
  if (!matchMedia('(pointer: coarse)').matches && innerWidth < 900) {
    for (const g of document.querySelectorAll('#rp-' + t + ' .rb-grp.folded.ico')) {
      const b = g.querySelector(':scope > .rb-gbtn');
      if (!b || !b.getClientRects().length) continue;
      const r = b.getBoundingClientRect();
      const svg = b.querySelector(':scope > svg:not(.rb-gico)');
      const after = getComputedStyle(b, '::after');
      const svgOn = svg && getComputedStyle(svg).display !== 'none' && svg.getBoundingClientRect().width > 0;
      const afterOn = after.content !== 'none' && after.content !== 'normal' && after.display !== 'none'
        && parseFloat(after.width) > 0 && parseFloat(after.borderRightWidth) > 0;
      if ((!svgOn && !afterOn) || r.width < 1) d.noArrow.push(b.id);
    }
  }
  const st = document.getElementById('rb-style');
  if (t === 'home' && st && st.getClientRects().length && !st.value) {
    d.style = st.selectedOptions[0] ? st.selectedOptions[0].textContent.trim() : '';
  }
  return d;
}"""

CASES = [(w, 800, False, dark) for w in (640, 768, 900, 1024, 1180, 1280) for dark in (False, True)]
CASES += [(1024, 768, True, False), (1024, 768, True, True)]


def run(p, width, height, touch, dark):
    ctx, page, errs = open_page(p, width=width, height=height, touch=touch, dark=dark)
    try:
        settle(page, 300)
        tag = f'{width}x{height} ' + ('touch' if touch else 'mouse') + (' dark' if dark else ' light')
        tabs = page.evaluate("() => window.rikuy.rbTabs.filter(t => t !== 'file')")
        outside, overlaps, selectors, arrows, small, styles, wrong = [], [], [], [], [], [], []
        for t in tabs:
            extra = page.evaluate(SHOW, t)
            d = page.evaluate(AUDIT)
            if d.get('panel') != 'rp-' + t:
                wrong.append([t, d.get('panel')])
            # A tab's toolbar may scroll on a touch tablet: only a wholly hidden control can be
            # reached there; a control cut in two at either edge is still a failure.
            scrolls = (d.get('tb', {}).get('sw', 0) > d.get('tb', {}).get('cw', 0) + 1)
            for item in d['partial']:
                outside.append([t, item])
            if d['cut'] and not scrolls:
                # Fully hidden controls are only acceptable in a scrolling toolbar.
                outside.append([t, {'hidden': d['cut']}])
            if d['rbScroll'][0] > d['rbScroll'][1] + 1:
                outside.append([t, {'ribbon scroll': d['rbScroll']}])
            for item in d['overlap']:
                overlaps.append([t, item])
            if extra.get('selector') and not extra['selector']['ok']:
                selectors.append([t, extra['selector']])
            arrows += [[t, x] for x in extra['noArrow']]
            if 'style' in extra and not extra['style']:
                styles.append(t)
            if touch:
                # The font and size fields sit inside a 44 px box: its borders take 2 px of the input.
                for x in d['small']:
                    small.append([t, x])
        check(f'{tag}: every ribbon tab opened ({len(tabs)})', not wrong and len(tabs) >= 18, wrong)
        check(f'{tag}: no ribbon control extends past the visible ribbon', not outside, outside[:8])
        check(f'{tag}: no ribbon controls overlap', not overlaps, overlaps[:8])
        if width <= 860:
            check(f'{tag}: the tab selector shows the whole name of each tab', not selectors, selectors[:8])
        if not touch and width < 900:
            check(f'{tag}: every folded group shows that it opens a menu', not arrows, arrows[:8])
        if width <= 860:
            check(f'{tag}: the style list is not an empty box', not styles, styles)
        if touch:
            check(f'{tag}: ribbon touch controls are at least 44 px', not small, small[:8])
        check(f'{tag}: zero page errors', not errs, errs[:3])
    finally:
        ctx.close()


with sync_playwright() as p:
    for case in CASES:
        run(p, *case)

print(f'{sum(results)}/{len(results)} passed')
sys.exit(0 if all(results) else 1)
