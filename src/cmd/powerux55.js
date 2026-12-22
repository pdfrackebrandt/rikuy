// Power-user UI/UX wave 55 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Footnotes & Note Hygiene (src/ui/noteergo55.js):
//    - Wrap Selection in \footnote{...} [id: wrap-prose-selection-in-footnote-mark]
//    - Inline Enclosing \footnote{...} into Prose [id: inline-enclosing-footnote-into-prose]
//    - Audit Footnotes: Placement, Length & Punctuation [id: audit-footnotes-and-punctuation]
// 2. LaTeX Grid Alignment & Column Hygiene (src/ui/tabalign55.js):
//    - Align & Columns in Enclosing LaTeX Grid [id: align-tabular-ampersands]
//    - Append Blank Column to Enclosing LaTeX Grid [id: add-tabular-column-right]
//    - Audit LaTeX Grid Column Count Mismatches [id: audit-tabular-column-counts]
// 3. Section Heading Refactoring (src/ui/secflow55.js):
//    - Promote Section Heading One Level [id: promote-heading-at-caret-one-level]
//    - Demote Section Heading One Level [id: demote-heading-at-caret-one-level]
//    - Toggle Numbered vs. Starred Section Heading [id: toggle-section-heading-star]
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import {
  wrapSelectionInFootnoteEdits,
  inlineEnclosingFootnoteEdits,
  openFootnotePunctuationAudit,
} from '../ui/noteergo55.js';
import {
  alignGridAmpersandsEdits,
  addGridColumnRightEdits,
  openGridColumnAudit,
} from '../ui/tabalign55.js';
import { headingShiftEdits, headingStarToggleEdits } from '../ui/secflow55.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitEdits(app, cur, edits, kind, explicit, sel) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t)).map((e) => ({ f: e.f || f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const sameFile = list.filter((e) => e.f === f);
  const pos = explicit != null ? explicit : (cur ? adjustPos(cur.a, sameFile) : null);
  let next = null;
  if (cur && !cur.fromSource) {
    if (sel) next = { f, selA: sel.a, selB: sel.b };
    else if (pos != null) next = { f, p: pos, bias: -1 };
  }
  app.closeGroup();
  app.commit(list, next, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const n = doc.getValue().length;
    if (sel) doc.setSelection(doc.posFromIndex(Math.min(sel.a, n)), doc.posFromIndex(Math.min(sel.b, n)));
    else if (pos != null) doc.setCursor(doc.posFromIndex(Math.min(pos, n)));
    app.cm.focus();
  }
  return true;
}

function ctxOf(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return null;
  const src = app.src(cur.f);
  if (typeof src !== 'string') return null;
  return { f: cur.f, cur, src };
}

// ---- 1. Footnotes -------------------------------------------------------------------------------

function runWrapFootnote(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = wrapSelectionInFootnoteEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'wrap-prose-selection-in-footnote-mark', res.caret != null ? res.caret : null, res.sel || null);
  toast(app, res.inserted ? 'Inserted \\footnote{Note} at the caret.' : 'Wrapped the selection in \\footnote{...}.');
  return true;
}

function runInlineFootnote(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inlineEnclosingFootnoteEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'The caret is not inside a \\footnote{...}.'); return false; }
  commitEdits(app, ctx.cur, res.edits, 'inline-enclosing-footnote-into-prose', res.caret);
  toast(app, 'Turned the enclosing \\footnote{...} into inline parenthetical prose.');
  return true;
}

function runAuditFootnotes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openFootnotePunctuationAudit(app, ctx ? ctx.f : null);
}

// ---- 2. LaTeX grids -----------------------------------------------------------------------------

function runAlignGrid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = alignGridAmpersandsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'nogrid') { toast(app, 'Place the caret inside a LaTeX grid (tabular, tabularx, longtable or array) first.'); return false; }
  if (res.error === 'nodata') { toast(app, 'No data rows to align in this ' + res.name + '.'); return false; }
  if (!res.edits.length) { toast(app, 'The & columns in this ' + res.name + ' are already aligned.'); return true; }
  commitEdits(app, ctx.cur, res.edits, 'align-tabular-ampersands');
  toast(app, 'Aligned & columns in ' + res.rows + ' row' + (res.rows === 1 ? '' : 's') + ' of the ' + res.name + '.');
  return true;
}

function runAddGridColumn(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = addGridColumnRightEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'nogrid') { toast(app, 'Place the caret inside a LaTeX grid (tabular, tabularx, longtable or array) first.'); return false; }
  if (res.error) { toast(app, 'Could not find the column specification of this ' + res.name + '.'); return false; }
  commitEdits(app, ctx.cur, res.edits, 'add-tabular-column-right');
  toast(app, 'Appended a blank c column to the ' + res.name + ' (' + res.added + ' row' + (res.added === 1 ? '' : 's') + ' extended).');
  return true;
}

function runAuditGrid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openGridColumnAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Section headings ------------------------------------------------------------------------

function runHeadingShift(app, at, dir) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = headingShiftEdits(ctx.src, ctx.cur.a, ctx.cur.b, dir);
  if (res.error === 'no-heading') { toast(app, 'No section heading found on this line or above the caret.'); return false; }
  if (res.error === 'top') { toast(app, '\\' + res.cmd + ' cannot be promoted further (\\section is the highest level for this command).'); return false; }
  if (res.error === 'bottom') { toast(app, '\\subparagraph is already the lowest heading level.'); return false; }
  commitEdits(app, ctx.cur, res.edits, dir < 0 ? 'promote-heading-at-caret-one-level' : 'demote-heading-at-caret-one-level');
  toast(app, (dir < 0 ? 'Promoted' : 'Demoted') + ' \\' + res.from + (res.star ? '*' : '') + ' to \\' + res.to + (res.star ? '*' : '') + ' (line ' + res.line + ').');
  return true;
}

function runHeadingStar(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = headingStarToggleEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'No section heading found on this line or above the caret.'); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-section-heading-star');
  toast(app, res.star ? 'Made \\' + res.cmd + ' unnumbered (\\' + res.cmd + '*).' : 'Made \\' + res.cmd + ' numbered.');
  return true;
}

// ---- Registration -------------------------------------------------------------------------------

register([
  {
    id: 'wrap-prose-selection-in-footnote-mark',
    name: 'Wrap Selection in \\footnote{...}',
    title: 'Wrap the selected prose in \\footnote{...}, trimming the space before it so the mark hugs the preceding word; with no selection insert \\footnote{Note} and select Note',
    synonyms: ['Footnote the selection', 'Put selection in a footnote', 'Footnote mark around selection'],
    when: hasFiles,
    run: (app, _args, at) => runWrapFootnote(app, at),
  },
  {
    id: 'inline-enclosing-footnote-into-prose',
    name: 'Inline Enclosing \\footnote{...} into Prose',
    title: 'Replace the \\footnote{...} enclosing the caret with its text in parentheses, as inline prose (handles nested braces)',
    synonyms: ['Footnote into parentheses', 'Inline the enclosing footnote', 'Footnote to parenthetical prose'],
    when: hasFiles,
    run: (app, _args, at) => runInlineFootnote(app, at),
  },
  {
    id: 'audit-footnotes-and-punctuation',
    name: 'Audit Footnotes: Placement, Length & Punctuation',
    title: 'Read-only list of footnotes with a space before \\footnote, placed before punctuation, longer than 80 words, or empty, with Jump buttons',
    synonyms: ['Footnote placement audit', 'Check footnote punctuation', 'Long and empty footnotes'],
    when: hasFiles,
    run: (app, _args, at) => runAuditFootnotes(app, at),
  },
  {
    id: 'align-tabular-ampersands',
    name: 'Align & Columns in Enclosing LaTeX Grid',
    title: 'Pad cells of the enclosing tabular, tabularx, longtable or array so the & separators and row ends line up in the source; rule and \\multicolumn rows stay untouched',
    synonyms: ['Align grid ampersands', 'Line up grid columns', 'Align grid cells'],
    when: hasFiles,
    run: (app, _args, at) => runAlignGrid(app, at),
  },
  {
    id: 'add-tabular-column-right',
    name: 'Append Blank Column to Enclosing LaTeX Grid',
    title: 'Add a c column at the right of the enclosing tabular, tabularx, longtable or array: append c to the column spec and & before each data row end',
    synonyms: ['Add grid column on the right', 'Append column to grid', 'New blank grid column'],
    when: hasFiles,
    run: (app, _args, at) => runAddGridColumn(app, at),
  },
  {
    id: 'audit-tabular-column-counts',
    name: 'Audit LaTeX Grid Column Count Mismatches',
    title: 'Read-only list of rows in tabular, tabularx, longtable and array environments whose cell count (counting \\multicolumn spans) differs from the declared column spec, with Jump buttons',
    synonyms: ['Grid column count audit', 'Check grid columns', 'Mismatched grid rows'],
    when: hasFiles,
    run: (app, _args, at) => runAuditGrid(app, at),
  },
  {
    id: 'promote-heading-at-caret-one-level',
    name: 'Promote Section Heading One Level',
    title: 'Raise the heading on the caret line (or the nearest heading above) by one level: \\subparagraph to \\paragraph to \\subsubsection to \\subsection to \\section, keeping * and [short title]',
    synonyms: ['Promote heading one level', 'Heading up one level at caret'],
    when: hasFiles,
    run: (app, _args, at) => runHeadingShift(app, at, -1),
  },
  {
    id: 'demote-heading-at-caret-one-level',
    name: 'Demote Section Heading One Level',
    title: 'Lower the heading on the caret line (or the nearest heading above) by one level: \\section to \\subsection to \\subsubsection to \\paragraph to \\subparagraph, keeping * and [short title]',
    synonyms: ['Demote heading one level', 'Heading down one level at caret'],
    when: hasFiles,
    run: (app, _args, at) => runHeadingShift(app, at, 1),
  },
  {
    id: 'toggle-section-heading-star',
    name: 'Toggle Numbered vs. Starred Section Heading',
    title: 'Switch the heading on the caret line (or the nearest heading above) between numbered and starred, e.g. \\section{...} and \\section*{...}, for \\part through \\subparagraph',
    synonyms: ['Toggle heading star', 'Star or unstar heading', 'Numbered unnumbered heading'],
    when: hasFiles,
    run: (app, _args, at) => runHeadingStar(app, at),
  },
]);
