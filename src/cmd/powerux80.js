// Power-user UI/UX wave 80 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Angle notation ergonomics (src/ui/angle80.js)
// 2. Turnstile (provability) relation ergonomics (src/ui/turnstile80.js)
// 3. Dagger (footnote-mark) symbol ergonomics (src/ui/dagger80.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertAngleEdits, cycleAngleEdits, openAngleAudit } from '../ui/angle80.js';
import { insertTurnstileEdits, cycleTurnstileEdits, openTurnstileAudit } from '../ui/turnstile80.js';
import { insertDaggerEdits, cycleDaggerEdits, openDaggerAudit } from '../ui/dagger80.js';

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

// ---- 1. Angle notation ---------------------------------------------------------------------------

function runInsertAngle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAngleEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-angle', null, res.sel)) return false;
  toast(app, 'Inserted \\angle.');
  return true;
}

function runCycleAngle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAngleEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an angle symbol such as \\angle, \\measuredangle or \\sphericalangle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-angle-at-caret', res.pos)) return false;
  toast(app, 'Angle: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAngle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAngleAudit(app, ctx.f);
}

// ---- 2. Turnstile relation -----------------------------------------------------------------------

function runInsertTurnstile(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTurnstileEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-turnstile', null, res.sel)) return false;
  toast(app, 'Inserted \\vdash.');
  return true;
}

function runCycleTurnstile(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTurnstileEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a turnstile relation such as \\vdash, \\dashv or \\models.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-turnstile-at-caret', res.pos)) return false;
  toast(app, 'Turnstile: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditTurnstile(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTurnstileAudit(app, ctx.f);
}

// ---- 3. Dagger symbol ----------------------------------------------------------------------------

function runInsertDagger(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDaggerEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-dagger', null, res.sel)) return false;
  toast(app, 'Inserted \\dagger.');
  return true;
}

function runCycleDagger(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDaggerEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a dagger symbol such as \\dagger, \\ddagger, \\dag or \\ddag.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-dagger-at-caret', res.pos)) return false;
  toast(app, 'Dagger: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditDagger(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDaggerAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-angle', 'Insert Angle',
    'Insert \\angle at the caret (replacing the selection; in $...$ outside math)',
    ['Angle Symbol Insert', 'Angle Sign Insert', 'Geometric Angle Insert'], runInsertAngle),
  cmd('cycle-angle-at-caret', 'Cycle Angle Symbol at Caret',
    'Cycle the angle symbol at the caret through \\angle, \\measuredangle and \\sphericalangle (adds \\usepackage{amssymb} when needed)',
    ['Angle Measuredangle Sphericalangle Cycle', 'Angle Symbol Cycle', 'Measured Angle Toggle'], runCycleAngle),
  cmd('audit-angle-notation', 'Audit Angle Notation',
    'Check math for ASCII "/_" / "<)" used as an angle, pasted Unicode ∠ ∡ ∢, and spelled-out "angle" / "measuredangle" / "sphericalangle", with Jump buttons (read-only)',
    ['ASCII Angle Check', 'Unicode Angle Check', 'Spelled Angle Check'], runAuditAngle),
  cmd('insert-turnstile', 'Insert Turnstile',
    'Insert \\vdash at the caret (replacing the selection; in $...$ outside math)',
    ['Vdash Insert', 'Provability Relation Insert', 'Entailment Symbol Insert'], runInsertTurnstile),
  cmd('cycle-turnstile-at-caret', 'Cycle Turnstile Relation at Caret',
    'Cycle the turnstile relation at the caret through \\vdash, \\dashv and \\models',
    ['Vdash Dashv Models Cycle', 'Turnstile Cycle', 'Provability Relation Cycle'], runCycleTurnstile),
  cmd('audit-turnstile-notation', 'Audit Turnstile Notation',
    'Check math for ASCII "|-" / "-|" / "|=" used as a turnstile, pasted Unicode ⊢ ⊣ ⊨, and spelled-out "vdash" / "dashv" / "models", with Jump buttons (read-only)',
    ['ASCII Turnstile Check', 'Unicode Turnstile Check', 'Spelled Vdash Check'], runAuditTurnstile),
  cmd('insert-dagger', 'Insert Dagger',
    'Insert \\dagger at the caret (replacing the selection; in $...$ outside math)',
    ['Dagger Symbol Insert', 'Footnote Mark Insert', 'Obelisk Insert'], runInsertDagger),
  cmd('cycle-dagger-at-caret', 'Cycle Dagger Symbol at Caret',
    'Switch the dagger symbol at the caret between \\dagger and \\ddagger (the short \\dag / \\ddag spellings keep their form)',
    ['Dagger Daggerdbl Switch', 'Dagger Symbol Cycle', 'Single Double Dagger Toggle'], runCycleDagger),
  cmd('audit-dagger-notation', 'Audit Dagger Notation',
    'Check math for a raised ASCII "+" / "++" used as a dagger mark, pasted Unicode † ‡, and spelled-out "dagger" / "ddagger" / "dag" / "ddag", with Jump buttons (read-only)',
    ['Raised Plus Dagger Check', 'Unicode Dagger Check', 'Spelled Dagger Check'], runAuditDagger),
]);

export const methods = {};
