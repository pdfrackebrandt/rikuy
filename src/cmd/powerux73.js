// Power-user UI/UX wave 73 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Inequality notation ergonomics (src/ui/ineq73.js)
// 2. Infinity notation ergonomics (src/ui/infty73.js)
// 3. Underbrace & overbrace annotation ergonomics (src/ui/brace73.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLeqEdits, cycleIneqEdits, openIneqAudit } from '../ui/ineq73.js';
import { insertInftyEdits, toggleInftySignEdits, openInftyAudit } from '../ui/infty73.js';
import { insertUnderbraceEdits, toggleBraceEdits, openBraceAudit } from '../ui/brace73.js';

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

// ---- 1. Inequality notation ----------------------------------------------------------------------

function runInsertLeq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLeqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-less-or-equal', null, res.sel)) return false;
  toast(app, 'Inserted \\leq.');
  return true;
}

function runCycleIneq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleIneqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an inequality such as \\leq, \\geqslant or \\neq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-inequality-sign-at-caret', res.pos)) return false;
  toast(app, 'Inequality sign: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditIneq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openIneqAudit(app, ctx.f);
}

// ---- 2. Infinity notation ------------------------------------------------------------------------

function runInsertInfty(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertInftyEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-infinity', null, res.sel)) return false;
  toast(app, 'Inserted \\infty.');
  return true;
}

function runToggleInfty(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = toggleInftySignEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on \\infty.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'toggle-sign-of-infinity-at-caret', res.pos)) return false;
  toast(app, 'Infinity: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditInfty(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openInftyAudit(app, ctx.f);
}

// ---- 3. Underbrace & overbrace annotations -------------------------------------------------------

function runInsertUnderbrace(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertUnderbraceEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-underbrace', null, res.sel)) return false;
  toast(app, 'Inserted \\underbrace{' + res.inner + '}_{\\text{label}}.');
  return true;
}

function runToggleBrace(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = toggleBraceEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an \\underbrace or \\overbrace annotation.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'toggle-underbrace-overbrace-at-caret', res.pos)) return false;
  toast(app, 'Brace annotation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditBrace(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBraceAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-less-or-equal', 'Insert Less-or-Equal',
    'Insert \\leq at the caret (replacing the selection; in $...$ outside math)',
    ['Leq Insert', 'Less Than or Equal Insert', 'Inequality Sign Insert'], runInsertLeq),
  cmd('cycle-inequality-sign-at-caret', 'Cycle Inequality Sign at Caret',
    'Cycle the inequality at the caret through \\leq, \\leqslant, \\geq, \\geqslant and \\neq (\\le and \\ge join their family)',
    ['Leq Geq Neq Cycle', 'Slanted Inequality Cycle', 'Less Greater Equal Cycle'], runCycleIneq),
  cmd('audit-inequality-notation', 'Audit Inequality Notation',
    'Check math for ASCII "<=" / ">=" / "!=" relations, mixed \\leq / \\leqslant and \\geq / \\geqslant styles, and mixed \\leq / \\le spellings, with Jump buttons (read-only)',
    ['ASCII Inequality Check', 'Leqslant Style Check', 'Le vs Leq Spelling Audit'], runAuditIneq),
  cmd('insert-infinity', 'Insert Infinity',
    'Insert \\infty at the caret (replacing the selection; in $...$ outside math)',
    ['Infty Insert', 'Infinity Symbol Insert', 'Infinite Insert'], runInsertInfty),
  cmd('toggle-sign-of-infinity-at-caret', 'Toggle Sign of Infinity at Caret',
    'Cycle the \\infty at the caret through \\infty, -\\infty and +\\infty',
    ['Minus Infinity Toggle', 'Plus Infinity Toggle', 'Signed Infinity Cycle'], runToggleInfty),
  cmd('audit-infinity-notation', 'Audit Infinity Notation',
    'Check math for a spelled-out "infinity" or "infty", "oo" used for infinity, and an unbraced superscript such as ^n\\infty, with Jump buttons (read-only)',
    ['Spelled Infinity Check', 'oo for Infinity Check', 'Infinity Superscript Audit'], runAuditInfty),
  cmd('insert-underbrace', 'Insert Underbrace',
    'Insert \\underbrace{x}_{\\text{label}} at the caret (the selection becomes the braced content; in $...$ outside math), with the content selected',
    ['Underbrace Annotation Insert', 'Brace Below with Label', 'Labelled Underbrace'], runInsertUnderbrace),
  cmd('toggle-underbrace-overbrace-at-caret', 'Toggle Underbrace / Overbrace at Caret',
    'Switch the \\underbrace at the caret to \\overbrace (moving its label below to above) or the \\overbrace to \\underbrace',
    ['Underbrace to Overbrace', 'Flip Brace Annotation', 'Brace Above Below Toggle'], runToggleBrace),
  cmd('audit-brace-annotations', 'Audit Brace Annotations',
    'Check \\underbrace and \\overbrace annotations for a missing label, a label on the wrong side (\\underbrace^{...}, \\overbrace_{...}), and empty braced content, with Jump buttons (read-only)',
    ['Underbrace Label Check', 'Overbrace Label Side Check', 'Brace Annotation Audit'], runAuditBrace),
]);

export const methods = {};
