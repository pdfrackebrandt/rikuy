// Power-user UI/UX wave 339 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath overscript left pitchfork symbol notation ergonomics (src/ui/hwmoverscriptleftpitchfork339.js)
// 2. halloweenmath overscript right pitchfork symbol notation ergonomics (src/ui/hwmoverscriptrightpitchfork339.js)
// 3. halloweenmath underscript left pitchfork symbol notation ergonomics (src/ui/hwmunderscriptleftpitchfork339.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmoverscriptleftpitchfork339Edits, cyclehwmoverscriptleftpitchfork339Edits, openhwmoverscriptleftpitchfork339Audit } from '../ui/hwmoverscriptleftpitchfork339.js';
import { inserthwmoverscriptrightpitchfork339Edits, cyclehwmoverscriptrightpitchfork339Edits, openhwmoverscriptrightpitchfork339Audit } from '../ui/hwmoverscriptrightpitchfork339.js';
import { insertHwmunderscriptleftpitchfork339Edits, cycleHwmunderscriptleftpitchfork339Edits, openHwmunderscriptleftpitchfork339Audit } from '../ui/hwmunderscriptleftpitchfork339.js';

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
















// ---- 1. Halloweenmath Overscript Left Pitchfork Symbol --------------------

function runInserthwmoverscriptleftpitchfork339(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverscriptleftpitchfork339Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-overscript-left-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overscriptleftpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverscriptleftpitchfork339(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverscriptleftpitchfork339Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath overscript left pitchfork symbol such as \\overscriptleftpitchfork or \\overscriptrightpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-overscript-left-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Overscript Left Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverscriptleftpitchfork339(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverscriptleftpitchfork339Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Overscript Right Pitchfork Symbol --------------------

function runInserthwmoverscriptrightpitchfork339(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverscriptrightpitchfork339Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-overscript-right-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overscriptrightpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverscriptrightpitchfork339(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverscriptrightpitchfork339Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath overscript right pitchfork symbol such as \\overscriptrightpitchfork or \\overscriptleftpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-overscript-right-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Overscript Right Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverscriptrightpitchfork339(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverscriptrightpitchfork339Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Underscript Left Pitchfork Symbol --------------------

function runInsertHwmunderscriptleftpitchfork339(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmunderscriptleftpitchfork339Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-underscript-left-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underscriptleftpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmunderscriptleftpitchfork339(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmunderscriptleftpitchfork339Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath underscript left pitchfork symbol such as \\underscriptleftpitchfork or \\underscriptrightpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-underscript-left-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Underscript Left Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmunderscriptleftpitchfork339(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmunderscriptleftpitchfork339Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-overscript-left-pitchfork-symbol', 'Insert Halloweenmath Overscript Left Pitchfork Symbol',
    'Insert \\overscriptleftpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overscriptleftpitchfork Insert', 'Halloweenmath Overscript Left Pitchfork Symbol Insert', 'overscriptleftpitchfork Insert'], runInserthwmoverscriptleftpitchfork339),
  cmd('cycle-halloweenmath-overscript-left-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Overscript Left Pitchfork Symbol at Caret',
    'Cycle the halloweenmath overscript left pitchfork symbol at the caret between \\overscriptleftpitchfork and \\overscriptrightpitchfork (adds \\usepackage{amssymb} when needed)',
    ['overscriptleftpitchfork overscriptrightpitchfork Cycle', 'Halloweenmath Overscript Left Pitchfork Symbol Cycle', 'overscriptleftpitchfork Cycle'], runCyclehwmoverscriptleftpitchfork339),
  cmd('audit-halloweenmath-overscript-left-pitchfork-symbol-notation', 'Audit Halloweenmath Overscript Left Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath overscript left pitchfork symbol" / "halloweenmath overscript left pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Overscript Left Pitchfork Symbol Check', 'Spelled Halloweenmath Overscript Left Pitchfork Symbol Check', 'overscriptleftpitchfork Check'], runAudithwmoverscriptleftpitchfork339),
  cmd('insert-halloweenmath-overscript-right-pitchfork-symbol', 'Insert Halloweenmath Overscript Right Pitchfork Symbol',
    'Insert \\overscriptrightpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overscriptrightpitchfork Insert', 'Halloweenmath Overscript Right Pitchfork Symbol Insert', 'overscriptrightpitchfork Insert'], runInserthwmoverscriptrightpitchfork339),
  cmd('cycle-halloweenmath-overscript-right-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Overscript Right Pitchfork Symbol at Caret',
    'Cycle the halloweenmath overscript right pitchfork symbol at the caret between \\overscriptrightpitchfork and \\overscriptleftpitchfork (adds \\usepackage{amssymb} when needed)',
    ['overscriptrightpitchfork overscriptleftpitchfork Cycle', 'Halloweenmath Overscript Right Pitchfork Symbol Cycle', 'overscriptrightpitchfork Cycle'], runCyclehwmoverscriptrightpitchfork339),
  cmd('audit-halloweenmath-overscript-right-pitchfork-symbol-notation', 'Audit Halloweenmath Overscript Right Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath overscript right pitchfork symbol" / "halloweenmath overscript right pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Overscript Right Pitchfork Symbol Check', 'Spelled Halloweenmath Overscript Right Pitchfork Symbol Check', 'overscriptrightpitchfork Check'], runAudithwmoverscriptrightpitchfork339),
  cmd('insert-halloweenmath-underscript-left-pitchfork-symbol', 'Insert Halloweenmath Underscript Left Pitchfork Symbol',
    'Insert \\underscriptleftpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underscriptleftpitchfork Insert', 'Halloweenmath Underscript Left Pitchfork Symbol Insert', 'underscriptleftpitchfork Insert'], runInsertHwmunderscriptleftpitchfork339),
  cmd('cycle-halloweenmath-underscript-left-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Underscript Left Pitchfork Symbol at Caret',
    'Cycle the halloweenmath underscript left pitchfork symbol at the caret between \\underscriptleftpitchfork and \\underscriptrightpitchfork (adds \\usepackage{amssymb} when needed)',
    ['underscriptleftpitchfork underscriptrightpitchfork Cycle', 'Halloweenmath Underscript Left Pitchfork Symbol Cycle', 'underscriptleftpitchfork Cycle'], runCycleHwmunderscriptleftpitchfork339),
  cmd('audit-halloweenmath-underscript-left-pitchfork-symbol-notation', 'Audit Halloweenmath Underscript Left Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath underscript left pitchfork symbol" / "halloweenmath underscript left pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Underscript Left Pitchfork Symbol Check', 'Spelled Halloweenmath Underscript Left Pitchfork Symbol Check', 'underscriptleftpitchfork Check'], runAuditHwmunderscriptleftpitchfork339),
]);

export const methods = {};
