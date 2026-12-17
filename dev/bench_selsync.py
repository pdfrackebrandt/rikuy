"""A key typed in a long document (PLAN: the long-document keystroke lag), this build against
another (--against DIR, e.g. main's: git worktree, then RIKUY_OUT=/tmp/dist-main node build.mjs), on
documents of N paragraphs of dev/bench/long's prose (a section every 20), the caret in the middle,
in rounds that take turns between the builds. Per key: the script of its beforeinput, the first
selection change in it (restoreCaret's collapse, where Chromium's Editor::SyncSelection reads the
whole editable page's text again: CachedTextInputInfo), from the key to the next frame, and from a
Chromium trace the main thread's Editor::SyncSelection, IntersectionObserver work and Commit.
--caret: where the caret is put, the middle of the drawn texts (as before: at 3,000 paragraphs that
is the heading "Part 76", at 1,500 a paragraph), the middle paragraph's (para) or heading's (heading).
Usage: python3 dev/bench_selsync.py [--paras 1500,3000] [--caret middle|para|heading] [--against DIR] [--rounds 3] [--keys 12] [--json out.json]"""
import json, os, statistics, sys
from collections import Counter, defaultdict
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'test'))
from browser import open_page, load_doc  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
PARAS = [int(x) for x in arg('--paras', '1500,3000').split(',')]
AGAINST, ROUNDS, KEYS, OUT = arg('--against', None), int(arg('--rounds', 3)), int(arg('--keys', 12)), arg('--json', None)
WHERE = {'middle': '#pages span.t', 'para': '#pages .it.p span.t', 'heading': '#pages .it.h span.t'}[arg('--caret', 'middle')]
HERE = os.environ.get('RIKUY_DIST') or os.path.join(ROOT, 'dist')
LONG = open(os.path.join(ROOT, 'dev', 'bench', 'long', 'main.tex'), encoding='utf8').read()
PLAIN = [x.strip() for x in LONG.split('\\begin{document}')[1].split('\n\n') if x.strip() and not x.strip().startswith('\\')]


def doc(n):
    ps = []
    for i in range(n):
        if i % 20 == 0: ps.append('\\section{Part %d}' % (i // 20 + 1))
        ps.append(PLAIN[i % len(PLAIN)])
    return '\\documentclass[11pt]{article}\n\\usepackage{amsmath,amssymb}\n\\begin{document}\n' + '\n\n'.join(ps) + '\n\\end{document}\n'


PROBE = '''() => { const S = Selection.prototype, st = window.__st = { sel: [], bi: [] };
  for (const k of ['collapse', 'setBaseAndExtent']) { const f = S[k]; S[k] = function (...a) { const t = performance.now(); const r = f.apply(this, a); const d = performance.now() - t; if (st.in && st.first == null) st.first = d; return r; }; }
  addEventListener('beforeinput', () => { st.in = true; st.first = null; st.t0 = performance.now(); }, true);
  document.addEventListener('beforeinput', () => { st.in = false; st.bi.push(performance.now() - st.t0); st.sel.push(st.first || 0); });
  window.__lat = []; addEventListener('keydown', (e) => { const t0 = e.timeStamp; requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => window.__lat.push(performance.now() - t0); c.port2.postMessage(0); }); }, true); }'''
CARET = '''(sel) => { const sp = [...document.querySelectorAll(sel)]; const s = sp[Math.floor(sp.length / 2)]; const r = document.createRange(); r.setStart(s.firstChild, Math.min(3, s.firstChild.length)); r.collapse(true);
  document.getElementById('pages').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); s.scrollIntoView({ block: 'center' }); }'''
TRACED = {'Editor::SyncSelection': 'SyncSelection', 'IntersectionObserverController::computeIntersections': 'IntersectionObserver', 'Commit': 'Commit'}


def traced(page, cdp, keys):
    cdp.send('Tracing.start', {'categories': 'blink,devtools.timeline,disabled-by-default-devtools.timeline', 'transferMode': 'ReturnAsStream'})
    page.keyboard.type(keys, delay=150); page.wait_for_timeout(400)
    done = {}
    cdp.on('Tracing.tracingComplete', lambda e: done.update(e))
    cdp.send('Tracing.end')
    while not done: page.wait_for_timeout(50)
    data = ''
    while True:
        r = cdp.send('IO.read', {'handle': done['stream']}); data += r['data']
        if r.get('eof'): break
    cdp.send('IO.close', {'handle': done['stream']})
    ev = json.loads(data); ev = ev['traceEvents'] if isinstance(ev, dict) else ev
    tids = set((e['pid'], e['tid']) for e in ev if e.get('name') == 'thread_name' and e.get('args', {}).get('name') == 'CrRendererMain')
    c = Counter()
    for e in ev:
        if e.get('ph') == 'X' and (e['pid'], e['tid']) in tids and e['name'] in TRACED: c[TRACED[e['name']]] += e['dur'] / 1000 / len(keys)
    return c


med = lambda xs: round(statistics.median(xs), 2) if xs else None
builds = {'this': HERE, **({'against': AGAINST} if AGAINST else {})}
out = {}
with sync_playwright() as p:
    for n in PARAS:
        pages = {}
        for k, d in builds.items():
            os.environ['RIKUY_DIST'] = d
            b, page, errors = open_page(p, 1400, 1000, motion=False)
            load_doc(page, doc(n)); page.wait_for_timeout(2500)
            page.evaluate(PROBE)
            pages[k] = (b, page, page.context.new_cdp_session(page))
        got = {k: defaultdict(list) for k in builds}
        for _ in range(ROUNDS):
            for k, (b, page, cdp) in pages.items():
                page.evaluate(CARET, WHERE); page.wait_for_timeout(300)
                page.evaluate('() => { const s = window.__st; s.sel.length = 0; s.bi.length = 0; window.__lat.length = 0; }')
                page.keyboard.type('abcdefghijklmnopqrstuvwxyz'[:KEYS], delay=120); page.wait_for_timeout(300)
                st = page.evaluate('window.__st'); lat = page.evaluate('window.__lat')
                got[k]['beforeinput ms'] += st['bi'][2:]; got[k]['first selection change ms'] += st['sel'][2:]; got[k]['key to next frame ms'] += lat[2:]
                for m, v in traced(page, cdp, 'xyzw').items(): got[k][m + ' ms a key (trace)'].append(v)
                for _ in range(KEYS + 4): page.keyboard.press('Backspace', delay=20)
                page.wait_for_timeout(300)
        for k, (b, page, cdp) in pages.items():
            size = page.evaluate("[document.querySelectorAll('#pages .page').length, document.querySelectorAll('#pages .it, #pages .fn').length, document.getElementById('pages').textContent.length]")
            page.evaluate(CARET, WHERE)
            caret = page.evaluate("() => { const it = getSelection().anchorNode.parentElement.closest('.it'); return it ? it.className.split(' ').slice(0, 2).join(' ') : null; }")
            out['%d %s' % (n, k)] = {'pages, items, characters': size, 'caret in': caret, **{m: med(v) for m, v in got[k].items()}}
            print(n, k, json.dumps(out['%d %s' % (n, k)]), flush=True)
            b.close()
out['_'] = {'rounds': ROUNDS, 'keys a round': KEYS, 'against': AGAINST, 'caret': arg('--caret', 'middle')}
if OUT: open(OUT, 'w').write(json.dumps(out, indent=1) + '\n')
