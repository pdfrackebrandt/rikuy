"""File, New's template tiles, a picture of each template's first page as the page draws it (Word
shows its templates so): each template opened in the built page (dist/), its first page drawn at
twice the tile's size, cut to a few greys and written to build/templates/<id>.png, which build.mjs
names by hash and src/ui/fileview.js shows. Run after a template or the page's drawing changes:

    npm run build && python3 dev/template_thumbs.py

Needs Pillow and Playwright (test/browser.py's open_page)."""
import io, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'test'))
from browser import open_page, settle, ROOT
from playwright.sync_api import sync_playwright
from PIL import Image

OUT = os.path.join(ROOT, 'build', 'templates')
IDS = ['article', 'report', 'book', 'letter', 'scrartcl', 'beamer', 'exam', 'cv']
# (the tile's sheet, 96 by 124 CSS pixels, drawn at twice that for sharp screens)
BOX = (192, 248)

os.makedirs(OUT, exist_ok=True)
with sync_playwright() as p:
    browser, page, errors = open_page(p, width=1400, height=2600)
    for tid in IDS:
        page.evaluate('(t) => window.rikuy.runCommand("new-template", t)', tid)
        settle(page, 900)
        # (no caret, no selected placeholder, no spelling marks, no message over the page)
        page.evaluate("() => { getSelection().removeAllRanges(); document.activeElement && document.activeElement.blur(); if (window.CSS && CSS.highlights) CSS.highlights.clear(); const t = document.getElementById('toast'); if (t) t.hidden = true; }")
        settle(page, 200)
        shot = page.locator('#pages .page').first.screenshot()
        im = Image.open(io.BytesIO(shot)).convert('L')
        im.thumbnail(BOX, Image.LANCZOS)
        # (the text's strokes, thinner than a pixel at this size, made darker so the page reads)
        im = im.point(lambda v: int(255 * (v / 255) ** 3))
        # (sixteen greys: a page's text and rules, a few kilobytes)
        im = im.quantize(16, method=Image.Quantize.MEDIANCUT) if hasattr(Image, 'Quantize') else im.quantize(16)
        path = os.path.join(OUT, tid + '.png')
        im.save(path, optimize=True)
        print(tid, im.size, os.path.getsize(path), 'bytes')
    print('errors:', errors)
    browser.close()
