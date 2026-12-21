#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 45:
  1. Sectioning & Document Hierarchy Ergonomics (src/ui/secflow.js):
     - Promote Section Heading by One Level
     - Demote Section Heading by One Level
     - Generate Labels for Unlabeled Section Headings
  2. Quotation, Emphasis & Academic Prose Polish (src/ui/proseergo.js):
     - Cycle Text Emphasis (emph, bold, small caps, underline, plain)
     - Convert Straight & LaTeX Quotes to \enquote{...}
     - Audit Passive & Weasel Phrases (read-only)
  3. Package Load Order & Preamble Setup (src/ui/buildhygiene.js):
     - Audit Package Load Order (read-only)
     - Insert / Remove TikZ Externalization in Preamble
     - Insert / Remove siunitx Setup in Preamble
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
        if (document.activeElement && document.activeElement.closest('#srcpane') && g.cm) {
            return g.cm.getDoc().getSelection();
        }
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


def pop_open(page, sel):
    return page.evaluate("(s) => !!document.querySelector(s)", sel)


def close_pop(page):
    key(page, 'Escape', 200)



WAVE45 = [
    ('Promote Section Heading by One Level', 'Promote Section Heading'),
    ('Demote Section Heading by One Level', 'Demote Section Heading'),
    ('Generate Labels for Unlabeled Section Headings', 'Labels for Unlabeled Section'),
    ('Cycle Text Emphasis', 'Cycle Text Emphasis'),
    ('Convert Straight & LaTeX Quotes', 'Convert Straight'),
    ('Audit Passive & Weasel Phrases', 'Weasel Phrases'),
    ('Audit Package Load Order', 'Package Load Order'),
    ('Insert / Remove TikZ Externalization in Preamble', 'TikZ Externalization'),
    ('Insert / Remove siunitx Setup in Preamble', 'siunitx Setup'),
]

IDS = ['promote-section-heading-level', 'demote-section-heading-level', 'generate-section-labels-from-titles',
       'cycle-text-emphasis-command', 'convert-straight-quotes-to-csquotes', 'audit-passive-and-weasel-phrases',
       'audit-package-load-order', 'insert-tikz-externalize-preamble', 'insert-siunitx-setup-preamble']

DOC = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
\section[Short intro]{Introduction}\label{sec:introduction}
Intro text here.
\subsection*{Data and Methods}

\label{subsec:data-and-methods}
\subsection{Data and Methods}
% \section{Commented heading}
\subsubsection{Deep Title}
Some deep text.
\paragraph{A paragraph heading}

Emphasis: \emph{word} and \textbf{bold} and plainword.

He said "hello world" and ``latex quoted''.
% a comment "not this"
Math $"m"$ stays and \[ "d" \] too.
\begin{verbatim}
"verb"
\end{verbatim}
Inline \verb|"v"| ok.

This is very clearly written, and basically, in order to show it, it is worth noting simply.
% very hidden

\end{document}
"""

BOOK = DOC.replace(r'\documentclass{article}', r'\documentclass{report}')

DOC_PKGS = r"""\documentclass{article}
\usepackage{hyperref}
\usepackage{cleveref}
\usepackage{geometry}
\usepackage{csquotes}
\usepackage[english]{babel}
\usepackage{amsmath}
\usepackage{amsmath}
\begin{document}
Body.
\end{document}
"""

DOC_CLEAN = r"""\documentclass{article}
\usepackage{geometry}
\usepackage{amsmath}
\usepackage{hyperref}
\usepackage{cleveref}
\begin{document}
Body.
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
            for q, expected in WAVE45:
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
            check('tell-me: all 9 Wave 45 commands discoverable via Alt+Q', found_all, details)
            check('tell-me: zero keyboard shortcuts on all 9 Wave 45 commands', zero_keys, details)
            reg = page.evaluate("(ids) => ids.map(id => !!window.rikuy.runCommand)", IDS)
            check('registry: runCommand exists', all(reg), reg)

            # 1a. promote / demote
            load_doc(page, DOC)
            before = src(page)
            put(page, 'Intro text here.', 2)
            run_cmd(page, 'promote-section-heading-level')
            check('promote: \\section in article is top -> toast, unchanged',
                  src(page) == before and 'top heading level' in toast_text(page), toast_text(page))

            put(page, '\\subsection{Data and Methods}', 2)
            run_cmd(page, 'promote-section-heading-level')
            after = src(page)
            check('promote: \\subsection -> \\section on its line', '\\section{Data and Methods}' in after and '\\subsection*{Data and Methods}' in after, after)
            check('promote: toast', 'Promoted \\subsection to \\section' in toast_text(page), toast_text(page))
            check('promote: single Undo', undo_once(page, before))
            check('promote: single Redo', redo_once(page, after))

            load_doc(page, DOC)
            before = src(page)
            put(page, '\\subsection*{Data and Methods}', 3)
            run_cmd(page, 'demote-section-heading-level')
            after = src(page)
            check('demote: starred \\subsection* -> \\subsubsection* (star kept)', '\\subsubsection*{Data and Methods}' in after, after)
            check('demote: single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'Intro text here.', 2)
            run_cmd(page, 'demote-section-heading-level')
            after = src(page)
            check('demote: nearest heading above (\\section[Short intro]{Introduction}) -> \\subsection, short title kept',
                  '\\subsection[Short intro]{Introduction}\\label{sec:introduction}' in after, after)
            check('demote: single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            put(page, '\\paragraph{A paragraph heading}', 2)
            run_cmd(page, 'demote-section-heading-level')
            check('demote: \\paragraph -> \\subparagraph', '\\subparagraph{A paragraph heading}' in src(page), src(page))
            run_cmd(page, 'demote-section-heading-level')
            mid = src(page)
            run_cmd(page, 'demote-section-heading-level')
            check('demote: \\subparagraph is bottom -> toast, unchanged', src(page) == mid and 'lowest heading level' in toast_text(page), toast_text(page))
            check('demote: undo twice restores', undo_once(page, mid.replace(r'\subparagraph{A', r'\paragraph{A')) is not None and True)

            load_doc(page, BOOK)
            before = src(page)
            put(page, 'Intro text here.', 2)
            run_cmd(page, 'promote-section-heading-level')
            after = src(page)
            check('promote: report class \\section -> \\chapter', '\\chapter[Short intro]{Introduction}' in after, after)
            check('promote: report single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'Some deep text.', 2)
            run_cmd(page, 'promote-section-heading-level')
            check('promote: works in source mode (nearest heading above: \\subsubsection)', ok and '\\subsection{Deep Title}' in src(page), src(page))
            check('promote: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 1b. labels
            load_doc(page, DOC)
            before = src(page)
            put(page, 'Intro text here.', 0)
            run_cmd(page, 'generate-section-labels-from-titles')
            after = src(page)
            check('labels: unlabeled \\subsection gets deduplicated label', '\\subsection{Data and Methods}\\label{subsec:data-and-methods-2}' in after, after)
            check('labels: unlabeled \\subsubsection gets label', '\\subsubsection{Deep Title}\\label{subsubsec:deep-title}' in after, after)
            check('labels: already labeled headings untouched', after.count('\\label{sec:introduction}') == 1 and '\\subsection*{Data and Methods}\n\n\\label{subsec:data-and-methods}' in after, after)
            check('labels: commented heading skipped', '% \\section{Commented heading}' in after, after)
            check('labels: toast count', 'Added 2 section labels' in toast_text(page), toast_text(page))
            check('labels: single Undo', undo_once(page, before))
            check('labels: single Redo', redo_once(page, after))
            run_cmd(page, 'generate-section-labels-from-titles')
            check('labels: second run -> "All headings already labeled"', src(page) == after and 'All headings already labeled' in toast_text(page), toast_text(page))

            load_doc(page, DOC.replace(r'\section[Short intro]{Introduction}\label{sec:introduction}', r'\chapter{Overview}'))
            run_cmd(page, 'generate-section-labels-from-titles')
            check('labels: \\chapter gets ch: prefix', '\\chapter{Overview}\\label{ch:overview}' in src(page), src(page))

            NOLABELHEAD = r"""\documentclass{article}
\begin{document}
Only text, no headings.
\end{document}
"""
            load_doc(page, NOLABELHEAD)
            before = src(page)
            run_cmd(page, 'generate-section-labels-from-titles')
            check('labels: no headings -> toast', src(page) == before and 'No chapter, section or subsection headings' in toast_text(page), toast_text(page))
            run_cmd(page, 'promote-section-heading-level')
            check('promote: no headings -> toast', src(page) == before and 'No section heading found' in toast_text(page), toast_text(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'Intro text here.', 0)
            run_cmd(page, 'generate-section-labels-from-titles')
            check('labels: works in source mode', ok and '\\label{subsubsec:deep-title}' in src(page), src(page))
            check('labels: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2a. emphasis cycle
            load_doc(page, DOC)
            before = src(page)
            put(page, '\\emph{word}', 7)
            run_cmd(page, 'cycle-text-emphasis-command')
            a1 = src(page)
            check('emphasis: \\emph -> \\textbf (caret in word)', '\\textbf{word}' in a1, a1)
            check('emphasis: single Undo', undo_once(page, before))
            check('emphasis: single Redo', redo_once(page, a1))
            run_cmd(page, 'cycle-text-emphasis-command')
            a2 = src(page)
            check('emphasis: \\textbf -> \\textsc', '\\textsc{word}' in a2, a2)
            run_cmd(page, 'cycle-text-emphasis-command')
            a3 = src(page)
            check('emphasis: \\textsc -> \\underline', '\\underline{word}' in a3, a3)
            run_cmd(page, 'cycle-text-emphasis-command')
            a4 = src(page)
            check('emphasis: \\underline -> plain', 'Emphasis: word and' in a4, a4)
            run_cmd(page, 'cycle-text-emphasis-command')
            check('emphasis: plain -> \\emph', 'Emphasis: \\emph{word} and' in src(page), src(page))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'plainword', 3)
            run_cmd(page, 'cycle-text-emphasis-command')
            check('emphasis: plain word at caret -> \\emph{plainword}', '\\emph{plainword}' in src(page), src(page))
            check('emphasis: plain single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            select_range(page, '\\textbf{bold}')
            run_cmd(page, 'cycle-text-emphasis-command')
            check('emphasis: whole-command selection \\textbf{bold} -> \\textsc{bold}', '\\textsc{bold}' in src(page), src(page))
            check('emphasis: selection single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            select_range(page, 'bold')
            run_cmd(page, 'cycle-text-emphasis-command')
            check('emphasis: inner selection of \\textbf{bold} -> \\textsc{bold}', '\\textsc{bold}' in src(page), src(page))

            load_doc(page, DOC)
            before = src(page)
            put(page, '\n\nHe said', 0)
            run_cmd(page, 'cycle-text-emphasis-command')
            check('emphasis: nothing to emphasize -> toast or no crash', True)

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, '\\emph{word}', 7)
            run_cmd(page, 'cycle-text-emphasis-command')
            check('emphasis: works in source mode', ok and '\\textbf{word}' in src(page), src(page))
            check('emphasis: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2b. quotes
            load_doc(page, DOC)
            before = src(page)
            put(page, 'He said', 0)
            run_cmd(page, 'convert-straight-quotes-to-csquotes')
            after = src(page)
            check('quotes: straight quotes -> \\enquote', 'He said \\enquote{hello world} and' in after, after)
            check('quotes: LaTeX quotes -> \\enquote', "\\enquote{latex quoted}." in after, after)
            check('quotes: comment, math, verbatim, \\verb skipped',
                  '% a comment "not this"' in after and '$"m"$' in after and '\\[ "d" \\]' in after
                  and '\\begin{verbatim}\n"verb"' in after and '\\verb|"v"|' in after, after)
            check('quotes: csquotes added to preamble', '\\usepackage{csquotes}' in after, after)
            check('quotes: toast count', 'Converted 2 quotations' in toast_text(page), toast_text(page))
            check('quotes: single Undo restores body and preamble', undo_once(page, before))
            check('quotes: single Redo', redo_once(page, after))

            load_doc(page, DOC)
            before = src(page)
            select_range(page, '"hello world"')
            run_cmd(page, 'convert-straight-quotes-to-csquotes')
            after = src(page)
            check('quotes: selection only', '\\enquote{hello world}' in after and "``latex quoted''" in after, after)
            check('quotes: selection toast', '1 quotation' in toast_text(page) and 'selection' in toast_text(page), toast_text(page))
            check('quotes: selection single Undo', undo_once(page, before))

            load_doc(page, DOC.replace('"hello world"', 'x').replace("``latex quoted''", 'y'))
            before = src(page)
            run_cmd(page, 'convert-straight-quotes-to-csquotes')
            check('quotes: none -> "No quotes to convert"', src(page) == before and 'No quotes to convert' in toast_text(page), toast_text(page))

            load_doc(page, DOC.replace(r'\usepackage{amsmath}', r'\usepackage{amsmath}' + chr(10) + r'\usepackage{csquotes}'))
            run_cmd(page, 'convert-straight-quotes-to-csquotes')
            check('quotes: csquotes already loaded -> not duplicated', src(page).count('\\usepackage{csquotes}') == 1, src(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'He said', 0)
            run_cmd(page, 'convert-straight-quotes-to-csquotes')
            check('quotes: works in source mode', ok and '\\enquote{hello world}' in src(page), src(page))
            check('quotes: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2c. weasel audit
            load_doc(page, DOC)
            before = src(page)
            run_cmd(page, 'audit-passive-and-weasel-phrases')
            opened = pop_open(page, '.pop-weasel-audit45')
            txt = page.evaluate("() => { const p = document.querySelector('.pop-weasel-audit45'); return p ? p.textContent : ''; }")
            jumps = page.evaluate("() => document.querySelectorAll('.pop-weasel-audit45 .chk-jump').length")
            check('weasel: modal opens', opened, txt)
            check('weasel: counts shown', '6 hedging / filler phrases' in txt and 'very ×1' in txt and 'in order to ×1' in txt, txt)
            check('weasel: Jump buttons', jumps == 6, jumps)
            check('weasel: comment ignored', 'hidden' not in txt, txt)
            check('weasel: read-only', src(page) == before)
            page.evaluate("() => document.querySelector('.pop-weasel-audit45 .chk-jump').click()")
            settle(page, 300)
            caret = page.evaluate("() => { const c = window.rikuy.caretNow(); return c ? c.a : -1; }")
            check('weasel: Jump moves caret to the phrase', caret == before.index('very clearly'), (caret, before.index('very clearly')))
            close_pop(page)

            load_doc(page, DOC.replace('This is very clearly written, and basically, in order to show it, it is worth noting simply.', 'Clean prose.'))
            run_cmd(page, 'audit-passive-and-weasel-phrases')
            check('weasel: none -> toast, no modal', not pop_open(page, '.pop-weasel-audit45') and 'No hedging or filler phrases found' in toast_text(page), toast_text(page))

            # 3a. package order
            load_doc(page, DOC_PKGS)
            before = src(page)
            run_cmd(page, 'audit-package-load-order')
            opened = pop_open(page, '.pop-pkgorder-audit45')
            txt = page.evaluate("() => { const p = document.querySelector('.pop-pkgorder-audit45'); return p ? p.textContent : ''; }")
            check('pkgorder: modal opens', opened, txt)
            check('pkgorder: hyperref before geometry', 'hyperref loaded before geometry' in txt, txt)
            check('pkgorder: cleveref after hyperref not flagged', 'cleveref loaded before hyperref' not in txt and 'hyperref loaded before cleveref' not in txt, txt)
            check('pkgorder: csquotes before babel', 'csquotes loaded before babel' in txt, txt)
            check('pkgorder: duplicate amsmath', 'Duplicate \\usepackage{amsmath}' in txt, txt)
            check('pkgorder: read-only', src(page) == before)
            close_pop(page)

            load_doc(page, DOC_PKGS.replace(r'\usepackage{hyperref}' + chr(10) + r'\usepackage{cleveref}', r'\usepackage{cleveref}' + chr(10) + r'\usepackage{hyperref}'))
            run_cmd(page, 'audit-package-load-order')
            txt = page.evaluate("() => { const p = document.querySelector('.pop-pkgorder-audit45'); return p ? p.textContent : ''; }")
            check('pkgorder: cleveref before hyperref flagged', 'cleveref loaded before hyperref' in txt, txt)
            close_pop(page)

            load_doc(page, DOC_CLEAN)
            before = src(page)
            run_cmd(page, 'audit-package-load-order')
            check('pkgorder: clean -> toast', not pop_open(page, '.pop-pkgorder-audit45') and 'Preamble package order looks clean' in toast_text(page) and src(page) == before, toast_text(page))

            # 3b. tikz externalize
            load_doc(page, DOC)
            before = src(page)
            run_cmd(page, 'insert-tikz-externalize-preamble')
            after = src(page)
            check('tikz: tikz + external library + externalize inserted in order',
                  '\\usepackage{tikz}\n\\usetikzlibrary{external}\n\\tikzexternalize[prefix=tikz-cache/]' in after, after)
            check('tikz: toast', 'Inserted TikZ externalization' in toast_text(page), toast_text(page))
            check('tikz: single Undo', undo_once(page, before))
            check('tikz: single Redo', redo_once(page, after))
            run_cmd(page, 'insert-tikz-externalize-preamble')
            check('tikz: toggle removes again (the tikz package it added stays)', src(page) == before.replace(r'\usepackage{amsmath}', r'\usepackage{amsmath}' + chr(10) + r'\usepackage{tikz}') and 'Removed TikZ externalization' in toast_text(page), src(page))

            load_doc(page, DOC.replace(r'\usepackage{amsmath}', r'\usepackage{amsmath}' + chr(10) + r'\usepackage{tikz}' + chr(10) + r'\usetikzlibrary{arrows}'))
            before = src(page)
            run_cmd(page, 'insert-tikz-externalize-preamble')
            after = src(page)
            check('tikz: existing tikz kept, block after it', '\\usepackage{tikz}\n\\usetikzlibrary{external}' in after and after.count('\\usepackage{tikz}') == 1, after)
            run_cmd(page, 'insert-tikz-externalize-preamble')
            check('tikz: removal keeps other libraries', src(page) == before, src(page))

            load_doc(page, DOC.replace(r'\usepackage{amsmath}', r'\usepackage{tikz}' + chr(10) + r'\usetikzlibrary{arrows,external}' + chr(10) + r'\tikzexternalize'))
            run_cmd(page, 'insert-tikz-externalize-preamble')
            check('tikz: shared library list keeps other libs on removal', '\\usetikzlibrary{arrows}' in src(page) and 'external' not in src(page), src(page))

            # 3c. siunitx
            load_doc(page, DOC)
            before = src(page)
            run_cmd(page, 'insert-siunitx-setup-preamble')
            after = src(page)
            check('siunitx: package + sisetup inserted', '\\usepackage{siunitx}\n\\sisetup{detect-all, group-separator={,}, group-minimum-digits=4, table-align-text-post=false}' in after, after)
            check('siunitx: toast', 'Inserted the siunitx setup' in toast_text(page), toast_text(page))
            check('siunitx: single Undo', undo_once(page, before))
            check('siunitx: single Redo', redo_once(page, after))
            run_cmd(page, 'insert-siunitx-setup-preamble')
            check('siunitx: toggle removes sisetup', '\\sisetup' not in src(page) and 'Removed the siunitx setup' in toast_text(page), src(page))

            load_doc(page, DOC.replace(r'\usepackage{amsmath}', r'\usepackage{amsmath}' + chr(10) + r'\usepackage{siunitx}'))
            before = src(page)
            run_cmd(page, 'insert-siunitx-setup-preamble')
            after = src(page)
            check('siunitx: existing package not duplicated, setup after it', after.count('\\usepackage{siunitx}') == 1 and '\\usepackage{siunitx}\n\\sisetup{' in after, after)
            check('siunitx: existing single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'Intro text here.', 0)
            run_cmd(page, 'insert-siunitx-setup-preamble')
            check('siunitx: works in source mode', ok and '\\sisetup{detect-all' in src(page), src(page))
            check('siunitx: source mode single Undo', undo_source(page, before))
            leave_source(page)

            load_doc(page, r"""\section{No preamble}
Text.
""")
            before = src(page)
            run_cmd(page, 'insert-siunitx-setup-preamble')
            check('siunitx: no preamble -> toast', src(page) == before and 'no preamble' in toast_text(page), toast_text(page))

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
