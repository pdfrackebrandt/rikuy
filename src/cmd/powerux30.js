// Power-user UI/UX wave 30 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Bibliography & Citation Power Tools:
//    - Find Duplicate BibTeX Entries
//    - Insert Literature Summary Table from Cited Keys
//    - Jump to Next Undefined Citation
// 2. Float, Caption & Placement Ergonomics:
//    - Cycle Enclosing Float Placement ([htbp] / [t] / [b] / [H] / [p])
//    - Toggle Single-Column / Two-Column Float (*)
//    - Swap Caption Above / Below Enclosing Float Body
// 3. Number, Math-Text & Assumption Helpers:
//    - Toggle \num{...} Number Formatting (siunitx)
//    - Toggle \text{...} Wrapper in Math Mode
//    - Insert Numbered Assumption List (enumitem)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { hasPackage, usePackage, preambleEnd } from '../preamble.js';
import { activeCursor } from '../ui/tableio.js';
import {
  openDuplicateBibModal, literatureTableEdit, findUndefinedCitations,
} from '../ui/citepower.js';
import {
  cycleFloatPlacementEdits, toggleFloatStarEdits, toggleCaptionPositionEdits,
} from '../ui/floatpower.js';
import {
  toggleSiunitxNumEdits, toggleMathTextEdits, assumptionListEdit,
} from '../ui/numhygiene.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const FLOAT_MSG = 'Place the caret inside a figure, figure*, table, or table* float.';

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of [...edits].sort((x, y) => x.s - y.s)) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

// explicitPos is an offset in the file after bodyEdit alone; preamble edits before it shift it.
function commitFileEdits(app, cur, fileEdits, kind, explicitPos, bodyEdit) {
  const f = cur ? cur.f : (app.cur || app.main);
  const sameFile = fileEdits.filter((e) => e.f === f).map((e) => ({ s: e.s, e: e.e, t: e.t }));
  const pos = explicitPos != null ? adjustPos(explicitPos, sameFile.filter((e) => !(e.s === bodyEdit?.s && e.e === bodyEdit?.e && e.t === bodyEdit?.t))) : (cur ? adjustPos(cur.a, sameFile) : null);
  const nextCaret = cur && !cur.fromSource && pos != null ? { f, p: pos, bias: 1 } : null;
  app.closeGroup();
  app.commit(fileEdits, nextCaret, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm && pos != null) {
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(pos, doc.getValue().length)));
    app.cm.focus();
  }
}

function activeFileAndCursor(app, at) {
  const cur = activeCursor(app, at);
  const f = cur ? cur.f : (app.cur || app.main);
  if (!f || typeof app.src(f) !== 'string') return null;
  return { f, cur, src: app.src(f) };
}

// edits that load pkg in the preamble (the file's own, else the main file's): [{ f, s, e, t }]
function packageAddEdits(app, f, src, pkg) {
  const mainF = preambleEnd(src) >= 0 ? f : app.main;
  const mainSrc = mainF ? (app.src(mainF) || '') : '';
  if (!mainF || preambleEnd(mainSrc) < 0 || hasPackage(mainSrc, pkg)) return [];
  return usePackage(mainSrc, pkg).map((e) => ({ f: mainF, ...e }));
}

// ---- 1. Bibliography & Citation Power Tools ----------------------------------------------------

function runFindDuplicateBibEntries(app) {
  if (!hasFiles(app)) { app.toast('Open a document first.'); return false; }
  const srcOn = typeof document !== 'undefined' && document.body.classList.contains('src-on');
  const cur = (srcOn && app.srcFile) || app.cur || app.main;
  const only = cur && /\.bib$/i.test(cur) ? cur : null;
  return openDuplicateBibModal(app, only);
}

function runInsertLiteratureSummaryTable(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Place the caret in the document first.'); return false; }
  const res = literatureTableEdit(app, ctx.f, ctx.src, ctx.cur.a);
  if (res.error === 'nocites') { app.toast('No citations found in the document.'); return false; }
  const fileEdits = [{ f: ctx.f, ...res.edit }, ...packageAddEdits(app, ctx.f, ctx.src, 'booktabs')];
  const added = fileEdits.length > 1;
  commitFileEdits(app, ctx.cur, fileEdits, 'insert-literature-summary-table', res.caret, res.edit);
  app.toast('Inserted literature summary table for ' + res.count + ' cited ' + (res.count === 1 ? 'key' : 'keys') + (added ? '; added \\usepackage{booktabs}.' : '.'));
  return true;
}

function runJumpNextUndefinedCitation(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const { items } = findUndefinedCitations(app, ctx.f);
  if (!items.length) { app.toast('All citations are defined.'); return false; }
  const caretPos = ctx.cur ? ctx.cur.a : -1;
  let idx = items.findIndex((it) => it.s > caretPos);
  if (idx < 0) idx = 0;
  const target = items[idx];
  if (app.jumpHistory && ctx.cur) app.jumpHistory.record({ f: ctx.cur.f, p: ctx.cur.a });
  if (ctx.cur && ctx.cur.fromSource && app.cm) {
    if (target.f !== app.srcFile && app.showSrcFile) app.showSrcFile(target.f);
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(target.s, doc.getValue().length)));
    app.cm.focus();
  }
  app.restoreCaret({ f: target.f, p: target.s, bias: 1 }, true);
  if (app.goTo) app.goTo(target.f, target.s);
  if (app.scrollToCaret) app.scrollToCaret();
  app.toast('Undefined citation key "' + target.key + '" (' + (idx + 1) + ' of ' + items.length + ').');
  return true;
}

// ---- 2. Float, Caption & Placement Ergonomics --------------------------------------------------

function runCycleFloatPlacement(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast(FLOAT_MSG); return false; }
  const res = cycleFloatPlacementEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { app.toast(FLOAT_MSG); return false; }
  const fileEdits = res.edits.map((e) => ({ f: ctx.f, ...e }));
  let added = false;
  if (res.next === 'H') {
    const pk = packageAddEdits(app, ctx.f, ctx.src, 'float');
    if (pk.length) { fileEdits.push(...pk); added = true; }
  }
  commitFileEdits(app, ctx.cur, fileEdits, 'cycle-enclosing-float-placement');
  app.toast((res.had ? '' : 'Added ') + res.name + ' placement ' + (res.had ? 'set to ' : '') + '[' + res.next + ']' + (added ? ' (added \\usepackage{float})' : '') + '.');
  return true;
}

function runToggleFloatTwoColumn(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast(FLOAT_MSG); return false; }
  const res = toggleFloatStarEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { app.toast(FLOAT_MSG); return false; }
  commitFileEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'toggle-float-two-column');
  app.toast(res.starred ? 'Made the ' + res.from + ' a single-column ' + res.to + '.' : 'Made the ' + res.from + ' a two-column ' + res.to + '.');
  return true;
}

function runToggleCaptionPosition(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast(FLOAT_MSG); return false; }
  const res = toggleCaptionPositionEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'nofloat') { app.toast(FLOAT_MSG); return false; }
  if (res.error) { app.toast('The enclosing float has no \\caption to move.'); return false; }
  commitFileEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'toggle-caption-position');
  app.toast('Moved \\caption ' + res.where + ' the ' + res.name + ' body.');
  return true;
}

// ---- 3. Number, Math-Text & Assumption Helpers -------------------------------------------------

function runToggleSiunitxNum(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Select a number, or place the caret on one, first.'); return false; }
  const res = toggleSiunitxNumEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { app.toast('No number selected or at the caret (and not inside \\num{...}).'); return false; }
  const fileEdits = res.edits.map((e) => ({ f: ctx.f, ...e }));
  let added = false;
  if (res.action === 'wrap') {
    const pk = packageAddEdits(app, ctx.f, ctx.src, 'siunitx');
    if (pk.length) { fileEdits.push(...pk); added = true; }
  }
  commitFileEdits(app, ctx.cur, fileEdits, 'toggle-siunitx-num', res.caret, res.edits[0]);
  app.toast((res.action === 'wrap' ? 'Wrapped the number in \\num{...}' : 'Unwrapped \\num{...} to plain text') + (added ? ' and added \\usepackage{siunitx}.' : '.'));
  return true;
}

function runToggleMathTextWrapper(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Place the caret inside math mode first.'); return false; }
  const res = toggleMathTextEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'nomath') { app.toast('Place the caret inside math mode first.'); return false; }
  if (res.error) { app.toast('Select text, or place the caret on a word, inside the math.'); return false; }
  const fileEdits = res.edits.map((e) => ({ f: ctx.f, ...e }));
  let added = false;
  if (res.action === 'wrap') {
    const pk = packageAddEdits(app, ctx.f, ctx.src, 'amsmath');
    if (pk.length) { fileEdits.push(...pk); added = true; }
  }
  commitFileEdits(app, ctx.cur, fileEdits, 'toggle-math-text-wrapper', res.caret, res.edits[0]);
  app.toast((res.action === 'wrap' ? 'Wrapped in \\text{...}' : 'Unwrapped \\text{...}') + (added ? ' and added \\usepackage{amsmath}.' : '.'));
  return true;
}

function runInsertAssumptionList(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Place the caret in the document first.'); return false; }
  const res = assumptionListEdit(ctx.src, ctx.cur.a);
  const pk = packageAddEdits(app, ctx.f, ctx.src, 'enumitem');
  const fileEdits = [{ f: ctx.f, ...res.edit }, ...pk];
  commitFileEdits(app, ctx.cur, fileEdits, 'insert-assumption-list', res.caret, res.edit);
  app.toast('Inserted numbered assumption list' + (pk.length ? ' and added \\usepackage{enumitem}.' : '.'));
  return true;
}

// ---- Command Registry (Tell Me only, zero global keyboard shortcuts) ---------------------------

register([
  {
    id: 'find-duplicate-bib-entries',
    name: 'Find Duplicate BibTeX Entries',
    title: 'List duplicate BibTeX entries across the project .bib files (same key, DOI, or title+year) in a compact modal with Jump',
    synonyms: ['Duplicate BibTeX', 'Duplicate Bib Entries', 'Find Duplicate References', 'Duplicate Citations Bibliography'],
    dialog: true,
    when: hasFiles,
    run: (app) => runFindDuplicateBibEntries(app),
  },
  {
    id: 'insert-literature-summary-table',
    name: 'Insert Literature Summary Table from Cited Keys',
    title: 'Insert a booktabs table (Paper, Year, Venue, Notes) with one \\citet row per key cited in the document, loading booktabs if missing',
    synonyms: ['Literature Summary Table', 'Literature Review Table', 'Cited Papers Table', 'Summary of Literature'],
    when: hasFiles,
    run: (app, _args, at) => runInsertLiteratureSummaryTable(app, at),
  },
  {
    id: 'jump-next-undefined-citation',
    name: 'Jump to Next Undefined Citation',
    title: 'Jump to the next \\cite key after the caret that no project .bib entry or \\bibitem defines (wrapping around)',
    synonyms: ['Next Undefined Citation', 'Next Missing Citation Key', 'Undefined Cite Jump', 'Broken Citation'],
    when: hasFiles,
    run: (app, _args, at) => runJumpNextUndefinedCitation(app, at),
  },
  {
    id: 'cycle-enclosing-float-placement',
    name: 'Cycle Enclosing Float Placement ([htbp] / [t] / [b] / [H] / [p])',
    title: 'Cycle the placement option of the enclosing figure or table float: [htbp] → [t] → [b] → [H] → [p] → [htbp] (adds \\usepackage{float} for [H])',
    synonyms: ['Cycle Enclosing Float Placement', 'Enclosing Float Placement', 'Float Placement htbp t b H p'],
    when: hasFiles,
    run: (app, _args, at) => runCycleFloatPlacement(app, at),
  },
  {
    id: 'toggle-float-two-column',
    name: 'Toggle Single-Column / Two-Column Float (*)',
    title: 'Toggle the enclosing figure ↔ figure* or table ↔ table* (both \\begin and \\end) in one Undo step',
    synonyms: ['Toggle Two Column Float', 'Single Column Float Toggle', 'Starred Float Toggle', 'Figure Star Toggle'],
    when: hasFiles,
    run: (app, _args, at) => runToggleFloatTwoColumn(app, at),
  },
  {
    id: 'toggle-caption-position',
    name: 'Swap Caption Above / Below Enclosing Float Body',
    title: 'Move the \\caption (with its \\label) of the enclosing float between the top and the bottom of the float body',
    synonyms: ['Caption Above Below', 'Swap Caption Position', 'Caption Top Bottom', 'Move Caption'],
    when: hasFiles,
    run: (app, _args, at) => runToggleCaptionPosition(app, at),
  },
  {
    id: 'toggle-siunitx-num',
    name: 'Toggle \\num{...} Number Formatting (siunitx)',
    title: 'Wrap the selected number or the number at the caret in \\num{...} (loading siunitx), or unwrap the \\num{...} at the caret',
    synonyms: ['Toggle siunitx num', 'Number Formatting num', 'Wrap Number in num', 'Unwrap num'],
    when: hasFiles,
    run: (app, _args, at) => runToggleSiunitxNum(app, at),
  },
  {
    id: 'toggle-math-text-wrapper',
    name: 'Toggle \\text{...} Wrapper in Math Mode',
    title: 'Wrap the selection or word at the caret in \\text{...} inside math (loading amsmath), or unwrap the \\text{...} at the caret',
    synonyms: ['Toggle Text in Math', 'Math Text Wrapper', 'Wrap in text', 'Unwrap text in Math'],
    when: hasFiles,
    run: (app, _args, at) => runToggleMathTextWrapper(app, at),
  },
  {
    id: 'insert-assumption-list',
    name: 'Insert Numbered Assumption List (enumitem)',
    title: 'Insert an enumerate list labelled (A1), (A2), … with three starter items, loading enumitem if missing',
    synonyms: ['Assumption List', 'Numbered Assumptions', 'Insert Assumptions', 'A1 A2 Assumption Enumerate'],
    when: hasFiles,
    run: (app, _args, at) => runInsertAssumptionList(app, at),
  },
]);

export const methods = {};
