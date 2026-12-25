// Power-user UI/UX wave 190 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym down arrow symbol notation ergonomics (src/ui/mvdownarrow190.js)
// 2. marvosym equivalence symbol notation ergonomics (src/ui/equivalence190.js)
// 3. marvosym divides symbol notation ergonomics (src/ui/dividessym190.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMvdownarrow190Edits, cycleMvdownarrow190Edits, openMvdownarrow190Audit } from '../ui/mvdownarrow190.js';
import { insertEquivalence190Edits, cycleEquivalence190Edits, openEquivalence190Audit } from '../ui/equivalence190.js';
import { insertDividessym190Edits, cycleDividessym190Edits, openDividessym190Audit } from '../ui/dividessym190.js';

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
















// ---- 1. Marvosym Down Arrow Symbol --------------------

function runInsertMvdownarrow190(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvdownarrow190Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-mv-down-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVArrowDown' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvdownarrow190(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvdownarrow190Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym down arrow symbol such as \\MVArrowDown or \\Force.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-mv-down-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Down Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvdownarrow190(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvdownarrow190Audit(app, ctx.f);
}


// ---- 2. Marvosym Equivalence Symbol --------------------

function runInsertEquivalence190(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEquivalence190Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-equivalence-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Equivalence' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEquivalence190(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEquivalence190Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym equivalence symbol such as \\Equivalence or \\Leftrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-equivalence-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Equivalence Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEquivalence190(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEquivalence190Audit(app, ctx.f);
}


// ---- 3. Marvosym Divides Symbol --------------------

function runInsertDividessym190(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDividessym190Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-divides-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Divides' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDividessym190(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDividessym190Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym divides symbol such as \\Divides or \\slash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-divides-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Divides Symbol: ' + res.from + ' ∕ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDividessym190(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDividessym190Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-mv-down-arrow-symbol', 'Insert Marvosym Down Arrow Symbol',
    'Insert \\MVArrowDown at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVArrowDown Insert', 'Marvosym Down Arrow Symbol Insert', 'MVArrowDown Insert'], runInsertMvdownarrow190),
  cmd('cycle-mv-down-arrow-symbol-at-caret', 'Cycle Marvosym Down Arrow Symbol at Caret',
    'Cycle the marvosym down arrow symbol at the caret between \\MVArrowDown and \\Force (adds \\usepackage{amssymb} when needed)',
    ['MVArrowDown Force Cycle', 'Marvosym Down Arrow Symbol Cycle', 'MVArrowDown Cycle'], runCycleMvdownarrow190),
  cmd('audit-mv-down-arrow-symbol-notation', 'Audit Marvosym Down Arrow Symbol Notation',
    'Check math for pasted Unicode ↓, and spelled-out "marvosym down arrow symbol" / "marvosym down arrow", with Jump buttons (read-only)',
    ['Unicode Marvosym Down Arrow Symbol Check', 'Spelled Marvosym Down Arrow Symbol Check', 'MVArrowDown Check'], runAuditMvdownarrow190),
  cmd('insert-marvosym-equivalence-symbol', 'Insert Marvosym Equivalence Symbol',
    'Insert \\Equivalence at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Equivalence Insert', 'Marvosym Equivalence Symbol Insert', 'Equivalence Insert'], runInsertEquivalence190),
  cmd('cycle-marvosym-equivalence-symbol-at-caret', 'Cycle Marvosym Equivalence Symbol at Caret',
    'Cycle the marvosym equivalence symbol at the caret between \\Equivalence and \\Leftrightarrow (adds \\usepackage{amssymb} when needed)',
    ['Equivalence Leftrightarrow Cycle', 'Marvosym Equivalence Symbol Cycle', 'Equivalence Cycle'], runCycleEquivalence190),
  cmd('audit-marvosym-equivalence-symbol-notation', 'Audit Marvosym Equivalence Symbol Notation',
    'Check math for pasted Unicode ⇔, and spelled-out "marvosym equivalence symbol" / "marvosym equivalence", with Jump buttons (read-only)',
    ['Unicode Marvosym Equivalence Symbol Check', 'Spelled Marvosym Equivalence Symbol Check', 'Equivalence Check'], runAuditEquivalence190),
  cmd('insert-marvosym-divides-symbol', 'Insert Marvosym Divides Symbol',
    'Insert \\Divides at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Divides Insert', 'Marvosym Divides Symbol Insert', 'Divides Insert'], runInsertDividessym190),
  cmd('cycle-marvosym-divides-symbol-at-caret', 'Cycle Marvosym Divides Symbol at Caret',
    'Cycle the marvosym divides symbol at the caret between \\Divides and \\slash (adds \\usepackage{amssymb} when needed)',
    ['Divides slash Cycle', 'Marvosym Divides Symbol Cycle', 'Divides Cycle'], runCycleDividessym190),
  cmd('audit-marvosym-divides-symbol-notation', 'Audit Marvosym Divides Symbol Notation',
    'Check math for pasted Unicode ∕, and spelled-out "marvosym divides symbol" / "marvosym divides", with Jump buttons (read-only)',
    ['Unicode Marvosym Divides Symbol Check', 'Spelled Marvosym Divides Symbol Check', 'Divides Check'], runAuditDividessym190),
]);

export const methods = {};
