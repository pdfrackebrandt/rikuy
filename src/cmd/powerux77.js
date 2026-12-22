// Power-user UI/UX wave 77 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Circled & direct-sum operator notation ergonomics (src/ui/circled77.js)
// 2. Definition & assignment relation notation ergonomics (src/ui/defrel77.js)
// 3. Logical conjunction & disjunction notation ergonomics (src/ui/logical77.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertOplusEdits, cycleCircledEdits, openCircledAudit } from '../ui/circled77.js';
import { insertColoneqqEdits, cycleDefRelEdits, openDefRelAudit } from '../ui/defrel77.js';
import { insertWedgeEdits, cycleLogicalEdits, openLogicalAudit } from '../ui/logical77.js';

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

// ---- 1. Circled & direct-sum operator notation ---------------------------------------------------

function runInsertOplus(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertOplusEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-direct-sum', null, res.sel)) return false;
  toast(app, 'Inserted \\oplus.');
  return true;
}

function runCycleCircled(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCircledEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a circled operator such as \\oplus, \\otimes or \\odot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-circled-operator-at-caret', res.pos)) return false;
  toast(app, 'Circled operator: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditCircled(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCircledAudit(app, ctx.f);
}

// ---- 2. Definition & assignment relation notation ------------------------------------------------

function runInsertColoneqq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertColoneqqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-defined-as', null, res.sel)) return false;
  toast(app, 'Inserted \\coloneqq.');
  return true;
}

function runCycleDefRel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDefRelEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a definition relation such as \\coloneqq, \\triangleq or :=.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-definition-relation-at-caret', res.pos)) return false;
  toast(app, 'Definition relation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditDefRel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDefRelAudit(app, ctx.f);
}

// ---- 3. Logical conjunction & disjunction notation -----------------------------------------------

function runInsertWedge(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWedgeEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-logical-and', null, res.sel)) return false;
  toast(app, 'Inserted \\wedge.');
  return true;
}

function runCycleLogical(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLogicalEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a logical connective such as \\wedge, \\land, \\vee or \\lor.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-logical-connective-at-caret', res.pos)) return false;
  toast(app, 'Logical connective: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditLogical(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLogicalAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-direct-sum', 'Insert Direct Sum',
    'Insert \\oplus at the caret (replacing the selection; in $...$ outside math)',
    ['Oplus Insert', 'Circled Plus Insert', 'Direct Sum Operator Insert'], runInsertOplus),
  cmd('cycle-circled-operator-at-caret', 'Cycle Circled Operator at Caret',
    'Cycle the circled operator at the caret through \\oplus, \\otimes, \\ominus, \\odot and \\oslash',
    ['Oplus Otimes Cycle', 'Direct Sum Tensor Product Cycle', 'Circled Plus Times Cycle'], runCycleCircled),
  cmd('audit-circled-operator-notation', 'Audit Circled Operator Notation',
    'Check math for ASCII "(+)" / "(x)" used as circled operators, pasted Unicode ⊕ ⊗ ⊖ ⊙ ⊘, and spelled-out "oplus" / "otimes" / "direct sum" / "tensor product", with Jump buttons (read-only)',
    ['ASCII Circled Plus Check', 'Unicode Direct Sum Check', 'Spelled Tensor Product Check'], runAuditCircled),
  cmd('insert-defined-as', 'Insert Defined-As',
    'Insert \\coloneqq at the caret (replacing the selection; in $...$ outside math)',
    ['Coloneqq Insert', 'Colon Equals Insert', 'Definition Sign Insert'], runInsertColoneqq),
  cmd('cycle-definition-relation-at-caret', 'Cycle Definition Relation at Caret',
    'Cycle the definition relation at the caret through \\coloneqq, \\triangleq, \\eqqcolon and :=',
    ['Coloneqq Triangleq Cycle', 'Defined As Cycle', 'Colon Equals Cycle'], runCycleDefRel),
  cmd('audit-definition-relation-notation', 'Audit Definition Relation Notation',
    'Check math for ASCII ":=" / "=:" definitions, pasted Unicode ≔ ≜ ≕, and spelled-out "coloneqq" / "triangleq" / "eqqcolon", with Jump buttons (read-only)',
    ['ASCII Colon Equals Check', 'Unicode Defined As Check', 'Spelled Coloneqq Check'], runAuditDefRel),
  cmd('insert-logical-and', 'Insert Logical And',
    'Insert \\wedge at the caret (replacing the selection; in $...$ outside math)',
    ['Wedge Insert', 'Conjunction Symbol Insert', 'Logical Conjunction Insert'], runInsertWedge),
  cmd('cycle-logical-connective-at-caret', 'Cycle Logical Connective at Caret',
    'Cycle the logical connective at the caret through \\wedge, \\land, \\vee and \\lor',
    ['Wedge Land Vee Lor Cycle', 'And Or Connective Cycle', 'Conjunction Disjunction Cycle'], runCycleLogical),
  cmd('audit-logical-connective-notation', 'Audit Logical Connective Notation',
    'Check math for ASCII "&&" / "&" used as logical and, pasted Unicode ∧ ∨, and spelled-out "wedge" / "vee" / "land" / "lor", with Jump buttons (read-only)',
    ['ASCII Ampersand And Check', 'Unicode Wedge Check', 'Spelled Wedge Vee Check'], runAuditLogical),
]);

export const methods = {};
