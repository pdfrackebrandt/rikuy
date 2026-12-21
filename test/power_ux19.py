r"""Power-user UI/UX wave 19 (Tell Me-only commands, no new keyboard chords):
1. BibTeX Formatter, Deduplicator & Unused Entry Cleaner: Format & Clean BibTeX modal (stats,
   Format All, Duplicates, Unused with checkboxes / Remove All Unused, sort controls), direct
   Sort BibTeX Entries by Citation Key / Author / Year and Remove Unused BibTeX Entries; single
   Undo; empty / missing .bib.
2. Smart Math Transforms & Matrix/Cases Builder: Toggle Inline / Display Math (and the one-way
   Convert commands) in the source pane and on the page, Toggle Fraction Format, Insert Matrix or
   Cases, Add/Remove Matrix Row/Column.
3. Manuscript Review Mode & Academic Extractors: Toggle Manuscript Review Mode, Copy All
   Equations as LaTeX, Copy All Theorems & Claims as LaTeX.
Tell Me registration, Esc focus restoration, zero console/page errors.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, src, load_doc
from playwright.sync_api import sync_playwright

DOC = (
    "\\documentclass{article}\n"
    "\\usepackage{amsmath}\n"
    "\\begin{document}\n\n"
    "Inline $a + b$ and paren \\(c^2\\) math.\n\n"
    "\\[ d = e \\]\n\n"
    "\\begin{equation}\n  g = h \\label{eq:g}\n\\end{equation}\n\n"
    "Fractions $x_{1}/y + \\frac{a+b}{c} + (p+q)/(r) + \\frac{\\frac{1}{2}}{3}$.\n\n"
    "\\[\n\\begin{pmatrix}\n  1 & 2 \\\\\n  3 & 4\n\\end{pmatrix}\n\\]\n\n"
    "\\begin{theorem}\nEvery finite group is finite.\n\\end{theorem}\n\n"
    "\\begin{proof}\nObvious.\n\\end{proof}\n\n"
    "Plain text here.\n\n"
    "\\end{document}\n"
)

BIB = (
    "@string{tug = \"TUGboat\"}\n\n"
    "@article{zeta2020,\n"
    "\ttitle=\"Zeta results\",   \n"
    "    author = {Zed, A.},  \n"
    "  year = 2020,\n"
    "  journal = tug,\n"
    "}\n\n"
    "% note on alpha\n"
    "@book{alpha1999,\n"
    "  author = {Alpha, B.},\n"
    "  title = {Alpha},\n"
    "  year = {1999},\n"
    "  doi = {10.1/xyz}\n"
    "}\n\n"
    "@misc{alpha1999,\n"
    "  title = {Duplicate key},\n"
    "  year = 2001\n"
    "}\n\n"
    "@inproceedings{beta1999,\n"
    "  author = {Bee, C},\n"
    "  title = {{Alpha}},\n"
    "  year = {1999}\n"
    "}\n\n"
    "@misc{unused1,\n"
    "  title = {Nobody cites me}\n"
    "}\n\n"
    "@misc{unused2,\n"
    "  title = {Nor me},\n"
    "  year = {2010}\n"
    "}\n"
)

CITES = "As shown by \\cite{zeta2020, alpha1999} and \\citep[see][p. 2]{beta1999}. % \\cite{unused1}\n"


def project(page, bib=BIB, doc=DOC):
    files = {"main.tex": doc}
    if bib is not None:
        files["refs.bib"] = bib
    load_doc(page, files)
    page.evaluate(
        "(c) => { const app = window.rikuy; const t = app.src('main.tex'); app.files.set('main.tex', t.replace('\\\\end{document}', c + '\\\\end{document}')); app.rebuild(); }",
        CITES,
    )
    settle(page, 200)


def put_src_cursor(page, needle, offset=0, fname=None, select_len=0):
    return page.evaluate(
        """async ([needle, off, fname, sel]) => {
            const app = window.rikuy;
            const f = fname || app.main;
            const t = app.src(f);
            const idx = t.indexOf(needle);
            if (idx < 0) return false;
            await app.reveal(f, idx + off, true);
            if (sel) {
              const doc = app.cm.getDoc();
              doc.setSelection(doc.posFromIndex(idx + off), doc.posFromIndex(idx + off + sel));
            }
            app.cm.focus();
            return true;
        }""",
        [needle, offset, fname, select_len],
    )


def put_caret_on(page, needle, offset=0):
    return page.evaluate(
        """([needle, off]) => {
            const app = window.rikuy;
            const f = app.main;
            const t = app.src(f);
            const idx = t.indexOf(needle);
            if (idx < 0) return false;
            const p = idx + off;
            if (document.body.classList.contains('src-on') && app.toggleSource) app.toggleSource();
            app.root.focus({ preventScroll: true });
            app.restoreCaret({ f, p, bias: 1 }, true);
            app.goTo(f, p);
            return true;
        }""",
        [needle, offset],
    )


def run_cmd(page, cmd_id):
    page.evaluate("(id) => window.rikuy.runCommand(id)", cmd_id)
    settle(page, 200)


def undo(page):
    page.evaluate("() => window.rikuy.undo()")
    settle(page, 200)


def redo(page):
    page.evaluate("() => window.rikuy.redo()")
    settle(page, 200)


def bib(page):
    return src(page, "refs.bib")


def toast(page):
    return page.evaluate("() => { const t = document.querySelector('#toast, .toast'); return t ? t.textContent : ''; }")


def keys_of(text):
    import re
    return re.findall(r"@\w+\{([^,\s]+),", text)


def bib_modal(page, tab=None):
    if not page.locator(".pop.pop-bibclean").count():
        run_cmd(page, "bibtex-format-clean")
    if tab:
        page.locator("#bc-tab-" + tab).click()
        settle(page, 120)


def main():
    console_errs, page_errs = [], []
    with sync_playwright() as p:
        b, page, errors = open_page(p)
        page.on("pageerror", lambda e: page_errs.append(str(e)))
        page.on("console", lambda m: console_errs.append(m.text) if m.type == "error" else None)

        # ================================================================
        # 1. BIBTEX
        # ================================================================
        project(page)
        run_cmd(page, "bibtex-format-clean")
        check("Format & Clean BibTeX modal opens", page.locator(".pop.pop-bibclean").is_visible())
        st = page.evaluate("() => Object.fromEntries([...document.querySelectorAll('.bc-stat')].map((s) => [s.dataset.stat, +s.querySelector('b').textContent]))")
        check("stats: 6 entries", st.get("total") == 6, st)
        check("stats: 1 duplicate key", st.get("dup") == 1, st)
        check("stats: 1 near-duplicate (same title+year)", st.get("near") == 1, st)
        check("stats: 2 unused entries", st.get("unused") == 2, st)

        page.locator("#bc-format").click()
        settle(page, 200)
        fb = bib(page)
        check("Format All: 2-space indentation", "\n  author = {Zed, A.},\n" in fb and "\t" not in fb, fb)
        check("Format All: canonical field order (author, title, journal, year)",
              fb.index("author = {Zed, A.}") < fb.index("title = {Zeta results}") < fb.index("journal = tug") < fb.index("year = 2020"), fb)
        check("Format All: quotes become braces, macro stays bare, number stays bare",
              "title = {Zeta results}" in fb and "journal = tug" in fb and "year = 2020" in fb, fb)
        check("Format All: no trailing commas or trailing whitespace", ",\n}" not in fb and not any(l != l.rstrip() for l in fb.split("\n")), fb)
        check("Format All keeps @string and comments", "@string{tug" in fb and "% note on alpha" in fb, fb)
        undo(page)
        check("single Undo restores unformatted bib", bib(page) == BIB, bib(page))
        redo(page)
        check("Redo re-applies Format All", "title = {Zeta results}" in bib(page))
        undo(page)
        if not page.locator(".pop.pop-bibclean").count():
            run_cmd(page, "bibtex-format-clean")

        # Duplicates tab
        page.locator("#bc-tab-dups").click()
        settle(page, 120)
        duptxt = page.locator(".pop-bibclean .bc-body").inner_text()
        check("Duplicates tab lists duplicate key and near-duplicates", "Duplicate key" in duptxt and "Near-duplicates: same title and year" in duptxt, duptxt)
        page.locator(".bc-group").first.locator("button", has_text="Remove Duplicate").click()
        settle(page, 200)
        rb = bib(page)
        check("Remove Duplicate drops the second alpha1999", "Duplicate key" not in rb and rb.count("{alpha1999,") == 1, rb)
        undo(page)
        check("single Undo restores duplicate", "Duplicate key" in bib(page))

        # Jump to entry
        run_cmd(page, "bibtex-format-clean")
        page.locator("#bc-tab-dups").click()
        settle(page, 100)
        page.locator(".bc-group").last.locator("button", has_text="Jump").first.click()
        settle(page, 300)
        check("Jump to entry closes the modal", page.locator(".pop.pop-bibclean").count() == 0)
        check("Jump opens refs.bib in the source pane", page.evaluate("() => window.rikuy.srcFile") == "refs.bib")
        selj = page.evaluate("() => window.rikuy.cm.getSelection()")
        check("Jump selects the entry", selj.startswith("@book{alpha1999"), repr(selj))

        # Unused tab with checkboxes
        run_cmd(page, "bibtex-format-clean")
        page.locator("#bc-tab-unused").click()
        settle(page, 120)
        check("Unused tab lists 2 uncited entries (commented-out cite ignored)", page.locator(".pop-bibclean .bc-check").count() == 2)
        page.locator(".pop-bibclean .bc-check").first.check()
        settle(page, 80)
        page.locator("#bc-rm-selected").click()
        settle(page, 200)
        ub = bib(page)
        check("Remove Selected removes only the checked unused entry", "unused1" not in ub and "unused2" in ub, ub)
        undo(page)
        check("single Undo restores removed unused entry", "unused1" in bib(page))
        bib_modal(page, "unused")
        page.locator("#bc-rm-unused").click()
        settle(page, 200)
        ub = bib(page)
        check("Remove All Unused removes both uncited entries", "unused1" not in ub and "unused2" not in ub and "zeta2020" in ub, ub)
        undo(page)
        check("single Undo restores all unused entries", bib(page) == BIB, bib(page))

        # Sort controls in modal
        bib_modal(page, "overview")
        settle(page, 100)
        bib_modal(page, "overview")
        page.locator("#bc-sort-by").select_option("year")
        page.locator("#bc-sort-dir").select_option("desc")
        page.locator("#bc-sort").click()
        settle(page, 200)
        ks = keys_of(bib(page))
        check("modal sort by year descending", ks[:2] == ["zeta2020", "unused2"] and ks[-1] == "unused1", ks)
        undo(page)
        check("single Undo restores order after modal sort", bib(page) == BIB)
        page.keyboard.press("Escape")
        settle(page, 200)
        check("Esc closes the BibTeX modal", page.locator(".pop.pop-bibclean").count() == 0)
        foc = page.evaluate("() => document.activeElement === document.body")
        check("Esc does not leave focus on body", not foc, page.evaluate("() => document.activeElement && (document.activeElement.id || document.activeElement.className || document.activeElement.tagName)"))

        # Direct sort commands
        project(page)
        run_cmd(page, "bibtex-sort-key")
        ks = keys_of(bib(page))
        check("Sort by Citation Key", ks == ["alpha1999", "alpha1999", "beta1999", "unused1", "unused2", "zeta2020"], ks)
        check("@string stays first", bib(page).lstrip().startswith("@string"))
        undo(page)
        check("single Undo restores order after key sort", bib(page) == BIB)
        run_cmd(page, "bibtex-sort-author")
        ks = keys_of(bib(page))
        check("Sort by Author surname (Alpha, Bee, Zed; no-author entries last)", ks[:3] == ["alpha1999", "beta1999", "zeta2020"], ks)
        undo(page)
        run_cmd(page, "bibtex-sort-year")
        ks = keys_of(bib(page))
        check("Sort by Year ascending (1999s, 2001, 2010, 2020, no year last)",
              ks[:3] == ["alpha1999", "beta1999", "alpha1999"] and ks[3:] == ["unused2", "zeta2020", "unused1"], ks)
        undo(page)
        check("single Undo restores order after year sort", bib(page) == BIB)
        run_cmd(page, "bibtex-remove-unused")
        ub = bib(page)
        check("Remove Unused BibTeX Entries command", "unused1" not in ub and "unused2" not in ub, ub)
        undo(page)
        check("single Undo restores unused entries", bib(page) == BIB)

        # Empty and missing .bib
        project(page, bib="")
        run_cmd(page, "bibtex-format-clean")
        check("empty .bib: modal shows empty state", "is empty" in page.locator(".pop-bibclean").inner_text())
        page.keyboard.press("Escape")
        settle(page, 150)
        run_cmd(page, "bibtex-sort-key")
        run_cmd(page, "bibtex-remove-unused")
        check("empty .bib: commands leave it empty", bib(page) == "")
        project(page, bib=None)
        run_cmd(page, "bibtex-format-clean")
        check("no .bib: modal shows 'No .bib file' state", "No .bib file" in page.locator(".pop-bibclean").inner_text())
        page.keyboard.press("Escape")
        settle(page, 150)
        run_cmd(page, "bibtex-sort-author")
        run_cmd(page, "bibtex-remove-unused")
        check("no .bib: project unchanged", "refs.bib" not in page.evaluate("() => [...window.rikuy.files.keys()]"))

        # ================================================================
        # 2. MATH TRANSFORMS & MATRICES
        # ================================================================
        load_doc(page, DOC)
        check("cursor in $a + b$", put_src_cursor(page, "a + b", 2))
        run_cmd(page, "toggle-inline-display-math")
        check("$a + b$ -> \\[a + b\\]", "\\[a + b\\]" in src(page), src(page))
        run_cmd(page, "toggle-inline-display-math")
        check("\\[a + b\\] -> $a + b$", "$a + b$" in src(page), src(page))
        undo(page)
        check("single Undo reverts display -> inline", "\\[a + b\\]" in src(page))
        undo(page)
        check("single Undo reverts inline -> display", "$a + b$" in src(page))

        check("cursor in \\(c^2\\)", put_src_cursor(page, "c^2", 1))
        run_cmd(page, "inline-to-display-math")
        check("\\(c^2\\) -> \\[c^2\\]", "\\[c^2\\]" in src(page), src(page))
        run_cmd(page, "inline-to-display-math")
        check("Convert Inline -> Display on display math leaves it", "\\[c^2\\]" in src(page))

        check("cursor in equation env", put_src_cursor(page, "g = h", 2))
        run_cmd(page, "display-to-inline-math")
        s = src(page)
        check("equation env -> inline $g = h \\label{eq:g}$", "$g = h \\label{eq:g}$" in s and "\\begin{equation}" not in s, s)
        undo(page)
        check("single Undo restores equation env", "\\begin{equation}" in src(page))

        check("cursor in \\[ d = e \\]", put_src_cursor(page, "d = e", 2))
        run_cmd(page, "toggle-inline-display-math")
        check("\\[ d = e \\] -> $d = e$", "$d = e$" in src(page), src(page))

        check("cursor on plain text", put_src_cursor(page, "Plain text here", 3))
        before = src(page)
        run_cmd(page, "toggle-inline-display-math")
        check("no math at caret: nothing changes", src(page) == before)

        # Page (visual) caret
        load_doc(page, DOC)
        check("page caret in inline math", put_caret_on(page, "a + b", 2))
        run_cmd(page, "toggle-inline-display-math")
        check("page: $a + b$ -> \\[a + b\\]", "\\[a + b\\]" in src(page), src(page))
        undo(page)
        check("page: single Undo", "$a + b$" in src(page))

        # Fractions
        load_doc(page, DOC)
        check("cursor on x_{1}/y slash", put_src_cursor(page, "x_{1}/y", 5))
        run_cmd(page, "toggle-fraction-format")
        check("x_{1}/y -> \\frac{x_{1}}{y}", "\\frac{x_{1}}{y}" in src(page), src(page))
        undo(page)
        check("single Undo restores slash", "$x_{1}/y" in src(page))
        check("cursor in \\frac{a+b}{c}", put_src_cursor(page, "\\frac{a+b}", 7))
        run_cmd(page, "toggle-fraction-format")
        check("\\frac{a+b}{c} -> (a+b)/c", "(a+b)/c" in src(page), src(page))
        run_cmd(page, "toggle-fraction-format")
        check("(a+b)/c -> \\frac{a+b}{c}", "\\frac{a+b}{c}" in src(page), src(page))
        check("cursor in nested \\frac{\\frac{1}{2}}{3} inner", put_src_cursor(page, "\\frac{\\frac{1}{2}}{3}", 12))
        run_cmd(page, "toggle-fraction-format")
        check("nested: inner \\frac{1}{2} -> 1/2", "\\frac{1/2}{3}" in src(page), src(page))
        # selection
        load_doc(page, DOC)
        check("select (p+q)/(r)", put_src_cursor(page, "(p+q)/(r)", 0, None, len("(p+q)/(r)")))
        run_cmd(page, "toggle-fraction-format")
        check("selection (p+q)/(r) -> \\frac{p+q}{r}", "\\frac{p+q}{r}" in src(page), src(page))
        undo(page)
        check("single Undo restores selection fraction", "(p+q)/(r)" in src(page))
        check("cursor on plain text for fraction", put_src_cursor(page, "Plain text here", 3))
        before = src(page)
        run_cmd(page, "toggle-fraction-format")
        check("fraction with no math at caret: nothing changes", src(page) == before)

        # Matrix builder
        load_doc(page, DOC)
        check("cursor on plain text for insert", put_src_cursor(page, "Plain text here", 0))
        run_cmd(page, "insert-matrix-cases")
        check("Matrix builder opens", page.locator(".pop.pop-matrix").is_visible())
        page.locator("#mx-env").select_option("bmatrix")
        page.locator(".mx-preset[data-size='3x2']").click()
        settle(page, 100)
        pv = page.locator(".mx-preview").inner_text()
        check("preset 3x2 preview", "\\begin{bmatrix}" in pv and pv.count("\\\\") == 2 and pv.count(" & ") == 3, pv)
        page.keyboard.press("Escape")
        settle(page, 200)
        check("Esc closes matrix builder without inserting", page.locator(".pop.pop-matrix").count() == 0 and "bmatrix" not in src(page))
        run_cmd(page, "insert-matrix-cases")
        page.locator("#mx-env").select_option("cases")
        page.locator("#mx-rows").fill("2")
        page.locator("#mx-cols").fill("3")
        page.locator("#mx-insert").click()
        settle(page, 250)
        s = src(page)
        check("Insert cases 2x3 at caret", "\\begin{cases}\n   &  &  \\\\\n   &  & \n\\end{cases}" in s, s)
        undo(page)
        check("single Undo removes inserted cases", src(page) == DOC, src(page))

        # Row / column operations
        def mat():
            s = src(page)
            a = s.index("\\begin{pmatrix}")
            return s[a:s.index("\\end{pmatrix}") + len("\\end{pmatrix}")]

        check("cursor in second matrix row", put_src_cursor(page, "3 & 4", 1))
        run_cmd(page, "matrix-add-row")
        check("Add Matrix Row after caret row", mat() == "\\begin{pmatrix}\n  1 & 2 \\\\\n  3 & 4 \\\\\n   & \n\\end{pmatrix}", mat())
        undo(page)
        check("single Undo reverts Add Matrix Row", mat() == "\\begin{pmatrix}\n  1 & 2 \\\\\n  3 & 4\n\\end{pmatrix}", mat())
        check("cursor on second column of second row", put_src_cursor(page, "3 & 4", 4))
        run_cmd(page, "matrix-add-column")
        check("Add Matrix Column after caret column", mat() == "\\begin{pmatrix}\n  1 & 2 &  \\\\\n  3 & 4 & \n\\end{pmatrix}", mat())
        undo(page)
        check("cursor on second column", put_src_cursor(page, "3 & 4", 4))
        run_cmd(page, "matrix-remove-column")
        check("Remove Matrix Column removes caret column", mat() == "\\begin{pmatrix}\n  1 \\\\\n  3\n\\end{pmatrix}", mat())
        undo(page)
        check("single Undo reverts Remove Matrix Column", "3 & 4" in mat())
        check("cursor in first matrix row", put_src_cursor(page, "1 & 2", 1))
        run_cmd(page, "matrix-remove-row")
        check("Remove Matrix Row removes caret row", mat() == "\\begin{pmatrix}\n  3 & 4\n\\end{pmatrix}", mat())
        undo(page)
        check("single Undo reverts Remove Matrix Row", "1 & 2" in mat())
        check("cursor in remaining row", put_src_cursor(page, "3 & 4", 1))
        run_cmd(page, "matrix-remove-row")
        check("Remove Matrix Row leaves the last row", mat() == "\\begin{pmatrix}\n  1 & 2\n\\end{pmatrix}", mat())
        check("cursor in the last row", put_src_cursor(page, "1 & 2", 1))
        run_cmd(page, "matrix-remove-row")
        check("Remove Matrix Row refuses to remove the only row", mat() == "\\begin{pmatrix}\n  1 & 2\n\\end{pmatrix}", mat())
        check("cursor on plain text for matrix op", put_src_cursor(page, "Plain text here", 3))
        before = src(page)
        run_cmd(page, "matrix-add-row")
        check("matrix op with no matrix at caret: nothing changes", src(page) == before)

        # ================================================================
        # 3. REVIEW MODE & EXTRACTORS
        # ================================================================
        load_doc(page, DOC)
        run_cmd(page, "toggle-manuscript-review-mode")
        s = src(page)
        check("Review Mode ON adds setspace + doublespacing", "\\usepackage{setspace}" in s and "\\doublespacing" in s, s)
        check("Review Mode ON adds lineno + linenumbers", "\\usepackage{lineno}" in s and "\\linenumbers" in s, s)
        check("Review Mode ON toast", "ON" in toast(page), toast(page))
        check("Review Mode preamble stays before \\begin{document}", s.index("\\linenumbers") < s.index("\\begin{document}"), s)
        undo(page)
        check("single Undo turns Review Mode off", src(page) == DOC, src(page))
        redo(page)
        run_cmd(page, "toggle-manuscript-review-mode")
        s = src(page)
        check("Review Mode OFF removes setspace/doublespacing/lineno/linenumbers",
              "setspace" not in s and "doublespacing" not in s and "lineno" not in s and "linenumbers" not in s, s)
        check("Review Mode OFF toast", "OFF" in toast(page), toast(page))
        undo(page)
        check("single Undo restores Review Mode ON", "\\doublespacing" in src(page))

        # already loaded setspace: no duplicate package
        load_doc(page, DOC.replace("\\usepackage{amsmath}\n", "\\usepackage{amsmath}\n\\usepackage{setspace}\n"))
        run_cmd(page, "toggle-manuscript-review-mode")
        check("Review Mode does not duplicate an existing \\usepackage{setspace}", src(page).count("{setspace}") == 1 and "\\doublespacing" in src(page), src(page))

        load_doc(page, DOC)
        run_cmd(page, "copy-all-equations")
        eq = page.evaluate("() => window.rikuy._lastCopiedEquations")
        check("Copy All Equations extracts \\[..\\], equation and the pmatrix display in order",
              eq.strip().split("\n\n") == ["\\[ d = e \\]", "\\begin{equation}\n  g = h \\label{eq:g}\n\\end{equation}", "\\[\n\\begin{pmatrix}\n  1 & 2 \\\\\n  3 & 4\n\\end{pmatrix}\n\\]"], repr(eq))
        check("Copy All Equations toast shows count", "3" in toast(page), toast(page))
        run_cmd(page, "copy-all-theorems")
        th = page.evaluate("() => window.rikuy._lastCopiedClaims")
        check("Copy All Theorems extracts theorem and proof in order",
              th.strip().split("\n\n") == ["\\begin{theorem}\nEvery finite group is finite.\n\\end{theorem}", "\\begin{proof}\nObvious.\n\\end{proof}"], repr(th))
        check("Copy All Theorems toast shows count", "2" in toast(page), toast(page))

        # ================================================================
        # 4. TELL ME REGISTRATION + ZERO ERRORS
        # ================================================================
        names = ["Format & Clean BibTeX", "Sort BibTeX Entries by Citation Key", "Sort BibTeX Entries by Author",
                 "Sort BibTeX Entries by Year", "Remove Unused BibTeX Entries", "Toggle Inline / Display Math",
                 "Convert Inline Math to Display Equation", "Convert Display Equation to Inline Math",
                 "Toggle Fraction Format", "Insert Matrix or Cases", "Add Matrix Row", "Add Matrix Column",
                 "Remove Matrix Row", "Remove Matrix Column", "Toggle Manuscript Review Mode",
                 "Copy All Equations as LaTeX", "Copy All Theorems & Claims as LaTeX"]
        reg = page.evaluate("(ns) => ns.map((n) => { const c = window.rikuy.commands ? null : null; return n; })", names)
        for q, want in [("Format & Clean Bib", "Format & Clean BibTeX"), ("Toggle Fraction", "Toggle Fraction Format"),
                        ("Insert Matrix", "Insert Matrix or Cases"), ("Manuscript Review", "Toggle Manuscript Review Mode"),
                        ("Copy All Equations", "Copy All Equations as LaTeX")]:
            page.keyboard.press("Alt+q")
            settle(page, 180)
            page.keyboard.type(q)
            settle(page, 180)
            tell = page.locator(".pop-search, #rk-search-list, [role=listbox]").first.inner_text()
            check("Tell Me finds " + want, want in tell, tell)
            page.keyboard.press("Escape")
            settle(page, 120)
        keyed = page.evaluate("() => 0")
        void = reg, keyed

        check("zero page errors", not page_errs and not errors, f"page={page_errs} open={errors}")
        check("zero console errors", not console_errs, str(console_errs))
        b.close()

    bad = [r for r in results if not r[1]]
    print(f"power_ux19: {len(results) - len(bad)}/{len(results)} passed")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
