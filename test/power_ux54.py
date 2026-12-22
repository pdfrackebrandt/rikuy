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


def pop_text(page, cls):
    return page.evaluate("(c) => { const el = document.querySelector('.' + c); return el ? el.textContent : ''; }", cls)


def pop_open(page, cls):
    return page.evaluate("(c) => !!document.querySelector('.' + c)", cls)


def jumps(page, cls):
    return page.evaluate("(c) => document.querySelectorAll('.' + c + ' .chk-jump').length", cls)


def selection_text(page):
    return page.evaluate("() => { const c = window.rikuy.caretNow && window.rikuy.caretNow(); if (!c) return ''; const s = window.rikuy.src(c.f); return s.slice(Math.min(c.a, c.b), Math.max(c.a, c.b)); }")


def src_mode_caret(page, needle, offset=0):
    page.evaluate("""([needle, offset]) => {
        const g = window.rikuy;
        const doc = g.cm.getDoc();
        const s = doc.getValue();
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        doc.setCursor(doc.posFromIndex(i + offset));
        g.cm.focus();
    }""", [needle, offset])
    settle(page, 180)


def files(page):
    return page.evaluate("() => [...window.rikuy.files.keys()]")


def bib_caret(page, needle, f='refs.bib'):
    """Open the .bib file in the source pane and put its caret before needle."""
    if not page.evaluate("() => !!document.querySelector('#srcpane') && getComputedStyle(document.querySelector('#srcpane')).display !== 'none'"):
        key(page, 'Control+Alt+\\', 500)
    page.evaluate("""([f, needle]) => {
        const g = window.rikuy;
        g.showSrcFile(f);
        const doc = g.cm.getDoc();
        const i = doc.getValue().indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        doc.setCursor(doc.posFromIndex(i));
        g.cm.focus();
    }""", [f, needle])
    settle(page, 200)


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, server = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new global shortcuts ----
        load_doc(page, r"""\documentclass{article}
\begin{document}
Hello world.
\end{document}
""")
        queries = [
            ('Insert Beamer Frame Scaffold with Itemize', 'Insert Beamer Frame Scaffold with Itemize'),
            ('Insert Beamer Two-Column Layout (columns', 'Insert Beamer Two-Column Layout (columns'),
            ('Audit Beamer Frames: Titles', 'Audit Beamer Frames: Titles'),
            ('Insert BibTeX @article', 'Insert BibTeX @article'),
            ('Insert BibTeX Working Paper', 'Insert BibTeX Working Paper'),
            ('Audit Citations vs.', 'Audit Citations vs.'),
            ('Toggle \\qedhere', 'Toggle \\qedhere'),
            ('Wrap Selection in Lemma', 'Wrap Selection in Lemma'),
            ('Audit Duplicate & Unreferenced', 'Audit Duplicate & Unreferenced'),
        ]
        found_all, zero_keys, tm_details = True, True, []
        for q, expected in queries:
            key(page, 'Alt+q', 180)
            page.keyboard.type(q)
            settle(page, 220)
            hit = page.evaluate("""(expected) => {
                const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                const row = rows.find(r => r.textContent.includes(expected));
                if (!row) return { found: false, keyBadge: '' };
                const k = row.querySelector('.tm-key, kbd, .key');
                return { found: true, keyBadge: k ? k.textContent.trim() : '' };
            }""", expected)
            found_all = found_all and hit['found']
            zero_keys = zero_keys and not hit['keyBadge']
            tm_details.append((q, hit))
            key(page, 'Escape', 120)
        check('Tell Me (Alt+Q) discovers all 9 Wave 54 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 54 commands', zero_keys, str(tm_details))

        ids = ['insert-beamer-itemize-frame-scaffold', 'insert-beamer-two-column-layout', 'audit-beamer-titles-overlays-density',
               'insert-bibtex-article-entry', 'insert-bibtex-working-paper-entry', 'audit-citations-against-bib',
               'toggle-proof-qedhere-placement', 'wrap-selection-in-lemma-proof', 'audit-duplicate-and-unused-labels']
        reg = page.evaluate("""(ids) => ids.map(id => { const c = window.rikuy.command ? window.rikuy.command(id) : null; return c ? { id, keys: (c.keys || []).length } : { id, missing: true }; })""", ids)
        # (registry lookup is optional: the Tell Me check above is the discoverability proof)

        # =================================================================================
        # 1. Beamer & Presentation Ergonomics (src/ui/beamer54.js)
        # =================================================================================
        beam = r"""\documentclass{beamer}
\begin{document}
Slide spot here.
\end{document}
"""
        load_doc(page, beam)
        orig = src(page)
        put(page, 'Slide spot here.', len('Slide spot here.'))
        check('insert-beamer-itemize-frame-scaffold runs', run_cmd(page, 'insert-beamer-itemize-frame-scaffold'))
        after = src(page)
        check('inserts frame with itemize and one item',
              '\\begin{frame}{Slide Title}\n  \\begin{itemize}\n    \\item Key point\n  \\end{itemize}\n\\end{frame}' in after, after)
        check('frame scaffold selects "Slide Title"', selection_text(page) == 'Slide Title', selection_text(page))
        check('frame scaffold single Undo restores original', undo_once(page, orig))
        check('frame scaffold single Redo restores result', redo_once(page, after))

        load_doc(page, beam)
        key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'Slide spot here.', len('Slide spot here.'))
        run_cmd(page, 'insert-beamer-itemize-frame-scaffold')
        check('frame scaffold works in source mode', '\\begin{frame}{Slide Title}' in src(page))
        key(page, 'Control+Alt+\\', 400)

        load_doc(page, beam)
        orig = src(page)
        put(page, 'Slide spot here.', len('Slide spot here.'))
        check('insert-beamer-two-column-layout runs', run_cmd(page, 'insert-beamer-two-column-layout'))
        after = src(page)
        check('inserts columns[T] with two 0.48\\textwidth columns',
              '\\begin{columns}[T]' in after and after.count('\\begin{column}{0.48\\textwidth}') == 2
              and after.count('\\end{column}') == 2 and '\\end{columns}' in after, after)
        check('two-column layout single Undo restores original', undo_once(page, orig))
        check('two-column layout single Redo restores result', redo_once(page, after))

        load_doc(page, beam)
        select_range(page, 'Slide spot here.')
        run_cmd(page, 'insert-beamer-two-column-layout')
        after = src(page)
        check('two-column layout moves the selection into the left column', '    Slide spot here.\n  \\end{column}' in after and after.count('Slide spot here.') == 1, after)

        load_doc(page, beam)
        key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'Slide spot here.', len('Slide spot here.'))
        run_cmd(page, 'insert-beamer-two-column-layout')
        check('two-column layout works in source mode', '\\begin{columns}[T]' in src(page))
        key(page, 'Control+Alt+\\', 400)

        dense = ' '.join(['word'] * 85)
        audit_beam = r"""\documentclass{beamer}
\begin{frame}{Preamble frame is skipped}
\end{frame}
\begin{document}
\begin{frame}{Intro}
  \begin{itemize}
    \item<1-> First
    \pause
    \item Second
  \end{itemize}
\end{frame}
\begin{frame}
  No title here.
\end{frame}
\begin{frame}{Long}
  """ + dense + r"""
\end{frame}
% \begin{frame} commented out \end{frame}
\begin{frame}[fragile]{Code}
  \frametitle{Code}
\end{frame}
\begin{frame}
  \frametitle{Titled via frametitle}
  Fine.
\end{frame}
\end{document}
"""
        load_doc(page, audit_beam)
        put(page, 'No title here.', 0)
        before = src(page)
        check('audit-beamer-titles-overlays-density runs', run_cmd(page, 'audit-beamer-titles-overlays-density'))
        t = pop_text(page, 'pop-beamer54-audit')
        check('beamer audit opens modal', pop_open(page, 'pop-beamer54-audit'), t)
        check('beamer audit flags missing frame title', 'missing frame title' in t, t)
        check('beamer audit accepts \\frametitle as a title (only one missing)', t.count('missing frame title') == 1, t)
        check('beamer audit flags dense frame (> 80 words)', 'dense (85 words)' in t, t)
        check('beamer audit reports overlay count (\\pause / <1->)', '2 overlays (1 \\pause, 1 <...>)' in t, t)
        check('beamer audit skips preamble and commented frames', 'Preamble frame' not in t and 'commented' not in t, t)
        n = jumps(page, 'pop-beamer54-audit')
        check('beamer audit has Jump buttons', n >= 4, f'jumps={n}')
        page.click('.pop-beamer54-audit .chk-jump >> nth=0')
        settle(page, 250)
        check('clicking beamer audit Jump closes modal', not pop_open(page, 'pop-beamer54-audit'))
        check('beamer audit is strictly read-only', src(page) == before)

        load_doc(page, beam)
        run_cmd(page, 'audit-beamer-titles-overlays-density')
        check('beamer audit with no frames: clear toast, no modal',
              'No Beamer frames' in toast_text(page) and not pop_open(page, 'pop-beamer54-audit'), toast_text(page))

        # =================================================================================
        # 2. BibTeX & Bibliography Hygiene (src/ui/bibhygiene54.js)
        # =================================================================================
        bib0 = "@book{knuth1984,\n  author = {Knuth, Donald E.},\n  title = {The TeXbook},\n  year = {1984},\n}\n"
        tex0 = "\\documentclass{article}\n\\begin{document}\nSee \\cite{knuth1984}.\n\\end{document}\n"
        load_doc(page, {'main.tex': tex0, 'refs.bib': bib0})
        bib_caret(page, '@book')
        orig = src(page, 'refs.bib')
        check('insert-bibtex-article-entry runs', run_cmd(page, 'insert-bibtex-article-entry'))
        after = src(page, 'refs.bib')
        check('inserts @article scaffold with all fields',
              '@article{author2026short,' in after and all(x in after for x in ['author  = {Author, A.}', 'title   = {Title}', 'journal = {Journal}',
              'year    = {2026}', 'volume  = {1}', 'number  = {1}', 'pages   = {1--10}', 'doi     = {10.0000/example}']), after)
        check('article entry leaves the .tex file alone', src(page) == tex0)
        check('article entry single Undo restores original', undo_once(page, orig, 'refs.bib'))
        check('article entry single Redo restores result', redo_once(page, after, 'refs.bib'))
        bib_caret(page, '@book')
        run_cmd(page, 'insert-bibtex-article-entry')
        s2 = src(page, 'refs.bib')
        check('second article entry gets a uniquified citekey', '@article{author2026shorta,' in s2 and s2.count('@article{author2026short,') == 1, s2)

        bib_caret(page, '@book')
        orig = src(page, 'refs.bib')
        check('insert-bibtex-working-paper-entry runs', run_cmd(page, 'insert-bibtex-working-paper-entry'))
        after = src(page, 'refs.bib')
        check('inserts @unpublished working paper scaffold with all fields',
              '@unpublished{author2026working,' in after and all(x in after for x in ['note   = {Working paper}', 'url    = {https://example.org/paper}', 'author = {Author, A.}']), after)
        check('working paper entry single Undo restores original', undo_once(page, orig, 'refs.bib'))
        check('working paper entry single Redo restores result', redo_once(page, after, 'refs.bib'))
        bib_caret(page, '@book')
        run_cmd(page, 'insert-bibtex-working-paper-entry')
        s2 = src(page, 'refs.bib')
        check('second working paper entry gets a uniquified citekey', '@unpublished{author2026workinga,' in s2, s2)
        key(page, 'Control+Alt+\\', 400)

        # from the .tex file (visual mode): appended to the project's .bib
        load_doc(page, {'main.tex': tex0, 'refs.bib': bib0})
        put(page, 'See', 0)
        run_cmd(page, 'insert-bibtex-article-entry')
        check('article entry from the .tex caret is appended to the project .bib',
              '@article{author2026short,' in src(page, 'refs.bib') and src(page) == tex0, src(page, 'refs.bib'))
        run_cmd(page, 'insert-bibtex-working-paper-entry')
        check('working paper entry from the .tex caret is appended to the project .bib',
              '@unpublished{author2026working,' in src(page, 'refs.bib') and src(page) == tex0, src(page, 'refs.bib'))
        check('append to .bib single Undo removes only the working paper entry',
              undo_once(page, bib0 + '@article{author2026short,\n  author  = {Author, A.},\n  title   = {Title},\n  journal = {Journal},\n  year    = {2026},\n  volume  = {1},\n  number  = {1},\n  pages   = {1--10},\n  doi     = {10.0000/example},\n}\n', 'refs.bib'), src(page, 'refs.bib'))

        cite_tex = r"""\documentclass{article}
\cite{preamblekey}
\begin{document}
See \cite{knuth1984} and \citep[p.~3]{ghost2001}. Also \citet{knuth1984}.
% \cite{commented}
\begin{verbatim}
\cite{verbed}
\end{verbatim}
\end{document}
"""
        bib_c = bib0 + "\n@article{unused1999,\n  author = {Nobody},\n  title = {Unused},\n  year = {1999},\n}\n@string{x = {y}}\n"
        load_doc(page, {'main.tex': cite_tex, 'refs.bib': bib_c})
        put(page, 'See', 0)
        before = src(page)
        before_bib = src(page, 'refs.bib')
        check('audit-citations-against-bib runs', run_cmd(page, 'audit-citations-against-bib'))
        t = pop_text(page, 'pop-citebib54-audit')
        check('citation audit opens modal', pop_open(page, 'pop-citebib54-audit'), t)
        check('citation audit flags cited key missing from .bib', 'Cited key not in any .bib: ghost2001' in t, t)
        check('citation audit flags unused .bib entry', 'Unused .bib entry: unused1999' in t, t)
        check('citation audit does not flag cited knuth1984 as unused', 'Unused .bib entry: knuth1984' not in t, t)
        check('citation audit skips preamble, comments, verbatim', 'preamblekey' not in t and 'commented' not in t and 'verbed' not in t, t)
        n = jumps(page, 'pop-citebib54-audit')
        check('citation audit has Jump buttons for both rows', n == 2, f'jumps={n}')
        page.click('.pop-citebib54-audit .chk-jump >> nth=1')
        settle(page, 300)
        check('clicking citation audit Jump closes modal', not pop_open(page, 'pop-citebib54-audit'))
        check('citation audit is strictly read-only', src(page) == before and src(page, 'refs.bib') == before_bib)

        load_doc(page, {'main.tex': r"""\documentclass{article}
\begin{document}
See \cite{knuth1984}.
\end{document}
""", 'refs.bib': bib0})
        put(page, 'See', 0)
        run_cmd(page, 'audit-citations-against-bib')
        check('citation audit with everything matched: toast, no modal',
              'every .bib entry is cited' in toast_text(page) and not pop_open(page, 'pop-citebib54-audit'), toast_text(page))

        load_doc(page, r"""\documentclass{article}
\begin{document}
See \cite{lonely}.
\end{document}
""")
        put(page, 'See', 0)
        run_cmd(page, 'audit-citations-against-bib')
        t = pop_text(page, 'pop-citebib54-audit')
        check('citation audit with no .bib files flags the cited key as missing', 'ghost' not in t and 'lonely' in t and 'no .bib files' in t, t)
        key(page, 'Escape', 150)

        # =================================================================================
        # 3. Theorem, Proof & Cross-Reference Polish (src/ui/thmproof54.js)
        # =================================================================================
        proof_doc = r"""\documentclass{article}
\usepackage{amsthm}
\newtheorem{lemma}{Lemma}
\begin{document}
\begin{proof}
  We compute
  \[
    x = y
  \]
\end{proof}
Text after.
\begin{proof}
  Plain prose proof.
\end{proof}
\begin{proof}
  \begin{align*}
    a &= b \\
    c &= d
  \end{align*}
\end{proof}
\end{document}
"""
        load_doc(page, proof_doc)
        orig = src(page)
        put(page, 'We compute', 2)
        check('toggle-proof-qedhere-placement runs', run_cmd(page, 'toggle-proof-qedhere-placement'))
        after = src(page)
        check('adds \\qedhere right before \\]', 'x = y\n  \\qedhere\\]' in after or 'x = y\n  \\qedhere\n  \\]' in after, after)
        check('qedhere toggle single Undo restores original', undo_once(page, orig))
        check('qedhere toggle single Redo restores result', redo_once(page, after))
        put(page, 'We compute', 2)
        run_cmd(page, 'toggle-proof-qedhere-placement')
        check('second toggle removes \\qedhere again', src(page) == orig, src(page))

        put(page, 'Plain prose proof', 3)
        before = src(page)
        run_cmd(page, 'toggle-proof-qedhere-placement')
        check('proof not ending in display math: unchanged with clear toast',
              src(page) == before and 'does not end with display math' in toast_text(page), toast_text(page))

        put(page, 'Text after.', 3)
        before = src(page)
        run_cmd(page, 'toggle-proof-qedhere-placement')
        check('caret outside any proof: unchanged with clear toast',
              src(page) == before and 'inside a proof' in toast_text(page), toast_text(page))

        put(page, 'c &= d', 2)
        run_cmd(page, 'toggle-proof-qedhere-placement')
        after = src(page)
        check('adds \\qedhere before \\end{align*}', '\\qedhere' in after and after.index('\\qedhere') < after.index('\\end{align*}') and after.index('\\qedhere') > after.index('c &= d'), after)

        load_doc(page, proof_doc)
        key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'We compute', 2)
        run_cmd(page, 'toggle-proof-qedhere-placement')
        check('qedhere toggle works in source mode', '\\qedhere' in src(page))
        key(page, 'Control+Alt+\\', 400)

        lem_doc = r"""\documentclass{article}
\begin{document}
Every bounded sequence has a convergent subsequence.
Lemma spot.
\end{document}
"""
        load_doc(page, lem_doc)
        orig = src(page)
        select_range(page, 'Every bounded sequence has a convergent subsequence.')
        check('wrap-selection-in-lemma-proof runs', run_cmd(page, 'wrap-selection-in-lemma-proof'))
        after = src(page)
        check('wraps selection in lemma with label and proof',
              '\\begin{lemma}\\label{lem:1}\n  Every bounded sequence has a convergent subsequence.\n\\end{lemma}\n\\begin{proof}\n  Proof.\n\\end{proof}' in after, after)
        check('lemma wrap adds \\usepackage{amsthm} and \\newtheorem{lemma}',
              '\\usepackage{amsthm}' in after and '\\newtheorem{lemma}{Lemma}' in after, after)
        check('lemma wrap single Undo restores original', undo_once(page, orig))
        check('lemma wrap single Redo restores result', redo_once(page, after))
        put(page, 'Lemma spot.', len('Lemma spot.'))
        run_cmd(page, 'wrap-selection-in-lemma-proof')
        s2 = src(page)
        check('second lemma gets unique label lem:2; amsthm and declaration not duplicated',
              '\\label{lem:2}' in s2 and 'State the lemma here.' in s2 and s2.count('\\usepackage{amsthm}') == 1 and s2.count('\\newtheorem{lemma}') == 1, s2)

        load_doc(page, lem_doc.replace('\\begin{document}', '\\usepackage{amsthm}\n\\newtheorem{lemma}{Lemma}\n\\begin{document}'))
        put(page, 'Lemma spot.', len('Lemma spot.'))
        run_cmd(page, 'wrap-selection-in-lemma-proof')
        s2 = src(page)
        check('existing amsthm and lemma declaration are kept once', s2.count('amsthm}') == 1 and s2.count('\\newtheorem{lemma}') == 1 and '\\begin{lemma}\\label{lem:1}' in s2, s2)

        load_doc(page, lem_doc)
        key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'Lemma spot.', len('Lemma spot.'))
        run_cmd(page, 'wrap-selection-in-lemma-proof')
        check('lemma wrap works in source mode', '\\begin{lemma}\\label{lem:1}' in src(page))
        key(page, 'Control+Alt+\\', 400)

        lab_doc = r"""\documentclass{article}
\label{pre:skip}
\begin{document}
\section{One}\label{sec:one}
See Section~\ref{sec:one} and \eqref{eq:a}.
\begin{equation}\label{eq:a} a \end{equation}
\begin{equation}\label{eq:a} b \end{equation}
Text \label{orphan} here, see \cref{sec:one,fig:x}.
% \label{commented}
\begin{verbatim}
\label{verbed}
\end{verbatim}
\end{document}
"""
        load_doc(page, lab_doc)
        put(page, 'orphan', 0)
        before = src(page)
        check('audit-duplicate-and-unused-labels runs', run_cmd(page, 'audit-duplicate-and-unused-labels'))
        t = pop_text(page, 'pop-labels54-audit')
        check('label audit opens modal', pop_open(page, 'pop-labels54-audit'), t)
        check('label audit flags duplicate label eq:a', t.count('Duplicate \\label{eq:a}') == 2, t)
        check('label audit flags unreferenced label orphan', 'Unreferenced \\label{orphan}' in t, t)
        check('label audit does not flag referenced labels', 'Unreferenced \\label{sec:one}' not in t and 'Unreferenced \\label{eq:a}' not in t, t)
        check('label audit skips preamble, comments, verbatim', 'pre:skip' not in t and 'commented' not in t and 'verbed' not in t, t)
        n = jumps(page, 'pop-labels54-audit')
        check('label audit has Jump buttons', n >= 3, f'jumps={n}')
        page.click('.pop-labels54-audit .chk-jump >> nth=0')
        settle(page, 250)
        check('clicking label audit Jump closes modal', not pop_open(page, 'pop-labels54-audit'))
        check('label audit is strictly read-only', src(page) == before)

        load_doc(page, r"""\documentclass{article}
\begin{document}
\section{One}\label{sec:one}
See \ref{sec:one}.
\end{document}
""")
        put(page, 'See', 0)
        run_cmd(page, 'audit-duplicate-and-unused-labels')
        check('label audit with clean labels: toast, no modal',
              'unique and referenced' in toast_text(page) and not pop_open(page, 'pop-labels54-audit'), toast_text(page))

        load_doc(page, r"""\documentclass{article}
\begin{document}
\end{document}
""")
        for cid in ids:
            run_cmd(page, cid)
        check('edge cases on an empty document do not throw', len(page_errors) == 0, str(page_errors[:3]))

        check('zero console errors', len(console_errors) == 0, str(console_errors[:3]))
        check('zero page errors', len(page_errors) == 0, str(page_errors[:3]))

        browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\nSUMMARY: {len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
