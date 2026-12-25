// Power-user UI/UX wave 351 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. pxfonts double contour clockwise integral symbol notation ergonomics (src/ui/pxoiintclockwise351.js)
// 2. pxfonts double contour counterclockwise integral symbol notation ergonomics (src/ui/pxoiintctrclockwise351.js)
// 3. pxfonts triple contour clockwise integral symbol notation ergonomics (src/ui/pxoiiintclockwise351.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertpxoiintclockwise351Edits, cyclepxoiintclockwise351Edits, openpxoiintclockwise351Audit } from '../ui/pxoiintclockwise351.js';
import { insertpxoiintctrclockwise351Edits, cyclepxoiintctrclockwise351Edits, openpxoiintctrclockwise351Audit } from '../ui/pxoiintctrclockwise351.js';
import { insertPxoiiintclockwise351Edits, cyclePxoiiintclockwise351Edits, openPxoiiintclockwise351Audit } from '../ui/pxoiiintclockwise351.js';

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
















// ---- 1. Pxfonts Double Contour Clockwise Integral Symbol --------------------

function runInsertpxoiintclockwise351(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertpxoiintclockwise351Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pxfonts-double-contour-clockwise-integral-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\oiintclockwise' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclepxoiintclockwise351(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclepxoiintclockwise351Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pxfonts double contour clockwise integral symbol such as \\oiintclockwise or \\oiintctrclockwise.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pxfonts-double-contour-clockwise-integral-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pxfonts Double Contour Clockwise Integral Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditpxoiintclockwise351(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openpxoiintclockwise351Audit(app, ctx.f);
}


// ---- 2. Pxfonts Double Contour Counterclockwise Integral Symbol --------------------

function runInsertpxoiintctrclockwise351(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertpxoiintctrclockwise351Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pxfonts-double-contour-counterclockwise-integral-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\oiintctrclockwise' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclepxoiintctrclockwise351(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclepxoiintctrclockwise351Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pxfonts double contour counterclockwise integral symbol such as \\oiintctrclockwise or \\oiintclockwise.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pxfonts-double-contour-counterclockwise-integral-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pxfonts Double Contour Counterclockwise Integral Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditpxoiintctrclockwise351(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openpxoiintctrclockwise351Audit(app, ctx.f);
}


// ---- 3. Pxfonts Triple Contour Clockwise Integral Symbol --------------------

function runInsertPxoiiintclockwise351(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPxoiiintclockwise351Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pxfonts-triple-contour-clockwise-integral-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\oiiintclockwise' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePxoiiintclockwise351(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePxoiiintclockwise351Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pxfonts triple contour clockwise integral symbol such as \\oiiintclockwise or \\oiiintctrclockwise.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pxfonts-triple-contour-clockwise-integral-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pxfonts Triple Contour Clockwise Integral Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPxoiiintclockwise351(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPxoiiintclockwise351Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-pxfonts-double-contour-clockwise-integral-symbol', 'Insert Pxfonts Double Contour Clockwise Integral Symbol',
    'Insert \\oiintclockwise at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['oiintclockwise Insert', 'Pxfonts Double Contour Clockwise Integral Symbol Insert', 'oiintclockwise Insert'], runInsertpxoiintclockwise351),
  cmd('cycle-pxfonts-double-contour-clockwise-integral-symbol-at-caret', 'Cycle Pxfonts Double Contour Clockwise Integral Symbol at Caret',
    'Cycle the pxfonts double contour clockwise integral symbol at the caret between \\oiintclockwise and \\oiintctrclockwise (adds \\usepackage{amssymb} when needed)',
    ['oiintclockwise oiintctrclockwise Cycle', 'Pxfonts Double Contour Clockwise Integral Symbol Cycle', 'oiintclockwise Cycle'], runCyclepxoiintclockwise351),
  cmd('audit-pxfonts-double-contour-clockwise-integral-symbol-notation', 'Audit Pxfonts Double Contour Clockwise Integral Symbol Notation',
    'Check math for pasted Unicode ∲, and spelled-out "pxfonts double contour clockwise integral symbol" / "pxfonts double contour clockwise integral", with Jump buttons (read-only)',
    ['Unicode Pxfonts Double Contour Clockwise Integral Symbol Check', 'Spelled Pxfonts Double Contour Clockwise Integral Symbol Check', 'oiintclockwise Check'], runAuditpxoiintclockwise351),
  cmd('insert-pxfonts-double-contour-counterclockwise-integral-symbol', 'Insert Pxfonts Double Contour Counterclockwise Integral Symbol',
    'Insert \\oiintctrclockwise at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['oiintctrclockwise Insert', 'Pxfonts Double Contour Counterclockwise Integral Symbol Insert', 'oiintctrclockwise Insert'], runInsertpxoiintctrclockwise351),
  cmd('cycle-pxfonts-double-contour-counterclockwise-integral-symbol-at-caret', 'Cycle Pxfonts Double Contour Counterclockwise Integral Symbol at Caret',
    'Cycle the pxfonts double contour counterclockwise integral symbol at the caret between \\oiintctrclockwise and \\oiintclockwise (adds \\usepackage{amssymb} when needed)',
    ['oiintctrclockwise oiintclockwise Cycle', 'Pxfonts Double Contour Counterclockwise Integral Symbol Cycle', 'oiintctrclockwise Cycle'], runCyclepxoiintctrclockwise351),
  cmd('audit-pxfonts-double-contour-counterclockwise-integral-symbol-notation', 'Audit Pxfonts Double Contour Counterclockwise Integral Symbol Notation',
    'Check math for pasted Unicode ∳, and spelled-out "pxfonts double contour counterclockwise integral symbol" / "pxfonts double contour counterclockwise integral", with Jump buttons (read-only)',
    ['Unicode Pxfonts Double Contour Counterclockwise Integral Symbol Check', 'Spelled Pxfonts Double Contour Counterclockwise Integral Symbol Check', 'oiintctrclockwise Check'], runAuditpxoiintctrclockwise351),
  cmd('insert-pxfonts-triple-contour-clockwise-integral-symbol', 'Insert Pxfonts Triple Contour Clockwise Integral Symbol',
    'Insert \\oiiintclockwise at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['oiiintclockwise Insert', 'Pxfonts Triple Contour Clockwise Integral Symbol Insert', 'oiiintclockwise Insert'], runInsertPxoiiintclockwise351),
  cmd('cycle-pxfonts-triple-contour-clockwise-integral-symbol-at-caret', 'Cycle Pxfonts Triple Contour Clockwise Integral Symbol at Caret',
    'Cycle the pxfonts triple contour clockwise integral symbol at the caret between \\oiiintclockwise and \\oiiintctrclockwise (adds \\usepackage{amssymb} when needed)',
    ['oiiintclockwise oiiintctrclockwise Cycle', 'Pxfonts Triple Contour Clockwise Integral Symbol Cycle', 'oiiintclockwise Cycle'], runCyclePxoiiintclockwise351),
  cmd('audit-pxfonts-triple-contour-clockwise-integral-symbol-notation', 'Audit Pxfonts Triple Contour Clockwise Integral Symbol Notation',
    'Check math for pasted Unicode ∲, and spelled-out "pxfonts triple contour clockwise integral symbol" / "pxfonts triple contour clockwise integral", with Jump buttons (read-only)',
    ['Unicode Pxfonts Triple Contour Clockwise Integral Symbol Check', 'Spelled Pxfonts Triple Contour Clockwise Integral Symbol Check', 'oiiintclockwise Check'], runAuditPxoiiintclockwise351),
]);

export const methods = {};
