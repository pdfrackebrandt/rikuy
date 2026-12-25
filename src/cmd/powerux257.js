// Power-user UI/UX wave 257 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. left single quotation mark notation ergonomics (src/ui/textquoteleft257.js)
// 2. double low quotation mark notation ergonomics (src/ui/quotedblbase257.js)
// 3. math section sign notation ergonomics (src/ui/mathsection257.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextquoteleft257Edits, cycleTextquoteleft257Edits, openTextquoteleft257Audit } from '../ui/textquoteleft257.js';
import { insertQuotedblbase257Edits, cycleQuotedblbase257Edits, openQuotedblbase257Audit } from '../ui/quotedblbase257.js';
import { insertMathsection257Edits, cycleMathsection257Edits, openMathsection257Audit } from '../ui/mathsection257.js';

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
















// ---- 1. Left Single Quotation Mark --------------------

function runInsertTextquoteleft257(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextquoteleft257Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-single-quotation-mark', null, res.sel)) return false;
  toast(app, 'Inserted \\textquoteleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextquoteleft257(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextquoteleft257Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left single quotation mark such as \\textquoteleft or \\textquoteright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-single-quotation-mark-at-caret', res.pos)) return false;
  toast(app, 'Left Single Quotation Mark: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextquoteleft257(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextquoteleft257Audit(app, ctx.f);
}


// ---- 2. Double Low Quotation Mark --------------------

function runInsertQuotedblbase257(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertQuotedblbase257Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-double-low-quotation-mark', null, res.sel)) return false;
  toast(app, 'Inserted \\quotedblbase' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleQuotedblbase257(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleQuotedblbase257Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a double low quotation mark such as \\quotedblbase or \\quotesinglbase.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-double-low-quotation-mark-at-caret', res.pos)) return false;
  toast(app, 'Double Low Quotation Mark: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditQuotedblbase257(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openQuotedblbase257Audit(app, ctx.f);
}


// ---- 3. Math Section Sign --------------------

function runInsertMathsection257(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMathsection257Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-math-section-sign', null, res.sel)) return false;
  toast(app, 'Inserted \\mathsection' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMathsection257(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMathsection257Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a math section sign such as \\mathsection or \\textsection.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-math-section-sign-at-caret', res.pos)) return false;
  toast(app, 'Math Section Sign: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMathsection257(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMathsection257Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-left-single-quotation-mark', 'Insert Left Single Quotation Mark',
    'Insert \\textquoteleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textquoteleft Insert', 'Left Single Quotation Mark Insert', 'textquoteleft Insert'], runInsertTextquoteleft257),
  cmd('cycle-left-single-quotation-mark-at-caret', 'Cycle Left Single Quotation Mark at Caret',
    'Cycle the left single quotation mark at the caret between \\textquoteleft and \\textquoteright (adds \\usepackage{amssymb} when needed)',
    ['textquoteleft textquoteright Cycle', 'Left Single Quotation Mark Cycle', 'textquoteleft Cycle'], runCycleTextquoteleft257),
  cmd('audit-left-single-quotation-mark-notation', 'Audit Left Single Quotation Mark Notation',
    'Check math for pasted Unicode ‘, and spelled-out "left single quotation mark" / "left single quotation mark", with Jump buttons (read-only)',
    ['Unicode Left Single Quotation Mark Check', 'Spelled Left Single Quotation Mark Check', 'textquoteleft Check'], runAuditTextquoteleft257),
  cmd('insert-double-low-quotation-mark', 'Insert Double Low Quotation Mark',
    'Insert \\quotedblbase at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['quotedblbase Insert', 'Double Low Quotation Mark Insert', 'quotedblbase Insert'], runInsertQuotedblbase257),
  cmd('cycle-double-low-quotation-mark-at-caret', 'Cycle Double Low Quotation Mark at Caret',
    'Cycle the double low quotation mark at the caret between \\quotedblbase and \\quotesinglbase (adds \\usepackage{amssymb} when needed)',
    ['quotedblbase quotesinglbase Cycle', 'Double Low Quotation Mark Cycle', 'quotedblbase Cycle'], runCycleQuotedblbase257),
  cmd('audit-double-low-quotation-mark-notation', 'Audit Double Low Quotation Mark Notation',
    'Check math for pasted Unicode „, and spelled-out "double low quotation mark" / "double low quotation mark", with Jump buttons (read-only)',
    ['Unicode Double Low Quotation Mark Check', 'Spelled Double Low Quotation Mark Check', 'quotedblbase Check'], runAuditQuotedblbase257),
  cmd('insert-math-section-sign', 'Insert Math Section Sign',
    'Insert \\mathsection at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mathsection Insert', 'Math Section Sign Insert', 'mathsection Insert'], runInsertMathsection257),
  cmd('cycle-math-section-sign-at-caret', 'Cycle Math Section Sign at Caret',
    'Cycle the math section sign at the caret between \\mathsection and \\textsection (adds \\usepackage{amssymb} when needed)',
    ['mathsection textsection Cycle', 'Math Section Sign Cycle', 'mathsection Cycle'], runCycleMathsection257),
  cmd('audit-math-section-sign-notation', 'Audit Math Section Sign Notation',
    'Check math for pasted Unicode §, and spelled-out "math section sign" / "math section sign", with Jump buttons (read-only)',
    ['Unicode Math Section Sign Check', 'Spelled Math Section Sign Check', 'mathsection Check'], runAuditMathsection257),
]);

export const methods = {};
