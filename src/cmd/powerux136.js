// Power-user UI/UX wave 136 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Smiley symbol notation ergonomics (src/ui/smiley136.js)
// 2. Frownie symbol notation ergonomics (src/ui/frownie136.js)
// 3. Bell symbol notation ergonomics (src/ui/bell136.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSmiley136Edits, cycleSmiley136Edits, openSmiley136Audit } from '../ui/smiley136.js';
import { insertFrownie136Edits, cycleFrownie136Edits, openFrownie136Audit } from '../ui/frownie136.js';
import { insertBell136Edits, cycleBell136Edits, openBell136Audit } from '../ui/bell136.js';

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
















// ---- 1. Smiley Symbol --------------------

function runInsertSmiley136(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSmiley136Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-smiley-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\smiley' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSmiley136(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSmiley136Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a smiley symbol such as \\smiley or \\blacksmiley.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-smiley-symbol-at-caret', res.pos)) return false;
  toast(app, 'Smiley Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSmiley136(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSmiley136Audit(app, ctx.f);
}


// ---- 2. Frownie Symbol --------------------

function runInsertFrownie136(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFrownie136Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-frownie-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\frownie' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFrownie136(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFrownie136Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a frownie symbol such as \\frownie or \\smiley.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-frownie-symbol-at-caret', res.pos)) return false;
  toast(app, 'Frownie Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFrownie136(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFrownie136Audit(app, ctx.f);
}


// ---- 3. Bell Symbol --------------------

function runInsertBell136(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBell136Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-bell-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bell' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBell136(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBell136Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a bell symbol such as \\bell or \\recorder.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-bell-symbol-at-caret', res.pos)) return false;
  toast(app, 'Bell Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBell136(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBell136Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-smiley-symbol', 'Insert Smiley Symbol',
    'Insert \\smiley at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Smiley Insert', 'Smiley Symbol Insert', 'Smiley Face Insert'], runInsertSmiley136),
  cmd('cycle-smiley-symbol-at-caret', 'Cycle Smiley Symbol at Caret',
    'Cycle the smiley symbol at the caret between \\smiley and \\blacksmiley (adds \\usepackage{amssymb} when needed)',
    ['Smiley Blacksmiley Cycle', 'Smiley Symbol Cycle', 'Smiley Face Cycle'], runCycleSmiley136),
  cmd('audit-smiley-symbol-notation', 'Audit Smiley Symbol Notation',
    'Check math for pasted Unicode ☺, and spelled-out "smiley symbol" / "smiley face" / "smiley", with Jump buttons (read-only)',
    ['Unicode Smiley Symbol Check', 'Spelled Smiley Symbol Check', 'Smiley Check'], runAuditSmiley136),
  cmd('insert-frownie-symbol', 'Insert Frownie Symbol',
    'Insert \\frownie at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Frownie Insert', 'Frownie Symbol Insert', 'Frownie Face Insert'], runInsertFrownie136),
  cmd('cycle-frownie-symbol-at-caret', 'Cycle Frownie Symbol at Caret',
    'Cycle the frownie symbol at the caret between \\frownie and \\smiley (adds \\usepackage{amssymb} when needed)',
    ['Frownie Smiley Cycle', 'Frownie Symbol Cycle', 'Frownie Face Cycle'], runCycleFrownie136),
  cmd('audit-frownie-symbol-notation', 'Audit Frownie Symbol Notation',
    'Check math for pasted Unicode ☹, and spelled-out "frownie symbol" / "frownie face" / "frownie", with Jump buttons (read-only)',
    ['Unicode Frownie Symbol Check', 'Spelled Frownie Symbol Check', 'Frownie Check'], runAuditFrownie136),
  cmd('insert-bell-symbol', 'Insert Bell Symbol',
    'Insert \\bell at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Bell Insert', 'Bell Symbol Insert', 'Ringer Symbol Insert'], runInsertBell136),
  cmd('cycle-bell-symbol-at-caret', 'Cycle Bell Symbol at Caret',
    'Cycle the bell symbol at the caret between \\bell and \\recorder (adds \\usepackage{amssymb} when needed)',
    ['Bell Recorder Cycle', 'Bell Symbol Cycle', 'Ringer Symbol Cycle'], runCycleBell136),
  cmd('audit-bell-symbol-notation', 'Audit Bell Symbol Notation',
    'Check math for pasted Unicode 🔔, and spelled-out "bell symbol" / "ringer symbol" / "bell", with Jump buttons (read-only)',
    ['Unicode Bell Symbol Check', 'Spelled Bell Symbol Check', 'Bell Check'], runAuditBell136),
]);

export const methods = {};
