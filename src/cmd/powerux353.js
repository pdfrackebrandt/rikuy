// Power-user UI/UX wave 353 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. pxfonts variant triple contour clockwise integral symbol notation ergonomics (src/ui/pxvaroiiintclockwise353.js)
// 2. pxfonts variant triple contour counterclockwise integral symbol notation ergonomics (src/ui/pxvaroiiintctrclockwise353.js)
// 3. pxfonts square triple integral symbol notation ergonomics (src/ui/pxsqiiint353.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertpxvaroiiintclockwise353Edits, cyclepxvaroiiintclockwise353Edits, openpxvaroiiintclockwise353Audit } from '../ui/pxvaroiiintclockwise353.js';
import { insertpxvaroiiintctrclockwise353Edits, cyclepxvaroiiintctrclockwise353Edits, openpxvaroiiintctrclockwise353Audit } from '../ui/pxvaroiiintctrclockwise353.js';
import { insertPxsqiiint353Edits, cyclePxsqiiint353Edits, openPxsqiiint353Audit } from '../ui/pxsqiiint353.js';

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
















// ---- 1. Pxfonts Variant Triple Contour Clockwise Integral Symbol --------------------

function runInsertpxvaroiiintclockwise353(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertpxvaroiiintclockwise353Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pxfonts-variant-triple-contour-clockwise-integral-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varoiiintclockwise' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclepxvaroiiintclockwise353(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclepxvaroiiintclockwise353Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pxfonts variant triple contour clockwise integral symbol such as \\varoiiintclockwise or \\varoiiintctrclockwise.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pxfonts-variant-triple-contour-clockwise-integral-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pxfonts Variant Triple Contour Clockwise Integral Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditpxvaroiiintclockwise353(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openpxvaroiiintclockwise353Audit(app, ctx.f);
}


// ---- 2. Pxfonts Variant Triple Contour Counterclockwise Integral Symbol --------------------

function runInsertpxvaroiiintctrclockwise353(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertpxvaroiiintctrclockwise353Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pxfonts-variant-triple-contour-counterclockwise-integral-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varoiiintctrclockwise' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclepxvaroiiintctrclockwise353(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclepxvaroiiintctrclockwise353Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pxfonts variant triple contour counterclockwise integral symbol such as \\varoiiintctrclockwise or \\varoiiintclockwise.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pxfonts-variant-triple-contour-counterclockwise-integral-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pxfonts Variant Triple Contour Counterclockwise Integral Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditpxvaroiiintctrclockwise353(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openpxvaroiiintctrclockwise353Audit(app, ctx.f);
}


// ---- 3. Pxfonts Square Triple Integral Symbol --------------------

function runInsertPxsqiiint353(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPxsqiiint353Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pxfonts-square-triple-integral-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\sqiiint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePxsqiiint353(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePxsqiiint353Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pxfonts square triple integral symbol such as \\sqiiint or \\sqiint.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pxfonts-square-triple-integral-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pxfonts Square Triple Integral Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPxsqiiint353(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPxsqiiint353Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-pxfonts-variant-triple-contour-clockwise-integral-symbol', 'Insert Pxfonts Variant Triple Contour Clockwise Integral Symbol',
    'Insert \\varoiiintclockwise at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varoiiintclockwise Insert', 'Pxfonts Variant Triple Contour Clockwise Integral Symbol Insert', 'varoiiintclockwise Insert'], runInsertpxvaroiiintclockwise353),
  cmd('cycle-pxfonts-variant-triple-contour-clockwise-integral-symbol-at-caret', 'Cycle Pxfonts Variant Triple Contour Clockwise Integral Symbol at Caret',
    'Cycle the pxfonts variant triple contour clockwise integral symbol at the caret between \\varoiiintclockwise and \\varoiiintctrclockwise (adds \\usepackage{amssymb} when needed)',
    ['varoiiintclockwise varoiiintctrclockwise Cycle', 'Pxfonts Variant Triple Contour Clockwise Integral Symbol Cycle', 'varoiiintclockwise Cycle'], runCyclepxvaroiiintclockwise353),
  cmd('audit-pxfonts-variant-triple-contour-clockwise-integral-symbol-notation', 'Audit Pxfonts Variant Triple Contour Clockwise Integral Symbol Notation',
    'Check math for pasted Unicode ∲, and spelled-out "pxfonts variant triple contour clockwise integral symbol" / "pxfonts variant triple contour clockwise integral", with Jump buttons (read-only)',
    ['Unicode Pxfonts Variant Triple Contour Clockwise Integral Symbol Check', 'Spelled Pxfonts Variant Triple Contour Clockwise Integral Symbol Check', 'varoiiintclockwise Check'], runAuditpxvaroiiintclockwise353),
  cmd('insert-pxfonts-variant-triple-contour-counterclockwise-integral-symbol', 'Insert Pxfonts Variant Triple Contour Counterclockwise Integral Symbol',
    'Insert \\varoiiintctrclockwise at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varoiiintctrclockwise Insert', 'Pxfonts Variant Triple Contour Counterclockwise Integral Symbol Insert', 'varoiiintctrclockwise Insert'], runInsertpxvaroiiintctrclockwise353),
  cmd('cycle-pxfonts-variant-triple-contour-counterclockwise-integral-symbol-at-caret', 'Cycle Pxfonts Variant Triple Contour Counterclockwise Integral Symbol at Caret',
    'Cycle the pxfonts variant triple contour counterclockwise integral symbol at the caret between \\varoiiintctrclockwise and \\varoiiintclockwise (adds \\usepackage{amssymb} when needed)',
    ['varoiiintctrclockwise varoiiintclockwise Cycle', 'Pxfonts Variant Triple Contour Counterclockwise Integral Symbol Cycle', 'varoiiintctrclockwise Cycle'], runCyclepxvaroiiintctrclockwise353),
  cmd('audit-pxfonts-variant-triple-contour-counterclockwise-integral-symbol-notation', 'Audit Pxfonts Variant Triple Contour Counterclockwise Integral Symbol Notation',
    'Check math for pasted Unicode ∳, and spelled-out "pxfonts variant triple contour counterclockwise integral symbol" / "pxfonts variant triple contour counterclockwise integral", with Jump buttons (read-only)',
    ['Unicode Pxfonts Variant Triple Contour Counterclockwise Integral Symbol Check', 'Spelled Pxfonts Variant Triple Contour Counterclockwise Integral Symbol Check', 'varoiiintctrclockwise Check'], runAuditpxvaroiiintctrclockwise353),
  cmd('insert-pxfonts-square-triple-integral-symbol', 'Insert Pxfonts Square Triple Integral Symbol',
    'Insert \\sqiiint at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['sqiiint Insert', 'Pxfonts Square Triple Integral Symbol Insert', 'sqiiint Insert'], runInsertPxsqiiint353),
  cmd('cycle-pxfonts-square-triple-integral-symbol-at-caret', 'Cycle Pxfonts Square Triple Integral Symbol at Caret',
    'Cycle the pxfonts square triple integral symbol at the caret between \\sqiiint and \\sqiint (adds \\usepackage{amssymb} when needed)',
    ['sqiiint sqiint Cycle', 'Pxfonts Square Triple Integral Symbol Cycle', 'sqiiint Cycle'], runCyclePxsqiiint353),
  cmd('audit-pxfonts-square-triple-integral-symbol-notation', 'Audit Pxfonts Square Triple Integral Symbol Notation',
    'Check math for pasted Unicode ∭, and spelled-out "pxfonts square triple integral symbol" / "pxfonts square triple integral", with Jump buttons (read-only)',
    ['Unicode Pxfonts Square Triple Integral Symbol Check', 'Spelled Pxfonts Square Triple Integral Symbol Check', 'sqiiint Check'], runAuditPxsqiiint353),
]);

export const methods = {};
