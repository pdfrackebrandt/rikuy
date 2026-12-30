"""Comments, tracked changes and the Reviewing pane: long text wraps, review controls are
large enough on touch screens, dialogs stay above the status bar, and markup is readable on
light and dark pages."""
import os, sys, traceback
sys.path.insert(0, os.path.dirname(__file__))
from browser import settle, open_page, check, results, load_doc, SHOTS
from playwright.sync_api import sync_playwright

AUTHOR = 'ProfessorAlexandrinaMontgomeryFeatherstonehaughComputationalLinguistics'
LONG = 'This comment discusses the paragraph in considerable detail. ' * 12
URL = 'https://example.com/' + 'verylongunbrokenpath' * 8
DOC = ('\\documentclass{article}\n\\begin{document}\n'
       'The first paragraph has some words that we will change.\n'
       '% comment (Ana) on "first paragraph": Is this right?\n'
       '% reply (Pedro): Yes, I think so.\n\n'
       'The second paragraph has more words.\n'
       '% comment (' + AUTHOR + ') on "second paragraph": ' + LONG + '\n'
       '% reply (Bo): See ' + URL + '\n\n'
       'The third paragraph ends here with removable text.\n'
       '% comment (Bo): Shorter?\n'
       '% comment (Cy): Also check this.\n\n'
       'The fourth paragraph contains another sentence.\n'
       '\\end{document}\n')
VIEWS = [
    ('desktop', 1440, 900, False, False),
    ('1024', 1024, 768, False, False),
    ('dark', 1440, 900, True, False),
    ('landscape', 844, 390, False, True),
    ('phone', 390, 844, False, True),
    ('phone dark', 390, 844, True, True),
]

CONTRAST = r"""() => {
 const parse=s=>{const c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d');x.fillStyle=s;x.fillRect(0,0,1,1);const d=x.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255];};
 const over=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);
 const lum=a=>a.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const cr=(a,b)=>{const x=lum(a),y=lum(b);return +((Math.max(x,y)+.05)/(Math.min(x,y)+.05)).toFixed(2);};
 const pg=document.querySelector('#pages .page'), paper=parse(getComputedStyle(pg).backgroundColor);
 const out={text:[],marks:[]};
 for(const n of ['g-ins','g-ins2','g-ins3','g-ins4']){
   const s=getComputedStyle(pg,'::highlight('+n+')'), b=over(parse(s.backgroundColor),paper);
   out.text.push([n,cr(over(parse(s.color),b),b)]);
 }
 const bar=pg.querySelector('.chg-bar');
 if(bar)out.marks.push(['change bar',cr(over(parse(getComputedStyle(bar).backgroundColor),paper),paper)]);
 for(const d of pg.querySelectorAll('.del-mk'))
   out.marks.push([d.className,cr(over(parse(getComputedStyle(d,'::before').backgroundColor),paper),paper)]);
 const m=pg.querySelector('.cm-mark');
 if(m){
   const touch=matchMedia('(pointer: coarse)').matches;
   const s=getComputedStyle(m,touch?'::before':null);
   const edge=parseFloat(s.borderTopWidth)>0&&s.borderTopStyle!=='none'?s.borderTopColor:s.backgroundColor;
   out.marks.push(['comment mark',Math.max(cr(over(parse(edge),paper),paper),cr(over(parse(s.backgroundColor),paper),paper))]);
   out.text.push(['comment count',cr(parse(getComputedStyle(m).color),over(parse(s.backgroundColor),paper))]);
 }
 return out;
}"""


def edit(page, a, b, who):
    page.evaluate("""([a,b,w])=>{const g=window.rikuy,f=g.main,s=g.files.get(f),at=s.indexOf(a);
      if(at<0)throw Error('missing '+a);g.prefs.who=w;g.closeGroup();
      g.commit([{f,s:at,e:at+a.length,t:b}],null,'type');g.closeGroup();}""", [a, b, who])
    settle(page, 100)


def shot(page, view, name):
    os.makedirs(SHOTS, exist_ok=True)
    page.screenshot(path=os.path.join(SHOTS, 'review-' + view.replace(' ', '-') + '-' + name + '.png'))


def run_view(p, view, w, h, dark, touch):
    browser, page, errors = open_page(p, width=w, height=h, dark=dark, touch=touch,
                                      layout='mobile' if view.startswith('phone') else 'print')
    page.set_default_timeout(8000)
    def ck(name, cond, detail=''):
        return check(view + ': ' + name, cond, detail)
    try:
        load_doc(page, DOC)
        page.wait_for_function('!!window.rikuy.base')
        page.evaluate("""()=>{const g=window.rikuy;g.setBase({t:Date.now(),label:'Opened',files:g.files,track:false});
          g.setTracking(true);g.toggleNav(false);}""")
        edit(page, 'some words', 'several new words', 'Pedro')
        edit(page, 'more words', 'different words', AUTHOR)
        edit(page, ' removable', '', 'Bo')
        edit(page, 'another sentence', 'a further sentence', 'Cy')
        settle(page, 350)
        page.wait_for_function("document.querySelectorAll('#pages .cm-mark').length === 4")

        if view == 'dark' or view == 'phone dark':
            page.evaluate("window.rikuy.runCommand('dark-page')")
            settle(page, 450)
        contrast = page.evaluate(CONTRAST)
        ck('tracked text and comment counts have at least 4.5:1 contrast',
           len(contrast['text']) >= 5 and all(v >= 4.5 for _, v in contrast['text']), contrast)
        ck('change bars, deletions and comment marks have at least 3:1 contrast',
           len(contrast['marks']) >= 4 and all(v >= 3 for _, v in contrast['marks']), contrast)
        shot(page, view, 'page')

        marks = page.evaluate("""()=>{
          const ms=[...document.querySelectorAll('#pages .cm-mark')];
          const pg=document.querySelector('#pages .page'), flow=pg.querySelector('.flow').getBoundingClientRect();
          const P=pg.getBoundingClientRect(), D=document.getElementById('desk').getBoundingClientRect();
          return ms.map((m,i)=>{const r=m.getBoundingClientRect();
            let overlap=false;
            for(const t of pg.querySelectorAll('.flow .t')){
              const range=document.createRange();range.selectNodeContents(t);
              for(const q of range.getClientRects())
                if(Math.min(q.right,r.right)-Math.max(q.left,r.left)>1 && Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top)>1)overlap=true;
            }
            return {w:r.width,h:r.height,top:r.top,bottom:r.bottom,left:r.left,right:r.right,overlap};
          });
        }""")
        ck('comment marks do not cover document text', not any(m['overlap'] for m in marks), marks)
        ck('adjacent comment marks do not overlap each other',
           all(a['bottom'] <= b['top'] + 1 for a, b in zip(marks, marks[1:])), marks)
        if touch:
            ck('comment marks are 44 px touch targets', all(m['w'] >= 43.5 and m['h'] >= 43.5 for m in marks), marks)
        if view.startswith('phone'):
            ck('Mobile View shows comment marks on the screen',
               all(0 <= m['left'] and m['right'] <= w for m in marks), marks)
            initial = page.evaluate("document.querySelector('#pages .page .flow').getBoundingClientRect().width")
            page.evaluate("window.rikuy.runCommand('comments-show')")
            settle(page, 500)
            hidden = page.evaluate("""()=>({n:document.querySelectorAll('#pages .cm-mark').length,
              w:document.querySelector('#pages .page .flow').getBoundingClientRect().width})""")
            ck('hiding comments removes marks and restores the text width', hidden['n'] == 0 and hidden['w'] > initial + 5, [initial, hidden])
            page.evaluate("window.rikuy.runCommand('comments-show')")
            settle(page, 500)
            ck('showing comments restores the marks', page.locator('#pages .cm-mark').count() == 4)

        page.evaluate("window.rikuy.runCommand('show-markup')")
        settle(page, 200)
        menu = page.evaluate("""()=>[...document.querySelectorAll('.pop .mi-n')].map(e=>({
          t:e.textContent, ok:e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1}))""")
        ck('Show Markup displays the full reviewer name', len(menu) > 3 and all(x['ok'] for x in menu)
           and any(x['t'] == AUTHOR for x in menu), menu)
        page.evaluate("window.rikuy.closePop(true)")

        page.evaluate("window.rikuy.runCommand('reviewing-pane')")
        settle(page, 300)
        shot(page, view, 'comments')
        if w <= 980:
            first = page.evaluate("""()=>{const n=document.getElementById('nav').getBoundingClientRect(),
              c=document.querySelector('.cm-card').getBoundingClientRect(),
              s=document.getElementById('status').getBoundingClientRect();
              return {nav:n.top,top:c.top,bottom:c.bottom,status:s.top};}""")
            ck('Reviewing pane opens with the first comment fully in view',
               first['top'] >= first['nav'] and first['bottom'] <= first['status'] + 1, first)

        overflow = page.evaluate("""()=>{
          const bad=[];
          for(const e of document.querySelectorAll('#nav-body .cm-card,#nav-body .cm-head,#nav-body .cm-reply,#nav-body .chg .where')){
            if(e.scrollWidth>e.clientWidth+2)bad.push([e.className,e.scrollWidth,e.clientWidth]);
          }
          const n=document.getElementById('nav-body');
          if(n.scrollWidth>n.clientWidth+2)bad.push(['nav-body',n.scrollWidth,n.clientWidth]);
          return bad;
        }""")
        ck('long comments, links and author names wrap inside the Reviewing pane', not overflow, overflow)

        if touch:
            small = page.evaluate("""()=>[...document.querySelectorAll(
              '#nav-body .cm-card button,#nav-body .chg button,#nav-body .chg-top button,#nav-body .chg-show')]
              .filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();
              return [e.textContent.trim().slice(0,30),r.width,r.height];}).filter(x=>x[1]<43.5||x[2]<43.5)""")
            ck('comment, reply, resolve, accept and reject controls are 44 px touch targets', not small, small)

        page.evaluate("""()=>{const g=window.rikuy,t=g.allComments()[1],
          b=document.querySelectorAll('.cm-card')[1].querySelector('.pop-row button');
          b.scrollIntoView({block:'center'});g.commentPop({thread:t,anchor:b});}""")
        settle(page, 300)
        shot(page, view, 'reply')
        popup = page.evaluate("""()=>{
          const p=document.querySelector('.pop-comment');if(!p)return null;
          const r=p.getBoundingClientRect(),s=document.getElementById('status').getBoundingClientRect();
          const bad=[];
          for(const e of p.querySelectorAll('.pop-h,textarea,.pop-row button')){
            const q=e.getBoundingClientRect();
            const inside=q.top>=r.top-1&&q.bottom<=r.bottom+1&&q.left>=r.left-1&&q.right<=r.right+1;
            const hit=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);
            if(!inside||!hit||!(e===hit||e.contains(hit)))bad.push([e.className,[q.top,q.bottom]]);
          }
          return {r:[r.left,r.top,r.right,r.bottom],status:s.top,overflow:p.scrollWidth-p.clientWidth,
            thread:[...p.querySelectorAll('.cm-msg')].map(e=>e.scrollWidth-e.clientWidth),bad};
        }""")
        ck('long reply dialog stays inside the window and above the status bar',
           popup is not None and popup['r'][0] >= 0 and popup['r'][1] >= 0 and popup['r'][2] <= w + 1
           and popup['r'][3] <= popup['status'] + 1, popup)
        ck('long reply dialog shows its title, reply field and buttons without horizontal overflow',
           popup is not None and not popup['bad'] and popup['overflow'] <= 1 and all(v <= 1 for v in popup['thread']), popup)

        if view in ('desktop', 'phone'):
            page.fill('.pop-comment textarea', 'An additional reply.')
            page.locator('.pop-comment .pop-row button').last.click()
            settle(page, 300)
            ck('sending a reply adds it to the thread',
               page.evaluate("window.rikuy.allComments()[1].replies.some(r=>r.body==='An additional reply.')"))
            page.evaluate("window.rikuy.resolveComment(window.rikuy.allComments()[0])")
            settle(page, 300)
            ck('resolving a comment removes its thread', page.evaluate("window.rikuy.allComments().length") == 3)
            for _ in range(3):
                page.evaluate("window.rikuy.resolveComment(window.rikuy.allComments()[0])")
                settle(page, 150)
            settle(page, 400)
            ck('resolving every comment removes the margin marks', page.locator('#pages .cm-mark').count() == 0)
            if view == 'phone':
                ck('Mobile View gives the comment margin back after the last comment',
                   page.evaluate("!window.rikuy.layout.g.commentGutter"))

            page.evaluate("""()=>{const g=window.rikuy;if(!g.navOpen('changes'))g.runCommand('reviewing-pane');}""")
            settle(page, 200)
            before = page.evaluate("window.rikuy.realChanges().length")
            page.locator('#nav-body .chg').first.get_by_role('button', name='Accept', exact=True).click()
            settle(page, 200)
            page.locator('#nav-body .chg').first.get_by_role('button', name='Reject', exact=True).click()
            settle(page, 200)
            after = page.evaluate("window.rikuy.realChanges().length")
            ck('Accept and Reject each reduce the pending changes', after <= before - 2, [before, after])

        ck('no page errors', not errors, errors[:5])
    except Exception:
        ck('view completes', False, traceback.format_exc())
    finally:
        browser.close()


def main():
    with sync_playwright() as p:
        for v in VIEWS:
            if len(sys.argv) == 1 or v[0] in sys.argv[1:]:
                run_view(p, *v)
    bad = [r for r in results if not r[1]]
    print(f"{len(results) - len(bad)}/{len(results)} passed")
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
