"""A power user's bug hunt (swarm-bugs, 2026-12-15): keys pressed as a person presses them, the
page and its source checked after each. Each part is a function; `python3 hunt.py menuback` runs one.

menuback: a menu opened from Alt+Q (Display for Review, Language, Show Markup, Compare) and closed
with Esc gives the keyboard back to the page, not the body, so the next key types there."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import settle, until, open_page, check, results, src, click_text, select_text, load_doc
from power import key, typed, active, caret
from playwright.sync_api import sync_playwright

DOC = '\\documentclass{article}\n\\begin{document}\n\nAlpha beta gamma delta.\n\nSecond paragraph here.\n\n\\end{document}\n'


def menuback(page):
    for q in ('display for review', 'language', 'show markup', 'compare'):
        load_doc(page, DOC)
        click_text(page, 'gamma', 2)
        key(page, 'Alt+q'); typed(page, q, 300); key(page, 'Enter', 400)
        menu = page.evaluate("!!document.querySelector('.pop-menu')")
        key(page, 'Escape', 200)
        check('menuback: Alt+Q "%s" opens a menu, Esc closes it with the keys on the page' % q, menu and active(page) == 'pages' and not page.evaluate("!!document.querySelector('.pop-menu')"), (menu, active(page)))
        typed(page, 'Q')
        check('menuback: and the next key types there (%s)' % q, 'gaQmma' in src(page), src(page)[40:100])


def split(page):
    # Split moves the page into a column: the caret and the keys stay where they were, both ways
    load_doc(page, DOC)
    click_text(page, 'gamma', 2)
    key(page, 'Alt+q'); typed(page, 'Split', 250); key(page, 'Enter', 500)
    on = page.evaluate("!!window.rikuy.split")
    check('split: Alt+Q Split opens the second view with the keys on the page', on and active(page) == 'pages', (on, active(page)))
    typed(page, 'Q')
    check('split: and the next key types at the caret', 'gaQmma' in src(page), src(page)[40:100])
    key(page, 'Alt+q'); typed(page, 'Split', 250); key(page, 'Enter', 500)
    off = not page.evaluate("!!window.rikuy.split")
    typed(page, 'W')
    check('split: Split again closes it, the caret still where it was, and the next key types there', off and 'gaQWmma' in src(page), (off, src(page)[40:100]))
    load_doc(page, DOC)
    select_text(page, 'beta')
    page.evaluate("window.rikuy.runCommand('split-view')"); settle(page, 500)
    typed(page, 'Z')
    check('split: a selection stays selected through Split (typing replaces it)', 'Alpha Z gamma' in src(page), src(page)[40:100])
    page.evaluate("window.rikuy.splitView(false)"); settle(page, 300)


def dialogback(page):
    # a dialog closed by Enter or OK, a menu item chosen from Alt+Q: the keys are on the page, at the caret
    for q in ('Page Setup', 'Page Borders', 'Footnote and Endnote', 'Columns', 'Language', 'Compare'):
        load_doc(page, DOC)
        click_text(page, 'gamma', 2)
        key(page, 'Alt+q'); typed(page, q, 250); key(page, 'Enter', 450)
        opened = page.evaluate("!!window.rikuy.pop")
        key(page, 'Enter', 500)
        check('dialogback: Alt+Q "%s" then Enter leaves the keys on the page' % q, opened and active(page) == 'pages', (opened, active(page)))
        typed(page, 'Q')
        check('dialogback: and the next key types at the caret (%s)' % q, 'gaQmma' in src(page), src(page)[40:100])


PARTS = [menuback, split, dialogback]


def run():
    only = sys.argv[1:]
    with sync_playwright() as p:
        browser, page, errors = open_page(p)
        for f in PARTS:
            if only and f.__name__ not in only: continue
            try: f(page)
            except Exception as e: check(f.__name__ + ' runs to its end', False, str(e)[:300])
            page.evaluate('window.rikuy.closePop && window.rikuy.closePop(true)')
        check('no page errors', not [e for e in errors if 'tree.wasm' not in e and 'TeX' not in e], errors[:4])
        browser.close()
    bad = [r for r in results if not r[1]]
    print('\n%d passed, %d failed' % (len(results) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    run()
