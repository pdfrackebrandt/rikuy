#!/usr/bin/env python3
r"""End-to-end Playwright test for Power-User UI/UX Wave 49:
  1. Empirical Tables & Replication Polish (src/ui/empiricalpolish.js):
     - Insert Summary Statistics Grid
     - Insert Covariate Balance Grid
     - Audit Floats: Captions, Rules & Labels (read-only modal)
  2. Quotations, Footnote Citations & TeX Spacing (src/ui/quoteergo.js):
     - Wrap Selection in Block Quote (quote / quotation)
     - Toggle Inline Citation vs. Footnote Citation
     - Audit Latin Abbreviations & Inter-Word Spacing (read-only modal)
  3. Referee Responses, Disclosures & Outline Depth (src/ui/refereeergo.js):
     - Insert Referee Response Letter Scaffold
     - Insert Acknowledgments & Funding Disclosure
     - Audit Document Outline & Section Depth (read-only modal)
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
        const s = doc.getValue();
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('source needle not found: ' + needle);
        g.cm.focus();
        doc.setSelection(doc.posFromIndex(i), doc.posFromIndex(i + needle.length));
    }""", needle)
    settle(page, 180)


def leave_source(page):
    if in_source(page):
        key(page, 'Control+Alt+\\', 600)


WAVE49_IDS = [
    'insert-summary-stats-table-template',
    'insert-balance-table-template',
    'audit-tables-captions-and-notes',
    'insert-block-quote-environment',
    'convert-inline-cite-to-footnote-cite',
    'audit-abbreviations-and-spacing',
    'insert-referee-response-scaffold',
    'insert-acknowledgments-and-funding-block',
    'audit-document-structure-and-depth',
]


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _srv = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new keyboard shortcuts ----
        queries = [
            ('insert-summary-stats-table-template', 'Summary Statistics Grid'),
            ('insert-balance-table-template', 'Covariate Balance Grid'),
            ('audit-tables-captions-and-notes', 'Audit Floats'),
            ('insert-block-quote-environment', 'Block Quote'),
            ('convert-inline-cite-to-footnote-cite', 'Footnote Citation'),
            ('audit-abbreviations-and-spacing', 'Latin Abbreviations'),
            ('insert-referee-response-scaffold', 'Referee Response'),
            ('insert-acknowledgments-and-funding-block', 'Acknowledgments & Funding Disclosure'),
            ('audit-document-structure-and-depth', 'Audit Document Outline & Section Depth'),
        ]
        for cid, q in queries:
            key(page, 'Alt+q', 220)
            page.keyboard.type(q, delay=10)
            settle(page, 180)
            hit = page.evaluate("""(q) => {
                const items = [...document.querySelectorAll('#tm-list .tm-item, .tm-item, [role="option"]')];
                const m = items.find(el => el.textContent && el.textContent.includes(q));
                if (!m) return null;
                const k = m.querySelector('.tm-k, .tm-key, kbd');
                return { text: m.textContent.trim(), keyBadge: k ? k.textContent.trim() : '' };
            }""", q)
            check('tellme:discover:' + cid, hit is not None and not hit.get('keyBadge'), str(hit))
            key(page, 'Escape', 140)

        no_keys = page.evaluate("""(ids) => {
            const g = window.rikuy;
            const list = g.commands ? [...g.commands.values()] : [];
            return ids.every(id => {
                const c = list.find(x => x.id === id);
                return !c || !c.keys || c.keys.length === 0;
            });
        }""", WAVE49_IDS)
        check('tellme:zero-new-shortcuts', no_keys)

        # ---- 1. Empirical Tables & Replication Polish ----
        base_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "\\section{Empirical Results}\n"
            "Anchor line for tables.\n"
            "\\end{document}\n"
        )
        load_doc(page, base_doc)

        # 1a. Insert Summary Statistics Grid (adds booktabs + unique label + single Undo)
        before_ss = src(page)
        put(page, 'Anchor line for tables.', len('Anchor line for tables.'))
        run_cmd(page, 'insert-summary-stats-table-template')
        after_ss = src(page)
        check('sumstats:adds-booktabs', '\\usepackage{booktabs}' in after_ss)
        check('sumstats:has-caption-label', '\\caption{Summary Statistics}' in after_ss and '\\label{tab:sumstats}' in after_ss)
        check('sumstats:has-columns', 'Variable & $N$ & Mean & SD & Min & Max' in after_ss and '\\toprule' in after_ss and '\\bottomrule' in after_ss)
        check('sumstats:has-notes', 'Notes:' in after_ss)
        check('sumstats:selects-caption', selection_text(page) == 'Summary Statistics', selection_text(page))
        check('sumstats:undo-single', undo_once(page, before_ss))
        check('sumstats:redo-single', redo_once(page, after_ss))

        # Second insert increments label to tab:sumstats2 without duplicating booktabs
        put(page, '\\end{table}', len('\\end{table}'))
        run_cmd(page, 'insert-summary-stats-table-template')
        after_ss2 = src(page)
        check('sumstats:unique-label-2', '\\label{tab:sumstats2}' in after_ss2)
        check('sumstats:booktabs-not-duplicated', after_ss2.count('\\usepackage{booktabs}') == 1)

        # 1b. Insert Covariate Balance Grid
        load_doc(page, base_doc)
        before_bal = src(page)
        put(page, 'Anchor line for tables.', len('Anchor line for tables.'))
        run_cmd(page, 'insert-balance-table-template')
        after_bal = src(page)
        check('balance:adds-booktabs', '\\usepackage{booktabs}' in after_bal)
        check('balance:has-caption-label', '\\caption{Covariate Balance}' in after_bal and '\\label{tab:balance}' in after_bal)
        check('balance:has-columns', 'Variable & Control & Treated & Diff. & $p$-value' in after_bal)
        check('balance:selects-caption', selection_text(page) == 'Covariate Balance', selection_text(page))
        check('balance:undo-single', undo_once(page, before_bal))
        redo_once(page, after_bal)
        put(page, '\\end{table}', len('\\end{table}'))
        run_cmd(page, 'insert-balance-table-template')
        check('balance:unique-label-2', '\\label{tab:balance2}' in src(page))

        # 1c. Audit Floats: Captions, Rules & Labels
        audit_tab_doc = (
            "\\documentclass{article}\n"
            "\\usepackage{booktabs}\n"
            "\\begin{document}\n"
            "See Table~\\ref{tab:clean}.\n"
            "\\begin{table}[htbp]\n"
            "  \\caption{Clean Booktabs}\n"
            "  \\label{tab:clean}\n"
            "  \\begin{tabular}{lr}\\toprule A & 1 \\\\ \\bottomrule\\end{tabular}\n"
            "\\end{table}\n"
            "\\begin{longtable}{lr}\n"
            "  \\hline\n"
            "  B & 2 \\\\\n"
            "  \\hline\n"
            "\\end{longtable}\n"
            "\\begin{sidewaystable}\n"
            "  \\caption{Wide Results}\n"
            "  \\label{tab:orphan}\n"
            "  \\begin{tabular}{lr}\\toprule C & 3 \\\\ \\bottomrule\\end{tabular}\n"
            "\\end{sidewaystable}\n"
            "\\end{document}\n"
        )
        load_doc(page, audit_tab_doc)
        run_cmd(page, 'audit-tables-captions-and-notes', 350)
        t_pop = page.evaluate("""() => {
            const p = document.querySelector('.pop-tables-audit49');
            if (!p) return null;
            return {
                summary: p.querySelector('.chk-summary')?.textContent || '',
                rows: [...p.querySelectorAll('.chk-row')].map(r => r.textContent.trim()),
                jumps: p.querySelectorAll('.chk-jump').length,
            };
        }""")
        check('tables-audit:opens-3-rows', t_pop is not None and len(t_pop['rows']) == 3 and t_pop['jumps'] == 3, str(t_pop))
        check('tables-audit:clean-ok', t_pop and any('Clean Booktabs' in r and 'OK' in r for r in t_pop['rows']))
        check('tables-audit:flags-longtable', t_pop and any('longtable' in r and 'NO CAPTION' in r and 'NO LABEL' in r and 'HLINE' in r for r in t_pop['rows']))
        check('tables-audit:flags-unreferenced', t_pop and any('sidewaystable' in r and 'UNREFERENCED' in r for r in t_pop['rows']))
        page.click('.pop-tables-audit49 .chk-jump')
        settle(page, 200)
        check('tables-audit:jump-closes-modal', page.evaluate("() => !document.querySelector('.pop-tables-audit49')"))

        # Empty table audit toast
        load_doc(page, base_doc)
        run_cmd(page, 'audit-tables-captions-and-notes', 250)
        check('tables-audit:empty-toast', 'no table' in toast_text(page).lower(), toast_text(page))

        # ---- 2. Quotations, Footnote Citations & TeX Spacing ----
        quote_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "Here is a notable sentence to quote.\n"
            "Prior work finds strong effects \\citep[p.~12]{smith2020} and confirms them \\cite{jones2021}.\n"
            "Plain prose without any citations here.\n"
            "\\end{document}\n"
        )
        load_doc(page, quote_doc)

        # 2a. Wrap selection in quote, toggle to quotation, toggle back, insert empty scaffold
        before_q = src(page)
        select_range(page, 'Here is a notable sentence to quote.')
        run_cmd(page, 'insert-block-quote-environment')
        after_q_wrap = src(page)
        check('quote:wraps-selection', '\\begin{quote}\nHere is a notable sentence to quote.\n\\end{quote}' in after_q_wrap)
        check('quote:wrap-undo-single', undo_once(page, before_q))
        redo_once(page, after_q_wrap)

        # Toggle quote -> quotation -> quote
        put(page, 'notable sentence', 2)
        run_cmd(page, 'insert-block-quote-environment')
        after_q_tog = src(page)
        check('quote:toggle-to-quotation', '\\begin{quotation}' in after_q_tog and '\\end{quotation}' in after_q_tog and '\\begin{quote}' not in after_q_tog)
        check('quote:toggle-undo-single', undo_once(page, after_q_wrap))
        redo_once(page, after_q_tog)
        put(page, 'notable sentence', 2)
        run_cmd(page, 'insert-block-quote-environment')
        check('quote:toggle-back-to-quote', '\\begin{quote}' in src(page) and '\\begin{quotation}' not in src(page))

        # Empty scaffold when outside quote and no selection
        load_doc(page, quote_doc)
        before_empty_q = src(page)
        put(page, 'Plain prose without any citations here.', len('Plain prose without any citations here.'))
        run_cmd(page, 'insert-block-quote-environment')
        check('quote:insert-empty-scaffold', '\\begin{quote}\n  \n\\end{quote}' in src(page))
        check('quote:empty-undo-single', undo_once(page, before_empty_q))

        # 2b. Toggle inline citation <-> footnote citation
        load_doc(page, quote_doc)
        before_cite = src(page)
        put(page, '\\citep[p.~12]{smith2020}', 4)
        run_cmd(page, 'convert-inline-cite-to-footnote-cite')
        after_fn_cite = src(page)
        check('cite-fn:wraps-with-opt', '\\footnote{\\citep[p.~12]{smith2020}.}' in after_fn_cite)
        check('cite-fn:wrap-undo-single', undo_once(page, before_cite))
        redo_once(page, after_fn_cite)

        # Unwrap back to inline
        put(page, '\\footnote{\\citep[p.~12]{smith2020}.}', 12)
        run_cmd(page, 'convert-inline-cite-to-footnote-cite')
        after_unwrap = src(page)
        check('cite-fn:unwraps-exact-roundtrip', after_unwrap == before_cite)
        check('cite-fn:unwrap-undo-single', undo_once(page, after_fn_cite))

        # Helpful toast when not on a citation
        put(page, 'Plain prose without', 3)
        run_cmd(page, 'convert-inline-cite-to-footnote-cite')
        check('cite-fn:no-cite-toast', 'cite' in toast_text(page).lower(), toast_text(page))

        # 2c. Audit Latin Abbreviations & Inter-Word Spacing
        spacing_doc = (
            "\\documentclass{article}\n"
            "% e.g. comment should be ignored\n"
            "\\begin{document}\n"
            "Many countries, e.g. France and Germany, adopted it.\n"
            "Prior studies by Smith et al. show robust gains.\n"
            "Clean forms: i.e., this one, e.g.\\ that one, and cf.~Appendix.\n"
            "This sentence has  an accidental double space.\n"
            "$e.g. x + y = 2$ should be ignored in math.\n"
            "\\begin{verbatim}\n"
            "vs. raw  verbatim  ignored\n"
            "\\end{verbatim}\n"
            "\\begin{tabular}{ll}\n"
            "  Col1   &   Col2 \\\\\n"
            "\\end{tabular}\n"
            "\\end{document}\n"
        )
        load_doc(page, spacing_doc)
        run_cmd(page, 'audit-abbreviations-and-spacing', 350)
        s_pop = page.evaluate("""() => {
            const p = document.querySelector('.pop-abbrev-audit49');
            if (!p) return null;
            return {
                summary: p.querySelector('.chk-summary')?.textContent || '',
                rows: [...p.querySelectorAll('.chk-row')].map(r => r.textContent.trim()),
                jumps: p.querySelectorAll('.chk-jump').length,
            };
        }""")
        check('spacing-audit:opens-2-or-3', s_pop is not None and len(s_pop['rows']) == 2, str(s_pop))
        # Note: "e.g. France" has uppercase F, whereas "et al. show" has lowercase s, plus "has  an" double space!
        # Let's also test lowercase e.g. directly below.
        check('spacing-audit:flags-et-al', s_pop and any('et al.' in r and 'ABBREV SPACING' in r for r in s_pop['rows']))
        check('spacing-audit:flags-double-space', s_pop and any('DOUBLE SPACE' in r for r in s_pop['rows']))
        check('spacing-audit:skips-comment-math-verb-tab', s_pop and not any('comment' in r or 'verbatim' in r or 'Col1' in r for r in s_pop['rows']))
        page.click('.pop-abbrev-audit49 .chk-jump')
        settle(page, 200)
        check('spacing-audit:jump-works', page.evaluate("() => !document.querySelector('.pop-abbrev-audit49')"))

        # Test lowercase e.g. and i.e.
        lc_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "Consider e.g. linear models and i.e. ordinary least squares estimators.\n"
            "\\end{document}\n"
        )
        load_doc(page, lc_doc)
        run_cmd(page, 'audit-abbreviations-and-spacing', 300)
        lc_count = page.evaluate("() => document.querySelectorAll('.pop-abbrev-audit49 .chk-row').length")
        check('spacing-audit:flags-eg-and-ie-lowercase', lc_count == 2, str(lc_count))
        key(page, 'Escape', 150)

        # Clean doc toast
        load_doc(page, base_doc)
        run_cmd(page, 'audit-abbreviations-and-spacing', 250)
        check('spacing-audit:clean-toast', 'no latin abbreviation' in toast_text(page).lower(), toast_text(page))

        # ---- 3. Referee Responses, Disclosures & Outline Depth ----
        ref_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "Could the authors clarify the identification strategy?\n"
            "End anchor.\n"
            "\\end{document}\n"
        )
        load_doc(page, ref_doc)

        # 3a. Insert Referee Response Letter Scaffold (no selection)
        before_ref = src(page)
        put(page, 'End anchor.', len('End anchor.'))
        run_cmd(page, 'insert-referee-response-scaffold')
        after_ref1 = src(page)
        check('referee:inserts-scaffold', '\\section*{Response to Referee 1}' in after_ref1 and '\\paragraph{Comment 1.}' in after_ref1 and '\\paragraph{Response 1.}' in after_ref1)
        check('referee:undo-single', undo_once(page, before_ref))
        redo_once(page, after_ref1)

        # Wrap selection as Referee 2 comment (auto-increments when Referee 1 exists)
        select_range(page, 'Could the authors clarify the identification strategy?')
        run_cmd(page, 'insert-referee-response-scaffold')
        after_ref2 = src(page)
        check('referee:wraps-selection-and-increments', '\\section*{Response to Referee 2}' in after_ref2 and '\\textit{Could the authors clarify the identification strategy?}' in after_ref2)
        check('referee:wrap-undo-single', undo_once(page, after_ref1))

        # 3b. Insert Acknowledgments & Funding Disclosure
        load_doc(page, ref_doc)
        before_ack = src(page)
        put(page, 'End anchor.', len('End anchor.'))
        run_cmd(page, 'insert-acknowledgments-and-funding-block')
        after_ack = src(page)
        check('ack:inserts-block', '\\section*{Acknowledgments}' in after_ack and '\\paragraph{Funding.}' in after_ack and '\\paragraph{Declarations of Interest.}' in after_ack and '\\paragraph{Data and Code Availability.}' in after_ack)
        check('ack:selects-placeholder', selection_text(page) == '[Funding Agency, Grant Number]', selection_text(page))
        check('ack:undo-single', undo_once(page, before_ack))

        # 3c. Audit Document Outline & Section Depth
        outline_doc = (
            "\\documentclass{article}\n"
            "\\begin{document}\n"
            "\\section{Introduction}\n"
            "This introduction contains more than ten words so it should not be flagged as near empty at all.\n"
            "\\subsubsection{Skipped Detail}\n"
            "Too short.\n"
            "\\subsection{Methods}\n"
            "Our empirical strategy relies on a difference-in-differences design with staggered adoption across twenty-five regions.\n"
            "\\end{document}\n"
        )
        load_doc(page, outline_doc)
        run_cmd(page, 'audit-document-structure-and-depth', 350)
        o_pop = page.evaluate("""() => {
            const p = document.querySelector('.pop-outline-audit49');
            if (!p) return null;
            return {
                summary: p.querySelector('.chk-summary')?.textContent || '',
                rows: [...p.querySelectorAll('.chk-row')].map(r => r.textContent.trim()),
                jumps: p.querySelectorAll('.chk-jump').length,
            };
        }""")
        check('outline-audit:opens-3-headings', o_pop is not None and len(o_pop['rows']) == 3 and o_pop['jumps'] == 3, str(o_pop))
        check('outline-audit:intro-clean', o_pop and any('Introduction' in r and 'SKIPPED' not in r and 'NEAR-EMPTY' not in r for r in o_pop['rows']))
        check('outline-audit:flags-skipped-and-empty', o_pop and any('Skipped Detail' in r and 'SKIPPED LEVEL' in r and 'NEAR-EMPTY' in r for r in o_pop['rows']))
        page.click('.pop-outline-audit49 .chk-jump')
        settle(page, 200)
        check('outline-audit:jump-works', page.evaluate("() => !document.querySelector('.pop-outline-audit49')"))

        # Empty outline toast
        load_doc(page, "\\documentclass{article}\n\\begin{document}\nNo headings here.\n\\end{document}\n")
        run_cmd(page, 'audit-document-structure-and-depth', 250)
        check('outline-audit:empty-toast', 'no section headings' in toast_text(page).lower(), toast_text(page))

        # ---- 4. Source mode verification ----
        load_doc(page, quote_doc)
        ok_src = enter_source(page, 'notable sentence')
        check('source:entered', ok_src)
        select_source(page, 'Here is a notable sentence to quote.')
        run_cmd(page, 'insert-block-quote-environment')
        check('source:quote-wrap-works', '\\begin{quote}\nHere is a notable sentence to quote.\n\\end{quote}' in src(page))
        leave_source(page)

        # ---- 5. Zero console/page errors ----
        check('no-console-errors', len(console_errors) == 0, str(console_errors))
        check('no-page-errors', len(page_errors) == 0, str(page_errors))

        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f'\nSUMMARY: {passed}/{total} passed')
    sys.exit(0 if passed == total else 1)


if __name__ == '__main__':
    main()
