#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 51:
  1. LaTeX Environment Tag Ergonomics (src/ui/envtag51.js):
     - Rename Enclosing Environment Tags (\begin / \end) [rename-enclosing-env-tags]
     - Toggle Starred Environment (env <-> env*) [toggle-environment-star]
     - Jump to Matching \begin / \end Tag [jump-to-matching-begin-end]
  2. Math Delimiters, Fractions & Piecewise Cases (src/ui/mathdelims.js):
     - Toggle Innermost Auto-Sized \left...\right Delimiters [toggle-innermost-left-right-delimiters]
     - Cycle Fraction Style (\frac -> \dfrac -> \tfrac) [convert-frac-to-tfrac-or-dfrac]
     - Insert Piecewise cases Environment [insert-cases-environment-scaffold]
  3. Academic Economics & Working-Paper Front Matter (src/ui/paperfront.js):
     - Insert JEL Classification & Keywords Front-Matter Block [insert-jel-keywords-frontmatter]
     - Insert Author Affiliation & ORCID Note [insert-author-orcid-and-affiliation]
     - Audit Paper Front-Matter Completeness [audit-paper-frontmatter-completeness]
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


def put_source(page, needle, offset=0, f='main.tex'):
    page.evaluate("""([f, needle, offset]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        const doc = g.cm.getDoc();
        doc.setCursor(doc.posFromIndex(i + offset));
        g.cm.focus();
    }""", [f, needle, offset])
    settle(page, 160)


def caret_pos(page):
    return page.evaluate("""() => {
        const g = window.rikuy;
        if (document.activeElement && document.activeElement.closest('#srcpane') && g.cm) {
            const doc = g.cm.getDoc();
            return doc.indexFromPos(doc.getCursor());
        }
        const c = g.caretNow && g.caretNow();
        return c ? c.a : -1;
    }""")


def selected_text(page):
    return page.evaluate("""() => {
        const g = window.rikuy;
        if (document.activeElement && document.activeElement.closest('#srcpane') && g.cm) {
            return g.cm.getDoc().getSelection();
        }
        const c = g.caretNow && g.caretNow();
        if (!c || c.f == null) return '';
        const s = g.src(c.f);
        return s.slice(Math.min(c.a, c.b), Math.max(c.a, c.b));
    }""")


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


def main():
    console_errors = []
    page_errors = []

    with sync_playwright() as pw:
        browser, page, _srv = open_page(pw)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new shortcuts ---------------------------
        wave51_queries = [
            ('Rename Enclosing Environment Tags', 'Rename Enclosing Environment Tags'),
            ('Toggle Starred Environment', 'Toggle Starred Environment'),
            ('Jump to Matching', 'Jump to Matching'),
            ('Toggle Innermost Auto-Sized', 'Toggle Innermost Auto-Sized'),
            ('Cycle Fraction Style', 'Cycle Fraction Style'),
            ('Insert Piecewise cases Environment', 'Insert Piecewise cases Environment'),
            ('Insert JEL Classification & Keywords Front-Matter', 'Insert JEL Classification'),
            ('Insert Author Affiliation & ORCID Note', 'Insert Author Affiliation'),
            ('Audit Paper Front-Matter Completeness', 'Audit Paper Front-Matter Completeness'),
        ]
        found_all, zero_keys, tm_details = True, True, []
        for q, expected in wave51_queries:
            key(page, 'Alt+q', 220)
            page.keyboard.type(q)
            settle(page, 180)
            hit = page.evaluate("""(expected) => {
                const items = [...document.querySelectorAll('.tm-item, .tellme-item, [role="option"]')];
                const el = items.find(x => (x.textContent || '').includes(expected));
                if (!el) return { ok: false, keyBadge: '' };
                const k = el.querySelector('.tm-key, kbd, .key');
                return { ok: true, keyBadge: k ? k.textContent.trim() : '' };
            }""", expected)
            found_all = found_all and hit['ok']
            zero_keys = zero_keys and not hit['keyBadge']
            tm_details.append((q, hit))
            key(page, 'Escape', 140)
        check('Tell Me (Alt+Q) discovers all 9 Wave 51 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 51 commands', zero_keys, str(tm_details))

        # ---- 1. LaTeX Environment Tag Ergonomics ---------------------------------------------
        env_doc = r"""\documentclass{article}
\begin{document}
Outside paragraph.
\begin{itemize}
  \item Outer one
  \begin{itemize}
    \item Inner target
  \end{itemize}
\end{itemize}
\begin{equation}
  a = b + c
\end{equation}
\end{document}
"""
        load_doc(page, env_doc)

        # 1a. Rename Enclosing Environment Tags: Escape cancels cleanly
        put(page, 'Inner target', 2)
        run_cmd(page, 'rename-enclosing-env-tags', 250)
        modal_val = page.evaluate("() => { const el = document.querySelector('#pux51-envren-inp'); return el ? el.value : null; }")
        check('rename modal opens prefilled with inner env name', modal_val == 'itemize', str(modal_val))
        key(page, 'Escape', 200)
        check('rename modal Escape cancels cleanly', src(page) == env_doc)

        # 1b. Rename inner nested itemize -> enumerate via Enter (outer itemize untouched!)
        put(page, 'Inner target', 2)
        run_cmd(page, 'rename-enclosing-env-tags', 250)
        page.fill('#pux51-envren-inp', 'enumerate')
        page.keyboard.press('Enter')
        settle(page, 300)
        after_ren = src(page)
        check('rename nested same-name env renames only inner pair',
              after_ren.count(r'\begin{itemize}') == 1
              and after_ren.count(r'\end{itemize}') == 1
              and after_ren.count(r'\begin{enumerate}') == 1
              and after_ren.count(r'\end{enumerate}') == 1)
        check('rename env single Undo restores original', undo_once(page, env_doc))
        check('rename env single Redo reapplies rename', redo_once(page, after_ren))
        undo_once(page, env_doc)

        # 1c. Rename rejects document body
        put(page, 'Outside paragraph', 3)
        run_cmd(page, 'rename-enclosing-env-tags', 250)
        check('rename ignores document with helpful toast', 'document' in toast_text(page).lower(), toast_text(page))

        # 1d. Toggle Starred Environment (equation <-> equation*)
        put(page, 'a = b + c', 2)
        before_star = src(page)
        run_cmd(page, 'toggle-environment-star')
        after_star = src(page)
        check('toggle-environment-star adds * to both begin and end',
              r'\begin{equation*}' in after_star and r'\end{equation*}' in after_star)
        check('toggle-environment-star single Undo restores', undo_once(page, before_star))
        redo_once(page, after_star)
        put(page, 'a = b + c', 2)
        run_cmd(page, 'toggle-environment-star')
        check('toggle-environment-star removes * back to equation', src(page) == before_star)

        # 1e. Toggle star ignores document
        put(page, 'Outside paragraph', 2)
        run_cmd(page, 'toggle-environment-star')
        check('toggle-environment-star ignores document with toast', 'document' in toast_text(page).lower(), toast_text(page))

        # 1f. Jump to Matching \begin / \end Tag (source mode for exact caret index verification)
        key(page, 'Control+Alt+\\', 600)
        outer_begin = env_doc.index(r'\begin{itemize}')
        inner_begin = env_doc.index(r'\begin{itemize}', outer_begin + 1)
        inner_end = env_doc.index(r'\end{itemize}')
        outer_end = env_doc.index(r'\end{itemize}', inner_end + 1)

        # Caret on outer \begin{itemize} -> jumps to outer \end{itemize}
        put_source(page, r'\begin{itemize}', 3)
        run_cmd(page, 'jump-to-matching-begin-end', 220)
        check('jump from outer \\begin{itemize} lands on outer \\end{itemize}',
              caret_pos(page) == outer_end, f'got {caret_pos(page)} expected {outer_end}')

        # Caret on outer \end{itemize} -> jumps back to outer \begin{itemize}
        run_cmd(page, 'jump-to-matching-begin-end', 220)
        check('jump from outer \\end{itemize} lands on outer \\begin{itemize}',
              caret_pos(page) == outer_begin, f'got {caret_pos(page)} expected {outer_begin}')

        # Caret inside inner body -> jumps to inner \begin{itemize}
        put_source(page, 'Inner target', 2)
        run_cmd(page, 'jump-to-matching-begin-end', 220)
        check('jump from inner body lands on inner \\begin{itemize}',
              caret_pos(page) == inner_begin, f'got {caret_pos(page)} expected {inner_begin}')
        check('jump is read-only', src(page) == env_doc)

        # Caret outside non-document env -> helpful toast
        put_source(page, 'Outside paragraph', 2)
        run_cmd(page, 'jump-to-matching-begin-end', 220)
        check('jump outside environment shows helpful toast', 'environment' in toast_text(page).lower(), toast_text(page))

        # ---- 2. Math Delimiters, Fractions & Piecewise Cases ---------------------------------
        math_doc = r"""\documentclass{article}
\begin{document}
Plain text outside math.
Inline nested $((a + b) + c)$ and set $\{x + 1\}$ and norm $|y|$ and bracket $[z]$.
Fraction $\frac{1}{2}$ here.
\begin{equation}
  f(x) = 
\end{equation}
\end{document}
"""
        load_doc(page, math_doc)

        # 2a. Toggle innermost \left...\right on nested parens
        put_source(page, 'a + b', 1)
        run_cmd(page, 'toggle-innermost-left-right-delimiters')
        after_lr = src(page)
        check('toggle-innermost-left-right wraps only inner (...)',
              r'$(\left(a + b\right) + c)$' in after_lr, after_lr)
        check('toggle-innermost-left-right single Undo restores', undo_once(page, math_doc))
        redo_once(page, after_lr)
        put_source(page, 'a + b', 1)
        run_cmd(page, 'toggle-innermost-left-right-delimiters')
        check('toggle-innermost-left-right toggles back to plain (...)', src(page) == math_doc)

        # 2b. Toggle on \{...\}, |...|, [...]
        put_source(page, 'x + 1', 1)
        run_cmd(page, 'toggle-innermost-left-right-delimiters')
        check('toggle-innermost-left-right wraps \\{...\\}', r'\left\{x + 1\right\}' in src(page))
        undo_once(page, math_doc)

        put_source(page, '|y|', 1)
        run_cmd(page, 'toggle-innermost-left-right-delimiters')
        check('toggle-innermost-left-right wraps |...|', r'\left|y\right|' in src(page))
        undo_once(page, math_doc)

        put_source(page, '[z]', 1)
        run_cmd(page, 'toggle-innermost-left-right-delimiters')
        check('toggle-innermost-left-right wraps [...]', r'\left[z\right]' in src(page))
        undo_once(page, math_doc)

        # 2c. Outside math shows toast
        put_source(page, 'Plain text', 2)
        run_cmd(page, 'toggle-innermost-left-right-delimiters')
        check('toggle-innermost-left-right outside math shows toast', 'math' in toast_text(page).lower(), toast_text(page))

        # 2d. Cycle Fraction Style (\frac -> \dfrac -> \tfrac -> \frac) + ensures amsmath
        put_source(page, r'\frac{1}{2}', 3)
        run_cmd(page, 'convert-frac-to-tfrac-or-dfrac')
        s_dfrac = src(page)
        check('cycle fraction frac -> dfrac and adds amsmath',
              r'\dfrac{1}{2}' in s_dfrac and r'\usepackage{amsmath}' in s_dfrac)
        check('cycle fraction single Undo reverts both frac and amsmath', undo_once(page, math_doc))
        redo_once(page, s_dfrac)
        put_source(page, r'\dfrac{1}{2}', 3)
        run_cmd(page, 'convert-frac-to-tfrac-or-dfrac')
        check('cycle fraction dfrac -> tfrac', r'\tfrac{1}{2}' in src(page))
        put_source(page, r'\tfrac{1}{2}', 3)
        run_cmd(page, 'convert-frac-to-tfrac-or-dfrac')
        check('cycle fraction tfrac -> frac', r'\frac{1}{2}' in src(page))

        # Not on fraction -> toast
        put_source(page, 'Plain text', 2)
        run_cmd(page, 'convert-frac-to-tfrac-or-dfrac')
        check('cycle fraction outside frac shows toast', 'frac' in toast_text(page).lower(), toast_text(page))

        # 2e. Insert Piecewise cases Environment (outside math -> wrapped in \[...\], adds amsmath)
        load_doc(page, math_doc)
        put_source(page, 'Plain text outside math.', len('Plain text outside math.'))
        run_cmd(page, 'insert-cases-environment-scaffold')
        s_cases_out = src(page)
        check('insert cases outside math wraps in \\[ ... \\] and adds amsmath',
              r'\[' in s_cases_out and r'\begin{cases}' in s_cases_out and r'\end{cases}' in s_cases_out
              and r'\text{if } x \ge 0' in s_cases_out and r'\usepackage{amsmath}' in s_cases_out)
        check('insert cases outside math single Undo restores', undo_once(page, math_doc))

        # 2f. Insert Piecewise cases Environment (inside math -> no \[...\])
        put_source(page, 'f(x) = ', len('f(x) = '))
        run_cmd(page, 'insert-cases-environment-scaffold')
        s_cases_in = src(page)
        check('insert cases inside math inserts directly without \\[',
              r'\begin{cases}' in s_cases_in and r'\[' not in s_cases_in)
        check('insert cases inside math single Undo restores', undo_once(page, math_doc))

        # ---- 3. Academic Economics & Working-Paper Front Matter ------------------------------
        paper_doc = r"""\documentclass{article}
\title{Essays on Monetary Policy}
\author{Jane Doe}
\date{December 2026}
\begin{document}
\maketitle
\begin{abstract}
We study monetary policy transmission under heterogeneous households.
\end{abstract}
\section{Introduction}
Body text here.
\end{document}
"""
        load_doc(page, paper_doc)

        # 3a. Insert JEL Classification & Keywords after \end{abstract}
        put_source(page, 'Body text here.', 2)
        run_cmd(page, 'insert-jel-keywords-frontmatter')
        s_jel = src(page)
        check('insert JEL & Keywords placed right after \\end{abstract}',
              r'\noindent\textbf{JEL Classification:}' in s_jel
              and r'\noindent\textbf{Keywords:}' in s_jel
              and s_jel.index(r'\end{abstract}') < s_jel.index('JEL Classification:') < s_jel.index(r'\section{Introduction}'))
        check('insert JEL & Keywords selects JEL placeholder', selected_text(page) == 'C01, D00, E00', selected_text(page))
        check('insert JEL & Keywords single Undo restores', undo_once(page, paper_doc))

        # 3b. Insert Author Affiliation & ORCID inside \author{...} when caret is outside
        put_source(page, 'Body text here.', 2)
        run_cmd(page, 'insert-author-orcid-and-affiliation')
        s_orcid = src(page)
        check('insert ORCID \\thanks placed inside \\author{...}',
              r'\author{Jane Doe\thanks{Department, Institution. Email: author@institution.edu. ORCID: 0000-0000-0000-0000.}}' in s_orcid)
        check('insert ORCID selects placeholder',
              selected_text(page) == 'Department, Institution. Email: author@institution.edu. ORCID: 0000-0000-0000-0000.',
              selected_text(page))
        check('insert ORCID single Undo restores', undo_once(page, paper_doc))

        # 3c. Audit Paper Front-Matter Completeness (missing items + >200-word abstract flag + Jump)
        long_words = ' '.join(['policy'] * 210)
        audit_doc = (
            "\\documentclass{article}\n"
            "\\title{Working Paper Title}\n"
            "\\author{Jane Doe}\n"
            "\\begin{document}\n"
            "\\maketitle\n"
            "\\begin{abstract}\n" + long_words + "\n\\end{abstract}\n"
            "\\section{Intro}\nHello.\n"
            "\\end{document}\n"
        )
        load_doc(page, audit_doc)
        run_cmd(page, 'audit-paper-frontmatter-completeness', 300)
        audit_info = page.evaluate("""() => {
            const pop = document.querySelector('.pop-frontmatter-audit51');
            if (!pop) return null;
            const summary = (pop.querySelector('.chk-summary') || {}).textContent || '';
            const rows = [...pop.querySelectorAll('.chk-row')].map(r => ({
                title: (r.querySelector('.chk-title') || {}).textContent || '',
                detail: (r.querySelector('.chk-detail') || {}).textContent || '',
                hasJump: !!r.querySelector('.chk-jump'),
            }));
            return { summary, rows };
        }""")
        check('frontmatter audit modal opens with 8 items',
              audit_info is not None and len(audit_info['rows']) == 8,
              str(audit_info['summary'] if audit_info else None))
        if audit_info:
            present_rows = [r for r in audit_info['rows'] if r['hasJump']]
            missing_rows = [r for r in audit_info['rows'] if not r['hasJump']]
            abs_row = next((r for r in audit_info['rows'] if 'Abstract' in r['title']), None)
            check('frontmatter audit shows 4 present (with Jump) and 4 missing (no Jump)',
                  len(present_rows) == 4 and len(missing_rows) == 4,
                  f'present={len(present_rows)} missing={len(missing_rows)}')
            check('frontmatter audit flags >200-word abstract',
                  abs_row is not None and '210' in abs_row['detail'] and '200' in abs_row['detail'],
                  str(abs_row))
            # Click Jump on the Title row
            page.locator('.pop-frontmatter-audit51 .chk-row .chk-jump').first.click()
            settle(page, 250)
            check('frontmatter audit Jump closes modal and moves caret',
                  page.locator('.pop-frontmatter-audit51').count() == 0)

        check('zero console errors', len(console_errors) == 0, str(console_errors[:3]))
        check('zero page errors', len(page_errors) == 0, str(page_errors[:3]))

        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f'\nSUMMARY: {passed}/{total} checks passed')
    sys.exit(0 if passed == total else 1)


if __name__ == '__main__':
    main()
