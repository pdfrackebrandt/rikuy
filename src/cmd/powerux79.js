// Power-user UI/UX wave 79 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Logical negation notation ergonomics (src/ui/neg79.js)
// 2. Existence quantifier notation ergonomics (src/ui/exists79.js)
// 3. Vertical arrow notation ergonomics (src/ui/varrow79.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNegationEdits, cycleNegationEdits, openNegationAudit } from '../ui/neg79.js';
import { insertExistsEdits, cycleExistsEdits, openExistsAudit } from '../ui/exists79.js';
import { insertVarrowEdits, cycleVarrowEdits, openVarrowAudit } from '../ui/varrow79.js';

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

// ---- 1. Logical negation notation ----------------------------------------------------------------

function runInsertNegation(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNegationEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-negation', null, res.sel)) return false;
  toast(app, 'Inserted \\neg.');
  return true;
}

function runCycleNegation(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNegationEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negation symbol such as \\neg or \\lnot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-negation-at-caret', res.pos)) return false;
  toast(app, 'Negation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditNegation(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNegationAudit(app, ctx.f);
}

// ---- 2. Existence quantifier notation ------------------------------------------------------------

function runInsertExists(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertExistsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-exists', null, res.sel)) return false;
  toast(app, 'Inserted \\exists.');
  return true;
}

function runCycleExists(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleExistsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an existence quantifier such as \\exists or \\nexists.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-existence-quantifier-at-caret', res.pos)) return false;
  toast(app, 'Existence quantifier: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditExists(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openExistsAudit(app, ctx.f);
}

// ---- 3. Vertical arrow notation ------------------------------------------------------------------

function runInsertVarrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVarrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-uparrow', null, res.sel)) return false;
  toast(app, 'Inserted \\uparrow.');
  return true;
}

function runCycleVarrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVarrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a vertical arrow such as \\uparrow, \\downarrow or \\updownarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-vertical-arrow-at-caret', res.pos)) return false;
  toast(app, 'Vertical arrow: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditVarrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVarrowAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-negation', 'Insert Negation',
    'Insert \\neg at the caret (replacing the selection; in $...$ outside math)',
    ['Neg Symbol Insert', 'Logical Not Insert', 'Negation Sign Insert'], runInsertNegation),
  cmd('cycle-negation-at-caret', 'Cycle Negation at Caret',
    'Switch the negation symbol at the caret between \\neg and \\lnot',
    ['Neg Lnot Switch', 'Negation Style Cycle', 'Logical Not Toggle'], runCycleNegation),
  cmd('audit-negation-notation', 'Audit Negation Notation',
    'Check math for a tilde "~" or "\\sim" used as negation, pasted Unicode ¬, and spelled-out "neg" / "lnot" / "negation", with Jump buttons (read-only)',
    ['Tilde Negation Check', 'Unicode Negation Check', 'Spelled Negation Check'], runAuditNegation),
  cmd('insert-exists', 'Insert Exists',
    'Insert \\exists at the caret (replacing the selection; in $...$ outside math)',
    ['Exists Symbol Insert', 'Existence Quantifier Insert', 'There Exists Insert'], runInsertExists),
  cmd('cycle-existence-quantifier-at-caret', 'Cycle Existence Quantifier at Caret',
    'Switch the existence quantifier at the caret between \\exists and \\nexists',
    ['Exists Nexists Switch', 'Existence Quantifier Cycle', 'There Exists Toggle'], runCycleExists),
  cmd('audit-existence-quantifier-notation', 'Audit Existence Quantifier Notation',
    'Check math for ASCII "E!" / "!E" / "~E" used as an existence quantifier, pasted Unicode ∃ ∄, and spelled-out "exists" / "nexists", with Jump buttons (read-only)',
    ['ASCII Exists Check', 'Unicode Exists Check', 'Spelled Exists Check'], runAuditExists),
  cmd('insert-uparrow', 'Insert Up Arrow',
    'Insert \\uparrow at the caret (replacing the selection; in $...$ outside math)',
    ['Uparrow Insert', 'Vertical Arrow Insert', 'Increase Arrow Insert'], runInsertVarrow),
  cmd('cycle-vertical-arrow-at-caret', 'Cycle Vertical Arrow at Caret',
    'Cycle the vertical arrow at the caret through \\uparrow, \\downarrow and \\updownarrow (sized and double forms keep their style)',
    ['Uparrow Downarrow Updownarrow Cycle', 'Vertical Arrow Cycle', 'Increase Decrease Arrow Cycle'], runCycleVarrow),
  cmd('audit-vertical-arrow-notation', 'Audit Vertical Arrow Notation',
    'Check math for ASCII "^" / "^^" used as a vertical arrow, pasted Unicode ↑ ↓ ↕, and spelled-out "uparrow" / "downarrow" / "updownarrow", with Jump buttons (read-only)',
    ['ASCII Caret Arrow Check', 'Unicode Vertical Arrow Check', 'Spelled Uparrow Check'], runAuditVarrow),
]);

export const methods = {};
