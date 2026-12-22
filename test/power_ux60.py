#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 60:
  1. Hyperlinks, DOIs & URLs ergonomics (src/ui/urlergo60.js):
     - Wrap Selection in \href Link
     - Insert DOI or arXiv Reference
     - Audit URLs, DOIs & hyperref (read-only modal)
  2. Multi-line equation alignment & piecewise cases ergonomics (src/ui/eqalign60.js):
     - Insert Piecewise cases Scaffold
     - Toggle equation / align Environment
     - Audit Multi-line Equations & Breaks (read-only modal)
  3. Document frontmatter, author blocks & JEL/keywords ergonomics (src/ui/meta60.js):
     - Insert Economics JEL & Keywords Lines
     - Insert Author Affiliation & \thanks
     - Audit Title, Authors & Frontmatter (read-only modal)
  Plus Tell Me (Alt+Q) discoverability, zero new keyboard shortcuts, single Undo/Redo,
  source-mode edits, and zero console/page errors.
"""
import os
import re
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, load_doc

results = []


def check(name, cond, detail=''):
    ok = bool(cond)
    results.append((name, ok, detail))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if not detail else '  -- ' + str(detail)))



sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, load_doc

results = []


def check(name, cond, detail=''):
    ok = bool(cond)
    results.append((name, ok, detail))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if not detail else '  -- ' + str(detail)))


def key(page, chord, wait_ms=220):
    page.keyboard.press(chord)
    settle(page, wait_ms)


def src(page, f='main.tex'):
    return page.evaluate("(f) => window.rikuy.src(f)", f)


def put(page, needle, offset=0, f='main.tex'):
    page.evaluate("""([f, needle, offset]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, p: i + offset, bias: 1 }, true);
    }""", [f, needle, offset])
    settle(page, 160)


def select_range(page, needle, f='main.tex'):
    page.evaluate("""([f, needle]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, selA: i, selB: i + needle.length }, true);
    }""", [f, needle])
    settle(page, 160)


def run_cmd(page, cmd_id, wait_ms=300):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


def toast_text(page):
    return page.evaluate("() => { const el = document.querySelector('#toast, .toast'); return el ? el.textContent.trim() : ''; }")


def undo_once(page, target, f='main.tex'):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+z', 350)
    return src(page, f) == target


def redo_once(page, target, f='main.tex'):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+y', 350)
    return src(page, f) == target


def selection_text(page):
    return page.evaluate("""() => {
        const g = window.rikuy;
        const c = g.caretNow && g.caretNow();
        if (!c || c.collapsed) return '';
        return g.src(c.f).slice(Math.min(c.a, c.b), Math.max(c.a, c.b));
    }""")


def in_source(page):
    return page.evaluate("!!(document.activeElement && document.activeElement.closest('#srcpane'))")


def enter_source(page, needle, offset=0):
    put(page, needle, offset)
    if not in_source(page):
        key(page, 'Control+Alt+\\', 600)
    page.evaluate("""([needle, offset]) => {
        const g = window.rikuy;
        const s = g.cm.getDoc().getValue();
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('source needle not found: ' + needle);
        g.cm.focus();
        g.cm.getDoc().setCursor(g.cm.getDoc().posFromIndex(i + offset));
    }""", [needle, offset])
    settle(page, 200)
    return in_source(page)


def select_source(page, needle):
    page.evaluate("""(needle) => {
        const g = window.rikuy;
        const doc = g.cm.getDoc();
        const s = doc.getValue();
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('source needle not found: ' + needle);
        g.cm.focus();
        doc.setSelection(doc.posFromIndex(i), doc.posFromIndex(i + needle.length));
    }""", needle)
    settle(page, 180)


def leave_source(page):
    if in_source(page):
        key(page, 'Control+Alt+\\', 600)


def pop_info(page, cls):
    return page.evaluate("""(cls) => {
        const p = document.querySelector('.' + cls);
        if (!p) return null;
        return {
            summary: p.querySelector('.chk-summary')?.textContent || '',
            rows: [...p.querySelectorAll('.chk-row')].map(r => r.textContent.trim()),
            jumps: p.querySelectorAll('.chk-jump').length,
        };
    }""", cls)




def caret_info(page):
    return page.evaluate("""() => {
        const g = window.rikuy;
        const c = g.caretNow && g.caretNow();
        if (!c) return null;
        return { f: c.f, a: c.a, b: c.b, collapsed: c.collapsed };
    }""")


def put_abs(page, pos, f='main.tex'):
    page.evaluate("""([f, pos]) => {
        const g = window.rikuy;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, p: pos, bias: 1 }, true);
    }""", [f, pos])
    settle(page, 160)


def src_index(page, needle, f='main.tex'):
    return src(page, f).index(needle)


WAVE60 = [
    ('wrap-selection-in-href-link', 'Wrap Selection in \\href Link'),
    ('insert-doi-or-arxiv-reference', 'Insert DOI or arXiv Reference'),
    ('audit-urls-dois-and-hyperref', 'Audit URLs, DOIs & hyperref'),
    ('insert-piecewise-cases-scaffold', 'Insert Piecewise cases Scaffold'),
    ('toggle-equation-to-align-environment', 'Toggle equation / align Environment'),
    ('audit-multiline-equations-and-breaks', 'Audit Multi-line Equations & Breaks'),
    ('insert-economics-jel-and-keywords-lines', 'Insert Economics JEL & Keywords Lines'),
    ('insert-author-affiliation-and-thanks', 'Insert Author Affiliation & \\thanks'),
    ('audit-title-authors-and-frontmatter', 'Audit Title, Authors & Frontmatter'),
]


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new shortcuts ----
        for cid, q in WAVE60:
            key(page, 'Alt+q', 220)
            page.keyboard.type(q, delay=6)
            settle(page, 200)
            hit = page.evaluate("""(q) => {
                const items = [...document.querySelectorAll('#tm-list .tm-item, .tm-item, [role="option"]')];
                const m = items.find(el => el.textContent && el.textContent.includes(q));
                if (!m) return null;
                const k = m.querySelector('.tm-k, .tm-key, kbd');
                return { text: m.textContent.trim(), keyBadge: k ? k.textContent.trim() : '' };
            }""", q)
            check('tellme:discover:' + cid, hit is not None and not hit.get('keyBadge'), str(hit))
            key(page, 'Escape', 140)

        here = os.path.dirname(os.path.abspath(__file__))
        cmd_src = open(os.path.join(here, '..', 'src', 'cmd', 'powerux60.js')).read()
        ids_in_src = re.findall(r"id: '([^']+)'", cmd_src)
        check('tellme:all-registered-once', sorted(ids_in_src) == sorted(c for c, _ in WAVE60), str(ids_in_src))
        check('tellme:zero-new-shortcuts', 'keys:' not in cmd_src and 'keysMac' not in cmd_src and 'keysQuiet' not in cmd_src)
        index_src = open(os.path.join(here, '..', 'src', 'cmd', 'index.js')).read()
        check('registry:imported-from-index', "powerux60.js" in index_src)

        # Tell Me runs the command end to end (Enter on the highlighted match)
        doc = "\\documentclass{article}\n\\begin{document}\nTell me anchor.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'anchor.', 0)
        key(page, 'Alt+q', 220)
        page.keyboard.type('Insert Economics JEL & Keywords Lines', delay=6)
        settle(page, 200)
        key(page, 'Enter', 400)
        check('tellme:enter-runs-command', 'JEL Classification:' in src(page), src(page))

        # ---- 1a. Wrap Selection in \href Link ----
        doc = "\\documentclass{article}\n\\usepackage{hyperref}\n\\begin{document}\nSee our website for details.\nVisit https://rikuy.example/docs today.\nCaret spot.\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        select_range(page, 'website')
        run_cmd(page, 'wrap-selection-in-href-link')
        after = src(page)
        check('href:wraps-prose', 'See our \\href{https://example.com}{website} for details.' in after, after)
        check('href:prose-undo-single', undo_once(page, before))
        check('href:prose-redo-single', redo_once(page, after))

        before = src(page)
        select_range(page, 'https://rikuy.example/docs')
        run_cmd(page, 'wrap-selection-in-href-link')
        after = src(page)
        check('href:wraps-url-in-url', 'Visit \\url{https://rikuy.example/docs} today.' in after, after)
        check('href:url-undo-single', undo_once(page, before))

        before = src(page)
        put(page, 'Caret spot.', len('Caret spot.'))
        run_cmd(page, 'wrap-selection-in-href-link')
        after = src(page)
        check('href:no-selection-scaffold', 'Caret spot.\\href{https://example.com}{link text}' in after, after)
        check('href:scaffold-link-text-selected', selection_text(page) == 'link text', selection_text(page))
        check('href:scaffold-undo-single', undo_once(page, before))

        # source mode
        if enter_source(page, 'website', 0):
            select_source(page, 'website')
            before = page.evaluate("() => window.rikuy.cm.getDoc().getValue()")
            run_cmd(page, 'wrap-selection-in-href-link')
            cms = page.evaluate("() => window.rikuy.cm.getDoc().getValue()")
            check('href:source-mode-wrap', '\\href{https://example.com}{website}' in cms, cms)
            check('href:source-mode-url-selected', page.evaluate("() => window.rikuy.cm.getDoc().getSelection()") == 'https://example.com')
            leave_source(page)
        else:
            check('href:source-mode-wrap', False, 'could not enter source mode')
            leave_source(page)

        # ---- 1b. Insert DOI or arXiv Reference ----
        doc = ("\\documentclass{article}\n\\usepackage{hyperref}\n\\begin{document}\n"
               "Paper 10.1257/aer.20161500 here.\nPrefixed doi:10.3386/w12345 here.\n"
               "Preprint arXiv:2301.12345v2 here.\nBare 2301.01234 here.\nPlain words here.\nScaffold spot.\n\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        select_range(page, '10.1257/aer.20161500')
        run_cmd(page, 'insert-doi-or-arxiv-reference')
        after = src(page)
        check('doi:bare-doi-linked', 'Paper \\href{https://doi.org/10.1257/aer.20161500}{doi:10.1257/aer.20161500} here.' in after, after)
        check('doi:undo-single', undo_once(page, before))
        check('doi:redo-single', redo_once(page, after))

        select_range(page, 'doi:10.3386/w12345')
        run_cmd(page, 'insert-doi-or-arxiv-reference')
        check('doi:prefixed-doi-linked', 'Prefixed \\href{https://doi.org/10.3386/w12345}{doi:10.3386/w12345} here.' in src(page), src(page))

        select_range(page, 'arXiv:2301.12345v2')
        run_cmd(page, 'insert-doi-or-arxiv-reference')
        check('doi:arxiv-prefixed-linked', 'Preprint \\href{https://arxiv.org/abs/2301.12345v2}{arXiv:2301.12345v2} here.' in src(page), src(page))

        select_range(page, '2301.01234')
        run_cmd(page, 'insert-doi-or-arxiv-reference')
        check('doi:arxiv-bare-linked', 'Bare \\href{https://arxiv.org/abs/2301.01234}{arXiv:2301.01234} here.' in src(page), src(page))

        select_range(page, 'Plain words')
        run_cmd(page, 'insert-doi-or-arxiv-reference')
        after = src(page)
        check('doi:non-id-selection-replaced-by-scaffold', '\\href{https://doi.org/10.0000/example}{doi:10.0000/example} here.' in after and 'Plain words' not in after, after)

        put(page, 'Scaffold spot.', len('Scaffold spot.'))
        run_cmd(page, 'insert-doi-or-arxiv-reference')
        after = src(page)
        check('doi:no-selection-scaffold', 'Scaffold spot.\\href{https://doi.org/10.0000/example}{doi:10.0000/example}' in after, after)

        # Placeholders are selected for typing in source mode (on the page the URL argument of \href is not drawn)
        load_doc(page, "\\documentclass{article}\n\\begin{document}\nScaffold spot.\n\\end{document}\n")
        if enter_source(page, 'Scaffold spot.', len('Scaffold spot.')):
            run_cmd(page, 'insert-doi-or-arxiv-reference')
            cms = page.evaluate("() => window.rikuy.cm.getDoc().getSelection()")
            check('doi:scaffold-placeholder-selected-source', cms == '10.0000/example', cms)
        else:
            check('doi:scaffold-placeholder-selected-source', False, 'could not enter source mode')
        leave_source(page)

        # ---- 1c. Audit URLs, DOIs & hyperref ----
        doc = ("\\documentclass{article}\n\\usepackage{cleveref}\n\\usepackage{hyperref}\n\\begin{document}\n"
               "See https://example.com/a and \\url{https://ok.org} and \\href{http://x.org/#a}{x}.\n"
               "DOI 10.1257/aer.20161500 and \\href{https://doi.org/10.1000/abc}{doi:10.1000/abc}.\n"
               "arXiv:2301.12345 preprint.\n"
               "% commented https://ignored.example\n"
               "\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        put(page, 'See', 0)
        run_cmd(page, 'audit-urls-dois-and-hyperref')
        info = pop_info(page, 'pop-urls60')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-urls:opens-modal', info is not None and info['jumps'] >= 5, str(info))
        check('audit-urls:bare-url', 'Bare URL: https://example.com/a' in joined, joined)
        check('audit-urls:unescaped-hash', 'Unescaped # inside \\href{...}' in joined, joined)
        check('audit-urls:bare-doi', 'Unlinked DOI: 10.1257/aer.20161500' in joined, joined)
        check('audit-urls:bare-arxiv', 'Unlinked arXiv ID: arXiv:2301.12345' in joined, joined)
        check('audit-urls:cleveref-before-hyperref', 'cleveref loaded before hyperref' in joined, joined)
        check('audit-urls:linked-doi-not-flagged', 'Unlinked DOI: 10.1000/abc' not in joined and 'doi.org/10.1000' not in joined, joined)
        check('audit-urls:comment-ignored', 'ignored.example' not in joined, joined)
        check('audit-urls:read-only', src(page) == before)
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\n\\begin{document}\nLink \\url{https://ok.org}.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'Link', 0)
        run_cmd(page, 'audit-urls-dois-and-hyperref')
        info = pop_info(page, 'pop-urls60')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-urls:missing-hyperref', 'Missing \\usepackage{hyperref}' in joined, joined)
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\n\\usepackage{hyperref}\n\\usepackage{cleveref}\n\\begin{document}\nLink \\url{https://ok.org}.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'Link', 0)
        run_cmd(page, 'audit-urls-dois-and-hyperref')
        check('audit-urls:clean-toast', 'look clean' in toast_text(page), toast_text(page))

        # ---- 2a. Insert Piecewise cases Scaffold ----
        doc = "\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\nIntro text.\nWe have $f(x) = $ here.\nText value here.\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        put(page, 'Intro text.', len('Intro text.'))
        run_cmd(page, 'insert-piecewise-cases-scaffold')
        after = src(page)
        check('cases:outside-math-wraps-display', '\\[\n\\begin{cases}\n  x & \\text{if } x \\ge 0 \\\\\n  -x & \\text{otherwise}\n\\end{cases}\n\\]' in after, after)
        check('cases:undo-single', undo_once(page, before))
        check('cases:redo-single', redo_once(page, after))

        load_doc(page, doc)
        put(page, '$f(x) = $', len('$f(x) = '))
        run_cmd(page, 'insert-piecewise-cases-scaffold')
        after = src(page)
        seg = after[after.index('We have'):after.index(' here.')]
        check('cases:inside-math-no-display-wrap', '\\begin{cases}' in seg and '\\[' not in seg, seg)

        load_doc(page, doc)
        before = src(page)
        select_range(page, 'value')
        run_cmd(page, 'insert-piecewise-cases-scaffold')
        after = src(page)
        check('cases:selection-first-branch', '  value & \\text{if }' in after, after)
        check('cases:selection-undo-single', undo_once(page, before))

        # ---- 2b. Toggle equation / align Environment ----
        doc = ("\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\n"
               "\\begin{equation}\n  y = \\beta x + \\epsilon \\label{eq:1}\n\\end{equation}\n"
               "\\begin{align*}\n  a &= b\n\\end{align*}\n"
               "\\begin{align}\n  p &= q \\\\\n  r &= s\n\\end{align}\n"
               "\\begin{equation*}\n  u \\leq v\n\\end{equation*}\n"
               "Plain outside.\n\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        put(page, '\\beta', 0)
        run_cmd(page, 'toggle-equation-to-align-environment')
        after = src(page)
        check('toggle-eq:equation-to-align', '\\begin{align}\n  y &= \\beta x + \\epsilon \\label{eq:1}\n\\end{align}' in after, after)
        check('toggle-eq:undo-single', undo_once(page, before))
        check('toggle-eq:redo-single', redo_once(page, after))

        # round trip back
        put(page, '\\beta', 0)
        run_cmd(page, 'toggle-equation-to-align-environment')
        check('toggle-eq:round-trip-restores', src(page) == before, src(page))

        put(page, 'a &= b', 1)
        run_cmd(page, 'toggle-equation-to-align-environment')
        after = src(page)
        check('toggle-eq:single-row-alignstar-to-equationstar', '\\begin{equation*}\n  a = b\n\\end{equation*}' in after, after)

        before = src(page)
        put(page, 'r &= s', 1)
        run_cmd(page, 'toggle-equation-to-align-environment')
        check('toggle-eq:multirow-align-refused', src(page) == before and 'rows' in toast_text(page), toast_text(page))

        put(page, 'u \\leq v', 1)
        run_cmd(page, 'toggle-equation-to-align-environment')
        check('toggle-eq:leq-relation-gets-amp', '\\begin{align*}\n  u &\\leq v\n\\end{align*}' in src(page), src(page))

        before = src(page)
        put(page, 'Plain outside', 2)
        run_cmd(page, 'toggle-equation-to-align-environment')
        check('toggle-eq:outside-noop', src(page) == before and 'equation or align' in toast_text(page), toast_text(page))

        # ---- 2c. Audit Multi-line Equations & Breaks ----
        doc = ("\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\n"
               "\\begin{eqnarray}\n a &=& b \\\\\n\\end{eqnarray}\n"
               "\\begin{align}\n x &= 1 \\\\\n y = 2 \\\\\n\\end{align}\n"
               "\\begin{align*}\n p &= q \\notag\n\\end{align*}\n"
               "\\begin{gather}\n m = n \\\\\n\\end{gather}\n"
               "\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        put(page, 'x &= 1', 0)
        run_cmd(page, 'audit-multiline-equations-and-breaks')
        info = pop_info(page, 'pop-eqalign60')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-eq:opens-modal', info is not None and info['jumps'] >= 5, str(info))
        check('audit-eq:legacy-eqnarray', 'Legacy eqnarray environment' in joined, joined)
        check('audit-eq:trailing-break-eqnarray', 'Trailing \\\\ before \\end{eqnarray}' in joined, joined)
        check('audit-eq:missing-amp', 'Multi-row align row missing &' in joined, joined)
        check('audit-eq:trailing-break-align', 'Trailing \\\\ before \\end{align}' in joined, joined)
        check('audit-eq:notag-in-starred', '\\notag inside align*' in joined, joined)
        check('audit-eq:trailing-break-gather', 'Trailing \\\\ before \\end{gather}' in joined, joined)
        check('audit-eq:read-only', src(page) == before)
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\n\\begin{align}\n x &= 1 \\\\\n y &= 2\n\\end{align}\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'x &= 1', 0)
        run_cmd(page, 'audit-multiline-equations-and-breaks')
        check('audit-eq:clean-toast', 'look clean' in toast_text(page), toast_text(page))

        # ---- 3a. Insert Economics JEL & Keywords Lines ----
        doc = ("\\documentclass{article}\n\\title{T}\n\\begin{document}\n\\maketitle\n"
               "\\begin{abstract}\nAbstract text.\n\\end{abstract}\n\n"
               "Body paragraph here.\n\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        put_abs(page, src_index(page, '\\title{T}') + 2)
        run_cmd(page, 'insert-economics-jel-and-keywords-lines')
        after = src(page)
        check('jel:preamble-caret-inserts-after-abstract', '\\end{abstract}\n\n\\noindent\\textbf{JEL Classification:} C01, E00 \\\\\n\\noindent\\textbf{Keywords:} keyword one, keyword two' in after, after)
        check('jel:keywords-selected', selection_text(page) == 'keyword one, keyword two', selection_text(page))
        check('jel:undo-single', undo_once(page, before))
        check('jel:redo-single', redo_once(page, after))

        load_doc(page, doc)
        before = src(page)
        put(page, 'Body paragraph here.', len('Body paragraph here.'))
        run_cmd(page, 'insert-economics-jel-and-keywords-lines')
        after = src(page)
        check('jel:body-caret-inserts-at-caret', 'Body paragraph here.\n\\noindent\\textbf{JEL Classification:} C01, E00' in after, after)
        check('jel:body-undo-single', undo_once(page, before))

        # ---- 3b. Insert Author Affiliation & \thanks ----
        doc = "\\documentclass{article}\n\\author{Jane Doe\\thanks{Thanks.} \\\\ \\small Uni}\n\\begin{document}\nOutside text.\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        put(page, 'Jane', 2)
        run_cmd(page, 'insert-author-affiliation-and-thanks')
        after = src(page)
        check('author:coauthor-appended-inside-author', '\\author{Jane Doe\\thanks{Thanks.} \\\\ \\small Uni \\and Coauthor Name\\thanks{Acknowledgments.} \\\\ \\small Affiliation}' in after, after)
        check('author:coauthor-undo-single', undo_once(page, before))
        check('author:coauthor-redo-single', redo_once(page, after))

        load_doc(page, doc)
        before = src(page)
        put(page, 'Outside text.', len('Outside text.'))
        run_cmd(page, 'insert-author-affiliation-and-thanks')
        after = src(page)
        check('author:full-block-at-caret', 'Outside text.\n\\author{Author Name\\thanks{Acknowledgments.} \\\\ \\small Department, University}' in after, after)
        check('author:full-block-undo-single', undo_once(page, before))

        # The coauthor placeholder is selected in source mode (the preamble is not drawn on the page)
        load_doc(page, doc)
        if enter_source(page, 'Jane', 2):
            run_cmd(page, 'insert-author-affiliation-and-thanks')
            cms = page.evaluate("() => window.rikuy.cm.getDoc().getSelection()")
            check('author:coauthor-name-selected-source', cms == 'Coauthor Name', cms)
        else:
            check('author:coauthor-name-selected-source', False, 'could not enter source mode')
        leave_source(page)

        # ---- 3c. Audit Title, Authors & Frontmatter ----
        doc = "\\documentclass{article}\n\\title{TODO title}\n\\author{Author Name}\n\\begin{document}\nText\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        put(page, 'Text', 0)
        run_cmd(page, 'audit-title-authors-and-frontmatter')
        info = pop_info(page, 'pop-meta60')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-front:opens-modal', info is not None and info['jumps'] >= 5, str(info))
        check('audit-front:missing-date', 'Missing \\date{...}' in joined, joined)
        check('audit-front:missing-maketitle', 'Missing \\maketitle' in joined, joined)
        check('audit-front:missing-abstract', 'Missing abstract environment' in joined, joined)
        check('audit-front:missing-jel', 'Missing JEL classification and Keywords' in joined, joined)
        check('audit-front:placeholder-todo', 'Placeholder text: TODO' in joined, joined)
        check('audit-front:placeholder-author-name', 'Placeholder text: Author Name' in joined, joined)
        check('audit-front:read-only', src(page) == before)
        key(page, 'Escape', 150)

        doc = ("\\documentclass{article}\n\\title{A Paper}\n\\author{Jane Doe}\n\\date{2026}\n\\begin{document}\n\\maketitle\n"
               "\\begin{abstract}\nSummary.\n\\end{abstract}\n"
               "\\noindent\\textbf{JEL Classification:} C01 \\\\\n\\noindent\\textbf{Keywords:} growth\n"
               "\\section{Intro}\nTODO later in the body is not frontmatter.\n\\end{document}\n")
        load_doc(page, doc)
        put(page, 'Summary', 0)
        run_cmd(page, 'audit-title-authors-and-frontmatter')
        check('audit-front:clean-toast', 'look complete' in toast_text(page), toast_text(page))

        check('zero-console-errors', len(console_errors) == 0, str(console_errors))
        check('zero-page-errors', len(page_errors) == 0, str(page_errors))

        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    failed = len(results) - passed
    print(f"\n{passed} passed, {failed} failed")
    sys.exit(0 if failed == 0 else 1)


if __name__ == '__main__':
    main()
