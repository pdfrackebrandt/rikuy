#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 34:
  1. Citation & Bibliography Workflow (src/ui/bibergo.js):
     - Cycle Citation Command at Caret (\cite -> \citep -> \citet -> \citeauthor -> \citeyear -> \cite)
     - Sort & Deduplicate Citation Keys in \cite{...} at Caret
     - List All Cited Keys in Document (Modal + Copy + Jump with jumpHistory)
  2. Table & Column Precision (src/ui/tableedit.js):
     - Duplicate Current LaTeX Table Row
     - Delete Current LaTeX Table Column at Caret (with 1-col & \multicolumn safety)
     - Insert Blank LaTeX Table Column to the Right (keeping rules intact)
  3. Document Structure & Publishing Polish (src/ui/pubpolish.js):
     - Split Selection into Side-by-Side minipages (blank-line split, single selection, no selection)
     - Strip LaTeX Comments (arXiv / Camera-Ready Clean: keeps \% and %! magic directives & verbatim)
     - Insert Acknowledgments / Funding / Ethics Block (article vs acmart, caret vs before \bibliography/\end{document})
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
    return page.evaluate("() => { const c = window.rikuy.caretNow && window.rikuy.caretNow(); return c ? { f: c.f, a: c.a, b: c.b } : null; }")


def toast_text(page):
    return page.evaluate("() => { const el = document.querySelector('#toast, .toast'); return el ? el.textContent.trim() : ''; }")


def undo_once(page, target):
    page.evaluate("() => window.rikuy.root.focus({ preventScroll: true })")
    key(page, 'Control+z', 300)
    return src(page) == target


WAVE34_IDS = [
    'cycle-cite-command',
    'sort-citation-keys-in-cite',
    'extract-all-cited-keys',
    'duplicate-table-row',
    'delete-latex-table-column',
    'insert-table-column-right',
    'wrap-selection-in-minipages',
    'strip-all-comments',
    'insert-acknowledgments-and-ethics-block',
]

DOC_CITE = r"""\documentclass{article}
\begin{document}
\section{Introduction}
See \cite[see][p.~12]{zeta2022, alpha2020, Beta2021, alpha2020} for details.
Later we also discuss \citep{beta2021,gamma2023} and \citet{zeta2022}.
% Commented out \cite{ignoredKey99} should not appear.
Plain text without citations.
\end{document}
"""

DOC_TABLE = r"""\documentclass{article}
\usepackage{booktabs}
\begin{document}
\begin{tabular}{lcr}
\toprule
Model & Accuracy & Time \\
\midrule
Baseline & 0.81 & 12s \\[4pt]
Proposed & 0.94 & 9s \\
\bottomrule
\end{tabular}
\end{document}
"""

DOC_TABLE_BORDER = r"""\documentclass{article}
\begin{document}
\begin{tabular}{|l|c|r|}
\hline
A1 & B1 & C1 \\
\hline
A2 & B2 & C2 \\
\hline
\end{tabular}
\end{document}
"""

DOC_TABLE_SINGLE = r"""\documentclass{article}
\begin{document}
\begin{tabular}{l}
OnlyOne \\
SecondRow \\
\end{tabular}
\end{document}
"""

DOC_TABLE_MULTI = r"""\documentclass{article}
\begin{document}
\begin{tabular}{lcr}
\multicolumn{2}{c}{Merged} & End \\
X & Y & Z \\
\end{tabular}
\end{document}
"""

DOC_POLISH = r"""%!TEX program = xelatex
%!BIB program = biber
\documentclass{article}
% Top comment to strip
\begin{document}
First paragraph for left column.

Second paragraph for right column.

We achieved 95\% accuracy. % inline comment to remove
% Standalone comment line
\begin{verbatim}
% verbatim comment stays
\end{verbatim}
\bibliography{refs}
\end{document}
"""

DOC_ACMART = r"""\documentclass[sigconf]{acmart}
\begin{document}
\section{Conclusion}
We conclude here.
\bibliographystyle{ACM-Reference-Format}
\bibliography{sample-base}
\end{document}
"""


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as pw:
        browser, page, _ = open_page(pw)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        try:
            load_doc(page, DOC_CITE)

            # ------------------------------------------------------------------
            # 0. Tell Me (Alt+Q) discoverability & zero keyboard shortcuts
            # ------------------------------------------------------------------
            tm_queries = [
                ('Cycle Citation Command at Caret', 'Cycle Citation Command at Caret'),
                ('Sort & Deduplicate Citation Keys', 'Sort & Deduplicate Citation Keys'),
                ('List All Cited Keys in Document', 'List All Cited Keys in Document'),
                ('Duplicate Current LaTeX Table Row', 'Duplicate Current LaTeX Table Row'),
                ('Delete Current LaTeX Table Column', 'Delete Current LaTeX Table Column'),
                ('Insert Blank LaTeX Table Column', 'Insert Blank LaTeX Table Column'),
                ('Split Selection into Side-by-Side', 'Split Selection into Side-by-Side'),
                ('Strip LaTeX Comments (arXiv', 'Strip LaTeX Comments (arXiv'),
                ('Insert Acknowledgments / Funding', 'Insert Acknowledgments / Funding'),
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
            check('tell-me: all 9 Wave 34 commands discoverable via Alt+Q', found_all, tm_details)
            check('tell-me: zero keyboard shortcuts on all 9 Wave 34 commands', zero_keys, tm_details)

            # ------------------------------------------------------------------
            # 1a. Cycle Citation Command at Caret
            # ------------------------------------------------------------------
            load_doc(page, DOC_CITE)
            before = src(page)
            put(page, r'\cite[see][p.~12]', 4)
            run_cmd(page, 'cycle-cite-command')
            check('cite-cycle: \\cite -> \\citep preserving opts & keys',
                  r'\citep[see][p.~12]{zeta2022, alpha2020, Beta2021, alpha2020}' in src(page), src(page))
            check('cite-cycle: single Undo', undo_once(page, before))

            put(page, r'\cite[see][p.~12]', 4)
            expected_seq = ['citep', 'citet', 'citeauthor', 'citeyear', 'cite']
            seq_ok = True
            for nxt in expected_seq:
                run_cmd(page, 'cycle-cite-command')
                if f'\\{nxt}[see][p.~12]' not in src(page):
                    seq_ok = False
                    break
            check('cite-cycle: full cycle cite -> citep -> citet -> citeauthor -> citeyear -> cite', seq_ok, src(page))

            put(page, 'Plain text without citations', 3)
            run_cmd(page, 'cycle-cite-command')
            check('cite-cycle: outside citation toast', 'cite' in toast_text(page).lower(), toast_text(page))

            # ------------------------------------------------------------------
            # 1b. Sort & Deduplicate Citation Keys
            # ------------------------------------------------------------------
            load_doc(page, DOC_CITE)
            before = src(page)
            put(page, 'zeta2022', 2)
            run_cmd(page, 'sort-citation-keys-in-cite')
            after = src(page)
            check('cite-sort: sorted case-insensitively and deduplicated',
                  r'\cite[see][p.~12]{alpha2020,Beta2021,zeta2022}' in after, after)
            check('cite-sort: toast reports dedup', 'removed 1 duplicate' in toast_text(page), toast_text(page))
            check('cite-sort: single Undo', undo_once(page, before))

            put(page, 'zeta2022', 2)
            run_cmd(page, 'sort-citation-keys-in-cite')
            run_cmd(page, 'sort-citation-keys-in-cite')
            check('cite-sort: already sorted toast', 'already sorted' in toast_text(page), toast_text(page))

            # ------------------------------------------------------------------
            # 1c. List All Cited Keys in Document (Modal + Copy + Jump)
            # ------------------------------------------------------------------
            load_doc(page, DOC_CITE)
            put(page, 'Plain text without citations', 0)
            before_jump = caret(page)
            run_cmd(page, 'extract-all-cited-keys', 380)
            modal = page.evaluate("""() => {
                const p = document.querySelector('.pop-cited-keys');
                if (!p) return null;
                return {
                    summary: p.querySelector('.chk-summary')?.textContent || '',
                    rows: [...p.querySelectorAll('.cited-key-row')].map(r => ({
                        title: r.querySelector('.chk-title')?.textContent || '',
                        detail: r.querySelector('.chk-detail')?.textContent || '',
                    })),
                };
            }""")
            check('cited-keys: modal opens', modal is not None, modal)
            if modal:
                titles = [r['title'] for r in modal['rows']]
                check('cited-keys: unique keys in order of appearance, ignores comments',
                      titles == ['zeta2022', 'alpha2020', 'Beta2021', 'beta2021', 'gamma2023'] and 'ignoredKey99' not in titles,
                      titles)
                check('cited-keys: citation counts accurate',
                      any(r['title'] == 'zeta2022' and '2 citations' in r['detail'] for r in modal['rows'])
                      and any(r['title'] == 'gamma2023' and '1 citation' in r['detail'] for r in modal['rows']),
                      modal['rows'])
                page.evaluate("() => document.querySelector('.pop-cited-keys .chk-copy-all').click()")
                settle(page, 200)
                copied = page.evaluate("() => window.__rikuyLastCopy || ''")
                check('cited-keys: Copy All Keys works', copied == '\n'.join(titles), copied)

                page.evaluate("() => document.querySelector('.pop-cited-keys .chk-copy-csv').click()")
                settle(page, 200)
                copied_csv = page.evaluate("() => window.__rikuyLastCopy || ''")
                check('cited-keys: Copy Comma-Separated works', copied_csv == ', '.join(titles), copied_csv)

                page.evaluate("() => { const rows = [...document.querySelectorAll('.pop-cited-keys .cited-key-row')]; rows.find(r => r.textContent.includes('gamma2023')).querySelector('.chk-jump').click(); }")
                settle(page, 300)
                c = caret(page)
                s = src(page)
                check('cited-keys: Jump goes to first occurrence', c is not None and s[c['a']:c['a'] + 6] == r'\citep', (c, s[c['a']:c['a'] + 20] if c else None))
                key(page, 'Control+Alt+ArrowLeft', 300)
                c2 = caret(page)
                check('cited-keys: Jump records jumpHistory (Ctrl+Alt+Left returns)',
                      c2 is not None and before_jump is not None and c2['a'] == before_jump['a'],
                      (before_jump, c2))
            key(page, 'Escape', 150)

            # ------------------------------------------------------------------
            # 2a. Duplicate Current LaTeX Table Row
            # ------------------------------------------------------------------
            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'Baseline & 0.81', 2)
            run_cmd(page, 'duplicate-table-row')
            after = src(page)
            check('table-dup: duplicates row preserving \\[4pt]',
                  after.count(r'Baseline & 0.81 & 12s \\[4pt]') == 2, after)
            c = caret(page)
            check('table-dup: caret moves to duplicated row',
                  c is not None and after[c['a']:c['a'] + 8] == 'Baseline' and c['a'] > after.index('Baseline & 0.81'),
                  (c, after[c['a']:c['a'] + 20] if c else None))
            check('table-dup: single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 2b. Delete Current LaTeX Table Column at Caret
            # ------------------------------------------------------------------
            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, '0.81', 1)  # column 1 (middle column)
            run_cmd(page, 'delete-latex-table-column')
            after = src(page)
            check('table-del-col: removes col 1 from spec and all data rows, keeps booktabs rules',
                  r'\begin{tabular}{lr}' in after
                  and r'Model & Time \\' in after
                  and r'Baseline & 12s \\[4pt]' in after
                  and r'Proposed & 9s \\' in after
                  and r'\toprule' in after and r'\midrule' in after and r'\bottomrule' in after,
                  after)
            check('table-del-col: single Undo', undo_once(page, before))

            # Refuse 1-column table
            load_doc(page, DOC_TABLE_SINGLE)
            before = src(page)
            put(page, 'OnlyOne', 2)
            run_cmd(page, 'delete-latex-table-column')
            check('table-del-col: refuses 1-column table safely',
                  src(page) == before and 'only column' in toast_text(page).lower(), toast_text(page))

            # Refuse \multicolumn spanning target column
            load_doc(page, DOC_TABLE_MULTI)
            before = src(page)
            put(page, 'Y & Z', 0)  # column 1, spanned by \multicolumn{2}
            run_cmd(page, 'delete-latex-table-column')
            check('table-del-col: refuses \\multicolumn spanning column safely',
                  src(page) == before and 'multicolumn' in toast_text(page).lower(), toast_text(page))

            # ------------------------------------------------------------------
            # 2c. Insert Blank LaTeX Table Column to the Right
            # ------------------------------------------------------------------
            load_doc(page, DOC_TABLE)
            before = src(page)
            put(page, 'Baseline', 2)  # column 0
            run_cmd(page, 'insert-table-column-right')
            after = src(page)
            check('table-ins-col: inserts blank col right of col 0 and adds l to spec, rules intact',
                  r'\begin{tabular}{llcr}' in after
                  and r'Model &  & Accuracy & Time \\' in after
                  and r'Baseline &  & 0.81 & 12s \\[4pt]' in after
                  and r'Proposed &  & 0.94 & 9s \\' in after
                  and r'\toprule' in after and r'\midrule' in after and r'\bottomrule' in after,
                  after)
            check('table-ins-col: single Undo', undo_once(page, before))

            # Bordered table keeps | separator
            load_doc(page, DOC_TABLE_BORDER)
            before = src(page)
            put(page, 'A1', 1)
            run_cmd(page, 'insert-table-column-right')
            after = src(page)
            check('table-ins-col: bordered table preserves | in spec',
                  r'\begin{tabular}{|l|l|c|r|}' in after and r'A1 &  & B1 & C1 \\' in after, after)
            check('table-ins-col: bordered single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 3a. Split Selection into Side-by-Side minipages
            # ------------------------------------------------------------------
            load_doc(page, DOC_POLISH)
            before = src(page)
            select_range(page, 'First paragraph for left column.', end_needle='Second paragraph for right column.')
            run_cmd(page, 'wrap-selection-in-minipages')
            after = src(page)
            check('minipages: blank-line split puts left and right paragraphs in side-by-side minipages',
                  r'\begin{minipage}[t]{0.48\textwidth}' in after
                  and 'First paragraph for left column.' in after
                  and r'\end{minipage}\hfill' in after
                  and 'Second paragraph for right column.' in after,
                  after)
            check('minipages: single Undo', undo_once(page, before))

            # Single paragraph selection -> left minipage + right placeholder
            select_range(page, 'First paragraph for left column.')
            run_cmd(page, 'wrap-selection-in-minipages')
            after = src(page)
            check('minipages: single selection -> left + right placeholder',
                  '% Right column content' in after and 'First paragraph for left column.' in after, after)
            check('minipages: single-sel Undo', undo_once(page, before))

            # No selection -> 2-column template
            put(page, 'We achieved', 0)
            run_cmd(page, 'wrap-selection-in-minipages')
            after = src(page)
            check('minipages: no selection inserts 2-column template',
                  '% Left column content' in after and '% Right column content' in after, after)
            check('minipages: template Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 3b. Strip LaTeX Comments (arXiv / Camera-Ready Clean)
            # ------------------------------------------------------------------
            load_doc(page, DOC_POLISH)
            before = src(page)
            put(page, 'First paragraph', 0)  # collapsed caret -> whole document
            run_cmd(page, 'strip-all-comments')
            after = src(page)
            check('strip-comments: keeps %!TEX and %!BIB magic directives',
                  '%!TEX program = xelatex' in after and '%!BIB program = biber' in after, after)
            check('strip-comments: preserves escaped \\%', r'95\% accuracy.' in after, after)
            check('strip-comments: preserves verbatim comment', '% verbatim comment stays' in after, after)
            check('strip-comments: removes inline & standalone comments without stray blank lines',
                  'Top comment to strip' not in after
                  and 'inline comment to remove' not in after
                  and 'Standalone comment line' not in after
                  and 'accuracy.\n\\begin{verbatim}' in after,
                  after)
            check('strip-comments: toast reports count (3)', '3 comment segments' in toast_text(page), toast_text(page))
            check('strip-comments: single Undo', undo_once(page, before))

            # Selection-only strip in source pane leaves preamble comment intact
            page.evaluate("""() => {
                const g = window.rikuy;
                return g.toggleSource(true);
            }""")
            settle(page, 260)
            page.evaluate("""() => {
                const g = window.rikuy;
                const doc = g.cm.getDoc();
                const s = doc.getValue();
                const a = s.indexOf('We achieved');
                const b = s.indexOf('Standalone comment line') + 'Standalone comment line'.length;
                doc.setSelection(doc.posFromIndex(a), doc.posFromIndex(b));
                g.cm.focus();
            }""")
            settle(page, 180)
            run_cmd(page, 'strip-all-comments')
            after = src(page)
            check('strip-comments: selection-only leaves outside comments intact',
                  '% Top comment to strip' in after
                  and 'inline comment to remove' not in after
                  and 'Standalone comment line' not in after,
                  after)
            check('strip-comments: selection single Undo', undo_once(page, before))

            # ------------------------------------------------------------------
            # 3c. Insert Acknowledgments / Funding / Ethics Block
            # ------------------------------------------------------------------
            load_doc(page, DOC_POLISH)
            before = src(page)
            put(page, r'\documentclass{article}', 0)  # preamble -> should insert before \bibliography
            run_cmd(page, 'insert-acknowledgments-and-ethics-block')
            after = src(page)
            check('acks: article inserts \\section*{Acknowledgments} with Funding & Ethics before \\bibliography',
                  r'\section*{Acknowledgments}' in after
                  and r'\paragraph{Funding.}' in after
                  and r'\paragraph{Ethics Statement.}' in after
                  and after.index(r'\section*{Acknowledgments}') < after.index(r'\bibliography{refs}'),
                  after)
            check('acks: single Undo', undo_once(page, before))

            # acmart detection
            load_doc(page, DOC_ACMART)
            before = src(page)
            put(page, 'We conclude here.', 17)
            run_cmd(page, 'insert-acknowledgments-and-ethics-block')
            after = src(page)
            check('acks: acmart inserts \\begin{acks}...\\end{acks}',
                  r'\begin{acks}' in after and r'\end{acks}' in after and r'\section*{Acknowledgments}' not in after,
                  after)
            check('acks: acmart single Undo', undo_once(page, before))

            check('no console errors', not console_errors, console_errors)
            check('no page errors', not page_errors, page_errors)
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\nSummary: {len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
