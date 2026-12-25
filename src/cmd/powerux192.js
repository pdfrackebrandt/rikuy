// Power-user UI/UX wave 192 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym congruent symbol notation ergonomics (src/ui/congruent192.js)
// 2. marvosym corresponds symbol notation ergonomics (src/ui/corresponds192.js)
// 3. marvosym divides not symbol notation ergonomics (src/ui/dividesnot192.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCongruent192Edits, cycleCongruent192Edits, openCongruent192Audit } from '../ui/congruent192.js';
import { insertCorresponds192Edits, cycleCorresponds192Edits, openCorresponds192Audit } from '../ui/corresponds192.js';
import { insertDividesnot192Edits, cycleDividesnot192Edits, openDividesnot192Audit } from '../ui/dividesnot192.js';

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
















// ---- 1. Marvosym Congruent Symbol --------------------

function runInsertCongruent192(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCongruent192Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-congruent-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Congruent' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCongruent192(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCongruent192Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym congruent symbol such as \\Congruent or \\equiv.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-congruent-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Congruent Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCongruent192(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCongruent192Audit(app, ctx.f);
}


// ---- 2. Marvosym Corresponds Symbol --------------------

function runInsertCorresponds192(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCorresponds192Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-corresponds-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Corresponds' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCorresponds192(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCorresponds192Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym corresponds symbol such as \\Corresponds or \\cong.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-corresponds-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Corresponds Symbol: ' + res.from + ' ≙ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCorresponds192(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCorresponds192Audit(app, ctx.f);
}


// ---- 3. Marvosym Divides Not Symbol --------------------

function runInsertDividesnot192(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDividesnot192Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-divides-not-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\DividesNot' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDividesnot192(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDividesnot192Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym divides not symbol such as \\DividesNot or \\nmid.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-divides-not-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Divides Not Symbol: ' + res.from + ' ∤ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDividesnot192(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDividesnot192Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-congruent-symbol', 'Insert Marvosym Congruent Symbol',
    'Insert \\Congruent at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Congruent Insert', 'Marvosym Congruent Symbol Insert', 'Congruent Insert'], runInsertCongruent192),
  cmd('cycle-marvosym-congruent-symbol-at-caret', 'Cycle Marvosym Congruent Symbol at Caret',
    'Cycle the marvosym congruent symbol at the caret between \\Congruent and \\equiv (adds \\usepackage{amssymb} when needed)',
    ['Congruent equiv Cycle', 'Marvosym Congruent Symbol Cycle', 'Congruent Cycle'], runCycleCongruent192),
  cmd('audit-marvosym-congruent-symbol-notation', 'Audit Marvosym Congruent Symbol Notation',
    'Check math for pasted Unicode ≡, and spelled-out "marvosym congruent symbol" / "marvosym congruent", with Jump buttons (read-only)',
    ['Unicode Marvosym Congruent Symbol Check', 'Spelled Marvosym Congruent Symbol Check', 'Congruent Check'], runAuditCongruent192),
  cmd('insert-marvosym-corresponds-symbol', 'Insert Marvosym Corresponds Symbol',
    'Insert \\Corresponds at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Corresponds Insert', 'Marvosym Corresponds Symbol Insert', 'Corresponds Insert'], runInsertCorresponds192),
  cmd('cycle-marvosym-corresponds-symbol-at-caret', 'Cycle Marvosym Corresponds Symbol at Caret',
    'Cycle the marvosym corresponds symbol at the caret between \\Corresponds and \\cong (adds \\usepackage{amssymb} when needed)',
    ['Corresponds cong Cycle', 'Marvosym Corresponds Symbol Cycle', 'Corresponds Cycle'], runCycleCorresponds192),
  cmd('audit-marvosym-corresponds-symbol-notation', 'Audit Marvosym Corresponds Symbol Notation',
    'Check math for pasted Unicode ≙, and spelled-out "marvosym corresponds symbol" / "marvosym corresponds", with Jump buttons (read-only)',
    ['Unicode Marvosym Corresponds Symbol Check', 'Spelled Marvosym Corresponds Symbol Check', 'Corresponds Check'], runAuditCorresponds192),
  cmd('insert-marvosym-divides-not-symbol', 'Insert Marvosym Divides Not Symbol',
    'Insert \\DividesNot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['DividesNot Insert', 'Marvosym Divides Not Symbol Insert', 'DividesNot Insert'], runInsertDividesnot192),
  cmd('cycle-marvosym-divides-not-symbol-at-caret', 'Cycle Marvosym Divides Not Symbol at Caret',
    'Cycle the marvosym divides not symbol at the caret between \\DividesNot and \\nmid (adds \\usepackage{amssymb} when needed)',
    ['DividesNot nmid Cycle', 'Marvosym Divides Not Symbol Cycle', 'DividesNot Cycle'], runCycleDividesnot192),
  cmd('audit-marvosym-divides-not-symbol-notation', 'Audit Marvosym Divides Not Symbol Notation',
    'Check math for pasted Unicode ∤, and spelled-out "marvosym divides not symbol" / "marvosym divides not", with Jump buttons (read-only)',
    ['Unicode Marvosym Divides Not Symbol Check', 'Spelled Marvosym Divides Not Symbol Check', 'DividesNot Check'], runAuditDividesnot192),
]);

export const methods = {};
