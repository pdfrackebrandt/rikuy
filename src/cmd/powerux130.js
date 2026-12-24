// Power-user UI/UX wave 130 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Does not succeed relation notation ergonomics (src/ui/nsucc130.js)
// 2. Multiset union operator notation ergonomics (src/ui/uplus130.js)
// 3. Big multiset union operator notation ergonomics (src/ui/biguplus130.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNsucc130Edits, cycleNsucc130Edits, openNsucc130Audit } from '../ui/nsucc130.js';
import { insertUplus130Edits, cycleUplus130Edits, openUplus130Audit } from '../ui/uplus130.js';
import { insertBiguplus130Edits, cycleBiguplus130Edits, openBiguplus130Audit } from '../ui/biguplus130.js';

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















// ---- 1. Does Not Succeed Relation --------------------

function runInsertNsucc130(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNsucc130Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-does-not-succeed-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nsucc' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNsucc130(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNsucc130Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a does not succeed relation such as \\nsucc or \\nsucceq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-does-not-succeed-relation-at-caret', res.pos)) return false;
  toast(app, 'Does Not Succeed Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNsucc130(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNsucc130Audit(app, ctx.f);
}


// ---- 2. Multiset Union Operator --------------------

function runInsertUplus130(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertUplus130Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-multiset-union-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\uplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleUplus130(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleUplus130Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a multiset union operator such as \\uplus or \\cup.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-multiset-union-operator-at-caret', res.pos)) return false;
  toast(app, 'Multiset Union Operator: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditUplus130(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openUplus130Audit(app, ctx.f);
}


// ---- 3. Big Multiset Union Operator --------------------

function runInsertBiguplus130(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBiguplus130Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-multiset-union-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\biguplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBiguplus130(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBiguplus130Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big multiset union operator such as \\biguplus or \\bigcup.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-multiset-union-operator-at-caret', res.pos)) return false;
  toast(app, 'Big Multiset Union Operator: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBiguplus130(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBiguplus130Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-does-not-succeed-relation', 'Insert Does Not Succeed Relation',
    'Insert \\nsucc at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Nsucc Insert', 'Does Not Succeed Insert', 'Not Succeeds Insert'], runInsertNsucc130),
  cmd('cycle-does-not-succeed-relation-at-caret', 'Cycle Does Not Succeed Relation at Caret',
    'Cycle the does not succeed relation at the caret between \\nsucc and \\nsucceq (adds \\usepackage{amssymb} when needed)',
    ['Nsucc Nsucceq Cycle', 'Does Not Succeed Cycle', 'Not Succeeds Cycle'], runCycleNsucc130),
  cmd('audit-does-not-succeed-relation-notation', 'Audit Does Not Succeed Relation Notation',
    'Check math for pasted Unicode ⊁, and spelled-out "nsucc" / "does not succeed" / "not succeeds", with Jump buttons (read-only)',
    ['Unicode Does Not Succeed Check', 'Spelled Does Not Succeed Check', 'Nsucc Check'], runAuditNsucc130),
  cmd('insert-multiset-union-operator', 'Insert Multiset Union Operator',
    'Insert \\uplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Uplus Insert', 'Multiset Union Insert', 'Disjoint Sum Insert'], runInsertUplus130),
  cmd('cycle-multiset-union-operator-at-caret', 'Cycle Multiset Union Operator at Caret',
    'Cycle the multiset union operator at the caret between \\uplus and \\cup (adds \\usepackage{amssymb} when needed)',
    ['Uplus Cup Cycle', 'Multiset Union Cycle', 'Disjoint Sum Cycle'], runCycleUplus130),
  cmd('audit-multiset-union-operator-notation', 'Audit Multiset Union Operator Notation',
    'Check math for pasted Unicode ⊎, and spelled-out "uplus" / "multiset union" / "disjoint sum", with Jump buttons (read-only)',
    ['Unicode Multiset Union Check', 'Spelled Multiset Union Check', 'Uplus Check'], runAuditUplus130),
  cmd('insert-big-multiset-union-operator', 'Insert Big Multiset Union Operator',
    'Insert \\biguplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Biguplus Insert', 'Big Multiset Union Insert', 'Big Disjoint Sum Insert'], runInsertBiguplus130),
  cmd('cycle-big-multiset-union-operator-at-caret', 'Cycle Big Multiset Union Operator at Caret',
    'Cycle the big multiset union operator at the caret between \\biguplus and \\bigcup (adds \\usepackage{amssymb} when needed)',
    ['Biguplus Bigcup Cycle', 'Big Multiset Union Cycle', 'Big Disjoint Sum Cycle'], runCycleBiguplus130),
  cmd('audit-big-multiset-union-operator-notation', 'Audit Big Multiset Union Operator Notation',
    'Check math for pasted Unicode ⨄, and spelled-out "biguplus" / "big multiset union" / "big disjoint sum", with Jump buttons (read-only)',
    ['Unicode Big Multiset Union Check', 'Spelled Big Multiset Union Check', 'Biguplus Check'], runAuditBiguplus130),
]);

export const methods = {};
