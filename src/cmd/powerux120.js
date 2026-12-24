// Power-user UI/UX wave 120 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Maltese cross symbol notation ergonomics (src/ui/maltese120.js)
// 2. Circled R symbol notation ergonomics (src/ui/circledr120.js)
// 3. Precedence approximation relation notation ergonomics (src/ui/precapprox120.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMaltese120Edits, cycleMaltese120Edits, openMaltese120Audit } from '../ui/maltese120.js';
import { insertCircledr120Edits, cycleCircledr120Edits, openCircledr120Audit } from '../ui/circledr120.js';
import { insertPrecapprox120Edits, cyclePrecapprox120Edits, openPrecapprox120Audit } from '../ui/precapprox120.js';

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





// ---- 1. Maltese Cross Symbol --------------------

function runInsertMaltese120(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMaltese120Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-maltese-cross-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\maltese' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMaltese120(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMaltese120Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a maltese cross symbol such as \\maltese or \\dag.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-maltese-cross-symbol-at-caret', res.pos)) return false;
  toast(app, 'Maltese Cross: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMaltese120(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMaltese120Audit(app, ctx.f);
}


// ---- 2. Circled R Symbol --------------------

function runInsertCircledr120(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCircledr120Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-circled-r-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\circledR' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCircledr120(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCircledr120Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a circled R symbol such as \\circledR or \\circledS.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-circled-r-symbol-at-caret', res.pos)) return false;
  toast(app, 'Circled R: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCircledr120(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCircledr120Audit(app, ctx.f);
}


// ---- 3. Precedence Approximation Relation --------------------

function runInsertPrecapprox120(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPrecapprox120Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-precedence-approximation-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\precapprox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePrecapprox120(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePrecapprox120Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a precedence approximation relation such as \\precapprox or \\prec.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-precedence-approximation-relation-at-caret', res.pos)) return false;
  toast(app, 'Precedence Approximation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPrecapprox120(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPrecapprox120Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-maltese-cross-symbol', 'Insert Maltese Cross Symbol',
    'Insert \\maltese at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Maltese Cross Insert', 'Maltese Insert', 'Cross Of Malta Insert'], runInsertMaltese120),
  cmd('cycle-maltese-cross-symbol-at-caret', 'Cycle Maltese Cross Symbol at Caret',
    'Cycle the maltese cross symbol at the caret between \\maltese and \\dag (adds \\usepackage{amssymb} when needed)',
    ['Maltese Dagger Cycle', 'Maltese Cross Cycle', 'Maltese Cross Dag Cycle'], runCycleMaltese120),
  cmd('audit-maltese-cross-symbol-notation', 'Audit Maltese Cross Symbol Notation',
    'Check math for pasted Unicode ✠, and spelled-out "maltese cross" / "maltese", with Jump buttons (read-only)',
    ['Unicode Maltese Cross Check', 'Spelled Maltese Cross Check', 'Maltese Check'], runAuditMaltese120),
  cmd('insert-circled-r-symbol', 'Insert Circled R Symbol',
    'Insert \\circledR at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Circled R Insert', 'Registered Trademark Insert', 'Circledr Insert'], runInsertCircledr120),
  cmd('cycle-circled-r-symbol-at-caret', 'Cycle Circled R Symbol at Caret',
    'Cycle the circled R symbol at the caret between \\circledR and \\circledS (adds \\usepackage{amssymb} when needed)',
    ['Circled R Circled S Cycle', 'Circled R Cycle', 'Registered Trademark Cycle'], runCycleCircledr120),
  cmd('audit-circled-r-symbol-notation', 'Audit Circled R Symbol Notation',
    'Check math for pasted Unicode ®, and spelled-out "circledR" / "registered trademark" / "circled r", with Jump buttons (read-only)',
    ['Unicode Circled R Check', 'Spelled Circled R Check', 'Registered Trademark Check'], runAuditCircledr120),
  cmd('insert-precedence-approximation-relation', 'Insert Precedence Approximation Relation',
    'Insert \\precapprox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Precapprox Insert', 'Precedence Approximation Insert', 'Prec Approx Insert'], runInsertPrecapprox120),
  cmd('cycle-precedence-approximation-relation-at-caret', 'Cycle Precedence Approximation Relation at Caret',
    'Cycle the precedence approximation relation at the caret between \\precapprox and \\prec (adds \\usepackage{amssymb} when needed)',
    ['Precapprox Prec Cycle', 'Precedence Approximation Cycle', 'Prec Approx Cycle'], runCyclePrecapprox120),
  cmd('audit-precedence-approximation-relation-notation', 'Audit Precedence Approximation Relation Notation',
    'Check math for pasted Unicode ≾, and spelled-out "precapprox" / "precedence approximation" / "prec approx", with Jump buttons (read-only)',
    ['Unicode Precedence Approximation Check', 'Spelled Precedence Approximation Check', 'Precapprox Check'], runAuditPrecapprox120),
]);

export const methods = {};
