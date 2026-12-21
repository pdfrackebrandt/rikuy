r"""Power-user UI/UX wave 15:
1. Project-Wide Search & Replace Across Files (Ctrl+Alt+Shift+F, Tell Me, Cheat Sheet):
   - Searches across multi-file .tex + .bib + .sty project (and single-file project).
   - Case Sensitive, Whole Word, Regex toggles, invalid regex guard, and File Filter (*.tex, *.bib).
   - Clicking / pressing Enter on a match opens that file, jumps straight to the match,
     highlights it, and records a caret jump-history entry so Ctrl+Alt+Left returns cleanly.
   - Replace in File and Replace All Across Project with exact match/file preview and single-step Undo.
2. Smart Math Delimiter & Matching-Pair Tools:
   - Toggle \left / \right Sizing (Ctrl+Alt+Shift+1) on (...), [...], \{...\}, |...|, \langle...\rangle
     in one Undo step.
   - Cycle Enclosing Bracket Pair (Ctrl+Alt+Shift+X): (...) -> [...] -> \{...\} -> \langle...\rangle -> (...)
     preserving \left / \right if present, in one Undo step.
   - Jump to Matching Delimiter / Environment (Ctrl+Alt+Shift+2): \begin{env} <-> \end{env}, \left <-> \right,
     and { <-> } / ( <-> ), recording jump history so Ctrl+Alt+Left returns cleanly.
3. Enclosing LaTeX Environment Actions:
   - Unwrap Enclosing Environment (Ctrl+Alt+Shift+U): removes \begin{env}<args> and \end{env}
     keeping inner content cleanly in one Undo step.
   - Rename Enclosing Environment (Ctrl+Alt+Shift+3): inline popover pre-filled with innermost
     environment name, validation, Enter updates both \begin and \end in one Undo step, Esc restores caret.
4. Tell Me & Keyboard Shortcuts Cheat Sheet registration; zero console/page errors.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, src, load_doc
from playwright.sync_api import sync_playwright

MAIN_DOC = (
    "\\documentclass{article}\n"
    "\\usepackage{amsmath}\n"
    "\\begin{document}\n\n"
    "\\section{Introduction}\n\n"
    "The alpha parameter controls alpha convergence and alphabeta scaling.\n"
    "Also consider Alpha uppercase variants.\n"
    "\\input{chapter2.tex}\n\n"
    "\\end{document}\n"
)

CHAP2_DOC = (
    "\\section{Methods}\n"
    "Here alpha is estimated with precision.\n"
)

BIB_DOC = (
    "@article{smith2024,\n"
    "  author = {Smith, A.},\n"
    "  title = {On alpha convergence in theory},\n"
    "  year = {2024}\n"
    "}\n"
)

MATH_DOC = (
    "\\documentclass{article}\n"
    "\\usepackage{amsmath}\n"
    "\\begin{document}\n\n"
    "Consider $(x + y)$ and $\\left(a + b\\right)$ and $|z|$ and $\\langle u, v \\rangle$.\n\n"
    "\\begin{theorem}[Main Result]\n"
    "Every compact space is complete.\n"
    "\\end{theorem}\n\n"
    "\\begin{quote}\n"
    "Nested \\textbf{bold text} inside quote.\n"
    "\\end{quote}\n\n"
    "\\end{document}\n"
)


def put_caret_on(page, needle, offset=0, fname=None):
    return page.evaluate(
        """([needle, off, fname]) => {
            const app = window.rikuy;
            const f = fname || app.main;
            const t = app.src(f);
            const idx = t.indexOf(needle);
            if (idx < 0) return false;
            const p = idx + off;
            app.restoreCaret({ f, p, bias: 1 }, true);
            app.goTo(f, p);
            return true;
        }""",
        [needle, offset, fname],
    )


def put_src_cursor(page, needle, offset=0, fname=None):
    return page.evaluate(
        """async ([needle, off, fname]) => {
            const app = window.rikuy;
            const f = fname || app.main;
            const t = app.src(f);
            const idx = t.indexOf(needle);
            if (idx < 0) return false;
            await app.reveal(f, idx + off, true);
            return true;
        }""",
        [needle, offset, fname],
    )


def src_cursor_index(page):
    return page.evaluate(
        """() => {
            const app = window.rikuy;
            if (!app.cm) return -1;
            const doc = app.cm.getDoc();
            return doc.indexFromPos(doc.getCursor());
        }"""
    )


def run_cmd(page, cmd_id):
    page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, 180)


def main():
    console_errs = []
    page_errs = []
    with sync_playwright() as p:
        b, page, errors = open_page(p)
        page.on("pageerror", lambda e: page_errs.append(str(e)))
        page.on("console", lambda m: console_errs.append(m.text) if m.type == "error" else None)

        # ================================================================
        # 1. PROJECT-WIDE SEARCH & REPLACE ACROSS FILES
        # ================================================================
        load_doc(page, MAIN_DOC)
        page.evaluate(
            """([c2, bib]) => {
                const app = window.rikuy;
                app.files.set('chapter2.tex', c2);
                app.files.set('refs.bib', bib);
            }""",
            [CHAP2_DOC, BIB_DOC],
        )
        settle(page, 250)

        check("place caret on Introduction", put_caret_on(page, "The alpha", 0))
        orig_pos = page.evaluate("() => window.rikuy.caretNow().a")

        # Open via shortcut Ctrl+Alt+Shift+F
        page.keyboard.press("Control+Alt+Shift+F")
        settle(page, 200)
        check("Project Search modal opens on Ctrl+Alt+Shift+F", page.locator(".pop.pop-proj-search").is_visible())

        # Search 'alpha' across all files (case-insensitive: 4 in main.tex, 1 in chapter2.tex, 1 in refs.bib = 6)
        page.locator("#ps-q").fill("alpha")
        settle(page, 150)
        sum_all = page.locator("#ps-summary").inner_text()
        check("finds 6 matches across 3 files", "6 matches in 3 files" in sum_all, sum_all)
        check("results grouped by 3 files", page.locator(".ps-group").count() == 3)
        check("highlighted snippets rendered", page.locator(".ps-hi").count() == 6)

        # Case Sensitive toggle -> drops 'Alpha' -> 5 matches in 3 files
        page.locator("#ps-case").click()
        settle(page, 120)
        sum_case = page.locator("#ps-summary").inner_text()
        check("Case Sensitive drops uppercase Alpha (5 matches)", "5 matches in 3 files" in sum_case, sum_case)

        # Whole Word toggle -> drops 'alphabeta' -> 4 matches in 3 files
        page.locator("#ps-word").click()
        settle(page, 120)
        sum_word = page.locator("#ps-summary").inner_text()
        check("Whole Word drops alphabeta (4 matches)", "4 matches in 3 files" in sum_word, sum_word)

        # File Filter: *.bib -> 1 match in 1 file
        page.locator("#ps-filter").select_option("bib")
        settle(page, 120)
        sum_bib = page.locator("#ps-summary").inner_text()
        check("File Filter *.bib shows 1 match in 1 file", "1 match in 1 file" in sum_bib, sum_bib)

        # Clicking the .bib match opens refs.bib in source, highlights it, and records jumpHistory
        page.locator(".ps-item").first.click()
        settle(page, 250)
        check("modal closes after jumping to match", page.locator(".pop.pop-proj-search").count() == 0)
        cur_src_file = page.evaluate("() => window.rikuy.srcFile")
        check("jumped to refs.bib in source pane", cur_src_file == "refs.bib", str(cur_src_file))
        sel_text = page.evaluate("() => window.rikuy.cm ? window.rikuy.cm.getSelection() : ''")
        check("match is highlighted/selected in refs.bib", sel_text == "alpha", repr(sel_text))

        # Ctrl+Alt+Left (Go Back) returns cleanly to original main.tex caret
        page.evaluate("() => window.rikuy.jumpBack()")
        settle(page, 200)
        back_c = page.evaluate("() => { const c = window.rikuy.caretNow(); return c ? { f: c.f, a: c.a } : null; }")
        check("Go Back returns to main.tex original caret",
              back_c is not None and back_c["f"] == "main.tex" and abs(back_c["a"] - orig_pos) <= 2,
              str(back_c))

        # Re-open Project Search, test Regex mode + invalid regex safety + Replace All Across Project + single Undo
        page.keyboard.press("Control+Alt+Shift+F")
        settle(page, 180)
        page.locator("#ps-regex").click()
        settle(page, 100)
        page.locator("#ps-q").fill("[unclosed")
        settle(page, 120)
        err_txt = page.locator("#ps-summary").inner_text()
        check("invalid regex shows safe error", "Invalid regex" in err_txt, err_txt)
        check("Replace All disabled on invalid regex", page.locator("#ps-rep-all").is_disabled())

        # Valid regex with capture group: (alpha) with Whole Word + Case Sensitive off -> keep regex, turn on case+word
        page.locator("#ps-case").click()
        page.locator("#ps-word").click()
        page.locator("#ps-q").fill("alpha")
        page.locator("#ps-rep").fill("gamma")
        settle(page, 150)
        rep_btn_txt = page.locator("#ps-rep-all").inner_text()
        check("Replace All button shows exact match/file preview", "4 in 3 files" in rep_btn_txt, rep_btn_txt)
        page.locator("#ps-rep-all").click()
        settle(page, 250)

        files_after = page.evaluate("() => ({ m: window.rikuy.src('main.tex'), c2: window.rikuy.src('chapter2.tex'), bib: window.rikuy.src('refs.bib') })")
        check("Replace All updated main.tex whole-word alpha -> gamma",
              "The gamma parameter controls gamma convergence and alphabeta scaling." in files_after["m"], files_after["m"])
        check("Replace All preserved Alpha uppercase", "Alpha uppercase" in files_after["m"])
        check("Replace All updated chapter2.tex", "Here gamma is estimated" in files_after["c2"], files_after["c2"])
        check("Replace All updated refs.bib", "On gamma convergence" in files_after["bib"], files_after["bib"])

        # Close modal with Esc, then single atomic Undo reverts ALL 3 files!
        page.keyboard.press("Escape")
        settle(page, 150)
        page.evaluate("() => window.rikuy.undo()")
        settle(page, 250)
        files_undone = page.evaluate("() => ({ m: window.rikuy.src('main.tex'), c2: window.rikuy.src('chapter2.tex'), bib: window.rikuy.src('refs.bib') })")
        check("single Undo reverts Replace All across all 3 files",
              "The alpha parameter" in files_undone["m"]
              and "Here alpha is estimated" in files_undone["c2"]
              and "On alpha convergence" in files_undone["bib"],
              str(files_undone))

        # ================================================================
        # 2. SMART MATH DELIMITER & MATCHING-PAIR TOOLS
        # ================================================================
        load_doc(page, MATH_DOC)

        # 2a. Toggle \left / \right on (x + y) -> \left(x + y\right) -> (x + y) + Undo
        check("cursor inside (x + y) in source", put_src_cursor(page, "(x + y)", 3))
        run_cmd(page, "math-toggle-left-right")
        s1 = src(page)
        check("Toggle adds \\left / \\right to (x + y)", "$\\left(x + y\\right)$" in s1, s1)

        # Toggle again removes \left / \right
        run_cmd(page, "math-toggle-left-right")
        s2 = src(page)
        check("Toggle removes \\left / \\right back to (x + y)", "$(x + y)$" in s2, s2)

        # Single Undo reverts back to \left(x + y\right)
        page.evaluate("() => window.rikuy.undo()")
        settle(page, 180)
        check("Undo reverts \\left/\\right toggle in one step", "$\\left(x + y\\right)$" in src(page), src(page))

        # Toggle \left/\right on |z|
        check("cursor inside |z|", put_src_cursor(page, "|z|", 1))
        run_cmd(page, "math-toggle-left-right")
        check("Toggle adds \\left|z\\right|", "$\\left|z\\right|$" in src(page), src(page))

        # 2b. Cycle Enclosing Bracket Pair preserving \left / \right
        check("cursor inside \\left(a + b\\right)", put_src_cursor(page, "\\left(a + b\\right)", 8))
        run_cmd(page, "math-cycle-brackets")
        check("Cycle 1: (...) -> [...] preserving \\left/\\right", "$\\left[a + b\\right]$" in src(page), src(page))
        run_cmd(page, "math-cycle-brackets")
        check("Cycle 2: [...] -> \\{...\\} preserving \\left/\\right", "$\\left\\{a + b\\right\\}$" in src(page), src(page))
        run_cmd(page, "math-cycle-brackets")
        check("Cycle 3: \\{...\\} -> \\langle...\\rangle preserving \\left/\\right",
              "$\\left\\langle a + b\\right\\rangle$" in src(page), src(page))
        run_cmd(page, "math-cycle-brackets")
        check("Cycle 4: \\langle...\\rangle -> (...) preserving \\left/\\right",
              "$\\left( a + b\\right)$" in src(page), src(page))

        # Single Undo goes back to \left\langle a + b\right\rangle
        page.evaluate("() => window.rikuy.undo()")
        settle(page, 180)
        check("Undo reverts bracket cycle in one step", "$\\left\\langle a + b\\right\\rangle$" in src(page), src(page))

        # 2c. Jump to Matching Delimiter / Environment (Ctrl+Alt+Shift+2)
        load_doc(page, MATH_DOC)
        check("cursor on \\begin{theorem}", put_src_cursor(page, "\\begin{theorem}", 2))
        pos_begin = src_cursor_index(page)
        run_cmd(page, "jump-matching-pair")
        pos_end = src_cursor_index(page)
        end_idx = src(page).index("\\end{theorem}")
        check("Jump from \\begin{theorem} lands on \\end{theorem}", pos_end == end_idx, f"got {pos_end}, expected {end_idx}")

        # Jump back from \end{theorem} to \begin{theorem}
        run_cmd(page, "jump-matching-pair")
        pos_back = src_cursor_index(page)
        begin_idx = src(page).index("\\begin{theorem}")
        check("Jump from \\end{theorem} lands back on \\begin{theorem}", pos_back == begin_idx, f"got {pos_back}, expected {begin_idx}")

        # Jump on { ... } in \textbf{bold text}
        check("cursor on { in \\textbf{bold text}", put_src_cursor(page, "{bold text}", 0))
        run_cmd(page, "jump-matching-pair")
        pos_rbrace = src_cursor_index(page)
        expected_rbrace = src(page).index("{bold text}") + len("{bold text}") - 1
        check("Jump from { lands on matching }", pos_rbrace == expected_rbrace, f"got {pos_rbrace}, expected {expected_rbrace}")

        # Jump on \left( ... \right)
        check("cursor on \\left(a + b\\right)", put_src_cursor(page, "\\left(a + b\\right)", 1))
        run_cmd(page, "jump-matching-pair")
        pos_right = src_cursor_index(page)
        expected_right = src(page).index("\\right)")
        check("Jump from \\left( lands on matching \\right)", pos_right == expected_right, f"got {pos_right}, expected {expected_right}")

        # ================================================================
        # 3. ENCLOSING LATEX ENVIRONMENT ACTIONS
        # ================================================================
        load_doc(page, MATH_DOC)

        # 3a. Unwrap Enclosing Environment (handles optional [Main Result] argument) + Undo
        check("cursor inside theorem body", put_src_cursor(page, "Every compact space", 4))
        run_cmd(page, "unwrap-environment")
        s_unw = src(page)
        check("Unwrap removes \\begin{theorem}[Main Result] and \\end{theorem}",
              "\\begin{theorem}" not in s_unw and "\\end{theorem}" not in s_unw and "[Main Result]" not in s_unw, s_unw)
        check("Unwrap preserves inner theorem content", "Every compact space is complete." in s_unw, s_unw)

        page.evaluate("() => window.rikuy.undo()")
        settle(page, 180)
        s_unw_u = src(page)
        check("single Undo restores unwrapped theorem environment",
              "\\begin{theorem}[Main Result]" in s_unw_u and "\\end{theorem}" in s_unw_u, s_unw_u)

        # 3b. Rename Enclosing Environment popover (validation, Esc restore, Enter updates both + Undo)
        check("cursor inside quote body", put_src_cursor(page, "Nested \\textbf", 2))
        run_cmd(page, "rename-environment")
        check("Rename Environment popover opens", page.locator(".pop.pop-envren").is_visible())
        check("popover pre-filled with quote", page.locator("#pop-envren-inp").input_value() == "quote")

        # Validation rejects invalid name
        page.locator("#pop-envren-inp").fill("bad name!")
        settle(page, 100)
        check("Rename button disabled on invalid env name", page.locator(".pop-envren .ren-btn").is_disabled())

        # Esc cancels cleanly
        page.keyboard.press("Escape")
        settle(page, 150)
        check("Esc closes Rename Environment popover without modifying source",
              page.locator(".pop.pop-envren").count() == 0 and "\\begin{quote}" in src(page))

        # Re-open and rename quote -> quotation
        check("cursor inside quote body again", put_src_cursor(page, "Nested \\textbf", 2))
        run_cmd(page, "rename-environment")
        page.locator("#pop-envren-inp").fill("quotation")
        settle(page, 100)
        page.keyboard.press("Enter")
        settle(page, 200)
        s_ren = src(page)
        check("Rename Environment updates both \\begin{quotation} and \\end{quotation}",
              "\\begin{quotation}" in s_ren and "\\end{quotation}" in s_ren and "\\begin{quote}" not in s_ren, s_ren)

        page.evaluate("() => window.rikuy.undo()")
        settle(page, 180)
        s_ren_u = src(page)
        check("single Undo reverts Rename Environment back to quote",
              "\\begin{quote}" in s_ren_u and "\\end{quote}" in s_ren_u, s_ren_u)

        # ================================================================
        # 4. TELL ME & CHEAT SHEET REGISTRATION + ZERO ERRORS
        # ================================================================
        page.keyboard.press("Control+Alt+/")
        settle(page, 200)
        sheet_txt = page.locator(".pop-ks").inner_text()
        check("Cheat Sheet lists Search & Replace Across Project", "Search & Replace Across Project" in sheet_txt)
        check("Cheat Sheet lists Jump to Matching Delimiter or Environment", "Jump to Matching Delimiter or Environment" in sheet_txt)
        check("Cheat Sheet lists Toggle \\left / \\right Sizing", "Toggle \\left / \\right Sizing" in sheet_txt)
        check("Cheat Sheet lists Unwrap Enclosing Environment", "Unwrap Enclosing Environment" in sheet_txt)
        check("Cheat Sheet lists Rename Enclosing Environment", "Rename Enclosing Environment" in sheet_txt)
        page.keyboard.press("Escape")
        settle(page, 120)

        page.keyboard.press("Alt+q")
        settle(page, 180)
        page.keyboard.type("Unwrap Enclosing")
        settle(page, 150)
        tell_txt = page.locator(".pop-search, #rk-search-list, [role=listbox]").first.inner_text()
        check("Tell Me finds Unwrap Enclosing Environment", "Unwrap Enclosing Environment" in tell_txt, tell_txt)
        page.keyboard.press("Escape")
        settle(page, 120)

        check("zero page errors", not page_errs and not errors, f"page={page_errs} open={errors}")
        check("zero console errors", not console_errs, str(console_errs))
        b.close()

    bad = [r for r in results if not r[1]]
    print(f"power_ux15: {len(results) - len(bad)}/{len(results)} passed")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
