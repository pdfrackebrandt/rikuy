// Power-user UI/UX wave 159 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. cleaning symbol notation ergonomics (src/ui/cleaning159.js)
// 2. left torque symbol notation ergonomics (src/ui/lefttorque159.js)
// 3. explosion safe symbol notation ergonomics (src/ui/explosionsafe159.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCleaning159Edits, cycleCleaning159Edits, openCleaning159Audit } from '../ui/cleaning159.js';
import { insertLefttorque159Edits, cycleLefttorque159Edits, openLefttorque159Audit } from '../ui/lefttorque159.js';
import { insertExplosionsafe159Edits, cycleExplosionsafe159Edits, openExplosionsafe159Audit } from '../ui/explosionsafe159.js';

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
















// ---- 1. Cleaning Symbol --------------------

function runInsertCleaning159(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCleaning159Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-cleaning-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CleaningA' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCleaning159(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCleaning159Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an cleaning symbol such as \\CleaningA or \\CleaningP.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-cleaning-symbol-at-caret', res.pos)) return false;
  toast(app, 'Cleaning Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCleaning159(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCleaning159Audit(app, ctx.f);
}


// ---- 2. Left Torque Symbol --------------------

function runInsertLefttorque159(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLefttorque159Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-torque-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\LeftTorque' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLefttorque159(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLefttorque159Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left torque symbol such as \\LeftTorque or \\RightTorque.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-torque-symbol-at-caret', res.pos)) return false;
  toast(app, 'Left Torque Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLefttorque159(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLefttorque159Audit(app, ctx.f);
}


// ---- 3. Explosion Safe Symbol --------------------

function runInsertExplosionsafe159(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertExplosionsafe159Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-explosion-safe-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Explosionsafe' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleExplosionsafe159(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleExplosionsafe159Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a explosion safe symbol such as \\Explosionsafe or \\BSEFree.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-explosion-safe-symbol-at-caret', res.pos)) return false;
  toast(app, 'Explosion Safe Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditExplosionsafe159(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openExplosionsafe159Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-cleaning-symbol', 'Insert Cleaning Symbol',
    'Insert \\CleaningA at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CleaningA Insert', 'Cleaning Symbol Insert', 'CleaningA Insert'], runInsertCleaning159),
  cmd('cycle-cleaning-symbol-at-caret', 'Cycle Cleaning Symbol at Caret',
    'Cycle the cleaning symbol at the caret between \\CleaningA and \\CleaningP (adds \\usepackage{amssymb} when needed)',
    ['CleaningA CleaningP Cycle', 'Cleaning Symbol Cycle', 'CleaningA Cycle'], runCycleCleaning159),
  cmd('audit-cleaning-symbol-notation', 'Audit Cleaning Symbol Notation',
    'Check math for pasted Unicode Ⓒ, and spelled-out "cleaning symbol" / "cleaning", with Jump buttons (read-only)',
    ['Unicode Cleaning Symbol Check', 'Spelled Cleaning Symbol Check', 'CleaningA Check'], runAuditCleaning159),
  cmd('insert-left-torque-symbol', 'Insert Left Torque Symbol',
    'Insert \\LeftTorque at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['LeftTorque Insert', 'Left Torque Symbol Insert', 'LeftTorque Insert'], runInsertLefttorque159),
  cmd('cycle-left-torque-symbol-at-caret', 'Cycle Left Torque Symbol at Caret',
    'Cycle the left torque symbol at the caret between \\LeftTorque and \\RightTorque (adds \\usepackage{amssymb} when needed)',
    ['LeftTorque RightTorque Cycle', 'Left Torque Symbol Cycle', 'LeftTorque Cycle'], runCycleLefttorque159),
  cmd('audit-left-torque-symbol-notation', 'Audit Left Torque Symbol Notation',
    'Check math for pasted Unicode ↺, and spelled-out "left torque symbol" / "left torque", with Jump buttons (read-only)',
    ['Unicode Left Torque Symbol Check', 'Spelled Left Torque Symbol Check', 'LeftTorque Check'], runAuditLefttorque159),
  cmd('insert-explosion-safe-symbol', 'Insert Explosion Safe Symbol',
    'Insert \\Explosionsafe at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Explosionsafe Insert', 'Explosion Safe Symbol Insert', 'Explosionsafe Insert'], runInsertExplosionsafe159),
  cmd('cycle-explosion-safe-symbol-at-caret', 'Cycle Explosion Safe Symbol at Caret',
    'Cycle the explosion safe symbol at the caret between \\Explosionsafe and \\BSEFree (adds \\usepackage{amssymb} when needed)',
    ['Explosionsafe BSEFree Cycle', 'Explosion Safe Symbol Cycle', 'Explosionsafe Cycle'], runCycleExplosionsafe159),
  cmd('audit-explosion-safe-symbol-notation', 'Audit Explosion Safe Symbol Notation',
    'Check math for pasted Unicode ⚠, and spelled-out "explosion safe symbol" / "explosion safe", with Jump buttons (read-only)',
    ['Unicode Explosion Safe Symbol Check', 'Spelled Explosion Safe Symbol Check', 'Explosionsafe Check'], runAuditExplosionsafe159),
]);

export const methods = {};
