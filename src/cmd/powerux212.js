// Power-user UI/UX wave 212 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym cleaning p symbol notation ergonomics (src/ui/cleaningp212.js)
// 2. marvosym cleaning f symbol notation ergonomics (src/ui/cleaningf212.js)
// 3. marvosym cleaning ff symbol notation ergonomics (src/ui/cleaningff212.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCleaningp212Edits, cycleCleaningp212Edits, openCleaningp212Audit } from '../ui/cleaningp212.js';
import { insertCleaningf212Edits, cycleCleaningf212Edits, openCleaningf212Audit } from '../ui/cleaningf212.js';
import { insertCleaningff212Edits, cycleCleaningff212Edits, openCleaningff212Audit } from '../ui/cleaningff212.js';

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
















// ---- 1. Marvosym Cleaning P Symbol --------------------

function runInsertCleaningp212(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCleaningp212Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-cleaning-p-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CleaningP' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCleaningp212(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCleaningp212Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym cleaning p symbol such as \\CleaningP or \\CleaningA.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-cleaning-p-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Cleaning P Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCleaningp212(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCleaningp212Audit(app, ctx.f);
}


// ---- 2. Marvosym Cleaning F Symbol --------------------

function runInsertCleaningf212(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCleaningf212Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-cleaning-f-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CleaningF' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCleaningf212(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCleaningf212Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym cleaning f symbol such as \\CleaningF or \\CleaningPP.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-cleaning-f-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Cleaning F Symbol: ' + res.from + ' 🅕 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCleaningf212(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCleaningf212Audit(app, ctx.f);
}


// ---- 3. Marvosym Cleaning FF Symbol --------------------

function runInsertCleaningff212(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCleaningff212Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-cleaning-ff-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CleaningFF' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCleaningff212(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCleaningff212Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym cleaning ff symbol such as \\CleaningFF or \\CleaningPP.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-cleaning-ff-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Cleaning FF Symbol: ' + res.from + ' 🅵 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCleaningff212(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCleaningff212Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-cleaning-p-symbol', 'Insert Marvosym Cleaning P Symbol',
    'Insert \\CleaningP at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CleaningP Insert', 'Marvosym Cleaning P Symbol Insert', 'CleaningP Insert'], runInsertCleaningp212),
  cmd('cycle-marvosym-cleaning-p-symbol-at-caret', 'Cycle Marvosym Cleaning P Symbol at Caret',
    'Cycle the marvosym cleaning p symbol at the caret between \\CleaningP and \\CleaningA (adds \\usepackage{amssymb} when needed)',
    ['CleaningP CleaningA Cycle', 'Marvosym Cleaning P Symbol Cycle', 'CleaningP Cycle'], runCycleCleaningp212),
  cmd('audit-marvosym-cleaning-p-symbol-notation', 'Audit Marvosym Cleaning P Symbol Notation',
    'Check math for pasted Unicode 🅟, and spelled-out "marvosym cleaning p symbol" / "marvosym cleaning p", with Jump buttons (read-only)',
    ['Unicode Marvosym Cleaning P Symbol Check', 'Spelled Marvosym Cleaning P Symbol Check', 'CleaningP Check'], runAuditCleaningp212),
  cmd('insert-marvosym-cleaning-f-symbol', 'Insert Marvosym Cleaning F Symbol',
    'Insert \\CleaningF at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CleaningF Insert', 'Marvosym Cleaning F Symbol Insert', 'CleaningF Insert'], runInsertCleaningf212),
  cmd('cycle-marvosym-cleaning-f-symbol-at-caret', 'Cycle Marvosym Cleaning F Symbol at Caret',
    'Cycle the marvosym cleaning f symbol at the caret between \\CleaningF and \\CleaningPP (adds \\usepackage{amssymb} when needed)',
    ['CleaningF CleaningPP Cycle', 'Marvosym Cleaning F Symbol Cycle', 'CleaningF Cycle'], runCycleCleaningf212),
  cmd('audit-marvosym-cleaning-f-symbol-notation', 'Audit Marvosym Cleaning F Symbol Notation',
    'Check math for pasted Unicode 🅕, and spelled-out "marvosym cleaning f symbol" / "marvosym cleaning f", with Jump buttons (read-only)',
    ['Unicode Marvosym Cleaning F Symbol Check', 'Spelled Marvosym Cleaning F Symbol Check', 'CleaningF Check'], runAuditCleaningf212),
  cmd('insert-marvosym-cleaning-ff-symbol', 'Insert Marvosym Cleaning FF Symbol',
    'Insert \\CleaningFF at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CleaningFF Insert', 'Marvosym Cleaning FF Symbol Insert', 'CleaningFF Insert'], runInsertCleaningff212),
  cmd('cycle-marvosym-cleaning-ff-symbol-at-caret', 'Cycle Marvosym Cleaning FF Symbol at Caret',
    'Cycle the marvosym cleaning ff symbol at the caret between \\CleaningFF and \\CleaningPP (adds \\usepackage{amssymb} when needed)',
    ['CleaningFF CleaningPP Cycle', 'Marvosym Cleaning FF Symbol Cycle', 'CleaningFF Cycle'], runCycleCleaningff212),
  cmd('audit-marvosym-cleaning-ff-symbol-notation', 'Audit Marvosym Cleaning FF Symbol Notation',
    'Check math for pasted Unicode 🅵, and spelled-out "marvosym cleaning ff symbol" / "marvosym cleaning ff", with Jump buttons (read-only)',
    ['Unicode Marvosym Cleaning FF Symbol Check', 'Spelled Marvosym Cleaning FF Symbol Check', 'CleaningFF Check'], runAuditCleaningff212),
]);

export const methods = {};
