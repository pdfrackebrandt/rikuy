r"""Power-user UI/UX wave 13:
1. Smart Rename Symbol (Ctrl+Alt+Shift+R, Tell Me, context menu):
   - Renames \label / \ref / \eqref / comma-separated \cref across multiple .tex files,
     skipping % comments and partial-word substrings, with collision/syntax validation,
     single-step Undo/Redo, and Esc caret restore.
   - Renames \cite / \citep + .bib @article{key, across .tex and .bib in one Undo step.
   - Renames \newcommand{\myvec} definition and usages without touching \myvector or comments.
2. Quick Preamble & Package Manager (Ctrl+Alt+K, Tell Me):
   - Lists active and commented \usepackage lines.
   - Adds curated and custom packages with duplicate guard, Comment/Uncomment, Remove,
     single-step Undo, and Jump to Preamble in Source.
3. Academic Table & Equation Power Transforms:
   - Convert Table to Booktabs (\toprule/\midrule/\bottomrule, strip | bars, auto \usepackage{booktabs})
     in one atomic Undo step.
   - Transpose Table (2x3 -> 3x2, spec updated, rejects \multicolumn) in one Undo step.
   - Convert Display Equation Environment searchable mini-picker (equation -> align preserving \label,
     and -> \[ ... \]) in one Undo step.
4. Tell Me & Keyboard Shortcuts Cheat Sheet registration; zero console/page errors.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, src, load_doc
from playwright.sync_api import sync_playwright

RENAME_DOC = (
    "\\documentclass{article}\n"
    "\\usepackage{amsmath}\n"
    "% \\usepackage{microtype}\n"
    "\\newcommand{\\myvec}[1]{\\mathbf{#1}}\n"
    "\\newcommand{\\myvector}[1]{\\vec{#1}}\n"
    "\\begin{document}\n\n"
    "\\section{Model}\\label{sec:model}\n\n"
    "See Eq.~\\eqref{eq:one}, \\ref{eq:one}, \\cref{eq:one,eq:other}, and \\ref{eq:one2}.\n"
    "% Commented ref \\ref{eq:one} and \\cite{smith2020} and \\myvec{z}\n"
    "Citation \\cite{smith2020} and \\citep{smith2020,jones2021}.\n"
    "Vector $\\myvec{x} + \\myvector{y}$ here.\n\n"
    "\\begin{equation}\\label{eq:one}\n"
    "E = m c^2\n"
    "\\end{equation}\n\n"
    "\\begin{equation}\\label{eq:other}\n"
    "a^2 + b^2 = c^2\n"
    "\\end{equation}\n\n"
    "\\begin{equation}\\label{eq:one2}\n"
    "x = 0\n"
    "\\end{equation}\n\n"
    "\\end{document}\n"
)

SEC2_DOC = (
    "\\section{Appendix}\n"
    "Recall \\ref{eq:one} and \\cite{smith2020} with $\\myvec{w}$.\n"
    "% Comment in sec2: \\ref{eq:one}\n"
)

BIB_DOC = (
    "% Comment @article{smith2020, title={Ignore}}\n"
    "@article{smith2020,\n"
    "  author = {Smith, A.},\n"
    "  title = {A Great Paper},\n"
    "  year = {2020}\n"
    "}\n"
    "@book{jones2021,\n"
    "  author = {Jones, B.},\n"
    "  title = {Another Work},\n"
    "  year = {2021}\n"
    "}\n"
)

TABLE_DOC = (
    "\\documentclass{article}\n"
    "\\begin{document}\n\n"
    "\\begin{tabular}{|l|c|r|}\n"
    "\\hline\n"
    "Model & Accuracy & Loss \\\\\n"
    "\\hline\n"
    "Base & 0.85 & 0.42 \\\\\n"
    "\\hline\n"
    "Ours & 0.94 & 0.18 \\\\\n"
    "\\hline\n"
    "\\end{tabular}\n\n"
    "\\end{document}\n"
)

TRANSPOSE_DOC = (
    "\\documentclass{article}\n"
    "\\usepackage{booktabs}\n"
    "\\begin{document}\n\n"
    "\\begin{tabular}{lcr}\n"
    "\\toprule\n"
    "A & B & C \\\\\n"
    "\\midrule\n"
    "1 & 2 & 3 \\\\\n"
    "\\bottomrule\n"
    "\\end{tabular}\n\n"
    "\\end{document}\n"
)

MULTICOL_DOC = (
    "\\documentclass{article}\n"
    "\\begin{document}\n\n"
    "\\begin{tabular}{ll}\n"
    "\\multicolumn{2}{c}{Header} \\\\\n"
    "x & y \\\\\n"
    "\\end{tabular}\n\n"
    "\\end{document}\n"
)

EQ_DOC = (
    "\\documentclass{article}\n"
    "\\begin{document}\n\n"
    "Before equation.\n\n"
    "\\begin{equation}\\label{eq:energy}\n"
    "E = m c^2\n"
    "\\end{equation}\n\n"
    "After equation.\n\n"
    "\\end{document}\n"
)


def put_caret_on(page, needle, offset=0):
    ok = page.evaluate("""([needle, off]) => {
      const f = rikuy.main, t = rikuy.src(f);
      const i = t.indexOf(needle);
      if (i < 0) return false;
      rikuy.restoreCaret({ f, p: i + off, bias: 1 }, true);
      return true;
    }""", [needle, offset])
    settle(page, 120)
    return ok


def run_cmd(page, cmd_id):
    page.evaluate("(id) => rikuy.runCommand(id)", cmd_id)
    settle(page, 180)


def main():
    with sync_playwright() as p:
        b, page, errors = open_page(p)
        page_errs = []
        console_errs = []
        page.on("pageerror", lambda e: page_errs.append(str(e)))
        page.on("console", lambda m: console_errs.append(m.text) if m.type == "error" else None)

        # ================================================================
        # 1. SMART RENAME SYMBOL (Label, Citation + .bib, Macro)
        # ================================================================
        load_doc(page, RENAME_DOC)
        page.evaluate("""([sec2, bib]) => {
          rikuy.files.set('sec2.tex', sec2);
          rikuy.files.set('refs.bib', bib);
        }""", [SEC2_DOC, BIB_DOC])
        settle(page, 150)

        # 1a. Label rename via Ctrl+Alt+Shift+R + validation + collision + Esc restore
        check("caret on \\eqref{eq:one}", put_caret_on(page, "\\eqref{eq:one}", 8))
        orig_pos = page.evaluate("() => rikuy.caretNow()?.a")
        page.keyboard.press("Control+Alt+Shift+R")
        settle(page, 180)
        check("rename popover opens", page.locator(".pop.pop-rename").is_visible())
        check("rename popover shows Label badge", page.locator(".pop-rename .ren-kind").inner_text() == "Label")
        count_txt = page.locator(".pop-rename .ren-count").inner_text()
        check("rename popover counts 5 matches in 2 files", "5 matches in 2 files" in count_txt, count_txt)

        # Invalid name check
        inp = page.locator("#pop-rename-inp")
        inp.fill("bad label")
        settle(page, 80)
        check("invalid label shows error and disables Rename", page.locator(".ren-status.err").is_visible() and page.locator(".ren-btn").is_disabled())

        # Collision warning check
        inp.fill("eq:other")
        settle(page, 80)
        check("collision with existing label shows warning", page.locator(".ren-status.warn").is_visible() and "already exists" in page.locator(".ren-status").inner_text())

        # Esc closes and restores caret
        page.keyboard.press("Escape")
        settle(page, 120)
        check("Esc closes rename popover", page.locator(".pop.pop-rename").count() == 0)
        after_esc = page.evaluate("() => rikuy.caretNow()?.a")
        check("Esc restores caret position", after_esc == orig_pos, f"{after_esc} vs {orig_pos}")

        # Now actually rename eq:one -> eq:einstein
        page.keyboard.press("Control+Alt+Shift+R")
        settle(page, 150)
        page.locator("#pop-rename-inp").fill("eq:einstein")
        page.keyboard.press("Enter")
        settle(page, 200)

        t_main = src(page)
        t_sec2 = page.evaluate("() => rikuy.files.get('sec2.tex')")
        check("label renamed in \\label", "\\label{eq:einstein}" in t_main)
        check("label renamed in \\eqref and \\ref", "\\eqref{eq:einstein}" in t_main and "\\ref{eq:einstein}" in t_main)
        check("label renamed in comma-separated \\cref without touching eq:other", "\\cref{eq:einstein,eq:other}" in t_main)
        check("partial substring eq:one2 untouched", "\\ref{eq:one2}" in t_main and "\\label{eq:one2}" in t_main)
        check("commented \\ref{eq:one} untouched in main", "% Commented ref \\ref{eq:one}" in t_main)
        check("label renamed in sec2.tex and comment untouched", "Recall \\ref{eq:einstein}" in t_sec2 and "% Comment in sec2: \\ref{eq:one}" in t_sec2)

        # Single-step Undo reverts both main and sec2.tex
        page.keyboard.press("Control+z")
        settle(page, 200)
        t_main_u = src(page)
        t_sec2_u = page.evaluate("() => rikuy.files.get('sec2.tex')")
        check("single Undo reverts label rename in main.tex", "\\label{eq:one}" in t_main_u and "eq:einstein" not in t_main_u)
        check("single Undo reverts label rename in sec2.tex", "Recall \\ref{eq:one}" in t_sec2_u)

        # Redo reapplies
        page.keyboard.press("Control+y")
        settle(page, 200)
        check("Redo reapplies label rename", "\\label{eq:einstein}" in src(page))
        page.keyboard.press("Control+z")
        settle(page, 150)

        # 1b. Citation rename across .tex and .bib
        check("caret on \\cite{smith2020}", put_caret_on(page, "Citation \\cite{smith2020}", 15))
        page.keyboard.press("Control+Alt+Shift+R")
        settle(page, 180)
        check("citation rename shows Citation badge", page.locator(".pop-rename .ren-kind").inner_text() == "Citation")
        c_cnt = page.locator(".pop-rename .ren-count").inner_text()
        check("citation counts 4 matches in 3 files", "4 matches in 3 files" in c_cnt, c_cnt)
        page.locator("#pop-rename-inp").fill("smith2020b")
        page.keyboard.press("Enter")
        settle(page, 200)

        t_main = src(page)
        t_sec2 = page.evaluate("() => rikuy.files.get('sec2.tex')")
        t_bib = page.evaluate("() => rikuy.files.get('refs.bib')")
        check("cite renamed in main.tex (\\cite and \\citep)", "\\cite{smith2020b}" in t_main and "\\citep{smith2020b,jones2021}" in t_main)
        check("commented \\cite{smith2020} untouched", "and \\cite{smith2020} and" in t_main)
        check("cite renamed in sec2.tex", "\\cite{smith2020b}" in t_sec2)
        check("cite renamed in refs.bib and comment untouched", "@article{smith2020b," in t_bib and "% Comment @article{smith2020," in t_bib and "@book{jones2021," in t_bib)

        # Single-step Undo reverts .tex + .bib
        page.keyboard.press("Control+z")
        settle(page, 200)
        check("single Undo reverts citation rename in main and refs.bib",
              "\\cite{smith2020}" in src(page) and "@article{smith2020," in page.evaluate("() => rikuy.files.get('refs.bib')"))

        # 1c. Macro rename across .tex files (skipping \myvector and comments)
        check("caret on \\myvec{x}", put_caret_on(page, "\\myvec{x}", 2))
        page.keyboard.press("Control+Alt+Shift+R")
        settle(page, 180)
        check("macro rename shows Macro badge", page.locator(".pop-rename .ren-kind").inner_text() == "Macro")
        m_cnt = page.locator(".pop-rename .ren-count").inner_text()
        check("macro counts 3 matches in 2 files", "3 matches in 2 files" in m_cnt, m_cnt)
        page.locator("#pop-rename-inp").fill("bvec")
        page.keyboard.press("Enter")
        settle(page, 200)

        t_main = src(page)
        t_sec2 = page.evaluate("() => rikuy.files.get('sec2.tex')")
        check("macro definition and usage renamed in main.tex", "\\newcommand{\\bvec}" in t_main and "$\\bvec{x}" in t_main)
        check("partial-word macro \\myvector untouched", "\\newcommand{\\myvector}" in t_main and "\\myvector{y}" in t_main)
        check("commented \\myvec untouched", "and \\myvec{z}" in t_main)
        check("macro usage renamed in sec2.tex", "$\\bvec{w}$" in t_sec2)

        page.keyboard.press("Control+z")
        settle(page, 200)
        check("single Undo reverts macro rename", "\\newcommand{\\myvec}" in src(page) and "$\\myvec{w}$" in page.evaluate("() => rikuy.files.get('sec2.tex')"))

        # ================================================================
        # 2. QUICK PREAMBLE & PACKAGE MANAGER (Ctrl+Alt+K)
        # ================================================================
        check("caret in prose before package manager", put_caret_on(page, "Vector", 2))
        pkg_orig = page.evaluate("() => rikuy.caretNow()?.a")
        page.keyboard.press("Control+Alt+K")
        settle(page, 180)
        check("package manager popover opens", page.locator(".pop.pop-pkgmgr").is_visible())
        loaded_names = page.evaluate("() => [...document.querySelectorAll('.pkg-loaded-row')].map(r => [r.dataset.pkg, r.classList.contains('is-commented')])")
        check("lists active amsmath and commented microtype",
              ["amsmath", False] in loaded_names and ["microtype", True] in loaded_names, str(loaded_names))

        # Add curated package siunitx via search + Enter
        page.locator("#pop-pkg-q").fill("siunitx")
        settle(page, 100)
        page.keyboard.press("Enter")
        settle(page, 200)
        check("adding siunitx inserts \\usepackage{siunitx}", "\\usepackage{siunitx}" in src(page))

        # Duplicate guard: pressing Enter again does NOT insert a second \usepackage{siunitx}
        page.keyboard.press("Enter")
        settle(page, 150)
        check("duplicate guard prevents duplicate \\usepackage{siunitx}", src(page).count("\\usepackage{siunitx}") == 1)

        # Add custom package todonotes
        page.locator("#pop-pkg-q").fill("todonotes")
        settle(page, 100)
        page.keyboard.press("Enter")
        settle(page, 200)
        check("custom package todonotes inserted", "\\usepackage{todonotes}" in src(page))

        # Clear filter and test Comment / Uncomment / Remove
        page.locator("#pop-pkg-q").fill("")
        settle(page, 100)
        page.locator('.pkg-loaded-row[data-pkg="siunitx"] button[data-action="comment"]').click()
        settle(page, 180)
        check("Comment action comments out siunitx", "% \\usepackage{siunitx}" in src(page))

        page.locator('.pkg-loaded-row[data-pkg="microtype"] button[data-action="uncomment"]').click()
        settle(page, 180)
        check("Uncomment action uncomments microtype", "\n\\usepackage{microtype}\n" in src(page))

        page.locator('.pkg-loaded-row[data-pkg="todonotes"] button[data-action="remove"]').click()
        settle(page, 180)
        check("Remove action deletes todonotes", "todonotes" not in src(page))

        # Close with Esc and verify single-step Undo restores todonotes
        page.keyboard.press("Escape")
        settle(page, 150)
        check("Esc closes package manager", page.locator(".pop.pop-pkgmgr").count() == 0)
        page.keyboard.press("Control+z")
        settle(page, 180)
        check("Undo restores removed todonotes package", "\\usepackage{todonotes}" in src(page))

        # Jump to Preamble in Source
        page.keyboard.press("Control+Alt+K")
        settle(page, 150)
        page.locator(".pkg-jump").click()
        settle(page, 250)
        check("Jump to Preamble opens source pane", page.evaluate("() => document.body.classList.contains('src-on')"))
        # Close source pane cleanly
        page.evaluate("() => rikuy.toggleSource(false)")
        settle(page, 150)

        # ================================================================
        # 3. ACADEMIC TABLE & EQUATION POWER TRANSFORMS
        # ================================================================

        # 3a. Convert Table to Booktabs (+ auto \usepackage{booktabs} in 1 Undo step)
        load_doc(page, TABLE_DOC)
        check("caret in tabular cell", put_caret_on(page, "Accuracy", 2))
        run_cmd(page, "table-to-booktabs")
        t_bt = src(page)
        check("Booktabs strips vertical bars from spec", "\\begin{tabular}{lcr}" in t_bt, t_bt)
        check("Booktabs inserts \\toprule, \\midrule, \\bottomrule",
              "\\toprule" in t_bt and "\\midrule" in t_bt and "\\bottomrule" in t_bt, t_bt)
        check("Booktabs removes plain \\hline rules", "\\hline" not in t_bt, t_bt)
        check("Booktabs auto-inserts \\usepackage{booktabs}", "\\usepackage{booktabs}" in t_bt, t_bt)

        # Single atomic Undo reverts BOTH table and \usepackage{booktabs}
        page.keyboard.press("Control+z")
        settle(page, 200)
        t_bt_u = src(page)
        check("single Undo reverts Booktabs table and preamble package",
              "\\begin{tabular}{|l|c|r|}" in t_bt_u and "\\usepackage{booktabs}" not in t_bt_u and "\\toprule" not in t_bt_u, t_bt_u)

        # 3b. Transpose Table (2x3 -> 3x2) + reject \multicolumn
        load_doc(page, TRANSPOSE_DOC)
        check("caret in 2x3 table", put_caret_on(page, "B & C", 0))
        run_cmd(page, "table-transpose")
        t_tr = src(page)
        check("Transpose updates column spec to 2 cols", "\\begin{tabular}{lr}" in t_tr, t_tr)
        check("Transpose swaps rows and columns (A & 1, B & 2, C & 3)",
              "A & 1 \\\\" in t_tr and "B & 2 \\\\" in t_tr and "C & 3 \\\\" in t_tr, t_tr)
        check("Transpose preserves booktabs rules", "\\toprule" in t_tr and "\\midrule" in t_tr and "\\bottomrule" in t_tr)

        page.keyboard.press("Control+z")
        settle(page, 200)
        check("single Undo reverts Transpose Table", "A & B & C \\\\" in src(page) and "\\begin{tabular}{lcr}" in src(page))

        # Reject \multicolumn cleanly
        load_doc(page, MULTICOL_DOC)
        check("caret in multicolumn table", put_caret_on(page, "x & y", 0))
        before_mc = src(page)
        run_cmd(page, "table-transpose")
        check("Transpose refuses \\multicolumn without corrupting table", src(page) == before_mc)

        # 3c. Convert Display Equation Environment (equation -> align preserving \label, then -> \[ ... \])
        load_doc(page, EQ_DOC)
        check("caret inside display equation", put_caret_on(page, "E = m c^2", 2))
        run_cmd(page, "convert-equation-env")
        check("equation env picker opens", page.locator(".pop.pop-eqpick").is_visible())
        page.locator("#pop-eqpick-q").fill("align")
        settle(page, 100)
        page.keyboard.press("Enter")
        settle(page, 200)
        t_eq = src(page)
        check("converted equation to align", "\\begin{align}" in t_eq and "\\end{align}" in t_eq, t_eq)
        check("preserved \\label{eq:energy}", "\\label{eq:energy}" in t_eq, t_eq)
        check("auto-added \\usepackage{amsmath}", "\\usepackage{amsmath}" in t_eq, t_eq)

        # Single atomic Undo reverts back to equation and removes amsmath
        page.keyboard.press("Control+z")
        settle(page, 200)
        t_eq_u = src(page)
        check("single Undo reverts equation env conversion", "\\begin{equation}" in t_eq_u and "\\usepackage{amsmath}" not in t_eq_u, t_eq_u)

        # Convert to \[ ... \]
        check("caret beside display equation", put_caret_on(page, "E = m c^2", 0))
        run_cmd(page, "convert-equation-env")
        page.locator(".eqp-item", has_text="Unnumbered display math brackets").click()
        settle(page, 200)
        check("converted equation to \\[ ... \\]", "\\[" in src(page) and "\\]" in src(page), src(page))

        # ================================================================
        # 4. TELL ME & CHEAT SHEET REGISTRATION + ZERO ERRORS
        # ================================================================
        page.keyboard.press("Control+Alt+/")
        settle(page, 200)
        sheet_txt = page.locator(".pop-ks").inner_text()
        check("Cheat Sheet lists Rename Symbol", "Rename Symbol" in sheet_txt)
        check("Cheat Sheet lists Preamble & Package Manager", "Preamble & Package Manager" in sheet_txt)
        page.keyboard.press("Escape")
        settle(page, 120)

        # Tell Me search check
        page.keyboard.press("Alt+q")
        settle(page, 180)
        page.keyboard.type("Booktabs")
        settle(page, 150)
        tell_txt = page.locator(".pop-search, #rk-search-list, [role=listbox]").first.inner_text()
        check("Tell Me finds Convert Table to Booktabs", "Booktabs" in tell_txt, tell_txt)
        page.keyboard.press("Escape")
        settle(page, 120)

        check("zero page errors", not page_errs and not errors, f"page={page_errs} open={errors}")
        check("zero console errors", not console_errs, str(console_errs))
        b.close()

    bad = [r for r in results if not r[0]]
    print(f'power_ux13: {len(results) - len(bad)}/{len(results)} passed')
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
