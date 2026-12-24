// Power-user UI/UX wave 147 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Pointing hand symbol notation ergonomics (src/ui/pointinghand147.js)
// 2. Conclusion symbol notation ergonomics (src/ui/conclusion147.js)
// 3. Checked box symbol notation ergonomics (src/ui/checkedbox147.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertPointinghand147Edits, cyclePointinghand147Edits, openPointinghand147Audit } from '../ui/pointinghand147.js';
import { insertConclusion147Edits, cycleConclusion147Edits, openConclusion147Audit } from '../ui/conclusion147.js';
import { insertCheckedbox147Edits, cycleCheckedbox147Edits, openCheckedbox147Audit } from '../ui/checkedbox147.js';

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
















// ---- 1. Pointing Hand Symbol --------------------

function runInsertPointinghand147(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPointinghand147Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pointing-hand-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\PointingHand' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePointinghand147(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePointinghand147Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pointing hand symbol such as \\PointingHand or \\WritingHand.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pointing-hand-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pointing Hand Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPointinghand147(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPointinghand147Audit(app, ctx.f);
}


// ---- 2. Conclusion Symbol --------------------

function runInsertConclusion147(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertConclusion147Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-conclusion-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Conclusion' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleConclusion147(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleConclusion147Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a conclusion symbol such as \\Conclusion or \\Deleatur.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-conclusion-symbol-at-caret', res.pos)) return false;
  toast(app, 'Conclusion Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditConclusion147(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openConclusion147Audit(app, ctx.f);
}


// ---- 3. Checked Box Symbol --------------------

function runInsertCheckedbox147(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCheckedbox147Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-checked-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Checkedbox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCheckedbox147(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCheckedbox147Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a checked box symbol such as \\Checkedbox or \\CrossedBox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-checked-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'Checked Box Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCheckedbox147(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCheckedbox147Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-pointing-hand-symbol', 'Insert Pointing Hand Symbol',
    'Insert \\PointingHand at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['PointingHand Insert', 'Pointing Hand Symbol Insert', 'Pointing Hand Insert'], runInsertPointinghand147),
  cmd('cycle-pointing-hand-symbol-at-caret', 'Cycle Pointing Hand Symbol at Caret',
    'Cycle the pointing hand symbol at the caret between \\PointingHand and \\WritingHand (adds \\usepackage{amssymb} when needed)',
    ['PointingHand WritingHand Cycle', 'Pointing Hand Symbol Cycle', 'Pointing Hand Cycle'], runCyclePointinghand147),
  cmd('audit-pointing-hand-symbol-notation', 'Audit Pointing Hand Symbol Notation',
    'Check math for pasted Unicode 👉, and spelled-out "pointing hand symbol" / "pointing hand" / "pointinghand" / "PointingHand", with Jump buttons (read-only)',
    ['Unicode Pointing Hand Symbol Check', 'Spelled Pointing Hand Symbol Check', 'PointingHand Check'], runAuditPointinghand147),
  cmd('insert-conclusion-symbol', 'Insert Conclusion Symbol',
    'Insert \\Conclusion at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Conclusion Insert', 'Conclusion Symbol Insert', 'Marvosym Conclusion Insert'], runInsertConclusion147),
  cmd('cycle-conclusion-symbol-at-caret', 'Cycle Conclusion Symbol at Caret',
    'Cycle the conclusion symbol at the caret between \\Conclusion and \\Deleatur (adds \\usepackage{amssymb} when needed)',
    ['Conclusion Deleatur Cycle', 'Conclusion Symbol Cycle', 'Marvosym Conclusion Cycle'], runCycleConclusion147),
  cmd('audit-conclusion-symbol-notation', 'Audit Conclusion Symbol Notation',
    'Check math for pasted Unicode ∵, and spelled-out "conclusion symbol" / "marvosym conclusion" / "Conclusion", with Jump buttons (read-only)',
    ['Unicode Conclusion Symbol Check', 'Spelled Conclusion Symbol Check', 'Conclusion Check'], runAuditConclusion147),
  cmd('insert-checked-box-symbol', 'Insert Checked Box Symbol',
    'Insert \\Checkedbox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Checkedbox Insert', 'Checked Box Symbol Insert', 'Checked Box Insert'], runInsertCheckedbox147),
  cmd('cycle-checked-box-symbol-at-caret', 'Cycle Checked Box Symbol at Caret',
    'Cycle the checked box symbol at the caret between \\Checkedbox and \\CrossedBox (adds \\usepackage{amssymb} when needed)',
    ['Checkedbox CrossedBox Cycle', 'Checked Box Symbol Cycle', 'Checked Box Cycle'], runCycleCheckedbox147),
  cmd('audit-checked-box-symbol-notation', 'Audit Checked Box Symbol Notation',
    'Check math for pasted Unicode ☑, and spelled-out "checked box symbol" / "checked box" / "checkedbox" / "Checkedbox", with Jump buttons (read-only)',
    ['Unicode Checked Box Symbol Check', 'Spelled Checked Box Symbol Check', 'Checkedbox Check'], runAuditCheckedbox147),
]);

export const methods = {};
