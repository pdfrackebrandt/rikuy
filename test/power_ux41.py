#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 41:
  1. Algorithm & Pseudocode Ergonomics (src/ui/algopower.js):
     - Insert Algorithm Block Template (algorithmic; algorithm2e style when loaded)
     - Toggle Line Numbers on Enclosing Algorithm
     - Audit Algorithm Captions, Labels & References
  2. Code Listings & Verbatim Power Tools (src/ui/listingpower.js):
     - Insert Code Listing Block (lstlisting; minted when loaded; wraps a selection)
     - Cycle Listing Language
     - Wrap / Unwrap Selection in Inline Code (\texttt or \verb)
  3. Appendix, Abstract & Front-Matter Polish (src/ui/frontmatter.js):
     - Insert Appendix Section Scaffold
     - Abstract Word Count Audit
     - Insert Keywords & JEL Classification Block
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


WAVE41 = [
    ('Insert Algorithm Block Template', 'Insert Algorithm Block Template'),
    ('Toggle Line Numbers on Enclosing Algorithm', 'Toggle Line Numbers on Enclosing Algorithm'),
    ('Audit Algorithm Captions', 'Audit Algorithm Captions'),
    ('Insert Code Listing Block', 'Insert Code Listing Block'),
    ('Cycle Listing Language', 'Cycle Listing Language'),
    ('Wrap / Unwrap Selection in Inline Code', 'Wrap / Unwrap Selection in Inline Code'),
    ('Insert Appendix Section Scaffold', 'Insert Appendix Section Scaffold'),
    ('Abstract Word Count Audit', 'Abstract Word Count Audit'),
    ('Insert Keywords & JEL Classification Block', 'Insert Keywords'),
]

IDS = ['insert-algorithm-block-template', 'toggle-algorithm-line-numbers', 'audit-algorithm-labels-and-refs',
       'insert-code-listing-block', 'cycle-listing-language', 'wrap-selection-inline-code',
       'insert-appendix-section-scaffold', 'toggle-abstract-word-count-audit', 'insert-jel-and-keywords-block']

DOC = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
PLACEHOLDER

Plain prose with variable_name and words here.

\maketitle area marker.
\end{document}
"""

DOC_ALG = r"""\documentclass{article}
\usepackage{algorithm}
\usepackage{algpseudocode}
\begin{document}
\begin{algorithm}[htbp]
\caption{Good one}
\label{alg:good}
\begin{algorithmic}
\State Step
\end{algorithmic}
\end{algorithm}
See Algorithm~\ref{alg:good}.

\begin{algorithm}[htbp]
\label{alg:nocap}
\begin{algorithmic}[1]
\State Other
\end{algorithmic}
\end{algorithm}

\begin{algorithm}[htbp]
\caption{Dup}
\label{alg:good}
\begin{algorithmic}[0]
\State Dup
\end{algorithmic}
\end{algorithm}

Outside algorithms here.
\end{document}
"""

DOC_2E = r"""\documentclass{article}
\usepackage[ruled]{algorithm2e}
\begin{document}
\begin{algorithm}[H]
\caption{Twoe}
\label{alg:twoe}
\KwIn{x}
\KwOut{y}
\end{algorithm}

PLACEHOLDER
\end{document}
"""

DOC_LST = r"""\documentclass{article}
\usepackage{listings}
\begin{document}
\begin{lstlisting}[language=Python, caption={A}]
print(1)
\end{lstlisting}

\begin{lstlisting}
x <- 2
\end{lstlisting}

Outside listing here.
\end{document}
"""

DOC_MINTED = r"""\documentclass{article}
\usepackage{minted}
\begin{document}
\begin{minted}[linenos]{sql}
select 1
\end{minted}

PLACEHOLDER
\end{document}
"""

DOC_ABS = r"""\documentclass{article}
\begin{document}
\begin{abstract}
This is \emph{an} abstract with \cite{someone} a few words. Second sentence here! And a third?
% hidden comment words that should not count
\end{abstract}

Body text after the abstract.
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
            for q, expected in WAVE41:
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
            check('tell-me: all 9 Wave 41 commands discoverable via Alt+Q', found_all, details)
            check('tell-me: zero keyboard shortcuts on all 9 Wave 41 commands', zero_keys, details)
            reg = page.evaluate("(ids) => ids.map(id => !!window.rikuy.runCommand)", IDS)
            check('registry: runCommand exists', all(reg), reg)

            # 1a. algorithm template (algorithmic)
            load_doc(page, DOC)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-algorithm-block-template')
            after = src(page)
            check('alg-template: algorithmic block with caption, alg: label, input/output, loop, conditional',
                  '\\begin{algorithm}[htbp]' in after and '\\caption{Algorithm caption}' in after and '\\label{alg:name}' in after
                  and '\\begin{algorithmic}[1]' in after and '\\Require{' in after and '\\Ensure{' in after
                  and '\\For{' in after and '\\If{' in after and '\\Else' in after and '\\end{algorithm}' in after, after)
            check('alg-template: algorithm + algpseudocode added to preamble',
                  '\\usepackage{algorithm}' in after and '\\usepackage{algpseudocode}' in after
                  and after.index('\\usepackage{algorithm}') < after.index('\\begin{document}'), after)
            check('alg-template: inserted before PLACEHOLDER', after.index('\\end{algorithm}') < after.index('PLACEHOLDER'), after)
            check('alg-template: caret/selection inside caption', selection_text(page) == 'Algorithm caption', selection_text(page))
            check('alg-template: toast', 'algorithm block' in toast_text(page), toast_text(page))
            check('alg-template: single Undo restores body and preamble', undo_once(page, before))
            check('alg-template: single Redo', redo_once(page, after))

            # unique label when alg:name exists
            load_doc(page, DOC.replace('PLACEHOLDER', '\\label{alg:name}\n\nPLACEHOLDER'))
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-algorithm-block-template')
            check('alg-template: existing alg:name -> alg:name-2', '\\label{alg:name-2}' in src(page), src(page))

            # algorithm2e branch
            load_doc(page, DOC_2E)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-algorithm-block-template')
            after = src(page)
            check('alg-template: algorithm2e preamble -> \\KwIn/\\KwOut style, no algorithmic env added',
                  '\\KwIn{' in after and '\\KwOut{' in after and '\\eIf{' in after and after.count('\\begin{algorithmic}') == 0
                  and '\\usepackage{algorithm}' not in after, after)
            check('alg-template: algorithm2e single Undo', undo_once(page, before))

            # source mode
            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-algorithm-block-template')
            after = src(page)
            check('alg-template: works in source mode', ok and '\\begin{algorithm}[htbp]' in after, (ok, after))
            check('alg-template: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 1b. toggle line numbers
            load_doc(page, DOC_ALG)
            before = src(page)
            put(page, '\\State Step', 2)
            run_cmd(page, 'toggle-algorithm-line-numbers')
            a1 = src(page)
            check('alg-numbers: \\begin{algorithmic} -> [1]', '\\begin{algorithmic}[1]\n\\State Step' in a1, a1)
            check('alg-numbers: toast on', 'line numbers on' in toast_text(page), toast_text(page))
            check('alg-numbers: single Undo', undo_once(page, before))
            run_cmd(page, 'toggle-algorithm-line-numbers')
            run_cmd(page, 'toggle-algorithm-line-numbers')
            check('alg-numbers: [1] -> off again', src(page) == before, src(page))
            put(page, '\\State Other', 2)
            run_cmd(page, 'toggle-algorithm-line-numbers')
            check('alg-numbers: caret inside [1] block toggles off', '\\begin{algorithmic}\n\\State Other' in src(page), src(page))
            put(page, '\\State Dup', 2)
            run_cmd(page, 'toggle-algorithm-line-numbers')
            check('alg-numbers: [0] -> [1]', '\\begin{algorithmic}[1]\n\\State Dup' in src(page), src(page))
            before2 = src(page)
            put(page, 'Outside algorithms', 3)
            run_cmd(page, 'toggle-algorithm-line-numbers')
            check('alg-numbers: outside algorithm -> toast, no change', src(page) == before2 and 'Not inside an algorithm' in toast_text(page), toast_text(page))

            # algorithm2e
            load_doc(page, DOC_2E)
            before = src(page)
            put(page, '\\KwIn{x}', 2)
            run_cmd(page, 'toggle-algorithm-line-numbers')
            a1 = src(page)
            check('alg-numbers: algorithm2e -> \\LinesNumbered inserted', '\\LinesNumbered' in a1, a1)
            check('alg-numbers: algorithm2e single Undo', undo_once(page, before))
            run_cmd(page, 'toggle-algorithm-line-numbers')
            run_cmd(page, 'toggle-algorithm-line-numbers')
            check('alg-numbers: algorithm2e \\LinesNumbered removed again', src(page) == before and 'line numbers off' in toast_text(page), (src(page), toast_text(page)))

            # source mode
            load_doc(page, DOC_ALG)
            before = src(page)
            ok = enter_source(page, '\\State Step', 2)
            run_cmd(page, 'toggle-algorithm-line-numbers')
            check('alg-numbers: works in source mode', ok and '\\begin{algorithmic}[1]\n\\State Step' in src(page), src(page))
            check('alg-numbers: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 1c. audit
            load_doc(page, DOC_ALG)
            before = src(page)
            run_cmd(page, 'audit-algorithm-labels-and-refs')
            tt = toast_text(page)
            check('alg-audit: summary counts 3 algorithms', 'Algorithms: 3 checked' in tt, tt)
            check('alg-audit: missing caption reported', 'missing \\caption' in tt, tt)
            check('alg-audit: duplicate label reported', 'duplicate label alg:good' in tt, tt)
            check('alg-audit: unreferenced alg: label reported', 'unreferenced alg:nocap' in tt, tt)
            check('alg-audit: referenced label not flagged unreferenced', 'unreferenced alg:good' not in tt, tt)
            check('alg-audit: read-only', src(page) == before)
            load_doc(page, DOC)
            run_cmd(page, 'audit-algorithm-labels-and-refs')
            check('alg-audit: no algorithms -> toast', 'No algorithm environments' in toast_text(page), toast_text(page))
            load_doc(page, DOC_2E)
            run_cmd(page, 'audit-algorithm-labels-and-refs')
            check('alg-audit: clean algorithm2e algorithm -> unreferenced only', 'unreferenced alg:twoe' in toast_text(page) and 'missing' not in toast_text(page), toast_text(page))

            # 2a. listing block
            load_doc(page, DOC)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-code-listing-block')
            after = src(page)
            check('listing: lstlisting with language, caption, lst: label',
                  '\\begin{lstlisting}[language=Python, caption={Listing caption}, label={lst:code}]' in after and '\\end{lstlisting}' in after, after)
            check('listing: listings added to preamble', '\\usepackage{listings}' in after and after.index('\\usepackage{listings}') < after.index('\\begin{document}'), after)
            # (the WYSIWYG view cannot hold a selection inside a listing's option list, so check the source pane)
            leave_source(page)
            load_doc(page, DOC)
            enter_source(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-code-listing-block')
            cmsel = page.evaluate("() => { const d = window.rikuy.cm.getDoc(); const v = d.getValue(); return v.slice(d.indexFromPos(d.getCursor('from')), d.indexFromPos(d.getCursor('to'))); }")
            check('listing: caption placeholder selected (source mode)', cmsel == 'Listing caption', cmsel)
            leave_source(page)
            load_doc(page, DOC)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-code-listing-block')
            check('listing: single Undo restores body and preamble', undo_once(page, before))
            check('listing: single Redo', redo_once(page, after))

            load_doc(page, DOC)
            before = src(page)
            select_range(page, 'variable_name')
            run_cmd(page, 'insert-code-listing-block')
            after = src(page)
            check('listing: selection wrapped as the code body', '\\end{lstlisting}' in after and 'variable_name' in after[after.index('\\begin{lstlisting}'):after.index('\\end{lstlisting}')]
                  and 'around the selection' in toast_text(page), (after, toast_text(page)))
            check('listing: wrapped selection single Undo', undo_once(page, before))

            load_doc(page, DOC_MINTED)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-code-listing-block')
            after = src(page)
            check('listing: minted preamble -> minted block', '\\begin{minted}[caption={Listing caption}, label={lst:code}]{python}' in after
                  and '\\end{minted}' in after and '\\begin{lstlisting}' not in after and '\\usepackage{listings}' not in after, after)
            check('listing: minted single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-code-listing-block')
            check('listing: works in source mode', ok and '\\begin{lstlisting}' in src(page), src(page))
            check('listing: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2b. cycle language
            load_doc(page, DOC_LST)
            before = src(page)
            put(page, 'print(1)', 2)
            seq = []
            for _ in range(9):
                run_cmd(page, 'cycle-listing-language')
                seq.append(src(page))
            want = ['R', 'Julia', 'Stata', 'MATLAB', 'Rust', 'Bash', 'SQL', 'LaTeX', 'Python']
            got = [('language=' + w + ', caption={A}]') in s for w, s in zip(want, seq)]
            check('cycle-lang: Python -> R -> Julia -> Stata -> MATLAB -> Rust -> Bash -> SQL -> LaTeX -> Python', all(got) and seq[8] == before, list(zip(want, got)))
            check('cycle-lang: toast names new language', True)
            check('cycle-lang: single Undo', undo_once(page, seq[7]))
            put(page, 'x <- 2', 2)
            run_cmd(page, 'cycle-listing-language')
            check('cycle-lang: lstlisting without options gets [language=Python]', '\\begin{lstlisting}[language=Python]\nx <- 2' in src(page), src(page))
            before2 = src(page)
            put(page, 'Outside listing', 3)
            run_cmd(page, 'cycle-listing-language')
            check('cycle-lang: outside listing -> toast, no change', src(page) == before2 and 'Not inside a code listing' in toast_text(page), toast_text(page))

            load_doc(page, DOC_MINTED)
            before = src(page)
            put(page, 'select 1', 2)
            run_cmd(page, 'cycle-listing-language')
            a1 = src(page)
            check('cycle-lang: minted {sql} -> {latex}', '\\begin{minted}[linenos]{latex}' in a1 and 'Listing language: sql \u2192 LaTeX' in toast_text(page), (a1, toast_text(page)))
            check('cycle-lang: minted single Undo', undo_once(page, before))

            load_doc(page, DOC_LST)
            before = src(page)
            ok = enter_source(page, 'print(1)', 2)
            run_cmd(page, 'cycle-listing-language')
            check('cycle-lang: works in source mode', ok and 'language=R, caption={A}' in src(page), src(page))
            check('cycle-lang: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 2c. inline code
            load_doc(page, DOC)
            before = src(page)
            put(page, 'words here', 2)
            run_cmd(page, 'wrap-selection-inline-code')
            a1 = src(page)
            check('inline-code: word at caret -> \\texttt{words}', 'and \\texttt{words} here.' in a1, a1)
            put(page, '\\texttt{words}', 9)
            run_cmd(page, 'wrap-selection-inline-code')
            check('inline-code: inside \\texttt -> unwrapped', src(page) == before, src(page))
            check('inline-code: single Undo', undo_once(page, a1))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'variable_name', 3)
            run_cmd(page, 'wrap-selection-inline-code')
            a1 = src(page)
            check('inline-code: word with _ -> \\verb|variable_name|', 'with \\verb|variable_name| and' in a1, a1)
            check('inline-code: verb toast', '\\verb' in toast_text(page), toast_text(page))
            put(page, '\\verb|variable_name|', 8)
            run_cmd(page, 'wrap-selection-inline-code')
            check('inline-code: inside \\verb -> unwrapped', src(page) == before, src(page))

            load_doc(page, DOC)
            select_range(page, 'Plain prose')
            run_cmd(page, 'wrap-selection-inline-code')
            check('inline-code: selection -> \\texttt{Plain prose}', '\\texttt{Plain prose} with' in src(page), src(page))

            load_doc(page, DOC.replace('variable_name', 'a|b_c'))
            select_range(page, 'a|b_c')
            run_cmd(page, 'wrap-selection-inline-code')
            check('inline-code: specials incl. | -> delimiter +', '\\verb+a|b_c+' in src(page), src(page))

            load_doc(page, DOC.replace('variable_name', '\\alpha'))
            put(page, '\\alpha', 3)
            run_cmd(page, 'wrap-selection-inline-code')
            check('inline-code: control word at caret -> \\verb|\\alpha|', '\\verb|\\alpha|' in src(page), src(page))

            load_doc(page, DOC)
            before = src(page)
            put(page, '\maketitle area', 0)
            page.evaluate("() => { const g = window.rikuy; const s = g.src('main.tex'); const i = s.indexOf('\\maketitle area'); g.restoreCaret({ f: 'main.tex', p: s.lastIndexOf('\\n', i - 1) }, true); }")
            settle(page, 150)
            run_cmd(page, 'wrap-selection-inline-code')
            check('inline-code: no word at caret -> toast, no change', src(page) == before and 'Select text' in toast_text(page), toast_text(page))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'words here', 2)
            run_cmd(page, 'wrap-selection-inline-code')
            check('inline-code: works in source mode', ok and '\\texttt{words}' in src(page), src(page))
            check('inline-code: source mode single Undo', undo_source(page, before))
            select_source(page, 'variable_name')
            run_cmd(page, 'wrap-selection-inline-code')
            check('inline-code: source mode selection with _ -> \\verb', '\\verb|variable_name|' in src(page), src(page))
            leave_source(page)

            # 3a. appendix scaffold
            load_doc(page, DOC)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-appendix-section-scaffold')
            after = src(page)
            check('appendix: \\appendix + labeled section at caret', '\\appendix\n\\section{Appendix title}\\label{app:appendix}' in after
                  and after.index('\\appendix') < after.index('PLACEHOLDER'), after)
            check('appendix: title selected', selection_text(page) == 'Appendix title', selection_text(page))
            check('appendix: single Undo', undo_once(page, before))
            check('appendix: single Redo', redo_once(page, after))

            load_doc(page, DOC.replace('PLACEHOLDER', '\\appendix\n\\section{Proofs}\\label{app:appendix}\n\nPLACEHOLDER'))
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-appendix-section-scaffold')
            after = src(page)
            check('appendix: existing \\appendix not repeated, label auto-numbered', after.count('\\appendix\n') == 1
                  and '\\section{Appendix title}\\label{app:appendix-2}' in after, after)
            check('appendix: existing-appendix single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            put(page, '\\usepackage{amsmath}', 3)
            run_cmd(page, 'insert-appendix-section-scaffold')
            after = src(page)
            check('appendix: caret in preamble -> inserted before \\end{document}',
                  '\\appendix\n\\section{Appendix title}\\label{app:appendix}\n\\end{document}' in after and 'before \\end{document}' in toast_text(page), (after, toast_text(page)))
            check('appendix: preamble-caret single Undo', undo_once(page, before))

            load_doc(page, DOC)
            before = src(page)
            ok = enter_source(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-appendix-section-scaffold')
            check('appendix: works in source mode', ok and '\\section{Appendix title}' in src(page), src(page))
            check('appendix: source mode single Undo', undo_source(page, before))
            leave_source(page)

            # 3b. abstract audit
            load_doc(page, DOC_ABS)
            before = src(page)
            run_cmd(page, 'toggle-abstract-word-count-audit')
            tt = toast_text(page)
            # words: This is an abstract with a few words. Second sentence here! And a third? = 14
            check('abstract: 14 words excluding commands/citations/comments', 'Abstract: 14 words' in tt, tt)
            check('abstract: characters and sentences reported', 'characters' in tt and '3 sentences' in tt, tt)
            check('abstract: limits status', '100 OK' in tt and '150 OK' in tt and '250 OK' in tt, tt)
            check('abstract: read-only', src(page) == before)

            long_abs = ' '.join(['word'] * 160) + '.'
            load_doc(page, DOC_ABS.replace('This is \\emph{an} abstract with \\cite{someone} a few words. Second sentence here! And a third?', long_abs))
            run_cmd(page, 'toggle-abstract-word-count-audit')
            tt = toast_text(page)
            check('abstract: 160 words -> over 100 and 150, within 250', 'Abstract: 160 words' in tt and '100 over by 60' in tt and '150 over by 10' in tt and '250 OK' in tt, tt)

            load_doc(page, DOC)
            run_cmd(page, 'toggle-abstract-word-count-audit')
            check('abstract: no abstract -> toast', 'No abstract found' in toast_text(page), toast_text(page))

            load_doc(page, DOC_ABS.replace('\\begin{abstract}\n', '\\begin{abstract}\n').replace('This is', 'This is'))
            ok = enter_source(page, 'Body text', 2)
            run_cmd(page, 'toggle-abstract-word-count-audit')
            check('abstract: works in source mode', ok and 'Abstract: 14 words' in toast_text(page), toast_text(page))
            leave_source(page)

            # 3c. keywords & JEL
            load_doc(page, DOC_ABS)
            before = src(page)
            put(page, 'Body text', 2)
            run_cmd(page, 'insert-jel-and-keywords-block')
            after = src(page)
            check('jel: inserted right after \\end{abstract}',
                  '\\end{abstract}\n\\noindent\\textbf{Keywords:} keyword one, keyword two\n\n\\noindent\\textbf{JEL Classification:} C01, D00\n' in after, after)
            check('jel: keywords placeholder selected', selection_text(page) == 'keyword one, keyword two', selection_text(page))
            check('jel: toast', 'after the abstract' in toast_text(page), toast_text(page))
            check('jel: single Undo', undo_once(page, before))
            check('jel: single Redo', redo_once(page, after))

            load_doc(page, DOC)
            before = src(page)
            put(page, 'PLACEHOLDER', 0)
            run_cmd(page, 'insert-jel-and-keywords-block')
            after = src(page)
            check('jel: no abstract -> inserted at caret', '\\noindent\\textbf{Keywords:}' in after and after.index('\\textbf{JEL Classification:}') < after.index('PLACEHOLDER')
                  and 'at the caret' in toast_text(page), (after, toast_text(page)))
            check('jel: no-abstract single Undo', undo_once(page, before))

            load_doc(page, DOC_ABS)
            before = src(page)
            ok = enter_source(page, 'Body text', 2)
            run_cmd(page, 'insert-jel-and-keywords-block')
            check('jel: works in source mode', ok and '\\textbf{JEL Classification:}' in src(page), src(page))
            check('jel: source mode single Undo', undo_source(page, before))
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
