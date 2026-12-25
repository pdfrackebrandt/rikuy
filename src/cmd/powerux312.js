// Power-user UI/UX wave 312 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. esint land down int symbol notation ergonomics (src/ui/esintlanddownint312.js)
// 2. esint land up int symbol notation ergonomics (src/ui/esintlandupint312.js)
// 3. esint square double int symbol notation ergonomics (src/ui/esintsqiint312.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertesintlanddownint312Edits, cycleesintlanddownint312Edits, openesintlanddownint312Audit } from '../ui/esintlanddownint312.js';
import { insertesintlandupint312Edits, cycleesintlandupint312Edits, openesintlandupint312Audit } from '../ui/esintlandupint312.js';
import { insertEsintsqiint312Edits, cycleEsintsqiint312Edits, openEsintsqiint312Audit } from '../ui/esintsqiint312.js';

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
















// ---- 1. Esint Land Down Int Symbol --------------------

function runInsertesintlanddownint312(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertesintlanddownint312Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-esint-land-down-int-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\landdownint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleesintlanddownint312(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleesintlanddownint312Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a esint land down int symbol such as \\landdownint or \\landupint.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-esint-land-down-int-symbol-at-caret', res.pos)) return false;
  toast(app, 'Esint Land Down Int Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditesintlanddownint312(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openesintlanddownint312Audit(app, ctx.f);
}


// ---- 2. Esint Land Up Int Symbol --------------------

function runInsertesintlandupint312(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertesintlandupint312Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-esint-land-up-int-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\landupint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleesintlandupint312(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleesintlandupint312Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a esint land up int symbol such as \\landupint or \\landdownint.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-esint-land-up-int-symbol-at-caret', res.pos)) return false;
  toast(app, 'Esint Land Up Int Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditesintlandupint312(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openesintlandupint312Audit(app, ctx.f);
}


// ---- 3. Esint Square Double Int Symbol --------------------

function runInsertEsintsqiint312(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEsintsqiint312Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-esint-square-double-int-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\sqiint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEsintsqiint312(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEsintsqiint312Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a esint square double int symbol such as \\sqiint or \\sqint.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-esint-square-double-int-symbol-at-caret', res.pos)) return false;
  toast(app, 'Esint Square Double Int Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEsintsqiint312(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEsintsqiint312Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-esint-land-down-int-symbol', 'Insert Esint Land Down Int Symbol',
    'Insert \\landdownint at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['landdownint Insert', 'Esint Land Down Int Symbol Insert', 'landdownint Insert'], runInsertesintlanddownint312),
  cmd('cycle-esint-land-down-int-symbol-at-caret', 'Cycle Esint Land Down Int Symbol at Caret',
    'Cycle the esint land down int symbol at the caret between \\landdownint and \\landupint (adds \\usepackage{amssymb} when needed)',
    ['landdownint landupint Cycle', 'Esint Land Down Int Symbol Cycle', 'landdownint Cycle'], runCycleesintlanddownint312),
  cmd('audit-esint-land-down-int-symbol-notation', 'Audit Esint Land Down Int Symbol Notation',
    'Check math for pasted Unicode ∫, and spelled-out "esint land down int symbol" / "esint land down int", with Jump buttons (read-only)',
    ['Unicode Esint Land Down Int Symbol Check', 'Spelled Esint Land Down Int Symbol Check', 'landdownint Check'], runAuditesintlanddownint312),
  cmd('insert-esint-land-up-int-symbol', 'Insert Esint Land Up Int Symbol',
    'Insert \\landupint at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['landupint Insert', 'Esint Land Up Int Symbol Insert', 'landupint Insert'], runInsertesintlandupint312),
  cmd('cycle-esint-land-up-int-symbol-at-caret', 'Cycle Esint Land Up Int Symbol at Caret',
    'Cycle the esint land up int symbol at the caret between \\landupint and \\landdownint (adds \\usepackage{amssymb} when needed)',
    ['landupint landdownint Cycle', 'Esint Land Up Int Symbol Cycle', 'landupint Cycle'], runCycleesintlandupint312),
  cmd('audit-esint-land-up-int-symbol-notation', 'Audit Esint Land Up Int Symbol Notation',
    'Check math for pasted Unicode ∫, and spelled-out "esint land up int symbol" / "esint land up int", with Jump buttons (read-only)',
    ['Unicode Esint Land Up Int Symbol Check', 'Spelled Esint Land Up Int Symbol Check', 'landupint Check'], runAuditesintlandupint312),
  cmd('insert-esint-square-double-int-symbol', 'Insert Esint Square Double Int Symbol',
    'Insert \\sqiint at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['sqiint Insert', 'Esint Square Double Int Symbol Insert', 'sqiint Insert'], runInsertEsintsqiint312),
  cmd('cycle-esint-square-double-int-symbol-at-caret', 'Cycle Esint Square Double Int Symbol at Caret',
    'Cycle the esint square double int symbol at the caret between \\sqiint and \\sqint (adds \\usepackage{amssymb} when needed)',
    ['sqiint sqint Cycle', 'Esint Square Double Int Symbol Cycle', 'sqiint Cycle'], runCycleEsintsqiint312),
  cmd('audit-esint-square-double-int-symbol-notation', 'Audit Esint Square Double Int Symbol Notation',
    'Check math for pasted Unicode ∬, and spelled-out "esint square double int symbol" / "esint square double int", with Jump buttons (read-only)',
    ['Unicode Esint Square Double Int Symbol Check', 'Spelled Esint Square Double Int Symbol Check', 'sqiint Check'], runAuditEsintsqiint312),
]);

export const methods = {};
