// Power-user UI/UX wave 203 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym laserbeam symbol notation ergonomics (src/ui/laserbeam203.js)
// 2. marvosym coffeecup symbol notation ergonomics (src/ui/coffeecup203.js)
// 3. marvosym radioactivity symbol notation ergonomics (src/ui/radioactivity203.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLaserbeam203Edits, cycleLaserbeam203Edits, openLaserbeam203Audit } from '../ui/laserbeam203.js';
import { insertCoffeecup203Edits, cycleCoffeecup203Edits, openCoffeecup203Audit } from '../ui/coffeecup203.js';
import { insertRadioactivity203Edits, cycleRadioactivity203Edits, openRadioactivity203Audit } from '../ui/radioactivity203.js';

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
















// ---- 1. Marvosym Laserbeam Symbol --------------------

function runInsertLaserbeam203(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLaserbeam203Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-laserbeam-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Laserbeam' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLaserbeam203(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLaserbeam203Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym laserbeam symbol such as \\Laserbeam or \\Beam.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-laserbeam-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Laserbeam Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLaserbeam203(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLaserbeam203Audit(app, ctx.f);
}


// ---- 2. Marvosym Coffeecup Symbol --------------------

function runInsertCoffeecup203(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCoffeecup203Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-coffeecup-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Coffeecup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCoffeecup203(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCoffeecup203Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym coffeecup symbol such as \\Coffeecup or \\Telefon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-coffeecup-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Coffeecup Symbol: ' + res.from + ' ☕ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCoffeecup203(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCoffeecup203Audit(app, ctx.f);
}


// ---- 3. Marvosym Radioactivity Symbol --------------------

function runInsertRadioactivity203(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRadioactivity203Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-radioactivity-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Radioactivity' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRadioactivity203(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRadioactivity203Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym radioactivity symbol such as \\Radioactivity or \\Biohazard.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-radioactivity-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Radioactivity Symbol: ' + res.from + ' ☢ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRadioactivity203(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRadioactivity203Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-laserbeam-symbol', 'Insert Marvosym Laserbeam Symbol',
    'Insert \\Laserbeam at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Laserbeam Insert', 'Marvosym Laserbeam Symbol Insert', 'Laserbeam Insert'], runInsertLaserbeam203),
  cmd('cycle-marvosym-laserbeam-symbol-at-caret', 'Cycle Marvosym Laserbeam Symbol at Caret',
    'Cycle the marvosym laserbeam symbol at the caret between \\Laserbeam and \\Beam (adds \\usepackage{amssymb} when needed)',
    ['Laserbeam Beam Cycle', 'Marvosym Laserbeam Symbol Cycle', 'Laserbeam Cycle'], runCycleLaserbeam203),
  cmd('audit-marvosym-laserbeam-symbol-notation', 'Audit Marvosym Laserbeam Symbol Notation',
    'Check math for pasted Unicode ✴, and spelled-out "marvosym laserbeam symbol" / "marvosym laserbeam", with Jump buttons (read-only)',
    ['Unicode Marvosym Laserbeam Symbol Check', 'Spelled Marvosym Laserbeam Symbol Check', 'Laserbeam Check'], runAuditLaserbeam203),
  cmd('insert-marvosym-coffeecup-symbol', 'Insert Marvosym Coffeecup Symbol',
    'Insert \\Coffeecup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Coffeecup Insert', 'Marvosym Coffeecup Symbol Insert', 'Coffeecup Insert'], runInsertCoffeecup203),
  cmd('cycle-marvosym-coffeecup-symbol-at-caret', 'Cycle Marvosym Coffeecup Symbol at Caret',
    'Cycle the marvosym coffeecup symbol at the caret between \\Coffeecup and \\Telefon (adds \\usepackage{amssymb} when needed)',
    ['Coffeecup Telefon Cycle', 'Marvosym Coffeecup Symbol Cycle', 'Coffeecup Cycle'], runCycleCoffeecup203),
  cmd('audit-marvosym-coffeecup-symbol-notation', 'Audit Marvosym Coffeecup Symbol Notation',
    'Check math for pasted Unicode ☕, and spelled-out "marvosym coffeecup symbol" / "marvosym coffeecup", with Jump buttons (read-only)',
    ['Unicode Marvosym Coffeecup Symbol Check', 'Spelled Marvosym Coffeecup Symbol Check', 'Coffeecup Check'], runAuditCoffeecup203),
  cmd('insert-marvosym-radioactivity-symbol', 'Insert Marvosym Radioactivity Symbol',
    'Insert \\Radioactivity at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Radioactivity Insert', 'Marvosym Radioactivity Symbol Insert', 'Radioactivity Insert'], runInsertRadioactivity203),
  cmd('cycle-marvosym-radioactivity-symbol-at-caret', 'Cycle Marvosym Radioactivity Symbol at Caret',
    'Cycle the marvosym radioactivity symbol at the caret between \\Radioactivity and \\Biohazard (adds \\usepackage{amssymb} when needed)',
    ['Radioactivity Biohazard Cycle', 'Marvosym Radioactivity Symbol Cycle', 'Radioactivity Cycle'], runCycleRadioactivity203),
  cmd('audit-marvosym-radioactivity-symbol-notation', 'Audit Marvosym Radioactivity Symbol Notation',
    'Check math for pasted Unicode ☢, and spelled-out "marvosym radioactivity symbol" / "marvosym radioactivity", with Jump buttons (read-only)',
    ['Unicode Marvosym Radioactivity Symbol Check', 'Spelled Marvosym Radioactivity Symbol Check', 'Radioactivity Check'], runAuditRadioactivity203),
]);

export const methods = {};
