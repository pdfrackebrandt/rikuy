"""File view, recent documents, AutoCorrect Options and the installed app's notices.

- Below 1000 px, File still shows how to install Rikuy, including the iPhone and iPad steps.
- On a short touch screen in landscape, File's groups stand in two columns.
- The Recent heading is apart from the section above it, and long recent file names are whole.
- Tab reaches File's install controls and the empty Recent list's Open a file.
- AutoCorrect Options wraps long replacements, keeps Delete in its row, lines up Add, and has
  readable placeholders.
- On a phone, Offline and an available update are shown above the status bar.
"""
import os
import re
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import browser  # noqa: E402
from browser import open_page, settle  # noqa: E402

results = []
DIST = os.environ.get('RIKUY_DIST') or os.path.join(browser.ROOT, 'dist')
SHOTS = os.environ.get('RIKUY_SHOTS')
VIEWS = [
    ('1440x900', 1440, 900, False, False, False),
    ('1024x768', 1024, 768, False, False, False),
    ('1440x900 dark', 1440, 900, False, True, False),
    ('844x390 touch', 844, 390, True, False, False),
    ('390x844 touch', 390, 844, True, True, True),
]
PREFIX = 'Annual_report_of_the_research_group_and_its_supplementary_measurements_for_'
DOCS = [
    {'pid': 'ux-a', 'name': PREFIX + '2025.tex', 't': 1798000000000},
    {'pid': 'ux-b', 'name': PREFIX + '2026.tex', 't': 1797900000000},
    {'pid': 'ux-c', 'name': 'Notes.tex', 't': 1797800000000},
]
LONG_REPLACEMENT = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' * 2


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -- ' + str(detail)), flush=True)


def shot(page, tag, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        page.screenshot(path=os.path.join(SHOTS, re.sub(r'\W+', '-', tag) + '-' + name + '.png'))


def open_file(page):
    page.evaluate("() => window.rikuy.selectTab('file')")
    page.wait_for_function("() => document.body.classList.contains('file-open') && document.querySelector('#rf-home .rf-recent-list')?.childElementCount > 0")
    settle(page, 150)


def close_file(page):
    page.evaluate("() => { const a = window.rikuy; if (a.pop) a.closePop(); if (document.body.classList.contains('file-open')) a.closeFileView(true); }")
    settle(page, 150)


INFO = r"""(sel) => [...document.querySelectorAll(sel)].map((e) => {
  if (!e.checkVisibility() || !e.getClientRects().length) return { id: e.id, visible: false };
  e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const r = e.getBoundingClientRect();
  const range = document.createRange(); range.selectNodeContents(e);
  const rects = [...range.getClientRects()].filter((q) => q.width && q.height);
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { id: e.id, text: e.textContent.trim().slice(0, 100), visible: true,
    left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height,
    whole: e.scrollWidth <= e.clientWidth + 1 && rects.every((q) => q.left >= r.left - 1 && q.right <= r.right + 1 && q.top >= r.top - 1 && q.bottom <= r.bottom + 1),
    hit: !!hit && (hit === e || e.contains(hit)) };
})"""

CONTRAST = r"""(sel) => {
 const parse=c=>{const m=c.match(/[\d.]+/g);if(!m)return [0,0,0,0];return [+m[0],+m[1],+m[2],m[3]===undefined?1:+m[3]]};
 const lum=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 return [...document.querySelectorAll(sel)].map(e=>{
  const chain=[];for(let p=e;p;p=p.parentElement)chain.push(p);
  let bg=[255,255,255];
  for(const p of chain.reverse()){const c=parse(getComputedStyle(p).backgroundColor);bg=bg.map((v,i)=>c[i]*c[3]+v*(1-c[3]));}
  const s=getComputedStyle(e,'::placeholder'),c=parse(s.color),alpha=c[3]*Number(s.opacity);
  const fg=bg.map((v,i)=>c[i]*alpha+v*(1-alpha));
  const a=lum(fg),b=lum(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
 });
}"""


def focused(page):
    return page.evaluate("() => { const e = document.activeElement; return e ? (e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30)) : ''; }")


def notice_state(page):
    return page.evaluate(r"""() => {
      const s = document.getElementById('status'); s.scrollLeft = 0;
      const items = ['st-net', 'st-update'].map(id => {
        const e = document.getElementById(id); if (!e || !e.checkVisibility({ checkVisibilityCSS: true })) return null;
        const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { id, left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height,
          hit: !!t && (t === e || e.contains(t)) };
      });
      return { items, ok: items.every(e => e && e.hit && e.left >= 0 && e.right <= innerWidth + .5 && e.top >= 0 && e.bottom <= innerHeight + .5) };
    }""")


def run(p, tag, w, h, touch, dark, ios):
    init = "Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });" if ios else None
    b, page, errs = open_page(p, width=w, height=h, touch=touch, dark=dark, init=init, layout='print')
    try:
        def hosted(route):
            with open(os.path.join(DIST, 'index.html'), encoding='utf8') as f:
                meta = re.search(r'<meta name="rikuy-app"[^>]*>', f.read()).group(0)
            with open(os.path.join(DIST, 'rikuy.html'), encoding='utf8') as f:
                html = browser.SKELETON_HEAD.replace('<head>', '<head>' + meta, 1) + f.read() + '</body></html>'
            route.fulfill(status=200, content_type='text/html; charset=utf-8', headers=browser.policy(DIST, '/'), body=html)

        page.context.route('https://rikuy.test/hosted', hosted)
        page.goto('https://rikuy.test/hosted')
        page.wait_for_function('() => window.rikuy && document.querySelector(".page .it") && document.getElementById("boot").hidden', timeout=20000)
        page.evaluate('() => window.rikuy.ready')
        settle(page, 200)
        page.evaluate("""() => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }),
          { prompt: async () => { window.__prompted = true; }, userChoice: Promise.resolve({ outcome: 'dismissed' }) }))""")

        open_file(page)
        shot(page, tag, 'file')
        controls = page.evaluate(INFO, '#rf-install, #rf-desktop-download')
        check(f'{tag}: File shows Install Rikuy app and the download link',
              len(controls) == 2 and all(c['visible'] and c['hit'] for c in controls), controls)
        if touch:
            check(f'{tag}: File install controls are at least 44 px',
                  len(controls) == 2 and all(c['visible'] and c['width'] >= 43.5 and c['height'] >= 43.5 for c in controls), controls)
        if ios:
            hints = page.evaluate(INFO, '#rf-ios-hint')
            check(f'{tag}: File shows the iPhone Add to Home Screen instructions',
                  len(hints) == 1 and hints[0]['visible'] and hints[0]['hit'] and 'Add to Home Screen' in hints[0]['text'], hints)

        horizontal = page.evaluate("""() => { const r = document.getElementById('ribbon'); r.scrollTop = r.scrollHeight;
          const a = document.getElementById('rf-desktop-download'), s = document.getElementById('status');
          return { over: r.scrollWidth - r.clientWidth, end: a && a.checkVisibility() ? a.getBoundingClientRect().bottom : null, status: s.getBoundingClientRect().top }; }""")
        check(f'{tag}: File has no sideways overflow and its end is above the status bar',
              horizontal['over'] <= 1 and horizontal['end'] is not None and horizontal['end'] <= horizontal['status'] + 1, horizontal)

        if w == 844:
            cols = page.evaluate("""() => {
              document.getElementById('ribbon').scrollTop = 0;
              const g = [...document.querySelectorAll('#rp-file > .rb-tb > .rb-grp')].filter(e => e.checkVisibility()).map(e => {
                const r = e.getBoundingClientRect(); return { name: e.dataset.group, left: r.left, right: r.right, top: r.top, bottom: r.bottom }; });
              const cut = [...document.querySelectorAll('#rp-file > .rb-tb .rb-grp button')].filter(e => e.checkVisibility()).filter(e => {
                const r = e.getBoundingClientRect(), q = e.closest('.rb-grp').getBoundingClientRect(); return r.left < q.left - 1 || r.right > q.right + 1; }).map(e => e.id);
              return { g, cut };
            }""")
            g = cols['g']
            check(f'{tag}: File puts its groups in two columns without cutting a button',
                  len(g) >= 2 and abs(g[0]['top'] - g[1]['top']) <= 1 and g[1]['left'] >= g[0]['right'] and not cols['cut'], cols)

        if w >= 1000:
            gap = page.evaluate("""() => {
              const a = document.getElementById('rf-apps'), hs = [...document.querySelectorAll('#rf-home > .rf-h')];
              const recent = hs.find(e => e.textContent.trim() === 'Recent');
              const last = a && [...a.children].pop();
              return last && recent ? recent.getBoundingClientRect().top - last.getBoundingClientRect().bottom : null;
            }""")
            check(f'{tag}: Recent stands apart from the install section', gap is not None and gap >= 16, gap)
            page.focus('#rf-back')
            seen = [focused(page)]
            for _ in range(6):
                page.keyboard.press('Tab')
                seen.append(focused(page))
            check(f'{tag}: Tab reaches the install controls and the empty list Open a file',
                  'rf-install' in seen and 'rf-none-open' in seen, seen)
            page.focus('#rf-none-open')
            page.keyboard.press('Shift+Tab')
            back = focused(page)
            check(f'{tag}: Shift+Tab goes back from the empty list to the install controls', back in ('rf-install', 'rf-desktop-download'), back)

        page.evaluate("""docs => { const a = window.rikuy; a.allSnaps = async () => docs; a.recentDocs = all => all; }""", DOCS)
        close_file(page)
        open_file(page)
        page.wait_for_function("() => document.querySelectorAll('#rf-home .rf-doc').length === 3")
        if w >= 1000:
            rows = page.evaluate(INFO, '#rf-home .rf-doc-n')
            check(f'{tag}: File Recent list shows long file names whole', len(rows) == 3 and all(r['visible'] and r['whole'] for r in rows), rows)
            times = page.evaluate("""() => [...document.querySelectorAll('#rf-home .rf-doc')].every(b => {
              const n = b.querySelector('.rf-doc-n').getBoundingClientRect(), t = b.querySelector('.rf-doc-t').getBoundingClientRect(), r = b.getBoundingClientRect();
              return n.right <= t.left + 1 && t.right <= r.right + 1; })""")
            check(f'{tag}: recent file names do not overlap their dates', times)
            shot(page, tag, 'recent')

        page.locator('#rf-recent').evaluate('(e) => e.click()')
        settle(page, 200)
        menu = page.evaluate(INFO, 'body > .pop[role=menu] [role=menuitem] .mi-n')
        check(f'{tag}: the Recent menu shows long file names whole',
              len(menu) >= 3 and all(m['visible'] and m['whole'] and m['left'] >= 0 and m['right'] <= w + 1 for m in menu[:3]), menu)
        shot(page, tag, 'recent-menu')
        remove = page.locator('body > .pop[role=menu] [role=menuitem]', has_text='Remove a document')
        if remove.count():
            remove.first.evaluate('(e) => e.click()')
            settle(page, 200)
            sub = page.evaluate(INFO, 'body > .pop[role=menu] [role=menuitem] .mi-n')
            check(f'{tag}: Remove a document shows long file names whole',
                  len(sub) == 3 and all(m['visible'] and m['whole'] and m['left'] >= 0 and m['right'] <= w + 1 for m in sub), sub)
        else:
            check(f'{tag}: Remove a document shows long file names whole', False, 'no Remove menu')
        page.evaluate("() => window.rikuy.closePop()")

        page.evaluate("""text => { const a = window.rikuy; a.prefs.acList = [['first', text], ['second', 'two']]; a.runCommand('autocorrect-options'); }""", LONG_REPLACEMENT)
        settle(page, 200)
        opts = page.evaluate("""() => {
          const p = document.querySelector('.pop-acopt'); if (!p) return null;
          const l = p.querySelector('.ac-list'); l.scrollTop = 0; l.scrollIntoView({ block: 'nearest' });
          const lr = l.getBoundingClientRect();
          const rows = [...l.querySelectorAll('.ac-row')].slice(0, 3).map(e => {
            const r = e.getBoundingClientRect(), d = e.querySelector('button'), q = d && d.getBoundingClientRect();
            return { top: r.top, bottom: r.bottom,
              codes: [...e.querySelectorAll('code')].every(c => { const k = c.getBoundingClientRect();
                return c.scrollWidth <= c.clientWidth + 1 && k.left >= r.left - 1 && k.right <= r.right + 1 && k.top >= r.top - 1 && k.bottom <= r.bottom + 1; }),
              del: q ? { left: q.left, right: q.right, top: q.top, bottom: q.bottom, width: q.width, height: q.height } : null };
          });
          const field = p.querySelector('input[aria-label="With"]').getBoundingClientRect();
          const add = [...p.querySelectorAll('button')].find(e => e.textContent.trim() === 'Add').getBoundingClientRect();
          return { list: [lr.left, lr.right, l.scrollWidth, l.clientWidth], rows, add: [add.top, add.bottom], field: [field.top, field.bottom] };
        }""")
        ok = False
        if opts:
            rows = opts['rows']
            ok = opts['list'][2] <= opts['list'][3] + 1 and all(r['codes'] for r in rows)
            ok = ok and all(r['del']['right'] <= opts['list'][1] + 1 and r['del']['left'] >= opts['list'][0] - 1 for r in rows[:2])
            ok = ok and all(rows[i]['bottom'] <= rows[i + 1]['top'] + 1 for i in range(len(rows) - 1))
            ok = ok and all(rows[i]['del']['top'] >= rows[i]['top'] - 1 and rows[i]['del']['bottom'] <= rows[i]['bottom'] + 1 for i in range(2))
        check(f'{tag}: long AutoCorrect replacements wrap and keep Delete inside its row', ok, opts)
        if touch:
            check(f'{tag}: AutoCorrect Delete buttons are at least 44 px',
                  opts and all(r['del']['width'] >= 43.5 and r['del']['height'] >= 43.5 for r in opts['rows'][:2]), opts)
        if w != 390:
            check(f'{tag}: AutoCorrect Add lines up with its fields',
                  opts and abs(opts['add'][1] - opts['field'][1]) <= 1, opts and [opts['add'], opts['field']])
        keylines = page.evaluate('''() => { const c = document.querySelector('.pop-acopt .ac-row code'); if (!c) return 0; const r = document.createRange(); r.selectNodeContents(c); return new Set([...r.getClientRects()].map(q => Math.round(q.top))).size; }''')
        check(f'{tag}: a short AutoCorrect word stays on one line beside a long replacement', keylines == 1, keylines)
        contrast = page.evaluate(CONTRAST, '.pop-acopt input[placeholder]')
        check(f'{tag}: AutoCorrect placeholders have contrast of at least 4.5:1',
              len(contrast) == 2 and min(contrast) >= 4.5, contrast)
        shot(page, tag, 'options')
        if opts:
            page.locator('.pop-acopt').get_by_role('button', name='Delete first', exact=True).evaluate('(e) => e.click()')
            left = page.evaluate("() => (window.rikuy.prefs.acList || []).map(x => x[0])")
            check(f'{tag}: Delete removes the chosen replacement', left == ['second'], left)

        close_file(page)
        page.context.set_offline(True)
        page.evaluate("""() => { const u = document.getElementById('st-update'); u.textContent = 'Updated in another window: reload'; u.hidden = false; }""")
        settle(page, 250)
        notices = notice_state(page)
        check(f'{tag}: Offline and the update are in view without scrolling the status bar', notices['ok'], notices)
        if w == 390:
            up = notices['items'][1]
            check(f'{tag}: the update is a touch target of at least 44 px', up and up['width'] >= 43.5 and up['height'] >= 43.5, notices)
            shot(page, tag, 'notices')
            open_file(page)
            inert = page.evaluate("() => !!document.getElementById('st-update').closest('[inert]')")
            close_file(page)
            active = page.evaluate("() => !document.getElementById('st-update').closest('[inert]')")
            check(f'{tag}: the update is inert only while File covers the document', inert and active, [inert, active])
            page.set_viewport_size({'width': 1024, 'height': 768})
            settle(page, 300)
            wide = page.evaluate("() => ['st-net','st-update','b-offline','b-install'].map(id => document.getElementById(id).parentElement.id)")
            order = page.evaluate("() => [...document.getElementById('status').children].map(e => e.id).filter(id => ['st-net','st-update','b-offline','b-install'].includes(id))")
            check(f'{tag}: widening the window puts the notices back in the status bar',
                  wide == ['status'] * 4 and order == ['st-net', 'st-update', 'b-offline', 'b-install'], [wide, order])
            page.set_viewport_size({'width': 390, 'height': 844})
            settle(page, 300)
            back = notice_state(page)
            check(f'{tag}: narrowing the window shows the notices above it again', back['ok'], back)

        if w == 390:
            open_file(page)
            page.set_viewport_size({'width': 1024, 'height': 768})
            settle(page, 250)
            placement = page.evaluate("() => [...document.querySelectorAll('#rf-apps')].map(e => [e.parentElement.id || e.parentElement.className, e.checkVisibility()])")
            page.set_viewport_size({'width': 390, 'height': 844})
            settle(page, 250)
            placement += page.evaluate("() => [...document.querySelectorAll('#rf-apps')].map(e => [e.parentElement.id || e.parentElement.className, e.checkVisibility()])")
            check(f'{tag}: resizing File keeps one visible install section',
                  len(placement) == 2 and placement[0] == ['rf-home', True] and placement[1][0] == 'rb-tb' and placement[1][1], placement)
            shot(page, tag, 'file-end')
            close_file(page)

        page.context.set_offline(False)
        page.evaluate("() => { document.getElementById('st-update').hidden = true; }")
        settle(page, 200)
        gone = page.evaluate("""() => ['st-net','st-update'].every(id => !document.getElementById(id).checkVisibility()) &&
          (!document.getElementById('app-notices') || !document.getElementById('app-notices').checkVisibility())""")
        check(f'{tag}: the notices go when the app is online and no update waits', gone, gone)
        check(f'{tag}: no page errors', not errs, errs[:3])
    finally:
        b.close()


def main():
    with sync_playwright() as p:
        for v in VIEWS:
            run(p, *v)
    print('\nSummary: %d/%d passed' % (sum(results), len(results)))
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()

