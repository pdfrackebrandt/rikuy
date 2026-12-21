r"""Power-user UI/UX wave 12:
1. Quick Add BibTeX Entry Dialog (Ctrl+Alt+Shift+A): structured form, auto-suggested cite key,
   raw BibTeX paste with brace validation, duplicate key guard, references.bib creation fallback,
   existing .bib detection, Add & Insert \cite{key} (Undo-safe) & Add to Bibliography Only
2. Whole-Section Structural Refactoring:
   - Move Section Up / Down (Ctrl+Alt+Shift+ArrowUp / Ctrl+Alt+Shift+ArrowDown) from body caret
     moving heading + \label + body + equation + nested subsections in one atomic Undo step
   - Promote / Demote Section Level cascading to nested subsections with \section / \subparagraph bounds + Undo
3. Outline Section Word Counts Toggle (OFF by default, persisted in localStorage) & Copy Outline as Markdown
4. Tell Me (Alt+Q) & Keyboard Shortcuts Cheat Sheet (Ctrl+Alt+/) registration
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, src, load_doc
from playwright.sync_api import sync_playwright

DOC = (
    "\\documentclass{article}\n"
    "\\begin{document}\n\n"
    "\\section{Introduction}\\label{sec:intro}\n\n"
    "This opening paragraph explains the core economic motivation for our study.\n\n"
    "\\begin{equation}\n"
    "y_i = \\beta x_i + \\varepsilon_i\n"
    "\\end{equation}\n\n"
    "\\subsection{Background}\n\n"
    "Earlier papers established foundational empirical patterns across countries.\n\n"
    "\\section{Methods}\n\n"
    "We estimate causal effects using instrumental variables and panel data.\n\n"
    "\\section{Conclusion}\n\n"
    "Our findings summarize the main policy implications.\n\n"
    "\\end{document}\n"
)

DOC_WITH_BIB = (
    "\\documentclass{article}\n"
    "\\begin{document}\n\n"
    "\\section{Literature}\n\n"
    "Prior work discusses this topic here.\n\n"
    "\\bibliography{refs}\n\n"
    "\\end{document}\n"
)

REFS_BIB = (
    "@article{existing2020,\n"
    "  author  = {Doe, Alice},\n"
    "  title   = {Existing Paper},\n"
    "  journal = {Review of Economics},\n"
    "  year    = 2020\n"
    "}\n"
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


def fresh(page, files=None):
    load_doc(page, files or {'main.tex': DOC})
    page.evaluate("""(() => {
        try { localStorage.removeItem('rikuy.outlineWordCounts'); } catch (e) {}
        if (window.rikuy) window.rikuy._outlineWc = false;
    })()""")
    settle(page, 220)


with sync_playwright() as pw:
    browser, page, errs = open_page(pw)

    # ── 1. Quick Add BibTeX Entry Dialog (Ctrl+Alt+Shift+A) ─────────────────
    fresh(page)
    put(page, "for our study.", len("for our study"))
    key(page, "Control+Alt+Shift+A", 260)
    check("Ctrl+Alt+Shift+A opens Quick Add BibTeX dialog", page.locator(".pop-qb").is_visible())

    # Esc closes & restores focus to page
    key(page, "Escape", 200)
    check("Esc closes Quick Add BibTeX dialog", page.locator(".pop-qb").count() == 0)

    # Re-open and test Structured Form + auto-suggested cite key + references.bib creation + \cite{} insertion
    key(page, "Control+Alt+Shift+A", 260)
    page.fill("#qb-author", "Smith, Jane and Roe, John")
    page.fill("#qb-title", "The Causal Inference of Policies")
    page.fill("#qb-year", "2026")
    page.fill("#qb-venue", "Econometrica")
    page.fill("#qb-doi", "10.1234/ecta.2026")
    settle(page, 150)

    suggested = page.input_value("#qb-key")
    check("Auto-suggested cite key combines surname + year + title word", suggested == "smith2026causal", suggested)
    check("Default button label reflects cite key", "smith2026causal" in page.locator("#qb-add-cite").inner_text())

    # Click Add & Insert \cite{key}
    page.click("#qb-add-cite")
    settle(page, 280)
    check("Dialog closes after Add & Insert", page.locator(".pop-qb").count() == 0)
    tex_after = src(page)
    check("\\cite{smith2026causal} inserted at caret", "\\cite{smith2026causal}" in tex_after)
    ref_bib = page.evaluate("window.rikuy.src('references.bib') || ''")
    check("Created references.bib when no .bib existed", "@article{smith2026causal," in ref_bib and "Econometrica" in ref_bib and "10.1234/ecta.2026" in ref_bib, ref_bib[:200])

    # Single Undo reverts \cite{} insertion and references.bib creation
    key(page, "Control+z", 260)
    check("Single Undo removes inserted \\cite{smith2026causal}", "\\cite{smith2026causal}" not in src(page))
    check("Single Undo reverts newly created references.bib", not page.evaluate("window.rikuy.files.has('references.bib')"))

    # Test with existing refs.bib: duplicate key guard + Raw BibTeX Paste + Add to Bibliography Only
    fresh(page, {'main.tex': DOC_WITH_BIB, 'refs.bib': REFS_BIB})
    put(page, "topic here.", len("topic here"))
    key(page, "Control+Alt+Shift+A", 260)
    check("Detects existing refs.bib from \\bibliography{refs}", "refs.bib" in page.locator(".qb-sub").inner_text())

    # Duplicate key guard in Structured Form
    page.fill("#qb-author", "Doe, Alice")
    page.fill("#qb-title", "Duplicate Test")
    page.fill("#qb-key", "existing2020")
    page.click("#qb-add-only")
    settle(page, 180)
    check("Duplicate cite key blocked with inline error", page.locator("#qb-err").is_visible() and "Duplicate" in page.locator("#qb-err").inner_text())
    check("Dialog stays open on duplicate key error", page.locator(".pop-qb").is_visible())

    # Switch to Raw BibTeX Paste tab
    page.click("#qb-tab-raw")
    settle(page, 150)
    check("Raw BibTeX Paste tab activates textarea", page.locator("#qb-raw").is_visible())

    # Unbalanced braces validation
    page.fill("#qb-raw", "@book{knuth1984,\n  author = {Knuth, Donald},\n  title = {The TeXbook")
    settle(page, 150)
    check("Unbalanced braces flagged live", "Unbalanced" in page.locator("#qb-raw-info").inner_text())
    page.click("#qb-add-only")
    settle(page, 150)
    check("Unbalanced braces blocks submission", page.locator(".pop-qb").is_visible() and page.locator("#qb-err").is_visible())

    # Valid raw BibTeX paste + Add to Bibliography Only
    page.fill("#qb-raw", "@book{knuth1984,\n  author = {Knuth, Donald},\n  title  = {The TeXbook},\n  year   = 1984\n}")
    settle(page, 150)
    check("Valid raw BibTeX auto-extracts cite key", "knuth1984" in page.locator("#qb-raw-info").inner_text())
    page.click("#qb-add-only")
    settle(page, 260)
    check("Raw BibTeX added to refs.bib", "@book{knuth1984," in page.evaluate("window.rikuy.src('refs.bib')"))
    check("Add to Bibliography Only does NOT insert \\cite{}", "\\cite{knuth1984}" not in src(page))

    # ── 2. Whole-Section Structural Refactoring ─────────────────────────────
    fresh(page)
    # Put caret inside Section 1's BODY paragraph (NOT on the heading!)
    put(page, "economic motivation")
    orig_doc = src(page)

    # Move Section Down (Ctrl+Alt+Shift+ArrowDown)
    key(page, "Control+Alt+Shift+ArrowDown", 300)
    moved_down = src(page)
    i_methods = moved_down.find("\\section{Methods}")
    i_intro = moved_down.find("\\section{Introduction}")
    i_bg = moved_down.find("\\subsection{Background}")
    i_concl = moved_down.find("\\section{Conclusion}")
    check("Move Section Down from body caret moves whole section below Methods", 0 <= i_methods < i_intro < i_bg < i_concl, f"m={i_methods} i={i_intro} b={i_bg} c={i_concl}")
    check("Moved section keeps \\label{sec:intro} and equation", "\\label{sec:intro}" in moved_down[i_intro:i_concl] and "y_i = \\beta x_i" in moved_down[i_intro:i_concl])

    # Caret stayed on the moved section, so Move Section Up immediately moves it right back!
    key(page, "Control+Alt+Shift+ArrowUp", 300)
    back_up = src(page)
    check("Move Section Up moves whole section back above Methods (caret stayed on moved section)", back_up.find("\\section{Introduction}") < back_up.find("\\subsection{Background}") < back_up.find("\\section{Methods}"))

    # Single Undo reverts Move Section Up back to moved-down state, second Undo restores exact original document
    key(page, "Control+z", 260)
    check("Single Undo reverts Move Section Up", src(page).find("\\section{Methods}") < src(page).find("\\section{Introduction}"))
    key(page, "Control+z", 260)
    check("Second Undo restores exact original document", src(page) == orig_doc)
    key(page, "Control+y", 260)
    check("Redo re-applies Move Section Down", src(page).find("\\section{Methods}") < src(page).find("\\section{Introduction}"))

    # Demote Section Level from body caret cascades to nested \subsection
    fresh(page)
    put(page, "economic motivation")
    orig_doc2 = src(page)
    page.evaluate("window.rikuy.runCommand('demote-section-level')")
    settle(page, 260)
    demoted = src(page)
    check("Demote Section Level demotes \\section{Introduction} to \\subsection", "\\subsection{Introduction}" in demoted)
    check("Demote Section Level cascades \\subsection{Background} to \\subsubsection", "\\subsubsection{Background}" in demoted)
    check("Sibling \\section{Methods} stays untouched", "\\section{Methods}" in demoted)

    # Single Undo restores both headings
    key(page, "Control+z", 260)
    check("Single Undo restores original heading levels after Demote", src(page) == orig_doc2)

    # Demote again then Promote Section Level back
    page.evaluate("window.rikuy.runCommand('demote-section-level')")
    settle(page, 240)
    page.evaluate("window.rikuy.runCommand('promote-section-level')")
    settle(page, 240)
    promoted = src(page)
    check("Promote Section Level restores \\section{Introduction} and \\subsection{Background}", "\\section{Introduction}" in promoted and "\\subsection{Background}" in promoted)

    # Promote at \section bound in article is a clean no-op
    res_bound = page.evaluate("window.rikuy.runCommand('promote-section-level')")
    settle(page, 160)
    check("Promote stops cleanly at \\section bound in article", "\\section{Introduction}" in src(page) and "\\chapter{Introduction}" not in src(page))

    # ── 3. Outline Section Word Counts Toggle & Copy Outline as Markdown ────
    fresh(page)
    page.evaluate("window.rikuy.toggleNav(true, 'outline')")
    settle(page, 260)
    check("Outline word counts are OFF by default (0 .nav-wc elements)", page.locator("#nv-view .nav-wc").count() == 0)

    # Toggle ON via the Outline pane button
    page.click("#nv-wc-tog")
    settle(page, 240)
    wc_els = page.locator("#nv-view .nav-wc")
    check("Outline word counts toggle ON renders .nav-wc pills for every heading", wc_els.count() == 4, wc_els.count())
    wc_texts = page.evaluate("[...document.querySelectorAll('#nv-view .nav-wc')].map(e => e.textContent)")
    wc_nums = [int(t.rstrip('w')) for t in wc_texts]
    check("Parent section word count includes nested child subsection words", wc_nums[0] > wc_nums[1] > 0, wc_texts)
    check("Word counts preference persisted in localStorage", page.evaluate("localStorage.getItem('rikuy.outlineWordCounts')") == "1")

    # Copy Document Outline (Markdown) with Word Counts ON
    page.evaluate("window.rikuy.runCommand('copy-outline-markdown')")
    settle(page, 200)
    md_on = page.evaluate("window.rikuy._lastOutlineMarkdown")
    check("Markdown outline includes # and ## hierarchy and word counts when ON",
          "# Introduction (" in md_on and "## Background (" in md_on and "# Methods (" in md_on, md_on)
    check("Copy Outline shows confirmation toast", "Copied outline" in (page.locator("#toast").inner_text() if page.locator("#toast").count() else ""))

    # Toggle OFF via command and verify clean DOM & Markdown without word counts
    page.evaluate("window.rikuy.runCommand('toggle-outline-word-counts')")
    settle(page, 220)
    check("Outline word counts toggle OFF removes all .nav-wc pills", page.locator("#nv-view .nav-wc").count() == 0)
    page.evaluate("window.rikuy.runCommand('copy-outline-markdown')")
    settle(page, 180)
    md_off = page.evaluate("window.rikuy._lastOutlineMarkdown")
    check("Markdown outline omits word counts when toggle is OFF",
          md_off == "# Introduction\n## Background\n# Methods\n# Conclusion", repr(md_off))

    # ── 4. Tell Me & Keyboard Shortcuts Cheat Sheet Registration ────────────
    key(page, "Control+Alt+/", 260)
    check("Shortcuts Cheat Sheet opens", page.locator(".pop-ks").is_visible())
    page.fill("#ks-q", "Quick Add BibTeX")
    settle(page, 160)
    check("Quick Add BibTeX Entry appears in Shortcuts Cheat Sheet", "Quick Add BibTeX Entry" in page.locator("#ks-body").inner_text())
    page.fill("#ks-q", "Move Section")
    settle(page, 160)
    ks_sec = page.locator("#ks-body").inner_text()
    check("Move Section Up & Down appear in Shortcuts Cheat Sheet", "Move Section Up" in ks_sec and "Move Section Down" in ks_sec)
    key(page, "Escape", 180)

    # Tell Me (Alt+Q) finds all Wave 12 commands
    key(page, "Alt+q", 200)
    page.keyboard.type("Demote Section")
    settle(page, 200)
    check("Demote Section Level found in Tell Me", page.evaluate("document.body.textContent.includes('Demote Section Level')"))
    key(page, "Escape", 160)

    key(page, "Alt+q", 200)
    page.keyboard.type("Copy Document Outline")
    settle(page, 200)
    check("Copy Document Outline (Markdown) found in Tell Me", page.evaluate("document.body.textContent.includes('Copy Document Outline (Markdown)')"))
    key(page, "Escape", 160)

    check("Zero console/page errors", len(errs) == 0, errs[:5])
    browser.close()

bad = [r for r in results if not r[1]]
print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
sys.exit(1 if bad else 0)
