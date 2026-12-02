"""The installed app offline (src/sw.js, src/pwa.js, build/app.mjs), served as Cloudflare Pages
serves it (pages.py): the first visit installs the service worker, which keeps the page and the
scripts of the page and of the TeX worker; with the network gone (the browser offline and the
server stopped) the page reloads, renders, takes typing and keeps the project, and a live figure
runs (its own document, widget-<hash>.html, from the HTTP cache); the TeX worker's
scripts and a kept TeX pack reach a worker started as the PDF pane starts it. A new build on the
server is taken only after "Update ready" or at the next open, and the page and its worker's
scripts are always of one version, in a second tab left on the old one too. The copy built for
claude.ai (RIKUY_SHARE set) registers no service worker, and runs live figures in srcdoc frames. Where dist/tex holds a TeX tree (CI's
TeX job), "Make available offline" keeps a typical paper's packs and a PDF compiles offline;
elsewhere that part says why it is skipped.

Needs a page built without RIKUY_SHARE (npm run build); RIKUY_DIST names another dist/."""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import ROOT, check, results, click_text, SHOTS, latin_ext_fonts
import pages
from playwright.sync_api import sync_playwright

DIST = os.path.abspath(os.environ.get('RIKUY_DIST') or os.path.join(ROOT, 'dist'))
PORT = int(os.environ.get('OFFLINE_PORT', '8796'))
URL = f'http://127.0.0.1:{PORT}/'
PACK = re.compile(r'^[pbtwm]-[0-9a-f]{16}\.wasm$')
work = tempfile.mkdtemp(prefix='rikuy-offline-')


def sw_info(d):
    t = open(os.path.join(d, 'sw.js'), encoding='utf8').read()
    return json.loads(re.search(r'^const RIKUY = (.*);$', t, re.M).group(1))


def variant(name, mark):
    """dist/ as a later deployment would ship it: git.js, the TeX worker's engine.js and the app's
    own script changed (that one renamed by its new hash and named so in index.html, as build.mjs
    names it, with window.__rkBundle set to mark), the version stamped again (build/app.mjs). TeX
    packs are linked, not copied."""
    d = os.path.join(work, name)
    for dp, dns, fns in os.walk(DIST):
        rel = os.path.relpath(dp, DIST)
        os.makedirs(os.path.join(d, rel), exist_ok=True)
        for f in fns:
            src, dst = os.path.join(dp, f), os.path.join(d, rel, f)
            if PACK.match(f): os.symlink(src, dst)
            else: shutil.copyfile(src, dst)
    for f in ('git.js', 'tex/engine.js'):
        with open(os.path.join(d, f), 'a', encoding='utf8') as fh: fh.write('\n// ' + mark + '\n')
    old = [f for f in os.listdir(d) if re.match(r'^app-[0-9a-f]{16}\.js$', f)][0]
    body = open(os.path.join(d, old), 'rb').read() + ('\n;window.__rkBundle = %s;\n' % json.dumps(mark)).encode()
    new = 'app-' + hashlib.sha256(body).hexdigest()[:16] + '.js'
    os.remove(os.path.join(d, old))
    open(os.path.join(d, new), 'wb').write(body)
    ix = os.path.join(d, 'index.html')
    page = open(ix, encoding='utf8').read()
    assert page.count(old) == 2, 'index.html names its script once in a preload and once in its tag'
    open(ix, 'w', encoding='utf8').write(page.replace(old, new))
    subprocess.run(['node', os.path.join(ROOT, 'build', 'app.mjs'), d], check=True, stdout=subprocess.DEVNULL)
    return d


def tree_version(d):
    """The v of the TeX tree's index (tex/tree.wasm: a WebAssembly wrapper around gzipped JSON), '' without a tree."""
    import gzip
    try: b = open(os.path.join(d, 'tex', 'tree.wasm'), 'rb').read()
    except OSError: return ''
    i = 9
    def leb():
        nonlocal i
        n = s = 0
        while True:
            x = b[i]; i += 1; n += (x & 0x7f) << s; s += 7
            if not x & 0x80: return n
    leb()
    name = leb()
    i += name
    return json.loads(gzip.decompress(b[i:])).get('v') or ''


# The app's own script (build.mjs APP_JS) as the page names it: whether the service worker kept it
# (rikuy-immutable) and whether the page's copy came through the worker (resource timing's
# workerStart). An offline start the HTTP cache alone could make proves nothing of the worker: the
# offline steps clear that cache first (CLEAR).
APP_KEPT = """async () => { const s = document.querySelector('script[src^="app-"]'), name = s && s.getAttribute('src');
  const url = name && new URL(name, location.href).href, e = url && performance.getEntriesByName(url)[0];
  const kept = url ? !!(await (await caches.open('rikuy-immutable')).match(url)) : false;
  return { name, kept, viaWorker: !!(e && e.workerStart > 0) }; }"""


def clear_http_cache(ctx, page):
    s = ctx.new_cdp_session(page)
    s.send('Network.clearBrowserCache')
    s.detach()


def ready(page, timeout=30000):
    page.wait_for_function('window.rikuy && document.querySelector(".page .it") && document.getElementById("boot").hidden', timeout=timeout)


def version(page):
    return page.evaluate('document.querySelector(\'meta[name="rikuy-app"]\').content')


# what the page and a TeX worker started the way src/tex.js starts it get for engine.js
ENGINE_BOTH = '''async () => {
  const base = window.rikuy.texEngine().scripts;
  const page = await (await fetch(base + 'engine.js')).text();
  const src = 'fetch(self.B + "engine.js").then(r => r.text()).then(t => postMessage(t), e => postMessage("ERR " + e))';
  const w = new Worker(URL.createObjectURL(new Blob(['self.B=' + JSON.stringify(base) + ';' + src], { type: 'text/javascript' })));
  const worker = await new Promise((res) => { w.onmessage = (e) => res(e.data); w.onerror = (e) => res('ERR ' + e.message); });
  w.terminate();
  return { base, page: page.slice(-40), worker: worker.slice(-40) };
}'''


def wait_sw(page):
    page.wait_for_function('navigator.serviceWorker.controller !== null', timeout=30000)


def main():
    info_a = sw_info(DIST)
    va = info_a['v']
    pre = [k for k, f in info_a['files'].items() if f[2] == 'p']
    srv = pages.start(PORT, DIST)
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 1300, 'height': 900})
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        # (what the page's policy refused, which the console says)
        refused = []
        page.on('console', lambda m: refused.append(m.text) if 'Content Security Policy' in m.text else None)
        # (and a file the head asked for ahead that the page then did not use)
        unused = []
        page.on('console', lambda m: unused.append(m.text) if 'preloaded using link preload but not used' in m.text else None)
        page.goto(URL)
        ready(page)
        page.wait_for_timeout(500)
        nmath = page.evaluate("document.querySelectorAll('#pages .katex').length")
        check('the hosted page names its version and its manifest', version(page) == va and page.evaluate("!!document.querySelector('link[rel=manifest]')"), version(page))
        named = page.evaluate("document.querySelector('meta[name=\"rikuy-app\"]').dataset.tree || ''")
        check('and the version of the TeX tree beside it, as the tree\'s index has it (none where there is no tree)', named == tree_version(DIST), (named, tree_version(DIST)))
        wait_sw(page)
        check('the service worker controls the page on the first visit (claimed)', page.evaluate('navigator.serviceWorker.controller.scriptURL').endswith('/sw.js'))
        page.wait_for_timeout(300)
        check('and that first claim is not announced as an update', not page.is_visible('#st-update'), page.inner_text('#st-update') if page.query_selector('#st-update') else None)
        kept = page.evaluate('async (v) => (await (await caches.open("rikuy-v-" + v)).keys()).map(r => r.url)', va)
        check('install kept the page and every script of the version (%d files)' % len(pre), len(kept) == len(pre) and any(u.endswith('/tex/engine.js') for u in kept) and URL in kept, (len(kept), len(pre)))
        both = page.evaluate(ENGINE_BOTH)
        check('the TeX worker\'s scripts are asked for under the page\'s version', ('/_v/' + va + '/tex/') in both['base'], both['base'])
        imm = page.evaluate('caches.open("rikuy-immutable").then(c => c.keys()).then(k => k.map(r => r.url))')
        nfonts = len(os.listdir(os.path.join(DIST, 'fonts')))
        ak = page.evaluate(APP_KEPT)
        APP_A = ak['name']
        check('install kept the app\'s own script (%s), named by its hash, apart from the version' % ak['name'], ak['kept'] and re.match(r'^app-[0-9a-f]{16}\.js$', ak['name'] or ''), ak)
        check('install kept the fonts (%d, 5 of them the Latin Extended cut), named by their hash, apart from the version' % nfonts,
              nfonts > 30 and sum('/fonts/' in u for u in imm) == nfonts and sum('/fonts/ibm-plex-' in u and '-latin-ext-' in u for u in imm) == 5, imm)
        tnames = [f for f in os.listdir(DIST) if re.match(r'^texnames-[0-9a-f]{16}\.txt$', f)]
        check('install kept the names Create a Style checks against (%s), named by their hash, apart from the version, and the page has not fetched them' % tnames,
              len(tnames) == 1 and sum(u.endswith('/' + tnames[0]) for u in imm) == 1 and page.evaluate('window.rikuy.texNamesState()') == 'none', (tnames, [u for u in imm if 'texnames' in u]))
        # the hosted page's fonts are files: none inside the page, the faces the first layout waits
        # for asked for from the head (with KaTeX's script), each of them then used, and no face
        # beyond the ones the document and the interface drew with fetched by the page
        # (the service worker fetches all of them to keep, once it is registered: after that layout)
        head = page.evaluate('''() => ({ data: /url\\(data:font/.test(document.documentElement.innerHTML),
          pre: [...document.querySelectorAll('link[rel=preload]')].map((l) => [l.as, new URL(l.href).pathname]),
          got: performance.getEntriesByType('resource').filter((e) => /\\/fonts\\//.test(e.name) && e.initiatorType !== 'fetch').map((e) => new URL(e.name).pathname),
          ready: performance.getEntriesByType('resource').filter((e) => /\\/sw\\.js$/.test(e.name)).length })''')
        fpre = [u for a, u in head['pre'] if a == 'font']
        page.wait_for_timeout(3500)
        check('the hosted page carries no font as data:; its head asks for the app\'s script (app-<hash>.js), KaTeX and the 15 faces the first layout waits for, and each is used',
              not head['data'] and len(fpre) == 15 and ['script', '/lib/katex.min.js'] in head['pre'] and any(a == 'script' and re.match(r'^/app-[0-9a-f]{16}\.js$', u) for a, u in head['pre'])
              and len(head['pre']) == 17 and not unused, (head['pre'], unused))
        check('the page fetches the faces it draws with and no others (Paper Modern Sans, most of KaTeX\'s)', set(fpre) <= set(head['got']) and len(set(head['got'])) < nfonts - 10
              and not any('sans-serif' in u for u in head['got']), sorted(set(head['got']) - set(fpre)))

        # what crawlers and AI agents read (build/app.mjs): served, named in the page's head, and
        # not kept by the service worker, which has no use for them
        agent = page.evaluate('''async () => { const out = {};
          for (const f of ['llms.txt', 'llms-full.txt', 'robots.txt', 'sitemap.xml', 'og.png']) { const r = await fetch(f, { cache: 'no-store' }); const t = await r.text(); out[f] = [r.status, t.slice(0, 200), t.slice(-200), r.headers.get('content-type'), r.headers.get('access-control-allow-origin')]; }
          const r = await fetch('git.js', { cache: 'no-store' }); out.other = [r.headers.get('access-control-allow-origin'), (await fetch('./', { cache: 'no-store' })).headers.get('access-control-allow-origin')];
          out.head = ['link[rel=canonical]', 'link[rel=alternate][href="llms.txt"]', 'link[rel=alternate][href="llms-full.txt"]', 'meta[property="og:image"]', 'meta[property="og:title"]', 'title', 'meta[name=description]'].map((q) => !!document.head.querySelector(q));
          out.kept = [];
          for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (/(llms(-full)?\\.txt|robots\\.txt|sitemap\\.xml|og\\.png)$/.test(r.url)) out.kept.push(r.url);
          return out; }''')
        check('llms.txt, llms-full.txt, robots.txt, sitemap.xml and the link picture are served and named in the head, and the service worker keeps none',
              all(agent[f][0] == 200 for f in ('llms.txt', 'llms-full.txt', 'robots.txt', 'sitemap.xml', 'og.png')) and agent['llms.txt'][1].startswith('# Rikuy') and agent['llms-full.txt'][1].startswith('# Rikuy')
              and '\\end{document}' in agent['llms-full.txt'][2] and 'User-agent: ClaudeBot' in agent['robots.txt'][2] + agent['robots.txt'][1] and 'Sitemap: http' in agent['robots.txt'][2]
              and 'llms-full.txt</loc>' in agent['sitemap.xml'][2] and all(agent['head']) and agent['kept'] == [], {k: (v[0] if isinstance(v, list) and k.endswith(('txt', 'xml', 'png')) else v) for k, v in agent.items()})
        check('the three texts are UTF-8 plain text and the sitemap XML, readable from a script on any site; no other file is',
              all(agent[f][3] == 'text/plain; charset=utf-8' and agent[f][4] == '*' for f in ('llms.txt', 'llms-full.txt', 'robots.txt'))
              and agent['sitemap.xml'][3] == 'application/xml; charset=utf-8' and agent['sitemap.xml'][4] == '*' and agent['og.png'][4] is None and agent['other'] == [None, None],
              {k: v[3:] if k != 'other' and isinstance(v, list) and len(v) == 5 else v for k, v in agent.items() if k not in ('head', 'kept')})
        # what a program that fetches the page reads before any script runs: the language, the
        # title, what the app is as data (which the policy lets be: it is no script to run), and
        # a few plain lines at the top of the body that a screen shows nobody
        first = page.evaluate('''() => { const j = document.head.querySelector('script[type="application/ld+json"]'), i = document.querySelector('.rk-intro'), r = i.getBoundingClientRect();
          return { lang: document.documentElement.lang, title: document.title, titles: document.querySelectorAll('head > title').length, stray: document.querySelectorAll('body title').length,
            data: JSON.parse(j.textContent), top: document.body.firstElementChild === i, h1: [...document.querySelectorAll('h1')].map((h) => h.textContent), text: i.textContent,
            links: [...i.querySelectorAll('a')].map((a) => [a.getAttribute('href'), a.tabIndex]), box: [Math.round(r.width), Math.round(r.height)], next: i.nextElementSibling.tagName,
            overflow: document.documentElement.scrollWidth <= innerWidth }; }''')
        raw = open(os.path.join(DIST, 'index.html'), 'rb').read()
        check('the page says its language, has its one title in the head and opens its body with what Rikuy is',
              first['lang'] == 'en' and first['title'].startswith('Rikuy: a LaTeX editor') and first['titles'] == 1 and first['stray'] == 0 and first['top'] and first['h1'] == ['Rikuy']
              and 'type on the typeset page' in first['text'] and [l[0] for l in first['links']][:2] == ['llms.txt', 'llms-full.txt'] and first['links'][2][0].startswith('https://github.com/')
              and raw.index(b'<title>') < raw.index(b'</head>') < raw.index(b'<h1>Rikuy</h1>') < 4096 and raw.index(b'<noscript>') < 6000, first)
        check('those lines take no room on the screen and no stop of the Tab key', first['box'] == [1, 1] and all(l[1] == -1 for l in first['links']) and first['next'] == 'NOSCRIPT' and first['overflow'], first)
        d = first['data']
        check('schema.org data names the app, its price and its source, and the policy raised nothing over it',
              d.get('@type') == 'SoftwareApplication' and d.get('name') == 'Rikuy' and d.get('operatingSystem') == 'Any (web browser)' and d.get('offers', {}).get('price') == '0'
              and d.get('url', '').startswith('http') and re.match(r'^\d+\.\d+\.\d+$', d.get('softwareVersion', '')) and d.get('sameAs', '').startswith('https://github.com/')
              and not refused, (d, refused))
        check('rikuy.api names the build: the package version and the installed app\'s', page.evaluate('rikuy.api.version') == d['softwareVersion'] + '+' + va, page.evaluate('rikuy.api.version'))

        click_text(page, 'Click anywhere in this paragraph')
        page.keyboard.type('Offline proof. ')
        page.wait_for_function('window.rikuy.files.get("main.tex").includes("Offline proof. Click anywhere")', timeout=5000)
        page.wait_for_function('document.getElementById("st-save").textContent === "Saved in this browser"', timeout=5000)

        # a TeX pack the worker kept, named by its hash as build_tree.py names packs, for the
        # synchronous read TeX makes while offline; and bytes kept under a name that is not theirs
        good = hashlib.sha256(b'kept pack bytes').hexdigest()[:16]
        page.evaluate('''([good]) => new Promise((res, rej) => {
          const r = indexedDB.open('galley-tex', 1);
          r.onupgradeneeded = () => r.result.createObjectStore('blobs');
          r.onsuccess = () => { const t = r.result.transaction('blobs', 'readwrite'); const o = t.objectStore('blobs');
            o.put(new TextEncoder().encode('kept pack bytes'), 'p:' + good); o.put(new TextEncoder().encode('planted bytes'), 'p:00112233aabbccdd');
            t.oncomplete = () => res(); t.onerror = rej; };
        })''', [good])

        # TeX reads a pack from inside a run while its worker still has a write to the pack store
        # open (packs fetched ahead, being kept): the read cannot be answered from that store until
        # the worker runs again, which it does only once it has the pack. Here the page holds a
        # write open; the pack asked for is kept nowhere and not on this server, so the answer that
        # ends the wait for the store is the server's 404.
        held = page.evaluate('''([good]) => new Promise((res) => {
          const r = indexedDB.open('galley-tex', 1);
          r.onsuccess = () => {
            const o = r.result.transaction('blobs', 'readwrite').objectStore('blobs');
            window.__hold = true;
            (function spin() { if (window.__hold) o.get('none').onsuccess = spin; })();
            const src = 'const t = Date.now(); let r; try { const x = new XMLHttpRequest(); x.open("GET", self.B + "p-' + good + '.wasm", false); x.send(); r = x.status; } catch (e) { r = "ERR " + e.name; } postMessage([r, Date.now() - t]);';
            const w = new Worker(URL.createObjectURL(new Blob(['self.B=' + JSON.stringify(new URL('tex/', location.href).href) + ';' + src], { type: 'text/javascript' })));
            const end = (v) => { window.__hold = false; w.terminate(); res(v); };
            w.onmessage = (e) => end(e.data); w.onerror = (e) => end(['ERR ' + e.message, 0]);
            setTimeout(() => end(['no answer', 15000]), 15000);
          };
        })''', ['ffeeddccbbaa9988'])
        check('a pack read while the TeX worker holds a write on its store open is answered from the network, not waited for without end', held[0] == 404 and held[1] < 8000, held)

        # Word once while online: its worker fetches pandoc's parts, checks them and keeps pandoc
        word = os.path.isfile(os.path.join(DIST, 'word', 'pandoc.json'))
        if word:
            before = page.inner_text('#st-save')
            page.evaluate('window.rikuy.keepWord()')
            check('keeping Word leaves the status line as it was, not at "Starting pandoc"', page.inner_text('#st-save') == before and 'pandoc' not in before, (before, page.inner_text('#st-save')))
            kept = page.evaluate('''async () => { const out = [];
              for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (/pandoc-[0-9a-f]+-\\d+\\.bin$/.test(r.url)) out.push(r.url);
              return out; }''')
            check('the service worker does not keep pandoc\'s parts a second time (the Word worker keeps pandoc)', kept == [], kept)

        # (review L1) Pages answers widget-<hash>.html with a redirect to widget-<hash>, which the
        # service worker's install would refuse: the page and the worker name the address without
        # .html, which answers 200 (pages.py does as Pages does)
        import urllib.request, urllib.error
        class _NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *a, **k): return None
        op = urllib.request.build_opener(_NoRedirect, urllib.request.ProxyHandler({}))
        shell = [f for f in os.listdir(DIST) if re.match(r'^widget-[0-9a-f]{16}\.html$', f)][0]
        try: op.open(URL + shell, timeout=10); st = 'no redirect'
        except urllib.error.HTTPError as e: st = (e.code, e.headers.get('Location'))
        sw_text = open(os.path.join(DIST, 'sw.js'), encoding='utf8').read()
        # (review H1) a link to the git proxy, clicked in the installed app: the service worker
        # answers it with a refusal and lets nothing of it reach the network as a page
        nav = ctx.new_page()
        r = nav.goto(URL + 'git/github.com/x/info/refs?service=git-upload-pack')
        check('a link to /git in the installed app is refused by the service worker, as inert text', r.status == 403 and 'git client only' in nav.content()
              and r.headers.get('content-security-policy') == "default-src 'none'; sandbox", (r.status, r.headers))
        nav.close()
        check('the widget document is listed and asked for at its address without .html, which Pages redirects to',
              st == (308, '/' + shell[:-5]) and op.open(URL + shell[:-5], timeout=10).status == 200 and '"' + shell[:-5] + '":[' in sw_text and '"' + shell + '"' not in sw_text, st)

        # ---- no network at all --------------------------------------------------------
        ctx.set_offline(True)
        srv.shutdown(); srv.server_close()
        page.reload()
        ready(page)
        page.wait_for_timeout(500)
        if word:
            with page.expect_download(timeout=180000) as d:
                page.evaluate('window.rikuy.saveDocx()')
            docx = d.value.path()
            import zipfile
            names = zipfile.ZipFile(docx).namelist()
            check('offline, Save as Word makes a .docx with pandoc from the kept copy', 'word/document.xml' in names and os.path.getsize(docx) > 5000, names[:5])
        check('offline, the page reloads from the service worker and renders math', nmath > 0 and page.evaluate("document.querySelectorAll('#pages .katex').length") == nmath, nmath)
        check('offline, the project typed before is still there', 'Offline proof. Click anywhere' in page.evaluate('window.rikuy.files.get("main.tex")'))
        # the native core, a content addressed file the service worker kept at install
        check('offline, the native core loads from the kept copy and runs', page.evaluate('() => window.rikuy.core.load()') is True and page.evaluate('window.rikuy.core.ready()'))
        click_text(page, 'Offline proof.')
        page.keyboard.type('Still typing. ')
        page.wait_for_function('window.rikuy.files.get("main.tex").includes("Still typing. Offline proof.")', timeout=5000)
        check('offline, typing patches the source', True)
        page.wait_for_function('document.getElementById("st-save").textContent === "Saved in this browser"', timeout=5000)
        check('offline, the status bar says so', page.is_visible('#st-net') and page.inner_text('#st-net') == 'Offline')
        latin_ext_fonts(page, ', offline, from the hosted page\'s font files')
        page.evaluate('window.rikuy.toggleSource(true)')
        page.wait_for_selector('.CodeMirror', timeout=10000)
        check('offline, the source pane loads CodeMirror from the kept copy', page.evaluate("document.querySelector('.CodeMirror').CodeMirror.getValue().includes('Still typing')"))
        mods = page.evaluate('''async () => { const r = {};
          try { r.git = typeof (await import(new URL('_v/' + document.querySelector('meta[name="rikuy-app"]').content + '/git.js', location.href).href)) === 'object'; } catch (e) { r.git = String(e); }
          try { r.pdfjs = !!(await import(window.rikuy.texEngine().scripts + 'pdf.min.mjs')).getDocument; } catch (e) { r.pdfjs = String(e); }
          return r; }''')
        check('offline, git.js and pdf.js load as modules from the kept copy', mods == {'git': True, 'pdfjs': True}, mods)
        # a live figure: the page's policy runs no widget's script, so it runs in its own document,
        # widget-<hash>.html (src/widget.js), which a sandboxed frame asks the network for, never
        # the service worker; offline it comes from the HTTP cache, where install's fetch put it
        keep = page.evaluate('() => [[...window.rikuy.files], window.rikuy.main]')
        W = os.path.join(ROOT, 'sample', 'widget')
        page.evaluate('''([m, s, c]) => { const g = window.rikuy; g.files = new Map([['main.tex', m], ['rikuy.sty', s], ['widgets/clt.html', c]]); g.main = 'main.tex'; g.rebuild(); }''',
                      [open(os.path.join(W, n), encoding='utf8').read() for n in ('main.tex', 'rikuy.sty', 'widgets/clt.html')])
        try:
            page.wait_for_function('() => window.rikuy.widgets && window.rikuy.widgets.frames.size === 1 && [...window.rikuy.widgets.frames.values()].every((F) => window.rikuy.widgets.heights.has(F.key))', timeout=15000)
            ran = True
        except Exception:
            ran = False
        check('offline, a live figure runs, its document from the HTTP cache', ran and page.evaluate("() => /\\/widget-[0-9a-f]{16}$/.test(document.querySelector('#wlayer iframe').src)"),
              page.evaluate("() => [...document.querySelectorAll('#wlayer iframe')].map((f) => f.src)"))
        page.evaluate('([fs, main]) => { const g = window.rikuy; g.files = new Map(fs); g.main = main; g.rebuild(); }', keep)
        page.wait_for_timeout(300)
        # the same offline start with the browser's HTTP cache emptied (after the live figure, whose
        # document only that cache holds): the page and its script come from the worker alone
        clear_http_cache(ctx, page)
        page.reload()
        ready(page)
        ak = page.evaluate(APP_KEPT)
        check('offline, with the browser\'s HTTP cache emptied, the page starts and its script comes from the service worker\'s copy',
              ak['kept'] and ak['viaWorker'] and page.evaluate("document.querySelectorAll('#pages .katex').length") == nmath, ak)
        page.evaluate('window.rikuy.runCommand("create-style")')
        page.wait_for_function('window.rikuy.texNamesState() !== "loading"', timeout=10000)
        check('offline, Create a Style gets LaTeX\'s names from the kept copy', page.evaluate('window.rikuy.texNamesState()') == 'ready' and page.get_by_role('dialog', name='Create a Style').count() == 1, page.evaluate('window.rikuy.texNamesState()'))
        page.keyboard.press('Escape'); page.wait_for_timeout(100)
        both = page.evaluate(ENGINE_BOTH)
        check('offline, a TeX worker started as the PDF pane starts it gets its scripts', both['worker'] == both['page'] and 'ERR' not in both['worker'], both)
        sync_read = '''(h) => { const src = 'let r; try { const x = new XMLHttpRequest(); x.open("GET", self.B + "p-' + h + '.wasm", false); x.send(); r = x.status + " " + x.responseText; } catch (e) { r = "ERR " + e.name; } postMessage(r);';
          const w = new Worker(URL.createObjectURL(new Blob(['self.B=' + JSON.stringify(new URL('tex/', location.href).href) + ';' + src], { type: 'text/javascript' })));
          return new Promise((res) => { w.onmessage = (e) => res(e.data); w.onerror = (e) => res('ERR ' + e.message); }); }'''
        packed = page.evaluate(sync_read, good)
        check('offline, TeX\'s synchronous read of a pack is answered from the worker\'s IndexedDB', packed == '200 kept pack bytes', packed)
        planted = page.evaluate(sync_read, '00112233aabbccdd')
        check('but not with bytes kept under a pack name that is not their hash', not planted.startswith('200'), planted)
        page.screenshot(path=os.path.join(SHOTS, 'offline.png'))

        # ---- a new deployment ---------------------------------------------------------
        bdir = variant('b', 'version B')
        vb = sw_info(bdir)['v']
        srv = pages.start(PORT, bdir)
        # ---- the app's script does not come (a fresh browser, version B served) ---------
        # (a first visit whose line dropped after the page, or a page of one deployment asking for
        # the script of the one before: build.mjs BOOT_GUARD, the page's one inline script)
        fctx = b.new_context()
        fp = fctx.new_page()
        ferr = []
        fp.on('pageerror', lambda e: ferr.append('PAGEERROR ' + str(e)))
        fp.on('console', lambda m: ferr.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        APPJS = re.compile(r'.*/app-[0-9a-f]{16}\.js$')
        fp.route(APPJS, lambda r: r.abort())
        fp.goto(URL)
        try: fp.wait_for_selector('#boot.failed button', timeout=15000)
        except Exception: pass  # (the check below says what the page showed instead)
        said = fp.evaluate('''() => { const b = document.getElementById('boot'), r = b.getBoundingClientRect(), k = b.querySelector('button');
          return { text: b.innerText, role: b.getAttribute('role'), shown: !b.hidden && r.height > 100, button: !!k && k.getBoundingClientRect().width > 20 && k.getBoundingClientRect().height > 15, app: !!window.rikuy }; }''')
        check('the app\'s script not loading: the page says so in words and offers Reload, with nothing refused by its policy',
              'could not load' in said['text'] and said['role'] == 'alert' and said['shown'] and said['button'] and fp.get_by_role('button', name='Reload').count() == 1 and not said['app'] and not ferr, (said, ferr))
        # on a phone: the line and the button inside the screen, the button a 44 px target
        mctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=1)
        mp = mctx.new_page()
        mp.route(APPJS, lambda r: r.abort())
        mp.goto(URL)
        try: mp.wait_for_selector('#boot.failed button', timeout=15000)
        except Exception: pass
        box = mp.evaluate('''() => { const k = document.querySelector('#boot.failed button'), p = document.querySelector('#boot.failed p'); if (!k || !p) return null;
          const r = k.getBoundingClientRect(), t = p.getBoundingClientRect(); return { w: r.width, h: r.height, inside: r.left >= 0 && r.right <= innerWidth && t.left >= 0 && t.right <= innerWidth && r.bottom <= innerHeight }; }''')
        check('on a phone the line and the Reload button stay inside the screen, the button a 44 px target', box and box['w'] >= 44 and box['h'] >= 44 and box['inside'], box)
        mctx.close()
        fp.unroute(APPJS)
        if said['button']: fp.get_by_role('button', name='Reload').click()
        else: fp.reload()
        ready(fp)
        check('and Reload loads the app once the script comes', fp.evaluate('!!window.rikuy && !document.getElementById("boot").classList.contains("failed")') and not ferr, ferr)
        fctx.close()

        ctx.set_offline(False)
        page.reload()
        ready(page)
        page.wait_for_selector('#st-update', state='visible', timeout=30000)
        check('a new build installs in the background and offers "Update ready"', page.inner_text('#st-update') == 'Update ready' and vb != va)
        both = page.evaluate(ENGINE_BOTH)
        check('until then the page and its worker stay on the old version', version(page) == va and not both['page'].strip().endswith('version B') and both['worker'] == both['page'], both)
        page2 = ctx.new_page()
        page2.goto(URL)
        ready(page2)
        check('a second tab opened meanwhile gets the old version too', version(page2) == va)
        # let the second tab finish loading through the old version first: asked to take over in
        # that second, Chromium can leave the new version waiting for minutes (src/pwa.js)
        page2.wait_for_load_state('networkidle')
        page2.wait_for_timeout(3000)
        page.click('#st-update')
        try:
            page.wait_for_function('document.querySelector(\'meta[name="rikuy-app"]\') && document.querySelector(\'meta[name="rikuy-app"]\').content === "%s"' % vb, timeout=30000)
        except Exception:
            # say what state the update was left in before failing
            print('update did not land:', page.evaluate('''async () => { const r = await navigator.serviceWorker.getRegistration();
              return { meta: (document.querySelector('meta[name="rikuy-app"]') || {}).content, waiting: !!(r && r.waiting), installing: !!(r && r.installing), active: !!(r && r.active),
                       controller: !!navigator.serviceWorker.controller, upd: (document.getElementById('st-update') || {}).textContent, hidden: (document.getElementById('st-update') || {}).hidden,
                       caches: await caches.keys(),
                       workers: await Promise.all(['active', 'waiting'].map((k) => new Promise((res) => { const w = r && r[k]; if (!w) return res([k, null]);
                         const ch = new MessageChannel(); ch.port1.onmessage = (e) => res([k, e.data]); setTimeout(() => res([k, 'no answer']), 3000); w.postMessage({ rikuy: 'version' }, [ch.port2]); }))) }; }'''), 'want', vb, 'had', va, 'errors', errors)
            raise
        ready(page)
        both = page.evaluate(ENGINE_BOTH)
        check('after the click the page reloads as the new version, its worker\'s scripts too', both['page'].strip().endswith('// version B') and both['worker'] == both['page'], both)
        check('and what was typed is still there', 'Still typing. Offline proof.' in page.evaluate('window.rikuy.files.get("main.tex")'))
        check('the new version runs its own script (another app-<hash>.js)', page.evaluate('window.__rkBundle') == 'version B', page.evaluate('window.__rkBundle || null'))
        # the updated app opened again without a network: the page and its new script from what the
        # worker kept (the new script among the content addressed files, rikuy-immutable)
        clear_http_cache(ctx, page)
        ctx.set_offline(True)
        p3 = ctx.new_page()
        p3.goto(URL)
        ready(p3)
        ak = p3.evaluate(APP_KEPT)
        check('offline, the updated app starts again with its new script, from the worker\'s copy (the HTTP cache emptied)',
              version(p3) == vb and p3.evaluate('window.__rkBundle') == 'version B' and p3.evaluate('document.querySelectorAll(".page .it").length') > 3 and ak['kept'] and ak['viaWorker'] and ak['name'] != APP_A,
              (version(p3), p3.evaluate('window.__rkBundle || null'), ak))
        p3.close()
        ctx.set_offline(False)
        page2.wait_for_selector('#st-update', state='visible', timeout=10000)
        both2 = page2.evaluate(ENGINE_BOTH)
        check('the second tab, left on the old version, still gets the old version\'s scripts', version(page2) == va and not both2['page'].strip().endswith('version B') and both2['worker'] == both2['page'] and 'ERR' not in both2['worker'], both2)
        check('and offers to reload', 'reload' in page2.inner_text('#st-update'))

        # ---- the next open --------------------------------------------------------------
        cdir = variant('c', 'version C')
        vc = sw_info(cdir)['v']
        srv.root = cdir
        page2.close()
        page.reload()
        ready(page)
        page.wait_for_selector('#st-update', state='visible', timeout=30000)
        check('with the tab left open the old version stays', version(page) == vb)
        page.close()
        time.sleep(1)
        page = ctx.new_page()
        page.goto(URL)
        ready(page)
        both = page.evaluate(ENGINE_BOTH)
        check('the next open starts the newer version, page and worker scripts alike', version(page) == vc and both['page'].strip().endswith('// version C') and both['worker'] == both['page']
              and page.evaluate('window.__rkBundle') == 'version C', (version(page), both, page.evaluate('window.__rkBundle || null')))
        left = page.evaluate('caches.keys()')
        check('the cache of the version before the last is dropped', ('rikuy-v-' + va) not in left and ('rikuy-v-' + vc) in left, left)
        check('no page errors', not errors, errors[:3])
        ctx.close()
        srv.shutdown(); srv.server_close()

        # ---- the claude.ai artifact's build ---------------------------------------------
        art = os.path.join(work, 'art')
        env = dict(os.environ, RIKUY_SHARE='https://claude.ai/artifact/TEST', RIKUY_OUT=art)
        subprocess.run(['node', os.path.join(ROOT, 'build.mjs')], check=True, env=env, cwd=ROOT, stdout=subprocess.DEVNULL)
        js = open(os.path.join(art, 'rikuy.html'), encoding='utf8').read()
        check('the artifact build has no service worker, manifest or app code', not os.path.exists(os.path.join(art, 'sw.js')) and not os.path.exists(os.path.join(art, 'manifest.webmanifest')) and 'serviceWorker' not in js and 'rikuy-app' not in js)
        srv = pages.start(PORT, art)
        ctx = b.new_context()
        page = ctx.new_page()
        page.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}, body=open(os.path.join(ROOT, 'node_modules', r.request.url.split('/npm/')[1].split('@')[0], r.request.url.split('@')[1].split('/', 1)[1]), 'rb').read()))
        page.goto(URL)
        ready(page)
        page.wait_for_timeout(1500)
        regs = page.evaluate('navigator.serviceWorker.getRegistrations().then(r => r.length)')
        check('the artifact build registers no service worker and shows no app marks', regs == 0 and not page.is_visible('#b-offline') and page.query_selector('#st-update') is None, regs)
        page.evaluate('window.rikuy.runCommand("create-style")')
        page.wait_for_function('window.rikuy.texNamesState() !== "loading"', timeout=10000)
        check('the artifact build ships the names beside the page, one file named by its hash, and Create a Style fetches them from there',
              [f for f in os.listdir(art) if f.startswith('texnames-')] == tnames and page.evaluate('window.rikuy.texNamesState()') == 'ready', ([f for f in os.listdir(art) if f.startswith('texnames-')], page.evaluate('window.rikuy.texNamesState()')))
        # live figures there run in srcdoc frames, which take the host's policy, and it allows
        # inline scripts (here pages.py's stand in for it, serve.ARTIFACT_CSP); no widget document
        page.evaluate('''([m, s, c]) => { const g = window.rikuy; g.files = new Map([['main.tex', m], ['rikuy.sty', s], ['widgets/clt.html', c]]); g.main = 'main.tex'; g.rebuild(); }''',
                      [open(os.path.join(ROOT, 'sample', 'widget', n), encoding='utf8').read() for n in ('main.tex', 'rikuy.sty', 'widgets/clt.html')])
        try:
            page.wait_for_function('() => window.rikuy.widgets && window.rikuy.widgets.frames.size === 1 && [...window.rikuy.widgets.frames.values()].every((F) => window.rikuy.widgets.heights.has(F.key))', timeout=15000)
            ran = True
        except Exception:
            ran = False
        check('the artifact build runs a live figure in a srcdoc frame, its policy first, and ships no widget document',
              ran and page.evaluate("() => { const f = document.querySelector('#wlayer iframe'); return !f.hasAttribute('src') && f.srcdoc.indexOf('Content-Security-Policy') >= 0 && f.srcdoc.indexOf('Content-Security-Policy') < f.srcdoc.indexOf('<canvas'); }")
              and not [f for f in os.listdir(art) if f.startswith('widget-')], [f for f in os.listdir(art) if f.startswith('widget-')])
        ctx.close()
        srv.shutdown(); srv.server_close()

        # ---- compile offline: needs the TeX tree ------------------------------------------
        if not os.path.isfile(os.path.join(DIST, 'tex', 'tree.wasm')):
            print('SKIP compile offline: no TeX tree in %s (tex/tree.wasm); it runs where dist/tex is built (CI\'s TeX job)' % DIST)
        else:
            srv = pages.start(PORT, DIST)
            # TeX fetched and started ahead of the first press of Preview (src/pwa.js, warmTeX): on
            # a device with 8 GB the started TeX stays for the press, with 4 GB it is let go once
            # its files are kept and the press starts it from the kept copy
            for mem in (8, 4):
                ctx = b.new_context(viewport={'width': 1500, 'height': 950})
                page = ctx.new_page()
                page.add_init_script("Object.defineProperty(Navigator.prototype, 'deviceMemory', { get() { return %d; } })" % mem)
                page.goto(URL)
                ready(page)
                wait_sw(page)
                page.wait_for_function('window.rikuy.prefs.texWarm', timeout=300000)
                page.wait_for_timeout(300)
                said = page.evaluate('[document.getElementById("pdf-live").textContent, document.getElementById("pdf-status").textContent, !!(window.rikuy.tex && window.rikuy.tex.info), document.body.classList.contains("pdf-on"), !!window.rikuy.prefs.texUsed]')
                check('%d GB: a first visit fetches TeX ahead of any press of Preview%s, and says nothing of it in the PDF pane or its status line' % (mem, ' and keeps it started' if mem == 8 else ', then lets the started TeX go'),
                      said == ['', 'LaTeX', mem == 8, False, False], said)
                n = len(srv.hits)
                page.click('#b-pdf')
                page.wait_for_function('window.rikuy.lastCompile && !window.rikuy.compiling', timeout=180000)
                asked = [h for h in srv.hits[n:] if h.startswith('/tex/')]
                done = page.evaluate('({ ok: window.rikuy.lastCompile.ok, pages: window.rikuy.lastCompile.pages, read: window.rikuy.lastCompile.read.map((x) => x[0]), used: window.rikuy.prefs.texUsed, tree: window.rikuy.tex.info.v, hint: JSON.parse(localStorage.getItem("galley.texread.v1")) })')
                check('%d GB: the sample\'s first PDF then asks the server for no TeX file: the engine and every pack it reads were kept ahead' % mem, done['ok'] and done['pages'] == 3 and asked == [], (done['ok'], asked))
                check('%d GB: the press is remembered, and the packs the compile read are noted for the project\'s next first compile' % mem, done['used'] is True and done['hint']['v'] == done['tree'] and done['hint']['n'] == done['read'] and len(done['read']) > 5, done)
                ctx.close()
            # no megabytes ahead for someone who asked to save data, or on a mobile or a slow line
            for line in ('saveData: true, effectiveType: "4g"', 'saveData: false, effectiveType: "4g", type: "cellular"', 'saveData: false, effectiveType: "3g"'):
                ctx = b.new_context()
                page = ctx.new_page()
                page.add_init_script("Object.defineProperty(Navigator.prototype, 'connection', { get() { return { %s }; } })" % line)
                page.goto(URL)
                ready(page)
                wait_sw(page)
                n = len(srv.hits)
                page.wait_for_timeout(5000)
                ahead = [h for h in srv.hits[n:] if re.match(r'/tex/[pwt]-|/tex/tree', h)]
                check('nothing of TeX is fetched ahead where the browser says {%s}' % line, ahead == [] and page.evaluate('!window.rikuy.tex'), ahead)
                ctx.close()
            ctx = b.new_context(viewport={'width': 1500, 'height': 950})
            page = ctx.new_page()
            page.goto(URL)
            ready(page)
            wait_sw(page)
            n0 = len(srv.hits)
            page.click('#b-offline')
            page.wait_for_function('document.getElementById("b-offline").textContent === "Available offline"', timeout=600000)
            print('kept for offline:', page.inner_text('#toast'), page.evaluate('window.rikuy.offlineKept'))
            # the live figures' document, which only the browser's HTTP cache keeps, read again after
            # the packs and pandoc (over 100 MB through that cache): offline, the sample's graph found
            # it gone and stayed blank, then showed its picture after 8 s
            hits = srv.hits[n0:]
            wi = [i for i, h in enumerate(hits) if re.match(r'^/widget-[0-9a-f]{16}$', h)]
            big = [i for i, h in enumerate(hits) if h.startswith('/tex/') or h.startswith('/word/')]
            check('Make available offline reads the live figures\' document last, after the packs and pandoc', bool(wi) and (not big or wi[-1] > big[-1]), (wi[-1:] if wi else None, big[-1:] if big else None, len(hits)))
            # the folders src/pwa.js lists are meant to cover a typical paper; the sample is one
            extra = page.evaluate('window.rikuy.offlineExtra')
            doc = page.evaluate('window.rikuy.offlineKept.doc')
            check('Make available offline compiled the open document, with a PDF and every pack loaded',
                  bool(doc) and doc['ok'] and not doc['failed'] and doc['unkept'] == [] and len(doc['read']) > 5 and page.evaluate('!!window.rikuy.lastPdf'), doc and {k: doc[k] for k in ('ok', 'failed', 'unkept')})
            check('the sample reads no TeX pack outside the ones Make available offline plans to keep', extra == [], extra)
            ctx.set_offline(True)
            srv.shutdown(); srv.server_close()
            page.reload()
            ready(page)
            page.click('#b-pdf')
            t0 = time.time()
            st = ''
            while time.time() - t0 < 240:
                st = page.evaluate("document.getElementById('pdf-status').textContent")
                if (' page' in st and not page.evaluate('window.rikuy.compiling')) or 'could not' in st or 'stopped' in st: break
                time.sleep(0.5)
            check('offline, after Make available offline, the sample compiles with pdfLaTeX', ' page' in st and page.evaluate("document.querySelectorAll('#pdf-host canvas').length") > 0,
                  (st, page.inner_text('#pdf-host')[:600], page.evaluate("(document.getElementById('pdf-msg') || {}).title || ''")[:400]))
            ctx.close()
        b.close()


try:
    main()
finally:
    shutil.rmtree(work, ignore_errors=True)
fails = [r for r in results if not r[1]]
print('\n%d/%d passed' % (len(results) - len(fails), len(results)))
sys.exit(1 if fails else 0)
