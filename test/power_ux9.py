"""Power-user UI/UX wave 9 (docs/handoff/POWER-USER.md):
1. Searchable LaTeX Symbol & Operator Palette (Ctrl+Alt+S, Alt+Q)
2. Next / Previous Comment & TODO Navigation (Ctrl+Alt+] / Ctrl+Alt+[, Alt+Q)
3. Copy Clean Plain Text (Ctrl+Alt+Shift+T, context menu, Alt+Q) & Quick Compile / Error Jump (Ctrl+Alt+B / Ctrl+Alt+E)
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, src, load_doc
from playwright.sync_api import sync_playwright

DOC = (
    "\\documentclass{article}\n"
    "\\begin{document}\n\n"
    "\\section{Introduction}\\label{sec:intro}\n\n"
    "Alpha \\textbf{beta} gamma for $\\forall x \\in \\mathbb{R}$ and $\\alpha \\approx \\beta$ \\cite{knuth}.\n"
    "% comment (Alex) on \"beta\": Check wording here\n\n"
    "Second paragraph with a \\todo{expand proof} inline marker.\n\n"
    "% TODO verify empirical table\n"
    "Third paragraph discussing results.\n\n"
    "% FIXME update robustness check\n"
    "Fourth paragraph concluding the note.\n\n"
    "\\end{document}\n"
)

CLEAN_DOC = (
    "\\documentclass{article}\n"
    "\\begin{document}\n\n"
    "\\section{Clean}\n\n"
    "Simple prose without any comments or markers.\n\n"
    "\\end{document}\n"
)

ERR_DOC = (
    "\\documentclass{article}\n"
    "\\begin{document}\n\n"
    "\\section{Broken}\n\n"
    "See Section \\ref{sec:does-not-exist} for details.\n\n"
    "\\end{document}\n"
)


def key(page, k, wait=220):
    page.keyboard.press(k)
    settle(page, wait)


def typed(page, text, wait=250):
    page.keyboard.type(text)
    settle(page, wait)


def active(page):
    return page.evaluate("(() => { const a = document.activeElement; return a ? (a.id || a.tagName.toLowerCase()) : null; })()")


def caret(page):
    return page.evaluate("(() => { const c = window.rikuy.caretNow(); return c ? [c.f, c.a] : null; })()")


def toast_text(page):
    return page.evaluate("(() => { const t = document.getElementById('toast'); return t ? t.textContent.trim() : ''; })()")


def put(page, needle, off=0):
    page.evaluate("""([needle, off]) => {
        const g = window.rikuy;
        const i = g.src('main.tex').indexOf(needle) + off;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f: 'main.tex', p: i, bias: 1 }, true);
    }""", [needle, off])
    settle(page, 150)


def fresh(page, text=DOC):
    load_doc(page, {'main.tex': text})
    page.evaluate("""(() => {
        const g = window.rikuy;
        try { localStorage.removeItem('rikuy.symbolMru.v1'); } catch (e) {}
        if (g.jumpHistory) { g.jumpHistory.back.length = 0; g.jumpHistory.fwd.length = 0; }
        g._todoNavState = null;
        g._todoNavIdx = -1;
        g._lastPlainTextCopy = '';
        if (document.body.classList.contains('src-on')) g.toggleSource(false);
        if (document.body.classList.contains('pdf-on')) g.togglePdf(false);
    })()""")
    settle(page, 250)


def symbol_palette(page):
    fresh(page, CLEAN_DOC)
    put(page, 'prose', 5)
    c0 = caret(page)

    # Open with Ctrl+Alt+S
    key(page, 'Control+Alt+s', 350)
    st = page.evaluate("""(() => {
        const p = document.querySelector('.pop-sp');
        if (!p) return null;
        const items = [...p.querySelectorAll('.sp-item')];
        return {
            active: document.activeElement && document.activeElement.id,
            count: items.length,
            hasPreview: !!p.querySelector('.sp-prev'),
            hasCmd: !!p.querySelector('.sp-cmd'),
        };
    })()""")
    check('symbol: Ctrl+Alt+S opens palette with search focused and >=100 symbols',
          bool(st) and st['active'] == 'sp-q' and st['count'] >= 100 and st['hasPreview'] and st['hasCmd'], st)
    if not st:
        return

    # Search by plain English keyword ("expectation")
    typed(page, 'expectation')
    top1 = page.evaluate("document.querySelector('.pop-sp .sp-item.on')?.dataset.tex || ''")
    check('symbol: plain English search "expectation" ranks \\mathbb{E} first', top1 == '\\mathbb{E}', top1)

    # Search by LaTeX command ("\forall")
    page.fill('#sp-q', '')
    typed(page, '\\forall')
    top2 = page.evaluate("document.querySelector('.pop-sp .sp-item.on')?.dataset.tex || ''")
    check('symbol: LaTeX command search "\\forall" ranks \\forall first', top2 == '\\forall', top2)

    # Esc closes palette and restores focus + caret
    key(page, 'Escape', 300)
    check('symbol: Esc closes palette and restores caret to page',
          not page.evaluate("!!document.querySelector('.pop-sp')") and active(page) == 'pages' and caret(page) == c0,
          [active(page), caret(page), c0])

    # Open again, search "real numbers", press Enter -> inserts inline math node in prose (1-step Undo)
    hist_before = page.evaluate("window.rikuy.hist.length")
    key(page, 'Control+Alt+s', 350)
    typed(page, 'real numbers')
    key(page, 'Enter', 350)
    after_src = src(page)
    hist_after = page.evaluate("window.rikuy.hist.length")
    check('symbol: Enter inserts inline math $\\mathbb{R}$ into body prose',
          '$\\mathbb{R}$' in after_src, after_src[:200])
    check('symbol: prose insertion is a single Undo step',
          hist_after == hist_before + 1, [hist_before, hist_after])

    # Single Ctrl+Z undoes the insertion cleanly
    key(page, 'Control+z', 300)
    check('symbol: Ctrl+Z removes inserted inline math in one step',
          '$\\mathbb{R}$' not in src(page), src(page)[:200])

    # MRU recents persisted in localStorage and shown at top on next open
    mru = page.evaluate("JSON.parse(localStorage.getItem('rikuy.symbolMru.v1') || '[]')")
    check('symbol: localStorage tracks MRU recents', len(mru) >= 1 and mru[0] == '\\mathbb{R}', mru)

    key(page, 'Control+Alt+s', 350)
    first_after_mru = page.evaluate("""(() => {
        const sec = document.querySelector('.pop-sp .sp-sec');
        const first = document.querySelector('.pop-sp .sp-item');
        return { sec: sec ? sec.textContent : '', tex: first ? first.dataset.tex : '' };
    })()""")
    check('symbol: MRU recent symbol appears at top under Recent section',
          first_after_mru['sec'] == 'Recent' and first_after_mru['tex'] == '\\mathbb{R}', first_after_mru)

    # ArrowDown / ArrowUp navigation moves highlight
    key(page, 'ArrowDown', 120)
    idx1 = page.evaluate("document.querySelector('.pop-sp .sp-item.on')?.id || ''")
    key(page, 'ArrowUp', 120)
    idx0 = page.evaluate("document.querySelector('.pop-sp .sp-item.on')?.id || ''")
    check('symbol: ArrowDown/ArrowUp move selection cleanly', idx1 == 'sp-1' and idx0 == 'sp-0', [idx1, idx0])
    key(page, 'Escape', 250)

    # Smart insertion into an open equation popover
    put(page, 'Simple', 6)
    key(page, 'Alt+=', 400)
    eq_open = page.evaluate("!!(window.rikuy.eqPop && window.rikuy.eqPop())")
    check('symbol: equation popover opens with Alt+=', eq_open)
    if eq_open:
        key(page, 'Control+Alt+s', 350)
        both_open = page.evaluate("!!document.querySelector('.pop-sp') && !!(window.rikuy.eqPop && window.rikuy.eqPop())")
        check('symbol: Ctrl+Alt+S inside equation keeps equation popover open', both_open)
        typed(page, 'approx')
        key(page, 'Enter', 350)
        still_eq = page.evaluate("!!(window.rikuy.eqPop && window.rikuy.eqPop())")
        eq_val = page.evaluate("""(() => {
            const p = document.querySelector('.pop-math');
            const ta = p && p.querySelector('textarea');
            const mf = p && p.querySelector('math-field');
            return (ta && ta.value) || (mf && mf.value) || '';
        })()""")
        check('symbol: Enter inserts \\approx into open equation popover',
              still_eq and ('approx' in eq_val or 'approx' in src(page)), [still_eq, eq_val])
        key(page, 'Escape', 300)

    # Accessible via Alt+Q Tell Me
    key(page, 'Alt+q', 250)
    typed(page, 'Insert Symbol / Math Operator')
    key(page, 'Enter', 350)
    check('symbol: accessible from Alt+Q Tell Me', page.evaluate("!!document.querySelector('.pop-sp')"))
    key(page, 'Escape', 250)


def comment_todo_nav(page):
    fresh(page, DOC)
    put(page, 'Introduction', 0)

    # Cycle forward through all 4 items (Comment, \todo, % TODO, % FIXME) and wrap
    toasts = []
    for _ in range(5):
        key(page, 'Control+Alt+]', 280)
        toasts.append(toast_text(page))
    check('todo-nav: forward cycles 1..4 of 4 and wraps to 1 of 4',
          all(f'{i} of 4' in toasts[i - 1] for i in range(1, 5)) and '1 of 4' in toasts[4], toasts)

    # Jump history recorded the jump so Ctrl+Alt+Left works
    h_back = page.evaluate("window.rikuy.jumpHistory ? window.rikuy.jumpHistory.back.length : 0")
    check('todo-nav: jump history recorded navigation', h_back >= 1, h_back)

    # Cycle backward with Ctrl+Alt+[ wraps from 1 of 4 -> 4 of 4 -> 3 of 4
    key(page, 'Control+Alt+[', 280)
    t_prev1 = toast_text(page)
    key(page, 'Control+Alt+[', 280)
    t_prev2 = toast_text(page)
    check('todo-nav: backward wraps to 4 of 4 then steps to 3 of 4',
          '4 of 4' in t_prev1 and '3 of 4' in t_prev2, [t_prev1, t_prev2])

    # Clean document with no comments or TODOs
    fresh(page, CLEAN_DOC)
    key(page, 'Control+Alt+]', 280)
    t_none = toast_text(page)
    check('todo-nav: clean document reports no comments or TODOs',
          'No comments or TODOs in document' in t_none, t_none)


def copy_plain_text(page):
    fresh(page, DOC)
    # Select the first paragraph containing \textbf, math, \cite, and % comment
    page.evaluate("""(() => {
        const g = window.rikuy;
        const s = g.src('main.tex');
        const a = s.indexOf('Alpha');
        const b = s.indexOf('Second paragraph');
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f: 'main.tex', selA: a, selB: b }, true);
    })()""")
    settle(page, 200)

    key(page, 'Control+Alt+Shift+T', 300)
    copied = page.evaluate("window.rikuy._lastPlainTextCopy || ''")
    check('plain-copy: strips LaTeX commands, braces, citations, and comments from selection',
          'Alpha beta gamma' in copied and '∀' in copied and 'ℝ' in copied
          and '\\textbf' not in copied and '\\cite' not in copied and 'Alex' not in copied, copied)

    # Collapsed caret copies current paragraph
    put(page, 'Third paragraph', 3)
    key(page, 'Control+Alt+Shift+T', 300)
    copied_para = page.evaluate("window.rikuy._lastPlainTextCopy || ''")
    check('plain-copy: collapsed caret copies current paragraph as clean plain text',
          'Third paragraph discussing results.' in copied_para and 'TODO' not in copied_para, copied_para)

    # Present in right-click / Shift+F10 context menu
    put(page, 'Third paragraph', 3)
    page.evaluate('window.rikuy.openContextMenu()'); settle(page, 250)
    ctx_items = page.evaluate("[...document.querySelectorAll('[role=menuitem]')].map((b) => (b.textContent || '').trim())")
    check('plain-copy: listed in context menu', any('Copy Clean Plain Text' in x for x in ctx_items), ctx_items[:12])
    key(page, 'Escape', 200)


def compile_and_error_jump(page):
    # Clean document: Jump to First Build Error reports none
    fresh(page, CLEAN_DOC)
    key(page, 'Control+Alt+e', 300)
    t_clean = toast_text(page)
    check('error-jump: clean document reports no build errors or problems',
          'No build errors or problems found.' in t_clean, t_clean)

    # Document with an unresolved ref problem: Ctrl+Alt+E opens source pane at the error line
    fresh(page, ERR_DOC)
    key(page, 'Control+Alt+e', 500)
    err_st = page.evaluate("""(() => {
        const srcOn = document.body.classList.contains('src-on');
        const line = window.rikuy.cm ? window.rikuy.cm.getDoc().getCursor().line + 1 : -1;
        return { srcOn, line, toast: (document.getElementById('toast')?.textContent || '').trim() };
    })()""")
    check('error-jump: Ctrl+Alt+E opens source pane at the first problem line',
          err_st['srcOn'] and err_st['line'] >= 1 and ('Problem' in err_st['toast'] or 'Build error' in err_st['toast']), err_st)

    # Quick Compile PDF opens PDF pane and triggers compile (stub compilePdf to avoid heavy wasm wait)
    fresh(page, CLEAN_DOC)
    page.evaluate("""(() => {
        window._quickCompileCalled = 0;
        window.rikuy.compilePdf = () => { window._quickCompileCalled++; return Promise.resolve(); };
    })()""")
    key(page, 'Control+Alt+b', 350)
    comp_st = page.evaluate("({ pdfOn: document.body.classList.contains('pdf-on'), called: window._quickCompileCalled, toast: (document.getElementById('toast')?.textContent || '').trim() })")
    check('quick-compile: Ctrl+Alt+B opens PDF pane and invokes compilePdf',
          comp_st['pdfOn'] and comp_st['called'] >= 1 and 'Compiling PDF' in comp_st['toast'], comp_st)


def key_collisions(page):
    fresh(page, CLEAN_DOC)
    dups = page.evaluate("""(() => {
        const g = window.rikuy;
        const watch = new Set(['Ctrl+Alt+S', 'Ctrl+Alt+]', 'Ctrl+Alt+[', 'Ctrl+Alt+Shift+T', 'Ctrl+Alt+B', 'Ctrl+Alt+E']);
        const by = {};
        for (const c of g.cmds.commands()) {
            for (const k of [...(c.keys || []), ...(c.keysElsewhere || [])]) {
                if (!watch.has(k)) continue;
                (by[k] = by[k] || []).push(c.id);
            }
        }
        return Object.entries(by).filter(([, ids]) => ids.length !== 1);
    })()""")
    check('keys: none of the six wave 9 chords collide with another command', len(dups) == 0, dups)


ALL = {
    'symbol': symbol_palette,
    'todo': comment_todo_nav,
    'plain': copy_plain_text,
    'compile': compile_and_error_jump,
    'keys': key_collisions,
}

if __name__ == '__main__':
    want = sys.argv[1:] or list(ALL)
    with sync_playwright() as pw:
        browser, page, errs = open_page(pw)
        try:
            for name in want:
                ALL[name](page)
            check('no page errors', len(errs) == 0, errs[:5])
        finally:
            browser.close()
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)
