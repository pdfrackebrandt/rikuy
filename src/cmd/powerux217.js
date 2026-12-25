// Power-user UI/UX wave 217 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym hermaphrodite symbol notation ergonomics (src/ui/hermaphroditecaps217.js)
// 2. marvosym ironing symbol notation ergonomics (src/ui/ironingcaps217.js)
// 3. marvosym lowercase ironing symbol notation ergonomics (src/ui/ironinglc217.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertHermaphroditecaps217Edits, cycleHermaphroditecaps217Edits, openHermaphroditecaps217Audit } from '../ui/hermaphroditecaps217.js';
import { insertIroningcaps217Edits, cycleIroningcaps217Edits, openIroningcaps217Audit } from '../ui/ironingcaps217.js';
import { insertIroninglc217Edits, cycleIroninglc217Edits, openIroninglc217Audit } from '../ui/ironinglc217.js';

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
















// ---- 1. Marvosym HERMAPHRODITE Symbol --------------------

function runInsertHermaphroditecaps217(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHermaphroditecaps217Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-hermaphrodite-caps-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\HERMAPHRODITE' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHermaphroditecaps217(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHermaphroditecaps217Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym hermaphrodite symbol such as \\HERMAPHRODITE or \\Hermaphrodite.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-hermaphrodite-caps-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym HERMAPHRODITE Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHermaphroditecaps217(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHermaphroditecaps217Audit(app, ctx.f);
}


// ---- 2. Marvosym IRONING Symbol --------------------

function runInsertIroningcaps217(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertIroningcaps217Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-ironing-caps-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\IRONING' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleIroningcaps217(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleIroningcaps217Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym ironing symbol such as \\IRONING or \\IroningIII.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-ironing-caps-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym IRONING Symbol: ' + res.from + ' ♨ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditIroningcaps217(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openIroningcaps217Audit(app, ctx.f);
}


// ---- 3. Marvosym Lowercase Ironing Symbol --------------------

function runInsertIroninglc217(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertIroninglc217Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-lowercase-ironing-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ironing' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleIroninglc217(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleIroninglc217Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym lowercase ironing symbol such as \\ironing or \\IroningI.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-lowercase-ironing-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Lowercase Ironing Symbol: ' + res.from + ' ♨ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditIroninglc217(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openIroninglc217Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-hermaphrodite-caps-symbol', 'Insert Marvosym HERMAPHRODITE Symbol',
    'Insert \\HERMAPHRODITE at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['HERMAPHRODITE Insert', 'Marvosym HERMAPHRODITE Symbol Insert', 'HERMAPHRODITE Insert'], runInsertHermaphroditecaps217),
  cmd('cycle-marvosym-hermaphrodite-caps-symbol-at-caret', 'Cycle Marvosym HERMAPHRODITE Symbol at Caret',
    'Cycle the marvosym HERMAPHRODITE symbol at the caret between \\HERMAPHRODITE and \\Hermaphrodite (adds \\usepackage{amssymb} when needed)',
    ['HERMAPHRODITE Hermaphrodite Cycle', 'Marvosym HERMAPHRODITE Symbol Cycle', 'HERMAPHRODITE Cycle'], runCycleHermaphroditecaps217),
  cmd('audit-marvosym-hermaphrodite-caps-symbol-notation', 'Audit Marvosym HERMAPHRODITE Symbol Notation',
    'Check math for pasted Unicode ⚥, and spelled-out "marvosym HERMAPHRODITE symbol" / "marvosym HERMAPHRODITE", with Jump buttons (read-only)',
    ['Unicode Marvosym HERMAPHRODITE Symbol Check', 'Spelled Marvosym HERMAPHRODITE Symbol Check', 'HERMAPHRODITE Check'], runAuditHermaphroditecaps217),
  cmd('insert-marvosym-ironing-caps-symbol', 'Insert Marvosym IRONING Symbol',
    'Insert \\IRONING at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['IRONING Insert', 'Marvosym IRONING Symbol Insert', 'IRONING Insert'], runInsertIroningcaps217),
  cmd('cycle-marvosym-ironing-caps-symbol-at-caret', 'Cycle Marvosym IRONING Symbol at Caret',
    'Cycle the marvosym IRONING symbol at the caret between \\IRONING and \\IroningIII (adds \\usepackage{amssymb} when needed)',
    ['IRONING IroningIII Cycle', 'Marvosym IRONING Symbol Cycle', 'IRONING Cycle'], runCycleIroningcaps217),
  cmd('audit-marvosym-ironing-caps-symbol-notation', 'Audit Marvosym IRONING Symbol Notation',
    'Check math for pasted Unicode ♨, and spelled-out "marvosym IRONING symbol" / "marvosym IRONING", with Jump buttons (read-only)',
    ['Unicode Marvosym IRONING Symbol Check', 'Spelled Marvosym IRONING Symbol Check', 'IRONING Check'], runAuditIroningcaps217),
  cmd('insert-marvosym-lowercase-ironing-symbol', 'Insert Marvosym Lowercase Ironing Symbol',
    'Insert \\ironing at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ironing Insert', 'Marvosym Lowercase Ironing Symbol Insert', 'ironing Insert'], runInsertIroninglc217),
  cmd('cycle-marvosym-lowercase-ironing-symbol-at-caret', 'Cycle Marvosym Lowercase Ironing Symbol at Caret',
    'Cycle the marvosym lowercase ironing symbol at the caret between \\ironing and \\IroningI (adds \\usepackage{amssymb} when needed)',
    ['ironing IroningI Cycle', 'Marvosym Lowercase Ironing Symbol Cycle', 'ironing Cycle'], runCycleIroninglc217),
  cmd('audit-marvosym-lowercase-ironing-symbol-notation', 'Audit Marvosym Lowercase Ironing Symbol Notation',
    'Check math for pasted Unicode ♨, and spelled-out "marvosym lowercase ironing symbol" / "marvosym lowercase ironing", with Jump buttons (read-only)',
    ['Unicode Marvosym Lowercase Ironing Symbol Check', 'Spelled Marvosym Lowercase Ironing Symbol Check', 'ironing Check'], runAuditIroninglc217),
]);

export const methods = {};
