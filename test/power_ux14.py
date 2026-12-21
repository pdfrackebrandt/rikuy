r"""Power-user UI/UX wave 14:
1. Quick Academic Snippet & Custom Template Palette (Ctrl+Alt+Shift+N):
   - 8 built-in curated academic LaTeX templates, searchable keyboard popover, Arrow/Enter/Esc
   - Single atomic Undo step insertion with clean caret placement inside the inserted block
   - Save Selection as Custom Snippet (palette button + Tell Me command), localStorage persistence
     across reload, insertion, and Delete custom snippet
2. Unified Element Navigator (Ctrl+Alt+Shift+O):
   - Lists all Figures, Tables, Display Equations, and Footnotes with numbers, labels & previews
   - Type filter chips (All, Figures, Tables, Equations, Footnotes) and prefix search (fig:, tab:, eq:, fn:)
   - Enter jumps smoothly to element & records jump-history so Ctrl+Alt+ArrowLeft (Go Back) returns
   - Next/Previous Display Equation and Next/Previous Figure or Table commands
3. Smart Comment / Uncomment (Ctrl+Alt+Shift+L):
   - LaTeX source pane (CodeMirror): toggles % comments across single or multi-line selection
     preserving indentation, single Undo step
   - Visual editor: toggles clean % comment block for selected text (without corrupting surrounding
     math/citations) or current paragraph, single Undo step
4. Tell Me (Alt+Q) & Keyboard Shortcuts Cheat Sheet (Ctrl+Alt+/) registration + zero console errors
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, src, load_doc
from playwright.sync_api import sync_playwright

DOC = (
    "\\documentclass{article}\n"
    "\\begin{document}\n\n"
    "\\section{Introduction}\n\n"
    "Opening paragraph before any floats.\\footnote{First methodological note.}\\n\n"
    "Keep this inline $x^2 + y^2 = z^2$ and \\cite{smith2020} intact when commenting middle words here.\n\n"
    "\\begin{equation}\\label{eq:euler}\n"
    "  e^{i\\pi} + 1 = 0\n"
    "\\end{equation}\n\n"
    "\\begin{figure}[htbp]\n"
    "  \\centering\n"
    "  \\caption{Baseline convergence plot}\n"
    "  \\label{fig:conv}\n"
    "\\end{figure}\n\n"
    "\\begin{table}[htbp]\n"
    "  \\centering\n"
    "  \\caption{Summary statistics by country}\n"
    "  \\label{tab:summary}\n"
    "  \\begin{tabular}{lc}\n"
    "    A & 1 \\\\\n"
    "  \\end{tabular}\n"
    "\\end{table}\n\n"
    "\\section{Extensions}\n\n"
    "Second section discussion.\\footnote{Second robustness footnote.}\\n\n"
    "\\begin{equation}\\label{eq:ols}\n"
    "  \\hat{\\beta} = (X'X)^{-1} X'y\n"
    "\\end{equation}\n\n"
    "\\end{document}\n"
)


def key(page, k, wait=220):
    page.keyboard.press(k)
    settle(page, wait)


def put(page, needle, off=0):
    page.evaluate("""([needle, off]) => {
        const g = window.rikuy;
        const i = g.src('main.tex').indexOf(needle) + off;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f: 'main.tex', p: i, bias: 1 }, true);
    }""", [needle, off])
    settle(page, 160)


def select_span(page, needle):
    page.evaluate("""(needle) => {
        const g = window.rikuy;
        const s = g.src('main.tex');
        const a = s.indexOf(needle);
        const b = a + needle.length;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f: 'main.tex', selA: a, selB: b }, true);
    }""", needle)
    settle(page, 160)


def fresh(page, clear_snippets=True):
    load_doc(page, {'main.tex': DOC})
    if clear_snippets:
        page.evaluate("""(() => {
            try { localStorage.removeItem('rikuy.customSnippets.v1'); } catch (e) {}
            if (window.rikuy) {
                window.rikuy._lastVisualComment = null;
                if (window.rikuy.jumpHistory) {
                    window.rikuy.jumpHistory.back.length = 0;
                    window.rikuy.jumpHistory.fwd.length = 0;
                }
            }
        })()""")
    settle(page, 220)


with sync_playwright() as pw:
    browser, page, errs = open_page(pw)

    # ── 1. Academic Snippet & Custom Template Palette (Ctrl+Alt+Shift+N) ─────
    fresh(page)
    orig_src = src(page)
    put(page, "Opening paragraph before any floats.", len("Opening paragraph before any floats."))

    key(page, "Control+Alt+Shift+N", 260)
    check("Ctrl+Alt+Shift+N opens Academic Snippet Palette", page.locator(".pop-snip").is_visible())
    check("Shows at least 8 built-in academic snippets", page.locator(".pop-snip .snip-row").count() >= 8)

    # Esc closes & restores focus to page
    key(page, "Escape", 200)
    check("Esc closes Snippet Palette", page.locator(".pop-snip").count() == 0)

    # Re-open, filter for Booktabs Regression Table, press Enter to insert
    key(page, "Control+Alt+Shift+N", 260)
    page.locator(".pop-snip .snip-q").fill("regression")
    settle(page, 150)
    check("Search filters to Booktabs Regression Table", page.locator(".pop-snip .snip-row").count() == 1)
    key(page, "Enter", 260)
    check("Enter closes Snippet Palette after insert", page.locator(".pop-snip").count() == 0)
    after_snip = src(page)
    check("Booktabs Regression Table inserted with booktabs & label", "\\toprule" in after_snip and "\\label{tab:regression}" in after_snip)

    # Caret placed cleanly inside the inserted block
    caret_in_block = page.evaluate("""(() => {
        const g = window.rikuy;
        const c = g.caretNow();
        const s = g.src('main.tex');
        const idx = s.indexOf('\\begin{table}[htbp]');
        const end = s.indexOf('\\end{table}', idx);
        return !!(c && !c.ghost && c.a >= idx && c.a <= end);
    })()""")
    check("Caret placed cleanly inside inserted snippet block", caret_in_block)

    # Single atomic Undo step removes entire inserted snippet
    key(page, "Control+z", 260)
    check("Single Ctrl+Z undoes snippet insertion atomically", src(page) == orig_src)

    # Save Selection as Custom Snippet (via palette button) + persistence across reload + delete
    select_span(page, "Second section discussion.")
    key(page, "Control+Alt+Shift+N", 260)
    page.locator(".pop-snip .snip-save-btn").click()
    settle(page, 160)
    check("Save Selection form opens pre-filled with selected text", "Second section discussion." in page.locator(".pop-snip .snip-ta").input_value())
    page.locator(".pop-snip .snip-in").fill("My Econ Boilerplate")
    page.locator(".pop-snip .snip-ta").fill("\\textbf{Key Finding:} Robust across specifications.")
    page.locator(".pop-snip .snip-form-act .btn.pri").click()
    settle(page, 200)

    # Switch to Custom tab & verify
    page.locator(".pop-snip .snip-pill[data-cat='custom']").click()
    settle(page, 150)
    check("Custom snippet listed under Custom tab", page.locator(".pop-snip .snip-row").count() == 1 and "My Econ Boilerplate" in page.locator(".pop-snip .snip-list").inner_text())
    key(page, "Escape", 180)

    # Reload page and verify custom snippet persisted in localStorage
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("() => window.rikuy && window.rikuy.ready", timeout=20000)
    settle(page, 300)
    fresh(page, clear_snippets=False)
    put(page, "Opening paragraph before any floats.", 0)
    key(page, "Control+Alt+Shift+N", 260)
    page.locator(".pop-snip .snip-pill[data-cat='custom']").click()
    settle(page, 150)
    check("Custom snippet persists across reload", page.locator(".pop-snip .snip-row").count() == 1 and "My Econ Boilerplate" in page.locator(".pop-snip .snip-list").inner_text())

    # Insert custom snippet with Enter
    key(page, "Enter", 250)
    check("Custom snippet inserts cleanly", "\\textbf{Key Finding:} Robust across specifications." in src(page))
    key(page, "Control+z", 220)

    # Delete custom snippet
    key(page, "Control+Alt+Shift+N", 260)
    page.locator(".pop-snip .snip-pill[data-cat='custom']").click()
    settle(page, 150)
    page.locator(".pop-snip .snip-del").click()
    settle(page, 180)
    check("Delete button removes custom snippet", page.locator(".pop-snip .snip-row").count() == 0)
    key(page, "Escape", 180)

    # ── 2. Unified Element Navigator (Ctrl+Alt+Shift+O) ──────────────────────
    fresh(page)
    put(page, "Opening paragraph before any floats.", 5)
    start_pos = page.evaluate("() => window.rikuy.caretNow().a")

    key(page, "Control+Alt+Shift+O", 260)
    check("Ctrl+Alt+Shift+O opens Unified Element Navigator", page.locator(".pop-elnav").is_visible())
    # DOC has: 1 figure, 1 table, 2 equations, 2 footnotes = 6 elements
    check("Element Navigator scans all 6 elements (1 fig, 1 tab, 2 eq, 2 fn)", page.locator(".pop-elnav .elnav-item").count() == 6)

    # Type filter chips
    page.locator(".pop-elnav .elnav-pill[data-type='figure']").click()
    settle(page, 140)
    check("Figures chip filters to 1 figure", page.locator(".pop-elnav .elnav-item").count() == 1 and "fig:conv" in page.locator(".pop-elnav .elnav-list").inner_text())

    page.locator(".pop-elnav .elnav-pill[data-type='table']").click()
    settle(page, 140)
    check("Tables chip filters to 1 table", page.locator(".pop-elnav .elnav-item").count() == 1 and "tab:summary" in page.locator(".pop-elnav .elnav-list").inner_text())

    page.locator(".pop-elnav .elnav-pill[data-type='equation']").click()
    settle(page, 140)
    check("Equations chip filters to 2 equations", page.locator(".pop-elnav .elnav-item").count() == 2)

    page.locator(".pop-elnav .elnav-pill[data-type='footnote']").click()
    settle(page, 140)
    check("Footnotes chip filters to 2 footnotes", page.locator(".pop-elnav .elnav-item").count() == 2)

    page.locator(".pop-elnav .elnav-pill[data-type='all']").click()
    settle(page, 140)

    # Prefix search: fig:, tab:, eq:, fn:
    page.locator(".pop-elnav .elnav-q").fill("eq:ols")
    settle(page, 140)
    check("Prefix search eq:ols narrows to eq:ols", page.locator(".pop-elnav .elnav-item").count() == 1 and "eq:ols" in page.locator(".pop-elnav .elnav-list").inner_text())

    page.locator(".pop-elnav .elnav-q").fill("fn:robustness")
    settle(page, 140)
    check("Prefix search fn:robustness narrows to second footnote", page.locator(".pop-elnav .elnav-item").count() == 1 and "robustness" in page.locator(".pop-elnav .elnav-list").inner_text().lower())

    page.locator(".pop-elnav .elnav-q").fill("tab:summary")
    settle(page, 140)
    check("Prefix search tab:summary narrows to Table 1", page.locator(".pop-elnav .elnav-item").count() == 1)

    # Enter jumps to Table 1 and records jump history
    key(page, "Enter", 280)
    check("Element Navigator closes after jump", page.locator(".pop-elnav").count() == 0)
    jumped_pos = page.evaluate("() => window.rikuy.caretNow().a")
    check("Caret moved to Table 1 region", jumped_pos > start_pos + 100)

    # Ctrl+Alt+ArrowLeft (Go Back) returns immediately to prior caret position!
    key(page, "Control+Alt+ArrowLeft", 280)
    back_pos = page.evaluate("() => window.rikuy.caretNow().a")
    check("Ctrl+Alt+Left (Go Back) returns to pre-jump position", abs(back_pos - start_pos) <= 4, f"start={start_pos}, back={back_pos}")

    # Helper to invoke any Tell Me command by exact title
    def tell_me(cmd_name):
        key(page, "Alt+q", 180)
        page.keyboard.type(cmd_name)
        settle(page, 180)
        key(page, "Enter", 260)

    # Next / Previous Display Equation via Tell Me
    put(page, "Opening paragraph before any floats.", 5)
    before_eq = page.evaluate("() => window.rikuy.caretNow().a")
    tell_me("Next Display Equation")
    eq1 = page.evaluate("() => window.rikuy.caretNow().a")
    tell_me("Next Display Equation")
    eq2 = page.evaluate("() => window.rikuy.caretNow().a")
    tell_me("Previous Display Equation")
    back_eq1 = page.evaluate("() => window.rikuy.caretNow().a")
    check("Next / Previous Display Equation commands navigate between equations",
          eq1 > before_eq and eq2 > eq1 and abs(back_eq1 - eq1) <= 10,
          f"before={before_eq}, eq1={eq1}, eq2={eq2}, back={back_eq1}")

    # Next / Previous Figure or Table via Tell Me
    put(page, "Opening paragraph before any floats.", 5)
    before_ft = page.evaluate("() => window.rikuy.caretNow().a")
    tell_me("Next Figure or Table")
    ft1 = page.evaluate("() => window.rikuy.caretNow().a")
    tell_me("Next Figure or Table")
    ft2 = page.evaluate("() => window.rikuy.caretNow().a")
    tell_me("Previous Figure or Table")
    back_ft1 = page.evaluate("() => window.rikuy.caretNow().a")
    check("Next / Previous Figure or Table commands navigate between floats",
          ft1 > before_ft and ft2 > ft1 and abs(back_ft1 - ft1) <= 10,
          f"before={before_ft}, ft1={ft1}, ft2={ft2}, back={back_ft1}")

    # ── 3. Smart Comment / Uncomment (Ctrl+Alt+Shift+L) ──────────────────────
    # 3A. Visual editor: inline selection surrounded by $math$ and \cite{}
    fresh(page)
    orig_vis = src(page)
    select_span(page, "middle words")
    key(page, "Control+Alt+Shift+L", 260)
    after_vis_sel = src(page)
    check("Visual editor selection comment wraps selection as % comment", "% middle words" in after_vis_sel)
    check("Surrounding inline math & citation are NOT corrupted", "$x^2 + y^2 = z^2$" in after_vis_sel and "\\cite{smith2020}" in after_vis_sel)
    # Verify math and cite are not commented out on a % line
    no_corrupt = all(
        not (ln.lstrip().startswith("%") and ("x^2 + y^2" in ln or "\\cite{smith2020}" in ln))
        for ln in after_vis_sel.splitlines()
    )
    check("Math and citation remain active (uncommented) lines", no_corrupt)
    # Single Undo step restores exact original
    key(page, "Control+z", 260)
    check("Single Ctrl+Z undoes visual selection comment", src(page) == orig_vis)

    # 3B. Visual editor: collapsed caret comments paragraph, second toggle uncomments, Undo works
    put(page, "Second section discussion.", 4)
    key(page, "Control+Alt+Shift+L", 260)
    after_para_c = src(page)
    check("Visual editor collapsed caret comments current paragraph", "% Second section discussion." in after_para_c)
    key(page, "Control+Alt+Shift+L", 260)
    after_para_u = src(page)
    check("Second Ctrl+Alt+Shift+L uncomments paragraph cleanly", "% Second section discussion." not in after_para_u and "Second section discussion." in after_para_u)
    key(page, "Control+z", 220)
    key(page, "Control+z", 220)
    check("Undo cleanly reverses visual paragraph comments", src(page) == orig_vis)

    # 3C. LaTeX source pane (CodeMirror): multi-line selection preserving indentation + single Undo
    fresh(page)
    page.evaluate(r"""async () => {
        const g = window.rikuy;
        if (!document.body.classList.contains('src-on')) await g.toggleSource(true);
        await g.ensureCM();
        const doc = g.cm.getDoc();
        const lines = g.cm.getValue().split('\n');
        const ln1 = lines.findIndex((l) => l.includes('\\caption{Baseline convergence plot}'));
        const ln2 = lines.findIndex((l) => l.includes('\\label{fig:conv}'));
        doc.setSelection({ line: ln1, ch: 0 }, { line: ln2, ch: lines[ln2].length });
        g.cm.focus();
    }""")
    settle(page, 250)
    cm_before = page.evaluate("() => window.rikuy.cm.getValue()")

    key(page, "Control+Alt+Shift+L", 280)
    cm_commented = page.evaluate("() => window.rikuy.cm.getValue()")
    check("Source pane comments selected lines preserving 2-space indentation",
          "  % \\caption{Baseline convergence plot}" in cm_commented and "  % \\label{fig:conv}" in cm_commented)

    # Toggle again to uncomment
    key(page, "Control+Alt+Shift+L", 280)
    cm_uncommented = page.evaluate("() => window.rikuy.cm.getValue()")
    check("Source pane second toggle uncomments lines back to exact original", cm_uncommented == cm_before)

    # Re-comment and test single-step Undo in CodeMirror
    key(page, "Control+Alt+Shift+L", 280)
    key(page, "Control+z", 280)
    cm_undone = page.evaluate("() => window.rikuy.cm.getValue()")
    check("Single Ctrl+Z in source pane undoes multi-line comment atomically", cm_undone == cm_before)

    # ── 4. Tell Me (Alt+Q) & Keyboard Shortcuts Cheat Sheet (Ctrl+Alt+/) ────
    fresh(page)
    for label in ("Academic Snippet Palette", "Save Selection as Custom Snippet", "Element Navigator", "Toggle Comment"):
        key(page, "Alt+q", 200)
        page.keyboard.type(label)
        settle(page, 200)
        check(f"{label} found in Tell Me (Alt+Q)", page.evaluate("(lbl) => document.body.textContent.includes(lbl)", label))
        key(page, "Escape", 160)

    put(page, "Opening paragraph", 0)
    key(page, "Control+Alt+/", 260)
    check("Keyboard Shortcuts Cheat Sheet opens", page.locator("#ks-body").is_visible())
    ks_text = page.locator("#ks-body").inner_text()
    check("Cheat Sheet lists Academic Snippet Palette", "Academic Snippet Palette" in ks_text)
    check("Cheat Sheet lists Element Navigator", "Element Navigator" in ks_text)
    check("Cheat Sheet lists Toggle Comment", "Toggle Comment" in ks_text)
    key(page, "Escape", 180)

    check("Zero console or page errors", len(errs) == 0, str(errs[:3]))
    browser.close()

bad = [r for r in results if not r[1]]
print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
sys.exit(1 if bad else 0)
