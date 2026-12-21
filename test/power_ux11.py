r"""Power-user UI/UX wave 11 (docs/handoff/POWER-USER.md):
1. Reference & Citation Integrity Inspector (Ctrl+Alt+Shift+I):
   - Detects undefined \ref, duplicate \label, missing \cite, unused \label across .tex/.bib/\bibitem,
     while ignoring % comments and verbatim blocks.
   - Category filter pills (All, Errors, Unused), live search, ArrowUp/Down + Enter jump (with Go Back
     jump history), Esc restores caret, and clean empty state when 0 issues exist.
2. Wrap Selection Picker (Alt+Shift+W) & Toggle Inline Math (Ctrl+Alt+Shift+E):
   - Wraps selection or word under caret in LaTeX commands/delimiters or custom \command / \begin{env},
     each in a single atomic Undo step; Esc cancels and restores caret/selection.
   - Toggle Inline Math wraps and cleanly unwraps $...$ in one atomic Undo step.
3. Zen / Focus Mode (Ctrl+Alt+Shift+Z) & Typewriter Scrolling Toggle:
   - Toggles body.zen-mode hiding ribbon/sidebars/status bar with floating #zen-exit pill rendered
     only while active (zero DOM difference when off); Ctrl+Alt+Shift+Z or pill exits cleanly.
   - Typewriter Scrolling toggles via command registry / Tell Me and persists in localStorage.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, open_page, check, results, src, load_doc
from playwright.sync_api import sync_playwright

DIRTY_DOC = (
    "\\documentclass{article}\n"
    "\\usepackage{amsmath}\n"
    "\\begin{document}\n\n"
    "\\section{Introduction}\\label{sec:intro}\n\n"
    "See Section~\\ref{sec:intro}, Eq.~\\eqref{eq:dup}, and missing Section~\\ref{sec:missing}.\n"
    "Valid cite~\\cite{smith2020} and missing cite~\\cite{ghost2026}.\n"
    "% Commented ref \\ref{ignored_comment} and \\cite{ignored_cite}\n"
    "\\begin{verbatim}\n"
    "\\ref{ignored_verb} \\cite{ignored_verb_cite}\n"
    "\\end{verbatim}\n\n"
    "\\section{Method}\\label{sec:orphan}\n\n"
    "First eq:\n"
    "\\begin{equation}\\label{eq:dup}\n"
    "x = 1\n"
    "\\end{equation}\n\n"
    "Second eq with duplicate label:\n"
    "\\begin{equation}\\label{eq:dup}\n"
    "y = 2\n"
    "\\end{equation}\n\n"
    "Plain prose word alpha and phrase hello world for wrapping tests.\n\n"
    "\\end{document}\n"
)

CLEAN_DOC = (
    "\\documentclass{article}\n"
    "\\begin{document}\n"
    "\\section{Intro}\\label{sec:ok}\n"
    "See Section~\\ref{sec:ok} and \\cite{smith2020}.\n"
    "\\begin{thebibliography}{9}\n"
    "\\bibitem{smith2020} A. Smith, Test, 2020.\n"
    "\\end{thebibliography}\n"
    "\\end{document}\n"
)

BIB_FILE = "@article{smith2020, author={Smith, A.}, title={A Study}, year={2020}}\n"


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


def select_span(page, needle):
    ok = page.evaluate("""(needle) => {
      const f = rikuy.main, t = rikuy.src(f);
      const i = t.indexOf(needle);
      if (i < 0) return false;
      rikuy.restoreCaret({ f, selA: i, selB: i + needle.length }, true);
      return true;
    }""", needle)
    settle(page, 120)
    return ok


def main():
    with sync_playwright() as p:
        b, page, errors = open_page(p)
        page_errs = []
        console_errs = []
        page.on("pageerror", lambda e: page_errs.append(str(e)))
        page.on("console", lambda m: console_errs.append(m.text) if m.type == "error" else None)
        load_doc(page, DIRTY_DOC)
        # Add a .bib file so smith2020 is valid while ghost2026 is missing
        page.evaluate("""(bib) => { rikuy.files.set('refs.bib', bib); }""", BIB_FILE)
        settle(page, 150)

        # ---- 1. Reference & Citation Integrity Inspector (Ctrl+Alt+Shift+I) ----
        check("put caret near intro for inspector", put_caret_on(page, "Plain prose", 2))
        orig_pos = page.evaluate("() => rikuy.caretNow()?.a")

        page.keyboard.press("Control+Alt+Shift+I")
        settle(page, 200)
        check("inspector popover opens", page.locator(".pop.pop-ri").is_visible())

        items = page.evaluate("""() => [...document.querySelectorAll('.ri-item')].map(el => ({
          kind: el.dataset.kind, key: el.dataset.key
        }))""")
        kinds_keys = {(x["kind"], x["key"]) for x in items}
        check("detects undefined \\ref{sec:missing}", ("undefined-ref", "sec:missing") in kinds_keys, str(items))
        check("detects duplicate \\label{eq:dup}", ("duplicate-label", "eq:dup") in kinds_keys, str(items))
        check("detects missing \\cite{ghost2026}", ("missing-cite", "ghost2026") in kinds_keys, str(items))
        check("detects unused \\label{sec:orphan}", ("unused-label", "sec:orphan") in kinds_keys, str(items))
        check("ignores valid ref, valid cite, commented & verbatim refs",
              all(k not in {x["key"] for x in items} for k in ("sec:intro", "smith2020", "ignored_comment", "ignored_cite", "ignored_verb", "ignored_verb_cite")),
              str(items))
        check("exact 4 issues reported", len(items) == 4, str(items))

        # Category filter pills
        pill_texts = page.evaluate("() => [...document.querySelectorAll('.ri-pill')].map(b => b.textContent)")
        check("pills show exact counts", pill_texts == ["All (4)", "Errors (3)", "Unused (1)"], str(pill_texts))

        page.locator('.ri-pill[data-filter="error"]').click()
        settle(page, 100)
        err_count = page.locator(".ri-item").count()
        check("Errors pill filters to 3", err_count == 3, str(err_count))

        page.locator('.ri-pill[data-filter="unused"]').click()
        settle(page, 100)
        unused_count = page.locator(".ri-item").count()
        check("Unused pill filters to 1", unused_count == 1, str(unused_count))

        page.locator('.ri-pill[data-filter="all"]').click()
        settle(page, 100)

        # Esc closes and restores exact caret
        page.keyboard.press("Escape")
        settle(page, 150)
        check("Esc closes inspector", page.locator(".pop.pop-ri").count() == 0)
        after_esc_pos = page.evaluate("() => rikuy.caretNow()?.a")
        check("Esc restores exact caret", after_esc_pos == orig_pos, f"{after_esc_pos} vs {orig_pos}")

        # Re-open, filter for ghost2026, Enter jumps & records jump history
        page.keyboard.press("Control+Alt+Shift+I")
        settle(page, 150)
        page.locator("#pop-ri-q").fill("ghost2026")
        settle(page, 100)
        check("search narrows to 1 item", page.locator(".ri-item").count() == 1)
        page.keyboard.press("Enter")
        settle(page, 200)
        check("Enter closes inspector", page.locator(".pop.pop-ri").count() == 0)
        jumped_pos = page.evaluate("() => rikuy.caretNow()?.a")
        ghost_idx = page.evaluate("() => rikuy.src(rikuy.main).indexOf('\\cite{ghost2026}')")
        check("Enter jumps to offending \\cite{ghost2026}", abs(jumped_pos - ghost_idx) < 30, f"{jumped_pos} vs {ghost_idx}")

        # Go Back returns to pre-jump location via jumpHistory
        back_len = page.evaluate("() => rikuy.jumpHistory?.back?.length || 0")
        check("jump history recorded before inspector jump", back_len >= 1, str(back_len))
        page.keyboard.press("Control+Alt+ArrowLeft")
        settle(page, 200)
        back_pos = page.evaluate("() => rikuy.caretNow()?.a")
        check("Ctrl+Alt+Left returns to pre-jump caret", abs(back_pos - orig_pos) <= 4, f"{back_pos} vs {orig_pos}")

        # Clean document empty state
        load_doc(page, CLEAN_DOC)
        settle(page, 150)
        page.keyboard.press("Control+Alt+Shift+I")
        settle(page, 150)
        empty_txt = page.locator(".ri-empty").text_content()
        check("clean document shows empty state", "All references and citations look clean" in (empty_txt or ""), str(empty_txt))
        page.keyboard.press("Escape")
        settle(page, 120)

        # ---- 2. Wrap Selection Picker (Alt+Shift+W) & Toggle Inline Math (Ctrl+Alt+Shift+E) ----
        load_doc(page, DIRTY_DOC)
        settle(page, 150)

        # Wrap collapsed word 'alpha' with \emph{...}
        check("caret inside word alpha", put_caret_on(page, "alpha", 2))
        page.keyboard.press("Alt+Shift+W")
        settle(page, 150)
        check("wrap picker opens", page.locator(".pop.pop-wrap").is_visible())
        # First preset is \emph{...}
        page.keyboard.press("Enter")
        settle(page, 200)
        check("wrapped alpha in \\emph{alpha}", "\\emph{alpha}" in src(page))

        # Single atomic Undo step
        page.keyboard.press("Control+z")
        settle(page, 200)
        check("single Undo reverts \\emph{alpha}", "\\emph{alpha}" not in src(page) and "word alpha and" in src(page))

        # Redo brings it back
        page.keyboard.press("Control+y")
        settle(page, 200)
        check("Redo restores \\emph{alpha}", "\\emph{alpha}" in src(page))
        page.keyboard.press("Control+z")
        settle(page, 150)

        # Custom command wrap on selected phrase 'hello world'
        check("select phrase hello world", select_span(page, "hello world"))
        page.keyboard.press("Alt+Shift+W")
        settle(page, 150)
        page.locator("#pop-wrap-q").fill("textsc")
        settle(page, 100)
        page.keyboard.press("Enter")
        settle(page, 200)
        check("custom command wraps selection in \\textsc{hello world}", "\\textsc{hello world}" in src(page))
        page.keyboard.press("Control+z")
        settle(page, 150)
        check("single Undo reverts custom command wrap", "\\textsc{hello world}" not in src(page))

        # Custom environment wrap via env:quote
        check("select phrase hello world for env", select_span(page, "hello world"))
        page.keyboard.press("Alt+Shift+W")
        settle(page, 150)
        page.locator("#pop-wrap-q").fill("env:quote")
        settle(page, 100)
        page.keyboard.press("Enter")
        settle(page, 200)
        check("custom env wraps in \\begin{quote}...\\end{quote}", "\\begin{quote}\nhello world\n\\end{quote}" in src(page))
        page.keyboard.press("Control+z")
        settle(page, 150)

        # Esc cancels wrap picker and restores selection
        check("select phrase hello world for Esc test", select_span(page, "hello world"))
        before_sel = page.evaluate("() => { const c = rikuy.caretNow(); return [c.a, c.b]; }")
        page.keyboard.press("Alt+Shift+W")
        settle(page, 150)
        page.keyboard.press("Escape")
        settle(page, 150)
        after_sel = page.evaluate("() => { const c = rikuy.caretNow(); return [c.a, c.b]; }")
        check("Esc closes wrap picker and restores selection", before_sel == after_sel, f"{before_sel} vs {after_sel}")

        # Toggle Inline Math (Ctrl+Alt+Shift+E): wrap word -> unwrap -> Undo
        check("caret on alpha for toggle math", put_caret_on(page, "alpha", 2))
        page.keyboard.press("Control+Alt+Shift+E")
        settle(page, 200)
        check("Ctrl+Alt+Shift+E wraps word in $alpha$", "$alpha$" in src(page))

        # Place caret inside $alpha$ and toggle again to unwrap
        check("caret inside $alpha$", put_caret_on(page, "$alpha$", 2))
        page.keyboard.press("Control+Alt+Shift+E")
        settle(page, 200)
        check("Ctrl+Alt+Shift+E unwraps $alpha$ back to alpha", "$alpha$" not in src(page) and "word alpha and" in src(page))

        # Single Undo re-applies $alpha$
        page.keyboard.press("Control+z")
        settle(page, 150)
        check("single Undo reverts unwrap back to $alpha$", "$alpha$" in src(page))
        page.keyboard.press("Control+z")
        settle(page, 150)

        # ---- 3. Zen / Focus Mode (Ctrl+Alt+Shift+Z) & Typewriter Scrolling ----
        check("no zen-mode class by default", not page.evaluate("() => document.body.classList.contains('zen-mode')"))
        check("no #zen-exit in DOM by default", page.locator("#zen-exit").count() == 0)

        page.keyboard.press("Control+Alt+Shift+Z")
        settle(page, 200)
        check("Ctrl+Alt+Shift+Z activates body.zen-mode", page.evaluate("() => document.body.classList.contains('zen-mode')"))
        check("ribbon hidden in Zen Mode", not page.locator("#ribbon").is_visible())
        check("status bar hidden in Zen Mode", not page.locator("#status").is_visible())
        check("#zen-exit pill visible in Zen Mode", page.locator("#zen-exit").is_visible())

        # Click pill to exit
        page.locator("#zen-exit").click()
        settle(page, 200)
        check("clicking #zen-exit leaves Zen Mode", not page.evaluate("() => document.body.classList.contains('zen-mode')"))
        check("#zen-exit removed from DOM when off", page.locator("#zen-exit").count() == 0)
        check("ribbon restored after Zen Mode", page.locator("#ribbon").is_visible())

        # Toggle via shortcut on & off
        page.keyboard.press("Control+Alt+Shift+Z")
        settle(page, 150)
        check("Zen Mode toggled on again via shortcut", page.evaluate("() => document.body.classList.contains('zen-mode')"))
        page.keyboard.press("Control+Alt+Shift+Z")
        settle(page, 150)
        check("Zen Mode toggled off via shortcut", not page.evaluate("() => document.body.classList.contains('zen-mode')"))

        # Toggle Typewriter Scrolling + localStorage persistence across reload
        page.evaluate("() => rikuy.runCommand('toggle-typewriter-scroll')")
        settle(page, 150)
        check("typewriter scrolling enabled", page.evaluate("() => !!rikuy._typewriterOn"))
        check("typewriter persisted in localStorage", page.evaluate("() => localStorage.getItem('rikuy.typewriter.v1')") == "1")

        page.reload(wait_until="networkidle")
        settle(page, 300)
        check("typewriter scrolling restored after reload", page.evaluate("() => !!rikuy._typewriterOn"))

        page.evaluate("() => rikuy.runCommand('toggle-typewriter-scroll')")
        settle(page, 150)
        check("typewriter scrolling toggled off", not page.evaluate("() => !!rikuy._typewriterOn"))
        check("typewriter off persisted in localStorage", page.evaluate("() => localStorage.getItem('rikuy.typewriter.v1')") == "0")

        # ---- 4. Tell Me (Alt+Q) & Keyboard Shortcuts Cheat Sheet (Ctrl+Alt+/) ----
        page.keyboard.press("Control+Alt+/")
        settle(page, 200)
        sheet_txt = page.locator(".pop.pop-ks").text_content() or ""
        check("Cheat Sheet lists Reference & Citation Inspector", "Reference & Citation Inspector" in sheet_txt)
        check("Cheat Sheet lists Wrap Selection", "Wrap Selection" in sheet_txt)
        check("Cheat Sheet lists Toggle Inline Math", "Toggle Inline Math" in sheet_txt)
        check("Cheat Sheet lists Zen / Focus Mode", "Zen / Focus Mode" in sheet_txt)
        page.keyboard.press("Escape")
        settle(page, 150)

        # Tell Me search
        page.keyboard.press("Alt+q")
        settle(page, 150)
        page.locator("#rk-search").fill("Typewriter")
        settle(page, 150)
        tellme_txt = page.locator("#rk-search-list").text_content() or ""
        check("Tell Me finds Toggle Typewriter Scrolling", "Toggle Typewriter Scrolling" in tellme_txt, tellme_txt[:200])
        page.keyboard.press("Escape")
        settle(page, 120)

        check("zero page errors", len(page_errs) == 0 and len(errors) == 0, str(page_errs + errors))
        check("zero console errors", len(console_errs) == 0, str(console_errs))
        b.close()
    bad = [r for r in results if not r[0]]
    print(f"\n{len(results) - len(bad)}/{len(results)} passed")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
