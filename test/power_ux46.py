#!/usr/bin/env python3
"""
Power-user UI/UX wave 46 end-to-end Playwright test suite (Tell Me / Alt+Q only):
  1. Theorems, Proofs & Assumptions (src/ui/theoremproof.js):
     - Insert Theorem & Proof Scaffold
     - Cycle Theorem Environment Type
     - Audit Theorems & Proofs (read-only modal + Jump)
  2. Footnotes & Margin Notes (src/ui/footnoteaudit.js):
     - Wrap Selection in Footnote
     - Unwrap Footnote or Margin Note to Inline Text
     - Audit Footnotes & Margin Notes (read-only modal + Jump)
  3. Bibliography & .bib Hygiene (src/ui/bibaudit.js):
     - Sort Bibliography Entries Alphabetically (.bib and \begin{thebibliography})
     - Audit Bibliography Entries & Missing Fields (read-only modal + Jump)
     - Format Bibliography Entries Consistently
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


def undo_source(page, target, f='main.tex'):
    page.evaluate("() => window.rikuy.cm && window.rikuy.cm.focus()")
    key(page, 'Control+z', 350)
    return src(page, f) == target


def open_bib_in_source(page, fname='refs.bib'):
    page.evaluate("(f) => window.rikuy.reveal(f, 0, true)", fname)
    settle(page, 350)


def tellme_has(page, query, expect_substr):
    key(page, 'Alt+q', 250)
    page.keyboard.type(query)
    settle(page, 200)
    txt = page.evaluate("""() => {
        const el = document.querySelector('.pop-tellme, .tellme-list, .pop');
        return el ? el.textContent : '';
    }""")
    key(page, 'Escape', 180)
    return expect_substr.lower() in txt.lower()


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as pw:
        browser, page, _srv = open_page(pw)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        try:
            # ---- 0. Tell Me (Alt+Q) discoverability & zero new shortcuts ----
            base_doc = (
                "\\documentclass{article}\n"
                "\\begin{document}\n"
                "\\section{Intro}\n"
                "Hello world. Every continuous function on a compact set is bounded.\n"
                "\\end{document}\n"
            )
            load_doc(page, base_doc)

            cmd_ids = [
                'insert-theorem-proof-scaffold',
                'cycle-theorem-environment-type',
                'audit-theorems-and-proofs',
                'wrap-selection-in-footnote',
                'unwrap-note-to-inline',
                'audit-footnotes-and-marginnotes',
                'sort-bib-entries-alphabetically',
                'audit-bib-entries-and-fields',
                'format-bib-entries-consistently',
            ]
            wave46_queries = [
                ('Insert Theorem & Proof Scaffold', 'Insert Theorem & Proof Scaffold'),
                ('Cycle Theorem Environment Type', 'Cycle Theorem Environment Type'),
                ('Audit Theorems & Proofs', 'Audit Theorems & Proofs'),
                ('Wrap Selection in Footnote', 'Wrap Selection in Footnote'),
                ('Unwrap Footnote or Margin Note', 'Unwrap Footnote or Margin Note'),
                ('Audit Footnotes & Margin Notes', 'Audit Footnotes & Margin Notes'),
                ('Sort Bibliography Entries Alphabetically', 'Sort Bibliography Entries Alphabetically'),
                ('Audit Bibliography Entries & Missing Fields', 'Audit Bibliography Entries & Missing Fields'),
                ('Format Bibliography Entries Consistently', 'Format Bibliography Entries Consistently'),
            ]
            found_all, zero_keys, tm_details = True, True, []
            for q, expected in wave46_queries:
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
                tm_details.append((q, hit))
                key(page, 'Escape', 120)
            check('Tell Me (Alt+Q) discovers all 9 wave 46 commands', found_all, tm_details)
            check('zero new keyboard shortcuts on all 9 wave 46 commands', zero_keys, tm_details)

            # ---- 1. Theorems, Proofs & Assumptions ----
            before = src(page)
            select_range(page, 'Every continuous function on a compact set is bounded.')
            check('insert-theorem-proof-scaffold runs with selection', run_cmd(page, 'insert-theorem-proof-scaffold'))
            after = src(page)
            check('preamble adds amsthm', '\\usepackage{amsthm}' in after)
            check('preamble adds newtheorem{theorem}{Theorem}', '\\newtheorem{theorem}{Theorem}' in after)
            check('theorem wraps selection with thm:1', '\\begin{theorem}[Title]\\label{thm:1}' in after and 'Every continuous function on a compact set is bounded.' in after)
            check('proof scaffold inserted immediately after theorem', '\\end{theorem}\n\\begin{proof}\nProof.\n\\end{proof}' in after)
            check('insert-theorem-proof-scaffold single Undo restores exact doc', undo_once(page, before))
            check('insert-theorem-proof-scaffold single Redo reapplies', redo_once(page, after))

            # Insert second theorem at caret (unique label thm:2)
            put(page, '\\end{proof}', len('\\end{proof}'))
            before2 = src(page)
            check('insert-theorem-proof-scaffold runs at caret (no selection)', run_cmd(page, 'insert-theorem-proof-scaffold'))
            after2 = src(page)
            check('second theorem gets unique label thm:2', '\\label{thm:2}' in after2)
            check('amsthm not duplicated', after2.count('\\usepackage{amsthm}') == 1)
            check('newtheorem{theorem} not duplicated', after2.count('\\newtheorem{theorem}{Theorem}') == 1)
            check('second insert single Undo', undo_once(page, before2))

            # Cycle Theorem Environment Type: theorem -> lemma -> proposition -> corollary -> definition -> assumption -> remark -> theorem
            put(page, 'Every continuous function')
            before_cyc = src(page)
            expected_cycle = [
                ('lemma', 'lem:1', 'Lemma'),
                ('proposition', 'prop:1', 'Proposition'),
                ('corollary', 'cor:1', 'Corollary'),
                ('definition', 'def:1', 'Definition'),
                ('assumption', 'assump:1', 'Assumption'),
                ('remark', 'rem:1', 'Remark'),
                ('theorem', 'thm:1', 'Theorem'),
            ]
            cyc_ok = True
            for env, lbl, title in expected_cycle:
                run_cmd(page, 'cycle-theorem-environment-type')
                cur_s = src(page)
                if ('\\begin{' + env + '}' not in cur_s) or ('\\end{' + env + '}' not in cur_s) or ('\\label{' + lbl + '}' not in cur_s) or ('\\newtheorem{' + env + '}{' + title + '}' not in cur_s):
                    cyc_ok = False
                    break
            check('cycle-theorem-environment-type full 7-step cycle + labels + newtheorem', cyc_ok)

            # Single undo on cycle (one step back from theorem -> remark)
            snap_before_one = src(page)
            put(page, 'Every continuous function')
            run_cmd(page, 'cycle-theorem-environment-type')
            check('cycle-theorem-environment-type single Undo', undo_once(page, snap_before_one))

            # Outside theorem env shows helpful toast
            put(page, 'Hello world.')
            check('cycle-theorem-environment-type outside theorem returns False', not run_cmd(page, 'cycle-theorem-environment-type'))
            check('cycle-theorem-environment-type outside shows toast', 'theorem' in toast_text(page).lower())

            # Audit Theorems & Proofs
            audit_thm_doc = (
                "\\documentclass{article}\n"
                "\\usepackage{amsthm}\n"
                "\\newtheorem{theorem}{Theorem}\n"
                "\\newtheorem{lemma}{Lemma}\n"
                "\\newtheorem{definition}{Definition}\n"
                "\\begin{document}\n"
                "See \\ref{thm:main} and \\cref{thm:main,lem:unproved}.\n"
                "\\begin{theorem}[Main]\\label{thm:main}\nA theorem.\n\\end{theorem}\n"
                "\\begin{proof}\nDone.\n\\end{proof}\n"
                "\\begin{lemma}\\label{lem:unproved}\nNo proof here.\n\\end{lemma}\n"
                "\\begin{theorem}\nMissing label and proof.\n\\end{theorem}\n"
                "\\begin{definition}\\label{def:x}\nA definition does not need a proof.\n\\end{definition}\n"
                "\\end{document}\n"
            )
            load_doc(page, audit_thm_doc)
            check('audit-theorems-and-proofs opens modal', run_cmd(page, 'audit-theorems-and-proofs'))
            thm_modal = page.evaluate("""() => {
                const pop = document.querySelector('.pop-theorem-audit46');
                if (!pop) return null;
                const rows = [...pop.querySelectorAll('.chk-row')];
                return {
                    summary: pop.querySelector('.chk-summary')?.textContent || '',
                    count: rows.length,
                    rows: rows.map(r => ({
                        env: r.dataset.env,
                        missingLabel: r.dataset.missingLabel,
                        missingProof: r.dataset.missingProof,
                        text: r.textContent,
                    })),
                };
            }""")
            check('theorem audit modal lists 4 blocks', thm_modal and thm_modal['count'] == 4, thm_modal)
            check('theorem audit flags 1 missing label & 2 missing proofs', thm_modal and '1 missing label' in thm_modal['summary'] and '2 missing proofs' in thm_modal['summary'], thm_modal and thm_modal['summary'])
            check('theorem audit counts 2 refs for thm:main', thm_modal and '2 refs' in thm_modal['rows'][0]['text'])
            check('theorem audit does not flag definition for missing proof', thm_modal and thm_modal['rows'][3]['missingProof'] == '0')
            # Jump button works
            page.locator('.pop-theorem-audit46 .chk-row').nth(1).locator('.chk-jump').click()
            settle(page, 250)
            check('theorem audit Jump closes modal', page.locator('.pop-theorem-audit46').count() == 0)
            caret_after_jump = page.evaluate("() => window.rikuy.caretNow()?.a")
            expected_lem_pos = audit_thm_doc.index('\\begin{lemma}')
            check('theorem audit Jump moves caret to lemma', caret_after_jump is not None and abs(caret_after_jump - expected_lem_pos) <= 2, (caret_after_jump, expected_lem_pos))

            # ---- 2. Footnotes & Margin Notes ----
            note_doc = (
                "\\documentclass{article}\n"
                "\\begin{document}\n"
                "The result holds. Extra detail here.\n"
                "Already a note\\footnote{Inner \\emph{nested {braces}} text} end.\n"
                "Margin item\\marginpar{Side remark} done.\n"
                "\\end{document}\n"
            )
            load_doc(page, note_doc)
            before_fn = src(page)
            select_range(page, 'Extra detail here.')
            check('wrap-selection-in-footnote wraps selection', run_cmd(page, 'wrap-selection-in-footnote'))
            after_fn = src(page)
            check('wrap-selection-in-footnote trims preceding space', 'holds.\\footnote{Extra detail here.}' in after_fn, after_fn)
            check('wrap-selection-in-footnote single Undo', undo_once(page, before_fn))

            # Empty footnote insertion at caret
            put(page, 'The result holds.', len('The result holds.'))
            before_empty_fn = src(page)
            check('wrap-selection-in-footnote inserts empty footnote at caret', run_cmd(page, 'wrap-selection-in-footnote'))
            check('empty \\footnote{} inserted', 'The result holds.\\footnote{}' in src(page))
            check('empty footnote single Undo', undo_once(page, before_empty_fn))

            # Unwrap footnote with nested balanced braces
            before_unw = src(page)
            put(page, 'nested {braces}')
            check('unwrap-note-to-inline unwraps nested footnote', run_cmd(page, 'unwrap-note-to-inline'))
            after_unw = src(page)
            check('nested footnote unwrapped cleanly', 'Already a noteInner \\emph{nested {braces}} text end.' in after_unw, after_unw)
            check('unwrap footnote single Undo', undo_once(page, before_unw))

            # Unwrap marginpar
            before_mp = src(page)
            put(page, 'Side remark')
            check('unwrap-note-to-inline unwraps marginpar', run_cmd(page, 'unwrap-note-to-inline'))
            check('marginpar unwrapped cleanly', 'Margin itemSide remark done.' in src(page))
            check('unwrap marginpar single Undo', undo_once(page, before_mp))

            # Outside any note -> helpful toast
            put(page, 'The result holds.')
            check('unwrap-note-to-inline outside note returns False', not run_cmd(page, 'unwrap-note-to-inline'))
            check('unwrap-note-to-inline outside note shows toast', 'footnote' in toast_text(page).lower())

            # Source-mode edit for wrap-selection-in-footnote
            before_src_fn = src(page)
            check('enter source mode', enter_source(page, 'Extra detail here.'))
            select_source(page, 'Extra detail here.')
            check('wrap-selection-in-footnote works in source mode', run_cmd(page, 'wrap-selection-in-footnote'))
            check('source-mode footnote applied', 'holds.\\footnote{Extra detail here.}' in src(page))
            check('source-mode footnote single Undo', undo_source(page, before_src_fn))
            leave_source(page)

            # Audit Footnotes & Margin Notes
            long_text = ' '.join(['word'] * 65)
            audit_note_doc = (
                "\\documentclass{article}\n"
                "\\begin{document}\n"
                "Clean sentence.\\footnote{Short clean note.}\n"
                "Bad spacing \\footnote{Has space before command and before period}.\n"
                "Long margin\\marginpar{" + long_text + "} end.\n"
                "\\end{document}\n"
            )
            load_doc(page, audit_note_doc)
            check('audit-footnotes-and-marginnotes opens modal', run_cmd(page, 'audit-footnotes-and-marginnotes'))
            note_modal = page.evaluate("""() => {
                const pop = document.querySelector('.pop-note-audit46');
                if (!pop) return null;
                const rows = [...pop.querySelectorAll('.chk-row')];
                return {
                    summary: pop.querySelector('.chk-summary')?.textContent || '',
                    count: rows.length,
                    rows: rows.map(r => r.textContent),
                };
            }""")
            check('note audit modal lists 3 notes', note_modal and note_modal['count'] == 3, note_modal)
            check('note audit flags 1 long note (>60w)', note_modal and '1 long (>60w)' in note_modal['summary'], note_modal and note_modal['summary'])
            check('note audit flags space before footnote & before punctuation', note_modal and 'space before \\footnote' in note_modal['rows'][1] and 'before punctuation "."' in note_modal['rows'][1], note_modal and note_modal['rows'][1])
            page.locator('.pop-note-audit46 .chk-row').nth(2).locator('.chk-jump').click()
            settle(page, 250)
            check('note audit Jump closes modal', page.locator('.pop-note-audit46').count() == 0)

            # ---- 3. Bibliography & .bib Hygiene ----
            bib_unsorted = (
                "% Project references\n"
                "@string{aer = {American Economic Review}}\n\n"
                "@ARTICLE{zeta2022,\n"
                'author = "Zeta, Alice",\n'
                'title = "Zeta Paper",\n'
                "year = 2022,\n"
                "month = jan,\n"
                "journal = aer\n"
                "}\n\n"
                "@book{alpha2020,\n"
                '  TITLE = "Alpha Book",\n'
                "  year = 2020\n"
                "}\n\n"
                "@inproceedings{beta2021,\n"
                "  author = {Beta, Bob},\n"
                "  title = {Beta Talk},\n"
                "  year = 2021\n"
                "}\n\n"
                "@article{beta2021,\n"
                "  author = {Beta, Bob},\n"
                "  title = {Duplicate Key},\n"
                "  journal = {JPE},\n"
                "  year = 2021\n"
                "}\n"
            )
            bib_tex = (
                "\\documentclass{article}\n"
                "\\begin{document}\n"
                "We cite \\cite{zeta2022} and \\citep{missingKey99}.\n"
                "\\bibliography{refs}\n"
                "\\end{document}\n"
            )
            load_doc(page, {'main.tex': bib_tex, 'refs.bib': bib_unsorted})

            # Audit Bibliography Entries & Missing Fields
            check('audit-bib-entries-and-fields opens modal', run_cmd(page, 'audit-bib-entries-and-fields'))
            bib_modal = page.evaluate("""() => {
                const pop = document.querySelector('.pop-bib-audit46');
                if (!pop) return null;
                const rows = [...pop.querySelectorAll('.chk-row')];
                return {
                    summary: pop.querySelector('.chk-summary')?.textContent || '',
                    cats: rows.map(r => r.dataset.category + ':' + r.dataset.key),
                    texts: rows.map(r => r.textContent),
                };
            }""")
            check('bib audit detects duplicate key beta2021', bib_modal and 'duplicate:beta2021' in bib_modal['cats'], bib_modal)
            check('bib audit detects missing fields on alpha2020 & beta2021', bib_modal and 'missing-fields:alpha2020' in bib_modal['cats'] and 'missing-fields:beta2021' in bib_modal['cats'], bib_modal)
            check('bib audit detects uncited keys', bib_modal and 'uncited:alpha2020' in bib_modal['cats'], bib_modal)
            check('bib audit detects undefined citation missingKey99', bib_modal and 'missing-cited:missingKey99' in bib_modal['cats'], bib_modal)
            # Jump to .bib entry from modal
            page.locator('.pop-bib-audit46 .chk-row').first.locator('.chk-jump').click()
            settle(page, 300)
            check('bib audit Jump closes modal', page.locator('.pop-bib-audit46').count() == 0)

            # Format Bibliography Entries Consistently (on refs.bib in source pane)
            open_bib_in_source(page, 'refs.bib')
            before_fmt = src(page, 'refs.bib')
            check('format-bib-entries-consistently runs on active .bib', run_cmd(page, 'format-bib-entries-consistently'))
            after_fmt = src(page, 'refs.bib')
            check('format lowercases @ARTICLE -> @article', '@article{zeta2022,' in after_fmt, after_fmt[:250])
            check('format aligns = with 2-space indent & braces & trailing comma', '  author  = {Zeta, Alice},' in after_fmt and '  year    = 2022,' in after_fmt and '  month   = jan,' in after_fmt, after_fmt[:350])
            check('format wraps unbraced non-numeric/non-month journal value', '  journal = {aer},' in after_fmt, after_fmt[:350])
            check('format preserves @string and leading comment', '% Project references' in after_fmt and '@string{aer = {American Economic Review}}' in after_fmt)
            check('format-bib-entries-consistently single Undo', undo_source(page, before_fmt, 'refs.bib'))

            # Sort Bibliography Entries Alphabetically (on refs.bib)
            open_bib_in_source(page, 'refs.bib')
            before_sort = src(page, 'refs.bib')
            check('sort-bib-entries-alphabetically runs on active .bib', run_cmd(page, 'sort-bib-entries-alphabetically'))
            after_sort = src(page, 'refs.bib')
            pos_a = after_sort.index('alpha2020')
            pos_b = after_sort.index('beta2021')
            pos_z = after_sort.index('zeta2022')
            check('sort-bib orders alpha2020 < beta2021 < zeta2022', pos_a < pos_b < pos_z, (pos_a, pos_b, pos_z))
            check('sort-bib preserves leading comment and @string at top', after_sort.index('% Project references') < pos_a and after_sort.index('@string{aer') < pos_a)
            check('sort-bib single Undo', undo_source(page, before_sort, 'refs.bib'))

            leave_source(page)
            # Sort \begin{thebibliography} in .tex file
            thebib_doc = (
                "\\documentclass{article}\n"
                "\\begin{document}\n"
                "\\begin{thebibliography}{9}\n"
                "\\bibitem{smith2020} Smith (2020).\n"
                "\\bibitem{adams2019} Adams (2019).\n"
                "\\bibitem{miller2021} Miller (2021).\n"
                "\\end{thebibliography}\n"
                "\\end{document}\n"
            )
            load_doc(page, thebib_doc)
            before_tb = src(page)
            check('sort-bib-entries-alphabetically runs on thebibliography', run_cmd(page, 'sort-bib-entries-alphabetically'))
            after_tb = src(page)
            check('thebibliography sorted adams2019 < miller2021 < smith2020', after_tb.index('adams2019') < after_tb.index('miller2021') < after_tb.index('smith2020'))
            check('thebibliography sort single Undo', undo_once(page, before_tb))

            # format-bib on non-.bib file shows helpful toast
            check('format-bib on .tex file returns False with toast', (not run_cmd(page, 'format-bib-entries-consistently')) and '.bib' in toast_text(page).lower())

            # Clean bib audit -> toast with 0 issues
            clean_bib = "@article{k1,\n  author  = {A},\n  title   = {T},\n  journal = {J},\n  year    = 2024,\n}\n"
            clean_tex = "\\documentclass{article}\n\\begin{document}\n\\cite{k1}\n\\end{document}\n"
            load_doc(page, {'main.tex': clean_tex, 'refs.bib': clean_bib})
            check('clean bib audit reports 0 issues', run_cmd(page, 'audit-bib-entries-and-fields') and '0 issues' in toast_text(page).lower())

            check('zero console errors', len(console_errors) == 0, console_errors)
            check('zero page errors', len(page_errors) == 0, page_errors)
        finally:
            browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\nSUMMARY: {len(results) - len(failed)}/{len(results)} passed")
    if failed:
        for name, _, detail in failed:
            print(f"  FAILED: {name} -- {detail}")
        sys.exit(1)


if __name__ == '__main__':
    main()
