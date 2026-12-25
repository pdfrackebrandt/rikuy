[... earlier output omitted: 9595 lines, 618609 characters dropped from the start ...]
      const b = document.createElement('button'); b.className = 'btn sm ghost'; b.type = 'button'; b.textContent = 'Print the preview';
      b.addEventListener('click', () => this.printPDF());
      acts.append(again, b);
      d.append(line, acts);
      $('#pdf-host').appendChild(d);
    } finally {
      clearInterval(this.compileTick);
      $('#pdf-re').textContent = 'Recompile';
      $('#pdfpane').setAttribute('aria-busy', 'false');
      bar.hidden = true;
      if (said) this.pdfSay(said);
      this.compiling = false;
      const again = this.compileAgain;
      this.compileAgain = false;
      // A browser that refuses WebAssembly fails the same way on the next run. Starting it
      // again replaces the explanation in the pane with "Making the PDF" (csp.py L2).
      if (!wasmRefused()) {
        if (again && document.body.classList.contains('pdf-on')) this.compilePdf({ clean: again === 'clean' });
        else if (this.pdfSigNow() !== sig) this.pdfSoon();
      }
    }
  }

  // One run of TeX for a script (rikuy.api.compile): the PDF of the text as it is now, or why
  // there is none. As Download PDF does, it opens nothing: the preview stays open or closed as
  // it was, and the PDF TeX last made is taken when the text has not changed since.
  async compileResult() {
    const idle = async () => { while (this.compiling) await new Promise((r) => setTimeout(r, 100)); };
    await idle();
    const fresh = !!this.lastPdf && this.lastPdfSig === this.pdfSigNow() && !!this.lastCompile && this.lastCompile.ok;
    if (!fresh) { this.pdfPane(); await this.compilePdf(); await idle(); }
    const c = this.lastCompile || { ok: false, failed: 'another document was opened while TeX ran' };
    const ok = !!c.ok && !!this.lastPdf;
    // TeX's own findings; a run that could not start or was stopped has one problem, saying why
    const problems = c.failed ? [{ severity: 'error', message: c.failed, file: null, line: null }]
      : this.texIssues.map((x) => ({ severity: x.sev === 'warn' ? 'warning' : x.sev, message: x.msg, file: x.f || null, line: x.line || null }));
    if (!ok && !problems.some((x) => x.severity === 'error')) problems.unshift({ severity: 'error', message: 'TeX made no PDF', file: null, line: null });
    return { ok, engine: c.engine || null, pages: ok ? c.pages || 0 : 0, problems, pdf: ok ? new Uint8Array(this.lastPdf.slice(0)) : null };
  }

  // Which engine compiles this project: Auto (a magic comment, else what the preamble loads)
  // or one the author picked, kept per project.
  engineChoice() {
    const m = this.prefs.engines || {};
    return m[this.name] || 'auto';
  }
  setEngine(v) {
    this.prefs.engines = Object.assign({}, this.prefs.engines, { [this.name]: v });
    store(PREFS, this.prefs);
    this.syncEngineMenu();
    if (document.body.classList.contains('pdf-on')) this.compilePdf({ clean: true });
    else this.pdfStale = true;
  }
  syncEngineMenu() {
    const sel = $('#pdf-engine');
    if (sel) sel.value = this.engineChoice();
    const se = $('#pdf-shell');
    const li = this.linkCache && this.linkCache.get(this.name + '|' + this.main);
    if (se) se.checked = this.prefs.shellEscape !== false && !(li && !li.allowed);
  }
  showEngine(res) {
    const sel = $('#pdf-engine');
    if (!sel) return;
    const auto = sel.querySelector('option[value=auto]');
    auto.textContent = this.engineChoice() === 'auto' && res.engineLabel ? 'Auto: ' + res.engineLabel : 'Auto';
    sel.title = res.engineWhy === 'magic comment' ? 'Chosen by the % !TeX program line' : res.engineWhy === 'chosen' ? 'Chosen here' :
      'Auto picks ' + res.engineLabel + (res.engineWhy && res.engineWhy !== 'default' ? ' (' + res.engineWhy + ')' : '');
  }

  stopPdf(auto) {
    if (!this.tex || !this.compiling) return;
    this.stopped = true;
    this.tex.stop();
    this.stopAuto = !!auto;
    if (auto) { const L = this.texLimit || 300; this.toast((this.engineLabel || 'TeX') + ' ran for ' + (L >= 120 ? Math.round(L / 60) + ' minutes' : L + ' seconds') + ' without finishing, so it was stopped.', 6000); }
  }

  // a different project: its PDF and pdfLaTeX's verdict start over
  resetPdf() {
    this.pdfGen = (this.pdfGen || 0) + 1;
    this.lastPdf = null;
    this.texIssues = [];
    this.lastBibSig = null;
    if (this.pdfView) this.pdfView.clear();
    $('#pdf-dl').disabled = true;
    $('#pdf-msg').hidden = true;
    $('#pdf-status').textContent = 'LaTeX';
    this.pdfSay('');
    this.syncEngineMenu();
    if (document.body.classList.contains('pdf-on')) this.compilePdf();
    else this.pdfStale = true;
  }

  async downloadPdf() {
    if (!this.lastPdf) return;
    const fname = this.fileBase() + '.pdf';
    const blob = new Blob([this.lastPdf], { type: 'application/pdf' });
    try {
      if (this.caps.downloads) await this.caps.downloads.save({ filename: fname, data: blob });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = fname;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
    } catch (e) {
      if (e && e.code === 'declined') return;
      this.toast('Could not save the PDF: ' + ((e && e.message) || 'unknown error'));
    }
  }

  // MathML for a math atom on the page (for Word, which turns it into an equation).
  mathML(el) {
    const info = atomOfEl(el);
    if (!info || info.is == null || !window.katex) return null;
    const display = !!(info.a && info.a.display);
    let tex = this.src(info.f).slice(info.is, info.ie);
    tex = this.mathPreviewTex(tex, display);
    try {
      const macros = {};
      for (const [k, v] of Object.entries(this.renderer.macros)) if (typeof v === 'string') macros[k] = v;
      return window.katex.renderToString(tex, { output: 'mathml', displayMode: display, throwOnError: false, strict: 'ignore', macros });
    } catch (e) { return null; }
  }

  // ---- print / PDF ---------------------------------------------------------------------
  // Pages print at exactly the document's paper size. Inside a sandboxed frame print() is
  // ignored; then the same pages are downloaded as a print-ready file instead.
  preparePrint() {
    if (this.printZoom !== undefined) return;
    this.printZoom = this.prefs.zoom;
    this.prefs.zoom = 1;
    if (this.computePx()) this.relayout(true);
    this.flushEstimated();
    const pg = this.root.querySelector('.page');
    const st = $('#print-page') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'print-page' }));
    if (pg) st.textContent = '@page { size: ' + pg.offsetWidth + 'px ' + pg.offsetHeight + 'px; margin: 0; }';
  }
  endPrint() {
    if (this.printZoom === undefined) return;
    this.prefs.zoom = this.printZoom;
    this.printZoom = undefined;
    if (this.computePx()) this.relayout(true);
  }
  async printPDF() {
    if (this.pop) this.closePop(true);
    this.printing = true;
    this.printSeen = false;
    this.preparePrint();
    await new Promise((r) => setTimeout(r, 80));
    try { window.print(); } catch (e) { /* blocked */ }
    await new Promise((r) => setTimeout(r, 300));
    const blocked = !this.printSeen;
    this.printing = false;
    if (blocked) await this.exportPrintCopy();
    this.endPrint();
  }
  async exportPrintCopy() {
    const css = [...document.querySelectorAll('style')].map((x) => x.textContent).join('\n');
    const clone = this.root.cloneNode(true);
    clone.removeAttribute('contenteditable');
    for (const x of clone.querySelectorAll('[contenteditable]')) x.removeAttribute('contenteditable');
    for (const x of clone.querySelectorAll('.mk-layer')) x.remove();
    for (const x of clone.querySelectorAll('.chg-atom')) x.classList.remove('chg-atom');
    for (const img of clone.querySelectorAll('img[src^="blob:"]')) {
      try {
        const b = await (await fetch(img.src)).blob();
        img.src = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
      } catch (e) { /* leave it */ }
    }
    const sheet = this.sheet;
    const html = '<!doctype html><html lang="' + (sheet.lang || 'en') + '"' + (/^(ja|ko)$/.test(document.documentElement.dataset.cjk || '') ? ' data-cjk="' + document.documentElement.dataset.cjk + '"' : '') + '><head><meta charset="utf-8"><title>' + esc(this.name || 'paper') + '</title><style>' + css +
      '\nbody{margin:0;background:#fff;overflow:visible;height:auto}#pages{display:block}.page{box-shadow:none;margin:0 auto;break-after:page;content-visibility:visible;contain:none}.page:last-child{break-after:auto}.has-err,.ghostp{outline:none}.w-live .wfb{visibility:visible}' +
      '@media screen{#pages{display:flex;flex-direction:column;align-items:center;gap:16px;padding:16px 0;background:#DCE1E7}.page{box-shadow:0 1px 2px rgba(0,0,0,.2)}}</style></head><body>' +
      '<div class="sheet" lang="' + (sheet.lang || 'en') + '" style="' + (sheet.getAttribute('style') || '').replace(/"/g, '&quot;') + '"' + (sheet.dataset.font ? ' data-font="' + sheet.dataset.font + '"' : '') + '>' + clone.outerHTML + '</div>' +
      '<script>addEventListener("load",function(){setTimeout(function(){print()},500)})<\/script></body></html>';
    const blob = new Blob([html], { type: 'text/html' });
    const fname = this.fileBase() + '-print.html';
    try {
      if (this.caps.downloads) await this.caps.downloads.save({ filename: fname, data: blob });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = fname;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      this.toast('Printing is blocked in this view, so the pages were saved as ' + fname + '. Open it and it prints; choose Save as PDF.', 9000);
    } catch (e) {
      if (e && e.code === 'declined') return;
      this.toast('Could not save the print copy: ' + ((e && e.message) || 'unknown error'));
    }
  }

  // An equation as MathML, which Word (and PowerPoint, OneNote, LibreOffice) turn into a
  // native, editable equation on paste. Plain text carries the MathML too: Word reads it.
  async copyEquation(tex, display) {
    const macros = {};
    for (const [k, v] of Object.entries(this.renderer.macros)) if (typeof v === 'string') macros[k] = v;
    let ml = '';
    try { ml = window.katex.renderToString(this.mathPreviewTex(tex, display), { output: 'mathml', displayMode: display, throwOnError: true, strict: 'ignore', macros }); }
    catch (e) { this.toast('Fix the error in this equation first, then copy it.'); return; }
    const m = /<math[\s\S]*<\/math>/.exec(ml);
    if (!m) return;
    const math = m[0].replace(/<annotation[\s\S]*?<\/annotation>/g, '').replace(/<\/?semantics>/g, '');
    const ok = await copyRich(math, math);
    this.toast(ok ? 'Copied. Paste into Word for an editable equation.' : 'Copy was blocked here. Select the equation on the page and copy it instead.');
  }

  async copySource() {
    const name = this.srcFile && document.body.classList.contains('src-on') ? this.srcFile : this.main;
    const text = this.src(name);
    try { await navigator.clipboard.writeText(text); this.toast('Copied ' + name + ' to the clipboard.'); }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      this.toast(ok ? 'Copied ' + name + ' to the clipboard.' : 'Copy was blocked. Open the source pane and select the text.');
    }
  }

  openHelp() {
    // (a wide window: Help is a pane at the right, src/ui/helppane.js; pressed again, it closes)
    if (this.helpPaneOpen() && window.innerWidth >= 1000) { this.closeHelpPane(); return; }
    const p = this.makePop($('#b-help'), 'pop-help', 'How Rikuy works');
    const mod = isMac ? 'Cmd' : 'Ctrl';
    p.insertAdjacentHTML('beforeend', `
      <p>Rikuy is a writing app for papers: you type on the finished page, and it keeps a LaTeX file up to date behind it.</p>
      <p>The ribbon above the page works as in Word. Its tabs (Home, Insert, References, Review, View, Help, Table Layout while the caret is in a table, and Equation while an equation is open) each hold a row of buttons; Home has what you need most. Styles sets the paragraph you are in as Normal, a Heading, a Quote, or LaTeX, which shows it as its LaTeX source to type in directly. Make words bold, italic or underlined, start a list. Insert adds a formula, an equation, a table, a picture, a footnote, a citation or a link where the caret is. Search in the bar (Alt+Q) finds any command by its name, and a right click on the page lists what applies there.</p>
      <p>Download gives you the paper as a PDF, as a Word file or as LaTeX. Live graphs stay live only in the LaTeX download. Preview shows the PDF beside the page.</p>
      <p>The page is typeset from your LaTeX source. Every edit you make on the page is written back into the source as the smallest possible change.</p>
      <dl class="keys">
        <dt>Type, select, delete</dt><dd>As in any editor</dd>
        <dt>${mod}+B, ${mod}+I</dt><dd>Bold, italic (\\textbf, \\emph)</dd>
        <dt>${mod}+U, ${mod}+Shift+X, ${mod}+, and ${mod}+.</dt><dd>Underline (\\uline), strikethrough, subscript, superscript; ${mod}+Shift+A, K: all caps, small caps; ${mod}+Alt+H: highlight; ${mod}+D: the Font dialog; ${mod}+Shift+F: the font box</dd>
        <dt>${mod}+Shift+&gt; and &lt;, Shift+F3, ${mod}+Space</dt><dd>The next size up or down (the document's at a bare caret); lowercase, Capitalize Each Word, UPPERCASE in turn; clear the character formatting</dd>
        <dt>${mod}+Alt+1, 2, 3, ${mod}+Alt+0</dt><dd>Heading 1, 2, 3; Normal</dd>
        <dt>${mod}+Shift+L</dt><dd>Bulleted list</dd>
        <dt>Alt+Q</dt><dd>Search for a command by its name</dd>
        <dt>Shift+F10, right click</dt><dd>The menu of what applies here, with a marked word's spelling suggestions; a second right click gives the browser's</dd>
        <dt>${mod}+F1</dt><dd>Fold the ribbon to its tabs, and back</dd>
        <dt>$ or ${mod}+M</dt><dd>New inline math</dd>
        <dt>Alt+= (Mac: Control+=)</dt><dd>New equation: numbered on an empty line, in the line in text. (${mod}+Shift+E is Track Changes, as in Word)</dd>
        <dt>${mod}+Shift+E</dt><dd>Track Changes on and off</dd>
        <dt>F7, ${mod}+Shift+G</dt><dd>Spelling; Word Count</dd>
        <dt>${mod}+Alt+Space</dt><dd>Read Aloud from the cursor, and stop</dd>
        <dt>\\ or ${mod}+K</dt><dd>Insert a command</dd>
        <dt>Click math, a citation or a reference</dt><dd>Edit it in place</dd>
        <dt>Alt+click</dt><dd>Show that spot in the source</dd>
        <dt>Tab, ${mod}+Enter</dt><dd>Next cell (from the last, a new row), new row in tables</dd>
        <dt>${mod}+Enter</dt><dd>A page break (\\newpage) outside a table; in a table's cell it still adds a row. ${mod}+Shift+Enter: a column break</dd>
        <dt>Double click a page's top or bottom margin</dt><dd>Type its header or footer (fancyhdr); \\thepage is the page's number</dd>
        <dt>Tab, Shift+Tab in a list</dt><dd>The item one level down, under the item before it, or one up. Typing "- ", "1. " or "a) " at a paragraph's start makes it a list (Undo gives back what you typed)</dd>
        <dt>${mod}+Z, ${mod}+Shift+Z</dt><dd>Undo, redo</dd>
        <dt>${mod}+Alt+M</dt><dd>Comment on the selected words. A comment is a LaTeX comment line in the source, so Overleaf, Git and TeX keep it and print nothing</dd>
        <dt>Paste</dt><dd>From Word, Google Docs or the web: bold, italics, lists, links, tables and equations become LaTeX. ${mod}+Shift+V pastes plain text</dd>
        <dt>Copy</dt><dd>Keeps formatting; equations paste into Word as equations</dd>
        <dt>${mod}+Shift+O</dt><dd>Outline, problems (undefined references, missing citations, unclosed environments) and changes</dd>
        <dt>${mod}+F, ${mod}+H, ${mod}+G</dt><dd>On the page: Find (in the Navigation pane), Replace, Go To. What is found is the text the page shows, never a command or math; elsewhere ${mod}+F is the browser's own find</dd>
        <dt>Alt+Shift+arrows, ${mod}+Alt+O</dt><dd>Promote or demote a heading with those under it; move a paragraph, an item, or a heading's whole section up or down; the Outline view</dd>
        <dt>Esc, then Tab</dt><dd>Leave the page or the source pane, where Tab indents</dd>
        <dt>${mod}+P</dt><dd>Print: the PDF as TeX makes it, shown beside the page, then the browser's print dialog</dd>
        <dt>Preview</dt><dd>Compiles with TeX Live 2026, running in this browser, and shows the exact PDF: pdfLaTeX, XeLaTeX or LuaLaTeX (Auto reads a <code>% !TeX program</code> line or the preamble). Shell escape runs Ghostscript, gnuplot, Pygments for minted and makeindex here too. It recompiles after each edit; TeX's errors appear under Problems with their line; click the PDF to find that text, click the page to find it in the PDF</dd>
      </dl>
      <p><b>Review</b> lists the comments, then every edit since you opened the project, or since any saved version, with Accept and Reject; tick Show changes on the pages to see them marked like Word's Track Changes. Versions are kept every few minutes, when you leave, when you save the .zip, and under any name you give.</p>
      <p><b>Share</b> copies a link that opens this document for anyone, ready to type in, with no account: the document travels inside the link and is not uploaded. Coauthors type and comment on the page and send a link back; their edits arrive here as changes to accept or reject. Share also opens the project in Overleaf, and Download LaTeX gives a plain .tex (or a .zip with several files), so leaving takes one click. From Overleaf: Menu, Download, Source, and drop the .zip on the page. With Overleaf's Git integration, paste the project's address under Git, Clone, and push and pull keep both in step.</p>
      <p><b>Git</b> makes the project a real repository in this browser: commit, history, compare or restore any commit, branches, push and pull. Download LaTeX then gives a .zip with the .git folder in it, so the download is a clone; opening a .zip or folder that has one brings its history in.</p>
      <p><b>Equations</b> work like Word's equation editor, with every name from Word's Math AutoCorrect list. While one is open, the Equation tab has Word's symbols and structures (fraction, script, radical, integral, large operator, bracket, function, accent, limit and log, operator, matrix), the equation gallery, Numbered and Display; each puts LaTeX in at the field's caret. A right click on an equation changes it to inline or display, numbered or not, copies it as LaTeX or for Word, or labels it.</p>
      <dl class="keys">
        <dt>\\alpha then Space</dt><dd>&alpha;. Any LaTeX or Word name: \\degree, \\cbrt, \\matrix, \\doubleR</dd>
        <dt>sin x, max_x, lim_n</dt><dd>Function names turn upright on their own. In display math, max_x puts x below</dd>
        <dt>a/b, x^2, x_i</dt><dd>Fraction, superscript, subscript. An operator ends them: x^2+1</dd>
        <dt>x^(n+1), (a+b)/c</dt><dd>Parentheses group and disappear, as in Word</dd>
        <dt>( [ { | \\langle</dt><dd>Brackets grow with what they hold. The closing one finishes the pair, any kind: [0,1)</dd>
        <dt>Space</dt><dd>Step out of a superscript, subscript, fraction or root</dd>
        <dt>-&gt; &lt;= &gt;= != +- ~= ...</dt><dd>&rarr; &le; &ge; &ne; &plusmn; &cong; &hellip;</dd>
        <dt>Tab</dt><dd>Next empty slot, or pick a suggestion</dd>
        <dt>&amp;, ${mod}+Enter or Shift+Enter</dt><dd>Next column, new row (a single equation becomes aligned)</dd>
        <dt>"if x &gt; 0"</dt><dd>Quotes give upright text, \\text{if x &gt; 0}</dd>
        <dt>a/=b, x/\\in A</dt><dd>A slash before a relation crosses it out: &ne;, &notin;, &nlt;. \\/ is a plain slash</dd>
        <dt>Select, then \\sqrt or (</dt><dd>Wraps the selection, as in Word</dd>
        <dt>Paste $x^2$ or \\[...\\]</dt><dd>The delimiters come off</dd>
      </dl>
      <details class="wm-all"><summary>All equation shortcuts</summary>
        <input type="search" class="wm-filter" placeholder="Filter, e.g. arrow, int, hat" aria-label="Filter equation shortcuts">
        <div class="wm-list"></div>
      </details>
      <p class="pop-note">The editable pages break lines the way the browser does, so they can differ slightly from TeX; the PDF pane is TeX itself. Your .tex is never reformatted.</p>
      <p class="pop-note">Rikuy is free software under the GNU Affero General Public License 3.0 or later. Its source, with the sources and licenses of the programs it runs (TeX Live, Ghostscript, Asymptote, gnuplot and the rest), is at <a href="https://github.com/pdfrackebrandt/rikuy" target="_blank" rel="noopener">github.com/pdfrackebrandt/rikuy</a>; the license texts are also in <a href="LICENSES.txt" target="_blank" rel="noopener">LICENSES.txt</a> next to this page.</p>
      <p class="pop-note">Rikuy is made by one person, for free. If it helps you, <a href="https://github.com/pdfrackebrandt/rikuy" target="_blank" rel="noopener">star it on GitHub</a> (that is how others find it), tell a coauthor, and <a href="https://github.com/pdfrackebrandt/rikuy/issues/new/choose" target="_blank" rel="noopener">report what breaks</a>.</p>`);
    const det = p.querySelector('.wm-all');
    det.addEventListener('toggle', () => { if (det.open && !det.dataset.filled) this.fillShortcutList(det); this.positionPop(); });
    this.positionPop();
    if (window.innerWidth >= 1000) this.dockHelp();
  }

  // Every equation shortcut, grouped and rendered, with a filter.
  fillShortcutList(det) {
    det.dataset.filled = '1';
    const list = det.querySelector('.wm-list');
    const D = makeDialect({ display: true });
    const sections = [];
    for (const [title, names] of WORD_GROUPS) {
      const sec = document.createElement('section');
      const h = document.createElement('h4');
      h.textContent = title;
      const grid = document.createElement('div');
      grid.className = 'wm-grid';
      const fn = /^Functions/.test(title);
      for (const n of names.split(' ')) {
        const t = resolveCommand(n, null, D);
        if (!t) continue;
        const it = document.createElement('div');
        it.className = 'wm-item';
        it.dataset.k = (n + ' ' + title).toLowerCase();
        const sym = document.createElement('span');
        sym.className = 'wm-sym';
        sym.innerHTML = this.renderer.katex(t.replace(/#\?/g, '\\square'), false).html;
        const code = document.createElement('code');
        code.textContent = (fn ? '' : '\\') + n;
        it.title = code.textContent + '  \u2192  ' + t.replace(/#\?/g, '\u25a1');
        it.append(sym, code);
        grid.appendChild(it);
      }
      sec.append(h, grid);
      sections.push(sec);
      list.appendChild(sec);
    }
    const filter = det.querySelector('.wm-filter');
    filter.addEventListener('input', () => {
      const q = filter.value.trim().toLowerCase().replace(/^\\/, '');
      for (const sec of sections) {
        let any = false;
        for (const it of sec.querySelectorAll('.wm-item')) { const ok = !q || it.dataset.k.includes(q); it.hidden = !ok; any = any || ok; }
        sec.hidden = !any;
      }
    });
  }

  // Why TeX did not start, for the PDF pane. The worker's message for a missing TeX tree is
  // written for whoever built the page (tex/build_tree.py, README.md) and is right when the
  // server says the file is not there. A visitor whose download failed (no answer, a server
  // error) read the same build instructions: they get what to do instead.
  texFailText(e, off, need) {
    const m = (e && e.message) || '';
    // TeX is WebAssembly, which the hosted page's policy lets run through 'wasm-unsafe-eval':
    // Safari 15 and older do not know it and refuse every module. Asked of the page only when TeX
    // failed, so no other browser meets the refusal it would report.
    if (wasmRefused()) return 'This browser does not let the page run WebAssembly, which TeX is made of: Safari 15 and older lack the permission the page gives it. The editor works here; Safari 16 or later, Chrome, Edge or Firefox make the PDF. ';
    // a 404 is a page built without its TeX tree: the worker's words name the build step.
    // "Failed to fetch", a dropped connection, or that same sentence with no HTTP status is
    // what a visitor's browser says. They get plain words and the button that tries again.
    const httpMissing = /\(HTTP 4\d\d\)/.test(m);
    const fetchFailed = /Failed to fetch|NetworkError|Load failed/i.test(m);
    if (!httpMissing && (fetchFailed || /^The TeX tree is not next to this page/.test(m))) return off ? '' : 'The TeX engine could not be downloaded. Check your connection, then press Try again. ';
    return m && !(off && need) ? m + '. ' : '';
  }

  // the PDF pane while TeX has not made a page yet: the same sentence the status line shows,
  // in the pane, so a long download is not an empty grey panel
  pdfWait(line) {
    if (this.lastPdf) return;
    const host = $('#pdf-host');
    if (!host) return;
    let d = host.querySelector('.pdf-wait');
    if (!d) {
      host.replaceChildren();
      d = document.createElement('div'); d.className = 'pdf-empty pdf-wait';
      const b = document.createElement('b'); b.textContent = 'Making the PDF.';
      const s = document.createElement('span');
      d.append(b, document.createTextNode(' '), s);
      host.appendChild(d);
    }
    const s = d.querySelector('span');
    if (s) s.textContent = line || 'TeX is getting ready.';
  }

  // fades on the status line where its contents run past the window
  statusEdges() {
    const st = $('#status');
    if (!st) return;
    const cut = st.scrollWidth - st.clientWidth > 2;
    st.classList.toggle('st-fade-l', cut && st.scrollLeft > 2);
    st.classList.toggle('st-fade-r', cut && st.scrollLeft + st.clientWidth < st.scrollWidth - 2);
    this.phoneStatusWhole(st);
  }

  // A phone's status bar (440 px and narrower) never shows a label cut by its edge: an item that
  // is only partly inside the bar is not drawn (visibility, so it keeps its place and comes back
  // whole once a scroll or a wider window brings it in). Where the page number or the word count
  // would not fit whole, the bar wraps: they go to a second row, whole, with the items after them.
  phoneStatusWhole(st) {
    if (this._pswBusy) return;
    this._pswBusy = true; try { this._phoneStatusWhole(st); } finally { this._pswBusy = false; }
  }
  _phoneStatusWhole(st) {
    const phone = window.innerWidth <= 440;
    // the storage warning ("Not kept in this browser...") is a line of its own above the bar on a
    // phone, not an item that pushes the views and the page number along the row
    const save = document.getElementById('st-save');
    if (save) {
      const banner = phone && !save.classList.contains('st-quiet') && save.offsetParent !== null || phone && !save.classList.contains('st-quiet') && save.parentElement !== st;
      if (banner && save.parentElement === st) { st.parentElement.insertBefore(save, st); save.classList.add('st-banner'); }
      else if (!banner && save.parentElement !== st) { st.insertBefore(save, document.getElementById('b-new')); save.classList.remove('st-banner'); }
      else if (!phone && save.parentElement !== st) { st.insertBefore(save, document.getElementById('b-new')); save.classList.remove('st-banner'); }
    }
    // "Page" and " words" can be left out where the row is short of room (the accessible names stay)
    for (const [id, cls, re] of [['st-pages', 'st-pw', /^Page\s+/], ['st-words', 'st-ww', /\s+words?$/]]) {
      const e = document.getElementById(id);
      if (!e) continue;
      // (only a phone splits the text: wider windows keep the plain text they had)
      if (!phone) { const sp = e.querySelector('.' + cls); if (sp) sp.replaceWith(...sp.childNodes); delete e.dataset.stFull; continue; }
      const t = e.textContent;
      if (e.querySelector('.' + cls) && e.dataset.stFull === t) continue;
      const m = re.exec(t);
      if (!m) { if (e.querySelector('.' + cls)) { e.textContent = t; } e.dataset.stFull = t; continue; }
      const span = document.createElement('span'); span.className = cls; span.textContent = m[0];
      const rest = document.createTextNode(cls === 'st-pw' ? t.slice(m[0].length) : t.slice(0, m.index));
      e.replaceChildren(...(cls === 'st-pw' ? [span, rest] : [rest, span]));
      e.dataset.stFull = e.textContent;
    }
    const kids = [...st.children].filter((e) => e.offsetParent && e.getBoundingClientRect().width > 0);
    for (const e of kids) e.classList.remove('st-part');
    st.classList.remove('st-wrap');
    if (!phone) { st.classList.remove('st-short'); return; }
    const S = st.getBoundingClientRect(), eps = 0.5;
    const part = (e) => { const r = e.getBoundingClientRect(); return (r.left < S.right - eps && r.right > S.right + eps) || (r.right > S.left + eps && r.left < S.left - eps); };
    const essential = ['st-pages', 'st-words', 'st-views', 'sv-mobile'].map((id) => document.getElementById(id)).filter((e) => e && e.offsetParent);
    // short of room at the start of the bar: the page number and the word count lose "Page" and
    // " words" before anything wraps (scrolled, the views are past the left edge, which is not a lack of room)
    if (st.scrollLeft < 1) {
      if (!st.classList.contains('st-short')) { if (essential.some(part)) st.classList.add('st-short'); }
      else {
        st.classList.remove('st-short');
        if (essential.some(part)) st.classList.add('st-short');
      }
    }
    for (const e of kids) if (part(e)) e.classList.add('st-part');
  }

  toast(msg, ms = 3200, action) {
    const t = $('#toast');
    t.replaceChildren();
    const s = document.createElement('span'); s.textContent = msg; t.appendChild(s);
    if (action) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = action.label;
      b.addEventListener('click', () => { t.hidden = true; action.fn(); });
      t.appendChild(b);
    }
    t.hidden = false;
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => { t.hidden = true; }, ms);
  }
}

function commonDir(names) {
  if (!names.length) return '';
  const parts = names.map((n) => n.split('/'));
  if (parts.some((p) => p.length < 2)) return '';
  const first = parts[0][0];
  return parts.every((p) => p[0] === first) ? first + '/' : '';
}
function stripTop(n) { const i = n.indexOf('/'); return i > 0 && n.split('/').length > 1 ? n.slice(i + 1) : n; }

// ---- for scripts on the page ------------------------------------------------------------
// window.rikuy.api: what a script on the page (an AI agent's, a test's) may count on. These
// names stay from version to version (commands and run came in 0.26.0; tools, callTool,
// getDocument, select, runCommand, editSource, insertGraph and undo with the agent tools, task
// 71, the others before); the rest of window.rikuy is the app itself and changes without notice.
// The agent tools (src/agent.js) are the same as WebMCP's: callTool(name, input) runs one as the
// browser's agent would, asking the person where the tool asks; the named methods are the same
// tools, throwing an Error with the tool's words where it returns one. Nothing here does more than a person at the keyboard can: a new
// source goes through the edit path typing takes (one undo takes it back), a compile is the
// one Download PDF runs, and a copy someone shared is read here but not changed.
function agentApi(app) {
  // (what the source pane and the typing queue hold, written first: an agent reads it all)
  const flush = () => { app.typeFlush(); if (app.srcRebuild.pending()) app.srcRebuild.flush(); };
  const mine = (what) => {
    if (document.body.classList.contains('guest')) throw new Error('rikuy.api.' + what + '() changes the document, and this one is open in guest view (a copy someone shared): a script can read it, not change it. getSource(), getFiles(), needs() and compile() work here.');
  };
  let tools = null;
  const T = () => tools || (tools = agentTools(app));
  const call = async (name, input) => { const r = await callAgentTool(app, T(), name, input); if (r && r.error) throw new Error(r.error); return r; };
  return Object.freeze({
    // the build: the package's version, and in the installed app the hash of its files too
    version: VERSION + (__RIKUY_APP__ && appInit().on ? '+' + appInit().v : ''),
    // resolves once the app has started and the document is on the page
    whenReady() { return app.ready.then(() => undefined); },
    // the main file's text, as it is now
    getSource() { flush(); return app.src(app.main); },
    // every file of the project: text as { name, text }, anything else as { name, bytes }
    getFiles() {
      flush();
      const out = [...app.files].map(([name, text]) => ({ name, text }));
      const seen = new Set(app.files.keys());
      for (const m of [app.assetBlobs, app.extra]) for (const [name, b] of m) if (!seen.has(name)) { seen.add(name); out.push({ name, bytes: b.size ?? b.byteLength ?? 0 }); }
      return out;
    },
    // the main file becomes this text, as one edit; resolves when the page shows it
    async setSource(text) {
      if (typeof text !== 'string') throw new TypeError('rikuy.api.setSource(text) takes the LaTeX source as a string.');
      await app.ready;
      mine('setSource');
      // a source the page cannot read would leave it showing the old text: refused, as a link's is
      try { buildModel({ files: new Map([...app.files, [app.main, text]]), main: app.main }); }
      catch (e) { throw new Error('The page cannot read this source (' + e.message + '). Nothing was changed.'); }
      // (an open dialog writes what it holds as it closes: before the two texts are compared)
      app.closePop(true, true);
      flush();
      const main = app.src(app.main), d = diff(main, text);
      if (!d) return;
      // (a caret on the page moves with the edit, as with any edit made around it: left where the
      // old page had it, the page drawn again would put it at another place, and a command run
      // later with no caret would act there)
      // (one whose words the edit took away is gone: no caret then, and the document's end stands
      // for it, src/ribbon.js)
      const ed = { s: d.s, e: d.s + d.del.length, t: d.ins }, c = app.caretNow();
      const gone = c && !c.ghost && c.f === app.main && ((ed.s < c.a && ed.e > c.a) || (ed.s < c.b && ed.e > c.b));
      const caret = c && !c.ghost && c.f === app.main && !gone ? (c.collapsed ? { f: c.f, p: mapPos([ed], c.p, 1), bias: 1 } : { f: c.f, p: mapPos([ed], c.a, 1), selA: mapPos([ed], c.a, 1), selB: mapPos([ed], c.b, -1) }) : null;
      if (gone) { getSelection().removeAllRanges(); app.rbLast = null; }
      app.closeGroup();
      app.commit([{ f: app.main, ...ed }], caret, 'api');
      app.closeGroup();
      if (app.src(app.main) !== text) throw new Error('The source could not be changed.');
    },
    // one run of TeX on the project as it is: { ok, engine, pages, problems, pdf }
    async compile() { await app.ready; flush(); return app.compileResult(); },
    // the scripts the text is in and the preamble does not set up: ids such as 'chinese'
    needs() { flush(); return [...(app.scriptNeedsNow(true) || [])]; },
    // what "Set it up" does; resolves to the engine the lines lead to, or null when none were added
    async setUpScripts() { await app.ready; mine('setUpScripts'); return app.scriptSetUp() || null; },
    // every command of the interface, as the ribbon, the keys and the search box have them:
    // [{ id, name, tab, group, keys, enabled }], enabled where the caret is now
    commands() {
      flush();
      const at = app.ribbonAt();
      if (at) at.memo = {};
      return commands().filter((c) => c.run && c.searchable !== false).map((c) => describeCommand(app, c, at));
    },
    // one command by its id where the caret is, as its button does: resolves to true when it ran,
    // false when it cannot run there (commands() says which can)
    async run(id, args) {
      await app.ready;
      mine('run');
      if (typeof id !== 'string' || !command(id) || !command(id).run) throw new TypeError('rikuy.api.run(id) takes the id of a command: rikuy.api.commands() lists them.');
      flush();
      const r = await app.runCommand(id, args);
      return r !== false;
    },
    // ---- the agent tools (src/agent.js), as WebMCP has them
    tools: Object.freeze(TOOLS.map((t) => Object.freeze({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: t.annotations, method: t.api }))),
    // one tool by its name: its result, or { error } in plain words (never throws)
    callTool(name, input) { return callAgentTool(app, T(), name, input); },
    // the document as data: sections, formulas, figures, graphs, citations, labels, problems...
    getDocument(include) { return call('get_document', Array.isArray(include) ? { include } : include && typeof include === 'object' ? include : {}); },
    // the caret (start) or a selection (start to end) at a place of a file's source
    select(file, start, end) { return call('select', { file, start, end }); },
    // a command, as run() does, saying what it changed: { ran, changed, undoSteps, selection }
    runCommand(id, args) { return call('run_command', { id, args }); },
    // { file, start, end, text, expected } or { at: 'selection', text }: one edit, said as changed
    editSource(edit) { return call('edit_source', edit); },
    // an interactive graph after the caret's paragraph
    insertGraph(spec, caption) { return call('insert_graph', { spec, caption }); },
    // the agent's own last edit back: a number of steps, or the step an edit returned
    undo(steps) { return call('undo', typeof steps === 'string' ? { step: steps } : steps && typeof steps === 'object' ? steps : steps ? { steps } : {}); }
  });
}

// (joined so that no module takes a name another or the app has: joinMethods throws, naming both)
joinMethods(App.prototype, { 'src/collab.js': collab, 'src/word.js': word, 'src/ribbon.js': ribbon, 'src/nav.js': nav, 'src/review.js': review, 'src/ribbon/tabs.js': tabs,
  'src/ui/gallery.js': galleryMethods, 'src/ui/search.js': searchMethods, 'src/ui/menu.js': menuMethods, 'src/ui/helppane.js': helpPaneMethods, 'src/cmd/*.js': cmdMethods });
// one item of the insert list, where the caret is: what the ribbon's Insert buttons press
App.prototype.insertFromPalette = function (k) {
  const c = this.caretNow(), x = paletteItems().find((y) => y.k === k);
  if (c && x) this.runPalette(x, c.ghost ? null : { f: c.f, a: c.a, b: c.b }, c.ghost ? this.ghost : null);
};
// Every page is drawn, so Chromium's accessibility tree, which leaves out what it does not draw
// (content-visibility: auto), has the whole document for screen readers and agents: on
// dev/bench/long 11 of 11 formulas and 43 of 43 headings, against 0 and 2 when only the pages
// near the view were drawn, for 130 ms more on its first render and 1 to 2 ms of layout and style
// a key. A document so big that drawing it whole could take the tab down (500 formulas of 120
// terms each, 1.3 million elements, crashed Chromium's renderer) has only the pages near the view
// drawn, as before (#pages.lazy). The items' elements are counted at most every two seconds while
// their number stays the same: one walk in the browser, under a millisecond for a long paper. The
// class comes on before the layout and goes only after it: the old pages of a big document are
// still there while the new ones are measured, and drawing them all then took the tab down too.
const LAZY = 250000;
App.prototype.lazyPages = function (items) {
  const now = performance.now();
  if (this.lazyAt != null && items.length === this.lazyItems && now - this.lazyAt < 2000) return this.lazyBig;
  this.lazyAt = now; this.lazyItems = items.length;
  let n = 0;
  for (const it of items) if (it.el) { n += it.el.getElementsByTagName('*').length; if (n > LAZY) break; }
  this.lazyBig = n > LAZY;
  if (this.lazyBig) this.root.classList.add('lazy');
  return this.lazyBig;
};
// a link opened from a command (Help's) as one in a document is: web and mail addresses only
// (an agent's tool never opens one: src/agent.js PERSON, and this for what that list misses)
App.prototype.openLink = function (u) { if (this.agentDepth) { this.toast('An AI agent asked to open a link; only you open links.'); return false; } return openLink(u); };
App.prototype.textSigNow = function () { return textSig(this.main, [...this.files.entries()]); };
// what the PDF was made from: the text and the engine chosen, so a PDF from another engine is not
// taken as this one's (rikuy.api.compile and Download PDF right after the engine was changed)
App.prototype.pdfSigNow = function (li) { return this.textSigNow() + '|' + this.engineChoice() + '|' + this.shellMode(li); };
// how shell escape runs for the open project: restricted (a stranger's, not allowed), on or off;
// part of what a PDF was made from, as the engine is: after Allow, or Shell escape ticked, with
// the preview closed, api.compile, Download PDF and Print gave the restricted PDF as this one's
App.prototype.shellMode = function (li = this.linkCache && this.linkCache.get(this.name + '|' + this.main)) { return li && !li.allowed ? 'restricted' : this.prefs.shellEscape !== false ? 'shell' : 'no shell'; };
// the Word worker's files, asked for as the page asks for its other files (src/word.js)
App.prototype.assetUrl = asset;

// The native core (src/native.js), a file beside the page (build.mjs: its name and SHA-256 are in
// the bundle). It is fetched once the page is in use, when the browser is idle: the first visit
// on a slow phone line waits for none of its bytes, and the document's first build is
// JavaScript's (the core gains little there). The bytes must have the hash the bundle names. If
// it cannot run (an old browser, a policy without WebAssembly, no network), the editor stays
// JavaScript, as it was before the core.
let coreLoading = null;
function loadCoreLater() {
  if (coreLoading) return coreLoading;
  coreLoading = new Promise((done) => {
    const go = async () => {
      try {
        // (no SubtleCrypto, as on a page over plain http: no check, so no core; and a host that
        // compiles no WebAssembly, which also forbids requests: nothing is asked for, so its
        // console stays clean. JavaScript is exact.)
        if (!(window.crypto && crypto.subtle) || !coreCanRun()) return done(false);
        const C = __RIKUY_CORE__;
        const r = await fetch(asset(C.file), { credentials: 'same-origin' });
        if (!r.ok) return done(false);
        const bytes = new Uint8Array(await r.arrayBuffer());
        const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
        if (h !== C.sha256) return done(false);
        done(await loadCore(bytes));
      } catch (e) { done(false); }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1500);
  });
  return coreLoading;
}

// The Rust source scanner (rust/scan, RUST-PLAN B1), beside the page like the core: fetched once
// the page is idle, checked against the hash in the bundle, and unused until then. A text's
// comments stay JavaScript when it has not arrived or the hash does not match.
let scanLoading = null;
function loadScanLater() {
  if (scanLoading) return scanLoading;
  scanLoading = new Promise((done) => {
    const go = async () => {
      try {
        if (!(window.crypto && crypto.subtle) || !coreCanRun()) return done(false);
        const S = __RIKUY_SCAN__;
        const r = await fetch(asset(S.file), { credentials: 'same-origin' });
        if (!r.ok) return done(false);
        const bytes = new Uint8Array(await r.arrayBuffer());
        const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
        if (h !== S.sha256) return done(false);
        done(await loadScan(bytes));
      } catch (e) { done(false); }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1500);
  });
  return scanLoading;
}

// The model's text runs in Rust (rust/runs, RUST-PLAN B3), the same way as the scanner: fetched
// when the page is idle, checked against the hash in the bundle, and handed to src/model.js only
// then (the word counts too, from the first unit: B3's measure). A trap in it turns it off for the
// session and the JavaScript runs. (B10a: the same module counts a document's letters by script
// for src/scripts.js documentLang, setNativeScripts, and takes a file's next version as a splice.)
let runsLoading = null;
function loadRunsLater() {
  if (runsLoading) return runsLoading;
  runsLoading = new Promise((done) => {
    const go = async () => {
      try {
        if (!(window.crypto && crypto.subtle) || !coreCanRun()) return done(false);
        const S = __RIKUY_RUNS__;
        const r = await fetch(asset(S.file), { credentials: 'same-origin' });
        if (!r.ok) return done(false);
        const bytes = new Uint8Array(await r.arrayBuffer());
        const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
        if (h !== S.sha256) return done(false);
        const ok = await loadRuns(bytes);
        if (ok) { setNativeRuns(nativeRuns, 0); setNativeScripts(nativeScripts); }
        done(ok);
      } catch (e) { done(false); }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1500);
  });
  return runsLoading;
}

// The diff in Rust (rust/diff, RUST-PLAN B4), the same way: fetched when the page is idle, checked
// against the hash in the bundle, and handed to src/diff.js only then (Review's marks, merge3, Word's
// alignment). A trap in it turns it off for the session and the JavaScript runs.
let diffLoading = null;
function loadDiffLater() {
  if (diffLoading) return diffLoading;
  diffLoading = new Promise((done) => {
    const go = async () => {
      try {
        if (!(window.crypto && crypto.subtle) || !coreCanRun()) return done(false);
        const S = __RIKUY_DIFF__;
        const r = await fetch(asset(S.file), { credentials: 'same-origin' });
        if (!r.ok) return done(false);
        const bytes = new Uint8Array(await r.arrayBuffer());
        const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
        if (h !== S.sha256) return done(false);
        const ok = await loadDiff(bytes);
        if (ok) setNativeDiff(nativeDiff);
        done(ok);
      } catch (e) { done(false); }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1500);
  });
  return diffLoading;
}

// The bibliography reader in Rust (rust/bib, RUST-PLAN B5), the same way: fetched when the page is
// idle, checked against the hash in the bundle, and handed to src/bib.js only then (parseBib). A
// trap in it turns it off for the session and the JavaScript runs.
let bibLoading = null;
function loadBibLater() {
  if (bibLoading) return bibLoading;
  bibLoading = new Promise((done) => {
    const go = async () => {
      try {
        if (!(window.crypto && crypto.subtle) || !coreCanRun()) return done(false);
        const S = __RIKUY_BIB__;
        const r = await fetch(asset(S.file), { credentials: 'same-origin' });
        if (!r.ok) return done(false);
        const bytes = new Uint8Array(await r.arrayBuffer());
        const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
        if (h !== S.sha256) return done(false);
        const ok = await loadBib(bytes);
        if (ok) setNativeBib(nativeParseBib);
        done(ok);
      } catch (e) { done(false); }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1500);
  });
  return bibLoading;
}

// Zip and XML in Rust (rust/zip, RUST-PLAN B7): fetched when idle (or immediately on first
// project .zip import/export via loadZipNow), checked against the hash in the bundle. Eliminates
// runtime JSZip CDN fetches; a trap turns it off for the session and the JS fallback runs.
let zipLoading = null, zipIdleCancel = null;
function fetchZipWasm() {
  return (async () => {
    try {
      if (!(window.crypto && crypto.subtle) || !coreCanRun()) return false;
      const S = __RIKUY_ZIP__;
      const r = await fetch(asset(S.file), { credentials: 'same-origin' });
      if (!r.ok) return false;
      const bytes = new Uint8Array(await r.arrayBuffer());
      const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
      if (h !== S.sha256) return false;
      return await loadZip(bytes);
    } catch (e) { return false; }
  })();
}
function loadZipNow() {
  if (zipOn()) return Promise.resolve(true);
  if (zipIdleCancel) { zipIdleCancel(); zipIdleCancel = null; }
  if (!zipLoading) zipLoading = fetchZipWasm();
  return zipLoading;
}
function loadZipLater() {
  if (zipLoading || zipOn()) return zipLoading || Promise.resolve(true);
  let resolveIdle;
  const p = new Promise((r) => { resolveIdle = r; });
  const go = () => { zipIdleCancel = null; fetchZipWasm().then(resolveIdle); };
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(go, { timeout: 4000 });
    zipIdleCancel = () => { cancelIdleCallback(id); zipLoading = null; };
  } else {
    const id = setTimeout(go, 1500);
    zipIdleCancel = () => { clearTimeout(id); zipLoading = null; };
  }
  zipLoading = p;
  return p;
}

// Small pure functions in Rust (tex/vendor/pure/rikuy-pure.wasm.b64, rust/pure, RUST-PLAN B8):
// fetched when idle, checked against __RIKUY_PURE__'s SHA-256, then wired into problems, texlog,
// spell/words, and scripts. JavaScript runs until then and on any trap.
let pureLoading = null;
function loadPureLater() {
  if (pureLoading || pureOn()) return pureLoading || Promise.resolve(true);
  pureLoading = new Promise((resolve) => {
    const go = async () => {
      try {
        if (!(window.crypto && crypto.subtle) || !coreCanRun()) { resolve(false); return; }
        const S = __RIKUY_PURE__;
        const r = await fetch(asset(S.file), { credentials: 'same-origin' });
        if (!r.ok) { resolve(false); return; }
        const bytes = new Uint8Array(await r.arrayBuffer());
        const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
        if (h !== S.sha256) { resolve(false); return; }
        const ok = await loadPure(bytes);
        if (ok) {
          setNativeProblems(nativeScanProblems);
          setNativeTeXLog(nativeParseTeXLog);
          setNativeWords(nativeWordsIn);
          setNativeScriptsIn(nativeCountScripts);
        }
        resolve(ok);
      } catch (e) { resolve(false); }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 });
    else setTimeout(go, 1500);
  });
  return pureLoading;
}

// Line-breaking & paragraph height engine in Rust (tex/vendor/line/rikuy-line.wasm.b64, rust/line, RUST-PLAN B11):
// fetched when idle, checked against __RIKUY_LINE__'s SHA-256. DOM measure() remains default;
// app.line exposes the engine for benchmarking, oracle verification, and future hybrid layout.
let lineLoading = null;
function loadLineLater() {
  if (lineLoading || lineOn()) return lineLoading || Promise.resolve(true);
  lineLoading = new Promise((resolve) => {
    const go = async () => {
      try {
        if (!(window.crypto && crypto.subtle) || !coreCanRun()) { resolve(false); return; }
        const S = __RIKUY_LINE__;
        const r = await fetch(asset(S.file), { credentials: 'same-origin' });
        if (!r.ok) { resolve(false); return; }
        const bytes = new Uint8Array(await r.arrayBuffer());
        const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
        if (h !== S.sha256) { resolve(false); return; }
        const ok = await loadLine(bytes);
        resolve(ok);
      } catch (e) { resolve(false); }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 });
    else setTimeout(go, 1500);
  });
  return lineLoading;
}

// Pure preamble and source readers in Rust (tex/vendor/edits/rikuy-edits.wasm.b64, rust/edits, RUST-PLAN B9):
// fetched when idle, checked against __RIKUY_EDITS__'s SHA-256, then wired into preamble, pagesrc,
// looks, styles, lists, and refsrc. JavaScript runs until then and on any trap.
let editsLoading = null;
function loadEditsLater() {
  if (editsLoading || editsOn()) return editsLoading || Promise.resolve(true);
  editsLoading = new Promise((resolve) => {
    const go = async () => {
      try {
        if (!(window.crypto && crypto.subtle) || !coreCanRun()) { resolve(false); return; }
        const S = __RIKUY_EDITS__;
        const r = await fetch(asset(S.file), { credentials: 'same-origin' });
        if (!r.ok) { resolve(false); return; }
        const bytes = new Uint8Array(await r.arrayBuffer());
        const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
        if (h !== S.sha256) { resolve(false); return; }
        const ok = await loadEdits(bytes);
        if (ok) {
          setNativePreamble({ packages: nativePackages, parseKV: nativeParseKV, docClass: nativeDocClass, lastCall: nativeLastCall, defines: nativeDefines });
          setNativePageSrc({ geometryPlaces: nativeGeometryPlaces });
          setNativeLooks({ titleLines: nativeTitleLines, readFormat: nativeReadFormat });
          setNativeStyles({ thmMakersIn: nativeThmMakersIn });
          setNativeLists({ listSetup: nativeListSetup });
          setNativeRefSrc({ cmdCalls: nativeCmdCalls });
        }
        resolve(ok);
      } catch (e) { resolve(false); }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 });
    else setTimeout(go, 1500);
  });
  return editsLoading;
}

const app = new App();
// (the Rust line-breaking engine: whether it runs, and how often, for the tests and the console)
app.line = {
  on: lineOn,
  stats: lineStats,
  load: loadLineLater,
  breakParagraphs,
  breakParagraphsJS,
  nativeBreakParagraphs,
  measureFontCanvas,
  flushEstimated: () => app.flushEstimated(),
  setHybrid: (on) => { app.layout.hybridEnabled = !!on; },
  get hybridEnabled() { return app.layout.hybridEnabled; },
  get estimatedCount() { return app.layout.hybridStats.estimatedCount; },
  get refinedCount() { return app.layout.hybridStats.refinedCount; },
  get hybridPasses() { return app.layout.hybridStats.hybridPasses; },
  get hybridMs() { return app.layout.hybridStats.hybridMs; },
};
// (the Rust preamble/source readers: whether it runs, and how often, for the tests and the console)
app.edits = { on: editsOn, stats: editsStats, load: loadEditsLater };
// (the Rust pure functions: whether they run, and how often, for the tests and the console)
app.pure = { on: pureOn, stats: pureStats, load: loadPureLater };

// Incremental LaTeX parser in Rust (tex/vendor/parse/rikuy-parse.wasm.b64, rust/parse, RUST-PLAN B2b):
// fetched when idle, checked against __RIKUY_PARSE__'s SHA-256, then wired into src/parser.js
// via setRustParse (preferred over C++/JS; falls back on short texts or Wasm trap).
let parseLoading = null;
function loadParseLater() {
  if (parseLoading) return parseLoading;
  parseLoading = new Promise((done) => {
    const go = async () => {
      try {
        if (!(window.crypto && crypto.subtle) || !coreCanRun()) return done(false);
        const S = __RIKUY_PARSE__;
        const r = await fetch(asset(S.file), { credentials: 'same-origin' });
        if (!r.ok) return done(false);
        const bytes = new Uint8Array(await r.arrayBuffer());
        const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
        if (h !== S.sha256) return done(false);
        done(await loadParse(bytes));
      } catch (e) { done(false); }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1500);
  });
  return parseLoading;
}
app.parse = { on: parseOn, stats: parseStats, load: loadParseLater, same: (t) => { const u = scanUserSigs(t, {}), c = nativeParseRust(t, u, true); return !!c && JSON.stringify(c) === JSON.stringify(parseJS(t, u)); } };
// Ribbon state & paint-list engine in Rust (tex/vendor/ui/rikuy-ui.wasm.b64, rust/ui, RUST-PLAN B-UI Phase 1):
// fetched when idle, checked against __RIKUY_UI__'s SHA-256; src/ribbon/paint.js uses it once loaded
// and falls back to JS before load, on trap, or when app.ui.forceJs(true) is set for dual-mode tests.
let uiLoading = null;
function loadUiLater() {
  if (uiLoading) return uiLoading;
  uiLoading = new Promise((resolve) => {
    const go = async () => {
      try {
        // (a host that compiles no WebAssembly, which also forbids requests: nothing is asked for)
        if (!(window.crypto && crypto.subtle) || !coreCanRun()) { resolve(false); return; }
        const S = __RIKUY_UI__;
        if (!S || !S.file) { resolve(false); return; }
        const r = await fetch(asset(S.file), { credentials: 'same-origin' });
        if (!r.ok) { resolve(false); return; }
        const buf = await r.arrayBuffer();
        const dig = await crypto.subtle.digest('SHA-256', buf);
        const hex = Array.from(new Uint8Array(dig), (b) => b.toString(16).padStart(2, '0')).join('');
        if (hex !== S.sha256) { resolve(false); return; }
        const ok = await loadUi(buf);
        if (ok && app.rbBuilt) { app.ribbonSync(); }
        resolve(ok);
      } catch (e) { resolve(false); }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => go(), { timeout: 2000 });
    else setTimeout(go, 400);
  });
  return uiLoading;
}
app.ui = { on: uiOn, stats: uiStats, load: loadUiLater, forceJs: setUiForceJs };
// (the Rust zip/XML core: whether it runs, and how often, for the tests and the console)
app.zip = { on: zipOn, stats: zipStats, load: loadZipNow };
// (the Rust bibliography reader: whether it runs, and how often, for the tests and the console)
app.bib = { on: bibOn, stats: bibStats, load: loadBibLater };
// (the Rust diff: whether it runs, and how often, for the tests and the console)
app.diff = { on: diffOn, stats: diffStats, load: loadDiffLater };
// (the Rust text runs: whether they run, and how often, for the tests and the console)
app.runs = { on: runsOn, stats: runsStats, load: loadRunsLater };
// (for the tests and a look in the console: whether the core runs, what it has parsed, and
// whether its tree of a text is JavaScript's)
app.core = {
  ready: coreReady, stats: coreStats, load: loadCoreLater,
  same: (t) => { const u = scanUserSigs(t, {}), c = nativeParse(t, u, true); return !!c && JSON.stringify(c) === JSON.stringify(parseJS(t, u)); },
  // off and on again, for a comparison in the page (dev/bench_native_page.py)
  use: (on) => { setNativeParse(on && coreReady() ? nativeParse : null); }
};
// the incremental model build (src/model.js): on, and how many builds took it, for the tests and
// dev/bench_native_page.py --toggle incr
app.incr = INCR;
Object.defineProperty(app, 'api', { value: agentApi(app), enumerable: true });
window.rikuy = app;
installCollab(app);
installWord(app);
installRibbon(app);
// (Alt and a dialog's letter, before the keys of the commands: src/ui/kit.js)
kit.installAccessKeys();
installKeys(app, isMac, (id, at) => app.runCommand(id, null, at));
installSearch(app);
installJumpHistory(app);
installMenu(app);
installFileView(app);
installDock(app);
installQat(app);
installDialogKeys(app);
// motion (src/motion.js), Word's animated caret (src/caret.js), and the tools an AI agent in this
// browser may use where the browser offers them (src/webmcp.js, WebMCP)
installMotion(app);
app.caret = installCaret(app);
app.ready.then(() => installWebMcp(app), () => {});
app.isBalanced = isBalanced;
// for tests and the batches' own checks: the registry and the parts controls are made of
app.cmds = { command, commands, describe, enabled, register, unregister, run: (id, args) => runCmd(app, id, args) };
app.kit = kit;
app.init().catch((e) => { console.error(e); app.readyFail(e); const b = document.getElementById('boot'); if (b) b.textContent = 'Rikuy could not start: ' + e.message; });
