#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 42:
  1. Figures & Subfigures Power Tools (src/ui/figurepower.js):
     - Insert Subfigure Grid Template (2 panels side by side; adds subcaption when missing)
     - Cycle Float Placement Specifier on the enclosing figure/table
     - Audit Figures & Graphics (captions, labels, duplicates, unreferenced fig: labels, unsized graphics)
  2. Lists & Enumeration Ergonomics (src/ui/listergo42.js):
     - Cycle List Environment Type (itemize / enumerate / description)
     - Sort List Items Alphabetically
     - Toggle Compact List Spacing ([noitemsep, topsep=0pt]; adds enumitem when enabling)
  3. Math Environments & Equation Hygiene (src/ui/eqnhygiene.js):
     - Convert $...$ / $$...$$ to \(...\) / \[...\] (selection or document body; skips comments/verbatim)
     - Cycle Display Math Environment
     - Audit Math Delimiters & Equation Labels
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


WAVE42 = [
    ('Insert Subfigure Grid Template', 'Insert Subfigure Grid Template'),
    ('Cycle Float Placement Specifier', 'Cycle Float Placement Specifier'),
    ('Audit Figures & Graphics', 'Audit Figures & Graphics'),
    ('Cycle List Environment Type', 'Cycle List Environment Type'),
    ('Sort List Items Alphabetically', 'Sort List Items Alphabetically'),
    ('Toggle Compact List Spacing', 'Toggle Compact List Spacing'),
    ('Convert $...$ / $$...$$', 'Convert $...$ / $$...$$'),
    ('Cycle Display Math Environment', 'Cycle Display Math Environment'),
    ('Audit Math Delimiters', 'Audit Math Delimiters'),
]

IDS = ['insert-subfigure-grid-template', 'cycle-figure-placement-spec', 'audit-figures-and-graphics-paths',
       'cycle-list-environment-type', 'sort-list-items-alphabetically', 'toggle-compact-list-spacing',
       'convert-dollar-math-to-latex-delimiters', 'cycle-display-math-environment', 'audit-math-delimiters-and-labels']

DOC = r"""\documentclass{article}
\begin{document}
PLACEHOLDER

Plain prose outside everything.
\end{document}
"""

DOC_PKG = r"""\documentclass{article}
\usepackage{graphicx}
\usepackage[caption=false]{subcaption}
\usepackage{enumitem}
\begin{document}
PLACEHOLDER

Plain prose outside everything.
\end{document}
"""

DOC_FLOATS = r"""\documentclass{article}
\usepackage{graphicx}
\begin{document}
\begin{figure}
\includegraphics{nosize}
\caption{Has caption}
\label{fig:one}
\end{figure}
See Figure~\ref{fig:one}.

\begin{figure}[t]
\includegraphics[width=0.5\textwidth]{sized}
\label{fig:one}
\end{figure}

\begin{figure}[htbp]
\centering
\includegraphics[scale=0.5]{c}
\caption{Third}
\label{fig:lonely}
\end{figure}

\begin{table}[H]
\centering
\caption{A table}
\end{table}

Outside floats here.
\end{document}
"""

DOC_LIST = r"""\documentclass{article}
\begin{document}
\begin{itemize}
\item \textbf{Zeta} last
\item alpha first
  \begin{enumerate}
  \item inner two
  \item inner one
  \end{enumerate}
\item[K] Beta middle
  continues on a second line
\end{itemize}

\begin{enumerate}[label=\alph*]
\item only one
\end{enumerate}

\begin{description}
\item[Term] described
\item[Another] described too
\end{description}

Outside lists here.
\end{document}
"""

DOC_MATH = r"""\documentclass{article}
\begin{document}
Inline $x + y$ and display $$ a = b $$ and price \$5 and \( already \) ok.
% comment with $hidden$ dollars
\begin{verbatim}
verbatim $nope$ here
\end{verbatim}
Use \verb|$alsonope$| inline.

PRESELECT $p$ and $q$ ENDSELECT and outside $z$.
\end{document}
"""

DOC_DISP = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
\[
  a = b
\]

\begin{equation}
  c = d \label{eq:c}
\end{equation}

Inline $only$ here.

Outside math here.
\end{document}
"""

DOC_AUDIT_MATH = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
Good \( x \) and \[ y \] and $\left( z \right)$.

Broken \( open \] here and an unmatched $ sign
and $\left( w $ too.

\begin{equation}
  a \label{eq:dup}
\end{equation}
\begin{align}
  b \label{eq:dup} \\
  c \label{eq:unused}
\end{align}
\begin{equation}
  d \label{eq:used}
\end{equation}
See \eqref{eq:used}.
\end{document}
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
            for q, expected in WAVE42:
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
            check('tell-me: all 9 Wave 42 commands discoverable via Alt+Q', found_all, details)
            check('tell-me: zero keyboard shortcuts on all 9 Wave 42 commands', zero_keys, details)
            reg = page.evaluate("(ids) => ids.map(id => !!window.rikuy.runCommand)", IDS)
            check('registry: runCommand exists', all(reg), reg)

            # 1a. subfigure grid template
            load_doc(page, DOC)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-subfigure-grid-template')
            after = src(page)
            check('subfigure-grid: figure with two side-by-side subfigures',
                  '\\begin{figure}[htbp]' in after and after.count('\\begin{subfigure}[b]{0.48\\textwidth}') == 2
                  and '\\end{subfigure}\\hfill' in after and after.count('\\includegraphics[width=\\textwidth]') == 2
                  and '\\end{figure}' in after, after)
            check('subfigure-grid: unique fig: labels for panels and main figure',
                  '\\label{fig:panel-a}' in after and '\\label{fig:panel-b}' in after and '\\label{fig:grid}' in after, after)
            check('subfigure-grid: subcaption (+graphicx) added to preamble',
                  '\\usepackage{subcaption}' in after and after.index('\\usepackage{subcaption}') < after.index('\\begin{document}'), after)
            check('subfigure-grid: inserted before PLACEHOLDER', after.index('\\end{figure}') < after.index('PLACEHOLDER'), after)
            check('subfigure-grid: main caption placeholder selected', selection_text(page) == 'Figure caption', selection_text(page))
            check('subfigure-grid: toast', 'subfigure grid' in toast_text(page), toast_text(page))
            check('subfigure-grid: single Undo restores body and preamble', undo_once(page, before))
            check('subfigure-grid: single Redo', redo_once(page, after))

            # packages already loaded: no duplicates; label collisions get -2
            load_doc(page, DOC_PKG.replace('PLACEHOLDER', '\\label{fig:grid}\n\nPLACEHOLDER'))
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-subfigure-grid-template')
            after = src(page)
            check('subfigure-grid: packages already loaded -> not added again',
                  after.count('subcaption}') == 1 and after.count('\\usepackage{graphicx}') == 1, after)
            check('subfigure-grid: existing fig:grid -> fig:grid-2', '\\label{fig:grid-2}' in after, after)
            check('subfigure-grid: loaded-packages single Undo', undo_once(page, before))

            # source mode
            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-subfigure-grid-template')
            after = src(page)
            check('subfigure-grid: works in source mode', ok and '\\begin{subfigure}[b]{0.48\\textwidth}' in after, (ok, after))
            check('subfigure-grid: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 1b. cycle placement
            load_doc(page, DOC_FLOATS)
            put(page, 'Has caption', 2)
            seq = []
            states = [src(page)]
            for _ in range(6):
                run_cmd(page, 'cycle-figure-placement-spec')
                s = src(page)
                seq.append(next(l for l in s.split('\n') if l.startswith('\\begin{figure')))
                states.append(s)
            check('placement: none -> [htbp] -> [t!] -> [H] -> [p] -> [b!] -> [htbp]',
                  seq == ['\\begin{figure}[htbp]', '\\begin{figure}[t!]', '\\begin{figure}[H]', '\\begin{figure}[p]',
                          '\\begin{figure}[b!]', '\\begin{figure}[htbp]'], seq)
            check('placement: [H] adds float package once', states[3].count('\\usepackage{float}') == 1
                  and states[3].index('\\usepackage{float}') < states[3].index('\\begin{document}'), states[3])
            check('placement: single Undo per step', undo_once(page, states[5]))
            check('placement: single Redo', redo_once(page, states[6]))

            load_doc(page, DOC_FLOATS)
            put(page, 'sized', 1)
            run_cmd(page, 'cycle-figure-placement-spec')
            check('placement: unknown spec [t] -> [htbp]', '\\begin{figure}[htbp]\n\\includegraphics[width=0.5\\textwidth]{sized}' in src(page), src(page))
            check('placement: toast names change', '[t] \u2192 [htbp]' in toast_text(page), toast_text(page))

            load_doc(page, DOC_FLOATS)
            before = src(page)
            put(page, 'A table', 1)
            run_cmd(page, 'cycle-figure-placement-spec')
            check('placement: table [H] -> [p]', '\\begin{table}[p]' in src(page), src(page))
            check('placement: table single Undo', undo_once(page, before))

            load_doc(page, DOC_FLOATS)
            before = src(page)
            put(page, 'Outside floats', 2)
            run_cmd(page, 'cycle-figure-placement-spec')
            check('placement: outside float -> toast, unchanged',
                  src(page) == before and 'inside a figure or table' in toast_text(page), toast_text(page))

            load_doc(page, DOC_FLOATS)
            before = src(page)
            ok = enter_source(page, 'Has caption', 2)
            run_cmd(page, 'cycle-figure-placement-spec')
            check('placement: works in source mode', ok and '\\begin{figure}[htbp]' in src(page), src(page))
            check('placement: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 1c. audit figures
            load_doc(page, DOC_FLOATS)
            before = src(page)
            put(page, 'Outside floats', 2)
            run_cmd(page, 'audit-figures-and-graphics-paths')
            tt = toast_text(page)
            check('fig-audit: summary counts', '3 figures' in tt and '1 missing caption' in tt and '0 missing label' in tt
                  and '1 duplicate fig: label (fig:one)' in tt and 'unreferenced fig: label' in tt and 'fig:lonely' in tt
                  and '3 \\includegraphics, 1 without' in tt, tt)
            check('fig-audit: read-only', src(page) == before)

            load_doc(page, DOC)
            run_cmd(page, 'audit-figures-and-graphics-paths')
            check('fig-audit: empty doc toast', 'no figure environments' in toast_text(page), toast_text(page))

            # 2a. cycle list type
            load_doc(page, DOC_LIST)
            before = src(page)
            put(page, 'inner two', 1)
            run_cmd(page, 'cycle-list-environment-type')
            mid = src(page)
            check('list-cycle: innermost enumerate -> description, outer itemize untouched',
                  '  \\begin{description}\n  \\item inner two' in mid and '  \\end{description}' in mid
                  and mid.startswith(before[:0]) and '\\begin{itemize}' in mid, mid)
            check('list-cycle: single Undo', undo_once(page, before))
            put(page, 'Zeta', 1)
            run_cmd(page, 'cycle-list-environment-type')
            a1 = src(page)
            run_cmd(page, 'cycle-list-environment-type')
            a2 = src(page)
            run_cmd(page, 'cycle-list-environment-type')
            a3 = src(page)
            check('list-cycle: itemize -> enumerate -> description -> itemize',
                  a1.startswith('\\documentclass{article}\n\\begin{document}\n\\begin{enumerate}\n') and '\\end{enumerate}\n\n\\begin{enumerate}[label' in a1
                  and a2.startswith('\\documentclass{article}\n\\begin{document}\n\\begin{description}\n')
                  and a3 == before, (a1, a2, a3))
            check('list-cycle: toast', 'description \u2192 itemize' in toast_text(page), toast_text(page))
            check('list-cycle: one Undo per cycle', undo_once(page, a2))

            load_doc(page, DOC_LIST)
            before = src(page)
            put(page, 'Outside lists', 2)
            run_cmd(page, 'cycle-list-environment-type')
            check('list-cycle: outside list -> toast, unchanged', src(page) == before and 'inside an itemize' in toast_text(page), toast_text(page))

            load_doc(page, DOC_LIST)
            before = src(page)
            ok = enter_source(page, 'Zeta', 1)
            run_cmd(page, 'cycle-list-environment-type')
            check('list-cycle: works in source mode', ok and '\\begin{enumerate}\n\\item \\textbf{Zeta}' in src(page), src(page))
            check('list-cycle: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2b. sort list items
            load_doc(page, DOC_LIST)
            before = src(page)
            put(page, 'Zeta', 1)
            run_cmd(page, 'sort-list-items-alphabetically')
            after = src(page)
            want = ('\\begin{itemize}\n\\item alpha first\n  \\begin{enumerate}\n  \\item inner two\n  \\item inner one\n'
                    '  \\end{enumerate}\n\\item[K] Beta middle\n  continues on a second line\n\\item \\textbf{Zeta} last\n\\end{itemize}')
            check('list-sort: top-level items sorted, nested list + multi-line body + \\item[..] kept', want in after, after)
            check('list-sort: toast', 'Sorted 3 items' in toast_text(page), toast_text(page))
            check('list-sort: single Undo', undo_once(page, before))
            check('list-sort: single Redo', redo_once(page, after))
            run_cmd(page, 'sort-list-items-alphabetically')
            check('list-sort: already sorted -> toast, unchanged', src(page) == after and 'already' in toast_text(page), toast_text(page))

            load_doc(page, DOC_LIST)
            before = src(page)
            put(page, 'only one', 1)
            run_cmd(page, 'sort-list-items-alphabetically')
            check('list-sort: fewer than 2 items -> toast, unchanged', src(page) == before and 'fewer than 2' in toast_text(page), toast_text(page))
            put(page, 'Outside lists', 2)
            run_cmd(page, 'sort-list-items-alphabetically')
            check('list-sort: outside list -> toast, unchanged', src(page) == before and 'inside an itemize' in toast_text(page), toast_text(page))

            load_doc(page, DOC_LIST)
            before = src(page)
            ok = enter_source(page, 'Zeta', 1)
            run_cmd(page, 'sort-list-items-alphabetically')
            check('list-sort: works in source mode', ok and '\\begin{itemize}\n\\item alpha first' in src(page), src(page))
            check('list-sort: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2c. compact list spacing
            load_doc(page, DOC_LIST)
            before = src(page)
            put(page, 'Zeta', 1)
            run_cmd(page, 'toggle-compact-list-spacing')
            on = src(page)
            check('compact: adds [noitemsep, topsep=0pt] and enumitem to preamble',
                  '\\begin{itemize}[noitemsep, topsep=0pt]' in on and '\\usepackage{enumitem}' in on
                  and on.index('\\usepackage{enumitem}') < on.index('\\begin{document}'), on)
            check('compact: toast on', 'Compact spacing on' in toast_text(page), toast_text(page))
            check('compact: single Undo restores body and preamble', undo_once(page, before))
            check('compact: single Redo', redo_once(page, on))
            put(page, 'Zeta', 1)
            run_cmd(page, 'toggle-compact-list-spacing')
            check('compact: toggles off cleanly', src(page) == on.replace('\\begin{itemize}[noitemsep, topsep=0pt]', '\\begin{itemize}')
                  and 'Compact spacing off' in toast_text(page), src(page))

            load_doc(page, DOC_LIST)
            before = src(page)
            put(page, 'only one', 1)
            run_cmd(page, 'toggle-compact-list-spacing')
            merged = src(page)
            check('compact: merges with existing optional args', '\\begin{enumerate}[label=\\alph*, noitemsep, topsep=0pt]' in merged, merged)
            put(page, 'only one', 1)
            run_cmd(page, 'toggle-compact-list-spacing')
            check('compact: removing keeps the other options', src(page) == before.replace('\\documentclass{article}\n', '\\documentclass{article}\n\\usepackage{enumitem}\n', 1), src(page))

            load_doc(page, DOC_PKG)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-subfigure-grid-template')  # ensure page fine; reload below
            load_doc(page, DOC_LIST.replace('\\begin{description}', '\\begin{description}[noitemsep,topsep=0pt]'))
            put(page, 'described too', 1)
            run_cmd(page, 'toggle-compact-list-spacing')
            check('compact: description with compact options -> removed', '\\begin{description}\n\\item[Term]' in src(page), src(page))

            load_doc(page, DOC_LIST)
            before = src(page)
            put(page, 'Outside lists', 2)
            run_cmd(page, 'toggle-compact-list-spacing')
            check('compact: outside list -> toast, unchanged', src(page) == before and 'inside an itemize' in toast_text(page), toast_text(page))

            load_doc(page, DOC_LIST)
            before = src(page)
            ok = enter_source(page, 'Zeta', 1)
            run_cmd(page, 'toggle-compact-list-spacing')
            check('compact: works in source mode', ok and '\\begin{itemize}[noitemsep, topsep=0pt]' in src(page), src(page))
            check('compact: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 3a. dollar conversion
            load_doc(page, DOC_MATH)
            before = src(page)
            put(page, 'Inline', 0)
            run_cmd(page, 'convert-dollar-math-to-latex-delimiters')
            after = src(page)
            check('dollars: body $..$ -> \\(..\\), $$..$$ -> \\[..\\]',
                  'Inline \\(x + y\\) and display \\[ a = b \\]' in after and 'outside \\(z\\)' in after, after)
            check('dollars: escaped \\$, comments, verbatim, \\verb untouched',
                  'price \\$5' in after and '% comment with $hidden$ dollars' in after and 'verbatim $nope$ here' in after
                  and '\\verb|$alsonope$|' in after and '\\( already \\)' in after, after)
            check('dollars: toast with count', 'Converted 5 math spans' in toast_text(page), toast_text(page))
            check('dollars: single Undo', undo_once(page, before))
            check('dollars: single Redo', redo_once(page, after))
            put(page, 'Inline', 0)
            run_cmd(page, 'convert-dollar-math-to-latex-delimiters')
            check('dollars: already clean -> toast, unchanged', src(page) == after and 'already clean' in toast_text(page), toast_text(page))

            load_doc(page, DOC_MATH)
            before = src(page)
            select_range(page, 'PRESELECT $p$ and $q$ ENDSELECT')
            run_cmd(page, 'convert-dollar-math-to-latex-delimiters')
            after = src(page)
            check('dollars: selection only -> converts inside selection, leaves outside $z$',
                  'PRESELECT \\(p\\) and \\(q\\) ENDSELECT and outside $z$' in after and 'Inline $x + y$' in after
                  and 'in the selection' in toast_text(page), (after, toast_text(page)))
            check('dollars: selection single Undo', undo_once(page, before))

            load_doc(page, DOC_MATH)
            before = src(page)
            ok = enter_source(page, 'Inline', 0)
            run_cmd(page, 'convert-dollar-math-to-latex-delimiters')
            check('dollars: works in source mode', ok and '\\(x + y\\)' in src(page), src(page))
            check('dollars: source mode single Undo', undo_source(page, before))
            ok = enter_source(page, 'PRESELECT', 0)
            select_source(page, 'PRESELECT $p$ and $q$ ENDSELECT')
            run_cmd(page, 'convert-dollar-math-to-latex-delimiters')
            check('dollars: selection works in source mode', 'PRESELECT \\(p\\)' in src(page) and 'outside $z$' in src(page), src(page))
            leave_source(page)

            load_doc(page, DOC)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'convert-dollar-math-to-latex-delimiters')
            check('dollars: no math -> already clean toast', src(page) == before and 'already clean' in toast_text(page), toast_text(page))

            # 3b. cycle display math
            load_doc(page, DOC_DISP)
            put(page, 'a = b', 1)
            seq = [src(page)]
            for _ in range(5):
                run_cmd(page, 'cycle-display-math-environment')
                seq.append(src(page))
            heads = [next(l for l in s.split('\n')[3:6] if l.strip()) for s in seq]
            check('display-cycle: \\[..\\] -> equation -> equation* -> align -> align* -> \\[..\\]',
                  heads == ['\\[', '\\begin{equation}', '\\begin{equation*}', '\\begin{align}', '\\begin{align*}', '\\[']
                  and seq[5] == seq[0] and '\\end{align*}' in seq[4], heads)
            check('display-cycle: toast', 'align* \u2192 \\[...\\]' in toast_text(page), toast_text(page))
            check('display-cycle: single Undo', undo_once(page, seq[4]))
            check('display-cycle: single Redo', redo_once(page, seq[5]))

            load_doc(page, DOC_DISP)
            before = src(page)
            put(page, 'c = d', 1)
            run_cmd(page, 'cycle-display-math-environment')
            check('display-cycle: equation -> equation* keeps label', '\\begin{equation*}\n  c = d \\label{eq:c}\n\\end{equation*}' in src(page), src(page))
            check('display-cycle: equation single Undo', undo_once(page, before))

            load_doc(page, DOC_DISP)
            before = src(page)
            put(page, 'only', 1)
            run_cmd(page, 'cycle-display-math-environment')
            t1 = toast_text(page)
            put(page, 'Outside math', 2)
            run_cmd(page, 'cycle-display-math-environment')
            check('display-cycle: inline math / outside -> toast, unchanged',
                  src(page) == before and 'inside display math' in t1 and 'inside display math' in toast_text(page), (t1, toast_text(page)))

            load_doc(page, DOC_DISP)
            before = src(page)
            ok = enter_source(page, 'a = b', 1)
            run_cmd(page, 'cycle-display-math-environment')
            check('display-cycle: works in source mode', ok and '\\begin{equation}' in src(page), src(page))
            check('display-cycle: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 3c. audit math
            load_doc(page, DOC_AUDIT_MATH)
            before = src(page)
            run_cmd(page, 'audit-math-delimiters-and-labels')
            tt = toast_text(page)
            check('math-audit: reports delimiter problems, duplicate and unreferenced eq: labels',
                  'delimiter problem' in tt and '1 duplicate eq: label (eq:dup)' in tt
                  and 'unreferenced numbered eq: label' in tt and 'eq:unused' in tt and 'eq:used' not in tt, tt)
            check('math-audit: read-only', src(page) == before)

            clean_doc = DOC_DISP.replace(' \\label{eq:c}', '')
            load_doc(page, clean_doc)
            run_cmd(page, 'audit-math-delimiters-and-labels')
            check('math-audit: clean doc -> balanced summary', 'delimiters balanced' in toast_text(page), toast_text(page))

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
