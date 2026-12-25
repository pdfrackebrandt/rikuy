"""Review (src/cmd/review.js, src/review.js, src/collab.js): Track Changes (Ctrl+Shift+E, the
status bar's switch) as Word's: off, edits are no changes and the changes waiting stay; on,
every edit is a change; Display for Review (Simple, All, No Markup) and Show Markup; Accept and
Reject at the caret and move to the next, all, all and stop tracking; Previous and Next change;
comments: Previous, Next, Delete, Delete All (one undo), Edit, Show Comments; Inspect Document;
Word Count (Ctrl+Shift+G) of the document and of a selection; Compare with a file; Download with
Markup (the changes package, compiled in the page where dist/tex exists); Read Aloud with the
browser's voices; changes carrying their author, Show Markup's Specific People, Accept and Reject by
author, Display for Review's Original (R4); the Review tab on a phone at 390 and 360 px with touch; screenshots in
$SHOTS/review-*."""
import os, sys, time, json, re, subprocess, tempfile
sys.path.insert(0, os.path.dirname(__file__))
from browser import settle, until, open_page, check, results, src, load_doc, click_text, select_text, SHOTS, ROOT
from playwright.sync_api import sync_playwright

DOC = ('\\documentclass{article}\n\\begin{document}\n'
       'The first paragraph has some words.\n\n'
       'The second paragraph has more words.\n'
       '% comment (Ana) on "second": Is this right?\n'
       '% reply (Pedro): Yes.\n\n'
       'The third paragraph ends here.\n'
       '% comment (Bo): Shorter?\n'
       '\\end{document}\n')
N = "window.rikuy.realChanges().length"
WRAP = lambda body: '\\documentclass{article}\n\\begin{document}\n' + body + '\n\\end{document}\n'


def edit(page, find, repl, kind='type'):
    page.evaluate("""([a, b, k]) => { const g = window.rikuy; const f = g.main; const s = g.files.get(f); const at = s.indexOf(a);
      if (at < 0) throw new Error('not found: ' + a); g.closeGroup(); g.commit([{ f, s: at, e: at + a.length, t: b }], null, k); g.closeGroup(); }""", [find, repl, kind])
    settle(page, 120)


def tap(page, loc):
    """A tap on a control, the ribbon's row swiped to it first (a phone shows part of the row)"""
    loc.evaluate('(e) => e.scrollIntoView({ block: "nearest", inline: "center" })'); settle(page, 150)
    loc.tap(); settle(page, 250)


def fresh(page, doc=DOC):
    """The document opened anew: its base the text as it is, Track Changes off."""
    load_doc(page, doc)
    page.wait_for_function("!!window.rikuy.base")
    page.evaluate("(() => { const g = window.rikuy; g.setBase({ t: Date.now(), label: 'Opened', files: g.files, track: false }); })()")
    settle(page, 100)


BASE_N = "window.rikuy.base ? window.rikuy.base.n || 0 : 0"


def stored(page, n, ms):
    """Track Changes' base on its way to this browser's storage: saveBase (src/review.js) reads the
    stored one, then counts the base (n) one on and puts it at once, so a read made after the
    count moved, by this tab or another, finds it (IndexedDB runs them in that order). A write is
    no timer, so settle() cannot see it; ms is the time the step once slept."""
    until(page, '(n) => !!window.rikuy.base && (window.rikuy.base.n || 0) > n', n, timeout=ms)


def adopted(page, n, ms):
    """The other tab's base taken in by adoptOtherTab, whose read of it (rvCheckBase) it does not
    wait for: this tab's count has reached the one that tab stored."""
    until(page, '(n) => !!window.rikuy.base && (window.rikuy.base.n || 0) >= n', n, timeout=ms)


def r4(p):
    """R4: changes carry their author (the name in AutoCorrect Options, or the coauthor whose copy
    came back), Show Markup's Specific People, Accept and Reject by author, Display for Review's
    Original (the page draws the text before the changes and takes no edit), on a phone too."""
    browser, page, errors = open_page(p, width=1366, height=900)
    fresh(page)
    page.evaluate("window.rikuy.prefs.who = 'Pedro'; window.rikuy.setTracking(true)")
    # (RUST-PLAN B4: the Rust diff fetched, its hash checked, and handed in; the rest of R4 runs on it)
    check('R4: the Rust diff loads in the page, its hash checked', page.evaluate("window.rikuy.diff.load().then((ok) => ok && window.rikuy.diff.on())") is True)
    edit(page, 'some words', 'a few words')
    # a coauthor's copy coming in (src/collab.js takeBack names them for the step)
    page.evaluate("(() => { const g = window.rikuy, f = g.main, s = g.files.get(f), at = s.indexOf('ends here'); g.rvBy = 'Ana'; g.closeGroup(); g.commit([{ f, s: 0, e: s.length, t: s.slice(0, at) + 'stops here' + s.slice(at + 9) }], null, 'merge'); g.closeGroup(); g.rvBy = null; })()")
    settle(page, 200)
    who = page.evaluate("window.rikuy.realChanges().map(c => [c.b, window.rikuy.rvName(c.who)])")
    check('R4: each change carries its author: yours by your name, the copy\'s by its sender', sorted(who) == sorted([['a few', 'Pedro'], ['stops', 'Ana']]), who)
    page.evaluate("window.rikuy.toggleNav(true, 'changes')"); settle(page, 300)
    check('R4: the Changes list names each change\'s author', 'Pedro' in page.inner_text('#nav-body') and 'Ana' in page.inner_text('#nav-body'))
    page.evaluate("window.rikuy.setMarkup('all')"); settle(page, 300)
    tones = page.evaluate("['g-ins', 'g-ins2'].map(k => CSS.highlights.get(k) ? [...CSS.highlights.get(k)].map(r => r.toString()).join('|') : '')")
    check('R4: each reviewer\'s insertions in a colour of their own', 'a few' in tones[0] and 'stops' in tones[1], tones)
    page.evaluate("window.rikuy.runCommand('show-markup')"); settle(page, 250)
    names = page.evaluate("[...document.querySelectorAll('.pop [role=menuitemcheckbox]')].map(e => [e.getAttribute('aria-label'), e.getAttribute('aria-checked')])")
    check('R4: Show Markup lists All Reviewers and each reviewer, checked', ['All Reviewers', 'true'] in names and ['Pedro', 'true'] in names and ['Ana', 'true'] in names, names)
    page.locator('.pop').get_by_role('menuitemcheckbox', name='Ana', exact=True).click(); settle(page, 300)
    tones = page.evaluate("['g-ins', 'g-ins2'].map(k => CSS.highlights.get(k) ? [...CSS.highlights.get(k)].map(r => r.toString()).join('|') : '')")
    check('R4: Ana unticked, her changes leave the pages', 'stops' not in ''.join(tones) and 'a few' in ''.join(tones), tones)
    items = page.evaluate("window.rikuy.commandMenu(window.rikuy.cmds.command('change-accept')).map(i => i && i.name)")
    check('R4: Accept\'s arrow offers Accept All Changes Shown, and All by each reviewer', 'Accept All Changes Shown' in items and 'Accept All by Ana' in items and 'Accept All by Pedro' in items, items)
    s0 = src(page)
    page.evaluate("window.rikuy.acceptShown()"); settle(page, 250)
    left = page.evaluate("window.rikuy.realChanges().map(c => window.rikuy.rvName(c.who))")
    check('R4: Accept All Changes Shown keeps Pedro\'s, Ana\'s still wait', left == ['Ana'] and src(page) == s0, left)
    page.evaluate("window.rikuy.rvHidden = new Set(); window.rikuy.rvAfterFilter()")
    page.evaluate("window.rikuy.rvActByAuthor('reject', 'Ana')"); settle(page, 250)
    check('R4: Reject All by Ana puts her words back', 'ends here' in src(page) and page.evaluate(N) == 0)
    page.keyboard.press('Control+z'); settle(page, 250)
    check('R4: and Ctrl+Z brings her change back, hers still', page.evaluate("window.rikuy.realChanges().map(c => window.rikuy.rvName(c.who))") == ['Ana'])
    # Display for Review › Original
    page.evaluate("window.rikuy.runCommand('display-for-review')"); settle(page, 250)
    opts = page.evaluate("[...document.querySelectorAll('.pop [role=menuitemradio]')].map(e => e.getAttribute('aria-label'))")
    check('R4: Display for Review offers Original, after No Markup as Word\'s', opts == ['Simple Markup', 'All Markup', 'No Markup', 'Original'], opts)
    page.locator('.pop').get_by_role('menuitemradio', name='Original', exact=True).click(); settle(page, 500)
    text = page.evaluate("[...document.querySelectorAll('#pages .flow')].map(f => f.innerText).join(' ')")
    check('R4: Original: the page draws the text before the changes', 'ends here' in text and 'stops here' not in text, text[:200])
    check('R4: Original: no marks on the page, and it takes no typing', not page.evaluate("CSS.highlights.get('g-ins2') && CSS.highlights.get('g-ins2').size") and page.evaluate("document.getElementById('pages').contentEditable") == 'false')
    s1 = src(page)
    page.evaluate("window.rikuy.runCommand('bold')"); settle(page, 200)
    page.evaluate("(() => { const g = window.rikuy; g.commit([{ f: g.main, s: 0, e: 0, t: '%x\\n' }], null, 'type'); })()"); settle(page, 200)
    check('R4: Original: no command or edit reaches the source', src(page) == s1)
    page.screenshot(path=os.path.join(SHOTS, 'review-original-1366.png'))
    page.evaluate("window.rikuy.setMarkup('all')"); settle(page, 500)
    text = page.evaluate("[...document.querySelectorAll('#pages .flow')].map(f => f.innerText).join(' ')")
    check('R4: back to All Markup: the text as it is now, editable again', 'stops here' in text and page.evaluate("document.getElementById('pages').contentEditable") == 'true')
    edit(page, 'first paragraph', 'first PARAGRAPH')
    check('R4: and an edit goes in again', 'first PARAGRAPH' in src(page))
    # (R4 review V3-C) two authors' deletions side by side, at one place of the text now: Reject
    # All gives what rejecting each in turn gives, the words in their old order
    TIE = '\\documentclass{article}\n\\begin{document}\nWe examine \\emph{a b cc} here today.\n\\end{document}\n'
    got = []
    for mode in ('all', 'each'):
        fresh(page, TIE)
        page.evaluate("window.rikuy.setTracking(true)")
        edit(page, '\\emph{a b cc}', 'a b cc}')
        page.evaluate("(() => { const g = window.rikuy, f = g.main, s = g.files.get(f), at = s.indexOf('examine '); g.rvBy = 'Ana'; g.closeGroup(); g.commit([{ f, s: 0, e: s.length, t: s.slice(0, at) + s.slice(at + 8) }], null, 'merge'); g.closeGroup(); g.rvBy = null; })()")
        settle(page, 200)
        n = page.evaluate("window.rikuy.currentChanges().length")
        if mode == 'all': page.evaluate("() => window.rikuy.rejectChanges(window.rikuy.currentChanges(), 'Before rejecting all changes')")
        else:
            for i in range(6):
                if not page.evaluate("() => { const cs = window.rikuy.currentChanges(); if (cs.length) window.rikuy.rejectChanges([cs[0]]); return cs.length; }"): break
        got.append((n, src(page)))
    check('R4: Reject All of two deletions at one place gives what rejecting each in turn gives, byte for byte (V3-C)', got[0][0] == 2 and got[0][1] == got[1][1] == TIE, got)
    check('R4: no page errors', not errors, errors[:5])
    browser.close()
    for w, h in ((390, 844), (360, 740)):
        browser, page, errors = open_page(p, width=w, height=h, touch=True)
        fresh(page)
        page.evaluate("window.rikuy.prefs.who = 'Pedro'; window.rikuy.setTracking(true)")
        edit(page, 'some words', 'a few words')
        page.select_option('#rb-tabsel', 'review'); settle(page, 300)
        page.evaluate("window.rikuy.runCommand('display-for-review')"); settle(page, 300)
        it = page.locator('.pop').get_by_role('menuitemradio', name='Original', exact=True)
        box = it.bounding_box()
        check('R4 %d px: Original in Display for Review\'s menu, a 44 px target inside the screen' % w, box and box['height'] >= 44 and box['x'] >= 0 and box['x'] + box['width'] <= w, box)
        it.tap(); settle(page, 500)
        text = page.evaluate("[...document.querySelectorAll('#pages .flow')].map(f => f.innerText).join(' ')")
        check('R4 %d px: Original by a tap draws the text before the changes' % w, 'some words' in text and 'a few' not in text)
        page.screenshot(path=os.path.join(SHOTS, 'review-original-%d.png' % w))
        page.evaluate("window.rikuy.setMarkup('simple')"); settle(page, 300)
        check('R4 %d px: no sideways scroll, no page errors' % w, page.evaluate("document.documentElement.scrollWidth <= innerWidth") and not errors, errors[:3])
        browser.close()


def hunt(p):
    """What a heavy Word user met in the bug hunt of 2026-11-22, each a regression check."""
    browser, page, errors = open_page(p, width=1366, height=900)
    # a comment goes where the caret is: a word selected earlier and left was where it went
    fresh(page)
    page.evaluate("window.rikuy.prefs.who = 'Ana'")
    select_text(page, 'second paragraph'); settle(page, 100)
    click_text(page, 'third paragraph', 4)
    page.keyboard.press('Control+Alt+m'); settle(page, 250)
    page.keyboard.type('Caret note'); page.keyboard.press('Control+Enter'); settle(page, 250)
    s = src(page)
    check('hunt: New Comment with the caret in the third paragraph hangs there, not under the words selected before',
          s.find('Caret note') > s.find('third paragraph') and s.replace('% comment (Ana): Caret note\n', '') == DOC, s[-200:])
    # (review of PR 119) a click inside the words selected before is a caret of its own too: the
    # comment hangs under the clicked line, not under the old selection's last line
    two = WRAP('The second paragraph\nhas more words here.\n\nThe end.')
    fresh(page, two)
    page.evaluate("window.rikuy.prefs.who = 'Ana'")
    select_text(page, 'paragraph has more'); settle(page, 100)
    click_text(page, 'paragraph has more', 3)
    page.keyboard.press('Control+Alt+m'); settle(page, 250)
    page.keyboard.type('Inside note'); page.keyboard.press('Control+Enter'); settle(page, 250)
    check('hunt: a click inside the words selected before, then New Comment: the comment at the caret\'s line, no quote of the old words', 'The second paragraph\n% comment (Ana): Inside note\nhas more' in src(page), src(page)[40:180])
    # a word deleted letter by letter, Track Changes on, then one more Backspace: the space goes,
    # not the letter before it; Delete there takes the space after
    fresh(page)
    page.evaluate("window.rikuy.setTracking(true)")
    click_text(page, 'second', 6)
    for _ in range(6): page.keyboard.press('Backspace')
    settle(page, 150)
    caret = page.evaluate("(() => { const s = getSelection(); return s.anchorNode.data.slice(0, s.anchorOffset); })()")
    check('hunt: the word "second" deleted letter by letter: the caret after the space it stood after', caret.endswith('The '), caret)
    page.keyboard.press('Backspace'); settle(page, 150)
    check('hunt: one more Backspace takes a space ("The paragraph"), never the e of "The"', 'The paragraph has more words.' in src(page) and page.evaluate(N) == 1, src(page)[40:110])
    page.evaluate("window.rikuy.rejectAllChanges(false)"); settle(page, 200)
    check('hunt: and Reject All gives the bytes back', src(page) == DOC, src(page)[40:110])
    click_text(page, 'second', 6)
    for _ in range(6): page.keyboard.press('Backspace')
    page.keyboard.press('Delete'); settle(page, 150)
    check('hunt: Delete there takes the space after the caret, not the p of "paragraph"', 'The paragraph has more words.' in src(page), src(page)[40:110])
    page.keyboard.type('X'); settle(page, 150)
    check('hunt: and typing goes after the space', 'The Xparagraph has more words.' in src(page), src(page)[40:110])
    page.evaluate("window.rikuy.setTracking(false)")
    # (review of PR 119) a space typed at a source line's end, then Delete or Backspace: the
    # space or the line's end goes, never the next line's first letter; a word deleted at a line's
    # start, then Backspace; a control space; Ctrl+Backspace takes the word
    def keys(doc, at, k, typed=''):
        load_doc(page, WRAP(doc)); settle(page, 100)
        click_text(page, at[0], at[1])
        if typed: page.keyboard.type(typed)
        for x in k: page.keyboard.press(x)
        settle(page, 150)
        b = src(page)
        return b[b.index('document}\n') + 10:b.rindex('\n\\end{doc')]
    got = keys('The\nparagraph here.', ('The', 3), ['Delete'], ' ')
    check('hunt: a space typed at a line\'s end, then Delete: "The paragraph", not the p of the next line', got == 'The paragraph here.', got)
    got = keys('The\nparagraph here.', ('The', 3), ['Backspace'], ' ')
    check('hunt: and Backspace there takes the typed space', got == 'The\nparagraph here.', got)
    got = keys('The\nsecond paragraph.', ('second', 6), ['Backspace'] * 7)
    check('hunt: a word deleted at a line\'s start, then Backspace: the line\'s end goes ("The paragraph")', got == 'The paragraph.', got)
    got = keys('Dr.\\ second Smith.', ('second', 6), ['Backspace'] * 7)
    check('hunt: after a control space (\\ ) Backspace takes it whole, not its backslash alone', got == 'Dr. Smith.', got)
    got = keys('Dr.\\ second Smith.', ('second', 6), ['Backspace'] * 6 + ['Delete'])
    check('hunt: and Delete there takes the space after it, not the S of "Smith" (a space the browser does not draw)', got == 'Dr.\\ Smith.', got)
    # (second review) a CRLF file, a line that ends in a comment, a control space on the right
    got = keys('The\r\nparagraph here.', ('The', 3), ['Delete'], ' ')
    check('hunt: CRLF: a space typed at a line\'s end, then Delete: the line end goes, not the p', got == 'The paragraph here.', repr(got))
    got = keys('The\r\nsecond paragraph.', ('second', 6), ['Backspace'] * 7)
    check('hunt: CRLF: a word deleted at a line\'s start, then Backspace: \\r\\n goes whole, no lone \\r', got == 'The paragraph.', repr(got))
    for doc, keep in (('word % note\nsecond more.', '% note\n'), ('text%\nsecond more.', '%\n')):
        got = keys(doc, ('second', 6), ['Backspace'] * 7)
        check('hunt: after a line that ends in a comment, Backspace never joins the next line into it: ' + doc.split('\n')[0], keep in got and 'more.' in got.split('\n')[-1], repr(got))
    got = keys('Line second\\ next.', ('second', 6), ['Backspace'] * 7)
    check('hunt: a control space after the caret: Backspace takes the space before, not the e of Line', got == 'Line\\ next.', repr(got))
    got = keys('The\nparagraph here.', ('The', 3), ['Control+Backspace'], ' ')
    check('hunt: Ctrl+Backspace there takes the word before ("The "), not one space', got == '\nparagraph here.', got)
    # a change pressed in the Changes list is selected on the page: Reject then rejects that one
    fresh(page)
    page.evaluate("window.rikuy.setTracking(true)")
    edit(page, 'some words', 'few words'); edit(page, 'more words', 'many words')
    click_text(page, 'first paragraph', 0)
    page.evaluate("window.rikuy.toggleNav(true, 'changes')"); settle(page, 300)
    page.locator('#nav-body .chg-txt', has_text='many').first.click(); settle(page, 200)
    sel = page.evaluate('String(getSelection())')
    page.evaluate("window.rikuy.runCommand('change-reject')"); settle(page, 250)
    check('hunt: a change pressed in the Changes list is selected on the page, and Reject rejects that one', sel == 'many' and 'few words' in src(page) and 'more words' in src(page), (sel, src(page)[40:130]))
    page.evaluate("window.rikuy.setTracking(false)")
    # a comment pressed in the pane: the caret goes to it, and Delete Comment deletes that one
    fresh(page)
    click_text(page, 'first paragraph', 0)
    page.evaluate("window.rikuy.toggleNav(true, 'changes')"); settle(page, 300)
    page.locator('#nav-body .cm-head', has_text='Shorter').first.click(); settle(page, 200)
    page.evaluate("window.rikuy.runCommand('comment-delete')"); settle(page, 250)
    check('hunt: a comment pressed in the pane puts the caret there: Delete Comment deletes that one', src(page) == DOC.replace('% comment (Bo): Shorter?\n', ''), src(page)[-160:])
    page.evaluate("window.rikuy.toggleNav(false)")
    # Next Change goes in reading order: a chapter's file where \\input reads it
    fresh(page, {'main.tex': WRAP('Main text here.\n\\input{ch1}\n\nEnd text.'), 'ch1.tex': 'Chapter text in a file.\n'})
    page.evaluate("window.rikuy.setTracking(true)")
    for at, word in (('Chapter', 'New '), ('End', 'The '), ('Main', 'A ')):
        click_text(page, at, 0); page.keyboard.type(word); settle(page, 150)
    click_text(page, 'Main', 0)
    seen = []
    for _ in range(3):
        page.evaluate("window.rikuy.runCommand('change-next')"); settle(page, 150)
        seen.append(page.evaluate('String(getSelection())'))
    check('hunt: Next Change goes in reading order, the \\input file\'s change between the main file\'s two', seen == ['New ', 'The ', 'A '], seen)
    page.evaluate("window.rikuy.setTracking(false)")
    # the status bar counts what Word Count counts: the headings, a cell, a caption, a footnote
    load_doc(page, WRAP('\\section{Opening words}\nThe first paragraph has words.\\footnote{Two notes.}\n\n'
                        '\\begin{table}[h]\\centering\\begin{tabular}{ll}Cell one & Cell two\\\\\\end{tabular}\\caption{A caption}\\end{table}\n\n\\section{End}\nLast one.'))
    settle(page, 200, full=True)
    page.evaluate("window.rikuy.runCommand('word-count')"); settle(page, 300)
    dlg = page.evaluate("[...document.querySelectorAll('.rv-count tr')].map(r => r.textContent)")
    bar = page.inner_text('#st-words')
    check('hunt: the status bar gives the words Word Count gives (headings, cells, a caption and a footnote too): 18', bar == '18 words' and 'Words18' in dlg, (bar, dlg))
    page.locator('#rv-count-notes').uncheck(); settle(page, 150)
    bar = page.inner_text('#st-words')
    check('hunt: and without footnotes and captions as the box says, both: 14', bar == '14 words' and 'Words14' in page.evaluate("[...document.querySelectorAll('.rv-count tr')].map(r => r.textContent)"), bar)
    page.locator('#rv-count-notes').check(); page.keyboard.press('Escape'); settle(page, 150)
    select_text(page, 'Opening words'); settle(page, 200, full=True)
    check('hunt: a heading selected counts its words in the status bar: 2 of 18', page.inner_text('#st-words') == '2 of 18 words', page.inner_text('#st-words'))
    # (review of PR 119) Ctrl+A counts what the total counts: a word split over \textbf, a word the
    # line cut, the authors of a title apart
    load_doc(page, '\\documentclass{article}\n\\title{T}\\author{A. Author \\and B. Author}\n\\begin{document}\n\\maketitle\nA \\textbf{well}-known and \\emph{don\'t}s word. ' + ' '.join(['Extraordinarily'] * 60) + '\n\\end{document}\n')
    settle(page, 200, full=True)
    click_text(page, 'known', 0); page.keyboard.press('Control+a'); settle(page, 300, full=True)
    bar = page.inner_text('#st-words')
    check('hunt: Ctrl+A says as many words as the document has (well-known one word, the authors apart): 70 of 70', bar == '70 of 70 words', bar)
    check('hunt: no page errors', not errors, errors[:5])
    browser.close()


def r2_review(p):
    """(round 2) What a Word user met in Review after round 1, each failing before its fix."""
    browser, page, errors = open_page(p, width=1366, height=900)
    # Enter in the middle of a word with Track Changes on, then Reject at the caret: the paragraph
    # break alone goes. The words' diff listed "para words." taken out and "ra words." put in, with
    # the break in neither: Reject took the second and the rest of the paragraph was lost.
    D = WRAP('Alpha para words.\n\nOmega words here.\n\nThird para.\n\nFourth line here.')
    fresh(page, D)
    page.evaluate("window.rikuy.setTracking(true)")
    click_text(page, 'Fourth line', 7); page.keyboard.type('new '); settle(page, 200)
    click_text(page, 'para words', 2); page.keyboard.press('Enter'); settle(page, 300, full=True)
    check('r2_review: Enter in a word with Track Changes on is one change, the paragraph break',
          page.evaluate("window.rikuy.realChanges().map((c) => c.b)")[0] == '\n\n', page.evaluate("window.rikuy.realChanges().map((c) => [c.a, c.b])"))
    page.evaluate("window.rikuy.rejectHere()"); settle(page, 300, full=True)
    check('r2_review: Reject at the caret after it takes the break back, the words whole, the other change kept',
          src(page) == D.replace('Fourth line', 'Fourth new line'), repr(src(page)[40:]))
    fresh(page, D)
    page.evaluate("window.rikuy.setTracking(true)")
    click_text(page, 'Omega', 0); page.keyboard.press('Backspace'); settle(page, 300, full=True)
    j = src(page)
    page.evaluate("window.rikuy.rejectHere()"); settle(page, 300, full=True)
    check('r2_review: Backspace joining two paragraphs, then Reject: the paragraphs apart again', j != D and src(page) == D, repr(j[40:90]) + ' / ' + repr(src(page)[40:90]))
    # (round 4) Backspace joining a paragraph to the heading above it carries the heading's closing
    # brace to the paragraph's end: two changes in the text. One Reject put the brace back and left
    # the other, "\section{Head}\nBody text.}" (TeX's Extra }); one Accept left a change that,
    # rejected later, did the same. The changes of that one edit are now one change.
    H = WRAP('\\section{Head}\nBody text.\n\n\\section{Next}\n\\noindent\\textbf{Bold} start.\n\nOther words.')
    for name, at in (('a paragraph', 'Body'), ('a \\noindent\\textbf paragraph', 'Bold')):
        for how in ('rejectHere()', 'acceptHere()'):
            fresh(page, H)
            page.evaluate("window.rikuy.setTracking(true)")
            click_text(page, 'Other', 6); page.keyboard.type('new '); settle(page, 200)
            click_text(page, at, 0); page.keyboard.press('Backspace'); settle(page, 300, full=True)
            j = src(page)
            page.evaluate("window.rikuy." + how); settle(page, 300, full=True)
            if how == 'rejectHere()':
                check('r2_review: %s joined to the heading above with Track Changes on, one Reject: as it was, the other change kept' % name,
                      j != H.replace('Other ', 'Other new ') and src(page) == H.replace('Other ', 'Other new '), repr(j[40:120]) + ' / ' + repr(src(page)[40:120]))
            else:
                left = page.evaluate("window.rikuy.realChanges().map((c) => [c.a, c.b])")
                check('r2_review: %s joined to the heading above, one Accept: only the other change left' % name, left == [['', 'new ']], left)
    # (review of round 4) the changes taken together are those of the same edit, never the nearest:
    # two joins, then Reject at the second took the first join's brace (\section{Head ... over a
    # blank line, TeX's error); a word typed above, or inside the joined words, went with a Reject
    T2 = WRAP('\\section{Head}\nBody text one.\n\n\\section{Next}\nPara two has many more words in it, far away from the first one.\n\nOther.')
    for how in ('rejectHere()', 'acceptHere()'):
        fresh(page, T2); page.evaluate("window.rikuy.setTracking(true)")
        click_text(page, 'Body', 0); page.keyboard.press('Backspace'); settle(page, 300, full=True)
        click_text(page, 'Para two', 0); page.keyboard.press('Backspace'); settle(page, 300, full=True)
        page.evaluate("window.rikuy." + how); settle(page, 300, full=True)
        if how == 'rejectHere()':
            check('r2_review: two headings joined, Reject at the second: only the second back',
                  src(page) == T2.replace('{Head}\nBody text one.', '{Head Body text one.}'), repr(src(page)[40:200]))
        page.evaluate("window.rikuy.rejectAllChanges(false)"); settle(page, 300, full=True)
        want = T2 if how == 'rejectHere()' else T2.replace('{Next}\nPara two has many more words in it, far away from the first one.', '{Next Para two has many more words in it, far away from the first one.}')
        check('r2_review: two headings joined, %s at the second, then Reject All: the first back, the second as Accept left it' % how.split('(')[0], src(page) == want, repr(src(page)[40:200]))
    T3 = WRAP('Alpha words here.\n\n\\section{Head}\nBody text that is long enough to stand apart from the edit above it here.\n\nOther.')
    for name, edit, want in (('a word typed above it', lambda: (click_text(page, 'Alpha', 5), page.keyboard.type(' new')), 'Alpha new words'),
                             ('a word typed in the joined words', None, 'is very long')):
        fresh(page, T3); page.evaluate("window.rikuy.setTracking(true)")
        if edit: edit(); settle(page, 200)
        click_text(page, 'Body', 0); page.keyboard.press('Backspace'); settle(page, 300, full=True)
        if not edit: click_text(page, 'long enough', 0); page.keyboard.type('very '); settle(page, 200)
        click_text(page, 'Head', 2); page.evaluate("window.rikuy.rejectHere()"); settle(page, 300, full=True)
        s = src(page)
        check('r2_review: a join rejected keeps %s, a change of its own' % name, want in s and '\\section{Head}\n' in s and s.count('}') == T3.count('}'), repr(s[40:220]))
    # Backspace at the words after a review comment's line, or after a \\\\ and a comment: the words
    # meet and the comment keeps its own line. It was joined onto the text line ("here.% comment"),
    # where the pane no longer reads it, or deleted with the line ends round it.
    for name, doc, at, want in (
            ('the line after a review comment', 'Text here.\n% comment (Ana): note\n more.\n\nNext.', ('more.', 0), 'Text here.%\n% comment (Ana): note\nmore.\n\nNext.'),
            ('a line break and a comment', 'Line\\\\% note\n more.\n\nNext.', ('more.', 0), 'Line%\n% note\nmore.\n\nNext.'),
            ('a line break before a comment line', 'Line\\\\\n% comment (Bo): Shorter?\nmore.\n\nNext.', ('more.', 0), 'Line%\n% comment (Bo): Shorter?\nmore.\n\nNext.')):
        for crlf in (False, True):
            d = WRAP(doc).replace('\n', '\r\n') if crlf else WRAP(doc)
            fresh(page, d); click_text(page, *at); page.keyboard.press('Backspace'); settle(page, 250)
            w = WRAP(want).replace('\n', '\r\n') if crlf else WRAP(want)
            check('r2_review: Backspace at %s%s: the words meet, the comment on its own line' % (name, ' (CRLF)' if crlf else ''), src(page) == w, repr(src(page)[40:]))
        page.keyboard.type('X'); settle(page, 200)
        check('r2_review: the caret where the words met (%s)' % name, src(page) == WRAP(want).replace('\n', '\r\n').replace('%\r\n%', 'X%\r\n%', 1), repr(src(page)[40:]))
    fresh(page, WRAP('Text here.\n% comment (Ana): note\n more.\n\nNext.')); click_text(page, 'more.', 5)
    for k in range(6): page.keyboard.press('Backspace'); settle(page, 150)
    check('r2_review: a word after a comment line deleted letter by letter, then one more Backspace: the comment stays', '% comment (Ana): note\n' in src(page) and 'Text here.' in src(page), repr(src(page)[40:]))
    cs = page.evaluate("window.rikuy.allComments().map((c) => ({ s: c.s, text: c.body }))")
    check('r2_review: the review pane still finds the comment, its line where it was, on its own line',
          len(cs) == 1 and cs[0]['text'] == 'note' and src(page)[cs[0]['s']:].startswith('% comment (Ana): note\n') and src(page)[cs[0]['s'] - 1] == '\n' and src(page)[:cs[0]['s']].endswith('Text here.%\n'), (cs, repr(src(page)[40:])))
    check('r2_review: no page errors', not errors, errors[:3])
    browser.close()


def run():
    with sync_playwright() as p:
        hunt(p)
        browser, page, errors = open_page(p, width=1366, height=900)
        fresh(page)
        st = lambda: page.evaluate("document.getElementById('st-track').textContent")
        check('Track Changes is off at first, as in Word; the status bar says so', page.evaluate("window.rikuy.trackOn()") is False and st() == 'Track Changes: Off', st())
        # off: an edit is no change
        edit(page, 'some words', 'a few words')
        check('with Track Changes off an edit is no change', page.evaluate(N) == 0, page.evaluate(N))
        # Ctrl+Shift+E: on
        click_text(page, 'first paragraph', 0)
        page.keyboard.press('Control+Shift+E'); settle(page, 200)
        check('Ctrl+Shift+E turns it on; the status bar and the button say so', page.evaluate("window.rikuy.trackOn()") is True and st() == 'Track Changes: On' and page.evaluate("document.getElementById('rv-track').getAttribute('aria-pressed')") == 'true', st())
        check('turned on, the marks show: All Markup', page.evaluate("window.rikuy.markup()") == 'all')
        edit(page, 'more words', 'many words')
        edit(page, 'ends here', 'ends')
        # (the marks are painted 180 ms after the page is drawn again: marksSoon, src/app.js)
        settle(page, 300, full=True)
        check('with it on every edit is a change', page.evaluate(N) == 2, page.evaluate(N))
        check('marked on the page: insertions, deletions, bars', page.evaluate("(CSS.highlights.get('g-ins') || {size: 0}).size") >= 1 and page.evaluate("document.querySelectorAll('.del-mk').length") >= 1 and page.evaluate("document.querySelectorAll('.chg-bar').length") >= 1)
        page.screenshot(path=os.path.join(SHOTS, 'review-all-markup-1366.png'))
        # Display for Review
        page.evaluate("window.rikuy.setMarkup('simple')"); settle(page, 250)
        check('Simple Markup: the bars alone', page.evaluate("document.querySelectorAll('.chg-bar').length") >= 1 and not page.evaluate("CSS.highlights.get('g-ins')") and page.evaluate("document.querySelectorAll('.del-mk').length") == 0)
        page.evaluate("window.rikuy.setMarkup('none')"); settle(page, 250)
        check('No Markup: nothing', page.evaluate("document.querySelectorAll('.chg-bar').length") == 0)
        page.evaluate("window.rikuy.setMarkup('all')"); settle(page, 250)
        page.evaluate("window.rikuy.setMarkupShow('showIns', false)"); settle(page, 250)
        check('Show Markup without Insertions and Deletions: no change marks', page.evaluate("document.querySelectorAll('.chg-bar').length") == 0)
        page.evaluate("window.rikuy.setMarkupShow('showIns', true)"); settle(page, 250)
        # off again: the changes waiting stay, new edits are none
        page.keyboard.press('Control+Shift+E'); settle(page, 150)
        edit(page, 'The first', 'A first')
        check('off again: the two changes stay, the new edit is none', page.evaluate(N) == 2 and 'A first' in src(page), page.evaluate(N))
        edit(page, 'many words', 'many more words')
        check('an edit beside a change waiting, with tracking off, is no change: the waiting one stays as it was', page.evaluate(N) == 2 and page.evaluate("window.rikuy.realChanges().some(c => c.a === 'more' && c.b === 'many')"), page.evaluate("window.rikuy.realChanges().map(c => [c.a, c.b])"))
        # Previous and Next change, Accept and Reject
        click_text(page, 'A first', 0)
        page.evaluate("window.rikuy.runCommand('change-next')"); settle(page, 200)
        sel = page.evaluate("String(getSelection())")
        check('Next Change goes to the first change and selects it', sel == 'many', sel)
        page.evaluate("window.rikuy.runCommand('change-next')"); settle(page, 200)
        check('and the next', page.evaluate("window.rikuy.caretNow().p") > src(page).index('third'), page.evaluate("String(getSelection())"))
        page.evaluate("window.rikuy.runCommand('change-prev')"); settle(page, 200)
        check('Previous Change goes back', page.evaluate("String(getSelection())") == 'many', page.evaluate("String(getSelection())"))
        before = src(page)
        page.evaluate("window.rikuy.runCommand('change-reject')"); settle(page, 300)
        check('Reject (and move to next) puts the old word back (the untracked one stays), one change left', 'has more more words' in src(page) and page.evaluate(N) == 1, (page.evaluate(N), src(page)[60:140]))
        page.evaluate("window.rikuy.undo()"); settle(page, 250)
        check('one undo brings the change back byte for byte', src(page) == before and page.evaluate(N) == 2)
        click_text(page, 'many more', 2)
        page.evaluate("window.rikuy.runCommand('change-accept')"); settle(page, 300)
        check('Accept (and move to next): the next change selected', page.evaluate("window.rikuy.caretNow().p") > src(page).index('third'))
        check('Accept keeps the text and the change goes', src(page) == before and page.evaluate(N) == 1)
        page.evaluate("window.rikuy.acceptAllChanges(false)"); settle(page, 250)
        check('Accept All Changes: none left, the text as it was', page.evaluate(N) == 0 and src(page) == before)
        page.evaluate("window.rikuy.setTracking(true)"); edit(page, 'third', 'last'); edit(page, 'first', 'opening')
        page.evaluate("window.rikuy.rejectAllChanges(true)"); settle(page, 300)
        check('Reject All Changes and Stop Tracking: the text back, tracking off', src(page) == before and page.evaluate(N) == 0 and page.evaluate("window.rikuy.trackOn()") is False)
        check('the Accept and Reject buttons say there is nothing to do', page.evaluate("document.getElementById('rv-accept').disabled") is True)
        # ---- the hostile review of task 48 (py/track.py S1 to S6, M1 to M4, L7, L8) ----
        D2 = ('\\documentclass{article}\n\\begin{document}\n'
              'Alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu.\n\n'
              'Second paragraph stays here as it is.\n\\end{document}\n')
        chg = lambda: page.evaluate("window.rikuy.realChanges().map(c => [c.a, c.b])")
        U = lambda: (page.evaluate("window.rikuy.undo()"), settle(page, 150))
        R = lambda: (page.evaluate("window.rikuy.redo()"), settle(page, 150))
        T = lambda on: (page.evaluate("(o) => window.rikuy.setTracking(o)", on), settle(page, 80))
        def fresh2(track):
            fresh(page, D2); page.evaluate("(t) => { const g = window.rikuy; g.setBase({ t: Date.now(), label: 'Opened', files: g.files, track: t }); }", track)
        fresh2(True); edit(page, 'gamma', 'gamma NEWWORD'); T(False); U(); R()
        check('H2: a tracked insertion stays a change through Track Changes off, undo and redo', len(chg()) == 1 and chg()[0][0] == '' and chg()[0][1].strip() == 'NEWWORD', chg())
        fresh2(False)
        page.evaluate("""() => { const g = window.rikuy; const mine = new Map(g.files); const f = g.main; const s = g.files.get(f);
          const at = s.indexOf('delta'); g.closeGroup(); g.commit([{ f, s: at, e: at + 5, t: 'DELTA-FROM-ANA' }], null, 'merge'); g.closeGroup();
          g.setBase({ t: Date.now(), label: 'Before the changes from Ana', files: mine }); }""")
        settle(page, 150); U(); R()
        check('H1: a coauthor\'s merge undone and redone keeps its changes', chg() == [['delta', 'DELTA-FROM-ANA']], chg())
        fresh2(True); edit(page, 'beta', 'BETA2'); T(False); edit(page, 'lambda mu', 'lambda mu nu')
        check('H3: an untracked edit in a waiting change\'s line is no change', chg() == [['beta', 'BETA2']], chg())
        page.evaluate("window.rikuy.rejectAllChanges(false)"); settle(page, 200)
        check('H3: and Reject All keeps it', 'mu nu.' in src(page) and 'Alpha beta' in src(page), src(page)[40:140])
        fresh2(True); edit(page, 'Second', 'Secund'); T(False)
        page.evaluate("""() => { const g = window.rikuy; const f = g.main; const s = g.files.get(f); const ed = [];
          for (const w of ['Alpha', 'zeta']) { const at = s.indexOf(w); ed.push({ f, s: at, e: at + w.length, t: w.toUpperCase() }); }
          const at2 = s.indexOf('as it is'); ed.push({ f, s: at2, e: at2 + 2, t: 'AS' });
          g.closeGroup(); g.commit(ed, null, 'replace'); g.closeGroup(); }""")
        settle(page, 150)
        check('H3: a Replace All with tracking off: none of its edits is a change', chg() == [['Second', 'Secund']], chg())
        fresh2(False); edit(page, 'gamma', 'big gamma'); T(True); U()
        check('M1: an untracked edit undone with tracking on leaves no phantom change', chg() == [], chg())
        fresh2(True); edit(page, 'iota', 'IOTA5'); page.evaluate("window.rikuy.acceptAllChanges(false)"); settle(page, 150); U()
        check('M1: Accept is undone by Ctrl+Z, the change back, the text as it was', chg() == [['iota', 'IOTA5']] and 'IOTA5' in src(page), (chg(), src(page)[40:120]))
        # M2: a merge while changes of your own wait keeps yours
        fresh2(True); edit(page, 'kappa', 'KAPPA'); T(False)
        page.evaluate("""() => { const g = window.rikuy; const pend = g.realChanges().length > 0; const mine = new Map(g.files); const f = g.main; const s = g.files.get(f);
          const at = s.indexOf('eta theta'); g.closeGroup(); g.commit([{ f, s: at, e: at + 3, t: 'ETA' }], null, 'merge'); g.closeGroup();
          if (!pend) g.setBase({ t: Date.now(), label: 'x', files: mine }); }""")
        settle(page, 150)
        check('M2: bringing a coauthor\'s copy back keeps your own changes beside theirs', sorted(chg()) == [['eta', 'ETA'], ['kappa', 'KAPPA']], chg())
        # M3: another tab's text with tracking off here is no absorbed edit; its base comes from storage
        fresh2(False)
        edit(page, 'mu.', 'mu, from the other tab.', 'other-tab')
        check('M3: another tab\'s edits are never absorbed', len(chg()) == 1, chg())
        page.evaluate("(async () => { const g = window.rikuy; g.base.track = true; await g.saveBase(true); g.base.track = false; await g.rvReloadBase(); })()"); settle(page, 300)
        check('M3: and the base and its switch are read back as that tab left them', page.evaluate("window.rikuy.trackOn()") is True)
        # M4: leaving writes the base at once
        fresh2(False); T(True); edit(page, 'Alpha', 'Alphas'); T(False); edit(page, 'theta', 'thetas')
        waiting = page.evaluate("!!window.rikuy.baseSaveT")
        page.evaluate("(() => { const g = window.rikuy; g.unsaved = true; g.leaving(); })()"); settle(page, 200)
        check('M4: leaving the page writes the base that was waiting to be saved', waiting and not page.evaluate("window.rikuy.baseSaveT"), waiting)
        # L7: a compared version stays tracked
        page.evaluate("(async () => { const g = window.rikuy; const v = await g.snapshot('L7', { force: true, named: true }); await g.compareWith(v); })()"); settle(page, 300)
        check('L7: comparing with a version tracks from it', page.evaluate("window.rikuy.trackOn()") is True)
        T(False)
        toast = page.evaluate("[...document.querySelectorAll('.toast, #toast')].map(e => e.textContent).join(' ')")
        check('V-L3: comparing says Track Changes is now on', 'Track Changes is on' in toast, toast[:200])
        # V-M1 (v2/track2.py T9): the one word between two waiting changes a word apart
        fresh2(True); edit(page, 'Alpha', 'Omega'); edit(page, 'gamma', 'Gamma'); T(False); edit(page, 'beta', 'BETA')
        page.evaluate("window.rikuy.rejectAllChanges(false)"); settle(page, 200)
        check('V-M1: Reject All keeps an untracked edit of the word between two changes', 'Alpha BETA gamma' in src(page), src(page)[40:100])
        page.evaluate("(() => { const g = window.rikuy; delete g.prefs.markup; g.prefs.marks = true; g.reviewStatusInstall(); })()")
        check('L8: the old setting (prefs.marks) taken over once as All Markup', page.evaluate("window.rikuy.markup()") == 'all')
        page.evaluate("window.rikuy.setMarkup('none')")
        # comments
        fresh(page)
        click_text(page, 'first paragraph', 0)
        page.evaluate("window.rikuy.runCommand('comment-next')"); settle(page, 250)
        check('Next Comment: to the line Ana\'s comment is on', page.evaluate("window.rikuy.commentHere() && window.rikuy.commentHere().who") == 'Ana')
        page.evaluate("window.rikuy.runCommand('comment-next')"); settle(page, 250)
        check('then Bo\'s', page.evaluate("window.rikuy.commentHere() && window.rikuy.commentHere().who") == 'Bo')
        page.evaluate("window.rikuy.runCommand('comment-prev')"); settle(page, 250)
        check('Previous Comment: back to Ana\'s', page.evaluate("window.rikuy.commentHere() && window.rikuy.commentHere().who") == 'Ana')
        page.evaluate("window.rikuy.runCommand('comment-delete')"); settle(page, 250)
        check('Delete: the comment and its reply go, nothing else', src(page) == DOC.replace('% comment (Ana) on "second": Is this right?\n% reply (Pedro): Yes.\n', ''), src(page))
        page.evaluate("window.rikuy.undo()"); settle(page, 200)
        check('one undo, byte for byte', src(page) == DOC)
        page.evaluate("window.rikuy.runCommand('comment-delete-all')"); settle(page, 250)
        check('Delete All Comments: every comment line, one step', '% comment' not in src(page) and '% reply' not in src(page) and page.evaluate("window.rikuy.hist.length") >= 1)
        page.evaluate("window.rikuy.undo()"); settle(page, 200)
        check('and one undo brings them all back', src(page) == DOC)
        click_text(page, 'third paragraph', 0)
        page.evaluate("window.rikuy.runCommand('comment-edit')"); settle(page, 250)
        page.fill('.pop-comment textarea', 'Much shorter, please.')
        page.locator('.pop-comment').get_by_role('button', name='Save', exact=True).click(); settle(page, 250)
        check('Edit Comment rewrites its words only', src(page) == DOC.replace('% comment (Bo): Shorter?', '% comment (Bo): Much shorter, please.'), src(page)[-120:])
        page.evaluate("window.rikuy.undo()"); settle(page, 200)
        # (review M2) a comment in base32, as a reader of a comments only link writes it: Edit
        # Comment writes the line again whole, in that form, with the new words
        import base64
        b32 = lambda s: base64.b32encode(s.encode()).decode().rstrip('=') or '0'
        line32 = lambda body: '% comment32 ' + b32('Bo') + ' 0 ' + b32(body)
        safe_doc = DOC.replace('% comment (Bo): Shorter?', line32('Shorter?'))
        fresh(page, safe_doc)
        click_text(page, 'third paragraph', 0)
        page.evaluate("window.rikuy.runCommand('comment-edit')"); settle(page, 250)
        check('Edit Comment on a comment in base32 shows its words', page.input_value('.pop-comment textarea') == 'Shorter?', page.input_value('.pop-comment textarea'))
        page.fill('.pop-comment textarea', 'Much shorter, please.')
        page.locator('.pop-comment').get_by_role('button', name='Save', exact=True).click(); settle(page, 250)
        check('and writes its line again, in base32, with the new words', src(page) == safe_doc.replace(line32('Shorter?'), line32('Much shorter, please.')), src(page)[-160:])
        page.evaluate("window.rikuy.undo()"); settle(page, 200)
        check('one undo, byte for byte', src(page) == safe_doc)
        # (R4) a comment on words with a colon in them ("ends: here"): Edit Comment wrote the new
        # words from that colon on, cutting the line, and the comment was gone from the list
        colon_doc = DOC.replace('% comment (Bo): Shorter?', '% comment (Bo) on "ends: here": Shorter?')
        fresh(page, colon_doc)
        click_text(page, 'third paragraph', 0)
        page.evaluate("window.rikuy.runCommand('comment-edit')"); settle(page, 250)
        page.fill('.pop-comment textarea', 'Much shorter, please.')
        page.locator('.pop-comment').get_by_role('button', name='Save', exact=True).click(); settle(page, 250)
        check('R4: Edit Comment on quoted words with a colon rewrites its words only, the comment still listed', src(page) == colon_doc.replace('": Shorter?', '": Much shorter, please.')
              and ['Bo', 'Much shorter, please.'] in page.evaluate("window.rikuy.allComments().map((c) => [c.who, c.body])"), src(page)[-140:])
        fresh(page)
        click_text(page, 'third paragraph', 0)
        r = page.evaluate("(() => { const r = getSelection().getRangeAt(0).getBoundingClientRect(); return [r.left, r.top]; })()")
        # (and the comments' marks, painted 200 ms after the pages were drawn: commentsSoon, src/app.js)
        page.mouse.click(r[0] + 2, r[1] + 4, button='right'); settle(page, 250, full=True)
        check('the right click menu on a commented line has Edit Comment', page.locator('.pop-ctx').get_by_role('menuitem', name='Edit Comment').count() == 1)
        page.keyboard.press('Escape')
        check('the margin shows the comments', page.evaluate("document.querySelectorAll('.cm-mark').length") == 2)
        page.evaluate("window.rikuy.runCommand('comments-show')"); settle(page, 250)
        check('Show Comments off: no marks for them', page.evaluate("document.querySelectorAll('.cm-mark').length") == 0)
        page.evaluate("window.rikuy.runCommand('comments-show')"); settle(page, 250)
        # Inspect Document
        page.evaluate("window.rikuy.runCommand('inspect-document')"); settle(page, 250)
        txt = page.evaluate("document.querySelector('.rv-inspect').textContent")
        check('Inspect Document lists the comments with their authors', '2 threads, by Ana, Pedro, Bo' in txt, txt)
        page.locator('.rv-inspect').get_by_role('button', name='Remove All').click(); settle(page, 250)
        check('and removes them at a click', '% comment' not in src(page))
        page.evaluate("window.rikuy.undo()"); settle(page, 200)
        # Word Count
        page.keyboard.press('Escape')
        click_text(page, 'first paragraph', 0)
        page.keyboard.press('Control+Shift+G'); settle(page, 300)
        rows = page.evaluate("Object.fromEntries([...document.querySelectorAll('.rv-stats tr')].map(r => [r.cells[0].textContent, r.cells[1].textContent]))")
        check('Ctrl+Shift+G: Word Count with pages, words, characters, paragraphs, lines', rows.get('Pages') == '1' and rows.get('Words') == '17' and rows.get('Paragraphs') == '3' and rows.get('Lines') == '3', rows)
        # (Word counts no paragraph mark among the characters)
        check('characters with and without spaces', rows.get('Characters (with spaces)') == str(len('The first paragraph has some words.The second paragraph has more words.The third paragraph ends here.')) and int(rows.get('Characters (no spaces)')) == len('Thefirstparagraphhassomewords.Thesecondparagraphhasmorewords.Thethirdparagraphendshere.'), rows)
        page.screenshot(path=os.path.join(SHOTS, 'review-wordcount-1366.png'))
        page.keyboard.press('Escape')
        select_text(page, 'second paragraph has')
        page.evaluate("window.rikuy.runCommand('word-count')"); settle(page, 300)
        rows = page.evaluate("Object.fromEntries([...document.querySelectorAll('.rv-stats tr')].map(r => [r.cells[0].textContent, r.cells[1].textContent]))")
        cap = page.evaluate("document.querySelector('.rv-stats caption').textContent")
        check('of a selection: its own numbers', cap == 'Statistics of the selection' and rows.get('Words') == '3' and rows.get('Characters (with spaces)') == '20', (cap, rows))
        page.keyboard.press('Escape')
        # (a short window: the focus on Close scrolled the dialog down past its title)
        page.set_viewport_size({'width': 1280, 'height': 640}); settle(page, 200)
        page.evaluate("window.rikuy.runCommand('word-count')"); settle(page, 400)
        wc = page.evaluate("(() => { const d = document.querySelector('.rv-count'); const h = d.querySelector('.pop-h').getBoundingClientRect(); return [d.scrollTop, h.top >= d.getBoundingClientRect().top - 1]; })()")
        check('Word Count opens at its title in a short window', wc[0] == 0 and wc[1], wc)
        page.keyboard.press('Escape')
        page.set_viewport_size({'width': 1366, 'height': 900}); settle(page, 200)
        fn = DOC.replace('some words.', 'some words.\\footnote{A note of five words.}')
        load_doc(page, fn); settle(page, 200)
        page.evaluate("window.rikuy.runCommand('word-count')"); settle(page, 300)
        w1 = page.evaluate("[...document.querySelectorAll('.rv-stats tr')].find(r => r.cells[0].textContent === 'Words').cells[1].textContent")
        page.click('#rv-count-notes'); settle(page, 200)
        w2 = page.evaluate("[...document.querySelectorAll('.rv-stats tr')].find(r => r.cells[0].textContent === 'Words').cells[1].textContent")
        check('Include footnotes and captions counts the footnote\'s words, unticked not', w1 == '22' and w2 == '17', (w1, w2))
        page.click('#rv-count-notes'); page.keyboard.press('Escape')
        # Compare with a file
        fresh(page)
        other = DOC.replace('first paragraph', 'opening paragraph').replace('ends here', 'stops')
        tmpd = tempfile.mkdtemp()
        fp = os.path.join(tmpd, 'other.tex'); open(fp, 'w').write(other)
        with page.expect_file_chooser() as fc:
            page.evaluate("window.rikuy.runCommand('compare-file')")
        # (the file is read with File.text(), no timer: the base it makes is the step's end)
        fc.value.set_files(fp); until(page, "() => window.rikuy.base && window.rikuy.base.label.startsWith('Compared with')", timeout=500); settle(page, 500)
        check('Compare with a File: its differences are changes to accept or reject', page.evaluate(N) == 2 and page.evaluate("window.rikuy.base.label") == 'Compared with other.tex', page.evaluate(N))
        page.evaluate("window.rikuy.rejectAllChanges(false)"); settle(page, 300)
        check('rejecting them all gives that file\'s text', src(page) == other)
        # Download with Markup: the changes package's marks, the project untouched
        fresh(page)
        page.evaluate("window.rikuy.setTracking(true)")
        edit(page, 'some words', 'some good words'); edit(page, 'more words', 'words'); edit(page, 'ends here', 'stops here')
        cur = src(page)
        with page.expect_download() as dl:
            page.evaluate("window.rikuy.runCommand('markup-copy')")
        mp = os.path.join(tmpd, 'markup.tex'); dl.value.save_as(mp)
        mt = open(mp, encoding='utf8').read()
        check('Download with Markup: \\added, \\deleted, \\replaced and the comments as \\todo', '\\usepackage{changes}\n\\usepackage{todonotes}\n\\begin{document}' in mt and '\\added{good }' in mt and '\\deleted{more }' in mt and '\\replaced{stops}{ends}' in mt and '\\todo[inline]{Ana: Is this right?}%' in mt, mt)
        check('the project itself is untouched', src(page) == cur)
        # M6: only prose is marked: never the preamble, a label, a citation key or math
        fresh(page, '\\documentclass{article}\n\\usepackage{amsmath}\n% comment (Pre): in the preamble\n\\begin{document}\nSee \\label{sec:old} and \\cite{smith2020} for $x+y$ in a sentence that ends here.\n\\end{document}\n')
        page.evaluate("window.rikuy.setTracking(true)")
        edit(page, '{amsmath}', '{amsmath,amssymb}'); edit(page, 'sec:old', 'sec:new'); edit(page, 'smith2020', 'smith2021'); edit(page, 'x+y', 'x+z'); edit(page, 'here', 'there')
        with page.expect_download() as dl2:
            page.evaluate("window.rikuy.runCommand('markup-copy')")
        mp2 = os.path.join(tmpd, 'markup2.tex'); dl2.value.save_as(mp2)
        m2 = open(mp2, encoding='utf8').read()
        check('M6: Download with Markup marks prose only, never the preamble, a label, a citation or math', '\\usepackage{amsmath,amssymb}' in m2 and '\\label{sec:new}' in m2 and '\\cite{smith2021}' in m2 and '$x+z$' in m2 and '\\replaced{there}{here}' in m2 and '% comment (Pre): in the preamble' in m2 and m2.count('\\added') + m2.count('\\deleted') + m2.count('\\replaced') == 1, m2)
        fresh(page)
        # the build always makes dist/tex for the worker's own files; a TeX tree is there only with tree.wasm
        if os.path.exists(os.path.join(ROOT, 'dist', 'tex', 'tree.wasm')) and os.path.exists(os.path.join(ROOT, 'dev', 'texrun.py')) and os.environ.get('RIKUY_NO_COMPILE') != '1':
            d2 = tempfile.mkdtemp(); open(os.path.join(d2, 'main.tex'), 'w').write(mt)
            r = subprocess.run([sys.executable, os.path.join(ROOT, 'dev', 'texrun.py'), d2, 'main.tex', 'pdflatex', '240'], env={**os.environ, 'RIKUY_DIST': os.path.join(ROOT, 'dist')}, capture_output=True, text=True, timeout=600)
            out = r.stdout + r.stderr
            # (what it saw without the compile's time, which differs from run to run)
            check('and it compiles in the page with pdfLaTeX (TeX\'s own changes and todonotes)', 'ok=True' in out and 'pdf=None' not in out, re.sub(r' ms=\d+', '', out)[-400:])
        # Read Aloud, with the browser's voices (a stand in that records them)
        page.evaluate("""(() => { window.__said = []; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() { window.__said.push('cancel'); }, speak(u) { window.__said.push([u.lang, u.text]); setTimeout(() => u.onend && u.onend(), 5); } } });
          Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, writable: true, value: function (t) { this.text = t; } }); })()""")
        click_text(page, 'second paragraph', 0)
        page.keyboard.press('Control+Alt+Space'); settle(page, 300)
        said = page.evaluate("window.__said")
        check('Read Aloud reads from the caret on, in the document\'s language', said and said[1][0] == 'en-US' and said[1][1].startswith('second paragraph'), said[:3])
        # V-M2: two tabs on one project: one's Track Changes switch and Accept reach the other
        fresh(page)
        # (the project's write goes out as leaving() returns; the base's after its read: stored())
        n = page.evaluate(BASE_N)
        page.evaluate("(() => { const g = window.rikuy; g.unsaved = true; g.leaving(); g.saveBase(true, true); })()"); stored(page, n, 400); settle(page, 400)
        pb = page.context.new_page()
        pb.goto('https://rikuy.test/')
        pb.wait_for_function('window.rikuy && document.querySelector(".page .it") && document.getElementById("boot").hidden && window.rikuy.base', timeout=20000)
        settle(pb, 500)
        check('V-M2: the second tab opened the same project', pb.evaluate("window.rikuy.src(window.rikuy.main)") == src(page))
        n = page.evaluate(BASE_N)
        page.bring_to_front(); page.evaluate("window.rikuy.setTracking(true)"); stored(page, n, 400); settle(page, 400)
        n = page.evaluate(BASE_N)
        pb.bring_to_front(); pb.evaluate("window.rikuy.adoptOtherTab()"); adopted(pb, n, 500); settle(pb, 500)
        check('V-M2: Track Changes turned on in one tab is on in the other once it is back', pb.evaluate("window.rikuy.trackOn()") is True)
        pb.evaluate("(() => { const g = window.rikuy, f = g.main, s = g.files.get(f), at = s.indexOf('more words'); g.closeGroup(); g.commit([{ f, s: at, e: at + 4, t: 'many' }], null, 'type'); g.closeGroup(); g.unsaved = true; g.leaving(); })()")
        settle(pb, 400)
        page.bring_to_front(); page.evaluate("window.rikuy.adoptOtherTab()"); settle(page, 700)
        check('V-M2: its typing is a change in the first tab too, whose switch stays on', 'many words' in src(page) and page.evaluate("window.rikuy.trackOn()") is True and page.evaluate("window.rikuy.realChanges().length") == 1, page.evaluate("window.rikuy.realChanges().map(c => [c.a, c.b])"))
        n = page.evaluate(BASE_N)
        page.evaluate("window.rikuy.acceptAllChanges(false)"); stored(page, n, 400); settle(page, 400)
        n = page.evaluate(BASE_N)
        pb.bring_to_front(); pb.evaluate("window.rikuy.adoptOtherTab()"); adopted(pb, n, 600); settle(pb, 600)
        check('V-M2: an Accept in one tab is accepted in the other', pb.evaluate("window.rikuy.realChanges().length") == 0, pb.evaluate("window.rikuy.realChanges().map(c => [c.a, c.b])"))
        pb.close()
        check('no page errors', not errors, errors[:5])
        browser.close()

        # the Review tab, its menus and the status bar at 1920 and 1366, light and dark; then a phone
        for w, h, dark in ((1920, 1080, False), (1920, 1080, True), (1366, 900, True)):
            browser, page, errors = open_page(p, width=w, height=h, dark=dark)
            fresh(page); page.evaluate("window.rikuy.setTracking(true)"); edit(page, 'more words', 'many words')
            page.get_by_role('tablist', name='Ribbon', exact=True).get_by_role('tab', name='Review', exact=True).click(); settle(page, 300)
            page.screenshot(path=os.path.join(SHOTS, 'review-tab-%d%s.png' % (w, '-dark' if dark else '')))
            page.evaluate("window.rikuy.runCommand('display-for-review')"); settle(page, 250)
            page.screenshot(path=os.path.join(SHOTS, 'review-display-%d%s.png' % (w, '-dark' if dark else '')))
            check('%d px%s: Display for Review\'s menu, the mode checked' % (w, ' dark' if dark else ''), page.evaluate("[...document.querySelectorAll('.pop [role=menuitemradio][aria-checked=true]')].map(e => e.textContent.trim())") == ['All Markup'])
            page.keyboard.press('Escape')
            check('%d px%s: no page errors' % (w, ' dark' if dark else ''), not errors, errors[:5])
            browser.close()
        for w, h in ((390, 844), (360, 740)):
            browser, page, errors = open_page(p, width=w, height=h, touch=True)
            fresh(page)
            # (a phone's tabs are a list to choose from)
            page.select_option('#rb-tabsel', 'review'); settle(page, 300)
            btn = page.locator('#rv-track')
            if not btn.is_visible():
                # (folded: through its group's button)
                tap(page, page.locator('#rv-track').locator('xpath=ancestor::*[contains(@class, "rb-grp")]').locator('.rb-gbtn'))
                page.locator('.pop').get_by_role('menuitemcheckbox', name='Track Changes').tap()
            else:
                tap(page, btn)
            settle(page, 250)
            check('%d px: Track Changes by a tap' % w, page.evaluate("window.rikuy.trackOn()") is True)
            edit(page, 'more words', 'many words')
            check('%d px: and the edit is a change' % w, page.evaluate(N) == 1)
            small = page.evaluate("[...document.querySelectorAll('#rp-review button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 44 && b.getBoundingClientRect().width > 0).map(b => b.id || b.getAttribute('aria-label'))")
            check('%d px: the Review tab\'s controls are 44 px targets' % w, not small, small)
            page.evaluate("window.rikuy.runCommand('word-count')"); settle(page, 300)
            box = page.evaluate("(() => { const r = document.querySelector('.rv-count').getBoundingClientRect(); return [r.left, r.right, innerWidth]; })()")
            check('%d px: Word Count inside the screen' % w, box[0] >= 0 and box[1] <= box[2], box)
            page.screenshot(path=os.path.join(SHOTS, 'review-phone-%d.png' % w))
            check('%d px: no sideways scroll' % w, page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
            check('%d px: no page errors' % w, not errors, errors[:5])
            browser.close()

        r4(p)
        r2_review(p)

    bad = [r for r in results if not r[1]]
    print(f"{len(results) - len(bad)}/{len(results)} passed")
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    if sys.argv[1:] in (['r4'], ['hunt'], ['r2_review']):
        with sync_playwright() as p:
            {'r4': r4, 'hunt': hunt, 'r2_review': r2_review}[sys.argv[1]](p)
        bad = [r for r in results if not r[1]]
        print(f"{len(results) - len(bad)}/{len(results)} passed")
        sys.exit(1 if bad else 0)
    run()
