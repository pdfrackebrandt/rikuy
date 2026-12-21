// Power-user UI/UX wave 44 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Table Cell & Row Precision (src/ui/tablecells.js):
//    - Insert \multicolumn Header on Current Table Cell
//    - Toggle Row Highlight on Current Table Row (\rowcolor{gray!15})
//    - Transpose Rows & Columns of Enclosing Table
// 2. Proofs, Environments & Wrapping Ergonomics (src/ui/envwrap44.js):
//    - Wrap Selection in Environment (modal with preset chips)
//    - Unwrap Innermost Environment
//    - Rename Innermost Environment (modal)
// 3. Hyperlinks, Cross-References & PDF Metadata (src/ui/pdfmeta.js):
//    - Insert / Update \hypersetup PDF Metadata
//    - Audit External URLs & Links (read-only)
//    - Convert Bare URLs to \url{...}
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { multicolumnHeaderEdit, toggleRowHighlightEdit, transposeRowsColsEdit } from '../ui/tablecells.js';
import { wrapInEnvironmentEdit, unwrapInnermostEdit, openWrapEnvironmentModal, openRenameInnermostModal } from '../ui/envwrap44.js';
import { hypersetupMetadataEdits, openUrlAudit, convertBareUrlsEdits } from '../ui/pdfmeta.js';
import { packages, preambleEnd, usePackages } from '../preamble.js';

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

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

// Shift of positions in file f caused by edits in that file ending at or before `before`.
const shiftOf = (eds, f, before) => eds.filter((e) => (e.f || f) === f && e.e <= before).reduce((d, e) => d + e.t.length - (e.e - e.s), 0);

// ---- 1. Tables ---------------------------------------------------------------------------------

const OUTSIDE_TABLE = 'Place the caret inside a tabular, tabular* or tabularx first.';

function runMulticolumnHeader(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OUTSIDE_TABLE); return false; }
  const res = multicolumnHeaderEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error === 'rule-line' ? 'Place the caret in a table cell, not on a rule line.' : OUTSIDE_TABLE); return false; }
  if (res.already) {
    if (ctx.cur.fromSource && app.cm) {
      const d = app.cm.getDoc();
      d.setSelection(d.posFromIndex(res.sel.a), d.posFromIndex(res.sel.b));
    } else app.restoreCaret({ f: ctx.f, selA: res.sel.a, selB: res.sel.b }, true);
    toast(app, 'This cell is already a \\multicolumn; its text is selected.');
    return true;
  }
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'insert-table-multicolumn-header', null, res.sel);
  toast(app, 'Made the ' + (res.cells > 1 ? res.cells + ' selected cells' : 'cell') + ' a \\multicolumn{' + res.span + '}{c}{...} header.');
  return true;
}

// Edits in the main file that make \rowcolor available: [table]{xcolor}, upgrading a plain xcolor.
function rowColorPackageEdits(app) {
  const main = app.main;
  const src = app.src(main);
  if (typeof src !== 'string') return { edits: [], note: '' };
  const end = preambleEnd(src);
  if (end < 0) return { edits: [], note: '' };
  const loaded = [];
  for (const p of packages(src, end)) for (const n of p.names) loaded.push({ name: n.name, p });
  const has = (n) => loaded.some((x) => x.name === n);
  if (has('colortbl')) return { edits: [], note: '' };
  const xc = loaded.find((x) => x.name === 'xcolor');
  if (xc) {
    const opts = xc.p.opts ? src.slice(xc.p.opts[0], xc.p.opts[1]) : '';
    if (/(^|,)\s*table\s*(,|$)/.test(opts)) return { edits: [], note: '' };
    if (/(^|,)\s*table\s*=/.test(opts)) return { edits: [], note: '' };
  }
  const eds = (usePackages(src, { xcolor: 'table' }) || []).map((e) => ({ ...e, f: e.f || main }));
  if (!eds.length) return { edits: [], note: '' };
  return { edits: eds, note: xc ? ' (added the table option to xcolor)' : ' (added \\usepackage[table]{xcolor})' };
}

function runToggleRowHighlight(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OUTSIDE_TABLE); return false; }
  const res = toggleRowHighlightEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, OUTSIDE_TABLE); return false; }
  const pk = res.action === 'add' ? rowColorPackageEdits(app) : { edits: [], note: '' };
  const all = [...res.edits.map((e) => ({ f: ctx.f, ...e })), ...pk.edits];
  const sh = shiftOf(pk.edits, ctx.f, res.caret + 1);
  commitEdits(app, ctx.cur, all, 'toggle-table-row-highlight', res.caret + sh);
  toast(app, (res.action === 'add' ? 'Highlighted the table row with \\rowcolor{gray!15}' : 'Removed the \\rowcolor highlight from the table row') + pk.note + '.');
  return true;
}

function runTranspose(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OUTSIDE_TABLE); return false; }
  const res = transposeRowsColsEdit(ctx.src, ctx.cur.a);
  if (res.error === 'no-table') { toast(app, OUTSIDE_TABLE); return false; }
  if (res.error === 'spans') { toast(app, 'Cannot transpose a table with \\multicolumn or \\multirow spans.'); return false; }
  if (res.error) { toast(app, 'The enclosing table has nothing to transpose.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'transpose-latex-table-rows-cols');
  toast(app, 'Transposed the table: ' + res.oldRows + '×' + res.oldCols + ' → ' + res.oldCols + '×' + res.oldRows + '.');
  return true;
}

// ---- 2. Environments ---------------------------------------------------------------------------

function applyWrap(app, cur, name) {
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const res = wrapInEnvironmentEdit(src, cur.a, cur.b, name);
  if (res.error === 'name') { toast(app, res.message); return false; }
  if (res.error) { toast(app, 'Nothing to wrap: select text or place the caret in a paragraph.'); return false; }
  commitEdits(app, cur, [{ f: cur.f, ...res.edit }], 'wrap-selection-in-environment', res.caret);
  toast(app, 'Wrapped the ' + (res.wrapped ? 'selection' : 'paragraph') + ' in ' + res.name + '.');
  return true;
}

function runWrapEnvironment(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Place the caret in the document first.'); return false; }
  return openWrapEnvironmentModal(app, ctx.cur, (cur, name) => applyWrap(app, cur, name));
}

function runUnwrapInnermost(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Place the caret inside a LaTeX environment first.'); return false; }
  const res = unwrapInnermostEdit(ctx.src, ctx.cur.a);
  if (res.error === 'document') { toast(app, 'Cannot unwrap \\begin{document}: it delimits the whole document body.'); return false; }
  if (res.error) { toast(app, 'No enclosing LaTeX environment at the caret.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'unwrap-innermost-environment');
  toast(app, 'Unwrapped the innermost ' + res.name + ' environment.');
  return true;
}

function runRenameInnermost(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Place the caret inside a LaTeX environment first.'); return false; }
  return openRenameInnermostModal(app, ctx.cur);
}

// ---- 3. Links & PDF metadata -------------------------------------------------------------------

function runHypersetup(app, at) {
  const ctx = ctxOf(app, at);
  const main = app.main;
  const mainSrc = app.src(main);
  if (typeof mainSrc !== 'string') { toast(app, 'Open a document first.'); return false; }
  const res = hypersetupMetadataEdits(mainSrc, mainSrc);
  if (res.error === 'no-preamble') { toast(app, 'The main file has no preamble (no \\begin{document}) to hold \\hypersetup.'); return false; }
  if (res.error === 'uptodate') { toast(app, '\\hypersetup already has PDF title, author and link colours.'); return false; }
  const cur = ctx ? ctx.cur : { f: main, a: 0, b: 0, fromSource: false };
  commitEdits(app, cur, res.edits.map((e) => ({ f: main, ...e })), 'insert-hypersetup-pdf-metadata');
  const meta = (res.title ? ' title "' + res.title + '"' : '') + (res.author ? (res.title ? ',' : '') + ' author "' + res.author + '"' : '');
  toast(app, (res.action === 'updated' ? 'Updated \\hypersetup: added ' + res.added.join(', ') : 'Inserted \\hypersetup PDF metadata' + (meta ? ' with' + meta : ''))
    + (res.notes && res.notes.length ? ' (' + res.notes.join(', ') + ')' : '') + '.');
  return true;
}

function runUrlAudit(app, at) {
  const ctx = ctxOf(app, at);
  return openUrlAudit(app, ctx ? ctx.f : null);
}

function runConvertBareUrls(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document first.'); return false; }
  const mainSrc = app.src(app.main);
  const sel = ctx.cur.b > ctx.cur.a ? [ctx.cur.a, ctx.cur.b] : null;
  const res = convertBareUrlsEdits(ctx.src, sel, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  if (!res.count) { toast(app, 'No bare URLs found' + (res.inSel ? ' in the selection.' : '.')); return false; }
  const eds = res.edits.map((e) => (e.main ? { f: app.main, ...e } : { f: ctx.f, ...e }));
  commitEdits(app, ctx.cur, eds, 'convert-bare-urls-to-href-or-url');
  toast(app, 'Wrapped ' + plural(res.count, 'bare URL', 'bare URLs') + ' in \\url{...}' + (res.inSel ? ' in the selection' : '')
    + (res.notes && res.notes.length ? ' (' + res.notes.join(', ') + ')' : '') + '.');
  return true;
}

register([
  {
    id: 'insert-table-multicolumn-header',
    name: 'Insert \\multicolumn Header on Current Cell',
    title: 'Wrap the current table cell (or the selected &-separated cells, spanning their count) in \\multicolumn{N}{c}{...} and select its text',
    synonyms: ['Multicolumn Header', 'Spanning Header Cell', 'Merge Header Cells', 'Column Span Header'],
    when: hasFiles,
    run: (app, _args, at) => runMulticolumnHeader(app, at),
  },
  {
    id: 'toggle-table-row-highlight',
    name: 'Toggle Row Highlight on Current Row',
    title: 'Add or remove \\rowcolor{gray!15} at the start of the current table row, loading xcolor with the table option when needed',
    synonyms: ['Highlight Row', 'Row Color', 'Shade Row', 'Rowcolor Toggle'],
    when: hasFiles,
    run: (app, _args, at) => runToggleRowHighlight(app, at),
  },
  {
    id: 'transpose-latex-table-rows-cols',
    name: 'Transpose Rows & Columns of Enclosing Table',
    title: 'Flip the enclosing tabular so rows become columns, keeping its rule framing and updating the column spec; refuses tables with \\multicolumn or \\multirow',
    synonyms: ['Flip Rows and Columns', 'Rows to Columns', 'Columns to Rows', 'Swap Rows Columns'],
    when: hasFiles,
    run: (app, _args, at) => runTranspose(app, at),
  },
  {
    id: 'wrap-selection-in-environment',
    name: 'Wrap Selection in Environment',
    title: 'Pick an environment (quote, center, proof, remark, minipage or any name) and wrap the selection, or the current paragraph, in \\begin{...}...\\end{...}',
    synonyms: ['Wrap in Environment', 'Surround with Environment', 'Enclose in quote', 'Wrap Paragraph in Environment'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => runWrapEnvironment(app, at),
  },
  {
    id: 'unwrap-innermost-environment',
    name: 'Unwrap Innermost Environment around Caret',
    title: 'Remove the innermost \\begin{env}...\\end{env} around the caret (never \\begin{document}), keeping its body',
    synonyms: ['Unwrap Inner Environment', 'Remove Innermost Environment', 'Drop Environment Wrapper'],
    when: hasFiles,
    run: (app, _args, at) => runUnwrapInnermost(app, at),
  },
  {
    id: 'rename-innermost-environment',
    name: 'Rename Innermost Environment around Caret',
    title: 'Rename the innermost \\begin{env} and its matching \\end{env} around the caret together (never document)',
    synonyms: ['Rename Inner Environment', 'Retag Innermost Environment', 'Change Innermost Environment'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => runRenameInnermost(app, at),
  },
  {
    id: 'insert-hypersetup-pdf-metadata',
    name: 'Insert \\hypersetup PDF Metadata (Title, Author, Link Colours)',
    title: 'Insert or complete a \\hypersetup block with pdftitle and pdfauthor taken from \\title and \\author, plus blue colorlinks, loading hyperref if missing',
    synonyms: ['PDF Metadata', 'Hypersetup', 'PDF Title and Author', 'Link Colours', 'Set PDF Properties'],
    when: hasFiles,
    run: (app, _args, at) => runHypersetup(app, at),
  },
  {
    id: 'audit-external-urls-and-links',
    name: 'Audit External URLs & Links',
    title: 'List unescaped % or # inside \\href, bare http(s) URLs not in \\url or \\href, and duplicate URLs, with Jump buttons (read-only)',
    synonyms: ['URL Audit', 'Check Links', 'Bare URLs', 'Broken Links Check', 'Duplicate URLs'],
    when: hasFiles,
    run: (app, _args, at) => runUrlAudit(app, at),
  },
  {
    id: 'convert-bare-urls-to-href-or-url',
    name: 'Convert Bare URLs to \\url{...}',
    title: 'Wrap bare http:// and https:// URLs in the selection (or the document body) in \\url{...}, skipping comments, verbatim and existing \\url/\\href, loading hyperref if needed',
    synonyms: ['Linkify Bare URLs', 'Bare URLs to url', 'Make URLs Clickable', 'Wrap URLs in Selection'],
    when: hasFiles,
    run: (app, _args, at) => runConvertBareUrls(app, at),
  },
]);

export const methods = {};
