// Power-user UI/UX wave 307 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd left right arrow eq symbol notation ergonomics (src/ui/stmaryleftrightarroweq307.js)
// 2. stmaryrd ntriangle left eq slant symbol notation ergonomics (src/ui/stmaryntrianglelefteqslant307.js)
// 3. stmaryrd ntriangle right eq slant symbol notation ergonomics (src/ui/stmaryntrianglerighteqslant307.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryleftrightarroweq307Edits, cyclestmaryleftrightarroweq307Edits, openstmaryleftrightarroweq307Audit } from '../ui/stmaryleftrightarroweq307.js';
import { insertstmaryntrianglelefteqslant307Edits, cyclestmaryntrianglelefteqslant307Edits, openstmaryntrianglelefteqslant307Audit } from '../ui/stmaryntrianglelefteqslant307.js';
import { insertStmaryntrianglerighteqslant307Edits, cycleStmaryntrianglerighteqslant307Edits, openStmaryntrianglerighteqslant307Audit } from '../ui/stmaryntrianglerighteqslant307.js';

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
















// ---- 1. Stmaryrd Left Right Arrow Eq Symbol --------------------

function runInsertstmaryleftrightarroweq307(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryleftrightarroweq307Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-left-right-arrow-eq-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\leftrightarroweq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryleftrightarroweq307(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryleftrightarroweq307Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd left right arrow eq symbol such as \\leftrightarroweq or \\leftrightarrowtriangle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-left-right-arrow-eq-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Left Right Arrow Eq Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryleftrightarroweq307(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryleftrightarroweq307Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Ntriangle Left Eq Slant Symbol --------------------

function runInsertstmaryntrianglelefteqslant307(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryntrianglelefteqslant307Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-ntriangle-left-eq-slant-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ntrianglelefteqslant' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryntrianglelefteqslant307(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryntrianglelefteqslant307Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd ntriangle left eq slant symbol such as \\ntrianglelefteqslant or \\ntrianglerighteqslant.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-ntriangle-left-eq-slant-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Ntriangle Left Eq Slant Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryntrianglelefteqslant307(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryntrianglelefteqslant307Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Ntriangle Right Eq Slant Symbol --------------------

function runInsertStmaryntrianglerighteqslant307(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryntrianglerighteqslant307Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-ntriangle-right-eq-slant-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ntrianglerighteqslant' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryntrianglerighteqslant307(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryntrianglerighteqslant307Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd ntriangle right eq slant symbol such as \\ntrianglerighteqslant or \\ntrianglelefteqslant.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-ntriangle-right-eq-slant-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Ntriangle Right Eq Slant Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryntrianglerighteqslant307(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryntrianglerighteqslant307Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-left-right-arrow-eq-symbol', 'Insert Stmaryrd Left Right Arrow Eq Symbol',
    'Insert \\leftrightarroweq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['leftrightarroweq Insert', 'Stmaryrd Left Right Arrow Eq Symbol Insert', 'leftrightarroweq Insert'], runInsertstmaryleftrightarroweq307),
  cmd('cycle-stmaryrd-left-right-arrow-eq-symbol-at-caret', 'Cycle Stmaryrd Left Right Arrow Eq Symbol at Caret',
    'Cycle the stmaryrd left right arrow eq symbol at the caret between \\leftrightarroweq and \\leftrightarrowtriangle (adds \\usepackage{amssymb} when needed)',
    ['leftrightarroweq leftrightarrowtriangle Cycle', 'Stmaryrd Left Right Arrow Eq Symbol Cycle', 'leftrightarroweq Cycle'], runCyclestmaryleftrightarroweq307),
  cmd('audit-stmaryrd-left-right-arrow-eq-symbol-notation', 'Audit Stmaryrd Left Right Arrow Eq Symbol Notation',
    'Check math for pasted Unicode ⇔, and spelled-out "stmaryrd left right arrow eq symbol" / "stmaryrd left right arrow eq", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Left Right Arrow Eq Symbol Check', 'Spelled Stmaryrd Left Right Arrow Eq Symbol Check', 'leftrightarroweq Check'], runAuditstmaryleftrightarroweq307),
  cmd('insert-stmaryrd-ntriangle-left-eq-slant-symbol', 'Insert Stmaryrd Ntriangle Left Eq Slant Symbol',
    'Insert \\ntrianglelefteqslant at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ntrianglelefteqslant Insert', 'Stmaryrd Ntriangle Left Eq Slant Symbol Insert', 'ntrianglelefteqslant Insert'], runInsertstmaryntrianglelefteqslant307),
  cmd('cycle-stmaryrd-ntriangle-left-eq-slant-symbol-at-caret', 'Cycle Stmaryrd Ntriangle Left Eq Slant Symbol at Caret',
    'Cycle the stmaryrd ntriangle left eq slant symbol at the caret between \\ntrianglelefteqslant and \\ntrianglerighteqslant (adds \\usepackage{amssymb} when needed)',
    ['ntrianglelefteqslant ntrianglerighteqslant Cycle', 'Stmaryrd Ntriangle Left Eq Slant Symbol Cycle', 'ntrianglelefteqslant Cycle'], runCyclestmaryntrianglelefteqslant307),
  cmd('audit-stmaryrd-ntriangle-left-eq-slant-symbol-notation', 'Audit Stmaryrd Ntriangle Left Eq Slant Symbol Notation',
    'Check math for pasted Unicode ⋬, and spelled-out "stmaryrd ntriangle left eq slant symbol" / "stmaryrd ntriangle left eq slant", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Ntriangle Left Eq Slant Symbol Check', 'Spelled Stmaryrd Ntriangle Left Eq Slant Symbol Check', 'ntrianglelefteqslant Check'], runAuditstmaryntrianglelefteqslant307),
  cmd('insert-stmaryrd-ntriangle-right-eq-slant-symbol', 'Insert Stmaryrd Ntriangle Right Eq Slant Symbol',
    'Insert \\ntrianglerighteqslant at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ntrianglerighteqslant Insert', 'Stmaryrd Ntriangle Right Eq Slant Symbol Insert', 'ntrianglerighteqslant Insert'], runInsertStmaryntrianglerighteqslant307),
  cmd('cycle-stmaryrd-ntriangle-right-eq-slant-symbol-at-caret', 'Cycle Stmaryrd Ntriangle Right Eq Slant Symbol at Caret',
    'Cycle the stmaryrd ntriangle right eq slant symbol at the caret between \\ntrianglerighteqslant and \\ntrianglelefteqslant (adds \\usepackage{amssymb} when needed)',
    ['ntrianglerighteqslant ntrianglelefteqslant Cycle', 'Stmaryrd Ntriangle Right Eq Slant Symbol Cycle', 'ntrianglerighteqslant Cycle'], runCycleStmaryntrianglerighteqslant307),
  cmd('audit-stmaryrd-ntriangle-right-eq-slant-symbol-notation', 'Audit Stmaryrd Ntriangle Right Eq Slant Symbol Notation',
    'Check math for pasted Unicode ⋭, and spelled-out "stmaryrd ntriangle right eq slant symbol" / "stmaryrd ntriangle right eq slant", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Ntriangle Right Eq Slant Symbol Check', 'Spelled Stmaryrd Ntriangle Right Eq Slant Symbol Check', 'ntrianglerighteqslant Check'], runAuditStmaryntrianglerighteqslant307),
]);

export const methods = {};
