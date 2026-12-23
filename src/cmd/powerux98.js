// Power-user UI/UX wave 98 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Small set minus notation ergonomics (src/ui/smallsetminus98.js)
// 2. Backwards epsilon relation notation ergonomics (src/ui/backepsilon98.js)
// 3. Variant proportional-to relation notation ergonomics (src/ui/varpropto98.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSmallSetMinusEdits, cycleSmallSetMinusEdits, openSmallSetMinusAudit } from '../ui/smallsetminus98.js';
import { insertBackEpsilonEdits, cycleBackEpsilonEdits, openBackEpsilonAudit } from '../ui/backepsilon98.js';
import { insertVarproptoEdits, cycleVarproptoEdits, openVarproptoAudit } from '../ui/varpropto98.js';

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


// ---- 1. Small Set Minus --------------------

function runInsertSmallSetMinus(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSmallSetMinusEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-smallsetminus-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\smallsetminus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSmallSetMinus(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSmallSetMinusEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a small set minus operator such as \\smallsetminus or \\setminus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-smallsetminus-operator-at-caret', res.pos)) return false;
  toast(app, 'Small Set Minus: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSmallSetMinus(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSmallSetMinusAudit(app, ctx.f);
}

// ---- 2. Backwards Epsilon relations --------------------

function runInsertBackEpsilon(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBackEpsilonEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-backepsilon-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\backepsilon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBackEpsilon(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBackEpsilonEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a backwards epsilon relation such as \\backepsilon or \\ni.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-backepsilon-relation-at-caret', res.pos)) return false;
  toast(app, 'Backwards Epsilon: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBackEpsilon(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBackEpsilonAudit(app, ctx.f);
}

// ---- 3. Variant Proportional-To relations --------------------

function runInsertVarpropto(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVarproptoEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varpropto-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\varpropto' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVarpropto(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVarproptoEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a variant proportional-to relation such as \\varpropto or \\propto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varpropto-relation-at-caret', res.pos)) return false;
  toast(app, 'Variant Proportional: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVarpropto(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVarproptoAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-smallsetminus-operator', 'Insert Small Set Minus Operator',
    'Insert \\smallsetminus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Small Set Minus Insert', 'Smallsetminus Insert', 'Small Set Difference Insert'], runInsertSmallSetMinus),
  cmd('cycle-smallsetminus-operator-at-caret', 'Cycle Small Set Minus Operator at Caret',
    'Cycle the small set minus operator at the caret between \\smallsetminus and \\setminus (adds \\usepackage{amssymb} when needed)',
    ['Small Set Minus Cycle', 'Smallsetminus Setminus Cycle', 'Small Set Difference Cycle'], runCycleSmallSetMinus),
  cmd('audit-smallsetminus-notation', 'Audit Small Set Minus Notation',
    'Check math for spelled-out "smallsetminus", with Jump buttons (read-only)',
    ['Spelled Smallsetminus Check', 'Small Set Minus Check', 'Small Set Difference Check'], runAuditSmallSetMinus),
  cmd('insert-backepsilon-relation', 'Insert Backwards Epsilon Relation',
    'Insert \\backepsilon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Backwards Epsilon Insert', 'Backepsilon Insert', 'Reversed Epsilon Insert'], runInsertBackEpsilon),
  cmd('cycle-backepsilon-relation-at-caret', 'Cycle Backwards Epsilon Relation at Caret',
    'Cycle the backwards epsilon relation at the caret between \\backepsilon and \\ni (adds \\usepackage{amssymb} when needed)',
    ['Backwards Epsilon Cycle', 'Backepsilon Ni Cycle', 'Reversed Epsilon Cycle'], runCycleBackEpsilon),
  cmd('audit-backepsilon-relation-notation', 'Audit Backwards Epsilon Relation Notation',
    'Check math for pasted Unicode \u220d \u03f6, and spelled-out "backepsilon", with Jump buttons (read-only)',
    ['Unicode Backwards Epsilon Check', 'Spelled Backepsilon Check', 'Reversed Epsilon Check'], runAuditBackEpsilon),
  cmd('insert-varpropto-relation', 'Insert Variant Proportional-To Relation',
    'Insert \\varpropto at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Variant Proportional Insert', 'Varpropto Insert', 'Variant Proportionality Insert'], runInsertVarpropto),
  cmd('cycle-varpropto-relation-at-caret', 'Cycle Variant Proportional-To Relation at Caret',
    'Cycle the variant proportional-to relation at the caret between \\varpropto and \\propto (adds \\usepackage{amssymb} when needed)',
    ['Variant Proportional Cycle', 'Varpropto Propto Cycle', 'Variant Proportionality Cycle'], runCycleVarpropto),
  cmd('audit-varpropto-relation-notation', 'Audit Variant Proportional-To Relation Notation',
    'Check math for spelled-out "varpropto", with Jump buttons (read-only)',
    ['Spelled Varpropto Check', 'Variant Proportionality Check', 'Variant Proportional Notation Check'], runAuditVarpropto),
]);

export const methods = {};
