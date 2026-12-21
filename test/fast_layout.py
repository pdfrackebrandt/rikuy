r"""Incremental layoutPass (trySwap) & reflow regression tests:
- height-unchanged edits hit trySwap and match forced full layoutPass(true)
- height-changed edits push and pull page breaks accurately
- multi-page reflow via Enter updates page counts and page numbers
- footnotes, floats, running headers (\pagestyle{headings}), and cross-references stay exact"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, load_doc
from playwright.sync_api import sync_playwright

passed = failed = 0
def check(name, cond, detail=''):
    global passed, failed
    if cond:
        passed += 1
        print('PASS', name)
    else:
        failed += 1
        print('FAIL', name, detail)

def page_snapshot(page):
    return page.evaluate('''() => {
      const pages = [...document.querySelectorAll('#pages .page')];
      return pages.map((p, i) => ({
        i,
        head: (p.querySelector('.hd') || {}).textContent || '',
        foot: (p.querySelector('.ft') || {}).textContent || '',
        items: [...p.querySelectorAll('.flow > .it')].map((el) => ({
          cls: el.className,
          text: el.textContent.slice(0, 60),
          top: Math.round(el.getBoundingClientRect().top - p.getBoundingClientRect().top),
          h: Math.round(el.getBoundingClientRect().height)
        })),
        fns: [...p.querySelectorAll('.fns .fn')].map((f) => f.textContent.trim())
      }));
    }''')

def place_caret(page, selector, index=0, offset=3):
    page.evaluate('''([sel, idx, off]) => {
      const els = [...document.querySelectorAll(sel)];
      const el = els[idx < 0 ? els.length + idx : idx];
      const sp = el.matches('span.t') ? el : el.querySelector('span.t');
      const r = document.createRange();
      r.setStart(sp.firstChild, Math.min(off, sp.firstChild.length));
      r.collapse(true);
      document.getElementById('pages').focus();
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      sp.scrollIntoView({ block: 'center' });
    }''', [selector, index, offset])

with sync_playwright() as p:
    b, page, errors = open_page(p, 1400, 1000, motion=False)

    # 1. Height-unchanged edit hits trySwap and matches forced full layoutPass(true)
    paras = ['Paragraph %d with enough plain words to sit on one or two lines cleanly.' % i for i in range(40)]
    doc1 = '\\documentclass[11pt]{article}\n\\begin{document}\n\\section{Intro}\n' + '\n\n'.join(paras) + '\n\\end{document}\n'
    load_doc(page, doc1)
    page.wait_for_timeout(400)
    page.evaluate('''() => {
      window.__planCalls = 0; window.__swapHits = 0;
      const lp = window.rikuy.layout;
      const origPlan = lp.plan.bind(lp);
      lp.plan = function(...a) { window.__planCalls++; return origPlan(...a); };
      const origSwap = lp.trySwap.bind(lp);
      lp.trySwap = function(...a) { const r = origSwap(...a); if (r) window.__swapHits++; return r; };
    }''')
    place_caret(page, '#pages .it.p', 5, 4)
    page.keyboard.type('x', delay=40)
    page.wait_for_timeout(150)
    swaps, plans = page.evaluate('[window.__swapHits, window.__planCalls]')
    snap_fast = page_snapshot(page)
    page.evaluate('() => window.rikuy.layoutPass(true)')
    snap_full = page_snapshot(page)
    check('height-unchanged edit hits trySwap without plan()', swaps >= 1 and plans == 0, (swaps, plans))
    check('height-unchanged trySwap matches forced full layoutPass(true)', snap_fast == snap_full)
    # Undo restores original text and layout
    page.keyboard.press('Control+z')
    page.wait_for_timeout(150)
    check('undo after trySwap restores source', 'Paraxgraph 5' not in page.evaluate('window.rikuy.src(window.rikuy.main)'))

    # 2. Height-changed edit pushes and pulls a page break
    load_doc(page, doc1)
    page.wait_for_timeout(400)
    p0_before = page.evaluate("document.querySelectorAll('#pages .page')[0].querySelectorAll('.flow > .it').length")
    total_before = page.evaluate("document.querySelectorAll('#pages .page').length")
    # Type a long burst into the last paragraph on page 1 so it wraps and pushes across the page break
    place_caret(page, '#pages .page:first-child .flow > .it.p', -1, 5)
    burst = ' additional words that force several new wrapped lines on the first page ' * 5
    page.keyboard.insert_text(burst)
    page.wait_for_timeout(200)
    snap_after_push = page_snapshot(page)
    page.evaluate('() => window.rikuy.layoutPass(true)')
    snap_after_push_full = page_snapshot(page)
    check('height-changed edit pushing page break matches full layout', snap_after_push == snap_after_push_full)
    # Undo pulls the page break back
    page.keyboard.press('Control+z')
    page.wait_for_timeout(200)
    p0_restored = page.evaluate("document.querySelectorAll('#pages .page')[0].querySelectorAll('.flow > .it').length")
    total_restored = page.evaluate("document.querySelectorAll('#pages .page').length")
    check('undo pulls page break back to original counts', p0_restored == p0_before and total_restored == total_before, (p0_restored, p0_before, total_restored, total_before))

    # 3. Multi-page reflow via Enter updates page count and \thepage
    place_caret(page, '#pages .it.p', 2, 10)
    for _ in range(6):
        page.keyboard.press('Enter')
        page.keyboard.type('New reflow paragraph line.', delay=15)
    page.wait_for_timeout(200)
    snap_reflow = page_snapshot(page)
    page.evaluate('() => window.rikuy.layoutPass(true)')
    check('multi-page Enter reflow matches full layout', snap_reflow == page_snapshot(page))

    # 4. Footnotes, floats, running headers (\pagestyle{headings}), and cross-references
    doc2 = (
        '\\documentclass[11pt]{article}\n'
        '\\pagestyle{headings}\n'
        '\\begin{document}\n'
        '\\section{Alpha Heading}\\label{sec:alpha}\n'
        'First paragraph referencing Section~\\ref{sec:alpha} with a footnote\\footnote{Footnote text here.}.\n\n'
        '\\begin{figure}[h]\n\\centering\nFigure body box.\n\\caption{Sample figure}\\label{fig:one}\n\\end{figure}\n\n'
        + '\n\n'.join(['Filler paragraph %d referencing Figure~\\ref{fig:one} to span multiple pages cleanly.' % i for i in range(45)])
        + '\n\\end{document}\n'
    )
    load_doc(page, doc2)
    page.wait_for_timeout(400)
    # Edit the heading and verify running header on page 2 updates!
    place_caret(page, '#pages .it.h', 0, 5)
    page.keyboard.type('Z', delay=40)
    page.wait_for_timeout(200)
    hd2 = page.evaluate("(document.querySelectorAll('#pages .page')[1].querySelector('.hd') || {}).textContent || ''")
    check('running header updates after heading edit', 'ALPHAZ' in hd2.upper(), hd2)
    # Edit a plain paragraph on page 2 and verify footnote, float, cross-ref, and header stay intact
    place_caret(page, '#pages .it.p', 20, 4)
    page.keyboard.type('Q', delay=40)
    page.wait_for_timeout(150)
    snap2 = page_snapshot(page)
    page.evaluate('() => window.rikuy.layoutPass(true)')
    check('footnotes/floats/headers/refs doc matches full layout after edit', snap2 == page_snapshot(page))
    fn_text = page.evaluate("document.querySelector('#pages .fns .fn').textContent")
    check('footnote intact after edits', 'Footnote text here.' in fn_text, fn_text)
    # 5. Hybrid rust/line fast-load estimation, frame-1 exact DOM, idle refinement & settled parity
    line_loaded = page.evaluate('() => window.rikuy.line && window.rikuy.line.load()')
    check('rust/line Wasm loaded for hybrid test', bool(line_loaded))
    sample_paras = [
        'In macroeconomic policy analysis, dynamic stochastic general equilibrium models provide a coherent framework for evaluating monetary shocks across households and firms.',
        'Empirical evidence from cross-country panel datasets suggests that institutional quality strongly conditions the long-run multiplier of public investment during slack.',
        'When estimating structural parameters with generalized method of moments, weak identification can distort point estimates unless robust inference procedures are employed.',
    ]
    long_parts = [
        '\\documentclass[11pt]{article}',
        '\\begin{document}',
        '\\section{Long Hybrid Document}',
        'Intro paragraph with \\textbf{bold text}, $E=mc^2$ inline math, and a footnote\\footnote{Hybrid footnote stays exact.}.',
    ]
    for i in range(260):
        if i % 40 == 0:
            long_parts.append(f'\\section{{Part {i // 40 + 1}}}')
        if i == 120:
            long_parts.append('Styled offscreen paragraph with \\textit{italic emphasis} and $a^2+b^2=c^2$ must stay on exact DOM.')
        else:
            long_parts.append(f'Paragraph {i}: ' + sample_paras[i % len(sample_paras)])
    long_parts.append('\\end{document}')
    long_doc = '\n\n'.join(long_parts)

    # First capture DOM-only ground truth
    page.evaluate('() => window.rikuy.line.setHybrid(false)')
    load_doc(page, long_doc)
    page.wait_for_timeout(150)
    dom_truth = page.evaluate('''() => {
      const pages = [...document.querySelectorAll('#pages .page')];
      return {
        pageCount: pages.length,
        itemCounts: pages.map((p) => p.querySelectorAll('.flow > .it').length),
        heights: window.rikuy.items.map((it) => Math.round(it.h * 100) / 100),
      };
    }''')

    # Now enable hybrid and run a fresh full layout pass
    hyb_frame1 = page.evaluate('''() => {
      window.rikuy.line.setHybrid(true);
      const passesBefore = window.rikuy.line.hybridPasses;
      window.rikuy.layoutPass(true);
      const items = window.rikuy.items;
      const first60Est = items.slice(0, 60).filter((it) => it.estimated).length;
      const complexEst = items.filter((it) => it.estimated && (it.kind !== 'p' || (it.fnIdx && it.fnIdx.length) || it.el.querySelector('.y, .m, .atom'))).length;
      return {
        passesDelta: window.rikuy.line.hybridPasses - passesBefore,
        estimatedCount: window.rikuy.line.estimatedCount,
        first60Est,
        complexEst,
      };
    }''')
    check('hybrid estimate activates on long doc', hyb_frame1['passesDelta'] >= 1 and hyb_frame1['estimatedCount'] > 100, hyb_frame1)
    check('frame-1 viewport items (first 60) are exact DOM', hyb_frame1['first60Est'] == 0, hyb_frame1)
    check('complex items (headings/styled/math/footnotes) stay exact DOM', hyb_frame1['complexEst'] == 0, hyb_frame1)

    # Wait for automatic idle refinement to converge to 0 estimated items
    page.wait_for_function('() => window.rikuy.line.estimatedCount === 0', timeout=10000)
    idle_settled = page.evaluate('''() => {
      const pages = [...document.querySelectorAll('#pages .page')];
      return {
        est: window.rikuy.line.estimatedCount,
        refined: window.rikuy.line.refinedCount,
        pageCount: pages.length,
        itemCounts: pages.map((p) => p.querySelectorAll('.flow > .it').length),
        heights: window.rikuy.items.map((it) => Math.round(it.h * 100) / 100),
      };
    }''')
    check('idle refinement drains estimatedCount to 0', idle_settled['est'] == 0 and idle_settled['refined'] >= hyb_frame1['estimatedCount'], idle_settled)
    check('idle-refined layout matches DOM-only 100%', idle_settled['pageCount'] == dom_truth['pageCount'] and idle_settled['itemCounts'] == dom_truth['itemCounts'] and idle_settled['heights'] == dom_truth['heights'], (idle_settled['pageCount'], dom_truth['pageCount']))

    # Verify synchronous flushEstimated() converges immediately to identical layout
    flush_res = page.evaluate('''() => {
      window.rikuy.layoutPass(true);
      const estBefore = window.rikuy.line.estimatedCount;
      const flushed = window.rikuy.line.flushEstimated();
      const pages = [...document.querySelectorAll('#pages .page')];
      return {
        estBefore,
        flushed,
        estAfter: window.rikuy.line.estimatedCount,
        pageCount: pages.length,
        itemCounts: pages.map((p) => p.querySelectorAll('.flow > .it').length),
        heights: window.rikuy.items.map((it) => Math.round(it.h * 100) / 100),
      };
    }''')
    check('flushEstimated synchronously drains all estimated items', flush_res['estBefore'] > 100 and flush_res['flushed'] == flush_res['estBefore'] and flush_res['estAfter'] == 0, flush_res)
    check('flushEstimated layout matches DOM-only 100%', flush_res['pageCount'] == dom_truth['pageCount'] and flush_res['itemCounts'] == dom_truth['itemCounts'] and flush_res['heights'] == dom_truth['heights'])

    # Single-keystroke typing on a viewport paragraph still hits trySwap without plan()
    page.wait_for_timeout(200)
    page.evaluate('() => { window.__planCalls = 0; window.__swapHits = 0; }')
    place_caret(page, '#pages .it.p', 2, 10)
    page.keyboard.type('x', delay=40)
    page.wait_for_timeout(150)
    hyb_swaps, hyb_plans = page.evaluate('[window.__swapHits, window.__planCalls]')
    check('single-keystroke typing on long hybrid doc hits trySwap without plan()', hyb_swaps >= 1 and hyb_plans == 0, (hyb_swaps, hyb_plans))

    check('no console/page errors', not errors, errors)
    b.close()

print(f'{passed} passed, {failed} failed')
sys.exit(1 if failed else 0)
