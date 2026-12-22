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


def src_mode_select(page, needle):
    page.evaluate("""([needle]) => {
        const g = window.rikuy;
        const doc = g.cm.getDoc();
        const s = doc.getValue();
        const i = s.indexOf(needle);
        if (i < 0) throw new Error('needle not found: ' + needle);
        doc.setSelection(doc.posFromIndex(i), doc.posFromIndex(i + needle.length));
        g.cm.focus();
    }""", [needle])
    settle(page, 180)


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


def src_pane_open(page):
    return page.evaluate("() => !!document.querySelector('#srcpane') && getComputedStyle(document.querySelector('#srcpane')).display !== 'none'")



def close_pops(page):
    key(page, 'Escape', 120)



SET = r'\left\{ x \in \mathbb{R} \;\middle|\; '


def main():
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser, page, _errs = open_page(p)
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))

        # ---- 0. Tell Me (Alt+Q) discoverability & zero new global shortcuts ----
        load_doc(page, '\\documentclass{article}\n\\begin{document}\nHello world.\n\\end{document}\n')
        settle(page, 300)
        queries = [
            'Insert Set-Builder Notation Scaffold',
            'Insert or Cycle Sum / Prod / Int / Lim',
            'Audit Calculus & Set Notation',
            'Insert Reference to Nearest Preceding Label',
            'Insert List of Figures & List of Tables',
            'Audit Unreferenced Floats & Equations',
            'Normalize Latin Abbreviation Spacing',
            'Cycle Prose Emphasis at Caret',
            'Audit Academic Prose & Abbreviations',
        ]
        found_all, zero_keys, tm_details = True, True, []
        for q in queries:
            key(page, 'Alt+q', 180)
            page.keyboard.type(q)
            settle(page, 300)
            hit = page.evaluate("""(expected) => {
                const rows = [...document.querySelectorAll('#tellme-pop .tm-row, .pop-tellme .tm-row, .tm-item, [role=option]')];
                const row = rows.find(r => r.textContent.includes(expected));
                if (!row) return { found: false, keyBadge: '' };
                const k = row.querySelector('.tm-key, kbd, .key');
                return { found: true, keyBadge: k ? k.textContent.trim() : '' };
            }""", q)
            found_all = found_all and hit['found']
            zero_keys = zero_keys and not hit['keyBadge']
            tm_details.append((q, hit))
            key(page, 'Escape', 120)
        check('Tell Me (Alt+Q) discovers all 9 Wave 65 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 65 commands', zero_keys, str(tm_details))

        # ---- 1. Set-builder notation scaffold ----
        doc_s = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            'Let MARK be a set, and $y = VAL$ holds.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_s)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-set-builder-notation-scaffold')
        s1 = src(page)
        check('set builder: outside math inserts scaffold wrapped in $...$',
              'Let MARK$' + SET + r'x > 0 \right\}$ be a set' in s1, s1)
        check('set builder: single undo restores original', undo_once(page, doc_s), src(page))
        check('set builder: redo reapplies', redo_once(page, s1), src(page))

        load_doc(page, doc_s)
        settle(page, 300)
        put(page, 'VAL', 3)
        run_cmd(page, 'insert-set-builder-notation-scaffold')
        s2 = src(page)
        check('set builder: inside math inserts without extra $', 'VAL' + SET + r'x > 0 \right\}$ holds' in s2 and s2.count('$') == 2, s2)

        load_doc(page, doc_s)
        settle(page, 300)
        select_range(page, 'MARK')
        run_cmd(page, 'insert-set-builder-notation-scaffold')
        s3 = src(page)
        check('set builder: selection becomes the predicate', 'Let $' + SET + r'MARK \right\}$ be a set' in s3, s3)
        check('set builder: selection insert is one undo step', undo_once(page, doc_s), src(page))

        # ---- 2. Insert or cycle sum / prod / int / lim ----
        doc_b = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            r'Let $\sum_{i=1}^{N} x_i$ and $\sum_{k=0}^{\infty} a_k$ and \(\int_0^1 f \, dx\).'
            '\n'
            'Plain WORD here and $z = SEL$ too.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_b)
        settle(page, 300)
        put(page, '\\sum_{i=1}', 2)
        run_cmd(page, 'insert-or-cycle-sum-prod-int-lim')
        b1 = src(page)
        check('big op: \\sum -> \\prod keeping limits', r'\prod_{i=1}^{N} x_i' in b1, b1)
        check('big op: cycle is one undo step', undo_once(page, doc_b), src(page))
        check('big op: redo reapplies', redo_once(page, b1), src(page))
        run_cmd(page, 'insert-or-cycle-sum-prod-int-lim')
        b2 = src(page)
        check('big op: \\prod -> \\int with canonical limits a, b', r'\int_{a}^{b} x_i' in b2, b2)
        put(page, '\\int_{a}', 2)
        run_cmd(page, 'insert-or-cycle-sum-prod-int-lim')
        b3 = src(page)
        check('big op: \\int -> \\lim_{n \\to \\infty}', r'\lim_{n \to \infty} x_i' in b3, b3)
        put(page, '\\lim_{n', 2)
        run_cmd(page, 'insert-or-cycle-sum-prod-int-lim')
        b4 = src(page)
        check('big op: \\lim -> \\sum_{i=1}^{N}', r'\sum_{i=1}^{N} x_i' in b4, b4)

        load_doc(page, doc_b)
        settle(page, 300)
        put(page, 'k=0', 1)
        run_cmd(page, 'insert-or-cycle-sum-prod-int-lim')
        check('big op: caret inside subscript cycles, custom limits kept for \\prod', r'\prod_{k=0}^{\infty} a_k' in src(page), src(page))
        put(page, '\\prod_{k', 3)
        run_cmd(page, 'insert-or-cycle-sum-prod-int-lim')
        check('big op: custom limits kept when going to \\int', r'\int_{k=0}^{\infty} a_k' in src(page), src(page))

        load_doc(page, doc_b)
        settle(page, 300)
        put(page, 'WORD', 4)
        run_cmd(page, 'insert-or-cycle-sum-prod-int-lim')
        b5 = src(page)
        check('big op: otherwise inserts \\sum wrapped in $...$ outside math', r'Plain WORD$\sum_{i=1}^{N} x_i$ here' in b5, b5)
        check('big op: insert is one undo step', undo_once(page, doc_b), src(page))

        # (the page view cannot hold a selection inside inline math, so select it in Source mode)
        load_doc(page, doc_b)
        settle(page, 300)
        if not src_pane_open(page):
            key(page, 'Control+Alt+\\', 500)
        check('big op: source pane open for in-math selection', src_pane_open(page))
        src_mode_select(page, 'SEL')
        run_cmd(page, 'insert-or-cycle-sum-prod-int-lim')
        check('big op: selection inside math becomes the summand', r'z = \sum_{i=1}^{N} SEL$ too' in src(page), src(page))
        key(page, 'Control+z', 350)
        check('big op: in-math selection insert is one undo step', src(page) == doc_b, src(page))
        if src_pane_open(page):
            key(page, 'Control+Alt+\\', 400)

        load_doc(page, doc_b)
        settle(page, 300)
        select_range(page, 'WORD')
        run_cmd(page, 'insert-or-cycle-sum-prod-int-lim')
        check('big op: selection outside math becomes summand in $...$', r'Plain $\sum_{i=1}^{N} WORD$ here' in src(page), src(page))

        # ---- 3. Audit calculus & set notation ----
        doc_c = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            r'$\int f dx + \int g \, dy$ and $\int h \mathrm{d}t$ and $\int u \, \mathrm{d}u$.'
            '\n'
            r'$a <= b$, $c \geq d$, x != y, $e != f$, $p >= q$.'
            '\n'
            r'$log x + \sin y + exp(z) + \text{sin} + cos \theta + \ln w$'
            '\n\\end{document}\n'
        )
        load_doc(page, doc_c)
        settle(page, 300)
        run_cmd(page, 'audit-calculus-and-set-notation')
        check('audit calculus: opens modal', pop_open(page, 'pop-analysis65-audit'))
        ctxt = pop_text(page, 'pop-analysis65-audit')
        check('audit calculus: flags bare dx after \\int', ctxt.count('Bare differential') == 1 and '"dx"' in ctxt, ctxt)
        check('audit calculus: flags literal <=, !=, >= in math only', ctxt.count('Literal') == 3, ctxt)
        check('audit calculus: flags bare log, exp, cos', all(('Bare "' + w + '"') in ctxt for w in ['log', 'exp', 'cos']) and 'Bare "sin"' not in ctxt, ctxt)
        check('audit calculus: Jump buttons', jumps(page, 'pop-analysis65-audit') == 7, str(jumps(page, 'pop-analysis65-audit')))
        page.click('.pop-analysis65-audit .chk-jump')
        settle(page, 250)
        check('audit calculus: Jump closes modal', not pop_open(page, 'pop-analysis65-audit'))
        check('audit calculus: read-only', src(page) == doc_c)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$\\int_a^b f(x) \\, \\mathrm{d}x \\le 1$ and $\\log x$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-calculus-and-set-notation')
        check('audit calculus: clean doc toasts, no modal', not pop_open(page, 'pop-analysis65-audit') and 'look clean' in toast_text(page), toast_text(page))

        # ---- 4. Reference to nearest preceding label ----
        doc_r = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            '\\section{Intro}\\label{sec:intro}\n'
            'See KEYSEL and later.\n'
            '\\begin{equation}\n  x = 1 \\label{eq:one}\n\\end{equation}\n'
            'As shown HERE.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_r)
        settle(page, 300)
        put(page, 'HERE', 4)
        run_cmd(page, 'insert-ref-to-nearest-preceding-label')
        r1 = src(page)
        check('nearest ref: eq: label without cleveref uses \\eqref', r'As shown HERE\eqref{eq:one}.' in r1, r1)
        check('nearest ref: single undo restores', undo_once(page, doc_r), src(page))
        check('nearest ref: redo reapplies', redo_once(page, r1), src(page))
        put(page, 'later', 5)
        run_cmd(page, 'insert-ref-to-nearest-preceding-label')
        check('nearest ref: non-eq label uses \\ref', r'later\ref{sec:intro}' in src(page), src(page))

        load_doc(page, doc_r)
        settle(page, 300)
        select_range(page, 'KEYSEL')
        run_cmd(page, 'insert-ref-to-nearest-preceding-label')
        check('nearest ref: selected key used directly', r'See \ref{KEYSEL} and later.' in src(page), src(page))

        doc_rc = doc_r.replace('\\begin{document}', '\\usepackage{cleveref}\n\\begin{document}')
        load_doc(page, doc_rc)
        settle(page, 300)
        put(page, 'HERE', 4)
        run_cmd(page, 'insert-ref-to-nearest-preceding-label')
        check('nearest ref: cleveref loaded uses \\cref', r'As shown HERE\cref{eq:one}.' in src(page), src(page))

        load_doc(page, '\\documentclass{article}\n\\begin{document}\nNOLABEL yet.\n\\label{sec:x}\n\\end{document}\n')
        settle(page, 300)
        put(page, 'NOLABEL', 2)
        before = src(page)
        run_cmd(page, 'insert-ref-to-nearest-preceding-label')
        check('nearest ref: no preceding label reports', src(page) == before and 'No \\label' in toast_text(page), toast_text(page))

        # ---- 5. List of figures & tables ----
        doc_l = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            'CONTENTS here.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_l)
        settle(page, 300)
        put(page, 'CONTENTS', 8)
        run_cmd(page, 'insert-list-of-figures-and-tables')
        l1 = src(page)
        check('lists: inserts \\listoffigures and \\listoftables on their own lines', 'CONTENTS\n\\listoffigures\n\\listoftables\n here.' in l1, l1)
        check('lists: single undo restores', undo_once(page, doc_l), src(page))
        check('lists: redo reapplies', redo_once(page, l1), src(page))

        doc_l2 = doc_l.replace('CONTENTS here.', '\\listoftables\nCONTENTS here.')
        load_doc(page, doc_l2)
        settle(page, 300)
        put(page, 'CONTENTS', 8)
        run_cmd(page, 'insert-list-of-figures-and-tables')
        l2 = src(page)
        check('lists: skips \\listoftables already present', 'CONTENTS\n\\listoffigures\n here.' in l2 and l2.count('\\listoftables') == 1, l2)
        put(page, 'here', 4)
        before = src(page)
        run_cmd(page, 'insert-list-of-figures-and-tables')
        check('lists: both present reports and changes nothing', src(page) == before and 'already present' in toast_text(page), toast_text(page))

        # ---- 6. Audit unreferenced floats & equations ----
        doc_u = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            '\\begin{figure}\n\\caption{A}\\label{fig:a}\n\\end{figure}\n'
            'See Figure~\\ref{fig:a}.\n'
            '\\begin{table}\n\\caption{B}\\label{tab:b}\n\\end{table}\n'
            '\\begin{equation}\n x \\label{eq:c}\n\\end{equation}\n'
            'By \\eqref{eq:c}.\n'
            '\\begin{align}\n y \\label{eq:d}\n\\end{align}\n'
            '\\begin{equation*}\n w \\label{eq:star}\n\\end{equation*}\n'
            'Also \\cref{fig:e} and % \\ref{tab:b}\n'
            '\\begin{figure}\n\\caption{E}\\label{fig:e}\n\\end{figure}\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_u)
        settle(page, 300)
        run_cmd(page, 'audit-unreferenced-floats-and-equations')
        check('audit unreferenced: opens modal', pop_open(page, 'pop-orphans65-audit'))
        utxt = pop_text(page, 'pop-orphans65-audit')
        check('audit unreferenced: flags tab:b (only referenced in a comment) and eq:d', 'tab:b' in utxt and 'eq:d' in utxt, utxt)
        check('audit unreferenced: referenced fig:a, eq:c, fig:e not flagged', 'fig:a' not in utxt and 'eq:c' not in utxt and 'fig:e' not in utxt, utxt)
        check('audit unreferenced: starred equation ignored', 'eq:star' not in utxt, utxt)
        check('audit unreferenced: exactly two rows with Jump', jumps(page, 'pop-orphans65-audit') == 2, utxt)
        page.click('.pop-orphans65-audit .chk-jump')
        settle(page, 250)
        check('audit unreferenced: Jump closes modal', not pop_open(page, 'pop-orphans65-audit'))
        check('audit unreferenced: read-only', src(page) == doc_u)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n\\begin{figure}\\caption{A}\\label{fig:a}\\end{figure}\n\\autoref{fig:a}\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-unreferenced-floats-and-equations')
        check('audit unreferenced: clean doc toasts', not pop_open(page, 'pop-orphans65-audit') and 'referenced' in toast_text(page), toast_text(page))

        # ---- 7. Normalize Latin abbreviation spacing ----
        doc_n = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            r'See e.g. Smith, i.e. Jones, cf. Brown and et al. White; e.g., ok, e.g.\ done, et~al.\ fine. $e.g. x$ % e.g. comment'
            '\n\n'
            'Next i.e. paragraph.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_n)
        settle(page, 300)
        put(page, 'See', 1)
        run_cmd(page, 'normalize-latin-abbreviations-spacing')
        n1 = src(page)
        check('latin: e.g./i.e./cf. get control space', r'See e.g.\ Smith, i.e.\ Jones, cf.\ Brown' in n1, n1)
        check('latin: et al. gets tie and control space', r'and et~al.\ White' in n1, n1)
        check('latin: comma, already spaced, math and comments untouched',
              r'e.g., ok, e.g.\ done, et~al.\ fine. $e.g. x$ % e.g. comment' in n1, n1)
        check('latin: next paragraph untouched', 'Next i.e. paragraph.' in n1, n1)
        check('latin: single undo restores', undo_once(page, doc_n), src(page))
        check('latin: redo reapplies', redo_once(page, n1), src(page))
        run_cmd(page, 'normalize-latin-abbreviations-spacing')
        check('latin: idempotent second run', src(page) == n1, src(page))

        load_doc(page, doc_n)
        settle(page, 300)
        select_range(page, 'Next i.e. paragraph')
        run_cmd(page, 'normalize-latin-abbreviations-spacing')
        check('latin: selection scope only', r'Next i.e.\ paragraph.' in src(page) and 'See e.g. Smith' in src(page), src(page))

        load_doc(page, '\\documentclass{article}\n\\begin{document}\nNothing here.\n\\end{document}\n')
        settle(page, 300)
        put(page, 'Nothing', 1)
        run_cmd(page, 'normalize-latin-abbreviations-spacing')
        check('latin: no-op reports nothing to normalize', 'No Latin abbreviations' in toast_text(page), toast_text(page))

        # ---- 8. Cycle prose emphasis ----
        doc_e = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            'The quick brown fox. An \\emph{important} point and \\textbf{bold} end.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_e)
        settle(page, 300)
        put(page, 'quick', 2)
        run_cmd(page, 'cycle-prose-emphasis-at-caret')
        e1 = src(page)
        check('emphasis: plain word -> \\emph', r'The \emph{quick} brown fox.' in e1, e1)
        check('emphasis: single undo restores', undo_once(page, doc_e), src(page))
        check('emphasis: redo reapplies', redo_once(page, e1), src(page))
        run_cmd(page, 'cycle-prose-emphasis-at-caret')
        e2 = src(page)
        check('emphasis: \\emph -> \\textbf', r'The \textbf{quick} brown fox.' in e2, e2)
        run_cmd(page, 'cycle-prose-emphasis-at-caret')
        e3 = src(page)
        check('emphasis: \\textbf -> plain', 'The quick brown fox.' in e3, e3)

        load_doc(page, doc_e)
        settle(page, 300)
        put(page, 'important', 3)
        run_cmd(page, 'cycle-prose-emphasis-at-caret')
        check('emphasis: caret inside \\emph changes to \\textbf', r'An \textbf{important} point' in src(page), src(page))
        load_doc(page, doc_e)
        settle(page, 300)
        put(page, 'bold', 1)
        run_cmd(page, 'cycle-prose-emphasis-at-caret')
        check('emphasis: caret inside \\textbf unwraps', 'and bold end.' in src(page), src(page))

        load_doc(page, doc_e)
        settle(page, 300)
        select_range(page, 'brown fox')
        run_cmd(page, 'cycle-prose-emphasis-at-caret')
        e4 = src(page)
        check('emphasis: selection wrapped in \\emph', r'quick \emph{brown fox}.' in e4, e4)
        check('emphasis: selection wrap is one undo step', undo_once(page, doc_e), src(page))

        load_doc(page, doc_e)
        settle(page, 300)
        select_range(page, r'\emph{important}')
        run_cmd(page, 'cycle-prose-emphasis-at-caret')
        check('emphasis: selection of whole \\emph{...} goes to \\textbf', r'An \textbf{important} point' in src(page), src(page))

        # ---- 9. Audit academic prose & abbreviations ----
        doc_p = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            r'As e.g. Smith, i.e. Jones, et al. 2020 said, e.g.\ fine, i.e., ok, et~al.\ good.'
            '\n'
            'The the cat is is here. ??? XX [cite] [ref] % TODO later\n'
            '$XX$ and math.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_p)
        settle(page, 300)
        run_cmd(page, 'audit-academic-prose-and-abbreviations')
        check('audit prose: opens modal', pop_open(page, 'pop-prose65-audit'))
        ptxt = pop_text(page, 'pop-prose65-audit')
        check('audit prose: flags e.g., i.e., et al. spacing', ptxt.count('without') == 3, ptxt)
        check('audit prose: flags duplicated words', ptxt.count('Duplicated word') == 2, ptxt)
        check('audit prose: flags placeholders incl. TODO comment', all(k in ptxt for k in ['"???"', '"XX"', '"[cite]"', '"[ref]"', '"TODO"']), ptxt)
        check('audit prose: XX in math ignored', ptxt.count('"XX"') == 1, ptxt)
        check('audit prose: Jump buttons', jumps(page, 'pop-prose65-audit') == 10, str(jumps(page, 'pop-prose65-audit')))
        page.click('.pop-prose65-audit .chk-jump')
        settle(page, 250)
        check('audit prose: Jump closes modal', not pop_open(page, 'pop-prose65-audit'))
        check('audit prose: read-only', src(page) == doc_p)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\nAs e.g.\\ Smith and et~al.\\ Jones say.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-academic-prose-and-abbreviations')
        check('audit prose: clean doc toasts', not pop_open(page, 'pop-prose65-audit') and 'look clean' in toast_text(page), toast_text(page))

        check('zero console errors', len(console_errors) == 0, str(console_errors))
        check('zero page errors', len(page_errors) == 0, str(page_errors))
        browser.close()

    failed = [r for r in results if not r[1]]
    print(f'\nSummary: {len(results) - len(failed)}/{len(results)} passed')
    if failed:
        for name, _, detail in failed:
            print('FAILED:', name, detail)
        sys.exit(1)


if __name__ == '__main__':
    main()
