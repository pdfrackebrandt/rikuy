// Power-user UI/UX wave 352 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. pxfonts triple contour counterclockwise integral symbol notation ergonomics (src/ui/pxoiiintctrclockwise352.js)
// 2. pxfonts variant double contour clockwise integral symbol notation ergonomics (src/ui/pxvaroiintclockwise352.js)
// 3. pxfonts variant double contour counterclockwise integral symbol notation ergonomics (src/ui/pxvaroiintctrclockwise352.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertpxoiiintctrclockwise352Edits, cyclepxoiiintctrclockwise352Edits, openpxoiiintctrclockwise352Audit } from '../ui/pxoiiintctrclockwise352.js';
import { insertpxvaroiintclockwise352Edits, cyclepxvaroiintclockwise352Edits, openpxvaroiintclockwise352Audit } from '../ui/pxvaroiintclockwise352.js';
import { insertPxvaroiintctrclockwise352Edits, cyclePxvaroiintctrclockwise352Edits, openPxvaroiintctrclockwise352Audit } from '../ui/pxvaroiintctrclockwise352.js';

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
















// ---- 1. Pxfonts Triple Contour Counterclockwise Integral Symbol --------------------

function runInsertpxoiiintctrclockwise352(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertpxoiiintctrclockwise352Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pxfonts-triple-contour-counterclockwise-integral-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\oiiintctrclockwise' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclepxoiiintctrclockwise352(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclepxoiiintctrclockwise352Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pxfonts triple contour counterclockwise integral symbol such as \\oiiintctrclockwise or \\oiiintclockwise.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pxfonts-triple-contour-counterclockwise-integral-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pxfonts Triple Contour Counterclockwise Integral Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditpxoiiintctrclockwise352(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openpxoiiintctrclockwise352Audit(app, ctx.f);
}


// ---- 2. Pxfonts Variant Double Contour Clockwise Integral Symbol --------------------

function runInsertpxvaroiintclockwise352(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertpxvaroiintclockwise352Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pxfonts-variant-double-contour-clockwise-integral-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varoiintclockwise' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclepxvaroiintclockwise352(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclepxvaroiintclockwise352Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pxfonts variant double contour clockwise integral symbol such as \\varoiintclockwise or \\varoiintctrclockwise.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pxfonts-variant-double-contour-clockwise-integral-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pxfonts Variant Double Contour Clockwise Integral Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditpxvaroiintclockwise352(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openpxvaroiintclockwise352Audit(app, ctx.f);
}


// ---- 3. Pxfonts Variant Double Contour Counterclockwise Integral Symbol --------------------

function runInsertPxvaroiintctrclockwise352(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPxvaroiintctrclockwise352Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pxfonts-variant-double-contour-counterclockwise-integral-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varoiintctrclockwise' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePxvaroiintctrclockwise352(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePxvaroiintctrclockwise352Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pxfonts variant double contour counterclockwise integral symbol such as \\varoiintctrclockwise or \\varoiintclockwise.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pxfonts-variant-double-contour-counterclockwise-integral-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pxfonts Variant Double Contour Counterclockwise Integral Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPxvaroiintctrclockwise352(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPxvaroiintctrclockwise352Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-pxfonts-triple-contour-counterclockwise-integral-symbol', 'Insert Pxfonts Triple Contour Counterclockwise Integral Symbol',
    'Insert \\oiiintctrclockwise at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['oiiintctrclockwise Insert', 'Pxfonts Triple Contour Counterclockwise Integral Symbol Insert', 'oiiintctrclockwise Insert'], runInsertpxoiiintctrclockwise352),
  cmd('cycle-pxfonts-triple-contour-counterclockwise-integral-symbol-at-caret', 'Cycle Pxfonts Triple Contour Counterclockwise Integral Symbol at Caret',
    'Cycle the pxfonts triple contour counterclockwise integral symbol at the caret between \\oiiintctrclockwise and \\oiiintclockwise (adds \\usepackage{amssymb} when needed)',
    ['oiiintctrclockwise oiiintclockwise Cycle', 'Pxfonts Triple Contour Counterclockwise Integral Symbol Cycle', 'oiiintctrclockwise Cycle'], runCyclepxoiiintctrclockwise352),
  cmd('audit-pxfonts-triple-contour-counterclockwise-integral-symbol-notation', 'Audit Pxfonts Triple Contour Counterclockwise Integral Symbol Notation',
    'Check math for pasted Unicode ∳, and spelled-out "pxfonts triple contour counterclockwise integral symbol" / "pxfonts triple contour counterclockwise integral", with Jump buttons (read-only)',
    ['Unicode Pxfonts Triple Contour Counterclockwise Integral Symbol Check', 'Spelled Pxfonts Triple Contour Counterclockwise Integral Symbol Check', 'oiiintctrclockwise Check'], runAuditpxoiiintctrclockwise352),
  cmd('insert-pxfonts-variant-double-contour-clockwise-integral-symbol', 'Insert Pxfonts Variant Double Contour Clockwise Integral Symbol',
    'Insert \\varoiintclockwise at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varoiintclockwise Insert', 'Pxfonts Variant Double Contour Clockwise Integral Symbol Insert', 'varoiintclockwise Insert'], runInsertpxvaroiintclockwise352),
  cmd('cycle-pxfonts-variant-double-contour-clockwise-integral-symbol-at-caret', 'Cycle Pxfonts Variant Double Contour Clockwise Integral Symbol at Caret',
    'Cycle the pxfonts variant double contour clockwise integral symbol at the caret between \\varoiintclockwise and \\varoiintctrclockwise (adds \\usepackage{amssymb} when needed)',
    ['varoiintclockwise varoiintctrclockwise Cycle', 'Pxfonts Variant Double Contour Clockwise Integral Symbol Cycle', 'varoiintclockwise Cycle'], runCyclepxvaroiintclockwise352),
  cmd('audit-pxfonts-variant-double-contour-clockwise-integral-symbol-notation', 'Audit Pxfonts Variant Double Contour Clockwise Integral Symbol Notation',
    'Check math for pasted Unicode ∲, and spelled-out "pxfonts variant double contour clockwise integral symbol" / "pxfonts variant double contour clockwise integral", with Jump buttons (read-only)',
    ['Unicode Pxfonts Variant Double Contour Clockwise Integral Symbol Check', 'Spelled Pxfonts Variant Double Contour Clockwise Integral Symbol Check', 'varoiintclockwise Check'], runAuditpxvaroiintclockwise352),
  cmd('insert-pxfonts-variant-double-contour-counterclockwise-integral-symbol', 'Insert Pxfonts Variant Double Contour Counterclockwise Integral Symbol',
    'Insert \\varoiintctrclockwise at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varoiintctrclockwise Insert', 'Pxfonts Variant Double Contour Counterclockwise Integral Symbol Insert', 'varoiintctrclockwise Insert'], runInsertPxvaroiintctrclockwise352),
  cmd('cycle-pxfonts-variant-double-contour-counterclockwise-integral-symbol-at-caret', 'Cycle Pxfonts Variant Double Contour Counterclockwise Integral Symbol at Caret',
    'Cycle the pxfonts variant double contour counterclockwise integral symbol at the caret between \\varoiintctrclockwise and \\varoiintclockwise (adds \\usepackage{amssymb} when needed)',
    ['varoiintctrclockwise varoiintclockwise Cycle', 'Pxfonts Variant Double Contour Counterclockwise Integral Symbol Cycle', 'varoiintctrclockwise Cycle'], runCyclePxvaroiintctrclockwise352),
  cmd('audit-pxfonts-variant-double-contour-counterclockwise-integral-symbol-notation', 'Audit Pxfonts Variant Double Contour Counterclockwise Integral Symbol Notation',
    'Check math for pasted Unicode ∳, and spelled-out "pxfonts variant double contour counterclockwise integral symbol" / "pxfonts variant double contour counterclockwise integral", with Jump buttons (read-only)',
    ['Unicode Pxfonts Variant Double Contour Counterclockwise Integral Symbol Check', 'Spelled Pxfonts Variant Double Contour Counterclockwise Integral Symbol Check', 'varoiintctrclockwise Check'], runAuditPxvaroiintctrclockwise352),
]);

export const methods = {};
