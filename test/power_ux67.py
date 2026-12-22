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

DID = r"Y_{it} = \alpha_i + \gamma_t + \sum_{k \neq -1} \beta_k \mathbf{1}[t - E_i = k] + X'_{it}\delta + \varepsilon_{it}"
ATE = r'\tau_{\text{ATE}} = \mathbb{E}[Y_i(1) - Y_i(0)]'

WAVE67 = [
    ('insert-did-event-study-equation', 'Insert Difference-in-Differences / Event-Study Equation'),
    ('insert-potential-outcomes-identity', 'Insert Potential-Outcomes / ATE Identity'),
    ('audit-econometric-subscripts-and-errors', 'Audit Econometric Subscripts & Error Terms'),
    ('toggle-enclosing-equation-star', 'Toggle Numbered / Unnumbered Enclosing Equation'),
    ('toggle-notag-on-current-align-row', 'Toggle \\notag on Current Align / Gather Row'),
    ('audit-starred-equations-and-labels', 'Audit Starred Equations & Labels'),
    ('convert-unicode-math-symbols-to-latex', 'Convert Pasted Math Symbols to LaTeX Macros'),
    ('add-missing-microtype-hyperref-setup', 'Add Missing microtype / hyperref Setup'),
    ('audit-unicode-and-deprecated-packages', 'Audit Pasted Characters & Deprecated Packages'),
]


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
        reg = page.evaluate("(ids) => ids.map(id => { const c = window.rikuy.command ? window.rikuy.command(id) : null; return c ? [c.id, c.name] : null; })", [c for c, _ in WAVE67])
        found_all, zero_keys, tm_details = True, True, []
        for cid, q in WAVE67:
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
        check('Tell Me (Alt+Q) discovers all 9 Wave 67 commands', found_all, str(tm_details))
        check('zero new global keyboard shortcuts on all 9 Wave 67 commands', zero_keys, str(tm_details))

        # ---- 1. DiD / event-study equation ----
        doc_d = '\\documentclass{article}\n\\begin{document}\nHere MARK is.\n\\end{document}\n'
        load_doc(page, doc_d)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-did-event-study-equation')
        d1 = src(page)
        check('did: inserts numbered event-study equation with label', '\\begin{equation}\\label{eq:event-study}\n  ' + DID + '\n\\end{equation}' in d1, d1)
        check('did: inserted on its own lines', 'Here MARK\n\\begin{equation}' in d1 and '\\end{equation}\n is.' in d1, d1)
        check('did: single undo restores original', undo_once(page, doc_d), src(page))
        check('did: redo reapplies', redo_once(page, d1), src(page))

        doc_d2 = doc_d + '% \\label{eq:event-study}\n'.replace('% ', '')
        load_doc(page, doc_d2)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-did-event-study-equation')
        check('did: existing eq:event-study label gets a unique suffix', '\\label{eq:event-study-2}' in src(page), src(page))

        doc_d3 = '\\documentclass{article}\n\\begin{document}\n\\[\nMARK\n\\]\n\\end{document}\n'
        load_doc(page, doc_d3)
        settle(page, 300)
        if not src_pane_open(page):
            key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'MARK', 4)
        run_cmd(page, 'insert-did-event-study-equation')
        d3 = src(page)
        check('did: inside display math inserts only the specification', 'MARK' + DID in d3 and '\\begin{equation}' not in d3, d3)
        if src_pane_open(page):
            key(page, 'Control+Alt+\\', 400)

        # ---- 2. Potential outcomes / ATE identity ----
        doc_a = '\\documentclass{article}\n\\begin{document}\nThe effect MARK is, and $z = VAL$ holds.\n\\end{document}\n'
        load_doc(page, doc_a)
        settle(page, 300)
        put(page, 'MARK', 4)
        run_cmd(page, 'insert-potential-outcomes-identity')
        a1 = src(page)
        check('ate: outside math wrapped in $...$', 'MARK$' + ATE + '$ is' in a1, a1)
        check('ate: single undo restores original', undo_once(page, doc_a), src(page))
        check('ate: redo reapplies', redo_once(page, a1), src(page))
        load_doc(page, doc_a)
        settle(page, 300)
        if not src_pane_open(page):
            key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'VAL', 3)
        run_cmd(page, 'insert-potential-outcomes-identity')
        a2 = src(page)
        check('ate: inside math no extra $', ('VAL' + ATE + '$ holds') in a2 and a2.count('$') == 2, a2)
        if src_pane_open(page):
            key(page, 'Control+Alt+\\', 400)

        # ---- 3. Audit econometric subscripts & errors ----
        doc_e = (
            '\\documentclass{article}\n'
            '\\begin{document}\n'
            r'$Y_it = \epsilon_{it}$ and $X_jt + \varepsilon$ and $\phi + \varphi$.'
            '\n'
            r'$u \sim i.i.d.$ and $v \sim \text{i.i.d.}$ and $Y_{it}$.'
            '\n'
            r'% $Z_kt$ comment'
            '\n\\end{document}\n'
        )
        load_doc(page, doc_e)
        settle(page, 300)
        run_cmd(page, 'audit-econometric-subscripts-and-errors')
        check('audit econ: opens modal', pop_open(page, 'pop-causal67-audit'))
        etxt = pop_text(page, 'pop-causal67-audit')
        check('audit econ: flags unbraced Y_it and X_jt only', etxt.count('Unbraced multi-index subscript') == 2, etxt)
        check('audit econ: flags mixed epsilon and phi variants', 'Mixed \\epsilon / \\varepsilon' in etxt and 'Mixed \\phi / \\varphi' in etxt, etxt)
        check('audit econ: flags bare i.i.d. once', etxt.count('Bare "i.i.d."') == 1, etxt)
        check('audit econ: Jump buttons', jumps(page, 'pop-causal67-audit') == 5, str(jumps(page, 'pop-causal67-audit')))
        page.click('.pop-causal67-audit .chk-jump')
        settle(page, 250)
        check('audit econ: Jump closes modal', not pop_open(page, 'pop-causal67-audit'))
        check('audit econ: read-only', src(page) == doc_e)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n$Y_{it} = \\varepsilon_{it}$ and $\\varepsilon$ and $\\varphi$.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-econometric-subscripts-and-errors')
        check('audit econ: clean doc toasts, no modal', not pop_open(page, 'pop-causal67-audit') and 'look clean' in toast_text(page), toast_text(page))

        # ---- 4. Toggle enclosing equation star ----
        doc_s = (
            '\\documentclass{article}\n\\begin{document}\n'
            '\\begin{equation}\n  AAA = 1\n\\end{equation}\n'
            '\\begin{align*}\n  BBB &= 2 \\\\\n  CCC &= 3\n\\end{align*}\n'
            '\\begin{gather}\n  DDD\n\\end{gather}\n'
            'Plain EEE text.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_s)
        settle(page, 300)
        if not src_pane_open(page):
            key(page, 'Control+Alt+\\', 500)
        src_mode_caret(page, 'AAA', 1)
        run_cmd(page, 'toggle-enclosing-equation-star')
        s1 = src(page)
        check('star: equation -> equation*', '\\begin{equation*}\n  AAA = 1\n\\end{equation*}' in s1, s1)
        check('star: single undo restores original', undo_once(page, doc_s), src(page))
        check('star: redo reapplies', redo_once(page, s1), src(page))
        run_cmd(page, 'toggle-enclosing-equation-star')
        check('star: equation* -> equation', src(page) == doc_s, src(page))
        src_mode_caret(page, 'CCC', 1)
        run_cmd(page, 'toggle-enclosing-equation-star')
        check('star: align* -> align', '\\begin{align}\n  BBB &= 2 \\\\\n  CCC &= 3\n\\end{align}' in src(page), src(page))
        src_mode_caret(page, 'DDD', 1)
        run_cmd(page, 'toggle-enclosing-equation-star')
        check('star: gather -> gather*', '\\begin{gather*}\n  DDD\n\\end{gather*}' in src(page), src(page))
        src_mode_caret(page, 'EEE', 1)
        before = src(page)
        run_cmd(page, 'toggle-enclosing-equation-star')
        check('star: outside math reports and changes nothing', src(page) == before and 'inside an equation' in toast_text(page), toast_text(page))

        # ---- 5. Toggle \notag on current align/gather row ----
        doc_n = (
            '\\documentclass{article}\n\\begin{document}\n'
            '\\begin{align}\n  AAA &= 1 \\\\\n  BBB &= 2 \\nonumber \\\\\n  CCC &= 3\n\\end{align}\n'
            '\\begin{gather}\n  DDD \\\\\n  EEE\n\\end{gather}\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_n)
        settle(page, 300)
        src_mode_caret(page, 'AAA', 1)
        run_cmd(page, 'toggle-notag-on-current-align-row')
        n1 = src(page)
        check('notag: adds \\notag before \\\\ on current row', 'AAA &= 1 \\notag \\\\' in n1, n1)
        check('notag: single undo restores original', undo_once(page, doc_n), src(page))
        check('notag: redo reapplies', redo_once(page, n1), src(page))
        src_mode_caret(page, 'AAA', 1)
        run_cmd(page, 'toggle-notag-on-current-align-row')
        check('notag: second toggle removes it', src(page) == doc_n, src(page))
        src_mode_caret(page, 'BBB', 1)
        run_cmd(page, 'toggle-notag-on-current-align-row')
        check('notag: removes existing \\nonumber', 'BBB &= 2 \\\\' in src(page) and '\\nonumber' not in src(page), src(page))
        src_mode_caret(page, 'CCC', 1)
        run_cmd(page, 'toggle-notag-on-current-align-row')
        check('notag: last row gets \\notag before \\end', 'CCC &= 3 \\notag\n\\end{align}' in src(page), src(page))
        src_mode_caret(page, 'DDD', 1)
        run_cmd(page, 'toggle-notag-on-current-align-row')
        check('notag: works in gather', 'DDD \\notag \\\\' in src(page), src(page))
        src_mode_caret(page, 'begin{document}', 3)
        before = src(page)
        run_cmd(page, 'toggle-notag-on-current-align-row')
        check('notag: outside align/gather reports and changes nothing', src(page) == before and 'align or gather' in toast_text(page), toast_text(page))
        if src_pane_open(page):
            key(page, 'Control+Alt+\\', 400)

        # ---- 6. Audit starred equations & labels ----
        doc_l = (
            '\\documentclass{article}\n\\begin{document}\n'
            '\\begin{equation*}\n x \\label{eq:a}\n\\end{equation*}\n'
            '\\[ y \\label{eq:b} \\]\n'
            '\\begin{align}\n p &= q \\label{eq:p} \\\\\n r &= s \\notag \\label{eq:r}\n\\end{align}\n'
            '\\begin{align*}\n t \\label{eq:t}\n\\end{align*}\n'
            '\\begin{equation}\n u \\label{eq:u}\n\\end{equation}\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_l)
        settle(page, 300)
        run_cmd(page, 'audit-starred-equations-and-labels')
        check('audit labels: opens modal', pop_open(page, 'pop-eqnum67-audit'))
        ltxt = pop_text(page, 'pop-eqnum67-audit')
        check('audit labels: flags labels in equation*, \\[\\], align*', all(('\\label{eq:' + k + '}') in ltxt for k in 'abt'), ltxt)
        check('audit labels: flags label on \\notag row', '\\label{eq:r} on a \\notag row' in ltxt, ltxt)
        check('audit labels: numbered labels not flagged', 'eq:p}' not in ltxt and 'eq:u}' not in ltxt, ltxt)
        check('audit labels: Jump buttons', jumps(page, 'pop-eqnum67-audit') == 4, str(jumps(page, 'pop-eqnum67-audit')))
        close_pops(page)
        check('audit labels: read-only', src(page) == doc_l)

        load_doc(page, '\\documentclass{article}\n\\begin{document}\n\\begin{equation}\n u \\label{eq:u}\n\\end{equation}\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-starred-equations-and-labels')
        check('audit labels: clean doc toasts', not pop_open(page, 'pop-eqnum67-audit') and 'consistent' in toast_text(page), toast_text(page))

        # ---- 7. Convert Unicode math symbols ----
        doc_u = (
            '\\documentclass{article}\n\\begin{document}\n'
            'Here \u03b1 \u2264 \u03b2x and \u2211 \u2260 \u221e. % \u2265 comment\n\n'
            'Next \u03b3 paragraph.\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_u)
        settle(page, 300)
        put(page, 'Here', 2)
        run_cmd(page, 'convert-unicode-math-symbols-to-latex')
        u1 = src(page)
        check('unicode: paragraph symbols converted', 'Here \\alpha \\le \\beta x and \\sum \\neq \\infty.' in u1, u1)
        check('unicode: comment skipped', '% \u2265 comment' in u1, u1)
        check('unicode: next paragraph untouched', 'Next \u03b3 paragraph.' in u1, u1)
        check('unicode: single undo restores original', undo_once(page, doc_u), src(page))
        check('unicode: redo reapplies', redo_once(page, u1), src(page))

        load_doc(page, doc_u)
        settle(page, 300)
        select_range(page, 'Next \u03b3 paragraph.')
        run_cmd(page, 'convert-unicode-math-symbols-to-latex')
        check('unicode: selection scope converts only selection', 'Next \\gamma paragraph.' in src(page) and '\u03b1 \u2264' in src(page), src(page))

        load_doc(page, '\\documentclass{article}\n\\begin{document}\nPlain WORDS only.\n\\end{document}\n')
        settle(page, 300)
        put(page, 'WORDS', 1)
        before = src(page)
        run_cmd(page, 'convert-unicode-math-symbols-to-latex')
        check('unicode: nothing to convert reports', src(page) == before and 'No Unicode math symbols' in toast_text(page), toast_text(page))

        # ---- 8. microtype / hyperref setup ----
        doc_m = '\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\nText.\n\\end{document}\n'
        load_doc(page, doc_m)
        settle(page, 300)
        put(page, 'Text', 1)
        run_cmd(page, 'add-missing-microtype-hyperref-setup')
        m1 = src(page)
        check('setup: adds microtype and hyperref before \\begin{document}', '\\usepackage{microtype}\n\\usepackage[hidelinks]{hyperref}\n\\begin{document}' in m1, m1)
        check('setup: single undo restores original', undo_once(page, doc_m), src(page))
        check('setup: redo reapplies', redo_once(page, m1), src(page))

        doc_m2 = doc_m.replace('\\usepackage{amsmath}', '\\usepackage{amsmath}\n\\usepackage{microtype}')
        load_doc(page, doc_m2)
        settle(page, 300)
        put(page, 'Text', 1)
        run_cmd(page, 'add-missing-microtype-hyperref-setup')
        m2 = src(page)
        check('setup: skips microtype already loaded', '\\usepackage[hidelinks]{hyperref}\n\\begin{document}' in m2 and m2.count('microtype') == 1, m2)
        run_cmd(page, 'add-missing-microtype-hyperref-setup')
        check('setup: both present reports and changes nothing', src(page) == m2 and 'already loaded' in toast_text(page), toast_text(page))

        # ---- 9. Audit unicode & deprecated packages ----
        doc_p = (
            '\\documentclass{article}\n'
            '\\usepackage{subfig, times}\n'
            '\\usepackage{amsmath}\n'
            '% \\usepackage{ae}\n'
            '\\begin{document}\n'
            '\u201cHi\u201d caf\u00e9 \u2014 x\u00a0y \u2264 3\n'
            '% \u201ccomment\u201d\n'
            '\\end{document}\n'
        )
        load_doc(page, doc_p)
        settle(page, 300)
        run_cmd(page, 'audit-unicode-and-deprecated-packages')
        check('audit unicode: opens modal', pop_open(page, 'pop-port67-audit'))
        ptxt = pop_text(page, 'pop-port67-audit')
        check('audit unicode: flags deprecated subfig and times', 'Deprecated package "subfig"' in ptxt and 'Deprecated package "times"' in ptxt and '"ae"' not in ptxt, ptxt)
        check('audit unicode: flags curly quotes, em dash, nbsp, <=', all(k in ptxt for k in ['left double curly quote', 'right double curly quote', 'em dash', 'non-breaking space', 'math symbol \u2264']), ptxt)
        check('audit unicode: accented letters not flagged', 'U+00E9' not in ptxt, ptxt)
        check('audit unicode: comments skipped', ptxt.count('curly quote') == 2, ptxt)
        check('audit unicode: Jump buttons', jumps(page, 'pop-port67-audit') == 7, str(jumps(page, 'pop-port67-audit')))
        close_pops(page)
        check('audit unicode: read-only', src(page) == doc_p)

        load_doc(page, '\\documentclass{article}\n\\usepackage{microtype}\n\\begin{document}\nCaf\u00e9 ``ok''.\n\\end{document}\n')
        settle(page, 300)
        run_cmd(page, 'audit-unicode-and-deprecated-packages')
        check('audit unicode: clean doc toasts', not pop_open(page, 'pop-port67-audit') and 'No Unicode symbols' in toast_text(page), toast_text(page))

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
