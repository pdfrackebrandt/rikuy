// Power-user UI/UX wave 263 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym zero symbol notation ergonomics (src/ui/mvzero263.js)
// 2. marvosym one symbol notation ergonomics (src/ui/mvone263.js)
// 3. marvosym two symbol notation ergonomics (src/ui/mvtwo263.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMvzero263Edits, cycleMvzero263Edits, openMvzero263Audit } from '../ui/mvzero263.js';
import { insertMvone263Edits, cycleMvone263Edits, openMvone263Audit } from '../ui/mvone263.js';
import { insertMvtwo263Edits, cycleMvtwo263Edits, openMvtwo263Audit } from '../ui/mvtwo263.js';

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
















// ---- 1. Marvosym Zero Symbol --------------------

function runInsertMvzero263(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvzero263Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-zero-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVZero' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvzero263(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvzero263Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym zero symbol such as \\MVZero or \\MVOne.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-zero-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Zero Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvzero263(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvzero263Audit(app, ctx.f);
}


// ---- 2. Marvosym One Symbol --------------------

function runInsertMvone263(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvone263Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-one-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVOne' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvone263(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvone263Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym one symbol such as \\MVOne or \\MVTwo.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-one-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym One Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvone263(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvone263Audit(app, ctx.f);
}


// ---- 3. Marvosym Two Symbol --------------------

function runInsertMvtwo263(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvtwo263Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-two-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVTwo' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvtwo263(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvtwo263Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym two symbol such as \\MVTwo or \\MVThree.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-two-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Two Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvtwo263(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvtwo263Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-zero-symbol', 'Insert Marvosym Zero Symbol',
    'Insert \\MVZero at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVZero Insert', 'Marvosym Zero Symbol Insert', 'MVZero Insert'], runInsertMvzero263),
  cmd('cycle-marvosym-zero-symbol-at-caret', 'Cycle Marvosym Zero Symbol at Caret',
    'Cycle the marvosym zero symbol at the caret between \\MVZero and \\MVOne (adds \\usepackage{amssymb} when needed)',
    ['MVZero MVOne Cycle', 'Marvosym Zero Symbol Cycle', 'MVZero Cycle'], runCycleMvzero263),
  cmd('audit-marvosym-zero-symbol-notation', 'Audit Marvosym Zero Symbol Notation',
    'Check math for pasted Unicode 0, and spelled-out "marvosym zero symbol" / "marvosym zero", with Jump buttons (read-only)',
    ['Unicode Marvosym Zero Symbol Check', 'Spelled Marvosym Zero Symbol Check', 'MVZero Check'], runAuditMvzero263),
  cmd('insert-marvosym-one-symbol', 'Insert Marvosym One Symbol',
    'Insert \\MVOne at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVOne Insert', 'Marvosym One Symbol Insert', 'MVOne Insert'], runInsertMvone263),
  cmd('cycle-marvosym-one-symbol-at-caret', 'Cycle Marvosym One Symbol at Caret',
    'Cycle the marvosym one symbol at the caret between \\MVOne and \\MVTwo (adds \\usepackage{amssymb} when needed)',
    ['MVOne MVTwo Cycle', 'Marvosym One Symbol Cycle', 'MVOne Cycle'], runCycleMvone263),
  cmd('audit-marvosym-one-symbol-notation', 'Audit Marvosym One Symbol Notation',
    'Check math for pasted Unicode 1, and spelled-out "marvosym one symbol" / "marvosym one", with Jump buttons (read-only)',
    ['Unicode Marvosym One Symbol Check', 'Spelled Marvosym One Symbol Check', 'MVOne Check'], runAuditMvone263),
  cmd('insert-marvosym-two-symbol', 'Insert Marvosym Two Symbol',
    'Insert \\MVTwo at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVTwo Insert', 'Marvosym Two Symbol Insert', 'MVTwo Insert'], runInsertMvtwo263),
  cmd('cycle-marvosym-two-symbol-at-caret', 'Cycle Marvosym Two Symbol at Caret',
    'Cycle the marvosym two symbol at the caret between \\MVTwo and \\MVThree (adds \\usepackage{amssymb} when needed)',
    ['MVTwo MVThree Cycle', 'Marvosym Two Symbol Cycle', 'MVTwo Cycle'], runCycleMvtwo263),
  cmd('audit-marvosym-two-symbol-notation', 'Audit Marvosym Two Symbol Notation',
    'Check math for pasted Unicode 2, and spelled-out "marvosym two symbol" / "marvosym two", with Jump buttons (read-only)',
    ['Unicode Marvosym Two Symbol Check', 'Spelled Marvosym Two Symbol Check', 'MVTwo Check'], runAuditMvtwo263),
]);

export const methods = {};
