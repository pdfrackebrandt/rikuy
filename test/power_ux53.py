#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 53:
  1. Econometric / Regression Specification & Identification (src/ui/regspec53.js):
     - Insert Econometric Regression Equation Scaffold
     - Insert IV / 2SLS First & Second Stage System
     - Audit Numbered Equations: Labels & References (read-only modal)
  2. Figures, Subfigures & Graphics Hygiene (src/ui/figergo53.js):
     - Insert Two-Panel Subfigure Layout
     - Cycle \includegraphics Width Preset
     - Audit Figures: Graphics Paths, Captions & Labels (read-only modal)
  3. List, Enumerate & Itemize Ergonomics (src/ui/listergo53.js):
     - Cycle List Environment (itemize / enumerate / description)
     - Sort Enclosing List Items Alphabetically
     - Toggle Selected Lines vs. itemize List
  Plus Tell Me (Alt+Q) discoverability, zero new keyboard shortcuts, single Undo/Redo,
  source-mode edits, and zero console/page errors.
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

WAVE53_IDS = [
    'insert-regression-spec-equation',
    'insert-iv-first-stage-system',
    'audit-equation-labels-and-refs',
    'insert-two-panel-subfigure-scaffold',
    'cycle-includegraphics-width-presets',
    'audit-figures-graphics-and-captions',
    'cycle-list-environment-kind',
    'sort-enclosing-list-items-alphabetically',
    'convert-lines-to-itemize-list',
]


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


def caret_line(page):
    return page.evaluate("""() => {
        const g = window.rikuy;
        const c = g.caretNow && g.caretNow();
        if (!c) return -1;
        return g.src(c.f).slice(0, Math.min(c.a, c.b)).split('\\n').length;
    }""")


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me discoverability & zero new shortcuts ----
        queries = [
            ('insert-regression-spec-equation', 'Insert Econometric Regression Equation Scaffold'),
            ('insert-iv-first-stage-system', 'Insert IV / 2SLS First & Second Stage System'),
            ('audit-equation-labels-and-refs', 'Audit Numbered Equations: Labels & References'),
            ('insert-two-panel-subfigure-scaffold', 'Insert Two-Panel Subfigure Layout'),
            ('cycle-includegraphics-width-presets', 'Cycle \\includegraphics Width Preset'),
            ('audit-figures-graphics-and-captions', 'Audit Figures: Graphics Paths, Captions & Labels'),
            ('cycle-list-environment-kind', 'Cycle List Environment (itemize / enumerate / description)'),
            ('sort-enclosing-list-items-alphabetically', 'Sort Enclosing List Items Alphabetically'),
            ('convert-lines-to-itemize-list', 'Toggle Selected Lines vs. itemize List'),
        ]
        for cid, q in queries:
            key(page, 'Alt+q', 220)
            page.keyboard.type(q, delay=8)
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

        import re as _re
        cmd_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'cmd', 'powerux53.js')).read()
        ids_in_src = _re.findall(r"id: '([^']+)'", cmd_src)
        check('tellme:all-registered-once', sorted(ids_in_src) == sorted(WAVE53_IDS), str(ids_in_src))
        check('tellme:zero-new-shortcuts', 'keys:' not in cmd_src and not _re.search(r"\bkeys\b", cmd_src))

        base_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "\\section{Model}\n"
            "Anchor line for specs.\n"
            "\\end{document}\n"
        )

        # ---- 1a. Regression equation scaffold ----
        load_doc(page, base_doc)
        before = src(page)
        put(page, 'Anchor line for specs.', len('Anchor line for specs.'))
        run_cmd(page, 'insert-regression-spec-equation')
        after = src(page)
        check('regspec:equation-env', '\\begin{equation}' in after and '\\end{equation}' in after)
        check('regspec:formula', "Y_{it} = \\alpha_i + \\gamma_t + \\beta D_{it} + X_{it}'\\delta + \\varepsilon_{it}" in after)
        check('regspec:label', '\\label{eq:spec}' in after)
        check('regspec:undo-single', undo_once(page, before))
        check('regspec:redo-single', redo_once(page, after))
        put(page, '\\end{equation}', len('\\end{equation}'))
        run_cmd(page, 'insert-regression-spec-equation')
        check('regspec:unique-label-2', '\\label{eq:spec2}' in src(page))
        # preamble refusal
        load_doc(page, base_doc)
        put(page, '\\documentclass', 3)
        run_cmd(page, 'insert-regression-spec-equation')
        check('regspec:preamble-refused', src(page) == base_doc, src(page))

        # ---- 1b. IV first/second stage ----
        load_doc(page, base_doc)
        before = src(page)
        put(page, 'Anchor line for specs.', len('Anchor line for specs.'))
        run_cmd(page, 'insert-iv-first-stage-system')
        after = src(page)
        check('iv:align-env', '\\begin{align}' in after and '\\end{align}' in after)
        check('iv:labels', '\\label{eq:firststage}' in after and '\\label{eq:secondstage}' in after)
        check('iv:adds-amsmath', '\\usepackage{amsmath}' in after)
        check('iv:undo-single', undo_once(page, before))
        check('iv:redo-single', redo_once(page, after))
        put(page, '\\end{align}', len('\\end{align}'))
        run_cmd(page, 'insert-iv-first-stage-system')
        s2 = src(page)
        check('iv:unique-labels-2', '\\label{eq:firststage2}' in s2 and '\\label{eq:secondstage2}' in s2)
        check('iv:amsmath-not-duplicated', s2.count('\\usepackage{amsmath}') == 1)
        ams_doc = base_doc.replace('\\begin{document}', '\\usepackage{mathtools}\n\\begin{document}')
        load_doc(page, ams_doc)
        put(page, 'Anchor line for specs.', len('Anchor line for specs.'))
        run_cmd(page, 'insert-iv-first-stage-system')
        check('iv:mathtools-counts-as-amsmath', '\\usepackage{amsmath}' not in src(page))

        # ---- 1c. Equation audit ----
        eq_doc = (
            "\\documentclass{article}\n"
            "% \\begin{equation} commented \\end{equation}\n"
            "\\begin{document}\n"
            "From \\eqref{eq:clean} and \\cref{eq:multi}.\n"
            "\\begin{equation}\n  a = b \\label{eq:clean}\n\\end{equation}\n"
            "\\begin{equation}\n  c = d\n\\end{equation}\n"
            "\\begin{equation*}\n  starred = unnumbered\n\\end{equation*}\n"
            "\\begin{align}\n  x &= 1 \\label{eq:multi} \\\\\n  y &= 2 \\label{eq:orphan} \\\\\n  z &= 3 \\nonumber \\\\\n  w &= 4\n\\end{align}\n"
            "\\begin{verbatim}\n\\begin{gather}\n v = 1\n\\end{gather}\n\\end{verbatim}\n"
            "\\begin{multline}\n  p + q \\\\ + r \\label{eq:ml}\n\\end{multline}\n"
            "\\end{document}\n"
        )
        load_doc(page, eq_doc)
        before = src(page)
        run_cmd(page, 'audit-equation-labels-and-refs', 350)
        ep = pop_info(page, 'pop-equation-audit53')
        check('eq-audit:opens-6-rows', ep is not None and len(ep['rows']) == 6 and ep['jumps'] == 6, str(ep))
        check('eq-audit:clean-ok', ep and any('eq:clean' in r and 'OK' in r for r in ep['rows']))
        check('eq-audit:missing-label', ep and sum('NO LABEL' in r for r in ep['rows']) == 2, str(ep and ep['rows']))
        check('eq-audit:unreferenced', ep and sum('UNREFERENCED' in r for r in ep['rows']) == 2, str(ep and ep['rows']))
        check('eq-audit:skips-starred-verbatim-comments-nonumber', ep and not any('starred' in r or 'v = 1' in r or 'commented' in r or 'z = 3' in r for r in ep['rows']))
        check('eq-audit:read-only', src(page) == before)
        if ep:
            page.click('.pop-equation-audit53 .chk-jump >> nth=1')
            settle(page, 250)
            check('eq-audit:jump-closes', page.evaluate("() => !document.querySelector('.pop-equation-audit53')"))
            check('eq-audit:jump-lands', caret_line(page) == 8, caret_line(page))
        load_doc(page, base_doc)
        run_cmd(page, 'audit-equation-labels-and-refs', 250)
        check('eq-audit:empty-toast', 'no numbered equation' in toast_text(page).lower(), toast_text(page))

        # ---- 2a. Two-panel subfigure ----
        load_doc(page, base_doc)
        before = src(page)
        put(page, 'Anchor line for specs.', len('Anchor line for specs.'))
        run_cmd(page, 'insert-two-panel-subfigure-scaffold')
        after = src(page)
        check('subfigure:figure-float', '\\begin{figure}[htbp]' in after and after.count('\\begin{subfigure}[b]{0.48\\textwidth}') == 2)
        check('subfigure:labels', '\\label{fig:panels}' in after and '\\label{fig:panel-a}' in after and '\\label{fig:panel-b}' in after)
        check('subfigure:adds-packages', '\\usepackage{graphicx}' in after and '\\usepackage{subcaption}' in after)
        check('subfigure:selects-caption', selection_text(page) == 'Caption for the two-panel figure', selection_text(page))
        check('subfigure:undo-single', undo_once(page, before))
        check('subfigure:redo-single', redo_once(page, after))
        put(page, '\\end{figure}', len('\\end{figure}'))
        run_cmd(page, 'insert-two-panel-subfigure-scaffold')
        s2 = src(page)
        check('subfigure:unique-labels-2', '\\label{fig:panels2}' in s2 and '\\label{fig:panel-a2}' in s2 and '\\label{fig:panel-b2}' in s2)
        check('subfigure:packages-not-duplicated', s2.count('\\usepackage{graphicx}') == 1 and s2.count('\\usepackage{subcaption}') == 1)

        # ---- 2b. Cycle includegraphics width ----
        gfx_doc = (
            "\\documentclass{article}\n"
            "\\usepackage{graphicx}\n"
            "\\begin{document}\n"
            "\\begin{figure}[htbp]\n"
            "  \\centering\n"
            "  \\includegraphics[width=0.5\\textwidth,trim=1 2 3 4,clip]{plot}\n"
            "  \\caption{Width test}\n"
            "\\end{figure}\n"
            "Plain paragraph away from graphics.\n"
            "\\includegraphics[height=3cm]{tall}\n"
            "\\includegraphics{bare}\n"
            "\\end{document}\n"
        )
        load_doc(page, gfx_doc)
        before = src(page)
        put(page, '\\caption{Width test}', 3)  # inside figure, not on the graphics line
        seen = []
        for i in range(6):
            run_cmd(page, 'cycle-includegraphics-width-presets')
            m = [l for l in src(page).split('\n') if '{plot}' in l][0]
            seen.append(m.strip())
        check('width:cycle-from-enclosing-figure', seen == [
            '\\includegraphics[width=0.75\\textwidth,trim=1 2 3 4,clip]{plot}',
            '\\includegraphics[width=0.9\\textwidth,trim=1 2 3 4,clip]{plot}',
            '\\includegraphics[width=\\linewidth,trim=1 2 3 4,clip]{plot}',
            '\\includegraphics[width=\\textwidth,trim=1 2 3 4,clip]{plot}',
            '\\includegraphics[width=0.5\\textwidth,trim=1 2 3 4,clip]{plot}',
            '\\includegraphics[width=0.75\\textwidth,trim=1 2 3 4,clip]{plot}',
        ], str(seen))
        check('width:undo-single', undo_once(page, before))
        put(page, '{tall}', 1)
        run_cmd(page, 'cycle-includegraphics-width-presets')
        check('width:adds-width-keeping-height', '\\includegraphics[width=0.75\\textwidth, height=3cm]{tall}' in src(page), src(page))
        put(page, '{bare}', 1)
        run_cmd(page, 'cycle-includegraphics-width-presets')
        check('width:adds-option-when-none', '\\includegraphics[width=0.75\\textwidth]{bare}' in src(page), src(page))
        put(page, 'Plain paragraph away', 3)
        b3 = src(page)
        run_cmd(page, 'cycle-includegraphics-width-presets')
        check('width:no-target-noop', src(page) == b3 and 'includegraphics' in toast_text(page), toast_text(page))

        # ---- 2c. Figure audit ----
        fig_doc = (
            "\\documentclass{article}\n"
            "\\usepackage{graphicx,subcaption,wrapfig}\n"
            "\\begin{document}\n"
            "See Figure~\\ref{fig:good}.\n"
            "\\begin{figure}[htbp]\n  \\includegraphics[width=\\linewidth]{good.pdf}\n  \\caption{Good}\n  \\label{fig:good}\n\\end{figure}\n"
            "\\begin{figure}\n  \\caption{No graphics}\n  \\label{fig:nographic}\n\\end{figure}\n"
            "\\begin{figure*}\n  \\includegraphics{/home/pedro/abs/plot.png}\n  \\label{fig:wide}\n\\end{figure*}\n"
            "\\begin{wrapfigure}{r}{0.4\\textwidth}\n  \\includegraphics{wrap}\n  \\caption{Wrap}\n\\end{wrapfigure}\n"
            "\\begin{figure}\n  \\centering\n  \\begin{subfigure}{0.48\\textwidth}\n    \\includegraphics{a}\n    \\caption{A}\n    \\label{fig:sub-a}\n  \\end{subfigure}\n  \\caption{Outer missing label}\n\\end{figure}\n"
            "\\end{document}\n"
        )
        load_doc(page, fig_doc)
        before = src(page)
        run_cmd(page, 'audit-figures-graphics-and-captions', 350)
        fp = pop_info(page, 'pop-figures-audit53')
        rows = fp['rows'] if fp else []
        check('fig-audit:opens-5-rows', fp is not None and len(rows) == 5 and fp['jumps'] == 5, str(fp))
        check('fig-audit:good-ok', any('fig:good' in r and 'OK' in r for r in rows), str(rows))
        check('fig-audit:no-graphics', any('NO GRAPHICS' in r and 'UNREFERENCED' in r for r in rows), str(rows))
        check('fig-audit:absolute-and-nocaption', any('figure*' in r and 'ABSOLUTE PATH' in r and 'NO CAPTION' in r and 'UNREFERENCED' in r for r in rows), str(rows))
        check('fig-audit:wrapfigure-no-label', any('wrapfigure' in r and 'NO FIG LABEL' in r for r in rows), str(rows))
        check('fig-audit:subfigure-labels-not-outer', any('NO FIG LABEL' in r and 'Outer' not in r and 'wrapfigure' not in r for r in rows), str(rows))
        check('fig-audit:read-only', src(page) == before)
        if fp:
            page.click('.pop-figures-audit53 .chk-jump >> nth=2')
            settle(page, 250)
            check('fig-audit:jump-closes', page.evaluate("() => !document.querySelector('.pop-figures-audit53')"))
            check('fig-audit:jump-lands', caret_line(page) == 14, caret_line(page))
        load_doc(page, base_doc)
        run_cmd(page, 'audit-figures-graphics-and-captions', 250)
        check('fig-audit:empty-toast', 'no figure' in toast_text(page).lower(), toast_text(page))

        # ---- 3a. Cycle list environment ----
        list_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "\\begin{itemize}\n"
            "  \\item Pear\n"
            "  \\item apple\n"
            "  \\begin{enumerate}\n"
            "    \\item inner two\n"
            "    \\item inner one\n"
            "  \\end{enumerate}\n"
            "  \\item Banana\n"
            "    continued banana line\n"
            "\\end{itemize}\n"
            "Outside lists.\n"
            "\\end{document}\n"
        )
        load_doc(page, list_doc)
        before = src(page)
        put(page, 'inner two', 2)
        run_cmd(page, 'cycle-list-environment-kind')
        s1 = src(page)
        check('cycle-list:innermost-enumerate-to-description', '\\begin{description}' in s1 and '\\end{description}' in s1 and '\\begin{itemize}' in s1, s1)
        check('cycle-list:undo-single', undo_once(page, before))
        put(page, 'Pear', 1)
        seq = []
        for i in range(3):
            run_cmd(page, 'cycle-list-environment-kind')
            s = src(page)
            seq.append(re_first_env(s))
        check('cycle-list:itemize-enumerate-description-itemize', seq == ['enumerate', 'description', 'itemize'], str(seq))
        put(page, 'Outside lists.', 2)
        b4 = src(page)
        run_cmd(page, 'cycle-list-environment-kind')
        check('cycle-list:outside-noop', src(page) == b4)

        # ---- 3b. Sort list ----
        load_doc(page, list_doc)
        before = src(page)
        put(page, 'Banana', 2)
        run_cmd(page, 'sort-enclosing-list-items-alphabetically')
        srt = src(page)
        ia, ip, ib = srt.find('\\item apple'), srt.find('\\item Banana'), srt.find('\\item Pear')
        check('sort-list:alphabetical', 0 <= ia < ip < ib, srt)
        check('sort-list:nested-kept-with-apple', srt.find('\\begin{enumerate}') > ia and srt.find('\\end{enumerate}') < ip, srt)
        check('sort-list:multiline-kept', 'continued banana line' in srt and srt.find('continued banana line') > ip and srt.find('continued banana line') < ib, srt)
        check('sort-list:undo-single', undo_once(page, before))
        check('sort-list:redo-single', redo_once(page, srt))
        run_cmd(page, 'sort-enclosing-list-items-alphabetically')
        check('sort-list:already-sorted-noop', src(page) == srt and 'already' in toast_text(page).lower(), toast_text(page))

        # ---- 3c. Lines <-> itemize ----
        lines_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "Intro paragraph.\n"
            "Alpha line\n"
            "\n"
            "Beta line\n"
            "Gamma line\n"
            "Outro paragraph.\n"
            "\\begin{enumerate}\n"
            "  \\item First item\n"
            "  \\item Second item\n"
            "\\end{enumerate}\n"
            "\\end{document}\n"
        )
        load_doc(page, lines_doc)
        before = src(page)
        select_range(page, 'Alpha line\n\nBeta line\nGamma line')
        run_cmd(page, 'convert-lines-to-itemize-list')
        wr = src(page)
        check('lines:wrapped', '\\begin{itemize}\n  \\item Alpha line\n  \\item Beta line\n  \\item Gamma line\n\\end{itemize}' in wr, wr)
        check('lines:wrap-undo-single', undo_once(page, before))
        check('lines:wrap-redo-single', redo_once(page, wr))
        put(page, 'Second item', 2)
        run_cmd(page, 'convert-lines-to-itemize-list')
        un = src(page)
        check('lines:unwrapped-enumerate', '\\begin{enumerate}' not in un and '\nFirst item\nSecond item\n' in un, un)
        check('lines:unwrap-undo-single', undo_once(page, wr))

        # ---- 4. Source mode ----
        load_doc(page, base_doc)
        ok_src = enter_source(page, 'Anchor line for specs.', len('Anchor line for specs.'))
        check('source:entered', ok_src)
        run_cmd(page, 'insert-regression-spec-equation')
        check('source:regspec-inserted', '\\begin{equation}' in src(page) and '\\label{eq:spec}' in src(page))
        run_cmd(page, 'insert-iv-first-stage-system')
        check('source:iv-inserted', '\\begin{align}' in src(page) and '\\usepackage{amsmath}' in src(page))
        leave_source(page)

        load_doc(page, gfx_doc)
        enter_source(page, '{bare}', 1)
        run_cmd(page, 'cycle-includegraphics-width-presets')
        check('source:width-cycle', '\\includegraphics[width=0.75\\textwidth]{bare}' in src(page), src(page))
        leave_source(page)

        load_doc(page, list_doc)
        enter_source(page, 'Pear', 1)
        run_cmd(page, 'cycle-list-environment-kind')
        check('source:cycle-list', src(page).startswith('\\documentclass{article}\n\\begin{document}\n\\begin{enumerate}'), src(page))
        leave_source(page)

        load_doc(page, lines_doc)
        enter_source(page, 'Second item', 2)
        run_cmd(page, 'convert-lines-to-itemize-list')
        check('source:unwrap-list', '\\begin{enumerate}' not in src(page) and 'First item' in src(page), src(page))
        leave_source(page)

        # ---- 5. Errors ----
        check('no-console-errors', len(console_errors) == 0, str(console_errors))
        check('no-page-errors', len(page_errors) == 0, str(page_errors))
        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f'\nSUMMARY: {passed}/{total} passed')
    sys.exit(0 if passed == total else 1)


def re_first_env(s):
    import re
    m = re.search(r'\\begin\{(itemize|enumerate|description)\}', s)
    return m.group(1) if m else None


if __name__ == '__main__':
    main()

