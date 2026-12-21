"""Power-user UI/UX wave 10:
1. Quick Style / Paragraph Type Picker (Ctrl+Alt+Q) with MRU, active badge, fuzzy filter, Undo
2. Document Jump Pins / Paragraph Bookmarks (Ctrl+Alt+L toggle, Ctrl+Alt+Shift+M picker, Next/Prev, jump history, persistence)
3. Academic Power Text Transforms:
   - Math/citation/ref/footnote-safe 4-way Cycle Case (Ctrl+Alt+X)
   - Join / Unwrap Hard-Wrapped Lines with safe de-hyphenation (Ctrl+Alt+U)
   - Sort Ascending (A–Z) & Sort Descending (Z–A) on paragraphs and list items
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
    "hello world $x + \\alpha$ \\cite{knuth} \\ref{sec:intro} \\footnote{Keep THIS untouched} and \\textbf{bold words}.\n\n"
    "This paragraph has econo-\nmetrics broken across lines -- keeping dashes\n\nand a second paragraph to unwrap.\n\n"
    "\\section{Results}\n\n"
    "Main theorem statement sits here for pinning.\n\n"
    "Item 10 comes first.\n\n"
    "Item 2 comes second.\n\n"
    "Alpha comes third.\n\n"
    "\\begin{itemize}\n"
    "  \\item Zebra item\n"
    "  \\item Apple item\n"
    "  \\item Mango item\n"
    "\\end{itemize}\n\n"
    "\\end{document}\n"
)


def key(page, k, wait=220):
    page.keyboard.press(k)
    settle(page, wait)


def typed(page, text, wait=240):
    page.keyboard.type(text)
    settle(page, wait)


def active(page):
    return page.evaluate("(() => { const a = document.activeElement; return a ? (a.id || a.tagName.toLowerCase()) : null; })()")


def caret(page):
    return page.evaluate("(() => { const c = window.rikuy.caretNow(); return c ? [c.f, c.a, c.b] : null; })()")


def put(page, needle, off=0):
    page.evaluate("""([needle, off]) => {
        const g = window.rikuy;
        const i = g.src('main.tex').indexOf(needle) + off;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f: 'main.tex', p: i, bias: 1 }, true);
    }""", [needle, off])
    settle(page, 160)


def sel(page, start_needle, end_needle):
    page.evaluate("""([sn, en]) => {
        const g = window.rikuy;
        const t = g.src('main.tex');
        const a = t.indexOf(sn);
        const b = t.indexOf(en, a) + en.length;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f: 'main.tex', p: a, selA: a, selB: b }, true);
    }""", [start_needle, end_needle])
    settle(page, 160)


def fresh(page, text=DOC):
    load_doc(page, {'main.tex': text})
    page.evaluate("""(() => {
        const g = window.rikuy;
        try {
            for (const k of Object.keys(localStorage)) {
                if (k.startsWith('rikuy.pins.v1:') || k === 'rikuy.styleMru.v1') localStorage.removeItem(k);
            }
        } catch (e) {}
        if (g.jumpHistory) { g.jumpHistory.back.length = 0; g.jumpHistory.fwd.length = 0; }
        if (g.syncParagraphPins) g.syncParagraphPins();
    })()""")
    settle(page, 240)


def test_style_picker(page):
    fresh(page)
    put(page, "Main theorem statement", 2)

    # Open Quick Style Picker via Ctrl+Alt+Q
    key(page, "Control+Alt+q")
    check("style picker: opens and focuses #stp-q", active(page) == "stp-q", active(page))

    # Active style (Normal) is marked with checkmark & Active badge
    act_info = page.evaluate("""(() => {
        const el = document.querySelector('.pop-stp .stp-item.is-active');
        if (!el) return null;
        return { id: el.dataset.styleId, tick: el.querySelector('.stp-tick')?.textContent, badge: el.querySelector('.stp-cat')?.textContent };
    })()""")
    check("style picker: marks current style Normal as active",
          act_info is not None and act_info["id"] == "style-normal" and act_info["tick"] == "✓" and act_info["badge"] == "Active",
          str(act_info))

    # Escape dismisses and restores caret to page
    key(page, "Escape")
    check("style picker: Esc closes popover", page.locator(".pop-stp").count() == 0)
    check("style picker: Esc restores focus to #page", active(page) == "pages", active(page))

    # Re-open, filter for Heading 2, apply with Enter
    key(page, "Control+Alt+q")
    typed(page, "Heading 2")
    top_id = page.evaluate("document.querySelector('.pop-stp .stp-item.on')?.dataset.styleId")
    check("style picker: fuzzy filter ranks Heading 2 first", top_id == "style-heading2", str(top_id))
    key(page, "Enter", 300)
    check("style picker: applies Heading 2 (\\subsection)",
          "\\subsection{Main theorem statement sits here for pinning.}" in src(page),
          src(page))
    check("style picker: restores focus to #page after apply", active(page) == "pages", active(page))

    # Undo reverts Heading 2 back to normal paragraph
    key(page, "Control+z", 300)
    check("style picker: Ctrl+Z undoes style change cleanly",
          "\\subsection{Main theorem statement" not in src(page) and "Main theorem statement sits here for pinning." in src(page))

    # Re-open with empty query: Heading 2 should be MRU #1; filter for Theorem and apply
    key(page, "Control+Alt+q")
    mru_top = page.evaluate("document.querySelector('.pop-stp .stp-item')?.dataset.styleId")
    check("style picker: MRU orders recently used Heading 2 first", mru_top == "style-heading2", str(mru_top))
    typed(page, "theo")
    key(page, "Enter", 350)
    check("style picker: applies academic Theorem environment",
          "\\begin{theorem}" in src(page) and "\\end{theorem}" in src(page),
          src(page))


def test_paragraph_pins(page):
    fresh(page)

    # Zero DOM clutter when no pins exist
    check("pins: zero [data-pinned] markers when no pins exist",
          page.locator('[data-pinned="1"]').count() == 0)

    # Pin paragraph in Section 1
    put(page, "hello world", 2)
    key(page, "Control+Alt+l")
    check("pins: Ctrl+Alt+L pins paragraph and adds [data-pinned] marker",
          page.locator('[data-pinned="1"]').count() == 1,
          str(page.locator('[data-pinned="1"]').count()))

    # Pin paragraph in Section 2
    put(page, "Main theorem statement", 2)
    key(page, "Control+Alt+l")
    check("pins: pinning second paragraph shows 2 markers",
          page.locator('[data-pinned="1"]').count() == 2,
          str(page.locator('[data-pinned="1"]').count()))

    # Persistence in localStorage
    stored_count = page.evaluate("""(() => {
        for (const k of Object.keys(localStorage)) {
            if (k.startsWith('rikuy.pins.v1:')) return JSON.parse(localStorage.getItem(k)).length;
        }
        return 0;
    })()""")
    check("pins: persisted in localStorage", stored_count == 2, str(stored_count))

    # Open Jump to Pin picker (Ctrl+Alt+Shift+M)
    key(page, "Control+Alt+Shift+M")
    check("pins: Ctrl+Alt+Shift+M opens picker and focuses #pin-q", active(page) == "pin-q", active(page))
    pin_count = page.locator(".pop-pin .pin-item").count()
    check("pins: picker lists both pinned paragraphs", pin_count == 2, str(pin_count))

    # Filter picker for Introduction pin and jump with Enter
    typed(page, "Introduction")
    check("pins: picker filters by heading/snippet", page.locator(".pop-pin .pin-item").count() == 1)
    before_pos = caret(page)
    key(page, "Enter", 300)
    after_pos = caret(page)
    intro_pos = page.evaluate("window.rikuy.src('main.tex').indexOf('hello world')")
    check("pins: Enter jumps caret to Section 1 pinned paragraph",
          after_pos is not None and abs(after_pos[1] - intro_pos) < 30,
          f"after={after_pos}, intro={intro_pos}")

    # Go Back (Ctrl+Alt+Left) returns to Section 2 via Wave 5 jump history!
    key(page, "Control+Alt+ArrowLeft", 300)
    back_pos = caret(page)
    thm_pos = page.evaluate("window.rikuy.src('main.tex').indexOf('Main theorem statement')")
    check("pins: Ctrl+Alt+Left returns via jump history",
          back_pos is not None and abs(back_pos[1] - thm_pos) < 40,
          f"back={back_pos}, thm={thm_pos}")

    # Next / Previous Pin commands cycle between pins
    page.evaluate("window.rikuy.runCommand('prev-pin')")
    settle(page, 220)
    prev_pos = caret(page)
    check("pins: prev-pin jumps to earlier pin",
          prev_pos is not None and abs(prev_pos[1] - intro_pos) < 30,
          f"prev={prev_pos}, intro={intro_pos}")

    page.evaluate("window.rikuy.runCommand('next-pin')")
    settle(page, 220)
    next_pos = caret(page)
    check("pins: next-pin jumps to next pin",
          next_pos is not None and abs(next_pos[1] - thm_pos) < 30,
          f"next={next_pos}, thm={thm_pos}")

    # Toggle off current pin with Ctrl+Alt+L
    key(page, "Control+Alt+l")
    check("pins: Ctrl+Alt+L removes existing pin on current paragraph",
          page.locator('[data-pinned="1"]').count() == 1)

    # Open picker, Esc closes cleanly, then re-open and Clear all
    key(page, "Control+Alt+Shift+M")
    key(page, "Escape")
    check("pins: Esc closes pin picker and restores focus",
          page.locator(".pop-pin").count() == 0 and active(page) == "pages", active(page))

    key(page, "Control+Alt+Shift+M")
    page.locator(".pop-pin .pin-clear-all").click()
    settle(page, 200)
    check("pins: Clear all removes all pins and markers",
          page.locator('[data-pinned="1"]').count() == 0 and page.locator(".pop-pin .pin-item").count() == 0)
    key(page, "Escape")


def test_text_transforms(page):
    fresh(page)

    # 1. Cycle Case (Ctrl+Alt+X) preserving math, citation, ref, footnote, and LaTeX command
    sel(page, "hello world", "bold words}.")
    # State 1: lowercase -> Title Case
    key(page, "Control+Alt+x", 260)
    s1 = src(page)
    check("cycle case: lowercase -> Title Case preserves math/cite/ref/footnote",
          "Hello World $x + \\alpha$ \\cite{knuth} \\ref{sec:intro} \\footnote{Keep THIS untouched} And \\textbf{Bold Words}." in s1,
          s1)

    # State 2: Title Case -> UPPERCASE
    key(page, "Control+Alt+x", 260)
    s2 = src(page)
    check("cycle case: Title Case -> UPPERCASE preserves math/cite/ref/footnote",
          "HELLO WORLD $x + \\alpha$ \\cite{knuth} \\ref{sec:intro} \\footnote{Keep THIS untouched} AND \\textbf{BOLD WORDS}." in s2,
          s2)

    # State 3: UPPERCASE -> Sentence case
    key(page, "Control+Alt+x", 260)
    s3 = src(page)
    check("cycle case: UPPERCASE -> Sentence case preserves math/cite/ref/footnote",
          "Hello world $x + \\alpha$ \\cite{knuth} \\ref{sec:intro} \\footnote{Keep THIS untouched} and \\textbf{bold words}." in s3,
          s3)

    # State 4: Sentence case -> lowercase
    key(page, "Control+Alt+x", 260)
    s4 = src(page)
    check("cycle case: Sentence case -> lowercase",
          "hello world $x + \\alpha$ \\cite{knuth} \\ref{sec:intro} \\footnote{Keep THIS untouched} and \\textbf{bold words}." in s4,
          s4)

    # Undo reverses last step cleanly
    key(page, "Control+z", 260)
    check("cycle case: Ctrl+Z undoes cleanly",
          "Hello world $x + \\alpha$" in src(page))

    # 2. Join / Unwrap Hard-Wrapped Lines (Ctrl+Alt+U) with safe de-hyphenation
    fresh(page)
    sel(page, "This paragraph has econo-", "paragraph to unwrap.")
    key(page, "Control+Alt+u", 280)
    su = src(page)
    check("unwrap lines: de-hyphenates econo-\\nmetrics and joins paragraphs preserving --",
          "This paragraph has econometrics broken across lines -- keeping dashes and a second paragraph to unwrap." in su,
          su)
    key(page, "Control+z", 280)
    check("unwrap lines: single Ctrl+Z restores original wrapped paragraphs",
          "econo-\nmetrics" in src(page) and "and a second paragraph to unwrap." in src(page))

    # 3. Sort Ascending (A–Z) and Sort Descending (Z–A) on selected paragraphs
    fresh(page)
    sel(page, "Item 10 comes first.", "Alpha comes third.")
    page.evaluate("window.rikuy.runCommand('sort-asc')")
    settle(page, 280)
    sa = src(page)
    ia = sa.index("Alpha comes third.")
    i2 = sa.index("Item 2 comes second.")
    i10 = sa.index("Item 10 comes first.")
    check("sort asc: natural numeric-aware ascending order (Alpha < Item 2 < Item 10)",
          ia < i2 < i10, f"ia={ia}, i2={i2}, i10={i10}")

    # Sort Descending (Z–A)
    page.evaluate("""() => {
        const its = [...document.querySelectorAll('#pages .it')];
        const a = its.find((x) => x.textContent.includes('Alpha comes third'));
        const b = its.find((x) => x.textContent.includes('Item 10 comes first'));
        const r = document.createRange();
        r.setStart(a, 0);
        r.setEnd(b, b.childNodes.length);
        document.getElementById('pages').focus();
        getSelection().removeAllRanges();
        getSelection().addRange(r);
    }""")
    settle(page, 160)
    page.evaluate("window.rikuy.runCommand('sort-desc')")
    settle(page, 280)
    sd = src(page)
    d10 = sd.index("Item 10 comes first.")
    d2 = sd.index("Item 2 comes second.")
    da = sd.index("Alpha comes third.")
    check("sort desc: natural descending order (Item 10 > Item 2 > Alpha)",
          d10 < d2 < da, f"d10={d10}, d2={d2}, da={da}")

    # Single Ctrl+Z undoes sort cleanly
    key(page, "Control+z", 260)
    su2 = src(page)
    check("sort: single Ctrl+Z restores pre-sort order",
          su2.index("Alpha comes third.") < su2.index("Item 2 comes second.") < su2.index("Item 10 comes first."))

    # Sort Ascending on list items (caret inside list, no selection)
    put(page, "Zebra item", 2)
    page.evaluate("window.rikuy.runCommand('sort-asc')")
    settle(page, 280)
    sl = src(page)
    check("sort asc: sorts list items cleanly (Apple < Mango < Zebra)",
          sl.index("Apple item") < sl.index("Mango item") < sl.index("Zebra item"))


def test_registry_and_discovery(page):
    fresh(page)

    # Tell Me (Alt+Q) finds Wave 10 commands
    key(page, "Alt+q")
    typed(page, "Quick Style")
    has_style = page.evaluate("document.body.textContent.includes('Quick Style Picker')")
    check("Tell Me: discovers Quick Style Picker", has_style)
    key(page, "Escape")

    # Keyboard Shortcuts Cheat Sheet (Ctrl+Alt+/) lists Wave 10 shortcuts
    put(page, "hello world", 1)
    key(page, "Control+Alt+Slash")
    typed(page, "Paragraph Pin")
    has_pin = page.evaluate("document.querySelector('.pop-ks')?.textContent.includes('Toggle Paragraph Pin') || false")
    check("Shortcuts Cheat Sheet: lists Toggle Paragraph Pin", has_pin)
    key(page, "Escape")


ALL = {
    'styles': test_style_picker,
    'pins': test_paragraph_pins,
    'transforms': test_text_transforms,
    'registry': test_registry_and_discovery,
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
