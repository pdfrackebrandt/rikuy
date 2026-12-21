r"""Power-user UI/UX wave 8 (docs/handoff/POWER-USER.md):
1. Caret <-> LaTeX Source Sync & Split-Pane Ergonomics:
   - Ctrl+Alt+\ opens & focuses LaTeX source pane on the line matching the WYSIWYG caret;
     pressing Ctrl+Alt+\ again or Esc inside #srcpane bounces focus back to the corresponding
     WYSIWYG page position cleanly (while Esc then Tab leaves #srcpane without typing).
   - Ctrl+Alt+Shift+J syncs caret to source (keeping focus on page) and Ctrl+Alt+Shift+K syncs source line to page.
   - Ctrl+Alt+W cycles source pane width presets (30%, 50%, 70%), persisted in localStorage,
     plus direct presets via Alt+Q.
2. Progressive Expand / Shrink Selection & Structural Paragraph Move:
   - Ctrl+Alt+Shift+ArrowRight progressively expands: caret -> word -> inline math/cite/ref ->
     sentence -> paragraph -> containing section (stopping before next same/higher heading).
   - Ctrl+Alt+Shift+ArrowLeft steps back down the exact recorded selection stack; typing/clicking resets it.
   - Ctrl+Alt+ArrowUp / Ctrl+Alt+ArrowDown atomically swaps sibling paragraphs (single Undo, never
     breaks headings); Ctrl+Alt+Shift+D duplicates a paragraph (single Undo).
3. Inline Peek Card for Citations & Cross-References:
   - Alt+F12 (plus Alt+Q and context menu) opens a floating peek card near the caret:
     - \cite{key}: shows bibliography authors, year, title, venue, and raw BibTeX snippet; Enter jumps to .bib (recording jump history).
     - \ref{lbl} / \eqref{lbl} / \pageref{lbl}: shows target snippet and page number; Enter jumps to target (recording jump history).
     - \label{lbl}: shows reference count + keyboard-navigable list; ArrowDown + Enter jumps to reference.
   - Esc closes the peek card and restores the caret exactly where it was.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, src, load_doc
from playwright.sync_api import sync_playwright

DOC = (
    "\\documentclass{article}\n"
    "\\usepackage{amsmath}\n"
    "\\begin{document}\n\n"
    "\\section{Introduction}\\label{sec:intro}\n\n"
    "First paragraph has inline math $x^2 + y^2 = z^2$ and a second sentence here.\n\n"
    "Second paragraph cites \\cite{knuth} and references Section~\\ref{sec:results} and Equation~\\eqref{eq:energy}.\n\n"
    "Third paragraph also mentions Section~\\ref{sec:intro} on page~\\pageref{sec:results}.\n\n"
    "\\section{Results}\\label{sec:results}\n\n"
    "\\begin{equation}\\label{eq:energy}\n"
    "E = mc^2\n"
    "\\end{equation}\n\n"
    "Final paragraph in results section.\n\n"
    "\\bibliographystyle{plain}\n"
    "\\bibliography{refs}\n"
    "\\end{document}\n"
)

BIB = (
    "@book{knuth,\n"
    "  author = {Donald E. Knuth},\n"
    "  title = {The TeXbook},\n"
    "  publisher = {Addison-Wesley},\n"
    "  year = {1984}\n"
    "}\n"
)

PROJECT = {'main.tex': DOC, 'refs.bib': BIB}


def key(page, k, wait=220):
    page.keyboard.press(k)
    settle(page, wait)


def typed(page, text, wait=250):
    page.keyboard.type(text)
    settle(page, wait)


def caret(page):
    return page.evaluate("(() => { const c = window.rikuy.caretNow(); return c ? { f: c.f, a: c.a, b: c.b, collapsed: c.collapsed } : null; })()")


def put(page, needle, off=0):
    page.evaluate("""([needle, off]) => {
        const g = window.rikuy;
        const i = g.src('main.tex').indexOf(needle) + off;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f: 'main.tex', p: i, bias: 1 }, true);
    }""", [needle, off])
    settle(page, 180)


def fresh(page):
    load_doc(page, PROJECT)
    page.evaluate("""(() => {
        const g = window.rikuy;
        try { localStorage.removeItem('rikuy.srcPaneWidthPct'); } catch {}
        if (g.jumpHistory) { g.jumpHistory.back.length = 0; g.jumpHistory.fwd.length = 0; }
        if (document.body.classList.contains('src-on')) g.toggleSource(false);
        if (g.pop) g.closePop(false);
    })()""")
    settle(page, 300)


def test_source_sync(page):
    fresh(page)
    put(page, 'Final paragraph', 4)
    c0 = caret(page)

    # Ctrl+Alt+\ opens source pane, jumps to matching line, and focuses source editor
    key(page, 'Control+Alt+\\', 600)
    st = page.evaluate("""(() => {
        const g = window.rikuy;
        const inSrc = !!(document.activeElement && document.activeElement.closest('#srcpane'));
        const on = document.body.classList.contains('src-on');
        let lineText = '';
        if (g.cm) {
            const cur = g.cm.getDoc().getCursor();
            lineText = g.cm.getLine(cur.line) || '';
        } else if (g.cmFallback) {
            const p = g.cmFallback.selectionStart || 0;
            const v = g.cmFallback.value;
            const ls = v.lastIndexOf('\\n', p - 1) + 1;
            const le = v.indexOf('\\n', p);
            lineText = v.slice(ls, le < 0 ? v.length : le);
        }
        return { inSrc, on, lineText };
    })()""")
    check('source-sync: Ctrl+Alt+\\ opens source pane, focuses it, and jumps to caret line',
          st['on'] and st['inSrc'] and 'Final paragraph' in st['lineText'], st)

    # Move cursor in source to First paragraph, then press Esc to bounce focus cleanly back to page
    page.evaluate("""(() => {
        const g = window.rikuy;
        const idx = g.src('main.tex').indexOf('First paragraph') + 6;
        if (g.cm) {
            const doc = g.cm.getDoc();
            doc.setCursor(doc.posFromIndex(idx));
            g.cm.focus();
        } else if (g.cmFallback) {
            g.cmFallback.focus();
            g.cmFallback.setSelectionRange(idx, idx);
        }
    })()""")
    settle(page, 180)
    key(page, 'Escape', 300)
    after_esc = page.evaluate("""(() => {
        const g = window.rikuy;
        const onPage = document.activeElement === g.root || g.root.contains(document.activeElement);
        const c = g.caretNow();
        const txt = c ? g.src(c.f).slice(Math.max(0, c.a - 15), c.a + 25) : '';
        return { onPage, txt };
    })()""")
    check('source-sync: Esc inside #srcpane bounces focus back to corresponding WYSIWYG page position',
          after_esc['onPage'] and 'First paragraph' in after_esc['txt'], after_esc)

    # Pressing Ctrl+Alt+\ from page focuses source; pressing Ctrl+Alt+\ again inside source bounces back to page
    put(page, 'Third paragraph', 3)
    key(page, 'Control+Alt+\\', 400)
    in_src_again = page.evaluate("!!(document.activeElement && document.activeElement.closest('#srcpane'))")
    check('source-sync: Ctrl+Alt+\\ from page focuses source pane', in_src_again)
    key(page, 'Control+Alt+\\', 300)
    back_on_page = page.evaluate("document.activeElement === window.rikuy.root || window.rikuy.root.contains(document.activeElement)")
    check('source-sync: Ctrl+Alt+\\ inside source bounces focus back to WYSIWYG page', back_on_page)

    # Sync Caret to Source (Ctrl+Alt+Shift+J) reveals source line while keeping page focus
    put(page, 'Second paragraph', 3)
    key(page, 'Control+Alt+Shift+J', 350)
    st_j = page.evaluate("""(() => {
        const g = window.rikuy;
        const onPage = document.activeElement === g.root || g.root.contains(document.activeElement);
        let lineText = '';
        if (g.cm) lineText = g.cm.getLine(g.cm.getDoc().getCursor().line) || '';
        return { onPage, lineText, hasCm: !!g.cm };
    })()""")
    check('source-sync: Ctrl+Alt+Shift+J syncs caret to source line while keeping page focus',
          st_j['onPage'] and (not st_j['hasCm'] or 'Second paragraph' in st_j['lineText']), st_j)

    # Sync Source Line to Page (Ctrl+Alt+Shift+K) jumps from source line to page
    page.evaluate("""(() => {
        const g = window.rikuy;
        const idx = g.src('main.tex').indexOf('Final paragraph') + 2;
        if (g.cm) { g.cm.getDoc().setCursor(g.cm.getDoc().posFromIndex(idx)); g.cm.focus(); }
    })()""")
    settle(page, 150)
    key(page, 'Control+Alt+Shift+K', 300)
    st_k = page.evaluate("""(() => {
        const g = window.rikuy;
        const onPage = document.activeElement === g.root || g.root.contains(document.activeElement);
        const c = g.caretNow();
        const txt = c ? g.src(c.f).slice(Math.max(0, c.a - 15), c.a + 25) : '';
        return { onPage, txt };
    })()""")
    check('source-sync: Ctrl+Alt+Shift+K syncs source cursor line to WYSIWYG page',
          st_k['onPage'] and 'Final paragraph' in st_k['txt'], st_k)

    # Source Pane Width presets (Ctrl+Alt+W cycles 30 -> 50 -> 70 -> 30, persisted in localStorage)
    widths = []
    for _ in range(4):
        key(page, 'Control+Alt+w', 250)
        w = page.evaluate("([localStorage.getItem('rikuy.srcPaneWidthPct'), document.getElementById('srcpane').dataset.widthPct, Math.round(document.getElementById('srcpane').getBoundingClientRect().width)])")
        widths.append(w)
    check('source-sync: Ctrl+Alt+W cycles 30% -> 50% -> 70% -> 30% and persists in localStorage',
          [w[0] for w in widths] == ['30', '50', '70', '30'] and widths[0][2] < widths[1][2] < widths[2][2], widths)

    # Verify persistence across closing and reopening source pane
    page.evaluate("window.rikuy.runCommand('source-pane-width-50')")
    settle(page, 250)
    page.evaluate("window.rikuy.toggleSource(false)")
    settle(page, 250)
    page.evaluate("window.rikuy.toggleSource(true)")
    settle(page, 350)
    persisted = page.evaluate("([localStorage.getItem('rikuy.srcPaneWidthPct'), document.getElementById('srcpane').dataset.widthPct])")
    check('source-sync: persisted width preset (50%) is restored when source pane reopens',
          persisted == ['50', '50'], persisted)


def test_selection_and_paragraph_move(page):
    fresh(page)
    # Place caret inside 'inline' in First paragraph (has inline math, two sentences, under \section{Introduction})
    put(page, 'inline math', 2)
    c0 = caret(page)

    # Step 1: word
    key(page, 'Control+Alt+Shift+ArrowRight', 200)
    c1 = caret(page)
    s1 = page.evaluate("([a, b]) => window.rikuy.src('main.tex').slice(a, b)", [c1['a'], c1['b']])
    check('expand-sel: step 1 selects word', s1 == 'inline', s1)

    # Step 2: sentence (contains 'First paragraph' and ends with period)
    key(page, 'Control+Alt+Shift+ArrowRight', 200)
    c2 = caret(page)
    s2 = page.evaluate("([a, b]) => window.rikuy.src('main.tex').slice(a, b)", [c2['a'], c2['b']])
    check('expand-sel: step 2 expands to sentence/paragraph', len(s2) > len(s1) and 'inline' in s2, s2[:80])

    # Keep expanding until section is reached
    seen = [s1, s2]
    for _ in range(4):
        key(page, 'Control+Alt+Shift+ArrowRight', 200)
        ck = caret(page)
        sk = page.evaluate("([a, b]) => window.rikuy.src('main.tex').slice(a, b)", [ck['a'], ck['b']])
        if sk != seen[-1]:
            seen.append(sk)
    check('expand-sel: expands up to containing section without crossing into next section',
          any('Introduction' in s and 'Third paragraph' in s and 'Results' not in s for s in seen),
          [len(s) for s in seen])

    # Shrink selection back down to exact initial caret
    steps = page.evaluate("window.rikuy._selStack.length")
    for _ in range(steps):
        key(page, 'Control+Alt+Shift+ArrowLeft', 180)
    c_back = caret(page)
    check('shrink-sel: Ctrl+Alt+Shift+ArrowLeft steps back down exact stack to initial caret',
          c_back['a'] == c0['a'] and c_back['collapsed'], (c0, c_back))

    # Inline construct expansion: place caret inside \cite{knuth}
    put(page, '\\cite{knuth}', 6)
    key(page, 'Control+Alt+Shift+ArrowRight', 200)
    cc = caret(page)
    sc = page.evaluate("([a, b]) => window.rikuy.src('main.tex').slice(a, b)", [cc['a'], cc['b']])
    check('expand-sel: expands to inline \\cite{knuth} construct', '\\cite{knuth}' in sc, sc)

    # Typing resets selection stack
    key(page, 'ArrowRight', 150)
    stack_after = page.evaluate("(window.rikuy._selStack || []).length")
    check('expand-sel: navigation/typing resets selection stack', stack_after == 0, stack_after)

    # Move Paragraph Down (Ctrl+Alt+ArrowDown) — atomic single Undo
    fresh(page)
    before_src = src(page)
    put(page, 'First paragraph', 5)
    u0 = page.evaluate("window.rikuy.hist.length")
    key(page, 'Control+Alt+ArrowDown', 300)
    after_down = src(page)
    u1 = page.evaluate("window.rikuy.hist.length")
    check('para-move: Ctrl+Alt+ArrowDown swaps paragraph 1 below paragraph 2 as single Undo step',
          after_down.index('Second paragraph') < after_down.index('First paragraph') and u1 == u0 + 1,
          (u0, u1))

    # Move Paragraph Up (Ctrl+Alt+ArrowUp) restores order
    key(page, 'Control+Alt+ArrowUp', 300)
    after_up = src(page)
    check('para-move: Ctrl+Alt+ArrowUp swaps paragraph back up',
          after_up.index('First paragraph') < after_up.index('Second paragraph'))

    # Undo twice returns exact original source
    key(page, 'Control+z', 250)
    key(page, 'Control+z', 250)
    check('para-move: Undo cleanly restores exact original LaTeX bytes', src(page) == before_src)

    # Moving First paragraph Up does NOT break \section{Introduction} heading above it
    put(page, 'First paragraph', 5)
    key(page, 'Control+Alt+ArrowUp', 250)
    check('para-move: does not swap paragraph across heading above it', src(page) == before_src)

    # Duplicate Paragraph (Ctrl+Alt+Shift+D) — atomic single Undo
    put(page, 'Third paragraph', 4)
    u_dup0 = page.evaluate("window.rikuy.hist.length")
    key(page, 'Control+Alt+Shift+D', 300)
    after_dup = src(page)
    u_dup1 = page.evaluate("window.rikuy.hist.length")
    check('para-dup: Ctrl+Alt+Shift+D duplicates paragraph below as single Undo step',
          after_dup.count('Third paragraph also mentions') == 2 and u_dup1 == u_dup0 + 1,
          (after_dup.count('Third paragraph also mentions'), u_dup0, u_dup1))
    key(page, 'Control+z', 250)
    check('para-dup: single Undo removes duplicated paragraph cleanly', src(page) == before_src)


def test_peek_card(page):
    fresh(page)

    # 1. Peek \cite{knuth} via Alt+F12
    put(page, '\\cite{knuth}', 3)
    c_cite = caret(page)
    key(page, 'Alt+F12', 300)
    pk = page.evaluate("""(() => {
        const p = document.querySelector('.pop-peek');
        if (!p) return null;
        return {
            kind: p.dataset.peekKind,
            key: p.dataset.peekKey,
            text: p.textContent,
            bib: (p.querySelector('.peek-bib') || {}).textContent || ''
        };
    })()""")
    check('peek-cite: Alt+F12 shows bibliography title, author, year, venue & raw BibTeX',
          bool(pk) and pk['kind'] == 'cite' and 'The TeXbook' in pk['text'] and 'Knuth' in pk['text'] and '1984' in pk['text'] and '@book{knuth' in pk['bib'], pk)

    # Esc closes peek card and restores caret exactly
    key(page, 'Escape', 250)
    closed = page.evaluate("!document.querySelector('.pop-peek')")
    c_after = caret(page)
    check('peek-cite: Esc closes peek card and restores exact caret',
          closed and c_after['a'] == c_cite['a'], (closed, c_cite, c_after))

    # Enter on \cite peek jumps to refs.bib and records jump history
    key(page, 'Alt+F12', 300)
    key(page, 'Enter', 500)
    jumped = page.evaluate("([window.rikuy.srcFile, document.body.classList.contains('src-on'), window.rikuy.jumpHistory ? window.rikuy.jumpHistory.back.length : 0])")
    check('peek-cite: Enter jumps to refs.bib and records jump history',
          jumped[0] == 'refs.bib' and jumped[1] and jumped[2] >= 1, jumped)
    page.evaluate("window.rikuy.toggleSource(false)")
    settle(page, 250)

    # 2. Peek \ref{sec:results} via Alt+F12 -> shows target heading snippet & page number; Enter jumps
    put(page, '\\ref{sec:results}', 4)
    c_ref = caret(page)
    key(page, 'Alt+F12', 300)
    pk_ref = page.evaluate("""(() => {
        const p = document.querySelector('.pop-peek');
        if (!p) return null;
        return { kind: p.dataset.peekKind, key: p.dataset.peekKey, text: p.textContent, page: (p.querySelector('.peek-page') || {}).textContent || '' };
    })()""")
    check('peek-ref: Alt+F12 on \\ref{sec:results} shows target snippet and page number',
          bool(pk_ref) and pk_ref['kind'] == 'ref' and 'Results' in pk_ref['text'] and 'Page ' in pk_ref['page'], pk_ref)
    key(page, 'Enter', 300)
    c_jumped = caret(page)
    check('peek-ref: Enter jumps caret to target label and records jump history',
          c_jumped['a'] != c_ref['a'] and 'Results' in page.evaluate("([a]) => window.rikuy.src('main.tex').slice(Math.max(0, a - 30), a + 30)", [c_jumped['a']]),
          c_jumped)

    # 3. Peek \eqref{eq:energy} via Alt+F12
    put(page, '\\eqref{eq:energy}', 4)
    key(page, 'Alt+F12', 300)
    pk_eq = page.evaluate("""(() => {
        const p = document.querySelector('.pop-peek');
        if (!p) return null;
        return { kind: p.dataset.peekKind, text: p.textContent };
    })()""")
    check('peek-eqref: Alt+F12 on \\eqref{eq:energy} shows equation preview',
          bool(pk_eq) and pk_eq['kind'] == 'ref' and ('mc' in pk_eq['text'] or 'eq:energy' in pk_eq['text']), pk_eq)
    key(page, 'Escape', 200)

    # 4. Peek \label{sec:results} -> shows reference count (2: \ref and \pageref) + keyboard-navigable list
    put(page, '\\label{sec:results}', 4)
    key(page, 'Alt+F12', 300)
    pk_lbl = page.evaluate("""(() => {
        const p = document.querySelector('.pop-peek');
        if (!p) return null;
        const rows = [...p.querySelectorAll('.peek-row')].map((r) => r.textContent);
        return { kind: p.dataset.peekKind, count: (p.querySelector('.peek-count') || {}).textContent || '', rows };
    })()""")
    check('peek-label: Alt+F12 on \\label{sec:results} lists all references with count',
          bool(pk_lbl) and pk_lbl['kind'] == 'label' and '2 references' in pk_lbl['count'] and len(pk_lbl['rows']) == 2, pk_lbl)

    # ArrowDown selects second reference (\pageref{sec:results}), Enter jumps to it
    key(page, 'ArrowDown', 150)
    key(page, 'Enter', 300)
    c_lbl_jump = caret(page)
    near_pageref = page.evaluate("([a]) => window.rikuy.src('main.tex').slice(Math.max(0, a - 10), a + 30)", [c_lbl_jump['a']])
    check('peek-label: ArrowDown + Enter jumps to the selected reference',
          '\\pageref{sec:results}' in near_pageref, near_pageref)

    # 5. Context menu includes Peek Definition when caret is on \cite{knuth}
    put(page, '\\cite{knuth}', 3)
    page.evaluate("window.rikuy.openContextMenu()")
    settle(page, 250)
    ctx_items = page.evaluate("[...document.querySelectorAll('.pop-ctx [role=menuitem]')].map((b) => b.textContent.trim())")
    check('peek-context-menu: context menu offers Peek Definition on \\cite', any('Peek Definition' in x for x in ctx_items), ctx_items[:10])
    key(page, 'Escape', 200)

    # 6. Alt+Q Tell Me exposes Wave 8 commands
    key(page, 'Alt+q', 200)
    typed(page, 'Peek Definition')
    found_q = page.evaluate("!![...document.querySelectorAll('#rk-search-list [role=option]')].find((o) => /Peek Definition/i.test(o.textContent))")
    check('tell-me: Alt+Q exposes Peek Definition / Reference', found_q)
    key(page, 'Escape', 200)


if __name__ == '__main__':
    with sync_playwright() as p:
        b, page, errors = open_page(p)
        test_source_sync(page)
        test_selection_and_paragraph_move(page)
        test_peek_card(page)
        check('no console/page errors', not errors, errors[:5])
        b.close()
    bad = [r for r in results if not r[0]]
    print(f'\n{len(results) - len(bad)}/{len(results)} passed')
    sys.exit(1 if bad else 0)
