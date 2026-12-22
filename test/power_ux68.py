#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 68 (probability notation, tcolorbox callouts, subfiles)."""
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


def show_file(page, f):
    page.evaluate("""(f) => { const g = window.rikuy; if (g.showSrcFile) g.showSrcFile(f); g.cur = f; }""", f)
    settle(page, 250)


def caret_index(page):
    return page.evaluate("""() => { const g = window.rikuy; const c = g.caretNow && g.caretNow(); return c ? c.a : -1; }""")

WAVE68 = [
    ('insert-probability-expression', 'Insert Probability Expression'),
    ('insert-distribution-notation', 'Insert Distribution Notation'),
    ('audit-probability-and-distribution-notation', 'Audit Probability & Distribution Notation'),
    ('insert-tcolorbox-callout', 'Insert tcolorbox Callout'),
    ('cycle-tcolorbox-style', 'Cycle tcolorbox Style'),
    ('audit-tcolorbox-callouts', 'Audit tcolorbox Callouts'),
    ('insert-subfiles-child-preamble', 'Insert subfiles Child Preamble'),
    ('insert-subfile-include', 'Insert \\subfile Include'),
    ('audit-subfiles-and-standalone', 'Audit subfiles & standalone Structure'),
]

BASE = "\\documentclass{article}\n\\begin{document}\nSpot here.\n\nMath $x + y$ end.\n\\end{document}\n"


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new shortcuts ----
        for cid, q in WAVE68:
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
        cmd_src = open(os.path.join(here, '..', 'src', 'cmd', 'powerux68.js')).read()
        ids_in_src = re.findall(r"id: '([^']+)'", cmd_src)
        check('tellme:all-registered-once', sorted(ids_in_src) == sorted(c for c, _ in WAVE68), str(ids_in_src))
        check('tellme:zero-new-shortcuts', 'keys:' not in cmd_src and 'keysMac' not in cmd_src and 'keysQuiet' not in cmd_src)
        index_src = open(os.path.join(here, '..', 'src', 'cmd', 'index.js')).read()
        check('registry:imported-from-index', "powerux68.js" in index_src)
        names = re.findall(r"name: '([^']+)'", cmd_src)
        syn = re.findall(r"'([^']*)'", ' '.join(re.findall(r"synonyms: \[([^\]]*)\]", cmd_src)))
        check('tellme:no-bul-subsequence-in-table-names', not any(re.search(r'b.*u.*l', n.lower()) and 'tabl' in n.lower() for n in names + syn), str(names))

        load_doc(page, BASE)
        put(page, 'Spot', 0)
        key(page, 'Alt+q', 220)
        page.keyboard.type('Insert Probability Expression', delay=6)
        settle(page, 200)
        key(page, 'Enter', 400)
        check('tellme:enter-runs-command', '$\\Pr\\left(  \\right)$' in src(page), src(page))

        # ---- 1a. Insert Probability Expression ----
        load_doc(page, BASE)
        before = src(page)
        put(page, 'Spot', 0)
        run_cmd(page, 'insert-probability-expression')
        after = src(page)
        check('prob:outside-math-wrapped', '$\\Pr\\left(  \\right)$Spot' in after, after)
        check('prob:undo-single-step', undo_once(page, before), src(page))
        check('prob:redo', redo_once(page, after), src(page))
        check('prob:second-undo', undo_once(page, before), src(page))

        put(page, 'x + y', 2)
        run_cmd(page, 'insert-probability-expression')
        check('prob:inside-math-unwrapped', '$x ' + chr(92) + 'Pr' + chr(92) + 'left(  ' + chr(92) + 'right)+ y$' in src(page), src(page))

        load_doc(page, BASE)
        before = src(page)
        enter_source(page, 'x + y', 0)
        page.evaluate("""() => { const d = window.rikuy.cm.getDoc(); const i = d.getValue().indexOf('x + y'); d.setSelection(d.posFromIndex(i), d.posFromIndex(i + 5)); }""")
        settle(page, 180)
        run_cmd(page, 'insert-probability-expression')
        leave_source(page)
        after = src(page)
        check('prob:wraps-selection-in-math', '$\\Pr\\left( x + y \\right)$' in after, after)
        check('prob:selection-undo', undo_once(page, before), src(page))

        load_doc(page, BASE)
        select_range(page, 'Spot here.')
        run_cmd(page, 'insert-probability-expression')
        check('prob:wraps-text-selection-in-dollars', '$\\Pr\\left( Spot here. \\right)$' in src(page), src(page))

        load_doc(page, BASE)
        ok = enter_source(page, 'Spot', 4)
        run_cmd(page, 'insert-probability-expression')
        check('prob:source-pane', ok and 'Spot$\\Pr\\left(  \\right)$' in src(page), src(page))
        leave_source(page)

        # ---- 1b. Insert Distribution Notation ----
        load_doc(page, BASE)
        before = src(page)
        put(page, 'Spot', 0)
        run_cmd(page, 'insert-distribution-notation')
        after = src(page)
        check('dist:outside-math-wrapped', '$X \\sim \\mathcal{N}(\\mu, \\sigma^2)$Spot' in after, after)
        check('dist:undo-single-step', undo_once(page, before), src(page))
        check('dist:redo', redo_once(page, after), src(page))

        load_doc(page, BASE)
        put(page, 'x + y', 5)
        run_cmd(page, 'insert-distribution-notation')
        check('dist:inside-math-unwrapped', '$x + yX \\sim \\mathcal{N}(\\mu, \\sigma^2)$' in src(page), src(page))

        load_doc(page, BASE)
        before = src(page)
        select_range(page, 'Spot')
        run_cmd(page, 'insert-distribution-notation')
        after = src(page)
        check('dist:selection-is-variable', '$Spot \\sim \\mathcal{N}(\\mu, \\sigma^2)$ here.' in after, after)
        check('dist:selection-undo', undo_once(page, before), src(page))

        # ---- 1c. Audit Probability & Distribution Notation ----
        doc = ("\\documentclass{article}\n\\begin{document}\nWe have $P(X > 0) = 1$ and $Pr(A)$ and \\(\\Pr(B)\\).\n\n"
               "Also $Y \\sim N(0, 1)$.\n\nOutside X \\sim Y here.\n\n% $P(comment)$\n\\end{document}\n")
        load_doc(page, doc)
        before = src(page)
        put(page, 'We have', 0)
        run_cmd(page, 'audit-probability-and-distribution-notation')
        info = pop_info(page, 'pop-prob68')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-prob:popup', info is not None, str(info))
        check('audit-prob:plain-P', 'Plain P( used as probability' in joined, joined)
        check('audit-prob:plain-Pr', 'Plain Pr( used as probability' in joined, joined)
        check('audit-prob:unsized-Pr', '\\Pr with unsized parentheses' in joined, joined)
        check('audit-prob:sim-outside', '\\sim outside math mode' in joined, joined)
        check('audit-prob:italic-N', 'Italic distribution name N(' in joined, joined)
        check('audit-prob:comment-ignored', 'comment' not in joined and info is not None and len(info['rows']) == 5, joined)
        check('audit-prob:jumps', info is not None and info['jumps'] == len(info['rows']), str(info))
        check('audit-prob:read-only', src(page) == before)
        if info and info['jumps']:
            page.evaluate("() => document.querySelector('.pop-prob68 .chk-jump').click()")
            settle(page, 300)
            check('audit-prob:jump-closes-popup', pop_info(page, 'pop-prob68') is None)
            check('audit-prob:jump-moves-caret', caret_index(page) == src(page).index('P(X'), caret_index(page))
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\n\\begin{document}\n$\\Pr\\left( X \\right)$ and $Y \\sim \\mathcal{N}(0, 1)$.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'and', 0)
        run_cmd(page, 'audit-probability-and-distribution-notation')
        check('audit-prob:clean-toast', 'looks clean' in toast_text(page), toast_text(page))

        # ---- 2a. Insert tcolorbox Callout ----
        load_doc(page, BASE)
        before = src(page)
        put(page, 'Spot', 0)
        run_cmd(page, 'insert-tcolorbox-callout')
        after = src(page)
        check('callout:inserted', '\\begin{tcolorbox}\n\n\\end{tcolorbox}\nSpot here.' in after, after)
        check('callout:package-added', '\\usepackage[most]{tcolorbox}\n\\begin{document}' in after, after)
        check('callout:undo-single-step', undo_once(page, before), src(page))
        check('callout:redo', redo_once(page, after), src(page))

        doc = "\\documentclass{article}\n\\usepackage{tcolorbox}\n\\begin{document}\nSpot here.\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'Spot', 0)
        run_cmd(page, 'insert-tcolorbox-callout')
        check('callout:no-duplicate-package', src(page).count('tcolorbox}') >= 1 and '\\usepackage[most]' not in src(page), src(page))

        load_doc(page, BASE)
        before = src(page)
        select_range(page, 'Spot here.')
        run_cmd(page, 'insert-tcolorbox-callout')
        after = src(page)
        check('callout:wraps-selection', '\\begin{tcolorbox}\nSpot here.\n\\end{tcolorbox}' in after, after)
        check('callout:wrap-undo', undo_once(page, before), src(page))

        child = "Chapter text.\n"
        main = "\\documentclass{book}\n\\begin{document}\n\\input{ch1}\n\\end{document}\n"
        load_doc(page, {'main.tex': main, 'ch1.tex': child})
        show_file(page, 'ch1.tex')
        put(page, 'Chapter', 0, 'ch1.tex')
        run_cmd(page, 'insert-tcolorbox-callout')
        check('callout:child-gets-box', '\\begin{tcolorbox}' in src(page, 'ch1.tex'), src(page, 'ch1.tex'))
        check('callout:package-goes-to-main', '\\usepackage[most]{tcolorbox}' in src(page, 'main.tex'), src(page, 'main.tex'))
        page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
        key(page, 'Control+z', 350)
        check('callout:cross-file-undo', src(page, 'ch1.tex') == child and src(page, 'main.tex') == main, src(page, 'ch1.tex') + ' / ' + src(page, 'main.tex'))

        # ---- 2b. Cycle tcolorbox Style ----
        doc = "\\documentclass{article}\n\\usepackage[most]{tcolorbox}\n\\begin{document}\n\\begin{tcolorbox}\nNote.\n\\end{tcolorbox}\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        put(page, 'Note.', 1)
        run_cmd(page, 'cycle-tcolorbox-style')
        s1 = src(page)
        check('cycle-box:plain-to-colback', '\\begin{tcolorbox}[colback=blue!5!white]\n' in s1, s1)
        check('cycle-box:undo', undo_once(page, before), src(page))
        run_cmd(page, 'cycle-tcolorbox-style')
        run_cmd(page, 'cycle-tcolorbox-style')
        s2 = src(page)
        check('cycle-box:colback-to-breakable', '\\begin{tcolorbox}[colback=blue!5!white,breakable]' in s2, s2)
        run_cmd(page, 'cycle-tcolorbox-style')
        check('cycle-box:breakable-to-plain', '\\begin{tcolorbox}\n' in src(page), src(page))

        doc = "\\documentclass{article}\n\\usepackage[most]{tcolorbox}\n\\begin{document}\n\\begin{tcolorbox}[colframe=red]\nNote.\n\\end{tcolorbox}\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'Note.', 1)
        run_cmd(page, 'cycle-tcolorbox-style')
        check('cycle-box:custom-options-to-colback', '\\begin{tcolorbox}[colback=blue!5!white]' in src(page), src(page))

        load_doc(page, BASE)
        before = src(page)
        put(page, 'Spot', 0)
        run_cmd(page, 'cycle-tcolorbox-style')
        check('cycle-box:outside-noop', src(page) == before and 'inside a tcolorbox' in toast_text(page), toast_text(page))

        # ---- 2c. Audit tcolorbox Callouts ----
        doc = "\\documentclass{article}\n\\begin{document}\n\\begin{tcolorbox}\nA\n\\end{tcolorbox}\n\n\\begin{tcolorbox}\nB\n\n\\end{tcolorbox}\n\\end{tcolorbox}\n\\end{document}\n"
        load_doc(page, doc)
        before = src(page)
        put(page, 'A', 0)
        run_cmd(page, 'audit-tcolorbox-callouts')
        info = pop_info(page, 'pop-box68')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-box:no-package', 'without the tcolorbox package' in joined, joined)
        check('audit-box:stray-end', 'Unmatched \\end{tcolorbox}' in joined, joined)
        check('audit-box:jumps', info is not None and info['jumps'] == len(info['rows']), str(info))
        check('audit-box:read-only', src(page) == before)
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\n\\usepackage{tcolorbox}\n\\begin{document}\n\\begin{tcolorbox}\nA\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'A', 0)
        run_cmd(page, 'audit-tcolorbox-callouts')
        info = pop_info(page, 'pop-box68')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-box:unclosed', 'Unclosed \\begin{tcolorbox}' in joined and 'without the tcolorbox package' not in joined, joined)
        key(page, 'Escape', 150)

        doc = "\\documentclass{article}\n\\usepackage{tcolorbox}\n\\begin{document}\n\\begin{tcolorbox}[colback=red]\nA\n\\end{tcolorbox}\n\\end{document}\n"
        load_doc(page, doc)
        put(page, 'A', 0)
        run_cmd(page, 'audit-tcolorbox-callouts')
        check('audit-box:clean-toast', 'look fine' in toast_text(page), toast_text(page))

        # ---- 3a. Insert subfiles Child Preamble ----
        child = "Chapter text.\n"
        main = "\\documentclass{book}\n\\usepackage{subfiles}\n\\begin{document}\n\\subfile{ch1}\n\\end{document}\n"
        load_doc(page, {'main.tex': main, 'ch1.tex': child})
        show_file(page, 'ch1.tex')
        put(page, 'Chapter', 0, 'ch1.tex')
        run_cmd(page, 'insert-subfiles-child-preamble')
        after = src(page, 'ch1.tex')
        check('child:preamble-inserted', after == "\\documentclass[main]{subfiles}\n\\begin{document}\nChapter text.\n\\end{document}\n", after)
        page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
        key(page, 'Control+z', 350)
        check('child:undo-single-step', src(page, 'ch1.tex') == child, src(page, 'ch1.tex'))
        key(page, 'Control+y', 350)
        check('child:redo', src(page, 'ch1.tex') == after, src(page, 'ch1.tex'))
        run_cmd(page, 'insert-subfiles-child-preamble')
        check('child:existing-class-noop', src(page, 'ch1.tex') == after and 'already has' in toast_text(page), toast_text(page))

        load_doc(page, {'thesis.tex': main.replace('book', 'book'), 'ch1.tex': 'Chapter text.'}, main='thesis.tex')
        show_file(page, 'ch1.tex')
        put(page, 'Chapter', 0, 'ch1.tex')
        run_cmd(page, 'insert-subfiles-child-preamble')
        after = src(page, 'ch1.tex')
        check('child:main-name-and-missing-end', after.startswith('\\documentclass[thesis]{subfiles}\n') and after.endswith('\\end{document}\n'), after)

        load_doc(page, {'main.tex': main, 'ch1.tex': 'root\nChapter text.\n'})
        show_file(page, 'ch1.tex')
        select_range(page, 'root', 'ch1.tex')
        run_cmd(page, 'insert-subfiles-child-preamble')
        check('child:selection-names-main', src(page, 'ch1.tex').startswith('\\documentclass[root]{subfiles}'), src(page, 'ch1.tex'))

        # ---- 3b. Insert \subfile Include ----
        load_doc(page, main)
        before = src(page)
        put(page, '\\subfile{ch1}', 0)
        run_cmd(page, 'insert-subfile-include')
        after = src(page)
        check('subfile:insert-empty', '\\subfile{}\\subfile{ch1}' in after, after)
        check('subfile:undo', undo_once(page, before), src(page))
        check('subfile:redo', redo_once(page, after), src(page))

        load_doc(page, "\\documentclass{book}\n\\usepackage{subfiles}\n\\begin{document}\nch2.tex\n\\end{document}\n")
        select_range(page, 'ch2.tex')
        run_cmd(page, 'insert-subfile-include')
        check('subfile:selection-target-drops-tex', '\n\\subfile{ch2}\n' in src(page), src(page))

        # ---- 3c. Audit subfiles & standalone Structure ----
        main_bad = "\\documentclass{book}\n\\begin{document}\n\\subfile{ch1}\n\\subfile{missing}\n\\subfile{}\n\\subfile{fig.pdf}\n\\end{document}\n"
        load_doc(page, {'main.tex': main_bad, 'ch1.tex': "\\documentclass[main]{subfiles}\n\\begin{document}\nX\n\\end{document}\n"})
        show_file(page, 'main.tex')
        before = src(page)
        put(page, '\\subfile{ch1}', 0)
        run_cmd(page, 'audit-subfiles-and-standalone')
        info = pop_info(page, 'pop-subf68')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-subf:main-without-package', '\\subfile used without the subfiles package' in joined, joined)
        check('audit-subf:missing-target', 'missing' in joined and 'not a project file' in joined, joined)
        check('audit-subf:empty-target', 'target is empty' in joined, joined)
        check('audit-subf:graphic-target', 'looks like a graphic' in joined, joined)
        check('audit-subf:valid-target-not-flagged', '\\subfile{ch1}:' not in joined, joined)
        check('audit-subf:jumps', info is not None and info['jumps'] == len(info['rows']), str(info))
        check('audit-subf:read-only', src(page) == before)
        key(page, 'Escape', 150)

        load_doc(page, {'main.tex': "\\documentclass{book}\n\\begin{document}\n\\input{ch1}\n\\end{document}\n",
                        'ch1.tex': "\\documentclass{subfiles}\n\\documentclass{article}\nX\n"})
        show_file(page, 'ch1.tex')
        before = src(page, 'ch1.tex')
        put(page, 'X', 0, 'ch1.tex')
        run_cmd(page, 'audit-subfiles-and-standalone')
        info = pop_info(page, 'pop-subf68')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-subf:child-main-lacks-package', 'main file lacks the subfiles package' in joined, joined)
        check('audit-subf:child-no-main-option', 'without the main file option' in joined, joined)
        check('audit-subf:child-duplicate-class', 'Duplicate \\documentclass' in joined, joined)
        check('audit-subf:child-no-begin', 'without \\begin{document}' in joined, joined)
        check('audit-subf:child-read-only', src(page, 'ch1.tex') == before)
        key(page, 'Escape', 150)

        load_doc(page, {'main.tex': "\\documentclass{book}\n\\usepackage{subfiles}\n\\begin{document}\n\\input{ch1}\n\\end{document}\n",
                        'ch1.tex': "\\documentclass[other]{subfiles}\n\\begin{document}\nX\n\\end{document}\n"})
        show_file(page, 'ch1.tex')
        put(page, 'X', 0, 'ch1.tex')
        run_cmd(page, 'audit-subfiles-and-standalone')
        info = pop_info(page, 'pop-subf68')
        joined = ' | '.join(info['rows']) if info else ''
        check('audit-subf:unknown-main-option', 'names a missing file' in joined, joined)
        key(page, 'Escape', 150)

        load_doc(page, {'main.tex': main, 'ch1.tex': "\\documentclass[main]{subfiles}\n\\begin{document}\nX\n\\end{document}\n"})
        show_file(page, 'ch1.tex')
        put(page, 'X', 0, 'ch1.tex')
        run_cmd(page, 'audit-subfiles-and-standalone')
        check('audit-subf:clean-toast', 'look fine' in toast_text(page), toast_text(page))

        check('zero-console-errors', len(console_errors) == 0, str(console_errors))
        check('zero-page-errors', len(page_errors) == 0, str(page_errors))

        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    failed = len(results) - passed
    print(f"\n{passed} passed, {failed} failed")
    sys.exit(0 if failed == 0 else 1)


if __name__ == '__main__':
    main()
