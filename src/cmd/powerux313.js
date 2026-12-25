// Power-user UI/UX wave 313 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. esint square int symbol notation ergonomics (src/ui/esintsqint313.js)
// 2. esint var oint clockwise symbol notation ergonomics (src/ui/esintvarointclockwise313.js)
// 3. esint var oint counterclockwise symbol notation ergonomics (src/ui/esintvarointctrclockwise313.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertesintsqint313Edits, cycleesintsqint313Edits, openesintsqint313Audit } from '../ui/esintsqint313.js';
import { insertesintvarointclockwise313Edits, cycleesintvarointclockwise313Edits, openesintvarointclockwise313Audit } from '../ui/esintvarointclockwise313.js';
import { insertEsintvarointctrclockwise313Edits, cycleEsintvarointctrclockwise313Edits, openEsintvarointctrclockwise313Audit } from '../ui/esintvarointctrclockwise313.js';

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
















// ---- 1. Esint Square Int Symbol --------------------

function runInsertesintsqint313(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertesintsqint313Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-esint-square-int-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\sqint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleesintsqint313(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleesintsqint313Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a esint square int symbol such as \\sqint or \\sqiint.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-esint-square-int-symbol-at-caret', res.pos)) return false;
  toast(app, 'Esint Square Int Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditesintsqint313(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openesintsqint313Audit(app, ctx.f);
}


// ---- 2. Esint Var Oint Clockwise Symbol --------------------

function runInsertesintvarointclockwise313(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertesintvarointclockwise313Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-esint-var-oint-clockwise-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varointclockwise' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleesintvarointclockwise313(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleesintvarointclockwise313Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a esint var oint clockwise symbol such as \\varointclockwise or \\varointctrclockwise.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-esint-var-oint-clockwise-symbol-at-caret', res.pos)) return false;
  toast(app, 'Esint Var Oint Clockwise Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditesintvarointclockwise313(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openesintvarointclockwise313Audit(app, ctx.f);
}


// ---- 3. Esint Var Oint Counterclockwise Symbol --------------------

function runInsertEsintvarointctrclockwise313(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEsintvarointctrclockwise313Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-esint-var-oint-counterclockwise-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varointctrclockwise' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEsintvarointctrclockwise313(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEsintvarointctrclockwise313Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a esint var oint counterclockwise symbol such as \\varointctrclockwise or \\varointclockwise.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-esint-var-oint-counterclockwise-symbol-at-caret', res.pos)) return false;
  toast(app, 'Esint Var Oint Counterclockwise Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEsintvarointctrclockwise313(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEsintvarointctrclockwise313Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-esint-square-int-symbol', 'Insert Esint Square Int Symbol',
    'Insert \\sqint at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['sqint Insert', 'Esint Square Int Symbol Insert', 'sqint Insert'], runInsertesintsqint313),
  cmd('cycle-esint-square-int-symbol-at-caret', 'Cycle Esint Square Int Symbol at Caret',
    'Cycle the esint square int symbol at the caret between \\sqint and \\sqiint (adds \\usepackage{amssymb} when needed)',
    ['sqint sqiint Cycle', 'Esint Square Int Symbol Cycle', 'sqint Cycle'], runCycleesintsqint313),
  cmd('audit-esint-square-int-symbol-notation', 'Audit Esint Square Int Symbol Notation',
    'Check math for pasted Unicode ∫, and spelled-out "esint square int symbol" / "esint square int", with Jump buttons (read-only)',
    ['Unicode Esint Square Int Symbol Check', 'Spelled Esint Square Int Symbol Check', 'sqint Check'], runAuditesintsqint313),
  cmd('insert-esint-var-oint-clockwise-symbol', 'Insert Esint Var Oint Clockwise Symbol',
    'Insert \\varointclockwise at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varointclockwise Insert', 'Esint Var Oint Clockwise Symbol Insert', 'varointclockwise Insert'], runInsertesintvarointclockwise313),
  cmd('cycle-esint-var-oint-clockwise-symbol-at-caret', 'Cycle Esint Var Oint Clockwise Symbol at Caret',
    'Cycle the esint var oint clockwise symbol at the caret between \\varointclockwise and \\varointctrclockwise (adds \\usepackage{amssymb} when needed)',
    ['varointclockwise varointctrclockwise Cycle', 'Esint Var Oint Clockwise Symbol Cycle', 'varointclockwise Cycle'], runCycleesintvarointclockwise313),
  cmd('audit-esint-var-oint-clockwise-symbol-notation', 'Audit Esint Var Oint Clockwise Symbol Notation',
    'Check math for pasted Unicode ∲, and spelled-out "esint var oint clockwise symbol" / "esint var oint clockwise", with Jump buttons (read-only)',
    ['Unicode Esint Var Oint Clockwise Symbol Check', 'Spelled Esint Var Oint Clockwise Symbol Check', 'varointclockwise Check'], runAuditesintvarointclockwise313),
  cmd('insert-esint-var-oint-counterclockwise-symbol', 'Insert Esint Var Oint Counterclockwise Symbol',
    'Insert \\varointctrclockwise at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varointctrclockwise Insert', 'Esint Var Oint Counterclockwise Symbol Insert', 'varointctrclockwise Insert'], runInsertEsintvarointctrclockwise313),
  cmd('cycle-esint-var-oint-counterclockwise-symbol-at-caret', 'Cycle Esint Var Oint Counterclockwise Symbol at Caret',
    'Cycle the esint var oint counterclockwise symbol at the caret between \\varointctrclockwise and \\varointclockwise (adds \\usepackage{amssymb} when needed)',
    ['varointctrclockwise varointclockwise Cycle', 'Esint Var Oint Counterclockwise Symbol Cycle', 'varointctrclockwise Cycle'], runCycleEsintvarointctrclockwise313),
  cmd('audit-esint-var-oint-counterclockwise-symbol-notation', 'Audit Esint Var Oint Counterclockwise Symbol Notation',
    'Check math for pasted Unicode ∳, and spelled-out "esint var oint counterclockwise symbol" / "esint var oint counterclockwise", with Jump buttons (read-only)',
    ['Unicode Esint Var Oint Counterclockwise Symbol Check', 'Spelled Esint Var Oint Counterclockwise Symbol Check', 'varointctrclockwise Check'], runAuditEsintvarointctrclockwise313),
]);

export const methods = {};
