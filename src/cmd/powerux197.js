// Power-user UI/UX wave 197 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym female female symbol notation ergonomics (src/ui/femalefemale197.js)
// 2. marvosym female male symbol notation ergonomics (src/ui/femalemale197.js)
// 3. marvosym male male symbol notation ergonomics (src/ui/malemale197.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertFemalefemale197Edits, cycleFemalefemale197Edits, openFemalefemale197Audit } from '../ui/femalefemale197.js';
import { insertFemalemale197Edits, cycleFemalemale197Edits, openFemalemale197Audit } from '../ui/femalemale197.js';
import { insertMalemale197Edits, cycleMalemale197Edits, openMalemale197Audit } from '../ui/malemale197.js';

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
















// ---- 1. Marvosym Female Female Symbol --------------------

function runInsertFemalefemale197(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFemalefemale197Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-female-female-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\FemaleFemale' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFemalefemale197(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFemalefemale197Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym female female symbol such as \\FemaleFemale or \\female.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-female-female-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Female Female Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFemalefemale197(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFemalefemale197Audit(app, ctx.f);
}


// ---- 2. Marvosym Female Male Symbol --------------------

function runInsertFemalemale197(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFemalemale197Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-female-male-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\FemaleMale' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFemalemale197(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFemalemale197Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym female male symbol such as \\FemaleMale or \\venus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-female-male-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Female Male Symbol: ' + res.from + ' ⚤ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFemalemale197(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFemalemale197Audit(app, ctx.f);
}


// ---- 3. Marvosym Male Male Symbol --------------------

function runInsertMalemale197(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMalemale197Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-male-male-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MaleMale' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMalemale197(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMalemale197Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym male male symbol such as \\MaleMale or \\male.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-male-male-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Male Male Symbol: ' + res.from + ' ⚣ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMalemale197(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMalemale197Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-female-female-symbol', 'Insert Marvosym Female Female Symbol',
    'Insert \\FemaleFemale at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['FemaleFemale Insert', 'Marvosym Female Female Symbol Insert', 'FemaleFemale Insert'], runInsertFemalefemale197),
  cmd('cycle-marvosym-female-female-symbol-at-caret', 'Cycle Marvosym Female Female Symbol at Caret',
    'Cycle the marvosym female female symbol at the caret between \\FemaleFemale and \\female (adds \\usepackage{amssymb} when needed)',
    ['FemaleFemale female Cycle', 'Marvosym Female Female Symbol Cycle', 'FemaleFemale Cycle'], runCycleFemalefemale197),
  cmd('audit-marvosym-female-female-symbol-notation', 'Audit Marvosym Female Female Symbol Notation',
    'Check math for pasted Unicode ⚢, and spelled-out "marvosym female female symbol" / "marvosym female female", with Jump buttons (read-only)',
    ['Unicode Marvosym Female Female Symbol Check', 'Spelled Marvosym Female Female Symbol Check', 'FemaleFemale Check'], runAuditFemalefemale197),
  cmd('insert-marvosym-female-male-symbol', 'Insert Marvosym Female Male Symbol',
    'Insert \\FemaleMale at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['FemaleMale Insert', 'Marvosym Female Male Symbol Insert', 'FemaleMale Insert'], runInsertFemalemale197),
  cmd('cycle-marvosym-female-male-symbol-at-caret', 'Cycle Marvosym Female Male Symbol at Caret',
    'Cycle the marvosym female male symbol at the caret between \\FemaleMale and \\venus (adds \\usepackage{amssymb} when needed)',
    ['FemaleMale venus Cycle', 'Marvosym Female Male Symbol Cycle', 'FemaleMale Cycle'], runCycleFemalemale197),
  cmd('audit-marvosym-female-male-symbol-notation', 'Audit Marvosym Female Male Symbol Notation',
    'Check math for pasted Unicode ⚤, and spelled-out "marvosym female male symbol" / "marvosym female male", with Jump buttons (read-only)',
    ['Unicode Marvosym Female Male Symbol Check', 'Spelled Marvosym Female Male Symbol Check', 'FemaleMale Check'], runAuditFemalemale197),
  cmd('insert-marvosym-male-male-symbol', 'Insert Marvosym Male Male Symbol',
    'Insert \\MaleMale at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MaleMale Insert', 'Marvosym Male Male Symbol Insert', 'MaleMale Insert'], runInsertMalemale197),
  cmd('cycle-marvosym-male-male-symbol-at-caret', 'Cycle Marvosym Male Male Symbol at Caret',
    'Cycle the marvosym male male symbol at the caret between \\MaleMale and \\male (adds \\usepackage{amssymb} when needed)',
    ['MaleMale male Cycle', 'Marvosym Male Male Symbol Cycle', 'MaleMale Cycle'], runCycleMalemale197),
  cmd('audit-marvosym-male-male-symbol-notation', 'Audit Marvosym Male Male Symbol Notation',
    'Check math for pasted Unicode ⚣, and spelled-out "marvosym male male symbol" / "marvosym male male", with Jump buttons (read-only)',
    ['Unicode Marvosym Male Male Symbol Check', 'Spelled Marvosym Male Male Symbol Check', 'MaleMale Check'], runAuditMalemale197),
]);

export const methods = {};
