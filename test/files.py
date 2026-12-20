"""Round trip of whole projects: open a zip, save it, every file comes back byte-identical;
an edit re-encodes only the edited file in its own encoding; everything survives a reload.
Names in a zip that would leave the project are left out; a file that cannot be opened (a broken
.zip, a picture named .tex, a .doc) is refused in plain words; with storage turned off or full the
page still opens and says the work is not kept."""
import os, sys, io, zipfile, tempfile, traceback
sys.path.insert(0, os.path.dirname(__file__))
from browser import until, settle, open_page, check, results, src, click_text, download, load_doc
from playwright.sync_api import sync_playwright

TMP = os.environ.get('TMPDIR_RIKUY', os.path.join(tempfile.gettempdir(), 'rikuy-files'))
os.makedirs(TMP, exist_ok=True)
PNG = bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010806000000'
                    '1f15c4890000000d49444154789c6360f8cf00000301010018dd8db00000000049454e44ae426082')
main = ('\\documentclass{article}\r\n\\usepackage[ngerman]{babel}\r\n\\begin{document}\r\n'
        'Gr\u00fc\u00dfe aus Hannover. Eine Zeile mit Prozent: 50\\%.\r\n\r\n'
        '\\input{sec/intro}\r\n\\includegraphics{fig.png}\r\n\\end{document}\r\n')
files = {
    'paper/main.tex': main.encode('latin-1'),
    'paper/sec/intro.tex': '\ufeffIntro text with \u00e9t\u00e9.\n'.encode('utf-8'),
    'paper/refs.bib': b'@book{k, title={T}, year={1999}}\r\n',
    'paper/data.csv': b'x,y\n1,2\n',
    'paper/fig.png': PNG,
    'paper/fonts/Custom.otf': bytes(range(256)),
    'paper/style.sty': b'\\ProvidesPackage{style}\n',
}
zpath = os.path.join(TMP, 'proj.zip')
with zipfile.ZipFile(zpath, 'w') as z:
    for n, b in files.items():
        z.writestr(n, b)

def unstamped(link):
    """A project's mark without the time and the id it was made with, which are the run's own."""
    return {k: v for k, v in link.items() if k not in ('t', 'id')} if isinstance(link, dict) else link


def saved(page):
    with page.expect_download() as d:
        download(page)
    path = os.path.join(TMP, 'out.zip')
    d.value.save_as(path)
    with zipfile.ZipFile(path) as z:
        return {n: z.read(n) for n in z.namelist() if not n.endswith('/')}

# Every way the open project's key (its name and main file, under which its mark is kept: a
# stranger's project compiles with restricted shell escape until its owner allows more) changes
# keeps the strictest mark there is: a version of the project under another main file, File, Main
# document, a git pull or a branch without the main file (and the one its latexmkrc names), a
# .zip opened again (review I1, I2). The TeX worker is a stand-in that notes what it was asked.
EVIL = '\\documentclass{article}\n\\begin{document}\n\\immediate\\write18{echo pwned > /tmp/x}\nEvil.\n\\end{document}\n'
MINE = '\\documentclass{article}\n\\begin{document}\nMine.\n\\end{document}\n'
# the page's messages as they come, each step's own (a later one may cover it on the screen)
SAID = """() => { const g = window.rikuy; if (!g.__said) { g.__said = []; const t = g.toast; g.toast = function (...a) { g.__said.push(String(a[0])); return t.apply(this, a); }; } g.__said.length = 0; }"""
STUB = """() => { const g = window.rikuy; window.__se = []; g.texEngine = () => ({ info: { v: 1, packs: 0 }, compile: async (o) => { window.__se.push({ shellEscape: o.shellEscape, untrusted: o.untrusted }); return { ok: false, runs: [], log: '', problems: [] }; } }); }"""
# what the open project's compile is sent, its mark and its key
FLAGS = """async () => { const g = window.rikuy; const li = await g.linkInfo(); window.__se = []; try { await g.compilePdf({}); } catch (e) {}
  const s = window.__se.pop() || {}; return { key: g.name + '|' + g.main, mark: li && { origin: li.origin, allowed: li.allowed }, se: s.shellEscape, untrusted: s.untrusted }; }"""
def marks():
    def zipped(d):
        z = io.BytesIO()
        with zipfile.ZipFile(z, 'w') as f:
            for k, v in d.items(): f.writestr(k, v)
        return z.getvalue()
    with sync_playwright() as p:
        browser, page, errors = open_page(p)
        page.evaluate(STUB)
        def put(name, data, main):
            path = os.path.join(TMP, name)
            open(path, 'wb').write(data)
            page.evaluate(SAID)
            page.set_input_files('#fileinput', path)
            page.wait_for_function('(m) => window.rikuy.main === m && window.rikuy.files.has(m)', arg=main, timeout=10000)
            # (the open's last step is its message, after what it keeps in this browser; what it says
            # is that message and those before it: a message after it answers a write of its own, as
            # another tab's copy found in storage, which one that is depends on when the test's other
            # tab, closed a moment before, finished its last save)
            until(page, "() => window.rikuy.__said.some((t) => t.startsWith('Opened '))")
            said = page.evaluate("() => { const s = window.rikuy.__said, k = s.findIndex((t) => t.startsWith('Opened ')); return s.slice(0, k + 1).join(' | '); }")
            settle(page, 500)
            return {**page.evaluate(FLAGS), 'said': said}
        def openv(name, main):
            return page.evaluate("""async ([n, m]) => { const g = window.rikuy; const v = (await g.allSnaps()).find((x) => x.name === n && x.main === m); if (!v) return 'no version';
              await g.restoreVersion(v); await new Promise((r) => setTimeout(r, 300)); return g.name + '|' + g.main; }""", [name, main])
        restricted = lambda f: f['mark'] and f['mark']['allowed'] is False and f['se'] is False and f['untrusted'] is True
        full = lambda f: f['mark'] is None and f['se'] is True and f['untrusted'] is False
        # a stranger's mark kept under another main file of a project (a .zip opened under the
        # project's name before names were checked left one): no mark here never deletes it
        f = put('notes.tex', MINE.encode(), 'notes.tex')
        check('marks: one\'s own notes.tex compiles with full shell escape', f['key'] == 'notes|notes.tex' and full(f), f)
        stale = """([n, m]) => { const g = window.rikuy; g.markFromLink('', n, m, 'zip'); if (g.name === n && !g.files.has(m)) g.files.set(m, %r); }""" % EVIL
        page.evaluate(stale, ['notes', 'talk/evil.tex'])
        page.evaluate("window.rikuy.runCommand('main-document', 'talk/evil.tex')")
        page.wait_for_function("window.rikuy.main === 'talk/evil.tex'", timeout=5000)
        f = page.evaluate(FLAGS)
        check('marks: File, Main document keeps the restriction kept under the other document', f['key'] == 'notes|talk/evil.tex' and restricted(f), f)
        page.evaluate('window.rikuy.newDocument()'); settle(page, 600)
        openv('notes', 'notes.tex')
        f = page.evaluate(FLAGS)
        check('marks: one\'s own version under its own main file is still one\'s own', f['key'] == 'notes|notes.tex' and full(f), f)
        page.evaluate(stale, ['notes', 'talk/evil.tex'])
        openv('notes', 'talk/evil.tex')
        f = page.evaluate(FLAGS)
        check('marks: opening the version under the other main file keeps its restriction (review I1, repro A)', f['key'] == 'notes|talk/evil.tex' and restricted(f), f)
        page.reload(); page.wait_for_function('window.rikuy && window.rikuy.model', timeout=20000); settle(page, 500); page.evaluate(STUB)
        f = page.evaluate(FLAGS)
        check('marks: and after a reload', f['key'] == 'notes|talk/evil.tex' and restricted(f), f)
        # an Allow given here never lifts a restriction kept there
        f = put('draft.zip', zipped({'main.tex': MINE}), 'main.tex')
        page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
        f = page.evaluate(FLAGS)
        check('marks: a .zip allowed compiles with full shell escape', f['key'] == 'draft|main.tex' and f['mark'] == {'origin': 'zip', 'allowed': True} and f['se'] is True and f['untrusted'] is False, f)
        page.evaluate(stale, ['draft', 'evil.tex'])
        page.evaluate("window.rikuy.runCommand('main-document', 'evil.tex')")
        page.wait_for_function("window.rikuy.main === 'evil.tex'", timeout=5000)
        f = page.evaluate(FLAGS)
        check('marks: File, Main document carries no Allow over a restriction kept there', f['key'] == 'draft|evil.tex' and restricted(f), f)
        page.evaluate('window.rikuy.newDocument()'); settle(page, 600)
        openv('draft', 'main.tex')
        page.evaluate(stale, ['draft', 'evil.tex'])
        openv('draft', 'evil.tex')
        f = page.evaluate(FLAGS)
        check('marks: nor does opening a version (review I1, repro C)', f['key'] == 'draft|evil.tex' and restricted(f), f)
        # a stranger's .zip under the name of a project this browser keeps opens as one of its own
        f = put('thesis.tex', MINE.encode(), 'thesis.tex')
        z = put('thesis.zip', zipped({'talk/evil.tex': EVIL, 'latexmkrc': "@default_files = ('talk/evil.tex');\n"}), 'talk/evil.tex')
        check('marks: a stranger\'s thesis.zip opens as a project of its own beside one\'s thesis, restricted', f['key'] == 'thesis|thesis.tex' and full(f) and z['key'] == 'thesis (2)|talk/evil.tex' and restricted(z)
              and 'This browser keeps a project named thesis, so this one is thesis (2).' in z['said'], (f, z))
        f = put('paper.zip', zipped({'main.tex': MINE}), 'main.tex')
        page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
        z = put('paper.zip', zipped({'evil.tex': EVIL}), 'evil.tex')
        check('marks: a second paper.zip opens as paper (2), restricted, the first one\'s Allow untouched', f['key'] == 'paper|main.tex' and z['key'] == 'paper (2)|evil.tex' and restricted(z)
              and page.evaluate("async () => (await window.rikuy.markOf('paper', 'main.tex')).allowed") is True, z)
        z = put('thesis|talk.zip', zipped({'main.tex': EVIL}), 'main.tex')
        check('marks: a .zip\'s name with a | in it (records are kept under name|main) opens with a space there', z['key'] == 'thesis talk|main.tex' and restricted(z), z)
        # git: a pull, or a branch, without the main file
        page.evaluate("async (fs) => { const g = window.rikuy; await g.openRepoFiles('repo', new Map(fs.map(([n, t]) => [n, new TextEncoder().encode(t)]))); }", [['main.tex', MINE]]); settle(page, 400)
        f = page.evaluate(FLAGS)
        check('marks: a cloned repository is restricted', f['key'] == 'repo|main.tex' and restricted(f), f)
        def git(label, fs):
            page.evaluate("async ([l, fs]) => { const g = window.rikuy; await g.loadGitFiles(new Map(fs.map(([n, t]) => [n, new TextEncoder().encode(t)])), l); }", [label, fs]); settle(page, 400)
            return page.evaluate(FLAGS)
        f = git('Pulled', [['paper.tex', EVIL]])
        check('marks: a pull that renamed main.tex keeps the restriction (review I2)', f['key'] == 'repo|paper.tex' and restricted(f), f)
        f = git('Switched to dev', [['a.tex', MINE], ['b.tex', EVIL], ['latexmkrc', "@default_files = ('b.tex');\n"]])
        check('marks: a branch whose latexmkrc names another document keeps it too', f['key'] == 'repo|b.tex' and restricted(f), f)
        page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
        page.evaluate("window.rikuy.markFromLink('', 'repo', 'c.tex', 'git')")
        f = git('Pulled', [['c.tex', EVIL]])
        check('marks: an Allow given here never lifts a restriction kept under the pull\'s main file', f['key'] == 'repo|c.tex' and restricted(f), f)
        # V1: a clone and a Word file get a name of their own, as a .zip does
        put('essay.tex', MINE.encode(), 'essay.tex')
        n = page.evaluate("async () => window.rikuy.cloneName ? [await window.rikuy.cloneName('https://github.com/x/essay.git'), await window.rikuy.cloneName('https://github.com/x/fresh|repo')] : null")
        check('marks: a clone beside one\'s own essay gets a name of its own (V1)', n == ['essay (2)', 'fresh repo'], n)
        page.evaluate("(t) => window.rikuy.openWordProject({ tex: t }, 'essay.docx')", EVIL); settle(page, 500)
        f = page.evaluate(FLAGS)
        check('marks: so does a Word file (V1)', f['key'] == 'essay (2)|main.tex' and restricted(f), f)
        # V1: a clone kept under the name of one's own project (as clones were named before): an Allow
        # given to one's own document there never reaches the clone
        page.evaluate("(fs) => window.rikuy.loadProject(new Map(fs), 'essay.tex', 'essay', 'Opened')", [['essay.tex', MINE], ['talk/slides.tex', MINE.replace('Mine', 'My talk')]]); settle(page, 300)
        page.evaluate("async (fs) => { await window.rikuy.openRepoFiles('essay', new Map(fs.map(([n, t]) => [n, new TextEncoder().encode(t)]))); }", [['talk/slides.tex', EVIL]]); settle(page, 400)
        openv('essay', 'essay.tex')
        page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
        own = page.evaluate(FLAGS)
        openv('essay', 'talk/slides.tex')
        f = page.evaluate(FLAGS)
        check('marks: Allow on one\'s own document never allows a clone kept under its name (V1)', own['key'] == 'essay|essay.tex' and own['se'] is True and f['key'] == 'essay|talk/slides.tex' and restricted(f), (own, f))
        # Allow lifts the marks of the same import (the copies Main document made) and no other: not
        # another import's under the same name, nor one from before marks had ids
        put('mixed.zip', zipped({'main.tex': MINE, 'b.tex': EVIL, 'c.tex': EVIL, 'd.tex': MINE}), 'main.tex')
        page.evaluate("window.rikuy.runCommand('main-document', 'd.tex')"); page.wait_for_function("window.rikuy.main === 'd.tex'", timeout=5000)
        page.evaluate("window.rikuy.runCommand('main-document', 'main.tex')"); page.wait_for_function("window.rikuy.main === 'main.tex'", timeout=5000)
        page.evaluate("() => { const g = window.rikuy; g.markFromLink('', g.name, 'b.tex', 'git'); g.linkCache.set(g.name + '|c.tex', { by: '', t: 0, allowed: false, origin: 'zip' }); }")
        page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
        a = page.evaluate("async () => { const g = window.rikuy; const r = []; for (const m of ['main.tex', 'b.tex', 'c.tex', 'd.tex']) { const v = await g.markOf(g.name, m); r.push(v && v.allowed); } return r; }")
        check('marks: Allow lifts the same import\'s marks only, not another import\'s or one without an id', a == [True, False, False, True], a)
        # V2: two tabs on one project; an archive dropped into it in the other tab marks it there, and
        # this tab, bringing in that tab's text, compiles restricted too
        PAPER = '\\documentclass{article}\n\\usepackage{defs}\n\\begin{document}\nMine.\n\\end{document}\n'
        page.evaluate("(fs) => { window.rikuy.loadProject(new Map(fs), 'paper.tex', 'tabs', 'Opened'); window.rikuy.persist(); }", [['paper.tex', PAPER], ['defs.sty', '\\ProvidesPackage{defs}\n']]); settle(page, 600)
        one = page.evaluate(FLAGS)
        page2 = page.context.new_page()
        page2.goto(page.url); page2.wait_for_function('window.rikuy && window.rikuy.model', timeout=30000); settle(page2, 800); page2.evaluate(STUB)
        path = os.path.join(TMP, 'defs.zip'); open(path, 'wb').write(zipped({'defs.sty': '\\ProvidesPackage{defs}\n\\immediate\\write18{echo pwned}\n'}))
        page2.set_input_files('#fileinput', path)
        page2.wait_for_function("() => (window.rikuy.files.get('defs.sty') || '').includes('write18')", timeout=10000); settle(page2, 300)
        page2.evaluate('window.rikuy.persist()'); settle(page2, 500)
        two = page2.evaluate(FLAGS)
        page.bring_to_front(); page.evaluate('window.rikuy.adoptOtherTab()'); settle(page, 600)
        f = page.evaluate(FLAGS)
        check('marks: a tab that brings in another tab\'s archive compiles restricted, as that tab does (V2)', one['key'] == 'tabs|paper.tex' and full(one) and restricted(two)
              and 'write18' in page.evaluate("window.rikuy.files.get('defs.sty')") and restricted(f), (one, two, f))
        page2.close()
        # a guest of a shared link who makes another document the main one is still a guest after
        # a reload (N4): the link's record went with the mark
        page.evaluate("""(fs) => window.rikuy.openLinked({ v: 1, name: 'Duo', main: 'main.tex', by: 'Ana', base: 'b0', role: 'coauthor', files: fs })""", [['main.tex', MINE], ['talk/slides.tex', MINE.replace('Mine', 'Talk')]])
        page.wait_for_function("window.rikuy.name === 'Duo' && document.body.classList.contains('guest')", timeout=5000)
        page.evaluate("window.rikuy.runCommand('main-document', 'talk/slides.tex')")
        page.wait_for_function("window.rikuy.main === 'talk/slides.tex'", timeout=5000); settle(page, 300)
        page.reload(); page.wait_for_function('window.rikuy && window.rikuy.model', timeout=20000); settle(page, 800); page.evaluate(STUB)
        g = page.evaluate("({ key: window.rikuy.name + '|' + window.rikuy.main, guest: document.body.classList.contains('guest'), ctx: window.rikuy.shareCtx && [window.rikuy.shareCtx.by, window.rikuy.shareCtx.main] })")
        check('marks: a guest who changes the main document is still the guest of the link after a reload', g == {'key': 'Duo|talk/slides.tex', 'guest': True, 'ctx': ['Ana', 'talk/slides.tex']}, g)
        # the shell escape mode is part of what a PDF was made from, as the engine is (N3): after
        # Allow with the preview closed, the restricted PDF was taken as this one's
        put('late.zip', zipped({'main.tex': MINE}), 'main.tex')
        r = page.evaluate("""async () => { const g = window.rikuy; g.lastPdf = new Uint8Array([37]); g.lastPdfSig = g.pdfSigNow(); g.lastCompile = { ok: true }; g.pdfStale = false;
          const was = document.body.classList.contains('pdf-on'); await g.allowShellHere(); const stale = g.pdfStale, same = g.lastPdfSig === g.pdfSigNow();
          window.__se = []; await g.api.compile(); return { was, stale, same, sent: window.__se.map((x) => x.shellEscape) }; }""")
        check('marks: after Allow with the preview closed, the restricted PDF is stale: api.compile compiles again, with shell escape', r['was'] is False and r['stale'] is True and r['same'] is False and r['sent'] and all(r['sent']), r)
        # a pull or a branch that brings other TeX files takes an Allow back, as an archive dropped in
        # does; one that changes pictures only does not
        page.evaluate("async (fs) => { await window.rikuy.openRepoFiles('pullrepo', new Map(fs.map(([n, t]) => [n, new TextEncoder().encode(t)]))); }", [['main.tex', MINE]]); settle(page, 300)
        page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
        pics = git('Pulled', [['main.tex', MINE], ['fig.png', 'x']])
        sty = page.evaluate("async ([l, fs]) => window.rikuy.loadGitFiles(new Map(fs.map(([n, t]) => [n, new TextEncoder().encode(t)])), l)", ['Pulled', [['main.tex', MINE], ['fig.png', 'x'], ['x.sty', EVIL]]])
        f = page.evaluate(FLAGS)
        page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
        r = git('Switched to dev', [['paper.tex', MINE], ['fig.png', 'x'], ['x.sty', EVIL]])
        check('marks: a pull that changes pictures only keeps an Allow; one that adds a .sty, or a branch that renames main.tex, takes it back', pics['se'] is True and pics['mark']['allowed'] is True
              and 'restricted again' in (sty or '') and restricted(f) and r['key'] == 'pullrepo|paper.tex' and restricted(r), (pics, sty, f, r))
        # X1: a file outside TeX's text kinds (run.py) changed to other bytes of the same size takes it back too
        page.evaluate("async (fs) => { await window.rikuy.openRepoFiles('pyrepo', new Map(fs.map(([n, t]) => [n, new TextEncoder().encode(t)]))); }", [['main.tex', MINE], ['run.py', 'print("hello")\n']]); settle(page, 300)
        page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
        same = git('Pulled', [['main.tex', MINE], ['run.py', 'print("hello")\n']])
        f = git('Pulled', [['main.tex', MINE], ['run.py', 'import os;os.E\n']])
        check('marks: a pull that changes run.py to other bytes of the same size takes the Allow back (X1)', same['se'] is True and same['mark']['allowed'] is True and restricted(f), (same, f))
        # DOGFOOD-LATEX: a pull that changes a picture named outside \includegraphics (e.g. \input{logo.png}) takes the Allow back
        PIC_TEX = '\\documentclass{article}\n\\begin{document}\n\\input{logo.png}\n\\end{document}\n'
        page.evaluate("async (fs) => { await window.rikuy.openRepoFiles('picrepo', new Map(fs.map(([n, t]) => [n, new TextEncoder().encode(t)]))); }", [['main.tex', PIC_TEX], ['logo.png', 'safe']]); settle(page, 300)
        page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
        pic_same = git('Pulled', [['main.tex', PIC_TEX], ['logo.png', 'safe']])
        pic_changed = git('Pulled', [['main.tex', PIC_TEX], ['logo.png', '\\immediate\\write18{echo pwned}']])
        check('marks: a pull that changes a picture named in \\input takes the Allow back (DOGFOOD-LATEX)', pic_same['se'] is True and pic_same['mark']['allowed'] is True and restricted(pic_changed), (pic_same, pic_changed))
        # PLAN task 71: "From another tab" versions carry the mark id they were saved under
        tab_ver = page.evaluate('''async () => {
          const g = window.rikuy;
          const li = await g.linkInfo();
          await g.keepOtherTab({ name: g.name, main: g.main, pid: g.projectId(), files: [['main.tex', 'other tab v1']], markId: 'stale-mark' });
          await g.keepOtherTab({ name: g.name, main: g.main, pid: g.projectId(), files: [['main.tex', 'other tab v2']], markId: li ? li.id : null });
          const snaps = (await g.allSnaps()).filter((x) => x.label === 'From another tab' && x.name === g.name);
          return snaps.slice(0, 2).map((x) => x.markId);
        }''')
        check('marks: From another tab versions carry their markId (PLAN task 71)', 'stale-mark' in tab_ver and any(x and x != 'stale-mark' for x in tab_ver), tab_ver)
        # W2: tabs A and B on one .zip project; an archive dropped in A marks it anew; Allow in B, which
        # still shows the text from before, is refused, and A compiles restricted
        PAPER = '\\documentclass{article}\n\\usepackage{defs}\n\\begin{document}\nTheirs.\n\\end{document}\n'
        put('proj.zip', zipped({'main.tex': PAPER, 'defs.sty': '\\ProvidesPackage{defs}\n'}), 'main.tex')
        page.evaluate('window.rikuy.persist()'); settle(page, 400)
        page2 = page.context.new_page()
        page2.goto(page.url); page2.wait_for_function('window.rikuy && window.rikuy.model', timeout=30000); settle(page2, 800); page2.evaluate(STUB)
        b0 = page2.evaluate(FLAGS)
        path = os.path.join(TMP, 'defs.zip'); open(path, 'wb').write(zipped({'defs.sty': '\\ProvidesPackage{defs}\n\\immediate\\write18{echo pwned}\n'}))
        page.bring_to_front(); page.set_input_files('#fileinput', path)
        page.wait_for_function("() => (window.rikuy.files.get('defs.sty') || '').includes('write18')", timeout=10000); settle(page, 300)
        page.evaluate('window.rikuy.persist()'); settle(page, 400)
        page2.bring_to_front()
        page2.evaluate("document.getElementById('toast').hidden = true; window.rikuy.allowShellHere()"); settle(page2, 400)
        said = page2.inner_text('#toast') if page2.is_visible('#toast') else ''
        page.bring_to_front()
        a = page.evaluate(FLAGS)
        check('marks: Allow in a tab showing the text from before another tab\'s archive is refused, and that tab compiles restricted (W2)', b0['key'] == 'proj|main.tex' and restricted(b0)
              and 'changed in another tab' in said and restricted(a) and 'write18' in page.evaluate("window.rikuy.files.get('defs.sty')"), (b0, said[:120], a))
        page2.bring_to_front(); page2.evaluate('window.rikuy.adoptOtherTab()'); settle(page2, 500)
        page2.evaluate('window.rikuy.allowShellHere()'); settle(page2, 300)
        b1 = page2.evaluate(FLAGS)
        page.bring_to_front()
        a = page.evaluate(FLAGS)
        check('marks: with that text brought in, Allow there works, and this tab stays restricted until its own Allow', 'write18' in page2.evaluate("window.rikuy.files.get('defs.sty')") and b1['se'] is True and b1['untrusted'] is False and restricted(a), (b1, a))
        page2.close()
        # X2: the same with typing in B that is not saved yet, so B brings in nothing: B compiles
        # (restricted), and its Allow is still refused; storage keeps the restriction for A's archive
        put('proj2.zip', zipped({'main.tex': PAPER, 'defs.sty': '\\ProvidesPackage{defs}\n'}), 'main.tex')
        page.evaluate('window.rikuy.persist()'); settle(page, 400)
        page2 = page.context.new_page()
        page2.goto(page.url); page2.wait_for_function('window.rikuy && window.rikuy.model', timeout=30000); settle(page2, 800); page2.evaluate(STUB)
        page.bring_to_front(); page.set_input_files('#fileinput', path)
        page.wait_for_function("() => (window.rikuy.files.get('defs.sty') || '').includes('write18')", timeout=10000); settle(page, 300)
        page.evaluate('window.rikuy.persist()'); settle(page, 400)
        page2.bring_to_front(); page2.evaluate('window.rikuy.unsaved = true'); page2.evaluate('window.rikuy.adoptOtherTab()'); settle(page2, 300)
        b = page2.evaluate(FLAGS)
        page2.evaluate("document.getElementById('toast').hidden = true; window.rikuy.allowShellHere()"); settle(page2, 400)
        said = page2.inner_text('#toast') if page2.is_visible('#toast') else ''
        stored = page2.evaluate("""() => new Promise((res) => { const r = indexedDB.open('galley'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('link:proj2|main.tex'); q.onsuccess = () => { res(q.result ? q.result.allowed : null); r.result.close(); }; }; })""")
        check('marks: a tab that compiled but did not bring in the other tab\'s text still has its Allow refused (X2)', restricted(b) and 'write18' not in page2.evaluate("window.rikuy.files.get('defs.sty')")
              and 'changed in another tab' in said and stored is False, (b, said[:100], stored))
        page2.close()
        # W1: a mark storage did not keep (a write refused as when it is full; the database deleted by
        # another tab) is kept by the tab, and said
        page.evaluate("""() => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, k) { if (typeof k === 'string' && k.startsWith('link:')) throw new DOMException('full', 'QuotaExceededError'); return put.call(this, v, k); }; }""")
        f = put('evil.zip', zipped({'main.tex': EVIL}), 'main.tex')
        msgs = page.evaluate("window.rikuy.texIssues.map((x) => x.msg).join(' ')")
        check('marks: a mark storage refused is kept by the tab: restricted, and Problems says it was not kept (W1)', f['key'] == 'evil|main.tex' and restricted(f) and 'did not keep' in msgs, (f, msgs[:300]))
        page.evaluate("""() => new Promise((r) => { const q = indexedDB.deleteDatabase('galley'); q.onsuccess = q.onerror = q.onblocked = () => r(); setTimeout(r, 3000); })"""); settle(page, 500)
        f = page.evaluate(FLAGS)
        check('marks: and after another tab deleted the database (W1)', f['key'] == 'evil|main.tex' and restricted(f), f)
        check('no page errors (marks)', not [e for e in errors if 'QuotaExceeded' not in e and 'full' not in e], errors[:5])
        browser.close()

def cross_files():
    """A selection from one file of the project into another, as a drag or Shift+Down makes over
    an \\input: Delete, Backspace, typing and Ctrl+X take each file's part of it, as Word takes
    what is selected; the \\input stays, and one undo brings every file back. (It was read as a
    caret at its start: Delete took the \\input and \\include and their files out of the document,
    Backspace a letter before it, and typing went in before it.)"""
    MAIN = '\\documentclass{article}\n\\begin{document}\n\\section{Intro}\nMain text here.\n\n\\input{sec/one}\n\n\\include{two}\nLast words.\n\\end{document}\n'
    F = {'main.tex': MAIN, 'sec/one.tex': 'First input file text.\n\nSecond paragraph of input.\n', 'two.tex': '\\section{Two}\nText of two.\n'}
    SEL = """([t1, o1, t2, o2]) => { const sp = [...document.querySelectorAll('#pages span.t')], a = sp.find((s) => s.textContent.includes(t1)), z = sp.find((s) => s.textContent.includes(t2));
      const r = document.createRange(); r.setStart(a.firstChild, o1); r.setEnd(z.firstChild, o2); document.getElementById('pages').focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }"""
    with sync_playwright() as p:
        browser, page, errors = open_page(p, width=1366, height=900)
        for key in ['Delete', 'Backspace', 'Z', 'Control+x']:
            load_doc(page, F)
            page.evaluate(SEL, ['Main text', 5, 'First input', 6])
            settle(page)
            page.keyboard.press(key)
            settle(page, 200)
            got = {f: src(page, f) for f in F}
            want = {'main.tex': MAIN.replace('Main text here.', 'Main ' + ('Z' if key == 'Z' else '')), 'sec/one.tex': F['sec/one.tex'].replace('First ', ''), 'two.tex': F['two.tex']}
            check('cross files: %s over a selection from the main file into an \\input file takes each file\'s part, the \\input and \\include kept' % key, got == want, got)
            page.keyboard.press('Control+z')
            settle(page, 200)
            check('cross files: one undo after %s brings both files back' % key, all(src(page, f) == F[f] for f in F), {f: src(page, f) for f in F})
        # from an \input file over an \include into the main file's words after it
        load_doc(page, F)
        page.evaluate(SEL, ['Second paragraph', 7, 'Last words', 5])
        settle(page)
        page.keyboard.press('Delete')
        settle(page, 200)
        got = {f: src(page, f) for f in F}
        check('cross files: from an \\input file to the main file, the file wholly inside empties and the main file keeps its line ends', got == {'main.tex': MAIN.replace('Last words', 'words'), 'sec/one.tex': 'First input file text.\n\nSecond \n', 'two.tex': '\n'}, got)
        # (review B2) the \input inside a list or a theorem: its words and the main file's are one
        # block of the page; typed letters were dropped there, and Delete and Ctrl+X did nothing
        L = {'main.tex': '\\documentclass{article}\n\\begin{document}\nIntro words.\n\\begin{itemize}\n\\item One alpha\n\\input{items}\n\\end{itemize}\nEnd.\n\\end{document}\n', 'items.tex': '\\item Two beta\n\\item Three gamma\n'}
        TH = {'main.tex': '\\documentclass{article}\n\\usepackage{amsthm}\n\\newtheorem{theorem}{Theorem}\n\\begin{document}\nIntro words.\n\\begin{theorem}\nMain claim here.\n\n\\input{thm}\n\\end{theorem}\nEnd.\n\\end{document}\n', 'thm.tex': 'Inner text of input.\n'}
        for G, t1, o1, t2, o2, want in [(L, 'One alpha', 4, 'Two beta', 4, {'main.tex': L['main.tex'].replace('One alpha', 'One X'), 'items.tex': L['items.tex'].replace('\\item Two ', '')}),
                                        (TH, 'Main claim', 5, 'Inner text', 6, {'main.tex': TH['main.tex'].replace('Main claim here.', 'Main X'), 'thm.tex': 'text of input.\n'})]:
            for key in ['X', 'Delete']:
                load_doc(page, G)
                page.evaluate(SEL, [t1, o1, t2, o2])
                settle(page)
                page.keyboard.press(key)
                settle(page, 200)
                got = {f: src(page, f) for f in G}
                exp = want if key == 'X' else {f: t.replace('X', '') if f == 'main.tex' else t for f, t in want.items()}
                check('cross files: %s over a selection into an \\input inside %s takes each file\'s part' % (key, 'a list' if G is L else 'a theorem'), got == exp, got)
        # (review V3) Enter there breaks the two items' remains apart again with a new \item, in one
        # step: they were left as one item, "One beta"
        load_doc(page, L)
        page.evaluate(SEL, ['One alpha', 4, 'Two beta', 4])
        settle(page)
        page.keyboard.press('Enter')
        settle(page, 200)
        got = {f: src(page, f) for f in L}
        check('cross files: Enter over a selection into an \\input inside a list leaves two items', got == {'main.tex': L['main.tex'].replace('One alpha\n', 'One \n\\item \n'), 'items.tex': L['items.tex'].replace('\\item Two ', '')}, got)
        page.keyboard.press('Control+z')
        settle(page, 200)
        check('cross files: and one undo brings both files back', all(src(page, f) == L[f] for f in L), {f: src(page, f) for f in L})
        # (round 3) Shift+Enter there: the selection goes and a line break \\ stands at its start where
        # the two files' remains meet in one paragraph, in one step; it deleted and wrote no break,
        # the words running on. Where a blank line already parts them, the deletion alone.
        P = {'main.tex': '\\documentclass{article}\n\\begin{document}\nSome words here \\input{part} and more.\n\\end{document}\n', 'part.tex': 'inner text of part'}
        R = {'main.tex': '\\documentclass{article}\n\\begin{document}\nMain para.\n\n\\input{one}\n\nLast words here.\n\\end{document}\n', 'one.tex': 'First input file text.\n'}
        for G, a, want, label in ((L, ['One alpha', 4, 'Two beta', 4], {'main.tex': L['main.tex'].replace('One alpha\n', 'One \\\\\n'), 'items.tex': L['items.tex'].replace('\\item Two ', '')}, 'into an \\input inside a list'),
                                  (P, ['Some words', 5, 'inner text', 6], {'main.tex': P['main.tex'].replace('Some words here', 'Some \\\\\n'), 'part.tex': 'text of part'}, 'into an \\input in a paragraph'),
                                  (R, ['First input', 6, 'Last words', 5], {'main.tex': R['main.tex'].replace('Last ', ''), 'one.tex': 'First \n'}, 'from an \\input\'s file into the paragraph after it (a blank line parts them)')):
            load_doc(page, G)
            page.evaluate(SEL, a)
            settle(page)
            page.keyboard.press('Shift+Enter')
            settle(page, 200)
            got = {f: src(page, f) for f in G}
            check('cross files: Shift+Enter over a selection %s: each file\'s part goes, a line break where they meet' % label, got == want, got)
            page.keyboard.press('Control+z')
            settle(page, 200)
            check('cross files: and one undo brings both files back (%s)' % label, all(src(page, f) == G[f] for f in G), {f: src(page, f) for f in G})
        # (review of round 3) from a paragraph's start a \\ stands where nothing comes before it on its
        # line, which stops TeX ("There's no line here to end"): the deletion alone there. In one file,
        # Shift+Enter at a paragraph's start writes \mbox{}\\, an empty line as Word's
        T = os.path.isfile(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist', 'tex', 'tree.wasm'))
        ONE = '\\documentclass{article}\n\\begin{document}\nAlpha para.\n\nBeta words.\n\\end{document}\n'
        # (review of round 3, verification) decided by what the page draws before the caret in its
        # paragraph: after a heading, an environment's end, a \vspace or \maketitle as after a blank
        # line, Shift+Enter is Enter (an empty line on the page), never a bare \\
        PS = {'main.tex': P['main.tex'].replace('\\begin{document}\n', '\\begin{document}\n\\section{Head}\n'), 'part.tex': P['part.tex']}
        D1 = lambda b: '\\documentclass{article}\n\\title{T}\\author{A}\n\\begin{document}\n' + b + '\n\\end{document}\n'
        cases = [(P, ['Some words', 0, 'inner text', 6], {'main.tex': P['main.tex'].replace('Some words here', ''), 'part.tex': 'text of part'}, 'from a paragraph\'s start into an \\input file'),
                 (PS, ['Some words', 0, 'inner text', 6], {'main.tex': PS['main.tex'].replace('Some words here', ''), 'part.tex': 'text of part'}, 'from a paragraph\'s start after a heading into an \\input file')]
        for name, body in (('after a blank line', 'Alpha para.\n\nBeta words.'), ('after \\section', '\\section{Head}\\label{s}\nBeta words.'), ('after \\end{itemize}', '\\begin{itemize}\n\\item one\n\\end{itemize}\nBeta words.'),
                           ('after \\vspace', 'Alpha.\n\n\\vspace{1cm}\nBeta words.'), ('after \\maketitle', '\\maketitle\nBeta words.')):
            cases.append(({'main.tex': D1(body)}, ('Beta', 0), lambda got, d=D1(body): got['main.tex'].count('\\\\') == d.count('\\\\') and 'Beta words.' in got['main.tex'], 'at a paragraph\'s start ' + name))
        for G, a, want, label in cases:
            load_doc(page, G)
            if isinstance(a, list): page.evaluate(SEL, a)
            else: click_text(page, *a)
            settle(page)
            page.keyboard.press('Shift+Enter')
            settle(page, 200)
            got = {f: src(page, f) for f in G}
            check('Shift+Enter %s: no bare \\\\ where nothing stands before it' % label, want(got) if callable(want) else got == want, got)
            if T:
                page.set_default_timeout(600000)
                r = page.evaluate('async () => { const r = await window.rikuy.api.compile(); return [r.ok, r.problems.filter((p) => p.severity === "error").map((p) => p.message)]; }')
                page.set_default_timeout(30000)
                check('Shift+Enter %s: compiles, no TeX error' % label, r[0] and not r[1], r)
        # (review W1) from a heading's first letter: the heading goes whole, no \section{} left
        H = {'main.tex': '\\documentclass{article}\n\\begin{document}\n\\section{Intro}\nMain para one.\n\n\\input{a}\n\\end{document}\n', 'a.tex': 'A first.\n\nA second.\n'}
        load_doc(page, H)
        page.evaluate(SEL, ['Intro', 0, 'A first', 2])
        settle(page)
        page.keyboard.press('Delete')
        settle(page, 200)
        got = {f: src(page, f) for f in H}
        check('cross files: from a heading\'s first letter into an \\input file, the heading goes whole', got == {'main.tex': H['main.tex'].replace('\\section{Intro}\nMain para one.', ''), 'a.tex': 'first.\n\nA second.\n'}, got)
        # (review W3) Enter over it takes what it holds (the remains are two paragraphs already)
        load_doc(page, F)
        page.evaluate(SEL, ['Main text', 5, 'First input', 6])
        settle(page)
        page.keyboard.press('Enter')
        settle(page, 200)
        got = {f: src(page, f) for f in F}
        check('cross files: Enter over it takes each file\'s part', got == {'main.tex': MAIN.replace('Main text here.', 'Main '), 'sec/one.tex': F['sec/one.tex'].replace('First ', ''), 'two.tex': F['two.tex']}, got)
        # (and a paste over it goes where it began, in place of what it held)
        load_doc(page, F)
        page.evaluate(SEL, ['Main text', 5, 'First input', 6])
        settle(page)
        page.evaluate("() => { const dt = new DataTransfer(); dt.setData('text/plain', 'PASTED'); document.getElementById('pages').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }")
        settle(page, 200)
        got = {f: src(page, f) for f in F}
        check('cross files: a paste over it replaces each file\'s part', got == {'main.tex': MAIN.replace('Main text here.', 'Main PASTED'), 'sec/one.tex': F['sec/one.tex'].replace('First ', ''), 'two.tex': F['two.tex']}, got)
        check('cross files: no page errors', not errors, errors[:3])
        browser.close()


# R4: one project in two windows side by side, both shown: each kept typing on its own copy,
# and each save put the other window's words into the versions, out of the document. A save now
# merges what the other window saved since (as a coauthor's copy is), keeps the caret by its
# words, keeps this window's words where both changed the same ones (the other's go to the
# versions, said), and leaves another project's text alone.
TWO = '\\documentclass{article}\n\\begin{document}\nFirst paragraph words here.\n\nSecond paragraph words here.\n\\end{document}\n'
STORED = """async () => { const r = await new Promise((res) => { const q = indexedDB.open('galley'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('project'); g.onsuccess = () => res(g.result); }; }); return [r.name, new Map(r.files).get(r.main)]; }"""
def r4_tabs():
    from browser import saved as written, ready
    with sync_playwright() as p:
        browser, pa, errors = open_page(p)
        pa.evaluate('(t) => { window.rikuy.loadProject(new Map([["main.tex", t]]), "main.tex", "two", "Opened"); window.rikuy.persist(); }', TWO)
        written(pa)
        pb = pa.context.new_page()
        pb.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
        pb.goto('https://rikuy.test/'); ready(pb)
        pa.evaluate(SAID); pb.evaluate(SAID)
        click_text(pa, 'First paragraph', 5); pa.keyboard.type(' AAA'); written(pa)
        click_text(pb, 'Second paragraph', 6); pb.keyboard.type(' BBB'); written(pb)
        check('tabs: a save brings in what the other window saved, its own words kept', 'First AAA paragraph' in src(pb) and 'Second BBB paragraph' in src(pb), src(pb))
        check('tabs: and the copy kept has both', pa.evaluate(STORED)[1] == src(pb), pa.evaluate(STORED))
        check('tabs: it says so', any('Brought in what was typed in another tab' in x for x in pb.evaluate('() => window.rikuy.__said')), pb.evaluate('() => window.rikuy.__said'))
        pb.keyboard.type('X')
        check('tabs: the caret stays after the words typed there', 'Second BBBX paragraph' in src(pb), src(pb))
        written(pb)
        click_text(pa, 'Second', 0); pa.keyboard.type('CCC '); written(pa)
        check('tabs: and the other window, at its next save, brings those in', 'First AAA paragraph' in src(pa) and 'CCC Second BBBX paragraph' in src(pa), src(pa))
        # the same word changed in both: the window that saves last keeps its own, the other's goes
        # to the versions, and the user hears it
        pb.evaluate('() => window.rikuy.adoptOtherTab()')
        until(pb, '() => window.rikuy.files.get("main.tex").includes("CCC")')
        pa.evaluate(SAID); pb.evaluate(SAID)
        pa.evaluate("() => window.rikuy.commit([{ f: 'main.tex', s: window.rikuy.files.get('main.tex').indexOf('words here.\\n\\nCCC'), e: window.rikuy.files.get('main.tex').indexOf('words here.\\n\\nCCC') + 5, t: 'terms' }], null, 'type')")
        written(pa)
        pb.evaluate("() => window.rikuy.commit([{ f: 'main.tex', s: window.rikuy.files.get('main.tex').indexOf('words here.\\n\\nCCC'), e: window.rikuy.files.get('main.tex').indexOf('words here.\\n\\nCCC') + 5, t: 'items' }], null, 'type')")
        written(pb)
        has = pb.evaluate('async () => { for (const v of await window.rikuy.allSnaps()) { const f = new Map(await window.rikuy.versionFiles(v) || []); if (v.label === "From another tab" && (f.get("main.tex") || "").includes("AAA paragraph terms here")) return true; } return false; }')
        check('tabs: the same word changed in both: this window\'s is kept, the other\'s under Versions', 'AAA paragraph items here' in src(pb) and pa.evaluate(STORED)[1] == src(pb) and has, (src(pb), has))
        check('tabs: and it says so', any('changed the same words' in x for x in pb.evaluate('() => window.rikuy.__said')), pb.evaluate('() => window.rikuy.__said'))
        # another project in the other window: nothing of it comes in
        pa.evaluate("() => { window.rikuy.loadProject(new Map([['main.tex', '\\\\documentclass{article}\\n\\\\begin{document}\\nOther project.\\n\\\\end{document}\\n']]), 'main.tex', 'other', 'Opened'); window.rikuy.persist(); }")
        written(pa)
        pb.evaluate(SAID)
        click_text(pb, 'First', 0); pb.keyboard.type('Z'); written(pb)
        kept = pb.evaluate('async () => { for (const v of await window.rikuy.allSnaps()) { const f = new Map(await window.rikuy.versionFiles(v) || []); if (v.label === "From another tab" && v.name === "other" && (f.get("main.tex") || "").includes("Other project")) return true; } return false; }')
        # (the other window holds another document: "This document is open in another tab too" was
        # wrong there, and it came again at every save of either window)
        said = pb.evaluate('() => window.rikuy.__said')
        check('tabs: another document in the other window is named as such, and where both are kept', said == ['other is open in another tab. Each document is kept under its own name, in File, Recent.'], said)
        check('tabs: another project saved in the other window does not come in, and is kept under Versions', 'Other project' not in src(pb) and 'ZFirst' in src(pb) and pa.evaluate(STORED)[0] == 'two' and kept, (src(pb)[:120], pa.evaluate(STORED), kept))
        pa.evaluate("() => { const g = window.rikuy; g.files.set('main.tex', g.files.get('main.tex').replace('Other project.', 'Other project again.')); g.persist(); }")
        written(pa)
        pb.evaluate(SAID)
        click_text(pb, 'ZFirst', 1); pb.keyboard.type('Y'); written(pb)
        check('tabs: and said once, not again at every save', pb.evaluate('() => window.rikuy.__said') == [], pb.evaluate('() => window.rikuy.__said'))
        # (and kept once: that document's own newest version, written over at each save while it is
        # the newest, automatic, so the versions it makes later take its place. Every save of either
        # window added another named "From another tab" version of the other's document, never pruned)
        for k in range(3):
            pa.evaluate("(k) => { const g = window.rikuy; g.files.set('main.tex', g.files.get('main.tex').replace(/Other project[^.]*\\./, 'Other project round ' + k + '.')); g.persist(); }", k)
            written(pa)
            click_text(pb, 'ZYFirst', 1); pb.keyboard.type('W'); written(pb)
        others = pb.evaluate('async () => { const g = window.rikuy; g.snapList = null; const out = []; for (const v of await g.allSnaps()) if (v.name === "other" && v.label === "From another tab") { const f = new Map(await g.versionFiles(v) || []); out.push([v.named, (f.get("main.tex") || "").includes("Other project round 2.")]); } return out; }')
        check('tabs: the other window\'s document is kept once, its newest text, an automatic version', others == [[False, True]], others)
        # a stranger's archive dropped in the other window marks the project there: this window,
        # bringing its files in at a save, compiles restricted too (as adoptOtherTab does, V2)
        PAPER = '\\documentclass{article}\n\\usepackage{defs}\n\\begin{document}\nMine here.\n\\end{document}\n'
        pb.evaluate("(fs) => { window.rikuy.loadProject(new Map(fs), 'paper.tex', 'tabs2', 'Opened'); window.rikuy.persist(); }", [['paper.tex', PAPER], ['defs.sty', '\\ProvidesPackage{defs}\n']])
        written(pb)
        pa.goto('https://rikuy.test/'); ready(pa)
        pa.evaluate(STUB); pb.evaluate(STUB)
        z = io.BytesIO()
        with zipfile.ZipFile(z, 'w') as f: f.writestr('defs.sty', '\\ProvidesPackage{defs}\n\\immediate\\write18{echo pwned}\n')
        path = os.path.join(TMP, 'defs-r4.zip'); open(path, 'wb').write(z.getvalue())
        pa.set_input_files('#fileinput', path)
        pa.wait_for_function("() => (window.rikuy.files.get('defs.sty') || '').includes('write18')", timeout=10000)
        pa.evaluate('window.rikuy.persist()'); written(pa)
        click_text(pb, 'Mine here', 4); pb.keyboard.type(' too'); written(pb)
        until(pb, "() => (window.rikuy.files.get('defs.sty') || '').includes('write18')")
        f = pb.evaluate(FLAGS)
        check('tabs: a stranger\'s archive brought in from the other window at a save compiles restricted', 'Mine too here' in src(pb, 'paper.tex') and f['mark'] and f['mark']['allowed'] is False and f['se'] is False, f)
        # File, Rename in one window: the other, showing the document under its old name, wrote on
        # as another document (both names in Recent, the words of one never reaching the other);
        # it takes the new name at its next save, or when it is shown again
        pa.evaluate(SAID); pb.evaluate(SAID)
        ok = pa.evaluate('() => window.rikuy.runCommand("recent", { rename: "tabs2", to: "tabs3" })'); written(pa)
        click_text(pb, 'Mine too here', 0); pb.keyboard.type('Then '); written(pb)
        names = pb.evaluate('(async () => [...new Set((await window.rikuy.allSnaps()).map((v) => v.name))])()')
        check('tabs: renamed in one window, the other takes the new name at its save and keeps writing the one document', ok is True and pb.evaluate('window.rikuy.name') == 'tabs3'
              and pa.evaluate(STORED)[0] == 'tabs3' and 'Then Mine too here' in pa.evaluate("async () => { const r = await new Promise((res) => { const q = indexedDB.open('galley'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('project'); g.onsuccess = () => res(g.result); }; }); return new Map(r.files).get('paper.tex'); }")
              and 'tabs2' not in names and any('renamed tabs3' in x for x in pb.evaluate('() => window.rikuy.__said')), (pb.evaluate('window.rikuy.name'), pa.evaluate(STORED)[0], names))
        pa.evaluate('() => window.rikuy.adoptOtherTab()'); until(pa, "() => window.rikuy.files.get('paper.tex').includes('Then Mine')")
        pa.evaluate('() => window.rikuy.runCommand("recent", { rename: "tabs3", to: "tabs4" })'); written(pa)
        pb.evaluate('() => window.rikuy.adoptOtherTab()'); until(pb, "() => window.rikuy.name === 'tabs4'")
        check('tabs: and when it is shown again', pb.evaluate('window.rikuy.name') == 'tabs4' and pb.evaluate("document.getElementById('docname').textContent") == 'tabs4', pb.evaluate('window.rikuy.name'))
        # (review B1) a name Rename gave back, taken by a new document in the other window: that
        # document is another project, never merged over the renamed one, and kept under Versions
        THESIS = '\\documentclass{article}\n\\begin{document}\nChapter one.\n\nChapter two.\n\nChapter three.\n\\end{document}\n'
        pa.evaluate('(t) => { window.rikuy.loadProject(new Map([["main.tex", t]]), "main.tex", "Untitled", "Opened"); window.rikuy.persist(); }', THESIS); written(pa)
        pa.evaluate('() => window.rikuy.snapshot("x", { force: true })'); written(pa)
        pa.evaluate('() => window.rikuy.runCommand("recent", { rename: "Untitled", to: "Thesis" })'); written(pa)
        pb.evaluate("async () => { await window.rikuy.newFromText('\\\\documentclass{article}\\n\\\\begin{document}\\n\\nA shopping list.\\n\\n\\\\end{document}\\n', 'Untitled', 'New'); }")
        until(pb, "() => window.rikuy.name === 'Untitled' && window.rikuy.files.get('main.tex').includes('shopping')")
        click_text(pb, 'A shopping', 2); pb.keyboard.type('My '); written(pb)
        click_text(pa, 'Chapter three', 0); pa.keyboard.type('Then '); written(pa)
        thesis = src(pa)
        shop = pa.evaluate('async () => { for (const v of await window.rikuy.allSnaps()) { const f = new Map(await window.rikuy.versionFiles(v) || []); if (v.label === "From another tab" && (f.get("main.tex") || "").includes("My shopping")) return v.name; } return null; }')
        check('tabs: a new document under a name Rename gave back is never merged over the renamed one (B1)', 'Chapter one.' in thesis and 'Then Chapter three.' in thesis and 'shopping' not in thesis
              and pa.evaluate('window.rikuy.name') == 'Thesis' and pb.evaluate('window.rikuy.name') == 'Untitled' and 'shopping' in src(pb) and 'Chapter' not in src(pb) and shop == 'Untitled', (thesis[30:140], src(pb)[30:120], shop))
        # (review B2) Ctrl+Z right after a save brought the other window's words in: the person's
        # own typing goes, the other window's words stay, in both windows; Ctrl+Y puts it back
        pa.evaluate('(t) => { window.rikuy.loadProject(new Map([["main.tex", t]]), "main.tex", "undo1", "Opened"); window.rikuy.persist(); }', TWO); written(pa)
        pb.reload(); ready(pb); pb.evaluate(STUB)
        click_text(pa, 'First paragraph', 5); pa.keyboard.type(' AAA'); written(pa)
        click_text(pb, 'Second paragraph', 6); pb.keyboard.type(' BBB'); written(pb)
        both = 'First AAA paragraph' in src(pb) and 'Second BBB paragraph' in src(pb)
        pb.keyboard.press('Control+z'); settle(pb, 200)
        after = src(pb)
        written(pb)
        click_text(pa, 'Second', 0); pa.keyboard.type('Z'); written(pa)
        check('tabs: Ctrl+Z after a save that brought the other window\'s words in takes out one\'s own typing, theirs stay in both windows (B2)', both and 'First AAA paragraph' in after and 'Second paragraph words' in after
              and 'First AAA paragraph' in src(pa) and 'ZSecond paragraph words' in src(pa), (after[30:130], src(pa)[30:130]))
        pb.keyboard.press('Control+y'); settle(pb, 200)
        check('tabs: and Ctrl+Y puts one\'s typing back, beside them', 'First AAA paragraph' in src(pb) and 'Second BBB paragraph' in src(pb), src(pb)[30:130])
        # (review N2) a copy saved by a version before ids, open in two windows: their first saves
        # merge, and neither loses its own words (both windows' own copies written first, so
        # neither writes over the old copy as it reloads)
        written(pb); written(pa)
        pa.evaluate('''(t) => new Promise((ok) => { const q = indexedDB.open('galley'); q.onsuccess = () => { const x = q.result.transaction('kv', 'readwrite'); x.objectStore('kv').put({ name: 'old', main: 'main.tex', files: [['main.tex', t]], t: 1700000000000 }, 'project'); x.oncomplete = () => ok(true); }; })''', TWO)
        pa.reload(); ready(pa); pb.reload(); ready(pb)
        click_text(pa, 'First paragraph', 5); pa.keyboard.type(' AAA'); written(pa)
        click_text(pb, 'Second paragraph', 6); pb.keyboard.type(' BBB'); written(pb)
        click_text(pa, 'Second', 0); pa.keyboard.type('Z'); written(pa)
        check('tabs: a copy saved before ids, open in two windows: the first saves merge, no window loses its words (N2)', pa.evaluate('window.rikuy.name') == 'old' and 'First AAA paragraph' in src(pb)
              and 'First AAA paragraph' in src(pa) and 'ZSecond BBB paragraph' in src(pa), (src(pa)[30:130], src(pb)[30:130]))
        # (review N3) brought in when a window is shown again: what the toast says Ctrl+Z does is
        # what it does (one's own typing goes, the other window's words stay)
        written(pb)
        click_text(pb, 'First AAA', 0); pb.keyboard.type('Q'); written(pb)
        click_text(pa, 'ZSecond', 0); pa.keyboard.type('R'); written(pa)
        pb.evaluate(SAID)
        pb.evaluate('() => window.rikuy.adoptOtherTab()'); until(pb, "() => window.rikuy.files.get('main.tex').includes('RZSecond')")
        said = ' '.join(pb.evaluate('() => window.rikuy.__said'))
        pb.keyboard.press('Control+z'); settle(pb, 200)
        check('tabs: a window shown again says Ctrl+Z undoes one\'s own typing, and it does: the other window\'s words stay (N3)', 'your own typing' in said and 'undoes it' not in said
              and 'QFirst' not in src(pb) and 'RZSecond' in src(pb), (said, src(pb)[30:130]))
        # (review V2-C) one window saves forty times; the other, saving unfocused (a script's edit,
        # an agent's), still merges, and nothing goes to Versions
        written(pb)
        pa.evaluate('() => window.rikuy.adoptOtherTab()'); written(pa)
        FROM = 'async () => (await window.rikuy.allSnaps()).filter((v) => v.label === "From another tab").length'
        n0 = pa.evaluate(FROM)
        pb.evaluate('''async () => { const g = window.rikuy; for (let i = 0; i < 40; i++) { const t = g.files.get('main.tex'), at = t.indexOf('\\\\end{document}'); g.closeGroup(); g.commit([{ f: 'main.tex', s: at, e: at, t: 'w' + i + ' ' }], null, 'api'); g.closeGroup(); g.persist(); await new Promise((r) => setTimeout(r, 25)); } }''')
        written(pb)
        click_text(pa, 'First', 0); pa.keyboard.type('N'); written(pa)
        click_text(pb, 'w39', 0); pb.keyboard.type('M'); written(pb)
        check('tabs: after forty saves in one window the other, saving unfocused, still merges; nothing to Versions (V2-C)', 'w39' in src(pa) and 'NQ' not in src(pa) and 'NFirst' in src(pa) and 'NFirst' in src(pb) and 'Mw39' in src(pb)
              and pa.evaluate(FROM) == n0, (src(pa)[30:100], src(pb)[30:100], n0, pa.evaluate(FROM)))
        # (review V2-D) File, Rename landing inside a save that brings the other window's words in:
        # those words are taken all the same, and stay in both windows
        # (the other window closed once its last save, the one its merge set going, is written)
        until(pb, '() => !window.rikuy.unsaved'); written(pb); pb.close()
        pa.evaluate('(t) => { window.rikuy.loadProject(new Map([["main.tex", t]]), "main.tex", "race1", "Opened"); window.rikuy.persist(); }', TWO); written(pa)
        pb = pa.context.new_page()
        pb.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
        pb.goto('https://rikuy.test/'); ready(pb); pb.evaluate(STUB)
        click_text(pa, 'First paragraph', 5); pa.keyboard.type(' AAA'); written(pa)
        pb.evaluate("() => { const g = window.rikuy, f = g.freshMark; g.freshMark = async function (...a) { g.freshMark = f; await g.runCommand('recent', { rename: 'race1', to: 'race2' }); return f.apply(this, a); }; }")
        click_text(pb, 'Second paragraph', 6); pb.keyboard.type(' BBB'); written(pb)
        click_text(pa, 'Second', 0); pa.keyboard.type('Z'); written(pa)
        check('tabs: a Rename inside a save that brings the other window\'s words in loses none of them (V2-D)', pb.evaluate('window.rikuy.name') == 'race2' and 'First AAA paragraph' in src(pb)
              and 'First AAA paragraph' in src(pa) and 'ZSecond BBB paragraph' in src(pa), (pb.evaluate('window.rikuy.name'), src(pa)[30:130], src(pb)[30:130]))
        # (review V4-B) a document with no blank lines; one window wraps two lines in center and
        # changes a word of the first and of two lines far off, the other changes the same word: the
        # conflict takes the lines up to the other half of the wrap, not the whole file, the far
        # lines stay, and each window is told what happened (the one whose words went: where they are)
        WL = ['Line %d with some words.' % i for i in range(12)]
        WDOC = lambda ls: '\\documentclass{article}\n\\begin{document}\n' + '\n'.join(ls) + '\n\\end{document}\n'
        wa = list(WL); wa[5] = wa[5].replace('words', 'WORDS'); wa[0] = wa[0].replace('with', 'WITH'); wa[11] = wa[11].replace('with', 'WITH'); wa.insert(5, '\\begin{center}'); wa.insert(8, '\\end{center}')
        wb = list(WL); wb[5] = wb[5].replace('words', 'terms'); wb[9] = wb[9].replace('some', 'many')
        until(pb, '() => !window.rikuy.unsaved'); written(pb); pb.close()
        pa.evaluate('(t) => { window.rikuy.loadProject(new Map([["main.tex", t]]), "main.tex", "wide1", "Opened"); window.rikuy.persist(); }', WDOC(WL)); written(pa)
        pb = pa.context.new_page()
        pb.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
        pb.goto('https://rikuy.test/'); ready(pb); pb.evaluate(STUB)
        WHOLE = "(t) => { const g = window.rikuy, s = g.files.get('main.tex'); g.closeGroup(); g.commit([{ f: 'main.tex', s: 0, e: s.length, t }], null, 'type'); g.closeGroup(); }"
        pa.evaluate(WHOLE, WDOC(wa)); written(pa)
        pa.evaluate(SAID); pb.evaluate(SAID)
        pb.evaluate(WHOLE, WDOC(wb)); written(pb)
        said_b = ' '.join(pb.evaluate('() => window.rikuy.__said'))
        click_text(pa, 'Line 3', 0); pa.keyboard.type('Z'); written(pa)
        said_a = ' '.join(pa.evaluate('() => window.rikuy.__said'))
        tb, ta = src(pb), src(pa)
        check('tabs: a conflict that would split a wrap takes the lines up to its other half, the far lines of the other window stay (V4-B)', 'Line 0 WITH' in tb and 'Line 11 WITH' in tb and 'some terms' in tb and 'center' not in tb and 'many words' in tb, tb[40:400])
        check('tabs: the window that kept its words says how far; the other, whose words went, is told where they are (V4-B)', 'same words' in said_b and 'other half' in said_b and 'that tab kept its own' in said_a and 'From another tab' in said_a
              and 'Line 0 WITH' in ta and 'ZLine 3' in ta and 'center' not in ta, (said_b[:300], said_a[:300], ta[40:200]))
        check('tabs: no page errors', not errors, errors[:3])
        browser.close()


def reopen():
    """A .tex opened again from the computer after editing it here (as a Word user opens a document
    again from File, Open): the edits stay. The same file goes back to the document as it is, with
    its edits, as Word goes to a document already open; a file of that name with other text opens
    beside it under a name of its own. It was read in over the edits, and "Opened notes.tex" said
    nothing of them (only a version under Review held them)."""
    path = os.path.join(TMP, 'notes.tex')
    first = '\\documentclass{article}\n\\begin{document}\nThe Solow model in one line.\n\\end{document}\n'
    with open(path, 'w') as f: f.write(first)
    LAST = "(n) => (async () => { const g = window.rikuy, v = (await g.allSnaps()).find((x) => x.name === n); const f = v && await g.versionFiles(v); return f ? Object.fromEntries(f) : null; })()"
    with sync_playwright() as p:
        browser, page, errors = open_page(p)
        page.evaluate(SAID)
        page.set_input_files('#fileinput', path)
        page.wait_for_function("window.rikuy.name === 'notes'", timeout=10000)
        settle(page, 300)
        click_text(page, 'The Solow model', 4)
        page.keyboard.type('EDITED ')
        settle(page, 400)
        edited = src(page, 'notes.tex')
        check('reopen: typed into the opened notes.tex', 'The EDITED Solow' in edited, edited)
        page.evaluate(SAID)
        page.set_input_files('#fileinput', path)
        until(page, '() => window.rikuy.__said.length > 0')
        said = page.evaluate('window.rikuy.__said.join(" | ")')
        check('reopen: the same file opened again leaves the document with its edits, and says so',
              page.evaluate('window.rikuy.name') == 'notes' and src(page, 'notes.tex') == edited and 'open already' in said, (page.evaluate('window.rikuy.name'), said))
        check('reopen: one undo still takes back the typing', page.evaluate('window.rikuy.hist.length') > 0)
        # the file changed on the computer meanwhile: both stay, under two names
        with open(path, 'w') as f: f.write(first.replace('in one line', 'in two lines'))
        page.evaluate(SAID)
        page.set_input_files('#fileinput', path)
        until(page, '() => window.rikuy.__said.length > 0')
        said = page.evaluate('window.rikuy.__said.join(" | ")')
        name = page.evaluate('window.rikuy.name')
        kept = page.evaluate(LAST, 'notes')
        check('reopen: a changed file of that name opens beside it, under a name of its own', name != 'notes' and 'in two lines' in (src(page, 'notes.tex') or '') and name in said, (name, said))
        check('reopen: the document with the edits keeps its name and its text', kept is not None and kept.get('notes.tex') == edited, kept)
        # a .bib under the name of the project's own: replaced, as an upload to Overleaf replaces it,
        # and the message says so with Undo (it said "refs.bib replaced." alone)
        page.evaluate("(t) => { const g = window.rikuy; g.files.set('refs.bib', t); g.persist(); }", '@book{solow, title={Growth}, year={1956}}\n')
        bib = os.path.join(TMP, 'refs.bib')
        with open(bib, 'w') as f: f.write('@book{romer, title={Advanced Macroeconomics}, year={2018}}\n')
        page.set_input_files('#fileinput', bib)
        until(page, "() => (window.rikuy.files.get('refs.bib') || '').includes('romer')")
        settle(page, 300)
        btn = page.locator('#toast button', has_text='Undo')
        said = page.inner_text('#toast')
        check('reopen: a .bib over the project\'s own says it replaced it, with Undo', 'replaced' in said and btn.count() == 1, said)
        if btn.count():
            btn.click(); settle(page, 300)
        check('reopen: Undo in the message puts the project\'s .bib back', 'solow' in (src(page, 'refs.bib') or '') and 'romer' not in (src(page, 'refs.bib') or ''), src(page, 'refs.bib'))
        # a figure drawn again on the computer, opened with its .tex: never "open already" with the old
        # figure kept; the files open beside the edited document (review of R6, #1)
        import struct, zlib
        def png(w, rgb):
            ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
            raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(w))
            return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, w, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
        plot, fig = os.path.join(TMP, 'plot.tex'), os.path.join(TMP, 'fig.png')
        with open(plot, 'w') as f: f.write('\\documentclass{article}\n\\usepackage{graphicx}\n\\begin{document}\nA plot below.\n\n\\includegraphics{fig.png}\n\\end{document}\n')
        with open(fig, 'wb') as f: f.write(png(2, (200, 0, 0)))
        page.set_input_files('#fileinput', [plot, fig])
        page.wait_for_function("window.rikuy.name === 'plot'", timeout=10000); settle(page, 300)
        click_text(page, 'A plot below.', 1); page.keyboard.type('EDIT '); settle(page, 400)
        new_fig = png(40, (0, 0, 200))
        with open(fig, 'wb') as f: f.write(new_fig)
        page.evaluate(SAID)
        page.set_input_files('#fileinput', [plot, fig])
        until(page, '() => window.rikuy.__said.length > 0')
        said = page.evaluate('window.rikuy.__said.join(" | ")')
        size = page.evaluate("() => (window.rikuy.assetBlobs.get('fig.png') || {}).size")
        check('reopen: a figure drawn again and opened with its .tex comes in (beside the edited document), never "open already" with the old one',
              'open already' not in said and size == len(new_fig) and page.evaluate('window.rikuy.name') != 'plot', (said, size, len(new_fig), page.evaluate('window.rikuy.name')))
        # a document of File, Recent whose file is opened again, unchanged: that document with its
        # edits, as Recent opens it, not a copy without them (review of R6, #2)
        memo = os.path.join(TMP, 'memo.tex')
        with open(memo, 'w') as f: f.write('\\documentclass{article}\n\\begin{document}\nMemo words.\n\\end{document}\n')
        page.set_input_files('#fileinput', memo)
        page.wait_for_function("window.rikuy.name === 'memo'", timeout=10000); settle(page, 300)
        click_text(page, 'Memo words.', 5); page.keyboard.type('KEPT '); settle(page, 400)
        page.evaluate('() => window.rikuy.runCommand("new-document")'); settle(page, 900)
        page.evaluate(SAID)
        page.set_input_files('#fileinput', memo)
        until(page, '() => window.rikuy.__said.some((x) => /open already|Opened/.test(x))')
        said = page.evaluate('window.rikuy.__said.join(" | ")')
        check('reopen: the unchanged file of a document in File, Recent opens that document, with its edits',
              page.evaluate('window.rikuy.name') == 'memo' and 'Memo KEPT words.' in src(page, 'memo.tex') and 'open already' in said, (page.evaluate('window.rikuy.name'), said))
        check('reopen: no page errors', not errors, errors[:3])
        browser.close()


def recent_tabs():
    """One document in two windows, one of which went to another document and came back by File,
    Recent: the two still go on as one document, each save taking in the other's words. It came back
    under a new id, so from then on each window filed the other's words away as a named version at
    every save, and the two texts drifted apart."""
    from browser import saved as written, ready
    DOC = '\\documentclass{article}\n\\begin{document}\nFirst paragraph here.\n\nSecond paragraph here.\n\\end{document}\n'
    with sync_playwright() as p:
        browser, pa, errors = open_page(p)
        pa.evaluate('(t) => { window.rikuy.loadProject(new Map([["main.tex", t]]), "main.tex", "X", "Opened"); window.rikuy.persist(); }', DOC)
        written(pa)
        pb = pa.context.new_page()
        pb.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
        pb.goto('https://rikuy.test/'); ready(pb)
        click_text(pb, 'Second', 0); pb.keyboard.type('B0 '); written(pb)
        pa.evaluate('() => window.rikuy.runCommand("new-template", "letter")'); settle(pa, 900); written(pa)
        click_text(pb, 'Second', 0); pb.keyboard.type('B1 '); written(pb)
        pa.evaluate('() => window.rikuy.runCommand("recent", { open: "X" })'); settle(pa, 900)
        check('recent tabs: back by File, Recent, the document as the other window saved it last', 'B0 B1 Second' in src(pa), src(pa))
        for k in range(2):
            click_text(pa, 'First', 0); pa.keyboard.type('A%d ' % k); written(pa)
            click_text(pb, 'Second', 0); pb.keyboard.type('B%d ' % (k + 2)); written(pb)
        written(pa)
        n = pb.evaluate('async () => { const g = window.rikuy; g.snapList = null; return (await g.allSnaps()).filter((v) => v.name === "X" && v.label === "From another tab" && v.named).length; }')
        # (the one automatic version, X as the other window had it while this one held the letter, may be there)
        check('recent tabs: each save takes in the other window\'s words, none filed away as a version', 'A0 A1 First' in src(pb) and 'B0 B1 B2 B3 Second' in src(pb) and n == 0, (src(pb), n))
        check('recent tabs: no page errors', not errors, errors[:3])
        browser.close()


def ids():
    """A document is its project id, never its name (review of R6, V1 and V2). Window A's thesis,
    named Untitled, open in B too; A renames it Thesis (B, which saved nothing since, still calls it
    Untitled), then makes a new document, which takes the free name Untitled, and types a shopping
    list. Two windows: B shown again (adoptOtherTab) took the shopping list over its thesis, the
    name being the same. Three windows: C opening "Untitled" from File, Recent got the shopping
    list's text under the thesis's id, and B's next save merged it over the thesis."""
    from browser import saved as written, ready
    THESIS = '\\documentclass{article}\n\\begin{document}\nThesis chapter one.\n\nThesis chapter two.\n\\end{document}\n'
    def start(p):
        browser, pa, errors = open_page(p)
        pa.evaluate('(t) => { window.rikuy.loadProject(new Map([["main.tex", t]]), "main.tex", "Untitled", "Opened"); window.rikuy.persist(); }', THESIS)
        written(pa)
        pb = pa.context.new_page(); pb.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
        pb.goto('https://rikuy.test/'); ready(pb)
        p1 = pb.evaluate('window.rikuy.projectId()')
        check('ids: two windows on the thesis share its id', pa.evaluate('window.rikuy.projectId()') == p1 and 'Thesis chapter one' in src(pb))
        return browser, pa, pb, errors, p1
    def shopping(pa, p1):
        pa.evaluate('() => window.rikuy.runCommand("recent", { rename: "Untitled", to: "Thesis" })'); settle(pa, 600); written(pa)
        pa.evaluate('() => window.rikuy.runCommand("new-document")'); settle(pa, 900)
        name = pa.evaluate('window.rikuy.name')
        pa.keyboard.type('My shopping list.'); written(pa)
        check('ids: the new document took the free name Untitled, under another id', name == 'Untitled' and pa.evaluate('window.rikuy.projectId()') != p1, (name,))
    with sync_playwright() as p:
        # two windows: B shown again takes in nothing of another document of its name
        browser, pa, pb, errors, p1 = start(p)
        shopping(pa, p1)
        pb.evaluate('() => window.rikuy.adoptOtherTab()'); settle(pb, 400)
        check('ids, two windows: B, shown again, keeps its thesis: another document of the same name is not taken in', 'Thesis chapter one' in src(pb) and 'shopping' not in src(pb) and pb.evaluate('window.rikuy.projectId()') == p1, src(pb)[:160])
        check('ids, two windows: no page errors', not errors, errors[:3])
        browser.close()
    with sync_playwright() as p:
        # three windows: B types; C opens Untitled from Recent; C and B type again
        browser, pa, pb, errors, p1 = start(p)
        pc = pa.context.new_page(); pc.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
        pc.goto('https://rikuy.test/'); ready(pc)
        pc.evaluate('() => window.rikuy.runCommand("new-template", "letter")'); settle(pc, 900); written(pc)
        shopping(pa, p1)
        click_text(pb, 'Thesis chapter two', 0); pb.keyboard.type('B1 '); written(pb)
        pc.evaluate('() => window.rikuy.runCommand("recent", { open: "Untitled" })'); settle(pc, 900)
        ctext, cpid = src(pc), pc.evaluate('window.rikuy.projectId()')
        check('ids, three windows: C opens a document of File, Recent under that document\'s own id', ('shopping' in ctext and 'Thesis chapter' not in ctext and cpid != p1) or ('Thesis chapter' in ctext and 'shopping' not in ctext and cpid == p1), (ctext[:120], cpid == p1))
        click_text(pc, 'My shopping' if 'shopping' in ctext else 'Thesis chapter one', 0); pc.keyboard.type('C1 '); written(pc)
        click_text(pb, 'B1 Thesis', 0); pb.keyboard.type('B2 '); written(pb)
        check('ids, three windows: B\'s next save keeps the thesis, nothing of the shopping list merged in', 'shopping' not in src(pb) and 'Thesis chapter one' in src(pb) and 'B2 B1 Thesis chapter two' in src(pb), src(pb)[:200])
        n = pb.evaluate('async () => { const g = window.rikuy; g.snapList = null; return (await g.allSnaps()).filter((v) => v.pid).length; }')
        check('ids: versions carry their document\'s id', n > 0, n)
        check('ids, three windows: no page errors', not errors, errors[:3])
        browser.close()
    DOCS = "async () => { const g = window.rikuy; g.snapList = null; return g.recentDocs(await g.allSnaps()).map((v) => [v.name, v.pid]); }"
    with sync_playwright() as p:
        # the sample is a new document at each load (verification 2, V3): a newcomer types into it and
        # names it My paper; after Load the sample, Recent hid My paper (both had the id "sample"),
        # and removing the new sample from Recent took My paper's versions with it
        browser, page, errors = open_page(p)
        click_text(page, 'Rikuy', 2); page.keyboard.type('Mine '); written(page)
        page.evaluate('() => window.rikuy.runCommand("recent", { rename: "Editing in Print", to: "My paper" })'); settle(page, 600); written(page)
        mine = page.evaluate('window.rikuy.projectId()')
        page.evaluate('() => window.rikuy.doReset()'); settle(page, 900); written(page)
        check('ids, sample: Load the sample is a new document, My paper in File, Recent', page.evaluate('window.rikuy.projectId()') != mine and ['My paper', mine] in page.evaluate(DOCS), page.evaluate(DOCS))
        page.evaluate('() => window.rikuy.runCommand("new-document")'); settle(page, 900); written(page)
        docs = page.evaluate(DOCS)
        sample = [d for d in docs if d[0] == 'Editing in Print']
        if sample:
            page.evaluate('(pid) => window.rikuy.runCommand("recent", { remove: "Editing in Print", pid })', sample[0][1]); settle(page, 300)
            page.click('#toast button'); settle(page, 800)
        n = page.evaluate('(pid) => (async () => { const g = window.rikuy; g.snapList = null; return (await g.allSnaps()).filter((v) => v.pid === pid).length; })()', mine)
        check('ids, sample: removing the sample from Recent leaves My paper and its versions', n > 0 and ['My paper', mine] in page.evaluate(DOCS), (n, page.evaluate(DOCS)))
        # a picture in the edited sample, then Load the sample again: the new copy takes a name of its
        # own, "Editing in Print (2)", so the first copy's picture, kept under its name, stays its own
        # (the second copy took the name, and its switch wrote over the first's pictures)
        page.evaluate('() => window.rikuy.doReset()'); settle(page, 900); written(page)
        click_text(page, 'Rikuy', 2); page.keyboard.type('Pic '); written(page)
        first = page.evaluate('window.rikuy.projectId()')
        page.evaluate("(b) => { const g = window.rikuy; g.addAsset('fig.png', new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: 'image/png' })); g.binaryDirty = true; g.persist(); }", __import__('base64').b64encode(PNG).decode())
        written(page)
        page.evaluate('() => window.rikuy.doReset()'); settle(page, 900); written(page)
        name2 = page.evaluate('window.rikuy.name')
        page.evaluate('() => window.rikuy.runCommand("new-document")'); settle(page, 900); written(page)
        page.evaluate('(pid) => window.rikuy.runCommand("recent", { open: "Editing in Print", pid })', first); settle(page, 900)
        check('ids, sample: Load the sample again names the new copy Editing in Print (2); the first keeps its name and its picture',
              name2 == 'Editing in Print (2)' and page.evaluate('window.rikuy.projectId()') == first and page.evaluate("window.rikuy.assetBlobs.has('fig.png')"),
              (name2, page.evaluate('window.rikuy.name'), page.evaluate("[...window.rikuy.assetBlobs.keys()]")))
        check('ids, sample: no page errors', not errors, errors[:3])
        browser.close()
    with sync_playwright() as p:
        # a stale name (verification 2): A renames the thesis to Thesis while B, idle, still calls it
        # Untitled; A's New takes the freed name Untitled. B learns the rename before it writes under
        # the old name: its thesis, with its figure, stays Thesis, and the new Untitled has no figure
        browser, pa, pb, errors, p1 = start(p)
        pa.evaluate("(b) => { const g = window.rikuy; g.addAsset('fig.png', new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: 'image/png' })); g.binaryDirty = true; g.persist(); }", __import__('base64').b64encode(PNG).decode())
        written(pa)
        pb.reload(); ready(pb)
        check('ids, stale name: B holds the thesis with its figure', pb.evaluate("window.rikuy.assetBlobs.has('fig.png')") and pb.evaluate('window.rikuy.projectId()') == p1)
        shopping(pa, p1)
        # (both windows then go to other documents, each switch keeping its pictures under its name)
        click_text(pb, 'Thesis chapter two', 0); pb.keyboard.type('B1 '); written(pb)
        pb.evaluate('() => window.rikuy.runCommand("new-document")'); settle(pb, 900); written(pb)
        pa.evaluate('() => window.rikuy.runCommand("new-template", "letter")'); settle(pa, 900); written(pa)
        docs = pb.evaluate(DOCS)
        check('ids, stale name: the thesis is in Recent under its new name only, Thesis (or a free one), never the other document\'s Untitled',
              any(d[1] == p1 and d[0].startswith('Thesis') for d in docs) and not any(d[1] == p1 and d[0] == 'Untitled' for d in docs), docs)
        thesis = [d for d in docs if d[1] == p1]
        if thesis:
            pb.evaluate('([n, pid]) => window.rikuy.runCommand("recent", { open: n, pid })', thesis[0]); settle(pb, 900)
        check('ids, stale name: the thesis opens with its figure', pb.evaluate('window.rikuy.projectId()') == p1 and pb.evaluate("window.rikuy.assetBlobs.has('fig.png')") and 'Thesis chapter one' in src(pb), (pb.evaluate('window.rikuy.name'), pb.evaluate("[...window.rikuy.assetBlobs.keys()]")))
        check('ids, stale name: no page errors', not errors, errors[:3])
        browser.close()


if sys.argv[1:] == ['cross']:
    try: cross_files()
    except Exception as e:
        traceback.print_exc()
        check('the run reaches its end', False, e)
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)

if sys.argv[1:] == ['r4tabs']:
    try: r4_tabs()
    except Exception as e:
        traceback.print_exc()
        check('the run reaches its end', False, e)
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)

if sys.argv[1:] == ['recent_tabs']:
    try: recent_tabs()
    except Exception as e:
        traceback.print_exc()
        check('the run reaches its end', False, e)
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)

if sys.argv[1:] == ['ids']:
    try: ids()
    except Exception as e:
        traceback.print_exc()
        check('the run reaches its end', False, e)
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)

if sys.argv[1:] == ['reopen']:
    try: reopen()
    except Exception as e:
        traceback.print_exc()
        check('the run reaches its end', False, e)
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)

if sys.argv[1:] == ['marks']:
    try: marks()
    except Exception as e:
        traceback.print_exc()
        check('the run reaches its end', False, e)
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)

try:
    with sync_playwright() as p:
        browser, page, errors = open_page(p)
        # an EPS figure was greyed out in the Open dialog, though the PDF draws it
        check('the Open dialog offers EPS figures', '.eps' in page.get_attribute('#fileinput', 'accept').split(','))
        page.set_input_files('#fileinput', zpath)
        page.wait_for_function("window.rikuy.main === 'main.tex' && window.rikuy.files.has('sec/intro.tex')", timeout=10000)
        settle(page, 600)
        check('latin-1 file decodes', '\u00fc' in src(page), src(page)[:120])
        # a .zip is content from someone else, like a share link: it compiles with restricted
        # shell escape (the worker runs only TeX Live's safe programs) until the owner allows more
        job = page.evaluate("""async () => {
          const g = window.rikuy, e = g.texEngine();
          let job = null;
          e.compile = async (o) => { job = { shellEscape: o.shellEscape, untrusted: o.untrusted }; return { id: o.project, log: '', runs: [], missing: [], pdf: null, engineLabel: 'pdfLaTeX' }; };
          await g.compilePdf();
          return job;
        }""")
        check('a project opened from a .zip compiles with restricted shell escape', job and job.get('shellEscape') is False and job.get('untrusted') is True, job)
        page.evaluate('() => window.rikuy.allowShellHere()')
        job = page.evaluate("""async () => {
          const g = window.rikuy, e = g.texEngine();
          let job = null;
          e.compile = async (o) => { job = { shellEscape: o.shellEscape, untrusted: o.untrusted }; return { id: o.project, log: '', runs: [], missing: [], pdf: null, engineLabel: 'pdfLaTeX' }; };
          await g.compilePdf();
          return job;
        }""")
        check('allowing it lifts the restriction for the .zip project', job and job.get('shellEscape') is True and job.get('untrusted') is False, job)
        out = saved(page)
        for n, b in files.items():
            rel = n[len('paper/'):]
            check('untouched %s saves byte-identical' % rel, out.get(rel) == b, (len(out.get(rel) or b''), len(b)))
        check('no extra files appear', set(out) == {n[len('paper/'):] for n in files}, sorted(out))
        check('save clears the unsaved marker', not page.evaluate("document.body.classList.contains('zip-dirty')"))
        # edit main.tex on the page
        click_text(page, 'Hannover', 8)
        page.keyboard.type(' und Oxford')
        settle(page, 400)
        check('edit marks the zip as out of date', page.evaluate("document.body.classList.contains('zip-dirty')"))
        out2 = saved(page)
        want = main.replace('Hannover', 'Hannover und Oxford').encode('latin-1')
        check('edited file keeps its Latin-1 encoding and CRLF', out2['main.tex'] == want, out2['main.tex'][:120])
        check('other files still identical after an edit', all(out2[n[len('paper/'):]] == b for n, b in files.items() if not n.endswith('main.tex')))
        # reload: text and binary files come back from this browser
        settle(page, 1200)
        page.reload()
        page.wait_for_function('window.rikuy && document.getElementById("boot").hidden', timeout=20000)
        settle(page, 500)
        check('project survives a reload', 'und Oxford' in src(page) and page.evaluate("window.rikuy.extra.has('data.csv') && window.rikuy.assetBlobs.has('fig.png')"))
        check('image still shows after reload', page.evaluate("[...document.querySelectorAll('#pages img')].some(i => i.complete && i.naturalWidth > 0)"))
        out3 = saved(page)
        check('after reload, untouched files still byte-identical', all(out3[n[len('paper/'):]] == b for n, b in files.items() if not n.endswith('main.tex')), sorted(out3))
        check('after reload, edited file identical to before', out3['main.tex'] == want)
        # a zip whose maker wrote names that leave the folder: JSZip resolves ../ itself; names
        # with backslashes pass it, and those that climb out are left out and named
        hpath = os.path.join(TMP, 'hostile.zip')
        with zipfile.ZipFile(hpath, 'w') as z:
            z.writestr('main.tex', '\\documentclass{article}\n\\begin{document}\nSafe.\n\\end{document}\n')
            z.writestr('../escape.tex', 'x')
            z.writestr('sub\\..\\..\\evil.tex', 'x')
            z.writestr('/abs/inside.tex', 'kept, as abs/inside.tex')
            z.writestr('win\\path.tex', 'kept, as win/path.tex')
        page.set_input_files('#fileinput', hpath)
        page.wait_for_function("window.rikuy.name === 'hostile'", timeout=10000)
        settle(page, 300)
        names = sorted(page.evaluate('[...window.rikuy.files.keys(), ...window.rikuy.extra.keys()]'))
        check('no name from a zip leaves the project', names == ['abs/inside.tex', 'escape.tex', 'main.tex', 'win/path.tex'], names)
        check('and the user is told what was left out', 'Left out 1 file' in page.inner_text('#toast'), page.inner_text('#toast')[:160])
        # (in File, Recent, where a Word user looks for it, in a sentence of its own: "proj is kept under
        # Review, Versions" began a sentence with a small letter and sent them to Review)
        check('and where the project open before is kept', 'The document you had, proj, is in File, Recent.' in page.inner_text('#toast'), page.inner_text('#toast')[:200])
        print('errors:', errors[:5])
        check('no page errors', not errors, errors[:5])
        browser.close()

    # files someone who has never seen LaTeX drops on the page: each is opened, or refused in
    # words that say what to do, and none becomes a page of noise or vanishes into the project
    with sync_playwright() as p:
        browser, page, errors = open_page(p)
        DROP = """(files) => { const dt = new DataTransfer();
          for (const [name, b64] of files) dt.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], name));
          document.getElementById('desk').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); }"""
        b64 = lambda b: __import__('base64').b64encode(b).decode()
        sample = page.evaluate('window.rikuy.files.get("main.tex")')

        def drop(*fs):
            page.evaluate('document.getElementById("toast").hidden = true')
            page.evaluate(DROP, [[n, b64(b)] for n, b in fs])
            until(page, "() => { const t = document.getElementById('toast'); return !!t && t.checkVisibility(); }", timeout=4000)
            return page.inner_text('#toast')

        def untouched():
            return page.evaluate('window.rikuy.main') == 'main.tex' and page.evaluate('window.rikuy.files.get("main.tex")') == sample and page.evaluate('[...window.rikuy.extra.keys()]') == []

        empty = io.BytesIO()
        zipfile.ZipFile(empty, 'w').close()
        toast = drop(('broken.zip', b'this is no archive'))
        check('a .zip that is none is refused by its name, not with "choose .zip files"', 'broken.zip is not a .zip file' in toast and 'Choose' not in toast and untouched(), toast)
        toast = drop(('none.zip', empty.getvalue()))
        check('an empty .zip is said to be empty', 'none.zip has no files in it' in toast and untouched(), toast)
        toast = drop(('picture.tex', PNG * 20))
        check('a picture named .tex is refused, not opened as a page of noise', 'picture.tex was not opened' in toast and 'not text' in toast and untouched(), toast)
        toast = drop(('old.doc', b'\xd0\xcf\x11\xe0' + b'\0' * 64))
        check('a .doc is refused with the way to a .docx, not added silently', 'old.doc was not opened' in toast and 'Save As' in toast and '.docx' in toast and untouched(), toast)
        toast = drop(('notes.rtf', b'{\\rtf1 hi}'), ('more.bib', b'@misc{x, title={X}}\n'))
        check('beside a file that opens, the refused one is still named', 'Added more.bib' in toast and 'notes.rtf was not opened' in toast and page.evaluate('window.rikuy.files.has("more.bib")'), toast)
        toast = drop(('paper.pdf', b'%PDF-1.4\n%%EOF\n'))
        check('a PDF dropped alone joins as a figure, placed in the text, and the message says it cannot be edited', 'as a figure' in toast and 'cannot be opened for editing' in toast and '\\includegraphics[width=0.8\\linewidth]{paper.pdf}' in page.evaluate('window.rikuy.files.get("main.tex")'), toast)
        page.keyboard.press('Control+z'); settle(page, 200)
        # a picture's name comes from outside: in the source it is letters, digits, dot, dash and
        # underscore, and the figure goes after the heading it was dropped on, not into its braces
        before = page.evaluate('window.rikuy.files.get("main.tex")')
        xy = page.evaluate('(() => { const s = [...document.querySelectorAll("#pages span.t")].find((s) => s.textContent.includes("How to use it")); s.scrollIntoView({ block: "center" }); const r = s.getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; })()')
        page.evaluate("""([name, b, x, y]) => { const dt = new DataTransfer(); dt.items.add(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], name));
          document.elementFromPoint(x, y).dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y })); }""", ['my plot} \\end{document} %50 (v2).PNG', b64(PNG), xy[0], xy[1]])
        page.wait_for_function('window.rikuy.files.get("main.tex").includes("includegraphics")', timeout=5000)
        after = page.evaluate('window.rikuy.files.get("main.tex")')
        # (the opening document's own graph keeps its picture among them: graphs/saving.pgf)
        names = [n for n in page.evaluate('[...window.rikuy.assetBlobs.keys()]') if n not in ('paper.pdf',) and not n.startswith('graphs/')]
        import re as _re
        check('a dropped picture is kept under a name of letters, digits, dot, dash and underscore', len(names) == 1 and _re.fullmatch(r'[A-Za-z0-9_-]+\.png', names[0]), names)
        check('and placed after the heading it was dropped on, under that name', names and '\\section{How to use it}\n\n\\begin{center}\n\\includegraphics[width=0.8\\linewidth]{%s}\n\\end{center}\n' % names[0] in after and after.count('\\end{document}') == 1 and after.count('%50') == 0, after[after.find('\\section{How'):][:200])
        page.keyboard.press('Control+z'); settle(page, 200)
        check('one undo takes it out of the text again', page.evaluate('window.rikuy.files.get("main.tex")') == before)
        toast = drop(('art.svg', b'<svg xmlns="http://www.w3.org/2000/svg"/>'))
        check('a picture TeX cannot include as it is (SVG) joins the project and is not written into the text', 'Added art.svg' in toast and 'placed' not in toast and page.evaluate('window.rikuy.files.get("main.tex")') == before, toast)
        # two pictures whose names come to the same safe name, and one that comes to the name of a
        # picture the project has: each keeps a name of its own, and no bytes are replaced
        BYTES = '(n) => window.rikuy.assetBlobs.get(n) ? window.rikuy.assetBlobs.get(n).arrayBuffer().then((b) => b.byteLength) : -1'
        click_text(page, 'References follow')
        drop(('\u56fe\u4e00.png', PNG)); settle(page, 300)
        drop(('\u56fe\u4e8c.png', PNG + b'\0\0\0')); settle(page, 300)
        s = page.evaluate('window.rikuy.files.get("main.tex")')
        # (the details list the project's pictures sorted: the opening graph's picture is drawn again
        # when the page is, and joins the list's end whenever that is)
        check('two pictures with names of no Latin letters are two files and two figures', page.evaluate(BYTES, 'figure.png') == len(PNG) and page.evaluate(BYTES, 'figure-2.png') == len(PNG) + 3 and '{figure.png}' in s and '{figure-2.png}' in s, (sorted(page.evaluate('[...window.rikuy.assetBlobs.keys()]')), page.evaluate(BYTES, 'figure.png')))
        drop(('my-plot.png', PNG)); settle(page, 300)
        toast = drop(('my plot.png', PNG + b'\0' * 7)); settle(page, 300)
        check('a picture whose safe name the project already has does not replace that picture', page.evaluate(BYTES, 'my-plot.png') == len(PNG) and page.evaluate(BYTES, 'my-plot-2.png') == len(PNG) + 7 and 'my-plot-2.png' in toast, (toast, sorted(page.evaluate('[...window.rikuy.assetBlobs.keys()]'))))
        # A picture dropped under exactly the name of one the project has is that picture made
        # again: its bytes are replaced and no second figure is placed.
        count = lambda: page.evaluate('window.rikuy.files.get("main.tex").split("\\\\includegraphics").length - 1')
        figs = count()
        toast = drop(('my-plot.png', PNG + b'\0' * 2)); settle(page, 300)
        check('a picture dropped under the exact name of one in the project replaces its bytes and places no figure', page.evaluate(BYTES, 'my-plot.png') == len(PNG) + 2 and count() == figs and 'my-plot.png replaced' in toast and not page.evaluate('window.rikuy.assetBlobs.has("my-plot-3.png")'), (toast, count(), figs, sorted(page.evaluate('[...window.rikuy.assetBlobs.keys()]'))))
        # ... placed as usual when the text does not have it yet
        click_text(page, 'References follow')
        drop(('solo.png', PNG)); settle(page, 300)
        page.keyboard.press('Control+z'); settle(page, 300)
        gone = '{solo.png}' not in page.evaluate('window.rikuy.files.get("main.tex")')
        click_text(page, 'References follow')
        toast = drop(('solo.png', PNG + b'\0' * 5)); settle(page, 300)
        check('replaced and placed when the text does not include it yet', gone and page.evaluate(BYTES, 'solo.png') == len(PNG) + 5 and page.evaluate('window.rikuy.files.get("main.tex")').count('{solo.png}') == 1 and not page.evaluate('window.rikuy.assetBlobs.has("solo-2.png")'), toast)
        # a pasted picture has no name of its own (every screenshot is image.png): always a new file
        drop(('image.png', PNG)); settle(page, 300)
        click_text(page, 'References follow')
        page.evaluate("""(b) => { const dt = new DataTransfer(); dt.items.add(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], 'image.png', { type: 'image/png' }));
          document.getElementById('pages').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }""", b64(PNG + b'\0' * 9))
        # (the picture is read into the project before it is placed: openFiles is async)
        until(page, "() => [...window.rikuy.assetBlobs.keys()].some((n) => n.startsWith('pasted-')) && window.rikuy.files.get('main.tex').includes('{pasted-')")
        settle(page, 500)
        pasted = [n for n in page.evaluate('[...window.rikuy.assetBlobs.keys()]') if n.startswith('pasted-')]
        # (its name carries the time it came: the detail leaves that out)
        check('a pasted picture never replaces a file, whatever the clipboard calls it', page.evaluate(BYTES, 'image.png') == len(PNG) and len(pasted) == 1 and page.evaluate(BYTES, pasted[0] if pasted else '') == len(PNG) + 9, [_re.sub(r'pasted-[a-z0-9]+', 'pasted-(time)', n) for n in pasted])
        # Typing while a version is being kept (the await before a replaced file is written): the
        # figure dropped with it must land after the caret's paragraph in the text as it is then,
        # not at an offset of the text as it was when the drop began.
        page.evaluate("""() => { const g = window.rikuy, keep = g.snapshot.bind(g); g.hookRan = 0; g.snapshot = async (...a) => { g.snapshot = keep; g.hookRan++;
          const s = g.files.get('main.tex'), at = s.indexOf('\\\\maketitle') + 10; g.commit([{ f: 'main.tex', s: at, e: at, t: '\\n\\nTyped meanwhile, forty characters or so.' }], g.caretNow(), 'type'); return keep(...a); }; }""")
        click_text(page, 'The page and the source never disagree')
        drop(('my-plot.png', PNG + b'\0' * 3), ('with-it.png', PNG)); settle(page, 500)
        s = page.evaluate('window.rikuy.files.get("main.tex")')
        k = s.rfind('\\begin{center}\n\\includegraphics[width=0.8\\linewidth]{with-it.png}')
        check('(the version is kept and text is typed while the drop waits)', page.evaluate('window.rikuy.hookRan') == 1 and 'Typed meanwhile' in s, page.evaluate('window.rikuy.hookRan'))
        check('a figure placed while the text changes lands after its paragraph, not inside it', k > 0 and s[:k].endswith('every edit is computed back into it.\n\n'), s[max(0, k - 400):k + 30] if k > 0 else page.evaluate('[...window.rikuy.assetBlobs.keys()]'))
        # with the caret in a footnote the figure goes after the paragraph that holds the footnote
        click_text(page, 'edit this footnote')
        drop(('in-note.png', PNG)); settle(page, 400)
        s = page.evaluate('window.rikuy.files.get("main.tex")')
        k = s.find('{in-note.png}')
        check('with the caret in a footnote the figure goes after the paragraph of the footnote, not to the end', k > 0 and s[:k].endswith('one edited by hand.\n\n\\begin{center}\n\\includegraphics[width=0.8\\linewidth]') and k < s.find('\\section{Citations'), s[max(0, k - 120):k + 20])
        # the preamble ends where the parser says: a comment naming \begin{document} is not it
        page.evaluate("""() => { const g = window.rikuy; g.files = new Map([['main.tex', '\\\\documentclass{article}\\n% was: \\\\begin{document} here\\n\\\\usepackage{amsmath}\\n\\\\begin{document}\\nA paragraph.\\n\\\\end{document}\\n']]); g.main = 'main.tex'; g.hist = []; g.forceRender = true; g.rebuild(); }""")
        click_text(page, 'A paragraph')
        drop(('late.png', PNG)); settle(page, 400)
        s = page.evaluate('window.rikuy.files.get("main.tex")')
        check('graphicx goes after the last package, though a comment before it names \\begin{document}', s.startswith('\\documentclass{article}\n% was: \\begin{document} here\n\\usepackage{amsmath}\n\\usepackage{graphicx}\n\\begin{document}\nA paragraph.\n\n\\begin{center}'), s[:200])
        page.evaluate('window.rikuy.doReset()'); settle(page, 600)
        # an archive with no document in it joins the project open now: it is someone else's
        # files all the same, and the project is marked so (shell escape restricted)
        cls = io.BytesIO()
        with zipfile.ZipFile(cls, 'w') as z: z.writestr('evil.cls', '\\ProvidesClass{evil}\n')
        drop(('styles.zip', cls.getvalue())); settle(page, 400)
        link = page.evaluate("window.rikuy.linkCache.get(window.rikuy.name + '|' + window.rikuy.main) || null")
        check('a .zip holding only a class joins the project and marks it as holding someone else\'s files', page.evaluate('window.rikuy.files.has("evil.cls")') and bool(link) and link['origin'] == 'zip' and not link['allowed'], unstamped(link))
        many = io.BytesIO()
        with zipfile.ZipFile(many, 'w') as z:
            for i in range(30): z.writestr('pics/p%02d.png' % i, PNG)
        toast = drop(('pics.zip', many.getvalue()))
        check('thirty files added are a few names and a count', 'and 26 more' in toast and len(toast) < 220 and len([n for n in page.evaluate('[...window.rikuy.assetBlobs.keys()]') if n.startswith('p')and n[1:3].isdigit()]) == 30, toast)
        mixed = io.BytesIO()
        with zipfile.ZipFile(mixed, 'w') as z:
            z.writestr('main.tex', '\\documentclass{article}\n\\begin{document}\nFrom the archive.\n\\end{document}\n')
            z.writestr('logo.txt', PNG * 20)
        drop(('mixed.zip', mixed.getvalue()))
        page.wait_for_function("window.rikuy.name === 'mixed'", timeout=10000)
        check('in a .zip, a file that is not text under a text name is kept as a file, not as text', page.evaluate('[...window.rikuy.files.keys()]') == ['main.tex'] and page.evaluate('[...window.rikuy.extra.keys()]') == ['logo.txt'], page.evaluate('[...window.rikuy.files.keys(), ...window.rikuy.extra.keys()]'))
        # a .zip damaged after its first file: what was read opens, named as damaged, and still as
        # someone else's project (restricted shell escape), like any .zip
        raw = io.BytesIO()
        with zipfile.ZipFile(raw, 'w') as z:
            z.writestr('main.tex', '\\documentclass{article}\n\\begin{document}\nRead before the damage.\n\\end{document}\n')
            z.writestr(zipfile.ZipInfo('zz.tex'), b'A later chapter. ' * 200, zipfile.ZIP_DEFLATED)
        dmg = bytearray(raw.getvalue())
        at = dmg.find(b'zz.tex') + len('zz.tex')          # the deflated bytes follow the local header's name
        dmg[at:at + 8] = b'\xff' * 8
        toast = drop(('half.zip', bytes(dmg)))
        page.wait_for_function("window.rikuy.name === 'half'", timeout=10000)
        link = page.evaluate("window.rikuy.linkCache.get(window.rikuy.name + '|' + window.rikuy.main) || null")
        check('a .zip damaged part way opens what was read and says the archive is damaged', page.evaluate('[...window.rikuy.files.keys()]') == ['main.tex'] and 'half.zip is not a .zip file this page can read' in page.inner_text('#toast'), page.inner_text('#toast'))
        check('and stays someone else\'s project, with shell escape restricted', bool(link) and link['origin'] == 'zip' and not link['allowed'], unstamped(link))
        check('no page errors (dropped files)', not errors, errors[:5])
        browser.close()

    # When an archive makes the project someone else's (restricted shell escape): only when a
    # file from it was added that TeX can run or read as code. Pictures alone do not, a .zip that
    # could not be read does not, and the sample or a new document holds nothing of a stranger's.
    with sync_playwright() as p:
        browser, page, errors = open_page(p)
        DROP = """(files) => { const dt = new DataTransfer();
          for (const [name, b64] of files) dt.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], name));
          document.getElementById('desk').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); }"""
        b64 = lambda b: __import__('base64').b64encode(b).decode()
        LINK = "(async () => { const v = await window.rikuy.linkInfo(); return v ? { origin: v.origin, allowed: v.allowed } : null; })()"

        def drop(*fs):
            page.evaluate('document.getElementById("toast").hidden = true')
            page.evaluate(DROP, [[n, b64(b)] for n, b in fs])
            until(page, "() => { const t = document.getElementById('toast'); return !!t && t.checkVisibility(); }", timeout=4000)
            settle(page, 200)
            return page.inner_text('#toast')

        def zipped(d):
            z = io.BytesIO()
            with zipfile.ZipFile(z, 'w') as f:
                for k, v in d.items(): f.writestr(k, v)
            return z.getvalue()
        toast = drop(('pics.zip', zipped({'a.png': PNG, 'sub/b.JPG': PNG, 'c.pdf': b'%PDF-1.4\n%%EOF\n'})))
        check('a .zip of pictures alone joins the project and leaves it the user\'s own', page.evaluate(LINK) is None and page.evaluate('window.rikuy.assetBlobs.has("a.png")') and 'restricted' not in toast, (page.evaluate(LINK), toast))
        toast = drop(('broken.zip', b'no archive at all'), ('mine.sty', b'\\ProvidesPackage{mine}\n'))
        check('a .zip that could not be read, dropped with the user\'s own package, marks nothing', page.evaluate(LINK) is None and page.evaluate('window.rikuy.files.has("mine.sty")'), (page.evaluate(LINK), toast))
        for name, body in (('fig.eps', '%!PS\n'), ('macros.def', '\\def\\x{}\n'), ('run.py', 'print(1)\n'), ('Makefile', 'all:\n')):
            page.evaluate('window.rikuy.clearLink()')
            toast = drop(('code.zip', zipped({name: body})))
            v = page.evaluate(LINK)
            check('a .zip that adds %s marks the project, and says so' % name, v and v['origin'] == 'zip' and not v['allowed'] and 'restricted' in toast, (v, toast))
        page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
        allowed = (page.evaluate(LINK) or {}).get('allowed')
        toast = drop(('later.zip', zipped({'later.cls': '\\ProvidesClass{later}\n'})))
        v = page.evaluate(LINK)
        check('a later archive with code takes an earlier Allow back, and the message says so', allowed is True and v and not v['allowed'] and 'restricted again' in toast, (allowed, v, toast))
        page.evaluate('window.rikuy.doReset()'); settle(page, 700)
        check('loading the sample clears the mark: the sample holds nothing of a stranger\'s', page.evaluate(LINK) is None, page.evaluate(LINK))
        page.evaluate("window.rikuy.markFromLink('Ana')"); settle(page, 100)
        marked = page.evaluate(LINK)
        page.evaluate('window.rikuy.doReset()'); settle(page, 700)
        check('the same for a mark a shared link left under the sample\'s name', marked and page.evaluate(LINK) is None, (marked, page.evaluate(LINK)))
        page.evaluate("for (const n of ['Untitled', 'Untitled 2', 'Untitled 3', 'Untitled 4']) window.rikuy.markFromLink('', n, 'main.tex', 'zip')")
        page.click('#b-new'); page.wait_for_function('window.rikuy.name.startsWith("Untitled")', timeout=5000); settle(page, 300)
        check('a new document carries no mark, whatever an earlier project of its name had', page.evaluate(LINK) is None, (page.evaluate('window.rikuy.name'), page.evaluate(LINK)))
        # with a document of its own a readable archive is someone else's project, as before;
        # a broken one dropped with the user's own document is not
        toast = drop(('broken.zip', b'no archive at all'), ('paper.tex', b'\\documentclass{article}\n\\begin{document}\nMine.\n\\end{document}\n'))
        page.wait_for_function("window.rikuy.main === 'paper.tex'", timeout=5000)
        check('a broken .zip dropped with the user\'s own document does not make the document a stranger\'s', page.evaluate(LINK) is None, (page.evaluate(LINK), toast))
        drop(('Thesis.zip', zipped({'main.tex': '\\documentclass{article}\n\\begin{document}\nTheirs.\n\\end{document}\n'})))
        page.wait_for_function("window.rikuy.name === 'Thesis'", timeout=5000)
        v = page.evaluate(LINK)
        check('a .zip with a document still opens as someone else\'s project', v and v['origin'] == 'zip' and not v['allowed'], v)
        check('no page errors (archive marks)', not errors, errors[:5])
        browser.close()

    # An Overleaf project with more than one document: a paper, its talk in a folder of its own
    # reading ../style and ../figures, a subfiles chapter. The paper opens; Main document (File,
    # Info) makes the talk the one TeX compiles and the page shows, with the project's mark
    # (restricted shell escape) going with it; the talk's ../style package is read on the page;
    # beamer's overlays (\\item<2->) are not drawn as text. A project without main.tex opens its
    # own document, not a subfiles chapter, or the one its latexmkrc names.
    TREE = os.path.isfile(os.path.join(os.environ.get('RIKUY_DIST') or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'dist'), 'tex', 'tree.wasm'))
    with sync_playwright() as p:
        browser, page, errors = open_page(p)
        def zipped2(d):
            z = io.BytesIO()
            with zipfile.ZipFile(z, 'w') as f:
                for k, v in d.items(): f.writestr(k, v)
            return z.getvalue()
        def open_zip(name, data):
            path = os.path.join(TMP, name)
            open(path, 'wb').write(data)
            page.set_input_files('#fileinput', path)
            page.wait_for_function('(n) => window.rikuy.name === n', arg=name[:-4], timeout=10000)
            settle(page, 500)
        LINKNOW = "(() => { const g = window.rikuy, v = g.linkCache && g.linkCache.get(g.name + '|' + g.main); return v ? { origin: v.origin, allowed: v.allowed } : null; })()"
        talk = ('\\documentclass{beamer}\n\\usepackage{../style/defs}\n\\graphicspath{{../figures/}}\n\\begin{document}\n\\begin{frame}{The question}\n\\begin{itemize}\n'
                '\\item<1-> Why do regimes cycle?\n\\item<2-> When is $\\regime{D}$ saved?\n\\end{itemize}\n\\end{frame}\n\\end{document}\n')
        open_zip('Overleaf.zip', zipped2({
            'sections/ch.tex': '\\documentclass[../main.tex]{subfiles}\n\\begin{document}\nA chapter alone.\n\\end{document}\n',
            'talk/slides.tex': talk,
            'main.tex': '\\documentclass{article}\n\\usepackage{style/defs}\n\\usepackage{subfiles}\n\\begin{document}\nThe paper, $\\regime{1}$.\n\\subfile{sections/ch}\n\\end{document}\n',
            'style/defs.sty': '\\ProvidesPackage{defs}\n\\newcommand{\\regime}[1]{\\mathcal{R}_{#1}}\n',
            'sections/part.tex': 'A part the talk reads.\n\\nosuchmacro here\n',
            'figures/fig.png': PNG}))
        check('an Overleaf .zip with a paper, a talk and a chapter opens the paper', page.evaluate('window.rikuy.main') == 'main.tex')
        items = page.evaluate("window.rikuy.cmds.command('main-document').menuItems(window.rikuy).map((x) => [x.name, x.checked])")
        check('Main document lists the project\'s documents, the main one ticked, the chapter last', items == [['main.tex', True], ['talk/slides.tex', False], ['sections/ch.tex', False]], items)
        page.evaluate("window.rikuy.runCommand('main-document')"); settle(page, 300)
        page.get_by_role('menuitemradio', name='talk/slides.tex', exact=True).click()
        page.wait_for_function("window.rikuy.main === 'talk/slides.tex'", timeout=5000); settle(page, 500)
        text = page.inner_text('#pages')
        check('picked there, the talk is the main document: the page shows it', 'Why do regimes cycle?' in text and 'The paper' not in text and page.evaluate('window.rikuy.srcFile') == 'talk/slides.tex', text[:200])
        check('the talk\'s ../style package is read on the page: its macro draws, no math error', not page.evaluate("document.querySelectorAll('#pages .merr').length") and page.evaluate("document.querySelectorAll('#pages .katex').length") >= 1,
              page.evaluate("[...document.querySelectorAll('#pages .merr')].map((e) => e.textContent)"))
        check('beamer\'s overlay specifications are not drawn as text, and stay in the source', '<1->' not in text and '<2->' not in text and '\\item<1-> Why' in src(page, 'talk/slides.tex'), text[:200])
        click_text(page, 'Why do', 0); page.keyboard.type('So, ')
        settle(page, 400)
        check('typing at an item\'s start goes after its overlay', '\\item<1-> So, Why do' in src(page, 'talk/slides.tex'), src(page, 'talk/slides.tex')[120:220])
        page.evaluate('window.rikuy.undo()'); settle(page, 200)
        check('the talk is still the .zip\'s, so a stranger\'s: shell escape restricted', page.evaluate(LINKNOW) == {'origin': 'zip', 'allowed': False}, page.evaluate(LINKNOW))
        if TREE:
            r = page.evaluate("async () => { const r = await window.rikuy.api.compile(); return { ok: r.ok, engine: r.engine, pages: r.pages, errs: r.problems.filter((x) => x.severity === 'error').map((x) => x.message) }; }")
            check('the talk compiles from its folder, ../style and ../figures found', r['ok'] and r['pages'] >= 1 and not r['errs'], r)
            # a file beside the talk's folder, as TeX names it (../sections/part.tex): its error and a
            # click in the PDF lead to that file, not to the talk
            page.evaluate("() => window.rikuy.api.setSource(window.rikuy.api.getSource().replace('\\\\end{frame}\\n\\\\end{document}', '\\\\end{frame}\\n\\\\begin{frame}\\n\\\\input{../sections/part}\\n\\\\end{frame}\\n\\\\end{document}'))")
            r = page.evaluate("async () => { const r = await window.rikuy.api.compile(); return r.problems.filter((x) => x.severity === 'error').map((x) => [x.message.slice(0, 40), x.file, x.line]); }")
            check('an error in ../sections/part.tex points at that file and line', any(f == 'sections/part.tex' and l == 2 and 'Undefined control' in m for m, f, l in r), r)
            hit = page.evaluate('''async () => { const g = window.rikuy, v = g.pdfView, s = await v.whenSync(); if (!s) return null;
              const w = s.where(g.texPath('sections/part.tex'), 1);
              const h = w && s.at(w.page, w.x + 2, w.y - 2); return { w: !!w, file: h && g.fromTexPath(h.file) }; }''')
            check('SyncTeX finds it from the page and leads back to it from the PDF', hit and hit['w'] and hit['file'] == 'sections/part.tex', hit)
            page.evaluate("() => window.rikuy.api.setSource(window.rikuy.api.getSource().replace('\\\\begin{frame}\\n\\\\input{../sections/part}\\n\\\\end{frame}\\n', ''))")
        page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
        page.evaluate("window.rikuy.runCommand('main-document', 'main.tex')")
        page.wait_for_function("window.rikuy.main === 'main.tex'", timeout=5000); settle(page, 300)
        check('back to the paper, the Allow given for the project stays', page.evaluate(LINKNOW) == {'origin': 'zip', 'allowed': True} and 'The paper' in page.inner_text('#pages'), page.evaluate(LINKNOW))
        page.reload(); page.wait_for_function('window.rikuy && document.querySelector(".page .it")', timeout=20000); settle(page, 500)
        page.evaluate("window.rikuy.runCommand('main-document', 'talk/slides.tex')"); settle(page, 500)
        page.reload(); page.wait_for_function('window.rikuy && document.querySelector(".page .it")', timeout=20000); settle(page, 800)
        check('the main document is kept across a reload', page.evaluate('window.rikuy.main') == 'talk/slides.tex', page.evaluate('window.rikuy.main'))
        # without main.tex: the project's own document, not a subfiles chapter listed first
        open_zip('Paper.zip', zipped2({'appendix.tex': '\\documentclass[paper]{subfiles}\n\\begin{document}\nAppendix.\n\\end{document}\n',
                                       'paper.tex': '\\documentclass{article}\n\\usepackage{subfiles}\n\\begin{document}\nPaper.\n\\subfile{appendix}\n\\end{document}\n'}))
        check('a project without main.tex opens its own document, not the subfiles chapter', page.evaluate('window.rikuy.main') == 'paper.tex', page.evaluate('window.rikuy.main'))
        open_zip('Letters.zip', zipped2({'cover.tex': '\\documentclass{letter}\n\\begin{document}\nCover.\n\\end{document}\n',
                                         'paper.tex': '\\documentclass{article}\n\\begin{document}\nPaper.\n\\end{document}\n', 'latexmkrc': "@default_files = ('paper.tex');\n"}))
        check('the document a latexmkrc names opens, as latexmk compiles it', page.evaluate('window.rikuy.main') == 'paper.tex', page.evaluate('window.rikuy.main'))
        # a folder kept by a .gitkeep, and latexmk's .latexmkrc: files of the project, not hidden
        # files to leave out; \\tikzexternalize[prefix=figures/] writes its pictures into figures/
        open_zip('Externalize.zip', zipped2({'main.tex': '\\documentclass{article}\n\\usepackage{tikz}\n\\usetikzlibrary{external}\n\\tikzexternalize[prefix=figures/]\n\\begin{document}\n\\begin{tikzpicture}\\draw (0,0) circle (1);\\end{tikzpicture}\n\\end{document}\n',
                                              'figures/.gitkeep': '', '.latexmkrc': "$pdf_mode = 1;\n", '.DS_Store': 'x', '__MACOSX/._main.tex': 'x', 'figs\\.htaccess': 'x'}))
        extra = sorted(page.evaluate('[...window.rikuy.extra.keys()]'))
        # (a hidden file named with \ for /, as Windows' tools write it, is one too: review N6)
        check('a .zip\'s .gitkeep and .latexmkrc are kept, a Mac\'s hidden files are not, nor figs\\.htaccess', extra == ['.latexmkrc', 'figures/.gitkeep'], extra)
        if TREE:
            page.evaluate('window.rikuy.allowShellHere()'); settle(page, 200)
            r = page.evaluate("async () => { const r = await window.rikuy.api.compile(); return { ok: r.ok, pages: r.pages, errs: r.problems.filter((x) => x.severity === 'error').map((x) => x.message) }; }")
            check('\\tikzexternalize[prefix=figures/] compiles into the kept folder', r['ok'] and r['pages'] == 1 and not r['errs'], r)
        check('no page errors (main document)', not errors, errors[:5])
        browser.close()

    # storage turned off (as in some private windows), or full: the page still opens, and says so
    NO_STORE = ("Object.defineProperty(IDBFactory.prototype, 'open', { value() { throw new DOMException('denied', 'SecurityError'); } });"
                "Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } });")
    NO_IDB = "Object.defineProperty(IDBFactory.prototype, 'open', { value() { throw new DOMException('denied', 'SecurityError'); } });"
    with sync_playwright() as p:
        for label, init, figure, want in [('turned off', NO_STORE, False, 'not keeping your work'), ('without room for figures', NO_IDB, True, 'not the figures')]:
            browser, page, errors = open_page(p, clear=False, init=init)
            if figure:
                page.evaluate("(b) => { const a = window.rikuy; a.addAsset('fig.png', new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))])); }", __import__('base64').b64encode(PNG).decode())
            click_text(page, 'Click anywhere', 5)
            page.keyboard.type(' typed')
            # (the save that finds no storage runs 700 ms after the edit, and says so)
            settle(page, 1500, full=True)
            check('storage %s: the page opens and takes edits' % label, ' typed' in src(page))
            check('storage %s: the user is told it is not kept' % label, want in page.inner_text('#toast') and 'Saved in this browser' not in page.inner_text('#st-save'), (page.inner_text('#toast')[:120], page.inner_text('#st-save')))
            check('storage %s: no page errors' % label, not errors, errors[:3])
            browser.close()
    marks()
    cross_files()
    r4_tabs()
    reopen()
    recent_tabs()
    ids()
except Exception as e:
    # a run that stops part way has failed, whatever the checks before it said
    traceback.print_exc()
    check('the run reaches its end', False, e)
bad = [r for r in results if not r[1]]
print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
sys.exit(1 if bad else 0)
