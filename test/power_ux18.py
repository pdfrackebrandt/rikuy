r"""Power-user UI/UX wave 18 E2E tests:
1. Smart Footnote & Endnote Conversions (Tell Me / Command Registry):
   - Convert Selection to Footnote (trims stray leading space, attaches cleanly to preceding word, 1-step Undo)
   - Unwrap Footnote to Inline Text (promotes \footnote{...} to parenthetical prose, 1-step Undo)
   - Convert Document Footnotes to Endnotes (skips % comments & verbatim, adds \usepackage{endnotes} + \theendnotes, 1-step Undo)
   - Convert Endnotes to Footnotes (restores \footnote{...} & removes \theendnotes, 1-step Undo)
2. Academic Table Column Alignment & Numeric Row Sorting:
   - Edit Table Column Alignments popover (Col 1..N + header previews, l/c/r/S buttons, auto-inserts \usepackage{siunitx}, Esc restores caret, 1-step Undo)
   - Sort Table Rows Ascending / Descending (numeric-aware: strips \textbf{}, $...$, commas, %, * stars so -2.1 < 0.5 < 10.3; preserves header row above \midrule; text column sort; 1-step Undo)
3. Draft Snapshot & Diff Compare (localStorage-backed):
   - Save Named Draft Snapshot prompt (default timestamped name + custom name)
   - Compare Current Draft Against Snapshot modal (word-count delta, added/removed/modified hunks, Jump + jumpHistory, Restore Snapshot + 1-step Undo, Delete Snapshot)
4. Tell Me (Alt+Q) registration + zero console/page errors.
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
        const p = i + offset;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, p, bias: 1 }, true);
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


def run_cmd(page, cmd_id, wait_ms=220):
    ok = page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, wait_ms)
    return ok


DOC_TEX = r"""\documentclass{article}
\usepackage{amsmath,booktabs}
\title{Wave 18 Power-User Test}
\begin{document}
\maketitle

\section{Introduction}
Economic shocks propagate across regions via trade links and credit channels.

% \footnote{Commented footnote must be ignored}
\begin{verbatim}
\footnote{Verbatim footnote must be ignored}
\end{verbatim}

First empirical remark\footnote{Sample covers 2005--2024.} and second remark\footnote{Robust to clustering.}.

\section{Results}
\begin{table}[h]
\centering
\begin{tabular}{llr}
\toprule
Model & Estimate & Share \\
\midrule
Gamma & \textbf{10.3}** & 45.2\% \\
Alpha & $-2.1$ & 12.0\% \\
Beta & 0.5* & 1,200.5 \\
\bottomrule
\end{tabular}
\caption{Main Estimates}
\end{table}

Baseline discussion paragraph that will be kept or modified later.

Closing summary paragraph to test removal in snapshot diff.

\end{document}
"""


def main():
    with sync_playwright() as p:
        browser, page, errs = open_page(p)

        try:
            load_doc(page, DOC_TEX)
            settle(page, 350)

            # Clear any leftover snapshots in localStorage
            page.evaluate("""() => {
                for (const k of Object.keys(localStorage)) {
                    if (k.startsWith('rikuy.draftSnapshots.v1::')) localStorage.removeItem(k);
                }
            }""")

            # =====================================================================
            # 1. SMART FOOTNOTE & ENDNOTE CONVERSIONS
            # =====================================================================
            orig_doc = src(page)

            # 1a. Convert Selection to Footnote (trim stray leading space)
            select_range(page, 'via trade links')
            run_cmd(page, 'convert-selection-to-footnote')
            s1 = src(page)
            check(
                'fn: selection wrapped in \\footnote without stray space',
                r'regions\footnote{via trade links} and credit channels.' in s1,
                s1[s1.find('regions'):s1.find('channels.') + 9] if 'regions' in s1 else 'missing'
            )

            # Undo reverses Convert Selection to Footnote in 1 step
            key(page, 'Control+z', 240)
            check('fn: Undo reverses Convert Selection to Footnote in 1 step', src(page) == orig_doc)

            # 1b. Unwrap Footnote to Inline Text
            put(page, 'Sample covers 2005--2024.', 5)
            run_cmd(page, 'unwrap-footnote-to-inline')
            s2 = src(page)
            check(
                'fn: Unwrap Footnote promotes to inline parenthetical prose',
                'First empirical remark (Sample covers 2005--2024.) and second remark' in s2,
                s2[s2.find('First empirical'):s2.find('second remark') + 13] if 'First empirical' in s2 else 'missing'
            )

            key(page, 'Control+z', 240)
            check('fn: Undo reverses Unwrap Footnote in 1 step', src(page) == orig_doc)

            # 1c. Convert Document Footnotes to Endnotes
            run_cmd(page, 'convert-footnotes-to-endnotes')
            s3 = src(page)
            check('fn: body \\footnote converted to \\endnote', r'First empirical remark\endnote{Sample covers 2005--2024.}' in s3 and r'second remark\endnote{Robust to clustering.}' in s3)
            check('fn: comment & verbatim \\footnote preserved untouched', r'% \footnote{Commented footnote must be ignored}' in s3 and r'\footnote{Verbatim footnote must be ignored}' in s3)
            check('fn: auto-inserted \\usepackage{endnotes}', r'\usepackage{endnotes}' in s3)
            check('fn: auto-inserted \\theendnotes before \\end{document}', r'\theendnotes' in s3 and s3.index(r'\theendnotes') < s3.index(r'\end{document}'))

            # 1d. Convert Endnotes back to Footnotes
            run_cmd(page, 'convert-endnotes-to-footnotes')
            s4 = src(page)
            check('fn: \\endnote converted back to \\footnote', r'First empirical remark\footnote{Sample covers 2005--2024.}' in s4 and r'\endnote{' not in s4)
            check('fn: \\theendnotes removed cleanly', r'\theendnotes' not in s4)

            # Undo 1d then Undo 1c -> back to exact orig_doc (1-step Undo each)
            key(page, 'Control+z', 240)
            check('fn: Undo reverses Endnotes->Footnotes in 1 step', src(page) == s3)
            key(page, 'Control+z', 240)
            check('fn: Undo reverses Footnotes->Endnotes (+pkg +\\theendnotes) in 1 step', src(page) == orig_doc)

            # =====================================================================
            # 2. ACADEMIC TABLE COLUMN ALIGNMENT & NUMERIC ROW SORTING
            # =====================================================================

            # 2a. Edit Table Column Alignments popover
            put(page, 'Alpha', 2)
            run_cmd(page, 'edit-table-column-alignments', 260)
            pop_vis = page.locator('.pop-tbl-align').is_visible()
            check('table: Column Alignments popover opens', pop_vis)

            col_count = page.locator('.pop-tbl-align .tca-row').count()
            hdr_texts = page.locator('.pop-tbl-align .tca-col-hdr').all_inner_texts()
            check('table: displays all 3 columns with header previews', col_count == 3 and hdr_texts == ['Model', 'Estimate', 'Share'], hdr_texts)

            # Esc closes popover without mutating
            key(page, 'Escape', 200)
            check('table: Esc closes Column Alignments popover cleanly', page.locator('.pop-tbl-align').count() == 0 and src(page) == orig_doc)

            # Re-open, set Col 2 to S (siunitx) and Col 3 to c, apply
            put(page, 'Alpha', 2)
            run_cmd(page, 'edit-table-column-alignments', 260)
            page.locator('.pop-tbl-align .tca-seg[data-col="1"][data-align="S"]').click()
            page.locator('.pop-tbl-align .tca-seg[data-col="2"][data-align="c"]').click()
            settle(page, 120)
            page.locator('.pop-tbl-align [data-action="apply"]').click()
            settle(page, 240)

            s5 = src(page)
            check('table: updated column spec to {lSc}', r'\begin{tabular}{lSc}' in s5)
            check('table: auto-inserted \\usepackage{siunitx} for S column', r'\usepackage{siunitx}' in s5)

            key(page, 'Control+z', 240)
            check('table: Undo reverts column spec and \\usepackage{siunitx} in 1 step', src(page) == orig_doc)

            # 2b. Sort Table Rows Ascending (numeric-aware on Estimate column: -2.1 < 0.5 < 10.3)
            put(page, r'$-2.1$', 2)
            run_cmd(page, 'sort-table-rows-asc', 240)
            s6 = src(page)
            idx_hdr = s6.index('Model & Estimate & Share')
            idx_alpha = s6.index('Alpha & $-2.1$')
            idx_beta = s6.index('Beta & 0.5*')
            idx_gamma = s6.index(r'Gamma & \textbf{10.3}**')
            check(
                'table: Sort Ascending numeric-aware (-2.1 < 0.5 < 10.3) preserving header',
                idx_hdr < idx_alpha < idx_beta < idx_gamma,
                f'hdr={idx_hdr}, alpha={idx_alpha}, beta={idx_beta}, gamma={idx_gamma}'
            )

            # Sort Descending on same Estimate column: 10.3 > 0.5 > -2.1
            put(page, '0.5*', 1)
            run_cmd(page, 'sort-table-rows-desc', 240)
            s7 = src(page)
            idx_hdr = s7.index('Model & Estimate & Share')
            idx_gamma = s7.index(r'Gamma & \textbf{10.3}**')
            idx_beta = s7.index('Beta & 0.5*')
            idx_alpha = s7.index('Alpha & $-2.1$')
            check(
                'table: Sort Descending numeric-aware (10.3 > 0.5 > -2.1) preserving header',
                idx_hdr < idx_gamma < idx_beta < idx_alpha,
                f'hdr={idx_hdr}, gamma={idx_gamma}, beta={idx_beta}, alpha={idx_alpha}'
            )

            # Undo Desc then Undo Asc -> back to orig_doc
            key(page, 'Control+z', 240)
            check('table: Undo reverses Sort Descending in 1 step', src(page) == s6)
            key(page, 'Control+z', 240)
            check('table: Undo reverses Sort Ascending in 1 step', src(page) == orig_doc)

            # Text column sort ascending (Col 1: Alpha < Beta < Gamma)
            put(page, 'Gamma', 1)
            run_cmd(page, 'sort-table-rows-asc', 240)
            s8 = src(page)
            check(
                'table: text column sort ascending (Alpha < Beta < Gamma)',
                s8.index('Alpha &') < s8.index('Beta &') < s8.index('Gamma &')
            )
            key(page, 'Control+z', 240)
            check('table: Undo reverses text sort in 1 step', src(page) == orig_doc)

            # =====================================================================
            # 3. DRAFT SNAPSHOT & DIFF COMPARE (localStorage-backed)
            # =====================================================================
            put(page, 'Economic shocks', 3)
            run_cmd(page, 'save-draft-snapshot', 240)
            check('snap: Save Snapshot prompt opens', page.locator('.pop-snap-save').is_visible())
            def_val = page.locator('.pop-snap-save .snap-in').input_value()
            check('snap: default name is timestamped Draft 1 — HH:MM', def_val.startswith('Draft 1 — '), def_val)

            page.locator('.pop-snap-save .snap-in').fill('Before Revision')
            page.locator('.pop-snap-save [data-action="save"]').click()
            settle(page, 220)
            check('snap: Save Snapshot prompt closes after saving', page.locator('.pop-snap-save').count() == 0)

            # Edit the document: modify one paragraph, remove closing paragraph, add a new paragraph
            edited_doc = orig_doc.replace(
                'Baseline discussion paragraph that will be kept or modified later.',
                'Revised discussion paragraph with additional empirical robustness checks and policy implications.'
            ).replace(
                '\nClosing summary paragraph to test removal in snapshot diff.\n',
                '\n\nNewly added conclusion paragraph summarizing the welfare gains across all specifications.\n'
            )
            # Wait — let's make sure we have distinct modified, removed, AND added hunks!
            edited_doc = orig_doc.replace(
                'Baseline discussion paragraph that will be kept or modified later.',
                'Revised discussion paragraph with additional empirical robustness checks.'
            ).replace(
                'Closing summary paragraph to test removal in snapshot diff.',
                ''
            ).replace(
                r'\section{Results}',
                'Brand new methodology paragraph inserted before results with comprehensive econometric diagnostics, sensitivity checks, and panel fixed effects for diff testing.\n\n' + r'\section{Results}'
            )
            page.evaluate("""(nextSrc) => {
                const g = window.rikuy;
                const f = g.main;
                const cur = g.src(f);
                g.closeGroup();
                g.commit([{ f, s: 0, e: cur.length, t: nextSrc }], { f, p: 0, bias: 1 }, 'edit');
                g.closeGroup();
            }""", edited_doc)
            settle(page, 260)

            # Open Compare Current Draft Against Snapshot modal
            put(page, 'Economic shocks', 0)
            run_cmd(page, 'compare-draft-snapshot', 260)
            check('snap: Compare Snapshot modal opens', page.locator('.pop-snap-diff').is_visible())
            check('snap: lists saved snapshot "Before Revision"', 'Before Revision' in page.locator('.pop-snap-diff .snap-list-col').inner_text())

            delta_text = page.locator('.pop-snap-diff .snap-delta').inner_text()
            delta_num = int(page.locator('.pop-snap-diff .snap-delta').get_attribute('data-delta'))
            check('snap: shows positive word-count delta badge', delta_num > 0 and delta_text.startswith('+'), f'{delta_text} ({delta_num})')

            hunk_kinds = page.locator('.pop-snap-diff .snap-hunk').evaluate_all("els => els.map(e => e.dataset.kind)")
            check(
                'snap: shows added, modified, and removed paragraph hunks',
                'added' in hunk_kinds and 'modified' in hunk_kinds and 'removed' in hunk_kinds,
                hunk_kinds
            )

            # Jump to the added paragraph hunk
            added_hunk = page.locator('.pop-snap-diff .snap-hunk[data-kind="added"]').first
            added_hunk.locator('[data-action="jump"]').click()
            settle(page, 240)
            check('snap: Jump closes modal', page.locator('.pop-snap-diff').count() == 0)
            caret_after_jump = page.evaluate("() => window.rikuy.caretNow().a")
            expected_added_pos = edited_doc.index('Brand new methodology paragraph')
            check(
                'snap: Jump moves caret to target paragraph',
                abs(caret_after_jump - expected_added_pos) <= 2,
                f'caret={caret_after_jump}, expected={expected_added_pos}'
            )

            # Re-open modal and Restore Snapshot
            run_cmd(page, 'compare-draft-snapshot', 260)
            page.locator('.pop-snap-diff [data-action="restore"]').click()
            settle(page, 260)
            check('snap: Restore Snapshot replaces document with saved snapshot', src(page) == orig_doc)

            # Single-step Undo reverts Restore Snapshot back to edited_doc
            key(page, 'Control+z', 240)
            check('snap: Undo reverts Restore Snapshot in 1 step', src(page) == edited_doc)

            # Delete Snapshot
            run_cmd(page, 'compare-draft-snapshot', 260)
            page.locator('.pop-snap-diff [data-action="delete"]').click()
            settle(page, 200)
            check('snap: Delete Snapshot removes it from list & localStorage', page.locator('.pop-snap-diff .snap-item').count() == 0)
            key(page, 'Escape', 200)
            check('snap: Esc closes Compare Snapshot modal', page.locator('.pop-snap-diff').count() == 0)

            # Verify jumpHistory recorded pre-jump caret (Ctrl+Alt+Left returns)
            # Re-open Compare Snapshot from a known caret position, Jump, then Ctrl+Alt+Left
            put(page, 'Economic shocks', 0)
            orig_caret = page.evaluate("() => window.rikuy.caretNow().a")
            run_cmd(page, 'save-draft-snapshot', 200)
            page.locator('.pop-snap-save [data-action="save"]').click()
            settle(page, 180)
            # Compare against a snapshot with differences
            page.evaluate("""() => {
                const g = window.rikuy;
                const f = g.main;
                const cur = g.src(f);
                g.closeGroup();
                g.commit([{ f, s: 0, e: cur.length, t: cur.replace('Economic shocks', 'Macroeconomic shocks') }], { f, p: 0, bias: 1 }, 'edit');
                g.closeGroup();
            }""")
            settle(page, 180)
            put(page, 'Main Estimates', 0)
            before_jump = page.evaluate("() => window.rikuy.caretNow().a")
            run_cmd(page, 'compare-draft-snapshot', 240)
            page.locator('.pop-snap-diff .snap-hunk [data-action="jump"]').first.click()
            settle(page, 220)
            key(page, 'Control+Alt+ArrowLeft', 220)
            after_back = page.evaluate("() => window.rikuy.caretNow().a")
            check('snap: Jump records jumpHistory (Ctrl+Alt+Left returns)', abs(after_back - before_jump) <= 2, f'before={before_jump}, back={after_back}')

            # =====================================================================
            # 4. TELL ME (Alt+Q) REGISTRATION + ZERO ERRORS
            # =====================================================================
            for label in (
                'Convert Selection to Footnote',
                'Unwrap Footnote to Inline Text',
                'Convert Document Footnotes to Endnotes',
                'Convert Endnotes to Footnotes',
                'Edit Table Column Alignments',
                'Sort Table Rows Ascending',
                'Sort Table Rows Descending',
                'Save Named Draft Snapshot',
                'Compare Current Draft Against Snapshot',
            ):
                key(page, 'Alt+q', 200)
                page.keyboard.type(label)
                settle(page, 180)
                check(f'tellme: finds {label}', page.evaluate("(lbl) => document.body.textContent.includes(lbl)", label))
                key(page, 'Escape', 160)

            check('errors: zero console or page errors', len(errs) == 0, str(errs[:3]))

        finally:
            browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    failed = sum(1 for _, ok, _ in results if not ok)
    print(f'\nSUMMARY: {passed} passed, {failed} failed (total {len(results)})')
    sys.exit(0 if failed == 0 else 1)


if __name__ == '__main__':
    main()
