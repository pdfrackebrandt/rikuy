r"""Power-user UI/UX wave 17 E2E tests:
1. Narrow / Focus Current Section (Ctrl+Alt+Shift+H):
   - Toggles Section Focus on active top-level \section (hoisting when inside \subsection)
   - Hides sibling sections visually without mutating document; shows floating Focusing banner
   - Live edits & Undo/Redo work while narrowed and persist after exiting via button or shortcut
2. Auto-Generate Semantic \label & Copy Reference (Ctrl+Alt+Shift+V):
   - Generates semantic \label for section, numbered equation, table, figure, and theorem
   - Collision-free suffixing (-2, -3) against project labels
   - Existing label reuses & copies \ref / \eqref without duplicating
   - Single-step Undo cleanly reverses inserted label
3. Writing Target & Focus Sprint Tracker (Ctrl+Alt+Shift+Q & Tell Me):
   - OFF by default (zero status bar pill / zero chrome impact)
   - Session Words & Document Target modes with live word count updates & 100% completion accent
   - Focus Sprint Timer (15/25/50 min) Start / Pause / Reset + localStorage persistence + Clear
4. Tell Me (Alt+Q) & Keyboard Shortcuts Cheat Sheet (Ctrl+Alt+/) registration + zero errors.
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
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
        const p = i + offset;
        g.root.focus({ preventScroll: true });
        g.restoreCaret({ f, p, bias: 1 }, true);
    }""", [f, needle, offset])
    settle(page, 160)


DOC_TEX = r"""\documentclass{article}
\usepackage{amsmath,amsthm,booktabs}
\newtheorem{theorem}{Theorem}
\title{Wave 17 Power-User Test}
\begin{document}
\maketitle

\section{Introduction}
Introductory paragraph discussing the economic model and policy context.

\section{Methods}
Overview of the empirical identification strategy.

\subsection{Data Sources}
We combine administrative panel records with survey microdata.

\begin{equation}
  \text{Output} = A K^\alpha L^{1-\alpha}
\end{equation}

\begin{table}[h]
\centering
\begin{tabular}{ll}
\toprule
Var & Est \\
\midrule
Alpha & 0.33 \\
\bottomrule
\end{tabular}
\caption{Regression Results}
\end{table}

\begin{figure}[h]
\centering
[Plot placeholder]
\caption{Growth Rates}
\end{figure}

\begin{theorem}[Main Existence]
Under standard regularity conditions, a unique equilibrium exists.
\end{theorem}

\section{Results}\label{sec:results}
Baseline estimates confirm the main hypothesis.

\section{Results}
Second results section for collision testing.

\section{Conclusion}
Final summary paragraph for the paper.
\end{document}
"""


def fresh(page):
    load_doc(page, DOC_TEX)
    settle(page, 300)


with sync_playwright() as pw:
    browser, page, errs = open_page(pw)
    page.evaluate("() => localStorage.removeItem('rikuy.writingSprint.v1')")
    fresh(page)

    # ── 1. Narrow / Focus Current Section (Ctrl+Alt+Shift+H) ──────────────────
    check("Section Focus banner absent by default", page.locator("#sf-banner").count() == 0)

    # Place caret inside \subsection{Data Sources} under \section{Methods}
    put(page, "We combine administrative", 5)
    key(page, "Control+Alt+Shift+H", 260)

    banner = page.locator("#sf-banner")
    check("Section Focus banner appears when toggled", banner.is_visible())
    check("Hoists enclosing top-level section (Methods) from subsection",
          "Focusing: Methods" in banner.inner_text(), banner.inner_text())

    vis = page.evaluate("""() => {
        const items = [...document.querySelectorAll('#pages .it[data-b]')];
        const visibleText = items
            .filter(el => !el.classList.contains('sf-hidden') && getComputedStyle(el).display !== 'none')
            .map(el => el.textContent).join(' ');
        const hiddenCount = items.filter(el => el.classList.contains('sf-hidden')).length;
        return { visibleText, hiddenCount };
    }""")
    check("Focused section & its subsection are visible",
          "Methods" in vis["visibleText"] and "Data Sources" in vis["visibleText"] and "We combine administrative" in vis["visibleText"])
    check("Sibling sections are visually hidden",
          "Introductory paragraph" not in vis["visibleText"] and "Final summary paragraph" not in vis["visibleText"] and vis["hiddenCount"] > 0,
          f"hiddenCount={vis['hiddenCount']}")
    check("Underlying source document is completely uncorrupted while narrowed",
          r"\section{Introduction}" in src(page) and r"\section{Conclusion}" in src(page))

    # Edit text while narrowed & verify edits persist + sibling sections stay hidden
    put(page, "survey microdata.", len("survey microdata."))
    page.keyboard.type(" Extra focused note.")
    settle(page, 260)
    check("Typing while narrowed updates real document source",
          "survey microdata. Extra focused note." in src(page))
    vis_after_edit = page.evaluate("""() => {
        return [...document.querySelectorAll('#pages .it[data-b]:not(.sf-hidden)')]
            .map(el => el.textContent).join(' ');
    }""")
    check("Sibling sections stay hidden after live edit re-render",
          "Introductory paragraph" not in vis_after_edit and "Extra focused note." in vis_after_edit)

    # Undo & Redo while narrowed
    key(page, "Control+z", 220)
    check("Undo works cleanly while narrowed", "Extra focused note." not in src(page))
    key(page, "Control+Shift+z", 220)
    check("Redo works cleanly while narrowed", "Extra focused note." in src(page))

    # Exit via 'Show Full Document' button
    page.locator("#sf-banner .sf-exit").click()
    settle(page, 240)
    check("Show Full Document button removes banner", page.locator("#sf-banner").count() == 0)
    vis_full = page.evaluate("""() => {
        return [...document.querySelectorAll('#pages .it[data-b]:not(.sf-hidden)')]
            .map(el => el.textContent).join(' ');
    }""")
    check("All sections visible again and narrowed edit preserved",
          "Introductory paragraph" in vis_full and "Extra focused note." in vis_full and "Final summary paragraph" in vis_full)

    # Toggle on & off again via keyboard shortcut
    put(page, "Final summary paragraph", 0)
    key(page, "Control+Alt+Shift+H", 240)
    check("Shortcut focuses Conclusion section",
          page.locator("#sf-banner").is_visible() and "Focusing: Conclusion" in page.locator("#sf-banner").inner_text())
    key(page, "Control+Alt+Shift+H", 240)
    check("Toggling shortcut again exits Section Focus cleanly", page.locator("#sf-banner").count() == 0)

    # ── 2. Auto-Generate Semantic \label & Copy Reference (Ctrl+Alt+Shift+V) ───────
    fresh(page)

    # 2A. Section without label
    put(page, "Introductory paragraph", 0)
    key(page, "Control+Alt+Shift+V", 260)
    check(r"Section label inserted: \label{sec:introduction}",
          r"\section{Introduction}\label{sec:introduction}" in src(page))
    last_lbl = page.evaluate("() => window.rikuy._lastAutoLabel")
    check(r"Copies \ref{sec:introduction} for section",
          last_lbl and last_lbl.get("ref") == r"\ref{sec:introduction}" and not last_lbl.get("existed"),
          str(last_lbl))

    # 2B. Existing label — no duplicate, copies existing \ref
    before_dup = src(page)
    key(page, "Control+Alt+Shift+V", 240)
    check("Existing section label is not duplicated", src(page) == before_dup)
    last_lbl2 = page.evaluate("() => window.rikuy._lastAutoLabel")
    check(r"Existing label reports existed=True and copies \ref{sec:introduction}",
          last_lbl2 and last_lbl2.get("existed") and last_lbl2.get("ref") == r"\ref{sec:introduction}")

    # 2C. Single-step Undo removes inserted label
    key(page, "Control+z", 240)
    check("Single-step Undo removes auto-generated label",
          r"\label{sec:introduction}" not in src(page))

    # 2D. Collision suffixing: second \section{Results} when \label{sec:results} already exists
    put(page, "Second results section", 0)
    key(page, "Control+Alt+Shift+V", 260)
    check(r"Collision-free suffixing generates \label{sec:results-2}",
          r"\label{sec:results-2}" in src(page))

    # 2E. Numbered display equation -> eq: prefix + \eqref copy
    put(page, r"A K^\alpha", 0)
    key(page, "Control+Alt+Shift+V", 260)
    eq_lbl = page.evaluate("() => window.rikuy._lastAutoLabel")
    check(r"Equation generates \label{eq:...} and copies \eqref{...}",
          eq_lbl and eq_lbl.get("key", "").startswith("eq:") and
          eq_lbl.get("ref", "").startswith(r"\eqref{eq:") and
          (r"\label{" + eq_lbl["key"] + "}") in src(page),
          str(eq_lbl))

    # 2F. Table with \caption -> \label{tab:regression-results} right after \caption
    put(page, "Alpha & 0.33", 0)
    key(page, "Control+Alt+Shift+V", 260)
    check(r"Table with caption inserts \label{tab:regression-results} right after \caption",
          r"\caption{Regression Results}\label{tab:regression-results}" in src(page))
    tab_lbl = page.evaluate("() => window.rikuy._lastAutoLabel")
    check(r"Table copies \ref{tab:regression-results}",
          tab_lbl and tab_lbl.get("ref") == r"\ref{tab:regression-results}", str(tab_lbl))

    # 2G. Figure with \caption -> \label{fig:growth-rates}
    put(page, "[Plot placeholder]", 0)
    key(page, "Control+Alt+Shift+V", 260)
    check(r"Figure with caption inserts \label{fig:growth-rates} right after \caption",
          r"\caption{Growth Rates}\label{fig:growth-rates}" in src(page))

    # 2H. Theorem-like env -> \label{thm:main-existence}
    put(page, "unique equilibrium exists", 0)
    key(page, "Control+Alt+Shift+V", 260)
    check(r"Theorem inserts \label{thm:main-existence}",
          r"\begin{theorem}[Main Existence]\label{thm:main-existence}" in src(page))

    # ── 3. Writing Target & Focus Sprint Tracker (Ctrl+Alt+Shift+Q) ───────────
    fresh(page)
    check("Writing Sprint pill hidden / absent by default", page.locator("#st-sprint").count() == 0)

    # Open popover via shortcut and test Esc close
    put(page, "Final summary paragraph", 0)
    key(page, "Control+Alt+Shift+Q", 260)
    check("Writing Target & Sprint popover opens via Ctrl+Alt+Shift+Q",
          page.locator(".pop.pop-sprint").is_visible())
    key(page, "Escape", 180)
    check("Escape closes Writing Target popover cleanly", page.locator(".pop.pop-sprint").count() == 0)

    # Configure Session Words goal (+5 words)
    key(page, "Control+Alt+Shift+Q", 260)
    page.locator(".pop.pop-sprint [data-mode='session']").click()
    settle(page, 100)
    page.locator(".pop.pop-sprint .ws-in").fill("5")
    page.locator(".pop.pop-sprint button:has-text('Apply')").click()
    settle(page, 220)

    pill = page.locator("#st-sprint")
    check("Status bar pill appears once session goal is active", pill.is_visible())
    check("Session pill starts at +0 / 5 w", "+0 / 5 w" in pill.inner_text(), pill.inner_text())

    # Type 6 words and verify live progress + completion accent (.done)
    put(page, "Final summary paragraph for the paper.", len("Final summary paragraph for the paper."))
    page.keyboard.type(" Adding six new words right here.")
    settle(page, 300)
    pill_txt = pill.inner_text()
    check("Session pill updates live as words are typed",
          "+6 / 5 w" in pill_txt or "+7 / 5 w" in pill_txt, pill_txt)
    check("Session pill gains completion .done class at 100%",
          "done" in (pill.get_attribute("class") or ""))

    # Click pill to reopen, switch to Document Target (500 words) + Start 25 min Focus Sprint
    pill.click()
    settle(page, 220)
    check("Clicking status bar pill reopens popover", page.locator(".pop.pop-sprint").is_visible())
    page.locator(".pop.pop-sprint [data-mode='document']").click()
    settle(page, 100)
    page.locator(".pop.pop-sprint .ws-in").fill("500")
    page.locator(".pop.pop-sprint [data-dur='25']").click()
    settle(page, 100)
    page.locator(".pop.pop-sprint [data-role='start-pause']").click()
    settle(page, 150)
    page.locator(".pop.pop-sprint button:has-text('Apply')").click()
    settle(page, 260)

    pill_doc = pill.inner_text()
    check("Document target & running sprint timer shown in status bar pill",
          "/ 500 w" in pill_doc and ("25:00" in pill_doc or "24:5" in pill_doc), pill_doc)

    # Test Pause & Reset
    pill.click()
    settle(page, 200)
    page.locator(".pop.pop-sprint [data-role='start-pause']").click()
    settle(page, 150)
    check("Pause toggles button text and pauses sprint pill",
          "\u23f8" in pill.inner_text(), pill.inner_text())
    page.locator(".pop.pop-sprint button:has-text('Reset')").click()
    settle(page, 150)
    check("Reset restores sprint timer to 25:00", "25:00" in pill.inner_text(), pill.inner_text())
    key(page, "Escape", 180)

    # Persistence across reload
    saved_raw = page.evaluate("() => localStorage.getItem('rikuy.writingSprint.v1')")
    check("Writing target & sprint persisted in localStorage", bool(saved_raw and "document" in saved_raw))
    page.reload()
    settle(page, 500)
    check("Persisted goal pill restores after page reload",
          page.locator("#st-sprint").is_visible() and "/ 500 w" in page.locator("#st-sprint").inner_text())

    # Clear removes pill completely and clears localStorage
    page.locator("#st-sprint").click()
    settle(page, 200)
    page.locator(".pop.pop-sprint button:has-text('Clear')").click()
    settle(page, 220)
    check("Clear removes status bar pill completely", page.locator("#st-sprint").count() == 0)
    check("Clear removes localStorage persistence key",
          page.evaluate("() => localStorage.getItem('rikuy.writingSprint.v1')") is None)

    # ── 4. Tell Me (Alt+Q) & Keyboard Shortcuts Cheat Sheet (Ctrl+Alt+/) ──────
    fresh(page)
    for label in (
        "Focus Current Section",
        "Auto-Generate Semantic Label",
        "Writing Target & Focus Sprint",
    ):
        key(page, "Alt+q", 200)
        page.keyboard.type(label)
        settle(page, 200)
        check(f"{label} found in Tell Me (Alt+Q)",
              page.evaluate("(lbl) => document.body.textContent.includes(lbl)", label))
        key(page, "Escape", 160)

    put(page, "Final summary paragraph", 0)
    key(page, "Control+Alt+/", 260)
    check("Keyboard Shortcuts Cheat Sheet opens", page.locator("#ks-body").is_visible())
    ks_text = page.locator("#ks-body").inner_text()
    check("Cheat Sheet lists Focus Current Section", "Focus Current Section" in ks_text)
    check("Cheat Sheet lists Auto-Generate Semantic Label", "Auto-Generate Semantic Label" in ks_text)
    check("Cheat Sheet lists Writing Target & Focus Sprint", "Writing Target & Focus Sprint" in ks_text)
    key(page, "Escape", 180)

    check("Zero console or page errors", len(errs) == 0, str(errs[:3]))
    browser.close()

bad = [r for r in results if not r[1]]
print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
sys.exit(1 if bad else 0)
