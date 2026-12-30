import { planStatus } from '../ui/plan.js';
// Batch B12, View: the PDF preview, the source pane and the zoom in the bar; the three views of the
// status bar (Page, LaTeX, PDF: one at a time, at the same place); Show LaTeX, which turns one
// block of the page into its source where it stands and back; and the View tab: Read Mode, Print
// Layout, LaTeX Mode, Draft, Show LaTeX, One page, Multiple pages, Side to Side, Dark page, Focus
// (Show marks there is B2's). Nothing here writes to the source but what is typed into a block shown as LaTeX.

import { register, onInstall, commands } from '../commands.js';
import { keyTitle, macUA } from '../keys.js';
import { $, PREFS, store, setAttr, setProp } from '../ui/dom.js';
import { openMenu } from '../ui/kit.js';
import { buildModel } from '../model.js';
import { hunks } from '../diff.js';
import { groupOf } from '../ribbon/order.js';
import { rulerInstall, rulerSync, rulerNarrow } from '../ui/ruler.js';
import { crossFade } from '../motion.js';

const always = () => true;
const cls = () => document.body.classList;
const PX_PER_PT = 96 / 72.27;
const ICON = {
  read: '<path d="M2.5 4.5q3.5-1 7.5 1 4-2 7.5-1v11q-3.5-1-7.5 1-4-2-7.5-1zM10 5.5v11"/>',
  print: '<path d="M5.5 2.5h9v15h-9zM8 6h4M8 9h4M8 12h3"/>',
  latex: '<path d="m7 6-4 4 4 4m6-8 4 4-4 4"/>',
  draft: '<path d="M4 4h12M4 7.5h12M4 11h12M4 14.5h7"/><path d="M2 9.25h16" stroke-dasharray="1.5 1.5"/>',
  web: '<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c-2.5 2-2.5 12 0 14M10 3c2.5 2 2.5 12 0 14"/>',
  ruler: '<path d="M2.5 7h15v6h-15zM5.5 7v2.5M8.5 7v1.5M11.5 7v2.5M14.5 7v1.5"/>',
  showtex: '<path d="M3 4.5h6v11H3zM11 4.5h6v11h-6zM4.5 8h3M4.5 11h3M13 8l1.5 1.5L13 11"/>',
  one: '<path d="M6.5 3h7v14h-7z"/>',
  many: '<path d="M2.5 4h6.5v12H2.5zM11 4h6.5v12H11z"/>',
  side: '<path d="M2.5 5h6v10h-6zM11.5 5h6v10h-6zM9.5 10h1M13 2.5l1.5 1.5L13 5.5"/>',
  dark: '<path d="M14.5 12.5A6 6 0 0 1 7.5 5.5a6 6 0 1 0 7 7z"/>',
  focus: '<path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/>'
};

// the views a person switches between, each across the window
const VIEWS = ['page', 'latex', 'pdf'];
const viewIs = (v) => (app) => (app.view || 'page') === v;
// Word's views are one at a time: another chosen leaves the Outline view (the side panel's, beside
// the page), as Print Layout chosen from Outline does in Word. Print Layout did nothing there, and
// both buttons stayed pressed
const leaveOutline = (app) => { if (app.outlineView) app.setOutlineView(false); };

register(
  // (Word's Ctrl+F2 is Print Preview: here the PDF as TeX makes it)
  { id: 'preview', name: 'Preview', el: 'b-pdf', static: true, place: 'bar', title: 'Preview (Ctrl+F2): show the PDF as TeX makes it, beside the page', keys: ['Ctrl+F2', 'Ctrl+Alt+I'], keyScope: 'app', synonyms: ['PDF', 'Compile', 'Print Preview'], when: always, run: (app) => app.togglePdf() },
  { id: 'source', name: 'Source', el: 'b-src', static: true, place: 'bar', title: 'Show the source beside the page (Ctrl+\\)', keysElsewhere: ['Ctrl+\\'], synonyms: ['LaTeX source', 'Code'], when: always, run: (app) => app.toggleSource() },
  { id: 'zoom-out', name: 'Zoom out', el: 'b-zout', static: true, place: 'bar', only: 'wide', title: 'Zoom out (Ctrl+-): show the page smaller', keysElsewhere: ['Ctrl+-'], when: always, run: (app) => app.setZoom(-1) },
  { id: 'zoom-fit', name: 'Fit width', el: 'zoomv', static: true, place: 'bar', title: 'Fit width: fit the page to the window\'s width; the button shows the zoom as a percentage of the page\'s size', synonyms: ['Zoom'], when: always, run: (app) => app.setZoom(0) },
  { id: 'zoom-in', name: 'Zoom in', el: 'b-zin', static: true, place: 'bar', only: 'wide', title: 'Zoom in (Ctrl+=): show the page larger', keysElsewhere: ['Ctrl+='], when: always, run: (app) => app.setZoom(+1) },

  // ---- the status bar: Page · LaTeX · PDF, and the zoom slider (Word's view buttons and slider)
  { id: 'view-page', name: 'Page view', el: 'sv-page', static: true, place: 'status', kind: 'toggle', title: 'Page: the typeset page you type on, at the same place', synonyms: ['Print Layout', 'Typeset page', 'Editing view'],
    when: always, on: (app) => viewIs('page')(app) && !app.outlineView, run: (app) => { leaveOutline(app); app.setView('page'); }, sync: (app) => app.viewSync() },
  { id: 'view-latex', name: 'LaTeX view', el: 'sv-latex', static: true, place: 'status', kind: 'toggle', title: 'LaTeX: the source across the window, the caret at the same place', synonyms: ['Source view', 'Code view', 'LaTeX Mode'],
    when: always, on: viewIs('latex'), run: (app) => { leaveOutline(app); app.setView('latex'); } },
  { id: 'view-pdf', name: 'PDF view', el: 'sv-pdf', static: true, place: 'status', kind: 'toggle', title: 'PDF: TeX\'s PDF across the window, at the same place', synonyms: ['Read Mode', 'Reading view', 'PDF preview'],
    when: always, on: viewIs('pdf'), run: (app) => { leaveOutline(app); app.setView('pdf'); } },
  // Mobile View, as Word's phone app has it: Web Layout's reflowed text at a size to read, the
  // default on a window under 700 px; off is Print Layout, TeX's pages. One tap in the status bar,
  // remembered on this device (prefs.narrowWeb, apart from a wide window's Web Layout)
  { id: 'mobile-view', name: 'Mobile View', el: 'sv-mobile', static: true, place: 'status', only: 'narrow', kind: 'toggle',
    title: 'Mobile View: the text at a size to read, its lines as wide as the screen (Web Layout). Off: the pages as TeX sets them (Print Layout)', synonyms: ['Web Layout', 'Print Layout', 'Reflow', 'Phone view', 'Reading size'],
    when: always, on: (app) => viewIs('page')(app) && app.webOn(), run: (app) => { const on = !(viewIs('page')(app) && app.webOn()); if (on) leaveOutline(app); app.setView('page'); app.setWeb(on); } },
  { id: 'zoom-slider', name: 'Zoom', el: 'st-zoom', role: 'slider', static: true, place: 'status', only: 'wide', title: 'Zoom: drag, or Ctrl and + or -', synonyms: ['Zoom slider', 'Magnification'],
    when: always, run: (app, args) => app.zoomTo((+args || 100) / 100, null) },
  { id: 'zoom-level', name: 'Zoom level', el: 'st-zoomv', static: true, place: 'status', only: 'wide', title: 'Show the page at its actual size; the button says the zoom (Ctrl+0)', when: always, run: (app) => app.zoomTo(1, null) },

  // ---- View ▸ Views
  { id: 'read-mode', name: 'Read Mode', order: 10, title: 'Read Mode (Alt+Shift+V): TeX\'s PDF across the window, to read (the status bar\'s PDF)', synonyms: ['Reading view', 'PDF view', 'Full screen reading'], keys: ['Alt+Shift+V'], keyScope: 'app', mac: { 'Alt+Shift+V': 'Control+Shift+V' },
    tab: 'view', group: 'views', el: 'rw-read', label: 'Read Mode', kind: 'toggle', icon: ICON.read, when: always, on: viewIs('pdf'), run: (app) => { if (app.view !== 'pdf') leaveOutline(app); app.setView(app.view === 'pdf' ? 'page' : 'pdf'); } },
  { id: 'print-layout', name: 'Print Layout', order: 20, title: 'Print Layout (Ctrl+Alt+P): the typeset page you type on (the status bar\'s Page)', synonyms: ['Page view', 'Normal view'], keys: ['Ctrl+Alt+P'], keyScope: 'app',
    tab: 'view', group: 'views', el: 'rw-print', label: 'Print Layout', kind: 'toggle', icon: ICON.print, when: always, on: (app) => viewIs('page')(app) && !app.draftOn() && !app.webOn() && !app.outlineView, run: (app) => { leaveOutline(app); app.setDraft(false); app.setWeb(false); app.setView('page'); } },
  { id: 'web-layout', name: 'Web Layout', order: 22, title: 'Web Layout: the text as wide as the window, no pages; its lines break where the window does, not where TeX does (the PDF is TeX\'s)', synonyms: ['Web view', 'Reflow', 'No pages', 'Wrap to window'],
    tab: 'view', group: 'views', el: 'rw-web', label: 'Web Layout', kind: 'toggle', icon: ICON.web, when: always, on: (app) => viewIs('page')(app) && app.webOn(), run: (app) => { const on = !(viewIs('page')(app) && app.webOn()); if (on) leaveOutline(app); app.setView('page'); app.setWeb(on); } },
  // (Word's Alt+F9 shows every field's code: here the whole document as its LaTeX)
  { id: 'latex-mode', name: 'LaTeX Mode', order: 25, title: 'LaTeX Mode (Alt+F9): the source across the window, the caret at the same place (the status bar\'s LaTeX)', synonyms: ['LaTeX view', 'Source view', 'Code', 'Toggle all field codes'], keys: ['Alt+F9'], keyScope: 'app',
    tab: 'view', group: 'views', el: 'rw-latex', label: 'LaTeX Mode', kind: 'toggle', icon: ICON.latex, when: always, on: viewIs('latex'), run: (app) => { if (app.view !== 'latex') leaveOutline(app); app.setView(app.view === 'latex' ? 'page' : 'latex'); } },
  { id: 'draft', name: 'Draft', order: 30, title: 'Draft (Ctrl+Alt+N): the pages run on, one under the other, a dotted line where TeX turns the page', synonyms: ['Continuous', 'Draft view', 'No page breaks'], keys: ['Ctrl+Alt+N'], keyScope: 'app',
    tab: 'view', group: 'views', el: 'rw-draft', label: 'Draft', kind: 'toggle', icon: ICON.draft, when: always, on: (app) => app.draftOn(), run: (app) => { if (!app.draftOn()) leaveOutline(app); app.setView('page'); app.setDraft(!app.draftOn()); } },

  // ---- Show LaTeX: a block of the page as its source, where it stands (Word's equation Linear)
  { id: 'show-latex', name: 'Show LaTeX', title: 'Show this paragraph or equation as its LaTeX, where it stands, to edit; again or Esc shows it typeset (Shift+F9; Ctrl+Shift+= in an equation)', synonyms: ['Linear', 'Professional', 'Toggle field codes', 'Edit LaTeX', 'Show source here', 'Raw LaTeX'],
    // (View > Show always; the Equation tab's Conversions group, Word's place for Linear, once
    // that group is declared: B13 declares it in src/ribbon/order.js)
    tab: 'view', group: 'show', el: 'rw-showtex', order: 10, label: 'Show LaTeX', kind: 'toggle', icon: ICON.showtex, keys: ['Shift+F9'], keyScope: 'page',
    also: groupOf('equation', 'conversions') ? [{ tab: 'equation', group: 'conversions', el: 're-latex' }] : [],
    menu: { text: 90, selection: 90, list: 90, heading: 90 },
    when: (app, at) => app.showLatexBlocks(at).length > 0, whyNot: () => 'Put the caret in a paragraph or an equation of the page first.',
    on: (app, at) => { const bs = app.showLatexBlocks(at); return bs.length > 0 && bs.every((B) => B.tex && B.tex.view); },
    run: (app, args, at) => app.showLatex(at) },

  // ---- View ▸ Show ▸ Ruler (src/ui/ruler.js): the margins and the caret's paragraph, dragged
  { id: 'ruler', name: 'Ruler', order: 1, title: 'The rulers: the margins and the paragraph\'s indents, first line and tab, dragged to change them', synonyms: ['Show ruler', 'Rulers', 'Indent markers', 'Tab stops', 'Margins ruler'],
    tab: 'view', group: 'show', el: 'rw-ruler', label: 'Ruler', kind: 'toggle', icon: ICON.ruler,
    when: () => !rulerNarrow(), whyNot: () => 'The ruler needs a window at least 640 px wide. Layout\'s Indent and Spacing fields and Margins set the same on a narrower one. The markers take the arrow keys.',
    on: (app) => !!app.prefs.ruler, run: (app) => app.setRuler(!app.prefs.ruler) },

  // ---- View ▸ Zoom
  { id: 'zoom-100', name: '100%', order: 10, title: 'The page at its actual size (Ctrl+0)', synonyms: ['Actual size', 'Zoom 100'], tab: 'view', group: 'zoom', el: 'rw-100', label: '100%', keysElsewhere: ['Ctrl+0'],
    icon: '<circle cx="8.5" cy="8.5" r="5"/><path d="M12.2 12.2 16.5 16.5"/>', when: always, run: (app) => { app.setPagesAcross(0); app.zoomTo(1, null); } },
  { id: 'one-page', name: 'One page', order: 20, title: 'A whole page in the window', synonyms: ['Whole page', 'Fit page', 'Zoom one page'], tab: 'view', group: 'zoom', el: 'rw-one', label: 'One page', icon: ICON.one,
    when: (app) => !!app.model, run: (app) => app.zoomPages(1) },
  { id: 'multiple-pages', name: 'Multiple pages', order: 30, title: 'Pages side by side, as many as the window holds at a readable size', synonyms: ['Two pages', 'Many pages', 'Zoom multiple pages'], tab: 'view', group: 'zoom', el: 'rw-many', label: 'Multiple pages', icon: ICON.many,
    when: (app) => !!app.model, run: (app) => app.zoomPages(2) },
  { id: 'page-width', name: 'Page width', order: 40, title: 'The page as wide as the window', synonyms: ['Fit width'], tab: 'view', group: 'zoom', el: 'rw-width', label: 'Page width',
    icon: '<path d="M3.5 4.5h13v11h-13zM6 10h8M6 10l2-2M6 10l2 2M14 10l-2-2M14 10l-2 2"/>', when: always, run: (app) => app.zoomPageWidth() },

  // ---- View ▸ Page (Word's Page Movement, Immersive and the page's colour)
  { id: 'side-to-side', name: 'Side to Side', order: 10, title: 'The pages one beside the other, turned like a book\'s; off: one under the other', synonyms: ['Page movement', 'Horizontal', 'Vertical', 'Book view'],
    tab: 'view', group: 'movement', el: 'rw-side', label: 'Side to Side', kind: 'toggle', icon: ICON.side, when: always, on: () => cls().contains('pg-side'), run: (app) => app.setPagesAcross(cls().contains('pg-side') ? 0 : 'side') },
  { id: 'dark-page', name: 'Dark page', order: 20, title: 'The page dark, its text light, for the screen only: the PDF and the files stay as they are', synonyms: ['Dark mode', 'Switch modes', 'Night', 'Page color'],
    tab: 'view', group: 'mode', el: 'rw-dark', label: 'Dark page', kind: 'toggle', icon: ICON.dark, when: always, on: () => cls().contains('dark-page'), run: (app) => app.setDarkPage(!cls().contains('dark-page')) },
  { id: 'focus', name: 'Focus', order: 30, title: 'Focus (Alt+Shift+F): the page alone, every bar hidden; Esc brings them back', synonyms: ['Focus mode', 'Distraction free', 'Full screen', 'Zen'], keys: ['Alt+Shift+F'], keyScope: 'app', mac: { 'Alt+Shift+F': 'Control+Shift+F' },
    tab: 'view', group: 'immersive', el: 'rw-focus', label: 'Focus', kind: 'toggle', icon: ICON.focus, when: always, on: () => cls().contains('focus'), run: (app) => app.setFocus(!cls().contains('focus')) },

  // ---- Repeat (Word's F4, and Ctrl+Y with nothing to redo)
  { id: 'repeat', name: 'Repeat', title: 'Do the last command again where the caret is now (F4, or Ctrl+Y with nothing to redo)', synonyms: ['Redo', 'Repeat last action', 'Again'], keys: ['F4'],
    when: (app) => !!app.lastAct, whyNot: () => 'Nothing to repeat yet: a command such as Bold or a style, then F4 does it again here.', run: (app) => app.repeatLast() },
  // ---- Undo's list (Word's Undo arrow)
  { id: 'undo-options', name: 'Undo options', el: 'b-undo-x', static: true, place: 'bar', only: 'wide', title: 'The last steps: undo several at once', synonyms: ['Undo history', 'Undo list', 'History'],
    when: (app) => app.hist && app.hist.length > 0, whyNot: () => 'Nothing to undo yet.', run: (app) => app.undoMenu() }
);

// What a step of the history was, for Undo's list (the kinds App.commit is given)
const KIND = { type: 'Typing', del: 'Delete', enter: 'New paragraph', paste: 'Paste', block: 'Paragraph', restore: 'Restore', reject: 'Reject', merge: 'Merge', 'del-atom': 'Delete',
  'page-border': 'Page border', style: 'Style', api: 'Script', 'other-tab': 'Another tab', move: 'Move', table: 'Table', open: 'Open file' };
const kindName = (k) => KIND[k] || (k ? String(k).replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase()).slice(0, 40) : 'Edit');

// commands that only show or move, never write: Repeat skips them
// nor those that take something away (a row, a table, formatting, a sort): Repeat must never
// destroy what the caret happens to be in after a Ctrl+Y meant as Redo
const NOT_REPEATED = /(delete|remove|clear|sort|merge|split|cut|reject|accept|restore|paste|undo|redo)|^(view-|zoom|read-mode|print-layout|latex-mode|draft|web-layout|ruler|heading-collapse|heading-expand|headings-|show-|one-page|multiple-pages|page-width|side-to-side|dark-page|focus|repeat|undo|preview|source|find|replace|go-to|select|navigation|outline|help|open|share|download|print|new-|load-sample|recent|properties|export|check-|set-default)/;

export const methods = {
  // the whole sheet as wide as the window, every press the same (the bar's Fit cycles on a phone)
  zoomPageWidth() {
    this.setPagesAcross(0);
    this.prefs.zoom = 'fit';
    if (window.innerWidth <= 520) this.prefs.phone = 'sheet';
    this.savePrefs();
    if (this.computePx()) this.relayout(true);
    this.zoomShow();
  },

  // ---- the three views ------------------------------------------------------------------------
  // Page, LaTeX or PDF across the window, one at a time. The place goes along: the caret's source
  // position into the LaTeX, SyncTeX into the PDF and back. Preview and Source in the bar stay what
  // they were, the PDF or the source beside the page: pressed in another view they go back to the
  // page first (App.toggleSource and togglePdf ask leaveView). A PDF that is current shows at once;
  // one that is not shows while TeX makes the new one, the pane saying so.
  // (as a cross fade where the browser has View Transitions: src/motion.js)
  setView(v) { return crossFade(() => this.setViewNow(v)); },
  async setViewNow(v) {
    if (!VIEWS.includes(v)) return false;
    const was = this.view || 'page';
    if (v === was) { this.viewSync(); return true; }
    const spot = await this.viewSpotNow(was);
    this.viewBusy = true;
    const keep = { source: this.prefs.source, pdf: this.prefs.pdf };
    try {
      if (was === 'page') {
        this.viewPanes = { src: cls().contains('src-on'), pdf: cls().contains('pdf-on'), keep };
        this.desk.style.setProperty('--desk-w', this.desk.clientWidth + 'px');
      }
      cls().remove('view-latex', 'view-pdf');
      this.view = v;
      if (v === 'page') {
        const P = this.viewPanes || { src: false, pdf: false, keep };
        if (cls().contains('src-on') !== P.src) await this.toggleSource(P.src);
        if (cls().contains('pdf-on') !== P.pdf) this.togglePdf(P.pdf, true);
        Object.assign(keep, P.keep);
        if (this.computePx()) this.relayout(true);
        if (spot) this.viewPlaceOnPage(spot);
      } else if (v === 'latex') {
        cls().add('view-latex');
        if (cls().contains('pdf-on')) this.togglePdf(false);
        await this.toggleSource(true);
        await this.ensureCM();
        if (spot) this.viewPlaceInSource(spot);
      } else {
        cls().add('view-pdf');
        this.viewPdfSpot = null;
        if (cls().contains('src-on')) await this.toggleSource(false);
        const fresh = !!this.lastPdf && this.lastPdfSig === this.pdfSigNow();
        this.togglePdf(true, fresh);
        if (!fresh) this.pdfSay('Updating the PDF…');
        if (spot) this.viewPlaceInPdf(spot);
      }
    } finally {
      this.viewBusy = false;
      // (a view is for now: the panes a reload opens with stay those chosen beside the page)
      Object.assign(this.prefs, keep);
      store(PREFS, this.prefs);
    }
    this.viewSync();
    this.ribbonSync();
    // (the page's focus as the view leaves it: let go under the PDF view, the caret back where the
    // page shows again with the focus nowhere; src/app.js pageFocusRule)
    if (this.pageFocusRule) this.pageFocusRule();
    return true;
  },

  // Preview or Source pressed in the LaTeX or PDF view: back to the page, their panes as they were
  leaveView() {
    if (!this.view || this.view === 'page' || this.viewBusy) return false;
    this.viewBusy = true;
    cls().remove('view-latex', 'view-pdf');
    this.view = 'page';
    const P = this.viewPanes;
    if (P) Object.assign(this.prefs, P.keep);
    this.viewBusy = false;
    this.viewSync();
    return true;
  },

  viewSync() {
    const v = this.view || 'page';
    // (in the Outline view no view of the status bar is pressed, as in Word's)
    for (const k of VIEWS) { const b = $('#sv-' + k); if (b) setAttr(b, 'aria-pressed', k === v && !(k === 'page' && this.outlineView) ? 'true' : 'false'); }
    const m = $('#sv-mobile');
    if (m) setAttr(m, 'aria-pressed', v === 'page' && this.webOn() ? 'true' : 'false');
    this.zoomShow();
    this.rulerSoon();
  },

  // Where the reader is in a view: { f, p } (a source position) or { f, line }
  async viewSpotNow(v) {
    if (v === 'latex' && this.cm) {
      const doc = this.cm.getDoc();
      return { f: this.srcFile || this.main, p: doc.indexFromPos(doc.getCursor()) };
    }
    if (v === 'pdf') return this.viewPdfSpot || await this.pdfSpotAtView();
    const c = this.caretNow();
    if (c && !c.ghost && c.f != null) return { f: c.f, p: c.a };
    if (c && c.ghost) return { f: c.f, p: c.p };
    // no caret on the page: the paragraph at the top third of the window
    const D = this.desk.getBoundingClientRect(), y = D.top + D.height / 3;
    for (const B of this.renderer.blocks) {
      const el = B.items[0] && B.items[0].el;
      if (!el || !el.isConnected) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom >= y) return { f: B.f, p: B.s };
    }
    return null;
  },

  viewPlaceOnPage(spot) {
    const f = spot.f, p = spot.p != null ? spot.p : this.lineStartAt(f, spot.line);
    if (!this.files.has(f)) return;
    requestAnimationFrame(() => {
      this.restoreCaret({ f, p, bias: 1 }, true);
      this.goTo(f, p);
    });
  },

  // (noFocus: the cursor placed and shown, the focus left where it is: the Source button's)
  viewPlaceInSource(spot, noFocus) {
    const f = spot.f, p = spot.p != null ? spot.p : this.lineStartAt(f, spot.line);
    if (!this.files.has(f) || !this.cm) return;
    if ((this.srcFile || this.main) !== f) this.showSrcFile(f);
    const doc = this.cm.getDoc(), pos = doc.posFromIndex(p);
    this.cm.refresh();
    doc.setCursor(pos);
    this.cm.scrollIntoView({ line: pos.line, ch: pos.ch }, Math.round(this.cm.getScrollInfo().clientHeight / 3));
    if (!noFocus) this.cm.focus();
  },

  // The PDF at the spot: now when it is current, else once TeX has made the new one
  async viewPlaceInPdf(spot) {
    const f = spot.f, line = spot.line != null ? spot.line : this.lineOfPos(f, spot.p);
    for (let i = 0; i < 1200 && (this.compiling || !this.pdfView || !this.pdfView.pages.length); i++) {
      await new Promise((r) => setTimeout(r, 100));
      if (this.view !== 'pdf') return;
    }
    if (this.pdfView) this.pdfView.reveal(this.texPath(f), line);
  },

  // The source line at the top third of the PDF's window, by SyncTeX (null where it has none)
  async pdfSpotAtView() {
    const V = this.pdfView;
    if (!V || !V.pages.length) return null;
    const sync = await V.whenSync();
    if (!sync) return null;
    const H = V.host.getBoundingClientRect(), y = H.top + Math.min(H.height / 3, 160);
    for (const [i, p] of V.pages.entries()) {
      const r = p.box.getBoundingClientRect();
      if (r.bottom < y) continue;
      const k = p.h1 / r.height;
      // (a blank line there says nothing: the next lines down until one holds text)
      for (let d = 0; d < 240; d += 12) {
        const yy = Math.max(0, (y - r.top) * k) + d;
        if (yy > p.h1) break;
        for (const x of [0.3, 0.5, 0.15]) {
          const hit = sync.at(i + 1, p.w1 * x, yy);
          const f = hit && this.fromTexPath(hit.file);
          if (f) return { f, line: hit.line };
        }
      }
      return null;
    }
    return null;
  },

  // a click on the PDF in the PDF view: the place to go back to (App.fromPdf asks)
  viewPdfClick(f, line) {
    if (this.view !== 'pdf') return false;
    this.viewPdfSpot = { f, line };
    return true;
  },

  lineStartAt(f, line) { const s = this.src(f); let p = 0; for (let n = 1; n < line; n++) { const i = s.indexOf('\n', p); if (i < 0) return s.length; p = i + 1; } return p; },
  lineOfPos(f, p) { const s = this.src(f); let n = 1; for (let i = 0; i < p && i < s.length; i++) if (s.charCodeAt(i) === 10) n++; return n; },

  // ---- Show LaTeX ---------------------------------------------------------------------------
  // The blocks the command acts on: the one the caret is in (the open equation's), or each one the
  // selection touches (at most 40). A LaTeX paragraph of the document's own (`% rikuy: latex`,
  // src/styles.js) is its source already: none of it.
  showLatexBlocks(at) {
    if (!this.renderer || !this.model) return [];
    // (once for each look at the caret: when and on both ask)
    if (at && at.memo) return at.memo.showLatex || (at.memo.showLatex = this.showLatexScan(at));
    return this.showLatexScan(at);
  },
  showLatexScan(at) {
    let f, a, b;
    // (the open equation's own block: a place inside it, not its first character, where the
    // paragraph before it ends too; from a new equation the paragraph before was shown)
    if (this.pop && this.pop.el && this.pop.el.classList.contains('pop-math') && this.pop.anchorPos) ({ f, s: a } = this.pop.anchorPos), a += 1, b = a;
    else if (at && at.c && !at.c.ghost && at.c.f != null) { f = at.c.f; a = at.c.a; b = at.c.b; }
    else return [];
    const out = [];
    for (const B of this.renderer.blocks) {
      if (B.f !== f || B.e < a || B.s > b || (B.tex && !B.tex.view) || !(B.e > B.s)) continue;
      if (B.items.some((x) => x.el && x.el.classList && x.el.classList.contains('pagebreak'))) continue;
      out.push(B);
      if (out.length >= 40) break;
    }
    // the caret alone: the innermost block that holds it
    if (a === b && out.length > 1) { out.sort((x, y) => (x.e - x.s) - (y.e - y.s)); out.length = 1; }
    return out;
  },

  // Turns the blocks into their LaTeX, or back; writes nothing
  showLatex(at) {
    const bs = this.showLatexBlocks(at);
    if (!bs.length) return false;
    const off = bs.every((B) => B.tex && B.tex.view);
    if (this.pop) this.closePop(true);
    const keys = this.texViews || (this.texViews = new Map());
    const c = at && at.c && !at.c.ghost ? { f: at.c.f, p: at.c.a, bias: 1 } : { f: bs[0].f, p: bs[0].s, bias: 1 };
    for (const B of bs) {
      const { k, f, s } = this.viewKeyOf(B);
      if (off) keys.delete(k); else keys.set(k, { f, s });
    }
    this.viewSnap();
    this.texViewDoc = this.name + '\u0000' + this.main;
    this.forceRender = true;
    this.rebuild(c);
    if (!off) this.toast('Shown as LaTeX here: type in it; Esc or Show LaTeX again shows it typeset. The source changes only as you type.', 6000);
    return true;
  },

  // The keys of the blocks shown as LaTeX for the model (App.rebuild asks before each build). Each
  // key is a block's first character that is not a space (src/model.js asSource reads it there).
  // The edits of App.commit, undo and redo move them (viewMap); any other change of a file since
  // (the source pane, a share merged, a script) is read as the hunks of its lines.
  viewKeys() {
    const keys = this.texViews;
    if (!keys || !keys.size) return null;
    // (another document opened: none of its blocks is shown as LaTeX)
    if (this.texViewDoc !== this.name + '\u0000' + this.main) { keys.clear(); return null; }
    const was = this.texViewText || new Map();
    for (const f of new Set([...keys.values()].map((v) => v.f))) {
      const a = was.get(f), b = this.files.get(f);
      if (b == null) { for (const [k, v] of [...keys]) if (v.f === f) keys.delete(k); continue; }
      if (a == null || a === b) continue;
      const hs = hunks(a, b).map((h) => ({ s: h.as, e: h.as + h.a.length, t: h.b }));
      this.viewMoveKeys(f, hs, b, a);
    }
    this.viewSnap();
    return keys.size ? new Set(keys.keys()) : null;
  },
  // edits of the text the keys were read in, [{ s, e, t }] by file in that text's places
  viewMap(byFile, before) {
    const keys = this.texViews;
    if (!keys || !keys.size || !this.texViewText) return;
    for (const [f, list] of byFile) {
      // (only from the text the keys were read in; else viewKeys reads the change as hunks)
      if (this.texViewText.get(f) !== before.get(f)) continue;
      this.viewMoveKeys(f, list, this.files.get(f) ?? '', before.get(f));
      this.texViewText.set(f, this.files.get(f) ?? '');
    }
  },
  // Moves the keys of file f through edits (not overlapping, any order) into the new text b: one
  // pass over the sorted keys and edits. A key inside a replaced stretch goes to its start; text
  // written right at a block's first character joins the block unless it holds a blank line (a
  // paragraph written before it). Then each key goes on to the next character that is no space.
  viewMoveKeys(f, edits, b, a) {
    const keys = this.texViews, mine = [...keys].filter(([, v]) => v.f === f).sort((x, y) => x[1].s - y[1].s);
    if (!mine.length) return;
    const es = [...edits].sort((x, y) => x.s - y.s || x.e - y.e);
    // (the keys moved go into a new set: one moved onto another's old place must not be taken
    // away with it; an edit's hunks are read once, however many keys are inside it)
    const moved = [], hk = new Map();
    let i = 0, d = 0;
    for (const [k, v] of mine) {
      while (i < es.length && (es[i].e < v.s || (es[i].e === v.s && es[i].s < v.s) || (es[i].s === v.s && es[i].e === v.s && /\n[ \t]*\r?\n/.test(es[i].t)))) { d += es[i].t.length - (es[i].e - es[i].s); i++; }
      const E = es[i];
      let s = v.s + d;
      if (E && E.s < v.s && v.s < E.e) {
        // inside one replaced stretch: the stretch read again as the hunks of its lines (undo's
        // one region from a preamble line to a word far below), else its start
        s = E.s + d;
        if (a != null && E.e - E.s <= 2000000) {
          let x = v.s - E.s, dd = 0;
          if (!hk.has(E)) hk.set(E, hunks(a.slice(E.s, E.e), E.t));
          for (const h of hk.get(E)) {
            if (h.as + h.a.length <= x) { dd += h.b.length - h.a.length; continue; }
            if (h.as < x) x = h.as;
            break;
          }
          s = E.s + d + x + dd;
        }
      }
      let n = 0;
      while (s < b.length && n++ < 400 && /\s/.test(b[s])) s++;
      if (s >= 0 && s < b.length) moved.push({ f, s });
    }
    for (const [k] of mine) keys.delete(k);
    for (const v of moved) keys.set(f + '\u0000' + v.s, v);
  },
  viewSnap() {
    const keys = this.texViews;
    this.texViewText = new Map([...this.files].filter(([n]) => keys && [...keys.values()].some((v) => v.f === n)));
  },
  // the key of a block of the page: its first character that is not a space
  viewKeyOf(B) {
    const t = this.src(B.f);
    let s = B.s, n = 0;
    while (s < B.e && n++ < 400 && /\s/.test(t[s])) s++;
    return { k: B.f + '\u0000' + s, f: B.f, s };
  },

  // the model as TeX reads the text, without the blocks shown as LaTeX (Word's export, Export as)
  plainModel() {
    if (!this.texViews || !this.texViews.size) return this.model;
    const m = buildModel({ files: this.files, main: this.main }, this.model);
    m.main = this.main;
    return m;
  },

  // every block shown as LaTeX typeset again (another document opened, Esc in one)
  hideLatexViews(only) {
    if (!this.texViews || !this.texViews.size) return false;
    if (only) this.texViews.delete(only); else this.texViews.clear();
    this.forceRender = true;
    const c = this.caretNow();
    this.rebuild(c && !c.ghost ? { f: c.f, p: c.a, bias: 1 } : null);
    return true;
  },

  // ---- Draft, marks, pages across, dark page, focus -----------------------------------------
  draftOn() { return cls().contains('pg-draft'); },
  setDraft(on) {
    if (on) { this.setPagesAcross(0); this.setWeb(false); }
    cls().toggle('pg-draft', !!on);
    this.prefs.draft = !!on; this.savePrefs();
    this.ribbonSync();
  },
  // ---- Web Layout: the text set as wide as the window, one long sheet, no headers or footers;
  // the lines are the browser's, so this is the one view that does not show TeX's line breaks
  webOn() { return cls().contains('pg-web'); },
  // (a choice made on a window under 700 px is a phone's, prefs.narrowWeb: a phone opens in Mobile
  // View until Print Layout is chosen there; a wide window keeps its own, prefs.web)
  // remember false: not kept as this device's choice (a window that crossed 700 px going back to
  // the view of its width)
  setWeb(on, remember = true) {
    on = !!on;
    // (Side to Side left by the one way out every view takes, which gives its zoom back: Web Layout
    // took its class away itself and kept the zoom it had fitted, 46 % for a page at 125 %)
    if (on && cls().contains('pg-side')) this.setPagesAcross(0);
    // (the caret and the reader's place read before the view's class changes the page's geometry)
    const c0 = this.model ? this.caretNow() : null, sp = this.model && this.readerSpot ? this.readerSpot() : null;
    if (on) { cls().remove('pg-draft', 'pg-side', 'pg-grid'); this.prefs.draft = false; this.prefs.pages = 0; }
    const was = this.webOn();
    cls().toggle('pg-web', on);
    if (remember) { if (narrowNow()) this.prefs.narrowWeb = on; else this.prefs.web = on; }
    this.savePrefs();
    this.viewSync && this.viewSync();
    // (the caret, and the reader's place on the screen, by their source positions: the lines all
    // move, and Mobile View off and on again showed Part 32 for paragraph 37)
    if (was !== on && this.model) {
      const c = c0;
      this.computePx(); this.relayout(true);
      if (c && !c.ghost && document.activeElement !== this.root) this.restoreCaret(c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b }, true);
      this.toReaderSpot(sp);
    }
    this.rulerSoon();
    this.ribbonSync();
  },
  // The page's geometry for the view (App.layoutPass): in Web Layout a sheet as wide as the window
  // at this zoom, a quarter inch of margin, one column, no page ends; else as TeX sets it
  // (on a phone's Print Layout the pages without their left margin, marginCut: g keeps the page's
  // true measures, and cut says how much of the left one is out of view)
  viewGeometry(g) {
    if (!this.desk || !this.px) return g;
    if (!this.webOn()) { const cut = this.marginCut(g, this.px); return cut ? { ...g, cut } : g; }
    const avail = Math.max(240, this.desk.clientWidth - (window.innerWidth < 640 ? 16 : 56));
    const pw = Math.max(144, avail / this.px), m = Math.min(18, pw / 16);
    // (Mobile View and Web Layout have narrow margins: leave a column for the comment marks)
    const shown = !this.printing && this.prefs.showCmt !== false && this.allComments && this.allComments().length > 0;
    const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const right = shown ? Math.max(m, (touch ? 50 : 36) / this.px) : m;
    return { ...g, pw, ml: m, mlE: m, tw: pw - m - right, mt: m, ph: 1e6, th: 1e6 - 2 * m, cols: 1, twoside: false, web: true,
      ...(right > m ? { commentGutter: true } : {}) };
  },
  // The left margin a phone leaves out of view in Print Layout, in points (l; e on a two sided
  // document's even pages), or null. A page wider than the screen began with its margin: scrolled to
  // its left edge, or at 100 %, the text stood 50 to 110 px to the right and its lines ran off the
  // screen's right side. What stays is what the lines leave free, half on each side, and 6 px at
  // least, so the text is in the middle, or starts at the screen's edge where it cannot fit. The
  // right margin stays: a table wider than the text runs into it.
  // Not in print, nor with pages across, nor where the margin has something to show or to take hold
  // of: line numbers, a page border, the ruler's markers.
  marginCut(g, px) {
    const D = this.desk, pg = (this.model && this.model.opts.page) || {};
    if (!D || !px || !narrowNow() || this.webOn() || this.printing || this.printZoom !== undefined) return null;
    if (cls().contains('pg-side') || cls().contains('pg-grid') || this.prefs.ruler) return null;
    if ((pg.lineno && pg.lineno.on) || pg.border) return null;
    const w = D.clientWidth;
    if (!w || g.pw * px <= w) return null;
    const keep = Math.max(6, (w - g.tw * px) / 2) / px;
    const l = Math.max(0, g.ml - keep), e = Math.max(0, (g.mlE ?? g.ml) - keep);
    return l || e ? { l, e } : null;
  },
  // how far the desk scrolls sideways for the text to start 6 px from its left edge
  textLeft() {
    const pg = this.root.querySelector('.page');
    return pg ? Math.max(0, Math.round(this.textRect(pg).left - this.desk.getBoundingClientRect().left + this.desk.scrollLeft - 6)) : 0;
  },
  // ---- the rulers (src/ui/ruler.js)
  setRuler(on) {
    this.prefs.ruler = !!on; this.savePrefs();
    // (a narrow window's pages get their left margin back for its marker, marginCut)
    if (this.model && this.computePx()) this.relayout(true);
    rulerSync(this);
    this.ribbonSync();
  },
  rulerSoon() { if (!this.ru) return; cancelAnimationFrame(this.ruT); this.ruT = requestAnimationFrame(() => rulerSync(this)); },
  setDarkPage(on) {
    cls().toggle('dark-page', !!on);
    this.prefs.darkPage = !!on; this.savePrefs();
    this.ribbonSync();
  },
  // 0: one under the other; 'side': in a row, turned side to side; 'grid': as many across as fit
  setPagesAcross(how) {
    // (pages across are pages: Web Layout has none)
    if (how && this.webOn()) this.setWeb(false);
    const wasSide = cls().contains('pg-side');
    cls().toggle('pg-side', how === 'side');
    cls().toggle('pg-grid', how === 'grid');
    if (how) cls().remove('pg-draft');
    this.prefs.pages = how || 0;
    // Side to Side as Word's: two whole pages in the window, whatever the zoom was (at 125 % the
    // second page ran past the window's edge and both past its foot); leaving it gives that zoom back
    if (how === 'side' && !wasSide) {
      this.prefs.sideZoom = this.prefs.zoom;
      this.savePrefs();
      this.fitSide();
    } else if (how !== 'side' && wasSide && this.prefs.sideZoom != null) {
      const z = this.prefs.sideZoom;
      delete this.prefs.sideZoom;
      this.savePrefs();
      if (z === 'fit') { this.prefs.zoom = 'fit'; this.savePrefs(); if (this.computePx()) this.relayout(true); this.zoomShow(); } else if (typeof z === 'number') { this.zoomTo(z, null); this.zoomShow(); }
    } else this.savePrefs();
    this.ribbonSync();
  },
  // the zoom that sets two pages side by side in the window, the first at its top; one whole page
  // where two cannot be read (a phone: at the smallest zoom two pages are wider than its screen),
  // the next beside it a swipe away
  fitSide(keep) {
    const g = this.layout && this.layout.g;
    if (!g) return false;
    const D = this.desk, padY = window.innerWidth <= 520 ? 50 : 88, padX = 56;
    const byH = (D.clientHeight - padY) / (g.ph * PX_PER_PT);
    let byW = (D.clientWidth - padX - 22) / (2 * g.pw * PX_PER_PT);
    if (byW < 0.25) byW = (D.clientWidth - padX) / (g.pw * PX_PER_PT);
    this.zoomTo(Math.max(0.25, Math.min(byH, byW)), null);
    if (!keep) this.desk.scrollTop = 0;
    this.zoomShow();
    return true;
  },
  // One page: a whole sheet in the window's height; Multiple pages: two (or more) across
  zoomPages(n) {
    if (this.webOn()) this.setWeb(false);
    const g = this.layout && this.layout.g;
    if (!g) return false;
    const D = this.desk, padY = window.innerWidth <= 520 ? 50 : 88, padX = 56;
    const byH = (D.clientHeight - padY) / (g.ph * PX_PER_PT);
    const across = Math.max(1, n);
    const byW = (D.clientWidth - padX - (across - 1) * 22) / (across * g.pw * PX_PER_PT);
    this.setPagesAcross(n > 1 ? 'grid' : 0);
    this.zoomTo(Math.max(0.25, Math.min(byH, byW)), null);
    const first = this.root.querySelector('.page');
    if (first && n > 1) this.desk.scrollTop = 0;
    this.zoomShow();
    return true;
  },
  setFocus(on) {
    cls().toggle('focus', !!on);
    this.rulerSoon();
    const x = $('#focus-x');
    if (x) x.hidden = !on;
    if (this.computePx()) this.relayout(true);
    const tip = 'Focus: the page alone. Esc, or Leave Focus at the top, brings the bars back.';
    if (on) this.toast(tip, 4000);
    // (and the tip goes with Focus: it told how to bring back the bars, now back, for 4 s more)
    else { const t = $('#toast'); if (t && !t.hidden && t.textContent === tip) t.hidden = true; }
    this.ribbonSync();
    if (!on) this.ribbonBack();
  },

  // the status bar's slider and percent, as the zoom is now
  zoomShow() {
    const s = $('#st-zoom'), v = $('#st-zoomv');
    if (!s || !this.px) return;
    const st = planStatus({ px: this.px, pxPerPt: PX_PER_PT });
    if (document.activeElement !== s) setProp(s, 'value', String(st.zoomSlider));
    setProp(v, 'textContent', st.zoomText);
    setAttr(s, 'aria-valuetext', st.zoomText);
  },

  // ---- Repeat and Undo's list ---------------------------------------------------------------
  repeatLast() {
    const L = this.lastAct;
    if (!L || document.activeElement !== this.root) return false;
    if (L.text != null) { this.insertText(L.text, null); return true; }
    return this.runCommand(L.id, L.args) !== false;
  },
  undoMenu() {
    const steps = this.hist.slice(-12).reverse();
    if (!steps.length) return false;
    const items = steps.map((h, i) => ({ name: (i ? 'Undo ' + (i + 1) + ' steps, back to: ' : 'Undo: ') + kindName(h.kind), title: new Date(h.time).toLocaleTimeString(), run: () => { this.removeGhost(); for (let k = 0; k <= i; k++) this.undo(); } }));
    // (under the arrow; where the bar hides it, a phone's menu panel pressed it: under the bar)
    const x = $('#b-undo-x'), at = x && x.offsetParent ? x : new DOMRect(8, $('#bar').getBoundingClientRect().bottom, 0, 0);
    openMenu(this, at, items, { label: 'Undo options' });
    return true;
  }
};

// a stranger's preferences are the person's own: kept as the page opened, nothing to check
// (a window under 700 px as the page opens: a phone, which opens in Mobile View unless Print
// Layout was chosen on it. Read as the page opens only: a desktop window made narrow keeps its view)
const narrowNow = () => window.innerWidth < 700;
function restorePrefs(app) {
  const P = app.prefs || {};
  const web = (narrowNow() ? P.narrowWeb !== false : !!P.web) && !P.draft;
  if (P.draft) cls().add('pg-draft');
  if (web) cls().add('pg-web');
  if (P.darkPage) cls().add('dark-page');
  if (!web && (P.pages === 'side' || P.pages === 'grid')) cls().add(P.pages === 'side' ? 'pg-side' : 'pg-grid');
  // (Side to Side kept from a wide window, opened in Mobile View: not on, so its zoom given back)
  if (web && P.pages === 'side') { if (P.sideZoom != null) P.zoom = P.sideZoom; delete P.sideZoom; P.pages = 0; }
}

// The bar's and the status bar's tooltips as the ribbon's (UI-PRINCIPLES.md C14): the control's
// name, its keys, then what it does ("Preview (Ctrl+F2): show the PDF as TeX makes it, beside the
// page"); the template's own titles had the description alone, some without the keys
export function barTip(c, mac) {
  const t = keyTitle(c, c.name, mac), n = c.name, esc = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let d = t, keys = '';
  // (its keys right after its name, wherever the title had them: Word's "Open (Ctrl+O): …")
  const lead = t.match(new RegExp('^' + esc + '(?: \\(([^()]*)\\))?: '));
  if (lead) { keys = lead[1] || ''; d = t.slice(lead[0].length); }
  const m = d.match(/\s*\(([^()]*)\)\s*$/);
  if (m && /Ctrl|Alt|Shift|⌘|⌥|⇧|\bF\d/.test(m[1])) { keys = keys || m[1]; d = d.slice(0, m.index); }
  const head = n + (keys ? ' (' + keys + ')' : '');
  if (!d.trim() || d.trim() === n) return head;
  return head + ': ' + (/^[A-Z][a-z]*[\s,.:;]/.test(d) ? d[0].toLowerCase() + d.slice(1) : d);
}
onInstall((app) => {
  for (const c of commands()) {
    if (!c.static || !c.el || !c.title || !['bar', 'status'].includes(c.place)) continue;
    const el = document.getElementById(c.el);
    if (el) el.title = barTip(c, macUA());
  }
  restorePrefs(app);
  // a window that opened under 700 px (Mobile View) and widens past it takes a wide window's view,
  // where the Mobile View toggle is not; narrowed again, a phone's (N5 of the verification)
  const wide = matchMedia('(min-width: 700px)');
  wide.addEventListener('change', () => {
    const P = app.prefs || {};
    if (app.view && app.view !== 'page') return;
    const want = (wide.matches ? !!P.web : P.narrowWeb !== false) && !cls().contains('pg-draft');
    if (want !== app.webOn()) app.setWeb(want, false);
  });
  // the rulers follow the caret, the scrolling, the window and every pass of the layout
  rulerInstall(app);
  const lp = app.layoutPass;
  app.layoutPass = function (force) { const r = lp.call(this, force); this.rulerSoon(); return r; };
  let rt = 0;
  document.addEventListener('selectionchange', () => { if (!app.prefs.ruler) return; clearTimeout(rt); rt = setTimeout(() => app.rulerSoon(), 90); });
  app.desk.addEventListener('scroll', () => { if (app.prefs.ruler) app.rulerSoon(); }, { passive: true });
  addEventListener('resize', () => { if (app.prefs.ruler) app.rulerSoon(); });
  // Side to Side fits its pages to the window again when the window or the pages' column changes
  // size (a pane docked or closed): from 1920 to 1280 px its pages ran past the window
  let sideT = 0, sideWH = '';
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => {
    const wh = app.desk.clientWidth + 'x' + app.desk.clientHeight;
    if (wh === sideWH) return;
    sideWH = wh;
    if (!cls().contains('pg-side')) return;
    clearTimeout(sideT); sideT = setTimeout(() => { if (cls().contains('pg-side')) app.fitSide(true); }, 120);
  }).observe(app.desk);
  const mv = $('#sv-mobile');
  // (a press on these leaves the caret where it was: the status bar's rule, src/app.js SHELL)
  if (mv) mv.addEventListener('click', () => app.runCommand('mobile-view'));
  for (const k of VIEWS) {
    const b = $('#sv-' + k);
    if (!b) continue;
    b.addEventListener('click', () => app.runCommand('view-' + k));
    // the arrows move between the three, as in a set of tabs
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const i = (VIEWS.indexOf(k) + (e.key === 'ArrowRight' ? 1 : 2)) % 3;
      e.preventDefault();
      $('#sv-' + VIEWS[i]).focus();
    });
  }
  const s = $('#st-zoom');
  if (s) {
    s.addEventListener('input', () => { $('#st-zoomv').textContent = s.value + '%'; app.zoomSlide = s.value; clearTimeout(app.zoomSlideT); app.zoomSlideT = setTimeout(() => app.runCommand('zoom-slider', +app.zoomSlide), 60); });
    // pressed or dragged with the mouse, it gives the caret back once let go, as Word's zoom slider
    // never takes it: the keys typed next went to the slider, and the arrows zoomed instead of
    // moving the caret. (From the keyboard it keeps the focus, for the next arrow: a press that
    // moved nothing armed the give back for the next key's change)
    s.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      addEventListener('pointerup', () => setTimeout(() => { if (document.activeElement === s) app.ribbonBack(); }, 0), { once: true, capture: true });
    });
    $('#st-zoomv').addEventListener('click', () => app.runCommand('zoom-level'));
  }
  const ux = $('#b-undo-x');
  if (ux) ux.addEventListener('click', () => app.runCommand('undo-options'));
  const fx = $('#focus-x');
  if (fx) fx.addEventListener('click', () => app.runCommand('focus'));
  // Esc: out of a block shown as LaTeX (the caret's), else out of Focus
  document.addEventListener('keydown', (e) => {
    // and out of Read Mode, as Word's: the page again at the place read, the caret on it
    if (e.key === 'Escape' && !e.defaultPrevented && !app.pop && !e.isComposing && app.view === 'pdf' && !(e.target && e.target.closest && e.target.closest('input, textarea, select, [role=dialog], [role=menu], [role=listbox]'))) {
      e.preventDefault();
      Promise.resolve(app.setView('page')).then(() => { if (document.activeElement !== app.root) { app.root.focus({ preventScroll: true }); if (!app.caretNow()) app.goToPage(app.currentPage() - 1); } });
      return;
    }
    // (only with the caret on the page: Esc in a dialog or a field is theirs)
    if (e.key === 'Escape' && !e.defaultPrevented && !app.pop && !e.isComposing && e.keyCode !== 229 && (document.activeElement === app.root || cls().contains('focus'))) {
      const T = app.texHere && app.texHere();
      if (T && T.view) { e.preventDefault(); app.hideLatexViews(app.viewKeyOf(T.B).k); app.ribbonSync(); return; }
      if (cls().contains('focus')) { e.preventDefault(); app.runCommand('focus'); }
      return;
    }
    // Ctrl+Shift+= in the equation field: its LaTeX on the page, as Word's Linear
    const mod = /Mac|iPhone|iPad/.test(navigator.platform || '') ? e.metaKey : e.ctrlKey;
    if (mod && e.shiftKey && !e.altKey && e.code === 'Equal' && app.pop && app.pop.el && app.pop.el.classList.contains('pop-math')) {
      e.preventDefault(); e.stopImmediatePropagation();
      // (a formula not written yet, the first keys of $: its LaTeX box is its linear form)
      if (!app.pop.anchorPos) { const ta = app.pop.el.querySelector('textarea'); if (ta) ta.focus(); return; }
      if (app.pop.flush) app.pop.flush();
      app.runCommand('show-latex');
    }
  }, true);
  // Repeat: the last command that wrote, as it was run (its arguments too)
  const run0 = app.runCommand;
  app.runCommand = function (id, args, at, from) {
    const n = this.hist ? this.hist.length : 0, top = n ? this.hist[n - 1] : null;
    // (App.commit clears lastAct for any edit made outside a command: typing, paste, the source)
    this.cmdDepth = (this.cmdDepth || 0) + 1;
    let r;
    try { r = run0.call(this, id, args, at, from); } finally { this.cmdDepth--; }
    const wrote = () => this.hist && (this.hist.length !== n || this.hist[this.hist.length - 1] !== top);
    if (!NOT_REPEATED.test(id) && r !== false) {
      if (r && typeof r.then === 'function') r.then(() => { if (wrote()) this.lastAct = { id, args }; }, () => {});
      else if (wrote()) this.lastAct = { id, args };
    }
    return r;
  };
  app.viewSync();
});
