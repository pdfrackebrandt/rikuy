#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 36:
  1. Macro, Notation & Symbol Ergonomics (src/ui/notationpower.js):
     - Insert \DeclareMathOperator in Preamble from Selection / Word (standard + limit-style * + idempotent preamble)
     - Audit Custom Macros Used vs. Defined in Preamble (Modal + Jump + jumpHistory + Remove Unused Definitions + single Undo)
     - Cycle Math Accent on Symbol at Caret (\hat -> \tilde -> \bar -> \vec -> \dot -> plain, Greek commands & selections)
  2. Economics, Proof & Theorem Authoring (src/ui/theoremergo.js):
     - Insert Theorem / Lemma / Proposition / Corollary / Definition Block (Modal Picker + title + auto-slug + keyboard nav + single Undo)
     - Audit Theorems / Lemmas / Propositions Missing a Following Proof (Modal + Jump + jumpHistory + referenced proof + clean toast)
     - Cycle Enclosing cases <-> dcases <-> rcases (with mathtools auto-add) & Wrap Selection in dcases
  3. Submission & Journal Formatting Polish (src/ui/journalprep.js):
     - Toggle Double-Spacing (setspace \doublespacing on/off + single Undo)
     - Toggle Referee Line Numbers (lineno \linenumbers on/off + single Undo)
     - Audit Long Unbreakable Inline Math & Wide Tables (Modal + Jump + jumpHistory + protected tables + clean toast)
  Plus Tell Me (Alt+Q) discoverability, zero new keyboard shortcuts, single Undo, and zero console/page errors.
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


def select_range(page, needle, f='main.tex', end_needle=None):
    page.evaluate("""([f, needle, endNeedle]) => {
        const g = window.rikuy;
        const s = g.src(f);
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        let j = i + needle.length;
        if (endNeedle) {
            const k = s.indexOf(endNeedle, i);
            if (k < 0) throw new Error('end needle not found: ' + endNeedle);
            j = k + endNeedle.length;
        }
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, selA: i, selB: j }, true);
    }""", [f, needle, end_needle])
    settle(page, 160)


def run_cmd(page, cmd_id, wait_ms=260):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


def caret(page):
    return page.evaluate("() => { const c = window.rikuy.caretNow && window.rikuy.caretNow(); return c ? { f: c.f, a: c.a, b: c.b, p: c.p } : null; }")


def toast_text(page):
    return page.evaluate("() => { const el = document.querySelector('#toast, .toast'); return el ? el.textContent.trim() : ''; }")


def undo_once(page, target):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+z', 300)
    return src(page) == target


WAVE36_IDS = [
    'insert-declare-math-operator',
    'audit-unused-custom-macros',
    'cycle-math-accent',
    'insert-theorem-env-block',
    'audit-unproved-theorems',
    'cycle-cases-environment',
    'toggle-double-spacing',
    'toggle-line-numbers',
    'audit-overfull-risk-lines',
]

DOC_NOTATION = r"""\documentclass{article}
\usepackage{amsmath}
\newcommand{\R}{\mathbb{R}}
\newcommand{\UnusedMacro}[1]{\mathbf{#1}}
\DeclareMathOperator{\UsedOp}{UsedOp}
\DeclareMathOperator*{\DeadOp}{dead}
% \newcommand{\CommentedOut}{x}
\begin{document}
Compute Var(X) and argmax_x f(x) and also Var(Y).
We use $\R$ and $\UsedOp(z)$ here.
% \UnusedMacro{ignored in comment}
Accent test: $x + \theta + y$.
\end{document}
"""

DOC_THEOREM = r"""\documentclass{article}
\usepackage{amsmath,amsthm}
\begin{document}
\section{Main Results}

\begin{theorem}[Identification]
\label{thm:ident}
Every parameter is identified.
\end{theorem}
\begin{proof}
Immediate by rank condition.
\end{proof}

\begin{lemma}[Technical Bound]
\label{lem:bound}
The remainder vanishes.
\end{lemma}

\begin{proposition}[Appendix Result]
\label{prop:app}
This is proved later.
\end{proposition}

\section{Appendix}
\begin{proof}[Proof of Proposition~\ref{prop:app}]
Direct calculation.
\end{proof}

\begin{equation}
f(x) = \begin{cases}
  1 & x > 0 \\
  0 & x \le 0
\end{cases}
\end{equation}

Unwrapped piecewise:
a & x > 0 \\
b & x \le 0
\end{document}
"""

DOC_THEOREM_CLEAN = r"""\documentclass{article}
\usepackage{amsmath,amsthm}
\begin{document}
\begin{theorem}
\label{thm:clean}
Statement.
\end{theorem}
\begin{proof}
Done.
\end{proof}
\end{document}
"""

DOC_JOURNAL = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
Short inline math $a + b = c$.

Long inline math: $\alpha_1 x_1 + \alpha_2 x_2 + \alpha_3 x_3 + \alpha_4 x_4 + \alpha_5 x_5 + \alpha_6 x_6 + \alpha_7 x_7 = \beta_0$.

% Commented long math ignored: $\alpha_1 x_1 + \alpha_2 x_2 + \alpha_3 x_3 + \alpha_4 x_4 + \alpha_5 x_5 + \alpha_6 x_6 + \alpha_7 x_7 = \beta_0$.

Long code: \texttt{very_long_unbreakable_identifier_name_that_definitely_exceeds_sixty_characters_easily}.

Wide unprotected table:
\begin{table}[htbp]
\centering
\begin{tabular}{lcccccc}
A & B & C & D & E & F & G \\
\end{tabular}
\end{table}

Wide protected table:
\begin{table}[htbp]
\centering
\footnotesize
\begin{tabular}{*{8}{c}}
1 & 2 & 3 & 4 & 5 & 6 & 7 & 8 \\
\end{tabular}
\end{table}
\end{document}
"""

DOC_JOURNAL_CLEAN = r"""\documentclass{article}
\usepackage{amsmath}
\begin{document}
Clean inline $x + y = z$ and \texttt{short_code}.
\begin{tabular}{lccc}
A & B & C & D \\
\end{tabular}
\end{document}
"""


def main():
    console_errors = []
    page_errors = []

    with sync_playwright() as pw:
        browser, page, _srv = open_page(pw)
        try:
            page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
            page.on('pageerror', lambda e: page_errors.append(str(e)))

            # ------------------------------------------------------------------
            # 0. Tell Me (Alt+Q) discoverability & zero keyboard shortcuts
            # ------------------------------------------------------------------
            load_doc(page, DOC_NOTATION)
            tm_queries = [
                ('DeclareMathOperator', 'Insert \\DeclareMathOperator in Preamble'),
                ('Audit Custom Macros Used', 'Audit Custom Macros Used vs. Defined in Preamble'),
                ('Cycle Math Accent', 'Cycle Math Accent on Symbol at Caret'),
                ('Insert Theorem / Lemma', 'Insert Theorem / Lemma / Proposition / Corollary / Definition Block'),
                ('Audit Theorems / Lemmas', 'Audit Theorems / Lemmas / Propositions Missing a Proof'),
                ('Cycle Enclosing cases', 'Cycle Enclosing cases / dcases / rcases'),
                ('Toggle Double-Spacing', 'Toggle Double-Spacing (setspace \\doublespacing)'),
                ('Toggle Referee Line Numbers', 'Toggle Referee Line Numbers (lineno \\linenumbers)'),
                ('Audit Long Unbreakable Inline Math', 'Audit Long Unbreakable Inline Math & Wide Tables'),
            ]
            found_all = True
            zero_keys = True
            tm_details = []
            for q, expected in tm_queries:
                key(page, 'Alt+q', 180)
                page.keyboard.type(q)
                settle(page, 180)
                hit = page.evaluate("""(expected) => {
                    const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                    const row = rows.find(r => r.textContent.includes(expected));
                    if (!row) return { found: false, keyBadge: '' };
                    const k = row.querySelector('.tm-key, kbd, .key');
                    return { found: true, keyBadge: k ? k.textContent.trim() : '' };
                }""", expected)
                if not hit['found']:
                    found_all = False
                if hit['keyBadge']:
                    zero_keys = False
                tm_details.append((q, hit))
                key(page, 'Escape', 120)
            check('tell-me: all 9 Wave 36 commands discoverable via Alt+Q', found_all, tm_details)
            check('tell-me: zero keyboard shortcuts on all 9 Wave 36 commands', zero_keys, tm_details)

            # ------------------------------------------------------------------
            # 1a. Insert \DeclareMathOperator in Preamble from Selection / Word
            # ------------------------------------------------------------------
            load_doc(page, DOC_NOTATION)
            before = src(page)
            put(page, 'Var(X)', 1)
            run_cmd(page, 'insert-declare-math-operator')
            after = src(page)
            check('declare-op: inserts \\DeclareMathOperator{\\Var}{Var} before \\begin{document} and replaces Var with \\Var',
                  '\\DeclareMathOperator{\\Var}{Var}\n\\begin{document}' in after
                  and 'Compute \\Var(X)' in after,
                  after)
            check('declare-op: single Undo restores original', undo_once(page, before))

            # Limit-style operator: argmax -> \DeclareMathOperator*{\argmax}{arg\,max}
            put(page, 'argmax_x', 2)
            run_cmd(page, 'insert-declare-math-operator')
            after2 = src(page)
            check('declare-op: limit-style argmax uses \\DeclareMathOperator*{\\argmax}{arg\\,max}',
                  '\\DeclareMathOperator*{\\argmax}{arg\\,max}\n\\begin{document}' in after2
                  and '\\argmax_x f(x)' in after2,
                  after2)

            # Already-declared operator skips duplicate preamble line, still prefixes bare word
            put(page, 'Var(X)', 1)
            run_cmd(page, 'insert-declare-math-operator')
            put(page, 'Var(Y)', 1)
            run_cmd(page, 'insert-declare-math-operator')
            after3 = src(page)
            check('declare-op: skips duplicate preamble declaration on second bare occurrence',
                  after3.count('\\DeclareMathOperator{\\Var}{Var}') == 1
                  and 'also \\Var(Y)' in after3,
                  after3)

            # ------------------------------------------------------------------
            # 1b. Audit Custom Macros Used vs. Defined in Preamble (Modal)
            # ------------------------------------------------------------------
            load_doc(page, DOC_NOTATION)
            before_m = src(page)
            put(page, 'Accent test:', 0)
            run_cmd(page, 'audit-unused-custom-macros')
            modal_info = page.evaluate("""() => {
                const pop = document.querySelector('.pop-macro-audit');
                if (!pop) return null;
                const rows = [...pop.querySelectorAll('.macro-audit-row')].map(r => ({
                    macro: r.dataset.macro,
                    unused: r.dataset.unused === '1',
                    text: r.textContent.trim(),
                }));
                return {
                    summary: pop.querySelector('.chk-summary')?.textContent.trim() || '',
                    hasRemoveBtn: !!pop.querySelector('.macro-remove-unused'),
                    rows,
                };
            }""")
            check('macro-audit: modal lists 4 custom macros and flags 2 unused (ignoring commented use)',
                  modal_info is not None
                  and len(modal_info['rows']) == 4
                  and sum(1 for r in modal_info['rows'] if r['unused']) == 2
                  and set(r['macro'] for r in modal_info['rows'] if r['unused']) == {'UnusedMacro', 'DeadOp'}
                  and modal_info['hasRemoveBtn'],
                  str(modal_info))

            # Jump button moves caret and records jumpHistory
            hist_before = page.evaluate("() => (window.rikuy.jumpHistory && window.rikuy.jumpHistory.back ? window.rikuy.jumpHistory.back.length : 0)")
            page.locator('.pop-macro-audit .macro-audit-row .chk-jump').first.click()
            settle(page, 220)
            hist_after = page.evaluate("() => (window.rikuy.jumpHistory && window.rikuy.jumpHistory.back ? window.rikuy.jumpHistory.back.length : 0)")
            check('macro-audit: Jump button records jumpHistory', hist_after > hist_before,
                  f'{hist_before} -> {hist_after}')

            # Remove Unused Definitions in single Undo step
            run_cmd(page, 'audit-unused-custom-macros')
            page.locator('.pop-macro-audit .macro-remove-unused').click()
            settle(page, 250)
            after_rem = src(page)
            check('macro-audit: Remove Unused Definitions removes \\UnusedMacro and \\DeadOp while keeping \\R and \\UsedOp',
                  '\\UnusedMacro' not in after_rem.split('\\begin{document}')[0]
                  and '\\DeadOp' not in after_rem
                  and '\\newcommand{\\R}' in after_rem
                  and '\\DeclareMathOperator{\\UsedOp}' in after_rem,
                  after_rem)
            check('macro-audit: Remove Unused Definitions is a single Undo step',
                  undo_once(page, before_m))

            # ------------------------------------------------------------------
            # 1c. Cycle Math Accent on Symbol at Caret
            # ------------------------------------------------------------------
            load_doc(page, DOC_NOTATION)
            put(page, '$x +', 1)  # on 'x'
            expected_seq = [r'\hat{x}', r'\tilde{x}', r'\bar{x}', r'\vec{x}', r'\dot{x}', '$x +']
            seq_ok = True
            seen = []
            for exp in expected_seq:
                run_cmd(page, 'cycle-math-accent')
                s = src(page)
                seen.append(exp in s)
                if exp not in s:
                    seq_ok = False
            check('math-accent: full cycle x -> \\hat -> \\tilde -> \\bar -> \\vec -> \\dot -> plain x',
                  seq_ok, str(seen))

            # Single Undo from one accent step on Greek command
            load_doc(page, DOC_NOTATION)
            before_acc2 = src(page)
            put(page, r'\theta', 3)
            run_cmd(page, 'cycle-math-accent')
            check('math-accent: wraps Greek command \\theta -> \\hat{\\theta}',
                  r'\hat{\theta}' in src(page), src(page))
            check('math-accent: single Undo restores original', undo_once(page, before_acc2))

            # ------------------------------------------------------------------
            # 2a. Insert Theorem / Lemma / Proposition / Corollary / Definition Block
            # ------------------------------------------------------------------
            load_doc(page, DOC_THEOREM)
            before_thm = src(page)
            put(page, 'Unwrapped piecewise:', 0)
            run_cmd(page, 'insert-theorem-env-block')
            picker_open = page.evaluate("() => !!document.querySelector('.pop-thm-picker')")
            check('theorem-picker: modal opens with 8 environments',
                  picker_open and page.locator('.pop-thm-picker .thm-pick-item').count() == 8)
            # Navigate Down once (theorem -> lemma), type title, press Enter
            page.locator('#pop-thm-title').fill('Key Monotonicity')
            key(page, 'ArrowDown', 120)
            key(page, 'Enter', 260)
            after_thm = src(page)
            check('theorem-picker: inserts lemma with title and auto-generated slug label',
                  '\\begin{lemma}[Key Monotonicity]\n\\label{lem:key-monotonicity}\n\n\\end{lemma}' in after_thm,
                  after_thm)
            c_thm = caret(page)
            body_idx = after_thm.index('\\label{lem:key-monotonicity}\n') + len('\\label{lem:key-monotonicity}\n')
            check('theorem-picker: places caret inside theorem body',
                  c_thm is not None and c_thm['a'] == body_idx, f'caret={c_thm}, expected={body_idx}')
            check('theorem-picker: single Undo restores original', undo_once(page, before_thm))

            # ------------------------------------------------------------------
            # 2b. Audit Theorems / Lemmas / Propositions Missing a Following Proof
            # ------------------------------------------------------------------
            load_doc(page, DOC_THEOREM)
            put(page, 'Main Results', 0)
            run_cmd(page, 'audit-unproved-theorems')
            thm_audit = page.evaluate("""() => {
                const pop = document.querySelector('.pop-thm-audit');
                if (!pop) return null;
                const rows = [...pop.querySelectorAll('.thm-audit-row')].map(r => ({
                    env: r.dataset.env,
                    text: r.textContent.trim(),
                }));
                return {
                    summary: pop.querySelector('.chk-summary')?.textContent.trim() || '',
                    rows,
                };
            }""")
            check('theorem-audit: detects only unproved lemma (skips directly proved theorem & ref-proved proposition)',
                  thm_audit is not None
                  and len(thm_audit['rows']) == 1
                  and thm_audit['rows'][0]['env'] == 'lemma'
                  and 'lem:bound' in thm_audit['rows'][0]['text'],
                  str(thm_audit))

            hist_b2 = page.evaluate("() => (window.rikuy.jumpHistory && window.rikuy.jumpHistory.back ? window.rikuy.jumpHistory.back.length : 0)")
            page.locator('.pop-thm-audit .thm-audit-row .chk-jump').first.click()
            settle(page, 220)
            hist_a2 = page.evaluate("() => (window.rikuy.jumpHistory && window.rikuy.jumpHistory.back ? window.rikuy.jumpHistory.back.length : 0)")
            check('theorem-audit: Jump button moves caret and records jumpHistory', hist_a2 > hist_b2)

            # Clean doc shows toast and does not open modal
            load_doc(page, DOC_THEOREM_CLEAN)
            run_cmd(page, 'audit-unproved-theorems')
            check('theorem-audit: clean document shows toast and no modal',
                  page.locator('.pop-thm-audit').count() == 0
                  and 'proof' in toast_text(page).lower(),
                  toast_text(page))

            # ------------------------------------------------------------------
            # 2c. Cycle Enclosing cases <-> dcases <-> rcases (or Wrap in dcases)
            # ------------------------------------------------------------------
            load_doc(page, DOC_THEOREM)
            before_c = src(page)
            put(page, '1 & x > 0', 2)
            run_cmd(page, 'cycle-cases-environment')
            after_c1 = src(page)
            check('cases-cycle: cases -> dcases and adds \\usepackage{mathtools}',
                  '\\begin{dcases}' in after_c1 and '\\end{dcases}' in after_c1
                  and '\\usepackage{mathtools}' in after_c1,
                  after_c1)
            check('cases-cycle: single Undo restores cases and removes added mathtools',
                  undo_once(page, before_c))

            # Full cycle cases -> dcases -> rcases -> cases
            put(page, '1 & x > 0', 2)
            run_cmd(page, 'cycle-cases-environment')  # dcases
            run_cmd(page, 'cycle-cases-environment')  # rcases
            after_c2 = src(page)
            check('cases-cycle: dcases -> rcases (no duplicate mathtools)',
                  '\\begin{rcases}' in after_c2 and '\\end{rcases}' in after_c2
                  and after_c2.count('\\usepackage{mathtools}') == 1,
                  after_c2)
            run_cmd(page, 'cycle-cases-environment')  # cases
            check('cases-cycle: rcases -> cases',
                  '\\begin{cases}' in src(page) and '\\end{cases}' in src(page))

            # Wrap selection outside cases in dcases
            load_doc(page, DOC_THEOREM)
            before_w = src(page)
            select_range(page, 'a & x > 0', end_needle=r'b & x \le 0')
            run_cmd(page, 'cycle-cases-environment')
            after_w = src(page)
            check('cases-wrap: wraps selection in \\begin{dcases}...\\end{dcases} + mathtools',
                  '\\begin{dcases}\na & x > 0 \\\\\nb & x \\le 0\n\\end{dcases}' in after_w
                  and '\\usepackage{mathtools}' in after_w,
                  after_w)
            check('cases-wrap: single Undo restores original', undo_once(page, before_w))

            # ------------------------------------------------------------------
            # 3a. Toggle Double-Spacing (setspace \doublespacing)
            # ------------------------------------------------------------------
            load_doc(page, DOC_JOURNAL)
            before_ds = src(page)
            run_cmd(page, 'toggle-double-spacing')
            after_ds = src(page)
            check('double-spacing: turns ON with \\usepackage{setspace} and \\doublespacing in preamble',
                  '\\usepackage{setspace}\n\\doublespacing\n\\begin{document}' in after_ds,
                  after_ds)
            check('double-spacing: single Undo restores original', undo_once(page, before_ds))

            # Toggle ON then OFF
            run_cmd(page, 'toggle-double-spacing')
            run_cmd(page, 'toggle-double-spacing')
            after_ds_off = src(page)
            check('double-spacing: second toggle turns OFF cleanly',
                  '\\doublespacing' not in after_ds_off and 'setspace' not in after_ds_off,
                  after_ds_off)

            # ------------------------------------------------------------------
            # 3b. Toggle Referee Line Numbers (lineno \linenumbers)
            # ------------------------------------------------------------------
            load_doc(page, DOC_JOURNAL)
            before_ln = src(page)
            run_cmd(page, 'toggle-line-numbers')
            after_ln = src(page)
            check('line-numbers: turns ON with \\usepackage{lineno} in preamble and \\linenumbers after \\begin{document}',
                  '\\usepackage{lineno}\n\\begin{document}\n\\linenumbers\n' in after_ln,
                  after_ln)
            check('line-numbers: single Undo restores original', undo_once(page, before_ln))

            # Toggle ON then OFF
            run_cmd(page, 'toggle-line-numbers')
            run_cmd(page, 'toggle-line-numbers')
            after_ln_off = src(page)
            check('line-numbers: second toggle turns OFF cleanly',
                  '\\linenumbers' not in after_ln_off and 'lineno' not in after_ln_off,
                  after_ln_off)

            # ------------------------------------------------------------------
            # 3c. Audit Long Unbreakable Inline Math & Wide Tables (Modal)
            # ------------------------------------------------------------------
            load_doc(page, DOC_JOURNAL)
            put(page, 'Short inline', 0)
            run_cmd(page, 'audit-overfull-risk-lines')
            ov_info = page.evaluate("""() => {
                const pop = document.querySelector('.pop-overfull-audit');
                if (!pop) return null;
                const rows = [...pop.querySelectorAll('.overfull-row')].map(r => ({
                    kind: r.dataset.kind,
                    text: r.textContent.trim(),
                }));
                return {
                    summary: pop.querySelector('.chk-summary')?.textContent.trim() || '',
                    rows,
                };
            }""")
            check('overfull-audit: flags long inline math, long \\texttt, and unprotected 7-col table (skips comments & \\footnotesize table)',
                  ov_info is not None
                  and len(ov_info['rows']) == 3
                  and [r['kind'] for r in ov_info['rows']] == ['long-inline-math', 'long-tt-url', 'wide-tabular'],
                  str(ov_info))

            hist_b3 = page.evaluate("() => (window.rikuy.jumpHistory && window.rikuy.jumpHistory.back ? window.rikuy.jumpHistory.back.length : 0)")
            page.locator('.pop-overfull-audit .overfull-row .chk-jump').first.click()
            settle(page, 220)
            hist_a3 = page.evaluate("() => (window.rikuy.jumpHistory && window.rikuy.jumpHistory.back ? window.rikuy.jumpHistory.back.length : 0)")
            check('overfull-audit: Jump button records jumpHistory', hist_a3 > hist_b3)

            # Clean doc shows toast and no modal
            load_doc(page, DOC_JOURNAL_CLEAN)
            run_cmd(page, 'audit-overfull-risk-lines')
            check('overfull-audit: clean document shows toast and no modal',
                  page.locator('.pop-overfull-audit').count() == 0
                  and 'no overfull' in toast_text(page).lower(),
                  toast_text(page))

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
