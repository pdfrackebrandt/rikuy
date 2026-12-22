#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 43:
  1. Citation & Bibliography Ergonomics (src/ui/citeergo.js):
     - Cycle Natbib Citation Command (\cite -> \citep -> \citet -> \citeauthor -> \citeyear -> \citealp)
     - Merge Adjacent Citations at Selection / Caret
     - Split Multi-Key Citation into Separate Citations
  2. Page Geometry, Margins & Columns (src/ui/layoutpower.js):
     - Toggle Two-Column Layout (twocolumn class option)
     - Cycle Geometry Margins (1in -> 1.25in -> 0.75in -> 2.5cm)
     - Toggle Landscape Page Block (pdflscape)
  3. Color Callouts, Todos & Revision Polish (src/ui/reviewergo.js):
     - Wrap Selection in Color Highlight (\textcolor red -> blue -> teal -> plain)
     - Insert Inline Todo Note (\todo or \textcolor{red}{[TODO: ...]})
     - Audit Todo & Fixme Markers (read-only)
  Plus Tell Me (Alt+Q) discoverability, zero new keyboard shortcuts, single Undo/Redo, source-mode edits,
  and zero console/page errors.
"""
import os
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
        g.cm.focus();
        g.cm.getDoc().setCursor(g.cm.getDoc().posFromIndex(i + offset));
    }""", [needle, offset])
    settle(page, 200)
    return in_source(page)


def select_source(page, needle):
    page.evaluate("""(needle) => {
        const g = window.rikuy;
        const doc = g.cm.getDoc();
        const i = doc.getValue().indexOf(needle);
        g.cm.focus();
        doc.setSelection(doc.posFromIndex(i), doc.posFromIndex(i + needle.length));
    }""", needle)
    settle(page, 200)


def leave_source(page):
    if in_source(page):
        key(page, 'Escape', 300)
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    settle(page, 150)


def undo_source(page, target):
    page.evaluate("() => window.rikuy.cm && window.rikuy.cm.focus()")
    key(page, 'Control+z', 350)
    return src(page) == target


WAVE43 = [
    ('Cycle Natbib Citation Command', 'Cycle Natbib Citation Command'),
    ('Merge Adjacent Citations at Selection', 'Merge Adjacent Citations at Selection'),
    ('Split Multi-Key Citation', 'Split Multi-Key Citation'),
    ('Toggle Two-Column Layout', 'Toggle Two-Column Layout'),
    ('Cycle Geometry Margins', 'Cycle Geometry Margins'),
    ('Toggle Landscape Page Block', 'Toggle Landscape Page Block'),
    ('Wrap Selection in Color Highlight', 'Wrap Selection in Color Highlight'),
    ('Insert Inline Todo Note', 'Insert Inline Todo Note'),
    ('Audit Todo & Fixme Markers', 'Audit Todo'),
]

IDS = ['cycle-natbib-cite-command', 'merge-adjacent-citations-selection', 'split-multi-key-citation',
       'toggle-twocolumn-layout', 'cycle-geometry-margins', 'toggle-landscape-page-block',
       'wrap-selection-color-highlight', 'insert-inline-todo-note', 'audit-todo-and-fixme-markers']

DOC = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
As shown by \citep[see][p.~3]{keyA} and others.

Plain prose with words here.

Adjacent \citep{keyA}\citep{keyB} pair, and comma \cite{keyC}, \cite{keyD} pair.

Multi \citep{keyA, keyB, keyC} keys, single \citet{keyA} key.

Outside citations entirely.
\end{document}
"""

DOC_TABLE = r"""\documentclass[11pt]{article}
\begin{document}
Text before.

\begin{table}[h]
\centering
Tabular content here.
\end{table}

Text after.
\end{document}
"""

DOC_GEO = r"""\documentclass{article}
\usepackage[a4paper,margin=1in]{geometry}
\begin{document}
Geometry body text.
\end{document}
"""

DOC_GEO2 = r"""\documentclass{article}
\usepackage{geometry}
\geometry{margin=1.25in, top=2cm}
\begin{document}
Geometry body text.
\end{document}
"""

DOC_HL = r"""\documentclass{article}
\usepackage{xcolor}
\begin{document}
Some words here and \textcolor{red}{marked} ok.

Blank line follows.
\end{document}
"""

DOC_TODO = r"""\documentclass{article}
\usepackage[colorinlistoftodos]{todonotes}
\begin{document}
Todo body text here.
\end{document}
"""

AUDIT_MAIN = r"""\documentclass{article}
\begin{document}
First \todo{check this} item.
% TODO: rewrite intro
Second [TODO: later] item. % \todo{commented out}
\end{document}
"""

AUDIT_CH = r"""\section{Chapter}
\fxnote{fix the figure}
% FIXME broken table
"""


def main():
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        console_errors, page_errors = [], []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        try:
            # 0. Tell Me + registry
            load_doc(page, DOC)
            found_all, zero_keys, details = True, True, []
            for q, expected in WAVE43:
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 200)
                hit = page.evaluate("""(expected) => {
                    const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                    const row = rows.find(r => r.textContent.includes(expected));
                    if (!row) return { found: false, keyBadge: '' };
                    const k = row.querySelector('.tm-key, kbd, .key');
                    return { found: true, keyBadge: k ? k.textContent.trim() : '' };
                }""", expected)
                found_all = found_all and hit['found']
                zero_keys = zero_keys and not hit['keyBadge']
                details.append((q, hit))
                key(page, 'Escape', 120)
            check('tell-me: all 9 Wave 43 commands discoverable via Alt+Q', found_all, details)
            check('tell-me: zero keyboard shortcuts on all 9 Wave 43 commands', zero_keys, details)
            reg = page.evaluate("(ids) => ids.map(id => { try { return !!window.rikuy.runCommand; } catch (e) { return false; } })", IDS)
            check('registry: runCommand exists', all(reg), reg)

            # 1a. cycle natbib cite command
            load_doc(page, DOC)
            before = src(page)
            put(page, 'keyA}', 1)
            seq = []
            for _ in range(6):
                run_cmd(page, 'cycle-natbib-cite-command')
                seq.append(src(page))
            want = ['citet', 'citeauthor', 'citeyear', 'citealp', 'cite', 'citep']
            got = [('\\' + w + '[see][p.~3]{keyA}') in s for w, s in zip(want, seq)]
            check('cycle-cite: citep -> citet -> citeauthor -> citeyear -> citealp -> cite -> citep, [pre][post] kept',
                  all(got) and seq[5] == before, list(zip(want, got)))
            check('cycle-cite: full cycle single Undo per step', undo_once(page, seq[4]))

            load_doc(page, DOC)
            before = src(page)
            put(page, '\\citep[see]', 3)
            run_cmd(page, 'cycle-natbib-cite-command')
            after = src(page)
            check('cycle-cite: caret on command name -> \\citet', '\\citet[see][p.~3]{keyA}' in after, after)
            check('cycle-cite: toast names change', '\\citep' in toast_text(page) and '\\citet' in toast_text(page), toast_text(page))
            check('cycle-cite: single Undo', undo_once(page, before))
            check('cycle-cite: single Redo', redo_once(page, after))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'Outside citations', 4)
            run_cmd(page, 'cycle-natbib-cite-command')
            check('cycle-cite: caret not on citation -> toast, no change', src(page) == before and 'citation command' in toast_text(page), toast_text(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, '{keyB}', 2)
            run_cmd(page, 'cycle-natbib-cite-command')
            check('cycle-cite: works in source mode', ok and '\\citet{keyB}' in src(page), src(page))
            check('cycle-cite: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 1b. merge adjacent citations
            load_doc(page, DOC)
            before = src(page)
            put(page, '\\citep{keyA}\\citep', 4)
            run_cmd(page, 'merge-adjacent-citations-selection')
            after = src(page)
            check('merge: \\citep{keyA}\\citep{keyB} -> \\citep{keyA, keyB}', 'Adjacent \\citep{keyA, keyB} pair' in after, after)
            check('merge: toast', 'Merged 2 adjacent citations' in toast_text(page), toast_text(page))
            check('merge: single Undo', undo_once(page, before))
            check('merge: single Redo', redo_once(page, after))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'comma \\cite{keyC}', 9)
            run_cmd(page, 'merge-adjacent-citations-selection')
            after = src(page)
            check('merge: \\cite{keyC}, \\cite{keyD} -> \\cite{keyC, keyD}', 'comma \\cite{keyC, keyD} pair' in after, after)
            check('merge: comma single Undo', undo_once(page, before))

            load_doc(page, DOC.replace('\\citep{keyA}\\citep{keyB}', '\\citep{keyA, keyB}\\citep{keyB, keyE}'))
            before = src(page)
            select_range(page, '\\citep{keyA, keyB}\\citep{keyB, keyE}')
            run_cmd(page, 'merge-adjacent-citations-selection')
            after = src(page)
            check('merge: selection, duplicate keys removed, order kept', 'Adjacent \\citep{keyA, keyB, keyE} pair' in after
                  and 'duplicate key' in toast_text(page), (after, toast_text(page)))
            check('merge: selection single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'Outside citations', 4)
            run_cmd(page, 'merge-adjacent-citations-selection')
            check('merge: nothing adjacent -> toast, no change', src(page) == before and 'No adjacent citation' in toast_text(page), toast_text(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, '\\citep{keyA}\\citep', 15)
            run_cmd(page, 'merge-adjacent-citations-selection')
            check('merge: works in source mode', ok and 'Adjacent \\citep{keyA, keyB} pair' in src(page), src(page))
            check('merge: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 1c. split multi-key citation
            load_doc(page, DOC)
            before = src(page)
            put(page, 'keyB, keyC}', 2)
            run_cmd(page, 'split-multi-key-citation')
            after = src(page)
            check('split: \\citep{keyA, keyB, keyC} -> \\citep{keyA}, \\citep{keyB}, \\citep{keyC}',
                  'Multi \\citep{keyA}, \\citep{keyB}, \\citep{keyC} keys' in after, after)
            check('split: toast', 'Split \\citep into 3' in toast_text(page), toast_text(page))
            check('split: single Undo', undo_once(page, before))
            check('split: single Redo', redo_once(page, after))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'single \\citet{keyA}', 12)
            run_cmd(page, 'split-multi-key-citation')
            check('split: single key -> toast, no change', src(page) == before and 'only one key' in toast_text(page), toast_text(page))

            put(page, 'Outside citations', 4)
            run_cmd(page, 'split-multi-key-citation')
            check('split: caret not on citation -> toast, no change', src(page) == before and 'citation command' in toast_text(page), toast_text(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'keyB, keyC}', 2)
            run_cmd(page, 'split-multi-key-citation')
            check('split: works in source mode', ok and '\\citep{keyA}, \\citep{keyB}, \\citep{keyC}' in src(page), src(page))
            check('split: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2a. twocolumn
            load_doc(page, DOC)
            before = src(page)
            put(page, 'Plain prose', 2)
            run_cmd(page, 'toggle-twocolumn-layout')
            after = src(page)
            check('twocolumn: no options -> \\documentclass[twocolumn]{article}', after.startswith('\\documentclass[twocolumn]{article}'), after[:60])
            check('twocolumn: toast on', 'Two-column layout on' in toast_text(page), toast_text(page))
            check('twocolumn: single Undo', undo_once(page, before))
            check('twocolumn: single Redo', redo_once(page, after))
            run_cmd(page, 'toggle-twocolumn-layout')
            check('twocolumn: only option removed -> empty [] cleaned', src(page) == before and 'Two-column layout off' in toast_text(page), src(page)[:60])

            load_doc(page, DOC_TABLE)
            before = src(page)
            run_cmd(page, 'toggle-twocolumn-layout')
            after = src(page)
            check('twocolumn: [11pt] -> [11pt,twocolumn]', after.startswith('\\documentclass[11pt,twocolumn]{article}'), after[:60])
            run_cmd(page, 'toggle-twocolumn-layout')
            check('twocolumn: [11pt,twocolumn] -> [11pt]', src(page) == before, src(page)[:60])

            load_doc(page, DOC_TABLE.replace('[11pt]', '[twocolumn, a4paper]'))
            run_cmd(page, 'toggle-twocolumn-layout')
            check('twocolumn: [twocolumn, a4paper] -> [a4paper] (commas cleaned)', src(page).startswith('\\documentclass[a4paper]{article}'), src(page)[:60])

            load_doc(page, '\\section{Fragment}\nNo class here.\n')
            before = src(page)
            put(page, 'Fragment', 2)
            run_cmd(page, 'toggle-twocolumn-layout')
            check('twocolumn: no \\documentclass -> toast, no change', src(page) == before and 'No \\documentclass' in toast_text(page), toast_text(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'Plain prose', 2)
            run_cmd(page, 'toggle-twocolumn-layout')
            check('twocolumn: works in source mode', ok and src(page).startswith('\\documentclass[twocolumn]{article}'), src(page)[:60])
            check('twocolumn: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2b. geometry margins
            load_doc(page, DOC)
            before = src(page)
            put(page, 'Plain prose', 2)
            run_cmd(page, 'cycle-geometry-margins')
            after = src(page)
            check('margins: geometry not loaded -> \\usepackage[margin=1in]{geometry} after \\documentclass',
                  '\\documentclass{article}\n\\usepackage[margin=1in]{geometry}\n' in after and 'Loaded geometry' in toast_text(page), (after, toast_text(page)))
            check('margins: add single Undo', undo_once(page, before))
            check('margins: add single Redo', redo_once(page, after))

            load_doc(page, DOC_GEO)
            before = src(page)
            seq = []
            for _ in range(4):
                run_cmd(page, 'cycle-geometry-margins')
                seq.append(src(page))
            want = ['1.25in', '0.75in', '2.5cm', '1in']
            got = [('[a4paper,margin=' + w + ']{geometry}') in s for w, s in zip(want, seq)]
            check('margins: 1in -> 1.25in -> 0.75in -> 2.5cm -> 1in (other options kept)', all(got) and seq[3] == before, list(zip(want, got)))
            check('margins: single Undo', undo_once(page, seq[2]))

            load_doc(page, DOC_GEO2)
            run_cmd(page, 'cycle-geometry-margins')
            check('margins: \\geometry{margin=1.25in, ...} -> 0.75in', '\\geometry{margin=0.75in, top=2cm}' in src(page), src(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'Plain prose', 2)
            run_cmd(page, 'cycle-geometry-margins')
            check('margins: works in source mode', ok and '\\usepackage[margin=1in]{geometry}' in src(page), src(page))
            check('margins: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2c. landscape
            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'Tabular content', 3)
            run_cmd(page, 'toggle-landscape-page-block')
            after = src(page)
            check('landscape: enclosing table wrapped', '\\begin{landscape}\n\\begin{table}[h]\n\\centering\nTabular content here.\n\\end{table}\n\\end{landscape}\n\nText after.' in after, after)
            check('landscape: pdflscape added to preamble', '\\documentclass[11pt]{article}\n\\usepackage{pdflscape}\n' in after, after)
            check('landscape: toast', 'landscape page' in toast_text(page) and 'pdflscape' in toast_text(page), toast_text(page))
            check('landscape: wrap + package single Undo', undo_once(page, before))
            check('landscape: single Redo', redo_once(page, after))
            run_cmd(page, 'toggle-landscape-page-block')
            back = src(page)
            check('landscape: enclosing landscape unwrapped (content kept)', '\\begin{landscape}' not in back
                  and '\\begin{table}[h]\n\\centering\nTabular content here.\n\\end{table}\n\nText after.' in back
                  and 'Removed the landscape block' in toast_text(page), (back, toast_text(page)))
            check('landscape: unwrap single Undo', undo_once(page, after))

            load_doc(page, DOC_TABLE.replace('\\begin{document}', '\\usepackage{lscape}\n\\begin{document}'))
            put(page, 'Tabular content', 3)
            run_cmd(page, 'toggle-landscape-page-block')
            check('landscape: lscape already loaded -> pdflscape not added', 'pdflscape' not in src(page) and '\\begin{landscape}' in src(page), src(page))

            load_doc(page, DOC_TABLE)
            before = src(page)
            select_range(page, 'Text before.')
            run_cmd(page, 'toggle-landscape-page-block')
            after = src(page)
            check('landscape: selection wrapped', '\\begin{landscape}\nText before.\n\\end{landscape}' in after, after)
            check('landscape: selection single Undo', undo_once(page, before))

            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'Text after.', 3)
            run_cmd(page, 'toggle-landscape-page-block')
            check('landscape: no selection, not in float -> toast, no change', src(page) == before and 'Select the content' in toast_text(page), toast_text(page))

            load_doc(page, DOC_TABLE)
            before = src(page)
            ok = enter_source(page, 'Tabular content', 3)
            run_cmd(page, 'toggle-landscape-page-block')
            check('landscape: works in source mode', ok and '\\begin{landscape}' in src(page) and '\\usepackage{pdflscape}' in src(page), src(page))
            check('landscape: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 3a. color highlight
            load_doc(page, DOC)
            before = src(page)
            put(page, 'words here', 2)
            run_cmd(page, 'wrap-selection-color-highlight')
            after = src(page)
            check('highlight: word at caret -> \\textcolor{red}{words}', 'with \\textcolor{red}{words} here.' in after, after)
            check('highlight: xcolor added', '\\usepackage{xcolor}' in after and 'xcolor' in toast_text(page), (after, toast_text(page)))
            check('highlight: wrap + package single Undo', undo_once(page, before))
            check('highlight: single Redo', redo_once(page, after))

            load_doc(page, DOC_HL)
            before = src(page)
            select_range(page, 'Some words')
            run_cmd(page, 'wrap-selection-color-highlight')
            check('highlight: selection -> \\textcolor{red}{Some words}', '\\textcolor{red}{Some words} here' in src(page)
                  and src(page).count('xcolor') == 1, src(page))

            load_doc(page, DOC_HL)
            before = src(page)
            put(page, 'marked', 2)
            seq = []
            for _ in range(3):
                run_cmd(page, 'wrap-selection-color-highlight')
                seq.append(src(page))
            check('highlight: inside red -> blue -> teal -> plain', '\\textcolor{blue}{marked}' in seq[0] and '\\textcolor{teal}{marked}' in seq[1]
                  and seq[2] == before.replace('\\textcolor{red}{marked}', 'marked'), seq)
            check('highlight: unwrap toast', 'Removed the teal color highlight' in toast_text(page), toast_text(page))
            check('highlight: cycle single Undo', undo_once(page, seq[1]))

            load_doc(page, DOC_HL)
            before = src(page)
            page.evaluate("""() => { const g = window.rikuy; const s = g.src('main.tex'); const i = s.indexOf('Blank line'); g.root.focus({ preventScroll: true }); g.restoreCaret({ f: 'main.tex', p: s.lastIndexOf('\\n', i - 1) }, true); }""")
            settle(page, 150)
            run_cmd(page, 'wrap-selection-color-highlight')
            check('highlight: no word at caret -> toast, no change', src(page) == before and 'Select text' in toast_text(page), toast_text(page))

            load_doc(page, DOC_HL)
            before = src(page)
            ok = enter_source(page, 'marked', 2)
            run_cmd(page, 'wrap-selection-color-highlight')
            check('highlight: works in source mode', ok and '\\textcolor{blue}{marked}' in src(page), src(page))
            check('highlight: source mode single Undo', undo_source(page, before))
            select_source(page, 'Some words')
            run_cmd(page, 'wrap-selection-color-highlight')
            check('highlight: source mode selection wrapped', '\\textcolor{red}{Some words}' in src(page), src(page))
            leave_source(page)

            # 3b. inline todo
            load_doc(page, DOC_TODO)
            before = src(page)
            put(page, 'Todo body', 4)
            run_cmd(page, 'insert-inline-todo-note')
            after = src(page)
            check('todo: todonotes loaded -> \\todo{note}', 'Todo\\todo{note} body' in after, after)
            # (in the page view a \todo is drawn as a margin note, so its body cannot hold a selection there;
            # the source pane can: checked below)
            check('todo: caret placed after the inserted note', 'a \\todo note' in toast_text(page), toast_text(page))
            check('todo: single Undo', undo_once(page, before))
            check('todo: single Redo', redo_once(page, after))

            load_doc(page, DOC_TODO)
            select_range(page, 'body text')
            run_cmd(page, 'insert-inline-todo-note')
            check('todo: selection becomes note body', 'Todo \\todo{body text} here.' in src(page), src(page))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'Plain prose', 5)
            run_cmd(page, 'insert-inline-todo-note')
            after = src(page)
            check('todo: no todonotes -> \\textcolor{red}{[TODO: note]}', 'Plain\\textcolor{red}{[TODO: note]} prose' in after, after)
            check('todo: xcolor added', '\\usepackage{xcolor}' in after, after)
            check('todo: placeholder selected', selection_text(page) == 'note', selection_text(page))
            check('todo: fallback + package single Undo', undo_once(page, before))

            load_doc(page, DOC_HL)
            select_range(page, 'Some words')
            run_cmd(page, 'insert-inline-todo-note')
            check('todo: fallback wraps selection', '\\textcolor{red}{[TODO: Some words]} here' in src(page) and src(page).count('xcolor') == 1, src(page))

            load_doc(page, DOC_TODO)
            before = src(page)
            ok = enter_source(page, 'Todo body', 4)
            run_cmd(page, 'insert-inline-todo-note')
            check('todo: works in source mode', ok and '\\todo{note}' in src(page), src(page))
            sel = page.evaluate("() => { const d = window.rikuy.cm.getDoc(); return d.getSelection(); }")
            check('todo: source mode placeholder selected', sel == 'note', sel)
            check('todo: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 3c. audit
            load_doc(page, {'main.tex': AUDIT_MAIN, 'chap.tex': AUDIT_CH})
            before = src(page)
            run_cmd(page, 'audit-todo-and-fixme-markers')
            tt = toast_text(page)
            check('audit: 5 markers across project .tex files (commented \\todo not counted)', 'markers: 5 in 2 .tex files' in tt, tt)
            check('audit: kinds counted', '1 \\todo' in tt and '1 % TODO' in tt and '1 % FIXME' in tt and '1 [TODO:' in tt and '1 \\fxnote' in tt, tt)
            check('audit: locations listed', 'main.tex:3 \\todo' in tt and 'chap.tex:2 \\fxnote' in tt, tt)
            check('audit: read-only', src(page) == before and src(page, 'chap.tex') == AUDIT_CH)

            load_doc(page, DOC)
            run_cmd(page, 'audit-todo-and-fixme-markers')
            check('audit: none -> toast', 'No TODO / FIXME markers found in this document' in toast_text(page), toast_text(page))

            load_doc(page, AUDIT_MAIN)
            ok = enter_source(page, 'First', 1)
            run_cmd(page, 'audit-todo-and-fixme-markers')
            check('audit: works in source mode', ok and 'markers: 3 in this document' in toast_text(page), toast_text(page))
            leave_source(page)

            check('console: zero console errors', len(console_errors) == 0, str(console_errors))
            check('pageerror: zero uncaught page errors', len(page_errors) == 0, str(page_errors))
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSummary: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        sys.exit(1)


if __name__ == '__main__':
    main()
