"""Lists and panes: one title in Table Column Alignments, and Thesaurus, Styles and the Source
Manager preview end after a whole row or line.

    cd test && python3 ui_list_rows_ux.py
"""
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser import open_page, settle, load_doc  # noqa: E402

results = []


def check(name, cond, detail=''):
    ok = bool(cond)
    results.append(ok)
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok or detail == '' else '  -- ' + str(detail)))


DOC = r"""\documentclass{article}
\begin{document}
A good and important result.

\begin{tabular}{llr}
Model & Estimate & Share \\
Gamma & 10.3 & 45 \\
\end{tabular}

\bibliography{refs}
\end{document}
"""
LONG = """@article{along,
  author = {Smith, Jane and Doe, John},
  title = {A long study of alignment in documents},
  journal = {Journal of Typesetting},
  year = {2020},
  volume = {12},
  number = {3},
  pages = {100--120},
  publisher = {Academic Press},
  address = {London},
  doi = {10.1000/example},
  abstract = {This article studies how documents are arranged and how readers interact with the editors used to prepare them. We compare several systems and describe the differences between the approaches taken by each of the systems under consideration, including the presentation of bibliographies and references.},
  keywords = {documents, editors}
}"""
SHORT = """@book{bshort,
  author = {Knuth, Donald},
  title = {The TeXbook},
  year = {1984}
}"""

MEASURE = r"""([sel, rows]) => {
  const box = document.querySelector(sel);
  if (!box) return null;
  const c = getComputedStyle(box), r = box.getBoundingClientRect();
  const top = r.top + parseFloat(c.borderTopWidth), bottom = r.bottom - parseFloat(c.borderBottomWidth);
  let items = [];
  if (rows) {
    items = [...box.querySelectorAll(rows)].map(e => {
      const q = e.getBoundingClientRect();
      return {top:q.top, bottom:q.bottom, text:e.textContent.slice(0,30), heading:e.matches('.stp-g,.th-mh')};
    });
  } else {
    const text = box.firstChild;
    if (text && text.nodeType === Node.TEXT_NODE) {
      const range = document.createRange();
      let off = 0;
      for (const line of text.textContent.split('\n')) {
        if (line.length) {
          range.setStart(text, off); range.setEnd(text, off + line.length);
          for (const q of range.getClientRects()) if (q.width && q.height)
            items.push({top:q.top,bottom:q.bottom,text:line.slice(0,30),heading:false});
        }
        off += line.length + 1;
      }
    }
  }
  const cut = items.filter(q => q.top < bottom - 1 && q.bottom > bottom + 1).map(q => q.text);
  const whole = items.filter(q => !q.heading && q.top >= top - 1 && q.bottom <= bottom + 1).length;
  return {cut, whole, top:Math.round(top), bottom:Math.round(bottom), scroll:box.scrollTop,
          overflow:box.scrollHeight > box.clientHeight + 1,
          atEnd:box.scrollTop + box.clientHeight >= box.scrollHeight - 1};
}"""


def put(page, needle):
    page.evaluate("""n => {
      const g = rikuy, i = g.src('main.tex').indexOf(n);
      g.root.focus({preventScroll:true});
      g.restoreCaret({f:'main.tex',p:i+1,bias:1},true);
    }""", needle)
    settle(page, 100)


def run(page, command):
    ok = page.evaluate("c => rikuy.runCommand(c)", command)
    settle(page, 200)
    return ok


def whole(page, label, sel, rows=None):
    settle(page, 250)
    m = page.evaluate(MEASURE, [sel, rows])
    check(label + ': bottom edge cuts no row', m is not None and not m['cut'], m)
    check(label + ': shows at least one whole row', m is not None and m['whole'] > 0, m)
    return m


def scroll_checks(page, label, sel, rows=None):
    whole(page, label, sel, rows)
    for name, pos in [('scrolled partway', 73), ('scrolled to the end', 100000)]:
        page.evaluate("([s,p]) => {document.querySelector(s).scrollTop=p;}", [sel, pos])
        m = whole(page, label + ', ' + name, sel, rows)
        if name == 'scrolled to the end':
            check(label + ': the end remains reachable', m is not None and m['atEnd'], m)
    page.evaluate("s => {document.querySelector(s).scrollTop=0;}", sel)
    settle(page, 250)


CASES = [
    ('desktop 1400x1000', 1400, 1000, False),
    ('desktop 1280x600', 1280, 600, False),
    ('phone 390x844', 390, 844, True),
    ('touch landscape 844x390', 844, 390, True),
    ('touch landscape 667x375', 667, 375, True),
]


def main():
    with sync_playwright() as p:
        for label, w, h, touch in CASES:
            browser, page, errs = open_page(p, width=w, height=h, touch=touch)
            page.set_default_timeout(10000)
            try:
                load_doc(page, {'main.tex': DOC, 'refs.bib': LONG + '\n\n' + SHORT + '\n'})
                page.evaluate('rikuy.bib.load()')
                settle(page, 250)

                put(page, 'Gamma')
                check(label + ': Table Column Alignments opens', run(page, 'edit-table-column-alignments'))
                pop = page.get_by_role('dialog', name='Table Column Alignments')
                titles = page.evaluate("""() => {
                  const e=document.querySelector('.pop-tbl-align');
                  return e ? e.innerText.split('\\n').filter(t=>t.trim()==='Table Column Alignments').length : -1;
                }""")
                check(label + ': Table Column Alignments shows its title once', pop.count() == 1 and titles == 1, titles)
                page.locator('.pop-tbl-align .tca-seg[data-col="0"][data-align="c"]').click()
                check(label + ': alignment code follows the chosen alignment', page.locator('.pop-tbl-align .tca-spec').inner_text() == '{clr}')
                page.locator('.pop-tbl-align .tca-btn[data-action="cancel"]').click()
                settle(page, 100)

                put(page, 'good')
                run(page, 'thesaurus')
                page.wait_for_selector('#th-pane .th-t')
                scroll_checks(page, label + ' Thesaurus', '#th-pane .th-list', '.th-mh, .th-t')
                page.locator('#th-pane .th-row input').fill('important')
                page.locator('#th-pane .th-row input').press('Enter')
                page.wait_for_function("() => document.querySelector('#th-pane .th-row input').value === 'important' && document.querySelector('#th-pane .th-t') && !document.querySelector('#th-pane .fr-st').textContent")
                whole(page, label + ' Thesaurus, new search', '#th-pane .th-list', '.th-mh, .th-t')
                page.locator('#th-pane > .fr-head .pop-x').click()

                put(page, 'good')
                run(page, 'styles-pane')
                scroll_checks(page, label + ' Styles', '#stylespane .stp-list', '.stp-g, .stp-row')
                if touch and w > h:
                    controls = page.evaluate("""() => {
                      const pane=document.getElementById('stylespane');
                      const status=document.getElementById('status').getBoundingClientRect();
                      const pr=pane.getBoundingClientRect();
                      const els=[...pane.querySelectorAll('.stp-h, .stp-prev, .stp-f .btn')].filter(e=>e.getClientRects().length);
                      return {pane:[pr.top,pr.bottom],status:status.top,
                        bad:els.filter(e=>{const r=e.getBoundingClientRect();return r.top<pr.top-1 || r.bottom>pr.bottom+1 || r.left<pr.left-1 || r.right>pr.right+1 || r.bottom>status.top+1;}).map(e=>e.textContent.trim()),
                        count:els.length};
                    }""")
                    check(label + ': Styles controls are whole and above the status bar', not controls['bad'] and controls['count'] >= 4 and controls['pane'][1] <= controls['status'] + 1, controls)
                page.locator('#stylespane .stp-prev input').uncheck()
                whole(page, label + ' Styles, preview off', '#stylespane .stp-list', '.stp-g, .stp-row')

                # resizing while the pane is open fits the list again
                page.set_viewport_size({'width': w, 'height': h + 37})
                whole(page, label + ' Styles, resized', '#stylespane .stp-list', '.stp-g, .stp-row')
                page.set_viewport_size({'width': w, 'height': h})
                settle(page, 200)
                page.locator('#stylespane .stp-h .pop-x').click()

                put(page, 'good')
                run(page, 'manage-sources')
                page.locator('#srcm-list [role=option]').first.click()
                settle(page, 200)
                check(label + ': Source Manager keeps the whole BibTeX entry', page.locator('.src-prev').text_content().rstrip('\n') == LONG, page.locator('.src-prev').text_content()[-120:])
                scroll_checks(page, label + ' Source Manager', '.pop-srcm .src-prev')
                page.locator('#srcm-list [role=option]').nth(1).click()
                settle(page, 250)
                short = page.evaluate("""() => {
                  const e=document.querySelector('.pop-srcm .src-prev');
                  return {text:e.textContent.trim(),fits:e.scrollHeight<=e.clientHeight+1};
                }""")
                check(label + ': a short BibTeX entry is shown in full', short['text'] == SHORT and short['fits'], short)
                page.evaluate('rikuy.closePop()')
                check(label + ': no console or page errors', not errs, errs)
            finally:
                browser.close()
    passed = sum(results)
    print(f'{passed} passed, {len(results) - passed} failed')
    return 0 if passed == len(results) else 1


if __name__ == '__main__':
    sys.exit(main())
