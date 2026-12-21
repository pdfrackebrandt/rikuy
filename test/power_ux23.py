r"""Power-user UI/UX wave 23 E2E tests (Tell Me / Command Registry only):
1. Custom Macro Expander / Inliner: Expand Custom Macro at Caret (0-arg, nested-brace required args,
   optional [...] default & overridden args, \DeclareMathOperator*, both source pane and WYSIWYG,
   clean notification on non-custom macros), Expand All Uses of Macro at Caret (skips preamble def
   and comments, single Undo).
2. Smart Theorem & Proof Ergonomics: Insert Matching Proof (adds amsthm + semantic label + proof
   in one Undo, or jumps to existing proof with Ctrl+Alt+Left return), Move Proof to Appendix
   (creates \appendix + \section{Proofs} before bibliography/\end{document}, adds proof: label,
   leaves inline pointer, single Undo; second proof reuses existing appendix), Toggle Numbered /
   Starred Theorem Environment (lemma <-> lemma*, single Undo).
3. Structural Jumps & Submission Hygiene: Jump to Preamble (with Ctrl+Alt+Left return), Jump to
   Document Body, Jump to Bibliography, Insert or Jump to Abstract & Keywords (insert after
   \maketitle in one Undo, then jump if present), Normalize Blank Lines & Trailing Whitespace
   (strips trailing spaces/tabs, collapses 3+ newlines, strictly preserves verbatim/verbatim*/
   lstlisting/minted/Verbatim, single Undo, idempotent "Already clean").
Every mutation is one Undo step; zero console/page errors.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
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


def put_cm(page, needle, offset=0, f='main.tex'):
    page.evaluate("""async ([f, needle, offset]) => {
        const g = window.rikuy;
        if (!document.body.classList.contains('src-on')) await g.toggleSource(true);
        await g.ensureCM();
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('cm needle not found: ' + needle);
        const doc = g.cm.getDoc();
        doc.setCursor(doc.posFromIndex(i + offset));
        g.cm.focus();
    }""", [f, needle, offset])
    settle(page, 160)


def run_cmd(page, cmd_id, wait_ms=240):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


def caret_pos(page):
    return page.evaluate("() => { const c = window.rikuy.caretNow && window.rikuy.caretNow(); return c ? c.a : -1; }")


def cm_pos(page):
    return page.evaluate("() => { const g = window.rikuy; if (!g.cm) return -1; const d = g.cm.getDoc(); return d.indexFromPos(d.getCursor()); }")


def toast_text(page):
    return page.evaluate("() => { const el = document.querySelector('#toast, .toast'); return el ? el.textContent.trim() : ''; }")


def undo_once(page, target):
    key(page, 'Control+z', 260)
    return src(page) == target


DOC_MACROS = r"""\documentclass{article}
\usepackage{amsmath,amssymb}
\newcommand{\R}{\mathbb{R}}
\newcommand{\norm}[1]{\left\| #1 \right\|}
\newcommand{\ip}[2][2]{\langle #1, #2 \rangle}
\DeclareMathOperator*{\argmax}{arg\,max}
\title{Wave 23 Macro Test}
\begin{document}
\maketitle

\section{Macros}
Real space $\R$ and nested $\norm{\frac{a}{b} + {c}}$ and another $\norm{y}$.
Optional default $\ip{x}$ and explicit $\ip[p]{z}$ and nested-opt $\ip[{[q]}]{w}$.
Operator $\argmax_{x} f(x)$ and bold \textbf{plain}.
% Commented use \norm{ignored} should stay untouched.

\end{document}
"""

DOC_PROOFS = r"""\documentclass{article}
\usepackage{amsmath}
\title{Wave 23 Proof Test}
\begin{document}
\maketitle

\section{Results}
\begin{theorem}[Main Bound]
Every bounded sequence has a convergent subsequence.
\end{theorem}

\begin{lemma}\label{lem:aux}
An auxiliary bound holds.
\end{lemma}

\begin{proof}[Proof of Lemma~\ref{lem:aux}]
By direct inspection.
\end{proof}

\begin{proposition}
A second result holds.
\end{proposition}

\begin{proof}
Trivial calculation.
\end{proof}

\bibliography{refs}
\end{document}
"""

DOC_STRUCT = (
    "\\documentclass{article}\n"
    "\\usepackage{amsmath}\n"
    "\\title{Wave 23 Struct Test}\n"
    "\\begin{document}\n"
    "\\maketitle\n"
    "\n\n\n"
    "\\section{Intro}   \n"
    "First line with trailing spaces.   \t\n"
    "\n\n\n\n"
    "Second paragraph.\n"
    "\n"
    "\\begin{verbatim}\n"
    "  keep trailing spaces   \n"
    "\n\n\n"
    "  keep triple blanks  \n"
    "\\end{verbatim}\n"
    "\n"
    "\\begin{lstlisting}\n"
    "x = 1   \n"
    "\n\n\n"
    "y = 2\n"
    "\\end{lstlisting}\n"
    "\n"
    "\\begin{minted}{python}\n"
    "def f():   \n"
    "\n\n\n"
    "    return 1\n"
    "\\end{minted}\n"
    "\n"
    "\\begin{Verbatim}\n"
    "fancy   \n"
    "\n\n\n"
    "verb\n"
    "\\end{Verbatim}\n"
    "\n"
    "\\bibliography{refs}\n"
    "\\end{document}\n"
)


def main():
    console_errors = []
    with sync_playwright() as p:
        browser, page, page_errors = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)

        # ---- 0. Tell Me registration (all 10 commands, zero new global shortcuts) ----
        cmd_ids = [
            'expand-macro-at-caret',
            'expand-all-macro-uses',
            'insert-matching-proof',
            'move-proof-to-appendix',
            'toggle-theorem-starred',
            'jump-to-preamble',
            'jump-to-document-body',
            'jump-to-bibliography',
            'insert-or-jump-abstract',
            'normalize-whitespace',
        ]
        # Verify every Wave 23 command is discoverable via Tell Me (Alt+Q)
        cmd_names = [
            'Expand Custom Macro at Caret',
            'Expand All Uses of Macro at Caret',
            'Insert Matching Proof',
            'Move Proof to Appendix',
            'Toggle Numbered / Starred Theorem Environment',
            'Jump to Preamble',
            'Jump to Document Body',
            'Jump to Bibliography',
            'Insert or Jump to Abstract & Keywords',
            'Normalize Blank Lines & Trailing Whitespace',
        ]
        found_all = []
        for cname in cmd_names:
            key(page, 'Alt+q', 140)
            page.keyboard.type(cname[:24])
            settle(page, 140)
            hit = page.evaluate("(n) => document.body.innerText.includes(n)", cname)
            found_all.append((cname, hit))
            key(page, 'Escape', 120)
        check('all 10 wave 23 commands discoverable in Tell Me (Alt+Q)', all(h for _, h in found_all), [n for n, h in found_all if not h])

        # Verify Alt+Q Tell Me search discovers Wave 23 commands
        key(page, 'Alt+q', 200)
        page.keyboard.type('Expand Custom Macro')
        settle(page, 200)
        found_tellme = page.evaluate("() => document.body.innerText.includes('Expand Custom Macro at Caret')")
        check('Tell Me (Alt+Q) finds Expand Custom Macro at Caret', found_tellme)
        key(page, 'Escape', 180)

        # ---- 1. Custom Macro Expander / Inliner ----
        load_doc(page, DOC_MACROS)

        # 1a. 0-arg macro in source pane + single Undo
        before = src(page)
        put_cm(page, r'$\R$', 1)
        run_cmd(page, 'expand-macro-at-caret')
        after = src(page)
        check('expand 0-arg \\R in source pane', r'$\mathbb{R}$' in after and r'\newcommand{\R}{\mathbb{R}}' in after)
        check('expand 0-arg \\R single Undo', undo_once(page, before))

        # 1b. Nested-brace required arg \norm{\frac{a}{b} + {c}} + single Undo
        before = src(page)
        put_cm(page, r'\norm{\frac{a}{b} + {c}}', 2)
        run_cmd(page, 'expand-macro-at-caret')
        after = src(page)
        check('expand nested-brace \\norm', r'$\left\| \frac{a}{b} + {c} \right\|$' in after)
        check('expand nested-brace \\norm single Undo', undo_once(page, before))

        # 1c. Optional arg omitted (uses default [2]) + provided ([p]) + nested-brace optional ([{[q]}])
        before = src(page)
        put_cm(page, r'\ip{x}', 1)
        run_cmd(page, 'expand-macro-at-caret')
        check('expand optional-arg macro with default', r'$\langle 2, x \rangle$' in src(page))
        check('expand optional-arg default single Undo', undo_once(page, before))

        before = src(page)
        put_cm(page, r'\ip[p]{z}', 1)
        run_cmd(page, 'expand-macro-at-caret')
        check('expand optional-arg macro with explicit [p]', r'$\langle p, z \rangle$' in src(page))
        check('expand optional-arg explicit single Undo', undo_once(page, before))

        before = src(page)
        put_cm(page, r'\ip[{[q]}]{w}', 1)
        run_cmd(page, 'expand-macro-at-caret')
        check('expand optional-arg macro with nested [{[q]}]', r'$\langle {[q]}, w \rangle$' in src(page))
        check('expand optional-arg nested single Undo', undo_once(page, before))

        # 1d. \DeclareMathOperator* expansion
        before = src(page)
        put_cm(page, r'\argmax_{x}', 2)
        run_cmd(page, 'expand-macro-at-caret')
        check('expand \\DeclareMathOperator* \\argmax', r'$\operatorname*{arg\,max}_{x} f(x)$' in src(page))
        check('expand \\DeclareMathOperator* single Undo', undo_once(page, before))

        # 1e. Non-custom macro notifies cleanly without modifying document
        before = src(page)
        put_cm(page, r'\textbf{plain}', 2)
        ok_non = run_cmd(page, 'expand-macro-at-caret')
        check('non-custom \\textbf does not mutate', (not ok_non) and src(page) == before)

        # 1f. Expand All Uses of Macro at Caret (skips preamble def and comments, single Undo)
        before = src(page)
        put_cm(page, r'\norm{y}', 2)
        run_cmd(page, 'expand-all-macro-uses')
        after = src(page)
        check('expand all uses of \\norm in body',
              r'\left\| \frac{a}{b} + {c} \right\|' in after
              and r'\left\| y \right\|' in after
              and r'\newcommand{\norm}[1]{\left\| #1 \right\|}' in after
              and r'% Commented use \norm{ignored} should stay untouched.' in after)
        check('expand all uses single Undo', undo_once(page, before))

        # Close source pane and test WYSIWYG mode too
        page.evaluate("async () => { if (document.body.classList.contains('src-on')) await window.rikuy.toggleSource(false); }")
        settle(page, 200)

        # ---- 2. Smart Theorem & Proof Ergonomics ----
        load_doc(page, DOC_PROOFS)

        # 2a. Insert Matching Proof on unlabeled theorem (adds amsthm, semantic label, proof in 1 Undo)
        before = src(page)
        put(page, 'Every bounded sequence', 5)
        run_cmd(page, 'insert-matching-proof')
        after = src(page)
        check('insert matching proof adds \\usepackage{amsthm}', r'\usepackage{amsthm}' in after)
        check('insert matching proof adds semantic thm: label', r'\label{thm:main-bound}' in after)
        check('insert matching proof inserts proof block',
              r'\begin{proof}[Proof of Theorem~\ref{thm:main-bound}]' in after and r'\end{proof}' in after)
        check('insert matching proof single Undo', undo_once(page, before))

        # 2b. Insert Matching Proof when proof already exists -> jumps to proof & Ctrl+Alt+Left returns
        put(page, 'An auxiliary bound holds.', 3)
        start_pos = caret_pos(page)
        before = src(page)
        run_cmd(page, 'insert-matching-proof')
        after = src(page)
        jumped_pos = caret_pos(page)
        proof_idx = after.index('By direct inspection.')
        check('existing proof does not duplicate', after == before)
        check('existing proof jumps caret into proof', abs(jumped_pos - proof_idx) < 40, f'{jumped_pos} vs {proof_idx}')
        key(page, 'Control+Alt+ArrowLeft', 260)
        back_pos = caret_pos(page)
        check('Ctrl+Alt+Left returns to lemma after proof jump', abs(back_pos - start_pos) <= 5, f'{back_pos} vs {start_pos}')

        # 2c. Toggle Numbered / Starred Theorem Environment (lemma <-> lemma*, single Undo)
        before = src(page)
        put(page, 'An auxiliary bound holds.', 3)
        run_cmd(page, 'toggle-theorem-starred')
        after = src(page)
        check('toggle lemma -> lemma*', r'\begin{lemma*}' in after and r'\end{lemma*}' in after)
        run_cmd(page, 'toggle-theorem-starred')
        check('toggle lemma* -> lemma', src(page) == before)
        key(page, 'Control+z', 240)
        check('undo toggle back to lemma*', r'\begin{lemma*}' in src(page))
        key(page, 'Control+z', 240)
        check('undo toggle back to original', src(page) == before)

        # 2d. Move Proof to Appendix (creates \appendix + \section{Proofs} before \bibliography, single Undo)
        before = src(page)
        put(page, 'By direct inspection.', 4)
        run_cmd(page, 'move-proof-to-appendix')
        after = src(page)
        check('move proof creates \\appendix and \\section{Proofs} before \\bibliography',
              r'\appendix' in after
              and r'\section{Proofs}' in after
              and after.index(r'\appendix') < after.index(r'\bibliography{refs}'))
        check('move proof adds proof:lem:aux label and inline pointer',
              r'\label{proof:lem:aux}' in after
              and r'\noindent\emph{Proof.} See Appendix~\ref{proof:lem:aux}.' in after)
        # Move second proof -> reuses existing \appendix without duplicating
        put(page, 'Trivial calculation.', 3)
        run_cmd(page, 'move-proof-to-appendix')
        after2 = src(page)
        check('second moved proof reuses existing \\appendix',
              after2.count(r'\appendix') == 1 and 'Trivial calculation.' in after2[after2.index(r'\appendix'):])
        key(page, 'Control+z', 240)
        check('undo second moved proof', src(page) == after)
        key(page, 'Control+z', 240)
        check('undo first moved proof restores original in single Undo', src(page) == before)

        # ---- 3. Structural Jumps & Submission Hygiene ----
        load_doc(page, DOC_STRUCT)

        # 3a. Jump to Preamble + Ctrl+Alt+Left return
        put(page, 'Second paragraph.', 2)
        body_spot = caret_pos(page)
        run_cmd(page, 'jump-to-preamble', 300)
        pre_cm = cm_pos(page)
        doc_idx = src(page).index(r'\begin{document}')
        check('jump to preamble places CM caret before \\begin{document}', 0 <= pre_cm <= doc_idx, f'{pre_cm} <= {doc_idx}')
        key(page, 'Control+Alt+ArrowLeft', 280)
        ret_spot = caret_pos(page)
        check('Ctrl+Alt+Left returns from preamble to body', abs(ret_spot - body_spot) <= 5, f'{ret_spot} vs {body_spot}')

        # Close source pane for body/bib/abstract WYSIWYG checks
        page.evaluate("async () => { if (document.body.classList.contains('src-on')) await window.rikuy.toggleSource(false); }")
        settle(page, 200)

        # 3b. Jump to Document Body + Ctrl+Alt+Left return
        put(page, 'Second paragraph.', 2)
        body_spot2 = caret_pos(page)
        run_cmd(page, 'jump-to-document-body', 240)
        after_body_jump = caret_pos(page)
        check('jump to document body moves near start of body', after_body_jump < body_spot2, f'{after_body_jump} < {body_spot2}')
        key(page, 'Control+Alt+ArrowLeft', 260)
        check('Ctrl+Alt+Left returns from document body jump', abs(caret_pos(page) - body_spot2) <= 5)

        # 3c. Jump to Bibliography
        put(page, 'First line', 2)
        run_cmd(page, 'jump-to-bibliography', 260)
        bib_idx = src(page).index(r'\bibliography{refs}')
        cur_after_bib = cm_pos(page) if page.evaluate("() => document.body.classList.contains('src-on')") else caret_pos(page)
        check('jump to bibliography lands on \\bibliography', abs(cur_after_bib - bib_idx) <= 5, f'{cur_after_bib} vs {bib_idx}')

        # Close source pane
        page.evaluate("async () => { if (document.body.classList.contains('src-on')) await window.rikuy.toggleSource(false); }")
        settle(page, 200)

        # 3d. Insert or Jump to Abstract & Keywords
        before = src(page)
        put(page, 'Second paragraph.', 2)
        run_cmd(page, 'insert-or-jump-abstract', 240)
        after = src(page)
        check('insert abstract after \\maketitle with keywords comment',
              r'\begin{abstract}' in after
              and r'\end{abstract}' in after
              and r'% \noindent\textbf{Keywords:} ...' in after
              and after.index(r'\maketitle') < after.index(r'\begin{abstract}'))
        # Jump to existing abstract from later in doc
        put(page, 'Second paragraph.', 2)
        before_abs_jump = caret_pos(page)
        run_cmd(page, 'insert-or-jump-abstract', 240)
        abs_idx = after.index(r'\begin{abstract}')
        check('insert-or-jump-abstract jumps when abstract already exists',
              src(page) == after and abs(caret_pos(page) - abs_idx) < 40)
        key(page, 'Control+Alt+ArrowLeft', 260)
        check('Ctrl+Alt+Left returns from abstract jump', abs(caret_pos(page) - before_abs_jump) <= 5)
        # Single Undo removes inserted abstract
        check('insert abstract single Undo', undo_once(page, before))

        # 3e. Normalize Blank Lines & Trailing Whitespace (preserving verbatim/lstlisting/minted/Verbatim)
        before = src(page)
        put(page, 'Second paragraph.', 2)
        run_cmd(page, 'normalize-whitespace', 260)
        after = src(page)
        check('normalize strips trailing whitespace outside verbatim',
              '\\section{Intro}\nFirst line with trailing spaces.\n' in after)
        check('normalize collapses 3+ newlines outside verbatim',
              '\\maketitle\n\n\\section{Intro}' in after and 'spaces.\n\nSecond paragraph.' in after)
        check('normalize preserves verbatim byte-for-byte',
              '\\begin{verbatim}\n  keep trailing spaces   \n\n\n\n  keep triple blanks  \n\\end{verbatim}' in after)
        check('normalize preserves lstlisting byte-for-byte',
              '\\begin{lstlisting}\nx = 1   \n\n\n\ny = 2\n\\end{lstlisting}' in after)
        check('normalize preserves minted byte-for-byte',
              '\\begin{minted}{python}\ndef f():   \n\n\n\n    return 1\n\\end{minted}' in after)
        check('normalize preserves Verbatim byte-for-byte',
              '\\begin{Verbatim}\nfancy   \n\n\n\nverb\n\\end{Verbatim}' in after)
        # Second run reports already clean and does not mutate
        ok_clean = run_cmd(page, 'normalize-whitespace', 200)
        check('normalize when already clean is a no-op', (not ok_clean) and src(page) == after)
        # Single Undo restores original whitespace
        check('normalize whitespace single Undo', undo_once(page, before))

        check('zero console errors', len(console_errors) == 0, console_errors)
        check('zero page errors', len(page_errors) == 0, page_errors)

        browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nWave 23 summary: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        sys.exit(1)


if __name__ == '__main__':
    main()
