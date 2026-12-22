// Power-user UI/UX wave 78 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Empty set notation ergonomics (src/ui/empty78.js)
// 2. Therefore & because notation ergonomics (src/ui/therefore78.js)
// 3. Precedence (partial-order) relation ergonomics (src/ui/prec78.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertEmptysetEdits, cycleEmptySetEdits, openEmptySetAudit } from '../ui/empty78.js';
import { insertThereforeEdits, cycleThereforeEdits, openThereforeAudit } from '../ui/therefore78.js';
import { insertPrecEdits, cyclePrecEdits, openPrecAudit } from '../ui/prec78.js';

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

// ---- 1. Empty set notation -----------------------------------------------------------------------

function runInsertEmptyset(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEmptysetEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-empty-set', null, res.sel)) return false;
  toast(app, 'Inserted \\emptyset.');
  return true;
}

function runCycleEmptySet(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEmptySetEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an empty set symbol such as \\emptyset or \\varnothing.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-empty-set-at-caret', res.pos)) return false;
  toast(app, 'Empty set: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditEmptySet(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEmptySetAudit(app, ctx.f);
}

// ---- 2. Therefore & because notation -------------------------------------------------------------

function runInsertTherefore(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertThereforeEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-therefore', null, res.sel)) return false;
  toast(app, 'Inserted \\therefore.');
  return true;
}

function runCycleTherefore(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleThereforeEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on \\therefore or \\because.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-therefore-because-at-caret', res.pos)) return false;
  toast(app, 'Therefore / because: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditTherefore(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openThereforeAudit(app, ctx.f);
}

// ---- 3. Precedence (partial-order) relation ------------------------------------------------------

function runInsertPrec(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPrecEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-precedes', null, res.sel)) return false;
  toast(app, 'Inserted \\prec.');
  return true;
}

function runCyclePrec(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePrecEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a precedence relation such as \\prec, \\preceq, \\succ or \\succeq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-precedence-relation-at-caret', res.pos)) return false;
  toast(app, 'Precedence relation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditPrec(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPrecAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-empty-set', 'Insert Empty Set',
    'Insert \\emptyset at the caret (replacing the selection; in $...$ outside math)',
    ['Emptyset Insert', 'Null Set Symbol Insert', 'Empty Set Symbol Insert'], runInsertEmptyset),
  cmd('cycle-empty-set-at-caret', 'Cycle Empty Set at Caret',
    'Switch the empty set symbol at the caret between \\emptyset and \\varnothing',
    ['Emptyset Varnothing Switch', 'Empty Set Style Cycle', 'Slashed Empty Set Toggle'], runCycleEmptySet),
  cmd('audit-empty-set-notation', 'Audit Empty Set Notation',
    'Check math for literal "\\{\\}" used as the empty set, pasted Unicode ∅, and spelled-out "emptyset" / "varnothing" / "empty set", with Jump buttons (read-only)',
    ['Literal Braces Empty Set Check', 'Unicode Empty Set Check', 'Spelled Emptyset Check'], runAuditEmptySet),
  cmd('insert-therefore', 'Insert Therefore',
    'Insert \\therefore at the caret (replacing the selection; in $...$ outside math)',
    ['Therefore Symbol Insert', 'Hence Sign Insert', 'Three Dot Therefore Insert'], runInsertTherefore),
  cmd('cycle-therefore-because-at-caret', 'Cycle Therefore / Because at Caret',
    'Switch the sign at the caret between \\therefore and \\because',
    ['Therefore Because Switch', 'Hence Since Sign Cycle', 'Therefore Because Toggle'], runCycleTherefore),
  cmd('audit-therefore-because-notation', 'Audit Therefore & Because Notation',
    'Check math for ASCII ".:" / ":." used as therefore / because, pasted Unicode ∴ ∵, and spelled-out "therefore" / "because", with Jump buttons (read-only)',
    ['ASCII Dot Colon Therefore Check', 'Unicode Therefore Check', 'Spelled Therefore Because Check'], runAuditTherefore),
  cmd('insert-precedes', 'Insert Precedes',
    'Insert \\prec at the caret (replacing the selection; in $...$ outside math)',
    ['Prec Insert', 'Precedes Relation Insert', 'Partial Order Precedes Insert'], runInsertPrec),
  cmd('cycle-precedence-relation-at-caret', 'Cycle Precedence Relation at Caret',
    'Cycle the precedence relation at the caret through \\prec, \\preceq, \\succ and \\succeq',
    ['Prec Preceq Succ Succeq Cycle', 'Precedes Succeeds Cycle', 'Partial Order Relation Cycle'], runCyclePrec),
  cmd('audit-precedence-relation-notation', 'Audit Precedence Relation Notation',
    'Check math for ASCII "<~" / ">~" used as precedes / succeeds, pasted Unicode ≺ ≼ ≻ ≽, and spelled-out "prec" / "preceq" / "succ" / "succeq", with Jump buttons (read-only)',
    ['ASCII Precedes Check', 'Unicode Precedence Check', 'Spelled Prec Succ Check'], runAuditPrec),
]);

export const methods = {};
