// Power-user UI/UX wave 32 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Beamer & Presentation Ergonomics:
//    - Insert Beamer Frame
//    - Split Enclosing Beamer Frame at Caret
//    - Toggle [fragile] Option on Enclosing Beamer Frame
// 2. Advanced Table & Column Precision:
//    - Insert Numeric Total Row in Enclosing Table
//    - Convert Numeric Table Columns to siunitx S Columns
//    - Toggle \resizebox{\linewidth}{!}{...} Around Enclosing Table
// 3. Document Navigation & Cleanup:
//    - Audit Broken File References (\input / \include / \includegraphics)
//    - Remove Empty LaTeX Environments (Document)
//    - Toggle \iffalse ... \fi Block Comment
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertBeamerFrameEdit, splitBeamerFrameEdit, toggleBeamerFragileEdit } from '../ui/beamerpower.js';
import { insertTableTotalRowEdit, convertNumericColsSiunitxEdits, toggleTableResizeboxEdit } from '../ui/tableprec.js';
import { openBrokenFileRefsAudit, removeEmptyEnvironmentsEdits, toggleIfFalseEdit } from '../ui/docclean.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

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

function packageEdits(app, names) {
  if (!names.length || !app.packageEdits) return [];
  return app.packageEdits(names) || [];
}

const shiftOf = (pk, f, before) => pk.filter((e) => e.f === f && e.e <= before).reduce((d, e) => d + e.t.length - (e.e - e.s), 0);
const added = (pk) => (pk.length ? ' (added ' + pk.map((e) => (e.t.match(/\\usepackage(?:\[[^\]]*\])?\{[^}]*\}/) || [''])[0]).filter(Boolean).join(', ') + ')' : '');

// ---- 1. Beamer ---------------------------------------------------------------------------------

function runInsertBeamerFrame(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const res = insertBeamerFrameEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'insert-beamer-frame', null, res.sel);
  app.toast(ctx.cur.b > ctx.cur.a ? 'Wrapped selection in a Beamer frame.' : 'Inserted Beamer frame.');
  return true;
}

function runSplitBeamerFrame(app, at) {
  const ctx = ctxOf(app, at);
  const res = ctx ? splitBeamerFrameEdit(ctx.src, ctx.cur.a) : { error: 'no-frame' };
  if (res.error) { app.toast('The caret is not inside a Beamer frame.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'split-beamer-frame', res.caret);
  app.toast('Split the frame into two' + (res.hadTitle ? ' (second titled "(cont.)")' : '') + '.');
  return true;
}

function runToggleBeamerFragile(app, at) {
  const ctx = ctxOf(app, at);
  const res = ctx ? toggleBeamerFragileEdit(ctx.src, ctx.cur.a) : { error: 'no-frame' };
  if (res.error) { app.toast('The caret is not inside a Beamer frame.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'toggle-beamer-fragile', res.caret);
  app.toast(res.action === 'add' ? 'Added [fragile] to the frame.' : 'Removed [fragile] from the frame.');
  return true;
}

// ---- 2. Tables ---------------------------------------------------------------------------------

function runInsertTotalRow(app, at) {
  const ctx = ctxOf(app, at);
  const res = ctx ? insertTableTotalRowEdit(ctx.src, ctx.cur.a) : { error: 'no-table' };
  if (res.error === 'no-table') { app.toast('Put the caret inside a tabular, tabular* or tabularx environment.'); return false; }
  if (res.error === 'spans') { app.toast('The table has \\multicolumn or \\multirow cells; no total row inserted.'); return false; }
  if (res.error) { app.toast('No numeric columns found in this table.'); return false; }
  const sh = 0;
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'insert-table-total-row', res.caret + sh);
  app.toast('Inserted total row for ' + res.count + ' numeric column' + (res.count === 1 ? '' : 's') + '.');
  return true;
}

function runSiunitxColumns(app, at) {
  const ctx = ctxOf(app, at);
  const res = ctx ? convertNumericColsSiunitxEdits(ctx.src, ctx.cur.a) : { error: 'no-table' };
  if (res.error === 'no-table') { app.toast('Put the caret inside a tabular, tabular* or tabularx environment.'); return false; }
  if (res.error === 'already') { app.toast('The numeric columns already use siunitx S columns.'); return false; }
  if (res.error === 'repeat') { app.toast('Column specs with *{n}{...} are not supported here.'); return false; }
  if (res.error) { app.toast('No numeric columns found in this table.'); return false; }
  const pk = packageEdits(app, ['siunitx']);
  const caret = adjustPos(ctx.cur.a, res.edits) + shiftOf(pk, ctx.f, ctx.cur.a);
  commitEdits(app, ctx.cur, [...res.edits.map((e) => ({ f: ctx.f, ...e })), ...pk], 'convert-numeric-cols-siunitx', caret);
  app.toast('Converted ' + res.count + ' numeric column' + (res.count === 1 ? '' : 's') + ' to S' + added(pk) + '.');
  return true;
}

function runToggleResizebox(app, at) {
  const ctx = ctxOf(app, at);
  const res = ctx ? toggleTableResizeboxEdit(ctx.src, ctx.cur.a) : { error: 'no-table' };
  if (res.error) { app.toast('Put the caret inside a tabular, tabular* or tabularx environment.'); return false; }
  const pk = res.action === 'wrap' ? packageEdits(app, res.needs) : [];
  const caret = adjustPos(ctx.cur.a, res.edits) + shiftOf(pk, ctx.f, ctx.cur.a);
  commitEdits(app, ctx.cur, [...res.edits.map((e) => ({ f: ctx.f, ...e })), ...pk], 'toggle-table-resizebox', caret);
  app.toast(res.action === 'wrap' ? 'Wrapped the table in \\resizebox{\\linewidth}{!}{...}' + added(pk) + '.' : 'Removed \\resizebox around the table.');
  return true;
}

// ---- 3. Navigation & cleanup -------------------------------------------------------------------

function documentBodyRange(src) {
  const b = /\\begin\s*\{document\}/.exec(src);
  if (!b) return { s: 0, e: src.length };
  const e = src.lastIndexOf('\\end{document}');
  return { s: b.index + b[0].length, e: e > b.index ? e : src.length };
}

function runRemoveEmptyEnvironments(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const body = documentBodyRange(ctx.src);
  const res = removeEmptyEnvironmentsEdits(ctx.src, body);
  const edits = res.edits;
  if (!edits.length) { app.toast('No empty environments found.'); return false; }
  const count = res.count;
  commitEdits(app, ctx.cur, edits.map((e) => ({ f: ctx.f, ...e })), 'remove-empty-environments');
  app.toast('Removed ' + count + ' empty environment' + (count === 1 ? '' : 's') + '.');
  return true;
}

function runToggleIfFalse(app, at) {
  const ctx = ctxOf(app, at);
  const res = ctx ? toggleIfFalseEdit(ctx.src, ctx.cur.a, ctx.cur.b) : { error: 'no-selection' };
  if (res.error) { app.toast('Select text to comment out with \\iffalse ... \\fi, or put the caret inside such a block.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'toggle-iffalse-block-comment', res.caret);
  app.toast(res.action === 'wrap' ? 'Commented out the selection with \\iffalse ... \\fi.' : 'Removed the \\iffalse ... \\fi block comment.');
  return true;
}

register([
  {
    id: 'insert-beamer-frame',
    name: 'Insert Beamer Frame',
    title: 'Insert \\begin{frame}{Frame Title}...\\end{frame} at the caret, or wrap the selection as the frame body; the title is selected',
    synonyms: ['Insert Frame', 'New Beamer Frame', 'Add Slide', 'Beamer Slide', 'Wrap in Frame'],
    when: hasFiles,
    run: (app, _args, at) => runInsertBeamerFrame(app, at),
  },
  {
    id: 'split-beamer-frame',
    name: 'Split Enclosing Beamer Frame at Caret',
    title: 'Split the Beamer frame around the caret into two frames at the caret line; the second keeps the options and is titled "(cont.)"',
    synonyms: ['Split Frame', 'Split Slide', 'Continue Frame', 'Frame Continued'],
    when: hasFiles,
    run: (app, _args, at) => runSplitBeamerFrame(app, at),
  },
  {
    id: 'toggle-beamer-fragile',
    name: 'Toggle [fragile] Option on Enclosing Beamer Frame',
    title: 'Add or remove the fragile option on the \\begin{frame} around the caret (needed for verbatim or listings in a frame)',
    synonyms: ['Fragile Frame', 'Toggle Fragile', 'Frame Fragile', 'Verbatim in Frame'],
    when: hasFiles,
    run: (app, _args, at) => runToggleBeamerFragile(app, at),
  },
  {
    id: 'insert-table-total-row',
    name: 'Insert Numeric Total Row in Enclosing Table',
    title: 'Sum each numeric column of the table around the caret and insert a \\midrule and \\textbf{Total} row before \\bottomrule',
    synonyms: ['Total Row', 'Sum Table Columns', 'Table Totals', 'Add Total Row'],
    when: hasFiles,
    run: (app, _args, at) => runInsertTotalRow(app, at),
  },
  {
    id: 'convert-numeric-cols-siunitx',
    name: 'Convert Numeric Table Columns to siunitx S Columns',
    title: 'Turn numeric l/c/r columns of the table around the caret into siunitx S columns, brace their headers, and load siunitx',
    synonyms: ['S Columns', 'Siunitx Columns', 'Align Decimals', 'Decimal Alignment'],
    when: hasFiles,
    run: (app, _args, at) => runSiunitxColumns(app, at),
  },
  {
    id: 'toggle-table-resizebox',
    name: 'Toggle \\resizebox{\\linewidth}{!}{...} Around Enclosing Table',
    title: 'Wrap the table around the caret in \\resizebox{\\linewidth}{!}{...} (loading graphicx), or unwrap it if already wrapped',
    synonyms: ['Resize Table', 'Resizebox Table', 'Fit Table to Width', 'Scale Table'],
    when: hasFiles,
    run: (app, _args, at) => runToggleResizebox(app, at),
  },
  {
    id: 'audit-broken-file-refs',
    name: 'Audit Broken File References (\\input / \\include / \\includegraphics)',
    title: 'List \\input, \\include, \\subfile and \\includegraphics whose files are missing from the project, with Jump (Ctrl+Alt+Left returns)',
    synonyms: ['Broken File References', 'Missing Files', 'Missing Input', 'Missing Graphics', 'File Reference Audit'],
    when: hasFiles,
    run: (app) => openBrokenFileRefsAudit(app),
  },
  {
    id: 'remove-empty-environments',
    name: 'Remove Empty LaTeX Environments (Document)',
    title: 'Delete environments in the document body that contain only whitespace (not document or verbatim-like ones)',
    synonyms: ['Remove Empty Environments', 'Delete Empty Environments', 'Clean Empty Environments'],
    when: hasFiles,
    run: (app, _args, at) => runRemoveEmptyEnvironments(app, at),
  },
  {
    id: 'toggle-iffalse-block-comment',
    name: 'Toggle \\iffalse ... \\fi Block Comment',
    title: 'Wrap the selection in \\iffalse ... \\fi, or remove the \\iffalse and \\fi around the caret',
    synonyms: ['If False Comment', 'Block Comment', 'Comment Out Block', 'Toggle iffalse'],
    when: hasFiles,
    run: (app, _args, at) => runToggleIfFalse(app, at),
  },
]);

export const methods = {};
