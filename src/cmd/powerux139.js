// Power-user UI/UX wave 139 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Female symbol notation ergonomics (src/ui/female139.js)
// 2. Male symbol notation ergonomics (src/ui/male139.js)
// 3. David star symbol notation ergonomics (src/ui/davidsstar139.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertFemale139Edits, cycleFemale139Edits, openFemale139Audit } from '../ui/female139.js';
import { insertMale139Edits, cycleMale139Edits, openMale139Audit } from '../ui/male139.js';
import { insertDavidsstar139Edits, cycleDavidsstar139Edits, openDavidsstar139Audit } from '../ui/davidsstar139.js';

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
















// ---- 1. Female Symbol --------------------

function runInsertFemale139(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFemale139Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-female-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\female' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFemale139(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFemale139Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a female symbol such as \\female or \\venus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-female-symbol-at-caret', res.pos)) return false;
  toast(app, 'Female Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFemale139(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFemale139Audit(app, ctx.f);
}


// ---- 2. Male Symbol --------------------

function runInsertMale139(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMale139Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-male-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\male' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMale139(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMale139Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a male symbol such as \\male or \\mars.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-male-symbol-at-caret', res.pos)) return false;
  toast(app, 'Male Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMale139(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMale139Audit(app, ctx.f);
}


// ---- 3. David Star Symbol --------------------

function runInsertDavidsstar139(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDavidsstar139Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-david-star-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\davidsstar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDavidsstar139(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDavidsstar139Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a david star symbol such as \\davidsstar or \\hexstar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-david-star-symbol-at-caret', res.pos)) return false;
  toast(app, 'David Star Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDavidsstar139(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDavidsstar139Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-female-symbol', 'Insert Female Symbol',
    'Insert \\female at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Female Insert', 'Female Symbol Insert', 'Female Sign Insert'], runInsertFemale139),
  cmd('cycle-female-symbol-at-caret', 'Cycle Female Symbol at Caret',
    'Cycle the female symbol at the caret between \\female and \\venus (adds \\usepackage{amssymb} when needed)',
    ['Female Venus Cycle', 'Female Symbol Cycle', 'Female Sign Cycle'], runCycleFemale139),
  cmd('audit-female-symbol-notation', 'Audit Female Symbol Notation',
    'Check math for pasted Unicode ♀, and spelled-out "female symbol" / "female sign" / "female", with Jump buttons (read-only)',
    ['Unicode Female Symbol Check', 'Spelled Female Symbol Check', 'Female Check'], runAuditFemale139),
  cmd('insert-male-symbol', 'Insert Male Symbol',
    'Insert \\male at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Male Insert', 'Male Symbol Insert', 'Male Sign Insert'], runInsertMale139),
  cmd('cycle-male-symbol-at-caret', 'Cycle Male Symbol at Caret',
    'Cycle the male symbol at the caret between \\male and \\mars (adds \\usepackage{amssymb} when needed)',
    ['Male Mars Cycle', 'Male Symbol Cycle', 'Male Sign Cycle'], runCycleMale139),
  cmd('audit-male-symbol-notation', 'Audit Male Symbol Notation',
    'Check math for pasted Unicode ♂, and spelled-out "male symbol" / "male sign" / "male", with Jump buttons (read-only)',
    ['Unicode Male Symbol Check', 'Spelled Male Symbol Check', 'Male Check'], runAuditMale139),
  cmd('insert-david-star-symbol', 'Insert David Star Symbol',
    'Insert \\davidsstar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Davidsstar Insert', 'David Star Symbol Insert', 'Star Of David Insert'], runInsertDavidsstar139),
  cmd('cycle-david-star-symbol-at-caret', 'Cycle David Star Symbol at Caret',
    'Cycle the david star symbol at the caret between \\davidsstar and \\hexstar (adds \\usepackage{amssymb} when needed)',
    ['Davidsstar Hexstar Cycle', 'David Star Symbol Cycle', 'Star Of David Cycle'], runCycleDavidsstar139),
  cmd('audit-david-star-symbol-notation', 'Audit David Star Symbol Notation',
    'Check math for pasted Unicode ✡, and spelled-out "david star symbol" / "star of david" / "davidsstar", with Jump buttons (read-only)',
    ['Unicode David Star Symbol Check', 'Spelled David Star Symbol Check', 'Davidsstar Check'], runAuditDavidsstar139),
]);

export const methods = {};
