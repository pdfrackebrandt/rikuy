// Power-user UI/UX wave 126 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Less but not equal relation notation ergonomics (src/ui/lneq126.js)
// 2. Greater but not equal relation notation ergonomics (src/ui/gneq126.js)
// 3. Circled asterisk operator notation ergonomics (src/ui/circledast126.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLneq126Edits, cycleLneq126Edits, openLneq126Audit } from '../ui/lneq126.js';
import { insertGneq126Edits, cycleGneq126Edits, openGneq126Audit } from '../ui/gneq126.js';
import { insertCircledast126Edits, cycleCircledast126Edits, openCircledast126Audit } from '../ui/circledast126.js';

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











// ---- 1. Less But Not Equal Relation --------------------

function runInsertLneq126(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLneq126Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-less-but-not-equal-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\lneq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLneq126(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLneq126Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a less but not equal relation such as \\lneq or \\lneqq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-less-but-not-equal-relation-at-caret', res.pos)) return false;
  toast(app, 'Less But Not Equal Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLneq126(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLneq126Audit(app, ctx.f);
}


// ---- 2. Greater But Not Equal Relation --------------------

function runInsertGneq126(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGneq126Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-greater-but-not-equal-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\gneq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleGneq126(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGneq126Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a greater but not equal relation such as \\gneq or \\gneqq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-greater-but-not-equal-relation-at-caret', res.pos)) return false;
  toast(app, 'Greater But Not Equal Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditGneq126(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGneq126Audit(app, ctx.f);
}


// ---- 3. Circled Asterisk Operator --------------------

function runInsertCircledast126(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCircledast126Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-circled-asterisk-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\circledast' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCircledast126(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCircledast126Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a circled asterisk operator such as \\circledast or \\otimes.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-circled-asterisk-operator-at-caret', res.pos)) return false;
  toast(app, 'Circled Asterisk Operator: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCircledast126(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCircledast126Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-less-but-not-equal-relation', 'Insert Less But Not Equal Relation',
    'Insert \\lneq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Lneq Insert', 'Less But Not Equal Insert', 'Less Not Equal Insert'], runInsertLneq126),
  cmd('cycle-less-but-not-equal-relation-at-caret', 'Cycle Less But Not Equal Relation at Caret',
    'Cycle the less but not equal relation at the caret between \\lneq and \\lneqq (adds \\usepackage{amssymb} when needed)',
    ['Lneq Lneqq Cycle', 'Less But Not Equal Cycle', 'Less Not Equal Cycle'], runCycleLneq126),
  cmd('audit-less-but-not-equal-relation-notation', 'Audit Less But Not Equal Relation Notation',
    'Check math for pasted Unicode ⪇, and spelled-out "lneq" / "less but not equal" / "less not equal", with Jump buttons (read-only)',
    ['Unicode Less But Not Equal Check', 'Spelled Less But Not Equal Check', 'Lneq Check'], runAuditLneq126),
  cmd('insert-greater-but-not-equal-relation', 'Insert Greater But Not Equal Relation',
    'Insert \\gneq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Gneq Insert', 'Greater But Not Equal Insert', 'Greater Not Equal Insert'], runInsertGneq126),
  cmd('cycle-greater-but-not-equal-relation-at-caret', 'Cycle Greater But Not Equal Relation at Caret',
    'Cycle the greater but not equal relation at the caret between \\gneq and \\gneqq (adds \\usepackage{amssymb} when needed)',
    ['Gneq Gneqq Cycle', 'Greater But Not Equal Cycle', 'Greater Not Equal Cycle'], runCycleGneq126),
  cmd('audit-greater-but-not-equal-relation-notation', 'Audit Greater But Not Equal Relation Notation',
    'Check math for pasted Unicode ⪈, and spelled-out "gneq" / "greater but not equal" / "greater not equal", with Jump buttons (read-only)',
    ['Unicode Greater But Not Equal Check', 'Spelled Greater But Not Equal Check', 'Gneq Check'], runAuditGneq126),
  cmd('insert-circled-asterisk-operator', 'Insert Circled Asterisk Operator',
    'Insert \\circledast at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Circledast Insert', 'Circled Asterisk Insert', 'Circled Star Insert'], runInsertCircledast126),
  cmd('cycle-circled-asterisk-operator-at-caret', 'Cycle Circled Asterisk Operator at Caret',
    'Cycle the circled asterisk operator at the caret between \\circledast and \\otimes (adds \\usepackage{amssymb} when needed)',
    ['Circledast Otimes Cycle', 'Circled Asterisk Cycle', 'Circled Star Cycle'], runCycleCircledast126),
  cmd('audit-circled-asterisk-operator-notation', 'Audit Circled Asterisk Operator Notation',
    'Check math for pasted Unicode ⊛, and spelled-out "circledast" / "circled asterisk" / "circled star", with Jump buttons (read-only)',
    ['Unicode Circled Asterisk Check', 'Spelled Circled Asterisk Check', 'Circledast Check'], runAuditCircledast126),
]);

export const methods = {};
