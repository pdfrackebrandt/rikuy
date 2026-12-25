// Power-user UI/UX wave 194 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym minus symbol notation ergonomics (src/ui/mvminus194.js)
// 2. marvosym multiplication symbol notation ergonomics (src/ui/mvmultiplication194.js)
// 3. marvosym division symbol notation ergonomics (src/ui/mvdivision194.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMvminus194Edits, cycleMvminus194Edits, openMvminus194Audit } from '../ui/mvminus194.js';
import { insertMvmultiplication194Edits, cycleMvmultiplication194Edits, openMvmultiplication194Audit } from '../ui/mvmultiplication194.js';
import { insertMvdivision194Edits, cycleMvdivision194Edits, openMvdivision194Audit } from '../ui/mvdivision194.js';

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
















// ---- 1. Marvosym Minus Symbol --------------------

function runInsertMvminus194(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvminus194Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-minus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVMinus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvminus194(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvminus194Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym minus symbol such as \\MVMinus or \\textminus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-minus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Minus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvminus194(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvminus194Audit(app, ctx.f);
}


// ---- 2. Marvosym Multiplication Symbol --------------------

function runInsertMvmultiplication194(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvmultiplication194Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-multiplication-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVMultiplication' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvmultiplication194(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvmultiplication194Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym multiplication symbol such as \\MVMultiplication or \\times.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-multiplication-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Multiplication Symbol: ' + res.from + ' × ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvmultiplication194(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvmultiplication194Audit(app, ctx.f);
}


// ---- 3. Marvosym Division Symbol --------------------

function runInsertMvdivision194(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvdivision194Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-division-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVDivision' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvdivision194(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvdivision194Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym division symbol such as \\MVDivision or \\div.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-division-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Division Symbol: ' + res.from + ' ÷ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvdivision194(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvdivision194Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-minus-symbol', 'Insert Marvosym Minus Symbol',
    'Insert \\MVMinus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVMinus Insert', 'Marvosym Minus Symbol Insert', 'MVMinus Insert'], runInsertMvminus194),
  cmd('cycle-marvosym-minus-symbol-at-caret', 'Cycle Marvosym Minus Symbol at Caret',
    'Cycle the marvosym minus symbol at the caret between \\MVMinus and \\textminus (adds \\usepackage{amssymb} when needed)',
    ['MVMinus textminus Cycle', 'Marvosym Minus Symbol Cycle', 'MVMinus Cycle'], runCycleMvminus194),
  cmd('audit-marvosym-minus-symbol-notation', 'Audit Marvosym Minus Symbol Notation',
    'Check math for pasted Unicode −, and spelled-out "marvosym minus symbol" / "marvosym minus", with Jump buttons (read-only)',
    ['Unicode Marvosym Minus Symbol Check', 'Spelled Marvosym Minus Symbol Check', 'MVMinus Check'], runAuditMvminus194),
  cmd('insert-marvosym-multiplication-symbol', 'Insert Marvosym Multiplication Symbol',
    'Insert \\MVMultiplication at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVMultiplication Insert', 'Marvosym Multiplication Symbol Insert', 'MVMultiplication Insert'], runInsertMvmultiplication194),
  cmd('cycle-marvosym-multiplication-symbol-at-caret', 'Cycle Marvosym Multiplication Symbol at Caret',
    'Cycle the marvosym multiplication symbol at the caret between \\MVMultiplication and \\times (adds \\usepackage{amssymb} when needed)',
    ['MVMultiplication times Cycle', 'Marvosym Multiplication Symbol Cycle', 'MVMultiplication Cycle'], runCycleMvmultiplication194),
  cmd('audit-marvosym-multiplication-symbol-notation', 'Audit Marvosym Multiplication Symbol Notation',
    'Check math for pasted Unicode ×, and spelled-out "marvosym multiplication symbol" / "marvosym multiplication", with Jump buttons (read-only)',
    ['Unicode Marvosym Multiplication Symbol Check', 'Spelled Marvosym Multiplication Symbol Check', 'MVMultiplication Check'], runAuditMvmultiplication194),
  cmd('insert-marvosym-division-symbol', 'Insert Marvosym Division Symbol',
    'Insert \\MVDivision at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVDivision Insert', 'Marvosym Division Symbol Insert', 'MVDivision Insert'], runInsertMvdivision194),
  cmd('cycle-marvosym-division-symbol-at-caret', 'Cycle Marvosym Division Symbol at Caret',
    'Cycle the marvosym division symbol at the caret between \\MVDivision and \\div (adds \\usepackage{amssymb} when needed)',
    ['MVDivision div Cycle', 'Marvosym Division Symbol Cycle', 'MVDivision Cycle'], runCycleMvdivision194),
  cmd('audit-marvosym-division-symbol-notation', 'Audit Marvosym Division Symbol Notation',
    'Check math for pasted Unicode ÷, and spelled-out "marvosym division symbol" / "marvosym division", with Jump buttons (read-only)',
    ['Unicode Marvosym Division Symbol Check', 'Spelled Marvosym Division Symbol Check', 'MVDivision Check'], runAuditMvdivision194),
]);

export const methods = {};
