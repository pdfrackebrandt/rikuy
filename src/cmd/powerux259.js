// Power-user UI/UX wave 259 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. right double quotation mark notation ergonomics (src/ui/textquotedblright259.js)
// 2. right single quotation mark notation ergonomics (src/ui/textquoteright259.js)
// 3. single low quotation mark notation ergonomics (src/ui/quotesinglbase259.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextquotedblright259Edits, cycleTextquotedblright259Edits, openTextquotedblright259Audit } from '../ui/textquotedblright259.js';
import { insertTextquoteright259Edits, cycleTextquoteright259Edits, openTextquoteright259Audit } from '../ui/textquoteright259.js';
import { insertQuotesinglbase259Edits, cycleQuotesinglbase259Edits, openQuotesinglbase259Audit } from '../ui/quotesinglbase259.js';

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
















// ---- 1. Right Double Quotation Mark --------------------

function runInsertTextquotedblright259(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextquotedblright259Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-double-quotation-mark', null, res.sel)) return false;
  toast(app, 'Inserted \\textquotedblright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextquotedblright259(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextquotedblright259Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a right double quotation mark such as \\textquotedblright or \\textquotedblleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-right-double-quotation-mark-at-caret', res.pos)) return false;
  toast(app, 'Right Double Quotation Mark: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextquotedblright259(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextquotedblright259Audit(app, ctx.f);
}


// ---- 2. Right Single Quotation Mark --------------------

function runInsertTextquoteright259(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextquoteright259Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-single-quotation-mark', null, res.sel)) return false;
  toast(app, 'Inserted \\textquoteright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextquoteright259(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextquoteright259Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a right single quotation mark such as \\textquoteright or \\textquoteleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-right-single-quotation-mark-at-caret', res.pos)) return false;
  toast(app, 'Right Single Quotation Mark: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextquoteright259(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextquoteright259Audit(app, ctx.f);
}


// ---- 3. Single Low Quotation Mark --------------------

function runInsertQuotesinglbase259(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertQuotesinglbase259Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-single-low-quotation-mark', null, res.sel)) return false;
  toast(app, 'Inserted \\quotesinglbase' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleQuotesinglbase259(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleQuotesinglbase259Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a single low quotation mark such as \\quotesinglbase or \\quotedblbase.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-single-low-quotation-mark-at-caret', res.pos)) return false;
  toast(app, 'Single Low Quotation Mark: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditQuotesinglbase259(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openQuotesinglbase259Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-right-double-quotation-mark', 'Insert Right Double Quotation Mark',
    'Insert \\textquotedblright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textquotedblright Insert', 'Right Double Quotation Mark Insert', 'textquotedblright Insert'], runInsertTextquotedblright259),
  cmd('cycle-right-double-quotation-mark-at-caret', 'Cycle Right Double Quotation Mark at Caret',
    'Cycle the right double quotation mark at the caret between \\textquotedblright and \\textquotedblleft (adds \\usepackage{amssymb} when needed)',
    ['textquotedblright textquotedblleft Cycle', 'Right Double Quotation Mark Cycle', 'textquotedblright Cycle'], runCycleTextquotedblright259),
  cmd('audit-right-double-quotation-mark-notation', 'Audit Right Double Quotation Mark Notation',
    'Check math for pasted Unicode ”, and spelled-out "right double quotation mark" / "right double quotation mark", with Jump buttons (read-only)',
    ['Unicode Right Double Quotation Mark Check', 'Spelled Right Double Quotation Mark Check', 'textquotedblright Check'], runAuditTextquotedblright259),
  cmd('insert-right-single-quotation-mark', 'Insert Right Single Quotation Mark',
    'Insert \\textquoteright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textquoteright Insert', 'Right Single Quotation Mark Insert', 'textquoteright Insert'], runInsertTextquoteright259),
  cmd('cycle-right-single-quotation-mark-at-caret', 'Cycle Right Single Quotation Mark at Caret',
    'Cycle the right single quotation mark at the caret between \\textquoteright and \\textquoteleft (adds \\usepackage{amssymb} when needed)',
    ['textquoteright textquoteleft Cycle', 'Right Single Quotation Mark Cycle', 'textquoteright Cycle'], runCycleTextquoteright259),
  cmd('audit-right-single-quotation-mark-notation', 'Audit Right Single Quotation Mark Notation',
    'Check math for pasted Unicode ’, and spelled-out "right single quotation mark" / "right single quotation mark", with Jump buttons (read-only)',
    ['Unicode Right Single Quotation Mark Check', 'Spelled Right Single Quotation Mark Check', 'textquoteright Check'], runAuditTextquoteright259),
  cmd('insert-single-low-quotation-mark', 'Insert Single Low Quotation Mark',
    'Insert \\quotesinglbase at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['quotesinglbase Insert', 'Single Low Quotation Mark Insert', 'quotesinglbase Insert'], runInsertQuotesinglbase259),
  cmd('cycle-single-low-quotation-mark-at-caret', 'Cycle Single Low Quotation Mark at Caret',
    'Cycle the single low quotation mark at the caret between \\quotesinglbase and \\quotedblbase (adds \\usepackage{amssymb} when needed)',
    ['quotesinglbase quotedblbase Cycle', 'Single Low Quotation Mark Cycle', 'quotesinglbase Cycle'], runCycleQuotesinglbase259),
  cmd('audit-single-low-quotation-mark-notation', 'Audit Single Low Quotation Mark Notation',
    'Check math for pasted Unicode ‚, and spelled-out "single low quotation mark" / "single low quotation mark", with Jump buttons (read-only)',
    ['Unicode Single Low Quotation Mark Check', 'Spelled Single Low Quotation Mark Check', 'quotesinglbase Check'], runAuditQuotesinglbase259),
]);

export const methods = {};
