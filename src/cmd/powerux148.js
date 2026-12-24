// Power-user UI/UX wave 148 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Heart symbol notation ergonomics (src/ui/heart148.js)
// 2. Cross symbol notation ergonomics (src/ui/cross148.js)
// 3. Computer mouse symbol notation ergonomics (src/ui/computermouse148.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertHeart148Edits, cycleHeart148Edits, openHeart148Audit } from '../ui/heart148.js';
import { insertCross148Edits, cycleCross148Edits, openCross148Audit } from '../ui/cross148.js';
import { insertComputermouse148Edits, cycleComputermouse148Edits, openComputermouse148Audit } from '../ui/computermouse148.js';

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
















// ---- 1. Heart Symbol --------------------

function runInsertHeart148(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHeart148Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-heart-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Heart' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHeart148(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHeart148Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a heart symbol such as \\Heart or \\heartsuit.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-heart-symbol-at-caret', res.pos)) return false;
  toast(app, 'Heart Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHeart148(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHeart148Audit(app, ctx.f);
}


// ---- 2. Cross Symbol --------------------

function runInsertCross148(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCross148Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-cross-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Cross' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCross148(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCross148Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a cross symbol such as \\Cross or \\kreuz.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-cross-symbol-at-caret', res.pos)) return false;
  toast(app, 'Cross Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCross148(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCross148Audit(app, ctx.f);
}


// ---- 3. Computer Mouse Symbol --------------------

function runInsertComputermouse148(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertComputermouse148Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-computer-mouse-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ComputerMouse' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleComputermouse148(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleComputermouse148Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a computer mouse symbol such as \\ComputerMouse or \\Keyboard.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-computer-mouse-symbol-at-caret', res.pos)) return false;
  toast(app, 'Computer Mouse Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditComputermouse148(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openComputermouse148Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-heart-symbol', 'Insert Heart Symbol',
    'Insert \\Heart at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Heart Insert', 'Heart Symbol Insert', 'Marvosym Heart Insert'], runInsertHeart148),
  cmd('cycle-heart-symbol-at-caret', 'Cycle Heart Symbol at Caret',
    'Cycle the heart symbol at the caret between \\Heart and \\heartsuit (adds \\usepackage{amssymb} when needed)',
    ['Heart heartsuit Cycle', 'Heart Symbol Cycle', 'Marvosym Heart Cycle'], runCycleHeart148),
  cmd('audit-heart-symbol-notation', 'Audit Heart Symbol Notation',
    'Check math for pasted Unicode ♥, and spelled-out "heart symbol" / "heart" / "Heart", with Jump buttons (read-only)',
    ['Unicode Heart Symbol Check', 'Spelled Heart Symbol Check', 'Heart Check'], runAuditHeart148),
  cmd('insert-cross-symbol', 'Insert Cross Symbol',
    'Insert \\Cross at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Cross Insert', 'Cross Symbol Insert', 'Marvosym Cross Insert'], runInsertCross148),
  cmd('cycle-cross-symbol-at-caret', 'Cycle Cross Symbol at Caret',
    'Cycle the cross symbol at the caret between \\Cross and \\kreuz (adds \\usepackage{amssymb} when needed)',
    ['Cross kreuz Cycle', 'Cross Symbol Cycle', 'Marvosym Cross Cycle'], runCycleCross148),
  cmd('audit-cross-symbol-notation', 'Audit Cross Symbol Notation',
    'Check math for pasted Unicode ✝, and spelled-out "cross symbol" / "cross" / "Cross", with Jump buttons (read-only)',
    ['Unicode Cross Symbol Check', 'Spelled Cross Symbol Check', 'Cross Check'], runAuditCross148),
  cmd('insert-computer-mouse-symbol', 'Insert Computer Mouse Symbol',
    'Insert \\ComputerMouse at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ComputerMouse Insert', 'Computer Mouse Symbol Insert', 'Computer Mouse Insert'], runInsertComputermouse148),
  cmd('cycle-computer-mouse-symbol-at-caret', 'Cycle Computer Mouse Symbol at Caret',
    'Cycle the computer mouse symbol at the caret between \\ComputerMouse and \\Keyboard (adds \\usepackage{amssymb} when needed)',
    ['ComputerMouse Keyboard Cycle', 'Computer Mouse Symbol Cycle', 'Computer Mouse Cycle'], runCycleComputermouse148),
  cmd('audit-computer-mouse-symbol-notation', 'Audit Computer Mouse Symbol Notation',
    'Check math for pasted Unicode 🖱, and spelled-out "computer mouse symbol" / "computer mouse" / "computermouse", with Jump buttons (read-only)',
    ['Unicode Computer Mouse Symbol Check', 'Spelled Computer Mouse Symbol Check', 'ComputerMouse Check'], runAuditComputermouse148),
]);

export const methods = {};
